/* ================= ウーパールーパーの形（すべてコードで作る） ================= */
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };
function sdEll(x, y, z, rx, ry, rz) {
  const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k0 * (k0 - 1) / (k1 || 1e-6);
}
function sdCap(x, y, z, ax, ay, az, bx, by, bz, ra, rb) {
  const pax = x - ax, pay = y - ay, paz = z - az, bax = bx - ax, bay = by - ay, baz = bz - az;
  const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - lerp(ra, rb, h);
}
function sdGrad(f, x, y, z, out) {
  const e = .002;
  return out.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
}
/* サーフェスネット：距離の式から、なめらかな一枚の面を作る（SEAL LIFE の部品を流用） */
function surfaceNet(f, min, max, cell) {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const val = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[at(i, j, k)] = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [];
  const corners = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  const edges = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  const g = V3(), v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = val[at(i + corners[c][0], j + corners[c][1], k + corners[c][2])]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += lerp(corners[a][0], corners[b][0], t); sy += lerp(corners[a][1], corners[b][1], t); sz += lerp(corners[a][2], corners[b][2], t); n++;
    }
    let px = min[0] + (i + sx / n) * cell, py = min[1] + (j + sy / n) * cell, pz = min[2] + (k + sz / n) * cell;
    for (let it = 0; it < 2; it++) { const d = f(px, py, pz); sdGrad(f, px, py, pz, g); px -= g.x * d; py -= g.y * d; pz -= g.z * d; }
    sdGrad(f, px, py, pz, g);
    vid[at(i, j, k)] = pos.length / 3; pos.push(px, py, pz); nor.push(g.x, g.y, g.z);
  }
  const quad = (a, b, c, d, flip) => { if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s0 = val[at(i, j, k)] < 0;
    if (s0 !== (val[at(i + 1, j, k)] < 0)) quad(vid[at(i, j - 1, k - 1)], vid[at(i, j, k - 1)], vid[at(i, j, k)], vid[at(i, j - 1, k)], !s0);
    if (s0 !== (val[at(i, j + 1, k)] < 0)) quad(vid[at(i - 1, j, k - 1)], vid[at(i - 1, j, k)], vid[at(i, j, k)], vid[at(i, j, k - 1)], !s0);
    if (s0 !== (val[at(i, j, k + 1)] < 0)) quad(vid[at(i - 1, j - 1, k)], vid[at(i, j - 1, k)], vid[at(i, j, k)], vid[at(i - 1, j, k)], !s0);
  }
  return { pos, nor, idx };
}
function makeGeo(pos, nor, idx, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  for (const [k, [a, s]] of Object.entries(extra)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  if (idx) g.setIndex(idx);
  if (!nor) g.computeVertexNormals();
  return g;
}

/* 体：頭と胴がつながった、丸いおもち。前は +Z、体の中心が原点（幅 約2、高さ 約1.48） */
function bodySDF(x, y, z) {
  let d = sdEll(x, y - .02, z - .2, 1.0, .75, .86);
  d = smin(d, sdEll(x, y + .05, z + .34, .92, .69, .78), .3);
  d = smin(d, sdEll(Math.abs(x) - .4, y + .2, z - .3, .6, .52, .66), .24);   // ほっぺとおなか
  d = smin(d, sdEll(x, y + .2, z - .3, .82, .545, .665), .2);
  d = smin(d, sdEll(x, y + .14, z + .9, .42, .40, .50), .34);              // 尾の付け根
  return d;
}
function buildBodyGeo() {
  const m = surfaceNet(bodySDF, [-1.2, -.9, -1.82], [1.2, .9, 1.22], LITE ? .05 : .036);
  const occ = [];
  for (let i = 0; i < m.pos.length; i += 3) {
    const x = m.pos[i], y = m.pos[i + 1], z = m.pos[i + 2], a = m.nor[i], b = m.nor[i + 1], c = m.nor[i + 2];
    let o = 0; for (const [d, w] of [[.1, .5], [.25, .5]]) o += w * clamp((d - bodySDF(x + a * d, y + b * d, z + c * d)) / d, 0, 1);
    occ.push(o);
  }
  return makeGeo(m.pos, m.nor, m.idx, { occ: [occ, 1] });
}
/* 正面の (x, y) にある体の表面 */
function frontPoint(x, y) {
  let z = 1.7;
  for (let i = 0; i < 90; i++) { const d = bodySDF(x, y, z); if (d < .0008) break; z -= Math.max(d * .7, .002); }
  return V3(x, y, z);
}
function sidePoint(dir, y, z) {
  let x = 1.6 * dir;
  for (let i = 0; i < 90; i++) { const d = bodySDF(x, y, z); if (d < .001) break; x -= dir * Math.max(d * .7, .002); }
  return V3(x, y, z);
}

/* 曲線にそった管。半径は radius(t) */
function tube(pts, radius, seg, sides, out, attr) {
  const curve = new THREE.CatmullRomCurve3(pts), fr = curve.computeFrenetFrames(seg, false), base = out.pos.length / 3;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPointAt(t), r = radius(t);
    for (let j = 0; j < sides; j++) {
      const a = j / sides * Math.PI * 2, n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
      out.pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); out.nor.push(n.x, n.y, n.z); attr?.(t);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) {
    const a = base + i * sides + j, b = base + i * sides + (j + 1) % sides, c = a + sides, d = b + sides;
    out.idx.push(a, b, c, b, d, c);
  }
  return curve;
}

