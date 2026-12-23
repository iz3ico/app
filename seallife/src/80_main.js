/* ================= 群れ・カメラ・操作 ================= */
const DEFS = [   // 色は「原画の白」にかける色。もちが原画の子
  { name: 'もち', curl: 0,      size: 1.08, shape: { fat: 1.00, len: 1.00, head: 1.00, muzzle: 1.00, eye: 1.00, eyeGap: 1.00, flip: 1.0 },  back: 0xffffff, belly: 0xffffff, spot: 0xd8d6d8, muzzle: 0xbdbbbd, spots: 0,   mottle: 1.0,  fur: .016, whisker: 0x756e6a, per: { energy: .9, sleepy: 1.0, curious: 1.1, rolly: 1.2, social: 1.0 } },
  { name: 'ごま', curl: -1,     size: .90,  shape: { fat: .98,  len: 1.04, head: .98,  muzzle: .96,  eye: 1.04, eyeGap: 1.02, flip: 1.05 }, back: 0xdfe1e6, belly: 0xfafafa, spot: 0x9a9ca4, muzzle: 0xb4b2b5, spots: .7,  mottle: 1.25, fur: .016, whisker: 0x807a78, per: { energy: 1.25, sleepy: .7, curious: 1.3, rolly: 1.1, social: 1.2 } },
  { name: 'きなこ', curl: 0.6,  size: .96,  shape: { fat: 1.03, len: .97,  head: 1.00, muzzle: 1.08, eye: .95,  eyeGap: .97,  flip: .95 },  back: 0xf6e3c8, belly: 0xfff7ea, spot: 0xd6bd9c, muzzle: 0xc9b29c, spots: .25, mottle: .5,   fur: .022, whisker: 0x97877a, per: { energy: 1.0, sleepy: 1.0, curious: 1.0, rolly: 1.5, social: 1.0 } },
  { name: 'しらたま', curl: 0,  size: .66,  shape: { fat: 1.02, len: .90,  head: 1.06, muzzle: .94,  eye: 1.18, eyeGap: 1.02, flip: .92 },  back: 0xffffff, belly: 0xffffff, spot: 0xe6e4e2, muzzle: 0xcac6c5, spots: 0,   mottle: .15,  fur: .03,  whisker: 0x9d9794, per: { energy: 1.35, sleepy: 1.0, curious: 1.6, rolly: 1.0, social: 1.5 } },
  { name: 'おはぎ', curl: -0.7, size: 1.02, shape: { fat: 1.03, len: 1.02, head: .97,  muzzle: 1.05, eye: .94,  eyeGap: 1.03, flip: 1.05 }, back: 0xb9b3b1, belly: 0xe2ddd8, spot: 0x8d8785, muzzle: 0xaba6a5, spots: .45, mottle: 1.2,  fur: .018, whisker: 0x5b5654, per: { energy: .85, sleepy: 1.1, curious: .8, rolly: .9, social: .8 } },
  { name: 'だいふく', curl: 0.8, size: 1.34, shape: { fat: 1.06, len: .97, head: .97,  muzzle: 1.10, eye: .86,  eyeGap: 1.04, flip: .92 },  back: 0xf6f3ef, belly: 0xfffdf9, spot: 0xdcd6d0, muzzle: 0xc0bab7, spots: .25, mottle: .6,   fur: .022, whisker: 0x857e7a, per: { energy: .55, sleepy: 1.6, curious: .6, rolly: .8, social: .7 } },
  { name: 'あずき', curl: -1,   size: .80,  shape: { fat: 1.00, len: .95,  head: 1.03, muzzle: 1.0,  eye: 1.1,  eyeGap: .97,  flip: 1.0 },  back: 0xe6d6d6, belly: 0xfbf3f1, spot: 0xbfaaab, muzzle: 0xbcaeae, spots: .45, mottle: .7,   fur: .024, whisker: 0x7e7173, per: { energy: 1.2, sleepy: .8, curious: 1.2, rolly: 1.3, social: 1.3 } },
];
const START = [[0, 3.0, -.15], [3.0, .9, -.9], [-3.6, -.3, .8], [2.4, 2.5, -.7], [3.6, -2.5, -.6], [-.5, -1.9, .25], [-3.2, 2.4, .7]];   // もち（原画の子）がいちばん手前
const FIRST = ['rest', 'look', 'rest', 'watch', 'yawn', 'sleep', 'rest'];
const SECOND = ['yawn', 'visit', 'roll', 'crawl', 'sleep', 'sleep', 'belly'];

