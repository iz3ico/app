/* ================= 一羽ずつの体・目・くちばし・はね・足と、その動き ================= */
const SHELLS = LITE ? 5 : 9;
const HAIRS = LITE ? { body: 8000, wing: 900, tuft: 500, tail: 500 } : { body: 24000, wing: 2400, tuft: 1400, tail: 1400 };
const GEO = {};
function geos() {
  if (GEO.body) return GEO;
  const make = (S, nh) => { const g = partGeometry(S, LITE); g.userData.lo = partGeometry(S, LITE, .55); g.userData.hair = hairGeometry(g.userData.lo, nh); return g; };
  GEO.body = make(BODY, HAIRS.body);
  GEO.wing = [-1, 1].map(s => make(WING(s), HAIRS.wing));
  GEO.tuft = [TUFT_A, TUFT_B].map(S => make(S, HAIRS.tuft));
  GEO.tail = make(TAIL, HAIRS.tail);
  return GEO;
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

const FUR = .046;                        // 毛の基本の長さ
const FOOT_GAP = BODY.c[1] - BODY.rb;    // おなかは、ほんの少し床にうもれる
const V3 = a => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
const lidMat = softMaterial([92, 62, 46], 0);

/* くちばし・足：上ほど明るい、つやを抑えたオレンジ */
function hornMaterial(hi, lo, y0, y1) {
  const C = c => ({ value: new THREE.Vector3(c[0] / 255, c[1] / 255, c[2] / 255) });
  return new THREE.ShaderMaterial({
    uniforms: { hi: C(hi), lo: C(lo), y0: { value: y0 }, y1: { value: y1 } },
    vertexShader: `varying vec3 vN, vL; void main(){ vN = normalize(mat3(modelMatrix) * normal); vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 hi, lo; uniform float y0, y1; varying vec3 vN, vL;
      void main(){ vec3 n = normalize(vN);
        vec3 col = mix(lo, hi, smoothstep(y0, y1, vL.y));
        col *= .93 + .09 * n.y + .02 * n.z;
        col += .05 * pow(max(dot(n, normalize(vec3(.3, .75, .6))), 0.), 6.);
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5) - .5) * .03;
        gl_FragColor = vec4(min(col, 1.), 1.); }` });
}
const beakUp = hornMaterial([255, 199, 128], [246, 176, 104], -.1, .8);
const beakLo = hornMaterial([235, 160, 88], [228, 150, 82], -.8, 0);
const beakIn = softMaterial([168, 82, 62], 0), tongueMat = softMaterial([232, 128, 112], 0);
const footMat = hornMaterial([238, 164, 98], [204, 128, 74], -.04, .06);

/* くちばしの半分：横は先細りの丸いレンズ形 */
function mandible(w, h, d, up) {
  const g = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, up ? 0 : Math.PI / 2, Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - .20 * x * x * x * x;
    p.setXYZ(i, x, y * k, z);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, up ? beakUp : beakLo);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(1, 40), beakIn);    // 開いたときに見える内がわ
  cap.rotation.x = up ? Math.PI / 2 : -Math.PI / 2; cap.position.y = up ? .002 : -.002; cap.scale.setScalar(.9); m.add(cap);
  m.scale.set(w, h, d);
  return m;
}
/* 足：三本の丸いゆび */
function footGeometry() {
  const list = [[0, .022, .060, .056, .042, .170, 0], [-.072, .018, .024, .047, .039, .142, -.32], [.072, .018, .024, .047, .039, .142, .32], [0, .028, -.04, .088, .052, .09, 0]];
  const g = new THREE.Group();
  for (const [x, y, z, rx, ry, rz, a] of list) {
    const geo = new THREE.SphereGeometry(1, 28, 18); geo.scale(rx, ry, rz); geo.rotateY(a); geo.translate(x, y, z);
    g.add(new THREE.Mesh(geo, footMat));
  }
  return g;
}

