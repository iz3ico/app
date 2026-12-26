# 本物の音の時計で1曲を最後まで自動プレイして、同期・一時停止・結果を確かめる（描画はしない）
import sys, asyncio, json
sys.path.insert(0, '/home/claude/app/beatshot/test')
from shot import *
import shot as shotmod
shotmod.URL = 'http://127.0.0.1:8765/index.html#dev'

AUTO = r'''() => { new Promise(async done => {
  const b = __bs, A = b.audio, ctx = A.ctx;
  // 曲の出力を録って、実際に鳴った瞬間を測る
  const src = `class T extends AudioWorkletProcessor{ process(i){ const c=i[0]&&i[0][0]; if(c){ for(let k=0;k<c.length;k++){ const v=Math.abs(c[k]); if(v>0.02 && !this.on){ this.on=true; this.port.postMessage(currentFrame+k); } } } return true; } } registerProcessor('t',T);`;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([src], {type:'text/javascript'})));
  const tap = new AudioWorkletNode(ctx, 't'); let first = null; tap.port.onmessage = e => { first ??= e.data / ctx.sampleRate; }; 
  A.musicGain.connect(tap); tap.connect(ctx.destination);
  b.startPlay();
  const chart = b.S.chart, data = A.data;
  // 曲データで最初に音が出る位置
  const L = data.buffer.getChannelData(0); let k = 0; while (Math.abs(L[k]) * A.vol.music * 0.8 <= 0.02 && k < L.length) k++;
  let idx = 0, last = performance.now(), paused = false, pauseInfo = null, errs = [], skipUntil = -1;
  const notes = chart.notes;
  const timer = setInterval(() => {
    const now = performance.now(); const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (b.S.mode !== 'play') { clearInterval(timer); done({ sum: b.S.result, pauseInfo, first, expectFirst: A.startAtFirst + k / data.buffer.sampleRate, errs: errs.length, notes: notes.length, mode: b.S.mode }); return; }
    b.step(dt, false);
    if (paused || A.holdLeft() > 0) return;
    const t = A.songTime(performance.now());
    if (!pauseInfo && t > 8) {
      paused = true; b.pauseGame(); const p0 = A.songTime(); 
      setTimeout(() => { const p1 = A.songTime(); b.resumeGame(); const p2 = A.songTime(); const hold = A.holdLeft();
        setTimeout(() => { const p3 = A.songTime(); const tc = ctx.currentTime;
          setTimeout(() => { pauseInfo = { frozenAt: p0, after2s: p1, atResume: p2, hold, later: p3, rate: (A.songTime() - p3) / (ctx.currentTime - tc) }; paused = false; }, 300); }, 1900); }, 2000);
      return;
    }
    // 7番目ごとの的は撃たずに見逃す
    while (idx < notes.length && (b.S.judge.done[notes[idx].id] || notes[idx].id % 17 === 5)) idx++;
    if (idx < notes.length && t >= notes[idx].t - 0.012) {
      const n = notes[idx], v = {x:0,y:0,z:0}; b.posAt(n, t, v); b.aimAt(v.x, v.y, v.z);
      const before = b.S.judge.hits; b.shoot(performance.now()); if (b.S.judge.hits === before) errs.push([n.id, t - n.t]); idx++;
    }
  }, 4);
  A.startAtFirst = A.startAt;
}).then(r => window.__r = r); }'''

async def run():
    async with async_playwright() as p:
        b, pg, logs = await boot(p, 640, 360)
        await pg.click('[data-act=start].btn', force=True)
        await pg.evaluate('() => { const b = __bs; b.S.song = "candy"; b.S.diff = "normal"; b.S.stage = 0; b.toDiff(); }')
        await pg.wait_for_function('__bs.audio.cache.has("candy")', timeout=60000)
        await pg.evaluate('() => __bs.startIntro()')
        await pg.evaluate(AUTO)
        r = None
        for i in range(32):
            await pg.wait_for_timeout(5000)
            r = await pg.evaluate('window.__r || null')
            if r: break
            if i % 3 == 0: print(await pg.evaluate('[__bs.S.mode, +__bs.audio.songTime().toFixed(2), +__bs.audio.ctx.currentTime.toFixed(2), __bs.audio.ctx.state, __bs.S.judge && __bs.S.judge.hits, __bs.S.judge && __bs.S.judge.expired, __bs.S.overlay, __bs.audio.holdLeft()]'), flush=True)
        print(json.dumps(r, indent=1))
        await pg.wait_for_timeout(2500)
        await pg.set_viewport_size({'width': 1280, 'height': 720})
        await pg.evaluate('__bs.resize()')
        await pg.evaluate('''() => { const d = document.querySelector('#rscore'); if (d) d.textContent = __bs.S.result.score.toLocaleString('en-US'); }''')
        await shot(pg, 'result', 2)
        print('\n'.join(l for l in logs if 'GL Driver' not in l)[:2000])
        await b.close()
asyncio.run(run())
