// 屋内：消防署・病院・住宅（和室）・マンションのロビー
import * as THREE from 'three';
import { Kit, sign, sprite } from '../build.js';
import { mat, glow, textTex, canvasTex } from '../materials.js';
import { rng, pick } from '../util.js';
import { litMat } from './town.js';

// 一直線の壁。holes: {at(中心), w, y0, y1, glass} y0=0 は出入り口
function wallRun(k, axis, c, a, b, { h = 3, t = .16, m, holes = [], solid = true, base = true } = {}) {
  const seg = (from, to, y0, y1) => { if (to - from < .01 || y1 - y0 < .01) return; const L = to - from, mid = (from + to) / 2, y = (y0 + y1) / 2; axis === 'x' ? k.box(m, mid, y, c, L, y1 - y0, t) : k.box(m, c, y, mid, t, y1 - y0, L); };
  const col = (from, to) => { if (!solid || to - from < .01) return; axis === 'x' ? k.solid((from + to) / 2, c, to - from, t + .02) : k.solid(c, (from + to) / 2, t + .02, to - from); };
  let p = a, q = a;
  for (const o of [...holes].sort((u, v) => u.at - v.at)) {
    const l = o.at - o.w / 2, r = o.at + o.w / 2; seg(p, l, 0, h); seg(l, r, o.y1, h); seg(l, r, 0, o.y0 || 0); p = r;
    if (!o.y0) { col(q, l); q = r; }
    const frame = mat('metal', 0x6d737a);
    for (const e of [l, r]) axis === 'x' ? k.box(frame, e, (o.y0 + o.y1) / 2, c, .05, o.y1 - o.y0, t + .03) : k.box(frame, c, (o.y0 + o.y1) / 2, e, t + .03, o.y1 - o.y0, .05);
    axis === 'x' ? k.box(frame, o.at, o.y1, c, o.w, .05, t + .03) : k.box(frame, c, o.y1, o.at, t + .03, .05, o.w);
    if (o.y0) { axis === 'x' ? k.box(frame, o.at, o.y0, c, o.w + .1, .05, t + .08) : k.box(frame, c, o.y0, o.at, t + .08, .05, o.w + .1); }
    if (o.glass) { axis === 'x' ? k.plane(mat('glass', 0xbcd8e4), o.at, (o.y0 + o.y1) / 2, c, o.w, o.y1 - o.y0) : k.plane(mat('glass', 0xbcd8e4), c, (o.y0 + o.y1) / 2, o.at, o.w, o.y1 - o.y0, 0, Math.PI / 2); if (o.w > 1) axis === 'x' ? k.box(frame, o.at, (o.y0 + o.y1) / 2, c, .04, o.y1 - o.y0, .05) : k.box(frame, c, (o.y0 + o.y1) / 2, o.at, .05, o.y1 - o.y0, .04); }
  }
  seg(p, b, 0, h); col(q, b);
}

