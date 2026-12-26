// 譜面づくり（曲と難易度ごとに毎回同じ結果になる）と、時刻から的の位置を出す計算。
import { songInfo } from './songs.js';
import { rng, clamp } from './util.js';

export const EYE = 1.7;
export const DIFF = {
  easy: { label: 'EASY', jp: 'ゆったり', approach: 1.55, radius: 0.92, windows: [0.070, 0.130, 0.200], reach: 22, move: 3.5, movingRate: 0.18 },
  normal: { label: 'NORMAL', jp: 'ふつう', approach: 1.22, radius: 0.78, windows: [0.050, 0.100, 0.160], reach: 40, move: 7, movingRate: 0.36 },
  hard: { label: 'HARD', jp: 'はげしい', approach: 0.98, radius: 0.67, windows: [0.040, 0.080, 0.130], reach: 66, move: 11.5, movingRate: 0.5 },
};

// 1小節（4拍）の中で的が鳴る位置
const PAT = {
  easy: { intro: [[0]], verseA: [[0, 2]], verseB: [[0, 2]], chorus: [[0, 2], [0, 1, 2]], drop: [[0, 2]], break: [[0]], last: [[0, 2], [0, 1, 2]], outro: [[0]] },
  normal: { intro: [[0, 2]], verseA: [[0, 1, 2], [0, 1, 2, 3]], verseB: [[0, 1, 2, 3]], chorus: [[0, 1, 2, 2.5, 3], [0, 1, 2, 3]], drop: [[0, 1, 1.5, 2, 3]], break: [[0, 2]], last: [[0, 0.5, 1, 2, 3], [0, 1, 2, 2.5, 3]], outro: [[0, 2]] },
  hard: { intro: [[0, 1, 2, 3]], verseA: [[0, 1, 1.5, 2, 3], [0, 1, 2, 2.5, 3]], verseB: [[0, 0.5, 1, 2, 2.5, 3]], chorus: [[0, 0.5, 1, 2, 2.5, 3], [0, 1, 1.5, 2, 3, 3.5]], drop: [[0, 0.5, 1.5, 2, 2.5, 3]], break: [[0, 1, 2, 3]], last: [[0, 0.5, 1, 1.5, 2, 3], [0, 0.5, 1, 2, 2.5, 3, 3.5]], outro: [[0, 2]] },
};
const MULTI = { easy: { n: 2, step: 1 }, normal: { n: 3, step: 0.5 }, hard: { n: 4, step: 0.5 } };
const BURST = { easy: { n: 3, step: 1 }, normal: { n: 4, step: 1 }, hard: { n: 5, step: 0.5 } };

const DEG = Math.PI / 180;
export const YAW_MAX = 31, PITCH_MIN = 0.5, PITCH_MAX = 18.5;

export function dirToPos(yaw, pitch, dist, out) {
  const cp = Math.cos(pitch * DEG);
  out.x = Math.sin(yaw * DEG) * cp * dist;
  out.y = EYE + Math.sin(pitch * DEG) * dist;
  out.z = -Math.cos(yaw * DEG) * cp * dist;
  return out;
}

export function posAt(note, t, out) {
  if (note.burst) {
    const b = note.burst;
    dirToPos(b.yaw, b.pitch, b.dist, out);
    const a = b.a0 + note.order / b.count * Math.PI * 2 + b.spin * (t - b.spawn);
    const cy = Math.cos(b.yaw * DEG), sy = Math.sin(b.yaw * DEG);
    const rx = Math.sin(a) * b.ring, ry = Math.cos(a) * b.ring;
    // 中心より少し手前（プレイヤー側）に置く
    const front = 0.45;
    out.x += cy * rx - sy * front; out.y += ry; out.z += sy * rx + cy * front;
    return out;
  }
  let yaw = note.yaw, pitch = note.pitch;
  const m = note.path;
  if (m) {
    const k = m.w * (t - note.t);
    yaw += m.ax * Math.sin(k); pitch += m.ay * (Math.cos(k) - 1) * 0.5;
  }
  return dirToPos(yaw, pitch, note.dist, out);
}

