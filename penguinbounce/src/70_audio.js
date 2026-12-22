/* ================= 音（すべて WebAudio で合成） ================= */
const Sound = (() => {
  let ac = null, master, sfx, amb, noiseBuf, slideG, slideF, on = store.get('sound', true), creakT = 3;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = on ? .9 : 0; master.connect(comp);
    sfx = ac.createGain(); sfx.connect(master); amb = ac.createGain(); amb.gain.value = .8; amb.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    /* 風 */
    const loop = (type, f, q, vol, lfoRate, lfoAmt, fAmt) => {
      const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const bf = ac.createBiquadFilter(); bf.type = type; bf.frequency.value = f; bf.Q.value = q;
      const g = ac.createGain(); g.gain.value = vol; s.connect(bf).connect(g).connect(amb); s.start(0, Math.random());
      const l = ac.createOscillator(); l.frequency.value = lfoRate; const lg = ac.createGain(); lg.gain.value = lfoAmt; l.connect(lg).connect(g.gain); l.start();
      if (fAmt) { const fg = ac.createGain(); fg.gain.value = fAmt; l.connect(fg).connect(bf.frequency); }
    };
    loop('lowpass', 420, .6, .07, .11, .04, 180);
    loop('bandpass', 760, 2.5, .016, .07, .012, 240);
    loop('highpass', 6500, .5, .004, .23, .002);        // さらさら降る雪
    /* すべる音 */
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    slideF = ac.createBiquadFilter(); slideF.type = 'bandpass'; slideF.frequency.value = 2400; slideF.Q.value = .9;
    slideG = ac.createGain(); slideG.gain.value = 0; s.connect(slideF).connect(slideG).connect(sfx); s.start();
  }
  function tone(f, dur, { type = 'sine', vol = .2, to = null, delay = 0, attack = .006, vib = 0, vibF = 14, bus = null } = {}) {
    if (!ac || !on) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = vibF; lg.gain.setValueAtTime(vib, t); lg.gain.exponentialRampToValueAtTime(.5, t + dur); l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(bus || sfx); o.start(t); o.stop(t + dur + .02);
  }
  function noise(dur, { vol = .2, f = 800, q = 1, type = 'lowpass', to = null, delay = 0, bus = null } = {}) {
    if (!ac || !on) return;
    const t = ac.currentTime + delay, s = ac.createBufferSource(), bf = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; bf.type = type; bf.frequency.setValueAtTime(f, t); if (to) bf.frequency.exponentialRampToValueAtTime(to, t + dur); bf.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(bf).connect(g).connect(bus || sfx); s.start(t, Math.random()); s.stop(t + dur + .02);
  }
  let stepAlt = 0;
  return {
    init,
    get on() { return on; },
    set(v) { on = v; store.set('sound', v); if (master) master.gain.value = v ? .9 : 0; },
    step(snow) { stepAlt ^= 1; tone(stepAlt ? 250 : 215, .1, { to: 105, vol: .17 }); if (snow) noise(.09, { vol: .12, f: 2200, q: .7, type: 'bandpass', delay: .012 }); else tone(900, .05, { vol: .025, type: 'triangle' }); },   // ぽてぽて
    jump() { tone(230, .24, { to: 560, vol: .2, vib: 22, vibF: 18 }); tone(460, .16, { to: 900, vol: .05, type: 'triangle' }); },   // ぽよん
    land(k) { tone(230, .2, { to: 72, vol: .32 * k + .05, type: 'triangle' }); noise(.17, { vol: .22 * k, f: 1100, to: 200 }); tone(120, .16, { to: 190, vol: .1 * k, delay: .08 }); },   // むにゅっ
    bofu() { noise(.42, { vol: .55, f: 620, to: 90 }); tone(130, .3, { to: 46, vol: .35 }); },   // ぼふっ
    thud(v) { noise(.3, { vol: v * .6, f: 500, to: 100 }); },
    boing(k = 1) { tone(140, .75 * k, { to: 430, vol: .3, vib: 90, vibF: 13 }); tone(280, .55 * k, { to: 760, vol: .09, type: 'triangle', vib: 120, vibF: 13 }); },   // ぼよよん
    slideStart() { noise(.5, { vol: .16, f: 900, to: 4200, type: 'bandpass' }); },
    slide(speed) { if (!slideG) return; slideG.gain.setTargetAtTime(on && speed > 0 ? Math.min(.2, speed * .016) : 0, ac.currentTime, .08); if (speed > 0) slideF.frequency.setTargetAtTime(1500 + speed * 130, ac.currentTime, .1); },   // しゅーーっ
    flap() { for (let i = 0; i < 4; i++) noise(.07, { vol: .14, f: 900, type: 'bandpass', delay: i * .085 }); },
    pop() { tone(420, .14, { to: 980, vol: .22 }); },
    fallDown() { tone(700, .28, { to: 180, vol: .16, vib: 30 }); },
    checkpoint() { [[784, 0], [1047, .1], [1319, .2]].forEach(([f, d]) => { tone(f, .5, { vol: .14, delay: d, type: 'triangle' }); tone(f * 2, .3, { vol: .03, delay: d }); }); },
    fanfare() {
      const brass = (f, d, len, v = .11) => { tone(f, len, { type: 'sawtooth', vol: v * .35, delay: d, attack: .02 }); tone(f, len, { type: 'square', vol: v * .4, delay: d, attack: .02 }); tone(f * 2, len, { type: 'triangle', vol: v * .5, delay: d }); };
      [[523, 0, .16], [523, .16, .16], [523, .32, .16], [659, .48, .34], [587, .84, .18], [659, 1.02, .18], [784, 1.22, .9]].forEach(([f, d, l]) => brass(f, d, l));
      [523, 659, 1047].forEach(f => tone(f, 1.3, { type: 'triangle', vol: .09, delay: 1.22 }));
      for (let i = 0; i < 8; i++) tone(1568 + (i % 4) * 262, .25, { vol: .05, delay: 1.3 + i * .09 });
    },
    ui() { tone(660, .09, { to: 880, vol: .13 }); },
    tick(dt) {   // ときどき氷がきしむ
      if (!ac || !on) return;
      creakT -= dt; if (creakT > 0) return;
      creakT = 3.5 + Math.random() * 7;
      const f = 1400 + Math.random() * 1500;
      for (let i = 0; i < 2 + (Math.random() * 4 | 0); i++) noise(.035, { vol: .05 + Math.random() * .04, f: f * (1 - i * .07), q: 18, type: 'bandpass', delay: i * (.03 + Math.random() * .05), bus: amb });
      if (Math.random() < .35) tone(f * .4, .5, { to: f * .3, vol: .012, bus: amb, vib: 40, vibF: 31 });
    }
  };
})();
