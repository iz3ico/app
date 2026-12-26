// 画像素材はすべてコードで描く。
import * as THREE from 'three';
import { rng } from './util.js';

export function canvas(w, h, draw, { repeat = 0, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}

// 床：六角タイル／四角タイル／格子。下地の色と目地の光を別の画像にする。
export function floorTex(kind, base, alt, line) {
  const S = 512;
  const paint = (g, emissive) => {
    const R = rng(11);
    g.fillStyle = emissive ? '#000' : base; g.fillRect(0, 0, S, S);
    if (kind === 'hex') {
      const r = S / 8 / Math.sqrt(3) * 2, w = Math.sqrt(3) * r, h = 1.5 * r;
      const cols = Math.round(S / w), rows = Math.round(S / h);
      const cw = S / cols, ch = S / rows;
      for (let j = -1; j <= rows; j++) for (let i = -1; i <= cols; i++) {
        const x = i * cw + (j & 1 ? cw / 2 : 0), y = j * ch;
        const k = R();
        g.beginPath();
        for (let v = 0; v < 6; v++) { const a = v * Math.PI / 3 + Math.PI / 6; const px = x + Math.cos(a) * cw / Math.sqrt(3) * 0.95, py = y + Math.sin(a) * ch / 1.5 * 0.95; v ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.closePath();
        if (!emissive) { g.fillStyle = k < 0.3 ? alt : base; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.stroke(); }
        else if (k > 0.94) { g.strokeStyle = line; g.lineWidth = 4; g.stroke(); }
      }
    } else {
      const n = 4, s = S / n;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const k = R();
        if (!emissive) {
          g.fillStyle = k < 0.35 ? alt : base; g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6);
          g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 2; g.strokeRect(i * s + 9, j * s + 9, s - 18, s - 18);
          for (const [dx, dy] of [[18, 18], [s - 18, 18], [18, s - 18], [s - 18, s - 18]]) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(i * s + dx, j * s + dy, 3, 0, 7); g.fill(); }
        }
      }
      if (emissive) {
        g.strokeStyle = line; g.lineWidth = kind === 'grid' ? 6 : 3;
        for (let i = 0; i <= n; i += kind === 'grid' ? 1 : 2) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, S); g.moveTo(0, i * s); g.lineTo(S, i * s); g.stroke(); }
      }
    }
  };
  const map = canvas(S, S, g => paint(g, false), { repeat: 1 });
  const emi = canvas(S, S, g => paint(g, true), { repeat: 1 });
  const rough = canvas(S, S, g => {
    const R = rng(3);
    g.fillStyle = '#606060'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) { const v = 60 + R() * 70 | 0; g.fillStyle = `rgba(${v},${v},${v},0.25)`; g.beginPath(); g.ellipse(R() * S, R() * S, 4 + R() * 30, 2 + R() * 10, R() * 3, 0, 7); g.fill(); }
  }, { repeat: 1, srgb: false });
  return { map, emi, rough };
}

export function windowTex(seed, cols = 8, rows = 24) {
  return canvas(128, 384, (g, w, h) => {
    const R = rng(seed);
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const colors = ['#8ff4ff', '#ff9ad8', '#fff1c4', '#b9a2ff', '#ffffff'];
    const main = colors[Math.floor(R() * colors.length)];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      if (R() < 0.45) continue;
      g.globalAlpha = 0.35 + R() * 0.65; g.fillStyle = R() < 0.8 ? main : colors[Math.floor(R() * colors.length)];
      g.fillRect(i * w / cols + 2, j * h / rows + 3, w / cols - 4, h / rows - 6);
    }
  }, { repeat: 1 });
}

export function billboardTex(title, sub, c1, c2) {
  return canvas(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.globalAlpha = 0.55; g.fillRect(8, 8, w - 16, h - 16); g.globalAlpha = 1;
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = 'rgba(255,255,255,0.18)'; for (let y = 16; y < h - 16; y += 8) g.fillRect(16, y, w - 32, 2);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 96; do { g.font = `900 italic ${size}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`; size -= 4; } while (g.measureText(title).width > w - 60);
    g.fillText(title, w / 2, h / 2 - 22);
    g.font = '700 30px "Segoe UI", "Helvetica Neue", Arial, sans-serif'; g.fillText(sub, w / 2, h - 52);
  });
}

export function radialTex(stops, size = 128) {
  return canvas(size, size, g => {
    const r = size / 2, gr = g.createRadialGradient(r, r, 0, r, r, r);
    for (const [k, c] of stops) gr.addColorStop(k, c);
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
  });
}

