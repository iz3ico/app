/* ===== JockeyController（キー＋画面ボタン）と SpectatorController / パドック散歩 ===== */
import * as THREE from 'three';
import { PADDOCK } from './40_world.js';

const V3 = THREE.Vector3;
const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'spurt', ShiftLeft: 'crouch', ShiftRight: 'crouch' };

export class Keys {
  constructor() {
    this.k = new Set(); this.b = new Map();
    addEventListener('keydown', e => { const a = KEYMAP[e.code]; if (a) { this.k.add(a); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); } });
    addEventListener('keyup', e => { const a = KEYMAP[e.code]; if (a) { this.k.delete(a); if (e.code === 'Space') e.preventDefault(); } });
    addEventListener('blur', () => this.clear());
  }
  /* 画面ボタン：data-hold を持つ要素。指ごとに管理する */
  bind(root) {
    const up = e => { const el = this.b.get(e.pointerId); if (el) { el.classList.remove('on'); this.b.delete(e.pointerId); } };
    root.addEventListener('pointerdown', e => { const el = e.target.closest('[data-hold]'); if (!el) return; e.preventDefault(); this.b.set(e.pointerId, el); el.classList.add('on'); });
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    root.addEventListener('contextmenu', e => e.preventDefault());
  }
  has(a) { if (this.k.has(a)) return true; for (const el of this.b.values()) if (el.dataset.hold === a) return true; return false; }
  clear() { this.k.clear(); for (const el of this.b.values()) el.classList.remove('on'); this.b.clear(); }
}

export class JockeyController {
  constructor(keys) { this.keys = keys; }
  apply(entry) {
    const k = this.keys, i = entry.input;
    i.throttle = k.has('up') ? 1 : k.has('down') ? -1 : 0;
    i.lat = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
    i.spurt = k.has('spurt'); i.crouch = k.has('crouch');
  }
}

