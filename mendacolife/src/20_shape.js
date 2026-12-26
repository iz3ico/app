/* ================= メンダコの形：距離の式（SDF）を重ねて、なめらかな一体の網目にする ================= */
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };
const sdEll = (x, y, z, rx, ry, rz) => { const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz); };
/* 先へいくほど太さが変わる丸い棒 */
function sdCone(px, py, pz, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], qx = px - a[0], qy = py - a[1], qz = pz - a[2];
  const h = clamp((qx * bx + qy * by + qz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(qx - bx * h, qy - by * h, qz - bz * h) - lerp(ra, rb, h);
}
const ARM_A = i => Math.PI / 2 + Math.PI / 8 + i * Math.PI / 4;   // 正面（+z）の左右に一本ずつ
const ARMS = Array.from({ length: 8 }, (_, i) => {
  const a = ARM_A(i), c = Math.cos(a), s = Math.sin(a);
  return { a, p0: [c * .52, -.41, s * .50], p1: [c * .84, -.575, s * .80], p2: [c * 1.07, -.525, s * 1.02] };
});
function bodySDF(x, y, z) {
  let d = sdEll(x, y - .06, z, .93, .77, .86);
  d = smin(d, sdEll(x, y + .22, z, .96, .44, .90), .30);
  let arms = 1e9;
  const ya = -.56 + (y + .56) * 1.18;                    // 腕は少し平たい
  for (const m of ARMS) arms = Math.min(arms, Math.min(sdCone(x, ya, z, m.p0, m.p1, .225, .200), sdCone(x, ya, z, m.p1, m.p2, .200, .170)));
  d = smin(d, arms, .045);
  /* 腕と腕をつなぐ、やわらかい膜のすそ（メンダコらしいひらひら） */
  const an = Math.atan2(z, x) - ARM_A(0), rim = .97 + .075 * Math.cos(an * 8);
  d = smin(d, sdEll(x, y + .435, z, rim, .15, rim * .95), .09);
  /* おなかの下は、浅いおわんの形にへこませる（腕の裏と吸盤が見える） */
  const hollow = sdEll(x, y + .86, z, .66, .36, .62);
  return -smin(-d, hollow, .14);
}
function earSDF(x, y, z) {
  let d = sdEll(x, y - .20, z, .235, .235, .155);
  d = smin(d, sdCone(x, y, z, [0, -.14, 0], [0, .12, 0], .17, .15), .1);
  /* 前の面をわずかにくぼませて、耳らしく */
  const dent = sdEll(x, y - .22, z - .19, .12, .12, .09);
  return -smin(-d, dent, .07);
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
/* 頂点ごとの属性：腕の重み・腕の番号・おなかの白さ・吸盤かどうか */
function bodyAttr(x, y, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  let i = Math.round((a - ARM_A(0)) / (Math.PI / 4)); const da = wrapA(a - ARM_A(i)); i = ((i % 8) + 8) % 8;
  const ang = Math.cos(da * 4) ** 2;
  const w = smooth(.55, 1.12, r) * smooth(-.14, -.46, y) * ang;
  const onArm = smooth(.20, .05, Math.abs(da)) * smooth(.62, .9, r);
  const edge = lerp(-.485, -.575, onArm) + (vnoise(x * 6, y * 6, z * 6) - .5) * .018;      // 下側は、波うつ白いすそ
  const cream = smooth(edge + .045, edge - .025, y);
  return { w, i, cream };
}
const armWeightAll = (x, y, z) => smooth(.5, 1.15, Math.hypot(x, z)) * smooth(-.05, -.5, y);
function buildShapes() {
  const step = LITE ? .066 : .052;
  const body = surfaceNets(bodySDF, [-1.4, -.9, -1.36], [1.4, .98, 1.36], step);
  body.arm = []; body.cream = []; body.kind = [];
  for (let v = 0; v < body.pos.length; v += 3) {
    const t = bodyAttr(body.pos[v], body.pos[v + 1], body.pos[v + 2]);
    body.arm.push(t.w, t.i, armWeightAll(body.pos[v], body.pos[v + 1], body.pos[v + 2])); body.cream.push(t.cream); body.kind.push(0);
  }
  /* 腕の裏の吸盤（小さな丸い皿） */
  const ball = new THREE.IcosahedronGeometry(1, 1), bp = ball.attributes.position;
  ARMS.forEach(m => {
    for (let s = 0; s < 4; s++) {
      const t = .34 + s * .2, q = [0, 1, 2].map(k => t < .5 ? lerp(m.p0[k], m.p1[k], t * 2) : lerp(m.p1[k], m.p2[k], t * 2 - 1));
      let y = q[1]; while (bodySDF(q[0], y, q[2]) < 0 && y > -1.2) y -= .006;
      const R = .058 - s * .008, base = body.pos.length / 3, at = bodyAttr(q[0], y, q[2]), all = armWeightAll(q[0], y, q[2]);
      for (let v = 0; v < bp.count; v++) {
        const x = bp.getX(v), yy = bp.getY(v), z = bp.getZ(v);
        body.pos.push(q[0] + x * R, y + yy * R * .42, q[2] + z * R); body.nrm.push(x * .5, yy - .5, z * .5);
        body.arm.push(at.w, at.i, all); body.cream.push(1); body.kind.push(1 + (-yy > .75 ? 1 : 0));
      }
      for (let v = 0; v < bp.count; v++) body.idx.push(base + v);
    }
  });
  const ear = surfaceNets(earSDF, [-.34, -.34, -.24], [.34, .5, .24], step * .68);
  ear.arm = new Array(ear.pos.length).fill(0); ear.kind = new Array(ear.pos.length / 3).fill(0); ear.cream = [];
  for (let v = 0; v < ear.pos.length; v += 3) ear.cream.push(.38 * smooth(.02, .08, ear.pos[v + 2]) * smooth(.19, .08, Math.hypot(ear.pos[v], ear.pos[v + 1] - .2)));   // 耳の内側は淡く
  return { body, ear };
}
/* 表面の上の点を、面積に合わせてばらまく（毛の根もと） */
function scatter(m, count, seed) {
  const R = seeded(seed), tri = m.idx.length / 3, acc = new Float32Array(tri); let sum = 0;
  const a = V3(), b = V3(), c = V3();
  for (let t = 0; t < tri; t++) {
    const i = m.idx[t * 3], j = m.idx[t * 3 + 1], k = m.idx[t * 3 + 2];
    a.fromArray(m.pos, i * 3); b.fromArray(m.pos, j * 3); c.fromArray(m.pos, k * 3);
    sum += m.kind[i] ? 0 : b.sub(a).cross(c.sub(a)).length(); acc[t] = sum;
  }
  const out = [];
  for (let n = 0; n < count; n++) {
    const r = (n + R()) / count * sum; let lo = 0, hi = tri - 1;
    while (lo < hi) { const md = lo + hi >> 1; if (acc[md] < r) lo = md + 1; else hi = md; }
    let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = [1 - u - v, u, v], id = [m.idx[lo * 3], m.idx[lo * 3 + 1], m.idx[lo * 3 + 2]];
    const mix = (arr, s, k) => w[0] * arr[id[0] * s + k] + w[1] * arr[id[1] * s + k] + w[2] * arr[id[2] * s + k];
    out.push({ p: [mix(m.pos, 3, 0), mix(m.pos, 3, 1), mix(m.pos, 3, 2)], n: [mix(m.nrm, 3, 0), mix(m.nrm, 3, 1), mix(m.nrm, 3, 2)],
      arm: [mix(m.arm, 3, 0), m.arm[id[0] * 3 + 1], mix(m.arm, 3, 2)], cream: mix(m.cream, 1, 0), rnd: [R(), R()] });
  }
  return out;
}
