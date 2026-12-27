# DAI Christian Ng’äi Cauk — v1.13.7 web update

<div align="center">
<img src="dist/icon-192.png" width="112" alt="DAI Christian Songbook icon" />

### Christian songbook for the Dai-speaking community

**259 song lyrics · 108 supplied Sol-fa scores · Offline · Setlists · Bible and sermon notes · Song Finder**

[![Download APK](https://img.shields.io/badge/ANDROID-DOWNLOAD_APK-218838?style=for-the-badge&logo=android)](https://github.com/jbethang/dai-christian-songbook/raw/refs/heads/gh-pages/downloads/dai-songbook-v1.13.7-android.apk)
[![Web App](https://img.shields.io/badge/WEB-OPEN_APP-185abd?style=for-the-badge)](https://jbethang.github.io/dai-christian-songbook/)

</div>

## Downloads

| Platform | Install |
| --- | --- |
| Android phone/tablet 8.0+ (Church v1.13.7) | [Download signed APK](https://github.com/jbethang/dai-christian-songbook/raw/refs/heads/gh-pages/downloads/dai-songbook-v1.13.7-android.apk) |
| iPhone/iPad | [Install from Safari](https://jbethang.github.io/dai-christian-songbook/) → Share → Add to Home Screen · [Native iOS Xcode project (v1.13.7)](ios/README.md) |
| PC/Mac | [Open the web app](https://jbethang.github.io/dai-christian-songbook/) |
| Self-host | [Download v1.13.7 Cloudflare-ready ZIP](https://github.com/jbethang/dai-christian-songbook/releases/download/v1.13.7/dai-songbook-v1.13.7-web-upload.zip) |
| Integrity | [APK SHA-256](https://github.com/jbethang/dai-christian-songbook/raw/refs/heads/gh-pages/downloads/dai-songbook-v1.13.7-android.apk.sha256) |

**Current release: [v1.13.7 release notes and downloads](https://github.com/jbethang/dai-christian-songbook/releases/tag/v1.13.7)** · [All releases](https://github.com/jbethang/dai-christian-songbook/releases)

Web v1.13.2 adds ten selectable themes, 21 uniquely color-coded song categories, and preserves locally stored preferences, hides ambiguous score drafts from normal reading while retaining source data, and includes the Burmese rendering of Psalm 100:2 next to the cross, and includes a 15-color soft, Christian-inspired vector icon palette, a cross-and-hymnal app logo, and a clearer toggleable full-width reading mode. Presentation replaces the visible Plan Worship shortcut without deleting saved setlists. Choose existing song lyrics for projector slides or download a PowerPoint (.pptx) or UTF-8 text (.txt) locally. Twelve locally bundled Christian projector backgrounds (six original vector artworks and six licensed historical artworks/photographs; see [credits](release-tools/projection-art/SOURCES.md))—including cross, dove, Jesus illustration, mountains/lake, chapel windows and fellowship—can also be embedded into PowerPoint. The app is free to download. No account is required to use the public web app or signed Android APK. First web installation requires an online connection. Physical-device testing and proofreading of marked unclear symbols remain open; the current web and Church Android release is v1.13.7. Physical-device compatibility is not guaranteed.

**Android:** Open the downloaded APK and follow Android’s install prompts. Only install the APK from this official repository/release or the official web app. The APK includes the song catalog and works offline. **iOS:** Use the installable Safari web app now, or build the native iPhone/iPad project in [ios/](ios/README.md) on a Mac using Xcode. The native project targets iOS/iPadOS 16+ and bundles the current offline catalog. A signed public IPA or App Store release is not supplied.

The v1.13.7 web update adds visible one-shot interface motion and a replayable animation preview with reduced-motion support; reading and presentation text remain still.

## Appearance (web v1.8)

Four refined themes, locally installed Noto reading fonts with serif/sans/device choices, a more prominent search bar, compact worship tools, and book details inside Settings. Noto font license: [SIL OFL](dist/fonts/LICENSE.txt). Original lyric and Sol-fa content is unchanged.

## Song Finder (web v1.7)

Use the Song Finder button to search by Dai title, song number (including Burmese digits), a remembered lyric or a printed song group. It ranks local catalog matches, tolerates some spelling differences, and suggests a setlist that you can review and save. Search uses the locally bundled song catalog; there is no external API or account. Notes and queries stay on the device.

The original signed Android v1.6 APK remains available in the v1.6 release. The v1.13.2 Android Worship edition uses a separate application ID so it can coexist with v1.6. The native release is built and signed separately; the Church v1.13.7 APK uses a separate application ID for coexistence. Export your backup in the old app and import it in Church. The older releases remain available.

## GitHub Pages

Live site: https://jbethang.github.io/dai-christian-songbook/

The public website publishes from the root of the `gh-pages` branch. For a new release, update `dist/` on `main` and regenerate its service worker and CSP, then publish those static files to `gh-pages` while retaining `.nojekyll`. Do not commit any signing keys or credentials. The release page hosts the separately signed APK.

## Deploy

1. Copy the contents of the release's `dist/` folder to your web host's document root or a subdirectory, e.g. `https://example.com/songbook/`. Use a valid HTTPS certificate; offline installation does not work on ordinary insecure HTTP (localhost is a development exception).
2. Choose a public or private deployment according to your distribution rights. Avoid distributing hymnbook material without permission from the rights holder. A static app is not itself an authentication or DRM system. Any authorized device which installs it may keep a local offline copy, including after sign-out. To remove a copy, delete that site's browser/installed-app data.
3. Serve `index.html` as the default file. Serve `sw.js` as JavaScript and `manifest.json` as JSON or web manifest. Do not rewrite missing assets to an HTML login page or index.html.
4. Upload every release file together. Use atomic directory deployment if possible; do not change individual cached files after deployment. Run the release patch again after source/content changes to regenerate offline file hashes and CSP. Set `Cache-Control: no-cache` for `index.html`, `catalog.js`, `sw.js` and preferably the remaining static release files to help clients receive updates.
5. Open the site while online, wait until the app says “Offline saved”, then disable data/Wi-Fi and test a song. If installed from Safari, open from the Home Screen once while online, too. Storage quotas, private browsing, and OS/browser cleanup may remove app data. Restore an exported backup when necessary.

## Cloudflare Pages (Git integration)

Connect this public repository to a Pages project. Select the main branch, leave the build command blank, choose no framework, and set the build output directory to `dist`. Deploy on HTTPS. No database or server is required. Use the current Android APK from the v1.13.7 GitHub Release linked above.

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


## v1.13.7 — verified icon-style correction
- Smoother song selection, cached score availability and sorting, faster numeric search and simpler Song Search / Backup labels from v1.13.6.
- Corrects the older CSS override so Round, Square and Mixed local icon shapes are visibly distinct. Tap animation is local and respects reduced motion.
- Original catalog and lyrics byte-identical to v1.13.5 (SHA-256 b9612f565307c11f1e351dcf8c76464f9d37709da5287a911eadad789ed15051).
- Search, song finder, six synthetic backup round-trip assertions and offline cache hashes passed. Real device testing remains pending.
- APK SHA-256: `8e1f0b48584a892580b77e05f8056635c95c0b3cd435a472526cf8303f330f5f`.
