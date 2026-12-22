import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapPI = a => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const dampAngle = (a, b, k, dt) => a + wrapPI(b - a) * (1 - Math.exp(-k * dt));
const store = {
  get(k, d) { try { const v = localStorage.getItem('pb_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('pb_' + k, JSON.stringify(v)); } catch (e) { /* 保存できなくても遊べる */ } }
};
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && innerWidth < 1100);
const qualityPref = store.get('quality', 'auto'); // auto | high | low
const HIGH = qualityPref === 'high' || (qualityPref === 'auto' && !isTouch);

/* ---------------- renderer ---------------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, HIGH ? 1.75 : 1.35));
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xbcdcf5, .0029);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .2, 2500);
function onResize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < .8 ? 70 : camera.aspect < 1.2 ? 62 : 55;
  camera.updateProjectionMatrix();
}
addEventListener('resize', onResize); onResize();

/* ---------------- ノイズとテクスチャ ---------------- */
function hash2(x, y, s) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function vnoise(x, y, period = 0, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const w = v => period ? ((v % period) + period) % period : v;
  const a = hash2(w(ix), w(iy), seed), b = hash2(w(ix + 1), w(iy), seed), c = hash2(w(ix), w(iy + 1), seed), d = hash2(w(ix + 1), w(iy + 1), seed);
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x, y, oct = 4, period = 0, seed = 0) {
  let v = 0, a = .5, f = 1;
  for (let i = 0; i < oct; i++) { v += a * vnoise(x * f, y * f, period * f, seed + i * 17); f *= 2; a *= .5; }
  return v;
}
function canvasTex(size, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function normalTex(size, height, strength) {
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = height(x / size, y / size);
  return canvasTex(size, g => {
    const img = g.createImageData(size, size), d = img.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const L = H[y * size + (x + size - 1) % size], R = H[y * size + (x + 1) % size];
      const U = H[((y + size - 1) % size) * size + x], D = H[((y + 1) % size) * size + x];
      let nx = (L - R) * strength, ny = (D - U) * strength, nz = 1; const l = Math.hypot(nx, ny, nz);
      const i = (y * size + x) * 4;
      d[i] = (nx / l * .5 + .5) * 255; d[i + 1] = (ny / l * .5 + .5) * 255; d[i + 2] = (nz / l * .5 + .5) * 255; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, { srgb: false });
}

/* 雪は場所ごとに 3 種類の質感：粉雪・踏みかためた雪・風紋 */
const NRM = {
  powder: normalTex(256, (u, v) => fbm(u * 8, v * 8, 4, 8, 1) * 1.0 + fbm(u * 48, v * 48, 2, 48, 2) * .22, 3.2),
  packed: normalTex(256, (u, v) => fbm(u * 5, v * 5, 3, 5, 3) * .7 + vnoise(u * 90, v * 90, 90, 4) * .07, 2.4),
  ripple: normalTex(256, (u, v) => Math.sin((v * 9 + fbm(u * 4, v * 4, 3, 4, 5) * 2.2) * Math.PI * 2) * .14 + fbm(u * 30, v * 30, 2, 30, 6) * .2, 3.0),
  ice: normalTex(256, (u, v) => fbm(u * 4, v * 4, 3, 4, 8) * .8 + fbm(u * 20, v * 20, 2, 20, 9) * .08, 2.0),
  feather: normalTex(256, (u, v) => {
    const a = vnoise(u * 96, v * 40, 0, 11), b = vnoise(u * 40 + a * 1.5, v * 96, 0, 12);
    return a * .55 + b * .35;
  }, 2.2)
};

/* 氷の内側のひび・白いすじ（色テクスチャ） */
const ICE_TEX = canvasTex(512, (g, s) => {
  const img = g.createImageData(s, s), d = img.data;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const u = x / s, v = y / s;
    const n = fbm(u * 5, v * 5, 4, 5, 21), m = fbm(u * 11, v * 11, 3, 11, 22);
    const vein = Math.pow(clamp(1 - Math.abs(n - .5) * 9, 0, 1), 3);
    const cloud = smooth(.45, .8, m);
    const i = (y * s + x) * 4;
    d[i] = clamp(118 + cloud * 74 + vein * 110, 0, 255);
    d[i + 1] = clamp(190 + cloud * 44 + vein * 60, 0, 255);
    d[i + 2] = clamp(232 + cloud * 18 + vein * 25, 0, 255);
    d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
});

const softDot = canvasTex(64, g => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.55, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}, { repeat: false });

/* ジオメトリの UV を世界の大きさに合わせる（面の向きで投影） */
function worldUV(geo, scale = .25) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) * scale, p.getZ(i) * scale);
    else if (ax >= az) uv.setXY(i, p.getZ(i) * scale, p.getY(i) * scale);
    else uv.setXY(i, p.getX(i) * scale, p.getY(i) * scale);
  }
  uv.needsUpdate = true;
  return geo;
}
