package org.dai.songbook;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * A local-only web view. Remote pages never open in this WebView. The only native
 * message channel is a narrowly scoped, origin-checked, main-frame transfer of
 * JSON backups using Android's system document chooser.
 */
public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String PREFIX = "/assets/songbook/";
    private static final String HOME = ORIGIN + PREFIX + "index.html";
    private static final int IMPORT_REQUEST = 41;
    private static final int EXPORT_REQUEST = 42;
    private static final int DOWNLOAD_REQUEST = 43;
    private static final int LIMIT = 12 * 1024 * 1024;
    private WebView web;
    private JavaScriptReplyProxy pendingReply;
    private byte[] pendingExport;
    private final ExecutorService files = Executors.newSingleThreadExecutor();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        WebView.setWebContentsDebuggingEnabled(false);
        web = new WebView(this);
        WebSettings config = web.getSettings();
        config.setJavaScriptEnabled(true);
        config.setDomStorageEnabled(true);
        config.setAllowFileAccess(false);
        config.setAllowContentAccess(false);
        config.setAllowFileAccessFromFileURLs(false);
        config.setAllowUniversalAccessFromFileURLs(false);
        config.setJavaScriptCanOpenWindowsAutomatically(false);
        config.setSupportMultipleWindows(false);
        config.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        config.setGeolocationEnabled(false);
        config.setMediaPlaybackRequiresUserGesture(true);
        config.setSafeBrowsingEnabled(true);
        CookieManager.getInstance().setAcceptCookie(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);

        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();

        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("GET".equals(request.getMethod()) && isTrustedAsset(uri)) {
                    WebResourceResponse response = loader.shouldInterceptRequest(uri);
                    if (response != null && response.getData() != null) {
                        // Only assets in the signed package are returned. No network fallback.
                        Map<String, String> headers = new java.util.HashMap<>();
                        if (response.getResponseHeaders() != null) headers.putAll(response.getResponseHeaders());
                        headers.put("X-Content-Type-Options", "nosniff");
                        headers.put("Referrer-Policy", "no-referrer");
                        headers.put("Cache-Control", "no-store");
                        response.setResponseHeaders(headers);
                        return response;
                    }
                }
                return blocked();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (request.isForMainFrame() && isHome(uri)) return false;
                // Feedback is a deliberate user action and opens an external app for review.
                if (request.isForMainFrame() && request.hasGesture()) openApprovedFeedback(uri);
                return true;
            }
            // Default WebView SSL error handling cancels; no override grants exceptions.
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "DaiNative",
                Collections.singleton(ORIGIN), (view, message, sourceOrigin, isMainFrame, reply) -> {
                    if (isMainFrame && isTrustedOrigin(sourceOrigin)) handleMessage(message, reply);
                });
        }
        setContentView(web);
        // Support Android 15 edge-to-edge system bars and tablets, including display cutouts.
        web.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        web.requestApplyInsets();
        web.loadUrl(HOME);
    }

    private static boolean isTrustedOrigin(Uri uri) {
        return uri != null && "https".equalsIgnoreCase(uri.getScheme())
            && "appassets.androidplatform.net".equalsIgnoreCase(uri.getHost())
            && (uri.getPort() == -1 || uri.getPort() == 443)
            && uri.getUserInfo() == null;
    }
    private static boolean isTrustedAsset(Uri uri) {
        if (!isTrustedOrigin(uri) || uri.getPath() == null || !uri.getPath().startsWith(PREFIX)) return false;
        String rel = uri.getPath().substring(PREFIX.length());
        // Source staging rejects symlinks and allows only these safe static asset extensions.
        // Reject traversal, encoded separator confusion, hidden paths, and nonlocal assets.
        return !rel.isEmpty() && !rel.contains("..") && !rel.contains("\\") && !rel.contains("%")
            && rel.matches("[A-Za-z0-9_/-]+(?:\\.[A-Za-z0-9_-]+)+")
            && (rel.endsWith(".html") || rel.endsWith(".js") || rel.endsWith(".css")
                || rel.endsWith(".json") || rel.endsWith(".png") || rel.endsWith(".svg")
                || rel.endsWith(".woff") || rel.endsWith(".woff2"));
    }
    private static boolean isHome(Uri uri) {
        return isTrustedOrigin(uri) && (PREFIX + "index.html").equals(uri.getPath());
    }
    private static WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked",
            Collections.singletonMap("Cache-Control", "no-store"),
            new ByteArrayInputStream("Blocked by the local-only Songbook app.".getBytes(StandardCharsets.UTF_8)));
    }

    private void openApprovedFeedback(Uri uri) {
        if (uri == null) return;
        String raw = uri.toString();
        if (raw.length() > 50000) return;
        boolean email = "mailto".equals(uri.getScheme()) && raw.startsWith("mailto:jbethang@gmail.com?");
        boolean gmail = "https".equals(uri.getScheme()) && "mail.google.com".equals(uri.getHost())
            && uri.getUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443)
            && "/mail/".equals(uri.getPath()) && "jbethang@gmail.com".equals(uri.getQueryParameter("to"));
        boolean github = "https".equals(uri.getScheme()) && "github.com".equals(uri.getHost())
            && uri.getUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443)
            && uri.getQuery() == null && uri.getFragment() == null
            && ("/jbethang".equals(uri.getPath()) || "/jbethang/dai-christian-songbook".equals(uri.getPath()));
        if (!email && !gmail && !github) return;
        // User must confirm this external handoff and then press send themselves.
        new AlertDialog.Builder(this).setTitle(github ? "Open GitHub?" : "Open feedback draft?")
            .setMessage(github ? "This opens the developer’s public GitHub page in your browser." : "Your draft opens in your email app or browser. Nothing is sent automatically.")
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Open", (dialog, which) -> {
                try { startActivity(new Intent(email ? Intent.ACTION_SENDTO : Intent.ACTION_VIEW, uri)); }
                catch (Exception e) { Toast.makeText(this, "No compatible email app or browser.", Toast.LENGTH_LONG).show(); }
            }).show();
    }

    private void handleMessage(WebMessageCompat message, JavaScriptReplyProxy reply) {
        if (pendingReply != null) { respond(reply, "error", "A file chooser is already open."); return; }
        try {
            String data = message.getData();
            if (data == null || data.length() > LIMIT * 2) throw new IllegalArgumentException();
            JSONObject request = new JSONObject(data);
            String action = request.getString("action");
            if ("import".equals(action)) {
                pendingReply = reply;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                startActivityForResult(intent, IMPORT_REQUEST);
            } else if ("export".equals(action)) {
                String payload = request.getString("data");
                byte[] bytes = payload.getBytes(StandardCharsets.UTF_8);
                if (bytes.length == 0 || bytes.length > LIMIT) throw new IllegalArgumentException();
                // Only JSON text, and no path or filename supplied by the webpage.
                Object json = new org.json.JSONTokener(payload).nextValue();
                if (!(json instanceof JSONObject) && !(json instanceof org.json.JSONArray)) throw new IllegalArgumentException();
                pendingReply = reply;
                pendingExport = bytes;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, "recovery".equals(request.optString("kind"))
                    ? "dai-songbook-recovery.json" : "dai-christian-ngai-cauk-backup.json");
                startActivityForResult(intent, EXPORT_REQUEST);
            } else if ("download".equals(action)) {
                String kind = request.getString("kind");
                String filename = request.getString("filename");
                String payload = request.getString("data");
                boolean pptx = "pptx".equals(kind);
                if (!(pptx || "txt".equals(kind)) ||
                    !filename.matches("dai-song-[A-Za-z0-9_-]{1,40}\\.(pptx|txt)") ||
                    !filename.endsWith(pptx ? ".pptx" : ".txt")) throw new IllegalArgumentException();
                byte[] bytes = pptx ? android.util.Base64.decode(payload, android.util.Base64.NO_WRAP)
                    : payload.getBytes(StandardCharsets.UTF_8);
                if (bytes.length == 0 || bytes.length > LIMIT) throw new IllegalArgumentException();
                if (pptx && (bytes.length < 4 || bytes[0] != 0x50 || bytes[1] != 0x4b ||
                    bytes[2] != 3 || bytes[3] != 4)) throw new IllegalArgumentException();
                pendingReply = reply; pendingExport = bytes;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(pptx ? "application/vnd.openxmlformats-officedocument.presentationml.presentation" : "text/plain");
                intent.putExtra(Intent.EXTRA_TITLE, filename);
                startActivityForResult(intent, DOWNLOAD_REQUEST);
            } else { respond(reply, "error", "Unsupported action."); }
        } catch (Exception e) {
            pendingReply = null; pendingExport = null;
            respond(reply, "error", "Could not open or save a file. Check file format and size.");
        }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if ((request != IMPORT_REQUEST && request != EXPORT_REQUEST && request != DOWNLOAD_REQUEST) || pendingReply == null) return;
        JavaScriptReplyProxy reply = pendingReply;
        byte[] export = pendingExport;
        pendingReply = null; pendingExport = null;
        if (result != RESULT_OK || data == null || data.getData() == null || !"content".equals(data.getData().getScheme())) {
            respond(reply, "cancelled", ""); return;
        }
        Uri uri = data.getData();
        files.execute(() -> {
            try {
                if (request == IMPORT_REQUEST) {
                    byte[] bytes = readBounded(uri);
                    // Reject malformed UTF-8; the actual app's validated JSON importer handles schema checks.
                    String text = StandardCharsets.UTF_8.newDecoder()
                        .decode(java.nio.ByteBuffer.wrap(bytes)).toString();
                    runOnUiThread(() -> respond(reply, "import", text));
                } else {
                    if (export == null) throw new IllegalArgumentException();
                    try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                        if (out == null) throw new IllegalStateException();
                        out.write(export); out.flush();
                    }
                    runOnUiThread(() -> respond(reply, request == DOWNLOAD_REQUEST ? "downloaded" : "exported", ""));
                }
            } catch (Exception e) {
                runOnUiThread(() -> respond(reply, "error", "File read/write failed or exceeds 12 MB."));
            }
        });
    }
    private byte[] readBounded(Uri uri) throws Exception {
        try (InputStream in = getContentResolver().openInputStream(uri); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            if (in == null) throw new IllegalArgumentException();
            byte[] buf = new byte[8192];
            int n; int total = 0;
            while ((n = in.read(buf)) != -1) {
                total += n;
                if (total > LIMIT) throw new IllegalArgumentException();
                out.write(buf, 0, n);
            }
            if (total == 0) throw new IllegalArgumentException();
            return out.toByteArray();
        }
    }
    private void respond(JavaScriptReplyProxy reply, String type, String data) {
        try { reply.postMessage(new JSONObject().put("type", type).put("data", data).toString()); }
        catch (Exception ignored) { /* The user may have left the page; don't persist or log private content. */ }
    }
    @Override protected void onDestroy() {
        files.shutdownNow(); pendingReply = null; pendingExport = null;
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
