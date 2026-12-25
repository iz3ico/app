/* ===== RaceManager / HorseAI / EventManager（描画に依存しない。Nodeでも検証できる） ===== */
import { SURFACES, DISTANCES, raceName } from './10_data.js';
import { COURSES, FINISH_S, trackPoint, modLap } from './20_track.js';
import { WILD_NAMES, initWild, speedMul, trigger, stepWild } from './27_chaos.js';

export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/* 騎乗する馬の加速ゲージ：加速・スパート中だけ減り、ボタンを離して走ると戻る */
export const GAUGE = { pace: .95, accPace: 1.005, spurtPace: 1.075, accSec: 10, spurtSec: 3.5, recover: .035, brakeRecover: .06 };

/* 調子：安定性が低いほどばらつく */
export function rollForm(horse, rand) {
  const g = (rand() + rand() + rand() - 1.5) / 1.5;
  return 1 + g * (0.005 + (100 - horse.stats.con) * 0.00022);
}

/* 走行戦略ごとの力の入れ方。p=進み具合 0..1 */
function paceFor(e, p) {
  switch (e.h.style) {
    case 'nige': return p < .3 ? 1.0 : p < .75 ? .93 : .965;
    case 'senko': return p < .2 ? .97 : p < .7 ? .93 : .995;
    case 'sashi': return p < .2 ? .93 : p < .62 ? .935 : 1.05;
    case 'oikomi': return p < .25 ? .915 : p < .66 ? .935 : 1.085;
    case 'late': return p < .25 ? .925 : p < .72 ? .93 : 1.055;
    case 'mood': return (p < .75 ? .935 : 1.0) + Math.sin(p * 11 + e.phase) * .035;
    default: return (p < .78 ? .93 : 1.0) + e.seg[Math.min(5, p * 6 | 0)];
  }
}

export const EVENT_NAMES = {
  turbo: 'TURBO MODE', sleepy: 'SLEEPY HORSE', photo: 'PHOTO FINISH', comeback: 'COMEBACK',
  chaos: 'CHAOS MOMENT', roar: 'CROWD ROAR', dash: 'FINAL DASH', ...WILD_NAMES,
};

export class RaceSim {
  /* entries: [{h, form, player}] の並びが馬番順 */
  constructor({ entries, surface, distance, seed = 1, eventRate = 1, wild = false }) {
    this.surface = SURFACES[surface]; this.dist = DISTANCES[distance];
    this.course = COURSES[this.surface.course];
    this.name = raceName(surface, distance);
    this.D = this.dist.m;
    this.startS = modLap(FINISH_S - this.D, this.course.R);
    this.rand = rng(seed); this.eventRate = eventRate; this.wild = wild && eventRate > 0;
    this.props = []; this.recent = []; this.moonT = 0; this.moonD = 1;
    this.t = 0; this.events = []; this.evCool = 3; this.lastEvent = ''; this.order = [];
    this.leader = null; this.photo = false; this.finishedCount = 0; this.over = false; this.firstTime = 0;
    const n = entries.length, W = this.course.W;
    this.horses = entries.map((en, i) => {
      const h = en.h, r = this.rand;
      const lane = 1.1 + i * ((W - 2.2) / Math.max(1, n - 1));
      return { h, id: h.id, no: i + 1, form: en.form ?? rollForm(h, r), player: !!en.player,
        day: 1 + (r() + r() + r() - 1.5) * (.03 + (100 - h.stats.con) * .00022), p: 0, d: lane, td: lane, v: 0, sta: 1, effort: .9, phase: r() * 6.28,
        seg: Array.from({ length: 6 }, () => (r() - .5) * .09),
        boost: 0, boostT: 0, drag: 0, dragT: 0, weird: 0, dashed: false, came: false, worst: 1, rank: i + 1,
        done: false, time: 0, blocked: 0, boosting: '', delay: r() * .12 + (100 - h.stats.acc) * .0016,
        input: { throttle: 0, lat: 0, spurt: false, crouch: false } };
    });
    this.horses.forEach(initWild);
    this.order = this.horses.slice();
    this._tp = {};
  }

