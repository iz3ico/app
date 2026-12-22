// ================= input & loop =================
const cv = $('gl');
cv.addEventListener('pointerdown', e => {
  Sound.init();
  cv.setPointerCapture?.(e.pointerId);
  const info = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, down: true, look: false };
  pointers.set(e.pointerId, info);
  const used = act?.down?.(e);
  // dragging on empty space turns your head
  info.look = !used && pointers.size === 1;
});
cv.addEventListener('pointermove', e => {
  const info = pointers.get(e.pointerId);
  if (!info) return;
  const dx = e.clientX - info.x, dy = e.clientY - info.y;
  info.x = e.clientX; info.y = e.clientY; info.moved += Math.abs(dx) + Math.abs(dy);
  if (info.look) {
    cam.lookX = clamp(cam.lookX - dx * 0.0022, -0.45, 0.45);
    cam.lookY = clamp(cam.lookY + dy * 0.0018, -0.3, 0.3);
    return;
  }
  act?.move?.(e, info);
});
function release(e) {
  const info = pointers.get(e.pointerId);
  if (!info) return;
  pointers.delete(e.pointerId);
  act?.up?.(e, info.moved);
}
cv.addEventListener('pointerup', release);
cv.addEventListener('pointercancel', release);
cv.addEventListener('wheel', e => { e.preventDefault(); if (act?.wheel) act.wheel(e); else cam.zoom = clamp(cam.zoom * Math.exp(-e.deltaY * 0.0008), 0.8, 1.6); }, { passive: false });
for (const ev of ['gesturestart', 'dblclick']) document.addEventListener(ev, e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());

$('home').onclick = () => { Sound.init(); goTitle(); };
$('mute').onclick = () => { const on = Sound.toggle(); $('mute').classList.toggle('off', !on); };
$('mute').classList.toggle('off', !Sound.on);
$('closeGallery').onclick = () => { $('gallery').hidden = true; $('menu').hidden = false; };
$('openGallery').onclick = () => { Sound.init(); openGallery(); };
for (const b of document.querySelectorAll('[data-bread]')) b.onclick = () => { Sound.init(); Sound.tick(); $('steps').hidden = false; start(b.dataset.bread); };

let last = 0, clock = 0, paused = false;
const perf = { acc: 0, n: 0, lowered: 0 };
function step(dt) {
  clock += dt;
  updateTweens(dt);
  act?.update?.(dt, clock);
  const d = G && G.dough;
  if (d && d.mesh.visible && d.mesh.parent) { d.relax(dt, 0.45, 0.3); if (d.dirty) d.build(); }
  for (const o of temps) if (o.isMesh && o.visible && o.userData.soft) o.userData.soft();
  updateHands(dt);
  updateParticles(dt);
  updateCamera(dt);
  flourLayer.update();
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  if (paused) return;
  step(dt);
  renderer.render(scene, camera);
  // ease the resolution down on slow devices
  perf.acc += dt; perf.n++;
  if (perf.acc > 3) {
    const fps = perf.n / perf.acc;
    perf.acc = perf.n = 0;
    if (fps < 34 && perf.lowered < 2 && clock > 4) { perf.lowered++; DPR = Math.max(1, DPR * 0.8); renderer.setPixelRatio(DPR); onResize(); if (perf.lowered === 2) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } }
  }
}

(async () => {
  await Promise.all([makeHand(1), makeHand(-1)]);
  goTitle();
  setView('title', true);
  $('loading').hidden = true;
  requestAnimationFrame(loop);
  if (DEV) window.__dev = {
    pause(v) { paused = v; }, step(n = 1, dt = 1 / 30) { for (let i = 0; i < n; i++) step(dt); }, render() { renderer.render(scene, camera); },
    start, goTitle, stageMix, stageKnead, stageFerment, stageShape, stageProof2, stageOven, stageInspect, shapeBread, openGallery,
    get G() { return G; }, get act() { return act; }, scene, camera, cam, renderer, screenOf, THREE, HANDS, VIEW, setView,
  };
})();
