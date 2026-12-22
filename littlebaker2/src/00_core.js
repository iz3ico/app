import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;
const $ = id => document.getElementById(id);
const DEV = location.hash.includes('dev');
const TOUCH = matchMedia('(pointer:coarse)').matches;

function RNG(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function h3(x, y, z) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vn3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = lerp(lerp(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), lerp(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx), fy);
  const b = lerp(lerp(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), lerp(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx), fy);
  return lerp(a, b, fz);
}
const fbm3 = (x, y, z) => (vn3(x, y, z) * 0.57 + vn3(x * 2.1 + 5.2, y * 2.1, z * 2.1) * 0.29 + vn3(x * 4.3, y * 4.3 + 1.7, z * 4.3) * 0.14) * 2 - 1;

// ---------- periodic 3D noise texture (bread skin, dough, skin) ----------
function makeNoise3D(N = 64) {
  const data = new Uint8Array(N * N * N * 4);
  const per = (p) => (x, y, z) => h3(((x % p) + p) % p, ((y % p) + p) % p + 17 * p, ((z % p) + p) % p + 31 * p);
  const vnp = (x, y, z, p) => {
    const h = per(p);
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    let fx = x - ix, fy = y - iy, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    return lerp(
      lerp(lerp(h(ix, iy, iz), h(ix + 1, iy, iz), fx), lerp(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), fx), fy),
      lerp(lerp(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), fx), lerp(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), fx), fy), fz);
  };
  const P = 8;
  const pts = [];
  const hp = per(P);
  for (let z = 0; z < P; z++) for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) pts.push([hp(x, y, z), hp(x + 3, y + 1, z), hp(x, y + 5, z + 2)]);
  const at = (x, y, z) => pts[(((z % P) + P) % P) * P * P + (((y % P) + P) % P) * P + (((x % P) + P) % P)];
  let i = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, w = z / N;
    const f = vnp(u * 4, v * 4, w * 4, 4) * 0.55 + vnp(u * 8, v * 8, w * 8, 8) * 0.3 + vnp(u * 16, v * 16, w * 16, 16) * 0.15;
    const cx = u * P, cy = v * P, cz = w * P, ix = Math.floor(cx), iy = Math.floor(cy), iz = Math.floor(cz);
    let f1 = 9, f2 = 9;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const q = at(ix + dx, iy + dy, iz + dz);
      const ex = ix + dx + q[0] - cx, ey = iy + dy + q[1] - cy, ez = iz + dz + q[2] - cz;
      const d = ex * ex + ey * ey + ez * ez;
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    data[i++] = f * 255;
    data[i++] = clamp(Math.sqrt(f1)) * 255;
    data[i++] = vnp(u * 32, v * 32, w * 32, 32) * 255;
    data[i++] = clamp(Math.sqrt(f2) - Math.sqrt(f1)) * 255;
  }
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
const NOISE3 = makeNoise3D();

// ---------- renderer / scene / camera ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
let DPR = Math.min(devicePixelRatio || 1, TOUCH ? 1.8 : 2);
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a1a10);
const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 80);

function makeEnv() {
  const es = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p; void main(){float h=normalize(p).y; vec3 c=mix(vec3(.22,.12,.07),vec3(.62,.47,.33),smoothstep(-.3,.25,h)); c=mix(c,vec3(.55,.52,.52),smoothstep(.3,1.,h)); gl_FragColor=vec4(c,1.);}'
  }));
  es.add(sky);
  const panel = (w, h, x, y, z, col, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m);
  };
  panel(9, 7, -12, 8, 2, 0xffe2b8, 5.5);
  panel(5, 5, 11, 7, 6, 0xcfe0ff, 1.6);
  panel(12, 3, 0, 14, -6, 0xfff1dc, 1.8);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(es, 0.03);
  pm.dispose();
  return rt.texture;
}
scene.environment = makeEnv();

const sun = new THREE.DirectionalLight(0xffd4a0, 2.5);
sun.position.set(-6, 8.5, 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 2, far: 22 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.018; sun.shadow.radius = 4;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xfff0dc, 0x7a4a2a, 0.55));
const fill = new THREE.DirectionalLight(0xbfd4ff, 0.35);
fill.position.set(6, 4, 5); scene.add(fill);

