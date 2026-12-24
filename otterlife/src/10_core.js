import * as THREE from 'three';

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
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* 2次のばね。頭や体の動きに、ほんの少し行きすぎてもどる重さを出す */
class Spring {
  constructor(v = 0, f = 2, z = .8) { this.x = v; this.v = 0; this.t = v; this.f = f; this.z = z; }
  step(dt) {
    const w = this.f * Math.PI * 2, n = Math.max(1, Math.ceil(dt * w / .5)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((this.t - this.x) * w * w - this.v * 2 * this.z * w) * h; this.x += this.v * h; }
    return this.x;
  }
}

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
let pixelRatio = Math.min(devicePixelRatio || 1, LITE ? 1.6 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.setClearColor(0xeef6f6, 1);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(18, 1, .1, 400);
/* 毛の層は画面の透明度まで書きかえるので、描いたあとに透明度だけ 1 にもどす */
function draw() {
  renderer.render(scene, camera);
  const gl = renderer.getContext();
  gl.colorMask(false, false, false, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  renderer.state.reset();
}

/* どの材質も同じ時刻・色あい・空気の色を見る */
const G = {
  uTime: { value: 0 },
  uTint: { value: new THREE.Vector3(1, 1, 1) },
  uAir: { value: new THREE.Vector3(.90, .945, .95) },
  uFogA: { value: 24 }, uFogB: { value: 70 },
  uWaterCol: { value: new THREE.Vector3(.56, .79, .80) },
};

/* ---- 池の形：s < 0 が水の中。JS と GLSL で同じ式を使う ---- */
function pondS(x, z) {
  const px = x / 1.28, pz = z + 9.6, a = Math.atan2(pz, px);
  return Math.hypot(px, pz) - (8.1 + .55 * Math.sin(a * 3 + 1.7) + .3 * Math.sin(a * 5 + .4) + .18 * Math.sin(a * 9 + 2));
}
function groundY(x, z) {
  const s = pondS(x, z);
  if (s < 0) return -Math.min(1.3, -s * .55);
  return smooth(0, .7, s) * .10 + smooth(6, 16, s) * 1.6 + Math.sin(x * .9 + z * .4) * Math.sin(z * .7 - x * .3) * .035 * smooth(1.6, 3.5, s);
}
const waveY = (x, z, t) => .014 * Math.sin(x * 1.7 + t * 1.3) + .012 * Math.sin(z * 2.1 - t * 1.05) + .008 * Math.sin((x + z) * 3.3 + t * 2.1);
const GLSL_POND = `
float pondS(vec2 p){ vec2 q = vec2(p.x / 1.28, p.y + 9.6); float a = atan(q.y, q.x);
  return length(q) - (8.1 + .55 * sin(a * 3. + 1.7) + .3 * sin(a * 5. + .4) + .18 * sin(a * 9. + 2.)); }
float waveY(vec2 p, float t){ return .014 * sin(p.x * 1.7 + t * 1.3) + .012 * sin(p.y * 2.1 - t * 1.05) + .008 * sin((p.x + p.y) * 3.3 + t * 2.1); }
`;
const GLSL_NOISE = `
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
`;
