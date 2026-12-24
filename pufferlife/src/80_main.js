/* ================= 画面・カメラ・操作 ================= */
const $ = s => document.querySelector(s);
let light = store.get('light', 'cycle');
let quality = store.get('quality', 'auto'), autoLevel = LITE ? 'mid' : 'high';
const qNow = () => QUALITY[quality === 'auto' ? autoLevel : quality];
const view = { w: 1, h: 1, vtan: Math.tan(16 * Math.PI / 180) };
function resize() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), c = qNow();
  const pr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(c.px / (w * h)));
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  view.w = w; view.h = h;
  const aspect = w / h;
  view.vtan = aspect >= 1.776 ? .2867 : Math.min(.2867 * 1.776 / aspect, .46);   // 縦長では上下を広げて、横が切れすぎないようにする
  camera.aspect = aspect; camera.fov = 2 * Math.atan(view.vtan) * 180 / Math.PI; camera.updateProjectionMatrix();
  const bw = Math.round(w * pr), bh = Math.round(h * pr);
  Post.resize(bw, bh, c);
  U.uPx.value = bh / (2 * view.vtan);
}

/* ---- カメラ：いつもなめらかに追いかける ---- */
const portrait = () => innerWidth / innerHeight < 1;
const HOME = () => portrait() ? { yaw: 0, pitch: .04, dist: 11.4, t: V3(0, 2.15, 0) } : { yaw: 0, pitch: 0, dist: 9, t: V3(0, 1.9, 0) };
const VIEWS = {
  home: HOME,
  all: () => ({ yaw: .34, pitch: .25, dist: portrait() ? 46 : 30, t: V3(0, 2.4, .6) }),
  low: () => ({ yaw: -.12, pitch: -.045, dist: 8.4, t: V3(.3, .95, -.4) }),
  top: () => ({ yaw: 0, pitch: 1.12, dist: 17, t: V3(0, .6, -.6) }),
};
const cam = { yaw: 0, pitch: 0, dist: 9, t: V3(0, 1.9, 0), yawT: 0, pitchT: 0, distT: 9, tT: V3(0, 1.9, 0), focus: null, auto: false, autoT: 0, k: 3.2 };
function goView(v, snap) {
  const o = VIEWS[v](); cam.focus = null;
  cam.yawT = cam.yaw + wrapA(o.yaw - cam.yaw); cam.pitchT = o.pitch; cam.distT = o.dist; cam.tT.copy(o.t); cam.k = 2.2;
  if (snap) { cam.yaw = o.yaw; cam.pitch = o.pitch; cam.dist = o.dist; cam.t.copy(o.t); }
}
const minDist = () => cam.focus ? cam.focus.size * 3 : 2.6;
/* カメラから a までを、ほかの子や流木がどれだけふさいでいるか */
const _s = V3(), _q = V3(), _c = V3();
function blocked(a, yaw, pitch, dist) {
  const cp = Math.cos(pitch);
  _c.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp).multiplyScalar(dist).add(a.pos);
  _c.x = clamp(_c.x, TANK.x0 + .5, TANK.x1 - .5); _c.z = clamp(_c.z, TANK.z0 + .5, TANK.z1 - .6); _c.y = clamp(_c.y, floorHeight(_c.x, _c.z) + .42, TANK.H - .35);
  _s.subVectors(a.pos, _c); const L = _s.length(); _s.multiplyScalar(1 / L);
  let score = L < dist * .7 ? (1 - L / dist) * 3 : 0;
  const test = (p, r, w) => { _q.subVectors(p, _c); const t = _q.dot(_s); if (t < -r || t > L - a.radius * .6) return; const d = _q.addScaledVector(_s, -t).length(), m = r + a.size * .45; if (d < m) score += w * (1 - d / m) * 2; };
  for (const o of AXOS) if (o !== a) test(o.pos, o.radius, 1);
  for (const w of WOOD_BALLS) test(w.p, w.r, .5);
  for (const k of ROCKS) test(_q.set(...k.c).clone(), Math.min(k.r[0], k.r[1]) * .8, .5);
  return score;
}
function clearShot(a, yaw, pitch, dist) {
  let best = [yaw, pitch], bs = 1e9;
  for (const dy of [0, .4, -.4, .8, -.8, 1.25, -1.25]) for (const dp of [0, .28, .55]) {
    const s = blocked(a, yaw + dy, pitch + dp, dist) + Math.abs(dy) * .25 + dp * .5;
    if (s < bs) { bs = s; best = [yaw + dy, pitch + dp]; }
  }
  return best;
}
function focusOn(a, o = {}) {
  cam.focus = a; cam.k = 2.4; cam.face = rand(-.35, .35);
  const yaw = o.yaw ?? clamp(wrapA(a.yaw), -1.2, 1.2) + rand(-.35, .35);
  const pitch = o.pitch ?? rand(.04, .2), dist = o.dist ?? a.size * (portrait() ? 8.2 : 6.2);
  const [y2, p2] = clearShot(a, yaw, pitch, dist);
  if (cam.face !== null) cam.face += y2 - yaw;
  cam.yawT = cam.yaw + wrapA(y2 - cam.yaw); cam.pitchT = p2; cam.distT = dist; cam.checkT = 2;
}
const _p = V3(), _off = V3();
let wasFar = false;
function placeCamera(dt) {
  if (cam.focus) {
    cam.tT.copy(cam.focus.pos).y += cam.focus.size * .08;
    if (cam.face !== null) cam.yawT += wrapA(clamp(wrapA(cam.focus.yaw), -1.35, 1.35) + cam.face - cam.yawT) * (1 - Math.exp(-.45 * dt));
  }
  /* ふさがれたら、見える角度へゆっくりまわる */
  if (cam.focus && cam.face !== null && (cam.checkT -= dt) < 0) {
    cam.checkT = 1.5;
    if (blocked(cam.focus, cam.yawT, cam.pitchT, cam.distT) > .8) {
      const base = clamp(wrapA(cam.focus.yaw), -1.35, 1.35), [y2, p2] = clearShot(cam.focus, base, .08, cam.distT);
      cam.face = y2 - base; cam.pitchT = p2;
    }
  }
  const k = 1 - Math.exp(-cam.k * dt);
  cam.yaw = lerp(cam.yaw, cam.yawT, k); cam.pitch = lerp(cam.pitch, cam.pitchT, k); cam.dist = lerp(cam.dist, cam.distT, k); cam.t.lerp(cam.tT, 1 - Math.exp(-cam.k * .9 * dt));
  cam.k = damp(cam.k, 5, .6, dt);
  const cp = Math.cos(cam.pitch);
  _off.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp).multiplyScalar(cam.dist);
  _p.copy(cam.t).add(_off);
  /* ガラスには埋もれない：近いときは水槽の中、遠いときは外 */
  const box = { x0: TANK.x0 + .5, x1: TANK.x1 - .5, z0: TANK.z0 + .5, z1: TANK.z1 - .6, y1: TANK.H - .35 };
  let s = 1;
  const cut = (o, d, lo, hi) => d > 1e-5 ? (hi - o) / d : d < -1e-5 ? (lo - o) / d : 1e9;
  const tx = cut(cam.t.x, _off.x, box.x0, box.x1), ty = cut(cam.t.y, _off.y, -50, box.y1), tz = cut(cam.t.z, _off.z, box.z0, box.z1);
  const tmin = Math.min(tx, ty, tz);
  if (cam.distT <= 14) s = clamp(tmin, .1, 1);
  else {
    /* 外に出るとき：ガラス面のすぐそばは通り抜ける */
    const inside = _p.x > box.x0 && _p.x < box.x1 && _p.z > box.z0 && _p.z < box.z1 && _p.y < box.y1;
    const near = !inside && tmin < 1 && (1 - tmin) * cam.dist < 1.2;
    if (near) s = tmin + 1.2 / cam.dist;
  }
  camera.position.copy(cam.t).addScaledVector(_off, s);
  const p = camera.position, within = p.x > TANK.x0 && p.x < TANK.x1 && p.z > TANK.z0 && p.z < TANK.z1;
  if (within && p.y < TANK.H) {
    p.y = Math.max(p.y, floorHeight(p.x, p.z) + .42);
    for (const w of WOOD_BALLS) { _off.subVectors(p, w.p); const l = _off.length(), m = w.r + .55; if (l < m && l > 1e-4) p.addScaledVector(_off, (m - l) / l); }
    for (const a of AXOS) { _off.subVectors(p, a.pos); const l = _off.length(), m = a.radius * 1.5 + .25; if (l < m && l > 1e-4) p.addScaledVector(_off, (m - l) / l); }
  }
  camera.lookAt(cam.t);
  for (const a of AXOS) {
    let g = 0;
    if (cam.focus && a !== cam.focus) {
      _s.subVectors(cam.focus.pos, p); const L = _s.length(); _s.multiplyScalar(1 / L);
      _q.subVectors(a.pos, p); const t = _q.dot(_s);
      if (t > 0 && t < L - cam.focus.radius * .5) {
        const d = _q.addScaledVector(_s, -t).length();
        g = .92 * smooth(1.45, .95, d / (a.radius + cam.focus.radius * .75 * t / L));
      }
    }
    a.me.value = damp(a.me.value, g, 5, dt);
  }
  const f = cam.focus, see = U.uCut.value;
  if (f) see.set(f.pos.x, f.pos.y, f.pos.z, damp(see.w, f.size * 1.25, 4, dt)); else see.w = damp(see.w, 0, 4, dt);
  outside.visible = !(within && p.y < TANK.H + .2);
  surfaceMat.depthWrite = p.y < TANK.H;
  const far = outside.visible && cam.dist > 22;
  if (far !== wasFar) { wasFar = far; document.body.classList.toggle('dim', far); }
  Post.P.uFocus.value = damp(Post.P.uFocus.value, p.distanceTo(cam.t) + (cam.focus ? -cam.focus.size * .5 : .6), 5, dt);
}

