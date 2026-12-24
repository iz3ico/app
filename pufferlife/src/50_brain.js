/* ================= 自律行動：性格は「起こりやすさ」だけを変える ================= */
const AXOS = [];
const WOOD_BALLS = [];
function buildWoodBalls() {
  for (const w of WOOD) {
    const c = new THREE.CatmullRomCurve3(w.pts.map(p => V3(...p))), n = Math.ceil(c.getLength() / .45);
    for (let i = 0; i <= n; i++) WOOD_BALLS.push({ p: c.getPointAt(i / n), r: lerp(w.r[0], w.r[1], i / n) });
  }
}
const ROOM = { x0: -6.6, x1: 6.6, z0: -6.0, z1: 2.2 };
/* 目的地が流木の中なら、外へ出す */
function outOfWood(v, a) {
  for (let n = 0; n < 2; n++) for (const w of WOOD_BALLS) {
    const dx = v.x - w.p.x, dy = v.y - w.p.y, dz = v.z - w.p.z, l = Math.hypot(dx, dy, dz), m = w.r + a.size * 1.05;
    if (l < m) { const h = Math.hypot(dx, dz) || .01, k = (m - l) + .05; v.x += dx / h * k; v.z += (Math.abs(dz) < .2 ? 1 : dz / h) * k; }
  }
  return v;
}
const inRoom = (v, a) => { outOfWood(v, a); v.x = clamp(v.x, ROOM.x0, ROOM.x1); v.z = clamp(v.z, ROOM.z0, ROOM.z1); v.y = clamp(v.y, floorHeight(v.x, v.z) + a.belly, TANK.H - .95 * a.size - .1); return v; };
/* おなかを置く高さ：体の下の何点かを見て決める */
function seatHeight(a, x, z, yaw) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), s = a.size;
  let h = floorHeight(x, z);
  for (const [f, r, drop] of [[.6, 0, .1], [-.75, 0, .14], [0, .55, .16], [0, -.55, .16]])
    h = Math.max(h, floorHeight(x + fx * f * s + fz * r * s, z + fz * f * s - fx * r * s) - drop * s);
  return h + a.belly;
}
/* 休むのにちょうどいい、平らな場所 */
function restSpot(a, cx, cz, rad) {
  let best = null, bs = 1e9;
  for (let i = 0; i < 14; i++) {
    const x = clamp(cx + rand(-rad, rad), ROOM.x0 + 1, ROOM.x1 - 1), z = clamp(cz + rand(-rad, rad), ROOM.z0 + 1, ROOM.z1 - .2);
    const h = floorHeight(x, z), e = a.size * .7;
    let s = Math.abs(floorHeight(x + e, z) - h) + Math.abs(floorHeight(x - e, z) - h) + Math.abs(floorHeight(x, z + e) - h) + Math.abs(floorHeight(x, z - e) - h);
    for (const o of AXOS) if (o !== a) s += Math.max(0, a.radius + o.radius - Math.hypot(o.pos.x - x, o.pos.z - z)) * 3;
    for (const w of WOOD_BALLS) if (w.p.y < 1.6) s += Math.max(0, w.r + a.radius - Math.hypot(w.p.x - x, w.p.z - z)) * 2;
    for (const w of WOOD_BALLS) if (w.p.y >= 1.6 && w.p.y < h + 2.2) s += Math.max(0, w.r + a.radius * .8 - Math.hypot(w.p.x - x, w.p.z - z));
    if (s < bs) { bs = s; best = V3(x, h + a.belly, z); }
  }
  return best;
}
const roomPoint = (a, far) => inRoom(V3(clamp(a.pos.x + rand(-5, 5) * far, -4.4, 4.4), rand(.8, 3.6), clamp(lerp(a.pos.z, -.8, .5) + rand(-2.8, 2.8) * far, -4.6, 1.4)), a);
const others = a => AXOS.filter(o => o !== a);
function roamPoint(a, far = 1) {
  let best = null, bs = -1;
  for (let i = 0; i < 4; i++) {
    const p = roomPoint(a, far);
    let s = 9; for (const o of others(a)) s = Math.min(s, p.distanceTo(o.pos), o.b && o.b.goal ? p.distanceTo(o.b.goal) : 9);
    if (s > bs) { bs = s; best = p; }
  }
  return best;
}
function friendFor(a) {
  const list = others(a).map(o => ({ o, w: (1.2 - (o.def.per.loner || 0) * .8) / (1 + o.pos.distanceTo(a.pos) * .25) * (o.b.state === 'sleep' ? .5 : 1) }));
  let r = rand(list.reduce((s, e) => s + e.w, 0));
  for (const e of list) if ((r -= e.w) <= 0) return e.o;
  return list[0].o;
}
/* 相手のとなりの位置（side: 左右, back: うしろ） */
function besidePoint(a, o, side, back = 0, up = 0) {
  const r = (a.radius + o.radius) * .9, c = Math.cos(o.yaw), s = Math.sin(o.yaw);
  return inRoom(V3(o.pos.x + c * side * r - s * back * r, o.pos.y + up, o.pos.z - s * side * r - c * back * r), a);
}
function start(a, state, o = {}) {
  const b = a.b, per = a.def.per;
  a.posed = false; b.state = state; b.time = 0; b.goal = null; b.face = null; b.phase = 0; b.friend = o.friend || null;
  b.speed = .42 * per.speed; a.resting = false; a.sleeping = false; a.pawT = .14;
  switch (state) {
    case 'swim': b.goal = o.goal || roamPoint(a, per.curious); b.dur = 20; b.speed = rand(.34, .62) * per.speed * (o.fast || 1); break;
    case 'float': b.dur = rand(5, 14); b.face = a.yaw + rand(-.4, .4); b.base = a.pos.y; break;
    case 'turn': b.dur = rand(4, 7); b.face = a.yaw + rand(1.2, 2.8) * pick([-1, 1]); b.base = a.pos.y; break;
    case 'wiggle': b.dur = rand(3, 6); a.pawT = .5; b.base = a.pos.y; b.face = a.yaw; break;
    case 'sink': b.goal = restSpot(a, a.pos.x, a.pos.z, 1.2); b.dur = 16; b.speed = .2; break;
    case 'rise': b.goal = inRoom(V3(a.pos.x + rand(-1, 1), a.pos.y + rand(1.2, 2.8), a.pos.z + rand(-.8, .8)), a); b.dur = 14; b.speed = .25; break;
    case 'rest': case 'sleep': b.goal = o.goal || restSpot(a, a.pos.x, lerp(a.pos.z, -1.2, .35), 2.4); b.dur = 30; b.stay = o.stay || (state === 'sleep' ? rand(30, 70) : rand(10, 28)) * per.rest; b.face = o.face ?? null; break;
    case 'approach': b.friend = o.friend || friendFor(a); b.dur = 22; b.side = pick([-1, 1]); b.speed = .45 * per.speed; break;
    case 'follow': b.friend = o.friend || friendFor(a); b.dur = rand(10, 22); b.side = rand(-.5, .5); break;
    case 'hide': { const h = o.spot || pick(HIDES); b.goal = restSpot(a, h[0], h[1], .5); b.dur = 30; b.stay = rand(12, 26); b.face = Math.atan2(-b.goal.x, 6 - b.goal.z) + rand(-.6, .6); break; }
    case 'peek': b.goal = restSpot(a, a.pos.x + rand(-1.5, 1.5), a.pos.z + rand(-1, 1), 1); b.goal.y += .28; b.dur = 14; b.speed = .3; break;
    case 'look': b.dur = rand(3.5, 7); b.base = a.pos.y; b.face = a.yaw + rand(-.3, .3); break;
    case 'zig': b.goal = roamPoint(a, .6); b.dur = 3.5; b.speed = rand(.9, 1.25) * per.speed; a.yawV += rand(-1.4, 1.4); break;
    case 'gaze': b.dur = o.stay || rand(20, 40); b.face = o.face ?? a.yaw; b.base = a.pos.y; break;
  }
}
function think(a) {
  const per = a.def.per, tired = a.tired, onFloor = a.pos.y - seatHeight(a, a.pos.x, a.pos.z, a.yaw) < .35;
  if (rand() < .05) return start(a, 'zig');
  const w = {
    peek: onFloor ? 0 : .55, float: 2.0, swim: 2.3 * per.swim * (1.15 - tired * .7), turn: .5, wiggle: .7,
    rest: .7 * per.rest * (.35 + tired * 1.7), sleep: per.sleep * (tired > .55 ? 1.5 : .08),
    approach: .85 * per.social, follow: .25 * per.social, hide: .3 * per.curious,
    sink: onFloor ? 0 : .45, rise: onFloor ? .7 * per.swim : .25,
  };
  if (a.b.state in w) w[a.b.state] *= .25;                           // おなじことは続けにくい
  let r = rand(Object.values(w).reduce((s, v) => s + v, 0));
  for (const [k, v] of Object.entries(w)) if ((r -= v) <= 0) return start(a, k);
  start(a, 'float');
}

