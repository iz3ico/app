/* ================= 行動：一匹ずつ、重みつきの気まぐれ ================= */
const HOME_R = innerWidth < innerHeight ? 5.8 : 7.6;   // 縦長の画面では、少しだけ近くで暮らす
const LABEL = { rest: 'おすわり', stare: 'じーっ', look: 'きょろきょろ', walk: 'とことこ', hop: 'ぴょんぴょん', run: 'いっしょうけんめい はしる', sniff: 'くんくん', wag: 'おしり ぷりぷり',
  tilt: 'こてん？', stretch: 'のびー', shake: 'ぶるぶる', sleep: 'すやすや', roll: 'ごろん', visit: 'あいに いく', nose: 'はなで ごあいさつ', greeted: 'ごあいさつ',
  paw: 'ちょん', pawed: 'ちょんされた', beside: 'となりに すわる', cuddle: 'ぴったり', follow: 'ついていく', chase: 'おいかけっこ', flee: 'にげろー', copy: 'まねっこ',
  alone: 'ひとりで のんびり', sway: 'つられて ゆらゆら', climb: 'よりかかり', under: 'まくら', dash: 'とつぜん ダッシュ', gaze: 'みんなで おなじほう', meet: 'はなと はなを ぴとっ', dango: 'もふもふだんご', munch: 'もぐもぐ', stuff: 'ほおぶくろ つめつめ', wash: 'かおあらい', stand: 'たっちで きょろきょろ', wheel: 'まわしぐるま', ring: 'ぐるぐる', statue: 'うごかない' };
const flock = [];
const neighbors = (s, r) => flock.filter(o => o !== s && Math.hypot(o.x - s.x, o.z - s.z) < r);
const angTo = (s, x, z) => wrapA(Math.atan2(x - s.x, z - s.z) - s.yaw);
const distTo = (s, o) => Math.hypot(o.x - s.x, o.z - s.z);
const reachOf = (a, b) => (a.size + b.size) * 1.1;
const AWAKE = ['rest', 'look', 'walk', 'hop', 'sniff', 'wag', 'tilt', 'stare', 'alone'];
/* 2匹の相性（0〜1.6）。組ごとに決まっていて、仲良しはよく寄る */
const BONDS = {};
const bond = (a, b) => BONDS[a.def.id + ':' + b.def.id] ?? BONDS[b.def.id + ':' + a.def.id] ?? .5;
const asleep = s => s.st.name === 'sleep' || ((s.st.name === 'cuddle' || s.st.name === 'dango') && s.m.down);
function turnTo(s, d, max = 2.2) { s.yawV = clamp(d * 2.2, -max, max); }
function pickTarget(s, r = HOME_R * .8) {
  for (let i = 0; i < 12; i++) {
    const a = rand(Math.PI * 2), d = Math.sqrt(Math.random()) * r, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (!nearWheel(x, z) && flock.every(o => o === s || Math.hypot(o.x - x, o.z - z) > 2.3)) return { x, z };
  }
  return { x: rand(-3, 3), z: rand(-3, 3) };
}
/* 相性の重みで相手をえらぶ */
function friendOf(s, list) {
  let sum = 0; const w = list.map(o => { const v = bond(s, o) ** 2 + .02; sum += v; return v; });
  let r = Math.random() * sum;
  for (let i = 0; i < list.length; i++) if ((r -= w[i]) <= 0) return list[i];
  return list[0];
}
/* 行き先へ歩く。着いたら true */
function walkTo(s, o, x, z, speed, near = .6) {
  const d = angTo(s, x, z), dist = Math.hypot(x - s.x, z - s.z);
  if (dist < near) return true;
  turnTo(s, d, speed > 1.5 ? 3.6 : 2); s.walk = Math.abs(d) < .9 ? speed : speed * .25; o.hy = clamp(d * .6, -.5, .5);
  o.wag = Math.max(o.wag, .35); o.wagF = 8;
  return false;
}
const finish = (s, extra = 0) => { s.st.dur = Math.min(s.st.dur, s.st.t + extra); };
const sideOf = (s, t) => Math.cos(s.yaw) * (t.x - s.x) - Math.sin(s.yaw) * (t.z - s.z) > 0 ? 1 : -1;

/* 目を閉じて眠るときの共通の姿 */
function sleepy(s, o, k, t) {
  o.eye = 1 - smooth(.4, 1.6, t); o.breathK = .46; o.sniff = .0001; o.wag = 0;
  o.earL = o.earR = [-.12 * k, .1 * k];
  s.m.tw = (s.m.tw ?? rand(3, 8)) - 1 / 60;
  if (s.m.tw <= 0 && t > 3) { s.m.tw = rand(4, 11); const r = Math.random(); if (r < .4) pick(s.ears).out.v += 3; else if (r < .7) s.tail.ang.v += rand(-1.5, 1.5); else s.kick(.12); }
}

