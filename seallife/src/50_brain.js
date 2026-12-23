/* ================= 行動：一頭ずつ、重みつきの気まぐれ ================= */
const HOME_R = 6.2;
const LABEL = { rest: 'ごろんと している', look: 'きょろきょろ', crawl: 'ずりずり', turn: 'むきを かえている', sit: 'むくっと おきた', watch: 'じっと みている', yawn: 'あくび', sleep: 'すやすや', roll: 'ころがっている', rock: 'ころがれなかった', belly: 'おなかを だしている', slap: 'ぺちぺち', sneeze: 'くしゅん', visit: 'あいさつに いく', nose: 'はなで つん', greeted: 'つん された', nudge: 'ぐいぐい', stretch: 'のびー' };
const flock = [];

const neighbors = (s, r) => flock.filter(o => o !== s && Math.hypot(o.x - s.x, o.z - s.z) < r);
const angTo = (s, x, z) => wrapA(Math.atan2(x - s.x, z - s.z) - s.yaw);
/* 横へ転がるときの行き先があいているか */
function sideRoom(s, dir, dist) {
  const tx = s.x - Math.cos(s.yaw) * dir * dist, tz = s.z + Math.sin(s.yaw) * dir * dist;
  let score = -Math.max(0, Math.hypot(tx, tz) - HOME_R) * 1.5;
  for (const o of flock) if (o !== s) score -= Math.max(0, 2.1 - Math.hypot(o.x - tx, o.z - tz));
  return score;
}

