// ================= cutting: real cross-section geometry with a displaced 3D crumb =================
const CRUMBN = {};
function crumbNormal(kind) {
  if (CRUMBN[kind]) return CRUMBN[kind];
  const N = TIER === 'low' ? 256 : 512;
  CRUMBN[kind] = makeMaps(N, (u, v, o) => {
    const [a] = worley(u * 40, v * 40, 40, 3), [b] = worley(u * 90, v * 90, 90, 9);
    const f = fbm(u * 60, v * 60, 3, 60, 60, 2);
    o.r = o.g = o.b = 1; o.h = 0.5 + 0.3 * smooth(0.0, 0.35, a) + 0.2 * smooth(0, 0.3, b) + 0.15 * (f - 0.5); o.ro = 0.9;
  }, { ns: 5 }).normal;
  return CRUMBN[kind];
}
// plane (unit n, offset d) in mesh-local space; returns {segs:[s0,t0,s1,t1,...], e1, e2, o}
function sectionSegments(geo, n, d) {
  const P = geo.attributes.position.array, idx = geo.index.array;
  const up = new THREE.Vector3(0, 1, 0), e2 = up.clone().sub(n.clone().multiplyScalar(n.dot(up))).normalize();
  if (e2.lengthSq() < 0.5) e2.set(0, 0, 1);
  const e1 = new THREE.Vector3().crossVectors(e2, n).normalize();
  const o = n.clone().multiplyScalar(d);
  const segs = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const dist = new Float32Array(3), pts = [];
  for (let t = 0; t < idx.length; t += 3) {
    A.fromArray(P, idx[t] * 3); B.fromArray(P, idx[t + 1] * 3); C.fromArray(P, idx[t + 2] * 3);
    const V = [A, B, C]; dist[0] = n.dot(A) - d; dist[1] = n.dot(B) - d; dist[2] = n.dot(C) - d;
    pts.length = 0;
    for (let e = 0; e < 3; e++) {
      const a = e, b = (e + 1) % 3, da = dist[a], db = dist[b];
      if ((da < 0) !== (db < 0)) { const s = da / (da - db); const p = V[a].clone().lerp(V[b], s).sub(o); pts.push(p.dot(e1), p.dot(e2)); }
    }
    if (pts.length === 4) segs.push(pts[0], pts[1], pts[2], pts[3]);
  }
  return { segs, e1, e2, o };
}
function crumbParams(rec) {
  // rec: { type, gluten, proof, spring, bake, done, layers }
  const B = BREADS[rec.type];
  const under = smooth(0.95, 0.55, rec.done), over = smooth(1.25, 1.7, rec.proof), weak = 1 - rec.gluten;
  return {
    type: rec.type, under, over, weak,
    crust: clamp(0.0012 + 0.0022 * Math.min(rec.bake, 1.6) * (rec.type === 'shokupan' ? 0.8 : 1), 0.001, 0.005),
    cell: rec.type === 'shokupan' ? 0.0014 * (1 + 0.5 * over + 0.3 * weak) : 0.0024 * (1 + 0.45 * over + 0.3 * weak),
    open: clamp(0.35 + 0.45 * smooth(0.3, 1.0, rec.proof) + 0.2 * rec.spring - 0.35 * under - 0.25 * weak, 0.1, 0.95),
    crumbCol: rec.type === 'shokupan' ? [0.985, 0.96, 0.9] : rec.type === 'croissant' ? [0.98, 0.9, 0.7] : [0.975, 0.93, 0.83],
    crustCol: mix3(B.gold, B.dark, clamp((rec.bake - 0.5) * 1.1)),
    layers: rec.layers || 27,
  };
}
// evaluate crumb at plane coords (s,t) given distance to edge, centroid-relative polar coords
function crumbAt(cp, s, t, dEdge, cs, ct, R, out) {
  let depth = 0, col, k = 1;
  const crust = cp.crust;
  if (cp.type === 'croissant') {
    // laminated honeycomb: concentric rolled layers, big open cells between thin golden walls
    const dx = s - cs, dy = (t - ct) * 1.1, r = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
    const spacing = R / (2.2 + cp.layers / 20);
    const warp = (fbm(s * 60, t * 60, 2, 0, 0, 3) - 0.5) * 0.8;
    const L = r / spacing + th / TAU + warp;
    const fr = L - Math.floor(L), layerWall = Math.exp(-Math.pow((Math.min(fr, 1 - fr)) / 0.06, 2));
    // big irregular alveoli strung along each layer
    const [c1, c2] = worley(L * 1.15, (th + Math.PI) * r / spacing * 0.75, 0, 5);
    const cellWall = smooth(0.07, 0.0, c2 - c1) * (0.6 + 0.4 * hash2(Math.floor(L), 3, 7));
    const solid = clamp(Math.max(layerWall, cellWall, smooth(R * 0.12, 0, r)));
    const pocket = Math.sqrt(Math.max(0, 1 - solid));
    depth = -pocket * 0.0065 * cp.open * (0.5 + 0.5 * smooth(0, R * 0.45, r)) * (1 - cp.under * 0.6);
    col = mix3(cp.crumbCol, [0.86, 0.66, 0.36], 0.35 * (1 - solid));
    k = 0.9 + 0.1 * solid;
  } else {
    const sc = cp.cell, st = 0.86;   // cells stretched upward by the rise
    const [a1, , id1] = worley(s / sc, t / (sc / st), 0, 11);
    const [a2, , id2] = worley(s / (sc * 2.6), t / (sc * 2.6 / st), 0, 29);
    const [a3] = worley(s / (sc * 0.45), t / (sc * 0.45 / st), 0, 41);
    const r1 = 0.22 + 0.3 * cp.open * id1, r2 = (0.15 + 0.25 * cp.open) * (id2 > 0.55 ? 1 : 0.2), r3 = 0.3;
    const h1 = a1 < r1 ? Math.sqrt(1 - Math.pow(a1 / r1, 2)) : 0;
    const h2 = a2 < r2 ? Math.sqrt(1 - Math.pow(a2 / r2, 2)) : 0;
    const h3 = a3 < r3 ? Math.sqrt(1 - Math.pow(a3 / r3, 2)) * 0.4 : 0;
    const hole = Math.max(h1 * 0.7, h2, h3);
    depth = -hole * sc * (cp.type === 'shokupan' ? 0.55 : 0.7) * (1 - cp.under * 0.7);
    // bigger irregular tunnels when over-proofed
    if (cp.over > 0.05) { const big = fbm(s * 60, t * 60, 3, 0, 0, 7); depth -= smooth(0.62, 0.75, big) * cp.over * 0.004; }
    depth += (fbm(s * 400, t * 400, 2, 0, 0, 1) - 0.5) * 0.00025;
    col = mix3(cp.crumbCol, [0.9, 0.8, 0.62], 0.35 * hole); k = 1 - 0.08 * hole;
  }
  // gummy, dense centre when under-baked
  if (cp.under > 0.02) { const c = smooth(R * 0.9, R * 0.1, Math.hypot(s - cs, t - ct)); col = mix3(col, [0.82, 0.76, 0.64], cp.under * c * 0.8); depth *= 1 - cp.under * c * 0.7; }
  // crust ring with a thin darker skin and a soft gradient into the crumb
  const cr = smooth(crust * 1.25, crust * 0.6, dEdge);
  if (cr > 0) { col = mix3(col, cp.crustCol, cr); depth = lerp(depth, 0.0002, cr); const skin = smooth(crust * 0.35, 0, dEdge); col = mix3(col, mix3(cp.crustCol, [0.2, 0.1, 0.04], 0.45), skin * 0.8); }
  const under = smooth(crust * 2.6, crust * 1.1, dEdge) * (1 - cr); col = mix3(col, mix3(col, cp.crustCol, 0.35), under * 0.6);
  out.depth = depth; out.col = col; out.k = k;
}
function buildCap(sec, cp, side) {
  const S = sec.segs, nS = S.length / 4;
  if (nS < 3) return null;
  let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9, cs = 0, ct = 0;
  for (let i = 0; i < S.length; i += 2) { s0 = Math.min(s0, S[i]); s1 = Math.max(s1, S[i]); t0 = Math.min(t0, S[i + 1]); t1 = Math.max(t1, S[i + 1]); cs += S[i]; ct += S[i + 1]; }
  cs /= S.length / 2; ct /= S.length / 2;
  const R = Math.max(s1 - s0, t1 - t0) * 0.5;
  const h = Math.max(TIER === 'low' ? 0.0007 : TIER === 'medium' ? 0.0005 : 0.00038, R * 2 / (TIER === 'low' ? 110 : TIER === 'medium' ? 160 : 230));
  const nx = Math.ceil((s1 - s0) / h) + 3, ny = Math.ceil((t1 - t0) / h) + 3;
  const ox = s0 - h, oy = t0 - h, NV2 = nx * ny;
  const inside = new Uint8Array(NV2), near = new Float32Array(NV2 * 2), dist = new Float32Array(NV2);
  // bucket segments by row for fast inside tests
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = ox + i * h, y = oy + j * h;
    let c = 0, best = 1e9, bx = x, by = y;
    for (let q = 0; q < S.length; q += 4) {
      const ax = S[q], ay = S[q + 1], bxx = S[q + 2], byy = S[q + 3];
      if ((ay > y) !== (byy > y)) { const xi = ax + (y - ay) / (byy - ay) * (bxx - ax); if (xi > x) c++; }
      const vx = bxx - ax, vy = byy - ay, L2 = vx * vx + vy * vy || 1e-12; let tt = ((x - ax) * vx + (y - ay) * vy) / L2; tt = tt < 0 ? 0 : tt > 1 ? 1 : tt;
      const px = ax + vx * tt, py = ay + vy * tt, dd = (px - x) * (px - x) + (py - y) * (py - y);
      if (dd < best) { best = dd; bx = px; by = py; }
    }
    inside[k] = c & 1; dist[k] = Math.sqrt(best); near[k * 2] = bx; near[k * 2 + 1] = by;
  }
  const pos = new Float32Array(NV2 * 3), col = new Float32Array(NV2 * 3), uv = new Float32Array(NV2 * 2), used = new Uint8Array(NV2);
  const idx = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    const n1 = inside[a] + inside[b] + inside[c], n2 = inside[b] + inside[d] + inside[c];
    if (n1 >= 1) { idx.push(a, b, c); used[a] = used[b] = used[c] = 1; }
    if (n2 >= 1) { idx.push(b, d, c); used[b] = used[d] = used[c] = 1; }
  }
  const out = {};
  for (let k = 0; k < NV2; k++) {
    if (!used[k]) continue;
    const i = k % nx, j = (k / nx) | 0;
    let x = ox + i * h, y = oy + j * h, de = dist[k];
    if (!inside[k]) { x = near[k * 2]; y = near[k * 2 + 1]; de = 0; }
    crumbAt(cp, x, y, de, cs, ct, R, out);
    const z = inside[k] ? out.depth : 0;
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    const lc = lin3(out.col); const ao = 1 - (cp.type === 'croissant' ? 0.62 : 0.3) * smooth(0, cp.type === 'croissant' ? -0.005 : -0.003, z);
    col[k * 3] = lc[0] * out.k * ao; col[k * 3 + 1] = lc[1] * out.k * ao; col[k * 3 + 2] = lc[2] * out.k * ao;
    uv[k * 2] = x * 30; uv[k * 2 + 1] = y * 30;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // map plane coords -> mesh-local: p = o + e1*s + e2*t + n*z*side
  const n = sec.e1.clone().cross(sec.e2).normalize(); // = plane normal
  const m = new THREE.Matrix4().makeBasis(sec.e1, sec.e2, n.clone().multiplyScalar(1)).setPosition(sec.o);
  if (side < 0) { const flipZ = new THREE.Matrix4().makeScale(1, 1, -1); g.applyMatrix4(flipZ); const id = g.index.array; for (let t = 0; t < id.length; t += 3) { const tmp = id[t + 1]; id[t + 1] = id[t + 2]; id[t + 2] = tmp; } g.index.needsUpdate = true; g.computeVertexNormals(); }
  g.applyMatrix4(m);
  return g;
}
