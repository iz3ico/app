/* ================= 一匹ずつの体・頭・顔・腕・足・しっぽ・貝と石、その動き ================= */
const SHELLS = LITE ? 5 : 9;
const HAIRS = LITE ? { body: 7000, head: 7000, ear: 350, foot: 160, arm: 1300, tail: 900 } : { body: 24000, head: 24000, ear: 1100, foot: 500, arm: 4600, tail: 3200 };
const PIVOT = V(0, .68, 0);
const SHOULDER = s => V(s * .60, .99, .10);
const ARM_RAD = V(.215, .100, .012), TAIL_RAD = V(.19, .095, .004);
let GEO = null;
function geos() {
  if (GEO) return GEO;
  const bodyAt = V(...BODY.c), headAt = V().copy(NECK).add(V(...HEAD.c));
  const make = (fn, nh) => { const g = fn(1); g.userData.lo = fn(.55); g.userData.hair = hairGeometry(g.userData.lo, nh); return g; };
  GEO = {
    body: make(k => partGeometry(BODY, k, bodyAt, [{ S: HEAD, at: headAt }]), HAIRS.body),
    head: make(k => partGeometry(HEAD, k, headAt, [{ S: BODY, at: bodyAt }]), HAIRS.head),
    ear: [-1, 1].map(s => make(k => partGeometry(EAR(s), k), HAIRS.ear)),
    foot: make(k => partGeometry(FOOT, k), HAIRS.foot),
    arm: make(k => tubeGeometry(k, { r0: ARM_RAD.x, r1: ARM_RAD.y, len: .8 }), HAIRS.arm),
    tail: make(k => tubeGeometry(k, { r0: TAIL_RAD.x, r1: TAIL_RAD.y, len: 1.1 }), HAIRS.tail),
  };
  return GEO;
}

/* ---- 顔の部品の形（全員で共有） ---- */
const FACE = (() => {
  const L = .030;
  const at = (px, py, lift) => headSurface(pixToHead(px, py), lift);
  const curve = (pts, r, lift) => {
    const c = new THREE.CatmullRomCurve3(pts.map(p => at(p[0], p[1], lift)));
    const list = [new THREE.TubeGeometry(c, 18, r, 6, false)];
    for (const q of [c.points[0], c.points[c.points.length - 1]]) list.push(new THREE.SphereGeometry(r, 7, 5).translate(q.x, q.y, q.z));
    return list;
  };
  const nose = new THREE.SphereGeometry(1, 32, 22), P = nose.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    P.setXYZ(i, x * .092 * (.92 + .26 * y - .08 * y * y), y * (y > 0 ? .055 : .062), z * .050);
  }
  nose.computeVertexNormals();
  const eyes = [[660, 686, .076], [1109, 701, .080]].map(([px, py, r]) => {
    const n = V(), p = headSurface(pixToHead(px, py), .022, n);
    n.x *= .6; n.y *= .6; return { p, n: n.normalize(), r };
  });
  const nn = V(), noseP = headSurface(pixToHead(858, 720), .040, nn);
  const mn = V(), mouthP = headSurface(pixToHead(860, 838), .040, mn);
  return {
    eyes, nose, noseP, noseN: nn, mouthP, mouthN: mn,
    mouth: [...curve([[858, 752], [858, 778], [858, 801]], .0095, .040), ...curve([[858, 801], [838, 822], [806, 829], [778, 818], [761, 798]], .0095, .040), ...curve([[858, 801], [880, 823], [912, 831], [942, 821], [961, 803]], .0095, .040)],
    whisk: [...curve([[478, 773], [520, 768], [566, 779]], .0062, .055), ...curve([[481, 846], [518, 822], [562, 812]], .0062, .055), ...curve([[1196, 798], [1246, 790], [1297, 803]], .0062, .055), ...curve([[1192, 830], [1232, 843], [1276, 867]], .0062, .055)],
    brows: [...curve([[674, 537], [690, 525], [708, 531]], .0075, L), ...curve([[1071, 547], [1087, 536], [1104, 541]], .0075, L)],
  };
})();

