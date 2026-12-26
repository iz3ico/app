import sys, asyncio, json, time
sys.path.insert(0, '/home/claude/app/beatshot/test')
from shot import *

# 曲の位置を T に固定して1枚撮る。それより前の的は撃ち終えたことにする
FREEZE = '''([T, combo]) => { const b = __bs, j = b.S.judge;
  b.audio.songTime = () => T; b.audio.holdLeft = () => 0;
  for (const n of b.S.chart.notes) if (n.t < T - 0.03) { if (!j.done[n.id]) { j.done[n.id] = 1; b.targets.resolve(n, T, true); j.hits++; j.aimSum += 92; j.timeSum += 90; j.history.push({g: 2 + (n.id % 3 ? 1 : 0), dt: 0.01}); } }
  j.combo = combo; j.maxCombo = combo; j.score = combo * 1630; }'''

async def start(pg, song, diff, stage):
    await pg.evaluate(f'() => {{ const b = __bs; b.S.song = "{song}"; b.S.diff = "{diff}"; b.S.stage = {stage}; b.toDiff(); }}')
    await pg.wait_for_function(f'__bs.audio.cache.has("{song}")', timeout=60000)
    await pg.evaluate('() => { __bs.startIntro(); }')

async def playshot(pg, name, T, combo=0, n=6):
    await pg.evaluate(FREEZE, [T, combo])
    await shot(pg, name, n, 0.03)

async def aim(pg, T):
    # 次の的の方へ少し寄せて構える
    await pg.evaluate('''T => { const b = __bs; const n = b.S.chart.notes.find(x => x.t >= T); const P = b.posAt; if (n) { b.S.yaw = -n.yaw * Math.PI/180 * 0.6; b.S.pitch = n.pitch * Math.PI/180 * 0.55 + 0.04; } }''', T)

async def run():
    only = sys.argv[1:] or ['0', '1', '2', '3', '4']
    async with async_playwright() as p:
        b, pg, logs = await boot(p)
        await pg.click('[data-act=start].btn', force=True)
        songs = ['candy', 'fever', 'bubble', 'paradise', 'supernova']
        for i in [int(x) for x in only]:
            t0 = time.time()
            await start(pg, songs[i], 'normal', i)
            await shot(pg, f's{i}_intro', 8, 0.2)
            await pg.evaluate('__bs.startPlay()')
            # サビの連続の的が出ている瞬間と、大型の的の瞬間
            T = await pg.evaluate('''() => { const c = __bs.S.chart; const g = c.groups[0]; const bs = c.bursts[0]; return [g.notes[0].t - 0.25, bs.nodes[0].t - 0.2]; }''')
            await playshot(pg, f's{i}_multi', T[0], 12)
            await playshot(pg, f's{i}_burst', T[1], 57, 14)
            print(i, round(time.time() - t0, 1), 'calls', await pg.evaluate('[__bs.renderer.info.render.calls, __bs.renderer.info.render.triangles]'))
        print('\n'.join(l for l in logs if 'GL Driver' not in l)[:2000])
        await b.close()
if __name__ == '__main__':
    asyncio.run(run())
