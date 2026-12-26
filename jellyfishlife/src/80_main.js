/* ================= 画面・カメラ・操作 ================= */
const $ = s => document.querySelector(s);
let light = store.get('light', 'bright');
let quality = store.get('quality', 'auto'), autoLevel = LITE ? 'mid' : 'high';
let count = clamp(store.get('count', 9), 6, 12);
let mode = 'title';
const qNow = () => QUALITY[quality === 'auto' ? autoLevel : quality];
const view = { w: 1, h: 1, vtan: Math.tan(16 * Math.PI / 180), htan: .5 };
const portrait = () => innerWidth / innerHeight < 1;
function resize() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), c = qNow();
  const pr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(c.px / (w * h)));
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  view.w = w; view.h = h;
  const aspect = w / h;
  view.vtan = aspect >= 1.776 ? .2867 : Math.min(.2867 * 1.776 / aspect, .46);   // 縦長では上下を広げて、横が切れすぎないようにする
  view.htan = view.vtan * aspect;
  LIM.x = clamp(view.htan * 13, 3.2, 6.8);          // 画面の幅に合わせて、泳ぐ範囲を決める
  camera.aspect = aspect; camera.fov = 2 * Math.atan(view.vtan) * 180 / Math.PI; camera.updateProjectionMatrix();
  const bw = Math.round(w * pr), bh = Math.round(h * pr);
  Post.resize(bw, bh, c);
  U.uPx.value = bh / (2 * view.vtan);
}

