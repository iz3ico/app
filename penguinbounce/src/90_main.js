/* ================= メインループ ================= */
let time = 0;
function step(dt) {
  time += dt; timeU.value = time; skyUniforms.uTime.value = time;
  if (state === 'pause') return;
  if (state === 'play') {
    P.time += dt; readInput(dt);
    //DEV if (window.__dev.input) Object.assign(input, window.__dev.input);
  } else { input.mx = input.mz = 0; input.jump = input.run = false; }
  updateMovers(time);
  updateRollers(dt);
  for (const b of world.bars) { b.a += b.speed * dt; b.g.rotation.y = b.a; }
  for (const f of world.animate) f(dt, time);
  updatePlayer(dt);
  updateClear(dt);
  penguin.update(dt, {
    vel: P.vel, yaw: P.yaw, grounded: P.grounded, run: P.run, slide: P.slide, steer: P.steer, moving: P.moving, spinRate: P.spinRate,
    mode: P.mode === 'tumble' ? 'tumble' : P.mode === 'getup' ? 'getup' : P.mode === 'clear' ? 'clear' : 'normal'
  });
  penguin.root.position.copy(P.pos);
  if (P.mode === 'play' && !P.grounded && P.vel.y < -13) penguin.setFace('surprise'); else if (P.mode === 'play' && penguin.face === 'surprise') penguin.setFace('normal');
  /* 足もとの影（着地点の目印） */
  const g = groundAt(P.pos.x, P.pos.z, P.pos.y + .2);
  blob.visible = !!g.c && P.mode !== 'buried';
  if (blob.visible) { const h = Math.max(0, P.pos.y - g.h); blob.position.set(P.pos.x, g.h + .025, P.pos.z); blob.scale.setScalar(clamp(1.05 - h * .07, .55, 1.05)); blob.material.opacity = clamp(.16 + h * .12, .16, .42); }

  if (state === 'title') {
    const a = Math.sin(time * .16) * .5;
    const portrait = camera.aspect < .8, d = portrait ? 8.2 : 6.4;
    camera.position.set(P.pos.x + Math.sin(a) * d, P.pos.y + 2.4, P.pos.z + Math.cos(a) * d);
    camera.lookAt(P.pos.x, P.pos.y + (portrait ? 1.0 : .95), P.pos.z);
    if (Math.floor(time / 2.6) !== Math.floor((time - dt) / 2.6) && P.grounded) { P.vel.y = 6.2; P.grounded = false; P.gc = null; penguin.stretch(7); }
  } else updateCamera(dt);

  FX.update(dt, P.pos);
  updateSun(P.pos);
  sky.position.copy(camera.position);
  Sound.slide(state === 'play' && P.slide && P.grounded ? Math.hypot(P.vel.x, P.vel.z) : 0);
  Sound.tick(dt);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('#toast').classList.remove('show'); }
  if (state === 'play') {
    const hint = $('#hint'); let msg = '';
    for (const s of world.signs) if (Math.abs(P.pos.x - s.x) < 4 && Math.abs(P.pos.z - s.z) < 3.2 && Math.abs(P.pos.y - s.y) < 3) msg = s.msg;
    if (msg) { hint.textContent = msg; hint.style.opacity = 1; hint.style.bottom = isTouch ? '190px' : ''; } else hint.style.opacity = 0;
  }
}
const render = () => renderer.render(scene, camera);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, .05); last = now;
  //DEV if (window.__dev.pause) return;
  if (dt > 0) step(dt);
  render();
}
async function boot() {
  try { await Promise.race([document.fonts.load('700 40px Fredoka').then(() => document.fonts.load('800 40px "M PLUS Rounded 1c"', '➜あ')), new Promise(r => setTimeout(r, 1800))]); } catch (e) { /* 代わりの書体で描く */ }
  showTitle();
  step(1 / 60); render();
  $('#loading').classList.add('hidden');
  //DEV window.__dev = { step, render, P, cam, penguin, groundAt, STAGES, placePlayer, snapCamera, startStage, showTitle, respawn, pause: false, input: null, renderer, scene, camera, get world() { return world; }, get state() { return state; } };
  requestAnimationFrame(t => { last = t; frame(t); });
}
boot();
