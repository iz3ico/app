# 原画と同じ構図を撮る。引数: 出力名 [JS] [w h]
import asyncio, sys; sys.path.insert(0,'chicklife/fit'); from shot import *
async def main():
    out = sys.argv[1]; js = sys.argv[2] if len(sys.argv)>2 else ''
    w,h = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv)>4 else (836,470)
    async with async_playwright() as p:
        b,pg,logs = await open_page(p,w,h)
        await pg.evaluate("__dev.setQuality('high')")
        if js: await pg.evaluate(js)
        await snap(pg, out)
        for l in logs:
            if 'ERR' in l or l.startswith('error') or l.startswith('warn'): print(l[:600])
        await b.close()
asyncio.run(main())
