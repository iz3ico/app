/* 起動・描画・操作 */
import { THREE, V, TAU, Bank, clamp, lerp, colorGeo } from './core.js';
import { installFog, makeSky, makeMoon, FloorReflection, Post, Glows, makePetals, uTime, MOON_DIR } from './gfx.js';
import { makeMats } from './mats.js';
import { loadPhotos } from './tex.js';
import { Flora } from './flora.js';
import { Props } from './props.js';
import { Arch } from './arch.js';
import { Chars } from './chars.js';
import { buildWorld } from './world.js';
import * as W from './walk.js';
import { ITEMS, makeItem } from './items.js';
import { makeUI } from './ui.js';
import { makeAudio } from './audio.js';
import { makeGame, loadSave, writeSave } from './game.js';

const $ = id => document.getElementById(id);
const DEV = location.hash.includes('dev');
const touch = matchMedia('(pointer:coarse)').matches || location.hash.includes('touch');
if (touch) document.body.classList.add('touch');

async function boot() {
  await new Promise(r => setTimeout(r, 60));
  try { await Promise.race([document.fonts.load('600 40px "Cormorant Garamond"').then(() => document.fonts.load('400 30px "Shippori Mincho"', 'あ時こっち')), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* 代わりの書体で続ける */ }
  await Promise.race([loadPhotos(), new Promise(r => setTimeout(r, 4000))]);
  const save = loadSave();
  const opt = Object.assign({ sens: 1, vol: .8, sound: true, bright: 1, qual: touch ? 'mid' : 'high' }, save.opt);
  save.opt = opt;
  const canvas = $('view');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
  catch (e) { $('loading').innerHTML = '<div style="font-family:serif;letter-spacing:.1em;text-align:center;line-height:2">この端末では 3D 表示（WebGL2）を始められませんでした。<br>別のブラウザか端末でお試しください。</div>'; return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;

  installFog();
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x2d2a52, .0095);
  const camera = new THREE.PerspectiveCamera(62, 1, .1, 900);
  camera.layers.enable(1); camera.rotation.order = 'YXZ';

  const sky = makeSky(), moon = makeMoon(); scene.add(sky.sky, moon);

  /* 環境の映り込み：紫の空と、ろうそく色の小窓 */
  {
    const env = new THREE.Scene(), g = new THREE.SphereGeometry(20, 32, 16);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(0x140a18), b = new THREE.Color(0x9a7a9c), c = new THREE.Color(0x35214a);
    const t = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20; y < 0 ? t.copy(b).lerp(a, Math.min(1, -y * 3)) : t.copy(b).lerp(c, Math.min(1, y * 1.8)); col.set([t.r, t.g, t.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    env.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
    const panel = (x, y, z, w, h, color, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    panel(0, 8, -16, 9, 9, 0xffc8e0, 2.2); panel(-13, 3, 9, 2, 5, 0xffb870, 4); panel(14, 2, 4, 1.4, 4, 0xffb870, 4); panel(8, 5, 13, 5, 3, 0xff98b0, 1.6); panel(-6, 14, 4, 6, 2, 0xc0a0ff, 1.4);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, .02).texture; pm.dispose();
    scene.environmentIntensity = .55;
  }

  /* 世界を組む */
  const M = makeMats();
  const B = new Bank(scene, 24), G = new Glows(), F = new Flora(B, M), A = new Arch(B, M, G), P = new Props(B, M, G, F), C = new Chars(M, scene);
  A.waterfall = new THREE.ShaderMaterial({
    uniforms: { uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vU;
      float h(float n){ return fract(sin(n*127.1)*43758.5); }
      void main(){ float c = floor(vU.x*150.0); float s = h(c);
        float f = pow(0.5+0.5*sin(vU.y*(7.0+s*9.0) + uTime*(7.0+s*4.0) + s*30.0), 5.0);
        float line = smoothstep(0.5,0.1,abs(fract(vU.x*150.0)-0.5));
        float a = (0.05 + f*0.38*line) * (0.45+0.55*s);
        gl_FragColor = vec4(vec3(1.0,0.86,0.98)*(0.7+f), a); }`,
  });
  const refl = new FloorReflection(renderer, .006);
  const world = buildWorld({ scene, B, M, F, A, P, G, C, refl });
  B.build();
  const petals = makePetals(touch ? 450 : 900); scene.add(petals.mesh);
  scene.add(G.build());

  /* 光 */
  const hemi = new THREE.HemisphereLight(0x93a4e4, 0x44222c, 1.15); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xc6d6ff, 1.9);
  key.castShadow = true; key.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 });
  key.shadow.bias = -.0004; key.shadow.normalBias = .04;
  scene.add(key, key.target);
  const back = new THREE.DirectionalLight(0x9aaeff, 1.5); back.position.copy(MOON_DIR).multiplyScalar(50); scene.add(back);
  const KEY_DIR = V(-.48, .62, .62).normalize();
  const pool = [];
  for (let i = 0; i < (touch ? 4 : 7); i++) { const l = new THREE.PointLight(0xff9c4c, 0, 13, 1.7); scene.add(l); pool.push({ l, src: null, k: 0 }); }

  const post = new Post(renderer, touch ? 2 : 4);

  const ZONE = {
    out: { fog: [0x2d2a52, .0095], zen: 0x0a0a24, hor: 0x4a4478, cloud: 0x8084b4, hemi: .62, key: 2.0, back: 2.1, exp: 1 },
    approach: { fog: [0x34264c, .0105], zen: 0x0c0a22, hor: 0x5c3c6c, cloud: 0x8c74a0, hemi: .66, key: 1.8, back: 1.5, exp: 1 },
    hall: { fog: [0x35203a, .0105], zen: 0x1a0c22, hor: 0x5a3458, cloud: 0x8a5a80, hemi: .95, key: 1.0, back: .9, exp: 1.08 },
    throne: { fog: [0x3c1428, .014], zen: 0x1a0818, hor: 0x5a2040, cloud: 0x8a4060, hemi: .85, key: .9, back: .7, exp: 1.08 },
    nursery: { fog: [0x3a2830, .012], zen: 0x1a1018, hor: 0x503040, cloud: 0x806070, hemi: .9, key: .9, back: .3, exp: 1.1 },
    tea: { fog: [0x5c3c52, .012], zen: 0x1c0c28, hor: 0x8c5872, cloud: 0xc08890, hemi: .75, key: 1.9, back: 1.3, exp: 1 },
    mirror: { fog: [0x4c4878, .013], zen: 0x161440, hor: 0x6a68a8, cloud: 0x9c9cd8, hemi: 1.15, key: 1.1, back: 1.1, exp: 1.08 },
    mush: { fog: [0x38385e, .018], zen: 0x0c0c28, hor: 0x4a4a80, cloud: 0x6a68a0, hemi: 1.05, key: 1.3, back: 1.8, exp: 1.05 },
    cat: { fog: [0x6a3880, .019], zen: 0x200c3c, hor: 0x8a48a0, cloud: 0xc070c0, hemi: 1.15, key: 1.4, back: 1.7, exp: 1.05 },
    woods: { fog: [0x453058, .019], zen: 0x140a26, hor: 0x604070, cloud: 0x886098, hemi: 1, key: 1.3, back: 1.5, exp: 1.08 },
  };
  const zoneOf = id => ZONE[id] || (id === 'hidden' ? ZONE.mirror : ZONE.out);
  const cur = { fog: new THREE.Color(0x2d2a52), d: .0095, hemi: .62, key: 2.0, back: 2.1, exp: 1 };
  const tc = new THREE.Color();

  /* ── プレイヤー ── */
  const player = { x: 0, z: 40, yaw: 0, pitch: .07, bob: 0, eye: 1.62, y: 0 };
  const audio = makeAudio(); audio.setVol(opt.vol); if (!opt.sound) audio.setOn(false);
  const ui = makeUI(audio);
  let fadeAnim = null;
  const fx = {
    fade(to, sec = 1, color = 0x000000) {
      post.final.uniforms.uFadeCol.value.set(color); post.final.uniforms.uFadeCol.value.convertLinearToSRGB();
      if (fadeAnim) fadeAnim.res();
      return new Promise(res => { fadeAnim = { from: post.final.uniforms.uFade.value, to, t: 0, sec, res }; });
    },
  };
  const game = makeGame({ scene, camera, ui, audio, world, C, M, P, player, fx, save });

  /* ── 画面の大きさ ── */
  let W_ = 1, H_ = 1;
  const Q = { low: { mp: .8, refl: false, shadow: 4, view: 60, lod: 4 }, mid: { mp: 1.3, refl: true, shadow: 2, view: 80, lod: 11 }, high: { mp: 2.2, refl: true, shadow: 1, view: 100, lod: 19 } };
  let q = Q[opt.qual] || Q.mid;
  function resize() {
    const cw = innerWidth, chh = innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(q.mp * 1e6 / (cw * chh)));
    renderer.setPixelRatio(1); renderer.setSize(Math.round(cw * pr), Math.round(chh * pr), false);
    W_ = Math.round(cw * pr); H_ = Math.round(chh * pr);
    camera.aspect = cw / chh; camera.fov = cw < chh ? 76 : 62; camera.updateProjectionMatrix();
    post.setSize(W_, H_); refl.setSize(W_, H_);
    if (G.u) G.u.uScale.value = H_ * .55 / Math.tan(camera.fov * Math.PI / 360) * .6;
  }
  addEventListener('resize', resize); resize();

  /* ── 灯りの割り当て ── */
  let poolT = 0;
  function lights(dt) {
    if ((poolT -= dt) <= 0) {
      poolT = .3;
      const fx_ = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
      const cand = G.sources.map(s => { const dx = s.x - player.x, dz = s.z - player.z, d = Math.hypot(dx, dz); return { s, score: d - (dx * fx_ + dz * fz) * .35 + Math.abs(s.y - player.y - 2) * .5 }; }).filter(o => o.score < 34).sort((a, b) => a.score - b.score);
      const chosen = [];
      for (const o of cand) { if (chosen.length >= pool.length) break; if (chosen.some(c => Math.hypot(c.x - o.s.x, c.y - o.s.y, c.z - o.s.z) < 1.8)) continue; chosen.push(o.s); }
      const keep = new Set(chosen);
      for (const p of pool) if (p.src && keep.has(p.src)) keep.delete(p.src); else p.want = null;
      for (const p of pool) if (p.src && chosen.includes(p.src)) p.want = p.src;
      const rest = [...keep];
      for (const p of pool) if (!p.want) p.want = rest.shift() || null;
    }
    for (const p of pool) {
      if (p.src !== p.want) { p.k = Math.max(0, p.k - dt * 4); if (p.k === 0) { p.src = p.want; if (p.src) { p.l.position.set(p.src.x, p.src.y + .1, p.src.z); p.l.color.copy(p.src.color); } } }
      else p.k = Math.min(1, p.k + dt * 2);
      p.l.intensity = p.src ? p.k * Math.min(12, 3 + p.src.size * 4) * (1 + Math.sin(uTime.value * 8 + p.l.position.x) * .04) : 0;
    }
  }

  /* ── 毎フレーム ── */
  const keys = {};
  const move = { x: 0, y: 0, run: false };
  let paused = true, frame = 0, stepAcc = 0, shadowAt = V(1e9, 0, 0), mapT = 0;
  function overlayOpen() { return !$('menu').classList.contains('hide') || !$('inv').classList.contains('hide') || !$('title').classList.contains('hide') || !$('ending').classList.contains('hide'); }

  function update(dt) {
    uTime.value += dt;
    const free = !paused && !game.busy && !ui.dialogOpen && !overlayOpen();
    let mx = 0, mz = 0;
    if (free) {
      mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - move.y;
      mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + move.x;
      if (keys.ArrowLeft) player.yaw += dt * 1.9; if (keys.ArrowRight) player.yaw -= dt * 1.9;
    }
    const len = Math.hypot(mx, mz), run = keys.ShiftLeft || keys.ShiftRight || move.run;
    if (len > .05) {
      const sp = (run ? 7 : 3.6) * Math.min(1, len) * dt / len, s = Math.sin(player.yaw), c = Math.cos(player.yaw);
      const ox = player.x, oz = player.z;
      W.move(player, (-s * mz + c * mx) * sp, (-c * mz - s * mx) * sp);
      const moved = Math.hypot(player.x - ox, player.z - oz);
      player.bob += moved * 2.1; stepAcc += moved;
      if (stepAcc > (run ? 1.9 : 1.45)) { stepAcc = 0; const id = W.areaAt(player.x, player.z).id; audio.step(['garden', 'approach', 'hall', 'throne', 'mirror', 'hidden'].includes(id) && (Math.abs(player.x) < 13 || id !== 'garden') ? 'stone' : 'soil'); }
    }
    player.y += (W.groundY(player.x, player.z) - player.y) * Math.min(1, dt * 12);
    camera.position.set(player.x, player.y + player.eye + Math.sin(player.bob * 2) * .028, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);

    game.update(dt);
    C.update(dt, player, uTime.value);
    for (const c of world.clocks) c.update(dt);
    for (const f of world.floatCards) { f.m.position.y = f.y + Math.sin(uTime.value * f.sp + f.ph) * .3; f.m.rotation.y += dt * .25 * f.sp; f.m.rotation.z += dt * .08; f.m.visible = Math.hypot(f.m.position.x - player.x, f.m.position.z - player.z) < 60; }
    world.rings.forEach((r, i) => { const k = (uTime.value * .12 + i / world.rings.length) % 1; r.position.set(-65.4 + Math.sin(k * 7 + i) * .5 + k * 1.4, 2.6 + k * 3.4, 76.9 + k * .6); r.scale.setScalar(.5 + k * 2.2); r.material.opacity = .34 * Math.sin(k * Math.PI); r.lookAt(camera.position); });

    // 区画の雰囲気
    const id = W.areaAt(player.x, player.z).id, z = zoneOf(id), k = Math.min(1, dt * 1.6);
    cur.fog.lerp(tc.set(z.fog[0]), k); cur.d = lerp(cur.d, z.fog[1], k);
    for (const n of ['hemi', 'key', 'back', 'exp']) cur[n] = lerp(cur[n], z[n], k);
    sky.u.uZen.value.lerp(tc.set(z.zen), k); sky.u.uHor.value.lerp(tc.set(z.hor), k); sky.u.uCloud.value.lerp(tc.set(z.cloud), k);
    scene.fog.color.copy(cur.fog); scene.fog.density = cur.d;
    hemi.intensity = cur.hemi; key.intensity = cur.key; back.intensity = cur.back;
    post.final.uniforms.uBright.value = cur.exp * opt.bright;
    const nearMirror = id === 'mirror' && player.x > 84 ? (player.x - 84) / 5 : 0;
    post.final.uniforms.uWarp.value = lerp(post.final.uniforms.uWarp.value, nearMirror, k);

    lights(dt); audio.update(); ui.tick(dt);
    B.update(player.x, player.z, q.view, q.lod);
    petals.u.uCenter.value.set(player.x, 5, player.z);
    moon.position.copy(camera.position).addScaledVector(MOON_DIR, 420); moon.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(camera.position, moon.position, V(0, 1, 0)));
    if (fadeAnim) { fadeAnim.t += dt; const t = Math.min(1, fadeAnim.t / fadeAnim.sec); post.final.uniforms.uFade.value = lerp(fadeAnim.from, fadeAnim.to, t); if (t >= 1) { const r = fadeAnim.res; fadeAnim = null; r(); } }
    if ((mapT -= dt) <= 0) { mapT = .1; ui.map(player, player.yaw, game.marks()); }
  }

  function render() {
    frame++;
    const sx = Math.round(player.x / 2) * 2, sz = Math.round(player.z / 2) * 2;
    if (shadowAt.x !== sx || shadowAt.z !== sz || frame % (q.shadow * 6) === 0) {
      shadowAt.set(sx, 0, sz); key.target.position.set(sx, 0, sz); key.position.set(sx, 0, sz).addScaledVector(KEY_DIR, 60); key.target.updateMatrixWorld();
      renderer.shadowMap.needsUpdate = true;
    }
    camera.updateMatrixWorld();
    const indoorHidden = W.areaAt(player.x, player.z).id;
    refl.u.uRefl.value = q.refl ? 1 : 0;
    if (q.refl && indoorHidden !== 'tea' && indoorHidden !== 'mush' && indoorHidden !== 'cat' && indoorHidden !== 'woods') { B.update(player.x, player.z, q.view, -1e4); refl.render(scene, camera, world.floors); B.update(player.x, player.z, q.view, q.lod); }
    post.render(scene, camera);
  }

  /* ── 図鑑の小さな絵 ── */
  const thumbs = {};
  function thumb(id) {
    if (thumbs[id]) return thumbs[id];
    const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .05, 10);
    const obj = makeItem(id, { M, P, C });
    const bb = new THREE.Box3().setFromObject(obj), c = bb.getCenter(V()), r = bb.getSize(V()).length() / 2;
    obj.position.sub(c); const g = new THREE.Group(); g.add(obj); g.rotation.set(.18, -.45, 0); s.add(g);
    cam.position.set(0, 0, r / Math.sin(15 * Math.PI / 180) * 1.02);
    s.environment = scene.environment; s.add(new THREE.HemisphereLight(0xfff0e8, 0x4a3050, 1.6));
    const d = new THREE.DirectionalLight(0xffe0d0, 2.2); d.position.set(-2, 3, 3); s.add(d);
    const old = new THREE.Color(); renderer.getClearColor(old); const oa = renderer.getClearAlpha();
    const rt = new THREE.WebGLRenderTarget(160, 160, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x2a1430, 1); renderer.clear(); renderer.render(s, cam);
    const px = new Uint8Array(160 * 160 * 4); renderer.readRenderTargetPixels(rt, 0, 0, 160, 160, px);
    renderer.setRenderTarget(null); renderer.setClearColor(old, oa); rt.dispose();
    const cv = document.createElement('canvas'); cv.width = cv.height = 160; const cx = cv.getContext('2d'), im = cx.createImageData(160, 160);
    for (let y = 0; y < 160; y++) im.data.set(px.subarray((159 - y) * 640, (160 - y) * 640), y * 640);
    cx.putImageData(im, 0, 0);
    return thumbs[id] = cv.toDataURL();
  }

  /* ── 図鑑・メニュー ── */
  function openInv() {
    if (game.busy || ui.dialogOpen) return;
    $('menu').classList.add('hide'); const grid = $('grid'), det = $('detail'); grid.innerHTML = '';
    const have = save.game.items;
    det.innerHTML = have.length ? '品を選ぶと、説明が読めます。' : 'まだ何も拾っていません。光っている場所を探してみてください。';
    ITEMS.forEach(it => {
      const b = document.createElement('button'); b.className = 'cell'; const got = have.includes(it.id);
      if (got) { const im = document.createElement('img'); im.src = thumb(it.id); im.alt = it.name; b.appendChild(im); } else b.textContent = '?';
      b.onclick = () => { grid.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); det.innerHTML = got ? `<b>${it.name}</b>${it.desc}` : '<b>？？？</b>まだ見つけていない。'; };
      grid.appendChild(b);
    });
    $('inv').classList.remove('hide'); if (document.pointerLockElement) document.exitPointerLock();
  }
  const closeAll = () => { $('inv').classList.add('hide'); $('menu').classList.add('hide'); };
  const openMenu = () => { if (overlayOpen() && $('menu').classList.contains('hide')) return; $('inv').classList.add('hide'); $('menu').classList.remove('hide'); if (document.pointerLockElement) document.exitPointerLock(); };
  const lock = () => { if (!touch && !DEV && canvas.requestPointerLock) { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } };
  const saveOpt = () => writeSave(save);
  $('sens').value = opt.sens; $('vol').value = opt.vol; $('bright').value = opt.bright;
  $('sens').oninput = e => { opt.sens = +e.target.value; saveOpt(); };
  $('vol').oninput = e => { opt.vol = +e.target.value; audio.setVol(opt.vol); saveOpt(); };
  $('bright').oninput = e => { opt.bright = +e.target.value; saveOpt(); };
  const seg = (id, val, fn) => { const el = $(id); const upd = v => el.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); upd(val); el.onclick = e => { const v = e.target.dataset.v; if (v === undefined) return; upd(v); fn(v); saveOpt(); }; };
  seg('snd', opt.sound ? '1' : '0', v => { opt.sound = v === '1'; audio.init(); audio.setOn(opt.sound); });
  seg('qual', opt.qual, v => { opt.qual = v; opt.picked = true; q = Q[v]; resize(); });
  $('resume').onclick = () => { closeAll(); audio.init(); lock(); };
  $('openInv').onclick = openInv;
  $('invClose').onclick = () => { closeAll(); lock(); };
  $('toStart').onclick = () => { player.x = 0; player.z = 40; player.yaw = 0; player.pitch = .07; player.y = 0; closeAll(); lock(); };
  let resetArm = 0;
  $('reset').onclick = e => { if (performance.now() - resetArm < 3000) { game.reset(); location.reload(); } else { resetArm = performance.now(); e.target.textContent = 'もう一度押すと消します'; setTimeout(() => e.target.textContent = '最初からやり直す', 3000); } };
  $('bag').onclick = e => { e.stopPropagation(); openInv(); };

  /* ── 入力 ── */
  addEventListener('keydown', e => {
    if (e.code === 'Tab') { e.preventDefault(); if (!$('inv').classList.contains('hide')) { closeAll(); lock(); } else openInv(); return; }
    if (e.code === 'Escape') { if (!$('title').classList.contains('hide')) return; if (!$('inv').classList.contains('hide') || !$('menu').classList.contains('hide')) closeAll(); else openMenu(); return; }
    if (ui.dialogOpen) {
      e.preventDefault(); if (e.repeat) return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') ui.moveSel(-1); else if (e.code === 'ArrowDown' || e.code === 'KeyS') ui.moveSel(1);
      else if (/^Digit[1-4]$/.test(e.code)) ui.pickNum(+e.code.slice(5) - 1);
      else if (['KeyE', 'Enter', 'Space'].includes(e.code)) ui.advance();
      return;
    }
    keys[e.code] = true;
    if (e.code === 'KeyE' && !e.repeat && !overlayOpen()) game.interact();
  });
  addEventListener('keyup', e => keys[e.code] = false);
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  const look = (dx, dy, k) => { player.yaw -= dx * k * opt.sens; player.pitch = clamp(player.pitch - dy * k * opt.sens, -1.2, 1.25); };
  let drag = null;
  canvas.addEventListener('mousedown', e => { if (touch || overlayOpen()) return; audio.init(); if (!document.pointerLockElement) { drag = [e.clientX, e.clientY, 0]; } else if (e.button === 0 && !ui.dialogOpen) game.interact(); else ui.advance(); });
  addEventListener('mousemove', e => {
    if (document.pointerLockElement === canvas) look(e.movementX, e.movementY, .0022);
    else if (drag && e.buttons) { const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag[2] += Math.abs(dx) + Math.abs(dy); drag[0] = e.clientX; drag[1] = e.clientY; look(dx, dy, .004); }
  });
  addEventListener('mouseup', () => { if (drag && drag[2] < 6 && !overlayOpen()) { if (ui.dialogOpen) ui.advance(); else lock(); } drag = null; });
  let wasLocked = false;
  document.addEventListener('pointerlockchange', () => {
    const l = document.pointerLockElement === canvas;
    if (!l && wasLocked && !ui.dialogOpen && !overlayOpen() && !game.busy) openMenu();
    wasLocked = l;
  });
  /* タッチ */
  if (touch) {
    let stickId = null, lookId = null, sx = 0, sy = 0, lx = 0, ly = 0;
    const knob = $('knob'), stick = $('stick');
    canvas.addEventListener('touchstart', e => {
      e.preventDefault(); audio.init();
      for (const t of e.changedTouches) {
        if (ui.dialogOpen) { ui.advance(); continue; }
        if (t.clientX < innerWidth * .45 && stickId === null) { stickId = t.identifier; const r = stick.getBoundingClientRect(); sx = r.left + r.width / 2; sy = r.top + r.height / 2; if (Math.hypot(t.clientX - sx, t.clientY - sy) > 80) { sx = t.clientX; sy = t.clientY; } }
        else if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; }
      }
    }, { passive: false });
    canvas.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === stickId) { let dx = t.clientX - sx, dy = t.clientY - sy; const d = Math.hypot(dx, dy), m = 48; if (d > m) { dx *= m / d; dy *= m / d; } move.x = dx / m; move.y = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`; }
        else if (t.identifier === lookId) { look(t.clientX - lx, t.clientY - ly, .0062); lx = t.clientX; ly = t.clientY; }
      }
    }, { passive: false });
    const end = e => { for (const t of e.changedTouches) { if (t.identifier === stickId) { stickId = null; move.x = move.y = 0; knob.style.transform = ''; } if (t.identifier === lookId) lookId = null; } };
    canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
    const tap = (id, fn) => $(id).addEventListener('touchstart', e => { e.preventDefault(); audio.init(); fn(e); }, { passive: false });
    tap('tE', () => ui.dialogOpen ? ui.advance() : (!overlayOpen() && game.interact()));
    tap('tM', () => openMenu());
    tap('tR', () => { move.run = !move.run; $('tR').style.background = move.run ? '#5c0f28' : ''; });
    document.addEventListener('dblclick', e => e.preventDefault());
    document.addEventListener('gesturestart', e => e.preventDefault());
  }

  /* ── はじまり ── */
  async function play(isNew) {
    $('title').style.opacity = 0; setTimeout(() => $('title').classList.add('hide'), 900);
    audio.init();
    $('hud').classList.remove('hide'); if (touch) $('touch').classList.remove('hide');
    player.y = 0; lock();
    await game.start(isNew);
  }
  if (save.game.started) $('start').textContent = 'はじめから'; else { $('cont').classList.add('hide'); $('start').textContent = 'はじめる'; }
  let startArm = 0;
  $('start').onclick = e => { if (save.game.started && performance.now() - startArm > 4000) { startArm = performance.now(); e.target.textContent = 'もう一度で最初から'; return; } play(true); };
  $('cont').onclick = () => play(false);
  $('marks').textContent = save.ends.length ? 'ENDINGS　' + ['return', 'queen', 'reflection', 'forgotten'].map(k => save.ends.includes(k) ? '♥' : '♡').join(' ') : '';
  $('title').classList.remove('hide');
  // タイトルの背景は庭の入口
  player.x = 0; player.z = 41; player.pitch = .1;
  paused = false;

  let last = performance.now(), stopped = false, slowT = 0, slowN = 0, autoAt = performance.now() + 6000;
  function autoQuality(now, raw) {
    if (save.opt.picked || q === Q.low || now < autoAt || raw > .5) return;
    slowT += raw; slowN++;
    if (slowT < 4) return;
    if (slowT / slowN > 1 / 34) { q = q === Q.high ? Q.mid : Q.low; const v = q === Q.mid ? 'mid' : 'low'; $('qual').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); resize(); autoAt = now + 3000; }
    slowT = slowN = 0;
  }
  const loop = now => { if (stopped) return; autoQuality(now, (now - last) / 1000); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; update(dt); render(); requestAnimationFrame(loop); };
  update(.016); render();
  $('loading').style.opacity = 0; setTimeout(() => $('loading').classList.add('hide'), 800);
  if (DEV) {
    stopped = true;
    window.__dev = {
      player, game, ui, save, world, C, renderer, scene, camera, post, W, thumb, openInv, openMenu, closeAll, play, keys,
      tp(x, z, yaw = player.yaw, pitch = player.pitch) { player.x = x; player.z = z; player.yaw = yaw; player.pitch = pitch; player.y = W.groundY(x, z); },
      step(n = 1, dt = 1 / 30) { for (let i = 0; i < n; i++) update(dt); },
      render,
      shot(steps = 30) { this.step(steps); render(); render(); return canvas.toDataURL('image/jpeg', .9); },
      info() { return { ...renderer.info.render, mem: { ...renderer.info.memory } }; },
    };
  } else requestAnimationFrame(loop);
}
boot().catch(e => { console.error(e); const l = $('loading'); if (l) { l.classList.remove('hide'); l.style.opacity = 1; l.innerHTML = '<div style="font-family:serif;text-align:center;line-height:2;padding:20px">読み込み中に問題が起きました。<br>ページを再読み込みしてください。<br><small></small></div>'; l.querySelector('small').textContent = String(e && e.message || e); } });
