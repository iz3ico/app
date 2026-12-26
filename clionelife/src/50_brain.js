/* ================= 行動AI：性格・場所・仲間・時間で次の行動を選ぶ。天使の輪とめずらしい出来事 ================= */
const M = [];                                    // すべてのクリオネ
const active = () => M.filter(m => m.on);
const LIM = { x: 6.8, z0: -9.0, z1: 3.0, top: 5.2 };      // x は画面の形で変える
const floorY = (x, z, m) => floorHeight(x, z) + 1.28 * m.size;          // しっぽの先が砂につかない高さ
const inBounds = p => { p.x = clamp(p.x, -LIM.x, LIM.x); p.z = clamp(p.z, LIM.z0, LIM.z1); p.y = Math.min(p.y, LIM.top); return p; };
const randPoint = (lo = 1.3, hi = 4.6) => V3(rand(-LIM.x, LIM.x) * .9, rand(lo, hi), rand(-7, 2.2));
const near = (m, r = 99, f = () => true) => active().filter(o => o !== m && o.pos.distanceTo(m.pos) < r && f(o)).sort((a, b) => a.pos.distanceToSquared(m.pos) - b.pos.distanceToSquared(m.pos));
/* 岩の上でない、平らな砂地を探す */
function flatSpot(cx, cz, r, need = 1) {
  for (let i = 0; i < 40; i++) {
    const x = clamp(cx + rand(-r, r), -LIM.x * .85, LIM.x * .85), z = clamp(cz + rand(-r, r), -8, 1.8);
    let ok = true; for (let k = 0; k < 17 && ok; k++) { const a = k * .785, q = k ? (k > 8 ? need : need * .55) : 0, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; if (floorHeight(px, pz) - sandH(px, pz) > .09) ok = false; }
    if (ok) return V3(x, 0, z);
  }
  return V3(rand(-1.5, 1.5), 0, rand(-2, .5));
}
const faceTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const faceCam = m => faceTo(m.pos, camera.position);

