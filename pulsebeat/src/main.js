// PULSE BEAT — 起動と毎フレームの更新
import * as THREE from 'three';
import { SaveManager } from './save.js';
import { AudioManager } from './audio.js';
import { SceneManager } from './scene.js';
import { Player, Arms } from './player.js';
import { RhythmManager } from './rhythm.js';
import { DialogueManager } from './dialogue.js';
import { InteractionManager } from './interact.js';
import { UIManager, el, logo } from './ui.js';
import { Game } from './game.js';
import { loadPlaster, setAniso } from './materials.js';
import { loadPeople } from './people.js';
import { Post } from './post.js';
import { getBuffer, isTouch, sleep, damp, clamp } from './util.js';

const root = document.getElementById('ui'), canvas = document.getElementById('view');
const loadEl = el(`<div id="load">${logo()}<div class="bar"><i></i></div><p class="small" data-msg>準備しています…</p></div>`); document.body.appendChild(loadEl);
const failed = (title, e) => { loadEl.innerHTML = `${logo()}<p><b></b></p><p class="small" data-msg></p><div class="row"><button class="btn" style="justify-content:center">もう一度読み込む</button></div>`; loadEl.querySelector('b').textContent = title; loadEl.querySelector('[data-msg]').textContent = String(e && e.message || e || ''); loadEl.querySelector('button').onclick = () => location.reload(); if (!loadEl.isConnected) document.body.appendChild(loadEl); };

