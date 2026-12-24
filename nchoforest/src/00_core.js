import * as THREE from 'three';
const DEV = location.hash.includes('dev');
const $ = s => document.querySelector(s);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, PI = Math.PI;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let _seed = 20261224;
const rnd = () => { _seed = (_seed * 1664525 + 1013904223) >>> 0; return _seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const rand = (a, b) => a + (b - a) * Math.random();   // 動き用（毎回ちがう）
function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(ix, iy), hash2(ix + 1, iy), u), lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), u), v); }
const fbm = (x, y) => vnoise(x, y) * .55 + vnoise(x * 2.1 + 7, y * 2.1 + 3) * .3 + vnoise(x * 4.3 + 1, y * 4.3 + 9) * .15;

const MOBILE = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900;
const Q = { pr: Math.min(devicePixelRatio || 1, MOBILE ? 1.6 : 2), maxPx: MOBILE ? 1.3e6 : 2.6e6, shadow: MOBILE ? 1024 : 2048,
  density: MOBILE ? .55 : 1, msaa: MOBILE ? 2 : 4, scale: 1 };

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x9fb09a, .028);
const camera = new THREE.PerspectiveCamera(36, 1, .1, 200);
/* 天気と時間で動く値は、すべてここに集める（全材質が同じものを参照する） */
const U = { time: { value: 0 }, camCut: { value: 0 }, sun: { value: V3(.45, .72, .52).normalize() },
  dapple: { value: 1 }, wet: { value: 0 }, sunCol: { value: new THREE.Color(1, .93, .8) }, amb: { value: new THREE.Color(1, 1, 1) } };

/* ---------- 地形（1 単位 ≒ けしごむの背の 7 割。んちょめちょぽは消しゴムくらい） ---------- */
const PUDDLE = { x: -3.5, z: 1.9, r: 1.55, level: -.07 };
function puddleD(x, z) { const a = Math.atan2(z - PUDDLE.z, x - PUDDLE.x);
  return Math.hypot(x - PUDDLE.x, (z - PUDDLE.z) * 1.18) - PUDDLE.r * (1 + .12 * Math.sin(3 * a + 1) + .06 * Math.sin(5 * a)); }
/* 潜れるやわらかい土の場所 */
const SOFT = [[1.5, 2.4, 1.15], [-1.3, -1.2, 1.0], [3.0, -1.8, 1.05], [-.4, 3.9, .95], [-4.4, -1.4, .9]];
function softAt(x, z) { let k = 0; for (const [sx, sz, r] of SOFT) k = Math.max(k, 1 - smooth(r * .6, r * 1.25, Math.hypot(x - sx, z - sz))); return k; }
function groundHeight(x, z) {
  const rad = Math.hypot(x, z * 1.05);
  let h = (fbm(x * .42 + 3, z * .42) - .5) * .34 + (vnoise(x * 1.7, z * 1.7 + 5) - .5) * .07;
  h *= 1 - softAt(x, z) * .75;
  h += smooth(6.5, 13, rad) * 1.5 + smooth(13, 24, rad) * 2.2;          // 外側はゆるい土手
  const d = puddleD(x, z);
  if (d < .5) h = lerp(h, lerp(-.34, .01, smooth(-1.0, .15, d)), 1 - smooth(.0, .5, d));
  return h;
}
