/* ================= クリオネの形：距離の式（SDF）を重ねて、なめらかな一体の網目にする ================= */
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };
const sdEll = (x, y, z, rx, ry, rz) => { const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz); };
/* 先へいくほど太さが変わる丸い棒 */
function sdCone(px, py, pz, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], qx = px - a[0], qy = py - a[1], qz = pz - a[2];
  const h = clamp((qx * bx + qy * by + qz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(qx - bx * h, qy - by * h, qz - bz * h) - lerp(ra, rb, h);
}
/* 頭（まるい）＋ 2本のつの ＋ しずく形の体（先は細くまるい）。原点は首の少し下、正面は +z */
function bodySDF(x, y, z) {
  let head = sdEll(x, y - .60, z - .02, .625, .515, .535);
  const horn = sdCone(Math.abs(x), y, z, [.25, .96, 0], [.335, 1.31, -.01], .135, .056);
  head = smin(head, horn, .09);
  let body = sdEll(x, y + .24, z, .605, .62, .485);
  body = smin(body, sdCone(x, y, z, [0, -.38, 0], [.02, -.94, 0], .52, .30), .16);
  body = smin(body, sdCone(x, y, z, [.02, -.94, 0], [.11, -1.40, 0], .30, .070), .10);
  return smin(head, body, .13);
}
function grad(f, x, y, z, e = .004) {
  return V3(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
}
/* 面の網目づくり（サーフェス・ネット）。頂点は面の上へ寄せ、法線は式の傾きから */
function surfaceNets(f, min, max, step) {
  const nx = Math.ceil((max[0] - min[0]) / step) + 1, ny = Math.ceil((max[1] - min[1]) / step) + 1, nz = Math.ceil((max[2] - min[2]) / step) + 1;
  const val = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = f(min[0] + i * step, min[1] + j * step, min[2] + k * step);
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let e = 0; e < 12; e++) {
      const ax = e >> 2, o = e & 3, c = [0, 0, 0]; c[(ax + 1) % 3] = o & 1; c[(ax + 2) % 3] = o >> 1;
      const d = c.slice(); d[ax] = 1;
      const a = val[id(i + c[0], j + c[1], k + c[2])], b = val[id(i + d[0], j + d[1], k + d[2])];
      if ((a < 0) === (b < 0)) continue;
      const t = a / (a - b); sx += c[0] + (d[0] - c[0]) * t; sy += c[1] + (d[1] - c[1]) * t; sz += c[2] + (d[2] - c[2]) * t; n++;
    }
    if (!n) continue;
    vid[id(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + sx / n) * step, min[1] + (j + sy / n) * step, min[2] + (k + sz / n) * step);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = val[id(i, j, k)] < 0;
    if (i < nx - 1 && s !== (val[id(i + 1, j, k)] < 0)) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !s);
    if (j < ny - 1 && s !== (val[id(i, j + 1, k)] < 0)) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !s);
    if (k < nz - 1 && s !== (val[id(i, j, k + 1)] < 0)) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !s);
  }
  const nrm = [];
  for (let v = 0; v < pos.length; v += 3) {
    let x = pos[v], y = pos[v + 1], z = pos[v + 2];
    const g = grad(f, x, y, z), d = f(x, y, z);
    x -= g.x * d; y -= g.y * d; z -= g.z * d;
    pos[v] = x; pos[v + 1] = y; pos[v + 2] = z;
    const g2 = grad(f, x, y, z, .012); nrm.push(g2.x, g2.y, g2.z);
  }
  return { pos, nrm, idx };
}
/* 羽：付け根が細く、先がまるい、うすい葉のような形（右の羽。左は鏡写し） */
const WING = { len: 1.37, root: [.30, .10, -.09] };          // 付け根は体の中にうめて、体からそのまま生えて見えるように
function wingShape() {
  const NS = 56, NT = 24, pos = [], nrm = [], ws = [], idx = [];
  const half = (s, t) => {                                     // 原画の形：付け根が広く、先が丸い楕円。下の縁に小さな丸いふくらみ
    let w = lerp(.215, .318, smooth(0, .60, s));
    const tip = clamp((s - .64) / .36, 0, 1); w *= Math.sqrt(Math.max(0, 1 - tip * tip));
    if (t < 0) w *= lerp(1.09 + .10 * Math.exp(-(((s - .43) / .12) ** 2)), .87 + .13 * smooth(.62, .92, s), smooth(.505, .585, s));
    return w;
  };
  const point = (s, t, side) => {
    const x = s * WING.len, y = .01 + .10 * s - .03 * s * s + t * half(s, t);
    const th = .066 * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - .45 * s) * Math.sqrt(Math.max(0, 1 - Math.max(0, (s - .80) / .20) ** 2));
    return [x, y, side * th + .02 * Math.sin(s * 3.1)];
  };
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NS; i++) for (let j = 0; j <= NT; j++) {
      const s = i / NS, t = -Math.cos(j / NT * Math.PI);
      pos.push(...point(s, t, side));
      const sn = Math.min(.985, s), tn = clamp(t, -.96, .96), e = .012;
      const a = point(sn + e, tn, side), b = point(sn - e, tn, side), c = point(sn, tn + .03, side), d = point(sn, tn - .03, side);
      const u = V3(a[0] - b[0], a[1] - b[1], a[2] - b[2]), v = V3(c[0] - d[0], c[1] - d[1], c[2] - d[2]);
      const n = u.cross(v).normalize().multiplyScalar(side); nrm.push(n.x, n.y, n.z);
      ws.push(s, Math.max(Math.abs(t) ** 5, smooth(.88, 1, s)));
    }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) {
      const a = base + i * (NT + 1) + j, b = a + NT + 1;
      if (side > 0) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  return { pos, nrm, idx, ws };
}
