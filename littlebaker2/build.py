#!/usr/bin/env python3
"""shell.html + src/*.js + assets -> index.html"""
import base64, glob, os
root = os.path.dirname(os.path.abspath(__file__))
def b64(p):
    return base64.b64encode(open(os.path.join(root, 'assets', p), 'rb').read()).decode()
assets = "const ASSETS={wc:'data:image/jpeg;base64,%s',wn:'data:image/jpeg;base64,%s',wr:'data:image/jpeg;base64,%s',handR:'%s',handL:'%s'};\n" % (
    b64('wood_c.jpg'), b64('wood_n.jpg'), b64('wood_r.jpg'), b64('right.glb'), b64('left.glb'))
files = sorted(glob.glob(os.path.join(root, 'src', '*.js')))
src = [open(f, encoding='utf-8').read() for f in files]
# imports stay at the top of the module, assets right after them
head, rest = src[0].split('\nconst V3', 1)
app = head + '\n' + assets + 'const V3' + rest + '\n' + '\n'.join(src[1:])
html = open(os.path.join(root, 'shell.html'), encoding='utf-8').read().replace('/*__APP__*/', app)
open(os.path.join(root, 'index.html'), 'w', encoding='utf-8').write(html)
print('index.html', len(html.encode()) // 1024, 'KB')
