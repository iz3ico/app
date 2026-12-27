// 材質ごと・区画ごとにまとめて描く建築キット。UV は実寸(メートル)で貼る。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);

export class Kit {
  constructor({ chunk = 28, grime = 0.3, baseY = 0 } = {}) { this.chunk = chunk; this.parts = new Map(); this.grime = grime; this.baseY = baseY; this.heightAt = null; }

  add(geo, mat, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, uv = true, grime, cast = true, receive = true, tint } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S);
    g.applyMatrix4(M);
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position, nor = g.attributes.normal, n = pos.count;
    const scale = mat.userData.uvScale;
    if (uv && scale) {
      const u = new Float32Array(n * 2);
      for (let i = 0; i < n; i += 3) {
        const nx = Math.abs(nor.getX(i) + nor.getX(i + 1) + nor.getX(i + 2)), ny = Math.abs(nor.getY(i) + nor.getY(i + 1) + nor.getY(i + 2)), nz = Math.abs(nor.getZ(i) + nor.getZ(i + 1) + nor.getZ(i + 2));
        for (let k = i; k < i + 3; k++) {
          const px = pos.getX(k), py = pos.getY(k), pz = pos.getZ(k);
          let a, b;
          if (ny >= nx && ny >= nz) { a = px; b = pz; } else if (nx >= nz) { a = pz; b = py; } else { a = px; b = py; }
          u[k * 2] = a / scale; u[k * 2 + 1] = b / scale;
        }
      }
      g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
    } else if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    // 足元の汚れ・接地の暗さ
    const gr = grime ?? this.grime;
    const c = new Float32Array(n * 3);
    const base = this.heightAt ? this.heightAt(x, z) : this.baseY;
    const t = tint ? new THREE.Color(tint) : null;
    for (let i = 0; i < n; i++) {
      const h = pos.getY(i) - base;
      const jag = 0.5 + 0.5 * Math.sin(pos.getX(i) * 3.1 + pos.getZ(i) * 4.7);
      let k = 1 - gr * Math.max(0, 1 - h / (0.55 + jag * 0.4));
      if (nor.getY(i) < -0.5) k *= 0.75;
      c[i * 3] = k * (t ? t.r : 1); c[i * 3 + 1] = k * (t ? t.g : 1); c[i * 3 + 2] = k * (t ? t.b : 1);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const key = `${mat.uuid}|${Math.floor(x / this.chunk)}|${Math.floor(z / this.chunk)}|${cast ? 1 : 0}${receive ? 1 : 0}`;
    let e = this.parts.get(key); if (!e) this.parts.set(key, e = { mat, list: [], cast, receive });
    e.list.push(g);
    return this;
  }
  // 箱(x,z は中心、y は下端)
  box(mat, x, y, z, w, h, d, o = {}) {
    const g = o.bevel ? new RoundedBoxGeometry(w, h, d, 2, Math.min(o.bevel, w / 2.2, h / 2.2, d / 2.2)) : new THREE.BoxGeometry(w, h, d);
    this.add(g, mat, x, y + h / 2, z, o); g.dispose(); return this;
  }
  cyl(mat, x, y, z, rt, rb, h, o = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, h, o.seg || 16, 1, o.open || false);
    this.add(g, mat, x, y + h / 2, z, o); g.dispose(); return this;
  }
  // 2点を結ぶ棒(配管・梁・枝)
  rod(mat, a, b, r, seg = 8) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va), l = d.length();
    const g = new THREE.CylinderGeometry(r, r, l, seg, 1, false);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    const m = va.add(vb).multiplyScalar(0.5);
    this.add(g, mat, m.x, m.y, m.z, { rx: e.x, ry: e.y, rz: e.z, grime: 0 }); g.dispose(); return this;
  }
  build(parent) {
    for (const { mat, list, cast, receive } of this.parts.values()) {
      const g = mergeGeometries(list, false);
      list.forEach(x => x.dispose());
      mat.vertexColors = true;
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = cast && !mat.transparent; mesh.receiveShadow = receive;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
    }
    this.parts.clear();
  }
}

export function uvm(mat, metres) { mat.userData.uvScale = metres; mat.vertexColors = true; return mat; }

// 文字看板などのキャンバス画像
export function canvasTex(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.canvas = c; t.userData.redraw = fn => { x.clearRect(0, 0, w, h); (fn || draw)(x, w, h); t.needsUpdate = true; };
  return t;
}
export const FONT = '"Helvetica Neue", Arial, "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Noto Sans CJK JP", sans-serif';

export function sign(parent, w, h, x, y, z, ry, draw, { emissive = 0, px = 512, frame = true } = {}) {
  const tex = canvasTex(px, Math.round(px * h / w), draw);
  const mat = emissive
    ? new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: emissive, roughness: 0.25, metalness: 0.1 })
    : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z); m.rotation.y = ry; parent.add(m);
  if (frame) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.05), new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.4, metalness: 0.6 }));
    f.position.set(x - Math.sin(ry) * 0.032, y, z - Math.cos(ry) * 0.032); f.rotation.y = ry; parent.add(f);
  }
  return { mesh: m, tex };
}
