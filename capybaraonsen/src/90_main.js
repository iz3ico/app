/* ---------- 描画の流れ：不透明 → 映り込み → 水・湯気 → にじみ・色調 ---------- */
let rtMain, rtFx, bloomRT = [];
const post = {};
function makeTargets() {
  const w = innerWidth, h = innerHeight;
  let pr = Math.min(Q.pr, Math.sqrt(Q.maxPx / (w * h))) * Q.scale;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  const W = Math.max(2, w * pr | 0), H = Math.max(2, h * pr | 0);
  rtMain?.dispose(); rtFx?.dispose(); MIRROR.rt?.dispose(); bloomRT.forEach(r => r.dispose());
  rtMain = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: Q.msaa });
  rtMain.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
  rtFx = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
  MIRROR.rt = new THREE.WebGLRenderTarget(W * Q.mirror | 0, H * Q.mirror | 0, { type: THREE.HalfFloatType });
  bloomRT = []; for (let i = 1; i <= 5; i++) bloomRT.push(new THREE.WebGLRenderTarget(Math.max(2, W >> i), Math.max(2, H >> i), { type: THREE.HalfFloatType, depthBuffer: false }));
  camera.aspect = w / h; camera.updateProjectionMatrix();
  waterMat.uniforms.res.value.set(W, H); steam.mat.uniforms.res.value.set(W, H);
  post.size = [W, H];
}
function initPost() {
  const sm = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...o });
  post.copy = sm('uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor=texture2D(t,vUv); }', { t: { value: null } });
  post.down = sm(`uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 vUv;
    void main(){ vec3 c=(texture2D(t,vUv+px*vec2(-1.,-1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px).rgb)*.25;
      if(th>0.){ float l=dot(c,vec3(.299,.587,.114)); c*=max(l-th,0.)/max(l,1e-4); c=min(c,vec3(6.)); } gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
  post.up = sm(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
    void main(){ vec3 c=texture2D(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?1.:-1., mod(float(i),2.)<1.?1.:-1.); c+=texture2D(t,vUv+px*o).rgb; } gl_FragColor=vec4(c/8.,.85); }`,
    { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.NormalBlending, transparent: true });
  post.final = sm(`uniform sampler2D t, tb; uniform float time, fade; varying vec2 vUv;
    vec3 neutral(vec3 c){ float x=min(c.r,min(c.g,c.b)); float off=x<.08?x-6.25*x*x:.04; c-=off; float peak=max(c.r,max(c.g,c.b)); if(peak<.76) return c;
      float d=.24; float np=1.-d*d/(peak+d-.76); c*=np/peak; float g=1.-1./(.15*(peak-np)+1.); return mix(c,vec3(np),g); }
    void main(){ vec3 c=texture2D(t,vUv).rgb; c+=texture2D(tb,vUv).rgb*.42;
      c*=1.06; c=neutral(c);
      float l=dot(c,vec3(.2126,.7152,.0722));
      c*=mix(vec3(.95,1.0,1.05),vec3(1.055,1.0,.93),smoothstep(.02,.55,l));
      c=mix(vec3(l),c,1.04);
      vec2 q=vUv-.5; c*=1.-dot(q,q)*.42;
      c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
      c=c*c*(3.-2.*c)*.16+c*.84;
      c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+time)*43758.5453)-.5)/255.;
      gl_FragColor=vec4(c*fade,1.); }`, { t: { value: null }, tb: { value: null }, time: U.time, fade: { value: 1 } });
}
function render() {
  updateCamera(0);
  renderer.shadowMap.autoUpdate = false;
  // 1. 映り込み（影もここで作る）
  render.n = (render.n || 0) + 1; renderer.shadowMap.needsUpdate = render.n % 3 === 1;   // 影は3コマに1回（動きがゆっくりなので見分けがつかない）
  camera.layers.set(0); MIRROR.cam.layers.set(0);
  camera.updateMatrixWorld(); updateMirror();
  // 2. 不透明
  renderer.setRenderTarget(rtMain); renderer.clear(); renderer.render(scene, camera);
  // 3. 水・光の筋・湯気を重ねる
  post.copy.uniforms.t.value = rtMain.texture; renderer.autoClear = false; quadPass(post.copy, rtFx);
  waterMat.uniforms.tScene.value = rtMain.texture; waterMat.uniforms.tDepth.value = rtMain.depthTexture; waterMat.uniforms.tRefl.value = MIRROR.rt.texture; waterMat.uniforms.tRip.value = WT.a.texture;
  steam.mat.uniforms.tDepth.value = rtMain.depthTexture;
  const bg = scene.background; camera.layers.set(LAYER_FX); renderer.setRenderTarget(rtFx); renderer.render(scene, camera); camera.layers.set(0);
  // 4. にじみと色調
  let src = rtFx;
  bloomRT.forEach((r, i) => { post.down.uniforms.t.value = src.texture; post.down.uniforms.px.value.set(.5 / src.width, .5 / src.height); post.down.uniforms.th.value = i ? 0 : .95; quadPass(post.down, r); src = r; });
  for (let i = bloomRT.length - 2; i >= 0; i--) { post.up.uniforms.t.value = bloomRT[i + 1].texture; post.up.uniforms.px.value.set(1 / bloomRT[i + 1].width, 1 / bloomRT[i + 1].height); renderer.setRenderTarget(bloomRT[i]); quadPass(post.up, bloomRT[i]); }
  post.final.uniforms.t.value = rtFx.texture; post.final.uniforms.tb.value = bloomRT[0].texture;
  quadPass(post.final, null); renderer.autoClear = true;
}
let T = 0, last = 0, paused = false;
function step(dt) {
  T += dt; U.time.value = T;
  updateCapys(dt, T); updateMonkey(dt, T); const bathers = MONKEY.root.visible ? [...CAPYS, MONKEY] : CAPYS; updateFloats(dt, T, bathers); steam.update(dt, T, CAPYS); updateCamera(dt);
  // 湯口の波紋
  step.pour = (step.pour || 0) - dt; if (step.pour <= 0) { step.pour = .09; drop(STRUCT.pour.x + rand(-.07, .07), STRUCT.pour.z + rand(-.07, .07), rand(-.022, .022), .13); }
  step.acc = (step.acc || 0) + dt; let n = 0; while (step.acc > 1 / 50 && n < 3) { stepRipples(); step.acc -= 1 / 50; n++; } if (n === 3) step.acc = 0;
  STRUCT.lamps.forEach((l, i) => { l.userData.base ??= l.intensity; l.intensity = l.userData.base * (1 + Math.sin(T * 5.1 + i * 3) * .03 + Math.sin(T * 11.7 + i) * .02); });
}
/* 重いときは解像度を少し下げる */
const perf = { t: 0, n: 0, cool: 4 };
function adapt(dt) {
  if (dt > .2) return; perf.t += dt; perf.n++; perf.cool -= dt;
  if (perf.t < 2) return; const fps = perf.n / perf.t; perf.t = 0; perf.n = 0; if (perf.cool > 0) return;
  if (fps < 34 && Q.scale > .55) { Q.scale *= .85; makeTargets(); perf.cool = 3; }
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = clamp((now - last) / 1000, 0, .1); last = now;
  if (paused) return;
  step(dt); render(); adapt(dt);
}
async function main() {
  await loadAssets();
  const wait = () => new Promise(r => setTimeout(r, 20));
  buildSky(); buildLights(); buildGround(); await wait(); buildRocks(); await wait(); buildPlants(); await wait(); buildStructures();
  buildCapys(); buildMonkey(); buildFloats(CAPYS); initRipples(); buildWater(); buildSteam(MOBILE ? 70 : 110); initPost();
  initCamera(); initAudioUI(); makeTargets();
  for (const c of CAPYS) c.yaw = c.homeYaw + (c.viewTurn || 0);
  const tm = performance.now(), lap = s => DEV && console.log('LAP ' + s + ' ' + Math.round(performance.now() - tm));
  for (let i = 0; i < (DEV ? 12 : 90); i++) step(1 / 30);
  lap('steps');
  CAM.cur.dist = CAM.dist * 1.14;
  addEventListener('resize', () => { clearTimeout(main.r); main.r = setTimeout(() => { makeTargets(); if (CAM.focus < 0) goHome(); }, 120); });
  $('#bHome').onclick = () => { goHome(); wake(); };
  $('#bPrev').onclick = () => { focusCapy(CAM.focus < 0 ? CAPYS.length - 1 : CAM.focus - 1); wake(); };
  $('#bNext').onclick = () => { focusCapy(CAM.focus + 1); wake(); };
  renderer.compile(scene, camera);
  lap('compile'); render(); renderer.getContext().finish(); lap('render'); $('#load').classList.add('done'); wake();
  if (DEV) window.__dev = { step, render, camera, MONKEY, EV, startVisit, scene, AU, SFX, CAM, CAPYS, goHome, focusCapy, startAct, startTravel, travel, renderer, Q, pause: v => paused = v, settle() { Object.assign(CAM.cur, { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist, fov: CAM.fov }); CAM.cur.tgt.copy(CAM.tgt); } };
  last = performance.now(); requestAnimationFrame(loop);
}
main().catch(e => { console.error(e); $('#loadText').textContent = '読み込みに失敗しました。もう一度開いてください。'; });
