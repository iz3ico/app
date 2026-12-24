import asyncio, sys, json, pathlib, base64
from playwright.async_api import async_playwright
ROOT = pathlib.Path('chicklife')
THREE = pathlib.Path('/home/claude/vendor/three/build/three.module.js').read_text()
async def open_page(p, w, h, dpr=1, touch=False):
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx = await b.new_context(viewport={'width':w,'height':h}, device_scale_factor=dpr, has_touch=touch, is_mobile=touch)
    pg = await ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text))
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
    async def route(r):
        u = r.request.url
        if 'three.module.js' in u: await r.fulfill(body=THREE, content_type='application/javascript', headers={'access-control-allow-origin':'*'})
        elif u.startswith('http://chick.test/'): await r.fulfill(body=(ROOT/'index.html').read_text(), content_type='text/html; charset=utf-8')
        else: await r.abort()
    await pg.route('**/*', route)
    await pg.goto('http://chick.test/#dev')
    for i in range(120):
        if await pg.evaluate('!!window.__dev') or any('ERROR' in l or l.startswith('error') for l in logs): break
        await asyncio.sleep(1)
    if not await pg.evaluate('!!window.__dev'): print('\n'.join(l[:1500] for l in logs[:10])); raise SystemExit(1)
    await pg.evaluate('__dev.pause(true)')
    return b, pg, logs
async def snap(pg, path, pre=''):
    d = await pg.evaluate('(() => { '+pre+'; __dev.render(); return __dev.renderer.domElement.toDataURL("image/png"); })()')
    pathlib.Path(path).write_bytes(base64.b64decode(d.split(',')[1]))
