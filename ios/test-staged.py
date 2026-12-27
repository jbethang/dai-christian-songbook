#!/usr/bin/env python3
"""Check the iOS bundle's assets and content-security policy before compiling."""
from pathlib import Path
from html.parser import HTMLParser
import base64, hashlib, re, subprocess, tempfile
from stage import REQUIRED

bundle = Path(__file__).resolve().parent / 'Songbook/Web'
files = {f.relative_to(bundle).as_posix() for f in bundle.rglob('*') if f.is_file()}
assert files == REQUIRED
assert 'sw.js' not in files and not any(f.endswith('.apk') for f in files)

class Parser(HTMLParser):
    def __init__(self):
        super().__init__(); self.csp = ''; self.current = None; self.scripts = []; self.sources = []
    def handle_starttag(self, name, attrs):
        a = dict(attrs)
        if name == 'meta' and a.get('http-equiv') == 'Content-Security-Policy':
            self.csp = a['content']
        if name == 'script':
            if 'src' in a: self.sources.append(a['src'])
            else: self.current = ''
    def handle_data(self, text):
        if self.current is not None: self.current += text
    def handle_endtag(self, name):
        if name == 'script' and self.current is not None:
            self.scripts.append(self.current); self.current = None

source = (bundle / 'index.html').read_text()
p = Parser(); p.feed(source)
assert "connect-src 'none'" in p.csp and "worker-src 'none'" in p.csp
assert 'unsafe-eval' not in p.csp and set(p.sources).issubset(files)
assert source.count("DaiNative.postMessage(JSON.stringify({action:'export'") == 2
assert 'URL.createObjectURL(new Blob' not in source
assert 'navigator.clipboard.writeText' not in source
assert 'window.open(' not in source
with tempfile.TemporaryDirectory() as tmp:
    for i, script in enumerate(p.scripts):
        if not script.strip(): continue
        digest = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
        assert "'sha256-" + digest + "'" in p.csp
        f = Path(tmp) / f'{i}.js'; f.write_text(script)
        subprocess.run(['node', '--check', str(f)], check=True)
for f in bundle.rglob('*.js'):
    subprocess.run(['node', '--check', str(f)], check=True)
print('iOS offline bundle, local asset inventory, JS syntax and CSP checks passed.')
