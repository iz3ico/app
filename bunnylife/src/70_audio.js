/* ================= 音：ごく小さく、すべてその場で合成 ================= */
const Snd = {
  on: (() => { try { return localStorage.getItem('bunnylife_sound') !== 'off'; } catch { return true; } })(),
  ac: null,
  start() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const a = this.ac = new AC();
    this.master = a.createGain(); this.master.gain.value = this.on ? .9 : 0; this.master.connect(a.destination);
    const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < len; i++) { b = b * .86 + (Math.random() * 2 - 1) * .14; d[i] = b * 3.2; }
    this.noise = buf;
  },
  toggle() {
    this.on = !this.on; try { localStorage.setItem('bunnylife_sound', this.on ? 'on' : 'off'); } catch {}
    this.start(); if (this.ac) this.master.gain.setTargetAtTime(this.on ? .9 : 0, this.ac.currentTime, .1);
  },
  out(vol, pan) {
    const a = this.ac, g = a.createGain(); g.gain.value = 0;
    if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = clamp(pan, -.8, .8); g.connect(p); p.connect(this.master); } else g.connect(this.master);
    return g;
  },
  hiss(vol, pan, f0, f1, dur, atk, type = 'lowpass', q = .7) {
    const a = this.ac, t = a.currentTime, s = a.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = a.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.out(vol, pan);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); s.start(t, Math.random()); s.stop(t + dur + .05);
  },
  tone(vol, pan, type, pts, dur, atk, lp) {
    const a = this.ac, t = a.currentTime, o = a.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(pts[0], t); pts.slice(1).forEach((v, i) => o.frequency.exponentialRampToValueAtTime(v, t + dur * (i + 1) / (pts.length - 1)));
    const g = this.out(vol, pan);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let node = o;
    if (lp) { const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(lp[0], t); f.frequency.linearRampToValueAtTime(lp[1], t + dur * .5); f.frequency.linearRampToValueAtTime(lp[0], t + dur); o.connect(f); node = f; }
    node.connect(g); o.start(t); o.stop(t + dur + .05);
  },
  recent: [],
  play(kind, v, pan, size = 1) {
    if (!this.ac || !this.on || v < .015) return;
    const now = this.ac.currentTime;                                 // 音が重なりすぎないようにする
    this.recent = this.recent.filter(t => now - t < .3);
    if (this.recent.length >= 5) return; this.recent.push(now);
    const p = 1 / Math.sqrt(size);
    if (kind === 'step') this.hiss(.038 * v, pan, 700 * p, 240 * p, .11, .012);
    if (kind === 'land') { this.tone(.13 * v, pan, 'sine', [125 * p, 62 * p], .2, .012); this.hiss(.07 * v, pan, 620, 170, .18, .012); }
    if (kind === 'thud') { this.tone(.15 * v, pan, 'sine', [105 * p, 50 * p], .28, .014); this.hiss(.07 * v, pan, 520, 130, .24, .014); }
    if (kind === 'bump') this.tone(.09 * v, pan, 'sine', [190 * p, 90 * p], .18, .012);
    if (kind === 'groom') this.hiss(.038 * v, pan, 2600, 1500, .16, .05, 'bandpass', 1.1);
    if (kind === 'munch') this.hiss(.042 * v, pan, 1500 * p, 800 * p, .07, .008, 'bandpass', 2.4);
    if (kind === 'sniff') { this.hiss(.05 * v, pan, 1800 * p, 3000 * p, .09, .02, 'bandpass', 2.2); setTimeout(() => this.on && this.hiss(.042 * v, pan, 2100 * p, 3300 * p, .08, .02, 'bandpass', 2.2), 130); }
    if (kind === 'squeak') { const f = rand(620, 780) * p; this.tone(.05 * v, pan, 'sine', [f, f * 1.35, f * 1.1], .2, .03); }
    if (kind === 'in') this.hiss(.028 * v, pan, 420 * p, 820 * p, 1.25, .7, 'bandpass', 1.4);
    if (kind === 'out') this.hiss(.024 * v, pan, 700 * p, 260 * p, 1.4, .25, 'bandpass', 1.3);
  },
  /* とても静かな、ぽつりぽつりの音楽 */
  note: 2, musicT: 2,
  music(dt) {
    if (!this.ac || !this.on) return;
    this.musicT -= dt; if (this.musicT > 0) return;
    this.musicT = pick([1.5, 2.25, 3, 3, 4.5]);
    const scale = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];
    this.note = clamp(this.note + pick([-2, -1, -1, 1, 1, 2]), 0, scale.length - 1);
    const f = scale[this.note], pan = rand(-.4, .4);
    this.tone(.026, pan, 'sine', [f, f], 4.2, .04); this.tone(.006, pan, 'sine', [f * 3, f * 3], 1.2, .02);
    if (Math.random() < .28) this.tone(.018, -pan, 'sine', [f / 2, f / 2], 5.5, .5);
  },
};
