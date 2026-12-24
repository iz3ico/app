/* ================= 猫の形：原画の輪郭を超楕円体の式に当てはめた値（fit/body.py） ================= */
const BODY = { c: [0, 1.02, 0], r: [1.249, 1.113, 1.13], rb: 1.048, p: [1.84, 2.63], seg: [96, 72] };
const EAR = s => ({ c: [s * .60, 1.862, .02], r: [.315, .41, .135], rb: .41, p: [1.36, 2.0], rz: -s * .30, ry: s * .18, seg: [40, 40] });
const PAW = s => ({ c: [s * .60, .112, .66], r: [.185, .115, .27], rb: .112, p: [2.1, 2.3], seg: [36, 28] });
const HIND = s => ({ c: [s * .66, .11, -.52], r: [.20, .112, .30], rb: .11, p: [2.1, 2.3], seg: [28, 20] });
const EYE = [.322, 1.47], NOSE_Y = 1.437;

/* 超楕円体の面の上の点と法線。t は緯度、th は経度（0 が正面） */
function surfPoint(S, t, th, out) {
  const st = Math.sin(t), ct = Math.cos(t), up = st >= 0, b = up ? S.r[1] : S.rb, p = up ? S.p[0] : S.p[1];
  const h = Math.pow(Math.abs(ct), 2 / p);
  return out.set(S.r[0] * h * Math.sin(th), b * Math.sign(st) * Math.pow(Math.abs(st), 2 / p), S.r[2] * h * Math.cos(th));
}
function surfNormal(S, v, out) {
  const up = v.y >= 0, a = S.r[0], b = up ? S.r[1] : S.rb, c = S.r[2], p = up ? S.p[0] : S.p[1];
  const h = Math.max(1e-4, Math.hypot(v.x / a, v.z / c)), k = Math.pow(h, p - 2);
  out.set(k * v.x / (a * a), Math.sign(v.y) * Math.pow(Math.abs(v.y / b), p - 1) / b, k * v.z / (c * c));
  if (out.lengthSq() < 1e-12) out.set(0, up ? 1 : -1, 0);
  return out.normalize();
}
function partMatrix(S) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, S.ry || 0, S.rz || 0, 'ZYX'));
  return m.setPosition(S.c[0], S.c[1], S.c[2]);
}
const _sd = new THREE.Vector3();
function sdPart(S, inv, x, y, z) {
  const v = _sd.set(x, y, z).applyMatrix4(inv), up = v.y >= 0, b = up ? S.r[1] : S.rb, p = up ? S.p[0] : S.p[1];
  const h = Math.hypot(v.x / S.r[0], v.z / S.r[2]);
  return (Math.pow(Math.pow(h, p) + Math.pow(Math.abs(v.y / b), p), 1 / p) - 1) * Math.min(S.r[0], S.r[2], (S.r[1] + S.rb) / 2);
}
/* 休んでいる姿の「くっつきの陰」を頂点に焼く（光の当てはめと同じ計算） */
const REST = [BODY, EAR(-1), EAR(1), PAW(-1), PAW(1), HIND(-1), HIND(1)].map(S => ({ S, m: partMatrix(S) }));
REST.forEach(o => o.inv = o.m.clone().invert());

/* kind: 0 体 1 耳 2 前足 3 後ろ足 4 しっぽ */
function partGeometry(S, kind, lite, k = 1) {
  const W = Math.round(S.seg[0] * (lite ? .66 : 1) * k), H = Math.round(S.seg[1] * (lite ? .66 : 1) * k);
  const pos = [], nor = [], lc = [], occ = [], occArm = [], sAxis = [], idx = [];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), w = new THREE.Vector3(), wn = new THREE.Vector3();
  const self = REST.findIndex(o => o.S.c.join() === S.c.join());
  const m = partMatrix(S), nm = new THREE.Matrix3().getNormalMatrix(m);
  for (let j = 0; j <= H; j++) {
    const t = -Math.PI / 2 + Math.PI * j / H;
    for (let i = 0; i <= W; i++) {
      const th = -Math.PI + Math.PI * 2 * i / W;
      surfPoint(S, t, th, v); surfNormal(S, v, n);
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); sAxis.push(0);
      lc.push(v.x / S.r[0], v.y / (v.y >= 0 ? S.r[1] : S.rb), v.z / S.r[2]);
      w.copy(v).applyMatrix4(m); wn.copy(n).applyMatrix3(nm).normalize();
      let o = 0, oa = 0;
      for (const [d, wt] of [[.05, .45], [.13, .35], [.3, .2]]) {
        const x = w.x + wn.x * d, y = w.y + wn.y * d, z = w.z + wn.z * d;
        let all = Math.min(9, y), noPaw = Math.min(9, y);
        REST.forEach((q, k) => { if (k === self) return; const s = sdPart(q.S, q.inv, x, y, z); all = Math.min(all, s); if (k !== 3 && k !== 4) noPaw = Math.min(noPaw, s); });
        const a = wt * clamp((d - all) / d, 0, 1), b = wt * clamp((d - noPaw) / d, 0, 1);
        o += b; oa += a - b;
      }
      occ.push(o); occArm.push(kind === 0 ? oa : 0);
    }
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = j * (W + 1) + i, b = a + 1, c = a + W + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  return buildGeo(pos, nor, lc, occ, occArm, sAxis, idx);
}
function buildGeo(pos, nor, lc, occ, occArm, sAxis, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('lc', new THREE.Float32BufferAttribute(lc, 3));
  g.setAttribute('occ', new THREE.Float32BufferAttribute(occ, 1));
  g.setAttribute('occArm', new THREE.Float32BufferAttribute(occArm, 1));
  g.setAttribute('sAxis', new THREE.Float32BufferAttribute(sAxis, 1));
  g.setIndex(idx);
  return g;
}
/* しっぽ：軸の位置 s（0〜1）と、その点からのずれで持つ。曲がりは描くときにベジェ曲線で決める */
const tailR = s => .19 + .072 * smooth(.05, .65, s);
function tailGeometry(lite, k = 1) {
  const W = Math.round((lite ? 20 : 30) * k), H = Math.round((lite ? 24 : 40) * k), C = 7;
  const pos = [], nor = [], lc = [], occ = [], occArm = [], sAxis = [], idx = [];
  const rows = [];
  for (let c = C; c >= 1; c--) { const a = c / C * Math.PI / 2; rows.push([0, -Math.sin(a), Math.cos(a)]); }
  for (let j = 0; j <= H; j++) rows.push([j / H, 0, 1]);
  for (let c = 1; c <= C; c++) { const a = c / C * Math.PI / 2; rows.push([1, Math.sin(a), Math.cos(a)]); }
  for (const [s, cap, rr] of rows) {
    const R = tailR(s);
    for (let i = 0; i <= W; i++) {
      const th = i / W * Math.PI * 2, cx = Math.cos(th), cz = Math.sin(th);
      pos.push(cx * rr * R, cap * R, cz * rr * R); nor.push(cx * rr, cap, cz * rr); sAxis.push(s);
      lc.push(cx * rr, s, cz * rr); occ.push(.28 * (1 - smooth(0, .3, s))); occArm.push(0);
    }
  }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < W; i++) {
    const a = j * (W + 1) + i, b = a + 1, c = a + W + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  return buildGeo(pos, nor, lc, occ, occArm, sAxis, idx);
}
