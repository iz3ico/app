// 動かない形を1つにまとめる道具。頂点ごとに 色・粗さ・金属・発光 を持つので、描画は1回で済む。
import * as THREE from 'three';
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export function rng(a) { return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _n3 = new THREE.Matrix3();
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.l = []; }
  // s: {c:[r,g,b], r:粗さ, m:金属, e:発光(>0 担当カラー, <0 白)}
  add(g, s, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sc = 1) {
    if (g.index) g = g.toNonIndexed();
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), Array.isArray(sc) ? _s.set(...sc) : _s.set(sc, sc, sc));
    return this.addM(g, s, _m);
  }
  addM(g, s, M) {
    if (g.index) g = g.toNonIndexed();
    const P = g.attributes.position, N = g.attributes.normal; _n3.getNormalMatrix(M);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); this.l.push(_v.x, _v.y, _v.z); _v.applyMatrix4(M); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(...s.c); this.m.push(s.r ?? .6, s.m ?? 0, s.e ?? 0);
    }
    return this;
  }
  box(s, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) { return this.add(BOX, s, x, y, z, rx, ry, rz, [w, h, d]); }
  // 2点を結ぶ棒
  bar(s, a, b, r, seg = 4) {
    const d = _v.subVectors(b, a), L = d.length(); _q.setFromUnitVectors(UP, d.normalize());
    const M = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(.5), _q, new THREE.Vector3(r, L, r));
    return this.addM(seg === 4 ? BAR4 : BAR8, s, M);
  }
  // 四角断面のトラス(点列)
  truss(s, pts, w, step = 1.3, r = .035) {
    const up = new THREE.Vector3(0, 1, 0), prev = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], L = a.distanceTo(b), n = Math.max(1, Math.round(L / step));
      const t = new THREE.Vector3().subVectors(b, a).normalize(), sd = new THREE.Vector3().crossVectors(t, up); if (sd.length() < .1) sd.set(1, 0, 0); sd.normalize();
      const u2 = new THREE.Vector3().crossVectors(sd, t).normalize();
      const at = (k, c) => new THREE.Vector3().lerpVectors(a, b, k / n).addScaledVector(sd, (c & 1 ? .5 : -.5) * w).addScaledVector(u2, (c & 2 ? .5 : -.5) * w);
      for (let c = 0; c < 4; c++) this.bar(s, at(0, c), at(n, c), r);
      for (let k = 0; k < n; k++) for (const [c, d] of [[0, 1], [1, 3], [3, 2], [2, 0]]) this.bar(s, at(k, k & 1 ? d : c), at(k + 1, k & 1 ? c : d), r * .55);
    }
    return this;
  }
  quad(s, a, b, c, d) { // 反時計回り
    const n = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(b, a), new THREE.Vector3().subVectors(d, a)).normalize();
    for (const v of [a, b, c, a, c, d]) { this.p.push(v.x, v.y, v.z); this.l.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(...s.c); this.m.push(s.r ?? .6, s.m ?? 0, s.e ?? 0); }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('aCol', f(this.c, 3)); g.setAttribute('aMat', f(this.m, 3)); g.setAttribute('aLoc', f(this.l, 3));
    return g;
  }
}
const UP = new THREE.Vector3(0, 1, 0);
const BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), BAR4 = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true).toNonIndexed(), BAR8 = new THREE.CylinderGeometry(1, 1, 1, 8, 1).toNonIndexed();
