/* 小物と家具。pieces = [geo, 材質名, 色] の集まりを作り、置き場所の行列で配る */
import { THREE, mergeGeometries, V, TAU, R, rr, pick, mat4, colorGeo, normalizeGeo, lerp, clamp } from './core.js';
import * as T from './tex.js';

const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const tube = (pts, r, seg = 24, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, rad);
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const sph = (r, x = 0, y = 0, z = 0, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b).translate(x, y, z);
const cyl = (r0, r1, h, x = 0, y = 0, z = 0, s = 12) => new THREE.CylinderGeometry(r0, r1, h, s).translate(x, y, z);
const torus = (r, t, x = 0, y = 0, z = 0, flat = true, a = 8, b = 40) => { const g = new THREE.TorusGeometry(r, t, a, b); if (flat) g.rotateX(Math.PI / 2); return g.translate(x, y, z); };

/* ── 茶器 ── */
/* 高さに合わせて模様が貼れる回転体 */
function latheH(pts, h, seg = 36, smoothN = 22) {
  const curve = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const P = curve.getPoints(smoothN), g = new THREE.LatheGeometry(P, seg), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, clamp(P[i % P.length].y / h, 0, 1));
  return g;
}
/* 持ち手：耳の形の管。根元は太く、途中は細い */
function handle() {
  const c = new THREE.CatmullRomCurve3([V(.375, .35, 0), V(.49, .42, 0), V(.6, .36, 0), V(.585, .235, 0), V(.49, .155, 0), V(.31, .13, 0)]);
  const seg = 30, rad = 10, g = new THREE.TubeGeometry(c, seg, 1, rad), p = g.attributes.position, v = V(), cen = V();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; c.getPointAt(t, cen);
    const r = .022 + .014 * (Math.pow(1 - t, 4) + Math.pow(t, 3));
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(p, k).sub(cen).multiplyScalar(r); v.z *= 1.35; v.add(cen); p.setXYZ(k, v.x, v.y, v.z); }
  }
  g.computeVertexNormals(); return g;
}
function teacup(body = 'porcelain', tea = true) {
  const o = [
    [latheH([[.001, .012], [.16, .012], [.185, .0], [.205, .012], [.19, .05], [.25, .085], [.34, .16], [.39, .255], [.405, .34], [.425, .41], [.458, .455]], .46), body],
    [latheH([[.458, .455], [.452, .468], [.436, .462], [.403, .41], [.382, .33], [.362, .25], [.31, .165], [.22, .108], [.1, .088], [.001, .086]], .46), 'porcelainW'],
    [torus(.452, .011, 0, .464, 0, true, 8, 48), 'gold'], [torus(.196, .011, 0, .012, 0), 'gold'], [torus(.192, .006, 0, .052, 0), 'gold'],
    [handle(), 'porcelainW'], [new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(.5, .445, 0), V(.615, .4, 0), V(.628, .3, 0)]), 12, .008, 6), 'gold'],
  ];
  if (tea) o.push([new THREE.CircleGeometry(.384, 36).rotateX(-Math.PI / 2).translate(0, .335, 0), 'gloss', 0x8a3c12]);
  return o;
}
function saucer() {
  // 上面の絵付けは真上から貼る
  const top = new THREE.LatheGeometry([[.62, .112], [.6, .104], [.46, .072], [.36, .048], [.31, .036], [.295, .046], [.26, .034], [.001, .034]].map(p => new THREE.Vector2(...p)), 48);
  const p = top.attributes.position, uv = top.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) / 1.26, .5 - p.getZ(i) / 1.26);
  return [
    [top, 'saucerP'],
    [lathe([[.001, 0], [.27, 0], [.3, .016], [.34, .026], [.6, .086], [.632, .104], [.62, .112]], 48), 'porcelainW'],
    [torus(.622, .012, 0, .11, 0, true, 8, 56), 'gold'],
    // 小さな金のさじ
    [tube([[-.1, .09, .5], [.12, .075, .5], [.36, .1, .4], [.5, .125, .27]], .014, 14, 6), 'gold'],
    [sph(.055, 0, 0, 0, 14, 8).scale(1.35, .32, .9).translate(-.15, .09, .5), 'gold'], [sph(.026, .515, .128, .255, 8, 6), 'gold'],
  ];
}
function teapot() {
  return [
    [lathe([[0, 0], [.3, 0], [.34, .05], [.3, .09], [.46, .18], [.6, .36], [.62, .52], [.55, .72], [.38, .86], [.27, .9], [.29, .94]]), 'porcelain'],
    [lathe([[.29, .94], [.27, .99], [.2, 1.06], [.08, 1.11], [0, 1.12]]), 'porcelain'],
    [sph(.075, 0, 1.18, 0), 'gold'], [torus(.29, .018, 0, .93, 0), 'gold'], [torus(.31, .018, 0, .06, 0), 'gold'], [torus(.622, .012, 0, .5, 0), 'gold'],
    [tube([[-.52, .34, 0], [-.78, .42, 0], [-.86, .66, 0], [-.98, .86, 0], [-1.06, .9, 0]], .07, 20, 10), 'porcelainW'],
    [tube([[.54, .72, 0], [.84, .8, 0], [.98, .56, 0], [.82, .32, 0], [.56, .3, 0]], .052, 24, 8), 'porcelainW'],
  ];
}
function cakeStand() {
  const out = [[cyl(.03, .03, 1.55, 0, .78), 'gold'], [torus(.09, .018, 0, 1.63, 0, false), 'gold'], [lathe([[0, 0], [.24, 0], [.06, .1], [0, .1]]), 'gold']];
  [[.62, .16], [.47, .68], [.33, 1.18]].forEach(([r, y], tier) => {
    out.push([cyl(r, r * .92, .035, 0, y, 0, 36), 'porcelainW'], [torus(r, .014, 0, y + .018, 0), 'gold']);
    const n = [7, 5, 3][tier];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + tier, x = Math.cos(a) * r * .66, z = Math.sin(a) * r * .66;
      const c = [0xf3dfd8, 0xd98a98, 0x7a1a34, 0xe9c9a0][(i + tier) % 4];
      out.push([cyl(.09, .075, .12, x, y + .08, z, 14), 'soft', c], [sph(.092, 0, 0, 0, 12, 6).scale(1, .5, 1).translate(x, y + .14, z), 'soft', 0xf6e6e0], [sph(.028, x, y + .2, z, 8, 6), 'gloss', 0x9c0d2a]);
    }
  });
  return out;
}

