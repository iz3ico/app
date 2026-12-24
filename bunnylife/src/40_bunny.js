/* ================= 一匹ずつの体・顔・耳・手足と、その動き ================= */
const LITE_SHELLS = 3, SHELLS = LITE ? LITE_SHELLS : 7;
const GEO = {};
function geos() {
  if (GEO.body) return GEO;
  const make = (S, kind) => { const g = partGeometry(S, kind, LITE); g.userData.lo = partGeometry(S, kind, LITE, .58); return g; };   // 毛の層は、粗い形で足りる
  GEO.body = make(BODY, 0);
  GEO.ear = [-1, 1].map(s => make(EAR(s), 1));
  GEO.arm = [-1, 1].map(s => make(ARM(s), 2));
  GEO.foot = [-1, 1].map(s => make(FOOT(s), 3));
  GEO.tail = make(TAIL, 4);
  return GEO;
}
/* 体の正面で、(x, y) にある点の緯度・経度 */
function faceAngles(x, y) {
  const u = (y - BODY.c[1]) / (y >= BODY.c[1] ? BODY.r[1] : BODY.rb), p = y >= BODY.c[1] ? BODY.p[0] : BODY.p[1];
  const st = Math.sign(u) * Math.pow(Math.min(.999, Math.abs(u)), p / 2), t = Math.asin(st);
  const h = Math.pow(Math.cos(t), 2 / p);
  return [t, Math.asin(clamp(x / (BODY.r[0] * h), -.99, .99))];
}
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _Z = new THREE.Vector3(0, 0, 1);
function facePoint(x, y, lift, hy = 0, hp = 0, outP = new THREE.Vector3(), outN = new THREE.Vector3()) {
  const [t, th] = faceAngles(x, y);
  surfPoint(BODY, clamp(t - hp * .55, -1.3, 1.45), th + hy, outP); surfNormal(BODY, outP, outN);
  outP.y += BODY.c[1]; return outP.addScaledVector(outN, lift);
}
const frontZ = (x, y) => {
  const up = y >= BODY.c[1], u = Math.abs(y - BODY.c[1]) / (up ? BODY.r[1] : BODY.rb), p = up ? BODY.p[0] : BODY.p[1];
  const h = Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, u), p)), 1 / p);
  return BODY.r[2] * Math.sqrt(Math.max(0, h * h - (x / BODY.r[0]) ** 2));
};

const FUR = .03;
const lidMat = new THREE.MeshBasicMaterial({ color: 0x4a3a36 });
const noseMat = softMaterial([238, 148, 146]), lipMat = softMaterial([205, 122, 120]), mouthMat = softMaterial([150, 78, 82]);
const V3 = a => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });

function tube(points, r, mat) {
  const c = new THREE.CatmullRomCurve3(points), g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 16, r, 8, false), mat));
  for (const p of [points[0], points[points.length - 1]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat); s.position.copy(p); g.add(s); }
  return g;
}

