/* すべての模様は自作（canvas で描く） */
import { THREE, rng, TAU, clamp } from './core.js';

const r = rng(7);
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export function toTex(c, rep = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* 値ノイズ（継ぎ目なし） */
function noiseField(n, oct, seed) {
  const rnd = rng(seed), out = new Float32Array(n * n);
  let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const f = 4 << o, g = new Float32Array(f * f);
    for (let i = 0; i < f * f; i++) g[i] = rnd();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const gx = x / n * f, gy = y / n * f, x0 = gx | 0, y0 = gy | 0;
      let tx = gx - x0, ty = gy - y0; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const x1 = (x0 + 1) % f, y1 = (y0 + 1) % f;
      const a = g[y0 * f + x0] + (g[y0 * f + x1] - g[y0 * f + x0]) * tx;
      const b = g[y1 * f + x0] + (g[y1 * f + x1] - g[y1 * f + x0]) * tx;
      out[y * n + x] += (a + (b - a) * ty) * amp;
    }
    tot += amp; amp *= .55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
function paintNoise(n, seed, oct, fn) {
  const [c, g] = cv(n), img = g.createImageData(n, n), f = noiseField(n, oct, seed), w = noiseField(n, 3, seed + 9);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, col = fn(f[i], w[i], x / n, y / n);
    img.data[i * 4] = col[0]; img.data[i * 4 + 1] = col[1]; img.data[i * 4 + 2] = col[2]; img.data[i * 4 + 3] = col[3] ?? 255;
  }
  g.putImageData(img, 0, 0);
  return [c, g];
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/* 市松の大理石。1枚に 4×4 マス */
export function checkerMarble(light = [214, 202, 204], dark = [38, 24, 32]) {
  const n = 1024, q = n / 4;
  const [c, g] = paintNoise(n, 11, 6, (f, w, u, v) => {
    const odd = (Math.floor(u * 4) + Math.floor(v * 4)) & 1;
    const vein = Math.pow(clamp(1 - Math.abs(Math.sin((u * 3 + v * 2 + w * 4 + f * 3) * Math.PI)), 0, 1), 14);
    const cloud = (f - .5) * (odd ? 34 : 46);
    const base = odd ? dark : light;
    const vc = odd ? [150, 118, 132] : [128, 108, 120];
    const col = mix(base, vc, vein * (odd ? .55 : .5));
    return [col[0] + cloud, col[1] + cloud, col[2] + cloud];
  });
  g.strokeStyle = 'rgba(30,14,22,.55)'; g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * q, 0); g.lineTo(i * q, n); g.moveTo(0, i * q); g.lineTo(n, i * q); g.stroke(); }
  return toTex(c);
}

export function stone(base = [176, 160, 166], blocks = true, seed = 21) {
  const n = 512;
  const [c, g] = paintNoise(n, seed, 6, (f, w) => {
    const k = (f - .5) * 90 + (w - .5) * 40;
    return [base[0] + k, base[1] + k, base[2] + k * 1.05];
  });
  if (blocks) {
    const h = n / 8;
    for (let row = 0; row < 8; row++) {
      const off = (row & 1) * h;
      g.fillStyle = 'rgba(40,24,36,.5)'; g.fillRect(0, row * h, n, 3);
      g.fillStyle = 'rgba(255,240,240,.18)'; g.fillRect(0, row * h + 3, n, 2);
      for (let x = off; x < n + off; x += h * 2) {
        g.fillStyle = 'rgba(40,24,36,.5)'; g.fillRect(x % n, row * h, 3, h);
        g.fillStyle = `rgba(${r() < .5 ? '30,10,30' : '255,235,230'},${r() * .12})`; g.fillRect(x % n + 3, row * h + 3, h * 2 - 3, h - 3);
      }
    }
  }
  return toTex(c);
}

