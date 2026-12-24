/* ================= たまに起きる、めずらしい出来事（同じものは続けない） ================= */
const free = () => flock.filter(s => !s.jmp && !s.perch && s.st.name !== 'sleep' && s.st.name !== 'flop' && Math.abs(wrapA(s.roll)) < .2);
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
const nearestPair = list => { let best = null, bd = 1e9; for (const a of list) for (const b of list) if (a !== b) { const d = distTo(a, b); if (d < bd) { bd = d; best = [a, b]; } } return best; };

Object.assign(ACT, {
  climb:  { w: () => 0, dur: [30, 30], cd: 0,
            enter(s, a) { s.m.o = a.o; s.m.phase = 0; s.m.k = 0; },
            run(s, o, dt) {
              const t = s.m.o, m = s.m;
              if (m.phase === 0) { if (walkTo(s, o, t.x, t.z, .9, reachOf(s, t) * 1.04)) { const d = angTo(s, t.x, t.z); turnTo(s, d, 4); if (Math.abs(d) < .2) m.phase = 1; } if (s.st.t > 9) finish(s); }
              else if (m.phase === 1) { m.from = { x: s.x, z: s.z }; s.hop(1.0, 0, .62, { x: t.x, z: t.z, y: t.size * 1.62 }); s.perch = t; m.phase = 2; }
              else if (m.phase === 2) { if (!s.jmp) { m.phase = 3; m.k = 0; t.kick(.9); t.sp.sy.v -= 2.4; } }
              else if (m.phase === 3) { m.k += dt; s.x = t.x; s.z = t.z; s.perchY = t.size * 1.6 * t.sp.sy.x; o.sy = .93; o.eye = m.k > 1 ? .05 : 1.1; o.hr = Math.sin(m.k * 2.6) * .2;
                if (m.k > 3.4) { const a = s.yaw + rand(-1.2, 1.2), r = reachOf(s, t) * 1.1; s.yaw = a; m.phase = 4; s.hop(.5, 0, .6, { x: t.x + Math.sin(a) * r, z: t.z + Math.cos(a) * r, y: 0 }); } }
              else if (!s.jmp) { s.perch = null; s.perchY = 0; finish(s, .5); } },
            exit(s) { s.perch = null; s.perchY = 0; } },
  under:  { w: () => 0, dur: [30, 30], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o; if (t.st.name !== 'climb' && s.st.t > .5) return finish(s, .2); const on = t.m.phase === 3; o.eye = on ? 1.12 : 1; o.sy = on ? .9 : 1; o.earL = o.earR = on ? [-.3, .9] : null; o.hp = on ? .1 : 0; } },
  dash:   { w: () => 0, dur: [7, 9], cd: 0,
            enter(s) { s.m.p = pickTarget(s); s.m.n = 0; },
            run(s, o) { o.earL = o.earR = [-.7, .1]; if (hopTo(s, o, s.m.p.x, s.m.p.z, .2, 1.45, 0)) { if (++s.m.n > 3) finish(s, .3); else s.m.p = pickTarget(s); } } },
  gaze:   { w: () => 0, dur: [5.5, 7.5], cd: 0,
            enter(s, a) { s.m.a = a.a; s.m.wait = rand(0, 1.2); },
            run(s, o) { if (s.st.t < s.m.wait) return; const d = wrapA(s.m.a - s.yaw); turnTo(s, d, 2.6); o.hy = clamp(d, -.6, .6); if (Math.abs(d) < .2) { o.earL = o.earR = [.16, -.08]; o.sy = 1.04; o.hp = -.12; } } },
  meet:   { w: () => 0, dur: [11, 13], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, r = reachOf(s, t) * .95, d = angTo(s, t.x, t.z);
              if (!s.m.stop) { if (distTo(s, t) > r) walkTo(s, o, t.x, t.z, .6, r); else { turnTo(s, d, 3); if (Math.abs(d) < .15) s.m.stop = s.st.t; } return; }
              const k = smooth(0, .8, s.st.t - s.m.stop); o.pitch = .14 * k; o.eye = 1 - smooth(.6, 1.2, s.st.t - s.m.stop); o.sniff = k < 1 ? 1 : .0001; o.earL = o.earR = [.12, 0]; if (s.st.t - s.m.stop > 5) finish(s); } },
  gather: { w: () => 0, dur: [13, 15], cd: 0,
            enter(s, a) { s.m.p = a.p; },
            run(s, o) { if (!s.m.there) { if (walkTo(s, o, s.m.p.x, s.m.p.z, 1.0, .35) || s.st.t > 9) s.m.there = true; } else turnTo(s, wrapA(Math.atan2(-s.x, -s.z) * .25 - s.yaw), 1.5); if (s.st.t > s.st.dur - .1) begin(s, 'sleep'); } },
  ring:   { w: () => 0, dur: [16, 20], cd: 0,
            enter(s, a) { s.m.c = a.c; s.m.a = a.a; s.m.r = a.r; },
            run(s, o, dt) { const m = s.m, x = m.c.x + Math.sin(m.a) * m.r, z = m.c.z + Math.cos(m.a) * m.r;
              if (Math.hypot(x - s.x, z - s.z) < 1.4) m.a += dt * .42; walkTo(s, o, m.c.x + Math.sin(m.a + .45) * m.r, m.c.z + Math.cos(m.a + .45) * m.r, .85, .1); o.hy *= .3; } },
});

