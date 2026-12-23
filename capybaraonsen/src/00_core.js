import * as THREE from 'three';
const DEV = location.hash.includes('dev');
const $ = s => document.querySelector(s);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, PI = Math.PI;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let _seed = 20261223;
const rnd = () => { _seed = (_seed * 1664525 + 1013904223) >>> 0; return _seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const rand = (a, b) => a + (b - a) * Math.random();   // 動き用（毎回ちがう）
function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(ix, iy), hash2(ix + 1, iy), u), lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), u), v); }
const fbm = (x, y) => vnoise(x, y) * .55 + vnoise(x * 2.1 + 7, y * 2.1 + 3) * .3 + vnoise(x * 4.3 + 1, y * 4.3 + 9) * .15;

const MOBILE = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900;
const Q = { pr: Math.min(devicePixelRatio || 1, MOBILE ? 1.6 : 2), maxPx: MOBILE ? 1.4e6 : 2.8e6, shadow: MOBILE ? 1024 : 2048,
  shells: MOBILE ? 2 : 4, mirror: MOBILE ? .4 : .55, density: MOBILE ? .6 : 1, msaa: MOBILE ? 2 : 4, scale: 1 };

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(new THREE.Color(0x9aa57e).convertSRGBToLinear(), .019);
const camera = new THREE.PerspectiveCamera(38, 1, .15, 220);
const U = { time: { value: 0 }, camCut: { value: 0 }, sun: { value: V3(-.55, .62, -.42).normalize() } };
const LAYER_FX = 1;   // 水と湯気（映り込みと不透明パスには出さない）

/* ---------- 池の形（メートル） ---------- */
const POOL = { rx: 4.3, rz: 3.05 };
function poolWobble(a) { return 1 + .075 * Math.sin(3 * a + 1.1) + .05 * Math.sin(5 * a + 2.4) + .025 * Math.sin(9 * a); }
function poolSDF(x, z) { const a = Math.atan2(z / POOL.rz, x / POOL.rx), l = Math.hypot(x / POOL.rx, z / POOL.rz);
  return (l - poolWobble(a)) * lerp(POOL.rx, POOL.rz, Math.abs(Math.sin(a))); }
function poolEdge(a, off = 0) { const w = poolWobble(a), c = Math.cos(a), s = Math.sin(a);
  return [c * (POOL.rx * w + off), s * (POOL.rz * w + off)]; }
const DECK = { x0: 4.05, x1: 7.4, z0: -.55, z1: 2.35, y: .3 };
function groundHeight(x, z) {
  const d = poolSDF(x, z);
  if (d < -.0) return lerp(-.52, -.98, smooth(0, -1.7, d)) + (vnoise(x * 3, z * 3) - .5) * .07;
  const rim = lerp(-.52, .1, smooth(0, .55, d));
  const hill = smooth(5.5, 17, -z) * 3.2 + smooth(8, 20, Math.abs(x)) * 2.2;
  return rim + (fbm(x * .5 + 11, z * .5) - .5) * .34 * smooth(.4, 2.2, d) + hill * smooth(.6, 3, d);
}
