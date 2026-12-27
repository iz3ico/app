// 競技用装備の3Dモデル(すべて架空の意匠)。+z が前、+y が上。長物の握り位置はこれまでのマーカーと同じ。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ITEMS, DEFAULT_LOOKS } from './catalog.js';
import { makeMaterials, accentOf } from './materials.js';
import { markerGeos } from '../chars/marker.js';

const HALF = Math.PI / 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- 形を作る道具 ----
class Sheet {
  constructor(low) { this.low = low; this.g = {}; this.cur = ''; }
  add(mat, geo) { const k = this.cur + mat; (this.g[k] ||= []).push(geo.index ? geo.toNonIndexed() : geo); return geo; }
  // 角を丸めた箱
  box(mat, w, h, d, x, y, z, { r = 0.004, rx = 0, ry = 0, rz = 0 } = {}) {
    const rr = Math.min(r, w / 2.05, h / 2.05, d / 2.05);
    const g = rr > 0.0012 ? new RoundedBoxGeometry(w, h, d, this.low ? 1 : 3, rr) : new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return this.add(mat, g);
  }
  cyl(mat, r0, r1, len, x, y, z, { axis = 'z', seg = 24, open = false, rx = 0 } = {}) {
    const g = new THREE.CylinderGeometry(r1, r0, len, this.low ? Math.max(8, seg >> 1) : seg, 1, open);
    if (axis === 'z') g.rotateX(HALF); else if (axis === 'x') g.rotateZ(-HALF);
    if (rx) g.rotateX(rx); g.translate(x, y, z); return this.add(mat, g);
  }
  ring(mat, R, t, x, y, z, { axis = 'z', arc = Math.PI * 2, rz = 0 } = {}) {
    const g = new THREE.TorusGeometry(R, t, this.low ? 6 : 10, this.low ? 16 : 32, arc);
    if (rz) g.rotateZ(rz); if (axis === 'x') g.rotateY(HALF); else if (axis === 'y') g.rotateX(HALF); g.translate(x, y, z); return this.add(mat, g);
  }
  ball(mat, r, x, y, z, s = [1, 1, 1]) { const g = new THREE.SphereGeometry(r, this.low ? 10 : 24, this.low ? 8 : 16); g.scale(...s); g.translate(x, y, z); return this.add(mat, g); }
  // 横から見た輪郭 [z, y] を左右(x)に押し出す
  side(mat, pts, width, { bevel = 0.004, holes = [], x = 0 } = {}) {
    const path = (list, P) => { P.moveTo(list[0][0], list[0][1]); for (let i = 1; i < list.length; i++) { const p = list[i]; if (p.length === 4) P.quadraticCurveTo(p[0], p[1], p[2], p[3]); else P.lineTo(p[0], p[1]); } P.closePath(); return P; };
    const shape = path(pts, new THREE.Shape()); for (const h of holes) shape.holes.push(path(h, new THREE.Path()));
    const b = Math.min(bevel, width * 0.3);
    const g = new THREE.ExtrudeGeometry(shape, { depth: width - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: this.low ? 1 : 3, curveSegments: this.low ? 4 : 10 });
    g.translate(0, 0, -(width - b * 2) / 2); g.rotateY(-HALF); g.translate(x, 0, 0); return this.add(mat, g);
  }
  // 回転体 [半径, z]
  lathe(mat, pts, x, y, z, seg = 28) { const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), this.low ? 12 : seg); g.rotateX(HALF); g.translate(x, y, z); return this.add(mat, g); }
  screw(x, y, z, r = 0.0042) { if (this.low) return; const s = Math.sign(x) || 1; this.cyl('metal', r, r, 0.003, x, y, z, { axis: 'x', seg: 12 }); this.box('hole', 0.0008, r * 1.35, r * 0.32, x + s * 0.0016, y, z, { r: 0, rx: (y * 977 + z * 131) % 3 }); }
  // 上面のギザギザの台
  rail(y, z0, z1, w = 0.022) { this.box('dark', w * 0.72, 0.006, z1 - z0, 0, y, (z0 + z1) / 2, { r: 0 }); const n = Math.floor((z1 - z0) / 0.014); for (let i = 0; i < n; i++) this.box('dark', w, 0.0055, 0.0075, 0, y + 0.005, z0 + 0.007 + i * 0.014, { r: 0.0012 }); }
  // 左右の面に並ぶ細長い穴
  slots(x, y, z0, n, step, len, h) { for (let i = 0; i < n; i++) for (const s of [-1, 1]) this.box('hole', 0.0016, h, len, s * x, y, z0 + i * step, { r: 0.0007 }); }
  muzzle(y, z, R, len) { this.cyl('dark', R, R, len, 0, y, z - len / 2); this.ring('metal', R * 0.82, R * 0.2, 0, y, z); this.cyl('hole', R * 0.55, R * 0.55, 0.004, 0, y, z + 0.0012); }
}