class Chick {
  constructor(def) {
    this.def = def; this.name = def.name; this.size = def.size; this.per = def.per;
    const G = geos();
    const U = this.U = {
      uBody: { value: new THREE.Vector4() }, uJig: { value: new THREE.Vector3() }, uFur: { value: FUR * (def.fur || 1) }, uSize: { value: def.size }, uPuff: { value: 0 }, uLift: { value: new THREE.Vector2() },
      uCenter: { value: new THREE.Vector3() }, uSeed: { value: rand(30) }, uDensity: { value: LITE ? 60 : 92 }, uRuffle: { value: 0 }, uWidth: { value: LITE ? .0046 : .0030 },
      uDentP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uDentS: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      cTint: V3(def.tint), cBelly: V3(def.belly || def.tint), cPatch: V3(def.patchColor || def.tint),
      uPatch: { value: new THREE.Vector4(0, 0, 0, def.patch || 0) },
      uEye0: { value: new THREE.Vector3() }, uEye1: { value: new THREE.Vector3() }, uNose: { value: new THREE.Vector3() }, uMouth: { value: new THREE.Vector3() },
    };
    this.root = new THREE.Group(); this.rollG = new THREE.Group(); this.pitchG = new THREE.Group(); this.body = new THREE.Group(); this.feetG = new THREE.Group();
    this.root.add(this.rollG); this.rollG.add(this.pitchG, this.feetG); this.pitchG.add(this.body);
    this.body.position.y = -BODY.c[1]; this.feetG.position.y = -BODY.c[1];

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
    this.ears = [-1, 1].map((s, i) => {          // はね（行動の中では ears と呼ぶ）
      const S = WING(s), m4 = partMatrix(S), pivot = new THREE.Vector3(0, S.r[1] * .72, 0).applyMatrix4(m4);
      return { s, pivot, rest: m4, m: part(G.wing[i], 1), back: new Spring(0, 2.4, .36), out: new Spring(0, 2.3, .36) };
    });
    this.tufts = [TUFT_A, TUFT_B].map((S, i) => {
      const m4 = partMatrix(S), pivot = new THREE.Vector3(0, -S.r[1] * .8, 0).applyMatrix4(m4);
      return { s: i ? 1 : -1, pivot, rest: m4, m: part(G.tuft[i], 3), x: new Spring(0, 2.6, .18), z: new Spring(0, 2.9, .16) };
    });
    this.tail = { m: part(G.tail, 4), rest: partMatrix(TAIL), ang: new Spring(0, 1.9, .25), lift: new Spring(0, 2, .35), ph: rand(6), amp: 0, f: 6 };

    /* 目 */
    const er = .0875 * (def.eye || 1);
    this.eyes = [-1, 1].map(s => {
      const g = new THREE.Group(), open = new THREE.Mesh(new THREE.SphereGeometry(er, 32, 24), eyeMat);
      open.scale.set(1, .98, .62);
      const lid = new THREE.Mesh(new THREE.TorusGeometry(er * .86, er * .14, 8, 24, Math.PI * .76), def.lid ? softMaterial(def.lid, 0) : lidMat);
      lid.rotation.z = Math.PI * 1.12; lid.position.set(0, er * .46, er * .56); lid.scale.y = .62; lid.visible = false;
      g.add(open, lid); this.body.add(g);
      return { s, g, open, lid };
    });
    /* くちばし */
    this.beak = new THREE.Group();
    this.beakU = mandible(.110, .080, .115, true); this.beakL = mandible(.094, .058, .092, false);
    this.beakL.position.z = -.012;
    this.tongue = new THREE.Mesh(new THREE.SphereGeometry(.04, 16, 10), tongueMat); this.tongue.scale.set(1, .35, 1.2);
    this.beak.add(this.beakU, this.beakL, this.tongue); this.body.add(this.beak);
    /* 足 */
    this.feet = [-1, 1].map(s => { const g = footGeometry(); this.feetG.add(g); return { s, g }; });
    scene.add(this.root);

    this.x = 0; this.z = 0; this.yaw = 0; this.vx = 0; this.vz = 0; this.yawV = 0; this.walk = 0; this.gait = 0; this.gaitAmp = 0;
    this.roll = 0; this.rollV = 0; this.rollDrive = 0; this.rollGoal = 0; this.lift = 0; this.perchY = 0; this.jmp = null; this.runK = 0; this.puff = 0; this.flapK = 0; this.flapPh = 0;
    this.sp = { hy: new Spring(0, 1.7, .72), hp: new Spring(0, 1.8, .7), hr: new Spring(0, 1.4, .6), pitch: new Spring(0, 1.9, .65),
      sy: new Spring(1, 3.3, .24), mouth: new Spring(0, 7, .7), eye: new Spring(1, 7, 1), reach: new Spring(0, 1.2, .85), pawL: new Spring(0, 3, .7), pawR: new Spring(0, 3, .7) };
    this.jig = new THREE.Vector3(); this.jigV = new THREE.Vector3(); this.pvx = 0; this.pvz = 0;
    this.wob = 0; this.wobPh = rand(6); this.breath = rand(6); this.breathRate = 2.4 / Math.sqrt(def.size) * rand(.9, 1.1);
    this.blinkT = rand(1, 4); this.blink = 0; this.t = rand(100); this.flickT = rand(1, 5);
    this.sphere = { c: new THREE.Vector3(), r: 0 }; this.ready = {}; this.clock = 0; this.last = ''; this.before = '';
    this.tempo = rand(.9, 1.1);
  }