/* 重み w(s)、長さ dur、休み時間 cd */
const ACT = {
  rest:   { w: () => 3.0, dur: [4, 11], cd: 3 },
  look:   { w: s => 2.0 * s.per.curious, dur: [4, 8], cd: 6,
            enter: s => { s.m.next = 0; },
            run(s, o, dt) { const m = s.m; m.next -= dt; if (m.next <= 0) { m.next = rand(.6, 1.9); m.ly = rand(-1.05, 1.05); m.lp = rand(-.42, .12); m.lr = rand(-.2, .2); } o.hy = m.ly || 0; o.hp = m.lp || 0; o.hr = m.lr || 0; o.pitch = .07; } },
  crawl:  { w: s => 2.4 * s.per.energy * (Math.hypot(s.x, s.z) > HOME_R ? 2.5 : 1), dur: [4, 10], cd: 5,
            enter(s) {
              let a = rand(Math.PI * 2), r = rand(1, HOME_R * .85);
              s.m.tx = Math.sin(a) * r; s.m.tz = Math.cos(a) * r; s.m.v = rand(.45, .8) * s.per.energy;
            },
            run(s, o) {
              const d = angTo(s, s.m.tx, s.m.tz);
              s.yawV = clamp(d * 1.4, -.8, .8) * (s.gaitAmp * .8 + .2);
              s.crawl = Math.abs(d) < 1.5 ? s.m.v : s.m.v * .35;
              o.hy = clamp(d * .5, -.6, .6); o.hp = -.08;
              if (Math.hypot(s.m.tx - s.x, s.m.tz - s.z) < 1.0) s.st.dur = Math.min(s.st.dur, s.st.t + .3);
            } },
  turn:   { w: () => 1.0, dur: [2.5, 4], cd: 8,
            enter(s) { s.m.to = s.yaw + rand(.9, 2.4) * (Math.random() < .5 ? -1 : 1); },
            run(s, o) { const d = wrapA(s.m.to - s.yaw); s.yawV = clamp(d * 1.5, -1.1, 1.1); o.hy = clamp(d, -.7, .7); o.flipL = Math.sin(s.st.t * 8) * .28; o.flipR = -o.flipL; o.arch = Math.abs(Math.sin(s.st.t * 8)) * .05; if (Math.abs(d) < .08) s.st.dur = Math.min(s.st.dur, s.st.t + .2); } },
  sit:    { w: s => 1.3 * (s.last === 'sleep' || s.last === 'yawn' ? 2.5 : 1), dur: [4, 9], cd: 10,
            enter(s) { s.m.ly = 0; s.m.next = 1.4; },
            run(s, o, dt) { const m = s.m; m.next -= dt; if (m.next <= 0) { m.next = rand(1, 2.5); m.ly = rand(-.8, .8); } const k = s.st.t < s.st.dur - 1.1 ? 1 : 0; o.pitch = .28 * k; o.hp = .12 * k; o.hy = m.ly * k; o.flipL = o.flipR = -.34 * k; o.sweep = -.3 * k; o.tailUp = .05; } },
  watch:  { w: s => neighbors(s, 5).length ? 1.5 * s.per.curious * (neighbors(s, 5).some(o => o.st.name === 'roll' || o.st.name === 'sneeze') ? 4 : 1) : 0, dur: [3.5, 8], cd: 7,
            enter(s) { const n = neighbors(s, 6); s.m.o = n.find(o => o.st.name === 'roll') || pick(n.length ? n : flock.filter(o => o !== s)); s.m.side = rand(-.25, .25); },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z); o.hy = d; o.hp = (s.size - t.size) * .3 - .04; o.hr = s.m.side; if (Math.abs(d) > .55) { s.yawV = clamp(d, -.7, .7); o.arch = Math.abs(Math.sin(s.st.t * 7)) * .04; } } },
  yawn:   { w: s => (s.last === 'sleep' ? 7 : .8) * s.per.sleepy * (neighbors(s, 4).some(o => o.st.name === 'yawn') ? 4 : 1), dur: [3.4, 4.2], cd: 14,
            enter(s) { s.m.said = false; },
            run(s, o) { const t = s.st.t, k = smooth(.2, 1.4, t) * (1 - smooth(2.4, 3.1, t)); if (!s.m.said && t > .7) { s.m.said = true; s.onYawn?.(s); } o.mouth = k; o.hp = -.5 * k; o.pitch = .16 * k; o.eye = 1 - smooth(.08, .45, k); o.flipL = o.flipR = -.2 * k; o.arch = .05 * k; o.breathK = .5; o.hr = .08 * k; } },
  stretch:{ w: s => s.last === 'sleep' || s.last === 'rest' ? 1.2 : .2, dur: [3, 4], cd: 20,
            run(s, o) { const k = smooth(0, 1, s.st.t) * (1 - smooth(s.st.dur - .9, s.st.dur - .1, s.st.t)); o.pitch = .3 * k; o.hp = -.34 * k; o.tailUp = .75 * k; o.tailSpread = .35 * k; o.flipL = o.flipR = -.3 * k; o.sweep = .5 * k; o.eye = 1 - k; o.arch = -.07 * k; } },
  sleep:  { w: s => 1.0 * s.per.sleepy * (s.last === 'yawn' ? 3.5 : 1) * (neighbors(s, 2.6).some(o => o.st.name === 'sleep') ? 2 : 1), dur: [14, 34], cd: 22,
            enter(s) { s.m.side = pick([0, 0, 0, 1.05, -1.05]); s.m.bub = Math.random() < .55; s.m.tilt = rand(-.25, .25); },
            run(s, o) { const t = s.st.t; s.rollGoal = t > 2 ? s.m.side : 0; const k = smooth(0, 2.5, t); o.eye = 1 - smooth(.6, 1.8, t); o.hp = .3 * k; o.hr = s.m.tilt * k; o.hy = s.m.tilt * .8 * k; o.pitch = -.03; o.breathK = .48; o.bubble = s.m.bub && t > 4 && t < s.st.dur - 1; },
            exit(s) { s.rollGoal = 0; if (s.bubbleA > .4) { s.bubbleA = 0; s.onPop?.(s); } } },
  roll:   { w: s => 1.5 * s.per.rolly * (Math.max(sideRoom(s, 1, 2.6), sideRoom(s, -1, 2.6)) > -.6 ? 1 : .12), dur: [5, 7], cd: 13,
            enter(s) {
              const a = sideRoom(s, 1, 2.8), b = sideRoom(s, -1, 2.8);
              s.m.dir = Math.abs(a - b) < .2 ? pick([-1, 1]) : a > b ? 1 : -1;
              s.m.turns = Math.max(a, b) > -.3 && Math.random() < .45 ? 2 : 1;
              s.m.start = null; s.m.speed = rand(3.3, 4.3);
            },
            run(s, o) {
              const t = s.st.t, d = s.m.dir;
              if (t < .9) { s.rollGoal = -d * .38; o.hy = d * .5; o.hp = -.15; }                       // 反動をつける
              else {
                if (s.m.start === null) { s.m.start = Math.round(s.roll / (Math.PI * 2)) * Math.PI * 2; s.rollGoal = 0; s.m.done = false; }
                if (!s.m.done) {
                  s.rollDrive = d * s.m.speed;
                  if (d * (s.roll - s.m.start) > s.m.turns * Math.PI * 2 - .95) { s.m.done = true; s.rollDrive = 0; }
                }
                o.flipL = -.25 + Math.sin(t * 13) * .25; o.flipR = -.25 - Math.sin(t * 13) * .25; o.tailUp = .2;
                o.eye = s.m.done ? 1.12 : .02; o.hp = s.m.done ? -.1 : .14;
              }
              if (s.m.done && Math.abs(s.rollV) < .25 && t > 3) s.st.dur = Math.min(s.st.dur, t + .8);
            },
            exit(s) { s.rollDrive = 0; } },
  rock:   { w: s => .7 * s.per.rolly, dur: [4.5, 5.5], cd: 18,
            enter(s) { s.m.dir = pick([-1, 1]); },
            run(s, o) { const t = s.st.t; s.rollDrive = t < 3.2 ? Math.sin(t * 4.1) * s.m.dir * (.8 + t * .75) : 0; o.hy = -Math.sin(t * 4.1) * .4; o.flipL = Math.sin(t * 8.2) * .4; o.flipR = -o.flipL; o.tailUp = .25; if (t > 3.6) { o.eye = .42; o.hp = .14; } },
            exit(s) { s.rollDrive = 0; } },
  belly:  { w: s => .65 * s.per.rolly, dur: [8, 16], cd: 26,
            enter(s) { s.m.dir = pick([-1, 1]); },
            run(s, o) { const t = s.st.t; const up = t < s.st.dur - 2.6; if (t < 1.2) s.rollDrive = s.m.dir * 3.6; else { s.rollDrive = 0; s.rollGoal = up ? Math.PI : 0; } if (up && t > 2) { o.flipL = .75 + Math.sin(t * 2.3) * .2; o.flipR = .75 + Math.sin(t * 2.3 + 2.4) * .2; o.sweep = .25; o.hp = -.12; o.hy = Math.sin(t * .8) * .35; o.eye = Math.sin(t * .55) > .2 ? .02 : 1; o.tailUp = .25 + Math.sin(t * 3) * .12; } },
            exit(s) { s.rollDrive = 0; s.rollGoal = 0; } },
  slap:   { w: s => .7 * s.per.energy, dur: [2.6, 3.8], cd: 20,
            enter(s) { s.m.side = pick([-1, 1]); s.m.n = 0; },
            run(s, o) { const t = s.st.t, c = Math.sin(t * 9.5), v = c > 0 ? c * .68 : -.1; if (s.m.side > 0) o.flipR = v; else o.flipL = v; const n = Math.floor((t * 9.5 + Math.PI) / (Math.PI * 2)); if (n !== s.m.n) { s.m.n = n; s.kick(.16); s.onSlap?.(s); } o.pitch = .16; o.hy = -s.m.side * .2; o.hr = s.m.side * .16; o.hp = -.12; } },
  sneeze: { w: () => .25, dur: [2.6, 3], cd: 45,
            enter(s) { s.m.done = false; },
            run(s, o) { const t = s.st.t; if (t < 1.25) { const k = smooth(0, 1.2, t); o.hp = -.42 * k; o.eye = 1 - k * .85; o.pitch = .1 * k; o.sniff = 1; o.mouth = .25 * k; } else { o.hp = t < 1.6 ? .5 : .05; o.eye = t < 1.8 ? 0 : 1; if (!s.m.done) { s.m.done = true; s.kick(.9); s.sp.lift.v += 1.7; s.vx -= Math.sin(s.yaw) * .7; s.vz -= Math.cos(s.yaw) * .7; s.onSneeze?.(s); } } } },
  visit:  { w: s => neighbors(s, 7).length ? 1.3 * s.per.social : 0, dur: [9, 13], cd: 16,
            enter(s) { s.m.o = pick(neighbors(s, 7)); },
            run(s, o) {
              const t = s.m.o; if (!t) { s.st.dur = 0; return; }   // 近くに誰もいないときは、やめる
              const d = angTo(s, t.x, t.z), dist = Math.hypot(t.x - s.x, t.z - s.z);
              s.yawV = clamp(d * 1.5, -.9, .9) * (s.gaitAmp * .7 + .3);
              o.hy = clamp(d, -.7, .7);
              const reach = (s.size + t.size) * 1.12;
              if (dist > reach) s.crawl = Math.abs(d) < 1.4 ? .62 * s.per.energy : .2;
              else if (Math.abs(d) < .35) {
                if (Math.random() < .68) {
                  if (['rest', 'look', 'watch', 'turn', 'sit'].includes(t.st.name)) { begin(t, 'greeted'); t.m.o = s; }
                  begin(s, 'nose'); s.m.o = t;
                } else { begin(s, 'nudge'); s.m.o = t; }
              }
              o.sniff = dist < reach + .8 ? 1 : 0;
            } },
  nose:   { w: () => 0, dur: [3, 4.5], cd: 0,
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z), k = Math.sin(Math.min(1, s.st.t / 1.1) * Math.PI / 2); o.hy = d; o.pitch = .12 * k; o.hp = .04 + Math.sin(s.st.t * 5.5) * .09; o.sniff = 1; o.hr = Math.sin(s.st.t * 2.4) * .14; o.eye = s.st.t > 1.3 ? .05 : 1; o.tailSpread = .2; } },
  greeted:{ w: () => 0, dur: [3, 4.5], cd: 0,
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z); o.hy = d; s.yawV = Math.abs(d) > .8 ? clamp(d, -.9, .9) : 0; const k = smooth(.5, 1.4, s.st.t); o.hp = .05 - Math.sin(s.st.t * 4.3) * .07 * k; o.sniff = k; o.eye = s.st.t > 2 ? .05 : 1.12; o.pitch = .08; } },
  nudge:  { w: () => 0, dur: [2.8, 3.4], cd: 0,
            enter(s) { s.m.hit = false; },
            run(s, o) { const t = s.m.o, d = angTo(s, t.x, t.z); s.yawV = clamp(d, -.6, .6); o.hy = d * .6; o.hp = .28; o.eye = .05; s.crawl = s.st.t < 1.8 ? .5 : 0; if (!s.m.hit && s.st.t > 1.1) { s.m.hit = true; const dx = t.x - s.x, dz = t.z - s.z, l = Math.hypot(dx, dz) || 1; const side = -(Math.cos(t.yaw) * dx / l - Math.sin(t.yaw) * dz / l); t.rollV += side * 2.6; t.vx += dx / l * .9; t.vz += dz / l * .9; t.kick(.7, { x: dx / l * .1, z: dz / l * .1 }); s.onBump?.(s, 1); if (['rest', 'look', 'sit', 'crawl', 'turn'].includes(t.st.name)) { begin(t, 'watch'); t.m.o = s; t.m.side = .3; } } } },
};