/* ---- おまかせ：ときどき、見る場所を変える ---- */
let lastShot = '';
function autoShot() {
  const kind = pick(['friend', 'friend', 'face', 'through', 'layout', 'low', 'pair', 'home'].filter(k => k !== lastShot)); lastShot = kind;
  const a = pick(AXOS.filter(x => x !== cam.focus));
  cam.autoT = rand(14, 22);
  if (kind === 'friend') focusOn(a);
  else if (kind === 'face') focusOn(a, { dist: a.size * (portrait() ? 5 : 3.8), yaw: clamp(wrapA(a.yaw), -1.3, 1.3) + rand(-.3, .3), pitch: rand(0, .15) });
  else if (kind === 'pair') { const b = AXOS.find(x => x.b.friend && ['pair', 'approach', 'follow'].includes(x.b.state)) || a; focusOn(b, { dist: b.size * (portrait() ? 9 : 7) }); }
  else if (kind === 'through') { focusOn(a, { yaw: pick([-1, 1]) * rand(.8, 1.15), dist: 8.5, pitch: rand(.03, .14) }); }
  else if (kind === 'layout') { cam.focus = null; cam.yawT = cam.yaw + wrapA(rand(-.45, .45) - cam.yaw); cam.pitchT = rand(.12, .32); cam.distT = portrait() ? 13 : 12.5; cam.tT.set(0, 1.5, -1); }
  else goView(kind);
  cam.k = 1.1; showCap();
}
function setMode(m) {
  cam.auto = m === 'auto';
  $('#mAuto').classList.toggle('on', cam.auto); $('#mFree').classList.toggle('on', !cam.auto); $('#bAuto').classList.toggle('on', cam.auto);
  if (cam.auto) autoShot();
}

