#!/usr/bin/env python3
"""Static smoke test of staged assets (not a substitute for Android build/device tests)."""
import json, re, base64, hashlib, subprocess, tempfile
from pathlib import Path
from html.parser import HTMLParser
from xml.etree import ElementTree
root=Path(__file__).resolve().parent
bundle=root/'app/src/main/assets/songbook'
state=json.loads((root/'asset-build.json').read_text())
actual={f.relative_to(bundle).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in bundle.rglob('*') if f.is_file()}
assert state['files']==actual
assert 'sw.js' not in actual
class Parser(HTMLParser):
 def __init__(self):super().__init__();self.csp='';self.script=None;self.scripts=[]
 def handle_starttag(self,t,a):
  a=dict(a)
  if t=='meta' and a.get('http-equiv')=='Content-Security-Policy':self.csp=a['content']
  if t=='script' and 'src' not in a:self.script=''
 def handle_data(self,d):
  if self.script is not None:self.script+=d
 def handle_endtag(self,t):
  if t=='script' and self.script is not None:self.scripts.append(self.script);self.script=None
source=(bundle/'index.html').read_text()
p=Parser();p.feed(source)
assert "connect-src 'none'" in p.csp and "worker-src 'none'" in p.csp and 'unsafe-eval' not in p.csp
with tempfile.TemporaryDirectory() as tmp:
 for i,s in enumerate(p.scripts):
  h=base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()
  assert "'sha256-"+h+"'" in p.csp
  f=Path(tmp)/f'{i}.js';f.write_text(s);subprocess.run(['node','--check',str(f)],check=True)
for f in bundle.rglob('*.js'):subprocess.run(['node','--check',str(f)],check=True)
assert "URL.createObjectURL(new Blob" not in source
assert "DaiNative.postMessage(JSON.stringify({action:'export'" in source
manifest=ElementTree.parse(root/'app/src/main/AndroidManifest.xml').getroot()
assert not manifest.findall('uses-permission')
ns='{http://schemas.android.com/apk/res/android}'
app=manifest.find('application')
assert app.attrib[ns+'allowBackup']=='false'
assert app.attrib[ns+'usesCleartextTraffic']=='false'
for f in (root/'app/src/main/res').rglob('*.xml'):ElementTree.parse(f)
print('Staged assets, CSP hashes, JS syntax, XML and declared permission checks passed. Native Android compilation/device testing remains.')
