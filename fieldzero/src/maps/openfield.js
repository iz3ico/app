// OPEN FIELD:起伏のある草地の競技場。空気式の遮蔽物、木の砦と見張り台、観客席、遠くの山。
import * as THREE from 'three';
import { World, Nav } from '../core/physics.js';
import { pbr, std } from '../core/assets.js';
import { rng, fbm2, smooth } from '../core/util.js';
import { Kit, uvm, sign, FONT } from '../world/kit.js';
import { terrain } from '../world/terrain.js';
import { vegMaterials, broadleaf, conifer, bush, grassClump, Scatter, windU } from '../world/veg.js';
import { weatherEnv, setupOutdoor, dustMotes, rainFall, setWet, flag, propMaterials, barricade, sandbags, logStack, pallets, tires, baseCamp, netFence, mergeStatic } from '../world/common.js';
import { Human, randomLook, initHumans } from '../chars/human.js';

const HX = 30, HZ = 40;
const L = (r, g, b) => new THREE.Color().setRGB(r, g, b);
// 場内はゆるい起伏、遠くは山
const height = (x, z) => {
  const out = Math.max(Math.abs(x) - HX - 16, Math.abs(z) - HZ - 14, 0);
  const inner = (fbm2(x * 0.055 + 4, z * 0.055 + 9, 3) - 0.5) * 1.5 * smooth(32, 24, Math.abs(z)) * smooth(29, 22, Math.abs(x));
  const d = Math.hypot(x, z);
  return inner + smooth(0, 26, out) * 1.4 * fbm2(x * 0.04, z * 0.04, 3) + smooth(105, 165, d) * (8 + 34 * fbm2(x * 0.018 + 3, z * 0.018, 4) ** 1.6);
};

