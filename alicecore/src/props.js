/* 小物と家具。pieces = [geo, 材質名, 色] の集まりを作り、置き場所の行列で配る */
import { THREE, mergeGeometries, V, TAU, R, rr, pick, mat4, colorGeo, normalizeGeo, lerp } from './core.js';
import * as T from './tex.js';

const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const tube = (pts, r, seg = 24, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, rad);
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const sph = (r, x = 0, y = 0, z = 0, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b).translate(x, y, z);
const cyl = (r0, r1, h, x = 0, y = 0, z = 0, s = 12) => new THREE.CylinderGeometry(r0, r1, h, s).translate(x, y, z);
const torus = (r, t, x = 0, y = 0, z = 0, flat = true, a = 8, b = 40) => { const g = new THREE.TorusGeometry(r, t, a, b); if (flat) g.rotateX(Math.PI / 2); return g.translate(x, y, z); };

/* ── 茶器 ── */
function teacup(body = 'porcelain') {
  return [
    [lathe([[0, 0], [.17, 0], [.19, .03], [.17, .05], [.24, .09], [.34, .18], [.39, .3], [.42, .42], [.435, .44]]), body],
    [lathe([[.435, .44], [.415, .442], [.39, .38], [.34, .24], [.24, .13], [0, .1]]), 'porcelainW'],
    [torus(.428, .014, 0, .443, 0), 'gold'], [torus(.19, .012, 0, .025, 0), 'gold'],
    [new THREE.TorusGeometry(.13, .033, 8, 20, Math.PI * 1.35).rotateZ(-Math.PI * .68).translate(.44, .25, 0), 'porcelainW'],
  ];
}
function saucer() {
  return [
    [lathe([[0, .012], [.3, .012], [.34, .03], [.6, .085], [.62, .1], [.6, .105], [.34, .055], [.3, .04], [0, .04]]), 'porcelainW'],
    [torus(.605, .012, 0, .103, 0), 'gold'], [torus(.32, .007, 0, .05, 0), 'gold'],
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
    this.M.cardFaces = [['h', '8'], ['s', '2'], ['d', '7'], ['c', '5'], ['h', 'Q'], ['s', 'A'], ['h', '3'], ['d', '4']].map(([s, r]) =>
      new THREE.MeshStandardMaterial({ map: T.cardTex(s, r), side: THREE.DoubleSide, roughness: .55, emissive: 0x2a1c22, emissiveIntensity: .5 }));
    this.cardGeo = new THREE.PlaneGeometry(.64, .92, 3, 4);
    const p = this.cardGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getX(i) ** 2 * .22);
    this.cardGeo.computeVertexNormals(); colorGeo(this.cardGeo, 0xffffff);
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
    if (plate) this._put('saucer', saucer(), mat4(x, y, z, ry, s));
    this._put(heart ? 'cupH' : 'cup', teacup(heart ? 'porcelainH' : 'porcelain'), mat4(x, y + (plate ? .04 * s : 0), z, ry, s, s, s, rx, rz));
  }
  teapot(x, y, z, s = 1, ry = rr(0, TAU), rz = 0) { this._put('pot', teapot(), mat4(x, y, z, ry, s, s, s, 0, rz)); }
  cakeStand(x, y, z, s = 1) { this._put('stand', cakeStand(), mat4(x, y, z, rr(0, TAU), s)); }
  chair(x, z, ry, style = 0, s = 1, y = 0, rz = 0) { this._put('chair' + (style % 4), chair(style), mat4(x, y, z, ry, s, s, s, 0, rz)); }
  chairGroup(style) { return this.group('chair' + (style % 4), chair(style)); }
  cupGroup(heart = false) { const g = this.group(heart ? 'cupH' : 'cup', teacup(heart ? 'porcelainH' : 'porcelain')); g.add(this.group('saucer', saucer())); return g; }
  candelabra(x, y, z, s = 1, ry = 0) {
    this._cande ||= candelabra();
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
    const base = mat4(x, y, z, ry);
    const add = (geo, mat, color, opt) => this.B.add(geo, this.M[mat], base.clone().multiply(mat4(0, 0, 0)), color, opt);
    add(box(len - .1, .07, wid - .1, 0, h - .04, 0), 'wood', 0xffffff);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const lx = sx * (len / 2 - .3), lz = sz * (wid / 2 - .25);
      add(lathe([[0, 0], [.07, 0], [.05, .1], [.09, .22], [.05, .34], [.11, h - .2], [.07, h - .08], [0, h - .08]], 12).translate(lx, 0, lz), 'wood', 0xffffff);
    }
    if (!cloth) return;
    add(box(len + .02, .03, wid + .02, 0, h + .012, 0), 'porcelainW', 0xd9ccc8);
    // 垂れ下がるレース
    const per = 2 * (len + wid), n = Math.ceil(per * 7), pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      let d = i / n * per, px, pz, nx, nz;
      if (d < len) { px = -len / 2 + d; pz = wid / 2; nx = 0; nz = 1; }
      else if ((d -= len) < wid) { px = len / 2; pz = wid / 2 - d; nx = 1; nz = 0; }
      else if ((d -= wid) < len) { px = len / 2 - d; pz = -wid / 2; nx = 0; nz = -1; }
      else { d -= len; px = -len / 2; pz = -wid / 2 + d; nx = -1; nz = 0; }
      const fold = Math.sin(i / n * per * 9) * .05 + .03;
      pos.push(px, h + .025, pz, px + nx * fold, h - .5 - Math.abs(Math.sin(i / n * per * 4.5)) * .09, pz + nz * fold);
      uv.push(i / n * per / 3, 1, i / n * per / 3, .45);
    }
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    add(g, 'lace', 0xffffff, { cast: false });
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

  /* 立体の時計。針は返り値の update で回す */
  clock(x, y, z, r, ry = 0, { speed = -1, pocket = false } = {}) {
    const root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = ry;
    const face = new THREE.Mesh(new THREE.CircleGeometry(r, 64), this.M.face); face.position.z = .06 * r; root.add(face);
    const deco = [];
    deco.push(new THREE.TorusGeometry(r * 1.03, r * .075, 12, 80).translate(0, 0, r * .07), new THREE.TorusGeometry(r * 1.16, r * .03, 8, 80), new THREE.CylinderGeometry(r * 1.14, r * 1.1, r * .12, 64).rotateX(Math.PI / 2).translate(0, 0, -r * .02));
    for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; deco.push(new THREE.SphereGeometry(r * (i % 3 ? .024 : .045), 8, 6).translate(Math.sin(a) * r * 1.11, Math.cos(a) * r * 1.11, r * .07)); }
    if (pocket) deco.push(new THREE.TorusGeometry(r * .2, r * .05, 8, 32).translate(0, r * 1.38, 0), new THREE.CylinderGeometry(r * .09, r * .12, r * .16, 16).translate(0, r * 1.2, 0));
    const ring = new THREE.Mesh(mergeGeometries(deco.map(g => colorGeo(normalizeGeo(g), 0xffffff))), this.M.gold); ring.castShadow = true; root.add(ring);
    const hand = (len, w, zz) => {
      const s = new THREE.Shape();
      s.moveTo(-w, -len * .18); s.lineTo(w, -len * .18); s.lineTo(w * .55, len * .66); s.lineTo(w * 2.4, len * .72); s.quadraticCurveTo(w * 2.2, len * .9, 0, len); s.quadraticCurveTo(-w * 2.2, len * .9, -w * 2.4, len * .72); s.lineTo(-w * .55, len * .66); s.closePath();
      const m = new THREE.Mesh(colorGeo(new THREE.ShapeGeometry(s), 0xffffff), this.M.iron); m.position.z = zz; root.add(m); return m;
    };
    const hh = hand(r * .56, r * .034, r * .09), mm = hand(r * .84, r * .022, r * .11);
    const cap = new THREE.Mesh(colorGeo(new THREE.SphereGeometry(r * .06, 16, 10), 0xffffff), this.M.gold); cap.position.z = r * .12; root.add(cap);
    let t = rr(0, 100);
    hh.rotation.z = 1.9; mm.rotation.z = -.6;
    this.B.scene.add(root);
    return { root, update: (dt, sp = speed) => { t += dt * sp; mm.rotation.z = -t * .12; hh.rotation.z = -t * .01 + 2.2; } };
  }
}
