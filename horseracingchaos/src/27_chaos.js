/* ===== はちゃめちゃ出来事（描画に依存しない）。馬の高さ・回転・大きさと、コース上の小道具を動かす ===== */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/* 出入りをなめらかにした 0→1→0 */
const env = (t, dur, a = .4, b = .4) => smooth(Math.min(t / a, (dur - t) / b));

export const WILD_NAMES = {
  giant: 'GIANT HORSE', rocket: 'ROCKET HORSE', ufo: 'UFO!!', banana: 'BANANA SLIP', melon: 'GIANT WATERMELON',
  carrot: 'CARROT RAIN', moon: 'MOON GRAVITY', tornado: 'TORNADO', moonwalk: 'MOONWALK', balloon: 'BALLOON FLIGHT', jockey: 'JOCKEY FLY',
};
/* 1頭を狙うもの／全体に起きるもの */
const SOLO = { giant: 4.6, rocket: 2.4, ufo: 2.8, moonwalk: 2.2, balloon: 2.8, jockey: 2 };
const FIELD = ['banana', 'melon', 'carrot', 'moon', 'tornado'];
export const WILD = [...Object.keys(SOLO), ...FIELD];

export function initWild(e) { Object.assign(e, { fx: '', fxT: 0, fxD: 0, y: 0, spin: 0, size: 1, roll: 0, riderUp: 0, hop: 0, hopT: 0, hopD: 1, hopH: 0, slip: 0, safe: 0, carry: 0, cheerT: 0 }); }

/* はねる・吹き飛ぶ */
export function launch(e, h, dur, spin = 1) { if (e.hopT > 0 || e.fx === 'ufo') return false; e.hopH = h; e.hopT = e.hopD = dur; e.hop = spin; return true; }

export function speedMul(e, sim) {
  let m = 1;
  if (e.fx === 'rocket') m *= 1 + .17 * env(e.fxT, e.fxD);
  else if (e.fx === 'giant') m *= 1.03;
  else if (e.fx === 'moonwalk') m *= .84;
  else if (e.fx === 'balloon') m *= .91;
  else if (e.fx === 'jockey') m *= .94;
  if (e.slip > 0) m *= .6;
  if (e.hopT > 0 && e.hop > 0) m *= .72;
  if (e.cheerT > 0) m *= 1.05;
  return m;
}

function pickHorse(sim, type, forced) {
  const live = sim.horses.filter(e => !e.done && !e.fx && !(forced && e.player) && sim.D - e.p > 25);
  if (!live.length) return null;
  const r = sim.rand();
  /* UFOは先頭か最後方をねらいがち（順位がひっくり返る） */
  if (type === 'ufo' && r < .7) { live.sort((a, b) => b.p - a.p); return r < .4 ? live[0] : live[live.length - 1]; }
  return live[sim.rand() * live.length | 0];
}

/* type を省くと、今できるものから選ぶ。forced はボタンで起こしたとき */
export function trigger(sim, type, forced = false) {
  if (sim.over || sim.firstTime || sim.t < 1.2) return null;
  const busy = sim.props.some(o => o.kind === 'melon' || o.kind === 'tornado') || sim.moonT > 0;
  const list = WILD.filter(k => !sim.recent.includes(k) && !(busy && (k === 'melon' || k === 'tornado' || k === 'moon')));
  const t = type || list[sim.rand() * list.length | 0];
  const lead = sim.order[0], R = sim.rand, W = sim.course.W;
  let who = lead;
  if (SOLO[t]) {
    who = pickHorse(sim, t, forced);
    if (!who) return null;
    who.fx = t; who.fxT = 0; who.fxD = SOLO[t];
    if (t === 'ufo') {
      const front = who.rank <= sim.horses.length / 2;
      who.carry = clamp(front ? -(10 + R() * 8) : 14 + R() * 10, 2 - who.p, sim.D - 12 - who.p);
      sim.props.push({ kind: 'ufo', horse: who, p: who.p, d: who.d, t: 0, dur: SOLO.ufo + .8 });
    }
  } else if (t === 'banana') {
    /* 先頭集団の少し先にバナナをまく */
    const ahead = sim.order.filter(e => !e.done && !(forced && e.player));
    for (let i = 0; i < 5 && ahead.length; i++) {
      const e = ahead[R() * Math.min(8, ahead.length) | 0];
      sim.props.push({ kind: 'banana', p: Math.min(sim.D - 4, e.p + 9 + R() * 14), d: clamp(e.d + (R() - .5) * 2, 1, W - 1), t: 0, dur: 9 });
    }
    who = ahead[0] || lead;
  } else if (t === 'melon') {
    for (let i = 0; i < 2; i++) sim.props.push({ kind: 'melon', p: lead.p + 28 + i * 16, d: i ? W * (.35 + R() * .5) : W * (.12 + R() * .3), v: 9 + R() * 4, t: 0, dur: 6, hit: new Set() });
  } else if (t === 'tornado') {
    const mid = sim.order[sim.order.length / 2 | 0];
    sim.props.push({ kind: 'tornado', p: mid.p + 24, d: W / 2, t: 0, dur: 6, hit: new Set() });
  } else if (t === 'carrot') {
    const mid = sim.order[sim.order.length / 3 | 0];
    for (let i = 0; i < 36; i++) sim.props.push({ kind: 'carrot', p: mid.p - 8 + R() * 42, d: .6 + R() * (W - 1.2), y: 9 + R() * 9, v: 9 + R() * 4, t: 0, dur: 3.2 });
    for (const e of sim.horses) if (!e.done) { e.cheerT = 2.8; if (e.player) e.sta = Math.min(1, e.sta + .5); }
  } else if (t === 'moon') { sim.moonT = sim.moonD = 5; }
  sim.recent.push(t); if (sim.recent.length > 4) sim.recent.shift();
  sim.evCool = (1.6 + R() * 1.8) / Math.max(.3, sim.eventRate);
  sim.emit(t, who, { wild: true, forced });
  return t;
}

