import {build} from 'esbuild';import fs from 'fs';import {execFileSync} from 'child_process';
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',target:'es2021',write:false,legalComments:'none',charset:'utf8'});
const js=r.outputFiles[0].text.replaceAll('</script','<\\/script');
const html=fs.existsSync('src/page.html')?fs.readFileSync('src/page.html','utf8'):'<!DOCTYPE html><meta charset=utf-8><style>body{margin:0}</style><style>/*FONT*/</style><canvas id=c></canvas><script>/*JS*/</script>';
const chars=[...new Set((fs.readdirSync('src').filter(f=>/js$|html$/.test(f)).map(f=>fs.readFileSync('src/'+f,'utf8')).join('')).match(/[\u3000-\u9fff\uff00-\uffef]|[ -~·×—…]/g))].sort().join('');
if(!fs.existsSync('out/chars.txt')||fs.readFileSync('out/chars.txt','utf8')!==chars){fs.writeFileSync('out/chars.txt',chars);execFileSync('python3',['font.py'],{stdio:'inherit'});}
fs.writeFileSync('out/index.html',html.replace('/*FONT*/',()=>fs.readFileSync('out/font.css','utf8')).replace('/*JS*/',()=>js));console.log('index.html',fs.statSync('out/index.html').size);