/* ---- 名前札 ---- */
const STATE_TEXT = { peek: 'そこを見にいく', look: 'じーっと底を見る', zig: 'ぴゅっ', float: 'ぷかぷか', swim: 'すいすい', turn: 'ゆっくり向きを変える', wiggle: 'もぞもぞ', sink: 'しずんでいく', rise: 'うかんでいく', rest: 'ごろん', sleep: 'おひるね', approach: 'ともだちのところへ', follow: 'ついていく', pair: 'ならんでいる', hide: 'かくれんぼ', gaze: 'ぼんやり' };
const stateText = a => a.puffed ? (a.puff.phase === 'deflate' ? 'しゅるる…' : a.puff.phase === 'settle' ? 'ぽよん' : 'ぷくーーーっ') : a.b.state === 'sleep' && !a.sleeping ? 'ねむそう' : STATE_TEXT[a.b.state] || '';
let capA = null, capT = 0;
function showCap(who) {
  const a = who || cam.focus; capA = a; const el = $('#cap');
  if (!a) { el.style.opacity = 0; el.style.pointerEvents = 'none'; return; }
  el.querySelector('b').textContent = a.name; el.querySelector('small').textContent = `${a.def.kind}・${a.def.note}`; el.querySelector('span').textContent = stateText(a);
  el.style.opacity = 1; el.style.pointerEvents = 'auto'; capT = 7;
}

