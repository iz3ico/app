/* ================= うさぎたち・カメラ・操作 ================= */
const DEFS = [   // 色は「原画の白」にかける色。いちばん上が原画の子
  { name: 'しらたま', size: 1.0,  base: [1, 1, 1], per: { energy: 1.0, sleepy: .9, social: 1.0, curious: 1.1, rolly: 1.0 } },
  { name: 'きなこ',   size: .93,  base: [1.0, .925, .775], per: { energy: 1.35, sleepy: .6, social: 1.1, curious: 1.2, rolly: 1.4 } },
  { name: 'もなか',   size: 1.03, base: [.93, .83, .70], fur: 1.15, per: { energy: .9, sleepy: 1.0, social: .9, curious: 1.0, rolly: 1.2 } },
  { name: 'ごま',     size: .96,  base: [.865, .872, .89], per: { energy: .9, sleepy: 1.0, social: .25, curious: 1.3, rolly: .7 } },        // ひとりが好き
  { name: 'くるみ',   size: .90,  base: [.82, .67, .52], pink: [.96, .75, .74], per: { energy: 1.5, sleepy: .55, social: 1.0, curious: 1.4, rolly: 1.1 } },   // よく動く
  { name: 'みたらし', size: 1.06, base: [1, .995, .99], base2: [.76, .57, .40], patch: [1.55, .57, 0, 1], per: { energy: 1.0, sleepy: 1.0, social: 1.1, curious: 1.0, rolly: 1.5 } },
  { name: 'だいふく', size: 1.26, base: [.995, .985, .975], fur: 1.2, eye: .9, eyeGap: 1.04, per: { energy: .55, sleepy: 2.4, social: .8, curious: .6, rolly: .8 } },   // 大きくて、よく寝る
  { name: 'こむぎ',   size: .76,  base: [1.0, .895, .80], eye: 1.14, earSize: [1, .93], earLean: [0, .78], per: { energy: 1.1, sleepy: .9, social: 2.4, curious: 1.3, rolly: 1.0 } },  // 耳が左右ちがう、くっつきたがり
];
const START = [[0, 3.4, 0], [5.4, .2, -.7], [-5.6, -.4, .75], [-6.2, 3.0, 1.3], [3.4, -4.2, -.35], [-2.9, -4.6, .3], [.5, -6.4, .05], [6.4, 2.9, -1.2]];
const FIRST = ['rest', 'look', 'nibble', 'look', 'hop', 'groom', 'sleep', 'rest'];
const SECOND = ['look', 'hop', 'walk', 'nibble', 'walk', 'flop', 'sleep', 'visit'];

/* 音の大きさと左右は、カメラからの位置で */
const _v = new THREE.Vector3();
function voice(s, kind, k = 1) {
  if (!Snd.ac) return;
  _v.set(s.x, .7, s.z);
  const d = _v.distanceTo(camera.position), focus = cam.focus === s ? 1.4 : cam.focus ? .5 : 1;
  _v.project(camera);
  Snd.play(kind, clamp(9 / (d + 2), 0, 1.1) * k * focus * (Math.abs(_v.x) > 1.3 ? .35 : 1), _v.x * .6, s.size);
}
function spawn() {
  DEFS.forEach((def, i) => {
    const s = new Bunny(def);
    [s.x, s.z] = START[i]; s.yaw = START[i][2];
    begin(s, FIRST[i]); s.st.dur = i ? rand(1.5, 4) + i * .8 : 10;
    s.plan = SECOND[i];
    if (!i) s.m.still = true;
    s.onStep = s => voice(s, 'step', .7);
    s.onLand = (s, h) => voice(s, 'land', clamp(.45 + h, .4, 1.1));
    s.onThud = s => voice(s, 'thud');
    s.onBump = (s, v) => voice(s, 'bump', clamp(v * 1.4, .3, 1));
    s.onGroom = s => voice(s, 'groom');
    s.onMunch = s => voice(s, 'munch');
    flock.push(s);
  });
}