/* ---- カメラ：いつもなめらかに追いかける ---- */
const HOME = () => portrait() ? { yaw: 0, pitch: 0, dist: 11.4, t: V3(0, 2.2, 0) } : { yaw: 0, pitch: 0, dist: 9, t: V3(0, 1.9, 0) };
const VIEWS = {
  home: HOME,
  over: () => ({ yaw: .22, pitch: .62, dist: portrait() ? 25 : 19, t: V3(0, .9, -3) }),
  floor: () => ({ yaw: -.16, pitch: -.02, dist: portrait() ? 9.5 : 7.6, t: V3(0, .75, -2) }),
  far: () => ({ yaw: .55, pitch: .13, dist: portrait() ? 31 : 23, t: V3(0, 2.0, -3) }),
};
const cam = { yaw: 0, pitch: 0, dist: 9, t: V3(0, 1.9, 0), yawT: 0, pitchT: 0, distT: 9, tT: V3(0, 1.9, 0), focus: null, face: 0, auto: false, autoT: 0, k: 3, checkT: 2, turnT: 0 };
function goView(v, snap) {
  const o = VIEWS[v](); cam.focus = null;
  cam.yawT = cam.yaw + wrapA(o.yaw - cam.yaw); cam.pitchT = o.pitch; cam.distT = o.dist; cam.tT.copy(o.t); cam.k = 1.8;
  if (snap) { cam.yaw = cam.yawT = o.yaw; cam.pitch = o.pitch; cam.dist = o.dist; cam.t.copy(o.t); }
}
/* その角度から見たとき、ほかの子がどれだけ前をふさぐか */
const _s = V3(), _q = V3(), _c = V3(), _off = V3(), _p = V3();
function blocked(a, yaw, pitch, dist) {
  const cp = Math.cos(pitch);
  _c.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp).multiplyScalar(dist).add(a.pos);
  _c.y = Math.max(_c.y, floorHeight(_c.x, _c.z) + .4);
  _s.subVectors(a.pos, _c); const L = _s.length(); _s.multiplyScalar(1 / L);
  let score = L < dist * .8 ? (1 - L / dist) * 3 : 0;
  /* 画面の上で、追いかける子にどれだけ重なるか（近くの物ほど大きく映る） */
  const ra = a.radius * 1.2 / Math.max(L, .1);
  const test = (p, r, w) => { _q.subVectors(p, _c); const t = _q.dot(_s); if (t < .2 || t > L - a.radius * .7) return; const d = _q.addScaledVector(_s, -t).length() / t; const over = clamp((r / t + ra - d) / (2 * ra), 0, 1); score += w * over * 2; };
  for (const o of active()) if (o !== a) test(o.pos, o.radius * 1.1, 1);
  for (const k of ROCKS) if (!k.far) test(_p.fromArray(k.c), Math.min(k.r[0], k.r[1]) * .9, .6);
  for (const k of CORALS) test(_p.fromArray(k.p), k.r, .7);
  /* 砂の盛り上がりで、下半分が隠れないように */
  for (let i = 3; i < 10; i++) { _p.copy(_c).lerp(a.pos, i / 10); if (floorHeight(_p.x, _p.z) > _p.y - a.radius * .45 * i / 10) { score += .9; break; } }
  return score;
}
function clearShot(a, yaw, pitch, dist) {
  let best = [yaw, pitch], bs = 1e9;
  for (const dy of [0, .4, -.4, .8, -.8, 1.3, -1.3]) for (const dp of [0, .25, .5]) {
    const s = blocked(a, yaw + dy, pitch + dp, dist) + Math.abs(dy) * .25 + dp * .5;
    if (s < bs) { bs = s; best = [yaw + dy, pitch + dp]; }
  }
  return best;
}
function focusOn(a, o = {}) {
  cam.focus = a; cam.k = 2.1; cam.face = rand(-.3, .3);
  const yaw = o.yaw ?? clamp(wrapA(a.yaw), -1.3, 1.3) + cam.face;
  const pitch = o.pitch ?? rand(.06, .22), dist = o.dist ?? a.size * (portrait() ? 11.5 : 8.4);
  const [y2, p2] = clearShot(a, yaw, pitch, dist);
  cam.face += y2 - yaw;
  cam.yawT = cam.yaw + wrapA(y2 - cam.yaw); cam.pitchT = p2; cam.distT = dist; cam.checkT = 2.5; cam.turnT = .3;
}
/* 追いかけている子の手前に入った子は、ふわっと透ける */
function fadeBlockers(dt, f) {
  let L = 0, ra = 0;
  if (f && mode !== 'title') { _s.subVectors(f.pos, camera.position); L = _s.length(); _s.multiplyScalar(1 / Math.max(L, .1)); ra = f.radius / Math.max(L, .1); }
  for (const o of active()) {
    let want = 1;
    if (L && o !== f) { _q.subVectors(o.pos, camera.position); const t = _q.dot(_s); if (t < L - o.radius * .45 && t > -o.radius) { const d = _q.addScaledVector(_s, -t).length() / Math.max(t, .3); if (d < o.radius * 1.1 / Math.max(t, .3) + ra * .85) want = .16; } }
    const v = damp(o.fade ?? 1, want, 6, dt);
    if (Math.abs(v - (o.fade ?? 1)) > 1e-4) o.setFade(v > .995 ? 1 : v);
  }
}
function placeCamera(dt) {
  if (cam.focus && !cam.focus.on) cam.focus = null;
  const f = cam.focus;
  if (f) {
    cam.tT.copy(f.pos).y -= f.size * .35;
    /* 見ている子は、ときどきこちらへ向きなおる（後ろ姿のままにしない） */
    if (cam.face !== null && (cam.turnT -= dt) < 0) { cam.turnT = 1.5; if (['float', 'rest', 'sleep', 'dango', 'watch', 'look', 'cuddle', 'pair', 'jiggle'].includes(f.act) && Math.abs(wrapA(cam.yawT - f.yawT)) > .9) f.yawT = cam.yawT + rand(-.35, .35); }
    if (cam.face !== null) cam.yawT += wrapA(clamp(wrapA(f.yaw), -1.35, 1.35) + cam.face - cam.yawT) * (1 - Math.exp(-.35 * dt));
    if (cam.face !== null && (cam.checkT -= dt) < 0) {      // ふさがれたら、見える角度へゆっくりまわる
      cam.checkT = 2;
      if (blocked(f, cam.yawT, cam.pitchT, cam.distT) > .6) {
        const base = clamp(wrapA(f.yaw), -1.35, 1.35), [y2, p2] = clearShot(f, base, .12, cam.distT);
        cam.face = y2 - base; cam.pitchT = p2;
      }
    }
  }
  const k = 1 - Math.exp(-cam.k * dt);
  cam.yaw = lerp(cam.yaw, cam.yawT, k); cam.pitch = lerp(cam.pitch, cam.pitchT, k); cam.dist = lerp(cam.dist, cam.distT, k); cam.t.lerp(cam.tT, 1 - Math.exp(-cam.k * .9 * dt));
  cam.k = damp(cam.k, 5, .5, dt);
  const cp = Math.cos(cam.pitch);
  _off.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp).multiplyScalar(cam.dist);
  camera.position.copy(cam.t).add(_off);
  const p = camera.position;
  p.y = clamp(p.y, floorHeight(p.x, p.z) + .34, cam.dist > 18 ? 14 : SEA.top - .25);
  if (mode !== 'title') for (const a of active()) { _off.subVectors(p, a.pos); const l = _off.length(), m = a.radius * 1.7; if (l < m && l > 1e-4) p.addScaledVector(_off, (m - l) / l); }
  camera.lookAt(cam.t);
  fadeBlockers(dt, f);
  U.uFogS.value = 7.2 + Math.max(0, cam.dist - 8.5);      // 引いて見るときは、かすみも奥へ
  const fd = f ? p.distanceTo(f.pos) - f.radius * .4 : mode === 'title' ? (portrait() ? 6.6 : 6.1) : Math.max(3, p.distanceTo(cam.t) - .8);
  Post.P.uFocus.value = damp(Post.P.uFocus.value, fd, 5, dt);
}

