/* ================= まんまるペンギン ================= */
const PH = 1.5, PR = .74;   // 高さと胴の半径
function profile(theta) {   // theta 0=底 π=頭
  const c = Math.cos(theta), s = Math.sin(theta);
  return { y: PH * (1 - c) / 2, r: PR * Math.pow(Math.max(0, s), .78) * (1 + .15 * c) };
}
function restPoint(theta, phi, out) {
  const p = profile(theta);
  const x = Math.sin(phi) * p.r;
  let z = Math.cos(phi) * p.r * .93;
  const front = Math.max(0, Math.cos(phi));
  z += .11 * Math.exp(-(((p.y - .48) / .34) ** 2)) * front * front;   // ぽっこりお腹
  return out.set(x, p.y, z);
}
/* 正面の (x, y) にある体表の点 */
function frontPoint(x, y, out) {
  const theta = Math.acos(clamp(1 - 2 * y / PH, -1, 1));
  const r = profile(theta).r;
  return restPoint(theta, Math.asin(clamp(x / r, -.98, .98)), out);
}

function buildBodyGeometry(nu, nv) {
  const pos = [], uv = [], idx = [], v = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    restPoint(j / nv * Math.PI, i / nu * Math.PI * 2 + Math.PI, v);   // 継ぎ目は背中側
    pos.push(v.x, v.y, v.z); uv.push(i / nu * 4, j / nv * 2);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('rest', new THREE.Float32BufferAttribute(pos.slice(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/* 背中は濃紺、お腹と顔は白。模様は変形前の位置で決めるので、ぷよぷよしてもずれない */
const PENGUIN_GLSL = `
  float pgWhite(vec3 q){
    float front = smoothstep(.02, .16, q.z);
    float belly = 1. - smoothstep(.93, 1.05, length(vec2(q.x/.57, (q.y-.46)/.57)));
    float l = length(vec2((abs(q.x)-.19)/.25, (q.y-1.09)/.25));
    float face = 1. - smoothstep(.93, 1.07, l);
    return max(belly, face) * front;
  }
  float pgHash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
  float pgNoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(pgHash(i),pgHash(i+vec3(1,0,0)),f.x), mix(pgHash(i+vec3(0,1,0)),pgHash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(pgHash(i+vec3(0,0,1)),pgHash(i+vec3(1,0,1)),f.x), mix(pgHash(i+vec3(0,1,1)),pgHash(i+vec3(1,1,1)),f.x),f.y), f.z); }
`;
const BACK_C = 'vec3(.022,.034,.066)', BELLY_C = 'vec3(.86,.85,.83)';
function featherPatch(m, shell = 0, len = 0) {
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec3 rest; varying vec3 vRest;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>\n vRest = rest; transformed += normalize(objectNormal) * ${len.toFixed(4)};`);
    let fs = 'varying vec3 vRest;\n' + PENGUIN_GLSL + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float pw = pgWhite(vRest);
      float tuft = pgNoise(vRest*34.);
      diffuseColor.rgb = mix(${BACK_C}*(.82+.36*tuft), ${BELLY_C}*(.955+.07*tuft), pw);
      ${shell ? `if (pgNoise(vRest*95.) < ${(.46 + shell * .11).toFixed(2)}) discard; diffuseColor.rgb *= ${(1 + shell * .07).toFixed(2)};` : ''}`);
    fs = fs.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.46, .82, pw);');
    fs = fs.replace('#include <opaque_fragment>', `
      float rim = pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 2.6);
      outgoingLight += rim * mix(vec3(.10,.19,.36), vec3(.16,.2,.28), pw) + diffuseColor.rgb*pw*.06;
      #include <opaque_fragment>`);
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => 'feather' + shell + '_' + len;
  return m;
}

class Penguin {
  constructor() {
    this.root = new THREE.Group();
    this.yawG = new THREE.Group(); this.poseG = new THREE.Group(); this.rollG = new THREE.Group(); this.body = new THREE.Group();
    this.root.add(this.yawG); this.yawG.add(this.poseG); this.poseG.add(this.rollG); this.rollG.add(this.body);
    this.rollG.position.y = .72; this.body.position.y = -.72;

    this.geo = buildBodyGeometry(HIGH ? 76 : 56, HIGH ? 56 : 40);
    const nrm = NRM.feather.clone(); nrm.repeat.set(2, 2); nrm.needsUpdate = true;
    const skin = featherPatch(new THREE.MeshPhysicalMaterial({ roughness: .55, normalMap: nrm, sheen: .45, sheenRoughness: .5, sheenColor: 0x6f8fc4, envMapIntensity: .42 }));
    skin.normalScale.set(.32, .32);
    this.mesh = new THREE.Mesh(this.geo, skin); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.body.add(this.mesh);
    if (HIGH) for (let i = 1; i <= 3; i++) {
      const s = new THREE.Mesh(this.geo, featherPatch(new THREE.MeshStandardMaterial({ roughness: .8, envMapIntensity: .4 }), i, i * .0085));
      s.frustumCulled = false; this.body.add(s);
    }

    const orange = new THREE.MeshPhysicalMaterial({ color: 0xff8d12, roughness: .36, clearcoat: .5, clearcoatRoughness: .3, envMapIntensity: .5 });
    const orange2 = new THREE.MeshStandardMaterial({ color: 0xe96a05, roughness: .45, envMapIntensity: .4 });
    const black = new THREE.MeshPhysicalMaterial({ color: 0x0b0d16, roughness: .08, clearcoat: 1, envMapIntensity: .8 });
    const glint = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const dark = featherPatch(new THREE.MeshStandardMaterial({ roughness: .5, envMapIntensity: .45 }));
    const ball = (r, mat, sx = 1, sy = 1, sz = 1, seg = 22) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg * .75 | 0), mat); m.scale.set(sx, sy, sz); m.castShadow = true; return m; };

    /* 顔の部品は体表に貼りつけて、体の変形に追従させる */
    this.anchors = [];
    const stick = (obj, x, y, lift = 0) => {
      const p = frontPoint(x, y, new THREE.Vector3()), a = frontPoint(x + .03, y, new THREE.Vector3()).sub(p), b = frontPoint(x, y + .03, new THREE.Vector3()).sub(p);
      const n = a.cross(b).normalize(); this.body.add(obj); this.anchors.push({ obj, p, n, lift }); return obj;
    };
    this.eyes = []; this.happyEyes = []; this.dizzyEyes = [];
    for (const s of [-1, 1]) {
      const g = new THREE.Group(), open = new THREE.Group();
      open.add(ball(.086, black, .92, 1.08, .55));
      const g1 = ball(.027, glint, 1, 1, .5, 10); g1.position.set(.026, .032, .047); open.add(g1);
      const g2 = ball(.012, glint, 1, 1, .5, 8); g2.position.set(-.028, -.03, .046); open.add(g2);
      const arc = new THREE.Mesh(new THREE.TorusGeometry(.068, .019, 8, 20, Math.PI), black); arc.position.set(0, -.02, .02);
      const diz = new THREE.Group();
      for (const k of [-1, 1]) { const bar = new THREE.Mesh(new THREE.CapsuleGeometry(.016, .11, 4, 8), black); bar.rotation.z = Math.PI / 2 + k * s * .5; bar.position.set(0, k * .03, .02); diz.add(bar); }
      g.add(open, arc, diz); stick(g, s * .2, 1.11, .012);
      this.eyes.push(open); this.happyEyes.push(arc); this.dizzyEyes.push(diz);
      /* ほっぺ */
      const blush = new THREE.Mesh(new THREE.CircleGeometry(.075, 20), new THREE.MeshBasicMaterial({ map: softDot, color: 0xff7f95, transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      blush.scale.set(1.25, .8, 1); stick(blush, s * .34, .96, .034);
    }
    const beak = new THREE.Group();
    const up = ball(.1, orange, 1.25, .62, 1.05); up.position.set(0, .012, .05);
    const tip = ball(.045, orange, 1.2, .7, 1.3, 14); tip.position.set(0, .002, .135);
    this.jaw = new THREE.Group(); const low = ball(.078, orange2, 1.15, .42, 1.0, 16); low.position.set(0, -.04, .04); this.jaw.add(low);
    beak.add(up, tip, this.jaw); stick(beak, 0, .975, -.005);

    /* 羽の先っぽ（頭の毛） */
    this.tuft = new THREE.Group();
    [[0, .24, 0], [.055, .17, -.5], [-.05, .15, .55]].forEach(([x, h, rz]) => {
      const c = new THREE.Mesh(new THREE.ConeGeometry(.035, h, 8), new THREE.MeshStandardMaterial({ color: 0x252f4a, roughness: .7 }));
      c.position.set(x, h * .4, 0); c.rotation.z = rz; c.castShadow = true; this.tuft.add(c);
    });
    this.body.add(this.tuft);

    /* 尾羽：背中のいちばん下で、ちょこんと上を向く */
    {
      const tail = new THREE.Group(), fur = new THREE.MeshStandardMaterial({ color: 0x1a2440, roughness: .75, envMapIntensity: .5 });
      [[0, 1], [-.085, .72], [.085, .72]].forEach(([dx, k]) => {
        const c = new THREE.Mesh(new THREE.ConeGeometry(.095 * k, .3 * k, 12), fur);
        c.rotation.x = Math.PI / 2 - .5; c.position.set(dx, .03, .08 * k); c.scale.set(1.15, 1, .6); c.castShadow = true; tail.add(c);
      });
      const th = Math.acos(1 - 2 * .27 / PH), tp = restPoint(th, Math.PI, new THREE.Vector3());
      this.body.add(tail); this.anchors.push({ obj: tail, p: tp, n: new THREE.Vector3(0, -.25, -1).normalize(), lift: -.02 });
    }

    /* 翼 */
    this.wings = [-1, 1].map(s => {
      const g = new THREE.Group();
      const wg = new THREE.SphereGeometry(1, 24, 18);
      const p = wg.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = 1 - .42 * smooth(0, 1, -y); p.setXYZ(i, p.getX(i) * .075 * k, y * .31 - .25, p.getZ(i) * .19 * k); }
      wg.computeVertexNormals();
      wg.setAttribute('rest', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).fill(-1), 3));
      const w = new THREE.Mesh(wg, dark); w.castShadow = true; g.add(w); this.body.add(g);
      const theta = Math.acos(1 - 2 * .86 / PH);
      return { g, s, p: restPoint(theta, s * Math.PI / 2, new THREE.Vector3()).multiplyScalar(1).setX(s * profile(theta).r * .97) };
    });

    /* 足 */
    this.feet = [-1, 1].map(s => {
      const g = new THREE.Group();
      for (const [tx, tz, ry, len] of [[-.085, .07, -.45, 1], [0, .1, 0, 1.15], [.085, .07, .45, 1]]) {
        const t = ball(.07, orange, .8, .55, 1.55 * len, 14); t.position.set(tx, .042, tz); t.rotation.y = ry; g.add(t);
      }
      const heel = ball(.12, orange, 1.15, .55, 1.3, 16); heel.position.set(0, .052, -.05); g.add(heel);
      g.position.set(s * .37, 0, .34); g.rotation.y = s * .34; this.poseG.add(g);
      return { g, s };
    });

    this.sq = 1; this.sqv = 0;
    this.belly = new THREE.Vector3(); this.bellyV = new THREE.Vector3();
    this.top = new THREE.Vector3(); this.topV = new THREE.Vector3();
    this.wob = 0; this.wobPh = 0; this.phase = 0; this.t = 0;
    this.prevVel = new THREE.Vector3(); this.prevBob = 0; this.prevBobV = 0;
    this.blinkT = 2; this.blink = 0; this.face = 'normal'; this.roll = 0; this.pitch = 0; this.spin = 0;
    this.wingA = [0, 0];
    this.setFace('normal');
  }

  setFace(f) {
    this.face = f;
    for (let i = 0; i < 2; i++) {
      this.eyes[i].visible = f === 'normal' || f === 'surprise';
      this.happyEyes[i].visible = f === 'happy';
      this.dizzyEyes[i].visible = f === 'dizzy';
    }
  }
  /* 着地や衝突で、ぎゅっと潰してぷるぷるさせる */
  squash(amount, wobble = amount * 2.6) {
    this.sq = Math.min(this.sq, 1 - clamp(amount, 0, .42)); this.sqv = 0;
    this.wob = Math.min(1.25, this.wob + wobble);
    this.bellyV.y -= amount * 4.5; this.topV.y -= amount * 3.5;
  }
  stretch(v) { this.sqv += v; }

  deform(rx, ry, rz, out) {
    const h = clamp(ry / PH, 0, 1);
    const k = 1 / Math.sqrt(this.sq);
    const kk = 1 + (k - 1) * (1.55 - h * .9);
    let x = rx * kk, y = ry * this.sq, z = rz * kk;
    const front = smooth(-.15, .45, rz);
    const wb = Math.exp(-(((h - .36) / .27) ** 2)) * (.35 + .65 * front);
    const wt = smooth(.3, 1, h) ** 2;
    x += this.belly.x * wb + this.top.x * wt;
    y += this.belly.y * wb * .7 + this.top.y * wt * .55;
    z += this.belly.z * wb + this.top.z * wt;
    if (this.wob > .002) {
      const w = this.wob * smooth(0, .22, h);
      const a = Math.sin(this.wobPh - h * 5.2), b = Math.sin(this.wobPh * 1.13 - h * 4 + 1.9);
      x *= 1 + w * .095 * a; z *= 1 + w * .082 * b * (.6 + front * .8);
      y += w * .022 * b * h;
    }
    return out.set(x, y, z);
  }

  /* s = {vel, yaw, grounded, mode, run, slide, steer, moving, time} */
  update(dt, s) {
    this.t += dt;
    const speed = Math.hypot(s.vel.x, s.vel.z);
    const amt = s.grounded && s.mode === 'normal' && !s.slide ? clamp(speed / 4, 0, 1) * (s.moving ? 1 : .5) : 0;
    const run = s.run && speed > 4.8;
    this.phase += dt * (4 + speed * 1.55) * (amt > .02 ? 1 : 0);
    const bob = Math.abs(Math.sin(this.phase)) * (run ? .13 : .065) * amt;

    /* 慣性：加速度を体の向きに直して、お腹と頭のばねに与える */
    let ax = (s.vel.x - this.prevVel.x) / dt, ay = (s.vel.y - this.prevVel.y) / dt, az = (s.vel.z - this.prevVel.z) / dt;
    this.prevVel.copy(s.vel);
    const bobV = (bob - this.prevBob) / dt, bobA = (bobV - this.prevBobV) / dt; this.prevBob = bob; this.prevBobV = bobV;
    ax = clamp(ax, -40, 40); ay = clamp(ay + bobA * .55, -45, 45); az = clamp(az, -40, 40);
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    const lx = ax * c - az * sn, lz = ax * sn + az * c;
    const sway = Math.cos(this.phase) * 11 * amt;

    const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
    for (let i = 0; i < n; i++) {
      const target = s.grounded ? 1 : 1 + clamp(Math.abs(s.vel.y) * .006, 0, .07);
      this.sqv += ((target - this.sq) * 300 - this.sqv * 8.6) * h; this.sq += this.sqv * h;
      this.sq = clamp(this.sq, .55, 1.38);
      const b = this.belly, bv = this.bellyV, t = this.top, tv = this.topV;
      bv.x += (-b.x * 175 - bv.x * 5.8 - (lx + sway) * .46) * h; bv.y += (-b.y * 195 - bv.y * 5.6 - ay * .48) * h; bv.z += (-b.z * 175 - bv.z * 5.8 - lz * .46) * h;
      tv.x += (-t.x * 130 - tv.x * 5.5 - (lx + sway * .6) * .3) * h; tv.y += (-t.y * 160 - tv.y * 6 - ay * .2) * h; tv.z += (-t.z * 130 - tv.z * 5.5 - lz * .3) * h;
      b.addScaledVector(bv, h); t.addScaledVector(tv, h);
      b.clampLength(0, .2); t.clampLength(0, .16);
    }
    if (s.slide) this.wob = Math.max(this.wob, .16 + speed * .012);
    this.wobPh += dt * (s.slide ? 34 : 19);
    this.wob *= Math.exp(-dt * 2.6);

    /* 体の頂点を作り直す */
    const pos = this.geo.attributes.position, rest = this.geo.attributes.rest, v = _pv;
    for (let i = 0; i < pos.count; i++) { this.deform(rest.getX(i), rest.getY(i), rest.getZ(i), v); pos.setXYZ(i, v.x, v.y, v.z); }
    pos.needsUpdate = true; this.geo.computeVertexNormals();
    this.fixNormals();

    for (const a of this.anchors) {
      this.deform(a.p.x, a.p.y, a.p.z, v);
      this.deform(a.p.x + a.n.x * .05, a.p.y + a.n.y * .05, a.p.z + a.n.z * .05, _pv2).sub(v).normalize();
      a.obj.position.copy(v).addScaledVector(_pv2, a.lift);
      a.obj.quaternion.setFromUnitVectors(_zAxis, _pv2);
    }
    this.deform(0, PH - .01, 0, v); this.tuft.position.copy(v);
    this.tuft.rotation.set(this.topV.z * .22 + this.top.z * 3, 0, -this.topV.x * .22 - this.top.x * 3);

    /* 姿勢 */
    let tRoll = 0, tPitch = 0, lift = bob;
    if (amt > .02) { tRoll = Math.sin(this.phase) * (run ? .09 : .13) * amt; tPitch = run ? .17 : .05; }
    if (s.slide) { tPitch = .82; tRoll = -s.steer * .38; lift = .07; }
    else if (!s.grounded && s.mode === 'normal') tPitch = clamp(speed * .022, 0, .16);
    this.roll = damp(this.roll, tRoll, s.slide ? 9 : 22, dt);
    this.pitch = damp(this.pitch, tPitch, 10, dt);
    this.poseG.rotation.set(0, 0, this.roll);
    this.poseG.position.y = lift;
    if (s.mode === 'tumble') this.spin += dt * s.spinRate;
    else this.spin = dampAngle(this.spin, 0, 14, dt);
    this.rollG.rotation.set(this.pitch + this.spin, 0, 0);
    this.rollG.position.y = .72 - this.pitch * .14;
    this.yawG.rotation.y = s.yaw;

    /* 翼 */
    let flap = .16 + Math.sin(this.phase * 2) * .09 * amt + Math.sin(this.t * 2.2) * .025, sweep = 0;
    if (run) { flap = .72 + Math.sin(this.phase * 2) * .2; sweep = -.45; }
    if (!s.grounded && s.mode === 'normal') flap = 1.18 + Math.sin(this.t * 24) * (s.vel.y > -3 ? .42 : .62);
    if (s.slide) { flap = .9 + Math.sin(this.t * 9) * .08; sweep = -.95; }
    if (s.mode === 'tumble' || s.mode === 'getup') flap = 1.25 + Math.sin(this.t * 34) * .75;
    if (s.mode === 'clear') flap = 1.95 + Math.sin(this.t * 14) * .45;
    this.wings.forEach((w, i) => {
      this.wingA[i] = damp(this.wingA[i], flap, 30, dt);
      this.deform(w.p.x, w.p.y, w.p.z, v); w.g.position.copy(v);
      w.g.rotation.set(sweep, 0, w.s * (this.wingA[i] + .08) + this.top.x * 1.6);
    });

    /* 足 */
    this.feet.forEach(f => {
      const ph = this.phase + (f.s > 0 ? Math.PI : 0);
      let x = f.s * .37, y = 0, z = .34;
      if (amt > .02) { z += Math.sin(ph) * (run ? .27 : .17) * amt; y = Math.max(0, Math.cos(ph)) * (run ? .2 : .12) * amt; }
      if (!s.grounded) { y = .02 + Math.sin(this.t * 13 + f.s) * .04; z = .3; }
      if (s.slide) { z = -.5; y = .2 + Math.sin(this.t * 17 + f.s * 1.5) * .06; }
      if (s.mode === 'tumble') { y = .25 + Math.sin(this.t * 22 + f.s * 2) * .15; }
      f.g.position.set(x * (1 / Math.sqrt(this.sq)), y, z);
      f.g.rotation.x = !s.grounded ? .35 : s.slide ? 1.0 : 0;
    });

    /* まばたきと口 */
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = .13; this.blinkT = 1.6 + Math.random() * 3; }
    this.blink = Math.max(0, this.blink - dt);
    const ey = this.face === 'surprise' ? 1.18 : this.blink > 0 ? .1 : 1;
    this.eyes[0].scale.y = this.eyes[1].scale.y = ey;
    const open = this.face === 'surprise' ? .55 : this.face === 'happy' ? .48 : this.face === 'dizzy' ? .25 : run ? .14 : 0;
    this.jaw.rotation.x = damp(this.jaw.rotation.x, open, 18, dt);
    this.jaw.position.y = -this.jaw.rotation.x * .045;
  }

  fixNormals() {   // 継ぎ目と頭・底の法線をそろえる
    const nu = this.geo.index.array[2] - 1, nv = this.geo.attributes.position.count / (nu + 1) - 1;
    const n = this.geo.attributes.normal.array;
    for (let j = 0; j <= nv; j++) {
      const a = j * (nu + 1) * 3, b = (j * (nu + 1) + nu) * 3;
      for (let k = 0; k < 3; k++) n[a + k] = n[b + k] = (n[a + k] + n[b + k]) / 2;
    }
    for (let i = 0; i <= nu; i++) {
      const a = i * 3, b = (nv * (nu + 1) + i) * 3;
      n[a] = 0; n[a + 1] = -1; n[a + 2] = 0; n[b] = 0; n[b + 1] = 1; n[b + 2] = 0;
    }
  }
}
const _pv = new THREE.Vector3(), _pv2 = new THREE.Vector3(), _zAxis = new THREE.Vector3(0, 0, 1);
