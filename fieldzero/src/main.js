// FIELD ZERO:全体の流れ(タイトル → 施設 → 試合 → 結果)と描画。
import * as THREE from 'three';
import { Post } from './core/post.js';
import { Input } from './core/input.js';
import { Audio } from './core/audio.js';
import { loadStats, releaseTextures, setAnisotropy } from './core/assets.js';
import { clamp, damp, disposeTree } from './core/util.js';
import { initHumans, DEFAULT_LOOK, TEAM } from './chars/human.js';
import { Player } from './game/player.js';
import { Match, MODES } from './game/match.js';
import { Hud } from './ui/hud.js';
import { Menus, FIELDS } from './ui/menus.js';
import * as facility from './maps/facility.js';
import * as woodland from './maps/woodland.js';
import * as industrial from './maps/industrial.js';
import * as town from './maps/town.js';
import * as openfield from './maps/openfield.js';

const MAPS = { woodland, industrial, town, openfield };
const $ = s => document.querySelector(s);
const DEV = location.hash.includes('dev');
const coarse = matchMedia('(pointer: coarse)').matches;

const SAVE = 'fieldzero.v1';
const settings = { sens: 1, vol: 0.8, bob: 1, quality: 'auto', invertY: false, voice: true, field: 'woodland', mode: 'team', weather: 'clear', team: 0, size: 5, level: 'normal', look: { ...DEFAULT_LOOK } };
try { const s = JSON.parse(localStorage.getItem(SAVE) || '{}'); Object.assign(settings, s, { look: { ...DEFAULT_LOOK, ...(s.look || {}) } }); } catch { /* 保存が使えなくても遊べる */ }
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(settings)); } catch { /* 同上 */ } };

function showError(msg) { $('#errorText').textContent = msg; $('#error').classList.remove('hidden'); $('#loading').classList.add('hidden'); }

const canvas = $('#view');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: DEV });
} catch { showError('このブラウザでは3D表示（WebGL2）が使えません。最新のSafariかChromeで開いてください。'); throw new Error('no webgl'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
setAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); showError('画面の描画が中断されました。メモリが足りない可能性があります。設定の画質を「軽量」にして再読み込みしてください。'); });

const resolveQuality = () => settings.quality === 'auto' ? (coarse || Math.min(innerWidth, innerHeight) < 600 ? 'low' : 'high') : settings.quality;
let quality = resolveQuality(), post = new Post(renderer, quality), scale = 1;
const camera = new THREE.PerspectiveCamera(72, 1, 0.08, 500);
const overlay = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(56, 1, 0.02, 6) };
overlay.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); overlay.sun = new THREE.DirectionalLight(0xffffff, 2);
overlay.scene.add(overlay.hemi, overlay.sun, overlay.sun.target);

function resize() {
  const w = innerWidth, h = innerHeight;
  const pr = Math.min(devicePixelRatio || 1, quality === 'high' ? 1.5 : 1.25) * scale;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  post.setSize(Math.floor(w * pr), Math.floor(h * pr));
  camera.aspect = overlay.cam.aspect = w / h;
  // 縦長の画面は視野を広げる
  player && (player.baseFov = w / h < 1 ? 84 : 72);
  camera.fov = player ? player.baseFov : 72;
  overlay.cam.fov = w / h < 1 ? 66 : 54;
  camera.updateProjectionMatrix(); overlay.cam.updateProjectionMatrix();
}

const input = new Input(canvas), audio = new Audio(), hud = new Hud(), menus = new Menus(audio), player = new Player(camera);
let state = 'loading', fac = null, map = null, match = null, time = 0, paused = false, lastResult = null, building = false;

function applySettings(rebuild) {
  input.sens = settings.sens; input.invertY = settings.invertY; audio.setVolume(settings.vol); audio.voice = settings.voice; player.bobScale = settings.bob;
  if (rebuild && resolveQuality() !== quality) { quality = resolveQuality(); post.disposeTargets(); post = new Post(renderer, quality); resize(); }
  save();
}

// ---------------- 読み込み ----------------
loadStats.onProgress = () => {
  const p = loadStats.total ? loadStats.done / loadStats.total : 0;
  $('#loadBar i').style.width = (p * 100).toFixed(0) + '%';
};
async function loading(text, fn) {
  building = true;
  loadStats.done = 0; loadStats.total = 0; loadStats.failed = [];
  $('#loadBar i').style.width = '0%'; $('#loadText').textContent = text; $('#loading').classList.remove('hidden');
  await new Promise(r => setTimeout(r, 30));
  try { return await fn(); }
  finally { building = false; $('#loading').classList.add('hidden'); }
}

