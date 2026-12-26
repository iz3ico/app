import sys, asyncio, json
from playwright.async_api import async_playwright
OUT = '/tmp/bs'
URL = 'file:///home/claude/app/beatshot/index.html#dev'
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist']

async def boot(p, w=1280, h=720, **kw):
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    pg = await b.new_page(viewport={'width': w, 'height': h}, **kw)
    logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    await pg.goto(URL)
    await pg.wait_for_function('window.__bs', timeout=60000)
    return b, pg, logs

async def shot(pg, name, n=1, dt=0.05):
    for i in range(n):
        await pg.evaluate(f'__bs.step({dt}, {"true" if i == n-1 else "false"})')
    await pg.screenshot(path=f'{OUT}/{name}.jpg', type='jpeg', quality=85)

async def main():
    async with async_playwright() as p:
        b, pg, logs = await boot(p)
        import time; t = time.time()
        await shot(pg, 'title', 3)
        print('title', round(time.time() - t, 1))
        await pg.click('[data-act=start].btn', force=True)
        await shot(pg, 'menu', 3)
        await pg.click('[data-act=play]', force=True)
        await pg.wait_for_function('__bs.audio.cache.size > 0', timeout=60000)
        await pg.wait_for_timeout(300)
        await shot(pg, 'select', 3)
        await pg.click('[data-act=to-diff]', force=True)
        await pg.wait_for_timeout(300)
        await shot(pg, 'diff', 3)
        print('logs', logs[:12])
        await b.close()
if __name__ == '__main__':
    asyncio.run(main())