// 共通の握りと引き金まわり(握りの中心が原点の少し下)
function grip(S, { z = -0.02, angle = 0.26, w = 0.036, h = 0.112, mat = 'polymer', base = 'accent' } = {}) {
  S.side(mat, [[z - 0.012, -0.028], [z + 0.03, -0.028], [z + 0.012 - angle * 0.1, -0.028 - h], [z - 0.035 - angle * 0.12, -0.028 - h], [z - 0.03, -0.07, z - 0.014, -0.036]], w, { bevel: 0.009 });
  for (const s of [-1, 1]) S.box('rubber', 0.003, h * 0.7, 0.028, s * (w / 2), -0.028 - h * 0.52, z - 0.012 - angle * 0.05, { r: 0.0012, rx: angle });
  if (base) S.box(base, w + 0.004, 0.009, 0.05, 0, -0.03 - h, z - 0.016 - angle * 0.11, { r: 0.003 });
}
function guard(S, z = 0.022, y = -0.046, r = 0.027) {
  S.ring('dark', r, 0.0035, 0, y + 0.012, z, { axis: 'x', arc: Math.PI, rz: Math.PI });
  S.side('metal', [[z - 0.004, y + 0.016], [z + 0.004, y + 0.016], [z + 0.001, y - 0.004, z + 0.008, y - 0.012], [z - 0.001, y - 0.012], [z - 0.008, y, z - 0.004, y + 0.016]], 0.008, { bevel: 0.0022 });
}

