# 本物のマウス・キー・指の操作で、視点・射撃・一時停止が動くかを確かめる
import sys, asyncio, json
sys.path.insert(0, '/home/claude/app/beatshot/test')
import shot as shotmod
from playwright.async_api import async_playwright

async def setup(pg, tag):
    await pg.click('[data-act=start].btn', force=True) if tag == 'pc' else await pg.tap('[data-act=start].btn', force=True)
    await pg.click('[data-act=play]', force=True)
    await pg.click('[data-act=to-diff]', force=True)
    await pg.wait_for_function('__bs.audio.cache.size > 0', timeout=60000)
    await pg.wait_for_timeout(800)

async def run():
    async with async_playwright() as p:
        shotmod.URL = 'http://127.0.0.1:8765/index.html#dev-loop'
        b, pg, logs = await shotmod.boot(p, 640, 360)
        await setup(pg, 'pc')
        await pg.click('[data-act=go]', force=True)
        await pg.wait_for_timeout(1200)
        await pg.mouse.down(); await pg.mouse.up()   # 紹介を飛ばす
        await pg.wait_for_function("__bs.S.mode === 'play'", timeout=20000)
        r = {'lock': await pg.evaluate('[!!document.pointerLockElement, __bs.S.follow]')}
        y0 = await pg.evaluate('[__bs.S.yaw, __bs.S.pitch]')
        await pg.mouse.move(320, 180); await pg.mouse.move(420, 130, steps=4); await pg.wait_for_timeout(300)
        y1 = await pg.evaluate('[__bs.S.yaw, __bs.S.pitch]')
        r['mouse_right_up'] = [round(y1[0] - y0[0], 3), round(y1[1] - y0[1], 3)]
        # 最初の的の時刻まで待って、狙ってクリックとキーで撃つ
        for n, how in enumerate(['mouse', 'key']):
            await pg.evaluate('''(n) => new Promise(done => { const b = __bs, c = b.S.chart; const note = c.notes.find(x => x.t > b.audio.songTime() + 1.2); window.__n = note;
              const iv = setInterval(() => { if (b.audio.songTime() >= note.t - 0.03) { clearInterval(iv); const v = {}; b.posAt(note, b.audio.songTime(), v); b.aimAt(v.x, v.y, v.z); done(); } }, 3); })''', n)
            if how == 'mouse': await pg.mouse.down(); await pg.mouse.up()
            else:
                await pg.evaluate("(() => { const b = __bs, v = {}; b.posAt(__n, b.audio.songTime(), v); b.aimAt(v.x, v.y, v.z); window.dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyZ'})); })()")
            await pg.wait_for_timeout(150)
            r[how] = await pg.evaluate('(() => { const j = __bs.S.judge, h = j.history[j.history.length-1]; return [j.hits, h && h.g, h && h.dt && +(h.dt*1000).toFixed(0), h && h.d && +h.d.toFixed(2)]; })()')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
        r['esc'] = await pg.evaluate('[__bs.S.overlay, __bs.audio.frozen !== null, !!document.pointerLockElement]')
        t0 = await pg.evaluate('__bs.audio.songTime()'); await pg.wait_for_timeout(1000)
        r['frozen_diff'] = await pg.evaluate('__bs.audio.songTime()') - t0
        await pg.click('[data-act=resume]', force=True); await pg.wait_for_timeout(2500)
        r['resumed'] = await pg.evaluate('[__bs.S.overlay, !!document.pointerLockElement, +(__bs.audio.songTime()).toFixed(2), +' + str(t0) + '.toFixed(2)]')
        # 別のタブへ移ったとき
        await pg.evaluate('window.dispatchEvent(new Event("blur"))'); await pg.wait_for_timeout(300)
        r['blur'] = await pg.evaluate('__bs.S.overlay')
        await pg.click('[data-act=quit]', force=True); await pg.wait_for_timeout(500)
        r['quit'] = await pg.evaluate('[__bs.S.mode, __bs.audio.playing]')
        print(json.dumps(r))
        print('\n'.join(l for l in logs if 'GL Driver' not in l)[:600])
        await b.close()

        b, pg, logs = await shotmod.boot(p, 844, 390, has_touch=True, is_mobile=True)
        await setup(pg, 'touch')
        await pg.tap('[data-act=go]', force=True); await pg.wait_for_timeout(1200)
        await pg.tap('[data-act=skip]', force=True)
        await pg.wait_for_function("__bs.S.mode === 'play'", timeout=20000)
        cdp = await pg.context.new_cdp_session(pg)
        async def touch(kind, pts): await cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
        y0 = await pg.evaluate('[__bs.S.yaw, __bs.S.pitch]')
        await touch('touchStart', [{'x': 300, 'y': 220, 'id': 1}])
        for i in range(1, 6): await touch('touchMove', [{'x': 300 + i * 20, 'y': 220 - i * 8, 'id': 1}])
        await touch('touchEnd', [])
        await pg.wait_for_timeout(300)
        y1 = await pg.evaluate('[__bs.S.yaw, __bs.S.pitch]')
        r = {'drag_right_up': [round(y1[0] - y0[0], 3), round(y1[1] - y0[1], 3)]}
        await pg.wait_for_function('__bs.audio.songTime() > 0.5', timeout=30000)
        h0 = await pg.evaluate('__bs.S.judge.history.length')
        box = await pg.locator('.shotbtn').bounding_box()
        await touch('touchStart', [{'x': box['x'] + box['width'] / 2, 'y': box['y'] + box['height'] / 2, 'id': 2}]); await touch('touchEnd', [])
        await pg.wait_for_timeout(300)
        r['shot_button'] = await pg.evaluate('__bs.S.judge.history.length') - h0
        await pg.tap('.pausebtn', force=True); await pg.wait_for_timeout(500)
        r['pause_button'] = await pg.evaluate('__bs.S.overlay')
        print(json.dumps(r))
        print('\n'.join(l for l in logs if 'GL Driver' not in l)[:600])
        await b.close()
asyncio.run(run())
