/* ================= ウーパールーパーの形（すべてコードで作る） ================= */
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };
function sdEll(x, y, z, rx, ry, rz) {
  const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k0 * (k0 - 1) / (k1 || 1e-6);
}
function sdCap(x, y, z, ax, ay, az, bx, by, bz, ra, rb) {
  const pax = x - ax, pay = y - ay, paz = z - az, bax = bx - ax, bay = by - ay, baz = bz - az;
  const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - lerp(ra, rb, h);
}
function sdGrad(f, x, y, z, out) {
  const e = .002;
  return out.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
}
function makeGeo(pos, nor, idx, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  for (const [k, [a, s]] of Object.entries(extra)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  if (idx) g.setIndex(idx);
  if (!nor) g.computeVertexNormals();
  return g;
}


/* ================= フグの形：ふだんの形と、ふくらんだ形の 2 つを、同じ点の並びで作る ================= */
/* 前は +Z、体の中心が原点 */
function puffNormalSDF(x, y, z) {
  let d = sdEll(x, y - .01, z - .04, .90, .705, .94);
  d = smin(d, sdEll(x, y + .11, z - .1, .875, .635, .82), .24);            // おなか
  d = smin(d, sdEll(Math.abs(x) - .3, y + .08, z - .3, .6, .5, .6), .24);  // ほっぺ
  d = smin(d, sdEll(x, y - .02, z + .93, .33, .30, .44), .34);            // 尾の付け根
  return d;
}
function puffBigSDF(x, y, z) {
  let d = sdEll(x, y, z, 1.33, 1.205, 1.25);
  d = smin(d, sdEll(x, y - .02, z + 1.16, .30, .26, .22), .22);
  return d;
}
/* 中心から dir の向きへ進んで、表面に当たるところ */
function surfAt(f, d) {
  let lo = 0, hi = 2.4;
  for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (f(d.x * m, d.y * m, d.z * m) < 0) lo = m; else hi = m; }
  const p = d.clone().multiplyScalar(lo);
  return { p, n: sdGrad(f, p.x, p.y, p.z, V3()) };
}
/* 顔やひれの取りつけ位置：ふだん (A) と、ふくらんだとき (B) */
function anchor(dirA, dirB = dirA) {
  const A = surfAt(puffNormalSDF, V3(...dirA).normalize()), B = surfAt(puffBigSDF, V3(...dirB).normalize());
  return { p: A.p, n: A.n, pB: B.p, nB: B.n };
}
const ANCH = {};
function buildAnchors() {
  ANCH.eye = [-1, 1].map(s => anchor([s * .50, .29, .81], [s * .36, .56, .75]));
  ANCH.mouth = anchor([0, .12, 1], [0, .515, .857]);
  ANCH.pec = [-1, 1].map(s => anchor([s * .93, -.14, .10], [s * .97, .06, .2]));
  ANCH.tail = anchor([0, .02, -1], [0, .02, -1]);
  ANCH.tailSide = [-1, 1].map(s => anchor([0, .02, -1], [s * .80, -.20, -.56]));   // ふくらむと、尾びれは横からのぞく
  ANCH.dor = anchor([0, .80, -.60], [0, .84, -.54]);
  ANCH.anal = anchor([0, -.66, -.75], [0, -.66, -.75]);
}