export async function build(ctx) {
  const { weather = 'clear' } = ctx, hi = ctx.quality === 'high';
  await initHumans();
  const [V, P, grass, soil, concrete] = await Promise.all([vegMaterials(), propMaterials(), pbr('grass'), pbr('soil'), pbr('concrete')]);
  const env = weatherEnv(weather, weather === 'clear' ? {
    sunDir: new THREE.Vector3(0.45, 0.66, 0.36).normalize(), sunColor: L(1.0, 0.92, 0.78), sunI: 4.6, envI: 0.85, hemiI: 0.62, zenith: L(0.09, 0.24, 0.62), horizon: L(0.6, 0.73, 0.88),
    fogColor: L(0.45, 0.57, 0.68), fogDensity: 0.0045, cloud: 0.5, exposure: 1.02, rays: 0.6,
  } : {});
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const out = setupOutdoor(ctx, scene, env, 54);
  const rain = weather === 'rain'; setWet(rain ? 1 : 0); windU.strength.value = rain ? 2.0 : 1.35;
  const world = new World({ minX: -HX, maxX: HX, minZ: -HZ, maxZ: HZ }); world.height = height;
  const r = rng(424);
  const kit = new Kit({ grime: 0.32, chunk: 24 }); kit.heightAt = height;

  const paths = (x, z) => Math.min(Math.abs(x - Math.sin(z * 0.11) * 4), Math.abs(x - 17 - Math.sin(z * 0.17) * 2), Math.abs(x + 17 - Math.sin(z * 0.17 + 3) * 2), Math.abs(z - Math.sin(x * 0.13) * 2));
  root.add(terrain({
    size: 380, seg: hi ? 300 : 220, height, sets: [grass, soil, grass], scales: [2.3, 2.6, 17],
    tints: [[0.86, 0.98, 0.56], [1.05, 0.94, 0.76], [0.62, 0.8, 0.42]],
    weights: (x, z) => {
      const d = Math.hypot(x, z);
      if (d > 95) return [0.15, 0, 0.85];
      const path = (1 - smooth(0.5, 1.8, paths(x, z) + (fbm2(x * 0.5, z * 0.5, 2) - 0.5) * 1.6)) * (Math.abs(x) < HX && Math.abs(z) < HZ ? 1 : 0);
      const bare = smooth(0.62, 0.72, fbm2(x * 0.11 + 2, z * 0.11, 3));
      const s = Math.min(1, path + bare);
      const far = fbm2(x * 0.07, z * 0.07 + 5, 3);
      return [(1 - s) * (1 - far * 0.6), s, (1 - s) * far * 0.6];
    },
  }));

  const at = (x, z) => height(x, z);
  // ---- 空気式の競技用バンカー ----
  const vinyl = color => new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.02 });
  const VN = [vinyl(0x9b2f27), vinyl(0x23508f), vinyl(0xc9c4b4), vinyl(0x2f6b4a), vinyl(0xc58a22)].map(m => uvm(m, 1));
  const band = uvm(vinyl(0x17191b), 1);
  const put = (geo, mat, x, y, z, o = {}) => { kit.add(geo, mat, x, y, z, { grime: 0.25, ...o }); geo.dispose(); };
  const ropes = (x, z, rad, h) => { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.6, px = x + Math.cos(a) * (rad + 0.55), pz = z + Math.sin(a) * (rad + 0.55); kit.rod(P.dark, [x + Math.cos(a) * rad * 0.85, at(x, z) + h * 0.72, z + Math.sin(a) * rad * 0.85], [px, at(px, pz) + 0.03, pz], 0.008, 4); kit.cyl(P.steel, px, at(px, pz) - 0.02, pz, 0.025, 0.02, 0.1, { seg: 6 }); } };
  const drum = (x, z, rad, h, c) => {
    const y = at(x, z);
    const pts = [new THREE.Vector2(0.01, 0), new THREE.Vector2(rad * 0.93, 0), new THREE.Vector2(rad * 1.03, 0.12)];
    for (let i = 1; i <= 6; i++) pts.push(new THREE.Vector2(rad * (1 + 0.04 * Math.sin(i / 7 * Math.PI)), 0.12 + (h - rad * 0.55 - 0.12) * i / 6));
    for (let i = 1; i <= 7; i++) { const a = i / 7 * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0.01, rad * Math.cos(a)), h - rad * 0.55 + rad * 0.55 * Math.sin(a))); }
    put(new THREE.LatheGeometry(pts, 40), VN[c], x, y - 0.03, z);
    for (const hh of [0.16, h * 0.55]) put(new THREE.TorusGeometry(rad * 1.035, 0.022, 8, 40).rotateX(Math.PI / 2), band, x, y + hh, z);
    ropes(x, z, rad, h); world.cyl(x, z, rad, y - 0.3, y + h);
  };
  const tube = (x, z, ry, len, rad, c) => {
    const y = at(x, z), ux = Math.cos(ry), uz = -Math.sin(ry);
    put(new THREE.CapsuleGeometry(rad, len - rad * 2, 10, 28).rotateZ(Math.PI / 2), VN[c], x, y + rad * 0.93, z, { ry });
    for (let q = -len / 2 + rad * 1.2; q <= len / 2 - rad; q += 0.9) put(new THREE.TorusGeometry(rad * 1.01, 0.018, 8, 32).rotateY(Math.PI / 2), band, x + ux * q, y + rad * 0.93, z + uz * q, { ry });
    world.box(x, z, len, rad * 1.8, y - 0.3, y + rad * 1.93, ry);
  };
  const dorito = (x, z, ry, w, h, c) => {
    const y = at(x, z);
    const g = new THREE.CylinderGeometry(0.12, w * 0.62, h, 3, 8); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + h / 2) / h, b = 1 + 0.09 * Math.sin(t * Math.PI); p.setX(i, p.getX(i) * b); p.setZ(i, p.getZ(i) * b); }
    g.computeVertexNormals();
    put(g, VN[c], x, y + h / 2 - 0.03, z, { ry });
    for (let k = 0; k < 3; k++) { const a = ry + k * Math.PI * 2 / 3, R = w * 0.62; kit.rod(band, [x + Math.sin(a) * R, y, z + Math.cos(a) * R], [x + Math.sin(a) * 0.12, y + h - 0.03, z + Math.cos(a) * 0.12], 0.04, 8); }
    put(new THREE.SphereGeometry(0.14, 18, 12), VN[c], x, y + h - 0.05, z);
    ropes(x, z, w * 0.4, h); world.cyl(x, z, w * 0.44, y - 0.3, y + h);
  };
  const cross = (x, z, ry, len, rad, c) => {
    const y = at(x, z);
    for (const s of [-1, 1]) {
      const a = ry + s * Math.PI / 4;
      put(new THREE.CapsuleGeometry(rad, len - rad * 2, 10, 28).rotateZ(Math.PI / 2), VN[c], x, y + rad * 0.95 + (s > 0 ? rad * 0.25 : 0), z, { ry: a });
      world.box(x, z, len, rad * 1.7, y - 0.3, y + rad * 2.3, a);
    }
    put(new THREE.CapsuleGeometry(rad * 0.85, 0.55, 8, 24), VN[2], x, y + rad * 1.9, z);
  };
  const tyres = new THREE.Group(); root.add(tyres);
  // 赤側(+z)と青側(-z)は点対称
  const sym = fn => { fn(1, 0); fn(-1, 1); };
  sym((k, c) => {
    drum(-5.5 * k, 26 * k, 0.72, 1.75, c); drum(5.5 * k, 26 * k, 0.72, 1.75, c);
    tube(0, 21 * k, 0, 3.6, 0.55, 2);
    dorito(-12 * k, 19 * k, 0.3, 1.9, 1.9, c); dorito(12.5 * k, 20 * k, 1.1, 1.6, 1.6, 4);
    cross(-4 * k, 12.5 * k, 0, 2.6, 0.38, 3);
    drum(7 * k, 12 * k, 0.55, 1.5, 4);
    tube(-19 * k, 9 * k, Math.PI / 2, 5.4, 0.44, c);
    dorito(1.5 * k, 6.5 * k, 0.6, 1.7, 1.75, c);
    drum(15 * k, 8 * k, 0.85, 2.0, 2);
    tube(-9.5 * k, 3 * k, 0.55, 3.2, 0.5, 4);
    sandbags(kit, world, P, 10 * k, 3.5 * k, 0.2, 2.8, 5, 5, at(10 * k, 3.5 * k));
    barricade(kit, world, P, 21 * k, 17 * k, -0.35, 2.6, 1.35, 3, at(21 * k, 17 * k));
    barricade(kit, world, P, -22 * k, 25 * k, 0.5, 2.2, 1.3, 9, at(-22 * k, 25 * k));
    logStack(kit, world, P, V.wood, 24 * k, 4 * k, Math.PI / 2 + 0.15, 3.0, 5, at(24 * k, 4 * k));
    pallets(kit, world, P, -14 * k, 29 * k, 0.4, 8, 14, at(-14 * k, 29 * k));
    tires(tyres, world, P, 17 * k, 29 * k, 5, at(17 * k, 29 * k)); tires(tyres, world, P, -10 * k, 30.5 * k, 4, at(-10 * k, 30.5 * k));
  });

  mergeStatic(tyres);
  // ---- 中央の木の砦 ----
  {
    const fort = (x, z, ry, k) => {
      for (const s of [-1, 1]) barricade(kit, world, P, x + s * 2.4, z, ry, 1.9, 1.5, 40 + k + s, at(x + s * 2.4, z));
    };
    fort(0, 2.4, 0, 1); fort(0, -2.4, Math.PI, 5);
    for (const s of [-1, 1]) barricade(kit, world, P, s * 4.6, 0, Math.PI / 2 * s, 2.6, 1.5, 60 + s, at(s * 4.6, 0));
  }
  // 見張り台(飾り。下は通り抜けられる)
  const tower = (x, z, team) => {
    const y = at(x, z), H = 3.1;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { kit.box(P.woodDark, x + sx * 1.25, y - 0.2, z + sz * 1.25, 0.18, H + 2.5, 0.18, { bevel: 0.02 }); world.box(x + sx * 1.25, z + sz * 1.25, 0.2, 0.2, y - 0.3, y + H); }
    for (let i = 0; i < 13; i++) kit.box(P.wood, x - 1.3 + i * 0.217, y + H, z, 0.2, 0.06, 2.8, { bevel: 0.006 });
    for (const s of [-1, 1]) for (const hh of [0.45, 0.95]) { kit.box(P.wood, x, y + H + hh, z + s * 1.25, 2.6, 0.12, 0.05); kit.box(P.wood, x + s * 1.25, y + H + hh, z, 0.05, 0.12, 2.6); }
    for (const s of [-1, 1]) { kit.rod(P.woodDark, [x - 1.25, y + 0.2, z + s * 1.25], [x + 1.25, y + H - 0.1, z + s * 1.25], 0.05, 6); kit.rod(P.woodDark, [x + 1.25, y + 0.2, z + s * 1.25], [x - 1.25, y + H - 0.1, z + s * 1.25], 0.05, 6); }
    for (const s of [-1, 1]) kit.box(P.corr, x + s * 0.76, y + H + 2.34, z, 1.66, 0.04, 3.1, { rz: -s * 0.36, grime: 0 });
    for (let i = 0; i < 10; i++) kit.box(P.wood, x, y + i * 0.31 + 0.2, z + 1.95 - i * 0.065, 0.55, 0.05, 0.09);
    for (const s of [-1, 1]) kit.rod(P.woodDark, [x + s * 0.3, y, z + 2.02], [x + s * 0.3, y + H + 0.1, z + 1.34], 0.035, 6);
    const fl = flag(team === 0 ? 0x9b2f27 : 0x23508f, 'FZ'); fl.position.set(x + 1.25, y + H + 0.6, z - 1.25); root.add(fl);
  };
  tower(-25, 14, 0); tower(25, -14, 1);

  netFence(root, kit, world, P, -HX - 0.4, -HZ - 0.4, HX + 0.4, HZ + 0.4, 4.0, height);
  baseCamp(root, kit, world, P, 0, 0, 36, 1, at(0, 36)); baseCamp(root, kit, world, P, 1, 0, -36, -1, at(0, -36));

  // ---- 観客席と観客(ネットの外) ----
  const spectators = [];
  for (const s of [-1, 1]) {
    const x0 = s * (HX + 3.4), gy = at(x0 + s * 1.4, 0);
    for (let row = 0; row < 3; row++) {
      const x = x0 + s * row * 0.95, sy = gy + 0.45 + row * 0.42;
      kit.box(P.wood, x, sy - 0.07, 0, 0.42, 0.07, 18, { bevel: 0.012 });
      kit.box(P.steel, x - s * 0.42, sy - 0.45, 0, 0.45, 0.04, 18);
      for (let z = -9; z <= 9; z += 3) { kit.box(P.steel, x, gy - 0.3, z, 0.07, sy - gy + 0.23, 0.07); }
    }
    for (let z = -9; z <= 9; z += 6) { kit.rod(P.steel, [x0 + s * 2.7, gy - 0.2, z], [x0 + s * 2.7, gy + 3.9, z], 0.05, 8); kit.rod(P.steel, [x0 - s * 0.7, gy - 0.2, z], [x0 - s * 0.7, gy + 3.2, z], 0.05, 8); }
    kit.box(P.canvas, x0 + s * 1.0, gy + 3.5, 0, 3.9, 0.04, 18.6, { rz: s * 0.2, grime: 0 });
    for (let i = 0; i < (hi ? 6 : 3); i++) {
      const row = i % 3, z = -7.4 + i * 2.9 + r.range(-0.4, 0.4);
      const h = new Human(randomLook(300 + i * 7 + (s > 0 ? 50 : 0)), { team: -1, marker: false, shadow: false });
      h.group.position.set(x0 + s * row * 0.95, gy + row * 0.42, z); h.group.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      root.add(h.group); spectators.push({ h, t: i * 1.7 + s });
    }
  }
  // 横断幕
  const banner = (text, x, y, z, ry, w, bg) => sign(root, w, 0.9, x, y, z, ry, (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(0, H - 12, W, 4);
    c.font = `800 ${H * 0.5}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H * 0.48);
  });
  banner('FIELD ZERO — OPEN FIELD', 0, at(0, -40) + 2.2, -HZ - 0.3, 0, 12, '#16181b');
  banner('FAIR PLAY · SAFETY FIRST', 0, at(0, 40) + 2.2, HZ + 0.3, Math.PI, 11, '#1d2a3a');
  for (const s of [-1, 1]) banner('ゴーグルは場内で外さない', s * (HX + 0.3), at(s * HX, 24) + 1.6, 24, -s * Math.PI / 2, 7.5, '#2a2d31');
  // 運営テント(遠景)
  for (const [x, z] of [[-42, -26], [-43, -16], [42, 28]]) {
    const y = at(x, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.cyl(P.steel, x + sx * 2, y, z + sz * 2, 0.04, 0.04, 2.3);
    kit.cyl(P.canvas, x, y + 2.3, z, 0.05, 3.1, 1.1, { seg: 4, ry: Math.PI / 4, grime: 0 });
    kit.box(P.wood, x, y + 0.75, z, 2.4, 0.06, 0.8);
  }
  kit.build(root);

  // ---- 草木 ----
  const sc = new Scatter(24), gsc = new Scatter(9);
  const trees = [broadleaf(91), broadleaf(93), conifer(95), broadleaf(97, 0.25), conifer(99, 0.3)];
  const tree = (x, z, k, s, solid = true, cast = true) => { const ry = r.range(0, 6), o = { cast }; sc.add('w' + k, trees[k].wood, V.wood, x, height(x, z) - 0.08, z, ry, s, o); sc.add('l' + k, trees[k].leaves, V.leaf, x, height(x, z) - 0.08, z, ry, s, { depth: V.leafDepth, cast }); if (solid) world.cyl(x, z, trees[k].radius * s, height(x, z) - 1, height(x, z) + 6); };
  for (const [x, z] of [[-26, -8], [26, 8], [-10, -15], [10, 15], [-26, -30], [26, 30], [22, -34], [-22, 34]]) tree(x, z, r.int(0, 1), r.range(0.75, 1.0));
  const clear = (x, z) => Math.abs(x) < HX + 14 && Math.abs(z) < HZ + 8;
  for (let i = 0; i < (hi ? 230 : 110); i++) { const a = r() * 6.283, d = r.range(52, 88); const x = Math.cos(a) * d, z = Math.sin(a) * d; if (!clear(x, z)) tree(x, z, r() < 0.5 ? 3 : 4, r.range(0.9, 1.5), false, false); }
  for (let i = 0; i < (hi ? 420 : 160); i++) { const a = r() * 6.283, d = r.range(90, 150); tree(Math.cos(a) * d, Math.sin(a) * d, 4, r.range(1.2, 2.2), false, false); }
  const bs = [bush(41), bush(47)];
  for (let i = 0; i < (hi ? 140 : 60); i++) {
    const s = r() < 0.5 ? -1 : 1, side = r() < 0.5;
    const x = side ? s * r.range(HX - 1, HX + 2) : r.range(-HX, HX), z = side ? r.range(-HZ, HZ) : s * r.range(HZ - 1, HZ + 3);
    if (Math.abs(x) < 6 && Math.abs(z) > 31) continue;
    sc.add('b', bs[r.int(0, 1)], V.leaf, x, height(x, z) - 0.05, z, r.range(0, 6), r.range(0.5, 1.2), { depth: V.leafDepth, cast: hi, range: 75 });
  }
  const gc = [grassClump(21), grassClump(22, true)];
  for (let i = 0; i < (hi ? 11000 : 3800); i++) {
    const x = r.range(-HX - 8, HX + 8), z = r.range(-HZ - 8, HZ + 8);
    if (paths(x, z) < 1.3 && r() < 0.9) continue;
    const dry = fbm2(x * 0.09, z * 0.09, 3) > 0.55 ? 1 : 0;
    gsc.add('g' + dry, gc[dry], V.grass, x, height(x, z) - 0.02, z, r.range(0, 6), r.range(0.4, 1.05), { cast: false, range: hi ? 38 : 25 });
  }
  sc.build(root); gsc.build(root);

  const fx = [rain ? rainFall(hi ? 3200 : 1500) : dustMotes(hi ? 300 : 120, 0xfff2cc, 0.008, 16, 0.22)];
  fx.forEach(o => root.add(o));

  const nav = new Nav(world, 1.0);
  const spawnLine = (z, ry) => [-6, -3.6, -1.2, 1.2, 3.6, 6, -4.8, 4.8].map(x => ({ x, z, ry }));
  const cover = [];
  for (const [x, z] of [[-5.5, 27.2], [5.5, 27.2], [0, 22], [-12, 20.6], [12.5, 21.3], [-4, 13.8], [7, 13], [-19.8, 9], [1.5, 7.8], [15, 9.4], [-9.5, 4.2], [10, 4.4], [21, 18], [24.8, 4], [-2.4, 3.3], [2.4, 3.3]]) { cover.push({ x, z }); cover.push({ x: -x, z: -z }); }
  return {
    id: 'openfield', scene, root, world, nav, env, out, audio: 'open', rain, indoor: false,
    spawns: [spawnLine(34.5, 0), spawnLine(-34.5, Math.PI)], bases: [{ x: 0, z: 35 }, { x: 0, z: -35 }], flag: { x: 0, z: 0 }, cover,
    targets: [[0, 16], [-8, 10], [9, 6], [-17, 2], [18, -2], [3, -11], [-6, -20], [13, -26], [-22, -12], [6, 25]],
    surface: (x, y, z) => paths(x, z) < 1.2 ? 'dirt' : 'grass',
    update(dt, t, cam) {
      windU.time.value = t; out.sky.userData.uniforms.time.value = t; sc.update(cam); gsc.update(cam); for (const o of fx) o.userData.update(dt, t);
      for (const s of spectators) { s.h.animate(dt, 0, { sit: true }); if (s.h.bones.head) s.h.bones.head.rotation.y = Math.sin(t * 0.23 + s.t) * 0.55; }
    },
    overview: { pos: new THREE.Vector3(14, 8, 30), look: new THREE.Vector3(-4, 1, 0) },
  };
}