// ---------- camera views ----------
const VIEW = {
  title: { t: V3(0, 0.1, -0.5), pitch: 0.70, yaw: 0, w: 2.9, h: 2.7, fov: 40 },
  pantry: { t: V3(0, 0.2, -0.75), pitch: 0.80, yaw: 0, w: 2.75, h: 2.5, fov: 40 },
  bowl: { t: V3(0, 0.35, 0.15), pitch: 0.95, yaw: 0, w: 1.55, h: 1.6, fov: 38 },
  work: { t: V3(0, 0.15, 0.15), pitch: 0.90, yaw: 0, w: 2.15, h: 1.85, fov: 38 },
  oven: { t: V3(0, 1.22, -4.6), pitch: 0.13, yaw: 0, w: 1.8, h: 1.5, fov: 38 },
  inspect: { t: V3(0, 0.55, 0.3), pitch: 0.55, yaw: 0, w: 1.35, h: 1.15, fov: 34 },
};
const cam = { t: V3(), pitch: 0.9, yaw: 0, dist: 10, fov: 38, goal: VIEW.title, zoom: 1, lookX: 0, lookY: 0, speed: 3.2 };
function setView(name, snap) {
  cam.goal = typeof name === 'string' ? VIEW[name] : name;
  if (snap) updateCamera(100);
}
// landscape screens put the HUD in a column on the right (same numbers as the CSS)
const sideW = () => innerWidth / innerHeight >= 1.25 ? Math.min(320, innerWidth * 0.34 + 20) : 0;
function fitDist(g) {
  const asp = (innerWidth - sideW()) / innerHeight;
  const tv = Math.tan(g.fov * Math.PI / 360);
  const usableH = sideW() ? 0.94 : asp < 0.8 ? 0.70 : 0.82;   // leave room for the HUD
  return Math.max(g.h / (tv * usableH), g.w / (tv * asp));
}
function updateCamera(dt) {
  const g = cam.goal, k = 1 - Math.exp(-cam.speed * dt);
  cam.t.lerp(g.t, k);
  cam.pitch += (g.pitch - cam.pitch) * k;
  cam.yaw += (g.yaw - cam.yaw) * k;
  cam.fov += (g.fov - cam.fov) * k;
  const d = fitDist(g) / cam.zoom;
  cam.dist += (d - cam.dist) * k;
  const p = clamp(cam.pitch + cam.lookY, 0.08, 1.45), y = cam.yaw + cam.lookX;
  camera.position.set(
    cam.t.x + Math.sin(y) * Math.cos(p) * cam.dist,
    cam.t.y + Math.sin(p) * cam.dist,
    cam.t.z + Math.cos(y) * Math.cos(p) * cam.dist);
  camera.lookAt(cam.t);
  camera.fov = cam.fov;
  camera.aspect = innerWidth / innerHeight;
  if (sideW()) camera.setViewOffset(innerWidth, innerHeight, sideW() / 2, 0, innerWidth, innerHeight);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
function onResize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', onResize);

// ---------- misc helpers ----------
function canvas2d(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function canvasTexture(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function mesh(geo, mat, x = 0, y = 0, z = 0, parent = scene, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function group(x = 0, y = 0, z = 0, parent = scene) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
function lathe(pts, seg = 48) { return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); }

// tiny tween scheduler
const TWEENS = [];
function tween(dur, fn, ease = true) {
  return new Promise(res => TWEENS.push({ t: 0, dur, fn, res, ease }));
}
const wait = s => tween(s, () => { });
function updateTweens(dt) {
  for (let i = TWEENS.length - 1; i >= 0; i--) {
    const w = TWEENS[i];
    if (!w) continue;
    w.t += dt;
    const k = clamp(w.t / w.dur);
    w.fn(w.ease ? k * k * (3 - 2 * k) : k);
    if (k >= 1) { TWEENS.splice(i, 1); w.res(); }
  }
}
