# 一時停止から再開した後も、鳴る音の位置と曲の時計が一致するかを測る
import sys, asyncio, json
sys.path.insert(0, '/home/claude/app/beatshot/test')
import shot as shotmod
shotmod.URL = 'http://127.0.0.1:8765/index.html#dev'
from playwright.async_api import async_playwright
JS = r'''async () => {
  const b = __bs, A = b.audio, ctx = A.ctx, sleep = ms => new Promise(r => setTimeout(r, ms));
  const src = `class T extends AudioWorkletProcessor{ constructor(){ super(); this.port.onmessage=()=>this.on=false; this.on=false; } process(i){ const c=i[0]&&i[0][0]; if(c){ for(let k=0;k<c.length;k++){ if(Math.abs(c[k])>0.02 && !this.on){ this.on=true; this.port.postMessage(currentFrame+k); } } } return true; } } registerProcessor('t2',T);`;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([src], {type:'text/javascript'})));
  const tap = new AudioWorkletNode(ctx, 't2'); let got = null; tap.port.onmessage = e => got = e.data / ctx.sampleRate;
  A.musicGain.connect(tap); tap.connect(ctx.destination);
  b.startPlay(); const d = A.data.buffer.getChannelData(0), sr = A.data.buffer.sampleRate, th = 0.02 / (A.vol.music * 0.8);
  const out = [];
  for (const wait of [5200, 2600, 3300]) {
    await sleep(wait); b.pauseGame(); await sleep(400); const pos = A.songTime(); tap.port.postMessage(0); got = null; await sleep(200);
    b.resumeGame(); await sleep(1900);
    let k = Math.ceil(pos * sr); while (Math.abs(d[k]) <= th) k++;
    out.push({ pos: +pos.toFixed(4), diffMs: +((got - (A.startAt + k / sr)) * 1000).toFixed(2) });
  }
  return out;
}'''
async def run():
    async with async_playwright() as p:
        b, pg, logs = await shotmod.boot(p, 480, 270)
        await pg.click('[data-act=start].btn', force=True)
        await pg.evaluate('() => { const b = __bs; b.S.song = "fever"; b.S.diff = "easy"; b.S.stage = 0; b.toDiff(); }')
        await pg.wait_for_function('__bs.audio.cache.has("fever")', timeout=60000)
        await pg.evaluate('() => __bs.startIntro()')
        print(json.dumps(await pg.evaluate(JS)))
        print('\n'.join(l for l in logs if 'GL Driver' not in l)[:800])
        await b.close()
asyncio.run(run())
