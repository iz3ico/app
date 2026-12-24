/* ================= 名物の犬団子と、たまに起きるめずらしい出来事（同じものは続けない） ================= */
const free = () => flock.filter(s => !s.jmp && !s.perch && !asleep(s) && s.st.name !== 'roll' && s.st.name !== 'dango' && Math.abs(wrapA(s.roll)) < .2);
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
const nearestPair = list => { let best = null, bd = 1e9; for (const a of list) for (const b of list) if (a !== b) { const d = distTo(a, b) - bond(a, b); if (d < bd) { bd = d; best = [a, b]; } } return best; };

/* 犬団子の寝る場所：まず一匹、そのまわりへ次々にくっつく。毎回ちがう形になる */
function dangoSlots(dogs, c) {
  const placed = [];
  for (const s of dogs) {
    if (!placed.length) { placed.push({ x: c.x, z: c.z, r: s.size }); continue; }
    let best = null, bd = 1e9;
    for (let i = 0; i < 60; i++) {
      const b = pick(placed), a = rand(Math.PI * 2), d = (b.r + s.size) * .93, x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d;
      if (placed.some(p => Math.hypot(p.x - x, p.z - z) < (p.r + s.size) * .89)) continue;
      const v = Math.hypot(x - c.x, z - c.z) + rand(.7); if (v < bd) { bd = v; best = { x, z, r: s.size }; }
    }
    placed.push(best || { x: c.x + rand(-4, 4), z: c.z + rand(-4, 4), r: s.size });
  }
  return placed;
}

