// 進行の管理。画面の流れ、入力、曲の位置に合わせた更新と描画。
import * as THREE from 'three';
import css from './style.css';
import { SONGS, songInfo, SECTION_JP } from './songs.js';
import { makeChart, posAt, EYE } from './chart.js';
import { Judge, GRADES } from './judge.js';
import { AudioEngine } from './audio.js';
import { buildStage, STAGES } from './stages.js';
import { Targets, TYPE_COLOR } from './targets.js';
import { Weapon } from './weapon.js';
import { Fx } from './fx.js';
import { Post } from './post.js';
import * as UI from './ui.js';
import { clamp, lerp, smooth, fmt, store } from './util.js';

const DEV = location.hash.includes('dev');
document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));
const canvas = document.getElementById('view');
const root = document.getElementById('ui');
const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && navigator.maxTouchPoints > 0;

// ---------- 設定と記録 ----------
const DEFAULTS = { sens: 1, music: 0.72, sfx: 0.8, offset: 0, invert: 0, quality: touch ? 'low' : 'high' };
let cfg = { ...DEFAULTS };
try { cfg = { ...DEFAULTS, ...JSON.parse(store.get('beatshot.cfg') || '{}') }; } catch { /* 壊れた保存は使わない */ }
const saveCfg = () => store.set('beatshot.cfg', JSON.stringify(cfg));
const getBest = (song, diff) => { try { return JSON.parse(store.get(`beatshot.best.${song}.${diff}`)); } catch { return null; } };
const bestOf = song => ['hard', 'normal', 'easy'].map(d => { const b = getBest(song, d); return b && { ...b, diff: d }; }).find(Boolean) || null;

const QUALITY = {
  high: { pr: 1.5, samples: 4, shadow: 2048, reflect: true, ao: true },
  mid: { pr: 1.15, samples: 4, shadow: 1024, reflect: false, ao: true },
  low: { pr: 1, samples: 0, shadow: 0, reflect: false, ao: false },
};

// ---------- 描画の準備 ----------
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch (e) { root.innerHTML = '<div class="screen"><h2>表示できません</h2><div class="note">このブラウザでは3D表示（WebGL2）が使えないようです。</div></div>'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.12, 600);
camera.rotation.order = 'YXZ'; camera.position.set(0, EYE, 0);

// 映り込み用の光の環境
function makeEnv() {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec3 vD; void main(){ float y = vD.y; vec3 c = mix(vec3(0.5,0.35,0.85), vec3(0.25,0.35,0.9), smoothstep(0.0,0.8,y)); c = mix(c, vec3(0.12,0.07,0.3), smoothstep(0.0,-0.5,y)); c += vec3(0.5,0.4,0.6)*exp(-pow(y*6.0,2.0)); gl_FragColor = vec4(c,1.0); }' })));
  const panel = (color, k, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel('#ffffff', 3.5, 0, 12, 3, 12, 5); panel('#2ff3ff', 3, -11, 3, -3, 3, 9); panel('#ff4fc3', 3, 11, 3, -3, 3, 9); panel('#ffffff', 2, -5, 4, 11, 4, 3); panel('#8b5cff', 3, 3, 1, -12, 10, 2);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.02);
  pm.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return rt.texture;
}
const env = makeEnv();
scene.environment = env;
const post = new Post(renderer);
const weapon = new Weapon(env);
const targets = new Targets(scene);
const fx = new Fx(scene);
let stage = null, stageIndex = -1, stageQ = '';
let W = 1, H = 1, renderScale = 1;

function resize() {
  const q = QUALITY[cfg.quality];
  W = window.innerWidth || 1; H = window.innerHeight || 1;
  let pr = Math.min(window.devicePixelRatio || 1, q.pr) * renderScale;
  const maxPx = cfg.quality === 'high' ? 2.6e6 : 1.8e6;
  if (W * H * pr * pr > maxPx) pr = Math.sqrt(maxPx / (W * H));
  const w = Math.round(W * pr), h = Math.round(H * pr);
  renderer.setSize(w, h, false);
  camera.aspect = W / H;
  // たて長の画面でも左右の的が入るように画角を広げる
  camera.fov = W / H >= 1.45 ? 66 : Math.min(92, 2 * Math.atan(Math.tan(33 * Math.PI / 180) * 1.45 / (W / H)) * 180 / Math.PI);
  camera.updateProjectionMatrix();
  weapon.resize(W / H);
  post.useAO = q.ao;
  post.setSize(w, h, q.samples);
}
window.addEventListener('resize', resize);