/* 音の大きさは、カメラからの近さで */
const _v = new THREE.Vector3();
function voice(s, kind, k = 1) {
  if (!Snd.ac) return;
  _v.set(s.x, .7, s.z);
  const d = _v.distanceTo(camera.position), focus = cam.focus === s ? 1.5 : 1;
  _v.project(camera);
  Snd.play(kind, clamp(8 / (d + 1.5), 0, 1.1) * k * focus * (Math.abs(_v.x) > 1.3 ? .35 : 1), _v.x * .6, s.size);
}
function spawn() {
  DEFS.forEach((def, i) => {
    const s = new Seal(def);
    s.per = def.per; s.breathRate = def.breathRate = 1.9 / Math.sqrt(def.size) * rand(.9, 1.1);
    [s.x, s.z] = START[i]; s.yaw = START[i][2];
    s.clock = 0; s.ready = {}; s.last = ''; s.before = ''; s.tailT = rand(5); s.tailBurst = 0;
    begin(s, FIRST[i]); s.st.dur = i ? rand(1.5, 4) + i * .9 : 9;
    s.plan = SECOND[i];
    s.onSlide = s => voice(s, 'slide', .8);
    s.onRollThud = (s, v) => { voice(s, 'thud', clamp(v / 3.5, .3, 1)); voice(s, 'slide', .7); };
    s.onBump = (s, v) => voice(s, 'bump', clamp(v * 1.3, .3, 1));
    s.onSlap = s => voice(s, 'slap');
    s.onYawn = s => voice(s, 'yawn');
    s.onSneeze = s => voice(s, 'sneeze');
    s.onPop = s => voice(s, 'pop');
    flock.push(s);
  });
}

