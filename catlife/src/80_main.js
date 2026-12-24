/* ================= 猫たち ================= */
const DEFS = [   // 色は「原画の白」にかける色。いちばん上が、原画（しま）の子
  { id: 'c01', name: 'ミルク', nature: 'おっとり。はんぺんと寝るのが好き', size: 1.0, coat: 0, base: [1, 1, 1], cA: [.868, .840, .824], cB: [.715, .672, .652], tail: 'up', pink: [.905, .765, .745], fur: 1.0, voice: 560,
    friends: ['c07'], per: { energy: 1.0, sleepy: 1.1, social: 1.1, curious: 1.0, rolly: 1.0 } },
  { id: 'c02', name: 'ゆき', nature: 'まっしろ。やさしくて、ほっぺがふっくら', size: 1.04, coat: 2, base: [1, 1, 1], cA: [1, 1, 1], pink: [.93, .80, .79], tail: 'up', fur: 1.2, voice: 620,
    friends: ['c06'], per: { energy: .8, sleepy: 1.2, social: 1.5, curious: .8, rolly: 1.0 } },
  { id: 'c03', name: 'きなこ', nature: '知りたがり。こはると追いかけっこ', size: .94, coat: 0, base: [1.0, .975, .93], cA: [.975, .80, .57], cB: [.87, .62, .37], tail: 'up', tailSide: -1, voice: 640,
    friends: ['c05'], per: { energy: 1.3, sleepy: .7, social: 1.1, curious: 1.7, rolly: 1.2 } },
  { id: 'c04', name: 'しずく', nature: 'ひとりが好き。長いしっぽ', size: .98, coat: 2, base: [.80, .815, .84], cA: [.91, .92, .94], tail: 'long', tailR: .9, voice: 500, shy: true,
    friends: [], per: { energy: .85, sleepy: 1.0, social: .2, curious: 1.3, rolly: .6 } },
  { id: 'c05', name: 'こはる', nature: '元気な三毛。よく歩きまわる', size: .92, coat: 3, base: [1, 1, 1], cA: [.45, .40, .38], cB: [.96, .73, .48], tail: 'up', voice: 690,
    friends: ['c03'], per: { energy: 1.55, sleepy: .55, social: 1.0, curious: 1.4, rolly: 1.2 } },
  { id: 'c06', name: 'よる', nature: 'ものしずか。琥珀色の目', size: 1.02, coat: 2, base: [.27, .25, .255], cA: [.31, .29, .29], tail: 'up', tailSide: -1, voice: 440, rim: 1.0,
    iris: [.05, .04, .04], ring: [.80, .60, .26, .9], whiskC: [196, 186, 180], lipC: [186, 150, 142], noseC: [132, 98, 98], lid: [160, 140, 134], pink: [.50, .38, .38],
    friends: ['c02'], per: { energy: .75, sleepy: 1.3, social: .7, curious: .9, rolly: .7 } },
  { id: 'c07', name: 'はんぺん', nature: 'くっつきたがりの、はちわれ', size: 1.03, coat: 1, base: [1, 1, 1], cA: [.815, .80, .80], tail: 'short', voice: 540,
    friends: ['c01'], per: { energy: .95, sleepy: 1.2, social: 2.0, curious: 1.0, rolly: 1.5 } },
  { id: 'c08', name: 'まめ', nature: 'いちばん小さい。まねっこ', size: .76, coat: 0, base: [.95, .90, .845], cA: [.72, .60, .49], cB: [.45, .36, .30], tail: 'short', tailSide: -1, eye: 1.14, voice: 780, mimic: true,
    friends: ['c01', 'c07'], per: { energy: 1.2, sleepy: .9, social: 1.4, curious: 1.4, rolly: 1.3 } },
];
const START = [[0, 0, 0], [-4.6, -2.6, .5], [5.2, -1.6, -.7], [-6.4, 2.4, 1.2], [2.6, -5.4, -.2], [-1.4, -5.8, .2], [3.9, 2.6, -.9], [-3.8, 3.8, .9]];
const FIRST = ['rest', 'loaf', 'look', 'stare', 'walk', 'rest', 'groom', 'look'];