/* ---- 操作 ---- */
let idleT = 6;
function wake() { idleT = 7; document.body.classList.remove('idle'); }
const sheets = ['#list', '#set'];
const closeSheets = () => sheets.forEach(s => $(s).classList.remove('open'));
const userMove = () => { if (cam.auto) setMode('free'); };
function orbit(dx, dy) { userMove(); cam.k = 7; cam.face = null; cam.yawT -= dx * .0056; cam.pitchT = clamp(cam.pitchT + dy * .0042, -.1, 1.25); }
const zoomBy = k => { userMove(); cam.k = 6; cam.distT = clamp(cam.distT * k, minDist(), portrait() ? 58 : 44); };
/* 見えている形（ふくらみ込み）に合わせて当たりを見る */
function pickAxo(x, y) {
  const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / view.w * 2 - 1, -(y / view.h) * 2 + 1), camera);
  let best = null, bd = 1e9; const s = new THREE.Sphere(), hit = V3(), slack = TOUCH ? 1.1 : 1.02;
  for (const a of AXOS) {
    s.set(a.pos, a.radius * slack);
    if (ray.ray.intersectSphere(s, hit)) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = a; } }
  }
  return best;
}
/* タップ：その子だけがふくらむ。ふくらんでいる間は何もしない */
let hintDone = false;
function tapFish(a) {
  if (!hintDone) { hintDone = true; $('#hint').style.opacity = 0; }
  if (!a.tap()) return false;
  const p = a.pos.clone().project(camera);
  Snd.tap(p.x * .6);
  showCap(a);
  return true;
}
const ptr = new Map(); let downAt = null, pinch = 0;
const el = renderer.domElement;
el.addEventListener('pointerdown', e => {
  Snd.start(); wake(); closeSheets(); el.setPointerCapture(e.pointerId);
  ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  downAt = ptr.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 } : null;
  pinch = 0; el.classList.add('drag');
});
el.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; wake();
  if (ptr.size === 1) { if (downAt) downAt.moved += Math.abs(dx) + Math.abs(dy); if (!downAt || downAt.moved > 6) orbit(dx, dy); }
  else if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch && d) zoomBy(pinch / d); pinch = d; }
});
const up = e => {
  if (!ptr.delete(e.pointerId)) return; pinch = 0;
  if (!ptr.size) el.classList.remove('drag');
  if (downAt && e.type === 'pointerup' && downAt.moved < 10 && performance.now() - downAt.t < 500) {
    document.body.classList.remove('noui');
    const a = pickAxo(e.clientX, e.clientY);
    if (a) { userMove(); tapFish(a); }
  }
  downAt = null;
};
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
el.addEventListener('wheel', e => { e.preventDefault(); wake(); Snd.start(); zoomBy(Math.exp(clamp(e.deltaY, -200, 200) * .0016)); }, { passive: false });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; wake();
  if (e.key === 'ArrowLeft') orbit(30, 0); else if (e.key === 'ArrowRight') orbit(-30, 0);
  else if (e.key === 'ArrowUp') orbit(0, 30); else if (e.key === 'ArrowDown') orbit(0, -30);
  else if (e.key === '+' || e.key === ';') zoomBy(.85); else if (e.key === '-') zoomBy(1.18);
  else if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('noui');
  else if (e.key === 'r' || e.key === 'R') goView('home');
});

