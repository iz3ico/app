/* ================= 対戦の進行 ================= */
const SIMUL_MS = 90;        // この差以内なら「同時」→ひっぱりあい
const FOUL_MS = 500;        // おてつき：合図のあと、この間は動けない
const CPU = { easy: { r: .48, sd: .08, foul: .03, mash: 5.0 }, normal: { r: .34, sd: .055, foul: .02, mash: 6.8 }, hard: { r: .26, sd: .035, foul: .008, mash: 8.4 } };
const LOOKS = [
  { fur: '#f9f4ee', spot: '#aab0c2', blush: .34, spots: [] },
  { fur: '#f3efeb', spot: '#9aa2b8', blush: .36, spots: [[1.75, 1.2, .13], [2.6, 1.05, .11], [1.0, 1.05, .1], [3.1, 1.3, .14], [2.2, .7, .12], [1.45, .72, .085], [.55, 1.22, .09], [3.5, .8, .1], [2.9, .55, .075], [4.2, 1.0, .12], [5.2, .9, .11], [1.9, .45, .065]] },
];
const seals = [new Seal(0, LOOKS[0]), new Seal(1, LOOKS[1])];
const fish = new Fish(); fish.build('iwashi');

const store = {
  get(k, d) { try { return localStorage.getItem('sealsnatch_' + k) || d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sealsnatch_' + k, v); } catch {} },
};
const opt = { mode: store.get('mode', 'cpu'), level: store.get('level', 'normal'), wins: +store.get('wins', '3'), fish: store.get('fish', 'iwashi') };

const G = {
  state: 'title', t: 0, round: 1, score: [0, 0], paused: false, vt: 0,
  signalAt: 0, readyAt: 0, presses: [null, null], foul: [false, false], winner: -1,
  tug: 0, tugT: 0, sudden: false, mashes: [0, 0], lastMash: [0, 0], cpuAt: 0, cpuFoulAt: 0, shake: 0, punch: new Spring(0, 2.2, .6),
  fishHome: V(0, 0, .8), pulse: [0, 0],
};
const clock = () => G.paused ? G.vt : performance.now();
const isCPU = p => opt.mode === 'cpu' && p === 1;
const pname = p => p === 0 ? '1P' : (opt.mode === 'cpu' ? 'CPU' : '2P');
const panOf = p => p === 0 ? -.5 : .5;
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 6.283);
let SEP = 2.6;

function go(state) { G.state = state; G.t = 0; document.body.dataset.state = state; }

function startMatch() {
  G.score = [0, 0]; G.round = 1; UI.scores(); UI.hideMenus(); startRound();
}
function startRound() {
  const keys = Object.keys(FISH_TYPES);
  fish.build(opt.fish === 'random' ? (Math.random() < .5 ? 'iwashi' : keys[1 + (Math.random() * 3 | 0)]) : opt.fish);
  G.presses = [null, null]; G.foul = [false, false]; G.winner = -1; G.tug = 0; G.sudden = false; G.mashes = [0, 0];
  fish.group.position.set(0, 3.2, G.fishHome.z); fish.vy = 0; fish.landed = 0;
  for (const s of seals) s.setMood('idle');
  UI.round(); UI.big(null); UI.sub(''); UI.gauge(false); UI.times([null, null]);
  go('intro');
}
function arm(delay) {       // READY… → ランダムな間のあと SNATCH!
  G.presses = [null, null]; G.foul = [false, false];
  G.signalAt = 0; G.readyAt = clock();
  const wait = delay ?? rand(1.3, 3.9);
  G.waitMs = wait * 1000;
  UI.big('ready'); UI.sub(''); Snd.play('ready'); Snd.setDuck(.3);
  for (const s of seals) s.setMood('ready');
  G.cpuFoulAt = opt.mode === 'cpu' && Math.random() < CPU[opt.level].foul ? G.readyAt + rand(.5, 1) * G.waitMs : 0;
  go('ready');
}
function signal() {
  G.signalAt = clock();
  UI.big('snatch'); Snd.play('snatch'); G.shake = .5;
  const c = CPU[opt.level];
  G.cpuAt = opt.mode === 'cpu' ? G.signalAt + Math.max(G.foul[1] ? FOUL_MS : 0, clamp(c.r + gauss() * c.sd, .18, .8) * 1000) : 0;
  go('snatch');
}
function falseStart(p) {
  if (G.foul[p]) return;
  G.foul[p] = true; seals[p].setMood('foul'); seals[p].kick(1); Snd.play('foul', panOf(p));
  if (G.foul[0] && G.foul[1]) { UI.big(null); UI.sub('ふたりとも おてつき！ やりなおし'); G.redoAt = 1.4; for (const s of seals) s.setMood('idle'); go('redo'); return; }
  UI.sub(`${pname(p)} おてつき！ 合図のあと ${FOUL_MS / 1000}秒 うごけない`);
}

/* ボタン入力。t はイベントが起きた時刻（ms） */
function press(p, t = clock()) {
  if (G.state === 'ready') { falseStart(p); return; }
  if (G.state === 'snatch') {
    if (t < G.signalAt) { falseStart(p); return; }
    if (G.presses[p] !== null) return;
    if (G.foul[p] && t - G.signalAt < FOUL_MS) return;
    G.presses[p] = t;
    seals[p].setMood('lunge'); seals[p].kick(.5); Snd.play('lunge', panOf(p));
    return;
  }
  if (G.state === 'tug' && G.t > .55) {
    if (t - G.lastMash[p] < 55) return;            // 1秒に18回まで
    G.lastMash[p] = t; G.mashes[p]++;
    const dir = p === 0 ? -1 : 1;
    G.tug += dir * .085; G.pulse[p] = 1;
    seals[p].kick(.3); Snd.play('pull', panOf(p)); UI.tap(p);
    if (G.sudden) finishTug(p);
  }
}

function resolveSnatch() {
  const [a, b] = G.presses;
  const times = G.presses.map(t => t === null ? null : (t - G.signalAt) / 1000);
  UI.times(times);
  if (a !== null && b !== null && Math.abs(a - b) <= SIMUL_MS) {
    UI.big('tug'); UI.sub('れんだ！ れんだ！'); UI.gauge(true, 0);
    G.tugT = 7; G.tug = 0; G.lastMash = [0, 0]; G.pulse = [0, 0];
    G.cpuMashAt = clock() + 750;
    for (const s of seals) { s.setMood('tug'); s.kick(1); }
    Snd.play('paku', 0); UI.flash(); G.punch.v += 3;
    go('tug'); return;
  }
  const w = a === null ? 1 : b === null ? 0 : (a < b ? 0 : 1);
  G.winner = w; seals[w].setMood('grab'); seals[1 - w].setMood('miss');
  UI.times(times, w);
  go('grab');
}
function finishTug(w) {
  G.winner = w; UI.gauge(false);
  seals[w].setMood('grab'); seals[1 - w].setMood('miss');
  seals[w].kick(1.2); seals[1 - w].kick(1.4);
  G.shake = .8; Snd.play('slide', panOf(1 - w));
  win(w, true);
}
function win(w, fromTug) {
  G.score[w]++; UI.scores(w);
  UI.big('win', pname(w)); UI.sub(fromTug ? `ひっぱりあい ${G.mashes[0]} 回 ／ ${G.mashes[1]} 回` : `はんのう ${((G.presses[w] - G.signalAt) / 1000).toFixed(3)} 秒`);
  seals[w].setMood('win'); seals[1 - w].setMood('lose');
  Snd.play('win', panOf(w)); Snd.play('lose', panOf(1 - w)); setTimeout(() => Snd.play('kyu', panOf(w)), 380);
  Snd.setDuck(.6); G.punch.v += 2.2;
  go('result');
}

/* ---------- 毎フレーム ---------- */
function update(dt) {
  G.t += dt;
  const now = clock();
  iceMat.uniforms.uTime.value += dt;
  if (G.state === 'intro') {
    if (G.t > .9 && fish.landed) arm();
  } else if (G.state === 'ready') {
    if (G.cpuFoulAt && now >= G.cpuFoulAt) { G.cpuFoulAt = 0; falseStart(1); }
    if (G.state === 'ready' && now - G.readyAt >= G.waitMs) signal();
  } else if (G.state === 'redo') {
    if (G.t > G.redoAt) arm();
  } else if (G.state === 'snatch') {
    if (G.cpuAt && now >= G.cpuAt) { const t = G.cpuAt; G.cpuAt = 0; press(1, t); }
    const ts = G.presses.filter(t => t !== null);
    if (ts.length === 2 ? now - Math.min(...ts) > 130 : ts.length === 1 && now - ts[0] > 150) resolveSnatch();
    else if (!ts.length && G.t > 4) { UI.big(null); UI.sub('どっちも ねぼう？ やりなおし'); G.redoAt = 1.4; for (const s of seals) s.setMood('idle'); go('redo'); }
  } else if (G.state === 'grab') {
    if (G.t > .12) { Snd.play('paku', panOf(G.winner)); UI.flash(); G.shake = .55; fish.hop = 1; seals[G.winner].kick(.9); win(G.winner, false); }
  } else if (G.state === 'tug') {
    if (G.t > .55) {
      if (!G.sudden) G.tugT -= dt;
      if (opt.mode === 'cpu' && now >= G.cpuMashAt) { G.cpuMashAt = now + 1000 / CPU[opt.level].mash * rand(.7, 1.3); press(1, now); }
    }
    if (G.state === 'tug') {
      for (const i of [0, 1]) G.pulse[i] *= Math.exp(-dt * 9);
      UI.gauge(true, G.tug, G.tugT, G.sudden);
      if (Math.abs(G.tug) >= 1) finishTug(G.tug < 0 ? 0 : 1);
      else if (G.tugT <= 0 && !G.sudden) {
        if (Math.abs(G.tug) > .03) finishTug(G.tug < 0 ? 0 : 1);
        else { G.sudden = true; UI.sub('互角！ つぎの一回で きまる'); }
      }
    }
  } else if (G.state === 'result') {
    if (G.t > 3.1) {
      if (G.score[G.winner] >= opt.wins) { go('matchend'); UI.matchEnd(G.winner); Snd.play('match'); }
      else { G.round++; startRound(); }
    }
  }
  for (const i of [0, 1]) updateSeal(i, dt);
  updateFish(dt);
  Fx.update(dt);
  updateCamera(dt);
}

/* 状態ごとの姿勢 */
function updateSeal(i, dt) {
  const s = seals[i], m = s.moodT, st = G.state;
  s.homeX = i ? SEP : -SEP;
  const t = s.t;
  const o = { x: 0, lift: 0, lean: Math.sin(t * .9 + i * 2) * .012, sx: 1, sy: 1, flip: 0, mouth: .5, eyes: 'open', brows: 'angry', lips: 'open' };
  const grabX = SEP - 1.17, tugX = SEP - 1.17 - fish.len * .43;
  switch (s.mood) {
    case 'ready': {        // 身を低くして、じりじり
      const k = smooth(0, .5, m);
      o.lean = .05 * k + Math.sin(t * 2.1) * .012; o.sy = 1 - .055 * k; o.sx = 1 + .02 * k; o.mouth = .4; o.x = .05 * k;
      if (Math.random() < dt * 1.4) s.kick(.09);
      break;
    }
    case 'foul': o.x = .22; o.lean = .16; o.sy = .9; o.eyes = 'shut'; o.brows = 'sad'; o.lips = 'sad'; if (m > .7) s.setMood(st === 'ready' || st === 'snatch' ? 'ready' : 'idle'); break;
    case 'lunge': case 'grab':
      o.x = grabX; o.sx = 1.11; o.sy = .89; o.lean = .13; o.flip = 1; o.mouth = 1.15; o.lift = m < .1 ? .16 : 0; break;
    case 'tug': {
      const pull = G.pulse[i];
      o.x = tugX - .12 * pull + G.tug * (i ? 1 : -1) * .75;
      o.lean = -.13 - .14 * pull + Math.sin(t * 9 + i * 3) * .035; o.sy = 1 + .04 * Math.sin(t * 13 + i) + pull * .07; o.sx = 1 - pull * .04;
      o.flip = .55; o.mouth = .85; o.eyes = pull > .45 ? 'shut' : 'open';
      s.wob = Math.max(s.wob, .34);
      break;
    }
    case 'win': {          // 魚をくわえて得意げ
      const k = smooth(.1, .5, m);
      o.x = lerp(G.winnerX ?? 0, .15, k); o.lean = -.17 * k; o.sy = 1 + .06 * k + Math.max(0, Math.sin(m * 9)) * .05 * (m < 2.2 ? 1 : .3);
      o.lift = Math.max(0, Math.sin(m * 9)) * .09 * (m > .35 && m < 1.8 ? 1 : 0); o.mouth = .9; o.eyes = 'happy'; o.brows = 'none'; o.flip = .25;
      break;
    }
    case 'miss': o.x = .15; o.sx = 1.04; o.mouth = .9; o.eyes = 'shock'; o.brows = 'none'; break;
    case 'lose':
      if (m < 1.1) { o.eyes = 'shock'; o.brows = 'none'; o.mouth = .8; o.lean = 0; }      // かたまる
      else if (m < 1.7) { o.brows = 'sad'; o.lips = 'sad'; o.lean = .04; }               // 相手の魚を見つめる
      else { o.sy = .7; o.sx = 1.13; o.lean = .02; o.eyes = 'shut'; o.brows = 'sad'; o.lips = 'sad'; o.flip = -.15; } // ぺたん
      if (m >= 1.7 && m - dt < 1.7) { s.kick(.8); Snd.play('posu', panOf(i)); }
      break;
    case 'champ': o.eyes = 'happy'; o.brows = 'none'; o.lift = Math.max(0, Math.sin(m * 7)) * .28; o.sy = 1 + Math.sin(m * 14) * .06; o.lean = -.1; o.mouth = .9; break;
    default: o.lean += Math.sin(t * .55 + i) * .018; o.mouth = .42;
  }
  s.update(dt, o);
}
const _m = V(0, 0, 0), _m2 = V(0, 0, 0), _to = V(0, 0, 0);
function updateFish(dt) {
  const f = fish.group, t = G.t;
  fish.hop = (fish.hop || 0) * Math.exp(-dt * 4);
  let bend = 0, wag = 0, rz = 0, ry = 0, flip = false;
  const w = G.winner, s = G.state;
  if (s === 'tug') {
    seals[0].mouthWorld(_m); seals[1].mouthWorld(_m2);
    _to.addVectors(_m, _m2).multiplyScalar(.5);
    const k = smooth(0, .2, t);
    f.position.lerp(_to.set(_to.x, _to.y + .02, _to.z), k);
    rz = Math.atan2(_m2.y - _m.y, _m2.x - _m.x) + Math.sin(t * 17) * .09;
    bend = -.06 + Math.sin(t * 23) * .035; wag = .16; fish.inner.rotation.x = Math.sin(t * 29) * .12;
  } else if ((s === 'result' || s === 'matchend') && w >= 0) {
    seals[w].mouthWorld(_m);
    _to.set(_m.x + (w ? -.1 : .1), _m.y - .12, _m.z);
    /* 画面上の位置は変えずに手前へ出して、魚が体に埋まらないようにする */
    const zf = Math.max(_to.z + .2, 1.42);
    const zk = (camera.position.z - zf) / (camera.position.z - _to.z);   // 先に比を出す（sub すると _to が変わる）
    _to.sub(camera.position).multiplyScalar(zk).add(camera.position);
    const k = smooth(0, .25, t);
    f.position.lerp(_to, k < 1 ? Math.max(.35, k) : 1);
    ry = (w ? 1 : -1) * .3; rz = Math.sin(t * 15) * .1 * Math.exp(-t * 1.3) + (w ? -.08 : .08);
    flip = w === 1; bend = -.05 - .03 * Math.sin(t * 8) * Math.exp(-t); wag = .1 * Math.exp(-t * .8); fish.inner.rotation.x = 0;
  } else if (s === 'grab' || (s === 'snatch' && G.presses.filter(x => x !== null).length === 1)) {
    const who = s === 'grab' ? w : (G.presses[0] !== null ? 0 : 1);
    seals[who].mouthWorld(_m);
    const near = smooth(.75, .15, Math.abs(_m.x));
    _to.set(0, fish.rest, G.fishHome.z).lerp(_m.set(_m.x, _m.y - .07, _m.z + .2), near);
    f.position.lerp(_to, .6); rz = near * (who ? -.12 : .12); wag = .08 * near;
  } else {
    fish.inner.rotation.x = 0;
    if (s === 'intro' || s === 'title' && !fish.landed) {
      fish.vy = (fish.vy || 0) - 14 * dt; f.position.y += fish.vy * dt;
      if (f.position.y <= fish.rest) {
        f.position.y = fish.rest;
        if (fish.vy < -1.2) { fish.vy *= -.32; Snd.play('posu', 0); } else { fish.vy = 0; fish.landed = 1; }
      }
      rz = f.position.y > fish.rest + .05 ? Math.sin(t * 11) * .22 : 0; wag = fish.landed ? .02 : .13;
    } else {
      f.position.set(0, fish.rest, G.fishHome.z);
      const tw = Math.max(0, Math.sin(t * 2.2 - 1)) ** 12;   // ときどき ぴちっ
      wag = tw * .09; f.position.y += tw * .07; rz = tw * .06;
    }
  }
  f.position.y += fish.hop * Math.abs(Math.sin(t * 24)) * .12;
  f.rotation.set(0, ry, rz);
  fish.inner.rotation.y = flip ? Math.PI : 0;
  fish.flex(bend, wag, t * 14 + performance.now() * .002);
  fish.blob.position.set(f.position.x, .008, f.position.z);
  fish.blob.material.opacity = clamp(1 - (f.position.y - fish.rest) * 1.2, .1, .9);
}

/* ---------- カメラ：固定。2匹と魚がいつも画面に入る ---------- */
let baseD = 12.2;
function fit() {
  const w = innerWidth, h = innerHeight, asp = w / h;
  /* 大きな画面では描く点の数に上限（早押しなので 60fps を優先） */
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LITE ? 1.7 : 2, Math.max(1, Math.sqrt(2.4e6 / (w * h)))));
  renderer.setSize(w, h, false);
  camera.aspect = asp;
  SEP = asp < .8 ? 2.0 : 2.6;
  const halfW = SEP + (asp < .8 ? 1.6 : 1.95);
  if (asp >= 1.3) {
    camera.fov = 24; baseD = Math.max(12.2, halfW / (Math.tan(12 * Math.PI / 180) * asp));
  } else {
    baseD = 14;
    camera.fov = 2 * Math.atan(halfW / baseD / asp) * 180 / Math.PI;
  }
  applyHorizon();
  const pr = renderer.getPixelRatio();
  reflRT.setSize(Math.max(2, w * pr * .5 | 0), Math.max(2, h * pr * .5 | 0));
}
/* 地平線の高さ。タイトルではメニューに隠れないよう、アザラシを上へ */
let horizon = .47;
const wantHorizon = () => {
  const asp = innerWidth / innerHeight;
  if (G.state === 'title') return asp >= 1.3 ? .35 : asp >= .8 ? .38 : .4;
  return asp >= 1.3 ? .47 : asp >= .8 ? .46 : .5;
};
function applyHorizon() {
  const w = innerWidth, h = innerHeight;
  camera.setViewOffset(w, h, 0, (.5 - horizon) * h, w, h);
  camera.updateProjectionMatrix();
}
function updateCamera(dt) {
  const hz = wantHorizon();
  if (Math.abs(hz - horizon) > 5e-4) { horizon = damp(horizon, hz, 7, dt); applyHorizon(); }
  G.punch.step(dt); G.shake *= Math.exp(-dt * 7);
  const tall = camera.aspect < .8;
  const zoom = 1 - clamp(G.punch.x, -.3, 1) * .045;
  const sh = G.shake * .05, t = performance.now() * .06;
  camera.position.set(Math.sin(t) * sh, (tall ? 1.35 : 1.12) + Math.cos(t * 1.3) * sh, baseD * zoom);
  camera.lookAt(camera.position.x, camera.position.y, 0);
  camera.updateMatrixWorld();
}
addEventListener('resize', fit);
