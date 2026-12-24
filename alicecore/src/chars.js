/* 住人たち。丸い形を溶け合わせて（距離場）1枚の肌にする独自デザイン */
import { THREE, V, TAU, rr, R, mat4, colorGeo, normalizeGeo, mergeGeometries, clamp } from './core.js';
import { rim } from './mats.js';

/* ── 距離場 → メッシュ（surface nets） ── */
const E = (x, y, z, rx, ry, rz, c, k = .06) => ({ t: 0, p: [x, y, z], r: [rx, ry, rz], c: new THREE.Color(c), k });
const C = (a, b, r0, r1, c, k = .06) => ({ t: 1, a, b, r0, r1, c: new THREE.Color(c), k });
function dist(s, x, y, z) {
  if (s.t === 0) {
    const px = x - s.p[0], py = y - s.p[1], pz = z - s.p[2], [a, b, c] = s.r;
    const k0 = Math.hypot(px / a, py / b, pz / c), k1 = Math.hypot(px / (a * a), py / (b * b), pz / (c * c));
    return k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -Math.min(a, b, c);
  }
  const bax = s.b[0] - s.a[0], bay = s.b[1] - s.a[1], baz = s.b[2] - s.a[2], pax = x - s.a[0], pay = y - s.a[1], paz = z - s.a[2];
  const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - (s.r0 + (s.r1 - s.r0) * h);
}
export function blob(shapes, cell = .025, paint) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const s of shapes) {
    const pts = s.t === 0 ? [[s.p, s.r]] : [[s.a, [s.r0, s.r0, s.r0]], [s.b, [s.r1, s.r1, s.r1]]];
    for (const [p, r] of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r[i] - .08); hi[i] = Math.max(hi[i], p[i] + r[i] + .08); }
  }
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), [nx, ny, nz] = n;
  const field = (x, y, z) => {
    let d = 1e9;
    for (const s of shapes) { const e = dist(s, x, y, z), k = s.k, h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * .25; }
    return d;
  };
  const F = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[i + nx * (j + ny * k)] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], col = [], idx = [];
  const tmp = new THREE.Color();
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0; const v = [];
    for (let c = 0; c < 8; c++) { v[c] = F[i + (c & 1) + nx * (j + ((c >> 1) & 1) + ny * (k + ((c >> 2) & 1)))]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
      if (a & bit) continue; const b = a | bit;
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t; m++;
    }
    const x = lo[0] + (i + sx / m) * cell, y = lo[1] + (j + sy / m) * cell, z = lo[2] + (k + sz / m) * cell;
    vid[i + nx * (j + ny * k)] = pos.length / 3;
    pos.push(x, y, z);
    const e = cell * .5;
    const gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e), gl = Math.hypot(gx, gy, gz) || 1;
    nor.push(gx / gl, gy / gl, gz / gl);
    let r = 0, g = 0, b = 0, w = 0;
    for (const s of shapes) { const ww = Math.exp(-Math.max(dist(s, x, y, z), -.02) / (cell * .45)); r += s.c.r * ww; g += s.c.g * ww; b += s.c.b * ww; w += ww; }
    tmp.setRGB(r / w, g / w, b / w);
    if (paint) paint(x, y, z, tmp);
    col.push(tmp.r, tmp.g, tmp.b);
  }
  const axes = [[1, nx, nx * ny], [nx, nx * ny, 1], [nx * ny, 1, nx]];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const at = i + nx * (j + ny * k), a = F[at] < 0;
    for (let ax = 0; ax < 3; ax++) {
      const [s, u, w] = axes[ax];
      if ((F[at + s] < 0) === a) continue;
      const q = [vid[at - u - w], vid[at - w], vid[at], vid[at - u]];
      if (q.some(x => x < 0)) continue;
      if (a) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

export class Chars {
  constructor(M, scene) {
    this.M = M; this.scene = scene; this.list = [];
    this.skin = rim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), .5, .07, 2.2);
    this.eye = new THREE.MeshStandardMaterial({ roughness: .05, metalness: .4, envMapIntensity: 2.4, vertexColors: true });
  }
  mesh(geo, mat = this.skin) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; return m; }
  ball(r, c, mat = this.eye, sx = 1, sy = 1, sz = 1) { return this.mesh(colorGeo(new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz), c), mat); }
  lathe(pts, c, mat = this.skin, seg = 36, wave = 0) {
    const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
    if (wave) {
      const p = g.attributes.position, top = Math.max(...pts.map(q => q[1]));
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + Math.sin(a * 14) * wave * (1 - p.getY(i) / top);
        p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
      }
      g.computeVertexNormals();
    }
    return this.mesh(colorGeo(g, c), mat);
  }
  torus(r, t, c, mat = this.M.gold) { return this.mesh(colorGeo(new THREE.TorusGeometry(r, t, 8, 36), c), mat); }
  register(id, root, head, parts = {}) {
    const o = { id, root, head, parts, baseY: root.position.y, t: rr(0, 10), ...parts };
    this.scene.add(root); this.list.push(o); return o;
  }
  place(o, x, y, z, ry) { o.root.position.set(x, y, z); o.baseY = y; o.root.rotation.y = ry; }

  /* 白うさぎ / 三月うさぎ */
  rabbit({ hare = false } = {}) {
    const fur = hare ? 0x9a6c52 : 0xece4e2, belly = hare ? 0xd9b99a : 0xf6f0ee, inner = hare ? 0x9c5560 : 0xd9939f;
    const vest = hare ? 0x3e2a4e : 0x86102c, coat = hare ? 0x5a4632 : 0x2a1c38;
    const root = new THREE.Group(), head = new THREE.Group();
    const body = blob([
      E(0, .62, 0, .2, .26, .17, coat), E(0, .66, .07, .15, .2, .13, vest, .03), E(0, .86, .02, .1, .09, .1, belly, .05),
      C([-.09, .42, 0], [-.11, .08, .02], .095, .065, hare ? fur : 0x1e1420), C([.09, .42, 0], [.11, .08, .02], .095, .065, hare ? fur : 0x1e1420),
      E(-.12, .045, .09, .085, .05, .16, fur, .03), E(.12, .045, .09, .085, .05, .16, fur, .03),
      C([-.19, .76, 0], [-.27, .55, .08], .065, .05, coat, .04), C([.19, .76, 0], [.25, .62, .18], .065, .05, coat, .04),
      E(-.28, .51, .11, .055, .06, .055, fur, .02), E(.23, .63, .24, .055, .055, .06, fur, .02),
      E(0, .45, -.18, .09, .09, .08, fur, .03),
    ], .016);
    root.add(this.mesh(body));
    const ears = [];
    const hd = blob([
      E(0, .02, 0, .2, .18, .17, fur), E(0, -.045, .12, .11, .085, .09, belly, .05), E(-.1, -.04, .08, .08, .07, .07, fur), E(.1, -.04, .08, .08, .07, .07, fur),
    ], .012);
    head.add(this.mesh(hd));
    for (const s of [-1, 1]) {
      const ear = new THREE.Group();
      const bent = hare && s > 0;
      ear.add(this.mesh(blob([
        C([0, 0, 0], [s * .02, .24, -.02], .04, .068, fur), C([s * .02, .24, -.02], bent ? [s * .14, .34, .08] : [s * .05, .47, -.05], .068, .03, fur, .08),
        E(s * .012, .2, .034, .035, .14, .028, inner, .012),
      ], .012)));
      ear.position.set(s * .085, .14, -.02); ear.rotation.z = -s * (hare ? .28 : .1); head.add(ear); ears.push(ear);
      const eye = this.ball(.033, hare ? 0x3a1406 : 0x5a0518); eye.position.set(s * .092, .045, .135); head.add(eye);
      const glint = this.ball(.008, 0xffffff, this.M.glowW); glint.position.set(s * .084, .056, .166); head.add(glint);
      for (let i = 0; i < 3; i++) {
        const w = this.mesh(colorGeo(new THREE.CylinderGeometry(.0015, .0008, .18, 4).rotateZ(Math.PI / 2), 0xf4ece8), this.M.matte);
        w.position.set(s * .15, -.04 - i * .016, .17); w.rotation.z = s * (i - 1) * .18; w.rotation.y = -s * .3; head.add(w);
      }
    }
    const nose = this.ball(.022, 0x9a3c52, this.skin, 1.3, .8, .8); nose.position.set(0, -.015, .214); head.add(nose);
    head.position.set(0, 1.06, .03); root.add(head);
    // 蝶ネクタイと上着のボタン
    for (const s of [-1, 1]) { const b = this.mesh(colorGeo(new THREE.ConeGeometry(.052, .12, 10).rotateZ(s * Math.PI / 2), hare ? 0x6a7a42 : 0x9a1030), this.skin); b.position.set(s * .06, .875, .15); b.scale.z = .5; root.add(b); }
    const kn = this.ball(.028, 0xc9a46a, this.M.gold); kn.position.set(0, .875, .16); root.add(kn);
    for (let i = 0; i < 3; i++) { const b = this.ball(.014, 0xffffff, this.M.gold); b.position.set(0, .76 - i * .085, .2 - i * .008); root.add(b); }
    let watch = null;
    if (!hare) {
      watch = new THREE.Group();
      watch.add(this.mesh(colorGeo(new THREE.CylinderGeometry(.07, .07, .025, 28).rotateX(Math.PI / 2), 0xffffff), this.M.gold), this.torus(.07, .01, 0xffffff));
      const f = this.mesh(colorGeo(new THREE.CircleGeometry(.058, 28), 0xf4ece0), this.M.porcelainW); f.position.z = .015; watch.add(f);
      for (const [l, a] of [[.045, .6], [.032, -1.4]]) { const h = this.mesh(colorGeo(new THREE.BoxGeometry(.006, l, .002).translate(0, l / 2, 0), 0x22121a), this.M.matte); h.position.z = .018; h.rotation.z = a; watch.add(h); }
      const loop = this.torus(.02, .005, 0xffffff); loop.position.y = .087; watch.add(loop);
      watch.position.set(.23, .68, .3); watch.rotation.x = -.25; root.add(watch);
    }
    return this.register(hare ? 'hare' : 'rabbit', root, head, { ears, watch });
  }

  /* 帽子屋 */
  hatter() {
    const root = new THREE.Group(), head = new THREE.Group();
    const coat = 0x45143a, skin = 0xe9cdc4;
    root.add(this.mesh(blob([
      E(0, 1.0, 0, .2, .3, .13, coat), E(0, 1.2, 0, .27, .12, .13, coat, .1), E(0, 1.06, .09, .09, .22, .07, 0xd8b36a, .025),
      C([-.1, .78, 0], [-.13, .08, 0], .09, .06, 0x2b2234), C([.1, .78, 0], [.13, .08, 0], .09, .06, 0x2b2234),
      E(-.13, .05, .07, .075, .05, .15, 0x1a0c10, .02), E(.13, .05, .07, .075, .05, .15, 0x1a0c10, .02),
      C([-.27, 1.22, 0], [-.39, .93, .06], .072, .052, coat), C([-.39, .93, .06], [-.3, .9, .3], .052, .046, coat),
      C([.27, 1.22, 0], [.43, 1.05, .08], .072, .052, coat), C([.43, 1.05, .08], [.42, 1.3, .28], .052, .046, coat),
      E(-.29, .9, .34, .048, .03, .065, skin, .01), E(.42, 1.33, .3, .045, .055, .04, skin, .01),
      C([0, 1.26, 0], [0, 1.42, 0], .065, .06, skin, .03),
    ], .018)));
    const skirt = this.lathe([[.3, .55], [.21, .82], [.19, .9]], coat, this.M.velvet, 30, .08); root.add(skirt);
    head.add(this.mesh(blob([E(0, 0, 0, .135, .16, .13, skin), E(0, -.075, .03, .085, .075, .085, skin, .05), C([0, .02, .12], [0, -.035, .16], .016, .024, skin, .02)], .01)));
    const hair = [];
    for (let i = 0; i < 46; i++) {
      const a = rr(.9, TAU - .9), y = rr(-.08, .1), s = rr(.035, .065);
      hair.push(colorGeo(new THREE.IcosahedronGeometry(s, 1).translate(Math.sin(a) * .14, y, Math.cos(a) * .125), [0xb5451c, 0xc9601f, 0x8c2f18][i % 3]));
    }
    head.add(this.mesh(mergeGeometries(hair.map(normalizeGeo))));
    for (const s of [-1, 1]) {
      const eye = this.ball(.02, s < 0 ? 0x1c6a52 : 0x7a4a10); eye.position.set(s * .048, .018, .122); head.add(eye);
      const lid = this.mesh(colorGeo(new THREE.TorusGeometry(.027, .006, 6, 16, Math.PI), 0x6a2a18)); lid.position.set(s * .048, .03, .126); head.add(lid);
    }
    const mouth = this.mesh(colorGeo(new THREE.TorusGeometry(.046, .006, 6, 20, Math.PI), 0x7a2030)); mouth.rotation.z = Math.PI; mouth.position.set(0, -.062, .112); head.add(mouth);
    const hat = new THREE.Group();
    hat.add(this.lathe([[0, 0], [.27, 0], [.29, .025], [.17, .035], [.155, .06], [.19, .45], [.17, .47], [0, .48]], 0x24142c, this.M.velvet, 36));
    hat.add(this.lathe([[.166, .08], [.17, .15]], 0x8c1a34, this.M.velvet, 36));
    const tag = this.mesh(colorGeo(new THREE.BoxGeometry(.09, .065, .006), 0xe8dcc6), this.M.paint); tag.position.set(.07, .17, .16); tag.rotation.set(0, .4, .2); hat.add(tag);
    for (let i = 0; i < 3; i++) { const f = this.mesh(colorGeo(new THREE.SphereGeometry(.035, 8, 16).scale(.6, 4.2, .15), [0x6a2a6a, 0x2a6a62, 0x9a2040][i]), this.skin); f.position.set(-.16 - i * .025, .26 + i * .02, -i * .04); f.rotation.z = .3 + i * .22; hat.add(f); }
    hat.position.y = .12; hat.rotation.z = -.14; head.add(hat);
    head.position.set(0, 1.55, 0); root.add(head);
    for (const s of [-1, 1]) { const b = this.mesh(colorGeo(new THREE.ConeGeometry(.065, .17, 10).rotateZ(s * Math.PI / 2), 0x2a6a70), this.skin); b.position.set(s * .08, 1.31, .11); b.scale.z = .45; root.add(b); }
    const cup = new THREE.Group(); cup.position.set(.42, 1.39, .34); root.add(cup);
    return this.register('hatter', root, head, { cup, arm: true });
  }

  /* ハートの女王 */
  queen() {
    const root = new THREE.Group(), head = new THREE.Group();
    const red = 0x8c0c28, dark = 0x1c0a14, skin = 0xecd4cc;
    root.add(this.lathe([[.95, 0], [.82, .12], [.56, .5], [.34, .85], [.2, 1.02]], red, this.M.velvet, 72, .09));
    for (const [r, y] of [[.95, .02], [.6, .44]]) { const t = this.torus(r * 1.02, .022, 0xffffff); t.rotation.x = Math.PI / 2; t.position.y = y; root.add(t); }
    const front = this.lathe([[.98, .01], [.85, .12], [.585, .5], [.36, .85], [.215, 1.02]], dark, this.M.velvet, 12);
    front.geometry.dispose();
    front.geometry = colorGeo(new THREE.LatheGeometry([[.97, .01], [.84, .12], [.58, .5], [.36, .85], [.22, 1.02]].map(p => new THREE.Vector2(...p)), 12, -.42, .84), dark);
    root.add(front);
    for (let i = 0; i < 4; i++) { const h = this.heart(.07 - i * .009, 0xffffff, this.M.gold); h.position.set(0, .2 + i * .22, .82 - i * .17); h.rotation.x = -.5; root.add(h); }
    root.add(this.mesh(blob([
      E(0, 1.18, 0, .17, .2, .12, red), E(0, 1.33, 0, .22, .09, .12, red, .08), C([0, 1.36, 0], [0, 1.55, 0], .05, .045, skin, .03),
      E(-.25, 1.34, 0, .11, .1, .1, dark, .04), E(.25, 1.34, 0, .11, .1, .1, dark, .04),
      C([-.29, 1.3, 0], [-.36, 1.03, .13], .048, .032, dark), C([-.36, 1.03, .13], [-.16, 1.0, .3], .032, .026, skin),
      C([.29, 1.3, 0], [.36, 1.03, .13], .048, .032, dark), C([.36, 1.03, .13], [.2, 1.06, .32], .032, .026, skin),
    ], .014)));
    const collar = this.lathe([[.1, 0], [.3, .14], [.42, .36]], 0xf0e4dc, this.M.lace, 48, .12);
    collar.geometry = new THREE.LatheGeometry([[.12, 0], [.3, .14], [.44, .38]].map(p => new THREE.Vector2(...p)), 40, Math.PI * .42, Math.PI * 1.16);
    colorGeo(collar.geometry, 0xffffff); collar.position.set(0, 1.37, -.02); root.add(collar);
    head.add(this.mesh(blob([E(0, 0, 0, .125, .155, .125, skin), E(0, -.07, .03, .075, .07, .075, skin, .05), C([0, .02, .115], [0, -.03, .145], .011, .017, skin, .02)], .01)));
    head.add(this.mesh(blob([
      E(0, .075, -.04, .15, .13, .135, dark), E(-.14, .08, -.02, .09, .12, .09, dark), E(.14, .08, -.02, .09, .12, .09, dark), E(0, .21, -.05, .11, .09, .1, dark),
    ], .016)));
    for (const s of [-1, 1]) {
      const eye = this.ball(.019, 0x2a0610); eye.position.set(s * .045, .012, .118); head.add(eye);
      const brow = this.mesh(colorGeo(new THREE.BoxGeometry(.055, .008, .008), 0x2a0e14)); brow.position.set(s * .047, .055, .12); brow.rotation.z = s * .24; head.add(brow);
      const blush = this.ball(.022, 0xb24a60, this.skin, 1, .8, .3); blush.position.set(s * .072, -.035, .105); head.add(blush);
    }
    const lips = this.heart(.022, 0x8c0c28, this.skin); lips.position.set(0, -.07, .118); head.add(lips);
    const crown = new THREE.Group();
    const band = this.torus(.085, .018, 0xffffff); band.rotation.x = Math.PI / 2; crown.add(band);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, s = this.mesh(colorGeo(new THREE.ConeGeometry(.022, .12, 6), 0xffffff), this.M.gold); s.position.set(Math.sin(a) * .085, .065, Math.cos(a) * .085); crown.add(s); const j = this.ball(.016, 0xc4163c, this.M.gloss); j.position.set(Math.sin(a) * .085, .135, Math.cos(a) * .085); crown.add(j); }
    crown.position.set(.03, .31, -.04); crown.rotation.z = -.18; head.add(crown);
    head.position.set(0, 1.63, .01); root.add(head);
    const sceptre = new THREE.Group();
    sceptre.add(this.mesh(colorGeo(new THREE.CylinderGeometry(.016, .016, .8, 8), 0xffffff), this.M.gold));
    const sh = this.heart(.08, 0xa80e30, this.M.gloss); sh.position.y = .47; sceptre.add(sh);
    sceptre.position.set(.24, 1.1, .34); sceptre.rotation.z = -.2; root.add(sceptre);
    return this.register('queen', root, head, {});
  }
  heart(s, c, mat) {
    const sh = new THREE.Shape(); sh.moveTo(0, -1);
    sh.bezierCurveTo(-1.6, .1, -1.1, 1.3, 0, .55); sh.bezierCurveTo(1.1, 1.3, 1.6, .1, 0, -1);
    const g = new THREE.ExtrudeGeometry(sh, { depth: .25, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 2 });
    g.translate(0, 0, -.12); g.scale(s, s, s);
    return this.mesh(colorGeo(g, c), mat);
  }

  /* チェシャ猫。笑顔だけを残して消えられる */
  cat() {
    const root = new THREE.Group(), head = new THREE.Group();
    const stripe = (x, y, z, c) => { const k = Math.sin(y * 42 + Math.sin(x * 14) * 2 + z * 20); if (k > .25) c.lerp(new THREE.Color(0x2a0e42), clamp((k - .25) * 2.6, 0, .9)); };
    const bodyMat = this.skin.clone(); bodyMat.onBeforeCompile = this.skin.onBeforeCompile; bodyMat.customProgramCacheKey = this.skin.customProgramCacheKey; bodyMat.transparent = true;
    const fur = 0x9a4a9c, pink = 0xd07aa8;
    root.add(this.mesh(blob([
      E(0, .2, -.14, .3, .22, .36, fur), E(0, .26, .14, .22, .24, .2, fur, .14), E(0, .2, .24, .13, .15, .11, pink, .1),
      C([-.13, .2, .24], [-.15, .02, .4], .085, .075, fur), C([.13, .2, .24], [.15, .02, .4], .085, .075, fur),
      E(-.24, .08, -.2, .13, .09, .2, fur, .08), E(.24, .08, -.2, .13, .09, .2, fur, .08),
      C([.05, .14, -.46], [.4, .1, -.56], .085, .075, fur), C([.4, .1, -.56], [.56, .34, -.34], .075, .065, fur), C([.56, .34, -.34], [.5, .66, -.24], .065, .04, fur),
    ], .022, stripe), bodyMat));
    head.add(this.mesh(blob([
      E(0, 0, 0, .31, .24, .22, fur), E(-.2, -.06, .05, .16, .13, .12, fur), E(.2, -.06, .05, .16, .13, .12, fur),
      C([-.17, .13, 0], [-.27, .36, 0], .11, .012, fur, .05), C([.17, .13, 0], [.27, .36, 0], .11, .012, fur, .05),
    ], .018, stripe), bodyMat));
    const grin = new THREE.Group();
    const toothMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.15, 1.05), vertexColors: true });
    const gumMat = new THREE.MeshBasicMaterial({ color: 0x200818, vertexColors: true });
    const sm = (i, n) => { const t = i / n * 2 - 1; return [t * .2, t * t * .105 - .095, .235 - t * t * .085]; };
    const gum = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, i) => V(...sm(i, 10)))), 30, .042, 8);
    const gm = new THREE.Mesh(colorGeo(gum, 0xffffff), gumMat); gm.scale.z = .7; gm.position.z = .058; grin.add(gm);
    for (let i = 0; i <= 14; i++) {
      const [x, y, z] = sm(i, 14), h = .05 * (1 - Math.abs(i / 7 - 1) * .45);
      for (const s of [1, -1]) {
        const t = new THREE.Mesh(colorGeo(new THREE.ConeGeometry(.0145, h, 4).rotateX(s > 0 ? Math.PI : 0), 0xffffff), toothMat);
        t.position.set(x, y + s * h * .48, z + .016); grin.add(t);
      }
    }
    head.add(grin);
    const eyes = new THREE.Group();
    const irisMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.5, .55), vertexColors: true });
    for (const s of [-1, 1]) {
      const iris = new THREE.Mesh(colorGeo(new THREE.SphereGeometry(.064, 20, 14).scale(1, .72, .45), 0xffffff), irisMat); iris.position.set(s * .115, .065, .19); iris.rotation.z = s * .25; eyes.add(iris);
      const pupil = new THREE.Mesh(colorGeo(new THREE.SphereGeometry(.05, 10, 10).scale(.16, .8, .25), 0x0a0208), gumMat); pupil.position.set(s * .115, .065, .222); eyes.add(pupil);
    }
    head.add(eyes);
    const nose = this.ball(.028, 0x3a1030, this.skin, 1.3, .8, .7); nose.position.set(0, 0, .235); head.add(nose);
    head.position.set(0, .58, .26); root.add(head);
    const fade = a => { bodyMat.opacity = a; bodyMat.depthWrite = a > .5; bodyMat.visible = a > .01; nose.visible = a > .3; };
    return this.register('cat', root, head, { fade, grin, eyes });
  }

  /* 青虫 */
  caterpillar() {
    const root = new THREE.Group(), head = new THREE.Group();
    const c = 0x3a6e9a, c2 = 0x2a4a7a;
    const seg = [[0, .2, -.95], [0, .17, -.65], [0, .19, -.36], [0, .24, -.09], [0, .42, .1], [0, .68, .16]];
    root.add(this.mesh(blob(seg.map((p, i) => E(p[0], p[1], p[2], .17 + i * .008, .16 + i * .008, .18, i & 1 ? c : c2, .07)), .022)));
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const f = this.ball(.045, 0xd8a860, this.skin); f.position.set(s * .14, .04, seg[i][2]); root.add(f); }
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const a = this.mesh(colorGeo(new THREE.CapsuleGeometry(.03, .2, 4, 8), c)); a.position.set(s * .2, .55 - i * .2, .2); a.rotation.set(-.8, 0, s * .6); root.add(a); }
    head.add(this.mesh(blob([E(0, 0, 0, .2, .19, .18, c), E(0, -.05, .1, .12, .09, .1, 0x6aa0b8, .06)], .015)));
    for (const s of [-1, 1]) {
      const eye = this.ball(.04, 0x120a18); eye.position.set(s * .075, .045, .165); head.add(eye);
      const lid = this.mesh(colorGeo(new THREE.SphereGeometry(.048, 14, 8, 0, TAU, 0, Math.PI * .46), c2)); lid.position.copy(eye.position); lid.rotation.x = .35; head.add(lid);
      const an = this.mesh(colorGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * .07, .15, 0), V(s * .13, .32, .02), V(s * .22, .38, .08)]), 12, .012, 5), c2)); head.add(an);
      const tip = this.ball(.033, 0xd8a860, this.skin); tip.position.set(s * .22, .38, .08); head.add(tip);
    }
    head.position.set(0, .93, .2); root.add(head);
    const pipe = new THREE.Group();
    const stem = this.mesh(colorGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(.04, .86, .37), V(.2, .62, .48), V(.4, .5, .4), V(.46, .24, .3)]), 20, .014, 6), 0xffffff), this.M.gold); pipe.add(stem);
    const vase = this.lathe([[0, 0], [.14, 0], [.17, .08], [.07, .2], [.04, .3], [.07, .33], [0, .33]], 0xffffff, this.M.porcelain, 24); vase.position.set(.46, 0, .3); pipe.add(vase);
    root.add(pipe);
    return this.register('caterpillar', root, head, {});
  }

  /* トランプ兵 */
  soldier(suit = 'h', statue = false) {
    const root = new THREE.Group(), head = new THREE.Group();
    const limb = statue ? 0xbcaeb6 : 0x2a141e, mat = statue ? this.M.marble : this.skin;
    this.soldierTex ||= {};
    const key = suit + (statue ? 's' : '');
    const card = this.soldierTex[key] ||= new THREE.MeshStandardMaterial({ map: this.cardMap(suit), roughness: statue ? .3 : .55, color: statue ? 0xd9ced6 : 0xffffff });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(.72, 1.06, .07), [mat, mat, mat, mat, card, card]);
    slab.geometry = colorGeo(slab.geometry, limb); slab.material.forEach(m => { if (m === card) m.vertexColors = false; });
    slab.position.y = 1.12; slab.castShadow = true; root.add(slab);
    const cap = (a, b, r) => { const d = V(...b).sub(V(...a)), m = this.mesh(colorGeo(new THREE.CapsuleGeometry(r, d.length(), 4, 8), limb), mat); m.position.set(...a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); root.add(m); };
    for (const s of [-1, 1]) { cap([s * .16, .6, 0], [s * .18, .06, 0], .045); const f = this.ball(.08, limb, mat, 1, .6, 1.6); f.position.set(s * .18, .05, .05); root.add(f); }
    cap([-.36, 1.46, 0], [-.48, 1.0, .08], .04); cap([.36, 1.46, 0], [.54, 1.2, .14], .04);
    head.add(this.ball(.15, limb, mat));
    const helm = this.mesh(colorGeo(new THREE.ConeGeometry(.17, .28, 16), statue ? 0xcfc0c6 : 0x86102c), mat); helm.position.y = .2; head.add(helm);
    const plume = this.ball(.055, 0xffffff, this.M.gold); plume.position.y = .37; head.add(plume);
    for (const s of [-1, 1]) { const e = this.ball(.022, statue ? 0x6a5a66 : 0xf4e8e0, this.M.gloss); e.position.set(s * .055, .02, .14); head.add(e); }
    head.position.set(0, 1.82, 0); root.add(head);
    const spear = this.mesh(colorGeo(new THREE.CylinderGeometry(.018, .018, 2.1, 6), 0xffffff), this.M.gold); spear.position.set(.56, 1.1, .16); root.add(spear);
    const tip = this.heart(.11, 0xffffff, this.M.gold); tip.position.set(.56, 2.24, .16); tip.scale.y = -1; root.add(tip);
    return { root, head };
  }
  cardMap(suit) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 376; const g = c.getContext('2d');
    g.fillStyle = '#e8dbc9'; g.fillRect(0, 0, 256, 376); g.strokeStyle = '#b08d4f'; g.lineWidth = 10; g.strokeRect(12, 12, 232, 352);
    g.fillStyle = suit === 'h' || suit === 'd' ? '#8e0f2a' : '#1c1218'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const s = { s: '♠', h: '♥', d: '♦', c: '♣' }[suit];
    g.font = '190px Georgia,serif'; g.fillText(s, 128, 200); g.font = '52px Georgia,serif'; g.fillText(s, 46, 52); g.fillText(s, 210, 330);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }

  /* 遠くから見ている、もう一人の誰か */
  watcher() {
    const root = new THREE.Group();
    const dress = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x6a5866, roughness: 1 });
    root.add(this.lathe([[.4, .28], [.26, .6], [.12, .9], [.1, .98]], 0x8a7686, dress, 30, .07));
    root.add(this.lathe([[0, .9], [.11, .94], [.13, 1.14], [.07, 1.22], [0, 1.23]], 0x8a7686, dress, 20));
    const head = new THREE.Group(); head.add(this.ball(.115, 0x1a0e16, dress));
    const hair = this.lathe([[.19, -.3], [.14, -.06], [.12, .05], [.05, .12], [0, .13]], 0x140a12, dress, 24); head.add(hair);
    head.position.y = 1.34; root.add(head);
    for (const s of [-1, 1]) {
      const leg = this.mesh(colorGeo(new THREE.CapsuleGeometry(.035, .3, 3, 8), 0x120a10), dress); leg.position.set(s * .07, .17, 0); root.add(leg);
      const arm = this.mesh(colorGeo(new THREE.CapsuleGeometry(.028, .38, 3, 8), 0x1a0e16), dress); arm.position.set(s * .17, .92, 0); arm.rotation.z = s * .24; root.add(arm);
    }
    this.scene.add(root);
    return { root, head };
  }

  update(dt, player, t) {
    for (const o of this.list) {
      o.t += dt;
      if (!o.root.visible) continue;
      const dx = player.x - o.root.position.x, dz = player.z - o.root.position.z, d = Math.hypot(dx, dz);
      // 近くに来た人を目で追う（首だけ）
      let want = 0;
      if (d < 8) { want = Math.atan2(dx, dz) - o.root.rotation.y; want = Math.atan2(Math.sin(want), Math.cos(want)); want = clamp(want, -.85, .85); }
      o.head.rotation.y += (want - o.head.rotation.y) * Math.min(1, dt * 2.5);
      o.head.rotation.z = Math.sin(o.t * .7) * .04;
      o.root.position.y = o.baseY + (o.id === 'cat' ? Math.sin(o.t * 1.1) * .03 : 0);
      o.root.scale.y = 1 + Math.sin(o.t * 1.7) * .006;
      if (o.ears) o.ears[0].rotation.x = Math.max(0, Math.sin(o.t * 1.3) * 3 - 2.6) * .5;
      if (o.id === 'hare') o.root.rotation.z = Math.sin(o.t * 7) * .012 * (Math.sin(o.t * .9) > .3 ? 1 : 0);
      if (o.watch) o.watch.rotation.z = Math.sin(o.t * 2.2) * .12;
    }
  }
}