/* 行動の一覧。label は画面に出る言葉。pose の amp:はばたきの大きさ spd:速さ lift:羽の角度 sweep:前後 */
const ACT = {
  float: { label: 'ふわふわ浮いている', dur: [7, 14],
    enter(m) { m.goal.copy(m.pos).add(V3(rand(-1.2, 1.2), rand(-.6, .8), rand(-1, 1))); m.goal.y = clamp(m.goal.y, 1.4, 4.8); inBounds(m.goal); m.yawT = rand() < .65 ? faceCam(m) + rand(-.6, .6) : m.yaw + rand(-1, 1); },
    pose: { amp: .34, spd: 1.5 }, speed: .28,
    update(m) { m.rollT = m.lean * .6; } },
  swim: { label: '羽をぱたぱた泳いでいる', dur: [9, 18],
    enter(m) { m.goal.copy(randPoint()); },
    pose: { amp: .55, spd: 3.0, tail: .22 }, speed: .95, face: true,
    update(m) { if (m.pos.distanceTo(m.goal) < .7) m.go('float'); } },
  rise: { label: 'すーっと上へのぼっている', dur: [7, 11],
    enter(m) { m.goal.set(m.pos.x + rand(-1, 1), rand(3.8, 5.0), m.pos.z + rand(-1, 1)); inBounds(m.goal); m.yawT = faceCam(m) + rand(-1, 1); },
    pose: { amp: .5, spd: 2.8, tail: .08 }, speed: .75,
    update(m) { m.rollT = m.lean * .25; if (m.pos.distanceTo(m.goal) < .5) m.go('float'); } },
  sink: { label: '羽を休めて、ゆっくり沈んでいる', dur: [7, 11],
    enter(m) { m.goal.set(m.pos.x + rand(-.5, .5), floorY(m.pos.x, m.pos.z, m) + rand(.1, .7), m.pos.z); inBounds(m.goal); },
    pose: { amp: .07, spd: .9, lift: .42, tail: .06 }, speed: .32,
    update(m) { m.rollT = Math.sin(m.st * .7) * .25 + m.lean * .3; if (m.pos.y - m.goal.y < .15) m.go('rise', 6); } },
  rest: { label: '海底の近くでひとやすみ', dur: [12, 24],
    enter(m) { const s = flatSpot(m.pos.x, m.pos.z, 2.5, .6); m.goal.set(s.x, floorY(s.x, s.z, m), s.z); inBounds(m.goal); m.yawT = faceCam(m) + rand(-1, 1); },
    pose: { amp: .14, spd: 1.0, lift: -.12, tail: .08 }, speed: .5,
    update(m) { m.rollT = m.lean * .4; } },
  sleep: { label: 'ゆらゆら眠っている', dur: [18, 40],
    enter(m) { m.goal.copy(m.pos); m.goal.y = Math.max(floorY(m.pos.x, m.pos.z, m), m.pos.y - .6); m.yawT = faceCam(m) + rand(-.8, .8); m.lie = rand(-.5, .5); },
    pose: { amp: .08, spd: .7, lift: -.30, closed: 1, tail: .07 }, speed: .18,
    update(m) { m.rollT = m.lie + Math.sin(m.st * .45) * .14; m.bobK = 1.4; } },
  spin: { label: 'くるくる回っている', dur: [6, 10],
    enter(m) { m.goal.copy(m.pos); m.goal.y = clamp(m.pos.y + .4, 1.4, 4.8); m.spinDir = rand() < .5 ? -1 : 1; },
    pose: { amp: .42, spd: 2.4, lift: .15, tail: .2 }, speed: .3,
    update(m) { const end = m.st > m.dur * .82; if (!end) m.yawT = m.yaw + m.spinDir * 1.6; m.rollT = end ? Math.sin((m.st - m.dur * .82) * 4) * .25 : m.spinDir * .14; } },
  glow: { label: 'おなかをぽっと光らせている', dur: [4, 7],
    enter(m) { m.goal.copy(m.pos); m.yawT = faceCam(m) + rand(-.3, .3); },
    pose: { amp: .22, spd: 1.8, glow: .9 }, speed: .2,
    update(m) { if (m.st % 1.6 < .1) m.jig = Math.max(m.jig, .8); } },
  watch: { label: '仲間をじっと見ている', dur: [9, 16],
    enter(m) { m.friend = pick(near(m, 99).slice(0, 4)); if (!m.friend) return m.go('float'); },
    pose: { amp: .3, spd: 1.6 }, speed: .55,
    update(m) {
      const f = m.friend; if (!f || !f.on) return m.go('float');
      _v.subVectors(m.pos, f.pos).setY(0).normalize(); m.goal.copy(f.pos).addScaledVector(_v, (m.radius + f.radius) * 1.45); m.goal.y = Math.max(f.pos.y + .2, floorY(m.goal.x, m.goal.z, m));
      m.yawT = faceTo(m.pos, f.pos); m.rollT = Math.sin(m.st * .9) * .2;
    } },
  pair: { label: '仲よく並んで泳いでいる', dur: [14, 24],
    enter(m) {
      const f = near(m, 99, o => ['float', 'swim', 'glow', 'watch', 'rise'].includes(o.act))[0]; if (!f) return m.go('float');
      m.friend = f; m.side = rand() < .5 ? -1 : 1; f.go('float', m.dur); f.friend = m;
    },
    pose: { amp: .38, spd: 1.9 }, speed: .65,
    update(m) {
      const f = m.friend; if (!f || !f.on) return m.go('float');
      const d = (m.radius + f.radius) * 1.05;
      m.goal.set(f.pos.x + Math.cos(f.yaw) * d * m.side, f.pos.y, f.pos.z - Math.sin(f.yaw) * d * m.side); inBounds(m.goal);
      m.yawT = f.yaw; m.snug = f;
    } },
  heart: { label: 'ふたりでハートをつくっている', dur: [12, 18],
    enter(m) {
      if (m.side) return;                                        // 相手から呼ばれた側
      const f = near(m, 99, o => !['ring', 'heart', 'line'].includes(o.act))[0]; if (!f) return m.go('float');
      m.center = m.pos.clone().lerp(f.pos, .5); m.center.y = clamp(m.center.y, 2.0, 4.2); inBounds(m.center);
      f.side = 1; m.friend = f; f.friend = m; f.center = m.center; f.go('heart', m.dur); m.side = -1;
    },
    pose: { amp: .26, spd: 1.6, glow: .55 }, speed: .7,
    update(m) {
      const f = m.friend; if (!f || !f.on || f.act !== 'heart') return m.go('float');
      m.goal.set(m.center.x + m.side * m.radius * .92, m.center.y, m.center.z);
      m.yawT = faceTo(m.center, camera.position) - m.side * .12; m.rollT = m.side * -.48; m.snug = f;       // 頭を外へ、しっぽを内へ
    } },
  orbit: { label: '仲間のまわりを回っている', dur: [12, 20],
    enter(m) { m.friend = near(m, 99)[0]; if (!m.friend) return m.go('float'); m.ang = Math.atan2(m.pos.z - m.friend.pos.z, m.pos.x - m.friend.pos.x); m.spinDir = rand() < .5 ? -1 : 1; },
    pose: { amp: .5, spd: 2.6, tail: .2 }, speed: .95,
    update(m, dt) {
      const f = m.friend; if (!f || !f.on) return m.go('float');
      m.ang += m.spinDir * dt * .45; const r = (m.radius + f.radius) * 1.4;
      m.goal.set(f.pos.x + Math.cos(m.ang) * r, f.pos.y + .2 + Math.sin(m.st * .8) * .3, f.pos.z + Math.sin(m.ang) * r); inBounds(m.goal);
      m.goal.y = Math.max(m.goal.y, floorY(m.goal.x, m.goal.z, m));
      m.yawT = faceTo(m.pos, f.pos) - m.spinDir * .5;
    } },
  school: { label: 'みんなで同じ方へ泳いでいる', dur: [12, 18],
    enter(m) {
      if (!m.leader) {
        m.goal.copy(randPoint(1.8, 4.4)); if (m.goal.distanceTo(m.pos) < LIM.x * .7) m.goal.x = -Math.sign(m.pos.x || 1) * rand(LIM.x * .45, LIM.x);
        near(m, 6, o => ['float', 'swim', 'glow', 'rise'].includes(o.act)).slice(0, 3).forEach((o, i) => { o.leader = m; o.slotI = i; o.go('school', m.dur); });
      }
    },
    pose: { amp: .52, spd: 2.8, tail: .2 }, speed: .9, face: true,
    update(m) {
      const L = m.leader; if (!L) return;
      if (!L.on || L.act !== 'school') return m.go('float');
      const off = [[-1.8, .3, -1.2], [1.8, -.1, -1.4], [.2, 1.0, -2.4]][m.slotI], c = Math.cos(L.yaw), s = Math.sin(L.yaw);
      m.goal.set(L.pos.x + c * off[0] + s * off[2], L.pos.y + off[1], L.pos.z - s * off[0] + c * off[2]); inBounds(m.goal);
      m.goal.y = Math.max(m.goal.y, floorY(m.goal.x, m.goal.z, m));
    } },
  drift: { label: '水の流れに身をまかせている', dur: [7, 12],
    enter(m) { m.push = V3(rand(-1, 1), rand(-.2, .4), rand(-.5, .5)).normalize().multiplyScalar(rand(.4, .7)); },
    pose: { amp: .1, spd: 1, lift: .2, tail: .25 }, speed: 0,
    update(m, dt) {
      if (m.st < m.dur * .55) { m.vel.addScaledVector(m.push, dt * .7); m.rollT = -m.push.x * .8; m.pitchT = .18; }
      else { m.rollT = 0; m.pitchT = 0; m.want.amp = .45; m.want.spd = 2.4; }
      m.goal.copy(m.pos);
    } },
  look: { label: 'こっちを見ている', dur: [6, 11],
    enter(m) { _v.subVectors(camera.position, m.pos); const d = _v.length(); m.goal.copy(m.pos).addScaledVector(_v.normalize(), Math.min(1.6, Math.max(0, d - 4.8))); inBounds(m.goal); m.goal.y = clamp(m.goal.y, floorY(m.goal.x, m.goal.z, m), 4.8); },
    pose: { amp: .34, spd: 2.0 }, speed: .5,
    update(m) { m.yawT = faceCam(m); m.pitchT = -clamp(Math.atan2(camera.position.y - m.pos.y, Math.hypot(camera.position.x - m.pos.x, camera.position.z - m.pos.z)), -.3, .3) * .6; m.rollT = Math.sin(m.st * 1.1) * .22; } },
  /* ---- めずらしい出来事で使うもの ---- */
  goto: { label: 'どこかへ向かっている', dur: [10, 12], enter() {}, pose: { amp: .5, spd: 2.6, tail: .2 }, speed: .9, face: true },
  line: { label: '一列になって泳いでいる', dur: [22, 26],
    enter(m) { if (!m.leader) { m.goal.set((m.pos.x < 0 ? 1 : -1) * LIM.x * .9, rand(2.2, 4.0), rand(-4, 0)); } },
    pose: { amp: .48, spd: 2.6, tail: .2 }, speed: .85, face: true,
    update(m) {
      const L = m.leader;
      if (!L) { if (m.pos.distanceTo(m.goal) < 1.2) { m.goal.set(-Math.sign(m.goal.x) * LIM.x * .9, rand(2.2, 4.0), rand(-5, 1)); } return; }
      if (!L.on || L.act !== 'line') return m.go('float');
      m.goal.set(L.pos.x - Math.sin(L.yaw) * (L.radius + m.radius) * 1.0, L.pos.y, L.pos.z - Math.cos(L.yaw) * (L.radius + m.radius) * 1.0);
    } },
  ring: { label: '天使の輪になっている', dur: [999, 999],
    enter(m) {}, pose: { amp: .3, spd: 1.8, glow: .4 }, speed: .85,
    update(m) {
      const R = Ring.radius(), a = Ring.angle(m);
      m.goal.set(Ring.center.x + Math.cos(a) * R, Ring.center.y + Math.sin(a) * R * .66, Ring.center.z);
      const there = m.pos.distanceTo(m.goal) < 1.4; m.arrived = m.pos.distanceTo(m.goal) < .8;
      m.yawT = there ? faceTo(Ring.center, camera.position) : faceTo(m.pos, m.goal);
      m.rollT = there ? wrapA(a - Math.PI / 2) * .75 : 0;                 // 頭を外に向けて、花のように
    } },
};
function chooseAct(m) {
  const [act, soc, slp, cur] = m.def.p, low = m.pos.y - floorY(m.pos.x, m.pos.z, m) < .4, n = active().length;
  const w = {
    float: 2.6, swim: 2.2 * act * (low ? 1.5 : 1), rise: low ? 1.2 : .4, sink: low ? 0 : .55, rest: .5 * slp, sleep: .34 * slp, spin: .45, glow: .45,
    watch: .8 * soc, pair: .7 * soc, heart: .3 * soc, orbit: .45 * soc, school: n > 2 ? .6 * act : 0, drift: .4, look: .5 * cur,
  };
  if (m.last) w[m.last] *= .25;
  let sum = 0; for (const k in w) sum += w[k];
  let r = rand(sum); for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'float';
}
Object.assign(Clione.prototype, {
  init() { this.goal = this.pos.clone(); this.act = 'float'; this.st = 0; this.dur = rand(3, 12); this.yawT = this.yaw; this.pitchT = 0; this.rollT = 0; this.bobK = 1; this.bobPh = rand(6.28); this.lean = rand(-.45, .45); this.side = 0; this.base = this.pos.clone(); },
  go(name, dur) {
    if (!ACT[name]) name = 'float';
    const A = ACT[name];
    this.last = this.act; this.act = name; this.st = 0; this.dur = dur ?? rand(...A.dur);
    this.pitchT = 0; this.rollT = 0; this.bobK = 1; this.snug = null; this.lean = rand(-.45, .45);
    if (name !== 'school' && name !== 'line') this.leader = null;
    if (name !== 'heart') this.side = 0;
    Object.assign(this.want, { amp: .34, spd: 1.6, lift: .06, sweep: -.1, closed: 0, glow: 0, tail: .12 }, A.pose);
    A.enter(this);
  },
  think(dt, t) {
    this.st += dt;
    const A = ACT[this.act];
    A.update?.(this, dt);
    if (this.st > this.dur && this.act !== 'ring') { const nx = chooseAct(this); this.friend = null; this.leader = null; this.side = 0; this.go(nx); }
  },
  move(dt, t, flow) {
    const A = ACT[this.act];
    if (A.speed > 0) {
      _v.subVectors(this.goal, this.pos); const d = _v.length();
      let sp = Math.min(A.speed * (.75 + .25 * this.def.p[0]), d * .8);
      /* 羽を打ちおろした直後に、すっと進む */
      if (this.anim.amp > .3) sp *= .75 + .5 * Math.max(0, Math.cos(this.ph - .5));
      _v.normalize().multiplyScalar(sp);
      this.vel.lerp(_v, 1 - Math.exp(-1.15 * dt));
    } else this.vel.multiplyScalar(Math.exp(-.45 * dt));
    this.vel.addScaledVector(flow, dt);
    this.vel.clampLength(0, 2.4);
    this.pos.addScaledVector(this.vel, dt);
    this.pos.y += Math.cos(t * .9 + this.bobPh) * .075 * this.bobK * dt * 1.6;
    const fy = floorY(this.pos.x, this.pos.z, this) - .08;
    if (this.pos.y < fy) { if (this.vel.y < -.25) this.squashV += -this.vel.y * .5; this.pos.y = damp(this.pos.y, fy, 12, dt); this.vel.y = Math.max(0, this.vel.y); }
    if (this.pos.y > LIM.top + .4) this.vel.y -= dt * .8;
    if (Math.abs(this.pos.x) > LIM.x + .6) this.vel.x -= Math.sign(this.pos.x) * dt;
    if (this.pos.z < LIM.z0 - .6) this.vel.z += dt; if (this.pos.z > LIM.z1 + .6) this.vel.z -= dt;
    if (A.face && this.vel.lengthSq() > .06) this.yawT = Math.atan2(this.vel.x, this.vel.z);
    const dy = wrapA(this.yawT - this.yaw); this.yaw += clamp(dy * 1.4, -1.8, 1.8) * dt;
    /* 進む向きへ、頭をかたむける */
    const fwd = A.face ? clamp(this.vel.length() * .5, 0, .55) : 0;
    this.pitch = damp(this.pitch, this.pitchT + fwd - clamp(this.vel.y * .2, -.2, .2), 1.6, dt);
    const wantRoll = this.rollT + Math.sin(t * .55 + this.bobPh) * .07 * this.bobK - (A.face ? clamp(dy * .25, -.3, .3) : 0);
    this.roll += wrapA(wantRoll - this.roll) * (1 - Math.exp(-1.8 * dt));
  },
});
/* ぶつかったら、やわらかく押し返し合ってぷるんとする */
function separate(dt) {
  const L = active();
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j];
    const snug = a.snug === b || b.snug === a || (a.act === 'ring' && b.act === 'ring');
    const min = (a.radius + b.radius) * (snug ? .72 : 1.05);
    _v.subVectors(a.pos, b.pos); _v.y *= .8; const d = _v.length();
    if (d >= min || d < 1e-4) continue;
    const pen = (min - d) / min; _v.multiplyScalar(1 / d);
    const k = snug ? .9 : 1.8;
    a.pos.addScaledVector(_v, pen * k * dt); b.pos.addScaledVector(_v, -pen * k * dt);
    a.vel.addScaledVector(_v, pen * 1.5 * dt); b.vel.addScaledVector(_v, -pen * 1.5 * dt);
    if (a.vel.distanceTo(b.vel) > .35 && !a.touch) { a.poke(.45); b.poke(.45); a.touch = b.touch = 1; }
    a.squash = Math.max(a.squash, pen * .14); b.squash = Math.max(b.squash, pen * .14);
  }
  for (const m of L) m.touch = Math.max(0, (m.touch || 0) - dt);
}
/* ================= 天使の輪 ================= */
const Ring = {
  phase: 'idle', t: 55, list: [], center: V3(0, 2.9, -2), size: 6, spin: 0,
  radius() { return Math.min(LIM.x * .74, .65 + Math.max(4, this.size) * .2); },
  angle(m) { return Math.PI / 2 + this.list.indexOf(m) / Math.max(1, this.list.length) * Math.PI * 2 + this.spin; },
  start(big) {
    if (this.phase !== 'idle') return false;
    const L = active(); if (L.length < 4) return false;
    this.size = big ? L.length : Math.min(L.length, 4 + (rand() * 3 | 0));
    this.center.set(rand(-.8, .8), rand(2.1, 2.4), rand(-3.6, -2.6));
    this.list = []; this.phase = 'gather'; this.next = 0; this.t = 0; this.spin = 0;
    return true;
  },
  join(m) { m.go('ring'); this.list.push(m); },
  update(dt) {
    if (this.phase === 'idle') { this.t -= dt; if (this.t <= 0) { if (!this.start(false)) this.t = 20; } return; }
    this.list = this.list.filter(m => m.on && m.act === 'ring');
    this.t += dt;
    if (this.phase === 'gather') {
      this.next -= dt;
      if (this.next <= 0 && this.list.length < this.size) {
        this.next = rand(.8, 2);
        const c = active().filter(m => m.act !== 'ring').sort((a, b) => a.pos.distanceToSquared(this.center) - b.pos.distanceToSquared(this.center))[0];
        if (c) this.join(c); else this.size = this.list.length;
      }
      if (this.list.length >= this.size && this.list.every(m => m.arrived) || this.t > 40) { this.phase = 'turn'; this.t = 0; this.hold = rand(24, 40); }
    } else if (this.phase === 'turn') {
      this.spin += dt * .2 * smooth(0, 4, this.t);
      if (this.t > this.hold) { this.phase = 'leave'; this.next = 0; }
    } else {
      this.next -= dt;
      if (this.next <= 0) { const m = this.list.pop(); if (m) { m.go('rise'); m.vel.y += .3; m.poke(.4); } this.next = rand(.6, 1.8); }
    }
    if (this.phase !== 'gather' && !this.list.length) this.end();
  },
  end() { this.phase = 'idle'; this.list = []; this.t = rand(90, 200); },
};
/* ================= 低い確率の、めずらしい出来事 ================= */
const flow = V3();
const Events = {
  t: rand(35, 60), cur: 0, curDir: V3(1, 0, 0), name: '',
  list: {
    allFloat() { for (const m of active()) if (m.act !== 'ring' && rand() < .75) { m.go('goto', rand(8, 11)); m.goal.set(m.pos.x + rand(-.6, .6), rand(3.8, 5.2), m.pos.z + rand(-.6, .6)); m.yawT = faceCam(m); inBounds(m.goal); } return 'みんなが、ふわふわ上へのぼった'; },
    spin() { const m = pick(active().filter(m => m.act !== 'ring')); if (!m) return ''; m.go('spin', rand(12, 16)); return m.def.name + 'が、くるくる回りはじめた'; },
    line() {
      const L = active().filter(m => m.act !== 'ring'); if (L.length < 3) return '';
      const head = pick(L), rest = L.filter(m => m !== head).sort((a, b) => a.pos.distanceTo(head.pos) - b.pos.distanceTo(head.pos)).slice(0, 3 + (rand() * 3 | 0));
      head.leader = null; head.go('line'); let prev = head; for (const m of rest) { m.leader = prev; m.go('line', head.dur); prev = m; }
      return '一列になって泳ぎだした';
    },
    heart() { const m = pick(active().filter(m => !['ring', 'heart'].includes(m.act))); if (!m) return ''; m.side = 0; m.go('heart'); return m.act === 'heart' ? m.def.name + 'と' + m.friend.def.name + 'が、ハートになった' : ''; },
    face() { const yaw = faceTo(V3(0, 0, -2), camera.position) + rand(-.5, .5); for (const m of active()) if (m.act !== 'ring') { m.go('goto', 9); m.goal.copy(m.pos); m.yawT = yaw; m.want.amp = .25; } return 'みんなが、同じ方を向いた'; },
    long() { const m = pick(active().filter(m => m.act !== 'ring')); if (!m) return ''; m.go('sleep', rand(70, 110)); return m.def.name + 'は、ゆらゆら長いお昼寝'; },
    current() { Events.cur = 9; Events.curDir.set(rand() < .5 ? -1 : 1, .06, rand(-.3, .3)).normalize(); for (const m of active()) if (m.act !== 'ring' && m.act !== 'sleep') { m.go('drift', 13); m.push.set(Events.curDir.x, 0, Events.curDir.z).multiplyScalar(.25); } return 'やさしい水の流れがやってきた'; },
    big() { return Ring.start(true) ? 'みんなで、大きな天使の輪をつくるみたい' : ''; },
    hop() { const m = pick(active().filter(m => m.act !== 'ring')); if (!m) return ''; m.go('rise', 7); m.vel.y += 2.0; m.poke(1.1); m.want.spd = 3.6; return m.def.name + 'が、ぴゅんと跳ねた'; },
  },
  fire(name) { const msg = this.list[name](); if (msg) this.onMessage?.(msg); return msg; },
  update(dt, t) {
    this.t -= dt;
    if (this.t <= 0) {
      this.t = rand(48, 95);
      const bag = ['allFloat', 'spin', 'spin', 'line', 'line', 'heart', 'heart', 'face', 'long', 'current', 'big', 'hop', 'hop'].filter(k => k !== this.name);
      this.name = pick(bag); this.fire(this.name);
    }
    flow.set((vnoise(t * .045, 0, 0) - .5) * .09, (vnoise(0, t * .06, 3) - .5) * .03, (vnoise(5, 0, t * .045) - .5) * .06);
    if (this.cur > 0) { this.cur -= dt; flow.addScaledVector(this.curDir, .34 * Math.sin(Math.PI * clamp(this.cur / 9, 0, 1))); }
  },
};
function simulate(dt, t) {
  Events.update(dt, t); Ring.update(dt);
  for (const m of active()) m.think(dt, t);
  for (const m of active()) m.move(dt, t, flow);
  separate(dt);
}