/* ---- おまかせ：ときどき、見る場所を変える ---- */
let lastShot = '';
function autoShot() {
  const kind = pick(['friend', 'friend', 'face', 'dango', 'home', 'floor', 'over', 'social', 'far'].filter(k => k !== lastShot)); lastShot = kind;
  const L = active(), a = pick(L.filter(x => x !== cam.focus));
  cam.autoT = rand(14, 22);
  if (kind === 'dango' && Dango.list.length > 1) { cam.focus = null; cam.tT.copy(Dango.center); cam.yawT = cam.yaw + wrapA(rand(-.3, .3) - cam.yaw); cam.pitchT = .06; cam.distT = portrait() ? 14 : 10; }
  else if (kind === 'friend' || kind === 'dango') focusOn(a);
  else if (kind === 'face') focusOn(a, { dist: a.size * (portrait() ? 8 : 6), pitch: rand(.02, .16) });
  else if (kind === 'social') { const b = L.find(x => ['pair', 'heart', 'orbit', 'ride', 'cuddle', 'line', 'school'].includes(x.act)) || a; focusOn(b, { dist: b.size * (portrait() ? 15 : 11) }); }
  else goView(kind);
  cam.k = 1.0; showCap();
}
function setAuto(v) {
  cam.auto = v;
  $('#mAuto').classList.toggle('on', v); $('#mFree').classList.toggle('on', !v); $('#bAuto').classList.toggle('on', v);
  if (v) autoShot();
}

/* ---- 名前札とお知らせ ---- */
const stateText = m => m.anim.closed > .5 && m.act !== 'sleep' ? 'うとうと眠っている' : ACT[m.act].label;
const rgb = c => `rgb(${c.map(v => v * 255 | 0).join(',')})`;
let capA = null, capT = 0, msgT = 0;
function showCap(who) {
  const a = who || cam.focus; capA = a; const el = $('#cap');
  if (!a) { el.classList.remove('show'); return; }
  el.querySelector('b').textContent = a.def.name; el.querySelector('small').textContent = `${a.col.name}・${a.def.note}`; el.querySelector('span').textContent = stateText(a);
  el.classList.add('show'); capT = 7;
}
function say(text) { if (mode === 'title') return; const el = $('#msg'); el.textContent = text; el.classList.add('show'); msgT = 5; Snd.bell(.8); }
Events.onMessage = say;