  kick(a, dir) {
    this.wob = Math.min(1.2, this.wob + a);
    if (dir) { this.jigV.x += dir.x * a * 1.1; this.jigV.z += dir.z * a * 1.1; } else this.jigV.y -= a * 1.2;
    for (const t of this.tufts) { t.x.v += rand(-3, 3) * a; t.z.v += rand(-3, 3) * a; }
  }
  /* ぴょん：ちょっとしゃがんで、弧をえがいて、ぷるんと着地 */
  hop(h, dist = 0, air = 0, to = null) {
    if (this.jmp) return false;
    this.jmp = { t: 0, wait: .12, air: air || .28 + Math.sqrt(h) * .34, h, dist, to, from: null, up: false };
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
      if (J.t < J.wait) S.sy.t = .82;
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

    /* ちょこちょこ歩き（run が大きいほど、羽を広げて走る） */
    this.runK = damp(this.runK, o.run, 6, dt);
    this.gaitAmp = damp(this.gaitAmp, this.walk > .02 && !this.jmp ? 1 : 0, 8, dt);
    const prev = this.gait;
    if (this.gaitAmp > .03) this.gait += dt * (9 + this.walk * 4) * this.tempo / Math.sqrt(this.size);
    const gs = Math.sin(this.gait), R = this.runK;
    const adv = this.walk * (.7 + .6 * Math.abs(gs)) * dt;
    this.x += Math.sin(this.yaw) * adv; this.z += Math.cos(this.yaw) * adv;
    if (this.gaitAmp > .5 && Math.floor(prev / Math.PI) !== Math.floor(this.gait / Math.PI)) { this.kick(.05 + R * .12); this.onStep?.(this); }
    const bounce = Math.abs(Math.sin(this.gait)) * this.gaitAmp * (.05 + R * .13);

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
      v.x += (-j.x * 130 - v.x * 5 - lx * .22) * h; v.y += (-j.y * 150 - v.y * 5.5) * h; v.z += (-j.z * 130 - v.z * 5 - lz * .22) * h;
      j.addScaledVector(v, h); j.clampLength(0, .12);
    }
    this.wob *= Math.exp(-dt * 2.3);
    this.wobPh += dt * 16 / Math.sqrt(this.size);
    this.breath += dt * this.breathRate * o.breathK;
    this.puff = damp(this.puff, o.puff, 3, dt);

    /* 体ぶるぶる */
    const shake = o.shake * Math.sin(this.t * 31);