function setStage(i) {
  const q = QUALITY[cfg.quality];
  if (stage && stageIndex === i && stageQ === cfg.quality) return;
  if (stage) stage.dispose();
  stage = buildStage(i, scene, { shadow: q.shadow, reflect: q.reflect, rw: Math.round(W * 0.45), rh: Math.round(H * 0.45) });
  stageIndex = i; stageQ = cfg.quality;
  renderer.shadowMap.needsUpdate = true;
}

// ---------- 状態 ----------
const audio = new AudioEngine();
audio.setVolume(cfg.music, cfg.sfx);
const S = {
  mode: 'title', song: 'candy', diff: store.get('beatshot.diff') || 'normal', stage: 0,
  overlay: null, // pause / settings / how / calib
  chart: null, judge: null, data: null, time: 0, clock: 0, modeT: 0,
  yaw: 0, pitch: 0.12, locked: false, follow: false,
  fever: 0, flash: 0, flashColor: new THREE.Color('#ffffff'), shake: 0, lastShot: 0, lastMile: 0, comboShown: -1, countShown: '', endAt: 0,
};

const $ = s => root.querySelector(s);
let screenEl = null, overlayEl = null, hudEl = null, hud = {};
const html = h => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstElementChild; };
function show(h) { if (screenEl) screenEl.remove(); screenEl = h ? html(h) : null; if (screenEl) root.appendChild(screenEl); }
function overlay(name) {
  if (overlayEl) overlayEl.remove(); overlayEl = null; S.overlay = name;
  if (!name) { if (screenEl) screenEl.classList.remove('hidden'); return; }
  if (screenEl) screenEl.classList.add('hidden');
  const h = name === 'pause' ? UI.pause() : name === 'settings' ? UI.settings(cfg) : name === 'how' ? UI.how(touch) : UI.calib();
  overlayEl = html(h); root.appendChild(overlayEl);
}
const song = () => SONGS.find(s => s.id === S.song);
const removeHud = () => { if (hudEl) hudEl.remove(); hudEl = null; };

// ---------- 画面の移り変わり ----------
function toMenu() { S.mode = 'menu'; S.modeT = 0; removeHud(); overlay(null); show(UI.menu()); }
function toSelect() {
  S.mode = 'select'; S.modeT = 0; removeHud(); overlay(null); endGame();
  show(UI.select(S.song, bestOf));
  preview(S.song);
}
function preview(id) {
  if (!audio.ctx) return;
  if (audio.previewing === id) return;
  const note = $('#loadnote');
  if (!audio.cache.has(id)) { audio.stopPreview(); if (note) note.textContent = '曲を準備中…'; }
  audio.load(id).then(data => {
    if (S.song !== id || (S.mode !== 'select' && S.mode !== 'diff')) return;
    const n = $('#loadnote'); if (n) n.textContent = 'サビを試聴中';
    if (audio.previewing !== id) audio.preview(id, data);
    if (S.mode === 'diff') show(UI.difficulty(song(), S.diff, S.stage, true));
  });
}
function toDiff() {
  S.mode = 'diff'; S.modeT = 0; removeHud(); overlay(null);
  setStage(S.stage);
  show(UI.difficulty(song(), S.diff, S.stage, audio.cache.has(S.song)));
  preview(S.song);
}
function startIntro() {
  const data = audio.cache.get(S.song); if (!data) return;
  audio.stopPreview(); endGame();
  S.data = data; S.chart = makeChart(song(), S.diff);
  setStage(S.stage);
  S.mode = 'intro'; S.modeT = 0; overlay(null); removeHud();
  show(UI.intro(STAGES[S.stage], song(), S.diff));
  S.yaw = 0; S.pitch = 0.12;
  audio.sfx('decide');
  lockPointer();
  // 途中で引っかからないように、的の描画を先に準備する
  targets.start(S.chart);
  targets.update(S.chart.notes[0].spawn + 0.4, new Uint8Array(S.chart.notes.length));
  renderer.compile(scene, camera);
  targets.start(S.chart);
}
function startPlay() {
  S.mode = 'play'; S.modeT = 0; show(null); removeHud(); overlay(null);
  const info = S.chart.info, spb = info.spb;
  S.judge = new Judge(S.chart);
  targets.start(S.chart); fx.clear();
  S.fever = 0; S.lastMile = 0; S.comboShown = -1; S.countShown = ''; S.endAt = 0; S.yaw = 0; S.pitch = 0.12;
  hudEl = html(UI.hud(song(), S.diff, info.sections, info.duration, touch)); root.appendChild(hudEl);
  hud = { score: $('#score'), combo: $('.combo'), comboN: $('.combo b'), banner: $('.banner'), pops: $('.pops'), cross: $('.cross'), timing: $('.timing'), count: $('.count'), rate: $('#rate'), aim: $('#aim'), beat: $('#beat'), hist: $('.hist'), bar: $('.bar i'), section: $('.section'), beats: [...root.querySelectorAll('.beats i')], lock: $('.lockmsg') };
  const shot = $('.shotbtn');
  if (shot) shot.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); shoot(e.timeStamp); });
  // 4拍のカウントのあと曲が始まる
  S.lead = Math.max(1.8, spb * 4);
  audio.play(S.data, S.lead);
  const startAt = audio.startAt;
  for (let i = 0; i < 4; i++) audio.sfx('count', 0.8, i === 3 ? 1.25 : 1, startAt - (4 - i) * spb);
  lockPointer();
}
function endGame() {
  if (audio.playing) audio.stop();
  targets.clear(); fx.clear(); S.judge = null; S.fever = 0;
}
function pauseGame() {
  if (S.mode !== 'play' || S.overlay) return;
  audio.pause(); overlay('pause'); unlockPointer();
}
function resumeGame() {
  if (S.mode !== 'play') return;
  overlay(null); lockPointer();
  audio.resume(1.5); S.countShown = '';
}
function finish() {
  const r = S.judge.summary();
  const hits = S.judge.history.filter(h => h.dt !== undefined);
  const meanDt = hits.length >= 8 ? hits.reduce((a, h) => a + h.dt, 0) / hits.length : null;
  const key = `beatshot.best.${S.song}.${S.diff}`, old = getBest(S.song, S.diff);
  const isNew = r.score > 0 && (!old || r.score > old.score);
  if (isNew) store.set(key, JSON.stringify({ score: r.score, rank: r.rank }));
  S.result = r;
  S.mode = 'result'; S.modeT = 0; removeHud(); unlockPointer();
  audio.stop(); targets.clear(); fx.clear(); S.judge = null; S.flash = 0;
  show(UI.result(song(), S.diff, STAGES[S.stage], r, isNew, meanDt));
  audio.sfx('rank', 0.8, 1, audio.ctx.currentTime + 0.9);
}

