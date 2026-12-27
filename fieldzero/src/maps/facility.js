// 施設:受付ロビー・装備ルーム・セーフゾーン・リザルトルームを一つの建物にまとめる。
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { World, Nav } from '../core/physics.js';
import { pbr, std, texture } from '../core/assets.js';
import { makeSky, envFromRoom } from '../core/sky.js';
import { rng } from '../core/util.js';
import { Kit, uvm, sign, canvasTex, FONT } from '../world/kit.js';
import { vegMaterials, broadleaf, conifer, bush, grassClump, Scatter, windU } from '../world/veg.js';
import { dustMotes, weatherEnv, propMaterials } from '../world/common.js';
import { Human, randomLook, TEAM, camoCanvas } from '../chars/human.js';
import { makeMarker } from '../chars/marker.js';
import { buildArmory, ARMORY } from '../gear/armory.js';
import { makeItem } from '../gear/models.js';

const L = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const H = 3.8, T = 0.2;

export async function build(ctx) {
  const hi = ctx.quality === 'high';
  const [floorW, concrete, plaster, planks, fabric, V, P] = await Promise.all([
    pbr('floor'), pbr('concrete'), pbr('plaster', { noO: true }), pbr('planks'), pbr('fabric'), vegMaterials(), propMaterials()]);
  const scene = new THREE.Scene();
  const root = new THREE.Group(); scene.add(root);
  const world = new World({ minX: -15.8, maxX: 15.8, minZ: -14.8, maxZ: 4.8 });
  const kit = new Kit({ grime: 0.1, chunk: 40 });

  const M = {
    wall: uvm(std(plaster, { color: 0xd9d6cf, rough: 0.92, ns: 0.6 }), 2.4),
    wallDark: uvm(std(plaster, { color: 0x3a3e44, rough: 0.85, ns: 0.6 }), 2.4),
    wood: uvm(std(planks, { color: 0x8c6a4a, rough: 0.7 }), 1.3),
    ceil: uvm(std(plaster, { color: 0x6a6d72, rough: 0.95 }), 2.0),
    lobbyFloor: uvm(std(concrete, { color: 0xd8d8d6, rough: 0.45, ns: 0.35 }), 3.2),
    woodFloor: uvm(std(floorW, { color: 0xc9b9a4, rough: 0.75 }), 2.2),
    concFloor: uvm(std(concrete, { color: 0xb9b9b6, rough: 0.72 }), 3.0),
    carpet: uvm(std(fabric, { color: 0x2a2f3a, rough: 1, noMap: true, ns: 1.5 }), 0.5),
    cushion: uvm(std(fabric, { color: 0x2d3138, rough: 0.95, noMap: true }), 0.4),
    steel: P.steel, dark: P.dark,
    white: uvm(new THREE.MeshStandardMaterial({ color: 0xdfe1e3, roughness: 0.35, metalness: 0.1 }), 1),
    frame: uvm(new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.35, metalness: 0.75 }), 1),
    lamp: uvm(new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xfff1dc, emissiveIntensity: 4.2 }), 1),
    strip: uvm(new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x9fc4ff, emissiveIntensity: 2.2 }), 1),
    stripR: uvm(new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff6a5c, emissiveIntensity: 2.0 }), 1),
  };
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfd8e2, roughness: 0.03, metalness: 0.9, transparent: true, opacity: 0.09, depthWrite: false, envMapIntensity: 1.5 });

  // 壁(当たり判定付き)。axis='x' は x 方向にのびる壁
  const wall = (mat, x0, z0, x1, z1, y0 = 0, y1 = H) => {
    const w = Math.max(T, Math.abs(x1 - x0)), d = Math.max(T, Math.abs(z1 - z0)), x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    kit.box(mat, x, y0, z, w, y1 - y0, d);
    if (y0 < 1.5) world.box(x, z, w, d, y0, y1);
    if (y0 === 0) { kit.box(M.frame, x, 0, z, w + 0.03, 0.1, d + 0.03, { grime: 0 }); }
  };
  const pane = (x0, z0, x1, z1, mull = 1.4) => { // ガラス壁
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / mull)), ang = Math.atan2(-(z1 - z0), x1 - x0), x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(len, H - 0.55), glass); g.position.set(x, (H - 0.55) / 2 + 0.12, z); g.rotation.y = ang; g.renderOrder = 3; root.add(g);
    for (let i = 0; i <= n; i++) kit.box(M.frame, x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n, 0.07, H - 0.4, 0.09, { ry: ang });
    for (const y of [0.0, H - 0.46]) kit.box(M.frame, x, y, z, len, 0.13, 0.12, { ry: ang });
    kit.box(M.wallDark, x, H - 0.4, z, len, 0.4, T, { ry: ang });
    world.box(x, z, len, 0.14, 0, H, ang);
  };
  const doorway = (mat, horizontal, at, fixed, label, sub, w = 2.6) => {
    // horizontal: 壁が x 方向(z=fixed)、そうでなければ z 方向(x=fixed)
    const y = 2.6;
    if (horizontal) { wall(mat, at - w / 2, fixed, at + w / 2, fixed, y, H); for (const s of [-1, 1]) kit.box(M.frame, at + s * (w / 2), 0, fixed, 0.09, y, T + 0.1); kit.box(M.frame, at, y - 0.04, fixed, w, 0.09, T + 0.1); }
    else { wall(mat, fixed, at - w / 2, fixed, at + w / 2, y, H); for (const s of [-1, 1]) kit.box(M.frame, fixed, 0, at + s * (w / 2), T + 0.1, y, 0.09); kit.box(M.frame, fixed, y - 0.04, at, T + 0.1, 0.09, w); }
    for (const side of [-1, 1]) {
      const px = horizontal ? at : fixed + side * (T / 2 + 0.045), pz = horizontal ? fixed + side * (T / 2 + 0.045) : at;
      const ry = horizontal ? (side > 0 ? 0 : Math.PI) : (side > 0 ? Math.PI / 2 : -Math.PI / 2);
      const [name, jp] = side > 0 ? label : sub;
      sign(root, 2.0, 0.46, px, 3.05, pz, ry, (c, W, h) => {
        c.fillStyle = '#121417'; c.fillRect(0, 0, W, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `800 ${h * 0.4}px ${FONT}`; c.fillText(name, W / 2, h * 0.38); c.fillStyle = '#9fb4cc'; c.font = `600 ${h * 0.22}px ${FONT}`; c.fillText(jp, W / 2, h * 0.76);
      }, { emissive: 0.9 });
    }
  };

  // ---- 床と天井 ----
  const floor = (mat, x0, z0, x1, z1) => kit.box(mat, (x0 + x1) / 2, -0.2, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, { cast: false, grime: 0 });
  floor(M.woodFloor, -16, -5, -7, 5); floor(M.concFloor, -7, -15, 7, -5); floor(M.carpet, 7, -5, 16, 5); floor(M.concFloor, -16, -15, -7, -5);
  let mirror = null;
  if (hi) {
    mirror = new Reflector(new THREE.PlaneGeometry(14, 10), { textureWidth: 1024, textureHeight: 640, color: 0x777a7e, multisample: 0 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, -0.004, 0); root.add(mirror);
    const gloss = M.lobbyFloor.clone(); gloss.transparent = true; gloss.opacity = 0.84; gloss.roughness = 0.4; gloss.userData.uvScale = 3.2;
    const g = new THREE.BoxGeometry(14, 0.001, 10); const u = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 3.2, p.getZ(i) / 3.2);
    const f = new THREE.Mesh(g, gloss); f.position.y = 0.0005; f.receiveShadow = true; root.add(f); gloss.vertexColors = false;
  } else floor(M.lobbyFloor, -7, -5, 7, 5);
  for (const [x0, z0, x1, z1] of [[-16, -5, -7, 5], [-7, -5, 7, 5], [7, -5, 16, 5], [-7, -15, 7, -5], [-16, -15, -7, -5]]) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    kit.box(M.ceil, cx, H, cz, x1 - x0 + 0.2, 0.22, z1 - z0 + 0.2, { grime: 0 });
    for (let x = x0 + 1.75; x < x1 - 0.5; x += 3.5) kit.box(M.frame, x, H - 0.22, cz, 0.16, 0.22, z1 - z0 - 0.2, { grime: 0 });
    for (let x = x0 + 3.5; x < x1 - 1; x += 3.5) for (const z of [cz - (z1 - z0) * 0.24, cz + (z1 - z0) * 0.24]) {
      kit.box(M.frame, x, H - 0.09, z, 0.36, 0.09, 1.76, { cast: false, grime: 0 });
      kit.box(M.lamp, x, H - 0.1, z, 0.26, 0.012, 1.66, { cast: false, grime: 0 });
    }
    for (const x of [x0 + 0.5, x1 - 0.5]) kit.cyl(M.frame, x, H - 0.34, cz, 0.16, 0.16, z1 - z0 - 0.4, { rx: Math.PI / 2, seg: 14, cast: false, grime: 0 });
  }

  // ---- 外壁と間仕切り ----
  pane(-7, 5, 7, 5); // ロビー南のガラス(入口)
  wall(M.wall, -16.1, 5, -7, 5); wall(M.wall, 7, 5, 16.1, 5);
  wall(M.wallDark, -16, -5, -16, 5);
  wall(M.wallDark, 16, -5, 16, 5);
  // 北側
  wall(M.wall, -16, -5, ARMORY.door - 1, -5); wall(M.wall, ARMORY.door + 1, -5, -7, -5);
  doorway(M.wall, true, ARMORY.door, -5, ['ARMORY', '装備展示室'], ['EQUIPMENT ROOM', '装備ルーム'], 2.0);
  // 展示室の外壁
  wall(M.wallDark, -16, -15, -16, -5); wall(M.wallDark, -16, -15, -7, -15);
  wall(M.wood, -7, -5, -1.3, -5); wall(M.wall, 1.3, -5, 7, -5);
  wall(M.wall, 7, -5, 16, -5);
  // ロビーの東西
  for (const x of [-7, 7]) { wall(M.wall, x, -5, x, -1.3); wall(M.wall, x, 1.3, x, 5); }
  doorway(M.wall, false, 0, -7, ['EQUIPMENT ROOM', '装備ルーム'], ['EQUIPMENT ROOM', '装備ルーム']);
  doorway(M.wall, false, 0, 7, ['RESULT ROOM', 'リザルトルーム'], ['RESULT ROOM', 'リザルトルーム']);
  doorway(M.wall, true, 0, -5, ['SAFE ZONE', 'セーフゾーン'], ['MAIN LOBBY', '受付ロビー']);
  // セーフゾーン
  wall(M.wall, -7, -15, -7, -5); wall(M.wall, 7, -15, 7, -5);
  pane(-7, -15, -2, -15); pane(2, -15, 7, -15);
  wall(M.wallDark, -2, -15, 2, -15);
  // フィールドへの扉
  for (const s of [-1, 1]) {
    kit.box(M.dark, s * 0.72, 0, -14.86, 1.36, 2.5, 0.07, { bevel: 0.02 });
    kit.box(M.steel, s * 0.18, 1.0, -14.8, 0.05, 0.4, 0.05);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.8), new THREE.MeshStandardMaterial({ color: 0x9fc4d8, roughness: 0.05, metalness: 0.9, emissive: 0x223038 })); g.position.set(s * 0.72, 1.75, -14.82); root.add(g);
  }
  sign(root, 2.9, 0.55, 0, 2.95, -14.84, 0, (c, W, h) => { c.fillStyle = '#e0ad3b'; c.fillRect(0, 0, W, h); c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${h * 0.38}px ${FONT}`; c.fillText('FIELD GATE ▲ ゴーグル着用', W / 2, h * 0.53); }, { px: 768 });

  // ---- 受付カウンター ----
  kit.box(M.wood, -3.9, 0, -3.1, 4.2, 1.02, 0.7, { bevel: 0.02 });
  kit.box(M.dark, -3.9, 1.02, -3.08, 4.4, 0.06, 0.82, { bevel: 0.012 });
  kit.box(M.strip, -3.9, 0.12, -2.735, 4.0, 0.025, 0.012, { grime: 0 });
  world.box(-3.9, -3.1, 4.3, 0.8, 0, 1.15);
  for (const x of [-4.8, -3.0]) { kit.box(M.frame, x, 1.08, -3.2, 0.06, 0.2, 0.06); kit.box(M.frame, x, 1.2, -3.22, 0.56, 0.36, 0.035, { rx: -0.08, bevel: 0.01 }); }
  kit.box(M.white, -3.9, 1.08, -2.95, 0.32, 0.015, 0.22, { bevel: 0.004 });
  kit.box(M.wallDark, -3.9, 0, -4.84, 5.2, 3.2, 0.06);
  for (let i = -6; i <= -1.8; i += 0.3) kit.box(M.wood, i, 0, -4.8, 0.07, 3.2, 0.05);
  sign(root, 3.0, 0.8, -3.9, 2.55, -4.74, 0, (c, W, h) => {
    c.fillStyle = '#0e1013'; c.fillRect(0, 0, W, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `900 ${h * 0.5}px ${FONT}`; c.fillText('FIELD ZERO', W / 2, h * 0.42); c.fillStyle = '#8fa4bd'; c.font = `600 ${h * 0.14}px ${FONT}`; c.fillText('AIRSOFT SPORTS FACILITY ／ RECEPTION 受付', W / 2, h * 0.79);
  }, { emissive: 1.1, px: 768 });

  // ---- 掲示・情報画面 ----
  const screens = [];
  const screen = (w, h, x, y, z, ry, draw, px = 640, glow = 0.85) => {
    const s = sign(root, w, h, x, y, z, ry, (c, W, hh) => draw(c, W, hh, 0), { emissive: glow, px });
    screens.push({ s, draw }); return s;
  };
  const head = (c, W, h, title, accent = '#4f91ee') => {
    c.fillStyle = '#0c0f14'; c.fillRect(0, 0, W, h); c.fillStyle = accent; c.fillRect(0, 0, W, 6);
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.font = `800 ${Math.round(W * 0.052)}px ${FONT}`; c.fillText(title, W * 0.05, h * 0.16);
  };
  const rows = (c, W, h, list, y0 = 0.3, dy = 0.14, fs = 0.04) => {
    c.font = `600 ${Math.round(W * fs)}px ${FONT}`;
    list.forEach(([a, b, col], i) => { const y = h * (y0 + dy * i); c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(W * 0.04, y - h * dy * 0.66, W * 0.92, h * dy * 0.86); c.fillStyle = '#dfe4ea'; c.textAlign = 'left'; c.fillText(a, W * 0.07, y); c.fillStyle = col || '#8fd3a0'; c.textAlign = 'right'; c.fillText(b, W * 0.93, y); });
  };
  const status = (c, W, h, k) => {
    head(c, W, h, 'GAME STATUS　試合状況');
    const d = new Date(), t = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    c.textAlign = 'right'; c.fillStyle = '#8fa4bd'; c.fillText(t, W * 0.95, h * 0.16);
    const s = ['受付中', 'プレー中', '準備中', '清掃中'];
    rows(c, W, h, [['WOODLAND　森', s[k % 2 ? 0 : 1]], ['INDUSTRIAL　倉庫', s[0]], ['ABANDONED TOWN　町', s[(k >> 1) % 2 ? 1 : 0]], ['OPEN FIELD　広場', s[0]], ['FREE PRACTICE　練習', '利用可', '#e0ad3b']], 0.32, 0.135, 0.036);
  };
  screen(1.9, 1.15, -6.88, 2.05, -3.2, Math.PI / 2, status);
  screen(1.9, 1.15, 1.9 + 0.55, 2.0, -4.87, 0, (c, W, h) => {
    head(c, W, h, 'SAFETY RULES　場内ルール', '#e0564c');
    rows(c, W, h, [['ゴーグルは外さない', '必須', '#ff8a7f'], ['当たったら手を上げる', 'HIT', '#e0ad3b'], ['セーフゾーンでは撃たない', '厳守', '#ff8a7f'], ['走るときは足元に注意', '注意', '#e0ad3b']], 0.34, 0.165, 0.038);
  });

  // ---- フィールド選択の大型パネル ----
  const thumbs = await Promise.all(['woodland', 'industrial', 'town', 'openfield'].map(n => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = `a/thumbs/${n}.jpg`; })));
  sign(root, 3.6, 2.2, 5.0, 1.75, -4.87, 0, (c, W, h) => {
    c.fillStyle = '#0c0f14'; c.fillRect(0, 0, W, h);
    c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; c.font = `900 ${W * 0.05}px ${FONT}`; c.fillText('FIELD SELECT　フィールド選択', W * 0.03, h * 0.11);
    ['WOODLAND', 'INDUSTRIAL', 'ABANDONED TOWN', 'OPEN FIELD'].forEach((n, i) => {
      const x = W * (0.03 + (i % 2) * 0.48), y = h * (0.16 + Math.floor(i / 2) * 0.42), w = W * 0.46, hh = h * 0.39;
      c.fillStyle = ['#2c4630', '#3c3f45', '#54493c', '#3c5a78'][i]; c.fillRect(x, y, w, hh);
      const im = thumbs[i]; if (im) { const s = Math.max(w / im.width, hh / im.height), sw = w / s, sh = hh / s; c.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, hh); }
      const g = c.createLinearGradient(0, y + hh * 0.55, 0, y + hh); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.85)'); c.fillStyle = g; c.fillRect(x, y, w, hh);
      c.fillStyle = '#fff'; c.font = `800 ${W * 0.033}px ${FONT}`; c.fillText(n, x + W * 0.015, y + hh - h * 0.022);
    });
  }, { emissive: 0.8, px: 1024 });
  kit.box(M.frame, 5.0, 0, -4.55, 0.5, 0.95, 0.32, { bevel: 0.02 }); kit.box(M.strip, 5.0, 0.96, -4.53, 0.44, 0.012, 0.28, { grime: 0 });
  world.box(5.0, -4.6, 0.6, 0.45, 0, 1.0);

  // ---- ベンチ ----
  const bench = (x, z, ry, len = 2.2) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    kit.box(M.wood, x, 0.4, z, len, 0.06, 0.46, { ry, bevel: 0.012 });
    kit.box(M.cushion, x, 0.46, z, len - 0.08, 0.055, 0.4, { ry, bevel: 0.025, grime: 0 });
    for (const k of [-len / 2 + 0.15, len / 2 - 0.15]) kit.box(M.frame, x + c * k, 0, z - s * k, 0.07, 0.4, 0.42, { ry });
    world.box(x, z, len, 0.48, 0, 0.55, ry);
  };
  bench(-4.6, 1.2, 0); bench(-4.6, 2.9, 0); bench(3.8, 2.4, Math.PI / 2, 2.4);
  // ロビーの低い机と植栽
  kit.box(M.dark, -4.6, 0.3, 2.05, 1.1, 0.05, 0.5, { bevel: 0.01 }); kit.box(M.frame, -4.6, 0, 2.05, 0.08, 0.3, 0.08);
  const planter = (x, z, s = 1) => { kit.cyl(M.wallDark, x, 0, z, 0.3 * s, 0.24 * s, 0.55 * s, { seg: 24 }); world.cyl(x, z, 0.32 * s, 0, 1.4); };
  const plants = [[-6.35, 4.3], [6.35, 4.3], [-0.0 - 1.9, -4.5], [6.4, -1.9], [-6.4, -13.9], [6.4, -13.9]];
  for (const [x, z] of plants) planter(x, z);

  // ---- 装備ルーム ----
  const PRE = new THREE.Vector3(-12.4, 0, 0.2);
  kit.cyl(M.dark, PRE.x, 0, PRE.z, 0.85, 0.92, 0.14, { seg: 48 });
  const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.014, 8, 80), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.4, 3.0) })); ringM.rotation.x = -Math.PI / 2; ringM.position.set(PRE.x, 0.145, PRE.z); root.add(ringM);
  world.cyl(PRE.x, PRE.z, 0.85, 0, 1.9);
  kit.box(M.wallDark, -15.86, 0, PRE.z, 0.05, 3.0, 3.4);
  for (const s of [-1, 1]) kit.box(M.strip, -15.82, 0.3, PRE.z + s * 1.55, 0.015, 2.4, 0.05, { grime: 0 });
  sign(root, 2.4, 0.42, -15.82, 2.72, PRE.z, Math.PI / 2, (c, W, h) => { c.fillStyle = '#0c0f14'; c.fillRect(0, 0, W, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.5}px ${FONT}`; c.fillText('YOUR LOADOUT', W / 2, h / 2); }, { emissive: 1 });
  // ロッカー
  const num = (n, x, y, z, ry) => sign(root, 0.2, 0.1, x, y, z, ry, (c, W, h) => { c.fillStyle = '#e8e9ea'; c.fillRect(0, 0, W, h); c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.7}px ${FONT}`; c.fillText(n, W / 2, h * 0.55); }, { px: 128, frame: false });
  for (let i = 0; i < 11; i++) {
    const x = -15.4 + i * 0.56;
    kit.box(i % 3 === 1 ? M.wallDark : M.dark, x, 0.08, -4.6, 0.54, 2.05, 0.55, { bevel: 0.012 });
    kit.box(M.steel, x + 0.18, 1.1, -4.31, 0.025, 0.16, 0.025);
    for (let k = 0; k < 3; k++) kit.box(M.frame, x, 1.75 + k * 0.05, -4.32, 0.28, 0.012, 0.012);
    if (i % 2 === 0) num(String(i + 1).padStart(2, '0'), x, 1.55, -4.315, 0);
  }
  world.box(-12.6, -4.6, 6.2, 0.6, 0, 2.2);
  bench(-12.6, -3.4, 0, 3.2);
  // 装備の棚(ベスト・ヘルメット・ゴーグルの箱)
  const r = rng(77);
  for (const x of [-8.1, -9.7]) {
    for (const y of [0.45, 1.15, 1.85]) kit.box(M.wood, x, y, 4.55, 1.5, 0.05, 0.55, { bevel: 0.008 });
    for (const sx of [-0.74, 0.74]) kit.box(M.frame, x + sx, 0, 4.55, 0.05, 2.3, 0.55);
    for (const y of [0.5, 1.2, 1.9]) for (let k = -1; k <= 1; k++) {
      const u = r();
      if (u < 0.34) { const g = new THREE.SphereGeometry(0.15, 24, 14, 0, 6.283, 0, 1.75); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: [0x23262a, 0x4b5138, 0x8b7b5d][r.int(0, 2)], roughness: 0.45, side: THREE.DoubleSide })); m.position.set(x + k * 0.45, y + 0.05, 4.52); m.scale.set(1, 0.95, 1.15); m.castShadow = true; root.add(m); }
      else if (u < 0.7) kit.box(M.cushion, x + k * 0.45, y, 4.52, 0.36, r.range(0.14, 0.3), 0.34, { bevel: 0.06, ry: r.range(-0.15, 0.15), grime: 0 });
      else kit.box(M.dark, x + k * 0.45, y, 4.52, 0.34, 0.14, 0.3, { bevel: 0.02 });
    }
    world.box(x, 4.55, 1.55, 0.6, 0, 2.3);
  }
  // マーカーの展示架(安全なセーフ展示)
  kit.box(M.dark, -13.3, 0.9, 4.62, 3.6, 0.07, 0.4, { bevel: 0.01 }); kit.box(M.wallDark, -13.3, 0.9, 4.86, 3.8, 1.3, 0.05);
  for (let i = 0; i < 4; i++) { const m = makeMarker(i % 2); m.position.set(-14.55 + i * 0.85, 1.55, 4.72); m.rotation.y = Math.PI / 2; root.add(m); }
  world.box(-13.3, 4.65, 3.8, 0.45, 0, 2.2);
  // 姿見
  if (hi) { const mr = new Reflector(new THREE.PlaneGeometry(1.4, 2.2), { textureWidth: 384, textureHeight: 600, color: 0x9aa0a6 }); mr.position.set(-15.88, 1.2, -2.9); mr.rotation.y = Math.PI / 2; root.add(mr); kit.box(M.frame, -15.93, 0.06, -2.9, 0.05, 2.3, 1.52); }

  const armory = buildArmory({ kit, M, root, world, renderer: ctx.renderer, hi });
  // 鏡の中には展示室を描かない(描画を軽くする)
  root.traverse(o => { if (!o.isReflector) return; const draw = o.onBeforeRender; o.onBeforeRender = (...a) => { const v = armory.group.visible; armory.group.visible = false; draw.apply(o, a); armory.group.visible = v; }; });

  // ---- セーフゾーン ----
  bench(-4.8, -7.6, 0, 3); bench(-4.8, -9.6, 0, 3); bench(-4.8, -11.6, 0, 3); bench(-1.9, -9.6, Math.PI / 2, 2.6);
  // 荷物棚
  for (const z of [-7.2, -9.2, -11.2]) {
    for (const y of [0.3, 0.95, 1.6]) kit.box(M.steel, 6.55, y, z, 0.7, 0.04, 1.8);
    for (const sz of [-0.88, 0.88]) for (const sx of [-0.33, 0.33]) kit.box(M.frame, 6.55 + sx, 0, z + sz, 0.04, 2.0, 0.04);
    for (const y of [0.34, 0.99, 1.64]) for (let k = -1; k <= 1; k++) if (r() < 0.8) kit.box([M.cushion, M.wallDark, M.dark][r.int(0, 2)], 6.55, y, z + k * 0.55, r.range(0.4, 0.6), r.range(0.18, 0.36), r.range(0.35, 0.5), { bevel: 0.08, ry: r.range(-0.1, 0.1), grime: 0 });
    world.box(6.55, z, 0.8, 1.85, 0, 2.0);
  }
  // スタッフカウンター
  kit.box(M.wood, 4.2, 0, -13.2, 2.6, 1.0, 0.65, { bevel: 0.02 }); kit.box(M.dark, 4.2, 1.0, -13.2, 2.8, 0.05, 0.75, { bevel: 0.01 });
  kit.box(M.frame, 3.4, 1.05, -13.2, 0.34, 0.22, 0.03, { bevel: 0.006 }); kit.box(M.white, 4.6, 1.05, -13.1, 0.24, 0.1, 0.18, { bevel: 0.02 });
  world.box(4.2, -13.2, 2.8, 0.75, 0, 1.1);
  // 給水ステーション
  const bottle = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.04, metalness: 0.5, transparent: true, opacity: 0.45, depthWrite: false });
  for (const x of [-6.3, -5.5]) {
    kit.box(M.white, x, 0, -13.9, 0.46, 1.02, 0.46, { bevel: 0.04 });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 28), bottle); b.position.set(x, 1.27, -13.9); root.add(b);
    kit.cyl(M.white, x, 1.48, -13.9, 0.06, 0.17, 0.07, { seg: 24 }); kit.box(M.strip, x, 0.82, -13.66, 0.14, 0.03, 0.012, { grime: 0 });
    world.box(x, -13.9, 0.5, 0.5, 0, 1.6);
  }
  kit.box(M.dark, -4.7, 0, -13.95, 0.35, 0.8, 0.35, { bevel: 0.03 });
  sign(root, 1.5, 0.36, -5.9, 2.0, -14.86 + 0.08, 0, (c, W, h) => { c.fillStyle = '#10324a'; c.fillRect(0, 0, W, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.5}px ${FONT}`; c.fillText('給水 WATER', W / 2, h / 2); });
  screen(2.6, 1.55, -6.88, 2.1, -9.6, Math.PI / 2, status, 768);
  screen(2.2, 1.35, 6.88, 2.55, -9.2, -Math.PI / 2, (c, W, h) => {
    head(c, W, h, 'MATCH RULES　遊び方', '#e0ad3b');
    rows(c, W, h, [['TEAM　チーム戦', '3分'], ['FLAG　旗運び', '3点先取'], ['ROUND　勝ち抜き', '3本先取'], ['PRACTICE　練習', '自由']], 0.34, 0.165, 0.038);
  });

  // ---- リザルトルーム ----
  let resultData = null;
  const drawResult = (c, W, h) => {
    c.fillStyle = '#080a0e'; c.fillRect(0, 0, W, h);
    const R = resultData;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    if (!R) { c.fillStyle = '#fff'; c.font = `900 ${W * 0.08}px ${FONT}`; c.fillText('RESULT', W / 2, h * 0.45); c.fillStyle = '#8fa4bd'; c.font = `600 ${W * 0.028}px ${FONT}`; c.fillText('まだ試合の記録がありません。受付でフィールドを選んでください。', W / 2, h * 0.62); return; }
    c.fillStyle = R.win === null ? '#fff' : R.win ? '#e0ad3b' : '#8b929b'; c.font = `900 ${W * 0.1}px ${FONT}`; c.fillText(R.win === null ? (R.mode === 'practice' ? 'COMPLETE' : 'DRAW') : R.win ? 'WIN' : 'LOSE', W / 2, h * 0.24);
    c.fillStyle = '#8fa4bd'; c.font = `600 ${W * 0.024}px ${FONT}`; c.fillText(`${R.modeName}　試合時間 ${Math.floor(R.duration / 60)}:${String(Math.floor(R.duration % 60)).padStart(2, '0')}`, W / 2, h * 0.33);
    if (R.mode !== 'practice') { c.font = `900 ${W * 0.085}px ${FONT}`; c.fillStyle = TEAM[0].css; c.fillText(R.scores[0], W * 0.36, h * 0.52); c.fillStyle = TEAM[1].css; c.fillText(R.scores[1], W * 0.64, h * 0.52); c.fillStyle = '#fff'; c.fillText('-', W / 2, h * 0.51); }
    const s = R.stats, items = [['個人得点', s.score], ['当てた数', s.hits], ['命中率', s.accuracy + '%'], ['当たった数', s.outs]];
    items.forEach(([k, v], i) => { const x = W * (0.14 + i * 0.24); c.fillStyle = '#8fa4bd'; c.font = `600 ${W * 0.022}px ${FONT}`; c.fillText(k, x, h * 0.66); c.fillStyle = '#fff'; c.font = `800 ${W * 0.055}px ${FONT}`; c.fillText(v, x, h * 0.78); });
    if (R.players.length) { c.font = `600 ${W * 0.022}px ${FONT}`; c.fillStyle = '#dfe4ea'; c.fillText(R.players.slice(0, 3).map((p, i) => `${i + 1}位 ${p.name} ${p.score}`).join('　／　'), W / 2, h * 0.91); }
  };
  const resultScreen = sign(root, 5.4, 2.7, 15.86, 1.95, 0, -Math.PI / 2, drawResult, { emissive: 0.95, px: 1280 });
  kit.box(M.dark, 13.6, 0, 3.55, 0.85, 0.45, 0.8, { bevel: 0.02 }); kit.box(M.dark, 13.6, 0, 2.72, 0.85, 0.28, 0.8, { bevel: 0.02 }); kit.box(M.dark, 13.6, 0, 4.38, 0.85, 0.18, 0.8, { bevel: 0.02 });
  for (const [z, n, y] of [[3.55, '1', 0.45], [2.72, '2', 0.28], [4.38, '3', 0.18]]) sign(root, 0.3, y * 0.7, 13.16, y * 0.5, z, -Math.PI / 2, (c, W, h) => { c.fillStyle = '#e0ad3b'; c.fillRect(0, 0, W, h); c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${h * 0.75}px ${FONT}`; c.fillText(n, W / 2, h * 0.55); }, { px: 128, frame: false });
  world.box(13.6, 3.55, 0.95, 2.5, 0, 2.2);
  for (const z of [-4.86, 4.86]) for (let i = 0; i < 4; i++) kit.box(i % 2 ? M.stripR : M.strip, 8.6 + i * 2.0, 0.4, z, 0.06, 2.6, 0.02, { grime: 0 });
  bench(10.6, -2.6, 0, 2.6); bench(10.6, 2.6, 0, 2.6);

  // ---- 屋外(窓の外) ----
  const env = weatherEnv('clear', { sunDir: new THREE.Vector3(-0.32, 0.55, 0.77).normalize(), sunI: 3.6, fogDensity: 0.004, fogColor: L(0.5, 0.6, 0.66), rays: 0, exposure: 1.2, bloom: 0.42, bloomThr: 1.25, aoRadius: 0.55, vignette: 0.26, sat: 1.0, lift: [0.004, 0.005, 0.008], gain: [1.01, 1, 0.985] });
  const sky = makeSky(env); scene.add(sky);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: 0x55603a, roughness: 1 }));
  { const t = await pbr('grass'); const m = t.map.clone(); m.repeat.set(70, 70); m.needsUpdate = true; ground.material.map = m; ground.material.color.set(0xb9c4a0); }
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.22; root.add(ground);
  kit.box(P.concrete, 0, -0.205, 7.5, 16, 0.06, 4.8, { cast: false }); kit.box(P.concrete, 0, -0.205, -17.2, 16, 0.06, 4.2, { cast: false });
  const trees = [broadleaf(61, 0.5), broadleaf(67, 0.5), conifer(71, 0.4)], sc = new Scatter(60);
  for (let i = 0; i < (hi ? 130 : 60); i++) {
    const south = i % 2 === 0, x = r.range(-32, 32), z = south ? r.range(13, 34) : r.range(-40, -22), k = r.int(0, 2), s = r.range(0.75, 1.15), ry = r.range(0, 6);
    sc.add('w' + k, trees[k].wood, V.wood, x, -0.2, z, ry, s); sc.add('l' + k, trees[k].leaves, V.leaf, x, -0.2, z, ry, s, { receive: false });
  }
  const bs = bush(5);
  for (let i = 0; i < 46; i++) { const x = r.range(-14, 14), z = i % 2 ? r.range(10, 13) : r.range(-22, -19); sc.add('b', bs, V.leaf, x, -0.22, z, r.range(0, 6), r.range(0.8, 1.5), { cast: false }); }
  for (const [x, z] of plants) sc.add('pl', bs, V.leaf, x, 0.45, z, r.range(0, 6), 0.75, { cast: false });
  const gc = grassClump(5);
  for (let i = 0; i < 700; i++) { const x = r.range(-16, 16), z = i % 2 ? r.range(10, 20) : r.range(-28, -19.5); sc.add('g', gc, V.grass, x, -0.22, z, r.range(0, 6), r.range(0.6, 1.1), { cast: false }); }
  sc.build(root);
  windU.sunDirW.value.copy(env.sunDir); windU.sunCol.value.copy(env.sunColor).multiplyScalar(0.8); windU.strength.value = 0.8;

  // ---- 光 ----
  const roomRT = envFromRoom(ctx.renderer, { wall: 0x6a6d72, floor: 0x4a453e, ceil: 0x3a3d42, panels: [
    { w: 1, h: 5, color: 0xfff2e0, power: 5, pos: [-2.5, 2.9, 0] }, { w: 1, h: 5, color: 0xfff2e0, power: 5, pos: [2.5, 2.9, 0] }, { w: 7, h: 3, color: 0xbfd8ff, power: 2.2, pos: [0, 0.6, 5.8] }] });
  scene.environment = roomRT.texture; scene.environmentIntensity = 0.95;
  scene.add(new THREE.HemisphereLight(0xdfe6f2, 0x6a5c48, 1.25));
  const sun = new THREE.DirectionalLight(env.sunColor, 3.4);
  sun.position.copy(env.sunDir).multiplyScalar(45); sun.castShadow = true;
  sun.shadow.mapSize.set(hi ? 4096 : 2048, hi ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 5, far: 90 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; scene.add(sun);
  const pl = (x, y, z, c, i, d = 11) => { const l = new THREE.PointLight(c, i, d, 1.7); l.position.set(x, y, z); scene.add(l); };
  pl(-3.5, 2.9, -2.4, 0xffe3bd, 9); pl(3.5, 2.9, 0.5, 0xfff0dd, 8); pl(-12, 3.0, 0.5, 0xffeeda, 10); pl(0, 3.0, -10, 0xf4f4ff, 14, 14); pl(12, 2.9, 0, 0xc9dcff, 8);
  const spot = new THREE.SpotLight(0xfff4e6, 22, 8, 0.55, 0.6, 1.5); spot.position.set(PRE.x + 1.6, 3.5, PRE.z + 1.2); spot.target.position.set(PRE.x, 0.9, PRE.z); scene.add(spot, spot.target);

  const motes = dustMotes(hi ? 260 : 100, 0xffedc8, 0.007, 10, 0.25); root.add(motes);
  kit.build(root);

  // ---- 人 ----
  const npcs = [];
  const npc = (look, x, z, yaw, { team = -1, sit = false, marker = false, wave } = {}) => {
    const h = new Human(look, { team, marker, shadow: true });
    h.group.position.set(x, 0, z); h.group.rotation.y = yaw; if (sit) h.blob.visible = false;
    root.add(h.group); npcs.push({ h, sit, wave, t: npcs.length * 1.3 });
    if (!sit) world.cyl(x, z, 0.26, 0, 1.7);
    return h;
  };
  const staff = { sex: 'f', skin: 1, hair: 'tail', hairColor: 1, head: 'cap', lens: 'clear', mask: false, gaiter: false, vest: false, gloves: false, pads: false, pack: false, color: 3, pattern: 'solid', pants: 1 };
  npc(staff, -3.9, -3.85, 0);
  npc({ ...staff, sex: 'm', hair: 'short', color: 1, vest: true, vestColor: 1 }, 4.3, -13.95, 0);
  npc(randomLook(101), -4.9, 1.2, 0, { sit: true, team: 0 });
  npc(randomLook(102), -3.95, 2.9, Math.PI, { sit: true });
  npc({ ...randomLook(103), head: 'none' }, 3.8, 2.0, -Math.PI / 2, { sit: true, team: 1 });
  npc(randomLook(104), 1.7, -1.6, -0.9, { team: 1 });
  npc(randomLook(105), 0.85, -2.25, 0.85, { team: 1 });
  npc(randomLook(106), -5.6, -7.6, 0, { sit: true, team: 0 });
  npc(randomLook(107), -4.4, -9.6, 0, { sit: true, team: 0 });
  npc(randomLook(108), -3.9, -11.6, Math.PI, { sit: true, team: 1 });
  npc(randomLook(109), 1.9, -12.6, Math.PI + 0.25, { team: 0 });
  npc({ ...randomLook(110), head: 'none', vest: false }, -5.6, -13.0, Math.PI - 0.4);
  npc(randomLook(111), -8.6, -2.2, 0.6, { team: 0 });
  npc({ ...randomLook(112), head: 'none', vest: false }, 10.0, -2.6, Math.PI / 2 - 0.2, { sit: true });
  // 装備ルームの自分の見本
  let preview = null, locker = null;
  const podium = [];

  const interact = [
    { id: 'field', x: 5.0, z: -3.9, r: 1.8, label: 'フィールドを選ぶ' },
    { id: 'field', x: -3.9, z: -2.0, r: 1.5, label: '受付：試合に申し込む' },
    { id: 'field', x: 0, z: -14.0, r: 1.7, label: 'フィールドへ出る' },
    { id: 'equip', x: PRE.x, z: PRE.z, r: 2.3, label: '装備と見た目を変える' },
    ...armory.interact,
    { id: 'rules', x: -5.6, z: -9.6, r: 1.6, label: 'ルールを読む' },
    { id: 'rules', x: 2.45, z: -3.8, r: 1.3, label: 'ルールを読む' },
    { id: 'result', x: 13.0, z: 0, r: 2.2, label: '直前の結果を見る' },
  ];
  let tick = 0, k = 0;
  return {
    id: 'facility', scene, root, world, env, indoor: true, interact, textures: ['floor', 'concrete', 'plaster', 'planks', 'fabric', 'leaves', 'grass', 'litter', 'bark', 'paint', 'rust', 'rubber', 'asphalt', 'corrugated'],
    spawnAt: { start: { x: 0.6, z: 3.7, yaw: 0.06 }, lobby: { x: 0, z: 2.6, yaw: 0 }, equip: { x: -9.6, z: 0.3, yaw: Math.PI / 2 }, safe: { x: 0, z: -6.4, yaw: 0.25 }, result: { x: 9.4, z: 0, yaw: -Math.PI / 2 }, armory: { x: ARMORY.door, z: -6.3, yaw: 0.62 } },
    surface: (x, y, z) => x < -7 ? 'wood' : 'stone',
    areaName(x, z) { if (z < -5 && x < -7) return { en: 'ARMORY', jp: '装備展示室' }; if (z < -5) return { en: 'SAFE ZONE', jp: 'セーフゾーン（発射禁止）' }; if (x < -7) return { en: 'EQUIPMENT ROOM', jp: '装備ルーム' }; if (x > 7) return { en: 'RESULT ROOM', jp: 'リザルトルーム' }; return { en: 'MAIN LOBBY', jp: '受付ロビー' }; },
    titleCam: t => ({ pos: new THREE.Vector3(1.4 + Math.sin(t * 0.07) * 2.2, 1.75, 4.2 - Math.sin(t * 0.045) * 0.5), look: new THREE.Vector3(-0.6 + Math.sin(t * 0.05) * 1.2, 1.35, -3.5) }),
    previewCam(aspect) {
      const narrow = innerWidth <= 720;
      const fov = 38, look = new THREE.Vector3(PRE.x, 1.02, PRE.z), pos = new THREE.Vector3(PRE.x + 3.4, 1.35, PRE.z);
      const tan = Math.tan(fov * Math.PI / 360);
      if (narrow) { const dist = 6.0; pos.x = PRE.x + dist; const shift = tan * dist * 0.4; pos.y -= shift; look.y -= shift; }
      else { const bar = Math.min(380, innerWidth * 0.48) / innerWidth; const shift = tan * 3.4 * aspect * bar; pos.z -= shift; look.z -= shift; }
      return { pos, look, fov };
    },
    turn: 0,
    setPreview(look, team = 0) {
      if (preview) { preview.dispose(); preview = null; }
      if (locker) locker.group.visible = !look;
      if (!look) return;
      preview = new Human(look, { team, marker: false, shadow: false });
      preview.group.position.set(PRE.x, 0.14, PRE.z); root.add(preview.group);
    },
    // 装備ルームの台には、いまの自分の装備を立たせておく
    setLocker(look, team, loadout) {
      if (locker) locker.dispose();
      const id = loadout.primary;
      locker = new Human(look, { team, shadow: false, gear: () => makeItem(id, loadout.looks[id], { team: TEAM[team].hex, low: !hi }) });
      locker.group.position.set(PRE.x, 0.14, PRE.z); locker.group.rotation.y = Math.PI / 2; root.add(locker.group);
    },
    setResult(R) {
      resultData = R; resultScreen.tex.userData.redraw(drawResult);
      podium.splice(0).forEach(h => h.dispose());
      const top = R.players.slice(0, 3);
      const spots = [[3.55, 0.45], [2.72, 0.28], [4.38, 0.18]];
      top.forEach((p, i) => { const h = new Human(randomLook(p.name.length * 31 + i + 5), { team: p.team, marker: false, shadow: false }); h.group.position.set(13.6, spots[i][1], spots[i][0]); h.group.rotation.y = -Math.PI / 2 - 0.42; root.add(h.group); podium.push(h); });
    },
    update(dt, t, cam, player) {
      windU.time.value = t; sky.userData.uniforms.time.value = t; motes.userData.update(dt, t);
      for (const n of npcs) {
        if (cam.position.distanceTo(n.h.group.position) > 22) continue;
        n.h.animate(dt, 0, { sit: n.sit });
      }
      for (const h of podium) h.animate(dt, 0, {});
      if (locker) locker.animate(dt, 0, {});
      if (preview) { this.turn += dt * 0.5; preview.group.rotation.y = Math.PI / 2 + Math.sin(this.turn) * 1.25; preview.animate(dt, 0, {}); }
      armory.update(dt, t, cam);
      tick += dt; if (tick > 6) { tick = 0; k++; for (const s of screens) s.s.tex.userData.redraw((c, W, h) => s.draw(c, W, h, k)); }
      // 鏡は近いときだけ
      if (mirror) mirror.visible = Math.abs(cam.position.x) < 12;
    },
    armory,
    dispose() { roomRT.dispose(); armory.dispose(); },
  };
}
export { Nav, camoCanvas, texture };
