/* ================= 1 羽ぶんの体。姿勢は brain が決める目標値に、ばねで追いつく ================= */
let GEO = null;
const _v1 = new THREE.Vector3();
function geos() {
  if (GEO) return GEO;
  const body = bodyGeometry(), wing = [wingGeometry(-1), wingGeometry(1)], tail = tailGeometry();
  GEO = { body, wing, tail, hBody: hairGeometry(body, LITE ? 10000 : 22000, 0), hWing: wing.map(w => hairGeometry(w, LITE ? 800 : 1600, 1)), hTail: hairGeometry(tail, LITE ? 600 : 1200, 2) };
  return GEO;
}
function shareGeo(g) { const c = new THREE.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setIndex(g.index); c.userData.n = g.userData.n; return c; }
const MAT = { eye: null, beak: null, leg: null };
const E_BASE = [-1, 1].map(s => onBody(new THREE.Vector3(s * .197, .218, .52))), BK_BASE = onBody(new THREE.Vector3(0, .208, .56));
/* くちばし：正面から見ると、上が平たく下がとがった小さな形 */
function beakGeometry(w, up, dn, depth) {
  const g = unit(28, 20), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const wk = y < 0 ? 1 - .72 * Math.pow(-y, .9) : 1 - .34 * y * y;
    const tip = Math.max(0, 1 - x * x - y * y);
    p.setXYZ(i, x * w * wk, y * (y < 0 ? dn : up), z * depth * (.55 + .45 * tip));
  }
  g.computeVertexNormals(); fixSeam(g); return g;
}
/* 足の指：ころんと丸い */
function toe(foot, dx, dz, mat) {
  const m = new THREE.Mesh(unit(14, 10), mat); m.scale.set(.031, .032, .056);
  m.position.set(foot.x + dx, .033, foot.z + dz); m.rotation.y = Math.atan2(dx, dz); return m;
}
const _Z = new THREE.Vector3(0, 0, 1);
function stick(a, b, r0, r1, mat) {
  const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 6, 1);
  const m = new THREE.Mesh(g, mat); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
}
class Bird {
  constructor(def) {
    this.def = def; this.name = def.name; this.size = def.size;
    const G = geos();
    MAT.eye ||= eyeMaterial(); MAT.beak ||= softMaterial([90, 76, 76], .12); MAT.leg ||= softMaterial([92, 77, 74], .08);
    this.x = 0; this.y = 0; this.z = 0; this.yaw = 0;
    this.where = 'ground'; this.branch = 0; this.bx = 0;
    this.st = { name: 'idle', t: 0, dur: 2 }; this.m = {};
    const sp = (v, f, z) => new Spring(v, f, z);
    this.sp = { hy: sp(0, 3.2, .75), hp: sp(0, 3, .8), tilt: sp(0, 3.4, .6), pitch: sp(0, 2.6, .7), roll: sp(0, 2.6, .7), puff: sp(0, 1.4, .8), squash: sp(0, 3.4, .35), tail: sp(.45, 3, .4), tailY: sp(0, 2.4, .5), crouch: sp(0, 2.2, .8), hang: sp(0, 1.8, .75) };
    this.wing = 0; this.flap = 0; this.sp.tailY.x = this.sp.tailY.t = (def.tail || -1); this.eye = 1; this.eyeT = 1; this.blink = rand(1, 5); this.beak = 0; this.tired = rand(.6);
    this.U = { uJuv: { value: def.juv || 0 }, uTone: { value: new THREE.Vector3() }, uFur: { value: .032 }, uE0: { value: new THREE.Vector3() }, uE1: { value: new THREE.Vector3() }, uBk: { value: new THREE.Vector3() },
      uWidth: { value: .0036 }, uLen: { value: 1 }, uSize: { value: def.size }, uWind: { value: new THREE.Vector3() } };
    this.U.uTone = { value: def.tone || 1 };
    this.root = new THREE.Group(); this.root.scale.setScalar(def.size); scene.add(this.root);
    this.body = new THREE.Group(); this.body.position.y = BH; this.root.add(this.body);
    this.shells = []; this.hairs = [];
    const add = (parent, geo, hgeo, part, hug) => {
      parent.add(new THREE.Mesh(geo, plumage(this.U, part, 0, hug)));
      for (let i = 1; i <= 5; i++) { const s = new THREE.Mesh(geo, plumage(this.U, part, i / 5, hug)); s.userData.i = i; s.renderOrder = i; this.shells.push(s); parent.add(s); }
      const h = new THREE.Mesh(shareGeo(hgeo), hairMaterial(this.U, part, hug)); h.renderOrder = 8; h.frustumCulled = false; this.hairs.push(h); parent.add(h);
    };
    add(this.body, G.body, G.hBody, 0);
    /* 顔（目とくちばし）は、体の中心のまわりを回って向きを変える */
    this.face = new THREE.Group(); this.body.add(this.face);
    this.eyes = [0, 1].map(i => {
      const e = new THREE.Mesh(unit(24, 18), MAT.eye);
      e.userData.r = .0545 * (def.eye || 1); e.scale.set(e.userData.r, e.userData.r, e.userData.r * .72); this.face.add(e); return e;
    });
    const beakPart = (geo, dy) => { const piv = new THREE.Group(), m = new THREE.Mesh(geo, MAT.beak); m.position.y = dy; piv.add(m); this.face.add(piv); return piv; };
    this.beakUp = beakPart(beakGeometry(.060, .024, .040, .058), 0); this.beakLo = beakPart(beakGeometry(.030, .010, .020, .040), -.024);
    this.faceQ = new THREE.Quaternion(); this.faceE = new THREE.Euler();
    this.wings = [-1, 1].map((s, n) => {
      const o = new THREE.Group(), i = new THREE.Group(); o.position.set(s * .70, -.035, .17); o.rotation.order = 'YZX'; o.add(i); this.body.add(o);
      const hug = { value: 1 }; add(i, G.wing[n], G.hWing[n], 1, hug); return { s, o, i, hug };
    });
    this.tail = new THREE.Group(); this.tail.position.set(0, -.13, -.50); this.tail.rotation.order = 'YXZ'; this.body.add(this.tail); add(this.tail, G.tail, G.hTail, 2);
    this.legs = new THREE.Group(); this.root.add(this.legs);
    for (const s of [-1, 1]) {
      const foot = new THREE.Vector3(s * .29, .03, .24), hip = new THREE.Vector3(s * .22, .26, .08);
      this.legs.add(stick(foot, hip, .03, .034, MAT.leg));
      for (const [dx, dz] of [[-.060, .125], [0, .150], [.060, .125], [0, -.09]]) this.legs.add(toe(foot, dx, dz, MAT.leg));
    }
    this.sphere = { c: new THREE.Vector3(), r: .8 * def.size };
    this.frac = -1;
  }
  /* o：この一瞬の姿勢の目標 */
  animate(dt, o) {
    const s = this.sp;
    s.hy.t = o.hy || 0; s.hp.t = o.hp || 0; s.tilt.t = o.tilt || 0; s.pitch.t = o.pitch || 0; s.roll.t = o.roll || 0;
    s.puff.t = o.puff || 0; s.crouch.t = o.crouch || 0; s.hang.t = o.hang || 0;
    s.tail.t = o.tail !== undefined ? o.tail : this.where === 'branch' ? .14 : .42; /* 地面や枝では、尾が横からちょこんと のぞく */
    const side = this.wing > .06 || this.st.name === 'dango' || this.st.name === 'cuddle' ? 0 : this.where === 'ground' ? 1.0 : this.where === 'branch' ? .4 : 0;
    s.tailY.t = (o.tailY || 0) + (this.def.tail || -1) * side;
    for (const k in s) s[k].step(dt);
    const breath = Math.sin((this.m.clock = (this.m.clock || rand(9)) + dt) * (this.st.name === 'sleep' ? 2.1 : 4.2)) * (this.st.name === 'sleep' ? .018 : .007);
    const puff = s.puff.x, sq = s.squash.x + breath, hang = clamp(s.hang.x, 0, 1);
    this.root.position.set(this.x, this.y - hang * (this.branchThick || 0), this.z);
    this.root.rotation.set(0, this.yaw, hang * Math.PI);
    this.body.position.y = BH - clamp(s.crouch.x, 0, 1) * .11 + (o.bob || 0) + sq * -.2;
    this.body.rotation.set(s.pitch.x, 0, s.roll.x + (o.wig || 0));
    this.body.scale.set(1 + puff * .085 + sq * .5, 1 + puff * .05 - sq, 1 + puff * .085 + sq * .5);
    this.U.uFur.value = .032 * (1 + puff * .9); this.U.uLen.value = 1 + puff * .45;
    /* 顔の向きを決めて、目とくちばしを体の表面にのせる */
    this.faceE.set(s.hp.x - s.pitch.x * .35, s.hy.x, s.tilt.x, 'YXZ'); this.faceQ.setFromEuler(this.faceE);
    const put = (base, out, sink) => { onBody(out.copy(base).applyQuaternion(this.faceQ)); return out.multiplyScalar(1 - sink); };
    for (let i = 0; i < 2; i++) {
      const u = (i ? this.U.uE1 : this.U.uE0).value; put(E_BASE[i], u, 0);
      const e = this.eyes[i]; put(E_BASE[i], e.position, .018); e.quaternion.setFromUnitVectors(_Z, _v1.copy(u).normalize()); e.rotateZ(s.tilt.x);
    }
    put(BK_BASE, this.U.uBk.value, 0);
    for (const b of [this.beakUp, this.beakLo]) { put(BK_BASE, b.position, -.012); b.quaternion.copy(this.faceQ); }
    /* まばたきと、眠るときの目 */
    if ((this.blink -= dt) < 0) this.blink = rand(1.8, 6);
    this.eye = damp(this.eye, this.blink < .11 ? .08 : (o.eye !== undefined ? o.eye : 1), 26, dt);
    for (const e of this.eyes) e.scale.y = e.userData.r * Math.max(.13, this.eye);
    this.beak = damp(this.beak, o.beak || 0, 30, dt);
    this.beakUp.rotateX(-this.beak * .3); this.beakLo.rotateX(this.beak * .6); this.beakLo.position.y -= this.beak * .012;
    /* つばさ：spread 0 でたたみ、1 でひろげる */
    this.wing = damp(this.wing, o.wing || 0, 16, dt);
    this.flap += dt * (o.flapSpeed || 0);
    for (const w of this.wings) {
      const one = o.oneWing === w.s ? 1 : 0, spread = clamp(Math.max(this.wing, one * (o.oneSpread || 0)), 0, 1);
      const beat = Math.sin(this.flap) * .95 * spread * (o.flapSpeed ? 1 : 0);
      w.o.rotation.set(-.32 * (1 - spread), lerp(-w.s * .03, -w.s * 1.42, spread), w.s * (beat + .1 * spread));
      w.i.rotation.z = w.s * spread * 1.45; w.i.scale.set(1, 1 + .5 * spread, 1 + .34 * spread); w.hug.value = 1 - spread;
      w.o.position.x = w.s * (.70 - .10 * spread);
    }
    this.tail.rotation.set(s.tail.x, s.tailY.x, 0);
    this.legs.scale.y = 1 - this.wing * .5; this.legs.position.y = this.wing * .2;
    this.sphere.c.set(this.x, this.root.position.y + (hang > .5 ? -BH : BH) * this.size, this.z); this.sphere.r = .8 * this.size;
  }
  /* 画面で小さい子は、羽毛を減らす */
  lod(px) {
    const f = clamp(px / 560, .14, 1) * Q.strands, n = Math.round(f * 20) / 20;
    const sh = Q.shells;
    if (n === this.frac && sh === this.sh) return; this.frac = n; this.sh = sh;
    for (const h of this.hairs) h.geometry.setDrawRange(0, Math.floor(h.geometry.userData.n * n) * 9);
    this.U.uWidth.value = .0036 * Math.min(2.4, 1 / Math.sqrt(Math.max(.12, n)));
    for (const s of this.shells) { s.visible = s.userData.i <= sh; s.material.uniforms.uShell.value = s.userData.i / sh; }
  }
}
