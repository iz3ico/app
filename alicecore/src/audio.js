/* 音：すべてその場で合成する。突然の大きな音は作らない */
export function makeAudio() {
  let ac = null, master, music, amb, rev, noiseBuf, on = true, vol = .8, zone = 'garden', timer = 0, bar = 0, padG = [], windF, windG;
  const N = m => 440 * Math.pow(2, (m - 69) / 12);
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 6; comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = on ? vol : 0; master.connect(comp);
    music = ac.createGain(); music.gain.value = .5; music.connect(master);
    amb = ac.createGain(); amb.gain.value = .6; amb.connect(master);
    rev = ac.createConvolver();
    const len = ac.sampleRate * 2.8, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = .42; rev.connect(rg); rg.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    // 風
    const w = ac.createBufferSource(); w.buffer = noiseBuf; w.loop = true;
    windF = ac.createBiquadFilter(); windF.type = 'lowpass'; windF.frequency.value = 320;
    windG = ac.createGain(); windG.gain.value = .05; w.connect(windF); windF.connect(windG); windG.connect(amb); w.start();
    // 低い持続音
    for (const [m, d] of [[45, -4], [52, 3], [57, 0]]) {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = N(m); o.detune.value = d; g.gain.value = .022; o.connect(g); g.connect(amb); o.start(); padG.push(o);
    }
    timer = ac.currentTime + 1;
  }
  function tone(f, t, dur, g, type = 'sine', out = music, wet = .7) {
    const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.value = f;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0004, t + dur);
    o.connect(a); a.connect(out); const s = ac.createGain(); s.gain.value = wet; a.connect(s); s.connect(rev); o.start(t); o.stop(t + dur + .05);
  }
  const bell = (m, t, g = .09, dur = 1.6, out) => { tone(N(m), t, dur, g, 'sine', out); tone(N(m) * 3.01, t, dur * .3, g * .22, 'sine', out); tone(N(m) * 2, t, dur * .55, g * .3, 'triangle', out); };
  /* 自作のオルゴール曲（3拍子・イ短調）。0は休み */
  const MEL = [[76, 0, 72], [71, 72, 69], [68, 0, 71], [76, 74, 0], [72, 0, 69], [65, 69, 72], [71, 68, 64], [69, 0, 0],
    [81, 0, 79], [76, 0, 72], [77, 76, 74], [72, 71, 0], [69, 72, 76], [75, 0, 71], [74, 72, 68], [69, 0, 0]];
  const BASS = [45, 45, 40, 40, 41, 38, 40, 45, 45, 48, 41, 43, 45, 47, 40, 45];
  const Z = { garden: [0, .95, 320, .05], approach: [-2, 1.05, 300, .05], hall: [-5, 1.2, 180, .025], throne: [-7, 1.35, 160, .02], nursery: [3, 1.3, 140, .015], tea: [5, .72, 420, .045], mirror: [12, 1.25, 700, .03], hidden: [12, 1.5, 500, .02], mush: [2, 1.1, 260, .06], cat: [-3, 1.15, 500, .075], woods: [0, 1.2, 380, .07], secret: [0, 1, 320, .04] };
  return {
    init,
    get on() { return on; },
    setOn(v) { on = v; if (master) master.gain.setTargetAtTime(on ? vol : 0, ac.currentTime, .1); },
    setVol(v) { vol = v; if (master && on) master.gain.setTargetAtTime(vol, ac.currentTime, .1); },
    zone(z) { if (!ac || z === zone) return; zone = z; const p = Z[z] || Z.garden; windF.frequency.setTargetAtTime(p[2], ac.currentTime, 1.5); windG.gain.setTargetAtTime(p[3], ac.currentTime, 1.5); },
    update() {
      if (!ac || ac.state !== 'running') return;
      const [tr, beat] = Z[zone] || Z.garden, b = .46 * beat;
      while (timer < ac.currentTime + .4) {
        const i = bar % 32;
        if (i < 16) { // 曲と静けさを交互に
          MEL[i].forEach((m, k) => m && bell(m + tr, timer + k * b + Math.random() * .012 * beat, .055));
          tone(N(BASS[i] + tr), timer, b * 3, .05, 'triangle');
          for (const k of [1, 2]) tone(N(BASS[i] + tr + 12 + (k === 1 ? 3 : 7)), timer + k * b, b, .016, 'sine');
        }
        timer += b * 3; bar++;
      }
    },
    step(surface) {
      if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = .8 + Math.random() * .4;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = surface === 'stone' ? 1500 : 650; f.Q.value = surface === 'stone' ? 2 : .9;
      const g = ac.createGain(); g.gain.setValueAtTime(surface === 'stone' ? .11 : .09, t); g.gain.exponentialRampToValueAtTime(.001, t + .11);
      s.connect(f); f.connect(g); g.connect(amb); if (surface === 'stone') g.connect(rev); s.start(t, Math.random(), .15);
    },
    clink(pan = 0) { if (!ac) return; const t = ac.currentTime, out = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (out.pan) out.pan.value = pan; out.connect(amb); const f = 1900 + Math.random() * 900; for (const [k, g] of [[1, .035], [2.76, .018], [4.1, .008]]) tone(f * k, t, .5, g, 'sine', out, .9); tone(f * 1.13, t + .11, .35, .02, 'sine', out, .9); },
    giggle(pan = 0) {
      if (!ac) return; const t = ac.currentTime, out = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (out.pan) out.pan.value = pan; const g0 = ac.createGain(); g0.gain.value = .5; out.connect(g0); g0.connect(rev);
      for (let i = 0; i < 4; i++) { const o = ac.createOscillator(), a = ac.createGain(), s = t + i * .15; o.type = 'triangle'; o.frequency.setValueAtTime(720 - i * 35, s); o.frequency.exponentialRampToValueAtTime(560 - i * 30, s + .1); a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(.06, s + .02); a.gain.exponentialRampToValueAtTime(.001, s + .12); o.connect(a); a.connect(out); o.start(s); o.stop(s + .14); }
    },
    tick(rev_) { if (!ac) return; tone(rev_ ? 2100 : 1600, ac.currentTime, .05, .018, 'square', amb, .5); },
    blip() { if (ac) tone(N(84), ac.currentTime, .12, .03, 'sine', master, .3); },
    pickup() { if (!ac) return; [81, 85, 88, 93].forEach((m, i) => bell(m, ac.currentTime + i * .09, .07, 1.4, master)); },
    musicbox() { if (!ac) return; let t = ac.currentTime + .1; for (let i = 8; i < 16; i++) { MEL[i].forEach((m, k) => m && bell(m + 12, t + k * .42, .08, 1.8, master)); t += 1.26; } timer = t + 1; },
    ending() { if (!ac) return; let t = ac.currentTime + .3; for (const c of [[57, 64, 69, 72], [53, 60, 69, 76], [55, 62, 71, 74], [57, 64, 69, 81]]) { c.forEach((m, k) => bell(m, t + k * .22, .07, 3.2, master)); t += 2.2; } timer = t + 4; },
    chime(n) { if (!ac) return; for (let i = 0; i < n; i++) bell(57, ac.currentTime + i * 1.1, .12, 2.4, master); },
  };
}
