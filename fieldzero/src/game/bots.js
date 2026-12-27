// 参加者AI。見る(視界と遮り)→少し遅れて反応→撃つ。被弾したら手を上げて拠点へ歩いて戻る。
import * as THREE from 'three';
import { Human, randomLook, TEAM } from '../chars/human.js';
import { angDelta, clamp, damp, rng } from '../core/util.js';
import { makeItem } from '../gear/models.js';
import { DEFAULT_LOOKS } from '../gear/catalog.js';

// NPC が持つ長物(見た目のちがいだけ。撃ち方は共通)
const CARRY = ['rifle', 'classic', 'smg', 'rifle', 'shotgun', 'classic', 'sniper'];

export const LEVELS = {
  easy: { react: [0.75, 1.5], spread: 0.06, rate: 0.34, range: 26 },
  normal: { react: [0.45, 1.0], spread: 0.038, rate: 0.26, range: 34 },
  hard: { react: [0.25, 0.6], spread: 0.024, rate: 0.2, range: 42 },
};
const NAMES = ['SORA', 'REN', 'AOI', 'HARU', 'YUI', 'KAI', 'RIO', 'NAO', 'MIO', 'TOMA', 'SENA', 'ITSUKI', 'RIN', 'YAMATO'];
const EYE = new THREE.Vector3(), AIM = new THREE.Vector3(), DIR = new THREE.Vector3();

export class Bot {
  constructor(parent, team, index, level, seed) {
    this.r = rng(seed); this.team = team; this.level = LEVELS[level] || LEVELS.normal;
    this.name = NAMES[(index * 5 + team * 3 + seed) % NAMES.length];
    const carry = CARRY[(index + team * 3) % CARRY.length];
    this.human = new Human(randomLook(seed * 7 + index), { team, gear: () => makeItem(carry, DEFAULT_LOOKS[carry], { low: true, team: TEAM[team].hex }) });
    parent.add(this.human.group);
    this.pos = this.human.group.position; this.yaw = 0; this.aimPitch = 0;
    this.score = 0; this.hits = 0; this.hitsTaken = 0;
    this.reset(0, 0, 0);
  }
  reset(x, z, yaw, world) {
    this.pos.set(x, world ? world.floorAt(x, z, world.height(x, z) + 0.5) : 0, z); this.yaw = yaw;
    if (world && !this.human.legs) this.human.footwork((fx, fz, y) => world.floorAt(fx, fz, y, 0.3, 0.1));
    if (this.human.legs) this.human.legs.last = null;
    this.state = 'move'; this.out = false; this.path = []; this.target = null; this.think = this.r() * 0.3; this.react = 0; this.burst = 0; this.cool = 1 + this.r(); this.crouching = false;
    this.wait = 0; this.goal = null; this.hold = 0; this.speed = 0; this.immune = 1.5; this.stuck = 0; this.sync(0);
  }
  eyePos(v) { return v.set(this.pos.x, this.pos.y + (this.crouching ? 1.05 : 1.55), this.pos.z); }

