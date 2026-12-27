// 音:録音(CC0の鳥・風・足音)と合成(虫・換気・機械・通知)。場所ごとに環境音と響きを切り替える。
import { audioData } from './assets.js';

export class Audio {
  constructor() { this.ctx = null; this.vol = 0.8; this.voice = true; this.nodes = []; this.buffers = {}; this.env = null; this.timers = []; }
  init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = this.ctx = new C();
    this.comp = ctx.createDynamicsCompressor(); this.comp.connect(ctx.destination);
    this.master = ctx.createGain(); this.master.gain.value = this.vol; this.master.connect(this.comp);
    this.amb = ctx.createGain(); this.amb.connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.ui = ctx.createGain(); this.ui.gain.value = 0.7; this.ui.connect(this.master);
    this.reverb = ctx.createConvolver(); this.wet = ctx.createGain(); this.wet.gain.value = 0;
    this.sfx.connect(this.reverb); this.reverb.connect(this.wet); this.wet.connect(this.master);
    const n = ctx.sampleRate * 2; this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.load();
    document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend(); else ctx.resume(); });
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  async load() {
    const files = ['birds', 'wind'];
    for (const s of ['grass', 'dirt', 'stone', 'wood']) for (let i = 1; i <= 4; i++) files.push(`step_${s}_${i}`);
    await Promise.all(files.map(async f => {
      try { const d = await audioData(f + '.mp3'); this.buffers[f] = await this.ctx.decodeAudioData(d.slice(0)); } catch { /* 音が無くても遊べる */ }
    }));
    this.loaded = true;
    if (this.env) this.setEnv(this.env, true);
  }
  impulse(sec, decay, tone) {
    const ctx = this.ctx, n = Math.max(1, (ctx.sampleRate * sec) | 0), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * tone; d[i] = lp * Math.pow(1 - i / n, decay); }
    }
    return b;
  }
  stopEnv() { for (const n of this.nodes) { try { n.stop?.(); } catch { /* 停止済み */ } n.disconnect?.(); } this.nodes = []; this.timers = []; }
  loop(buf, gain, rate = 1) {
    if (!buf) return;
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate;
    const g = this.ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.8);
    s.connect(g); g.connect(this.amb); s.start(0, Math.random() * buf.duration); this.nodes.push(s, g);
  }
  noiseLoop(type, freq, q, gain, lfo = 0, dest) {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(dest || this.amb); s.start(); this.nodes.push(s, f, g);
    if (lfo) { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = lfo; a.gain.value = gain * 0.6; o.connect(a); a.connect(g.gain); o.start(); this.nodes.push(o, a); }
    return g;
  }
  hum(freq, gain, type = 'sine') {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.value = freq; g.gain.value = gain;
    o.connect(g); g.connect(this.amb); o.start(); this.nodes.push(o, g);
  }
  every(a, b, fn) { this.timers.push({ a, b, t: a + Math.random() * (b - a), fn }); }

  setEnv(name, force, rain = false) {
    if (rain !== undefined) this.rain = rain;
    if (this.env === name && !force) return;
    this.env = name;
    if (!this.ctx || !this.loaded) return;
    this.stopEnv();
    const R = { facility: [0.9, 3, 0.5, 0.18], woodland: [0.5, 4, 0.15, 0.06], industrial: [2.6, 2.6, 0.35, 0.42], town: [1.1, 3.5, 0.25, 0.12], open: [0.3, 4, 0.2, 0.03] }[name] || [0.5, 3, 0.3, 0.1];
    this.reverb.buffer = this.impulse(R[0], R[1], R[2]); this.wet.gain.value = R[3];
    const b = this.buffers, rn = () => Math.random();
    if (name === 'woodland') {
      this.loop(b.birds, 0.75); this.loop(b.wind, 0.28);
      this.noiseLoop('bandpass', 4200, 1.2, 0.012, 0.23); // 葉ずれ
      this.noiseLoop('bandpass', 6300, 18, 0.02, 7.5); // 虫
      this.every(3, 9, () => this.chirp(2600 + rn() * 2200, 0.05));
    } else if (name === 'industrial') {
      this.noiseLoop('lowpass', 190, 0.7, 0.3); this.noiseLoop('bandpass', 900, 0.6, 0.02, 0.11);
      this.hum(50, 0.02); this.hum(100.4, 0.012); this.hum(151, 0.004);
      this.every(5, 13, () => this.clank()); this.every(9, 22, () => this.tone(180 + rn() * 90, 1.4, 0.02, 'sawtooth', 120));
    } else if (name === 'town') {
      this.loop(b.wind, 0.55, 0.9); this.noiseLoop('lowpass', 120, 0.7, 0.16, 0.07);
      this.every(6, 16, () => this.crow()); this.every(14, 30, () => this.tone(520, 2.2, 0.012, 'sine', 505));
      this.every(4, 11, () => this.creak());
    } else if (name === 'open') {
      this.loop(b.wind, 0.6, 1.08); this.noiseLoop('highpass', 3200, 0.5, 0.008, 0.31);
      this.noiseLoop('bandpass', 5200, 22, 0.035, 11); this.noiseLoop('bandpass', 7400, 25, 0.018, 4.3);
      this.every(4, 12, () => this.chirp(3200 + rn() * 1500, 0.035));
    } else if (name === 'facility') {
      this.noiseLoop('lowpass', 260, 0.7, 0.07); this.hum(100, 0.004);
      this.loop(b.birds, 0.07);
      this.every(8, 20, () => this.tone(880, 0.12, 0.012, 'sine'));
    }
    if (this.rain) { this.noiseLoop('highpass', 1200, 0.3, 0.09); this.noiseLoop('lowpass', 500, 0.5, 0.12); }
  }
  update(dt) {
    if (!this.ctx) return;
    for (const t of this.timers) { t.t -= dt; if (t.t <= 0) { t.t = t.a + Math.random() * (t.b - t.a); t.fn(); } }
  }
  listener(pos, fwd) {
    const l = this.ctx?.listener; if (!l) return;
    if (l.positionX) { l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z; l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; }
    else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0); }
  }
  at(pos) {
    if (!pos) return this.sfx;
    const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2.5; p.rolloffFactor = 1.3;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
    p.connect(this.sfx); setTimeout(() => p.disconnect(), 2500); return p;
  }
  tone(freq, dur, gain, type = 'sine', to, when = 0, dest) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.ui); o.start(t); o.stop(t + dur + 0.02);
  }
  burst(freq, q, dur, gain, type = 'bandpass', dest, when = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  chirp(f, g) { const p = Math.random() * 2 - 1; for (let i = 0; i < 3; i++) this.tone(f * (1 + i * 0.04), 0.09, g * 0.4, 'sine', f * (1.25 - p * 0.3), i * 0.13, this.amb); }
  crow() { for (let i = 0; i < 3; i++) { this.tone(720, 0.22, 0.02, 'sawtooth', 500, i * 0.34, this.amb); this.burst(1400, 4, 0.2, 0.03, 'bandpass', this.amb, i * 0.34); } }
  clank() { const f = 300 + Math.random() * 500; [1, 2.76, 5.4].forEach((m, i) => this.tone(f * m, 0.9 / (i + 1), 0.025 / (i + 1), 'sine', null, 0, this.sfx)); }
  creak() { this.tone(210 + Math.random() * 100, 0.7, 0.008, 'triangle', 320, 0, this.amb); }
  step(surface, loud = 1, pos) {
    if (!this.ctx) return;
    const b = this.buffers[`step_${surface}_${1 + (Math.random() * 4 | 0)}`];
    const out = this.at(pos);
    if (!b) { this.burst(500, 1, 0.08, 0.12 * loud, 'lowpass', out); return; }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = 0.92 + Math.random() * 0.16; g.gain.value = 0.34 * loud;
    s.connect(g); g.connect(out); s.start();
  }
  shot(pos) { const d = this.ctx && this.at(pos); if (!d) return; this.burst(2300, 1.6, 0.055, pos ? 0.5 : 0.22, 'bandpass', d); this.tone(240, 0.07, pos ? 0.25 : 0.1, 'triangle', 90, 0, d); }
  // 装備ごとの音(合成)
  gear(kind, pos, dur = 1) {
    const d = this.ctx && this.at(pos); if (!d) return;
    const b = (f, q, t, g, type = 'bandpass', when = 0) => this.burst(f, q, t, g, type, d, when);
    const n = (f, t, g, type, to, when = 0) => this.tone(f, t, g, type, to, when, d);
    switch (kind) {
      case 'pistol': b(2800, 1.4, 0.045, 0.24); n(380, 0.06, 0.1, 'square', 130); break;
      case 'rifle': b(1900, 1.2, 0.06, 0.26); n(220, 0.08, 0.14, 'triangle', 80); break;
      case 'smg': b(3300, 2.2, 0.03, 0.18); n(300, 0.04, 0.07, 'triangle', 160); break;
      case 'classic': this.shot(pos); break;
      case 'shotgun': b(900, 0.6, 0.17, 0.55, 'lowpass'); n(150, 0.2, 0.3, 'triangle', 55); b(2400, 1, 0.05, 0.2); n(900, 0.04, 0.05, 'square', 500, 0.34); n(700, 0.05, 0.05, 'square', 400, 0.52); break;
      case 'compact': b(650, 0.5, 0.22, 0.65, 'lowpass'); n(120, 0.25, 0.36, 'sine', 42); b(1800, 0.8, 0.07, 0.25); break;
      case 'sniper': b(2100, 0.9, 0.09, 0.4); n(640, 0.32, 0.14, 'sawtooth', 70); b(900, 1, 0.25, 0.1, 'bandpass', 0.19); break;
      case 'swing': b(900, 0.8, 0.16, 0.2); b(2100, 1.5, 0.12, 0.12, 'bandpass', 0.06); break;
      case 'throw': b(700, 0.7, 0.18, 0.22); break;
      case 'puff': b(520, 0.5, 0.5, 0.6, 'lowpass'); n(230, 0.22, 0.22, 'sine', 640); b(3000, 0.7, 0.45, 0.12, 'bandpass', 0.05); break;
      case 'recharge': n(260, Math.max(0.3, dur * 0.85), 0.05, 'sawtooth', 920); n(130, 0.07, 0.12, 'square', 90); break;
      case 'ready': n(880, 0.07, 0.1, 'square'); n(1320, 0.09, 0.1, 'square', null, 0.07); break;
      case 'swap': b(1900, 2, 0.035, 0.18); b(1200, 2, 0.04, 0.14, 'bandpass', 0.1); break;
      case 'empty': n(170, 0.07, 0.12, 'square', 120); break;
    }
  }
  impact(pos) { if (this.ctx) this.burst(3200 + Math.random() * 1500, 3, 0.035, 0.35, 'bandpass', this.at(pos)); }
  tagged() { this.tone(1320, 0.12, 0.25, 'square'); this.tone(1760, 0.18, 0.18, 'square', null, 0.08); }
  wasHit() { this.tone(392, 0.25, 0.3, 'sawtooth', 196); this.tone(196, 0.5, 0.3, 'sine', 130, 0.1); this.burst(700, 1, 0.2, 0.3, 'lowpass', this.ui); }
  click() { this.tone(1500, 0.04, 0.08, 'sine'); }
  whistle(long) { const d = long ? 0.9 : 0.35; this.tone(2350, d, 0.12, 'square', 2300); this.tone(2420, d, 0.08, 'sine', 2380); }
  chime(win) { const n = win === null ? [523, 659, 523] : win ? [523, 659, 784, 1047] : [440, 392, 330, 262]; n.forEach((f, i) => { this.tone(f, 0.6, 0.18, 'triangle', null, i * 0.16); this.tone(f * 2, 0.4, 0.04, 'sine', null, i * 0.16); }); }
  announce(text) {
    if (!this.voice || !window.speechSynthesis || this.vol <= 0) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 1.0; u.pitch = 0.95; u.volume = Math.min(1, this.vol); speechSynthesis.speak(u); } catch { /* 読み上げが無い環境 */ }
  }
}
