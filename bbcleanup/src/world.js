// 4つのステージ。軸にそった箱だけを障害物にする（当たり判定と BB弾の配置が確実になる）。
import * as THREE from 'three';
import { Bld, std, glow, disposeTree, RoundedBoxGeometry } from './kit.js';
import { plaster, concreteTex, cardboardTex, hazardTex, signTex, recycleTex, shaftTex, skyTex, canvasTex } from './tex.js';
import { rng } from './util.js';

function materials(theme) {
  const wall = std(theme.wall, 0.82, 0.02, { map: plaster.color, normalMap: plaster.normal, normalScale: new THREE.Vector2(0.35, 0.35) });
  wall.userData.worldUV = 0.4;
  const concrete = std(theme.column, 0.75, 0, { map: plaster.color, normalMap: plaster.normal });
  concrete.userData.worldUV = 0.8;
  const card = std(0xffffff, 0.88, 0, { map: cardboardTex() });
  const hz = std(0xffffff, 0.55, 0.05, { map: hazardTex() }); hz.userData.worldUV = 0.9;
  return {
    wall, concrete, card, hazard: hz,
    lower: std(theme.lower, 0.7, 0.05),
    steel: std(theme.steel, 0.42, 0.65),
    dark: std(0x2b2f37, 0.55, 0.4),
    metal: std(0xc4ccd6, 0.28, 0.85),
    blue: std(0x2f66c9, 0.38, 0.35),
    orange: std(0xf07a22, 0.42, 0.25),
    yellow: std(0xf6b81c, 0.36, 0.2),
    red: std(0xd8432f, 0.4, 0.2),
    green: std(0x4f9d6a, 0.5, 0.2),
    white: std(0xf1f3f6, 0.35, 0.02),
    paintBlue: std(0x2f7ee0, 0.28, 0.08),
    plastic: std(0xff6a1f, 0.34, 0),
    rubber: std(0x1d1f24, 0.85, 0),
    wood: std(0xb98a55, 0.7, 0),
    lamp: glow(0xfff6e0, 2.6),
    lampOff: std(0xdadde2, 0.4, 0.5),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fc4e8, roughness: 0.08, metalness: 0.9, transparent: true, opacity: 0.55, vertexColors: true }),
    neon: glow(theme.neon || 0x66ddff, 2.2)
  };
}

class Ctx {
  constructor(theme) {
    this.group = new THREE.Group(); this.B = new Bld(); this.M = materials(theme);
    this.obstacles = []; this.updaters = []; this.boxes = []; this.shop = null; this.theme = theme; this.r = rng(theme.seed);
  }
  block(cx, cz, w, d, ao = 1) { this.obstacles.push({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, ao }); }
  // 向き付きの局所座標（ry は 90度単位）
  local(x, z, ry) { const c = Math.round(Math.cos(ry)), s = Math.round(Math.sin(ry)); return (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c]; }
  mesh(geo, mat, x, y, z, ry = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; this.group.add(m); return m; }
}

/* ---------- 建屋 ---------- */
function shell(c, W, z0, z1, H, opts = {}) {
  const { B, M } = c, D = z1 - z0, mz = (z0 + z1) / 2, hw = W / 2;
  const winY0 = H * 0.6, winY1 = H * 0.84, n = Math.floor(W / 3.4);
  // 奥の壁（窓は本当に穴。太陽の光が床に落ちる）
  B.box(M.wall, 0, winY0 / 2, z0 - 0.2, W, winY0, 0.4, { cast: false });
  B.box(M.wall, 0, (H + winY1) / 2, z0 - 0.2, W, H - winY1, 0.4, { cast: false });
  const step = W / n;
  for (let i = 0; i <= n; i++) {
    const x = -hw + i * step;
    B.box(M.wall, x, (winY0 + winY1) / 2, z0 - 0.2, 0.55, winY1 - winY0, 0.4, { noAO: true, cast: false });
    B.box(M.steel, x, H / 2, z0 + 0.12, 0.3, H, 0.26, { cast: false });
  }
  for (let i = 0; i < n; i++) {
    const x = -hw + (i + 0.5) * step;
    for (let k = 1; k < 4; k++) B.box(M.white, x - step / 2 + k * step / 4, (winY0 + winY1) / 2, z0 - 0.1, 0.05, winY1 - winY0, 0.08, { noAO: true });
    B.box(M.white, x, (winY0 + winY1) / 2, z0 - 0.1, step, 0.06, 0.08, { noAO: true });
    B.box(M.white, x, winY0 + 0.04, z0 + 0.02, step, 0.1, 0.3, { cast: false, noAO: true });
  }
  const sky = new THREE.MeshBasicMaterial({ map: skyTex(c.theme.sky[0], c.theme.sky[1], c.theme.seed), fog: false });
  sky.color.multiplyScalar(c.theme.skyK || 1.45);
  c.mesh(new THREE.PlaneGeometry(W + 6, (winY1 - winY0) + 1.2), sky, 0, (winY0 + winY1) / 2, z0 - 0.75);
  // 側面と手前
  for (const s of [-1, 1]) {
    B.box(M.wall, s * (hw + 0.2), H / 2, mz, 0.4, H, D, { cast: false });
    B.box(M.lower, s * (hw - 0.02), 0.6, mz, 0.06, 1.2, D, { cast: false });
    for (let z = z0 + 4; z < z1 - 1; z += 6) {
      B.box(M.steel, s * (hw - 0.14), H / 2, z, 0.28, H, 0.3, { cast: false });
      // 側面の高窓
      const wm = new THREE.MeshBasicMaterial({ color: new THREE.Color(c.theme.sky[1]).multiplyScalar(1.5) });
      c.mesh(new THREE.PlaneGeometry(3.6, H * 0.18), wm, s * (hw - 0.01), H * 0.71, z + 3, -s * Math.PI / 2);
      for (let k = 0; k <= 3; k++) B.box(M.white, s * (hw - 0.05), H * 0.71, z + 1.2 + k * 1.2, 0.06, H * 0.18, 0.06, { cast: false, noAO: true });
      B.box(M.white, s * (hw - 0.05), H * 0.71, z + 3, 0.06, 0.05, 3.6, { cast: false, noAO: true });
    }
  }
  B.box(M.wall, 0, H / 2, z1 + 0.2, W, H, 0.4, { cast: false });
  B.box(M.lower, 0, 0.6, z0 + 0.02, W, 1.2, 0.05, { cast: false });
  B.box(M.lower, 0, 0.6, z1 - 0.02, W, 1.2, 0.05, { cast: false });
  // 屋根と鉄骨（屋根は影を落とさない）
  B.box(std(c.theme.roof, 0.85, 0.1), 0, H + 0.3, mz, W + 1, 0.3, D + 1, { cast: false, noAO: true });
  for (let z = z0 + 2; z < z1; z += 4) {
    B.box(M.steel, 0, H - 0.05, z, W, 0.16, 0.14, { cast: false, noAO: true });
    B.box(M.steel, 0, H - 0.85, z, W, 0.12, 0.1, { cast: false, noAO: true });
    for (let x = -hw + 1; x < hw - 1; x += 1.6) B.box(M.steel, x + 0.4, H - 0.45, z, 0.07, 1.12, 0.07, { cast: false, noAO: true, rz: (Math.round(x / 1.6) % 2 ? 0.75 : -0.75) });
  }
  for (const x of [-hw * 0.5, 0, hw * 0.5]) B.box(M.steel, x, H + 0.05, mz, 0.2, 0.2, D, { cast: false, noAO: true });
  // 照明
  const lx = opts.lampX || 7, lz = opts.lampZ || 8;
  for (let x = -hw + lx / 2 + 1; x < hw - 1; x += lx) for (let z = z0 + 4; z < z1 - 2; z += lz) {
    B.cyl(M.dark, x, H - 1.05, z, 0.02, 0.02, 0.5, 6, { cast: false, noAO: true });
    B.box(M.lampOff, x, H - 1.33, z, 1.25, 0.12, 0.42, { cast: false, noAO: true, r: 0.04 });
    B.box(M.lamp, x, H - 1.4, z, 1.1, 0.03, 0.32, { cast: false, noAO: true });
  }
  return { winY0, winY1, step, n };
}

