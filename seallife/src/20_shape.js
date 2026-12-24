/* ================= 体の形：なめらかに溶けあう立体（頭・胴・前ひれ・尾が一枚の皮） ================= */
const NECK = new THREE.Vector3(0, .62, -.06);    // 顔を向けるときの中心
const AXIS_Y = .56;                              // 転がるときの軸の高さ

function sdEll(x, y, z, a, b, c) {
  const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c));
  return k0 * (k0 - 1) / (k1 || 1e-6);
}
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };
/* 先へ細くなる、上下に平たい棒（sy が大きいほど平たい） */
function sdPaddle(x, y, z, ax, ay, az, bx, by, bz, r0, r1, sy) {
  const yy = (y - ay) * sy + ay, dx = bx - ax, dy = (by - ay) * sy, dz = bz - az;
  const t = clamp(((x - ax) * dx + (yy - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  return (Math.hypot(x - ax - dx * t, yy - ay - dy * t, z - az - dz * t) - lerp(r0, r1, t)) / Math.sqrt(sy);
}

/* 一頭ごとの体つき（P）を、原画の寸法（B）にかけあわせる */
function makeParts(P) {
  const F = P.fat, Ln = P.len, Hd = P.head, Fl = P.flip;
  const body = (x, y, z) => {
    let d = sdEll(x, y - B.dy, z - B.dz * Ln, B.da * F, B.db * F, B.dc * Ln);
    d = smin(d, sdEll(x, y - B.hy, z - B.hz, B.ha * F * Hd, B.hb * Hd, B.hc), B.k1);
    d = smin(d, sdEll(x, y - B.ry, z - B.rz * Ln, B.ra * F, B.rb * F, B.rc * Ln), B.k2);
    /* 横顔：鼻先がいちばん前。顔の中ほどを少し出して、その下はあごへ向けて引っこめる（しゃくれて見えないように） */
    d = smin(d, sdEll(x, y - .68, z - .76, .44, .27, .33), .16);
    const zf = 1.085 - .85 * Math.max(0, .64 - y) ** 2 - .5 * x * x;
    d = -smin(-d, (zf - z) * .85, .12);
    /* 口もとの、ほんの小さなふくらみ */
    d = smin(d, sdEll(Math.abs(x) - FACE.muz[0], y - FACE.muz[1], z - 1.0, .094 * P.muzzle, .068 * P.muzzle, .085), .042);
    return d;
  };
  const flipper = (x, y, z, S, k) => {
    const x0 = B[S + 'x0'] * F, y0 = B[S + 'y0'], z0 = B[S + 'z0'];
    return sdPaddle(x, y, z, x0, y0, z0, x0 + (B[S + 'x1'] * F - x0) * k, y0 + (B[S + 'y1'] - y0) * k, z0 + (B[S + 'z1'] - z0) * k, B[S + 'r0'] * Fl, B[S + 'r1'] * Fl, B.fsy);
  };
  const flipR = (x, y, z) => flipper(x, y, z, 'R', .5 + .5 * Fl);
  const flipL = (x, y, z) => flipper(-x, y, z, 'L', .5 + .5 * Fl);
  /* 尾：棒の部分はなし。おしりから、二股の後ろひれだけが短く出る */
  const tail = (x, y, z) => {   // 分かれ目は浅く（先がほんの少し二つに割れるくらい）
    const lobe = u => sdPaddle(u, y, z, .06, .3, -1.24 * Ln, .165, .23, -1.53 * Ln, .135 * Fl, .165 * Fl, 1.55);
    return smin(lobe(x), lobe(-x), .045);
  };
  const full = (x, y, z) => smin(smin(body(x, y, z), Math.min(flipR(x, y, z), flipL(x, y, z)), B.kf), tail(x, y, z), B.kt);
  return { body, flipR, flipL, tail, full,
    pivR: new THREE.Vector3(B.Rx0 * F * 1.12, B.Ry0 * .7, B.Rz0), pivL: new THREE.Vector3(-B.Lx0 * F * 1.12, B.Ly0 * .7, B.Lz0), pivT: new THREE.Vector3(0, .31, -1.28 * Ln) };
}
function sdGrad(f, x, y, z, out) {
  const e = .004;
  return out.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
}

/* サーフェスネット：格子をたどって表面を一枚の網にする（先に粗い格子で、表面の近くだけを選ぶ） */
function surfaceNet(f, min, max, cell) {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const val = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  const S = 4, far = cell * S * 1.5;
  for (let K = 0; K < nz; K += S) for (let J = 0; J < ny; J += S) for (let I = 0; I < nx; I += S) {
    const c = f(min[0] + (I + 1.5) * cell, min[1] + (J + 1.5) * cell, min[2] + (K + 1.5) * cell), skip = Math.abs(c) > far;
    for (let k = K; k < Math.min(nz, K + S); k++) for (let j = J; j < Math.min(ny, J + S); j++) for (let i = I; i < Math.min(nx, I + S); i++)
      val[at(i, j, k)] = skip ? c : f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const g = new THREE.Vector3(), v = new Float32Array(8);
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

const headWeight = (x, y, z) => smooth(-.45, .7, z + (y - .66) * .15) * smooth(.05, .5, y);

function buildBody(P, parts) {
  const f = parts.full;
  const m = surfaceNet(f, [-1.56, -.3, -2.95], [1.56, 1.6, 1.4], LITE ? .044 : .028);
  const n = m.pos.length / 3, occA = new Float32Array(n), hw = new Float32Array(n), fur = new Float32Array(n), limb = new Float32Array(n * 3);
  const eyes = eyePoints(P, f), nose = frontPoint(f, 0, FACE.nose[1]);
  for (let i = 0; i < n; i++) {
    const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], a = m.nor[i * 3], b = m.nor[i * 3 + 1], c = m.nor[i * 3 + 2];
    let occ = 0;
    for (const [d, w] of [[.07, .5], [.16, .32], [.34, .18]]) occ += w * clamp((d - f(x + a * d, y + b * d, z + c * d)) / d, 0, 1);
    occA[i] = occ;
    /* ひれと尾は、胴から離れるほどよく動く（付け根はなめらかにつながったまま） */
    const out = parts.body(x, y, z), fr = parts.flipR(x, y, z), fl = parts.flipL(x, y, z), ft = parts.tail(x, y, z);
    if (Math.min(fr, fl) < .09) limb[i * 3 + (fr < fl ? 0 : 1)] = smooth(0, .11, out);
    if (ft < .1 && z < -1.1) limb[i * 3 + 2] = smooth(0, .15, out);
    hw[i] = headWeight(x, y, z) * (1 - Math.max(limb[i * 3], limb[i * 3 + 1]));
    let fz = 1;
    for (const s of eyes) fz *= smooth(.05, .1, Math.hypot(x - s.p.x, y - s.p.y, z - s.p.z));
    fz *= .15 + .85 * smooth(.035, .12, Math.hypot(x - nose.x, y - nose.y, z - nose.z));
    fur[i] = fz;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(m.nor, 3));
  g.setAttribute('rest', new THREE.Float32BufferAttribute(m.pos.slice(), 3));
  g.setAttribute('occ', new THREE.BufferAttribute(occA, 1));
  g.setAttribute('headW', new THREE.BufferAttribute(hw, 1));
  g.setAttribute('furL', new THREE.BufferAttribute(fur, 1));
  g.setAttribute('limbW', new THREE.BufferAttribute(limb, 3));
  g.setIndex(m.idx);
  return g;
}

/* 正面から見た (x, y) の体表の点 */
function frontPoint(f, x, y, lift = 0) {
  let z = 1.9;
  for (let i = 0; i < 120; i++) { const d = f(x, y, z); if (d < .0006) break; z -= Math.max(d * .7, .0012); }
  const p = new THREE.Vector3(x, y, z);
  if (lift) p.addScaledVector(sdGrad(f, x, y, z, new THREE.Vector3()), lift);
  return p;
}
function eyePoints(P, f) {
  return [-1, 1].map(s => {
    const p = frontPoint(f, s * FACE.eye[0] * P.eyeGap, FACE.eye[1]);
    return { s, p, n: sdGrad(f, p.x, p.y, p.z, new THREE.Vector3()) };
  });
}