// ---- 各装備 ----
const BUILD = {
  pistol(S) {
    S.cur = 'mv:';
    S.side('body', [[-0.07, 0.004], [-0.07, 0.044], [-0.052, 0.054], [0.112, 0.054], [0.152, 0.036], [0.152, 0.004]], 0.038, { bevel: 0.006 });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) S.box('hole', 0.0016, 0.026, 0.008, s * 0.0192, 0.032, 0.07 + i * 0.019, { r: 0.0007, rx: 0.5 });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) S.box('dark', 0.0025, 0.03, 0.004, s * 0.0196, 0.03, -0.06 + i * 0.0085, { r: 0.001 });
    S.box('dark', 0.012, 0.01, 0.15, 0, 0.056, 0.03, { r: 0.002 });
    for (const x of [-0.009, 0.009]) S.box('metal', 0.006, 0.013, 0.01, x, 0.066, -0.056, { r: 0.0015 });
    S.side('accent', [[0.12, 0.058], [0.142, 0.058], [0.128, 0.072]], 0.005, { bevel: 0.0012 });
    S.cur = '';
    S.side('polymer', [[-0.066, -0.03], [-0.07, 0.006], [0.15, 0.006], [0.15, -0.016], [0.132, -0.032]], 0.032, { bevel: 0.004 });
    S.rail(-0.037, 0.064, 0.13, 0.02);
    for (const s of [-1, 1]) { S.box('dark', 0.002, 0.02, 0.062, s * 0.0172, -0.01, 0.018, { r: 0.0009 }); S.box('glow', 0.0026, 0.01, 0.048, s * 0.0174, -0.01, 0.018, { r: 0.001 }); S.screw(s * 0.0172, -0.014, -0.045); S.screw(s * 0.0172, -0.012, 0.11); }
    S.muzzle(0.028, 0.166, 0.0135, 0.02);
    S.cyl('metal', 0.008, 0.008, 0.03, 0, -0.008, 0.148);
    S.side('dark', [[-0.068, 0.0], [-0.09, 0.012], [-0.088, 0.022], [-0.068, 0.018]], 0.014, { bevel: 0.003 });
    grip(S, {}); guard(S);
    for (const s of [-1, 1]) S.box('line', 0.0014, 0.0035, 0.17, s * 0.0198, 0.0085, 0.038, { r: 0 });
  },
  rifle(S) {
    // 本体
    S.side('body', [[-0.09, -0.028], [-0.09, 0.036], [-0.066, 0.05], [0.13, 0.05], [0.142, 0.038], [0.142, -0.02], [0.11, -0.03], [0.095, -0.046], [0.04, -0.046], [0.022, -0.028]], 0.046, { bevel: 0.006 });
    // ハンドガード(八角)
    S.side('body', [[0.142, -0.016], [0.142, 0.04], [0.16, 0.05], [0.34, 0.05], [0.356, 0.036], [0.356, -0.012], [0.33, -0.03], [0.16, -0.03]], 0.044, { bevel: 0.011 });
    S.slots(0.0222, 0.022, 0.176, 6, 0.029, 0.019, 0.009);
    S.slots(0.0222, -0.008, 0.19, 5, 0.029, 0.019, 0.008);
    S.rail(0.053, -0.066, 0.34);
    // 筒と先端
    S.cyl('dark', 0.011, 0.011, 0.11, 0, 0.012, 0.4);
    S.cyl('metal', 0.0165, 0.0165, 0.012, 0, 0.012, 0.362);
    S.muzzle(0.012, 0.505, 0.017, 0.06);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) S.box('hole', 0.002, 0.014, 0.007, s * 0.0166, 0.012, 0.456 + i * 0.013, { r: 0.0008 });
    // 前後の照星
    for (const [z, y] of [[0.318, 0.072], [-0.04, 0.072]]) { S.box('dark', 0.022, 0.012, 0.024, 0, 0.064, z); for (const x of [-0.0085, 0.0085]) S.box('dark', 0.004, 0.028, 0.012, x, y + 0.008, z, { r: 0.0015 }); S.cyl('metal', 0.0018, 0.0018, 0.018, 0, y + 0.006, z, { axis: 'y', seg: 8 }); }
    // 湾曲セル
    S.side('polymer', [[0.042, -0.04], [0.094, -0.04], [0.106, -0.11, 0.136, -0.17], [0.084, -0.186], [0.052, -0.12, 0.042, -0.04]], 0.03, { bevel: 0.005 });
    for (const s of [-1, 1]) { S.side('glow', [[0.066, -0.07], [0.078, -0.07], [0.086, -0.115, 0.104, -0.152], [0.093, -0.156], [0.072, -0.11, 0.066, -0.07]], 0.0022, { bevel: 0, x: s * 0.0154 }); for (let i = 0; i < 3; i++) S.box('dark', 0.0016, 0.004, 0.032, s * 0.0152, -0.082 - i * 0.03, 0.064 + i * 0.013, { r: 0, rx: 0.4 + i * 0.12 }); }
    S.box('accent', 0.036, 0.012, 0.058, 0, -0.179, 0.11, { rx: 0.42 });
    grip(S, { z: -0.03, angle: 0.34, h: 0.108 }); guard(S, 0.012);
    // 骨組みの肩当て
    S.side('body', [[-0.09, 0.034], [-0.27, 0.034], [-0.292, 0.018], [-0.296, -0.098], [-0.262, -0.098], [-0.19, -0.05], [-0.09, -0.028]], 0.03,
      { bevel: 0.006, holes: [[[-0.12, 0.012], [-0.26, 0.012], [-0.262, -0.062], [-0.2, -0.028]]] });
    S.box('polymer', 0.036, 0.022, 0.12, 0, 0.038, -0.2, { r: 0.009 });
    S.box('rubber', 0.04, 0.15, 0.024, 0, -0.033, -0.3, { r: 0.01 });
    for (let i = 0; i < 6; i++) S.box('rubber', 0.042, 0.005, 0.006, 0, 0.026 - i * 0.022, -0.313, { r: 0.002 });
    // 細部
    for (const s of [-1, 1]) { S.screw(s * 0.0236, 0.026, -0.06); S.screw(s * 0.0236, -0.012, 0.12); S.screw(s * 0.0226, 0.03, 0.335); S.box('team', 0.0018, 0.012, 0.075, s * 0.0234, 0.022, 0.028, { r: 0.0008 }); S.box('dark', 0.002, 0.022, 0.05, s * 0.0232, -0.004, 0.07, { r: 0.0009 }); }
    S.cur = 'mv:'; S.cyl('metal', 0.008, 0.008, 0.02, -0.03, 0.022, 0.02, { axis: 'x', seg: 16 }); S.ball('dark', 0.009, -0.042, 0.022, 0.02); S.cur = '';
    for (const s of [-1, 1]) S.box('line', 0.0014, 0.004, 0.42, s * 0.0236, 0.04, 0.13, { r: 0 });
  },
  smg(S) {
    S.side('body', [[-0.11, -0.03], [-0.11, 0.02], [-0.096, 0.052, -0.05, 0.054], [0.17, 0.054], [0.215, 0.05, 0.222, 0.012], [0.222, -0.012], [0.2, -0.04], [0.055, -0.044], [0.03, -0.03]], 0.062, { bevel: 0.022 });
    // 蜂の帯
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) S.box('accent', 0.0022, 0.066, 0.012, s * 0.031, 0.006, 0.12 + i * 0.026, { r: 0.0009, rx: 0.5 });
    // 持ち手と輪の照準
    S.side('dark', [[-0.072, 0.052], [-0.052, 0.098], [0.108, 0.098], [0.14, 0.052], [0.114, 0.052], [0.096, 0.078], [-0.038, 0.078], [-0.048, 0.052]], 0.016, { bevel: 0.004 });
    S.ring('metal', 0.014, 0.0028, 0, 0.115, 0.095); S.box('dark', 0.006, 0.008, 0.008, 0, 0.101, 0.095, { r: 0.001 });
    S.cyl('glow', 0.0022, 0.0022, 0.004, 0, 0.115, 0.095, { seg: 10 });
    S.box('metal', 0.014, 0.012, 0.012, 0, 0.104, -0.035, { r: 0.002 });
    // 円盤セル(下に吊る)
    S.cur = 'mv:';
    const cy = -0.102, cz = 0.118;
    S.cyl('polymer', 0.062, 0.062, 0.05, 0, cy, cz, { axis: 'x', seg: 40 });
    for (const s of [-1, 1]) { S.ring('metal', 0.058, 0.0045, s * 0.0262, cy, cz, { axis: 'x' }); S.ring('glow', 0.038, 0.0028, s * 0.027, cy, cz, { axis: 'x' }); S.cyl('accent', 0.015, 0.015, 0.008, s * 0.029, cy, cz, { axis: 'x' }); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; S.cyl('hole', 0.0075, 0.0075, 0.003, s * 0.0252, cy + Math.sin(a) * 0.027, cz + Math.cos(a) * 0.027, { axis: 'x', seg: 12 }); } }
    S.cur = '';
    S.box('dark', 0.034, 0.02, 0.04, 0, -0.045, cz);
    // 短い筒と丸い覆い
    S.lathe('dark', [[0.013, 0], [0.024, 0.004], [0.024, 0.05], [0.018, 0.06], [0.012, 0.062]], 0, 0.01, 0.22);
    for (let i = 0; i < 4; i++) S.ring('metal', 0.0242, 0.0022, 0, 0.01, 0.232 + i * 0.011);
    S.muzzle(0.01, 0.3, 0.012, 0.022);
    // ワイヤーの肩当て
    for (const s of [-1, 1]) { S.cyl('metal', 0.0048, 0.0048, 0.17, s * 0.022, 0.022, -0.19, { seg: 10 }); S.cyl('metal', 0.0048, 0.0048, 0.182, s * 0.022, -0.028, -0.188, { seg: 10, rx: -0.2 }); S.screw(s * 0.0312, 0.02, -0.09, 0.006); }
    S.side('rubber', [[-0.3, 0.038], [-0.276, 0.038], [-0.27, -0.055], [-0.296, -0.062]], 0.058, { bevel: 0.009 });
    grip(S, { z: -0.022, angle: 0.18, w: 0.038, h: 0.1 }); guard(S, 0.02);
    S.box('rubber', 0.052, 0.022, 0.075, 0, -0.044, 0.19, { r: 0.01 });
    for (const s of [-1, 1]) S.box('line', 0.0014, 0.0045, 0.22, s * 0.0312, 0.026, 0.055, { r: 0 });
  },
  shotgun(S) {
    S.side('body', [[-0.08, -0.032], [-0.084, 0.036], [-0.05, 0.05], [0.11, 0.05], [0.124, 0.036], [0.124, -0.036], [0.02, -0.04]], 0.052, { bevel: 0.009 });
    S.cyl('dark', 0.021, 0.021, 0.42, 0, 0.026, 0.33);
    S.cyl('body', 0.019, 0.019, 0.35, 0, -0.02, 0.295);
    S.muzzle(0.026, 0.56, 0.0245, 0.035);
    S.lathe('metal', [[0, 0.02], [0.014, 0.014], [0.021, 0], [0.021, -0.012]], 0, -0.02, 0.474);
    for (const z of [0.135, 0.43]) { S.box('metal', 0.05, 0.096, 0.018, 0, 0.003, z, { r: 0.02 }); for (const s of [-1, 1]) S.screw(s * 0.0255, 0.003, z, 0.005); }
    S.rail(0.051, -0.04, 0.1, 0.018);
    S.box('dark', 0.008, 0.006, 0.4, 0, 0.051, 0.33, { r: 0.001 }); for (let i = 0; i < 9; i++) S.box('dark', 0.006, 0.006, 0.01, 0, 0.048, 0.16 + i * 0.043, { r: 0 });
    S.ball('brass', 0.0062, 0, 0.059, 0.53);
    // 波溝の木の握り(前後に動く)
    S.cur = 'mv:';
    const prof = [[0.022, -0.078]]; for (let i = 0; i <= 24; i++) { const z = -0.07 + i * 0.0058; prof.push([0.031 + Math.sin(i * 1.55) * 0.0038, z]); } prof.push([0.022, 0.078]);
    S.lathe('wood', prof, 0, -0.018, 0.235, 30);
    for (const s of [-1, 1]) S.ring('accent', 0.0265, 0.003, 0, -0.018, 0.235 + s * 0.081);
    S.cur = '';
    // 木の肩当てと握り
    S.side('wood', [[-0.08, 0.032], [-0.16, 0.012, -0.34, 0.006], [-0.35, -0.116], [-0.318, -0.128], [-0.18, -0.066, -0.105, -0.072], [-0.09, -0.12], [-0.05, -0.138], [-0.028, -0.126], [-0.03, -0.075, 0.0, -0.036], [-0.02, -0.03]], 0.04, { bevel: 0.013 });
    S.box('rubber', 0.044, 0.134, 0.022, 0, -0.057, -0.356, { r: 0.01, rx: 0.1 });
    S.ring('brass', 0.008, 0.0022, 0, -0.098, -0.22, { axis: 'x' });
    guard(S, 0.024, -0.052, 0.03);
    // 側面の彫り板と予備の飾り弾
    for (const s of [-1, 1]) {
      S.side('metal', [[-0.055, -0.014], [-0.04, 0.028], [0.09, 0.028], [0.104, -0.008], [0.07, -0.022], [-0.03, -0.022]], 0.003, { bevel: 0.001, x: s * 0.0268 });
      for (let i = 0; i < 3; i++) S.box('dark', 0.0012, 0.003, 0.09 - i * 0.02, s * 0.0288, 0.016 - i * 0.012, 0.026, { r: 0 });
      S.screw(s * 0.029, 0.006, -0.038, 0.0055); S.screw(s * 0.029, 0.006, 0.088, 0.0055);
    }
    for (let i = 0; i < 4; i++) { const z = -0.246 + i * 0.033; S.box('rubber', 0.008, 0.012, 0.024, -0.024, -0.032, z, { r: 0.002 }); S.cyl('accent', 0.009, 0.009, 0.046, -0.031, -0.028, z, { axis: 'y', seg: 14 }); S.cyl('brass', 0.0096, 0.0096, 0.012, -0.031, -0.055, z, { axis: 'y', seg: 14 }); }
    for (const s of [-1, 1]) S.box('line', 0.0014, 0.0035, 0.3, s * 0.0198, -0.02, 0.33, { r: 0 });
  },
  compact(S) {
    S.side('body', [[-0.07, -0.032], [-0.078, 0.02], [-0.056, 0.058, 0.0, 0.05], [0.096, 0.042], [0.11, 0.026], [0.11, -0.036], [0.03, -0.042]], 0.078, { bevel: 0.016 });
    for (const s of [-1, 1]) {
      S.lathe('dark', [[0.0215, 0], [0.0215, 0.14], [0.026, 0.162], [0.033, 0.178], [0.029, 0.179], [0.019, 0.15], [0.017, 0.11]], s * 0.0228, 0.012, 0.1, 32);
      S.ring('brass', 0.031, 0.0032, s * 0.0228, 0.012, 0.277);
      S.cyl('hole', 0.019, 0.019, 0.004, s * 0.0228, 0.012, 0.215);
      S.screw(s * 0.04, -0.008, -0.03, 0.007); S.screw(s * 0.04, -0.008, 0.07, 0.007);
      for (let i = 0; i < 3; i++) S.box('dark', 0.002, 0.008, 0.07 - i * 0.012, s * 0.0392, 0.02 - i * 0.014, 0.02, { r: 0.0009 });
      S.box('line', 0.0014, 0.004, 0.14, s * 0.04, 0.0, 0.02, { r: 0 });
    }
    for (const z of [0.12, 0.2]) { S.box('accent', 0.094, 0.012, 0.016, 0, 0.012, z, { r: 0.004 }); S.box('metal', 0.012, 0.058, 0.016, 0, 0.012, z, { r: 0.003 }); }
    S.box('metal', 0.012, 0.008, 0.15, 0, 0.036, 0.17, { r: 0.002 });
    S.ball('brass', 0.006, 0, 0.046, 0.238);
    S.cur = 'mv:';
    S.side('metal', [[-0.05, 0.05], [-0.005, 0.064], [0.02, 0.058], [0.006, 0.05]], 0.014, { bevel: 0.004 });
    S.cur = '';
    S.side('wood', [[-0.02, -0.03], [-0.008, -0.075, -0.03, -0.108], [-0.038, -0.142, -0.074, -0.132], [-0.096, -0.112], [-0.072, -0.07, -0.072, -0.01], [-0.06, -0.026]], 0.044, { bevel: 0.015 });
    for (const s of [-1, 1]) { S.cyl('brass', 0.009, 0.009, 0.004, s * 0.022, -0.082, -0.048, { axis: 'x' }); S.screw(s * 0.0245, -0.082, -0.048, 0.004); }
    guard(S, 0.02, -0.052, 0.031);
    S.side('wood', [[0.098, -0.022], [0.19, -0.022], [0.2, -0.008], [0.098, -0.008]], 0.07, { bevel: 0.006 });
  },
  sniper(S) {
    S.side('body', [[-0.09, -0.03], [-0.09, 0.03], [-0.07, 0.042], [0.19, 0.042], [0.205, 0.028], [0.33, 0.016], [0.342, -0.014], [0.2, -0.04], [0.04, -0.044]], 0.048, { bevel: 0.009 });
    // 溝を刻んだ長い筒
    S.cyl('dark', 0.012, 0.012, 0.42, 0, 0.018, 0.4);
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; for (let i = 0; i < 9; i++) { const t = a + i * 0.22; S.box('metal', 0.0042, 0.0042, 0.033, Math.cos(t) * 0.0122, 0.018 + Math.sin(t) * 0.0122, 0.285 + i * 0.031, { r: 0, rz: t }); } }
    S.cyl('metal', 0.0165, 0.0165, 0.02, 0, 0.018, 0.572);
    S.cyl('dark', 0.022, 0.022, 0.07, 0, 0.018, 0.64, { seg: 8 });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) S.box('hole', 0.002, 0.024, 0.009, s * 0.0206, 0.018, 0.622 + i * 0.018, { r: 0.0008 });
    S.muzzle(0.018, 0.69, 0.015, 0.016);
    // 大きな覗きレンズ
    for (const z of [-0.02, 0.1]) { S.box('dark', 0.018, 0.034, 0.022, 0, 0.056, z); S.ring('metal', 0.021, 0.006, 0, 0.09, z); }
    S.lathe('dark', [[0.022, -0.015], [0.027, -0.008], [0.027, 0.04], [0.0185, 0.062], [0.0185, 0.17], [0.033, 0.22], [0.033, 0.29], [0.029, 0.292], [0.027, 0.24]], 0, 0.09, -0.11, 36);
    S.cyl('glass', 0.029, 0.029, 0.003, 0, 0.09, 0.165); S.cyl('glass', 0.022, 0.022, 0.003, 0, 0.09, -0.12);
    S.ring('accent', 0.0335, 0.0026, 0, 0.09, 0.172); S.ring('accent', 0.0275, 0.0024, 0, 0.09, -0.096);
    S.cyl('metal', 0.012, 0.012, 0.022, 0, 0.116, 0.035, { axis: 'y' }); S.cyl('dark', 0.0135, 0.0135, 0.006, 0, 0.13, 0.035, { axis: 'y', seg: 12 });
    S.cyl('metal', 0.012, 0.012, 0.022, 0.026, 0.09, 0.035, { axis: 'x' }); S.cyl('dark', 0.0135, 0.0135, 0.006, 0.04, 0.09, 0.035, { axis: 'x', seg: 12 });
    // 二脚(たたんだ状態)
    S.box('dark', 0.04, 0.024, 0.03, 0, -0.028, 0.3);
    for (const s of [-1, 1]) { S.cyl('metal', 0.0062, 0.0062, 0.2, s * 0.02, -0.048, 0.4, { seg: 10, rx: 0.05 }); S.cyl('dark', 0.008, 0.008, 0.06, s * 0.02, -0.045, 0.34, { seg: 10, rx: 0.05 }); S.ball('rubber', 0.01, s * 0.02, -0.054, 0.505); }
    // 親指穴の肩当て
    S.side('body', [[-0.09, 0.028], [-0.37, 0.034], [-0.384, 0.02], [-0.39, -0.11], [-0.35, -0.118], [-0.24, -0.058], [-0.15, -0.07], [-0.082, -0.14], [-0.044, -0.142], [-0.012, -0.05], [0.02, -0.03]], 0.042,
      { bevel: 0.011, holes: [[[-0.09, -0.004], [-0.17, -0.016], [-0.15, -0.046], [-0.092, -0.058, -0.066, -0.04], [-0.06, -0.014]]] });
    S.box('polymer', 0.046, 0.03, 0.15, 0, 0.044, -0.25, { r: 0.013 });
    for (const z of [-0.29, -0.21]) S.cyl('metal', 0.005, 0.005, 0.02, 0, 0.03, z, { axis: 'y', seg: 8 });
    S.box('rubber', 0.048, 0.166, 0.026, 0, -0.042, -0.398, { r: 0.012 });
    S.box('polymer', 0.032, 0.062, 0.062, 0, -0.068, 0.08, { r: 0.006 }); S.box('accent', 0.036, 0.008, 0.066, 0, -0.1, 0.08, { r: 0.003 });
    guard(S, 0.022, -0.05, 0.028);
    S.cur = 'mv:'; S.cyl('metal', 0.007, 0.007, 0.04, 0.042, 0.016, -0.04, { axis: 'x', seg: 14 }); S.ball('dark', 0.013, 0.064, 0.008, -0.04); S.cur = '';
    for (const s of [-1, 1]) { S.screw(s * 0.0246, 0.02, -0.06); S.screw(s * 0.0246, -0.012, 0.18); S.box('team', 0.0018, 0.01, 0.11, s * 0.0246, 0.006, 0.09, { r: 0.0008 }); S.box('line', 0.0014, 0.0038, 0.32, s * 0.0248, 0.028, 0.08, { r: 0 }); }
  },
  grenade(S) {
    const y = -0.045, z = 0.012;
    S.cyl('body', 0.037, 0.037, 0.09, 0, y, z, { axis: 'y', seg: 8 });
    for (const s of [-1, 1]) { S.cyl('dark', s < 0 ? 0.032 : 0.04, s < 0 ? 0.04 : 0.032, 0.016, 0, y + s * 0.052, z, { axis: 'y', seg: 8 }); S.ring('metal', 0.0372, 0.0028, 0, y + s * 0.043, z, { axis: 'y' }); }
    S.cyl('accent', 0.0382, 0.0382, 0.018, 0, y + 0.006, z, { axis: 'y', seg: 8 });
    S.cyl('glow', 0.0386, 0.0386, 0.0042, 0, y - 0.016, z, { axis: 'y', seg: 8 });
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; S.cyl('hole', 0.0055, 0.0055, 0.003, Math.cos(a) * 0.0345, y - 0.03, z + Math.sin(a) * 0.0345, { axis: 'x', seg: 10 }); }
    S.cyl('metal', 0.017, 0.015, 0.018, 0, y + 0.068, z, { axis: 'y' });
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283, g = new THREE.SphereGeometry(0.012, 12, 8); g.scale(0.62, 0.22, 1.25); g.translate(0, 0, 0.014); g.rotateX(-0.5); g.rotateY(a); g.translate(0, y + 0.079, z); S.add('accent', g); }
    S.ball('glow', 0.007, 0, y + 0.084, z);
    S.ring('brass', 0.015, 0.0026, 0.024, y + 0.082, z, { axis: 'x' });
    S.cyl('metal', 0.0025, 0.0025, 0.022, 0.014, y + 0.075, z, { axis: 'x', seg: 8 });
    for (let k = 0; k < 3; k++) S.box('line', 0.0016, 0.07, 0.004, Math.cos(k * 2.1 + 0.4) * 0.037, y, z + Math.sin(k * 2.1 + 0.4) * 0.037, { r: 0, ry: -(k * 2.1 + 0.4) });
  },
  knife(S) {
    // 先の丸いゴムの刃
    S.side('rubber', [[0.022, -0.046], [0.022, -0.018], [0.15, -0.014], [0.196, -0.018, 0.206, -0.036], [0.206, -0.052, 0.186, -0.056], [0.13, -0.066, 0.05, -0.062]], 0.011, { bevel: 0.0045 });
    S.side('body', [[0.03, -0.038], [0.03, -0.027], [0.15, -0.024], [0.176, -0.032], [0.15, -0.038]], 0.0128, { bevel: 0.001 });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) S.box('accent', 0.0012, 0.012, 0.005, s * 0.0062, -0.05, 0.062 + i * 0.016, { r: 0, rx: 0.6 });
    S.side('metal', [[0.008, -0.078], [0.02, -0.078], [0.024, -0.008], [0.01, -0.008]], 0.026, { bevel: 0.004 });
    S.cyl('polymer', 0.0165, 0.0165, 0.108, 0, -0.038, -0.046);
    for (let i = 0; i < 7; i++) S.ring(i % 2 ? 'soft' : 'rubber', 0.0165, 0.0032, 0, -0.038, -0.088 + i * 0.0145);
    S.cyl('metal', 0.019, 0.019, 0.016, 0, -0.038, -0.107); S.cyl('accent', 0.012, 0.012, 0.006, 0, -0.038, -0.118);
    S.ring('soft', 0.018, 0.0024, 0, -0.052, -0.128, { axis: 'x' });
    for (const s of [-1, 1]) { S.screw(s * 0.0135, -0.043, 0.015, 0.0045); S.box('line', 0.0012, 0.0026, 0.12, s * 0.0068, -0.02, 0.09, { r: 0 }); }
  },
};
// 握りの位置(手がそえられる場所)と筒先、上の飾りやチャームの付け場所
export const POINTS = {
  pistol: { grip: V(0, -0.085, -0.03), fore: V(0, -0.1, -0.012), tip: V(0, 0.028, 0.17), top: V(0, 0.061, 0.03), charm: V(0.019, -0.022, -0.055), side: V(0.0205, 0.028, -0.008), fit: 0.26 },
  rifle: { grip: V(0, -0.085, -0.03), fore: V(0, -0.022, 0.23), tip: V(0, 0.012, 0.51), top: V(0, 0.062, 0.13), charm: V(0.024, -0.01, -0.082), side: V(0.0245, 0.004, -0.04), fit: 0.84 },
  smg: { grip: V(0, -0.085, -0.02), fore: V(0, -0.045, 0.19), tip: V(0, 0.01, 0.3), top: V(0, 0.1, 0.03), charm: V(0.032, -0.014, -0.075), side: V(0.0325, 0.006, 0.01), fit: 0.62 },
  classic: { grip: V(0, -0.085, -0.02), fore: V(0, -0.012, 0.22), tip: V(0, 0.012, 0.47), top: V(0, 0.05, 0.16), charm: V(0.034, -0.02, -0.08), side: V(0.0345, -0.018, 0.085), fit: 0.72 },
  shotgun: { grip: V(0, -0.085, -0.045), fore: V(0, -0.018, 0.235), tip: V(0, 0.026, 0.565), top: V(0, 0.056, 0.02), charm: V(0.027, -0.03, -0.07), side: V(0.021, -0.04, -0.21), fit: 0.95 },
  compact: { grip: V(0, -0.082, -0.045), fore: V(0, -0.02, 0.15), tip: V(0, 0.012, 0.28), top: V(0, 0.05, 0.02), charm: V(0.028, -0.11, -0.082), side: V(0.0405, 0.012, -0.03), fit: 0.45 },
  grenade: { grip: V(0, -0.055, -0.005), fore: null, tip: V(0, 0.0, 0.05), top: null, charm: V(0.03, 0.02, 0.012), side: V(0.0395, -0.04, 0.012), fit: 0.22 },
  sniper: { grip: V(0, -0.085, -0.04), fore: V(0, -0.02, 0.24), tip: V(0, 0.018, 0.7), top: null, charm: V(0.024, -0.02, -0.075), side: V(0.0225, -0.03, -0.31), fit: 1.12 },
  knife: { grip: V(0, -0.052, -0.04), fore: null, tip: V(0, -0.036, 0.2), top: null, charm: V(0, -0.062, -0.128), side: V(0.0175, -0.038, -0.045), fit: 0.36 },
};

