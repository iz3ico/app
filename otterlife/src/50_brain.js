/* ================= らっこの くらし：浜でよちよち、水でぷかぷか、手をつないでねんね、貝をコンコン ================= */
const otters = [];
const LABEL = {
  sit: 'ちょこんと すわる', look: 'きょろきょろ', walk: 'よちよち あるく', crawl: 'てくてく 四つ足', groom: 'けづくろい', yawn: 'あくび',
  nap: 'おひるね', float: 'ぷかぷか', swim: 'あおむけで すいすい', crack: '貝を コンコン', eat: 'もぐもぐ', dive: 'もぐって 貝さがし',
  roll: 'くるりん', join: '手をつなぎに いくところ', hands: '手をつないで ねんね', toWater: 'お水へ ぴょん', toLand: '浜へ あがる', shake: 'ぶるぶる',
};
const DIR = { pairs: [], pairT: 25, crackT: 6, night: 0 };
const asleep = o => o.st.name === 'nap' || (o.st.name === 'hands' && o.st.pair?.holding);
const inWater = o => o.medium === 'water';

/* 手前の岸：x の所で、池のふちからの距離が s になる z */
function shoreZ(x, s) {
  let lo = -9.6, hi = 8;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (pondS(x, m) > s) hi = m; else lo = m; }
  return lo;
}
const landSpot = (x = rand(-6.5, 6.5)) => [x, Math.min(3.4, shoreZ(x, rand(.6, 2.6)))];
const waterSpot = (x = rand(-6.5, 6.5)) => [x, Math.max(-13, shoreZ(x, -1.3) - rand(0, 5))];

/* 行き先へ。陸では前を向いて、水では あおむけのまま頭のほうへ */
function moveTo(o, tx, tz, speed, dt) {
  const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz);
  if (d < .08) return true;
  const back = inWater(o);
  const want = back ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz);
  const diff = wrapA(want - o.yaw);
  o.yaw += clamp(diff, -1, 1) * Math.min(1, dt * (back ? 1.6 : 4.5));
  const go = Math.abs(diff) < (back ? 1.5 : 1.0) ? speed * Math.min(1, .35 + d) : 0;
  const dir = back ? -1 : 1;
  o.x += Math.sin(o.yaw) * dir * go * dt; o.z += Math.cos(o.yaw) * dir * go * dt;
  o.speed = go > 0 ? go : .1;
  return d < (back ? .3 : .15);
}

function begin(o, name, extra = {}) {
  if (o.st && o.st.name === 'hands' && name !== 'hands') leavePair(o);
  const DUR = { sit: rand(6, 13), look: rand(4, 7), walk: 14, crawl: 12, groom: rand(4, 7), yawn: 2.6, nap: rand(18, 32), float: rand(6, 12), swim: 16, crack: 30, eat: 3.6, dive: 4.6, roll: 2.4, join: 40, hands: 999, toWater: 30, toLand: 40, shake: 1.5 };
  o.st = Object.assign({ name, t: 0, dur: DUR[name] || 6 }, extra);
  o.roll = 0;
  const st = o.st;
  if (name === 'walk' || name === 'crawl') st.to = st.to || (inWater(o) ? waterSpot() : landSpot(clamp(o.x + rand(-4, 4), -6.8, 6.8)));
  if (name === 'swim') st.to = st.to || waterSpot(clamp(o.x + pick([-1, 1]) * rand(2.5, 6), -6.8, 6.8));
  if (name === 'toWater') { const x = clamp(o.x + rand(-1.2, 1.2), -6.5, 6.5); st.from = [x, shoreZ(x, .45)]; st.to = [x + rand(-.5, .5), shoreZ(x, -1.5)]; st.pose = Math.random() < .5 ? 'walk' : 'crawl'; }
  if (name === 'toLand') { const x = clamp(o.x + rand(-1.5, 1.5), -6.2, 6.2); st.from = [x, shoreZ(x, -1.15)]; st.to = [x, shoreZ(x, .9)]; }
  if (name === 'crack') { st.n = 5 + (Math.random() * 4 | 0); st.hit = 0; o.carry = true; }
}