const cam = { yaw: .2, pitch: .26, dist: 28, yawT: .2, pitchT: .26, zoom: 1, zoomT: 1, focus: null, look: new THREE.Vector3(0, .6, 0), baseD: 28 };
function fitDistance() {
  const asp = innerWidth / innerHeight;
  camera.fov = asp < 1 ? 24 : 18;
  camera.aspect = asp; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
}
const _c = new THREE.Vector3(), _f = new THREE.Vector3();
function updateCamera(dt) {
  const tanH = Math.tan(camera.fov * Math.PI / 360), asp = camera.aspect;
  if (cam.focus) {
    const s = cam.focus;
    _c.copy(s.spheres[0].c).lerp(s.spheres[1].c, .5); _c.y = .6 * s.size;
    cam.baseD = Math.max(1.14 * s.size / tanH, 1.34 * s.size / (tanH * asp));   // 原画と同じくらいの大きさ
  } else {
    _c.set(0, 0, 0); for (const s of flock) _c.add(s.spheres[0].c); _c.divideScalar(flock.length); _c.y = .55;
    let rx = 0, rz = 0;                              // 画面の横・奥に、全員が入る距離
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    for (const s of flock) { const dx = s.x - _c.x, dz = s.z - _c.z; rx = Math.max(rx, Math.abs(dx * cy - dz * sy) + 1.4 * s.size); rz = Math.max(rz, Math.abs(dx * sy + dz * cy) + 1.4 * s.size); }
    const want = clamp(Math.max(rx / (tanH * asp * .98), (rz * Math.sin(cam.pitch) + 1.2) / (tanH * .82) + rz * Math.cos(cam.pitch) * .5,
      asp < 1 ? rx / (tanH * asp * .98) + rz * Math.cos(cam.pitch) * .7 : 0), 9, asp < 1 ? 72 : 46);
    cam.baseD = damp(cam.baseD, want, .7, dt);
  }
  cam.yaw = damp(cam.yaw, cam.yawT, 7, dt); cam.pitch = damp(cam.pitch, cam.pitchT, 7, dt); cam.zoom = damp(cam.zoom, cam.zoomT, 6, dt);
  cam.look.lerp(_c, 1 - Math.exp(-dt * (cam.focus ? 2.6 : 1.1)));
  let need = 0;                                        // 手前に誰かいるときは、少し上から見る
  if (cam.focus) {
    const s = cam.focus, sx = Math.sin(cam.yaw), sz = Math.cos(cam.yaw);
    for (const o of flock) {
      if (o === s) continue;
      const dx = o.x - s.x, dz = o.z - s.z, along = dx * sx + dz * sz, side = Math.abs(dx * sz - dz * sx);
      if (along > .4 && along < cam.dist && side < 1.05 * o.size + .8 * s.size) need = Math.max(need, Math.atan2(1.5 * o.size - .35 * s.size, Math.max(.6, along - .8 * o.size)));
    }
  }
  cam.lift = damp(cam.lift || 0, clamp(need - cam.pitch, 0, .75), 2.2, dt);
  const pit = cam.pitch + cam.lift;
  cam.dist = damp(cam.dist, cam.baseD * cam.zoom, 2.6, dt);
  camera.position.set(Math.sin(cam.yaw) * Math.cos(pit), Math.sin(pit), Math.cos(cam.yaw) * Math.cos(pit)).multiplyScalar(cam.dist).add(cam.look);
  camera.lookAt(cam.look);
  G.uCamYaw.value = cam.yaw;
}

const $ = id => document.getElementById(id);
function setFocus(s) {
  if (s !== cam.focus) cam.zoomT = 1;
  cam.focus = s;
  if (s) {   // 寄るときは、顔の見える斜め前から
    let want = s.yaw + .505, best = 1e9;                  // 原画と同じ向き。手前に誰かいたら、顔の見える別の向きへ
    [.505, -.505, 1.1, -1.1, 1.75, -1.75].forEach((off, k) => {
      const a = s.yaw + off, sx = Math.sin(a), sz = Math.cos(a); let n = k * .12;
      for (const o of flock) {
        if (o === s) continue;
        const dx = o.x - s.x, dz = o.z - s.z, along = dx * sx + dz * sz, side = Math.abs(dx * sz - dz * sx);
        if (along > .2 && along < 16 && side < o.size + s.size) n += 3 * o.size / Math.max(1, along * .5);
      }
      if (n < best) { best = n; want = a; }
    });
    cam.yawT = cam.yaw + Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw));
  }
  if (s) cam.pitchT = Math.min(cam.pitchT, .05);
  else cam.pitchT = Math.max(cam.pitchT, innerWidth < innerHeight ? .46 : .3);
  if (!s && innerWidth < innerHeight && flock.length) {   // 縦長の画面では、横に広がらない向きから見わたす
    let best = cam.yaw, bw = 1e9;
    for (let k = -8; k <= 8; k++) {
      const a = cam.yaw + k * .2, c = Math.cos(a), sn = Math.sin(a);
      let lo = 1e9, hi = -1e9; for (const o of flock) { const u = o.x * c - o.z * sn; lo = Math.min(lo, u - o.size); hi = Math.max(hi, u + o.size); }
      const w = hi - lo + Math.abs(k) * .12; if (w < bw) { bw = w; best = a; }
    }
    cam.yawT = best;
  }
  $('bAll').classList.toggle('on', !s); $('bNext').classList.toggle('on', !!s);
  $('cap').style.opacity = s ? 1 : 0;
  if (s) $('cap').firstElementChild.textContent = s.name;
}
function nextSeal() { setFocus(flock[(flock.indexOf(cam.focus) + 1) % flock.length]); }
const ray = new THREE.Raycaster();
function pickSeal(x, y) {
  ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, camera);
  let best = null, bd = 1e9;
  for (const s of flock) for (const sp of s.spheres) {
    const hit = ray.ray.intersectSphere(new THREE.Sphere(sp.c, sp.r * 1.08), _f);
    if (hit) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = s; } }
  }
  return best;
}

