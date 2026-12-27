// ARMORY:装備の展示室。展示台・壁の棚・中央の大きな回転プレビュー。
import * as THREE from 'three';
import { sign, FONT } from '../world/kit.js';
import { envFromRoom } from '../core/sky.js';
import { TEAM } from '../chars/human.js';
import { ITEMS, ITEM_IDS, CATS, RARITY, DEFAULT_LOOKS, cloneLook } from './catalog.js';
import { makeItem } from './models.js';

export const ARMORY = { x: -11.5, z: -10.4, door: -8.35 };

// 装備を作り、中心をそろえて指定の大きさにする
function fitted(id, look, length, opt) {
  const item = makeItem(id, look, opt);
  const box = new THREE.Box3(); item.updateMatrixWorld(true);
  item.traverse(o => { if (o.isMesh) box.expandByObject(o); });
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const g = new THREE.Group(), k = length / Math.max(size.z, size.y * 1.7, size.x * 3);
  item.position.copy(mid).negate(); g.add(item); g.scale.setScalar(k);
  g.userData = { item, height: size.y * k, dispose() { item.userData.dispose(); g.removeFromParent(); } };
  return g;
}

export function buildArmory({ kit, M, root, world, renderer, hi }) {
  const C = ARMORY, group = new THREE.Group(); root.add(group);
  const studio = envFromRoom(renderer, { wall: 0x3a4048, floor: 0x22252a, ceil: 0x30343c, panels: [
    { w: 7, h: 1.4, color: 0xffffff, power: 6, pos: [0, 2.9, 1.5] }, { w: 1.6, h: 4, color: 0xbcd6ff, power: 3.5, pos: [-5.8, 0.6, 2] },
    { w: 1.6, h: 4, color: 0xffdcb4, power: 3, pos: [5.8, 0.6, -1] }, { w: 6, h: 0.5, color: 0xffffff, power: 2.5, pos: [0, 0.2, 5.8] }] });
  const env = studio.texture;

  // ---- 部屋の飾り(静止物) ----
  kit.box(M.dark, C.x, 0.005, C.z, 3.4, 0.012, 7.6, { grime: 0, cast: false });
  for (const s of [-1, 1]) kit.box(M.strip, C.x + s * 1.75, 0.012, C.z, 0.03, 0.008, 7.6, { grime: 0, cast: false });
  // 北の壁の棚
  for (const x of [-14.4, -11.5, -8.6]) {
    kit.box(M.wallDark, x, 0, -14.82, 2.6, 2.9, 0.08);
    for (const y of [0.55, 1.45, 2.35]) { kit.box(M.steel, x, y, -14.62, 2.45, 0.045, 0.36, { bevel: 0.006 }); kit.box(M.strip, x, y - 0.025, -14.45, 2.35, 0.016, 0.016, { grime: 0, cast: false }); }
    for (const sx of [-1.28, 1.28]) kit.box(M.frame, x + sx, 0, -14.62, 0.06, 2.75, 0.4);
  }
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const x of [-14.4, -11.5, -8.6]) for (let k = -2; k <= 2; k++) { // 下の段は収納ケース
    const h = 0.16 + rnd() * 0.2; kit.box(rnd() < 0.5 ? M.dark : M.cushion, x + k * 0.46, 0.6, -14.6, 0.38, h, 0.28, { bevel: 0.03, grime: 0 });
    kit.box(M.steel, x + k * 0.46, 0.6 + h * 0.6, -14.455, 0.1, 0.035, 0.012, { grime: 0 });
  }
  world.box(-11.5, -14.65, 8.8, 0.5, 0, 2.8);

  const own = [];
  const place = (id, look, length, x, y, z, ry, opt = {}) => {
    const g = fitted(id, look, length, { env, team: TEAM[0].hex, low: !hi, ...opt });
    g.position.set(x, y, z); g.rotation.y = ry; group.add(g); own.push(g); return g;
  };
  // 壁の棚:見た目を変えた例
  const sample = (id, over) => ({ ...cloneLook(DEFAULT_LOOKS[id]), ...over });
  const samples = [
    ['rifle', sample('rifle', { color: 'white', accent: 'pink', finish: 'gloss', pattern: 'sakura', fx: 'glow' }), -14.4, 1.72],
    ['sniper', sample('sniper', { color: 'olive', accent: 'lime', finish: 'matte', pattern: 'digital' }), -11.5, 1.72],
    ['smg', sample('smg', { color: 'gold', accent: 'white', finish: 'chrome', pattern: 'hex', fx: 'prism' }), -8.6, 1.74],
    ['shotgun', sample('shotgun', { color: 'cobalt', accent: 'cyan', finish: 'gloss', pattern: 'wave' }), -14.4, 2.6],
    ['classic', sample('classic', { color: 'crimson', accent: 'yellow', finish: 'satin', pattern: 'slash' }), -11.5, 2.64],
    ['compact', sample('compact', { color: 'violet', accent: 'pink', finish: 'metal', pattern: 'slash', acc: { charm: true } }), -8.6, 2.62],
  ];
  for (const [id, look, x, y] of samples) place(id, look, id === 'compact' ? 0.7 : 1.15, x, y, -14.55, -Math.PI / 2, { low: true });
  sign(group, 3.2, 0.34, -11.5, 3.3, -14.76, 0, (c, W, h) => { c.fillStyle = '#0c0f14'; c.fillRect(0, 0, W, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.5}px ${FONT}`; c.fillText('ARMORY　装備コレクション', W / 2, h * 0.54); }, { emissive: 1, px: 768 });

  // ---- 展示台 ----
  const stands = [], interact = [{ id: 'armory', x: C.x, z: C.z + 1.0, r: 1.8, label: '装備コレクションを開く' }];
  const layout = [
    ['rifle', -15.15, -13.3], ['smg', -15.15, -11.7], ['classic', -15.15, -10.1], ['shotgun', -15.15, -8.5], ['compact', -15.15, -6.9],
    ['sniper', -7.85, -13.3], ['pistol', -7.85, -11.7], ['grenade', -7.85, -10.1], ['knife', -7.85, -8.5],
  ];
  const rarityM = Object.fromEntries(Object.entries(RARITY).map(([k, r]) => [k, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: r.hex, emissiveIntensity: 2.6 })]));
  for (const [id, x, z] of layout) {
    const face = x < C.x ? 1 : -1, d = ITEMS[id], cat = CATS.find(c => c.id === d.cat);
    kit.box(M.wallDark, x, 0, z, 0.56, 0.86, 1.36, { bevel: 0.03 });
    kit.box(M.dark, x, 0.86, z, 0.66, 0.05, 1.46, { bevel: 0.012 });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 1.34), rarityM[d.rarity]); strip.position.set(x + face * 0.287, 0.8, z); group.add(strip);
    for (const k of [-0.22, 0.22]) kit.box(M.steel, x, 0.91, z + k, 0.05, 0.12, 0.035);
    sign(group, 0.92, 0.3, x + face * 0.292, 0.54, z, face * Math.PI / 2, (c, W, h) => {
      c.fillStyle = '#0e1014'; c.fillRect(0, 0, W, h); c.fillStyle = RARITY[d.rarity].css; c.fillRect(0, 0, 10, h);
      c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; c.font = `900 ${h * 0.3}px ${FONT}`; c.fillText(d.name, 30, h * 0.42);
      c.fillStyle = '#9fb0c4'; c.font = `600 ${h * 0.18}px ${FONT}`; c.fillText(`${cat.en}　${cat.jp}`, 30, h * 0.66);
      c.fillStyle = RARITY[d.rarity].css; c.font = `800 ${h * 0.17}px ${FONT}`; c.fillText(RARITY[d.rarity].name, 30, h * 0.89);
    }, { emissive: 0.85, px: 384, frame: false });
    const len = { sniper: 1.22, rifle: 1.12, shotgun: 1.18, classic: 0.95, smg: 0.9, compact: 0.72, pistol: 0.5, knife: 0.62, grenade: 0.5 }[id];
    const g = place(id, DEFAULT_LOOKS[id], len, x, 1.2, z, 0);
    stands.push({ id, g, x, z, len, face });
    world.box(x, z, 0.7, 1.5, 0, 1.6);
    interact.push({ id: 'armory', item: id, x: x + face * 0.95, z, r: 0.85, label: `${d.name} を見る` });
  }

  // ---- 中央のショーケース ----
  kit.cyl(M.dark, C.x, 0, C.z, 0.72, 0.8, 0.3, { seg: 56 }); kit.cyl(M.steel, C.x, 0.3, C.z, 0.56, 0.62, 0.05, { seg: 56 });
  world.cyl(C.x, C.z, 0.8, 0, 1.9);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const [R, y] of [[0.7, 0.305], [0.52, 0.355]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(R, 0.01, 8, 96), ringM); t.rotation.x = -Math.PI / 2; t.position.set(C.x, y, C.z); group.add(t); }
  // 背景の光る板(黒い装備でも形が分かるように)
  const back = sign(group, 2.5, 1.45, C.x, 1.34, C.z - 0.92, 0, (c, W, h) => {
    const g = c.createRadialGradient(W / 2, h / 2, 10, W / 2, h / 2, W * 0.55); g.addColorStop(0, '#8b95a3'); g.addColorStop(0.6, '#454d59'); g.addColorStop(1, '#171b21');
    c.fillStyle = g; c.fillRect(0, 0, W, h); c.strokeStyle = 'rgba(255,255,255,0.09)'; c.lineWidth = 2;
    for (let x = 0; x <= W; x += W / 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += W / 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  }, { emissive: 0.55, px: 512 });
  kit.box(M.frame, C.x, 0, C.z - 0.95, 0.12, 0.65, 0.05);
  const light = new THREE.PointLight(0xf2f6ff, 17, 11, 1.6); light.position.set(C.x, 3.1, C.z + 1.0); root.add(light);

  let show = null, showKey = '', open = false, yaw = 0, pitch = 0, zoom = 1, held = 0, t0 = 0;
  const api = {
    interact, group, env,
    // 中央に大きく出す装備を決める
    present(id, look, team) {
      const key = JSON.stringify([id, look, team]); if (key === showKey) return; 
      const changed = !show || show.userData.item.userData.id !== id;
      show?.userData.dispose(); show = fitted(id, look, id === 'grenade' || id === 'pistol' ? 0.92 : id === 'knife' || id === 'compact' ? 1.0 : 1.3, { env, team: TEAM[team].hex });
      showKey = key; show.position.set(C.x, 1.36, C.z); group.add(show);
      ringM.color.setHex(RARITY[ITEMS[id].rarity].hex).multiplyScalar(2.2);
      if (changed) { yaw = 0; pitch = 0; zoom = 1; held = 0; t0 = 0; }
    },
    setOpen(v) { open = v; },
    // 展示台の見た目も、いま選んでいるものにそろえる
    sync(looks, team) {
      for (const s of stands) {
        const key = JSON.stringify([looks[s.id], team]); if (key === s.key) continue; s.key = key;
        const y = s.g.position.y; s.g.userData.dispose(); own.splice(own.indexOf(s.g), 1);
        s.g = place(s.id, looks[s.id], s.len, s.x, y, s.z, 0, { team: TEAM[team].hex });
      }
    },
    drag(dx, dy) { yaw += dx * 0.012; pitch = Math.max(-0.7, Math.min(0.7, pitch + dy * 0.008)); held = 4; },
    zoomBy(k) { zoom = Math.max(0.6, Math.min(1.8, zoom * k)); },
    camera(aspect) {
      const fov = 34, tan = Math.tan(fov * Math.PI / 360), narrow = innerWidth <= 720;
      const bar = narrow ? 0 : Math.min(380, innerWidth * 0.48) / innerWidth;
      const dist = Math.min(4.9, Math.max(2.2, 1.45 / (2 * tan * aspect * (1 - bar)))) / zoom;
      return { pos: new THREE.Vector3(C.x, 1.52, C.z + dist), look: new THREE.Vector3(C.x, 1.3, C.z), fov,
        shiftX: narrow ? 0 : innerWidth * bar / 2, shiftY: narrow ? innerHeight * 0.27 : 0 };
    },
    update(dt, t, cam) {
      group.visible = cam.position.x < -6.3;
      back.visible = group.visible;
      if (!group.visible) return;
      held -= dt; t0 += dt;
      if (show) {
        const auto = held > 0 ? 0 : 1;
        if (auto) { yaw += dt * 0.42; pitch *= 1 - Math.min(1, dt * 0.8); }
        show.rotation.set(0, -Math.PI / 2 + (open ? yaw : t * 0.4), 0);
        show.rotateOnWorldAxis(new THREE.Vector3(1, 0, 0), open ? pitch : 0);
        show.position.y = 1.36 + Math.sin(t * 1.4) * 0.012;
        show.userData.item.userData.tick(t);
      }
      for (const s of stands) { s.g.rotation.y = Math.sin(t * 0.35 + s.z) * 0.22 + (s.face > 0 ? Math.PI : 0); s.g.userData.item.userData.tick(t + s.z); }
    },
    dispose() { studio.dispose(); show?.userData.dispose(); for (const g of own) g.userData.dispose(); },
  };
  api.present('rifle', DEFAULT_LOOKS.rifle, 0);
  return api;
}
export { ITEM_IDS };