export function buildPlaces(env) {
  const g = new THREE.Group(), colliders = [], indoors = [], doors = [], interact = [];
  const done = k => { g.add(k.build()); colliders.push(...k.colliders); };
  const post = (tx, x, y, z, ry, w, h, emissive) => { const s = sign(tx, w, h, emissive); s.position.set(x, y, z); s.rotation.y = ry; g.add(s); return s; };
  const lamp = (k, x, y, z, color = 0xfff3e2, i = 2, d = 8, panel = true) => { env.spots.push({ x, y: y - .25, z, color, i, d, indoor: true }); if (panel) k.box(glow(color, 1.7), x, y, z, .9, .025, .3); };
  // 引き戸・自動ドア（近づくと開く）
  const slide = (x, z, axis, w, h, parts, kind = 'auto') => {
    const col = { x0: x - (axis === 'x' ? w / 2 : .08), x1: x + (axis === 'x' ? w / 2 : .08), z0: z - (axis === 'x' ? .08 : w / 2), z1: z + (axis === 'x' ? .08 : w / 2), on: true }; colliders.push(col);
    const leaves = [];
    for (let i = 0; i < parts; i++) {
      const lw = w / parts, k = new Kit('door'), dir = parts === 1 ? 1 : (i ? 1 : -1), off = parts === 1 ? 0 : (i - .5) * lw;
      const frame = mat('metal', kind === 'wood' ? 0x6a4a34 : 0x9aa1a8), fill = kind === 'wood' ? mat('frost', 0xf3efe2) : mat('glass', 0xbfe0ec);
      for (const [ox, oy, fw, fh] of [[0, h - .04, lw, .08], [0, .05, lw, .1], [-lw / 2 + .03, h / 2, .06, h], [lw / 2 - .03, h / 2, .06, h], [0, 1.0, lw, .05]]) axis === 'x' ? k.box(frame, ox, oy, 0, fw, fh, .05) : k.box(frame, 0, oy, ox, .05, fh, fw);
      axis === 'x' ? k.plane(fill, 0, h / 2, 0, lw - .1, h - .15) : k.plane(fill, 0, h / 2, 0, lw - .1, h - .15, 0, Math.PI / 2);
      if (kind === 'wood') for (let j = 1; j < 5; j++) axis === 'x' ? k.box(frame, 0, j * h / 5, 0, lw, .022, .045) : k.box(frame, 0, j * h / 5, 0, .045, .022, lw);
      k.build(); const node = k.group; node.position.set(x + (axis === 'x' ? off : 0), 0, z + (axis === 'x' ? 0 : off)); g.add(node);
      leaves.push({ node, base: node.position.clone(), move: new THREE.Vector3(axis === 'x' ? dir * lw * .92 : 0, 0, axis === 'x' ? 0 : dir * lw * .92) });
    }
    doors.push({ x, z, leaves, col, open: 0, want: false, kind });
  };
  const floor = (k, m, x0, x1, z0, z1, y = .012) => k.box(m, (x0 + x1) / 2, y - .01, (z0 + z1) / 2, x1 - x0, .02, z1 - z0);
  const ceil = (k, m, x0, x1, z0, z1, y) => k.box(m, (x0 + x1) / 2, y + .04, (z0 + z1) / 2, x1 - x0, .08, z1 - z0);
  const chair = (k, x, z, ry, color = 0x39465a) => { const c = Math.cos(ry), s = Math.sin(ry); k.rbox(mat('fabric', color), x, .47, z, .46, .09, .46, .03, ry); k.rbox(mat('fabric', color), x - s * .21, .82, z - c * .21, .44, .48, .07, .03, ry); k.cyl(mat('metal', 0x8a9096), x, .24, z, .03, .4, 8); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; k.box(mat('plastic', 0x25282c), x + Math.sin(a) * .14, .05, z + Math.cos(a) * .14, .04, .04, .3, a); } k.shade(x, 0, z, .8, .8); };
  const desk = (k, x, z, w, d, ry = 0) => { const c = Math.abs(Math.cos(ry)) > .5; k.rbox(mat('wood', 0xcdb08c), x, .73, z, w, .045, d, .012, ry); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const lx = sx * (w / 2 - .06), lz = sz * (d / 2 - .06); k.box(mat('metal', 0x70767d), x + (c ? lx : lz), .36, z + (c ? lz : lx), .045, .72, .045); } k.solid(x, z, c ? w : d, c ? d : w); k.shade(x, 0, z, (c ? w : d) * 1.2, (c ? d : w) * 1.3); };
  const screen = (k, x, y, z, ry, w, h, draw) => { const s = Math.sin(ry), c = Math.cos(ry); k.rbox(mat('plastic', 0x16181c), x, y, z, w + .03, h + .03, .035, .008, ry); k.box(mat('plastic', 0x2a2d32), x - s * .03, y - h / 2 - .07, z - c * .03, .05, .14, .03, ry); k.box(mat('plastic', 0x2a2d32), x - s * .02, y - h / 2 - .14, z - c * .02, .2, .012, .16, ry); post(canvasTex(384, 224, draw, { repeat: false }), x + s * .02, y, z + c * .02, ry, w, h, .95); };
  const uiDraw = (title, seed) => g2 => { const r = rng(seed); g2.fillStyle = '#0b1830'; g2.fillRect(0, 0, 384, 224); g2.fillStyle = '#163258'; g2.fillRect(0, 0, 384, 30); g2.fillStyle = '#cfe4ff'; g2.font = 'bold 17px sans-serif'; g2.fillText(title, 10, 21); for (let i = 0; i < 7; i++) { g2.fillStyle = r() < .25 ? '#ff6a5a' : '#4fd8ff'; g2.fillRect(12, 46 + i * 24, 8, 12); g2.fillStyle = '#9fb8d8'; g2.fillRect(28, 49 + i * 24, 60 + r() * 100, 6); g2.fillStyle = '#4a6a98'; g2.fillRect(200, 49 + i * 24, 30 + r() * 150, 6); } };
  const mapDraw = g2 => { g2.fillStyle = '#e9ecdf'; g2.fillRect(0, 0, 384, 224); g2.fillStyle = '#a9c98a'; g2.fillRect(60, 40, 80, 60); g2.strokeStyle = '#fff'; g2.lineWidth = 12; g2.beginPath(); g2.moveTo(0, 130); g2.lineTo(384, 130); g2.moveTo(170, 0); g2.lineTo(170, 224); g2.moveTo(170, 60); g2.lineTo(384, 60); g2.stroke(); g2.fillStyle = '#c8332c'; g2.beginPath(); g2.arc(40, 110, 7, 0, 7); g2.fill(); g2.fillStyle = '#2c6fc8'; g2.beginPath(); g2.arc(320, 160, 7, 0, 7); g2.fill(); g2.fillStyle = '#222'; g2.font = 'bold 16px sans-serif'; g2.fillText('東雲市 管内図', 250, 20); g2.fillText('消防署', 16, 96); g2.fillText('総合病院', 296, 184); g2.fillText('中央公園', 70, 74); };

  // ========== 消防署 ==========
  {
    const k = new Kit('station'), brick = mat('tile', 0xc9b8a4), inner = mat('plaster', 0xe6e2d8), steel = mat('metal', 0xa8aeb4), red = mat('carpaint', 0xb51219);
    floor(k, mat('concrete', 0x9c9e9e), -68, -52, -24, -8); floor(k, mat('lino', 0xd6d8d2), -52, -40, -28, -10);
    for (const x of [-64, -56]) for (const o of [-1.7, 1.7]) k.box(mat('paint', 0xe0b21c), x + o, .016, -16.5, .1, .006, 12);
    k.box(mat('paint', 0xe0b21c), -60, .016, -22.6, 15.4, .006, .1);
    wallRun(k, 'z', -68, -28, -10, { h: 4.6, t: .24, m: brick, holes: [{ at: -20, w: 2.4, y0: 1.4, y1: 2.9, glass: true }] });
    wallRun(k, 'x', -28, -68, -40, { h: 4.6, t: .24, m: brick });
    wallRun(k, 'x', -24, -68, -52, { h: 4.6, m: inner });
    wallRun(k, 'z', -52, -28, -10, { h: 4.6, m: inner, holes: [{ at: -14.3, w: 1.5, y0: 0, y1: 2.3 }, { at: -17.3, w: 2.2, y0: 1.0, y1: 2.2, glass: true }] });
    wallRun(k, 'z', -40, -28, -10, { h: 4.6, t: .24, m: brick, holes: [{ at: -14.5, w: 2.6, y0: 1.0, y1: 2.4, glass: true }, { at: -23.5, w: 2.6, y0: 1.0, y1: 2.4, glass: true }] });
    wallRun(k, 'x', -10, -52, -40, { h: 4.6, t: .2, m: brick, holes: [{ at: -46.3, w: 1.6, y0: 0, y1: 2.3 }, { at: -49.6, w: 3, y0: 1.0, y1: 2.4, glass: true }, { at: -42.6, w: 2.8, y0: 1.0, y1: 2.4, glass: true }] });
    wallRun(k, 'x', -19, -52, -40, { h: 3.2, m: inner, holes: [{ at: -46.3, w: 1.4, y0: 0, y1: 2.3 }] });
    { const L = { h: 3.2, t: .02, m: inner, solid: false }; // 事務室・休憩室の内壁
      wallRun(k, 'x', -27.86, -51.9, -40.14, L); wallRun(k, 'z', -40.14, -27.86, -10.12, { ...L, holes: [{ at: -14.5, w: 2.6, y0: 1.0, y1: 2.4 }, { at: -23.5, w: 2.6, y0: 1.0, y1: 2.4 }] });
      wallRun(k, 'x', -10.12, -51.9, -40.14, { ...L, holes: [{ at: -46.3, w: 1.6, y0: 0, y1: 2.3 }, { at: -49.6, w: 3, y0: 1.0, y1: 2.4 }, { at: -42.6, w: 2.8, y0: 1.0, y1: 2.4 }] }); }
    ceil(k, mat('paint', 0xb8bcc0), -68, -52, -28, -10, 4.6); ceil(k, mat('plaster', 0xdcd8d0), -52, -40, -28, -10, 3.2);
    // 車庫の前面と巻き上げたシャッター
    for (const x of [-68, -60, -52]) { k.box(brick, x, 2.3, -10, .5, 4.6, .4); k.solid(x, -10, .5, .4); for (let i = 0; i < 4; i++) k.box(mat('matte', i % 2 ? 0x1c1c1c : 0xe0b21c), x, .2 + i * .2, -9.78, .5, .2, .03); }
    k.cyl(steel, -60, 4.35, -10.1, .24, 15.6, 16, 0, 0, Math.PI / 2); k.box(brick, -54, 5.9, -10, 28.4, 2.6, .4);
    for (let i = 0; i < 9; i++) { k.box(litMat(0xcfe4ff), -66 + i * 3, 6.0, -9.78, 1.7, 1.3, .04); k.box(mat('metal', 0x50565e), -66 + i * 3, 6.0, -9.74, .06, 1.3, .03); }
    k.box(mat('concrete', 0xbab6ac), -54, 7.35, -19, 28.6, .3, 18.6);
    post(textTex('東雲市消防局　東雲消防署', { w: 1024, h: 110, bg: '#f2f0ea', fg: '#a80f16', font: 'bold 74px' }), -56, 4.85, -9.76, 0, 8.4, .9, .9);
    // 車庫の備品
    for (let z = -23; z < -12; z += 1.35) { k.box(steel, -67.6, 1.1, z, .5, .04, 1.2); k.box(steel, -67.6, 1.8, z, .5, .04, 1.2); for (const o of [-.6, .6]) k.box(steel, -67.4, 1.0, z + o, .04, 2.0, .04); for (let i = 0; i < 3; i++) { k.rbox(mat('plastic', pick([0xb3242a, 0x2f5f96, 0xd8d8d0, 0x3c6a3c], rng(z * 9 + i | 0 + 77))), -67.6, 1.3, z - .4 + i * .4, .36, .34, .34, .05); k.sphere(mat('carpaint', 0xe8e8e2), -67.55, 1.98, z - .4 + i * .4, .15); } }
    k.solid(-67.5, -17.5, .7, 11.6);
    for (let i = 0; i < 4; i++) { k.torus(mat('fabric', 0xd8c9a0), -64.6 + i * 1.0, 1.4, -23.82, .34, .075); k.torus(mat('fabric', 0xd8c9a0), -64.6 + i * 1.0, 1.4, -23.78, .2, .06); k.cyl(steel, -64.6 + i * 1.0, 1.75, -23.85, .02, .15, 8, Math.PI / 2); }
    k.cyl(red, -55, .45, -23.6, .14, .8, 14); k.cyl(red, -54.6, .45, -23.6, .14, .8, 14); k.rbox(red, -58.5, .6, -23.5, 1.2, 1.2, .6, .04); k.solid(-58.5, -23.5, 1.3, .7);
    post(textTex('安全第一　出動前点検', { w: 640, h: 128, bg: '#1f6b3a', fg: '#fff', font: 'bold 56px' }), -60, 2.9, -23.9, 0, 3.4, .68);
    for (const x of [-64, -56]) for (const z of [-21, -14]) { lamp(k, x, 4.52, z, 0xeaf2ff, 3, 10); }
    // 事務・通信指令の部屋
    desk(k, -42, -15.6, 2.8, .8, Math.PI / 2);
    [-16.5, -15.6, -14.7].forEach((z, i) => screen(k, -41.8, 1.13, z, -Math.PI / 2, .66, .4, i === 1 ? mapDraw : uiDraw(i ? '出動状況一覧' : '119番受付', 20 + i)));
    k.rbox(mat('plastic', 0x1d2024), -42.3, .8, -14.6, .2, .08, .3, .02); k.tube(mat('rubber', 0x111), [[-42.3, .84, -14.6], [-42.35, 1.05, -14.55], [-42.5, 1.18, -14.6]], .008); k.sphere(mat('rubber', 0x222), -42.5, 1.18, -14.6, .035);
    k.rbox(mat('plastic', 0x34383e), -42.3, .775, -15.6, .18, .025, .42, .008);
    chair(k, -43.1, -15.6, Math.PI / 2, 0x2c3e5c);
    desk(k, -49, -12.2, 1.6, .75); chair(k, -49, -13, 0); screen(k, -49.3, 1.1, -12.3, Math.PI, .5, .32, uiDraw('活動記録', 5)); k.box(mat('matte', 0xf4f2ea), -48.5, .758, -12.2, .21, .004, .3, .2); k.cyl(mat('plastic', 0x3a6ab0), -48.2, .8, -12.0, .04, .1, 10);
    post(canvasTex(384, 224, mapDraw, { repeat: false }), -47.5, 1.8, -18.9, 0, 2.0, 1.15);
    post(textTex('本日の勤務　黒田・水野・朝倉・新井', { w: 768, h: 200, bg: '#f7f8f6', fg: '#1d3a6b', font: 'bold 44px', sub: '指令：白石　　救急1　待機中', border: '#8a9096' }), -50.3, 1.75, -18.9, 0, 2.2, .72);
    k.cyl(mat('plastic', 0xf2f2ee), -51.88, 2.6, -11.6, .2, .05, 24, 0, 0, Math.PI / 2); k.box(mat('matte', 0x111), -51.85, 2.66, -11.6, .01, .13, .014);
    lamp(k, -49, 3.14, -14.5, 0xfff4e2, 2.2, 8); lamp(k, -43, 3.14, -14.5, 0xfff4e2, 2.2, 8);
    // ロッカーと休憩スペース
    for (let i = 0; i < 9; i++) { const x = -51.5 + i * .56, col = mat('carpaint', 0x8fa4b8); k.rbox(col, x, 1.0, -27.6, .54, 2.0, .55, .015); for (let j = 0; j < 4; j++) k.box(mat('metal', 0x4a5560), x, 1.72 - j * .045, -27.318, .3, .012, .006); k.box(mat('chrome', 0xd0d4d8), x + .18, 1.1, -27.31, .03, .12, .02); post(textTex(['黒田', '水野', '朝倉', '新井', '佐々木', '森', '岡', '原', '辻'][i], { w: 128, h: 48, bg: '#fff', fg: '#222', font: 'bold 30px' }), x, 1.55, -27.315, 0, .2, .075); }
    k.solid(-49.2, -27.6, 5.2, .6);
    desk(k, -43.6, -23.2, 1.6, .9); chair(k, -43.6, -24.1, 0, 0x8a5a3c); chair(k, -43.6, -22.3, Math.PI, 0x8a5a3c);
    k.cyl(mat('gloss', 0xf0ece4), -43.9, .81, -23.1, .045, .1, 12); k.cyl(mat('gloss', 0x2c5a8a), -43.3, .81, -23.35, .045, .1, 12);
    k.rbox(mat('fabric', 0x5a6a52), -50.8, .3, -23, .8, .38, 2.2, .1); k.rbox(mat('fabric', 0x5a6a52), -51.3, .7, -23, .22, .55, 2.2, .1); for (const o of [-1.05, 1.05]) k.rbox(mat('fabric', 0x5a6a52), -50.8, .55, -23 + o, .8, .26, .18, .07); k.solid(-50.9, -23, 1.1, 2.3); k.shade(-50.8, 0, -23, 1.4, 2.8);
    k.box(mat('wood', 0xbfa888), -40.5, .45, -27, .6, .9, 1.6); k.solid(-40.5, -27, .7, 1.7); k.rbox(mat('plastic', 0x1c1e22), -40.5, 1.08, -26.6, .3, .36, .26, .03); k.rbox(mat('plastic', 0xe4e6e8), -40.5, 1.05, -27.3, .36, .28, .44, .03);
    lamp(k, -49, 3.14, -23.5, 0xffeacc, 2.2, 8); lamp(k, -43, 3.14, -23.5, 0xffeacc, 2.2, 8);
    done(k);
    slide(-52, -14.3, 'z', 1.5, 2.3, 1); slide(-46.3, -10, 'x', 1.6, 2.3, 2); slide(-46.3, -19, 'x', 1.4, 2.3, 1);
    indoors.push({ x0: -68, x1: -52, z0: -28, z1: -10, h: 4.6, surface: 'stone' }, { x0: -52, x1: -40, z0: -28, z1: -10, h: 3.2, surface: 'wood' });
  }
  // ========== 病院 ==========
  {
    const k = new Kit('hospital'), ext = mat('tile', 0xdcdcd4), inner = mat('plaster', 0xe9ebe6), teal = mat('paint', 0x5aa39a), white = mat('plastic', 0xeceeee), steel = mat('metal', 0xb0b6bc), sheet = mat('fabric', 0xe8ecee);
    floor(k, mat('lino', 0xdfe4e0), 33, 70, 12, 44);
    wallRun(k, 'x', 12, 33, 70, { h: 3.6, t: .24, m: ext, holes: [{ at: 40, w: 2.8, y0: 0, y1: 2.5 }, { at: 35.4, w: 2.4, y0: 1.0, y1: 2.5, glass: true }, { at: 46, w: 3.2, y0: 1.0, y1: 2.5, glass: true }, { at: 60, w: 5, y0: 1.0, y1: 2.5, glass: true }] });
    wallRun(k, 'z', 33, 12, 44, { h: 3.6, t: .24, m: ext }); wallRun(k, 'z', 70, 12, 44, { h: 3.6, t: .24, m: ext }); wallRun(k, 'x', 44, 33, 70, { h: 3.6, t: .24, m: ext });
    wallRun(k, 'x', 28, 33, 50, { h: 3.2, m: inner });
    wallRun(k, 'z', 50, 12, 44, { h: 3.2, m: inner, holes: [{ at: 20, w: 1.9, y0: 0, y1: 2.4 }] });
    wallRun(k, 'z', 54, 12, 44, { h: 3.2, m: inner, holes: [{ at: 17, w: 1.5, y0: 0, y1: 2.3 }] });
    wallRun(k, 'x', 24, 54, 70, { h: 3.2, m: inner });
    ceil(k, mat('plaster', 0xe4e4e0), 33, 70, 12, 44, 3.2);
    // 上の階
    k.box(ext, 51.5, 3.75, 28, 37.4, .3, 32.6);
    { const up = litMat(0xdcebff); for (let f = 0; f < 4; f++) { const y = 5.2 + f * 3; k.box(ext, 51.5, y + 1.25, 28.2, 37, .5, 32); for (let i = 0; i < 17; i++) { k.box((i * 7 + f * 3) % 5 < 2 ? up : mat('gloss', 0x2e4250), 34.6 + i * 2.1, y, 12.1, 1.55, 1.7, .1); k.box(ext, 35.65 + i * 2.1, y, 12.05, .5, 2.0, .2); } k.box(ext, 51.5, y - 1.0, 28.2, 37, .5, 32); for (const x of [33.2, 69.8]) k.box(ext, x, y + .1, 28.2, .4, 1.8, 32); } k.box(ext, 51.5, 17.2, 28, 37.6, .5, 32.8); }
    post(textTex('東雲市立総合病院', { w: 1024, h: 130, bg: null, fg: '#14477a', font: 'bold 96px' }), 56, 4.02, 11.55, Math.PI, 9.5, 1.2);
    k.box(mat('plastic', 0xf0f2f2), 56, 4.02, 11.75, 10, 1.25, .25);
    // 救急入口のひさし
    k.box(mat('plastic', 0xe6e8ea), 40, 3.45, 9.6, 8.4, .3, 5); for (const x of [36.2, 43.8]) { k.cyl(steel, x, 1.65, 7.4, .12, 3.3, 14); k.solid(x, 7.4, .26, .26); }
    for (const x of [38, 42]) { k.box(glow(0xfff4e0, 1.6), x, 3.29, 9.8, .9, .02, .3); env.spots.push({ x, y: 3.0, z: 9.8, color: 0xfff0dc, i: 2, d: 8, indoor: true }); }
    post(textTex('救急入口', { w: 512, h: 128, bg: '#c4161d', fg: '#fff', font: 'bold 84px', sub: 'EMERGENCY' }), 40, 3.45, 7.08, Math.PI, 3.2, .8, 1.15);
    k.box(mat('matte', 0x3a3d40), 40, .016, 11.3, 3.2, .012, 1.0); floor(k, mat('concrete', 0x8e9496), 34, 48, 6.6, 11.9, .006);
    // 救急外来
    const bed = (x, z) => { k.rbox(steel, x, .52, z, .92, .1, 2.05, .03); k.rbox(sheet, x, .65, z, .88, .16, 2.0, .06); k.rbox(sheet, x, .79, z + .72, .6, .12, .36, .06); for (const sx of [-.4, .4]) for (const sz of [-.9, .9]) { k.cyl(steel, x + sx, .28, z + sz, .025, .44, 8); k.cyl(mat('rubber', 0x222), x + sx, .07, z + sz, .065, .05, 12, 0, 0, Math.PI / 2); } for (const sx of [-.49, .49]) { k.cyl(mat('chrome', 0xd0d4d8), x + sx, .9, z - .1, .016, 1.2, 8, Math.PI / 2); for (const o of [-.65, .45]) k.cyl(mat('chrome', 0xd0d4d8), x + sx, .76, z + o, .012, .3, 6); } k.solid(x, z, 1.05, 2.15); k.shade(x, 0, z, 1.5, 2.6); };
    const cart = (x, z) => { k.rbox(white, x, .55, z, .62, .8, .46, .025); for (let i = 0; i < 4; i++) { k.box(mat('plastic', i ? 0xcfd5d8 : 0xc43a32), x, .82 - i * .17, z - .235, .54, .14, .01); k.box(mat('chrome', 0xc8ccd0), x, .85 - i * .17, z - .248, .2, .02, .015); } for (const sx of [-.25, .25]) for (const sz of [-.18, .18]) k.sphere(mat('rubber', 0x222), x + sx, .07, z + sz, .06, 8); k.solid(x, z, .66, .5); k.shade(x, 0, z, .9, .7); };
    bed(45, 21); bed(37, 21); cart(46.4, 22.4); cart(35.6, 22.4);
    for (const x of [45, 37]) { k.cyl(steel, x - 1.0, 1.0, 22.2, .02, 2.0, 8); screen(k, x - 1.0, 1.6, 22.15, Math.PI, .5, .34, uiDraw('VITAL VIEW（装飾）', x)); k.rbox(mat('glass', 0xdcefff), x - 1.0, 2.05, 22.4, .12, .22, .05, .02); k.box(white, x, 1.7, 27.85, 1.8, .5, .1); for (let i = 0; i < 6; i++) k.cyl(mat('plastic', [0x2f8f5b, 0x333, 0xd8d8d8][i % 3]), x - .6 + i * .24, 1.7, 27.78, .04, .03, 10, Math.PI / 2); k.box(steel, x, 2.95, 21, 1.2, .1, .5); k.cyl(steel, x, 3.07, 21, .06, .2, 8); k.sphere(glow(0xfff8ee, 1.5), x, 2.9, 21, .11); }
    // カーテン
    for (const x of [41, 48.6]) { k.cyl(steel, x, 2.45, 21.5, .02, 6, 8, Math.PI / 2); for (let i = 0; i < 12; i++) k.cyl(mat('fabric', 0xa9cfc8), x, 1.36, 23.4 + i * .1, .085, 2.1, 8); }
    for (let i = 0; i < 5; i++) { k.box(white, 33.45, 1.05, 14.5 + i * .95, .55, 2.1, .9); k.box(mat('glass', 0xcfe4ea), 33.74, 1.55, 14.5 + i * .95, .01, .8, .76); for (let j = 0; j < 6; j++) k.rbox(mat('plastic', pick([0xffffff, 0x3b78b5, 0xd9a23c, 0x5a9b6b], rng(i * 7 + j))), 33.55, 1.32 + (j / 3 | 0) * .36, 14.25 + i * .95 + j % 3 * .24, .2, .2, .18, .02); }
    k.solid(33.5, 16.4, .7, 4.9);
    k.box(white, 48.6, .45, 14, 1.2, .9, 2.4); k.solid(48.6, 14, 1.3, 2.5); k.box(mat('chrome', 0xd8dce0), 48.6, .915, 14.6, .7, .02, .5); k.tube(mat('chrome', 0xd8dce0), [[48.95, .9, 14.6], [48.95, 1.2, 14.6], [48.75, 1.22, 14.6], [48.72, 1.1, 14.6]], .018); screen(k, 48.7, 1.25, 13.4, -Math.PI / 2, .5, .32, uiDraw('受入情報', 41));
    post(textTex('救急外来', { w: 384, h: 96, bg: '#14477a', fg: '#fff', font: 'bold 60px' }), 40, 2.82, 12.14, 0, 1.6, .4, 1.0);
    post(textTex('手指消毒にご協力ください', { w: 640, h: 96, bg: '#e8f4ee', fg: '#1d6b4a', font: 'bold 42px' }), 49.9, 1.7, 17.6, -Math.PI / 2, 1.4, .21);
    for (const x of [37, 45]) for (const z of [15.5, 23]) lamp(k, x, 3.16, z, 0xf2f7ff, 2.4, 9);
    // 廊下
    for (const x of [50.14, 53.86]) { for (const [a, b] of x < 52 ? [[12.2, 18.9], [21.1, 43.8]] : [[12.2, 16.1], [17.9, 43.8]]) { k.cyl(mat('wood', 0xc89a6a), x + (x < 52 ? .06 : -.06), .9, (a + b) / 2, .03, b - a, 8, Math.PI / 2); k.box(teal, x, .2, (a + b) / 2, .02, .36, b - a); } }
    for (const [z, t] of [[27, '処置室'], [32, '検査室'], [37, '病棟連絡口']]) { for (const x of [50.1, 53.9]) { k.box(mat('wood', 0xd8c4a8), x, 1.05, z, .06, 2.1, 1.2); k.box(mat('chrome', 0xd0d4d8), x + (x < 52 ? .05 : -.05), 1.0, z + .42, .03, .24, .04); post(textTex(t, { w: 256, h: 80, bg: '#fff', fg: '#14477a', font: 'bold 40px' }), x + (x < 52 ? .06 : -.06), 2.3, z, x < 52 ? Math.PI / 2 : -Math.PI / 2, .6, .19); } }
    for (const z of [24, 30]) { k.rbox(mat('vinyl', 0x3f7f78), 53.55, .42, z, .42, .1, 1.6, .04); for (const o of [-.7, .7]) k.box(steel, 53.55, .2, z + o, .36, .36, .05); k.solid(53.55, z, .5, 1.7); }
    post(textTex('← 救急外来　　スタッフルーム →', { w: 768, h: 96, bg: '#14477a', fg: '#fff', font: 'bold 42px' }), 52, 2.75, 22, Math.PI, 2.8, .35, .95);
    for (let z = 15; z < 43; z += 6) lamp(k, 52, 3.16, z, 0xf2f7ff, 1.8, 8);
    // スタッフルーム
    desk(k, 62, 18, 2.6, 1.2); for (const o of [-.7, .7]) { chair(k, 62 + o, 16.9, 0, 0x3f7f78); chair(k, 62 + o, 19.1, Math.PI, 0x3f7f78); }
    screen(k, 57, 1.1, 23.5, Math.PI, .6, .38, uiDraw('当直表', 9)); desk(k, 57, 23.3, 1.8, .7);
    for (let i = 0; i < 6; i++) k.rbox(mat('carpaint', 0xc8d0d4), 69.5, 1.0, 13 + i * .6, .55, 2.0, .58, .015); k.solid(69.5, 14.5, .65, 3.7);
    k.cyl(mat('gloss', 0xf4f0e8), 61.5, .81, 18.1, .045, .1, 12); k.box(mat('matte', 0xf4f2ea), 62.4, .76, 17.9, .21, .004, .3, -.3);
    for (const x of [58, 65]) lamp(k, x, 3.16, 18, 0xffedd2, 2.2, 9);
    done(k);
    slide(40, 12, 'x', 2.8, 2.5, 2); slide(50, 20, 'z', 1.9, 2.4, 2); slide(54, 17, 'z', 1.5, 2.3, 1);
    indoors.push({ x0: 33, x1: 70, z0: 12, z1: 44, h: 3.2, surface: 'stone' });
  }
  // ========== 住宅（和室） ==========
  {
    const k = new Kit('house'), sid = mat('siding', 0xd6cdbc), inner = mat('plaster', 0xe4d9c2), wood = mat('wood', 0x8a6448), dwood = mat('wood', 0x5a3f2c);
    floor(k, mat('tile', 0x8a857c), 18, 30, -46.3, -45); floor(k, mat('wood', 0xc0986c), 18, 30, -54, -46.3, .05);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = 21.6 + i * 1.82 + .91, z = -52.9 + j * 1.82; if (x > 28) continue; k.box(mat('tatami', (i + j) % 2 ? 0xd8d6b0 : 0xc8c89c), x, .056, z, 1.8, .012, 1.8); }
    wallRun(k, 'x', -45, 18, 30, { h: 2.7, m: sid, holes: [{ at: 21.7, w: 1.6, y0: 0, y1: 2.15 }, { at: 26.6, w: 2.6, y0: .7, y1: 2.0, glass: true }] });
    wallRun(k, 'x', -54, 18, 30, { h: 2.7, m: sid, holes: [{ at: 25.5, w: 2.8, y0: .9, y1: 2.0, glass: true }] });
    wallRun(k, 'z', 18, -54, -45, { h: 2.7, m: sid }); wallRun(k, 'z', 30, -54, -45, { h: 2.7, m: sid, holes: [{ at: -49.5, w: 1.6, y0: .9, y1: 2.0, glass: true }] });
    wallRun(k, 'z', 20.4, -54, -48.6, { h: 2.7, t: .1, m: inner });
    { const L = { h: 2.7, t: .02, m: inner, solid: false }; // 室内側の塗り壁
      wallRun(k, 'x', -45.09, 18.09, 29.91, { ...L, holes: [{ at: 21.7, w: 1.6, y0: 0, y1: 2.15 }, { at: 26.6, w: 2.6, y0: .7, y1: 2.0 }] }); wallRun(k, 'x', -53.91, 18.09, 29.91, { ...L, holes: [{ at: 25.5, w: 2.8, y0: .9, y1: 2.0 }] });
      wallRun(k, 'z', 18.09, -53.91, -45.09, L); wallRun(k, 'z', 29.91, -53.91, -45.09, { ...L, holes: [{ at: -49.5, w: 1.6, y0: .9, y1: 2.0 }] }); }
    ceil(k, mat('wood', 0xd0b490), 18, 30, -54, -45, 2.7);
    // 屋根
    for (const sd of [-1, 1]) { const b = new THREE.BoxGeometry(12.8, .1, 5.2); b.rotateX(sd * .28); k.add(b, mat('roof', 0x9fb0c8), 24, 3.5, -49.5 + sd * 2.45); }
    k.box(sid, 24, 3.0, -49.5, 12, .4, 9);
    k.box(mat('roof', 0x9fb0c8), 21.7, 2.42, -44.6, 2.4, .08, 1.0);
    post(textTex('山口', { w: 128, h: 192, bg: '#e8e4da', fg: '#222', font: 'bold 56px' }), 23.0, 1.4, -44.9, 0, .16, .24);
    // 玄関
    for (const [x, c] of [[20.8, 0x333840], [21.3, 0x8a5a3c]]) for (const o of [-.08, .08]) k.rbox(mat('vinyl', c), x + o, .05, -45.7, .11, .07, .27, .035);
    k.box(dwood, 19.2, .55, -45.5, 1.4, 1.1, .4); k.solid(19.2, -45.5, 1.45, .45);
    // ちゃぶ台・座布団・テレビ・たんす
    k.cyl(wood, 27, .36, -48.4, .55, .04, 28); for (let i = 0; i < 4; i++) { const a = i * 1.57 + .78; k.cyl(wood, 27 + Math.cos(a) * .36, .2, -48.4 + Math.sin(a) * .36, .03, .3, 8); } k.solid(27, -48.4, 1.0, 1.0); k.shade(27, .05, -48.4, 1.4, 1.4);
    k.cyl(mat('gloss', 0x3a5a46), 26.8, .42, -48.4, .04, .09, 14); k.cyl(mat('gloss', 0x7a3a2a), 27.2, .43, -48.3, .09, .1, 16); k.sphere(mat('gloss', 0xe08a2a), 27.1, .42, -48.7, .045); k.sphere(mat('gloss', 0xe08a2a), 27.19, .42, -48.66, .045);
    for (const [x, z, c] of [[27, -47.5, 0x8a3a4a], [28, -48.6, 0x3a5a8a]]) { k.rbox(mat('fabric', c), x, .1, z, .55, .09, .55, .04); }
    k.box(dwood, 29.55, .3, -52, .55, .5, 1.7); k.solid(29.55, -52, .6, 1.75); screen(k, 29.55, 1.0, -52, -Math.PI / 2, .95, .56, g2 => { g2.fillStyle = '#1c2a3a'; g2.fillRect(0, 0, 384, 224); g2.fillStyle = '#e8c890'; g2.font = 'bold 30px sans-serif'; g2.fillText('しののめ天気', 100, 100); g2.fillStyle = '#8ab4e0'; g2.fillText('夜は雨', 140, 146); });
    k.box(dwood, 20.75, .85, -52.4, .5, 1.6, 1.5); k.solid(20.75, -52.4, .55, 1.55); for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { k.box(wood, 21.01, .3 + j * .37, -52.75 + i * .72, .02, .33, .68); k.box(mat('metal', 0x2a2a2a), 21.03, .3 + j * .37, -52.75 + i * .72, .02, .025, .12); }
    k.rbox(mat('wood', 0x3a2a20), 20.75, 1.82, -52.2, .06, .3, .24, .008); k.cyl(mat('gloss', 0xc8d4dc), 20.75, 1.78, -52.8, .07, .24, 14); for (let i = 0; i < 5; i++) { k.sphere(mat('matte', [0xd85a7a, 0xe8d060, 0xf0f0f0][i % 3]), 20.75 + (i % 3 - 1) * .07, 2.0 + (i % 2) * .07, -52.8 + (i - 2) * .05, .045, 8); }
    for (const x of [24.6, 25.5, 26.4]) { k.box(mat('frost', 0xf6f0e0), x, 1.45, -53.88, .86, 1.1, .01); for (let j = 0; j < 4; j++) k.box(wood, x, .95 + j * .34, -53.86, .88, .025, .01); for (const o of [-.43, 0, .43]) k.box(wood, x + o, 1.45, -53.86, .025, 1.14, .01); }
    k.cyl(dwood, 23.3, 2.15, -53.86, .2, .06, 24, Math.PI / 2); k.cyl(mat('matte', 0xf4f0e4), 23.3, 2.15, -53.82, .17, .02, 24, Math.PI / 2); k.box(mat('matte', 0x111), 23.3, 2.2, -53.8, .012, .11, .005);
    post(textTex('12', { w: 128, h: 192, bg: '#fdfbf4', fg: '#333', font: 'bold 80px', sub: '二〇二六' }), 29.88, 1.7, -47.2, -Math.PI / 2, .34, .5);
    k.cyl(mat('frost', 0xfff0d0), 25.5, 2.45, -49.8, .34, .14, 24); k.sphere(glow(0xffe4b8, 1.5), 25.5, 2.4, -49.8, .1); lamp(k, 25.5, 2.66, -49.8, 0xffdcaa, 2.6, 8, false); env.spots.push({ x: 20, y: 2.2, z: -46, color: 0xffe0b0, i: 1.2, d: 5, indoor: true });
    done(k);
    slide(21.7, -45, 'x', 1.6, 2.15, 2, 'wood');
    indoors.push({ x0: 18, x1: 30, z0: -54, z1: -45, h: 2.7, surface: 'wood' });
  }
  // ========== マンションのロビー ==========
  {
    const k = new Kit('lobby'), stone = mat('tile', 0xb4a894), inner = mat('plaster', 0xe6e0d4), steel = mat('metal', 0xb8bcc0);
    floor(k, mat('lino', 0xbcae98), -37, -23, 12.8, 21.8);
    wallRun(k, 'x', 12.8, -37, -23, { h: 3.4, t: .24, m: stone, holes: [{ at: -30, w: 2.2, y0: 0, y1: 2.45 }, { at: -34.2, w: 3.4, y0: .3, y1: 2.7, glass: true }, { at: -25.8, w: 3.4, y0: .3, y1: 2.7, glass: true }] });
    wallRun(k, 'x', 21.8, -37, -23, { h: 3.4, t: .24, m: stone }); wallRun(k, 'z', -37, 12.8, 21.8, { h: 3.4, t: .24, m: stone }); wallRun(k, 'z', -23, 12.8, 21.8, { h: 3.4, t: .24, m: stone });
    ceil(k, inner, -37, -23, 12.8, 21.8, 3.32);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { const z = 14 + i * .34, y = .75 + j * .26; k.box(steel, -36.75, y, z, .26, .24, .32); k.box(mat('matte', 0x222), -36.61, y + .05, z, .01, .025, .2); k.box(mat('paint', 0xf0f0e8), -36.61, y - .05, z, .01, .05, .12); } k.solid(-36.7, 15.2, .4, 2.9);
    for (const x of [-27.3, -25.9]) { k.box(steel, x, 1.15, 21.62, 1.0, 2.3, .06); k.box(mat('matte', 0x333), x, 1.15, 21.58, .014, 2.3, .01); } k.box(mat('metal', 0x6a7078), -26.6, 2.42, 21.62, 2.8, .14, .1); k.box(glow(0xffa030, 1.6), -26.6, 2.42, 21.56, .18, .08, .01); k.box(steel, -24.9, 1.2, 21.64, .14, .3, .04); k.sphere(glow(0x60c0ff, 1.3), -24.9, 1.24, 21.6, .025);
    k.rbox(mat('wood', 0x6a4a34), -34, .42, 21.3, 2.2, .1, .55, .03); for (const o of [-.9, .9]) k.box(steel, -34 + o, .2, 21.3, .08, .36, .45); k.solid(-34, 21.3, 2.3, .65);
    for (const [x, z] of [[-24, 20.6], [-24, 13.8]]) { k.cyl(mat('gloss', 0x3a3a38), x, .28, z, .26, .56, 18, 0, 0, 0, .32); for (let i = 0; i < 26; i++) { const a = i * 2.4, rr = .1 + (i % 5) * .06; k.sphere(mat('matte', i % 2 ? 0x3f6b35 : 0x557f3c), x + Math.cos(a) * rr, .75 + (i % 7) * .12, z + Math.sin(a) * rr, .12, 7); } k.solid(x, z, .6, .6); }
    post(textTex('グランメゾン東雲', { w: 640, h: 128, bg: '#2a2622', fg: '#e8d8b0', font: 'bold 62px' }), -30, 2.9, 12.62, Math.PI, 2.8, .56, .85);
    post(textTex('ごみは決められた曜日に出しましょう', { w: 768, h: 256, bg: '#f4f2ea', fg: '#333', font: 'bold 40px', sub: '管理組合', border: '#8a8478' }), -31.5, 1.7, 21.66, Math.PI, 1.3, .45);
    for (const x of [-33.5, -26.5]) for (const z of [15.5, 19.5]) lamp(k, x, 3.26, z, 0xffeed4, 2.2, 9);
    done(k);
    slide(-30, 12.8, 'x', 2.2, 2.45, 2);
    indoors.push({ x0: -37, x1: -23, z0: 12.8, z1: 21.8, h: 3.4, surface: 'stone' });
  }
  return {
    group: g, colliders, indoors, doors, interact,
    update(dt, bodies, audio) {
      for (const d of doors) {
        const want = bodies.some(b => (b.x - d.x) ** 2 + (b.z - d.z) ** 2 < 4.6);
        if (want !== d.want) { d.want = want; audio && bodies[0] && (bodies[0].x - d.x) ** 2 + (bodies[0].z - d.z) ** 2 < 30 && audio.play(want ? 'door_open' : 'door_close', { vol: d.kind === 'wood' ? .3 : .14, pos: new THREE.Vector3(d.x, 1.2, d.z) }); }
        const o = d.open = Math.max(0, Math.min(1, d.open + (want ? dt : -dt) * 2.2));
        d.col.on = o < .7; for (const l of d.leaves) l.node.position.copy(l.base).addScaledVector(l.move, o * o * (3 - 2 * o));
      }
    },
  };
}
