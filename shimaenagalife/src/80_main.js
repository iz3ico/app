/* ================= シマエナガたち ================= */
const DEFS = [
  { id: 'b1', name: 'しらゆき', nature: 'おっとり。カメラをじっと見る', size: 1.0, voice: 1.0, friends: ['b4'], per: { energy: 1.0, sleepy: 1.0, social: 1.0, talk: 1.0 } },
  { id: 'b2', tail: 1, name: 'だいふく', nature: 'いちばん大きい。よくねむる', size: 1.13, voice: .9, friends: ['b6'], per: { energy: .65, sleepy: 2.0, social: 1.1, talk: .6 } },
  { id: 'b3', name: 'こゆき', nature: 'げんきもの。飛ぶのが好き', size: .9, voice: 1.12, friends: ['b5'], per: { energy: 1.7, sleepy: .5, social: 1.0, talk: 1.2 } },
  { id: 'b4', name: 'もなか', nature: 'くっつきたがり', size: .98, tone: .9, voice: 1.04, friends: ['b1'], per: { energy: 1.0, sleepy: 1.1, social: 2.4, talk: 1.0 } },
  { id: 'b5', tail: 1, name: 'すず', nature: 'おしゃべり。いい声', size: .94, voice: 1.08, friends: ['b3'], per: { energy: 1.1, sleepy: .7, social: 1.2, talk: 2.6 } },
  { id: 'b6', name: 'まる', nature: 'まんまる。雪あそびが好き', size: 1.06, tone: 1.06, voice: .95, friends: ['b2'], per: { energy: 1.2, sleepy: 1.0, social: 1.2, talk: .9 } },
  { id: 'b7', tail: 1, name: 'ちび', nature: 'こども。茶色の帯は今だけ', size: .76, juv: 1, eye: 1.14, voice: 1.24, friends: ['b4', 'b2'], per: { energy: 1.4, sleepy: 1.1, social: 1.8, talk: 1.3 } },
  { id: 'b8', tail: 1, name: 'そら', nature: 'ひとりで高いところにいる', size: .97, tone: .84, voice: 1.0, friends: [], per: { energy: 1.1, sleepy: .9, social: .35, talk: .7 } },
];
/* はじめの居場所：地面に 4 羽、枝に 4 羽 */
const START = [[0, 1.6], [-3.3, .3], [3.4, .4], [1.7, -1.1], -2.6, -1.35, 1.6, 4.0];

const _v = new THREE.Vector3();
function voice(s, kind, k = 1) {
  if (!Snd.ac) return;
  _v.copy(s.sphere.c);
  const d = _v.distanceTo(camera.position), focus = cam.focus === s ? 1.35 : cam.focus ? .55 : 1;
  _v.project(camera);
  Snd.play(kind, clamp(12 / (d + 3), 0, 1.1) * k * focus * (Math.abs(_v.x) > 1.3 ? .4 : 1), _v.x * .65, s.size, s.def.voice);
}
function spawn() {
  DEFS.forEach((def, i) => {
    const s = new Bird(def), at = START[i];
    if (Array.isArray(at)) { [s.x, s.z] = at; s.yaw = i ? rand(-.7, .7) : 0; }
    else { s.where = 'branch'; s.branch = 0; s.bx = at; const p = perchAt(0, at); s.x = p.x; s.y = p.y; s.z = p.z; s.branchThick = p.thick / s.size; }
    flock.push(s);
    begin(s, 'idle'); s.st.dur = i ? rand(1, 4) + i * .5 : 9;
    if (!i) { s.yaw = -.2; s.m.face = -.2; s.m.look = .15; s.m.lookT = 8; s.m.nod = 0; s.m.tl = -.1; }
    s.onSing = s => voice(s, 'sing');
    s.onStep = s => voice(s, 'step', .7);
    s.onPeck = s => voice(s, 'peck', .8);
    s.onFly = s => voice(s, 'fly');
    s.onLand = s => voice(s, 'land', .8);
    s.onSnow = s => voice(s, 'snow');
  });
}

