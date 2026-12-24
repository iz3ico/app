/* ---------- 音 ---------- */
const AU = { ctx: null, on: true, music: true };
try { AU.on = localStorage.getItem('capy_sound') !== '0'; AU.music = localStorage.getItem('capy_music') !== '0'; } catch {}
const save = () => { try { localStorage.setItem('capy_sound', AU.on ? '1' : '0'); localStorage.setItem('capy_music', AU.music ? '1' : '0'); } catch {} };
const RAW = {};
['amb_stream', 'amb_wind', 'amb_forest_birds', 'creek_birds'].forEach(n => RAW[n] = fetch(`a/${n}.mp3`).then(r => r.arrayBuffer()).catch(() => null));
function panFor(c) { if (!c) return 0; const v = c.root.position.clone().project(camera); return clamp(v.x * .7, -.8, .8); }
function volFor(c) { if (!c) return 1; return clamp(6 / camera.position.distanceTo(c.root.position), .25, 1.4); }
function bus(c, vol) { const a = AU.ctx, g = a.createGain(), p = a.createStereoPanner(); g.gain.value = vol * volFor(c); p.pan.value = panFor(c); g.connect(p); p.connect(AU.sfx); return g; }
function noiseBuf(a, sec) { const b = a.createBuffer(1, a.sampleRate * sec, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
const SFX = {
  /* 猿の声：0 小さく「うきっ」、1 ごくらくの「うき〜」、2 びっくり「うききっ！」 */
  uki(c, kind = 0) { if (!AU.ctx || !AU.on) return; const a = AU.ctx, t = a.currentTime, out = bus(c, kind === 2 ? .12 : .07);
    const notes = kind === 2 ? [[0, 760, 1500, .1], [.12, 900, 1750, .1], [.25, 820, 1900, .16]] : kind === 1 ? [[0, 620, 830, .22], [.26, 830, 520, .6]] : [[0, 700, 1120, .09], [.13, 820, 1250, .08]];
    for (const [d, f0, f1, len] of notes) { const o = a.createOscillator(), g = a.createGain(), s = t + d; o.type = 'triangle'; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + len);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(1, s + .02); g.gain.exponentialRampToValueAtTime(.001, s + len + .04); o.connect(g); g.connect(out); o.start(s); o.stop(s + len + .08); } },
  squeak(c) { if (!AU.ctx || !AU.on) return; const a = AU.ctx, t = a.currentTime, out = bus(c, .085), f = (640 - (c ? c.size - 1 : 0) * 320) * rand(.92, 1.08);
    const n = Math.random() < .5 ? 2 : 1;
    for (let i = 0; i < n; i++) { const o = a.createOscillator(), g = a.createGain(), s = t + i * .17, lfo = a.createOscillator(), lg = a.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f * (i ? 1.5 : 1.28), s + .11);
      lfo.frequency.value = 26; lg.gain.value = f * .025; lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(1, s + .03); g.gain.exponentialRampToValueAtTime(.001, s + .15); o.connect(g); g.connect(out); o.start(s); o.stop(s + .18); lfo.start(s); lfo.stop(s + .18); } },
  yawn(c) { if (!AU.ctx || !AU.on) return; const a = AU.ctx, t = a.currentTime + .2, out = bus(c, .07);
    const o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter(); o.type = 'sawtooth'; lp.type = 'lowpass'; lp.frequency.value = 760; const f = 250 - (c.size - 1) * 90;
    o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.35, t + .6); o.frequency.exponentialRampToValueAtTime(f * .72, t + 1.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.7, t + .5); g.gain.linearRampToValueAtTime(0, t + 1.7); o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + 1.8); },
  plop(c, k = 1) { if (!AU.ctx || !AU.on) return; const a = AU.ctx, t = a.currentTime, out = bus(c, .3 * k);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = AU.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(2200, t); f.frequency.exponentialRampToValueAtTime(350, t + .55);
    g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.8, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + .7); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + .75);
    for (let i = 0; i < 4; i++) bloop(out, t + .08 + Math.random() * .5, rand(350, 900), .25); },
};
function bloop(out, t, f, v) { const a = AU.ctx, o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * rand(1.5, 2.1), t + .07);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + .09); o.connect(g); g.connect(out); o.start(t); o.stop(t + .11); }
function loopBuf(buf, gain, fade = 2.5) {   // 継ぎ目が出ないように重ねてつなぐ
  const a = AU.ctx, out = a.createGain(); out.gain.value = gain; out.connect(AU.sfx);
  const dur = buf.duration - .15; let next = a.currentTime + .05, first = true;
  const sched = () => { while (next < a.currentTime + 4) { const s = a.createBufferSource(), g = a.createGain(); s.buffer = buf; s.connect(g); g.connect(out);
        const fi = first ? .6 : fade; g.gain.setValueAtTime(0, next); g.gain.linearRampToValueAtTime(1, next + fi); g.gain.setValueAtTime(1, next + dur - fade); g.gain.linearRampToValueAtTime(0, next + dur);
        s.start(next, .06); s.stop(next + dur); next += dur - fade; first = false; } };
  sched(); setInterval(sched, 1000); return out;
}
/* ことの音（弦の模型）で、ゆっくりした陽旋法 */
function pluck(freq) {
  const a = AU.ctx, sr = a.sampleRate, len = sr * 4 | 0, b = a.createBuffer(1, len, sr), d = b.getChannelData(0), N = Math.round(sr / freq), ring = new Float32Array(N);
  let prev = 0; for (let i = 0; i < N; i++) { const w = Math.random() * 2 - 1; prev = prev * .45 + w * .55; ring[i] = prev; }
  const decay = Math.pow(.001, N / (sr * 3.6)); for (let i = 0; i < len; i++) { const k = i % N; d[i] = ring[k]; ring[k] = (ring[k] + ring[(k + 1) % N]) * .5 * decay; }
  return b;
}
function startMusic() {
  const a = AU.ctx; const scale = [146.83, 164.81, 196, 220, 246.94, 293.66, 329.63, 392, 440, 493.88, 587.33];
  const buf = scale.map(pluck);
  const conv = a.createConvolver(), ir = a.createBuffer(2, a.sampleRate * 3, a.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
  conv.buffer = ir; const wet = a.createGain(); wet.gain.value = .5; conv.connect(wet); wet.connect(AU.mus);
  const note = (i, t, v) => { const s = a.createBufferSource(), g = a.createGain(), p = a.createStereoPanner(); s.buffer = buf[i]; g.gain.value = v; p.pan.value = (i / 10 - .5) * .7; s.connect(g); g.connect(p); p.connect(AU.mus); p.connect(conv); s.start(t); };
  let next = a.currentTime + 2.5, deg = 5;
  setInterval(() => { while (next < a.currentTime + 2) {
      const n = 3 + (Math.random() * 4 | 0); let t = next;
      for (let k = 0; k < n; k++) { deg = clamp(deg + [-2, -1, -1, 1, 1, 2, 3, -3][Math.random() * 8 | 0], 2, 10); note(deg, t, rand(.55, .9)); if (k === 0 && Math.random() < .7) note([0, 3, 2][Math.random() * 3 | 0], t + .02, .5); t += [.62, .93, 1.24, 1.24, 1.86][Math.random() * 5 | 0]; }
      next = t + rand(2.6, 6.5); } }, 500);
}
async function startAudio() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const a = AU.ctx = new AC();
  const master = a.createDynamicsCompressor(); master.connect(a.destination);
  AU.sfx = a.createGain(); AU.sfx.gain.value = AU.on ? 1 : 0; AU.sfx.connect(master);
  AU.mus = a.createGain(); AU.mus.gain.value = AU.on && AU.music ? .11 : 0; AU.mus.connect(master);
  AU.noise = noiseBuf(a, 2); a.resume();
  // 筧から落ちる湯
  const s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(); s.buffer = AU.noise; s.loop = true; bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = .8; g.gain.value = .022; s.connect(bp); bp.connect(g); g.connect(AU.sfx); s.start();
  const trickle = a.createGain(); trickle.gain.value = .045; trickle.connect(AU.sfx);
  setInterval(() => { if (!AU.on) return; for (let i = 0; i < 4; i++) bloop(trickle, a.currentTime + Math.random() * .25, rand(420, 1300), rand(.2, .8)); }, 250);
  startMusic();
  const dec = async (n) => { const raw = await RAW[n]; return raw ? a.decodeAudioData(raw.slice(0)) : null; };
  for (const [n, v] of [['amb_stream', .30], ['amb_wind', .22], ['amb_forest_birds', .30], ['creek_birds', .20]]) dec(n).then(b => b && loopBuf(b, v)).catch(() => {});
}
function initAudioUI() {
  const bs = $('#bSound'), bm = $('#bMusic');
  const apply = () => { bs.classList.toggle('off', !AU.on); bm.classList.toggle('off', !AU.music || !AU.on);
    if (AU.ctx) { const t = AU.ctx.currentTime; AU.sfx.gain.setTargetAtTime(AU.on ? 1 : 0, t, .15); AU.mus.gain.setTargetAtTime(AU.on && AU.music ? .11 : 0, t, .3); } };
  bs.onclick = () => { AU.on = !AU.on; startAudio(); apply(); save(); };
  bm.onclick = () => { if (!AU.on) { AU.on = true; AU.music = true; } else AU.music = !AU.music; startAudio(); apply(); save(); };
  const first = e => { startAudio(); removeEventListener('pointerup', first, true); removeEventListener('keydown', first, true); };
  addEventListener('pointerup', first, true); addEventListener('keydown', first, true);
  document.addEventListener('visibilitychange', () => { if (!AU.ctx) return; document.hidden ? AU.ctx.suspend() : AU.ctx.resume(); });
  apply();
}
