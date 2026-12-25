#!/bin/sh
# src/ を app.js にまとめて index.html をつくる（three@0.160.0 と esbuild が必要: npm i three@0.160.0 esbuild）
set -e
cd "$(dirname "$0")"
npx esbuild src/main.js --bundle --format=esm --minify --target=es2022 --outfile=app.js --log-level=warning
V=$(shasum app.js | cut -c1-8)
sed "s#src=\"app.js\"#src=\"app.js?v=$V\"#" src/index.html > index.html
