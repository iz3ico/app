/* ===== CameraManager：追走・観客席・コース横・上空・ゴール前 ===== */
import * as THREE from 'three';
import { COURSES, FINISH_S, STRAIGHT, trackPoint } from './20_track.js';
import { STAND_Z } from './40_world.js';

const V3 = THREE.Vector3;
export const CAM_LABEL = { grandstand: '観客席', trackside: 'コース横', follow: '追走', top: '上空', finish: 'ゴール前' };

export class CameraManager {
  constructor(camera) {
    this.camera = camera; this.mode = 'menu'; this.pos = new V3(0, 30, 120); this.look = new V3();
    this.p = new V3(); this.l = new V3(); this.fov = 55; this.t = 0; this.shake = 0; this.snap = true; this.fwd = new V3(1, 0, 0); this.sideS = 0;
  }
  set(mode) { if (mode !== this.mode) { this.mode = mode; this.snap = true; } }
  /* r: {sim, focus(Horse entry), views} */
  update(dt, r, shakeOn) {
    this.t += dt;
    const c = this.camera, P = this.p, L = this.l, t = this.t;
    let fov = 55, kp = 5, kl = 8, shake = 0;
    const sim = r.sim, f = r.focus;
    const tp = {};
    const at = e => trackPoint(sim.course.R, sim.startS + e.p, e.d, tp);
    if (this.mode === 'menu') {
      const lead = sim.order[0]; at(lead);
      const phase = (t / 9 | 0) % 3;
      if (this.phaseSeen !== phase) { this.phaseSeen = phase; this.snap = true; }
      if (phase === 0) { P.set(tp.x + tp.fx * 9 - tp.fz * 7, 2.6, tp.z + tp.fz * 9 + tp.fx * 7); L.set(tp.x - tp.fx * 3, 1.3, tp.z - tp.fz * 3); fov = 50; }
      else if (phase === 1) { P.set(tp.x - tp.fx * 16 + tp.fz * 3, 9, tp.z - tp.fz * 16 - tp.fx * 3); L.set(tp.x + tp.fx * 8, 1, tp.z + tp.fz * 8); }
      else { P.set(Math.sin(t * .06) * 170, 48, 40 + Math.cos(t * .06) * 130); L.set(0, 0, 20); fov = 48; }
    } else if (this.mode === 'follow' || this.mode === 'chase') {
      at(f);
      const want = new V3(tp.fx, 0, tp.fz);
      if (this.snap) this.fwd.copy(want); else this.fwd.lerp(want, 1 - Math.exp(-dt * 4)).normalize();
      const F = this.fwd, h = r.height || 1.8, k = Math.min(1, f.v / 19), portrait = c.aspect < 1;
      const back = (portrait ? 8.2 : 6.4) + k * .6 + h * .3, up = 2.4 + h * .75 + (portrait ? .9 : 0);
      P.set(tp.x - F.x * back, up, tp.z - F.z * back);
      /* 空に飛んだら見上げる。巨大化したら引く */
      const lift = f.y || 0, big = (f.size || 1) - 1;
      P.x -= F.x * big * 4; P.z -= F.z * big * 4; P.y += lift * .35 + big * 2;
      L.set(tp.x + F.x * 6, .9 + h * .25 + lift * .8 + big, tp.z + F.z * 6);
      fov = 58 + k * 9 + (f.boosting === 'spurt' || f.boostT > 0 ? 5 : 0) + (portrait ? 8 : 0); kp = 14; kl = 16;
      shake = f.v > 13 ? (f.v - 13) * .006 + (f.boosting === 'spurt' ? .025 : 0) : 0;
    } else if (this.mode === 'trackside') {
      const lead = f || sim.order[0]; at(lead);
      /* コース外側の定点カメラを順に使う */
      const s = sim.startS + lead.p, seg = Math.floor((s + 25) / 90);
      if (seg !== this.sideS) { this.sideS = seg; this.snap = true; }
      const cp = trackPoint(sim.course.R, seg * 90 + 20, sim.course.W + 5);
      P.set(cp.x, 2.4, cp.z); L.set(tp.x, 1.1, tp.z);
      const d = P.distanceTo(L); fov = Math.max(14, Math.min(55, 700 / d)); kp = 30; kl = 20;
    } else if (this.mode === 'grandstand') {
      let x = 0, z = 0; const top = sim.order.slice(0, 5);
      for (const e of top) { at(e); x += tp.x / top.length; z += tp.z / top.length; }
      P.set(Math.max(-55, Math.min(55, x * .55)), 13.5, STAND_Z - 3); L.set(x, .5, z);
      const d = P.distanceTo(L); fov = Math.max(8, Math.min(58, 900 / d)) * (c.aspect < 1 ? 1.5 : 1); kp = 3; kl = 6;
    } else if (this.mode === 'top') {
      let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
      for (const e of sim.horses) { at(e); minx = Math.min(minx, tp.x); maxx = Math.max(maxx, tp.x); minz = Math.min(minz, tp.z); maxz = Math.max(maxz, tp.z); }
      const cx = (minx + maxx) / 2, cz = (minz + maxz) / 2, size = Math.max(maxx - minx, (maxz - minz) * 1.6, 18);
      const hgt = Math.min(260, 26 + size * (c.aspect < 1 ? 1.5 : .85));
      P.set(cx, hgt, cz + hgt * .35); L.set(cx, 0, cz); fov = 50; kp = 3; kl = 4;
    } else if (this.mode === 'finish') {
      const fx = -STRAIGHT / 2 + FINISH_S, R = sim.course.R, W = sim.course.W;
      P.set(fx + 9, 2.6, R + W + 4.5); L.set(fx - 3, 1.1, R + W * .4);
      fov = c.aspect < 1 ? 78 : 56; kp = 8;
    } else if (this.mode === 'fixed') { P.copy(r.pos); L.copy(r.target); fov = r.fov || 50; }
    else return;
    if (this.snap) { this.pos.copy(P); this.look.copy(L); this.fov = fov; this.snap = false; }
    else {
      this.pos.lerp(P, 1 - Math.exp(-dt * kp)); this.look.lerp(L, 1 - Math.exp(-dt * kl)); this.fov += (fov - this.fov) * (1 - Math.exp(-dt * 4));
    }
    c.position.copy(this.pos);
    if (shake && shakeOn) { c.position.x += Math.sin(t * 61) * shake; c.position.y += Math.sin(t * 47) * shake * 1.4; }
    c.lookAt(this.look);
    if (Math.abs(c.fov - this.fov) > .01) { c.fov = this.fov; c.updateProjectionMatrix(); }
  }
}
