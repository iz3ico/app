/* ===== HorseManager：原画の丸い馬（頭と胸がひとかたまり・短い脚・扇形のたてがみ）を組み立てて動かす =====
   体は「なめらかにつないだ形(SDF)」を網目にして、骨で動かす。顔はすべて体の表面に貼る。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HORSES, GATE_COLORS, css, inkOn } from './10_data.js';

const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };
const sdEll = (x, y, z, rx, ry, rz) => { const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return k1 === 0 ? -rx : k0 * (k0 - 1) / k1; };
function sdCone(px, py, pz, a, b, ra, rb) {
  const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z;
  const t = clamp(((px - a.x) * bx + (py - a.y) * by + (pz - a.z) * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(px - a.x - bx * t, py - a.y - by * t, pz - a.z - bz * t) - lerp(ra, rb, t);
}

/* 馬ごとの寸法 */
function dims(sh) {
  const w = sh.w, len = sh.len, hd = sh.head, L = .26 * sh.leg, by = L + .39 * (.6 + .4 * w);
  const body = { c: new V3(0, by, -.15), r: new V3(.51 * w, .47 * w, .63 * len) };
  const head = { c: new V3(0, by + .36 + sh.neck, .28 * len + .06 + sh.neck * .12), r: new V3(.485 * hd, .575 * hd, .455 * hd) };
  const legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => {
    const z = sz > 0 ? .25 * len : -.52 * len, x = sx * .26 * w;
    return { sx, sz, hip: new V3(x, by - .12, z), foot: new V3(x * 1.08, .13, z + sz * .012) };
  });
  return { L, by, w, len, hd, body, head, legs, neck: sh.neck, legR: [.18 * (.7 + .3 * w), .128 * (.75 + .25 * w)] };
}

function makeSDF(D, lumpy) {
  const { body: b, head: h } = D;
  const nA = new V3(0, D.by + .06, b.c.z + b.r.z * .45), nB = new V3(0, h.c.y - .1, h.c.z - .04);
  const parts = {
    body: (x, y, z) => sdEll(x - b.c.x, y - b.c.y, z - b.c.z, b.r.x, b.r.y, b.r.z),
    head: (x, y, z) => {
      let d = sdEll(x - h.c.x, y - h.c.y, z - h.c.z, h.r.x, h.r.y, h.r.z);
      if (D.neck > .2) d = smin(d, sdCone(x, y, z, nA, nB, .3 * D.hd, .25 * D.hd), .1);
      return d;
    },
    leg: (i, x, y, z) => {
      const l = D.legs[i];
      let d = sdCone(x, y, z, l.hip, l.foot, D.legR[0], D.legR[1]);
      const hy = Math.max(Math.abs(y - .056) - .044, Math.hypot(x - l.foot.x, z - l.foot.z) - (D.legR[1] + .012 + (.11 - y) * .12)) - .012;
      return smin(d, hy, .035);
    },
  };
  const f = (x, y, z) => {
    let d = smin(parts.body(x, y, z), parts.head(x, y, z), .15);
    if (y < D.by + .2) for (let i = 0; i < 4; i++) {
      const l = D.legs[i];
      if (Math.abs(x - l.foot.x) < .34 && Math.abs(z - l.foot.z) < .34) d = smin(d, parts.leg(i, x, y, z), .075);
    }
    if (lumpy) d += lumpy * .35 * Math.sin(x * 11 + 1) * Math.sin(y * 9) * Math.sin(z * 10 + 2);
    return d;
  };
  return { f, parts };
}

