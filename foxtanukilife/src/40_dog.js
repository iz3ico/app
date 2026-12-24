/* ================= 一匹ずつの体・顔・耳・手足・しっぽと、その動き ================= */
const SHELLS = LITE ? 5 : 9;
const HAIRS = LITE ? { body: 6500, ear: 700, paw: 160, hind: 160, tail: 1800 } : { body: 17000, ear: 1800, paw: 420, hind: 420, tail: 5200 };
const GEO = {};
function geos(sp) {
  if (GEO[sp]) return GEO[sp];
  const make = (S, nh) => { const g = partGeometry(S, LITE, 1, sp); g.userData.lo = partGeometry(S, LITE, .55, sp); g.userData.hair = hairGeometry(g.userData.lo, nh); return g; };
  const G = GEO[sp] = {};
  G.body = make(BODY, HAIRS.body);
  G.ear = [-1, 1].map(s => make(EARS[sp](s), HAIRS.ear));
  G.paw = [-1, 1].map(s => make(PAW(s), HAIRS.paw));
  G.hind = [-1, 1].map(s => make(HIND(s), HAIRS.hind));
  G.tail = make(TAILS[sp], HAIRS.tail);
  return G;
}
/* 体の正面で、(x, y) にある点の緯度・経度 */
function faceAngles(x, y) {
  const up = y >= BODY.c[1], u = (y - BODY.c[1]) / (up ? BODY.r[1] : BODY.rb), p = up ? BODY.p[0] : BODY.p[1];
  const st = Math.sign(u) * Math.pow(Math.min(.999, Math.abs(u)), p / 2), t = Math.asin(st);
  const h = Math.pow(Math.cos(t), 2 / p);
  return [t, Math.asin(clamp(x / (BODY.r[0] * h), -.99, .99))];
}
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _Z = new THREE.Vector3(0, 0, 1);
function facePoint(x, y, lift, hy = 0, hp = 0, outP = new THREE.Vector3(), outN = new THREE.Vector3()) {
  const [t, th] = faceAngles(x, y);
  surfPoint(BODY, clamp(t - hp * .55, -1.3, 1.45), th + hy, outP); surfNormal(BODY, outP, outN);
  outP.y += BODY.c[1]; return outP.addScaledVector(outN, lift);
}

const FUR = .050;          // 毛の基本の長さ
const FOOT_GAP = .06;      // 足の分だけ、おなかは床から浮く
const lidMat = softMaterial([59, 39, 32], 0);
const tongueMat = softMaterial([226, 132, 134], .08), mouthMat = softMaterial([128, 66, 62], .02);
const V3 = a => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });

function tube(points, r, mat) {
  const c = new THREE.CatmullRomCurve3(points), g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 20, r, 8, false), mat));
  for (const p of [points[0], points[points.length - 1]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat); s.position.copy(p); g.add(s); }
  return g;
}