export function ground(a = [52, 40, 52], b = [86, 70, 84], seed = 33) {
  const n = 512;
  const [c, g] = paintNoise(n, seed, 6, f => mix(a, b, clamp((f - .3) * 2.2, 0, 1)));
  for (let i = 0; i < 2600; i++) {
    const x = r() * n, y = r() * n, l = 3 + r() * 6, an = r() * TAU;
    g.strokeStyle = `rgba(${90 + r() * 80},${70 + r() * 80},${90 + r() * 60},.45)`; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); g.stroke();
  }
  for (let i = 0; i < 130; i++) {
    g.fillStyle = r() < .6 ? 'rgba(150,26,52,.75)' : 'rgba(216,180,190,.6)';
    g.beginPath(); g.ellipse(r() * n, r() * n, 2 + r() * 3, 1.5 + r() * 2, r() * TAU, 0, TAU); g.fill();
  }
  return toTex(c);
}

export function cobble(seed = 41) {
  const n = 512;
  const [c, g] = paintNoise(n, seed, 5, f => [50 + f * 34, 38 + f * 28, 50 + f * 32]);
  const s = n / 8;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const cx = (i + .5 + (j & 1) * .5) * s + (r() - .5) * 14, cy = (j + .5) * s + (r() - .5) * 14;
    const v = 92 + r() * 52, k = 7 + (r() * 3 | 0), a0 = r() * TAU;
    const pts = Array.from({ length: k }, (_, q) => { const a = a0 + q / k * TAU, d = s * (.45 + r() * .14); return [Math.cos(a) * d * 1.05, Math.sin(a) * d * .9]; });
    for (const dx of [0, -n]) for (const dy of [0, -n]) {
      g.beginPath(); pts.forEach(([x, y], q) => q ? g.lineTo(cx + dx + x, cy + dy + y) : g.moveTo(cx + dx + x, cy + dy + y)); g.closePath();
      g.fillStyle = `rgb(${v},${v - 16},${v - 2})`; g.fill();
      g.strokeStyle = 'rgba(24,12,26,.75)'; g.lineWidth = 4; g.stroke();
    }
  }
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? 'rgba(20,8,22,.3)' : 'rgba(226,200,224,.18)'; g.fillRect(r() * n, r() * n, 2 + r() * 3, 2 + r() * 3); }
  return toTex(c);
}

export function wood(base = [92, 56, 46]) {
  const n = 512;
  const [c, g] = paintNoise(n, 51, 5, (f, w, u, v) => {
    const k = Math.sin((u * 26 + f * 9 + Math.sin(v * TAU) * .6) * Math.PI) * 14 + (w - .5) * 40;
    return [base[0] + k, base[1] + k * .8, base[2] + k * .7];
  });
  g.fillStyle = 'rgba(20,6,6,.6)';
  for (let i = 0; i < 8; i++) g.fillRect(i * n / 8, 0, 3, n);
  return toTex(c);
}

/* 薔薇の葉（小枝） */
export function leafSprig() {
  const n = 512, [c, g] = cv(n);
  const leaf = (x, y, a, s) => {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
    const gr = g.createLinearGradient(0, -34, 0, 34);
    const h = 40 + r() * 26;
    gr.addColorStop(0, `rgb(${h + 10},${h + 26},${h + 20})`); gr.addColorStop(.5, `rgb(${h + 22},${h + 40},${h + 30})`); gr.addColorStop(1, `rgb(${h - 16},${h - 4},${h - 2})`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0);
    for (let i = 0; i <= 14; i++) { const t = i / 14, w = Math.sin(t * Math.PI) * 34 * (1 - t * .25) + (i & 1 ? 3 : 0); g.lineTo(t * 110, -w); }
    for (let i = 14; i >= 0; i--) { const t = i / 14, w = Math.sin(t * Math.PI) * 34 * (1 - t * .25) + (i & 1 ? 3 : 0); g.lineTo(t * 110, w); }
    g.fill();
    g.strokeStyle = 'rgba(190,180,170,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(104, 0);
    for (let i = 1; i < 6; i++) { g.moveTo(i * 16, 0); g.lineTo(i * 16 + 18, -18 + i * 1.8); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 18, 18 - i * 1.8); }
    g.stroke(); g.restore();
  };
  g.strokeStyle = '#3a2a2a'; g.lineWidth = 7; g.beginPath(); g.moveTo(256, 500); g.quadraticCurveTo(236, 300, 262, 90); g.stroke();
  const pts = [[256, 440], [246, 350], [244, 270], [250, 190], [260, 120]];
  pts.forEach(([x, y], i) => { leaf(x, y, -.35 - r() * .4, 1.55 - i * .08); leaf(x, y + 14, Math.PI + .35 + r() * .4, 1.55 - i * .08); });
  leaf(262, 96, -Math.PI / 2, 1.2);
  return toTex(c, false);
}

