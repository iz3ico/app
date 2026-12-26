import { build } from 'esbuild';
import { writeFileSync } from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, charset: 'utf8', legalComments: 'inline', target: ['es2020', 'safari15'],
  loader: { '.jpg': 'dataurl', '.mp3': 'dataurl', '.css': 'text' } });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<title>BB CLEANUP — 倉庫のBB弾そうじ</title>
<meta name="claude:search" content="倉庫の床に散らばったBB弾を集めて売り、素手から巨大な回収マシンまで道具を育てて100%きれいにする一人称の3Dゲーム。PCはWASDとマウス、スマホは指で遊ぶ。掃除シミュレーター、収集と強化のカジュアルゲーム。">
<link rel="artifact-thumbnail" href="thumb.jpg">
<meta name="description" content="倉庫に散らばったBB弾を集めて売り、道具を育てて100%きれいにする一人称3Dゲーム">
<!-- three.js (MIT) https://threejs.org / sounds: Luka Aleksic (CC0) / textures: ambientCG Plaster002 (CC0) -->
</head>
<body style="margin:0;background:#20242e">
<canvas id="view"></canvas>
<div id="ui"></div>
<script>${js}</script>
</body>
</html>
`;
writeFileSync('index.html', html);
console.log('dist/index.html', (html.length / 1024 | 0) + 'KB');
