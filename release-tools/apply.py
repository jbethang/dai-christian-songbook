#!/usr/bin/env python3
"""Run LAST after all release content/UI edits. Only edits the supplied dist dir."""
import argparse, base64, hashlib, html, json, re, shutil
from pathlib import Path
from PIL import Image, ImageDraw

here=Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument('dist', type=Path)
args=parser.parse_args()
dist=args.dist.resolve()
assert (dist/'index.html').is_file() and (dist/'catalog.js').is_file(), 'Expected Songbook dist directory'

# PNG variants required by many mobile Chromium install surfaces and Apple home-screen icons.
# Maskable icon maintains all critical content within a central safe circle.
def icon(path,size,maskable=False):
    n=768
    im=Image.new('RGB',(n,n),'#173e42')
    d=ImageDraw.Draw(im)
    for y in range(n):
        q=y/(n-1)
        d.line((0,y,n,y),fill=(round(19+17*q),round(53+52*q),round(62+22*q)))
    center=n//2
    scale=.76 if maskable else .92
    def pt(x,y):return (round(center+(x-96)*n/192*scale),round(center+(y-96)*n/192*scale))
    def stroke(points,color,w):
        coords=[pt(*p) for p in points]; width=round(w*n/192*scale)
        d.line(coords,fill=color,width=width,joint='curve')
        rad=width//2
        for xx,yy in (coords[0],coords[-1]):d.ellipse((xx-rad,yy-rad,xx+rad,yy+rad),fill=color)
    # Gold cross floating above cream open hymnal; green/gold music note on the page.
    stroke([(96,25),(96,83)],'#f4d083',9)
    stroke([(73,46),(119,46)],'#f4d083',9)
    left=[(34,92),(53,88),(72,90),(96,103),(96,150),(72,139),(53,137),(34,141)]
    right=[(96,103),(119,90),(139,88),(158,92),(158,141),(139,137),(119,139),(96,150)]
    d.polygon([pt(*x) for x in left],fill='#fff6e0')
    d.polygon([pt(*x) for x in right],fill='#e9f3e6')
    stroke([(96,103),(96,150)],'#d2b16b',3)
    stroke([(44,152),(60,147),(78,149),(96,158),(114,149),(132,147),(148,152)],'#f4d083',4)
    stroke([(126,119),(126,103),(140,100),(140,115)],'#206553',4)
    for x,y in [(121,120),(135,116)]:
        a,b=pt(x-5,y-4);c,e=pt(x+5,y+4);d.ellipse((a,b,c,e),fill='#206553')
    if not maskable:
        # Rounded tile with transparent corners is appropriate for regular icon and header.
        mask=Image.new('L',(n,n),0); ImageDraw.Draw(mask).rounded_rectangle((0,0,n-1,n-1),radius=round(n*.20),fill=255)
        im.putalpha(mask)
    im.resize((size,size),Image.Resampling.LANCZOS).save(path,optimize=True)

for name,size,maskable in [('icon-192.png',192,False),('icon-512.png',512,False),('icon-maskable-512.png',512,True),('apple-touch-icon.png',180,False)]:
    icon(dist/name,size,maskable)

