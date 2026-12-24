/* ================= シマエナガの形と羽毛。模型も模様もすべて式でつくる ================= */
const BH = .66;                                   // 体の中心の高さ（足もとが 0）
const BR = [.69, .612, .655];                      // まんまるの体の半径（横・縦の半分・奥ゆき）
/* 原画の輪郭を測った横顔の線：[太さ, 高さ]（高さ 0 が底、1 がてっぺん） */
const PROF = [[0, 0], [.36, .006], [.60, .032], [.73, .078], [.82, .125], [.895, .18], [.95, .24], [.99, .31], [1, .39], [.985, .47], [.94, .56], [.865, .65], [.765, .735], [.635, .82], [.47, .90], [.27, .965], [0, 1]];
function rAt(h) { let k = 1; while (k < PROF.length - 1 && PROF[k][1] < h) k++; const a = PROF[k - 1], b = PROF[k]; return lerp(a[0], b[0], clamp((h - a[1]) / (b[1] - a[1]), 0, 1)); }
/* 体の中心からの位置 v を、高さはそのままに、体の表面へのせる */
function onBody(v) {
  const r = Math.max(.05, rAt(v.y / (2 * BR[1]) + .5)), q = Math.hypot(v.x / (BR[0] * r), v.z / (BR[2] * r));
  if (q > 1e-4) { v.x /= q; v.z /= q; }
  return v;
}
function paint(g, lcFn) {
  const p = g.attributes.position, lc = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); lcFn(v).toArray(lc, i * 3); }
  g.setAttribute('lc', new THREE.BufferAttribute(lc, 3)); return g;
}
const unit = (w, h) => new THREE.SphereGeometry(1, w, h);
function bodyGeometry() {
  const g = unit(96, 80), p = g.attributes.position;
  const line = new THREE.SplineCurve(PROF.map(a => new THREE.Vector2(a[0], a[1]))), q = new THREE.Vector2();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rho = Math.hypot(x, z);
    line.getPointAt(clamp(Math.asin(clamp(y, -1, 1)) / Math.PI + .5, 0, 1), q);
    const r = rho > 1e-5 ? Math.max(0, q.x) / rho : 0;
    p.setXYZ(i, x * r * BR[0], (q.y - .5) * 2 * BR[1], z * r * BR[2]);
  }
  g.computeVertexNormals(); fixSeam(g);
  return paint(g, v => v.set(v.x / BR[0], v.y / BR[1], v.z / BR[2]));
}
/* 球の継ぎ目で法線が割れないようにする */
function fixSeam(g) {
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), k = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i++) { const key = k(i), a = m.get(key) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); m.set(key, a); }
  for (let i = 0; i < p.count; i++) { const a = m.get(k(i)), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
}
/* つばさ：付け根が原点、-z へのびる、ぷっくりした丸いひれ形 */
function wingGeometry(s) {             // s: 右 +1、左 -1。たたんだとき体に沿い、先だけ少し外へ出る
  const g = unit(40, 28), p = g.attributes.position, L = .71;   // hug：体に沿う曲がり（ひろげると 0）
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (1 - z) / 2;    // t: 0 付け根 → 1 先
    const w = .215 * (1 - .28 * t * t) * (.7 + .3 * smooth(0, .3, t));
    p.setXYZ(i, x * .092 * (1 - .22 * t), y * w - .035 * t * t, -t * L);
  }
  g.computeVertexNormals(); fixSeam(g);
  const raw = unit(40, 28).attributes.position, hugA = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const t = -p.getZ(i) / L, bz = .17 + p.getZ(i), surf = .675 * Math.sqrt(Math.max(0, 1 - (bz / .64) ** 2));
    hugA[i] = s * (Math.max(.2, lerp(surf + .035, .772, smooth(.22, .9, t))) - .70);
  }
  g.setAttribute('hug', new THREE.BufferAttribute(hugA, 1));
  let k = 0; return paint(g, v => { const i = k++; return v.set(raw.getX(i), v.y / .215, -v.z / L); });
}
/* 尾：短くて太い、先の丸いしっぽ。上がこげ茶、下が白 */
function tailGeometry() {
  const g = unit(32, 40), p = g.attributes.position, L = 1.12, lc = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (1 - z) / 2;
    const r = Math.sqrt(x * x + y * y), k = r > 1e-4 ? 1 / r : 0;           // 断面の丸みを保ったまま、幅をそろえる
    const prof = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 6)), .5);
    const w = (.102 + .026 * t) * prof;
    p.setXYZ(i, x * k * w, y * k * w * .9, -t * L);
    lc.push(x * k, y * k, t);
  }
  g.computeVertexNormals(); fixSeam(g);
  g.setAttribute('lc', new THREE.Float32BufferAttribute(lc, 3)); return g;
}