// ---------------- 状態の切り替え ----------------
function setPlace(area) { $('#place').innerHTML = ''; const b = document.createElement('b'), s = document.createElement('small'); b.textContent = area.en; s.textContent = area.jp; $('#place').append(b, s); }
function ui({ touch = false, place = false, menu = false, hudOn = false } = {}) {
  $('#touch').classList.toggle('on', touch); $('#place').classList.toggle('hidden', !place); $('#menuBtn').classList.toggle('hidden', !menu); hud.show(hudOn);
  if (!touch) input.releaseAll?.();
}
function touchFacility(f) { for (const b of ['fire', 'jump']) document.querySelector(`[data-btn=${b}]`).classList.toggle('hidden', f); }

function title() {
  state = 'title'; input.enabled = false; input.unlock(); menus.close(); $('#title').classList.remove('hidden'); ui(); $('#prompt').classList.add('hidden');
  audio.setEnv('facility', false, false);
}
function walk(spawn) {
  state = 'facility'; $('#title').classList.add('hidden'); menus.close(); paused = false;
  camera.clearViewOffset(); fac.setPreview(null);
  if (spawn) { const s = fac.spawnAt[spawn]; player.place(fac.world, s.x, s.z, s.yaw); }
  player.frozen = false; input.enabled = true; ui({ touch: true, place: true, menu: true }); touchFacility(true);
  player.apply(0.016);
  audio.setEnv('facility', false, false);
  if (!input.touchMode) input.lock();
}
function openMenu(fn) {
  paused = true; input.enabled = false; input.unlock(); input.releaseAll?.(); $('#prompt').classList.add('hidden'); $('#touch').classList.remove('on');
  fn();
}
function resume() {
  paused = false; menus.close(); input.enabled = true; $('#touch').classList.add('on');
  if (state === 'title') { input.enabled = false; $('#touch').classList.remove('on'); $('#title').classList.remove('hidden'); }
  else if (!input.touchMode) input.lock();
}
const showSettings = back => openMenu(() => menus.settings(settings, applySettings, back));

function fieldSelect() {
  $('#title').classList.add('hidden');
  openMenu(() => menus.fieldSelect(settings, () => { save(); startMatch(); }, () => resume()));
}
function facilityMenu() {
  openMenu(() => menus.pause('施設メニュー', [
    ['続ける', resume],
    ['フィールドを選んで試合へ', () => fieldSelect(), '受付の表示パネルからも選べます'],
    ['装備ルームへ', () => { menus.close(); walk('equip'); openCustom(); }, '見た目と装備の変更'],
    ['セーフゾーンへ', () => { menus.close(); walk('safe'); }],
    ['ロビーへ', () => { menus.close(); walk('lobby'); }],
    ['リザルトルームへ', () => { menus.close(); walk('result'); }, lastResult ? '直前の試合の結果' : 'まだ試合の記録がありません'],
    ['設定', () => showSettings(facilityMenu)],
    ['タイトルへ', title],
  ]));
}
function matchMenu() {
  openMenu(() => menus.pause('一時停止', [
    ['試合に戻る', resume],
    ...(match && match.mode === 'practice' ? [['練習を終えて結果を見る', () => { menus.close(); endMatch(match.result()); }]] : []),
    ['最初からやり直す', () => { menus.close(); startMatch(); }],
    ['設定', () => showSettings(matchMenu)],
    ['ロビーへ戻る', () => { menus.close(); leaveMatch(); walk('lobby'); }],
  ]));
}

function openCustom() {
  state = 'custom'; input.enabled = false; input.unlock(); ui({ place: true }); $('#prompt').classList.add('hidden');
  const team = { get value() { return settings.team; }, set value(v) { settings.team = v; } };
  const refresh = () => { fac.setPreview(settings.look, settings.team); save(); };
  refresh(); fac.turn = 0.35;
  setPlace({ en: 'EQUIPMENT ROOM', jp: '装備ルーム' });
  menus.custom(settings.look, team, refresh, () => { audio.click(); menus.close(); fac.setLocker(settings.look, settings.team); walk(); });
}