  emit(type, horse, extra) { this.events.push({ type, horse, t: this.t, ...extra }); }

  event(type, e) {
    this.lastEvent = type; this.evCool = (3.5 + this.rand() * 3.5) / Math.max(.3, this.eventRate);
    this.emit(type, e);
  }

  updateEvents(dt) {
    if (!this.eventRate || this.t < 2) return;
    this.evCool -= dt;
    if (this.evCool > 0) return;
    if (this.wild && this.rand() < .8) { if (this.D - this.order[0].p > 12) trigger(this); return; }
    const r = this.rand, live = this.horses.filter(e => !e.done);
    if (!live.length || r() > dt * 1.6 * this.eventRate) return;
    const e = live[r() * live.length | 0], p = e.p / this.D, lk = e.h.stats.lck / 100;
    const types = [];
    if (r() < lk * (e.h.id === 'chaos' ? 1 : .55) && p > .15) types.push('turbo');
    if ((e.h.id === 'sleepy' && p < .6) || (e.h.style === 'mood' && r() < .35) || r() < .07) types.push('sleepy');
    if (r() < .3 + lk * .3) types.push('chaos');
    const pick = types.filter(x => x !== this.lastEvent);
    if (!pick.length) return;
    const type = pick[r() * pick.length | 0];
    if (type === 'turbo') { e.boost = .055; e.boostT = 1.8; }
    else if (type === 'sleepy') { e.drag = e.h.id === 'sleepy' ? .11 : .08; e.dragT = 1.4; }
    else e.weird = 2.4;
    this.event(type, e);
  }

  /* ボタンで今すぐ騒ぎを起こす */
  unleash(type) { return this.wild ? trigger(this, type, true) : null; }