/* 一本ずつの羽毛。面積に比例して根もとを選ぶ */
let seed = 20261224;
const srand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function hairGeometry(surf, count, part) {
  const H = surf.attributes.hug?.array, hug = new Float32Array(count * 5), P = surf.attributes.position.array, N = surf.attributes.normal.array, L = surf.attributes.lc.array, I = surf.index.array;
  const tri = I.length / 3, acc = new Float32Array(tri), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let total = 0;
  for (let t = 0; t < tri; t++) { a.fromArray(P, I[t * 3] * 3); b.fromArray(P, I[t * 3 + 1] * 3); c.fromArray(P, I[t * 3 + 2] * 3); total += b.sub(a).cross(c.sub(a)).length(); acc[t] = total; }
  const V = 5, pos = new Float32Array(count * V * 3), nor = new Float32Array(count * V * 3), lc = new Float32Array(count * V * 3),
    off = new Float32Array(count * V * 3), str = new Float32Array(count * V * 3), idx = new Uint32Array(count * 9);
  const p = new THREE.Vector3(), n = new THREE.Vector3(), l = new THREE.Vector3(), f = new THREE.Vector3(), d = new THREE.Vector3(), r = new THREE.Vector3(), mid = new THREE.Vector3(), tip = new THREE.Vector3();
  for (let h = 0; h < count; h++) {
    const x = srand() * total; let lo = 0, hi = tri - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (acc[m] < x) lo = m + 1; else hi = m; }
    const i0 = I[lo * 3], i1 = I[lo * 3 + 1], i2 = I[lo * 3 + 2];
    let u = srand(), v = srand(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;
    const mix3 = (A, o) => o.set(A[i0 * 3] * w + A[i1 * 3] * u + A[i2 * 3] * v, A[i0 * 3 + 1] * w + A[i1 * 3 + 1] * u + A[i2 * 3 + 1] * v, A[i0 * 3 + 2] * w + A[i1 * 3 + 2] * u + A[i2 * 3 + 2] * v);
    mix3(P, p); mix3(N, n).normalize(); mix3(L, l);
    let len, lift;
    if (part === 0) {                              // 体：くちばしから外へ、下と後ろへ流れる
      f.set(p.x * .3, -.8, -.55);
      const dn = Math.hypot(p.x, p.y, p.z - BR[2]), k = 1 - smooth(.12, .55, dn);
      if (k > 0) f.normalize().lerp(d.set(p.x, p.y, p.z - BR[2]).normalize(), k);
      len = .064 * lerp(.5, 1, smooth(.08, .5, dn)) * (p.y < -.25 ? 1.15 : 1); lift = .8;
    } else { f.set(0, part === 1 ? -.12 : 0, -1); len = part === 1 ? .036 : .045; lift = 1.05; }
    f.addScaledVector(n, -f.dot(n)); if (f.lengthSq() < 1e-6) f.set(1, 0, 0); f.normalize();
    r.set(srand() - .5, srand() - .5, srand() - .5); f.addScaledVector(r, part ? .28 : .6); f.addScaledVector(n, -f.dot(n)).normalize();
    lift *= part ? .9 + .2 * srand() : .6 + .75 * srand();
    d.copy(n).multiplyScalar(Math.cos(lift)).addScaledVector(f, Math.sin(lift)).normalize();
    len *= .65 + .7 * srand();
    mid.copy(d).multiplyScalar(len * .55); r.copy(d).addScaledVector(f, .5); if (!part) r.y -= .3; tip.copy(mid).addScaledVector(r.normalize(), len * .45);
    const wid = .7 + .6 * srand(), rnd = srand();
    for (let k = 0; k < V; k++) {
      const q = h * V + k, T = k < 2 ? 0 : k < 4 ? .55 : 1, side = k === 4 ? 0 : (k % 2 ? 1 : -1) * wid * (T ? .7 : 1);
      p.toArray(pos, q * 3); n.toArray(nor, q * 3); l.toArray(lc, q * 3);
      if (k >= 2) (k < 4 ? mid : tip).toArray(off, q * 3);
      hug[q] = H ? H[i0] * w + H[i1] * u + H[i2] * v : 0; str[q * 3] = T; str[q * 3 + 1] = side; str[q * 3 + 2] = rnd;
    }
    const q = h * V; idx.set([q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 2, q + 3, q + 4], h * 9);
  }
  const g = new THREE.BufferGeometry(), set = (k, arr) => g.setAttribute(k, new THREE.BufferAttribute(arr, 3));
  set('position', pos); set('normal', nor); set('lc', lc); set('aOff', off); set('aStr', str); g.setAttribute('hug', new THREE.BufferAttribute(hug, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.userData.n = count;
  return g;
}
