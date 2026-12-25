/* ========== CHRISTMAS CITY ========== */
const CITY_R = 340;
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0 });
const MAT_FLAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0, flatShading: true });
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true }); GLOW.color.setScalar(1.55);
const GLOW_HI = new THREE.MeshBasicMaterial({ vertexColors: true }); GLOW_HI.color.setScalar(2.6);

/* 自動飛行の巡回ルート（閉じたループ） */
const PATH = (() => {
  const pts = [];
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * TAU, r = 214 + 30 * Math.sin(a * 3 + .6) + 12 * Math.sin(a * 5);
    pts.push(new THREE.Vector3(Math.sin(a) * r, 0, -Math.cos(a) * r));
  }
  const c = new THREE.CatmullRomCurve3(pts, true, 'centripetal'); c.arcLengthDivisions = 1200;
  return { curve: c, len: c.getLength() };
})();
function pathAt(s, out, tan) { const u = ((s / PATH.len) % 1 + 1) % 1; PATH.curve.getPointAt(u, out); if (tan) PATH.curve.getTangentAt(u, tan); return out; }

const roads = []; // {pts:[Vector3], w}
function segDist(px, pz, a, b) { const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(px - a.x - dx * t, pz - a.z - dz * t); }
function roadDist(x, z) { let m = 1e9; for (const r of roads) for (let i = 0; i < r.pts.length - 1; i++) { const d = segDist(x, z, r.pts[i], r.pts[i + 1]) - r.w / 2; if (d < m) m = d; } return m; }

/* 占有判定 */
const occ = new Map(), OC = 24;
function occAdd(x, z, r) { const k = Math.floor(x / OC) + ',' + Math.floor(z / OC); (occ.get(k) || occ.set(k, []).get(k)).push({ x, z, r }); }
function occFree(x, z, r) {
  const i = Math.floor(x / OC), j = Math.floor(z / OC), n = Math.ceil((r + 30) / OC);
  for (let a = i - n; a <= i + n; a++) for (let b = j - n; b <= j + n; b++) { const l = occ.get(a + ',' + b); if (l) for (const o of l) if (Math.hypot(o.x - x, o.z - z) < o.r + r) return false; }
  return true;
}

/* 描画用チャンク */
const chunks = new Map(), CH = 96;
function chunk(x, z) { const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); let c = chunks.get(k); if (!c) chunks.set(k, c = { m: new Acc(), g: new Acc() }); return c; }

/* 当たり判定用 */
const HG = new Map(), HC = 20;
function hgAdd(o, r) { for (let i = Math.floor((o.x - r) / HC); i <= Math.floor((o.x + r) / HC); i++) for (let j = Math.floor((o.z - r) / HC); j <= Math.floor((o.z + r) / HC); j++) { const k = i + ',' + j; (HG.get(k) || HG.set(k, []).get(k)).push(o); } }
function hgAt(x, z) { return HG.get(Math.floor(x / HC) + ',' + Math.floor(z / HC)); }

const houses = [], chimneys = [], solids = []; // solids: {x,z,r,h} 円柱
function addSolid(x, z, r, h) { const o = { x, z, r, h, cyl: true }; solids.push(o); hgAdd(o, r); }

const WALLS = [0xc4574b, 0xd9a05b, 0x5f86a8, 0x6d9a78, 0xe6d3ae, 0x9a6fa0, 0xb9645c, 0x4f7f8c, 0xcf7f4e, 0xd8c7b8];
const ROOFS = [0x7a2f3b, 0x2f4b6e, 0x3f5d4a, 0x6b4634, 0x4a3f66, 0x8c3a2e];
const WIN = [0xffc766, 0xffb54a, 0xffd990, 0xffa94f];
const BULB = [0xff3b4e, 0x42e07a, 0x3fb6ff, 0xffd23f, 0xff7ad9];
const SNOW = 0xe9f0ff;

/* ローカル座標→ワールド */
function L2W(h, lx, lz) { const c = Math.cos(h.yaw), s = Math.sin(h.yaw); return [h.x + lx * c + lz * s, h.z - lx * s + lz * c]; }
function W2L(h, x, z) { const c = Math.cos(h.yaw), s = Math.sin(h.yaw), dx = x - h.x, dz = z - h.z; return [dx * c - dz * s, dx * s + dz * c]; }
function roofY(h, lx, lz) { const t = h.alongX ? Math.abs(lz) / (h.hd + .5) : Math.abs(lx) / (h.hw + .5); return h.wallH + h.roofH * clamp(1 - t, 0, 1); }