/* ================= カメラ ================= */
const set = { sens: store.get('sens', 1), smooth: store.get('smooth', 1), auto: store.get('autoface', true) };
const cam = { yaw: 0, pitch: 0, dist: 9, yawT: 0, pitchT: 0, zoom: 1, zoomT: 1, focus: null, top: false, look: new THREE.Vector3(0, .8, 0), baseD: 9, mode: 'free' };
function fitDistance() {
  const asp = innerWidth / innerHeight;
  camera.fov = asp < 1 ? 24 : 20;
  camera.aspect = asp; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
}
const _c = new THREE.Vector3(), _f = new THREE.Vector3(), _goal = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3();
const FIXED = [[-5.0, 2.4, -2.0], [4.8, 2.4, -1.9]].map(a => new THREE.Vector3(...a));   // ぜんたいでは枝も入れる
function updateCamera(dt) {
  const tanH = Math.tan(camera.fov * Math.PI / 360), asp = camera.aspect, sm = 1 / set.smooth;
  cam.yaw = damp(cam.yaw, cam.yawT, 7 * sm, dt); cam.pitch = damp(cam.pitch, cam.pitchT, 6 * sm, dt); cam.zoom = damp(cam.zoom, cam.zoomT, 6 * sm, dt);
  _d.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
  if (cam.focus) {
    const s = cam.focus;
    _goal.copy(s.sphere.c);
    const want = Math.max(1.34 / tanH, 1.12 / (tanH * asp)) * s.size;
    cam.baseD = damp(cam.baseD, want, 2.2 * sm, dt);
    cam.look.lerp(_goal, 1 - Math.exp(-dt * (s.st.name === 'fly' ? 6 : 3) * sm));
  } else {
    const pts = flock.map(s => s.sphere.c).concat(asp < 1 ? [] : FIXED);
    _r.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)); _u.crossVectors(_d, _r);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of pts) { const x = p.dot(_r), y = p.dot(_u), z = p.dot(_d); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    _goal.set(0, 0, 0).addScaledVector(_r, (x0 + x1) / 2).addScaledVector(_u, (y0 + y1) / 2).addScaledVector(_d, (z0 + z1) / 2);
    let want = 9;
    for (const p of pts) { _p.subVectors(p, _goal); const z = _p.dot(_d); want = Math.max(want, (Math.abs(_p.dot(_r)) + (asp < 1 ? .6 : .9)) / (tanH * asp) + z, (Math.abs(_p.dot(_u)) + 1.2) / (tanH * .86) + z); }
    cam.baseD = damp(cam.baseD, Math.min(want, 70), .9 * sm, dt);
    cam.look.lerp(_goal, 1 - Math.exp(-dt * 1.2 * sm));
  }
  cam.dist = damp(cam.dist, cam.baseD * cam.zoom, 2.8 * sm, dt);
  camera.position.copy(_d).multiplyScalar(cam.dist).add(cam.look);
  if (camera.position.y < .25) camera.position.y = .25;
  camera.lookAt(cam.look);
  camera.near = clamp(cam.dist * .08, .25, 2); camera.far = cam.dist + 90; camera.updateProjectionMatrix();
  floorU.uYaw.value = cam.yaw;
  fogU.uFogA.value = cam.dist + 3; fogU.uFogB.value = cam.dist + 40;
}
function draw() {
  const s = cam.focus;
  if (s) post.render(cam.dist, 1.1 * s.size, cam.zoom < .6 ? 7 : 8);
  else post.render(cam.dist, clamp(cam.dist * .26, 4, 20), 4);
  post.finishAlpha();
}

