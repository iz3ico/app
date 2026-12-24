/* ================= ハムスターの形（原画の輪郭に合わせた寸法） =================
   体は「高さごとの 横幅・前の厚み・後ろの厚み」で決めるひとつながりの形。
   ふくらんだほっぺ → 下のくびれ → まるいおなか、が原画の輪郭どおりに出る */
const PROFILE = [  // 高さ, 横の半幅, 前, 後ろ
  [.0, .00, .00, .00], [.012, .42, .36, .38], [.055, .67, .57, .62], [.15, .82, .74, .88], [.32, .90, .79, 1.06],
  [.48, .945, .85, 1.16], [.64, .93, .855, 1.17], [.79, .895, .81, 1.10], [.88, .862, .755, .99], [.945, .848, .725, .92],
  [1.02, .915, .795, .885], [1.10, .968, .855, .875], [1.20, .980, .88, .865], [1.33, .948, .865, .855], [1.48, .868, .815, .825],
  [1.63, .770, .745, .765], [1.78, .705, .685, .705], [1.93, .625, .565, .625], [2.04, .470, .41, .48], [2.105, .28, .24, .29], [2.135, .00, .00, .00]];
const CUT = (() => {   // なめらかにつないで、面の長さで等分できる表にする
  const K = PROFILE, pts = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < K.length - 1; i++) for (let j = 0; j < 24; j++) {
    const t = j / 24, q = [0, 1, 2, 3].map(k => cr(K[Math.max(0, i - 1)][k], K[i][k], K[i + 1][k], K[Math.min(K.length - 1, i + 2)][k], t));
    if (pts.length && q[0] <= pts[pts.length - 1][0]) q[0] = pts[pts.length - 1][0] + 1e-5;
    pts.push([q[0], Math.max(0, q[1]), Math.max(0, q[2]), Math.max(0, q[3])]);
  }
  pts.push(K[K.length - 1].slice());
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], (pts[i][1] + pts[i][2]) / 2 - (pts[i - 1][1] + pts[i - 1][2]) / 2));
  const at = (key, val) => {   // key 列が val になるところの行
    let lo = 0, hi = key.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (key[m] <= val) lo = m; else hi = m; }
    const u = clamp((val - key[lo]) / Math.max(1e-9, key[hi] - key[lo]), 0, 1);
    return [0, 1, 2, 3].map(k => lerp(pts[lo][k], pts[hi][k], u));
  };
  const ys = pts.map(p => p[0]), L = len[len.length - 1];
  return { y0: ys[0], y1: ys[ys.length - 1], byArc: u => at(len, u * L), byY: y => at(ys, y),
    arcOfY: y => { let i = 0; while (i < ys.length - 2 && ys[i + 1] < y) i++; return lerp(len[i], len[i + 1], clamp((y - ys[i]) / Math.max(1e-9, ys[i + 1] - ys[i]), 0, 1)) / L; } };
})();
const BODY = { profile: true, c: [0, 1.0, 0], r: [.98, 1.135, .92], rb: .97, seg: [120, 110] };
/* まるい耳 */
const EAR = s => ({ c: [s * .60, 1.945, .0], r: [.262, .285, .108], rb: .28, p: [2, 2], rot: [-.06, s * .22, -s * .52], seg: [36, 40] });
/* うで：肩から手首へ、内がわ・下・前を向く */
const HAND = s => [s * .295 + .068, .632, .965], SHOULDER = s => [s * .73 + .035, .81, .50];
const ARM = s => {
  const a = SHOULDER(s), b = HAND(s), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(s, 0, 0), new THREE.Vector3(...d).normalize());
  const e = new THREE.Euler().setFromQuaternion(q, 'YZX');
  return { c: [a[0] + d[0] * .46, a[1] + d[1] * .46, a[2] + d[2] * .46], r: [l * .57, .162, .162], rb: .18, p: [2, 2], rot: [e.x, e.y, e.z], seg: [36, 30] };
};
const TAIL = { c: [.91, .20, -.70], r: [.145, .132, .15], rb: .15, p: [2, 2], rot: [0, -.4, .3], seg: [32, 26] };
/* 原画（2048×2048）を写したカメラと、原画の子の立ち位置・向き */
const REF = { W: 2048, H: 2048, F: 6465, dist: 9.86, camY: 1.061, yaw: 0, x: -.046, faceYaw: -.215 };

