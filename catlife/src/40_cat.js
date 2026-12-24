/* ================= 一匹ずつの体・顔・耳・手足・しっぽと、その動き ================= */
const MAX_SHELLS = 5, FUR = .032, HAIR_W = .0050;
const HAIRS = { body: 40000, ear: 1900, paw: 1100, hind: 800, tail: 6500 };
const GEO = {};
function geos() {
  if (GEO.body) return GEO;
  const lite = LITE, k = lite ? .55 : 1;
  const make = (S, kind, n) => {
    const g = partGeometry(S, kind, lite); g.userData.lo = partGeometry(S, kind, lite, .55);
    g.userData.hair = hairGeometry(g, kind, Math.round(n * k)); return g;
  };
  GEO.body = make(BODY, 0, HAIRS.body);
  GEO.ear = [-1, 1].map(s => make(EAR(s), 1, HAIRS.ear));
  GEO.paw = [-1, 1].map(s => make(PAW(s), 2, HAIRS.paw));
  GEO.hind = [-1, 1].map(s => make(HIND(s), 3, HAIRS.hind));
  const t = tailGeometry(lite); t.userData.lo = tailGeometry(lite, .6); t.userData.hair = hairGeometry(t, 4, Math.round(HAIRS.tail * k)); GEO.tail = t;
  return GEO;
}
/* 同じ頂点を使い回しながら、本数だけ子ごとに変えられる形 */
function shareGeo(g) { const c = new THREE.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setIndex(g.index); c.userData.n = g.userData.n; return c; }

function faceAngles(x, y) {
  const u = (y - BODY.c[1]) / (y >= BODY.c[1] ? BODY.r[1] : BODY.rb), p = y >= BODY.c[1] ? BODY.p[0] : BODY.p[1];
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
const frontZ = (x, y) => {
  const up = y >= BODY.c[1], u = Math.abs(y - BODY.c[1]) / (up ? BODY.r[1] : BODY.rb), p = up ? BODY.p[0] : BODY.p[1];
  const h = Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, u), p)), 1 / p);
  return BODY.r[2] * Math.sqrt(Math.max(0, h * h - (x / BODY.r[0]) ** 2));
};

/* しっぽの形（右側に出す場合）。4 つの点のベジェ曲線 */
const TAILS = {
  up:    [[0, .55, -1.0], [1.05, .22, -1.40], [1.70, .76, -.95], [1.40, 1.38, -.72]],   // 原画の子
  short: [[0, .75, -1.0], [.60, .55, -1.45], [1.28, .80, -1.15], [1.45, 1.08, -.85]],  // くるんと短い
  long:  [[0, .60, -1.0], [1.05, .22, -1.65], [2.00, 1.15, -1.05], [1.25, 1.92, -.80]],
  raise: [[0, .80, -1.0], [0, .80, -1.80], [0, 1.75, -1.85], [.22, 2.22, -1.40]],      // 歩くとき、ぴんと立てる
  back:  [[0, .78, -1.0], [0, .82, -1.62], [0, .92, -2.05], [0, 1.18, -2.40]],         // 走るとき
  wrap:  [[0, .30, -1.0], [1.55, .14, -1.15], [1.78, .16, .50], [.72, .19, 1.18]],     // 体に巻きつける
  side:  [[0, .55, -1.02], [1.35, .28, -1.35], [1.90, .42, -.10], [1.45, .70, .62]],   // 自分で見える所へ
  low:   [[0, .45, -1.02], [.35, .16, -1.75], [1.10, .14, -1.75], [1.62, .22, -1.22]],
};

