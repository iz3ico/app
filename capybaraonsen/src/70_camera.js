/* ---------- 眺めるカメラ ---------- */
const CAM = { yaw: 0, pitch: .44, dist: 11.4, tgt: V3(0, .15, -.15), cur: null, focus: -1, vy: 0, vp: 0, fov: 38 };
/* 全景：湯全体と全員が画面に入る距離と中心を、画面の形に合わせて計算する */
const fitCam = new THREE.PerspectiveCamera();
function homeView() {
  const asp = innerWidth / innerHeight, tall = asp < .8;
  const v = { yaw: tall ? -.90 : 0, pitch: tall ? .72 : .40, fov: tall ? 50 : asp < 1.25 ? 44 : 36, tgt: V3(0, .15, -.2), dist: 14 };
  const pts = [];
  for (let a = 0; a < TAU; a += .35) { const [x, z] = poolEdge(a, .15); pts.push(V3(x, .1, z)); }
  for (const s of SEATS) { const y = s.land ? .9 : .35, r = .66 * s.size;
    pts.push(V3(s.x - r, y, s.z), V3(s.x + r, y, s.z), V3(s.x, y + r * 1.25, s.z), V3(s.x, y - .4, s.z + r * .7)); }
  const lim = tall ? { x: .93, lo: -.66, hi: .68 } : { x: .94, lo: -.80, hi: .66 };
  const p = V3(), right = V3(), up = V3();
  fitCam.fov = v.fov; fitCam.aspect = asp; fitCam.updateProjectionMatrix();
  for (let it = 0; it < 14; it++) {
    const cp = Math.cos(v.pitch);
    fitCam.position.set(v.tgt.x + Math.sin(v.yaw) * cp * v.dist, v.tgt.y + Math.sin(v.pitch) * v.dist, v.tgt.z + Math.cos(v.yaw) * cp * v.dist);
    fitCam.lookAt(v.tgt); fitCam.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const q of pts) { p.copy(q).project(fitCam); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const th = Math.tan(v.fov * PI / 360) * v.dist;
    right.setFromMatrixColumn(fitCam.matrixWorld, 0); up.setFromMatrixColumn(fitCam.matrixWorld, 1);
    v.tgt.addScaledVector(right, (x0 + x1) / 2 * th * asp).addScaledVector(up, ((y0 + y1) / 2 - (lim.lo + lim.hi) / 2) * th);
    v.dist = clamp(v.dist * Math.max((x1 - x0) / (lim.x * 2), (y1 - y0) / (lim.hi - lim.lo)), 9, 24);
  }
  return v;
}
/* 縦画面では斜めから眺めるので、子たちもそちらを向く */
function faceViewer() { const k = innerWidth / innerHeight < .8 ? -.7 : 0; for (const c of CAPYS) { c.viewTurn = k; } }
function goHome() { faceViewer(); const h = homeView(); CAM.focus = -1; CAM.follow = null; CAM.yaw = h.yaw + TAU * Math.round((CAM.yaw - h.yaw) / TAU); CAM.pitch = h.pitch; CAM.dist = h.dist; CAM.tgt.copy(h.tgt); CAM.fov = h.fov; }
function focusCapy(i) { CAM.focus = (i + CAPYS.length) % CAPYS.length; const c = CAPYS[CAM.focus]; CAM.follow = c; closeUp(c);
}
function closeUp(c) {
  CAM.dist = 3.9 * c.size * (innerWidth < innerHeight ? 1.35 : 1); CAM.pitch = .25; let y = c.yaw * .8; CAM.yaw = y + TAU * Math.round((CAM.yaw - y) / TAU); CAM.fov = 30; aimAt(c); }
