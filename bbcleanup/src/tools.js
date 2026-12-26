// 道具の3Dモデルと動き。手持ちは画面手前の専用シーン、大型機と台車は倉庫の中に置く。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng, clamp, lerp } from './util.js';

const mats = {};
function M(color, rough = 0.4, metal = 0.05, extra) {
  const k = color + '|' + rough + '|' + metal + (extra ? JSON.stringify(extra) : '');
  return mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
}
const BLUE = () => M(0x1f6fe0, 0.28, 0.1), BLUE2 = () => M(0x154fa8, 0.35, 0.1), WOOD = () => M(0xc08a4e, 0.55), STEEL = () => M(0xc8d0da, 0.26, 0.85),
  BLACK = () => M(0x23262e, 0.6, 0.2), YEL = () => M(0xf8b91a, 0.34, 0.15), ORG = () => M(0xf26b1d, 0.32, 0.1), WHITE = () => M(0xf2f4f7, 0.34),
  RED = () => M(0xd93a2c, 0.3, 0.1), GLOVE = () => M(0xf2c29b, 0.62), SLEEVE = () => M(0x2b62b8, 0.72),
  CLEAR = () => M(0xbfe0ff, 0.06, 0.1, { transparent: true, opacity: 0.26, depthWrite: false });

function mesh(p, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p.add(m); return m;
}
const rbox = (p, mat, x, y, z, w, h, d, r = 0.015, rx, ry, rz) => mesh(p, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat, x, y, z, rx, ry, rz);
const cyl = (p, mat, x, y, z, rt, rb, h, rx, ry, rz, seg = 24) => mesh(p, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, rx, ry, rz);
function bar(p, mat, a, b, r, seg = 14) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va);
  const m = cyl(p, mat, 0, 0, 0, r, r, d.length(), 0, 0, 0, seg);
  m.position.copy(va).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
}
const pileGeo = new THREE.IcosahedronGeometry(1, 2);
const pileMat = () => M(0xf7f7f4, 0.2, 0, { emissive: 0x2e2f33 });
// 容器の中の弾の山。fill(0〜1)で見える数が変わる。
function makePile(p, n, w, d, h, r, x, y, z, seed = 5) {
  const rnd = rng(seed), pts = [];
  for (let i = 0; i < n; i++) {
    const u = rnd() - 0.5, v = rnd() - 0.5, top = h * (1 - 1.6 * (u * u + v * v));
    pts.push([u * w, rnd() * Math.max(0.001, top), v * d]);
  }
  pts.sort((a, b) => a[1] - b[1]);
  const im = new THREE.InstancedMesh(pileGeo, pileMat(), n), m4 = new THREE.Matrix4();
  pts.forEach((q, i) => { m4.makeScale(r, r, r); m4.setPosition(q[0], q[1], q[2]); im.setMatrixAt(i, m4); });
  im.position.set(x, y, z); im.frustumCulled = false; p.add(im);
  im.userData.fill = f => { im.count = f <= 0 ? 0 : Math.max(Math.min(n, 4), Math.ceil(n * clamp(f, 0, 1))); };
  im.count = 0;
  return im;
}

function hand(p, x, y, z, side = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  rbox(g, GLOVE(), 0, 0, 0, 0.11, 0.05, 0.12, 0.022);
  for (let i = 0; i < 4; i++) {
    const fx = -0.039 + i * 0.026;
    mesh(g, new THREE.CapsuleGeometry(0.0125, 0.05, 4, 10), GLOVE(), fx, 0.004, -0.09, -Math.PI / 2 - 0.12);
    mesh(g, new THREE.CapsuleGeometry(0.0118, 0.028, 4, 10), GLOVE(), fx, -0.012, -0.133, -Math.PI / 2 - 0.55);
  }
  mesh(g, new THREE.CapsuleGeometry(0.016, 0.055, 4, 10), GLOVE(), -side * 0.066, -0.008, -0.035, -Math.PI / 2, 0, side * 0.55);
  cyl(g, WHITE(), 0, -0.004, 0.085, 0.05, 0.053, 0.05, Math.PI / 2);
  bar(g, SLEEVE(), [0, -0.006, 0.1], [side * 0.12, -0.16, 0.45], 0.058).userData.isArm = true;
  return g;
}
function fistOn(p, x, y, z, side = 1) {
  const g = new THREE.Group(); g.userData.isHand = true; g.position.set(x, y, z); p.add(g);
  rbox(g, GLOVE(), 0, 0, 0, 0.085, 0.08, 0.09, 0.03);
  for (let i = 0; i < 4; i++) mesh(g, new THREE.CapsuleGeometry(0.012, 0.05, 4, 8), GLOVE(), -side * 0.036, 0.028 - i * 0.02, -0.022, 0, 0, Math.PI / 2);
  bar(g, SLEEVE(), [side * 0.01, -0.02, 0.05], [side * 0.14, -0.24, 0.3], 0.052);
  return g;
}

