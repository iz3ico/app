import * as THREE from 'three';
/* ================= 共通の道具 ================= */
const DEV = location.hash.includes('dev');
const TOUCH = matchMedia('(pointer:coarse)').matches;
const LITE = TOUCH && Math.min(screen.width, screen.height) < 700;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = arr => arr[Math.random() * arr.length | 0];
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/* 景色は毎回おなじ配置になるように、種つきの乱数を使う */
function seeded(s) { return (a = 1, b) => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; const r = ((t ^ t >>> 14) >>> 0) / 4294967296; return b === undefined ? r * a : a + r * (b - a); }; }
function vnoise(x, y, z) {
  const h = (i, j, k) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1442695041) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  return lerp(lerp(lerp(h(i, j, k), h(i + 1, j, k), u), lerp(h(i, j + 1, k), h(i + 1, j + 1, k), u), v),
              lerp(lerp(h(i, j, k + 1), h(i + 1, j, k + 1), u), lerp(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w);
}
class Spring {
  constructor(v = 0, f = 2, z = .8) { this.x = v; this.v = 0; this.t = v; this.f = f; this.z = z; }
  step(dt) {
    const w = this.f * Math.PI * 2, n = Math.max(1, Math.ceil(dt * w / .5)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((this.t - this.x) * w * w - this.v * 2 * this.z * w) * h; this.x += this.v * h; }
    return this.x;
  }
}

/* 水槽の大きさと、原画と同じ見え方をするカメラ（原画 1672×941 の画素から位置を逆算する） */
const TANK = { x0: -9, x1: 9, z0: -8.6, z1: 11.6, y0: -.6, H: 5.25 };
const REF = { w: 1672, h: 941, fov: 32, camY: 1.9, camZ: 9 };
REF.f = REF.h / 2 / Math.tan(REF.fov * Math.PI / 360);
const fromPix = (u, v, d) => V3((u - REF.w / 2) * d / REF.f, REF.camY - (v - REF.h / 2) * d / REF.f, REF.camZ - d);

const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
THREE.ColorManagement.enabled = false;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(REF.fov, 1, .2, 200);