class Bunny {
  constructor(def) {
    this.def = def; this.name = def.name; this.size = def.size; this.per = def.per;
    const G = geos();
    const U = this.U = {
      uBody: { value: new THREE.Vector4() }, uJig: { value: new THREE.Vector3() }, uFur: { value: FUR * (def.fur || 1) }, uSize: { value: def.size },
      uCenter: { value: new THREE.Vector3() }, uSeed: { value: rand(30) }, uDensity: { value: LITE ? 56 : 84 }, uLiteF: { value: LITE ? 1 : 0 },
      uDentP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uDentS: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      cBase: V3(def.base), cBase2: V3(def.base2 || def.base), cPink: V3(def.pink || [1.012, .848, .852]), uPatch: { value: new THREE.Vector4(...(def.patch || [0, 0, 0, 0])) },
      uEye0: { value: new THREE.Vector3() }, uEye1: { value: new THREE.Vector3() }, uNose: { value: new THREE.Vector3() }, uMouth: { value: new THREE.Vector3() },
    };
    this.root = new THREE.Group(); this.rollG = new THREE.Group(); this.pitchG = new THREE.Group(); this.body = new THREE.Group();
    this.root.add(this.rollG); this.rollG.add(this.pitchG); this.pitchG.add(this.body);
    this.body.position.y = -BODY.c[1];

    this.shells = [];
    const part = (geo, kind, side = 0, armRest = { value: 1 }) => {
      const local = { value: new THREE.Matrix4() }, P = { uLocal: local, uPart: { value: kind }, uSide: { value: side }, uRestArm: armRest };
      const list = [];
      for (let i = 0; i <= SHELLS; i++) { const m = new THREE.Mesh(i ? geo.userData.lo : geo, furMaterial(U, P, i / SHELLS)); m.frustumCulled = false; this.body.add(m); list.push(m); }
      this.shells.push(list);
      return local.value;
    };
    this.armRest = { value: 1 };
    part(G.body, 0, 0, this.armRest).copy(partMatrix(BODY));
    const earScale = def.earSize || [1, 1];
    this.ears = [-1, 1].map((s, i) => ({ s, k: earScale[i], lean: def.earLean ? def.earLean[i] : 0, S: EAR(s), m: part(G.ear[i], 1, s),
      fwd: new Spring(0, 2.1, .35), side: new Spring(0, 2.1, .38), flick: 0 }));
    this.arms = [-1, 1].map((s, i) => ({ s, S: ARM(s), m: part(G.arm[i], 2, s), p: new THREE.Vector3(...ARM(s).c) }));
    this.feet = [-1, 1].map((s, i) => ({ s, S: FOOT(s), m: part(G.foot[i], 3, s) }));
    part(G.tail, 4).copy(partMatrix(TAIL));

    /* 顔 */
    const fur = U.uFur.value, gap = def.eyeGap || 1, er = .0675 * (def.eye || 1);
    this.eyeX = EYE[0] * gap;
    this.eyes = [-1, 1].map(s => {
      const g = new THREE.Group(), open = new THREE.Mesh(new THREE.SphereGeometry(er, 32, 24), eyeMat);
      open.scale.set(1, 1.02, .62);
      const lid = new THREE.Mesh(new THREE.TorusGeometry(er * .9, er * .15, 8, 24, Math.PI * .8), lidMat);
      lid.rotation.z = Math.PI * 1.1; lid.position.set(0, er * .45, er * .42); lid.scale.y = .62; lid.visible = false;
      g.add(open, lid); this.body.add(g);
      return { s, g, open, lid };
    });
    {
      const g = new THREE.SphereGeometry(.041, 28, 20), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / .041; p.setXYZ(i, p.getX(i) * (.98 + .36 * y), p.getY(i) * .56, p.getZ(i) * .5); }
      g.computeVertexNormals();
      this.nose = new THREE.Mesh(g, noseMat); this.body.add(this.nose);
    }
    {   // 口：鼻の下のすじと、左右に下がる小さな線
      const base = facePoint(0, 1.262, fur * .4, 0, 0, new THREE.Vector3(), _n), inv = new THREE.Quaternion().setFromUnitVectors(_Z, _n).invert();
      const on = (x, y) => facePoint(x, y, fur * .4).sub(base).applyQuaternion(inv);
      this.lips = new THREE.Group();
      this.lips.add(tube([on(0, 1.292), on(0, 1.272), on(0, 1.248)], .0062, lipMat));
      for (const s of [-1, 1]) this.lips.add(tube([on(0, 1.248), on(s * .022, 1.229), on(s * .048, 1.222)], .0062, lipMat));
      this.body.add(this.lips);
      this.mouthO = new THREE.Mesh(new THREE.SphereGeometry(.032, 20, 14), mouthMat); this.mouthO.visible = false; this.body.add(this.mouthO);
    }
    scene.add(this.root);

