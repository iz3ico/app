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
const store = {
  get(k, d) { try { const v = localStorage.getItem('shimaenaga_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('shimaenaga_' + k, JSON.stringify(v)); } catch {} },
};

/* 2次のばね。頭やしっぽの動きに、ほんの少し行きすぎてもどる重さを出す */
class Spring {
  constructor(v = 0, f = 2, z = .8) { this.x = v; this.v = 0; this.t = v; this.f = f; this.z = z; }
  step(dt) {
    const w = this.f * Math.PI * 2, n = Math.max(1, Math.ceil(dt * w / .5)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((this.t - this.x) * w * w - this.v * 2 * this.z * w) * h; this.x += this.v * h; }
    return this.x;
  }
}

/* 画質：毛の本数の割合・重ね毛の枚数・仕上げ（ぼけと淡い光）・解像度の上限 */
const QUALITY = {
  high: { label: 'きれい', strands: 1.0, shells: 5, post: true, ratio: 2 },
  mid:  { label: 'ふつう', strands: .65, shells: 4, post: false, ratio: 1.75 },
  low:  { label: 'かるい', strands: .28, shells: 3, post: false, ratio: 1.5 },
};
let qname = store.get('quality', LITE ? 'mid' : 'high');
if (!QUALITY[qname]) qname = 'high';
let Q = QUALITY[qname];

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
let pixelRatio = Math.min(devicePixelRatio || 1, Q.ratio);
renderer.setPixelRatio(pixelRatio);
renderer.setClearColor(new THREE.Color().setRGB(.984, .978, .975, THREE.LinearSRGBColorSpace), 1);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(18, 1, .4, 400);