/* ---- ボタン ---- */
function buildUI() {
  const list = $('#list');
  AXOS.forEach(a => {
    const b = document.createElement('button');
    b.innerHTML = `<i style="background:rgb(${a.def.top})"></i><span><b>${a.name}</b><small>${a.def.kind}・${a.def.note}</small></span><em></em>`;
    b.onclick = () => { userMove(); focusOn(a); showCap(); closeSheets(); };
    list.appendChild(b);
  });
  const toggle = id => { const open = !$(id).classList.contains('open'); closeSheets(); $(id).classList.toggle('open', open); };
  const view_ = v => { userMove(); goView(v); showCap(); closeSheets(); };
  $('#bHome').onclick = () => view_('home'); $('#bAll').onclick = () => view_('all');
  $('#bNext').onclick = () => { userMove(); closeSheets(); focusOn(AXOS[(AXOS.indexOf(cam.focus) + 1) % AXOS.length]); showCap(); };
  $('#cap').onclick = () => { if (capA) { userMove(); if (cam.focus === capA) focusOn(capA, { dist: capA.size * (portrait() ? 5 : 3.8), yaw: clamp(wrapA(capA.yaw), -1.3, 1.3), pitch: .06 }); else focusOn(capA); showCap(); } };
  $('#bList').onclick = () => toggle('#list'); $('#bSet').onclick = () => toggle('#set');
  $('#bAuto').onclick = () => { closeSheets(); setMode(cam.auto ? 'free' : 'auto'); };
  $('#mAuto').onclick = () => setMode('auto'); $('#mFree').onclick = () => setMode('free');
  document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => view_(b.dataset.v));
  const bs = $('#bSound'); bs.classList.toggle('on', Snd.on);
  bs.onclick = () => { Snd.toggle(); bs.classList.toggle('on', Snd.on); };
  for (const [id, key] of [['#vBgm', 'bgm'], ['#vSe', 'se']]) { const r = $(id); r.value = Snd[key] * 100; r.oninput = () => { Snd[key] = r.value / 100; Snd.start(); Snd.apply(); }; }
  document.querySelectorAll('[data-l]').forEach(b => { b.classList.toggle('on', b.dataset.l === light); b.onclick = () => { light = b.dataset.l; store.set('light', light); document.querySelectorAll('[data-l]').forEach(o => o.classList.toggle('on', o === b)); }; });
  document.querySelectorAll('[data-q]').forEach(b => { b.classList.toggle('on', b.dataset.q === quality); b.onclick = () => { quality = b.dataset.q; store.set('quality', quality); document.querySelectorAll('[data-q]').forEach(o => o.classList.toggle('on', o === b)); resize(); }; });
  document.querySelectorAll('#bar button, .sheet').forEach(n => n.addEventListener('pointerdown', () => { Snd.start(); wake(); }));
}

/* ---- はじまり：原画とおなじ場所・向き ---- */
function place(a) {
  const d = a.def, [u, v, depth] = d.pix, p = portrait() ? V3(...d.tall) : fromPix(u, v, depth);   // 縦持ちは、縦に並べる
  a.pos.copy(p); a.yaw = d.yaw; a.tired = rand(.1, .4);
  a.b = { state: 'float', time: 0, dur: rand(6, 18), goal: null, face: d.yaw, base: p.y, friend: null, phase: 0 };
  if (d.pose === 'puffed') a.startPuffed(9);
  a.animate(1 / 60, 0);
}

