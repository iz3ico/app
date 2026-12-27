// 架空のスポーツ用マーカー(丸みのある本体・透明な球ホッパー・輪の付いた筒)。実銃の形や操作は模さない。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const MARKER_GRIP = new THREE.Vector3(0, -0.085, -0.02);
export const MARKER_FORE = new THREE.Vector3(0, -0.012, 0.22);
export const MARKER_TIP = new THREE.Vector3(0, 0.012, 0.47);
const TEAMC = [0xc23b33, 0x2f6cc4];
let mats = null; const geos = {};
function make() {
  const k = m => { m.userData.keep = true; return m; };
  mats = {
    body: k(new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.38, metalness: 0.55 })),
    soft: k(new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.82 })),
    light: k(new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.28, metalness: 0.85 })),
    team: [0, 1, -1].map((i, n) => k(new THREE.MeshStandardMaterial({ color: i < 0 ? 0xd8a12a : TEAMC[i], roughness: 0.34, metalness: 0.4 }))),
    clear: k(new THREE.MeshStandardMaterial({ color: 0xcfe4ea, roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 1.8 })),
    pellet: k(new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.05, vertexColors: true, emissive: 0x0c0903 })),
  };
  const Z = Math.PI / 2;
  const put = (list, g, x, y, z, rx = 0) => { if (rx) g.rotateX(rx); g.translate(x, y, z); list.push(g.index ? g.toNonIndexed() : g); };
  const body = [], soft = [], light = [], team = [], clear = [];
  put(body, new RoundedBoxGeometry(0.066, 0.086, 0.26, 4, 0.03), 0, 0, 0.04);
  put(body, new THREE.CylinderGeometry(0.019, 0.019, 0.24, 20), 0, 0.012, 0.29, Z);
  put(soft, new RoundedBoxGeometry(0.038, 0.11, 0.05, 3, 0.017), 0, -0.085, -0.03, 0.24);
  put(soft, new RoundedBoxGeometry(0.05, 0.048, 0.1, 3, 0.02), 0, -0.028, 0.2);
  put(body, new THREE.TorusGeometry(0.031, 0.006, 8, 24, Math.PI), 0, -0.046, 0.022);
  put(body, new THREE.CapsuleGeometry(0.03, 0.09, 6, 16), 0, -0.012, -0.135, Z);
  put(soft, new RoundedBoxGeometry(0.056, 0.09, 0.022, 3, 0.01), 0, -0.022, -0.21);
  for (const z of [0.33, 0.37, 0.41]) put(light, new THREE.TorusGeometry(0.022, 0.0045, 10, 28), 0, 0.012, z);
  put(light, new THREE.TorusGeometry(0.019, 0.007, 10, 28), 0, 0.012, 0.452);
  put(light, new THREE.CylinderGeometry(0.018, 0.022, 0.03, 20), 0, 0.052, 0.04);
  for (const x of [-0.0345, 0.0345]) { put(team, new RoundedBoxGeometry(0.004, 0.018, 0.2, 2, 0.002), x, 0.006, 0.045); put(light, new THREE.CylinderGeometry(0.011, 0.011, 0.005, 18).rotateZ(Z), x * 1.02, -0.022, -0.03); }
  put(clear, new THREE.SphereGeometry(0.043, 28, 20).scale(0.9, 0.8, 1.4), 0, 0.092, 0.03);
  put(team, new THREE.TorusGeometry(0.039, 0.0035, 8, 32).scale(0.9, 0.8, 1), 0, 0.092, 0.03);
  const pel = []; const cols = [0xd9b23a, 0xc97030, 0x4f9d66, 0x4a86b8, 0xc9c9c0];
  let s = 12345; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 60; i++) {
    const g = new THREE.IcosahedronGeometry(0.0072, 1);
    const a = r() * 6.28, rr = Math.sqrt(r());
    g.translate(Math.cos(a) * rr * 0.028, 0.066 + r() * 0.028, 0.03 + Math.sin(a) * rr * 0.046);
    const c = new THREE.Color(cols[i % cols.length]), arr = new Float32Array(g.attributes.position.count * 3);
    for (let k = 0; k < arr.length; k += 3) { arr[k] = c.r; arr[k + 1] = c.g; arr[k + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); pel.push(g);
  }
  const mg = l => { const g = mergeGeometries(l, false); g.userData.keep = true; return g; };
  Object.assign(geos, { body: mg(body), soft: mg(soft), light: mg(light), team: mg(team), clear: mg(clear), pellet: mg(pel) });
}
// 装備コレクション側で、好きな色の材質を当てて使う
export function markerGeos() { if (!mats) make(); return geos; }
export function makeMarker(team) {
  if (!mats) make();
  const g = new THREE.Group();
  for (const k of ['body', 'soft', 'light', 'team', 'pellet', 'clear']) {
    const m = new THREE.Mesh(geos[k], k === 'team' ? mats.team[team === 0 || team === 1 ? team : 2] : mats[k]);
    if (k === 'clear') m.renderOrder = 2;
    g.add(m);
  }
  return g;
}