  see(world, foe) {
    const dx = foe.pos.x - this.pos.x, dz = foe.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d > this.level.range * (foe.crouching ? 0.72 : 1)) return -1;
    const facing = Math.abs(angDelta(this.yaw, Math.atan2(-dx, -dz)));
    if (facing > 1.25 && d > 5) return -1;
    this.eyePos(EYE); AIM.set(foe.pos.x, foe.pos.y + (foe.crouching ? 0.85 : 1.25), foe.pos.z);
    return world.clear(EYE, AIM) ? d : -1;
  }

  goTo(nav, x, z) { this.path = nav.path(this.pos.x, this.pos.z, x, z, this.r); this.goal = { x, z }; }

  update(dt, ctx) {
    const { world, nav, bodies, mode } = ctx;
    this.immune = Math.max(0, this.immune - dt);
    this.think -= dt; this.cool -= dt;
    if (this.out) { this.updateOut(dt, ctx); return; }
    if (this.think <= 0) {
      this.think = 0.18 + this.r() * 0.08;
      let best = null, bd = 1e9;
      for (const b of bodies) { if (b.team === this.team || b.out) continue; const d = this.see(world, b); if (d >= 0 && d < bd) { bd = d; best = b; } }
      if (best && best !== this.target) { const [a, b] = this.level.react; this.react = a + this.r() * (b - a) + bd * 0.006; this.burst = 0; }
      this.target = best; this.tdist = bd;
      if (best && this.r() < 0.12) this.crouching = !this.crouching && bd > 9;
      if (!best && this.r() < 0.5) this.crouching = false;
    }
    let want = 0, face = null;
    const carrying = ctx.flag?.carrier === this;
    if (this.target && !this.target.out) {
      const t = this.target, dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z;
      face = Math.atan2(-dx, -dz);
      this.react -= dt;
      if (this.react <= 0 && this.cool <= 0 && Math.abs(angDelta(this.yaw, face)) < 0.25) this.shoot(ctx, t);
      if (!carrying) {
        // 近い遮蔽物へ寄る、なければ少し横に動く
        if (this.hold <= 0) {
          this.hold = 1.6 + this.r() * 2.2;
          let c = null, cd = 25;
          for (const p of ctx.cover) { const d = (p.x - this.pos.x) ** 2 + (p.z - this.pos.z) ** 2; if (d < cd) { cd = d; c = p; } }
          if (c && this.r() < 0.55) this.goTo(nav, c.x + (this.r() - 0.5), c.z + (this.r() - 0.5));
          else if (this.r() < 0.6) { const p = nav.random(this.r, this.pos.x, this.pos.z, 4); this.goTo(nav, p.x, p.z); }
          else this.path = [];
        }
        want = this.crouching ? 1.1 : 1.6;
      } else want = 3.9;
    } else {
      this.crouching = false;
      want = carrying ? 3.9 : mode === 'round' ? 2.4 : 3.1;
      if (!this.path.length) this.pickGoal(ctx);
    }
    this.hold -= dt;
    this.walk(dt, world, want, face);
    this.sync(dt);
  }

  pickGoal(ctx) {
    const { nav, flag, mode, map } = ctx, r = this.r;
    const enemyBase = map.bases[1 - this.team];
    let x, z, rad = 6;
    if (mode === 'flag' && flag) {
      if (flag.carrier === this) { x = enemyBase.x; z = enemyBase.z; rad = 1; }
      else if (flag.carrier && flag.carrier.team === this.team) { x = flag.carrier.pos.x; z = flag.carrier.pos.z; rad = 5; }
      else if (flag.carrier) { x = flag.carrier.pos.x; z = flag.carrier.pos.z; rad = 3; }
      else { x = flag.pos.x; z = flag.pos.z; rad = r() < 0.7 ? 1.2 : 9; }
    } else {
      const u = r();
      if (u < 0.4) { const c = ctx.cover[Math.floor(r() * ctx.cover.length)]; x = c.x; z = c.z; rad = 1; }
      else if (u < 0.75) { x = map.flag.x; z = map.flag.z; rad = 14; }
      else { x = enemyBase.x * 0.6; z = enemyBase.z * 0.6; rad = 9; }
    }
    const p = nav.random(r, x, z, rad);
    this.goTo(nav, p.x, p.z);
  }

  walk(dt, world, want, face) {
    let v = 0, dir = null;
    while (this.path.length) {
      const p = this.path[0], dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.6) { this.path.shift(); continue; }
      dir = Math.atan2(-dx, -dz); v = want;
      break;
    }
    const look = face ?? dir;
    if (look !== null && look !== undefined) this.yaw += clamp(angDelta(this.yaw, look), -6 * dt, 6 * dt);
    this.speed = damp(this.speed, v, 8, dt);
    if (dir !== null && this.speed > 0.05) {
      const px = this.pos.x, pz = this.pos.z;
      this.pos.x += -Math.sin(dir) * this.speed * dt; this.pos.z += -Math.cos(dir) * this.speed * dt;
      world.collide(this.pos, 0.3, 1.7);
      if (Math.hypot(this.pos.x - px, this.pos.z - pz) < this.speed * dt * 0.3) this.stuck += dt; else this.stuck = 0;
      if (this.stuck > 0.7) { this.path = []; this.stuck = 0; this.hold = 0; }
    }
    this.pos.y = damp(this.pos.y, world.floorAt(this.pos.x, this.pos.z, this.pos.y), 14, dt);
  }

  shoot(ctx, t) {
    if (this.burst <= 0) this.burst = 2 + Math.floor(this.r() * 4);
    this.burst--; this.cool = this.burst > 0 ? this.level.rate : 0.7 + this.r() * 0.8;
    this.eyePos(EYE); EYE.y -= 0.22;
    EYE.x += -Math.sin(this.yaw) * 0.55; EYE.z += -Math.cos(this.yaw) * 0.55;
    const d = this.tdist, lead = d / 58;
    AIM.set(t.pos.x, t.pos.y + (t.crouching ? 0.75 : 1.05), t.pos.z);
    AIM.y += 0.5 * 3.2 * lead * lead;
    DIR.copy(AIM).sub(EYE).normalize();
    const s = this.level.spread + Math.min(0.05, (t.speed || 0) * 0.009);
    DIR.x += (this.r() - 0.5) * 2 * s; DIR.y += (this.r() - 0.5) * 1.6 * s; DIR.z += (this.r() - 0.5) * 2 * s;
    this.aimPitch = Math.asin(clamp(DIR.y, -0.9, 0.9));
    ctx.pellets.fire(EYE, DIR, this.team, this);
    ctx.audio?.shot(EYE);
  }

  hit() { this.out = true; this.state = 'back'; this.hitsTaken++; this.path = []; this.target = null; this.crouching = false; this.back = 0; }

  updateOut(dt, ctx) {
    const { world, nav, map, mode } = ctx;
    this.back = (this.back || 0) + dt;
    const base = map.bases[this.team];
    if (this.back < 0.9) { this.speed = damp(this.speed, 0, 10, dt); this.sync(dt); return; }
    if (this.state === 'back') {
      if (!this.path.length) {
        if (Math.hypot(this.pos.x - base.x, this.pos.z - base.z) < 6) { this.state = 'wait'; this.wait = 4 + this.r() * 2; }
        else { const p = nav.random(this.r, base.x, base.z, 3); this.goTo(nav, p.x, p.z); if (!this.path.length) this.state = 'wait'; }
      }
      this.walk(dt, world, 3.4, null);
    } else {
      this.speed = damp(this.speed, 0, 10, dt);
      this.wait -= dt;
      if (this.wait <= 0 && mode !== 'round') { this.out = false; this.state = 'move'; this.immune = 1.5; }
    }
    this.sync(dt);
  }
  sync(dt) {
    this.human.group.rotation.y = this.yaw + Math.PI;
    if (dt) this.human.animate(dt, this.speed, { crouch: this.crouching, hit: this.out && this.state === 'back', pitch: this.target ? this.aimPitch : 0 });
  }
  dispose() { this.human.dispose(); }
}
export { TEAM };
