import glob,re
shell=open('src/shell.html',encoding='utf-8').read()
js='\n'.join(open(f,encoding='utf-8').read() for f in sorted(glob.glob('src/[0-9]*.js')))
def out(dev):
    j=re.sub(r'//DEV ',"" if dev else "//DEV ",js) if dev else '\n'.join(l for l in js.split('\n') if '//DEV ' not in l)
    return shell.replace('/*__JS__*/',j)
open('dist/index.html','w',encoding='utf-8').write(out(False))
d=out(True)
# 開発版：__dev は起動前から参照されるので先に作る
d=d.replace('<script type="module">','<script>window.__dev={}</script>\n<script type="module">',1).replace('window.__dev = {','window.__dev = Object.defineProperties(window.__dev, Object.getOwnPropertyDescriptors({').replace('get state() { return state; } };','get state() { return state; } }));')
open('dist/dev.html','w',encoding='utf-8').write(d)
print(len(out(False)))
