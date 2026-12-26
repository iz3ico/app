import * as THREE from 'three';
import { TOOLS, UPGRADES, CARTS, STAGES, ENH_MAX, enhPrice, BB_SIZES } from './data.js';
import { clamp, lerp, fmt, store } from './util.js';
import { buildStage } from './world.js';
import { BBField, bbUniforms } from './bb.js';
import { buildTools, makeCart, makeIcons } from './tools.js';
import { Particles, CYAN } from './fx.js';
import { Post } from './post.js';
import { createUI } from './ui.js';
import { pending } from './tex.js';
import { initAudio, setVolumes, setAmbience, setMotor, sfx, suspendAudio } from './audio.js';

const dev = location.hash.includes('dev');
const SAVE_KEY = 'bbcleanup_save_v1';
const canvas = document.getElementById('view');

/* ---------- 保存 ---------- */
const fresh = () => ({
  v: 1, money: 0, held: 0, total: 0, stage: 0, tool: 0, owned: [0], enh: [0, 0, 0, 0, 0, 0, 0, 0],
  up: { cap: 0, speed: 0, rate: 0, range: 0 }, cart: 0, unlocked: [true, false, false, false], done: [false, false, false, false],
  got: [0, 0, 0, 0], bits: {}, opts: { size: 'big', quality: 'auto', sfx: 0.9, bgm: 0.5, amb: 0.6, sens: 1, invert: false }
});
let hasSave = false;
function loadSave() {
  const raw = store.get(SAVE_KEY);
  const d = fresh();
  if (!raw) return d;
  try {
    const s = JSON.parse(raw);
    if (s.v !== 1) return d;
    hasSave = true;
    return { ...d, ...s, up: { ...d.up, ...s.up }, opts: { ...d.opts, ...s.opts } };
  } catch (e) { return d; }
}
let S = loadSave();
const toB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode.apply(null, u.subarray(i, i + 4096)); return btoa(s); };
const fromB64 = s => { try { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; } catch (e) { return null; } };
let dirty = false, saveT = 0, started = false;
function save() {
  if (!field || !started) return;
  S.bits[S.stage] = toB64(field.bitset());
  S.got[S.stage] = field.count - field.remaining;
  store.set(SAVE_KEY, JSON.stringify(S));
  hasSave = true; dirty = false; saveT = 0;
}

/* ---------- 描画の準備 ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: dev });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.autoClear = false;
const world = new THREE.Scene(), vmScene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, 1, 0.06, 220);
camera.rotation.order = 'YXZ';
const vmCam = new THREE.PerspectiveCamera(55, 1, 0.02, 12);
const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.castShadow = true;
world.add(hemi, sun, sun.target);
const vmHemi = new THREE.HemisphereLight(0xffffff, 0x777066, 1.1), vmSun = new THREE.DirectionalLight(0xfff4e0, 1.8);
vmSun.position.set(-0.6, 1, 0.7);
vmScene.add(vmHemi, vmSun);
const pmrem = new THREE.PMREMGenerator(renderer);
const post = new Post(renderer);
const fx = new Particles();
world.add(fx.points);
const tools = buildTools();
tools.view.forEach(v => vmScene.add(v.g));
Object.values(tools.world).forEach(w => world.add(w.g));
let cart = makeCart(0); world.add(cart.g);

let stage = null, field = null, envRT = null;

/* ---------- 画質 ---------- */
const coarse = matchMedia('(pointer: coarse)').matches;
const Q = { high: { pr: 1.75, post: true, shadow: 4096, samples: 4 }, mid: { pr: 1.35, post: true, shadow: 2048, samples: 4 }, low: { pr: 1, post: false, shadow: 1024, samples: 0 } };
let qName = 'high';
function applyQuality(name) {
  qName = name;
  const q = Q[name];
  if (sun.shadow.mapSize.x !== q.shadow) {
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    renderer.shadowMap.needsUpdate = true;
  }
  resize();
}
const chooseQuality = () => S.opts.quality === 'auto' ? (coarse ? 'mid' : 'high') : S.opts.quality;
function resize() {
  const w = window.innerWidth || 1280, h = window.innerHeight || 720, q = Q[qName];
  let pr = Math.min(window.devicePixelRatio || 1, q.pr);
  pr = Math.min(pr, Math.sqrt(3.2e6 / (w * h)));
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  const a = w / h;
  camera.aspect = a; camera.fov = a >= 1 ? 66 : clamp(2 * Math.atan(0.46 / a) * 180 / Math.PI, 70, 90); camera.updateProjectionMatrix();
  vmCam.aspect = a; vmCam.fov = a >= 1.5 ? 55 : clamp(2 * Math.atan(0.72 / a) * 180 / Math.PI, 55, 105); vmCam.updateProjectionMatrix();
  if (q.post) post.setSize(Math.floor(w * pr), Math.floor(h * pr), q.samples); else post.dispose();
}
window.addEventListener('resize', resize);

