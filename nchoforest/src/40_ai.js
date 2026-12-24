/* ===================== 暮らし：育ち・性格・行動・出来事 ===================== */
const NCHOS = [];
const _UP = V3(0, 1, 0), _GN = V3();
const keyf = (x, xs, ys) => { if (x <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return lerp(ys[i - 1], ys[i], (x - xs[i - 1]) / (xs[i] - xs[i - 1])); return ys[ys.length - 1]; };
/* 育ち g: 0〜3 を連続的に。モデルの差し替えはしない */
function growthShape(g) {
  return { m: keyf(g, [.9, 1.3, 1.75, 2.25], [0, .2, .85, 1]), limb: keyf(g, [.75, 1.0, 1.6, 2.2], [0, .32, .75, 1]),
    scale: keyf(g, [0, 1, 2, 3], [.56, .68, .84, 1.06]), leaf: keyf(g, [0, 1, 2, 2.25, 2.55], [.72, 1.0, 1.32, 1.22, 0]),
    bloom: keyf(g, [2.05, 2.3, 2.7, 3], [0, .34, .88, 1.14]) };
}
const stageOf = n => n.kind === 'marui' ? 'まるい花' : n.kind === 'chief' ? 'いちばんえらい' : ['第一形態・芽生え', '第二形態・成長', '第三形態・開花', '第四形態・成熟'][n.g >= 2.95 ? 3 : n.g >= 2.2 ? 2 : n.g >= 1 ? 1 : 0];
const ACT_NAME = { idle: 'じっとしている', walk: 'おさんぽ', hop: 'ぴょんと跳ねる', burrowIn: '土にもぐる', buried: '土の中でひとやすみ', emerge: '土から出てくる', sleep: 'すやすや', roll: 'ころんと横になる', shake: 'ふるふる', approach: 'なかまのところへ', rest: 'となりで休む', follow: 'ついていく', look: 'こっちを見ている', toPond: '水辺へ', float: 'ぷかぷか' };

const SETUP = [
  { g: .15, trait: 'burrower', nick: 'もぐるのが好きな子', x: 1.45, z: 2.45, start: 'sprout' },
  { g: .62, trait: 'clingy', nick: 'くっつきたがりの子', x: -.9, z: 1.3 },
  { g: 1.18, trait: 'hopper', nick: 'よく跳ねる子', x: .65, z: .75 },
  { g: 1.55, trait: 'follower', nick: 'ついていく子', x: -2.0, z: .1 },
  { g: 1.0, kind: 'marui', trait: 'sleeper', nick: 'ねむたがりの子', x: 2.6, z: -.55 },
  { g: 2.34, trait: 'wanderer', nick: 'よく歩く子', x: -.4, z: -2.5 },
  { g: 1.86, trait: 'loner', nick: 'ひとりが好きな子', x: 2.5, z: 1.5 },
  { g: 3, trait: 'calm', nick: 'おっとりした子', x: -2.6, z: -1.6 },
  { g: 3, kind: 'chief', trait: 'calm', nick: '花の杖の子', x: 1.0, z: -1.5 },
];
const SAVE_KEY = 'nchoforest_v1';
const GROW = { fast: false };
function saveWorld() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ g: NCHOS.map(n => +n.g.toFixed(3)), fast: GROW.fast })); } catch {} }
function loadWorld() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && Array.isArray(s.g)) { NCHOS.forEach((n, i) => { if (typeof s.g[i] === 'number' && !n.kind) n.g = clamp(s.g[i], 0, 3); }); GROW.fast = !!s.fast; } } catch {} }
function resetGrowth() { NCHOS.forEach((n, i) => { n.g = SETUP[i].g; applyGrowth(n, true); }); saveWorld(); }

