/* ================= カメラ ================= */
const cam = { yaw: 0, pitch: .36, dist: 8.4, cur: 8.4, target: new THREE.Vector3(), manual: 0, shake: 0, shakeT: 0 };
function cameraShake(a) { cam.shake = Math.max(cam.shake, a); }
function courseYaw() {   // 少し先の道の向き
  const path = world.path, zz = P.pos.z - 10;
  let x = P.pos.x;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    if (az >= zz && bz < zz) { x = lerp(ax, bx, (az - zz) / (az - bz)); break; }
  }
  return clamp(-Math.atan2(x - P.pos.x, 10) * .6, -.3, .3);
}
const distFor = () => camera.aspect < .8 ? 9.6 : 8.4;
function snapCamera() {
  cam.target.set(P.pos.x, P.pos.y + 1.1, P.pos.z); cam.yaw = 0; cam.pitch = .36; cam.cur = distFor(); cam.manual = 0;
  placeCamera();
}
function rayBlocked(o, d, len) {   // 視線が足場にさえぎられる距離
  let best = len;
  for (const c of world.colliders) {
    if (c.k === 't') {
      for (let s = 1.5; s < best; s += .5) {
        const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s, t = trackAt(c, z);
        if (t && Math.abs(x - t.x) < c.hw && y < t.y + .25 && y > t.y - c.thick) { best = s; break; }
      }
      continue;
    }
    if (c.solid || c.pad) continue;
    const r = c.k === 'c' ? c.r : 0;
    const mn = [c.k === 'c' ? c.x - r : c.minX, c.minY, c.k === 'c' ? c.z - r : c.minZ], mx = [c.k === 'c' ? c.x + r : c.maxX, c.maxY, c.k === 'c' ? c.z + r : c.maxZ];
    let t0 = 0, t1 = best, ok = true;
    const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
    for (let k = 0; k < 3; k++) {
      if (Math.abs(dd[k]) < 1e-6) { if (oo[k] < mn[k] - .2 || oo[k] > mx[k] + .2) { ok = false; break; } continue; }
      let a = (mn[k] - .2 - oo[k]) / dd[k], b = (mx[k] + .2 - oo[k]) / dd[k]; if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { ok = false; break; }
    }
    if (ok && t0 > .6 && t0 < best) best = t0;
  }
  return best;
}
const _cd = new THREE.Vector3();
function placeCamera(dt = 0) {
  const fwd = _cd.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
  const look = _v2.copy(cam.target).addScaledVector(fwd, 1.0);
  const d = _v3.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
  const want = distFor(), hit = rayBlocked(cam.target, d, want);
  const goal = Math.max(4.2, hit - .3);
  cam.cur = dt ? damp(cam.cur, goal, goal < cam.cur ? 9 : 2.5, dt) : goal;
  camera.position.copy(cam.target).addScaledVector(d, cam.cur);
  if (cam.cur < want - .2) camera.position.y += (want - cam.cur) * .45;   // 近づいたぶん上から見て、足場を見えるように
  if (cam.shake > .002) camera.position.y += Math.sin(cam.shakeT * 46) * cam.shake;
  camera.lookAt(look);
}
const _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
function updateCamera(dt) {
  cam.shakeT += dt; cam.shake *= Math.exp(-9 * dt); cam.manual -= dt;
  if (P.mode === 'respawn') { placeCamera(dt); return; }
  if (P.mode === 'clear') {
    cam.yaw = dampAngle(cam.yaw, Math.PI * .0, 1.5, dt); cam.pitch = damp(cam.pitch, .22, 2, dt);
  } else if (cam.manual <= 0) {
    cam.yaw = dampAngle(cam.yaw, courseYaw(), 1.1, dt); cam.pitch = damp(cam.pitch, P.slide ? .42 : .37, .9, dt);
  }
  const t = cam.target;
  t.x = damp(t.x, P.pos.x, 9, dt); t.z = damp(t.z, P.pos.z, P.slide ? 14 : 9, dt);
  let ty = P.pos.y + 1.1 + clamp(P.vel.y * .055, 0, .7);
  if (P.pos.y < world.killY + 2.5) ty = t.y;   // 落ちていくときは見送る
  t.y = damp(t.y, ty, P.grounded ? 6.5 : ty < t.y - 1.5 ? 6 : 3.2, dt);
  placeCamera(dt);
}