// ---------- 照準 ----------
const DEG = Math.PI / 180;
function lockPointer() {
  if (touch || (DEV && !location.hash.includes('loop'))) return;
  if (!canvas.requestPointerLock) { S.follow = true; return; }
  if (document.pointerLockElement === canvas) return;
  // 一度も固定できない環境（埋め込み表示など）では、ポインタの位置で狙う方式にする
  const fail = () => { if (document.pointerLockElement !== canvas && !S.everLocked) S.follow = true; };
  try {
    const p = canvas.requestPointerLock({ unadjustedMovement: true });
    if (p && p.catch) p.catch(() => { try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(fail); } catch { fail(); } });
  } catch { try { canvas.requestPointerLock(); } catch { fail(); } }
}
function unlockPointer() { if (document.pointerLockElement) { S.unlocking = true; document.exitPointerLock(); } }
document.addEventListener('pointerlockchange', () => {
  const on = document.pointerLockElement === canvas;
  if (on) { S.follow = false; S.locked = true; S.everLocked = true; return; }
  const was = S.locked; S.locked = false;
  if (S.unlocking) { S.unlocking = false; return; }
  if (was && S.mode === 'play') pauseGame();
});
document.addEventListener('pointerlockerror', () => { if (!S.everLocked) S.follow = true; });
function look(dx, dy, k) {
  S.yaw = clamp(S.yaw - dx * k, -62 * DEG, 62 * DEG);
  S.pitch = clamp(S.pitch - dy * k * (cfg.invert == 1 ? -1 : 1), -28 * DEG, 44 * DEG);
  weapon.look(dx, dy);
}
const aiming = () => (S.mode === 'play' || S.mode === 'intro') && !S.overlay;
window.addEventListener('mousemove', e => {
  if (!aiming() || touch) return;
  if (document.pointerLockElement === canvas) {
    if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return;
    look(e.movementX, e.movementY, 0.00125 * cfg.sens);
  } else if (S.follow) {
    const nx = e.clientX / W - 0.5, ny = e.clientY / H - 0.5;
    S.yaw = clamp(-nx * 96 * DEG * cfg.sens, -50 * DEG, 50 * DEG);
    S.pitch = clamp(8 * DEG - ny * 56 * DEG * cfg.sens * (cfg.invert == 1 ? -1 : 1), -20 * DEG, 40 * DEG);
  }
});
let drag = null;
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') { if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; }
});
window.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  // 指を右へ動かすと右を向き、上へ動かすと上を向く
  if (aiming()) look(e.clientX - drag.x, e.clientY - drag.y, 0.0042 * cfg.sens);
  drag.x = e.clientX; drag.y = e.clientY;
});
const endDrag = e => { if (drag && e.pointerId === drag.id) drag = null; };
window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag);