const FOCUS_Y = 1.159;   // 原画と同じ目の高さ
const cam = { yaw: 0, pitch: 0, dist: 9, yawT: 0, pitchT: 0, zoom: 1, zoomT: 1, focus: null, top: false, look: new THREE.Vector3(0, FOCUS_Y, 0), baseD: 9, lift: 0 };
function fitDistance() {
  const asp = innerWidth / innerHeight;
  camera.fov = asp < 1 ? 22 : 18;
  camera.aspect = asp; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
}
const _c = new THREE.Vector3(), _f = new THREE.Vector3();
function updateCamera(dt) {
  const tanH = Math.tan(camera.fov * Math.PI / 360), asp = camera.aspect;
  if (cam.focus) {
    const s = cam.focus;
    _c.set(s.x, FOCUS_Y * s.size + (s.lift + s.perchY) * .7, s.z);
    cam.baseD = Math.max(1.385 / tanH, 1.34 / (tanH * asp)) * s.size;    // 原画と同じ大きさ（横1402×縦1122）
  } else {
    _c.set(0, 0, 0); for (const s of flock) _c.add(s.sphere.c); _c.divideScalar(flock.length); _c.y = .7;
    let rx = 0, rz = 0;                               // 画面の横・奥に、全員が入る距離
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    for (const s of flock) { const dx = s.x - _c.x, dz = s.z - _c.z; rx = Math.max(rx, Math.abs(dx * cy - dz * sy) + 1.55 * s.size); rz = Math.max(rz, Math.abs(dx * sy + dz * cy) + 1.55 * s.size); }
    const sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
    const want = clamp(Math.max(rx / (tanH * asp * .96), (rz * sp + 1.5 * cp) / (tanH * .8) + rz * cp * .55, asp < 1 ? rx / (tanH * asp * .96) + rz * cp * .55 : 0), 10, asp < 1 ? 90 : 62);
    cam.baseD = damp(cam.baseD, want, .8, dt);
  }
  cam.yaw = damp(cam.yaw, cam.yawT, 7, dt); cam.pitch = damp(cam.pitch, cam.pitchT, 6, dt); cam.zoom = damp(cam.zoom, cam.zoomT, 6, dt);
  cam.look.lerp(_c, 1 - Math.exp(-dt * (cam.focus ? 3 : 1.2)));
  let need = 0;                                       // 手前に誰かいるときは、少し上から見る
  if (cam.focus) {
    const s = cam.focus, sx = Math.sin(cam.yaw), sz = Math.cos(cam.yaw);
    for (const o of flock) {
      if (o === s) continue;
      const dx = o.x - s.x, dz = o.z - s.z, along = dx * sx + dz * sz, side = Math.abs(dx * sz - dz * sx);
      if (along > .5 && along < cam.dist && side < 1.1 * (o.size + s.size)) need = Math.max(need, Math.atan2(2.3 * o.size - .8 * s.size, Math.max(.8, along - .9 * o.size)));
    }
  }
  cam.lift = damp(cam.lift, clamp(need - cam.pitch, 0, .7), 2, dt);
  const pit = Math.min(1.45, cam.pitch + cam.lift);
  cam.dist = damp(cam.dist, cam.baseD * cam.zoom, 2.6, dt);
  camera.position.set(Math.sin(cam.yaw) * Math.cos(pit), Math.sin(pit), Math.cos(cam.yaw) * Math.cos(pit)).multiplyScalar(cam.dist).add(cam.look);
  camera.lookAt(cam.look);
  floorU.uYaw.value = cam.yaw;
  fogU.uFogA.value = cam.dist + 3; fogU.uFogB.value = cam.dist + 48;
}