export function makeChart(song, diffKey) {
  const diff = DIFF[diffKey];
  const info = songInfo(song);
  const { spb } = info;
  const R = rng(song.bpm * 1000 + diffKey.length * 77 + song.id.length);
  const notes = [], bursts = [], groups = [];
  let gid = 0;

  // 出番（拍の位置と種類）を先に決める
  const events = [];
  const blocked = [];
  const bs = BURST[diffKey];
  for (const s of info.sections) {
    const starts = s.name === 'drop' ? [8] : s.name === 'last' ? (s.bars >= 12 ? [8, 32] : [16]) : [];
    for (const off of starts) {
      const b0 = s.beat + off;
      events.push({ beat: b0, type: 'burst', n: bs.n, step: bs.step });
      blocked.push([b0 - 1.5, b0 + (bs.n - 1) * bs.step + 1.4]);
    }
  }
  const isBlocked = b => blocked.some(([a, z]) => b >= a && b <= z);
  const ms = MULTI[diffKey];
  for (const s of info.sections) {
    const pats = PAT[diffKey][s.name];
    for (let i = 0; i < s.bars; i++) {
      const bar0 = s.beat + i * 4;
      if (s.name === 'intro' && i === 0) continue;
      if (s.name === 'outro' && i === s.bars - 1) continue;
      const wantsMulti = (s.name === 'chorus' || s.name === 'last' || (s.name === 'verseB' && i === 1)) && i % 2 === 1;
      let from = -1;
      if (wantsMulti) {
        const n = ms.n, end = (n - 1) * ms.step;
        if (!isBlocked(bar0) && !isBlocked(bar0 + end)) {
          events.push({ beat: bar0, type: 'multi', n, step: ms.step });
          from = end + 0.9;
        }
      }
      for (const p of pats[i % pats.length]) {
        if (p <= from) continue;
        if (isBlocked(bar0 + p)) continue;
        events.push({ beat: bar0 + p, type: 'single', section: s.name });
      }
    }
  }
  events.push({ beat: info.beats, type: 'single', section: 'outro', finale: true });
  events.sort((a, b) => a.beat - b.beat);

  // 位置を決める：2小節ごとに並び方を変え、直前の的から届く範囲に置く
  let prev = { yaw: 0, pitch: 7, t: 0 };
  let phrase = -1, shape = 0, px = 0, py = 7, dirx = 1, step = 0;
  const angR = d => Math.atan(diff.radius / d) / DEG;
  const live = []; // まだ画面にある的（重なりを避ける）
  const free = (yaw, pitch, dist, spawn, need = 1, t = spawn + diff.approach) => live.every(o => o.end < spawn || o.spawn > t + 0.1 || Math.hypot(o.yaw - yaw, o.pitch - pitch) >= (angR(dist) + o.r) * 1.22 * need);
  // 大型の的は場所を取るので先に決めておく
  const bpos = events.filter(e => e.type === 'burst').map(ev => {
    const t = ev.beat * spb, spawn = t - diff.approach - 0.45;
    const o = { yaw: (R() - 0.5) * 16, pitch: 9 + R() * 2, dist: 15, t, spawn, end: t + (ev.n - 1) * ev.step * spb + 0.3 };
    o.r = Math.atan(2.55 / o.dist) / DEG;
    live.push({ ...o, fixed: true });
    return o;
  });
  let bi = 0;
  const place = (wy, wp, t, dist, spawn) => {
    const dt = Math.max(0.05, t - prev.t);
    const maxStep = Math.max(angR(dist) * 2.7, diff.reach * Math.min(dt, 1.2));
    let dy = wy - prev.yaw, dp = wp - prev.pitch;
    const d = Math.hypot(dy, dp);
    if (d > maxStep) { dy *= maxStep / d; dp *= maxStep / d; }
    let yaw = clamp(prev.yaw + dy, -YAW_MAX, YAW_MAX), pitch = clamp(prev.pitch + dp, PITCH_MIN, PITCH_MAX);
    if (!free(yaw, pitch, dist, spawn, 1, t)) {
      let best = null;
      for (let k = 1; k < 140 && !best; k++) {
        const a = k * 2.39996, r = angR(dist) * 2.2 + k * 0.24;
        const y2 = clamp(yaw + Math.cos(a) * r, -YAW_MAX, YAW_MAX), p2 = clamp(pitch + Math.sin(a) * r * 0.8, PITCH_MIN, PITCH_MAX);
        if (free(y2, p2, dist, spawn, 1, t)) best = [y2, p2];
      }
      if (best) [yaw, pitch] = best;
    }
    return [yaw, pitch];
  };
  const wanted = () => {
    step++;
    if (shape === 0) { px += dirx * 8.5; if (px > 26 || px < -26) { dirx = -dirx; px += dirx * 17; py = 3 + R() * 12; } return [px, py]; }
    if (shape === 1) return [(step % 2 ? -1 : 1) * (9 + R() * 8), 5 + (step % 4 < 2 ? 0 : 7)];
    if (shape === 2) { const a = step * 0.75; return [Math.sin(a) * 24, 4 + Math.abs(Math.cos(a)) * 11]; }
    if (shape === 3) { const c = [[0, 15], [17, 8], [0, 2], [-17, 8]][step % 4]; return [c[0] + (R() - 0.5) * 5, c[1] + (R() - 0.5) * 2]; }
    return [clamp(prev.yaw + (R() - 0.5) * 30, -26, 26), clamp(prev.pitch + (R() - 0.5) * 14, 2, 17)];
  };
  const add = note => { note.id = notes.length; notes.push(note); return note; };

  for (const ev of events) {
    const t = ev.beat * spb;
    const ph = Math.floor(ev.beat / 8);
    if (ph !== phrase) { phrase = ph; shape = Math.floor(R() * 5); dirx = R() < 0.5 ? -1 : 1; px = -dirx * 20; py = 4 + R() * 10; step = 0; }
    if (ev.type === 'burst') {
      const spawn = t - diff.approach - 0.45;
      const { yaw, pitch } = bpos[bi++];
      const b = { id: bursts.length, yaw, pitch, dist: 15, count: ev.n, spawn, ring: 1.75, a0: -0.5, spin: diffKey === 'easy' ? 0.18 : diffKey === 'normal' ? 0.3 : 0.45, t, tEnd: t + (ev.n - 1) * ev.step * spb, nodes: [] };
      bursts.push(b);
      for (let i = 0; i < ev.n; i++) {
        const tt = t + i * ev.step * spb;
        b.nodes.push(add({ type: 'burst', t: tt, beat: ev.beat + i * ev.step, spawn, burst: b, order: i, count: ev.n, radius: diff.radius * 0.74, dist: b.dist, yaw, pitch }));
      }
      prev = { yaw, pitch, t: b.tEnd };
      continue;
    }
    if (ev.type === 'multi') {
      const spawn = t - diff.approach - 0.2;
      const g = { id: gid++, notes: [], spawn };
      const dist = 15.5;
      const dir = R() < 0.5 ? -1 : 1;
      const sep = angR(dist) * 2.9;
      let y0 = -dir * sep * (ev.n - 1) / 2 + (R() - 0.5) * 12;
      let p0 = 4 + R() * 9;
      for (let i = 0; i < ev.n; i++) {
        const tt = t + i * ev.step * spb;
        let yaw = clamp(y0 + dir * sep * i, -YAW_MAX, YAW_MAX);
        let pitch = clamp(p0 + (i % 2 ? 4.2 : 0), PITCH_MIN, PITCH_MAX);
        if (!free(yaw, pitch, dist, spawn, 0.95, tt)) [yaw, pitch] = place(yaw, pitch, tt, dist, spawn);
        const n = add({ type: 'multi', t: tt, beat: ev.beat + i * ev.step, spawn, yaw, pitch, dist, radius: diff.radius, group: g, order: i, count: ev.n });
        g.notes.push(n);
        live.push({ yaw, pitch, r: angR(dist), spawn, end: tt + 0.2 });
        prev = { yaw, pitch, t: tt };
      }
      groups.push(g);
      continue;
    }
    const spawn = t - diff.approach;
    const dist = 14.5 + Math.floor(R() * 3) * 1.2;
    const moving = !ev.finale && ev.section !== 'intro' && R() < diff.movingRate;
    const [wy, wp] = ev.finale ? [0, 8] : wanted();
    const [yaw, pitch] = place(wy, wp, t, dist, spawn);
    let path = null;
    if (moving) {
      const w = 2.1;
      const room = Math.max(0, YAW_MAX + 3 - Math.abs(yaw));
      path = { w, ax: Math.min(diff.move / w, room) * (R() < 0.5 ? -1 : 1), ay: R() < 0.4 ? Math.min(diff.move / w * 0.7, pitch - PITCH_MIN + 1) : 0 };
    }
    add({ type: moving ? 'moving' : 'static', t, beat: ev.beat, spawn, yaw, pitch, dist, path, radius: diff.radius, finale: !!ev.finale });
    live.push({ yaw, pitch, r: angR(dist) * (moving ? 1.25 : 1), spawn, end: t + 0.2 });
    while (live.filter(o => !o.fixed).length > 24) live.splice(live.findIndex(o => !o.fixed), 1);
    prev = { yaw, pitch, t };
  }
  notes.sort((a, b) => a.t - b.t);
  notes.forEach((n, i) => n.id = i);
  // 動く的がほかの的に重なってしまう場合は、止まる的にする
  const ang = (a, b, t) => {
    const p = posAt(a, t, {}), q = posAt(b, t, {});
    p.y -= EYE; q.y -= EYE;
    const lp = Math.hypot(p.x, p.y, p.z), lq = Math.hypot(q.x, q.y, q.z);
    return Math.acos(Math.min(1, (p.x * q.x + p.y * q.y + p.z * q.z) / lp / lq)) / (a.radius / lp + b.radius / lq);
  };
  const clashes = n => notes.some(o => o !== n && o.spawn < n.t && o.t > n.spawn && [n.spawn + diff.approach * 0.5, n.t, o.t].some(t => t >= Math.max(n.spawn, o.spawn) && t <= Math.min(n.t, o.t) + 0.05 && ang(n, o, t) < 0.95));
  for (const n of notes) if (n.path && clashes(n)) { n.path = null; n.type = 'static'; }
  return { notes, bursts, groups, info, diff, diffKey, song };
}