function next(o) {
  const p = o.per, last = o.st.name;
  const onLand = otters.filter(a => !inWater(a)).length;
  const list = [];
  const add = (n, w) => { if (w > 0 && n !== last) list.push([n, w]); };
  if (inWater(o)) {
    add('float', 2.6 * p.calm); add('swim', 2.4 * p.energy); add('roll', .7 * p.playful); add('groom', .9); add('yawn', .5 * p.sleepy);
    if (o.carry) add('crack', 3.2); else add('dive', 1.5 * p.playful);
    add('toLand', onLand < 2 ? 3 : onLand < 3 ? .5 : 0);
  } else {
    add('sit', 2.2 * p.calm); add('look', 1.2); add('walk', 2.2 * p.energy); add('crawl', 1.3 * p.energy); add('groom', 1.1); add('yawn', .5 * p.sleepy);
    add('nap', (.5 + DIR.night) * p.sleepy); add('toWater', onLand > 2 ? 5 : 1.5);
    if (o.carry) add('crack', .8);
  }
  let sum = 0; for (const [, w] of list) sum += w;
  let r = Math.random() * sum;
  for (const [n, w] of list) if ((r -= w) <= 0) return begin(o, n);
  begin(o, inWater(o) ? 'float' : 'sit');
}

/* ---- 手つなぎ ---- */
const freeFor = o => !o.st.pair && !['crack', 'eat', 'dive', 'toWater', 'toLand', 'shake'].includes(o.st.name) && !o.hopJ;
function startPair(list, spot, hold = false) {
  const size = list.reduce((s, o) => s + o.size, 0) / list.length;
  const x = spot ? spot[0] : clamp(list.reduce((s, o) => s + o.x, 0) / list.length, -4, 4);
  const z = spot ? spot[1] : clamp(list.reduce((s, o) => s + o.z, 0) / list.length, shoreZ(x, -4.5), shoreZ(x, -2.6));
  const pair = { list: [...list].sort((a, b) => a.x - b.x), x, z, yaw: rand(-.35, .35), sep: 2.24 * size, holding: false, t: 0, dur: rand(45, 75), drift: rand(-.05, .05), dz: rand(-.025, .025), zT: 1 };
  DIR.pairs.push(pair);
  for (const o of pair.list) begin(o, hold ? 'hands' : 'join', { pair });
  if (hold) {
    pair.holding = true;
    pair.list.forEach((o, i) => { const s = slot(pair, i); o.medium = 'water'; o.x = s[0]; o.z = s[1]; o.yaw = pair.yaw; o.carry = false; });
  }
  return pair;
}
function slot(pair, i) {
  const k = (i - (pair.list.length - 1) / 2) * pair.sep;
  return [pair.x + Math.cos(pair.yaw) * k, pair.z - Math.sin(pair.yaw) * k];
}
function leavePair(o) {
  const pair = o.st.pair; if (!pair) return;
  o.st.pair = null;
  const i = DIR.pairs.indexOf(pair); if (i < 0) return;
  DIR.pairs.splice(i, 1);
  for (const a of pair.list) if (a !== o && a.st.pair === pair) { a.st.pair = null; begin(a, 'yawn'); }
}
function updatePairs(dt) {
  for (const pair of [...DIR.pairs]) {
    if (pair.holding) {
      pair.t += dt;
      pair.x += pair.drift * dt; pair.z += pair.dz * dt; pair.yaw += Math.sin(pair.t * .11) * .012 * dt;
      if (Math.abs(pair.x) > 4.6) pair.drift = -Math.sign(pair.x) * Math.abs(pair.drift);
      if (pair.z > shoreZ(pair.x, -2.4)) pair.dz = -.03; else if (pair.z < shoreZ(pair.x, -6)) pair.dz = .03;
      if ((pair.zT -= dt) < 0) { pair.zT = rand(1.4, 2.6); const o = pick(pair.list); o.onZ?.(o); if (Math.random() < .3) FX.mark('h', (pair.list[0].x + pair.list[1].x) / 2, .8, (pair.list[0].z + pair.list[1].z) / 2, .8); }
      if (pair.t > pair.dur) for (const o of [...pair.list]) if (o.st.pair === pair) { leavePair(o); begin(o, 'yawn'); }
    } else if (pair.list.every((o, i) => { const s = slot(pair, i); return inWater(o) && Math.hypot(o.x - s[0], o.z - s[1]) < .12 && Math.abs(wrapA(o.yaw - pair.yaw)) < .12; })) {
      pair.holding = true; pair.t = 0;
      for (const o of pair.list) { begin(o, 'hands', { pair }); o.onSqueak?.(o, .7); }
      const m = V(pair.x, 1.0, pair.z); for (let i = 0; i < 3; i++) FX.mark('h', m.x + rand(-.3, .3), m.y + i * .15, m.z);
    }
  }
}
function director(dt) {
  if ((DIR.pairT -= dt) < 0) {
    DIR.pairT = rand(22, 38);
    if (!DIR.pairs.length) {
      const c = otters.filter(freeFor).sort((a, b) => (inWater(b) - inWater(a)) || Math.random() - .5);
      if (c.length >= 2) startPair(c.slice(0, c.length > 3 && Math.random() < .35 ? 3 : 2));
    }
  }
  if ((DIR.crackT -= dt) < 0) {
    DIR.crackT = rand(9, 16);
    if (!otters.some(o => o.st.name === 'crack')) {
      const c = otters.filter(o => inWater(o) && freeFor(o));
      if (c.length) { const o = pick(c); if (o.carry) begin(o, 'crack'); else begin(o, 'dive', { then: 'crack' }); }
    }
  }
  updatePairs(dt);
}

