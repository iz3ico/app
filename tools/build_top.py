"""top_template.html の __THUMB_<id>__ を assets/<id>.jpg、__ART_<名前>__ を assets/museum/<名前>.webp の data URI に置きかえて index.html をつくる"""
import base64, re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
s = (root / 'top_template.html').read_text(encoding='utf-8')
def sub(m):
    p = root / 'assets' / f'{m.group(1)}.jpg'
    return 'data:image/jpeg;base64,' + base64.b64encode(p.read_bytes()).decode() if p.exists() else ''
def art(m):
    return 'data:image/webp;base64,' + base64.b64encode((root / 'assets' / 'museum' / f'{m.group(1)}.webp').read_bytes()).decode()
s = re.sub(r'__ART_([a-z]+)__', art, s)
(root / 'index.html').write_text(re.sub(r'__THUMB_([a-z0-9_-]+)__', sub, s), encoding='utf-8')
print('index.html built')
