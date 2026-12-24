/* ---------- 音：鳥と風は録音（CC0）、雨・虫・足音・音楽はその場で作る ---------- */
const AU = { ctx: null, on: true, music: true };
try { AU.on = localStorage.getItem('nchoforest_sound') !== '0'; AU.music = localStorage.getItem('nchoforest_music') !== '0'; } catch {}
const saveAU = () => { try { localStorage.setItem('nchoforest_sound', AU.on ? '1' : '0'); localStorage.setItem('nchoforest_music', AU.music ? '1' : '0'); } catch {} };
const RAW = {};
['amb_wind', 'amb_forest_birds', 'creek_birds'].forEach(n => RAW[n] = fetch(`a/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null));
function panFor(n) { const v = n.M.root.position.clone().project(camera); return clamp(v.x * .7, -.8, .8); }
function volFor(n) { return clamp(7 / camera.position.distanceTo(n.M.root.position), .2, 1.6); }
function bus(n, vol) { const a = AU.ctx, g = a.createGain(), p = a.createStereoPanner(); g.gain.value = vol * volFor(n); p.pan.value = panFor(n); g.connect(p); p.connect(AU.sfx); return g; }
const live = () => AU.ctx && AU.on && AU.ctx.state === 'running';
function noiseHit(out, t, type, f0, f1, len, v = 1) {
  const a = AU.ctx, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = AU.noise; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + len + .05);
}
function tone1(out, t, type, f0, f1, len, v, att = .02) { const a = AU.ctx, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .05); }
const SFX = {
  land(n, k = 1) { if (!live()) return; const t = AU.ctx.currentTime, out = bus(n, .13 * k * n.scale); tone1(out, t, 'sine', 190 / n.scale, 70, .14, 1, .006); noiseHit(out, t, 'lowpass', 900, 220, .12, .5); },
  dig(n, k = 1) { if (!live()) return; const t = AU.ctx.currentTime, out = bus(n, .12 * k); for (let i = 0; i < 9; i++) noiseHit(out, t + i * .2 + rand(0, .08), 'bandpass', rand(350, 900), rand(180, 360), rand(.1, .24), rand(.4, 1)); },
  plop(n, k = 1) { if (!live()) return; const t = AU.ctx.currentTime, out = bus(n, .2 * k); noiseHit(out, t, 'lowpass', 2400, 320, .5); for (let i = 0; i < 4; i++) { const f = rand(350, 900); tone1(out, t + .06 + rand(0, .4), 'sine', f, f * 1.8, .1, .35); } },
  squeak(n) { if (!live()) return; const t = AU.ctx.currentTime, out = bus(n, .09), f = lerp(720, 430, clamp((n.scale - .55) / .6, 0, 1)) * rand(.93, 1.07); tone1(out, t, 'sine', f, f * 1.3, .14, 1); tone1(out, t + .16, 'sine', f * 1.2, f * 1.62, .18, .8); },
};
function loopBuf(buf, fade = 2.5) {   // 継ぎ目が出ないように重ねてつなぐ
  const a = AU.ctx, out = a.createGain(); out.gain.value = 0; out.connect(AU.sfx);
  const dur = buf.duration - .15; let next = a.currentTime + .05, first = true;
  const sched = () => { while (next < a.currentTime + 4) { const s = a.createBufferSource(), g = a.createGain(); s.buffer = buf; s.connect(g); g.connect(out);
        const fi = first ? .6 : fade; g.gain.setValueAtTime(0, next); g.gain.linearRampToValueAtTime(1, next + fi); g.gain.setValueAtTime(1, next + dur - fade); g.gain.linearRampToValueAtTime(0, next + dur);
        s.start(next, .06); s.stop(next + dur); next += dur - fade; first = false; } };
  sched(); setInterval(sched, 1000); return out;
}
/* ---------- 音楽：ピアノ・木管・弦の和音を、ゆっくり ---------- */
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const CHORDS = [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 62], [45, 48, 52, 55], [50, 53, 57, 64], [43, 50, 53, 58], [48, 53, 55, 58]];
const SCALE = [65, 67, 69, 72, 74, 76, 77, 79, 81, 84];
function startMusic() {
  const a = AU.ctx;
  const conv = a.createConvolver(), ir = a.createBuffer(2, a.sampleRate * 3.2, a.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
  conv.buffer = ir; const wet = a.createGain(); wet.gain.value = .55; conv.connect(wet); wet.connect(AU.mus);
  const send = node => { node.connect(AU.mus); node.connect(conv); };
  const piano = (m, t, v) => { const g = a.createGain(), lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(700, t + 2);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(v * .35, t + .5); g.gain.exponentialRampToValueAtTime(.001, t + 3.4); g.connect(lp); send(lp);
    [[1, 1], [2, .36], [3, .12], [4.02, .05]].forEach(([k, amp]) => { const o = a.createOscillator(), og = a.createGain(); o.frequency.value = hz(m) * k; og.gain.value = amp; o.connect(og); og.connect(g); o.start(t); o.stop(t + 3.5); }); };
  const pad = (m, t, len, v, type, cut) => { const g = a.createGain(), lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .4); g.gain.linearRampToValueAtTime(0, t + len * 1.15); g.connect(lp); send(lp);
    for (const det of [-5, 5]) { const o = a.createOscillator(); o.type = type; o.frequency.value = hz(m); o.detune.value = det; o.connect(g); o.start(t); o.stop(t + len * 1.2); } };
  const flute = (m, t, len, v) => { const o = a.createOscillator(), g = a.createGain(), l = a.createOscillator(), lg = a.createGain(); o.type = 'triangle'; o.frequency.value = hz(m); l.frequency.value = 5; lg.gain.value = hz(m) * .006; l.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .3); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g); send(g); o.start(t); l.start(t); o.stop(t + len + .1); l.stop(t + len + .1); };
  let next = a.currentTime + 1.5, bar = 0, deg = 4;
  const sched = () => { while (next < a.currentTime + 2.5) {
      if (next < a.currentTime) next = a.currentTime + .2;
      const ch = CHORDS[bar % CHORDS.length], L = 6.4, t = next;
      ch.forEach((m, i) => pad(m, t + i * .06, L, .045, 'sawtooth', 620));
      piano(ch[0] - 12, t, .30); ch.slice(1).forEach((m, i) => piano(m + 12, t + .8 * (i + 1), .15));
      let tt = t + rand(.2, 1.6); for (let k = 0, c = 1 + (Math.random() * 3 | 0); k < c && tt < t + L - .6; k++) { deg = clamp(deg + [-2, -1, 1, 1, 2, -3][Math.random() * 6 | 0], 0, SCALE.length - 1); piano(SCALE[deg], tt, rand(.16, .24)); tt += [.8, 1.2, 1.6, 2.4][Math.random() * 4 | 0]; }
      if (bar % 4 === 2) flute(ch[2] + 12, t + 1.6, 3.8, .10);
      if (bar % 8 === 7) flute(ch[3] + 24, t + 3.0, 2.8, .035);
      if (Math.random() < .25) tone1(AU.mus, t + rand(1, 5), 'sine', hz(SCALE[deg] + 24), hz(SCALE[deg] + 24) * .999, 2.6, .03, .01);
      next += L; bar++; } };
  sched(); setInterval(sched, 700);
}
async function startAudio() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const a = AU.ctx = new AC();
  const master = a.createDynamicsCompressor(); master.connect(a.destination);
  AU.sfx = a.createGain(); AU.sfx.gain.value = AU.on ? 1 : 0; AU.sfx.connect(master);
  AU.mus = a.createGain(); AU.mus.gain.value = AU.on && AU.music ? .34 : 0; AU.mus.connect(master);
  AU.noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); { const d = AU.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  a.resume();
  const noiseLoop = (type, f, q) => { const s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(); s.buffer = AU.noise; s.loop = true; bp.type = type; bp.frequency.value = f; bp.Q.value = q; g.gain.value = 0; s.connect(bp); bp.connect(g); g.connect(AU.sfx); s.start(); return g; };
  const rainHi = noiseLoop('highpass', 2600, .4), rainLo = noiseLoop('bandpass', 700, .5);
  const rustle = noiseLoop('bandpass', 3400, .7);   // 葉ずれ
  startMusic();
  const amb = {};
  const dec = async n => { const raw = await RAW[n]; return raw ? a.decodeAudioData(raw.slice(0)) : null; };
  for (const n of ['amb_wind', 'amb_forest_birds', 'creek_birds']) dec(n).then(b => { if (b) amb[n] = loopBuf(b); }).catch(() => {});
  setInterval(() => { if (!live()) return; const t = a.currentTime, set = (g, v) => g && g.gain.setTargetAtTime(v, t, 1.2), w = ENV.weather, tm = ENV.time;
    set(amb.amb_wind, w === 2 ? .12 : w === 1 ? .28 : .20);
    set(amb.amb_forest_birds, w === 2 ? 0 : w === 1 ? .10 : tm === 0 ? .42 : tm === 1 ? .28 : .14);
    set(amb.creek_birds, w === 2 ? .02 : tm === 2 ? .08 : .16);
    set(rainHi, ENV.rain * .045); set(rainLo, ENV.rain * .075);
    set(rustle, .002 + Math.max(0, Math.sin(t * .23) * Math.sin(t * .11 + 1)) * (w === 1 ? .012 : .007));
    if (w === 2 && Math.random() < .5) { const f = rand(900, 2200); tone1(AU.sfx, t + rand(0, .4), 'sine', f, f * 1.5, .07, rand(.008, .022), .004); }   // 葉から落ちるしずく
    if (w !== 2 && Math.random() < (tm === 2 ? .55 : tm === 1 ? .10 : .05)) {   // 虫
      const f = tm === 2 ? rand(4100, 4700) : rand(5200, 6200), p = a.createStereoPanner(); p.pan.value = rand(-.8, .8); p.connect(AU.sfx);
      for (let i = 0, c = 3 + (Math.random() * 6 | 0); i < c; i++) tone1(p, t + i * .065, 'sine', f, f * .995, .045, tm === 2 ? .014 : .007, .006); }
  }, 420);
}
function initAudioUI() {
  const bs = $('#bSound'), bm = $('#bMusic');
  const apply = () => { bs.classList.toggle('off', !AU.on); bm.classList.toggle('off', !AU.music || !AU.on);
    if (AU.ctx) { const t = AU.ctx.currentTime; AU.sfx.gain.setTargetAtTime(AU.on ? 1 : 0, t, .15); AU.mus.gain.setTargetAtTime(AU.on && AU.music ? .34 : 0, t, .3); } };
  bs.onclick = () => { AU.on = !AU.on; startAudio(); apply(); saveAU(); };
  bm.onclick = () => { if (!AU.on) { AU.on = true; AU.music = true; } else AU.music = !AU.music; startAudio(); apply(); saveAU(); };
  const first = () => { startAudio(); removeEventListener('pointerup', first, true); removeEventListener('keydown', first, true); };
  addEventListener('pointerup', first, true); addEventListener('keydown', first, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveWorld(); if (!AU.ctx) return; document.hidden ? AU.ctx.suspend() : AU.ctx.resume(); });
  apply();
}
