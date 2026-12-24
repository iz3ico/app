/* ---------- 描画：本体 → 背景のやわらかいボケ → にじみと色調 ---------- */
let rtMain, rtDofA, rtDofB, bloomRT = [];
const post = {};
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene();
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
function quadPass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }
const QUAD_VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
function makeTargets() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
  const pr = Math.min(Q.pr, Math.sqrt(Q.maxPx / (w * h))) * Q.scale;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  const W = Math.max(2, w * pr | 0), H = Math.max(2, h * pr | 0);
  rtMain?.dispose(); rtDofA?.dispose(); rtDofB?.dispose(); bloomRT.forEach(r => r.dispose());
  rtMain = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: Q.msaa });
  rtMain.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
  const half = () => new THREE.WebGLRenderTarget(Math.max(2, W >> 1), Math.max(2, H >> 1), { type: THREE.HalfFloatType, depthBuffer: false });
  rtDofA = half(); rtDofB = half();
  bloomRT = []; for (let i = 2; i <= 5; i++) bloomRT.push(new THREE.WebGLRenderTarget(Math.max(2, W >> i), Math.max(2, H >> i), { type: THREE.HalfFloatType, depthBuffer: false }));
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (motes) motes.material.uniforms.scale.value = H / 800;
}
function initPost() {
  const sm = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...o });
  post.blur = sm(`uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
    void main(){ vec3 c=texture2D(t,vUv).rgb*.227;
      c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316;
      c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0703;
      gl_FragColor=vec4(c,1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
  post.down = sm(`uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 vUv;
    void main(){ vec3 c=(texture2D(t,vUv+px*vec2(-1.,-1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px).rgb)*.25;
      if(th>0.){ float l=dot(c,vec3(.299,.587,.114)); c*=max(l-th,0.)/max(l,1e-4); c=min(c,vec3(5.)); } gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
  post.up = sm(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
    void main(){ vec3 c=texture2D(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?1.:-1., mod(float(i),2.)<1.?1.:-1.); c+=texture2D(t,vUv+px*o).rgb; } gl_FragColor=vec4(c/8.,.8); }`,
    { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.NormalBlending, transparent: true });
  post.final = sm(`uniform sampler2D t, tb, tBlur, tDepth; uniform float time, focus, near, far; varying vec2 vUv;
    vec3 neutral(vec3 c){ float x=min(c.r,min(c.g,c.b)); float off=x<.08?x-6.25*x*x:.04; c-=off; float peak=max(c.r,max(c.g,c.b)); if(peak<.76) return c;
      float d=.24; float np=1.-d*d/(peak+d-.76); c*=np/peak; float g=1.-1./(.15*(peak-np)+1.); return mix(c,vec3(np),g); }
    void main(){
      float z=texture2D(tDepth,vUv).x*2.-1.; float dist=2.*near*far/(far+near-z*(far-near));
      float rel=(dist-focus)/focus;
      float coc=rel>0. ? smoothstep(.16,.85,rel) : smoothstep(.28,.75,-rel);
      vec3 c=mix(texture2D(t,vUv).rgb, texture2D(tBlur,vUv).rgb, coc*.92);
      c+=texture2D(tb,vUv).rgb*.30;
      c*=1.04; c=neutral(c);
      float l=dot(c,vec3(.2126,.7152,.0722));
      c*=mix(vec3(.95,1.0,1.04),vec3(1.04,1.0,.94),smoothstep(.02,.55,l));
      vec2 q=vUv-.5; c*=1.-dot(q,q)*.5;
      c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
      c=c*c*(3.-2.*c)*.14+c*.86;
      c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+time)*43758.5453)-.5)/255.;
      gl_FragColor=vec4(c,1.); }`, { t: { value: null }, tb: { value: null }, tBlur: { value: null }, tDepth: { value: null }, time: U.time, focus: { value: 10 }, near: { value: camera.near }, far: { value: camera.far } });
}
function render() {
  renderer.shadowMap.autoUpdate = false; render.n = (render.n || 0) + 1; renderer.shadowMap.needsUpdate = render.n % 2 === 1;
  renderer.setRenderTarget(rtMain); renderer.clear(); renderer.render(scene, camera);
  /* ボケ */
  const W = rtDofA.width, H = rtDofA.height, k = H / 520;
  post.blur.uniforms.t.value = rtMain.texture; post.blur.uniforms.d.value.set(k * 1.15 / W, 0); quadPass(post.blur, rtDofA);
  post.blur.uniforms.t.value = rtDofA.texture; post.blur.uniforms.d.value.set(0, k * 1.15 / H); quadPass(post.blur, rtDofB);
  post.blur.uniforms.t.value = rtDofB.texture; post.blur.uniforms.d.value.set(k * .6 / W, k * .35 / H); quadPass(post.blur, rtDofA);
  /* にじみ */
  let src = rtDofA;
  renderer.autoClear = false;
  bloomRT.forEach((r, i) => { post.down.uniforms.t.value = src.texture; post.down.uniforms.px.value.set(.5 / src.width, .5 / src.height); post.down.uniforms.th.value = i ? 0 : 1.0; quadPass(post.down, r); src = r; });
  for (let i = bloomRT.length - 2; i >= 0; i--) { post.up.uniforms.t.value = bloomRT[i + 1].texture; post.up.uniforms.px.value.set(1 / bloomRT[i + 1].width, 1 / bloomRT[i + 1].height); quadPass(post.up, bloomRT[i]); }
  renderer.autoClear = true;
  post.final.uniforms.t.value = rtMain.texture; post.final.uniforms.tBlur.value = rtDofA.texture; post.final.uniforms.tb.value = bloomRT[0].texture; post.final.uniforms.tDepth.value = rtMain.depthTexture;
  post.final.uniforms.focus.value = camera.position.distanceTo(CAM.cur.tgt);
  quadPass(post.final, null);
}
/* ---------- 画面の文字 ---------- */
function updateHUD() {
  const sky = `${TIMES[ENV.time]}・${WEATHERS[ENV.weather]}`;
  const n = CAM.focus >= 0 ? NCHOS[CAM.focus] : null;
  const html = n ? `<b>${n.nick}</b>${stageOf(n)}<br>${ACT_NAME[n.state] || (n.state === 'toShore' ? '岸へ' : '')}` : `${sky}<br>${NCHOS.length}ひきが暮らしています`;
  if (updateHUD.h !== html) { $('#card').innerHTML = html; updateHUD.h = html; }
  const grown = NCHOS.every(x => x.kind || x.g >= 3);
  const set = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
  set('#bWeather', ENV.autoW ? '天気 おまかせ' : '天気 ' + WEATHERS[ENV.weather]);
  set('#bTime', ENV.autoT ? '時間 おまかせ' : '時間 ' + TIMES[ENV.time]);
  set('#bGrow', grown ? '育ち はじめから' : GROW.fast ? '育ち はやい' : '育ち ふつう');
}
function initUI() {
  const b = (id, f) => $(id).onclick = () => { f(); wake(); updateHUD(); };
  b('#bHome', goHome); b('#bTop', goTop);
  b('#bPrev', () => focusNcho(CAM.focus < 0 ? NCHOS.length - 1 : CAM.focus - 1));
  b('#bNext', () => focusNcho(CAM.focus < 0 ? 0 : CAM.focus + 1));
  b('#bSoil', () => {   // 土にもぐっている子を近くで。いなければ、一匹にもぐってもらう
    let list = NCHOS.filter(n => n.state === 'buried' || n.state === 'burrowIn');
    if (!list.length) { const c = awake().filter(n => !n.kind).sort((a, c) => a.g - c.g)[0]; if (c) { c.later = null; goBurrow(c); list = [c]; } }
    if (list.length) { const i = list.findIndex(n => n.i === CAM.focus); focusNcho(list[(i + 1) % list.length].i); CAM.pitch = .45; } });
  b('#bWeather', () => { if (ENV.autoW) { ENV.autoW = false; ENV.weather = 0; } else if (ENV.weather < 2) ENV.weather++; else { ENV.autoW = true; ENV.tw = rand(60, 120); } });
  b('#bTime', () => { if (ENV.autoT) { ENV.autoT = false; ENV.time = 0; } else if (ENV.time < 2) ENV.time++; else { ENV.autoT = true; ENV.tt = rand(90, 160); } });
  b('#bGrow', () => { if (NCHOS.every(x => x.kind || x.g >= 3)) { resetGrowth(); GROW.fast = false; } else GROW.fast = !GROW.fast; saveWorld(); });
  setInterval(updateHUD, 500); setInterval(saveWorld, 10000); addEventListener('pagehide', saveWorld);
  updateHUD();
}
/* ---------- 進行 ---------- */
let T = 0, last = 0, paused = false;
function step(dt) {
  T += dt; U.time.value = T;
  updateEnv(dt); updateWorld(dt, T);
  CRUMBS.update(dt); GLOW.update(dt); SPLASH.update(dt);
  updateCamera(dt);
}
const perf = { t: 0, n: 0, cool: 4 };
function adapt(dt) {
  if (dt >= .1) return; perf.t += dt; perf.n++; perf.cool -= dt;
  if (perf.t < 2) return; const fps = perf.n / perf.t; perf.t = 0; perf.n = 0; perf.fps = fps; if (perf.cool > 0) return;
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
  const say = s => { $('#loadText').textContent = s; };
  buildSky(); buildLights(); buildGround(); await wait();
  say('大きな木が根を張っています…'); buildTrees(); buildRocks(); buildEraser(); await wait();
  say('苔とシダが育っています…'); buildMushrooms(); buildFerns(); buildMoss(); await wait(); buildGrass(); buildLitter(); buildFlowers(); buildPuddle(); await wait();
  say('んちょめちょぽが目をさまします…'); buildShafts(); buildBackdrop(); buildParticles(); buildMotes(); buildDrops(); buildRain(); buildNchos();
  initPost(); initCamera(); initAudioUI(); initUI(); makeTargets();
  updateEnv(10);
  for (let i = 0; i < (DEV ? 3 : 45); i++) step(1 / 30);
  CAM.cur.dist = CAM.dist * 1.13;
  addEventListener('resize', () => { clearTimeout(main.r); main.r = setTimeout(() => { makeTargets(); if (CAM.focus < 0) CAM.top ? goTop() : goHome(); }, 120); });
  render(); $('#load').classList.add('done'); wake();
  if (DEV) window.__dev = { step, render, camera, scene, renderer, CAM, ENV, EV, GROW, NCHOS, Q, U, goHome, goTop, focusNcho, setState, goBurrow, runEvent, applyGrowth, AU, perf,
    pause: v => paused = v, run(sec, dt = 1 / 20) { for (let t = 0; t < sec; t += dt) step(dt); }, settle() { Object.assign(CAM.cur, { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist, fov: CAM.fov }); updateEnv(10); if (CAM.follow) aimAt(CAM.follow); CAM.cur.tgt.copy(CAM.tgt); updateCamera(0); updateHUD(); } };
  last = performance.now(); requestAnimationFrame(loop);
}
main().catch(e => { console.error(e); $('#loadText').textContent = '読み込みに失敗しました。もう一度開いてください。'; });
