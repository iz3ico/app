#!/usr/bin/env python3
"""src/ を1枚の index.html にまとめる。  使い方: python3 build.py"""
import pathlib
root = pathlib.Path(__file__).resolve().parent
src = root / 'src'
order = ['30_art_chars.js', '40_art_bg.js', '20_audio.js', '50_engine.js', '60_title.js', '70_game.js', '75_panels.js',
         '80_common.js', '82_gags.js', '83_route_masaomi.js', '84_route_genzo.js', '85_route_soichiro.js',
         '86_route_charlie.js', '87_route_hanako.js', '88_route_fumi.js', '90_grand.js', '99_main.js']
missing = set(p.name for p in src.glob('*.js')) ^ set(order)
assert not missing, f'src/ と order が食い違っています: {missing}'
js = '\n'.join((src / f).read_text(encoding='utf-8') for f in order)
assert '</script' not in js
html = (src / 'shell.html').read_text(encoding='utf-8').replace('/*__JS__*/', js)
(root / 'index.html').write_text(html, encoding='utf-8')
print(f'index.html {len(html.encode())/1024:.0f}KB')
