/* ================= 狐とたぬきの形（原画の輪郭に合わせた寸法） ================= */
const BODY = { c: [0, .92, 0], r: [1.128, 1.085, 1.02], rb: .86, p: [2.08, 2.45], seg: [112, 80] };
/* 耳：たぬきは丸く、狐は先がとがる */
const EARS = {
  t: s => ({ c: [s * .585, 1.80, .17], r: [.285, .300, .14], rb: .30, p: [2, 2], rot: [-.08, s * .12, -s * .42], seg: [36, 40] }),
  f: s => ({ c: [s * .555, 1.79, .12], r: [.338, .530, .16], rb: .34, p: [1.66, 2], rot: [-.08, s * .12, -s * .36], taper: .40, seg: [36, 44] }),
};
const PAW = s => ({ c: [s * .50, .118, .52], r: [.142, .108, .18], rb: .108, p: [2, 2.2], seg: [32, 24] });
const HIND = s => ({ c: [s * .50, .135, -.45], r: [.165, .135, .22], rb: .135, p: [2, 2.2], seg: [28, 20] });
/* 大きなしっぽ：たぬきは向かって左、狐は右に見える */
const TAILS = {
  t: { c: [-1.17, 1.05, -.62], r: [.585, .735, .55], rb: .70, p: [2.05, 2.05], rot: [0, 0, .50], seg: [56, 44] },
  f: { c: [1.24, 1.02, -.62], r: [.615, .800, .55], rb: .72, p: [2, 2], rot: [0, 0, -.55], seg: [56, 44] },
};
/* 原画（1672×941）を写したカメラと、原画の二匹の立ち位置 */
const REF = { W: 1672, H: 941, F: 2970.6, dist: 10.61, camY: 1.171, yaw: 0, t: { x: -1.262, yaw: .25 }, f: { x: 1.060, yaw: -.25 } };

/* 超楕円体の面の上の点。t は緯度、th は経度（0 が正面）。taper は下ほど太く */
function surfPoint(S, t, th, out) {
  const st = Math.sin(t), ct = Math.cos(t), up = st >= 0, b = up ? S.r[1] : S.rb, p = up ? S.p[0] : S.p[1];
  const h = Math.pow(Math.abs(ct), 2 / p), y = b * Math.sign(st) * Math.pow(Math.abs(st), 2 / p);
  const k = 1 - (S.taper || 0) * y / S.r[1];
  return out.set(S.r[0] * h * k * Math.sin(th), y, S.r[2] * h * k * Math.cos(th));
}
/* 中心からの位置で「内側なら 1 より小さい」値 */
function shapeVal(S, x, y, z) {
  const up = y >= 0, b = up ? S.r[1] : S.rb, p = up ? S.p[0] : S.p[1], k = 1 - (S.taper || 0) * clamp(y / S.r[1], -1, 1);
  const h = Math.hypot(x / (S.r[0] * k), z / (S.r[2] * k));
  return Math.pow(Math.pow(h, p) + Math.pow(Math.abs(y / b), p), 1 / p);
}
function surfNormal(S, v, out) {
  const e = 1e-4;
  out.set(shapeVal(S, v.x + e, v.y, v.z) - shapeVal(S, v.x - e, v.y, v.z), shapeVal(S, v.x, v.y + e, v.z) - shapeVal(S, v.x, v.y - e, v.z), shapeVal(S, v.x, v.y, v.z + e) - shapeVal(S, v.x, v.y, v.z - e));
  if (out.lengthSq() < 1e-16) out.set(0, v.y >= 0 ? 1 : -1, 0);
  return out.normalize();
}
function partMatrix(S) {
  const r = S.rot || [0, 0, 0];
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YZX'));
  return m.setPosition(S.c[0], S.c[1], S.c[2]);
}
const _sd = new THREE.Vector3();
function sdPart(S, inv, x, y, z) {
  const v = _sd.set(x, y, z).applyMatrix4(inv);
  return (shapeVal(S, v.x, v.y, v.z) - 1) * Math.min(S.r[0], S.r[2], (S.r[1] + S.rb) / 2);
}