/* ---- 数と配置 ---- */
/* 縦持ちのタイトルは、画面の割合 [よこ, たて, 距離] で並べる */
const TALL = [[.14, .00, 6.6], [-.42, -.52, 9.6], [.50, .40, 12.5], [-.48, .24, 14], [.60, -.30, 12.2], [-.62, -.13, 15], [.10, -.42, 15], [-.12, .25, 22], [.34, -.62, 12]];
function titlePlace() {
  const tall = portrait(), h = view.vtan, w = view.htan;
  M.forEach((m, i) => {
    const art = m.def.art;
    m.setVisible(!!art);
    if (!art) return;
    const [u, v, d, yaw, roll] = art;
    if (tall) { const [x, y, dd] = TALL[i]; m.pos.set(x * dd * w, 2.2 + y * dd * h, 11.4 - dd); m.pos.y = Math.max(m.pos.y, floorHeight(m.pos.x, m.pos.z) + m.size * 1.2); }
    else m.pos.copy(fromPix(u, v, d));
    m.yaw = m.yawT = yaw; m.base.copy(m.pos); m.goal.copy(m.pos); m.vel.set(0, 0, 0);
    m.rollT = m.roll = roll; m.pitchT = m.pitch = m.def.sleep ? .04 : -.02;
    m.pose = m.def.sleep ? V3(-.38, .26, .12) : V3(Math.sin(i * 2.3) * .10, 0, 0);
    if (m.def.sleep) { m.act = 'sleep'; Object.assign(m.want, ACT.sleep.pose, { tuck: .12 }); }
    else { m.act = 'float'; Object.assign(m.want, { amp: .04, spd: 1.2, tuck: 0, pulse: 0, closed: 0, flap: .8 }); }
    Object.assign(m.anim, m.want); m.trail.copy(m.pose);
    m.calm = .25;
  });
}
/* はじまると、ほかの子が横から泳いでくる */
function enterFrom(m, i) {
  const s = i % 2 ? 1 : -1;
  m.pos.set(s * (LIM.x + rand(.8, 2.2)), rand(1.6, 4.2), rand(-6, -1.5)); m.yaw = m.yawT = -s * .9;
  m.setVisible(true); m.go('goto', rand(7, 11)); m.goal.set(s * rand(.3, LIM.x * .7), rand(1.4, 3.8), rand(-5, -.5));
}
function setCount(n) {
  count = clamp(n | 0, 6, 12); store.set('count', count);
  if (mode === 'title') return;
  M.forEach((m, i) => { if (i < count && !m.on) enterFrom(m, i); else if (i >= count && m.on) { m.setVisible(false); if (cam.focus === m) goView('home'); } });
  buildList();
}
function start() {
  if (mode !== 'title') return;
  mode = 'watch'; document.body.classList.remove('title'); closeSheets();
  M.forEach((m, i) => {
    if (!m.on) return;
    m.pose = null; m.calm = 1;
    m.go(m.def.sleep ? 'sleep' : 'float', m.def.sleep ? rand(18, 30) : 2 + i * 1.3 + rand(3));
    if (!m.def.sleep) { m.goal.copy(m.pos).add(V3(rand(-.3, .3), rand(-.2, .2), 0)); }
  });
  setCount(count); wake(); Snd.start(); Snd.bell(1);
  $('#hint').classList.add('show'); hintT = 9;
}
function toTitle() {
  mode = 'title'; document.body.classList.add('title'); closeSheets(); setAuto(false); showCap(); cam.focus = null;
  Dango.end(); Dango.t = 55; titlePlace(); goView('home');
}

