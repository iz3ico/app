// ================= UI helpers =================
const STEPS = ['材料をえらぶ', 'ボウルに入れる', 'まぜる', 'こねる', '成形する', '発酵させる', 'オーブンに入れる', '焼く', '取り出す', '切って眺める'];
function setStep(n) {
  $('stepT').innerHTML = `<b>${n} / 10</b>${STEPS[n - 1]}`;
  $('dots').innerHTML = STEPS.map((_, i) => `<i class="${i + 1 < n ? 'd' : i + 1 === n ? 'c' : ''}"></i>`).join('');
}
let hintT = 0;
function setHint(main, sub = '') { const h = $('hint'); if (!main) { h.classList.add('hide'); return; } h.innerHTML = main + (sub ? `<small>${sub}</small>` : ''); h.classList.remove('hide'); }
let toastTO = 0;
function toast(t, ms = 1600) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastTO); toastTO = setTimeout(() => e.classList.remove('show'), ms); }
function setMeter(label, v, band, txt) {
  const m = $('meter'); if (label == null) { m.classList.remove('on'); return; }
  m.classList.add('on'); $('mL').textContent = label; $('mB').style.width = (clamp(v) * 100).toFixed(1) + '%';
  const u = $('mT'); if (band) { u.style.display = 'block'; u.style.left = band[0] * 100 + '%'; u.style.width = (band[1] - band[0]) * 100 + '%'; } else u.style.display = 'none';
  $('mV').textContent = txt ?? Math.round(clamp(v) * 100) + '%';
}
const ACT = {};
function setActs(list) {
  const box = $('acts'); box.innerHTML = ''; for (const k in ACT) delete ACT[k];
  for (const a of list) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ab ' + (a.cls || ''); b.innerHTML = (a.icon ? `<span class="ic">${a.icon}</span>` : '') + (a.label || '');
    if (a.title) b.title = a.title;
    if (a.hold) {
      const on = e => { e.preventDefault(); b.classList.add('on'); a.hold(true); AUD.unlock(); };
      const off = e => { if (!b.classList.contains('on')) return; b.classList.remove('on'); a.hold(false); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
      b.addEventListener('contextmenu', e => e.preventDefault());
    } else b.addEventListener('click', e => { AUD.unlock(); AUD.click(); a.on && a.on(e); });
    if (a.disabled) b.disabled = true;
    box.appendChild(b); if (a.id) ACT[a.id] = b;
  }
}
function enableAct(id, on = true) { if (ACT[id]) { ACT[id].disabled = !on; ACT[id].style.opacity = on ? 1 : 0.45; } }

// ================= tweens =================
const TWEENS = [];
function tween(dur, fn, ease = t => t * t * (3 - 2 * t)) { return new Promise(res => TWEENS.push({ t: 0, dur, fn, ease, res })); }
function updTweens(dt) { for (let i = TWEENS.length - 1; i >= 0; i--) { const w = TWEENS[i]; w.t += dt; const k = clamp(w.t / w.dur); w.fn(w.ease(k), k); if (k >= 1) { TWEENS.splice(i, 1); w.res(); } } }
const wait = s => tween(s, () => { });
function arc(obj, to, h, dur, rotTo) {
  const from = obj.position.clone(), r0 = obj.rotation.y;
  return tween(dur, t => { obj.position.lerpVectors(from, to, t); obj.position.y += Math.sin(Math.PI * t) * h; if (rotTo != null) obj.rotation.y = lerp(r0, rotTo, t); });
}

// ================= camera =================
const CAM = { pos: new THREE.Vector3(0, 0.56, 0.38), look: new THREE.Vector3(0, 0.02, -0.06), tp: new THREE.Vector3(0, 0.56, 0.38), tl: new THREE.Vector3(0, 0.02, -0.06), zoom: 1, zoomT: 1, orbit: null, k: 3.2, t: 0, par: new THREE.Vector2() };
const VIEWS = {
  wide: [[0.0, 0.6, 0.4], [-0.02, 0.0, -0.12]],
  select: [[-0.16, 0.5, 0.26], [-0.2, 0.03, -0.24]],
  bowl: [[-0.33, 0.4, 0.14], [-0.4, 0.03, -0.1]],
  board: [[0.03, 0.34, 0.2], [0.03, 0.02, -0.045]],
  boardLow: [[0.03, 0.27, 0.19], [0.03, 0.03, -0.04]],
};
function portraitK() { return camera.aspect < 0.8 ? 1.55 : camera.aspect < 1.2 ? 1.25 : 1; }
function view(name, k = 3.2) { const v = VIEWS[name]; CAM.orbit = null; setView(new THREE.Vector3(...v[0]), new THREE.Vector3(...v[1]), k); }
function setView(p, l, k = 3.2) { CAM.tp.copy(p); CAM.tl.copy(l); CAM.k = k; CAM.orbit = null; }
function ovenView() {
  const c = OVEN.cav, g = OVEN.g; g.updateMatrixWorld();
  const look = new THREE.Vector3(c.cx, c.cy - 0.01, 0).applyMatrix4(g.matrixWorld);
  const p = new THREE.Vector3(c.cx - 0.02, c.cy + 0.13, c.D / 2 + 0.34).applyMatrix4(g.matrixWorld);
  setView(p, look, 2.4);
}
function updCamera(dt) {
  CAM.t += dt;
  CAM.zoom = damp(CAM.zoom, CAM.zoomT, 6, dt);
  let tp = CAM.tp, tl = CAM.tl;
  if (CAM.orbit) {
    const o = CAM.orbit; o.yaw = damp(o.yaw, o.yawT, 8, dt); o.pitch = damp(o.pitch, o.pitchT, 8, dt); o.dist = damp(o.dist, o.distT, 6, dt);
    tl = o.center; tp = new THREE.Vector3(Math.sin(o.yaw) * Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(o.yaw) * Math.cos(o.pitch)).multiplyScalar(o.dist * portraitK()).add(o.center);
  }
  CAM.pos.x = damp(CAM.pos.x, tp.x, CAM.k, dt); CAM.pos.y = damp(CAM.pos.y, tp.y, CAM.k, dt); CAM.pos.z = damp(CAM.pos.z, tp.z, CAM.k, dt);
  CAM.look.x = damp(CAM.look.x, tl.x, CAM.k, dt); CAM.look.y = damp(CAM.look.y, tl.y, CAM.k, dt); CAM.look.z = damp(CAM.look.z, tl.z, CAM.k, dt);
  const off = CAM.pos.clone().sub(CAM.look);
  if (!CAM.orbit) off.multiplyScalar(portraitK());
  off.multiplyScalar(CAM.zoom);
  camera.position.copy(CAM.look).add(off);
  // subtle breathing sway and pointer parallax
  const sw = SET.sway ? 1 : 0;
  camera.position.x += sw * (Math.sin(CAM.t * 0.37) * 0.0025 + CAM.par.x * 0.006);
  camera.position.y += sw * (Math.sin(CAM.t * 0.53 + 1) * 0.0018 + CAM.par.y * 0.004);
  camera.lookAt(CAM.look);
}