function shafts(c, W, z0, win, sunDir, count, opacity) {
  const tex = shaftTex();
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0xfff0d0, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  mat.userData.shaft = true;
  const d = new THREE.Vector3().copy(sunDir).negate().normalize();
  const len = win.winY1 / -d.y * 0.92;
  const geo = new THREE.PlaneGeometry(win.step * 0.72, len);
  geo.translate(0, -len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const k = Math.round((i + 0.5) / count * win.n - 0.5);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(-W / 2 + (k + 0.5) * win.step, (win.winY0 + win.winY1) / 2 + 0.3, z0 - 0.1);
    m.quaternion.copy(q); m.renderOrder = 5;
    group.add(m);
  }
  c.group.add(group);
  // 窓から床に落ちる光の四角
  const pm = new THREE.MeshBasicMaterial({ map: patchTex(), color: 0xfff1cf, transparent: true, opacity: opacity * 2.4, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const zz = y => z0 + d.z * (y / -d.y), xx = y => d.x * (y / -d.y);
  for (let k = 0; k < win.n; k++) {
    const cx = -W / 2 + (k + 0.5) * win.step, hw = win.step * 0.4;
    const q4 = [[cx - hw + xx(win.winY0), zz(win.winY0)], [cx + hw + xx(win.winY0), zz(win.winY0)], [cx - hw + xx(win.winY1), zz(win.winY1)], [cx + hw + xx(win.winY1), zz(win.winY1)]];
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(q4.flatMap(p => [p[0], 0.003, p[1]]), 3));
    pg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
    pg.setIndex([0, 2, 1, 2, 3, 1]);
    const pmesh = new THREE.Mesh(pg, pm); pmesh.renderOrder = 2; c.group.add(pmesh);
  }
  // 光の中の塵
  const N = 500, p = new Float32Array(N * 3), r = c.r;
  for (let i = 0; i < N; i++) {
    const t = r() * len * 0.85, x = -W / 2 + r() * W;
    p[i * 3] = x + d.x * t + (r() - 0.5); p[i * 3 + 1] = (win.winY0 + win.winY1) / 2 + d.y * t + (r() - 0.5); p[i * 3 + 2] = z0 + d.z * t + (r() - 0.5) * 2;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff2d8, size: 0.025, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  c.group.add(pts);
  c.updaters.push((dt, t) => { pts.position.y = Math.sin(t * 0.21) * 0.25; pts.position.x = Math.sin(t * 0.13) * 0.4; });
}

const patchTex = () => canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.filter = 'blur(5px)'; g.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) g.fillRect(10 + i * 28, 14, 23, h - 28);
  g.filter = 'none'; g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(0, h / 2 - 5, w, 10);
});

