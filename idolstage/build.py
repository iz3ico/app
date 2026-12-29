import base64,io,subprocess,glob,re,pathlib,sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
src=''.join(pathlib.Path(p).read_text() for p in ['src/main.js','build.py'])
need={c for c in src if ord(c)>0x2000}|set('0123456789ABCDEF#')
base=('' if pathlib.Path('node_modules/@fontsource').exists() else 'f/')+'node_modules/@fontsource/'
def sub(path,chars):
    o=subset.Options();o.flavor='woff2';o.layout_features=['kern'];o.name_IDs=[0,13,14];f=subset.load_font(path,o);s=subset.Subsetter(o);s.populate(text=''.join(chars));s.subset(f);b=io.BytesIO();subset.save_font(f,b,o);return base64.b64encode(b.getvalue()).decode()
faces=[f"@font-face{{font-family:Italiana;src:url(data:font/woff2;base64,{sub(base+'italiana/files/italiana-latin-400-normal.woff2','IDOLSTAGE YOUR COLOR, YOUR STAGE.')}) format('woff2')}}"]
z=base+'zen-kaku-gothic-new/files/';left=set(need)
for p in sorted(glob.glob(z+'zen-kaku-gothic-new-*-500-normal.woff2')+glob.glob(z+'*japanese-500-normal-*.woff2')):
    cm=set(map(chr,TTFont(p).getBestCmap())); hit=left&cm
    if hit: left-=hit; ur=','.join('U+%X'%ord(c) for c in sorted(hit)); faces.append(f"@font-face{{font-family:ZKG;font-weight:500;src:url(data:font/woff2;base64,{sub(p,hit)}) format('woff2');unicode-range:{ur}}}")
print('missing glyphs:',''.join(sorted(left)))
js=subprocess.run(['node_modules/.bin/esbuild','src/main.js','--bundle','--minify','--format=iife','--charset=utf8','--target=es2020,safari15'],capture_output=True,text=True)
if js.returncode: print(js.stderr);sys.exit(1)
j=js.stdout.replace('</script','<\\/script');css=pathlib.Path('src/style.css').read_text()
d='担当カラーを選んで、満員のドームのステージに立つ3Dライブ鑑賞空間。花道を歩いてファンに近づくと、手を振って叫んでくれる。'
h=f'''<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="theme-color" content="#05040a">
<title>IDOL STAGE</title><meta name="description" content="{d}"><link rel="icon" href="data:,">
<!-- three.js (MIT) https://threejs.org / Italiana, Zen Kaku Gothic New (SIL OFL 1.1) -->
<style>{''.join(faces)}
{css}</style></head>
<body><canvas id="view"></canvas><script>{j}</script></body></html>
'''
pathlib.Path('index.html').write_text(h);print(len(h)//1024,'KB')
