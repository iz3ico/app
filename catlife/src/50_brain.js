/* ================= 行動：一匹ずつ、性格・眠さ・気分・近くの仲間で決まる気まぐれ ================= */
const HOME_R = 7.8;
const LABEL = { rest: 'すわっている', stare: 'なにか みている', look: 'きょろきょろ', loaf: '香箱ずわり', walk: 'ゆっくり おさんぽ', jump: 'ぴょん', sleep: 'すやすや', stretch: 'のびー', groom: 'けづくろい',
  tail: 'しっぽと あそぶ', roll: 'ころん', dash: 'とつぜん ダッシュ', visit: 'あいに いく', nose: 'はなで ごあいさつ', greeted: 'ごあいさつ', beside: 'となりに すわる', cuddle: 'ぴとっ',
  tap: 'ちょん、と さわる', touched: 'ちょんと された', circle: 'まわりを ぐるぐる', chase: 'おいかける', flee: 'にげる', tumble: 'いっしょに ころん', follow: 'ついていく', mimic: 'まねっこ', avoid: 'すこし はなれる',
  climb: 'よじのぼる', under: 'のられている', gaze: 'みんなで おなじほう', meet: 'はなと はなを ぴとっ', gather: 'あつまる', longsit: 'じっと している', rolling: 'ごろごろ ころがる' };
const flock = [];
const neighbors = (s, r) => flock.filter(o => o !== s && Math.hypot(o.x - s.x, o.z - s.z) < r);
const angTo = (s, x, z) => wrapA(Math.atan2(x - s.x, z - s.z) - s.yaw);
const distTo = (s, o) => Math.hypot(o.x - s.x, o.z - s.z);
const reachOf = (a, b) => (a.size + b.size) * 1.14;
const isFriend = (a, b) => (a.def.friends || []).includes(b.id);
const AWAKE = ['rest', 'look', 'stare', 'walk', 'loaf'];
const COPY = ['rest', 'loaf', 'stretch', 'groom', 'roll', 'sleep', 'tail', 'stare'];
function turnTo(s, d, max = 2.2) { s.yawV = clamp(d * 2.2, -max, max); }
function pickTarget(s, r = HOME_R * .85) {
  for (let i = 0; i < 16; i++) {
    const a = rand(Math.PI * 2), d = Math.sqrt(Math.random()) * r, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (Math.hypot(x - s.x, z - s.z) > 1.5 && flock.every(o => o === s || Math.hypot(o.x - x, o.z - z) > 2.6)) return { x, z };
  }
  return { x: rand(-4, 4), z: rand(-4, 4) };
}
/* 行き先へ歩く。着いたら true。向きが大きく違うときは、まずその場で向きを変える */
function walkTo(s, o, x, z, speed, near = .6) {
  const d = angTo(s, x, z), dist = Math.hypot(x - s.x, z - s.z);
  if (dist < near) return true;
  turnTo(s, d, speed > 2 ? 4.5 : 2); s.walk = Math.abs(d) < .9 ? speed : speed * .22; o.hy = clamp(d * .6, -.5, .5);
  return false;
}
const finish = (s, extra = 0) => { s.st.dur = Math.min(s.st.dur, s.st.t + extra); };
const then = (s, name, arg) => { s.next = { name, arg }; };
const others = s => neighbors(s, 14).filter(o => !o.perch);
const ease = (t, dur, a = .5, b = .6) => smooth(0, a, t) * (1 - smooth(dur - b, dur, t));   // はじめと終わりに間をつくる