/* ---------- 部品 ---------- */
function carton(c, x, y, z, w, h, d, ry = 0) {
  const g = new RoundedBoxGeometry(w, h, d, 1, 0.015);
  c.B.add(g, c.M.card, x, y + h / 2, z, 0, ry, 0, { noAO: y > 0.1 });
  g.dispose();
}
function rack(c, x, z, len, axis = 'z', H = 4.6, levels = 3) {
  const { B, M, r } = c, dp = 1.1, bays = Math.max(1, Math.round(len / 2.7)), bl = len / bays;
  const at = (a, b) => axis === 'z' ? [x + b, z + a] : [x + a, z + b];
  const sz = (a, b) => axis === 'z' ? [b, a] : [a, b];
  for (let i = 0; i <= bays; i++) {
    const a = -len / 2 + i * bl;
    for (const b of [-dp / 2, dp / 2]) { const [px, pz] = at(a, b); B.box(M.blue, px, H / 2, pz, 0.09, H, 0.09); B.box(M.dark, px, 0.03, pz, 0.16, 0.06, 0.16); }
    const [bx, bz] = at(a, 0), [w, d] = sz(0.05, dp);
    for (let y = 0.5; y < H - 0.3; y += 0.95) B.box(M.blue, bx, y, bz, w, 0.05, d);
  }
  for (let i = 0; i < bays; i++) {
    const a = -len / 2 + (i + 0.5) * bl;
    for (let l = 0; l <= levels; l++) {
      const y = 0.14 + l * (H - 0.6) / levels;
      if (l) for (const b of [-dp / 2, dp / 2]) { const [px, pz] = at(a, b), [w, d] = sz(bl, 0.07); B.box(M.orange, px, y, pz, w, 0.11, d); }
      const [px, pz] = at(a, 0), [w, d] = sz(bl - 0.14, dp - 0.06);
      B.box(M.metal, px, y + 0.05, pz, w, 0.03, d);
      let off = -bl / 2 + 0.15;
      while (off < bl / 2 - 0.45) {
        const cw = 0.45 + r() * 0.45, ch = 0.3 + r() * Math.min(0.55, (H - 0.6) / levels - 0.45);
        if (off + cw > bl / 2 - 0.08) break;
        if (r() < 0.82) {
          const [cx, cz] = at(a + off + cw / 2, (r() - 0.5) * 0.14), [ww, dd] = sz(cw, 0.8 + r() * 0.15);
          carton(c, cx, y + 0.065, cz, ww, ch, dd);
          if (l === levels && r() < 0.4) carton(c, cx, y + 0.065 + ch, cz, ww * 0.75, ch * 0.7, dd * 0.8);
        }
        off += cw + 0.06;
      }
    }
  }
  const [w, d] = sz(len + 0.1, dp + 0.1);
  c.block(x, z, w, d, 0.9);
}
function cartonStack(c, x, z, cols = 2, tall = 3) {
  const r = c.r;
  c.B.box(c.M.wood, x, 0.07, z, cols * 0.72 + 0.1, 0.14, 0.95);
  for (let i = 0; i < cols; i++) {
    let y = 0.14; const n = 1 + Math.floor(r() * tall);
    for (let k = 0; k < n; k++) { const h = 0.38 + r() * 0.18; carton(c, x - (cols - 1) * 0.36 + i * 0.72, y, z + (r() - 0.5) * 0.08, 0.68, h, 0.8, (r() - 0.5) * 0.08); y += h; }
  }
  c.block(x, z, cols * 0.72 + 0.14, 0.99);
}
function pillar(c, x, z, H, w = 0.72) {
  const { B, M } = c;
  B.box(M.concrete, x, H / 2, z, w, H, w, { r: 0.03 });
  B.box(M.hazard, x, 0.86, z, w + 0.05, 1.22, w + 0.05);
  B.box(M.concrete, x, 0.14, z, w + 0.14, 0.28, w + 0.14, { r: 0.03 });
  c.block(x, z, w + 0.14, w + 0.14);
}
function cone(c, x, z) {
  const { B, M } = c;
  B.box(M.plastic, x, 0.035, z, 0.56, 0.07, 0.56, { r: 0.02 });
  const rad = y => 0.2 - (y - 0.07) / 0.75 * 0.16;
  const seg = (y0, y1, m) => B.cyl(m, x, (y0 + y1) / 2, z, rad(y1), rad(y0), y1 - y0, 24);
  seg(0.07, 0.3, M.plastic); seg(0.3, 0.44, M.white); seg(0.44, 0.56, M.plastic); seg(0.56, 0.66, M.white); seg(0.66, 0.82, M.plastic);
  c.block(x, z, 0.5, 0.5, 0.8);
}
function forklift(c, x, z, ry = 0) {
  const { B, M } = c, at = c.local(x, z, ry);
  const box = (m, lx, y, lz, w, h, d, o = {}) => { const [px, pz] = at(lx, lz); const rot = Math.abs(Math.sin(ry)) > 0.5; B.box(m, px, y, pz, rot ? d : w, h, rot ? w : d, o); };
  box(M.yellow, 0, 0.72, 0.15, 1.15, 0.6, 1.6, { r: 0.1 });
  box(M.yellow, 0, 1.0, 0.8, 1.15, 0.75, 0.45, { r: 0.14 });
  box(M.dark, 0, 1.17, 0.25, 0.55, 0.18, 0.55, { r: 0.05 });
  box(M.dark, 0, 1.45, 0.45, 0.55, 0.45, 0.1, { r: 0.04 });
  for (const sx of [-0.5, 0.5]) { box(M.dark, sx, 1.65, -0.45, 0.07, 1.3, 0.07); box(M.dark, sx, 1.65, 0.62, 0.07, 1.3, 0.07); box(M.dark, sx, 2.32, 0.08, 0.07, 0.06, 1.15); }
  for (let i = -2; i <= 2; i++) box(M.dark, i * 0.22, 2.32, 0.08, 0.05, 0.05, 1.15);
  for (const sx of [-0.34, 0.34]) { box(M.dark, sx, 1.35, -0.78, 0.1, 2.5, 0.12); box(M.metal, sx, 0.12, -1.45, 0.13, 0.06, 1.1); box(M.metal, sx, 0.45, -0.9, 0.11, 0.65, 0.06); }
  box(M.dark, 0, 0.55, -0.86, 0.9, 0.16, 0.06); box(M.dark, 0, 2.55, -0.78, 0.8, 0.1, 0.12);
  for (const [lx, lz, rr] of [[-0.56, -0.4, 0.33], [0.56, -0.4, 0.33], [-0.54, 0.7, 0.26], [0.54, 0.7, 0.26]]) {
    const [px, pz] = at(lx, lz), rot = Math.abs(Math.sin(ry)) > 0.5;
    B.cyl(M.rubber, px, rr, pz, rr, rr, 0.22, 20, rot ? { rx: Math.PI / 2 } : { rz: Math.PI / 2 });
    B.cyl(M.yellow, px, rr, pz, rr * 0.45, rr * 0.45, 0.24, 12, rot ? { rx: Math.PI / 2 } : { rz: Math.PI / 2 });
  }
  box(M.lamp, -0.38, 1.0, 1.04, 0.14, 0.1, 0.03, { noAO: true }); box(M.lamp, 0.38, 1.0, 1.04, 0.14, 0.1, 0.03, { noAO: true });
  const rot = Math.abs(Math.sin(ry)) > 0.5, [cx, cz] = at(0, -0.3);
  c.block(cx, cz, rot ? 2.95 : 1.45, rot ? 1.45 : 2.95);
}
function shutter(c, x, zWall, w = 4.2, h = 3.8) {
  const { B, M } = c;
  for (let y = 0.1; y < h; y += 0.16) B.box(M.lampOff, x, y, zWall + 0.09, w, 0.145, 0.05, { r: 0.022, noAO: true });
  for (const s of [-1, 1]) B.box(M.steel, x + s * (w / 2 + 0.12), h / 2, zWall + 0.14, 0.2, h + 0.1, 0.22);
  B.box(M.steel, x, h + 0.2, zWall + 0.16, w + 0.6, 0.4, 0.3, { noAO: true });
  B.box(M.hazard, x - w / 2 - 0.45, 0.6, zWall + 0.2, 0.24, 1.2, 0.3); B.box(M.hazard, x + w / 2 + 0.45, 0.6, zWall + 0.2, 0.24, 1.2, 0.3);
}
function railing(c, x0, z0, x1, z1, y = 0, mat) {
  const { B } = c, m = mat || c.M.yellow;
  const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), len = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(Math.abs(len) / 1.6));
  for (let i = 0; i <= n; i++) { const t = i / n; B.cyl(m, x0 + (x1 - x0) * t, y + 0.55, z0 + (z1 - z0) * t, 0.035, 0.035, 1.1, 10, { noAO: y > 0 }); }
  for (const h of [0.55, 1.08]) B.box(m, (x0 + x1) / 2, y + h, (z0 + z1) / 2, alongX ? Math.abs(len) + 0.07 : 0.06, 0.06, alongX ? 0.06 : Math.abs(len) + 0.07, { noAO: true, r: 0.025 });
  if (y === 0) c.block((x0 + x1) / 2, (z0 + z1) / 2, alongX ? Math.abs(len) + 0.1 : 0.12, alongX ? 0.12 : Math.abs(len) + 0.1, 0.5);
}
function mezzanine(c, x0, x1, z0, z1, h) {
  const { B, M } = c, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  B.box(M.steel, cx, h - 0.09, cz, x1 - x0, 0.18, z1 - z0, { noAO: true });
  B.box(M.blue, cx, h - 0.2, z1, x1 - x0, 0.3, 0.14, { noAO: true });
  B.box(M.blue, x0, h - 0.2, cz, 0.14, 0.3, z1 - z0, { noAO: true });
  const n = Math.max(2, Math.round((x1 - x0) / 4));
  for (let i = 0; i <= n; i++) {
    const x = x0 + 0.1 + (x1 - x0 - 0.2) * i / n;
    B.box(M.blue, x, h / 2, z1 - 0.1, 0.18, h, 0.18); c.block(x, z1 - 0.1, 0.22, 0.22, 0.7);
  }
  railing(c, x0, z1, x1, z1, h); railing(c, x0, z0, x0, z1, h);
  for (let x = x0 + 0.8; x < x1 - 0.8; x += 0.9 + c.r() * 0.8) if (c.r() < 0.7) carton(c, x, h, z0 + 0.9 + c.r(), 0.6, 0.4 + c.r() * 0.4, 0.6);
  for (let x = x0 + 2; x < x1 - 1; x += 4) B.box(M.lamp, x, h - 0.2, cz, 0.9, 0.03, 0.22, { cast: false, noAO: true });
}

