/* ================= 音：水の気配と泡は合成、せせらぎだけ共有素材（こもらせて使う） ================= */
const store = {
  get(k, d) { try { const v = localStorage.getItem('puffer_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('puffer_' + k, JSON.stringify(v)); } catch {} },
};
const Snd = {
  on: store.get('sound', true), bgm: store.get('bgm', .7), se: store.get('se', .7), ac: null,
  start() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const a = this.ac = new AC();
    this.master = a.createGain(); this.master.gain.value = this.on ? .9 : 0; this.master.connect(a.destination);
    this.seBus = a.createGain(); this.seBus.gain.value = this.se; this.seBus.connect(this.master);
    this.bgmBus = a.createGain(); this.bgmBus.gain.value = this.bgm; this.bgmBus.connect(this.master);
    const d = a.createDelay(1.2), fb = a.createGain(), lp = a.createBiquadFilter(), wet = a.createGain();
    d.delayTime.value = .47; fb.gain.value = .42; lp.type = 'lowpass'; lp.frequency.value = 1900; wet.gain.value = .45;
    this.echo = a.createGain(); this.echo.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(this.master);
    const len = a.sampleRate * 3, buf = a.createBuffer(1, len, a.sampleRate), x = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < len; i++) { b = b * .93 + (Math.random() * 2 - 1) * .07; x[i] = b * 4; }
    /* 水の低いうなりと、かすかな流れ */
    const loop = (type, f, q, vol, rate, depth) => {
      const s = a.createBufferSource(); s.buffer = buf; s.loop = true;
      const flt = a.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
      const g = a.createGain(); g.gain.value = vol;
      const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = rate; lg.gain.value = vol * depth; l.connect(lg); lg.connect(g.gain); l.start();
      s.connect(flt); flt.connect(g); g.connect(this.seBus); s.start(0, Math.random() * 2);
    };
    loop('lowpass', 170, .7, .16, .07, .35); loop('bandpass', 620, 1.1, .022, .19, .7);
    fetch('a/amb_stream.mp3').then(r => r.arrayBuffer()).then(x => a.decodeAudioData(x)).then(st => {
      const s = a.createBufferSource(); s.buffer = st; s.loop = true;
      const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      const g = a.createGain(); g.gain.value = .16; s.connect(f); f.connect(g); g.connect(this.seBus); s.start();
    }).catch(() => {});
  },
  apply() {
    store.set('sound', this.on); store.set('bgm', this.bgm); store.set('se', this.se);
    if (!this.ac) return; const t = this.ac.currentTime;
    this.master.gain.setTargetAtTime(this.on ? .9 : 0, t, .1); this.seBus.gain.setTargetAtTime(this.se, t, .1); this.bgmBus.gain.setTargetAtTime(this.bgm, t, .2);
  },
  toggle() { this.on = !this.on; this.start(); this.apply(); },
  get live() { return this.ac && this.on && this.ac.state === 'running'; },
  tone(vol, pan, type, f0, f1, dur, atk, { delay = 0, bus = this.seBus, send = 0 } = {}) {
    const a = this.ac, t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); let end = g;
    if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = clamp(pan, -.85, .85); g.connect(p); end = p; }
    end.connect(bus); if (send) { const s = a.createGain(); s.gain.value = send; end.connect(s); s.connect(this.echo); }
    o.start(t); o.stop(t + dur + .05);
  },
  bubble(v, pan, size = 1) {
    if (!this.live) return;
    const f = rand(420, 900) / size;
    this.tone(.028 * v, pan, 'sine', f, f * rand(1.7, 2.6), rand(.05, .11), .008, { send: .25 });
  },
  /* タップ：小さくやわらかい「ぽ」 */
  tap(pan) {
    if (!this.live) return;
    this.tone(.075, pan, 'sine', 620, 930, .12, .006, { send: .3 });
    this.tone(.03, pan, 'sine', 1240, 1480, .09, .004, { delay: .03, send: .3 });
  },
  /* ふくらむ：やわらかく弾む「ぷくーっ」。大きい子ほど低い */
  puff(v, pan, size = 1) {
    if (!this.live) return;
    const f = 190 / Math.sqrt(size);
    this.tone(.085 * v, pan, 'sine', f, f * 2.35, .62, .09, { delay: .17, send: .2 });
    this.tone(.03 * v, pan, 'triangle', f * 1.5, f * 3.1, .5, .12, { delay: .2 });
    this.tone(.05 * v, pan, 'sine', f * 2.4, f * 1.9, .28, .02, { delay: .76, send: .35 });
    for (let i = 0; i < 5; i++) this.tone(.012 * v, pan + rand(-.2, .2), 'sine', rand(700, 1200), rand(1700, 2600), .07, .006, { delay: .3 + i * rand(.08, .12), send: .3 });
  },
  /* もどる：空気がぬけるような、ゆっくり下がる音と、最後の「ぽよん」 */
  deflate(v, pan, size = 1) {
    if (!this.live) return;
    const f = 400 / Math.sqrt(size);
    this.tone(.04 * v, pan, 'sine', f, f * .45, 2.7, .25, { send: .25 });
    this.tone(.045 * v, pan, 'sine', f * .5, f * .8, .22, .015, { delay: 2.95, send: .3 });
    for (let i = 0; i < 7; i++) this.tone(.011 * v, pan + rand(-.2, .2), 'sine', rand(500, 900), rand(1100, 1900), .08, .006, { delay: .2 + i * .34 + rand(.12), send: .3 });
  },
  bubT: 1, musicT: 2, beat: 0, mel: 4,
  update(dt) {
    if (!this.live) return;
    this.bubT -= dt;
    if (this.bubT < 0) { this.bubT = rand(.5, 2.8); const n = rand() < .2 ? 4 : 1, pan = rand(-.6, .6); for (let i = 0; i < n; i++) setTimeout(() => this.bubble(rand(.3, .9), pan), i * rand(70, 130)); }
    if (this.bgm <= 0) return;
    this.musicT -= dt; if (this.musicT > 0) return;
    this.musicT = .84;
    const hz = n => 440 * Math.pow(2, (n - 69) / 12), bus = this.bgmBus;
    const CH = [[50, 57, 61, 66], [47, 54, 57, 62], [43, 50, 54, 59], [45, 52, 57, 61]];   // Dmaj7 Bm7 Gmaj7 A
    const bar = Math.floor(this.beat / 8) % 4, i = this.beat % 8, ch = CH[bar];
    if (i === 0) {   // うすいパッド
      ch.forEach((n, k) => { const f = hz(n + 12); this.tone(.0085, (k - 1.5) * .25, 'sine', f, f * 1.002, 7.6, 2.6, { bus }); this.tone(.0045, (1.5 - k) * .25, 'triangle', f * 1.004, f, 7.6, 3.0, { bus }); });
      this.tone(.030, 0, 'sine', hz(ch[0] - 12), hz(ch[0] - 12), 5.5, .4, { bus });
    }
    /* ゆっくりしたピアノ */
    if (i === 0 || i === 3 || i === 5 || (i === 6 && rand() < .5) || (i === 2 && rand() < .35)) {
      const scale = [62, 64, 66, 69, 71, 74, 76, 78, 81];
      this.mel = clamp(this.mel + Math.round(rand(-2.4, 2.4)), 0, scale.length - 1);
      const f = hz(scale[this.mel]), pan = rand(-.3, .3);
      this.tone(.030, pan, 'sine', f, f, 3.2, .012, { bus, send: .5 });
      this.tone(.010, pan, 'triangle', f * 2.001, f * 2, 1.4, .008, { bus, send: .4 });
    }
    this.beat++;
  },
};
