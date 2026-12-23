/* ================= 一頭ずつの体・顔・動き ================= */
const SHELLS = LITE ? 2 : 4;
const eyeMat = glossMaterial(0x151518, .045, .7);
const noseMat = glossMaterial(0x2f2a2a, .045, .25);
const flat = c => new THREE.MeshBasicMaterial({ color: c });
const lineMat = flat(0x37312f), mouthLineMat = new THREE.MeshBasicMaterial({ color: 0x4b4341, transparent: true, opacity: .86 }), glintMat = flat(0xffffff), mouthMat = flat(0x54262b), tongueMat = flat(0xd27b80);
const bubbleMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, vertexShader: GLOSS_VERT,
  fragmentShader: `varying vec3 vN, vP; void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(-vP))), 1.6);
    gl_FragColor = vec4(mix(vec3(.62,.76,.9), vec3(.93,.97,1.), f), .2 + .55 * f); }`,
});

function tube(points, r0, r1, mat, seg = 14) {
  const curve = new THREE.CatmullRomCurve3(points), g = new THREE.TubeGeometry(curve, seg, 1, 6, false), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; curve.getPointAt(t, c);
    const r = lerp(r0, r1, t) * (.55 + .45 * smooth(0, .25, t));
    for (let j = 0; j <= 6; j++) { const k = i * 7 + j; v.fromBufferAttribute(p, k).sub(c).setLength(r).add(c); p.setXYZ(k, v.x, v.y, v.z); }
  }
  return new THREE.Mesh(g, mat);
}

class Seal {
  constructor(def) {
    this.def = def; this.name = def.name; this.size = def.size;
    const P = def.shape, parts = makeParts(P), f = parts.full, geo = buildBody(P, parts);
    const eyes = eyePoints(P, f), C = h => ({ value: new THREE.Color(h) });
    const U = this.U = {
      uHead: { value: new THREE.Vector3() }, uBody: { value: new THREE.Vector4() }, uJig: { value: new THREE.Vector3() },
      uFlipR: { value: new THREE.Vector3() }, uFlipL: { value: new THREE.Vector3() }, uTailRot: { value: new THREE.Vector3() },
      uPivR: { value: parts.pivR }, uPivL: { value: parts.pivL }, uPivT: { value: parts.pivT },
      uFur: { value: def.fur }, uSize: { value: def.size }, uCenter: { value: new THREE.Vector3() },
      uDentP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uDentS: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      cBack: C(def.back), cBelly: C(def.belly), cSpot: C(def.spot), cMuzzle: C(def.muzzle),
      uSpots: { value: def.spots }, uMottle: { value: def.mottle }, uSeed: { value: rand(20) },
      uFaceK: { value: new THREE.Vector3(FACE.eye[0] * P.eyeGap, FACE.eye[1], P.muzzle) },
    };
    this.root = new THREE.Group(); this.rollG = new THREE.Group(); this.pitchG = new THREE.Group(); this.body = new THREE.Group();
    this.root.add(this.rollG); this.rollG.add(this.pitchG); this.pitchG.add(this.body);
    this.root.scale.setScalar(def.size);
    this.pitchG.position.set(0, -.3, -.55); this.body.position.set(0, -AXIS_Y + .3, .55);

    for (let i = 0; i <= SHELLS; i++) { const m = new THREE.Mesh(geo, sealMaterial(U, i / SHELLS)); m.frustumCulled = false; this.body.add(m); }
    this.flip = [-1, 1].map(s => ({ s, a: new Spring(-.28, 2.2, .6), b: new Spring(-.22, 2.2, .7) }));

    /* 顔（原画の位置をそのまま使う） */
    const face = this.face = new THREE.Group(); face.position.copy(NECK); face.rotation.order = 'YXZ'; this.body.add(face);
    const put = (o, p) => { o.position.copy(p).sub(NECK); face.add(o); return o; };
    const sph = (r, mat, s = 28) => new THREE.Mesh(new THREE.SphereGeometry(r, s, s * .75 | 0), mat);
    const er = .0535 * P.eye;
    this.eyes = eyes.map(e => {
      const g = new THREE.Group(), n = e.n.clone(); n.x *= .85; n.normalize();
      const open = new THREE.Group(); const ball = sph(er, eyeMat, 36); ball.scale.set(1.13, .95, .7); ball.rotation.z = -(e.s > 0 ? .34 : .26) * e.s; open.add(ball);
      const lid = new THREE.Mesh(new THREE.TorusGeometry(er * .95, er * .16, 8, 24, Math.PI * .86), lineMat);
      lid.rotation.z = Math.PI * 1.07; lid.position.set(0, er * .36, er * .45); lid.scale.y = .62; lid.visible = false;
      g.add(open, lid); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      put(g, e.p.clone().addScaledVector(e.n, -er * .2));
      return { open, lid };
    });
    /* 鼻：まるい逆三角 */
    {
      const g = new THREE.SphereGeometry(.04, 32, 22), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / .04; p.setXYZ(i, p.getX(i) * (.93 + .34 * y), p.getY(i) * .64, p.getZ(i) * .55); }
      g.computeVertexNormals();
      this.noseP = frontPoint(f, 0, FACE.nose[1], .011);
      put(new THREE.Mesh(g, noseMat), this.noseP);
    }
    /* 口：鼻の下の筋と、小さな「人」の形 */
    const on = (x, y, lift = .006) => frontPoint(f, x, y, lift).sub(NECK);
    const mouth = this.lips = new THREE.Group(); face.add(mouth);
    const ny = FACE.nose[1], my = FACE.mouth[1];
    mouth.add(tube([on(0, ny - .03), on(0, my + .016), on(0, my - .002)], .0055, .0095, mouthLineMat, 10));
    for (const s of [-1, 1]) mouth.add(tube([on(0, my + .001), on(s * .011, my - .008), on(s * .024, my - .013)], .0056, .0012, mouthLineMat, 10));
    this.yawnG = new THREE.Group(); put(this.yawnG, frontPoint(f, 0, my - .055, -.022)); this.yawnG.rotation.x = .3;
    const hole = sph(.095, mouthMat); hole.scale.set(.92, 1, .48); const tongue = sph(.055, tongueMat); tongue.scale.set(1.05, .5, .55); tongue.position.set(0, -.043, .026);
    this.yawnG.add(hole, tongue); this.yawnG.visible = false;
    /* ひげ：片がわ3本、原画の弧をそのまま */
    const whiskMat = new THREE.MeshBasicMaterial({ color: def.whisker, transparent: true, opacity: .82 });
    this.whisk = [];
    for (const s of [-1, 1]) {
      const g = new THREE.Group(), root = on(s * FACE.wh[1][0][0], FACE.wh[1][0][1]); g.position.copy(root); face.add(g); this.whisk.push({ g, s });
      FACE.wh.forEach(w => {
        const pts = w.map((p, j) => on(s * p[0], p[1], .008 + def.fur * .8 + j * .006).sub(root));
        g.add(tube(pts, .0046, .0012, whiskMat, 18));
      });
    }
    /* はなちょうちん */
    this.bubble = sph(.13, bubbleMat, 24); this.bubble.visible = false; face.add(this.bubble);
    { const g = sph(.022, glintMat, 8); g.position.set(-.055, .065, .095); this.bubble.add(g); }
    scene.add(this.root);