    /* 目とまばたき */
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = .15; this.blinkT = rand(1.6, 5.5); if (Math.random() < .18) this.blinkT = .28; }
    this.blink = Math.max(0, this.blink - dt);
    let open = clamp(S.eye.x, 0, 1.12);
    if (this.blink > 0) open *= Math.abs(this.blink - .075) / .075;

    /* ときどき、片方のはねをぴくっ */
    this.flickT -= dt;
    if (this.flickT <= 0) { this.flickT = rand(1.8, 7); const e = pick(this.ears); e.out.v += rand(2, 4); if (Math.random() < .4) pick(this.tufts).z.v += rand(-2, 2); }

    /* 姿勢 */
    const r = this.roll, cr = Math.cos(r), sr = Math.sin(r);
    const sup = Math.hypot(BODY.r[0] * sr, (cr > 0 ? BODY.rb : BODY.r[1]) * cr) + FOOT_GAP * Math.max(0, cr);
    const wad = Math.sin(this.gait) * this.gaitAmp;
    this.rollG.position.y = sup + bounce - Math.max(0, S.pitch.x) * .06;
    this.rollG.rotation.z = r + wad * .09 * (1 - R * .5);
    this.pitchG.rotation.x = S.pitch.x + this.gaitAmp * (.04 + R * .12) - (J && J.up ? .1 * (1 - 2 * clamp((J.t - J.wait) / J.air, 0, 1)) : 0);
    this.body.rotation.set(0, S.hy.x * .42 + wad * .05 + shake * .22, S.hr.x * .55 + shake * .06, 'YZX');
    const sy = clamp(S.sy.x + stretch, .72, 1.22), sx = 1 / Math.sqrt(sy);
    this.root.scale.set(this.size * sx, this.size * sy, this.size * sx);
    this.root.position.set(this.x, (this.lift + this.perchY), this.z); this.root.rotation.y = this.yaw;

    const U = this.U;
    const br = Math.sin(this.breath) * .010 * (o.breathK < .7 ? 2.2 : 1);
    U.uBody.value.set(br, this.wob + o.shake * .35, this.wobPh, 0);
    U.uJig.value.copy(this.jig);
    U.uCenter.value.set(this.x, 0, this.z);
    U.uPuff.value = this.puff;
    U.uRuffle.value = clamp(Math.max(this.wob * .5, this.gaitAmp * (.15 + R * .5), o.shake, this.lift), 0, 1);

    /* はね：ぱたぱた・ぴょんのとき・走るとき */
    const airK = J && J.up ? 1 : 0;
    this.flapK = damp(this.flapK, Math.max(o.flap, airK * .9, R * this.gaitAmp * .75, o.kickFeet * .5), 10, dt);
    this.flapPh += dt * (20 + 6 * airK) * this.tempo;
    const flap = this.flapK * (.62 + .48 * Math.sin(this.flapPh));
    const rollK = clamp(Math.abs(sr) + (cr < 0 ? 1 : 0), 0, 1);
    for (const e of this.ears) {
      const E = e.s < 0 ? o.earL : o.earR;
      e.back.t = (E ? E[0] : 0) + this.gaitAmp * .1 * Math.sin(this.gait + e.s);
      e.out.t = (E ? E[1] : 0) + this.gaitAmp * .10 * Math.abs(gs) + rollK * .3;
      e.back.step(dt); e.out.step(dt);
      const t = new THREE.Matrix4().makeTranslation(-e.pivot.x, -e.pivot.y, -e.pivot.z);
      e.m.makeRotationFromEuler(new THREE.Euler(clamp(e.back.x, -.7, .9) - this.flapK * .15, 0, e.s * clamp(e.out.x + flap * 1.25 + shake * .5 * e.s, -.25, 1.9), 'XZY'));
      e.m.multiply(t).multiply(e.rest);
      e.m.premultiply(t.makeTranslation(e.pivot.x, e.pivot.y, e.pivot.z));
      this.U.uLift.value[e.s < 0 ? 'x' : 'y'] = clamp((Math.abs(e.back.x) + Math.abs(e.out.x + flap * 1.25)) * 2.2 - .1, 0, 1);
    }
    /* ぽわ毛：少し遅れてゆれる */
    for (const f of this.tufts) {
      f.x.t = -lz * .03 - this.lift * .2; f.z.t = lx * .03 + Math.sin(this.t * 1.3 + f.s) * .015;
      f.x.v += -dt * S.pitch.v * 5; f.z.v += -dt * (S.hr.v * 4 + this.yawV * f.s * .5 + shake * 30);
      f.x.step(dt); f.z.step(dt);
      const t = new THREE.Matrix4().makeTranslation(-f.pivot.x, -f.pivot.y, -f.pivot.z);
      f.m.makeRotationFromEuler(new THREE.Euler(clamp(f.x.x, -.7, .7), 0, clamp(f.z.x, -.7, .7), 'XZY')).multiply(t).multiply(f.rest);
      f.m.premultiply(t.makeTranslation(f.pivot.x, f.pivot.y, f.pivot.z));
    }
    /* おしり：ふりふり */
    const T = this.tail;
    T.amp = damp(T.amp, o.wag, 5, dt); T.f = damp(T.f, o.wagF, 4, dt);
    T.ph += dt * T.f * this.tempo;
    T.ang.t = 0; T.ang.v += (lx * .55 - this.yawV * .9) * dt * 3; T.ang.step(dt);
    T.lift.t = o.tailUp; T.lift.v += (-lz * .25) * dt * 3; T.lift.step(dt);
    const wagA = Math.sin(T.ph) * T.amp * .34 + clamp(T.ang.x, -.5, .5);
    T.m.makeTranslation(0, BODY.c[1], 0)
      .multiply(new THREE.Matrix4().makeRotationY(wagA))
      .multiply(new THREE.Matrix4().makeRotationX(clamp(T.lift.x, -.4, .5)))
      .multiply(new THREE.Matrix4().makeTranslation(0, -BODY.c[1], 0))
      .multiply(T.rest);
    /* 足：歩くと交互に前へ。ちょんと上げる、のびで後ろへ */
    const reach = clamp(S.reach.x, 0, 1.1);
    for (const f of this.feet) {
      const P = FOOT(f.s);
      const up = clamp((f.s < 0 ? S.pawL.x : S.pawR.x), -.2, 1.1);
      const ph = this.gait + (f.s > 0 ? Math.PI : 0), step = Math.max(0, Math.sin(ph)) * this.gaitAmp;
      const air = J && J.up ? Math.sin(Math.PI * clamp((J.t - J.wait) / J.air, 0, 1)) : 0;
      const wig = o.kickFeet * Math.sin(this.t * 12 + f.s * 1.5);
      const back = f.s > 0 ? reach : 0;
      f.g.position.set(P[0], P[1] - bounce / this.size * .85 + step * (.09 + R * .06) + up * .28 + air * .08 + Math.max(0, wig) * .12 + back * .22,
        P[2] + Math.cos(ph) * (.17 + R * .12) * this.gaitAmp + up * .28 - air * .2 + wig * .12 - back * 1.35);
      f.g.rotation.set(-up * .6 - step * .5 + air * .7 + wig * .4 + back * .8, f.s * .12, 0);
    }

    /* 顔：顔を向けるぶんだけ、体の表面をすべる */
    const hy = S.hy.x * .5, hp = S.hp.x, fur = U.uFur.value * (1 + this.puff * 1.2);
    const deform = p => {
      const b = br * Math.exp(-(((p.y - .8) / .9) ** 2)); p.x *= 1 + b * .7; p.z *= 1 + b; p.y += b * .25 * p.y;
      const a = U.uBody.value.y, ph = this.wobPh;
      p.x *= 1 + a * .06 * Math.sin(ph - p.y * 3.2); p.z *= 1 + a * .05 * Math.sin(ph * 1.13 - p.y * 2.7 + 1.4); p.y *= 1 + a * .035 * Math.sin(ph * 1.21 + p.x * 2.4);
      return p.addScaledVector(this.jig, (1 - smooth(.55, 2.0, p.y)) * smooth(0, .45, p.y));
    };
    for (const e of this.eyes) {
      facePoint(e.s * EYE[0], EYE[1], fur * .48, hy, hp, e.g.position, _n);
      _n.x *= .6; _n.y *= .6; e.g.quaternion.setFromUnitVectors(_Z, _n.normalize()); deform(e.g.position);
      (e.s < 0 ? U.uEye0 : U.uEye1).value.copy(e.g.position); if (open <= .16) (e.s < 0 ? U.uEye0 : U.uEye1).value.y = -9;   // 閉じた目の上は、毛でうめる
      e.open.visible = open > .16; e.lid.visible = open <= .16; e.open.scale.y = clamp(open, .16, 1.12) * .98;
    }
    facePoint(0, BEAK_Y, fur * .70, hy, hp, this.beak.position, _n);
    _n.y *= .25; this.beak.quaternion.setFromUnitVectors(_Z, _n.normalize()); deform(this.beak.position); U.uMouth.value.copy(this.beak.position);
    const mo = clamp(S.mouth.x, 0, 1.1);
    this.beakU.rotation.x = -mo * .22; this.beakL.rotation.x = mo * .55; this.beakL.position.y = -mo * .02;
    this.tongue.visible = mo > .2; this.tongue.position.set(0, -.012 - mo * .022, .012 + mo * .012);

    this.root.updateMatrixWorld(true);
    this.sphere.c.set(0, .78, 0).applyMatrix4(this.body.matrixWorld); this.sphere.r = 1.10 * this.size;
  }
  /* 遠いほど毛の層と本数を減らす（px は画面上の体の高さ） */
  lod(px, q) {
    const ppu = px / (this.size * 2.3);       // 世界の長さ1が、画面で何画素か
    const max = Math.max(2, Math.round(SHELLS * q.shell));
    const keep = px > 420 ? max : px > 180 ? Math.ceil(max * .7) : px > 70 ? 3 : 1;
    this.hairK = q.hair * (px > 700 ? 1 : px > 420 ? .75 : px > 250 ? .5 : px > 120 ? .3 : .12);
    this.U.uWidth.value = Math.max((LITE ? .0046 : .0030) * clamp(1 / Math.sqrt(Math.max(.12, this.hairK)), 1, 2.2), .42 / Math.max(20, ppu) / this.size);
    for (const h of this.hairs) h.visible = this.hairK > 0;
    if (keep === this.keep) return; this.keep = keep;
    for (const list of this.shells) for (let i = 1; i <= SHELLS; i++) {
      const k = Math.round(i * keep / SHELLS);
      list[i].visible = k !== Math.round((i - 1) * keep / SHELLS);
    }
  }
}