/* 汎用の草・花の板 */
export function grassBlades() {
  const n = 256, [c, g] = cv(n);
  for (let i = 0; i < 60; i++) {
    const x = 40 + r() * 176, h = 90 + r() * 150, b = (r() - .5) * 90, v = 60 + r() * 70;
    g.strokeStyle = `rgb(${v + 20},${v + 8},${v + 34})`; g.lineWidth = 2 + r() * 3;
    g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x, 256 - h * .6, x + b, 256 - h); g.stroke();
  }
  return toTex(c, false);
}

const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };
export function cardTex(suit = 'h', rank = '8') {
  const [c, g] = cv(256, 368);
  g.fillStyle = '#e9ddcb'; g.fillRect(0, 0, 256, 368);
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(120,86,60,${r() * .09})`; g.beginPath(); g.arc(r() * 256, r() * 368, r() * 5, 0, TAU); g.fill(); }
  g.strokeStyle = '#a58a54'; g.lineWidth = 5; g.strokeRect(12, 12, 232, 344);
  g.fillStyle = suit === 'h' || suit === 'd' ? '#8e0f2a' : '#1c1218';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 40px Georgia,serif'; g.fillText(rank, 36, 44); g.fillText(SUIT[suit], 36, 82);
  g.save(); g.translate(256, 368); g.rotate(Math.PI); g.fillText(rank, 36, 44); g.fillText(SUIT[suit], 36, 82); g.restore();
  const n = Number(rank) || 1;
  if (n === 1) { g.font = '150px Georgia,serif'; g.fillText(SUIT[suit], 128, 190); }
  else {
    g.font = '56px Georgia,serif';
    const rows = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const last = n % 2 && i === n - 1;
      g.fillText(SUIT[suit], last ? 128 : 92 + (i % 2) * 72, 76 + (Math.floor(i / 2) + .5) * (232 / rows));
    }
  }
  return toTex(c, false);
}

export function porcelain(seed = 3, bg = '#efe4da') {
  const [c, g] = cv(512, 256), rnd = rng(seed);
  g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
  const rose = (x, y, s) => {
    for (let k = 0; k < 6; k++) {
      const a = rnd() * TAU;
      g.fillStyle = ['#4f6b55', '#6c8266'][k & 1];
      g.beginPath(); g.ellipse(x + Math.cos(a) * s * 1.2, y + Math.sin(a) * s * 1.2, s * .7, s * .32, a, 0, TAU); g.fill();
    }
    for (let i = 7; i > 0; i--) {
      g.fillStyle = i & 1 ? '#8c1531' : '#c2506a';
      g.beginPath(); g.ellipse(x + (rnd() - .5) * s * .3, y + (rnd() - .5) * s * .3, s * i / 7, s * i / 8, rnd() * TAU, 0, TAU); g.fill();
    }
  };
  for (let i = 0; i < 4; i++) { rose(64 + i * 128, 130 + (i & 1) * 20, 30); rose(128 + i * 128, 70, 13); rose(118 + i * 128, 196, 11); }
  g.fillStyle = '#b08d4f'; g.fillRect(0, 6, 512, 10); g.fillRect(0, 24, 512, 3); g.fillRect(0, 238, 512, 9);
  return toTex(c);
}

export function heartPorcelain() {
  const [c, g] = cv(512, 256);
  g.fillStyle = '#efe4da'; g.fillRect(0, 0, 512, 256);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#93122c'; g.font = '110px Georgia,serif'; g.fillText('♥', 64 + i * 128, 132);
    g.fillStyle = '#a0203c'; g.font = '24px Georgia,serif'; g.fillText('❦', 128 + i * 128, 60); g.fillText('❦', 128 + i * 128, 200);
  }
  g.fillStyle = '#b08d4f'; g.fillRect(0, 6, 512, 11); g.fillRect(0, 236, 512, 8);
  return toTex(c);
}

export function lace() {
  const n = 512, [c, g] = cv(n);
  g.fillStyle = '#e6dad2'; g.fillRect(0, 0, n, n);
  g.globalCompositeOperation = 'destination-out';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const px = x * 32 + (y & 1) * 16 + 8, py = y * 32 + 16;
    g.beginPath(); g.arc(px, py, 5, 0, TAU); g.fill();
    for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(px + Math.cos(k * TAU / 6) * 11, py + Math.sin(k * TAU / 6) * 11, 2.6, 0, TAU); g.fill(); }
  }
  return toTex(c);
}

export function clockFace() {
  const n = 1024, h = n / 2, [c, g] = cv(n);
  const gr = g.createRadialGradient(h, h, 40, h, h, h);
  gr.addColorStop(0, '#f3e9dd'); gr.addColorStop(.75, '#dccbc3'); gr.addColorStop(1, '#8a6f70');
  g.fillStyle = gr; g.beginPath(); g.arc(h, h, h, 0, TAU); g.fill();
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,56,50,${r() * .1})`; g.beginPath(); g.arc(r() * n, r() * n, r() * 9, 0, TAU); g.fill(); }
  g.strokeStyle = '#3a2028';
  for (const [rad, w] of [[490, 12], [462, 3], [318, 4], [300, 2], [120, 2]]) { g.lineWidth = w; g.beginPath(); g.arc(h, h, rad, 0, TAU); g.stroke(); }
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * TAU; g.lineWidth = i % 5 ? 3 : 9;
    g.beginPath(); g.moveTo(h + Math.sin(a) * 462, h - Math.cos(a) * 462); g.lineTo(h + Math.sin(a) * (i % 5 ? 440 : 428), h - Math.cos(a) * (i % 5 ? 440 : 428)); g.stroke();
  }
  g.fillStyle = '#2c161e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '92px "Times New Roman",serif';
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => {
    const a = i / 12 * TAU; g.save(); g.translate(h + Math.sin(a) * 374, h - Math.cos(a) * 374); g.rotate(a); g.fillText(s, 0, 0); g.restore();
  });
  return toTex(c, false);
}

