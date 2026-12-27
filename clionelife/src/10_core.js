import * as THREE from 'three';
/* ================= 共通の道具（MENDACO LIFE から流用） ================= */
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
function seeded(s) { return (a = 1, b) => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; const r = ((t ^ t >>> 14) >>> 0) / 4294967296; return b === undefined ? r * a : a + r * (b - a); }; }
function vnoise(x, y, z) {
  const h = (i, j, k) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1442695041) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  return lerp(lerp(lerp(h(i, j, k), h(i + 1, j, k), u), lerp(h(i, j + 1, k), h(i + 1, j + 1, k), u), v),
              lerp(lerp(h(i, j, k + 1), h(i + 1, j, k + 1), u), lerp(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w);
}

/* 原画（1672×941）と同じ見え方をするカメラ。画素と距離から世界の位置を逆算する */
const REF = { w: 1672, h: 941, fov: 32, camY: 1.9, camZ: 9 };
REF.f = REF.h / 2 / Math.tan(REF.fov * Math.PI / 360);
const fromPix = (u, v, d) => V3((u - REF.w / 2) * d / REF.f, REF.camY - (v - REF.h / 2) * d / REF.f, REF.camZ - d);
/* 海の広さ */
const SEA = { r: 12.5, cz: -3, top: 6.9 };

const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
THREE.ColorManagement.enabled = false;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(REF.fov, 1, .15, 200);
/* すべての材質で共有する値（水の色は明るさの切替で書きかえる） */
const U = {
  uTime: { value: 0 }, uPx: { value: 1000 },
  uWTop: { value: V3() }, uWMid: { value: V3() }, uWLow: { value: V3() }, uSunCol: { value: V3() },
  uLight: { value: V3(1, 1, 1) }, uShade: { value: V3(1, 1, 1) }, uFogK: { value: .04 }, uFogS: { value: 7.2 }, uCaus: { value: 1 },
};
const GLSL_COMMON = `
uniform float uTime, uFogK, uFogS, uCaus; uniform vec3 uWTop, uWMid, uWLow, uSunCol, uLight, uShade;
const vec3 SUNDIR = vec3(.03, .345, -.938);
float h3(vec3 p){ p = fract(p * .3183099 + vec3(.71,.113,.419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }
/* その向きの水の色：下は白くかすみ、正面は深い青、上は水面の明るさ */
vec3 waterColor(vec3 d){
  vec3 c = mix(uWLow, uWMid, smoothstep(-.17, .035, d.y));
  c = mix(uWMid * vec3(.72, .84, .94), c, smoothstep(-.60, -.20, d.y));      // 見おろすと、深い青
  c = mix(c, uWTop, smoothstep(.07, .34, d.y));
  float s = max(dot(d, normalize(SUNDIR)), 0.);
  c *= 1. - .25 * smoothstep(.10, .52, abs(d.x)) * smoothstep(-.20, .06, d.y);      // 左右は、少し深い青
  c += uSunCol * (pow(s, 170.) * .60 + pow(s, 36.) * .17 + pow(s, 7.) * .035);
  return c;
}
/* 水の底にゆれる光の網目 */
float caustic(vec3 w){
  vec2 p = w.xz * 1.35 + vec2(w.y * .4, w.y * .2);
  float t = uTime * .42;
  vec2 q = p + vec2(sin(p.y * 1.3 + t * 1.3), sin(p.x * 1.1 - t)) * .55;
  float a = 1. - abs(vn(vec3(q, t)) * 2. - 1.);
  float b = 1. - abs(vn(vec3(q * 1.9 + 7., t * 1.35)) * 2. - 1.);
  return pow(clamp(a * b, 0., 1.), 4.) * 1.6 * uCaus;
}
/* 距離で水の色にとける（遠いほどコントラストが下がる） */
vec3 fogged(vec3 col, vec3 w){
  vec3 v = w - cameraPosition; float d = length(v);
  float m = max(d - uFogS, 0.) * uFogK;
  /* 物の色は赤から先に消え、青は遠くまで残る。水の色のかぶりは別の速さで重なる */
  return col * exp(-m * vec3(1.75, 1.0, .74)) + waterColor(v / d) * (1. - exp(-m));
}
`;
function mat(vs, fs, uniforms = {}, o = {}) {
  return new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, uniforms), vertexShader: GLSL_COMMON + vs, fragmentShader: GLSL_COMMON + fs, ...o });
}
