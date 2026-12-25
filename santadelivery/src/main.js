/* ========== 状態・HUD・入力 ========== */
const G = { state: 'load', clock: 0, time: DURATION, score: 0, deliv: 0, combo: 0, maxCombo: 0, throws: 0, hits: 0, misses: 0, dropped: 0, perfect: 0, targetHit: 0, targetSeen: 0, golden: 0, lastSad: -9, lastGlum: -9, nextEvent: 9, events: [], countdown: 0, lastSec: 0 };
const RANKS = [[1, 'SANTA GOD', '全ての煙突があなたを崇めています。'], [.95, '伝説のサンタ', 'トナカイたちが語り継ぐ夜になりました。'], [.8, '優秀サンタ', '子どもたちの朝は大騒ぎです。'], [.6, '一人前', '立派なサンタ。来年もよろしく。'], [.4, '見習いサンタ', '煙突と仲良くなるところから。'], [.2, 'クビ', 'トナカイから退職届を渡されました。'], [0, 'サンタ失格', 'プレゼントは雪の中で春を待っています。']];
let resultT = 0;
function popup(pos, text, cls) {
  const v = pos.clone().project(camera); if (v.z > 1) return;
  const d = document.createElement('div'); d.className = cls ? 'pop ' + cls : 'pop'; d.textContent = text;
  d.style.left = clamp((v.x + 1) / 2 * innerWidth, 40, innerWidth - 40) + 'px'; d.style.top = clamp((1 - v.y) / 2 * innerHeight, Math.min(160, innerHeight * .38), innerHeight - 60) + 'px';
  $('hud').appendChild(d); setTimeout(() => d.remove(), 900);
}
function banner(t, sub) { const b = $('banner'); b.innerHTML = ''; b.append(t); const s = document.createElement('small'); s.textContent = sub; b.append(s); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function feed(t) { const d = document.createElement('div'); d.textContent = t; const f = $('feed'); f.appendChild(d); while (f.children.length > 2) f.firstChild.remove(); setTimeout(() => d.remove(), 1600); }
let alertT = 0, flashV = 0;
function alertMsg(t) { $('alert').textContent = t; $('alert').classList.add('show'); alertT = 2.4; }
function say(t) { feed(t); }
function flash(v) { flashV = Math.max(flashV, v); }
const hudC = {};
function set(id, v) { if (hudC[id] !== v) { hudC[id] = v; $(id).textContent = v; } }
function updateHud(dt) {
  const s = Math.ceil(G.time);
  set('time', Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
  set('deliv', String(G.deliv)); set('combo', String(G.combo)); set('score', G.score.toLocaleString() + ' pt' + (G.golden > 0 ? ' ×2' : ''));
  $('tbox').classList.toggle('low', G.time <= 15 && G.state === 'play');
  const c = $('cross'); c.className = aim.grade === 'perfect' ? 'perfect' : aim.lock ? 'lock' : '';
  const em = c.querySelector('em'), txt = aim.grade === 'perfect' ? 'ぴったり！' : aim.grade === 'nice' ? '投げろ！' : aim.grade === 'graze' ? 'もう少し' : ''; if (em.textContent !== txt) em.textContent = txt;
  if (alertT > 0) { alertT -= dt; if (alertT <= 0) $('alert').classList.remove('show'); }
  flashV = Math.max(0, flashV - dt * 2.2); $('flash').style.opacity = flashV;
}

function resetGame() {
  clearTimeout(resultT);
  for (let i = gifts.length - 1; i >= 0; i--) removeGift(i);
  for (const m of litMeshes) { scene.remove(m); m.geometry.dispose(); } litMeshes.length = 0;
  for (const s of storm) scene.remove(s.m); storm.length = 0; fx.length = 0;
  if (penguin) { scene.remove(penguin.g); penguin = null; }
  for (const c of chimneys) { c.done = false; c.counted = false; c.pending = 0; }
  Object.assign(G, { time: DURATION, score: 0, deliv: 0, combo: 0, maxCombo: 0, throws: 0, hits: 0, misses: 0, dropped: 0, perfect: 0, targetHit: 0, targetSeen: 0, golden: 0, lastSad: -9, lastGlum: -9, nextEvent: 9, events: [eventBoost, eventStorm, eventTurb, eventGolden, eventPenguin], lastSec: 0 });
  Object.assign(ride, { s: 0, speed: SPEED, boost: 0, turb: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0 });
  const t = new THREE.Vector3(); pathAt(0, new THREE.Vector3(), t); ride.heading = Math.atan2(t.x, t.z);
  aim.yaw = 0; aim.pitch = -.4; aim.held = false; santaState.mood = null; santaState.hatFly = 0; santa.hat.position.set(0, .48, -.02); santa.hat.rotation.set(0, 0, 0);
  $('feed').innerHTML = ''; $('alert').classList.remove('show'); $('banner').classList.remove('show');
}
const show = (id, on) => $(id).classList.toggle('hide', !on);
function startGame() {
  audInit(); SFX.click(); resetGame(); G.state = 'play'; AUD.playing = true; musI = 0;
  show('title', false); show('result', false); show('pause', false); show('hud', true);
  banner('メリー配達！', `光る煙突へ！ 外すと −${PENALTY} pt`); SFX.hoho(); setMood('happy', 1.4);
  lockPointer();
}
function endGame() {
  G.state = 'result'; aim.held = false; AUD.playing = false; SFX.end();
  if (document.pointerLockElement) document.exitPointerLock();
  const seen = Math.max(G.targetSeen, 1), rate = Math.min(1, G.targetHit / seen), pct = Math.floor(rate * 100 + 1e-6);
  const r = RANKS.find(x => pct >= Math.round(x[0] * 100));
  $('rank').textContent = r[1]; $('rate').textContent = `お届け達成率 ${pct}%`; $('say').textContent = r[2];
  $('rd').textContent = `${G.deliv}軒`; $('rt').textContent = `${G.targetHit}/${G.targetSeen}`; $('rh').textContent = G.throws ? Math.round(G.hits / G.throws * 100) + '%' : '—';
  $('rc').textContent = G.maxCombo; $('rp').textContent = G.perfect; $('rs').textContent = G.score.toLocaleString();
  $('rm').textContent = `${G.dropped}個`; $('rn').textContent = G.dropped ? `−${(G.dropped * PENALTY).toLocaleString()}` : '0';
  const best = store.get('sdc_best', null); if (!best || G.score > best.score) store.set('sdc_best', { score: G.score, deliv: G.deliv, rank: r[1] });
  setMood(pct >= 60 ? 'happy' : 'sad', 99);
  show('hud', false); clearTimeout(resultT); resultT = setTimeout(() => { if (G.state === 'result') show('result', true); }, 700);
  if (pct >= 60) { fireworks(8); SFX.firework(); }
}
function showBest() { const b = store.get('sdc_best', null); $('best').textContent = b ? `ベスト：${b.score.toLocaleString()} pt・${b.deliv}軒・${b.rank}` : ''; }
function toTitle() { G.state = 'title'; AUD.playing = false; resetGame(); showBest(); show('title', true); show('result', false); show('pause', false); show('hud', false); }
function setPause(on) {
  if (on && G.state === 'play') { G.state = 'pause'; aim.held = false; AUD.playing = false; show('pause', true); if (document.pointerLockElement) document.exitPointerLock(); }
  else if (!on && G.state === 'pause') { G.state = 'play'; AUD.playing = true; show('pause', false); lockPointer(); }
}

/* ---------- 入力 ---------- */
function lockPointer() { if (!COARSE && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch {} } }
const keys = new Set(); let mouseX = -1, mouseY = -1;
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM') { audInit(); audMute(!AUD.on); }
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) { if (G.state === 'play') setPause(true); else if (G.state === 'pause') setPause(false); }
  if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { if (G.state === 'title') { startGame(); return; } if (G.state === 'play') { aim.held = true; throwGift(); } }
  keys.add(e.code);
});
addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Space' || e.code === 'Enter') aim.held = false; });
addEventListener('blur', () => { keys.clear(); aim.held = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { setPause(true); if (AUD.ctx) AUD.ctx.suspend(); } else if (AUD.ctx) AUD.ctx.resume(); });
let wasLocked = false;
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) wasLocked = true; else if (wasLocked && G.state === 'play') { wasLocked = false; setPause(true); } });
addEventListener('mousemove', e => { mouseX = e.clientX; mouseY = e.clientY; if (G.state !== 'play' || COARSE) return; look(clamp(e.movementX || 0, -120, 120) * .0024, clamp(e.movementY || 0, -120, 120) * .0024); });
canvas.addEventListener('mousedown', e => { if (COARSE || G.state !== 'play' || e.button !== 0) return; if (!document.pointerLockElement) lockPointer(); aim.held = true; throwGift(); });
addEventListener('mouseup', () => { aim.held = false; });
// タッチ：指を右→右を向く、上→上を向く
const looks = new Map();
canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; looks.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch {} });
canvas.addEventListener('pointermove', e => { const p = looks.get(e.pointerId); if (!p) return; if (G.state === 'play') look((e.clientX - p[0]) * .0046, (e.clientY - p[1]) * .0046); p[0] = e.clientX; p[1] = e.clientY; });
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, e => looks.delete(e.pointerId));
const fireBtn = $('fire'); let fireId = null;
fireBtn.addEventListener('pointerdown', e => { e.preventDefault(); fireId = e.pointerId; try { fireBtn.setPointerCapture(e.pointerId); } catch {} fireBtn.classList.add('on'); aim.held = true; throwGift(); });
// 投げボタンを押したまま指をずらすと照準も動く（片手でも遊べる）
let fx0 = null;
fireBtn.addEventListener('pointermove', e => { if (e.pointerId !== fireId || e.pointerType === 'mouse') return; if (fx0 && G.state === 'play') look((e.clientX - fx0[0]) * .0046, (e.clientY - fx0[1]) * .0046); fx0 = [e.clientX, e.clientY]; });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) fireBtn.addEventListener(ev, () => { fireId = null; fx0 = null; fireBtn.classList.remove('on'); aim.held = false; });
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
let padPrev = false;
function padInput(dt) {
  const pad = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (!pad) return;
  const dz = v => Math.abs(v) < .16 ? 0 : v;
  const x = dz(pad.axes[2] || 0) || dz(pad.axes[0] || 0), y = dz(pad.axes[3] || 0) || dz(pad.axes[1] || 0);
  if (G.state === 'play') look(x * Math.abs(x) * dt * 2.3, y * Math.abs(y) * dt * 1.7);
  const f = pad.buttons[0]?.pressed || pad.buttons[7]?.pressed || pad.buttons[5]?.pressed;
  if (f && G.state === 'play') throwGift();
  if (f && !padPrev && (G.state === 'title' || G.state === 'result')) startGame();
  if (pad.buttons[9]?.pressed && !G.padStart) setPause(G.state === 'play'); G.padStart = pad.buttons[9]?.pressed;
  padPrev = f;
}
$('bstart').onclick = startGame; $('bagain').onclick = startGame; $('btitle').onclick = toTitle; $('bquit').onclick = toTitle;
$('bresume').onclick = () => setPause(false); $('bpause').onclick = () => setPause(true);
$('bmute').onclick = () => { audInit(); audMute(!AUD.on); $('bmute').style.opacity = AUD.on ? 1 : .45; };
$('sens').value = aim.sens; $('sens').oninput = e => { aim.sens = +e.target.value; store.set('sdc_sens', aim.sens); };
if (COARSE) $('keys').textContent = '画面をなぞって照準　🎁ボタンで投げる（長押しで連射）';