/* 指を右へ → 右を向く、上へ → 上を向く */
let idleAt = performance.now();
let touched = false;
const wake = () => { touched = true; idleAt = performance.now(); document.body.classList.remove('idle'); };
function orbit(dx, dy) { cam.yawT -= dx * .0062; cam.pitchT = clamp(cam.pitchT + dy * .0048, .05, 1.3); }
const zoomBy = k => { cam.zoomT = clamp(cam.zoomT * k, .42, 2.2); };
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
    const s = pickSeal(e.clientX, e.clientY);
    if (s) setFocus(s);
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
  else if (k >= '1' && k <= String(flock.length)) setFocus(flock[+k - 1]);
  else if (k === 'n' || k === ' ') { e.preventDefault(); nextSeal(); }
  else if (k === 'm') $('bSound').click();
  else if (k === 'h') document.body.classList.toggle('noui');
});
$('bAll').onclick = () => { Snd.start(); wake(); setFocus(null); };
$('bNext').onclick = () => { Snd.start(); wake(); nextSeal(); };
$('bSound').onclick = () => { wake(); Snd.toggle(); $('bSound').classList.toggle('on', Snd.on); $('bSound').textContent = Snd.on ? '音' : '音 なし'; };
addEventListener('resize', fitDistance);

let breathIn = false;
function step(dt) {
  for (const s of flock) {
    const o = think(s, dt);
    if (s.plan && s.last) { begin(s, s.plan); s.plan = null; }
    s.animate(dt, o);
  }
  collide(dt);
  updateFloor(flock);
  updateCamera(dt);
  const f = cam.focus || flock.find(s => s.st.name === 'sleep');   // 寝息
  if (f) { const inNow = Math.cos(f.breath) > 0; if (inNow !== breathIn) { breathIn = inNow; voice(f, inNow ? 'in' : 'out', cam.focus ? 1 : .6); } }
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
  /* 重い端末では、少しだけ解像度を下げる */
  if (raw > 1 / 40 && raw < .5) slow++; if (++frames === 90) { if (slow > 45 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - .35); renderer.setPixelRatio(pixelRatio); fitDistance(); } frames = slow = 0; }
}

requestAnimationFrame(() => setTimeout(() => {
  spawn(); fitDistance(); if (innerWidth < innerHeight) cam.pitch = cam.pitchT = .46;
  if (!Snd.on) { $('bSound').classList.remove('on'); $('bSound').textContent = '音 なし'; }
  for (let i = 0; i < 40; i++) step(1 / 30);
  /* はじめは原画と同じ構図。しばらくして、ひとりでに全体へひく */
  setFocus(flock[0]); cam.yaw = cam.yawT = flock[0].yaw + .505; cam.pitch = cam.pitchT;
  for (let i = 0; i < 20; i++) updateCamera(.5);
  cam.look.copy(_c); cam.dist = cam.baseD;
  if (!DEV) setTimeout(() => { if (!touched) setFocus(null); }, 11000);
  draw();
  $('load').style.opacity = 0;
  setTimeout(() => { $('title').style.opacity = 0; }, 5200);
  requestAnimationFrame(frame);
  if (DEV) window.__dev = { flock, cam, begin, step, setFocus, renderer, scene, camera, pause: v => { paused = v; }, render: draw, uniforms: G };
}, 30));
