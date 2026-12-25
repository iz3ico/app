#!/usr/bin/env python3
"""src/ をまとめて index.html を作る（esbuild で1本にする。`npm i esbuild` が必要）"""
import pathlib, subprocess, shutil
root = pathlib.Path(__file__).resolve().parent
esb = root / 'node_modules/.bin/esbuild'
cmd = [str(esb) if esb.exists() else shutil.which('esbuild') or 'esbuild', str(root / 'src/90_main.js'), '--bundle', '--format=esm',
       '--external:three', '--external:three/addons/*', '--charset=utf8']
js = subprocess.run(cmd, check=True, capture_output=True, text=True).stdout
html = (root / 'src/shell.html').read_text().replace('/*__JS__*/', js.replace('</script', '<\\/script'))
(root / 'index.html').write_text(html)
print('index.html', len(html) // 1024, 'KB')