    this.x = 0; this.z = 0; this.yaw = 0; this.vx = 0; this.vz = 0; this.yawV = 0; this.walk = 0; this.gait = 0; this.gaitAmp = 0;
    this.roll = 0; this.rollV = 0; this.rollDrive = 0; this.rollGoal = 0; this.lift = 0; this.perchY = 0; this.jmp = null;
    this.sp = { hy: new Spring(0, 1.5, .75), hp: new Spring(0, 1.6, .7), hr: new Spring(0, 1.3, .7), pitch: new Spring(0, 1.3, .65),
      sy: new Spring(1, 3.1, .26), groom: new Spring(0, 1.8, .85), mouth: new Spring(0, 4, .8), eye: new Spring(1, 7, 1), snug: new Spring(0, 1, .9) };
    this.jig = new THREE.Vector3(); this.jigV = new THREE.Vector3(); this.pvx = 0; this.pvz = 0;
    this.wob = 0; this.wobPh = rand(6); this.breath = rand(6); this.breathRate = 1.9 / Math.sqrt(def.size) * rand(.9, 1.1);
    this.blinkT = rand(1, 4); this.blink = 0; this.t = rand(100); this.noseT = rand(2); this.flickT = rand(1, 5);
    this.sphere = { c: new THREE.Vector3(), r: 0 }; this.ready = {}; this.clock = 0; this.last = ''; this.before = '';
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
    S.sy.t = o.sy; S.groom.t = o.groom; S.mouth.t = o.mouth; S.eye.t = o.eye;

