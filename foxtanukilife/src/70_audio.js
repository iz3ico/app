/* ================= 音：効果音も曲も、すべてその場で合成 ================= */
const store = {
  get(k, d) { try { const v = localStorage.getItem('foxtanuki_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('foxtanuki_' + k, JSON.stringify(v)); } catch {} },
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
  recent: [], barkAt: 0,
  play(kind, v, pan, size = 1) {
    if (!this.ac || !this.on || this.ac.state !== 'running' || v < .015) return;
    const now = this.ac.currentTime;                                 // 音が重なりすぎないようにする
    this.recent = this.recent.filter(t => now - t < .3);
    if (this.recent.length >= 5) return; this.recent.push(now);
    const p = 1 / Math.sqrt(size);
    const voice = kind === 'bark' || kind === 'kon' || kind === 'kuun' || kind === 'yawn';
    if (voice) { if (now < this.barkAt) return; this.barkAt = now + rand(.9, 1.6); }   // 鳴き声は重ねない
    if (kind === 'step') { this.hiss(.042 * v, pan, 720 * p, 240 * p, .11, .012); this.hiss(.012 * v, pan, 3200, 1800, .08, .02, 'bandpass', .8); }
    if (kind === 'land') { this.tone(.13 * v, pan, 'sine', [125 * p, 62 * p], .2, .012); this.hiss(.07 * v, pan, 620, 170, .18, .012); }
    if (kind === 'thud') { this.tone(.14 * v, pan, 'sine', [105 * p, 50 * p], .28, .014); this.hiss(.07 * v, pan, 520, 130, .24, .014); }
    if (kind === 'bump') { this.tone(.075 * v, pan, 'sine', [190 * p, 90 * p], .18, .012); this.hiss(.04 * v, pan, 2400, 900, .22, .03, 'bandpass', .7); }
    if (kind === 'rustle') for (let i = 0; i < 4; i++) this.hiss(.030 * v, pan, 2600 + rand(900), 1300, .09, .02, 'bandpass', .9, i * .085);
    if (kind === 'swish') this.hiss(.020 * v, pan, 1900, 3200, .16, .07, 'bandpass', .9);
    if (kind === 'sniff') { this.hiss(.05 * v, pan, 1800 * p, 3000 * p, .09, .02, 'bandpass', 2.2); this.hiss(.042 * v, pan, 2100 * p, 3300 * p, .08, .02, 'bandpass', 2.2, .13); }
    if (kind === 'bark') {   // たぬきの、ひくい「きゅう」
      const f = rand(300, 360) * p;
      this.tone(.07 * v, pan, 'triangle', [f, f * 1.35, f * .86], .24, .03, { lp: 1200, send: .45 }); this.hiss(.02 * v, pan, 800, 500, .12, .02, 'bandpass', 1.2);
    }
    if (kind === 'kon') {    // 狐の、小さな「こん」
      const f = rand(640, 760) * p, n = Math.random() < .4 ? 2 : 1;
      for (let i = 0; i < n; i++) { this.tone(.048 * v, pan, 'sawtooth', [f * .9, f * 1.32, f * .7], .13, .008, { lp: 2100, delay: i * .19, send: .55 }); this.hiss(.022 * v, pan, 1900, 900, .06, .006, 'bandpass', 1.6, i * .19); }
    }
    if (kind === 'pon') {    // はらつづみ
      this.tone(.15 * v, pan, 'sine', [215 * p, 118 * p, 96 * p], .26, .006, { send: .35 }); this.hiss(.045 * v, pan, 900, 260, .07, .004);
    }
    if (kind === 'kuun') { const f = rand(620, 760) * p; this.tone(.036 * v, pan, 'triangle', [f, f * 1.4, f * 1.12, f * .9], .55, .07, { lp: 2000, send: .5 }); }
    if (kind === 'yawn') { const f = 480 * p; this.tone(.040 * v, pan, 'triangle', [f, f * 1.5, f * .66], 1.0, .25, { lp: 1500, send: .3 }); this.hiss(.022 * v, pan, 700, 500, .9, .3, 'bandpass', 1); }
    if (kind === 'in') this.hiss(.030 * v, pan, 420 * p, 820 * p, 1.25, .7, 'bandpass', 1.4);
    if (kind === 'out') this.hiss(.026 * v, pan, 700 * p, 260 * p, 1.4, .25, 'bandpass', 1.3);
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