export function numberTex(n) {
  return canvas(96, 96, g => {
    g.fillStyle = 'rgba(20,10,60,0.85)'; g.beginPath(); g.arc(48, 48, 40, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#fff'; g.font = '900 52px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(n), 48, 52);
  });
}

// 楽曲ジャケット
export function jacket(song, size = 480) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), R = rng(song.bpm * 7), [a, b, d] = song.colors;
  const gr = g.createLinearGradient(0, 0, size, size); gr.addColorStop(0, a); gr.addColorStop(0.55, d); gr.addColorStop(1, b);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  g.save(); g.scale(size / 480, size / 480);
  g.globalAlpha = 0.9;
  if (song.id === 'candy') {
    for (let i = 0; i < 11; i++) { g.strokeStyle = i % 2 ? '#ffffff' : '#ff4fc3'; g.lineWidth = 16; g.beginPath(); g.arc(240, 215, 24 + i * 24, i * 0.7, i * 0.7 + 4.2); g.stroke(); }
    for (let i = 0; i < 26; i++) { g.fillStyle = '#fff'; g.beginPath(); g.arc(R() * 480, R() * 480, 3 + R() * 9, 0, 7); g.fill(); }
  } else if (song.id === 'fever') {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(240, 250, 110, Math.PI, 0); g.fill();
    for (let i = 0; i < 16; i++) { const x = i * 31; const h = 60 + R() * 170; g.fillStyle = i % 2 ? '#1c1670' : '#2a1f9a'; g.fillRect(x, 330 - h, 28, h); g.fillStyle = '#ffd1ee'; for (let y = 330 - h + 10; y < 320; y += 18) if (R() < 0.6) g.fillRect(x + 6, y, 16, 7); }
    g.strokeStyle = '#fff'; g.lineWidth = 3; for (let i = 0; i < 8; i++) { const y = 336 + i * i * 2.6; g.beginPath(); g.moveTo(0, y); g.lineTo(480, y); g.stroke(); }
    for (let x = -600; x < 1100; x += 90) { g.beginPath(); g.moveTo(240, 320); g.lineTo(x, 480); g.stroke(); }
  } else if (song.id === 'bubble') {
    g.strokeStyle = '#fff'; g.lineWidth = 5;
    for (let i = 0; i < 16; i++) { let x = R() * 480, y = R() * 480; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { if (k % 2) x += (R() - 0.5) * 200; else y += (R() - 0.5) * 200; g.lineTo(x, y); } g.stroke(); g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke(); }
    for (let i = 0; i < 12; i++) { const x = 60 + R() * 360, y = 50 + R() * 330, r = 18 + R() * 48; const bg = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r); bg.addColorStop(0, 'rgba(255,255,255,0.95)'); bg.addColorStop(0.3, 'rgba(255,255,255,0.15)'); bg.addColorStop(0.95, 'rgba(255,255,255,0.55)'); g.fillStyle = bg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  } else if (song.id === 'paradise') {
    for (let i = 0; i < 28; i++) { const an = i / 28 * Math.PI * 2; g.fillStyle = i % 2 ? 'rgba(255,255,255,0.75)' : 'rgba(255,232,120,0.55)'; g.beginPath(); g.moveTo(240, 210); g.arc(240, 210, 420, an, an + 0.11); g.fill(); }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(262, 70); g.lineTo(166, 244); g.lineTo(236, 232); g.lineTo(208, 372); g.lineTo(322, 180); g.lineTo(250, 190); g.closePath(); g.fill();
  } else {
    for (let i = 0; i < 150; i++) { const an = R() * 7, r0 = 40 + R() * 100, r1 = r0 + 30 + R() * 190; g.strokeStyle = i % 3 ? '#fff' : '#2ff3ff'; g.lineWidth = 1 + R() * 4; g.beginPath(); g.moveTo(240 + Math.cos(an) * r0, 215 + Math.sin(an) * r0); g.lineTo(240 + Math.cos(an) * r1, 215 + Math.sin(an) * r1); g.stroke(); }
    const sg = g.createRadialGradient(240, 215, 0, 240, 215, 110); sg.addColorStop(0, '#fff'); sg.addColorStop(0.45, '#fff'); sg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sg; g.fillRect(110, 85, 260, 260);
  }
  g.globalAlpha = 1;
  const sh = g.createLinearGradient(0, 300, 0, 480); sh.addColorStop(0, 'rgba(20,5,60,0)'); sh.addColorStop(1, 'rgba(20,5,60,0.82)');
  g.fillStyle = sh; g.fillRect(0, 300, 480, 180);
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  let fs = 52; do { g.font = `900 italic ${fs}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`; fs -= 2; } while (g.measureText(song.title).width > 436);
  g.fillText(song.title, 22, 430);
  g.font = '700 22px "Segoe UI", "Helvetica Neue", Arial, sans-serif'; g.fillText(`BEATSHOT  /  ${song.bpm} BPM`, 24, 462);
  g.restore();
  return c;
}
