// CameraController / PlayerController：歩行・見回し・着席・移動演出・手
import * as THREE from 'three';
import { clamp, damp, smooth, isTouch } from './util.js';
import { Person } from './people.js';

export class Player {
  constructor(camera, canvas, uiRoot, save, audio) {
    this.cam = camera; this.save = save; this.audio = audio; this.canvas = canvas;
    this.pos = new THREE.Vector3(0, 0, 0); this.yaw = 0; this.pitch = 0; this.mode = 'menu'; this.colliders = []; this.floorAt = () => ({ y: 0, surface: 'stone' });
    this.keys = new Set(); this.stick = { x: 0, y: 0, id: null }; this.look = { id: null }; this.bob = 0; this.shake = 0; this.stepAcc = 0; this.eye = 1.56; this.baseFov = 68;
    const t = this.touchUI = document.createElement('div'); t.id = 'stick'; t.innerHTML = '<i></i>'; t.hidden = true; uiRoot.appendChild(t);
    addEventListener('keydown', e => { if (e.target && /INPUT|SELECT/.test(e.target.tagName)) return; this.keys.add(e.code); if (e.code.startsWith('Arrow') || e.code === 'Space') { if (this.mode === 'walk' || this.mode === 'seat') e.preventDefault(); } });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointerdown', e => this._down(e));
    addEventListener('pointermove', e => this._move(e)); addEventListener('pointerup', e => this._up(e)); addEventListener('pointercancel', e => this._up(e));
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('dblclick', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
  }
  get active() { return this.mode === 'walk' || this.mode === 'seat'; }
  _down(e) {
    if (!this.active) return;
    if (e.pointerType === 'touch') {
      if (this.mode === 'walk' && this.stick.id === null && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .3) { this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }; this.touchUI.hidden = false; this.touchUI.style.left = e.clientX + 'px'; this.touchUI.style.top = e.clientY + 'px'; this.touchUI.firstChild.style.transform = ''; }
      else if (this.look.id === null) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    } else {
      this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (document.pointerLockElement !== this.canvas && this.canvas.requestPointerLock) { try { const p = this.canvas.requestPointerLock(); p && p.catch && p.catch(() => { }); } catch (_) { } }
    }
  }
  _move(e) {
    if (!this.active) return; const k = .0024 * this.save.s.sens;
    if (document.pointerLockElement === this.canvas && e.pointerType === 'mouse') { this.yaw -= e.movementX * k * .9; this.pitch = clamp(this.pitch - e.movementY * k * .9, -1.25, 1.2); return; }
    if (e.pointerId === this.stick.id) { let x = (e.clientX - this.stick.ox) / 56, y = (e.clientY - this.stick.oy) / 56; const l = Math.hypot(x, y); if (l > 1) x /= l, y /= l; this.stick.x = x; this.stick.y = y; this.touchUI.firstChild.style.transform = `translate(${x * 40}px,${y * 40}px)`; }
    else if (e.pointerId === this.look.id) {
      const dx = e.clientX - this.look.x, dy = e.clientY - this.look.y; this.look.x = e.clientX; this.look.y = e.clientY;
      // 指を右へ → 右を見る、指を上へ → 上を見る
      const t = e.pointerType === 'touch' ? 1.9 : 1.2; this.yaw -= dx * k * t; this.pitch = clamp(this.pitch - dy * k * t, -1.25, 1.2);
    }
  }
  _up(e) { if (e.pointerId === this.stick.id) { this.stick = { id: null, x: 0, y: 0 }; this.touchUI.hidden = true; } if (e.pointerId === this.look.id) this.look = { id: null }; }
  release() { this.keys.clear(); this.stick = { id: null, x: 0, y: 0 }; this.touchUI.hidden = true; this.look = { id: null }; if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock(); }
  walk(x, z, yaw, pitch = -.05) { this.mode = 'walk'; this.pos.set(x, this.floorAt(x, z).y, z); this.yaw = yaw; this.pitch = pitch; }
  // 座る（parent の座標で位置を指定）
  seat(parent, local, yaw, pitch = -.12) { this.mode = 'seat'; this.seatParent = parent; this.seatLocal = local.clone(); this.seatYaw = yaw; this.yaw = 0; this.pitch = pitch; }
  fixed(pos, target) { this.mode = 'fixed'; this.fixPos = pos.clone(); this.fixTarget = target.clone(); }
  forward() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  _collide(p) {
    const r = .28;
    for (const c of this.colliders) {
      if (!c.on) continue;
      const nx = clamp(p.x, c.x0, c.x1), nz = clamp(p.z, c.z0, c.z1), dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = nx + dx / d * r; p.z = nz + dz / d * r; }
      else { const o = [[p.x - c.x0 + r, -1, 0], [c.x1 - p.x + r, 1, 0], [p.z - c.z0 + r, 0, -1], [c.z1 - p.z + r, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += o[1] * o[0]; p.z += o[2] * o[0]; }
    }
  }
  update(dt, t) {
    const cam = this.cam, set = this.save.s; this.moving = false;
    const shake = this.shake = damp(this.shake, 0, 7, dt);
    if (this.mode === 'walk') {
      const k = this.keys;
      let f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - this.stick.y;
      let r = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + this.stick.x;
      if (k.has('KeyQ')) this.yaw += dt * 1.8; if (k.has('KeyE') && false) this.yaw -= dt * 1.8;
      const l = Math.hypot(f, r); if (l > 1) f /= l, r /= l;
      const sp = (k.has('ShiftLeft') || k.has('ShiftRight') ? 4.4 : 2.5);
      if (l > .05) {
        const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), vx = (-sy * f + cy * r) * sp * dt, vz = (-cy * f - sy * r) * sp * dt, ox = this.pos.x, oz = this.pos.z;
        const n = Math.ceil(Math.hypot(vx, vz) / .12) || 1; for (let i = 0; i < n; i++) { this.pos.x += vx / n; this.pos.z += vz / n; this._collide(this.pos); }
        const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz); this.moving = moved > dt * .3;
        this.bob += moved * 3.9; this.stepAcc += moved; if (this.stepAcc > .72) { this.stepAcc = 0; this.audio.step(this.floorAt(this.pos.x, this.pos.z).surface); }
      }
      this.pos.y = damp(this.pos.y, this.floorAt(this.pos.x, this.pos.z).y, 10, dt);
      const b = this.moving ? set.shake : 0;
      cam.position.set(this.pos.x, this.pos.y + this.eye + Math.abs(Math.sin(this.bob)) * .034 * b + Math.sin(t * 1.6) * .004 * set.shake, this.pos.z);
      cam.position.x += Math.cos(this.yaw) * Math.cos(this.bob) * .018 * b; cam.position.z += -Math.sin(this.yaw) * Math.cos(this.bob) * .018 * b;
      cam.rotation.set(this.pitch - shake * .012, this.yaw, Math.cos(this.bob) * .003 * b, 'YXZ');
    } else if (this.mode === 'seat') {
      if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) this.yaw += dt * 1.6; if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) this.yaw -= dt * 1.6;
      const p = this.seatParent; p.updateMatrixWorld(); cam.position.copy(this.seatLocal).applyMatrix4(p.matrixWorld); this.pos.copy(cam.position); this.pos.y = 0;
      cam.rotation.set(this.pitch, p.rotation.y + this.seatYaw + this.yaw, 0, 'YXZ');
    } else if (this.mode === 'fixed') {
      cam.position.copy(this.fixPos); cam.position.y += Math.sin(t * 1.5) * .006 * set.shake - shake * .02 * set.shake; cam.lookAt(this.fixTarget.x + Math.sin(t * .4) * .02 * set.shake, this.fixTarget.y - shake * .012 * set.shake, this.fixTarget.z); this.pos.set(cam.position.x, 0, cam.position.z);
    }
  }
}

