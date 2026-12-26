// 材質の棚。テクスチャはコードで描く（一部 CC0：ambientCG Plaster002）
import * as THREE from 'three';
import { rng } from './util.js';
const cache = new Map();
export let maxAniso = 4;
export const setAniso = v => { maxAniso = v; };
export function canvasTex(w, h, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; t.userData.canvas = c; return t;
}
function speckle(g, w, h, n, a, b, s = 2, r = rng(5)) { for (let i = 0; i < n; i++) { const v = a + r() * (b - a) | 0; g.fillStyle = `rgba(${v},${v},${v},${.25 + r() * .5})`; g.fillRect(r() * w, r() * h, s * r() + 1, s * r() + 1); } }
function normalFrom(src, strength) {
  const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data;
  return canvasTex(w, h, g => { const out = g.createImageData(w, h), H = (x, y) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let nx = (H(x - 1, y) - H(x + 1, y)) * strength, ny = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4; out.data[i] = (nx / l * .5 + .5) * 255; out.data[i + 1] = (ny / l * .5 + .5) * 255; out.data[i + 2] = (1 / l * .5 + .5) * 255; out.data[i + 3] = 255; }
    g.putImageData(out, 0, 0); }, { srgb: false });
}
const bumps = {
  asphalt: () => { const t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, 40, 220, 2.5); }, { srgb: false }); return normalFrom(t.userData.canvas, 2.2); },
  fabric: () => { const t = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 4) { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(i, 0, 2, h); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, i, w, 2); } speckle(g, w, h, 1200, 40, 220, 1.5); }, { srgb: false }); return normalFrom(t.userData.canvas, 1.4); },
  grain: () => { const t = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2500, 90, 170, 2); }, { srgb: false }); return normalFrom(t.userData.canvas, 1.1); },
  brush: () => { const r = rng(9), t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { const v = 80 + r() * 100 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * w, r() * h, 20 + r() * 80, 1); } }, { srgb: false }); return normalFrom(t.userData.canvas, .7); },
};
const bumpCache = {};
export const bump = k => bumpCache[k] ||= bumps[k]();
const colorTex = {
  asphalt: () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#4a4c50'; g.fillRect(0, 0, w, h); speckle(g, w, h, 22000, 30, 130, 2.5); const r = rng(2); for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, R = 20 + r() * 80, gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(20,20,22,.25)'); gr.addColorStop(1, 'rgba(20,20,22,0)'); g.fillStyle = gr; g.fillRect(x - R, y - R, R * 2, R * 2); } g.strokeStyle = 'rgba(15,15,18,.6)'; for (let i = 0; i < 5; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) g.lineTo(x += r() * 26 - 10, y += r() * 24 - 12); g.stroke(); } }),
  concrete: () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#b4b2ac'; g.fillRect(0, 0, w, h); speckle(g, w, h, 14000, 80, 220, 2); const r = rng(3); for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, R = 20 + r() * 90, gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, `rgba(${r() < .5 ? '80,76,70' : '220,218,212'},.13)`); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - R, y - R, R * 2, R * 2); } }),
  paving: () => canvasTex(256, 256, (g, w, h) => { const r = rng(4); g.fillStyle = '#5c5a55'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { const v = 130 + r() * 34 | 0; g.fillStyle = `rgb(${v + 8},${v + 3},${v - 6})`; g.fillRect(x * 64 + (y % 2) * 32 + 1, y * 32 + 1, 62, 30); } speckle(g, w, h, 4000, 60, 210, 2); }),
  lino: () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#c9ccc4'; g.fillRect(0, 0, w, h); speckle(g, w, h, 16000, 120, 240, 2); g.strokeStyle = 'rgba(70,80,80,.28)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); g.strokeRect(w / 2, 0, 0.1, h); }),
  wood: () => canvasTex(512, 512, (g, w, h) => { const r = rng(6); for (let i = 0; i < 8; i++) { const base = [128 + r() * 30, 92 + r() * 20, 60 + r() * 14]; g.fillStyle = `rgb(${base.map(v => v | 0)})`; g.fillRect(i * 64, 0, 64, h); for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(60,35,18,${.05 + r() * .18})`; g.lineWidth = .5 + r() * 1.6; let x = i * 64 + r() * 64; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 40) g.lineTo(x + Math.sin(y * .02 + k) * 3 + r() * 2, y); g.stroke(); } g.fillStyle = 'rgba(30,18,10,.6)'; g.fillRect(i * 64, 0, 2, h); g.fillRect(i * 64, r() * h, 64, 2); } }),
  tatami: () => canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#a7a673'; g.fillRect(0, 0, w, h); const r = rng(8); for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(${r() < .5 ? '70,72,40' : '205,200,140'},.3)`; g.fillRect(0, y, w, 1.5); } g.fillStyle = '#5a6448'; g.fillRect(0, 0, 7, h); g.fillRect(w - 7, 0, 7, h); }),
  tile: () => canvasTex(256, 256, (g, w, h) => { const r = rng(10); g.fillStyle = '#8d8a82'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const v = 196 + r() * 26 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 16})`; g.fillRect(x * 64 + 2, y * 32 + 2, 60, 28); } }),
  roof: () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#30353d'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { const gr = g.createLinearGradient(x * 32, 0, x * 32 + 32, 0); gr.addColorStop(0, '#1d2128'); gr.addColorStop(.5, '#59616d'); gr.addColorStop(1, '#1d2128'); g.fillStyle = gr; g.fillRect(x * 32, y * 32, 32, 29); g.fillStyle = '#12151a'; g.fillRect(x * 32, y * 32 + 29, 32, 3); } }),
  siding: () => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#e8e6e0'; g.fillRect(0, 0, w, h); speckle(g, w, h, 900, 150, 255); for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y, w, 1.5); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, y + 2, w, 1); } }),
  block: () => canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#a5a29a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 3000, 80, 210); g.fillStyle = 'rgba(40,38,34,.45)'; for (let y = 0; y < h; y += 32) { g.fillRect(0, y, w, 3); for (let x = (y / 32 % 2) * 32; x < w; x += 64) g.fillRect(x, y, 3, 32); } }),
};
const texCache = {};
export function tex(k, rx = 1, ry = 1) { const id = k + rx + ',' + ry; if (!texCache[id]) { const b = texCache[k] ||= colorTex[k](); const t = b.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; texCache[id] = t; } return texCache[id]; }

// 名前で材質を取り出す。uv は世界の大きさ（1 単位 = 1m）で貼る
const DEFS = {
  asphalt: () => ({ map: tex('asphalt', .25, .25), normalMap: rep(bump('asphalt'), .9, .9), roughness: .88 }),
  concrete: () => ({ map: tex('concrete', .3, .3), normalMap: rep(bump('grain'), 2, 2), roughness: .84 }),
  paving: () => ({ map: tex('paving', .8, .8), roughness: .82 }),
  lino: () => ({ map: tex('lino', .6, .6), roughness: .34 }),
  wood: () => ({ map: tex('wood', .5, .5), roughness: .48 }),
  tatami: () => ({ map: tex('tatami', 1.1, .55), roughness: .9 }),
  tile: () => ({ map: tex('tile', 1, 1), roughness: .55 }),
  roof: () => ({ map: tex('roof', .9, .9), roughness: .42, metalness: .25 }),
  siding: () => ({ map: tex('siding', 1, 1), roughness: .75 }),
  block: () => ({ map: tex('block', .8, .8), roughness: .9 }),
  plaster: () => ({ roughness: .86, plaster: true }),
  paint: () => ({ roughness: .62, normalMap: rep(bump('grain'), 3, 3), normalScale: new THREE.Vector2(.3, .3) }),
  carpaint: () => ({ physical: true, roughness: .34, metalness: .05, clearcoat: 1, clearcoatRoughness: .08 }),
  plastic: () => ({ roughness: .46 }),
  matte: () => ({ roughness: .92 }),
  gloss: () => ({ roughness: .18 }),
  metal: () => ({ roughness: .36, metalness: 1, normalMap: rep(bump('brush'), 2, 2), normalScale: new THREE.Vector2(.35, .35) }),
  chrome: () => ({ roughness: .1, metalness: 1 }),
  rubber: () => ({ roughness: .95 }),
  fabric: () => ({ roughness: .94, normalMap: rep(bump('fabric'), 8, 8) }),
  vinyl: () => ({ roughness: .5, normalMap: rep(bump('grain'), 6, 6), normalScale: new THREE.Vector2(.5, .5) }),
  glass: () => ({ physical: true, roughness: .03, metalness: 0, transparent: true, opacity: .16, envMapIntensity: 2.2, depthWrite: false, side: THREE.DoubleSide }),
  frost: () => ({ roughness: .5, transparent: true, opacity: .55, depthWrite: false }),
};
function rep(t, x, y) { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; }
let plasterMaps = null;
export async function loadPlaster() {
  const L = new THREE.TextureLoader(); const [c, n] = await Promise.all([L.loadAsync('a/plaster_c.jpg'), L.loadAsync('a/plaster_n.jpg')]);
  for (const t of [c, n]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.5, .5); t.anisotropy = maxAniso; }
  c.colorSpace = THREE.SRGBColorSpace; plasterMaps = { c, n };
}
export function mat(name, color = 0xffffff, extra) {
  const key = name + ':' + color + (extra ? JSON.stringify(extra) : '');
  let m = cache.get(key); if (m) return m;
  const d = { ...DEFS[name](), ...extra }; const physical = d.physical, plaster = d.plaster; delete d.physical; delete d.plaster;
  if (plaster && plasterMaps) { d.normalMap = plasterMaps.n; d.map = plasterMaps.c; }
  m = physical ? new THREE.MeshPhysicalMaterial({ color, ...d }) : new THREE.MeshStandardMaterial({ color, ...d });
  if (plaster) m.color.multiplyScalar(1.12);
  m.name = key; cache.set(key, m); return m;
}
export function glow(color, k = 1.6, extra) { const key = 'glow' + color + k + (extra ? JSON.stringify(extra) : ''); let m = cache.get(key); if (!m) { m = new THREE.MeshBasicMaterial({ color, ...extra }); m.color.multiplyScalar(k); m.name = key; cache.set(key, m); } return m; }
export function softDot() {
  return softDot.t ||= canvasTex(128, 128, g => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.42)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }, { repeat: false });
}
// 看板・標識の文字
export function textTex(text, { w = 512, h = 128, bg = '#fff', fg = '#111', font = 'bold 72px', sub = '', border = '' } = {}) {
  return canvasTex(w, h, g => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    if (border) { g.strokeStyle = border; g.lineWidth = h * .06; g.strokeRect(h * .05, h * .05, w - h * .1, h - h * .1); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const fam = ' "Hiragino Sans","Yu Gothic","Noto Sans JP",sans-serif';
    g.font = font + fam; g.fillText(text, w / 2, sub ? h * .4 : h * .53, w * .92);
    if (sub) { g.font = `bold ${h * .2 | 0}px` + fam; g.fillText(sub, w / 2, h * .76, w * .9); }
  }, { repeat: false });
}
