#!/usr/bin/env python3
"""src/*.js + src/page.html -> index.html(テクスチャとメッシュは assets/)"""
import glob, pathlib
root = pathlib.Path(__file__).resolve().parent
js = "".join(open(f, encoding="utf-8").read() + "\n" for f in sorted(glob.glob(str(root / "src" / "*.js"))))
html = (root / "src" / "page.html").read_text(encoding="utf-8").replace("/*__JS__*/", js)
out = root / "index.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8")
print(out, len(html))
