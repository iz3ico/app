# 描画回数・三角形の数と、描画を除いた1コマの処理時間。画質の切り替えも確かめる
import sys, asyncio, json
sys.path.insert(0, '/home/claude/app/beatshot/test')
from shot import *
from play import FREEZE
async def run():
    async with async_playwright() as p:
        b, pg, logs = await boot(p)
        await pg.click('[data-act=start].btn', force=True)
        await pg.evaluate('() => { __bs.S.song = "supernova"; __bs.S.diff = "hard"; __bs.toDiff(); }')
        await pg.wait_for_function('__bs.audio.cache.has("supernova")', timeout=60000)
        for q in ['high', 'mid', 'low']:
            for i in range(5):
                r = await pg.evaluate('''([q, i]) => { const b = __bs; b.cfg.quality = q; b.resize(); b.S.stage = i; b.setStage(i); b.startIntro(); b.startPlay();
                  const n = b.S.chart.notes, T = n[Math.floor(n.length*0.7)].t; b.audio.songTime = () => T; b.audio.holdLeft = () => 0;
                  for (const x of n) if (x.t < T) b.S.judge.done[x.id] = 1;
                  b.S.judge.combo = 120; b.renderer.info.autoReset = false; b.renderer.info.reset(); b.step(0.016, true);
                  const c = b.renderer.info.render.calls, t = b.renderer.info.render.triangles;
                  const t0 = performance.now(); for (let k = 0; k < 200; k++) b.step(0.004, false); const ms = (performance.now() - t0) / 200;
                  return { calls: c, tris: t, cpuMs: +ms.toFixed(2), geo: b.renderer.info.memory.geometries, tex: b.renderer.info.memory.textures }; }''', [q, i])
                print(q, i + 1, r)
        print('\n'.join(l for l in logs if 'GL Driver' not in l)[:800])
        await b.close()
asyncio.run(run())