// BB回収ボックス（白い箱に青いふた。右側の青い面にリサイクルマーク）
function bbBox(c, x, z, ry = 0) {
  const { B, M } = c, at = c.local(x, z, ry), rot = Math.abs(Math.sin(ry)) > 0.5;
  const box = (m, lx, y, lz, w, h, d, o = {}) => { const [px, pz] = at(lx, lz); B.box(m, px, y, pz, rot ? d : w, h, rot ? w : d, o); };
  box(M.paintBlue, 0, 0.09, 0, 1.78, 0.18, 1.1, { r: 0.07 });
  box(M.white, -0.26, 0.55, 0, 1.2, 0.76, 1.06, { r: 0.07 });
  box(M.paintBlue, 0.62, 0.55, 0, 0.6, 0.77, 1.1, { r: 0.07 });
  box(M.paintBlue, 0, 0.99, 0, 1.96, 0.15, 1.24, { r: 0.07 });
  box(M.paintBlue, 0, 1.09, -0.05, 1.6, 0.09, 0.95, { r: 0.04 });
  box(M.paintBlue, 0, 1.17, -0.34, 0.8, 0.08, 0.14, { r: 0.04 });
  const label = new THREE.MeshStandardMaterial({ map: signTex(512, 384, '#f1f3f6', [
    { text: 'BB', size: 165, y: 110, color: '#20408f' }, { text: 'BOX', size: 165, y: 278, color: '#20408f' }]), roughness: 0.35 });
  const [lx, lz] = at(-0.27, 0.533);
  c.mesh(new THREE.PlaneGeometry(0.8, 0.6), label, lx, 0.56, lz, ry);
  const rc = new THREE.MeshStandardMaterial({ map: recycleTex(), transparent: true, roughness: 0.4 });
  const [rx, rz] = at(0.62, 0.553);
  c.mesh(new THREE.PlaneGeometry(0.44, 0.44), rc, rx, 0.56, rz, ry);
  c.block(x, z, rot ? 1.24 : 1.96, rot ? 1.96 : 1.24);
  c.boxes.push({ x, z });
}

