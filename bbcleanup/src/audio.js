// 効果音・BGM・環境音。大半はその場で合成し、硬貨・スイッチ・ふた・金属音だけ CC0 の実録音。
import coinUrl from '../a/coin.mp3';
import switchUrl from '../a/switch.mp3';
import lidUrl from '../a/lid.mp3';
import clangUrl from '../a/clang.mp3';

let ac = null, master, sfxBus, bgmBus, ambBus, noiseBuf, verb;
const buffers = {};
const vol = { sfx: 0.9, bgm: 0.5, amb: 0.6 };
let musicTimer = 0, nextNote = 0, stepNo = 0, stageId = 0, ambNodes = [], ambTimer = 0;
let motor = null;

export function initAudio() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master = ac.createGain(); master.gain.value = 0.9;
  master.connect(comp); comp.connect(ac.destination);
  sfxBus = ac.createGain(); bgmBus = ac.createGain(); ambBus = ac.createGain();
  for (const b of [sfxBus, bgmBus, ambBus]) b.connect(master);
  applyVol();
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const len = Math.floor(ac.sampleRate * 1.6);
  const ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < len; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  verb = ac.createConvolver(); verb.buffer = ir;
  const vg = ac.createGain(); vg.gain.value = 0.22; verb.connect(vg); vg.connect(master);
  for (const [k, url] of Object.entries({ coin: coinUrl, switch: switchUrl, lid: lidUrl, clang: clangUrl })) {
    const bin = atob(url.split(',')[1]); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    ac.decodeAudioData(u.buffer, b => { buffers[k] = b; }, () => {});
  }
  if (ac.state !== 'running') ac.resume();
  startMusic(); setAmbience(stageId);
}
export function setVolumes(v) { Object.assign(vol, v); applyVol(); }
function applyVol() { if (!ac) return; sfxBus.gain.value = vol.sfx; bgmBus.gain.value = vol.bgm * 0.55; ambBus.gain.value = vol.amb; }
export function suspendAudio(s) { if (!ac) return; if (s) ac.suspend(); else ac.resume(); }

function tone(freq, t, dur, gain, type = 'sine', bus = sfxBus, slide = 0, rv = false) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); if (rv) g.connect(verb);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(t, dur, gain, f, q = 1, type = 'bandpass', bus = sfxBus, f2 = 0) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(bus);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02);
}
function play(name, gain = 1, rate = 1, when = 0) {
  if (!ac || !buffers[name]) return;
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = buffers[name]; s.playbackRate.value = rate; g.gain.value = gain;
  s.connect(g); g.connect(sfxBus); s.start(ac.currentTime + when);
}
const plink = (t, g = 0.09) => { const f = 1900 + Math.random() * 1500; tone(f, t, 0.05, g, 'sine'); tone(f * 2.41, t, 0.025, g * 0.35, 'sine'); };
function rattle(n, dur, g = 0.07, delay = 0) { const t = ac.currentTime + delay; for (let i = 0; i < n; i++) plink(t + Math.random() * dur, g * (0.5 + Math.random() * 0.6)); }

