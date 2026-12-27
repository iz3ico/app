// 植生:手続きで作る樹木(葉の房の板+樹皮の幹)、草、落ち葉、シダ。風で揺れ、区画ごとに描画を省く。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '../core/util.js';
import { texture, pbr } from '../core/assets.js';

export const windU = { time: { value: 0 }, strength: { value: 1 }, sunDirW: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, sunCol: { value: new THREE.Color(1, 0.9, 0.7) } };

const WIND = `
  #ifdef USE_INSTANCING
    vec3 wp0=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
  #else
    vec3 wp0=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;
  #endif
  float gust=sin(wind_t*0.7+wp0.x*0.11+wp0.z*0.07)*0.5+0.5;
  float ph=wp0.x*1.3+wp0.z*1.7+position.x*1.9+position.z*2.3+position.y*0.7;
  transformed.x+=(sin(wind_t*1.6+ph)*0.6+sin(wind_t*3.9+ph*2.1)*0.25+gust*0.8)*sway*wind_s;
  transformed.z+=(cos(wind_t*1.3+ph*1.2)*0.5)*sway*wind_s;
  transformed.y+=sin(wind_t*2.7+ph*1.7)*0.25*sway*wind_s;
`;

function foliageMaterial(map, { translucency = 0.55, rough = 0.78, alpha = 0.42, keyed = 'leaf' } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: alpha, side: THREE.DoubleSide, roughness: rough, metalness: 0, vertexColors: true, alphaToCoverage: true, envMapIntensity: 0.7 });
  m.onBeforeCompile = sh => {
    sh.uniforms.wind_t = windU.time; sh.uniforms.wind_s = windU.strength; sh.uniforms.sunDirW = windU.sunDirW; sh.uniforms.sunCol = windU.sunCol;
    sh.vertexShader = 'attribute float sway; uniform float wind_t,wind_s;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WIND);
    sh.fragmentShader = 'uniform vec3 sunDirW, sunCol;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 tc=vMapUv*vec2(1024.); vec2 dx=dFdx(tc), dy=dFdy(tc); float lv=max(0.,0.5*log2(max(dot(dx,dx),dot(dy,dy)))); diffuseColor.a*=1.+lv*0.22; }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        #ifdef DOUBLE_SIDED
          normal*=faceDirection; // 房の丸みの法線は裏表で反転させない
        #endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 L=normalize((viewMatrix*vec4(sunDirW,0.)).xyz); vec3 V=normalize(vViewPosition);
          float back=pow(max(0.,dot(-V,L)),3.); totalEmissiveRadiance+=diffuseColor.rgb*sunCol*(back*${translucency.toFixed(2)}+0.035); }`);
  };
  m.customProgramCacheKey = () => keyed + translucency;
  return m;
}

// 影用(葉の形に抜ける)
const depthMat = map => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45, side: THREE.DoubleSide });

export async function vegMaterials() {
  const [leaves, grass, litter, bark] = await Promise.all([
    texture('leaves.png', { srgb: true, repeat: false }), texture('grass.png', { srgb: true, repeat: false }), texture('litter.png', { srgb: true, repeat: false }), pbr('bark')]);
  const wood = new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normalMap, roughnessMap: bark.orm, roughness: 1, vertexColors: true });
  wood.normalScale.set(1.6, 1.6);
  const leaf = foliageMaterial(leaves, { translucency: 0.7 });
  const grassM = foliageMaterial(grass, { translucency: 0.35, rough: 0.9, alpha: 0.38, keyed: 'grass' });
  const litterM = new THREE.MeshStandardMaterial({ map: litter, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1 });
  return { wood, leaf, grass: grassM, litter: litterM, leafDepth: depthMat(leaves) };
}

// ---------------- 形 ----------------
const CELLS = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]];
class Cards {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.s = []; this.i = []; }
  // base から up 方向へ伸びる板。normal は房の中心から外向きにして丸く陰らせる
  card(base, up, side, w, h, cell, center, color, swayBase, swayTip, bend = 0) {
    const k = this.p.length / 3, [cu, cv] = CELLS[cell];
    const rows = bend ? 3 : 2;
    const nrm = new THREE.Vector3().crossVectors(side, up).normalize();
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);
      for (let s = 0; s < 2; s++) {
        const v = base.clone().addScaledVector(up, h * t).addScaledVector(side, (s - 0.5) * w);
        if (bend) v.addScaledVector(nrm, bend * h * Math.sin(t * Math.PI)).y -= bend * h * t * t * 0.6;
        this.p.push(v.x, v.y, v.z);
        const n = center ? v.clone().sub(center).normalize().multiplyScalar(0.85).add(new THREE.Vector3(0, 0.35, 0)).normalize() : new THREE.Vector3(0, 1, 0);
        this.n.push(n.x, n.y, n.z);
        this.u.push(cu + s * 0.5 * 0.996 + 0.001, cv + t * 0.5 * 0.996 + 0.001);
        this.c.push(color.r, color.g, color.b);
        this.s.push(swayBase + (swayTip - swayBase) * t);
      }
    }
    for (let r = 0; r < rows - 1; r++) { const a = k + r * 2; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('sway', new THREE.Float32BufferAttribute(this.s, 1));
    g.setIndex(this.i);
    return g;
  }
}

// 曲がりながら細くなる幹・枝
export function limb(points, r0, r1, sides = 8, shade = 1, flare = 0) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = Math.max(2, Math.round(curve.getLength() / 0.8) + points.length);
  const frames = curve.computeFrenetFrames(segs, false);
  const P = [], N = [], U = [], C = [], I = [];
  const len = curve.getLength();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, c = curve.getPointAt(t);
    let r = r0 + (r1 - r0) * t;
    if (flare) r *= 1 + flare * Math.max(0, 1 - (t * len) / 0.6) ** 2;
    for (let s = 0; s <= sides; s++) {
      const a = s / sides * Math.PI * 2;
      const nx = frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a));
      const bump = 1 + (flare && t * len < 0.7 ? 0.22 * Math.sin(a * 4) * (1 - t * len / 0.7) : 0);
      P.push(c.x + nx.x * r * bump, c.y + nx.y * r * bump, c.z + nx.z * r * bump); N.push(nx.x, nx.y, nx.z);
      U.push(s / sides * Math.max(1, Math.round(r0 * 6.28 / 0.9)), t * len / 0.9);
      const moss = Math.max(0, 1 - (c.y) / 1.3) * 0.5 * (0.5 + 0.5 * Math.cos(a - 1));
      C.push(shade * (1 - moss * 0.5), shade * (1 - moss * 0.05), shade * (1 - moss * 0.65));
    }
  }
  const w = sides + 1;
  for (let i = 0; i < segs; i++) for (let s = 0; s < sides; s++) { const a = i * w + s, b = a + w; I.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  return g;
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const randDir = r => { const z = r.range(-1, 1), a = r.range(0, 6.283), s = Math.sqrt(1 - z * z); return V(Math.cos(a) * s, z, Math.sin(a) * s); };

// 広葉樹。detail 1 = 近景、0.3 = 遠景
export function broadleaf(seed, detail = 1) {
  const r = rng(seed), wood = [], cards = new Cards();
  const H = r.range(8, 12), trunkR = r.range(0.17, 0.3);
  const lean = V(r.range(-0.5, 0.5), 0, r.range(-0.5, 0.5));
  const top = V(lean.x, H * 0.78, lean.z);
  const trunkPts = [V(0, -0.15, 0), V(lean.x * 0.2 + r.range(-0.15, 0.15), H * 0.27, lean.z * 0.2), V(lean.x * 0.6 + r.range(-0.2, 0.2), H * 0.52, lean.z * 0.6), top];
  wood.push(limb(trunkPts, trunkR, trunkR * 0.25, detail > 0.5 ? 10 : 5, 1, 0.45));
  const tc = new THREE.CatmullRomCurve3(trunkPts);
  const tint = new THREE.Color().setHSL(r.range(0.22, 0.3), r.range(0.0, 0.25), r.range(0.78, 0.92));
  const tips = [];
  const nb = r.int(6, 9);
  for (let i = 0; i < nb; i++) {
    const t = 0.36 + 0.6 * (i / nb) + r.range(-0.04, 0.04);
    const o = tc.getPointAt(Math.min(0.98, t));
    const a = i * 2.39996 + r.range(-0.4, 0.4), len = H * r.range(0.18, 0.32) * (1.15 - t * 0.5);
    const d = V(Math.cos(a), r.range(0.25, 0.75), Math.sin(a)).normalize();
    const mid = o.clone().addScaledVector(d, len * 0.55).add(V(r.range(-0.2, 0.2), r.range(0, 0.3), r.range(-0.2, 0.2)));
    const end = o.clone().addScaledVector(d, len).add(V(0, r.range(-0.1, 0.5), 0));
    wood.push(limb([o, mid, end], trunkR * (0.5 - t * 0.28), 0.018, detail > 0.5 ? 6 : 4, 0.9));
    tips.push(end, mid.clone().lerp(end, 0.4));
    if (detail > 0.5) {
      const e2 = mid.clone().add(V(r.range(-1, 1), r.range(0.1, 0.9), r.range(-1, 1)));
      wood.push(limb([mid, e2], 0.035, 0.012, 4, 0.85)); tips.push(e2);
    }
  }
  tips.push(top.clone().add(V(0, H * 0.14, 0)), top.clone().add(V(r.range(-0.8, 0.8), H * 0.06, r.range(-0.8, 0.8))), top);
  const center = V(lean.x * 0.7, H * 0.66, lean.z * 0.7);
  const perTip = Math.max(2, Math.round(20 * detail)), size = detail > 0.5 ? 1 : 1.9;
  for (const tip of tips) {
    const cell = r() < 0.5 ? 0 : (r() < 0.5 ? 1 : 3);
    for (let i = 0; i < perTip; i++) {
      const off = randDir(r).multiplyScalar(r.range(0.1, 0.85)); off.y *= 0.65;
      const base = tip.clone().add(off);
      const up = base.clone().sub(tip).normalize().addScaledVector(randDir(r), 0.8).add(V(0, -0.15, 0)).normalize();
      const side = V(0, 0, 0).crossVectors(up, randDir(r)).normalize();
      const s = r.range(0.45, 0.75) * size;
      const shade = 0.72 + 0.28 * THREE.MathUtils.clamp((base.y - center.y) / (H * 0.25) + 0.6, 0, 1);
      cards.card(base.addScaledVector(up, -s * 0.3), up, side, s, s, cell, center, tint.clone().multiplyScalar(shade), 0.035, 0.075);
    }
  }
  return { wood: mergeGeometries(wood, false), leaves: cards.geometry(), radius: trunkR, height: H };
}

// 針葉樹
export function conifer(seed, detail = 1) {
  const r = rng(seed), cards = new Cards();
  const H = r.range(9, 13), trunkR = r.range(0.16, 0.25);
  const wood = [limb([V(0, -0.15, 0), V(r.range(-0.1, 0.1), H * 0.5, r.range(-0.1, 0.1)), V(r.range(-0.15, 0.15), H * 0.98, r.range(-0.15, 0.15))], trunkR, 0.02, detail > 0.5 ? 9 : 5, 0.85, 0.35)];
  const tint = new THREE.Color().setHSL(r.range(0.3, 0.38), r.range(0.05, 0.2), r.range(0.6, 0.74));
  const tiers = Math.round(detail > 0.5 ? 20 : 9), y0 = H * r.range(0.16, 0.26);
  for (let t = 0; t < tiers; t++) {
    const k = t / tiers, y = y0 + (H - y0) * k + r.range(-0.15, 0.15);
    const len = (1 - k) * H * 0.24 + 0.55;
    const n = detail > 0.5 ? 7 : 5, off = r.range(0, 6);
    const center = V(0, y - 0.3, 0);
    for (let i = 0; i < n; i++) {
      const a = off + i / n * 6.283 + r.range(-0.25, 0.25);
      const up = V(Math.cos(a), r.range(-0.22, 0.08), Math.sin(a)).normalize();
      const side = V(-Math.sin(a), r.range(-0.25, 0.25), Math.cos(a)).normalize();
      const base = V(Math.cos(a) * 0.06, y + r.range(-0.12, 0.12), Math.sin(a) * 0.06);
      const l = len * r.range(0.8, 1.2);
      cards.card(base, up, side, l * (detail > 0.5 ? 0.78 : 1.15), l, 2, center, tint.clone().multiplyScalar(0.72 + 0.35 * k), 0.008, 0.055, 0.09);
      if (detail > 0.5 && i % 2 === 0) cards.card(base.clone().add(V(0, -0.12, 0)), up, V(0, 1, 0).addScaledVector(side, 0.5).normalize(), l * 0.4, l * 0.85, 2, center, tint.clone().multiplyScalar(0.6), 0.008, 0.05);
    }
  }
  const tip = V(0, H * 0.93, 0);
  for (let i = 0; i < 4; i++) { const a = i * 1.57; cards.card(tip, V(0, 1, 0), V(Math.cos(a), 0, Math.sin(a)), 0.55, 0.95, 2, V(0, H * 0.8, 0), tint, 0.03, 0.07); }
  return { wood: mergeGeometries(wood, false), leaves: cards.geometry(), radius: trunkR, height: H };
}

// 低木
export function bush(seed) {
  const r = rng(seed), cards = new Cards(), center = V(0, 0.3, 0);
  const tint = new THREE.Color().setHSL(r.range(0.2, 0.3), r.range(0.05, 0.3), r.range(0.68, 0.85));
  for (let i = 0; i < 46; i++) {
    const a = r.range(0, 6.283), rr = Math.sqrt(r()) * 0.6;
    const base = V(Math.cos(a) * rr, r.range(0.0, 0.75) * (1 - rr * 0.5), Math.sin(a) * rr);
    const up = V(Math.cos(a) * rr, r.range(0.3, 1), Math.sin(a) * rr).normalize();
    const side = V(0, 0, 0).crossVectors(up, randDir(r)).normalize();
    const s = r.range(0.38, 0.62);
    cards.card(base, up, side, s, s, r() < 0.5 ? 3 : 1, center, tint.clone().multiplyScalar(0.7 + base.y * 0.4), 0.01, 0.045);
  }
  return cards.geometry();
}

export function grassClump(seed, dry = false) {
  const r = rng(seed), p = [], n = [], u = [], c = [], s = [], idx = [];
  for (let q = 0; q < 3; q++) {
    const a = q / 3 * Math.PI + r.range(-0.2, 0.2), w = r.range(0.55, 0.8), h = r.range(0.3, 0.46), lx = r.range(-0.12, 0.12), lz = r.range(-0.12, 0.12);
    const k = p.length / 3, dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2;
    const u0 = dry ? 0.5 : 0, u1 = u0 + 0.5;
    const col = r.range(0.75, 1.05);
    p.push(-dx, -0.03, -dz, dx, -0.03, dz, -dx + lx, h, -dz + lz, dx + lx, h, dz + lz);
    for (let i = 0; i < 4; i++) { n.push(lx * 0.8, 1, lz * 0.8); const top = i > 1; c.push(col * (top ? 1 : 0.55), col * (top ? 1 : 0.55), col * (top ? 0.95 : 0.5)); s.push(top ? 0.045 : 0); }
    u.push(u0 + 0.002, 0.002, u1 - 0.002, 0.002, u0 + 0.002, 0.998, u1 - 0.002, 0.998);
    idx.push(k, k + 1, k + 3, k, k + 3, k + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('sway', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(idx);
  return g;
}

export function leafLitter(seed) {
  const r = rng(seed), p = [], n = [], u = [], c = [], idx = [];
  for (let q = 0; q < 14; q++) {
    const x = r.range(-0.6, 0.6), z = r.range(-0.6, 0.6), a = r.range(0, 6.283), s = r.range(0.045, 0.085), y = r.range(0.012, 0.035);
    const k = p.length / 3, ca = Math.cos(a) * s, sa = Math.sin(a) * s, cu = r.int(0, 1) * 0.5, cv = r.int(0, 1) * 0.5;
    p.push(x - ca, y, z - sa, x + sa, y + r.range(-0.008, 0.012), z - ca, x + ca, y + 0.008, z + sa, x - sa, y, z + ca);
    const col = r.range(0.6, 1.1);
    for (let i = 0; i < 4; i++) { n.push(0, 1, 0); c.push(col, col * 0.95, col * 0.85); }
    u.push(cu, cv, cu + 0.5, cv, cu + 0.5, cv + 0.5, cu, cv + 0.5);
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx);
  return g;
}

// 配置のリストを区画ごとの InstancedMesh にする
export class Scatter {
  constructor(cell = 24) { this.cell = cell; this.map = new Map(); this.near = []; }
  add(key, geo, mat, x, y, z, ry = 0, s = 1, { rx = 0, rz = 0, sy, tint, cast = true, receive = true, depth, range = 0 } = {}) {
    const k = key + '|' + Math.floor(x / this.cell) + '|' + Math.floor(z / this.cell);
    let e = this.map.get(k); if (!e) this.map.set(k, e = { geo, mat, cast, receive, depth, range, list: [] });
    e.list.push([x, y, z, ry, s, rx, rz, sy || s, tint]);
  }
  build(parent) {
    const d = new THREE.Object3D(), col = new THREE.Color();
    for (const e of this.map.values()) {
      const mesh = new THREE.InstancedMesh(e.geo, e.mat, e.list.length);
      let cx = 0, cz = 0;
      e.list.forEach((it, i) => {
        const [x, y, z, ry, s, rx, rz, sy, tint] = it;
        d.position.set(x, y, z); d.rotation.set(rx, ry, rz, 'YXZ'); d.scale.set(s, sy, s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
        cx += x; cz += z;
        if (tint !== undefined) mesh.setColorAt(i, col.setScalar(tint));
      });
      mesh.castShadow = e.cast; mesh.receiveShadow = e.receive;
      if (e.depth) mesh.customDepthMaterial = e.depth;
      mesh.computeBoundingSphere();
      parent.add(mesh);
      if (e.range) this.near.push({ mesh, x: cx / e.list.length, z: cz / e.list.length, range: e.range });
    }
    this.map.clear();
  }
  update(cam) { for (const n of this.near) n.mesh.visible = Math.hypot(cam.position.x - n.x, cam.position.z - n.z) < n.range; }
}
