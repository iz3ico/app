import sys, asyncio, json
sys.path.insert(0, '/home/claude/app/beatshot/test')
from shot import *
from play import FREEZE, start, playshot

async def settled(pg):
    await pg.wait_for_timeout(900)

async def run():
    async with async_playwright() as p:
        b, pg, logs = await boot(p)
        await pg.click('[data-act=start].btn', force=True)
        for name in ['how', 'settings', 'calib']:
            await pg.evaluate('__bs.toMenu()')
            await pg.click(f'[data-act={name}]', force=True)
            await settled(pg); await shot(pg, name, 2)
            await pg.click('[data-act=close]', force=True)
        # 100コンボの演出と一時停止
        await start(pg, 'supernova', 'hard', 4)
        await pg.evaluate('__bs.startPlay()')
        T = await pg.evaluate('__bs.S.chart.groups[6].notes[0].t - 0.2')
        await pg.evaluate(FREEZE, [T, 100])
        await pg.evaluate('() => { __bs.S.comboShown = 99; __bs.comboChanged(); }')
        await shot(pg, 'c100', 14, 0.06)
        await pg.evaluate('__bs.fx.clear()')
        await pg.evaluate(FREEZE, [T, 50])
        await pg.evaluate('() => { __bs.S.lastMile = 0; __bs.comboChanged(); }')
        await shot(pg, 'c50', 10, 0.06)
        await pg.evaluate('__bs.pauseGame()')
        await settled(pg); await shot(pg, 'pause', 2)
        print('\n'.join(l for l in logs if 'GL Driver' not in l)[:800])
        await b.close()
        # たて持ち・よこ持ちの携帯
        for tag, w, h in [('port', 390, 844), ('land', 844, 390)]:
            b, pg, logs = await boot(p, w, h, has_touch=True, is_mobile=True, device_scale_factor=2)
            await shot(pg, tag + '_title', 2)
            await pg.tap('[data-act=start].btn', force=True)
            await pg.tap('[data-act=play]', force=True)
            await pg.wait_for_function('__bs.audio.cache.size > 0', timeout=60000)
            await settled(pg); await shot(pg, tag + '_select', 2)
            await pg.tap('[data-act=to-diff]', force=True)
            await settled(pg); await shot(pg, tag + '_diff', 2)
            await pg.evaluate('() => { __bs.startIntro(); __bs.startPlay(); }')
            T = await pg.evaluate('__bs.S.chart.groups[0].notes[0].t - 0.25')
            await pg.evaluate(FREEZE, [T, 34])
            await shot(pg, tag + '_play', 6, 0.03)
            await pg.evaluate('() => { __bs.finish(); __bs.S.modeT = 3; }')
            await pg.wait_for_timeout(1800); await shot(pg, tag + '_result', 2, 0.6)
            print(tag, '\n'.join(l for l in logs if 'GL Driver' not in l)[:400])
            await b.close()
asyncio.run(run())