Object.assign(ACT, {
  dango:  { w: () => 0, dur: [60, 60], cd: 0,
            enter(s, a) { s.m.p = a.p; s.m.c = a.c; s.m.wait = a.wait; s.m.total = a.total; s.st.dur = a.total + rand(0, 9); s.m.sleepK = rand(1); },
            run(s, o, dt) { const m = s.m, t = s.st.t;
              if (t < m.wait) { o.hy = clamp(angTo(s, m.c.x, m.c.z), -.6, .6); o.wag = .4; return; }
              if (!m.there) { if (walkTo(s, o, m.p.x, m.p.z, .85 * Math.max(.8, s.per.energy), .3) || t > m.wait + 11) { m.there = true; m.at = t; } return; }
              const tt = t - m.at, far = Math.hypot(m.c.x - s.x, m.c.z - s.z) > .5;
              if (!m.down) {   // すわって向きを決めてから、体を寄せて寝る。顔は半分以上こちら向き
                m.face ??= Math.random() < .65 ? cam.yaw + rand(-.9, .9) : Math.atan2(m.c.x - s.x, m.c.z - s.z) + rand(-1.6, 1.6);
                turnTo(s, wrapA(m.face - s.yaw), 2.4); o.pitch = -.08; o.wag = .5; o.wagF = 7;
                if (tt > 2.2) { m.down = true; m.at2 = t; const rel = angTo(s, m.c.x, m.c.z); m.side = far ? -Math.sin(rel) : rand(-.4, .4); m.front = far ? Math.cos(rel) : 0; } return; }
              const u = t - m.at2, k = smooth(0, 2.4, u);
              if (u > .6) s.rollGoal = m.side * (.3 + m.sleepK * .4);       // まん中の方へ、もたれる
              { const dx = m.c.x - s.x, dz = m.c.z - s.z, d = Math.hypot(dx, dz), pull = Math.min(d, .16 * dt) / Math.max(d, .001); s.x += dx * pull; s.z += dz * pull; }   // ぎゅっと寄る
              o.sy = 1 - .09 * k; o.hp = .08 * k; o.hr = (m.sleepK - .5) * .3 * k; sleepy(s, o, k, u - .6); o.pitch = .11 * m.front * k;
              if (t > s.st.dur - 1.6) { s.rollGoal = 0; o.eye = .5; } },
            exit(s) { s.rollGoal = 0; } },
  climb:  { w: () => 0, dur: [40, 40], cd: 0,
            enter(s, a) { s.m.o = a.o; s.m.phase = 0; s.m.k = 0; },
            run(s, o, dt) {
              const t = s.m.o, m = s.m;
              if (m.phase === 0) { if (walkTo(s, o, t.x, t.z, .9, reachOf(s, t) * 1.04)) { const d = angTo(s, t.x, t.z); turnTo(s, d, 4); if (Math.abs(d) < .2) m.phase = 1; } if (s.st.t > 9) finish(s); }
              else if (m.phase === 1) { s.hop(1.0, 0, .62, { x: t.x, z: t.z, y: t.size * 1.66 }); s.perch = t; m.phase = 2; }
              else if (m.phase === 2) { if (!s.jmp) { m.phase = 3; m.k = 0; t.kick(.9); t.sp.sy.v -= 2.4; } }
              else if (m.phase === 3) { m.k += dt; s.x = t.x; s.z = t.z; s.perchY = t.size * 1.64 * t.sp.sy.x; o.sy = .9; sleepy(s, o, smooth(0, 2, m.k), m.k); o.hr = .22;
                if (m.k > 9) { const a = s.yaw + rand(-1.2, 1.2), r = reachOf(s, t) * 1.1; s.yaw = a; m.phase = 4; s.hop(.5, 0, .6, { x: t.x + Math.sin(a) * r, z: t.z + Math.cos(a) * r, y: 0 }); } }
              else if (!s.jmp) { s.perch = null; s.perchY = 0; finish(s, .5); } },
            exit(s) { s.perch = null; s.perchY = 0; } },
  under:  { w: () => 0, dur: [40, 40], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o; if (t.st.name !== 'climb' && s.st.t > .5) return finish(s, .2); const on = t.m.phase === 3; o.eye = on ? (s.st.t % 6 > 3 ? .05 : 1.1) : 1; o.sy = on ? .9 : 1; o.earL = o.earR = on ? [-.2, .5] : null; o.hp = on ? .1 : 0; } },
  gaze:   { w: () => 0, dur: [5.5, 7.5], cd: 0,
            enter(s, a) { s.m.a = a.a; s.m.wait = rand(0, 1.2); },
            run(s, o) { if (s.st.t < s.m.wait) return; const d = wrapA(s.m.a - s.yaw); turnTo(s, d, 2.6); o.hy = clamp(d, -.6, .6); if (Math.abs(d) < .2) { o.earL = o.earR = [0, .16]; o.sy = 1.04; o.hp = -.14; o.pitch = -.09; } } },
  meet:   { w: () => 0, dur: [11, 13], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, r = reachOf(s, t) * .93, d = angTo(s, t.x, t.z); o.wag = .8; o.wagF = 11;
              if (!s.m.stop) { if (distTo(s, t) > r) walkTo(s, o, t.x, t.z, .6, r); else { turnTo(s, d, 3); if (Math.abs(d) < .15) s.m.stop = s.st.t; } return; }
              const k = smooth(0, .8, s.st.t - s.m.stop); o.pitch = .16 * k; o.eye = 1 - smooth(.6, 1.2, s.st.t - s.m.stop); o.sniff = k < 1 ? 1 : .0001; if (s.st.t - s.m.stop > 5) finish(s); } },
  statue: { w: () => 0, dur: [30, 45], cd: 0,
            run(s, o) { o.pitch = -.1; o.sniff = .0001; o.wag = 0; o.eye = 1.05; o.breathK = .8; if (s.st.t > s.st.dur - 2) { o.hr = .4; } } },
  feed:   { w: () => 0, dur: [14, 18], cd: 0,
            enter(s, a) { s.m.wait = a.wait; s.m.n = -1; s.m.seed = null; },
            run(s, o) { const t = s.st.t; if (t < s.m.wait) { o.hp = -.1; o.flap = t > s.m.wait - .4 ? .6 : 0; return; }
              if (!s.m.seed || s.m.seed.left <= 0) { let best = null, bd = 1e9; for (const d of SEEDS) if (d.left > 0) { const v = Math.hypot(d.x - s.x, d.z - s.z); if (v < bd) { bd = v; best = d; } } s.m.seed = best; if (!best) return finish(s, 1); }
              const d = s.m.seed, ang = angTo(s, d.x, d.z), dist = Math.hypot(d.x - s.x, d.z - s.z);
              if (dist > 1.55 * s.size) { walkTo(s, o, d.x, d.z, 1.3 * s.per.energy, 1.35 * s.size); if (dist > 3) { o.run = .8; o.flap = .4; } return; }
              turnTo(s, ang, 3); const ph = (t * 2.3) % 1, k = ph < .42 ? Math.sin(ph / .42 * Math.PI) : 0; o.pitch = .10 + k * .46; o.hp = .14 + k * .3; o.wag = .6; o.wagF = 9;
              if (k > .9 && Math.floor(t * 2.3) !== s.m.n && Math.abs(ang) < .6) { s.m.n = Math.floor(t * 2.3); d.left--; s.onPeck?.(s); } } },
  ring:   { w: () => 0, dur: [16, 20], cd: 0,
            enter(s, a) { s.m.c = a.c; s.m.a = a.a; s.m.r = a.r; },
            run(s, o, dt) { const m = s.m, x = m.c.x + Math.sin(m.a) * m.r, z = m.c.z + Math.cos(m.a) * m.r;
              if (Math.hypot(x - s.x, z - s.z) < 1.4) m.a += dt * .42; walkTo(s, o, m.c.x + Math.sin(m.a + .45) * m.r, m.c.z + Math.cos(m.a + .45) * m.r, .85, .1); o.hy *= .3; } },
});