export const sfx = {
  pick() { if (!ac) return; const t = ac.currentTime; plink(t, 0.16); tone(700, t, 0.07, 0.1, 'triangle', sfxBus, 2.2); },
  drop(n = 1) { if (!ac) return; rattle(Math.min(12, n + 1), 0.16, 0.08, 0.12); noise(ac.currentTime + 0.12, 0.12, 0.05, 900, 3); },
  scoop(n) { if (!ac) return; noise(ac.currentTime, 0.22, 0.2, 1400, 0.8, 'bandpass', sfxBus, 3200); rattle(Math.min(18, 3 + n), 0.3, 0.07, 0.1); },
  pan(n) { if (!ac) return; const t = ac.currentTime; noise(t, 0.16, 0.22, 3800, 0.7, 'highpass'); noise(t + 0.18, 0.18, 0.16, 3000, 0.7, 'highpass'); rattle(Math.min(26, 4 + n), 0.4, 0.06, 0.18); },
  sweep(n) { if (!ac) return; noise(ac.currentTime, 0.45, 0.3, 700, 0.6, 'bandpass', sfxBus, 2600); rattle(Math.min(22, n), 0.4, 0.05, 0.05); },
  suck(n) { if (!ac) return; rattle(Math.min(6, 1 + (n >> 3)), 0.07, 0.055); },
  deposit(n) {
    if (!ac) return; play('lid', 0.7, 0.9);
    const dur = Math.min(1.4, 0.25 + n / 800);
    rattle(Math.min(90, 8 + n / 3), dur, 0.06, 0.08); noise(ac.currentTime + 0.08, dur, 0.07, 600, 1.2);
    this.coin(dur * 0.6);
  },
  coin(d = 0) { if (!ac) return; play('coin', 0.8, 1, d); const t = ac.currentTime + d; tone(1318, t, 0.12, 0.09, 'square'); tone(1760, t + 0.08, 0.3, 0.09, 'square', sfxBus, 0, true); },
  buy() { if (!ac) return; play('switch', 1, 1); const t = ac.currentTime; [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.07, 0.25, 0.14, 'triangle', sfxBus, 0, true)); this.coin(0.05); },
  deny() { if (!ac) return; const t = ac.currentTime; tone(220, t, 0.1, 0.14, 'square'); tone(165, t + 0.11, 0.16, 0.14, 'square'); },
  ui() { play('switch', 0.6, 1.3); },
  equip() { if (!ac) return; play('switch', 0.7, 0.8); noise(ac.currentTime, 0.15, 0.1, 1200, 1, 'bandpass', sfxBus, 3000); },
  step(run) { if (!ac) return; const t = ac.currentTime; noise(t, 0.07, run ? 0.09 : 0.055, 260, 0.9, 'lowpass'); noise(t, 0.03, 0.02, 2400, 2); },
  clear() {
    if (!ac) return; const t = ac.currentTime;
    const seq = [[523, 0], [659, 0.12], [784, 0.24], [1046, 0.4], [784, 0.62], [1046, 0.76], [1318, 0.9]];
    for (const [f, d] of seq) { tone(f, t + d, 0.35, 0.16, 'square', sfxBus, 0, true); tone(f / 2, t + d, 0.35, 0.12, 'triangle'); }
    for (const f of [523, 659, 784, 1046]) tone(f, t + 1.15, 1.6, 0.1, 'triangle', sfxBus, 0, true);
    rattle(40, 2, 0.04, 0.3); this.coin(1.2);
  }
};

// 掃除機・清掃機のモーター音（kind: 0=停止, 4〜7=道具番号）
export function setMotor(kind, load = 0) {
  if (!ac) return;
  const t = ac.currentTime;
  if (!kind) { if (motor) { const m = motor; motor = null; m.g.gain.setTargetAtTime(0.0001, t, 0.09); setTimeout(() => { m.nodes.forEach(n => { try { n.stop(); } catch (e) {} }); }, 600); } return; }
  const P = { 4: [190, 1600, 0.1, 0.035], 5: [110, 900, 0.17, 0.05], 6: [70, 520, 0.14, 0.09], 7: [46, 380, 0.2, 0.13] }[kind];
  if (!P) return;
  if (motor && motor.kind !== kind) setMotor(0);
  if (!motor) {
    const g = ac.createGain(); g.gain.value = 0.0001; g.connect(sfxBus);
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = P[0] * 0.5;
    const of = ac.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = P[0] * 6;
    const og = ac.createGain(); og.gain.value = P[3] * 2; o.connect(of); of.connect(og); og.connect(g);
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = P[1]; f.Q.value = 0.6;
    const ng = ac.createGain(); ng.gain.value = P[2]; s.connect(f); f.connect(ng); ng.connect(g);
    o.start(); s.start();
    motor = { kind, g, o, f, nodes: [o, s] };
  }
  motor.g.gain.setTargetAtTime(1, t, 0.08);
  motor.o.frequency.setTargetAtTime(P[0] * (1 + load * 0.12), t, 0.15);
  motor.f.frequency.setTargetAtTime(P[1] * (1 + load * 0.25), t, 0.15);
}