// ---------- 射撃 ----------
const eyePos = { x: 0, y: EYE, z: 0 };
const aimDir = () => { const cp = Math.cos(S.pitch); return new THREE.Vector3(-Math.sin(S.yaw) * cp, Math.sin(S.pitch), -Math.cos(S.yaw) * cp); };
const _muz = new THREE.Vector3(), _end = new THREE.Vector3(), _proj = new THREE.Vector3();

function shoot(stamp) {
  if (S.mode !== 'play' || S.overlay || !S.judge) return;
  if (audio.frozen !== null || audio.holdLeft() > 0.01) return;
  const now = stamp || performance.now();
  if (now - S.lastShot < 70) return;
  const tp = audio.songTime(now);
  if (tp < -0.25) return;
  S.lastShot = now;
  const dir = aimDir();
  const res = S.judge.shoot(tp - cfg.offset / 1000, eyePos, dir, tp);
  onShot(res, dir, tp);
}
function onShot(res, dir, tp) {
  weapon.fire(); audio.sfx('shot', 0.42);
  hud.cross.classList.remove('fire', 'hit'); void hud.cross.getBoundingClientRect(); hud.cross.classList.add('fire');
  camera.rotation.set(S.pitch, S.yaw, 0);
  weapon.muzzleWorld(camera, _muz);
  if (res.point) _end.set(res.point.x, res.point.y, res.point.z); else _end.copy(camera.position).addScaledVector(dir, 34);
  fx.bolt(_muz, _end);
  if (res.point) {
    const n = res.note, color = TYPE_COLOR[n.type], g = res.grade;
    hud.cross.classList.add('hit');
    targets.resolve(n, tp, true);
    fx.shatter(_end, color, n.radius, 10 + g * 7);
    fx.burst(_end, color, 16 + g * 14, 5 + g * 2.2, 0.17, 0.55);
    fx.ring(_end, color, n.radius * 0.8, n.radius * (2 + g * 0.55), 0.35);
    if (g === 3) fx.ring(_end, '#ffffff', n.radius * 0.5, n.radius * 2.2, 0.28, false, 1.6);
    audio.sfx(g === 3 ? 'perfect' : g === 2 ? 'great' : 'hit', 0.62);
    if (n.burst && n.burst.nodes.every(x => S.judge.done[x.id])) {
      const p = new THREE.Vector3(); const b = n.burst, cp = Math.cos(b.pitch * DEG);
      p.set(Math.sin(b.yaw * DEG) * cp * b.dist, EYE + Math.sin(b.pitch * DEG) * b.dist, -Math.cos(b.yaw * DEG) * cp * b.dist);
      fx.shatter(p, '#ff3fc4', 3, 70); fx.burst(p, '#38e8ff', 130, 13, 0.3, 0.9); fx.ring(p, '#ff3fc4', 1, 9, 0.6); fx.ring(p, '#ffffff', 0.5, 6, 0.45);
      audio.sfx('burst', 0.7);
    }
    pop(_end, g, `AIM ${Math.round(res.aimScore)} ・ ${Math.abs(res.dt) < 0.012 ? 'JUST' : (res.dt > 0 ? 'LATE ' : 'FAST ') + Math.round(Math.abs(res.dt) * 1000) + 'ms'}`);
    tick(res.dt, g);
    S.flash = Math.max(S.flash, g === 3 ? 0.1 : 0.05); S.flashColor.set(color);
  } else {
    audio.sfx('dry', 0.5);
    _proj.copy(camera.position).addScaledVector(dir, 12);
    pop(_proj, 0, res.reason === 'early' ? 'TOO FAST' : '');
    if (res.reason === 'early') tick(res.dt, 0);
  }
  comboChanged();
}
function pop(world, grade, sub) {
  _proj.copy(world).project(camera);
  let x = (_proj.x * 0.5 + 0.5) * W, y = (-_proj.y * 0.5 + 0.5) * H;
  // 照準の真上には重ねない
  if (Math.hypot(x - W / 2, y - H / 2) < 70) y = H / 2 - 66;
  else y -= 34;
  x = clamp(x, 70, W - 70); y = clamp(y, 110, H - 130);
  const d = html(`<div class="popup g${grade}" style="left:${x}px;top:${y}px"><b>${GRADES[grade]}</b><span>${sub}</span></div>`);
  hud.pops.appendChild(d);
  while (hud.pops.childElementCount > 6) hud.pops.firstElementChild.remove();
  setTimeout(() => d.remove(), 800);
}
function tick(dt, g) {
  const w = S.chart.diff.windows[2];
  const d = document.createElement('i');
  d.style.left = `${clamp(75 + dt / w * 70, 2, 148)}px`;
  d.style.background = ['#ff7a9c', '#8dff9a', '#4ff6ff', '#ffe45c'][g];
  hud.timing.appendChild(d);
  while (hud.timing.childElementCount > 10) hud.timing.firstElementChild.remove();
}
const MILES = [10, 30, 50, 100];
const BANNER = { 10: '10 COMBO', 30: '30 COMBO  SHOCKWAVE!', 50: '50 COMBO  FEVER!', 100: '100 COMBO  SUPER PULSE!' };
function comboChanged() {
  const c = S.judge.combo;
  if (c === 0) { S.lastMile = 0; return; }
  // 100の次は、50ごとに大きな演出をくり返す
  let level = MILES.includes(c) ? c : c > 100 && c % 50 === 0 ? 100 : 0;
  if (!level || S.lastMile === c) return;
  S.lastMile = c;
  fx.milestone(level);
  audio.sfx('combo' + level, 0.6);
  hud.banner.textContent = c > 100 ? `${c} COMBO  SUPER PULSE!` : BANNER[level];
  hud.banner.classList.remove('show'); void hud.banner.offsetWidth; hud.banner.classList.add('show');
  S.flash = Math.max(S.flash, level >= 100 ? 0.45 : level >= 30 ? 0.25 : 0.12);
  S.flashColor.set(level >= 100 ? '#ffd23f' : level >= 50 ? '#ff4fc3' : '#2ff3ff');
}

