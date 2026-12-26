from pathlib import Path
from base64 import b64encode
import re
def text(f):return Path(f).read_text(encoding='utf-8')
def b64(f):return b64encode(Path(f).read_bytes()).decode('ascii')
js='\n'.join(text(name+'.js') for name in ['signal','modes','render','controls','transport','actions'])
js=js.replace('{{WAVE}}',text('peaks.json'))
license=text('FONT-LICENSE.txt')
vals={'SCRIPT':js,'CSS':text('studio.css'),'LICENSE':license,'MP3':b64('drift.mp3'),'REG':b64('400Regular.woff'),'BOLD':b64('700Bold.woff')}
page=re.sub(r'\{\{(\w+)\}\}',lambda m:vals[m[1]],text('shell.html'))
assert '{{' not in page and '<script' not in js and '</script' not in js
dest=Path('dist');dest.mkdir(exist_ok=True)
# Keep the public entry point and both offline download names byte-identical.
for target in [dest/'index.html', Path('index.html'), Path('Glyphwave.html')]:
    target.write_bytes(page.encode('utf-8'))
print('Built',len(page.encode()),'bytes')