/* かいを あげる */
function giveShell(focus) {
  let o = focus && freeFor(focus) && focus.st.name !== 'hands' ? focus : null;
  if (!o) { const c = otters.filter(freeFor); if (!c.length) return null; o = pick(c.filter(inWater).length ? c.filter(inWater) : c); }
  o.carry = true; begin(o, 'crack');
  return o;
}
function holdNow(focus) {
  if (DIR.pairs.length) return DIR.pairs[0].list;
  const c = otters.filter(freeFor);
  if (focus && c.includes(focus)) c.sort((a, b) => (b === focus) - (a === focus));
  else c.sort((a, b) => inWater(b) - inWater(a));
  if (c.length < 2) return null;
  const a = c[0], rest = c.slice(1).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z));
  return startPair([a, rest[0]]).list;
}
/* つつかれたとき */
function poke(o) {
  o.onSqueak?.(o, 1);
  if (asleep(o)) { o.m.peek = 1.4; return; }
  o.sp.sy.v -= 1.4; for (const e of o.ears) e.sp.v += 4;
  FX.mark('h', o.sphere.c.x, o.sphere.c.y + .6, o.sphere.c.z);
  if (!freeFor(o)) return;
  if (inWater(o)) begin(o, 'roll'); else { o.hop(.35); o.m.peek = 2; }
}

/* 頭をカメラへ（座っているとき） */
const camYaw = o => clamp(wrapA(Math.atan2(camera.position.x - o.x, camera.position.z - o.z) - o.yaw), -.6, .6);