const _d = V3(), _v = V3();
/* ふくらんでいる間：泳ぐのをやめて、ゆっくりただよう */
function driftStep(a, dt, t) {
  a.resting = false; a.sleeping = false;
  const early = a.puff.phase === 'notice';
  a.yawV = damp(a.yawV, early ? 0 : Math.sin(t * .29 + a.ph) * .11, early ? 9 : 1.1, dt);
  a.yaw = wrapA(a.yaw + a.yawV * dt);
  const k = early ? 8 : .7;
  a.vel.x = damp(a.vel.x, early ? 0 : Math.sin(t * .23 + a.ph * 3) * .055, k, dt);
  a.vel.z = damp(a.vel.z, early ? 0 : Math.cos(t * .19 + a.ph) * .04, k, dt);
  a.vel.y = damp(a.vel.y, early ? 0 : Math.sin(t * .62 + a.ph) * .05 + .012, early ? 8 : 1.2, dt);
  a.pos.addScaledVector(a.vel, dt);
  const seat = seatHeight(a, a.pos.x, a.pos.z, a.yaw) + .05;
  if (a.pos.y < seat) { a.pos.y = damp(a.pos.y, seat, 6, dt); if (a.vel.y < 0) a.vel.y = 0; }
  a.pitch = damp(a.pitch, -.05 + Math.sin(t * .8 + a.ph) * .055, 1.8, dt);
  a.roll = damp(a.roll, Math.sin(t * .57 + a.ph * 2) * .09, 1.8, dt);
}
function brainStep(a, dt, t) {
  if (a.puffed) return driftStep(a, dt, t);
  const b = a.b; b.time += dt;
  let goal = b.goal, speed = b.speed, face = b.face, hold = false;
  if (b.friend && (b.state === 'approach' || b.state === 'pair' || b.state === 'follow')) {
    const o = b.friend;
    if (b.state === 'follow') { goal = besidePoint(a, o, b.side, 1.15); speed = clamp(a.pos.distanceTo(goal) * .35, 0, .7 * a.def.per.speed); if (a.pos.distanceTo(goal) < .35) { goal = null; face = o.yaw; } }
    else if (b.state === 'approach') {
      if (b.phase === 0) {
        goal = besidePoint(a, o, b.side, -.25);
        if (a.pos.distanceTo(goal) < .6) { b.phase = 1; b.t2 = 0; }
      } else {   // 鼻先をそっと近づける
        b.t2 += dt; face = Math.atan2(o.pos.x - a.pos.x, o.pos.z - a.pos.z);
        _d.subVectors(o.pos, a.pos); const len = _d.length();
        goal = len > (a.radius + o.radius) * .82 && b.t2 < 3.5 ? _v.copy(o.pos) : null; speed = .16;
        if (o.b.state === 'float' || o.b.state === 'turn') o.b.face = Math.atan2(a.pos.x - o.pos.x, a.pos.z - o.pos.z);
        if (b.t2 > 4) {
          const together = rand(), who = b.friend, side = b.side;
          if (together < .35 && who.b.state !== 'sleep' && who.b.state !== 'rest') {          // ならんで泳ぐ
            const g = roamPoint(who); start(who, 'swim', { goal: g }); start(a, 'follow', { friend: who }); a.b.side = side * 1.0;
          } else { start(a, 'pair', { friend: who }); a.b.side = side; a.b.dur = rand(8, 18); }  // そばにいる
          return;
        }
      }
    } else {   // pair：となりで同じ向き
      goal = besidePoint(a, o, b.side, 0); speed = clamp(a.pos.distanceTo(goal) * .25, 0, .3); face = o.yaw;
      if (a.pos.distanceTo(goal) < .4) goal = null;
      if (o.resting && a.pos.y - seatHeight(a, a.pos.x, a.pos.z, a.yaw) < .9) { a.resting = true; goal = null; }
      else a.resting = false;
    }
  }
  if (b.state === 'rest' || b.state === 'sleep' || b.state === 'hide') {
    if (b.phase === 0) {
      if (a.pos.distanceTo(b.goal) < .28 || b.time > b.dur) { b.phase = 1; b.t2 = 0; b.goal.copy(a.pos); }
      else face = null;
    }
    if (b.phase === 1) {
      b.t2 += dt; goal = null; hold = true;
      a.resting = true; a.sleeping = b.state === 'sleep' && b.t2 > 5;
      if (b.t2 > b.stay) return think(a);
    }
    speed *= .9;
  } else if (b.state === 'sink') {
    if (a.pos.distanceTo(b.goal) < .3) return start(a, 'rest', { goal: b.goal.clone() });
  } else if (b.state === 'peek') {
    if (a.pos.distanceTo(b.goal) < .4 || b.time > b.dur) return start(a, 'look');
  } else if (b.state === 'swim' || b.state === 'rise' || b.state === 'zig') {
    if (a.pos.distanceTo(b.goal) < .7 || b.time > b.dur) return think(a);
  } else if (b.time > b.dur) return think(a);
  if (b.state === 'approach' && b.time > b.dur) return think(a);
  if (b.state === 'wiggle') face = b.face + Math.sin(t * 2.2 + a.ph) * .3;

  /* ---- 体を動かす：急には曲がれないし、急には止まれない ---- */
  let fwd = 0, vy = 0, wantYaw = face;
  if (goal) {
    _d.subVectors(goal, a.pos);
    const h = Math.hypot(_d.x, _d.z);
    if (h > .15) wantYaw = Math.atan2(_d.x, _d.z);
    const diff = wantYaw === null ? 0 : wrapA(wantYaw - a.yaw);
    fwd = Math.min(speed, h * .5) * Math.max(.08, Math.cos(Math.min(1.5, Math.abs(diff))));
    vy = clamp(_d.y * .45, -.36, .36);
  }
  const dy = wantYaw === null ? 0 : wrapA(wantYaw - a.yaw);
  const maxR = a.resting ? .45 : b.state === 'zig' ? 2.6 : .95;
  a.yawV = damp(a.yawV, clamp(dy * 1.1, -maxR, maxR), 2.2, dt);
  a.yaw = wrapA(a.yaw + a.yawV * dt);
  /* ひと掻きごとに少し進みが強まる */
  const stroke = 1 + Math.sin(a.tailPh * 1.0) * .14;
  const k = goal ? 1.3 : .8;
  a.vel.x = damp(a.vel.x, Math.sin(a.yaw) * fwd * stroke, k, dt);
  a.vel.z = damp(a.vel.z, Math.cos(a.yaw) * fwd * stroke, k, dt);
  let ty = vy;
  if (!goal && !a.resting && b.base !== undefined && (b.state === 'float' || b.state === 'turn' || b.state === 'wiggle' || b.state === 'gaze' || b.state === 'look'))
    ty = (b.base + Math.sin(t * .75 + a.ph) * .11 - a.pos.y) * .7;
  if (a.resting) ty = -.3;
  a.vel.y = damp(a.vel.y, ty, 1.6, dt);
  a.pos.addScaledVector(a.vel, dt);
  /* 床・石 */
  const seat = seatHeight(a, a.pos.x, a.pos.z, a.yaw);
  const ahead = a.vel.lengthSq() > .01 ? floorHeight(a.pos.x + a.vel.x * 2.2, a.pos.z + a.vel.z * 2.2) + a.belly : 0;
  if (ahead > a.pos.y) a.pos.y += Math.min(ahead - a.pos.y, dt * .5);
  if (a.pos.y < seat) { a.pos.y = damp(a.pos.y, seat, 5, dt); if (a.vel.y < 0) a.vel.y *= .8; }
  /* ゆれ・傾き */
  const sp = Math.hypot(a.vel.x, a.vel.z);
  a.pitch = damp(a.pitch, a.resting ? -.06 : b.state === 'look' ? .42 : clamp(-a.vel.y * .7, -.3, .3) + Math.sin(t * .63 + a.ph * 2) * .035, 2, dt);
  a.roll = damp(a.roll, a.resting ? 0 : -a.yawV * .2 * clamp(sp * 2.5, .25, 1) + Math.sin(t * .81 + a.ph) * .03 + Math.sin(a.tailPh) * sp * .07, 3, dt);
  a.tired = clamp(a.tired + dt * (a.resting ? (a.sleeping ? -.02 : -.012) : sp * .012 + .0022), 0, 1);
}

