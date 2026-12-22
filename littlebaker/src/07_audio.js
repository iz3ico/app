// ================= sound: everything synthesized =================
const AUD = (() => {
  let ac = null, master, bgmG, seG, noiseB, started = false, bgmOn = false, ovenHum = null;
  function unlock() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      master = ac.createGain(); master.gain.value = SET.snd ? 1 : 0; master.connect(ac.destination);
      bgmG = ac.createGain(); bgmG.gain.value = SET.bgm / 100 * 0.5; bgmG.connect(master);
      seG = ac.createGain(); seG.gain.value = SET.se / 100; seG.connect(master);
      const len = ac.sampleRate * 2; noiseB = ac.createBuffer(1, len, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      room();
    }
    if (ac.state === 'suspended') ac.resume();
    if (!bgmOn) { bgmOn = true; startBgm(); }
  }
  function noise(dur, f0, f1, q, g, type = 'bandpass', t0 = 0, dest) {
    if (!ac) return; const t = ac.currentTime + t0, s = ac.createBufferSource(); s.buffer = noiseB; s.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); fl.Q.value = q;
    const gg = ac.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(g, t + Math.min(0.03, dur * 0.3)); gg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(gg); gg.connect(dest || seG); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function tone(f, dur, g, type = 'sine', t0 = 0, dest, att = 0.005) {
    if (!ac) return; const t = ac.currentTime + t0, o = ac.createOscillator(), gg = ac.createGain(); o.type = type; o.frequency.value = f;
    gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(g, t + att); gg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gg); gg.connect(dest || seG); o.start(t); o.stop(t + dur + 0.05);
  }
  function room() { // faint warm room tone + distant birds now and then
    const s = ac.createBufferSource(); s.buffer = noiseB; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; const g = ac.createGain(); g.gain.value = 0.018; s.connect(f); f.connect(g); g.connect(seG); s.start();
    setInterval(() => { if (!ac || Math.random() < 0.6) return; const b = 2400 + Math.random() * 1600; for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) { const t = i * 0.11; tone(b * (1 + 0.1 * Math.sin(i)), 0.08, 0.012, 'sine', t); tone(b * 1.25, 0.05, 0.006, 'sine', t + 0.04); } }, 7000);
  }
  // gentle procedural waltz: plucked arpeggios over soft pads in F major
  function startBgm() {
    const chords = [[53, 57, 60, 64], [50, 57, 60, 65], [46, 53, 58, 62], [48, 55, 60, 64], [53, 57, 60, 65], [45, 52, 57, 60], [46, 50, 53, 58], [48, 52, 55, 58]];
    const mel = [72, 69, 67, 69, 65, 67, 69, 72, 74, 72, 70, 69, 67, 65, 64, 65, 72, 74, 76, 74, 72, 69, 67, 65, 62, 65, 69, 67, 64, 65, 67, 65];
    const mf = m => 440 * Math.pow(2, (m - 69) / 12);
    const beat = 0.42; let bar = 0, next = ac.currentTime + 0.5;
    const rev = ac.createConvolver(); { const L = ac.sampleRate * 2.2, b = ac.createBuffer(2, L, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3); } rev.buffer = b; }
    const wet = ac.createGain(); wet.gain.value = 0.35; rev.connect(wet); wet.connect(bgmG);
    const pluck = (m, t, g, dur = 1.4) => { const o = ac.createOscillator(), o2 = ac.createOscillator(), gg = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = mf(m); o2.frequency.value = mf(m) * 2.005; f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(700, t + 0.6); gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(g, t + 0.006); gg.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(f); o2.connect(f); f.connect(gg); gg.connect(bgmG); gg.connect(rev); o.start(t); o2.start(t); o.stop(t + dur); o2.stop(t + dur); };
    const pad = (ms, t, dur) => { for (const m of ms) { const o = ac.createOscillator(), gg = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = mf(m) * (1 + (Math.random() - 0.5) * 0.004); f.type = 'lowpass'; f.frequency.value = 900; gg.gain.setValueAtTime(0.0001, t); gg.gain.linearRampToValueAtTime(0.012, t + 0.8); gg.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(f); f.connect(gg); gg.connect(bgmG); gg.connect(rev); o.start(t); o.stop(t + dur + 0.1); } };
    const tick = () => {
      if (!ac) return;
      while (next < ac.currentTime + 1.5) {
        const ch = chords[bar % chords.length];
        pad(ch.slice(1).map(m => m), next, beat * 3.2);
        pluck(ch[0] - 12, next, 0.05, 2.2);
        pluck(ch[1], next + beat, 0.03); pluck(ch[2], next + beat * 1.5, 0.025); pluck(ch[3], next + beat * 2, 0.03);
        if ((bar >> 3) % 2 === 0 || bar % 2 === 0) { const mi = (bar * 4) % mel.length; pluck(mel[mi], next, 0.045, 1.8); pluck(mel[mi + 1], next + beat * 1, 0.035, 1.2); if (bar % 4 === 3) pluck(mel[mi + 2], next + beat * 2, 0.03, 1.2); }
        next += beat * 3; bar++;
      }
      setTimeout(tick, 400);
    };
    tick();
  }
  return {
    unlock,
    setVol() { if (!ac) return; master.gain.value = SET.snd ? 1 : 0; bgmG.gain.value = SET.bgm / 100 * 0.5; seG.gain.value = SET.se / 100; },
    click() { tone(880, 0.06, 0.03, 'sine'); },
    squish(k = 1) { noise(0.22, 900, 220, 1.2, 0.07 * k, 'lowpass'); noise(0.12, 2600, 900, 3, 0.02 * k); tone(90 + Math.random() * 30, 0.12, 0.05 * k, 'sine'); },
    thump() { tone(70, 0.18, 0.12, 'sine'); noise(0.12, 400, 120, 1, 0.08, 'lowpass'); },
    puff() { noise(0.35, 5000, 1800, 0.6, 0.035, 'highpass'); },
    pour(on) { if (!ac) return; if (on && !this._p) { const s = ac.createBufferSource(); s.buffer = noiseB; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.8; const g = ac.createGain(); g.gain.value = 0.0001; g.gain.exponentialRampToValueAtTime(0.06, ac.currentTime + 0.1); s.connect(f); f.connect(g); g.connect(seG); s.start(); this._p = { s, g, f }; } else if (!on && this._p) { const p = this._p; p.g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.12); p.s.stop(ac.currentTime + 0.15); this._p = null; } },
    pourKind(liquid) { if (this._p) { this._p.f.frequency.value = liquid ? 700 : 2600; this._p.f.Q.value = liquid ? 2.5 : 0.7; } },
    sprinkle() { for (let i = 0; i < 6; i++) noise(0.04, 6000, 4000, 2, 0.02, 'bandpass', i * 0.03); },
    stir() { noise(0.25, 700, 400, 1.5, 0.03); },
    roll() { noise(0.3, 300, 200, 0.8, 0.05, 'lowpass'); },
    knife() { noise(0.18, 3500, 1500, 4, 0.05); tone(2200, 0.1, 0.01, 'triangle'); },
    crunch() { for (let i = 0; i < 9; i++) noise(0.05, 2000 + Math.random() * 2000, 800, 2, 0.05 * Math.random() + 0.02, 'bandpass', i * 0.035 + Math.random() * 0.02); },
    door(open) { noise(0.3, open ? 600 : 400, 200, 2, 0.06); tone(open ? 180 : 140, 0.2, 0.04, 'triangle', 0.05); },
    ding() { tone(1568, 1.6, 0.08, 'sine'); tone(3136, 0.8, 0.03, 'sine'); tone(1568 * 1.5, 1.2, 0.02, 'sine', 0.02); },
    pop() { tone(660, 0.12, 0.05, 'sine'); tone(990, 0.1, 0.03, 'sine', 0.05); },
    success() { [0, 4, 7, 12].forEach((s, i) => tone(523.25 * Math.pow(2, s / 12), 0.6, 0.05, 'triangle', i * 0.09)); },
    oven(on) { if (!ac) return; if (on && !ovenHum) { const s = ac.createBufferSource(); s.buffer = noiseB; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; const g = ac.createGain(); g.gain.value = 0.0001; g.gain.exponentialRampToValueAtTime(0.05, ac.currentTime + 0.8); const o = ac.createOscillator(); o.frequency.value = 100; const og = ac.createGain(); og.gain.value = 0.006; o.connect(og); og.connect(seG); s.connect(f); f.connect(g); g.connect(seG); s.start(); o.start(); ovenHum = { s, g, o }; } else if (!on && ovenHum) { ovenHum.g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.5); ovenHum.s.stop(ac.currentTime + 0.6); ovenHum.o.stop(ac.currentTime + 0.6); ovenHum = null; } },
    crackle() { if (Math.random() < 0.5) noise(0.02, 3000 + Math.random() * 3000, 2000, 3, 0.012 + Math.random() * 0.02); },
    tickTock() { tone(1800, 0.02, 0.012, 'square'); },
  };
})();
