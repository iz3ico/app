import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ================= core utils (shared with THE LITTLE BAKERY II) =================
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const $ = id => document.getElementById(id);
const sgnpow = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const nextFrame = () => new Promise(r => setTimeout(r, 0));
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function RNG(seed) {
  const r = mulberry32(seed);
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = a => a[Math.floor(r() * a.length)];
  return r;
}
function hash2(ix, iy, seed) { let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; }
function vnoise(x, y, px = 0, py = 0, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const w = (i, p) => p > 0 ? ((i % p) + p) % p : i;
  const a = hash2(w(ix, px), w(iy, py), seed), b = hash2(w(ix + 1, px), w(iy, py), seed);
  const c = hash2(w(ix, px), w(iy + 1, py), seed), d = hash2(w(ix + 1, px), w(iy + 1, py), seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm(x, y, oct = 4, px = 0, py = 0, seed = 0) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f, px ? px * f : 0, py ? py * f : 0, seed + i * 17); n += a; a *= 0.5; f *= 2; }
  return s / n;
}
function h3(x, y, z) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vn3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(ix, iy, iz), h3(ix + 1, iy, iz), sx), l(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), sx), sy),
    l(l(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), sx), l(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), sx), sy), sz);
}
function fbm3(x, y, z, oct = 3) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * vn3(x * f + i * 7.1, y * f + i * 3.3, z * f + i * 5.9); n += a; a *= 0.5; f *= 2; } return s / n; }
function worley(x, y, p, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let f1 = 9, f2 = 9, id = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const cx = ix + dx, cy = iy + dy;
    const wx = p ? ((cx % p) + p) % p : cx, wy = p ? ((cy % p) + p) % p : cy;
    const px = cx + hash2(wx, wy, seed), py = cy + hash2(wx, wy, seed + 91);
    const d = Math.hypot(px - x, py - y);
    if (d < f1) { f2 = f1; f1 = d; id = hash2(wx, wy, seed + 7); } else if (d < f2) f2 = d;
  }
  return [f1, f2, id];
}
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const srgb2lin = c => c < 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
const lin3 = c => [srgb2lin(c[0]), srgb2lin(c[1]), srgb2lin(c[2])];

