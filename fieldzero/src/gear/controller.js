// 一人称で持つ装備:切り替え、動き、弾数、当たり判定。動きや数値はこのゲームだけの抽象的なもの。
import * as THREE from 'three';
import { ITEMS, ITEM_IDS } from './catalog.js';
import { makeItem, POINTS } from './models.js';
import { accentOf } from './materials.js';
import { Human, TEAM } from '../chars/human.js';
import { clamp, damp } from '../core/util.js';

const BASE = new THREE.Vector3(0.158, -0.182, -0.47);
// 装備ごとの持つ位置の調整
const OFFSET = {
  pistol: [-0.012, 0.028, -0.015], rifle: [0.004, -0.004, -0.02], smg: [0.004, -0.008, -0.04], classic: [0.006, -0.012, -0.015], shotgun: [0.004, 0.0, -0.01],
  compact: [-0.01, 0.022, -0.025], grenade: [-0.03, 0.04, -0.03], sniper: [0.014, -0.05, -0.04], knife: [-0.05, 0.055, -0.07],
};
// 構えて狙う時の位置:[照星・照門の高さ, 手前側の照門の前後位置, 目からの距離](装備の座標)
const SIGHT = {
  pistol: [0.074, -0.056, 0.4], rifle: [0.087, -0.04, 0.3], smg: [0.115, 0.095, 0.34], classic: [0.138, -0.055, 0.4],
  shotgun: [0.065, -0.04, 0.3], compact: [0.07, -0.02, 0.36],
};
const dirV = new THREE.Vector3(), muzzle = new THREE.Vector3(), tmp = new THREE.Vector3();
const bell = k => Math.sin(Math.PI * clamp(k, 0, 1));

