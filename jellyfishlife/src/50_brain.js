/* ================= 行動AI：性格・場所・仲間・時間で次の行動を選ぶ。クラゲのお花とめずらしい出来事 ================= */
const M = [];                                    // すべてのクラゲ
const active = () => M.filter(m => m.on);
const LIM = { x: 6.8, z0: -9.0, z1: 3.0, top: 5.2 };      // x は画面の形で変える
const floorY = (x, z, m) => floorHeight(x, z) + m.size * lerp(1.55 * m.def.arm, .74, m.anim.tuck);
const inBounds = p => { p.x = clamp(p.x, -LIM.x, LIM.x); p.z = clamp(p.z, LIM.z0, LIM.z1); p.y = Math.min(p.y, LIM.top); return p; };
const randPoint = (lo = 1.0, hi = 4.4) => V3(rand(-LIM.x, LIM.x) * .9, rand(lo, hi), rand(-7, 2.2));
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

/* 行動の一覧。label は画面に出る言葉 */
const ACT = {
  float: { label: 'ふわふわ浮いている', dur: [7, 14],
    enter(m) { m.goal.copy(m.pos).add(V3(rand(-1.2, 1.2), rand(-.6, .8), rand(-1, 1))); m.goal.y = clamp(m.goal.y, 1.3, 4.8); inBounds(m.goal); m.yawT = rand() < .6 ? faceCam(m) + rand(-.7, .7) : m.yaw + rand(-1, 1); },
    pose: { amp: .045, spd: 1.3, flap: 1 }, speed: .28 },
  swim: { label: 'ゆっくり泳いでいる', dur: [9, 18],
    enter(m) { m.goal.copy(randPoint(1.4, 4.9)); },
    pose: { amp: .085, spd: 2.6, pulse: .85, flap: 1.5 }, speed: .9, face: true,
    update(m) { if (m.pos.distanceTo(m.goal) < .7) m.go('float'); } },
  rest: { label: '砂の上でひとやすみ', dur: [14, 30],
    enter(m) { const s = flatSpot(m.pos.x, m.pos.z, 2.5, .8); m.goal.set(s.x, floorY(s.x, s.z, m), s.z); m.yawT = faceCam(m) + rand(-1, 1); },
    pose: { amp: .012, spd: .8, flap: .3 }, speed: .55,
    update(m) {
      m.goal.y = floorY(m.pos.x, m.pos.z, m);
      const down = m.pos.y - m.goal.y < .25; m.want.tuck = down ? 1 : .1; m.want.amp = down ? .006 : .035;
      if (down && m.st > 9 && rand() < .002 * m.def.p[2]) m.want.closed = 1;
    } },
  sleep: { label: 'すやすや眠っている', dur: [20, 45],
    enter(m) { const onFloor = rand() < .75 || m.pos.y < 2; const s = flatSpot(m.pos.x, m.pos.z, 2.2, .8); m.goal.set(s.x, floorY(s.x, s.z, m) + (onFloor ? 0 : rand(.3, .9)), s.z); m.onFloor = onFloor; m.yawT = faceCam(m) + rand(-.8, .8); },
    pose: { amp: .012, spd: .55, closed: 1, flap: .12 }, speed: .4,
    update(m) { const down = m.pos.y - floorY(m.pos.x, m.pos.z, m) < .25; m.want.tuck = down ? .9 : .25; m.bobK = down ? .12 : .6; } },
  spin: { label: 'くるくる回っている', dur: [7, 11],
    enter(m) { m.goal.copy(m.pos); m.goal.y = clamp(m.pos.y + .4, 1.2, 4.6); m.spinDir = rand() < .5 ? -1 : 1; m.yaw0 = m.yaw; },
    pose: { amp: .06, spd: 2, out: .06, flap: .8 }, speed: .3,
    update(m, dt) {
      const stop = m.st > m.dur * .42 && m.st < m.dur * .6;          // とちゅうで一度止まる
      const end = m.st > m.dur * .82;
      if (!stop && !end) m.yawT = m.yaw + m.spinDir * 1.5;
      m.rollT = end ? Math.sin((m.st - m.dur * .82) * 4) * .2 : stop ? m.spinDir * .12 : 0;
    } },
  jiggle: { label: 'ぷるぷるしている', dur: [3.5, 5],
    enter(m) { m.goal.copy(m.pos); m.yawT = faceCam(m) + rand(-.3, .3); },
    pose: { amp: .02, spd: 3, flap: 1.6 }, speed: .2,
    update(m) { if (m.st % 1.5 < .1) m.jig = Math.max(m.jig, 1.0); } },
  watch: { label: '仲間をじっと見ている', dur: [9, 17],
    enter(m) { m.friend = pick(near(m, 99).slice(0, 4)); if (!m.friend) return m.go('float'); },
    pose: { amp: .045, spd: 1.6, flap: .9 }, speed: .6,
    update(m) {
      const f = m.friend; if (!f || !f.on) return m.go('float');
      _v.subVectors(m.pos, f.pos).setY(0).normalize(); m.goal.copy(f.pos).addScaledVector(_v, (m.radius + f.radius) * 1.5); m.goal.y = Math.max(f.pos.y + .15, floorY(m.goal.x, m.goal.z, m));
      m.yawT = faceTo(m.pos, f.pos);
      if (f.vel.length() > .5) { m.want.lift = .05; m.want.amp = .09; m.pitchT = .1; } else { m.want.lift = 0; m.pitchT = 0; }
    } },
  pair: { label: '仲よく並んでいる', dur: [14, 26],
    enter(m) {
      const f = near(m, 99, o => ['float', 'swim', 'jiggle', 'watch'].includes(o.act))[0]; if (!f) return m.go('float');
      m.friend = f; m.side = rand() < .5 ? -1 : 1; f.go('float', m.dur); f.friend = m;
    },
    pose: { amp: .05, spd: 1.5, flap: 1 }, speed: .65,
    update(m) {
      const f = m.friend; if (!f || !f.on) return m.go('float');
      const d = (m.radius + f.radius) * .96;                        // 軽く体を寄せ合う
      m.goal.set(f.pos.x + Math.cos(f.yaw) * d * m.side, f.pos.y, f.pos.z - Math.sin(f.yaw) * d * m.side); inBounds(m.goal);
      m.yawT = f.yaw; m.snug = f;
    } },
  heart: { label: 'ふたりでハートをつくっている', dur: [12, 18],
    enter(m) {
      if (m.called) { m.called = false; return; }                 // 相手から呼ばれた側
      const f = near(m, 99, o => !['dango', 'heart', 'line'].includes(o.act))[0]; if (!f) return m.go('float');
      m.center = m.pos.clone().lerp(f.pos, .5); m.center.y = clamp(m.center.y, 2.0, 4.2); inBounds(m.center);
      f.side = 1; f.called = true; m.friend = f; f.friend = m; f.center = m.center; f.go('heart', m.dur); m.side = -1;
    },
    pose: { amp: .05, spd: 1.6, pulse: .12 }, speed: .7,
    update(m) {
      const f = m.friend; if (!f || !f.on || f.act !== 'heart') return m.go('float');
      m.goal.set(m.center.x + m.side * m.radius * .9, m.center.y, m.center.z);
      m.yawT = faceTo(m.center, camera.position) - m.side * .12; m.rollT = m.side * -.46; m.snug = f;       // 頭を外へ、腕を内へ
    } },
  orbit: { label: '仲間のまわりを回っている', dur: [12, 20],
    enter(m) { m.friend = near(m, 99)[0]; if (!m.friend) return m.go('float'); m.ang = Math.atan2(m.pos.z - m.friend.pos.z, m.pos.x - m.friend.pos.x); m.spinDir = rand() < .5 ? -1 : 1; },
    pose: { amp: .07, spd: 2.3, pulse: .3, flap: 1.3 }, speed: .95,
    update(m, dt) {
      const f = m.friend; if (!f || !f.on) return m.go('float');
      m.ang += m.spinDir * dt * .42; const r = (m.radius + f.radius) * 1.45;
      m.goal.set(f.pos.x + Math.cos(m.ang) * r, f.pos.y + .3 + Math.sin(m.st * .8) * .25, f.pos.z + Math.sin(m.ang) * r); inBounds(m.goal);
      m.goal.y = Math.max(m.goal.y, floorY(m.goal.x, m.goal.z, m));
      m.yawT = faceTo(m.pos, f.pos) - m.spinDir * .5;
    } },
  school: { label: 'みんなで同じ方へ泳いでいる', dur: [12, 18],
    enter(m) {
      if (!m.leader) {
        m.goal.copy(randPoint(1.6, 4.4)); if (m.goal.distanceTo(m.pos) < LIM.x * .7) m.goal.x = -Math.sign(m.pos.x || 1) * rand(LIM.x * .45, LIM.x);
        near(m, 6, o => ['float', 'swim', 'jiggle'].includes(o.act)).slice(0, 3).forEach((o, i) => { o.leader = m; o.slotI = i; o.go('school', m.dur); });
      }
    },
    pose: { amp: .085, spd: 2.7, pulse: .5, flap: 1.4 }, speed: .9, face: true,
    update(m) {
      const L = m.leader; if (!L) return;
      if (!L.on || L.act !== 'school') return m.go('float');
      const off = [[-1.8, .2, -1.2], [1.8, -.1, -1.4], [.2, .9, -2.4]][m.slotI], c = Math.cos(L.yaw), s = Math.sin(L.yaw);
      m.goal.set(L.pos.x + c * off[0] + s * off[2], L.pos.y + off[1], L.pos.z - s * off[0] + c * off[2]); inBounds(m.goal);
      m.goal.y = Math.max(m.goal.y, floorY(m.goal.x, m.goal.z, m));
    } },
  cuddle: { label: '仲間のそばで休んでいる', dur: [16, 30],
    enter(m) {
      const f = near(m, 99, o => o.act === 'rest' || o.act === 'sleep')[0]; if (!f) return m.go('rest');
      m.friend = f; const a = rand(6.28), d = (m.radius + f.radius) * .92; const x = f.pos.x + Math.sin(a) * d, z = f.pos.z + Math.cos(a) * d * .7;
      m.goal.set(x, floorY(x, z, m), z); inBounds(m.goal); m.yawT = faceCam(m) + rand(-.8, .8);
    },
    pose: { amp: .012, spd: .7, flap: .3 }, speed: .55,
    update(m) { const down = m.pos.y - floorY(m.pos.x, m.pos.z, m) < .3; m.want.tuck = down ? .95 : .1; if (m.friend && m.friend.want.closed > .5 && m.st > 6) m.want.closed = 1; m.snug = m.friend; } },
  drift: { label: '水の流れに身をまかせている', dur: [7, 12],
    enter(m) { m.push = V3(rand(-1, 1), rand(-.2, .4), rand(-.5, .5)).normalize().multiplyScalar(rand(.4, .7)); },
    pose: { amp: .03, spd: 1, flap: .5 }, speed: 0,
    update(m, dt) {
      if (m.st < m.dur * .55) { m.vel.addScaledVector(m.push, dt * .7); m.rollT = -m.push.x * .5; m.pitchT = .18; }
      else { m.rollT = 0; m.pitchT = 0; m.want.amp = .07; m.want.spd = 2.2; }        // ゆっくり姿勢をととのえる
      m.goal.copy(m.pos);
    } },
  look: { label: 'こっちを見ている', dur: [6, 11],
    enter(m) { _v.subVectors(camera.position, m.pos); const d = _v.length(); m.goal.copy(m.pos).addScaledVector(_v.normalize(), Math.min(1.6, Math.max(0, d - 4.5))); inBounds(m.goal); m.goal.y = clamp(m.goal.y, floorY(m.goal.x, m.goal.z, m), 4.8); },
    pose: { amp: .05, spd: 1.8, flap: 1.3 }, speed: .5,
    update(m) { m.yawT = faceCam(m); m.pitchT = -clamp(Math.atan2(camera.position.y - m.pos.y, Math.hypot(camera.position.x - m.pos.x, camera.position.z - m.pos.z)), -.3, .3) * .6; m.rollT = Math.sin(m.st * 1.1) * .10; } },
  /* ---- めずらしい出来事で使うもの ---- */
  goto: { label: 'どこかへ向かっている', dur: [10, 12], enter() {}, pose: { amp: .08, spd: 2.6, pulse: .45, flap: 1.4 }, speed: .9, face: true },
  line: { label: '一列になって泳いでいる', dur: [22, 26],
    enter(m) { if (!m.leader) { m.goal.set((m.pos.x < 0 ? 1 : -1) * LIM.x * .9, rand(1.8, 3.8), rand(-4, 0)); } },
    pose: { amp: .08, spd: 2.6, pulse: .45, flap: 1.4 }, speed: .85, face: true,
    update(m) {
      const L = m.leader;
      if (!L) { if (m.pos.distanceTo(m.goal) < 1.2) { m.goal.set(-Math.sign(m.goal.x) * LIM.x * .9, rand(1.8, 3.8), rand(-5, 1)); } return; }
      if (!L.on || L.act !== 'line') return m.go('float');
      const h = L.vel.lengthSq() > .02 ? Math.atan2(L.vel.x, L.vel.z) : L.yaw; m.goal.set(L.pos.x - Math.sin(h) * (L.radius + m.radius) * 1.05, L.pos.y, L.pos.z - Math.cos(h) * (L.radius + m.radius) * 1.05);
    } },
  ride: { label: '仲間の上にふわっと乗っている', dur: [14, 22],
    enter(m) { if (!m.friend) m.friend = near(m, 99, o => ['rest', 'float', 'sleep'].includes(o.act))[0]; if (!m.friend) return m.go('float'); },
    pose: { amp: .02, spd: 1, flap: .6 }, speed: .7,
    update(m) {
      const f = m.friend; if (!f || !f.on) return m.go('float');
      const top = f.pos.y + .82 * f.size + .72 * m.size;
      const over = Math.hypot(m.pos.x - f.pos.x, m.pos.z - f.pos.z) < .5;
      m.goal.set(f.pos.x, top + (over ? 0 : .9), f.pos.z); m.yawT = f.yaw + .15; m.host = f;
      if (over && m.pos.y - top < .14) { m.want.tuck = .8; if (!m.landed) { m.landed = true; f.squashV += .9; f.poke(.5); m.poke(.3); } }
    } },
  dango: { label: 'みんなで輪になっている', dur: [999, 999],
    enter(m) {}, pose: { amp: .015, spd: .8, flap: .35 }, speed: .6,
    update(m) {
      Dango.seat(m, m.goal);
      const d = m.pos.distanceTo(m.goal), down = d < .9;
      if (d > 1.5) { m.want.amp = .075; m.want.spd = 2.4; m.want.pulse = .7; m.yawT = faceCam(m); m.rollT = 0; }
      else { m.want.pulse = .15; m.want.spd = 1.1; m.yawT = faceCam(m) * .8; m.rollT = -Math.cos(m.slot.a + Dango.rot) * .35; }
      m.bobK = down ? .25 : 1; m.arrived = down;
      if (down && Dango.phase === 'rest' && m.st > 6 && rand() < .0012 * m.def.p[2]) m.want.closed = 1;
    } },
};