  step(dt) {
    if (this.over) return;
    this.t += dt;
    const D = this.D, R = this.course.R, W = this.course.W, surf = this.surface;
    for (const e of this.horses) {
      const s = e.h.stats, p = e.p / D, rem = D - e.p;
      if (this.t < e.delay) continue;
      e.boostT = Math.max(0, e.boostT - dt); e.dragT = Math.max(0, e.dragT - dt); e.weird = Math.max(0, e.weird - dt);
      let vmax = (15.15 + s.spd * .0225) * e.form * e.day * surf.speed;
      const acc = (3.4 + s.acc * .048) * surf.grip;
      let effort, latMul = 1;
      e.boosting = '';
      if (e.done) effort = Math.max(.25, .8 - (this.t - e.time) * .14);
      else if (e.player) {
        const inp = e.input;
        effort = inp.throttle < 0 ? .8 : GAUGE.pace;
        if (e.sta > 0) {
          if (inp.spurt) { effort = GAUGE.spurtPace; e.boosting = 'spurt'; }
          else if (inp.throttle > 0) { effort = GAUGE.accPace; e.boosting = 'acc'; }
        }
        if (inp.crouch) { vmax *= 1.008; latMul = .6; }
      } else {
        effort = paceFor(e, p);
        /* スタミナの残りを見て、ゴールまで持たせる */
        const need = (rem / D) * this.dist.drain * surf.drain * .82 / (.74 + s.sta * .0055);
        if (p > .15 && e.sta < need * .75 && rem > 60) effort -= .045;
        if (rem < D * .22 && e.sta > need * 1.25) effort += .025;
        if (rem < 45 && e.sta > .08) effort = Math.max(effort, 1.05);
      }
      if (!e.done && e.h.style === 'late' && !e.dashed && p > .8) { e.dashed = true; if (this.eventRate) { e.boost = .035; e.boostT = 3; this.event('dash', e); } }
      e.effort = effort;
      let goal = vmax * effort;
      if (!e.player && e.sta < .2) goal *= .86 + e.sta * .7;
      if (e.boostT > 0) goal *= 1 + e.boost;
      if (e.dragT > 0) goal *= 1 - e.drag;
      goal *= speedMul(e, this);
      const tp = trackPoint(R, this.startS + e.p, e.d, this._tp);
      if (tp.curve) goal *= 1 - (100 - s.trn) * .00042 * (2 - surf.grip);
      const a = goal > e.v ? acc * (e.boosting === 'spurt' ? 1.5 : 1) * (1 - e.v / (goal * 1.7)) : -5.5;
      e.v = a > 0 ? Math.min(goal, e.v + a * dt) : Math.max(goal, e.v + a * dt);
      /* スタミナ消費（前の馬の後ろは風よけで楽） */
      if (!e.done && e.player) {
        const inp = e.input;
        if (e.boosting) {
          const sec = (e.boosting === 'spurt' ? GAUGE.spurtSec : GAUGE.accSec) * (.74 + s.sta * .0055);
          let use = dt / sec * surf.drain;
          if (e.draft) use *= .82;
          if (inp.crouch) use *= .85;
          e.sta = clamp(e.sta - use, 0, 1);
        } else if (!inp.spurt && inp.throttle <= 0) {
          /* 押しっぱなしのままでは戻らない */
          e.sta = clamp(e.sta + dt * (inp.throttle < 0 ? GAUGE.brakeRecover : GAUGE.recover), 0, 1);
        }
      } else if (!e.done) {
        const ratio = e.v / vmax;
        let use = e.v * dt / D * this.dist.drain * surf.drain * ratio ** 5 * 1.18 / (.74 + s.sta * .0055);
        if (e.draft) use *= .82;
        e.sta = clamp(e.sta - use, 0, 1);
      }
      /* 進路 */
      const lat = (1.7 + s.trn * .024) * surf.grip * latMul;
      if (e.player && !e.done) {
        e.d = clamp(e.d + e.input.lat * lat * 1.35 * dt, .7, W - .7);
        e.td = e.d;
      } else {
        const dv = clamp(e.td - e.d, -lat * dt, lat * dt);
        e.d = clamp(e.d + dv, .7, W - .7);
      }
      /* コーナーでは外を回るほど距離が伸びる */
      const k = tp.curve ? R / (R + e.d) : 1;
      const before = e.p;
      if (e.fx === 'ufo') {
        /* 持ち上げられている間は、UFOが運ぶ */
        const q = e.fxT > .9 && e.fxT < 2.2 ? e.carry / 1.3 : 0;
        e.p = Math.max(0, e.p + q * dt);
      } else e.p += e.v * dt * (tp.curve ? .35 + .65 * k : 1);
      if (!e.done && e.p >= D) {
        e.done = true; e.time = this.t - dt + dt * (D - before) / Math.max(1e-6, e.p - before);
        this.finishedCount++;
      }
    }
    this.steer(dt);
    this.collide();
    this.updateEvents(dt);
    stepWild(this, dt);
    this.rankUp();
  }

  steer() {
    const hs = this.horses, W = this.course.W;
    for (const e of hs) {
      e.draft = false;
      let ahead = null, gap = 99;
      for (const o of hs) {
        if (o === e) continue;
        const g = o.p - e.p;
        if (g > 0 && g < 7 && Math.abs(o.d - e.d) < 1.5 && g < gap) { gap = g; ahead = o; }
      }
      if (ahead && gap < 5) e.draft = true;
      if (e.player) continue;
      if (this.t < 1.2) continue;
      if (ahead && (ahead.v < e.v + .6 || gap < 2.6)) {
        /* 左右どちらが空いているか */
        const free = d => d >= .8 && d <= W - .8 && !hs.some(o => o !== e && o.p - e.p > -2.2 && o.p - e.p < 6 && Math.abs(o.d - d) < 1.25);
        const inner = ahead.d - 1.7, outer = ahead.d + 1.7;
        if (free(inner)) e.td = inner; else if (free(outer)) e.td = outer; else e.blocked = .5;
      } else {
        /* 空いていれば内へ */
        const t = Math.max(1.0, e.d - 1.6);
        const busy = hs.some(o => o !== e && Math.abs(o.p - e.p) < 3 && Math.abs(o.d - t) < 1.3 && o.d < e.d);
        e.td = busy ? e.d : t;
      }
    }
  }