function shop(c, x, z, ry = 0) {
  const { B, M } = c, at = c.local(x, z, ry), rot = Math.abs(Math.sin(ry)) > 0.5;
  const box = (m, lx, y, lz, w, h, d, o = {}) => { const [px, pz] = at(lx, lz); B.box(m, px, y, pz, rot ? d : w, h, rot ? w : d, o); };
  box(M.wood, 0, 0.5, 0.45, 3.2, 1.0, 0.6, { r: 0.03 });
  box(M.white, 0, 1.03, 0.45, 3.35, 0.07, 0.75, { r: 0.02 });
  box(M.paintBlue, 0, 0.5, 0.76, 3.05, 0.7, 0.04);
  box(M.dark, 0, 1.25, -0.75, 3.2, 2.5, 0.1);
  for (const y of [0.7, 1.35, 2.0]) box(M.metal, 0, y, -0.55, 3.0, 0.04, 0.4);
  for (const sx of [-1.65, 1.65]) { box(M.steel, sx, 1.4, 0.78, 0.09, 2.8, 0.09); box(M.steel, sx, 1.4, -0.75, 0.09, 2.8, 0.09); }
  for (let i = 0; i < 9; i++) box(i % 2 ? M.white : M.red, -1.52 + i * 0.38, 2.72, 0.35, 0.385, 0.07, 1.25, rot ? { rz: 0 } : { rx: 0.18 });
  const r = c.r;
  for (const y of [0.72, 1.37, 2.02]) for (let k = -1.3; k < 1.35; k += 0.42) {
    const [px, pz] = at(k + (r() - 0.5) * 0.1, -0.55), t = Math.floor(r() * 4);
    if (t === 0) { B.cyl(M.blue, px, y + 0.17, pz, 0.11, 0.12, 0.3, 14); B.cyl(M.dark, px, y + 0.35, pz, 0.09, 0.11, 0.07, 14); }
    else if (t === 1) B.box(M.yellow, px, y + 0.13, pz, 0.24, 0.22, 0.24, { r: 0.05 });
    else if (t === 2) { B.cyl(M.green, px, y + 0.12, pz, 0.07, 0.07, 0.2, 12); B.cyl(M.white, px, y + 0.26, pz, 0.03, 0.05, 0.08, 8); }
    else B.box(M.red, px, y + 0.09, pz, 0.3, 0.16, 0.2, { r: 0.02 });
  }
  const sign = new THREE.MeshBasicMaterial({ map: signTex(1024, 224, '#23314f', [{ text: 'CLEANING SHOP', size: 92, y: 84 }, { text: '清掃用品ショップ  [ E ]', size: 46, y: 172, color: '#ffd34a' }]) });
  const [sx, sz] = at(0, 0.84);
  c.mesh(new THREE.PlaneGeometry(3.2, 0.7), sign, sx, 3.12, sz, ry);
  const [bx, bz] = at(0, -0.15);
  c.block(bx, bz, rot ? 2.0 : 3.45, rot ? 3.45 : 2.0);
  const [fx, fz] = at(0, 1.3);
  c.shop = { x: fx, z: fz };
}

function drum(c, x, z, m) { c.B.cyl(m, x, 0.45, z, 0.3, 0.3, 0.9, 20); for (const y of [0.05, 0.32, 0.6, 0.87]) c.B.cyl(c.M.metal, x, y, z, 0.315, 0.315, 0.04, 20); c.block(x, z, 0.62, 0.62); }

function press(c, x, z, col) {
  const { B, M } = c;
  B.box(col, x, 0.5, z, 2.4, 1.0, 1.8, { r: 0.08 });
  B.box(M.metal, x, 1.06, z, 1.9, 0.12, 1.3, { r: 0.03 });
  for (const sx of [-1.0, 1.0]) B.cyl(M.metal, x + sx, 2.0, z, 0.11, 0.11, 2.0, 16);
  B.box(col, x, 3.15, z, 2.4, 0.6, 1.4, { r: 0.1, noAO: true });
  B.box(M.hazard, x, 0.93, z + 0.91, 2.3, 0.14, 0.03); B.box(M.neon, x + 0.8, 0.7, z + 0.92, 0.12, 0.08, 0.02, { noAO: true });
  const ramGeo = new THREE.BoxGeometry(1.5, 0.45, 1.0);
  const ram = c.mesh(ramGeo, new THREE.MeshStandardMaterial({ color: 0x8d98a8, roughness: 0.3, metalness: 0.8 }), x, 2.2, z);
  ram.castShadow = false;
  const ph = c.r() * 6;
  c.updaters.push((dt, t) => { ram.position.y = 2.25 - Math.pow(Math.max(0, Math.sin(t * 1.7 + ph)), 6) * 0.75; });
  c.block(x, z, 2.45, 1.85);
}
function conveyor(c, x, z, len) {
  const { B, M } = c;
  B.box(M.rubber, x, 0.82, z, 1.0, 0.08, len);
  for (const s of [-0.56, 0.56]) B.box(M.yellow, x + s, 0.86, z, 0.1, 0.2, len, { r: 0.02 });
  for (let k = -len / 2 + 0.3; k < len / 2; k += 1.6) for (const s of [-0.5, 0.5]) B.box(M.steel, x + s, 0.4, z + k, 0.09, 0.8, 0.09);
  B.box(M.dark, x, 0.3, z, 0.9, 0.3, len - 0.6);
  const n = Math.floor(len / 1.4), inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.38, 0.55), c.M.card.clone(), n);
  inst.material.vertexColors = false; c.group.add(inst);
  const m4 = new THREE.Matrix4();
  c.updaters.push((dt, t) => {
    for (let i = 0; i < n; i++) { const k = ((i * len / n + t * 0.5) % len) - len / 2; m4.makeTranslation(x, 1.05, z + k); inst.setMatrixAt(i, m4); }
    inst.instanceMatrix.needsUpdate = true; inst.computeBoundingSphere();
  });
  c.block(x, z, 1.25, len + 0.1);
}
function tank(c, x, z, rad, h, m) {
  const { B, M } = c;
  B.cyl(m, x, h / 2 + 0.3, z, rad, rad, h, 36);
  const dome = new THREE.SphereGeometry(rad, 36, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(1, 0.35, 1); B.add(dome, m, x, h + 0.3, z, 0, 0, 0, { noAO: true }); dome.dispose();
  for (let y = 1; y < h; y += 1.4) B.cyl(M.metal, x, y, z, rad + 0.03, rad + 0.03, 0.07, 36, { noAO: true });
  B.cyl(M.dark, x, 0.16, z, rad * 0.92, rad * 0.95, 0.32, 36);
  B.cyl(M.metal, x, h + 1.2, z, 0.09, 0.09, 1.6, 10, { noAO: true });
  c.block(x, z, rad * 1.9, rad * 1.9);
}
function pipes(c, z0, z1, x, y, m, rad = 0.14) {
  c.B.cyl(m, x, y, (z0 + z1) / 2, rad, rad, z1 - z0, 14, { rx: Math.PI / 2, noAO: true });
  for (let z = z0 + 1; z < z1; z += 3) c.B.cyl(c.M.metal, x, y, z, rad * 1.3, rad * 1.3, 0.12, 14, { rx: Math.PI / 2, noAO: true });
}
function robotArm(c, x, z) {
  const { B, M } = c;
  B.cyl(M.dark, x, 0.3, z, 0.8, 0.95, 0.6, 28);
  const root = new THREE.Group(); root.position.set(x, 0.6, z); c.group.add(root);
  const om = new THREE.MeshStandardMaterial({ color: 0xf08a1e, roughness: 0.3, metalness: 0.3 }), dm = new THREE.MeshStandardMaterial({ color: 0x30353f, roughness: 0.4, metalness: 0.6 });
  const part = (p, geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); p.add(m); return m; };
  const a = new THREE.Group(); root.add(a);
  part(a, new RoundedBoxGeometry(0.55, 2.6, 0.55, 2, 0.12), om, 0, 1.3, 0);
  part(a, new THREE.CylinderGeometry(0.4, 0.4, 0.75, 24).rotateZ(Math.PI / 2), dm, 0, 0.2, 0);
  const b = new THREE.Group(); b.position.y = 2.6; a.add(b);
  part(b, new THREE.CylinderGeometry(0.34, 0.34, 0.72, 24).rotateZ(Math.PI / 2), dm, 0, 0, 0);
  part(b, new RoundedBoxGeometry(0.38, 0.38, 2.2, 2, 0.1), om, 0, 0, 1.05);
  part(b, new THREE.CylinderGeometry(0.2, 0.26, 0.5, 20), dm, 0, -0.2, 2.15);
  const ph = c.r() * 6;
  c.updaters.push((dt, t) => { root.rotation.y = Math.sin(t * 0.35 + ph) * 1.6; a.rotation.x = 0.25 + Math.sin(t * 0.6 + ph) * 0.22; b.rotation.x = -0.1 + Math.sin(t * 0.8 + ph * 2) * 0.35; });
  c.block(x, z, 1.95, 1.95);
}
function floorLines(c, rects) {
  const m = std(0xf5c31d, 0.45, 0, { transparent: true, opacity: 0.85 });
  for (const [x, z, w, d] of rects) c.B.plane(m, x, 0.004, z, w, d, { rx: -Math.PI / 2 });
}
function wallSign(c, text, sub, x, y, z, ry = 0, w = 4) {
  const m = new THREE.MeshBasicMaterial({ map: signTex(1024, 256, '#2a3550', [{ text, size: 92, y: 96 }, { text: sub, size: 52, y: 192, color: '#8fe36a' }]) });
  c.mesh(new THREE.PlaneGeometry(w, w / 4), m, x, y, z, ry);
}

