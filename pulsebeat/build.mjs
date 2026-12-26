import { build } from 'esbuild';
import { writeFileSync, readFileSync } from 'fs';
const r = await build({ entryPoints: [process.argv[2] || 'src/main.js'], bundle: true, minify: true, format: 'iife', write: false, charset: 'utf8', legalComments: 'inline', target: ['es2020', 'safari15'],
  loader: { '.jpg': 'dataurl', '.mp3': 'dataurl', '.css': 'text' } });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const css = readFileSync('src/style.css', 'utf8');
const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<title>PULSE BEAT — EVERY SECOND MATTERS.</title>
<link rel="icon" href="data:,">
<meta name="claude:search" content="架空の街・東雲市の新人救急隊員になって出動し、オリジナル曲に合わせて光を叩く一人称の医療ドラマ×リズムアクション3Dゲーム。12章のストーリー、曲選択、緊急出動、練習、自由探索。">
<meta name="description" content="新人救急隊員として東雲市を駆ける一人称の医療ドラマ×リズムアクション">
<!-- three.js (MIT) / 人体データ: MakeHuman (CC0) / 効果音: NOX, Luka Aleksic (CC0) / 壁の質感: ambientCG Plaster002 (CC0) / 音楽: このゲームのために合成 -->
<style>${css}</style>
</head>
<body>
<canvas id="view"></canvas>
<div id="ui"></div>
<script>${js}</script>
</body>
</html>
`;
writeFileSync('index.html', html);
console.log('index.html', (html.length / 1024 | 0) + 'KB');
