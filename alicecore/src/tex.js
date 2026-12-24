/* すべての模様は自作（canvas で描く） */
import { THREE, rng, TAU, clamp } from './core.js';
import { PHOTO } from './texdata.js';

/* 埋め込みの写真素材を先に読み込む（失敗しても手描きの模様で続ける） */
const IMG = {};
export async function loadPhotos() {
  await Promise.all(Object.entries(PHOTO).map(([k, src]) => new Promise(res => { const i = new Image(); i.onload = () => { IMG[k] = i; res(); }; i.onerror = res; i.src = src; })));
}
export function photo(key, srgb = true) {
  const i = IMG[key]; if (!i) return null;
  const t = new THREE.Texture(i); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t;
}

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
  if (IMG.marble) {
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = .75;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.save(); g.translate((x + .5) * q, (y + .5) * q); g.rotate(((x * 3 + y * 5) % 4) * Math.PI / 2);
      g.drawImage(IMG.marble, (x % 2) * 256, (y % 2) * 256, 256, 256, -q / 2, -q / 2, q, q); g.restore();
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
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

/* 薔薇の葉（5枚の小葉をもつ複葉。ふちはぎざぎざ、中央と脇の葉脈つき） */
export function leafSprig() {
  const n = 512, [c, g] = cv(n);
  const leaflet = (x, y, a, len) => {
    g.save(); g.translate(x, y); g.rotate(a);
    const wd = len * .34, h = r() * 22;
    const edge = (sd) => {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, w = Math.pow(Math.sin(Math.PI * Math.pow(t, .82)), .85) * wd * (1 - t * .12);
        const tooth = i > 2 && i < 23 ? (i & 1 ? len * .022 : -len * .006) : 0;
        pts.push([t * len + (i & 1 ? len * .012 : 0), sd * (w + tooth)]);
      }
      return pts;
    };
    const gr = g.createLinearGradient(0, -wd, 0, wd);
    gr.addColorStop(0, `rgb(${58 + h},${96 + h},${64 + h})`); gr.addColorStop(.48, `rgb(${38 + h},${72 + h},${46 + h})`); gr.addColorStop(.52, `rgb(${50 + h},${88 + h},${54 + h})`); gr.addColorStop(1, `rgb(${24 + h},${50 + h},${34 + h})`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0);
    edge(-1).forEach(p => g.lineTo(...p)); edge(1).reverse().forEach(p => g.lineTo(...p)); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(120,30,40,.5)'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(184,206,150,.62)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .5, len * .02, len * .95, 0); g.stroke();
    g.lineWidth = 1.4; g.beginPath();
    for (let i = 1; i < 7; i++) for (const sd of [-1, 1]) { const x0 = i * len * .125, w = Math.sin(Math.PI * i / 8) * wd * .82; g.moveTo(x0, 0); g.quadraticCurveTo(x0 + len * .06, sd * w * .45, x0 + len * .15, sd * w); }
    g.stroke(); g.restore();
  };
  g.strokeStyle = '#46342c'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(256, 508); g.quadraticCurveTo(240, 320, 258, 190); g.stroke();
  leaflet(248, 392, -Math.PI + .28, 208); leaflet(250, 388, -.3, 210);
  leaflet(246, 270, -Math.PI + .62, 196); leaflet(250, 262, -.66, 194);
  leaflet(258, 200, -Math.PI / 2 + .04, 194);
  return toTex(c, false);
}