/* ---- 貝（帆立のような形）と石 ---- */
const SHELL_GEO = { front: fanGeometry(.105, .016), back: fanGeometry(-.035, .006), ear: new THREE.SphereGeometry(1, 20, 12) };
const shellMat = glossMaterial(`
  float th = atan(vO.x, vO.y), rho = clamp(length(vO.xy) / .43, 0., 1.), u = (th + .68) / 1.36;
  float groove = 1. - smoothstep(.0, .22, min(fract(u * 8.), 1. - fract(u * 8.)));
  vec3 base = mix(vec3(.995, .885, .775), vec3(.975, .770, .720), smoothstep(.50, .95, rho + .04 * sin(th * 9.)));
  base = mix(base, base * vec3(.95, .86, .83), groove * .7 * smoothstep(.1, .35, rho));
  float l = .83 + .16 * max(dot(n, normalize(vec3(-.25, .65, .72))), 0.) + .03 * n.z;
  col = base * l + .10 * pow(max(dot(n, normalize(vec3(.2, .7, .7))), 0.), 22.);`, {}, THREE.DoubleSide);
const shellInMat = softMaterial([250, 232, 214], .14, THREE.DoubleSide);
const stoneMat = glossMaterial(`
  float g = fract(sin(dot(floor(vO * 46.), vec3(12.9, 78.2, 37.7))) * 43758.5);
  vec3 base = vec3(.52, .50, .50) + (g - .5) * .07;
  col = base * (.72 + .30 * max(n.y, -.2) + .10 * n.z) + .10 * pow(max(dot(n, normalize(vec3(.2, .7, .65))), 0.), 14.);`);
const STONE_GEO = (() => {
  const g = new THREE.SphereGeometry(1, 28, 20), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + .09 * Math.sin(x * 3.1 + y * 2.3) + .07 * Math.sin(z * 4.3 - x * 2);
    P.setXYZ(i, x * .165 * k, y * .125 * k, z * .095 * k);
  }
  g.computeVertexNormals(); return g;
})();
const lidMat = softMaterial([66, 44, 36], 0), lipMat = softMaterial([112, 80, 64], .02), whiskMat = softMaterial([150, 112, 90], 0), noseMat = softMaterial([96, 70, 62], .16), browMat = softMaterial([190, 162, 144], 0), hingeMat = softMaterial([249, 214, 190], .08);
const mouthMat = softMaterial([132, 66, 62], .02), tongueMat = softMaterial([232, 134, 138], .08), meatMat = softMaterial([250, 176, 140], .3), pearlMat = softMaterial([250, 244, 250], .7);
const NOSE_Z = V(0, 0, 1);

const POSE = { sit: [0, .68], walk: [.07, .685], crawl: [1.0, .66], float: [-1.33, .15], lie: [-1.47, .66] };