/* ---- 手持ち（視点の座標：右+x、上+y、奥-z） ---- */
function vmHand() {
  const g = new THREE.Group();
  const h = hand(g, 0.24, -0.27, -0.62, 1); h.rotation.set(0.3, 0.22, -0.3);
  const bead = mesh(h, pileGeo, pileMat(), -0.03, 0.0, -0.168); bead.scale.setScalar(0.017);
  return {
    g, anim(s) {
      const u = s.use; const k = u < 1 ? Math.sin(u * Math.PI) : 0;
      h.position.set(0.24 - k * 0.16, -0.27 - k * 0.1, -0.62 - k * 0.22); h.rotation.x = 0.3 - k * 0.5;
      bead.visible = s.fill > 0 || (u > 0.45 && u < 1 && s.got);
    }
  };
}
function scoopBody(g) {
  rbox(g, BLUE(), 0, 0, 0, 0.34, 0.022, 0.34, 0.01);
  rbox(g, BLUE(), 0, 0.058, 0.172, 0.35, 0.13, 0.024, 0.012);
  for (const s of [-1, 1]) {
    rbox(g, BLUE(), s * 0.178, 0.047, 0.045, 0.024, 0.1, 0.25, 0.012, 0, 0, -s * 0.16);
    rbox(g, BLUE(), s * 0.178, 0.027, -0.115, 0.022, 0.052, 0.13, 0.01, -0.2, 0, -s * 0.16);
  }
  rbox(g, BLUE2(), 0, 0.012, -0.178, 0.34, 0.012, 0.05, 0.005, -0.12);
  rbox(g, BLUE2(), 0, 0.12, 0.175, 0.36, 0.022, 0.04, 0.01);
}
function vmScoop() {
  const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
  scoopBody(s);
  cyl(s, BLUE2(), 0, 0.075, 0.215, 0.036, 0.042, 0.08, Math.PI / 2);
  bar(s, WOOD(), [0, 0.076, 0.25], [0.05, -0.03, 0.56], 0.029);
  cyl(s, STEEL(), 0.004, 0.066, 0.272, 0.032, 0.032, 0.022, Math.PI / 2 - 0.3);
  fistOn(s, 0.045, -0.02, 0.5, 1);
  const pile = makePile(s, 330, 0.3, 0.3, 0.085, 0.0165, 0, 0.022, -0.01);
  return {
    g, anim(st) {
      const u = st.use, k = u < 1 ? Math.sin(u * Math.PI) : 0, dip = u < 1 ? Math.sin(Math.min(1, u * 1.6) * Math.PI) : 0;
      s.position.set(0.17 - k * 0.1, -0.31 - dip * 0.14 + (u < 1 ? Math.max(0, u - 0.55) * 0.08 : 0), -1.04 - k * 0.28);
      s.rotation.set(0.3 - dip * 0.55, 0.52 - k * 0.3, -0.04);
      pile.userData.fill(st.fill);
    }
  };
}
function vmPan() {
  const g = new THREE.Group(), pan = new THREE.Group(), br = new THREE.Group(); g.add(pan, br);
  const green = M(0x2fae7a, 0.3, 0.05);
  rbox(pan, green, 0, 0, 0, 0.46, 0.02, 0.34, 0.008);
  rbox(pan, green, 0, 0.055, 0.17, 0.47, 0.12, 0.022, 0.011);
  for (const s of [-1, 1]) rbox(pan, green, s * 0.232, 0.042, 0.01, 0.022, 0.09, 0.32, 0.01, 0, 0, -s * 0.12);
  rbox(pan, BLACK(), 0, 0.006, -0.176, 0.46, 0.012, 0.035, 0.004, -0.1);
  bar(pan, BLACK(), [0, 0.09, 0.18], [-0.05, 0.02, 0.5], 0.026);
  fistOn(pan, -0.047, 0.025, 0.47, -1);
  const pile = makePile(pan, 420, 0.42, 0.3, 0.075, 0.0155, 0, 0.02, 0, 9);
  rbox(br, ORG(), 0, 0, 0, 0.27, 0.05, 0.065, 0.02);
  for (let i = 0; i < 15; i++) for (let j = 0; j < 3; j++) bar(br, M(0xf4ecd8, 0.8), [-0.12 + i * 0.0172, -0.02, -0.02 + j * 0.02], [-0.125 + i * 0.018, -0.115, -0.03 + j * 0.026], 0.0042, 5);
  bar(br, WOOD(), [0.1, 0.02, 0], [0.3, 0.1, 0.22], 0.022);
  fistOn(br, 0.27, 0.088, 0.19, 1);
  return {
    g, anim(st) {
      const u = st.use, k = u < 1 ? Math.sin(u * Math.PI) : 0;
      pan.position.set(-0.04 - k * 0.03, -0.33 - k * 0.08, -1.14 - k * 0.2); pan.rotation.set(0.28 - k * 0.3, -0.12, 0.02);
      const sw = u < 1 ? Math.sin(Math.min(1, u * 1.25) * Math.PI * 2) : 0;
      br.position.set(0.38 - k * 0.2 - Math.max(0, sw) * 0.16, -0.14 - k * 0.17, -1.14 - k * 0.22 + sw * 0.1);
      br.rotation.set(sw * 0.35, -0.55 + sw * 0.3, -0.15);
      pile.userData.fill(st.fill);
    }
  };
}
function vmBroom() {
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
  rbox(b, RED(), 0, 0, 0, 0.92, 0.085, 0.14, 0.03);
  rbox(b, YEL(), 0, 0.046, 0, 0.84, 0.018, 0.09, 0.008);
  const bm = M(0xe8d7a6, 0.85);
  const bristle = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0045, 0.003, 0.13, 5), bm, 260);
  const r = rng(4), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 260; i++) {
    e.set((r() - 0.5) * 0.35, 0, (r() - 0.5) * 0.3); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(-0.44 + (i % 52) * 0.0172, -0.095, -0.055 + Math.floor(i / 52) * 0.0275), q, new THREE.Vector3(1, 0.85 + r() * 0.3, 1)); bristle.setMatrixAt(i, m4);
  }
  bristle.frustumCulled = false; b.add(bristle);
  cyl(b, BLACK(), 0, 0.075, 0, 0.038, 0.045, 0.07);
  const pole = new THREE.Group(); g.add(pole);
  const shaft = bar(pole, WOOD(), [0, 0, 0], [0, 1, 0], 0.021);
  const h1 = fistOn(pole, 0, 0, 0, 1), h2 = fistOn(pole, 0, 0, 0, -1);
  const a = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return {
    g, anim(st) {
      const u = st.use, sweep = u < 1 ? Math.sin(u * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5 : 0;
      const x = 0.05 + (u < 1 ? lerp(0.45, -0.5, sweep) : 0.12), z = -1.85 - (u < 1 ? Math.sin(u * Math.PI) * 0.18 : 0);
      b.position.set(x, -0.6 + (u < 1 ? -Math.sin(u * Math.PI) * 0.04 : 0), z); b.rotation.y = u < 1 ? lerp(0.35, -0.35, sweep) : 0.1;
      a.set(x, -0.51, z); c.set(0.34 + x * 0.15, -0.22, -0.55); d.copy(c).sub(a);
      const L = d.length(); d.normalize();
      shaft.scale.y = L * 1.15; shaft.position.copy(a).addScaledVector(d, L * 0.575); shaft.quaternion.setFromUnitVectors(up, d);
      h1.position.copy(a).addScaledVector(d, L * 0.93); h2.position.copy(a).addScaledVector(d, L * 0.68);
    }
  };
}
function vmHandVac() {
  const g = new THREE.Group(), v = new THREE.Group(); g.add(v);
  rbox(v, ORG(), 0, 0.02, 0.1, 0.17, 0.17, 0.26, 0.06);
  rbox(v, BLACK(), 0, 0.125, 0.12, 0.05, 0.04, 0.2, 0.018);
  cyl(v, CLEAR(), 0, 0.02, -0.13, 0.088, 0.088, 0.2, Math.PI / 2);
  cyl(v, STEEL(), 0, 0.02, -0.025, 0.092, 0.092, 0.03, Math.PI / 2);
  cyl(v, STEEL(), 0, 0.02, -0.235, 0.092, 0.092, 0.025, Math.PI / 2);
  cyl(v, ORG(), 0, 0.02, -0.29, 0.045, 0.085, 0.1, Math.PI / 2);
  rbox(v, BLACK(), 0, -0.005, -0.43, 0.2, 0.045, 0.2, 0.02);
  rbox(v, BLACK(), 0, -0.01, -0.54, 0.25, 0.028, 0.045, 0.012);
  rbox(v, M(0x35c8ff, 0.3, 0, { emissive: 0x1b90c0 }), 0, 0.11, 0.0, 0.04, 0.012, 0.05, 0.004);
  bar(v, BLACK(), [0, -0.05, 0.16], [0.02, -0.19, 0.25], 0.032);
  fistOn(v, 0.02, -0.13, 0.22, 1);
  const pile = makePile(v, 240, 0.12, 0.17, 0.12, 0.015, 0, -0.045, -0.13, 11);
  return {
    g, anim(st) {
      const j = st.active ? Math.sin(st.time * 70) * 0.004 : 0;
      v.position.set(0.3 + j, -0.25 + j * 0.6 - (st.active ? 0.03 : 0), -1.08 - (st.active ? 0.06 : 0));
      v.rotation.set(-0.02 - (st.active ? 0.08 : 0), 0.62, 0);
      pile.userData.fill(st.fill);
    }
  };
}
function vmShopVac() {
  const g = new THREE.Group(), v = new THREE.Group(), can = new THREE.Group(); g.add(v, can);
  rbox(v, BLACK(), 0, -0.02, -0.28, 0.56, 0.07, 0.16, 0.025);
  rbox(v, YEL(), 0, 0.02, -0.25, 0.44, 0.045, 0.11, 0.018);
  for (let i = 0; i < 9; i++) rbox(v, M(0x111318, 0.8), -0.23 + i * 0.0575, -0.062, -0.34, 0.035, 0.03, 0.02, 0.005);
  bar(v, STEEL(), [0, 0, -0.24], [0.08, 0.16, 0.14], 0.035);
  cyl(v, BLACK(), 0.085, 0.172, 0.165, 0.048, 0.048, 0.1, 0.9);
  fistOn(v, 0.07, 0.125, 0.07, 1);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.09, 0.19, 0.19), new THREE.Vector3(0.22, 0.22, 0.36), new THREE.Vector3(0.44, 0.03, 0.36), new THREE.Vector3(0.52, -0.17, 0.1)]);
  mesh(v, new THREE.TubeGeometry(curve, 44, 0.04, 14), M(0x31343d, 0.55, 0.2));
  for (let i = 1; i < 22; i++) { const t = i / 22, p = curve.getPoint(t), d = curve.getTangent(t); const m = mesh(v, new THREE.TorusGeometry(0.042, 0.006, 6, 18), BLACK(), p.x, p.y, p.z); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); }
  cyl(can, CLEAR(), 0, 0, 0, 0.17, 0.17, 0.3);
  cyl(can, RED(), 0, 0.19, 0, 0.18, 0.19, 0.09); cyl(can, RED(), 0, -0.175, 0, 0.18, 0.18, 0.06);
  cyl(can, STEEL(), 0, 0.15, 0, 0.176, 0.176, 0.015); cyl(can, BLACK(), 0, 0.255, 0, 0.06, 0.08, 0.05);
  const pile = makePile(can, 520, 0.23, 0.23, 0.27, 0.0165, 0, -0.14, 0, 13);
  return {
    g, anim(st) {
      const j = st.active ? Math.sin(st.time * 55) * 0.006 : 0;
      v.position.set(0.1 + j, -0.38 + j, -1.08 - (st.active ? 0.08 : 0)); v.rotation.set(-0.05, 0.1 + (st.active ? Math.sin(st.time * 3) * 0.06 : 0), 0);
      can.position.set(0.7, -0.4 + j * 0.5, -1.14); can.rotation.set(0.05, -0.4, 0.02);
      pile.userData.fill(st.fill);
    }
  };
}