export function signBoard(text) {
  const [c, g] = cv(512, 128);
  g.fillStyle = '#d8c6bc'; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(96,60,56,${.08 + r() * .16})`; g.lineWidth = 1 + r() * 2; const y = r() * 128; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + r() * 14 - 7, 340, y + r() * 14 - 7, 512, y); g.stroke(); }
  g.fillStyle = '#3b141f'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 70; g.font = `italic ${size}px Georgia,"Hiragino Mincho ProN",serif`;
  while (g.measureText(text).width > 450) g.font = `italic ${--size}px Georgia,"Hiragino Mincho ProN",serif`;
  g.fillText(text, 256, 68);
  return toTex(c, false);
}

/* 尖塔アーチの窓。灯り色 */
export function gothicWindow(warm = false) {
  const [c, g] = cv(256, 512);
  const arch = (m) => { g.beginPath(); g.moveTo(m, 512 - m); g.lineTo(m, 200); g.quadraticCurveTo(m, 70, 128, m); g.quadraticCurveTo(256 - m, 70, 256 - m, 200); g.lineTo(256 - m, 512 - m); g.closePath(); };
  arch(8);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  if (warm) { gr.addColorStop(0, '#ffd9c2'); gr.addColorStop(.6, '#ff9fae'); gr.addColorStop(1, '#8a3656'); }
  else { gr.addColorStop(0, '#f6ecff'); gr.addColorStop(.55, '#c9b4da'); gr.addColorStop(1, '#6b5478'); }
  g.fillStyle = gr; g.fill();
  g.strokeStyle = '#1f111b'; g.lineWidth = 16; arch(8); g.stroke();
  g.lineWidth = 8; g.beginPath(); g.moveTo(128, 20); g.lineTo(128, 505); g.moveTo(68, 110); g.lineTo(68, 505); g.moveTo(188, 110); g.lineTo(188, 505);
  for (let y = 190; y < 500; y += 80) { g.moveTo(8, y); g.lineTo(248, y); }
  g.stroke();
  g.lineWidth = 6; g.beginPath(); g.arc(128, 130, 46, 0, TAU); g.stroke();
  for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(128 + Math.cos(k * TAU / 6) * 23, 130 + Math.sin(k * TAU / 6) * 23, 22, 0, TAU); g.stroke(); }
  return toTex(c, false);
}

export function paintingTex(seed) {
  const [c, g] = cv(256, 320), rnd = rng(seed);
  const gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, '#4a3448'); gr.addColorStop(1, '#1a0e16'); g.fillStyle = gr; g.fillRect(0, 0, 256, 320);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${90 + rnd() * 90},${40 + rnd() * 40},${70 + rnd() * 60},.12)`; g.beginPath(); g.arc(rnd() * 256, rnd() * 320, 10 + rnd() * 40, 0, TAU); g.fill(); }
  const kind = seed % 3;
  g.fillStyle = '#cdb9b4';
  if (kind === 0) { g.beginPath(); g.ellipse(128, 120, 34, 42, 0, 0, TAU); g.fill(); g.fillStyle = '#6e1a30'; g.beginPath(); g.moveTo(60, 320); g.quadraticCurveTo(128, 90, 196, 320); g.fill(); g.fillStyle = '#1d0e14'; g.beginPath(); g.ellipse(128, 96, 44, 26, 0, Math.PI, TAU); g.fill(); }
  else if (kind === 1) { g.beginPath(); g.ellipse(128, 190, 50, 62, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(106, 90, 13, 52, -.2, 0, TAU); g.ellipse(150, 90, 13, 52, .2, 0, TAU); g.fill(); g.beginPath(); g.arc(128, 144, 36, 0, TAU); g.fill(); g.fillStyle = '#2a0f18'; g.beginPath(); g.arc(114, 138, 5, 0, TAU); g.arc(142, 138, 5, 0, TAU); g.fill(); g.strokeStyle = '#b08d4f'; g.lineWidth = 6; g.beginPath(); g.arc(160, 210, 20, 0, TAU); g.stroke(); }
  else { g.fillStyle = '#8d7a92'; g.beginPath(); g.moveTo(30, 260); for (const [x, y] of [[60, 180], [80, 200], [110, 100], [128, 150], [146, 70], [170, 180], [196, 140], [226, 260]]) g.lineTo(x, y); g.fill(); g.fillStyle = '#e8d8e8'; g.beginPath(); g.arc(70, 70, 26, 0, TAU); g.fill(); }
  return toTex(c, false);
}

