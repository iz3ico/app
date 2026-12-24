/* ================= うさぎの形と光：原画の輪郭・画素から求めた値（fit/fit.py） ================= */
const BODY = { c: [0, .692, 0], r: [1.142, 1.145, 1.085], rb: .70, p: [2.0, 2.75], seg: [96, 72] };
const EAR = s => ({ c: [s * .320, 1.912, 0], r: [.305, .482, .15], rb: .482, p: [2.15, 2.0], rz: -s * (s < 0 ? .03 : .065), ry: s * .28, seg: [40, 40] });
const ARM = s => ({ c: [s * .580, .700, .930], r: [.170, .134, .150], rb: .139, p: [2, 2], seg: [36, 28] });
const FOOT = s => ({ c: [s * .558, .093, .620], r: [.178, .095, .250], rb: .095, p: [2, 2.4], seg: [36, 28] });
const TAIL = { c: [0, .50, -1.07], r: [.22, .20, .18], rb: .20, p: [2, 2], seg: [28, 20] };
const EYE = [.306, 1.331], NOSE_Y = 1.313;
const LIGHT = [[0.3758,0.0272,-0.1411],[0.0186,0.0384,0.031],[-0.0008,0.0367,0.0429],[0.9001,1.3246,1.5221],[0.0121,0.0359,0.0372],[0.0107,-0.0213,-0.0229],[0.0469,0.0333,0.0315],[-0.0195,-0.02,-0.0142],[-0.166,-0.2414,-0.2787],[-0.0174,-0.0325,-0.0424],[-0.1976,-0.2044,-0.2148],[-0.1011,-0.1138,-0.1284],[0.3406,0.5176,0.6049],[0.018,0.0258,0.0322],[0.1128,0.1178,0.1297]];

/* 超楕円体の面の上の点と法線。t は緯度、th は経度（0 が正面） */
function surfPoint(S, t, th, out) {
  const st = Math.sin(t), ct = Math.cos(t), up = st >= 0, b = up ? S.r[1] : S.rb, p = up ? S.p[0] : S.p[1];
  const h = Math.pow(Math.abs(ct), 2 / p);
  return out.set(S.r[0] * h * Math.sin(th), b * Math.sign(st) * Math.pow(Math.abs(st), 2 / p), S.r[2] * h * Math.cos(th));
}
function surfNormal(S, v, out) {   // v は中心からの位置
  const up = v.y >= 0, a = S.r[0], b = up ? S.r[1] : S.rb, c = S.r[2], p = up ? S.p[0] : S.p[1];
  const h = Math.max(1e-6, Math.hypot(v.x / a, v.z / c)), k = Math.pow(h, p - 2);
  out.set(k * v.x / (a * a), Math.sign(v.y) * Math.pow(Math.abs(v.y / b), p - 1) / b, k * v.z / (c * c));
  if (out.lengthSq() < 1e-12) out.set(0, up ? 1 : -1, 0);
  return out.normalize();
}
function partMatrix(S) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, S.ry || 0, S.rz || 0, 'ZYX'));
  return m.setPosition(S.c[0], S.c[1], S.c[2]);
}
function sdPart(S, inv, x, y, z) {
  const v = _sd.set(x, y, z).applyMatrix4(inv), up = v.y >= 0, b = up ? S.r[1] : S.rb, p = up ? S.p[0] : S.p[1];
  const h = Math.hypot(v.x / S.r[0], v.z / S.r[2]);
  return (Math.pow(Math.pow(h, p) + Math.pow(Math.abs(v.y / b), p), 1 / p) - 1) * Math.min(S.r[0], S.r[2], (S.r[1] + S.rb) / 2);
}
const _sd = new THREE.Vector3();

/* 休んでいる姿のときの「くっつきの陰」を頂点に焼く（当てはめと同じ計算） */
const REST = [BODY, EAR(-1), EAR(1), ARM(-1), ARM(1), FOOT(-1), FOOT(1)].map(S => ({ S, m: partMatrix(S) }));
REST.forEach(o => o.inv = o.m.clone().invert());
function partGeometry(S, kind, lite, k = 1) {   // kind: 0 体 1 耳 2 手 3 足 4 しっぽ
  const W = Math.round(S.seg[0] * (lite ? .66 : 1) * k), H = Math.round(S.seg[1] * (lite ? .66 : 1) * k);
  const pos = [], nor = [], lc = [], occ = [], occArm = [], idx = [];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), w = new THREE.Vector3(), wn = new THREE.Vector3();
  const self = REST.findIndex(o => o.S.c.join() === S.c.join());
  const m = partMatrix(S), nm = new THREE.Matrix3().getNormalMatrix(m);
  for (let j = 0; j <= H; j++) {
    const t = -Math.PI / 2 + Math.PI * j / H;
    for (let i = 0; i <= W; i++) {
      const th = -Math.PI + Math.PI * 2 * i / W;
      surfPoint(S, t, th, v); surfNormal(S, v, n);
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
      lc.push(v.x / S.r[0], v.y / (v.y >= 0 ? S.r[1] : S.rb), v.z / S.r[2]);
      w.copy(v).applyMatrix4(m); wn.copy(n).applyMatrix3(nm).normalize();
      let o = 0, oa = 0;
      for (const [d, wt] of [[.05, .45], [.13, .35], [.3, .2]]) {
        const x = w.x + wn.x * d, y = w.y + wn.y * d, z = w.z + wn.z * d;
        let all = Math.min(9, y), noArm = Math.min(9, y);
        REST.forEach((q, k) => { if (k === self) return; const s = sdPart(q.S, q.inv, x, y, z); all = Math.min(all, s); if (k !== 3 && k !== 4) noArm = Math.min(noArm, s); });
        const a = wt * clamp((d - all) / d, 0, 1), b = wt * clamp((d - noArm) / d, 0, 1);
        o += b; oa += a - b;
      }
      occ.push(o); occArm.push(kind === 0 ? oa : 0);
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
  g.setAttribute('occArm', new THREE.Float32BufferAttribute(occArm, 1));
  g.setIndex(idx);
  return g;
}