/* ---- 倉庫に置く大型機（原点は操作する人の位置、前が -z） ---- */
function wheel(p, x, y, z, r, w) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  cyl(g, BLACK(), 0, 0, 0, r, r, w, 0, 0, Math.PI / 2);
  cyl(g, YEL(), 0, 0, 0, r * 0.45, r * 0.45, w * 1.08, 0, 0, Math.PI / 2, 12);
  rbox(g, STEEL(), 0, 0, 0, w * 1.12, r * 1.2, r * 0.16, 0.004);
  return g;
}
function drumBrush(p, x, y, z, len, r, color) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  cyl(g, M(color, 0.75), 0, 0, 0, r * 0.62, r * 0.62, len, 0, 0, Math.PI / 2);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; rbox(g, M(i % 2 ? color : 0xf4f0e2, 0.8), 0, Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, len * 0.98, r * 0.45, r * 0.1, 0.004, a); }
  return g;
}
function discBrush(p, x, z, r, color) {
  const g = new THREE.Group(); g.position.set(x, 0.07, z); p.add(g);
  cyl(g, BLACK(), 0, 0.02, 0, r * 0.66, r * 0.72, 0.06);
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; bar(g, M(i % 4 < 2 ? color : 0xf4f0e2, 0.8), [Math.cos(a) * r * 0.55, 0, Math.sin(a) * r * 0.55], [Math.cos(a) * r, -0.05, Math.sin(a) * r], 0.012, 5); }
  return g;
}
function sweeperMachine() {
  const g = new THREE.Group();
  const deck = M(0x1f6fe0, 0.5, 0.1), lamp = M(0xfff6d8, 0.3, 0, { emissive: 0xfff0c0 });
  rbox(g, YEL(), 0, 0.27, -1.12, 1.5, 0.2, 0.86, 0.08);
  rbox(g, BLACK(), 0, 0.15, -1.12, 1.54, 0.09, 0.9, 0.035);
  rbox(g, deck, 0, 0.39, -0.92, 0.62, 0.06, 0.34, 0.025);
  const piles = [];
  for (const s of [-1, 1]) {
    rbox(g, YEL(), s * 0.6, 0.42, -1.18, 0.44, 0.1, 0.7, 0.04);
    rbox(g, CLEAR(), s * 0.6, 0.59, -1.18, 0.4, 0.24, 0.64, 0.04);
    piles.push(makePile(g, 320, 0.34, 0.56, 0.22, 0.026, s * 0.6, 0.495, -1.18, 17 + s));
    bar(g, BLACK(), [s * 0.34, 0.4, -0.78], [s * 0.3, 1.0, -0.4], 0.028); wheel(g, s * 0.8, 0.2, -0.86, 0.2, 0.12);
    bar(g, STEEL(), [s * 0.62, 0.3, -1.5], [s * 0.9, 0.26, -2.0], 0.035);
    rbox(g, lamp, s * 0.6, 0.34, -1.56, 0.18, 0.07, 0.02, 0.008);
  }
  bar(g, BLACK(), [-0.34, 1.0, -0.4], [0.34, 1.0, -0.4], 0.028);
  fistOn(g, -0.24, 1.0, -0.39, -1); fistOn(g, 0.24, 1.0, -0.39, 1);
  const d = drumBrush(g, 0, 0.14, -2.02, 1.8, 0.14, 0x2f7ee0);
  for (const s of [-1, 1]) rbox(g, YEL(), s * 0.94, 0.2, -2.02, 0.1, 0.24, 0.36, 0.035);
  const l = discBrush(g, -1.14, -2.08, 0.27, 0xf26b1d), rr = discBrush(g, 1.14, -2.08, 0.27, 0xf26b1d);
  return {
    g, front: { z: 1.55, r: 0.55 }, eye: 1.78, anim(st) {
      if (st.active) { d.rotation.x -= st.dt * 22; l.rotation.y -= st.dt * 14; rr.rotation.y += st.dt * 14; }
      else if (st.moving) { d.rotation.x -= st.dt * 4; }
      g.position.y = st.active ? Math.sin(st.time * 60) * 0.004 : 0;
      piles.forEach(p => p.userData.fill(st.fill));
    }
  };
}
function megaMachine() {
  const g = new THREE.Group();
  const deck = M(0x1f6fe0, 0.5, 0.1), lamp = M(0xfff6d8, 0.3, 0, { emissive: 0xfff0c0 });
  rbox(g, YEL(), 0, 0.46, -1.7, 3.0, 0.36, 1.1, 0.14);
  rbox(g, BLACK(), 0, 0.24, -1.7, 3.1, 0.14, 1.15, 0.05);
  rbox(g, deck, 0, 0.67, -1.45, 1.1, 0.08, 0.5, 0.03);
  const piles = [];
  for (const s of [-1, 1]) {
    rbox(g, YEL(), s * 1.12, 0.7, -1.72, 0.86, 0.14, 0.98, 0.06);
    rbox(g, CLEAR(), s * 1.12, 0.98, -1.72, 0.8, 0.44, 0.9, 0.07);
    piles.push(makePile(g, 900, 0.72, 0.8, 0.42, 0.033, s * 1.12, 0.79, -1.72, 19 + s));
    wheel(g, s * 1.65, 0.34, -1.25, 0.34, 0.24); wheel(g, s * 1.65, 0.34, -2.15, 0.34, 0.24);
    rbox(g, YEL(), s * 2.18, 0.3, -2.92, 0.16, 0.38, 0.8, 0.05);
    for (let i = 0; i < 3; i++) rbox(g, i % 2 ? BLACK() : YEL(), s * 2.18, 0.52, -3.18 + i * 0.26, 0.17, 0.06, 0.26, 0.01);
    bar(g, STEEL(), [s * 1.45, 0.5, -2.1], [s * 2.14, 0.44, -2.75], 0.065);
    rbox(g, lamp, s * 1.1, 0.5, -2.27, 0.34, 0.1, 0.03, 0.01);
    bar(g, STEEL(), [s * 1.55, 0.7, -1.25], [s * 1.55, 1.55, -1.25], 0.035);
  }
  bar(g, STEEL(), [-2.14, 0.44, -2.75], [2.14, 0.44, -2.75], 0.05);
  const d1 = drumBrush(g, 0, 0.22, -3.04, 4.2, 0.22, 0x2f7ee0), d2 = drumBrush(g, 0, 0.17, -2.55, 3.4, 0.17, 0xf26b1d);
  const l = discBrush(g, -2.4, -3.3, 0.42, 0xf26b1d), r = discBrush(g, 2.4, -3.3, 0.42, 0xf26b1d);
  // 運転台
  rbox(g, BLACK(), 0, 1.25, -1.2, 0.95, 0.24, 0.14, 0.05);
  bar(g, STEEL(), [0, 0.6, -1.25], [0, 1.25, -1.2], 0.05);
  rbox(g, M(0x1b2836, 0.2, 0.4, { emissive: 0x0d3a55 }), 0, 1.42, -1.17, 0.36, 0.15, 0.03, 0.008, -0.55);
  const sw = mesh(g, new THREE.TorusGeometry(0.19, 0.027, 10, 36), BLACK(), 0, 1.68, -0.9, -0.95);
  bar(g, STEEL(), [0, 1.3, -1.12], [0, 1.68, -0.9], 0.03);
  rbox(g, BLACK(), 0, 1.68, -0.9, 0.36, 0.03, 0.05, 0.01, -0.95);
  fistOn(g, -0.185, 1.69, -0.9, -1); fistOn(g, 0.185, 1.69, -0.9, 1);
  const beacons = [-1, 1].map(s => mesh(g, new THREE.CylinderGeometry(0.08, 0.09, 0.14, 16), new THREE.MeshStandardMaterial({ color: 0xff8a00, emissive: 0xff6a00, emissiveIntensity: 1 }), s * 1.55, 1.63, -1.25));
  return {
    g, front: { z: 2.7, r: 0.9 }, eye: 2.65, anim(st) {
      if (st.active) { d1.rotation.x -= st.dt * 18; d2.rotation.x += st.dt * 18; l.rotation.y -= st.dt * 11; r.rotation.y += st.dt * 11; }
      else if (st.moving) { d1.rotation.x -= st.dt * 3; }
      beacons.forEach((b, i) => { b.material.emissiveIntensity = st.active ? 0.6 + Math.max(0, Math.sin(st.time * 9 + i * 3)) * 2.4 : 0.5; });
      sw.rotation.z = st.turn * 2.5;
      g.position.y = st.active ? Math.sin(st.time * 45) * 0.006 : 0;
      piles.forEach(p => p.userData.fill(st.fill));
    }
  };
}