// ---------- ボタンとキー ----------
root.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const act = t.dataset.act, v = t.dataset.v;
  if (act !== 'start' && act !== 'tap' && act !== 'skip') audio.sfx('ui', 0.6);
  if (act === 'start') { if (S.mode !== 'title') return; audio.init(); audio.sfx('decide', 0.7); toMenu(); audio.load(S.song); }
  else if (act === 'play') toSelect();
  else if (act === 'menu') { audio.stopPreview(); toMenu(); }
  else if (act === 'how') overlay('how');
  else if (act === 'settings') overlay('settings');
  else if (act === 'calib') startCalib();
  else if (act === 'close') closeOverlay();
  else if (act === 'song') {
    if (S.song !== v) { S.song = v; S.stage = song().stage; root.querySelectorAll('.card').forEach(c => c.classList.toggle('on', c.dataset.v === v)); preview(v); }
    else if (audio.previewing !== v) preview(v);
  }
  else if (act === 'to-diff') { S.stage = song().stage; toDiff(); }
  else if (act === 'to-select') toSelect();
  else if (act === 'diff') { S.diff = v; store.set('beatshot.diff', v); show(UI.difficulty(song(), S.diff, S.stage, audio.cache.has(S.song))); }
  else if (act === 'stage') { S.stage = Number(v); setStage(S.stage); show(UI.difficulty(song(), S.diff, S.stage, audio.cache.has(S.song))); }
  else if (act === 'go') { audio.init(); startIntro(); }
  else if (act === 'skip') { if (S.mode === 'intro' && S.modeT > 0.35) startPlay(); }
  else if (act === 'resume') resumeGame();
  else if (act === 'retry') { audio.init(); startPlay(); }
  else if (act === 'quit') toSelect();
  else if (act === 'pause') pauseGame();
  else if (act === 'opt') {
    const k = t.dataset.k; cfg[k] = k === 'invert' ? Number(v) : v; saveCfg();
    t.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === t));
    if (k === 'quality') { renderScale = 1; resize(); const i = stageIndex; stageQ = ''; setStage(i); }
  }
});
root.addEventListener('input', e => {
  const k = e.target.dataset.set; if (!k) return;
  cfg[k] = Number(e.target.value); saveCfg();
  audio.setVolume(cfg.music, cfg.sfx);
  $('#o-' + k).textContent = k === 'sens' ? cfg[k].toFixed(2) : k === 'offset' ? `${cfg[k] > 0 ? '+' : ''}${cfg[k]}ms` : Math.round(cfg[k] * 100);
});
function closeOverlay() {
  const was = S.overlay;
  if (was === 'calib') { S.calib = null; if (S.mode === 'select') preview(S.song); }
  if (S.mode === 'play' && (was === 'settings' || was === 'how')) overlay('pause');
  else overlay(null);
}
canvas.addEventListener('mousedown', e => { if (e.button !== 0 || touch) return; if (S.mode === 'play' && !S.overlay) { if (!S.locked && !S.follow) lockPointer(); shoot(e.timeStamp); } });
window.addEventListener('mousedown', e => {
  // マウス固定中は、画面のどこを押しても射撃
  if (e.button === 0 && document.pointerLockElement === canvas && e.target !== canvas) shoot(e.timeStamp);
  if (e.button === 0 && S.mode === 'intro' && document.pointerLockElement === canvas && S.modeT > 0.35) startPlay();
});
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  if (e.code === 'Escape') {
    // 再開はボタンで行う（ESCではブラウザがマウスの固定を許可しないため）
    if (S.overlay === 'pause') { if (S.follow || touch) resumeGame(); }
    else if (S.overlay) closeOverlay();
    else if (S.mode === 'play') pauseGame();
    return;
  }
  if (['Space', 'KeyZ', 'KeyX'].includes(e.code)) {
    e.preventDefault();
    if (e.repeat) return;
    if (S.overlay === 'calib') calibTap(e.timeStamp);
    else if (S.mode === 'intro' && S.modeT > 0.35) startPlay();
    else shoot(e.timeStamp);
  }
});
root.addEventListener('pointerdown', e => { if (S.overlay === 'calib' && !e.target.closest('button')) calibTap(e.timeStamp); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame(); if (audio.previewing) audio.stopPreview(); } else if (S.mode === 'select' || S.mode === 'diff') preview(S.song); });
window.addEventListener('blur', () => pauseGame());

