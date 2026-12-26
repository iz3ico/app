// キャンバスで描くテクスチャ。壁と床の細かい凹凸は CC0 の Plaster002（ambientCG）。
import * as THREE from 'three';
import plasterC from '../a/plaster_c.jpg';
import plasterN from '../a/plaster_n.jpg';
import { rng } from './util.js';

const loader = new THREE.TextureLoader();
export const pending = [];
function load(url, srgb) {
  let done; pending.push(new Promise(r => { done = r; }));
  const t = loader.load(url, () => done(), undefined, () => done());
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const plaster = { color: load(plasterC, true), normal: load(plasterN, false) };

export function canvasTex(w, h, draw, { repeat = false, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function concreteTex(base, seed, joint = true) {
  return canvasTex(1024, 1024, (g, w) => {
    const r = rng(seed);
    g.fillStyle = base; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 260; i++) {
      const x = r() * w, y = r() * w, s = 20 + r() * 150;
      const gr = g.createRadialGradient(x, y, 0, x, y, s);
      const light = r() < 0.5;
      gr.addColorStop(0, light ? 'rgba(255,255,255,0.06)' : 'rgba(40,36,30,0.055)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) { g.save(); g.translate(dx, dy); g.fillRect(x - s, y - s, s * 2, s * 2); g.restore(); }
    }
    for (let i = 0; i < 9000; i++) {
      const v = r() < 0.55 ? 30 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${0.04 + r() * 0.14})`;
      const s = r() * r() * 3 + 0.6; g.fillRect(r() * w, r() * w, s, s);
    }
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      let x = r() * w, y = r() * w, a = r() * 6.28;
      g.strokeStyle = 'rgba(60,55,48,0.16)'; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 24; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * 7; y += Math.sin(a) * 7; g.lineTo(x, y); }
      g.stroke();
    }
    if (joint) { g.fillStyle = 'rgba(45,42,38,0.28)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, w); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 3, w, 2); g.fillRect(3, 0, 2, w); }
  }, { repeat: true });
}

export const cardboardTex = () => canvasTex(512, 512, (g, w) => {
  const r = rng(7);
  g.fillStyle = '#c39a66'; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 5000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,60,30,0.10)' : 'rgba(255,230,190,0.10)'; g.fillRect(r() * w, r() * w, 1 + r() * 6, 1); }
  g.strokeStyle = 'rgba(80,52,24,0.45)'; g.lineWidth = 7; g.strokeRect(2, 2, w - 4, w - 4);
  g.fillStyle = 'rgba(214,182,130,0.95)'; g.fillRect(w * 0.42, 0, w * 0.16, w);
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(w * 0.44, 0, 6, w);
  g.fillStyle = '#f3efe4'; g.fillRect(40, 300, 150, 100);
  g.fillStyle = '#333'; for (let i = 0; i < 18; i++) g.fillRect(52 + i * 7, 345, 2 + r() * 4, 40);
  g.font = 'bold 22px sans-serif'; g.fillText('BB PARTS', 52, 332);
  g.strokeStyle = '#6a4a26'; g.lineWidth = 6;
  for (const x of [370, 430]) { g.beginPath(); g.moveTo(x, 420); g.lineTo(x, 340); g.moveTo(x - 18, 362); g.lineTo(x, 340); g.lineTo(x + 18, 362); g.stroke(); }
});

export const hazardTex = () => canvasTex(256, 256, (g, w) => {
  g.fillStyle = '#f7bd13'; g.fillRect(0, 0, w, w);
  g.fillStyle = '#23252b';
  for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(i * 128, w); g.lineTo(i * 128 + 64, w); g.lineTo(i * 128 + 64 + w, 0); g.lineTo(i * 128 + w, 0); g.fill(); }
  const r = rng(3); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(80,70,50,${r() * 0.18})`; g.fillRect(r() * w, r() * w, r() * 3, r() * 3); }
}, { repeat: true });

export function signTex(w, h, bg, lines, opts = {}) {
  return canvasTex(w, h, g => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const l of lines) {
      g.fillStyle = l.color || '#fff';
      g.font = `${l.weight || 900} ${l.size}px "Arial Black", "Hiragino Sans", "Noto Sans JP", sans-serif`;
      g.fillText(l.text, l.x ?? w / 2, l.y ?? h / 2);
    }
    if (opts.draw) opts.draw(g, w, h);
  });
}

export const recycleTex = () => canvasTex(256, 256, g => {
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 30; g.lineJoin = 'round';
  const v = [[128, 34], [222, 196], [34, 196]];
  const at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (let i = 0; i < 3; i++) {
    const a = v[i], b = v[(i + 1) % 3], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    g.beginPath(); g.moveTo(...at(a, b, 0.16)); g.lineTo(...at(a, b, 0.64)); g.stroke();
    const base = at(a, b, 0.62), tip = at(a, b, 0.92);
    g.beginPath(); g.moveTo(base[0] + nx * 30, base[1] + ny * 30); g.lineTo(...tip); g.lineTo(base[0] - nx * 30, base[1] - ny * 30); g.closePath(); g.fill();
  }
});

export const shaftTex = () => canvasTex(128, 256, (g, w, h) => {
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / (w - 1), v = y / (h - 1);
    const edge = Math.pow(Math.max(0, Math.sin(Math.PI * u)), 1.6);
    const a = edge * Math.pow(1 - v, 1.3) * (0.75 + 0.25 * Math.sin(u * 23) * Math.sin(u * 9 + 1));
    const i = (y * w + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.max(0, a) * 255;
  }
  g.putImageData(img, 0, 0);
});

export const skyTex = (top, bottom, seed) => canvasTex(512, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bottom);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < 60; i++) {
    const x = r() * w, y = h * (0.25 + r() * 0.5), s = 14 + r() * 34;
    const c = g.createRadialGradient(x, y, 0, x, y, s); c.addColorStop(0, 'rgba(255,255,255,0.75)'); c.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = c; g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  g.fillStyle = 'rgba(128,156,190,0.55)';
  for (let x = 0; x < w;) { const bw = 20 + r() * 50, bh = 14 + r() * 44; g.fillRect(x, h - bh, bw, bh); x += bw + r() * 14; }
});
