/* ===== 音：BGMと効果音はすべて WebAudio で合成（外部音源なし） ===== */
const AU = (() => {
let ctx, master, bgmBus, seBus, noise, rev, cur = null, curName = '', timer = 0, group = null;
const vol = { bgm: .7, se: .8 };
let duck = 1;
function init() {
  if (ctx) return true;
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return false;
  ctx = new Ctx();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  master = ctx.createGain(); master.gain.value = .9; master.connect(comp); comp.connect(ctx.destination);
  bgmBus = ctx.createGain(); bgmBus.gain.value = vol.bgm * .5; bgmBus.connect(master);
  seBus = ctx.createGain(); seBus.gain.value = vol.se; seBus.connect(master);
  const len = ctx.sampleRate * 2.2 | 0, ib = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ib.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
  rev = ctx.createConvolver(); rev.buffer = ib; const rg = ctx.createGain(); rg.gain.value = .3; rev.connect(rg); rg.connect(bgmBus);
  const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  noise = nb; return true;
}
const unlock = () => { if (init() && ctx.state !== 'running') ctx.resume(); };
const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
function env(g, t, a, peak, d) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + a + d); }
function osc(type, f, t, dur, dst, gain = 1, det = 0) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; g.gain.value = gain; o.connect(g); g.connect(dst); o.start(t); o.stop(t + dur); return o; }
function filt(type, f, dst, q = .7) { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(dst); return x; }
function piano(t, n, d, v, dst) { const f = mtof(n), life = Math.max(.9, d * 1.7), g = ctx.createGain(); env(g, t, .006, v * .5, life * .9); osc('triangle', f, t, life + .1, g); osc('sine', f * 2, t, life + .1, g, .3); osc('sine', f * 3, t, .8, g, .1); g.connect(filt('lowpass', Math.min(7000, f * 5 + 900), dst)); }
function pad(t, ns, d, v, dst, br = 1200) { ns.forEach(n => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.8, d * .35)); g.gain.setValueAtTime(v, t + d * .75); g.gain.linearRampToValueAtTime(.0001, t + d + .6); osc('sawtooth', mtof(n), t, d + .7, g, .5, -8); osc('sawtooth', mtof(n), t, d + .7, g, .5, 8); g.connect(filt('lowpass', br, dst)); }); }
function lead(t, n, d, v, dst, type = 'triangle', depth = 8, rate = 5.4) { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .07); g.gain.setValueAtTime(v, t + Math.max(.08, d - .1)); g.gain.linearRampToValueAtTime(.0001, t + d + .2); const o = osc(type, mtof(n), t, d + .3, g); const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = rate; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(depth * 2.2, t + Math.min(d, .5)); l.connect(lg); lg.connect(o.detune); l.start(t); l.stop(t + d + .3); g.connect(filt('lowpass', 3000, dst)); }
function pluck(t, n, v, dst) { const g = ctx.createGain(); env(g, t, .004, v * .45, .55); osc('sawtooth', mtof(n), t, .7, g, .6); osc('triangle', mtof(n), t, .7, g, .6); const f = filt('lowpass', 3200, dst); f.frequency.setValueAtTime(3400, t); f.frequency.exponentialRampToValueAtTime(600, t + .3); g.connect(f); }
function bell(t, n, v, dst, life = 1.6) { const g = ctx.createGain(); env(g, t, .003, v * .4, life); const f = mtof(n); osc('sine', f, t, life + .1, g); osc('sine', f * 2.76, t, life, g, .22); g.connect(dst); }
function hit(t, dur, type, freq, q, v, dst) { if (!noise) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = noise; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(g); g.connect(filt(type, freq, dst, q)); s.start(t, Math.random() * 1.2); s.stop(t + dur + .05); }
function drum(t, f0, f1, dur, v, dst) { const g = ctx.createGain(), o = osc('sine', f0, t, dur + .1, g); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .6); env(g, t, .003, v, dur); g.connect(dst); }
function brass(t, ns, d, v, dst) { ns.forEach(n => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .04); g.gain.setValueAtTime(v * .7, t + d * .6); g.gain.linearRampToValueAtTime(.0001, t + d + .12); const f = filt('lowpass', 500, dst); f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(2600, t + .08); osc('sawtooth', mtof(n), t, d + .2, g, .6, -5); osc('square', mtof(n), t, d + .2, g, .25, 5); g.connect(f); }); }

