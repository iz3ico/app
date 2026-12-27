// 装備の材質。質感の画像はすべてコードで作る(細かい擦り傷・梨地・模様・木目)。
import * as THREE from 'three';
import { rng } from '../core/util.js';
import { COLORS, ACCENTS } from './catalog.js';

const cache = new Map();
const keepTex = (key, make) => { let t = cache.get(key); if (!t) { t = make(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.userData.keep = true; cache.set(key, t); } return t; };
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export const colorOf = id => (COLORS.find(c => c[0] === id) || COLORS[0])[2];
export const accentOf = id => (ACCENTS.find(c => c[0] === id) || ACCENTS[0])[2];

function scratches(x, S, r, n, light, dark) {
  for (let i = 0; i < n; i++) {
    const px = r() * S, py = r() * S, a = r() < 0.7 ? r.range(-0.25, 0.25) : r() * 6.28, len = 4 + r() * r() * 60;
    x.strokeStyle = r() < 0.6 ? light : dark; x.lineWidth = r.range(0.4, 1.1);
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * len * 0.5 + r.range(-3, 3), py + Math.sin(a) * len * 0.5 + r.range(-3, 3), px + Math.cos(a) * len, py + Math.sin(a) * len); x.stroke();
  }
}
// 粗さの画像:擦り傷の所だけ少しつやが出る
const roughTex = () => keepTex('rough', () => {
  const [c, x] = canvas(512), r = rng(41);
  x.fillStyle = '#e6e6e6'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 700; i++) { const v = r.int(200, 255); x.fillStyle = `rgba(${v},${v},${v},0.35)`; x.beginPath(); x.arc(r() * 512, r() * 512, r.range(4, 26), 0, 6.3); x.fill(); }
  scratches(x, 512, r, 420, 'rgba(120,120,120,0.8)', 'rgba(255,255,255,0.9)');
  return new THREE.CanvasTexture(c);
});
function normalFrom(height, S, strength) {
  const [c, x] = canvas(S), img = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const h = (a, b) => height[((b + S) % S) * S + ((a + S) % S)];
    const dx = (h(i - 1, j) - h(i + 1, j)) * strength, dy = (h(i, j - 1) - h(i, j + 1)) * strength, l = Math.hypot(dx, dy, 1), k = (j * S + i) * 4;
    img.data[k] = (dx / l * 0.5 + 0.5) * 255; img.data[k + 1] = (-dy / l * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); return new THREE.CanvasTexture(c);
}
const stippleN = () => keepTex('stipple', () => {
  const S = 256, h = new Float32Array(S * S), r = rng(7);
  for (let i = 0; i < 2600; i++) { const cx = r.int(0, S - 1), cy = r.int(0, S - 1), rad = r.int(2, 3); for (let b = -rad; b <= rad; b++) for (let a = -rad; a <= rad; a++) { const d = Math.hypot(a, b) / rad; if (d < 1) { const k = ((cy + b + S) % S) * S + ((cx + a + S) % S); h[k] = Math.max(h[k], 1 - d * d); } } }
  return normalFrom(h, S, 1.6);
});
const grainN = () => keepTex('grain', () => {
  const S = 256, h = new Float32Array(S * S), r = rng(19);
  for (let i = 0; i < h.length; i++) h[i] = r() * 0.35;
  for (let j = 0; j < S; j++) { const v = r() * 0.25; for (let i = 0; i < S; i++) h[j * S + i] += v; }
  return normalFrom(h, S, 0.8);
});

