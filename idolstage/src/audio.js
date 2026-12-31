// 会場の音。ぜんぶ合成: ざわめき・歓声・拍手・ペンライトの風。音が使えなくても作品は動く。
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.L = {}; }
  async start(bpm, beat) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';          // iPhoneの消音スイッチ対策
      const C = window.AudioContext || window.webkitAudioContext; if (!C || this.ctx) return;
      const c = this.ctx = new C(); c.resume?.(); this.bpm = bpm; this.beat = beat;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5; comp.connect(c.destination);
      this.master = c.createGain(); this.master.gain.value = this.on ? 1.5 : 0; this.master.connect(comp);
      const rv = c.createConvolver(); rv.buffer = this.hall(c); this.wet = c.createGain(); this.wet.gain.value = .55; this.bus = c.createGain(); this.bus.connect(this.master); this.bus.connect(rv); rv.connect(this.wet); this.wet.connect(this.master);
      document.addEventListener('visibilitychange', () => { document.hidden ? c.suspend() : c.resume(); });
      const [a, b, d] = await Promise.all([this.crowd(c, 70, 11, .8, 0), this.crowd(c, 90, 9, 1, 1), this.claps(c, bpm)]);
      const mk = (n, buf, lp) => { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = buf; s.loop = true; g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = lp; s.connect(f); f.connect(g); g.connect(this.bus); this.L[n] = { s, g, f }; return s; };
      mk('murmur', a, 1500).start(); mk('cheer', b, 5200).start(); const k = mk('clap', d, 6500), spb = 60 / bpm; k.start(0, ((beat() % 4) + 4) % 4 * spb);
      const nz = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), q = nz.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; mk('air', nz, 900).start(); mk('rumble', nz, 95).start();
      this.ready = true; this.voices(c).then(v => { this.V = v; }).catch(() => {});
    } catch (e) { this.ready = false; }
  }
  hall(c) { const n = c.sampleRate * 3.2 | 0, b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * (.5 - .42 * t); d[i] = lp * (1 - t) ** 3.2 * (i < c.sampleRate * .02 ? .2 : 1); } } return b; }
  async crowd(c, n, sec, k, cheer) { // 声の山: 声帯の波+口の形の共鳴を、人数ぶん重ねる
    const sr = c.sampleRate, X = 1.5, O = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, (sec + X) * sr | 0, sr), out = O.createGain(); out.gain.value = .055 * k; out.connect(O.destination);
    const R = Math.random, V = cheer ? [[820, 1250, 2900], [560, 920, 2700], [720, 1700, 2900]] : [[520, 1000, 2400], [420, 850, 2300], [650, 1250, 2500]];
    for (let i = 0; i < n; i++) { const o = O.createOscillator(), g = O.createGain(), p = O.createStereoPanner ? O.createStereoPanner() : O.createGain(), fem = R() < .72, f0 = (fem ? 235 : 125) * (cheer ? 1.35 : .95) * (.82 + R() * .42); o.type = 'sawtooth'; o.frequency.value = f0; if (p.pan) p.pan.value = R() * 1.8 - .9;
      const v = V[R() * 3 | 0]; for (let j = 0; j < 3; j++) { const b = O.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = v[j] * (fem ? 1.12 : .95) * (.93 + R() * .14); b.Q.value = 6 + R() * 4; const a = O.createGain(); a.gain.value = [1, .6, .25][j]; o.connect(b); b.connect(a); a.connect(g); }
      g.gain.value = 0; let t = R() * -1.5; while (t < sec + X) { const l = cheer ? 1.1 + R() * 2.4 : .10 + R() * .28, a = .25 + R() * .75, s = Math.max(0, t), e = Math.max(s + .05, t + l); g.gain.setTargetAtTime(a, s, cheer ? .16 : .03); g.gain.setTargetAtTime(0, s + (e - s) * .6, cheer ? .3 : .05);
        o.frequency.setTargetAtTime(f0 * (.9 + R() * .35), s, .12); o.frequency.setTargetAtTime(f0 * (.75 + R() * .2), s + (e - s) * .55, .35); t += l + (cheer ? R() * 1.2 : R() * (R() < .25 ? 1.4 : .16)); }
      g.connect(p); p.connect(out); o.start(); }
    // 息と遠い歓声のざらつき
    const nb = O.createBuffer(2, (sec + X) * sr | 0, sr); for (let ch = 0; ch < 2; ch++) { const d = nb.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const ns = O.createBufferSource(), nf = O.createBiquadFilter(), ng = O.createGain(); ns.buffer = nb; nf.type = 'bandpass'; nf.frequency.value = cheer ? 1500 : 700; nf.Q.value = .6; ng.gain.value = cheer ? 3.2 : .9; ns.connect(nf); nf.connect(ng); ng.connect(out); ns.start();
    const r = await new Promise((res, rej) => { O.oncomplete = e => res(e.renderedBuffer); const pr = O.startRendering(); pr?.then?.(res, rej); }), N = sec * sr | 0, M = X * sr | 0, b = c.createBuffer(2, N, sr);
    for (let ch = 0; ch < 2; ch++) { const s = r.getChannelData(ch), d = b.getChannelData(ch); for (let i = 0; i < N; i++) d[i] = s[i]; for (let i = 0; i < M; i++) { const w = i / M; d[i] = s[i] * Math.sqrt(w) + s[N + i] * Math.sqrt(1 - w); } } return b; }
  // ひとりずつの叫び声「キャー」「ワー」を12通り作る。のどの波+口の形の共鳴+息
  async voices(c) { const R = Math.random, out = [], sr = c.sampleRate; for (let i = 0; i < 12; i++) { const fem = i < 9, len = 1.0 + R() * .9, O = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, (len + .25) * sr | 0, sr), g = O.createGain(), f = fem ? 470 + R() * 260 : 250 + R() * 90, pk = f * (1.35 + R() * .35); g.connect(O.destination);
      const A = g.gain; A.setValueAtTime(0, 0); A.linearRampToValueAtTime(.5, .05 + R() * .05); A.linearRampToValueAtTime(.42, len * .6); A.exponentialRampToValueAtTime(.002, len + .2);
      const F = fem ? [[960, 1, 5], [1650, .8, 7], [3300, .55, 8], [4400, .25, 8]] : [[720, 1, 5], [1180, .7, 7], [2700, .35, 8]], bus = O.createGain(); for (const [q, a, Q] of F) { const b = O.createBiquadFilter(), k = O.createGain(); b.type = 'bandpass'; b.Q.value = Q; b.frequency.setValueAtTime(q * (i % 3 === 0 ? .62 : .9), 0); b.frequency.linearRampToValueAtTime(q * (.95 + R() * .12), .16); k.gain.value = a; bus.connect(b); b.connect(k); k.connect(g); }
      const lfo = O.createOscillator(), lg = O.createGain(); lfo.frequency.value = 5.5 + R() * 2; lg.gain.value = f * .022; lfo.connect(lg); lfo.start();
      for (const d of [-1, 1]) { const o = O.createOscillator(); o.type = 'sawtooth'; o.detune.value = d * 7; o.frequency.setValueAtTime(f * .8, 0); o.frequency.exponentialRampToValueAtTime(pk, .14 + R() * .1); o.frequency.linearRampToValueAtTime(pk * .94, len * .6); o.frequency.exponentialRampToValueAtTime(f * .72, len + .2); lg.connect(o.frequency); o.connect(bus); o.start(); }
      const nb = O.createBuffer(1, O.length, sr), d = nb.getChannelData(0); for (let j = 0; j < d.length; j++) d[j] = (R() * 2 - 1) * (.22 + (i % 3 !== 0 && j < sr * .07 ? .5 : 0)); const ns = O.createBufferSource(); ns.buffer = nb; ns.connect(bus); ns.start();
      out.push(await new Promise((res, rej) => { O.oncomplete = e => res(e.renderedBuffer); O.startRendering()?.then?.(res, rej); })); } return out; }
  // pan: -1左〜1右 / d: 距離m / f: 席(声の種類を人ごとに決める)
  scream(pan, d, f, k = 1) { if (!this.V || !this.on || (this.poly || 0) >= (k > 1 ? 15 : 9)) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); s.buffer = this.V[(f[4] * 11.99) | 0]; s.playbackRate.value = .9 + f[5] * .22 + Math.random() * .05; g.gain.value = k * .62 / (1 + d * (k > 1 ? .22 : .55)); if (p.pan) p.pan.value = Math.max(-.9, Math.min(.9, pan * .85)); s.connect(g); g.connect(p); p.connect(this.bus); this.poly = (this.poly || 0) + 1; this.count = (this.count || 0) + 1; s.onended = () => { this.poly--; g.disconnect(); p.disconnect(); }; s.start(); }
  // その方向からわっと上がる歓声(大勢の声の山から切り出す)
  swell(pan, delay, v, len) { if (!this.ready || !this.on) return; const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); s.buffer = this.L.cheer.s.buffer; s.playbackRate.value = 1.10; f.type = 'highpass'; f.frequency.value = 420; if (p.pan) p.pan.value = Math.max(-.8, Math.min(.8, pan)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .28); g.gain.setTargetAtTime(0, t + len * .45, len * .22); s.connect(f); f.connect(g); g.connect(p); p.connect(this.bus); s.onended = () => { g.disconnect(); p.disconnect(); }; s.start(t, Math.random() * 5); s.stop(t + len * 1.6); }
  async claps(c, bpm) { const sr = c.sampleRate, spb = 60 / bpm, N = Math.round(spb * 4 * sr), b = c.createBuffer(2, N, sr), D = [b.getChannelData(0), b.getChannelData(1)], g = () => (Math.random() + Math.random() + Math.random() - 1.5) * .06;
    for (let k = 0; k < 4; k++) for (let i = 0; i < 170; i++) { const t = (k + g() + .012) * spb, st = Math.round(t * sr), f = 900 + Math.random() * 1700, a = (.2 + Math.random() * .8) * .05, pan = Math.random(), len = sr * .035 | 0; let y1 = 0, y2 = 0; const r = .93, w = 2 * r * Math.cos(6.283 * f / sr);
      for (let j = 0; j < len; j++) { const y = (Math.random() * 2 - 1) * Math.exp(-j / sr * 170) + w * y1 - r * r * y2; y2 = y1; y1 = y; const q = ((st + j) % N + N) % N; D[0][q] += y * a * (1 - pan); D[1][q] += y * a * pan; } if (i % 60 === 59) await 0; } return b; }
  // 照明の状態に合わせて混ぜる。s: 0〜1 点灯 / m: 動き / t: 経過
  mix(show, U) { if (!this.ready) return; const t = this.ctx.currentTime, set = (n, v, k = .5) => this.L[n].g.gain.setTargetAtTime(v, t, k), T = show.t, m = U.uMotion.value, sh = U.uShow.value, roar = Math.exp(-(((T - 12.6) / 2.2) ** 2)) + .55 * Math.exp(-(((T - 5) / 3) ** 2)), sw = show.pt > 0 && T > 20 ? Math.exp(-(((show.pt - 2.2) / 2) ** 2)) * .5 : 0, wv = U.uWave.value > -3 ? .5 : 0, slow = .5 + .5 * Math.sin(T * .21) * Math.sin(T * .083 + 1);
    set('murmur', .55 + .25 * sh); set('cheer', T < 1 ? .02 : .07 + .85 * roar + .16 * m * (.5 + slow) + sw * .7 + wv * .5 + .42 * (this.heat || 0), .45); this.L.cheer.f.frequency.setTargetAtTime(2400 + 3600 * Math.min(1, roar + sw + .3 * m), t, .5);
    set('clap', m * (.16 + .50 * Math.max(0, Math.sin(T * .131)) ** 2)); set('air', .012 * sh + .05 * m * Math.abs(Math.sin(U.uBeat.value * Math.PI)), .09); set('rumble', .22 + .2 * sh); }
  toggle() { this.on = !this.on; if (this.master) this.master.gain.setTargetAtTime(this.on ? 1.5 : 0, this.ctx.currentTime, .15); return this.on; }
}
