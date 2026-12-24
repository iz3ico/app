/* ゴシックの建物：城・塔・アーチ・欄干・噴水・門 */
import { THREE, V, TAU, R, rr, pick, mat4, colorGeo, lerp } from './core.js';

const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function worldUV(geo, s = .25) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const u = ax > az && ax > ay ? p.getZ(i) : p.getX(i), v = ay > ax && ay > az ? p.getZ(i) : p.getY(i);
    uv[i * 2] = u * s; uv[i * 2 + 1] = v * s;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

export class Arch {
  constructor(bank, M, glows) { this.B = bank; this.M = M; this.G = glows; this.opt = {}; }
  add(geo, mat, m, color, uvScale) {
    let g = geo;
    if (m) { g = geo.clone().applyMatrix4(m); }
    if (uvScale) g = worldUV(g, uvScale);
    this.B.add(g, this.M[mat], null, color, this.opt);
  }
  box(x, y, z, w, h, d, mat = 'stone', color = 0xffffff, ry = 0) { this.add(box(w, h, d), mat, mat4(x, y, z, ry), color, .22); }

  /* 尖頭アーチの窓（灯りの板と石の枠） */
  window(x, y, z, w, h, ry, warm = false, frame = true) {
    const m = mat4(x, y, z, ry);
    const g = colorGeo(new THREE.PlaneGeometry(w, h), 0xffffff);
    this.B.add(g, warm ? this.M.winW : this.M.win, m.clone().multiply(mat4(0, 0, .04)), null, { ...this.opt, cast: false, receive: false });
    if (!frame) return;
    const top = h / 2, pts = [V(-w / 2, -h / 2, 0), V(-w / 2, top * .25, 0), V(-w * .36, top * .72, 0), V(0, top * 1.02, 0), V(w * .36, top * .72, 0), V(w / 2, top * .25, 0), V(w / 2, -h / 2, 0)];
    const path = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .25);
    this.add(new THREE.TubeGeometry(path, 24, Math.max(.05, w * .075), 6), 'marble', m.clone().multiply(mat4(0, 0, .08)), 0xb4a0ac);
    this.add(box(w * 1.25, w * .12, w * .2), 'marble', m.clone().multiply(mat4(0, -h / 2, .1)), 0xb4a0ac);
    if (w < .9) return;
    const hood = new THREE.CatmullRomCurve3([V(-w * .68, top * .2, 0), V(-w * .52, top * .82, 0), V(0, top * 1.2, 0), V(w * .52, top * .82, 0), V(w * .68, top * .2, 0)], false, 'catmullrom', .3);
    this.add(new THREE.TubeGeometry(hood, 18, w * .055, 5), 'marble', m.clone().multiply(mat4(0, 0, .16)), 0xc8b4c0);
    for (const sd of [-1, 1]) {
      this.add(new THREE.CylinderGeometry(w * .055, w * .065, h * .66, 7), 'marble', m.clone().multiply(mat4(sd * w * .62, -h * .14, .14)), 0xc0acb8);
      this.add(box(w * .2, w * .1, w * .2), 'marble', m.clone().multiply(mat4(sd * w * .62, top * .2, .14)), 0xd2c0c8);
    }
    this.add(new THREE.SphereGeometry(w * .08, 8, 6), 'gold', m.clone().multiply(mat4(0, top * 1.26, .16)), 0xffffff);
  }

  /* 開いた両開きの扉（板張り・鉄の帯・鋲・金の輪） */
  doors(base, w) {
    const hw = w / 2 - .08, hh = w * .9;
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(hw, 0); s.lineTo(hw, hh * 1.33); s.quadraticCurveTo(hw * .38, hh * 1.26, 0, hh); s.closePath();
    for (const sd of [-1, 1]) {
      // 外へ開いて壁に沿わせる（通り道はふさがない）
      const m = base.clone().multiply(mat4(sd * w / 2, 0, .08, sd > 0 ? -.3 : .3)).multiply(mat4(0, 0, .02, 0, 1));
      const put = (geo, mat, color) => { if (sd < 0) geo.rotateY(Math.PI).translate(0, 0, .2); this.add(geo, mat, m, color); };
      put(new THREE.ExtrudeGeometry(s, { depth: .2, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 1 }), 'wood', 0x7a4a52);
      for (let i = 1; i < 5; i++) put(box(.05, hh * .98, .06).translate(i * hw / 5, hh * .5, .23), 'iron', 0x8a7078);
      for (const by of [.1, .44, .8]) {
        put(box(hw, .16, .08).translate(hw / 2, hh * by, .25), 'iron', 0xffffff);
        for (let i = 0; i < 7; i++) put(new THREE.SphereGeometry(.055, 8, 6).translate((i + .5) * hw / 7, hh * by, .31), 'gold', 0xffffff);
      }
      put(new THREE.TorusGeometry(.2, .04, 8, 20).translate(hw * .84, hh * .58, .33), 'gold', 0xffffff);
    }
  }

  spire(x, y, z, r, h, color = 0x8a6d92) {
    this.add(lathe([[r * 1.14, 0], [r * 1.02, h * .04], [r * .66, h * .24], [r * .36, h * .52], [r * .13, h * .8], [0, h]], 8), 'roof', mat4(x, y, z), color);
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; const rib = new THREE.CatmullRomCurve3([[1.14, 0], [.66, .24], [.36, .52], [.13, .8], [0, 1]].map(([k, t]) => V(Math.sin(a) * r * k, h * t, Math.cos(a) * r * k))); this.add(new THREE.TubeGeometry(rib, 10, Math.max(.03, r * .03), 4), 'gold', mat4(x, y, z), 0x9a8a80); }
    this.add(new THREE.TorusGeometry(r * 1.12, Math.max(.05, r * .07), 6, 8).rotateX(Math.PI / 2).rotateY(TAU / 16), 'marble', mat4(x, y, z), 0xb4a0ac);
    this.add(lathe([[0, 0], [.12, .1], [.03, .3], [.03, .8], [.14, .95], [0, 1.2]], 8), 'gold', mat4(x, y + h - .1, z, 0, Math.max(.4, r * .5)), 0xffffff);
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 + TAU / 8;
      this.add(new THREE.ConeGeometry(r * .16, h * .22, 6), 'paint', mat4(x + Math.cos(a) * r * 1.02, y + h * .1, z + Math.sin(a) * r * 1.02), color);
    }
  }
  /* 尖塔つきの塔 */
  tower(x, z, r, h, { y = 0, spireH = r * 4, windows = true, warm = .35, color = 0xc9b6c2, face = null } = {}) {
    this.add(lathe([[r * 1.18, 0], [r * 1.18, .8], [r, 1.2], [r * .96, h], [r * 1.12, h + .3], [r * 1.12, h + .9], [r * .9, h + .9]], 8), 'stone', mat4(x, y, z), color, .22);
    for (let k = 1; k * 6 < h; k++) this.add(lathe([[r * .97, 0], [r * 1.09, .12], [r * 1.09, .34], [r * .96, .46]], 8), 'marble', mat4(x, y + k * 6, z), 0xa992a4);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + TAU / 16, rx = Math.sin(a) * r * 1.06, rz = Math.cos(a) * r * 1.06;
      this.add(new THREE.ConeGeometry(r * .12, r * .9, 6), 'paint', mat4(x + rx, y + h + 1.3, z + rz), 0x7c6284);
    }
    if (windows) {
      for (let wy = 4.5; wy < h - 2; wy += 6) for (let i = 0; i < 8; i++) {
        if (R() > .5 && wy < h - 8) continue;
        const a = i * TAU / 8, d = r * .925 + .02;
        this.window(x + Math.sin(a) * d, y + wy, z + Math.cos(a) * d, r * .38, r * .9, a, R() < warm, r > 2.2);
      }
    }
    this.spire(x, y + h + .9, z, r * .92, spireH);
  }

  /* 切妻と控え壁をもつ壁。x軸方向に幅w、正面は +z */
  facade(x, z, w, h, { ry = 0, y = 0, bays = 6, door = 0, color = 0xc4b0be } = {}) {
    const base = mat4(x, y, z, ry), at = (px, py, pz = 0, r = 0) => base.clone().multiply(mat4(px, py, pz, r));
    const bw = w / bays;
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
    if (door) { const p = new THREE.Path(); p.moveTo(-door / 2, 0); p.lineTo(-door / 2, door * .9); p.quadraticCurveTo(-door / 2, door * 1.3, 0, door * 1.55); p.quadraticCurveTo(door / 2, door * 1.3, door / 2, door * .9); p.lineTo(door / 2, 0); s.holes.push(p); }
    this.add(new THREE.ExtrudeGeometry(s, { depth: 1.4, bevelEnabled: false }).translate(0, 0, -1.4), 'stone', base, color, .22);
    for (let i = 0; i <= bays; i++) {
      const px = -w / 2 + i * bw;
      if (door && Math.abs(px) < door / 2 + .4) continue;
      this.add(box(.9, h, 1.2), 'stone', at(px, h / 2, .3), 0xb8a2b2, .22);
      this.add(box(1.15, .5, 1.5), 'marble', at(px, h * .62, .3), 0xae98aa);
      this.add(new THREE.ConeGeometry(.5, 3.2, 4), 'paint', at(px, h + 1.6, .2, TAU / 8), 0x806688);
      this.add(new THREE.SphereGeometry(.16, 8, 6), 'gold', at(px, h + 3.3, .2), 0xffffff);
    }
    for (let i = 0; i < bays; i++) {
      const px = -w / 2 + (i + .5) * bw;
      for (let wy = 4; wy + 2 < h; wy += 6.5) {
        if (door && Math.abs(px) < door / 2 + bw * .4 && wy < door * 1.7) continue;
        const p = V(px, wy, 0).applyMatrix4(base);
        this.window(p.x, p.y, p.z + 0, Math.min(2.1, bw * .42), 4, ry, R() < .3);
      }
      // 上の飾り切妻
      const g = new THREE.Shape(); g.moveTo(-bw * .42, 0); g.lineTo(bw * .42, 0); g.lineTo(0, bw * .7); g.closePath();
      this.add(new THREE.ExtrudeGeometry(g, { depth: .5, bevelEnabled: false }), 'stone', at(px, h, -.4), color, .22);
      this.add(new THREE.TorusGeometry(bw * .11, .09, 6, 24), 'gold', at(px, h + bw * .24, .14), 0xffffff);
    }
    this.add(box(w + .6, .6, 1.9), 'marble', at(0, h - .3, -.5), 0xae98aa);
    this.add(box(w + .9, .2, 2.15), 'marble', at(0, h + .08, -.5), 0xc4b0bc);
    for (let px = -w / 2 + .3; px < w / 2; px += .62) this.add(box(.26, .34, .3), 'stone', at(px, h - .74, .2), 0x9a8a9c, .22);
    for (let wy = 7.6; wy < h - 3; wy += 6.5) for (const [dy, th, dz] of [[0, .22, .24], [.2, .12, .34]]) {
      if (door && wy < door * 1.6) { const L = w / 2 - door / 2 - .5; for (const sd of [-1, 1]) this.add(box(L, th, dz), 'marble', at(sd * (door / 2 + .5 + L / 2), wy - 1.4 + dy, .06), 0xb8a4b2); }
      else this.add(box(w, th, dz), 'marble', at(0, wy - 1.4 + dy, .06), 0xb8a4b2);
    }
    if (door) this.doors(base, door);
    this.add(box(w + .4, 1.1, 1.8), 'stone', at(0, .55, -.6), 0x9c8698, .22);
  }

  /* 石のアーチ門（幅w・高さ h）。columns の上に半円 */
  arch(x, z, w, h, ry, { color = 0xd2c0c4, depth = .7, y = 0 } = {}) {
    const base = mat4(x, y, z, ry), at = (px, py, pz = 0) => base.clone().multiply(mat4(px, py, pz));
    const spring = h - w / 2;
    for (const s of [-1, 1]) {
      const px = s * (w / 2 + .3);
      { const q = V(px, 0, 0).applyMatrix4(base); this.B.shadow(this.M.shadow, q.x, q.y, q.z, 2.1); }
      this.add(box(.9, .5, depth + .3), 'marble', at(px, .25), color);
      this.add(lathe([[.34, 0], [.3, .15], [.24, .3], [.22, spring - .9], [.27, spring - .75]], 16), 'marble', at(px, .4), color);
      for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + TAU / 8; this.add(new THREE.CylinderGeometry(.075, .075, spring - 1, 8), 'marble', at(px + Math.cos(a) * .27, spring / 2 + .05, Math.sin(a) * .27), color); }
      this.add(box(.86, .34, depth + .2), 'marble', at(px, spring - .17), color);
    }
    for (const [off, r, zz] of [[.3, .24, 0], [.02, .09, depth * .36], [.6, .11, depth * .3]]) {
      this.add(new THREE.TorusGeometry(w / 2 + off, r, 10, 48, Math.PI), 'marble', at(0, spring, zz), color);
    }
    this.add(box(.4, .7, depth + .2), 'marble', at(0, h + .3), color);
    this.add(new THREE.SphereGeometry(.16, 12, 8), 'gold', at(0, h + .8), 0xffffff);
    return { spring };
  }

  balustrade(pts, { y = 0, color = 0xd8c6c8 } = {}) {
    const baluster = lathe([[.12, 0], [.12, .08], [.06, .14], [.13, .34], [.05, .62], [.09, .72], [.09, .8]], 10);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx);
      const n = Math.max(1, Math.round(len / .42));
      for (let k = 1; k < n; k++) this.B.put('balu', baluster, this.M.marble, mat4(x0 + dx * k / n, y + .18, z0 + dz * k / n), color, { cast: true });
      this.box((x0 + x1) / 2, y + .09, (z0 + z1) / 2, len, .18, .34, 'marble', color, ry);
      this.box((x0 + x1) / 2, y + 1.06, (z0 + z1) / 2, len + .1, .16, .34, 'marble', color, ry);
    }
    for (const [x, z] of pts) {
      this.box(x, y + .6, z, .46, 1.2, .46, 'marble', color);
      this.add(lathe([[0, 0], [.09, .02], [.05, .1], [.13, .2], [.04, .32], [0, .42]], 12), 'marble', mat4(x, y + 1.2, z), color);
    }
  }

  /* 三段の噴水。返り値は水の膜（揺らす） */
  fountain(x, z, s = 1) {
    const m = mat4(x, 0, z, 0, s);
    this.add(lathe([[5.6, 0], [5.6, .25], [5.2, .35], [5.0, .8], [5.45, 1.0], [5.45, 1.16], [4.85, 1.16], [4.7, .6], [0, .6]], 48), 'marble', m, 0xd8c6cc);
    this.add(lathe([[1.5, .6], [1.1, 1.1], [.55, 1.5], [.45, 2.5], [.8, 2.8], [1.0, 3.0], [3.0, 3.35], [3.2, 3.6], [2.95, 3.62], [2.6, 3.45], [0, 3.4]], 48), 'marble', m, 0xd8c6cc);
    this.add(lathe([[.5, 3.4], [.34, 3.9], [.3, 4.7], [.6, 4.95], [1.7, 5.25], [1.85, 5.45], [1.65, 5.46], [1.4, 5.32], [0, 5.3]], 40), 'marble', m, 0xd8c6cc);
    this.add(lathe([[.3, 5.3], [.18, 5.8], [.16, 6.3], [.34, 6.5], [.8, 6.75], [.88, 6.9], [.72, 6.9], [0, 6.8]], 32), 'marble', m, 0xd8c6cc);
    // てっぺんの像：ティーポットを抱いた兎
    this.add(new THREE.SphereGeometry(.34, 18, 14).scale(1, 1.25, .9), 'marble', mat4(x, 7.25 * s, z, 0, s), 0xeaded8);
    this.add(new THREE.SphereGeometry(.24, 18, 14), 'marble', mat4(x, 7.82 * s, z, 0, s), 0xeaded8);
    for (const sx of [-1, 1]) this.add(new THREE.SphereGeometry(.09, 10, 10).scale(.8, 3.8, .6), 'marble', mat4(x + sx * .13 * s, 8.32 * s, z, 0, s, s, s, 0, -sx * .18), 0xeaded8);
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; this.add(new THREE.SphereGeometry(.13, 8, 6), 'gold', mat4(x + Math.cos(a) * 5.45 * s, 1.1 * s, z + Math.sin(a) * 5.45 * s, 0, s), 0xffffff); }
    const sheets = [];
    const sheet = (r0, r1, y0, y1) => {
      const g = new THREE.CylinderGeometry(r0, r1, y0 - y1, 48, 8, true);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const t = (y0 - y1) / 2 - p.getY(i); const k = 1 + Math.sin(Math.min(1, t / (y0 - y1)) * 1.57) * .1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      const mesh = new THREE.Mesh(g, this.waterfall); mesh.position.set(x, (y0 + y1) / 2 * s, z); mesh.scale.setScalar(s); mesh.layers.set(1); this.B.scene.add(mesh); sheets.push(mesh);
    };
    sheet(3.1, 3.45, 3.56, .9); sheet(1.8, 2.0, 5.4, 3.5); sheet(.85, .95, 6.86, 5.4);
    for (const [r, y] of [[5.0, .98], [2.9, 3.52], [1.6, 5.38]]) {
      const w = new THREE.Mesh(colorGeo(new THREE.CircleGeometry(r * s, 48).rotateX(-Math.PI / 2), 0xffffff), this.M.water); w.position.set(x, y * s, z); w.layers.set(1); this.B.scene.add(w);
    }
    this.G.add(x, 1.4, z + 5.6 * s, 2.4, 0xffaacc);
    return sheets;
  }

  /* 鉄の装飾柵・門扉 */
  iron(x0, z0, x1, z1, h = 2.4, { y = 0 } = {}) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), n = Math.max(2, Math.round(len / .24));
    const bar = new THREE.CylinderGeometry(.022, .022, 1, 5), tip = new THREE.ConeGeometry(.06, .2, 4);
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + dx * t, z = z0 + dz * t, hh = h + Math.sin(t * Math.PI) * .5;
      this.B.put('ibar', bar, this.M.iron, mat4(x, y + hh / 2, z, 0, 1, hh, 1), 0xffffff);
      this.B.put('itip', tip, this.M.gold, mat4(x, y + hh + .1, z), 0xffffff);
      if (i % 3 === 1) this.B.put('iring', new THREE.TorusGeometry(.19, .016, 5, 20), this.M.iron, mat4(x, y + hh - .35, z, ry), 0xffffff);
    }
    for (const hh of [.2, h - .62, h - .1]) this.box((x0 + x1) / 2, y + hh, (z0 + z1) / 2, len, .06, .06, 'iron', 0xffffff, ry);
  }
  pillarUrn(x, z, h = 2.6, flora = null, colors) {
    this.box(x, .2, z, 1.2, .4, 1.2, 'marble', 0xcdb9bf);
    this.box(x, h / 2 + .2, z, .85, h, .85, 'stone', 0xe0ccd0);
    this.box(x, h + .3, z, 1.15, .22, 1.15, 'marble', 0xcdb9bf);
    this.add(lathe([[0, 0], [.3, 0], [.14, .16], [.2, .24], [.5, .5], [.56, .74], [.46, .76], [0, .7]], 20), 'marble', mat4(x, h + .4, z), 0xd8c6cc);
    if (flora) flora.bush(x, z, .62, .9, { y: h + .95, roses: 16, leaves: 16, colors, size: .2 });
  }
}
