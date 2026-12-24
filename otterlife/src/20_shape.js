/* ================= ラッコの形（原画の輪郭に合わせた寸法） ================= */
/* 原画 2048×2048 の画素と、世界の長さの対応：674 画素 = 1 */
const NECK = V(0, 1.03, 0);
const BODY = { c: [.055, .66, -.02], r: [.885, .72, .72], rb: .645, p: [2.0, 2.55], taper: .13, seg: [96, 68] };
const HEAD = { c: [0, .475, .04], r: [.805, .605, .70], rb: .50, p: [1.86, 2.35], seg: [112, 80] };          // 首からの位置
const EAR = s => ({ c: [s * .655, .752, .15], r: [.158, .162, .098], rb: .158, p: [2, 2], rot: [-.05, s * .15, -s * .55], seg: [30, 26] });
const FOOT = { c: [0, 0, 0], r: [.158, .095, .205], rb: .080, p: [2, 2.3], seg: [30, 22] };

function surfPoint(S, t, th, out) {
  const st = Math.sin(t), ct = Math.cos(t), up = st >= 0, b = up ? S.r[1] : S.rb, p = up ? S.p[0] : S.p[1];
  const h = Math.pow(Math.abs(ct), 2 / p), y = b * Math.sign(st) * Math.pow(Math.abs(st), 2 / p);
  const k = 1 - (S.taper || 0) * y / S.r[1];
  return out.set(S.r[0] * h * k * Math.sin(th), y, S.r[2] * h * k * Math.cos(th));
}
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
  return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YZX')).setPosition(S.c[0], S.c[1], S.c[2]);
}
/* 丸い部品の網。origin は「くっつきの陰」を調べるときの部品の置き場所（体の座標） */
function partGeometry(S, k = 1, origin = null, occluders = []) {
  const W = Math.round(S.seg[0] * (LITE ? .66 : 1) * k), H = Math.round(S.seg[1] * (LITE ? .66 : 1) * k);
  const pos = [], nor = [], lc = [], occ = [], idx = [];
  const v = V(), n = V(), w = V(), m = partMatrix(S), nm = new THREE.Matrix3().getNormalMatrix(m), q = V();
  for (let j = 0; j <= H; j++) {
    const t = -Math.PI / 2 + Math.PI * j / H;
    for (let i = 0; i <= W; i++) {
      const th = -Math.PI + Math.PI * 2 * i / W;
      surfPoint(S, t, th, v); surfNormal(S, v, n);
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
      lc.push(v.x / S.r[0], v.y / (v.y >= 0 ? S.r[1] : S.rb), v.z / S.r[2]);
      let o = 0;
      if (origin) {
        w.copy(v).applyMatrix4(m).add(origin);
        const wn = q.copy(n).applyMatrix3(nm).normalize().clone();
        for (const [d, wt] of [[.05, .45], [.13, .35], [.3, .2]]) {
          let near = 9;
          for (const oc of occluders) {
            const p = V(w.x + wn.x * d - oc.at.x, w.y + wn.y * d - oc.at.y, w.z + wn.z * d - oc.at.z);
            near = Math.min(near, (shapeVal(oc.S, p.x, p.y, p.z) - 1) * Math.min(oc.S.r[0], oc.S.r[1], oc.S.r[2]));
          }
          o += wt * clamp((d - near) / d, 0, 1);
        }
      }
      occ.push(o);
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
  g.setIndex(idx);
  g.userData.area = g.attributes.position;
  return g;
}
/* 腕としっぽの管。position は（根もとからの割合 t, まわりの角度 a, 先の丸みの角度 phi）で、形は描くときに決まる */
function tubeGeometry(k, rest) {
  const W = Math.max(8, Math.round(26 * k)), H = Math.max(6, Math.round(24 * k)), C = Math.max(3, Math.round(7 * k));
  const pos = [], nor = [], lc = [], occ = [], area = [], idx = [];
  const rows = H + C;
  for (let j = 0; j <= rows; j++) {
    const t = Math.min(1, j / H), phi = j > H ? (j - H) / C * Math.PI / 2 : 0;
    for (let i = 0; i <= W; i++) {
      const a = Math.PI * 2 * i / W;
      pos.push(t, a, phi); nor.push(0, 0, 1); lc.push(t, Math.cos(a), Math.sin(a)); occ.push(0);
      const r = rest.r0 + (rest.r1 - rest.r0) * t, cp = Math.cos(phi);
      area.push(Math.cos(a) * r * cp, t * rest.len + Math.sin(phi) * r, Math.sin(a) * r * cp);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < W; i++) {
    const a = j * (W + 1) + i, b = a + 1, c = a + W + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('lc', new THREE.Float32BufferAttribute(lc, 3));
  g.setAttribute('occ', new THREE.Float32BufferAttribute(occ, 1));
  g.setIndex(idx);
  g.userData.area = new THREE.Float32BufferAttribute(area, 3);
  return g;
}
/* 一本一本の毛：面積に合わせて根元をばらまく。並びは無作為なので、先頭だけ描けば軽くなる */
function hairGeometry(base, count) {
  const P = base.attributes.position, N = base.attributes.normal, L = base.attributes.lc, O = base.attributes.occ, A = base.userData.area, I = base.index.array;
  const nt = I.length / 3, area = new Float32Array(nt);
  const a = V(), b = V(), c = V(), e1 = V(), e2 = V();
  let sum = 0;
  for (let t = 0; t < nt; t++) {
    a.fromBufferAttribute(A, I[t * 3]); b.fromBufferAttribute(A, I[t * 3 + 1]); c.fromBufferAttribute(A, I[t * 3 + 2]);
    sum += e1.subVectors(b, a).cross(e2.subVectors(c, a)).length(); area[t] = sum;
  }
  const corners = [[0, -1], [0, 1], [.55, -.6], [.55, .6], [1, 0]];
  const pos = new Float32Array(count * 15), nor = new Float32Array(count * 15), lc = new Float32Array(count * 15), occ = new Float32Array(count * 5), sd = new Float32Array(count * 20);
  const idx = new Uint32Array(count * 9);
  for (let h = 0; h < count; h++) {
    const r = Math.random() * sum; let lo = 0, hi = nt - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (area[m] < r) lo = m + 1; else hi = m; }
    let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const i0 = I[lo * 3], i1 = I[lo * 3 + 1], i2 = I[lo * 3 + 2], w = 1 - u - v;
    const mix = (At, k) => At.array[i0 * At.itemSize + k] * w + At.array[i1 * At.itemSize + k] * u + At.array[i2 * At.itemSize + k] * v;
    const p = [mix(P, 0), mix(P, 1), mix(P, 2)], n = [mix(N, 0), mix(N, 1), mix(N, 2)], l = [mix(L, 0), mix(L, 1), mix(L, 2)], o = mix(O, 0);
    const r1 = Math.random(), r2 = Math.random();
    for (let k = 0; k < 5; k++) {
      const q = h * 5 + k;
      pos.set(p, q * 3); nor.set(n, q * 3); lc.set(l, q * 3); occ[q] = o; sd.set([corners[k][0], corners[k][1], r1, r2], q * 4);
    }
    const q = h * 5; idx.set([q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 2, q + 3, q + 4], h * 9);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('lc', new THREE.BufferAttribute(lc, 3));
  g.setAttribute('occ', new THREE.BufferAttribute(occ, 1));
  g.setAttribute('sd', new THREE.BufferAttribute(sd, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

/* ================= 原画を写したカメラ ================= */
const REF = { W: 2048, H: 2048, fov: 18, dist: 9.59, pitch: .12, cx: 970, floor: 1722, headYaw: -.17 };
const REF_AIM = V((1024 - REF.cx) / 674, (REF.floor - 1024) / 674, 0);
const refCam = new THREE.PerspectiveCamera(REF.fov, 1, .1, 100);
refCam.position.set(REF_AIM.x, REF_AIM.y + Math.sin(REF.pitch) * REF.dist, Math.cos(REF.pitch) * REF.dist);
refCam.lookAt(REF_AIM); refCam.updateMatrixWorld(); refCam.updateProjectionMatrix();
const refVP = new THREE.Matrix4().multiplyMatrices(refCam.projectionMatrix, refCam.matrixWorldInverse);
const headRest = new THREE.Matrix4().makeRotationY(REF.headYaw).setPosition(NECK.x + .05, NECK.y, NECK.z);
const bodyRest = new THREE.Matrix4().makeTranslation(BODY.c[0], BODY.c[1], BODY.c[2]);
/* 原画の画素を通る視線が、頭の表面に当たる位置（頭の座標） */
function pixToHead(px, py) {
  const dir = V(px / 1024 - 1, 1 - py / 1024, .5).unproject(refCam).sub(refCam.position).normalize();
  const inv = headRest.clone().invert(), o = refCam.position.clone().applyMatrix4(inv), d = dir.clone().transformDirection(inv), p = V();
  let best = null, bv = 1e9;
  for (let t = REF.dist - 1.6; t < REF.dist + .6; t += .003) {
    p.copy(d).multiplyScalar(t).add(o);
    const v = shapeVal(HEAD, p.x - HEAD.c[0], p.y - HEAD.c[1], p.z - HEAD.c[2]);
    if (v <= 1) return p.clone();
    if (v < bv) { bv = v; best = p.clone(); }
  }
  return best;
}
/* 頭の表面から lift だけ浮かせた点と、そこの向き */
function headSurface(p, lift, outN = V()) {
  const q = V(p.x - HEAD.c[0], p.y - HEAD.c[1], p.z - HEAD.c[2]);
  let lo = .3, hi = 2;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (shapeVal(HEAD, q.x * m, q.y * m, q.z * m) > 1) hi = m; else lo = m; }
  q.multiplyScalar(lo); surfNormal(HEAD, q, outN);
  return V(q.x + HEAD.c[0], q.y + HEAD.c[1], q.z + HEAD.c[2]).addScaledVector(outN, lift);
}