/* 茂みの中身：葉が重なった面（黒い塊に見せないため） */
export function foliage() {
  const n = 512, [c, g] = cv(n);
  g.fillStyle = '#17251c'; g.fillRect(0, 0, n, n);
  for (let k = 0; k < 900; k++) {
    const x = r() * n, y = r() * n, a = r() * TAU, len = 24 + r() * 26, t = k / 900, v = 14 + t * 44 + r() * 14;
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      if (x + dx < -60 || x + dx > n + 60 || y + dy < -60 || y + dy > n + 60) continue;
      g.save(); g.translate(x + dx, y + dy); g.rotate(a);
      g.fillStyle = `rgb(${v * .8 | 0},${v * 1.45 | 0},${v * .98 | 0})`;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .4, -len * .42, len, 0); g.quadraticCurveTo(len * .4, len * .42, 0, 0); g.fill();
      g.strokeStyle = 'rgba(170,200,150,.22)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * .9, 0); g.stroke();
      g.restore();
    }
  }
  return toTex(c);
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
/* 札の形（角丸）と、古い紙の地 */
function cardPaper(g, w, h) {
  g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 26); g.clip();
  g.fillStyle = '#ecdfc6'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(122,84,46,${r() * .08})`; g.beginPath(); g.arc(r() * w, r() * h, r() * 4, 0, TAU); g.fill(); }
  for (let i = 0; i < 7; i++) { const x = r() * w, y = r() * h, rr_ = 20 + r() * 60, gr = g.createRadialGradient(x, y, 2, x, y, rr_); gr.addColorStop(0, 'rgba(150,100,46,.18)'); gr.addColorStop(1, 'rgba(150,100,46,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  const v = g.createRadialGradient(w / 2, h / 2, w * .34, w / 2, h / 2, h * .66); v.addColorStop(0, 'rgba(110,70,30,0)'); v.addColorStop(1, 'rgba(110,70,30,.5)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(96,60,30,.35)'; g.lineWidth = 1;
  for (let i = 0; i < 3; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - .3) * 50; y += (r() - .4) * 40; g.lineTo(x, y); } g.stroke(); }
}
export function cardTex(suit = 'h', rank = '8') {
  const w = 320, h = 460, [c, g] = cv(w, h);
  cardPaper(g, w, h);
  const red = suit === 'h' || suit === 'd', ink = red ? '#96102c' : '#1d1218', S = SUIT[suit];
  g.strokeStyle = '#a88a4e'; g.lineWidth = 4; g.beginPath(); g.roundRect(13, 13, w - 26, h - 26, 17); g.stroke();
  g.lineWidth = 1.5; g.beginPath(); g.roundRect(20, 20, w - 40, h - 40, 12); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  for (let k = 0; k < 2; k++) { g.save(); if (k) { g.translate(w, h); g.rotate(Math.PI); } g.fillStyle = ink; g.font = 'bold 50px Georgia,serif'; g.fillText(rank, 46, 56); g.font = '42px Georgia,serif'; g.fillText(S, 46, 100); g.restore(); }
  const pip = (x, y, size) => { g.save(); g.translate(x, y); if (y > h / 2 + 4) g.rotate(Math.PI); g.font = `${size}px Georgia,serif`; g.fillStyle = ink; g.fillText(S, 0, 0); g.restore(); };
  const n = Number(rank);
  if (rank === 'A') {
    g.strokeStyle = '#a88a4e'; g.lineWidth = 2.5;
    for (const rad of [96, 108]) { g.beginPath(); g.arc(w / 2, h / 2, rad, 0, TAU); g.stroke(); }
    for (let i = 0; i < 32; i++) { const a = i / 32 * TAU; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 102, h / 2 + Math.sin(a) * 102, 3, 0, TAU); g.stroke(); }
    pip(w / 2, h / 2, 170);
  } else if (!n) { // 絵札：王冠と扇の衣装を上下対称に
    for (let k = 0; k < 2; k++) {
      g.save(); if (k) { g.translate(w, h); g.rotate(Math.PI); }
      g.beginPath(); g.rect(76, 72, w - 152, h / 2 - 72); g.clip();
      g.fillStyle = red ? '#7e1030' : '#2c1c3c'; g.fillRect(76, 72, w - 152, h);
      g.fillStyle = '#c9a65c';
      for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(w / 2, 172); g.lineTo(w / 2 + i * 26 - 7, 240); g.lineTo(w / 2 + i * 26 + 7, 240); g.fill(); }
      g.beginPath(); g.moveTo(122, 118); g.lineTo(122, 90); g.lineTo(141, 106); g.lineTo(160, 82); g.lineTo(179, 106); g.lineTo(198, 90); g.lineTo(198, 118); g.fill();
      g.fillStyle = '#efd8c4'; g.beginPath(); g.ellipse(160, 144, 26, 30, 0, 0, TAU); g.fill();
      g.fillStyle = '#3a1c14'; g.beginPath(); g.arc(150, 140, 3, 0, TAU); g.arc(170, 140, 3, 0, TAU); g.fill();
      g.fillStyle = '#a01c38'; g.beginPath(); g.ellipse(160, 158, 6, 3, 0, 0, TAU); g.fill();
      g.fillStyle = '#e9ddc6'; g.font = '34px Georgia,serif'; g.fillText(S, 108, 196); g.fillText(S, 212, 196);
      g.restore();
    }
    g.strokeStyle = '#a88a4e'; g.lineWidth = 4; g.strokeRect(76, 72, w - 152, h - 144);
  } else {
    const L = 108, M = 160, R_ = 212, T0 = 92, B0 = h - 92, C0 = h / 2;
    const q1 = T0 + (B0 - T0) / 3, q2 = T0 + (B0 - T0) * 2 / 3;
    const P = { 2: [[M, T0], [M, B0]], 3: [[M, T0], [M, C0], [M, B0]], 4: [[L, T0], [R_, T0], [L, B0], [R_, B0]], 5: [[L, T0], [R_, T0], [M, C0], [L, B0], [R_, B0]],
      7: [[L, T0], [R_, T0], [L, C0], [R_, C0], [L, B0], [R_, B0], [M, (T0 + C0) / 2]], 8: [[L, T0], [R_, T0], [L, C0], [R_, C0], [L, B0], [R_, B0], [M, (T0 + C0) / 2], [M, (C0 + B0) / 2]],
      10: [[L, T0], [R_, T0], [L, q1], [R_, q1], [L, q2], [R_, q2], [L, B0], [R_, B0], [M, (T0 + q1) / 2], [M, (q2 + B0) / 2]] };
    (P[n] || P[5]).forEach(([x, y]) => pip(x, y, 64));
  }
  const t = toTex(c, false); return t;
}
/* 表と裏を1枚に並べる（左＝表、右＝裏） */
export function cardAtlas(suit, rank) {
  const [c, g] = cv(640, 460);
  g.drawImage(cardTex(suit, rank).image, 0, 0); g.drawImage(cardBack().image, 320, 0);
  return toTex(c, false);
}
export function cardBack() {
  const w = 320, h = 460, [c, g] = cv(w, h);
  cardPaper(g, w, h);
  g.fillStyle = '#5e0f28'; g.beginPath(); g.roundRect(20, 20, w - 40, h - 40, 14); g.fill();
  g.save(); g.clip();
  g.strokeStyle = 'rgba(206,170,96,.55)'; g.lineWidth = 2;
  for (let i = -20; i < 30; i++) { g.beginPath(); g.moveTo(i * 30, 0); g.lineTo(i * 30 + h, h); g.moveTo(i * 30, 0); g.lineTo(i * 30 - h, h); g.stroke(); }
  g.restore();
  g.fillStyle = '#5e0f28'; g.beginPath(); g.ellipse(w / 2, h / 2, 62, 80, 0, 0, TAU); g.fill();
  g.strokeStyle = '#c9a65c'; g.lineWidth = 4; g.stroke(); g.lineWidth = 3; g.beginPath(); g.roundRect(30, 30, w - 60, h - 60, 10); g.stroke();
  g.fillStyle = '#d8bd7a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '92px Georgia,serif'; g.fillText('♥', w / 2, h / 2 + 4);
  g.fillStyle = 'rgba(236,223,198,.16)'; for (let i = 0; i < 500; i++) g.fillRect(r() * w, r() * h, 2, 2);
  return toTex(c, false);
}

/* 白磁の絵付け：小薔薇のつる、葉、青い小花、金の帯。u=ひと回り */
export function porcelain(seed = 3, bg = '#f2e9de') {
  const [c, g] = cv(1024, 512), rnd = rng(seed);
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);
  const leaf = (x, y, a, s) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = rnd() < .5 ? '#4e7458' : '#6e9068'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * .5, -s * .45, s, 0); g.quadraticCurveTo(s * .5, s * .45, 0, 0); g.fill();
    g.strokeStyle = 'rgba(30,60,40,.7)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * .85, 0); g.stroke(); g.restore();
  };
  const rose = (x, y, s) => {
    for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + rnd(); leaf(x + Math.cos(a) * s * .7, y + Math.sin(a) * s * .7, a, s * 1.15); }
    g.fillStyle = '#b8385a'; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    for (let ring = 0; ring < 4; ring++) {
      const rad = s * (.92 - ring * .22), m = 5 - Math.min(2, ring);
      for (let k = 0; k < m; k++) {
        const a = k * TAU / m + ring * 1.1 + rnd() * .5;
        g.fillStyle = ['#d86a80', '#c23c5e', '#a81e46', '#8a0f34'][ring];
        g.beginPath(); g.ellipse(x + Math.cos(a) * rad * .34, y + Math.sin(a) * rad * .34, rad * .62, rad * .46, a, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(255,214,218,.8)'; g.lineWidth = 1.6; g.beginPath(); g.arc(x + Math.cos(a) * rad * .34, y + Math.sin(a) * rad * .34, rad * .46, a - 1, a + 1); g.stroke();
      }
    }
    g.fillStyle = '#5c0420'; g.beginPath(); g.arc(x, y, s * .12, 0, TAU); g.fill();
  };
  const blue = (x, y, s) => { g.fillStyle = '#5a6cae'; for (let k = 0; k < 5; k++) { const a = k * TAU / 5; g.beginPath(); g.arc(x + Math.cos(a) * s, y + Math.sin(a) * s, s * .66, 0, TAU); g.fill(); } g.fillStyle = '#e3bc5e'; g.beginPath(); g.arc(x, y, s * .55, 0, TAU); g.fill(); };
  // つる
  g.strokeStyle = '#5b7a58'; g.lineWidth = 3.5; g.beginPath();
  for (let x = 0; x <= 1024; x += 8) { const y = 268 + Math.sin(x / 1024 * TAU * 4) * 62; x ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  for (let i = 0; i < 40; i++) { const x = i * 26 + 8, y = 268 + Math.sin(x / 1024 * TAU * 4) * 62; leaf(x, y, (i & 1 ? 1 : -1) * (.9 + rnd() * .5), 26 + rnd() * 14); }
  for (let i = 0; i < 4; i++) { const x = 64 + i * 256; rose(x, 268 + Math.sin(x / 1024 * TAU * 4) * 62, 50); rose(x + 128, 268 + Math.sin((x + 128) / 1024 * TAU * 4) * 62, 30); blue(x + 74, 190, 9); blue(x + 190, 356, 8); blue(x + 30, 386, 7); blue(x + 160, 152, 7); }
  // 金の帯と点描
  g.fillStyle = '#b79250'; g.fillRect(0, 26, 1024, 20); g.fillRect(0, 58, 1024, 5); g.fillRect(0, 462, 1024, 16); g.fillRect(0, 442, 1024, 4);
  g.fillStyle = '#efdcae'; for (let x = 8; x < 1024; x += 16) { g.beginPath(); g.arc(x, 36, 4, 0, TAU); g.fill(); g.beginPath(); g.arc(x + 8, 470, 3, 0, TAU); g.fill(); }
  g.fillStyle = '#b79250'; for (let x = 0; x < 1024; x += 32) { g.beginPath(); g.arc(x + 16, 82, 5, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x, 63); g.quadraticCurveTo(x + 16, 90, x + 32, 63); g.lineWidth = 2.5; g.strokeStyle = '#b79250'; g.stroke(); }
  return toTex(c);
}
/* 受け皿の絵付け（真上から見た円） */
export function saucerPaint() {
  const n = 512, [c, g] = cv(n), h = n / 2, rnd = rng(17);
  g.fillStyle = '#f2e9de'; g.fillRect(0, 0, n, n);
  g.strokeStyle = '#b79250';
  for (const [rad, w] of [[246, 14], [228, 3], [150, 4], [140, 1.5]]) { g.lineWidth = w; g.beginPath(); g.arc(h, h, rad, 0, TAU); g.stroke(); }
  for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; g.lineWidth = 2; g.beginPath(); g.arc(h + Math.cos(a) * 214, h + Math.sin(a) * 214, 13, a + Math.PI - 1.3, a + Math.PI + 1.3); g.stroke(); }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, x = h + Math.cos(a) * 186, y = h + Math.sin(a) * 186;
    for (const d of [-1, 1]) { g.save(); g.translate(x, y); g.rotate(a + d * Math.PI / 2); g.fillStyle = '#557a5c'; g.beginPath(); g.moveTo(8, 0); g.quadraticCurveTo(26, -13, 46, 0); g.quadraticCurveTo(26, 13, 8, 0); g.fill(); g.restore(); }
    g.fillStyle = '#b8385a'; g.beginPath(); g.arc(x, y, 17, 0, TAU); g.fill();
    g.fillStyle = '#8a0f34'; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + (rnd() - .5) * 9, y + (rnd() - .5) * 9, 6, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(255,214,218,.85)'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 11, a, a + 4); g.stroke(); g.strokeStyle = '#b79250';
  }
  return toTex(c, false);
}

/* ハートのカップ：大きな深紅のハートを金で縁取り、まわりに小薔薇の花輪と唐草 */
export function heartPorcelain() {
  const [c, g] = cv(1024, 512), rnd = rng(29);
  g.fillStyle = '#f2e9de'; g.fillRect(0, 0, 1024, 512);
  const heart = (x, y, s) => { g.beginPath(); g.moveTo(x, y + s * .9); g.bezierCurveTo(x - s * 1.35, y, x - s * .85, y - s * .95, x, y - s * .34); g.bezierCurveTo(x + s * .85, y - s * .95, x + s * 1.35, y, x, y + s * .9); g.closePath(); };
  const bloom = (x, y, s) => {
    for (const a of [rnd() * TAU, rnd() * TAU]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#577c5e'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s, -s * .9, s * 2.3, 0); g.quadraticCurveTo(s, s * .9, 0, 0); g.fill(); g.restore(); }
    g.fillStyle = '#c0405f'; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    g.fillStyle = '#8c1434'; g.beginPath(); g.arc(x + 1, y + 1, s * .55, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,218,220,.85)'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, s * .72, rnd() * 3, rnd() * 3 + 3.6); g.stroke(); g.beginPath(); g.arc(x, y, s * .34, rnd() * 3, rnd() * 3 + 3); g.stroke();
  };
  for (let i = 0; i < 4; i++) {
    const x = 128 + i * 256, y = 232;
    g.fillStyle = '#8f0f2c'; heart(x, y, 68); g.fill();
    g.strokeStyle = '#b79250'; g.lineWidth = 7; heart(x, y, 68); g.stroke();
    g.strokeStyle = 'rgba(255,224,200,.65)'; g.lineWidth = 2; heart(x, y + 3, 54); g.stroke();
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU + .2; bloom(x + Math.cos(a) * 112 + (rnd() - .5) * 8, y + Math.sin(a) * 104 + (rnd() - .5) * 8, k % 2 ? 9 : 14); }
    // つなぎの唐草と青い小花
    g.strokeStyle = '#b79250'; g.lineWidth = 3;
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x + 128, y + d * 20); g.bezierCurveTo(x + 150, y + d * 90, x + 104, y + d * 120, x + 112, y + d * 76); g.moveTo(x + 128, y + d * 20); g.bezierCurveTo(x + 106, y + d * 90, x + 152, y + d * 120, x + 144, y + d * 76); g.stroke(); }
    g.fillStyle = '#5a6cae'; for (let k = 0; k < 5; k++) { const a = k * TAU / 5; g.beginPath(); g.arc(x + 128 + Math.cos(a) * 9, y + Math.sin(a) * 9, 6, 0, TAU); g.fill(); }
    g.fillStyle = '#e3bc5e'; g.beginPath(); g.arc(x + 128, y, 5, 0, TAU); g.fill();
  }
  g.fillStyle = '#b79250'; g.fillRect(0, 26, 1024, 22); g.fillRect(0, 60, 1024, 5); g.fillRect(0, 468, 1024, 16);
  g.fillStyle = '#efdcae'; for (let x = 8; x < 1024; x += 16) { g.beginPath(); g.arc(x, 37, 4, 0, TAU); g.fill(); }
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
  const n = 1024, h = n / 2, [c, g] = cv(n), rnd = rng(77);
  const gr = g.createRadialGradient(h * .92, h * .86, 40, h, h, h);
  gr.addColorStop(0, '#efe2cc'); gr.addColorStop(.6, '#dcc7ae'); gr.addColorStop(.86, '#c2a488'); gr.addColorStop(1, '#6e5040');
  g.fillStyle = gr; g.beginPath(); g.arc(h, h, h, 0, TAU); g.fill();
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(96,62,36,${rnd() * .09})`; g.beginPath(); g.arc(rnd() * n, rnd() * n, rnd() * 7, 0, TAU); g.fill(); }
  for (let i = 0; i < 14; i++) { const x = rnd() * n, y = rnd() * n, rd = 40 + rnd() * 130, st = g.createRadialGradient(x, y, 4, x, y, rd); st.addColorStop(0, 'rgba(128,80,36,.2)'); st.addColorStop(1, 'rgba(128,80,36,0)'); g.fillStyle = st; g.beginPath(); g.arc(h, h, h - 4, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(70,40,26,.4)'; g.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) { let x = h, y = h; const a = rnd() * TAU; x += Math.cos(a) * 470; y += Math.sin(a) * 470; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x -= Math.cos(a) * 40 + (rnd() - .5) * 46; y -= Math.sin(a) * 40 + (rnd() - .5) * 46; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = '#3a2028';
  for (const [rad, w] of [[492, 10], [470, 3], [438, 3], [286, 4], [272, 1.5]]) { g.lineWidth = w; g.beginPath(); g.arc(h, h, rad, 0, TAU); g.stroke(); }
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * TAU; g.lineWidth = i % 5 ? 4 : 12;
    g.beginPath(); g.moveTo(h + Math.sin(a) * 470, h - Math.cos(a) * 470); g.lineTo(h + Math.sin(a) * 438, h - Math.cos(a) * 438); g.stroke();
  }
  // 中央の唐草
  g.lineWidth = 3; g.strokeStyle = '#8a6a3c';
  for (let i = 0; i < 12; i++) {
    g.save(); g.translate(h, h); g.rotate(i / 12 * TAU);
    g.beginPath(); g.moveTo(0, -70); g.bezierCurveTo(58, -110, 72, -196, 20, -214); g.bezierCurveTo(-16, -222, -22, -176, 14, -178);
    g.moveTo(0, -70); g.bezierCurveTo(-58, -110, -72, -196, -20, -214); g.moveTo(0, -214); g.lineTo(0, -262); g.stroke();
    g.beginPath(); g.arc(0, -266, 6, 0, TAU); g.stroke(); g.restore();
  }
  g.lineWidth = 4; g.beginPath(); g.arc(h, h, 68, 0, TAU); g.stroke();
  g.fillStyle = '#6b4a2a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 40px Georgia,serif';
  g.fillText('Wonderland', h, h + 232);
  return toTex(c, false);
}