// 同じ向きの面ごとに、実寸で画像が貼られるようにする
function boxUV(g, tile = 0.16) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const [u, v] = ax >= ay && ax >= az ? [z, y] : ay >= az ? [z, x] : [x, y];
    uv[i * 2] = u / tile; uv[i * 2 + 1] = v / tile;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
const geoCache = new Map();
function geometries(id, low) {
  const key = id + (low ? ':low' : '');
  let out = geoCache.get(key); if (out) return out;
  out = {};
  if (id === 'classic') {
    const m = markerGeos(), map = { body: 'body', soft: 'polymer', light: 'metal', team: 'team', clear: 'clear', pellet: 'pellet' };
    for (const [k, mat] of Object.entries(map)) { const g = m[k].clone(); if (k !== 'pellet') boxUV(g); g.userData.keep = true; out[mat] = g; }
    const S = new Sheet(low);
    for (const s of [-1, 1]) { S.box('line', 0.0014, 0.004, 0.22, s * 0.0335, 0.026, 0.045, { r: 0 }); S.screw(s * 0.0338, 0.02, -0.07); S.screw(s * 0.0338, -0.024, 0.14); }
    S.ring('accent', 0.0215, 0.0034, 0, 0.012, 0.3); S.box('accent', 0.04, 0.009, 0.052, 0, -0.14, -0.047, { r: 0.003 });
    for (const [k, list] of Object.entries(S.g)) { const g = boxUV(mergeGeometries(list, false)); g.userData.keep = true; out[k === 'body' ? 'body2' : k] = g; }
  } else {
    const S = new Sheet(low); BUILD[id](S);
    for (const [k, list] of Object.entries(S.g)) { const g = boxUV(mergeGeometries(list, false)); g.userData.keep = true; list.forEach(x => x.dispose()); out[k] = g; }
  }
  geoCache.set(key, out); return out;
}

