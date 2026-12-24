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
let pixelRatio = Math.min(devicePixelRatio || 1, LITE ? 1.7 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.setClearColor(0xfefefe, 1);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
/* 毛の層は画面の透明度まで書きかえるので、描いたあとに透明度だけ 1 にもどす */
function draw() {
  renderer.render(scene, camera);
  const gl = renderer.getContext();
  gl.colorMask(false, false, false, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  renderer.state.reset();
}
scene.background = new THREE.Color(0xfefefe);
const camera = new THREE.PerspectiveCamera(18, 1, .1, 400);
