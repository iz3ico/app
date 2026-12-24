/* ================= 一匹ずつの体・顔・耳・うで・手足・しっぽと、その動き ================= */
const SHELLS = LITE ? 5 : 9;
const HAIRS = LITE ? { body: 8000, ear: 500, arm: 700, tail: 500 } : { body: 36000, ear: 2400, arm: 2600, tail: 2000 };
let GEO = null;
function geos() {
  if (GEO) return GEO;
  const make = (S, nh, self) => { const g = partGeometry(S, LITE, 1, self); g.userData.lo = partGeometry(S, LITE, .55, self); g.userData.hair = hairGeometry(g.userData.lo, nh); return g; };
  GEO = { body: make(BODY, HAIRS.body, 0), ear: [-1, 1].map((s, i) => make(EAR(s), HAIRS.ear, 1 + i)), arm: [-1, 1].map((s, i) => make(ARM(s), HAIRS.arm, 3 + i)), tail: make(TAIL, HAIRS.tail, 5) };
  return GEO;
}
/* 体の正面で、(x, y) にある点の緯度・経度 */
function faceAngles(x, y) {
  const t = (CUT.arcOfY(clamp(y, .06, 2.11)) - .5) * Math.PI, q = CUT.byY(clamp(y, .06, 2.11));
  return [t, Math.asin(clamp(x / Math.max(.05, q[1]), -.99, .99))];
}
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _Z = new THREE.Vector3(0, 0, 1), _X = new THREE.Vector3(1, 0, 0);
const _v2 = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m1 = new THREE.Matrix4();
function facePoint(x, y, lift, hy = 0, hp = 0, outP = new THREE.Vector3(), outN = new THREE.Vector3()) {
  const [t, th] = faceAngles(x, y);
  const tt = clamp(t - hp * .42, -1.45, 1.45); surfPoint(BODY, tt, th + hy, outP); surfNormalAt(BODY, tt, th + hy, outP, outN);
  outP.y += BODY.c[1]; return outP.addScaledVector(outN, lift);
}