const _w = V();
function think(o, dt) {
  const st = o.st, m = o.m, t = (st.t += dt);
  const water = inWater(o);
  o.speed = 0;
  m.peek = Math.max(0, (m.peek || 0) - dt);
  const k = { pose: water ? 'float' : 'sit', hy: 0, hp: water ? .72 : 0, hr: 0, eye: 1, mouth: 0, shell: o.carry ? (water ? 'belly' : 'hold') : 'none' };
  if (water) {
    k.paddle = 1;
    k.hands = o.carry ? [V(-.30, .60, .86), V(.30, .60, .86)] : [V(-.17, .72, .80), V(.17, .72, .80)];
    k.hy = Math.sin(o.t * .31 + o.phase) * .25;
  } else {
    k.hands = o.carry ? [V(-.45, .72, .80), V(.07, .72, .80)] : [V(-.22, .76, .76), V(.22, .76, .76)];
  }
  const walkPose = () => { if (st.pose === 'crawl' || st.name === 'crawl') { k.pose = 'crawl'; k.hp = -.92; k.shell = 'none'; k.hands = null; } else { k.pose = 'walk'; k.hands = [V(-.50, .66, .66), V(.50, .66, .66)]; if (o.carry) k.hands = [V(-.45, .72, .80), V(.07, .72, .80)]; k.holding = o.carry; } };

  switch (st.name) {
    case 'sit':
      k.hy = Math.sin(t * .5 + o.phase) * .2; k.hr = Math.sin(t * .37 + o.phase * 2) * .09;
      if (m.ref) { k.hy = 0; k.hr = 0; k.refHead = 1; }
      else if (t > st.dur * .6) { k.hy = camYaw(o); }
      if (t > st.dur) next(o);
      break;
    case 'look': {
      const ph = Math.floor(t / 1.3);
      k.hy = [-.55, .5, camYaw(o), -.2, .55, 0][ph % 6]; k.hp = ph % 3 === 1 ? -.2 : 0; k.hr = ph % 4 === 2 ? .16 : 0;
      if (t > st.dur) next(o);
      break;
    }
    case 'walk': case 'crawl':
      walkPose();
      if (moveTo(o, st.to[0], st.to[1], st.name === 'crawl' ? .95 : .55, dt) || t > st.dur) begin(o, Math.random() < .5 ? 'look' : 'sit');
      break;
    case 'groom': {
      const c = Math.sin(t * 9), s = Math.cos(t * 9), belly = Math.floor(t / 2.2) % 2 === 1;
      if (belly) { k.hands = [V(-.22 + s * .09, .72 + c * .11, .80), V(.22 - s * .09, .72 - c * .11, .80)]; k.hp = water ? .9 : .5; }
      else { k.hands = [V(-.44 + s * .05, 1.34 + c * .09, .66), V(.44 - s * .05, 1.34 + c * .09, .66)]; k.eye = .1; k.hp = water ? .45 : .14; k.hr = Math.sin(t * 2.2) * .12; }
      k.shell = o.carry && water && !belly ? 'belly' : 'none'; k.handFast = 18;
      if (t > st.dur) next(o);
      break;
    }
    case 'yawn': {
      const u = clamp(t / st.dur, 0, 1), a = Math.sin(Math.PI * clamp(u * 1.15, 0, 1));
      if (t - dt < .35 && t >= .35) o.onYawn?.(o);
      k.mouth = a; k.eye = 1 - smooth(.1, .5, a); k.hp = (water ? .55 : 0) - a * .28;
      if (!o.carry) k.hands = [V(-.22 - a * .7, .8 + a * .35, .7), V(.22 + a * .7, .8 + a * .35, .7)];
      if (t > st.dur) next(o);
      break;
    }
    case 'nap':
      k.pose = water ? 'float' : 'lie'; k.hp = .5; k.eye = m.peek > 0 ? .6 : .05; k.asleep = true; k.hr = .2; k.paddle = 0; k.shell = o.carry ? 'belly' : 'none';
      k.hands = [V(-.2, .70, .80), V(.2, .70, .80)];
      if ((m.zT = (m.zT || 0) - dt) < 0) { m.zT = rand(1.6, 2.6); o.onZ?.(o); }
      if (t > st.dur) begin(o, 'yawn');
      break;
    case 'float':
      o.speed = .06; o.x -= Math.sin(o.yaw) * .06 * dt; o.z -= Math.cos(o.yaw) * .06 * dt;
      if (Math.floor(t / 3.2) % 3 === 2) { k.hy = .45 * Math.sin(o.phase + t); k.hp = .40; }
      if (t > st.dur) next(o);
      break;
    case 'swim':
      if (!o.carry) { const a = Math.sin(o.gait), b = Math.cos(o.gait); k.hands = [V(-.20, .50 + a * .06, .80 + b * .04), V(.20, .50 - a * .06, .80 - b * .04)]; }
      k.hp = .55; k.wag = .5;
      if (moveTo(o, st.to[0], st.to[1], .80, dt) || t > st.dur) next(o);
      break;
    case 'roll': {
      const u = clamp(t / st.dur, 0, 1);
      o.roll = smooth(.05, .95, u) * Math.PI * 2; k.eye = u > .15 && u < .85 ? .1 : 1; k.shell = o.carry && (u < .15 || u > .85) ? 'belly' : 'none';
      o.x -= Math.sin(o.yaw) * .35 * dt; o.z -= Math.cos(o.yaw) * .35 * dt;
      if (Math.floor((t - dt) / .5) !== Math.floor(t / .5)) { FX.ripple(o.x, o.z, .8); if (u > .2 && u < .8) FX.drops(o.x, .35, o.z, .5); }
      if (t > st.dur) { o.roll = 0; next(o); }
      break;
    }
    case 'dive':
      if (t - dt < .25 && t >= .25) { FX.splash(o.x, o.z, 1); o.onSplash?.(o, .7); }
      if (t > .25 && t < 2.9) { k.sink = 1.9; k.hp = .9; k.shell = 'none'; k.addPitch = -.5; if (Math.floor((t - dt) / .45) !== Math.floor(t / .45)) FX.ripple(o.x + rand(-.3, .3), o.z + rand(-.3, .3), .55); }
      if (t - dt < 3.0 && t >= 3.0) { o.carry = true; FX.splash(o.x, o.z, 1.2); o.onSplash?.(o, 1); }
      if (t > 3.0) { k.eye = t < 3.6 ? .1 : 1; k.shake = t > 3.2 && t < 3.9 ? 1 : 0; }
      if (t > st.dur) { if (st.then) begin(o, st.then); else next(o); }
      break;
    case 'crack': {
      k.pose = water ? 'float' : 'lie'; k.shell = 'belly'; k.paddle = .4; k.hp = water ? .60 : .55; k.hy = 0; k.handFast = 34;
      const lead = .9, cyc = .62, hitAt = .80;
      const u = (t - lead) / cyc, n = Math.floor(u), f = u - n;
      if (t < lead) { k.stone = t > .35; k.hands = [V(-.14, .56, 1.0), V(.14, .56, 1.0)]; }
      else if (n < st.n) {
        const up = f < .62 ? smooth(0, .62, f) : 1 - smooth(.62, hitAt, f);
        k.stone = true; k.hands = [V(-.13, .54 + up * .20, .93 + up * .24), V(.13, .54 + up * .20, .93 + up * .24)];
        k.hp += (1 - up) * .06; k.eye = f > hitAt - .03 && f < .97 ? .1 : 1;
        if (st.hit === n && f >= hitAt) {
          st.hit++; o.onKnock?.(o, st.hit === st.n);
          _w.set(0, .56, .92); o.body.localToWorld(_w); FX.chips(_w, st.hit === st.n ? 2.2 : 1);
          if (water) FX.ripple(o.x, o.z, st.hit % 2 ? .65 : .4);
          o.sp.sy.v -= .35;
        }
        k.shellScale = 1 + (f >= hitAt && f < hitAt + .1 ? .07 : 0);
      } else {
        const a = t - lead - st.n * cyc;
        k.open = 1; k.eaten = a > .8; k.hp = .6;
        k.hands = a < .8 ? [V(-.11, .52, .96), V(.11, .52, .96)] : null;
        k.mouth = a < .8 ? .35 : 0; k.eye = a > 1.4 ? .12 : 1;
        if (a > .8) { k.handMouth = true; k.food = Math.max(.15, 1 - (a - .8) / 2.4); k.chew = 1; k.mouth = .25 + .25 * Math.sin(t * 14); k.hp = .55; }
        if (a > .9 && Math.floor((t - dt) / .42) !== Math.floor(t / .42)) o.onMunch?.(o);
        st.eating = a > .8;
        if (a > 3.6) { o.carry = false; FX.mark('h', o.sphere.c.x, o.sphere.c.y + .7, o.sphere.c.z); begin(o, water ? 'float' : 'sit'); }
      }
      break;
    }
    case 'toWater': {
      if (!o.hopJ && !water) {
        walkPose();
        if (moveTo(o, st.from[0], st.from[1], st.pose === 'crawl' ? 1.1 : .65, dt) || t > st.dur - 4) {
          o.yaw = Math.atan2(st.to[0] - o.x, st.to[1] - o.z);
          o.hop(.85, { x: st.to[0], z: st.to[1], y: 0 }, .7); st.jumped = true;
        }
      } else if (o.hopJ) { k.pose = 'walk'; k.hands = [V(-.75, 1.15, .5), V(.75, 1.15, .5)]; k.mouth = .6; k.addPitch = o.hopJ.up ? .5 : 0; k.shell = 'none'; if (o.hopJ.up) o.medium = 'water'; }
      else { begin(o, 'float'); o.yaw = wrapA(o.yaw + Math.PI); }
      break;
    }
    case 'toLand': {
      if (!o.hopJ && water) {
        if (!o.carry) { k.hands = [V(-.30, .70, .76), V(.30, .70, .76)]; }
        if (moveTo(o, st.from[0], st.from[1], .9, dt) || t > st.dur - 4) {
          o.yaw = Math.atan2(st.to[0] - o.x, st.to[1] - o.z);
          o.hop(.6, { x: st.to[0], z: st.to[1], y: groundY(st.to[0], st.to[1]) }, .62);
          FX.splash(o.x, o.z, .9); o.onSplash?.(o, .7);
        }
      } else if (o.hopJ) { k.pose = 'walk'; k.hp = 0; k.shell = o.carry ? 'hold' : 'none'; if (o.hopJ.up) o.medium = 'land'; }
      else begin(o, 'shake');
      break;
    }
    case 'shake':
      k.shake = 1; k.eye = .1; k.hands = [V(-.55, .9, .55), V(.55, .9, .55)];
      if (Math.floor((t - dt) / .12) !== Math.floor(t / .12)) FX.drops(o.x, o.sphere.c.y, o.z, .6);
      if (t > st.dur) begin(o, 'sit');
      break;
    case 'join': {
      const pair = st.pair, i = pair ? pair.list.indexOf(o) : -1;
      if (i < 0) { begin(o, water ? 'float' : 'sit'); break; }
      k.shell = o.carry && t < 1.5 ? (water ? 'belly' : 'hold') : 'none';
      if (t >= 1.5) o.carry = false;
      if (!water) {                                    // 陸にいる子は、まず お水へ
        if (!st.from) { const x = clamp(o.x, -6, 6); st.from = [x, shoreZ(x, .45)]; st.to = [x, shoreZ(x, -1.5)]; }
        if (!o.hopJ) {
          walkPose();
          if (moveTo(o, st.from[0], st.from[1], .9, dt) || t > 14) { o.yaw = Math.atan2(st.to[0] - o.x, st.to[1] - o.z); o.hop(.85, { x: st.to[0], z: st.to[1], y: 0 }, .7); }
        } else { k.pose = 'walk'; k.hands = [V(-.75, 1.15, .5), V(.75, 1.15, .5)]; k.mouth = .6; if (o.hopJ.up) { o.medium = 'water'; } }
      } else if (!o.hopJ) {
        const s = slot(pair, i), d = Math.hypot(o.x - s[0], o.z - s[1]);
        if (d > .7) moveTo(o, s[0], s[1], .95, dt);
        else {
          const a = 1 - Math.exp(-dt * 1.6);
          o.x += (s[0] - o.x) * a; o.z += (s[1] - o.z) * a; o.yaw += wrapA(pair.yaw - o.yaw) * a; o.speed = .2;
        }
      }
      if (t > st.dur) leavePair(o), begin(o, water ? 'float' : 'sit');
      break;
    }
    case 'hands': {
      const pair = st.pair, i = pair ? pair.list.indexOf(o) : -1;
      if (i < 0) { begin(o, 'float'); break; }
      const s = slot(pair, i), a = 1 - Math.exp(-dt * 3);
      o.x += (s[0] - o.x) * a; o.z += (s[1] - o.z) * a; o.yaw += wrapA(pair.yaw - o.yaw) * a;
      k.shell = 'none'; k.asleep = true; k.paddle = 0; k.hp = .50; k.eye = m.peek > 0 ? .55 : .05;
      k.hr = (i - (pair.list.length - 1) / 2) * -.14; k.hy = 0;
      /* となりの子の側の手は、まんなかで つなぐ */
      const rx = Math.cos(o.yaw), rz = -Math.sin(o.yaw);
      k.handW = [null, null];
      k.hands = [V(-.16, .74, .80), V(.16, .74, .80)];
      for (const j of [i - 1, i + 1]) {
        const b = pair.list[j]; if (!b) continue;
        const side = (b.x - o.x) * rx + (b.z - o.z) * rz > 0 ? 1 : 0;
        const fx = Math.sin(pair.yaw), fz = Math.cos(pair.yaw), sa = slot(pair, i), sb = slot(pair, j);
        k.handW[side] = V((sa[0] + sb[0]) / 2 - fx * .04 + rx * (side ? -.045 : .045), waveY(o.x, o.z, G.uTime.value) + .50 * o.size, (sa[1] + sb[1]) / 2 - fz * .04 + rz * (side ? -.045 : .045));
      }
      break;
    }
    default: next(o);
  }
  return k;
}