function roofGeo(w, d, rh, color, thick) {
  // 切妻屋根（棟はX方向）。thick ぶんの厚みを持つ2枚の板
  const a = new Acc(), slope = Math.hypot(d / 2, rh), ang = Math.atan2(rh, d / 2);
  for (const s of [-1, 1]) a.box(color, 0, rh / 2 + thick / 2, s * d / 4, w, thick, slope + .08, 0, s * ang, 0);
  return a.geo();
}
function triGeo(d, rh, x, color) { // 妻壁
  const g = new THREE.BufferGeometry();
  const s = x < 0 ? -1 : 1;
  const v = s > 0 ? [x, 0, d / 2, x, 0, -d / 2, x, rh, 0] : [x, 0, -d / 2, x, 0, d / 2, x, rh, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  const out = part(g, color); g.dispose(); return out;
}

function windowAt(ch, mat, h, lx, y, lz, face, w, hh, lit) {
  // face: 0=+z 1=+x 2=-z 3=-x
  const n = [[0, 1], [1, 0], [0, -1], [-1, 0]][face], ry = h.yaw + face * Math.PI / 2;
  const put = (acc, col, off, bw, bh, bd, dx = 0, dy = 0) => {
    const tx = face % 2 ? 0 : dx, tz = face % 2 ? dx : 0;
    const [x, z] = L2W(h, lx + n[0] * off + tx, lz + n[1] * off + tz);
    acc.box(col, x, y + dy, z, bw, bh, bd, ry);
  };
  put(ch.m, 0xf4ead8, .02, w + .3, hh + .3, .12);
  put(lit ? ch.g : ch.m, lit ? pick(WIN) : 0x26365c, .1, w, hh, .04);
  put(ch.m, 0x5a3a2c, .13, .08, hh, .03); put(ch.m, 0x5a3a2c, .13, w, .08, .03);
  put(ch.m, SNOW, .14, w + .4, .14, .28, 0, -hh / 2 - .14);
}

function makeChimney(ch, h, lx, lz, target) {
  const base = roofY(h, lx, lz) - .9, top = h.wallH + h.roofH + 1.15;
  const [x, z] = L2W(h, lx, lz), O = 1.2, I = .92, H = top - base, col = 0x9a4636;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, ox = i % 2 ? (i === 1 ? 1 : -1) * (I + O) / 2 : 0, oz = i % 2 ? 0 : (i === 0 ? 1 : -1) * (I + O) / 2;
    const [wx, wz] = L2W(h, lx + ox, lz + oz);
    ch.m.box(col, wx, base + H / 2, wz, i % 2 ? O - I : O * 2, H, i % 2 ? I * 2 : O - I, h.yaw);
    ch.m.box(0x7d352a, wx, top - .42, wz, i % 2 ? O - I + .14 : O * 2 + .14, .2, i % 2 ? I * 2 : O - I + .14, h.yaw);
    ch.m.box(SNOW, wx, top + .07, wz, i % 2 ? O - I + .16 : O * 2 + .16, .16, i % 2 ? I * 2 : O - I + .16, h.yaw);
  }
  ch.m.box(0x120b10, x, top - .9, z, I * 2, .1, I * 2, h.yaw);
  const c = { x, z, top: top + .1, half: I, outer: O, yaw: h.yaw, house: h, done: false, target, passed: false, used: 0 };
  h.ch = c; chimneys.push(c);
}