const emblemCache = new Map();
function emblemTex(accent, id) {
  const key = accent + ITEMS[id].cat; let t = emblemCache.get(key); if (t) return t;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#14161a'; x.beginPath(); x.arc(64, 64, 62, 0, 6.3); x.fill();
  x.strokeStyle = accentOf(accent); x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 54, 0, 6.3); x.stroke();
  x.fillStyle = accentOf(accent); const n = { handgun: 3, ar: 5, smg: 6, shotgun: 4, grenade: 8, sniper: 4, knife: 3 }[ITEMS[id].cat];
  x.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * 6.283 - 1.5708, r = i % 2 ? 17 : ITEMS[id].cat === 'sniper' ? 46 : 38; x[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 8, 0, 6.3); x.fill();
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true; emblemCache.set(key, t); return t;
}

const CHARM = { handgun: () => new THREE.OctahedronGeometry(0.014), ar: () => new THREE.TorusKnotGeometry(0.009, 0.0032, 48, 8), smg: () => new THREE.CylinderGeometry(0.013, 0.013, 0.012, 6).rotateX(HALF), shotgun: () => new THREE.DodecahedronGeometry(0.014), grenade: () => new THREE.IcosahedronGeometry(0.012), sniper: () => new THREE.TorusGeometry(0.012, 0.004, 8, 20, 4.4), knife: () => new THREE.SphereGeometry(0.011, 16, 12) };

