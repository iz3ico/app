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
  /* 鳴き声：のど（のこぎり波）を、口の形（2つの帯域）に通す。「ま→あ→お」と口が動く */
  meow(vol, pan, pitch, kind) {
    const a = this.ac, t = a.currentTime;
    const dur = kind === 'mrr' ? .28 : kind === 'long' ? rand(.8, 1.1) : rand(.42, .7);
    const o = a.createOscillator(); o.type = 'sawtooth';
    const f = pitch * rand(.94, 1.07);
    o.frequency.setValueAtTime(f * .86, t); o.frequency.linearRampToValueAtTime(f * 1.14, t + dur * .32); o.frequency.linearRampToValueAtTime(f * (kind === 'mrr' ? 1.3 : .82), t + dur);
    const vib = a.createOscillator(), vg = a.createGain(); vib.frequency.value = kind === 'mrr' ? 28 : 5.5; vg.gain.value = f * (kind === 'mrr' ? .09 : .012); vib.connect(vg); vg.connect(o.frequency);
    const mix = a.createGain(); mix.gain.value = 1;
    for (const [pts, q, gain] of [[[420, 1050, 640], 4.5, 1], [[1500, 1900, 1050], 6, .55], [[3100, 3300, 2700], 8, .16]]) {
      const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
      bp.frequency.setValueAtTime(pts[0], t); bp.frequency.linearRampToValueAtTime(pts[1], t + dur * .38); bp.frequency.linearRampToValueAtTime(pts[2], t + dur);
      const g = a.createGain(); g.gain.value = gain; o.connect(bp); bp.connect(g); g.connect(mix);
    }
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600;
    const g = this.out(pan);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .22); g.gain.setValueAtTime(vol * .85, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    mix.connect(lp); lp.connect(g); o.start(t); vib.start(t); o.stop(t + dur + .05); vib.stop(t + dur + .05);
  },
  /* ごろごろ：低いざわめきを、1秒に25回ほど強弱させる。吸う息と吐く息で少し変わる */
  purr(vol, pan, size, dur, out) {
    const a = this.ac, t = a.currentTime, s = a.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 1.2;
    const am = a.createGain(); am.gain.value = .5;
    const lfo = a.createOscillator(), lg = a.createGain(); lfo.type = 'square'; lfo.frequency.value = (out ? 23 : 27) / Math.sqrt(size); lg.gain.value = .48; lfo.connect(lg); lg.connect(am.gain);
    const g = this.out(pan, this.sfx, null);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * (out ? 1 : .75), t + dur * .25); g.gain.setValueAtTime(vol * (out ? 1 : .75), t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(lp); lp.connect(am); am.connect(g); s.start(t, Math.random()); lfo.start(t); s.stop(t + dur + .05); lfo.stop(t + dur + .05);
  },
  recent: [], meowAt: -9,
  play(kind, v, pan, size = 1, pitch = 560) {
    if (!this.ac || !this.on || this.ac.state !== 'running' || v < .02 || this.sfxVol <= 0) return;
    const now = this.ac.currentTime;                                 // 音が重なりすぎないようにする
    this.recent = this.recent.filter(t => now - t < .3);
    if (kind !== 'purr' && this.recent.length >= 5) return;
    this.recent.push(now);
    const p = 1 / Math.sqrt(size);
    if (kind === 'meow' || kind === 'mrr' || kind === 'long') {
      if (now - this.meowAt < 2.2) return; this.meowAt = now;          // 鳴き声は重ねない
      this.meow(.17 * v, pan, pitch * p, kind);
    }
    if (kind === 'step') this.hiss(.045 * v, pan, 560 * p, 200 * p, .1, .014);
    if (kind === 'run') this.hiss(.085 * v, pan, 820 * p, 240 * p, .09, .008);
    if (kind === 'land') { this.thump(.13 * v, pan, 120 * p, 58 * p, .2); this.hiss(.07 * v, pan, 600, 170, .2, .014); }
    if (kind === 'thud') { this.thump(.12 * v, pan, 95 * p, 48 * p, .3); this.hiss(.085 * v, pan, 480, 130, .34, .03); }
    if (kind === 'bump') { this.thump(.07 * v, pan, 170 * p, 90 * p, .16); this.hiss(.05 * v, pan, 900, 300, .2, .04); }
    if (kind === 'groom') { this.hiss(.05 * v, pan, 2300 * p, 1500 * p, .15, .06, 'bandpass', 1.4); this.hiss(.022 * v, pan, 3400, 2600, .08, .02, 'bandpass', 3, .19); }
    if (kind === 'purr') { this.purr(.34 * v, pan, size, 1.5, false); }
    if (kind === 'purrOut') { this.purr(.34 * v, pan, size, 1.9, true); }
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