const $ = id => document.getElementById(id);
function marks() {
  $('bAll').classList.toggle('on', !cam.focus); $('cap').style.opacity = cam.focus ? 1 : 0;
  if (cam.focus) $('cap').firstElementChild.textContent = cam.focus.name;
  document.querySelectorAll('#cats button').forEach((b, i) => b.classList.toggle('on', cam.focus === flock[i]));
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === cam.mode));
}
function setFocus(s, top = false) {
  if (s !== cam.focus) cam.zoomT = 1;
  cam.focus = s; cam.top = top; cam.faceHold = 0;
  cam.userYaw = false;
  if (s) {                                           // 顔の正面から。手前に誰かいたら、少し横から
    const base = s.where === 'air' ? 0 : s.yaw;
    let want = base, best = 1e9;
    [0, .4, -.4, .85, -.85, 1.35, -1.35].forEach((off, k) => {
      const a = base + off, sx = Math.sin(a), sz = Math.cos(a); let n = k * .16;
      for (const o of flock) {
        if (o === s || Math.abs(o.sphere.c.y - s.sphere.c.y) > 1.1) continue;
        const dx = o.x - s.x, dz = o.z - s.z, along = dx * sx + dz * sz, side = Math.abs(dx * sz - dz * sx);
        if (along > .3 && along < 14 && side < o.size + s.size) n += 3 * o.size / Math.max(1, along * .5);
      }
      if (n < best) { best = n; want = a; }
    });
    cam.yawT = cam.yaw + wrapA(want - cam.yaw);
    cam.pitchT = .08;
  } else {
    cam.zoomT = 1;
    cam.pitchT = top ? 1.15 : innerWidth < innerHeight ? .5 : .17;
    cam.yawT = cam.yaw + wrapA((innerWidth < innerHeight && !top ? .72 : 0) - cam.yaw);
  }
  marks();
}
function nextBird() { setFocus(flock[(flock.indexOf(cam.focus) + 1) % flock.length]); }
const ray = new THREE.Raycaster(), _sph = new THREE.Sphere();
function pickBird(x, y) {
  ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, camera);
  let best = null, bd = 1e9;
  for (const s of flock) {
    _sph.set(s.sphere.c, s.sphere.r * 1.05);
    const hit = ray.ray.intersectSphere(_sph, _f);
    if (hit) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = s; } }
  }
  return best;
}
/* おまかせ：ときどき主役を変えながら、ゆっくり回る */
let autoT = 0, autoLast = null;
function autoCamera(dt) {
  if (cam.mode !== 'auto') return;
  autoT -= dt; cam.yawT += dt * .035;
  if (autoT > 0) return;
  autoT = rand(18, 32);
  const who = EV.last && Math.random() < .5 ? EV.last.who[0] : null;
  if (cam.focus && Math.random() < .3) { setFocus(null); return; }
  const l = flock.filter(s => s !== autoLast && s !== cam.focus);
  const s = who && who !== cam.focus ? who : pick(l); autoLast = s; setFocus(s); cam.zoomT = pick([1, 1, .72, 1.35]);
}

/* ================= 操作：指を右へ → 右を向く、上へ → 上を向く ================= */
let idleAt = performance.now(), touched = false;
const wake = () => { touched = true; idleAt = performance.now(); document.body.classList.remove('idle'); };
function orbit(dx, dy) { cam.userYaw = true; if (cam.mode === 'auto') setMode('free'); cam.yawT -= dx * .0062 * set.sens; cam.pitchT = clamp(cam.pitchT + dy * .0048 * set.sens, 0, 1.4); }
const zoomBy = k => { cam.zoomT = clamp(cam.zoomT * k, cam.focus ? .4 : .2, 2.2); };
const ptr = new Map(); let downAt = null, pinch = 0;
const el = renderer.domElement;
el.addEventListener('pointerdown', e => {
  Snd.start(); wake(); closeMenu(); el.setPointerCapture(e.pointerId);
  ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  downAt = ptr.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 } : null;
  pinch = 0; el.classList.add('drag');
});
el.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; wake();
  if (ptr.size === 1) { if (downAt) downAt.moved += Math.abs(dx) + Math.abs(dy); if (!downAt || downAt.moved > 5) orbit(dx, dy); }
  else if (ptr.size === 2) {
    const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch && d) zoomBy(pinch / d); pinch = d;
  }
});
const up = e => {
  if (!ptr.delete(e.pointerId)) return; pinch = 0;
  if (!ptr.size) el.classList.remove('drag');
  if (downAt && e.type === 'pointerup' && downAt.moved < 10 && performance.now() - downAt.t < 500) {
    if (document.body.classList.contains('noui')) { setMode('free'); }
    else { const s = pickBird(e.clientX, e.clientY); if (s) { setFocus(s); voice(s, 'sing', 1.1); s.sp.tail.v += 5; s.sp.squash.v += 1.2; } }
  }
  downAt = null;
};
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
el.addEventListener('wheel', e => { e.preventDefault(); wake(); zoomBy(Math.exp(clamp(e.deltaY, -120, 120) * .0017)); }, { passive: false });
el.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  Snd.start(); wake(); const k = e.key;
  if (k === 'ArrowLeft') orbit(-22, 0); else if (k === 'ArrowRight') orbit(22, 0);
  else if (k === 'ArrowUp') { e.preventDefault(); orbit(0, -18); } else if (k === 'ArrowDown') { e.preventDefault(); orbit(0, 18); }
  else if (k === '+' || k === '=') zoomBy(.88); else if (k === '-') zoomBy(1.14);
  else if (k === '0') setFocus(null);
  else if (k === 'Escape') { if ($('menu').classList.contains('open')) closeMenu(); else { setMode('free'); setFocus(null); } }
  else if (k === 't') setFocus(null, true);
  else if (k >= '1' && k <= String(flock.length)) setFocus(flock[+k - 1]);
  else if (k === 'n' || k === ' ') { e.preventDefault(); nextBird(); }
  else if (k === 'm') toggleSound();
  else if (k === 'h') setMode(cam.mode === 'clean' ? 'free' : 'clean');
});