export class Gear {
  constructor(match, { loadout, look, teamId, overlay, practice }) {
    this.m = match; this.loadout = loadout; this.team = teamId;
    this.slots = practice ? [...new Set([loadout.primary, loadout.secondary, ...ITEM_IDS])] : [loadout.primary, loadout.secondary];
    this.index = 0; this.items = {}; this.ammo = {}; this.cans = []; this.clouds = [];
    this.state = 'raise'; this.t = 0; this.cool = 0; this.recoil = 0; this.lower = 0; this.zoomOn = false; this.zoomed = false; this.aiming = false; this.ads = 0; this.inspectT = 0; this.flashT = 0; this.time = 0; this.wasFire = false;
    this.fp = new Human(look, { team: teamId, shadow: false, arms: true });
    this.root = new THREE.Group(); this.pivot = new THREE.Group(); this.root.add(this.pivot);
    this.fp.group.rotation.y = Math.PI; this.pivot.add(this.fp.group); overlay.scene.add(this.root);
    // 撃った瞬間の色の光
    this.flashM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    this.flash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.018, 1), this.flashM); this.flash.visible = false; this.pivot.add(this.flash);
    this.fx = new THREE.Group(); match.group.add(this.fx);
    this.refill(); this.equip();
  }
  get id() { return this.slots[this.index]; }
  get def() { return ITEMS[this.id]; }
  // 狙っている時の視野の角度(0 なら通常)
  get viewFov() { return this.zoomed ? this.def.zoom : this.aiming ? this.def.aim : 0; }
  refill() { for (const id of ITEM_IDS) this.ammo[id] = ITEMS[id].ammo; if (this.state === 'recharge') this.state = 'ready'; this.zoomOn = false; }

  // 今のスロットの装備を手に持たせる
  equip() {
    const id = this.id, P = POINTS[id];
    for (const it of Object.values(this.items)) it.visible = false;
    let it = this.items[id];
    if (!it) { it = this.items[id] = makeItem(id, this.loadout.looks[id], { team: TEAM[this.team].hex }); it.rotation.y = Math.PI; this.pivot.add(it); it.traverse(o => { o.frustumCulled = false; }); }
    it.visible = true; this.item = it;
    // ナイフは刃が見える向きに少し傾ける
    if (id === 'knife') it.rotation.set(0.75, Math.PI + 0.55, 0);
    const gun = this.fp.base.pose.gun;
    this.fp.group.position.set(gun.x, -gun.y, gun.z);
    // ナイフは傾けて持つので、手も傾けた後の柄の位置と向きに合わせる
    if (id === 'knife') {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI).multiply(it.quaternion);
      this.fp.holdAt(new THREE.Vector3(0, -0.038, -0.046).applyQuaternion(q), null, new THREE.Vector3(0, 0, 1).applyQuaternion(q));
    } else this.fp.holdAt(P.grip, P.fore);
    this.zoomOn = false;
    this.flashM.color.set(accentOf(this.loadout.looks[id].accent)).multiplyScalar(2.5);
    this.flash.position.set(-P.tip.x, P.tip.y, -P.tip.z - 0.012);
  }

  canUse(i) { return !(this.m.flag && this.m.flag.carrier === this.m.me) || ITEMS[this.slots[i]].slots.includes('secondary'); }
  select(i) {
    if (i === this.index || i < 0 || i >= this.slots.length) return false;
    if (!this.canUse(i)) { this.m.ev('旗を運んでいる間はサブ装備だけ', 'warn'); this.m.audio.gear('empty'); return false; }
    this.next = i; if (this.state !== 'lower') { this.state = 'lower'; this.t = 0; this.zoomOn = false; this.m.audio.gear('swap'); }
    return true;
  }
  cycle(step) {
    const n = this.slots.length, from = this.state === 'lower' ? this.next : this.index;
    for (let k = 1; k < n; k++) { const i = ((from + step * k) % n + n) % n; if (this.canUse(i)) return this.select(i); }
    return this.select(((from + step) % n + n) % n);
  }
  recharge() {
    const d = this.def;
    if (d.kind !== 'shot' || this.ammo[this.id] >= d.ammo || this.state !== 'ready') return;
    this.state = 'recharge'; this.t = 0; this.zoomOn = false; this.m.audio.gear('recharge', null, d.recharge);
  }

  update(dt, ctl, can, camera) {
    this.time += dt; this.t += dt; this.cool -= dt;
    const m = this.m;
    const pressed = ctl.fire && !this.wasFire; this.wasFire = ctl.fire;
    // 旗を持ったらサブに持ち替える
    if (!this.canUse(this.state === 'lower' ? this.next : this.index)) { const i = this.slots.findIndex((_, k) => this.canUse(k)); if (i >= 0) this.select(i); }
    if (can) {
      if (ctl.slot >= 0) this.select(ctl.slot);
      if (ctl.cycle) this.cycle(ctl.cycle);
    }
    if (this.state === 'lower' && this.t > 0.15) { this.index = this.next; this.state = 'raise'; this.t = 0; this.equip(); }
    else if (this.state === 'raise' && this.t > 0.22) this.state = 'ready';
    else if (this.state === 'recharge' && this.t > this.def.recharge) { this.ammo[this.id] = this.def.ammo; this.state = 'ready'; m.audio.gear('ready'); }
    else if (this.state === 'throw') {
      if (!this.released && this.t > 0.24) { this.released = true; this.item.visible = false; this.throwCan(camera); }
      if (this.t > 0.75) { this.state = 'raise'; this.t = 0; this.item.visible = true; if (this.ammo[this.id] <= 0) this.cycle(1); }
    } else if (this.state === 'swing') {
      if (!this.released && this.t > 0.13) { this.released = true; this.touch(camera); }
      if (this.t > 0.45) this.state = 'ready';
    }

    const d = this.def;
    const sights = !!(d.zoom || d.aim);
    if (can && ctl.zoomToggle && sights) this.zoomOn = !this.zoomOn;
    this.aiming = !!(can && sights && this.state === 'ready' && (this.zoomOn || ctl.zoom));
    this.zoomed = this.aiming && !!d.zoom; // 覗きレンズのある装備だけ、丸い視界になる
    if (this.aiming) this.inspectT = 0;
    if (can && ctl.inspect && this.state === 'ready') this.inspectT = 2.4;
    if (can && ctl.recharge) this.recharge();
    if (can && this.state === 'ready' && this.cool <= 0 && (d.auto ? ctl.fire : pressed)) this.use(camera);
    if (can && this.state === 'ready' && d.kind === 'shot' && this.ammo[this.id] <= 0 && this.cool <= 0) this.recharge();
    this.updateCans(dt);
  }

  use(camera) {
    const d = this.def, m = this.m, id = this.id;
    this.inspectT = 0;
    if (d.kind === 'swing') { this.cool = d.rate; this.state = 'swing'; this.t = 0; this.released = false; m.stats.shots++; m.audio.gear('swing'); return; }
    if (this.ammo[id] <= 0) { this.cool = 0.3; m.audio.gear('empty'); if (d.kind === 'throw') m.ev('缶は使い切った（復帰で補充）', 'warn'); return; }
    this.cool = d.rate;
    if (d.kind === 'throw') { this.state = 'throw'; this.t = 0; this.released = false; this.ammo[id]--; m.stats.shots++; m.audio.gear('throw'); return; }
    this.ammo[id]--; this.recoil = 1; this.flashT = 0.05; m.stats.shots++;
    // 画面の中心へ飛ぶように、手元の少し下から撃つ
    camera.getWorldDirection(dirV);
    const dist = Math.max(2, Math.min(60, m.map.world.ray(camera.position, dirV, 80, true)));
    const aim = camera.position.clone().addScaledVector(dirV, dist);
    muzzle.set(this.aiming ? 0 : 0.13, this.aiming ? -0.06 : -0.14, -0.7).applyQuaternion(camera.quaternion).add(camera.position);
    const base = aim.sub(muzzle), len = base.length(); base.normalize();
    base.y += 0.5 * d.drop * (len / d.speed) / d.speed; // わずかな落下を照準に合わせる
    const p = m.player, move = p.speed > 4 ? 0.022 : p.speed > 1 ? 0.01 : p.crouch ? 0.001 : 0.002;
    // 構えて狙うと、少し散りにくい
    const spread = d.zoom ? d.spread + (this.zoomed ? move * 0.25 : 0.02) : this.aiming ? d.spread * 0.75 + move * 0.4 : d.spread + move;
    const sent = [];
    for (let i = 0; i < d.pellets; i++) {
      tmp.copy(base);
      tmp.x += (Math.random() - 0.5) * 2 * spread; tmp.y += (Math.random() - 0.5) * 2 * spread; tmp.z += (Math.random() - 0.5) * 2 * spread;
      m.pellets.fire(muzzle, tmp, this.team, m.me, { speed: d.speed, drop: d.drop, life: d.life });
      if (m.net) sent.push(tmp.clone().normalize());
    }
    m.net?.sendFire(muzzle, sent, d);
    m.audio.gear(d.sound);
  }

  // ゴム製の刃でのタッチ
  touch(camera) {
    const m = this.m, p = m.player; camera.getWorldDirection(dirV);
    const fl = Math.hypot(dirV.x, dirV.z) || 1;
    let best = null, bd = 1e9;
    for (const b of m.bodies) {
      if (b === m.me || b.out || b.team === this.team) continue;
      const dx = b.pos.x - p.pos.x, dz = b.pos.z - p.pos.z, dist = Math.hypot(dx, dz);
      if (dist > this.def.range || Math.abs(b.pos.y - p.pos.y) > 1.4 || dist >= bd) continue;
      if (dist > 0.5 && (dx * dirV.x + dz * dirV.z) / (dist * fl) < 0.76) continue;
      if (!m.map.world.clear(camera.position, tmp.set(b.pos.x, b.pos.y + 1.0, b.pos.z))) continue;
      best = b; bd = dist;
    }
    if (best) m.onHit(best, { owner: m.me, v: dirV.clone(), direct: true }, false, new THREE.Vector3(best.pos.x, best.pos.y + 1.1, best.pos.z));
  }

  // 塗料の缶:放り投げて、少し後に色の霧が広がる
  throwCan(camera) {
    camera.getWorldDirection(dirV);
    const pos = camera.position.clone().addScaledVector(dirV, 0.5); pos.y -= 0.12;
    const v = dirV.clone().multiplyScalar(11.5); v.y += 2.6;
    const color = accentOf(this.loadout.looks.grenade.accent);
    this.addCan(pos, v, color, false);
    this.m.net?.sendCan(pos, v, color);
  }
  // 相手が投げた缶は見た目と霧だけ(当たりは投げた側が知らせる)
  remoteCan(pos, v, color) { if (this.cans.length < 16) this.addCan(pos, v, color, true); }
  addCan(pos, v, color, ghost) {
    const mesh = makeItem('grenade', this.loadout.looks.grenade, { low: true });
    mesh.position.copy(pos); this.fx.add(mesh);
    this.cans.push({ mesh, v: v.clone(), t: 0, color, ghost });
  }
  updateCans(dt) {
    const w = this.m.map.world;
    for (let i = this.cans.length - 1; i >= 0; i--) {
      const c = this.cans[i], p = c.mesh.position; c.t += dt;
      if (c.v.lengthSq() > 0.05) {
        c.v.y -= 9.8 * dt;
        const len = c.v.length() * dt; tmp.copy(c.v).normalize();
        const hit = w.ray(p, tmp, len, true);
        if (hit < len - 1e-4) { p.addScaledVector(tmp, Math.max(0, hit - 0.06)); c.v.multiplyScalar(-0.18); }
        else p.addScaledVector(c.v, dt);
        const floor = w.floorAt(p.x, p.z, p.y + 0.2) + 0.1;
        if (p.y < floor) { p.y = floor; c.v.y = Math.abs(c.v.y) * 0.25; c.v.x *= 0.5; c.v.z *= 0.5; }
        c.mesh.rotation.x += dt * 7; c.mesh.rotation.z += dt * 4;
      }
      if (c.t > ITEMS.grenade.fuse) { this.puff(c); c.mesh.userData.dispose(); this.cans.splice(i, 1); }
    }
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const q = this.clouds[i]; q.t += dt;
      const k = q.t / 1.6, pos = q.g.attributes.position.array, grow = 1 - Math.pow(1 - Math.min(1, q.t / 0.35), 3);
      for (let j = 0; j < q.dirs.length; j += 3) { pos[j] = q.at.x + q.dirs[j] * grow; pos[j + 1] = q.at.y + q.dirs[j + 1] * grow - k * k * 0.3; pos[j + 2] = q.at.z + q.dirs[j + 2] * grow; }
      q.g.attributes.position.needsUpdate = true; q.mat.opacity = 0.75 * (1 - k);
      if (k >= 1) { q.pts.removeFromParent(); q.g.dispose(); q.mat.dispose(); this.clouds.splice(i, 1); }
    }
  }
  puff(c) {
    const m = this.m, R = ITEMS.grenade.radius, at = c.mesh.position.clone(); at.y += 0.25;
    const n = 260, pos = new Float32Array(n * 3).fill(-999), dirs = new Float32Array(n * 3);
    for (let j = 0; j < n; j++) { const a = Math.random() * 6.283, u = Math.random() * 1.4 - 0.4, r = R * Math.cbrt(Math.random()) * 0.85; dirs.set([Math.cos(a) * Math.cos(u) * r, Math.sin(u) * r * 0.6, Math.sin(a) * Math.cos(u) * r], j * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (!this.dot) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); this.dot = new THREE.CanvasTexture(cv); }
    const mat = new THREE.PointsMaterial({ color: new THREE.Color(c.color).multiplyScalar(1.5), map: this.dot, size: 0.34, transparent: true, opacity: 0.75, depthWrite: false });
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; this.fx.add(pts);
    this.clouds.push({ pts, g, mat, dirs, at, t: 0 });
    m.audio.gear('puff', at);
    if (!c.ghost) for (const b of m.bodies) {
      if (b === m.me || b.out || b.team === this.team) continue;
      if (Math.hypot(b.pos.x - at.x, b.pos.z - at.z) > R || Math.abs(b.pos.y - at.y) > 2) continue;
      if (!m.map.world.clear(at, tmp.set(b.pos.x, b.pos.y + 1.0, b.pos.z))) continue;
      m.onHit(b, { owner: m.me, v: new THREE.Vector3(0, -1, 0), direct: true }, false, new THREE.Vector3(b.pos.x, b.pos.y + 1.1, b.pos.z));
    }
  }

  // 持ち方の動き(待機・歩き・反動・充填・持ち替え・振る・投げる・眺める)
  animate(dt, ctl, camera, holstered) {
    const p = this.m.player, id = this.id, o = OFFSET[id], a = p.bobAmp * p.bobScale;
    this.recoil = Math.max(0, this.recoil - dt * (this.def.kick > 1.5 ? 4 : 9));
    this.inspectT = Math.max(0, this.inspectT - dt); this.flashT -= dt;
    this.sway = this.sway || new THREE.Vector2();
    this.sway.x = damp(this.sway.x, clamp(-ctl.lookX * 0.6, -0.04, 0.04), 8, dt);
    this.sway.y = damp(this.sway.y, clamp(ctl.lookY * 0.6, -0.04, 0.04), 8, dt);
    this.lower = damp(this.lower, holstered ? 1 : p.running ? 0.45 : 0, 9, dt);
    // 構える度合い(0=腰の位置, 1=照準が画面の中央)
    const sight = SIGHT[id];
    this.ads = sight ? damp(this.ads, this.aiming ? 1 : 0, 16, dt) : 0;
    const w = this.ads, free = 1 - w, calm = 1 - w * 0.85;
    // 縦長の画面では中央に寄せ、少し奥へ置く
    const tall = 1 - clamp((camera.aspect - 0.45) / 1.0, 0, 1);
    const breathe = Math.sin(this.time * 1.7) * 0.0022;
    this.root.position.set(-tall * 0.098 * free + (Math.cos(p.bob) * 0.006 * a + this.sway.x) * calm, (Math.abs(Math.sin(p.bob)) * 0.008 * a + this.sway.y + breathe) * calm - this.lower * 0.13 * free + tall * 0.062 * free, -tall * 0.1 * free);
    const pv = this.pivot.position.set(BASE.x + o[0], BASE.y + o[1], BASE.z + o[2]);
    if (w > 0) { pv.x *= free; pv.y += (-sight[0] - pv.y) * w; pv.z += (sight[1] - sight[2] - pv.z) * w; }
    let rx = -this.lower * 0.35 * free, ry = (this.lower * 0.45 + this.sway.x * 0.8) * calm, rz = 0;
    const kick = this.def.kick || 0, rc = this.recoil;
    pv.z += rc * rc * 0.022 * kick; rx += rc * rc * 0.04 * kick * (1 - w * 0.65); pv.y += rc * rc * 0.004 * kick * free;
    const mv = this.item.userData.moving; mv.position.set(0, 0, 0); mv.rotation.set(0, 0, 0);
    if (id === 'pistol') mv.position.z = -rc * 0.022;
    else if (id === 'shotgun') { const k = 1 - clamp(this.cool / this.def.rate, 0, 1); if (this.cool > 0) mv.position.z = -bell((k - 0.25) / 0.5) * 0.06; }
    else if (id === 'compact' || id === 'sniper') mv.position.z = -rc * 0.03;
    else if (id === 'rifle') mv.position.z = -rc * 0.014;
    if (this.state === 'lower' || this.state === 'raise') { const k = this.state === 'lower' ? clamp(this.t / 0.15, 0, 1) : 1 - clamp(this.t / 0.22, 0, 1); pv.y -= k * k * 0.22; rx -= k * 0.9; }
    else if (this.state === 'recharge') {
      const k = this.t / this.def.recharge, s = bell(clamp(k * 1.05, 0, 1)) ** 0.5;
      rz += s * 0.55; rx += s * 0.18 + Math.sin(k * 25) * 0.012 * s; pv.y -= s * 0.03; pv.x -= s * 0.04;
      if (id === 'smg') mv.position.y = -bell(k) * 0.02;
      this.item.userData.mats.glow.emissiveIntensity = 1 + Math.abs(Math.sin(k * 20)) * 4;
    } else if (this.state === 'swing') {
      const k = clamp(this.t / 0.45, 0, 1), s = bell(k), sweep = k < 0.25 ? -k / 0.25 : -1 + (k - 0.25) / 0.3 * 2;
      // 回しすぎると、描いていない腕の付け根が見えるので、ひねりは小さくして手を前へ運ぶ
      ry += clamp(sweep, -1, 1) * 0.3 * s + s * 0.08; rz += s * 0.55; pv.x -= clamp(sweep, -1, 1) * 0.085 * s + 0.03 * s; pv.z -= s * 0.13; pv.y += s * 0.03;
    } else if (this.state === 'throw') {
      const k = this.t / 0.75;
      if (k < 0.32) { const q = k / 0.32; rx += q * 0.7; pv.y += q * 0.08; pv.z += q * 0.07; }
      else { const q = clamp((k - 0.32) / 0.68, 0, 1); rx += 0.7 - q * 2.0 * (1 - q * 0.3); pv.z += 0.07 - bell(q) * 0.16; pv.y += 0.08 - q * 0.18; }
    }
    if (this.inspectT > 0) { const k = 1 - this.inspectT / 2.4, s = bell(k) ** 0.45; ry += s * (1.1 - Math.sin(k * 6.283) * 0.55); rz += s * 0.35; pv.x -= s * 0.09; pv.y += s * 0.045; }
    this.pivot.rotation.set(rx, ry, rz);
    this.flash.visible = this.flashT > 0; if (this.flash.visible) this.flash.scale.setScalar(0.6 + Math.random() * 0.7);
    if (this.state !== 'recharge') this.item.userData.tick(this.time, this.sway.x * 3);
    else { const g = this.item.userData.mats.glow.emissiveIntensity; this.item.userData.tick(this.time); this.item.userData.mats.glow.emissiveIntensity = g; }
  }

  hud() {
    const d = this.def, id = this.id;
    return {
      name: d.name, cat: d.cat, kind: d.kind, ammo: this.ammo[id], max: d.ammo, zoom: !!(d.zoom || d.aim), zoomed: this.zoomed, aiming: this.aiming,
      progress: this.state === 'recharge' ? clamp(this.t / d.recharge, 0, 1) : d.kind === 'swing' ? 1 - clamp(this.cool / d.rate, 0, 1) : this.ammo[id] / d.ammo,
      recharging: this.state === 'recharge', index: this.index, count: this.slots.length, slots: this.slots.map(s => ITEMS[s].name),
    };
  }

  dispose() {
    for (const c of this.cans) c.mesh.userData.dispose();
    for (const q of this.clouds) { q.g.dispose(); q.mat.dispose(); }
    for (const it of Object.values(this.items)) it.userData.dispose();
    this.dot?.dispose(); this.flash.geometry.dispose(); this.flashM.dispose();
    this.fp.dispose(); this.root.removeFromParent(); this.fx.removeFromParent();
  }
}
