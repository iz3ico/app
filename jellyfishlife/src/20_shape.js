/* ================= クラゲの形：断面の曲線を一周させて作る（中のからだ・外のかさ・ひだ・口腕・触手） ================= */
/* 断面 [半径, 高さ]。上から下へ */
const P_INNER = [[0, .575], [.26, .555], [.50, .465], [.68, .315], [.80, .120], [.84, -.085], [.805, -.285], [.70, -.420], [.55, -.500], [.30, -.545], [0, -.555]];
const P_OUTER = [[0, .815], [.30, .782], [.57, .668], [.79, .478], [.935, .235], [1.0, -.045], [.985, -.270], [.910, -.425], [.800, -.510], [.690, -.522], [.615, -.475]];
const ZS = .92;                                   // 前後は少しうすい
function spline(pts, n) {
  const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1])));
  return c.getPoints(n).map(v => [Math.max(0, v.x), v.y]);
}
/* 面の網目。fn(u, v) が点を返す。u はひと周り */
function gridGeo(nu, nv, fn, wrap, extra) {
  const pos = [], idx = [], ex = {};
  const cols = wrap ? nu : nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
    pos.push(...fn(i / nu, j / nv));
    if (extra) { const e = extra(i / nu, j / nv); for (const k in e) (ex[k] ||= []).push(e[k]); }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * cols + i, b = j * cols + (i + 1) % cols, c = a + cols, d = b + cols;
    idx.push(a, b, c, b, d, c);
  }
  const attrs = {}; for (const k in ex) attrs[k] = [ex[k], 1];
  return makeGeo(pos, idx, null, attrs);
}
function latheGeo(profile, nu, mod) {
  const pts = spline(profile, 56);
  return gridGeo(nu, pts.length - 1, (u, v) => {
    const [r0, y0] = pts[Math.round(v * (pts.length - 1))], a = u * Math.PI * 2;
    const [r, y] = mod ? mod(r0, y0, a) : [r0, y0];
    return [Math.sin(a) * r, y, Math.cos(a) * r * ZS];
  }, true);
}
/* 中のからだの、正面の表面の位置（目の置き場所） */
function innerZ(x, y) {
  const pts = spline(P_INNER, 200); let r = 0;
  for (const [pr, py] of pts) if (Math.abs(py - y) < .02) r = Math.max(r, pr);
  return Math.sqrt(Math.max(0, r * r - x * x)) * ZS;
}
/* 根もとのひだ（ひらひらのすそ） */
function frillGeo(r0, y0, r1, y1, waves, amp, ph) {
  return gridGeo(144, 7, (u, v) => {
    const a = u * Math.PI * 2, w = Math.sin(a * waves + ph), s = Math.pow(v, 1.3);
    const r = lerp(r0, r1, Math.sin(v * Math.PI * .5)) + w * amp * .75 * s;
    const y = lerp(y0, y1, v) + Math.cos(a * waves + ph) * .022 * v + Math.abs(Math.sin(a * waves * .5 + ph * .5)) * -.055 * s;
    return [Math.sin(a) * r, y, Math.cos(a) * r * ZS];
  }, true, (u, v) => ({ aT: v }));
}
/* 口腕：波うつ、ぽってりしたリボン。ふちに丸い縁どり */
function armPieces(spec, seed) {
  const { a, len, wid, out, curl } = spec, R = seeded(seed), ph = R(0, 6.28);
  const root = V3(Math.sin(a) * .20, -.50, Math.cos(a) * .20 * ZS);
  const dirO = V3(Math.sin(a), 0, Math.cos(a)), side = V3(Math.cos(a), 0, -Math.sin(a));
  const center = t => root.clone()
    .addScaledVector(dirO, out * t + Math.sin(t * 7.2 + ph) * .075 * t)
    .addScaledVector(side, curl * t * t + Math.sin(t * 8.4 + ph * 1.7) * .085 * t).setY(root.y - len * t);
  const width = t => wid * (.55 + .75 * Math.sin(Math.PI * clamp(.10 + t * .80, 0, 1))) * (1 - smooth(.86, 1.0, t) * .72);
  const point = (t, s) => {
    const c = center(t), w = width(t);
    const tw = Math.sin(t * 4.3 + ph) * .9;                                  // ねじれ
    const ax = side.clone().multiplyScalar(Math.cos(tw)).addScaledVector(dirO, Math.sin(tw));
    const nr = dirO.clone().multiplyScalar(Math.cos(tw)).addScaledVector(side, -Math.sin(tw));
    const ruffle = Math.sin(t * 25 + s * 1.3 + ph) * .060 * Math.abs(s) * Math.min(1, t * 3);
    return c.addScaledVector(ax, s * w * (1 + .16 * Math.sin(t * 21 + ph + (s > 0 ? 0 : 2.2)))).addScaledVector(nr, ruffle + Math.cos(s * Math.PI * .5) * .030);
  };
  const sheet = gridGeo(10, 44, (u, v) => point(v, u * 2 - 1).toArray(), false, (u, v) => ({ aT: v, aS: u * 2 - 1, aPh: ph }));
  const rim = [-1, 1].map(s => tubeGeo(t => point(t, s), 44, t => .034 * (1 - t * .22), ph, .85 * s));
  const tip = tubeGeo(k => point(.985, k * 2 - 1), 10, () => .022, ph, 1, .985);
  return [sheet, ...rim, tip];
}
/* 太さの変わる丸い管。path(t) が中心、rad(t) が太さ */
function tubeGeo(path, seg, rad, ph, aS, fixT) {
  const sides = 8, P = [], N = V3(), B = V3(), T = V3(), up = V3(0, 0, 1);
  for (let j = 0; j <= seg; j++) {
    const t = j / seg; T.subVectors(path(Math.min(1, t + .01)), path(Math.max(0, t - .01))).normalize();
    N.crossVectors(T, Math.abs(T.z) > .9 ? V3(1, 0, 0) : up).normalize(); B.crossVectors(T, N);
    P.push({ c: path(t), n: N.clone(), b: B.clone(), t });
  }
  /* 先を丸くとじる */
  const last = P[seg], r1 = rad(1); T.subVectors(path(1), path(.99)).normalize();
  for (let k = 1; k <= 3; k++) { const q = k / 3 * Math.PI / 2; P.push({ c: last.c.clone().addScaledVector(T, Math.sin(q) * r1), n: last.n, b: last.b, t: 1, s: Math.cos(q) + .02 }); }
  return gridGeo(sides, P.length - 1, (u, v) => {
    const q = P[Math.round(v * (P.length - 1))], a = u * Math.PI * 2, r = rad(q.t) * (q.s ?? 1);
    return [q.c.x + (q.n.x * Math.cos(a) + q.b.x * Math.sin(a)) * r, q.c.y + (q.n.y * Math.cos(a) + q.b.y * Math.sin(a)) * r, q.c.z + (q.n.z * Math.cos(a) + q.b.z * Math.sin(a)) * r];
  }, true, (u, v) => ({ aT: fixT ?? P[Math.round(v * (P.length - 1))].t, aS, aPh: ph }));
}
/* 細い触手：すその横から外へのびて、先がくるんと丸まる */
function tentacleGeo(spec, seed) {
  const R = seeded(seed), ph = R(0, 6.28);
  const { x, z, dx, len } = spec;
  const c = new THREE.CatmullRomCurve3([
    V3(x, -.50, z), V3(x + dx * .26, -.50 - len * .22, z * 1.05), V3(x + dx * .30, -.50 - len * .52, z * 1.1),
    V3(x + dx * .62, -.50 - len * .78, z * 1.1), V3(x + dx * .98, -.50 - len * .86, z * 1.1), V3(x + dx * 1.08, -.50 - len * .70, z * 1.1),
  ]);
  return tubeGeo(t => { const p = c.getPoint(t); p.x += Math.sin(t * 9 + ph) * .035 * t; p.z += Math.cos(t * 8 + ph) * .035 * t; return p; }, 40, t => .052 - t * .010, ph, 0);
}
/* いくつかの網目を一つに */
function mergeGeo(list) {
  const pos = [], idx = [], at = {}; let base = 0;
  const nrm = [];
  for (const g of list) {
    pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array);
    for (const k of ['aT', 'aS', 'aPh']) (at[k] ||= []).push(...(g.attributes[k]?.array ?? new Array(g.attributes.position.count).fill(0)));
    for (const i of g.index.array) idx.push(i + base);
    base += g.attributes.position.count; g.dispose();
  }
  return makeGeo(pos, idx, nrm, { aT: [at.aT, 1], aS: [at.aS, 1], aPh: [at.aPh, 1] });
}
/* ひと周りの継ぎ目や先端の法線をそろえる */
function smoothNormals(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, map = new Map(), key = i => p.getX(i).toFixed(4) + ',' + p.getY(i).toFixed(4) + ',' + p.getZ(i).toFixed(4);
  for (let i = 0; i < p.count; i++) { const k = key(i), v = map.get(k) || V3(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); map.set(k, v); }
  for (let i = 0; i < p.count; i++) { const v = map.get(key(i)).clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
/* 曲面の向きが内向きなら裏返す（かさやひだが正しく光るように） */
function outward(g) {
  const p = g.attributes.position, n = g.attributes.normal; let s = 0;
  for (let i = 0; i < p.count; i++) s += p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i);
  if (s < 0) { const id = g.index.array; for (let i = 0; i < id.length; i += 3) { const t = id[i + 1]; id[i + 1] = id[i + 2]; id[i + 2] = t; } g.computeVertexNormals(); }
  return smoothNormals(g);
}
