import { SONGS, songInfo } from '../src/songs.js';
import { makeChart, posAt, EYE, DIFF } from '../src/chart.js';
import { Judge } from '../src/judge.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('NG', m); } };
const o = { x: 0, y: EYE, z: 0 };
const aimAt = (p, off = 0, r = 1) => { const v = [p.x, p.y - EYE, p.z]; const l = Math.hypot(...v); const d = v.map(x => x / l);
  if (off) { let s = [-d[2], 0, d[0]]; const sl = Math.hypot(...s); s = s.map(x => x / sl); const a = Math.asin(off * r / l); for (let i = 0; i < 3; i++) d[i] = d[i] * Math.cos(a) + s[i] * Math.sin(a); }
  return { x: d[0], y: d[1], z: d[2] }; };
for (const s of SONGS) for (const k of Object.keys(DIFF)) {
  const c = makeChart(s, k), j = new Judge(c);
  const dur = songInfo(s).beats * 60 / s.bpm;
  const types = {}; let overlap = 0, minGap = 9, maxAng = 0;
  for (const n of c.notes) { types[n.type] = (types[n.type] || 0) + 1; }
  for (let i = 0; i < c.notes.length; i++) {
    const a = c.notes[i], pa = posAt(a, a.t, {});
    ok(Math.abs(a.t - a.beat * 60 / s.bpm) < 1e-9, 'beat align');
    ok(a.spawn > -2.2 && a.t <= dur + 0.001, 'range ' + a.spawn);
    if (i) minGap = Math.min(minGap, a.t - c.notes[i - 1].t);
    for (let q = i + 1; q < c.notes.length && c.notes[q].spawn < a.t; q++) {
      const b = c.notes[q], pb = posAt(b, a.t, {});
      const da = aimAt(pa), db = aimAt(pb);
      const ang = Math.acos(Math.min(1, da.x * db.x + da.y * db.y + da.z * db.z));
      const rs = a.radius / Math.hypot(pa.x, pa.y - EYE, pa.z) + b.radius / Math.hypot(pb.x, pb.y - EYE, pb.z);
      if (ang < rs * 0.8) { overlap++; if (process.env.V) console.log(' ov', s.id, k, a.type, b.type, a.id, b.id, (ang/rs).toFixed(2)); }
    }
  }
  // 全部を中心・拍どおりに撃つと全部 PERFECT になるか
  for (const n of c.notes) { j.expire(n.t); const r = j.shoot(n.t, o, aimAt(posAt(n, n.t, {}))); ok(r.grade === 3 && r.note === n, `${s.id} ${k} perfect ${n.id} got ${r.grade} ${r.note && r.note.id}`); }
  const sum = j.summary();
  ok(sum.rank === 'S' && sum.miss === 0 && sum.maxCombo === c.notes.length && sum.aimAcc > 99.9 && sum.rhythmAcc > 99.9, 'summary ' + JSON.stringify(sum));
  console.log(s.id.padEnd(10), k.padEnd(7), 'notes', String(c.notes.length).padStart(3), 'nps', (c.notes.length / dur).toFixed(2), 'minGap', minGap.toFixed(3), 'overlap', overlap, JSON.stringify(types));
}
// エイムとリズムは別々に判定され、低い方になる
{ const c = makeChart(SONGS[0], 'normal'); const n = c.notes.find(x => x.type === 'static'); const w = c.diff.windows;
  const t = (dt, off) => { const j = new Judge(c); j.first = n.id; return j.shoot(n.t + dt, o, aimAt(posAt(n, n.t + dt, {}), off, n.radius)); };
  ok(t(0, 0).grade === 3, 'center on beat');
  ok(t(w[0] + 0.01, 0).grade === 2, 'late great'); ok(t(w[1] + 0.01, 0).grade === 1, 'late good'); ok(t(w[2] + 0.01, 0).grade === 0, 'too late');
  ok(t(0, 0.5).grade === 2 && t(0, 0.5).rhythm === 3, 'aim great'); ok(t(0, 0.85).grade === 1, 'aim good'); ok(t(0, 1.08).grade === 0, 'outside');
  ok(t(-w[2] - 0.05, 0).reason === 'early', 'early');
  const j = new Judge(c); const miss = j.expire(1e6); ok(miss.length === c.notes.length && j.summary().miss === c.notes.length && j.summary().rank === 'D', 'all miss'); }
console.log(fail ? 'FAIL ' + fail : 'logic ok');