function drawPattern(x, S, kind, ac, r) {
  x.fillStyle = ac; x.strokeStyle = ac;
  if (kind === 'slash') {
    x.save(); x.translate(S / 2, S / 2); x.rotate(-0.7);
    for (let i = -6; i <= 6; i++) { x.globalAlpha = 0.95; x.fillRect(-S, i * 128, S * 2, 26); x.globalAlpha = 0.6; x.fillRect(-S, i * 128 + 40, S * 2, 8); }
    x.restore();
  } else if (kind === 'digital') {
    const c = 16;
    for (let n = 0; n < 150; n++) { const px = r.int(0, 31), py = r.int(0, 31), tone = r.pick([['#000', 0.45], ['#fff', 0.22], [ac, 0.75]]); x.fillStyle = tone[0]; x.globalAlpha = tone[1]; for (let k = 0; k < r.int(2, 7); k++) x.fillRect(((px + r.int(-2, 2) + 32) % 32) * c, ((py + r.int(-1, 1) + 32) % 32) * c, c * r.int(1, 2), c); }
  } else if (kind === 'hex') {
    const R = 32, H = R * Math.sqrt(3); x.lineWidth = 4;
    for (let col = -1; col <= S / (R * 1.5) + 1; col++) for (let row = -1; row <= S / H + 1; row++) {
      const cx = col * R * 1.5, cy = row * H + (col & 1 ? H / 2 : 0); x.beginPath();
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92); }
      x.closePath(); x.globalAlpha = 0.75; x.stroke(); if (((col * 7 + row * 13) % 11 + 11) % 11 === 0) { x.globalAlpha = 0.9; x.fill(); }
    }
  } else if (kind === 'wave') {
    for (let j = 0; j < 9; j++) { x.lineWidth = j % 3 === 0 ? 14 : 5; x.globalAlpha = j % 3 === 0 ? 0.9 : 0.6; x.beginPath(); for (let i = 0; i <= S; i += 8) x[i ? 'lineTo' : 'moveTo'](i, j * S / 8 + Math.sin(i / S * Math.PI * 4 + j * 0.5) * 24); x.stroke(); }
  } else if (kind === 'sakura') {
    for (let n = 0; n < 34; n++) {
      const cx = r() * S, cy = r() * S, R = r.range(14, 34), rot = r() * 6.28;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { x.save(); x.translate(cx + ox, cy + oy); x.rotate(rot); x.globalAlpha = r() < 0.3 ? 0.55 : 0.95; x.fillStyle = ac;
        for (let k = 0; k < 5; k++) { x.rotate(Math.PI * 2 / 5); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(R * 0.75, -R * 0.25, R * 0.7, -R, R * 0.12, -R); x.lineTo(0, -R * 0.82); x.lineTo(-R * 0.12, -R); x.bezierCurveTo(-R * 0.7, -R, -R * 0.75, -R * 0.25, 0, 0); x.fill(); }
        x.fillStyle = '#fff6'; x.beginPath(); x.arc(0, 0, R * 0.16, 0, 6.3); x.fill(); x.restore(); }
    }
  }
  x.globalAlpha = 1;
}
const bodyTex = (color, accent, pattern) => keepTex(`body:${color}:${pattern}:${pattern === 'none' ? '' : accent}`, () => {
  const S = 512, [c, x] = canvas(S), r = rng(5 + pattern.length * 31);
  x.fillStyle = colorOf(color); x.fillRect(0, 0, S, S);
  drawPattern(x, S, pattern, accentOf(accent), r);
  for (let i = 0; i < 2600; i++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)'; x.fillRect(r() * S, r() * S, 2, 2); }
  scratches(x, S, r, 150, 'rgba(235,238,242,0.30)', 'rgba(0,0,0,0.22)');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
});
const woodTex = () => keepTex('wood', () => {
  const S = 512, [c, x] = canvas(S), r = rng(88);
  x.fillStyle = '#7a4a26'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 240; i++) { const y = r() * S, amp = r.range(2, 14), ph = r() * 6; x.strokeStyle = r() < 0.55 ? `rgba(48,24,10,${r.range(0.2, 0.65)})` : `rgba(196,140,84,${r.range(0.1, 0.4)})`; x.lineWidth = r.range(0.8, 5); x.beginPath(); for (let i2 = 0; i2 <= S; i2 += 16) x[i2 ? 'lineTo' : 'moveTo'](i2, y + Math.sin(i2 / S * 6.283 * 2 + ph) * amp); x.stroke(); }
  scratches(x, S, r, 90, 'rgba(255,230,200,0.25)', 'rgba(20,8,2,0.3)');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
});

const FINISH = {
  matte: { roughness: 0.66, metalness: 0.25, clearcoat: 0 },
  satin: { roughness: 0.42, metalness: 0.5, clearcoat: 0.25 },
  gloss: { roughness: 0.22, metalness: 0.25, clearcoat: 1 },
  metal: { roughness: 0.3, metalness: 0.88, clearcoat: 0.2 },
  chrome: { roughness: 0.09, metalness: 1, clearcoat: 0.6 },
};

// 1つの装備ぶんの材質一式
export function makeMaterials(look, { env = null, team = null } = {}) {
  const f = FINISH[look.finish] || FINISH.satin, ac = new THREE.Color(accentOf(look.accent)), rough = roughTex(), prism = look.fx === 'prism';
  const std = o => new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1.15, ...o });
  const phys = o => new THREE.MeshPhysicalMaterial({ envMap: env, envMapIntensity: 1.25, ...o });
  const n = (t, s) => ({ normalMap: t, normalScale: new THREE.Vector2(s, s) });
  const body = phys({ map: bodyTex(look.color, look.accent, look.pattern), roughness: f.roughness, metalness: f.metalness, roughnessMap: rough, clearcoat: f.clearcoat, clearcoatRoughness: 0.18, ...n(grainN(), look.finish === 'chrome' ? 0.08 : 0.25) });
  const metal = phys({ color: 0x8d949c, roughness: 0.34, metalness: 0.95, roughnessMap: rough, ...n(grainN(), 0.3) });
  const dark = std({ color: 0x2a2e33, roughness: 0.42, metalness: 0.85, roughnessMap: rough });
  if (prism) for (const m of [body, metal]) { m.iridescence = 1; m.iridescenceIOR = 1.7; m.iridescenceThicknessRange = [180, 520]; m.metalness = Math.max(m.metalness, 0.75); m.roughness = Math.min(m.roughness, 0.28); }
  return {
    body, metal, dark,
    polymer: std({ color: 0x23262a, roughness: 0.68, metalness: 0.08, roughnessMap: rough, ...n(stippleN(), 0.5) }),
    rubber: std({ color: 0x151617, roughness: 0.92, metalness: 0, ...n(stippleN(), 0.9) }),
    hole: std({ color: 0x050506, roughness: 0.85, metalness: 0.2 }),
    accent: phys({ color: ac, roughness: 0.3, metalness: 0.65, roughnessMap: rough, clearcoat: 0.5 }),
    soft: std({ color: ac.clone().multiplyScalar(0.55), roughness: 0.85, ...n(stippleN(), 0.8) }),
    team: std({ color: team === null ? ac : new THREE.Color(team), roughness: 0.4, metalness: 0.35 }),
    glow: std({ color: 0x08090a, emissive: ac, emissiveIntensity: 1.5, roughness: 0.3 }),
    wood: phys({ map: woodTex(), roughness: 0.45, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.25, roughnessMap: rough }),
    brass: std({ color: 0xc9a24a, roughness: 0.28, metalness: 1, roughnessMap: rough }),
    glass: std({ color: 0x1b3a55, roughness: 0.02, metalness: 0.95, envMapIntensity: 2.4 }),
    clear: std({ color: 0xcfe4ea, roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.28, depthWrite: false, envMapIntensity: 1.8 }),
    pellet: std({ roughness: 0.3, metalness: 0.05, vertexColors: true, emissive: 0x0c0903 }),
  };
}
