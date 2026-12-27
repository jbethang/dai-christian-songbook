#!/usr/bin/env python3
"""Stage existing Songbook web assets into the iOS app; never modify dist."""
import argparse
import base64
import hashlib
import html
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REQUIRED = {
    'index.html', 'catalog.js', 'appearance.css', 'presentation.js',
    'presentation-template.js', 'projection-backgrounds.js',
    'smart-assistant.js', 'song-search.js', 'pwa-client.js', 'manifest.json',
    'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png',
    'icon.svg', 'fonts/LICENSE.txt',
    *('fonts/' + name + '.woff' for name in (
        'NotoSans-Bold', 'NotoSans-Regular', 'NotoSansMyanmar-Bold',
        'NotoSansMyanmar-Regular', 'NotoSerif-Bold', 'NotoSerif-Regular')),
}
BACKUP = (r"const a=document\.createElement\('a'\);a\.href=URL\.createObjectURL\(new Blob\(\[JSON\.stringify\(([^\n]*?)\)\],\{type:'application/json'\}\)\);a\.download='(dai-christian-ngai-cauk-backup\.json|dai-songbook-recovery\.json)';a\.click\(\);setTimeout\(\(\)=>URL\.revokeObjectURL\(a\.href\),5000\)")

def patch(source):
    def backup(match):
        payload, name = match.groups()
        kind = 'recovery' if 'recovery' in name else 'backup'
        return "window.DaiNative.postMessage(JSON.stringify({action:'export',kind:" + json.dumps(kind) + ",data:JSON.stringify(" + payload + ")}));"
    source, n = re.subn(BACKUP, backup, source)
    if n != 2 or 'URL.createObjectURL(new Blob' in source:
        raise ValueError('Backup transport changed; review before building.')
    old = "window.open('https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(DEVELOPER_EMAIL)+'&su='+encodeURIComponent(r.subject)+'&body='+encodeURIComponent(r.body),'_blank','noopener,noreferrer')"
    if old not in source:
        raise ValueError('Feedback navigation changed; review before building.')
    source = source.replace(old, "window.location.href='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(DEVELOPER_EMAIL)+'&su='+encodeURIComponent(r.subject)+'&body='+encodeURIComponent(r.body)")
    old = "await navigator.clipboard.writeText('To: '+DEVELOPER_EMAIL+'\\nSubject: '+r.subject+'\\n\\n'+r.body);toast('Copied. Paste in your email app.')"
    if old not in source:
        raise ValueError('Feedback clipboard changed; review before building.')
    source = source.replace(old, "window.DaiNative.postMessage(JSON.stringify({action:'copy',data:'To: '+DEVELOPER_EMAIL+'\\nSubject: '+r.subject+'\\n\\n'+r.body}))")
    source = source.replace('Preparing offline / Offline ပြင်ဆင်နေသည်',
                            'Offline built in / အင်တာနက်မလိုဘဲ သုံးနိုင်သည်')
    hashes = []
    for attrs, script in re.findall(r'<script\b([^>]*)>(.*?)</script>', source, re.I | re.S):
        if not re.search(r'\bsrc\s*=', attrs, re.I) and script.strip():
            hashes.append("'sha256-" + base64.b64encode(hashlib.sha256(script.encode()).digest()).decode() + "'")
    csp = ("default-src 'self'; script-src 'self' " + ' '.join(hashes) +
           "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; "
           "connect-src 'none'; worker-src 'none'; manifest-src 'self'; object-src 'none'; "
           "base-uri 'none'; form-action 'self' mailto:; frame-src 'none'")
    source, n = re.subn(r'<meta\s+http-equiv="Content-Security-Policy"\s+data-dai-pwa="1"\s+content="[^"]*">',
        '<meta http-equiv="Content-Security-Policy" content="' + html.escape(csp, quote=True) + '">', source)
    if n != 1:
        raise ValueError('Expected a single generated CSP tag.')
    return source

def stage(dist, skip_icon=False, fixture=False):
    dist = dist.resolve()
    for rel in REQUIRED:
        path = dist / rel
        if not path.is_file() or path.is_symlink() or not path.resolve().is_relative_to(dist):
            raise ValueError('Missing or invalid asset: ' + rel)
    raw = (dist / 'catalog.js').read_text(encoding='utf-8')
    catalog = json.loads(raw.split('=', 1)[1].strip().rstrip(';'))
    numbered = {int(s['number']) for s in catalog['songs'] if str(s.get('number', '')).isdigit() and s.get('lyrics')}
    if not fixture and not set(range(1, 260)).issubset(numbered):
        raise ValueError('All 259 numbered songs must exist in the source catalog.')
    source = patch((dist / 'index.html').read_text(encoding='utf-8'))
    if 'DaiNative.postMessage' not in (dist / 'presentation.js').read_text(encoding='utf-8'):
        raise ValueError('Native presentation download transport is missing.')
    destination = ROOT / 'Songbook' / 'Web'
    with tempfile.TemporaryDirectory(dir=destination.parent) as tmp:
        staged = Path(tmp) / 'Web'
        staged.mkdir()
        for rel in sorted(REQUIRED):
            out = staged / rel
            out.parent.mkdir(parents=True, exist_ok=True)
            if rel == 'index.html':
                out.write_text(source, encoding='utf-8')
            elif rel == 'pwa-client.js':
                shutil.copyfile(ROOT / 'native-client.js', out)
            else:
                shutil.copyfile(dist / rel, out)
        if destination.exists():
            shutil.rmtree(destination)
        shutil.move(str(staged), destination)
    if not skip_icon:
        # macOS's sips keeps the existing artwork and makes an opaque 1024px icon.
        icon = ROOT / 'Songbook/Assets.xcassets/AppIcon.appiconset/AppIcon.png'
        with tempfile.TemporaryDirectory() as tmp:
            jpg = str(Path(tmp) / 'icon.jpg')
            subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', 'best',
                            '-z', '1024', '1024', str(dist / 'icon-512.png'), '--out', jpg], check=True)
            subprocess.run(['sips', '-s', 'format', 'png', jpg, '--out', str(icon)], check=True)
    print(f'Staged {len(REQUIRED)} assets; numbered songs: {len(numbered)}; fixture: {fixture}')

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('dist', type=Path)
    p.add_argument('--skip-icon', action='store_true', help='Linux-only static checks; not a device build')
    p.add_argument('--fixture', action='store_true', help='Development-only incomplete catalog; not for distribution')
    a = p.parse_args()
    stage(a.dist, a.skip_icon, a.fixture)