class Animal {
  constructor(def) {
    this.def = def; this.name = def.name; this.size = def.size; this.per = def.per; this.sp_ = def.sp;
    const sp = def.sp, F = this.face = FACE[sp], G = geos(sp), R = REF[sp];
    const U = this.U = {
      uBody: { value: new THREE.Vector4() }, uJig: { value: new THREE.Vector3() }, uFur: { value: FUR * (def.fur || 1) }, uSize: { value: def.size },
      uCenter: { value: new THREE.Vector3() }, uSeed: { value: rand(30) }, uDensity: { value: LITE ? 54 : 78 }, uRuffle: { value: 0 }, uWidth: { value: LITE ? .0052 : .0036 },
      uDentP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uDentS: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      cTop: V3(def.top), cWhite: V3(def.white), cEar: V3(def.ear), cEarIn: V3(def.earIn), cTail: V3(def.tail), cTailB: V3(def.tailB), cPatch: V3(def.mask || def.ear), cPaw: V3(def.paw),
      uSp: { value: sp === 'f' ? 1 : 0 }, uMap: { value: MAPS[sp] }, uMapBox: { value: new THREE.Vector4(...MAPBOX[sp]) },
      uRef: { value: new THREE.Vector4(R.x, Math.sin(R.yaw), Math.cos(R.yaw), 0) },
      uEye0: { value: new THREE.Vector3() }, uEye1: { value: new THREE.Vector3() }, uNose: { value: new THREE.Vector3() }, uMouth: { value: new THREE.Vector3() },
    };
    this.root = new THREE.Group(); this.rollG = new THREE.Group(); this.pitchG = new THREE.Group(); this.body = new THREE.Group();
    this.root.add(this.rollG); this.rollG.add(this.pitchG); this.pitchG.add(this.body);
    this.body.position.y = -BODY.c[1];

    this.shells = []; this.hairs = [];
    const part = (geo, kind) => {
      const local = { value: new THREE.Matrix4() }, P = { uLocal: local, uPart: { value: kind } };
      const list = [];
      for (let i = 0; i <= SHELLS; i++) { const m = new THREE.Mesh(i ? geo.userData.lo : geo, furMaterial(U, P, i / SHELLS)); m.frustumCulled = false; this.body.add(m); list.push(m); }
      this.shells.push(list);
      const h = new THREE.Mesh(geo.userData.hair, furMaterial(U, P, 0, true)); h.frustumCulled = false; this.body.add(h);
      /* 共有の形なので、本数は描く直前に切りかえる */
      const total = geo.userData.hair.index.count;
      h.onBeforeRender = () => h.geometry.setDrawRange(0, Math.floor(total / 9 * this.hairK) * 9);
      this.hairs.push(h);
      return local.value;
    };
    this.hairK = 1;
    part(G.body, 0).copy(partMatrix(BODY));
    const es = def.earSize || [1, 1];
    this.ears = [-1, 1].map((s, i) => {
      const S = EARS[sp](s);
      const m4 = partMatrix(S), pivot = new THREE.Vector3(0, -S.r[1] * .6, 0).applyMatrix4(m4);
      return { s, pivot, rest: m4, len: es[0], wid: es[1], lean: def.earLean ? def.earLean[i] : 0, m: part(G.ear[i], 1), back: new Spring(0, 2.2, .32), out: new Spring(0, 2.0, .34) };
    });
    this.paws = [-1, 1].map((s, i) => ({ s, S: PAW(s), m: part(G.paw[i], 3) }));
    this.hinds = [-1, 1].map((s, i) => ({ s, S: HIND(s), m: part(G.hind[i], 3) }));
    this.tail = { m: part(G.tail, 4), side: sp === 'f' ? 1 : -1, rest: partMatrix(TAILS[sp]), base: def.tailBase ?? 0, k: def.tailSize || 1, ang: new Spring(0, 1.7, .25), lift: new Spring(0, 2, .35), ph: rand(6), amp: 0, f: 6 };

    /* 顔 */
    const er = (sp === 'f' ? .0765 : .083) * (def.eye || 1);
    this.eyeX = F.eyeX;
    this.eyes = [-1, 1].map(s => {
      const g = new THREE.Group(), open = new THREE.Mesh(new THREE.SphereGeometry(er, 32, 24), eyeMat);
      open.scale.set(1, 1.0, .66);
      const lid = new THREE.Mesh(new THREE.TorusGeometry(er * .92, er * .15, 8, 24, Math.PI * .76), def.lid ? softMaterial(def.lid, .02) : lidMat);
      lid.rotation.z = Math.PI * 1.12; lid.position.set(0, er * .48, er * .56); lid.scale.y = .62; lid.visible = false;
      g.add(open, lid); this.body.add(g);
      return { s, g, open, lid };
    });
    {
      const g = new THREE.SphereGeometry(.051, 32, 24), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / .051; p.setXYZ(i, p.getX(i) * (.95 + .28 * y - .05 * y * y), p.getY(i) * (y > 0 ? .56 : .66), p.getZ(i) * .52); }
      g.computeVertexNormals();
      this.nose = new THREE.Mesh(g, softMaterial(def.noseColor || [112, 82, 70], .10)); this.body.add(this.nose);
    }
    {   // 口：鼻の下のすじと、両わきへ丸く上がる線
      const lip = softMaterial(def.lipColor || [116, 86, 72], .02), my = F.mouthY, ny = F.noseY - .03;
      const base = facePoint(0, my, U.uFur.value * .42, 0, 0, new THREE.Vector3(), _n), inv = new THREE.Quaternion().setFromUnitVectors(_Z, _n).invert();
      const on = (x, y) => facePoint(x, y, U.uFur.value * .42).sub(base).applyQuaternion(inv);
      this.lips = new THREE.Group();
      this.lips.add(tube([on(0, ny), on(0, (ny + my) / 2), on(0, my)], .0092, lip));
      for (const s of [-1, 1]) this.lips.add(tube([on(0, my), on(s * .026, my - .021), on(s * .060, my - .030), on(s * .096, my - .021), on(s * .116, my + .002)], .0092, lip));
      this.body.add(this.lips);
      this.mouthO = new THREE.Group();
      const hole = new THREE.Mesh(new THREE.SphereGeometry(.05, 20, 14), mouthMat); hole.scale.set(1, .8, .34);
      this.tongue = new THREE.Mesh(new THREE.SphereGeometry(.035, 20, 14), tongueMat); this.tongue.scale.set(1, 1.1, .4); this.tongue.position.set(0, -.026, .016);
      this.mouthO.add(hole, this.tongue); this.mouthO.visible = false; this.body.add(this.mouthO);
    }
    scene.add(this.root);

