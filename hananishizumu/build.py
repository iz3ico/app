#!/usr/bin/env python3
"""src/ を 1 つの index.html にまとめる。文字は使う字だけをドットの画像にして内蔵する。
必要なもの: pip install pillow fonttools brotli"""
import base64, io, json, pathlib
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
R = pathlib.Path(__file__).resolve().parent; S = R / 'src'; I = S / 'img'
NAMES = ['audio', 'maps', 'engine', 'story', 'main']
code = {n: (S / f'{n}.js').read_text('utf-8') for n in NAMES}
# 文字の画像
tt = TTFont(S / 'font' / 'dotgothic16.woff2'); cmap = tt.getBestCmap(); tt.flavor = None
buf = io.BytesIO(); tt.save(buf); buf.seek(0); face = ImageFont.truetype(buf, 16)
used = sorted(set(''.join(code.values())) | set('0123456789:/.-+ '))
chars = ''.join(c for c in used if ord(c) in cmap and ord(c) > 32)
miss = [c for c in used if ord(c) > 127 and ord(c) not in cmap]
if miss: print('フォントにない文字:', miss)
glyphs = Image.new('L', (1024, (len(chars) + 63) // 64 * 18), 0)
for i, c in enumerate(chars):
    t = Image.new('L', (16, 18), 0); ImageDraw.Draw(t).text((0, -2), c, font=face, fill=255)
    glyphs.paste(t.point(lambda v: 255 if v > 127 else 0), (i % 64 * 16, i // 64 * 18))
A = {}
def add(key, im, colors=0):
    if colors:  # 色数をしぼる
        a = im.getchannel('A').point(lambda v: 255 if v > 127 else 0); rgb = im.convert('RGB').quantize(colors, method=0, dither=0)
        if a.getextrema()[0] == 255: im = rgb
        else: im = rgb.convert('RGB'); im.putalpha(a)
    b = io.BytesIO(); im.save(b, 'PNG', optimize=True)
    A[key] = 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
add('font', Image.merge('RGBA', [Image.new('L', glyphs.size, 255)] * 3 + [glyphs]))
for m in ('room', 'front', 'crossing', 'shotengai', 'cafe', 'park', 'far'):
    for w in ('flower', 'dream'): add(f'{m}_{w}', Image.open(I / f'{m}_{w}.png').convert('RGBA'), 96)
add('title', Image.open(I / 'title.png').convert('RGBA'), 96); add('people', Image.open(I / 'people.png')); add('atlas', Image.open(I / 'atlas.png'))
data = json.dumps(dict(img=A, atlas=json.loads((I / 'atlas.json').read_text()), people=json.loads((I / 'people.json').read_text()), chars=chars), ensure_ascii=False)
s = '<script>const ASSETS=' + data.replace('</', '<\\/') + ';</script>\n<script>\n"use strict";\n' + '\n'.join(code[n] for n in NAMES) + '\n</script>'
html = (S / 'page.html').read_text('utf-8').replace('<!--SCRIPTS-->', s)
(R / 'index.html').write_text(html, 'utf-8'); print(len(html) // 1024, 'KB')
