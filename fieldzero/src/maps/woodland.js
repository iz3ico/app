// WOODLAND:森のフィールド。中央の見張り台と旗、左の沢、中央の遮蔽物、右の密林の小道。
import * as THREE from 'three';
import { World, Nav } from '../core/physics.js';
import { pbr, model } from '../core/assets.js';
import { rng, fbm2, smooth, clamp } from '../core/util.js';
import { Kit } from '../world/kit.js';
import { terrain } from '../world/terrain.js';
import { vegMaterials, broadleaf, conifer, bush, grassClump, leafLitter, limb, Scatter, windU } from '../world/veg.js';
import { weatherEnv, setupOutdoor, dustMotes, rainFall, setWet, propMaterials, barricade, sandbags, logStack, pallets, tires, baseCamp, netFence, flag } from '../world/common.js';

const HX = 28, HZ = 36;
const PATHS = [
  [[-4, 30], [-18, 18], [-19, 0], [-16, -16], [-4, -30]],
  [[0, 30], [2, 14], [0, 0], [-2, -14], [0, -30]],
  [[4, 30], [17, 17], [20, -2], [15, -18], [4, -30]],
];
function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
function pathDist(x, z) {
  let d = 1e9; for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segDist(x, z, p[i], p[i + 1]));
  return d;
}
const creekX = z => -12.5 + Math.sin(z * 0.11) * 2.2;

export function woodHeight(x, z) {
  let h = (fbm2(x * 0.055 + 3, z * 0.055 + 8, 3) - 0.5) * 2.2;
  const flat = Math.max(smooth(24, 31, Math.abs(z)) * (1 - smooth(9, 16, Math.abs(x))), 1 - smooth(5, 12, Math.hypot(x, z)));
  h *= 1 - flat;
  const cd = Math.abs(x - creekX(z));
  h -= 0.5 * (1 - smooth(0.5, 2.2, cd)) * (1 - smooth(22, 29, Math.abs(z))) * (1 - smooth(4, 9, Math.hypot(x, z)));
  const out = Math.max(Math.abs(x) - HX - 4, Math.abs(z) - HZ - 4, 0);
  h += smooth(0, 30, out) * (2 + 5 * fbm2(x * 0.03, z * 0.03, 3));
  return h;
}

