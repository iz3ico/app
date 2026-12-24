/* ================= 行動：一匹ずつ、重みつきの気まぐれ ================= */
const HOME_R = 7.2;
const LABEL = { rest: 'ぼんやり', look: 'きょろきょろ', walk: 'てくてく', hop: 'ぴょこぴょこ', jump: 'ぴょーん', sleep: 'すやすや', groom: 'かおを あらう', nibble: 'もぐもぐ', flop: 'ころん',
  visit: 'あそびに いく', nose: 'はなで ごあいさつ', greeted: 'ごあいさつ', beside: 'となりに すわる', cuddle: 'ぴとっ', follow: 'ついていく', sway: 'つられて ゆらゆら',
  climb: 'よじのぼり', under: 'のられている', dash: 'とつぜん ダッシュ', gaze: 'みんなで おなじほう', meet: 'はなと はなを ぴとっ', gather: 'あつまる', ring: 'ぐるぐる' };
const flock = [];
const neighbors = (s, r) => flock.filter(o => o !== s && Math.hypot(o.x - s.x, o.z - s.z) < r);
const angTo = (s, x, z) => wrapA(Math.atan2(x - s.x, z - s.z) - s.yaw);
const distTo = (s, o) => Math.hypot(o.x - s.x, o.z - s.z);
const reachOf = (a, b) => (a.size + b.size) * 1.1;
const AWAKE = ['rest', 'look', 'walk', 'hop', 'nibble'];
function turnTo(s, d, max = 2.2) { s.yawV = clamp(d * 2.2, -max, max); }
function pickTarget(s, r = HOME_R * .8) {
  for (let i = 0; i < 12; i++) {
    const a = rand(Math.PI * 2), d = Math.sqrt(Math.random()) * r, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (flock.every(o => o === s || Math.hypot(o.x - x, o.z - z) > 2.2)) return { x, z };
  }
  return { x: rand(-3, 3), z: rand(-3, 3) };
}
/* 行き先へ歩く。着いたら true */
function walkTo(s, o, x, z, speed, near = .6) {
  const d = angTo(s, x, z), dist = Math.hypot(x - s.x, z - s.z);
  if (dist < near) return true;
  turnTo(s, d, 2); s.walk = Math.abs(d) < .9 ? speed : speed * .25; o.hy = clamp(d * .6, -.5, .5);
  return false;
}
function hopTo(s, o, x, z, h, len, gapT) {
  const d = angTo(s, x, z), dist = Math.hypot(x - s.x, z - s.z);
  if (dist < .7 && !s.jmp) return true;
  if (!s.jmp) { turnTo(s, d, 4); s.m.gap = (s.m.gap || 0) - 1 / 60; if (Math.abs(d) < .35 && s.m.gap <= 0) { s.hop(h, Math.min(len, dist)); s.m.gap = gapT; } }
  o.hy = clamp(d * .5, -.4, .4);
  return false;
}
const finish = (s, extra = 0) => { s.st.dur = Math.min(s.st.dur, s.st.t + extra); };

