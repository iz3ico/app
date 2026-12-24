import sys, json, pathlib, asyncio, time
from playwright.async_api import async_playwright
V = pathlib.Path('/path/to/three')
async def main():
    w, h = int(sys.argv[1]), int(sys.argv[2])
    script = pathlib.Path(sys.argv[3]).read_text()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        import os
        pg = await b.new_page(viewport={'width': w, 'height': h}, **({'has_touch': True, 'is_mobile': True, 'device_scale_factor': 2, 'screen': {'width': w, 'height': h}} if os.environ.get('MOB') else {}))
        logs = []
        pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:1200]))
        pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)[:1200]))
        async def route(r):
            rel = r.request.url.split('three@0.160.0/')[1]
            await r.fulfill(body=(V / rel).read_bytes(), content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'})
        await pg.route('**/cdn.jsdelivr.net/npm/three@0.160.0/**', route)
        t = time.time()
        await pg.goto('file:///home/claude/app/otterlife/index.html#dev')
        try:
            await pg.wait_for_function('window.__dev', timeout=240000)
            print('ready', round(time.time() - t, 1))
            await pg.evaluate('window.__dev.pause(true)')
            # script: list of [js, outfile|null]
            for js, out in json.loads(script):
                r = await pg.evaluate(js)
                if r is not None: print(r)
                if out: await pg.screenshot(path=out, timeout=240000); print('shot', out, round(time.time() - t, 1))
        except Exception as e:
            print('ERR', str(e)[:800])
        for l in logs[:25]: print(l)
        await b.close()
asyncio.run(main())