const $ = id => document.getElementById(id);
function marks() {
  $('bAll').classList.toggle('on', !cam.focus && !cam.top); $('bTop').classList.toggle('on', !cam.focus && cam.top); $('bNext').classList.toggle('on', !!cam.focus);
  $('cap').style.opacity = cam.focus ? 1 : 0;
  if (cam.focus) $('cap').firstElementChild.textContent = cam.focus.name;
}
function setFocus(s, top = false) {
  if (s !== cam.focus) cam.zoomT = 1;
  cam.focus = s; cam.top = top; cam.auto = true;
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
    cam.pitchT = Math.min(cam.pitchT, .09);
  } else {
    cam.zoomT = 1;
    cam.pitchT = top ? 1.22 : innerWidth < innerHeight ? .42 : .27;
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
function nextBunny() { setFocus(flock[(flock.indexOf(cam.focus) + 1) % flock.length]); }
const ray = new THREE.Raycaster(), _sph = new THREE.Sphere();
function pickBunny(x, y) {
  ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, camera);
  let best = null, bd = 1e9;
  for (const s of flock) {
    _sph.set(s.sphere.c, s.sphere.r * 1.08);
    const hit = ray.ray.intersectSphere(_sph, _f);
    if (hit) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = s; } }
  }
  return best;
}

/* 指を右へ → 右を向く、上へ → 上を向く */
let idleAt = performance.now(), touched = false;
const wake = () => { touched = true; idleAt = performance.now(); document.body.classList.remove('idle'); };
function orbit(dx, dy) { cam.auto = false; cam.yawT -= dx * .0062; cam.pitchT = clamp(cam.pitchT + dy * .0048, 0, 1.4); }
const zoomBy = k => { cam.zoomT = clamp(cam.zoomT * k, .38, 2.2); };
const ptr = new Map(); let downAt = null, pinch = 0;
const el = renderer.domElement;
el.addEventListener('pointerdown', e => {
  Snd.start(); wake(); el.setPointerCapture(e.pointerId);
  ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  downAt = ptr.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 } : null;
  pinch = 0; el.classList.add('drag');
});
el.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; wake();
  if (ptr.size === 1) { orbit(dx, dy); if (downAt) downAt.moved += Math.abs(dx) + Math.abs(dy); }
  else if (ptr.size === 2) {
    const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch && d) zoomBy(pinch / d); pinch = d;
  }
});
const up = e => {
  if (!ptr.delete(e.pointerId)) return; pinch = 0;
  if (!ptr.size) el.classList.remove('drag');
  if (downAt && e.type === 'pointerup' && downAt.moved < 10 && performance.now() - downAt.t < 500) {
    document.body.classList.remove('noui');
    const s = pickBunny(e.clientX, e.clientY);
    if (s) { setFocus(s); voice(s, 'squeak'); s.sp.sy.v -= 1.2; }
  }
  downAt = null;
};
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
el.addEventListener('wheel', e => { e.preventDefault(); wake(); zoomBy(Math.exp(clamp(e.deltaY, -120, 120) * .0017)); }, { passive: false });
el.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
addEventListener('keydown', e => {
  Snd.start(); wake(); const k = e.key;
  if (k === 'ArrowLeft') orbit(-22, 0); else if (k === 'ArrowRight') orbit(22, 0);
  else if (k === 'ArrowUp') orbit(0, -18); else if (k === 'ArrowDown') orbit(0, 18);
  else if (k === '+' || k === '=') zoomBy(.88); else if (k === '-') zoomBy(1.14);
  else if (k === '0' || k === 'Escape') setFocus(null);
  else if (k === 't') setFocus(null, true);
  else if (k >= '1' && k <= String(flock.length)) setFocus(flock[+k - 1]);
  else if (k === 'n' || k === ' ') { e.preventDefault(); nextBunny(); }
  else if (k === 'm') $('bSound').click();
  else if (k === 'h') document.body.classList.toggle('noui');
});
$('bAll').onclick = () => { Snd.start(); wake(); setFocus(null); };
$('bTop').onclick = () => { Snd.start(); wake(); setFocus(null, true); };
$('bNext').onclick = () => { Snd.start(); wake(); nextBunny(); };
$('bSound').onclick = () => { wake(); Snd.toggle(); $('bSound').classList.toggle('on', Snd.on); $('bSound').textContent = Snd.on ? '音' : '音 なし'; };
addEventListener('resize', fitDistance);

