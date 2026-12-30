// 一人称の移動と視点。壁抜け防止、控えめな歩行揺れ、足音。
import * as THREE from 'three';
import { clamp, damp } from '../core/util.js';

export class Player {
  constructor(camera) {
    this.camera = camera; this.pos = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.vy = 0;
    this.crouch = false; this.eye = 1.62; this.speed = 0; this.bob = 0; this.bobAmp = 0; this.stepAcc = 0; this.distance = 0;
    this.radius = 0.32; this.frozen = false; this.baseFov = 72; this.bobScale = 1;
    this.vel = new THREE.Vector2();
  }
  place(world, x, z, yaw = 0) {
    this.pos.set(x, world.floorAt(x, z, world.height(x, z) + 0.5), z); this.yaw = yaw; this.pitch = 0; this.vy = 0; this.vel.set(0, 0); this.crouch = false; this.eye = 1.62;
  }
  look(dx, dy) { this.yaw -= dx; this.pitch = clamp(this.pitch - dy, -1.45, 1.45); }
  update(dt, ctl, world, onStep) {
    let f = this.frozen ? 0 : ctl.f, s = this.frozen ? 0 : ctl.s;
    const run = ctl.run && f > 0.3 && !this.crouch;
    const max = this.crouch ? 1.8 : run ? 5.6 : 3.5;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const tx = (-sin * f + cos * s) * max, tz = (-cos * f - sin * s) * max;
    this.vel.x = damp(this.vel.x, tx, 11, dt); this.vel.y = damp(this.vel.y, tz, 11, dt);
    const px = this.pos.x, pz = this.pos.z;
    // 薄い壁を抜けないように小分けで動かす
    const n = Math.max(1, Math.ceil(Math.hypot(this.vel.x, this.vel.y) * dt / 0.12));
    for (let i = 0; i < n; i++) {
      this.pos.x += this.vel.x * dt / n; this.pos.z += this.vel.y * dt / n;
      world.collide(this.pos, this.radius, this.crouch ? 1.2 : 1.75);
    }
    const moved = Math.hypot(this.pos.x - px, this.pos.z - pz);
    this.speed = moved / Math.max(dt, 1e-5); this.distance += moved;
    const floor = world.floorAt(this.pos.x, this.pos.z, this.pos.y);
    const grounded = this.pos.y <= floor + 0.04 && this.vy <= 0;
    if (ctl.jump && grounded && !this.frozen) { this.vy = 4.1; this.crouch = false; }
    this.vy -= 12.5 * dt; this.pos.y += this.vy * dt;
    if (this.pos.y <= floor) { if (this.vy < -3) onStep?.(1.4); this.pos.y = floor; this.vy = 0; }
    else if (grounded && this.vy <= 0 && this.pos.y - floor < 0.3) { this.pos.y = floor; this.vy = 0; }
    this.grounded = grounded;
    if (grounded && moved > 0) {
      this.stepAcc += moved;
      const stride = run ? 1.9 : this.crouch ? 1.1 : 1.45;
      if (this.stepAcc > stride) { this.stepAcc = 0; onStep?.(this.crouch ? 0.35 : run ? 1.15 : 0.75); }
    }
    this.running = run && this.speed > 4;
    this.eye = damp(this.eye, this.crouch ? 1.08 : 1.62, 12, dt);
    this.bobAmp = damp(this.bobAmp, grounded ? Math.min(1, this.speed / 3.5) : 0, 8, dt);
    this.bob += moved * (run ? 1.75 : 2.15);
    this.apply(dt);
  }
  apply(dt) {
    const c = this.camera, a = this.bobAmp * this.bobScale;
    const bx = Math.cos(this.bob) * 0.012 * a, by = Math.abs(Math.sin(this.bob)) * 0.022 * a;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    c.position.set(this.pos.x + cos * bx, this.pos.y + this.eye + by, this.pos.z - sin * bx);
    c.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    const fov = this.zoomFov || this.baseFov + (this.running ? 5 : 0);
    if (Math.abs(c.fov - fov) > 0.05) { c.fov = damp(c.fov, fov, this.zoomFov ? 18 : 9, dt || 0.016); c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
  }
}