// ---------------- 試合 ----------------
function leaveMatch() {
  if (match) { match.dispose(); match = null; }
  if (map) {
    disposeTree(map.scene); map.out?.dispose(); map.dispose?.(); map = null;
    renderer.renderLists.dispose(); releaseTextures(['fabric', ...(fac?.textures || [])]);
  }
  hud.show(false); post.finalMat.uniforms.fade.value = 0; post.finalMat.uniforms.hitFlash.value = 0;
}
async function startMatch() {
  if (building) return;
  menus.close(); input.enabled = false; input.unlock(); ui(); $('#prompt').classList.add('hidden'); $('#title').classList.add('hidden');
  leaveMatch(); state = 'loading';
  const id = settings.field, weather = id === 'industrial' ? 'clear' : settings.weather;
  try {
    await loading(`${FIELDS[id].name} を読み込んでいます…`, async () => {
      map = await MAPS[id].build({ renderer, quality, weather, mode: settings.mode });
      match = new Match({ mode: settings.mode, map, player, teamId: settings.team, look: settings.look, level: settings.level, teamSize: settings.size, input, audio, hud, overlay, vibrate: p => navigator.vibrate?.(p) });
      match.onEnd = r => endMatch(r);
      renderer.shadowMap.needsUpdate = true;
      renderer.compile(map.scene, camera);
    });
  } catch (e) {
    console.error(e); showError(`フィールドの読み込みに失敗しました（${loadStats.failed.join(', ') || e.message}）。通信を確認して再読み込みしてください。`); return;
  }
  state = 'match'; paused = false; input.enabled = true; ui({ touch: true, menu: true, hudOn: true }); touchFacility(false);
  overlay.scene.environment = map.scene.environment; overlay.scene.environmentIntensity = map.scene.environmentIntensity * 0.9;
  overlay.hemi.color.copy(map.env.zenith || map.env.horizon).lerp(new THREE.Color(1, 1, 1), 0.6); overlay.hemi.groundColor.copy(map.env.ground || new THREE.Color(0x333333));
  overlay.hemi.intensity = map.env.hemiI ?? 0.6; overlay.sun.color.copy(map.env.sunColor); overlay.sun.intensity = (map.env.sunI ?? 2) * 0.55;
  audio.setEnv(map.audio, true, map.rain);
  camera.clearViewOffset(); player.apply(0.016);
  if (!input.touchMode) input.lock();
}
function endMatch(r) {
  if (!r) return;
  lastResult = r; audio.chime(r.win); if (r.win !== null) audio.announce(r.win ? 'You win' : 'You lose');
  const fieldId = r.fieldId;
  leaveMatch();
  fac.setResult(r); state = 'result'; paused = false; input.enabled = false; input.unlock(); ui();
  const s = fac.spawnAt.result; player.place(fac.world, s.x, s.z, s.yaw); player.apply(0.016);
  audio.setEnv('facility', false, false);
  settings.field = fieldId;
  menus.result(r, () => { audio.click(); menus.close(); walk('result'); }, () => { audio.click(); menus.close(); startMatch(); });
}

// ---------------- 毎フレーム ----------------
function interact(it) {
  audio.click();
  if (it.id === 'field') fieldSelect();
  else if (it.id === 'equip') openCustom();
  else if (it.id === 'rules') openMenu(() => menus.rules(resume));
  else if (it.id === 'result') {
    if (lastResult) openMenu(() => menus.result(lastResult, () => { menus.close(); resume(); }, () => { menus.close(); startMatch(); }));
    else fieldSelect();
  }
}
let near = null;
function update(dt) {
  time += dt;
  const ctl = input.poll(dt);
  if (input.take('Escape') || input.take('KeyM')) {
    if (paused) { if (menus.open !== 'result') resume(); }
    else if (state === 'match') matchMenu();
    else if (state === 'facility') facilityMenu();
  }
  if (state === 'title' || (paused && !map)) {
    if (fac) {
      if (state === 'title') { const c = fac.titleCam(time); camera.position.copy(c.pos); camera.lookAt(c.look); }
      fac.update(dt, time, camera);
    }
  } else if (state === 'facility' || (state === 'result' && menus.open === null)) {
    if (state === 'result') state = 'facility';
    player.look(ctl.lookX, ctl.lookY);
    ctl.jump = false; ctl.crouch = false;
    if (input.take('KeyC')) player.crouch = !player.crouch;
    player.update(dt, ctl, fac.world, loud => audio.step(fac.surface(player.pos.x, player.pos.y, player.pos.z), loud));
    fac.update(dt, time, camera, player);
    setPlace(fac.areaName(player.pos.x, player.pos.z));
    near = null; let best = 1e9;
    for (const it of fac.interact) { const d = Math.hypot(player.pos.x - it.x, player.pos.z - it.z); if (d < it.r && d < best) { best = d; near = it; } }
    const pr = $('#prompt'); pr.classList.toggle('hidden', !near);
    if (near) pr.querySelector('span').textContent = near.label;
    if (near && input.take('KeyE')) interact(near);
  } else if (state === 'custom') {
    const v = fac.previewCam(camera.aspect);
    camera.position.copy(v.pos); camera.lookAt(v.look); camera.fov = v.fov; camera.updateProjectionMatrix();
    fac.update(dt, time, camera);
  } else if (state === 'result') {
    fac.update(dt, time, camera);
  } else if (state === 'match' && !paused && match) {
    player.look(ctl.lookX, ctl.lookY);
    ctl.crouch = input.take('KeyC') || input.take('ControlLeft'); ctl.jump = input.take('Space');
    if (match.myState === 'active') player.update(dt, ctl, map.world, loud => audio.step(map.surface(player.pos.x, player.pos.y, player.pos.z), loud));
    else player.apply(dt);
    match.update(dt, ctl, camera, time);
    if (match && map) {
      map.update(dt, time, camera);
      post.finalMat.uniforms.fade.value = match.fade; post.finalMat.uniforms.hitFlash.value = match.flash * 0.75;
    }
    if (input.take('KeyR') && match && match.mode === 'practice') matchMenu();
  }
  if (audio.ctx) {
    audio.update(dt);
    const f = new THREE.Vector3(); camera.getWorldDirection(f); audio.listener(camera.position, f);
  }
  input.endFrame();
}