// ================= input =================
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const PTR = { down: false, x: 0, y: 0, sx: 0, sy: 0, id: -1, touches: new Map(), pinch: 0, moved: 0, t0: 0 };
function setNDC(x, y) { ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); }
function hitPlaneY(x, y, py) { setNDC(x, y); const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -py), out = new THREE.Vector3(); return ray.ray.intersectPlane(pl, out) ? out : null; }
function hitObj(x, y, objs) { setNDC(x, y); const h = ray.intersectObjects(objs, true); return h[0] || null; }
function pickAt(x, y) { setNDC(x, y); const h = ray.intersectObjects(PICKS.map(p => p.obj), true); for (const q of h) { if (q.object.userData.pick) return q.object.userData.pick; } return null; }
function hitDough(x, y) { setNDC(x, y); DG.mesh.updateMatrixWorld(); const h = ray.intersectObject(DG.mesh, false); return h[0] || null; }
canvas.addEventListener('pointerdown', e => {
  AUD.unlock();
  PTR.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (PTR.touches.size === 2) { const [a, b] = [...PTR.touches.values()]; PTR.pinch = Math.hypot(a.x - b.x, a.y - b.y); if (PTR.down) { PTR.down = false; G.cur.up && G.cur.up(PTR, true); } return; }
  if (PTR.touches.size > 2) return;
  canvas.setPointerCapture(e.pointerId);
  Object.assign(PTR, { down: true, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, id: e.pointerId, moved: 0, t0: performance.now() });
  G.cur && G.cur.down && G.cur.down(PTR);
});
canvas.addEventListener('pointermove', e => {
  if (PTR.touches.has(e.pointerId)) PTR.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (PTR.touches.size === 2) {
    const [a, b] = [...PTR.touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (PTR.pinch > 0) zoomBy(PTR.pinch / d);
    PTR.pinch = d; return;
  }
  const dx = e.clientX - PTR.x, dy = e.clientY - PTR.y;
  PTR.x = e.clientX; PTR.y = e.clientY; if (PTR.down) PTR.moved += Math.hypot(dx, dy);
  CAM.par.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1));
  G.cur && G.cur.move && G.cur.move(PTR, dx, dy);
});
const endPtr = e => {
  PTR.touches.delete(e.pointerId);
  if (PTR.touches.size < 2) PTR.pinch = 0;
  if (e.pointerId !== PTR.id || !PTR.down) return;
  PTR.down = false; G.cur && G.cur.up && G.cur.up(PTR);
};
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
function zoomBy(f) {
  if (CAM.orbit) { CAM.orbit.distT = clamp(CAM.orbit.distT * f, CAM.orbit.min, CAM.orbit.max); return; }
  CAM.zoomT = clamp(CAM.zoomT * f, 0.45, 1.25);
}
addEventListener('keydown', e => { if (e.key === ' ' && G.cur && G.cur.key) { e.preventDefault(); G.cur.key(e.type); } });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 58 : 48; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); if (composer) { composer.setSize(innerWidth, innerHeight); } PART.mat.uniforms.uScale.value = innerHeight * DPR; sizeCutCanvas(); });
// knife-line overlay (screen space)
const CUTC = $('cutline'), CUTX = CUTC.getContext('2d');
function sizeCutCanvas() { CUTC.width = innerWidth * DPR; CUTC.height = innerHeight * DPR; CUTC.style.width = innerWidth + 'px'; CUTC.style.height = innerHeight + 'px'; }
sizeCutCanvas();
function drawCutLine(a, b) {
  CUTX.clearRect(0, 0, CUTC.width, CUTC.height); if (!a) return;
  CUTX.save(); CUTX.scale(DPR, DPR); CUTX.strokeStyle = 'rgba(255,246,232,.9)'; CUTX.lineWidth = 2; CUTX.setLineDash([8, 6]); CUTX.beginPath(); CUTX.moveTo(a.x, a.y); CUTX.lineTo(b.x, b.y); CUTX.stroke(); CUTX.restore();
}
