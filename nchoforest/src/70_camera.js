/* ---------- 眺めるカメラ ---------- */
const CAM = { yaw: 0, pitch: .3, dist: 13, tgt: V3(0, .7, 0), fov: 36, cur: null, focus: -1, follow: null, top: false };
const PMIN = .06, PMAX = 1.35;
function homeView() {
  const a = innerWidth / innerHeight;
  if (a < .8) return { pitch: .50, dist: 14.4, fov: 48, tgt: V3(0, .45, .2) };
  if (a < 1.3) return { pitch: .38, dist: 14, fov: 42, tgt: V3(0, .65, 0) };
  return { pitch: .30, dist: 13.4, fov: 34, tgt: V3(0, .8, -.1) };
}
const unwind = y => y + TAU * Math.round((CAM.yaw - y) / TAU);
function goHome() { const h = homeView(); CAM.focus = -1; CAM.follow = null; CAM.top = false; CAM.yaw = unwind(0); CAM.pitch = h.pitch; CAM.dist = h.dist; CAM.tgt.copy(h.tgt); CAM.fov = h.fov; }
function goTop() { const h = homeView(); CAM.focus = -1; CAM.follow = null; CAM.top = true; CAM.yaw = unwind(0); CAM.pitch = 1.18; CAM.dist = h.dist * 1.12; CAM.tgt.set(0, .2, 0); CAM.fov = h.fov; }
function aimAt(n) { const y = n.M.root.position.y + n.sink; CAM.tgt.set(n.x, y - n.sink * .7 + n.h * .55 - (n.state === 'float' ? .2 : 0), n.z); }
function focusNcho(i) {
  CAM.focus = (i + NCHOS.length) % NCHOS.length; const n = NCHOS[CAM.focus]; CAM.follow = n; CAM.top = false;
  CAM.fov = 30; CAM.dist = (2.6 + n.h * 2.5) * (innerWidth < innerHeight ? 1.5 : 1); CAM.pitch = n.state === 'float' ? .7 : n.sink > .2 ? .42 : .2; CAM.yaw = unwind(clamp(n.yaw, -.9, .9) * .6); aimAt(n);
}
function zoom(f) { CAM.dist = clamp(CAM.dist * f, 2.2, 19); }
const ray = new THREE.Raycaster();
function pick(x, y) {
  ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera);
  let best = null, bd = 1e9; const sp = new THREE.Sphere(), hit = V3();
  for (const n of NCHOS) { const buried = n.sink > .15; sp.center.set(n.x, n.M.root.position.y + n.sink + (buried ? .15 : n.h * .5), n.z); sp.radius = buried ? .42 : Math.max(.38, n.h * .55);
    if (ray.ray.intersectSphere(sp, hit)) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = n; } } }
  if (best) { focusNcho(best.i); SFX.squeak(best); best.sv -= 2.2; best.swv += 4; if (['idle', 'rest'].includes(best.state)) setState(best, 'look'); }
}
function initCamera() {
  goHome(); CAM.cur = { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist * 1.15, tgt: CAM.tgt.clone(), fov: CAM.fov };
  const cv = renderer.domElement, pts = new Map(); let moved = 0, pinch = 0, downT = 0;
  cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) { moved = 0; downT = performance.now(); } else { moved = 99; pinch = 0; } wake(); });
  cv.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') wake(); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { const k = 3.6 / Math.max(500, innerHeight);
          CAM.yaw -= dx * k; CAM.pitch = clamp(CAM.pitch + dy * k, PMIN, PMAX); } }   // 指を右へ＝右を向く、上へ＝上を向く
    else if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch && d) zoom(pinch / d); pinch = d; }
    wake(); });
  const up = e => { const had = pts.delete(e.pointerId); pinch = 0; if (had && !pts.size && moved <= 6 && performance.now() - downT < 500 && e.type === 'pointerup') pick(e.clientX, e.clientY); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0012)); wake(); }, { passive: false });
  addEventListener('keydown', e => { const k = e.key;
    if (k === 'ArrowLeft') CAM.yaw += .12; else if (k === 'ArrowRight') CAM.yaw -= .12;
    else if (k === 'ArrowUp') CAM.pitch = clamp(CAM.pitch - .07, PMIN, PMAX); else if (k === 'ArrowDown') CAM.pitch = clamp(CAM.pitch + .07, PMIN, PMAX);
    else if (k === '+' || k === '=') zoom(.9); else if (k === '-') zoom(1.11);
    else if (k === 'r' || k === 'R' || k === 'Escape') goHome(); else if (k === 't' || k === 'T') goTop(); else if (k >= '1' && k <= '9') focusNcho(+k - 1);
    else if (k === 'm' || k === 'M') $('#bSound').click(); else return; wake(); });
}
function updateCamera(dt) {
  const c = CAM.cur, k = 1 - Math.exp(-dt * 3.2);
  if (CAM.follow) aimAt(CAM.follow);
  c.yaw += (CAM.yaw - c.yaw) * k; c.pitch += (CAM.pitch - c.pitch) * k; c.dist += (CAM.dist - c.dist) * k; c.tgt.lerp(CAM.tgt, k); c.fov += (CAM.fov - c.fov) * k;
  const cp = Math.cos(c.pitch);
  camera.position.set(c.tgt.x + Math.sin(c.yaw) * cp * c.dist, c.tgt.y + Math.sin(c.pitch) * c.dist, c.tgt.z + Math.cos(c.yaw) * cp * c.dist);
  const gy = groundHeight(camera.position.x, camera.position.z) + .35; if (camera.position.y < gy) camera.position.y = gy;
  camera.lookAt(c.tgt);
  if (Math.abs(camera.fov - c.fov) > .01) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
  U.camCut.value = Math.min(c.dist * .66, 8.5);
}
/* 操作しないと表示は消える */
let idleTimer = 0;
function wake() { document.body.classList.remove('idle'); clearTimeout(idleTimer); idleTimer = setTimeout(() => document.body.classList.add('idle'), 7000); }
