import Foundation
import UIKit
import WebKit
import UniformTypeIdentifiers

private final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var owner: SongbookController?
    init(_ owner: SongbookController) { self.owner = owner }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        owner?.receive(message)
    }
}

/// Main-frame-only file bridge; no remote navigation and no automatic feedback transmission.
final class SongbookController: UIViewController, WKNavigationDelegate, WKUIDelegate, UIDocumentPickerDelegate {
    private static let limit = 12 * 1024 * 1024
    private var web: WKWebView!
    private var busy = false
    private var pendingKind: String?
    private var exportDirectory: URL?

    override func loadView() {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.setURLSchemeHandler(LocalAssets(), forURLScheme: LocalAssets.scheme)
        configuration.defaultWebpagePreferences.allowsContentJavaScript = true
        configuration.preferences.javaScriptCanOpenWindowsAutomatically = false
        configuration.userContentController.add(WeakMessageHandler(self), name: "daiSongbook")
        web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .systemBackground
        web.scrollView.backgroundColor = .systemBackground
        web.allowsBackForwardNavigationGestures = false
        view = UIView()
        view.backgroundColor = .systemBackground
        view.addSubview(web)
        web.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            web.topAnchor.constraint(equalTo: view.topAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        web.load(URLRequest(url: LocalAssets.home))
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url
        if action.targetFrame?.isMainFrame == true && LocalAssets.isHome(url) {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
            if action.sourceFrame.isMainFrame, let url, LocalAssets.isHome(webView.url) {
                openFeedbackIfAllowed(url, userLink: action.navigationType == .linkActivated)
            }
        }
    }

    private func openFeedbackIfAllowed(_ url: URL, userLink: Bool) {
        guard url.absoluteString.utf8.count <= 50_000,
              let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              parts.user == nil, parts.password == nil, parts.port == nil else { return }
        let email = parts.scheme == "mailto" && parts.path == "jbethang@gmail.com"
        let gmail = parts.scheme == "https" && parts.host == "mail.google.com" && parts.path == "/mail/"
            && parts.queryItems?.filter({ $0.name == "to" }).map(\.value) == ["jbethang@gmail.com"]
        let github = parts.scheme == "https" && parts.host == "github.com"
            && ["/jbethang", "/jbethang/dai-christian-songbook"].contains(parts.path)
            && parts.query == nil && parts.fragment == nil
        let external = userLink && parts.scheme == "https" && parts.host != nil
        guard email || gmail || github || external, presentedViewController == nil else { return }
        let isDraft = email || gmail
        let alert = UIAlertController(title: isDraft ? "Open feedback draft?" : "Open external link?",
            message: isDraft ? "Review the draft in your email app or browser. Nothing is sent automatically."
                : "Open this link in your browser?",
            preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel))
        alert.addAction(UIAlertAction(title: "Open", style: .default) { _ in
            UIApplication.shared.open(url, options: [:]) { success in
                if !success { self.respond("error", "No compatible email app or browser.") }
            }
        })
        present(alert, animated: true)
    }

    // The trusted web interface already uses standard JS alerts, confirms and prompts.
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        guard frame.isMainFrame, LocalAssets.isHome(frame.request.url), presentedViewController == nil else {
            completionHandler(); return
        }
        let alert = UIAlertController(title: "DAI Songbook", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard frame.isMainFrame, LocalAssets.isHome(frame.request.url), presentedViewController == nil else {
            completionHandler(false); return
        }
        let alert = UIAlertController(title: "DAI Songbook", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (String?) -> Void) {
        guard frame.isMainFrame, LocalAssets.isHome(frame.request.url), presentedViewController == nil else {
            completionHandler(nil); return
        }
        let alert = UIAlertController(title: "DAI Songbook", message: prompt, preferredStyle: .alert)
        alert.addTextField { $0.text = defaultText }
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(nil) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { [weak alert] _ in
            completionHandler(alert?.textFields?.first?.text)
        })
        present(alert, animated: true)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.load(URLRequest(url: LocalAssets.home))
    }