/* ================= 画面の部品とメニュー ================= */
function setMode(m) {
  cam.mode = m; document.body.classList.toggle('noui', m === 'clean'); autoT = 0;
  if (m !== 'free') closeMenu();
  marks();
}
const closeMenu = () => { $('menu').classList.remove('open'); $('bMenu').classList.remove('on'); };
function toggleSound() { Snd.set('on', !Snd.on); soundMark(); }
function soundMark() { $('bSound').classList.toggle('on', Snd.on); $('bSound').textContent = Snd.on ? '音 あり' : '音 なし'; }
function buildUI() {
  $('bAll').onclick = () => { Snd.start(); wake(); if (cam.mode === 'auto') setMode('free'); setFocus(null); };
  $('bNext').onclick = () => { Snd.start(); wake(); if (cam.mode === 'auto') setMode('free'); nextBird(); };
  $('bMenu').onclick = () => { Snd.start(); wake(); const o = $('menu').classList.toggle('open'); $('bMenu').classList.toggle('on', o); listUpdate(); };
  $('bClose').onclick = () => closeMenu();
  $('bSound').onclick = () => { wake(); toggleSound(); };
  $('bTop').onclick = () => { setMode('free'); setFocus(null, true); closeMenu(); };
  $('bWhole').onclick = () => { setMode('free'); setFocus(null); closeMenu(); };
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
  flock.forEach(s => {
    const b = document.createElement('button');
    b.innerHTML = `<i></i><b>${s.name}</b><span>${s.def.nature}</span><em></em>`;
    b.querySelector('i').style.background = s.def.juv ? 'linear-gradient(#fff 30%, #6b5450 0 52%, #fff 0)' : 'radial-gradient(circle at 34% 52%, #222 0 2px, transparent 2.5px), radial-gradient(circle at 66% 52%, #222 0 2px, transparent 2.5px), #fff';
    b.onclick = () => { if (cam.mode === 'auto') setMode('free'); setFocus(s); closeMenu(); };
    $('cats').appendChild(b);
  });
  const slider = (id, v, fn) => { const i = $(id); i.value = v; i.oninput = () => fn(+i.value); };
  slider('sSens', set.sens, v => { set.sens = v; store.set('sens', v); });
  slider('sSmooth', set.smooth, v => { set.smooth = v; store.set('smooth', v); });
  slider('sSfx', Snd.sfxVol, v => Snd.set('sfxVol', v));
  slider('sBgm', Snd.bgmVol, v => Snd.set('bgmVol', v));
  const check = (id, v, fn) => { const i = $(id); i.checked = v; i.onchange = () => fn(i.checked); };
  check('cAuto', set.auto, v => { set.auto = v; store.set('autoface', v); });
  check('cDof', post.on, v => { post.on = v; store.set('dof', v); });
  const qmark = () => document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === qname));
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
    qname = b.dataset.q; Q = QUALITY[qname]; store.set('quality', qname);
    pixelRatio = Math.min(devicePixelRatio || 1, Q.ratio); renderer.setPixelRatio(pixelRatio); fitDistance();
    for (const s of flock) s.frac = null; qmark();
  });
  qmark(); soundMark(); marks();
  addEventListener('resize', fitDistance);
}
function listUpdate() {
  if (!$('menu').classList.contains('open')) return;
  [...$('cats').children].forEach((b, i) => { const t = LABEL[flock[i].st.name] || ''; const e = b.querySelector('em'); if (e.textContent !== t) e.textContent = t; });
}