/* 体＋ちいさなとげ。とげは、ふだんは肌の中にしまわれている */
function buildBodyGeo() {
  const ico = new THREE.IcosahedronGeometry(1, LITE ? 18 : 28), ip = ico.attributes.position;
  const map = new Map(), pos = [], nor = [], posB = [], norB = [], sp = [], idx = [];
  const d = V3();
  for (let i = 0; i < ip.count; i++) {
    const key = Math.round(ip.getX(i) * 8192) + ',' + Math.round(ip.getY(i) * 8192) + ',' + Math.round(ip.getZ(i) * 8192);
    if (!map.has(key)) {
      map.set(key, pos.length / 3);
      d.fromBufferAttribute(ip, i).normalize();
      const A = surfAt(puffNormalSDF, d), B = surfAt(puffBigSDF, d);
      pos.push(A.p.x, A.p.y, A.p.z); nor.push(A.n.x, A.n.y, A.n.z);
      posB.push(B.p.x, B.p.y, B.p.z); norB.push(B.n.x, B.n.y, B.n.z); sp.push(0);
    }
    idx.push(map.get(key));
  }
  ico.dispose();
  const N = 200, gold = Math.PI * (3 - Math.sqrt(5)), R = seeded(7);
  const face = [...ANCH.eye, ANCH.mouth].map(a => a.pB.clone().normalize());
  const fins = [...ANCH.pec, ANCH.tail, ANCH.dor, ANCH.anal].map(a => a.pB.clone().normalize());
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * gold;
    d.set(Math.cos(a) * r + R(-.05, .05), y + R(-.05, .05), Math.sin(a) * r + R(-.05, .05)).normalize();
    if (face.some(f => f.distanceTo(d) < .34) || fins.some(f => f.distanceTo(d) < .26)) continue;
    if (d.z > .66 && d.y > 0) continue;
    const A = surfAt(puffNormalSDF, d), B = surfAt(puffBigSDF, d);
    const base = pos.length / 3, t1 = V3(0, 1, 0).cross(B.n); if (t1.lengthSq() < 1e-4) t1.set(1, 0, 0); t1.normalize();
    const t2 = B.n.clone().cross(t1), len = R(.095, .135), rad = .037, sides = 5;
    const hide = A.p.clone().addScaledVector(A.n, -.03);
    const tipDir = B.n.clone().add(V3(0, 0, -.18)).normalize();
    for (let j = 0; j <= sides; j++) {
      const q = j / sides * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), tip = j === sides;
      const o = t1.clone().multiplyScalar(c).addScaledVector(t2, s);
      const pb = tip ? B.p.clone().addScaledVector(tipDir, len) : B.p.clone().addScaledVector(o, rad).addScaledVector(B.n, -.008);
      const nb = tip ? tipDir : o.clone().addScaledVector(B.n, .9).normalize();
      pos.push(hide.x, hide.y, hide.z); nor.push(A.n.x, A.n.y, A.n.z);
      posB.push(pb.x, pb.y, pb.z); norB.push(nb.x, nb.y, nb.z); sp.push(tip ? 1 : .35);
    }
    for (let j = 0; j < sides; j++) idx.push(base + j, base + (j + 1) % sides, base + sides);
  }
  return makeGeo(pos, nor, idx, { posB: [posB, 3], norB: [norB, 3], sp: [sp, 1] });
}

/* ひれ：扇の形。原点が付け根、+X の向きにひろがる（XY 面） */
function buildFinGeo(spread, len, round) {
  const NA = 28, NR = 8, pos = [], fr = [], fa = [], idx = [];
  for (let i = 0; i <= NA; i++) {
    const k = i / NA, a = lerp(-spread, spread, k), e = Math.abs(2 * k - 1);
    const R = len * (1 - round * Math.pow(e, 3)) * (1 + .035 * Math.abs(Math.sin(k * Math.PI * 7)));
    for (let j = 0; j <= NR; j++) {
      const r = j / NR, rr = .03 + r * R;
      pos.push(Math.cos(a) * rr - .06, Math.sin(a) * rr, Math.sin(k * Math.PI) * .045 * r + Math.sin(k * Math.PI * 7) * .007 * r);
      fr.push(r); fa.push(k);
    }
  }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + 1, c = a + NR + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  return makeGeo(pos, null, idx, { fr: [fr, 1], fa: [fa, 1] });
}

/* 曲線にそった管（口の線・とじた目） */
function tube(pts, radius, seg, sides, out) {
  const curve = new THREE.CatmullRomCurve3(pts), fr = curve.computeFrenetFrames(seg, false), base = out.pos.length / 3;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPointAt(t), r = radius(t);
    for (let j = 0; j < sides; j++) {
      const a = j / sides * Math.PI * 2, n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
      out.pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); out.nor.push(n.x, n.y, n.z);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) {
    const a = base + i * sides + j, b = base + i * sides + (j + 1) % sides, c = a + sides, d = b + sides;
    out.idx.push(a, b, c, b, d, c);
  }
}
/* 顔の部品。どれも +Z が外向き */
const EYE_R = .128;
function faceParts() {
  const eye = new THREE.SphereGeometry(EYE_R, 28, 20); eye.scale(1, 1.04, .62);
  const ring = new THREE.TorusGeometry(EYE_R * 1.03, .02, 8, 36); ring.scale(1, 1.04, .8);
  const lips = new THREE.TorusGeometry(.062, .033, 12, 28); lips.scale(1.22, .94, .9);
  const hole = new THREE.SphereGeometry(.06, 16, 10); hole.scale(1.3, 1, .3);
  const out = { pos: [], nor: [], idx: [] };
  tube(Array.from({ length: 9 }, (_, i) => { const k = i / 4 - 1; return V3(k * .09, -.035 * (1 - k * k), .03 - .01 * k * k); }), t => .016 * (.5 + .5 * Math.sin(Math.PI * clamp(t, .06, .94))), 18, 6, out);
  return { eye, ring, lips, hole, lid: makeGeo(out.pos, out.nor, out.idx) };
}