/* 面を張る（Surface Nets）。法線はSDFの勾配なのでなめらか */
function surfaceNet(f, min, max, cell) {
  const nx = Math.ceil((max.x - min.x) / cell) + 1, ny = Math.ceil((max.y - min.y) / cell) + 1, nz = Math.ceil((max.z - min.z) / cell) + 1;
  const g = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[id(i, j, k)] = f(min.x + i * cell, min.y + j * cell, min.z + k * cell);
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [];
  const C = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  const E = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  const v = new Array(8), e = cell * .5;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = g[id(i + C[c][0], j + C[c][1], k + C[c][2])]; if (v[c] < 0) mask |= 1 << c; }
    if (!mask || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += C[a][0] + (C[b][0] - C[a][0]) * t; sy += C[a][1] + (C[b][1] - C[a][1]) * t; sz += C[a][2] + (C[b][2] - C[a][2]) * t; n++;
    }
    const x = min.x + (i + sx / n) * cell, y = min.y + (j + sy / n) * cell, z = min.z + (k + sz / n) * cell;
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const gl = Math.hypot(gx, gy, gz) || 1;
    vid[id(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx / gl, gy / gl, gz / gl);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[id(i, j, k)] < 0;
    if (s !== (g[id(i + 1, j, k)] < 0)) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !s);
    if (s !== (g[id(i, j + 1, k)] < 0)) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !s);
    if (s !== (g[id(i, j, k + 1)] < 0)) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !s);
  }
  return { pos, nor, idx };
}

/* SDFの表面を内側の点から探す */
function surfacePoint(f, o, dir, max = 1.8) {
  const d = dir.clone().normalize(), p = new V3();
  let lo = 0, hi = max;
  for (let t = 0; t < max; t += .03) { p.copy(o).addScaledVector(d, t); if (f(p.x, p.y, p.z) > 0) { hi = t; lo = Math.max(0, t - .03); break; } }
  for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; p.copy(o).addScaledVector(d, m); f(p.x, p.y, p.z) > 0 ? hi = m : lo = m; }
  p.copy(o).addScaledVector(d, lo);
  const e = .01, n = new V3(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize();
  return { p, n };
}

const paint = (geo, hex) => {
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo.index ? geo.toNonIndexed() : geo;
};
const ball = (rx, ry, rz, seg = 14) => new THREE.SphereGeometry(1, seg, Math.max(8, seg - 4)).scale(rx, ry, rz);
const orient = (geo, pos, normal, roll = 0) => {
  const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), normal);
  if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), roll));
  return geo.applyQuaternion(q).translate(pos.x, pos.y, pos.z);
};

/* 扇形のたてがみ：表面に沿った帯を、区切りごとに厚みのある丸い板にする（z-y平面で押し出し） */
function crest(samples, heights, colors, thick) {
  const geos = [], N = heights.length - 1;
  for (let s = 0; s < colors.length; s++) {
    const a = s / colors.length, b = (s + 1) / colors.length, pts = [], inner = [];
    for (let i = 0; i <= 8; i++) {
      const t = lerp(a, b, i / 8), k = t * (samples.length - 1), i0 = Math.min(samples.length - 2, k | 0), fr = k - i0;
      const p = samples[i0].p.clone().lerp(samples[i0 + 1].p, fr), n = samples[i0].n.clone().lerp(samples[i0 + 1].n, fr).normalize();
      const hk = t * N, h0 = Math.min(N - 1, hk | 0);
      const h = lerp(heights[h0], heights[h0 + 1], hk - h0) * (1 - .16 * Math.pow(Math.abs(i / 4 - 1), 4));
      pts.push(new THREE.Vector2(p.z + n.z * h, p.y + n.y * h));
      inner.push(new THREE.Vector2(p.z - n.z * .06, p.y - n.y * .06));
    }
    const shape = new THREE.Shape([...pts, ...inner.reverse()]);
    const bevel = thick * .32;
    const g = new THREE.ExtrudeGeometry(shape, { depth: thick - bevel * 2, bevelThickness: bevel, bevelSize: bevel * .55, bevelOffset: -bevel * .45, bevelSegments: 3, curveSegments: 4 });
    g.translate(0, 0, -(thick - bevel * 2) / 2);
    g.rotateY(-Math.PI / 2);
    geos.push(paint(g, colors[s]));
  }
  return mergeGeometries(geos);
}