/* 重み w(s)、長さ dur、休み時間 cd */
const ACT = {
  rest:   { w: () => 1.8, dur: [4, 9], cd: 2,
            enter(s) { s.m.k = rand(6); },
            run(s, o) { const t = s.st.t; if (s.m.still) return; const k = smooth(0, 1, t); o.pitch = -.09 * k; o.sy = 1 - .02 * k; o.pawL = o.pawR = .08 * k;
              o.hy = Math.sin(t * .5 + s.m.k) * .12; o.wag = .2 + .25 * smooth(.2, .8, Math.sin(t * .7 + s.m.k)); o.wagF = 5; } },
  stare:  { w: s => .7 * s.per.calm, dur: [4, 9], cd: 14,
            enter(s) { s.m.y = rand(-.6, .6); s.m.p = rand(-.25, .05); },
            run(s, o) { const t = s.st.t; o.hy = s.m.y * smooth(0, .8, t); o.hp = s.m.p; o.eye = 1.08; o.pitch = -.08; o.earL = o.earR = [0, .14 * smooth(.3, .9, t)]; if (t > s.st.dur - 1.6) o.hr = .35; } },
  look:   { w: s => 1.6 * s.per.curious, dur: [4, 8], cd: 6,
            enter(s) { s.m.next = 0; },
            run(s, o, dt) { const m = s.m; m.next -= dt; if (m.next <= 0) { m.next = rand(.6, 1.9); m.hy = rand(-.75, .75); m.hp = rand(-.22, .18); m.hr = rand(-.14, .14); m.ear = Math.random(); }
              o.hy = m.hy || 0; o.hp = m.hp || 0; o.hr = m.hr || 0; o.wag = .25;
              if (m.ear < .25) o.earL = [0, .22]; else if (m.ear < .5) o.earR = [0, .22]; else if (m.ear < .7) { o.earL = o.earR = [-.15, .2]; o.sy = 1.04; } } },
  walk:   { w: s => 1.9 * s.per.energy * (Math.hypot(s.x, s.z) > HOME_R ? 2.5 : 1), dur: [6, 13], cd: 4,
            enter(s) { s.m.p = pickTarget(s); s.m.pause = rand(1.8, 4); s.m.stop = 0; s.m.v = rand(.55, .85) * s.per.energy; },
            run(s, o, dt) { const m = s.m; if (m.stop > 0) { m.stop -= dt; o.hy = m.ly; o.hr = m.lr; if (m.stop <= 0 && Math.random() < .4) m.p = pickTarget(s); return; }   // 立ち止まって、気が変わる
              m.pause -= dt; if (m.pause <= 0) { m.pause = rand(2, 4.5); m.stop = rand(.7, 1.7); m.ly = rand(-.6, .6); m.lr = Math.random() < .25 ? rand(-.3, .3) : 0; }
              if (walkTo(s, o, m.p.x, m.p.z, m.v)) finish(s); } },
  hop:    { w: s => .9 * s.per.energy * s.per.bouncy, dur: [4, 8], cd: 9,
            enter(s, a) { s.m.wait = a?.wait ?? .2; s.m.n = 2 + (Math.random() * 4 | 0); s.m.fwd = Math.random() < .55 ? rand(.35, .8) : 0; s.m.h = rand(.22, .5); if (!a?.chain) spread(s); },
            run(s, o, dt) { const m = s.m; m.wait -= dt; o.wag = .9; o.wagF = 13;
              if (!s.jmp && m.wait <= 0) { if (m.n > 0) { if (m.fwd && Math.hypot(s.x, s.z) > HOME_R) s.yaw = Math.atan2(-s.x, -s.z); s.hop(m.h * (Math.random() * .4 + .8), m.fwd); m.n--; m.wait = .06; } else finish(s, .8); }
              if (s.jmp) { o.mouth = .5; } } },
  run:    { w: s => .75 * s.per.energy * s.per.energy, dur: [9, 12], cd: 16,
            enter(s, a) { s.m.p = pickTarget(s); s.m.n = a?.n ?? (1 + (Math.random() * 2.4 | 0)); s.m.stop = -1; },
            run(s, o) { const m = s.m;
              if (m.stop < 0) { o.run = 1; o.mouth = .75; o.wag = .5; o.wagF = 12; o.tailUp = .3;
                if (walkTo(s, o, m.p.x, m.p.z, 2.4 * Math.sqrt(s.per.energy), .9) || s.st.t > s.st.dur - 3) { if (--m.n > 0 && s.st.t < s.st.dur - 4) m.p = pickTarget(s); else { m.stop = s.st.t; s.onSkid?.(s); s.vx += Math.sin(s.yaw) * 1.6; s.vz += Math.cos(s.yaw) * 1.6; s.kick(.5); } } }
              else { const t = s.st.t - m.stop; o.pitch = t < .45 ? -.3 : -.09; o.sy = t < .45 ? .9 : .98; o.mouth = t > .7 && t < 2.4 ? .45 + Math.sin(t * 11) * .12 : 0; o.pawL = o.pawR = .08; o.hy = t > 1.6 ? .35 * Math.sin((t - 1.6) * 1.4) : 0;   // 何事もなかったように座る
                if (t > 3.6) finish(s); } } },
  sniff:  { w: s => 1.3 * s.per.curious, dur: [5, 9], cd: 9,
            enter(s) { s.m.p = pickTarget(s, HOME_R * .5); s.m.spot = 0; },
            run(s, o, dt) { const t = s.st.t, stop = (t % 3.6) < 2.0; o.pitch = stop ? .27 : .14; o.hp = stop ? .42 + Math.sin(t * 9) * .035 : .26; o.sniff = 1; o.sy = .96; o.earL = o.earR = [.3, .06]; o.wag = .55; o.wagF = 9; o.tailUp = .25;
              if (stop) { o.hy = Math.sin(t * 2.3) * .22; if (Math.floor(t * 1.7) !== s.m.n) { s.m.n = Math.floor(t * 1.7); s.onSniff?.(s); } }
              else if (walkTo(s, o, s.m.p.x, s.m.p.z, .35)) s.m.p = pickTarget(s, HOME_R * .5); } },
  wag:    { w: s => .8 * s.per.social, dur: [3, 6], cd: 10,
            enter(s) { s.m.o = neighbors(s, 5)[0]; },
            run(s, o) { const t = s.st.t; o.wag = 1.2; o.wagF = 15; o.mouth = .5 + Math.sin(t * 10) * .08; o.tailUp = .25; o.sy = 1 + Math.sin(t * 7.5) * .025; o.pitch = -.06;
              if (s.m.o) { const d = angTo(s, s.m.o.x, s.m.o.z); turnTo(s, d, 1.4); o.hy = clamp(d, -.6, .6); } } },
  tilt:   { w: s => 1.0 * s.per.curious, dur: [4.2, 5.4], cd: 11,
            enter(s, a) { s.m.d = pick([-1, 1]); s.m.wait = a?.wait ?? 0; },
            run(s, o) { const t = s.st.t - s.m.wait; if (t < 0) return; const d = s.m.d;
              o.hr = t < 1.7 ? d * .48 : t < 2.3 ? 0 : t < 4 ? -d * .48 : 0; o.eye = 1.1; o.pitch = -.07; o.earL = d > 0 ? [0, .28] : [0, 0]; o.earR = d > 0 ? [0, 0] : [0, .28]; o.wag = .15; } },
  stretch:{ w: s => .55 * (s.last === 'sleep' || s.last === 'cuddle' || s.last === 'dango' ? 6 : 1), dur: [4.6, 5.6], cd: 18,
            run(s, o) { const t = s.st.t, k = smooth(0, 1.3, t) * (1 - smooth(s.st.dur - 1.6, s.st.dur - .2, t));
              o.reach = k; o.pitch = .34 * k; o.hp = -.3 * k; o.sy = 1 - .05 * k; o.eye = t > .8 && t < s.st.dur - 1.6 ? .05 : 1; o.tailUp = .5 * k; o.wag = .35; o.wagF = 4;
              o.mouth = t > 1.3 && t < 2.8 ? .9 * smooth(1.3, 1.8, t) * (1 - smooth(2.4, 2.8, t)) : 0; o.earL = o.earR = [.5 * k, .1];
              if (t > 1.4 && !s.m.y) { s.m.y = 1; s.onYawn?.(s); } } },
  shake:  { w: s => .45 * (s.last === 'sleep' || s.last === 'roll' ? 4 : 1), dur: [2.2, 2.8], cd: 20,
            run(s, o) { const t = s.st.t; o.shake = smooth(.15, .5, t) * (1 - smooth(1.2, 1.8, t)); o.eye = t < 1.7 ? .05 : 1; o.sy = .98;
              if (t > .2 && !s.m.y) { s.m.y = 1; s.onShake?.(s); } } },
  sleep:  { w: s => .8 * s.per.sleepy * (neighbors(s, 3.2).some(asleep) ? 2.2 : 1), dur: [18, 45], cd: 20,
            enter(s, a) { const r = Math.random(); s.m.pose = a?.pose || (r < .45 ? 'curl' : r < .77 ? 'side' : 'belly'); s.m.d = a?.d || pick([-1, 1]); s.m.down = true; },
            run(s, o, dt) { const t = s.st.t, k = smooth(0, 2.2, t), m = s.m; sleepy(s, o, k, t);
              if (m.pose === 'curl') { o.sy = 1 - .13 * k; o.pitch = .12 * k; o.hp = .2 * k; o.hr = .14 * m.d * k; }
              else if (m.pose === 'side') { if (t > 1) s.rollGoal = m.d * 1.34; o.sy = 1 - .06 * k; o.pawL = o.pawR = .15 * k; }
              else { if (t > 1 && !m.tipped) { s.rollDrive = m.d * 3.0; if (m.d * s.roll > 2.0) m.tipped = true; } else { s.rollDrive = 0; if (m.tipped) s.rollGoal = m.d * 2.62; }
                o.pawL = .42 * k + .06 * Math.sin(t * 1.3); o.pawR = .36 * k; o.mouth = .25 * k; if ((t % 9) > 7.6) o.kickFeet = .5; }
              if (t > s.st.dur - 1.8) { s.rollDrive = 0; s.rollGoal = 0; o.eye = smooth(s.st.dur - 1.2, s.st.dur - .4, t) * .6; } },
            exit(s) { s.rollDrive = 0; s.rollGoal = 0; s.sp.sy.v += 1.2; } },
  roll:   { w: s => .7 * s.per.rolly, dur: [8, 15], cd: 22,
            enter(s, a) { s.m.d = a?.d || pick([-1, 1]); s.m.up = rand(3.5, 7); s.m.over = a?.over ?? Math.random() < .35; },
            run(s, o) { const t = s.st.t, d = s.m.d, m = s.m;
              if (t < .8) { s.rollGoal = -d * .28; o.hy = d * .3; }
              else if (t < m.up) {
                o.mouth = .55; o.wag = .8; o.wagF = 11;
                if (m.over) s.rollDrive = d * 2.7;          // そのまま、ころころ転がる
                else if (!m.tipped) { s.rollDrive = d * 3.1; if (d * s.roll > 2.1) m.tipped = true; }
                else { s.rollDrive = 0; s.rollGoal = d * 2.55; o.kickFeet = (t % 2.2) < 1.3 ? 1 : 0; o.pawL = .35 + Math.sin(t * 7) * .25; o.pawR = .35 - Math.sin(t * 7) * .25; o.eye = (t % 3) > 2 ? .05 : 1.1; }
                if (Math.hypot(s.x, s.z) > HOME_R + .5) m.over = false; }
              else { s.rollDrive = 0; const w = Math.atan2(Math.sin(s.roll), Math.cos(s.roll)); s.rollGoal = 0; if (Math.abs(w) < .18 && Math.abs(s.rollV) < .5) finish(s, .6); else if (Math.abs(w) > 1) o.kickFeet = 1; } },
            exit(s) { s.rollDrive = 0; s.rollGoal = 0; } },
  visit:  { w: s => neighbors(s, 10).length ? 1.6 * s.per.social : 0, dur: [8, 14], cd: 9,
            enter(s) { const n = neighbors(s, 10).filter(o => !o.perch); s.m.o = n.length ? friendOf(s, n) : null; },
            run(s, o) { const t = s.m.o; if (!t || t.perch) return finish(s);
              const r = reachOf(s, t);
              if (asleep(t) && distTo(s, t) < r + .5) return begin(s, 'cuddle', { o: t });
              if (distTo(s, t) > r + .25) { walkTo(s, o, t.x, t.z, .8 * s.per.energy, r); o.sniff = distTo(s, t) < r + 1.2 ? 1 : 0; o.wag = .8; o.wagF = 12; return; }
              const d = angTo(s, t.x, t.z); turnTo(s, d); o.wag = 1; o.wagF = 14;
              if (Math.abs(d) < .25) {
                const x = Math.random(), up = AWAKE.includes(t.st.name);
                if (x < .24 && up) { begin(t, 'greeted', { o: s }); begin(s, 'nose', { o: t }); }
                else if (x < .42 && up) { begin(t, 'pawed', { o: s }); begin(s, 'paw', { o: t }); }
                else if (x < .60) begin(s, 'beside', { o: t });
                else if (x < .72) begin(s, 'cuddle', { o: t });
                else if (x < .88 && up) { begin(t, 'flee', { o: s }); begin(s, 'chase', { o: t }); }
                else begin(s, 'follow', { o: t });
              } } },
  nose:   { w: () => 0, dur: [3, 4.5], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z), k = smooth(0, 1, s.st.t); turnTo(s, d); o.pitch = .12 * k; o.hp = .04 + Math.sin(s.st.t * 5.5) * .06; o.sniff = 1; o.hr = Math.sin(s.st.t * 2.4) * .14; o.wag = 1.1; o.wagF = 14; o.earL = o.earR = [-.1, .08]; if (distTo(s, t) > reachOf(s, t) * .94) s.walk = .2; } },
  greeted:{ w: () => 0, dur: [3, 4.5], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z); turnTo(s, d, 1.8); o.hy = clamp(d, -.6, .6); o.sniff = smooth(.5, 1.2, s.st.t); o.hp = .03 - Math.sin(s.st.t * 4.3) * .05; o.eye = s.st.t > 2.2 ? .05 : 1.08; o.pitch = .1; o.wag = .9; o.wagF = 12; } },
  paw:    { w: () => 0, dur: [3.2, 4.2], cd: 0,
            enter(s, a) { s.m.o = a.o; s.m.side = pick([-1, 1]); },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z); turnTo(s, d, 2.5); const tap = s.st.t > .7 && s.st.t < 2.6 ? Math.max(0, Math.sin((s.st.t - .7) * 6.6)) : 0;
              o[s.m.side < 0 ? 'pawL' : 'pawR'] = tap; o.pitch = -.05 + tap * .08; o.wag = 1; o.wagF = 13; o.mouth = .4; if (distTo(s, t) > reachOf(s, t) * .93) s.walk = .2;
              if (tap > .9 && !s.m.hit) { s.m.hit = 1; const u = .25; t.kick(.4); t.vx += Math.sin(s.yaw) * u; t.vz += Math.cos(s.yaw) * u; s.onBump?.(s, .5); } if (tap < .2) s.m.hit = 0; } },
  pawed:  { w: () => 0, dur: [3.4, 4.4], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z); turnTo(s, d, 1.8); o.hy = clamp(d, -.6, .6); const k = s.st.t; o.hr = k > 1.4 ? .3 : 0; o.wag = .8; o.wagF = 11;
              if (k > 2.4) { o.pawR = Math.max(0, Math.sin((k - 2.4) * 6)) * .9; o.mouth = .45; } } },
  beside: { w: () => 0, dur: [8, 16], cd: 0,
            enter(s, a) { s.m.o = a.o; s.m.side = angTo(a.o, s.x, s.z) > 0 ? 1 : -1; },
            run(s, o) { const t = s.m.o, r = reachOf(s, t) * .91, side = s.m.side;
              const x = t.x + Math.cos(t.yaw) * side * r, z = t.z - Math.sin(t.yaw) * side * r;
              if (!s.m.there) { if (walkTo(s, o, x, z, .7, .45) || s.st.t > 6) s.m.there = true; return; }
              turnTo(s, wrapA(t.yaw - s.yaw), 1.8); o.pitch = -.08; o.sy = .98; o.hy = -side * .34 * smooth(.3, .6, Math.sin(s.st.t * .7)); o.hr = side * .12; o.wag = .5; o.wagF = 6; } },
  cuddle: { w: () => 0, dur: [14, 34], cd: 0,
            enter(s, a) { s.m.o = a.o; s.m.lean = a.lean || .4; },
            run(s, o, dt) { const t = s.m.o, r = reachOf(s, t) * .86, dist = distTo(s, t), m = s.m;
              if (!m.down) { if (dist > r + .12 && s.st.t < 8) { walkTo(s, o, t.x, t.z, .5, r); return; } m.down = true; m.at = s.st.t; m.d = sideOf(s, t); return; }
              const tt = s.st.t - m.at, k = smooth(0, 2.2, tt);
              if (tt > .8) s.rollGoal = -m.d * m.lean;
              o.sy = 1 - .08 * k; o.hp = .1 * k; o.pitch = .05 * k; sleepy(s, o, k, tt - 1);
              if (dist > 3.6) finish(s); },
            exit(s) { s.rollGoal = 0; } },
  follow: { w: () => 0, dur: [9, 16], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, r = reachOf(s, t) * 1.03; if (t.perch || asleep(t)) return finish(s);
              if (distTo(s, t) > r) { walkTo(s, o, t.x, t.z, (distTo(s, t) > r + 2 ? 1.6 : .9) * s.per.energy, r); if (distTo(s, t) > r + 2) o.run = .7; }
              else { turnTo(s, angTo(s, t.x, t.z), 1.4); o.hp = -.06; o.sniff = 1; o.wag = .7; o.wagF = 10; } } },
  chase:  { w: () => 0, dur: [8, 12], cd: 6,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, r = reachOf(s, t); o.wag = .8; o.wagF = 13; o.mouth = .6;
              if (s.st.t < .5) return;
              if (distTo(s, t) > r) { o.run = 1; walkTo(s, o, t.x, t.z, 2.2 * Math.sqrt(s.per.energy), r); }
              else { turnTo(s, angTo(s, t.x, t.z), 2); o.sy = .96; }
              if (t.st.name !== 'flee' && s.st.t > 2) finish(s); } },
  flee:   { w: () => 0, dur: [7, 10], cd: 6,
            enter(s, a) { s.m.o = a.o; s.m.p = awayFrom(s, a.o); },
            run(s, o) { o.run = 1; o.mouth = .6; o.wag = .7; o.wagF = 13; o.tailUp = .3;
              if (walkTo(s, o, s.m.p.x, s.m.p.z, 2.3 * Math.sqrt(s.per.energy), 1)) s.m.p = awayFrom(s, s.m.o);
              if (s.st.t > s.st.dur - .1) { s.onSkid?.(s); begin(s, 'rest'); } } },
  copy:   { w: s => neighbors(s, 6).some(o => COPYABLE.includes(o.st.name)) ? 3 * s.per.mimic : 0, dur: [3, 5], cd: 8,
            enter(s) { s.m.o = neighbors(s, 6).find(o => COPYABLE.includes(o.st.name)); },
            run(s, o) { const t = s.m.o; if (!t) return finish(s); const d = angTo(s, t.x, t.z); turnTo(s, d, 2); o.hy = clamp(d, -.6, .6); o.wag = .4;
              if (s.st.t > 1.3) { if (COPYABLE.includes(t.st.name)) begin(s, t.st.name, { chain: true }); else finish(s); } } },
  alone:  { w: s => neighbors(s, 3.4).length ? 3.5 * s.per.loner : 0, dur: [8, 16], cd: 10,
            enter(s) { let best = null, bd = -1; for (let i = 0; i < 10; i++) { const p = pickTarget(s); const d = Math.min(...flock.filter(o => o !== s).map(o => Math.hypot(o.x - p.x, o.z - p.z))); if (d > bd) { bd = d; best = p; } } s.m.p = best; },
            run(s, o) { if (!s.m.there) { if (walkTo(s, o, s.m.p.x, s.m.p.z, .6)) s.m.there = true; return; } o.pitch = -.08; o.hy = Math.sin(s.st.t * .4) * .2; o.wag = .12; o.wagF = 3; o.eye = (s.st.t % 7) > 5 ? .05 : 1; } },
  sway:   { w: () => 0, dur: [2.6, 3.2], cd: 0,
            enter(s, a) { s.m.d = a.d; s.m.wait = a.wait || .3; },
            run(s, o) { const t = s.st.t - s.m.wait; if (t < 0) return; if (!s.m.done) { s.m.done = true; s.rollV += s.m.d * 2.4; s.kick(.6); s.onBump?.(s, .6); } o.eye = t < .7 ? 1.12 : 1; o.pawL = o.pawR = t < 1 ? .4 : 0; } },
};
/* ハムスターのしぐさ：種をもぐもぐ、ほおぶくろに詰める、顔を洗う、立ち上がる、回し車 */
Object.assign(ACT, {
  munch:  { w: s => 1.5 * s.per.glutton, dur: [6.5, 9.5], cd: 9,
            run(s, o) { const t = s.st.t, end = s.st.dur - 1.3, k = smooth(0, .7, t);
              o.pitch = -.07 * k; o.wag = .15;
              if (t < end) { o.pawL = o.pawR = k; o.seed = t > .45 ? 1 - .65 * smooth(1.2, end, t) : 0;
                const bite = t > 1.1 && (t % 2.4) < 1.8; o.chew = bite ? 1 : 0; o.eye = bite && (t % 4.8) > 2.4 ? .05 : 1;
                o.cheek = s.pouch + .22 * smooth(1.2, end, t) + (bite ? Math.sin(t * 19) * .05 : 0); o.hp = bite ? .03 * Math.sin(t * 9.5) : 0;
                const n = Math.floor(t * 3); if (bite && n !== s.m.n) { s.m.n = n; s.onNib?.(s); } }
              else { o.chew = .6; o.eye = .05; o.cheek = s.pouch; o.mouth = 0; } },
            exit(s) { s.pouch = Math.max(0, s.pouch - .3); } },
  stuff:  { w: s => SEEDS.some(q => q.on && !q.owner) ? 1.7 * s.per.glutton : 0, dur: [30, 30], cd: 20,
            enter(s) { s.m.n = 3 + (Math.random() * 2 | 0); s.m.phase = 0; s.m.t = 0; },
            run(s, o, dt) { const m = s.m; m.t += dt; o.cheek = s.pouch;
              if (m.phase === 0) {
                if (!m.q) { m.q = nearSeed(s); if (!m.q) { m.phase = 2; m.t = 0; return; } m.q.owner = s; m.t = 0; }
                const near = .95 * s.size; if (walkTo(s, o, m.q.x, m.q.z, .9 * Math.max(.8, s.per.energy), near)) { m.phase = 1; m.t = 0; }
                else if (m.t > 9) { m.q.owner = null; m.q = null; m.phase = 2; m.t = 0; }
              } else if (m.phase === 1) {                     // かがんで拾い、ほおへ
                const t = m.t;
                if (t < .55) { const k = smooth(0, .5, t); o.pitch = .34 * k; o.hp = .3 * k; o.pawL = o.pawR = -.2 * k; o.sy = 1 - .08 * k; o.sniff = 1; }
                else { if (m.q) { takeSeed(m.q); m.q = null; m.got = true; } o.pawL = o.pawR = 1; o.seed = t < 1.25 ? 1 - .6 * smooth(.85, 1.25, t) : 0; o.pitch = -.05; o.chew = t > .85 ? 1 : 0;
                  if (t > 1.25 && m.got) { m.got = false; s.pouch = Math.min(1, s.pouch + .27); s.sp.cheek.v += 1.4; s.onPon?.(s); }
                  if (t > 1.55) { m.n--; m.t = 0; m.phase = m.n > 0 ? 0 : 2; } }
              } else {                                        // まんぞく
                const t = m.t; o.pitch = -.1; o.eye = t > .6 && t < 2.6 ? .05 : 1; o.hr = Math.sin(t * 3) * .14; o.pawL = o.pawR = .3; o.mouth = 0; o.wag = .7; o.wagF = 9;
                if (t > 3) finish(s); } },
            exit(s) { if (s.m.q) s.m.q.owner = null; } },
  wash:   { w: s => 1.0 * (s.last === 'sleep' || s.last === 'munch' ? 3 : 1), dur: [5, 7], cd: 14,
            run(s, o) { const t = s.st.t, on = t < s.st.dur - .9, k = smooth(0, .6, t);
              o.pitch = .05 * k; o.wag = .1; if (!on) return;
              const rest = (t % 2.6) > 2.1; o.pawL = o.pawR = k; o.handY = rest ? .02 : .12; o.rub = rest ? 0 : k; o.eye = rest ? 1 : .05; o.hp = rest ? 0 : .16 + Math.sin(t * 15) * .03;
              const n = Math.floor(t * 2.4); if (!rest && n !== s.m.n) { s.m.n = n; s.onShake?.(s); } } },
  stand:  { w: s => .9 * s.per.curious, dur: [4.5, 7], cd: 12,
            enter(s) { s.m.next = .6; s.m.hy = 0; },
            run(s, o, dt) { const t = s.st.t, k = smooth(0, .5, t) * (1 - smooth(s.st.dur - .7, s.st.dur, t)), m = s.m;
              if ((m.next -= dt) < 0) { m.next = rand(.7, 1.6); m.hy = rand(-.7, .7); }
              o.sy = 1 + .13 * k; o.pitch = -.1 * k; o.pawL = o.pawR = .34 * k; o.hy = m.hy * k; o.hp = -.16 * k; o.sniff = 1; o.eye = 1.08; o.earL = o.earR = [-.12 * k, .14 * k]; } },
  wheel:  { w: s => !WHEEL.rider && s.clock > 6 ? 1.0 * s.per.energy * s.per.energy : 0, dur: [40, 40], cd: 40,
            enter(s, a) { WHEEL.rider = s; s.m.phase = 0; s.m.t = 0; s.m.len = a?.len ?? rand(9, 15); },
            run(s, o, dt) { const m = s.m; m.t += dt;
              const side = { x: WHEEL.x, z: WHEEL.z + 2.25 };
              if (m.phase === 0) { if (walkTo(s, o, side.x, side.z, 1.3 * Math.max(.8, s.per.energy), .5) || m.t > 9) { s.perch = WHEEL; s.yaw = Math.atan2(WHEEL.x - s.x, WHEEL.z - s.z); s.hop(.55, 0, .6, { x: WHEEL.x, z: WHEEL.z, y: WHEEL.floor }); m.phase = 1; } }
              else if (m.phase === 1) { if (!s.jmp) { m.phase = 2; m.t = 0; } }
              else if (m.phase === 2) {                       // くるくる はしる
                s.x = WHEEL.x; s.z = WHEEL.z; s.perchY = WHEEL.floor;
                turnTo(s, wrapA(Math.PI / 2 - s.yaw), 4);
                const k = smooth(.3, 2.2, m.t) * (1 - smooth(m.len - .6, m.len, m.t));
                s.tread = true; s.walk = 2.1 * k; o.run = k; o.mouth = .5 * k; o.pitch = .06 * k; o.wag = .8; o.wagF = 12;
                WHEEL.drive = 3.4 * k * Math.sqrt(s.per.energy);
                if (m.t > m.len) { m.phase = 3; m.t = 0; } }
              else if (m.phase === 3) {                       // 急に止まれない：車と一緒にゆれる
                const sw = Math.sin(m.t * 4.2) * Math.exp(-m.t * .9); s.x = WHEEL.x + sw * .42; s.z = WHEEL.z; s.perchY = WHEEL.floor + sw * sw * .16; WHEEL.swing = sw * .25;
                o.eye = m.t < 1.4 ? 1.12 : .05; o.sy = .97; o.hr = sw * .3; o.mouth = m.t < 1.2 ? .4 : 0;
                if (m.t > 3) { m.phase = 4; s.yaw = 0; s.hop(.55, 0, .6, side.x === undefined ? null : { x: side.x, z: side.z, y: 0 }); } }
              else if (!s.jmp) { s.perch = null; s.perchY = 0; WHEEL.rider = null; finish(s, .3); } },
            exit(s) { s.perch = null; s.perchY = 0; s.tread = false; if (WHEEL.rider === s) WHEEL.rider = null; } },
});
const COPYABLE = ['hop', 'tilt', 'stretch', 'shake', 'wag'];
function awayFrom(s, o) {
  let best = null, bv = -1e9;
  for (let i = 0; i < 14; i++) { const p = pickTarget(s, HOME_R * .95), v = Math.hypot(p.x - o.x, p.z - o.z) - Math.hypot(p.x - s.x, p.z - s.z) * .35; if (v > bv) { bv = v; best = p; } }
  return best;
}
/* 一匹が跳ねると、まわりの子もつられる（少しずつ遅れて） */
function spread(s) {
  for (const o of neighbors(s, 5.5)) if (AWAKE.includes(o.st.name) && !o.jmp && Math.random() < .3 * o.per.social) begin(o, 'hop', { chain: true, wait: rand(.5, 1.6) });
}
function begin(s, name, arg) {
  const prev = s.st?.name;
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
    if (name === s.last) w *= .3; else if (name === s.before) w *= .6;
    const same = flock.filter(o => o !== s && o.st.name === name).length;   // みんな同じことをしない
    w /= 1 + same * same * .7;
    list.push([name, w]); sum += w;
  }
  let r = Math.random() * sum;
  for (const [name, w] of list) if ((r -= w) <= 0) return name;
  return 'rest';
}
function think(s, dt) {
  s.tread = false; s.pouch = Math.max(0, s.pouch - dt * .006);
  const o = { hy: 0, hp: 0, hr: 0, pitch: 0, sy: 1, mouth: 0, eye: 1, sniff: 0, breathK: 1, pawL: 0, pawR: 0, reach: 0, kickFeet: 0, earL: null, earR: null, run: 0, wag: .15, wagF: 5, tailUp: 0, shake: 0 };
  s.clock += dt; s.st.t += dt; s.walk = 0; s.yawV = 0;
  ACT[s.st.name].run?.(s, o, dt);
  if (s.st.t >= s.st.dur && !s.jmp && !s.perch) begin(s, choose(s));
  return o;
}

