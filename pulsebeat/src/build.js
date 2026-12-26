// 形を材質ごとにまとめて組む道具。当たり判定と接地の暗がりも一緒に作る
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTex, softDot } from './materials.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
export class Kit {
  constructor(name = 'kit') { this.group = new THREE.Group(); this.group.name = name; this.bins = new Map(); this.colliders = []; this.shadowsOf = []; this.ao = []; }
  // 世界座標の大きさで UV を貼り直す（模様の大きさがそろう）
  _boxUV(g) {
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; if (!uv) return;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i), p.getZ(i)); else if (ax >= az) uv.setXY(i, p.getZ(i), p.getY(i)); else uv.setXY(i, p.getX(i), p.getY(i));
    }
  }
  add(geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, opt = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S); g.applyMatrix4(M);
    if (opt.worldUV !== false && material.map && !opt.keepUV) this._boxUV(g);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const key = material.uuid + (opt.cast === false ? 'n' : '');
    let b = this.bins.get(key); if (!b) this.bins.set(key, b = { material, list: [], cast: opt.cast !== false && !material.transparent });
    b.list.push(g); return this;
  }
  box(mat, x, y, z, w, h, d, ry = 0, opt) { return this.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, 0, ry, 0, opt); }
  rbox(mat, x, y, z, w, h, d, r = .03, ry = 0, rx = 0, rz = 0, opt) { return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001)), mat, x, y, z, rx, ry, rz, opt); }
  cyl(mat, x, y, z, r, h, seg = 16, rx = 0, ry = 0, rz = 0, r2, opt) { return this.add(new THREE.CylinderGeometry(r2 ?? r, r, h, seg), mat, x, y, z, rx, ry, rz, opt); }
  sphere(mat, x, y, z, r, seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, seg * .7 | 0), mat, x, y, z); }
  torus(mat, x, y, z, r, t, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(r, t, 8, 24, arc), mat, x, y, z, rx, ry, rz); }
  plane(mat, x, y, z, w, h, rx = 0, ry = 0, rz = 0, opt = { keepUV: true }) { return this.add(new THREE.PlaneGeometry(w, h), mat, x, y, z, rx, ry, rz, { cast: false, ...opt }); }
  tube(mat, pts, r = .02, seg = 16, radial = 6) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); return this.add(new THREE.TubeGeometry(c, seg, r, radial), mat, 0, 0, 0, 0, 0, 0, { worldUV: false }); }
  // 当たり判定（上から見た四角）
  solid(x, z, w, d, tag) { const c = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, on: true, tag }; this.colliders.push(c); return c; }
  wall(mat, x, z, w, d, h = 3, y0 = 0) { this.box(mat, x, y0 + h / 2, z, w, h, d); if (y0 < 1.2) this.solid(x, z, w, d); return this; }
  // 接地の暗がり（床に置く柔らかい影）
  shade(x, y, z, w, d, ry = 0) { this.ao.push([x, y, z, w, d, ry]); return this; }
  build() {
    for (const { material, list, cast } of this.bins.values()) {
      const g = mergeGeometries(list, false); list.forEach(l => l.dispose()); if (!g) continue;
      const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = !material.isMeshBasicMaterial; m.matrixAutoUpdate = false; if (material.transparent) m.renderOrder = 3; this.group.add(m);
    }
    this.bins.clear();
    if (this.ao.length) {
      const list = this.ao.map(([x, y, z, w, d, ry]) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.rotateY(ry); g.translate(x, y + .006, z); return g; });
      const m = new THREE.Mesh(mergeGeometries(list), aoMat()); m.renderOrder = 1; m.matrixAutoUpdate = false; this.group.add(m); this.ao = [];
    }
    return this.group;
  }
}
let _ao;
function aoMat() {
  return _ao ||= new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, g => { g.filter = 'blur(14px)'; g.fillStyle = '#fff'; g.fillRect(28, 28, 72, 72); }, { repeat: false }), color: 0x000000, transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}
export function sprite(color, size, opacity = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(size); return s; }
export function sign(tex, w, h, emissive = .0) { const m = emissive ? new THREE.MeshBasicMaterial({ map: tex, transparent: true }) : new THREE.MeshStandardMaterial({ map: tex, roughness: .5, transparent: true }); if (emissive) m.color.setScalar(emissive); const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); s.receiveShadow = !emissive; return s; }
