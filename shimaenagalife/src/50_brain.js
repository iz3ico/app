/* ================= くらし：なにをするかは自分で決める。飛ぶ・はねる・ならぶ・ねむる ================= */
const flock = [];
const LABEL = { idle: 'ひとやすみ', look: 'くびをかしげている', chirp: 'おしゃべり', preen: 'はづくろい', fluff: 'ふくらんでいる', sleep: 'うとうと', stretch: 'のび', shake: 'ぶるぶる',
  hop: 'ぴょんぴょん', peck: '雪をつついている', bath: '雪あび', cuddle: 'おしくらまんじゅう', fly: 'とんでいる', side: '枝をよこ歩き', hang: 'さかさまにぶら下がり', dango: 'エナガだんご', startle: 'びっくり' };
const SPACE = 1.14;                                   // 枝の上で肩がふれあう間隔
const onBranch = (i, but) => flock.filter(o => o !== but && ((o.where === 'branch' && o.branch === i) || (o.m.to && o.m.to.where === 'branch' && o.m.to.branch === i)));
const bxOf = o => o.m.to && o.m.to.where === 'branch' ? o.m.to.bx : o.bx;
function freeSlot(i, prefer, but) {
  const b = BRANCHES[i], used = onBranch(i, but).map(o => ({ x: bxOf(o), s: o.size }));
  let best = null, bd = 1e9;
  for (let x = b.x0; x <= b.x1 + 1e-3; x += .1) {
    if (used.some(u => Math.abs(u.x - x) < SPACE * (u.s + but.size) / 2 * .98)) continue;
    const d = Math.abs(x - prefer); if (d < bd) { bd = d; best = x; }
  }
  return best;
}
const groundSpot = (s, near, spread = 2) => {
  for (let k = 0; k < 14; k++) {
    const RX = innerWidth < innerHeight ? 3 : 4.6, x = near ? near.x + rand(-spread, spread) : rand(-RX, RX), z = near ? near.z + rand(-spread, spread) : rand(-.4, 3.6);
    if (flock.every(o => o === s || o.where !== 'ground' || Math.hypot(o.x - x, o.z - z) > 1.25)) return [clamp(x, -6, 6), clamp(z, -3.6, 5)];
  }
  return [rand(-4.6, 4.6), rand(-.4, 3.6)];
};

function begin(s, name, o = {}) {
  s.st = { name, t: 0, dur: o.dur ?? ({ idle: rand(2, 5), look: rand(2.5, 5), chirp: rand(1.6, 3), preen: rand(3, 6), fluff: rand(3, 6), sleep: rand(10, 20), stretch: 2.6, shake: 1.2, peck: rand(2.5, 5), bath: rand(3.5, 6), cuddle: rand(7, 14), hang: rand(4, 7), dango: rand(20, 28), startle: .9 }[name] ?? 3) };
  Object.assign(s.m, { look: 0, lookT: 0, side: Math.random() < .5 ? -1 : 1, beat: 0, note: rand(.1, .5), hopT: 0, to: null, x0: s.x, z0: s.z }, o);
  if (name === 'idle' && s.where === 'ground' && o.face === undefined) s.m.face = Math.random() < .6 ? rand(-.8, .8) : null;
}
/* 飛ぶ：行き先は地面か枝 */
function flyTo(s, to, after, opt = {}) {
  const from = { x: s.x, y: s.y, z: s.z };
  const t = to.where === 'branch' ? perchAt(to.branch, to.bx) : { x: to.x, y: 0, z: to.z };
  const d = Math.hypot(t.x - from.x, t.y - from.y, t.z - from.z);
  begin(s, 'fly', { dur: .28 + d / rand(4.2, 5.2) + (opt.wait || 0), to, after, from, dest: { x: t.x, y: t.y, z: t.z }, wait: opt.wait || 0, arc: opt.arc ?? (.5 + d * .1), loop: opt.loop || 0, afterOpt: opt.afterOpt });
  s.where = 'air';
}
function toGround(s, near, after, opt) { const [x, z] = groundSpot(s, near, 1.8); flyTo(s, { where: 'ground', x, z }, after, opt); }
function toBranch(s, i, prefer, after, opt) {
  const x = freeSlot(i, prefer, s); if (x === null) return false;
  flyTo(s, { where: 'branch', branch: i, bx: x }, after, opt); return true;
}
function hopTo(s, x, z, after) { begin(s, 'hop', { dur: 12, tx: x, tz: z, after }); }

