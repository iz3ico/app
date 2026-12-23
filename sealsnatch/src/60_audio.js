/* ================= 音：すべてその場で合成（out / hiss / tone は SEAL LIFE から流用） ================= */
const Snd = {
  on: (() => { try { return localStorage.getItem('sealsnatch_sound') !== 'off'; } catch { return true; } })(),
  ac: null, duck: 1,
  start() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const a = this.ac = new AC();
    this.master = a.createGain(); this.master.gain.value = this.on ? .9 : 0; this.master.connect(a.destination);
    this.music = a.createGain(); this.music.gain.value = .55; this.music.connect(this.master);
    const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < len; i++) { b = b * .86 + (Math.random() * 2 - 1) * .14; d[i] = b * 3.2; }
    this.noise = buf; this.next = a.currentTime + .1; this.beat = 0;
    this.timer = setInterval(() => this.sequence(), 90);
  },
  toggle() {
    this.on = !this.on; try { localStorage.setItem('sealsnatch_sound', this.on ? 'on' : 'off'); } catch {}
    this.start(); if (this.ac) this.master.gain.setTargetAtTime(this.on ? .9 : 0, this.ac.currentTime, .05);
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
  /* ぽろんとした木琴の子守唄ふう BGM */
  note(freq, t, vol, dur, type = 'sine') {
    const a = this.ac, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(this.music); o.start(t); o.stop(t + dur + .02);
  },
  sequence() {
    const a = this.ac; if (a.state !== 'running') return;
    const mel = [76, 0, 79, 81, 79, 0, 76, 0, 74, 0, 76, 79, 72, 0, 0, 0, 76, 0, 79, 81, 84, 0, 81, 0, 79, 0, 76, 74, 72, 0, 0, 0];
    const bass = [48, 55, 52, 55, 45, 52, 41, 48, 43, 50, 48, 55, 41, 48, 43, 50];
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    if (this.next < a.currentTime) this.next = a.currentTime + .05;
    while (this.next < a.currentTime + .25) {
      const i = this.beat % 32;
      if (mel[i]) { this.note(hz(mel[i]), this.next, .055, .5); this.note(hz(mel[i]) * 3.01, this.next, .008, .12); }
      if (i % 2 === 0) this.note(hz(bass[i / 2]), this.next, .06, .55, 'triangle');
      this.next += .27; this.beat++;
    }
  },
  setDuck(v) { if (this.ac) this.music.gain.setTargetAtTime(.55 * v, this.ac.currentTime, .12); },
  play(k, pan = 0) {
    if (!this.ac || !this.on) return;
    const at = (ms, f) => setTimeout(f, ms);
    if (k === 'ready') { this.tone(.12, 0, 'triangle', [392, 392], .22, .01); this.tone(.09, 0, 'sine', [196, 185], .7, .05); }
    if (k === 'snatch') { this.tone(.2, 0, 'square', [988, 1480, 1976], .2, .004); this.tone(.22, 0, 'sine', [1976, 1976], .5, .004); this.hiss(.16, 0, 7000, 2500, .18, .003, 'highpass'); }
    if (k === 'lunge') this.hiss(.16, pan, 500, 2200, .17, .08, 'bandpass', 1.1);
    if (k === 'paku') { this.tone(.32, pan, 'sine', [520, 150], .11, .003); this.hiss(.24, pan, 1800, 400, .1, .002); at(90, () => this.tone(.16, pan, 'sine', [300, 640], .09, .004)); }
    if (k === 'posu') { this.tone(.2, pan, 'sine', [150, 60], .2, .008); this.hiss(.12, pan, 700, 180, .18, .008); }
    if (k === 'pull') { this.tone(.14, pan, 'sine', [rand(230, 300), rand(380, 460)], .09, .005); this.hiss(.07, pan, rand(900, 1500), 400, .12, .02, 'bandpass', 2.5); }
    if (k === 'slide') this.hiss(.14, pan, 2400, 700, .5, .12, 'bandpass', 1.6);
    if (k === 'kyu') this.tone(.13, pan, 'triangle', [620, 1080, 820], .26, .03, [900, 1800]);
    if (k === 'gau') this.tone(.16, pan, 'sawtooth', [260, 360, 240], .3, .03, [500, 900]);
    if (k === 'foul') { this.tone(.14, pan, 'square', [220, 215], .14, .005); at(150, () => this.tone(.14, pan, 'square', [185, 180], .22, .005)); }
    if (k === 'win') [72, 76, 79, 84].forEach((m, i) => at(i * 85, () => { this.tone(.13, pan * .4, 'triangle', [440 * Math.pow(2, (m - 69) / 12), 440 * Math.pow(2, (m - 69) / 12)], i === 3 ? .5 : .16, .006); }));
    if (k === 'lose') { at(420, () => this.tone(.14, pan, 'sine', [392, 370], .22, .02)); at(660, () => this.tone(.14, pan, 'sine', [311, 180], .6, .03)); }
    if (k === 'match') [72, 72, 72, 72, 68, 70, 72, 70, 72].forEach((m, i) => at([0, 130, 260, 390, 620, 860, 1100, 1300, 1420][i], () => { const f = 440 * Math.pow(2, (m - 69) / 12); this.tone(.13, 0, 'square', [f, f], i === 8 ? .9 : .13, .005); this.tone(.13, 0, 'triangle', [f * 1.5, f * 1.5], i === 8 ? .9 : .13, .005); }));
    if (k === 'pop') this.tone(.14, pan, 'sine', [380, 1150], .08, .004);
  },
};
