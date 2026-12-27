# Dai Ng’äi Cauk — Android direct-install project (v1.8)

**Status:** Android wrapper source and a pinned build pipeline, not a compiled or tested APK yet. The cloud computer available during preparation has a Java runtime but lacks the Java compiler, Gradle, Android SDK/platform and build tools, Android emulator/ADB, and release signing key. No signed APK was produced. The web PWA is a separate directly installable alternative on Android and iOS. Native Android APKs will not run on iPhone or iPad.

## Architecture & private data

- Android 8.0+ (API 26 minimum), Android 15/API 35 target, updated Android System WebView required. The existing responsive HTML/CSS/JavaScript Songbook is bundled in the APK; no download of song data at app startup. This is an **offline-first Android wrapper**, not a separate rewritten app.
- The source uses AndroidX WebViewAssetLoader with the reserved local HTTPS origin `appassets.androidplatform.net`. There is no INTERNET permission; unexpected resources/navigation are blocked. No `file://` page, arbitrary file or content access, exposed JavascriptInterface, remote analytics, third-party script, or broad storage permission. CSP restricts scripts and connections; no service worker is registered in the native app because the files are bundled.
- Favorites, edits, setlists and sermon notes stay in the app's private site storage. They are not automatically synchronized to a PWA or external cloud. Export/import explicitly chosen JSON files via the Android system file picker. The app uses a modern WebView origin- and main-frame-scoped channel for this narrow transfer, limited to 12 MB. An old WebView without this channel must be updated to use native backup.
- The external feedback draft opens only after the user confirms; sending from their mail app remains their action.
- Android backup is disabled/requested excluded by the manifest and data-extraction rules. Notes and exported JSON are not separately encrypted by the app; protect the device and choose private storage. Android device transfer behavior can vary by vendor. Uninstall/clear app storage deletes local data, so export a backup first. A signed APK contains an extractable offline copy of the hymnal; keep distribution private and respect the rights holder.

## Build on a machine with the Android SDK

1. Install [Android Studio](https://developer.android.com/studio) or official Android command-line tools. Install a full JDK 17, Python 3, Gradle 8.9 and these SDK packages:
   ```sh
   sdkmanager "platforms;android-35" "build-tools;35.0.0" "platform-tools"
   ```
   Review and accept applicable SDK licenses. Set `ANDROID_HOME` to the installed SDK, and configure `JAVA_HOME` for JDK 17. Build tooling is pinned to AGP 8.7.3, Gradle 8.9 and AndroidX WebKit 1.12.1. Verify dependency advisories before release.
2. From the release project directory, after the full v1.8 site has been reviewed and PWA patch applied, stage assets:
   ```sh
   python3 hymn-android/stage.py songbook/dist
   ```
   If using the self-host source ZIP, point to its `dist` folder instead. Staging requires all 259 numbered lyric records and v1.7 catalog metadata, copies only digital app assets (no raw hymn photos and no private user backup/device data), preserves the validated import/export flow and generates native CSP hashes. Do **not** use `--allow-incomplete` for production.
3. Open the `hymn-android` directory in Android Studio. Allow it to fetch the pinned Maven dependencies, or use CLI Gradle. If desired, generate the Gradle wrapper with a trusted Gradle 8.9 installation:
   ```sh
   cd hymn-android
   gradle wrapper --gradle-version 8.9 --distribution-type bin
   ```
   Review generated wrapper files and distribution integrity from the official Gradle distribution before use. There is no downloaded wrapper JAR checked into this preparation.
4. Generate or use the owner's **release signing key**, kept outside the source tree, protected by a strong password and securely backed up. Never share it or commit it. You must use the *same* release key and applicationId for future updates to keep install compatibility. Example (choose your own key identity and password):
   ```sh
   keytool -genkeypair -v -keystore ~/private-dai-release.jks \
     -alias dai-songbook -keyalg RSA -keysize 3072 -validity 10000
   ```
5. Set environment variables without printing passwords or putting them in shell history. Example for Bash:
   ```sh
   export DAI_KEYSTORE="$HOME/private-dai-release.jks"
   export DAI_KEY_ALIAS=dai-songbook
   read -rs -p 'Keystore password: ' DAI_KEYSTORE_PASSWORD; echo
   read -rs -p 'Key password: ' DAI_KEY_PASSWORD; echo
   export DAI_KEYSTORE_PASSWORD DAI_KEY_PASSWORD
   ./build-release.sh
   unset DAI_KEYSTORE_PASSWORD DAI_KEY_PASSWORD
   ```
   The script verifies exact staged files and build tool versions, creates unsigned output only as an intermediate, aligns it, signs it, checks the signature and Android package permissions, and writes the final `output/dai-songbook-v1.7.apk` and a SHA-256 file **only after verification succeeds**. No app store or publishing service is contacted.

Official references: [Android Gradle plugin versions](https://developer.android.com/build/releases/about-agp), [AndroidX WebKit](https://developer.android.com/jetpack/androidx/releases/webkit), [WebViewAssetLoader](https://developer.android.com/reference/androidx/webkit/WebViewAssetLoader), [WebView JavaScript messaging](https://developer.android.com/develop/ui/views/layout/webapps/native-api-access-jsbridge), [app signing](https://developer.android.com/studio/publish/app-signing).

## Test the APK before distributing

Native compilation and live Android testing must happen on the build machine:
- Install the signed build on an Android phone and tablet, including portrait and landscape. Update System WebView if needed. Check app content is visible with Wi-Fi and mobile data switched off, including a cold start.
- Search songs, switch lyric/score, scroll Sol-fa, theme and text size, add/reorder/play a setlist.
- Create a private note, close and restart the app; verify persistence. Export a JSON backup to a user-selected path, import valid backup, reject malformed or oversized files, cancel each picker. Verify existing data is unchanged after failed import.
- Test feedback button only opens a draft with the expected destination, and nothing sends automatically. Verify all nonapproved remote links remain blocked.
- Check APK signature, version, permissions and hash. Test install over a prior release signed with the same key; don't uninstall first (that deletes local data).

Direct installation: deliver the verified APK and its hash privately to the owner; Android may request permission for the chosen installer app to install from unknown sources. Enable this only for the intended installer and disable it afterward. Do not bypass Play Protect or ignore warnings about unknown signing identity.

Do not call it bug-free, security-audited or signed until the corresponding build and verification actually pass.


## v1.13.1 Worship Android edition

The new application ID is `org.dai.songbook.worship`, intentionally separate from the older `org.dai.songbook` APK. This allows both apps to coexist without an incompatible signature replacement. Export JSON in the old app and import it in the Worship edition if you want to transfer local edits, setlists, favorites or notes. Preserve the new release signing key privately outside the public repository. Native file downloads use Android's system document picker; no storage or internet permission is requested.

## v1.13.4 Church edition
Package ID: `org.dai.songbook.church`. This signed APK coexists with both earlier packages; it does not replace them. Import the JSON backup from the previous installation to carry forward personal data. The release bundles the v1.13.4 interface and reuses the verified v1.13.2 compiled native code (DEX unchanged). Future Church updates must retain this app ID and private release signing key.

The v1.13.7 Church update uses the same identity and signing key; includes a visible entrance/group animation and Settings animation preview.