/* 音の大きさと左右は、カメラからの位置で */
const _v = new THREE.Vector3();
function voice(s, kind, k = 1) {
  if (!Snd.ac) return;
  _v.set(s.x, .7, s.z);
  const d = _v.distanceTo(camera.position), focus = cam.focus === s ? 1.35 : cam.focus ? .55 : 1;
  _v.project(camera);
  Snd.play(kind, clamp(10 / (d + 3), 0, 1.1) * k * focus * (Math.abs(_v.x) > 1.3 ? .4 : 1), _v.x * .65, s.size, s.def.voice);
}
function spawn() {
  DEFS.forEach((def, i) => {
    const s = new Cat(def);
    [s.x, s.z] = START[i]; s.yaw = START[i][2]; s.tired = rand(.1, .6);
    flock.push(s);
    begin(s, FIRST[i]); s.st.dur = i ? rand(2, 5) + i * .9 : 12;
    if (!i) s.m.still = true;
    s.onStep = (s, run) => voice(s, run > .5 ? 'run' : 'step', .8);
    s.onLand = (s, h) => voice(s, 'land', clamp(.45 + h, .4, 1.1));
    s.onThud = s => voice(s, 'thud');
    s.onBump = (s, v) => voice(s, 'bump', clamp(v * 1.4, .3, 1));
    s.onGroom = s => voice(s, 'groom');
  });
}