/* 体どうし・流木・ガラスからは、やわらかく離れる */
function separate(dt) {
  for (let i = 0; i < AXOS.length; i++) {
    const a = AXOS[i];
    for (let j = i + 1; j < AXOS.length; j++) {
      const o = AXOS[j];
      _d.subVectors(o.pos, a.pos); _d.y *= 1.35;
      const len = _d.length(), min = (a.radius + o.radius) * .92;
      if (len >= min || len < 1e-4) continue;
      const wa = a.resting ? .18 : a.puffed ? .35 : 1, wo = o.resting ? .18 : o.puffed ? .35 : 1, push = (min - len) * Math.min(1, dt * 2.6) / (wa + wo);
      _d.multiplyScalar(1 / len); _d.y /= 1.35;
      a.pos.addScaledVector(_d, -push * wa); o.pos.addScaledVector(_d, push * wo);
    }
    for (const w of WOOD_BALLS) {
      _d.subVectors(a.pos, w.p); const len = _d.length(), min = w.r + a.size * .95;
      if (len < min && len > 1e-4) a.pos.addScaledVector(_d, (min - len) / len * Math.min(1, dt * 7));
    }
    a.pos.x = clamp(a.pos.x, ROOM.x0, ROOM.x1); a.pos.z = clamp(a.pos.z, ROOM.z0, ROOM.z1); a.pos.y = Math.min(a.pos.y, TANK.H - .95 * a.size);
  }
}