const V3 = a => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
function tube(points, r) {
  const c = new THREE.CatmullRomCurve3(points), list = [new THREE.TubeGeometry(c, 14, r, 6, false)];
  for (const p of [points[0], points[points.length - 1]]) list.push(new THREE.SphereGeometry(r, 8, 6).translate(p.x, p.y, p.z));
  return list;
}
/* 何本もの線を 1 つの形にまとめる（描く回数を減らす） */
function mergeGeo(list) {
  const pos = [], nor = [], idx = []; let base = 0;
  for (const g of list) {
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    for (const v of g.index.array) idx.push(v + base);
    base += p.length / 3; g.dispose();
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); m.setIndex(idx);
  return m;
}
/* 顔の上の線（口・ひげ）：根もとの点のまわりに、体の面に沿って置く */
function faceLines(anchor, strokes, r, mat, lift) {
  const base = facePoint(anchor[0], anchor[1], lift, 0, 0, new THREE.Vector3(), _n), inv = new THREE.Quaternion().setFromUnitVectors(_Z, _n).invert();
  const g = new THREE.Mesh(mergeGeo(strokes.flatMap(s => tube(s.map(([x, y, l = 0]) => facePoint(x, y, lift + l).sub(base).applyQuaternion(inv)), r))), mat);
  g.userData.at = anchor; g.userData.lift = lift;
  return g;
}

class Cat {
  constructor(def) {
    this.def = def; this.id = def.id; this.name = def.name; this.size = def.size; this.per = def.per;
    const G = geos();
    const U = this.U = {
      uBody: { value: new THREE.Vector4() }, uPose: { value: new THREE.Vector4() }, uJig: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3() },
      uFur: { value: FUR * (def.fur || 1) }, uSize: { value: def.size }, uLen: { value: def.fur || 1 }, uWidth: { value: HAIR_W }, uTailR: { value: def.tailR || 1 },
      uCenter: { value: new THREE.Vector3() }, uDensity: { value: LITE ? 40 : 58 }, uRimK: { value: def.rim || .5 },
      uDentP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uDentS: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      uT0: V3([0, 0, 0]), uT1: V3([0, 0, 0]), uT2: V3([0, 0, 0]), uT3: V3([0, 0, 0]),
      uCoat: { value: def.coat }, cBase: V3(def.base), cA: V3(def.cA || def.base), cB: V3(def.cB || def.base), cPink: V3(def.pink || [.90, .80, .775]),
      uEye0: { value: new THREE.Vector3() }, uEye1: { value: new THREE.Vector3() }, uNose: { value: new THREE.Vector3() }, uMouth: { value: new THREE.Vector3() },
    };
    this.root = new THREE.Group(); this.rollG = new THREE.Group(); this.pitchG = new THREE.Group(); this.body = new THREE.Group();
    this.root.add(this.rollG); this.rollG.add(this.pitchG); this.pitchG.add(this.body);
    this.body.position.y = -BODY.c[1];

    this.shells = []; this.hairs = [];
    const part = (geo, kind, side = 0, armRest = { value: 1 }) => {
      const local = { value: new THREE.Matrix4() }, P = { uLocal: local, uPart: { value: kind }, uSide: { value: side }, uRestArm: armRest };
      const base = new THREE.Mesh(geo, furMaterial(U, P, 0)); base.frustumCulled = false; this.body.add(base);
      const list = [];
      for (let i = 1; i <= MAX_SHELLS; i++) { const m = new THREE.Mesh(geo.userData.lo, furMaterial(U, P, i / MAX_SHELLS)); m.frustumCulled = false; this.body.add(m); list.push(m); }
      this.shells.push(list);
      const h = new THREE.Mesh(shareGeo(geo.userData.hair), hairMaterial(U, P)); h.frustumCulled = false; this.body.add(h); this.hairs.push(h);
      return local.value;
    };
    this.armRest = { value: 1 };
    part(G.body, 0, 0, this.armRest).copy(partMatrix(BODY));
    const earScale = def.earSize || [1, 1];
    this.ears = [-1, 1].map((s, i) => ({ s, k: earScale[i] * (def.ear || 1), lean: def.earLean ? def.earLean[i] : 0, S: EAR(s), m: part(G.ear[i], 1, s),
      fwd: new Spring(0, 2.3, .38), side: new Spring(0, 2.3, .4) }));
    this.arms = [-1, 1].map((s, i) => ({ s, S: PAW(s), m: part(G.paw[i], 2, s) }));
    this.feet = [-1, 1].map((s, i) => ({ s, S: HIND(s), m: part(G.hind[i], 3, s) }));
    part(G.tail, 4);

