/* 世界の配置 */
import { THREE, mergeGeometries, V, TAU, R, rr, pick, mat4, colorGeo, normalizeGeo, lerp, clamp } from './core.js';
import { RED, WHITE, PINK } from './flora.js';
import { worldUV } from './arch.js';
import * as T from './tex.js';
import * as W from './walk.js';

const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function buildWorld(ctx) {
  const { scene, B, M, F, A, P, G, C, refl } = ctx;
  W.defineWalk();
  const out = { floors: [], clocks: [], statues: [], npcs: {}, spots: [], extraChairs: [], floatCards: [], fountain: [], rings: [] };
  const spot = (id, x, z, label, r = 2.4, y = null) => out.spots.push({ id, x, z, y: y ?? W.groundY(x, z), r, label });

  /* ───────── 地面 ───────── */
  const flat = (geo, mat, y, { uv = .25, floor = false, receive = true } = {}) => {
    geo.rotateX(-Math.PI / 2);
    let g = worldUV(geo, uv); colorGeo(g, 0xffffff);
    const m = new THREE.Mesh(g, mat); m.position.y = y; m.receiveShadow = receive; scene.add(m);
    if (floor) out.floors.push(m);
    return m;
  };
  const plane = (x0, x1, z0, z1, mat, y, opt) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).translate((x0 + x1) / 2, -(z0 + z1) / 2, 0); return flat(g, mat, y, opt); };
  const disc = (x, z, r, mat, y, opt) => flat(new THREE.CircleGeometry(r, 48).translate(x, -z, 0), mat, y, opt);
  refl.apply(M.marbleFloor, 1);
  plane(-200, 200, -200, 200, M.ground, -.03, { uv: .16 });
  disc(0, 4, 13, M.marbleFloor, .004, { floor: true });
  plane(-7, 7, -24, 47, M.marbleFloor, .006, { floor: true });
  plane(-9.5, 9.5, -59, -24, M.marbleFloor, .005, { floor: true });
  plane(-16, 16, -90, -58, M.marbleFloor, .007, { floor: true });
  plane(-12, 12, -112, -90, M.marbleFloor, .006, { floor: true });
  plane(34, 74, 4.4, 15.6, M.marbleFloor, .006, { floor: true });
  plane(73.5, 90, .5, 19.5, M.marbleFloor, .008, { floor: true });
  plane(52, 64, 15.5, 28.5, M.marbleFloor, .009, { floor: true });
  const road = (ax, az, bx, bz, w, y = .012) => {
    const len = Math.hypot(bx - ax, bz - az), g = new THREE.PlaneGeometry(w, len, 1, 1);
    g.rotateZ(Math.atan2(bx - ax, bz - az)); g.translate((ax + bx) / 2, -(az + bz) / 2, 0);
    flat(g, M.cobble, y, { uv: .22 });
    disc(ax, az, w / 2, M.cobble, y - .001, { uv: .22 }); disc(bx, bz, w / 2, M.cobble, y - .002, { uv: .22 });
  };
  road(-12, 10, -54, 10, 3.4); road(-55, 16, -62, 54, 3.2, .016); road(-62, 54, -66, 72, 2.8, .02); road(-62, 68, -42, 77, 3, .024);
  road(-42, 77, 42, 77, 3, .028); road(42, 77, 66, 72, 3, .024); road(66, 72, 80, 56, 3, .02); road(80, 56, 82, 19, 3, .016); road(12, 10, 33.5, 10, 3.4);
  disc(-63, 73, 27, M.groundTeal, -.012, { uv: .2 });
  disc(64, 73, 29, M.groundPink, -.011, { uv: .2 });
  // 赤い絨毯
  const carpet = (x0, x1, z0, z1, y = .016) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (z1 - z0) / 6); g.rotateX(-Math.PI / 2); colorGeo(g, 0xffffff); const m = new THREE.Mesh(g, M.carpet); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); };
  carpet(-1.7, 1.7, -59, -25); carpet(-2, 2, -105, -90.5);

  /* ───────── ローズガーデン ───────── */
  A.opt = {};
  // 噴水と欄干
  out.fountain = A.fountain(0, 4, 1); W.solidC(0, 4, 5.6);
  for (let k = 0; k < 4; k++) {
    const a0 = k * Math.PI / 2 + .42, a1 = (k + 1) * Math.PI / 2 - .42, pts = [];
    for (let i = 0; i <= 5; i++) { const a = lerp(a0, a1, i / 5); pts.push([Math.sin(a) * 9.6, 4 + Math.cos(a) * 9.6]); }
    A.balustrade(pts);
    for (let i = 0; i < 5; i++) { const x = (pts[i][0] + pts[i + 1][0]) / 2, z = (pts[i][1] + pts[i + 1][1]) / 2; W.solidC(x, z, .55); W.solidC(pts[i][0], pts[i][1], .4); }
    const am = (a0 + a1) / 2;
    F.bush(Math.sin(am) * 10.7, 4 + Math.cos(am) * 10.7, 1.15, 1.25, { roses: 30, leaves: 34, colors: k % 2 ? RED : [...RED, ...WHITE] });
  }
  // 出発地点：お茶のしたくと薔薇のアーチ
  P.table(-4.8, 32.6, 3.2, 1.5, .5);
  P.teapot(-4.9, .95, 32.6, .42, 2.2); P.teacup(-3.95, .95, 32.2, .34, 1); P.teacup(-4.3, .95, 33.25, .3, 2.4); P.teacup(-5.7, .95, 32.9, .32, .4);
  P.candelabra(-5.7, .95, 32.1, .95, .5); P.cakeStand(-5.35, .95, 33.3, .36);
  P.chair(-3.2, 30.7, -.5, 2); W.solidB(-6.2, -3.4, 31.6, 33.6); W.solidC(-3.2, 30.7, .4);
  B.add(lathe([[0, 0], [.34, 0], [.3, .08], [.1, .16], [.09, .8], [.2, .9], [.52, .93], [.52, .98], [0, .98]]), M.marble, mat4(-1.95, 0, 37.55), 0xd8c6cc);
  P.teacup(-1.95, .98, 37.55, .82, -.12, { heart: true }); W.solidC(-1.95, 37.55, .6);
  P.chair(-3.25, 36.6, .9, 0, 1.12); W.solidC(-3.25, 36.6, .45);
  P.card(-1.5, .02, 36.4, .4, -Math.PI / 2, 0, .7); P.card(-1.2, .03, 35.6, 2, -Math.PI / 2, 0, .55);
  const arch1 = (x, z, ry, w, h) => {
    A.arch(x, z, w, h, ry);
    const c = Math.cos(ry), s = Math.sin(ry), at = (lx, y, lz = 0) => V(x + lx * c + lz * s, y, z - lx * s + lz * c);
    const ring = []; for (let i = 0; i <= 10; i++) { const a = Math.PI - i / 10 * Math.PI; ring.push(at(Math.cos(a) * (w / 2 + .42), h - w / 2 + Math.sin(a) * (w / 2 + .42), .12)); }
    F.vine(ring, { radius: .38, roses: 7, leaves: 16, size: .24 });
    for (const sd of [-1, 1]) {
      F.vine([at(sd * (w / 2 + .75), .2, .1), at(sd * (w / 2 + .9), h * .35, -.1), at(sd * (w / 2 + .55), h * .6, .25), at(sd * (w / 2 + .5), h - w / 2, .15)], { radius: .34, roses: 6, leaves: 15, size: .22 });
      const p = at(sd * (w / 2 + .3), h - w / 2 - .9, .72); P.lantern(p.x, p.y, p.z, .85);
      const q = at(sd * (w / 2 + .35), 0); W.solidC(q.x, q.z, .55);
    }
  };
  arch1(-6.9, 27.2, .62, 3.8, 5.6);
  F.bush(-4.9, 37.6, 1.3, 2.5, { roses: 60, leaves: 50, size: .24 }); W.solidC(-4.9, 37.6, 1.1);
  F.bush(-6.4, 34.8, 1.4, 3.4, { roses: 55, leaves: 55, size: .24 }); W.solidC(-6.4, 34.8, 1.2);
  F.bush(-9.2, 25, 1.5, 3, { roses: 40, leaves: 40 }); W.solidC(-9.2, 25, 1.3);
  F.bush(-8.8, 30, 1.2, 1.9, { roses: 26, leaves: 26, colors: [...RED, ...PINK] }); W.solidC(-8.8, 30, 1);
  // 手前を額縁にする大きな薔薇
  F.bush(-3.9, 39.4, 1.1, 1.75, { roses: 46, leaves: 46, size: .26 }); W.solidC(-3.9, 39.4, .9);
  F.bush(3.7, 37.3, 1.0, 1.25, { roses: 40, leaves: 34, size: .24 }); W.solidC(3.7, 37.3, .75);
  F.bush(4.5, 39.6, 1.2, 2.3, { roses: 44, leaves: 44, size: .28 }); W.solidC(4.5, 39.6, 1);
  F.vine([V(-7.8, .2, 33), V(-7.4, 3.6, 31), V(-7.2, 6.4, 28.6), V(-8.4, 7.4, 26)], { radius: .8, roses: 7, leaves: 15, size: .27 });
  F.vine([V(7.6, .2, 33.5), V(7.2, 3.4, 31.5), V(6.6, 5.6, 30), V(7.6, 7.8, 28)], { radius: .75, roses: 5.5, leaves: 14, size: .27 });
  // 右手：白兎の像と道しるべ
  A.box(4.7, .15, 34, 1.3, .3, 1.3, 'marble', 0xcdb9bf); A.box(4.7, .82, 34, .92, 1.05, .92, 'marble', 0xe0ccd0); A.box(4.7, 1.42, 34, 1.2, .16, 1.2, 'marble', 0xcdb9bf);
  W.solidC(4.7, 34, .8);
  {
    const s = C.rabbit(); C.list.pop();
    const marble = new THREE.MeshStandardMaterial({ roughness: .28, color: 0xd9ccd0 });
    s.root.traverse(o => { if (o.isMesh && (o.material === C.skin || o.material === C.eye || o.material === M.matte)) o.material = marble; });
    s.root.position.set(4.7, 1.5, 34); s.root.scale.setScalar(1.12); s.root.rotation.y = -.75;
    spot('statue', 4.7, 34, '白兎の像をながめる', 2.4);
  }
  F.bush(6.6, 35.2, 1.25, 1.9, { roses: 48, leaves: 40, size: .24 }); W.solidC(6.6, 35.2, 1.05);
  F.bush(5.9, 32, .9, 1.2, { roses: 24, leaves: 22 }); W.solidC(5.9, 32, .7);
  P.signpost(4.75, 29.4, -.42, [['This Way', -1], ['That Way', -1], ['Somewhere', 1]]); W.solidC(4.75, 29.4, .2);
  spot('sign', 4.75, 29.4, '道しるべを読む', 2.2);
  F.bush(6.4, 28.6, 1.2, 2.4, { roses: 40, leaves: 36 }); W.solidC(6.4, 28.6, 1);
  F.bush(8.6, 24.5, 1.4, 1.6, { roses: 30, leaves: 30, colors: WHITE }); W.solidC(8.6, 24.5, 1.2);
  // 時計塔
  A.tower(14.6, 14.4, 2.3, 16, { spireH: 10, warm: .6 }); W.solidC(14.6, 14.4, 2.8);
  { const ry = -.53, d = 2.9, c = P.clock(14.6 + Math.sin(ry) * d, 10.4, 14.4 + Math.cos(ry) * d, 3.3, ry); out.clocks.push(c);
    const ring = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU; ring.push(V(c.root.position.x + Math.cos(a) * 3.95 * Math.cos(ry), 10.4 + Math.sin(a) * 3.95, c.root.position.z - Math.cos(a) * 3.95 * Math.sin(ry))); }
    F.vine(ring.slice(5, 15), { radius: .5, roses: 5, leaves: 11, size: .3 });
    F.vine([V(c.root.position.x - 3.2, .3, c.root.position.z - .8), V(c.root.position.x - 3.7, 4, c.root.position.z - .4), V(c.root.position.x - 3.5, 8.4, c.root.position.z - .2)], { radius: .5, roses: 5, leaves: 12, size: .26 });
    P.lantern(12.2, 3.1, 17.4, 1.1);
    const c2 = P.clock(14.6 - Math.sin(ry) * d, 10.4, 14.4 - Math.cos(ry) * d, 2.4, ry + Math.PI, { speed: -.6 }); out.clocks.push(c2);
  }
  // 塔の小さな扉
  { const ry = -.53, x = 14.6 + Math.sin(ry) * 2.33, z = 14.4 + Math.cos(ry) * 2.33;
    B.add(box(1.0, 1.7, .14), M.wood, mat4(x, .85, z, ry), 0x8a5a60); B.add(new THREE.SphereGeometry(.06, 8, 8), M.gold, mat4(x + Math.cos(ry) * .3 + Math.sin(ry) * .1, .85, z - Math.sin(ry) * .3 + Math.cos(ry) * .1));
    B.add(new THREE.TorusGeometry(.56, .07, 8, 24, Math.PI), M.marble, mat4(x, 1.68, z, ry), 0xb8a2b0);
    spot('towerdoor', x + Math.sin(ry) * .9, z + Math.cos(ry) * .9, '時計塔の根元を調べる', 2.2); }
  // 北：薔薇のアーチの並木と兵隊の像
  for (const z of [-8.5, -13.5, -18.5]) {
    const pts = []; for (let i = 0; i <= 12; i++) { const a = Math.PI - i / 12 * Math.PI; pts.push(V(Math.cos(a) * 3.4, Math.sin(a) * 3.4 + 1.5, z)); }
    B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-3.4, 0, z), ...pts, V(3.4, 0, z)]), 60, .06, 6), M.iron);
    F.vine(pts.slice(1, 12), { radius: .34, roses: 5, leaves: 13, size: .2, stem: false, colors: z === -13.5 ? [...WHITE, ...RED] : RED });
    for (const s of [-1, 1]) { F.vine([V(s * 3.4, .1, z), V(s * 3.55, 1.4, z + .1), V(s * 3.4, 2.4, z)], { radius: .3, roses: 5, leaves: 14, stem: false }); W.solidC(s * 3.4, z, .35); }
  }
  const soldier = (suit, x, z, ry, pedestal = true) => {
    if (pedestal) { A.box(x, .28, z, 1.1, .56, 1.1, 'marble', 0xcdb9bf); }
    const s = C.soldier(suit, true); s.root.position.set(x, pedestal ? .56 : 0, z); s.root.rotation.y = ry; scene.add(s.root);
    W.solidC(x, z, .65); out.statues.push({ obj: s.root, x, z, base: ry });
  };
  soldier('h', -5.4, -9, .5); soldier('s', 5.4, -9, -.5); soldier('d', -5.4, -18, .5); soldier('c', 5.4, -18, -.5);
  A.pillarUrn(-4.6, -23.3, 3, F, RED); A.pillarUrn(4.6, -23.3, 3, F, RED); W.solidC(-4.6, -23.3, .75); W.solidC(4.6, -23.3, .75);
  A.iron(-4, -23.3, -2.4, -26.4, 3.2); A.iron(4, -23.3, 2.4, -26.4, 3.2);
  A.iron(-24, -23.6, -5.2, -23.6); A.iron(5.2, -23.6, 24, -23.6);
  W.solidB(-24, -5, -24.2, -23.0); W.solidB(5, 24, -24.2, -23.0);
  // 花壇
  for (const [x, z, r, col] of [[-16, -6, 2, RED], [-18, 4, 1.6, WHITE], [16, -10, 2.1, WHITE], [19, -1, 1.5, RED], [-17, 20, 1.8, RED], [-12, -15, 1.6, PINK], [12, -17, 1.5, RED], [18, 28, 1.9, RED], [14, 37, 1.6, WHITE], [-11, 42, 1.3, RED], [20, 41, 1.5, PINK], [-19, -16, 1.7, WHITE], [10.5, 30, 1.0, RED]]) {
    F.bush(x, z, r, r * .9, { roses: r * 24 | 0, leaves: r * 20 | 0, colors: col }); W.solidC(x, z, r * .85);
  }
  for (const [x, z] of [[-13, 15], [13, -4], [-13.5, -2], [17, 21]]) {
    B.add(lathe([[0, 0], [.4, 0], [.2, .2], [.16, 1.1], [.45, 1.35], [.5, 1.5], [0, 1.45]]), M.marble, mat4(x, 0, z), 0xd8c6cc);
    F.bush(x, z, .6, .8, { y: 1.4, roses: 22, leaves: 18, colors: R() < .5 ? RED : WHITE }); W.solidC(x, z, .55);
  }
  // 巨大な傾いた懐中時計
  { const c = P.clock(-17.5, 2.6, 13, 2.4, 1.15, { pocket: true, speed: -1.4 }); c.root.rotation.z = .22; out.clocks.push(c); W.solidC(-17.5, 13, 1.6); F.bush(-17.3, 13.4, 1.1, .9, { roses: 20, leaves: 24 }); }
  // 南の小さな扉（帰り道）
  { const z = 45.6;
    A.box(0, 1.6, z + .75, 4.2, 3.2, .8, 'stoneD', 0xe6d4dc);
    A.arch(0, z + .26, 1.3, 1.9, 0, { depth: .3 });
    B.add(box(1.0, 1.25, .1), M.wood, mat4(0, .63, z + .3), 0x8c2438);
    B.add(new THREE.CircleGeometry(.5, 24, 0, Math.PI), M.wood, mat4(0, 1.25, z + .25, Math.PI), 0x8c2438);
    B.add(new THREE.SphereGeometry(.055, 10, 8), M.gold, mat4(.28, .7, z + .2));
    B.add(new THREE.PlaneGeometry(.06, .12), M.glowW, mat4(.28, .52, z + .24, Math.PI));
    G.add(.28, .52, z + .18, .7, 0xffd9a0); P.lantern(-1.6, 2.1, z + .1, .7); P.lantern(1.6, 2.1, z + .1, .7);
    F.vine([V(-2.1, .2, z + .2), V(-2.2, 2.6, z + .25), V(0, 3.45, z + .3), V(2.2, 2.6, z + .25), V(2.1, .2, z + .2)], { radius: .4, roses: 7, leaves: 15 });
    spot('door', 0, z - .4, '小さな扉を調べる', 2); }
  // 隠し庭：塗りかけの白薔薇
  F.hedge(-14.4, 29.6, -14.4, 38.6, 2.8, 1.3); F.hedge(-14.4, 42, -14.4, 46, 2.8, 1.3); F.hedge(-24, 29.7, -14.4, 29.7, 2.8, 1.3);
  W.solidB(-15, -13.8, 29, 38.8); W.solidB(-15, -13.8, 41.8, 46); W.solidB(-24, -13.8, 29.1, 30.4);
  F.vine([V(-14.4, 2.3, 38.4), V(-14.4, 3.1, 40.3), V(-14.4, 2.3, 42.2)], { radius: .35, roses: 9, leaves: 16, colors: WHITE });
  for (const [x, z] of [[-21.5, 33.5], [-18.5, 43], [-22.5, 41]]) { F.bush(x, z, 1.1, 1.7, { roses: 34, leaves: 26, colors: WHITE }); F.rose(x + .7, 1.5, z + .3, .2, RED[0]); W.solidC(x, z, .9); }
  B.add(lathe([[0, 0], [.22, 0], [.26, .36], [.23, .36], [.2, .05], [0, .05]]), M.silver, mat4(-18.8, 0, 36.4));
  B.add(new THREE.CircleGeometry(.22, 20).rotateX(-Math.PI / 2), M.gloss, mat4(-18.8, .3, 36.4), 0x9a0c2c);
  B.add(new THREE.CylinderGeometry(.02, .02, .7, 6), M.wood, mat4(-18.55, .42, 36.4, 0, 1, 1, 1, 0, -.7));
  for (let i = 0; i < 9; i++) B.add(new THREE.CircleGeometry(rr(.05, .16), 10).rotateX(-Math.PI / 2), M.gloss, mat4(-18.8 + rr(-1, .9), .02 + i * .001, 36.4 + rr(-.9, .9)), 0x8c0a26);
  spot('paint', -18.8, 36.4, '赤いペンキの缶を調べる', 2);
  P.chair(-20.4, 37.8, 1.9, 0); W.solidC(-20.4, 37.8, .4);

  /* ───────── 城への道 ───────── */
  for (const z of [-30, -40, -50]) { soldier(z === -40 ? 'd' : 'h', -5.2, z, 1.35); soldier(z === -40 ? 'c' : 's', 5.2, z, -1.35); }
  for (const z of [-35, -45, -54]) for (const s of [-1, 1]) {
    B.add(lathe([[0, 0], [.3, 0], [.1, .2], [.07, 2.6], [.16, 2.8], [0, 2.8]], 10), M.iron, mat4(s * 3.6, 0, z)); P.lantern(s * 3.6, 2.9, z, 1.1); W.solidC(s * 3.6, z, .25);
    F.bush(s * 6.9, z + 1, 1.2, 1.3, { roses: 30, leaves: 28, colors: s > 0 ? RED : [...RED, ...WHITE] }); W.solidC(s * 6.9, z + 1, 1);
  }
  F.tree = null;

  /* ───────── 城 ───────── */
  A.opt = { landmark: true };
  // 正面（中央の扉）
  A.facade(0, -58, 34, 18, { door: 5.6, bays: 7 });
  W.solidB(-17, -2.8, -59.6, -57.8); W.solidB(2.8, 17, -59.6, -57.8);
  A.window(0, 13.4, -57.9, 4.2, 6, 0, true);
  A.arch(0, -57.3, 5.6, 8.8, 0);
  for (const s of [-1, 1]) {
    A.tower(s * 19.6, -59, 3, 25, { spireH: 13 });
    A.tower(s * 11.5, -57.6, 1.5, 21, { spireH: 8, windows: true });
    A.tower(s * 27, -72, 3.8, 29, { spireH: 17 });
    A.tower(s * 20.5, -88.5, 3, 34, { spireH: 17, warm: .7 });
    A.tower(s * 20, -114, 4.4, 36, { spireH: 17 });
    A.tower(s * 10.5, -123, 3, 37, { spireH: 18, warm: .8 });
    A.tower(s * 40, -84, 2.6, 24, { spireH: 14 });
    F.vine([V(s * 4.2, .2, -57.6), V(s * 4.9, 5, -57.3), V(s * 3.6, 9, -57.4), V(0, 10.6, -57.4)], { radius: .55, roses: 3.4, leaves: 10, size: .3 });
    F.vine([V(s * 15, .2, -57.6), V(s * 14, 8, -57.4), V(s * 16.5, 14, -57.6)], { radius: .8, roses: 2.6, leaves: 8, size: .34 });
    P.lantern(s * 3.9, 4.4, -56.8, 1.6);
  }
  A.tower(0, -124, 6.5, 42, { spireH: 24, warm: .85 });
  for (const s of [-1, 1]) { A.tower(s * 6.2, -119, 1.8, 40, { spireH: 14, warm: .9 }); A.tower(s * 15, -119, 1.5, 34, { spireH: 11, warm: .9 }); }
  A.facade(0, -116.5, 36, 26, { bays: 6 });
  A.facade(0, -103, 30, 9, { bays: 6, y: 18 });
  A.facade(17.4, -86, 56, 18.5, { ry: Math.PI / 2, bays: 9 });
  A.facade(-17.4, -76, 35, 18.5, { ry: -Math.PI / 2, bays: 6 });
  // 城の中の壁（内向き）
  A.opt = { cast: false, landmark: false };
  const wall = (x0, x1, z0, z1, h, color = 0xae98aa) => { A.box((x0 + x1) / 2, h / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0, 'stoneD', color); };
  // 側面の窓と付け柱
  const interiorSide = (x, z, ry, h, wy = 6.4) => {
    A.window(x, wy, z, 2.6, 8, ry, false);
    const s = Math.sin(ry), c = Math.cos(ry);
    for (const off of [-2.6, 2.6]) {
      const px = x + c * off + s * .1, pz = z - s * off + c * .1;
      A.add(lathe([[.5, 0], [.5, .5], [.3, .7], [.26, h - 1.4], [.44, h - 1], [.54, h - .5]], 10), 'marble', mat4(px, 0, pz), 0xa9929f);
    }
  };
  wall(-17, -15.8, -90, -59, 17); wall(15.8, 17, -90, -59, 17);
  for (const z of [-64.5, -73, -81.5]) { interiorSide(-15.7, z, Math.PI / 2, 14); interiorSide(15.7, z, -Math.PI / 2, 14); }
  for (const s of [-1, 1]) for (const z of [-64.5, -73, -81.5]) {
    for (const k of [-1, 1]) {
      const g = new THREE.PlaneGeometry(1.15, 10.4, 12, 14), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), tie = Math.exp(-Math.pow((y + 2) / 1.3, 2)); p.setX(i, p.getX(i) * (1 - tie * .55) + k * tie * .28); p.setZ(i, Math.sin(p.getX(i) * 14) * .09); }
      g.computeVertexNormals();
      A.add(g, 'velvet', mat4(s * 15.42, 6.4, z + k * 1.65, -s * Math.PI / 2), 0x6a0a24);
      A.add(new THREE.TorusGeometry(.3, .06, 6, 16), 'gold', mat4(s * 15.4, 4.4, z + k * 1.85, Math.PI / 2), 0xffffff);
    }
    A.add(new THREE.CylinderGeometry(.07, .07, 4.8, 8).rotateX(Math.PI / 2), 'gold', mat4(s * 15.4, 11.7, z), 0xffffff);
    P.candelabra(s * 14.9, 3.1, z + 4.2, .9, Math.PI / 2); A.box(s * 15.45, 3.0, z + 4.2, .8, .14, .9, 'marble', 0xbda8b4);
  }
  for (const [x, z] of [[7.6, -77], [12.8, -75.6], [-13.8, -89], [-2.6, -88.6]]) { B.add(lathe([[0, 0], [.3, 0], [.08, .2], [.06, 1.5], [.2, 1.65], [0, 1.65]], 10), M.gold, mat4(x, 0, z)); P.candelabra(x, 1.65, z, 1.1); W.solidC(x, z, .32); }
  // 南の内壁
  wall(-16, -3, -59.9, -59.3, 17); wall(3, 16, -59.9, -59.3, 17);
  A.box(0, 13, -59.6, 6, 8, .6, 'stoneD', 0xae98aa);
  A.window(-9, 7, -59.95, 2.6, 7.5, Math.PI); A.window(9, 7, -59.95, 2.6, 7.5, Math.PI); A.window(0, 12.5, -60, 3.6, 5.5, Math.PI, true);
  // 大広間の北壁（左に玉座への入口）
  wall(-16, -11, -90.8, -89.9, 17); wall(-5, 16, -90.8, -90.2, 17); A.box(-8, 12.2, -90.35, 6, 9.6, .9, 'stoneD', 0xae98aa);
  W.solidB(-16, -11, -90.9, -89.7); W.solidB(-5, -1, -90.9, -89.6);
  A.arch(-8, -89.8, 5.8, 7.6, 0, { depth: .8 });
  // 回廊（バルコニー）と階段
  const ST = W.STAIR, BL = W.BALC;
  A.box((BL.x0 + 15.8) / 2, ST.h - .2, -88, 15.8 - BL.x0, .4, 4.2, 'marble', 0xbda8b4);
  A.box(3.5, (ST.h - .4) / 2, -86.3, 9, ST.h - .4, .5, 'stoneD', 0xb8a0b0);
  A.box(BL.x0 + .25, (ST.h - .4) / 2, -88, .5, ST.h - .4, 4, 'stoneD', 0xb8a0b0);
  A.box(14, (ST.h - .4) / 2, -86.3, 3.6, ST.h - .4, .5, 'stoneD', 0xb8a0b0);
  A.window(1.6, 1.95, -86.02, 1.5, 3.2, 0, false); A.window(5.4, 1.95, -86.02, 1.5, 3.2, 0, false);
  for (let i = 0; i < 20; i++) {
    const z = ST.z1 - (i + .5) * .5, y = (i + 1) * ST.h / 20;
    A.box(10, y / 2, z, 4, y, .5, 'marble', 0x8f7886);
    A.box(10, y + .012, z, 2.2, .02, .5, 'velvet', 0x6e0c26);
  }
  { // 手すり
    A.balustrade([[BL.x0 + .2, -86.15], [3.5, -86.15], [7.85, -86.15]], { y: ST.h });
    A.balustrade([[12.2, -86.15], [15.4, -86.15]], { y: ST.h });
    const bal = lathe([[.07, 0], [.05, .1], [.1, .3], [.04, .6], [.07, .95]], 8);
    for (const x of [7.95, 12.05]) {
      for (let i = 0; i < 20; i += 1) { const z = ST.z1 - (i + .5) * .5; A.add(bal, 'marble', mat4(x, (i + 1) * ST.h / 20, z), 0xcab6be); }
      A.add(new THREE.TubeGeometry(new THREE.LineCurve3(V(x, 1.15, ST.z1), V(x, ST.h + 1.05, ST.z0)), 2, .11, 8), 'marble', null, 0xcab6be);
      A.box(x, .7, ST.z1 + .15, .36, 1.4, .36, 'marble', 0xcab6be); A.add(new THREE.SphereGeometry(.2, 12, 10), 'gold', mat4(x, 1.55, ST.z1 + .15), 0xffffff);
    }
    W.solidC(7.95, ST.z1 + .15, .2); W.solidC(12.05, ST.z1 + .15, .2);
  }
  // 回廊の大窓
  A.window(3.6, ST.h + 4.4, -90.15, 4.6, 8.4, 0, false);
  A.window(-.2, ST.h + 3, -90.15, 1.2, 4.6, 0, false); A.window(7.4, ST.h + 3, -90.15, 1.2, 4.6, 0, false);
  G.add(3.6, ST.h + 4, -89.6, 9, 0x6a5a88, false);
  { const w = C.watcher(); w.root.position.set(3.4, ST.h, -86.65); w.root.scale.setScalar(1.3); out.watcher = w; }
  spot('balcony', 3.6, -88.4, '大窓をのぞく', 2.4, ST.h);
  // 天井
  const ceil = (x0, x1, z0, z1, y) => {
    A.box((x0 + x1) / 2, y + .4, (z0 + z1) / 2, x1 - x0, .8, z1 - z0, 'matte', 0x2a1a28);
    for (let z = z0 + 4; z < z1; z += 8) {
      const pts = []; for (let i = 0; i <= 10; i++) { const a = Math.PI - i / 10 * Math.PI; pts.push(V((x0 + x1) / 2 + Math.cos(a) * (x1 - x0) / 2 * .97, y - 4.2 + Math.sin(a) * 4, z)); }
      A.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, .24, 6), 'marble', null, 0x8f7a8c);
    }
  };
  ceil(-16, 16, -90.5, -59.5, 16.6); ceil(-12, 12, -112, -90.5, 15);

  /* 大広間のしつらえ */
  P.table(-8.6, -69, 5.4, 1.9, Math.PI / 2 + .06);
  // 積み重ねた大きな器と巨大なティーポット
  P.teacup(-8.8, .95, -70.4, 1.25, 1, {}); P.teacup(-8.8, 1.45, -70.4, 1.05, 2.5, { plate: false }); P.teapot(-8.8, 1.86, -70.4, 1.05, -1.1);
  P.teapot(-8.4, .95, -67.2, .42, .6); P.cakeStand(-9, .95, -68.4, .4);
  P.teacup(-8.1, .95, -68.9, .4, 2); P.teacup(-8, .95, -66.7, .36, 4); P.teacup(-9.2, .95, -66.9, .34, 1); P.teacup(-8.1, .95, -69.8, .34, 5);
  P.candelabra(-8.2, .95, -68, 1.15, 1.4); P.candelabra(-9.3, .95, -69.3, 1.3, 1.8);
  P.card(-7.9, .98, -66.9, .4, -Math.PI / 2, 0, .5);
  P.chair(-6.7, -68.4, -Math.PI / 2 - .3, 1, 1.1); W.solidB(-9.8, -7.4, -71.9, -66.1); W.solidC(-6.7, -68.4, .45);
  // 左の壁：大きな時計と鏡
  { const c = P.clock(-14.9, 7.4, -72.8, 3.1, Math.PI / 2, { speed: -.8 }); out.clocks.push(c); out.hallClock = c; }
  const ornateMirror = (x, y, z, ry, w, h) => {
    const ring = new THREE.TorusGeometry(1, .09, 10, 64).scale(w / 2, h / 2, 1.2);
    B.add(ring, M.gold, mat4(x, y, z, ry));
    B.add(new THREE.TorusGeometry(1, .045, 8, 64).scale(w / 2 * 1.13, h / 2 * 1.1, 1), M.gold, mat4(x, y, z, ry));
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; B.add(new THREE.TorusGeometry(.14, .04, 6, 14, Math.PI * 1.5), M.gold, mat4(x + Math.cos(ry) * Math.cos(a) * w * .56, y + Math.sin(a) * h * .55, z - Math.sin(ry) * Math.cos(a) * w * .56, ry, 1, 1, 1, 0, a)); }
    B.add(new THREE.CircleGeometry(1, 48).scale(w / 2, h / 2, 1), M.crystal, mat4(x + Math.sin(ry) * -.02, y, z + Math.cos(ry) * -.02, ry), 0x6a5a70);
  };
  ornateMirror(-14.9, 3.4, -65.2, Math.PI / 2, 3, 4.2);
  for (const [z0, z1] of [[-61, -69], [-75, -86]]) F.vine([V(-15.2, .3, z0), V(-15.1, 5.5, (z0 + z1) / 2 + 2), V(-15, 9.6, (z0 + z1) / 2), V(-15.1, 7, z1)], { radius: .75, roses: 3.6, leaves: 9, size: .32 });
  F.vine([V(-14.9, 3.8, -76), V(-14.8, 11.2, -72.8), V(-14.9, 4.4, -69.5)], { radius: .5, roses: 6, leaves: 10, size: .3 });
  F.bush(-13.3, -63, 1.3, 2.2, { roses: 40, leaves: 34, size: .25 }); W.solidC(-13.3, -63, 1.1);
  F.bush(-13, -77.5, 1.4, 1.8, { roses: 40, leaves: 36 }); W.solidC(-13, -77.5, 1.2);
  // 右：きのこ、鳥かご、倒れた王の駒
  F.mushroom(10.6, -71.5, 4.4, 2.5, 0x8c1026); W.solidC(10.6, -71.5, .8);
  F.mushroom(12.6, -74.2, 2.8, 1.5, 0x6e1430); W.solidC(12.6, -74.2, .5);
  B.add(lathe([[0, 0], [.6, 0], [.45, .15], [.2, .3], [.18, 1.3], [.55, 1.5], [.7, 1.56], [0, 1.56]]), M.marble, mat4(12.6, 0, -66.4), 0xbda8b4);
  P.birdcage(12.6, 1.6, -66.4, 1.55); W.solidC(12.6, -66.4, 1);
  P.chess('king', 7.4, .46, -65.6, 1.15, 0xe6dad6, -.5, Math.PI / 2 - .02); W.solidB(4.8, 7.6, -67, -65);
  for (const [x, z] of [[11.8, -64], [13.8, -69.6], [12.4, -77]]) F.bush(x, z, 1.2, 1.6, { roses: 30, leaves: 28, colors: [...RED, ...RED, ...WHITE] });
  W.solidC(11.8, -64, 1); W.solidC(13.8, -69.6, 1); W.solidC(12.4, -77, 1);
  const painting = (x, y, z, ry, w, h, seed, rx = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: T.paintingTex(seed), roughness: .6, emissive: 0x281820 }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); scene.add(m);
    for (const [dx, dy, bw, bh] of [[0, h / 2, w + .24, .14], [0, -h / 2, w + .24, .14], [w / 2, 0, .14, h], [-w / 2, 0, .14, h]]) {
      const fr = new THREE.Mesh(colorGeo(box(bw, bh, .12), 0xffffff), M.gold); fr.position.set(dx, dy, 0); m.add(fr);
    }
    return m;
  };
  painting(6.6, .95, -78.2, -.5, 1.3, 1.7, 4, -.16); W.solidC(6.6, -78.2, .5);
  painting(15.6, 4.2, -68.6, -Math.PI / 2, 2, 2.6, 1); painting(15.6, 4, -77.2, -Math.PI / 2, 1.7, 2.2, 2);
  painting(-3.2, 3.2, -90.15, 0, 1.7, 2.2, 3); painting(14, 2.2, -85.98, 0, 1.3, 1.7, 5);
  spot('painting', 6.6, -77.4, '立てかけられた絵を見る', 2);
  P.card(2, .03, -71, 1, -Math.PI / 2); P.card(-2.6, .03, -77, 2.6, -Math.PI / 2); P.card(5, .03, -61.6, .3, -Math.PI / 2);
  const chandelier = (x, y, z, s) => {
    B.add(lathe([[0, -1.3], [.12, -1.15], [.3, -.8], [.1, -.5], [.08, 0], [.34, .2], [.1, .45], [.06, 1.4], [.16, 1.55], [0, 1.6]], 16), M.gold, mat4(x, y, z, 0, s));
    B.add(new THREE.CylinderGeometry(.02, .02, 15 - y, 5), M.gold, mat4(x, y + (15 - y) / 2 + 1.4 * s, z));
    for (const [r, hy, n] of [[1.7, -.4, 10], [.95, .55, 6]]) for (let i = 0; i < n; i++) {
      const a = i / n * TAU, ex = Math.sin(a) * r, ez = Math.cos(a) * r;
      const arm = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, hy, 0), V(ex * .4, hy - .45, ez * .4), V(ex * .85, hy - .25, ez * .85), V(ex, hy + .1, ez)]), 16, .035, 5);
      B.add(arm, M.gold, mat4(x, y, z, 0, s));
      B.add(lathe([[0, 0], [.1, .02], [.13, .08], [0, .06]], 10), M.gold, mat4(x + ex * s, y + (hy + .08) * s, z + ez * s, 0, s));
      B.add(new THREE.CylinderGeometry(.032, .032, .34, 6), M.porcelainW, mat4(x + ex * s, y + (hy + .3) * s, z + ez * s, 0, s));
      G.add(x + ex * s, y + (hy + .55) * s, z + ez * s, .85 * s, 0xffd9b0, i % 3 === 0);
      for (let k = 1; k <= 7; k++) {
        const t = k / 8, a2 = a + TAU / n * t, rr2 = r * (1 - Math.sin(t * Math.PI) * .06);
        P.B.put('crystal', crystalGeo, M.crystal, mat4(x + Math.sin(a2) * rr2 * s, y + (hy - .1 - Math.sin(t * Math.PI) * .42) * s, z + Math.cos(a2) * rr2 * s, 0, .05 * s, .09 * s, .05 * s), 0xffffff);
      }
      for (let k = 0; k < 4; k++) P.B.put('crystal', crystalGeo, M.crystal, mat4(x + ex * s * .96, y + (hy - .12 - k * .16) * s, z + ez * s * .96, a, .045 * s, .085 * s, .045 * s), 0xffffff);
    }
    for (let k = 0; k < 40; k++) { const t = rr(0, 1), a = rr(0, TAU), r = Math.sin(t * Math.PI * .5) * .8; P.B.put('crystal', crystalGeo, M.crystal, mat4(x + Math.sin(a) * r * s, y + (-1.9 + t * .9) * s, z + Math.cos(a) * r * s, a, .045 * s, .09 * s, .045 * s), 0xffffff); }
  };
  const crystalGeo = colorGeo(new THREE.OctahedronGeometry(1, 0), 0xffffff);
  chandelier(0, 10.4, -73, 1.7); chandelier(-9, 9.6, -83, .95); chandelier(9.5, 10.4, -64, .9); chandelier(0, 10, -100, 1.35);
  for (const [x, z] of [[-14.6, -86], [14.6, -61.5], [-14.6, -60.8]]) { B.add(lathe([[0, 0], [.3, 0], [.08, .2], [.06, 1.7], [.2, 1.85], [0, 1.85]], 10), M.gold, mat4(x, 0, z)); P.candelabra(x, 1.85, z, 1.1); W.solidC(x, z, .35); }

  /* 玉座の間 */
  wall(-13.4, -12, -98.4, -90, 15); wall(-13.4, -12, -112, -101.6, 15); wall(12, 13.4, -112, -90, 15); wall(-13.4, -12, -101.6, -98.4, 0.001);
  A.box(-12.7, 9.6, -100, 1.4, 10.8, 3.2, 'stoneD', 0xae98aa);
  W.solidB(-13.4, -11.9, -104.9, -101.5); W.solidB(-13.4, -11.9, -98.5, -95.1);
  wall(-13.4, 13.4, -113, -112, 15);
  for (const z of [-95, -104]) { interiorSide(11.9, z, -Math.PI / 2, 12.5, 6); if (z === -95) interiorSide(-11.9, z, Math.PI / 2, 12.5, 6); else interiorSide(-11.9, -106.5, Math.PI / 2, 12.5, 6); }
  // 薔薇窓
  { const x = 0, y = 9.2, z = -111.9;
    B.add(new THREE.CircleGeometry(3.2, 48), M.glowP, mat4(x, y, z), 0x7a3a6a);
    for (const r of [3.25, 2.1, .8]) B.add(new THREE.TorusGeometry(r, .13, 8, 64), M.gold, mat4(x, y, z + .05));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; B.add(box(.09, 2.4, .08), M.gold, mat4(x + Math.cos(a) * 2, y + Math.sin(a) * 2, z + .04, 0, 1, 1, 1, 0, a - Math.PI / 2)); B.add(new THREE.TorusGeometry(.5, .08, 6, 24), M.gold, mat4(x + Math.cos(a + .26) * 2.65, y + Math.sin(a + .26) * 2.65, z + .04)); }
    G.add(0, 9.2, -111.3, 11, 0x9a2a6a, false); }
  A.window(-7.5, 6.5, -111.95, 2.4, 9, 0, true); A.window(7.5, 6.5, -111.95, 2.4, 9, 0, true);
  // 壇と玉座
  for (const [w, d, y] of [[9, 6.4, .14], [7.6, 5.2, .34], [6.2, 4.2, .56]]) A.box(0, y, -112 + d / 2 + .2, w, .28, d, 'marble', 0xa9929f);
  A.box(0, .71, -109.6, 2.4, .03, 3.2, 'velvet', 0x6e0c26);
  W.solidB(-4.5, 4.5, -112, -105.2);
  { const tz = -109.4, y = .7;
    A.box(0, y + .55, tz, 1.9, .3, 1.5, 'gold', 0xffffff); A.box(0, y + .78, tz + .05, 1.6, .22, 1.3, 'velvet', 0x8c0c28);
    for (const s of [-1, 1]) { A.box(s * .95, y + 1.0, tz, .26, .9, 1.4, 'gold', 0xffffff); A.add(new THREE.SphereGeometry(.2, 14, 10), 'gold', mat4(s * .95, y + 1.55, tz + .7), 0xffffff); }
    const back = new THREE.Shape(); back.moveTo(-.95, 0); back.lineTo(.95, 0); back.lineTo(.9, 2.3); back.bezierCurveTo(1.5, 3.6, .5, 4.1, 0, 3.3); back.bezierCurveTo(-.5, 4.1, -1.5, 3.6, -.9, 2.3); back.closePath();
    B.add(new THREE.ExtrudeGeometry(back, { depth: .2, bevelEnabled: true, bevelSize: .09, bevelThickness: .08 }), M.gold, mat4(0, y + .6, tz - .85));
    B.add(new THREE.ExtrudeGeometry(back, { depth: .05, bevelEnabled: false }).scale(.82, .84, 1), M.velvet, mat4(0, y + .85, tz - .6), 0x7a0a24);
    const q = C.queen(); C.place(q, 0, y, -107.6, 0); q.root.scale.setScalar(1.28); out.npcs.queen = q; spot('queen', 0, -105.4, 'ハートの女王に謁見する', 3.2);
    for (const s of [-1, 1]) { P.candelabra(s * 2.5, .7, -108.6, 1.4); F.bush(s * 3.6, -110, 1, 1.9, { roses: 40, leaves: 24, y: .5, colors: s > 0 ? RED : WHITE }); }
  }
  for (const z of [-94, -100]) { for (const s of [-1, 1]) { const so = C.soldier(s < 0 ? 'h' : 'd', false); so.root.position.set(s * 5.4, 0, z); so.root.rotation.y = -s * 1.35; scene.add(so.root); W.solidC(s * 5.4, z, .6); out.statues.push({ obj: so.root, x: s * 5.4, z, base: -s * 1.35, head: so.head }); } }
  for (const s of [-1, 1]) for (const z of [-92.5, -103]) { A.box(s * 11.7, 6.4, z, .2, 7, 2, 'velvet', 0x5c0820); B.add(new THREE.ConeGeometry(1.4, 1.2, 4), M.velvet, mat4(s * 11.65, 2.3, z, 0, .1, 1, 1, Math.PI), 0x5c0820); }
  // 隠し部屋の垂れ幕
  { const g = new THREE.PlaneGeometry(3.3, 4.4, 40, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9) * .13);
    g.computeVertexNormals(); colorGeo(g, 0x5c0c2c);
    const m = new THREE.Mesh(g, M.velvet.clone()); m.material.onBeforeCompile = M.velvet.onBeforeCompile; m.material.side = THREE.DoubleSide;
    m.position.set(-11.85, 2.2, -100); m.rotation.y = Math.PI / 2; scene.add(m);
    B.add(new THREE.CylinderGeometry(.07, .07, 3.8, 8).rotateX(Math.PI / 2), M.gold, mat4(-11.8, 4.45, -100)); }
  // 子ども部屋
  A.box(-22.5, 3, -100, 1, 6, 10, 'paint', 0x8a5468); A.box(-17.7, 3, -95.5, 8.6, 6, 1, 'paint', 0x8a5468); A.box(-17.7, 3, -104.5, 8.6, 6, 1, 'paint', 0x8a5468);
  for (let x = -21.6; x < -13.6; x += .9) { A.box(x, 3.4, -96.02, .09, 5, .04, 'paint', 0xc08a98); A.box(x, 3.4, -103.98, .09, 5, .04, 'paint', 0xc08a98); }
  for (let z = -103.6; z < -96; z += .9) A.box(-21.98, 3.4, z, .04, 5, .09, 'paint', 0xc08a98);
  A.box(-17.7, .55, -96.03, 8.6, 1.1, .1, 'wood', 0x9a6a68); A.box(-17.7, .55, -103.97, 8.6, 1.1, .1, 'wood', 0x9a6a68); A.box(-21.97, .55, -100, .1, 1.1, 8, 'wood', 0x9a6a68);
  for (const [r, c] of [[2.3, 0x6a1430], [1.8, 0xd8b8b0], [1.3, 0x4a2056], [.6, 0xd8b8b0]]) B.add(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), M.velvet, mat4(-17.4, .045 + (2.4 - r) * .006, -100), c);
  { const base = []; for (let i = 0; i < 9; i++) { const up = i > 6, x = up ? base[i - 7][0] : -18.6 + rr(-.9, .9), z = up ? base[i - 7][1] : -98.6 + rr(-.5, .5); if (!up) base.push([x, z]); B.add(box(.24, .24, .24), M.paint, mat4(x, up ? .4 : .16, z, rr(0, 1.5)), pick([0xb0304a, 0x3a5a9a, 0xd0a040, 0x3a7a5a])); } }
  for (let i = 0; i < 14; i++) { const x = -18 + rr(-2.6, 2.6), y = rr(3.3, 4.7), z = -100 + rr(-2.4, 2.4); B.add(new THREE.CylinderGeometry(.006, .006, 6 - y, 4), M.matte, mat4(x, (6 + y) / 2, z), 0x2a1820); B.add(new THREE.OctahedronGeometry(.11).scale(1, 1.3, .35), M.gold, mat4(x, y, z, rr(0, 3))); if (i % 3 === 0) G.add(x, y, z, .6, 0xffd8a0, false); }
  P.table(-15.6, -101.9, 1.3, .9, .2, { h: .7 }); P.teacup(-15.8, .72, -101.9, .2); P.teapot(-15.3, .72, -102, .24); P.chair(-15.6, -100.9, Math.PI, 2, .62);
  W.solidB(-16.4, -14.9, -102.5, -101.3);
  A.box(-17.5, 6.3, -100, 11, .6, 11, 'matte', 0x3a2834);
  { const g = new THREE.PlaneGeometry(9.6, 8).rotateX(-Math.PI / 2); colorGeo(g, 0xffffff); const m = new THREE.Mesh(g, M.wood); m.position.set(-17.2, .03, -100); m.receiveShadow = true; scene.add(m); }
  A.window(-21.95, 3, -100, 1.8, 3.2, Math.PI / 2, true);
  B.add(box(2.4, .5, 1.3), M.wood, mat4(-20.4, .35, -97.1), 0x9a6a68); B.add(box(2.3, .22, 1.2), M.porcelainW, mat4(-20.4, .68, -97.1), 0xf0e4e0);
  B.add(box(1.5, .12, 1.28), M.velvet, mat4(-19.9, .8, -97.1), 0x8a3a5a); B.add(new THREE.SphereGeometry(.3, 14, 10).scale(1, .45, 1.6), M.porcelainW, mat4(-21.2, .86, -97.1));
  B.add(box(.14, 1.3, 1.34), M.wood, mat4(-21.65, .65, -97.1), 0x9a6a68);
  W.solidB(-21.8, -19.1, -98, -95.4);
  { // 木馬
    const h = new THREE.Group(), add = (geo, mat, c) => { colorGeo(geo, c); const m = new THREE.Mesh(geo, mat); m.castShadow = true; h.add(m); return m; };
    add(new THREE.CapsuleGeometry(.26, .6, 8, 16).rotateZ(Math.PI / 2).translate(0, .85, 0), M.porcelainW, 0xf4ece4);
    add(new THREE.CapsuleGeometry(.13, .5, 6, 12).rotateZ(-.6).translate(.5, 1.2, 0), M.porcelainW, 0xf4ece4);
    add(new THREE.CapsuleGeometry(.12, .24, 6, 12).rotateZ(1.2).translate(.74, 1.46, 0), M.porcelainW, 0xf4ece4);
    for (const s of [-1, 1]) { add(new THREE.ConeGeometry(.045, .14, 8).translate(.62, 1.66, s * .08), M.porcelainW, 0xe8d0d0); for (const x of [-.36, .36]) add(new THREE.CylinderGeometry(.055, .045, .6, 8).rotateZ(x > 0 ? .25 : -.25).translate(x * 1.15, .42, s * .17), M.porcelainW, 0xf4ece4); add(new THREE.TorusGeometry(1.1, .045, 8, 40, 1.5).rotateZ(-Math.PI / 2 - .75).translate(0, 1.19, s * .2), M.gold, 0xffffff); }
    for (let i = 0; i < 9; i++) add(new THREE.SphereGeometry(.07, 8, 8).translate(.34 + i * .035, 1.06 + i * .065, 0), M.velvet, 0x8c1a3a);
    add(new THREE.ConeGeometry(.13, .55, 10).rotateZ(2.3).translate(-.68, .8, 0), M.velvet, 0x8c1a3a);
    add(new THREE.BoxGeometry(.4, .09, .44).translate(-.02, 1.13, 0), M.velvet, 0x4a1a52);
    h.position.set(-17, 0, -102.4); h.rotation.y = -.5; scene.add(h); out.horse = h; W.solidC(-17, -102.4, .8);
  }
  for (let i = 0; i < 7; i++) B.add(box(rr(.34, .5), .09, rr(.24, .34)), M.paint, mat4(-14.4 + rr(-.04, .04), .05 + i * .092, -103.1, rr(-.3, .3)), pick([0x6a1a34, 0x2a3a5a, 0x3a5a44, 0xa88a4a]));
  B.add(box(.9, .5, .6), M.wood, mat4(-14.4, .25, -96.8), 0x7a4a58); B.add(box(.5, .18, .34), M.velvet, mat4(-14.4, .59, -96.8), 0x6a1432); B.add(new THREE.CylinderGeometry(.1, .1, .03, 20), M.gold, mat4(-14.4, .7, -96.8));
  W.solidB(-14.9, -13.9, -97.2, -96.4); W.solidC(-14.4, -103.1, .4);
  spot('musicbox', -14.4, -96.8, 'オルゴールを開く', 2);
  P.lantern(-21.5, 3.4, -103, .9); P.lantern(-13.8, 3.4, -96.4, .9);
  painting(-17.5, 2.6, -103.9, 0, 1.4, 1.7, 1); painting(-16, 2.4, -96.05, Math.PI, 1.1, 1.4, 2);

  /* ───────── お茶会 ───────── */
  A.opt = {};
  P.table(-64, 10, 22, 2.5, 0); W.solidB(-75.2, -52.8, 8.6, 11.4);
  for (let i = 0; i < 13; i++) {
    const x = -73.8 + i * 1.66;
    for (const s of [-1, 1]) {
      if (s > 0 && i === 7) continue;
      if (s < 0 && (i === 2 || i === 3)) continue;
      P.chair(x + rr(-.25, .25), 10 + s * (2 + rr(0, .45)), (s > 0 ? Math.PI : 0) + rr(-.5, .5), (R() * 4) | 0, rr(.85, 1.25), 0, R() < .08 ? rr(-.2, .2) : 0);
      W.solidC(x, 10 + s * 2.2, .4);
    }
  }
  for (let i = 0; i < 46; i++) {
    const x = rr(-74.6, -53.4), z = 10 + rr(-.95, .95), k = R();
    if (k < .5) P.teacup(x, .95, z, rr(.24, .42));
    else if (k < .62) P.teapot(x, .95, z, rr(.3, .55), rr(0, TAU));
    else if (k < .7) { const n = 2 + (R() * 5 | 0); for (let j = 0; j < n; j++) P.teacup(x + rr(-.03, .03), .96 + j * .17, z + rr(-.03, .03), .32, rr(0, TAU), { plate: j === 0, rz: rr(-.14, .14) }); }
    else if (k < .76) P.card(x, .97, z, rr(0, TAU), -Math.PI / 2, 0, .45);
    else P.teacup(x, .95, z, .3, rr(0, TAU), { heart: true });
  }
  for (const x of [-71, -65, -59, -55]) P.candelabra(x, .95, 10 + rr(-.3, .3), rr(.9, 1.3), rr(0, 3));
  for (const x of [-68, -62, -57]) P.cakeStand(x, .95, 10 + rr(-.25, .25), rr(.55, .72));
  // 主人公の席
  { const c = P.chairGroup(1); c.scale.setScalar(1.2); c.position.set(-62.2, 0, 12.3); c.rotation.y = Math.PI + .2; scene.add(c); W.solidC(-62.2, 12.3, .5); spot('seat', -62.2, 12.6, 'あなたの席', 1.9);
    P.teacup(-62.2, .95, 10.85, .46, -1.6, { heart: true }); G.add(-62.2, 1.3, 10.85, 1.1, 0xff9ab0, false); }
  spot('emptycup', -55.4, 10, '誰もいない席のカップ', 2.6);
  { const h = C.hatter(); C.place(h, -76.3, 0, 10, Math.PI / 2); h.root.scale.setScalar(1.12); out.npcs.hatter = h; W.solidC(-76.3, 10, .6); spot('hatter', -76.3, 10, '帽子屋と話す', 2.8);
    const c = P.chairGroup(3); c.scale.setScalar(1.55); c.position.set(-77.6, 0, 10); c.rotation.y = Math.PI / 2; scene.add(c);
    const cup = P.cupGroup(false); cup.scale.setScalar(.22); h.cup.add(cup);
    const r = C.rabbit({ hare: true }); C.place(r, -70, 0, 7.6, .25); r.root.scale.setScalar(1.15); out.npcs.hare = r; W.solidC(-70, 7.6, .5); spot('hare', -70, 7.6, '三月ウサギと話す', 2.6); }
  // 帽子屋の家（大きな帽子の屋根、耳の煙突）
  { const x = -68, z = -7;
    const bodyG = lathe([[3.3, 0], [3.0, 1.2], [2.8, 3.4], [3.2, 4.2], [0, 4.2]], 9); A.add(bodyG, 'stone', mat4(x, 0, z, 0, 1, 1, 1, 0, .04), 0xd8c0c0, .22);
    A.add(lathe([[0, 0], [5.2, 0], [5.4, .35], [3.4, .6], [3.1, 1], [3.7, 5.6], [3.3, 6], [0, 6.1]], 40), 'velvet', mat4(x, 4, z, 0, 1, 1, 1, .05, -.09), 0x3c1844);
    A.add(lathe([[3.22, 1.1], [3.34, 2]], 40), 'velvet', mat4(x, 4, z, 0, 1, 1, 1, .05, -.09), 0x8c1a34);
    for (const s of [-1, 1]) A.add(new THREE.CapsuleGeometry(.42, 2.6, 6, 12), 'soft', mat4(x + s * 1.3 + .6, 11.6, z, 0, 1, 1, .6, 0, -s * .22), 0xb89078);
    A.box(x, 1.05, z + 3.04, 1.4, 2.1, .2, 'wood', 0x9a3a4a);
    for (const [dx, y, s] of [[-1.9, 2.4, 1], [1.9, 2.2, .85], [0, 3.3, .6]]) A.window(x + dx, y, z + 3.05 - Math.abs(dx) * .28, s, s * 1.5, dx * .28, true);
    F.vine([V(x - 3.2, .2, z + 1.6), V(x - 2.6, 3, z + 2.6), V(x - .6, 4.3, z + 3.1), V(x + 2, 4, z + 2.8)], { radius: .45, roses: 4, leaves: 11, size: .26 });
    W.solidC(x, z, 3.6); P.lantern(x - 1.2, 2.3, z + 3.3, .8);
  }
  // 灯りの列、積み上がった器、巨大な茶器
  for (const z of [3, 17]) {
    const pts = [];
    for (const x of [-78, -68, -58, -48]) { B.add(new THREE.CylinderGeometry(.07, .1, 4.6, 8), M.wood, mat4(x, 2.3, z), 0x7a5058); pts.push(x); W.solidC(x, z, .2); }
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1], curve = new THREE.QuadraticBezierCurve3(V(a, 4.5, z), V((a + b) / 2, 3.2, z), V(b, 4.5, z));
      B.add(new THREE.TubeGeometry(curve, 20, .02, 4), M.matte, null, 0x241820);
      for (let i = 1; i < 8; i++) { const p = curve.getPoint(i / 8); B.put('bulb', new THREE.SphereGeometry(.09, 8, 6), M.glowW, mat4(p.x, p.y - .13, p.z), 0xffffff); G.add(p.x, p.y - .13, p.z, .9, [0xffc48a, 0xff9ab4, 0xffe0b0][i % 3], i === 4); }
    }
  }
  P.teapot(-49, 0, -1, 2.6, 2.5); W.solidC(-49, -1, 2);
  for (let j = 0; j < 7; j++) P.teacup(-80 + rr(-.15, .15), j * .72, 21 + rr(-.15, .15), 1.35, rr(0, TAU), { plate: j === 0, rz: rr(-.1, .1), heart: j % 3 === 1 }); W.solidC(-80, 21, 1);
  P.teacup(-47, 0, 22, 2.8, 1, { rz: 0 }); W.solidC(-47, 22, 1.9);
  { const c = P.clock(-57, 3.2, -8.4, 1.7, .2, { pocket: true, speed: -3 }); out.clocks.push(c); W.solidC(-57, -8.4, 1); }
  // 眠りねずみの隅
  P.table(-80.4, -6.4, 1.3, .9, .3, { h: .42 }); P.teapot(-80.3, .45, -6.4, .24); P.teacup(-80.8, .45, -6.1, .16); P.teacup(-79.95, .45, -6.6, .15);
  P.chair(-80.4, -5.4, Math.PI, 2, .5); W.solidB(-81.1, -79.7, -6.9, -5.9);
  F.bush(-78, -6.5, 1.4, 2.4, { roses: 24, leaves: 30, colors: PINK }); W.solidC(-78, -6.5, 1.1);
  spot('dormouse', -80.4, -6, '小さな食卓をのぞく', 1.8);
  P.signpost(-45, 6.4, Math.PI / 2 + .3, [['いつでも 6時', 1], ['お茶はこちら', -1], ['席はありません', 1]]); W.solidC(-45, 6.4, .2);
  for (let i = 0; i < 520; i++) { const x = rr(-86, -42), z = rr(-12, 30); if (Math.abs(z - 10) < 3.4 && x < -50) continue; F.tuft(x, z, rr(.22, .55), pick([0xb08898, 0x90a080, 0xa07890])); }
  for (const [x, z] of [[-77, 4], [-77, 16], [-52, 4.6], [-52, 15.6], [-64, 2], [-64, 19], [-47, 1], [-49, 18], [-71, 1], [-72, 19], [-60, -4], [-52, 24], [-66, 25], [-83, 4]]) {
    F.bush(x, z, rr(.8, 1.15), rr(.8, 1.5), { roses: 24, leaves: 20, colors: pick([RED, RED, PINK, WHITE]) }); W.solidC(x, z, .8);
  }
  for (const [x, z] of [[-75, 6], [-75, 14], [-53, 6.2], [-53, 13.8]]) { B.add(lathe([[0, 0], [.26, 0], [.08, .16], [.06, 1.3], [.24, 1.45], [0, 1.45]], 10), M.gold, mat4(x, 0, z)); P.candelabra(x, 1.45, z, 1.2); W.solidC(x, z, .3); }
  // 増える椅子（最初は隠しておく）
  for (const [x, z, ry, st] of [[-77, 13.4, 2.2, 0], [-53, 13.6, 3.6, 2], [-72.9, 6.9, .2, 3], [-50, 7, -1.2, 1], [-66, 15.4, 3.3, 0], [-61, 4.4, .4, 2], [-79, 3, 1.3, 1], [-57, 18, 2.9, 3], [-69.5, 21, 3.1, 0]]) {
    const c = P.chairGroup(st); c.position.set(x, 0, z); c.rotation.y = ry; c.visible = false; scene.add(c); out.extraChairs.push(c);
  }
  for (const [x, z, r] of [[-82, -8, 1.8], [-83, 14, 1.6], [-44, -8, 1.7], [-44, 26, 1.8], [-74, 26, 1.5], [-57, 26.5, 1.3]]) F.bush(x, z, r, r * 1.2, { roses: r * 18 | 0, leaves: r * 20 | 0, colors: pick([RED, PINK, WHITE]) });

  /* ───────── 鏡の国 ───────── */
  A.opt = { cast: false };
  const HX = 9.6;
  // 入口
  wall(33, 34.4, 2.6, 7, HX, 0xa890a8); wall(33, 34.4, 13, 17.4, HX, 0xa890a8); A.box(33.7, 8.1, 10, 1.4, 3, 6, 'stoneD', 0xa890a8);
  A.arch(33, 10, 5.4, 7.2, Math.PI / 2);
  for (const s of [-1, 1]) { A.tower(33.6, 10 + s * 8.4, 1.3, 11, { spireH: 6, windows: true }); P.lantern(32.2, 3.4, 10 + s * 3.9, 1.1); F.vine([V(32.8, .2, 10 + s * 3.4), V(32.6, 4, 10 + s * 3.8), V(32.7, 7.6, 10 + s * 1.4)], { radius: .45, roses: 5, leaves: 12, colors: s > 0 ? RED : WHITE }); }
  const openings = [40, 46, 52, 58, 64, 70];
  const figureSlots = [];
  for (const s of [-1, 1]) {
    const wz = 10 + s * 5.9, back = 10 + s * 10.4;
    // 壁（開口のあいだ）
    let prev = 34.4;
    for (const ox of openings) { wall(prev, ox - 1.7, wz - .35, wz + .35, HX, 0xa890a8); A.box(ox, 7.7, wz, 3.4, 3.8, .7, 'stoneD', 0xa890a8); prev = ox + 1.7; }
    wall(prev, 74, wz - .35, wz + .35, HX, 0xa890a8);
    for (const ox of openings) {
      const passage = s > 0 && ox === 58;
      A.arch(ox, wz - s * .38, 3.2, 5.8, 0, { depth: .3, color: passage ? 0xb08d9a : 0xd2c0c4 });
      B.add(new THREE.TorusGeometry(1.62, .09, 8, 32, Math.PI), M.gold, mat4(ox, 4.2, wz - s * .5));
      for (const k of [-1, 1]) B.add(box(.13, 4.2, .13), M.gold, mat4(ox + k * 1.62, 2.1, wz - s * .5));
      if (passage) { A.box(ox - 1.68, 2.9, 10 + s * 7.5, .25, 5.8, 3, 'stoneD', 0x8a7090); A.box(ox + 1.68, 2.9, 10 + s * 7.5, .25, 5.8, 3, 'stoneD', 0x8a7090); A.box(ox, 5.9, 10 + s * 7.5, 3.4, .25, 3, 'stoneD', 0x6a506c); continue; }
      // 鏡の向こうの小部屋
      A.box(ox, 2.9, back - s * .2, 3.6, 5.8, .3, 'stoneD', 0x8c78a8);
      A.box(ox - 1.8, 2.9, 10 + s * 8.2, .2, 5.8, 4.1, 'stoneD', 0x7c6896); A.box(ox + 1.8, 2.9, 10 + s * 8.2, .2, 5.8, 4.1, 'stoneD', 0x7c6896);
      A.box(ox, 5.9, 10 + s * 8.2, 3.6, .2, 4.1, 'matte', 0x3a2c4a);
      { const g = new THREE.PlaneGeometry(3.6, 4.3).rotateX(-Math.PI / 2); g.translate(ox, .02, 10 + s * 8.2); A.add(g, 'marbleFloor', null, 0xb8a8d0, .25); }
      A.window(ox + (ox % 12 ? .6 : -.6), 3.1, back - s * .38, 1.3, 2.6, s > 0 ? Math.PI : 0, false);
      const pane = new THREE.Mesh(colorGeo(new THREE.PlaneGeometry(3.2, 5.7), 0xffffff), M.glass); pane.position.set(ox, 2.85, wz - s * .1); pane.layers.set(1); scene.add(pane);
      G.add(ox, 4.6, 10 + s * 8.4, 2.2, 0x8a7ac8, ox % 12 === 4);
      figureSlots.push({ x: ox, z: 10 + s * 8, side: s });
    }
    // 廊下側の調度と、鏡の中の写し（少しだけ違う）
    for (const [i, ox] of openings.entries()) {
      const near = 10 + s * 4.6, far = 10 + 2 * (wz - 10) * s * s - 10 + 10; // 使わない
      const mz = wz + s * (wz * s - near * s);
      const mx = ox + (i % 2 ? .8 : -.8), mirrorZ = 10 + s * 7.3;
      if (s > 0 && ox === 58) continue;
      if ((i + (s > 0 ? 1 : 0)) % 3 === 0) { P.chair(mx, near, s > 0 ? Math.PI : 0, 1); P.chair(mx, mirrorZ, s > 0 ? 0 : Math.PI, i === 3 ? 3 : 1, i === 3 ? 1.5 : 1); W.solidC(mx, near, .4); }
      else if ((i + (s > 0 ? 1 : 0)) % 3 === 1) {
        for (const z of [near, mirrorZ]) B.add(lathe([[0, 0], [.35, 0], [.1, .12], [.09, .8], [.3, .9], [.55, .92], [.55, .98], [0, .98]]), M.wood, mat4(mx, 0, z), 0x8a5a68);
        P.teacup(mx, .98, near, .34); P.teapot(mx, .98, mirrorZ, .5); P.candelabra(mx + .3, .98, mirrorZ, .8); W.solidC(mx, near, .55);
      } else { painting(ox + .9 * (i % 2 ? 1 : -1), 2.6, mirrorZ + s * 2.8, s > 0 ? Math.PI : 0, 1.1, 1.4, i); P.chess(i % 2 ? 'queen' : 'pawn', mx * 1, 0, mirrorZ, .9, 0x2a1830); B.add(lathe([[0, 0], [.3, 0], [.12, .2], [.3, 1], [0, 1]]), M.marble, mat4(mx, 0, near), 0xbda8b4); F.bush(mx, near, .42, .6, { y: .95, roses: 12, leaves: 8, colors: WHITE, size: .16 }); W.solidC(mx, near, .4); }
    }
    for (let x = 37; x < 72; x += 6) { P.candelabra(x + .1, 3.3, wz - s * .55, .75, s > 0 ? Math.PI : 0); painting(x, 7.4, wz - s * .38, s > 0 ? Math.PI : 0, 1.3, 1.5, x); }
  }
  A.box(54, HX + .4, 10, 40.6, .8, 13, 'matte', 0x241830);
  for (let x = 37; x <= 73; x += 6) { const pts = []; for (let i = 0; i <= 8; i++) { const a = Math.PI - i / 8 * Math.PI; pts.push(V(x, HX - 3 + Math.sin(a) * 2.8, 10 + Math.cos(a) * 5.6)); } A.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, .18, 6), 'marble', null, 0x8f7a9c); }
  chandelier(43, 7, 10, .55); chandelier(55, 7, 10, .55); chandelier(67, 7, 10, .55);
  for (let i = 0; i < 16; i++) P.card(rr(36, 72), rr(.02, .03), 10 + rr(-3, 3), rr(0, TAU), -Math.PI / 2, 0, .6);
  out.figureSlots = figureSlots;
  // 廊下に置かれるティーカップ（目を離すと現れる）
  { const c = P.cupGroup(false); c.scale.setScalar(.42); c.position.set(61, 0, 10); c.visible = false; scene.add(c); out.corridorCup = c; spot('corridorcup', 61, 10, '床のティーカップ', 1.8); }
  // 突き当たり：明るい扉と、さかさまの部屋
  wall(73.6, 74.4, 1, 7.6, 11, 0xa890a8); wall(73.6, 74.4, 12.4, 19, 11, 0xa890a8); A.box(74, 8.6, 10, .8, 4.8, 4.8, 'stoneD', 0xa890a8);
  A.arch(73.5, 10, 4.4, 6.6, Math.PI / 2);
  G.add(74.3, 3.2, 10, 13, 0xb8a0e0, false);
  wall(74, 90.6, 0, .9, 11, 0xa890a8); wall(74, 80.4, 19.1, 20, 11, 0xa890a8); wall(83.6, 90.6, 19.1, 20, 11, 0xa890a8); A.box(82, 8.5, 19.5, 3.2, 5, .9, 'stoneD', 0xa890a8);
  A.arch(82, 19.6, 3.2, 6, 0); wall(90, 91, 1, 5.5, 11, 0xa890a8); wall(90, 91, 14.5, 19, 11, 0xa890a8); A.box(90.5, 9.2, 10, 1, 3.6, 9, 'stoneD', 0xa890a8);
  A.box(82, 11.4, 10, 17.4, .8, 20, 'matte', 0x2a1c36);
  for (const [x, z, ry] of [[77, .95, 0], [83, .95, 0], [87, .95, 0], [77, 19.05, Math.PI]]) A.window(x, 6, z, 2, 6, ry, false);
  // 天井に逆さまの家具
  P.B.put; { const t = [[80, 5.5, 1], [85, 13, 0], [78, 14, 2]];
    for (const [x, z, st] of t) { const c = P.chairGroup(st); c.position.set(x, 11, z); c.rotation.set(Math.PI, rr(0, TAU), 0); scene.add(c); const cup = P.cupGroup(false); cup.scale.setScalar(.6); cup.position.set(x + 1.1, 11, z + .4); cup.rotation.x = Math.PI; scene.add(cup); }
    const clk = P.clock(84, 7.4, 1.1, 1.5, 0, { speed: 2.4 }); clk.root.scale.x = -1; out.clocks.push(clk); }
  P.table(80, 6, 2.6, 1.4, .2); P.teapot(80, .95, 6, .4); P.teacup(80.8, .95, 6.2, .3); P.candelabra(79.2, .95, 5.8, .9); W.solidB(78.6, 81.4, 5, 7);
  P.chair(79.8, 7.8, Math.PI, 0); P.chair(81.9, 6, -Math.PI / 2, 3); W.solidC(79.8, 7.8, .4); W.solidC(81.9, 6, .4);
  P.chess('queen', 76, 0, 3.2, 1.2, 0x2a1830); P.chess('rook', 87, 0, 3.4, 1.1, 0xe6dad6); P.chess('pawn', 76.4, 0, 16.8, 1, 0xe6dad6);
  W.solidC(76, 3.2, .6); W.solidC(87, 3.4, .6); W.solidC(76.4, 16.8, .5);
  // 大鏡
  { const x = 89.8, cz = 10;
    B.add(box(.3, 7.4, .3), M.gold, mat4(x, 3.7, cz - 4.55)); B.add(box(.3, 7.4, .3), M.gold, mat4(x, 3.7, cz + 4.55));
    B.add(new THREE.TorusGeometry(4.55, .2, 10, 64, Math.PI).scale(1, .5, 1), M.gold, mat4(x, 7.3, cz, -Math.PI / 2));
    for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; B.add(new THREE.TorusGeometry(.28, .07, 8, 20), M.gold, mat4(x, 7.3 + Math.sin(a) * 2.55, cz - Math.cos(a) * 4.8, Math.PI / 2)); }
    const pane = new THREE.Mesh(colorGeo(new THREE.PlaneGeometry(9, 9.4), 0xffffff), M.glass); pane.position.set(x, 4.7, cz); pane.rotation.y = -Math.PI / 2; pane.layers.set(1); scene.add(pane);
    // 向こう側（こちらの写し）
    A.box(99.5, 5, 10, .4, 10, 10, 'stoneD', 0x6c5890); A.box(95, 5, 5.3, 9, 10, .3, 'stoneD', 0x6c5890); A.box(95, 5, 14.7, 9, 10, .3, 'stoneD', 0x6c5890);
    { const g = new THREE.PlaneGeometry(9.6, 9.4).rotateX(-Math.PI / 2); g.translate(94.8, .02, 10); A.add(g, 'marbleFloor', null, 0xa898d0, .25); }
    A.window(99.25, 6, 10, 3.4, 7.4, -Math.PI / 2, true);
    P.table(96, 7, 2.6, 1.4, -.2); P.teapot(96, .95, 7, .4); P.teacup(95.2, .95, 7.2, .3); P.chair(96.2, 8.8, Math.PI, 0); P.candelabra(96.8, .95, 6.8, .9);
    G.add(95, 6, 10, 6, 0x8a70d0, true);
    const rv = C.watcher(); rv.root.position.set(94, 0, 10); rv.root.rotation.y = -Math.PI / 2; out.reflection = rv;
    spot('greatmirror', 88.4, 10, '大鏡の前に立つ', 2.6); }
  // 鏡の裏がわの隠し部屋
  wall(50.6, 52, 15.6, 29, 6, 0x9a80a8); wall(64, 65.4, 15.6, 29, 6, 0x9a80a8); wall(52, 64, 28, 29.4, 6, 0x9a80a8);
  wall(52, 56.3, 17.9, 18.9, 6, 0x9a80a8); wall(59.7, 64, 17.9, 18.9, 6, 0x9a80a8);
  W.solidB(50, 56.2, 17.6, 19.1); W.solidB(59.8, 66, 17.6, 19.1);
  A.box(58, 6.3, 23.5, 14, .6, 12, 'matte', 0x2a1c36);
  painting(55, 2.8, 27.95, Math.PI, 2, 2.6, 1); painting(61, 2.8, 27.95, Math.PI, 2, 2.6, 0); ornateMirror(63.85, 2.8, 23.5, -Math.PI / 2, 2.4, 3.6);
  B.add(lathe([[0, 0], [.4, 0], [.12, .2], [.1, .9], [.45, 1], [.45, 1.05], [0, 1.05]]), M.marble, mat4(53.6, 0, 26.2), 0xbda8b4); W.solidC(53.6, 26.2, .5);
  P.candelabra(62.6, 0, 26.6, 1.6); P.chair(54, 22, 1.4, 3); W.solidC(54, 22, .4); W.solidC(62.6, 26.6, .4);
  spot('hiddenmirror', 62.8, 23.5, '曇った鏡をのぞく', 2.2);

  /* ───────── キノコの森 ───────── */
  A.opt = {};
  const shroom = (x, z, h, r, col, solid = true, opt) => { F.mushroom(x, z, h, r, col, opt); if (solid) W.solidC(x, z, r * .26); };
  const MC = [0x8c1438, 0x6a2a86, 0xb04070, 0x3a4a8c, 0x9a2040, 0xc06a50];
  for (const [x, z, h, r, c] of [[-78, 60, 9, 5, 0], [-52, 58, 6.5, 3.4, 1], [-83, 80, 11, 5.6, 2], [-48, 90, 8, 4.4, 3], [-70, 93, 6, 3, 4], [-44, 62, 4, 2.2, 5], [-74, 70, 3.2, 1.7, 1], [-56, 84, 3.6, 2, 0], [-46, 70, 9.5, 4.6, 2], [-82, 52, 5, 2.8, 3], [-60, 63, 2.2, 1.2, 4]]) shroom(x, z, h, r, MC[c]);
  shroom(-84, 89, 7, 4, MC[1]);
  { // 青虫のいるきのこ
    F.mushroom(-66, 76.4, .5, 1.5, 0x7a2a5a, { lean: 0 }); W.solidC(-66, 76.4, 1.5);
    const c = C.caterpillar(); C.place(c, -66, 1.34, 76.4, 2.7); c.root.scale.setScalar(1.15); out.npcs.caterpillar = c; spot('caterpillar', -66, 76.4, '青虫と話す', 3.4, 0);
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(colorGeo(new THREE.TorusGeometry(.2, .045, 8, 24), 0xffffff), new THREE.MeshBasicMaterial({ color: 0xd8c8f0, transparent: true, opacity: .3, depthWrite: false })); m.layers.set(1); scene.add(m); out.rings.push(m); }
  }
  const flower = (x, z, s, col) => {
    const h = rr(.3, .9) * s;
    B.put('stem', stemGeo, M.matte, mat4(x, 0, z, rr(0, TAU), s, h, s, rr(-.15, .15)), 0x2a4a3c, { noReflect: true });
    F.rose(x, h + .06, z, rr(.12, .2) * s, col, V(rr(-.3, .3), 1, rr(-.3, .3)));
    F.leaf(x, h * .25, z, .26 * s, V(rr(-1, 1), .5, rr(-1, 1)));
  };
  const stemGeo = colorGeo(new THREE.CylinderGeometry(.018, .025, 1, 5).translate(0, .5, 0), 0xffffff);
  const FC = [0xe0508a, 0x7a50d0, 0x50a0c8, 0xe8a050, 0xd03050, 0xf0d0e0];
  const inArea = (x0, x1, z0, z1) => [rr(x0, x1), rr(z0, z1)];
  for (let i = 0; i < 300; i++) { const [x, z] = inArea(-86, -40, 50, 96); if (W.blocked(x, z)) continue; flower(x, z, rr(.8, 1.7), pick(FC)); }
  for (let i = 0; i < 700; i++) { const [x, z] = inArea(-92, -36, 46, 100); F.tuft(x, z, rr(.25, .6), pick([0x80b0b8, 0x9080c0, 0x6a98a0])); }
  for (let i = 0; i < 60; i++) { const [x, z] = inArea(-88, -40, 48, 96); if (!W.blocked(x, z)) { const h = rr(.2, .7); F.mushroom(x, z, h, h * rr(.4, .7), pick(MC), { spots: h > .45, glow: R() < .3 }); G.add(x, h * 1.15, z, .5, pick([0x70d0ff, 0xd080ff, 0xff80b0]), false); } }
  // 奇妙な巻いた植物
  const curl = (x, z, h, col) => { const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, a = Math.max(0, t - .55) / .45 * 5; const rad = (1 - Math.max(0, t - .55) / .45 * .6) * h * .16; pts.push(V(x + (a ? (1 - Math.cos(a)) * rad : 0) + Math.sin(t * 3) * .1, Math.min(t, .6) / .6 * h * .8 + (a ? Math.sin(a) * rad : 0), z)); } B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .05 + h * .008, 6), M.soft, null, col); B.add(new THREE.SphereGeometry(.09 + h * .02, 10, 8), M.glowP, mat4(pts[24].x, pts[24].y, z), 0xffffff); G.add(pts[24].x, pts[24].y, z, 1.1, 0xc080ff, false); };
  for (const [x, z, h] of [[-58, 54, 2.6], [-75, 84, 3.4], [-50, 80, 2.2], [-80, 68, 2], [-42, 84, 3], [-64, 92, 2.4], [-55, 68, 1.6]]) curl(x, z, h, 0x3a7a6a);
  P.signpost(-57, 52.5, .2, [['ひとくちで大きく', 1], ['もうひとくちで小さく', -1]]); W.solidC(-57, 52.5, .2);
  // 妖精の輪（隠し）
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, x = -92 + Math.cos(a) * 2.4, z = 96 + Math.sin(a) * 2.4; F.mushroom(x, z, .4, .26, 0x8c1438, {}); G.add(x, .6, z, .7, 0xb0e0ff, i % 7 === 0); }
  shroom(-96, 98, 6, 3.4, MC[0], false); shroom(-95, 92, 4, 2.2, MC[1], false);
  spot('fairyring', -92, 96, '妖精の輪の中に立つ', 1.6);

  /* ───────── チェシャ猫の森 ───────── */
  const tree = (x, z, h, solid = true) => { F.twisted(x, z, h, { color: pick([0x42263e, 0x36203c, 0x4a2a4c]), foliage: pick([0xc070d0, 0xe890c0, 0x9a70d0, 0xd0609a]), leaves: 90, curl: rr(.7, 1.4) }); if (solid) W.solidC(x, z, h * .08); };
  for (const [x, z, h] of [[47, 57, 9], [55, 66, 7], [44, 72, 10], [52, 88, 8], [63, 58, 6], [72, 63, 8], [76, 86, 9], [62, 92, 10], [83, 76, 7], [86, 60, 9], [46, 94, 7], [70, 94, 6], [75, 70, 5], [58, 80, 6]]) tree(x, z, h);
  { // 猫の乗る枝
    tree(68.6, 70.4, 8);
    const pts = [V(68.6, 2.2, 70.4), V(67.6, 2.45, 71.4), V(66.2, 2.3, 72.3), V(64.8, 2.6, 72.6)];
    B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, .17, 8), M.soft, null, 0x42263e);
    const c = C.cat(); C.place(c, 66.2, 2.46, 72.3, -.45); c.root.scale.setScalar(1.05); out.npcs.cat = c; spot('cat', 66, 73.4, 'チェシャ猫に話しかける', 3, 0); }
  for (let i = 0; i < 420; i++) { const [x, z] = inArea(40, 88, 50, 96); if (W.blocked(x, z) || R() < .5) { F.tuft(x, z, rr(.3, .75), pick([0xd080c8, 0xa070d0, 0xe0a0c0])); continue; } flower(x, z, rr(.7, 1.3), pick([0xe070b0, 0x9a50d0, 0xf0a8d0])); }
  for (let i = 0; i < 26; i++) { const [x, z] = inArea(41, 87, 51, 95); if (!W.blocked(x, z)) curl(x, z, rr(.8, 1.8), pick([0x8a3a8c, 0xa04a80])); }
  P.signpost(50, 74, Math.PI / 2 - .3, [['こっち', 1], ['あっち', -1], ['どっちでも', 1]], 3.2); W.solidC(50, 74, .2);
  P.signpost(70, 80, -.6, [['Not This Way', -1], ['Yes, This', 1]], 2.6); W.solidC(70, 80, .2);
  P.signpost(79.4, 55, .4, [['鏡の国 ↑', 1], ['出口はあちら？', -1]]); W.solidC(79.4, 55, .2);
  spot('oddsign', 50, 74, '奇妙な道しるべを読む', 2.2);
  // 兎穴の井戸
  B.add(lathe([[1.0, 0], [1.05, .7], [1.2, .75], [1.2, .92], [.82, .92], [.8, .1], [0, .1]], 24), M.stone, mat4(44, 0, 91.6)); B.add(new THREE.CircleGeometry(.8, 32).rotateX(-Math.PI / 2), M.matte, mat4(44, .5, 91.6), 0x05020a); W.solidC(44, 91.6, 1.25);
  G.add(44, .7, 91.6, 1.8, 0x8060ff, true); spot('well', 44, 91.6, '深い穴をのぞく', 2.4);
  tree(97, 96, 7, false); tree(98, 88, 6, false);

  /* ───────── 小道の飾り ───────── */
  for (let x = -38; x <= 38; x += 9.5) { B.add(new THREE.CylinderGeometry(.06, .1, 2.2, 6), M.iron, mat4(x, 1.1, 73.8)); P.lantern(x, 2.25, 73.8, .85, x < 0 ? 0xa0d8ff : 0xffa0d0); }
  P.signpost(-38, 80, .3, [['キノコの森', -1], ['猫の森', 1]]); P.signpost(36, 74, -.3, [['猫の森', 1], ['戻れない道', -1]]);

  /* ───────── 草・散った花びら・トランプ ───────── */
  for (let i = 0; i < 2600; i++) {
    const x = rr(-25, 25), z = rr(-24, 47);
    if (Math.abs(x) < 7.4 || Math.hypot(x, z - 4) < 13.4) continue;
    F.tuft(x, z, rr(.18, .44), pick([0x907890, 0x78647c, 0xa08898]));
  }
  const petalGeo = colorGeo(new THREE.CircleGeometry(1, 7).scale(1, .72, 1).rotateX(-Math.PI / 2), 0xffffff);
  const scatter = (n, x0, x1, z0, z1, edge) => { for (let i = 0; i < n; i++) { let x = rr(x0, x1); if (edge && R() < .7) x = (R() < .5 ? -1 : 1) * (edge - Math.pow(R(), 2) * edge); B.put('petal', petalGeo, M.petal, mat4(x, .02 + R() * .012, rr(z0, z1), rr(0, TAU), rr(.04, .085)), pick(RED), { noReflect: true }); } };
  scatter(1500, -7, 7, -23, 46, 7); scatter(350, -9, 9, -58, -25, 9); scatter(260, -15, 15, -88, -60, 15); scatter(150, -84, -44, -8, 26);
  for (let i = 0; i < 26; i++) { const s = R() < .5 ? -1 : 1; P.card(s * rr(3.6, 8), .02 + R() * .01, rr(-20, 38), rr(0, TAU), -Math.PI / 2, 0, .7); }
  // 宙を舞うトランプ
  for (const [x, y, z] of [[-4.6, 6.2, 30], [-3.4, 7.4, 26], [7.4, 4.6, 27], [3.5, 3.4, 22], [-2, 9.5, 14], [9, 7, 20], [6.6, 1.6, 33], [-10, 5, 18], [2, 10, -2], [-8, 8, -6], [12, 5, 2], [0, 6.5, -32], [-6, 9, -44], [7, 11, -50], [-6, 7.5, -68], [5, 8.6, -76], [13, 6, -62], [-62, 5, 8], [-55, 4, 14], [-72, 6, 4], [46, 4.5, 9], [82, 5, 12]]) {
    const m = new THREE.Mesh(P.cardGeo, pick(M.cardFaces)); m.position.set(x, y, z); m.rotation.set(rr(-.5, .5), rr(-.7, .7), rr(-.8, .8)); scene.add(m);
    out.floatCards.push({ m, y, ph: rr(0, TAU), sp: rr(.3, .8) });
  }

  /* ───────── まわりの植え込み（歩ける範囲の外側を自動で飾る） ───────── */
  const buildings = [[-24.5, -12, -106, -94], [-18.5, 18.5, -116, -57], [32, 92, -1, 21], [49.5, 66, 15, 30]];
  const inBuilding = (x, z, m = 0) => buildings.some(([x0, x1, z0, z1]) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m);
  const placed = [];
  const tooClose = (x, z, d) => placed.some(p => Math.abs(p[0] - x) < d && Math.abs(p[1] - z) < d);
  for (const s of W.shapes) {
    if (!s.style) continue;
    const outline = [];
    const step = s.style === 'hedge' ? 1.7 : 2.6;
    if (s.t === 'r') {
      for (let x = s.x0; x <= s.x1; x += step) outline.push([x, s.z0, 0, -1], [x, s.z1, 0, 1]);
      for (let z = s.z0; z <= s.z1; z += step) outline.push([s.x0, z, -1, 0], [s.x1, z, 1, 0]);
    } else {
      const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
      for (let d = 0; d <= len; d += step) for (const k of [-1, 1]) outline.push([s.ax + dx * d / len + nx * k * s.w / 2, s.az + dz * d / len + nz * k * s.w / 2, nx * k, nz * k]);
    }
    for (const [px, pz, nx, nz] of outline) {
      const x = px + nx * .9 + rr(-.25, .25), z = pz + nz * .9 + rr(-.25, .25);
      if (W.inAny(x, z, -.55) || inBuilding(x, z) || tooClose(x, z, step * .55)) continue;
      placed.push([x, z]);
      const x2 = px + nx * rr(4, 8), z2 = pz + nz * rr(4, 8);
      const farOk = !W.inAny(x2, z2, -2.2) && !inBuilding(x2, z2, 2) && !tooClose(x2, z2, 2.6);
      if (s.style === 'hedge') {
        const h = rr(2.1, 3.0);
        F.bush(x, z, rr(1.05, 1.3), h, { roses: 15, leaves: 30, colors: R() < .18 ? WHITE : RED, size: .2 });
        if (farOk && R() < .5) { placed.push([x2, z2]); F.dark(x2, 2.6, z2, 1.3, 3.6, 1.3, 0x22182a); for (let i = 0; i < 16; i++) F.leaf(x2 + rr(-1.3, 1.3), rr(1.5, 6), z2 + rr(-1.3, 1.3), rr(.8, 1.4), null, 0x8a80a0); }
      } else if (s.style === 'tea') {
        F.bush(x, z, rr(1.1, 1.6), rr(1.4, 2.4), { roses: 9, leaves: 24, colors: pick([RED, PINK, WHITE]) });
        if (farOk) { placed.push([x2, z2]); F.twisted(x2, z2, rr(6, 10), { color: 0x2e1c2c, foliage: pick([0x8a9a80, 0xb06070, 0x9a7aa0]), leaves: 60, curl: .6 }); }
      } else if (s.style === 'mush') {
        const h = rr(1.1, 2.8); F.mushroom(x + nx * .5, z + nz * .5, h, h * rr(.5, .72), pick(MC));
        if (farOk) { placed.push([x2, z2]); const H = rr(6, 13); F.mushroom(x2, z2, H, H * rr(.42, .55), pick(MC), { spots: R() < .7 }); }
        for (let i = 0; i < 5; i++) F.leaf(x + rr(-1, 1), rr(.1, .7), z + rr(-1, 1), rr(.8, 1.5), null, 0x80c8c0);
      } else if (s.style === 'cat') {
        F.bush(x, z, rr(.9, 1.4), rr(.9, 2), { roses: 6, leaves: 22, colors: PINK });
        if (farOk) { placed.push([x2, z2]); F.twisted(x2, z2, rr(6, 11), { color: 0x321c38, foliage: pick([0xc070d0, 0x9a60c0, 0xd870a8]), leaves: 55, curl: rr(.8, 1.5) }); }
      } else {
        F.bush(x, z, rr(.9, 1.4), rr(1, 2.2), { roses: 6, leaves: 22, colors: pick([RED, PINK]) });
        if (farOk) { placed.push([x2, z2]); F.twisted(x2, z2, rr(5, 9), { color: 0x2a182a, foliage: 0x8a7a98, leaves: 45 }); }
      }
    }
  }

  /* ───────── 遠くの景色 ───────── */
  A.opt = { landmark: true, cast: false };
  for (const [x, z, h, r] of [[-70, -100, 30, 3], [-58, -130, 46, 4], [64, -110, 38, 3.4], [88, -70, 26, 3], [-105, -40, 34, 3.6], [118, -20, 30, 3], [-42, -150, 36, 3], [46, -148, 52, 4.4], [-130, 60, 40, 4], [130, 90, 34, 3.6], [30, 160, 42, 4], [-40, 165, 30, 3], [-86, -130, 24, 2.4], [96, -130, 26, 2.6]]) {
    A.tower(x, z, r, h, { spireH: r * 5, windows: true, color: 0xa894aa, warm: .7 });
    A.tower(x + r * 2.4, z + 2, r * .5, h * .62, { spireH: r * 3, windows: false, color: 0xa894aa });
    A.tower(x - r * 2.1, z - 1, r * .65, h * .78, { spireH: r * 3.4, windows: false, color: 0xa894aa });
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const x = s * (29 + i * 1.5), z = -20 - i * 11; A.arch(x, z, 7, 13 + i * 2.5, s * -.5, { color: 0xa890a8, depth: 1.2 }); }
    A.tower(s * 33, -30, 1.8, 20, { spireH: 11, warm: .9 }); A.tower(s * 25, -52, 2.2, 26, { spireH: 13, warm: .9 });
    A.tower(s * 7.5, -130, 2, 54, { spireH: 16, warm: .9, windows: true });
  }
  { // 遠景の巨大きのこ（傘だけの軽い形）
    const cap = lathe([[0, .92], [.34, .86], [.66, .66], [.9, .36], [1, .04], [.93, -.02], [.82, .06], [0, .14]], 28), stem = new THREE.CylinderGeometry(.1, .16, 1, 10);
    for (const [x, z, h, r] of [[-36, -54, 20, 10], [-48, -76, 27, 13], [38, -58, 23, 11], [52, -88, 30, 14], [-58, -52, 14, 8], [58, -46, 16, 9], [-30, -100, 36, 12], [34, -110, 32, 12]]) {
      A.add(cap, 'soft', mat4(x, h, z, rr(0, TAU), r), pick([0x5a2a5c, 0x6a3060, 0x4a2858]));
      A.add(stem, 'soft', mat4(x, h / 2, z, 0, r * .9, h, r * .9), 0x8a7090);
      for (let i = 0; i < 16; i++) { const a = rr(0, TAU), t = rr(.2, .85), cr = t * r, cy = h + (.92 - t * t * .62) * r; A.add(new THREE.SphereGeometry(r * rr(.035, .08), 8, 6).scale(1, .45, 1), i % 4 ? 'soft' : 'glowP', mat4(x + Math.cos(a) * cr, cy, z + Math.sin(a) * cr), i % 4 ? 0xd8b8d8 : 0x9a6a9a); }
    }
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * TAU, d = rr(196, 215), x = Math.cos(a) * d, z = Math.sin(a) * d - 10;
      // なだらかな丘（尖った円すいはピラミッドに見えるので、丸くゆがめる）
      const g = new THREE.SphereGeometry(1, 28, 8, 0, TAU, 0, Math.PI / 2), p = g.attributes.position, k = rr(0, TAU);
      for (let v = 0; v < p.count; v++) { const t = Math.atan2(p.getZ(v), p.getX(v)), y = p.getY(v), m = 1 + .2 * Math.sin(3 * t + k) + .11 * Math.sin(7 * t + 2 * k); p.setXYZ(v, p.getX(v) * m, y * y * (1 + .28 * Math.sin(5 * t + k) * (1 - y)) + y * .12, p.getZ(v) * m); }
      g.computeVertexNormals();
      A.add(g, 'matte', mat4(x, -1, z, rr(0, TAU), 1).multiply(new THREE.Matrix4().makeScale(rr(22, 34), rr(11, 20), rr(22, 34))), 0x342440);
    }
  }
  return out;
}