/* ---------- ステージ ---------- */
const P = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0, pitch: -0.3, bobT: 0, eye: 1.55, turn: 0, speed: 0 };
function fitShadow() {
  const b = stage.bounds, d = stage.sunDir;
  const c = new THREE.Vector3((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2);
  sun.target.position.copy(c); sun.position.copy(c).addScaledVector(d, 90); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  const view = new THREE.Matrix4().lookAt(sun.position, c, new THREE.Vector3(0, 1, 0)).setPosition(sun.position).invert();
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const x of [b.x0, b.x1]) for (const y of [0, Math.min(b.H, 12)]) for (const z of [b.z0, b.z1]) box.expandByPoint(v.set(x, y, z).applyMatrix4(view));
  const cam = sun.shadow.camera;
  cam.left = box.min.x; cam.right = box.max.x; cam.bottom = box.min.y; cam.top = box.max.y; cam.near = -box.max.z - 2; cam.far = -box.min.z + 2;
  cam.updateProjectionMatrix();
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
}
function loadStage(id) {
  if (field) { world.remove(field.group); field.dispose(); field = null; }
  if (stage) { world.remove(stage.group); stage.dispose(); }
  fx.clear();
  clearPending = -1; pendingGrab = null; pingT = 0; markCache = [];
  S.stage = id;
  stage = buildStage(id);
  const th = stage.theme;
  world.add(stage.group);
  hemi.color.set(th.hemi[0]); hemi.groundColor.set(th.hemi[1]); hemi.intensity = th.hemi[2];
  sun.color.set(th.sun[0]); sun.intensity = th.sun[1];
  world.fog = new THREE.FogExp2(th.fog[0], th.fog[1]);
  world.background = new THREE.Color(th.fog[0]);
  renderer.setClearColor(th.fog[0]);
  fitShadow();
  // 建屋そのものを映り込みに使う（床や金属の反射）
  stage.floorMat.aoMap = stage.aoTex; stage.floorMat.aoMapIntensity = 1;
  world.environment = null;
  if (envRT) envRT.dispose();
  const envScene = new THREE.Scene(); envScene.background = world.background; envScene.add(stage.group);
  const eh = new THREE.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2] * 1.3); envScene.add(eh);
  stage.group.position.y = -1.6; stage.floor.visible = true;
  envRT = pmrem.fromScene(envScene, 0.02, 0.1, 140);
  stage.group.position.y = 0; world.add(stage.group);
  world.environment = envRT.texture; vmScene.environment = envRT.texture;
  const info = STAGES[id];
  field = new BBField(stage, info.count, info.seed, S.bits[id] ? fromB64(S.bits[id]) : null);
  world.add(field.group);
  bbUniforms.uR.value = BB_SIZES[S.opts.size] || BB_SIZES.big;
  Object.assign(P, { x: stage.spawn.x, z: stage.spawn.z, yaw: stage.spawn.yaw, pitch: -0.3, vx: 0, vz: 0 });
  cartPos.set(P.x + 1.2, 0, P.z + 1);
  renderer.shadowMap.needsUpdate = true;
  setAmbience(id);
  S.got[id] = field.count - field.remaining;
}
const cartPos = new THREE.Vector3();
function rebuildCart() { world.remove(cart.g); cart.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); cart = makeCart(S.cart); world.add(cart.g); }

/* ---------- 能力値 ---------- */
const capOf = i => Math.round(TOOLS[i].cap * (1 + 0.25 * S.up.cap + 0.1 * S.enh[i])) + CARTS[S.cart].add;
const rateMul = () => 1 + 0.15 * S.up.rate + 0.15 * S.enh[S.tool];
const rangeMul = () => 1 + 0.12 * S.up.range + 0.08 * S.enh[S.tool];
const walkSpeed = () => 3.0 * (1 + 0.09 * S.up.speed);
const machine = () => tools.world[S.tool] || null;

/* ---------- 入力 ---------- */
const keys = {}, input = { act: false, actPressed: false, mx: 0, my: 0, run: false };
let locked = false, wantMenuOnUnlock = false, touchMode = false;
function setTouch(v) { if (touchMode === v) return; touchMode = v; ui.setTouch(v); }
function look(dx, dy, k = 0.0022) {
  const s = k * S.opts.sens;
  P.yaw -= dx * s; P.turn = lerp(P.turn, clamp(-dx * 0.02, -1, 1), 0.3);
  P.pitch = clamp(P.pitch - dy * s * (S.opts.invert ? -1 : 1), -1.35, 1.1);
}
function lockPointer() {
  if (touchMode || locked || dev) return;
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* 使えない環境ではドラッグで見回す */ }
}
function unlockPointer() { wantMenuOnUnlock = false; if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => {
  const was = locked; locked = document.pointerLockElement === canvas;
  if (locked) wantMenuOnUnlock = true;
  else if (was && wantMenuOnUnlock && !ui.open) { input.act = false; openMenu(); }
});
window.addEventListener('keydown', e => {
  if (e.code === 'Tab') { e.preventDefault(); if (!started) return; if (ui.open === 'shop') closeUI(); else openShop(); return; }
  if (e.code === 'Escape') { if (!started) return; if (ui.open && ui.open !== 'start' && ui.open !== 'loading') closeUI(); else if (!ui.open) openMenu(); return; }
  if (e.target && /INPUT|SELECT/.test(e.target.tagName)) return;
  keys[e.code] = true;
  if (!started || ui.open) return;
  if (e.code === 'KeyE' && !e.repeat) use();
  if (e.code === 'KeyF' && !e.repeat) ping();
  if (/^Digit[1-8]$/.test(e.code)) equip(+e.code[5] - 1);
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; input.act = false; });

