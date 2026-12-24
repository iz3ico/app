/* ================= 音：小さく静かに。鳴き声ものども足音も、その場で合成する ================= */
const Snd = {
  on: store.get('sound', true), sfxVol: store.get('sfxVol', .8), bgmVol: store.get('bgmVol', .55),
  ac: null,
  start() {
    if (this.ac) { if (this.ac.state !== 'running' && !document.hidden) this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const a = this.ac = new AC();
    this.master = a.createGain(); this.master.gain.value = this.on ? 1 : 0; this.master.connect(a.destination);
    this.sfx = a.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(this.master);
    this.bgm = a.createGain(); this.bgm.gain.value = this.bgmVol; this.bgm.connect(this.master);
    const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < len; i++) { b = b * .86 + (Math.random() * 2 - 1) * .14; d[i] = b * 3.2; }
    this.noise = buf;
    /* 白い部屋のようなやわらかい残響 */
    const rl = Math.floor(a.sampleRate * 2.6), ir = a.createBuffer(2, rl, a.sampleRate);
    for (let c = 0; c < 2; c++) { const r = ir.getChannelData(c); let y = 0; for (let i = 0; i < rl; i++) { y = y * .6 + (Math.random() * 2 - 1) * .4; r[i] = y * Math.pow(1 - i / rl, 3.2); } }
    this.rev = a.createConvolver(); this.rev.buffer = ir;
    const wet = a.createGain(); wet.gain.value = .5; this.rev.connect(wet); wet.connect(this.bgm);
    const wet2 = a.createGain(); wet2.gain.value = .14; this.rev2 = a.createConvolver(); this.rev2.buffer = ir; this.rev2.connect(wet2); wet2.connect(this.sfx);
  },
  set(kind, v) {
    if (kind === 'on') { this.on = v; store.set('sound', v); } else { this[kind] = v; store.set(kind, v); }
    this.start(); if (!this.ac) return;
    const t = this.ac.currentTime;
    this.master.gain.setTargetAtTime(this.on ? 1 : 0, t, .1); this.sfx.gain.setTargetAtTime(this.sfxVol, t, .1); this.bgm.gain.setTargetAtTime(this.bgmVol, t, .1);
  },
  out(pan, bus = this.sfx, rev = this.rev2) {
    const a = this.ac, g = a.createGain(); g.gain.value = 0;
    let node = g;
    if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = clamp(pan, -.85, .85); g.connect(p); node = p; }
    node.connect(bus); if (rev) node.connect(rev);
    return g;
  },
  hiss(vol, pan, f0, f1, dur, atk, type = 'lowpass', q = .7, delay = 0) {
    const a = this.ac, t = a.currentTime + delay, s = a.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = a.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.out(pan);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); s.start(t, Math.random()); s.stop(t + dur + .05);
  },
  thump(vol, pan, f0, f1, dur) {
    const a = this.ac, t = a.currentTime, o = a.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.out(pan); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); o.start(t); o.stop(t + dur + .05);
  },
  /* 鳴き声：細く高い「チー」と、ころがる「ジュリリ」 */
  tone(vol, pan, f0, f1, dur, delay = 0, trill = 0, depth = 0) {
    const a = this.ac, t = a.currentTime + delay, o = a.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.out(pan); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, dur * .3)); g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let lfo;
    if (trill) { lfo = a.createOscillator(); const lg = a.createGain(); lfo.type = 'square'; lfo.frequency.value = trill; lg.gain.value = depth; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + .02); }
    o.connect(g); o.start(t); o.stop(t + dur + .02);
  },
  sing(vol, pan, p) {
    const r = Math.random();
    if (r < .42) { const n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) this.tone(vol * .8, pan, 6900 * p * rand(.97, 1.03), 6100 * p, .075, i * .12); }
    else if (r < .78) { const n = 2 + (Math.random() * 2 | 0); for (let i = 0; i < n; i++) this.tone(vol, pan, 4700 * p, 4100 * p * rand(.95, 1.05), .13, i * .17, 38, 750); }
    else this.tone(vol * .7, pan, 7400 * p, 6700 * p, rand(.22, .34));
  },
  recent: [],
  play(kind, v, pan, size = 1, pitch = 1) {
    if (!this.ac || !this.on || this.ac.state !== 'running' || v < .02 || this.sfxVol <= 0) return;
    const now = this.ac.currentTime;
    this.recent = this.recent.filter(t => now - t < .3);
    if (this.recent.length >= 6) return;
    this.recent.push(now);
    if (kind === 'sing') this.sing(.07 * v, pan, pitch);
    if (kind === 'step') this.hiss(.03 * v, pan, 1700, 700, .06, .006);
    if (kind === 'peck') this.hiss(.028 * v, pan, 2600, 1400, .035, .004, 'bandpass', 1.5);
    if (kind === 'fly') for (let i = 0; i < 7; i++) this.hiss(.05 * v * (1 - i * .09), pan, 1900, 600, .045, .008, 'bandpass', .8, i * .055);
    if (kind === 'land') this.hiss(.05 * v, pan, 900, 250, .14, .01);
    if (kind === 'snow') this.hiss(.045 * v, pan, 3200, 900, .18, .03);
    if (kind === 'clump') { this.thump(.14 * v, pan, 110, 50, .28); this.hiss(.14 * v, pan, 2200, 250, .55, .03); }
  },
  /* 静かなピアノと、うすい空気の音 */
  note: 3, musicT: 1.5, padT: .2, chord: 0,
  piano(f, vol, pan, delay = 0) {
    const a = this.ac, t = a.currentTime + delay;
    for (const [mul, amp, dec] of [[1, 1, 3.8], [2.002, .28, 2.2], [3.006, .1, 1.3], [4.01, .04, .8]]) {
      const o = a.createOscillator(); o.frequency.value = f * mul; const g = this.out(pan, this.bgm, this.rev);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * amp, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dec);
      o.connect(g); o.start(t); o.stop(t + dec + .05);
    }
  },
  music(dt) {
    if (!this.ac || !this.on || this.ac.state !== 'running' || this.bgmVol <= 0) return;
    const CH = [[130.81, 196, 246.94, 329.63], [110, 164.81, 220, 261.63], [87.31, 174.61, 220, 329.63], [98, 146.83, 196, 293.66]];
    this.padT -= dt;
    if (this.padT <= 0) {
      this.padT = 9;
      const a = this.ac, t = a.currentTime, c = CH[this.chord = (this.chord + 1) % CH.length];
      c.slice(1).forEach((f, i) => { for (const d of [-.6, .7]) { const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = f + d; const g = this.out((i - 1) * .4 + d * .2, this.bgm, this.rev);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.007, t + 4); g.gain.linearRampToValueAtTime(0, t + 12); o.connect(g); o.start(t); o.stop(t + 12.1); } });
      this.piano(c[0], .045, -.15, .4);
    }
    this.musicT -= dt; if (this.musicT > 0) return;
    this.musicT = pick([1.6, 2.4, 3.2, 3.2, 4.8]);
    const scale = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
    this.note = clamp(this.note + pick([-2, -1, -1, 1, 1, 2]), 0, scale.length - 1);
    this.piano(scale[this.note], .055, rand(-.35, .35));
    if (Math.random() < .2) this.piano(scale[Math.max(0, this.note - 2)], .03, rand(-.35, .35), .35);
  },
};
document.addEventListener('visibilitychange', () => { if (!Snd.ac) return; if (document.hidden) Snd.ac.suspend(); else Snd.ac.resume(); });
