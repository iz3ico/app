#!/usr/bin/env python3
"""src/ を1つの index.html にまとめる。文字は使う字だけに間引いて内蔵する。"""
import base64,glob,io,pathlib,re
R=pathlib.Path(__file__).resolve().parent;S=R/'src'
js='\n'.join(p.read_text('utf-8') for p in sorted(S.glob('*.js')))
body=(S/'body.html').read_text('utf-8');css=(S/'style.css').read_text('utf-8')
imgs='{'+','.join(f'{p.stem}:"data:image/png;base64,{base64.b64encode(p.read_bytes()).decode()}"' for p in sorted((S/'img').glob('*.png')))+'}'
def b64(p): return base64.b64encode(p.read_bytes()).decode()
fd=S/'fonts'
css="@font-face{font-family:LGDot;src:url(data:font/woff2;base64,%s) format('woff2')}@font-face{font-family:LGLogo;src:url(data:font/woff2;base64,%s) format('woff2')}"%(b64(fd/'dot.woff2'),b64(fd/'logo.woff2'))+css
html=f'''<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>LAST GUEST ― THE HOTEL OF FORGOTTEN SOULS</title><meta name="description" content="忘れられた者たちのホテルで、夜勤の受付係になる。2Dドット絵のミステリーアドベンチャー。"><meta name="theme-color" content="#07050b"><meta name="apple-mobile-web-app-capable" content="yes">
<style>{css}</style></head><body>
{body}
<script>const IMG={imgs};
{js}</script></body></html>'''
(R/'index.html').write_text(html,'utf-8');print(len(html)//1024,'KB')
