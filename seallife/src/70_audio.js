/* ================= 音：ごく小さく、すべてその場で合成 ================= */
const Snd = {
  on: (() => { try { return localStorage.getItem('seallife_sound') !== 'off'; } catch { return true; } })(),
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
    this.on = !this.on; try { localStorage.setItem('seallife_sound', this.on ? 'on' : 'off'); } catch {}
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
  play(kind, v, pan, size = 1) {
    if (!this.ac || !this.on || v < .015) return;
    const p = 1 / Math.sqrt(size);
    if (kind === 'slide') this.hiss(.075 * v, pan, 900 * p, 320 * p, .42, .1, 'bandpass', .8);
    if (kind === 'thud') { this.tone(.2 * v, pan, 'sine', [105 * p, 48 * p], .24, .012); this.hiss(.09 * v, pan, 520, 130, .2, .012); }
    if (kind === 'bump') { this.tone(.17 * v, pan, 'sine', [170 * p, 70 * p], .22, .01); this.hiss(.07 * v, pan, 800, 200, .14, .006); }
    if (kind === 'slap') { this.hiss(.16 * v, pan, 1900 * p, 500, .09, .004); this.tone(.08 * v, pan, 'sine', [220 * p, 100 * p], .1, .004); }
    if (kind === 'yawn') { this.tone(.17 * v, pan, 'sawtooth', [240 * p, 390 * p, 330 * p, 165 * p], 1.7, .5, [520, 950]); this.hiss(.045 * v, pan, 700, 1500, 1.7, .6, 'bandpass', 1.4); }
    if (kind === 'sneeze') { this.hiss(.26 * v, pan, 4200, 700, .2, .006, 'bandpass', .9); this.tone(.1 * v, pan, 'triangle', [520 * p, 210 * p], .16, .006); }
    if (kind === 'pop') this.tone(.1 * v, pan, 'sine', [380, 1150], .07, .004);
    if (kind === 'in') this.hiss(.05 * v, pan, 380 * p, 780 * p, 1.25, .7, 'bandpass', 1.2);
    if (kind === 'out') this.hiss(.042 * v, pan, 640 * p, 230 * p, 1.4, .25, 'bandpass', 1.1);
  },
};