/* ================= 画面と入力 ================= */
let stageIndex = 0, state = 'title', clearT = 0, hopT = 0, toastT = 0;
const keys = {};
const touch = { stick: null, look: null, sx: 0, sy: 0, x: 0, y: 0, jump: false, dash: false };
let jumpKey = false, padJump = false, padStart = false;

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); toastT = 1.7; }
function updateCpHud() {
  $('#cpPill').innerHTML = world.checkpoints.map(c => `<i class="${c.on ? 'on' : ''}"></i>`).join('') + `<i class="goal ${world.goal?.done ? 'on' : ''}"></i>`;
}
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
if (isTouch) $('#keys').textContent = '左のスティックで移動　右のボタンでジャンプ　右側をなぞると見まわせる';
function renderCards() {
  const box = $('#cards'); box.innerHTML = '';
  STAGES.forEach((s, i) => {
    const best = store.get('best' + i, null);
    const b = document.createElement('button'); b.className = 'card';
    b.innerHTML = `<b>${s.no}</b><strong>${s.name}</strong><small>${s.desc}</small><em>${best ? `クリア！ ベスト ${fmtTime(best)}` : ''}</em>`;
    b.onclick = () => { Sound.init(); Sound.ui(); startStage(i); };
    box.appendChild(b);
  });
}
function setState(s) {
  state = s;
  $('#title').classList.toggle('hidden', s !== 'title');
  $('#pause').classList.toggle('hidden', s !== 'pause');
  $('#hud').classList.toggle('hidden', s === 'title' || s === 'clear');
  $('#touch').classList.toggle('hidden', !(isTouch && s === 'play'));
  if (s !== 'clear') $('#clear').classList.add('hidden');
  if (s !== 'play') releaseInput();
}
function releaseInput() { for (const k in keys) keys[k] = false; touch.stick = touch.look = null; touch.x = touch.y = 0; touch.jump = false; jumpKey = false; $('#knob').style.transform = ''; Sound.slide(0); }
function startStage(i) {
  stageIndex = i; loadStage(i);
  P.cp = -1; P.falls = 0; P.time = 0; P.invuln = 0; clearT = 0;
  const [x, y, z] = STAGES[i].spawn; placePlayer(x, y, z, 0); snapCamera();
  $('#stageNo').textContent = STAGES[i].no; $('#stageName').textContent = STAGES[i].name;
  updateCpHud(); setState('play'); toast(STAGES[i].jp); $('#fade').classList.remove('on');
  penguin.squash(.2);
}
function showTitle() {
  loadStage(0); stageIndex = 0;
  placePlayer(0, 0, 7, 0); P.yaw = 0; clearT = 0;
  renderCards(); setState('title');
}
function startClear() {
  P.mode = 'clear'; world.goal.done = true; clearT = 0; hopT = .15; penguin.setFace('happy'); updateCpHud();
  Sound.fanfare(); setState('clear');
  const best = store.get('best' + stageIndex, null); if (!best || P.time < best) store.set('best' + stageIndex, P.time);
  $('#clearTitle').textContent = stageIndex === STAGES.length - 1 ? '山頂とうちゃく！' : 'STAGE CLEAR!';
  $('#clearInfo').textContent = `タイム ${fmtTime(P.time)}　／　ころん・ぽちゃん ${P.falls} 回`;
  $('#bNext').classList.toggle('hidden', stageIndex === STAGES.length - 1);
}
function updateClear(dt) {
  if (P.mode !== 'clear') return;
  clearT += dt; hopT -= dt;
  P.yaw = dampAngle(P.yaw, cam.yaw, 7, dt);
  if (hopT <= 0 && P.grounded) { P.vel.y = 7.4; P.grounded = false; P.gc = null; P.bounced = true; penguin.stretch(8); Sound.jump(); hopT = 1.0; }
  if (Math.random() < dt * 26) {
    const c = [[1, 1, 1], [1, .84, .35], [1, .55, .3], [.6, .85, 1]][Math.random() * 4 | 0];
    FX.emit(P.pos.x + (Math.random() - .5) * 7, P.pos.y + 3.6 + Math.random() * 1.6, P.pos.z + (Math.random() - .5) * 4, (Math.random() - .5), Math.random(), (Math.random() - .5), .17, 2.6, 1.6, c);
  }
  if (clearT > 1.5) $('#clear').classList.remove('hidden');
}

function pauseGame() { if (state !== 'play') return; setState('pause'); Sound.ui(); }
function resumeGame() { if (state !== 'pause') return; setState('play'); Sound.ui(); }
const QL = { auto: 'じどう', high: 'きれい', low: 'かるい' };
$('#bSound').textContent = `音：${Sound.on ? 'ON' : 'OFF'}`;
$('#bQuality').textContent = `画質：${QL[qualityPref]}`;
$('#pauseBtn').onclick = pauseGame;
$('#bResume').onclick = resumeGame;
$('#bCp').onclick = () => { setState('play'); respawn(true); };
$('#bRestart').onclick = () => startStage(stageIndex);
$('#bSelect').onclick = $('#bSelect2').onclick = () => { Sound.ui(); showTitle(); };
$('#bAgain').onclick = () => startStage(stageIndex);
$('#bNext').onclick = () => startStage(Math.min(STAGES.length - 1, stageIndex + 1));
$('#bSound').onclick = () => { Sound.init(); Sound.set(!Sound.on); $('#bSound').textContent = `音：${Sound.on ? 'ON' : 'OFF'}`; };
$('#bQuality').onclick = () => { const next = { auto: 'high', high: 'low', low: 'auto' }[store.get('quality', 'auto')]; store.set('quality', next); $('#bQuality').textContent = `画質：${QL[next]}（再読込で反映）`; };

addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && state === 'play') e.preventDefault();
  Sound.init();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') pauseGame(); else if (state === 'pause') resumeGame(); return; }
  if (state !== 'play') return;
  keys[e.code] = true;
  if (e.code === 'Space' && !e.repeat) { jumpKey = true; P.buffer = .15; }
  if (e.code === 'KeyR' && !e.repeat) respawn(true);
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') jumpKey = false; });
addEventListener('blur', releaseInput);
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pauseGame(); });

/* ドラッグで見まわす（指を右へ → 右を向く）。スマホは左側が移動スティック */
addEventListener('pointerdown', e => {
  Sound.init();
  if (state !== 'play' || e.target.closest('button')) return;
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 && !touch.stick) {
    touch.stick = e.pointerId; touch.sx = e.clientX; touch.sy = e.clientY; touch.x = touch.y = 0;
    const s = $('#stick'); s.style.left = (e.clientX - 64) + 'px'; s.style.bottom = (innerHeight - e.clientY - 64) + 'px';
  } else if (!touch.look) touch.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', e => {
  if (e.pointerId === touch.stick) {
    let dx = e.clientX - touch.sx, dy = e.clientY - touch.sy; const l = Math.hypot(dx, dy), m = 52;
    if (l > m) { dx *= m / l; dy *= m / l; }
    touch.x = dx / m; touch.y = dy / m; $('#knob').style.transform = `translate(${dx}px,${dy}px)`;
  } else if (touch.look && e.pointerId === touch.look.id) {
    const dx = e.clientX - touch.look.x, dy = e.clientY - touch.look.y; touch.look.x = e.clientX; touch.look.y = e.clientY;
    const k = e.pointerType === 'mouse' ? .0048 : .0065;
    cam.yaw -= dx * k; cam.pitch = clamp(cam.pitch + dy * k * .7, .08, .95); cam.manual = 3;
  }
});
const endPointer = e => {
  if (e.pointerId === touch.stick) { touch.stick = null; touch.x = touch.y = 0; $('#knob').style.transform = ''; const s = $('#stick'); s.style.left = ''; s.style.bottom = ''; }
  if (touch.look && e.pointerId === touch.look.id) touch.look = null;
};
addEventListener('pointerup', endPointer); addEventListener('pointercancel', endPointer);
{
  const j = $('#jumpBtn'), d = $('#dashBtn');
  j.addEventListener('pointerdown', e => { e.preventDefault(); Sound.init(); j.setPointerCapture(e.pointerId); touch.jump = true; P.buffer = .15; j.classList.add('press'); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) j.addEventListener(ev, () => { touch.jump = false; j.classList.remove('press'); });
  d.addEventListener('pointerdown', e => { e.preventDefault(); touch.dash = !touch.dash; d.classList.toggle('on', touch.dash); });
}
for (const ev of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (state === 'play' && e.cancelable) e.preventDefault(); }, { passive: false });

function readInput(dt) {
  let ix = 0, iz = 0, run = false, jump = jumpKey || touch.jump;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1;
  if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (keys.KeyW || keys.ArrowUp) iz += 1;
  if (keys.KeyS || keys.ArrowDown) iz -= 1;
  run = keys.ShiftLeft || keys.ShiftRight || touch.dash;
  if (touch.stick !== null) { ix += touch.x; iz -= touch.y; }
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.connected) : null;
  if (gp) {
    const dz = v => Math.abs(v) < .18 ? 0 : v;
    ix += dz(gp.axes[0] || 0); iz -= dz(gp.axes[1] || 0);
    const rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
    if (rx || ry) { cam.yaw -= rx * 2.6 * dt; cam.pitch = clamp(cam.pitch + ry * 1.6 * dt, .08, .95); cam.manual = 3; }
    const a = !!gp.buttons[0]?.pressed; if (a && !padJump) P.buffer = .15; padJump = a; jump = jump || a;
    run = run || !!gp.buttons[2]?.pressed || !!gp.buttons[7]?.pressed;
    const st = !!gp.buttons[9]?.pressed; if (st && !padStart) { if (state === 'play') pauseGame(); else resumeGame(); } padStart = st;
  }
  const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
  input.mx = c * ix - s * iz; input.mz = -s * ix - c * iz;
  input.run = run; input.jump = jump;
}
