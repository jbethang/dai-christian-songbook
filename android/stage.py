#!/usr/bin/env python3
"""Stage the final static Songbook release into the Android wrapper without modifying source dist."""
import argparse, base64, hashlib, html, json, re, shutil, tempfile
from pathlib import Path
import xml.etree.ElementTree as ET

here=Path(__file__).resolve().parent
p=argparse.ArgumentParser()
p.add_argument('dist',type=Path)
p.add_argument('--allow-incomplete',action='store_true',help='Development-only fixture; do not build/distribute as the final APK')
a=p.parse_args()
dist=a.dist.resolve()
assert dist.is_dir() and (dist/'catalog.js').is_file() and (dist/'index.html').is_file()
catalog_text=(dist/'catalog.js').read_text(encoding='utf-8')
catalog=json.loads(catalog_text.split('=',1)[1].strip().rstrip(';'))
songs=catalog.get('songs',[])
if not a.allow_incomplete:
    numbered={int(s['number']) for s in songs if str(s.get('number','')).isdigit() and s.get('lyrics')}
    if not set(range(1,260)).issubset(numbered):
        raise SystemExit('Final Android staging requires all 259 numbered lyric records. Use --allow-incomplete for a development fixture only.')
    if str(catalog.get('version','')).lstrip('v')!='1.7':
        raise SystemExit('Expected final v1.7 catalogue version.')
source=(dist/'index.html').read_text(encoding='utf-8')
if 'pwa-client.js' not in source:
    raise SystemExit('Apply the final PWA patch to dist first.')
# Only trusted static assets. Raw hymnbook photos are not staged. Reject unrecognized paths.
allowed_images={'icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png','icon.svg'}
assets={}
for f in dist.rglob('*'):
    if f.is_symlink():raise ValueError('Symlinks are not allowed in release assets')
    if not f.is_file():continue
    rel=f.relative_to(dist).as_posix()
    if not re.fullmatch(r'[A-Za-z0-9_/-]+(?:\.[A-Za-z0-9_-]+)+',rel) or '..' in rel:
        continue
    if rel=='sw.js':continue
    if f.suffix in {'.html','.js','.css','.woff','.woff2'} or rel in allowed_images or rel in {'manifest.json','catalog.json','fonts/LICENSE.txt'}:
        assets[rel]=f
assert {'index.html','catalog.js','pwa-client.js','icon-192.png'}.issubset(assets)

# Keep the app's own privacy confirmation and validation, replacing ONLY browser download transport.
download_pattern=r"const a=document\.createElement\('a'\);a\.href=URL\.createObjectURL\(new Blob\(\[JSON\.stringify\(([^\n]*?)\)\],\{type:'application/json'\}\)\);a\.download='(dai-christian-ngai-cauk-backup\.json|dai-songbook-recovery\.json)';a\.click\(\);setTimeout\(\(\)=>URL\.revokeObjectURL\(a\.href\),5000\)"
def replace_download(m):
    payload,filename=m.groups()
    if "const a=document" in payload:raise ValueError("Unexpected nested download block")
    kind=json.dumps("recovery" if filename=="dai-songbook-recovery.json" else "backup")
    return "if(!window.DaiNative){toast('Update Android System WebView to export a backup.');return;}window.DaiNative.postMessage(JSON.stringify({action:'export',kind:"+kind+",data:JSON.stringify("+payload+")}));"
source,n=re.subn(download_pattern,replace_download,source)
if n not in (1,2) or "URL.createObjectURL(new Blob" in source:
    raise SystemExit("Could not identify every backup-export transport. Review final index.html and adjust staging patch.")
# Make Gmail navigation explicit so the WebViewClient can redirect externally only after review.
source=source.replace("window.open('https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(DEVELOPER_EMAIL)+'&su='+encodeURIComponent(r.subject)+'&body='+encodeURIComponent(r.body),'_blank','noopener,noreferrer')",
    "window.location.href='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(DEVELOPER_EMAIL)+'&su='+encodeURIComponent(r.subject)+'&body='+encodeURIComponent(r.body)")
# Regenerate the release's restrictive CSP script hashes after changing a single inline script block.
hashes=[]
for attrs,script in re.findall(r'<script\b([^>]*)>(.*?)</script>',source,flags=re.S|re.I):
    if re.search(r'\bsrc\s*=',attrs,re.I) or not script.strip():continue
    hashes.append("'sha256-"+base64.b64encode(hashlib.sha256(script.encode('utf-8')).digest()).decode()+"'")
csp=("default-src 'self'; script-src 'self' "+' '.join(hashes)+"; style-src 'self' 'unsafe-inline'; "
     "img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; worker-src 'none'; "
     "manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self' mailto:; frame-src 'none'")
source,n=re.subn(r'<meta\s+http-equiv="Content-Security-Policy"\s+data-dai-pwa="1"\s+content="[^"]*">',
  '<meta http-equiv="Content-Security-Policy" content="'+html.escape(csp,quote=True)+'">',source)
if n!=1:raise SystemExit('Expected one generated CSP tag.')
# Native install is already installed; no PWA service worker or site install dialog.
source=source.replace('Preparing offline / Offline ပြင်ဆင်နေသည်','Offline built in / အင်တာနက်မလိုဘဲ သုံးနိုင်သည်')
src=here/'app/src/main'
destination=src/'assets/songbook'
destination.parent.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(dir=destination.parent) as tmp:
    staged=Path(tmp)/'songbook';staged.mkdir()
    for rel,f in assets.items():
        out=staged/rel;out.parent.mkdir(parents=True,exist_ok=True)
        if rel=='index.html':out.write_text(source,encoding='utf-8')
        elif rel=='pwa-client.js':shutil.copyfile(here/'native-client.js',out)
        else:shutil.copyfile(f,out)
    if destination.exists():shutil.rmtree(destination)
    shutil.move(str(staged),destination)
# Use the supplied PWA icon for Android's launcher.
icons=src/'res/mipmap-hdpi';icons.mkdir(parents=True,exist_ok=True)
shutil.copyfile(assets['icon-192.png'],icons/'ic_launcher.png')
state={'version':catalog.get('version'),'numberedLyrics':sum(bool(s.get('lyrics')) for s in songs),
       'developmentFixture':a.allow_incomplete,'files':{rel:hashlib.sha256((destination/rel).read_bytes()).hexdigest() for rel in sorted(assets)}}
(here/'asset-build.json').write_text(json.dumps(state,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Staged',len(assets),'bundled static files; development fixture:',a.allow_incomplete)