export function makeCart(level) {
  const g = new THREE.Group();
  if (!level) return { g, anim() {} };
  const [w, h, d] = [[0.55, 0.3, 0.7], [0.75, 0.45, 0.95], [1.0, 0.65, 1.25]][level - 1];
  const col = [BLUE, ORG, YEL][level - 1]();
  rbox(g, col, 0, 0.2, 0, w, 0.05, d, 0.02);
  for (const s of [-1, 1]) { rbox(g, col, s * w / 2, 0.2 + h / 2, 0, 0.04, h, d, 0.015); rbox(g, col, 0, 0.2 + h / 2, s * d / 2, w, h, 0.04, 0.015); }
  const wh = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) wh.push(wheel(g, sx * w * 0.45, 0.1, sz * d * 0.38, 0.1, 0.06));
  bar(g, STEEL(), [-w * 0.4, 0.2 + h, d / 2], [-w * 0.4, 0.95, d / 2 + 0.2], 0.018); bar(g, STEEL(), [w * 0.4, 0.2 + h, d / 2], [w * 0.4, 0.95, d / 2 + 0.2], 0.018);
  bar(g, BLACK(), [-w * 0.4, 0.95, d / 2 + 0.2], [w * 0.4, 0.95, d / 2 + 0.2], 0.024);
  const pile = makePile(g, 260 * level, w - 0.1, d - 0.1, h * 0.95, 0.025, 0, 0.24, 0, 23);
  return { g, anim(fill, moved) { pile.userData.fill(fill); wh.forEach(x => { x.rotation.x -= moved / 0.1; }); } };
}