class Otter {
  constructor(def) {
    this.def = def; this.name = def.name; this.size = def.size; this.per = def.per;
    const G_ = geos();
    const k01 = c => V(c[0] / 255, c[1] / 255, c[2] / 255);
    const U = this.U = {
      uFur: { value: .050 * (def.fur || 1) }, uSize: { value: def.size }, uRuffle: { value: 0 }, uWidth: { value: .0042 },
      uBreath: { value: 0 }, uFloorY: { value: 0 }, uWet: { value: 0 }, uDensity: { value: LITE ? 50 : 72 },
      cTop: { value: k01(def.top) }, cCream: { value: k01(def.cream) }, cDark: { value: k01(def.dark) },
      uEye0: { value: V() }, uEye1: { value: V() }, uNose: { value: V() }, uMouth: { value: V() }, uMap: { value: COAT_MAP },
    };
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.spin = new THREE.Group(); this.body = new THREE.Group();
    this.root.add(this.tilt); this.tilt.add(this.spin); this.spin.add(this.body);
    this.body.position.copy(PIVOT).negate();
    this.head = new THREE.Group(); this.head.position.copy(NECK); this.head.position.x = .05; this.head.rotation.order = 'YXZ'; this.body.add(this.head);

    this.shells = []; this.hairs = []; this.hairK = 1;
    const part = (geo, parent, kind, extra = {}, tube = false) => {
      const P = Object.assign({ uPart: { value: kind }, uMapOn: { value: 0 }, uMapM: { value: new THREE.Matrix4() } }, extra);
      const node = new THREE.Group(); parent.add(node);
      const list = [];
      for (let i = 0; i <= SHELLS; i++) { const m = new THREE.Mesh(i ? geo.userData.lo : geo, furMaterial(U, P, i / SHELLS, false, tube)); m.frustumCulled = false; node.add(m); list.push(m); }
      this.shells.push(list);
      const h = new THREE.Mesh(geo.userData.hair, furMaterial(U, P, 0, true, tube)); h.frustumCulled = false; node.add(h);
      const total = geo.userData.hair.index.count;           // 共有の形なので、本数は描く直前に切りかえる
      h.onBeforeRender = () => h.geometry.setDrawRange(0, Math.floor(total / 9 * this.hairK) * 9);
      this.hairs.push(h);
      node.userData.P = P;
      return node;
    };
    const hasMap = def.map !== false;
    const bm = part(G_.body, this.body, 0); bm.position.set(...BODY.c);
    bm.userData.P.uMapOn.value = hasMap ? 1 : 0; bm.userData.P.uMapM.value.multiplyMatrices(refVP, bodyRest);
    const hm = part(G_.head, this.head, 1); hm.position.set(...HEAD.c);
    hm.userData.P.uMapOn.value = hasMap ? 1 : 0; hm.userData.P.uMapM.value.multiplyMatrices(refVP, headRest.clone().multiply(new THREE.Matrix4().makeTranslation(...HEAD.c)));
    this.ears = [-1, 1].map((s, i) => {
      const S = EAR(s), e = part(G_.ear[i], this.head, 2);
      e.position.set(S.c[0], S.c[1], S.c[2]); e.rotation.set(S.rot[0], S.rot[1], S.rot[2], 'YZX');
      return { s, node: e, base: S.rot, sp: new Spring(0, 2.4, .3) };
    });
    this.feet = [-1, 1].map(s => ({ s, node: part(G_.foot, this.body, 3), p: V(), r: V() }));
    this.arms = [-1, 1].map(s => {
      const u = { uP0: { value: SHOULDER(s) }, uP1: { value: V() }, uP2: { value: V(s * .2, .8, .75) }, uRad: { value: ARM_RAD } };
      part(G_.arm, this.body, 5, u, true);
      return { s, u, p: V(s * .2, .8, .75) };
    });
    this.tail = { u: { uP0: { value: V(.45, .25, -.35) }, uP1: { value: V(1.14, .03, -.36) }, uP2: { value: V(1.21, .4, -.3) }, uRad: { value: TAIL_RAD } }, p0: V(.45, .25, -.35), p1: V(1.14, .03, -.36), p2: V(1.21, .4, -.3) };
    part(G_.tail, this.body, 4, this.tail.u, true);

    /* 顔 */
    const headOff = V(...HEAD.c);
    this.eyes = FACE.eyes.map((e, i) => {
      const g = new THREE.Group(), r = e.r * (def.eye || 1);
      const open = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), eyeMat); open.scale.set(1, 1.02, .62);
      const lid = new THREE.Mesh(new THREE.TorusGeometry(r * .9, r * .14, 8, 24, Math.PI * .76), lidMat);
      lid.rotation.z = Math.PI * 1.12; lid.position.set(0, r * .45, r * .48); lid.scale.y = .62; lid.visible = false;
      g.add(open, lid); g.position.copy(e.p); g.quaternion.setFromUnitVectors(NOSE_Z, e.n); this.head.add(g);
      (i ? U.uEye1 : U.uEye0).value.copy(e.p).sub(headOff);
      return { g, open, lid, home: (i ? U.uEye1 : U.uEye0).value.clone(), u: i ? U.uEye1 : U.uEye0 };
    });
    this.nose = new THREE.Mesh(FACE.nose, noseMat); this.nose.position.copy(FACE.noseP); this.nose.quaternion.setFromUnitVectors(NOSE_Z, FACE.noseN); this.head.add(this.nose);
    U.uNose.value.copy(FACE.noseP).sub(headOff); U.uMouth.value.copy(FACE.mouthP).sub(headOff).add(V(0, .02, 0));
    for (const [list, mat] of [[FACE.mouth, lipMat], [FACE.whisk, whiskMat], [FACE.brows, browMat]]) for (const g of list) this.head.add(new THREE.Mesh(g, mat));
    this.mouthO = new THREE.Group();
    const hole = new THREE.Mesh(new THREE.SphereGeometry(.062, 20, 14), mouthMat); hole.scale.set(1, .8, .34);
    this.tongue = new THREE.Mesh(new THREE.SphereGeometry(.042, 20, 14), tongueMat); this.tongue.scale.set(1, 1, .42); this.tongue.position.set(0, -.026, .018);
    this.mouthO.add(hole, this.tongue); this.mouthO.position.copy(FACE.mouthP).add(V(0, -.035, .006)); this.mouthO.quaternion.setFromUnitVectors(NOSE_Z, FACE.mouthN); this.mouthO.visible = false; this.head.add(this.mouthO);

    /* 貝と石 */
    this.shell = new THREE.Group();
    this.valve = new THREE.Group(); this.valve.add(new THREE.Mesh(SHELL_GEO.front, shellMat));
    this.shell.add(this.valve, new THREE.Mesh(SHELL_GEO.back, shellInMat));
    for (const s of [-1, 1]) { const e = new THREE.Mesh(SHELL_GEO.ear, hingeMat); e.scale.set(.078, .032, .026); e.position.set(s * .075, .02, .005); e.rotation.z = s * .28; this.shell.add(e); }
    this.meat = new THREE.Mesh(new THREE.SphereGeometry(.075, 20, 14), def.pearl ? pearlMat : meatMat); this.meat.position.set(0, .2, .025); this.meat.visible = false; this.shell.add(this.meat);
    this.body.add(this.shell);
    this.stone = new THREE.Mesh(STONE_GEO, stoneMat); this.stone.visible = false; this.body.add(this.stone);
    this.food = new THREE.Mesh(new THREE.SphereGeometry(.07, 18, 12), meatMat); this.food.visible = false; this.body.add(this.food);
    scene.add(this.root);

    this.x = 0; this.z = 0; this.yaw = 0; this.medium = 'land'; this.lift = 0; this.hopJ = null; this.speed = 0; this.gait = rand(6); this.gaitAmp = 0;
    this.sp = { pitch: new Spring(0, .9, .82), ph: new Spring(.68, 1.1, .85), lean: new Spring(0, 1.6, .7), hy: new Spring(0, 1.3, .72), hp: new Spring(0, 1.3, .72), hr: new Spring(0, 1.1, .65),
      eye: new Spring(1, 6, 1), mouth: new Spring(0, 4, .8), sy: new Spring(1, 3.0, .28), sink: new Spring(0, 1.0, .9), valve: new Spring(0, 2.4, .5) };
    this.roll = 0; this.blinkT = rand(1, 4); this.blink = 0; this.t = rand(100); this.breath = rand(6); this.flickT = rand(1, 5);
    this.baseY = 0; this.sphere = { c: V(), r: 1 }; this.phase = rand(6); this.wet = 0;
  }

  /* ぴょん（水に入る・上がる・よろこぶ） */
  hop(h, to = null, air = .55) {
    if (this.hopJ) return false;
    this.hopJ = { t: 0, wait: .16, air, h, to, from: { x: this.x, z: this.z, y: this.baseY }, up: false };
    return true;
  }

  animate(dt, o) {
    this.t += dt;
    const S = this.sp, pose = o.pose, P = POSE[pose] || POSE.sit;
    const water = this.medium === 'water';
    S.pitch.t = P[0] + (o.addPitch || 0); S.ph.t = P[1] + (o.addH || 0); S.hy.t = clamp(o.hy, -.8, .8); S.hp.t = clamp(o.hp, -1.05, 1.0); S.hr.t = o.hr;
    S.eye.t = o.eye; S.mouth.t = o.mouth; S.sink.t = o.sink || 0;
    for (const k in S) S[k].step(dt);

    /* 歩き・泳ぎの足並み */
    const moving = this.speed > .04 && !this.hopJ;
    this.gaitAmp = damp(this.gaitAmp, moving ? 1 : 0, 7, dt);
    const prev = this.gait;
    this.gait += dt * (water ? 4.2 : pose === 'crawl' ? 8.5 : 7.0) * (this.gaitAmp > .05 ? 1 : 0) / Math.sqrt(this.size);
    if (!water && this.gaitAmp > .5 && Math.floor(prev / Math.PI) !== Math.floor(this.gait / Math.PI)) this.onStep?.(this);
    if (water && this.gaitAmp > .5 && Math.floor(prev / (Math.PI * 2)) !== Math.floor(this.gait / (Math.PI * 2))) this.onPaddle?.(this);
    const g = Math.sin(this.gait), ga = this.gaitAmp;

    /* 高さ：陸は地面、水は波 */
    const want = water ? waveY(this.x, this.z, G.uTime.value) - .01 : groundY(this.x, this.z);
    let stretch = 0;
    const J = this.hopJ;
    if (J) {
      J.t += dt;
      if (J.t < J.wait) { S.sy.x = damp(S.sy.x, .86, 18, dt); }
      else {
        if (!J.up) { J.up = true; S.sy.v += 2.0; this.onJump?.(this); }
        const u = clamp((J.t - J.wait) / J.air, 0, 1);
        if (J.to) { const k = smooth(0, 1, u); this.x = lerp(J.from.x, J.to.x, k); this.z = lerp(J.from.z, J.to.z, k); }
        const endY = J.to ? J.to.y : J.from.y;
        this.baseY = lerp(J.from.y, endY, u); this.lift = 4 * J.h * u * (1 - u);
        stretch = Math.abs(u - .5) * .12;
        if (u >= 1) { this.lift = 0; this.hopJ = null; S.sy.v -= 2.4; this.onLand?.(this, J); }
      }
    } else this.baseY = damp(this.baseY, want, water ? 8 : 16, dt);

    /* 姿勢 */
    const bob = water ? Math.sin(this.t * 1.5 + this.phase) * .016 + (o.asleep ? Math.sin(this.breath * .7) * .012 : 0) : Math.abs(g) * ga * (pose === 'crawl' ? .085 : .05);
    const upright = clamp(1 - Math.abs(S.pitch.x) / 1.2, 0, 1);
    this.root.position.set(this.x, this.baseY + this.lift, this.z); this.root.rotation.y = this.yaw;
    const sy = clamp(S.sy.x + stretch, .74, 1.2), sx = 1 / Math.sqrt(sy);
    this.root.scale.set(this.size * sx, this.size * sy, this.size * sx);
    this.tilt.position.y = S.ph.x + bob - S.sink.x;
    this.tilt.rotation.x = S.pitch.x;
    this.tilt.rotation.z = (pose === 'walk' ? g * ga * .095 : pose === 'crawl' ? g * ga * .03 : 0) + S.lean.x + (water ? Math.sin(this.t * .9 + this.phase) * .035 : 0);
    this.spin.rotation.y = this.roll + (o.shake || 0) * Math.sin(this.t * 30) * .28;

    /* 頭 */
    this.head.rotation.set(S.hp.x + (o.chew || 0) * Math.sin(this.t * 17) * .045, REF.headYaw * (o.refHead || 0) + S.hy.x, S.hr.x + (o.shake || 0) * Math.sin(this.t * 30 + 1) * .2);
    this.root.updateMatrixWorld(true);

    const U = this.U;
    this.breath += dt * (o.asleep ? 1.35 : 2.3) / Math.sqrt(this.size);
    U.uBreath.value = Math.sin(this.breath) * (o.asleep ? .026 : .012);
    U.uFloorY.value = water ? -9 : groundY(this.x, this.z);
    U.uRuffle.value = clamp(Math.max(ga * .2, o.shake || 0, this.lift), 0, 1);
    this.wet = damp(this.wet, water ? 1 : 0, water ? 3 : .12, dt);
    if (o.shake) this.wet = damp(this.wet, 0, 1.6, dt);
    U.uWet.value = this.wet;

    /* ---- 腕：手の行き先を決めて、肩からなめらかにつなぐ ---- */
    const rootToBody = (x, y, z) => this.body.worldToLocal(this.root.localToWorld(V(x, y, z)));
    const mouthB = () => this.body.worldToLocal(this.head.localToWorld(FACE.mouthP.clone().add(V(0, -.02, .1))));
    for (const a of this.arms) {
      const i = a.s < 0 ? 0 : 1, sh = SHOULDER(a.s);
      let tgt;
      if (o.handW && o.handW[i]) tgt = this.body.worldToLocal(o.handW[i].clone());
      else if (o.handMouth) tgt = mouthB().add(V(a.s * .12, -.03, 0));
      else if (pose === 'crawl') { const ph = this.gait + (a.s > 0 ? Math.PI : 0); tgt = rootToBody(a.s * .44, .10 + Math.max(0, Math.sin(ph)) * ga * .16, .86 + Math.cos(ph) * ga * .24); }
      else if (o.hands) tgt = o.hands[i].clone();
      else tgt = V(a.s * .24, .78, .74);
      if (pose === 'walk' && !o.holding) tgt.z += Math.sin(this.gait + (a.s > 0 ? Math.PI : 0)) * ga * .1;
      const d = V().subVectors(tgt, sh), len = d.length(), max = 1.06;
      if (len > max) tgt.copy(sh).addScaledVector(d, max / len);
      a.p.lerp(tgt, 1 - Math.exp(-dt * (o.handFast || 9)));
      const reach = a.p.distanceTo(sh), f = clamp(1.45 - reach * .95, .18, 1);
      a.u.uP2.value.copy(a.p);
      a.u.uP1.value.addVectors(sh, a.p).multiplyScalar(.5).add(V(a.s * .36 * f, -.13 * f, .13 * f + .03));
    }

    /* ---- 後ろ足 ---- */
    for (const f of this.feet) {
      const s = f.s, ph = this.gait + (s > 0 ? 0 : Math.PI);
      let p, rx = 0, ry = s * .12;
      if (pose === 'float' || pose === 'lie') {
        const k = water ? (o.paddle || 0) : 0, w = this.t * 1.6 + s * 1.5 + this.phase;
        const wp = this.gait + (s > 0 ? Math.PI : 0);
        p = V(s * .40, .15 + Math.cos(wp) * ga * .09, .50 + Math.sin(wp) * ga * .14 + Math.sin(w) * .03 * k);
        rx = -.75 + Math.sin(wp) * ga * .5 + Math.sin(w) * .12 * k; ry = s * .35;
      } else if (pose === 'crawl') { p = rootToBody(s * .50, .09 + Math.max(0, Math.sin(ph)) * ga * .13, -.08 + Math.cos(ph) * ga * .2); rx = -S.pitch.x; }
      else if (pose === 'walk') { p = V(s * .42, .08 + Math.max(0, Math.sin(ph)) * ga * .13, .46 + Math.cos(ph) * ga * .17); rx = -Math.max(0, Math.sin(ph)) * ga * .35; }
      else p = s < 0 ? V(-.565, .068, .50) : V(.31, .058, .555);
      f.p.lerp(p, 1 - Math.exp(-dt * 12)); f.r.lerp(V(rx, ry, 0), 1 - Math.exp(-dt * 10));
      f.node.position.copy(f.p); f.node.rotation.set(f.r.x, f.r.y, 0);
    }

    /* ---- しっぽ ---- */
    const T = this.tail, wag = Math.sin(this.t * (moving ? 6 : 1.7) + this.phase) * (moving ? .22 : .06) + (o.wag || 0) * Math.sin(this.t * 9) * .3;
    let p0, p1, p2;
    if (pose === 'float') { p0 = V(.05, .22, -.48); p1 = V(wag * .5, -.36, .03); p2 = V(wag * 1.3 + .12, -.76, .23); }
    else if (pose === 'lie') { p0 = V(.1, .22, -.5); p1 = V(.5 + wag * .4, -.2, -.5); p2 = V(.75 + wag, -.3, -.3); }
    else if (pose === 'crawl') { p0 = V(0, .26, -.52); p1 = rootToBody(wag * .5, .10, -1.0); p2 = rootToBody(wag * 1.2, .22, -1.35); }
    else { p0 = V(.45, .25, -.35); p1 = V(1.14, .03, -.36 + wag * .4); p2 = V(1.21 - Math.abs(wag) * .2, .40 + wag * .5, -.30); }
    const tk = 1 - Math.exp(-dt * 7);
    T.p0.lerp(p0, tk); T.p1.lerp(p1, tk); T.p2.lerp(p2, tk);
    T.u.uP0.value.copy(T.p0); T.u.uP1.value.copy(T.p1); T.u.uP2.value.copy(T.p2);

    /* ---- 目・口・耳 ---- */
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = .16; this.blinkT = rand(1.8, 6); if (Math.random() < .18) this.blinkT = .3; }
    this.blink = Math.max(0, this.blink - dt);
    let open = clamp(S.eye.x, 0, 1.1);
    if (this.blink > 0) open *= Math.abs(this.blink - .08) / .08;
    for (const e of this.eyes) {
      const shut = open <= .2;
      e.open.visible = !shut; e.lid.visible = shut; e.open.scale.y = 1.02 * clamp(open, .2, 1.1);
      e.u.value.copy(e.home); if (shut) e.u.value.y = -9;       // 閉じた目の上は、毛でうめる
    }
    const mo = clamp(S.mouth.x, 0, 1.2);
    this.mouthO.visible = mo > .08;
    if (this.mouthO.visible) { this.mouthO.scale.set(.55 + mo * .55, mo, 1); this.tongue.visible = mo > .25; }
    this.flickT -= dt;
    if (this.flickT <= 0) { this.flickT = rand(1.5, 7); pick(this.ears).sp.v += rand(2, 4); }
    for (const e of this.ears) { e.sp.step(dt); e.node.rotation.set(e.base[0] + e.sp.x * .2, e.base[1], e.base[2] - e.s * e.sp.x * .22, 'YZX'); }

    /* ---- 貝と石 ---- */
    this.shell.visible = o.shell !== 'none';
    if (o.shell === 'belly') { this.shell.position.set(0, o.open || o.stone ? .34 : .50, .77); this.shell.rotation.set(-.04, 0, 0); }
    else if (pose === 'sit') { this.shell.position.set(-.19, .575, .80); this.shell.rotation.set(-.06, 0, 0); }
    else { this.shell.position.set(-.02, .56, .80); this.shell.rotation.set(0, 0, 0); }
    this.shell.scale.setScalar(o.shellScale ?? 1);
    S.valve.t = o.open || 0; this.valve.rotation.x = S.valve.x * 1.15;
    this.meat.visible = !!o.open && !o.eaten;
    this.stone.visible = !!o.stone;
    if (o.stone) { const [l, r] = this.arms; this.stone.position.addVectors(l.p, r.p).multiplyScalar(.5); this.stone.position.z += .035; this.stone.position.y += .01; }
    this.food.visible = !!o.food;
    if (o.food) { const [l, r] = this.arms; this.food.position.addVectors(l.p, r.p).multiplyScalar(.5); this.food.position.z += .08; this.food.scale.setScalar(o.food); }

    this.root.updateMatrixWorld(true);
    this.sphere.c.set(0, .85, 0).applyMatrix4(this.body.matrixWorld); this.sphere.r = 1.15 * this.size;
  }
  /* 遠いほど毛の層と本数を減らす（px は画面上の体の高さ） */
  lod(px, q) {
    const ppu = px / (this.size * 2.3);
    const max = Math.max(2, Math.round(SHELLS * q.shell));
    const keep = px > 420 ? max : px > 180 ? Math.ceil(max * .7) : px > 70 ? 3 : 1;
    this.hairK = q.hair * (px > 700 ? 1 : px > 420 ? .75 : px > 250 ? .5 : px > 120 ? .3 : .12);
    this.U.uWidth.value = Math.max((LITE ? .0054 : .0040) * clamp(1 / Math.sqrt(Math.max(.12, this.hairK)), 1, 2.2), .45 / Math.max(20, ppu) / this.size);
    for (const h of this.hairs) h.visible = this.hairK > 0;
    if (keep === this.keep) return; this.keep = keep;
    for (const list of this.shells) for (let i = 1; i <= SHELLS; i++) {
      const k = Math.round(i * keep / SHELLS);
      list[i].visible = k !== Math.round((i - 1) * keep / SHELLS);
    }
  }
}