/* ── 家具 ── */
function chair(style = 0) {
  const seat = [0x6e0e2a, 0x3c1650, 0x8a3a58, 0x24101c][style % 4];
  const frame = style % 2 ? 'gold' : 'porcelainW';
  const h = [1, 1.28, .9, 1.5][style % 4];
  const o = [];
  o.push([cyl(.36, .34, .06, 0, .5, 0, 24), frame], [sph(.33, 0, 0, 0, 20, 10).scale(1, .26, 1).translate(0, .545, 0), 'velvet', seat]);
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]])
    o.push([tube([[sx * .24, .5, sz * .24], [sx * .3, .34, sz * .3], [sx * .25, .16, sz * .25], [sx * .3, .01, sz * .3]], .03, 12, 6), frame]);
  const top = .56 + .78 * h;
  o.push([tube([[-.27, .5, -.27], [-.3, .9, -.34], [-.26, top, -.38], [0, top + .13, -.4], [.26, top, -.38], [.3, .9, -.34], [.27, .5, -.27]], .032, 40, 8), frame]);
  o.push([sph(.2, 0, 0, 0, 18, 12).scale(1, 1.5 * h, .24).translate(0, .56 + .42 * h, -.35), 'velvet', seat]);
  o.push([torus(.2, .018, 0, 0, 0, false, 6, 36).scale(1.05, 1.55 * h, 1).translate(0, .56 + .42 * h, -.35), frame]);
  o.push([sph(.055, 0, top + .18, -.4), 'gold'], [torus(.08, .016, -.1, top + .1, -.39, false, 6, 16), 'gold'], [torus(.08, .016, .1, top + .1, -.39, false, 6, 16), 'gold']);
  return o;
}
function candelabra() {
  const o = [[lathe([[0, 0], [.22, 0], [.2, .04], [.08, .08], [.045, .14], [.07, .22], [.03, .3], [.03, .56], [.065, .64], [.03, .72], [.03, .86], [.07, .9], [0, .9]], 16), 'gold']];
  const tips = [[0, .9, 0]];
  for (const a of [0, Math.PI]) {
    const c = Math.cos(a);
    o.push([tube([[0, .5, 0], [c * .16, .42, 0], [c * .32, .52, 0], [c * .32, .72, 0]], .018, 20, 6), 'gold'], [cyl(.055, .03, .05, c * .32, .73, 0), 'gold']);
    tips.push([c * .32, .74, 0]);
  }
  for (const [x, y, z] of tips) o.push([cyl(.03, .032, .3, x, y + .16, z), 'porcelainW'], [sph(.022, 0, 0, 0, 8, 8).scale(1, 2.4, 1).translate(x, y + .36, z), 'glowW']);
  return { pieces: o, tips: tips.map(([x, y, z]) => [x, y + .37, z]) };
}
function lantern() {
  const o = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) o.push([tube([[sx * .14, 0, sz * .14], [sx * .2, .42, sz * .2]], .016, 2, 5), 'iron']);
  o.push([box(.34, .05, .34, 0, 0, 0), 'iron'], [box(.46, .05, .46, 0, .44, 0), 'iron'], [new THREE.ConeGeometry(.32, .26, 4).rotateY(Math.PI / 4).translate(0, .6, 0), 'iron'],
    [sph(.045, 0, .76, 0), 'gold'], [cyl(.05, .09, .12, 0, -.08, 0, 6), 'iron'], [sph(.085, 0, 0, 0, 10, 10).scale(1, 1.6, 1).translate(0, .2, 0), 'glowW']);
  return o;
}
function chess(kind) {
  const base = [[0, 0], [.42, 0], [.44, .08], [.34, .12], [.36, .2], [.24, .28]];
  let prof, o = [];
  if (kind === 'pawn') prof = [...base, [.14, .55], [.12, .78], [.26, .82], [.14, .9], [.2, .98], [.22, 1.1], [.16, 1.2], [0, 1.24]];
  else if (kind === 'rook') prof = [...base, [.2, .5], [.18, 1.1], [.3, 1.18], [.3, 1.45], [.18, 1.45], [.18, 1.35], [0, 1.35]];
  else prof = [...base, [.16, .6], [.12, 1.25], [.28, 1.32], [.14, 1.4], [.15, 1.5], [.28, 1.82], [.2, 1.88], [.1, 1.95], [0, 1.97]];
  o.push([lathe(prof, 28), 'gloss']);
  if (kind === 'king') o.push([box(.09, .34, .09, 0, 2.12, 0), 'gloss'], [box(.26, .09, .09, 0, 2.14, 0), 'gloss']);
  if (kind === 'queen') for (let i = 0; i < 8; i++) o.push([sph(.055, Math.cos(i * TAU / 8) * .25, 1.9, Math.sin(i * TAU / 8) * .25), 'gloss']);
  if (kind === 'queen') o.push([sph(.09, 0, 2.03, 0), 'gloss']);
  return o;
}
function birdcage() {
  const o = [[cyl(.62, .66, .1, 0, 0, 0, 32), 'gold'], [torus(.6, .025, 0, .1, 0), 'gold'], [torus(.6, .025, 0, 1.1, 0), 'gold'], [torus(.1, .025, 0, 2.02, 0, false), 'gold']];
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * TAU, c = Math.cos(a) * .6, s = Math.sin(a) * .6;
    o.push([tube([[c, .05, s], [c, .8, s], [c, 1.15, s], [c * .82, 1.55, s * .82], [c * .42, 1.82, s * .42], [0, 1.9, 0]], .012, 18, 5), 'gold']);
  }
  o.push([sph(.07, 0, 1.93, 0), 'gold']);
  return o;
}
function bottle() {
  return [
    [lathe([[0, 0], [.13, 0], [.15, .03], [.15, .3], [.12, .36], [.05, .4], [.05, .5], [.065, .52], [0, .52]], 20), 'glass'],
    [lathe([[0, .02], [.13, .02], [.13, .24], [0, .24]], 20), 'gloss', 0x8c0f30],
    [cyl(.045, .04, .08, 0, .55, 0), 'wood'], [torus(.055, .012, 0, .42, 0), 'gold'],
  ];
}