/* 屋根のうろこ瓦 */
export function roofTiles() {
  const n = 256, [c, g] = cv(n), rnd = rng(61), w = 32, h = 32;
  g.fillStyle = '#c4bcc8'; g.fillRect(0, 0, n, n);
  for (let row = n / h; row >= -1; row--) for (let i = -1; i <= n / w; i++) {
    const x = i * w + (row & 1) * w / 2, y = row * h, v = 150 + rnd() * 90 | 0;
    const gr = g.createLinearGradient(0, y - 6, 0, y + h + 10); gr.addColorStop(0, `rgb(${v - 70},${v - 76},${v - 62})`); gr.addColorStop(1, `rgb(${v + 14},${v + 6},${v + 20})`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + w, y - 8); g.lineTo(x + w, y + h * .5); g.quadraticCurveTo(x + w, y + h, x + w / 2, y + h + 5); g.quadraticCurveTo(x, y + h, x, y + h * .5); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,18,36,.75)'; g.lineWidth = 2.5; g.stroke();
  }
  const t = toTex(c); t.repeat.set(5, 2); return t;
}
/* 織り模様のテーブル布 */
export function damask() {
  const n = 256, [c, g] = cv(n), rnd = rng(63);
  g.fillStyle = '#e6dad8'; g.fillRect(0, 0, n, n);
  const motif = (x, y) => { g.save(); g.translate(x, y); g.fillStyle = 'rgba(178,150,160,.5)';
    for (let k = 0; k < 4; k++) { g.rotate(TAU / 4); g.beginPath(); g.moveTo(0, -6); g.bezierCurveTo(20, -18, 16, -40, 0, -46); g.bezierCurveTo(-16, -40, -20, -18, 0, -6); g.fill(); g.beginPath(); g.arc(22, -22, 5, 0, TAU); g.fill(); }
    g.restore(); };
  for (const [x, y] of [[0, 0], [128, 128], [256, 0], [0, 256], [256, 256]]) motif(x, y);
  motif(128, 0); motif(0, 128); motif(256, 128); motif(128, 256);
  for (let i = 0; i < 5000; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.16)' : 'rgba(110,86,100,.12)'; g.fillRect(rnd() * n, rnd() * n, 1 + rnd() * 3, 1); }
  return toTex(c);
}
/* 物の下の柔らかい影 */
export function softShadow() {
  const n = 128, [c, g] = cv(n);
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,.72)'); gr.addColorStop(.55, 'rgba(0,0,0,.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, n, n);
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
