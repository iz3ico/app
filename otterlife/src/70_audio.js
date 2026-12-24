/* ================= 音：効果音も曲も、すべてその場で合成 ================= */
const store = {
  get(k, d) { try { const v = localStorage.getItem('otter_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('otter_' + k, JSON.stringify(v)); } catch {} },
};
const Snd = {
  on: store.get('sound', true), bgm: store.get('bgm', .7), se: store.get('se', .8),
  ac: null,
  start() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const a = this.ac = new AC();
    this.master = a.createGain(); this.master.gain.value = this.on ? .9 : 0; this.master.connect(a.destination);
    this.seBus = a.createGain(); this.seBus.gain.value = this.se * 1.25; this.seBus.connect(this.master);
    this.bgmBus = a.createGain(); this.bgmBus.gain.value = this.bgm * 1.4; this.bgmBus.connect(this.master);
    /* ほんの少しの残響（音楽と鳴き声が、白い空間にひろがる） */
    const d = a.createDelay(1), fb = a.createGain(), lp = a.createBiquadFilter(), wet = a.createGain();
    d.delayTime.value = .31; fb.gain.value = .33; lp.type = 'lowpass'; lp.frequency.value = 2200; wet.gain.value = .35;
    this.echo = a.createGain(); this.echo.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(this.master);
    const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), x = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < len; i++) { b = b * .86 + (Math.random() * 2 - 1) * .14; x[i] = b * 3.2; }
    this.noise = buf;
  },
  apply() {
    store.set('sound', this.on); store.set('bgm', this.bgm); store.set('se', this.se);
    if (!this.ac) return; const t = this.ac.currentTime;
    this.master.gain.setTargetAtTime(this.on ? .9 : 0, t, .1); this.seBus.gain.setTargetAtTime(this.se * 1.25, t, .1); this.bgmBus.gain.setTargetAtTime(this.bgm * 1.4, t, .2);
  },
  toggle() { this.on = !this.on; this.start(); this.apply(); },
  out(pan, bus, send = 0) {
    const a = this.ac, g = a.createGain(); g.gain.value = 0;
    let end = g;
    if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = clamp(pan, -.85, .85); g.connect(p); end = p; }
    end.connect(bus || this.seBus);
    if (send) { const s = a.createGain(); s.gain.value = send; end.connect(s); s.connect(this.echo); }
    return g;
  },
  hiss(vol, pan, f0, f1, dur, atk, type = 'lowpass', q = .7, delay = 0) {
    const a = this.ac, t = a.currentTime + delay, s = a.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = a.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.out(pan);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); s.start(t, Math.random()); s.stop(t + dur + .05);
  },
  tone(vol, pan, type, pts, dur, atk, { lp = 0, delay = 0, bus = null, send = 0 } = {}) {
    const a = this.ac, t = a.currentTime + delay, o = a.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(pts[0], t); pts.slice(1).forEach((v, i) => o.frequency.exponentialRampToValueAtTime(v, t + dur * (i + 1) / (pts.length - 1)));
    const g = this.out(pan, bus, send);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let node = o;
    if (lp) { const f = a.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(lp * .6, t); f.frequency.linearRampToValueAtTime(lp * 1.3, t + dur * .35); f.frequency.linearRampToValueAtTime(lp * .5, t + dur); o.connect(f); node = f; }
    node.connect(g); o.start(t); o.stop(t + dur + .05);
  },
  recent: [], squeakAt: 0,
  play(kind, v, pan, size = 1) {
    if (!this.ac || !this.on || this.ac.state !== 'running' || v < .015) return;
    const now = this.ac.currentTime;                                 // 音が重なりすぎないようにする
    this.recent = this.recent.filter(t => now - t < .3);
    if (this.recent.length >= 6 && kind !== 'knock') return; this.recent.push(now);
    const p = 1 / Math.sqrt(size);
    if (kind === 'squeak' || kind === 'yawn') { if (now < this.squeakAt) return; this.squeakAt = now + rand(.5, 1.0); }
    if (kind === 'step') { this.hiss(.040 * v, pan, 900 * p, 300 * p, .11, .012); this.hiss(.020 * v, pan, 3400, 1700, .09, .02, 'bandpass', .8); }
    if (kind === 'land') { this.tone(.12 * v, pan, 'sine', [125 * p, 62 * p], .2, .012); this.hiss(.07 * v, pan, 900, 200, .2, .012); }
    if (kind === 'jump') this.hiss(.025 * v, pan, 800, 2200, .2, .08, 'bandpass', .8);
    if (kind === 'splash') { this.hiss(.16 * v, pan, 3200, 420, .55, .01); this.hiss(.07 * v, pan, 5200, 1600, .35, .03, 'bandpass', .7); this.tone(.09 * v, pan, 'sine', [240 * p, 90 * p], .18, .006); for (let i = 0; i < 3; i++) this.plop(.035 * v, pan, .14 + i * .09 + rand(.04)); }
    if (kind === 'paddle') { this.hiss(.030 * v, pan, 1100, 380, .3, .09, 'bandpass', 1.1); this.plop(.022 * v, pan, rand(.12)); }
    if (kind === 'plop') this.plop(.06 * v, pan);
    if (kind === 'knock' || kind === 'crack') {   // 石と貝の「コン」
      const f = rand(1150, 1320) * p;
      this.tone(.11 * v, pan, 'sine', [f, f * .93], .11, .002, { send: .35 });
      this.tone(.05 * v, pan, 'triangle', [f * 2.36, f * 2.2], .06, .001);
      this.tone(.06 * v, pan, 'sine', [330 * p, 190 * p], .09, .002);
      this.hiss(.05 * v, pan, 4200, 2000, .05, .002, 'bandpass', 1.4);
      if (kind === 'crack') { for (let i = 0; i < 4; i++) this.hiss(.07 * v, pan, rand(2600, 5200), 1500, .05, .002, 'bandpass', 2.4, .05 + i * .035); this.tone(.03 * v, pan, 'sine', [1568, 1568], .5, .01, { delay: .25, send: .6 }); }
    }
    if (kind === 'munch') { this.hiss(.045 * v, pan, 1500 * p, 700 * p, .09, .012, 'bandpass', 1.8); this.hiss(.025 * v, pan, 2800, 1800, .05, .006, 'bandpass', 2.2, .1); }
    if (kind === 'squeak') {   // らっこの「きゅー」
      const f = rand(1050, 1350) * p, n = Math.random() < .5 ? 2 : 1;
      for (let i = 0; i < n; i++) this.tone(.034 * v, pan, 'triangle', [f * .82, f * 1.28, f * .95], n > 1 ? .15 : .26, .02, { lp: 3400, delay: i * .2, send: .45 });
    }
    if (kind === 'yawn') { const f = 560 * p; this.tone(.040 * v, pan, 'triangle', [f, f * 1.5, f * .66], 1.0, .25, { lp: 1700, send: .3 }); this.hiss(.022 * v, pan, 700, 500, .9, .3, 'bandpass', 1); }
    if (kind === 'in') this.hiss(.022 * v, pan, 420 * p, 820 * p, 1.25, .7, 'bandpass', 1.4);
    if (kind === 'out') this.hiss(.019 * v, pan, 700 * p, 260 * p, 1.4, .25, 'bandpass', 1.3);
  },
  plop(vol, pan, delay = 0) { const f = rand(320, 620); this.tone(vol, pan, 'sine', [f, f * 1.9], .09, .008, { delay, send: .25 }); },
  /* 岸に寄せる、小さな水の音 */
  lapT: 1,
  lap(dt) {
    if (!this.ac || !this.on || this.ac.state !== 'running') return;
    if ((this.lapT -= dt) > 0) return;
    this.lapT = rand(1.6, 3.6);
    const pan = rand(-.6, .6);
    this.hiss(.016, pan, rand(500, 900), rand(220, 320), rand(1.4, 2.4), rand(.6, 1.0), 'bandpass', .8);
    if (Math.random() < .5) this.plop(.008, pan, rand(.3, 1.0));
  },
  /* 静かな曲：オルゴールの短いふしと、やわらかいピアノの和音、うすい空気の音 */
  musicT: 1.5, beat: 0, mel: 4,
  music(dt) {
    if (!this.ac || !this.on || this.ac.state !== 'running' || this.bgm <= 0) return;
    this.musicT -= dt; if (this.musicT > 0) return;
    this.musicT = .62;
    const hz = n => 440 * Math.pow(2, (n - 69) / 12), bus = this.bgmBus;
    const CH = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 59, 62]];   // Cmaj7 Am7 Fmaj7 G
    const bar = Math.floor(this.beat / 8) % 4, i = this.beat % 8, ch = CH[bar];
    if (i === 0) {
      ch.forEach((n, k) => this.tone(.020, (k - 1.5) * .18, 'triangle', [hz(n), hz(n)], 4.6, .03, { lp: 900, delay: k * .09, bus, send: .2 }));
      this.tone(.007, -.3, 'sine', [hz(ch[1] + 12), hz(ch[1] + 12)], 5.2, 2.0, { bus }); this.tone(.006, .3, 'sine', [hz(ch[2] + 12) * 1.003, hz(ch[2] + 12)], 5.2, 2.4, { bus });
    }
    const PENTA = [72, 74, 76, 79, 81, 84, 86, 88];
    const rest = Math.floor(this.beat / 32) % 3 === 2 ? .8 : .42;    // ときどき、ふしが休む
    if (Math.random() > rest && i !== 7) {
      this.mel = clamp(this.mel + pick([-2, -1, -1, 1, 1, 2]), 0, PENTA.length - 1);
      let n = PENTA[this.mel];
      if (i % 4 === 0) n = ch[2 + (Math.random() * 2 | 0)] + 12;
      const f = hz(n), pan = rand(-.35, .35);
      this.tone(.022, pan, 'sine', [f, f], 2.6, .006, { bus, send: .6 }); this.tone(.0045, pan, 'sine', [f * 4.02, f * 4.02], .5, .004, { bus });
    }
    this.beat++;
  },
};