function choose(s) {
  const P = s.def.per, bag = [], add = (w, f) => bag.push([w, f]);
  const act = n => () => begin(s, n);
  add(1.6, act('idle')); add(1.3, act('look')); add(.8 * P.talk, act('chirp')); add(.9, act('preen')); add(.6, act('fluff')); add(.35, act('stretch')); add(.25, act('shake'));
  if (s.tired > .55) add(1.6 * P.sleepy, act('sleep'));
  if (s.where === 'ground') {
    add(2.2 * P.energy, () => { const [x, z] = groundSpot(s); hopTo(s, lerp(s.x, x, .55), lerp(s.z, z, .55)); });
    add(1.5, act('peck')); add(.5 * P.energy, act('bath'));
    add(.9 * P.social, () => {
      const f = flock.filter(o => o !== s && o.where === 'ground' && !['fly', 'hop'].includes(o.st.name));
      if (!f.length) return begin(s, 'idle');
      const friend = f.find(o => s.def.friends.includes(o.def.id)) || pick(f), side = s.x < friend.x ? -1 : 1;
      hopTo(s, friend.x + side * .46 * (s.size + friend.size) * 1.25, friend.z, { name: 'cuddle', friend, face: friend.yaw });
    });
    add(1.25 * P.energy, () => toBranch(s, Math.random() < .84 ? 0 : 1, rand(-4.8, 6.2)) || begin(s, 'idle'));
  } else if (s.where === 'branch') {
    add(.9 * P.energy, () => toGround(s));
    add(.8 * P.social, () => {                       // となりへ寄っていく
      const f = onBranch(s.branch, s); if (!f.length) return begin(s, 'idle');
      const o = f.reduce((a, b) => Math.abs(a.bx - s.bx) < Math.abs(b.bx - s.bx) ? a : b), side = s.bx < bxOf(o) ? -1 : 1;
      const x = freeSlot(s.branch, bxOf(o) + side * SPACE * (s.size + o.size) / 2, s);
      if (x === null || Math.abs(x - s.bx) < .15 || onBranch(s.branch, s).some(u => (bxOf(u) - s.bx) * (bxOf(u) - x) < 0)) return begin(s, 'idle');
      begin(s, 'side', { dur: Math.abs(x - s.bx) / .8 + .2, bx0: s.bx, bx1: x });
    });
    add(.45 * P.energy, () => onBranch(s.branch, s).every(o => Math.abs(bxOf(o) - s.bx) > 1.5) ? begin(s, 'hang') : begin(s, 'look'));
    add(.3, () => toBranch(s, 1 - s.branch, rand(-3, 6)) || begin(s, 'idle'));
  }
  let r = Math.random() * bag.reduce((a, b) => a + b[0], 0);
  for (const [w, f] of bag) if ((r -= w) <= 0) return f();
  begin(s, 'idle');
}