/* 重み w(s)、長さ dur、休み時間 cd */
const ACT = {
  rest:   { w: () => 2.6, dur: [4, 11], cd: 2,
            enter(s) { s.m.k = rand(6); s.m.hy = rand(-.25, .25); },
            run(s, o) { const t = s.st.t; if (s.m.still) return; o.sy = 1 - .02 * smooth(0, 1, t); o.hy = s.m.hy * smooth(1, 2.5, t) + Math.sin(t * .4 + s.m.k) * .05;
              if (t > s.st.dur * .6) { o.eye = .62; o.hp = .03; } } },
  stare:  { w: s => .8 * s.per.curious, dur: [5, 11], cd: 18,
            enter(s, a) { s.m.hy = a?.hy ?? pick([-1, 1]) * rand(.25, .75); s.m.hp = rand(-.3, .05); },
            run(s, o) { const k = smooth(.2, .9, s.st.t); o.hy = s.m.hy * k; o.hp = s.m.hp * k; o.eye = 1.1; o.swayA = .02; o.earL = o.earR = [.16 * k, -.06]; o.breathK = .8; } },
  look:   { w: s => 1.7 * s.per.curious, dur: [4, 9], cd: 6,
            enter(s) { s.m.next = 0; },
            run(s, o, dt) { const m = s.m; m.next -= dt; if (m.next <= 0) { m.next = rand(.8, 2.4); m.hy = rand(-.75, .75); m.hp = rand(-.2, .18); m.hr = rand(-.16, .16); m.ear = Math.random(); }
              o.hy = m.hy || 0; o.hp = m.hp || 0; o.hr = m.hr || 0; o.swayA = .16;
              if (m.ear < .3) o.earL = [.1, -.05]; else if (m.ear < .6) o.earR = [.1, -.05]; else if (m.ear < .75) { o.earL = o.earR = [.14, -.1]; o.sy = 1.03; } else if (m.ear < .85) { o.earL = [0, .8]; } } },
  loaf:   { w: s => 1.0 * (.6 + s.per.sleepy * .5), dur: [10, 24], cd: 16,
            enter(s) { s.m.hy = rand(-.3, .3); },
            run(s, o) { const t = s.st.t, k = smooth(0, 1.6, t) * (1 - smooth(s.st.dur - 1, s.st.dur, t)); o.tuck = k; o.sy = 1 - .09 * k; o.spread = .55 * k; o.tail = 'wrap'; o.swayA = .03;
              o.eye = t > 4 ? (Math.sin(t * .5) > -.3 ? .42 : .05) : .9; o.hy = s.m.hy * Math.sin(t * .23); o.hp = .05 * k; o.breathK = .65; } },
  walk:   { w: s => 2.6 * s.per.energy * (Math.hypot(s.x, s.z) > HOME_R ? 2.5 : 1), dur: [6, 14], cd: 4,
            enter(s, a) { s.m.p = a?.p || pickTarget(s); s.m.pause = rand(2, 5); s.m.stop = 0; s.m.v = rand(.55, .95) * s.per.energy; },
            run(s, o, dt) { const m = s.m; if (m.stop > 0) { m.stop -= dt; o.hy = m.ly; o.hp = -.06; return; } m.pause -= dt;
              if (m.pause <= 0) { m.pause = rand(2, 5); m.stop = rand(.6, 1.8); m.ly = rand(-.7, .7);
                const r = Math.random(); if (r < .22) m.p = pickTarget(s); else if (r < .3) finish(s, m.stop); }   // 途中で気が変わる
              if (walkTo(s, o, m.p.x, m.p.z, m.v)) finish(s, .2); } },
  jump:   { w: s => .35 * s.per.energy, dur: [2.4, 3.4], cd: 20,
            enter(s, a) { s.m.h = a?.h || rand(.4, .75); s.m.wait = .35; s.m.n = 1; },
            run(s, o, dt) { const m = s.m; m.wait -= dt; if (!s.jmp && m.wait <= 0) { if (m.n > 0) { s.hop(m.h, rand(.3, .9)); m.n--; } else finish(s, .5); } if (s.jmp) o.earL = o.earR = [.1, -.06]; } },
  sleep:  { w: s => (.45 + s.tired * .9) * s.per.sleepy * (neighbors(s, 3.6).some(o => o.st.name === 'sleep') ? 2 : 1), dur: [22, 55], cd: 25,
            enter(s, a) {
              const r = Math.random() / (.6 + s.per.rolly * .4);
              s.m.pose = a?.pose || (r < .16 ? 'belly' : r < .45 ? 'side' : 'curl'); s.m.side = a?.side || s.tailSide; s.m.ear = rand(.3, .9); s.m.tw = rand(3, 8); },
            run(s, o, dt) { const t = s.st.t, m = s.m, wake = s.st.dur - 2.6, k = smooth(0, 2.6, t) * (1 - smooth(wake, wake + 1.8, t));
              o.eye = t > 1.4 && t < wake + .5 ? 0 : t < 1.4 ? .5 : .55; o.breathK = .46; o.swayA = .012;
              if (m.pose === 'curl') { o.sy = 1 - .13 * k; o.spread = .85 * k; o.tuck = k; o.pitch = .17 * k; o.hp = .16 * k; o.hr = -.26 * m.side * k; o.hy = .2 * m.side * k; o.tail = 'wrap'; o.tailSide = m.side; }
              else if (m.pose === 'side') { s.rollGoal = t < wake ? -m.side * 1.28 * smooth(.5, 1.2, t) : 0; o.sy = 1 - .08 * k; o.spread = .5 * k; o.lie = .12 * k; o.hr = m.side * .2 * k; o.tail = 'low'; o.armL = o.armR = .14 * k; }
              else { o.lie = .78 * k; s.rollGoal = m.side * .2 * k; o.spread = .5 * k; o.sy = 1 - .06 * k; o.hp = .46 * k; o.hr = .14 * m.side * k; o.armL = o.armR = .42 * k; o.tail = 'low'; }
              const e = [-.8 * k, m.ear * .6 * k]; o.earL = e; o.earR = [e[0] * .85, e[1] * .8];
              m.tw -= dt; if (m.tw <= 0 && t < wake) { m.tw = rand(4, 11); if (Math.random() < .55) pick(s.ears).fwd.v += 3.5; else s.kick(.12); }
              s.tired = Math.max(0, s.tired - dt * .02); },
            exit(s) { s.rollGoal = 0; s.sp.sy.v += .7; if (!s.next) then(s, pick(['stretch', 'stretch', 'groom', 'rest'])); } },
  stretch:{ w: s => .55 + (s.last === 'loaf' ? 1.2 : 0), dur: [4.2, 5], cd: 22,
            run(s, o) { const t = s.st.t, k = smooth(.3, 1.6, t) * (1 - smooth(s.st.dur - 1.5, s.st.dur - .3, t)); o.stretch = k; o.hp = -.26 * k; o.eye = k > .5 ? .05 : 1; o.mouth = smooth(1.5, 2.1, t) * (1 - smooth(2.5, 3.1, t));
              o.earL = o.earR = [-.5 * k, .2 * k]; o.tail = k > .2 ? 'raise' : null; o.swayA = .05; } },
  groom:  { w: s => 1.2 * (s.last === 'sleep' ? 2.2 : 1), dur: [6, 11], cd: 14,
            enter(s, a) { s.m.side = pick([-1, 1]); s.m.kind = a?.kind || pick(['paw', 'face', 'chest']); s.m.seq = s.m.kind === 'face' ? ['paw', 'face'] : [s.m.kind]; },
            run(s, o) { const t = s.st.t, m = s.m, k = t > .5 && t < s.st.dur - .9 ? 1 : 0;
              const kind = m.seq.length > 1 && t > s.st.dur * .38 ? 'face' : m.seq[0];
              if (!k) return;
              o.paw = m.side; o.groomKind = kind;
              if (kind === 'paw') { o.groom = 1; o.lick = 1; o.eye = .05; o.hp = .2 + Math.sin(t * 7.5) * .05; o.hy = m.side * .08; o.pitch = .05; }
              else if (kind === 'face') { o.groom = 1; o.eye = .05; o.hp = .08 + Math.sin(t * 5.2) * .05; o.hr = m.side * .22 + Math.sin(t * 2.6) * .05; o[m.side > 0 ? 'earR' : 'earL'] = [.5 * Math.max(0, Math.sin(t * 5.2)), .12]; }
              else { o.lick = 2; o.eye = .05; o.hp = .55 + Math.sin(t * 7) * .07; o.hy = m.side * (.2 + Math.sin(t * .9) * .12); o.hr = -m.side * .2; o.pitch = .12; }
              if (Math.floor(t * 1.6) !== m.n) { m.n = Math.floor(t * 1.6); s.onGroom?.(s); } } },
  tail:   { w: s => .55 * s.per.curious * (s.def.tail === 'short' ? .6 : 1), dur: [8, 13], cd: 34,
            enter(s, a) { s.m.side = s.tailSide; s.m.long = a?.long; if (a?.long) s.st.dur = rand(18, 24); },
            run(s, o) { const t = s.st.t, m = s.m, d = s.st.dur; o.tail = 'side'; o.tailSide = m.side;
              const look = t < d * .34 && !m.long || t < 2, spin = !look && (m.long ? t < d - 3 : t < d * .72);
              if (look) { o.hy = m.side * .75; o.hp = .28; o.swayA = .22; o.swayF = 3.2; o.earL = o.earR = [.2, -.05]; }
              else if (spin) { const c = (t * .42) % 1; if (c < .72) { s.yawV = m.side * 3.4; s.walk = .42; } o.hy = m.side * .8; o.hp = .22; o.swayA = .2; o.swayF = 5; if (c > .8) o.eye = 1.12; }
              else { const k = ease(t - d * .72, d * .28, .3, .6); const p = Math.max(0, Math.sin(t * 6)) * k; o[m.side > 0 ? 'reachR' : 'reachL'] = p * .75; o.hy = m.side * .7 * k; o.hp = .26 * k; o.swayA = .24; o.swayF = 4; o.pitch = .08 * k; } },
            exit(s) { if (!s.next && Math.random() < .5) then(s, 'rest'); } },
  roll:   { w: s => .55 * s.per.rolly, dur: [9, 15], cd: 26,
            enter(s, a) { s.m.dir = a?.dir || pick([-1, 1]); s.m.up = rand(3.5, 7.5); },
            run(s, o) { const t = s.st.t, d = s.m.dir;
              if (t < .8) { s.rollGoal = -d * .28; o.hy = d * .3; }
              else if (t < s.m.up) { if (!s.m.tipped) { s.rollDrive = d * 3.1; if (d * s.roll > 1.2) s.m.tipped = true; } else { s.rollDrive = 0; s.rollGoal = d * 1.4; }
                o.eye = t > 2.4 ? .05 : 1.1; o.kick = (t % 2.6) < .9 ? 1 : 0; o.armL = o.armR = .25 + Math.max(0, Math.sin(t * 2.4)) * .3; o.earL = o.earR = [-.2, .3]; o.tail = 'low'; o.swayA = .3; o.swayF = 2.4; }
              else { s.rollDrive = 0;                                     // 起き上がりは、もぞもぞしてから
                if (t < s.m.up + 1.8) { s.rollGoal = d * (1.4 - .45 * Math.max(0, Math.sin((t - s.m.up) * 7))); o.kick = 1; o.armL = o.armR = .5 + Math.sin(t * 12) * .4; }
                else { s.rollGoal = 0; if (Math.abs(wrapA(s.roll)) < .18 && Math.abs(s.rollV) < .5) finish(s, .6); } } },
            exit(s) { s.rollDrive = 0; s.rollGoal = 0; } },
  rolling:{ w: () => 0, dur: [8, 9], cd: 0,
            enter(s) { s.m.d = pick([-1, 1]); const a = Math.atan2(s.x, s.z); s.yaw = wrapA(a + (Math.cos(a - s.yaw) > 0 ? 0 : 0)); },
            run(s, o) { const t = s.st.t; if (t > .6 && t < 4.4) { s.rollDrive = s.m.d * 3.4; o.eye = .05; o.tail = 'low'; o.armL = o.armR = .4; o.earL = o.earR = [-.3, .4]; }
              else { s.rollDrive = 0; s.rollGoal = 0; if (t > 5.5 && Math.abs(wrapA(s.roll)) < .2) { o.eye = 1.12; } } },
            exit(s) { s.rollDrive = 0; then(s, 'look'); } },
  dash:   { w: s => .2 * s.per.energy * s.per.energy, dur: [9, 11], cd: 45,
            enter(s) { s.m.p = pickTarget(s); if (Math.hypot(s.m.p.x - s.x, s.m.p.z - s.z) > 6.5) { const k = 6 / Math.hypot(s.m.p.x - s.x, s.m.p.z - s.z); s.m.p = { x: lerp(s.x, s.m.p.x, k), z: lerp(s.z, s.m.p.z, k) }; } s.m.stopAt = 0; },
            run(s, o) { const t = s.st.t, m = s.m;
              if (!m.stopAt) { if (t < .6) { turnTo(s, angTo(s, m.p.x, m.p.z), 7); o.sy = .9; o.pitch = .12; o.earL = o.earR = [.2, -.05]; return; }
                if (walkTo(s, o, m.p.x, m.p.z, 4.6, .8) || t > 4) { m.stopAt = t; s.kick(.7, { x: Math.sin(s.yaw) * .12, z: Math.cos(s.yaw) * .12 }); s.sp.pitch.v += 1.6; s.onLand?.(s, .2); }
                o.earL = o.earR = [-.6, .1]; return; }
              const u = t - m.stopAt; o.eye = u < 1.2 ? 1.1 : u > 3.5 && u < 6 ? .05 : .9;    // 急に止まって、なにごともなかったように
              o.hy = u > 1.6 ? clamp(wrapA(Math.atan2(-s.x, -s.z) - s.yaw), -.5, .5) * .5 : 0; if (u > 3.5 && u < 6) { o.paw = 1; o.groom = 1; o.groomKind = 'paw'; o.lick = 1; o.hp = .2; } if (u > 6.5) finish(s); } },

  visit:  { w: s => { const n = others(s); return n.length ? 1.5 * s.per.social * (n.some(o => isFriend(s, o)) ? 1.5 : 1) : 0; }, dur: [10, 16], cd: 10,
            enter(s, a) { const n = others(s), f = n.filter(o => isFriend(s, o)); s.m.o = a?.o || pick(f.length && Math.random() < .7 ? f : n); s.m.then = a?.then; },
            run(s, o) { const t = s.m.o; if (!t || t.perch) return finish(s);
              const r = reachOf(s, t);
              if (t.st.name === 'sleep' && distTo(s, t) < r + .5) { begin(s, 'cuddle', { o: t }); return; }
              if (distTo(s, t) > r + .25) { walkTo(s, o, t.x, t.z, .85 * s.per.energy, r); return; }
              const d = angTo(s, t.x, t.z); turnTo(s, d);
              if (Math.abs(d) < .25) {
                const free = AWAKE.includes(t.st.name), q = Math.random();
                if (q < .28 && free) { begin(t, 'greeted', { o: s }); begin(s, 'nose', { o: t }); }
                else if (q < .48 && free) { begin(s, 'tap', { o: t }); }
                else if (q < .60) begin(s, 'circle', { o: t });
                else if (q < .70 && free && s.per.energy > .9) { begin(t, 'flee', { o: s }); begin(s, 'chase', { o: t }); }
                else if (q < .78 && free && s.per.rolly > .9) { const dir = pick([-1, 1]); begin(t, 'tumble', { dir, wait: .9 }); begin(s, 'tumble', { dir, wait: 0 }); }
                else if (q < .9) begin(s, 'beside', { o: t });
                else begin(s, 'cuddle', { o: t });
              } } },
  nose:   { w: () => 0, dur: [3.2, 4.6], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z), k = smooth(0, 1, s.st.t); turnTo(s, d); o.pitch = .12 * k; o.hp = .03 + Math.sin(s.st.t * 5.5) * .05; o.hr = Math.sin(s.st.t * 2.4) * .12; o.eye = s.st.t > 1.8 ? .05 : 1; o.earL = o.earR = [.22, -.03]; if (distTo(s, t) > reachOf(s, t)) s.walk = .15; } },
  greeted:{ w: () => 0, dur: [3.2, 4.6], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z); turnTo(s, d, 1.6); o.hy = clamp(d, -.6, .6); o.hp = .03 - Math.sin(s.st.t * 4.3) * .05; o.eye = s.st.t > 2 ? .05 : 1.1; o.pitch = .08; } },
  beside: { w: () => 0, dur: [8, 18], cd: 0,
            enter(s, a) { s.m.o = a.o; s.m.side = angTo(a.o, s.x, s.z) > 0 ? 1 : -1; },
            run(s, o) { const t = s.m.o, r = reachOf(s, t) * .94, side = s.m.side;
              const x = t.x + Math.cos(t.yaw) * side * r, z = t.z - Math.sin(t.yaw) * side * r;
              if (!s.m.there && s.st.t < 7) { if (walkTo(s, o, x, z, .75, .45)) s.m.there = true; return; }
              turnTo(s, wrapA(t.yaw - s.yaw), 1.8); o.sy = .975; o.hy = -side * .34 * smooth(.3, .7, Math.sin(s.st.t * .7)); o.hr = side * .08; o.earL = o.earR = [-.1, .08]; o.eye = s.st.t > 8 ? .45 : 1; } },
  cuddle: { w: () => 0, dur: [12, 30], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z), r = reachOf(s, t) * .84, dist = distTo(s, t);
              if (dist > r + .12 && s.st.t < 8) { walkTo(s, o, t.x, t.z, .45, r); return; }
              const k = smooth(0, 2.4, s.st.t), side = d > 0 ? 1 : -1;
              o.sy = 1 - .08 * k; o.spread = .4 * k; o.tuck = .6 * k; o.hr = -side * .22 * k; o.hy = side * .2 * k; o.eye = s.st.t > 2.6 ? .02 : 1; o.breathK = .55; o.earL = o.earR = [-.5 * k, .25 * k]; o.tail = 'wrap'; o.swayA = .02;
              if (dist > 4) finish(s); if (s.st.t > s.st.dur - .2 && t.st.name === 'sleep' && Math.random() < .5) then(s, 'sleep'); } },
  tap:    { w: () => 0, dur: [5, 6], cd: 0,
            enter(s, a) { s.m.o = a.o; s.m.side = pick([-1, 1]); },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z), u = s.st.t; turnTo(s, d, 2.5); if (distTo(s, t) > reachOf(s, t) * .98) walkTo(s, o, t.x, t.z, .6, reachOf(s, t) * .95);
              const p = Math.max(0, Math.sin((u - 1) * 5.4)) * (u > 1 && u < 3.4 ? 1 : 0); o[s.m.side > 0 ? 'reachR' : 'reachL'] = p; o.hr = s.m.side * .14 * smooth(0, 1, u); o.pitch = .06 + p * .05; o.earL = o.earR = [.2, -.05];
              if (p > .9 && !s.m.hit) { s.m.hit = 1; t.kick(.45, { x: Math.sin(s.yaw) * .1, z: Math.cos(s.yaw) * .1 }); s.onBump?.(s, .25); if (AWAKE.includes(t.st.name)) begin(t, 'touched', { o: s }); }
              if (u > 4) o.eye = .1; } },
  touched:{ w: () => 0, dur: [3.4, 4.4], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z), u = s.st.t; if (u > .5) { turnTo(s, d, 2); o.hy = clamp(d, -.6, .6); } o.eye = u < 1.2 ? 1.12 : u > 2.4 ? .05 : 1; o.sy = u < .5 ? .95 : 1; o.earL = o.earR = u < 1 ? [-.3, .5] : [0, 0];
              if (u > s.st.dur - .15 && !s.next && Math.random() < .35) then(s, 'tap', { o: t }); } },
  circle: { w: () => 0, dur: [9, 12], cd: 0,
            enter(s, a) { s.m.o = a.o; s.m.a = Math.atan2(s.x - a.o.x, s.z - a.o.z); s.m.d = pick([-1, 1]); },
            run(s, o, dt) { const t = s.m.o, m = s.m, r = reachOf(s, t) * 1.12; if (t.perch) return finish(s);
              const px = t.x + Math.sin(m.a) * r, pz = t.z + Math.cos(m.a) * r; if (Math.hypot(px - s.x, pz - s.z) < 1) m.a += dt * m.d * .6;
              walkTo(s, o, t.x + Math.sin(m.a + m.d * .5) * r, t.z + Math.cos(m.a + m.d * .5) * r, .95, .1); o.hy = clamp(angTo(s, t.x, t.z), -.7, .7); o.tail = 'raise';
              if (s.st.t > s.st.dur - .15) then(s, 'beside', { o: t }); } },
  chase:  { w: () => 0, dur: [7, 9], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o; if (s.st.t < .7) { turnTo(s, angTo(s, t.x, t.z), 6); o.sy = .92; return; }
              if (distTo(s, t) > reachOf(s, t) * 1.05 && t.st.name === 'flee') walkTo(s, o, t.x, t.z, 2.9 * s.speedK, .1); else { turnTo(s, angTo(s, t.x, t.z), 3); if (s.st.t > 3) finish(s, 1.2); o.eye = 1.1; } o.earL = o.earR = [-.25, 0]; },
            exit(s) { if (!s.next) then(s, pick(['rest', 'groom', 'beside'].slice(0, 2))); } },
  flee:   { w: () => 0, dur: [6, 7.5], cd: 0,
            enter(s, a) { s.m.o = a.o; s.m.p = pickTarget(s); s.m.n = 0; },
            run(s, o) { if (s.st.t < .35) { o.sy = .93; return; } if (walkTo(s, o, s.m.p.x, s.m.p.z, 2.7, .9)) { if (++s.m.n > 1) finish(s); else s.m.p = pickTarget(s); } o.earL = o.earR = [-.5, .15]; o.tail = 'raise'; },
            exit(s) { if (!s.next) then(s, 'look'); } },
  tumble: { w: () => 0, dur: [9, 11], cd: 0,
            enter(s, a) { s.m.d = a.dir; s.m.wait = a.wait; },
            run(s, o) { const t = s.st.t - s.m.wait, d = s.m.d; if (t < .3) return;
              if (t < 5.5) { s.rollDrive = 0; s.rollGoal = d * 1.34; o.eye = t > 1.5 && (t % 3) < 2 ? .05 : 1; o.kick = (t % 2) < .8 ? 1 : 0; o.armL = o.armR = .35 + Math.sin(t * 5) * .25; o.tail = 'low'; o.earL = o.earR = [-.2, .3]; if (!s.m.k) { s.m.k = 1; s.rollV += d * 2.6; s.kick(.4); } }
              else { s.rollGoal = 0; } },
            exit(s) { s.rollDrive = 0; s.rollGoal = 0; } },
  follow: { w: s => { const l = others(s).filter(o => o.st.name === 'walk'); return l.length ? .7 * s.per.social : 0; }, dur: [9, 16], cd: 18,
            enter(s, a) { s.m.o = a?.o || pick(others(s).filter(o => o.st.name === 'walk')); },
            run(s, o) { const t = s.m.o; if (!t || t.perch) return finish(s); const r = reachOf(s, t) * 1.04;
              if (distTo(s, t) > r) walkTo(s, o, t.x, t.z, 1.05 * s.per.energy, r); else { turnTo(s, angTo(s, t.x, t.z), 1.4); o.hp = -.06; } o.tail = null; } },
  mimic:  { w: s => s.def.mimic && others(s).some(o => COPY.includes(o.st.name)) ? 2.6 : 0, dur: [12, 14], cd: 12,
            enter(s) { s.m.o = pick(others(s).filter(o => COPY.includes(o.st.name))); },
            run(s, o) { const t = s.m.o; if (!t || !COPY.includes(t.st.name)) return finish(s);
              const r = reachOf(s, t) * 1.25;
              if (distTo(s, t) > r && s.st.t < 9) { walkTo(s, o, t.x, t.z, .9, r); return; }
              const d = wrapA(t.yaw - s.yaw); turnTo(s, d, 2.4); o.hy = clamp(angTo(s, t.x, t.z), -.7, .7); o.earL = o.earR = [.12, -.04];
              if (Math.abs(d) < .25) { s.m.hold = (s.m.hold || 0) + 1 / 60; if (s.m.hold > 1.2) begin(s, t.st.name); } } },
  avoid:  { w: s => s.def.shy && neighbors(s, 3.4).length ? 5 : 0, dur: [6, 9], cd: 6,
            enter(s) { let ax = 0, az = 0; for (const o of neighbors(s, 6)) { const d = distTo(s, o) || 1; ax += (s.x - o.x) / d / d; az += (s.z - o.z) / d / d; }
              const l = Math.hypot(ax, az) || 1; let x = s.x + ax / l * 3.6, z = s.z + az / l * 3.6; const r = Math.hypot(x, z); if (r > HOME_R) { x *= HOME_R / r; z *= HOME_R / r; } s.m.p = { x, z }; s.m.there = false; },
            run(s, o) { if (!s.m.there) { if (walkTo(s, o, s.m.p.x, s.m.p.z, .8, .5) || s.st.t > 6) s.m.there = true; } else finish(s); } },
};
function begin(s, name, arg) {
  const prev = s.st?.name;
  s.next = null;
  if (prev && ACT[prev].exit) ACT[prev].exit(s);
  if (prev) { s.ready[prev] = s.clock + ACT[prev].cd * rand(.7, 1.3); s.before = s.last; s.last = prev; }
  const a = ACT[name];
  s.st = { name, t: 0, dur: rand(a.dur[0], a.dur[1]) };
  s.m = {};
  a.enter?.(s, arg);
}
function choose(s) {
  const list = []; let sum = 0;
  for (const name in ACT) {
    if ((s.ready[name] || 0) > s.clock || name === s.st.name) continue;
    let w = ACT[name].w(s);
    if (!w) continue;
    if (name === s.last) w *= .25; else if (name === s.before) w *= .55;
    const same = flock.filter(o => o !== s && o.st.name === name).length;   // みんな同じことをしない
    w /= 1 + same * same * .7;
    w *= .65 + Math.random() * .7;                                           // そのときの気分
    list.push([name, w]); sum += w;
  }
  let r = Math.random() * sum;
  for (const [name, w] of list) if ((r -= w) <= 0) return name;
  return 'rest';
}
function think(s, dt) {
  const o = { hy: 0, hp: 0, hr: 0, pitch: 0, sy: 1, groom: 0, groomKind: 'face', paw: 0, mouth: 0, eye: 1, breathK: 1, armL: 0, armR: 0, reachL: 0, reachR: 0, kick: 0,
    stretch: 0, spread: 0, tuck: 0, lie: 0, earL: null, earR: null, tail: null, tailSide: 0, swayA: .10, swayF: 1.3 * s.speedK, lick: 0 };
  s.clock += dt; s.st.t += dt; s.walk = 0; s.yawV = 0;
  if (s.st.name !== 'sleep') s.tired = Math.min(1, s.tired + dt * .004 * s.per.sleepy);
  ACT[s.st.name].run?.(s, o, dt);
  if (s.st.t >= s.st.dur && !s.jmp && !s.perch) {
    const n = s.next;
    if (n && !(n.arg?.o && n.arg.o.perch)) begin(s, n.name, n.arg);
    else { begin(s, choose(s)); }
    if (s.st.name === 'rest' && Math.random() < .25) s.st.dur *= .5;
  }
  return o;
}

