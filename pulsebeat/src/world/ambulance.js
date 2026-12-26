// 高規格救急車（架空の形）。前が +Z、左側（助手席側）が +X。床の高さ 0.62m
import * as THREE from 'three';
import { Kit, sprite, sign } from '../build.js';
import { mat, glow, textTex, canvasTex } from '../materials.js';

function panel(shapePts, holes, depth) {
  const s = new THREE.Shape(shapePts.map(p => new THREE.Vector2(...p)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p))));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
}
// 角の丸い窓
function rr(z0, y0, z1, y1, r = .09) {
  const p = [], add = (cx, cy, a0) => { for (let i = 0; i <= 4; i++) { const a = a0 + i / 4 * Math.PI / 2; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  add(z1 - r, y1 - r, 0); add(z0 + r, y1 - r, Math.PI / 2); add(z0 + r, y0 + r, Math.PI); add(z1 - r, y0 + r, Math.PI * 1.5); return p;
}
const arch = (cz, r) => { const p = []; for (let i = 0; i <= 8; i++) { const a = Math.PI - i / 8 * Math.PI; p.push([cz + Math.cos(a) * r, .42 + Math.sin(a) * r]); } return p; };

export function buildAmbulance() {
  const k = new Kit('ambulance');
  const white = mat('carpaint', 0xf2f3f0), red = mat('carpaint', 0xb51219), liner = mat('plastic', 0xd9dbd6), trim = mat('plastic', 0x9aa0a2), dark = mat('plastic', 0x2a2d31),
    floor = mat('vinyl', 0x6c757d), seat = mat('vinyl', 0x2b4a6b), chrome = mat('chrome', 0xd8dde2), steel = mat('metal', 0xaab0b6), rubber = mat('rubber', 0x17181a), glass = mat('glass', 0x9fc4d0), sheet = mat('fabric', 0xe6e8ea), blanket = mat('fabric', 0x4d6f8f);

  // ---- 外板 ----
  const sideOuter = [[-2.8, .5], ...arch(-1.72, .46), ...arch(1.92, .46), [2.78, .5], [2.82, 1.05], [2.45, 1.28], [2.32, 1.36], [1.62, 2.22], [1.35, 2.38], [-2.8, 2.38]];
  const winBack = rr(-2.35, 1.5, -1.25, 2.0), winMid = rr(-.95, 1.5, .25, 2.0), winCab = [[.78, 1.42], [2.08, 1.42], [1.52, 2.1], [.78, 2.1]];
  for (const s of [1, -1]) {
    const g = panel(sideOuter, [winBack, winMid, winCab], .035); g.rotateY(-Math.PI / 2); g.translate(s > 0 ? 1.02 : -.985, 0, 0); k.add(g, white);
    // 内張り
    const gi = panel([[-2.76, .62], [.55, .62], [.55, 2.3], [-2.76, 2.3]], [winBack, winMid], .03); gi.rotateY(-Math.PI / 2); gi.translate(s > 0 ? .955 : -.925, 0, 0); k.add(gi, liner);
    // 窓ガラスとゴム枠
    for (const [a, b] of [[-2.35, -1.25], [-.95, .25]]) {
      k.plane(glass, s * .99, 1.75, (a + b) / 2, b - a, .5, 0, Math.PI / 2);
      for (const yy of [1.49, 2.01]) k.box(rubber, s * .995, yy, (a + b) / 2, .07, .035, b - a - .1);
      for (const zz of [a, b]) k.box(rubber, s * .995, 1.75, zz, .07, .36, .035);
    }
    k.add(panel(winCab, [], .006).rotateY(-Math.PI / 2).translate(s * 1.0, 0, 0), glass);
    // 赤い帯と反射帯
    for (const [z, len] of [[-2.27, 1.06], [.42, 2.2]]) k.box(red, s * 1.023, 1.18, z, .006, .16, len);
    k.box(mat('gloss', 0xdfe6ea), s * 1.024, 1.04, .1, .005, .04, 4.9);
    // 泥よけ・ドアの切れ目・取っ手・ミラー
    for (const z of [-1.72, 1.92]) k.torus(dark, s * 1.02, .42, z, .47, .035, 0, Math.PI / 2, 0, Math.PI);
    for (const z of [.62, 2.2, -1.1]) k.box(dark, s * 1.022, 1.3, z, .004, 1.6, .012);
    k.rbox(dark, s * 1.04, 1.3, .8, .03, .04, .16); k.rbox(dark, s * 1.16, 1.5, 2.08, .12, .26, .16, .05); k.box(dark, s * 1.07, 1.42, 2.1, .14, .03, .04);
    // 車輪
    for (const z of [-1.72, 1.92]) {
      k.cyl(rubber, s * .9, .38, z, .38, .26, 28, 0, 0, Math.PI / 2); k.torus(rubber, s * 1.03, .38, z, .3, .07, 0, Math.PI / 2);
      k.cyl(steel, s * 1.04, .38, z, .23, .03, 24, 0, 0, Math.PI / 2); k.cyl(chrome, s * 1.065, .38, z, .08, .03, 14, 0, 0, Math.PI / 2);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.cyl(dark, s * 1.057, .38 + Math.sin(a) * .14, z + Math.cos(a) * .14, .035, .01, 10, 0, 0, Math.PI / 2); }
    }
  }
  // 屋根・鼻先・床下
  k.rbox(white, 0, 2.4, -.72, 2.04, .07, 4.16, .03); k.rbox(white, 0, 2.5, -.9, 1.7, .16, 3.3, .07);
  k.box(white, 0, 2.3, 1.5, 2.0, .05, .5, 0); k.add(new THREE.BoxGeometry(1.98, .05, .4), white, 0, 1.19, 2.62, .32);
  k.rbox(white, 0, .9, 2.77, 1.98, .5, .1, .04); k.rbox(dark, 0, .55, 2.8, 2.02, .22, .14, .05); k.rbox(dark, 0, .55, -2.84, 2.02, .2, .14, .05);
  k.box(dark, 0, .5, 0, 1.6, .16, 5.2);
  for (const s of [-1, 1]) { k.rbox(mat('gloss', 0xf5f3e4), s * .66, .98, 2.825, .34, .14, .02, .01); k.rbox(mat('gloss', 0xc05a10), s * .9, .98, 2.822, .1, .14, .02, .008); }
  for (let i = 0; i < 5; i++) k.box(dark, 0, .82 + i * .06, 2.825, .8, .022, .01);
  // 前面ガラス
  k.add(new THREE.PlaneGeometry(1.86, 1.08), glass, 0, 1.81, 1.98, -.685, 0, 0, { cast: false, keepUV: true });
  for (const s of [-1, 1]) k.box(white, s * .965, 1.8, 1.97, .08, 1.14, .07, 0, {}), k.box(rubber, s * .42, 1.46, 2.29, .55, .02, .02, s * .2);
  // 後ろの枠
  for (const s of [-1, 1]) k.box(white, s * .93, 1.45, -2.79, .17, 1.9, .06);
  k.box(white, 0, 2.28, -2.79, 1.9, .2, .06); k.box(steel, 0, .6, -2.82, 1.7, .05, .2);
  for (const s of [-1, 1]) k.rbox(mat('gloss', 0x8a0d10), s * .93, 1.0, -2.83, .12, .34, .03, .01);

  // ---- 患者室 ----
  k.box(floor, 0, .6, -1.1, 1.92, .045, 3.34); k.box(liner, 0, 2.325, -1.1, 1.9, .03, 3.34);
  for (const x of [-.5, .5]) for (const z of [-2.1, -1.1, -.1]) k.box(glow(0xfff6e8, 1.05), x, 2.306, z, .16, .008, .55);
  for (const x of [-.22, .22]) { k.cyl(chrome, x, 2.2, -1.15, .016, 2.6, 10, Math.PI / 2); for (const z of [-2.4, -1.15, .1]) k.cyl(chrome, x, 2.26, z, .012, .12, 8); }
  // 仕切り壁（運転席との間）と小窓
  { const g = panel([[-.93, .62], [.93, .62], [.93, 2.32], [-.93, 2.32]], [rr(-.32, 1.55, .32, 2.02)], .05); g.translate(0, 0, .5); k.add(g, liner); k.plane(glass, 0, 1.79, .53, .64, .47); }
  // 右の壁：収納棚（ガラス扉）
  const cabX = -.77;
  k.box(liner, cabX, .9, -1.35, .3, .56, 2.2); k.box(trim, cabX + .152, .9, -1.35, .006, .02, 2.2);
  for (let i = 0; i < 4; i++) { const z = -2.18 + i * .55; k.box(trim, cabX + .153, .9, z - .27, .004, .52, .008); k.rbox(chrome, cabX + .165, 1.08, z, .016, .02, .12, .006); }
  k.box(steel, cabX, 1.2, -1.35, .34, .028, 2.24);
  k.box(liner, -.86, 2.08, -1.35, .12, .02, 2.2); for (const y of [1.86, 2.08]) k.box(liner, -.84, y, -1.35, .16, .018, 2.2);
  for (let i = 0; i <= 4; i++) k.box(trim, -.83, 2.05, -2.45 + i * .55, .19, .44, .016);
  k.plane(glass, -.735, 2.05, -1.35, 2.2, .42, 0, Math.PI / 2);
  const cols = [0xe8e4da, 0x3b78b5, 0xd9a23c, 0x5a9b6b, 0xc8453c, 0xd7dde2];
  for (let i = 0; i < 34; i++) { const z = -2.38 + i * .063, y = i % 2 ? 1.87 : 2.09, h = .07 + (i * 7 % 5) * .016; if (i % 7 === 3) continue; k.rbox(mat('plastic', cols[i % 6]), -.83, y + h / 2, z, .11, h, .048, .008); }
  // 機器台：モニター（ゲーム用の装飾画面）・吸引器・鞄
  k.rbox(dark, -.75, 1.36, -.72, .2, .28, .38, .03); k.rbox(mat('plastic', 0x4a5058), -.75, 1.52, -.72, .1, .04, .14);
  for (let i = 0; i < 5; i++) k.cyl(mat('plastic', [0x2f8f5b, 0xd0d4d8, 0x2f6fb0, 0xd0d4d8, 0xb8862b][i]), -.646, 1.245, -.86 + i * .07, .016, .012, 10, 0, 0, Math.PI / 2);
  k.rbox(mat('plastic', 0xc9ced2), -.76, 1.34, -1.28, .2, .24, .26, .04); k.cyl(mat('glass', 0xcfe8ee), -.69, 1.45, -1.28, .05, .15); k.tube(rubber, [[-.68, 1.54, -1.28], [-.6, 1.62, -1.25], [-.62, 1.35, -1.15], [-.7, 1.24, -1.12]], .009);
  k.rbox(mat('fabric', 0xb3242a), -.74, 1.37, -1.9, .24, .3, .46, .08); k.box(mat('fabric', 0x1c1d20), -.615, 1.37, -1.9, .008, .05, .44); k.box(mat('gloss', 0xe8eef2), -.612, 1.43, -1.9, .006, .03, .3);
  k.rbox(mat('plastic', 0xd8761e), -.76, 1.31, -2.32, .2, .18, .24, .04); k.torus(dark, -.76, 1.41, -2.32, .06, .012, 0, Math.PI / 2, 0, Math.PI);
  // 酸素ボンベ・消火器・消毒液・手袋の箱
  for (const z of [.16, .34]) { k.cyl(mat('carpaint', 0x22262b), -.78, 1.0, z, .075, .7, 18); k.sphere(mat('carpaint', 0x22262b), -.78, 1.35, z, .075); k.cyl(chrome, -.78, 1.45, z, .022, .07, 10); k.torus(steel, -.78, 1.15, z, .082, .008, Math.PI / 2); }
  k.cyl(red, .84, .86, .34, .06, .4, 16); k.cyl(dark, .84, 1.1, .34, .02, .08, 8);
  for (let i = 0; i < 3; i++) { k.rbox(mat('matte', [0x3f7fc0, 0x6b9fd0, 0x2f5f96][i]), -.4 + i * .28, 1.99, .45, .24, .13, .1, .01); k.box(dark, -.4 + i * .28, 1.99, .396, .1, .03, .004); }
  k.cyl(mat('plastic', 0xe9eef0), .55, 1.45, .44, .035, .15, 12); k.cyl(mat('plastic', 0x2c8fd0), .55, 1.54, .44, .012, .04, 8);
  // 点滴の掛け具
  k.tube(chrome, [[-.1, 2.3, -.45], [-.1, 2.15, -.45], [-.06, 2.1, -.45]], .007); k.rbox(mat('glass', 0xdcefff), -.06, 1.96, -.45, .11, .2, .04, .018); k.tube(mat('frost', 0xdcefff), [[-.06, 1.86, -.45], [-.14, 1.55, -.55], [-.3, 1.22, -.7]], .004);
  // 左の壁：長いベンチと背もたれ
  k.rbox(liner, .72, .82, -1.4, .42, .34, 2.0, .03); k.rbox(seat, .71, 1.04, -1.4, .44, .11, 2.0, .045); k.rbox(seat, .9, 1.34, -1.4, .09, .34, 2.0, .04);
  for (const z of [-2.06, -1.4, -.74]) { k.box(mat('fabric', 0x1d1f22), .852, 1.3, z - .12, .012, .34, .045); k.rbox(chrome, .7, 1.103, z + .12, .07, .016, .05, .005); }
  // 頭側の椅子（後ろ向き）
  k.cyl(steel, -.1, .76, .22, .05, .28); k.rbox(seat, -.1, .95, .2, .42, .1, .4, .04); k.rbox(seat, -.1, 1.3, .41, .4, .56, .1, .05);
  // ストレッチャー
  const sx = -.14, sz = -1.55;
  for (const x of [-.27, .27]) { k.cyl(steel, sx + x, .97, sz, .018, 2.0, 10, Math.PI / 2); for (const z of [-.8, .8]) { k.cyl(steel, sx + x, .8, sz + z, .016, .32, 10); k.cyl(rubber, sx + x, .67, sz + z, .055, .045, 14, 0, 0, Math.PI / 2); } k.cyl(steel, sx + x, .78, sz, .012, 1.6, 8, Math.PI / 2 + .1); k.tube(chrome, [[sx + x * 1.12, .97, sz - .6], [sx + x * 1.2, 1.14, sz - .45], [sx + x * 1.2, 1.14, sz + .3], [sx + x * 1.12, .97, sz + .45]], .012); }
  k.rbox(dark, sx, .99, sz, .56, .05, 1.96, .02); k.rbox(sheet, sx, 1.045, sz, .54, .08, 1.94, .035); k.rbox(sheet, sx, 1.11, sz + .78, .38, .08, .28, .04);
  const stretcher = { x: sx, y: 1.085, z: sz };
  // 天井の機器・時計・非常口
  k.rbox(trim, 0, 2.26, .36, .7, .1, .14, .02); k.rbox(dark, .3, 2.25, -2.6, .2, .1, .14, .02);
  // ---- 運転席 ----
  k.box(dark, 0, .66, 1.45, 1.9, .06, 1.8);
  for (const x of [-.48, .48]) { k.rbox(seat, x, .98, 1.05, .52, .16, .5, .06); k.rbox(seat, x, 1.38, .77, .5, .72, .13, .06, 0, -.1); k.rbox(seat, x, 1.88, .72, .26, .18, .11, .05); k.box(dark, x, .8, 1.05, .34, .22, .34); }
  k.rbox(dark, 0, 1.18, 2.12, 1.88, .3, .5, .09); k.rbox(mat('matte', 0x1d2024), 0, 1.35, 2.2, 1.84, .06, .42, .03);
  k.torus(mat('rubber', 0x222428), -.48, 1.36, 1.72, .19, .024, -1.15); k.cyl(dark, -.48, 1.29, 1.83, .03, .26, 10, 1.15); k.box(dark, -.48, 1.36, 1.72, .34, .03, .05);
  k.rbox(dark, 0, 1.02, 1.55, .3, .4, .7, .05); k.rbox(mat('plastic', 0x15171a), 0, 1.26, 1.74, .24, .1, .22, .02); k.box(glow(0x4fd8ff, .8), 0, 1.313, 1.72, .12, .006, .06);
  k.cyl(rubber, .1, 1.36, 1.62, .02, .09, 8, .4); k.tube(rubber, [[.1, 1.33, 1.62], [.16, 1.2, 1.55], [.08, 1.26, 1.7]], .007);
  k.build();
  const g = k.group;

  // ---- 後ろの扉（開閉する） ----
  const doors = [];
  for (const s of [-1, 1]) {
    const d = new Kit('door');
    const make = (depth, z, m) => { const p = panel([[0, .62], [.845, .62], [.845, 2.18], [0, 2.18]], [rr(.15, 1.45, .7, 2.0)], depth); p.translate(0, 0, z); if (s > 0) p.scale(-1, 1, 1), p.computeVertexNormals(); d.add(p, m); };
    const geoFix = (depth, z, m) => { const x0 = s > 0 ? -.845 : 0; const p = panel([[x0, .62], [x0 + .845, .62], [x0 + .845, 2.18], [x0, 2.18]], [rr(x0 + .14, 1.45, x0 + .7, 2.0)], depth); p.translate(0, 0, z); d.add(p, m); };
    geoFix(.035, -.02, white); geoFix(.02, .018, liner);
    const cx = -s * .42;
    d.plane(glass, cx, 1.725, 0, .58, .57); d.box(red, cx, 1.18, -.024, .8, .16, .006); d.rbox(chrome, -s * .76, 1.3, .05, .06, .03, .03, .008); d.rbox(dark, -s * .76, 1.3, -.04, .05, .14, .03, .008);
    d.build(); const hinge = d.group; hinge.position.set(s * .845, 0, -2.8); g.add(hinge); doors.push({ g: hinge, side: s });
  }
  // ---- 文字 ----
  const nameT = textTex('東雲消防署', { bg: null, fg: '#a80f16', w: 512, h: 96, font: 'bold 70px' }), kyu = textTex('救急　SHINONOME', { bg: null, fg: '#23272d', w: 512, h: 80, font: 'bold 50px' });
  for (const s of [1, -1]) { const a = sign(nameT, 1.1, .21); a.position.set(s * 1.027, 1.36, -1.7); a.rotation.y = s * Math.PI / 2; g.add(a); const b = sign(kyu, 1.2, .19); b.position.set(s * 1.027, .9, -.1); b.rotation.y = s * Math.PI / 2; g.add(b); }
  const no = sign(textTex('東雲 救急1', { bg: null, fg: '#a80f16', w: 384, h: 80, font: 'bold 56px' }), .66, .14); no.position.set(0, 2.29, -2.832); no.rotation.y = Math.PI; g.add(no);
  const plate = sign(textTex('東雲 800 あ 11-90', { w: 256, h: 128, bg: '#f4f4ee', fg: '#14532d', font: 'bold 34px' }), .34, .17); plate.position.set(-.55, .55, -2.915); plate.rotation.y = Math.PI; g.add(plate);
  // ---- モニター画面（装飾。波形は飾りで、医療機器の表示ではない） ----
  const mc = document.createElement('canvas'); mc.width = 320; mc.height = 224; const mg = mc.getContext('2d');
  const mtex = new THREE.CanvasTexture(mc); mtex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.31, .217), new THREE.MeshBasicMaterial({ map: mtex, toneMapped: false })); scr.position.set(-.646, 1.39, -.72); scr.rotation.y = Math.PI / 2; scr.material.color.setScalar(1.15); g.add(scr);
  const drawMonitor = (t, beat = 0) => {
    mg.fillStyle = '#06101f'; mg.fillRect(0, 0, 320, 224); mg.fillStyle = '#7fb8ff'; mg.font = 'bold 17px sans-serif'; mg.fillText('PULSE BEAT  SYNC VIEW', 12, 24);
    mg.fillStyle = '#46608a'; mg.font = '12px sans-serif'; mg.fillText('ゲーム演出用の画面（実際の測定値ではありません）', 12, 212);
    for (let r = 0; r < 3; r++) { mg.strokeStyle = ['#4fd8ff', '#ff5a6b', '#e9f2ff'][r]; mg.lineWidth = 2; mg.beginPath(); for (let x = 0; x <= 296; x += 4) { const y = 66 + r * 48 + Math.sin(x * (.05 + r * .02) - t * (3 + r)) * (8 + beat * 10) * Math.sin(x * .011 + t); x ? mg.lineTo(12 + x, y) : mg.moveTo(12 + x, y); } mg.stroke(); }
    for (let i = 0; i < 6; i++) { mg.strokeStyle = '#2c4a78'; mg.beginPath(); mg.arc(286, 24, 3 + i * 2.2, t * (i % 2 ? 1 : -1), t * (i % 2 ? 1 : -1) + 2); mg.stroke(); }
    mtex.needsUpdate = true;
  };
  drawMonitor(0);
  // ---- 赤色灯 ----
  const lamps = [];
  const lampMat = () => new THREE.MeshBasicMaterial({ color: 0x551014 });
  for (const [x, y, z, w, h, d, ph] of [[-.55, 2.6, 1.05, .5, .14, .24, 0], [.55, 2.6, 1.05, .5, .14, .24, 1], [-.72, 2.5, -2.79, .22, .1, .07, 1], [.72, 2.5, -2.79, .22, .1, .07, 0], [1.035, 2.2, -2.5, .03, .09, .2, 0], [-1.035, 2.2, -2.5, .03, .09, .2, 1]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lampMat()); m.position.set(x, y, z); g.add(m); const s = sprite(0xff2a30, 1.3, 0); s.position.set(x, y + .06, z); g.add(s); lamps.push({ m, s, ph });
  }
  { const bar = new Kit(); bar.rbox(dark, 0, 2.55, 1.05, 1.66, .05, .3, .02); bar.rbox(mat('plastic', 0xd8dde2), 0, 2.6, 1.05, .5, .1, .2, .03); g.add(bar.build()); }
  const redA = new THREE.PointLight(0xff2028, 0, 16, 1.6), redB = new THREE.PointLight(0xff2028, 0, 16, 1.6); redA.position.set(-.8, 3.0, .6); redB.position.set(.8, 3.0, -2.6); g.add(redA, redB);

  return {
    group: g, doors, drawMonitor, stretcher, monitor: scr,
    lightSpots: [{ x: 0, y: 2.15, z: -.5, color: 0xfff1dc, i: .85, d: 4 }, { x: 0, y: 2.15, z: -2.0, color: 0xe8f2ff, i: .6, d: 4 }],
    open: 0, lightsOn: false,
    setDoors(a) { for (const d of doors) d.g.rotation.y = d.side * a * 1.75; },
    update(t, flashReduce) {
      const on = this.lightsOn;
      for (const l of lamps) { const p = flashReduce ? .5 + .5 * Math.sin(t * 2.2 + l.ph * Math.PI) : Math.pow(Math.max(0, Math.sin(t * 9 + l.ph * Math.PI)), 2); l.m.material.color.setRGB(on ? .25 + p * 3 : .25, .02, .025); l.s.material.opacity = on ? p * .75 : 0; }
      const p = flashReduce ? .5 + .2 * Math.sin(t * 2) : Math.max(0, Math.sin(t * 9));
      const k = this.inside ? .5 : 14; redA.intensity = on ? p * k : 0; redB.intensity = on ? (flashReduce ? p : Math.max(0, -Math.sin(t * 9))) * k : 0;
    },
  };
}
