// 形の道具：同じ材質の形を1つのメッシュにまとめて、描画回数を減らす。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export { RoundedBoxGeometry };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);

export class Bld {
  constructor() { this.parts = new Map(); }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, opts = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    _e.set(rx, ry, rz); _q.setFromEuler(_e); _v.set(x, y, z);
    g.applyMatrix4(_m.compose(_v, _q, _s));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const pos = g.attributes.position, nor = g.attributes.normal, n = pos.count;
    if (mat.userData.worldUV) {
      const uv = g.attributes.uv, s = mat.userData.worldUV;
      for (let i = 0; i < n; i++) {
        const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
        if (ay >= ax && ay >= az) uv.setXY(i, pos.getX(i) * s, pos.getZ(i) * s);
        else if (ax >= az) uv.setXY(i, -Math.sign(nor.getX(i)) * pos.getZ(i) * s, pos.getY(i) * s);
        else uv.setXY(i, Math.sign(nor.getZ(i)) * pos.getX(i) * s, pos.getY(i) * s);
      }
    }
    // 床ぎわを少し暗くする（接地の陰り）
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const h = pos.getY(i);
      const k = opts.noAO ? 1 : 0.62 + 0.38 * Math.min(1, Math.max(0, h / 0.55));
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const cast = opts.cast !== false;
    const key = mat.uuid + (cast ? 'c' : 'n');
    if (!this.parts.has(key)) this.parts.set(key, { mat, cast, list: [] });
    this.parts.get(key).list.push(g);
    return this;
  }
  box(mat, x, y, z, w, h, d, opts = {}) {
    let geo;
    if (opts.r) geo = new RoundedBoxGeometry(w, h, d, 2, Math.min(opts.r, w / 2, h / 2, d / 2));
    else geo = new THREE.BoxGeometry(w, h, d);
    this.add(geo, mat, x, y, z, opts.rx || 0, opts.ry || 0, opts.rz || 0, opts);
    geo.dispose();
    return this;
  }
  cyl(mat, x, y, z, rt, rb, h, seg = 16, opts = {}) {
    const geo = new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!opts.open);
    this.add(geo, mat, x, y, z, opts.rx || 0, opts.ry || 0, opts.rz || 0, opts);
    geo.dispose();
    return this;
  }
  plane(mat, x, y, z, w, h, opts = {}) {
    const geo = new THREE.PlaneGeometry(w, h);
    this.add(geo, mat, x, y, z, opts.rx || 0, opts.ry || 0, opts.rz || 0, { cast: false, noAO: true, ...opts });
    geo.dispose();
    return this;
  }
  build(group) {
    for (const { mat, cast, list } of this.parts.values()) {
      const g = mergeGeometries(list, false);
      list.forEach(x => x.dispose());
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = cast; mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    this.parts.clear();
  }
}

export function std(color, rough = 0.6, metal = 0, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, vertexColors: true, ...extra });
}
export function glow(color, k = 1) {
  const m = new THREE.MeshBasicMaterial({ color, vertexColors: true });
  m.color.multiplyScalar(k);
  return m;
}
export function disposeTree(obj) {
  const mats = new Set(), texs = new Set();
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    ms.forEach(m => { mats.add(m); for (const k of ['map', 'alphaMap', 'roughnessMap', 'emissiveMap']) if (m[k] && !m.userData.keepTex) texs.add(m[k]); });
  });
  mats.forEach(m => m.dispose()); texs.forEach(t => t.dispose());
}