// 自分の腕（制服の袖と手袋）。カメラの子にする
export class Arms {
  constructor(camera) {
    const p = this.p = new Person('haru', { armsOnly: true });
    p.group.rotation.y = Math.PI; p.group.position.set(0, -1.50, -.02); camera.add(p.group);
    this.side = { L: new THREE.Vector3(), R: new THREE.Vector3() }; this.mode = 'idle'; this.press = 0; this.reachT = 0; this.t = 0; this._set(.0);
    p.group.visible = false;
  }
  show(mode) { this.mode = mode; this.p.group.visible = mode !== 'none'; this.reachT = 0; }
  push() { this.press = 1; }
  reach() { if (this.mode === 'idle') this.reachT = 1; }
  _set(walk) {
    const p = this.p, t = this.t; p.resetPose();
    // 腕の座標：人物は +Z 向き（画面の奥）。x>0 が左手
    for (const [s, x] of [['L', 1], ['R', -1]]) {
      let target, dir, normal, hint;
      if (this.mode === 'push') {
        // ゲームの「合図」の手ぶり。両手は離し、体に触れず、圧迫の姿勢には似せない
        const d = this.press * .04;
        target = new THREE.Vector3(x * .22, 1.235 - d, .47);
        dir = new THREE.Vector3(-x * .42, .3 + this.press * .12, 1); normal = new THREE.Vector3(-x * .12, -1, .3); hint = new THREE.Vector3(x, .1, -.4);
      } else {
        const sw = Math.sin(walk + (x > 0 ? 0 : Math.PI)), r = s === 'R' ? Math.sin(Math.PI * this.reachT) : 0;
        target = new THREE.Vector3(x * (.23 - r * .12), 1.13 + Math.sin(t * 1.5 + x) * .004 + r * .2 + sw * .012, .25 + r * .25 + sw * .03);
        dir = new THREE.Vector3(-x * .25, .1 + r * .5, 1); normal = new THREE.Vector3(-x, -.35, 0); hint = new THREE.Vector3(x * .7, -.6, -.4);
      }
      p.reach(s, target, hint); p.orient('wrist.' + s, dir.normalize(), normal.normalize()); p.curl(s, this.mode === 'push' ? .26 : .42);
    }
  }
  update(dt, walk) {
    if (!this.p.group.visible) return; this.t += dt; this.press = damp(this.press, 0, 11, dt); this.reachT = Math.max(0, this.reachT - dt * 1.8); this._set(walk);
  }
}
