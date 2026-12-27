// ABANDONED TOWN:人のいなくなった架空の町。一棟ずつ違う古い建物、ひび割れた道、草とつた。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { World, Nav } from '../core/physics.js';
import { pbr, std, texture, model } from '../core/assets.js';
import { rng, fbm2, smooth } from '../core/util.js';
import { Kit, uvm, sign, canvasTex, FONT } from '../world/kit.js';
import { terrain } from '../world/terrain.js';
import { vegMaterials, broadleaf, bush, grassClump, leafLitter, Scatter, windU } from '../world/veg.js';
import { weatherEnv, setupOutdoor, dustMotes, rainFall, setWet, propMaterials, barricade, sandbags, pallets, tires, baseCamp, netFence, mergeStatic } from '../world/common.js';

const HX = 26, HZ = 36;
const L = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const height = (x, z) => {
  const out = Math.max(Math.abs(x) - HX - 10, Math.abs(z) - HZ - 10, 0);
  return (Math.abs(x) > 4.6 && Math.abs(x) < 8 ? 0.12 : 0) + smooth(0, 40, out) * 6 * fbm2(x * 0.03, z * 0.03, 3);
};

export async function build(ctx) {
  const { weather = 'clear' } = ctx, hi = ctx.quality === 'high';
  const [V, P, asphalt, soil, grass, brick, plaster, concrete, paving, wall, planks, ivy, barrelsS] = await Promise.all([
    vegMaterials(), propMaterials(), pbr('asphalt'), pbr('soil'), pbr('grass'), pbr('brick'), pbr('plaster', { noO: true }), pbr('concrete'), pbr('paving'), pbr('wall'), pbr('planks'),
    texture('ivy.png', { srgb: true, repeat: false }), model('barrels')]);
  const env = weatherEnv(weather, weather === 'clear' ? {
    sunDir: new THREE.Vector3(-0.62, 0.42, 0.4).normalize(), sunColor: L(1.0, 0.74, 0.46), sunI: 4.4, envI: 0.85, hemiI: 0.55, zenith: L(0.14, 0.24, 0.48), horizon: L(0.78, 0.66, 0.52),
    fogColor: L(0.5, 0.46, 0.42), fogSun: L(1.0, 0.68, 0.34), fogDensity: 0.01, rays: 1.0, cloud: 0.5, exposure: 1.16, gain: [1.04, 1, 0.94],
  } : {});
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const out = setupOutdoor(ctx, scene, env, 48);
  const rain = weather === 'rain'; setWet(rain ? 1 : 0); windU.strength.value = rain ? 1.8 : 1;
  const world = new World({ minX: -HX, maxX: HX, minZ: -HZ, maxZ: HZ }); world.height = height;
  const r = rng(909);
  const kit = new Kit({ grime: 0.42, chunk: 22 }); kit.heightAt = () => 0;

  // ---- 地面 ----
  root.add(terrain({
    size: 170, seg: hi ? 200 : 140, height: (x, z) => (Math.abs(x) < 8 && Math.abs(z) < HZ + 6 ? -0.03 : height(x, z)), sets: [asphalt, soil, grass], scales: [3.4, 2.4, 2.2],
    tints: [[1.35, 1.32, 1.28], [1.0, 0.94, 0.82], [0.78, 0.86, 0.52]],
    weights: (x, z) => {
      const road = (1 - smooth(4.6, 5.2, Math.abs(x))) || (1 - smooth(2.6, 3.2, Math.abs(z))) * (Math.abs(x) < 24 ? 1 : 0);
      const n = fbm2(x * 0.14, z * 0.14, 3);
      const crack = smooth(0.62, 0.7, fbm2(x * 0.3 + 11, z * 0.3, 3));
      if (road) return [1 - crack * 0.8, crack * 0.6, crack * 0.3];
      const g = smooth(0.45, 0.58, n); return [0.02, 1 - g, g];
    },
  }));
  const M = {
    brick: uvm(std(brick, { rough: 1 }), 2.0), brickP: uvm(std(brick, { rough: 1, color: 0xc4a18c }), 2.0),
    cream: uvm(std(plaster, { color: 0xd8c9a4, rough: 0.95 }), 2.4), mint: uvm(std(plaster, { color: 0x93a89a, rough: 0.95 }), 2.4), rose: uvm(std(plaster, { color: 0xb8857a, rough: 0.95 }), 2.4),
    blue: uvm(std(plaster, { color: 0x7d93a6, rough: 0.95 }), 2.4), white: uvm(std(plaster, { color: 0xd2cfc7, rough: 0.95 }), 2.4),
    old: uvm(std(wall, { color: 0xd0c8b8, rough: 1 }), 3.0), conc: uvm(std(concrete, { color: 0xb6b2a8, rough: 1 }), 2.4),
    walk: uvm(std(paving, { color: 0xb8b3a8, rough: 1 }), 2.0), curb: uvm(std(concrete, { color: 0xa19d93, rough: 1 }), 1.2),
    wood: P.wood, woodD: P.woodDark, rust: P.rust, dark: P.dark, steel: P.steel, corr: P.corr,
    roof: uvm(std(planks, { color: 0x4a3a34, rough: 1 }), 1.2),
    hole: uvm(new THREE.MeshStandardMaterial({ color: 0x0a0b0c, roughness: 1 }), 1),
    glass: uvm(new THREE.MeshStandardMaterial({ color: 0x1b262b, roughness: 0.08, metalness: 0.85, envMapIntensity: 1.3 }), 1),
    inside: uvm(std(plaster, { color: 0x5a544a, rough: 1 }), 2.0),
    line: uvm(new THREE.MeshStandardMaterial({ color: 0xbdb7a4, roughness: 0.8, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), 1),
  };
  // 歩道と縁石、かすれた白線
  for (const s of [-1, 1]) for (const [z0, z1] of [[-HZ - 6, -3.1], [3.1, HZ + 6]]) {
    for (let z = z0; z < z1; z += 2) { const len = Math.min(2, z1 - z); kit.box(M.walk, s * 6.5, -0.1, z + len / 2, 3.0, 0.22 + (r() < 0.1 ? r.range(-0.04, 0.03) : 0), len - 0.012, { cast: false }); kit.box(M.curb, s * 4.92, -0.1, z + len / 2, 0.18, 0.245, len - 0.03, { bevel: 0.02, cast: false, ry: r() < 0.08 ? r.range(-0.06, 0.06) : 0 }); }
  }
  for (let z = -HZ; z < HZ; z += 4.2) if (Math.abs(z) > 4 && r() < 0.8) kit.box(M.line, 0, -0.024, z, 0.13, 0.003, 2.2, { cast: false, receive: true, grime: 0 });
  for (let i = -3; i <= 3; i++) for (const z of [-4.2, 4.2]) kit.box(M.line, i * 1.2, -0.022, z, 0.6, 0.003, 1.6, { cast: false, grime: 0 });

  // ---- 建物 ----
  const signText = (text, x, y, z, ry, bg, fg, w = 3.2, h = 0.7) => sign(root, w, h, x, y, z, ry, (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${H * 0.56}px ${FONT}`; c.fillText(text, W / 2, H * 0.53);
    const q = rng(text.length * 91); // 色あせと汚れ
    for (let i = 0; i < 700; i++) { c.fillStyle = q() < 0.5 ? `rgba(120,100,70,${q() * 0.22})` : `rgba(255,250,235,${q() * 0.2})`; const s = 2 + q() * (q() < 0.04 ? 30 : 7); c.fillRect(q() * W, q() * H, s, s * (0.4 + q())); }
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(60,40,25,0)'); g.addColorStop(1, 'rgba(60,40,25,.4)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  });
  const ivyM = new THREE.MeshStandardMaterial({ map: ivy, alphaTest: 0.45, roughness: 0.9, side: THREE.DoubleSide, alphaToCoverage: true });
  const ivyGeos = [];
  // 建物:中心(cx,cz)、道に面する向き face(+1 は +x 向き=西側の建物)
  const building = (o) => {
    const { x, z, w, d, floors, mat, face, style = 0, open = false, name, signBg, roofType = 0 } = o;
    const fh = 3.1, H = floors * fh + 0.3, fx = x + face * d / 2; // 正面の x
    const t = 0.3;
    // 正面:窓の穴をあけた壁
    const bays = Math.max(2, Math.round(w / 2.3)), bw = w / bays;
    for (let f = 0; f < floors; f++) {
      const y = f * fh;
      for (let b = 0; b < bays; b++) {
        const cz = z - w / 2 + bw * (b + 0.5);
        const door = f === 0 && b === (style % bays);
        const shop = f === 0 && !door && style % 3 !== 2;
        const ow = shop ? bw - 0.36 : door ? 1.2 : style % 2 ? 0.9 : 1.25, oy = door ? 0 : shop ? 0.55 : 0.95, oh = door ? 2.35 : shop ? 1.85 : style % 2 ? 1.7 : 1.4;
        // 窓の周りの壁
        if (oy > 0) kit.box(mat, fx - face * t / 2, y, cz, t, oy, ow);
        kit.box(mat, fx - face * t / 2, y + oy + oh, cz, t, fh - oy - oh, ow);
        for (const s of [-1, 1]) kit.box(mat, fx - face * t / 2, y, cz + s * (ow / 2 + (bw - ow) / 4), t, fh, (bw - ow) / 2);
        const state = r();
        if (door) {
          if (!open) { kit.box(M.woodD, fx - face * 0.2, 0, cz, 0.07, 2.3, 1.16, { bevel: 0.01 }); kit.box(M.steel, fx - face * 0.14, 1.05, cz + 0.4, 0.05, 0.05, 0.12); }
        } else {
          if (!open || f > 0) {
            kit.box(state < 0.18 ? M.hole : M.glass, fx - face * 0.24, y + oy, cz, 0.02, oh, ow, { grime: 0 });
            if (state >= 0.18 && state < 0.36) for (let k = 0; k < 4; k++) kit.box(r() < 0.5 ? M.wood : M.woodD, fx - face * 0.08, y + oy + oh * (0.1 + k * 0.23), cz + r.range(-0.05, 0.05), 0.035, oh * 0.18, ow + 0.14, { rx: r.range(-0.07, 0.07), bevel: 0.006, grime: 0 });
            else if (shop && state > 0.72) { const hh = oh * r.range(0.45, 1); for (let k = 0; k * 0.11 < hh; k++) kit.box(M.corr, fx - face * 0.14, y + oy + oh - (k + 1) * 0.11, cz, 0.05, 0.1, ow, { grime: 0 }); }
          }
          // 窓枠
          for (const s of [-1, 1]) kit.box(M.dark, fx - face * 0.18, y + oy, cz + s * (ow / 2 - 0.035), 0.08, oh, 0.07, { grime: 0 });
          kit.box(M.dark, fx - face * 0.18, y + oy + oh - 0.07, cz, 0.08, 0.07, ow, { grime: 0 }); kit.box(M.dark, fx - face * 0.18, y + oy, cz, 0.08, 0.06, ow, { grime: 0 });
          if (!shop || !open) kit.box(M.dark, fx - face * 0.18, y + oy, cz, 0.06, oh, 0.05, { grime: 0 });
          if (oy > 0) kit.box(M.conc, fx + face * 0.03, y + oy - 0.09, cz, 0.16, 0.09, ow + 0.18, { bevel: 0.015 });
        }
        kit.box(M.conc, fx + face * 0.015, y + oy + oh, cz, 0.08, 0.14, ow + 0.22, { bevel: 0.012 });
      }
      kit.box(M.conc, fx + face * 0.06, y + fh - 0.06, z, 0.14, 0.14, w + 0.06, { bevel: 0.02 });
    }
    // 柱型・側面・背面
    for (const s of [-1, 1]) kit.box(M.conc, fx + face * 0.04, 0, z + s * (w / 2 - 0.12), 0.1, floors * fh, 0.24, { bevel: 0.015 });
    kit.box(mat, fx - face * t / 2, floors * fh, z, t, 0.6, w);
    kit.box(M.conc, fx - face * t / 2, floors * fh + 0.6, z, t + 0.16, 0.12, w + 0.12, { bevel: 0.025 });
    for (const s of [-1, 1]) {
      kit.box(mat, x, 0, z + s * (w / 2 - t / 2), d - t, H + 0.2, t);
      // 側面の窓
      for (let f = 0; f < floors; f++) for (let k = 0; k < Math.floor(d / 3); k++) { const px = x - d / 2 + 1.8 + k * 2.8; kit.box(r() < 0.3 ? M.wood : M.glass, px, f * fh + 1.0, z + s * (w / 2 + 0.006), 1.0, 1.3, 0.02, { grime: 0 }); kit.box(M.dark, px, f * fh + 2.3, z + s * (w / 2 + 0.03), 1.1, 0.07, 0.07, { grime: 0 }); kit.box(M.conc, px, f * fh + 0.9, z + s * (w / 2 + 0.05), 1.16, 0.09, 0.14); }
    }
    kit.box(mat, x - face * (d / 2 - t / 2), 0, z, t, H, w);
    // 屋根
    if (roofType === 1) for (const s of [-1, 1]) kit.box(M.roof, x + s * d / 4, H + d * 0.09, z, d / 2 + 0.5, 0.1, w + 0.3, { rz: -s * Math.atan(0.36), grime: 0 });
    else { kit.box(M.conc, x - face * 0.15, H - 0.1, z, d - 0.3, 0.12, w - 0.3, { grime: 0 }); if (r() < 0.7) { kit.cyl(M.rust, x, H, z + r.range(-1, 1), 0.7, 0.7, 1.2, { seg: 20 }); } kit.box(M.steel, x - face * 1.2, H, z - w / 4, 0.9, 0.55, 0.7, { bevel: 0.05 }); }
    // 雨どい・室外機・配線
    kit.rod(M.rust, [fx + face * 0.09, 0, z + w / 2 - 0.34], [fx + face * 0.09, H, z + w / 2 - 0.34], 0.05, 8);
    for (let f = 1; f < floors; f++) if (r() < 0.6) { const cz = z + r.range(-w / 3, w / 3); kit.box(M.white, fx + face * 0.22, f * fh + 0.2, cz, 0.3, 0.55, 0.75, { bevel: 0.05 }); kit.cyl(M.dark, fx + face * 0.375, f * fh + 0.42, cz - 0.1, 0.18, 0.18, 0.02, { rz: Math.PI / 2, seg: 18 }); }
    // ひさし
    if (style % 3 !== 2 && r() < 0.8) { const col = r() < 0.5 ? P.canvas : P.woodDark; for (let k = 0; k < 8; k++) if (r() < 0.86) kit.box(col, fx + face * 0.6, 2.62, z - w / 2 + (k + 0.5) * w / 8, 1.15, 0.03, w / 8 - 0.02, { rz: -face * (0.2 + r() * 0.05), grime: 0 }); }
    if (name) signText(name, fx + face * 0.17, 3.05, z, face > 0 ? Math.PI / 2 : -Math.PI / 2, signBg || '#5a3b2a', '#e8ddc4', Math.min(w - 1, 4.2), 0.62);
    // つた
    if (r() < 0.75) {
      const iw = r.range(2, 4.2), ih = r.range(2.5, H);
      const g = new THREE.PlaneGeometry(iw, ih); g.translate(0, ih / 2, 0); g.rotateY(face > 0 ? Math.PI / 2 : -Math.PI / 2);
      g.translate(fx + face * 0.13, 0, z + (r() < 0.5 ? -1 : 1) * (w / 2 - iw / 2 * 0.8)); ivyGeos.push(g);
    }
    // 当たり判定
    if (open) {
      // 中に入れる建物:正面の入口と窓下の壁だけ
      const doorCz = z - w / 2 + bw * ((style % bays) + 0.5);
      const z0 = z - w / 2, z1 = z + w / 2;
      world.box(fx - face * t / 2, (z0 + doorCz - 0.7) / 2, t, doorCz - 0.7 - z0, 0, H);
      world.box(fx - face * t / 2, (z1 + doorCz + 0.7) / 2, t, z1 - doorCz - 0.7, 0, H);
      for (const s of [-1, 1]) world.box(x, z + s * (w / 2 - t / 2), d - t, t, 0, H);
      world.box(x - face * (d / 2 - t / 2), z, t, w, 0, H);
      kit.box(M.conc, x, -0.1, z, d - 0.2, 0.16, w - 0.3, { cast: false });
      // 店の中:棚、残った品物の箱、裸電球
      const shelf = (sx, sz, len, a) => {
        const ux = Math.cos(a), uz = -Math.sin(a);
        for (const e of [-len / 2, len / 2]) kit.box(M.dark, sx + ux * e, 0.06, sz + uz * e, 0.05, 2.0, 0.42, { ry: a, grime: 0 });
        for (let lv = 0; lv < 4; lv++) {
          kit.box(M.wood, sx, 0.3 + lv * 0.56, sz, len, 0.04, 0.42, { ry: a });
          for (let q = -len / 2 + 0.2; q < len / 2 - 0.2; q += 0.34) if (r() < 0.45) kit.box([M.cream, M.mint, M.rose, M.woodD, M.blue][r.int(0, 4)], sx + ux * q, 0.34 + lv * 0.56, sz + uz * q, r.range(0.14, 0.3), r.range(0.1, 0.3), r.range(0.18, 0.32), { ry: a + r.range(-0.3, 0.3), bevel: 0.012 });
        }
        world.box(sx, sz, len, 0.45, 0, 2.0, a);
      };
      shelf(x - face * (d / 2 - 0.62), z - w / 5, w * 0.5, Math.PI / 2);
      shelf(x - face * 0.4, z - w / 2 + 0.62, d * 0.5, 0);
      kit.rod(M.dark, [x, fh - 0.12, z], [x, fh - 0.55, z], 0.012, 5);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 2) })); bulb.position.set(x, fh - 0.6, z); root.add(bulb);
      const pl = new THREE.PointLight(0xffc88a, 9, 8, 1.7); pl.position.set(x, fh - 0.75, z); root.add(pl);
      kit.box(M.inside, x, fh - 0.12, z, d - 0.4, 0.12, w - 0.4, { grime: 0 });
      kit.box(M.inside, x - face * (d / 2 - 0.34), 0, z, 0.05, fh, w - 0.6);
      kit.box(M.woodD, x - face * 0.8, 0.06, z + w / 4, 1.8, 0.95, 0.55, { bevel: 0.02, ry: 0.15 }); world.box(x - face * 0.8, z + w / 4, 1.8, 0.6, 0, 1.0, 0.15);
      for (let k = 0; k < 5; k++) kit.box(M.wood, x + r.range(-d / 3, d / 3), 0.06, z + r.range(-w / 3, w / 3), r.range(0.5, 1.6), 0.03, 0.14, { ry: r.range(0, 3), grime: 0 });
    } else world.box(x, z, d, w, 0, H + 1);
  };
  // 通りの両側(西は face=+1、東は face=-1)
  const west = [
    { z: -29.5, w: 8.6, floors: 2, mat: M.cream, style: 0, name: '喫茶 みなと', signBg: '#4a2f22', roofType: 1 },
    { z: -19.5, w: 9.4, floors: 3, mat: M.brick, style: 1, name: 'ひかり電機', signBg: '#1f3a4a' },
    { z: -9.6, w: 7.4, floors: 2, mat: M.mint, style: 3, open: true, name: '青果 まるや', signBg: '#2f4a2c' },
    { z: 9.4, w: 8, floors: 3, mat: M.old, style: 2 },
    { z: 19.3, w: 9, floors: 2, mat: M.rose, style: 0, name: '写真館 こはる', signBg: '#3b2b3a', roofType: 1 },
    { z: 29.6, w: 8.4, floors: 2, mat: M.blue, style: 1, name: '書房 しおり', signBg: '#2c2f45' },
  ];
  const east = [
    { z: -30, w: 8, floors: 3, mat: M.old, style: 2 },
    { z: -20.2, w: 8.6, floors: 2, mat: M.blue, style: 0, name: 'クリーニング 白波', signBg: '#24415c', roofType: 1 },
    { z: -9.8, w: 8.2, floors: 3, mat: M.brickP, style: 1, name: '旅館 松葉', signBg: '#4a3a1e' },
    { z: 9.6, w: 7.6, floors: 2, mat: M.white, style: 4, open: true, name: '文具 つばめ', signBg: '#1f4a47' },
    { z: 19.4, w: 8.6, floors: 3, mat: M.mint, style: 1 },
    { z: 29.6, w: 8.6, floors: 2, mat: M.cream, style: 3, name: '食堂 ひだまり', signBg: '#5c2a20' },
  ];
  for (const b of west) building({ x: -11.2, d: 6.4, face: 1, ...b });
  for (const b of east) building({ x: 11.2, d: 6.4, face: -1, ...b });
  // 裏通りの向こう(外周の建物、遠景)
  for (const s of [-1, 1]) for (let z = -40; z <= 40; z += 9.6) building({ x: s * 31, z: z + r.range(-1, 1), w: r.range(7, 8.8), d: 6, floors: r.int(2, 4), mat: [M.old, M.conc, M.brick, M.cream, M.white][r.int(0, 4)], face: -s, style: r.int(0, 4) });
  for (const s of [-1, 1]) for (let x = -22; x <= 22; x += 11) {
    const h = r.range(5, 11), w = r.range(8, 10.5), zz = s * (HZ + 11);
    kit.box([M.old, M.conc, M.brick][r.int(0, 2)], x, 0, zz, w, h, 6);
    for (let y = 1.1; y < h - 1.5; y += 2.6) for (let k = -w / 2 + 1.1; k < w / 2 - 0.6; k += 1.9) kit.box(r() < 0.25 ? M.wood : M.glass, x + k, y, zz - s * 3.02, 1.0, 1.4, 0.03, { grime: 0 });
    kit.box(M.conc, x, h, zz, w + 0.2, 0.18, 6.2);
  }

  // 裏手の塀(建物の間)
  for (const s of [-1, 1]) for (let z = -HZ; z < HZ; z += 4) if (Math.abs(z + 2) > 5 && r() < 0.55) {
    const hh = r.range(0.9, 2.1); kit.box(r() < 0.5 ? M.conc : M.brick, s * 19.5 + r.range(-0.5, 0.5), 0, z + 2, 0.24, hh, r.range(1.8, 3.4)); world.box(s * 19.5, z + 2, 0.5, 2.6, 0, hh);
  }

  // ---- 街灯・電柱・電線 ----
  const poles = [];
  for (const z of [-32, -16, 6, 24]) for (const s of [-1, 1]) {
    const x = s * 5.35, zz = z + (s > 0 ? 4 : 0), lean = r.range(-0.02, 0.02);
    kit.rod(M.conc, [x, 0, zz], [x + lean * 7, 7.2, zz], 0.13, 10); world.cyl(x, zz, 0.16, 0, 7);
    kit.box(M.woodD, x + lean * 7, 6.7, zz, 1.3, 0.09, 0.09);
    if (z === 6 || z === -16) { kit.rod(M.dark, [x, 4.6, zz], [x - s * 0.9, 5.0, zz], 0.04, 6); kit.box(M.dark, x - s * 1.05, 4.86, zz, 0.42, 0.16, 0.24, { bevel: 0.05 }); }
    poles.push([x + lean * 7, 6.75, zz, s]);
  }
  const wireM = new THREE.LineBasicMaterial({ color: 0x141414 });
  const wirePts = [];
  const wire = (a, b, sag) => { let prev = null; for (let i = 0; i <= 14; i++) { const t = i / 14, p = new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t); if (prev) wirePts.push(prev, p); prev = p; } };
  for (const s of [-1, 1]) { const ps = poles.filter(p => p[3] === s).sort((a, b) => a[2] - b[2]); for (let i = 0; i < ps.length - 1; i++) for (const o of [-0.55, 0.55]) wire([ps[i][0] + o, ps[i][1] + 0.06, ps[i][2]], [ps[i + 1][0] + o, ps[i + 1][1] + 0.06, ps[i + 1][2]], 0.45); }
  wire([-5.35, 6.7, 6], [5.35, 6.7, 10], 0.3); wire([-5.35, 6.7, -16], [8, 6, -20], 0.5);
  root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wirePts), wireM));

  // ---- 乗り捨てられた架空の小型車と街路の物 ----
  const cars = new THREE.Group(); root.add(cars);
  const car = (x, z, a, color, seed) => {
    const g = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.45 }), rusty = P.rust.clone(); rusty.vertexColors = false;
    const prof = new THREE.Shape(); prof.moveTo(-1.75, 0.42); prof.lineTo(1.72, 0.42); prof.quadraticCurveTo(1.86, 0.5, 1.84, 0.86); prof.quadraticCurveTo(1.78, 1.0, 1.2, 1.08); prof.quadraticCurveTo(0.82, 1.62, 0.35, 1.68); prof.lineTo(-1.2, 1.68); prof.quadraticCurveTo(-1.7, 1.62, -1.8, 1.05); prof.quadraticCurveTo(-1.86, 0.55, -1.75, 0.42);
    const eg = new THREE.ExtrudeGeometry(prof, { depth: 1.45, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 3, curveSegments: 14 }); eg.translate(0, 0, -0.725);
    g.add(new THREE.Mesh(eg, body));
    const win = new THREE.Shape(); win.moveTo(-1.5, 1.12); win.lineTo(1.04, 1.12); win.quadraticCurveTo(0.72, 1.52, 0.34, 1.56); win.lineTo(-1.18, 1.56); win.quadraticCurveTo(-1.45, 1.52, -1.5, 1.12);
    const glassM = new THREE.MeshStandardMaterial({ color: 0x1a2428, roughness: 0.15, metalness: 0.85 });
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.ShapeGeometry(win), glassM); w.position.z = s * 0.832; if (s < 0) { w.material = glassM; w.material.side = THREE.DoubleSide; } g.add(w); const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 0.02), body); pillar.position.set(-0.3, 1.34, s * 0.84); g.add(pillar); }
    const rw = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.4, 1.12), glassM); rw.position.set(-1.855, 1.27, 0); rw.rotation.z = -0.2; g.add(rw);
    for (const s of [-1, 1]) { const tl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.14), new THREE.MeshStandardMaterial({ color: 0x6e1d18, roughness: 0.25, metalness: 0.4 })); tl.position.set(-1.915, 0.78, s * 0.6); g.add(tl); }
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.17, 0.36), new THREE.MeshStandardMaterial({ color: 0xb8b6ac, roughness: 0.6 })); plate.position.set(-1.92, 0.66, 0); g.add(plate);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.6, 1.3), glassM); wind.position.set(0.95, 1.4, 0); wind.rotation.z = 0.7; g.add(wind);
    const tg = new THREE.TorusGeometry(0.26, 0.11, 12, 24), hub = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 18).rotateX(Math.PI / 2);
    for (const [wx, s] of [[-1.15, -1], [-1.15, 1], [1.15, -1], [1.15, 1]]) { const t = new THREE.Mesh(tg, P.rubber); t.position.set(wx, seed % 2 && wx > 0 ? 0.3 : 0.37, s * 0.78); g.add(t); const h = new THREE.Mesh(hub, rusty); h.position.copy(t.position); g.add(h); }
    for (const s of [-1, 1]) { const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), new THREE.MeshStandardMaterial({ color: 0xbfc5c8, roughness: 0.2, metalness: 0.8 })); lamp.position.set(1.86, 0.76, s * 0.5); lamp.scale.x = 0.4; g.add(lamp); }
    for (const e of [-1.9, 1.93]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 1.6), rusty); b.position.set(e, 0.48, 0); g.add(b); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    g.position.set(x, -0.04, z); g.rotation.y = a; if (seed % 2) g.rotation.z = -0.02; cars.add(g);
    world.box(x, z, 3.8, 1.75, 0, 1.7, a);
  };
  car(2.6, 13, 1.45, 0x7e9a8e, 1); car(-2.6, -13, -1.69, 0x7e9a8e, 2); car(-1.7, 24.6, 0.35, 0xb0684a, 3); car(1.7, -24.6, 3.5, 0x8a92a8, 4); car(15.5, 0.6, 0.12, 0xc2b48a, 5); car(-15.5, -0.6, 3.26, 0x6c7f95, 6);
  mergeStatic(cars);
  const sym = fn => { fn(1); fn(-1); };
  sym(k => {
    barricade(kit, world, P, -2.2 * k, 20 * k, 0.05, 2.6, 1.28, 3, 0); sandbags(kit, world, P, 1.8 * k, 7 * k, 0.12, 2.8, 5, 5, 0); barricade(kit, world, P, 6.6 * k, 15 * k, Math.PI / 2 + 0.2, 1.8, 1.2, 8, 0.12);
    pallets(kit, world, P, -6.8 * k, 4.6 * k, 0.3, 7, 2); tires(root, world, P, 6.4 * k, 25 * k, 5, 0.12); tires(root, world, P, -3.8 * k, 3.2 * k, 4);
    sandbags(kit, world, P, 17 * k, 14 * k, 1.5, 2.4, 5, 21); barricade(kit, world, P, -17.5 * k, 18 * k, 0.4, 2.2, 1.3, 22); barricade(kit, world, P, 23 * k, 2 * k, 0, 2.4, 1.3, 23); pallets(kit, world, P, 22 * k, -20 * k, 0, 8, 31);
  });
  // 中央の噴水跡
  kit.cyl(M.conc, 0, 0, 0, 1.9, 2.0, 0.55, { seg: 40 }); kit.cyl(M.hole, 0, 0.551, 0, 1.6, 1.6, 0.01, { seg: 40, grime: 0 }); kit.cyl(M.conc, 0, 0.5, 0, 0.32, 0.45, 0.95, { seg: 20 }); kit.cyl(M.conc, 0, 1.45, 0, 0.75, 0.35, 0.2, { seg: 28 });
  world.cyl(0, 0, 1.95, 0, 0.55); world.cyl(0, 0, 0.45, 0, 1.6);
  // ベンチ・自販機風の箱・ゴミ箱
  for (const [x, z, a] of [[-7.4, 16, Math.PI / 2], [7.4, -16, Math.PI / 2], [-7.3, -24, 1.4], [7.3, 24, 1.75]]) {
    for (let k = 0; k < 3; k++) if (!(k === 1 && r() < 0.5)) kit.box(M.wood, x, 0.55, z, 1.7, 0.05, 0.12, { ry: a, bevel: 0.01 });
    for (let k = -1; k <= 1; k++) kit.box(M.wood, x + k * 0.13 * Math.sin(a), 0.55, z + k * 0.13 * Math.cos(a), 1.7, 0.045, 0.11, { ry: a, bevel: 0.01 });
    for (const e of [-0.7, 0.7]) kit.box(M.dark, x + Math.cos(a) * e, 0.12, z - Math.sin(a) * e, 0.07, 0.43, 0.45, { ry: a });
    world.box(x, z, 1.7, 0.45, 0, 0.6, a);
  }
  for (const [x, z, c] of [[-7.55, -3.9, 0x8a2f28], [7.55, 3.9, 0x2a4a6a]]) {
    const m = uvm(new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.4 }), 1); kit.box(m, x, 0.12, z, 0.75, 1.75, 0.95, { bevel: 0.03 }); kit.box(M.hole, x + (x < 0 ? 0.38 : -0.38), 0.95, z, 0.02, 0.7, 0.75, { grime: 0 }); world.box(x, z, 0.8, 1.0, 0, 1.9);
  }
  const barrelMeshes = []; barrelsS.traverse(o => { if (o.isMesh && /barrel0/.test(o.name)) barrelMeshes.push(o); });
  [[8.6, 3.6], [-8.6, -3.6], [17.2, -12], [-17.2, 12], [1.6, -3.6]].forEach(([x, z], k) => {
    const o = barrelMeshes[k % barrelMeshes.length], g = o.geometry.clone(); g.userData = {}; g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -g.boundingBox.min.y, -c.z);
    const m = new THREE.Mesh(g, o.material); m.position.set(x, height(x, z), z); m.rotation.y = k; m.castShadow = m.receiveShadow = true; root.add(m); world.cyl(x, z, 0.38, 0, 1.0);
  });
  // がれき
  const rub = new THREE.DodecahedronGeometry(1, 0);
  const rubble = new THREE.InstancedMesh(rub, new THREE.MeshStandardMaterial({ map: concrete.map, normalMap: concrete.normalMap, roughness: 1, color: 0xb0a89a }), 700), D = new THREE.Object3D();
  const piles = [[-8, 0.6], [8, -0.5], [-6, -23], [6, 23], [-14, 3.6], [14, -3.6], [4, -31], [-4, 31], [-20, -26], [20, 26]];
  for (let i = 0; i < 700; i++) {
    const pile = i < 450 ? piles[i % piles.length] : null;
    const x = pile ? pile[0] + r.range(-1.2, 1.2) * r() : r.range(-HX, HX), z = pile ? pile[1] + r.range(-1.2, 1.2) * r() : r.range(-HZ, HZ);
    const s = pile ? r.range(0.04, 0.2) * (r() < 0.06 ? 2 : 1) : r.range(0.02, 0.06);
    D.position.set(x, height(x, z) + s * 0.2, z); D.rotation.set(r() * 6, r() * 6, r() * 6); D.scale.set(s * r.range(0.8, 1.6), s * r.range(0.4, 0.8), s); D.updateMatrix(); rubble.setMatrixAt(i, D.matrix);
  }
  rubble.castShadow = rubble.receiveShadow = true; root.add(rubble);

  netFence(root, kit, world, P, -HX - 0.3, -HZ - 0.3, HX + 0.3, HZ + 0.3, 3.4);
  baseCamp(root, kit, world, P, 0, 0, 32.4, 1, 0); baseCamp(root, kit, world, P, 1, 0, -32.4, -1, 0);
  kit.build(root);
  const ig = mergeGeometries(ivyGeos, false); const ivyMesh = new THREE.Mesh(ig, ivyM); ivyMesh.receiveShadow = true; root.add(ivyMesh);

  // ---- 草木 ----
  const sc = new Scatter(20), gsc = new Scatter(9);
  const trees = [broadleaf(81), broadleaf(83), broadleaf(85, 0.25)];
  const tree = (x, z, k, s, solid = true) => { const ry = r.range(0, 6); sc.add('w' + k, trees[k].wood, V.wood, x, height(x, z) - 0.05, z, ry, s); sc.add('l' + k, trees[k].leaves, V.leaf, x, height(x, z) - 0.05, z, ry, s, { depth: V.leafDepth }); if (solid) world.cyl(x, z, trees[k].radius * s, 0, 6); };
  for (const [x, z] of [[-17, -15], [17, 15], [-16, 27], [16, -27], [-22, 4], [22, -4], [-18, -31], [18, 31]]) tree(x, z, r.int(0, 1), r.range(0.8, 1.05));
  for (let i = 0; i < (hi ? 150 : 70); i++) { const s = i % 2 ? -1 : 1, x = s * r.range(36, 55), z = r.range(-60, 60); tree(x, z, 2, r.range(0.9, 1.4), false); }
  for (let i = 0; i < 60; i++) tree(r.range(-45, 45), (i % 2 ? -1 : 1) * r.range(52, 68), 2, r.range(1, 1.4), false);
  const bs = [bush(31), bush(37)];
  for (let i = 0; i < (hi ? 150 : 80); i++) {
    const s = r() < 0.5 ? -1 : 1, wallSide = r() < 0.6;
    const x = wallSide ? s * r.range(7.4, 7.9) : s * r.range(15, 25), z = r.range(-HZ, HZ);
    if (Math.abs(z) < 3.4) continue;
    sc.add('b', bs[r.int(0, 1)], V.leaf, x, height(x, z) - 0.04, z, r.range(0, 6), r.range(0.35, wallSide ? 0.8 : 1.3), { depth: V.leafDepth, cast: hi, range: 70 });
  }
  const gc = [grassClump(11), grassClump(12, true)];
  for (let i = 0; i < (hi ? 4200 : 1600); i++) {
    let x = r.range(-HX - 4, HX + 4), z = r.range(-HZ - 4, HZ + 4);
    const u = r();
    if (u < 0.3) x = (r() < 0.5 ? -1 : 1) * (4.9 + r.range(-0.2, 0.25)); else if (u < 0.45) x = (r() < 0.5 ? -1 : 1) * r.range(7.6, 8.1);
    else if (Math.abs(x) < 8 && fbm2(x * 0.3 + 11, z * 0.3, 3) < 0.66) continue;
    if (Math.abs(x) > 8.15 && Math.abs(x) < 14.5) continue;
    gsc.add('g' + (r() < 0.45 ? 1 : 0), gc[r() < 0.45 ? 1 : 0], V.grass, x, height(x, z) - 0.02, z, r.range(0, 6), r.range(0.3, Math.abs(x) < 8 ? 0.55 : 1.0), { cast: false, range: hi ? 36 : 24 });
  }
  const lit = [leafLitter(14), leafLitter(18)];
  for (let i = 0; i < (hi ? 420 : 200); i++) { const x = r.range(-HX, HX), z = r.range(-HZ, HZ); gsc.add('lit', lit[r.int(0, 1)], V.litter, x, height(x, z) - 0.01, z, r.range(0, 6), r.range(0.8, 1.3), { cast: false, range: 26 }); }
  sc.build(root); gsc.build(root);

  const fx = [rain ? rainFall(hi ? 3200 : 1500) : dustMotes(hi ? 700 : 300, weather === 'clear' ? 0xffd9a0 : 0xbfc8cc, 0.01, 16, weather === 'clear' ? 0.36 : 0.16)];
  fx.forEach(o => root.add(o));

  const nav = new Nav(world, 1.0);
  const spawnLine = (z, ry) => [-6, -3.6, -1.2, 1.2, 3.6, 6, -4.8, 4.8].map(x => ({ x, z, ry }));
  const cover = [];
  for (const [x, z] of [[-2.2, 21.1], [-2.2, 18.9], [1.8, 8], [1.8, 5.8], [5.6, 15], [2.6, 14.6], [-6.8, 5.8], [-3.8, 4.4], [17, 12.6], [-17.5, 19.2], [23, 3.4], [-11, -9.6], [10, 9.6], [2.6, 0]]) { cover.push({ x, z }); cover.push({ x: -x, z: -z }); }
  return {
    id: 'town', scene, root, world, nav, env, out, audio: 'town', rain, indoor: false,
    spawns: [spawnLine(30, 0), spawnLine(-30, Math.PI)], bases: [{ x: 0, z: 31 }, { x: 0, z: -31 }], flag: { x: 0, z: 2.8 }, cover,
    targets: [[0, 17], [-6.6, 11], [6.6, 6], [-16, 6], [16, -4], [1, -9], [-2, -22], [22, 14], [-12, -9.5], [3, 23]],
    surface: (x, y, z) => Math.abs(x) < 4.9 || Math.abs(z) < 3 ? 'stone' : Math.abs(x) < 14 ? 'stone' : 'dirt',
    update(dt, t, cam) { windU.time.value = t; out.sky.userData.uniforms.time.value = t; sc.update(cam); gsc.update(cam); for (const o of fx) o.userData.update(dt, t); },
    overview: { pos: new THREE.Vector3(3, 5.5, 26), look: new THREE.Vector3(-2, 2, 0) },
  };
}
export { canvasTex };