    this.x = 0; this.z = 0; this.yaw = 0; this.vx = 0; this.vz = 0; this.yawV = 0; this.walk = 0; this.gait = 0; this.gaitAmp = 0;
    this.roll = 0; this.rollV = 0; this.rollDrive = 0; this.rollGoal = 0; this.lift = 0; this.perchY = 0; this.jmp = null; this.runK = 0;
    this.sp = { hy: new Spring(0, 1.5, .75), hp: new Spring(0, 1.6, .7), hr: new Spring(0, 1.3, .6), pitch: new Spring(0, 1.3, .65),
      sy: new Spring(1, 3.1, .26), mouth: new Spring(0, 4, .8), eye: new Spring(1, 7, 1), reach: new Spring(0, 1.2, .85), pawL: new Spring(0, 3, .7), pawR: new Spring(0, 3, .7) };
    this.jig = new THREE.Vector3(); this.jigV = new THREE.Vector3(); this.pvx = 0; this.pvz = 0;
    this.wob = 0; this.wobPh = rand(6); this.breath = rand(6); this.breathRate = 1.9 / Math.sqrt(def.size) * rand(.9, 1.1);
    this.blinkT = rand(1, 4); this.blink = 0; this.t = rand(100); this.noseT = rand(2); this.flickT = rand(1, 5);
    this.sphere = { c: new THREE.Vector3(), r: 0 }; this.ready = {}; this.clock = 0; this.last = ''; this.before = '';
    this.tempo = rand(.9, 1.1);
  }

  kick(a, dir) {
    this.wob = Math.min(1.2, this.wob + a);
    if (dir) { this.jigV.x += dir.x * a * 1.1; this.jigV.z += dir.z * a * 1.1; } else this.jigV.y -= a * 1.2;
  }
  /* ぴょん：ちょっとしゃがんで、弧をえがいて、ぷるんと着地 */
  hop(h, dist = 0, air = 0, to = null) {
    if (this.jmp) return false;
    this.jmp = { t: 0, wait: .15, air: air || .3 + Math.sqrt(h) * .34, h, dist, to, from: null, up: false };
    return true;
  }

  animate(dt, o) {
    this.t += dt;
    const S = this.sp;
    S.hy.t = clamp(o.hy, -.75, .75); S.hp.t = clamp(o.hp, -.45, .5); S.hr.t = o.hr; S.pitch.t = o.pitch;
    S.sy.t = o.sy; S.mouth.t = o.mouth; S.eye.t = o.eye; S.reach.t = o.reach; S.pawL.t = o.pawL; S.pawR.t = o.pawR;

    /* ジャンプ */
    let stretch = 0;
    const J = this.jmp;
    if (J) {
      J.t += dt;
      if (J.t < J.wait) S.sy.t = .8;
      else {
        if (!J.up) { J.up = true; J.from = { x: this.x, z: this.z, y: this.perchY }; S.sy.v += 2.2; }
        const u = clamp((J.t - J.wait) / J.air, 0, 1);
        if (J.to) {
          const t = J.to; const ux = smooth(0, 1, u);
          this.x = lerp(J.from.x, t.x, ux); this.z = lerp(J.from.z, t.z, ux); this.perchY = lerp(J.from.y, t.y, u);
        } else {
          const d = J.dist * dt / J.air * (J.t - dt < J.wait ? 0 : 1);
          this.x += Math.sin(this.yaw) * d; this.z += Math.cos(this.yaw) * d;
        }
        this.lift = 4 * J.h * u * (1 - u);
        stretch = (Math.abs(u - .5) * 2) * .06;
        if (u >= 1) { this.lift = 0; this.jmp = null; S.sy.v -= 2.6 + J.h * 1.6; this.kick(.3 + J.h * .5); this.onLand?.(this, J.h); }
      }
    }

    /* とことこ歩き（run が大きいほど、体ごと弾む走りになる） */
    this.runK = damp(this.runK, o.run, 6, dt);
    this.gaitAmp = damp(this.gaitAmp, this.walk > .02 && !this.jmp ? 1 : 0, 7, dt);
    const prev = this.gait;
    if (this.gaitAmp > .03) this.gait += dt * (6 + this.walk * 3.2) * this.tempo / Math.sqrt(this.size);
    const gs = Math.sin(this.gait), R = this.runK;
    const adv = this.walk * (.7 + .6 * Math.abs(gs)) * dt;
    this.x += Math.sin(this.yaw) * adv; this.z += Math.cos(this.yaw) * adv;
    if (this.gaitAmp > .5 && Math.floor(prev / Math.PI) !== Math.floor(this.gait / Math.PI)) { this.kick(.07 + R * .16); this.onStep?.(this); }
    const bounce = Math.abs(Math.sin(this.gait)) * this.gaitAmp * (.04 + R * .2);

    /* ころん：起き上がりこぼし */
    const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n, before = this.roll;
    for (let i = 0; i < n; i++) {
      let acc;
      if (this.rollDrive) acc = (this.rollDrive - this.rollV) * 4.2 - Math.sin(this.roll) * 3.2;
      else { const d = wrapA(this.roll - this.rollGoal); acc = -Math.sin(d) * 9 - this.rollV * (1.5 + 1.8 * Math.max(0, Math.cos(d))); }
      this.rollV += acc * h; this.roll += this.rollV * h;
    }
    const dr = this.roll - before;
    this.x -= Math.cos(this.yaw) * dr * .9 * this.size; this.z += Math.sin(this.yaw) * dr * .9 * this.size;
    if (Math.abs(this.rollV) > .6) this.wob = Math.max(this.wob, Math.min(.55, Math.abs(this.rollV) * .14));
    if (Math.abs(before) < 1.25 && Math.abs(this.roll) >= 1.25) { this.kick(.35); this.onThud?.(this); }

    this.x += this.vx * dt; this.z += this.vz * dt;
    const fr = Math.exp(-dt * 4.5); this.vx *= fr; this.vz *= fr;
    this.yaw = wrapA(this.yaw + this.yawV * dt);
    for (const k in S) S[k].step(dt);

    /* おなかのばね */
    const vx = Math.sin(this.yaw) * adv / Math.max(dt, 1e-3) - Math.cos(this.yaw) * this.rollV * .5, vz = Math.cos(this.yaw) * adv / Math.max(dt, 1e-3) + Math.sin(this.yaw) * this.rollV * .5;
    const ax = clamp((vx - this.pvx) / dt, -12, 12), az = clamp((vz - this.pvz) / dt, -12, 12); this.pvx = vx; this.pvz = vz;
    const c = Math.cos(this.yaw), sn = Math.sin(this.yaw), lx = ax * c - az * sn, lz = ax * sn + az * c;
    for (let i = 0; i < n; i++) {
      const j = this.jig, v = this.jigV;
      v.x += (-j.x * 120 - v.x * 5 - lx * .22) * h; v.y += (-j.y * 140 - v.y * 5.5) * h; v.z += (-j.z * 120 - v.z * 5 - lz * .22) * h;
      j.addScaledVector(v, h); j.clampLength(0, .12);
    }
    this.wob *= Math.exp(-dt * 2.3);
    this.wobPh += dt * 15 / Math.sqrt(this.size);
    this.breath += dt * this.breathRate * o.breathK;

    /* 体ぶるぶる */
    const shake = o.shake * Math.sin(this.t * 27);

    /* 目とまばたき */
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = .16; this.blinkT = rand(1.8, 6); if (Math.random() < .18) this.blinkT = .3; }
    this.blink = Math.max(0, this.blink - dt);
    let open = clamp(S.eye.x, 0, 1.12);
    if (this.blink > 0) open *= Math.abs(this.blink - .08) / .08;

    /* 耳：片耳ぴくっ、ときどき */
    this.flickT -= dt;
    if (this.flickT <= 0) { this.flickT = rand(1.5, 7); const e = pick(this.ears); e.out.v += rand(1.6, 3.6); if (Math.random() < .35) e.back.v -= 2.5; }

    /* 姿勢 */
    const r = this.roll, cr = Math.cos(r), sr = Math.sin(r);
    const sup = Math.hypot(BODY.r[0] * sr, (cr > 0 ? BODY.rb : BODY.r[1]) * cr) + FOOT_GAP * Math.max(0, cr);
    const wad = Math.sin(this.gait) * this.gaitAmp;
    this.rollG.position.y = sup + bounce - Math.max(0, S.pitch.x) * .12;
    this.rollG.rotation.z = r + wad * .055 * (1 - R);
    this.pitchG.rotation.x = S.pitch.x + this.gaitAmp * (.03 + R * .1 * Math.sin(this.gait * 2)) - (J && J.up ? .1 * (1 - 2 * clamp((J.t - J.wait) / J.air, 0, 1)) : 0);
    this.body.rotation.set(0, S.hy.x * .34 + wad * .035 + shake * .22, S.hr.x * .55 + shake * .06, 'YZX');
    const sy = clamp(S.sy.x + stretch, .72, 1.22), sx = 1 / Math.sqrt(sy);
    this.root.scale.set(this.size * sx, this.size * sy, this.size * sx);
    this.root.position.set(this.x, (this.lift + this.perchY), this.z); this.root.rotation.y = this.yaw;

    const U = this.U;
    const br = Math.sin(this.breath) * .011 * (o.breathK < .7 ? 2.2 : 1);
    U.uBody.value.set(br, this.wob + o.shake * .35, this.wobPh, 0);
    U.uJig.value.copy(this.jig);
    U.uCenter.value.set(this.x, 0, this.z);
    U.uRuffle.value = clamp(Math.max(this.wob * .5, this.gaitAmp * (.15 + R * .6), o.shake, this.lift), 0, 1);

    /* 耳 */
    const rollK = clamp(Math.abs(sr) + (cr < 0 ? 1 : 0), 0, 1);
    const airK = J && J.up ? clamp(1 - 2 * (J.t - J.wait) / J.air, -1, 1) : 0;
    for (const e of this.ears) {
      const E = e.s < 0 ? o.earL : o.earR;
      e.back.t = (E ? E[0] : 0) + airK * .35 + this.gaitAmp * (.1 + R * .65) * (.8 + .35 * Math.abs(gs)) - rollK * .1;
      e.out.t = (E ? E[1] : 0) + e.lean + this.gaitAmp * (.06 + R * .2) * Math.abs(gs) - airK * .45 * Math.sign(airK) + rollK * .25 + shake * .7 * e.s + Math.sin(this.t * .7 + e.s) * .012;
      e.back.step(dt); e.out.step(dt);
      const t = new THREE.Matrix4().makeTranslation(-e.pivot.x, -e.pivot.y, -e.pivot.z);
      e.m.makeRotationFromEuler(new THREE.Euler(clamp(e.back.x * .45, -.3, .42), 0, -e.s * clamp(e.out.x * .38, -.14, .40), 'XZY'));
      e.m.multiply(new THREE.Matrix4().makeScale(e.wid, e.len, e.wid)).multiply(t).multiply(e.rest);
      e.m.premultiply(t.makeTranslation(e.pivot.x, e.pivot.y, e.pivot.z));
    }
    /* しっぽ：振る速さと大きさ、急に止まると少し行きすぎる */
    const T = this.tail;
    T.amp = damp(T.amp, o.wag, 5, dt); T.f = damp(T.f, o.wagF, 4, dt);
    T.ph += dt * T.f * this.tempo;
    T.ang.t = 0; T.ang.v += (lx * .55 - this.yawV * .9) * dt * 3; T.ang.step(dt);
    T.lift.t = o.tailUp; T.lift.v += (-lz * .25) * dt * 3; T.lift.step(dt);
    const wagA = T.base * T.side + Math.sin(T.ph) * T.amp * .30 + clamp(T.ang.x * .6, -.45, .45);
    T.m.makeTranslation(0, .9, -.1)
      .multiply(new THREE.Matrix4().makeRotationY(wagA))
      .multiply(new THREE.Matrix4().makeRotationAxis(_p.set(0, 0, T.side), clamp(T.lift.x * .7, -.3, .4)))
      .multiply(new THREE.Matrix4().makeScale(T.k, T.k, T.k))
      .multiply(new THREE.Matrix4().makeTranslation(0, -.9, .1))
      .multiply(T.rest);
    /* 前足：ふだんは床。伸びでは前へ、ちょんと上げるとき、足をばたばた */
    const reach = clamp(S.reach.x, 0, 1.1);
    for (const a of this.paws) {
      const up = clamp((a.s < 0 ? S.pawL.x : S.pawR.x), -.2, 1.1);
      const ph = this.gait + (a.s > 0 ? Math.PI : 0), step = Math.max(0, Math.sin(ph)) * this.gaitAmp;
      const wig = o.kickFeet * Math.sin(this.t * 10 + a.s * 1.3);
      const x = a.S.c[0] * (1 - .25 * up), z = a.S.c[2] + up * .55 + reach * .5 + Math.cos(ph) * (.14 + R * .1) * this.gaitAmp + wig * .08;
      const y = a.S.c[1] + up * .46 + step * (.09 + R * .06) + reach * .02 + Math.max(0, wig) * .1 + Math.sin(Math.max(0, S.pitch.x)) * z * .92;   // 前かがみでも床にもぐらない
      a.m.makeRotationX(-up * .8 - step * .35 - S.pitch.x * reach + wig * .35).scale(_p.set(1, 1, 1 + reach * .9)).setPosition(x, y, z);
    }
    /* 後ろ足 */
    for (const f of this.hinds) {
      const ph = this.gait + (f.s > 0 ? 0 : Math.PI), up = Math.max(0, Math.sin(ph)) * this.gaitAmp;
      const air = J && J.up ? Math.sin(Math.PI * clamp((J.t - J.wait) / J.air, 0, 1)) : 0;
      const wig = o.kickFeet * Math.sin(this.t * 11 + f.s * 1.6 + 2);
      f.m.makeRotationX(-up * .35 + air * .5 + wig * .4).setPosition(f.S.c[0], f.S.c[1] + up * (.1 + R * .08) - air * .02 + Math.max(0, wig) * .1, f.S.c[2] + Math.cos(ph) * (.13 + R * .1) * this.gaitAmp - air * .12);
    }

    /* 顔：顔を向けるぶんだけ、体の表面をすべる */
    const hy = S.hy.x * .5, hp = S.hp.x, fur = U.uFur.value;
    const deform = p => {
      const b = br * Math.exp(-(((p.y - .8) / .9) ** 2)); p.x *= 1 + b * .7; p.z *= 1 + b; p.y += b * .25 * p.y;
      const a = U.uBody.value.y, ph = this.wobPh;
      p.x *= 1 + a * .06 * Math.sin(ph - p.y * 3.2); p.z *= 1 + a * .05 * Math.sin(ph * 1.13 - p.y * 2.7 + 1.4); p.y *= 1 + a * .035 * Math.sin(ph * 1.21 + p.x * 2.4);
      return p.addScaledVector(this.jig, (1 - smooth(.55, 2.0, p.y)) * smooth(0, .45, p.y));
    };
    const sn2 = o.sniff > 0 ? o.sniff : (() => { this.noseT -= dt; if (this.noseT < -.7) this.noseT = rand(1.2, 5); return this.noseT < 0 ? .7 : 0; })();
    const twitch = sn2 * Math.sin(this.t * 24);
    for (const e of this.eyes) {
      facePoint(e.s * this.eyeX, this.face.eyeY, fur * .34, hy, hp, e.g.position, _n);
      _n.x *= .6; _n.y *= .6; e.g.quaternion.setFromUnitVectors(_Z, _n.normalize()); deform(e.g.position);
      (e.s < 0 ? U.uEye0 : U.uEye1).value.copy(e.g.position); if (open <= .16) (e.s < 0 ? U.uEye0 : U.uEye1).value.y = -9;   // 閉じた目の上は、毛でうめる
      e.open.visible = open > .16; e.lid.visible = open <= .16; e.open.scale.y = clamp(open, .16, 1.12);
    }
    facePoint(0, this.face.noseY + twitch * .007, fur * .6, hy, hp, this.nose.position, _n);
    this.nose.quaternion.setFromUnitVectors(_Z, _n); deform(this.nose.position); U.uNose.value.copy(this.nose.position);
    this.nose.scale.set(1 + twitch * .07, 1 - twitch * .1, 1);
    facePoint(0, this.face.mouthY, fur * .42, hy, hp, this.lips.position, _n);
    this.lips.quaternion.setFromUnitVectors(_Z, _n); deform(this.lips.position); U.uMouth.value.copy(this.lips.position);
    const mo = clamp(S.mouth.x, 0, 1.2);
    this.mouthO.visible = mo > .08;
    if (this.mouthO.visible) {
      facePoint(0, this.face.mouthY - .046 - mo * .012, fur * .65, hy, hp, this.mouthO.position, _n); this.mouthO.quaternion.setFromUnitVectors(_Z, _n); deform(this.mouthO.position);
      this.mouthO.scale.set(.5 + mo * .6, mo, 1); this.tongue.visible = mo > .25;
    }

    this.root.updateMatrixWorld(true);
    this.sphere.c.set(0, .92, 0).applyMatrix4(this.body.matrixWorld); this.sphere.r = 1.10 * this.size;
  }
  /* 遠いほど毛の層と本数を減らす（px は画面上の体の高さ） */
  lod(px, q) {
    const ppu = px / (this.size * 2.3);       // 世界の長さ1が、画面で何画素か
    const max = Math.max(2, Math.round(SHELLS * q.shell));
    const keep = px > 420 ? max : px > 180 ? Math.ceil(max * .7) : px > 70 ? 3 : 1;
    this.hairK = q.hair * (px > 700 ? 1 : px > 420 ? .75 : px > 250 ? .5 : px > 120 ? .3 : .12);
    this.U.uWidth.value = Math.max((LITE ? .0052 : .0036) * clamp(1 / Math.sqrt(Math.max(.12, this.hairK)), 1, 2.2), .45 / Math.max(20, ppu) / this.size);
    for (const h of this.hairs) h.visible = this.hairK > 0;
    if (keep === this.keep) return; this.keep = keep;
    for (const list of this.shells) for (let i = 1; i <= SHELLS; i++) {
      const k = Math.round(i * keep / SHELLS);
      list[i].visible = k !== Math.round((i - 1) * keep / SHELLS);
    }
  }
}