/* 外鰓：片側3本の枝に、細いふさをびっしり生やす */
const GILL_ROOT = [[.30, .34, .54, 1.0, .53], [.17, .32, 1.0, .38, .57], [.04, .34, .92, -.24, .48]];  // [根元の高さ, 奥行き, 向きx, 向きy, 長さ]
function buildGillGeo(side, seed) {
  const R = seeded(seed), out = { pos: [], nor: [], idx: [] }, gt = [], ft = [], root = [];
  GILL_ROOT.forEach(([ry, rz, dx, dy, len], k) => {
    const r0 = sidePoint(side, ry, rz); r0.x -= side * .17;
    const dir = V3(side * dx, dy, -.16).normalize();
    const p1 = r0.clone().addScaledVector(dir, len * .5).add(V3(0, -.05, .03));
    const p2 = r0.clone().addScaledVector(dir, len).add(V3(side * -.04, .16 - k * .02, -.12));
    const push = (g, f) => { gt.push(g); ft.push(f); root.push(r0.x, r0.y, r0.z); };
    const curve = tube([r0, p1, p2], t => lerp(.108, .034, Math.pow(t, .8)), 14, 9, out, t => push(t, 0));
    const N = LITE ? 90 : 180;
    for (let i = 0; i < N; i++) {
      const t = .16 + .84 * Math.pow((i + R()) / N, .85), p = curve.getPointAt(Math.min(1, t)), tan = curve.getTangentAt(Math.min(1, t));
      const u = V3(0, 0, 1).cross(tan).normalize(), w = tan.clone().cross(u).normalize();   // u: 画面に平行な横向き
      const ang = (i % 2 ? 0 : Math.PI) + R(-.6, .6);
      const d = u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(w, Math.sin(ang)).addScaledVector(tan, R(.2, .5)).normalize();
      const L = (.09 + .105 * Math.sin(Math.PI * (.1 + .76 * t))) * R(.8, 1.15), wid = LITE ? R(.008, .011) : R(.006, .0092);
      const a = p.clone().addScaledVector(d, lerp(.055, .014, t)), m = a.clone().addScaledVector(d, L * .55), e = a.clone().addScaledVector(d, L).addScaledVector(tan, L * .22);
      const s1 = d.clone().cross(tan).normalize(), s2 = d.clone().cross(s1).normalize();
      const base = out.pos.length / 3;
      const ring = (c, r, f) => { for (let j = 0; j < 3; j++) { const q = j / 3 * Math.PI * 2, n = s1.clone().multiplyScalar(Math.cos(q)).addScaledVector(s2, Math.sin(q)); out.pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); out.nor.push(n.x, n.y, n.z); push(t, f); } };
      ring(a, wid, .15); ring(m, wid * .72, .6);
      out.pos.push(e.x, e.y, e.z); out.nor.push(d.x, d.y, d.z); push(t, 1);
      for (let j = 0; j < 3; j++) { const jj = (j + 1) % 3; out.idx.push(base + j, base + jj, base + 3 + j, base + jj, base + 3 + jj, base + 3 + j, base + 3 + j, base + 3 + jj, base + 6); }
    }
  });
  return makeGeo(out.pos, out.nor, out.idx, { gt: [gt, 1], ft: [ft, 1], aroot: [root, 3] });
}