const touches = new Map();
let stickId = null;
canvas.addEventListener('pointerdown', e => {
  initAudio();
  if (e.pointerType === 'touch') {
    setTouch(true);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 無視 */ }
    const left = e.clientX < window.innerWidth * 0.45 && e.clientY > window.innerHeight * 0.4;
    if (left && stickId === null) { stickId = e.pointerId; const r = ui.stick.getBoundingClientRect(); touches.set(e.pointerId, { type: 'stick', cx: r.left + r.width / 2, cy: r.top + r.height / 2, sx: e.clientX, sy: e.clientY }); }
    else touches.set(e.pointerId, { type: 'look', x: e.clientX, y: e.clientY });
    return;
  }
  setTouch(false);
  if (e.button !== 0 || !started || ui.open) return;
  lockPointer();
  input.act = true; input.actPressed = true;
  touches.set(e.pointerId, { type: 'mouse', x: e.clientX, y: e.clientY });
});
function pointerMove(e) {
  const t = touches.get(e.pointerId);
  if (!t) return;
  if (t.type === 'stick') {
    let dx = e.clientX - t.sx, dy = e.clientY - t.sy; const l = Math.hypot(dx, dy), m = 46;
    if (l > m) { dx *= m / l; dy *= m / l; }
    input.mx = dx / m; input.my = dy / m;
    ui.stick.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`;
  } else {
    if (t.type === 'mouse' && locked) return;
    look(e.clientX - t.x, e.clientY - t.y, t.type === 'mouse' ? 0.004 : 0.0056);
    t.x = e.clientX; t.y = e.clientY;
  }
}
function pointerEnd(e) {
  const t = touches.get(e.pointerId);
  if (t) {
    if (t.type === 'stick') { stickId = null; input.mx = input.my = 0; ui.stick.firstElementChild.style.transform = ''; }
    if (t.type === 'mouse' || t.type === 'act') input.act = false;
    touches.delete(e.pointerId);
  }
  if (e.pointerType === 'mouse') input.act = false;
}
window.addEventListener('pointermove', pointerMove);
window.addEventListener('pointerup', pointerEnd);
window.addEventListener('pointercancel', pointerEnd);
document.addEventListener('mousemove', e => { if (locked && !ui.open) look(e.movementX, e.movementY); });
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('touchstart', () => setTouch(true), { passive: true, once: true });
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());

/* ---------- 画面の切り替え ---------- */
const ui = createUI(document.getElementById('ui'), {
  capOf,
  action(a, v) {
    initAudio();
    if (a === 'play') return play();
    if (a === 'close') return closeUI();
    if (a === 'menu') return openMenu();
    if (a === 'shop') return openShop();
    if (a === 'stages') return openShop('stage');
    if (a === 'use') return use();
    if (a === 'equip') { equip(+v); ui.refreshShop(); return; }
    if (a === 'buyTool') return buyTool(+v);
    if (a === 'enh') return buyEnh(+v);
    if (a === 'buyUp') return buyUp(v);
    if (a === 'buyCart') return buyCart();
    if (a === 'goStage') return goStage(+v);
    if (a === 'reset') return resetAll();
  },
  option(name, val) {
    S.opts[name] = val; dirty = true;
    if (name === 'size') bbUniforms.uR.value = BB_SIZES[val];
    if (name === 'quality') { slowT = 0; applyQuality(chooseQuality()); }
    setVolumes({ sfx: S.opts.sfx, bgm: S.opts.bgm, amb: S.opts.amb });
  }
});
// スマホの回収ボタンと走るボタン
ui.tact.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); if (ui.open) return; input.act = true; input.actPressed = true; touches.set(e.pointerId, { type: 'act', x: e.clientX, y: e.clientY }); });
ui.trun.addEventListener('pointerdown', e => { e.preventDefault(); input.run = !input.run; ui.trun.classList.toggle('on', input.run); });
if (coarse) setTouch(true);

const shopData = () => {
  const prog = STAGES.map((t, i) => i === S.stage && field ? 1 - field.remaining / field.count : (S.got[i] || 0) / t.count);
  return { money: S.money, owned: S.owned, tool: S.tool, enh: S.enh, up: S.up, cart: S.cart, unlocked: S.unlocked, done: S.done, stage: S.stage, progress: prog };
};
function openShop(tab) { if (!started) return; input.act = false; unlockPointer(); sfx.ui(); ui.openShop(shopData, tab); }
function openMenu() { if (!started) return; input.act = false; unlockPointer(); ui.menu(S.opts); save(); }
function closeUI() { ui.close(); resetArmed = false; for (const k in keys) keys[k] = false; lockPointer(); }
function play() {
  initAudio(); setVolumes({ sfx: S.opts.sfx, bgm: S.opts.bgm, amb: S.opts.amb });
  started = true; ui.close(); ui.showHud(true); ui.resetMoney(S.money); lockPointer();
  if (!hasSave) { ui.toast('まずは足もとのBB弾を狙ってクリック（回収ボタン）'); setTimeout(() => ui.toast('青いBB BOXに入れるとお金になります'), 2800); }
  save();
}
let resetArmed = false;
function resetAll() {
  if (!resetArmed) { resetArmed = true; const b = document.querySelector('.btn.danger'); if (b) b.textContent = 'もう一度押すと全部消えます'; return; }
  resetArmed = false; store.del(SAVE_KEY);
  const opts = S.opts; S = fresh(); S.opts = opts; hasSave = false;
  rebuildCart(); loadStage(0); equip(0, true); ui.resetMoney(0); ui.close(); ui.toast('最初から始めます');
}

/* ---------- 買い物・装備 ---------- */
function equip(i, silent) {
  if (!S.owned.includes(i)) { if (!silent) { sfx.deny(); ui.toast('まだ持っていません（ショップで購入）', 'warn'); } return; }
  S.tool = i; cd = 0.25; useT = 99; acc = 0; pendingGrab = null; setMotor(0); dirty = true;
  tools.view.forEach((v, k) => { v.g.visible = k === i; });
  for (const [k, w] of Object.entries(tools.world)) w.g.visible = +k === i;
  if (machine() && P.pitch > -0.4) P.pitch = i === 7 ? -0.54 : -0.5;
  if (!silent) sfx.equip();
}
function spend(p) { if (S.money < p) { sfx.deny(); ui.toast('お金が足りません', 'warn'); return false; } S.money -= p; return true; }
function bought(msg) { sfx.buy(); ui.toast(msg, 'good'); dirty = true; save(); ui.refreshShop(); }
function buyTool(i) {
  if (S.owned.includes(i) || !spend(TOOLS[i].price)) return;
  S.owned.push(i); equip(i, true); bought(TOOLS[i].name + ' を手に入れた！');
}
function buyEnh(i) {
  const lv = S.enh[i];
  if (!S.owned.includes(i) || lv >= ENH_MAX || !spend(enhPrice(i, lv))) return;
  S.enh[i]++; bought(TOOLS[i].name + ' の性能が上がった！');
}
function buyUp(id) {
  const u = UPGRADES.find(x => x.id === id), lv = S.up[id];
  if (lv >= u.max || !spend(u.prices[lv])) return;
  S.up[id]++; bought(u.name + ' Lv' + S.up[id]);
}
function buyCart() {
  const n = CARTS[S.cart + 1];
  if (!n || !spend(n.price)) return;
  S.cart++; rebuildCart(); bought(n.name + ' がついてくる！');
}
function goStage(id) {
  if (!S.unlocked[id] || id === S.stage) return;
  if (S.held > 0) { const g = Math.round(S.held * STAGES[S.stage].price); S.money += g; ui.toast('持っていた ' + fmt(S.held) + ' 個を売りました +$' + fmt(g), 'good'); S.held = 0; }
  save();
  ui.loading(STAGES[id].ja + ' へ移動中…');
  unlockPointer(); setMotor(0);
  const go = () => { loadStage(id); ui.close(); ui.resetMoney(S.money); save(); ui.toast('STAGE ' + (id + 1) + '　' + STAGES[id].name); };
  if (dev) go(); else setTimeout(go, 60);
}

/* ---------- 回収 ---------- */
let cd = 0, useT = 99, useDur = 0.45, got = false, acc = 0, pendingGrab = null, fullT = 0, activeNow = false, clearPending = -1;
const fwd = new THREE.Vector3(), rgt = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
function axes() { fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); rgt.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw)); }
// 画面手前の道具の位置を、倉庫の中の座標にする
function intake(x, y, z) { camera.updateMatrixWorld(); return camera.localToWorld(new THREE.Vector3(x * Math.min(1, camera.aspect / 1.6), y, z)); }
function aimPoint(reach) {
  camera.getWorldDirection(tmp);
  const h = Math.hypot(tmp.x, tmp.z);
  let d = tmp.y < -0.05 ? camera.position.y / -tmp.y * h : 99;
  d = clamp(d, 0.55, reach * rangeMulSoft());
  return { x: P.x + fwd.x * d, z: P.z + fwd.z * d };
}
const rangeMulSoft = () => 1 + 0.05 * S.up.range;
function take(ids, target, dur, arc) {
  const n = field.collect(ids, target, dur, arc);
  if (!n) return 0;
  S.held += n; S.total += n; S.got[S.stage] = field.count - field.remaining; dirty = true;
  if (field.remaining === 0 && !S.done[S.stage]) finishStage();
  return n;
}
function fullWarn() {
  if (fullT > 0) return;
  fullT = 2.2; sfx.deny(); ui.toast('いっぱいです！ BB BOXに入れよう', 'warn');
}
function push(x, z, radius, max, vel, test) {
  const out = field.query(x, z, radius, test, []);
  const step = Math.max(1, out.length / max);
  for (let i = 0; i < out.length; i += step) {
    const id = out[i | 0][0], v = vel(field.pos[id * 3], field.pos[id * 3 + 2]);
    field.activate(id, v[0] + (Math.random() - 0.5) * 0.25, v[1], v[2] + (Math.random() - 0.5) * 0.25);
  }
}
function tap() {
  const i = S.tool, t = TOOLS[i], space = capOf(i) - S.held;
  if (space <= 0) return fullWarn();
  cd = t.cd / rateMul(); useT = 0; useDur = Math.min(0.62, cd * 0.95); got = false;
  if (i === 0) {
    camera.getWorldDirection(tmp);
    if (tmp.y > -0.06) return;
    const k = (camera.position.y - bbUniforms.uR.value) / -tmp.y;
    const hx = camera.position.x + tmp.x * k, hz = camera.position.z + tmp.z * k;
    if (Math.hypot(hx - P.x, hz - P.z) > t.reach * rangeMul()) { ui.toast('もう少し近くを狙おう'); cd = 0.4; useT = 99; return; }
    let best = -1, bd = t.radius * rangeMul();
    for (const [id] of field.query(hx, hz, 0.5, null, [])) {
      tmp2.set(field.pos[id * 3], field.pos[id * 3 + 1] + bbUniforms.uR.value, field.pos[id * 3 + 2]).sub(camera.position);
      const d = tmp2.addScaledVector(tmp, -tmp2.dot(tmp)).length();
      if (d < bd) { bd = d; best = id; }
    }
    if (best < 0) { cd = 0.18; return; }
    got = true;
    if (take([best], intake(0.1, -0.3, -0.7), 0.32, 0.18)) { sfx.pick(); sfx.drop(1); }
    return;
  }
  const T = aimPoint(t.reach), rad = t.radius * rangeMul();
  const limit = Math.round(t.cap * (1 + 0.1 * S.enh[i]));
  pendingGrab = {
    t: useDur * 0.38, run() {
      const n = Math.min(limit, capOf(i) - S.held);
      if (n <= 0) return;
      const ids = field.query(T.x, T.z, rad, null, [], n).map(o => o[0]);
      const c = take(ids, intake(i === 1 ? 0.14 : -0.06, -0.32, -0.95), 0.3, 0.14);
      if (c) { got = true; (i === 1 ? sfx.scoop : sfx.pan).call(sfx, c); sfx.drop(c); fx.dust(T.x, T.z, 8, rad * 1.6); }
      push(T.x, T.z, rad * 1.8, 14, (x, z) => [(x - T.x) * 1.1, 0.35, (z - T.z) * 1.1]);
    }
  };
}
function rectTest(f0, f1, half) {
  const px = P.x, pz = P.z, fx0 = fwd.x, fz0 = fwd.z, rx = rgt.x, rz = rgt.z;
  return (x, z) => { const dx = x - px, dz = z - pz, f = dx * fx0 + dz * fz0, s = dx * rx + dz * rz; return f >= f0 && f <= f1 && Math.abs(s) <= half; };
}
function sweepBroom() {
  const t = TOOLS[3];
  if (capOf(3) - S.held <= 0) return fullWarn();
  cd = t.cd / rateMul(); useT = 0; useDur = cd * 0.95; got = false;
  const half = t.width * rangeMul() / 2, f0 = 0.35, f1 = f0 + t.depth * rangeMul();
  pendingGrab = {
    t: useDur * 0.45, run() {
      axes();
      const cx = P.x + fwd.x * (f0 + f1) / 2, cz = P.z + fwd.z * (f0 + f1) / 2, rad = Math.hypot((f1 - f0) / 2, half);
      const n = Math.min(Math.round(t.per * (1 + 0.15 * S.enh[3] + 0.1 * S.up.rate)), capOf(3) - S.held);
      if (n <= 0) return;
      const ids = field.query(cx, cz, rad, rectTest(f0, f1, half), [], n).map(o => o[0]);
      const c = take(ids, intake(0.05, -0.62, -1.5), 0.3, 0.12);
      sfx.sweep(c);
      for (let k = 0; k < 7; k++) { const s = (k / 6 - 0.5) * half * 2; fx.dust(P.x + fwd.x * 1.5 + rgt.x * s, P.z + fwd.z * 1.5 + rgt.z * s, 3, 0.3); }
      push(cx, cz, rad, 40, () => [fwd.x * 1.1, 0.25, fwd.z * 1.1], rectTest(f0, f1 + 0.4, half + 0.25));
    }
  };
}
function suction(dt) {
  const i = S.tool, t = TOOLS[i];
  const space = capOf(i) - S.held;
  if (space <= 0) { fullWarn(); return false; }
  const range = t.range * rangeMul(), ang = t.angle * (1 + 0.05 * S.up.range);
  const nd = i === 4 ? 0.8 : 0.95, nx = P.x + fwd.x * nd, nz = P.z + fwd.z * nd;
  const px = P.x, pz = P.z, ca = Math.cos(ang), fx0 = fwd.x, fz0 = fwd.z;
  const cone = (x, z) => { const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); return d > 0.25 && d < range && (dx * fx0 + dz * fz0) / d > ca; };
  acc += t.rate * rateMul() * dt;
  const out = field.query(nx, nz, range, cone, []);
  out.sort((a, b) => a[1] - b[1]);
  const n = Math.min(Math.floor(acc), space, out.length);
  acc -= Math.floor(acc);
  const target = i === 4 ? intake(0.2, -0.3, -1.0) : intake(0.12, -0.44, -1.05);
  if (n > 0) { const c = take(out.slice(0, n).map(o => o[0]), target, 0.26, 0.07); got = true; if (Math.random() < dt * 14) sfx.suck(c); }
  const rest = out.length - n, m = Math.min(rest, i === 4 ? 7 : 16);
  for (let k = 0; k < m; k++) {
    const id = out[n + Math.floor(Math.random() * rest)][0], dx = nx - field.pos[id * 3], dz = nz - field.pos[id * 3 + 2], d = Math.hypot(dx, dz) || 1;
    field.activate(id, dx / d * 0.5, 0.06, dz / d * 0.5);
  }
  if (Math.random() < dt * 26) fx.add(nx + rgt.x * (Math.random() - 0.5) * 0.9 + fwd.x * 0.7, 0.05, nz + rgt.z * (Math.random() - 0.5) * 0.9 + fwd.z * 0.7, -fwd.x * 1.4, 0.3, -fwd.z * 1.4, CYAN, 0.035, 0.5, 0, 0, 0.55);
  return true;
}
function drive(dt) {
  const i = S.tool, t = TOOLS[i];
  const space = capOf(i) - S.held;
  if (space <= 0) { fullWarn(); return false; }
  const mega = i === 7, half = t.width * rangeMul() / 2, f0 = mega ? 2.3 : 1.5, f1 = f0 + t.depth * (1 + 0.04 * S.up.range);
  const cx = P.x + fwd.x * (f0 + f1) / 2, cz = P.z + fwd.z * (f0 + f1) / 2;
  acc += t.rate * rateMul() * dt;
  const n = Math.min(Math.floor(acc), space);
  acc -= Math.floor(acc);
  if (n > 0) {
    const out = field.query(cx, cz, Math.hypot((f1 - f0) / 2, half), rectTest(f0, f1, half), [], n);
    if (out.length) {
      const d = mega ? 1.75 : 1.2, side = Math.random() < 0.5 ? -1 : 1, off = (mega ? 1.12 : 0.6) * side, target = new THREE.Vector3(P.x + fwd.x * d + rgt.x * off, mega ? 1.1 : 0.66, P.z + fwd.z * d + rgt.z * off);
      const c = take(out.map(o => o[0]), target, mega ? 0.3 : 0.24, mega ? 0.35 : 0.2);
      got = true; if (Math.random() < dt * 12) sfx.suck(c);
      if (Math.random() < dt * 20) fx.dust(cx + rgt.x * (Math.random() - 0.5) * half * 2, cz + rgt.z * (Math.random() - 0.5) * half * 2, 4, 0.4);
    }
  }
  return true;
}

function finishStage() {
  const id = S.stage, st = STAGES[id];
  S.done[id] = true; S.money += st.bonus; if (id < 3) S.unlocked[id + 1] = true;
  dirty = true; clearPending = 0.9;
  sfx.clear();
  ui.gain(st.bonus);
}
function showClear() {
  const id = S.stage;
  input.act = false; unlockPointer(); save();
  fx.confetti(P.x + fwd.x * 3, 2.2, P.z + fwd.z * 3, 420);
  ui.clear({ stage: id, total: STAGES[id].count, bonus: STAGES[id].bonus, next: id < 3 ? id + 1 : null });
}

/* ---------- E：使う ---------- */
let nearBox = null, nearShop = false;
function reachPoints() {
  const m = machine();
  return m ? [[P.x, P.z], [P.x + fwd.x * m.front.z, P.z + fwd.z * m.front.z]] : [[P.x, P.z]];
}
function findNear() {
  axes();
  const pts = reachPoints();
  nearBox = stage.boxes.find(b => pts.some(([x, z]) => Math.hypot(b.x - x, b.z - z) < 2.35)) || null;
  nearShop = !!stage.shop && pts.some(([x, z]) => Math.hypot(stage.shop.x - x, stage.shop.z - z) < 1.9);
}
function deposit(box) {
  const n = S.held, st = STAGES[S.stage];
  const g = Math.max(1, Math.round(n * st.price));
  S.held = 0; S.money += g; dirty = true;
  camera.updateMatrixWorld();
  const from = camera.localToWorld(new THREE.Vector3(0.1, -0.4, -0.8));
  const target = new THREE.Vector3(box.x, 1.2, box.z);
  const show = Math.min(n, 240);
  for (let i = 0; i < show && field.fly.length < 690; i++) {
    field.fly.push({ x: from.x + (Math.random() - 0.5) * 0.25, y: from.y + (Math.random() - 0.5) * 0.15, z: from.z + (Math.random() - 0.5) * 0.25, s: 1, t: -Math.random() * Math.min(0.8, show / 200), d: 0.45 + Math.random() * 0.2, arc: 0.4 + Math.random() * 0.4, target });
  }
  fx.spark(box.x, 1.3, box.z, 10 + Math.min(50, n / 10), 0.8);
  sfx.deposit(n); ui.gain(g); save();
}
function use() {
  if (!started || ui.open) return;
  findNear();
  if (nearBox && S.held > 0) return deposit(nearBox);
  if (nearShop) return openShop();
  if (nearBox) return ui.toast('持っているBB弾がありません');
  if (S.held > 0) ui.toast('BB BOXの近くで使ってね');
}
let pingT = 0, markT = 0, markCache = [];
function ping() {
  if (field.remaining > 4000) return ui.toast('まだたくさん残っています。白い山を探そう');
  pingT = 6; markT = 0; sfx.ui();
}

/* ---------- 更新 ---------- */
let time = 0, stepAcc = 0;
function collide(x, z, r) {
  for (let it = 0; it < 2; it++) for (const o of stage.obstacles) {
    const qx = clamp(x, o.x0, o.x1), qz = clamp(z, o.z0, o.z1), dx = x - qx, dz = z - qz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); x = qx + dx / d * r; z = qz + dz / d * r; }
    else {
      const m = Math.min(x - o.x0, o.x1 - x, z - o.z0, o.z1 - z);
      if (m === x - o.x0) x = o.x0 - r; else if (m === o.x1 - x) x = o.x1 + r; else if (m === z - o.z0) z = o.z0 - r; else z = o.z1 + r;
    }
  }
  const b = stage.bounds;
  return [clamp(x, b.x0 + r, b.x1 - r), clamp(z, b.z0 + r, b.z1 - r)];
}
function update(dt) {
  time += dt;
  const playing = started && !ui.open;
  P.turn *= Math.exp(-6 * dt);
  if (playing) {
    let mx = input.mx, my = input.my;
    if (keys.KeyW) my -= 1; if (keys.KeyS) my += 1; if (keys.KeyA) mx -= 1; if (keys.KeyD) mx += 1;
    const ax = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), ay = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
    if (ax || ay) look(ax * 700 * dt, ay * 500 * dt);
    const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    const run = keys.ShiftLeft || keys.ShiftRight || input.run;
    const m = machine();
    const sp = walkSpeed() * (run ? 1.7 : 1) * (S.tool === 7 ? 1.15 : 1) * (input.act && (S.tool >= 4) ? 0.85 : 1);
    axes();
    const tx = (fwd.x * -my + rgt.x * mx) * sp, tz = (fwd.z * -my + rgt.z * mx) * sp;
    const k = 1 - Math.exp(-11 * dt);
    P.vx += (tx - P.vx) * k; P.vz += (tz - P.vz) * k;
    const ox = P.x, oz = P.z;
    let [nx, nz] = collide(P.x + P.vx * dt, P.z + P.vz * dt, m ? 0.45 : 0.3);
    if (m) {
      const fxp = nx + fwd.x * m.front.z, fzp = nz + fwd.z * m.front.z;
      const [cx, cz] = collide(fxp, fzp, m.front.r);
      [nx, nz] = collide(nx + cx - fxp, nz + cz - fzp, 0.45);
    }
    P.x = nx; P.z = nz;
    P.speed = dt > 0 ? Math.min(8, Math.hypot(P.x - ox, P.z - oz) / dt) : 0;
    if (P.speed > 0.4) {
      const before = Math.floor(P.bobT / Math.PI);
      P.bobT += dt * (5.2 + P.speed * 1.1);
      if (Math.floor(P.bobT / Math.PI) !== before && !m) sfx.step(run);
      // 歩くと足もとの弾がはじける
      stepAcc += dt;
      if (stepAcc > 0.09 && !m) {
        stepAcc = 0;
        const dx = (P.x - ox) / dt, dz = (P.z - oz) / dt, h = Math.hypot(dx, dz) || 1;
        push(P.x + dx / h * 0.22, P.z + dz / h * 0.22, 0.2, 5, () => [dx * 0.45, 0.45, dz * 0.45]);
      }
    }
  } else { P.vx = P.vz = 0; P.speed = 0; }

  camera.position.x = P.x; camera.position.z = P.z;
  const targetEye = (machine() && machine().eye) || 1.55;
  P.eye += (targetEye - P.eye) * (1 - Math.exp(-6 * dt));
  const bob = machine() ? 0 : Math.min(1, P.speed / 3);
  camera.position.y = P.eye + Math.abs(Math.sin(P.bobT)) * 0.035 * bob;
  camera.rotation.set(P.pitch, P.yaw, Math.sin(P.bobT) * 0.003 * bob);
  camera.updateMatrixWorld();
  axes();

  cd -= dt; fullT -= dt; useT += dt / useDur;
  if (pendingGrab) { pendingGrab.t -= dt; if (pendingGrab.t <= 0) { const g = pendingGrab; pendingGrab = null; g.run(); } }
  activeNow = false;
  const pressed = input.act || input.actPressed;
  if (playing && pressed) {
    const i = S.tool, mode = TOOLS[i].mode;
    if (mode === 'tap') { if (cd <= 0) tap(); }
    else if (i === 3) { if (cd <= 0) sweepBroom(); }
    else if (i < 6) activeNow = suction(dt);
    else activeNow = drive(dt);
  } else acc = 0;
  input.actPressed = false;
  const fill = S.held / capOf(S.tool);
  setMotor(activeNow ? S.tool : 0, Math.min(1, fill));

  // 道具の動き
  const st = { dt, time, use: Math.min(1, useT), fill, active: activeNow, got, moving: P.speed > 0.3, turn: P.turn };
  if (useT > 1) st.use = 1;
  const vm = tools.view[S.tool];
  if (vm) {
    vm.anim(st);
    vm.g.position.set(Math.cos(P.bobT) * 0.008 * bob + P.turn * 0.018, -Math.abs(Math.sin(P.bobT)) * 0.01 * bob + Math.sin(time * 1.6) * 0.002, 0);
  }
  const m = machine();
  if (m) { m.g.position.x = P.x; m.g.position.z = P.z; m.g.rotation.y = P.yaw; m.anim(st); }
  // 台車
  if (S.cart) {
    const tx = P.x + fwd.x * -1.35 + rgt.x * 0.75, tz = P.z + fwd.z * -1.35 + rgt.z * 0.75;
    const [cx, cz] = collide(tx, tz, 0.45);
    const k = 1 - Math.exp(-3.5 * dt), px = cartPos.x, pz = cartPos.z;
    cartPos.x += (cx - cartPos.x) * k; cartPos.z += (cz - cartPos.z) * k;
    cart.g.position.copy(cartPos);
    let d = P.yaw - cart.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); cart.g.rotation.y += d * k;
    cart.anim(S.held / capOf(S.tool), Math.hypot(cartPos.x - px, cartPos.z - pz));
  }
  cart.g.visible = !!S.cart;

  field.update(dt, camera.position, qName);
  for (const u of stage.updaters) u(dt, time);
  fx.update(dt, renderer.domElement.height, camera.fov);
  if (clearPending > 0) { clearPending -= dt; if (clearPending <= 0) showClear(); }

  // HUD と案内
  if (started) {
    ui.update({ money: S.money, held: S.held, cap: capOf(S.tool), collected: field.count - field.remaining, total: field.count, remaining: field.remaining, stage: S.stage, tool: S.tool, owned: S.owned }, dt);
    findNear();
    const key = touchMode ? 'E' : '<kbd>E</kbd>';
    let pr = null;
    if (playing) {
      if (nearBox && S.held > 0) pr = `${key}　BB弾 ${fmt(S.held)}個を入れる（+$${fmt(Math.max(1, Math.round(S.held * STAGES[S.stage].price)))}）`;
      else if (nearShop) pr = `${key}　ショップを開く`;
    }
    ui.prompt(pr);
    markers(dt, playing);
  }
  if (dirty && started) { saveT += dt; if (saveT > 3) save(); }
}
const mv = new THREE.Vector3();
function project(x, y, z) {
  const w = window.innerWidth, h = window.innerHeight;
  mv.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
  const front = mv.z < -0.1;
  const p = mv.clone().applyMatrix4(camera.projectionMatrix);
  if (front && Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.82) return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h, off: false };
  let ax = mv.x, ay = mv.y;
  if (!front && Math.abs(ax) < 0.3) ax = ax < 0 ? -0.3 : 0.3;
  const a = Math.atan2(-ay, ax);
  return { x: w / 2 + Math.cos(a) * w * 0.3, y: h / 2 + Math.sin(a) * h * 0.26, off: true, ang: a };
}
function markers(dt, playing) {
  const list = [];
  if (playing) {
    if (S.held >= capOf(S.tool) && !nearBox) {
      let b = null, bd = 1e9;
      for (const q of stage.boxes) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < bd) { bd = d; b = q; } }
      if (b) list.push({ ...project(b.x, 1.45, b.z), cls: 'boxm', label: 'BB BOX ' + Math.round(bd) + 'm' });
    }
    pingT -= dt; markT -= dt;
    const few = field.remaining > 0 && (field.remaining <= 120 || field.remaining / field.count < 0.02);
    if (few || pingT > 0) {
      if (markT <= 0) { markT = 0.5; markCache = field.someRemaining(P.x, P.z, 8); }
      for (const r of markCache) if (r.d > 1.6) list.push({ ...project(r.x, 0.25, r.z), cls: 'bbm', label: Math.round(r.d) + 'm' });
    }
  }
  ui.markers(list);
}
function render() {
  const th = stage.theme;
  renderer.toneMappingExposure = th.exposure;
  if (Q[qName].post) post.render(world, camera, th.exposure, qName === 'high' ? 0.85 : 0.6);
  else { renderer.setRenderTarget(null); renderer.clear(); renderer.render(world, camera); }
  renderer.setRenderTarget(null);
  renderer.clearDepth();
  if (tools.view[S.tool] && (started || dev)) renderer.render(vmScene, vmCam);
}

/* ---------- ループ ---------- */
let last = 0, paused = false, slowT = 0, frames = 0, spent = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (paused || !field) { last = now; return; }
  const raw = (now - last) / 1000; last = now;
  const dt = clamp(raw, 0.001, 0.05);
  update(dt);
  render();
  // 重いときは画質を自動で下げる
  if (S.opts.quality === 'auto' && started && !ui.open && raw < 0.5) {
    frames++; spent += raw;
    if (spent > 2.5) {
      const fps = frames / spent;
      slowT = fps < 38 ? slowT + 1 : 0;
      if (slowT >= 2 && qName !== 'low') { applyQuality(qName === 'high' ? 'mid' : 'low'); slowT = 0; }
      frames = 0; spent = 0;
    }
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); suspendAudio(true); input.act = false; } else suspendAudio(false); });
window.addEventListener('pagehide', save);
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); save(); });
canvas.addEventListener('webglcontextrestored', () => location.reload());

async function boot() {
  ui.loading('倉庫を準備しています…');
  await Promise.race([Promise.all(pending), new Promise(r => setTimeout(r, 2500))]);
  if (!STAGES[S.stage] || !S.unlocked[S.stage]) S.stage = 0;
  applyQuality(chooseQuality());
  loadStage(S.stage);
  try { ui.setIcons(makeIcons(renderer, tools, envRT.texture)); } catch (e) { console.warn('icons', e); }
  equip(S.owned.includes(S.tool) ? S.tool : 0, true);
  rebuildCart();
  resize();
  ui.start(hasSave);
  requestAnimationFrame(loop);
  if (dev) window.__bb = {
    get S() { return S; }, P, keys, input, get field() { return field; }, get stage() { return stage; }, renderer, camera,
    pause(v = true) { paused = v; }, play, render, equip, use, save, goStage, loadStage, ui, tools, capOf,
    step(dt = 1 / 30, n = 1) { for (let i = 0; i < n; i++) update(dt); },
    give(m) { S.money += m; dirty = true; }, own(i) { if (!S.owned.includes(i)) S.owned.push(i); equip(i, true); },
    quality(q) { applyQuality(q); }, act(v) { input.act = v; input.actPressed = v; }, pose(x, z, yaw, pitch) { Object.assign(P, { x, z, yaw, pitch, vx: 0, vz: 0 }); },
    info() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, remaining: field.remaining, count: field.count, held: S.held, money: S.money }; }
  };
}
boot().catch(e => { console.error(e); document.getElementById('ui').innerHTML = '<p style="padding:24px">このブラウザでは3D表示を開始できませんでした。</p>'; });