function makeHouse(x, z, yaw, o = {}) {
  const hw = o.hw || rnd(3.2, 4.4), hd = o.hd || rnd(2.8, 3.7), floors = o.floors || (R() < .65 ? 2 : 1);
  const wallH = floors * 2.7 + .5, alongX = o.alongX !== undefined ? o.alongX : R() < .6;
  const roofH = rnd(2.0, 3.1);
  const h = { x, z, yaw, hw, hd, wallH, roofH, alongX, ch: null };
  const ch = chunk(x, z), col = o.wall || pick(WALLS), roof = pick(ROOFS);
  ch.m.box(col, x, wallH / 2, z, hw * 2, wallH, hd * 2, yaw);
  ch.m.box(0x6a5a5a, x, .25, z, hw * 2 + .25, .5, hd * 2 + .25, yaw);
  // 屋根：色の板＋雪の板
  const rw = alongX ? hw * 2 + 1 : hd * 2 + 1, rd = alongX ? hd * 2 + 1 : hw * 2 + 1, rot = alongX ? yaw : yaw + Math.PI / 2;
  const put = g => { g.applyMatrix4(_m4.makeRotationY(rot).setPosition(x, wallH, z)); ch.m.add(g); };
  put(roofGeo(rw, rd, roofH, roof, .22));
  const snow = roofGeo(rw - .3, rd * .93, roofH * .93, SNOW, .2); snow.translate(0, .34, 0); put(snow);
  const cap = new Acc().box(SNOW, 0, roofH + .34, 0, rw - .25, .34, .6).geo(); put(cap);
  put(triGeo(rd - 1, roofH, (rw - 1) / 2, col)); put(triGeo(rd - 1, roofH, -(rw - 1) / 2, col));
  // 窓・扉
  for (let f = 0; f < floors; f++) {
    const y = 1.65 + f * 2.7;
    for (const face of [0, 1, 2, 3]) {
      const half = face % 2 ? hd : hw, depth = face % 2 ? hw : hd;
      for (const s of [-.52, .52]) {
        if (f === 0 && face === 0 && s < 0) continue;
        const along = s * half, lit = R() < (o.lit || .78);
        const lx = face === 0 ? along : face === 1 ? depth : face === 2 ? along : -depth;
        const lz = face === 0 ? depth : face === 1 ? along : face === 2 ? -depth : along;
        windowAt(ch, null, h, lx, y, lz, face, 1.15, 1.25, lit);
      }
    }
  }
  { const [dx, dz] = L2W(h, -.52 * hw, hd + .06); ch.m.box(0x5d3526, dx, 1.3, dz, 1.3, 2.3, .16, yaw);
    const [wx, wz] = L2W(h, -.52 * hw, hd + .2); ch.m.put(BASE.ico, 0x2f7d46, wx, 1.75, wz, .46, .46, .16); ch.m.put(BASE.ico, 0xd9263c, wx, 1.4, wz, .17, .17, .17); }
  // 一部の家は軒先イルミネーション
  if (R() < .38) eaveLights(ch.g, h);
  const sx = alongX ? (R() < .5 ? -1 : 1) * hw * .5 : (R() < .5 ? -1 : 1) * hw * .42;
  const sz = alongX ? (R() < .5 ? -1 : 1) * hd * .4 : (R() < .5 ? -1 : 1) * hd * .45;
  makeChimney(ch, h, sx, sz, !!o.target);
  houses.push(h); hgAdd(h, Math.hypot(hw, hd) + 1.5); occAdd(x, z, Math.max(hw, hd) + 1.1);
  return h;
}
function eaveLights(acc, h, big = false) {
  const col = pick(BULB), multi = R() < .6;
  for (const sz of [-1, 1]) {
    const n = Math.floor(h.hw * 2 / .7);
    for (let i = 0; i <= n; i++) {
      const [x, z] = L2W(h, -h.hw + i * (h.hw * 2 / n), sz * (h.hd + (h.alongX ? .55 : .2)));
      { const c = multi ? BULB[i % BULB.length] : col, y = h.wallH - .08 - Math.abs(Math.sin(i * 1.3)) * .12, r = big ? .24 : .12; acc.put(BASE.ico, c, x, y, z, r, r, r); }
    }
  }
}

/* ---------- 商店 ---------- */
const SIGNS = ['おもちゃのノエル', 'パン 雪うさぎ', 'ケーキ 星屋', 'トナカイ書房', '雑貨 ひいらぎ', 'カフェ 暖炉', 'てぶくろ堂', '花屋ポインセチア'];
const signMeshes = [];
let signN = 0;
function makeShop(x, z, yaw, target) {
  const h = makeHouse(x, z, yaw, { hw: 4.6, hd: 3.3, floors: 2, alongX: true, lit: .95, target });
  const ch = chunk(x, z), c1 = pick([0xd9263c, 0x1f8a5b, 0x2c5fb0, 0xc77a1e]);
  for (let i = 0; i < 10; i++) { const [ax, az] = L2W(h, -4.1 + i * .91, h.hd + .75); ch.m.box(i % 2 ? 0xfff4e4 : c1, ax, 2.75, az, .9, .14, 1.5, yaw, .34); }
  const [gx, gz] = L2W(h, .9, h.hd + .14); ch.g.box(0xffd58a, gx, 1.4, gz, 4.6, 2.1, .08, yaw);
  for (let i = 0; i < 7; i++) { const [px, pz] = L2W(h, -1.1 + i * .66, h.hd + .24); ch.m.box(BULB[i % 5], px, .75 + (i % 2) * .1, pz, .42, .55, .2, yaw); }
  const [cv, g] = mkCanvas(512, 96); g.fillStyle = '#4a1f18'; g.fillRect(0, 0, 512, 96); g.strokeStyle = '#ffcf5a'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 84); g.fillStyle = '#ffe9b0'; g.font = '900 52px "Hiragino Maru Gothic ProN",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SIGNS[signN++ % SIGNS.length], 256, 52);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshBasicMaterial({ map: canvasTex(cv) }));
  const [sx, sz] = L2W(h, 0, h.hd + .24); m.position.set(sx, 3.85, sz); m.rotation.y = yaw; scene.add(m); signMeshes.push(m);
}