let breathIn = false, chirp = 4, sniffT = 2;
function step(dt) {
  updateEvents(dt);
  for (const s of flock) {
    const o = think(s, dt);
    if (s.plan && s.last) { begin(s, s.plan); s.plan = null; }
    s.animate(dt, o);
  }
  collide(dt);
  updateFloor(flock);
  if (cam.focus && cam.auto) {   // 自分で回していなければ、顔の見える方へゆっくり回りこむ
    const d = wrapA(cam.focus.yaw - cam.yawT); if (Math.abs(d) > 1.0) cam.yawT += d * Math.min(1, dt * .7);
  }
  updateCamera(dt);
  const tanH = Math.tan(camera.fov * Math.PI / 360), H = renderer.domElement.height;
  for (const s of flock) s.lod(s.size * 2.3 / (2 * tanH * camera.position.distanceTo(s.sphere.c)) * H);
  const f = cam.focus && cam.focus.st.name === 'sleep' ? cam.focus : flock.find(s => s.st.name === 'sleep');   // 寝息
  if (f) { const inNow = Math.cos(f.breath) > 0; if (inNow !== breathIn) { breathIn = inNow; voice(f, inNow ? 'in' : 'out', cam.focus === f ? 1 : .5); } }
  if ((chirp -= dt) < 0) { chirp = rand(5, 13); const s = pick(flock); if (s.st.name !== 'sleep') { voice(s, 'squeak'); s.sp.mouth.v += 5; } }
  if ((sniffT -= dt) < 0) { sniffT = rand(2.5, 6); const s = cam.focus || pick(flock); if (s.st.name !== 'sleep') voice(s, 'sniff', .8); }
  Snd.music(dt);
  if (cam.focus) { const t = LABEL[cam.focus.st.name] || ''; const c = $('cap').lastElementChild; if (c.textContent !== t) c.textContent = t; }
}

let last = 0, paused = false, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - (last || now)) / 1000; last = now;
  if (paused) return;
  const dt = clamp(raw, .001, 1 / 20);
  step(dt);
  draw();
  if (performance.now() - idleAt > 6000) document.body.classList.add('idle');
  /* 重い端末では、少しずつ解像度を下げる */
  if (raw > 1 / 40 && raw < .5) slow++; if (++frames === 90) { if (slow > 45 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - .35); renderer.setPixelRatio(pixelRatio); fitDistance(); } frames = slow = 0; }
}

requestAnimationFrame(() => setTimeout(() => {
  spawn(); fitDistance();
  if (!Snd.on) { $('bSound').classList.remove('on'); $('bSound').textContent = '音 なし'; }
  for (let i = 0; i < 20; i++) step(1 / 30);
  EV.next = 22;
  /* はじめは原画と同じ構図。しばらくして、ひとりでに全体へひく */
  setFocus(flock[0]); cam.yaw = cam.yawT = 0; cam.pitch = cam.pitchT = 0;
  for (let i = 0; i < 20; i++) updateCamera(.5);
  cam.look.copy(_c); cam.dist = cam.baseD;
  updateCamera(.001);
  if (!DEV) setTimeout(() => { if (!touched) setFocus(null); }, 10000);
  draw();
  $('load').style.opacity = 0;
  setTimeout(() => { $('title').style.opacity = 0; }, 6000);
  requestAnimationFrame(frame);
  if (DEV) window.__dev = { flock, cam, begin, step, setFocus, renderer, scene, camera, EV, fireEvent, ACT, pause: v => { paused = v; }, render: draw };
}, 30));