/* パドック：観客として歩き回り、馬を近くで見る */
export class PaddockWalk {
  constructor(keys, dom) {
    this.keys = keys; this.active = false; this.pos = new V3(); this.yaw = 0; this.pitch = -.08;
    this.stick = { x: 0, y: 0 }; this.onTap = null; this.horses = []; this.t = 0;
    let look = null, stick = null;
    dom.addEventListener('pointerdown', e => {
      if (!this.active) return;
      if (e.pointerType === 'touch' && e.clientX < innerWidth * .42 && e.clientY > innerHeight * .45 && !stick) stick = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, at: performance.now() };
      else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, at: performance.now() };
    });
    addEventListener('pointermove', e => {
      if (!this.active) return;
      if (look && e.pointerId === look.id) {
        const k = e.pointerType === 'touch' ? .0052 : .0038;
        /* 指を右へ→右を向く。上へ→上を向く */
        this.yaw -= (e.clientX - look.x) * k; this.pitch = Math.max(-.9, Math.min(.7, this.pitch - (e.clientY - look.y) * k));
        look.x = e.clientX; look.y = e.clientY;
      } else if (stick && e.pointerId === stick.id) {
        this.stick.x = Math.max(-1, Math.min(1, (e.clientX - stick.sx) / 56)); this.stick.y = Math.max(-1, Math.min(1, (e.clientY - stick.sy) / 56));
        stick.x = e.clientX; stick.y = e.clientY;
      }
    });
    const end = e => {
      const tap = q => q && e.pointerId === q.id && Math.hypot(e.clientX - q.sx, e.clientY - q.sy) < 9 && performance.now() - q.at < 450;
      if (this.active && e.type === 'pointerup' && (tap(look) || tap(stick))) this.onTap?.(e.clientX, e.clientY);
      if (look && e.pointerId === look.id) look = null;
      if (stick && e.pointerId === stick.id) { stick = null; this.stick.x = this.stick.y = 0; }
    };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    this.release = () => { look = stick = null; this.stick.x = this.stick.y = 0; };
  }

  /* views: [{view(Horse3D), entry}] を周回させる */
  open(list) {
    this.active = true; this.release(); this.t = 0;
    this.horses = list.map((h, i) => ({ ...h, a: i / list.length * Math.PI * 2, stopped: false, q: 0 }));
    this.pos.set(PADDOCK.x, 1.75, PADDOCK.z - 26); this.yaw = 0; const tall = innerHeight > innerWidth; this.pitch = tall ? -.1 : -.05; if (tall) this.pos.z += 2;
  }
  close() { this.active = false; this.release(); }

  update(dt) {
    this.t += dt;
    const k = this.keys;
    let mx = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0) + this.stick.x, mz = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0) - this.stick.y;
    const n = Math.hypot(mx, mz); if (n > 1) { mx /= n; mz /= n; }
    const sp = (k.has('crouch') ? 10 : 6) * dt, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    this.pos.x += (s * mz - c * mx) * sp; this.pos.z += (c * mz + s * mx) * sp;
    const dx = this.pos.x - PADDOCK.x, dz = this.pos.z - PADDOCK.z, r = Math.hypot(dx, dz);
    if (r > 38) { this.pos.x = PADDOCK.x + dx * 38 / r; this.pos.z = PADDOCK.z + dz * 38 / r; }
    /* 周回。ときどき「とまれ」の合図で全頭止まってしぐさをする */
    const stop = this.t % 24 > 17;
    for (const h of this.horses) {
      if (!stop) h.a += dt * 1.55 / 19.5;
      const x = PADDOCK.x + Math.cos(h.a) * 19.5, z = PADDOCK.z + Math.sin(h.a) * 19.5;
      h.view.root.position.set(x, 0, z);
      /* 止まっている間は客のほうを向く */
      const walk = Math.atan2(-Math.sin(h.a), Math.cos(h.a)), face = Math.atan2(this.pos.x - x, this.pos.z - z);
      const want = stop && Math.hypot(this.pos.x - x, this.pos.z - z) < 14 ? face : walk;
      let d = want - h.view.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      h.view.root.rotation.y += d * Math.min(1, dt * 4);
      h.q -= dt;
      if (stop && h.q <= 0 && Math.random() < dt * .25) { h.view.quirk = 2.6; h.q = 5; }
      h.view.update(dt, { speed: stop ? 0 : 1.55, state: stop ? 'idle' : 'run' });
    }
  }
  camera(cam) {
    cam.position.copy(this.pos);
    cam.rotation.set(0, 0, 0, 'YXZ'); cam.rotation.order = 'YXZ'; cam.rotation.y = this.yaw + Math.PI; cam.rotation.x = this.pitch;
  }
  /* 画面の点にいる馬を返す */
  pick(x, y, cam) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam);
    let best = null, bd = 1e9; const c = new V3();
    for (const h of this.horses) {
      c.copy(h.view.root.position); c.y += h.view.height * .5;
      if (ray.ray.distanceSqToPoint(c) > (h.view.height * .62) ** 2) continue;
      const d = c.distanceTo(cam.position); if (d < bd) { bd = d; best = h; }
    }
    return best;
  }
}

/* 観客の視点操作：AUTO はレースの局面でカメラを選ぶ */
export class SpectatorController {
  constructor() { this.cam = 'auto'; this.follow = 1; this.mine = 0; }
  pick(sim) {
    /* mine：賭けた馬をずっと追走する */
    if (this.cam === 'mine') return 'follow';
    if (this.cam !== 'auto') return this.cam;
    const rem = sim.D - sim.order[0].p;
    if (sim.firstTime) return 'finish';
    if (rem < 55) return 'finish';
    if (sim.t < 6) return 'trackside';
    return ['grandstand', 'follow', 'top', 'trackside'][((sim.t - 6) / 7 | 0) % 4];
  }
  followEntry(sim) { return this.cam === 'mine' ? sim.horses[this.mine - 1] : this.cam === 'auto' ? sim.order[0] : sim.horses[this.follow - 1]; }
}