/* しっぽ：太さの変わる筒 */
function tailGeo(curve, color, color2, rad) {
  const N = 20, M = 10, pos = [], col = [], idx = [], c1 = new THREE.Color(color), c2 = new THREE.Color(color2);
  const frames = curve.computeFrenetFrames(N, false);
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = curve.getPointAt(t), r = rad * (Math.sin(Math.PI * (t * .82 + .12)) * .95 + .04) * (t > .9 ? (1 - t) * 10 : 1);
    const c = c1.clone().lerp(c2, sstep(.35, .75, t));
    for (let j = 0; j < M; j++) {
      const a = j / M * Math.PI * 2, n = frames.normals[i], b = frames.binormals[i];
      pos.push(p.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * r, p.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * r, p.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * r);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function numberTexture(no, bg) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = css(bg); x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill();
  x.lineWidth = 6; x.strokeStyle = inkOn(bg); x.stroke();
  x.fillStyle = inkOn(bg); x.font = 'bold 78px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(no, 64, 69);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const M = {
  coat: null,
  init(env) {
    this.matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0, envMap: env, envMapIntensity: .35 });
    this.gold = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .72, envMap: env, envMapIntensity: 1.1 });
    this.eye = new THREE.MeshStandardMaterial({ color: 0x0b0a0c, roughness: .12, metalness: 0, envMap: env, envMapIntensity: .9 });
    this.red = new THREE.MeshStandardMaterial({ color: 0x1a0004, emissive: 0xd0102a, emissiveIntensity: .9, roughness: .2 });
    this.saddle = GATE_COLORS.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .7, side: THREE.DoubleSide }));
    this.num = [];
  },
  numMat(no) { return this.num[no] || (this.num[no] = new THREE.MeshBasicMaterial({ map: numberTexture(no, GATE_COLORS[no - 1]), transparent: true })); },
};
export function initHorseMaterials(env) { M.init(env); }