/* 体どうしは重ならないように（手をつなぐ相手は別） */
function collide(dt) {
  for (let i = 0; i < otters.length; i++) for (let j = i + 1; j < otters.length; j++) {
    const a = otters[i], b = otters[j];
    if (a.medium !== b.medium || a.hopJ || b.hopJ || (a.st.pair && a.st.pair === b.st.pair)) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = (inWater(a) ? 1.05 : .82) * (a.size + b.size);
    if (d >= min || d < 1e-4) continue;
    const push = (min - d) * Math.min(1, dt * 5) / d;
    const wa = a.m.ref || a.st.pair?.holding ? 0 : 1, wb = b.m.ref || b.st.pair?.holding ? 0 : 1, w = wa + wb;
    if (!w) continue;
    a.x -= dx * push * wa / w; a.z -= dz * push * wa / w; b.x += dx * push * wb / w; b.z += dz * push * wb / w;
  }
  for (const o of otters) {
    if (o.hopJ) continue;
    o.x = clamp(o.x, -8.2, 8.2);
    if (inWater(o)) { const z = shoreZ(o.x, -.95); if (o.z > z) o.z = damp(o.z, z, 6, dt); o.z = Math.max(o.z, -15); }
    else { const z = shoreZ(o.x, .4); if (o.z < z && o.st.name !== 'toWater' && o.st.name !== 'join') o.z = damp(o.z, z, 6, dt); o.z = Math.min(o.z, 3.8); }
  }
}