    /* 顔 */
    const fur = U.uFur.value, er = .075 * (def.eye || 1);
    this.eyeX = EYE[0] * (def.eyeGap || 1);
    const eyeMat = eyeMaterial(def.iris || [.215, .165, .145], def.ring || [0, 0, 0, 0]);
    const lidMat = softMaterial(def.lid || [86, 66, 60], 0);
    this.eyes = [-1, 1].map(s => {
      const g = new THREE.Group(), open = new THREE.Mesh(new THREE.SphereGeometry(er, 32, 24), eyeMat);
      open.scale.set(1.02, .97, .55);
      const lid = new THREE.Mesh(new THREE.TorusGeometry(er * .9, er * .14, 8, 24, Math.PI * .8), lidMat);
      lid.rotation.z = Math.PI * 1.1; lid.position.set(0, er * .45, er * .42); lid.scale.y = .62; lid.visible = false;
      g.add(open, lid); this.body.add(g);
      return { s, g, open, lid };
    });
    {
      const g = new THREE.SphereGeometry(.040, 24, 18), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / .040; p.setXYZ(i, p.getX(i) * (.98 + .42 * y), p.getY(i) * .56, p.getZ(i) * .5); }
      g.computeVertexNormals();
      this.nose = new THREE.Mesh(g, softMaterial(def.noseC || [182, 122, 108])); this.body.add(this.nose);
    }
    const lipMat = softMaterial(def.lipC || [152, 108, 94], .04);
    this.lips = faceLines([0, 1.385], [
      [[0, 1.428], [0, 1.405], [0, 1.386]],
      ...[-1, 1].map(s => [[0, 1.386], [s * .040, 1.357], [s * .080, 1.354], [s * .115, 1.376]]),
    ], .0085, lipMat, fur * .9);
    this.body.add(this.lips);
    const wMat = softMaterial(def.whiskC || [158, 128, 114], 0);
    this.whiskers = [-1, 1].map(s => {
      const w = faceLines([s * .62, 1.385], [
        [[s * .52, 1.420], [s * .61, 1.434, .008], [s * .715, 1.428, .03]],
        [[s * .52, 1.362], [s * .61, 1.350, .008], [s * .705, 1.318, .03]],
      ], .0068, wMat, fur * 1.25);
      this.body.add(w); return w;
    });
    this.mouthO = new THREE.Mesh(new THREE.SphereGeometry(.036, 20, 14), softMaterial([150, 82, 84])); this.mouthO.visible = false; this.body.add(this.mouthO);
    this.tongue = new THREE.Mesh(new THREE.SphereGeometry(.042, 16, 12), softMaterial([238, 156, 158])); this.tongue.visible = false; this.body.add(this.tongue);
    scene.add(this.root);

    this.x = 0; this.z = 0; this.yaw = 0; this.vx = 0; this.vz = 0; this.yawV = 0; this.walk = 0; this.gait = 0; this.gaitAmp = 0;
    this.roll = 0; this.rollV = 0; this.rollDrive = 0; this.rollGoal = 0; this.lift = 0; this.perchY = 0; this.jmp = null;
    this.sp = { hy: new Spring(0, 1.4, .8), hp: new Spring(0, 1.5, .75), hr: new Spring(0, 1.2, .75), pitch: new Spring(0, 1.2, .7),
      sy: new Spring(1, 2.9, .28), groom: new Spring(0, 1.7, .9), mouth: new Spring(0, 4, .8), eye: new Spring(1, 7, 1),
      stretch: new Spring(0, .9, .85), spread: new Spring(0, 1.0, .8), tuck: new Spring(0, 1.3, .85), lie: new Spring(0, .75, .72) };
    this.jig = new THREE.Vector3(); this.jigV = new THREE.Vector3(); this.pvx = 0; this.pvz = 0;
    this.wind = new THREE.Vector3(); this.windV = new THREE.Vector3();
    this.tailSide = def.tailSide || 1; this.tailP = TAILS[def.tail].map(p => new THREE.Vector3(p[0] * this.tailSide, p[1], p[2])); this.tailV = this.tailP.map(() => new THREE.Vector3());
    this.tailPh = rand(6);
    this.wob = 0; this.wobPh = rand(6); this.breath = rand(6); this.breathRate = 1.8 / Math.sqrt(def.size) * rand(.9, 1.1);
    this.blinkT = rand(1, 4); this.blink = 0; this.blinkLen = .18; this.t = rand(100); this.flickT = rand(1, 5); this.speedK = rand(.88, 1.14);
    this.sphere = { c: new THREE.Vector3(), r: 0 }; this.ready = {}; this.clock = 0; this.last = ''; this.before = '';
  }

  kick(a, dir) {
    this.wob = Math.min(1.2, this.wob + a);
    if (dir) { this.jigV.x += dir.x * a * 1.1; this.jigV.z += dir.z * a * 1.1; } else this.jigV.y -= a * 1.2;
  }
  hop(h, dist = 0, air = 0, to = null) {
    if (this.jmp) return false;
    this.jmp = { t: 0, wait: .22, air: air || .3 + Math.sqrt(h) * .34, h, dist, to, from: null, up: false };
    return true;
  }

  animate(dt, o) {
    this.t += dt;
    const S = this.sp;
    S.hy.t = clamp(o.hy, -.8, .8); S.hp.t = clamp(o.hp, -.45, .6); S.hr.t = o.hr; S.pitch.t = o.pitch;
    S.sy.t = o.sy; S.groom.t = o.groom; S.mouth.t = o.mouth; S.eye.t = o.eye;
    S.stretch.t = o.stretch; S.spread.t = o.spread; S.tuck.t = o.tuck; S.lie.t = o.lie;

    /* ジャンプ */
    let stretch = 0;
    const J = this.jmp;
    if (J) {
      J.t += dt;
      if (J.t < J.wait) S.sy.t = .82;
      else {
        if (!J.up) { J.up = true; J.from = { x: this.x, z: this.z, y: this.perchY }; S.sy.v += 2.0; }
        const u = clamp((J.t - J.wait) / J.air, 0, 1);
        if (J.to) { const t = J.to, ux = smooth(0, 1, u); this.x = lerp(J.from.x, t.x, ux); this.z = lerp(J.from.z, t.z, ux); this.perchY = lerp(J.from.y, t.y, u); }
        else { const d = J.dist * dt / J.air * (J.t - dt < J.wait ? 0 : 1); this.x += Math.sin(this.yaw) * d; this.z += Math.cos(this.yaw) * d; }
        this.lift = 4 * J.h * u * (1 - u);
        stretch = (Math.abs(u - .5) * 2) * .05;
        if (u >= 1) { this.lift = 0; this.jmp = null; S.sy.v -= 2.4 + J.h * 1.5; this.kick(.3 + J.h * .5); this.onLand?.(this, J.h); }
      }
    }

    /* 歩く・走る。四本の足を交互に運ぶ */
    const run = smooth(1.5, 3, this.walk);
    this.gaitAmp = damp(this.gaitAmp, this.walk > .02 && !this.jmp ? 1 : 0, 7, dt);
    const prev = this.gait;
    if (this.gaitAmp > .03) this.gait += dt * (4.0 + this.walk * 3.6) * this.speedK / Math.sqrt(this.size);
    const gs = Math.sin(this.gait);
    const adv = this.walk * (.82 + .36 * Math.abs(gs)) * dt;
    this.x += Math.sin(this.yaw) * adv; this.z += Math.cos(this.yaw) * adv;
    if (this.gaitAmp > .5 && Math.floor(prev / Math.PI) !== Math.floor(this.gait / Math.PI)) { this.kick(.05 + run * .06); this.onStep?.(this, run); }

    /* 寝返り・ころがり（起き上がりこぼし） */
    const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n, before = this.roll;
    for (let i = 0; i < n; i++) {
      let acc;
      if (this.rollDrive) acc = (this.rollDrive - this.rollV) * 4.2 - Math.sin(this.roll) * 3.2;
      else { const d = wrapA(this.roll - this.rollGoal); acc = -Math.sin(d) * 7 - this.rollV * (2.2 + 1.8 * Math.max(0, Math.cos(d))); }
      this.rollV += acc * h; this.roll += this.rollV * h;
    }
    const dr = this.roll - before;
    this.x -= Math.cos(this.yaw) * dr * .95 * this.size; this.z += Math.sin(this.yaw) * dr * .95 * this.size;
    if (Math.abs(this.rollV) > .6) this.wob = Math.max(this.wob, Math.min(.55, Math.abs(this.rollV) * .14));
    if (Math.abs(before) < 1.2 && Math.abs(this.roll) >= 1.2) { this.kick(.3); this.onThud?.(this); }

    this.x += this.vx * dt; this.z += this.vz * dt;
    const fr = Math.exp(-dt * 4.5); this.vx *= fr; this.vz *= fr;
    this.yaw = wrapA(this.yaw + this.yawV * dt);
    for (const k in S) S[k].step(dt);

    /* おなかのばねと、毛のなびき */
    const vx = Math.sin(this.yaw) * adv / Math.max(dt, 1e-3) - Math.cos(this.yaw) * this.rollV * .5, vz = Math.cos(this.yaw) * adv / Math.max(dt, 1e-3) + Math.sin(this.yaw) * this.rollV * .5;
    const ax = clamp((vx - this.pvx) / dt, -14, 14), az = clamp((vz - this.pvz) / dt, -14, 14); this.pvx = vx; this.pvz = vz;
    const c = Math.cos(this.yaw), sn = Math.sin(this.yaw), lx = ax * c - az * sn, lz = ax * sn + az * c;
    const lvx = vx * c - vz * sn, lvz = vx * sn + vz * c;
    const vy = (this.lift - (this.pl || 0)) / Math.max(dt, 1e-3); this.pl = this.lift;
    for (let i = 0; i < n; i++) {
      const j = this.jig, v = this.jigV;
      v.x += (-j.x * 120 - v.x * 5 - lx * .2) * h; v.y += (-j.y * 140 - v.y * 5.5) * h; v.z += (-j.z * 120 - v.z * 5 - lz * .2) * h;
      j.addScaledVector(v, h); j.clampLength(0, .12);
      const w = this.wind, wv = this.windV;
      wv.x += ((-lvx * .011 - w.x) * 160 - wv.x * 9) * h; wv.y += ((-vy * .009 - w.y) * 160 - wv.y * 9) * h; wv.z += ((-lvz * .011 - w.z) * 160 - wv.z * 9) * h;
      w.addScaledVector(wv, h); w.clampLength(0, .05);
    }
    this.wob *= Math.exp(-dt * 2.3);
    this.wobPh += dt * 14 / Math.sqrt(this.size);
    this.breath += dt * this.breathRate * o.breathK;

    /* 目とまばたき。ときどき、ゆっくりまばたき */
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blinkLen = Math.random() < .18 ? .9 : .18; this.blink = this.blinkLen; this.blinkT = rand(2, 7); if (Math.random() < .14) this.blinkT = this.blinkLen + .2; }
    this.blink = Math.max(0, this.blink - dt);
    let open = clamp(S.eye.x, 0, 1.12);
    if (this.blink > 0) open *= clamp(Math.abs(this.blink / this.blinkLen - .5) * 2.4 - .1, 0, 1);

    /* 耳：片耳ぴくっ */
    this.flickT -= dt;
    if (this.flickT <= 0) { this.flickT = rand(1.5, 7); const e = pick(this.ears); e.side.v += e.s * rand(-3.2, -1.4); if (Math.random() < .35) e.fwd.v -= 2.6; }

    /* 姿勢：どの向きに傾いても、床に接する高さを求める */
    const r = this.roll, lean = S.lie.x, pitch = S.pitch.x + this.gaitAmp * (.02 + run * .09) - lean - (J && J.up ? .1 * (1 - 2 * clamp((J.t - J.wait) / J.air, 0, 1)) : 0);
    const dx = Math.sin(r), dyy = Math.cos(r) * Math.cos(pitch), dz = -Math.cos(r) * Math.sin(pitch);
    const sup = Math.hypot(BODY.r[0] * dx, (dyy > 0 ? BODY.rb : BODY.r[1]) * dyy, BODY.r[2] * dz) - (BODY.rb - BODY.c[1]);
    const wad = Math.sin(this.gait) * this.gaitAmp;
    this.rollG.position.y = sup + Math.abs(Math.cos(this.gait)) * (.045 + run * .12) * this.gaitAmp;
    this.rollG.rotation.z = r + wad * .045;
    this.pitchG.rotation.x = pitch;
    this.body.rotation.set(0, S.hy.x * .34 + wad * .03, S.hr.x * .5);
    const sy = clamp(S.sy.x + stretch, .72, 1.2), sx = 1 / Math.sqrt(sy);
    this.root.scale.set(this.size * sx, this.size * sy, this.size * sx);
    this.root.position.set(this.x, this.lift + this.perchY, this.z); this.root.rotation.y = this.yaw;

    const U = this.U;
    const br = Math.sin(this.breath) * .010 * (o.breathK < .7 ? 2.2 : 1);
    U.uBody.value.set(br, this.wob, this.wobPh, 0);
    U.uJig.value.copy(this.jig); U.uWind.value.copy(this.wind);
    U.uCenter.value.set(this.x, 0, this.z);
    U.uPose.value.set(clamp(S.stretch.x, 0, 1.1), clamp(S.spread.x + Math.abs(Math.sin(r)) * .4, 0, 1.2), 0, 0);

    /* 耳 */
    const tip = clamp(Math.abs(dx) + (dyy < 0 ? 1 : 0), 0, 1);
    const airK = J && J.up ? clamp(1 - 2 * (J.t - J.wait) / J.air, -1, 1) : 0;
    for (let i = 0; i < 2; i++) {
      const e = this.ears[i], E = e.s < 0 ? o.earL : o.earR;
      e.fwd.t = (E ? E[0] : 0) - airK * .4 - run * .7 - this.gaitAmp * .08 * Math.abs(gs) - tip * .3;
      e.side.t = (E ? E[1] : 0) + tip * .3 + e.lean + Math.sin(this.t * .7 + i * 2) * .015;
      e.fwd.step(dt); e.side.step(dt);
      const piv = _p.set(e.s * .60, 1.80, -.02);
      e.m.makeRotationFromEuler(new THREE.Euler(clamp(e.fwd.x, -1.1, .55), 0, clamp(-e.s * e.side.x, -1.0, 1.0), 'XZY'));
      const t = new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z);
      const k = new THREE.Matrix4().makeScale(e.k, e.k, e.k);
      e.m.multiply(k).multiply(t).multiply(partMatrix(e.S));
      e.m.premultiply(t.makeTranslation(piv.x, piv.y, piv.z));
    }

    /* 前足：顔洗い・なめる・ちょんと触る・のび・しまう */
    const g = clamp(S.groom.x, 0, 1.05), tuck = clamp(S.tuck.x, 0, 1), st = clamp(S.stretch.x, 0, 1);
    let away = 0;
    for (const a of this.arms) {
      const [rx, ry, rz] = a.S.c;
      const lift = a.s < 0 ? o.armL : o.armR, reach = a.s < 0 ? o.reachL : o.reachR;
      let x = rx, y = ry, z = rz, rxx = 0, rzz = 0;
      const ph = this.gait + (a.s > 0 ? 0 : Math.PI), up = Math.max(0, Math.sin(ph)) * this.gaitAmp;
      y += up * (.12 + run * .14); z += Math.cos(ph) * (.14 + run * .2) * this.gaitAmp; rxx = -up * .35;
      if (lift > .001) { const ty = 1.0, tx = a.s * .42; x = lerp(x, tx, lift); y = lerp(y, ty, lift); z = lerp(z, frontZ(tx, ty) + .10, lift); rxx = -1.0 * lift; }
      const mine = g > .01 && (o.paw === 0 || o.paw === a.s);
      if (mine) {
        let tx, ty, tz;
        if (o.groomKind === 'face') { const c = this.t * 5.2; tx = a.s * (.46 + Math.cos(c) * .10); ty = 1.52 + Math.sin(c) * .24; tz = frontZ(tx, ty) + .08; }
        else { tx = a.s * .12; ty = 1.14 + Math.sin(this.t * 7.5) * .025; tz = frontZ(tx, ty) + .13; }
        x = lerp(x, tx, g); y = lerp(y, ty, g); z = lerp(z, tz, g); rxx = lerp(rxx, -1.25, g); rzz = a.s * g * .35;
      }
      y = lerp(y, .11, st); z = lerp(z, .93, st); x = lerp(x, a.s * .46, st);
      x = lerp(x, a.s * .38, tuck); z = lerp(z, .34, tuck); y = lerp(y, .09, tuck);
      z += reach * .42; y += reach * .5; x += reach * a.s * .06;
      a.m.makeRotationFromEuler(new THREE.Euler(rxx - reach * .6, 0, rzz)).setPosition(x, y, z);
      if (st < .5) away = Math.max(away, Math.hypot(x - rx, y - ry));
    }
    this.armRest.value = clamp(1 - away * 4, 0, 1);
    /* 後ろ足 */
    for (const f of this.feet) {
      const ph = this.gait + (f.s > 0 ? Math.PI : 0), up = Math.max(0, Math.sin(ph)) * this.gaitAmp;
      const air = J && J.up ? Math.sin(Math.PI * clamp((J.t - J.wait) / J.air, 0, 1)) : 0;
      const wig = o.kick * Math.sin(this.t * 11 + f.s * 1.6), L = clamp(lean, 0, 1.3);
      f.m.makeRotationX(-up * .35 + air * .5 + wig * .4 - L * .5).setPosition(f.S.c[0] * (1 + L * .06), f.S.c[1] + up * (.11 + run * .1) + Math.max(0, wig) * .09 + L * .10, f.S.c[2] + Math.cos(ph) * (.13 + run * .18) * this.gaitAmp - air * .12 + L * .72);
    }

    /* しっぽ：形を選び、ばねで追いかける（急に止まると行きすぎる） */
    let shape = o.tail || this.def.tail;
    if (!o.tail && this.gaitAmp > .4) shape = run > .4 ? 'back' : 'raise';
    const P = TAILS[shape], side = o.tailSide || this.tailSide;
    this.tailPh += dt * o.swayF;
    for (let i = 0; i < 4; i++) {
      const k = i / 3, sway = Math.sin(this.tailPh - i * .9) * o.swayA * k * k;
      const tx = P[i][0] * side + sway, ty = P[i][1] + Math.abs(sway) * .12 * (shape === 'wrap' ? 0 : 1), tz = P[i][2];
      const p = this.tailP[i], v = this.tailV[i];
      const stiff = i === 0 ? 120 : i === 1 ? 60 : i === 2 ? 38 : 28, damping = i === 0 ? 14 : i === 1 ? 8 : 6;
      for (let s = 0; s < n; s++) {
        v.x += ((tx - p.x) * stiff - v.x * damping - lx * .45 * k) * h;
        v.y += ((ty - p.y) * stiff - v.y * damping) * h;
        v.z += ((tz - p.z) * stiff - v.z * damping - lz * .45 * k) * h;
        p.addScaledVector(v, h);
      }
    }
    for (let i = 0; i < 4; i++) U['uT' + i].value.copy(this.tailP[i]);

    /* 顔：顔を向けるぶんだけ、体の表面をすべる */
    const hy = S.hy.x * .5, hp = S.hp.x, fur = U.uFur.value, P4 = U.uPose.value;
    const deform = p => {
      const b = br * Math.exp(-(((p.y - 1) / 1.1) ** 2)); p.x *= 1 + b * .7; p.z *= 1 + b; p.y += b * .25 * p.y;
      const a = this.wob, ph = this.wobPh;
      p.x *= 1 + a * .06 * Math.sin(ph - p.y * 2.4); p.z *= 1 + a * .05 * Math.sin(ph * 1.13 - p.y * 2.0 + 1.4); p.y *= 1 + a * .035 * Math.sin(ph * 1.21 + p.x * 1.9);
      if (P4.x > .001) { const fz = smooth(-.35, 1.05, p.z), rz = smooth(.45, -1.05, p.z), hi = smooth(0, 1.3, p.y); p.z *= 1 + P4.x * .16; p.y += P4.x * hi * (rz * .42 - fz * .52); p.x *= 1 - P4.x * .06; }
      const sp = P4.y * Math.exp(-p.y * p.y * 1.6); p.x *= 1 + sp * .14; p.z *= 1 + sp * .09;
      return p.addScaledVector(this.jig, (1 - smooth(.7, 2.4, p.y)) * smooth(0, .6, p.y));
    };
    const on = (g3, x, y, lift) => { facePoint(x, y, lift, hy, hp, g3.position, _n); g3.quaternion.setFromUnitVectors(_Z, _n); deform(g3.position); return g3.position; };
    for (const e of this.eyes) {
      facePoint(e.s * this.eyeX, EYE[1], fur * .75, hy, hp, e.g.position, _n);
      _n.x *= .5; _n.y *= .5; e.g.quaternion.setFromUnitVectors(_Z, _n.normalize()); deform(e.g.position);
      const u = (e.s < 0 ? U.uEye0 : U.uEye1).value; u.copy(e.g.position); if (open <= .16) u.y = -9;
      e.open.visible = open > .16; e.lid.visible = open <= .16; e.open.scale.y = .97 * clamp(open, .16, 1.12);
    }
    U.uNose.value.copy(on(this.nose, 0, NOSE_Y, fur * .8));
    U.uMouth.value.copy(on(this.lips, 0, 1.385, this.lips.userData.lift));
    for (let i = 0; i < 2; i++) { const w = this.whiskers[i]; on(w, w.userData.at[0], w.userData.at[1], w.userData.lift); }
    const mo = clamp(S.mouth.x, 0, 1);
    this.mouthO.visible = mo > .08;
    if (this.mouthO.visible) { on(this.mouthO, 0, 1.335, fur * .8); this.mouthO.scale.set(mo * .9, mo, .4); }
    const lick = o.lick && g > .6 || o.lick === 2;
    this.tongue.visible = lick;
    if (lick) { const k = .5 + .5 * Math.sin(this.t * 13); on(this.tongue, 0, 1.335 - k * .04, fur * (1 + k * 1.2)); this.tongue.scale.set(.85, .7 + k * .5, .45); }

    this.root.updateMatrixWorld(true);
    this.sphere.c.set(0, 1.0, 0).applyMatrix4(this.body.matrixWorld); this.sphere.r = 1.17 * this.size;
  }
  /* 画面の上の大きさに合わせて、毛の本数と重ね毛を減らす。減らすぶん 1 本を太くする */
  lod(px) {
    const f0 = px > 560 ? 1 : px > 330 ? .7 : px > 190 ? .45 : px > 110 ? .3 : .2;
    const frac = clamp(f0 * Q.strands, .08, 1), sh = Math.max(2, Math.round(Q.shells * (px > 330 ? 1 : px > 110 ? .7 : .5)));
    if (frac === this.frac && sh === this.nsh) return; this.frac = frac; this.nsh = sh;
    this.U.uWidth.value = HAIR_W * clamp(1 / Math.sqrt(frac), 1, 2.6) * (LITE ? 1.2 : 1);
    for (const m of this.hairs) m.geometry.setDrawRange(0, Math.floor(m.geometry.userData.n * frac) * 9);
    for (const list of this.shells) {
      for (let i = 0; i < MAX_SHELLS; i++) list[i].visible = false;
      for (let k = 1; k <= sh; k++) { const i = Math.round(k * MAX_SHELLS / sh) - 1; list[i].visible = true; }
    }
  }
}
