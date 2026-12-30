// 通信で来る相手の人物。届いた位置を少し遅らせてなめらかにつなぐ。当たりの判定は本人の端末がする。
import { Human, TEAM } from '../chars/human.js';
import { makeItem } from '../gear/models.js';
import { ITEMS } from '../gear/catalog.js';
import { angDelta, damp } from '../core/util.js';

const DELAY = 130; // ms

export class Remote {
  constructor(parent, info, team) {
    this.id = info.id; this.name = info.name; this.team = team; this.loadout = info.loadout; this.remote = true; this.isPlayer = false;
    this.weapon = info.loadout.primary;
    this.human = new Human(info.look, { team, gear: () => this.item() });
    parent.add(this.human.group);
    this.pos = this.human.group.position; this.yaw = 0; this.pitch = 0; this.speed = 0; this.crouching = false;
    this.out = false; this.walkingBack = false; this.immune = 0; this.away = false;
    this.score = 0; this.hits = 0; this.hitsTaken = 0; this.buf = []; this.path = [];
  }
  item() { return makeItem(this.weapon, this.loadout.looks[this.weapon], { low: true, team: TEAM[this.team].hex }); }
  setWeapon(id) {
    if (id === this.weapon || !ITEMS[id]) return;
    this.weapon = id;
    const h = this.human, old = h.marker;
    h.marker = this.item(); h.marker.position.copy(old.position); old.parent.add(h.marker);
    old.removeFromParent(); old.userData.dispose?.();
  }
  // 届いた状態 [x,y,z,yaw,pitch,しゃがみ,状態,無敵,装備]
  push(s) {
    this.buf.push({ t: performance.now(), x: s[0], y: s[1], z: s[2], yaw: s[3], pitch: s[4] });
    if (this.buf.length > 24) this.buf.shift();
    this.crouching = !!s[5]; this.walkingBack = s[6] === 1; this.out = s[6] !== 0; this.immune = s[7] ? 1 : 0;
    this.setWeapon(s[8]);
  }
  reset(x, z, yaw, world) {
    this.pos.set(x, world.floorAt(x, z, world.height(x, z) + 0.5), z); this.yaw = yaw;
    if (!this.human.legs) this.human.footwork((fx, fz, y) => world.floorAt(fx, fz, y, 0.3, 0.1));
    this.human.legs.last = null; this.buf.length = 0; this.out = false; this.walkingBack = false; this.speed = 0; this.sync(0);
  }
  update(dt) {
    const b = this.buf, at = performance.now() - DELAY;
    while (b.length > 2 && b[1].t <= at) b.shift();
    if (b.length) {
      const a = b[0], c = b[1] || a, k = c === a ? 1 : Math.max(0, Math.min(1, (at - a.t) / (c.t - a.t)));
      const x = a.x + (c.x - a.x) * k, y = a.y + (c.y - a.y) * k, z = a.z + (c.z - a.z) * k;
      const moved = Math.hypot(x - this.pos.x, z - this.pos.z);
      if (moved > 3) { if (this.human.legs) this.human.legs.last = null; } // 復帰などの瞬間移動
      else this.speed = damp(this.speed, Math.min(6, moved / Math.max(dt, 1e-3)), 10, dt);
      this.pos.set(x, y, z);
      this.yaw = a.yaw + angDelta(a.yaw, c.yaw) * k; this.pitch = a.pitch + (c.pitch - a.pitch) * k;
    }
    this.sync(dt);
  }
  sync(dt) {
    this.human.group.visible = !this.away;
    this.human.group.rotation.y = this.yaw + Math.PI;
    if (dt) this.human.animate(dt, this.speed, { crouch: this.crouching, hit: this.walkingBack, pitch: this.pitch });
  }
  hit() { this.out = true; this.walkingBack = true; this.hitsTaken++; }
  dispose() { this.human.dispose(); }
}