/* ついばむ つぶ（えさ） */
const SEEDS = [];
const seedGeo = new THREE.SphereGeometry(1, 16, 10), seedMats = [[232, 190, 112], [214, 164, 92], [246, 214, 140]].map(c => softMaterial(c, .1));
function dropSeeds(c) {
  clearSeeds();
  for (let i = 0; i < 7; i++) {
    const a = rand(Math.PI * 2), r = i ? rand(.4, 2.0) : 0, m = new THREE.Mesh(seedGeo, pick(seedMats));
    const d = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r, left: 3 + (Math.random() * 3 | 0), m, y: 2.2 + rand(1.2), v: 0 };
    d.max = d.left; m.position.set(d.x, d.y, d.z); m.rotation.y = rand(6); scene.add(m); SEEDS.push(d);
  }
}
function clearSeeds() { for (const d of SEEDS) scene.remove(d.m); SEEDS.length = 0; }
function updateSeeds(dt) {
  for (const d of SEEDS) {
    if (d.y > .05) { d.v -= 9 * dt; d.y = Math.max(.05, d.y + d.v * dt); if (d.y <= .05 && d.v < -2) { d.v *= -.35; d.y = .06; } }
    const k = d.left > 0 ? .4 + .6 * d.left / d.max : 0;
    d.m.position.y = d.y; d.m.scale.set(.075 * k, .05 * k, .11 * k);
  }
  if (SEEDS.length && (SEEDS.every(d => d.left <= 0) || !flock.some(s => s.st.name === 'feed'))) clearSeeds();
}