/* ================= 毎フレーム ================= */
let listT = 0, clock = 0;
function step(dt) {
  clock += dt;
  updateEvents(dt);
  autoCamera(dt);
  for (const s of flock) s.animate(dt, think(s, dt));
  collide(dt);
  updateFloor(flock);
  flakes.step(dt, clock);
  /* 自分で回していなければ、顔の見える方へゆっくり回りこむ */
  if (cam.focus && set.auto && !cam.userYaw && !['fly', 'hop', 'side'].includes(cam.focus.st.name) ) {
    const d = wrapA(cam.focus.yaw - cam.yawT);
    cam.faceHold = Math.abs(d) > 1.0 ? (cam.faceHold || 0) + dt : 0;
    if (cam.faceHold > 1.6) cam.yawT += d * Math.min(1, dt * .6);
  }
  updateCamera(dt);
  const tanH = Math.tan(camera.fov * Math.PI / 360), H = renderer.domElement.height;
  flakes.U.uH.value = H;
  for (const s of flock) s.lod(s.size * 1.6 / (2 * tanH * camera.position.distanceTo(s.sphere.c)) * H * (cam.focus && s !== cam.focus ? .6 : 1));
  Snd.music(dt);
  if (cam.focus) { const t = LABEL[cam.focus.st.name] || ''; const c = $('cap').lastElementChild; if (c.textContent !== t) c.textContent = t; }
  if ((listT -= dt) < 0) { listT = .5; listUpdate(); }
}

let last = 0, paused = false, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - (last || now)) / 1000; last = now;
  if (paused) return;
  const dt = clamp(raw, .001, 1 / 20);
  step(dt);
  draw();
  if (performance.now() - idleAt > 6000 && !$('menu').classList.contains('open')) document.body.classList.add('idle');
  /* 重い端末では、少しずつ解像度を下げる */
  if (raw > 1 / 40 && raw < .5) slow++; if (++frames === 90) { if (slow > 45 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - .35); renderer.setPixelRatio(pixelRatio); fitDistance(); } frames = slow = 0; }
}

requestAnimationFrame(() => setTimeout(() => {
  fitDistance(); spawn(); buildUI();
  for (let i = 0; i < 20; i++) step(1 / 30);
  EV.next = 26;
  /* はじめは 1 羽を正面から。しばらくして、ひとりでに全体へひく */
  setFocus(flock[0]); cam.yaw = cam.yawT = 0; cam.pitch = cam.pitchT = .06;
  for (let i = 0; i < 30; i++) updateCamera(.5);
  cam.look.copy(_goal); cam.dist = cam.baseD;
  updateCamera(.001);
  if (!DEV) setTimeout(() => { if (!touched && cam.mode === 'free') setFocus(null); }, 9000);
  draw();
  $('load').style.opacity = 0;
  setTimeout(() => { $('title').style.opacity = 0; }, 6000);
  requestAnimationFrame(frame);
  if (DEV) window.__dev = { updateFloor, flakes, BRANCHES, perchAt, THREE, flock, cam, set, post, begin, step, setFocus, setMode, renderer, scene, camera, EV, EVENTS, fireEvent, updateCamera, pause: v => { paused = v; }, render: draw, q: n => document.querySelector(`[data-q="${n}"]`).click() };
}, 30));
