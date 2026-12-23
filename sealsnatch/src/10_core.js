import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const DEV = location.hash.includes('dev');
const TOUCH = matchMedia('(pointer:coarse)').matches;
const LITE = TOUCH && Math.min(screen.width, screen.height) < 700;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* 2次のばね：少し行きすぎて戻る、もちもちした重さ */
class Spring {
  constructor(v = 0, f = 2, z = .8) { this.x = v; this.v = 0; this.t = v; this.f = f; this.z = z; }
  step(dt) {
    const w = this.f * Math.PI * 2, n = Math.max(1, Math.ceil(dt * w / .5)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((this.t - this.x) * w * w - this.v * 2 * this.z * w) * h; this.x += this.v * h; }
    return this.x;
  }
  snap(v) { this.x = this.t = v; this.v = 0; }
}

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LITE ? 1.7 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(24, 1, .5, 600);
const envMap = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;

/* 氷の上の明るい光：青い照り返し＋左上前からのやわらかい日差し */
scene.add(new THREE.HemisphereLight(0xf4f6ff, 0xc2cdea, 2.02));
const sun = new THREE.DirectionalLight(0xffead2, 1.62);
sun.position.set(-4, 8, 6);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(LITE ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -4, near: 2, far: 24 });
sun.shadow.radius = 6; sun.shadow.bias = -.0005; sun.shadow.normalBias = .03;
scene.add(sun);
const rim = new THREE.DirectionalLight(0xbfd8ff, .9);
rim.position.set(5, 3, -7); scene.add(rim);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const blobTex = canvasTex(128, 128, g => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(52,86,140,.62)'); gr.addColorStop(.5, 'rgba(62,100,156,.34)'); gr.addColorStop(1, 'rgba(70,110,170,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
function makeBlob(w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .006; m.scale.set(w, d, 1); m.renderOrder = 2; scene.add(m); return m;
}