const FUR = .040;          // 毛の基本の長さ
const FOOT_GAP = .0;
const lidMat = softMaterial([59, 39, 32], 0);
const tongueMat = softMaterial([226, 132, 134], .08), mouthMat = softMaterial([128, 66, 62], .02);
/* 手足の肌：うっすら産毛のある桃色。ふちと下がわは、少し赤みが濃くなる */
const skinMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN, vP, vO; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vP = mv.xyz;
    vO = (modelMatrix * vec4(position, 1.)).xyz - modelMatrix[3].xyz; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vN, vP, vO;
    float h3(vec3 p){ p = fract(p * .3183099 + vec3(.71,.113,.419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y),
                 mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }
    void main(){ vec3 n = normalize(vN), v = normalize(-vP);
      float rim = pow(1. - clamp(dot(n, v), 0., 1.), 1.6);
      float up = clamp(.5 + .5 * dot(n, normalize(vec3(.2, .8, .55))), 0., 1.);
      vec3 col = mix(vec3(.880, .650, .560), vec3(.992, .822, .740), up);
      col = mix(col, vec3(.890, .640, .545), rim * .55);
      vec3 g = vO * 130.; float aa = 1. - smoothstep(.5, 1.4, length(fwidth(g)));
      col *= 1. + (vn(g) - .5) * .065 * aa;
      col = mix(col, vec3(1., .93, .88), rim * rim * .35);
      gl_FragColor = vec4(col, 1.); }` });
const skinDark = softMaterial([214, 148, 130], 0);
const toothMat = softMaterial([255, 250, 238], .1), whiskMat = softMaterial([172, 138, 120], 0), browMat = softMaterial([192, 154, 122], 0);
function ball(r, sx, sy, sz, x, y, z, mat, rx = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); return m;
}
/* 桃色のちいさな手：まるいこぶしに、そろえた指が4本。指先は内がわの下を向く */
function makeHand(s) {
  const g = new THREE.Group();
  g.add(ball(.084, 1.02, 1.0, .76, 0, .004, -.006, skinMat));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (let i = 0; i < 4; i++) {
    const u = i - 1.5, x = u * .0385, y = -.062 + u * u * .0062;
    g.add(ball(.0245, .92, 1.45, 1.05, x, y, .020, skinMat, -.25, u * .14));
    if (i < 3) { const xm = x + .0192; g.add(tube([V(xm, y - .024, .038), V(xm - u * .001, y - .004, .050), V(xm - u * .002, y + .014, .054)], .0034, skinDark)); }
  }
  g.scale.setScalar(1.2);
  g.rotation.z = -s * .78;
  const out = new THREE.Group(); out.add(g);
  return out;
}
function makeFoot() {
  const g = new THREE.Group();
  g.add(ball(.105, 1.08, .62, 1.30, 0, .006, -.03, skinMat));
  for (let i = 0; i < 4; i++) {
    const u = i - 1.5;
    g.add(ball(.034, .98, 1.06, 1.45, u * .052, -.012, .094 - u * u * .010, skinMat, 0, 0));
    if (i < 3) g.add(tube([new THREE.Vector3((u + .5) * .052, .000, .140 - Math.abs(u + .5) * .012), new THREE.Vector3((u + .5) * .052, .030, .112), new THREE.Vector3((u + .5) * .052, .046, .074)], .0033, skinDark));
  }
  return g;
}
/* ひまわりの種 */
const seedGeo = (() => {
  const g = new THREE.SphereGeometry(1, 24, 18), p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = .62 * (1 - .42 * Math.max(0, y) ** 2);
    p.setXYZ(i, x * w * .085, y * .125, z * .042);
    const stripe = Math.abs(Math.sin(Math.atan2(x, Math.abs(z) + .2) * 4.2)) > .86 || Math.abs(x) > .93;
    const c = stripe ? [.90, .86, .78] : [.30, .25, .22]; col.push(...c);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
})();
const seedMat = new THREE.ShaderMaterial({ vertexColors: true,
  vertexShader: `varying vec3 vN, vC; void main(){ vC = color; vN = normalize(normalMatrix * normal); vec4 w = vec4(position, 1.);
    #ifdef USE_INSTANCING
    w = instanceMatrix * w; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * w; }`,
  fragmentShader: `varying vec3 vN, vC; void main(){ vec3 n = normalize(vN); gl_FragColor = vec4(vC * (.82 + .2 * n.y + .1 * n.z) + .14 * pow(max(dot(n, normalize(vec3(.3, .75, .6))), 0.), 16.), 1.); }` });
/* 原画の顔の小物の位置（体の中の座標）。左右は平均してそろえる */
const sym = (l, r) => { const a = pixToBody(...l), b = pixToBody(...r); return [Math.abs(b[0] - a[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; };
const WHISK = [[sym([561, 847], [1270, 867]), sym([492, 824], [1346, 855]), sym([425, 819], [1422, 856])],
               [sym([550, 883], [1272, 906]), sym([486, 896], [1345, 920]), sym([422, 911], [1417, 948])]];
const BROW = sym([730, 583], [1131, 590]);
const BLUSH = sym([506, 856], [1300, 894]);
const V3 = a => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });

function tube(points, r, mat) {
  const c = new THREE.CatmullRomCurve3(points), g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 20, r, 8, false), mat));
  for (const p of [points[0], points[points.length - 1]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat); s.position.copy(p); g.add(s); }
  return g;
}

class Animal {
  constructor(def) {
    this.def = def; this.name = def.name; this.size = def.size; this.per = def.per;
    const F = this.face = FACE, G = geos();
    const U = this.U = {
      uBody: { value: new THREE.Vector4() }, uJig: { value: new THREE.Vector3() }, uFur: { value: FUR * (def.fur || 1) }, uSize: { value: def.size },
      uCenter: { value: new THREE.Vector3() }, uSeed: { value: rand(30) }, uDensity: { value: LITE ? 54 : 78 }, uRuffle: { value: 0 }, uWidth: { value: LITE ? .0052 : .0038 },
      uDentP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uDentS: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      cTop: V3(def.top), cWhite: V3(def.white), cEar: V3(def.ear), cEarIn: V3(def.earIn), cTail: V3(def.tail || def.white), cPatch: V3(def.patch || def.ear), cBlush: V3(def.blush || [1, .78, .75]),
      uBack: { value: def.back || 0 }, uCheek: { value: 0 }, uBl0: { value: new THREE.Vector3(-9) }, uBl1: { value: new THREE.Vector3(-9) },
      uMap: { value: MAP }, uMapBox: { value: new THREE.Vector4(...MAPBOX) },
      uRef: { value: new THREE.Vector4(REF.x, Math.sin(REF.faceYaw), Math.cos(REF.faceYaw), 0) },
      uEye0: { value: new THREE.Vector3() }, uEye1: { value: new THREE.Vector3() }, uNose: { value: new THREE.Vector3() }, uMouth: { value: new THREE.Vector3() },
    };
    this.root = new THREE.Group(); this.rollG = new THREE.Group(); this.pitchG = new THREE.Group(); this.body = new THREE.Group();
    this.root.add(this.rollG); this.rollG.add(this.pitchG); this.pitchG.add(this.body);
    this.body.position.y = -BODY.c[1];

    this.shells = []; this.hairs = [];
    const part = (geo, kind, side = 1) => {
      const local = { value: new THREE.Matrix4() }, P = { uLocal: local, uPart: { value: kind }, uSide: { value: side } };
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
      const S = EAR(s);
      const m4 = partMatrix(S), pivot = new THREE.Vector3(0, -S.r[1] * .6, 0).applyMatrix4(m4);
      return { s, pivot, rest: m4, len: es[0], wid: es[1], lean: def.earLean ? def.earLean[i] : 0, m: part(G.ear[i], 1, s), back: new Spring(0, 2.2, .32), out: new Spring(0, 2.0, .34) };
    });
    this.arms = [-1, 1].map((s, i) => {
      const sh = new THREE.Vector3(...SHOULDER(s)), v0 = new THREE.Vector3(...HAND(s)).sub(sh);
      const hand = makeHand(s); this.body.add(hand);
      return { s, sh, v0, rest: partMatrix(ARM(s)), m: part(G.arm[i], 3, s), hand };
    });
    this.feet = [-1, 1].map(s => { const g = makeFoot(); this.body.add(g); return { s, g }; });
    this.tail = { m: part(G.tail, 4), rest: partMatrix(TAIL), k: def.tailSize || 1, ang: new Spring(0, 1.7, .25), ph: rand(6), amp: 0, f: 6 };
    this.seed = new THREE.Mesh(seedGeo, seedMat); this.seed.visible = false; this.body.add(this.seed);

    /* 顔 */
    const er = .090 * (def.eye || 1);
    this.eyeX = F.eyeX;
    this.eyes = [-1, 1].map(s => {
      const g = new THREE.Group(), open = new THREE.Mesh(new THREE.SphereGeometry(er, 32, 24), eyeMat);
      open.scale.set(.96, 1.08, .64);
      const lid = new THREE.Mesh(new THREE.TorusGeometry(er * .92, er * .15, 8, 24, Math.PI * .76), def.lid ? softMaterial(def.lid, .02) : lidMat);
      lid.rotation.z = Math.PI * 1.12; lid.position.set(0, er * .48, er * .56); lid.scale.y = .62; lid.visible = false;
      g.add(open, lid); this.body.add(g);
      return { s, g, open, lid };
    });
    {
      const g = new THREE.SphereGeometry(.063, 32, 24), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / .063; p.setXYZ(i, p.getX(i) * (.98 + .26 * y - .05 * y * y) * (.063 / .063), p.getY(i) * (y > 0 ? .58 : .68), p.getZ(i) * .56); }
      g.computeVertexNormals();
      this.nose = new THREE.Mesh(g, softMaterial(def.noseColor || [228, 152, 138], .14)); this.body.add(this.nose);
    }
    {   // 口：鼻の下のすじと、両わきへ丸く上がる線
      const lip = softMaterial(def.lipColor || [142, 100, 80], .02), my = F.mouthY, ny = F.noseY - .032;
      const base = facePoint(0, my, U.uFur.value * .55, 0, 0, new THREE.Vector3(), _n), inv = new THREE.Quaternion().setFromUnitVectors(_Z, _n).invert();
      const on = (x, y) => facePoint(x, y, U.uFur.value * .55).sub(base).applyQuaternion(inv);
      this.lips = new THREE.Group();
      this.lips.add(tube([on(0, ny), on(0, (ny + my) / 2), on(0, my)], .0085, lip));
      for (const s of [-1, 1]) this.lips.add(tube([on(0, my), on(s * .036, my - .036), on(s * .083, my - .053), on(s * .128, my - .045), on(s * .162, my - .018)], .0098, lip));
      this.body.add(this.lips);
      /* ひげとまゆの点 */
      this.whisk = [];
      for (const s of [-1, 1]) for (const W of WHISK) {
        const at = k => facePoint(s * W[k][0], W[k][1], U.uFur.value * (k === 2 ? 1.25 : .95));
        const o = at(0), g = tube([at(0).sub(o), at(1).sub(o), at(2).sub(o)], .0046, whiskMat); this.body.add(g);
        this.whisk.push({ s, x: s * W[0][0], y: W[0][1], g });
      }
      this.brows = [-1, 1].map(s => { const m = ball(.028, 1.25, .34, .4, 0, 0, 0, browMat); this.body.add(m); return { s, m }; });
      this.teeth = new THREE.Group();
      for (const s of [-1, 1]) this.teeth.add(ball(.017, .9, 1.35, .5, s * .0165, 0, 0, toothMat));
      this.teeth.visible = false; this.body.add(this.teeth);
      this.mouthO = new THREE.Group();
      const hole = new THREE.Mesh(new THREE.SphereGeometry(.05, 20, 14), mouthMat); hole.scale.set(1, .8, .34);
      this.tongue = new THREE.Mesh(new THREE.SphereGeometry(.035, 20, 14), tongueMat); this.tongue.scale.set(1, 1.1, .4); this.tongue.position.set(0, -.026, .016);
      this.mouthO.add(hole, this.tongue); this.mouthO.visible = false; this.body.add(this.mouthO);
    }
    scene.add(this.root);

    this.x = 0; this.z = 0; this.yaw = 0; this.vx = 0; this.vz = 0; this.yawV = 0; this.walk = 0; this.gait = 0; this.gaitAmp = 0;
    this.roll = 0; this.rollV = 0; this.rollDrive = 0; this.rollGoal = 0; this.lift = 0; this.perchY = 0; this.jmp = null; this.runK = 0;
    this.sp = { hy: new Spring(0, 1.5, .75), hp: new Spring(0, 1.6, .7), hr: new Spring(0, 1.3, .6), pitch: new Spring(0, 1.3, .65),
      sy: new Spring(1, 3.1, .26), mouth: new Spring(0, 4, .8), eye: new Spring(1, 7, 1), reach: new Spring(0, 1.2, .85), pawL: new Spring(0, 3, .7), pawR: new Spring(0, 3, .7), cheek: new Spring(0, 2.6, .5) };
    this.jig = new THREE.Vector3(); this.jigV = new THREE.Vector3(); this.pvx = 0; this.pvz = 0;
    this.wob = 0; this.wobPh = rand(6); this.breath = rand(6); this.breathRate = 1.9 / Math.sqrt(def.size) * rand(.9, 1.1);
    this.blinkT = rand(1, 4); this.blink = 0; this.t = rand(100); this.noseT = rand(2); this.flickT = rand(1, 5);
    this.sphere = { c: new THREE.Vector3(), r: 0 }; this.ready = {}; this.clock = 0; this.last = ''; this.before = '';
    this.tempo = rand(.9, 1.1); this.pouch = 0;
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
    S.sy.t = o.sy; S.mouth.t = o.mouth; S.eye.t = o.eye; S.reach.t = o.reach; S.pawL.t = o.pawL; S.pawR.t = o.pawR; S.cheek.t = o.cheek ?? this.pouch;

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
    const adv = this.tread ? 0 : this.walk * (.7 + .6 * Math.abs(gs)) * dt;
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
    /* しっぽ：ぴこぴこ */
    const T = this.tail;
    T.amp = damp(T.amp, o.wag, 5, dt); T.f = damp(T.f, o.wagF, 4, dt);
    T.ph += dt * T.f * this.tempo;
    T.ang.t = 0; T.ang.v += (lx * .55 - this.yawV * .9) * dt * 3; T.ang.step(dt);
    T.m.makeTranslation(.60, .36, -.72)
      .multiply(new THREE.Matrix4().makeRotationY(Math.sin(T.ph) * T.amp * .16 + clamp(T.ang.x * .5, -.35, .35)))
      .multiply(new THREE.Matrix4().makeScale(T.k, T.k, T.k))
      .multiply(new THREE.Matrix4().makeTranslation(-.60, -.36, .72))
      .multiply(T.rest);
    const br0 = Math.sin(this.breath) * .011 * (o.breathK < .7 ? 2.2 : 1), cheek = clamp(S.cheek.x, 0, 1.15);
    U.uCheek.value = cheek;
    const deform = p => {
      if (cheek > 0) {
        const cx = (Math.abs(p.x) - .68) / .34, cy = (p.y - 1.18) / .27, cz = (p.z - .50) / .48, bul = cheek * Math.exp(-(cx * cx + cy * cy + cz * cz) * 1.1) * .26;
        const nx = Math.sign(p.x) * .85, l = Math.hypot(nx, .12, .5); p.x += nx / l * bul; p.y -= .12 / l * bul; p.z += .5 / l * bul;
      }
      const b = br0 * Math.exp(-(((p.y - .8) / .9) ** 2)); p.x *= 1 + b * .7; p.z *= 1 + b; p.y += b * .25 * p.y;
      const a = U.uBody.value.y, ph = this.wobPh;
      p.x *= 1 + a * .06 * Math.sin(ph - p.y * 3.2); p.z *= 1 + a * .05 * Math.sin(ph * 1.13 - p.y * 2.7 + 1.4); p.y *= 1 + a * .035 * Math.sin(ph * 1.21 + p.x * 2.4);
      return p.addScaledVector(this.jig, (1 - smooth(.55, 2.0, p.y)) * smooth(0, .45, p.y));
    };
    /* うで：肩を支点に、手を口元へ持ち上げる。伸びでは前へ */
    const reach = clamp(S.reach.x, 0, 1.1), rub = o.rub || 0;
    let hx = 0, hy2 = 0;
    for (const a of this.arms) {
      const up = clamp((a.s < 0 ? S.pawL.x : S.pawR.x), -.2, 1.15);
      const ph = this.gait + (a.s > 0 ? Math.PI : 0), step = Math.max(0, Math.sin(ph)) * this.gaitAmp;
      const wig = o.kickFeet * Math.sin(this.t * 10 + a.s * 1.3);
      const k = clamp(up, 0, 1.15);
      const tx = a.s * .13, ty = 1.17 + (o.handY || 0) + rub * (Math.sin(this.t * 15 + a.s * .8) * .13 + .06), tz = 1.03 + rub * Math.cos(this.t * 15 + a.s * .8) * .02;
      const v = _v2.set(lerp(a.v0.x, tx - a.sh.x, k), lerp(a.v0.y, ty - a.sh.y, k) + Math.sin(k * Math.PI) * -.04, lerp(a.v0.z, tz - a.sh.z, k) + Math.sin(k * Math.PI) * .14);
      v.z += Math.cos(ph) * (.12 + R * .08) * this.gaitAmp + wig * .08 + reach * .3;
      v.y += step * (.07 + R * .05) + Math.max(0, wig) * .1 - reach * .22 + Math.min(0, up) * .2;
      const len0 = a.v0.length(), len = v.length(), q = _q.setFromUnitVectors(_a.copy(a.v0).normalize(), _b.copy(v).normalize());
      const along = _q2.setFromUnitVectors(_X, _a.copy(a.v0).normalize());
      a.m.makeTranslation(a.sh.x, a.sh.y, a.sh.z)
        .multiply(_m1.makeRotationFromQuaternion(q))
        .multiply(_m1.makeRotationFromQuaternion(along))
        .multiply(_m1.makeScale(clamp(len / len0, .8, 1.75), 1, 1))
        .multiply(_m1.makeRotationFromQuaternion(along.invert()))
        .multiply(_m1.makeTranslation(-a.sh.x, -a.sh.y, -a.sh.z))
        .multiply(a.rest);
      a.hand.position.copy(a.sh).add(v); deform(a.hand.position);
      a.hand.quaternion.copy(q); a.hand.rotateZ(a.s * k * .3); a.hand.rotateX(-k * .25);
      hy2 += a.hand.position.y / 2; hx += a.hand.position.x / 2;
    }
    /* 後ろ足 */
    const lean = this.pitchG.rotation.x, leanY = lean * (lean > 0 ? .90 : .875), leanZ = Math.max(0, lean) * .97;   // 体を傾けても、足は床についたまま
    for (const f of this.feet) {
      const ph = this.gait + (f.s > 0 ? 0 : Math.PI), up = Math.max(0, Math.sin(ph)) * this.gaitAmp;
      const air = J && J.up ? Math.sin(Math.PI * clamp((J.t - J.wait) / J.air, 0, 1)) : 0;
      const wig = o.kickFeet * Math.sin(this.t * 11 + f.s * 1.6 + 2);
      f.g.position.set(f.s * .49 + .07, .031 + leanY + up * (.1 + R * .08) - air * .02 + Math.max(0, wig) * .1, .875 - leanZ + Math.cos(ph) * (.15 + R * .12) * this.gaitAmp - air * .12); f.g.scale.setScalar(1.16);
      f.g.rotation.set(-lean - up * .45 + air * .5 + wig * .4, f.s * .12, 0);
    }
    /* 持っている種 */
    this.seed.visible = !!o.seed;
    if (o.seed) {
      this.seed.position.set(hx, hy2 + .075, 1.09 + Math.sin(this.t * 31) * .006 * (o.chew || 0));
      this.seed.rotation.set(-.35, 0, Math.sin(this.t * 3.1) * .25);
      this.seed.scale.setScalar(clamp(o.seed, .3, 1));
    }

    /* 顔：顔を向けるぶんだけ、体の表面をすべる */
    const hy = S.hy.x * .42, hp = S.hp.x, fur = U.uFur.value;
    const sn2 = o.sniff > 0 ? o.sniff : (() => { this.noseT -= dt; if (this.noseT < -.7) this.noseT = rand(1.2, 5); return this.noseT < 0 ? .7 : 0; })();
    const twitch = sn2 * Math.sin(this.t * 24);
    for (const e of this.eyes) {
      facePoint(e.s * this.eyeX, this.face.eyeY, fur * .42, hy, hp, e.g.position, _n);
      _n.x *= .6; _n.y *= .6; e.g.quaternion.setFromUnitVectors(_Z, _n.normalize()); deform(e.g.position);
      (e.s < 0 ? U.uEye0 : U.uEye1).value.copy(e.g.position); if (open <= .16) (e.s < 0 ? U.uEye0 : U.uEye1).value.y = -9;   // 閉じた目の上は、毛でうめる
      e.open.visible = open > .16; e.lid.visible = open <= .16; e.open.scale.y = clamp(open, .16, 1.12);
    }
    facePoint(0, this.face.noseY + twitch * .007, fur * .72, hy, hp, this.nose.position, _n);
    this.nose.quaternion.setFromUnitVectors(_Z, _n); deform(this.nose.position); U.uNose.value.copy(this.nose.position);
    this.nose.scale.set(1 + twitch * .07, 1 - twitch * .1, 1);
    const chew = (o.chew || 0) * Math.abs(Math.sin(this.t * 19));
    facePoint(0, this.face.mouthY - chew * .014, fur * .55, hy, hp, this.lips.position, _n);
    this.lips.quaternion.setFromUnitVectors(_Z, _n); deform(this.lips.position); U.uMouth.value.copy(this.lips.position);
    const mo = clamp(S.mouth.x, 0, 1.2);
    this.mouthO.visible = mo > .08;
    if (this.mouthO.visible) {
      facePoint(0, this.face.mouthY - .066 - mo * .012, fur * .65, hy, hp, this.mouthO.position, _n); this.mouthO.quaternion.setFromUnitVectors(_Z, _n); deform(this.mouthO.position);
      this.mouthO.scale.set(.5 + mo * .6, mo, 1); this.tongue.visible = mo > .25;
    }

    for (const w of this.whisk) {
      facePoint(w.x, w.y, fur * .95, hy, hp, w.g.position, _n); deform(w.g.position);
      w.g.rotation.set(0, hy * .5, w.s * (twitch * .05 + chew * .07));
    }
    for (const b of this.brows) { facePoint(b.s * BROW[0], BROW[1] + (S.eye.x - 1) * .03, fur * .7, hy, hp, b.m.position, _n); b.m.quaternion.setFromUnitVectors(_Z, _n); deform(b.m.position); b.m.rotateZ(-b.s * .25); }
    for (const [u, s] of [[U.uBl0, -1], [U.uBl1, 1]]) facePoint(s * BLUSH[0], BLUSH[1], 0, hy, hp, u.value, _n);
    this.teeth.visible = !!o.chew && !o.seed || mo > .35;
    if (this.teeth.visible) { facePoint(0, this.face.mouthY - .046, fur * .8, hy, hp, this.teeth.position, _n); this.teeth.quaternion.setFromUnitVectors(_Z, _n); deform(this.teeth.position); }

    this.root.updateMatrixWorld(true);
    this.sphere.c.set(0, 1.0, 0).applyMatrix4(this.body.matrixWorld); this.sphere.r = 1.06 * this.size;
  }
  /* 遠いほど毛の層と本数を減らす（px は画面上の体の高さ） */
  lod(px, q) {
    const ppu = px / (this.size * 2.3);       // 世界の長さ1が、画面で何画素か
    const max = Math.max(2, Math.round(SHELLS * q.shell));
    const keep = px > 420 ? max : px > 180 ? Math.ceil(max * .7) : px > 70 ? 3 : 1;
    this.hairK = q.hair * (px > 700 ? 1 : px > 420 ? .75 : px > 250 ? .5 : px > 120 ? .3 : .12);
    this.U.uWidth.value = Math.max((LITE ? .0052 : .0038) * clamp(1 / Math.sqrt(Math.max(.12, this.hairK)), 1, 2.2), .45 / Math.max(20, ppu) / this.size);
    for (const h of this.hairs) h.visible = this.hairK > 0;
    if (keep === this.keep) return; this.keep = keep;
    for (const list of this.shells) for (let i = 1; i <= SHELLS; i++) {
      const k = Math.round(i * keep / SHELLS);
      list[i].visible = k !== Math.round((i - 1) * keep / SHELLS);
    }
  }
}