// ---------- タイミング調整 ----------
function startCalib() {
  audio.init(); audio.stopPreview(); overlay('calib');
  const beat = 0.6, t0 = audio.ctx.currentTime + 0.6;
  S.calib = { t0, beat, taps: [], n: 40, last: -1 };
  for (let i = 0; i < 40; i++) audio.sfx('click', 0.9, i % 4 === 0 ? 1.25 : 1, t0 + i * beat);
}
function calibTap(stamp) {
  const c = S.calib; if (!c || c.done) return;
  const t = audio.audibleAt(stamp || performance.now()) - c.t0;
  const i = Math.round(t / c.beat);
  if (i < 4 || i >= c.n) return;
  c.taps.push(t - i * c.beat);
  $('#caldot').textContent = c.taps.length;
  if (c.taps.length >= 12) {
    const s = [...c.taps].sort((a, b) => a - b).slice(2, -2);
    const off = Math.round(s.reduce((a, b) => a + b, 0) / s.length * 1000 / 5) * 5;
    cfg.offset = clamp(off, -150, 150); saveCfg(); c.done = true;
    $('#calmsg').textContent = `判定タイミングを ${cfg.offset > 0 ? '+' : ''}${cfg.offset}ms に設定しました`;
  }
}

// ---------- 毎フレーム ----------
const INTENSITY = { intro: 0.45, verseA: 0.62, verseB: 0.75, chorus: 1, drop: 1.1, break: 0.38, last: 1.2, outro: 0.55 };
const st = { t: 0, beatPos: 0, beat: 0, barBeat: 0, low: 0, mid: 0, high: 0, intensity: 0.6, fever: 0, combo: 0 };
const sectionAt = (info, t) => { let s = info.sections[0]; for (const x of info.sections) if (t >= x.time) s = x; return s; };