/* 体どうし：球で重なりを測って、やわらかく押し返し、接する面でむにゅっとへこませる */
const _cn = new THREE.Vector3();
function collide(dt) {
  for (const s of flock) s.dents = [];
  for (let i = 0; i < flock.length; i++) for (let j = i + 1; j < flock.length; j++) {
    const a = flock[i], b = flock[j];
    if (a.perch || b.perch || Math.hypot(a.x - b.x, a.z - b.z) > (a.size + b.size) * 1.7) continue;
    if (Math.abs(a.lift - b.lift) > .9) continue;
    const p = a.sphere, q = b.sphere;
    _cn.subVectors(q.c, p.c);
    const d = _cn.length() || .001, over = p.r + q.r - d;
    if (over < -.05) continue;
    _cn.divideScalar(d);
    const mid = _cn.dot(p.c) + (d + p.r - q.r) / 2;
    a.dents.push({ over, n: [_cn.x, _cn.y, _cn.z, mid], s: [q.c.x, q.c.y, q.c.z, q.r * 1.06] });
    b.dents.push({ over, n: [-_cn.x, -_cn.y, -_cn.z, -mid], s: [p.c.x, p.c.y, p.c.z, p.r * 1.06] });
    const deep = over - .15 * Math.min(a.size, b.size);
    if (deep <= 0) continue;
    const l = Math.hypot(_cn.x, _cn.z) || 1, wx = _cn.x / l, wz = _cn.z / l;
    const ma = a.size ** 3, mb = b.size ** 3, ka = mb / (ma + mb), kb = ma / (ma + mb), push = deep * (1 - Math.exp(-dt * 12));
    a.x -= wx * push * ka; a.z -= wz * push * ka; b.x += wx * push * kb; b.z += wz * push * kb;
    const rv = (a.pvx + a.vx - b.pvx - b.vx) * wx + (a.pvz + a.vz - b.pvz - b.vz) * wz;
    if (rv > .4 && a.clock - (a.hitAt || -9) > .8) {
      a.hitAt = a.clock; const imp = Math.min(.8, rv * .3);
      a.kick(imp * kb, { x: -wx * .1, z: -wz * .1 }); b.kick(imp * ka * 1.4, { x: wx * .1, z: wz * .1 });
      b.vx += wx * imp * kb; b.vz += wz * imp * kb; a.onBump?.(a, imp);
    }
  }
  for (const s of flock) {
    s.dents.sort((p, q) => q.over - p.over);
    for (let i = 0; i < 4; i++) {
      const d = s.dents[i];
      if (d) { s.U.uDentP.value[i].fromArray(d.n); s.U.uDentS.value[i].fromArray(d.s); } else s.U.uDentS.value[i].w = 0;
    }
    const r = Math.hypot(s.x, s.z);   // 遠くへ行きすぎない
    if (r > HOME_R + .8) { const k = (r - HOME_R - .8) / r * (1 - Math.exp(-dt * 1.6)); s.x -= s.x * k; s.z -= s.z * k; }
  }
}