    /* ジャンプ */
    let stretch = 0;
    const J = this.jmp;
    if (J) {
      J.t += dt;
      if (J.t < J.wait) S.sy.t = .8;
      else {
        if (!J.up) { J.up = true; J.from = { x: this.x, z: this.z, y: this.perchY }; S.sy.v += 2.2; }
        const u = clamp((J.t - J.wait) / J.air, 0, 1);
        if (J.to) {     // 仲間の上にのる・おりる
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

    /* てくてく歩き */
    this.gaitAmp = damp(this.gaitAmp, this.walk > .02 && !this.jmp ? 1 : 0, 7, dt);
    const prev = this.gait;
    if (this.gaitAmp > .03) this.gait += dt * (5.2 + this.walk * 4) / Math.sqrt(this.size);
    const gs = Math.sin(this.gait);
    const adv = this.walk * (.7 + .6 * Math.abs(gs)) * dt;
    this.x += Math.sin(this.yaw) * adv; this.z += Math.cos(this.yaw) * adv;
    if (this.gaitAmp > .5 && Math.floor(prev / Math.PI) !== Math.floor(this.gait / Math.PI)) { this.kick(.07); this.onStep?.(this); }

    /* ころん：起き上がりこぼし */
    const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n, before = this.roll;
    for (let i = 0; i < n; i++) {
      let acc;
      if (this.rollDrive) acc = (this.rollDrive - this.rollV) * 4.2 - Math.sin(this.roll) * 3.2;
      else { const d = wrapA(this.roll - this.rollGoal); acc = -Math.sin(d) * 9 - this.rollV * (1.5 + 1.8 * Math.max(0, Math.cos(d))); }
      this.rollV += acc * h; this.roll += this.rollV * h;
    }
    const dr = this.roll - before;
    this.x -= Math.cos(this.yaw) * dr * .86 * this.size; this.z += Math.sin(this.yaw) * dr * .86 * this.size;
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
      v.x += (-j.x * 120 - v.x * 5 - lx * .2) * h; v.y += (-j.y * 140 - v.y * 5.5) * h; v.z += (-j.z * 120 - v.z * 5 - lz * .2) * h;
      j.addScaledVector(v, h); j.clampLength(0, .11);
    }
    this.wob *= Math.exp(-dt * 2.3);
    this.wobPh += dt * 15 / Math.sqrt(this.size);
    this.breath += dt * this.breathRate * o.breathK;

    /* 目とまばたき */
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = .16; this.blinkT = rand(1.8, 6); if (Math.random() < .18) this.blinkT = .3; }
    this.blink = Math.max(0, this.blink - dt);
    let open = clamp(S.eye.x, 0, 1.12);
    if (this.blink > 0) open *= Math.abs(this.blink - .08) / .08;

    /* 耳：片耳ぴくっ、ときどき */
    this.flickT -= dt;
    if (this.flickT <= 0) { this.flickT = rand(1.5, 7); const e = pick(this.ears); e.side.v += e.s * rand(-3.5, -1.5); if (Math.random() < .35) e.fwd.v -= 3; }

    /* 姿勢 */
    const r = this.roll, cr = Math.cos(r), sr = Math.sin(r);
    const sup = Math.hypot(BODY.r[0] * sr, (cr > 0 ? BODY.rb : BODY.r[1]) * cr);
    const wad = Math.sin(this.gait) * this.gaitAmp;
    this.rollG.position.y = sup + Math.abs(Math.cos(this.gait)) * .05 * this.gaitAmp;
    this.rollG.rotation.z = r + wad * .055;
    this.pitchG.rotation.x = S.pitch.x + this.gaitAmp * .035 - (J && J.up ? .1 * (1 - 2 * clamp((J.t - J.wait) / J.air, 0, 1)) : 0);
    this.body.rotation.set(0, S.hy.x * .34 + wad * .03, S.hr.x * .5);
    const sy = clamp(S.sy.x + stretch, .72, 1.22), sx = 1 / Math.sqrt(sy);
    this.root.scale.set(this.size * sx, this.size * sy, this.size * sx);
    this.root.position.set(this.x, (this.lift + this.perchY), this.z); this.root.rotation.y = this.yaw;

    const U = this.U;
    const br = Math.sin(this.breath) * .011 * (o.breathK < .7 ? 2 : 1);
    U.uBody.value.set(br, this.wob, this.wobPh, 0);
    U.uJig.value.copy(this.jig);
    U.uCenter.value.set(this.x, 0, this.z);

    /* 耳 */
    const rollK = clamp(Math.abs(sr) + (cr < 0 ? 1 : 0), 0, 1);
    const airK = J && J.up ? clamp(1 - 2 * (J.t - J.wait) / J.air, -1, 1) : 0;
    for (let i = 0; i < 2; i++) {
      const e = this.ears[i], E = e.s < 0 ? o.earL : o.earR;
      e.fwd.t = (E ? E[0] : 0) - airK * .5 - this.gaitAmp * .12 * Math.abs(gs) - rollK * .5;
      e.side.t = (E ? E[1] : 0) + rollK * .55 + e.lean + Math.sin(this.t * .7 + i * 2) * .015;
      e.fwd.step(dt); e.side.step(dt);
      const piv = _p.set(e.s * .29, 1.66, -.04);
      e.m.makeRotationFromEuler(new THREE.Euler(clamp(e.fwd.x, -1.45, .6), 0, clamp(-e.s * e.side.x, -1.4, 1.4), 'XZY'));
      const t = new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z);
      const k = new THREE.Matrix4().makeScale(e.k, e.k, e.k);
      e.m.multiply(k).multiply(t).multiply(partMatrix(e.S));
      e.m.premultiply(t.makeTranslation(piv.x, piv.y, piv.z));
    }
    /* 前足：顔へもっていって、こする */
    const g = clamp(S.groom.x, 0, 1.05), rub = Math.sin(this.t * 9);
    let away = 0;
    for (const a of this.arms) {
      const [rx, ry] = [a.S.c[0], a.S.c[1]];
      const lift = a.s < 0 ? o.armL : o.armR;
      let x = lerp(rx, a.s * (.27 + rub * .05), g), y = lerp(ry, 1.06 + Math.cos(this.t * 9 + (a.s > 0 ? .6 : 0)) * .1, g);
      y += lift * .34 + wad * a.s * .07; x += lift * a.s * .1;
      const z = lerp(a.S.c[2], frontZ(x, y) + .02, clamp(g + Math.abs(lift), 0, 1)) + wad * a.s * .05 + o.reach * .1;
      a.m.makeRotationZ(a.s * g * .5).setPosition(x, y, z);
      away = Math.max(away, Math.hypot(x - rx, y - ry));
    }
    this.armRest.value = clamp(1 - away * 5, 0, 1);
    /* 後ろ足 */
    for (const f of this.feet) {
      const ph = this.gait + (f.s > 0 ? Math.PI : 0), up = Math.max(0, Math.sin(ph)) * this.gaitAmp;
      const air = J && J.up ? Math.sin(Math.PI * clamp((J.t - J.wait) / J.air, 0, 1)) : 0;
      const wig = o.kickFeet * Math.sin(this.t * 11 + f.s * 1.6);
      f.m.makeRotationX(-up * .35 + air * .5 + wig * .4).setPosition(f.S.c[0], f.S.c[1] + up * .1 - air * .02 + Math.max(0, wig) * .08, f.S.c[2] + Math.cos(ph) * .1 * this.gaitAmp - air * .12);
    }