function musicState(dt) {
  let data = null, t = S.clock, bpm = 124, info = null, playing = false;
  if (S.mode === 'play' && S.data) { data = S.data; t = audio.songTime(performance.now() + 8); bpm = song().bpm; info = S.chart.info; playing = true; }
  else if (audio.previewing) { data = audio.cache.get(audio.previewing); const s = SONGS.find(x => x.id === audio.previewing); t = audio.previewTime(); bpm = s.bpm; info = songInfo(s); }
  const spb = 60 / bpm;
  st.t = playing ? t : S.clock; st.beatPos = t / spb;
  const frac = st.beatPos - Math.floor(st.beatPos);
  const sec = info ? sectionAt(info, Math.max(0, t)) : null;
  st.intensity = lerp(st.intensity, sec && t >= 0 ? INTENSITY[sec.name] : 0.55, Math.min(1, dt * 3));
  st.beat = Math.exp(-frac * 5.5) * (audio.previewing || playing ? 1 : 0.35);
  st.barBeat = ((Math.floor(st.beatPos) % 4) + 4) % 4;
  if (data && t >= 0) {
    const i = Math.min(data.env.low.length - 1, Math.floor(t * 60));
    st.low = data.env.low[i] || 0; st.mid = data.env.mid[i] || 0; st.high = data.env.high[i] || 0;
  } else { st.low = st.beat * 0.6; st.mid = 0.25 + 0.15 * Math.sin(S.clock * 2); st.high = 0.2; }
  st.combo = S.judge ? S.judge.combo : 0;
  const want = S.mode === 'play' && st.combo >= 50 ? (st.combo >= 100 ? 1 : 0.7) : 0;
  S.fever += (want - S.fever) * Math.min(1, dt * (want > S.fever ? 2.5 : 0.8));
  st.fever = S.fever;
  return { t, info, sec, spb };
}

function updateHud(t, info, sec, spb) {
  const j = S.judge;
  if (hud.shownScore !== j.score) { hud.shownScore = j.score; hud.score.textContent = fmt(j.score); }
  if (S.comboShown !== j.combo) {
    hud.comboN.textContent = j.combo || S.comboShown;
    hud.combo.classList.toggle('on', j.combo >= 2);
    if (j.combo > S.comboShown) { hud.combo.classList.remove('bump'); void hud.combo.offsetWidth; hud.combo.classList.add('bump'); }
    S.comboShown = j.combo;
  }
  const n = j.history.length;
  if (hud.n !== n) {
    hud.n = n;
    const judged = j.hits + j.expired;
    hud.rate.textContent = judged ? Math.round(j.hits / judged * 100) + '%' : '--';
    hud.aim.textContent = j.hits + j.wild ? Math.round(j.aimSum / (j.hits + j.wild)) : '--';
    hud.beat.textContent = judged ? Math.round(j.timeSum / judged) : '--';
    hud.hist.innerHTML = j.history.slice(W < 600 ? -10 : -20).map(h => `<i class="g${h.g}"></i>`).join('');
  }
  hud.bar.style.transform = `scaleX(${clamp(t / info.duration, 0, 1).toFixed(4)})`;
  const sn = t >= 0 ? SECTION_JP[sec.name] : 'まもなく開始';
  if (hud.sec !== sn) { hud.sec = sn; hud.section.textContent = sn; }
  const bb = t >= -4 * spb ? ((Math.floor(t / spb) % 4) + 4) % 4 : -1;
  if (hud.bb !== bb) { hud.bb = bb; hud.beats.forEach((b, i) => b.classList.toggle('on', i === bb)); }
  // カウント表示
  let cd = '';
  const hold = audio.holdLeft();
  if (!S.overlay) {
    if (hold > 0.02) cd = String(Math.ceil(hold / 0.5));
    else if (t < 0) { const k = Math.ceil(-t / spb); cd = k <= 4 ? String(k) : 'READY'; }
    else if (t < spb * 1.5 && !j.history.length) cd = 'GO!';
  }
  if (cd !== S.countShown) {
    S.countShown = cd;
    hud.count.classList.toggle('hidden', !cd);
    if (cd) { hud.count.textContent = cd; hud.count.classList.remove('tick'); void hud.count.offsetWidth; hud.count.classList.add('tick'); }
  }
  const need = !touch && !S.follow && !S.locked && !S.overlay && !DEV;
  const msg = need ? 'クリックするとマウスで狙えるようになります' : S.follow && t < 3 && !touch ? 'マウスを固定できないため、ポインタの位置で狙います（ESCで一時停止）' : '';
  if (hud.msg !== msg) { hud.msg = msg; hud.lock.textContent = msg; hud.lock.classList.toggle('hidden', !msg); }
}

