import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export { THREE, mergeGeometries };

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const R = rng(1865); // 『不思議の国のアリス』刊行年
export const rr = (a, b) => a + R() * (b - a);
export const pick = arr => arr[(R() * arr.length) | 0];

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function mat4(x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}

export function colorGeo(geo, color) {
  const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
/* 結合できるように属性をそろえる */
export function normalizeGeo(geo) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.color) colorGeo(g, 0xffffff);
  for (const k of Object.keys(g.attributes)) if (!['position', 'uv', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {};
  return g;
}

/* 静的な形は「区画×材質」でひとつに、繰り返しの物はインスタンスにまとめる */
export class Bank {
  constructor(scene, cell = 24) { this.scene = scene; this.cell = cell; this.merge = new Map(); this.inst = new Map(); this.cells = new Map(); }
  _cellKey(x, z) { return Math.floor(x / this.cell) + '_' + Math.floor(z / this.cell); }
  _cell(x, z) {
    const k = this._cellKey(x, z);
    let c = this.cells.get(k);
    if (!c) {
      const g = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group();
      g.add(near, far); far.visible = false; this.scene.add(g);
      c = { k, g, near, far, x: (Math.floor(x / this.cell) + .5) * this.cell, z: (Math.floor(z / this.cell) + .5) * this.cell };
      this.cells.set(k, c);
    }
    return c;
  }
  /* 静的メッシュ。landmark=true は常に表示 */
  add(geo, mat, matrix, color, opt = {}) {
    let g = geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    g = normalizeGeo(g);
    if (color !== undefined && color !== null) colorGeo(g, color);
    g.computeBoundingSphere();
    const c = g.boundingSphere.center;
    const ck = opt.landmark ? 'L' : this._cell(c.x, c.z).k;
    const k = ck + '|' + mat.uuid;
    let e = this.merge.get(k);
    if (!e) this.merge.set(k, e = { ck, mat, list: [], opt });
    e.list.push(g);
  }
  /* インスタンス。lod: 'near' | 'far' | undefined */
  put(key, geo, mat, matrix, color, opt = {}) {
    const e = matrix.elements, cell = this._cell(e[12], e[14]);
    const k = cell.k + '|' + key + '|' + (opt.lod || '');
    let b = this.inst.get(k);
    if (!b) this.inst.set(k, b = { cell, geo, mat, m: [], c: [], opt });
    b.m.push(matrix); b.c.push(color === undefined ? 0xffffff : color);
  }
  /* 物の下の影。(x, y, z) は接地面、sx × sz は影の広がり */
  shadow(mat, x, y, z, sx, sz = sx, ry = 0) {
    this._sg ||= colorGeo(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 0xffffff);
    this.put('shadow', this._sg, mat, mat4(x, y + .008, z, ry, sx, 1, sz), 0xffffff, { receive: false, noReflect: true });
  }
  build() {
    const root = new THREE.Group(); this.scene.add(root);
    for (const e of this.merge.values()) {
      const g = mergeGeometries(e.list, false);
      e.list.forEach(x => x.dispose());
      const m = new THREE.Mesh(g, e.mat);
      m.castShadow = e.opt.cast !== false; m.receiveShadow = e.opt.receive !== false;
      if (e.opt.noReflect) m.layers.set(1);
      (e.ck === 'L' ? root : this.cells.get(e.ck).g).add(m);
    }
    const col = new THREE.Color();
    for (const b of this.inst.values()) {
      const im = new THREE.InstancedMesh(b.geo, b.mat, b.m.length);
      for (let i = 0; i < b.m.length; i++) { im.setMatrixAt(i, b.m[i]); im.setColorAt(i, col.set(b.c[i])); }
      im.castShadow = !!b.opt.cast; im.receiveShadow = b.opt.receive !== false;
      if (b.opt.noReflect) im.layers.set(1);
      im.computeBoundingSphere();
      (b.opt.lod === 'near' ? b.cell.near : b.opt.lod === 'far' ? b.cell.far : b.cell.g).add(im);
    }
    this.merge.clear(); this.inst.clear();
  }
  /* 距離で区画を隠し、細部の段階を切り替える */
  update(px, pz, viewDist, lodDist) {
    for (const c of this.cells.values()) {
      const d = Math.hypot(c.x - px, c.z - pz);
      c.g.visible = d < viewDist + this.cell;
      const near = d < lodDist + this.cell * .5;
      c.near.visible = near; c.far.visible = !near;
    }
  }
}