/* ときどき起こる小さな出来事 */
const Events = {
  t: rand(28, 50), last: '',
  run(name) {
    const awake = AXOS.filter(a => a.b.state !== 'sleep' && !a.puffed);
    if (!awake.length) return;
    const one = pick(awake), some = awake.slice().sort(() => rand() - .5).slice(0, 3);
    if (name === 'dash') start(one, 'swim', { goal: inRoom(V3(-Math.sign(one.pos.x || 1) * rand(2, 5.5), rand(1.5, 4.2), rand(-4, 2)), one), fast: 2.1 });
    if (name === 'rise') AXOS.filter(a => a.resting && a.b.state !== 'sleep').concat(some).slice(0, 3).forEach(a => start(a, 'rise'));
    if (name === 'peek') start(one, 'hide', { spot: pick(HIDES) });
    if (name === 'line') { const g = inRoom(V3(rand() < .5 ? -5 : 5, rand(1.8, 3.6), rand(-3, 1)), one); start(one, 'swim', { goal: g }); some.filter(a => a !== one).forEach((a, i) => { start(a, 'follow', { friend: i ? some[0] : one }); a.b.dur = 26; }); }
    if (name === 'squeeze') start(one, 'hide', { spot: pick([[-1.6, -4.0], [-2.9, -3.5], [4.6, -.9]]) });
    if (name === 'cuddle') { const host = AXOS.find(a => a.resting); if (host) { const a = pick(others(host).filter(o => o.b.state !== 'sleep' && !o.puffed)); if (a) { const g = besidePoint(a, host, pick([-1, 1])); g.y = seatHeight(a, g.x, g.z, host.yaw); start(a, 'rest', { goal: g, face: host.yaw, stay: rand(18, 35) }); } } }
    if (name === 'gaze') start(one, 'gaze', { face: Math.atan2(-one.pos.x, 9 - one.pos.z) });
    if (name === 'flock') { const yaw = rand(-1.3, 1.3); some.forEach(a => start(a, 'gaze', { face: yaw + rand(-.12, .12), stay: rand(9, 16) })); }
    this.last = name;
  },
  step(dt) {
    this.t -= dt; if (this.t > 0) return;
    this.t = rand(25, 70);
    this.run(pick(['dash', 'rise', 'peek', 'line', 'squeeze', 'cuddle', 'gaze', 'flock'].filter(n => n !== this.last)));
  },
};
