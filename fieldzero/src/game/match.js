// 試合:開始の合図、時間、得点、被弾→待機→復帰、ラウンド、旗、練習の的、結果の集計。
import * as THREE from 'three';
import { Bot } from './bots.js';
import { Pellets } from './pellets.js';
import { Human, TEAM } from '../chars/human.js';
import { Gear } from '../gear/controller.js';
import { flag as makeFlag } from '../world/common.js';
import { clamp, damp, rng } from '../core/util.js';

export const MODES = {
  team: { name: 'TEAM MATCH', jp: 'チーム戦', desc: '制限時間3分。相手に当てた数が多いチームの勝ち。当たったら拠点で待ってから復帰。', time: 180 },
  flag: { name: 'FLAG MATCH', jp: 'フラッグ戦', desc: '中央の旗を取り、相手の拠点まで運ぶと1点。先に3点、または4分で多い方の勝ち。', time: 240, goal: 3 },
  round: { name: 'ROUND MATCH', jp: 'ラウンド戦', desc: '75秒の短いラウンド。当たったらそのラウンドは待機。先に3本取った方の勝ち。', time: 75, goal: 3 },
  practice: { name: 'FREE PRACTICE', jp: '自由練習', desc: '起き上がる的と動く的で練習。時間制限なし。メニューからいつでも終了。', time: 0 },
};