    /* 状態 */
    this.x = 0; this.z = 0; this.yaw = 0; this.vx = 0; this.vz = 0; this.yawV = 0;
    this.roll = 0; this.rollV = 0; this.rollT = 0; this.rollDrive = 0; this.rollGoal = 0;
    this.sp = {
      hy: new Spring(0, 1.25, .72), hp: new Spring(0, 1.35, .7), hr: new Spring(0, 1.1, .7),
      pitch: new Spring(0, 1.1, .68), arch: new Spring(0, 2.4, .6), tail: new Spring(0, 1.3, .5),
      mouth: new Spring(0, 2.6, .9), lift: new Spring(0, 2.8, .42), eye: new Spring(1, 6, 1),
    };
    this.jig = new THREE.Vector3(); this.jigV = new THREE.Vector3(); this.pvx = 0; this.pvz = 0;
    this.wob = 0; this.wobPh = rand(6); this.breath = rand(6); this.breathRate = def.breathRate;
    this.blinkT = rand(1, 4); this.blink = 0; this.eyeMode = 1; this.t = rand(100);
    this.crawl = 0; this.gait = 0; this.gaitAmp = 0; this.bubbleA = 0;
    this.spheres = [0, 1, 2].map(() => ({ c: new THREE.Vector3(), r: 0 }));
    this.shadow = { c: new THREE.Vector3(), r: new THREE.Vector3(), yaw: 0, tips: [0, 1].map(() => new THREE.Vector4()) };
  }

  kick(amount, dir) {   // ぶつかられた・着地した
    this.wob = Math.min(1.25, this.wob + amount);
    if (dir) { this.jigV.x += dir.x * amount * 1.2; this.jigV.z += dir.z * amount * 1.2; } else this.jigV.y -= amount * 1.4;
  }

  animate(dt, o) {   // o = 行動が決めた目標
    this.t += dt;
    const S = this.sp;
    S.hy.t = clamp(o.hy * .72, -.66, .66); S.hp.t = o.hp * .66; S.hr.t = o.hr * .8; S.pitch.t = o.pitch; S.mouth.t = o.mouth; S.eye.t = o.eye;

    /* はって進む：腰をもち上げて、ぐいっと前へ */
    this.gaitAmp = damp(this.gaitAmp, this.crawl > .02 ? 1 : 0, 4, dt);
    const prev = this.gait;
    if (this.gaitAmp > .03) this.gait += dt * (4.6 + this.crawl * 2.4) / Math.sqrt(this.size);
    const gs = Math.sin(this.gait), push = Math.max(0, Math.cos(this.gait));
    const adv = this.crawl * push * push * 1.9 * dt;
    this.x += Math.sin(this.yaw) * adv; this.z += Math.cos(this.yaw) * adv;
    if (this.gaitAmp > .5 && Math.floor((prev + Math.PI / 2) / (Math.PI * 2)) !== Math.floor((this.gait + Math.PI / 2) / (Math.PI * 2))) { this.kick(.16); this.onSlide?.(this); }
    S.arch.t = gs * .13 * this.gaitAmp + o.arch;
    S.pitch.t += -Math.cos(this.gait) * .075 * this.gaitAmp;
    S.hp.t += Math.cos(this.gait - .9) * .1 * this.gaitAmp;

    /* 転がり：おなかの重みで起き上がりこぼしのように戻る */
    const n = Math.ceil(dt / (1 / 120)), h = dt / n;
    const before = this.roll;
    for (let i = 0; i < n; i++) {
      let acc;
      if (this.rollDrive) acc = (this.rollDrive - this.rollV) * 4.2 - Math.sin(this.roll) * 3.2;
      else {
        const d = wrapA(this.roll - this.rollGoal);
        acc = -Math.sin(d) * 8.5 - this.rollV * (1.25 + 1.6 * Math.max(0, Math.cos(d)));
      }
      this.rollV += acc * h; this.roll += this.rollV * h;
    }
    const dr = this.roll - before;
    this.x -= Math.cos(this.yaw) * dr * .86 * this.size; this.z += Math.sin(this.yaw) * dr * .86 * this.size;
    if (Math.floor(before / Math.PI + .5) !== Math.floor(this.roll / Math.PI + .5) && Math.abs(this.rollV) > 1.1) { this.kick(.3); this.onRollThud?.(this, Math.abs(this.rollV)); }
    if (Math.abs(this.rollV) > .7) this.wob = Math.max(this.wob, Math.min(.5, Math.abs(this.rollV) * .12));

    /* 押された勢い */
    this.x += this.vx * dt; this.z += this.vz * dt;
    const fr = Math.exp(-dt * 4.5); this.vx *= fr; this.vz *= fr;
    this.yaw = wrapA(this.yaw + this.yawV * dt);

    for (const k in S) S[k].step(dt);

    /* お肉のばね：加速度と逆へ遅れる */
    const vx = Math.sin(this.yaw) * adv / dt - Math.cos(this.yaw) * this.rollV * .5, vz = Math.cos(this.yaw) * adv / dt + Math.sin(this.yaw) * this.rollV * .5;
    const ax = clamp((vx - this.pvx) / dt, -14, 14), az = clamp((vz - this.pvz) / dt, -14, 14); this.pvx = vx; this.pvz = vz;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const lx = ax * c - az * s, lz = ax * s + az * c;
    for (let i = 0; i < n; i++) {
      const j = this.jig, v = this.jigV;
      v.x += (-j.x * 120 - v.x * 5 - lx * .28) * h; v.y += (-j.y * 140 - v.y * 5.5) * h; v.z += (-j.z * 120 - v.z * 5 - lz * .28) * h;
      j.addScaledVector(v, h); j.clampLength(0, .16);
    }
    this.wob *= Math.exp(-dt * 2.1);
    this.wobPh += dt * 15 / Math.sqrt(this.size);
    this.breath += dt * this.breathRate * o.breathK;

    /* 目とまばたき */
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = .16; this.blinkT = rand(1.8, 6); if (Math.random() < .18) this.blinkT = .28; }
    this.blink = Math.max(0, this.blink - dt);
    let open = clamp(S.eye.x, 0, 1.15);
    if (this.blink > 0) open *= Math.abs(this.blink - .08) / .08;
    for (const e of this.eyes) { e.open.visible = open > .14; e.lid.visible = open <= .14; e.open.scale.y = Math.max(.14, open); }
    const mo = clamp(S.mouth.x, 0, 1.1);
    this.yawnG.visible = mo > .05; this.yawnG.scale.set(.5 + mo * .55, mo * 1.05, .55 + mo * .5); this.lips.visible = mo < .4;
    for (const w of this.whisk) w.g.rotation.set(0, w.s * (mo * .28 + Math.sin(this.t * 1.3) * .03 + o.sniff * Math.sin(this.t * 17) * .09), w.s * (mo * .1));

    /* はなちょうちん */
    this.bubbleA = damp(this.bubbleA, o.bubble ? 1 : 0, o.bubble ? .7 : 14, dt);
    const bs = this.bubbleA * (.55 + .36 * Math.sin(this.breath));
    this.bubble.visible = bs > .08;
    if (this.bubble.visible) { this.bubble.scale.setScalar(bs); this.bubble.position.copy(this.noseP).sub(NECK); this.bubble.position.x += .06; this.bubble.position.z += .13 * bs; this.bubble.position.y -= .03; }

    /* 姿勢 */
    const r = this.roll, F = this.def.shape.fat;
    const sup = Math.hypot(.95 * F * Math.sin(r), (Math.cos(r) > 0 ? AXIS_Y : .62 * F) * Math.cos(r));
    this.rollG.position.y = sup + Math.max(0, S.lift.x);
    this.rollG.rotation.z = r;
    this.pitchG.rotation.x = -S.pitch.x;
    this.root.position.set(this.x, 0, this.z); this.root.rotation.y = this.yaw;

    const U = this.U;
    U.uHead.value.set(S.hp.x, S.hy.x, S.hr.x);
    const br = Math.sin(this.breath) * .028 * (o.breathK < .7 ? 1.55 : 1);
    U.uBody.value.set(br, this.wob, this.wobPh, S.arch.x);
    U.uJig.value.copy(this.jig);
    U.uCenter.value.set(this.x, 0, this.z);
    this.face.rotation.set(S.hp.x, S.hy.x, S.hr.x);

    /* ひれ：原画の形が「ゼロ」。そこからの動きだけを足す */
    for (const fl of this.flip) {
      const side = fl.s > 0 ? o.flipR : o.flipL;
      fl.a.t = -.28 + side + this.gaitAmp * (Math.sin(this.gait + .6) * .2);
      fl.b.t = -.22 + this.gaitAmp * (-Math.cos(this.gait) * .55) + o.sweep;
      fl.a.step(dt); fl.b.step(dt);
      (fl.s > 0 ? U.uFlipR : U.uFlipL).value.set(0, -fl.s * (fl.b.x + .22), fl.s * (fl.a.x + .28));
    }
    const curl = this.def.curl, wag = S.tail.x;
    U.uTailRot.value.set(o.tailUp * .55 + Math.sin(this.gait + 2.2) * .22 * this.gaitAmp, -curl * .3 - wag * 1.6, 0);

    /* 当たり判定の球と、床の影のための形 */
    this.root.updateMatrixWorld(true);
    const P = this.def.shape, M = this.body.matrixWorld;
    const put = (i, x, y, z, rr) => { this.spheres[i].c.set(x, y, z).applyMatrix4(M); this.spheres[i].r = rr * this.size; };
    put(0, 0, .55, -.18, .87 * P.fat); put(1, 0, .68, .32, .66 * P.fat); put(2, 0, .3, -1.36 * P.len, .22);
    const sh = this.shadow, cr = Math.cos(r), sr = Math.sin(r), rx = .98 * P.fat, ry = .66 * P.fat;
    sh.c.set(0, .56, -.02).applyMatrix4(M); sh.c.y += Math.max(0, S.pitch.x) * .9; sh.yaw = this.yaw;   // 胸を起こすと、影は少しうすく
    sh.r.set(Math.hypot(rx * cr, ry * sr), Math.hypot(rx * sr, ry * cr), 1.12 * P.len).multiplyScalar(this.size);
    [-1, 1].forEach((s, i) => { _tip.set(s * .9 * P.fat, .07, .47).applyMatrix4(M); sh.tips[i].set(_tip.x, _tip.y, _tip.z, .259 * this.size * P.flip); });
  }
}
const _tip = new THREE.Vector3();