// ================= settings / quality =================
const IS_TOUCH = matchMedia('(pointer:coarse)').matches;
const SKEY = 'littlebaker_settings', CKEY = 'littlebaker_collection';
const SET = { q: IS_TOUCH ? 'medium' : 'high', bgm: 45, se: 80, sway: 1, snd: 1 };
try { Object.assign(SET, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) { }
const HASH = location.hash;
if (/q=(high|medium|low)/.test(HASH)) SET.q = RegExp.$1;
const DEV = /dev/.test(HASH);
const TIER = SET.q;
const TEXN = TIER === 'low' ? 256 : TIER === 'medium' ? 512 : 1024;
function saveSet() { try { localStorage.setItem(SKEY, JSON.stringify(SET)); } catch (e) { } }
function progress(p, msg) { $('lbi').style.width = Math.round(p * 100) + '%'; if (msg) $('lt').textContent = msg; }

// ================= procedural texture factory =================
function dataTex(data, N, srgb, M = N) {
  const t = new THREE.DataTexture(data, N, M, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  t.needsUpdate = true; return t;
}
// px(u,v,o): o.r,o.g,o.b (sRGB 0..1), o.h height 0..1, o.ro roughness
function makeMaps(N, px, opt = {}) {
  const M = opt.M || N;
  const col = new Uint8Array(N * M * 4), hgt = new Float32Array(N * M), rgh = new Uint8Array(N * M * 4);
  const o = { r: 0, g: 0, b: 0, h: 0, ro: 0.7 };
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    o.ro = 0.7; px((i + 0.5) / N, (j + 0.5) / M, o);
    const k = (j * N + i) * 4;
    col[k] = clamp(o.r) * 255; col[k + 1] = clamp(o.g) * 255; col[k + 2] = clamp(o.b) * 255; col[k + 3] = 255;
    hgt[j * N + i] = o.h; rgh[k] = 255; rgh[k + 1] = clamp(o.ro) * 255; rgh[k + 2] = 0; rgh[k + 3] = 255;
  }
  const nrm = new Uint8Array(N * M * 4), ns = opt.ns ?? 6;
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const il = (i - 1 + N) % N, ir = (i + 1) % N, jd = (j - 1 + M) % M, ju = (j + 1) % M;
    const dx = (hgt[j * N + ir] - hgt[j * N + il]) * ns, dy = (hgt[ju * N + i] - hgt[jd * N + i]) * ns;
    const l = 1 / Math.sqrt(dx * dx + dy * dy + 1), k = (j * N + i) * 4;
    nrm[k] = (-dx * l * 0.5 + 0.5) * 255; nrm[k + 1] = (-dy * l * 0.5 + 0.5) * 255; nrm[k + 2] = (l * 0.5 + 0.5) * 255; nrm[k + 3] = 255;
  }
  return { map: dataTex(col, N, true, M), normal: dataTex(nrm, N, false, M), rough: dataTex(rgh, N, false, M) };
}
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(c, srgb = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

// ================= geometry helpers =================
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function matFrom(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e); _v.set(x, y, z);
  if (typeof s === 'number') _s.set(s, s, s); else _s.set(s[0], s[1], s[2]);
  return _m4.compose(_v, _q, _s);
}
function xform(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { g.applyMatrix4(matFrom(x, y, z, rx, ry, rz, s)); return g; }
// grid surface; poles at i=0 and i=nu are welded by normal averaging
function parametric(nu, nv, fn, o = {}) {
  const W = nv + 1, N = (nu + 1) * W;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), uv = new Float32Array(N * 2);
  const p = { x: 0, y: 0, z: 0, r: 1, g: 1, b: 1, u: 0, v: 0 };
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    p.r = p.g = p.b = 1; p.u = i / nu; p.v = j / nv;
    fn(i / nu, j / nv, p);
    const k = i * W + j;
    pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
    col[k * 3] = p.r; col[k * 3 + 1] = p.g; col[k * 3 + 2] = p.b; uv[k * 2] = p.u; uv[k * 2 + 1] = p.v;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(gridIndex(nu, nv, o.flip));
  if (o.flip == null && o.closed !== false) orientOut(g);
  g.computeVertexNormals(); fixSeams(g, nu, nv, o);
  return g;
}
function gridIndex(nu, nv, flip) {
  const W = nv + 1, idx = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * W + j, b = a + 1, c = a + W, d = c + 1;
    if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  return idx;
}
// flip winding of closed shell if signed volume is negative (prevents the のはら駅 inverted-face bug)
function orientOut(g) {
  const P = g.attributes.position.array, idx = g.index.array; let vol = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    vol += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
  }
  if (vol < 0) { for (let t = 0; t < idx.length; t += 3) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; } g.index.needsUpdate = true; return true; }
  return false;
}
function fixSeams(g, nu, nv, o = {}) {
  const n = g.attributes.normal, P = g.attributes.position, W = nv + 1;
  if (o.seam !== false) for (let i = 0; i <= nu; i++) {
    const a = i * W, b = i * W + nv;
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
  }
  for (const i of [0, nu]) {
    const a = i * W, m = i * W + (nv >> 1);
    if (Math.hypot(P.getX(a) - P.getX(m), P.getY(a) - P.getY(m), P.getZ(a) - P.getZ(m)) < 2e-5) {
      let x = 0, y = 0, z = 0; for (let j = 0; j < W; j++) { x += n.getX(i * W + j); y += n.getY(i * W + j); z += n.getZ(i * W + j); }
      const l = Math.hypot(x, y, z) || 1; for (let j = 0; j < W; j++) n.setXYZ(i * W + j, x / l, y / l, z / l);
    }
  }
  n.needsUpdate = true;
}
function lathe(pts, segN = 32) { return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), segN); }
function colorize(g, c, jitter = 0, seed = 1) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3), r = RNG(seed);
  for (let i = 0; i < n; i++) { const k = 1 + (r() - 0.5) * jitter; a[i * 3] = c[0] * k; a[i * 3 + 1] = c[1] * k; a[i * 3 + 2] = c[2] * k; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
function merge(list) {
  const gs = list.map(g => { g = g.index ? g : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); if (!g.attributes.color) colorize(g, [1, 1, 1]); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g.index ? g : g; });
  const idxd = gs.every(g => g.index), any = gs.some(g => g.index);
  return mergeGeometries(any && !idxd ? gs.map(g => g.index ? g.toNonIndexed() : g) : gs, false);
}
function mesh(g, m, o = {}) { const me = new THREE.Mesh(g, m); me.castShadow = o.cast !== false; me.receiveShadow = o.recv !== false; return me; }
