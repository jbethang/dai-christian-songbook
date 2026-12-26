# Dai Christian Ng’äi Cauk — Self-hosting

This is a static, installable web app (PWA). It does not require a backend or database. Android phones/tablets, iPhone and iPad can install it directly from a browser. The signed Android APK is available in Releases and in the deployed static directory. iPhone and iPad can use the web installation; no native IPA is supplied.

## Deploy

1. Copy the contents of the release's `dist/` folder to your web host's document root or a subdirectory, e.g. `https://example.com/songbook/`. Use a valid HTTPS certificate; offline installation does not work on ordinary insecure HTTP (localhost is a development exception).
2. Choose a public or private deployment according to your distribution rights. Avoid distributing hymnbook material without permission from the rights holder. A static app is not itself an authentication or DRM system. Any authorized device which installs it may keep a local offline copy, including after sign-out. To remove a copy, delete that site's browser/installed-app data.
3. Serve `index.html` as the default file. Serve `sw.js` as JavaScript and `manifest.json` as JSON or web manifest. Do not rewrite missing assets to an HTML login page or index.html.
4. Upload every release file together. Use atomic directory deployment if possible; do not change individual cached files after deployment. Run the release patch again after source/content changes to regenerate offline file hashes and CSP. Set `Cache-Control: no-cache` for `index.html`, `catalog.js`, `sw.js` and preferably the remaining static release files to help clients receive updates.
5. Open the site while online, wait until the app says “Offline saved”, then disable data/Wi-Fi and test a song. If installed from Safari, open from the Home Screen once while online, too. Storage quotas, private browsing, and OS/browser cleanup may remove app data. Restore an exported backup when necessary.

## Cloudflare Pages (Git integration)

Connect this public repository to a Pages project. Select the main branch, leave the build command blank, choose no framework, and set the build output directory to `dist`. Deploy on HTTPS. No database or server is required. The APK is also available from `/dai-songbook-v1.6.apk` on the deployed site.

## Editing and updates

Edit `dist/catalog.js` for the song catalog and `dist/index.html` for the interface. Run `python3 release-tools/apply.py dist` to regenerate the PWA release cache and CSP before deploying. Keep published APK update versions signed with the same release signing key; never commit the signing key or password to the repository. See `android/README.md` for build instructions.

## Install

- **Android:** Chrome or Edge → browser menu → Install app or Add to Home screen. Some devices also show an Install button in the app.
- **iPhone / iPad:** Safari → Share → Add to Home Screen → Add. Launch the home-screen app and wait until “Offline saved” while online.
- **Desktop:** Chrome or Edge's installation option if supported. The app also runs in a normal browser.

Updates download online in a separate verified cache. When prompted, save open edits before accepting Update; the app reloads with the new release. Old release caches are removed only after a new release activates. No personal notes or setlists are sent to a server. They are kept in the browser/device's site storage; export backups regularly. Device storage and exported JSON are not encrypted by this app: protect your device and backups.

## Security headers

The HTML contains a CSP that prohibits unapproved scripts, third-party network requests, objects, and frames. On self-hosting, serve additional HTTP security headers where supported:

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `X-Frame-Options: DENY` (or equivalent CSP HTTP header `frame-ancestors 'none'`; this is not supported by meta CSP)
- `Strict-Transport-Security: max-age=31536000` (only after confirming HTTPS is stable)

For Nginx, apply these directives in the HTTPS site/server block, adjusting authentication and host paths for your configuration:

```nginx
add_header X-Content-Type-Options nosniff always;
add_header Referrer-Policy no-referrer always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
add_header X-Frame-Options DENY always;
add_header Strict-Transport-Security "max-age=31536000" always;
add_header Cache-Control "no-cache" always;
```

Do not add public analytics or external scripts unless you deliberately review and approve them. Do not put private credentials in any JavaScript or JSON bundle.