/* ---------- ステージ ---------- */
const THEMES = [
  { seed: 11, wall: 0xdfe3e9, column: 0xaaa9a6, lower: 0xaab2bd, steel: 0x65738b, roof: 0x8f99a8, sky: ['#7fb6ee', '#e9f4ff'], floor: '#a09c96', rough: 0.33, fog: [0xe6ecf8, 0.0068], hemi: [0xeceffd, 0xaca0a0, 1.75], sun: [0xfff0d6, 2.1], sunDir: [-0.28, 0.72, -0.62], exposure: 1.12, shaft: 0.13 },
  { seed: 22, wall: 0xd3dbe0, column: 0x9fa5a8, lower: 0x4f7f8f, steel: 0x4f6272, roof: 0x77848f, sky: ['#6aa6e6', '#dcecfb'], floor: '#8fa39b', rough: 0.26, fog: [0xd2e0ea, 0.0082], hemi: [0xdcebff, 0x80867f, 1.2], sun: [0xfff6e6, 2.2], sunDir: [0.3, 0.75, -0.58], exposure: 1.0, shaft: 0.06 },
  { seed: 33, wall: 0xbdb3a6, column: 0x8b847a, lower: 0x6d5848, steel: 0x584c46, roof: 0x5d5450, sky: ['#e0915a', '#ffe0b0'], floor: '#8a847c', rough: 0.4, fog: [0xc9ae94, 0.013], hemi: [0xffe6c8, 0x5f5046, 1.05], sun: [0xffc27a, 3.0], sunDir: [-0.4, 0.62, -0.66], exposure: 1.02, shaft: 0.1, neon: 0xff8a3d, skyK: 1.3 },
  { seed: 44, wall: 0xeef2f7, column: 0xc3cbd6, lower: 0x35507a, steel: 0x8292ab, roof: 0x7f8ea8, sky: ['#4f7fe0', '#cfe6ff'], floor: '#cfd4da', rough: 0.2, fog: [0xd4e2f6, 0.006], hemi: [0xe6f0ff, 0x7d869a, 1.25], sun: [0xffffff, 2.3], sunDir: [0.22, 0.7, -0.68], exposure: 0.98, shaft: 0.05, neon: 0x39c8ff }
];

function s1(c) {
  const b = { x0: -13, x1: 13, z0: -19, z1: 13, H: 8.6 };
  const win = shell(c, 26, b.z0, b.z1, b.H);
  shutter(c, -2.2, b.z0, 4.6, 3.9);
  mezzanine(c, 4.6, 13, b.z0, -10.5, 3.3);
  rack(c, 8.8, -17.6, 7.6, 'x', 2.9, 2); rack(c, 8.8, -13.8, 7.6, 'x', 2.9, 2);
  rack(c, -6.4, -5.2, 10.8, 'z', 5.2, 4); rack(c, -10.2, -6.5, 10.8, 'z', 5.2, 4);
  pillar(c, -3.15, 4.7, b.H, 0.74); pillar(c, -5.6, -12.6, b.H, 0.6); pillar(c, 4.4, -10.2, b.H, 0.55);
  cone(c, -4.35, 5.6); cone(c, 1.8, -15.5);
  forklift(c, 7.2, -6.8, Math.PI / 2);
  railing(c, -9.2, 2.6, -9.2, 7.2);
  cartonStack(c, -11.6, -15.5, 2, 3); cartonStack(c, -9.3, -17.6, 3, 3); cartonStack(c, 2.6, -17.8, 3, 2);
  cartonStack(c, 11.7, -3, 2, 3); cartonStack(c, -11.8, 1.4, 2, 2);
  drum(c, 12.2, 9.2, c.M.blue); drum(c, 11.5, 9.6, c.M.red); drum(c, 12.3, 8.45, c.M.blue);
  bbBox(c, 3.35, 4.7, -0.0);
  shop(c, 10.9, 3.2, -Math.PI / 2);
  wallSign(c, 'STAGE 1', 'SMALL WAREHOUSE', 4.2, 4.2, b.z0 + 0.06, 0, 3.6);
  floorLines(c, [[-8.3, -5.2, 0.09, 12], [-4.9, -5.2, 0.09, 12], [6.8, -2, 9, 0.09]]);
  return { bounds: b, win, spawn: { x: 0, z: 9.2, yaw: 0 }, shafts: 5 };
}