    /* 顔：顔を向けるぶんだけ、体の表面をすべる */
    const hy = S.hy.x * .5, hp = S.hp.x, fur = U.uFur.value;
    const deform = p => {
      const b = br * Math.exp(-(((p.y - .7) / .9) ** 2)); p.x *= 1 + b * .7; p.z *= 1 + b; p.y += b * .25 * p.y;
      const a = this.wob, ph = this.wobPh;
      p.x *= 1 + a * .06 * Math.sin(ph - p.y * 3.2); p.z *= 1 + a * .05 * Math.sin(ph * 1.13 - p.y * 2.7 + 1.4); p.y *= 1 + a * .035 * Math.sin(ph * 1.21 + p.x * 2.4);
      return p.addScaledVector(this.jig, (1 - smooth(.5, 1.9, p.y)) * smooth(0, .45, p.y));
    };
    const sn2 = o.sniff > 0 ? o.sniff : (() => { this.noseT -= dt; if (this.noseT < -.7) this.noseT = rand(1.2, 5); return this.noseT < 0 ? .7 : 0; })();
    const twitch = sn2 * Math.sin(this.t * 24);
    for (const e of this.eyes) {
      facePoint(e.s * this.eyeX, EYE[1], fur * .5, hy, hp, e.g.position, _n);
      _n.x *= .5; _n.y *= .5; e.g.quaternion.setFromUnitVectors(_Z, _n.normalize()); deform(e.g.position);
      (e.s < 0 ? U.uEye0 : U.uEye1).value.copy(e.g.position); if (open <= .16) (e.s < 0 ? U.uEye0 : U.uEye1).value.y = -9;   // 閉じた目の上は、毛でうめる
      e.open.visible = open > .16; e.lid.visible = open <= .16; e.open.scale.y = 1.02 * clamp(open, .16, 1.12);
    }
    facePoint(0, NOSE_Y + twitch * .006, fur * .5, hy, hp, this.nose.position, _n);
    this.nose.quaternion.setFromUnitVectors(_Z, _n); deform(this.nose.position); U.uNose.value.copy(this.nose.position);
    this.nose.scale.set(1 + twitch * .07, 1 - twitch * .1, 1);
    facePoint(0, 1.262, fur * .4, hy, hp, this.lips.position, _n);
    this.lips.quaternion.setFromUnitVectors(_Z, _n); deform(this.lips.position); U.uMouth.value.copy(this.lips.position);
    const chew = o.munch * Math.sin(this.t * 13);
    this.lips.scale.set(1 + chew * .12, 1 + chew * .22 + o.munch * .05, 1);
    const mo = clamp(S.mouth.x, 0, 1);
    this.mouthO.visible = mo > .08;
    if (this.mouthO.visible) { facePoint(0, 1.208, fur * .7, hy, hp, this.mouthO.position, _n); this.mouthO.quaternion.setFromUnitVectors(_Z, _n); deform(this.mouthO.position); this.mouthO.scale.set(mo, mo * 1.1, .4); }

    this.root.updateMatrixWorld(true);
    this.sphere.c.set(0, .72, 0).applyMatrix4(this.body.matrixWorld); this.sphere.r = 1.08 * this.size;
  }
  /* 遠いほど毛の層を減らす */
  lod(px) {
    const keep = px > 420 ? SHELLS : px > 130 ? Math.ceil(SHELLS * .6) : px > 60 ? 2 : 1;
    if (keep === this.keep) return; this.keep = keep;
    for (const list of this.shells) for (let i = 1; i <= SHELLS; i++) {
      const k = Math.round(i * keep / SHELLS), on = k !== Math.round((i - 1) * keep / SHELLS);
      list[i].visible = on;
    }
  }
}
