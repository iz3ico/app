/* 薔薇・葉・生垣・きのこ・ねじれた木 */
import { THREE, mergeGeometries, V, TAU, R, rr, pick, rng, mat4, colorGeo, clamp, lerp } from './core.js';

/* 花びら1枚ずつを巻いて重ねた薔薇。半径はおよそ1。
   花びらは先が広く丸い扇形で、外側の縁はそり返り、付け根ほど色が深い */
function roseGeo(whorls, nu, nv, { seed = 5, heart = true, sepals = 5 } = {}) {
  const rnd = rng(seed), pos = [], col = [], idx = [];
  let base = 0, a0 = 0;
  const grid = (pu, pv) => {
    for (let i = 0; i < pu; i++) for (let j = 0; j < pv; j++) { const a = base + i * (pv + 1) + j, b = a + pv + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    base += (pu + 1) * (pv + 1);
  };
  whorls.forEach((w, wi) => {
    const t = wi / Math.max(1, whorls.length - 1);
    for (let k = 0; k < w.n; k++) {
      const ang = a0 + k / w.n * TAU + (rnd() - .5) * .45, len = w.len * (.9 + rnd() * .2), tilt = w.tilt * (.86 + rnd() * .28), tone = .9 + rnd() * .2, ph = rnd() * TAU;
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        for (let j = 0; j <= nv; j++) {
          const v = j / nv * 2 - 1, edge = v * v;
          // 丸い肩：左右の端ほど先端が低い
          const um = u * (1 - edge * .16 * u);
          let rad = w.r0, y = w.y0;
          for (let s = 0; s < 8; s++) {
            const uu = (s + .5) / 8 * um;
            const phi = tilt * (.25 + uu * 1.0) + Math.pow(Math.max(0, uu - .66) / .34, 2) * w.curl * (1 + edge * .7);
            rad += Math.sin(phi) * len * um / 8; y += Math.cos(phi) * len * um / 8;
          }
          const wid = w.wid * Math.min(1, .3 + Math.pow(um, .6) * .85);
          const half = Math.min(wid / Math.max(rad, .1), 1.3);
          const th = ang + v * half;
          const ruffle = Math.sin(v * 4.2 + ph) * .03 * u * u;
          const rr2 = rad * (1 - edge * .05) + ruffle + wi * .004 + k * .002;
          pos.push(Math.sin(th) * rr2, y + ruffle * .7, Math.cos(th) * rr2);
          const c = clamp((lerp(.16, .9, Math.pow(u, .75)) * lerp(.62, 1.06, t) + (u > .8 ? (u - .8) * 1.1 * (1 - edge * .5) : 0)) * tone - edge * .05, 0, 1.3);
          col.push(c, c * (1 - (1 - u) * .15), c);
        }
      }
      grid(nu, nv);
    }
    a0 += 2.4;
  });
  if (heart) { // 中心の固く巻いた芯
    const turns = 22, hgt = .42;
    for (let i = 0; i <= turns; i++) {
      const u = i / turns, a = u * TAU * 2.3, rad = .02 + u * .11;
      for (let j = 0; j <= 1; j++) { pos.push(Math.sin(a) * (rad + j * .025), .08 + j * (hgt - u * .1), Math.cos(a) * (rad + j * .025)); const c = j ? .8 : .1; col.push(c, c, c); }
    }
    grid(turns, 1);
  }
  for (let k = 0; k < sepals; k++) { // がく
    const a = k / sepals * TAU + .3;
    for (let i = 0; i <= 2; i++) {
      const u = i / 2, rad = .08 + u * .72, y = -.04 + Math.sin(u * 2.2) * .1 - u * .2, wd = .13 * (1 - u * .9);
      for (let j = 0; j <= 1; j++) { const sd = j ? 1 : -1; pos.push(Math.sin(a) * rad + Math.cos(a) * wd * sd, y, Math.cos(a) * rad - Math.sin(a) * wd * sd); col.push(.2, .62, .24); }
    }
    grid(2, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx); g.computeVertexNormals();
  g.translate(0, -.3, 0);
  return g;
}

/* 開き具合の違う3種：満開・咲きかけ・つぼみ */
const FULL = roseGeo([
  { n: 3, len: .5, wid: .3, tilt: .1, r0: .06, y0: .1, curl: -.35 },
  { n: 4, len: .58, wid: .38, tilt: .24, r0: .12, y0: .06, curl: -.15 },
  { n: 4, len: .66, wid: .5, tilt: .42, r0: .17, y0: .03, curl: .35 },
  { n: 5, len: .76, wid: .6, tilt: .66, r0: .22, y0: 0, curl: .8 },
  { n: 6, len: .84, wid: .66, tilt: .98, r0: .24, y0: -.04, curl: 1.0 },
], 4, 3, { seed: 5 });
const HALF = roseGeo([
  { n: 3, len: .62, wid: .34, tilt: .06, r0: .05, y0: .12, curl: -.4 },
  { n: 4, len: .72, wid: .46, tilt: .2, r0: .12, y0: .06, curl: -.2 },
  { n: 4, len: .76, wid: .56, tilt: .36, r0: .17, y0: .02, curl: .25 },
  { n: 5, len: .78, wid: .62, tilt: .55, r0: .21, y0: -.02, curl: .7 },
], 4, 3, { seed: 11 });
const BUD = roseGeo([
  { n: 3, len: .82, wid: .34, tilt: -.06, r0: .08, y0: .0, curl: -.5 },
  { n: 3, len: .8, wid: .44, tilt: .1, r0: .15, y0: -.04, curl: -.35 },
  { n: 4, len: .66, wid: .42, tilt: .24, r0: .2, y0: -.08, curl: .15 },
], 3, 3, { seed: 23, heart: false, sepals: 6 });
const ROSE_HI = [FULL, FULL, HALF, FULL, HALF, BUD];
const ROSE_LO = roseGeo([
  { n: 3, len: .6, wid: .42, tilt: .12, r0: .06, y0: .1, curl: -.1 },
  { n: 4, len: .72, wid: .6, tilt: .5, r0: .18, y0: .03, curl: .4 },
  { n: 5, len: .82, wid: .72, tilt: .95, r0: .24, y0: -.03, curl: .8 },
], 2, 2, { seed: 7, sepals: 0, heart: false });

/* 葉の小枝：2枚の板を少し曲げて交差 */
function sprigGeo() {
  const mk = (ry, bend) => {
    const g = new THREE.PlaneGeometry(1, 1, 2, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) + .5, x = p.getX(i); p.setZ(i, y * y * bend - Math.abs(x) * .18); p.setY(i, y); }
    g.computeVertexNormals(); g.rotateY(ry); return g;
  };
  return colorGeo(mergeGeometries([mk(0, .34), mk(1.9, -.22)]), 0xffffff);
}
const SPRIG = sprigGeo();
function tuftGeo() {
  const a = new THREE.PlaneGeometry(1, 1); a.translate(0, .5, 0);
  const b = a.clone().rotateY(Math.PI / 2);
  const g = mergeGeometries([a, b]);
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return colorGeo(g, 0xffffff);
}
const TUFT = tuftGeo();

