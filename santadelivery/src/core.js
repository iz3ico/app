import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let R = mulberry32(1225);
const rnd = (a = 1, b) => b === undefined ? R() * a : a + R() * (b - a);
const pick = a => a[Math.floor(R() * a.length)];
const COARSE = matchMedia('(pointer:coarse)').matches;
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

/* ---------- renderer ---------- */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x2b3568, 120, 560);
const camera = new THREE.PerspectiveCamera(62, 1, 0.4, 2000);

const Q = { pr: Math.min(devicePixelRatio || 1, COARSE ? 1.5 : 1.75), bloom: true };
let composer, bloom;
function initPost() {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.5, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  resize();
}
function resize() {
  const w = innerWidth || 1, h = innerHeight || 1;
  renderer.setPixelRatio(Q.pr); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w / h < 0.8 ? 82 : w / h < 1.3 ? 70 : 60; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(Q.pr); composer.setSize(w, h); }
}
addEventListener('resize', resize);
function render() { if (Q.bloom) composer.render(); else renderer.render(scene, camera); }

/* ---------- geometry helpers (DELIVERY CHAOS の部品を流用) ---------- */
const BASE = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  cyl16: new THREE.CylinderGeometry(1, 1, 1, 18),
  cone8: new THREE.ConeGeometry(1, 1, 8),
  cone5: new THREE.ConeGeometry(1, 1, 6),
  sph: new THREE.SphereGeometry(1, 20, 14),
  sphLo: new THREE.SphereGeometry(1, 8, 6),
  ico: new THREE.IcosahedronGeometry(1, 0),
};
const _eu = new THREE.Euler(), _q = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _col = new THREE.Color();
function part(base, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) {
  _eu.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_eu);
  _m4.compose(_va.set(x, y, z), _q, _vb.set(sx, sy, sz));
  let g = base.index ? base.clone() : base.clone();
  g.applyMatrix4(_m4);
  if (!g.index) { const n = g.attributes.position.count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); }
  _col.set(color);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = _col.r; c[i * 3 + 1] = _col.g; c[i * 3 + 2] = _col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
  g.clearGroups();
  return g;
}
class Acc {
  constructor() { this.l = []; }
  put(base, c, x, y, z, sx, sy, sz, ry, rx, rz) { this.l.push(part(base, c, x, y, z, sx, sy, sz, ry, rx, rz)); return this; }
  add(g) { this.l.push(g); return this; }
  box(c, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) { return this.put(BASE.box, c, x, y, z, w, h, d, ry, rx, rz); }
  cyl(c, x, y, z, r, h, seg = 8, rx = 0, rz = 0) { return this.put(seg > 8 ? BASE.cyl16 : BASE.cyl8, c, x, y, z, r, h, r, 0, rx, rz); }
  cone(c, x, y, z, r, h, ry = 0) { return this.put(BASE.cone8, c, x, y, z, r, h, r, ry); }
  sph(c, x, y, z, rx, ry = rx, rz = rx, lo = true) { return this.put(lo ? BASE.sphLo : BASE.sph, c, x, y, z, rx, ry, rz); }
  geo() { if (!this.l.length) return null; const g = mergeGeometries(this.l, false); this.l.forEach(x => x.dispose()); this.l = []; return g; }
  mesh(mat, cast = true, recv = true) { const g = this.geo(); if (!g) return null; g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = recv; return m; }
}
/* 原画のような丸みのある低ポリ用の形 */
function tube(points, r, color, seg = 40, rad = 8, taper = null) {
  const cv = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(cv, seg, r, rad, false);
  if (taper) {
    const p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) { cv.getPointAt(i / seg, c); const s = taper(i / seg); for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(s).add(c); p.setXYZ(k, v.x, v.y, v.z); } }
  }
  const out = part(g, color); g.dispose(); return out;
}
function lathe(profile, color, x = 0, y = 0, z = 0, seg = 16, sx = 1, sz = 1) {
  const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p[0], p[1])), seg);
  const out = part(g, color, x, y, z, sx, 1, sz); g.dispose(); return out;
}
function capsule(a, b, r, color, r2 = r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const g = new THREE.CapsuleGeometry(r, L, 4, 12);
  if (r2 !== r) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = clamp(p.getY(i) / Math.max(L, .001) + .5, 0, 1), s = lerp(1, r2 / r, t); p.setXYZ(i, p.getX(i) * s, p.getY(i), p.getZ(i) * s); } g.computeVertexNormals(); }
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.applyQuaternion(q); const m = A.add(B).multiplyScalar(.5);
  const out = part(g, color, m.x, m.y, m.z); g.dispose(); return out;
}