/* 休んでいる姿のときの「くっつきの陰」を頂点に焼く */
const RESTS = {};
for (const sp of ['t', 'f']) {
  RESTS[sp] = [BODY, EARS[sp](-1), EARS[sp](1), PAW(-1), PAW(1), HIND(-1), HIND(1), TAILS[sp]].map(S => ({ S, m: partMatrix(S) }));
  RESTS[sp].forEach(o => o.inv = o.m.clone().invert());
}
function partGeometry(S, lite, k = 1, sp = 't') {
  const REST = RESTS[sp];
  const W = Math.round(S.seg[0] * (lite ? .66 : 1) * k), H = Math.round(S.seg[1] * (lite ? .66 : 1) * k);
  const pos = [], nor = [], lc = [], occ = [], shade = [], idx = [];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), w = new THREE.Vector3(), wn = new THREE.Vector3();
  const self = REST.findIndex(o => o.S.c.join() === S.c.join() || (Math.sign(o.S.c[0]) === Math.sign(S.c[0]) && Math.hypot(o.S.c[0] - S.c[0], o.S.c[1] - S.c[1], o.S.c[2] - S.c[2]) < .1));
  const m = partMatrix(S), nm = new THREE.Matrix3().getNormalMatrix(m);
  for (let j = 0; j <= H; j++) {
    const t = -Math.PI / 2 + Math.PI * j / H;
    for (let i = 0; i <= W; i++) {
      const th = -Math.PI + Math.PI * 2 * i / W;
      surfPoint(S, t, th, v); surfNormal(S, v, n);
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
      lc.push(v.x / S.r[0], v.y / (v.y >= 0 ? S.r[1] : S.rb), v.z / S.r[2]);
      w.copy(v).applyMatrix4(m); wn.copy(n).applyMatrix3(nm).normalize();
      let o = 0;
      for (const [d, wt] of [[.05, .45], [.13, .35], [.3, .2]]) {
        const x = w.x + wn.x * d, y = w.y + wn.y * d, z = w.z + wn.z * d;
        let all = Math.min(9, y);
        REST.forEach((q, k) => { if (k !== self) all = Math.min(all, sdPart(q.S, q.inv, x, y, z) + (S === BODY && (k === 1 || k === 2) ? d * .55 : 0)); });
        o += wt * clamp((d - all) / d, 0, 1);
      }
      occ.push(o);
      let sh = 0;                                   // 耳のすぐ下の体に落ちる、やわらかい影
      if (S === BODY) for (let k = 1; k <= 2; k++) sh = Math.max(sh, Math.pow(clamp(1 - sdPart(REST[k].S, REST[k].inv, w.x, w.y + .035, w.z) / .075, 0, 1), 1.2));
      shade.push(sh);
    }
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = j * (W + 1) + i, b = a + 1, c = a + W + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('lc', new THREE.Float32BufferAttribute(lc, 3));
  g.setAttribute('occ', new THREE.Float32BufferAttribute(occ, 1));
  g.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1));
  g.setIndex(idx);
  return g;
}
/* 一本一本の毛：面積に合わせて根元をばらまき、2 節の細い三角形にする。
   並びは無作為なので、先頭から何本かだけ描けば遠くの子は軽くなる */
function hairGeometry(base, count) {
  const P = base.attributes.position, N = base.attributes.normal, L = base.attributes.lc, O = base.attributes.occ, H = base.attributes.shade, I = base.index.array;
  const nt = I.length / 3, area = new Float32Array(nt);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  let sum = 0;
  for (let t = 0; t < nt; t++) {
    a.fromBufferAttribute(P, I[t * 3]); b.fromBufferAttribute(P, I[t * 3 + 1]); c.fromBufferAttribute(P, I[t * 3 + 2]);
    sum += e1.subVectors(b, a).cross(e2.subVectors(c, a)).length(); area[t] = sum;
  }
  const corners = [[0, -1], [0, 1], [.55, -.6], [.55, .6], [1, 0]];
  const pos = new Float32Array(count * 15), nor = new Float32Array(count * 15), lc = new Float32Array(count * 15), occ = new Float32Array(count * 5), shade = new Float32Array(count * 5), sd = new Float32Array(count * 20);
  const idx = new Uint32Array(count * 9);
  for (let h = 0; h < count; h++) {
    const r = Math.random() * sum; let lo = 0, hi = nt - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (area[m] < r) lo = m + 1; else hi = m; }
    let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const i0 = I[lo * 3], i1 = I[lo * 3 + 1], i2 = I[lo * 3 + 2], w = 1 - u - v;
    const mix = (A, k) => A.array[i0 * A.itemSize + k] * w + A.array[i1 * A.itemSize + k] * u + A.array[i2 * A.itemSize + k] * v;
    const p = [mix(P, 0), mix(P, 1), mix(P, 2)], n = [mix(N, 0), mix(N, 1), mix(N, 2)], l = [mix(L, 0), mix(L, 1), mix(L, 2)], o = mix(O, 0), sh = mix(H, 0);
    const r1 = Math.random(), r2 = Math.random();
    for (let k = 0; k < 5; k++) {
      const q = h * 5 + k;
      pos.set(p, q * 3); nor.set(n, q * 3); lc.set(l, q * 3); occ[q] = o; shade[q] = sh; sd.set([corners[k][0], corners[k][1], r1, r2], q * 4);
    }
    const q = h * 5; idx.set([q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 2, q + 3, q + 4], h * 9);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('lc', new THREE.BufferAttribute(lc, 3));
  g.setAttribute('occ', new THREE.BufferAttribute(occ, 1));
  g.setAttribute('shade', new THREE.BufferAttribute(shade, 1));
  g.setAttribute('sd', new THREE.BufferAttribute(sd, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

/* 原画の画素を通る視線が、体の表面に当たる位置（体の中の座標） */
function pixToBody(sp, px, py) {
  const R = REF[sp], c = Math.cos(R.yaw), s = Math.sin(R.yaw);
  for (let z = 1.3; z > -.2; z -= .002) {
    const w = REF.dist - z, x = (px - REF.W / 2) / REF.F * w - R.x, y = REF.camY - (py - REF.H / 2) / REF.F * w;
    const lx = c * x - s * z, lz = s * x + c * z;
    if (shapeVal(BODY, lx, y - BODY.c[1], lz) <= 1) return [lx, y];
  }
  return [0, 1.3];
}
function faceOf(sp, eyeL, eyeR, nose, mouth) {
  const a = pixToBody(sp, ...eyeL), b = pixToBody(sp, ...eyeR), n = pixToBody(sp, ...nose), m = pixToBody(sp, ...mouth);
  return { eyeX: (b[0] - a[0]) / 2, eyeY: (a[1] + b[1]) / 2, noseY: n[1], mouthY: m[1] };
}
const FACE = {
  t: faceOf('t', [429, 416], [625, 402], [542, 415], [542, 444]),
  f: faceOf('f', [982, 411], [1185, 427], [1067, 427], [1065, 453]),
};