/* ---------- ランドマーク ---------- */
const clockHands = [];
function buildTreeGiant(x, z) {
  const a = new Acc(), lights = [];
  a.cyl(0x6b4430, x, 3, z, 2.2, 6, 12);
  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, r = 15 * (1 - t * .84), y = 6 + i * 5.1;
    a.put(new THREE.ConeGeometry(1, 1, 14), i % 2 ? 0x1f6b45 : 0x24784d, x, y + 4, z, r, 9, r, i * .7);
    a.put(new THREE.TorusGeometry(1, .06, 4, 28), SNOW, x, y - .3, z, r * .93, r * .93, r * .5, 0, Math.PI / 2);
  }
  const m = a.mesh(MAT_FLAT); scene.add(m);
  for (let i = 0; i < 300; i++) { const t = i / 300, ang = t * TAU * 11, r = 15.3 * (1 - t * .9) + .2, y = 5.5 + t * 38; lights.push([x + Math.sin(ang) * r * .93, y, z + Math.cos(ang) * r * .93, BULB[i % 5]]); }
  const g = new Acc(); for (const l of lights) g.sph(l[3], l[0], l[1], l[2], .34);
  for (let i = 0; i < 26; i++) { const t = rnd(.05, .85), ang = rnd(TAU), r = 14 * (1 - t * .88); g.sph(pick([0xffd23f, 0xff3b4e, 0xfff2c0]), x + Math.sin(ang) * r, 7 + t * 34, z + Math.cos(ang) * r, .75); }
  scene.add(g.mesh(GLOW, false, false));
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.5 : 3.6, an = i / 10 * TAU; star[i ? 'lineTo' : 'moveTo'](Math.sin(an) * r, Math.cos(an) * r); }
  const sm = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: .6, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.4, .7) })); sm.position.set(x, 46, z); scene.add(sm); clockHands.push({ spin: sm });
  // 広場のプレゼント
  const p = new Acc(); for (let i = 0; i < 34; i++) { const an = rnd(TAU), r = rnd(15.5, 24), s = rnd(1, 2.4), px = x + Math.sin(an) * r, pz = z + Math.cos(an) * r, ry = rnd(3); const c = pick(BULB); p.box(c, px, s / 2, pz, s, s, s, ry); p.box(0xffffff, px, s / 2, pz, s * .2, s + .04, s + .04, ry); }
  scene.add(p.mesh(MAT));
  addSolid(x, z, 10, 26); addSolid(x, z, 5, 46);
}
function buildChurch(x, z, yaw) {
  const a = new Acc(), g = new Acc(), h = { x, z, yaw };
  const B = (acc, c, lx, y, lz, w, hh, d, rx = 0, rz = 0) => { const [px, pz] = L2W(h, lx, lz); acc.box(c, px, y, pz, w, hh, d, yaw, rx, rz); };
  B(a, 0xd9cfc0, 0, 6, -4, 14, 12, 26);
  const roof = roofGeo(28, 16, 7, 0x34486b, .5); roof.applyMatrix4(_m4.makeRotationY(yaw + Math.PI / 2).setPosition(...(() => { const [px, pz] = L2W(h, 0, -4); return [px, 12, pz]; })())); a.add(roof);
  const sn = roofGeo(27.6, 14.6, 6.5, SNOW, .3); sn.applyMatrix4(_m4.makeRotationY(yaw + Math.PI / 2).setPosition(...(() => { const [px, pz] = L2W(h, 0, -4); return [px, 12.8, pz]; })())); a.add(sn);
  { const [px, pz] = L2W(h, 0, -4); for (const e of [13, -13]) { const tg = triGeo(14.6, 6.6, e, 0xd9cfc0); tg.applyMatrix4(_m4.makeRotationY(yaw + Math.PI / 2).setPosition(px, 12, pz)); a.add(tg); } }
  for (const sx of [-4, 0, 4]) B(g, sx ? 0xffc766 : 0xc98bff, sx, 6, -17.05, 1.7, sx ? 4.2 : 6, .12);
  for (const s of [-1, 1]) for (const y of [11, 18]) B(g, 0xffd88a, s * 4.05, y, 11, .12, 2.6, 1.4);
  B(a, 0xe6dccd, 0, 13, 11, 8, 26, 8); B(a, SNOW, 0, 26.2, 11, 9, .6, 9);
  { const [px, pz] = L2W(h, 0, 11); a.put(new THREE.ConeGeometry(1, 1, 4), 0x34486b, px, 33, pz, 6, 13, 6, yaw + Math.PI / 4); g.box(0xffdf8a, px, 41.2, pz, .5, 3.4, .5, yaw); g.box(0xffdf8a, px, 41.8, pz, 2.2, .5, .5, yaw); }
  const cols = [0xff5a6e, 0xffc23c, 0x4fc3ff, 0x6ee08a, 0xc98bff];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { B(g, cols[i], s * 7.05, 5.5, -14 + i * 4.8, .15, 5, 1.7); B(a, 0xb8ad9c, s * 7.2, 5.5, -11.6 + i * 4.8, .9, 11, .8); }
  for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; const [px, pz] = L2W(h, Math.cos(an) * 1.6, 15.1); g.box(cols[i % 5], px, 18 + Math.sin(an) * 1.6, pz, 1.1, 1.1, .1, yaw, 0, an); }
  B(a, 0x5a3426, 0, 2.6, 15.1, 3.6, 5.2, .3); B(g, 0xffc766, 0, 6, 15.1, 3, .8, .2);
  scene.add(a.mesh(MAT_FLAT)); scene.add(g.mesh(GLOW, false, false));
  for (let i = -3; i <= 2; i++) { const [px, pz] = L2W(h, 0, i * 6); addSolid(px, pz, 8, 17); }
  { const [px, pz] = L2W(h, 0, 11); addSolid(px, pz, 5, 34); }
  occAdd(x, z, 24);
}
function buildClock(x, z) {
  const a = new Acc(), g = new Acc();
  a.box(0xb06a4a, x, 16, z, 9, 32, 9); a.box(0xe9dcc4, x, 32.6, z, 10.6, 1.4, 10.6); a.box(0xc57a55, x, 37.5, z, 9.4, 8.6, 9.4); a.box(SNOW, x, 42.2, z, 11, .8, 11);
  a.put(new THREE.ConeGeometry(1, 1, 4), 0x2f5a4c, x, 48.5, z, 7.6, 12, 7.6, Math.PI / 4);
  g.sph(0xffdf8a, x, 55.4, z, .9);
  for (let f = 0; f < 4; f++) { const an = f * Math.PI / 2; for (let k = 0; k < 4; k++) g.box(0xffc766, x + Math.sin(an) * 4.55, 7 + k * 6.5, z + Math.cos(an) * 4.55, 1.8, 2.6, .12, an); }
  scene.add(a.mesh(MAT_FLAT)); scene.add(g.mesh(GLOW, false, false));
  const [cv, c] = mkCanvas(256, 256); c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(128, 128, 122, 0, TAU); c.fill(); c.lineWidth = 10; c.strokeStyle = '#6b3a22'; c.stroke(); c.fillStyle = '#4a2414'; c.font = '900 26px serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const an = i / 12 * TAU; c.fillText(t, 128 + Math.sin(an) * 96, 128 - Math.cos(an) * 96); });
  const face = new THREE.MeshBasicMaterial({ map: canvasTex(cv) }), hand = new THREE.MeshBasicMaterial({ color: 0x3a1a10 });
  for (let f = 0; f < 4; f++) {
    const grp = new THREE.Group(); grp.position.set(x, 37.6, z); grp.rotation.y = f * Math.PI / 2;
    const d = new THREE.Mesh(new THREE.CircleGeometry(3.5, 28), face); d.position.z = 4.78; grp.add(d);
    for (const [len, w, key] of [[2.0, .3, 'h'], [2.9, .18, 'm']]) { const piv = new THREE.Group(); piv.position.z = 4.85 + (key === 'm' ? .03 : 0); const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, .05), hand); m.position.y = len / 2 - .2; piv.add(m); grp.add(piv); clockHands.push({ piv, key }); }
    scene.add(grp);
  }
  addSolid(x, z, 6, 44); occAdd(x, z, 13);
}
let giantSnowman;
function buildSnowman(x, z) {
  const grp = new THREE.Group(), a = new Acc();
  a.sph(SNOW, 0, 6, 0, 7, 6.4, 7, false); a.sph(SNOW, 0, 15, 0, 5, 4.8, 5, false); a.sph(SNOW, 0, 22.5, 0, 3.6, 3.4, 3.6, false);
  a.sph(0x1a1a22, -1.2, 23.4, 3.2, .45); a.sph(0x1a1a22, 1.2, 23.4, 3.2, .45);
  a.put(new THREE.ConeGeometry(1, 1, 10), 0xff8a2a, 0, 22.4, 4.9, .65, 3, .65, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) a.sph(0x1a1a22, -1.5 + i * .6, 21 - Math.sin(i / 5 * Math.PI) * .7, 3.25 - Math.abs(i - 2.5) * .12, .24);
  a.put(new THREE.TorusGeometry(1, .24, 8, 24), 0xd9263c, 0, 19.3, 0, 3.4, 3.4, 3.4, 0, Math.PI / 2);
  a.cyl(0x22232e, 0, 26, 0, 3.6, .5, 16); a.cyl(0x22232e, 0, 28.3, 0, 2.4, 4.4, 16); a.cyl(0xd9263c, 0, 26.8, 0, 2.5, .8, 16);
  grp.add(a.mesh(MAT));
  const arm = new THREE.Group(); arm.position.set(4.4, 17, 0);
  const b = new Acc(); b.add(tube([[0, 0, 0], [4, 2, 0], [6, 6, 0]], .42, 0x6b4430, 12, 6)); b.add(tube([[4, 2, 0], [6.5, 2.5, 0]], .25, 0x6b4430, 4, 5)); b.sph(0xd9263c, 6.2, 6.6, 0, 1.3, 1.5, 1.1);
  arm.add(b.mesh(MAT)); grp.add(arm);
  const arm2 = arm.clone(); arm2.position.x = -4.4; arm2.rotation.y = Math.PI; grp.add(arm2);
  grp.position.set(x, 0, z); scene.add(grp); giantSnowman = { grp, arm };
  addSolid(x, z, 6.4, 20); occAdd(x, z, 12);
}