function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function canvasTex(c, rep = 1) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; return t; }
function glowTex() { const [c, g] = mkCanvas(64, 64); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

/* ---------- audio: すべて WebAudio 合成 ---------- */
const AUD = { ctx: null, on: store.get('sdc_sound', true), playing: false };
function audInit() {
  if (AUD.ctx) { if (AUD.ctx.state === 'suspended') AUD.ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  const x = AUD.ctx = new C();
  const comp = x.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  AUD.master = x.createGain(); AUD.master.gain.value = AUD.on ? .85 : 0; AUD.master.connect(comp); comp.connect(x.destination);
  AUD.sfx = x.createGain(); AUD.sfx.gain.value = .85; AUD.sfx.connect(AUD.master);
  AUD.mus = x.createGain(); AUD.mus.gain.value = .3; AUD.mus.connect(AUD.master);
  const nb = x.createBuffer(1, x.sampleRate * 1.5, x.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AUD.nbuf = nb;
  const s = x.createBufferSource(); s.buffer = nb; s.loop = true; const f = x.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .5;
  AUD.wind = x.createGain(); AUD.wind.gain.value = .05; s.connect(f); f.connect(AUD.wind); AUD.wind.connect(AUD.sfx); s.start(); AUD.windF = f;
}
function audMute(on) { AUD.on = on; store.set('sdc_sound', on); if (AUD.master) AUD.master.gain.setTargetAtTime(on ? .85 : 0, AUD.ctx.currentTime, .05); }
function tone(f, dur, type = 'sine', vol = .3, f2 = null, delay = 0, dest = null, att = .005) {
  const x = AUD.ctx; if (!x) return; const t = x.currentTime + delay, o = x.createOscillator(), g = x.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(dest || AUD.sfx); o.start(t); o.stop(t + dur + .05);
}
function noise(dur, vol = .3, fq = 1200, type = 'lowpass', delay = 0, q = .7, fq2 = null, dest = null) {
  const x = AUD.ctx; if (!x) return; const t = x.currentTime + delay, s = x.createBufferSource(); s.buffer = AUD.nbuf; s.loop = true;
  const f = x.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(fq, t); if (fq2) f.frequency.exponentialRampToValueAtTime(fq2, t + dur); f.Q.value = q;
  const g = x.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest || AUD.sfx); s.start(t, Math.random()); s.stop(t + dur + .05);
}
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function jingle(vol = .08, delay = 0, dest = null) { for (let i = 0; i < 3; i++) { noise(.09, vol * 1.6, 7600 + Math.random() * 900, 'bandpass', delay + i * .018, 9, null, dest); tone(4200 + Math.random() * 900, .08, 'square', vol * .09, null, delay + i * .013, dest); } }
const SFX = {
  throw() { noise(.22, .22, 500, 'bandpass', 0, 1.2, 2600); tone(300, .16, 'sine', .12, 640); },
  success(c) { const b = 72 + Math.min(c, 12); [0, 4, 7, 12].forEach((n, i) => tone(midi(b + n), .22, 'triangle', .24, null, i * .055)); jingle(.16, .05); noise(.3, .18, 300, 'lowpass'); },
  boing() { tone(190, .34, 'sine', .34, 520); tone(380, .2, 'triangle', .12, 90, .1); },
  poof() { noise(.3, .2, 900, 'lowpass', 0, .7, 120); },
  sad() { [58, 57, 56].forEach((n, i) => tone(midi(n), .26, 'sawtooth', .07, null, i * .2)); tone(midi(55), .6, 'sawtooth', .08, midi(52), .6); },
  hoho() { [0, .27, .54].forEach((d, i) => { tone(170 - i * 16, .2, 'sawtooth', .16, 105 - i * 10, d); noise(.18, .06, 500, 'bandpass', d, 3); }); },
  dash() { noise(1.3, .3, 200, 'bandpass', 0, .8, 2400); for (let i = 0; i < 10; i++) jingle(.14, i * .09); tone(160, .5, 'sawtooth', .1, 420); },
  firework() { for (let k = 0; k < 3; k++) { tone(500, .3, 'sine', .06, 1500, k * .22); noise(.5, .24, 1800, 'lowpass', .3 + k * .22, .6, 200); } },
  tick() { tone(1200, .07, 'square', .1); },
  click() { tone(660, .08, 'square', .1); tone(990, .1, 'square', .08, null, .05); },
  end() { [72, 76, 79, 84, 79, 84].forEach((n, i) => tone(midi(n), .3, 'triangle', .26, null, i * .13)); jingle(.2, .8); },
};
/* 自作の32小節ループ（鈴・ベース・メロディ） */
const MEL = [76, 0, 79, 76, 72, 0, 74, 76, 77, 0, 81, 77, 74, 0, 0, 0, 74, 0, 77, 74, 71, 0, 72, 74, 76, 0, 79, 84, 79, 0, 0, 0,
  76, 0, 79, 76, 72, 0, 74, 76, 77, 81, 84, 0, 81, 77, 74, 0, 79, 0, 79, 81, 79, 77, 74, 71, 72, 0, 76, 0, 72, 0, 0, 0];
const BASS = [48, 48, 53, 53, 55, 55, 48, 55, 48, 48, 53, 53, 55, 55, 48, 48];
let musT = 0, musI = 0;
function musicUpdate(fast) {
  const x = AUD.ctx; if (!x || !AUD.playing) return;
  const step = fast ? .17 : .2;
  if (musT < x.currentTime) musT = x.currentTime + .05;
  while (musT < x.currentTime + .25) {
    const d = musT - x.currentTime, n = MEL[musI % MEL.length];
    if (n) { tone(midi(n), .34, 'triangle', .2, null, d, AUD.mus); tone(midi(n + 12), .18, 'sine', .07, null, d, AUD.mus); }
    if (musI % 4 === 0) tone(midi(BASS[(musI / 4) % BASS.length]), .5, 'sine', .34, null, d, AUD.mus);
    if (musI % 4 === 2) tone(midi(BASS[Math.floor(musI / 4) % BASS.length] + 12), .2, 'triangle', .14, null, d, AUD.mus);
    if (musI % 2 === 0) jingle(.07, d, AUD.mus);
    musI++; musT += step;
  }
}