/* ---------- ループ ---------- */
function tick(dt) {
  G.clock += dt;
  if (G.state === 'pause') return;
  const playing = G.state === 'play';
  if (playing) {
    const kx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    const ky = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
    if (kx || ky) { const slow = aim.lock ? .5 : 1; look(kx * dt * 1.5 * slow, ky * dt * 1.0 * slow); }
    // ポインターロックが使えない画面では、端にマウスを寄せると回る
    if (!COARSE && !document.pointerLockElement && mouseX >= 0) { const nx = mouseX / innerWidth; if (nx < .07) look(-dt * 1.4, 0); else if (nx > .93 && mouseY > 80 && mouseY < innerHeight - 160) look(dt * 1.4, 0); }
    G.time -= dt; aim.cool -= dt;
    const sec = Math.ceil(G.time); if (sec <= 10 && sec !== G.lastSec && sec > 0) { G.lastSec = sec; SFX.tick(); }
  }
  updateRide(dt, G.clock);
  if (G.state === 'title' || G.state === 'result') titleCamera(dt); else updateCamera(dt);
  if (playing) {
    updateLock();
    reticle.visible = !!aim.lock; if (aim.lock) { reticle.position.set(aim.lock.x, aim.lock.top + .25, aim.lock.z); reticle.material.color.set(aim.grade === 'perfect' ? 0xffcf4a : aim.grade === 'nice' ? 0x66ff9c : 0xffffff); reticle.scale.setScalar(1 + Math.sin(G.clock * 9) * .07); }
    if (aim.held) throwGift();
    if (G.time <= 0) { G.time = 0; reticle.visible = false; banner('TIME UP!', 'おつかれサンタ'); endGame(); }
  } else reticle.visible = false;
  updateGifts(dt); updateFx(dt); updateEvents(dt); updateMarkers(); updateScenery(dt, G.clock);
  sparks.update(dt); puffs.update(dt); musicUpdate(ride.boost > 0 || G.time < 20);
  if (AUD.windF) AUD.windF.frequency.value = 340 + ride.speed * 12 + Math.sin(G.clock) * 60;
  updateHud(dt);
}
function titleCamera() {
  // ソリをななめ後ろから見せる（原画の構図）
  const a = ride.heading + (G.state === 'result' ? 2.55 : .62) + Math.sin(G.clock * .17) * .22;
  const wide = camera.aspect > 1;
  camera.position.set(ride.pos.x - Math.sin(a) * (wide ? 12.5 : 17), ride.pos.y + 5.6, ride.pos.z - Math.cos(a) * (wide ? 12.5 : 17));
  camera.lookAt(ride.pos.x + Math.sin(ride.heading) * 3, ride.pos.y + .6, ride.pos.z + Math.cos(ride.heading) * 3);
  camera.updateMatrixWorld();
}
let last = 0, slowT = 0, frames = 0, acc = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const raw = Math.min(.1, (now - last) / 1000 || .016); last = now;
  if (DEV && DEV.paused) return;
  padInput(raw);
  const dt = Math.min(raw, .05);
  tick(dt);
  render();
  // 重い端末は段階的に軽くする
  acc += raw; frames++;
  if (acc > 2) { const fps = frames / acc; acc = 0; frames = 0; if (fps < 42 && !document.hidden) { slowT++; if (slowT === 1) Q.pr = Math.min(Q.pr, 1.15); else if (slowT === 2) Q.pr = Math.max(.75, Q.pr * .82); else if (slowT === 3) Q.bloom = false; else if (slowT === 4) { renderer.shadowMap.enabled = false; LIGHTS.moon.castShadow = false; } if (slowT <= 3) resize(); } }
}
let DEV = null;
function boot() {
  buildCity(); LIGHTS = buildLights();
  sparks = new Parts(1600, true); puffs = new Parts(700, false); buildSnowfall();
  buildTeam(); buildMarkers(); buildReticle();
  initPost();
  toTitle();
  show('load', false);
  if (location.hash.includes('dev')) {
    DEV = window.__dev = { paused: false, G, aim, ride, chimneys, gifts, tick, render, start: startGame, fire: throwGift, look, renderer, camera, scene, houses, eventBoost, eventStorm, eventTurb, eventPenguin, endGame,
      aimAt(c) { const vy = ride.heading + aim.yaw; for (let k = 0; k < 4; k++) { updateCamera(0); const dx = c.x - camera.position.x, dy = c.top - camera.position.y, dz = c.z - camera.position.z; let yaw = Math.atan2(dx, dz) - ride.heading; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); aim.yaw = clamp(yaw, -2.7, 2.7); aim.pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.05, .12); } updateCamera(0); updateLock(); } };
  }
  requestAnimationFrame(loop);
}
setTimeout(() => { try { boot(); } catch (e) { $('load').textContent = '読み込みに失敗しました：' + e.message; console.error(e); } }, 30);