  collide() {
    const hs = this.horses, W = this.course.W, LP = 2.3, LD = 1.2;
    if (this.t < .8) return;
    for (let it = 0; it < 2; it++) for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
      let a = hs[i], b = hs[j];
      const dp = a.p - b.p, dd = a.d - b.d;
      const np = Math.abs(dp) / LP, nd = Math.abs(dd) / LD;
      if (np >= 1 || nd >= 1 || a.y > 1 || b.y > 1) continue;
      const push = (LD - Math.abs(dd)) * .28, sg = dd >= 0 ? 1 : -1;
      a.d = clamp(a.d + sg * push, .7, W - .7); b.d = clamp(b.d - sg * push, .7, W - .7);
      const rear = dp > 0 ? b : a, front = rear === a ? b : a;
      if (Math.abs(a.d - b.d) < LD * .8 && !rear.done) rear.v = Math.min(rear.v, Math.max(front.v * .985, rear.v - 1.2));
    }
  }

  rankUp() {
    this.order.sort((a, b) => a.done !== b.done ? (a.done ? -1 : 1) : a.done ? a.time - b.time : b.p - a.p);
    this.order.forEach((e, i) => e.rank = i + 1);
    const n = this.horses.length, lead = this.order[0];
    if (lead !== this.leader) { if (this.leader && !lead.done && this.t > 3) this.emit('lead', lead); this.leader = lead; }
    for (const e of this.order) {
      const p = e.p / this.D;
      if (p > .25) e.worst = Math.max(e.worst, e.rank);
      if (!e.came && !e.done && p > .7 && e.worst > n * .6 && e.rank <= 3) { e.came = true; this.event('comeback', e); }
    }
    if (!this.roared && lead.p > this.D - 110 && this.eventRate) { this.roared = true; this.event('roar', lead); }
    if (!this.firstTime && this.order[0].done) { this.firstTime = this.order[0].time; this.emit('winner', this.order[0]); }
    if (!this.photo && this.finishedCount >= 2) {
      this.photo = true;
      if (this.order[1].time - this.order[0].time < .09) this.emit('photo', this.order[0], { second: this.order[1] });
    }
    /* 全頭ゴール、または勝ち馬から30秒で打ち切り */
    if (this.finishedCount === n || (this.firstTime && this.t - this.firstTime > 30)) {
      this.over = true;
      for (const e of this.order) if (!e.done) { e.done = true; e.time = this.t + (this.D - e.p) / Math.max(6, e.v); }
      this.emit('over', this.order[0]);
    }
  }

  result() { return this.order.map(e => ({ id: e.id, no: e.no, time: e.time, player: e.player })); }
}

/* 予想倍率：同じ条件で何度も走らせて勝ちやすさを数える */
export function* oddsSteps(entries, surface, distance, runs = 160, wild = false) {
  const n = entries.length, win = new Array(n).fill(.35), place = new Array(n).fill(1);
  for (let k = 0; k < runs; k++) {
    const sim = new RaceSim({ entries: entries.map(e => ({ h: e.h, form: e.form })), surface, distance, seed: 1000 + k * 31, eventRate: 1, wild });
    let guard = 0;
    while (sim.finishedCount < 3 && !sim.over && guard++ < 3000) sim.step(.1);
    win[sim.order[0].no - 1]++;
    for (let i = 0; i < 3; i++) place[sim.order[i].no - 1]++;
    yield (k + 1) / runs;
  }
  const sw = win.reduce((a, b) => a + b, 0);
  return { pw: win.map(v => v / sw), pp: place.map(v => v / (runs + 4)) };
}
export function oddsTable(entries, surface, distance, runs = 160) {
  const g = oddsSteps(entries, surface, distance, runs);
  let r; do r = g.next(); while (!r.done);
  return r.value;
}
