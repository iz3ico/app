#!/bin/bash
# littlebaker/src/* を連結して littlebaker/index.html をつくる
set -e
D=$(cd "$(dirname "$0")" && pwd); S=$D/src; O=$D/index.html
{
cat $S/00_head.html
echo '<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script>'
echo '<script type="module">'
for f in $S/0[1-9]_*.js; do echo "// ===== $(basename $f) ====="; cat $f; done
echo '</script>'
echo '</body>'
echo '</html>'
} > $O
wc -c $O
