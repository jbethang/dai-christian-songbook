# DAI Christian Ng’äi Cauk for iPhone and iPad (v1.13.7)

Native iOS source for the existing Songbook release. The app bundles the exact current `dist/` song catalog, supplied scores, interface, fonts and presentation resources rather than depending on an internet connection or changing the Android release. iOS/iPadOS 16 or newer is the development target.

## Use on an iPhone or iPad now

1. Open [the public Songbook web app](https://jbethang.github.io/dai-christian-songbook/) in Safari.
2. Tap **Share → Add to Home Screen**.
3. Open from the Home Screen with internet once, and wait for **Offline saved**. Export your personal backup regularly.

This installable web app is separate from the native build. No Apple signing is needed for this option.

## Build the native app on a Mac

Install Xcode (16 or newer), Python 3.10+ and Node.js, then from the repository root:

```bash
python3 ios/stage.py dist
python3 ios/test-staged.py
open ios/Songbook.xcodeproj
```

Select the **Songbook** scheme and an iPhone/iPad simulator, then Run. For a physical device, select the target's **Signing & Capabilities**, choose your Apple development team, and use a bundle identifier registered to your team (default: `org.dai.songbook.church`). Select your connected iPhone/iPad and Run.

For TestFlight or App Store distribution, sign and archive the app in Xcode and follow the Apple Developer / App Store Connect distribution and review process. The unsigned device build and simulator artifact are developer artifacts, not installable public IPA downloads. No certificates or credentials are stored in the repository.

## Native behavior

- Bundled catalog and UI, with local WebKit storage for favorites, edits, setlists, preferences and sermon notes.
- Files picker for backup import/export, text and PowerPoint downloads (12 MB limit); the same existing Songbook backup validation is reused.
- Explicit local clipboard action and confirmation before opening supported external feedback/developer links.
- No remote content loads inside the app; the offline asset manifest includes only current web resources. Android APKs and service-worker install logic are not included.
- iPhone/iPad responsive layout and portrait/landscape support. The projector dialog uses the existing in-app presentation layout.

## Verification

[GitHub Actions](https://github.com/jbethang/dai-christian-songbook/actions/workflows/ios-build.yml) stages the full catalog, checks JavaScript and CSP, and compiles simulator and unsigned device builds. The build log and downloadable artifacts are available only once a run completes successfully.

Before distribution, test on physical iPhone and iPad: cold launch in airplane mode, Dai/Burmese text and search, supplied scores, favorites after app restart, private notes, JSON backup round-trip, TXT/PPTX exports, projector slides, feedback handoff, portrait/landscape and large text. The source addition is not a signed or App Store-approved release.