function s2(c) {
  const b = { x0: -22, x1: 22, z0: -40, z1: 16, H: 12 };
  const win = shell(c, 44, b.z0, b.z1, b.H, { lampX: 8.5, lampZ: 9 });
  for (const x of [-17.5, -12, -6.5, 6.5, 12, 17.5]) { rack(c, x, -2, 10.8, 'z', 7.2, 5); rack(c, x, -18, 13.5, 'z', 7.2, 5); }
  rack(c, -12, -34, 10.8, 'x', 6, 4); rack(c, 12, -34, 10.8, 'x', 6, 4);
  for (const [x, z] of [[-3.2, 6], [3.4, -10], [-3.4, -24], [-14.8, -27], [14.8, -27]]) pillar(c, x, z, b.H, 0.7);
  shutter(c, -6, b.z0, 5.5, 5); shutter(c, 6, b.z0, 5.5, 5);
  forklift(c, -9.3, 8.6, -Math.PI / 2); forklift(c, 2.2, -29, 0); forklift(c, 19.6, 4.5, 0);
  for (const [x, z, n] of [[-19, 10, 3], [-19, 12.4, 3], [18, 12, 4], [1.2, -37, 4], [-2, -37.6, 3], [19, -36, 3], [-19.5, -35, 3], [9, 9.5, 2]]) cartonStack(c, x, z, n, 3);
  drum(c, -20.8, -10, c.M.blue); drum(c, -20.8, -10.8, c.M.blue); drum(c, 20.8, -12, c.M.red);
  cone(c, -2.4, 3.2); cone(c, 2.6, -16); cone(c, -9, -28);
  mezzanine(c, -22, -15, -40, -37.2, 4.2);
  bbBox(c, 3.2, 7.6, 0); bbBox(c, -9.2, -10.2, Math.PI / 2); bbBox(c, 9.3, -26.5, -Math.PI / 2);
  shop(c, -6.8, 13.6, Math.PI);
  wallSign(c, 'MAIN WAREHOUSE', 'STAGE 2', 0, 7, b.z0 + 0.06, 0, 5.5);
  floorLines(c, [[-2.3, -12, 0.12, 48], [2.3, -12, 0.12, 48], [0, -10.6, 40, 0.12], [0, -27, 40, 0.12]]);
  return { bounds: b, win, spawn: { x: 0, z: 12.4, yaw: 0 }, shafts: 6 };
}

function s3(c) {
  const b = { x0: -20, x1: 20, z0: -34, z1: 16, H: 10.5 };
  const win = shell(c, 40, b.z0, b.z1, b.H, { lampX: 9, lampZ: 10 });
  const teal = std(0x3f7f78, 0.42, 0.35), ochre = std(0xc98a2b, 0.4, 0.35), rust = std(0x9a5236, 0.55, 0.4);
  for (const [x, z, m] of [[-9, -4, teal], [-9, -12, teal], [-9, -20, ochre], [9, -16, ochre], [9, -24, teal], [2.8, -27, rust]]) press(c, x, z, m);
  conveyor(c, -4.4, -12, 17); conveyor(c, 14.2, -4, 14);
  tank(c, -17, -28, 2.2, 6.2, c.M.lampOff); tank(c, -17, -21.5, 1.8, 5.2, ochre); tank(c, 16.8, -28, 2.4, 6.8, rust); tank(c, -17.4, -6, 1.6, 4.4, teal);
  for (const [x, z] of [[-3.4, 5.5], [5.2, -7], [-3.6, -22], [6, 3], [-13.5, -13], [13, -18]]) pillar(c, x, z, b.H, 0.64);
  pipes(c, b.z0 + 1, b.z1 - 1, -19.2, 4.2, ochre, 0.2); pipes(c, b.z0 + 1, b.z1 - 1, -19.3, 4.8, teal, 0.13); pipes(c, b.z0 + 1, b.z1 - 1, 19.2, 5.4, rust, 0.24);
  for (const z of [-8, -20]) c.B.cyl(c.M.lampOff, 0, 7.8, z, 0.3, 0.3, 39, 16, { rz: Math.PI / 2, noAO: true });
  railing(c, -11.2, -1.8, -6.8, -1.8); railing(c, 6.8, -13.6, 11.2, -13.6); railing(c, 12.4, 4, 12.4, 10);
  for (const [x, z] of [[18.5, 10], [18.5, 11], [17.5, 10.5], [-18.6, 8], [-18.6, 8.8], [-6.5, -31], [-5.6, -31.4]]) drum(c, x, z, x > 0 ? rust : c.M.blue);
  cartonStack(c, -16, 12.5, 3, 3); cartonStack(c, 8, -32, 4, 2); cartonStack(c, -12, -32.4, 3, 3);
  forklift(c, 9.8, 7.5, Math.PI / 2); cone(c, -5.6, 1.5); cone(c, 3.6, -15);
  bbBox(c, 3.2, 7.6, 0); bbBox(c, -13.8, -17, Math.PI / 2); bbBox(c, 5, -20, -Math.PI / 2);
  shop(c, -8.5, 13.6, Math.PI);
  wallSign(c, 'FACTORY', 'STAGE 3', 0, 5.2, b.z0 + 0.06, 0, 5);
  floorLines(c, [[-2.4, -9, 0.14, 44], [2.0, -9, 0.14, 44], [11.5, -4, 0.12, 18]]);
  // 蒸気
  const puff = canvasTex(128, 128, g => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  for (const [x, y, z] of [[-9, 3.6, -12], [9, 3.6, -16], [-17, 7.4, -21.5], [2.8, 3.6, -27]]) {
    const sp = [];
    for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0.3 })); c.group.add(s); sp.push(s); }
    c.updaters.push((dt, t) => sp.forEach((s, i) => { const k = (t * 0.22 + i / 7) % 1; s.position.set(x + Math.sin(k * 5 + i) * 0.25, y + k * 2.6, z); s.scale.setScalar(0.4 + k * 1.5); s.material.opacity = 0.32 * (1 - k) * Math.min(1, k * 6); }));
  }
  return { bounds: b, win, spawn: { x: 0, z: 12.4, yaw: 0 }, shafts: 6 };
}

