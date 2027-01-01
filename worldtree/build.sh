#!/bin/sh
cd "$(dirname "$0")" && cat src/00_head.html src/0[1-9]_*.js src/10_main.js > index.html
