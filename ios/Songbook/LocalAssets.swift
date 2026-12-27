import Foundation
import WebKit

/// A stable, app-private WebKit origin. Never fetches remote assets.
final class LocalAssets: NSObject, WKURLSchemeHandler {
    static let scheme = "dai-songbook"
    static let host = "localhost"
    static let home = URL(string: "dai-songbook://localhost/index.html")!
    private let root = Bundle.main.url(forResource: "Web", withExtension: nil)
    private static let mime: [String: String] = [
        "html": "text/html", "css": "text/css", "js": "application/javascript",
        "json": "application/json", "png": "image/png", "svg": "image/svg+xml",
        "woff": "font/woff", "woff2": "font/woff2", "txt": "text/plain"
    ]

    static func isHome(_ url: URL?) -> Bool {
        guard let url else { return false }
        return url.scheme == scheme && url.host == host && url.path == "/index.html"
            && url.port == nil && url.user == nil && url.password == nil && url.query == nil
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        do {
            guard let root, let url = task.request.url,
                  task.request.httpMethod == "GET",
                  url.scheme == Self.scheme, url.host == Self.host,
                  url.port == nil, url.user == nil, url.password == nil, url.query == nil else {
                throw URLError(.unsupportedURL)
            }
            let path = String(url.path.dropFirst())
            guard !path.isEmpty, !path.contains(".."), !path.contains("\\"),
                  path.range(of: #"^[A-Za-z0-9_/-]+(?:\.[A-Za-z0-9_-]+)+$"#,
                             options: .regularExpression) != nil,
                  let type = Self.mime[url.pathExtension] else { throw URLError(.unsupportedURL) }
            let file = root.appendingPathComponent(path).resolvingSymlinksInPath()
            let canonicalRoot = root.resolvingSymlinksInPath().path
            guard file.path.hasPrefix(canonicalRoot + "/") else { throw URLError(.unsupportedURL) }
            let bytes = try Data(contentsOf: file)
            let encoding = ["html", "css", "js", "json", "svg", "txt"].contains(url.pathExtension) ? "utf-8" : nil
            task.didReceive(URLResponse(url: url, mimeType: type, expectedContentLength: bytes.count,
                                         textEncodingName: encoding))
            task.didReceive(bytes)
            task.didFinish()
        } catch {
            task.didFailWithError(URLError(.resourceUnavailable))
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        // All callbacks are synchronous on WebKit's UI delegate queue.
    }
}
