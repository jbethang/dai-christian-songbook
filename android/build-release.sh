#!/usr/bin/env bash
# Requires a real SDK/Gradle/JDK and the owner's signing key. Never distributes an unsigned APK.
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_HOME:=${ANDROID_SDK_ROOT:-}}"
: "${ANDROID_HOME:?Set ANDROID_HOME (Android SDK directory)}"
: "${DAI_KEYSTORE:?Set DAI_KEYSTORE to the release key outside this project}"
: "${DAI_KEY_ALIAS:?Set DAI_KEY_ALIAS}"
: "${DAI_KEYSTORE_PASSWORD:?Set DAI_KEYSTORE_PASSWORD securely in your shell}"
: "${DAI_KEY_PASSWORD:?Set DAI_KEY_PASSWORD securely in your shell}"
export DAI_KEYSTORE_PASSWORD DAI_KEY_PASSWORD
[[ -f "$ANDROID_HOME/platforms/android-35/android.jar" ]] || { echo 'Missing Android SDK platform 35' >&2; exit 1; }
buildtools="$ANDROID_HOME/build-tools/35.0.0"
for tool in zipalign apksigner aapt2; do [[ -x "$buildtools/$tool" ]] || { echo "Missing build tool: $tool" >&2; exit 1; }; done
command -v javac >/dev/null || { echo 'JDK 17 (javac) required' >&2; exit 1; }
if [[ -x ./gradlew ]]; then gradle_cmd=(./gradlew); elif command -v gradle >/dev/null; then gradle_cmd=(gradle); else echo 'Gradle 8.9 or generated Gradle wrapper required' >&2; exit 1; fi
version="$("${gradle_cmd[@]}" --version)"
grep -q '^Gradle 8\.9$' <<<"$version" || { echo 'Use pinned Gradle 8.9' >&2; exit 1; }
python3 - <<'PY'
import json,hashlib
from pathlib import Path
s=json.loads(Path('asset-build.json').read_text())
assert not s['developmentFixture'] and s['numberedLyrics']>=259, 'Do not release incomplete fixture'
root=Path('app/src/main/assets/songbook')
actual={x.relative_to(root).as_posix():hashlib.sha256(x.read_bytes()).hexdigest() for x in root.rglob('*') if x.is_file()}
assert actual==s['files'], 'Staged assets modified; regenerate before signed build'
PY
"${gradle_cmd[@]}" --no-daemon :app:assembleRelease
unsigned=app/build/outputs/apk/release/app-release-unsigned.apk
test -f "$unsigned"
mkdir -p output
tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT
"$buildtools/zipalign" -f 4 "$unsigned" "$tmpdir/aligned.apk"
"$buildtools/apksigner" sign --ks "$DAI_KEYSTORE" --ks-key-alias "$DAI_KEY_ALIAS" \
  --ks-pass env:DAI_KEYSTORE_PASSWORD --key-pass env:DAI_KEY_PASSWORD \
  --out "$tmpdir/signed.apk" "$tmpdir/aligned.apk"
"$buildtools/apksigner" verify --verbose --print-certs "$tmpdir/signed.apk"
"$buildtools/zipalign" -c 4 "$tmpdir/signed.apk"
permissions="$("$buildtools/aapt2" dump permissions "$tmpdir/signed.apk")"
printf '%s\n' "$permissions"
if grep -Eq 'android\.permission\.(INTERNET|ACCESS_NETWORK_STATE|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|MANAGE_EXTERNAL_STORAGE|READ_MEDIA_[A-Z_]+|CAMERA|RECORD_AUDIO|ACCESS_(FINE|COARSE|BACKGROUND)_LOCATION)' <<<"$permissions"; then
  echo 'Unexpected network, storage, camera, microphone or location permission; refusing release.' >&2; exit 1
fi
"$buildtools/aapt2" dump badging "$tmpdir/signed.apk" | grep -E '^package: .*org\.dai\.songbook\.worship'
mv "$tmpdir/signed.apk" output/dai-songbook-v1.13.2-android.apk
python3 - <<'PY'
import hashlib,pathlib
p=pathlib.Path('output/dai-songbook-v1.13.2-android.apk')
d=hashlib.sha256(p.read_bytes()).hexdigest()
p.with_suffix('.apk.sha256').write_text(d+'  '+p.name+'\n')
print('Signed APK and SHA-256:',p,d)
PY