/* ちいさな手足（指は3本）。原点が付け根、+X 方向へ外に、すこし下と前へ */
function buildPawGeo(side) {
  const f = (x, y, z) => {
    let d = sdCap(x, y, z, 0, 0, 0, side * .22, -.12, .1, .14, .1);
    d = smin(d, sdEll(x - side * .25, y + .145, z - .125, .115, .095, .12), .07);
    for (const [ox, oy, oz] of [[.355, -.15, .12], [.33, -.19, .22], [.26, -.2, .27]]) d = smin(d, sdCap(x, y, z, side * .26, -.15, .13, side * ox, oy, oz, .05, .036), .04);
    return d;
  };
  const m = surfaceNet(f, [-.55, -.34, -.18], [.55, .18, .36], .024);
  return makeGeo(m.pos, m.nor, m.idx, { occ: [new Array(m.pos.length / 3).fill(0), 1] });
}

/* 尾びれ：付け根は厚く、先へいくほど薄く透ける */
function buildTailGeo() {
  const NU = 26, NV = 28, pos = [], tu = [], edge = [], idx = [];
  for (let i = 0; i <= NU; i++) {
    const u = i / NU, z = lerp(-.98, -2.12, u);
    const hh = .33 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.6)), .6) + .08 * Math.sin(Math.PI * Math.min(1, u * 1.15));
    const th = .25 * Math.pow(1 - u, 1.7) + .012, cy = -.12 + .2 * u * u;
    for (let j = 0; j <= NV; j++) {
      const a = j / NV * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(Math.sign(c) * Math.pow(Math.abs(c), 1.5) * th * (1 - .7 * Math.abs(s)), cy + s * hh, z); tu.push(u); edge.push(Math.abs(s));
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + 1, c = a + NV + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  return makeGeo(pos, null, idx, { tu: [tu, 1], edge: [edge, 1] });
}

/* 顔：小さな黒い目、にっこりした口、ねむるときの目 */
const FACE = { ex: .385, ey: .35, my: .305 };
function faceParts() {
  const eyes = [-1, 1].map(s => {
    const p = frontPoint(s * FACE.ex, FACE.ey), n = sdGrad(bodySDF, p.x, p.y, p.z, V3());
    const g = new THREE.SphereGeometry(.058, 20, 14); g.scale(1, 1.08, .55);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), n)); g.translate(p.x - n.x * .012, p.y - n.y * .012, p.z - n.z * .012);
    return { g, c: p.clone(), n };
  });
  const line = (cx, cy, w, drop, r) => {
    const pts = []; for (let i = 0; i <= 8; i++) { const k = i / 4 - 1, p = frontPoint(cx + k * w, cy - drop * (1 - k * k)); p.addScaledVector(sdGrad(bodySDF, p.x, p.y, p.z, V3()), .004); pts.push(p); }
    const out = { pos: [], nor: [], idx: [] }; tube(pts, t => r * (.45 + .55 * Math.sin(Math.PI * clamp(t, .06, .94))), 20, 6, out);
    return makeGeo(out.pos, out.nor, out.idx);
  };
  const mouth = line(0, FACE.my, .115, .042, .0135);
  const lids = [-1, 1].map(s => line(s * FACE.ex, FACE.ey + .012, .085, .04, .0125));
  const mp = frontPoint(0, FACE.my - .075), mn = sdGrad(bodySDF, mp.x, mp.y, mp.z, V3());
  const gape = new THREE.SphereGeometry(1, 16, 12); gape.scale(.055, .045, .02);
  return { eyes, mouth, lids, gape, gapePos: mp.addScaledVector(mn, -.006), gapeN: mn };
}