function aimAt(q) { CAM.tgt.set(q.root.position.x, q.root.position.y + q.size * .62, q.root.position.z); }
function initCamera() {
  goHome(); CAM.cur = { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist * 1.16, tgt: CAM.tgt.clone(), fov: CAM.fov };
  const cv = renderer.domElement, pts = new Map(); let moved = 0, pinch = 0, downT = 0;
  cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) { moved = 0; downT = performance.now(); } else { moved = 99; pinch = 0; } wake(); });
  cv.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') wake(); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { const k = 3.6 / Math.max(500, innerHeight);
          CAM.yaw -= dx * k; CAM.pitch = clamp(CAM.pitch + dy * k, .07, 1.22); } }   // 指を右へ＝右を向く、上へ＝上を向く
    else if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoom(pinch / d); pinch = d; }
    wake(); });
  const up = e => { const had = pts.delete(e.pointerId); pinch = 0; if (had && !pts.size && moved <= 6 && performance.now() - downT < 500 && e.type === 'pointerup') pick(e.clientX, e.clientY); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0011)); wake(); }, { passive: false });
  addEventListener('keydown', e => { const k = e.key;
    if (k === 'ArrowLeft') CAM.yaw += .12; else if (k === 'ArrowRight') CAM.yaw -= .12;
    else if (k === 'ArrowUp') CAM.pitch = clamp(CAM.pitch - .07, .07, 1.22); else if (k === 'ArrowDown') CAM.pitch = clamp(CAM.pitch + .07, .07, 1.22);
    else if (k === '+' || k === '=') zoom(.9); else if (k === '-') zoom(1.11);
    else if (k === 'r' || k === 'R' || k === 'Escape') goHome(); else if (k >= '1' && k <= '7') focusCapy(+k - 1);
    else if (k === 'm' || k === 'M') $('#bSound').click(); else return; wake(); });
}
function zoom(f) { CAM.dist = clamp(CAM.dist * f, 2.6, 24); }
const ray = new THREE.Raycaster();
function pick(x, y) {
  ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera);
  let best = null, bd = 1e9; const sp = new THREE.Sphere(), hit = V3();
  for (const c of CAPYS) { sp.center.copy(c.root.position); sp.center.y += c.size * .55; sp.radius = c.size * .6;
    if (ray.ray.intersectSphere(sp, hit)) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = c; } } }
  if (MONKEY.root.visible) { sp.center.copy(MONKEY.root.position); sp.center.y += MONKEY.size * .55; sp.radius = MONKEY.size * .6;
    if (ray.ray.intersectSphere(sp, hit) && hit.distanceTo(camera.position) < bd) { CAM.follow = MONKEY; closeUp(MONKEY); SFX.uki(MONKEY); return; } }
  if (best) { focusCapy(best.i); SFX.squeak(best); }
}
function updateCamera(dt) {
  const c = CAM.cur, k = 1 - Math.exp(-dt * 3.4);
  if (CAM.follow) aimAt(CAM.follow);
  c.yaw += (CAM.yaw - c.yaw) * k; c.pitch += (CAM.pitch - c.pitch) * k; c.dist += (CAM.dist - c.dist) * k; c.tgt.lerp(CAM.tgt, k); c.fov += (CAM.fov - c.fov) * k;
  const cp = Math.cos(c.pitch);
  camera.position.set(c.tgt.x + Math.sin(c.yaw) * cp * c.dist, c.tgt.y + Math.sin(c.pitch) * c.dist, c.tgt.z + Math.cos(c.yaw) * cp * c.dist);
  const gy = Math.max(groundHeight(camera.position.x, camera.position.z) + .5, .55); if (camera.position.y < gy) camera.position.y = gy;
  camera.lookAt(c.tgt);
  if (Math.abs(camera.fov - c.fov) > .01) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
  // 正面からの眺めでは抜かない。回り込んだときだけ、手前の葉や柵を抜く
  U.camCut.value = Math.min(c.dist * .68, 9);
}
/* 操作しないと表示は消える */
let idleTimer = 0;
function wake() { document.body.classList.remove('idle'); clearTimeout(idleTimer); idleTimer = setTimeout(() => document.body.classList.add('idle'), 5000); }