const EVENTS = {
  seeds: () => { const l = free(); if (l.length < 3) return false; const c = { x: rand(-2, 2), z: rand(-2, 2) }; dropSeeds(c); l.forEach(s => begin(s, 'feed', { wait: rand(.7, 1.8) })); return l; },
  chorus: () => { const l = shuffle(free()); if (l.length < 4) return false; l.forEach((s, i) => { begin(s, 'chirp'); s.m.next = .25 + i * .22; s.st.dur = 5.5; }); return l; },
  dango: (count) => {
    let l = flock.filter(s => !s.perch && s.st.name !== 'dango'); if (l.length < 3) return false;
    const r = Math.random(), n = count || (r < .35 ? 2 + (Math.random() * 2 | 0) : r < .65 ? 4 + (Math.random() * 2 | 0) : l.length);
    const first = pick(l); l = [first, ...l.filter(s => s !== first).sort((a, b) => (bond(first, b) + rand(.5)) - (bond(first, a) + rand(.5)))].slice(0, n);
    const c = { x: clamp(first.x * .5, -2.5, 2.5) + rand(-.8, .8), z: clamp(first.z * .5, -2.5, 2.5) + rand(-.8, .8) };
    const slots = dangoSlots(l, c), total = rand(42, 60);
    l.forEach((s, i) => { s.rollDrive = 0; s.rollGoal = 0; begin(s, 'dango', { p: slots[i], c, wait: i ? i * rand(1.1, 2.0) : 0, total: total + i }); });
    return l; },
  allRun: () => { const l = free(); if (l.length < 4) return false; l.forEach(s => begin(s, 'run', { n: 2 })); return l; },
  lean: () => { const p = nearestPair(free()); if (!p) return false; let [a, b] = p; if (a.size > b.size) [a, b] = [b, a]; begin(b, 'sleep', { pose: 'curl' }); begin(a, 'cuddle', { o: b, lean: .7 }); return [a, b]; },
  climb: () => { const p = nearestPair(free()); if (!p) return false; let [a, b] = p; if (a.size > b.size) [a, b] = [b, a]; begin(b, 'under', { o: a }); begin(a, 'climb', { o: b }); b.m.o = a; return [a, b]; },
  statue: () => { const a = pick(free()); if (!a) return false; begin(a, 'statue'); return [a]; },
  gaze: () => { const l = free(); if (l.length < 4) return false; const a = rand(-.7, .7); l.forEach(s => begin(s, 'gaze', { a })); return l; },
  roll: () => { const a = pick(free()); if (!a) return false; begin(a, 'roll', { over: true }); return [a]; },
  tilt: () => { const l = shuffle(free()).slice(0, 5); if (l.length < 3) return false; l.forEach(s => begin(s, 'tilt', { wait: rand(.25) })); return l; },
  hop: () => { const a = pick(free()); if (!a) return false; begin(a, 'hop'); a.m.n = 6; return [a]; },
  parade: () => { const l = shuffle(free()).slice(0, 5); if (l.length < 3) return false; begin(l[0], 'walk'); l[0].st.dur = 18; for (let i = 1; i < l.length; i++) { begin(l[i], 'follow', { o: l[i - 1] }); l[i].st.dur = 17; } return l; },
  kiss: () => { const p = nearestPair(free()); if (!p) return false; begin(p[0], 'meet', { o: p[1] }); begin(p[1], 'meet', { o: p[0] }); return p; },
  domino: () => { const p = nearestPair(free()); if (!p || distTo(p[0], p[1]) > 4) return false; const [a, b] = p;
    begin(a, 'roll', { d: -sideOf(a, b), over: false }); begin(b, 'sway', { d: sideOf(b, a), wait: 1.5 }); return [a, b]; },
  ring: () => { const l = shuffle(free()).slice(0, 4); if (l.length < 3) return false; const c = { x: rand(-2, 2), z: rand(-2, 2) }, r = 2.8;
    l.forEach((s, i) => begin(s, 'ring', { c, r, a: i / l.length * Math.PI * 2 })); return l; },
};
const EV = { next: 24, dango: 55, hist: [], last: null };
function fireEvent(name, arg) { const who = EVENTS[name](arg); if (who) { EV.hist.push(name); if (EV.hist.length > 5) EV.hist.shift(); EV.last = { name, who }; } return who; }
function updateEvents(dt) {
  EV.next -= dt; EV.dango -= dt;
  if (EV.dango <= 0) { if (fireEvent('dango')) { EV.dango = rand(130, 220); EV.next = Math.max(EV.next, 30); return; } EV.dango = 10; }
  if (EV.next > 0) return;
  const names = shuffle(Object.keys(EVENTS).filter(n => !EV.hist.includes(n) && n !== 'dango'));
  for (const n of names) if (fireEvent(n)) { EV.next = rand(30, 65); return; }
  EV.next = 8;
}