/* ひづめとぶち模様は、画素ごとに塗ると境目がきれい */
function coatMaterial(h, D) {
  const base = h.metal ? M.gold : M.matte, m = base.clone();
  const spots = [[.44, D.by + .1, -.52, .22], [-.47, D.by, -.1, .24], [.2, D.by + .46, -.45, .2], [-.27, D.head.c.y + .32, .52, .21], [.48, D.head.c.y - .22, .22, .18], [-.34, D.by - .1, -.78, .21], [.1, D.head.c.y + .54, .2, .17], [.5, D.by - .05, .15, .14]];
  const u = { hoofC: { value: new THREE.Color(h.hoof) }, spotC: { value: new THREE.Color(h.spots || 0) }, spots: { value: spots.map(s => new THREE.Vector4(...s)) } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute vec3 rest;\nvarying vec3 vRest;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest;');
    sh.fragmentShader = 'varying vec3 vRest;\nuniform vec3 hoofC, spotC;\nuniform vec4 spots[8];\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      ${h.spots ? 'for (int i = 0; i < 8; i++) { float d = distance(vRest, spots[i].xyz) + .045 * sin(vRest.x * 23.) * sin(vRest.y * 19. + vRest.z * 17.); diffuseColor.rgb = mix(spotC, diffuseColor.rgb, smoothstep(spots[i].w - .006, spots[i].w + .006, d)); }' : ''}
      diffuseColor.rgb = mix(hoofC, diffuseColor.rgb, smoothstep(.108, .116, vRest.y));`);
  };
  m.customProgramCacheKey = () => 'coat' + (h.spots ? 's' : '') + (h.metal ? 'g' : '');
  return m;
}

const geoCache = new Map();
function buildGeometry(h, cell) {
  const key = h.id + cell;
  if (geoCache.has(key)) return geoCache.get(key);
  const D = dims(h.shape), sdf = makeSDF(D, h.lumpy);
  const top = D.head.c.y + D.head.r.y + .12;
  const net = surfaceNet(sdf.f, new V3(-.72 * Math.max(1, D.w), -.06, -1.0 * D.len - .06), new V3(.72 * Math.max(1, D.w), top, Math.max(.95, D.head.c.z + D.head.r.z + .1)), cell);
  const n = net.pos.length / 3, col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const coat = new THREE.Color(h.coat), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = net.pos[i * 3], y = net.pos[i * 3 + 1], z = net.pos[i * 3 + 2];
    c.copy(coat);
    c.multiplyScalar(.93 + .09 * sstep(0, D.by + .4, y));
    col.set([c.r, c.g, c.b], i * 3);
    /* 骨の重み：[胴, 頭, 脚の上, 脚の下] */
    let leg = -1, best = .12;
    for (let k = 0; k < 4; k++) { const d = sdf.parts.leg(k, x, y, z); if (d < best) { best = d; leg = k; } }
    const hw = sstep(-.11, .11, sdf.parts.body(x, y, z) - sdf.parts.head(x, y, z));
    let lw = 0, low = 0;
    if (leg >= 0) {
      lw = sstep(D.by - .14, D.by - .36, y) * sstep(.1, .01, best);
      low = sstep(D.L * .55 + .06, D.L * .55 - .06, y);
    }
    const rest = 1 - lw;
    si.set([0, 1, 2 + Math.max(0, leg), 6 + Math.max(0, leg)], i * 4);
    sw.set([rest * (1 - hw), rest * hw, lw * (1 - low), lw * low], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(net.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(net.nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(net.idx);
  g.setAttribute('rest', new THREE.Float32BufferAttribute(net.pos, 3));
  g.computeBoundingSphere(); g.boundingSphere.radius += .5;

  /* 顔・たてがみ・しっぽ（それぞれの骨の原点を基準にする） */
  const headPivot = new V3(0, D.by + .12 + D.neck * .45, D.head.c.z - .22);
  const bodyPivot = new V3(0, D.by, -.1);
  const hc = D.head.c, mane = h.shape.mane || 1;
  const at = (dx, dy, dz) => surfacePoint(sdf.f, hc, new V3(dx, dy, dz));
  const face = [], eyes = [], lids = [], ears = [[], []];
  const muz = at(0, -.17, 1), mr = D.hd * 1.06;
  const mc = muz.p.clone().addScaledVector(muz.n, .012);
  face.push(paint(orient(ball(.205 * mr, .175 * mr, .115 * mr, 22), mc, new V3(0, -.04, 1).normalize()), h.muzzle));
  for (const s of [-1, 1]) {
    face.push(paint(orient(ball(.017, .022, .012, 8), new V3(s * .06 * mr, mc.y + .02 * mr, mc.z + .1 * mr), new V3(s * .3, .1, 1).normalize()), new THREE.Color(h.muzzle).multiplyScalar(.45).getHex()));
    const e = at(s * .62, .09, .79), big = h.oddEyes ? (s > 0 ? 1.28 : .82) : 1;
    eyes.push(orient(ball(.066 * big * mr, .09 * big * mr, .047 * mr), e.p.clone().addScaledVector(e.n, -.008), e.n));
    if (h.sleepy) lids.push(paint(orient(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * .52).scale(.075 * mr, .096 * mr, .058 * mr), e.p.clone().addScaledVector(e.n, -.006), e.n), new THREE.Color(h.coat).multiplyScalar(.82).getHex()));
    if (h.boss) lids.push(paint(orient(new THREE.BoxGeometry(.17, .05, .06), e.p.clone().addScaledVector(e.n, .025).add(new V3(0, .085, 0)), e.n, -s * .42), 0x141016));
    const er = at(s * .76, .7, -.08), es = 1.15 * mr, up = er.n.clone().add(new V3(0, .6, 0)).normalize();
    const root = er.p.clone().addScaledVector(up, .07 * es);
    const eq = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), up);
    const ear = (geo, off, color) => paint(geo.translate(off.x, off.y, off.z).applyQuaternion(eq).translate(root.x, root.y, root.z), color);
    ears[s > 0 ? 0 : 1].root = er.p;
    ears[s > 0 ? 0 : 1].push(ear(ball(.096 * es, .135 * es, .06 * es), new V3(0, 0, 0), h.coat), ear(ball(.058 * es, .092 * es, .022 * es), new V3(0, .006, .052 * es), h.mane[h.mane.length - 1]));
  }
  /* たてがみ */
  const headMane = [], backMane = [];
  if (h.floof) {
    let k = 7; const r = () => ((k = k * 16807 % 2147483647) / 2147483647);
    for (let i = 0; i < 120; i++) {
      const u = r(), a = lerp(.55, 2.75, u), side = (r() - .5) * 1.7;
      const dir = new V3(Math.sin(side) * (.35 + u), Math.sin(a), Math.cos(a)).normalize();
      const s = at(dir.x, dir.y, dir.z); if (s.n.z > .75 && s.p.y < hc.y + .25) continue;
      const rad = .09 + r() * .075;
      headMane.push(paint(ball(rad, rad, rad, 8).translate(s.p.x + s.n.x * rad * .65, s.p.y + s.n.y * rad * .65, s.p.z + s.n.z * rad * .65), h.mane[i % 3 === 0 ? 1 : 0]));
    }
  } else {
    const arc = [];
    for (let i = 0; i <= 14; i++) { const a = lerp(.82, 2.82, i / 14); arc.push(at(0, Math.sin(a), Math.cos(a))); }
    const cols = h.mane.length > 2 ? [h.mane[0], h.mane[1], h.mane[2], h.mane[0]] : [h.mane[0], h.mane[1], h.mane[0]];
    headMane.push(crest(arc, [.14 * mane, .27 * mane, .28 * mane, .25 * mane, .21 * mane, .13 * mane], cols, .24 * (.75 + .25 * D.w)));
  }
  const spine = (z0, z1, hgt, n) => {
    const s = [];
    for (let i = 0; i <= 8; i++) s.push(surfacePoint(sdf.f, new V3(0, D.by, lerp(z0, z1, i / 8)), new V3(0, 1, 0)));
    for (let k = 0; k < n; k++) {
      const a = k / n * 8 | 0, b = Math.ceil((k + 1) / n * 8);
      backMane.push(crest(s.slice(a, b + 1), [.06, hgt * mane, .07], [h.mane[(k + 1) % h.mane.length]], .17));
    }
  };
  spine(-.47 * D.len - .02, -.76 * D.len - .02, .17, 3);
  const tr = surfacePoint(sdf.f, new V3(0, D.by + .05, -.3), new V3(0, .12, -1)).p;
  const tl = .9 + .1 * mane;
  const curve = new THREE.CatmullRomCurve3([new V3(0, 0, .07), new V3(0, .03, -.14 * tl), new V3(0, -.08, -.27 * tl), new V3(0, -.17 * tl, -.37 * tl), new V3(0, -.12 * tl, -.48 * tl)]);
  const tail = tailGeo(curve, h.mane[0], h.mane[h.mane.length - 1], .12 * (h.floof ? 1.8 : 1) * (.7 + .3 * mane));

  const rel = (geos, pivot) => geos.length ? mergeGeometries(geos).translate(-pivot.x, -pivot.y, -pivot.z) : null;
  const out = {
    D, sdf, body: g, headPivot, bodyPivot,
    face: rel(face, headPivot), eyes: rel(eyes, headPivot), lids: rel(lids, headPivot),
    ears: ears.map(e => ({ geo: rel(e, e.root), pos: e.root.clone().sub(headPivot) })),
    headMane: rel(headMane, headPivot), backMane: rel(backMane, bodyPivot),
    tail, tailPos: tr.clone().sub(bodyPivot),
  };
  geoCache.set(key, out);
  return out;
}

/* 騎手：丸い体にヘルメット。馬の背にちょこんと乗る */
function jockey(no) {
  const g = new THREE.Group(), silk = GATE_COLORS[no - 1], skin = 0xffd9b8, parts = [];
  const cap = (a, b, r, color) => {
    const d = b.clone().sub(a), geo = new THREE.CapsuleGeometry(r, d.length(), 4, 10);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()));
    parts.push(paint(geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), color));
  };
  cap(new V3(0, .1, -.04), new V3(0, .27, .04), .125, silk);
  parts.push(paint(ball(.132, .13, .132, 16).translate(0, .5, .09), skin));
  parts.push(paint(new THREE.SphereGeometry(.148, 16, 8, 0, Math.PI * 2, 0, Math.PI * .56).translate(0, .515, .085), silk === 0xffffff ? 0xe63946 : silk));
  parts.push(paint(new THREE.BoxGeometry(.2, .022, .09).translate(0, .535, .215), 0x22242a));
  for (const s of [-1, 1]) {
    parts.push(paint(ball(.019, .026, .012, 8).translate(s * .05, .485, .215), 0x141014));
    cap(new V3(s * .13, .3, .03), new V3(s * .15, .18, .2), .042, silk);
    parts.push(paint(ball(.045, .045, .045, 8).translate(s * .14, .17, .25), skin));
    cap(new V3(s * .1, .07, -.06), new V3(s * .34, -.02, .08), .058, 0xf2f2f2);
    cap(new V3(s * .36, -.04, .08), new V3(s * .4, -.2, -.01), .052, 0x262226);
  }
  const m = new THREE.Mesh(mergeGeometries(parts), M.matte); m.castShadow = true; g.add(m);
  return g;
}

/* ===== 1頭分の実体 ===== */
export class Horse3D {
  constructor(h, { cell = .044 } = {}) {
    const G = buildGeometry(h, cell), D = G.D;
    this.h = h; this.D = D; this.G = G;
    this.root = new THREE.Group(); this.root.name = h.id;
    const mat = h.metal ? M.gold : M.matte;
    const mesh = new THREE.SkinnedMesh(G.body, coatMaterial(h, D)); mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false;
    const bone = (parent, p) => { const b = new THREE.Bone(); b.position.copy(p); parent.add(b); return b; };
    const base = new THREE.Bone(); mesh.add(base);
    const body = bone(base, G.bodyPivot);
    const head = bone(body, G.headPivot.clone().sub(G.bodyPivot));
    const up = [], low = [];
    D.legs.forEach(l => {
      const u = bone(base, l.hip), knee = new V3(l.hip.x, D.L * .55, l.hip.z);
      up.push(u); low.push(bone(u, knee.sub(l.hip)));
    });
    mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton([body, head, ...up, ...low]));
    this.bones = { base, body, head, up, low };
    this.root.add(mesh);
    const add = (parent, geo, material = M.matte, shadow = true) => { if (!geo) return null; const m = new THREE.Mesh(geo, material); m.castShadow = shadow; parent.add(m); return m; };
    add(head, G.face); add(head, G.eyes, h.boss ? M.red : M.eye, false); this.lids = add(head, G.lids, M.matte, false);
    this.ears = G.ears.map(e => { const m = add(head, e.geo, mat); m.position.copy(e.pos); return m; });
    this.headMane = add(head, G.headMane, mat);
    add(body, G.backMane, mat);
    this.tail = add(body, G.tail, mat); this.tail.position.copy(G.tailPos);
    this.phase = Math.random() * 6; this.t = Math.random() * 10; this.quirk = 0; this.air = 0;
    this.saddle = null; this.rider = null;
    this.height = D.head.c.y + D.head.r.y + .2;
  }

  /* ゼッケンと騎手（馬番が決まってから） */
  dress(no, withRider = true) {
    const { body } = this.bones, D = this.D, P = this.G.bodyPivot, f = this.G.sdf.f;
    if (this.saddle) body.remove(this.saddle);
    if (this.rider) body.remove(this.rider);
    this.saddle = null; this.rider = null;
    if (!no) return;
    const s = this.saddle = new THREE.Group(); body.add(s);
    const NZ = 6, NA = 16, z0 = -.45 * D.len - .02, z1 = -.08, pos = [], idx = [];
    const pt = (z, a) => surfacePoint(f, new V3(0, D.by, z), new V3(Math.sin(a), Math.cos(a), 0));
    for (let i = 0; i <= NZ; i++) for (let j = 0; j <= NA; j++) {
      const q = pt(lerp(z0, z1, i / NZ), lerp(-1.45, 1.45, j / NA));
      q.p.addScaledVector(q.n, .016).sub(P); pos.push(q.p.x, q.p.y, q.p.z);
    }
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const cloth = new THREE.Mesh(g, M.saddle[no - 1]); s.add(cloth);
    for (const side of [-1, 1]) {
      const q = pt((z0 + z1) / 2, side * 1.3);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(.26, .26), M.numMat(no));
      m.position.copy(q.p).addScaledVector(q.n, .034).sub(P);
      m.lookAt(m.position.clone().add(q.n)); s.add(m);
    }
    if (withRider) {
      const top = pt((z0 + z1) / 2 - .02, 0).p;
      this.rider = jockey(no); this.rider.scale.setScalar(1.18); this.riderY = top.y - P.y + .08;
      this.rider.position.set(0, this.riderY, top.z - P.z); body.add(this.rider);
    }
  }

  /* o: {speed, state:'run'|'idle'|'win'|'lose'|'gate', weird, spurt, crouch, turn} */
  update(dt, o = {}) {
    const h = this.h, gt = h.shape && h.gait, D = this.D, B = this.bones, v = o.speed || 0, state = o.state || 'run';
    this.t += dt;
    const t = this.t;
    const gait = v < .25 ? 0 : v < 3 ? 1 : v < 8 ? 2 : 3;
    const freq = [0, 1.25 + v * .25, 1.6 + v * .13, 1.55 + v * .085][gait] * gt.freq;
    this.phase += dt * freq * Math.PI * 2;
    const ph = this.phase, k = clamp(v / 15, 0, 1);
    let y = 0, pitch = 0, roll = 0, yaw = 0, headX = 0, headZ = 0, headY = 0, sq = 0, ear = 0, tailX = 0, tailY = 0;
    const leg = [0, 0, 0, 0], knee = [0, 0, 0, 0];
    const offs = gait === 3 ? [0, .1, .52, .62] : gait === 2 ? [0, .5, .5, 0] : [0, .5, .75, .25];
    if (gait) {
      const amp = [0, .42, .62, .95][gait] * gt.swing * (D.L < .25 ? 1.15 : 1);
      for (let i = 0; i < 4; i++) {
        const p = ph + offs[i] * Math.PI * 2;
        leg[i] = Math.sin(p) * amp;
        knee[i] = Math.max(0, -Math.cos(p)) * amp * (i < 2 ? 1.25 : -.9);
      }
      const hop = gait === 3 ? Math.max(0, Math.sin(ph + .6)) * .14 : Math.abs(Math.sin(ph)) * [0, .025, .065][gait];
      y = hop * gt.bounce * (.75 + .25 * Math.min(1, D.L / .4));
      pitch = gait === 3 ? Math.sin(ph - .5) * .085 * gt.bounce ** .4 : 0;
      headX = -pitch * .5 + Math.sin(ph + 1.4) * .05 * (gait === 3 ? 1.4 : 1) + (o.spurt ? .16 : 0) + k * .05;
      tailX = -.25 - k * .65 + Math.sin(ph - 1) * .22;
      tailY = Math.sin(ph * .5) * .15;
      ear = Math.sin(ph + 2) * .12 * (gt.ears || 1) - k * .16;
      if (gt.roll) roll = Math.sin(ph * .5) * gt.roll;
      if (gt.wobble) { roll += Math.sin(t * 6.3) * gt.wobble * .5; yaw = Math.sin(t * 3.7) * gt.wobble * .6; headZ = Math.sin(t * 5.1) * gt.wobble; }
      if (gt.sway) headZ = Math.sin(ph * .5) * gt.sway;
      if (gt.nod) headX += .18 + Math.max(0, Math.sin(t * 1.9)) * gt.nod * (o.spurt ? 0 : 1);
      if (gt.squash) sq = Math.sin(ph * 2) * gt.squash * k;
      if (gt.prance) for (let i = 0; i < 2; i++) knee[i] *= 1 + gt.prance;
      if (o.weird) {
        const w = Math.sin(t * 9);
        if (h.id === 'chaos' || h.id === 'floof') { yaw += t * 11 % (Math.PI * 2); y += .2 * Math.abs(w); }
        else if (h.id === 'meatball' || h.id === 'potato') { sq = w * .2; y += Math.abs(w) * .35; }
        else { for (let i = 0; i < 4; i++) leg[i] = Math.sin(t * 22 + (i % 2) * 3.14) * 1.1; roll += w * .18; y += Math.abs(Math.sin(t * 7)) * .18; headZ += w * .3; }
      }
    } else {
      const br = Math.sin(t * 2.1);
      sq = br * .012; headX = br * .02; tailX = Math.sin(t * 1.3) * .12; tailY = Math.sin(t * .9) * .35;
      ear = Math.pow(Math.max(0, Math.sin(t * .7 + 1)), 12) * .5;
      headY = Math.sin(t * .43) * .22;
      if (h.sleepy) { const n = (t % 5) / 5; headX = .12 + (n < .7 ? n * .35 : .25 * (1 - (n - .7) / .3)); headY *= .2; }
    }
    if (state === 'win') {
      const j = Math.abs(Math.sin(t * 5));
      y = j * .45; pitch = -.34 * Math.max(0, Math.sin(t * 2.5)); headX = -.22;
      leg[0] = leg[1] = -.7 * Math.max(0, Math.sin(t * 2.5)); tailY = Math.sin(t * 14) * .6; ear = 0;
      if (h.id === 'chaos') yaw = t * 6;
      if (h.id === 'meatball') sq = Math.sin(t * 10) * .18;
    } else if (state === 'lose') {
      headX = .42 + Math.sin(t * 1.4) * .04; headY = Math.sin(t * .8) * .12; ear = -.55; tailX = .25; tailY = 0; sq = -.02 + Math.sin(t * 1.4) * .015;
    }
    /* その子だけのしぐさ */
    if (this.quirk > 0) {
      this.quirk -= dt;
      const q = 1 - this.quirk / 2.6, s = Math.sin(Math.PI * clamp(q, 0, 1)), w = Math.sin(t * 18);
      switch (h.id) {
        case 'king': pitch += s * .2; headX += s * .35; break;
        case 'potato': roll += s * w * .12 + s * Math.sin(t * 6) * .22; break;
        case 'prince': headZ += s * Math.sin(t * 7) * .38; headX -= s * .2; break;
        case 'chaos': yaw += sstep(0, 1, q) * Math.PI * 2; y += s * .25; break;
        case 'shorty': y += s * .14; pitch -= s * .42; headX -= s * .2; break;
        case 'tall': headX -= s * .38; headY += s * .5; break;
        case 'golden': pitch -= s * .2; headY += s * .65; leg[0] -= s * .9; knee[0] += s * 1.3; break;
        case 'sleepy': headX += s * .55; headZ += s * .25; break;
        case 'floof': roll += s * w * .09; headZ += s * w * .18; break;
        case 'meatball': y += Math.abs(Math.sin(q * Math.PI * 3)) * .3 * s; sq = Math.sin(q * Math.PI * 6) * .16; break;
        case 'spotty': ear += s * Math.sin(t * 11) * .7; headZ += s * .12; break;
        case 'boss': headX += s * .28; leg[1] -= s * Math.max(0, w) * .7; break;
      }
    }
    const lean = clamp(o.turn || 0, -.2, .2);
    B.base.position.y = y; B.base.rotation.set(pitch, yaw, roll + lean);
    B.body.scale.set(1 + sq * .5, 1 - sq, 1 + sq * .5);
    B.head.rotation.set(headX, headY, headZ);
    for (let i = 0; i < 4; i++) { B.up[i].rotation.x = leg[i] - pitch * .4; B.low[i].rotation.x = knee[i]; }
    this.ears[0].rotation.set(ear * .6, 0, -ear * .5); this.ears[1].rotation.set(h.id === 'spotty' ? -ear * .6 : ear * .6, 0, ear * .5);
    this.tail.rotation.set(tailX, tailY, 0);
    this.tail.scale.z = 1 + k * .25;
    if (this.headMane) this.headMane.rotation.x = -k * .06 + Math.sin(ph * 2) * .018 * (gait ? 1 : 0);
    if (this.rider) {
      const crouch = o.crouch || o.spurt ? 1 : v > 11 ? .55 : 0;
      this.rider.rotation.x = lerp(this.rider.rotation.x, crouch * .55, .12);
      this.rider.position.y = this.riderY + (gait === 3 ? Math.max(0, Math.sin(ph - .4)) * .07 : 0);
      if (state === 'win') this.rider.rotation.x = -.25;
      /* 騎手がふっとんで戻ってくる */
      const u = this.riderUp || 0;
      this.rider.position.y += u * 3.2;
      if (u > .02) this.rider.rotation.x = t * 9 % (Math.PI * 2) * Math.min(1, u * 3);
    }
  }
}

export const HorseManager = {
  map: new Map(),
  get(id) { let m = this.map.get(id); if (!m) { m = new Horse3D(HORSES.find(h => h.id === id), this.opts); this.map.set(id, m); } return m; },
  opts: {},
};