export async function build(ctx) {
  const { quality, weather = 'clear' } = ctx, hi = quality === 'high';
  const [V, P, soil, grass, rocksS, trunkS, fernS, barrelsS, crateS] = await Promise.all([
    vegMaterials(), propMaterials(), pbr('soil'), pbr('grass'), model('rocks'), model('trunk'), model('fern'), model('barrels'), model('crate')]);
  const scene = new THREE.Scene();
  const env = weatherEnv(weather, weather === 'clear' ? { sunDir: new THREE.Vector3(0.55, 0.62, 0.36).normalize(), fogColor: new THREE.Color().setRGB(0.3, 0.42, 0.42), fogDensity: 0.011, fogSun: new THREE.Color().setRGB(1.0, 0.78, 0.45), rays: 1.1, exposure: 1.12, sunI: 4.6, envI: 0.9, hemiI: 0.7 } : {});
  const out = setupOutdoor(ctx, scene, env, 48);
  const rain = weather === 'rain';
  setWet(rain ? 1 : 0); windU.strength.value = rain ? 1.8 : weather === 'overcast' ? 1.3 : 1;

  const world = new World({ minX: -HX, maxX: HX, minZ: -HZ, maxZ: HZ });
  world.height = woodHeight;
  const H = woodHeight;
  const root = new THREE.Group(); scene.add(root);

  root.add(terrain({
    size: 180, seg: hi ? 200 : 130, height: H, sets: [soil, grass, soil], scales: [2.4, 2.1, 3.1],
    tints: [[1.05, 0.98, 0.9], [0.78, 0.92, 0.62], [0.55, 0.62, 0.34]],
    weights: (x, z) => {
      const pd = pathDist(x, z), path = 1 - smooth(0.7, 2.1, pd + (fbm2(x * 0.5, z * 0.5, 3) - 0.5) * 2);
      const base = (smooth(26, 30, Math.abs(z)) * (1 - smooth(5, 9, Math.abs(x))));
      const ct = 1 - smooth(4, 8, Math.hypot(x, z));
      const creek = 1 - smooth(0.6, 1.8, Math.abs(x - creekX(z)));
      const dirt = clamp(Math.max(path, base * 0.8, ct * 0.85, creek), 0, 1);
      const g = clamp((fbm2(x * 0.09 + 40, z * 0.09, 3) - 0.42) * 4, 0, 1);
      return [dirt + 0.02, (1 - dirt) * g, (1 - dirt) * (1 - g)];
    },
  }));

  // ---- 樹木 ----
  const r = rng(2024);
  const near = [broadleaf(11), broadleaf(23), broadleaf(37), conifer(5), conifer(17)];
  const far = [broadleaf(41, 0.22), broadleaf(53, 0.22), conifer(29, 0.3)];
  const sc = new Scatter(26);
  const treeAt = [];
  const addTree = (set, i, x, z, s, inner) => {
    const t = set[i], y = H(x, z) - 0.05, ry = r.range(0, 6.28), tint = r.range(0.82, 1.08);
    sc.add((inner ? 'tw' : 'fw') + i, t.wood, V.wood, x, y, z, ry, s, { tint, cast: true });
    sc.add((inner ? 'tl' : 'fl') + i, t.leaves, V.leaf, x, y, z, ry, s, { tint, cast: true, depth: V.leafDepth, receive: inner });
  };
  const COVERS_HALF = [
    ['b', -4, 17, 0.08, 2.8], ['s', 5.5, 20.5, -0.22], ['l', -8.5, 10, 0.9], ['b', 11, 11.5, -0.5, 2.4], ['p', -21, 21, 0.4, 3], ['t', 16, 24, 4],
    ['b', -22, 6, 1.45, 2.2], ['l', 23, 8, 1.35], ['s', -4.5, 7, 0.35], ['b', 5, 6.5, -0.25, 2.0], ['br', 9.5, 24], ['cr', -9, 24], ['s', 20, 13.5, 1.2], ['b', -15, 18, -0.9, 1.8],
  ];
  const covers = [];
  for (const c of COVERS_HALF) { covers.push(c); const m = [...c]; m[1] = -c[1]; m[2] = -c[2]; if (typeof c[3] === 'number' && c[0] !== 't') m[3] = c[3]; covers.push(m); }
  const nearCover = (x, z, d) => covers.some(c => Math.hypot(x - c[1], z - c[2]) < d);

  for (let gz = -HZ + 1.5; gz < HZ - 1; gz += 4.3) for (let gx = -HX + 1.5; gx < HX - 1; gx += 4.3) {
    const x = gx + r.range(-1.5, 1.5), z = gz + r.range(-1.5, 1.5);
    if (pathDist(x, z) < 2.2 || Math.hypot(x, z) < 10 || (Math.abs(z) > 24 && Math.abs(x) < 11) || nearCover(x, z, 2.4) || Math.abs(x - creekX(z)) < 1.6) continue;
    const d = fbm2(x * 0.08 + 9, z * 0.08 + 2, 2);
    if (r() > 0.25 + d * 0.75 + (x > 8 ? 0.25 : 0)) continue;
    const i = r() < (x > 6 ? 0.55 : 0.25) ? r.int(3, 4) : r.int(0, 2);
    const s = r.range(0.82, 1.18);
    addTree(near, i, x, z, s, true);
    world.cyl(x, z, near[i].radius * s * 1.05, H(x, z) - 1, H(x, z) + 6);
    treeAt.push([x, z]);
  }
  // 外周の森
  for (let gz = -HZ - 30; gz <= HZ + 30; gz += hi ? 5.2 : 6.8) for (let gx = -HX - 30; gx <= HX + 30; gx += hi ? 5.2 : 6.8) {
    const x = gx + r.range(-1.8, 1.8), z = gz + r.range(-1.8, 1.8);
    const o = Math.max(Math.abs(x) - HX, Math.abs(z) - HZ);
    if (o < 1.5) continue;
    if (o < 7 && r() < 0.55) addTree(near, r.int(0, 4), x, z, r.range(0.85, 1.15), false);
    else addTree(far, r.int(0, 2), x, z, r.range(1.0, 1.45), false);
  }

  // ---- 低木・シダ・草・落ち葉 ----
  const bushes = [bush(3), bush(9), bush(21)];
  const place = (n, fn) => { for (let i = 0, k = 0; i < n * 3 && k < n; i++) if (fn(r.range(-HX - 6, HX + 6), r.range(-HZ - 6, HZ + 6))) k++; };
  place(hi ? 330 : 180, (x, z) => {
    if (pathDist(x, z) < 1.7 || Math.hypot(x, z) < 7 || (Math.abs(z) > 27 && Math.abs(x) < 8) || nearCover(x, z, 1.8)) return false;
    const s = r.range(0.7, 1.5);
    sc.add('bush', bushes[r.int(0, 2)], V.leaf, x, H(x, z) - 0.03, z, r.range(0, 6.28), s, { tint: r.range(0.8, 1.1), depth: V.leafDepth, range: 75, cast: hi });
    return true;
  });
  const ferns = []; fernS.traverse(o => { if (o.isMesh) ferns.push(o); });
  const fernMat = ferns[0].material; fernMat.side = THREE.DoubleSide; fernMat.alphaTest = 0.4; fernMat.transparent = false; fernMat.color.setRGB(1.05, 1.15, 0.9);
  const fernG = ferns.map(o => { const g = o.geometry.clone(); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, 0, -c.z); g.userData.keep = false; return g; });
  place(hi ? 520 : 240, (x, z) => {
    if (pathDist(x, z) < 1.5 || fbm2(x * 0.16 + 70, z * 0.16, 2) < 0.48) return false;
    sc.add('fern' + r.int(0, 1), fernG[r.int(0, fernG.length - 1)], fernMat, x, H(x, z) - 0.03, z, r.range(0, 6.28), r.range(0.55, 1.15), { cast: false, range: 42 });
    return true;
  });
  const gc = [grassClump(1), grassClump(2), grassClump(3, true)];
  const gsc = new Scatter(9);
  place(hi ? 9800 : 3600, (x, z) => {
    const pd = pathDist(x, z); if (pd < 1.0 || (Math.hypot(x, z) < 6 && r() < 0.85)) return false;
    const g = fbm2(x * 0.09 + 40, z * 0.09, 3); if (r() > (g - 0.3) * 2.4 && r() > 0.12) return false;
    const dry = r() < 0.16 || pd < 1.8;
    gsc.add(dry ? 'gd' : 'g', gc[dry ? 2 : r.int(0, 1)], V.grass, x, H(x, z), z, r.range(0, 6.28), r.range(0.6, 1.25) * (pd < 1.8 ? 0.7 : 1), { cast: false, range: hi ? 34 : 24 });
    return true;
  });
  const lit = [leafLitter(4), leafLitter(8)];
  place(hi ? 1100 : 500, (x, z) => {
    const e = 0.35, tx = Math.atan2(H(x, z - e) - H(x, z + e), 2 * e), tz = Math.atan2(H(x + e, z) - H(x - e, z), 2 * e);
    gsc.add('lit', lit[r.int(0, 1)], V.litter, x, H(x, z), z, r.range(0, 6.28), r.range(0.8, 1.4), { rx: tx, rz: tz, cast: false, range: hi ? 30 : 20 });
    return true;
  });

  // ---- 岩・倒木 ----
  const rocks = []; rocksS.traverse(o => { if (o.isMesh) rocks.push(o); });
  const rockInfo = rocks.map(o => { const g = o.geometry.clone(); g.computeBoundingBox(); const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3()); g.translate(-c.x, -bb.min.y, -c.z); g.userData.keep = false; const s = bb.getSize(new THREE.Vector3()); return { g, mat: o.material, w: Math.max(s.x, s.z), h: s.y }; });
  const rock = (x, z, s, i, solid = true) => {
    const k = rockInfo[i ?? r.int(0, rockInfo.length - 1)];
    sc.add('rock' + rockInfo.indexOf(k), k.g, k.mat, x, H(x, z) - k.h * s * 0.18, z, r.range(0, 6.28), s, { cast: true });
    if (solid && k.h * s > 0.45) world.cyl(x, z, k.w * s * 0.38, H(x, z) - 1, H(x, z) + k.h * s * 0.72);
  };
  for (const [x, z, s] of [[3, 11, 0.62], [-17, 12, 0.7], [15, 4, 0.55], [-9, 1, 0.5], [24, -1, 0.75], [9, 16, 0.4]]) { rock(x, z, s); rock(x + 1.1, z + 0.5, s * 0.55); rock(-x, -z, s); rock(-x - 1.1, -z - 0.5, s * 0.55); }
  for (let z = -26; z < 27; z += 1.6) for (const side of [-1, 1]) if (r() < 0.6 && Math.hypot(creekX(z), z) > 7) rock(creekX(z) + side * r.range(0.9, 1.7), z + r.range(-0.7, 0.7), r.range(0.1, 0.24), null, false);
  place(60, (x, z) => { if (pathDist(x, z) < 1.4) return false; rock(x, z, r.range(0.07, 0.2), null, false); return true; });
  let trunkMesh; trunkS.traverse(o => { if (o.isMesh) trunkMesh = o; });
  const tg = trunkMesh.geometry.clone(); tg.computeBoundingBox(); { const c = tg.boundingBox.getCenter(new THREE.Vector3()); tg.translate(-c.x, -tg.boundingBox.min.y, -c.z); tg.userData.keep = false; }
  for (const [x, z, a, s] of [[8, 1.5, 1.1, 1], [-17, 27, 0.2, 0.9], [13, 20, -0.7, 0.85], [-24, -3, 1.7, 1], [6, 13, 2.4, 0.7]]) for (const m of [1, -1]) {
    sc.add('trunk', tg, trunkMesh.material, x * m, H(x * m, z * m) - 0.18, z * m, a, s, { cast: true });
    world.box(x * m, z * m, 3.8 * s, 0.75 * s, H(x * m, z * m) - 0.5, H(x * m, z * m) + 0.68 * s, a);
  }

  // ---- 遮蔽物 ----
  const kit = new Kit({ grime: 0.45 }); kit.heightAt = H;
  const barkStack = new THREE.MeshStandardMaterial({ map: V.wood.map, normalMap: V.wood.normalMap, roughness: 1 }); barkStack.userData.uvScale = 0.9;
  const barrelMeshes = []; barrelsS.traverse(o => { if (o.isMesh && /barrel0/.test(o.name)) barrelMeshes.push(o); });
  const crateMeshes = []; crateS.traverse(o => { if (o.isMesh) crateMeshes.push(o); });
  const barrel = (x, z, k) => {
    const o = barrelMeshes[k % barrelMeshes.length], g = o.geometry.clone(); g.userData = {}; g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -g.boundingBox.min.y, -c.z);
    const m = new THREE.Mesh(g, o.material); m.position.set(x, H(x, z) - 0.02, z); m.rotation.y = k; m.castShadow = m.receiveShadow = true; root.add(m);
    world.cyl(x, z, 0.38, H(x, z) - 0.5, H(x, z) + 0.92);
  };
  const crate = (x, z, a, s = 1.35, lv = 0) => {
    const g = new THREE.Group(); for (const o of crateMeshes) { const m = new THREE.Mesh(o.geometry, o.material); m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.scale.setScalar(s); g.position.set(x, H(x, z) + lv * 0.4 * s - 0.01, z); g.rotation.y = a; root.add(g);
    if (!lv) world.box(x, z, 0.83 * s, 0.34 * s, H(x, z) - 0.5, H(x, z) + 0.82 * s, a);
  };
  covers.forEach((c, n) => {
    const [k, x, z, a, w] = c, y = H(x, z);
    if (k === 'b') barricade(kit, world, P, x, z, a, w, 1.28, n + 1, y);
    if (k === 's') sandbags(kit, world, P, x, z, a, 2.7, 5, n + 3, y);
    if (k === 'l') logStack(kit, world, P, barkStack, x, z, a, 2.8, n + 5, y);
    if (k === 'p') { pallets(kit, world, P, x, z, a, 7, n + 9, y); crate(x + 1.1, z + 0.6, a + 0.4); crate(x + 1.1, z + 0.6, a + 0.2, 1.35, 1); }
    if (k === 't') tires(root, world, P, x, z, 5, y);
    if (k === 'br') { barrel(x, z, n); barrel(x + 0.8, z + 0.15, n + 1); barrel(x + 0.35, z - 0.7, n); }
    if (k === 'cr') { crate(x, z, 0.3, 1.6); crate(x + 0.05, z, 0.5, 1.6, 1); crate(x + 1.2, z + 0.3, -0.4, 1.6); }
  });

  // ---- 中央の見張り台と旗 ----
  const cy = H(0, 0);
  for (let i = 0; i < 18; i++) kit.box(i % 4 === 1 ? P.woodDark : P.wood, -1.7 + i * 0.2, cy + 0.22, 0, 0.185, 0.06, 3.4, { bevel: 0.008 });
  for (const sx of [-1.65, 1.65]) for (const sz of [-1.65, 1.65]) {
    kit.box(P.woodDark, sx, cy - 0.2, sz, 0.18, 3.1, 0.18, { bevel: 0.02 }); world.cyl(sx, sz, 0.12, cy, cy + 2.9);
    kit.rod(P.woodDark, [sx, cy + 2.2, sz], [sx * 0.6, cy + 2.82, sz], 0.045, 6);
  }
  for (const s of [-1, 1]) { kit.box(P.woodDark, 0, cy + 2.82, s * 1.65, 3.7, 0.13, 0.13, { bevel: 0.015 }); kit.box(P.woodDark, s * 1.65, cy + 2.95, 0, 0.13, 0.13, 3.7, { bevel: 0.015 }); }
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) kit.box(P.wood, -1.95 + i * 0.355, cy + 3.3 - 0.0, s * 0.98, 0.34, 0.035, 2.16, { rx: s * 0.34, bevel: 0.006, grime: 0 });
  kit.rod(P.woodDark, [-2.1, cy + 3.67, 0], [2.1, cy + 3.67, 0], 0.07, 8);
  world.box(0, 0, 3.5, 3.5, cy - 0.5, cy + 0.28);
  // 低い手すりの板(低い遮蔽)
  for (const s of [-1, 1]) { barricade(kit, world, P, 0, s * 5.2, s > 0 ? 0 : Math.PI, 2.6, 1.05, 60 + s, H(0, s * 5.2)); sandbags(kit, world, P, s * 5.4, 0, Math.PI / 2, 2.4, 4, 70 + s, H(s * 5.4, 0)); }

  // ---- 拠点と外周 ----
  baseCamp(root, kit, world, P, 0, 0, 32, 1, H(0, 32));
  baseCamp(root, kit, world, P, 1, 0, -32, -1, H(0, -32));
  netFence(root, kit, world, P, -HX - 0.3, -HZ - 0.3, HX + 0.3, HZ + 0.3, 3.4, H);
  kit.build(root);
  sc.build(root); gsc.build(root);

  // 光の中を漂う花粉、雨
  const fx = [];
  if (rain) fx.push(rainFall(hi ? 3200 : 1500)); else fx.push(dustMotes(hi ? 600 : 250, weather === 'clear' ? 0xffe7ae : 0xbfc8cc, 0.01, 16, weather === 'clear' ? 0.34 : 0.16));
  fx.forEach(o => root.add(o));

  const nav = new Nav(world, 1.1);
  const spawnLine = (z, ry) => [-6, -3.6, -1.2, 1.2, 3.6, 6, -4.8, 4.8].map(x => ({ x, z: z + (Math.abs(x) % 2.4 < 1 ? 0.6 : 0), ry }));
  const coverPts = [];
  for (const c of covers) for (const d of [-1.1, 1.1]) { const a = typeof c[3] === 'number' && c[0] !== 't' ? c[3] : 0; coverPts.push({ x: c[1] + Math.sin(a) * d, z: c[2] + Math.cos(a) * d }); }

  return {
    id: 'woodland', scene, root, world, nav, env, out, audio: 'woodland', rain, indoor: false,
    spawns: [spawnLine(30, 0), spawnLine(-30, Math.PI)], bases: [{ x: 0, z: 31 }, { x: 0, z: -31 }], flag: { x: 0, z: 0 }, cover: coverPts,
    targets: [[-2, 16], [6, 9], [-9, 14], [12, 2], [-18, 4], [3, -8], [17, -14], [-6, -20], [9, 24], [-15, -6]],
    surface(x, y, z) { if (Math.abs(x) < 1.75 && Math.abs(z) < 1.75) return 'wood'; if (Math.abs(x - creekX(z)) < 1.6) return 'stone'; return pathDist(x, z) < 1.6 ? 'dirt' : 'grass'; },
    update(dt, t, cam) { windU.time.value = t; out.sky.userData.uniforms.time.value = t; sc.update(cam); gsc.update(cam); for (const o of fx) o.userData.update(dt, t); },
    overview: { pos: new THREE.Vector3(14, cy + 6.5, 27), look: new THREE.Vector3(-1, cy + 1, 0) },
  };
}
