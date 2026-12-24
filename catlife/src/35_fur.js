/* ================= 一本ずつの毛を生やす。全員で同じ形を使い、向きや長さは 1 本ごとに変える ================= */
let seed = 20261224;
const srand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* surf：partGeometry / tailGeometry の面。面積に比例して根もとを選ぶ */
function hairGeometry(surf, kind, count) {
  const P = surf.attributes.position.array, N = surf.attributes.normal.array, L = surf.attributes.lc.array,
    O = surf.attributes.occ.array, OA = surf.attributes.occArm.array, S = surf.attributes.sAxis.array, I = surf.index.array;
  const tri = I.length / 3, acc = new Float32Array(tri);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const at = (i, v, out) => {   // しっぽは、まっすぐにした形で面積を測る
    out.fromArray(P, i * 3); if (kind === 4) out.set(out.x, out.y + S[i] * 2.2, out.z); return v ? out : out;
  };
  let total = 0;
  for (let t = 0; t < tri; t++) {
    at(I[t * 3], 0, a); at(I[t * 3 + 1], 0, b); at(I[t * 3 + 2], 0, c);
    total += b.sub(a).cross(c.sub(a)).length(); acc[t] = total;
  }
  const n = count, V = 5;
  const pos = new Float32Array(n * V * 3), nor = new Float32Array(n * V * 3), lc = new Float32Array(n * V * 3),
    off = new Float32Array(n * V * 3), tan = new Float32Array(n * V * 3), str = new Float32Array(n * V * 3),
    occ = new Float32Array(n * V), occArm = new Float32Array(n * V), sAx = new Float32Array(n * V), idx = new Uint32Array(n * 9);
  const nose = new THREE.Vector3(0, NOSE_Y - BODY.c[1], 1.1);
  const p = new THREE.Vector3(), nn = new THREE.Vector3(), f = new THREE.Vector3(), d = new THREE.Vector3(), d2 = new THREE.Vector3(), mid = new THREE.Vector3(), tip = new THREE.Vector3(), r = new THREE.Vector3(), l = new THREE.Vector3();
  for (let h = 0; h < n; h++) {
    const x = srand() * total; let lo = 0, hi = tri - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (acc[m] < x) lo = m + 1; else hi = m; }
    const i0 = I[lo * 3], i1 = I[lo * 3 + 1], i2 = I[lo * 3 + 2];
    let u = srand(), v = srand(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;
    const mix3 = (arr, out) => out.set(arr[i0 * 3] * w + arr[i1 * 3] * u + arr[i2 * 3] * v, arr[i0 * 3 + 1] * w + arr[i1 * 3 + 1] * u + arr[i2 * 3 + 1] * v, arr[i0 * 3 + 2] * w + arr[i1 * 3 + 2] * u + arr[i2 * 3 + 2] * v);
    mix3(P, p); mix3(N, nn).normalize(); mix3(L, l);
    const oc = O[i0] * w + O[i1] * u + O[i2] * v, oa = OA[i0] * w + OA[i1] * u + OA[i2] * v, sx = S[i0] * w + S[i1] * u + S[i2] * v;
    /* 毛の流れ：体は下と後ろへ、顔は鼻から外へ、しっぽは先へ */
    let len = .064, lift = .86;
    if (kind === 4) { f.set(0, 1, 0); len = .135; lift = .85; }
    else {
      f.set(p.x * .25, -1, -.38);
      if (kind === 0) {
        const dn = p.distanceTo(nose), k = 1 - smooth(.3, 1.05, dn);
        if (k > 0) { d.subVectors(p, nose).normalize(); f.normalize().lerp(d, k); }
        len *= lerp(1, .5, 1 - smooth(.15, .75, dn));
        if (p.z > .35 && p.y < .25) len *= 1.22;                       // おなかとほっぺは、ふんわり長め
        if (p.z < -.4) len *= 1.12;
      } else if (kind === 1) { f.set(p.x * .4, 1, 0); len = .036; lift = .8; }
      else { len = .055; f.set(0, -.2, 1); }
    }
    f.addScaledVector(nn, -f.dot(nn)); if (f.lengthSq() < 1e-6) f.set(1, 0, 0); f.normalize();
    r.set(srand() - .5, srand() - .5, srand() - .5);
    f.addScaledVector(r, .7); f.addScaledVector(nn, -f.dot(nn)).normalize();
    lift *= .55 + .85 * srand();
    d.copy(nn).multiplyScalar(Math.cos(lift)).addScaledVector(f, Math.sin(lift)).normalize();
    len *= .62 + .72 * srand(); if (srand() < .04) len *= 1.45;        // ところどころ、長い毛
    d2.copy(d).addScaledVector(f, .45); if (kind !== 4) d2.y -= .35; d2.normalize();
    mid.copy(d).multiplyScalar(len * .55); tip.copy(mid).addScaledVector(d2, len * .45);
    const wid = (.72 + .56 * srand()), rnd = srand();
    for (let k = 0; k < V; k++) {
      const q = h * V + k, T = k < 2 ? 0 : k < 4 ? .55 : 1, side = k === 4 ? 0 : (k % 2 ? 1 : -1) * wid * (T ? .72 : 1);
      p.toArray(pos, q * 3); nn.toArray(nor, q * 3); l.toArray(lc, q * 3);
      const o = k < 2 ? null : k < 4 ? mid : tip;
      if (o) o.toArray(off, q * 3);
      (k < 2 ? d : d2).toArray(tan, q * 3);
      str[q * 3] = T; str[q * 3 + 1] = side; str[q * 3 + 2] = rnd; occ[q] = oc; occArm[q] = oa; sAx[q] = sx;
    }
    const q = h * V;
    idx.set([q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 2, q + 3, q + 4], h * 9);
  }
  const g = new THREE.BufferGeometry();
  const set = (name, arr, s) => g.setAttribute(name, new THREE.BufferAttribute(arr, s));
  set('position', pos, 3); set('normal', nor, 3); set('lc', lc, 3); set('aOff', off, 3); set('aTan', tan, 3); set('aStr', str, 3);
  set('occ', occ, 1); set('occArm', occArm, 1); set('sAxis', sAx, 1);
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.userData.n = n;
  return g;
}