const post_fx = { exposure: 1, bloom: 1, flash: 0, flashColor: new THREE.Color(), aber: 0 };
let lastFrame = 0, slow = 0, frames = 0, frameSum = 0;
function step(dt, render = true) {
  S.clock += dt; S.modeT += dt;
  if (S.mode === 'intro' && S.modeT > 3.8) startPlay();
  const paused = S.mode === 'play' && audio.frozen !== null;
  const m = musicState(dt);
  if (S.mode === 'play') {
    targets.update(m.t, S.judge.done);
    if (!paused && audio.holdLeft() === 0) {
      const missed = S.judge.expire(m.t - cfg.offset / 1000);
      for (const n of missed) {
        targets.resolve(n, m.t, false);
        const p = new THREE.Vector3(); posAt(n, m.t, p); pop(p, 0, '');
        audio.sfx('miss', 0.35);
      }
      if (missed.length) comboChanged();
    }
    updateHud(m.t, m.info, m.sec, m.spb);
    // 全部の的が終わって余韻が過ぎたら結果へ
    const last = S.chart.notes[S.chart.notes.length - 1].t;
    if (!paused && ((S.judge.finished && m.t > last + 1.8) || m.t > m.info.duration - 0.1)) finish();
  }
  if (S.mode === 'result') {
    // 合計点を数え上げる
    const el = $('#rscore');
    if (el) { const v = fmt(S.result.score * (1 - Math.pow(1 - clamp(S.modeT / 1.1, 0, 1), 3))); if (el.textContent !== v) el.textContent = v; }
  }
  if (!render) return;
  // カメラ
  if (S.mode === 'play') { camera.position.set(0, EYE, 0); camera.rotation.set(S.pitch, S.yaw, 0); }
  else if (S.mode === 'intro') {
    const k = smooth(0, 3.6, S.modeT);
    camera.position.set(lerp(-9, 0, k), lerp(9, EYE, k), lerp(9, 0, k));
    camera.rotation.set(lerp(-0.2, S.pitch, k), lerp(-0.42, S.yaw, k), 0);
  } else {
    camera.position.set(Math.sin(S.clock * 0.09) * 2.2, 3.1 + Math.sin(S.clock * 0.13) * 0.5, 3.5);
    camera.rotation.set(0.11, Math.sin(S.clock * 0.07) * 0.2, 0);
  }
  if (!paused) {
    stage.update(st);
    fx.update(dt, camera, renderer.domElement.height);
    weapon.update(dt, S.clock, st.beat);
  }
  S.flash *= Math.exp(-dt * 4.5);
  post_fx.exposure = 0.92; post_fx.bloom = 0.66 + 0.22 * st.beat * st.intensity + S.fever * 0.25;
  post_fx.flash = S.flash + S.fever * 0.07 * (0.5 + st.beat); post_fx.flashColor.copy(S.fever > 0.3 && S.flash < 0.05 ? tmpColor.set('#ff4fc3') : S.flashColor);
  post_fx.aber = S.flash * 1.5;
  const showGun = S.mode === 'play';
  post.render(scene, camera, showGun ? weapon.scene : null, weapon.camera, post_fx);
}
const tmpColor = new THREE.Color();

function loop(now) {
  requestAnimationFrame(loop);
  const raw = lastFrame ? (now - lastFrame) / 1000 : 1 / 60;
  lastFrame = now;
  step(Math.min(0.1, raw));
  // 重いときは解像度を少し下げる（曲の進行には影響しない）
  if (S.mode === 'play' && raw < 0.5) {
    frames++; frameSum += raw;
    if (frameSum >= 2) {
      const avg = frameSum / frames; frames = 0; frameSum = 0;
      if (avg > 1 / 45 && renderScale > 0.62) { renderScale = Math.max(0.6, renderScale - 0.14); resize(); }
      else if (avg < 1 / 58 && renderScale < 1) { if (++slow > 3) { slow = 0; renderScale = Math.min(1, renderScale + 0.1); resize(); } }
    }
  }
}

resize();
setStage(0);
show(UI.title(touch));
if (DEV) {
  // 検査用：描画ループを止めて、1枚ずつ進められるようにする
  window.__bs = {
    S, cfg, audio, targets, fx, renderer, scene, camera, post, weapon, posAt,
    get stage() { return stage; },
    step, shoot, finish, startPlay, startIntro, toSelect, toDiff, toMenu, setStage, resize, overlay, pauseGame, resumeGame, comboChanged,
    aimAt(x, y, z) { S.yaw = Math.atan2(-x, -z); S.pitch = Math.atan2(y - EYE, Math.hypot(x, z)); },
  };
}
// 検査（#dev）では描画ループを回さず、1枚ずつ進める
if (!DEV || location.hash.includes('loop')) requestAnimationFrame(loop);
