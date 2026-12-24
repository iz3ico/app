/* ================= 1 羽ぶんの体。姿勢は brain が決める目標値に、ばねで追いつく ================= */
let GEO = null;
function geos() {
  if (GEO) return GEO;
  const body = bodyGeometry(), wing = [wingGeometry(-1), wingGeometry(1)], tail = tailGeometry();
  GEO = { body, wing, tail, hBody: hairGeometry(body, LITE ? 6000 : 11000, 0), hWing: wing.map(w => hairGeometry(w, LITE ? 500 : 1000, 1)), hTail: hairGeometry(tail, LITE ? 300 : 600, 2) };
  return GEO;
}
function shareGeo(g) { const c = new THREE.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setIndex(g.index); c.userData.n = g.userData.n; return c; }
const MAT = { eye: null, beak: null, leg: null };
const EYE_AT = s => new THREE.Vector3(s * .212, .10, 0);
const onBody = v => { const k = 1 / Math.hypot(v.x / BR[0], v.y / BR[1]); v.z = BR[2] * Math.sqrt(Math.max(0, 1 - 1 / (k * k))); return v; };
const E_BASE = [onBody(EYE_AT(-1)), onBody(EYE_AT(1))], BK_BASE = onBody(new THREE.Vector3(0, .02, 0));
function stick(a, b, r0, r1, mat) {
  const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 6, 1);
  const m = new THREE.Mesh(g, mat); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
}
class Bird {
  constructor(def) {
    this.def = def; this.name = def.name; this.size = def.size;
    const G = geos();
    MAT.eye ||= softMaterial([14, 11, 13], .09); MAT.beak ||= softMaterial([38, 33, 36], .22); MAT.leg ||= softMaterial([66, 52, 52], .1);
    this.x = 0; this.y = 0; this.z = 0; this.yaw = 0;
    this.where = 'ground'; this.branch = 0; this.bx = 0;
    this.st = { name: 'idle', t: 0, dur: 2 }; this.m = {};
    const sp = (v, f, z) => new Spring(v, f, z);
    this.sp = { hy: sp(0, 3.2, .75), hp: sp(0, 3, .8), tilt: sp(0, 3.4, .6), pitch: sp(0, 2.6, .7), roll: sp(0, 2.6, .7), puff: sp(0, 1.4, .8), squash: sp(0, 3.4, .35), tail: sp(.46, 3, .4), tailY: sp(0, 2.4, .5), crouch: sp(0, 2.2, .8), hang: sp(0, 1.8, .75) };
    this.wing = 0; this.flap = 0; this.eye = 1; this.eyeT = 1; this.blink = rand(1, 5); this.beak = 0; this.tired = rand(.6);
    this.U = { uJuv: { value: def.juv || 0 }, uTone: { value: new THREE.Vector3() }, uFur: { value: .05 }, uE0: { value: new THREE.Vector3() }, uE1: { value: new THREE.Vector3() }, uBk: { value: new THREE.Vector3() },
      uWidth: { value: .0052 }, uLen: { value: 1 }, uSize: { value: def.size }, uWind: { value: new THREE.Vector3() } };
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
      const e = new THREE.Mesh(unit(20, 14), MAT.eye), n = E_BASE[i].clone().normalize();
      e.position.copy(E_BASE[i]).addScaledVector(n, -.012); e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      e.userData.r = .058 * (def.eye || 1); e.scale.set(e.userData.r, e.userData.r, e.userData.r * .7); this.face.add(e); return e;
    });
    const cone = (len, r, dy) => {
      const g = new THREE.ConeGeometry(r, len, 14); g.rotateX(Math.PI / 2); g.translate(0, 0, len / 2); g.scale(1, .72, 1);
      const piv = new THREE.Group(); piv.position.set(0, BK_BASE.y + dy, BK_BASE.z - .02); piv.add(new THREE.Mesh(g, MAT.beak)); this.face.add(piv); return piv;
    };
    this.beakUp = cone(.135, .052, .012); this.beakLo = cone(.095, .036, -.022);
    this.wings = [-1, 1].map((s, n) => {
      const o = new THREE.Group(), i = new THREE.Group(); o.position.set(s * .70, -.07, .17); o.rotation.order = 'YZX'; o.add(i); this.body.add(o);
      const hug = { value: 1 }; add(i, G.wing[n], G.hWing[n], 1, hug); return { s, o, i, hug };
    });
    this.tail = new THREE.Group(); this.tail.position.set(0, -.05, -.56); this.tail.rotation.order = 'YXZ'; this.body.add(this.tail); add(this.tail, G.tail, G.hTail, 2);
    this.legs = new THREE.Group(); this.root.add(this.legs);
    for (const s of [-1, 1]) {
      const foot = new THREE.Vector3(s * .19, .028, .08), hip = new THREE.Vector3(s * .17, .26, .02);
      this.legs.add(stick(foot, hip, .026, .03, MAT.leg));
      for (const [dx, dz] of [[s * .02, .17], [s * .12, .12], [s * -.08, .13], [0, -.11]]) this.legs.add(stick(foot, new THREE.Vector3(foot.x + dx, .014, foot.z + dz), .02, .009, MAT.leg));
    }
    this.sphere = { c: new THREE.Vector3(), r: .8 * def.size };
    this.frac = -1;
  }
  /* o：この一瞬の姿勢の目標 */
  animate(dt, o) {
    const s = this.sp;
    s.hy.t = o.hy || 0; s.hp.t = o.hp || 0; s.tilt.t = o.tilt || 0; s.pitch.t = o.pitch || 0; s.roll.t = o.roll || 0;
    s.puff.t = o.puff || 0; s.crouch.t = o.crouch || 0; s.hang.t = o.hang || 0;
    s.tail.t = o.tail !== undefined ? o.tail : this.where === 'branch' ? .08 : .3; s.tailY.t = o.tailY || 0;
    for (const k in s) s[k].step(dt);
    const breath = Math.sin((this.m.clock = (this.m.clock || rand(9)) + dt) * (this.st.name === 'sleep' ? 2.1 : 4.2)) * (this.st.name === 'sleep' ? .018 : .007);
    const puff = s.puff.x, sq = s.squash.x + breath, hang = clamp(s.hang.x, 0, 1);
    this.root.position.set(this.x, this.y - hang * (this.branchThick || 0), this.z);
    this.root.rotation.set(0, this.yaw, hang * Math.PI);
    this.body.position.y = BH - clamp(s.crouch.x, 0, 1) * .11 + (o.bob || 0) + sq * -.2;
    this.body.rotation.set(s.pitch.x, 0, s.roll.x + (o.wig || 0));
    this.body.scale.set(1 + puff * .085 + sq * .5, 1 + puff * .05 - sq, 1 + puff * .085 + sq * .5);
    this.U.uFur.value = .05 * (1 + puff * .85); this.U.uLen.value = 1 + puff * .45;
    this.face.rotation.set(s.hp.x - s.pitch.x * .35, s.hy.x, s.tilt.x, 'YXZ');
    for (let i = 0; i < 2; i++) (i ? this.U.uE1 : this.U.uE0).value.copy(E_BASE[i]).applyEuler(this.face.rotation);
    this.U.uBk.value.copy(BK_BASE).applyEuler(this.face.rotation);
    /* まばたきと、眠るときの目 */
    if ((this.blink -= dt) < 0) this.blink = rand(1.8, 6);
    this.eye = damp(this.eye, this.blink < .11 ? .08 : (o.eye !== undefined ? o.eye : 1), 26, dt);
    for (const e of this.eyes) e.scale.y = e.userData.r * Math.max(.13, this.eye);
    this.beak = damp(this.beak, o.beak || 0, 30, dt);
    this.beakUp.rotation.x = -this.beak * .22; this.beakLo.rotation.x = this.beak * .55;
    /* つばさ：spread 0 でたたみ、1 でひろげる */
    this.wing = damp(this.wing, o.wing || 0, 16, dt);
    this.flap += dt * (o.flapSpeed || 0);
    for (const w of this.wings) {
      const one = o.oneWing === w.s ? 1 : 0, spread = clamp(Math.max(this.wing, one * (o.oneSpread || 0)), 0, 1);
      const beat = Math.sin(this.flap) * .95 * spread * (o.flapSpeed ? 1 : 0);
      w.o.rotation.set(-.24 * (1 - spread), lerp(w.s * .02, -w.s * 1.42, spread), w.s * (beat + .1 * spread));
      w.i.rotation.z = w.s * spread * 1.45; w.i.scale.set(1, 1 + .45 * spread, 1 + .12 * spread); w.hug.value = 1 - spread;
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
    this.U.uWidth.value = .0052 * Math.min(2.2, 1 / Math.sqrt(Math.max(.12, n)));
    for (const s of this.shells) { s.visible = s.userData.i <= sh; s.material.uniforms.uShell.value = s.userData.i / sh; }
  }
}