const CH = { C: [48, 60, 64, 67], G: [43, 59, 62, 67], Am: [45, 60, 64, 69], F: [41, 60, 65, 69], Em: [40, 59, 64, 67], Dm: [38, 62, 65, 69], E7: [40, 56, 62, 68], Fm: [41, 60, 65, 68], Bb: [46, 62, 65, 70], A: [45, 61, 64, 69], D: [38, 62, 66, 69] };
const mel = (t, spb, notes, fn) => notes.forEach(([b, n, l]) => fn(t + b * spb, n, l * spb));
const arp = (t, spb, c, v, d, pat = [0, 1, 2, 3, 2, 1, 2, 1]) => pat.forEach((ix, i) => piano(t + i * spb * .5, c[ix], spb, v * (i % 4 ? .7 : 1), d));
const M_SAKURA = [[[0, 76, 1.5], [1.5, 79, .5], [2, 84, 2]], [[0, 83, 1], [1, 79, 1], [2, 74, 2]], [[0, 76, 1.5], [1.5, 81, .5], [2, 84, 1], [3, 83, 1]], [[0, 81, 2], [2, 77, 2]], [[0, 79, 1.5], [1.5, 76, .5], [2, 72, 2]], [[0, 74, 1], [1, 79, 1], [2, 83, 2]], [[0, 84, 1], [1, 81, 1], [2, 77, 1], [3, 81, 1]], [[0, 79, 3], [3, 74, 1]]];
const M_SHOWA = [[[0, 76, 1.5], [1.5, 77, .25], [1.75, 76, .25], [2, 72, 1], [3, 69, 1]], [[0, 74, 1.5], [1.5, 77, .5], [2, 81, 2]], [[0, 79, .75], [.75, 81, .25], [1, 79, 1], [2, 74, 1], [3, 71, 1]], [[0, 72, 1], [1, 76, 1], [2, 79, 2]], [[0, 81, 1.5], [1.5, 79, .5], [2, 77, 1], [3, 72, 1]], [[0, 74, .5], [.5, 77, .5], [1, 81, 1], [2, 86, 1.5], [3.5, 84, .5]], [[0, 83, 1.5], [1.5, 80, .5], [2, 76, 1], [3, 80, 1]], [[0, 81, 3.5]]];
const TRACKS = {
  sakura: { bpm: 76, prog: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'], bar(i, t, s, n, d, c) { arp(t, s, c, .42, d); piano(t, c[0] - 0, s * 3, .5, d); mel(t, s, M_SAKURA[i], (tt, nn, l) => piano(tt, nn, l, .75, d)); if (n >= 8) pad(t, [c[1], c[2]], s * 4, .014, d, 900); } },
  showa: { bpm: 104, prog: ['Am', 'Dm', 'G', 'C', 'F', 'Dm', 'E7', 'Am'], bar(i, t, s, n, d, c) {
    [0, 1.5, 2].forEach(b => drum(t + b * s, 110, 55, .22, .4, d)); [1, 3].forEach(b => hit(t + b * s, .12, 'bandpass', 1800, 1, .22, d));
    for (let k = 0; k < 8; k++) hit(t + k * s * .5, .04, 'highpass', 7000, 1, k % 2 ? .05 : .09, d);
    [2.5, 3.5].forEach((b, k) => drum(t + b * s, 320 - k * 60, 220 - k * 40, .1, .18, d));
    piano(t, c[0] - 0, s, .7, d); piano(t + 2 * s, c[0] + 7, s, .6, d); pad(t, c.slice(1), s * 4, .022, d, 1600);
    [1, 2.5, 3].forEach(b => c.slice(1).forEach(x => pluck(t + b * s, x, .28, d)));
    mel(t, s, M_SHOWA[i], (tt, nn, l) => { lead(tt, nn, l * .95, .11, d, 'sawtooth', 14, 5.8); bell(tt, nn + 12, .05, d, .6); });
    if (i === 0 || i === 4) brass(t, c.slice(1).map(x => x + 12), s * .7, .045, d); if (i === 7) [2, 2.5, 3, 3.5].forEach((b, k) => brass(t + b * s, [69 + k * 2, 76 + k * 2], s * .3, .05, d)); } },
  menu: { bpm: 84, prog: ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'C'], bar(i, t, s, n, d, c) { arp(t, s, c, .3, d); pad(t, c.slice(1), s * 4, .016, d); mel(t, s, M_SAKURA[(i + 3) % 8], (tt, nn, l) => bell(tt, nn, .09, d, l + .6)); } },
  morning: { bpm: 92, prog: ['C', 'F', 'C', 'G', 'Am', 'F', 'G', 'C'], bar(i, t, s, n, d, c) { arp(t, s, c, .36, d, [0, 2, 1, 3, 0, 2, 1, 3]); if (i % 2 === 0) mel(t, s, [[0, c[3] + 12, 1], [1, c[2] + 12, 1], [2, c[3] + 12, 2]], (tt, nn, l) => piano(tt, nn, l, .5, d)); if (i % 4 === 3) [0, .25, .5].forEach(b => bell(t + (2 + b) * s, 96 + b * 8, .05, d, .4)); } },
  daily: { bpm: 112, prog: ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G'], bar(i, t, s, n, d, c) { [0, 1.5, 2.5, 3].forEach(b => c.slice(1).forEach((x, j) => pluck(t + b * s + j * .012, x, .34, d))); pluck(t, c[0], .8, d); pluck(t + 2 * s, c[0] + 7, .6, d); for (let k = 0; k < 8; k++) hit(t + k * s * .5, .04, 'highpass', 6500, 1, k % 2 ? .04 : .07, d); hit(t + s, .08, 'bandpass', 240, 1.2, .14, d); hit(t + 3 * s, .08, 'bandpass', 240, 1.2, .14, d); if (i % 4 >= 2) mel(t, s, [[0, c[3] + 12, .5], [.5, c[2] + 12, .5], [1, c[3] + 12, .5], [1.5, c[3] + 14, .5], [2, c[3] + 12, 1], [3, c[2] + 12, 1]], (tt, nn, l) => lead(tt, nn, l * .8, .07, d, 'triangle', 5)); } },
  gag: { bpm: 152, prog: ['C', 'C', 'F', 'F', 'G', 'G', 'C', 'G'], bar(i, t, s, n, d, c) { [0, 1, 2, 3].forEach(b => { pluck(t + b * s, b % 2 ? c[0] + 7 : c[0], .7, d); c.slice(1).forEach(x => pluck(t + (b + .5) * s, x, .26, d)); hit(t + (b + .5) * s, .05, 'highpass', 5000, 1, .12, d); }); const r = [[0, 0], [.5, 1], [1, 2], [1.5, 1], [2, 2], [2.75, 2], [3, 1], [3.5, 0]]; r.forEach(([b, k]) => lead(t + b * s, c[1 + k] + 12, s * .3, .06, d, 'square', 2)); if (i === 3 || i === 7) { drum(t + 3 * s, 500, 90, .3, .3, d); hit(t + 3.5 * s, .2, 'highpass', 3000, 1, .2, d); } } },
  love: { bpm: 68, prog: ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'], bar(i, t, s, n, d, c) { arp(t, s, c, .34, d); pad(t, c.slice(1), s * 4, .03, d, 1500); mel(t, s, M_SAKURA[(i + 2) % 8], (tt, nn, l) => piano(tt, nn, l, .62, d)); if (i % 4 === 0) lead(t, c[3], s * 4, .035, d, 'sawtooth', 9); } },
  memory: { bpm: 72, prog: ['Am', 'F', 'C', 'G', 'Dm', 'Am', 'E7', 'Am'], bar(i, t, s, n, d, c) { arp(t, s, c, .28, d, [0, 1, 2, 3, 1, 2, 3, 2]); pad(t, [c[1], c[2]], s * 4, .016, d, 800); mel(t, s, M_SHOWA[i], (tt, nn, l) => lead(tt, nn, l * .9, .07, d, 'triangle', 9)); } },
  emotion: { bpm: 74, prog: ['C', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'G'], bar(i, t, s, n, d, c) { pad(t, [c[0], c[1], c[2], c[3]], s * 4, .034, d, 1900); pad(t, [c[3] + 12], s * 4, .02, d, 2600); arp(t, s, c.map(x => x + 12), .2, d); drum(t, 80, 45, .7, .35, d); mel(t, s, M_SAKURA[i], (tt, nn, l) => { lead(tt, nn, l, .08, d, 'sawtooth', 10); piano(tt, nn, l, .4, d); }); if (i === 7 || i === 3) { brass(t + 2 * s, c.slice(1), s * 2, .035, d); hit(t + 3 * s, 1.2, 'highpass', 4000, .5, .1, d); } } },
};
function fadeOut(g, sec) { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(.0001, t + sec); setTimeout(() => g.disconnect(), sec * 1000 + 80); }
function stop(sec = .6) { clearInterval(timer); if (group) { sec <= 0 ? group.disconnect() : fadeOut(group, sec); group = null; } curName = ''; }
function bgm(name) {
  cur = name;
  if (!ctx) return;
  if (name === curName) return;
  stop(.7); if (!name || !TRACKS[name]) return;
  bgmBus.gain.cancelScheduledValues(ctx.currentTime); bgmBus.gain.setValueAtTime(vol.bgm * .5 * duck, ctx.currentTime);
  curName = name; const tr = TRACKS[name], g = ctx.createGain(); group = g;
  g.gain.setValueAtTime(.0001, ctx.currentTime); g.gain.linearRampToValueAtTime(1, ctx.currentTime + .5);
  g.connect(bgmBus); const send = ctx.createGain(); send.gain.value = .5; g.connect(send); send.connect(rev);
  const spb = 60 / tr.bpm; let next = ctx.currentTime + .08, i = 0;
  const tick = () => { if (ctx.state !== 'running') return; if (next < ctx.currentTime) next = ctx.currentTime + .05; while (next < ctx.currentTime + 1.2) { const k = i % tr.prog.length; try { tr.bar(k, next, spb, i, g, CH[tr.prog[k]]); } catch (e) { console.error(e); } next += spb * 4; i++; } };
  tick(); timer = setInterval(tick, 200);
}
/* 唐突に止める（残響ごと切る） */
function cut() { cur = null; if (!ctx) return; bgmBus.gain.cancelScheduledValues(ctx.currentTime); bgmBus.gain.setValueAtTime(0, ctx.currentTime); stop(0); }
/* 効果音 */
const SE = {
  click: (t) => bell(t, 84, .18, seBus, .15),
  page: (t) => hit(t, .05, 'highpass', 3000, 1, .08, seBus),
  choice: (t) => { bell(t, 79, .25, seBus, .4); bell(t + .09, 86, .25, seBus, .5); },
  dish: (t) => [0, .11, .19].forEach((d, i) => bell(t + d, 98 + i * 3, .22, seBus, .25)),
  door: (t) => { hit(t, .5, 'lowpass', 500, 1, .35, seBus); drum(t + .42, 150, 60, .18, .5, seBus); },
  step: (t) => [0, .32, .64, .96].forEach(d => hit(t + d, .09, 'lowpass', 380, 1, .5, seBus)),
  phone: (t) => [0, .5].forEach(d => { for (let i = 0; i < 8; i++) bell(t + d + i * .045, i % 2 ? 88 : 84, .2, seBus, .1); }),
  karaoke: (t) => [60, 64, 67, 72].forEach((n, i) => lead(t + i * .12, n + 12, .3, .2, seBus, 'square', 20)),
  shogi: (t) => { hit(t, .05, 'bandpass', 1900, 4, 1, seBus); drum(t, 900, 500, .05, .3, seBus); },
  tea: (t) => { for (let i = 0; i < 22; i++) hit(t + i * .05, .08, 'bandpass', 700 + i * 55, 9, .35, seBus); },
  notify: (t) => [76, 83, 88].forEach((n, i) => bell(t + i * .08, n, .3, seBus, .5)),
  boing: (t) => { const g = ctx.createGain(); env(g, t, .01, .35, .45); const o = osc('sine', 180, t, .5, g); o.frequency.exponentialRampToValueAtTime(620, t + .12); o.frequency.exponentialRampToValueAtTime(140, t + .45); g.connect(seBus); },
  gaan: (t) => { brass(t, [48, 49, 54], .9, .16, seBus); drum(t, 90, 40, .9, .5, seBus); },
  don: (t) => { drum(t, 180, 38, .7, .9, seBus); hit(t, .25, 'lowpass', 800, 1, .5, seBus); },
  kira: (t) => [88, 93, 96, 100, 105].forEach((n, i) => bell(t + i * .06, n, .2, seBus, .7)),
  chin: (t) => bell(t, 96, .45, seBus, 1.8),
  fanfare: (t) => { [[0, 67], [.16, 72], [.32, 76]].forEach(([d, n]) => brass(t + d, [n], .14, .14, seBus)); brass(t + .5, [72, 76, 79], .8, .11, seBus); },
};
function se(name) { if (ctx && SE[name]) SE[name](ctx.currentTime + .02); }
function setVol(b, s) { vol.bgm = b; vol.se = s; if (ctx) { bgmBus.gain.setTargetAtTime(b * .5 * duck, ctx.currentTime, .05); seBus.gain.setTargetAtTime(s, ctx.currentTime, .05); } }
function setDuck(k) { duck = k; if (ctx) bgmBus.gain.setTargetAtTime(vol.bgm * .5 * k, ctx.currentTime, .3); }
return { init, unlock, bgm, stop, cut, se, setVol, setDuck, vol, get name() { return curName; }, get wanted() { return cur; } };
})();
