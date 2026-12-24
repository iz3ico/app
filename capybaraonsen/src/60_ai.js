/* ---------- カピバラたちの暮らし：それぞれ別の時計で、ほとんど何もしない ---------- */
const CAPYS = [];
//              x     z     向き  大きさ  個性
const SEATS = [
  { x: -2.35, z: .45,  yaw: .30,  size: 1.22, body: 0xdaa374, dark: 0x87675a, muzzle: 1.02, tilt: 1.0, yuzu: true },
  { x: -.62,  z: -1.05, yaw: .12, size: 1.34, body: 0xd49a6c, dark: 0x806055, muzzle: 1.05, tilt: .7 },
  { x: .72,   z: -.82, yaw: -.22, size: 1.14, body: 0xe0ae80, dark: 0x8e6e62, muzzle: .96, tilt: 1.3, yuzu: true },
  { x: 2.45,  z: .45,  yaw: -.48, size: 1.20, body: 0xcb9266, dark: 0x795b50, muzzle: 1.0, tilt: .9 },
  { x: .28,   z: 1.38, yaw: .10,  size: .80,  body: 0xe6b88c, dark: 0x957466, muzzle: .93, tilt: 1.1, yuzu: true },
  { x: 5.0,   z: .72,  yaw: -.55, size: 1.10, body: 0xdba676, dark: 0x85655a, muzzle: 1.0, tilt: 1.15, land: true },
  { x: -3.85, z: 2.78, yaw: .62,  size: 1.00, body: 0xd59e70, dark: 0x826258, muzzle: 1.04, tilt: .8, land: true, yuzu: true },
];
// 出入りするときの通り道：水の中の席 → ふちの手前 → ふちの上 → 陸の席
function routeFor(i) {
  const s = SEATS[i];
  if (s.land) { const toDeck = s.x > 0; return toDeck ? { water: [3.0, 1.55], edge: [4.12, 1.45], wyaw: -.6 } : { water: [-2.85, 1.55], edge: [-3.55, 2.25], wyaw: .45 }; }
  return null;
}
function landHeight(c) { return c.seat.x > 3 ? DECK.y : .37; }
const waterY = size => -.34 * size;
function buildCapys() {
  yuzuInit();
  SEATS.forEach((s, i) => {
    const c = makeCapy(s); c.seat = s; c.i = i; c.onLand = !!s.land; c.route = routeFor(i);
    c.pos = V3(s.x, c.onLand ? landHeight(c) : waterY(s.size), s.z); c.yaw = s.yaw; c.homeYaw = s.yaw;
    c.u.uWet.value = c.onLand ? .0 : 1;
    if (s.yuzu) c.yuzu = makeYuzu(.145 * Math.min(1.1, s.size), true);
    c.t = { blink: rand(1, 6), act: rand(2, 14), ripple: rand(0, 2), ear: rand(3, 15), breath: rand(0, 6), breathRate: rand(1.25, 1.75) };
    c.state = 'idle'; c.st = 0; c.dur = rand(4, 16); c.blinkP = 0;
    c.g = { eye: 1, twist: 0, nod: 0, lean: 0, sq: 1, sleep: 0 };   // 目標値
    CAPYS.push(c);
  });
  CAPYS[1].next = 'sleep';
  travel.next = rand(35, 55);
}
const travel = { next: 40, who: null };
const ACTS = [['idle', 34], ['sleep', 24], ['look', 16], ['yawn', 6], ['nose', 9], ['lean', 8], ['wiggle', 5], ['gaze', 8]];
function pickAct(c) {
  if (c.next) { const n = c.next; delete c.next; return n; }
  let tot = 0; for (const a of ACTS) tot += a[1]; let r = Math.random() * tot; for (const a of ACTS) { r -= a[1]; if (r <= 0) return a[0]; } return 'idle';
}
function neighbor(c) {
  let best = null, bd = 9; for (const o of CAPYS) { if (o === c || o.onLand !== c.onLand) continue; const d = o.pos.distanceTo(c.pos); if (d < bd) { bd = d; best = o; } }
  return best && bd < (c.size + best.size) * .95 ? best : null;
}
function startAct(c, name) {
  const g = c.g; c.state = name; c.st = 0;
  Object.assign(g, { eye: 1, twist: 0, nod: 0, lean: 0, sq: 1, sleep: 0 });
  if (name === 'idle') { c.dur = rand(7, 26); g.eye = Math.random() < .25 ? .55 : 1; }
  if (name === 'sleep') { c.dur = rand(12, 42); g.eye = 0; g.sleep = 1; g.nod = rand(.03, .12); g.sq = rand(.965, .985); }
  if (name === 'look') { c.dur = rand(4, 9); g.eye = 1.75; g.twist = rand(.22, .5) * (Math.random() < .5 ? -1 : 1); g.nod = rand(-.07, .04); }
  if (name === 'gaze') { c.dur = rand(4, 10); g.eye = 1.85; g.nod = rand(-.1, -.02); }
  if (name === 'yawn') { c.dur = 3.4; }
  if (name === 'nose') { c.dur = rand(1.4, 2.8); }
  if (name === 'wiggle') { c.dur = 2.2; g.eye = .0; }
  if (name === 'lean') { const o = neighbor(c); if (!o) return startAct(c, 'sleep'); c.dur = rand(14, 34); g.eye = 0; g.sleep = 1;
    const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, side = Math.cos(c.yaw) * dx - Math.sin(c.yaw) * dz;   // 自分から見た右が＋
    g.lean = side > 0 ? .17 : -.17; c.leanOn = o; }
}
/* 出入り */
function startTravel(c) {
  const R = c.route, entering = c.onLand;
  const land = V3(c.seat.x, landHeight(c), c.seat.z), edge = V3(R.edge[0], 0, R.edge[1]), water = V3(R.water[0], waterY(c.size), R.water[1]);
  const rimY = R.edge[0] > 3 ? DECK.y : .42; edge.y = rimY;
  const pts = entering ? [land, edge, water] : [water, edge, land];
  c.trip = { pts, seg: 0, k: 0, entering }; c.state = 'travel'; c.st = 0; travel.who = c;
  Object.assign(c.g, { eye: 1.6, twist: 0, nod: 0, lean: 0, sq: 1, sleep: 0 });
}
function stepTravel(c, dt) {
  const tr = c.trip, a = tr.pts[tr.seg], b = tr.pts[tr.seg + 1];
  const dx = b.x - a.x, dz = b.z - a.z, want = Math.atan2(dx, dz);
  let d = Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw));
  c.yaw += clamp(d, -dt * 1.5, dt * 1.5);
  if (Math.abs(d) > .35 && tr.k === 0) { c.u.uWalk.value += (.6 - c.u.uWalk.value) * dt * 4; c.B.w += dt * 8; return; }
  const hop = (a.y < 0) !== (b.y < 0);
  const len = Math.hypot(dx, dz) || 1, speed = hop ? .5 : (a.y < 0 || b.y < 0 ? .42 : .55);
  tr.k = Math.min(1, tr.k + dt * speed / len);
  const k = tr.k;
  c.pos.set(lerp(a.x, b.x, k), 0, lerp(a.z, b.z, k));
  if (hop) { const up = b.y > a.y; c.pos.y = lerp(a.y, b.y, up ? smooth(0, .75, k) : smooth(.25, 1, k)) + Math.sin(k * PI) * .14; }
  else c.pos.y = lerp(a.y, b.y, k);
  c.B.w += dt * 9; c.u.uWalk.value += (1 - c.u.uWalk.value) * dt * 4;
  const submerged = c.pos.y < -.06;
  if (submerged !== !!tr.sub) { if (tr.sub !== undefined) { drop(c.pos.x, c.pos.z, -.11, c.size * .55); SFX.plop(c, submerged ? 1 : .6); } tr.sub = submerged; }
  if (k >= 1) { tr.seg++; tr.k = 0; if (tr.seg >= tr.pts.length - 1) {
      c.onLand = !tr.entering; c.homeYaw = tr.entering ? c.route.wyaw : c.seat.yaw; c.trip = null; travel.who = null; travel.next = rand(55, 130); startAct(c, 'idle'); c.dur = rand(6, 14); } }
}
const _p = V3(), TOP = V3(0, .995, .0);
function updateCapys(dt, t) {
  travel.next -= dt;
  if (travel.next <= 0 && !travel.who) { const list = CAPYS.filter(c => c.route && c.state !== 'yawn'); if (list.length) startTravel(list[Math.random() * list.length | 0]); else travel.next = 10; }
  for (const c of CAPYS) {
    const tm = c.t, g = c.g; c.st += dt;
    if (c.state === 'travel') stepTravel(c, dt);
    else { if (c.st > c.dur && !c.hold) startAct(c, pickAct(c)); c.u.uWalk.value *= Math.exp(-dt * 5);
      const hy = c.lookYaw ?? c.homeYaw + (c.viewTurn || 0), yd = Math.atan2(Math.sin(hy - c.yaw), Math.cos(hy - c.yaw)), tr = c.hold ? c.turnRate : .5; c.yaw += clamp(yd, -dt * tr, dt * tr);
      const ty = c.onLand ? landHeight(c) : waterY(c.size); c.pos.y += (ty - c.pos.y) * Math.min(1, dt * 2); }
    // あくび・鼻・ぷるぷる
    let yawn = 0, nose = 0, nod = g.nod, sq = g.sq, eye = g.eye, twist = g.twist;
    if (c.state === 'yawn') { const k = c.st / c.dur; yawn = smooth(.08, .34, k) * (1 - smooth(.66, .9, k)); eye = 1 - yawn * 1.2; nod = -.16 * yawn; sq = 1 + .045 * yawn; if (!c.yawned && k > .12) { c.yawned = true; SFX.yawn(c); } }
    else c.yawned = false;
    if (c.state === 'nose') nose = Math.sin(c.st * 17) * (.6 + .4 * Math.sin(c.st * 3));
    else if (c.state === 'idle' && Math.sin(t * .37 + c.i * 2.3) > .93) nose = Math.sin(c.st * 15) * .5;
    if (c.state === 'wiggle') { const k = c.st / c.dur, w = Math.sin(c.st * 19) * (1 - k); twist = w * .11; sq = 1 + w * .02; if (!c.wg) { c.wg = 1; SFX.squeak(c); } if (!c.onLand && Math.random() < dt * 9) drop(c.pos.x + rand(-.4, .4), c.pos.z + rand(-.4, .4), .035, .2); }
    else c.wg = 0;
    // まばたき
    tm.blink -= dt; if (tm.blink <= 0) { c.blinkP = 1e-3; tm.blink = rand(2.5, 9) * (Math.random() < .14 ? .12 : 1); }
    let blink = 0; if (c.blinkP > 0) { c.blinkP += dt; blink = Math.sin(clamp(c.blinkP / .3, 0, 1) * PI); if (c.blinkP > .3) c.blinkP = 0; }
    const F = c.F, k3 = 1 - Math.exp(-dt * 3.2), k1 = 1 - Math.exp(-dt * 1.3);
    c.eyeV = c.eyeV ?? 1; c.eyeV += (eye - c.eyeV) * (c.state === 'yawn' ? 1 : k3);
    F.x = Math.max(0, c.eyeV * (1 - blink)); F.y = Math.max(yawn, c.mouth || 0); F.z = nose; F.w = g.sleep * (1 - clamp(F.x, 0, 1));
    // 呼吸・首・もたれ
    tm.breath += dt * tm.breathRate * (c.state === 'sleep' || c.state === 'lean' ? .72 : 1);
    c.A.x = Math.sin(tm.breath);
    c.A.z += (twist - c.A.z) * (c.state === 'wiggle' ? 1 : k1); c.A.w += (nod - c.A.w) * (c.state === 'yawn' ? k3 : k1); c.A.y += (sq - c.A.y) * (c.state === 'wiggle' ? 1 : k3);
    c.B.x += (g.lean - c.B.x) * k1 * .6;
    // 耳
    tm.ear -= dt; if (tm.ear <= 0) { c.earT = 0; c.earS = Math.random() < .5 ? 'y' : 'z'; tm.ear = rand(4, 19); }
    c.B.y = c.B.z = 0; if (c.earT !== undefined) { c.earT += dt; const e = Math.sin(c.earT * 24) * Math.exp(-c.earT * 4.5) * .55; c.B[c.earS] = e; if (c.earT > 1) c.earT = undefined; }
    // たまに小さな声
    if ((c.state === 'gaze' || c.state === 'look') && c.st - dt < 1.2 && c.st >= 1.2 && Math.random() < .3) SFX.squeak(c);
    // 置き場所：ゆらゆら
    const bob = c.onLand || c.state === 'travel' ? 0 : Math.sin(t * .8 + c.i * 1.9) * .013 + c.A.x * .006;
    let jump = 0; if (c.jt !== undefined) { c.jt += dt; const k = c.jt / .55; if (k < 1) jump = Math.sin(k * PI) * c.jh; else { c.jt = undefined; if (!c.onLand) { drop(c.pos.x, c.pos.z, -.1, c.size * .6); SFX.plop(c, .7); } } }
    c.root.position.set(c.pos.x, c.pos.y + bob + jump, c.pos.z);
    c.root.rotation.y = c.yaw;
    c.root.rotation.z = Math.sin(c.B.w) * .09 * c.u.uWalk.value + (c.onLand ? 0 : Math.sin(t * .55 + c.i) * .012);
    const inWater = c.root.position.y < -.05;
    c.u.uWet.value += ((inWater ? 1 : 0) - c.u.uWet.value) * dt * (inWater ? 3 : .06);
    // 波紋
    if (inWater) { tm.ripple -= dt; if (tm.ripple <= 0) { const moving = c.state === 'travel'; tm.ripple = moving ? .24 : TAU / tm.breathRate / 2; const a = rand(0, TAU);
          drop(c.pos.x + Math.cos(a) * c.size * .45, c.pos.z + Math.sin(a) * c.size * .45, moving ? -.05 : (c.state === 'sleep' ? .011 : .017), moving ? .34 : .24); } }
    // 頭の柚子
    if (c.yuzu) { c.root.updateMatrixWorld(); deformPoint(TOP, c, _p); c.body.localToWorld(_p); const r = .145 * Math.min(1.1, c.size);
      c.yuzu.position.copy(_p); c.yuzu.position.y += r * .78; c.yuzu.rotation.set(c.A.w * .8, c.yaw + c.A.z + c.i, c.root.rotation.z - c.B.x * 1.3 + Math.sin(t * 1.1 + c.i) * .025); }
  }
}