function chooseAct(m) {
  const [act, soc, slp, cur] = m.def.p, low = m.pos.y - floorY(m.pos.x, m.pos.z, m) < .4, n = active().length;
  const resting = near(m, 7, o => o.act === 'rest' || o.act === 'sleep').length;
  const w = {
    float: 2.6, swim: 2.2 * act * (low ? 1.5 : 1), rest: .9 * slp * (m.pos.y < 2.2 ? 1.5 : .8), sleep: .34 * slp, spin: .45, jiggle: .45,
    watch: .8 * soc, pair: .75 * soc, heart: .3 * soc, orbit: .45 * soc, school: n > 2 ? .6 * act : 0, cuddle: resting ? .9 * soc : 0, drift: .4, look: .5 * cur,
  };
  if (m.last) w[m.last] *= .25;
  if (low) { w.sleep *= 1.3; w.spin *= .2; }
  let sum = 0; for (const k in w) sum += w[k];
  let r = rand(sum); for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'float';
}
Object.assign(Jelly.prototype, {
  init() { this.goal = this.pos.clone(); this.act = 'float'; this.st = 0; this.dur = rand(3, 12); this.yawT = this.yaw; this.pitchT = 0; this.rollT = 0; this.bobK = 1; this.bobPh = rand(6.28); this.base = this.pos.clone(); },
  go(name, dur) {
    if (!ACT[name]) name = 'float';
    const A = ACT[name];
    this.last = this.act; this.act = name; this.st = 0; this.dur = dur ?? rand(...A.dur);
    this.pitchT = 0; this.rollT = 0; this.bobK = 1; this.landed = false; this.snug = null; this.host = null;
    if (name !== 'school' && name !== 'line') this.leader = null;
    if (name !== 'heart') this.side = 0;
    if (name !== 'ride') { if (!['watch', 'pair', 'orbit', 'cuddle', 'heart'].includes(name)) this.friend = this.friend && this.act === 'float' ? this.friend : null; }
    else if (!this.friend?.on) this.friend = null;
    Object.assign(this.want, { amp: .04, spd: 1.5, lift: 0, out: 0, tuck: 0, pulse: 0, closed: 0, flap: 1 }, A.pose);
    A.enter(this);
  },
  think(dt, t) {
    this.st += dt;
    const A = ACT[this.act];
    A.update?.(this, dt);
    if (this.st > this.dur && this.act !== 'dango') { const nx = chooseAct(this); this.friend = null; this.leader = null; this.go(nx); }
  },
  move(dt, t, flow) {
    const A = ACT[this.act];
    if (A.speed > 0) {
      _v.subVectors(this.goal, this.pos); const d = _v.length();
      let sp = Math.min(A.speed * (.75 + .25 * this.def.p[0]), d * .7);
      /* 泳ぎは、腕をとじた瞬間にすっと進む */
      if (this.anim.pulse > .2) sp *= .72 + .55 * Math.max(0, Math.cos(this.ph + .9));
      _v.normalize().multiplyScalar(sp);
      this.vel.lerp(_v, 1 - Math.exp(-1.15 * dt));
    } else this.vel.multiplyScalar(Math.exp(-.45 * dt));
    this.vel.addScaledVector(flow, dt * (1 - this.anim.tuck));
    this.vel.clampLength(0, 2.4);
    this.pos.addScaledVector(this.vel, dt);
    /* いつも、ほんの少し上下している */
    this.pos.y += Math.cos(t * .9 + this.bobPh) * .055 * this.bobK * dt * 1.6;
    const fy = floorY(this.pos.x, this.pos.z, this) - this.anim.tuck * .05;
    if (this.pos.y < fy) { if (this.vel.y < -.25) { this.squashV += -this.vel.y * .5; } this.pos.y = damp(this.pos.y, fy, 12, dt); this.vel.y = Math.max(0, this.vel.y); }
    if (this.pos.y > LIM.top + .4) this.vel.y -= dt * .8;
    if (Math.abs(this.pos.x) > LIM.x + .6) this.vel.x -= Math.sign(this.pos.x) * dt;
    if (this.pos.z < LIM.z0 - .6) this.vel.z += dt; if (this.pos.z > LIM.z1 + .6) this.vel.z -= dt;
    /* 向きと傾き */
    let sideV = 0, toV = 0;
    if (A.face && this.vel.lengthSq() > .04) {
      const fc = faceCam(this), heading = Math.atan2(this.vel.x, this.vel.z);
      this.yawT = fc + clamp(wrapA(heading - fc), -1.25, 1.25) * .7;
      sideV = this.vel.x * Math.cos(fc) - this.vel.z * Math.sin(fc); toV = this.vel.x * Math.sin(fc) + this.vel.z * Math.cos(fc);
    }
    const dy = wrapA(this.yawT - this.yaw); this.yaw += clamp(dy * 1.4, -1.6, 1.6) * dt;
    const free = 1 - this.anim.tuck;
    this.pitch = damp(this.pitch, this.pitchT + clamp(toV * .22, -.25, .25) * free, 1.6, dt);
    this.roll = damp(this.roll, this.rollT + Math.sin(t * .55 + this.bobPh) * .075 * this.bobK * free - clamp(sideV * .42, -.45, .45) * free, 1.8, dt);
  },
});
/* ぶつかったら、やわらかく押し返し合ってぷるんとする */
function separate(dt) {
  const L = active();
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j];
    if (a.host === b || b.host === a) continue;
    const snug = a.snug === b || b.snug === a || (a.act === 'dango' && b.act === 'dango');
    const min = (a.radius + b.radius) * (snug ? .82 : .96);
    _v.subVectors(a.pos, b.pos); const dy = _v.y; _v.y *= 1.35; const d = _v.length();
    if (d >= min || d < 1e-4) continue;
    const pen = (min - d) / min; _v.multiplyScalar(1 / d); _v.y = dy > 0 ? Math.abs(_v.y) * .6 : -Math.abs(_v.y) * .6;
    const k = snug ? .9 : 1.8;
    a.pos.addScaledVector(_v, pen * k * dt); b.pos.addScaledVector(_v, -pen * k * dt);
    a.vel.addScaledVector(_v, pen * 1.5 * dt); b.vel.addScaledVector(_v, -pen * 1.5 * dt);
    const rel = a.vel.distanceTo(b.vel);
    if (rel > .35 && !a.touch) { a.poke(.5); b.poke(.5); a.touch = b.touch = 1; }
    a.squash = Math.max(a.squash, pen * .18); b.squash = Math.max(b.squash, pen * .18);
  }
  for (const m of L) m.touch = Math.max(0, (m.touch || 0) - dt);
}
/* ================= クラゲのお花 ================= */
const Dango = {
  phase: 'idle', t: 55, list: [], center: V3(), size: 4,
  rot: 0,
  start(big) {
    if (this.phase !== 'idle') return false;
    const L = active(); if (L.length < 3) return false;
    const lead = pick(L);
    this.size = big ? L.length : Math.min(L.length, 4 + (rand() * 3 | 0));
    this.center.set(clamp(lead.pos.x * .3, -1.5, 1.5), 2.5, rand(-3, -1.5));
    this.list = []; this.phase = 'gather'; this.next = rand(2, 4); this.t = 0; this.rot = rand(6.28);
    this.join(lead);
    return true;
  },
  /* 輪の中の、その子の席 */
  seat(m, out) {
    const n = Math.max(this.size, 3), a = m.slot.a + this.rot, r = Math.max(1.25, n * .25);
    return out.set(this.center.x + Math.cos(a) * r, this.center.y + Math.sin(a) * r * .72, this.center.z + Math.sin(a) * r * .28);
  },
  join(m) {
    m.slot = { a: this.list.length / Math.max(this.size, 3) * Math.PI * 2 }; m.go('dango'); this.list.push(m);
  },
  update(dt) {
    if (this.phase === 'idle') { this.t -= dt; if (this.t <= 0) { if (!this.start(false)) this.t = 20; } return; }
    this.list = this.list.filter(m => m.on && m.act === 'dango');
    if (!this.list.length) return this.end();
    this.t += dt; this.rot += dt * (this.phase === 'rest' ? .22 : .08);
    if (this.phase === 'gather') {
      this.next -= dt;
      if (this.next <= 0 && this.list.length < this.size) {
        this.next = rand(1.5, 3.5);
        const c = active().filter(m => m.act !== 'dango' && m.act !== 'ride').sort((a, b) => a.pos.distanceToSquared(this.center) - b.pos.distanceToSquared(this.center))[0];
        if (c) this.join(c); else this.size = this.list.length;
      }
      if (this.list.length >= this.size && this.list.every(m => m.arrived) || this.t > 70) { this.phase = 'rest'; this.t = 0; this.hold = rand(30, 55); }
    } else if (this.phase === 'rest') {
      if (this.t > this.hold) { this.phase = 'leave'; this.next = 0; }
    } else {
      this.next -= dt;
      if (this.next <= 0) { const m = this.list.pop(); if (m) { m.go('float'); m.vel.y += .35; m.poke(.4); } this.next = rand(1.2, 4); if (!this.list.length) this.end(); }
    }
  },
  end() { this.phase = 'idle'; this.list = []; this.t = rand(90, 200); },
};
/* ================= 低い確率の、めずらしい出来事 ================= */
const flow = V3();
const Events = {
  t: rand(35, 60), cur: 0, glow: 0, curDir: V3(1, 0, 0), name: '',
  list: {
    allFloat() { for (const m of active()) if (m.act !== 'dango' && rand() < .75) { m.go('goto', rand(8, 11)); m.goal.set(m.pos.x + rand(-.6, .6), rand(3.4, 5.2), m.pos.z + rand(-.6, .6)); m.yawT = faceCam(m); inBounds(m.goal); } return 'みんなが、ふわふわ浮き上がった'; },
    spin() { const m = pick(active().filter(m => m.act !== 'dango')); if (!m) return ''; m.go('spin', rand(12, 16)); return m.def.name + 'が、くるくる回りはじめた'; },
    line() {
      const L = active().filter(m => m.act !== 'dango'); if (L.length < 3) return '';
      const head = pick(L), rest = L.filter(m => m !== head).sort((a, b) => a.pos.distanceTo(head.pos) - b.pos.distanceTo(head.pos)).slice(0, 3 + (rand() * 3 | 0));
      head.leader = null; head.go('line'); let prev = head; for (const m of rest) { m.leader = prev; m.go('line', head.dur); prev = m; }
      return '一列になって泳ぎだした';
    },
    ride() {
      const host = active().find(m => m.act === 'rest' || m.act === 'sleep') || pick(active().filter(m => m.act === 'float'));
      const m = host && near(host, 99, o => o.act !== 'dango')[0]; if (!m) return '';
      if (host.act === 'float') host.go('rest', 30);
      m.friend = host; m.go('ride'); return m.def.name + 'が、' + host.def.name + 'の上にふわっと乗った';
    },
    face() { const yaw = faceTo(V3(0, 0, -2), camera.position) + rand(-.5, .5); for (const m of active()) if (m.act !== 'dango') { m.go('goto', 9); m.goal.copy(m.pos); m.yawT = yaw; m.want.pulse = 0; m.want.amp = .04; } return 'みんなが、同じ方を向いた'; },
    long() { const m = pick(active().filter(m => m.act !== 'dango')); if (!m) return ''; m.go('rest', rand(80, 120)); return m.def.name + 'は、海底でゆっくり長いお休み'; },
    current() { Events.cur = 9; Events.curDir.set(rand() < .5 ? -1 : 1, .06, rand(-.3, .3)).normalize(); for (const m of active()) if (m.act !== 'dango' && m.act !== 'rest' && m.act !== 'sleep') { m.go('drift', 13); m.push.set(Events.curDir.x, 0, Events.curDir.z).multiplyScalar(.25); } return 'やさしい水の流れがやってきた'; },
    big() { return Dango.start(true) ? 'みんなで大きなお花になりそう' : ''; },
    heart() { const m = pick(active().filter(m => !['dango', 'heart'].includes(m.act))); if (!m) return ''; m.side = 0; m.go('heart'); return m.act === 'heart' ? m.def.name + 'と' + m.friend.def.name + 'が、ハートになった' : ''; },
    glow() { Events.glow = 14; return 'みんなが、ほんのり光りはじめた'; },
    hop() { const m = pick(active().filter(m => m.act !== 'dango')); if (!m) return ''; m.go('float', 7); m.vel.y += 2.3; m.goal.y = Math.min(LIM.top, m.pos.y + 2); m.goal.x = m.pos.x; m.goal.z = m.pos.z; m.poke(1.1); m.want.pulse = .8; m.want.spd = 3.4; return m.def.name + 'が、ぽーんと浮きあがった'; },
  },
  fire(name) { const msg = this.list[name](); if (msg) this.onMessage?.(msg); return msg; },
  update(dt, t) {
    this.t -= dt;
    if (this.t <= 0) {
      this.t = rand(48, 95);
      const bag = ['allFloat', 'spin', 'spin', 'line', 'line', 'heart', 'heart', 'ride', 'ride', 'face', 'long', 'current', 'big', 'hop', 'hop', 'glow', 'glow'].filter(k => k !== this.name);
      this.name = pick(bag); this.fire(this.name);
    }
    /* ふだんの弱い水流と、ときどきの強い流れ */
    flow.set((vnoise(t * .045, 0, 0) - .5) * .09, (vnoise(0, t * .06, 3) - .5) * .03, (vnoise(5, 0, t * .045) - .5) * .06);
    if (this.glow > 0) this.glow -= dt;
    if (this.cur > 0) { this.cur -= dt; flow.addScaledVector(this.curDir, .34 * Math.sin(Math.PI * clamp(this.cur / 9, 0, 1))); }
  },
};
function simulate(dt, t) {
  Events.update(dt, t); Dango.update(dt);
  for (const m of active()) m.think(dt, t);
  for (const m of active()) m.move(dt, t, flow);
  separate(dt);
}