export class Match {
  constructor({ mode, map, player, teamId, look, loadout, level, teamSize, input, audio, hud, overlay, vibrate, net = null }) {
    Object.assign(this, { mode, map, player, team: teamId, input, audio, hud, overlay, vibrate, net });
    this.cfg = MODES[mode];
    this.r = rng((Math.random() * 1e9) | 0);
    this.group = new THREE.Group(); map.scene.add(this.group);
    this.pellets = new Pellets(this.group);
    this.bots = [];
    if (mode !== 'practice' && !net) {
      const seed = (Math.random() * 1e6) | 0;
      for (const t of [0, 1]) {
        const n = t === teamId ? teamSize - 1 : teamSize;
        for (let i = 0; i < n; i++) this.bots.push(new Bot(this.group, t, i, level, seed + t * 97 + i * 13 + 1));
      }
      const used = new Set();
      for (const b of this.bots) { let n = b.name, k = 2; while (used.has(n)) n = b.name + k++; b.name = n; used.add(n); }
    }
    this.me = { team: teamId, pos: player.pos, out: false, crouching: false, speed: 0, isPlayer: true, name: 'YOU', score: 0, hits: 0, hitsTaken: 0 };
    this.stats = { shots: 0, hits: 0, headHits: 0, outs: 0, streak: 0, best: 0, captures: 0, targets: 0, longest: 0 };
    this.scores = [0, 0]; this.round = 1; this.elapsed = 0; this.time = this.cfg.time;
        this.fade = 0; this.flash = 0; this.over = false;
    // 一人称の腕と装備
    this.gear = new Gear(this, { loadout, look, teamId, overlay, practice: mode === 'practice' });
    // 旗
    if (mode === 'flag') {
      const g = makeFlag(0xd9a02a, 'FLAG'); this.group.add(g);
      const ring = (x, z, color, r) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.12, r, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.8), transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(x, map.world.floorAt(x, z, map.world.height(x, z) + 0.5) + 0.05, z); this.group.add(m); return m; };
      this.flag = { mesh: g, home: map.flag, pos: { x: map.flag.x, z: map.flag.z }, carrier: null, back: 0 };
      this.rings = [ring(map.bases[0].x, map.bases[0].z, TEAM[0].hex, 3), ring(map.bases[1].x, map.bases[1].z, TEAM[1].hex, 3)];
      this.homeRing = ring(map.flag.x, map.flag.z, 0xd9a02a, 1.3);
      this.resetFlag();
    }
    if (mode === 'practice') this.makeTargets();
    hud.setup({ mode: this.cfg, teamId, practice: mode === 'practice', goal: this.cfg.goal });
    this.startRound(true);
  }

  // ---------- オンライン対戦:相手の出入りと、届いた出来事 ----------
  addRemote(r, slot) { this.bots.push(r); const p = this.spawnFor(r.team, slot); r.reset(p.x, p.z, p.ry, this.map.world); }
  removeRemote(r) {
    const i = this.bots.indexOf(r); if (i < 0) return;
    this.bots.splice(i, 1);
    if (this.flag?.carrier === r) this.dropFlag(r);
    r.dispose();
  }
  remoteFire(r, from, dirs, opts, sound) {
    for (const d of dirs) this.pellets.fire(from, d, r.team, r, opts);
    this.audio.gear(sound, from);
  }
  // 相手の刃や色の霧が自分に届いた
  taggedBy(r, head) {
    if (r.team === this.team) return;
    this.onHit(this.me, { owner: r, v: new THREE.Vector3(0, -1, 0) }, head, this.player.pos.clone().setY(this.player.pos.y + 1.1));
  }
  remoteHit(victim, by, head) { if (this.phase === 'play' || this.phase === 'roundEnd') { victim.hit(); this.credit(victim, by, head); } }
  dropFlag(victim) { this.flag.carrier = null; this.flag.back = 6; this.flag.pos.x = victim.pos.x; this.flag.pos.z = victim.pos.z; this.ev('旗が落ちた', 'warn'); }
  // 進行役が決めた時間・得点・旗
  snapshot() {
    const f = this.flag, id = b => !b ? null : b === this.me ? this.net.id : b.id;
    return { ph: this.phase, t: this.time, c: this.count, sc: this.scores, rd: this.round, fl: f && { c: id(f.carrier), x: f.pos.x, z: f.pos.z, b: f.back } };
  }
  applyState(s) {
    if (this.phase === 'end' || !s || !Array.isArray(s.sc)) return;
    const before = [...this.scores];
    if (Number.isInteger(s.rd) && s.rd > this.round && s.rd < 20) { this.round = s.rd; this.startRound(false); }
    this.scores = [s.sc[0] | 0, s.sc[1] | 0];
    if (Number.isFinite(s.t)) this.time = s.t;
    const scored = [0, 1].find(t => this.scores[t] > before[t]);
    if (this.mode === 'flag' && scored !== undefined) { this.ev(`${TEAM[scored].jp}チーム 得点！`, scored === this.team ? 'good' : 'warn'); this.audio.whistle(); this.audio.chime(scored === this.team); }
    if (s.ph === 'count' && this.phase === 'count' && Number.isFinite(s.c)) this.count = s.c;
    else if (s.ph === 'play' && this.phase === 'count') this.count = Math.min(this.count, 0.01);
    else if (s.ph === 'roundEnd' && this.phase === 'play') {
      this.phase = 'roundEnd'; this.audio.whistle();
      this.hud.center(scored === undefined ? 'DRAW' : `${TEAM[scored].name} WIN`, `ROUND ${this.round}　${this.scores[0]} - ${this.scores[1]}`, 3000);
    } else if (s.ph === 'end') this.finish();
    const f = this.flag;
    if (f && s.fl) {
      const c = s.fl.c === null ? null : s.fl.c === this.net.id ? this.me : this.bots.find(b => b.id === s.fl.c) || null;
      if (c && c !== f.carrier) { this.ev(c === this.me ? '旗を取った！ 相手の拠点へ' : `${c.name} が旗を取った`, c.team === this.team ? 'good' : 'warn'); this.audio.tone(988, 0.3, 0.2, 'triangle'); }
      f.carrier = c;
      if (!c && Number.isFinite(s.fl.x) && Number.isFinite(s.fl.z)) { f.pos.x = s.fl.x; f.pos.z = s.fl.z; }
    }
  }

  get bodies() { return this.targets ? [this.me, ...this.targets] : [this.me, ...this.bots]; }

  makeTargets() {
    const boardM = new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.55, metalness: 0.15 });
    const faceM = new THREE.MeshStandardMaterial({ color: 0xc23b33, roughness: 0.6, emissive: 0x220503 });
    const postM = new THREE.MeshStandardMaterial({ color: 0x33373c, roughness: 0.45, metalness: 0.7 });
    const shape = new THREE.Shape(); shape.moveTo(-0.24, 0); shape.lineTo(0.24, 0); shape.lineTo(0.28, 0.52); shape.quadraticCurveTo(0.26, 0.66, 0.08, 0.68); shape.lineTo(-0.08, 0.68); shape.quadraticCurveTo(-0.26, 0.66, -0.28, 0.52); shape.closePath();
    const torso = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 12 });
    this.targets = this.map.targets.map(([x, z], i) => {
      const g = new THREE.Group(), hinge = new THREE.Group();
      const y = this.map.world.floorAt(x, z, this.map.world.height(x, z) + 0.6);
      g.position.set(x, y, z);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.35), postM); base.position.y = 0.04; g.add(base);
      hinge.position.y = 0.08; g.add(hinge);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 10), postM); post.position.y = 0.35; hinge.add(post);
      const t = new THREE.Mesh(torso, boardM); t.position.set(0, 0.68, -0.018); hinge.add(t);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 28).rotateX(Math.PI / 2), boardM); head.position.y = 1.5; hinge.add(head);
      for (const [r0, r1] of [[0.001, 0.05], [0.09, 0.13]]) for (const s of [-1, 1]) { const rm = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 32), faceM); rm.position.set(0, 1.06, s * 0.03); if (s < 0) rm.rotation.y = Math.PI; hinge.add(rm); }
      g.traverse(o => { if (o.isMesh) o.castShadow = false; });
      this.group.add(g);
      return { pos: g.position, g, hinge, team: 1 - this.team, out: false, crouching: false, speed: 0, down: 0, x0: x, z0: z, move: i % 3 === 1 ? 1.4 + (i % 4) * 0.3 : 0, phase: i * 1.7, name: 'TARGET' };
    });
  }

  spawnFor(team, i) { const l = this.map.spawns[team]; return l[i % l.length]; }

  startRound(first) {
    const map = this.map, idx = [0, 0];
    const s = this.spawnFor(this.team, this.net ? this.net.slot(this.net.id) : idx[this.team]++);
    this.player.place(map.world, s.x, s.z, s.ry);
    this.me.out = false; this.myState = 'active'; this.immune = 2;
    for (const b of this.bots) { const p = this.spawnFor(b.team, this.net ? this.net.slot(b.id) : idx[b.team]++); b.reset(p.x, p.z, p.ry, map.world); }
    this.pellets.clear(); this.gear?.refill();
    if (this.mode === 'practice') { this.phase = 'count'; this.count = 1.2; }
    else { this.phase = 'count'; this.count = first ? 3.6 : 3.2; }
    if (this.mode === 'round') { this.time = this.cfg.time; this.hud.center(`ROUND ${this.round}`, '準備', 1600); }
    this.lastCount = 9;
    this.hud.wait(null);
  }

  resetFlag() { const f = this.flag; f.carrier = null; f.back = 0; f.pos.x = f.home.x; f.pos.z = f.home.z; }

  ev(text, cls) { this.hud.notify(text, cls); }

  onHit(victim, pellet, head, at) {
    const owner = pellet.owner;
    this.pellets.burst(at, pellet.v);
    this.audio.impact(at);
    if (victim.hinge) { // 練習の的
      if (victim.down > 0) return;
      victim.down = 3; victim.out = true; this.stats.hits++; this.stats.targets++; this.stats.streak++; this.stats.best = Math.max(this.stats.best, this.stats.streak);
      const d = Math.round(victim.pos.distanceTo(this.player.pos)); this.stats.longest = Math.max(this.stats.longest, d);
      this.me.score += 100 + d * 2 + (head ? 50 : 0);
      this.audio.tagged(); this.hud.hitMarker(); this.ev(`HIT!  ${d}m${head ? '  HEAD' : ''}`, 'good');
      return;
    }
    if (victim.remote) { // 相手が当たったかは相手の端末が決める。刃と霧だけは、当てた側から知らせる
      if (pellet.direct && owner === this.me && this.phase === 'play') this.net.sendTag(victim.id, head);
      return;
    }
    if (victim.isPlayer) {
      if (this.immune > 0 || this.myState !== 'active' || this.phase !== 'play') return;
      this.me.out = true; this.myState = 'hit'; this.hitT = 0; this.stats.outs++; this.me.hitsTaken++; this.stats.streak = 0;
      this.flash = 1; this.audio.wasHit(); this.vibrate?.([60, 40, 120]); this.hud.hit(owner.name);
      this.audio.announce('Hit');
      this.net?.sendHit(owner.id, head);
    } else {
      if (victim.immune > 0 || this.phase !== 'play') return;
      victim.hit();
    }
    this.credit(victim, owner, head);
  }

  // 当てた人の得点と表示
  credit(victim, owner, head) {
    owner.hits++; owner.score += 100 + (head ? 20 : 0);
    if (this.mode === 'team' && (!this.net || this.net.isHost)) this.scores[owner.team]++;
    if (owner.isPlayer) {
      this.stats.hits++; if (head) this.stats.headHits++; this.stats.streak++; this.stats.best = Math.max(this.stats.best, this.stats.streak);
      this.stats.longest = Math.max(this.stats.longest, Math.round(victim.pos.distanceTo(this.player.pos)));
      this.audio.tagged(); this.hud.hitMarker(); this.ev(`HIT!  ${victim.name}`, 'good');
    }
    this.hud.feed(owner.name, owner.team, victim.name, victim.team);
    if (this.flag && this.flag.carrier === victim) this.dropFlag(victim);
  }

  update(dt, ctl, camera, t) {
    const map = this.map, p = this.player;
    if (!this.over) this.elapsed += dt;
    this.flash = Math.max(0, this.flash - dt * 1.4);
    this.immune = Math.max(0, this.immune - dt);
    if (this.phase === 'count') {
      this.count -= dt;
      const c = Math.ceil(this.count);
      if (this.mode !== 'practice' && c <= 3 && c < this.lastCount && c > 0) { this.lastCount = c; this.hud.center(String(c), 'READY', 800); this.audio.tone(880, 0.15, 0.15); }
      if (this.count <= 0) { this.phase = 'play'; this.hud.center('START', this.cfg.jp, 1100); this.audio.whistle(); this.audio.announce(this.mode === 'practice' ? 'Practice range open' : 'Game start'); }
    }
    const playing = this.phase === 'play';
    p.frozen = this.phase === 'count' || this.myState !== 'active' || this.over;
    if (ctl.crouch && this.myState === 'active') p.crouch = !p.crouch;
    this.me.crouching = p.crouch; this.me.speed = p.speed;

    if (playing && this.mode !== 'practice') {
      const prev = this.time; this.time -= dt;
      if (this.mode !== 'round' && prev > 30 && this.time <= 30) { this.ev('残り30秒', 'warn'); this.audio.announce('Thirty seconds remaining'); }
      if (prev > 10 && this.time <= 10) this.ev('残り10秒', 'warn');
    }

    // 参加者
    const bodies = this.bodies;
    if (this.net) for (const b of this.bots) b.update(dt); // 相手は通信で動く
    else if (this.phase === 'play' || this.phase === 'end') {
      const ctx = { world: map.world, nav: map.nav, bodies, pellets: this.pellets, audio: this.audio, mode: this.mode, cover: map.cover, map, flag: this.flag && { carrier: this.flag.carrier, pos: this.flag.pos } };
      for (const b of this.bots) {
        if (playing) b.update(dt, ctx);
        else { b.speed = damp(b.speed, 0, 8, dt); b.sync(dt); }
      }
    } else for (const b of this.bots) { b.speed = 0; b.sync(dt); }

    if (this.targets) for (const g of this.targets) {
      if (g.down > 0) { g.down -= dt; if (g.down <= 0) g.out = false; }
      g.hinge.rotation.x = damp(g.hinge.rotation.x, g.down > 0.35 ? -1.45 : 0, g.down > 0.35 ? 16 : 5, dt);
      if (g.move && g.down <= 0) { g.phase += dt * g.move / 2.5; const nx = g.x0 + Math.sin(g.phase) * 2.5; const probe = { x: nx, y: g.pos.y, z: g.z0 }; map.world.collide(probe, 0.3, 1.5); if (Math.abs(probe.x - nx) < 0.05) g.pos.x = nx; }
      g.g.rotation.y = Math.atan2(p.pos.x - g.pos.x, p.pos.z - g.pos.z);
    }

    // 自分の被弾 → 待機
    if (this.myState === 'hit') {
      this.hitT += dt;
      if (this.mode === 'round') { if (this.hitT > 1.6) { this.myState = 'spectate'; this.hud.wait('次のラウンドまで待機'); } }
      else {
        this.fade = this.hitT < 1.0 ? 0 : clamp((this.hitT - 1.0) / 0.5, 0, 1);
        if (this.hitT > 1.6) {
          const s = this.spawnFor(this.team, 3); p.place(map.world, s.x, s.z, s.ry);
          this.myState = 'wait'; this.waitT = 5;
        }
      }
    } else if (this.myState === 'wait') {
      this.fade = Math.max(0, this.fade - dt * 2.5);
      this.waitT -= dt;
      this.hud.wait(`待機エリア  復帰まで ${Math.max(0, Math.ceil(this.waitT))}`);
      if (this.waitT <= 0) { this.myState = 'active'; this.me.out = false; this.immune = 2; this.gear.refill(); this.hud.wait(null); this.audio.tone(660, 0.2, 0.15); this.ev('復帰！', 'good'); }
    } else if (this.myState !== 'hit') this.fade = Math.max(0, this.fade - dt * 2);

    this.gear.update(dt, ctl, this.phase === 'play' && this.myState === 'active', camera);
    this.pellets.update(dt, map.world, bodies, (v, q, h, at) => this.onHit(v, q, h, at), at => this.audio.impact(at));

    if (this.flag) this.updateFlag(dt, t);
    const lead = !this.net || this.net.isHost;
    if (playing && lead) this.judge(dt);
    if (this.phase === 'roundEnd') { this.count -= dt; if (this.count <= 0 && lead) { this.round++; this.startRound(false); } }
    if (this.phase === 'end') { this.count -= dt; this.fade = clamp(1 - this.count / 1.2, 0, 1); if (this.count <= 0 && !this.over) { this.over = true; this.onEnd?.(this.result()); } }

    this.gear.animate(dt, ctl, camera, this.myState !== 'active');
    this.hud.weapon(this.gear.hud());
    const alive = [0, 1].map(tm => this.bodies.filter(b => b.team === tm && !b.out).length);
    this.hud.update({
      scores: this.scores, time: this.mode === 'practice' ? this.elapsed : Math.max(0, this.time), alive, round: this.round,
      state: this.myState === 'active' ? (p.crouch ? 'しゃがみ' : p.running ? '走行中' : 'プレー中') : this.myState === 'wait' ? '待機中' : 'HIT', ok: this.myState === 'active',
      practice: this.mode === 'practice' ? { targets: this.stats.targets, score: this.me.score, shots: this.stats.shots } : null,
      objective: this.objective(camera),
    });
  }

  objective(camera) {
    if (!this.flag) return null;
    const f = this.flag;
    let x, z, text;
    if (f.carrier === this.me) { const b = this.map.bases[1 - this.team]; x = b.x; z = b.z; text = '旗を相手の拠点へ'; }
    else if (f.carrier) { x = f.carrier.pos.x; z = f.carrier.pos.z; text = f.carrier.team === this.team ? '味方が旗を運んでいる' : '相手が旗を持っている'; }
    else { x = f.pos.x; z = f.pos.z; text = '旗を取りに行く'; }
    const dx = x - camera.position.x, dz = z - camera.position.z;
    const rel = Math.atan2(dx, -dz) + this.player.yaw;
    return { text, dist: Math.round(Math.hypot(dx, dz)), angle: Math.atan2(Math.sin(rel), Math.cos(rel)) };
  }

  updateFlag(dt, t) {
    const f = this.flag, w = this.map.world;
    this.rings.forEach((r, i) => r.material.opacity = f.carrier && f.carrier.team !== i ? 0.5 + 0.4 * Math.sin(t * 6) : 0.4);
    if (this.phase === 'play' && (!this.net || this.net.isHost)) {
      if (!f.carrier) {
        if (f.back > 0) { f.back -= dt; if (f.back <= 0) { this.resetFlag(); this.ev('旗が中央に戻った'); } }
        for (const b of this.bodies) {
          if (b.out || (b.isPlayer && this.myState !== 'active')) continue;
          if (Math.hypot(b.pos.x - f.pos.x, b.pos.z - f.pos.z) < 1.3) {
            f.carrier = b; this.ev(b.isPlayer ? '旗を取った！ 相手の拠点へ' : `${b.name} が旗を取った`, b.team === this.team ? 'good' : 'warn');
            this.audio.tone(988, 0.3, 0.2, 'triangle'); this.audio.announce('Flag taken');
            if (!b.isPlayer) b.path = [];
            break;
          }
        }
      } else {
        const c = f.carrier, goal = this.map.bases[1 - c.team];
        f.pos.x = c.pos.x; f.pos.z = c.pos.z;
        if (Math.hypot(c.pos.x - goal.x, c.pos.z - goal.z) < 3) {
          this.scores[c.team]++; c.score += 500; if (c.isPlayer) this.stats.captures++;
          this.ev(`${TEAM[c.team].jp}チーム 得点！`, c.team === this.team ? 'good' : 'warn'); this.audio.whistle(); this.audio.chime(c.team === this.team); this.audio.announce('Flag captured');
          this.resetFlag();
        }
      }
    }
    const c = f.carrier;
    if (c) {
      const yaw = c.isPlayer ? this.player.yaw : c.yaw;
      f.mesh.position.set(c.pos.x + Math.sin(yaw) * 0.32, c.pos.y + 0.55, c.pos.z + Math.cos(yaw) * 0.32);
      f.mesh.scale.setScalar(0.62); f.mesh.visible = !c.isPlayer;
    } else {
      f.mesh.position.set(f.pos.x, w.floorAt(f.pos.x, f.pos.z, w.height(f.pos.x, f.pos.z) + 0.5), f.pos.z);
      f.mesh.scale.setScalar(1); f.mesh.visible = true;
    }
  }

  judge() {
    if (this.mode === 'practice') return;
    if (this.mode === 'team') { if (this.time <= 0) this.finish(); return; }
    if (this.mode === 'flag') { if (this.time <= 0 || Math.max(...this.scores) >= this.cfg.goal) this.finish(); return; }
    const alive = [0, 1].map(tm => this.bodies.filter(b => b.team === tm && !b.out).length);
    if (this.time > 0 && alive[0] && alive[1]) return;
    const win = alive[0] === alive[1] ? null : alive[0] > alive[1] ? 0 : 1;
    if (win !== null) this.scores[win]++;
    this.audio.whistle(); this.audio.announce(win === null ? 'Round draw' : TEAM[win].name + ' team takes the round');
    this.hud.center(win === null ? 'DRAW' : `${TEAM[win].name} WIN`, `ROUND ${this.round}　${this.scores[0]} - ${this.scores[1]}`, 3000);
    if (Math.max(...this.scores) >= this.cfg.goal || this.round >= 7) this.finish(true);
    else { this.phase = 'roundEnd'; this.count = 4; }
  }

  finish(quiet) {
    if (this.phase === 'end') return;
    this.phase = 'end'; this.count = 3; this.hud.wait(null);
    if (!quiet) { this.audio.whistle(true); this.hud.center('GAME SET', '試合終了', 2600); this.audio.announce('Game set'); }
  }

  result() {
    const [a, b] = this.scores, mine = this.scores[this.team], other = this.scores[1 - this.team];
    const s = this.stats;
    const players = [this.me, ...this.bots].map(x => ({ name: x.name, team: x.team, hits: x.hits, outs: x.hitsTaken, score: x.score, me: !!x.isPlayer })).sort((x, y) => y.score - x.score);
    return {
      mode: this.mode, modeName: this.cfg.name, fieldId: this.map.id, team: this.team,
      win: this.mode === 'practice' ? null : mine === other ? null : mine > other,
      scores: [a, b], duration: this.elapsed,
      stats: { score: this.me.score, hits: s.hits, outs: s.outs, shots: s.shots, accuracy: s.shots ? Math.min(100, Math.round(s.hits / s.shots * 100)) : 0, streak: s.best, head: s.headHits, captures: s.captures, targets: s.targets, longest: s.longest, distance: Math.round(this.player.distance) },
      players: this.mode === 'practice' ? [] : players,
    };
  }

  dispose() {
    for (const b of this.bots) b.dispose();
    this.pellets.dispose();
    this.gear.dispose();
    this.group.traverse(o => { if (o.geometry && !o.geometry.userData.keep && !o.isSkinnedMesh) o.geometry.dispose(); });
    this.group.removeFromParent();
  }
}
