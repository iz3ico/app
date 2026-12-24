/* ================= 音：効果音も曲も、すべてその場で合成 ================= */
const store = {
  get(k, d) { try { const v = localStorage.getItem('chicklife_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('chicklife_' + k, JSON.stringify(v)); } catch {} },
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
  recent: [], cryAt: 0,
  /* ひとこえ「ぴよ」：高い音が、すっと上がって少し下がる */
  peep(v, pan, f, dur, delay = 0) {
    this.tone(.050 * v, pan, 'sine', [f * .82, f * 1.22, f * 1.10, f * .86], dur, .012, { delay, send: .35 });
    this.tone(.010 * v, pan, 'triangle', [f * 1.64, f * 2.44, f * 2.2, f * 1.72], dur * .8, .012, { delay });
  },
  play(kind, v, pan, size = 1) {
    if (!this.ac || !this.on || this.ac.state !== 'running' || v < .015) return;
    const now = this.ac.currentTime;                                 // 音が重なりすぎないようにする
    this.recent = this.recent.filter(t => now - t < .3);
    if (this.recent.length >= 5) return; this.recent.push(now);
    const p = 1 / Math.sqrt(size);
    const voice = kind === 'piyo' || kind === 'pii' || kind === 'yawn';
    if (voice) { if (now < this.cryAt) return; this.cryAt = now + rand(.18, .4); }
    if (kind === 'step') { this.hiss(.022 * v, pan, 1500 * p, 600 * p, .06, .006); }
    if (kind === 'land') { this.tone(.09 * v, pan, 'sine', [165 * p, 90 * p], .15, .01); this.hiss(.05 * v, pan, 900, 260, .14, .01); }
    if (kind === 'thud') { this.tone(.10 * v, pan, 'sine', [135 * p, 66 * p], .22, .012); this.hiss(.055 * v, pan, 700, 180, .2, .012); }
    if (kind === 'bump') { this.tone(.055 * v, pan, 'sine', [230 * p, 120 * p], .14, .01); this.hiss(.03 * v, pan, 2400, 900, .18, .025, 'bandpass', .7); }
    if (kind === 'rustle') for (let i = 0; i < 4; i++) this.hiss(.028 * v, pan, 3000 + rand(900), 1500, .08, .018, 'bandpass', .9, i * .075);
    if (kind === 'pata') for (let i = 0; i < 5; i++) this.hiss(.030 * v, pan, 1500 + rand(500), 700, .07, .016, 'bandpass', .8, i * .09);
    if (kind === 'tsun') { this.tone(.030 * v, pan, 'sine', [rand(1100, 1400) * p, 700 * p], .045, .003); this.hiss(.018 * v, pan, 3800, 2400, .03, .003, 'bandpass', 2); }
    if (kind === 'piyo') { const f = rand(2500, 3000) * p, n = Math.random() < .4 ? 2 : 1; for (let i = 0; i < n; i++) this.peep(v, pan, f * (1 + i * .06), rand(.11, .15), i * .17); }
    if (kind === 'pii') { const f = rand(2700, 3200) * p; this.tone(.040 * v, pan, 'sine', [f, f * 1.16, f * 1.20, f * .94], .34, .03, { send: .45 }); }
    if (kind === 'yawn') { const f = 1500 * p; this.tone(.026 * v, pan, 'sine', [f, f * 1.35, f * .7], .8, .2, { send: .3 }); }
    if (kind === 'in') this.hiss(.022 * v, pan, 700 * p, 1200 * p, 1.0, .55, 'bandpass', 1.4);
    if (kind === 'out') { this.hiss(.018 * v, pan, 1100 * p, 500 * p, 1.1, .2, 'bandpass', 1.3); if (Math.random() < .12) this.tone(.010 * v, pan, 'sine', [1900 * p, 1500 * p], .3, .1); }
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