/* ---- 操作 ---- */
let idleT = 6, hintT = 0;
function wake() { idleT = 8; document.body.classList.remove('idle'); }
const sheets = ['#list', '#set', '#credits'];
const closeSheets = () => sheets.forEach(s => $(s).classList.remove('open'));
const toggleSheet = id => { const open = !$(id).classList.contains('open'); closeSheets(); $(id).classList.toggle('open', open); };
const userMove = () => { if (cam.auto) setAuto(false); };
/* 指を右へ動かすと視線が右へ、上へ動かすと上を向く */
function orbit(dx, dy) { if (mode === 'title') return; userMove(); cam.k = 7; cam.face = null; cam.yawT -= dx * .0056; cam.pitchT = clamp(cam.pitchT + dy * .0042, -.16, 1.2); }
const zoomBy = k => { if (mode === 'title') return; userMove(); cam.k = 5; cam.distT = clamp(cam.distT * k, cam.focus ? cam.focus.size * 4.2 : 3, portrait() ? 36 : 30); };
function pickJelly(x, y) {
  const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / view.w * 2 - 1, -(y / view.h) * 2 + 1), camera);
  let best = null, bd = 1e9; const s = new THREE.Sphere(), hit = V3();
  for (const m of active()) {
    s.set(_p.copy(m.pos).setY(m.pos.y - .15 * m.size), m.radius * (TOUCH ? 1.2 : 1.05));
    if (ray.ray.intersectSphere(s, hit)) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = m; } }
  }
  return best;
}
/* タップ：その子がぷるんとして、カメラが追いかける */
function tapOn(m) {
  m.poke(.9); const p = m.pos.clone().project(camera); Snd.tap(p.x * .6);
  if (mode === 'title') return;
  userMove(); $('#hint').classList.remove('show');
  if (cam.focus === m) focusOn(m, { dist: m.size * (portrait() ? 8 : 6), pitch: .08 }); else focusOn(m);
  showCap(m);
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
  if (ptr.size === 1) { if (downAt) downAt.moved += Math.abs(dx) + Math.abs(dy); if (!downAt || downAt.moved > 7) orbit(dx, dy); }
  else if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch && d) zoomBy(pinch / d); pinch = d; }
});
const up = e => {
  if (!ptr.delete(e.pointerId)) return; pinch = 0;
  if (!ptr.size) el.classList.remove('drag');
  if (downAt && e.type === 'pointerup' && downAt.moved < 10 && performance.now() - downAt.t < 500) {
    if (document.body.classList.contains('noui')) document.body.classList.remove('noui');
    else { const m = pickJelly(e.clientX, e.clientY); if (m) tapOn(m); }
  }
  downAt = null;
};
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
el.addEventListener('wheel', e => { e.preventDefault(); wake(); Snd.start(); zoomBy(Math.exp(clamp(e.deltaY, -200, 200) * .0016)); }, { passive: false });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; wake();
  if (mode === 'title') {
    const items = [...document.querySelectorAll('#menu button')], i = items.findIndex(b => b.classList.contains('sel'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); select(items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]); }
    else if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') items[i].click();
    else if (e.key === 'Escape') closeSheets();
    return;
  }
  if (e.key === 'ArrowLeft') orbit(-30, 0); else if (e.key === 'ArrowRight') orbit(30, 0);
  else if (e.key === 'ArrowUp') orbit(0, -30); else if (e.key === 'ArrowDown') orbit(0, 30);
  else if (e.key === '+' || e.key === ';') zoomBy(.85); else if (e.key === '-') zoomBy(1.18);
  else if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('noui');
  else if (e.key === 'r' || e.key === 'R') goView('home');
  else if (e.key === 'Escape') { closeSheets(); document.body.classList.remove('noui'); }
});
/* ゲームパッド：右スティックで見まわす、左の上下で近づく */
function pad(dt) {
  const g = navigator.getGamepads?.()[0]; if (!g) return;
  const dz = v => Math.abs(v || 0) > .18 ? v : 0, x = dz(g.axes[2]), y = dz(g.axes[3]), z = dz(g.axes[1]);
  if (x || y) orbit(x * 420 * dt, y * 320 * dt); if (z) zoomBy(1 + z * dt);
  if (g.buttons[0]?.pressed && mode === 'title') start();
}

/* ---- ボタン ---- */
function select(b) { document.querySelectorAll('#menu button').forEach(o => o.classList.toggle('sel', o === b)); }
function buildList() {
  const list = $('#list'); list.textContent = '';
  M.forEach(m => {
    if (!m.on) return;
    const b = document.createElement('button');
    b.innerHTML = `<i style="background:${rgb(m.col.col)}"></i><span><b>${m.def.name}</b><small>${m.col.name}・${m.def.note}</small></span><em>${stateText(m)}</em>`;
    b.onclick = () => { userMove(); focusOn(m); showCap(m); closeSheets(); };
    b.dataset.i = m.i; list.appendChild(b);
  });
}
function buildUI() {
  document.querySelectorAll('#menu button').forEach(b => { b.addEventListener('pointerenter', () => select(b)); b.addEventListener('focus', () => select(b)); });
  $('#mStart').onclick = () => { select($('#mStart')); start(); };
  $('#mSet').onclick = () => { select($('#mSet')); toggleSheet('#set'); };
  $('#mCredit').onclick = () => { select($('#mCredit')); toggleSheet('#credits'); };
  $('#mQuit').onclick = () => { Snd.on = false; Snd.apply(); Snd.on = store.get('sound', true); location.href = '../'; };
  const view_ = v => { userMove(); goView(v); showCap(); closeSheets(); };
  $('#bTitle').onclick = toTitle;
  $('#bHome').onclick = () => view_('home');
  $('#bNext').onclick = () => { userMove(); closeSheets(); const L = active(); const m = L[(L.indexOf(cam.focus) + 1) % L.length]; focusOn(m); showCap(m); };
  $('#cap').onclick = () => { if (capA?.on) { userMove(); focusOn(capA, { dist: capA.size * (portrait() ? 8 : 6), pitch: .08 }); showCap(capA); } };
  $('#bList').onclick = () => { buildList(); toggleSheet('#list'); }; $('#bSet').onclick = () => toggleSheet('#set');
  $('#bAuto').onclick = () => { closeSheets(); setAuto(!cam.auto); };
  $('#mAuto').onclick = () => { if (mode === 'title') start(); setAuto(true); closeSheets(); }; $('#mFree').onclick = () => setAuto(false);
  $('#mHide').onclick = () => { if (mode === 'title') start(); closeSheets(); document.body.classList.add('noui'); };
  document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { if (mode === 'title') start(); view_(b.dataset.v); });
  const bs = $('#bSound'); const soundLabel = () => { bs.classList.toggle('on', Snd.on); bs.textContent = Snd.on ? '音 あり' : '音 なし'; };
  soundLabel(); bs.onclick = () => { Snd.toggle(); soundLabel(); };
  for (const [id, key] of [['#vBgm', 'bgm'], ['#vSe', 'se']]) { const r = $(id); r.value = Snd[key] * 100; r.oninput = () => { Snd[key] = r.value / 100; Snd.start(); Snd.apply(); }; }
  const rn = $('#vN'); rn.value = count; $('#nOut').textContent = count + '匹'; rn.oninput = () => { setCount(+rn.value); $('#nOut').textContent = count + '匹'; };
  const radio = (attr, cur, fn) => document.querySelectorAll(`[data-${attr}]`).forEach(b => { b.classList.toggle('on', b.dataset[attr] === cur); b.onclick = () => { document.querySelectorAll(`[data-${attr}]`).forEach(o => o.classList.toggle('on', o === b)); fn(b.dataset[attr]); }; });
  radio('l', light, v => { light = v; store.set('light', v); });
  radio('q', quality, v => { quality = v; store.set('quality', v); resize(); });
  document.querySelectorAll('.x').forEach(b => b.onclick = closeSheets);
  document.querySelectorAll('#bar button, .sheet, #menu').forEach(n => n.addEventListener('pointerdown', () => { Snd.start(); wake(); }));
}