async function boot() {
  const save = new SaveManager(), audio = new AudioManager(save), touch = isTouch();
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 が使えません'); }
  catch (e) { return failed('この端末では3D表示（WebGL2）が使えません', 'ブラウザを最新にするか、別の端末でお試しください。'); }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); failed('描画が中断されました', '端末のメモリが足りなかった可能性があります。画質を下げてお試しください。'); });
  const bar = loadEl.querySelector('.bar i'), msg = loadEl.querySelector('[data-msg]'); let n = 0;
  const step = async (label, fn) => { msg.textContent = label; bar.style.width = Math.min(98, ++n / 17 * 100) + '%'; await sleep(16); await fn(); };

  const world = new SceneManager(renderer), camera = new THREE.PerspectiveCamera(68, 1, .05, 600); world.scene.add(camera);
  let songs;
  await step('素材を読み込んでいます', async () => { await Promise.all([loadPlaster(), loadPeople(), getBuffer('a/songs.json').then(b => songs = JSON.parse(new TextDecoder().decode(b)))]); });
  await world.build(step); await world.buildPeople(step);
  const ui = new UIManager(root), dialog = new DialogueManager(root, save, audio), inter = new InteractionManager(world.scene, ui, audio), rhythm = new RhythmManager(audio, save, root), player = new Player(camera, canvas, root, save, audio), arms = new Arms(camera);
  player.colliders = world.colliders; player.floorAt = world.floorAt; dialog.actorOf = k => world.actor(k);
  ui.onClick = a => audio.ui(a === 'back' ? 'back' : 'ok');

  // ---- 画質 ----
  const post = new Post(renderer); let level = 2, pr = 1, samples = 4;
  const LV = [{ pr: .7, s: 0, shadow: 0 }, { pr: 1, s: 0, shadow: 1024 }, { pr: 1.35, s: 4, shadow: 2048 }];
  const applyLevel = l => {
    level = l; const q = LV[l]; pr = Math.min(devicePixelRatio || 1, q.pr); samples = q.s;
    const w = innerWidth, h = innerHeight; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * pr), Math.round(h * pr), false); post.setSize(Math.round(w * pr), Math.round(h * pr), samples);
    camera.aspect = w / h; player.baseFov = w / h < .8 ? 82 : w / h < 1.4 ? 72 : 62; camera.fov = player.baseFov; camera.updateProjectionMatrix();
    const sun = world.env.sun; const size = q.shadow || 512; sun.castShadow = q.shadow > 0; if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  };
  const autoStart = () => { const q = save.s.quality; return q === 'high' ? 2 : q === 'mid' ? 1 : q === 'low' ? 0 : touch ? 1 : 2; };
  const game = new Game({ world, ui, dialog, inter, rhythm, player, arms, audio, save, songs, onQuality: () => applyLevel(autoStart()) });
  applyLevel(autoStart()); addEventListener('resize', () => applyLevel(level));

  ui.onMenu = () => game.pauseMenu(); rhythm.onPause = () => game.pauseMenu();
  addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); game.pauseMenu(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (game.state === 'rhythm') game.pauseMenu(); else if (audio.ctx) audio.ctx.suspend(); } else if (audio.ctx && !rhythm.paused) audio.ctx.resume(); });
  canvas.addEventListener('mousedown', () => { if (document.pointerLockElement === canvas) inter.use(); });

  // ---- 毎フレーム ----
  let last = performance.now(), t = 0, acc = 0, frames = 0, slow = 0, frameNo = 0, pyaw = 0, ppitch = 0;
  const vel = new THREE.Vector2(), eye = new THREE.Vector3();
  const render = () => {
    const P = world.preset; if (!P) return;
    const u = post.comp.u; u.sat.value = P.sat; u.time.value = t;
    let dyaw = Math.atan2(Math.sin(camera.rotation.y - pyaw), Math.cos(camera.rotation.y - pyaw)), dp = camera.rotation.x - ppitch; pyaw = camera.rotation.y; ppitch = camera.rotation.x;
    if (save.s.motionBlur && level > 0 && Math.abs(dyaw) < .3) vel.set(clamp(-dyaw * .28, -.02, .02), clamp(dp * .28, -.02, .02)); else vel.set(0, 0);
    u.vel.value.copy(vel);
    post.render(world.scene, camera, P.exposure * (world.inAmb ? .78 : 1), game.state === 'rhythm' ? 1 : .8);
  };
  const frame = (now) => {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .05);
    if (document.hidden) return;
    if (rhythm.active) rhythm.update();
    if (game.paused) return;
    t += dt; frameNo++;
    // リズム中は3Dを一つおきに描いて、入力の反応を優先する
    const skip = rhythm.active && level < 2 && frameNo % 2;
    player.update(dt, t);
    arms.update(dt, player.bob);
    world.beat = damp(world.beat || 0, 0, 6, dt);
    world.update(dt, t, camera, player.pos, audio, save.s.flashReduce);
    camera.getWorldPosition(eye);
    inter.enabled = !dialog.paused && (game.state === 'play') && player.active && !ui.current;
    inter.update(camera, t);
    ui.hud.querySelector('#dot').hidden = !player.active || game.state !== 'play';
    if (audio.ctx) {
      audio.setListener(camera);
      const a = game.amb || {}, inside = world.indoorNow, r = game.state === 'rhythm' ? .35 : 1;
      audio.level('rain', (a.rain || 0) * (inside ? .25 : 1) * r); audio.level('wind', (a.wind || 0) * (inside ? .15 : 1) * r); audio.level('city', (a.city || 0) * (inside ? .3 : 1) * r); audio.level('room', inside && !world.insideAmb ? .08 * r : 0);
      if (game.drivingNow) audio.level('engine', world.speed ? .09 : .04);
    }
    if (!skip && !window.__halt) render();
    // 重いときは画質を一段下げる
    if (save.s.quality === 'auto' && !rhythm.active) { acc += raw; frames++; if (acc > 3) { if (frames / acc < 27) slow++; else slow = 0; if (slow >= 2 && level > 0) { applyLevel(level - 1); slow = 0; } acc = 0; frames = 0; } }
  };

  // 最初の一枚を描いてから、音を使う許可をもらう
  game.backdrop('title'); world.update(.05, 0, camera, player.pos, null, false);
  camera.position.set(-56.5, 1.55, -5.4); camera.lookAt(-61, 1.35, -10.5);
  player.fixed(new THREE.Vector3(-56.6, 1.5, -4.6), new THREE.Vector3(-59.3, 1.35, -10));
  await step('画面を整えています', () => { player.update(.02, 0); render(); });
  bar.style.width = '100%'; msg.textContent = '準備ができました';
  const startBtn = el(`<button class="btn main" style="max-width:280px;margin-top:14px;justify-content:center">タップしてはじめる</button>`); loadEl.appendChild(startBtn);
  requestAnimationFrame(frame);
  const toTitleView = () => { player.fixed(new THREE.Vector3(-56.6, 1.5, -4.6), new THREE.Vector3(-59.3 - (innerWidth > innerHeight ? 1.6 : 0), 1.35, -10)); };
  const orig = game.backdrop.bind(game); game.backdrop = (k = 'title') => { orig(k); if (k === 'title') toTitleView(); else player.fixed(world.ambPoint(.2, 1.9, -5.6), world.ambPoint(0, 1.3, -1)); };
  startBtn.addEventListener('click', () => { audio.init(); if (audio.ctx) { audio.startAmbience(); audio.preload(); } loadEl.remove(); game.toTitle(); });
  startBtn.focus();
  if (location.hash === '#dev') { window.__dev = { game, world, player, camera, rhythm, inter, dialog, save, audio, render, ui, step(sec, n = 1) { for (let i = 0; i < n; i++) { t += sec; player.update(sec, t); arms.update(sec, player.bob); world.update(sec, t, camera, player.pos, null, false); inter.enabled = game.state === 'play' && player.active && !ui.current; inter.update(camera, t); } }, start() { startBtn.click(); }, setLevel: applyLevel }; document.body.dataset.ready = 1; }
}
boot().catch(e => { console.error(e); failed('読み込みに失敗しました', e); });