export class Props {
  constructor(bank, M, glows, flora) {
    this.B = bank; this.M = M; this.G = glows; this.F = flora;
    this.lib = new Map();
    this.M.cardFaces = [['h', '8'], ['s', '2'], ['d', '7'], ['c', '5'], ['h', 'Q'], ['s', 'A'], ['h', '3'], ['d', '4'], ['s', 'K'], ['d', 'J'], ['c', '10']].map(([s, r]) => {
      const t = T.cardAtlas(s, r);
      return new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: .62, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .1 });
    });
    // 表と裏の2枚を合わせた、少し反った薄い札
    const face = (back) => {
      const g = new THREE.PlaneGeometry(.64, .92, 4, 5), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * .5 + (back ? .5 : 0));
      if (back) g.rotateY(Math.PI);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, x * x * .2 + Math.pow(Math.max(0, y - .2), 2) * .12 + x * y * .06 - (back ? .007 : 0)); }
      g.computeVertexNormals(); return g;
    };
    this.cardGeo = colorGeo(mergeGeometries([face(false), face(true)]), 0xffffff);
    this.faceTex = T.clockFace();
    this.M.face = new THREE.MeshStandardMaterial({ map: this.faceTex, roughness: .35, emissive: 0xffffff, emissiveMap: this.faceTex, emissiveIntensity: .16 });
  }
  /* 同じ材質・色の部品はまとめて、ライブラリに一度だけ持つ */
  _compile(name, pieces) {
    let e = this.lib.get(name);
    if (e) return e;
    const by = new Map();
    for (const [geo, mat, color] of pieces) {
      const k = mat + '|' + (color ?? '');
      if (!by.has(k)) by.set(k, { mat, color: color ?? 0xffffff, list: [] });
      by.get(k).list.push(colorGeo(normalizeGeo(geo), 0xffffff));
    }
    e = [...by.entries()].map(([k, v]) => ({ key: name + k, geo: mergeGeometries(v.list), mat: this.M[v.mat], color: v.color }));
    this.lib.set(name, e); return e;
  }
  _put(name, pieces, matrix, opt = {}) {
    for (const p of this._compile(name, pieces)) this.B.put(p.key, p.geo, p.mat, matrix, p.color, { cast: true, ...opt });
  }
  /* 単体のメッシュ群（動かしたり隠したりする物） */
  group(name, pieces) {
    const g = new THREE.Group();
    for (const p of this._compile(name, pieces)) {
      const geo = p.geo.clone(); colorGeo(geo, p.color);
      const m = new THREE.Mesh(geo, p.mat); m.castShadow = true; m.receiveShadow = true; g.add(m);
    }
    return g;
  }
  teacup(x, y, z, s = 1, ry = rr(0, TAU), { heart = false, plate = true, rz = 0, rx = 0 } = {}) {
    this.B.shadow(this.M.shadow, x, y, z, s * (plate ? 1.6 : 1.05));
    if (plate) this._put('saucer', saucer(), mat4(x, y, z, ry, s));
    this._put(heart ? 'cupH' : 'cup', teacup(heart ? 'porcelainH' : 'porcelain'), mat4(x, y + (plate ? .04 * s : 0), z, ry, s, s, s, rx, rz));
  }
  teapot(x, y, z, s = 1, ry = rr(0, TAU), rz = 0) { this.B.shadow(this.M.shadow, x, y, z, s * 1.8); this._put('pot', teapot(), mat4(x, y, z, ry, s, s, s, 0, rz)); }
  cakeStand(x, y, z, s = 1) { this.B.shadow(this.M.shadow, x, y, z, s * 1.6); this._put('stand', cakeStand(), mat4(x, y, z, rr(0, TAU), s)); }
  chair(x, z, ry, style = 0, s = 1, y = 0, rz = 0) { if (!rz) this.B.shadow(this.M.shadow, x, y, z, s * 1.25); this._put('chair' + (style % 4), chair(style), mat4(x, y, z, ry, s, s, s, 0, rz)); }
  chairGroup(style) { return this.group('chair' + (style % 4), chair(style)); }
  cupGroup(heart = false) { const g = this.group(heart ? 'cupH' : 'cup', teacup(heart ? 'porcelainH' : 'porcelain')); g.add(this.group('saucer', saucer())); return g; }
  candelabra(x, y, z, s = 1, ry = 0) {
    this._cande ||= candelabra();
    this.B.shadow(this.M.shadow, x, y, z, s * .75);
    this._put('cande', this._cande.pieces, mat4(x, y, z, ry, s), { cast: false });
    const c = Math.cos(ry), sn = Math.sin(ry);
    for (const [px, py, pz] of this._cande.tips) this.G.add(x + (px * c + pz * sn) * s, y + py * s, z + (-px * sn + pz * c) * s, .55 * s);
  }
  lantern(x, y, z, s = 1, color = 0xffbe78) { this._put('lantern', lantern(), mat4(x, y, z, 0, s), { cast: false }); this.G.add(x, y + .22 * s, z, 1.7 * s, color); }
  chess(kind, x, y, z, s, color, ry = 0, rz = 0, rx = 0) {
    for (const p of this._compile('chess' + kind, chess(kind))) this.B.put(p.key, p.geo, p.mat, mat4(x, y, z, ry, s, s, s, rx, rz), color, { cast: true });
  }
  birdcage(x, y, z, s = 1) { this._put('cage', birdcage(), mat4(x, y, z, 0, s)); }
  bottle(x, y, z, s = 1) { this._put('bottle', bottle(), mat4(x, y, z, 0, s), { cast: false }); }

  card(x, y, z, ry, rx = 0, rz = 0, s = 1) {
    const i = (R() * this.M.cardFaces.length) | 0;
    this.B.put('card' + i, this.cardGeo, this.M.cardFaces[i], mat4(x, y, z, ry, s, s, s, rx, rz), 0xffffff, { receive: false, noReflect: y < .1 });
  }

  /* クロスのかかった長テーブル。向きは ry */
  table(x, z, len, wid, ry = 0, { h = .92, cloth = true, y = 0 } = {}) {
    this.B.shadow(this.M.shadow, x, y, z, len * 1.45, wid * 1.6, ry);
    const base = mat4(x, y, z, ry);
    const add = (geo, mat, color, opt) => this.B.add(geo, this.M[mat], base.clone().multiply(mat4(0, 0, 0)), color, opt);
    add(box(len - .1, .07, wid - .1, 0, h - .04, 0), 'wood', 0xffffff);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const lx = sx * (len / 2 - .3), lz = sz * (wid / 2 - .25);
      add(lathe([[0, 0], [.07, 0], [.05, .1], [.09, .22], [.05, .34], [.11, h - .2], [.07, h - .08], [0, h - .08]], 12).translate(lx, 0, lz), 'wood', 0xffffff);
    }
    if (!cloth) return;
    const top = box(len + .02, .03, wid + .02, 0, h + .012, 0), tuv = top.attributes.uv, tp = top.attributes.position;
    for (let i = 0; i < tuv.count; i++) tuv.setXY(i, tp.getX(i) * 1.5, tp.getZ(i) * 1.5);
    add(top, 'cloth', 0xd8ccd0);
    add(box(len + .05, .012, wid * .24, 0, h + .032, 0), 'velvet', 0x5e0c26);
    for (const s of [-1, 1]) add(box(len + .06, .014, .022, 0, h + .033, s * wid * .12), 'gold', 0xffffff);
    // 垂れ下がる布と裾のレース
    const per = 2 * (len + wid), n = Math.ceil(per * 9);
    const skirt = (y0, y1, mat, v0, v1, uk, color) => {
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= n; i++) {
        let d = i / n * per, px, pz, nx, nz;
        if (d < len) { px = -len / 2 + d; pz = wid / 2; nx = 0; nz = 1; }
        else if ((d -= len) < wid) { px = len / 2; pz = wid / 2 - d; nx = 1; nz = 0; }
        else if ((d -= wid) < len) { px = len / 2 - d; pz = -wid / 2; nx = 0; nz = -1; }
        else { d -= len; px = -len / 2; pz = -wid / 2 + d; nx = -1; nz = 0; }
        const wave = Math.sin(i / n * per * 9) * .05 + .035, drop = Math.abs(Math.sin(i / n * per * 4.5)) * .08;
        for (const [k, vv] of [[y0, v0], [y1, v1]]) {
          const t = (h + .025 - k) / .62, o = wave * t;
          pos.push(px + nx * o, k - drop * t, pz + nz * o); uv.push(i / n * per * uk, vv);
        }
      }
      for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      add(g, mat, color, { cast: false });
    };
    skirt(h + .025, h - .36, 'cloth', 1, .42, 1.5, 0xd8ccd0);
    skirt(h - .345, h - .36, 'gold', 1, 0, 1, 0xffffff);
    skirt(h - .36, h - .58, 'lace', .8, .45, 1 / 3, 0xffffff);
  }

  signpost(x, z, ry, labels, h = 2.9) {
    this.B.add(cyl(.07, .1, h, 0, h / 2), this.M.wood, mat4(x, 0, z), 0x9a7a70);
    this.B.add(sph(.13, 0, h + .08), this.M.gold, mat4(x, 0, z));
    this.signGeo ||= (() => {
      const s = new THREE.Shape(); s.moveTo(-.8, -.2); s.lineTo(.68, -.2); s.lineTo(.92, 0); s.lineTo(.68, .2); s.lineTo(-.8, .2); s.lineTo(-.72, 0); s.closePath();
      const g = new THREE.ShapeGeometry(s); const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + .8) / 1.72, (p.getY(i) + .2) / .4);
      return g;
    })();
    labels.forEach(([text, dir, tilt = rr(-.12, .12)], i) => {
      const tex = T.signBoard(text);
      const m = new THREE.MeshStandardMaterial({ map: tex, roughness: .7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .12 });
      for (const back of [0, 1]) {
        const g = new THREE.Mesh(this.signGeo, m);
        if (back) g.scale.x = 1;
        g.position.set(x, h - .28 - i * .48, z);
        g.rotation.set(0, ry + (dir < 0 ? Math.PI : 0) + back * Math.PI, back ? -tilt : tilt, 'YXZ');
        g.translateZ(.075);
        this.B.scene.add(g);
      }
    });
  }

  /* 立体の時計：浮き彫りのローマ数字、唐草の金具、透かしの針。針は返り値の update で回す */
  clock(x, y, z, r, ry = 0, { speed = -1, pocket = false } = {}) {
    const root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = ry;
    const face = new THREE.Mesh(new THREE.CircleGeometry(r, 72), this.M.face); face.position.z = .06 * r; face.receiveShadow = true; root.add(face);
    const solid = (list, mat) => { const m = new THREE.Mesh(mergeGeometries(list.map(g => colorGeo(normalizeGeo(g), 0xffffff))), mat); m.castShadow = true; m.receiveShadow = true; root.add(m); return m; };
    const deco = [];
    // 枠：太い縁・段・細い縁
    deco.push(
      new THREE.LatheGeometry([[.99, .06], [1.0, .13], [1.04, .17], [1.09, .15], [1.1, .1], [1.14, .09], [1.17, .13], [1.2, .09], [1.19, 0], [1.14, -.08]].map(p => new THREE.Vector2(p[0] * r, p[1] * r)), 80).rotateX(Math.PI / 2),
      new THREE.TorusGeometry(r * .625, r * .014, 6, 72).translate(0, 0, r * .07));
    for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; deco.push(new THREE.SphereGeometry(r * (i % 4 ? .018 : .032), 8, 6).translate(Math.sin(a) * r * 1.145, Math.cos(a) * r * 1.145, r * .12)); }
    // 四方の唐草飾り
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      for (const sd of [-1, 1]) {
        const g = new THREE.TorusGeometry(r * .13, r * .028, 8, 24, Math.PI * 1.45).rotateZ(sd > 0 ? Math.PI * .1 : Math.PI * -.55);
        deco.push(g.translate(sd * r * .15, r * 1.27, r * .04).rotateZ(a));
        deco.push(new THREE.SphereGeometry(r * .035, 8, 6).translate(sd * r * .3, r * 1.22, r * .04).rotateZ(a));
      }
      deco.push(new THREE.ConeGeometry(r * .06, r * .24, 8).translate(0, r * 1.38, r * .04).rotateZ(a), new THREE.SphereGeometry(r * .055, 10, 8).translate(0, r * 1.25, r * .05).rotateZ(a));
    }
    if (pocket) deco.push(new THREE.TorusGeometry(r * .24, r * .055, 8, 32).translate(0, r * 1.66, 0), new THREE.CylinderGeometry(r * .09, r * .12, r * .18, 16).translate(0, r * 1.45, 0));
    solid(deco, this.M.gold);
    solid([new THREE.CylinderGeometry(r * 1.16, r * 1.06, r * .2, 64).rotateX(Math.PI / 2).translate(0, 0, -r * .07)], this.M.iron);
    // 浮き彫りの数字
    const bar = (w, h, px, py, rot = 0) => new THREE.BoxGeometry(w, h, .028 * r).rotateZ(rot).translate(px, py, 0);
    const H = r * .2, T_ = r * .022, num = [];
    ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((str, i) => {
      const wOf = ch => ch === 'I' ? r * .05 : r * .11, W = [...str].reduce((s, ch) => s + wOf(ch), 0);
      let cx = -W / 2; const parts = [];
      for (const ch of str) {
        const w = wOf(ch), m = cx + w / 2;
        if (ch === 'I') parts.push(bar(T_, H, m, 0));
        else if (ch === 'V') { const a = Math.atan2(w * .36, H); parts.push(bar(T_, H * 1.03, m - w * .17, 0, a), bar(T_ * .6, H * 1.03, m + w * .17, 0, -a)); }
        else { const a = Math.atan2(w * .68, H); parts.push(bar(T_, H * 1.18, m, 0, a), bar(T_ * .6, H * 1.18, m, 0, -a)); }
        cx += w;
      }
      parts.push(bar(W * 1.04, T_ * .55, 0, H / 2), bar(W * 1.04, T_ * .55, 0, -H / 2));
      const a = i / 12 * TAU;
      for (const g of parts) num.push(g.rotateZ(-a).translate(Math.sin(a) * r * .785, Math.cos(a) * r * .785, r * .075));
    });
    solid(num, this.M.iron);
    // 透かし彫りの針
    const hand = (len, w, zz, ringR) => {
      const s = new THREE.Shape();
      s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w * .55, len * .6);
      s.quadraticCurveTo(w * 4.6, len * .62, w * 2.6, len * .76); s.quadraticCurveTo(w * 1.2, len * .74, w * .8, len * .8); s.lineTo(0, len);
      s.lineTo(-w * .8, len * .8); s.quadraticCurveTo(-w * 1.2, len * .74, -w * 2.6, len * .76); s.quadraticCurveTo(-w * 4.6, len * .62, -w * .55, len * .6); s.closePath();
      const ext = { depth: r * .018, bevelEnabled: true, bevelThickness: r * .006, bevelSize: r * .005, bevelSegments: 1, curveSegments: 8 };
      const parts = [new THREE.ExtrudeGeometry(s, ext), new THREE.TorusGeometry(ringR, w * .55, 8, 24).translate(0, len * .34, r * .009), new THREE.BoxGeometry(w * .9, len * .24, r * .02).translate(0, -len * .1, r * .009), new THREE.TorusGeometry(w * 2, w * .55, 8, 20).translate(0, -len * .25, r * .009)];
      const m = solid(parts, this.M.iron); m.position.z = zz; return m;
    };
    const hh = hand(r * .56, r * .034, r * .1, r * .07), mm = hand(r * .84, r * .024, r * .135, r * .05);
    const cap = new THREE.Mesh(colorGeo(new THREE.SphereGeometry(r * .07, 18, 12).scale(1, 1, .7), 0xffffff), this.M.gold); cap.position.z = r * .17; root.add(cap);
    let t = rr(0, 100);
    hh.rotation.z = 1.9; mm.rotation.z = -.6;
    this.B.scene.add(root);
    return { root, update: (dt, sp = speed) => { t += dt * sp; mm.rotation.z = -t * .12; hh.rotation.z = -t * .01 + 2.2; } };
  }
}