export function buildTools() {
  const view = [vmHand(), vmScoop(), vmPan(), vmBroom(), vmHandVac(), vmShopVac()];
  const world = { 6: sweeperMachine(), 7: megaMachine() };
  view.forEach(v => { v.g.visible = false; v.g.traverse(o => { o.frustumCulled = false; }); });
  Object.values(world).forEach(w => { w.g.visible = false; w.g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); });
  return { view, world };
}

// 道具の3Dモデルそのものを撮って、道具欄のアイコンにする
export function makeIcons(renderer, tools, env) {
  const size = 256, out = 128;
  const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
  const scene = new THREE.Scene(); scene.environment = env;
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(1, 2, 1.5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8278, 1.4), sun);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.01, 60);
  const px = new Uint8Array(size * size * 4), big = document.createElement('canvas'), small = document.createElement('canvas');
  big.width = big.height = size; small.width = small.height = out;
  const bg = big.getContext('2d'), sg = small.getContext('2d');
  const old = renderer.getClearColor(new THREE.Color()), oldA = renderer.getClearAlpha();
  const urls = [];
  for (let i = 0; i < 8; i++) {
    const t = i < 6 ? tools.view[i] : tools.world[i];
    const g = t.g, parent = g.parent, vis = g.visible;
    t.anim({ dt: 0, time: 0, use: 1, fill: 0.8, active: false, got: false, moving: false, turn: 0 });
    g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.visible = true; scene.add(g);
    const hidden = [];
    g.traverse(o => { if ((o.userData.isArm || (i > 0 && o.userData.isHand)) && o.visible) { o.visible = false; hidden.push(o); } });
    g.updateMatrixWorld(true);
    const box = new THREE.Box3(), b = new THREE.Box3();
    (function walk(o) {
      if (!o.visible) return;
      if (o.isMesh && !o.isInstancedMesh) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); }
      o.children.forEach(walk);
    })(g);
    const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    const dir = i === 0 ? new THREE.Vector3(0.1, 1, 0.5) : i >= 6 ? new THREE.Vector3(1, 0.75, -0.8) : i === 3 ? new THREE.Vector3(0.5, 0.5, 1) : new THREE.Vector3(-0.85, 0.8, 0.6);
    cam.position.copy(c).addScaledVector(dir.normalize(), r / Math.sin(12 * Math.PI / 180) * (i === 3 ? 0.68 : i === 0 ? 0.95 : 0.88)); cam.lookAt(c);
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
    const img = bg.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const s = ((size - 1 - y) * size + x) * 4, d = (y * size + x) * 4, a = px[s + 3] / 255;
      for (let k = 0; k < 3; k++) { let v = a ? Math.min(1, px[s + k] / 255 / a) : 0; v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; img.data[d + k] = v * 255; }
      img.data[d + 3] = px[s + 3];
    }
    bg.putImageData(img, 0, 0); sg.clearRect(0, 0, out, out); sg.drawImage(big, 0, 0, out, out);
    urls.push(small.toDataURL());
    hidden.forEach(o => { o.visible = true; });
    g.visible = vis; if (parent) parent.add(g);
  }
  renderer.setRenderTarget(null); renderer.setClearColor(old, oldA); rt.dispose();
  return urls;
}
