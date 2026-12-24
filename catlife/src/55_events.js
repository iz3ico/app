/* ================= たまに起きる、めずらしい出来事（同じものは続けない） ================= */
const free = () => flock.filter(s => !s.jmp && !s.perch && s.st.name !== 'sleep' && s.st.name !== 'roll' && s.st.name !== 'tumble' && Math.abs(wrapA(s.roll)) < .2);
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
const nearestPair = list => { let best = null, bd = 1e9; for (const a of list) for (const b of list) if (a !== b) { const d = distTo(a, b); if (d < bd) { bd = d; best = [a, b]; } } return best; };

Object.assign(ACT, {
  climb:  { w: () => 0, dur: [40, 40], cd: 0,
            enter(s, a) { s.m.o = a.o; s.m.phase = 0; s.m.k = 0; },
            run(s, o, dt) {
              const t = s.m.o, m = s.m;
              if (m.phase === 0) { if (walkTo(s, o, t.x, t.z, .9, reachOf(s, t) * 1.04)) { const d = angTo(s, t.x, t.z); turnTo(s, d, 4); if (Math.abs(d) < .2) m.phase = 1; } if (s.st.t > 10) finish(s); }
              else if (m.phase === 1) { o.sy = .88; o.pitch = .14; m.k += dt; if (m.k > .8) { m.from = { x: s.x, z: s.z }; s.hop(.9, 0, .66, { x: t.x, z: t.z, y: t.size * 1.72 }); s.perch = t; m.phase = 2; } }
              else if (m.phase === 2) { if (!s.jmp) { m.phase = 3; m.k = 0; t.kick(.9); t.sp.sy.v -= 2.2; } }
              else if (m.phase === 3) { m.k += dt; s.x = t.x; s.z = t.z; s.perchY = t.size * 1.7 * t.sp.sy.x; const k = smooth(0, 2, m.k); o.sy = 1 - .1 * k; o.tuck = k; o.spread = .5 * k; o.eye = m.k > 2.2 ? .03 : 1.1; o.hr = .14 * k; o.breathK = .55; o.swayA = .05; turnTo(s, wrapA(t.yaw - s.yaw), 1.4);
                if (m.k > 12) { const a = s.yaw + rand(-1.2, 1.2), r = reachOf(s, t) * 1.12; s.yaw = a; m.phase = 4; s.hop(.45, 0, .62, { x: t.x + Math.sin(a) * r, z: t.z + Math.cos(a) * r, y: 0 }); } }
              else if (!s.jmp) { s.perch = null; s.perchY = 0; finish(s, .5); } },
            exit(s) { s.perch = null; s.perchY = 0; } },
  under:  { w: () => 0, dur: [40, 40], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o; if (t.st.name !== 'climb' && s.st.t > .5) return finish(s, .2); const on = t.m.phase === 3, k = on ? smooth(0, 3, t.m.k) : 0; o.eye = on ? (t.m.k > 4 ? .05 : 1.12) : 1; o.sy = 1 - .09 * k; o.spread = .5 * k; o.tuck = k; o.earL = o.earR = on && t.m.k < 3 ? [-.3, .9] : null; o.hp = .08 * k; } },
  gaze:   { w: () => 0, dur: [7, 10], cd: 0,
            enter(s, a) { s.m.a = a.a; s.m.wait = rand(0, 2.2); },
            run(s, o) { if (s.st.t < s.m.wait) return; const d = wrapA(s.m.a - s.yaw); turnTo(s, d, 2.2); o.hy = clamp(d, -.6, .6); if (Math.abs(d) < .25) { o.earL = o.earR = [.16, -.08]; o.sy = 1.03; o.hp = -.14; o.swayA = .03; } } },
  meet:   { w: () => 0, dur: [11, 13], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, r = reachOf(s, t) * .93, d = angTo(s, t.x, t.z);
              if (!s.m.stop) { if (distTo(s, t) > r) walkTo(s, o, t.x, t.z, .6, r); else { turnTo(s, d, 3); if (Math.abs(d) < .15) s.m.stop = s.st.t; } return; }
              const k = smooth(0, .8, s.st.t - s.m.stop); o.pitch = .15 * k; o.eye = 1 - smooth(.6, 1.2, s.st.t - s.m.stop); o.earL = o.earR = [.12, 0]; if (s.st.t - s.m.stop > 5) finish(s); } },
  gather: { w: () => 0, dur: [14, 17], cd: 0,
            enter(s, a) { s.m.p = a.p; s.m.sleep = a.sleep; },
            run(s, o) { if (!s.m.there) { if (walkTo(s, o, s.m.p.x, s.m.p.z, 1.0, .35) || s.st.t > 10) s.m.there = true; } else turnTo(s, wrapA(Math.atan2(-s.x, -s.z) * .25 - s.yaw), 1.5); if (s.st.t > s.st.dur - .2) then(s, s.m.sleep ? 'sleep' : 'loaf'); } },
  longsit:{ w: () => 0, dur: [40, 60], cd: 0,
            run(s, o) { o.swayA = 0; o.breathK = .7; o.eye = 1; o.sy = 1; } },
});