/* ---------- 地面・道路・小物 ---------- */
function snowTex() {
  const [c, g] = mkCanvas(512, 512); g.fillStyle = '#c3d0f0'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { const x = R() * 512, y = R() * 512, r = 3 + R() * 26, l = R() < .5; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, l ? 'rgba(240,246,255,.3)' : 'rgba(130,148,200,.18)'); gr.addColorStop(1, 'rgba(200,215,245,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 2600; i++) { g.fillStyle = 'rgba(255,255,255,' + rnd(.2, .8) + ')'; g.fillRect(R() * 512, R() * 512, 1.4, 1.4); }
  return canvasTex(c, 52);
}
function roadTex() {
  const [c, g] = mkCanvas(128, 128); g.fillStyle = '#6b78a6'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) { g.fillStyle = R() < .5 ? 'rgba(220,230,255,.22)' : 'rgba(40,48,90,.2)'; g.beginPath(); g.arc(R() * 128, R() * 128, 1 + R() * 5, 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(48,56,100,.45)'; g.fillRect(34, 0, 10, 128); g.fillRect(84, 0, 10, 128);
  g.fillStyle = 'rgba(235,242,255,.85)'; g.fillRect(0, 0, 9, 128); g.fillRect(119, 0, 9, 128);
  return canvasTex(c);
}
function ribbon(pts, w, y, mat) {
  const pos = [], uv = [], idx = []; let v = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    if (i) v += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z) / w;
    pos.push(pts[i].x + tz * w / 2, y, pts[i].z - tx * w / 2, pts[i].x - tz * w / 2, y, pts[i].z + tx * w / 2);
    uv.push(0, v, 1, v);
    if (i) { const k = (i - 1) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
}
function instanced(geo, mat, list, cast = false) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D();
  list.forEach((t, i) => { d.position.set(t.x, t.y || 0, t.z); d.rotation.set(t.rx || 0, t.ry || 0, 0); d.scale.setScalar(t.s || 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (t.c !== undefined) m.setColorAt(i, _col.set(t.c)); });
  m.castShadow = cast; m.receiveShadow = false; m.computeBoundingSphere(); scene.add(m); return m;
}

function buildCity() {
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1100, 64), new THREE.MeshStandardMaterial({ map: snowTex(), roughness: .92 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // 道路
  const main = []; const v = new THREE.Vector3();
  for (let s = 0; s <= PATH.len + 1; s += 4) main.push(pathAt(s, new THREE.Vector3()).clone());
  roads.push({ pts: main, w: 10 });
  const inner = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU; inner.push(new THREE.Vector3(Math.sin(a) * 104, 0, -Math.cos(a) * 104)); }
  roads.push({ pts: inner, w: 8 });
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .26, pts = []; for (let r = 30; r <= 330; r += 15) pts.push(new THREE.Vector3(Math.sin(a) * r, 0, -Math.cos(a) * r)); roads.push({ pts, w: 7 }); }
  const rm = new THREE.MeshStandardMaterial({ map: roadTex(), roughness: .8, side: THREE.DoubleSide });
  roads.forEach((r, i) => ribbon(r.pts, r.w, .06 + i * .006, rm));

  // 広場
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(31, 48), new THREE.MeshStandardMaterial({ color: 0x8a90b8, roughness: .7 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = .12; plaza.receiveShadow = true; scene.add(plaza); occAdd(0, 0, 33);
  buildTreeGiant(0, 0);
  const at = (deg, r) => [Math.sin(deg * Math.PI / 180) * r, -Math.cos(deg * Math.PI / 180) * r];
  { const [x, z] = at(78, 152); buildChurch(x, z, Math.atan2(x, z)); }
  { const [x, z] = at(165, 150); buildClock(x, z); }
  { const [x, z] = at(312, 156); buildSnowman(x, z); giantSnowman.grp.rotation.y = Math.atan2(x, z); }

  // 巡回路の両側：お届け先（前列）と、その奥の家
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  let sideN = 0;
  for (let s = 20; s < PATH.len - 6; s += 11.5) {
    const u = s / PATH.len, shop = u > .56 && u < .72;
    for (const side of [-1, 1]) {
      pathAt(s + (side > 0 ? 5 : 0), p, t);
      const nx = -t.z * side, nz = t.x * side;
      const off = shop ? 11.5 : rnd(11.5, 15.5), x = p.x + nx * off, z = p.z + nz * off;
      const yaw = Math.atan2(-nx, -nz) + rnd(-.07, .07);
      if (roadDist(x, z) > 2.6 && occFree(x, z, 4.2)) {
        sideN++;
        const target = sideN % 5 === 2;
        if (shop) makeShop(x, z, yaw, target); else makeHouse(x, z, yaw, { target });
      }
      for (const off2 of [26, 39]) {
        const x2 = p.x + nx * (off2 + rnd(-2, 2)), z2 = p.z + nz * (off2 + rnd(-2, 2));
        if (roadDist(x2, z2) > 3 && occFree(x2, z2, 4.4)) makeHouse(x2, z2, yaw + rnd(-.3, .3), {});
      }
    }
  }
  // 街の残りを埋める
  for (let x = -CITY_R; x <= CITY_R; x += 13.5) for (let z = -CITY_R; z <= CITY_R; z += 13.5) {
    const px = x + rnd(-2.6, 2.6), pz = z + rnd(-2.6, 2.6);
    if (Math.hypot(px, pz) > CITY_R || roadDist(px, pz) < 4.6 || !occFree(px, pz, 4.4)) continue;
    if (R() < .09) continue;
    const near = Math.round(Math.atan2(px, pz) * 2) * .5;
    makeHouse(px, pz, near + rnd(-.25, .25), { lit: .66, floors: Math.hypot(px, pz) < 100 ? 2 : undefined });
  }
  for (const c of chunks.values()) { const m = c.m.mesh(MAT); if (m) scene.add(m); const g = c.g.mesh(GLOW, false, false); if (g) scene.add(g); }

  // 木（もみの木）
  const tg = new Acc(); tg.cyl(0x6b4430, 0, .7, 0, .35, 1.4);
  for (let i = 0; i < 3; i++) { const r = 2.1 - i * .5, y = 2.2 + i * 1.35; tg.put(BASE.cone8, 0x1f5f47, 0, y, 0, r, 2.4, r, i); tg.put(BASE.cone8, SNOW, 0, y + .62, 0, r * .55, 1.18, r * .55, i); }
  const treeGeo = tg.geo(), trees = [];
  for (let i = 0; i < 4200 && trees.length < 620; i++) { const a = rnd(TAU), r = Math.sqrt(R()) * CITY_R, x = Math.sin(a) * r, z = Math.cos(a) * r; if (roadDist(x, z) > 2 && occFree(x, z, 2)) { trees.push({ x, z, s: rnd(.8, 1.4), ry: rnd(TAU) }); occAdd(x, z, 1.8); } }
  for (let i = 0; i < 1500; i++) { const a = rnd(TAU), r = CITY_R + 8 + Math.pow(R(), 1.6) * 190; trees.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, s: rnd(1.2, 2.8), ry: rnd(TAU) }); }
  instanced(treeGeo, MAT_FLAT, trees);

  // 街灯・光だまり
  const lg = new Acc(); lg.cyl(0x2c3048, 0, 2.3, 0, .14, 4.6); lg.box(0x2c3048, 0, 4.7, 0, .75, .14, .75); lg.box(SNOW, 0, 4.82, 0, .8, .12, .8);
  const lampGeo = lg.geo(), lamps = [], bulbs = [], pools = [], halos = [];
  for (let s = 6; s < PATH.len; s += 21) for (const side of [-1, 1]) {
    pathAt(s, p, t); const x = p.x - t.z * side * 6, z = p.z + t.x * side * 6;
    lamps.push({ x, z }); bulbs.push({ x, y: 4.42, z }); pools.push({ x, y: .2, z, rx: -Math.PI / 2, s: rnd(.9, 1.15) }); halos.push(x, 4.42, z);
  }
  for (const r of roads.slice(1)) for (let i = 1; i < r.pts.length - 1; i += (r.w > 7.5 ? 4 : 2)) { const a = r.pts[i], b = r.pts[i + 1]; const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, x = a.x - (b.z - a.z) / l * (r.w / 2 + 1), z = a.z + (b.x - a.x) / l * (r.w / 2 + 1); lamps.push({ x, z }); bulbs.push({ x, y: 4.42, z }); pools.push({ x, y: .2, z, rx: -Math.PI / 2 }); halos.push(x, 4.42, z); }
  instanced(lampGeo, MAT, lamps);
  instanced(new THREE.BoxGeometry(.5, .42, .5), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.9, .85) }), bulbs);
  const gt = glowTex();
  instanced(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: gt, color: 0xff9d3c, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false }), pools);
  // 家の窓明かりが雪に落ちる
  instanced(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: gt, color: 0xff8a30, transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false }),
    houses.map(h => { const [x, z] = L2W(h, 0, h.hd + 1.4); return { x, y: .17, z, rx: -Math.PI / 2, s: h.hw * 3 }; }));
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(halos, 3)); const pt = new THREE.Points(g, new THREE.PointsMaterial({ map: gt, color: 0xffb45a, size: 3.4, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(pt); }

  // 通りにかかるイルミネーション
  const sl = new Acc();
  for (let s = 40; s < PATH.len; s += 46) {
    pathAt(s, p, t); const nx = -t.z, nz = t.x;
    for (let i = 0; i <= 18; i++) { const k = i / 18 * 2 - 1; sl.put(BASE.ico, BULB[i % 5], p.x + nx * k * 7.4, 7.6 - (1 - k * k) * 1.6, p.z + nz * k * 7.4, .23, .23, .23); }
  }
  scene.add(sl.mesh(GLOW_HI, false, false));
  buildSky(); buildMountains();
}

let skyMat;
function buildSky() {
  skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `uniform float t;varying vec3 d;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5453);}
      void main(){vec3 n=normalize(d);float y=clamp(n.y,0.,1.);
      vec3 c=mix(vec3(.082,.11,.245),vec3(.006,.011,.045),pow(y,.45));
      c+=vec3(.09,.035,.06)*pow(1.-y,8.);
      float a=atan(n.x,n.z);float w=sin(a*3.+t*.07)*.07+sin(a*7.-t*.11)*.03;
      float band=exp(-pow((n.y-.34-w)*11.,2.));float rays=.55+.45*sin(a*38.+sin(a*9.+t*.3)*3.);
      c+=vec3(.015,.16,.11)*band*rays*smoothstep(-.3,.6,sin(a*1.7+1.));
      vec3 g=floor(n*260.);float s=step(.9965,h(g))*(.5+.5*sin(t*2.+h(g+1.)*30.));c+=vec3(.9,.93,1.)*s*smoothstep(.03,.2,n.y);
      vec3 m=normalize(vec3(-.45,.42,.79));float md=distance(n,m);
      c+=vec3(.9,.9,.82)*smoothstep(.036,.032,md)*(1.-.12*h(floor(n*120.)));c+=vec3(.18,.22,.34)*exp(-md*14.);
      gl_FragColor=vec4(c,1.);}`
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 20), skyMat); s.frustumCulled = false; s.renderOrder = -1; scene.add(s);
  clockHands.push({ sky: s });
}
function buildMountains() {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  for (const [rad, hMin, hMax, n, tint] of [[600, 60, 130, 34, 0], [760, 100, 210, 26, 1]]) {
    const a = new Acc();
    for (let i = 0; i < n; i++) {
      const an = i / n * TAU + rnd(-.06, .06), H = rnd(hMin, hMax) * .76, W = H * rnd(1.1, 1.7);
      const g = new THREE.ConeGeometry(W, H, 9, 5); const pos = g.attributes.position;
      for (let k = 0; k < pos.count; k++) { const y = pos.getY(k); if (y < H / 2 - .1) { const q = Math.sin(pos.getX(k) * .071 + i) * Math.cos(pos.getZ(k) * .063); pos.setXYZ(k, pos.getX(k) * (1 + q * .22), y + q * H * .09, pos.getZ(k) * (1 + q * .22)); } }
      const gi = g.toNonIndexed(); gi.computeVertexNormals(); g.dispose();
      const pa = gi.attributes.position, na = gi.attributes.normal, col = new Float32Array(pa.count * 3);
      for (let k = 0; k < pa.count; k += 3) {
        const y = (pa.getY(k) + pa.getY(k + 1) + pa.getY(k + 2)) / 3 + H / 2;
        const snow = y > H * (.5 + .14 * Math.sin(pa.getX(k) * .09 + pa.getZ(k) * .11));
        const lit = clamp(na.getX(k) * -.55 + na.getY(k) * .5 + na.getZ(k) * .65, 0, 1);
        _col.setRGB(...(snow ? [.07 + lit * .15, .1 + lit * .17, .23 + lit * .2] : [.018 + lit * .02, .028 + lit * .028, .08 + lit * .045]));
        _col.lerp(new THREE.Color(.07, .1, .24), tint * .45 + clamp(1 - y / 70, 0, 1) * .55);
        for (let j = 0; j < 3; j++) col.set([_col.r, _col.g, _col.b], (k + j) * 3);
      }
      gi.setAttribute('color', new THREE.BufferAttribute(col, 3)); gi.deleteAttribute('uv');
      gi.translate(Math.sin(an) * rad, H / 2 - 8, Math.cos(an) * rad); a.add(gi);
    }
    const m = a.mesh(mat, false, false); m.frustumCulled = false; scene.add(m);
  }
}