export const RED = [0xa3102f, 0x8a0b28, 0xb51838, 0x7a0a2a];
export const WHITE = [0xf1e3da, 0xe8d6d6, 0xf6ebe0];
export const PINK = [0xb86a80, 0xa5576f, 0xc98a9a];

export class Flora {
  constructor(bank, M) { this.B = bank; this.M = M; this.core = colorGeo(this._blob(), 0xffffff); const uv = this.core.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 2); }
  _blob() {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = V(), r = rng(9);
    const seen = new Map();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = v.x.toFixed(3) + v.y.toFixed(3) + v.z.toFixed(3);
      let s = seen.get(k); if (s === undefined) seen.set(k, s = .82 + r() * .32);
      v.multiplyScalar(s); p.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  }
  /* 花ひとつ。normal の向きに咲く */
  rose(x, y, z, size, color, normal) {
    const n = normal || V(rr(-.4, .4), 1, rr(-.4, .4));
    n.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), rr(0, TAU)));
    const m = new THREE.Matrix4().compose(V(x, y, z), q, V(size, size, size));
    const k = (R() * ROSE_HI.length) | 0, v = ROSE_HI[k] === FULL ? 0 : ROSE_HI[k] === HALF ? 1 : 2;
    this.B.put('rose' + v, ROSE_HI[k], this.M.petal, m, color, { lod: 'near' });
    this.B.put('roseL', ROSE_LO, this.M.petal, m, color, { lod: 'far', receive: false });
  }
  leaf(x, y, z, size, normal, tint = 0xffffff) {
    const n = normal ? normal.clone() : V(rr(-1, 1), rr(.2, 1), rr(-1, 1));
    n.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), rr(0, TAU)));
    this.B.put('sprig', SPRIG, this.M.leaf, new THREE.Matrix4().compose(V(x, y, z), q, V(size, size, size)), tint);
  }
  tuft(x, z, size, tint = 0xffffff, y = 0) { this.B.put('tuft', TUFT, this.M.grass, mat4(x, y, z, rr(0, TAU), size), tint, { noReflect: true }); }
  /* 茂みの奥：葉の重なった面 */
  dark(x, y, z, sx, sy, sz, tint = 0xc4d4c4) { this.B.put('core', this.core, this.M.core, mat4(x, y, z, rr(0, TAU), sx, sy, sz), tint); }

  /* 丸い茂み */
  bush(x, z, r, h, { colors = RED, roses = 14, leaves = 30, y = 0, size = .2 } = {}) {
    this.B.shadow(this.M.shadow, x, y, z, r * 3);
    this.dark(x, y + h * .42, z, r * .66, h * .44, r * .66);
    for (let i = 0; i < leaves * 1.2; i++) {
      const a = rr(0, TAU), v = rr(.02, 1), c = Math.sqrt(1 - Math.pow(v * 1.6 - .8, 2) * .8);
      const n = V(Math.cos(a) * c, v - .35, Math.sin(a) * c);
      this.leaf(x + n.x * r * .72, y + v * h * .82, z + n.z * r * .72, rr(.28, .48) * Math.min(1.2, r + .25), n, 0xcdd6d2);
    }
    for (let i = 0; i < roses; i++) {
      const a = rr(0, TAU), v = rr(.12, 1), c = Math.sqrt(Math.max(.1, 1 - Math.pow(v * 1.5 - .6, 2)));
      this.rose(x + Math.cos(a) * r * c, y + v * h, z + Math.sin(a) * r * c, rr(.8, 1.45) * size, pick(colors), V(Math.cos(a) * c, v * .9, Math.sin(a) * c));
    }
  }
  /* 生垣：線分に沿う */
  hedge(x0, z0, x1, z1, h, th, { colors = RED, density = 1, roses = 1, y = 0 } = {}) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
    const steps = Math.max(1, Math.round(len / 1.1));
    for (let i = 0; i < steps; i++) {
      const t = (i + .5) / steps, cx = x0 + dx * t, cz = z0 + dz * t;
      this.dark(cx, y + h * .46, cz, th * .5, h * .5, th * .5);
      this.dark(cx, y + h * .18, cz, th * .6, h * .26, th * .6);
    }
    const nl = Math.round(len * h * 5 * density);
    for (let i = 0; i < nl; i++) {
      const t = R(), side = R() < .5 ? -1 : 1, v = rr(0, 1);
      const off = th * .42 * side * (v > .85 ? R() : 1);
      this.leaf(x0 + dx * t + nx * off, y + v * h * .9, z0 + dz * t + nz * off, rr(.36, .62), V(nx * side + rr(-.6, .6), rr(-.1, 1), nz * side + rr(-.6, .6)));
    }
    const nrs = Math.round(len * h * 1.7 * roses);
    for (let i = 0; i < nrs; i++) {
      const t = R(), side = R() < .5 ? -1 : 1, v = rr(.12, 1.02), top = v > .9;
      const off = top ? rr(-.5, .5) * th : th * .56 * side;
      this.rose(x0 + dx * t + nx * off, y + v * h, z0 + dz * t + nz * off, rr(.12, .25), pick(colors), top ? V(rr(-.3, .3), 1, rr(-.3, .3)) : V(nx * side, rr(.1, .7), nz * side));
    }
  }
  /* 曲線に沿うつる薔薇 */
  vine(points, { radius = .35, colors = RED, roses = 4, leaves = 9, size = .2, stem = true } = {}) {
    const curve = new THREE.CatmullRomCurve3(points), len = curve.getLength();
    if (stem) this.B.add(new THREE.TubeGeometry(curve, Math.max(4, len * 2 | 0), .045, 5), this.M.matte, null, 0x241a1c);
    for (let i = 0; i < len * leaves; i++) {
      const p = curve.getPoint(R());
      const n = V(rr(-1, 1), rr(-.7, 1), rr(-1, 1)).normalize();
      this.leaf(p.x + n.x * radius * .6, p.y + n.y * radius * .6 - .12, p.z + n.z * radius * .6, rr(.26, .5), n);
    }
    for (let i = 0; i < len * roses; i++) {
      const p = curve.getPoint(R());
      const n = V(rr(-1, 1), rr(-.5, 1), rr(-1, 1)).normalize();
      this.rose(p.x + n.x * radius, p.y + n.y * radius, p.z + n.z * radius, rr(.7, 1.3) * size, pick(colors), n);
    }
  }

  /* きのこ。大きいものは静的に焼く */
  mushroom(x, z, h, capR, capColor, { spots = true, y = 0, lean = .12, glow = false } = {}) {
    const lx = rr(-lean, lean) * h, lz = rr(-lean, lean) * h;
    const stem = new THREE.CylinderGeometry(capR * .16, capR * .27, h, 14, 10, true);
    const p = stem.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / h + .5, bulge = 1 + Math.sin(t * 9) * .04 + Math.pow(1 - t, 4) * .5;
      p.setX(i, p.getX(i) * bulge + lx * t * t); p.setZ(i, p.getZ(i) * bulge + lz * t * t);
    }
    stem.computeVertexNormals();
    this.B.add(stem, this.M.soft, mat4(x, y + h / 2, z), 0xd9c6c0);
    const prof = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14, a = t * Math.PI / 2; prof.push(new THREE.Vector2(Math.cos(a) * capR * (1 + Math.sin(a * 2) * .03), Math.sin(a) * capR * .62)); }
    prof[0].y = -capR * .04;
    const cap = new THREE.LatheGeometry(prof, 36);
    const cc = new THREE.Color(capColor), cp = cap.attributes.position, ca = new Float32Array(cp.count * 3);
    for (let i = 0; i < cp.count; i++) { const k = .62 + clamp(cp.getY(i) / (capR * .62), 0, 1) * .5; ca.set([cc.r * k, cc.g * k, cc.b * k], i * 3); }
    cap.setAttribute('color', new THREE.BufferAttribute(ca, 3));
    const top = mat4(x + lx, y + h, z + lz, rr(0, TAU), 1, 1, 1, rr(-.1, .1), rr(-.1, .1));
    this.B.add(cap, this.M.soft, top);
    // ひだ
    const gills = new THREE.RingGeometry(capR * .15, capR * 1.0, 72, 2);
    gills.rotateX(Math.PI / 2);
    const gp = gills.attributes.position, gc = new Float32Array(gp.count * 3);
    for (let i = 0; i < gp.count; i++) {
      const rad = Math.hypot(gp.getX(i), gp.getZ(i)), k = (Math.round(Math.atan2(gp.getZ(i), gp.getX(i)) / TAU * 72) & 1) ? .75 : .42;
      gp.setY(i, (1 - rad / capR) * capR * .16 - capR * .035);
      gc.set([k, k * .72, k * .78], i * 3);
    }
    gills.setAttribute('color', new THREE.BufferAttribute(gc, 3)); gills.computeVertexNormals();
    this.B.add(gills, glow ? this.M.glowP : this.M.soft, top);
    if (spots) {
      const dot = new THREE.SphereGeometry(1, 10, 6);
      for (let i = 0; i < 16; i++) {
        const a = rr(0, TAU), b = rr(.18, 1.35), s = rr(.05, .14) * capR;
        const n = V(Math.cos(b) * Math.cos(a), Math.sin(b) * .62, Math.cos(b) * Math.sin(a));
        const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(n.x, n.y / .38, n.z).normalize());
        const m = new THREE.Matrix4().compose(V(n.x * capR, n.y * capR, n.z * capR), q, V(s, s * .22, s));
        this.B.add(dot, glow ? this.M.glowP : this.M.soft, top.clone().multiply(m), glow ? 0xffffff : 0xf3e4dc);
      }
    }
  }

  /* ねじれて曲がった木 */
  twisted(x, z, h, { color = 0x3a2436, foliage = 0x8a4a92, leaves = 70, curl = 1, y = 0 } = {}) {
    const tube = (pts, r0, r1) => {
      const c = new THREE.CatmullRomCurve3(pts), seg = 22, rad = 9;
      const g = new THREE.TubeGeometry(c, seg, 1, rad), p = g.attributes.position, v = V(), cen = V();
      for (let i = 0; i <= seg; i++) {
        c.getPointAt(i / seg, cen);
        for (let j = 0; j <= rad; j++) {
          const k = i * (rad + 1) + j; v.fromBufferAttribute(p, k).sub(cen);
          v.multiplyScalar(lerp(r0, r1, i / seg) * (1 + .18 * Math.sin(j * 2.1 + i * .9)));
          v.add(cen); p.setXYZ(k, v.x, v.y, v.z);
        }
      }
      g.computeVertexNormals(); this.B.add(g, this.M.soft, null, color); return c;
    };
    const ph = rr(0, TAU), pts = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      pts.push(V(x + Math.sin(ph + t * 4.2) * t * curl * h * .17, y + t * h - (i ? 0 : .3), z + Math.cos(ph + t * 3.4) * t * curl * h * .15));
    }
    const trunk = tube(pts, h * .075, h * .018);
    const tips = [pts[5]];
    for (let b = 0; b < 4; b++) {
      const t = .42 + b * .14, s = trunk.getPoint(t), a = ph + b * 2.3, L = h * rr(.28, .46);
      const bp = [s,
        V(s.x + Math.cos(a) * L * .45, s.y + L * .28, s.z + Math.sin(a) * L * .45),
        V(s.x + Math.cos(a) * L * .85, s.y + L * .22, s.z + Math.sin(a) * L * .85),
        V(s.x + Math.cos(a + .5) * L, s.y + L * .42, s.z + Math.sin(a + .5) * L),
        V(s.x + Math.cos(a + .9) * L * .88, s.y + L * .52, s.z + Math.sin(a + .9) * L * .88)];
      tube(bp, h * .026, .02);
      tips.push(bp[4], bp[2]);
    }
    for (let i = 0; i < leaves; i++) {
      const t = pick(tips);
      this.leaf(t.x + rr(-1, 1) * h * .11, t.y + rr(-.7, .8) * h * .08, t.z + rr(-1, 1) * h * .11, rr(.6, 1.2) * h * .1, null, foliage);
    }
  }
}