function s4(c) {
  const b = { x0: -32, x1: 32, z0: -66, z1: 18, H: 18 };
  const win = shell(c, 64, b.z0, b.z1, b.H, { lampX: 10.5, lampZ: 12 });
  const silver = std(0xd7dee8, 0.22, 0.75), navy = std(0x2c4a80, 0.3, 0.5);
  for (const z of [-12, -28, -44]) { tank(c, -24, z, 3.4, 11, silver); tank(c, 24, z, 3.4, 11, silver); }
  for (const x of [-15, -9, 9, 15]) { rack(c, x, -20, 16.2, 'z', 10, 7); rack(c, x, -46, 16.2, 'z', 10, 7); }
  for (const [x, z] of [[-4.5, -12], [4.5, -33], [-4.5, -54], [19, 2]]) robotArm(c, x, z);
  for (const [x, z] of [[-6, 4], [6, -10], [-6, -30], [6, -50], [-20, 4], [0, -22], [0, -44]]) {
    pillar(c, x, z, b.H, 0.9);
    c.B.box(c.M.neon, x, 6, z, 0.94, 0.1, 0.94, { cast: false, noAO: true });
  }
  for (const s of [-1, 1]) {
    c.B.box(c.M.steel, s * 29, 8, -24, 4, 0.2, 76, { noAO: true });
    railing(c, s * 27, -62, s * 27, 14, 8.1);
    for (let z = -60; z <= 12; z += 9) { c.B.box(navy, s * 27.2, 4, z, 0.3, 8, 0.3); c.block(s * 27.2, z, 0.34, 0.34, 0.7); }
    c.B.box(c.M.neon, s * 31.9, 3.6, -24, 0.06, 0.12, 80, { cast: false, noAO: true });
    pipes(c, -64, 16, s * 31, 11, navy, 0.45);
  }
  c.B.box(c.M.neon, 0, 8.6, b.z0 + 0.08, 62, 0.14, 0.05, { cast: false, noAO: true });
  shutter(c, -14, b.z0, 8, 7); shutter(c, 14, b.z0, 8, 7);
  forklift(c, -19, 9, -Math.PI / 2); forklift(c, 20, -58, 0);
  for (const [x, z, n] of [[-28, 14, 4], [28, 13, 4], [0, -63, 5], [-5, -63.5, 4], [5, -63.5, 4], [-28, -60, 3], [28, -60, 3]]) cartonStack(c, x, z, n, 4);
  bbBox(c, 3.4, 9, 0); bbBox(c, -3.4, 9, 0); bbBox(c, -20, -20, Math.PI / 2); bbBox(c, 20, -20, -Math.PI / 2); bbBox(c, 3.6, -40, 0); bbBox(c, -19, -54, Math.PI / 2);
  shop(c, -9, 15.6, Math.PI);
  wallSign(c, 'MEGA FACILITY', 'FINAL STAGE', 0, 11.6, b.z0 + 0.06, 0, 11);
  floorLines(c, [[-3, -24, 0.16, 76], [3, -24, 0.16, 76], [0, -4, 56, 0.16], [0, -34, 56, 0.16]]);
  return { bounds: b, win, spawn: { x: 0, z: 14.4, yaw: 0 }, shafts: 7 };
}

// 床の接地の陰り（障害物と壁ぎわ）を1枚の画像に焼く
function bakeAO(bounds, obstacles) {
  const W = bounds.x1 - bounds.x0, D = bounds.z1 - bounds.z0, ppm = Math.min(24, 1600 / Math.max(W, D));
  return canvasTex(Math.ceil(W * ppm), Math.ceil(D * ppm), (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    const soft = (x, y, rw, rh, blur, alpha) => {
      g.save(); g.shadowColor = `rgba(30,28,36,${alpha})`; g.shadowBlur = blur; g.shadowOffsetX = 10000; g.fillStyle = '#000';
      g.fillRect(x - 10000, y, rw, rh); g.restore();
    };
    for (const o of obstacles) {
      const x = (o.x0 - bounds.x0) * ppm, y = (o.z0 - bounds.z0) * ppm, rw = (o.x1 - o.x0) * ppm, rh = (o.z1 - o.z0) * ppm;
      soft(x - 0.12 * ppm, y - 0.12 * ppm, rw + 0.24 * ppm, rh + 0.24 * ppm, 0.7 * ppm, 0.34 * o.ao);
      soft(x, y, rw, rh, 0.18 * ppm, 0.42 * o.ao);
    }
    for (const [x, y, rw, rh] of [[-50, -50, w + 100, 50], [-50, h, w + 100, 50], [-50, 0, 50, h], [w, 0, 50, h]]) soft(x, y, rw, rh, 1.6 * ppm, 0.45);
  }, { srgb: false });
}

export function buildStage(id) {
  const theme = THEMES[id];
  const c = new Ctx(theme);
  const info = [s1, s2, s3, s4][id](c);
  const b = info.bounds;
  c.B.build(c.group);
  const sunDir = new THREE.Vector3(...theme.sunDir).normalize();
  shafts(c, b.x1 - b.x0, b.z0, info.win, sunDir, info.shafts, theme.shaft);

  const W = b.x1 - b.x0, D = b.z1 - b.z0;
  const map = concreteTex(theme.floor, theme.seed + 5);
  map.repeat.set(W / 4.2, D / 4.2);
  const nmap = plaster.normal.clone(); nmap.needsUpdate = true; nmap.repeat.set(W / 2.2, D / 2.2);
  const floorMat = new THREE.MeshStandardMaterial({ map, normalMap: nmap, normalScale: new THREE.Vector2(0.22, 0.22), roughness: theme.rough, metalness: 0.02, envMapIntensity: 0.55 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2);
  floor.receiveShadow = true;
  c.group.add(floor);

  return {
    id, theme, group: c.group, bounds: b, obstacles: c.obstacles, boxes: c.boxes, shop: c.shop, spawn: info.spawn,
    updaters: c.updaters, floor, floorMat, aoTex: bakeAO(b, c.obstacles), sunDir,
    dispose() { this.aoTex.dispose(); nmap.dispose(); disposeTree(this.group); }
  };
}