/* ---- 毎コマ ---- */
let T = 0, uiT = 0;
const still = V3();
const _w = V3(), _wv = V3();
/* まわりの水の流れ・着地の砂・影・音 */
function effects(dt) {
  let n = 0;
  for (const m of M) {
    if (!m.on) continue;
    const fl = floorHeight(m.pos.x, m.pos.z), h = m.pos.y - fl - .72 * m.size;
    if (n < 14) shadowU.value[n++].set(m.pos.x, m.pos.z, m.radius * (.85 + Math.max(0, h) * .22), .36 * Math.exp(-Math.max(0, h) * .7));
    if (mode === 'title') continue;
    const sp = m.vel.length();
    if (sp > .32 && (m.wakeT = (m.wakeT ?? 0) - dt * sp) < 0) {
      m.wakeT = rand(.08, .22);
      _w.copy(m.vel).normalize().multiplyScalar(-m.radius * rand(.85, 1.15)).add(m.pos); _w.x += rand(-.4, .4) * m.size; _w.y += rand(-.45, .2) * m.size; _w.z += rand(-.3, .3);
      _wv.copy(m.vel).multiplyScalar(.18); Wake.add(_w, _wv, rand(.010, .028), rand(1.2, 2.6));
    }
    if (h < .08 && m.wasHigh) {       // そっと着地すると、砂がふわっと舞う
      m.wasHigh = false; m.squashV += .25;
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + rand(.4); _w.set(m.pos.x + Math.cos(a) * m.radius * .85, fl + .06, m.pos.z + Math.sin(a) * m.radius * .7); _wv.set(Math.cos(a) * .35, rand(-.15, .02), Math.sin(a) * .3); Wake.add(_w, _wv, rand(.008, .018), rand(.7, 1.3)); }
    } else if (h > .45) m.wasHigh = true;
    if (m.anim.closed > .8 && (m.sleepT = (m.sleepT ?? rand(2, 6)) - dt) < 0) { m.sleepT = rand(3, 8); _w.copy(m.pos); _w.y += .65 * m.size; _wv.set(0, .15, 0); Wake.add(_w, _wv, rand(.022, .04), 3); }
    if (m.jig - (m.prevJig ?? 0) > .42) { const p = _w.copy(m.pos).project(camera); if (Math.abs(p.x) < 1.1) Snd.boing(clamp(7 / m.pos.distanceTo(camera.position), .2, 1), p.x * .6); }
    m.prevJig = m.jig;
  }
  for (; n < 14; n++) shadowU.value[n].w = 0;
  Wake.update(dt);
}
function tick(dt) {
  T += dt; U.uTime.value = T;
  if (mode === 'title') {
    for (const m of M) if (m.on) { m.goal.copy(m.base); m.goal.y += Math.sin(T * .55 + m.i * 1.7) * (m.def.sleep ? .0 : .07); m.pos.copy(m.goal); m.pos.y += Math.sin(T * .8 + m.i * 2.1) * (m.def.sleep ? .006 : .02); m.goal.y = m.base.y; }
  } else simulate(dt, T);
  for (const m of M) if (m.on) m.update(dt, T);
  effects(dt);
  if (cam.auto && (cam.autoT -= dt) < 0) autoShot();
}
function draw(dt) {
  placeCamera(dt); applyLight(light, Math.min(1, dt * 1.4));
  M.filter(m => m.on).map(m => [m, camera.position.distanceToSquared(m.pos)]).sort((a, b) => b[1] - a[1]).forEach(([m], i) => m.order(i));
  Post.render();
}
function uiStep(dt) {
  if ((idleT -= dt) < 0) document.body.classList.add('idle');
  uiT -= dt; capT -= dt;
  if (capA && capT < 0) { $('#cap').classList.remove('show'); capA = null; }
  if (msgT > 0 && (msgT -= dt) <= 0) $('#msg').classList.remove('show');
  if (hintT > 0 && (hintT -= dt) <= 0) $('#hint').classList.remove('show');
  if (uiT < 0) {
    uiT = .5;
    if (capA) $('#cap span').textContent = stateText(capA);
    if ($('#list').classList.contains('open')) $('#list').querySelectorAll('button').forEach(b => { const m = M[+b.dataset.i]; b.querySelector('em').textContent = stateText(m); b.classList.toggle('on', m === cam.focus); });
  }
}
/* 「自動」の画質：重い状態が続いたら、一段ずつ下げる */
let slow = 0, grace = 4;
function govern(ms, dt) {
  if (quality !== 'auto' || autoLevel === 'low') return;
  if ((grace -= dt) > 0) return;
  slow = ms > 27 ? slow + dt : Math.max(0, slow - dt * 2);
  if (slow > 2.5) { autoLevel = autoLevel === 'high' ? 'mid' : 'low'; slow = 0; grace = 3; resize(); }
}
let last = 0, running = true;
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  const raw = last ? Math.max(0, now - last) : 16; last = now;
  const dt = Math.min(raw / 1000, 1 / 20);
  pad(dt); tick(dt); draw(dt); uiStep(dt); Snd.update(dt);
  if (raw < 500) govern(raw, dt);
}
function boot() {
  buildSea(); buildJellyShared();
  DEFS.forEach((d, i) => { const m = new Jelly(d, i); m.init(); M.push(m); });
  buildUI(); resize(); goView('home', true);
  titlePlace();
  applyLight(light, 1);
  for (let i = 0; i < 40; i++) tick(1 / 30);
  Post.P.uFocus.value = portrait() ? 6.6 : 6.1;
  addEventListener('resize', () => { const was = view.w / view.h < 1; resize(); if (mode === 'title') { goView('home', true); titlePlace(); } else if (was !== portrait() && !cam.focus && !cam.auto) goView('home', true); });
  draw(1 / 60);
  texReady.then(() => { if (!DEV) draw(1 / 60); $('#load').style.opacity = 0; });
  if (DEV) window.__dev = {
    ready: texReady, THREE, M, cam, Events, Dango, U, camera, renderer, Post, ACT,
    stop() { running = false; },
    step(sec, dt = 1 / 30) { for (let i = 0; i < Math.round(sec / dt); i++) { tick(dt); placeCamera(dt); uiStep(dt); } draw(dt); },
    sim(sec, dt = 1 / 30) { for (let i = 0; i < Math.round(sec / dt); i++) { tick(dt); placeCamera(dt); uiStep(dt); } },
    draw, start, toTitle, goView, focusOn, setAuto, setCount, pickJelly, tapOn, resize,
    set quality(q) { quality = q; resize(); }, set light(v) { light = v; applyLight(v, 1); }, get mode() { return mode; },
  };
  if (DEV) running = false; else requestAnimationFrame(frame);
}
requestAnimationFrame(() => setTimeout(boot, 30));