/* 重み w(s)、長さ dur、休み時間 cd */
const ACT = {
  rest:   { w: () => 2.4, dur: [3, 9], cd: 2,
            run(s, o) { const t = s.st.t; if (s.m.still) return; o.sy = 1 - .025 * smooth(0, 1, t); o.hy = Math.sin(t * .5 + s.m.k) * .06; },
            enter(s) { s.m.k = rand(6); } },
  look:   { w: s => 2.0 * s.per.curious, dur: [4, 8], cd: 6,
            enter(s) { s.m.next = 0; },
            run(s, o, dt) { const m = s.m; m.next -= dt; if (m.next <= 0) { m.next = rand(.7, 2); m.hy = rand(-.75, .75); m.hp = rand(-.2, .18); m.hr = rand(-.18, .18); m.ear = Math.random(); }
              o.hy = m.hy || 0; o.hp = m.hp || 0; o.hr = m.hr || 0;
              if (m.ear < .3) o.earL = [.1, -.05]; else if (m.ear < .6) o.earR = [.1, -.05]; else if (m.ear < .75) { o.earL = [.14, -.1]; o.earR = [.14, -.1]; o.sy = 1.05; } else if (m.ear < .85) { o.earL = [0, .9]; } } },
  walk:   { w: s => 1.8 * s.per.energy * (Math.hypot(s.x, s.z) > HOME_R ? 2.5 : 1), dur: [5, 12], cd: 4,
            enter(s) { s.m.p = pickTarget(s); s.m.pause = rand(1.5, 4); s.m.stop = 0; s.m.v = rand(.55, .9) * s.per.energy; },
            run(s, o, dt) { const m = s.m; if (m.stop > 0) { m.stop -= dt; o.hy = m.ly; return; } m.pause -= dt;
              if (m.pause <= 0) { m.pause = rand(2, 4.5); m.stop = rand(.7, 1.6); m.ly = rand(-.6, .6); }
              if (walkTo(s, o, m.p.x, m.p.z, m.v)) finish(s); } },
  hop:    { w: s => 1.7 * s.per.energy * (Math.hypot(s.x, s.z) > HOME_R ? 2 : 1), dur: [4, 9], cd: 5,
            enter(s) { s.m.p = pickTarget(s); },
            run(s, o) { if (hopTo(s, o, s.m.p.x, s.m.p.z, .26, .75, .14)) finish(s, .3); } },
  jump:   { w: s => .8 * s.per.energy, dur: [3.5, 5], cd: 12,
            enter(s, a) { s.m.n = a?.n || 1 + (Math.random() * 3.4 | 0); s.m.fwd = a ? 0 : Math.random() < .4 ? rand(.3, .8) : 0; s.m.h = a?.h || rand(.45, .8); s.m.wait = a?.wait ?? .25; },
            run(s, o, dt) { const m = s.m; m.wait -= dt; if (!s.jmp && m.wait <= 0) { if (m.n > 0) { s.hop(m.h, m.fwd); m.n--; m.wait = .1; } else finish(s, .7); } if (s.jmp) { o.earL = [.1, -.06]; o.earR = [.1, -.06]; } } },
  sleep:  { w: s => .85 * s.per.sleepy * (neighbors(s, 3).some(o => o.st.name === 'sleep') ? 2.2 : 1), dur: [16, 40], cd: 20,
            enter(s) { s.m.ear = rand(.35, 1); s.m.tw = rand(3, 8); s.m.side = pick([-1, 1]); },
            run(s, o, dt) { const t = s.st.t, k = smooth(0, 2.2, t), m = s.m; o.eye = 1 - smooth(.5, 1.5, t); o.sy = 1 - .11 * k; o.pitch = .07 * k; o.hp = .14 * k; o.hr = .1 * m.side * k; o.breathK = .46;
              const e = [-1.05 * k, m.ear * k]; o.earL = e; o.earR = [e[0] * .85, e[1] * .8];
              m.tw -= dt; if (m.tw <= 0) { m.tw = rand(4, 10); if (Math.random() < .5) pick(s.ears).fwd.v += 4; else s.kick(.14); } },
            exit(s) { s.sp.sy.v += 1.2; } },
  groom:  { w: s => 1.1 * (s.last === 'sleep' ? 2.4 : 1), dur: [4.5, 7.5], cd: 14,
            enter(s) { s.m.side = pick([-1, 1]); },
            run(s, o) { const t = s.st.t, k = t < s.st.dur - .8 ? 1 : 0; o.groom = k; if (t > .5 && k) { o.eye = .05; o.hp = .1 + Math.sin(t * 9) * .05; o.hr = s.m.side * .24 * smooth(2, 3, t) + Math.sin(t * 4.5) * .05; o.pitch = .05;
              o[s.m.side > 0 ? 'earR' : 'earL'] = [.5 * smooth(2, 2.6, t), .15]; if (Math.floor(t * 2.9) !== s.m.n) { s.m.n = Math.floor(t * 2.9); s.onGroom?.(s); } } } },
  nibble: { w: () => 1.4, dur: [4, 8], cd: 9,
            run(s, o) { const t = s.st.t, sniff = (t % 3.4) < 1.5; o.pitch = sniff ? .24 : .08; o.hp = sniff ? .4 : .14 + Math.sin(t * 6) * .07; o.sniff = 1; o.munch = sniff ? 0 : 1; o.sy = .96; o.earL = o.earR = [sniff ? .28 : 0, .05];
              if (!sniff && Math.floor(t * 3.3) !== s.m.n) { s.m.n = Math.floor(t * 3.3); s.onMunch?.(s); } } },
  flop:   { w: s => .65 * s.per.rolly, dur: [9, 14], cd: 24,
            enter(s, a) { s.m.dir = a?.dir || pick([-1, 1]); s.m.up = rand(3.5, 7); },
            run(s, o) { const t = s.st.t, d = s.m.dir;
              if (t < .8) { s.rollGoal = -d * .28; o.hy = d * .3; }
              else if (t < s.m.up) { if (!s.m.tipped) { s.rollDrive = d * 3.1; if (d * s.roll > 1.2) s.m.tipped = true; } else { s.rollDrive = 0; s.rollGoal = d * 1.38; }
                o.eye = t > 2 ? .05 : 1.1; o.kickFeet = (t % 2.6) < .8 ? 1 : 0; o.earL = o.earR = [-.2, .3]; }
              else { s.rollDrive = 0;                                     // 起き上がりは、もぞもぞしてから
                if (t < s.m.up + 1.8) { s.rollGoal = d * (1.38 - .45 * Math.max(0, Math.sin((t - s.m.up) * 7))); o.kickFeet = 1; o.armL = o.armR = .5 + Math.sin(t * 12) * .4; }
                else { s.rollGoal = 0; if (Math.abs(wrapA(s.roll)) < .18 && Math.abs(s.rollV) < .5) finish(s, .6); } } },
            exit(s) { s.rollDrive = 0; s.rollGoal = 0; } },
  visit:  { w: s => neighbors(s, 9).length ? 1.5 * s.per.social : 0, dur: [8, 14], cd: 10,
            enter(s) { const n = neighbors(s, 9).filter(o => !o.perch); s.m.o = pick(n); },
            run(s, o) { const t = s.m.o; if (!t || t.perch) return finish(s);
              const r = reachOf(s, t);
              if (t.st.name === 'sleep' && distTo(s, t) < r + .5) return begin(s, 'cuddle', { o: t });
              if (distTo(s, t) > r + .25) { walkTo(s, o, t.x, t.z, .8 * s.per.energy, r); o.sniff = distTo(s, t) < r + 1.2 ? 1 : 0; return; }
              const d = angTo(s, t.x, t.z); turnTo(s, d);
              if (Math.abs(d) < .25) {
                const roll = Math.random();
                if (roll < .34 && AWAKE.includes(t.st.name)) { begin(t, 'greeted', { o: s }); begin(s, 'nose', { o: t }); }
                else if (roll < .6) begin(s, 'beside', { o: t });
                else if (roll < .8) begin(s, 'cuddle', { o: t });
                else begin(s, 'follow', { o: t });
              } } },
  nose:   { w: () => 0, dur: [3, 4.5], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z), k = smooth(0, 1, s.st.t); turnTo(s, d); o.pitch = .1 * k; o.hp = .03 + Math.sin(s.st.t * 5.5) * .06; o.sniff = 1; o.hr = Math.sin(s.st.t * 2.4) * .14; o.eye = s.st.t > 1.5 ? .05 : 1; o.earL = o.earR = [.25, -.03]; if (distTo(s, t) > reachOf(s, t)) s.walk = .15; } },
  greeted:{ w: () => 0, dur: [3, 4.5], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z); turnTo(s, d, 1.6); o.hy = clamp(d, -.6, .6); o.sniff = smooth(.5, 1.2, s.st.t); o.hp = .03 - Math.sin(s.st.t * 4.3) * .05; o.eye = s.st.t > 2 ? .05 : 1.1; o.pitch = .08; } },
  beside: { w: () => 0, dur: [6, 14], cd: 0,
            enter(s, a) { s.m.o = a.o; s.m.side = angTo(a.o, s.x, s.z) > 0 ? 1 : -1; },
            run(s, o) { const t = s.m.o, r = reachOf(s, t) * .93, side = s.m.side;
              const x = t.x + Math.cos(t.yaw) * side * r, z = t.z - Math.sin(t.yaw) * side * r;
              if (!s.m.there && s.st.t < 6) { if (walkTo(s, o, x, z, .7, .4)) s.m.there = true; return; }
              turnTo(s, wrapA(t.yaw - s.yaw), 1.8); o.sy = .97; o.hy = -side * .3 * smooth(.3, .6, Math.sin(s.st.t * .7)); o.hr = side * .1; o.earL = o.earR = [-.1, .08]; } },
  cuddle: { w: () => 0, dur: [8, 20], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o, dt) { const t = s.m.o, d = angTo(s, t.x, t.z), r = reachOf(s, t) * .86, dist = distTo(s, t);
              if (dist > r + .1 && s.st.t < 7) { walkTo(s, o, t.x, t.z, .45, r); return; }
              const k = smooth(0, 2, s.st.t);
              o.sy = 1 - .07 * k; o.hr = (d > 0 ? -1 : 1) * .24 * k; o.eye = s.st.t > 2.2 ? .05 : 1; o.breathK = .55; o.earL = o.earR = [-.55 * k, .25 * k];
              if (dist > 3.6) finish(s); } },
  follow: { w: () => 0, dur: [9, 16], cd: 0,
            enter(s, a) { s.m.o = a.o; },
            run(s, o) { const t = s.m.o, r = reachOf(s, t) * 1.02; if (t.perch) return finish(s);
              if (distTo(s, t) > r) { if (t.jmp || t.st.name === 'hop') hopTo(s, o, t.x - Math.sin(t.yaw) * r, t.z - Math.cos(t.yaw) * r, .24, .7, .1); else walkTo(s, o, t.x, t.z, .95 * s.per.energy, r); }
              else { turnTo(s, angTo(s, t.x, t.z), 1.4); o.hp = -.06; o.sniff = 1; } } },
  sway:   { w: () => 0, dur: [2.6, 3.2], cd: 0,
            enter(s, a) { s.m.d = a.d; s.m.wait = a.wait || .3; },
            run(s, o) { const t = s.st.t - s.m.wait; if (t < 0) return; if (!s.m.done) { s.m.done = true; s.rollV += s.m.d * 2.4; s.kick(.6); s.onBump?.(s, .6); } o.eye = t < .7 ? 1.12 : 1; o.armL = o.armR = t < 1 ? .4 : 0; o.earL = o.earR = [-.1, t < 1 ? .5 : 0]; } },
};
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
  const o = { hy: 0, hp: 0, hr: 0, pitch: 0, sy: 1, groom: 0, mouth: 0, eye: 1, sniff: 0, munch: 0, breathK: 1, armL: 0, armR: 0, reach: 0, kickFeet: 0, earL: null, earR: null };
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
    const deep = over - .14 * Math.min(a.size, b.size);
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
    const r = Math.hypot(s.x, s.z);   // 遠くへ行きすぎない
    if (r > HOME_R + .8) { const k = (r - HOME_R - .8) / r * (1 - Math.exp(-dt * 1.6)); s.x -= s.x * k; s.z -= s.z * k; }
  }
}