function begin(s, name) {
  const prev = s.st?.name;
  if (prev && ACT[prev].exit) ACT[prev].exit(s);
  if (prev) { s.ready[prev] = s.clock + ACT[prev].cd * rand(.7, 1.3); s.before = s.last; s.last = prev; }
  const a = ACT[name];
  s.st = { name, t: 0, dur: rand(a.dur[0], a.dur[1]) };
  s.m = {};
  a.enter?.(s);
}
function choose(s) {
  const list = [];
  let sum = 0;
  for (const name in ACT) {
    if ((s.ready[name] || 0) > s.clock || name === s.st.name) continue;
    let w = ACT[name].w(s);
    if (!w) continue;
    if (name === s.last) w *= .3; else if (name === s.before) w *= .6;
    const same = flock.filter(o => o !== s && o.st.name === name).length;   // みんな同じことをしない
    w /= 1 + same * same * .9;
    list.push([name, w]); sum += w;
  }
  let r = Math.random() * sum;
  for (const [name, w] of list) if ((r -= w) <= 0) return name;
  return 'rest';
}
function think(s, dt) {
  const o = { hy: 0, hp: 0, hr: 0, pitch: 0, arch: 0, mouth: 0, eye: 1, sniff: 0, bubble: false, breathK: 1, flipL: 0, flipR: 0, sweep: 0, tailUp: 0, tailSpread: 0 };
  s.clock += dt; s.st.t += dt; s.crawl = 0; s.yawV = 0;
  ACT[s.st.name].run?.(s, o, dt);
  if (s.st.t >= s.st.dur) begin(s, choose(s));
  /* しっぽは、ときどき思い出したように */
  s.tailT -= dt;
  if (s.tailT <= 0) { s.tailT = rand(2, 7); s.tailBurst = rand(.7, 1.8); }
  s.tailBurst = Math.max(0, s.tailBurst - dt);
  s.sp.tail.t = s.st.name !== 'sleep' && s.tailBurst > 0 ? Math.sin(s.t * 7.5) * .17 : 0;
  return o;
}