const EVENTS = {
  syncJump: () => { const l = shuffle(free()).slice(0, 5); if (l.length < 3) return false; const h = rand(.6, .85); l.forEach(s => begin(s, 'jump', { n: 2, h, wait: .5 })); return l; },
  climb: () => { const p = nearestPair(free()); if (!p) return false; let [a, b] = p; if (a.size > b.size) [a, b] = [b, a]; begin(b, 'under', { o: a }); begin(a, 'climb', { o: b }); b.m.o = a; return [a, b]; },
  cuddleSleeper: () => { const z = pick(flock.filter(s => s.st.name === 'sleep')); if (!z) return false; const a = pick(free()); if (!a) return false; z.st.dur = Math.max(z.st.dur, z.st.t + 20); begin(a, 'cuddle', { o: z }); return [a, z]; },
  dash: () => { const a = pick(free()); if (!a) return false; begin(a, 'dash'); return [a]; },
  gaze: () => { const l = free(); if (l.length < 4) return false; const a = rand(-.7, .7); l.forEach(s => begin(s, 'gaze', { a })); return l; },
  kiss: () => { const p = nearestPair(free()); if (!p) return false; begin(p[0], 'meet', { o: p[1] }); begin(p[1], 'meet', { o: p[0] }); return p; },
  domino: () => { const p = nearestPair(free()); if (!p || distTo(p[0], p[1]) > 4) return false; const [a, b] = p;
    const side = Math.cos(a.yaw) * (b.x - a.x) - Math.sin(a.yaw) * (b.z - a.z) > 0 ? -1 : 1;   // となりの方へ倒れる
    begin(a, 'flop', { dir: side }); begin(b, 'sway', { d: -(Math.cos(b.yaw) * (b.x - a.x) - Math.sin(b.yaw) * (b.z - a.z) > 0 ? 1 : -1), wait: 1.5 }); return [a, b]; },
  huddle: () => { if (free().length < flock.length - 2) return false;
    const c = { x: rand(-1, 1), z: rand(-1, 1) };
    const slots = [[0, 0], [2.05, .2], [-2.05, .1], [1.05, 1.85], [-1.05, 1.8], [.95, -1.85], [-1.1, -1.8], [3.05, -1.6], [-3.1, 1.9]];
    flock.filter(s => !s.perch).sort((a, b) => b.size - a.size).forEach((s, i) => { s.rollDrive = 0; s.rollGoal = 0; begin(s, 'gather', { p: { x: c.x + slots[i][0] * .96, z: c.z + slots[i][1] * .96 } }); }); return flock.slice(); },
  ring: () => { const l = shuffle(free()).slice(0, 4); if (l.length < 3) return false; const c = { x: rand(-2, 2), z: rand(-2, 2) }, r = 2.7;
    l.forEach((s, i) => begin(s, 'ring', { c, r, a: i / l.length * Math.PI * 2 })); return l; },
};
const EV = { next: 22, hist: [], last: null };
function fireEvent(name) { const who = EVENTS[name](); if (who) { EV.hist.push(name); if (EV.hist.length > 4) EV.hist.shift(); EV.last = { name, who }; } return who; }
function updateEvents(dt) {
  EV.next -= dt;
  if (EV.next > 0) return;
  const names = shuffle(Object.keys(EVENTS).filter(n => !EV.hist.includes(n)));
  for (const n of names) if (fireEvent(n)) { EV.next = rand(32, 70); return; }
  EV.next = 8;
}
