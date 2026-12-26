import * as esbuild from 'esbuild';
import { writeFileSync } from 'fs';

const common = { bundle: true, format: 'iife', minify: true, target: 'es2020', charset: 'utf8', write: false, legalComments: 'inline' };
const worker = await esbuild.build({ ...common, entryPoints: ['src/worker.js'] });
const main = await esbuild.build({ ...common, entryPoints: ['src/main.js'], loader: { '.css': 'text' }, define: { __WORKER_SRC__: JSON.stringify(worker.outputFiles[0].text) } });
const js = main.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>BEATSHOT — NEON PULSE CITY</title>
<meta name="claude:search" content="3D rhythm FPS aim game. Shoot targets on the beat in Neon Pulse City. リズムに合わせて撃つ音楽FPS">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%235b2fc0'/%3E%3Ccircle cx='32' cy='32' r='18' fill='none' stroke='%232ff3ff' stroke-width='6'/%3E%3Ccircle cx='32' cy='32' r='6' fill='%23ff4fc3'/%3E%3C/svg%3E">
</head>
<body>
<canvas id="view"></canvas>
<div id="ui"></div>
<script>${js}</script>
</body>
</html>
`;
writeFileSync('index.html', html);
console.log('index.html', (html.length / 1024).toFixed(0) + 'KB');
