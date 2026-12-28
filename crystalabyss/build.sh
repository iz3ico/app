#!/bin/sh
# src/ を結合して index.html をつくる
cd "$(dirname "$0")" && cat src/00_head.html src/0[1-7]_*.js > index.html