/* 体どうし：球で重なりを測って、やわらかく押し返し、接する面でむにゅっとへこませる */
const _cn = new THREE.Vector3();
function collide(dt) {
  for (const s of flock) s.dents = [];
  for (let i = 0; i < flock.length; i++) for (let j = i + 1; j < flock.length; j++) {
    const a = flock[i], b = flock[j];
    if (a.perch || b.perch || Math.hypot(a.x - b.x, a.z - b.z) > (a.size + b.size) * 1.6) continue;
    if (Math.abs(a.lift - b.lift) > .9) continue;
    const p = a.sphere, q = b.sphere;
    _cn.subVectors(q.c, p.c);
    const d = _cn.length() || .001, over = p.r + q.r - d;
    if (over < -.05) continue;
    _cn.divideScalar(d);
    const mid = _cn.dot(p.c) + (d + p.r - q.r) / 2;
    a.dents.push({ over, n: [_cn.x, _cn.y, _cn.z, mid], s: [q.c.x, q.c.y, q.c.z, q.r * 1.06] });
    b.dents.push({ over, n: [-_cn.x, -_cn.y, -_cn.z, -mid], s: [p.c.x, p.c.y, p.c.z, p.r * 1.06] });
    const deep = over - (asleep(a) || asleep(b) ? .24 : .15) * Math.min(a.size, b.size);
    if (deep <= 0) continue;
    const l = Math.hypot(_cn.x, _cn.z) || 1, wx = _cn.x / l, wz = _cn.z / l;
    const ma = a.size ** 3, mb = b.size ** 3, ka = mb / (ma + mb), kb = ma / (ma + mb), push = deep * (1 - Math.exp(-dt * 12));
    a.x -= wx * push * ka; a.z -= wz * push * ka; b.x += wx * push * kb; b.z += wz * push * kb;
    const rv = (a.pvx + a.vx - b.pvx - b.vx) * wx + (a.pvz + a.vz - b.pvz - b.vz) * wz;
    if (rv > .4 && a.clock - (a.hitAt || -9) > .8) {
      a.hitAt = a.clock; const imp = Math.min(.8, rv * .4);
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
    if (!s.perch && !(s.st.name === 'wheel')) {       // 回し車はすりぬけない
      const dx = s.x - WHEEL.x, dz = s.z - WHEEL.z, ox = 2.3 + .5 * s.size - Math.abs(dx), oz = 1.25 + .9 * s.size - Math.abs(dz);
      if (ox > 0 && oz > 0) { const k = 1 - Math.exp(-dt * 8); if (ox < oz) s.x += Math.sign(dx || 1) * ox * k; else s.z += Math.sign(dz || 1) * oz * k; }
    }
    const r = Math.hypot(s.x, s.z);   // 遠くへ行きすぎない
    if (r > HOME_R + .8) { const k = (r - HOME_R - .8) / r * (1 - Math.exp(-dt * 1.6)); s.x -= s.x * k; s.z -= s.z * k; }
  }
}