manifest={
    'id':'./','name':"DAI CHRISTIAN NG'ÄI CAUK",'short_name':"Dai Ng’äi Cauk",
    'description':'Dai Christian hymnal · Tonic Solfa Edition',
    'lang':'my','start_url':'./','scope':'./','display':'standalone',
    'background_color':'#f4f6f3','theme_color':'#223f38',
    'icons':[
      {'src':'icon-192.png','sizes':'192x192','type':'image/png','purpose':'any'},
      {'src':'icon-512.png','sizes':'512x512','type':'image/png','purpose':'any'},
      {'src':'icon-maskable-512.png','sizes':'512x512','type':'image/png','purpose':'maskable'}
    ]
}
(dist/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
shutil.copyfile(here/'pwa-client.js',dist/'pwa-client.js')

p=dist/'index.html'
s=p.read_text(encoding='utf-8')
# Idempotent regeneration: remove old injected blocks before recomputing script hashes.
s=re.sub(r'<!-- dai-pwa-head:start -->.*?<!-- dai-pwa-head:end -->','',s,flags=re.S)
s=re.sub(r'<!-- dai-pwa-status:start -->.*?<!-- dai-pwa-status:end -->','',s,flags=re.S)
s=re.sub(r'<!-- dai-pwa-tail:start -->.*?<!-- dai-pwa-tail:end -->','',s,flags=re.S)
head='''<!-- dai-pwa-head:start -->
<meta name="referrer" content="no-referrer">
<meta name="apple-mobile-web-app-title" content="Dai Ng’äi Cauk">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="mobile-web-app-capable" content="yes">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="icon" type="image/png" href="icon-192.png">
<style>
.pwa-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:12px 0 0;padding:10px 14px;border:1px solid var(--line);border-radius:13px;background:var(--surface);font-size:.83rem}
.pwa-bar #pwaStatus{color:var(--muted);flex:1;min-width:160px}.pwa-bar #pwaStatus[data-state=ready]{color:var(--brand);font-weight:700}.pwa-actions{display:flex;gap:6px;flex-wrap:wrap}.pwa-actions .btn{font-size:.8rem;min-height:44px;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;text-align:center;white-space:normal}.pwa-actions [hidden]{display:none!important}
.pwa-guide{font-size:.95rem}.pwa-guide ol{padding-inline-start:1.45rem}.pwa-guide li{margin:.5rem 0}.pwa-guide p{margin:.7rem 0;color:var(--muted)}.pwa-guide .pwa-notice{padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--accent)}
@media(max-width:480px){.pwa-bar{padding:8px 10px;gap:5px}.pwa-actions{width:100%}.pwa-actions .btn{flex:1}.pwa-bar #pwaStatus{font-size:.78rem}}
</style>
<!-- dai-pwa-head:end -->'''
bar='''<!-- dai-pwa-status:start -->
<section class="pwa-bar" aria-label="Offline and installation"><span id="pwaStatus" role="status" aria-live="polite">◌ Preparing offline / Offline ပြင်ဆင်နေသည်</span><div class="pwa-actions"><button id="pwaInstall" type="button" class="btn ui-icon" data-icon="download" hidden>Install web app / ထည့်သွင်းရန်</button><a id="apkDownload" class="btn primary ui-icon" data-icon="download" href="https://github.com/jbethang/dai-christian-songbook/raw/refs/heads/gh-pages/downloads/dai-songbook-v1.13.4-android.apk" rel="noopener noreferrer">Android Church APK v1.13.4 · GitHub Download</a><button id="pwaUpdate" type="button" class="btn primary ui-icon" data-icon="refresh" hidden>Update / အဆင့်မြှင့်ရန်</button></div></section>
<!-- dai-pwa-status:end -->'''
tail='''<!-- dai-pwa-tail:start -->
<dialog id="pwaInstructions" class="pwa-guide"><h2>Install on your device</h2>
<h3>Android phone / tablet</h3><p><a class="btn primary ui-icon" data-icon="download" id="apkGuideDownload" href="https://github.com/jbethang/dai-christian-songbook/raw/refs/heads/gh-pages/downloads/dai-songbook-v1.13.4-android.apk" rel="noopener noreferrer">Download signed Android Church APK v1.13.4</a></p><p>The Church APK installs separately from earlier Songbook and Worship editions. Keep the old app and import its exported JSON backup to move personal notes and favorites. / App အဟောင်းကို မဖျက်ဘဲ JSON Backup ဖြင့် ကိုယ်ပိုင်အချက်အလက်များ ပြောင်းယူပါ။</p><ol><li>Open this app in Chrome or Edge.</li><li>Tap the browser menu ⋮, then Install app or Add to Home screen.</li></ol>
<h3>iPhone / iPad</h3><ol><li>Open this app in Safari.</li><li>Tap Share, then Add to Home Screen, and confirm Add.</li></ol>
<div class="pwa-notice"><strong>Offline / အင်တာနက်မရှိလျှင်</strong><p>Open the installed app while online once, then wait for “Offline saved”. You can then read the saved songs without a connection. Browser storage may be cleared by the device; export personal data regularly. / ပထမအကြိမ် အင်တာနက်ဖြင့် ဖွင့်ပြီး Offline အသင့် ဖြစ်သည်အထိ စောင့်ပါ။ ကိုယ်ပိုင်အချက်အလက်များကို Backup ထုတ်ထားပါ။</p></div>
<div class="actions"><button id="pwaClose" type="button" class="btn primary">Close / ပိတ်ရန်</button></div></dialog>
<script src="pwa-client.js"></script>
<!-- dai-pwa-tail:end -->'''
assert '</head>' in s and '</body>' in s
s=s.replace('</head>',head+'</head>',1)
hero=re.search(r'<section\b[^>]*class=["\'][^"\']*\bhero\b[^"\']*["\'][^>]*>.*?</section>',s,flags=re.S)
if hero:
    s=s[:hero.end()]+bar+s[hero.end():]
else:
    s=s.replace('</main>',bar+'</main>',1)
s=s.replace('</body>',tail+'</body>',1)

# Strong CSP for static hosting. Exact hashes allow only approved inline scripts;
# existing CSS includes dynamic style attributes so inline CSS is allowed.
# Regenerate hashes after any later edit via this patch.
hashes=[]
for attrs,script in re.findall(r'<script\b([^>]*)>(.*?)</script>',s,flags=re.S|re.I):
    if re.search(r'\bsrc\s*=',attrs,re.I) or not script.strip():continue
    hashes.append("'sha256-"+base64.b64encode(hashlib.sha256(script.encode('utf-8')).digest()).decode()+"'")
csp=("default-src 'self'; script-src 'self' "+' '.join(hashes)+"; style-src 'self' 'unsafe-inline'; "
     "img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; "
     "manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self' mailto:; frame-src 'none'")
# Place CSP before stylesheet/script resources.
s=s.replace('<!-- dai-pwa-head:start -->', '<!-- dai-pwa-head:start -->', 1)
# Keep CSP inside the managed marker while prior to original scripts. Add its own managed tag for regeneration.
s=re.sub(r'<meta\s+http-equiv="Content-Security-Policy"\s+data-dai-pwa="1"\s+content="[^"]*">','',s)
s=s.replace('<meta charset="utf-8">','<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" data-dai-pwa="1" content="'+html.escape(csp,quote=True)+'">',1)
p.write_text(s,encoding='utf-8')

# Hash all final static release assets. No source photographs, caches, backups, or notes.
allowed={'.html','.js','.css','.json','.svg','.png','.webmanifest','.woff','.woff2'}
files={}
for f in sorted(dist.rglob('*')):
    if f.is_file() and f.suffix.lower() in allowed and f.name!='sw.js' and not any(part.startswith('.') for part in f.relative_to(dist).parts):
        files[f.relative_to(dist).as_posix()]=hashlib.sha256(f.read_bytes()).hexdigest()
assert 'index.html' in files and 'catalog.js' in files and 'pwa-client.js' in files
template=(here/'sw-template.js').read_text()
release=hashlib.sha256((json.dumps(files,sort_keys=True)+template).encode()).hexdigest()[:20]
worker=template.replace('__RELEASE__',json.dumps(release)).replace('__FILES__',json.dumps(files,indent=2))
(dist/'sw.js').write_text(worker,encoding='utf-8')
print(f'PWA ready: release {release}; {len(files)} files; {len(hashes)} inline script hashes')