/* 1 コマ進めて、姿勢の目標を返す */
function think(s, dt) {
  const st = s.st, m = s.m, o = {}; st.t += dt;
  s.tired = clamp(s.tired + dt * (st.name === 'sleep' || st.name === 'dango' ? -.05 : st.name === 'fly' ? .02 : .006), 0, 1);
  if (s.where === 'branch') { const p = perchAt(s.branch, s.bx); s.x = p.x; s.y = p.y; s.z = p.z; s.branchThick = p.thick / s.size; }
  /* ときどき、まわりを見回す */
  if ((m.lookT -= dt) < 0) { m.lookT = rand(.5, 2); m.look = rand(-.62, .62); m.nod = rand(-.18, .2); m.tl = Math.random() < .35 ? rand(-.3, .3) : 0; if (Math.random() < .3) s.sp.tail.v += rand(-3, 4); }
  o.hy = m.look; o.hp = m.nod; o.tilt = m.tl;
  const k = clamp(st.t / st.dur, 0, 1), env = smooth(0, .15, k) * (1 - smooth(.85, 1, k));
  /* 向き：地面でも枝でも、自然にカメラ側か背中を向ける */
  if (s.where === 'ground' && m.face != null && !['hop', 'fly'].includes(st.name)) s.yaw += wrapA(m.face - s.yaw) * Math.min(1, dt * 4);
  if (s.where === 'branch' && st.name !== 'side') s.yaw += wrapA((s.faceBack ? Math.PI : (s.faceOff || 0)) - s.yaw) * Math.min(1, dt * 7);

  switch (st.name) {
    case 'look': o.tilt = m.side * .42 * env; o.hy = m.side * .3; o.pitch = -.06; break;
    case 'chirp': {
      if ((m.note -= dt) < 0) { m.note = rand(.35, .9); m.beat = .22; s.onSing?.(s); s.sp.tail.v += 2.5; }
      m.beat -= dt; if (m.beat > 0) { o.beak = .6 + .4 * Math.sin(m.beat * 60); o.hp = -.22; o.bob = .025; } break;
    }
    case 'preen': o.hy = m.side * .95 * env; o.hp = (.32 + .12 * Math.sin(st.t * 17)) * env; o.tilt = m.side * .25 * env; o.roll = -m.side * .12 * env; o.oneWing = m.side; o.oneSpread = .24 * env; o.eye = .45; break;
    case 'fluff': o.puff = env * 1.2; o.eye = 1 - .5 * env; o.wig = Math.sin(st.t * 24) * .012 * env; o.hy = 0; break;
    case 'sleep': o.puff = .95; o.eye = 0; o.crouch = 1; o.hy = 0; o.hp = .06; o.tilt = m.side * .08; o.tail = .1; break;
    case 'stretch': o.oneWing = m.side; o.oneSpread = .8 * env; o.tail = .3 + .3 * env; o.tailY = m.side * .3 * env; o.roll = m.side * .14 * env; o.pitch = .12 * env; break;
    case 'shake': o.wig = Math.sin(st.t * 38) * .2 * env; o.puff = .7 * env; o.wing = .12 * env; o.eye = .2; break;
    case 'startle': o.puff = .8; o.wing = .25; o.hy = 0; o.hp = -.2; break;
    case 'peck': {
      const c = (st.t * 1.5) % 1, dip = Math.sin(clamp(c / .5, 0, 1) * Math.PI);
      o.pitch = dip * .62; o.hp = dip * .25; o.tail = .3 + dip * .2; o.hy = m.look * .4;
      if (dip > .95 && !m.hit) { m.hit = true; s.onPeck?.(s); flakes.burst(s.x + Math.sin(s.yaw) * .75 * s.size, 0, s.z + Math.cos(s.yaw) * .75 * s.size, 3, .35); } else if (dip < .3) m.hit = false;
      break;
    }
    case 'bath': {
      o.crouch = 1; o.wig = Math.sin(st.t * 15) * .24 * env; o.wing = (.3 + .25 * Math.sin(st.t * 30)) * env; o.puff = .9 * env; o.tailY = Math.sin(st.t * 15 + 1) * .5 * env; o.eye = .15; o.pitch = .12 * env;
      if ((m.note -= dt) < 0) { m.note = rand(.2, .45); flakes.burst(s.x, 0, s.z, 9, .8); s.onSnow?.(s); }
      break;
    }
    case 'cuddle': {
      const f = m.friend; o.roll = f ? (f.x > s.x ? -.16 : .16) * smooth(0, 1, st.t) * (Math.cos(s.yaw) >= 0 ? 1 : -1) : 0;
      o.puff = .65; o.eye = st.t > 3 ? .12 : 1; o.crouch = .5;
      if (f && (f.where !== 'ground' || Math.hypot(f.x - s.x, f.z - s.z) > 2.2)) st.dur = 0;
      break;
    }
    case 'dango': {
      const calm = smooth(5, 7.5, st.t);
      o.puff = .35 + .55 * calm; o.crouch = calm;
      if (st.t > 6) { o.eye = m.awake ? 1 : 0; o.hy = m.awake ? m.look : 0; o.hp = m.awake ? m.nod : .04; o.tilt = m.awake ? m.tl : 0; }
      const nb = onBranch(s.branch, s); let lean = 0;
      for (const u of nb) { const d = bxOf(u) - s.bx; if (Math.abs(d) < 1.35) lean += Math.sign(d); }
      o.roll = -.11 * clamp(lean, -1, 1) * calm * (Math.cos(s.yaw) >= 0 ? 1 : -1);
      break;
    }
    case 'hang': o.hang = k < .86 ? 1 : 0; o.wing = st.t < .5 || k > .82 ? .5 : 0; o.flapSpeed = st.t < .5 || k > .82 ? 34 : 0; o.hy = m.look; o.tail = .1; if (st.t > .5 && k < .8) s.sp.roll.v += Math.sin(st.t * 3) * dt * .8; break;
    case 'side': {
      const c = st.t * 4, hop = Math.abs(Math.sin(c * Math.PI));
      s.bx = lerp(m.bx0, m.bx1, clamp(st.t / (st.dur - .2), 0, 1)); o.bob = hop * .1; o.tail = .14 + hop * .2; o.wing = hop * .06;
      break;
    }
    case 'hop': {
      const dx = m.tx - s.x, dz = m.tz - s.z, d = Math.hypot(dx, dz);
      const want = Math.atan2(dx, dz), turn = wrapA(want - s.yaw);
      if (d > .2) s.yaw += turn * Math.min(1, dt * 11);
      m.phase = (m.phase || 0) + dt / .34;
      const c = m.phase % 1, air = c < .62 ? Math.sin(c / .62 * Math.PI) : 0;
      if (air > 0 && Math.abs(turn) < 1.3 && d > .12) { const v = Math.min(d, 2.0 * dt * (.8 + .2 * s.def.per.energy)); s.x += Math.sin(s.yaw) * v; s.z += Math.cos(s.yaw) * v; }
      s.y = air * .24 * s.size;
      if (c > .62 && !m.landed) { m.landed = true; s.sp.squash.v += 1.5; s.onStep?.(s); } else if (c < .62) m.landed = false;
      o.pitch = -.1 * air + .12; o.tail = .3 + .24 * air; o.wing = .08 * air; o.hy = turn * .3;
      if (d < .14 && c > .62) { s.y = 0; m.phase = 0; if (m.after) { const a = m.after; begin(s, a.name, a); } else begin(s, 'idle'); }
      else if (st.t > 9) { s.y = 0; begin(s, 'idle'); }
      break;
    }
    case 'fly': {
      const f = m.from, t = m.dest, T = st.dur - m.wait, u = clamp((st.t - m.wait) / T, 0, 1);
      if (st.t < m.wait) { o.crouch = .7; o.pitch = .2; s.yaw += wrapA(Math.atan2(t.x - f.x, t.z - f.z) - s.yaw) * Math.min(1, dt * 8); break; }
      const e = u * u * (3 - 2 * u) * .6 + u * .4, bounce = Math.sin(u * Math.PI * 4) * .11 * Math.sin(u * Math.PI);
      const px = s.x, pz = s.z, ring = Math.sin(u * Math.PI);
      s.x = lerp(f.x, t.x, e) + Math.sin(u * Math.PI * 2) * m.loop * 1.8;
      s.z = lerp(f.z, t.z, e) + (Math.cos(u * Math.PI * 2) - 1) * -m.loop * .9;
      s.y = lerp(f.y, t.y, e) + ring * m.arc + bounce;
      if (u < .9 && Math.hypot(s.x - px, s.z - pz) > .002) s.yaw += wrapA(Math.atan2(s.x - px, s.z - pz) - s.yaw) * Math.min(1, dt * 12);
      else if (m.to.where === 'branch') s.yaw += wrapA((s.faceBack ? Math.PI : 0) - s.yaw) * Math.min(1, dt * 16);
      o.wing = u < .93 ? 1 : 0; o.flapSpeed = 46; o.pitch = u < .82 ? .16 : -.3; o.tail = u < .82 ? .08 : .7; o.hy = 0; o.hp = -.05;
      if (!m.flut) { m.flut = true; s.onFly?.(s); }
      if (u >= 1) {
        const to = m.to, after = m.after, ao = m.afterOpt; m.flut = false;
        s.where = to.where; s.x = t.x; s.y = t.y; s.z = t.z;
        if (to.where === 'branch') { s.branch = to.branch; s.bx = to.bx; s.faceOff = rand(-.35, .35); } else flakes.burst(s.x, 0, s.z, 10, .6);
        s.sp.squash.v += 2.4; s.sp.tail.v += 5; s.onLand?.(s);
        begin(s, after || 'idle', ao || {});
      }
      break;
    }
  }
  if (st === s.st && st.t >= st.dur && st.name !== 'fly' && st.name !== 'hop') {
    if (st.name === 'side') s.bx = m.bx1;
    if (st.name === 'dango' && Math.random() < .5) toGround(s, null, 'shake', { wait: rand(0, 2.5) });
    else { if (s.where === 'branch' && Math.random() < .3) s.faceBack = !s.faceBack && Math.random() < .6; choose(s); }
  }
  if (s.where === 'ground') s.faceBack = false;
  return o;
}
/* 地面では、めりこまないように少しずつ離れる */
function collide(dt) {
  for (let i = 0; i < flock.length; i++) for (let j = i + 1; j < flock.length; j++) {
    const a = flock[i], b = flock[j];
    if (a.where !== 'ground' || b.where !== 'ground') continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .001;
    const cuddle = a.st.name === 'cuddle' || b.st.name === 'cuddle';
    const min = (a.size + b.size) * (cuddle ? .57 : .68);
    if (d < min) { const push = (min - d) * Math.min(1, dt * 6) / 2; a.x -= dx / d * push; a.z -= dz / d * push; b.x += dx / d * push; b.z += dz / d * push; }
  }
}