/* 体どうし：球で重なりを測って、やわらかく押し返し、接する面でへこませる */
const _n = new THREE.Vector3();
function collide(dt) {
  for (const s of flock) { s.dents = []; }
  for (let i = 0; i < flock.length; i++) for (let j = i + 1; j < flock.length; j++) {
    const a = flock[i], b = flock[j];
    if (Math.hypot(a.x - b.x, a.z - b.z) > (a.size + b.size) * 2.1) continue;
    let worst = 0, wx = 0, wz = 0;
    for (const p of a.spheres) for (const q of b.spheres) {
      _n.subVectors(q.c, p.c);
      const d = _n.length() || .001, over = p.r + q.r - d;
      if (over < -.06) continue;
      _n.divideScalar(d);
      const mid = _n.dot(p.c) + (d + p.r - q.r) / 2;
      a.dents.push({ over, n: [_n.x, _n.y, _n.z, mid], s: [q.c.x, q.c.y, q.c.z, q.r * 1.04] });
      b.dents.push({ over, n: [-_n.x, -_n.y, -_n.z, -mid], s: [p.c.x, p.c.y, p.c.z, p.r * 1.04] });
      const deep = over - .09 * Math.min(a.size, b.size);
      if (deep > worst) { const l = Math.hypot(_n.x, _n.z) || 1; worst = deep; wx = _n.x / l; wz = _n.z / l; }
    }
    if (!worst) continue;
    const ma = a.size ** 3, mb = b.size ** 3, ka = mb / (ma + mb), kb = ma / (ma + mb);
    const push = worst * (1 - Math.exp(-dt * 14));
    a.x -= wx * push * ka; a.z -= wz * push * ka; b.x += wx * push * kb; b.z += wz * push * kb;
    const rv = (a.pvx + a.vx - b.pvx - b.vx) * wx + (a.pvz + a.vz - b.pvz - b.vz) * wz;
    a.vx -= wx * worst * 2.2 * ka * dt * 8; a.vz -= wz * worst * 2.2 * ka * dt * 8;
    b.vx += wx * worst * 2.2 * kb * dt * 8; b.vz += wz * worst * 2.2 * kb * dt * 8;
    const hard = Math.max(rv, Math.abs(a.rollV) * .5, Math.abs(b.rollV) * .5);
    if (hard > .55 && a.clock - (a.hitAt || -9) > .7) {
      a.hitAt = a.clock;
      const imp = Math.min(1, hard * .42);
      b.kick(imp * ka * 1.3, { x: 0, z: 0 }); a.kick(imp * kb * 1.3, { x: 0, z: 0 });
      b.vx += wx * imp * 1.1 * kb; b.vz += wz * imp * 1.1 * kb;
      b.rollV += -(Math.cos(b.yaw) * wx - Math.sin(b.yaw) * wz) * imp * 2 * kb;
      a.onBump?.(a, imp);
    }
  }
  for (const s of flock) {
    s.dents.sort((p, q) => q.over - p.over);
    for (let i = 0; i < 4; i++) {
      const d = s.dents[i];
      if (d) { s.U.uDentP.value[i].fromArray(d.n); s.U.uDentS.value[i].fromArray(d.s); } else s.U.uDentS.value[i].w = 0;
    }
    /* 遠くへ行きすぎない */
    const r = Math.hypot(s.x, s.z);
    if (r > HOME_R + .8) { const k = (r - HOME_R - .8) / r * (1 - Math.exp(-dt * 1.6)); s.x -= s.x * k; s.z -= s.z * k; }
  }
}