/* ================= カメラ ================= */
const FOCUS_Y = 1.159;   // 原画と同じ目の高さ
const set = { sens: store.get('sens', 1), smooth: store.get('smooth', 1), auto: store.get('autoface', true) };
const cam = { yaw: 0, pitch: 0, dist: 9, yawT: 0, pitchT: 0, zoom: 1, zoomT: 1, focus: null, top: false, look: new THREE.Vector3(0, FOCUS_Y, 0), baseD: 9, lift: 0, shiftX: 0, drop: .07, mode: 'free' };
function fitDistance() {
  const asp = innerWidth / innerHeight;
  camera.fov = asp < 1 ? 22 : 18;
  camera.aspect = asp; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
}
const _c = new THREE.Vector3(), _f = new THREE.Vector3(), _goal = new THREE.Vector3();
function updateCamera(dt) {
  const tanH = Math.tan(camera.fov * Math.PI / 360), asp = camera.aspect, sm = 1 / set.smooth;
  if (cam.focus) {
    const s = cam.focus;
    _goal.set(s.x, (FOCUS_Y - cam.drop) * s.size + (s.lift * .35 + s.perchY * .8), s.z);
    const want = Math.max(1.45 / tanH, 1.40 / (tanH * asp)) * s.size;
    cam.baseD = damp(cam.baseD, want, 2.2 * sm, dt);
  } else {
    _goal.set(0, 0, 0); for (const s of flock) _goal.add(s.sphere.c); _goal.divideScalar(flock.length); _goal.y = .7;
    let rx = 0, rz = 0;                               // 画面の横・奥に、全員が入る距離
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    for (const s of flock) { const dx = s.x - _goal.x, dz = s.z - _goal.z; rx = Math.max(rx, Math.abs(dx * cy - dz * sy) + 1.7 * s.size); rz = Math.max(rz, Math.abs(dx * sy + dz * cy) + 1.7 * s.size); }
    const sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
    const want = clamp(Math.max(rx / (tanH * asp * (asp < 1 ? 1.04 : .96)), (rz * sp + 1.5 * cp) / (tanH * .8) + rz * cp * .55, asp < 1 ? rx / (tanH * asp * 1.04) + rz * cp * .18 : 0), 10, asp < 1 ? 84 : 66);
    cam.baseD = damp(cam.baseD, want, .8 * sm, dt);
  }
  cam.yaw = damp(cam.yaw, cam.yawT, 7 * sm, dt); cam.pitch = damp(cam.pitch, cam.pitchT, 6 * sm, dt); cam.zoom = damp(cam.zoom, cam.zoomT, 6 * sm, dt);
  /* 追いかけるときも、急に走り出した猫に振り回されないよう、なめらかに */
  cam.look.lerp(_goal, 1 - Math.exp(-dt * (cam.focus ? 2.4 : 1.2) * sm));
  let need = 0;                                       // 手前に誰かいるときは、少し上から見る
  if (cam.focus) {
    const s = cam.focus, sx = Math.sin(cam.yaw), sz = Math.cos(cam.yaw);
    for (const o of flock) {
      if (o === s) continue;
      const dx = o.x - s.x, dz = o.z - s.z, along = dx * sx + dz * sz, side = Math.abs(dx * sz - dz * sx);
      if (along > .5 && along < cam.dist && side < 1.1 * (o.size + s.size)) need = Math.max(need, Math.atan2(2.3 * o.size - .8 * s.size, Math.max(.8, along - .9 * o.size)));
    }
  }
  cam.lift = damp(cam.lift, clamp(need - cam.pitch, 0, .7), 1.6 * sm, dt);
  const pit = Math.min(1.45, cam.pitch + cam.lift);
  cam.dist = damp(cam.dist, cam.baseD * cam.zoom, 2.8 * sm, dt);
  camera.position.set(Math.sin(cam.yaw) * Math.cos(pit), Math.sin(pit), Math.cos(cam.yaw) * Math.cos(pit)).multiplyScalar(cam.dist).add(cam.look);
  _c.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)).multiplyScalar(cam.shiftX);
  camera.position.add(_c); _c.add(cam.look); camera.lookAt(_c);
  camera.near = clamp(cam.dist * .12, .25, 2); camera.far = cam.dist + 90; camera.updateProjectionMatrix();
  floorU.uYaw.value = cam.yaw;
  fogU.uFogA.value = cam.dist + 3; fogU.uFogB.value = cam.dist + 48;
}
function draw() {
  const s = cam.focus;
  if (s) post.render(cam.dist, 1.5 * s.size, cam.zoom < .6 ? 7 : 9);
  else post.render(cam.dist, clamp(cam.dist * .28, 5, 20), 5);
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
    let want = s.yaw, best = 1e9;
    [0, .45, -.45, .95, -.95, 1.5, -1.5].forEach((off, k) => {
      const a = s.yaw + off, sx = Math.sin(a), sz = Math.cos(a); let n = k * .16;
      for (const o of flock) {
        if (o === s) continue;
        const dx = o.x - s.x, dz = o.z - s.z, along = dx * sx + dz * sz, side = Math.abs(dx * sz - dz * sx);
        if (along > .3 && along < 18 && side < o.size + s.size) n += 3 * o.size / Math.max(1, along * .5);
      }
      if (n < best) { best = n; want = a; }
    });
    cam.yawT = cam.yaw + wrapA(want - cam.yaw);
    cam.pitchT = .09;
  } else {
    cam.zoomT = 1;
    cam.pitchT = top ? 1.22 : innerWidth < innerHeight ? .46 : .28;
    if (innerWidth < innerHeight && flock.length) {   // 縦長の画面では、横に広がらない向きから
      let best = cam.yaw, bw = 1e9;
      for (let k = -8; k <= 8; k++) {
        const a = cam.yaw + k * .2, c = Math.cos(a), sn = Math.sin(a);
        let lo = 1e9, hi = -1e9; for (const o of flock) { const u = o.x * c - o.z * sn; lo = Math.min(lo, u - o.size); hi = Math.max(hi, u + o.size); }
        const w = hi - lo + Math.abs(k) * .14; if (w < bw) { bw = w; best = a; }
      }
      cam.yawT = best;
    }
  }
  marks();
}
function nextCat() { setFocus(flock[(flock.indexOf(cam.focus) + 1) % flock.length]); }
const ray = new THREE.Raycaster(), _sph = new THREE.Sphere();
function pickCat(x, y) {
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
    else { const s = pickCat(e.clientX, e.clientY); if (s) { setFocus(s); voice(s, 'mrr', .8); s.sp.mouth.v += 4; s.ears[0].fwd.v -= 2; } }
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
  else if (k === 'n' || k === ' ') { e.preventDefault(); nextCat(); }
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
  $('bNext').onclick = () => { Snd.start(); wake(); if (cam.mode === 'auto') setMode('free'); nextCat(); };
  $('bMenu').onclick = () => { Snd.start(); wake(); const o = $('menu').classList.toggle('open'); $('bMenu').classList.toggle('on', o); listUpdate(); };
  $('bClose').onclick = () => closeMenu();
  $('bSound').onclick = () => { wake(); toggleSound(); };
  $('bTop').onclick = () => { setMode('free'); setFocus(null, true); closeMenu(); };
  $('bWhole').onclick = () => { setMode('free'); setFocus(null); closeMenu(); };
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
  flock.forEach(s => {
    const b = document.createElement('button');
    b.innerHTML = `<i></i><b>${s.name}</b><span>${s.def.nature}</span><em></em>`;
    const c = s.def.coat, col = v => `rgb(${v.map(x => Math.min(255, Math.round(x * 244))).join(',')})`;
    b.querySelector('i').style.background = c === 3 ? `conic-gradient(${col(s.def.cA)} 0 33%, #fff 0 66%, ${col(s.def.cB)} 0)` : c === 1 ? `linear-gradient(${col(s.def.cA)} 50%, #fff 0)` : c === 2 ? col(s.def.base) : `repeating-linear-gradient(60deg, ${col(s.def.cA)} 0 4px, ${col(s.def.cB)} 0 7px)`;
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
let chirp = 6, purrT = 2, purrIn = false, listT = 0, tick = 0;
function step(dt) {
  updateEvents(dt);
  autoCamera(dt);
  tick++;
  for (const s of flock) {
    const o = think(s, dt);
    s.animate(dt, o);
  }
  collide(dt);
  updateFloor(flock);
  /* 自分で回していなければ、顔の見える方へゆっくり回りこむ（走っている間は回らない） */
  if (cam.focus && set.auto && !cam.userYaw && cam.focus.walk < 1.5) {
    const d = wrapA(cam.focus.yaw - cam.yawT);
    cam.faceHold = Math.abs(d) > 1.1 ? (cam.faceHold || 0) + dt : 0;
    if (cam.faceHold > 2) cam.yawT += d * Math.min(1, dt * .45);
  }
  updateCamera(dt);
  const tanH = Math.tan(camera.fov * Math.PI / 360), H = renderer.domElement.height;
  for (const s of flock) s.lod(s.size * 2.3 / (2 * tanH * camera.position.distanceTo(s.sphere.c)) * H * (cam.focus && s !== cam.focus ? .55 : 1));   // 後ろのぼけた子は毛を少なく
  /* のどを鳴らす：寝ている子・くっついている子 */
  if ((purrT -= dt) < 0) {
    const calm = s => s.st.name === 'sleep' || s.st.name === 'cuddle' || s.st.name === 'loaf';
    const s = cam.focus && calm(cam.focus) ? cam.focus : flock.find(calm);
    if (s) { purrIn = !purrIn; voice(s, purrIn ? 'purr' : 'purrOut', cam.focus === s ? .9 : .35); purrT = purrIn ? 1.55 : 2.0; } else purrT = 2;
  }
  if ((chirp -= dt) < 0) { chirp = rand(9, 22); const s = cam.focus && Math.random() < .5 ? cam.focus : pick(flock); if (s.st.name !== 'sleep') { voice(s, pick(['meow', 'meow', 'mrr', 'long'])); s.sp.mouth.v += 6; } }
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
  EV.next = 28;
  /* はじめは原画と同じ構図。しばらくして、ひとりでに全体へひく */
  setFocus(flock[0]); cam.yaw = cam.yawT = 0; cam.pitch = cam.pitchT = 0;
  for (let i = 0; i < 30; i++) updateCamera(.5);
  cam.look.copy(_goal); cam.dist = cam.baseD;
  updateCamera(.001);
  if (!DEV) setTimeout(() => { if (!touched && cam.mode === 'free') setFocus(null); }, 11000);
  draw();
  $('load').style.opacity = 0;
  setTimeout(() => { $('title').style.opacity = 0; }, 6000);
  requestAnimationFrame(frame);
  if (DEV) window.__dev = { updateFloor, THREE, flock, cam, set, post, begin, step, setFocus, setMode, renderer, scene, camera, EV, EVENTS, fireEvent, ACT, updateCamera, pause: v => { paused = v; }, render: draw, q: n => document.querySelector(`[data-q="${n}"]`).click() };
}, 30));