function moundGeo() {
  const g = new THREE.LatheGeometry([[.86, -.06], [.95, .055], [1.08, .085], [1.28, .045], [1.55, -.03]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 44);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = vnoise(x * 1.8 + 11, z * 1.8); p.setY(i, p.getY(i) * (.7 + k * .6)); const q = 1 + (vnoise(x * 3, z * 3 + 4) - .5) * .14; p.setX(i, x * q); p.setZ(i, z * q); }
  g.computeVertexNormals(); return g;
}
function buildNchos() {
  initBodyShapes();
  const moundM = patchMat(new THREE.MeshStandardMaterial({ color: 0xd2ab82, map: ASSET.soil_c, normalMap: ASSET.soil_n, roughness: 1, side: THREE.DoubleSide, envMapIntensity: .4 }), { wetting: 1, key: 'mound' });
  const capG = new THREE.SphereGeometry(.95, 30, 10, 0, TAU, 0, PI / 2); capG.scale(1, .13, 1);
  { const p = capG.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (.5 + vnoise(p.getX(i) * 6, p.getZ(i) * 6))); capG.computeVertexNormals(); }
  const contactT = canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 6, 64, 64, 63); r.addColorStop(0, 'rgba(22,12,4,.62)'); r.addColorStop(.55, 'rgba(22,12,4,.34)'); r.addColorStop(1, 'rgba(22,12,4,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const contactG = new THREE.PlaneGeometry(2, 2); contactG.rotateX(-PI / 2);
  const mg = moundGeo(), crumbG = new THREE.IcosahedronGeometry(1, 0);
  const dropM = new THREE.MeshStandardMaterial({ color: 0xe8f4f0, roughness: .03, metalness: .1, envMapIntensity: 3, transparent: true, opacity: .7 });
  SETUP.forEach((s, i) => {
    const M = createNchoModel(s.kind === 'chief' ? { staff: true, petal: 0xeeb3ab, petalShade: 0xbd7d7a } : {});
    scene.add(M.root);
    const mound = new THREE.Group(); mound.visible = false; scene.add(mound);
    mesh(mg, moundM, 0, 0, 0, { parent: mound });
    const cap = mesh(capG, moundM, 0, -.02, 0, { parent: mound }); cap.visible = false; mound.userData.cap = cap;
    for (let k = 0; k < 9; k++) { const a = k * 2.4, d = 1.15 + (k % 3) * .16, c = mesh(crumbG, moundM, Math.cos(a) * d, .03, Math.sin(a) * d, { parent: mound }); c.scale.setScalar(.06 + (k % 4) * .02); c.rotation.set(k, k * 2, 0); }
    const drops = [[-.13, .19, .02], [.12, .185, -.01], [.03, .22, .06]].map(p => { const d = new THREE.Mesh(new THREE.SphereGeometry(.019, 8, 6), dropM); d.position.set(...p); d.visible = false; M.head.add(d); return d; });
    const contact = new THREE.Mesh(contactG, new THREE.MeshBasicMaterial({ map: contactT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); scene.add(contact);
    const n = { i, M, contact, mound, drops, kind: s.kind || null, g: s.g, trait: s.trait, nick: s.nick, x: s.x, z: s.z, yaw: rr(-.5, .5), yawT: 0, state: 'idle', t: 0, dur: rr(1, 6), tx: s.x, tz: s.z,
      hopY: 0, vy: 0, vx: 0, vz: 0, hops: 0, s: 0, sv: 0, sink: 0, sinkT: 0, deep: false, roll: 0, rollT: 0, lean: 0, onBack: 0, sw: 0, swv: 0, sw2: 0, sw2v: 0, phase: rr(0, 6), blink: rr(1, 5), eyeK: 1, mate: null, stuck: 0, later: null, skip: 0, acc: 0 };
    n.yawT = n.yaw; NCHOS.push(n);
  });
  loadWorld();
  for (const n of NCHOS) applyGrowth(n, true);
  const first = NCHOS[0]; if (first.g < 1.2) { setState(first, 'buried', { deep: true, dur: rr(25, 40) }); first.sink = first.sinkT; }
  const sl = NCHOS[4]; setState(sl, 'sleep', { dur: rr(20, 30) });
}
function applyGrowth(n, force) {
  let G;
  if (n.kind === 'marui') G = { m: 0, limb: 0, scale: .82, leaf: 0, bloom: 1.0 };
  else if (n.kind === 'chief') G = { m: 1, limb: 1, scale: 1.14, leaf: 0, bloom: 1.22 };
  else G = growthShape(n.g);
  n.G = G; n.scale = G.scale; n.wide = n.kind === 'chief' ? 1.1 : 1;
  shapeNcho(n.M, Math.round(G.m * 60) / 60, G.limb, G.leaf, G.bloom);
  n.h = n.M.height * G.scale; n.r = .46 * G.scale * n.wide;
}
function bodyR(n, y) { const yy = y / n.scale; return lerp(sideR(fDome, yy, PI / 2), sideR(fStand, yy, PI / 2), n.M.m) * n.scale * n.wide; }

/* ---------- 行き先 ---------- */
const inField = (x, z) => Math.abs(x) < 5.4 && z > -4.2 && z < 4.4 && Math.hypot(x, z) < 5.6;
const walkable = (x, z, r) => inField(x, z) && puddleD(x, z) > r * .8 && !blocked(x, z, r * .7);
function pickSpot(n, near) {
  for (let k = 0; k < 30; k++) { const a = rand(0, TAU), d = near ? rand(.5, 1.8) : rand(.8, 3.6), x = n.x + Math.cos(a) * d, z = n.z + Math.sin(a) * d; if (walkable(x, z, n.r)) return [x, z]; }
  return [rand(-1.5, 1.5), rand(-.5, 1.5)];
}
function softSpot(n) {
  const c = SOFT.slice().sort((a, b) => Math.hypot(a[0] - n.x, a[1] - n.z) - Math.hypot(b[0] - n.x, b[1] - n.z));
  for (let k = 0; k < 30; k++) { const s = c[Math.random() < .7 ? 0 : Math.random() * 3 | 0], x = s[0] + rand(-.7, .7) * s[2], z = s[1] + rand(-.7, .7) * s[2];
    if (walkable(x, z, n.r) && !NCHOS.some(o => o !== n && Math.hypot((o.later ? o.tx : o.x) - x, (o.later ? o.tz : o.z) - z) < o.r + n.r + .05)) return [x, z]; }
  return null;
}
const others = n => NCHOS.filter(o => o !== n && !['buried', 'burrowIn', 'float', 'toPond'].includes(o.state));
function nearest(n, filter) { let b = null, bd = 1e9; for (const o of others(n)) { if (filter && !filter(o)) continue; const d = Math.hypot(o.x - n.x, o.z - n.z); if (d < bd) { bd = d; b = o; } } return b; }

function setState(n, st, o = {}) {
  n.state = st; n.t = 0; n.stuck = 0; n.rollT = 0; n.lean = 0;
  n.dur = o.dur ?? { idle: rand(3, 8), walk: 14, hop: 9, burrowIn: 3.2, buried: rand(16, 40), emerge: 2.2, sleep: rand(14, 34), roll: rand(5, 11), shake: rand(1.6, 2.6), approach: 14, rest: rand(8, 20), follow: rand(10, 20), look: rand(3, 6), toPond: 16, float: rand(24, 42) }[st];
  if (st === 'walk') [n.tx, n.tz] = o.to || pickSpot(n);
  if (st === 'hop') { [n.tx, n.tz] = o.to || pickSpot(n, true); n.hops = o.hops ?? (1 + (Math.random() * (n.trait === 'hopper' ? 6 : 3) | 0)); n.wait = .15; }
  if (st === 'burrowIn') { n.deep = o.deep ?? (n.g < 1 ? Math.random() < .7 : Math.random() < .2); n.after = o.stay; }
  if (st === 'buried') { n.deep = o.deep ?? n.deep; }
  if (st === 'buried' || st === 'burrowIn') { const eye = lerp(.43, .93, n.M.m) * n.scale; n.sinkT = n.deep ? n.h - .005 : Math.max(.12, eye - .16 * n.scale); }
  if (st === 'emerge') { n.sinkT = 0; SFX.dig(n, .6); }
  if (st === 'roll') n.rollT = (Math.random() < .5 ? -1 : 1) * lerp(1.45, 1.3, n.M.m);
  if (st === 'approach' || st === 'follow') { n.mate = o.mate || n.mate; }
  if (st === 'look') n.yawT = Math.atan2(camera.position.x - n.x, camera.position.z - n.z);
}
/* 土にもぐりたい：やわらかい場所まで歩いてから */
function goBurrow(n, o = {}) {
  if (softAt(n.x, n.z) > .75 && !o.to) return setState(n, 'burrowIn', o);
  const p = o.to || softSpot(n); if (!p) return setState(n, 'idle');
  setState(n, 'walk', { to: p, dur: 20 }); n.later = () => setState(n, 'burrowIn', o);
}
function choose(n) {
  if (n.later) { const f = n.later; n.later = null; return f(); }
  const st = n.g >= 2.95 ? 3 : n.g >= 2.2 ? 2 : n.g >= 1 ? 1 : 0;
  const W = [
    { idle: 3, walk: .5, hop: .25, burrow: 3.6, sleep: 1.4, roll: .9, shake: 1.6, approach: .5, look: 1 },
    { idle: 1.5, walk: 3, hop: 2, burrow: 1.3, sleep: .8, roll: .7, shake: .9, approach: 1.2, follow: .9, look: .8 },
    { idle: 1.6, walk: 2.6, hop: 1.1, burrow: .8, sleep: .7, roll: .4, shake: 1.3, approach: 2.4, follow: .8, look: .9 },
    { idle: 3, walk: 1.6, hop: .35, burrow: .5, sleep: 1.4, roll: .25, shake: .7, approach: 1.8, look: 1.1 }][st];
  const mul = (k, v) => { if (W[k]) W[k] *= v; };
  const T2 = { burrower: { burrow: 4 }, clingy: { approach: 4, follow: 2 }, hopper: { hop: 4, walk: .7 }, follower: { follow: 6, approach: 1.5 }, sleeper: { sleep: 5, roll: 2 }, wanderer: { walk: 3 }, loner: { approach: .05, follow: .05, idle: 1.6 }, calm: { idle: 1.5, hop: .4 } }[n.trait] || {};
  for (const [k, v] of Object.entries(T2)) mul(k, v);
  if (ENV.weather === 2) { mul('burrow', 3.5); mul('walk', .7); mul('hop', .6); mul('sleep', .7); }
  if (ENV.weather === 1) { mul('idle', 1.4); mul('sleep', 1.7); mul('hop', .6); }
  if (ENV.weather === 0) { mul('hop', 1.3); mul('walk', 1.2); }
  if (ENV.time === 2) { mul('sleep', 1.7); mul('walk', .8); }
  if (ENV.time === 0) { mul('sleep', .6); mul('shake', 1.4); }
  if (n.state === 'sleep') W.sleep = 0;
  const young = n.g < 1.6 && !n.kind;
  if (young && ENV.weather !== 2 && n.i && !NCHOS.some(o => o.state === 'float' || o.state === 'toPond')) W.pond = .25;
  const total = Object.values(W).reduce((a, b) => a + b, 0); let r = Math.random() * total, pick = 'idle';
  for (const [k, v] of Object.entries(W)) { r -= v; if (r <= 0) { pick = k; break; } }
  if (pick === 'burrow') return goBurrow(n);
  if (pick === 'pond') { setState(n, 'toPond'); const a = Math.atan2(n.z - PUDDLE.z, n.x - PUDDLE.x); n.tx = PUDDLE.x + Math.cos(a) * (PUDDLE.r * 1.12); n.tz = PUDDLE.z + Math.sin(a) * (PUDDLE.r * 1.0); return; }
  if (pick === 'approach' || pick === 'follow') {
    const chief = NCHOS[8];
    let m = null;
    if (pick === 'follow') m = nearest(n, o => o.state === 'walk' || o.state === 'hop');
    else if (st >= 3) m = nearest(n, o => o.g < 1.5 && !o.kind);              // 大きい子は小さい子のそばへ
    else if (young && Math.random() < .35 && others(n).includes(chief)) m = chief;
    m = m || (pick === 'approach' ? nearest(n) : null);
    if (!m) return setState(n, 'walk');
    return setState(n, pick, { mate: m });
  }
  setState(n, pick);
}

/* ---------- 一匹を動かす ---------- */
function moveToward(n, tx, tz, speed, dt) {
  const dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz); if (d < .08) return true;
  let a = Math.atan2(dx, dz);
  for (const off of [0, .6, -.6, 1.25, -1.25, 2, -2]) { const x = n.x + Math.sin(a + off) * .45, z = n.z + Math.cos(a + off) * .45; if (walkable(x, z, n.r) || !walkable(n.x, n.z, n.r)) { a += off; break; } }
  n.yawT = a; const turn = Math.abs(Math.atan2(Math.sin(a - n.yaw), Math.cos(a - n.yaw))), v = Math.min(d, speed * dt) * clamp(1.3 - turn, 0, 1);
  const nx = n.x + Math.sin(a) * v, nz = n.z + Math.cos(a) * v;
  if (walkable(nx, nz, n.r) || !walkable(n.x, n.z, n.r)) { n.x = nx; n.z = nz; n.stuck = Math.max(0, n.stuck - dt); } else n.stuck += dt;
  return false;
}
function updateNcho(n, dt, T) {
  n.t += dt; const M = n.M, m = M.m, legs = n.G.limb;
  let gait = 0, stride = 0, sT = 0, eyeT = 1, shakeK = 0, lift = 0;
  const speed = (.16 + .42 * legs) * (.6 + .4 * n.scale) * (ENV.weather === 2 ? 1.15 : 1);
  const walkAnim = () => { n.phase += dt * (5.2 + 2 * (1 - n.scale)); gait = 1; stride = legs; };
  switch (n.state) {
    case 'walk': { walkAnim(); if (moveToward(n, n.tx, n.tz, speed, dt) || n.stuck > 1.4 || n.t > n.dur) { if (n.stuck > 1.4 && !n.later) n.later = null; choose(n); } break; }
    case 'hop': {
      if (n.hopY <= 0 && n.vy === 0) {
        n.wait -= dt; sT = n.wait > 0 ? -.13 : 0;
        if (n.wait <= 0) { if (n.hops <= 0) { choose(n); break; }
          const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz) || 1; if (d < .2) [n.tx, n.tz] = pickSpot(n, true);
          n.yawT = Math.atan2(dx, dz); n.vy = (1.7 + rand(0, .45)) * Math.sqrt(n.scale); const air = 2 * n.vy / 7.5, len = Math.min(d, .5 * n.scale + .1); n.vx = dx / d * len / air; n.vz = dz / d * len / air; n.hops--; n.sv += 2.4; }
      }
      break; }
    case 'burrowIn': { sT = Math.sin(n.t * 11) * .035; shakeK = .35;
      n.sink += (n.sinkT - n.sink) * (1 - Math.exp(-dt * 1.25));
      if (Math.random() < dt * 14) { const a = rand(0, TAU), rr2 = bodyR(n, n.sink) || .2; CRUMBS.emit(n.x + Math.cos(a) * rr2, groundHeight(n.x, n.z) + .05, n.z + Math.sin(a) * rr2, Math.cos(a) * rand(.2, .6), rand(.5, 1.3), Math.sin(a) * rand(.2, .6), rand(.018, .038), rand(1.4, 2.6)); }
      if (n.t > n.dur) setState(n, 'buried', { dur: n.after });
      break; }
    case 'buried': { n.sink += (n.sinkT - n.sink) * (1 - Math.exp(-dt * 2));
      sT = Math.sin(T * 1.6 + n.i) * .012; if (!n.deep) n.yawT = Math.atan2(camera.position.x - n.x, camera.position.z - n.z) * .7 + Math.sin(T * .42 + n.i * 2) * .55;
      eyeT = ENV.weather === 2 && !n.deep ? .5 : 1;
      if (n.t > n.dur) { if (ENV.weather === 2 && Math.random() < .55) n.t = 0; else { setState(n, 'emerge'); } }
      break; }
    case 'emerge': { sT = n.t < .9 ? -.06 + Math.sin(n.t * 18) * .04 : 0; shakeK = n.t < .9 ? .5 : 0;
      if (n.t > .8) n.sink += (0 - n.sink) * (1 - Math.exp(-dt * 4.5));
      if (n.t > .9 && n.t - dt <= .9) { n.sv += 3.2; for (let k = 0; k < 14; k++) { const a = rand(0, TAU); CRUMBS.emit(n.x + Math.cos(a) * n.r, groundHeight(n.x, n.z) + .08, n.z + Math.sin(a) * n.r, Math.cos(a) * rand(.3, .9), rand(.8, 1.8), Math.sin(a) * rand(.3, .9), rand(.02, .04), rand(1.5, 3)); } }
      if (n.t > n.dur) { n.sink = 0; choose(n); }
      break; }
    case 'sleep': { sT = Math.sin(T * 1.35 + n.i) * .032 - .025; eyeT = .09; if (n.t > n.dur) { n.sv += 1.2; choose(n); } break; }
    case 'roll': { eyeT = n.t > 2 ? .09 : 1; if (n.t > n.dur) { n.rollT = 0; if (n.t > n.dur + 1.4) { n.sv += 1.6; choose(n); } } break; }
    case 'shake': { shakeK = Math.sin(clamp(n.t / n.dur, 0, 1) * PI); sT = Math.sin(n.t * 24) * .03 * shakeK; if (n.t > n.dur) choose(n); break; }
    case 'approach': { const o = n.mate; if (!o || ['buried', 'burrowIn', 'float', 'toPond'].includes(o.state)) { choose(n); break; }
      walkAnim(); const d = Math.hypot(o.x - n.x, o.z - n.z);
      if (d < n.r + o.r + .12) { setState(n, 'rest', { mate: o }); n.mate = o; if (o.state === 'idle' && Math.random() < .6) { setState(o, 'rest', { dur: n.dur }); o.mate = n; } break; }
      moveToward(n, o.x, o.z, speed, dt); if (n.t > n.dur || n.stuck > 1.4) choose(n); break; }
    case 'rest': { const o = n.mate; sT = Math.sin(T * 1.5 + n.i * 2) * .018;
      if (o) { const dx = o.x - n.x, dz = o.z - n.z, to = Math.atan2(dx, dz); n.yawT = Math.atan2(Math.sin(to) * .55, Math.cos(to) * .55 + .65);   // 相手のほうを少し、こちらも少し
        n.lean = Math.hypot(dx, dz) < n.r + o.r + .35 ? -Math.sign(Math.sin(to - n.yaw)) * .09 : 0; }
      if (n.t > n.dur) choose(n); break; }
    case 'follow': { const o = n.mate; if (!o || ['buried', 'burrowIn', 'float'].includes(o.state) || n.t > n.dur) { choose(n); break; }
      const bx = o.x - Math.sin(o.yaw) * (o.r + n.r + .2), bz = o.z - Math.cos(o.yaw) * (o.r + n.r + .2);
      if (Math.hypot(bx - n.x, bz - n.z) > .2) { walkAnim(); moveToward(n, bx, bz, speed * 1.15, dt); } else n.yawT = Math.atan2(o.x - n.x, o.z - n.z);
      break; }
    case 'look': { n.yawT = Math.atan2(camera.position.x - n.x, camera.position.z - n.z); sT = Math.sin(n.t * 3) * .012; if (n.t > n.dur) choose(n); break; }
    case 'toPond': { walkAnim();
      const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz);
      if (d < .18 || (puddleD(n.x, n.z) < .3 && n.t > 2)) { setState(n, 'float'); n.vy = 2.0; n.hopY = .01; const tx = PUDDLE.x + rand(-.4, .4), tz = PUDDLE.z + rand(-.3, .2); n.vx = (tx - n.x) / .55; n.vz = (tz - n.z) / .55; break; }
      n.yawT = Math.atan2(dx, dz); const v = Math.min(d, speed * dt); n.x += dx / d * v; n.z += dz / d * v;
      if (n.t > n.dur) choose(n); break; }
    case 'float': {   // 泳げないので、あおむけにぷかぷか
      if (n.vy === 0 && n.hopY <= 0) {
        eyeT = Math.sin(n.t * .5) > .6 ? .09 : 1;
        const a = T * .11 + n.i; n.x += (PUDDLE.x + Math.cos(a) * .55 - n.x) * dt * .18; n.z += (PUDDLE.z + Math.sin(a) * .35 - n.z) * dt * .18; n.yawT = Math.sin(T * .09 + n.i) * .9;
        if ((n.acc += dt) > 1.6) { n.acc = 0; ripple(n.x, n.z, .5); }
        if (n.t > n.dur) { n.state = 'toShore'; n.t = 0; const a2 = rand(-.8, .8); n.tx = PUDDLE.x + Math.cos(a2) * PUDDLE.r * 1.5; n.tz = PUDDLE.z + Math.sin(a2) * PUDDLE.r * 1.25; n.vy = 2.6; n.hopY = .01; n.vx = (n.tx - n.x) / .7; n.vz = (n.tz - n.z) / .7; SFX.plop(n, .6); ripple(n.x, n.z, 1); }
      } break; }
    case 'toShore': { if (n.vy === 0 && n.hopY <= 0) { n.shakeAfter = true; setState(n, 'shake'); } break; }
    default: { sT = Math.sin(T * 1.7 + n.i * 1.3) * .014; if (n.t > n.dur) choose(n); }
  }
  /* 跳ねる・落ちる */
  const floating = n.state === 'float';
  if (n.vy !== 0 || n.hopY > 0) {
    n.vy -= 7.5 * dt; n.hopY += n.vy * dt;
    const nx = n.x + n.vx * dt, nz = n.z + n.vz * dt;
    if (n.state !== 'hop' || walkable(nx, nz, n.r)) { n.x = nx; n.z = nz; }
    if (n.hopY <= 0) { const hit = Math.min(3.2, -n.vy); n.hopY = 0; n.vy = 0; n.vx = n.vz = 0; n.sv -= hit * 1.35; n.wait = .34;
      if (floating) { SFX.plop(n, 1); ripple(n.x, n.z, 1.3); for (let k = 0; k < 12; k++) SPLASH.emit(n.x + rand(-.2, .2), PUDDLE.level + .06, n.z + rand(-.2, .2), rand(-.8, .8), rand(1, 2.2), rand(-.8, .8), .022, .7); }
      else { SFX.land(n, hit / 3); if (softAt(n.x, n.z) > .4 || U.wet.value > .4) for (let k = 0; k < 5; k++) { const a = rand(0, TAU); CRUMBS.emit(n.x + Math.cos(a) * n.r, groundHeight(n.x, n.z) + .04, n.z + Math.sin(a) * n.r, Math.cos(a) * .4, rand(.3, .8), Math.sin(a) * .4, .018, 1.2); } } }
  }
  /* ぷよぷよ（ばね） */
  const h = Math.min(dt, 1 / 30);
  for (let k = 0, steps = Math.ceil(dt / h); k < steps; k++) {
    const d = dt / steps;
    n.sv += (-(n.s - sT) * 130 - n.sv * 8.5) * d; n.s = clamp(n.s + n.sv * d, -.28, .30);
  }
  /* 向き */
  let dy = Math.atan2(Math.sin(n.yawT - n.yaw), Math.cos(n.yawT - n.yaw)); const turn = dy * Math.min(1, dt * 4.5); n.yaw += turn;
  n.roll += (n.rollT - n.roll) * (1 - Math.exp(-dt * 3.4));
  n.onBack += ((floating && n.hopY < .3 ? 1 : 0) - n.onBack) * (1 - Math.exp(-dt * 4));
  const waddle = gait * Math.sin(n.phase) * (.05 + .07 * legs), bob = gait * Math.abs(Math.cos(n.phase)) * (.02 + .025 * legs) * n.scale;
  const inch = gait ? Math.sin(n.phase * 2) * .045 * (1 - legs) : 0;
  /* 双葉と花は体に遅れてゆれる */
  const windK = ENV.weather === 2 ? 1.6 : 1;
  for (let k = 0, steps = Math.ceil(dt * 30) || 1; k < steps; k++) {
    const d = dt / steps;
    n.swv += (-n.sw * 55 - n.swv * 3.4 + (-waddle * 16 - turn * 40 + Math.sin(T * 1.7 + n.i * 2) * 1.6 * windK + Math.sin(T * 26) * shakeK * 46 - n.lean * 5)) * d; n.sw = clamp(n.sw + n.swv * d, -.7, .7);
    n.sw2v += (-n.sw2 * 50 - n.sw2v * 3.6 + (n.sv * -3.2 + Math.sin(T * 1.1 + n.i) * 1.1 * windK)) * d; n.sw2 = clamp(n.sw2 + n.sw2v * d, -.55, .55);
  }
  /* ---- 反映 ---- */
  const gy = floating || n.state === 'toShore' ? lerp(groundHeight(n.x, n.z), PUDDLE.level, smooth(.25, -.25, puddleD(n.x, n.z))) : groundHeight(n.x, n.z);
  const cy = M.height * .45, rollK = Math.abs(Math.sin(n.roll));
  const floatY = n.onBack * (Math.sin(T * 1.8 + n.i) * .018 - .02);
  M.root.position.set(n.x, gy - n.sink + n.hopY + bob + floatY + (floating && n.hopY <= 0 ? .0 : 0), n.z);
  M.root.rotation.y = n.yaw;
  const spread = rollK * .07 + (n.state === 'sleep' ? .02 : 0);
  M.root.scale.set(n.scale * n.wide * (1 + spread), n.scale * (1 - spread), n.scale * n.wide * (1 + spread));
  /* あおむけ：背中を水につけて、顔を空へ */
  M.tilt.position.y = lerp(lerp(cy, .46, rollK), .20, n.onBack);
  M.tilt.rotation.set(-1.28 * n.onBack + (gait ? .05 * legs : 0), 0, n.roll + waddle + n.lean + Math.sin(T * 20) * shakeK * .07);
  M.squash.position.y = -cy;
  const sq = n.s + inch; const xz = 1 / Math.sqrt(1 + sq); M.squash.scale.set(xz, 1 + sq, xz);
  /* 足元のやわらかい影（跳ねると薄く、もぐると消える） */
  { const e = .25, nx = (groundHeight(n.x - e, n.z) - groundHeight(n.x + e, n.z)) / (2 * e), nz = (groundHeight(n.x, n.z - e) - groundHeight(n.x, n.z + e)) / (2 * e), c = n.contact;
    const k = (1 - smooth(.02, .2, n.sink)) * (1 - clamp(n.hopY * .9, 0, .7)) * (floating ? 0 : 1); c.visible = k > .02; c.material.opacity = k;
    c.position.set(n.x, groundHeight(n.x, n.z) + .022, n.z); c.quaternion.setFromUnitVectors(_UP, _GN.set(nx, 1, nz).normalize()); c.scale.setScalar(n.r * (1.35 + n.hopY * .4)); }
  /* 手足 */
  if (legs > .02) {
    M.feet.forEach(({ g, s }) => { const b = g.userData.base, p = Math.sin(n.phase + (s > 0 ? 0 : PI)); g.position.set(b.x, b.y + Math.max(0, p) * .09 * stride + (n.hopY > 0 ? .02 : 0), b.z + (gait ? Math.cos(n.phase + (s > 0 ? 0 : PI)) * .08 * stride : 0) + n.onBack * .06); });
    M.arms.forEach(({ g, s }) => { const flap = n.hopY > 0 ? .7 : 0; g.rotation.set(gait * Math.sin(n.phase + (s > 0 ? PI : 0)) * .35, 0, g.userData.rz + s * (flap + n.onBack * .9 + Math.abs(n.s) * 1.2 + shakeK * Math.sin(T * 18) * .2)); });
  }
  M.head.rotation.set(n.sw2 * .8, 0, n.sw);
  /* まばたき */
  n.blink -= dt; if (n.blink < -.13) n.blink = rand(1.8, 6);
  const et = n.blink < 0 ? .12 : eyeT; n.eyeK += (et - n.eyeK) * Math.min(1, dt * 22);
  M.eyes.forEach(e => { e.scale.y = n.eyeK; e.userData.fill.visible = n.eyeK > .45; });
  /* 完全にもぐった子は、芽が土の上に顔を出す（原画の「生えてるのもいる」） */
  M.head.position.y = M.height - .006 + (n.deep ? .11 * smooth(n.h * .6, n.h * .98, n.sink) : 0);
  /* 土の盛り上がり */
  const show = n.sink > .03; n.mound.visible = show;
  if (show) { const k = smooth(.03, .3, n.sink), rim = Math.max(bodyR(n, Math.min(n.sink, n.h * .97)), (n.deep ? .28 : .16) * n.scale) * xz + .015; n.mound.position.set(n.x, gy - .008, n.z); n.mound.scale.set(rim, (n.deep ? .48 : .5 + rim * .9) * k, rim); n.mound.userData.cap.visible = n.deep && n.sink > n.h * .9; }
  const wet = U.wet.value > .45; n.drops.forEach(d => { d.visible = wet; if (wet) { const flower = n.G.bloom > .5; d.position.y = d === n.drops[2] ? (flower ? .29 : .17) : (flower ? .25 : .19); } });
}
/* ぶつかると、やわらかく押し合う */
function separate(dt) {
  for (let i = 0; i < NCHOS.length; i++) for (let j = i + 1; j < NCHOS.length; j++) {
    const a = NCHOS[i], b = NCHOS[j]; if (a.state === 'float' || b.state === 'float') continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .001, min = a.r + b.r; if (d >= min) continue;
    const push = Math.min((min - d) * dt * 5, .05), ux = dx / d, uz = dz / d;
    const fixed = n => ['buried', 'burrowIn', 'emerge', 'sleep'].includes(n.state) || n.sink > .03;
    const both = fixed(a) && fixed(b), wa = both ? .12 : fixed(a) ? 0 : fixed(b) ? 1 : .5, wb = both ? .12 : fixed(b) ? 0 : 1 - wa;
    a.x -= ux * push * wa * 2; a.z -= uz * push * wa * 2; b.x += ux * push * wb * 2; b.z += uz * push * wb * 2;
    if (min - d > .06) { a.sv -= dt * 1.6; b.sv -= dt * 1.6; a.swv += dt * 6; b.swv -= dt * 6; }
  }
}
/* ---------- ときどき起こる出来事 ---------- */
const EV = { t: 45, name: '' , queue: [] };
const awake = () => NCHOS.filter(n => !['buried', 'burrowIn', 'float', 'toPond', 'toShore'].includes(n.state) && n.sink < .02);
const after = (sec, fn) => EV.queue.push({ t: sec, fn });
function runEvent(name) {
  EV.name = name; const a = awake().sort(() => Math.random() - .5);
  if (name === 'allHop') a.forEach(n => { n.later = null; setState(n, 'hop', { hops: 3, to: [n.x + rand(-.3, .3), n.z + rand(-.3, .3)] }); n.wait = rand(.1, .3); });
  if (name === 'chainHop') a.forEach((n, i) => after(i * .55, () => { n.later = null; setState(n, 'hop', { hops: i ? 2 : 3 }); }));
  if (name === 'snuggle' && a.length > 1) a.slice(1, 4).forEach(n => { n.later = null; setState(n, 'approach', { mate: a[0], dur: 20 }); }), setState(a[0], 'idle', { dur: 24 });
  if (name === 'gather') { const big = NCHOS[8]; if (a.includes(big)) { setState(big, 'idle', { dur: 30 }); a.filter(n => n.g < 2 && n !== big).forEach(n => { n.later = null; setState(n, 'approach', { mate: big, dur: 22 }); }); } }
  if (name === 'sproutRow') { const cand = a.filter(n => n.g < 2.2 && !n.kind).slice(0, 3); cand.forEach((n, i) => goBurrow(n, { to: [-1.0 + i * .95, 2.9 - i * .12], deep: true, stay: 26 })); }
  if (name === 'sameDir') { const yaw = rand(-1.3, 1.3); a.forEach(n => { n.later = null; setState(n, 'idle', { dur: rand(7, 9) }); n.yawT = yaw; }); }
  if (name === 'still' && a.length) { setState(a[0], 'idle', { dur: rand(40, 60) }); a[0].later = null; }
  if (name === 'rainBurrow') a.filter(() => Math.random() < .65).forEach((n, i) => after(i * 1.3 + rand(0, 2), () => goBurrow(n, { deep: n.g < 1.3, stay: rand(40, 70) })));
}
const EVENTS = ['allHop', 'chainHop', 'snuggle', 'gather', 'sproutRow', 'sameDir', 'still'];
function updateWorld(dt, T) {
  EV.t -= dt; if (EV.t <= 0) { EV.t = rand(60, 140); runEvent(EVENTS[Math.random() * EVENTS.length | 0]); }
  for (let i = EV.queue.length - 1; i >= 0; i--) { const q = EV.queue[i]; if ((q.t -= dt) <= 0) { EV.queue.splice(i, 1); q.fn(); } }
  if (ENV.weather === 2 && EV.lastW !== 2 && EV.lastW !== undefined) after(6, () => runEvent('rainBurrow'));
  if (ENV.weather !== 2 && EV.lastW === 2) NCHOS.forEach(n => { if (n.state === 'buried') n.dur = n.t + rand(4, 22); });
  EV.lastW = ENV.weather;
  for (const n of NCHOS) {
    if (!n.kind && n.g < 3) {
      const before = Math.floor(n.g + (n.g >= 2 ? -.2 : 0)); n.g = Math.min(3, n.g + dt / (GROW.fast ? 40 : 480));
      applyGrowth(n);
      if (Math.floor(n.g + (n.g >= 2 ? -.2 : 0)) !== before || (n.g === 3 && !n.done)) { n.done = n.g === 3; for (let k = 0; k < 26; k++) after(k * .07, () => GLOW.emit(n.x + rand(-.5, .5), M0(n) + rand(0, n.h), n.z + rand(-.5, .5), rand(-.08, .08), rand(.1, .35), rand(-.08, .08), rand(.008, .02), rand(1.5, 2.8))); }
    }
    /* 遠くの子は、考える回数を減らす */
    n.skip = (n.skip + 1) % 3; n.accDt = (n.accDt || 0) + dt;
    if (camera.position.distanceToSquared(n.M.root.position) < 260 || n.skip === 0) { updateNcho(n, Math.min(n.accDt, .1), T); n.accDt = 0; }
  }
  separate(dt);
}
const M0 = n => n.M.root.position.y;