/* ---- 毎コマ ---- */
let T = 0, uiT = 0, hintT = 14;
function simulate(dt) {
  T += dt; U.uTime.value = T;
  for (const a of AXOS) brainStep(a, dt, T);
  if (hintT > 0 && (hintT -= dt) <= 0) $('#hint').style.opacity = 0;
  separate(dt); Events.step(dt);
  for (let i = 0; i < AXOS.length; i++) { const a = AXOS[i]; a.animate(dt, T); U.uBlob.value[i].set(a.pos.x, a.pos.y - a.belly * .6, a.pos.z, a.size * .95); }
  if (cam.auto && (cam.autoT -= dt) < 0) autoShot();
}
function lightStep(dt) {
  const red = Post.light(lightTarget(light, T), Math.min(1, dt * 1.2));
  document.body.classList.toggle('night', red < .72);
}
function draw(dt) { placeCamera(dt); lightStep(dt); causticPass(); Post.render(); }
function uiStep(dt) {
  if ((idleT -= dt) < 0) document.body.classList.add('idle');
  uiT -= dt; capT -= dt;
  if (capA && capT < 0) { $('#cap').style.opacity = 0; $('#cap').style.pointerEvents = 'none'; }
  if (uiT < 0) {
    uiT = .5;
    if (capA) $('#cap span').textContent = stateText(capA);
    if ($('#list').classList.contains('open')) $('#list').querySelectorAll('button').forEach((b, i) => { b.querySelector('em').textContent = stateText(AXOS[i]); b.classList.toggle('on', AXOS[i] === cam.focus); });
  }
}
/* 「自動」の画質：重い状態が続いたら、一段ずつ下げる */
let slow = 0, grace = 4;
function govern(ms, dt) {
  if (quality !== 'auto' || autoLevel === 'low') return;
  if ((grace -= dt) > 0) return;
  slow = ms > 26 ? slow + dt : Math.max(0, slow - dt * 2);
  if (slow > 2.5) { autoLevel = autoLevel === 'high' ? 'mid' : 'low'; slow = 0; grace = 3; resize(); }
}
let last = 0, running = true;
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  const raw = last ? Math.max(0, now - last) : 16; last = now;
  const dt = Math.min(raw / 1000, 1 / 20);
  simulate(dt); draw(dt); uiStep(dt); Snd.update(dt);
  if (raw < 500) govern(raw, dt);
}
function boot() {
  buildSharedGeo(); buildTank(); buildWoodBalls();
  DEFS.forEach((d, i) => AXOS.push(new Puffer(d, i)));
  AXOS.forEach(place);
  AXOS.forEach(a => {
    const pan = o => clamp(o.pos.clone().project(camera).x * .6, -.8, .8), near = o => clamp(9 / o.pos.distanceTo(camera.position), .25, 1.2);
    a.onPuff = o => Snd.puff(near(o), pan(o), o.size);
    a.onDeflate = o => Snd.deflate(near(o), pan(o), o.size);
    a.onSettle = o => { Snd.bubble(.5 * near(o), pan(o), o.size); start(o, 'float'); };
  });
  AXOS.forEach(a => a.onGape = o => { const p = o.pos.clone().project(camera); if (Math.abs(p.x) < 1) Snd.bubble(.6 * clamp(8 / o.pos.distanceTo(camera.position), 0, 1), p.x * .7, o.size); });
  buildUI(); resize(); goView('home', true);
  Post.P.uFocus.value = 9;
  addEventListener('resize', () => { const was = view.w / view.h < 1; resize(); if (was !== portrait() && !cam.focus && !cam.auto) goView('home', true); });
  Post.light(lightTarget(light, 0), 1);
  draw(1 / 60);
  texReady.then(() => { if (!DEV) draw(1 / 60); $('#load').style.opacity = 0; });
  if (DEV) window.__dev = {
    ready: texReady, THREE, AXOS, cam, Events, U, TANK, camera, renderer, Post,
    stop() { running = false; }, go() { if (!running) { running = true; last = 0; requestAnimationFrame(frame); } },
    step(sec, dt = 1 / 30) { for (let i = 0; i < Math.round(sec / dt); i++) { simulate(dt); placeCamera(dt); uiStep(dt); } draw(dt); },
    sim(sec, dt = 1 / 30) { for (let i = 0; i < Math.round(sec / dt); i++) { simulate(dt); placeCamera(dt); } },
    draw, goView, focusOn, setMode, start, pickAxo, tapFish, resize,
    set quality(q) { quality = q; resize(); }, set light(v) { light = v; Post.light(lightTarget(v, T), 1); }, get quality() { return quality === 'auto' ? 'auto:' + autoLevel : quality; },
  };
  if (DEV) running = false; else requestAnimationFrame(frame);
}
requestAnimationFrame(() => setTimeout(boot, 30));