function render() {
  const active = state === 'match' && map ? map : fac;
  if (!active || building) return;
  let ov = null;
  if (state === 'match' && match && match.myState === 'active' && match.phase !== 'end') {
    ov = overlay.scene;
    overlay.sun.position.copy(active.env.sunDir).applyQuaternion(camera.quaternion.clone().invert()).multiplyScalar(5);
  }
  post.render(active.scene, camera, active.env, ov, overlay.cam, time);
}

let last = 0, slow = 0, fast = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
  const raw = last ? now - last : 16; last = now;
  if (building) return;
  update(dt); render();
  // 重い端末では解像度を下げる
  if (state === 'match' || state === 'facility') {
    if (raw > 28) slow++; else if (raw < 18) fast++;
    if (slow > 90) { slow = fast = 0; if (scale > 0.55) { scale = Math.max(0.55, scale - 0.12); resize(); } }
    if (fast > 600) { slow = fast = 0; if (scale < 1) { scale = Math.min(1, scale + 0.1); resize(); } }
  }
}

// ---------------- 起動 ----------------
const unlockAudio = () => { audio.init(); audio.setVolume(settings.vol); };
addEventListener('pointerdown', unlockAudio, { once: false, passive: true });
addEventListener('keydown', unlockAudio, { passive: true });
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 250));
$('#menuBtn').onclick = () => { if (paused) resume(); else if (state === 'match') matchMenu(); else if (state === 'facility') facilityMenu(); else if (state === 'custom') { menus.close(); walk(); } };
$('#prompt').onclick = () => { if (near && state === 'facility' && !paused) interact(near); };
$('#bEnter').onclick = () => { unlockAudio(); audio.click(); walk('start'); };
$('#bQuick').onclick = () => { unlockAudio(); audio.click(); player.place(fac.world, fac.spawnAt.lobby.x, fac.spawnAt.lobby.z, fac.spawnAt.lobby.yaw); player.apply(0.016); state = 'facility'; fieldSelect(); ui({ place: true, menu: true }); };
$('#bSettings').onclick = () => { unlockAudio(); $('#title').classList.add('hidden'); showSettings(resume); };
input.onLockLost = () => { if (paused || input.touchMode) return; if (state === 'match') matchMenu(); else if (state === 'facility') facilityMenu(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'match' && !paused) matchMenu(); });
if (coarse) { document.body.classList.add('touching'); input.touchMode = true; }
window.addEventListener('error', e => console.error('FIELD ZERO', e.message));

(async () => {
  try {
    await loading('施設を読み込んでいます…', async () => {
      await initHumans();
      fac = await facility.build({ renderer, quality });
      fac.setLocker(settings.look, settings.team);
      renderer.shadowMap.needsUpdate = true;
    });
  } catch (e) {
    console.error(e); showError(`施設の読み込みに失敗しました（${loadStats.failed.join(', ') || e.message}）。通信を確認して再読み込みしてください。`); return;
  }
  applySettings(); resize(); title();
  player.place(fac.world, fac.spawnAt.start.x, fac.spawnAt.start.z, fac.spawnAt.start.yaw);
  if (DEV) {
    window.__fz = {
      THREE, settings, player, input, audio, camera, renderer,
      get state() { return state; }, get match() { return match; }, get map() { return map; }, get fac() { return fac; }, get paused() { return paused; },
      step(n = 1, dt = 1 / 30) { for (let i = 0; i < n; i++) update(dt); },
      render, walk, startMatch, openCustom, title, resize, fieldSelect, facilityMenu, matchMenu, endMatch, interact,
      info() { renderer.info.autoReset = false; renderer.info.reset(); render(); const r = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tex: renderer.info.memory.textures, geo: renderer.info.memory.geometries }; renderer.info.autoReset = true; return r; },
    };
  } else requestAnimationFrame(frame);
})();
export { MODES, TEAM, damp, clamp };