    fileprivate func receive(_ message: WKScriptMessage) {
        guard message.name == "daiSongbook", message.frameInfo.isMainFrame,
              LocalAssets.isHome(message.frameInfo.request.url), LocalAssets.isHome(web.url) else { return }
        guard !busy, presentedViewController == nil else {
            respond("error", "A file picker or dialog is already open."); return
        }
        guard let raw = message.body as? String, raw.utf8.count <= Self.limit * 9,
              let bytes = raw.data(using: .utf8),
              let request = (try? JSONSerialization.jsonObject(with: bytes)) as? [String: Any],
              let action = request["action"] as? String else {
            respond("error", "Invalid file request."); return
        }
        do {
            switch action {
            case "import":
                busy = true
                pendingKind = "import"
                let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.json], asCopy: true)
                picker.delegate = self
                picker.allowsMultipleSelection = false
                present(picker, animated: true)
            case "export":
                guard let text = request["data"] as? String,
                      let data = text.data(using: .utf8), !data.isEmpty, data.count <= Self.limit,
                      (try? JSONSerialization.jsonObject(with: data)) != nil else { throw FileError.invalid }
                let filename = request["kind"] as? String == "recovery"
                    ? "dai-songbook-recovery.json" : "dai-christian-ngai-cauk-backup.json"
                try export(data, filename: filename, kind: "exported")
            case "download":
                guard let kind = request["kind"] as? String,
                      let filename = request["filename"] as? String,
                      let payload = request["data"] as? String,
                      ["pptx", "txt"].contains(kind),
                      filename.hasSuffix("." + kind),
                      filename.range(of: #"^dai-song-[A-Za-z0-9_-]{1,40}\.(pptx|txt)$"#,
                                     options: .regularExpression) != nil else { throw FileError.invalid }
                let data = kind == "pptx" ? Data(base64Encoded: payload) : payload.data(using: .utf8)
                guard let data, !data.isEmpty, data.count <= Self.limit,
                      kind != "pptx" || data.starts(with: [0x50, 0x4b, 0x03, 0x04]) else { throw FileError.invalid }
                try export(data, filename: filename, kind: "downloaded")
            case "copy":
                guard let text = request["data"] as? String, text.utf8.count <= 50_000 else {
                    throw FileError.invalid
                }
                UIPasteboard.general.setItems([[UTType.utf8PlainText.identifier: text]], options: [.localOnly: true])
                respond("copied", "")
            default:
                throw FileError.invalid
            }
        } catch {
            resetPicker()
            respond("error", "Could not open or save the file. Check the file format and 12 MB limit.")
        }
    }

    private enum FileError: Error { case invalid }

    private func export(_ data: Data, filename: String, kind: String) throws {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        exportDirectory = directory
        let file = directory.appendingPathComponent(filename)
        try data.write(to: file, options: [.atomic, .completeFileProtection])
        busy = true
        pendingKind = kind
        let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
        picker.delegate = self
        present(picker, animated: true)
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        finishPicker(controller, type: "cancelled", data: "")
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let kind = pendingKind, let url = urls.first else {
            finishPicker(controller, type: "cancelled", data: "")
            return
        }
        if kind != "import" {
            finishPicker(controller, type: kind, data: "")
            return
        }
        // Import only a bounded, UTF-8 JSON file. The existing web importer then validates the schema.
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        do {
            let file = try FileHandle(forReadingFrom: url)
            defer { try? file.close() }
            let data = try file.read(upToCount: Self.limit + 1) ?? Data()
            guard !data.isEmpty, data.count <= Self.limit,
                  let text = String(data: data, encoding: .utf8) else { throw FileError.invalid }
            finishPicker(controller, type: "import", data: text)
        } catch {
            finishPicker(controller, type: "error", data: "Cannot read this backup or the file exceeds 12 MB.")
        }
    }

    private func finishPicker(_ controller: UIDocumentPickerViewController, type: String, data: String) {
        let finish = { [weak self] in
            self?.resetPicker()
            self?.respond(type, data)
        }
        // Let the picker dismiss before the web importer requests a confirmation dialog.
        if let transition = controller.transitionCoordinator, controller.isBeingDismissed {
            if transition.animate(alongsideTransition: nil, completion: { _ in finish() }) { return }
        }
        if controller.presentingViewController != nil {
            controller.dismiss(animated: true, completion: finish)
        } else { finish() }
    }

    private func resetPicker() {
        if let directory = exportDirectory { try? FileManager.default.removeItem(at: directory) }
        exportDirectory = nil
        pendingKind = nil
        busy = false
    }

    private func respond(_ type: String, _ data: String) {
        guard let encoded = try? JSONSerialization.data(withJSONObject: ["type": type, "data": data]),
              let response = String(data: encoded, encoding: .utf8), LocalAssets.isHome(web.url) else { return }
        // Pass the JSON as a typed argument, never interpolate private data into JavaScript source.
        web.callAsyncJavaScript("window.DaiNative?.onmessage?.({data: response})",
                                arguments: ["response": response], in: nil, contentWorld: .page) { _ in }
    }
}