const EVENTS = {
  allDash: () => { const l = free(); if (l.length < 3) return false; l.forEach((s, i) => begin(s, 'dash')); return l; },
  pile: () => { const z = shuffle(flock.filter(s => (s.st.name === 'sleep' && s.m.pose === 'curl') || s.st.name === 'loaf' || s.st.name === 'rest'))[0]; if (!z) return false;
    const l = free().filter(s => s !== z).sort((a, b) => a.size - b.size); if (!l.length) return false; const a = l[0]; begin(z, 'under', { o: a }); begin(a, 'climb', { o: z }); return [a, z]; },
  cluster: () => { const l = shuffle(free()).slice(0, 5); if (l.length < 3) return false; const c = { x: l.reduce((a, s) => a + s.x, 0) / l.length * .6, z: l.reduce((a, s) => a + s.z, 0) / l.length * .6 };
    const slots = [[0, 0], [2.2, .25], [-2.2, .1], [1.1, 1.95], [-1.15, 1.9]], sleep = Math.random() < .6;
    l.sort((a, b) => b.size - a.size).forEach((s, i) => begin(s, 'gather', { p: { x: c.x + slots[i][0], z: c.z + slots[i][1] }, sleep })); return l; },
  longSit: () => { const a = pick(free()); if (!a) return false; begin(a, 'longsit'); return [a]; },
  gaze: () => { const l = free(); if (l.length < 4) return false; const a = rand(-.9, .9); l.forEach(s => begin(s, 'gaze', { a })); return l; },
  emptySpot: () => { const l = shuffle(free()).slice(0, 4); if (l.length < 3) return false; const p = pickTarget(l[0]);
    l.forEach(s => { const d = angTo(s, p.x, p.z); s.yaw = s.yaw; begin(s, 'gaze', { a: wrapA(s.yaw + d) }); s.st.dur = rand(10, 14); }); return l; },
  tailChase: () => { const a = pick(free()); if (!a) return false; begin(a, 'tail', { long: true }); return [a]; },
  roller: () => { const a = pick(free()); if (!a) return false; begin(a, 'rolling'); return [a]; },
  kiss: () => { const p = nearestPair(free()); if (!p) return false; begin(p[0], 'meet', { o: p[1] }); begin(p[1], 'meet', { o: p[0] }); return p; },
  cuddleSleeper: () => { const z = pick(flock.filter(s => s.st.name === 'sleep')); if (!z) return false; const a = pick(free()); if (!a) return false; z.st.dur = Math.max(z.st.dur, z.st.t + 24); begin(a, 'cuddle', { o: z }); return [a, z]; },
};
const EV = { next: 28, hist: [], last: null };
function fireEvent(name) { const who = EVENTS[name](); if (who) { EV.hist.push(name); if (EV.hist.length > 5) EV.hist.shift(); EV.last = { name, who }; } return who; }
function updateEvents(dt) {
  EV.next -= dt;
  if (EV.next > 0) return;
  const names = shuffle(Object.keys(EVENTS).filter(n => !EV.hist.includes(n)));
  for (const n of names) if (fireEvent(n)) { EV.next = rand(45, 100); return; }
  EV.next = 10;
}