export function carpet() {
  const [c, g] = cv(256, 512);
  g.fillStyle = '#6b0f24'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,120,140'},${r() * .12})`; g.fillRect(r() * 256, r() * 512, 2, 2); }
  g.strokeStyle = '#b08d4f'; g.lineWidth = 7; g.strokeRect(14, -10, 228, 532); g.lineWidth = 2; g.strokeRect(30, -10, 196, 532);
  g.fillStyle = 'rgba(190,150,90,.55)'; g.textAlign = 'center'; g.font = '74px serif';
  for (let y = 100; y < 512; y += 170) g.fillText('♥', 128, y);
  return toTex(c);
}

export function moonTex() {
  const n = 1024, h = n / 2;
  const [c, g] = paintNoise(n, 77, 7, (f, w) => {
    const k = clamp((f - .38) * 2.4, 0, 1);
    return mix([168, 128, 178], [255, 234, 250], k * .8 + w * .2);
  });
  for (let i = 0; i < 260; i++) {
    const x = r() * n, y = r() * n, s = Math.pow(r(), 3) * 60 + 3;
    g.fillStyle = `rgba(140,96,150,${.1 + r() * .16})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,240,252,.3)'; g.lineWidth = s * .14; g.beginPath(); g.arc(x - 1, y - 1, s, 2.2, 5.2); g.stroke();
  }
  g.globalCompositeOperation = 'destination-in'; g.beginPath(); g.arc(h, h, h - 2, 0, TAU); g.fill();
  return toTex(c, false);
}

export function glowTex() {
  const [c, g] = cv(128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.45)'); gr.addColorStop(.6, 'rgba(255,255,255,.1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return toTex(c, false);
}