// 装備を1つ作る。userData.tick(t) で飾りを動かし、userData.dispose() で片づける。
export function makeItem(id, look = DEFAULT_LOOKS[id], { env = null, team = null, low = false } = {}) {
  const P = POINTS[id], mats = makeMaterials(look, { env, team }), geos = geometries(id, low), own = [];
  const root = new THREE.Group(), moving = new THREE.Group(); root.add(moving);
  const fx = look.fx || 'none';
  for (const [key, g] of Object.entries(geos)) {
    const mv = key.startsWith('mv:'), name = mv ? key.slice(3) : key;
    if (name === 'line' && fx !== 'glow') continue;
    const mat = name === 'line' ? mats.glow : name === 'body2' ? mats.body : mats[name];
    const m = new THREE.Mesh(g, mat); if (name === 'clear') m.renderOrder = 2;
    (mv ? moving : root).add(m);
  }
  const add = (geo, mat, pos, parent = root) => { own.push(geo); const m = new THREE.Mesh(geo, mat); if (pos) m.position.copy(pos); parent.add(m); return m; };
  const acc = look.acc || {};
  let charm = null, spark = null;
  if (acc.charm) {
    charm = new THREE.Group(); charm.position.copy(P.charm); root.add(charm);
    const out = P.charm.x >= 0 ? 0.008 : -0.008;
    add(new THREE.TorusGeometry(0.0055, 0.0012, 6, 16).rotateY(HALF), mats.metal, V(out * 0.6, -0.003, 0), charm);
    add(new THREE.CylinderGeometry(0.0009, 0.0009, 0.042, 6), mats.metal, V(out, -0.028, 0), charm);
    add(CHARM[ITEMS[id].cat](), mats.accent, V(out, -0.058, 0), charm);
  }
  if (acc.emblem && P.side) {
    const em = new THREE.MeshStandardMaterial({ map: emblemTex(look.accent, id), transparent: true, alphaTest: 0.3, roughness: 0.3, metalness: 0.4, envMap: env, emissive: 0xffffff, emissiveMap: emblemTex(look.accent, id), emissiveIntensity: 0.18, polygonOffset: true, polygonOffsetFactor: -4 });
    mats.emblem = em;
    const sz = id === 'pistol' ? 0.03 : id === 'knife' ? 0.02 : 0.04;
    for (const s of [-1, 1]) { const m = add(new THREE.CircleGeometry(sz / 2, 28), em, V(s * (P.side.x + 0.0016), P.side.y, P.side.z)); m.rotation.y = s * HALF; }
  }
  if (acc.topper && P.top) {
    const t = P.top, g = new THREE.Group(); g.position.copy(t); root.add(g);
    add(new RoundedBoxGeometry(0.02, 0.012, 0.046, 2, 0.003), mats.dark, V(0, 0.004, 0), g);
    add(new THREE.TorusGeometry(0.019, 0.0035, 10, 6), mats.accent, V(0, 0.03, 0), g);
    add(new THREE.CircleGeometry(0.018, 6), mats.clear, V(0, 0.03, 0), g);
    add(new THREE.SphereGeometry(0.0022, 8, 6), mats.glow, V(0, 0.03, 0), g);
  }
  if (acc.wrap) {
    const g = P.grip;
    const long = id === 'knife';
    for (let i = 0; i < 4; i++) {
      const m = add(new THREE.TorusGeometry(long ? 0.0195 : 0.024, 0.0032, 6, 24), mats.soft, long ? V(0, g.y + 0.014, g.z - 0.03 + i * 0.016) : id === 'grenade' ? null : V(0, g.y + 0.03 - i * 0.018, g.z + 0.008 - i * 0.005));
      if (id === 'grenade') { m.position.set(0, -0.085 + i * 0.008, 0.012); m.scale.setScalar(1.6); m.rotation.x = HALF; }
      else if (!long) { m.rotation.x = HALF + 0.24; m.scale.set(0.82, 1.08, 1); }
    }
  }
  if (fx === 'spark') {
    const n = low ? 10 : 30, pos = new Float32Array(n * 3), seed = [];
    for (let i = 0; i < n; i++) seed.push([Math.random(), Math.random() * 6.28, 0.04 + Math.random() * 0.05, 0.2 + Math.random() * 0.8]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); own.push(g);
    const pm = new THREE.PointsMaterial({ color: new THREE.Color(accentOf(look.accent)).multiplyScalar(2.4), size: 0.007, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    mats.spark = pm; const pts = new THREE.Points(g, pm); pts.frustumCulled = false; root.add(pts); spark = { g, pos, seed };
  }
  const z0 = -0.5 * P.fit + P.tip.z * 0.5, len = P.fit * 0.8;
  root.userData = {
    id, moving, mats, points: P,
    tick(t, sway = 0) {
      if (charm) charm.rotation.set(Math.sin(t * 2.3) * 0.12 + sway, 0, Math.sin(t * 1.7) * 0.1);
      mats.glow.emissiveIntensity = fx === 'glow' ? 2.2 + Math.sin(t * 3.2) * 1.2 : fx === 'spark' ? 2 : 1.5;
      if (spark) { const { pos, seed, g } = spark; for (let i = 0; i < seed.length; i++) { const [u, a, r, sp] = seed[i], k = (u + t * sp * 0.12) % 1, th = a + t * sp; pos[i * 3] = Math.cos(th) * r; pos[i * 3 + 1] = Math.sin(th) * r - 0.02; pos[i * 3 + 2] = z0 + k * len; } g.attributes.position.needsUpdate = true; }
    },
    dispose() { for (const m of Object.values(mats)) m.dispose(); for (const g of own) g.dispose(); root.removeFromParent(); },
  };
  root.userData.tick(0);
  return root;
}