/* 面の上の点。t は緯度、th は経度（0 が正面） */
function surfPoint(S, t, th, out) {
  if (S.profile) {
    const q = CUT.byArc(clamp(t / Math.PI + .5, 0, 1)), sn = Math.sin(th), cs = Math.cos(th);
    return out.set(q[1] * sn, q[0] - S.c[1], (cs >= 0 ? q[2] : q[3]) * cs);
  }
  const st = Math.sin(t), ct = Math.cos(t), up = st >= 0, b = up ? S.r[1] : S.rb, p = up ? S.p[0] : S.p[1];
  const h = Math.pow(Math.abs(ct), 2 / p), y = b * Math.sign(st) * Math.pow(Math.abs(st), 2 / p);
  return out.set(S.r[0] * h * Math.sin(th), y, S.r[2] * h * Math.cos(th));
}
/* 中心からの位置で「内側なら 1 より小さい」値 */
function shapeVal(S, x, y, z) {
  if (S.profile) {
    const wy = y + S.c[1];
    if (wy <= CUT.y0 || wy >= CUT.y1) return 1 + Math.max(CUT.y0 - wy, wy - CUT.y1) + Math.hypot(x, z) * 3;
    const q = CUT.byY(wy);
    return Math.hypot(x / Math.max(.02, q[1]), z / Math.max(.02, z >= 0 ? q[2] : q[3]));
  }
  const up = y >= 0, b = up ? S.r[1] : S.rb, p = up ? S.p[0] : S.p[1];
  const h = Math.hypot(x / S.r[0], z / S.r[2]);
  return Math.pow(Math.pow(h, p) + Math.pow(Math.abs(y / b), p), 1 / p);
}
const _na = new THREE.Vector3(), _nb = new THREE.Vector3(), _nc = new THREE.Vector3();
function surfNormalAt(S, t, th, v, out) {
  if (!S.profile) return surfNormal(S, v, out);
  if (Math.abs(t) > Math.PI / 2 - .012) return out.set(0, Math.sign(t), 0);
  const e = .006;
  surfPoint(S, t + e, th, _na); surfPoint(S, t - e, th, _nb); _na.sub(_nb);
  surfPoint(S, t, th + e, _nb); surfPoint(S, t, th - e, _nc); _nb.sub(_nc);
  return out.crossVectors(_nb, _na).normalize();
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
const REST = [BODY, EAR(-1), EAR(1), ARM(-1), ARM(1), TAIL].map(S => ({ S, m: partMatrix(S) }));
REST.forEach(o => o.inv = o.m.clone().invert());
function partGeometry(S, lite, k = 1, self = 0) {
  const W = Math.round(S.seg[0] * (lite ? .66 : 1) * k), H = Math.round(S.seg[1] * (lite ? .66 : 1) * k);
  const pos = [], nor = [], lc = [], occ = [], shade = [], idx = [];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), w = new THREE.Vector3(), wn = new THREE.Vector3();
  const m = partMatrix(S), nm = new THREE.Matrix3().getNormalMatrix(m);
  for (let j = 0; j <= H; j++) {
    const t = -Math.PI / 2 + Math.PI * j / H;
    for (let i = 0; i <= W; i++) {
      const th = -Math.PI + Math.PI * 2 * i / W;
      surfPoint(S, t, th, v); surfNormalAt(S, t, th, v, n);
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
      lc.push(v.x / S.r[0], v.y / (v.y >= 0 ? S.r[1] : S.rb), v.z / S.r[2]);
      w.copy(v).applyMatrix4(m); wn.copy(n).applyMatrix3(nm).normalize();
      let o = 0;
      for (const [d, wt] of [[.05, .45], [.13, .35], [.3, .2]]) {
        const x = w.x + wn.x * d, y = w.y + wn.y * d, z = w.z + wn.z * d;
        let all = Math.min(9, y);
        REST.forEach((q, k) => { if (k !== self) all = Math.min(all, sdPart(q.S, q.inv, x, y, z) + (self === 0 && (k === 1 || k === 2) ? d * .55 : 0)); });
        o += wt * clamp((d - all) / d, 0, 1);
      }
      occ.push(o);
      let sh = 0;                                   // 耳の下と、ほっぺの下に落ちる、やわらかい影
      if (self === 0) {
        for (let k = 1; k <= 2; k++) sh = Math.max(sh, Math.pow(clamp(1 - sdPart(REST[k].S, REST[k].inv, w.x, w.y + .035, w.z) / .075, 0, 1), 1.2));
        sh = Math.max(sh, .85 * Math.exp(-(((w.y - .915) / .065) ** 2)) * smooth(-.1, .5, w.z));
        for (let k = 3; k <= 4; k++) sh = Math.max(sh, .95 * clamp(1 - sdPart(REST[k].S, REST[k].inv, w.x, w.y + .10, w.z - .03) / .14, 0, 1));
      }
      if (self === 3 || self === 4) sh = .75 * smooth(.15, .85, -wn.y);     // うでの下がわは、かげになる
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
function pixToBody(px, py) {
  const c = Math.cos(REF.faceYaw), s = Math.sin(REF.faceYaw);
  for (let z = 1.3; z > -.4; z -= .002) {
    const w = REF.dist - z, x = (px - REF.W / 2) / REF.F * w - REF.x, y = REF.camY - (py - REF.H / 2) / REF.F * w;
    const lx = c * x - s * z, lz = s * x + c * z;
    if (shapeVal(BODY, lx, y - BODY.c[1], lz) <= 1) return [lx, y, lz];
  }
  return [0, 1.3, .8];
}
const FACE = (() => {
  const a = pixToBody(694, 761), b = pixToBody(1152, 774), n = pixToBody(883, 832), m = pixToBody(881, 899);
  return { eyeX: (b[0] - a[0]) / 2, midX: (a[0] + b[0]) / 2, eyeY: (a[1] + b[1]) / 2, noseY: n[1], mouthY: m[1] };
})();
