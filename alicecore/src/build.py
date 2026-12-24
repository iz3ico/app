#!/usr/bin/env python3
"""src/ → index.html（1ファイル）"""
import pathlib, subprocess
src = pathlib.Path(__file__).resolve().parent
root = src.parent
out = root / 'bundle.js'
subprocess.run([str(root / 'node_modules/.bin/esbuild'), str(src / 'main.js'), '--bundle', '--minify', '--format=iife', '--charset=utf8', f'--outfile={out}', '--log-level=warning'], check=True, cwd=root)
js = out.read_text(encoding='utf-8').replace('</script', '<\\/script')
html = (src / 'shell.html').read_text(encoding='utf-8').replace('/*APP*/', js)
(root / 'index.html').write_text(html, encoding='utf-8')
out.unlink()
print('index.html', len(html.encode()) // 1024, 'KB')