export function stepWild(sim, dt) {
  const hs = sim.horses;
  sim.moonT = Math.max(0, sim.moonT - dt);
  const moon = sim.moonT > 0 ? env(sim.moonD - sim.moonT, sim.moonD, .5, .6) : 0;

  for (const o of sim.props) {
    o.t += dt;
    if (o.kind === 'melon') {
      o.p -= o.v * dt;
      for (const e of hs) if (!e.done && !o.hit.has(e) && e.y < 1.2 && Math.abs(e.p - o.p) < 1.9 && Math.abs(e.d - o.d) < 1.8) {
        o.hit.add(e);
        if (launch(e, 3 + sim.rand() * 1.5, 1.25)) sim.emit('boing', e);
      }
    } else if (o.kind === 'tornado') {
      o.p -= 3.5 * dt; o.d = sim.course.W * (.5 + Math.sin(o.t * 2.1) * .36);
      for (const e of hs) if (!e.done && !o.hit.has(e) && Math.abs(e.p - o.p) < 2.6 && Math.abs(e.d - o.d) < 2.2) {
        o.hit.add(e);
        if (launch(e, 5, 1.7, 3)) sim.emit('boing', e);
      }
    } else if (o.kind === 'banana' && !o.used) {
      for (const e of hs) if (!e.done && e.safe <= 0 && e.y < .5 && Math.abs(e.p - o.p) < 1 && Math.abs(e.d - o.d) < .9) {
        o.used = true; o.t = o.dur - .7; e.slip = 1.15; e.safe = 2.5; sim.emit('slip', e); break;
      }
    } else if (o.kind === 'carrot') o.y = Math.max(.25, o.y - o.v * dt);
    else if (o.kind === 'ufo') { if (o.t < SOLO.ufo) { o.p = o.horse.p; o.d = o.horse.d; } }
  }
  if (sim.props.length) sim.props = sim.props.filter(o => o.t < o.dur);

  for (const e of hs) {
    e.slip = Math.max(0, e.slip - dt); e.safe = Math.max(0, e.safe - dt); e.cheerT = Math.max(0, e.cheerT - dt); e.hopT = Math.max(0, e.hopT - dt);
    if (e.fx) { e.fxT += dt; if (e.fxT >= e.fxD || (e.done && e.fx !== 'giant')) { e.fx = ''; e.carry = 0; } }
    let y = 0, spin = 0, size = 1, roll = 0, rider = 0;
    const t = e.fxT, D = e.fxD;
    if (e.fx === 'giant') size = 1 + 1.5 * env(t, D, .5, .5);
    else if (e.fx === 'rocket') { y = 3.4 * env(t, D, .55, .5); roll = Math.sin(t * 9) * .12; }
    else if (e.fx === 'balloon') { y = 3 * env(t, D, .7, .5); roll = Math.sin(t * 3) * .3; spin = Math.sin(t * 2) * .7; }
    else if (e.fx === 'ufo') { y = 6 * env(t, D, .9, .55); spin = t * 7 * env(t, D, .9, .6); }
    else if (e.fx === 'moonwalk') spin = Math.PI * env(t, D, .35, .35);
    else if (e.fx === 'jockey') rider = Math.sin(Math.PI * t / D);
    if (e.hopT > 0) {
      const q = 1 - e.hopT / e.hopD;
      y = Math.max(y, Math.sin(Math.PI * q) * e.hopH);
      if (e.hop > 0) { spin += q * Math.PI * 2 * e.hop; roll += Math.sin(q * Math.PI * 4) * .35; }
    }
    if (e.slip > 0) { spin += (1 - e.slip / 1.15) * Math.PI * 4; y = Math.max(y, Math.sin(Math.PI * (1 - e.slip / 1.15)) * .5); }
    if (moon && !e.done) y = Math.max(y, Math.abs(Math.sin(sim.t * 3.6 + e.phase)) * 2.4 * moon);
    e.y = y; e.spin = spin; e.size = size; e.roll = roll; e.riderUp = rider;
    /* 巨大化した馬は、まわりの馬をはじき飛ばす */
    if (e.fx === 'giant' && size > 1.6) for (const o of hs) if (o !== e && !o.done && o.safe <= 0 && Math.abs(o.p - e.p) < 2.6 && Math.abs(o.d - e.d) < 1.9) {
      o.d = clamp(o.d + (o.d >= e.d ? 1.3 : -1.3), .7, sim.course.W - .7); o.safe = 1.2;
      if (launch(o, 1.8, .8, 0)) sim.emit('boing', o);
    }
  }
}
