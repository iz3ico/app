// 東雲市の街：道路・歩道・標示・電柱と電線・街灯・自販機・住宅・マンション・商店・公園・遠景
import * as THREE from 'three';
import { Kit, sprite, sign } from '../build.js';
import { mat, glow, textTex, canvasTex, tex } from '../materials.js';
import { rng, pick } from '../util.js';

// 窓の並ぶ外壁（夜は一部が灯る）
export const winMats = [];
function facade(base, seed, litRatio) {
  const r = rng(seed), W = 256, H = 256, lit = [];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) lit.push(r() < litRatio ? (r() < .7 ? '#ffd59a' : '#cfe4ff') : null);
  const map = canvasTex(W, H, g => { g.fillStyle = base; g.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${r() * .08})`; g.fillRect(r() * W, r() * H, 3, 3); }
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * 64 + 9, Y = y * 64 + 12, gr = g.createLinearGradient(X, Y, X + 46, Y + 38); gr.addColorStop(0, '#33465a'); gr.addColorStop(.5, '#8fa6ba'); gr.addColorStop(.52, '#4b5f74'); gr.addColorStop(1, '#202c3a'); g.fillStyle = gr; g.fillRect(X, Y, 46, 38); g.strokeStyle = '#c8ccd0'; g.lineWidth = 3; g.strokeRect(X, Y, 46, 38); g.fillStyle = '#c8ccd0'; g.fillRect(X + 22, Y, 2, 38); } });
  const em = canvasTex(W, H, g => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); for (let i = 0; i < 16; i++) if (lit[i]) { const X = (i % 4) * 64 + 10, Y = (i / 4 | 0) * 64 + 13; g.fillStyle = lit[i]; g.fillRect(X, Y, 44, 36); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X + 4 + r() * 20, Y, 10 + r() * 10, 36); g.fillRect(X + 21, Y, 3, 36); } });
  const m = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: .5, roughness: .55, metalness: .1 }); winMats.push(m); return m;
}
export const lampGlows = [], winGlows = [];
// 住宅の窓などの明かり（時間帯で明るさを変える）
export function litMat(color) { const m = new THREE.MeshStandardMaterial({ color: 0x223040, emissive: color, emissiveIntensity: .6, roughness: .12, metalness: .4 }); winGlows.push(m); return m; }

export function buildTown(env) {
  const groups = [], colliders = [], extra = new THREE.Group(); extra.name = 'townExtra';
  const done = k => { groups.push(k.build()); colliders.push(...k.colliders); };
  const r = rng(11);
  const lit = [litMat(0xffcf8a), litMat(0xfff0cf), litMat(0xbfdcff)], unlit = mat('gloss', 0x26313d, { metalness: .6 });
  const spot = (x, y, z, color = 0xffd9a0, i = 2.4, d = 17) => env.spots.push({ x, y, z, color, i, d });

  // ---- 地面と道路 ----
  {
    const k = new Kit('ground');
    k.plane(mat('concrete', 0x8d8b84), 0, -.02, 0, 420, 420, -Math.PI / 2, 0, 0, { keepUV: false });
    const road = mat('asphalt', 0xb4b6ba), walk = mat('paving', 0xbab6ae), line = mat('paint', 0xe4e2d8), yellow = mat('paint', 0xd9a21c), curb = mat('concrete', 0xb6b3aa);
    k.box(road, 0, -.02, 0, 240, .03, 8); k.box(road, 0, -.018, 0, 7, .03, 180); k.box(road, 40, -.016, -40, 90, .03, 5);
    for (const s of [-1, 1]) {
      for (const [a, b] of [[-120, -8], [8, 120]]) { if (s > 0 && a > 0) { k.box(walk, (a + b) / 2, -.005, s * 5.25, b - a, .03, 2.5); } else k.box(walk, (a + b) / 2, -.005, s * 5.25, b - a, .03, 2.5); }
      for (const [a, b] of [[6.5, 90], [-90, -6.5]]) k.box(walk, s * 4.75, -.003, (a + b) / 2, 2.5, .03, b - a);
      // 縁石（車の出入り口は切る）
      for (let x = -119; x < 120; x += 2) { if (Math.abs(x) < 8 || (s < 0 && x > -69 && x < -51) || (s > 0 && x > 33 && x < 49)) continue; k.box(curb, x, .05, s * 4.06, 1.96, .12, .14); }
      for (const [a, b] of [[-120, -9], [9, 120]]) k.box(line, (a + b) / 2, .002, s * 3.65, b - a, .004, .14);
    }
    for (let x = -118; x < 120; x += 6) if (Math.abs(x) > 10) k.box(yellow, x, .003, 0, 3.2, .004, .13);
    for (let z = -88; z < 90; z += 6) if (Math.abs(z) > 10) k.box(line, 0, .004, z, .13, .004, 3);
    // 横断歩道・停止線
    for (let i = -3; i <= 3; i++) { for (const x of [-5.6, 5.6]) k.box(line, x, .004, i * 1.05, 2.4, .004, .5); for (const z of [-5.4, 5.4]) k.box(line, i * .9, .005, z, .45, .004, 2.2); }
    for (const [x, z, w, d] of [[-7.6, -1.9, .4, 3.4], [7.6, 1.9, .4, 3.4], [1.7, -7.3, 3.1, .4], [-1.7, 7.3, 3.1, .4]]) k.box(line, x, .005, z, w, .004, d);
    // 点字ブロック
    for (let x = -40; x < 30; x += .32) if (Math.abs(x) > 8) k.box(mat('matte', 0xc79a1e), x, .012, 5.3, .3, .006, .3);
    // マンホール
    for (const [x, z] of [[-14, 1.8], [22, -1.7], [1.5, 24], [-1.6, -31], [33, -40]]) { k.cyl(mat('metal', 0x4c4a46), x, .004, z, .38, .006, 24); k.torus(mat('metal', 0x2f2e2c), x, .008, z, .28, .014, Math.PI / 2); }
    done(k);
  }
  // 「止まれ」と速度の路面標示
  {
    const paintText = (t, x, z, ry, w = 2.2, h = 3.6) => { const tx = canvasTex(256, 420, g => { g.fillStyle = 'rgba(236,234,224,.95)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 150px "Hiragino Sans","Noto Sans JP",sans-serif'; [...t].forEach((c, i) => g.fillText(c, 128, (i + .5) * 420 / t.length, 230)); }, { repeat: false }); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -3 })); m.rotation.set(-Math.PI / 2, 0, ry); m.position.set(x, .008, z); m.receiveShadow = true; extra.add(m); };
    paintText('止まれ', 1.7, -10, 0); paintText('止まれ', -1.7, 10, Math.PI); paintText('30', -24, -1.9, -Math.PI / 2); paintText('30', 24, 1.9, Math.PI / 2);
  }
  // ---- 電柱・電線・街灯・信号・標識 ----
  {
    const k = new Kit('poles'), pole = mat('concrete', 0x8f8c85), metal = mat('metal', 0x8b9095), dark = mat('metal', 0x33373c), wire = mat('matte', 0x14161a);
    const utility = (x, z, along) => { k.cyl(pole, x, 4.6, z, .17, 9.2, 12, 0, 0, 0, .12); k.solid(x, z, .34, .34); for (const y of [8.8, 8.2]) k.box(dark, x, y, z, along ? .07 : 1.5, .07, along ? 1.5 : .07); k.cyl(mat('plastic', 0x6e7175), x + (along ? .28 : 0), 7.3, z + (along ? 0 : .28), .22, .6, 14); for (let i = 0; i < 4; i++) k.cyl(mat('gloss', 0xe8e4d8), x + (along ? 0 : -.6 + i * .4), 8.9, z + (along ? -.6 + i * .4 : 0), .035, .1, 8); k.box(mat('matte', 0xd8b020), x, 1.6, z, .36, .5, .36); k.box(mat('matte', 0x1c1c1c), x, 1.45, z, .37, .08, .37); };
    const wires = (a, b, y, off, along) => { for (const o of off) { const p = [a[0] + (along ? 0 : o), y, a[1] + (along ? o : 0)], q = [b[0] + (along ? 0 : o), y, b[1] + (along ? o : 0)]; k.tube(wire, [p, [(p[0] + q[0]) / 2, y - .45, (p[2] + q[2]) / 2], q], .012, 12, 3); } };
    const main = []; for (let x = -100; x <= 100; x += 20) if (Math.abs(x) > 6 && !(x > 34 && x < 48)) main.push([x + (x === -60 ? -12 : 0), -6.2]);
    main.forEach(p => utility(p[0], p[1], true));
    for (let i = 1; i < main.length; i++) wires(main[i - 1], main[i], 8.9, [-.6, -.2, .2, .6], true), wires(main[i - 1], main[i], 6.9, [0, .15], true);
    const side = []; for (const z of [-84, -62, -34, -14, 14, 36, 62, 84]) side.push([5.7, z]); side.forEach(p => utility(p[0], p[1], false));
    for (let i = 1; i < side.length; i++) wires(side[i - 1], side[i], 8.9, [-.6, -.2, .2, .6], false), wires(side[i - 1], side[i], 6.9, [0], false);
    // 街灯
    const lamp = (x, z, ry) => { const dx = Math.sin(ry), dz = Math.cos(ry); k.cyl(metal, x, 3, z, .08, 6, 10, 0, 0, 0, .06); k.solid(x, z, .18, .18); k.box(metal, x + dx * .6, 6, z + dz * .6, .08, .08, 1.2, ry); k.rbox(dark, x + dx * 1.2, 5.94, z + dz * 1.2, .34, .14, .5, .05, ry); k.box(glow(0xfff0d0, 1.0), x + dx * 1.2, 5.86, z + dz * 1.2, .24, .02, .36, ry); const s = sprite(0xffc87a, 2.6, .5); s.position.set(x + dx * 1.2, 5.85, z + dz * 1.2); extra.add(s); lampGlows.push(s); spot(x + dx * 1.3, 5.6, z + dz * 1.3); };
    for (let x = -90; x <= 90; x += 18) if (Math.abs(x) > 6 && !(x > 30 && x < 50)) lamp(x, 6.1, Math.PI);
    for (const z of [-70, -48, -24, 24, 50, 72]) lamp(-5.8, z, Math.PI / 2);
    for (const x of [14, 34, 58, 76]) lamp(x, -37.2, Math.PI);
    // 信号機
    for (const [x, z, ry] of [[-4.6, -4.6, Math.PI / 2], [4.6, 4.6, -Math.PI / 2], [4.6, -4.6, 0], [-4.6, 4.6, Math.PI]]) {
      const dx = Math.sin(ry), dz = Math.cos(ry); k.cyl(metal, x, 2.75, z, .09, 5.5, 10); k.solid(x, z, .2, .2); k.box(metal, x + dx * 1.1, 5.2, z + dz * 1.1, .08, .08, 2.2, ry);
      const hx = x + dx * 2.1, hz = z + dz * 2.1; k.rbox(mat('plastic', 0x5a6064), hx, 5.2, hz, .24, .44, 1.2, .16, ry);
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const ox = Math.cos(ry) * .13 * s, oz = -Math.sin(ry) * .13 * s; k.cyl(i === (Math.abs(dz) > .5 ? 0 : 2) ? glow(i ? 0xff3428 : 0x2ee6b0, 2.2) : mat('gloss', [0x10403a, 0x4a3c10, 0x4a1210][i]), hx + ox + dx * (i - 1) * .36, 5.2, hz + oz + dz * (i - 1) * .36, .13, .02, 16, 0, ry, Math.PI / 2); }
      k.rbox(mat('plastic', 0x50565a), x, 2.6, z + .14, .26, .36, .12, .03);
    }
    // カーブミラー・ガードレール
    for (const [x, z] of [[4.4, -37], [-5.4, 40]]) { k.cyl(mat('paint', 0xe0761c), x, 1.4, z, .045, 2.8, 8); k.sphere(mat('chrome', 0xbcd0dc), x, 2.85, z, .33, 20); k.torus(mat('paint', 0xe0761c), x, 2.85, z + .05, .36, .035, 0); k.solid(x, z, .12, .12); }
    for (const [a, b, z] of [[-48, -10, -6.35], [10, 30, -6.35], [-48, -36, 4.3], [52, 90, 4.3]]) { for (let x = a; x <= b; x += 2) k.cyl(mat('paint', 0xeceee8), x, .45, z, .045, .9, 8); for (const y of [.55, .8]) k.cyl(mat('paint', 0xeceee8), (a + b) / 2, y, z, .045, b - a, 8, 0, 0, Math.PI / 2); k.solid((a + b) / 2, z, b - a, .12); }
    done(k);
  }
  const post = (tx, x, y, z, ry, w, h, emissive) => { const s = sign(tx, w, h, emissive); s.position.set(x, y, z); s.rotation.y = ry; extra.add(s); return s; };
  {
    const k = new Kit('signposts');
    const tri = (x, z, ry) => { k.cyl(mat('metal', 0x8b9095), x, 1.2, z, .035, 2.4, 8); const t = canvasTex(256, 224, g => { g.fillStyle = '#c8161d'; g.beginPath(); g.moveTo(4, 8); g.lineTo(252, 8); g.lineTo(128, 220); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 50px sans-serif'; g.fillText('止まれ', 128, 76); g.font = 'bold 22px sans-serif'; g.fillText('STOP', 128, 108); }, { repeat: false }); post(t, x, 2.45, z + (ry ? -.04 : .04), ry, .8, .7); };
    tri(3.9, -7.8, 0); tri(-3.9, 7.8, Math.PI);
    for (const [x, z, t, s, ry] of [[-22, -6.3, '東雲中央', 'Shinonome Chuo', 0], [26, 6.3, '東雲市立総合病院　→', 'General Hospital', Math.PI]]) { for (const o of [-1.1, 1.1]) k.cyl(mat('metal', 0x8b9095), x + o, 1.6, z, .05, 3.2, 8); post(textTex(t, { w: 640, h: 200, bg: '#1d4f9a', fg: '#fff', font: 'bold 62px', sub: s, border: '#fff' }), x, 3.5, z + (ry ? -.06 : .06), ry, 2.9, .9); k.box(mat('metal', 0x6b7075), x, 3.5, z, 2.9, .9, .05); }
    done(k);
  }
  // ---- 自販機 ----
  const vending = (k, x, z, ry, color) => {
    const c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    k.rbox(mat('carpaint', color), x, .93, z, 1.0, 1.86, .72, .04, ry); let [a, b] = P(0, .362); k.box(glow(0xeaf4ff, .95), a, 1.32, b, .86, .82, .01, ry);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) { const [px, pz] = P(-.36 + i * .12, .385), col = [0xc8332c, 0x2c6fc8, 0xe6a321, 0x2e9c57, 0xeeeeee, 0x6b3b22, 0x40b4c8][(i + row * 3) % 7]; k.cyl(mat('gloss', col), px, 1.05 + row * .27, pz, .036, .15, 10); const [qx, qz] = P(-.36 + i * .12, .372); k.box(glow(row === 2 && i % 3 === 0 ? 0xff5040 : 0x60b0ff, 1.2), qx, .945 + row * .27, qz, .06, .022, .006, ry); }
    [a, b] = P(.02, .365); k.box(mat('plastic', 0x15181c), a, .36, b, .66, .22, .02, ry); [a, b] = P(.38, .37); k.box(mat('metal', 0xaab0b6), a, .72, b, .09, .2, .016, ry);
    k.solid(x, z, ry % Math.PI ? .8 : 1.05, ry % Math.PI ? 1.05 : .8); k.shade(x, 0, z, 1.5, 1.2); spot(x + s * .9, 1.2, z + c * .9, 0xcfe6ff, .7, 6);
  };
  // ---- 住宅 ----
  const house = (k, x, z, w, d, ry, seed) => {
    const h = rng(seed), wall = mat('siding', pick([0xd9d3c4, 0xc4ccd0, 0xb79f8a, 0xe6e2d8, 0x8f9a94, 0xcabfa6], h)), roofM = mat('roof', pick([0xffffff, 0x9fb0c8, 0xc89a86], h)), frame = mat('metal', 0x4a4e54);
    const two = h() < .75, H = two ? 5.6 : 3.1, c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const W = Math.abs(c) > .5 ? w : d, D = Math.abs(c) > .5 ? d : w;
    k.box(wall, x, H / 2, z, W, H, D); k.solid(x, z, W + .1, D + .1);
    const rise = 1.1 + h() * .5, slope = Math.atan(rise / (d / 2 + .4)), len = Math.hypot(rise, d / 2 + .4);
    for (const sd of [-1, 1]) { const [a, b] = P(0, sd * (d / 4 + .2)); const g = new THREE.BoxGeometry(w + .5, .09, len); g.rotateX(sd * slope); g.rotateY(ry); k.add(g, roofM, a, H + rise / 2 + .02, b); }
    { const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise - .12)]); for (const sd of [-1, 1]) { const g = new THREE.ExtrudeGeometry(tri, { depth: .08, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(sd * (w / 2 - .04) - .04, H, 0); g.rotateY(ry); k.add(g, wall, x, 0, z); } }
    // 窓と玄関（+Z 面）
    const win = (lx, y, ww, hh) => { const [a, b] = P(lx, d / 2 + .02); k.box(h() < .55 ? pick(lit, h) : unlit, a, y, b, ww, hh, .03, ry); for (const [ox, oy, fw, fh] of [[0, hh / 2, ww + .08, .06], [0, -hh / 2, ww + .08, .08], [-ww / 2, 0, .06, hh], [ww / 2, 0, .06, hh], [0, 0, .04, hh]]) { const [e, f] = P(lx + ox, d / 2 + .05); k.box(frame, e, y + oy, f, fw, fh, .05, ry); } };
    if (two) { win(-w / 4, 4.1, 1.7, 1.1); win(w / 4, 4.2, 1.1, .9); const [a, b] = P(-w / 4, d / 2 + .45); k.box(mat('metal', 0x9aa0a4), a, 3.15, b, 2.2, .06, .9, ry); for (let i = 0; i <= 8; i++) { const [e, f] = P(-w / 4 - 1.05 + i * .26, d / 2 + .86); k.box(frame, e, 3.55, f, .03, .8, .03, ry); } const [e, f] = P(-w / 4, d / 2 + .86); k.box(frame, e, 3.96, f, 2.2, .05, .05, ry); }
    win(-w / 4, 1.45, 1.8, 1.2);
    { const [a, b] = P(w / 4, d / 2 + .04); k.box(mat('wood', 0x8a6a52), a, 1.05, b, .95, 2.1, .06, ry); const [e, f] = P(w / 4 + .33, d / 2 + .1); k.box(mat('chrome', 0xd0d4d8), e, 1.05, f, .03, .26, .04, ry); const [g1, g2] = P(w / 4, d / 2 + .5); k.box(roofM, g1, 2.45, g2, 1.6, .08, 1.0, ry); k.box(glow(0xffd9a0, 1.4), ...[P(w / 4 - .65, d / 2 + .08)].map(q => [q[0], 2.0, q[1]])[0], .14, .2, .1, ry); }
    { const [a, b] = P(w / 2 - .6, d / 2 + .3); k.rbox(mat('plastic', 0xd8d8d2), a, .3, b, .8, .55, .3, .03, ry); const [e, f] = P(w / 2 - .75, d / 2 + .46); k.torus(mat('metal', 0x55585c), e, .3, f, .19, .012, 0, ry, 0); }
    // ブロック塀と植木
    const fz = d / 2 + 1.7; for (const [from, to] of [[-w / 2 - .6, w / 4 - .9], [w / 4 + .9, w / 2 + .6]]) { if (to - from < .3) continue; const [a, b] = P((from + to) / 2, fz), L = to - from; k.box(mat('block', 0xffffff), a, .55, b, L, 1.1, .14, ry); k.box(mat('concrete', 0x8a877f), a, 1.13, b, L, .06, .18, ry); k.solid(a, b, Math.abs(c) > .5 ? L : .16, Math.abs(c) > .5 ? .16 : L); }
    { const [a, b] = P(w / 4 - .9, fz); k.box(mat('concrete', 0xc4c0b6), a, .7, b, .3, 1.4, .3, ry); post(textTex(pick(['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林'], h), { w: 128, h: 192, bg: '#e8e4da', fg: '#222', font: 'bold 56px' }), ...[P(w / 4 - .9, fz + .16)].map(q => [q[0], 1.05, q[1]])[0], ry, .13, .2); }
    for (let i = 0; i < 4; i++) { const [a, b] = P(-w / 2 + .3 + i * .75, fz - .55 - h() * .3); k.cyl(mat('matte', 0x8a5a3c), a, .16, b, .16, .32, 10, 0, 0, 0, .2); for (let j = 0; j < 4; j++) k.sphere(mat('matte', pick([0x3f6b35, 0x527a3a, 0x335c34], h)), a + h() * .24 - .12, .42 + h() * .22, b + h() * .24 - .12, .16 + h() * .09, 8); }
  };
  {
    const k = new Kit('houses');
    let n = 100;
    for (const x of [13, 37, 48, 59, 70]) house(k, x, -50, 7.6, 7, 0, n++);
    for (const x of [13, 25, 37, 48, 59, 70]) house(k, x, -30, 7.6, 7, Math.PI, n++);
    for (const x of [13, 25, 37, 50, 62, 74]) house(k, x, -18, 7.6, 7, 0, n++);
    for (const x of [14, 28, 42, 58]) house(k, x, -64, 8, 7.4, Math.PI, n++);
    for (const z of [30, 44, 58]) house(k, -13, z, 8, 7, Math.PI / 2, n++);
    for (const z of [-52, -66]) house(k, -13, z, 8, 7, Math.PI / 2, n++);
    for (const x of [-30, -44, -58]) house(k, x, 33, 8, 7, Math.PI, n++);
    done(k);
  }
  // ---- 商店街（道の南側） ----
  {
    const k = new Kit('shops');
    const shops = [['喫茶 しののめ', 'COFFEE', '#4a2f22', '#f4e6c8'], ['青木書店', 'BOOKS', '#1f3f66', '#ffffff'], ['ドラッグ東雲', 'DRUG STORE', '#d42b33', '#ffffff'], ['手打ちそば 松葉', '営業中', '#e9e1cc', '#2b231a'], ['東雲ベーカリー', 'BAKERY', '#2f5d45', '#fdf3d8']];
    shops.forEach(([name, sub, bg, fg], i) => {
      const x = 8.8 + i * 4.6, z = 10.8, w = 4.45;
      k.box(mat('siding', [0xd8d0c0, 0xbfc6c8, 0xe4ded2, 0xb8a894, 0xcfc8b8][i]), x, 3.2, z + 1.6, w, 6.4, 3); k.solid(x, z + 1.3, w, 3.6);
      for (const s of [-1, 1]) k.box(mat('metal', 0x4a4e54), x + s * (w / 2 - .08), 1.3, z, .14, 2.6, .2);
      k.box(lit[i % 2], x, 1.25, z + .08, w - .35, 2.3, .02); for (let j = 0; j < 4; j++) k.box(mat('metal', 0x383c42), x - w / 2 + .5 + j * (w - 1) / 3, 1.25, z + .04, .05, 2.3, .06); k.box(mat('metal', 0x383c42), x, 2.42, z + .04, w - .3, .08, .08);
      for (let j = 0; j < 6; j++) { k.box(mat('wood', 0x8a6b4e), x - 1.4 + j % 3 * 1.1, .5 + (j / 3 | 0) * .7, z + .06, .8, .05, .06); for (let q = 0; q < 4; q++) k.box(mat('matte', pick([0xb8452f, 0x2e6da4, 0xd9b23c, 0x558a50, 0xddd6c4], r)), x - 1.65 + j % 3 * 1.1 + q * .17, .63 + (j / 3 | 0) * .7, z + .06, .12, .2, .02); }
      // のれん・日よけ
      const g = new THREE.BoxGeometry(w - .1, .05, 1.1); g.rotateX(-.28); k.add(g, mat('fabric', new THREE.Color(bg).getHex()), x, 2.72, z - .45);
      k.box(mat('paint', 0x2c2f34), x, 3.42, z - .02, w - .1, .72, .12); post(textTex(name, { w: 768, h: 128, bg, fg, font: 'bold 76px' }), x, 3.42, z - .09, Math.PI, w - .3, .62, .95);
      for (const wx of [-1.1, 1.1]) { k.box(pick([lit[1], unlit, lit[0]], r), x + wx, 4.9, z + .08, 1.3, 1.1, .03); k.box(mat('metal', 0x6a6e74), x + wx, 4.9, z + .05, .05, 1.1, .05); k.box(mat('metal', 0x6a6e74), x + wx, 4.32, z + .03, 1.45, .08, .12); }
      k.box(mat('metal', 0x6a6e74), x, 6.45, z + 1.6, w + .1, .1, 3.1);
      post(textTex(sub[0] === 'D' ? '薬' : name.slice(0, 2), { w: 128, h: 256, bg: fg, fg: bg, font: 'bold 60px' }), x + w / 2 - .12, 3.1, z - .55, Math.PI / 2, .5, .95, .8);
      spot(x, 2.4, z - .9, 0xffdcae, .9, 8);
    });
    vending(k, 31.9, 9.8, Math.PI, 0xc8ccd2); vending(k, -10, -7.2, 0, 0xb81c24); vending(k, -11.15, -7.2, 0, 0x1d5fae); vending(k, -36, 7.3, Math.PI, 0xe8e8e8);
    done(k);
  }
  // ---- マンション ----
  const condo = (k, x, z, w, d, floors, seed, faceZ) => {
    const m = facade(['#c9c2b4', '#a9b2ba', '#b9a58e'][seed % 3], seed, .42), H = floors * 3;
    const g = new THREE.BoxGeometry(w, H, d); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (Math.floor(i / 4) < 2 ? d : w) / 12, uv.getY(i) * floors / 4);
    k.add(g, m, x, 3.4 + H / 2, z, 0, 0, 0, { keepUV: true });
    const fz = z + faceZ * (d / 2);
    for (let f = 0; f < floors; f++) { const y = 3.4 + f * 3; k.box(mat('concrete', 0xc8c4ba), x, y + .06, fz + faceZ * .5, w, .12, 1.0); k.box(mat('frost', 0xbfd4dc), x, y + .65, fz + faceZ * .98, w, .95, .03); k.box(mat('metal', 0x7d838a), x, y + 1.15, fz + faceZ * .98, w, .06, .07); for (let i = 0; i <= 4; i++) k.box(mat('concrete', 0xb4b0a6), x - w / 2 + i * w / 4, y + 1.5, fz + faceZ * .5, .08, 3, 1.0); if ((f + seed) % 3 === 0) k.box(mat('fabric', 0xdfe4e8), x - w / 3 + (f % 3) * w / 4, y + 1.0, fz + faceZ * 1.02, 1.1, .8, .04); }
    k.box(mat('concrete', 0x9a968e), x, 3.4 + H + .3, z, w + .3, .6, d + .3); k.cyl(mat('metal', 0x8a9096), x + w / 4, 3.4 + H + 1.3, z, 1.1, 1.4, 16);
  };
  {
    const k = new Kit('condos');
    condo(k, -30, 17.3, 14, 9, 7, 1, -1); condo(k, -52, 18, 12, 9, 5, 2, -1); condo(k, 16, 24, 14, 9, 6, 3, -1); condo(k, -36, -54, 16, 9, 6, 4, 1); condo(k, -62, -50, 14, 9, 8, 5, 1);
    for (const [x, z, w, d] of [[-52, 18, 12, 9], [16, 24, 14, 9], [-36, -54, 16, 9], [-62, -50, 14, 9]]) { k.box(mat('tile', 0xbdb5a4), x, 1.7, z, w, 3.4, d); k.solid(x, z, w, d); }
    done(k);
  }
  // ---- 公園 ----
  {
    const k = new Kit('park');
    k.box(mat('concrete', 0x9a8a68), -23, .006, -24, 26, .012, 28);
    const tree = (x, z, s, seed) => { const h = rng(seed); k.cyl(mat('wood', 0x6a5444), x, 1.5 * s, z, .2 * s, 3 * s, 10, 0, 0, 0, .12 * s); k.solid(x, z, .4, .4); for (let i = 0; i < 5; i++) { const a = h() * 6.28; k.tube(mat('wood', 0x5a4636), [[x, (1.8 + h()) * s, z], [x + Math.cos(a) * .6 * s, 3 * s, z + Math.sin(a) * .6 * s], [x + Math.cos(a) * 1.2 * s, 3.6 * s, z + Math.sin(a) * 1.2 * s]], .05 * s, 6, 5); } k.shade(x, 0, z, 3 * s, 3 * s); leaves.push([x, 3.6 * s, z, 1.7 * s, seed]); };
    const leaves = [];
    for (const [x, z] of [[-34, -13], [-12, -13], [-35, -26], [-11, -28], [-33, -37], [-22, -37], [-12, -37], [-26, -14]]) tree(x, z, 1 + r() * .35, x * 7 + z | 0);
    for (const [x, z] of [[-72, -8.5], [-38, -8.2], [28, -8.6], [73, 9], [27, 14], [27, 24], [27, 34]]) tree(x, z, .85 + r() * .3, x * 3 + z | 0);
    const bench = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); for (let i = 0; i < 3; i++) k.box(mat('wood', 0xb08a62), x + s * (-.14 + i * .14), .44, z + c * (-.14 + i * .14), 1.7, .04, .11, ry); for (let i = 0; i < 2; i++) k.box(mat('wood', 0xb08a62), x - s * .26, .66 + i * .16, z - c * .26, 1.7, .11, .035, ry); for (const o of [-.7, .7]) k.box(mat('metal', 0x2f3338), x + c * o, .23, z - s * o, .07, .46, .5, ry); k.solid(x, z, ry % Math.PI ? .55 : 1.7, ry % Math.PI ? 1.7 : .55); k.shade(x, 0, z, 2, .9, ry); };
    bench(-16, -17.5, 0); bench(-27, -30, Math.PI / 2); bench(-14, -32, Math.PI);
    { const m = mat('paint', 0x2a6fb4); for (const x of [-31, -26]) for (const s of [-1, 1]) k.cyl(m, x, 1.15, -22 + s * .55, .05, 2.45, 8, s * .24); k.cyl(mat('metal', 0xc0c4c8), -28.5, 2.3, -22, .05, 5.2, 10, 0, 0, Math.PI / 2); for (const x of [-29.6, -27.4]) { for (const o of [-.22, .22]) k.cyl(mat('metal', 0x8a9096), x + o, 1.45, -22, .008, 1.7, 6); k.box(mat('plastic', 0xd8661c), x, .6, -22, .55, .05, .24); } k.solid(-28.5, -22, 5.4, 1); }
    k.cyl(mat('metal', 0x8a9096), -19, 1.9, -31, .06, 3.8, 10); k.cyl(mat('plastic', 0xf2f2ea), -19, 3.9, -31.0, .32, .12, 24, Math.PI / 2); k.box(mat('matte', 0x111), -19, 3.99, -30.93, .02, .2, .01); k.box(mat('matte', 0x111), -18.93, 3.9, -30.93, .15, .02, .01);
    post(textTex('東雲中央公園', { w: 512, h: 128, bg: '#6b4a30', fg: '#f4ead0', font: 'bold 64px' }), -20, .9, -10.6, 0, 2.0, .5); k.box(mat('wood', 0x7a5a40), -20, .9, -10.66, 2.1, .6, .08); for (const o of [-.85, .85]) k.box(mat('wood', 0x7a5a40), -20 + o, .35, -10.68, .12, .7, .12);
    done(k);
    // 葉（板ポリの束）
    const leafTex = canvasTex(256, 256, g => { const h = rng(5); for (let i = 0; i < 420; i++) { const a = h() * 6.28, d = Math.sqrt(h()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, v = h(); g.fillStyle = `rgb(${50 + v * 60 | 0},${86 + v * 70 | 0},${36 + v * 30 | 0})`; g.save(); g.translate(x, y); g.rotate(h() * 6.28); g.beginPath(); g.ellipse(0, 0, 11, 5, 0, 0, 7); g.fill(); g.restore(); } }, { repeat: false });
    const lm = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: .45, side: THREE.DoubleSide, roughness: .8 });
    const per = 90, inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), lm, leaves.length * per), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    let n = 0; for (const [x, y, z, R, seed] of leaves) { const h = rng(seed * 13 + 1); for (let i = 0; i < per; i++) { const u = h() * 2 - 1, a = h() * 6.28, rr = R * (.45 + .55 * Math.cbrt(h())), k2 = Math.sqrt(1 - u * u); p.set(x + Math.cos(a) * k2 * rr, y + u * rr * .7, z + Math.sin(a) * k2 * rr); q.setFromEuler(e.set(h() * 6, h() * 6, h() * 6)); sc.setScalar(.55 + h() * .55); inst.setMatrixAt(n++, M.compose(p, q, sc)); } }
    inst.castShadow = true; inst.receiveShadow = true; extra.add(inst);
  }
  // ---- 遠景のビルと山 ----
  {
    const mats = [facade('#8d939c', 31, .3), facade('#a8a196', 32, .22), facade('#6f7886', 33, .36)], lists = [[], [], []], h = rng(44);
    for (let i = 0; i < 150; i++) { const a = i / 150 * Math.PI * 2 + h() * .05, d = 100 + h() * 90, x = Math.cos(a) * d * 1.15, z = Math.sin(a) * d; if (Math.abs(z) < 12 || Math.abs(x) < 10) continue; const w = 8 + h() * 14, H = 8 + h() * h() * 45, dp = 8 + h() * 12; const g = new THREE.BoxGeometry(w, H, dp); const uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * w / 13, uv.getY(j) * H / 12); g.translate(x, H / 2, z); lists[i % 3].push(g.toNonIndexed()); }
    lists.forEach((l, i) => { const m = new THREE.Mesh(merge(l), mats[i]); extra.add(m); });
    const hill = new THREE.CylinderGeometry(260, 260, 34, 96, 1, true), p = hill.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, 4 + Math.sin(a * 5) * 7 + Math.sin(a * 13 + 1) * 3 + Math.sin(a * 2 + 2) * 6); }
    const hm = new THREE.Mesh(hill, new THREE.MeshBasicMaterial({ color: 0x3a4a5a, side: THREE.BackSide })); extra.add(hm); extra.userData.hill = hm;
    // 鉄塔
    const t = new Kit(); for (const s of [-1, 1]) for (const u of [-1, 1]) t.cyl(mat('metal', 0x9a4a3a), 90 + s * 2.4, 18, -95 + u * 2.4, .18, 37, 6, u * -.06, 0, s * .06); for (let y = 4; y < 36; y += 4) { const w = 5.2 - y * .1; for (const u of [-1, 1]) { t.box(mat('metal', 0x9a4a3a), 90, y, -95 + u * w / 2, w, .15, .15); t.box(mat('metal', 0x9a4a3a), 90 + u * w / 2, y, -95, .15, .15, w); } } t.cyl(glow(0xff3020, 3), 90, 37, -95, .4, .5, 8); extra.add(t.build());
  }
  // 外の明かりの外側を歩けないようにする
  colliders.push({ x0: -86, x1: -85, z0: -90, z1: 90, on: true }, { x0: 85, x1: 86, z0: -90, z1: 90, on: true }, { x0: -86, x1: 86, z0: -77, z1: -76, on: true }, { x0: -86, x1: 86, z0: 60, z1: 61, on: true });
  const g = new THREE.Group(); g.add(...groups, extra);
  return { group: g, colliders, extra };
}
function merge(list) {
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) { const size = list[0].attributes[k].itemSize, total = list.reduce((s, g) => s + g.attributes[k].array.length, 0), a = new Float32Array(total); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, size)); }
  return out;
}
export function setTownTime(p, extra) {
  // 雨の日は路面がぬれて光を映す
  for (const [n, c, dry, wet] of [['asphalt', 0xb4b6ba, .88, .2], ['paving', 0xbab6ae, .82, .3], ['paint', 0xe4e2d8, .62, .25], ['concrete', 0x8d8b84, .84, .45]]) { const m = mat(n, c); m.roughness = p.wet ? wet : dry; m.metalness = p.wet ? .15 : 0; m.envMapIntensity = p.wet ? 1.8 : 1; }
  for (const m of winMats) m.emissiveIntensity = p.win * .9;
  for (const m of winGlows) m.emissiveIntensity = p.win * .85;
  for (const s of lampGlows) s.material.opacity = p.lamp * .42;
  extra.userData.hill.material.color.setHex(p.fog).multiplyScalar(.62);
}