// BGM：軽快なマリンバ風のループ。ステージごとにキーと速さを変える。
const PROG = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]];
const MEL = [
  [12, -1, 16, 19, -1, 16, 14, -1, 16, -1, 21, -1, 19, -1, -1, -1],
  [17, -1, 21, 24, -1, 21, 19, -1, 17, 16, -1, 14, 16, -1, -1, -1]
];
function startMusic() {
  if (musicTimer) return;
  nextNote = ac.currentTime + 0.1;
  musicTimer = setInterval(() => {
    if (!ac || ac.state !== 'running') return;
    const bpm = [108, 112, 104, 100][stageId], s16 = 60 / bpm / 2;
    if (nextNote < ac.currentTime) nextNote = ac.currentTime + 0.05;
    while (nextNote < ac.currentTime + 0.25) {
      const bar = Math.floor(stepNo / 8) % 8, st = stepNo % 8;
      const key = [0, -2, -5, 2][stageId], chord = PROG[bar % 4];
      const hz = n => 261.63 * Math.pow(2, (n + key) / 12);
      const t = nextNote;
      if (st === 0 || st === 4) tone(hz(chord[0] - 24), t, s16 * 3, 0.2, 'triangle', bgmBus);
      if (st === 6) tone(hz(chord[2] - 24), t, s16 * 1.6, 0.13, 'triangle', bgmBus);
      if (st % 2 === 1) for (const c of chord) tone(hz(c - 12), t, s16 * 0.9, 0.035, 'square', bgmBus);
      const m = MEL[Math.floor(bar / 4)][(stepNo % 16)];
      if (m >= 0) { const base = chord[0] > 7 ? -2 : chord[0] > 4 ? 0 : 0; tone(hz(m + base), t, 0.28, 0.12, 'sine', bgmBus); tone(hz(m + base) * 4, t, 0.05, 0.025, 'sine', bgmBus); }
      noise(t, 0.04, st % 2 ? 0.035 : 0.015, 7000, 0.8, 'highpass', bgmBus);
      if (st === 4) noise(t, 0.1, 0.05, 1800, 0.8, 'bandpass', bgmBus);
      if (st === 0) tone(110, t, 0.14, 0.18, 'sine', bgmBus, 0.45);
      nextNote += s16; stepNo++;
    }
  }, 80);
}

export function setAmbience(id) {
  stageId = id;
  if (!ac) return;
  ambNodes.forEach(n => { try { n.stop(); } catch (e) {} }); ambNodes = [];
  clearInterval(ambTimer);
  const loop = (f, q, type, g) => {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const gn = ac.createGain(); gn.gain.value = g; s.connect(fl); fl.connect(gn); gn.connect(ambBus); s.start(); ambNodes.push(s);
  };
  const hum = (f, g) => { const o = ac.createOscillator(); o.frequency.value = f; const gn = ac.createGain(); gn.gain.value = g; o.connect(gn); gn.connect(ambBus); o.start(); ambNodes.push(o); };
  if (id === 0) { loop(320, 0.5, 'lowpass', 0.05); hum(100, 0.006); }
  if (id === 1) { loop(520, 0.5, 'lowpass', 0.07); hum(60, 0.02); hum(120, 0.008); }
  if (id === 2) { loop(240, 0.7, 'lowpass', 0.11); hum(48, 0.035); hum(96, 0.012); }
  if (id === 3) { loop(180, 0.6, 'lowpass', 0.1); hum(72, 0.025); hum(216, 0.006); loop(3200, 2, 'bandpass', 0.008); }
  let k = 0;
  ambTimer = setInterval(() => {
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime; k++;
    if (id === 0 && Math.random() < 0.3) { for (let i = 0; i < 3; i++) tone(3200 + Math.random() * 600, t + i * 0.13, 0.09, 0.012, 'sine', ambBus, 1.3, true); }
    if (id === 1 && k % 9 === 0) { for (let i = 0; i < 3; i++) tone(980, t + i * 0.5, 0.22, 0.012, 'square', ambBus, 0, true); }
    if (id === 2) { noise(t, 0.3, 0.05, 160, 1, 'lowpass', ambBus); if (k % 4 === 0) noise(t + 0.4, 0.9, 0.03, 5000, 0.7, 'highpass', ambBus); if (Math.random() < 0.18) play('clang', 0.08, 0.8 + Math.random() * 0.4); }
    if (id === 3 && k % 5 === 0) { tone(520, t, 1.4, 0.012, 'sine', ambBus, 1.5, true); }
  }, 1100);
}
