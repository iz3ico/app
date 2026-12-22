// ================= particles =================
function softSprite(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const [c, g] = canvas2d(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 31);
  gr.addColorStop(0, inner); gr.addColorStop(0.45, inner.replace(/[\d.]+\)$/, '0.55)')); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return canvasTexture(c);
}
const SPRITE = softSprite();
const PARTS = [];
function particle(o) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPRITE, color: o.color || 0xffffff, transparent: true, depthWrite: false, opacity: o.opacity ?? 1 }));
  m.position.copy(o.pos); m.scale.setScalar(o.size || 0.06);
  scene.add(m);
  PARTS.push({ m, v: o.vel ? o.vel.clone() : V3(), g: o.gravity ?? -4, life: o.life || 0.8, t: 0, floor: o.floor ?? -9, grow: o.grow || 0, op: o.opacity ?? 1 });
}
function updateParticles(dt) {
  for (let i = PARTS.length - 1; i >= 0; i--) {
    const p = PARTS[i];
    p.t += dt;
    p.v.y += p.g * dt;
    p.m.position.addScaledVector(p.v, dt);
    if (p.m.position.y < p.floor) { p.m.position.y = p.floor; p.v.set(0, 0, 0); p.g = 0; }
    p.m.scale.addScalar(p.grow * dt);
    p.m.material.opacity = p.op * clamp((p.life - p.t) / (p.life * 0.4));
    if (p.t >= p.life) { scene.remove(p.m); p.m.material.dispose(); PARTS.splice(i, 1); }
  }
}
function flourPuff(pos, n = 10) {
  for (let i = 0; i < n; i++) particle({ pos: pos.clone().add(V3((Math.random() - 0.5) * 0.5, 0.02, (Math.random() - 0.5) * 0.5)), color: 0xfaf4e6, size: 0.09 + Math.random() * 0.14, vel: V3((Math.random() - 0.5) * 0.8, 0.25 + Math.random() * 0.45, (Math.random() - 0.5) * 0.8), gravity: -1.1, life: 0.7 + Math.random() * 0.5, opacity: 0.5, grow: 0.15 });
}
function steam(pos, spread = 0.5) {
  particle({ pos: pos.clone().add(V3((Math.random() - 0.5) * spread, 0, (Math.random() - 0.5) * spread * 0.6)), color: 0xfff6ea, size: 0.16 + Math.random() * 0.12, vel: V3((Math.random() - 0.5) * 0.1, 0.34 + Math.random() * 0.2, 0), gravity: 0.02, life: 1.8, opacity: 0.16, grow: 0.22 });
}

// ================= sound (all synthesised) =================
const Sound = (() => {
  let ac = null, master, noise, hum = null, musicTimer = null;
  let on = true;
  try { on = localStorage.getItem('littlebaker2_sound') !== 'off'; } catch (e) { }
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ac = new C();
    master = ac.createGain(); master.gain.value = on ? 0.9 : 0;
    const comp = ac.createDynamicsCompressor();
    master.connect(comp); comp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    music();
  }
  function burst({ f = 800, q = 1, type = 'bandpass', dur = 0.15, vol = 0.2, at = 0, attack = 0.01, slide = 0 }) {
    if (!ac) return;
    const t = ac.currentTime + at;
    const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (slide) fl.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(master);
    s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  function tone(f, dur = 0.5, vol = 0.15, at = 0, type = 'sine') {
    if (!ac) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  // a quiet music-box waltz
  function music() {
    const N = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const mel = [2, -1, 3, 4, -1, 3, 2, 1, 0, 1, -1, -1, 2, -1, 4, 5, -1, 4, 3, 2, 3, 2, -1, -1];
    const bass = [130.81, 130.81, 174.61, 196, 130.81, 220, 174.61, 196];
    let i = 0;
    musicTimer = setInterval(() => {
      if (!on || !ac || ac.state !== 'running' || document.hidden) return;
      const m = mel[i % mel.length];
      if (m >= 0) { tone(N[m], 1.5, 0.028); tone(N[m] * 2, 0.6, 0.007); }
      if (i % 3 === 0) tone(bass[(i / 3) % bass.length | 0], 1.6, 0.035, 0, 'triangle');
      i++;
    }, 430);
  }
  return {
    init,
    get on() { return on; },
    toggle() { on = !on; init(); if (master) master.gain.value = on ? 0.9 : 0; try { localStorage.setItem('littlebaker2_sound', on ? 'on' : 'off'); } catch (e) { } return on; },
    tick() { tone(1250, 0.08, 0.06); },
    ok() { tone(784, 0.35, 0.09); tone(1046.5, 0.55, 0.09, 0.09); },
    ding() { tone(1568, 1.4, 0.16); tone(2093, 1.1, 0.07, 0.01); },
    fanfare() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.9, 0.09, i * 0.11)); },
    pour(liquid) { if (liquid) for (let i = 0; i < 9; i++) burst({ f: 500 + Math.random() * 900, q: 8, dur: 0.11, vol: 0.14, at: i * 0.07, slide: 400 }); else burst({ f: 3800, q: 0.6, dur: 0.75, vol: 0.09, attack: 0.12 }); },
    plop() { tone(190, 0.16, 0.2); burst({ f: 400, q: 1, dur: 0.12, vol: 0.14 }); },
    squish(v = 1) { burst({ f: 260 + Math.random() * 220, q: 1.4, type: 'lowpass', dur: 0.2, vol: 0.2 * v, slide: -150, attack: 0.04 }); },
    slap() { burst({ f: 700, q: 0.8, type: 'lowpass', dur: 0.13, vol: 0.32 }); tone(110, 0.12, 0.12); },
    swish() { burst({ f: 1400, q: 1.2, dur: 0.22, vol: 0.09, slide: 1400, attack: 0.08 }); },
    roll(v = 1) { burst({ f: 190, q: 0.7, type: 'lowpass', dur: 0.16, vol: 0.2 * v, attack: 0.05 }); },
    cut() { burst({ f: 2600, q: 2, dur: 0.12, vol: 0.12, slide: -1200 }); tone(140, 0.09, 0.1); },
    crackle(vol = 1) { for (let i = 0; i < 5; i++) burst({ f: 2500 + Math.random() * 4200, q: 6, dur: 0.02 + Math.random() * 0.02, vol: (0.05 + Math.random() * 0.1) * vol, at: Math.random() * 0.25, attack: 0.002 }); },
    saw() { burst({ f: 2100, q: 1.6, dur: 0.19, vol: 0.14, attack: 0.05 }); for (let i = 0; i < 7; i++) burst({ f: 3500 + Math.random() * 3000, q: 5, dur: 0.02, vol: 0.09, at: Math.random() * 0.17, attack: 0.002 }); },
    hum(k) {
      if (!ac) return;
      if (k && !hum) {
        const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
        const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 160;
        const g = ac.createGain(); g.gain.value = 0;
        s.connect(fl); fl.connect(g); g.connect(master); s.start();
        g.gain.linearRampToValueAtTime(0.22, ac.currentTime + 1);
        hum = { s, g };
      } else if (!k && hum) {
        const h = hum; hum = null;
        h.g.gain.linearRampToValueAtTime(0, ac.currentTime + 0.6); h.s.stop(ac.currentTime + 0.7);
      }
    },
  };
})();
