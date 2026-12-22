// ================= boot / loop =================
let composer = null;
function setupPost() {
  if (TIER === 'low') return;
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.55, 0.9); composer.addPass(bloom);
  composer.addPass(new OutputPass());
}
function render() { if (composer) composer.render(); else renderer.render(scene, camera); }
function drawPickArt(type) {
  const c = mkCanvas(360, 200), x = c.getContext('2d');
  const g = x.createRadialGradient(180, 80, 10, 180, 100, 220); g.addColorStop(0, '#fbe9cf'); g.addColorStop(1, '#e8cfa8'); x.fillStyle = g; x.fillRect(0, 0, 360, 200);
  x.fillStyle = 'rgba(90,58,30,.18)'; x.beginPath(); x.ellipse(180, 162, 120, 18, 0, 0, TAU); x.fill();
  const grad = (x0, y0, r, a, b) => { const q = x.createRadialGradient(x0 - r * 0.3, y0 - r * 0.4, r * 0.1, x0, y0, r); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  if (type === 'roll') {
    x.fillStyle = grad(180, 110, 90, '#e9b36a', '#9a5520'); x.beginPath(); x.ellipse(180, 112, 92, 58, 0, Math.PI, 0); x.ellipse(180, 112, 92, 22, 0, 0, Math.PI); x.fill();
    x.strokeStyle = '#f6dca8'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(150, 85); x.lineTo(210, 115); x.moveTo(210, 85); x.lineTo(150, 115); x.stroke();
  } else if (type === 'croissant') {
    for (let i = 0; i < 7; i++) { const t = (i - 3) / 3, cx = 180 + t * 95, cy = 120 - Math.cos(t * 1.2) * 38 + Math.abs(t) * 10, r = 44 * (1 - Math.abs(t) * 0.55); x.fillStyle = grad(cx, cy, r, i % 2 ? '#e8ab5e' : '#f1bf74', '#a45a1c'); x.beginPath(); x.ellipse(cx, cy, r * 0.75, r, t * 0.9, 0, TAU); x.fill(); }
  } else {
    x.fillStyle = grad(180, 120, 110, '#e6ad66', '#8f4c1a');
    x.beginPath(); x.moveTo(80, 160); x.lineTo(80, 92); for (let i = 0; i < 3; i++) { const cx = 113 + i * 67; x.arc(cx, 92, 34, Math.PI, 0); } x.lineTo(280, 160); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,240,210,.25)'; x.fillRect(84, 118, 192, 6);
  }
  return c.toDataURL();
}
function buildPick() {
  const grid = $('pickGrid'); grid.innerHTML = '';
  for (const t of ['croissant', 'roll', 'shokupan']) {
    const B = BREADS[t], R = RECIPE[t], b = document.createElement('button'); b.type = 'button'; b.className = 'bc';
    b.innerHTML = `<div class="im" style="background-image:url(${drawPickArt(t)})"></div><div><b>${B.name}</b><div class="jn">${B.jp}</div><div class="ds">${R.desc}</div><div class="lv">むずかしさ ${R.level}</div></div>`;
    b.addEventListener('click', () => { AUD.unlock(); AUD.click(); startBread(t); });
    grid.appendChild(b);
  }
}
function wireUI() {
  $('pickCol').onclick = () => { AUD.click(); openCol(); };
  $('colClose').onclick = () => $('col').classList.remove('on');
  $('bCol').onclick = () => { AUD.click(); openCol(); };
  $('bHome').onclick = () => { AUD.click(); go('pick'); };
  const sb = $('bSnd'); sb.classList.toggle('off', !SET.snd);
  sb.onclick = () => { SET.snd = SET.snd ? 0 : 1; sb.classList.toggle('off', !SET.snd); AUD.unlock(); AUD.setVol(); saveSet(); };
  $('bSet').onclick = () => $('set').classList.toggle('open');
  const q = $('sQ'); q.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.v === SET.q); b.onclick = () => { SET.q = b.dataset.v; saveSet(); q.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); toast('再読み込みで反映されます'); }; });
  const sw = $('sSway'); sw.querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.v === SET.sway); b.onclick = () => { SET.sway = +b.dataset.v; saveSet(); sw.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }; });
  for (const [id, o, k] of [['sBgm', 'oBgm', 'bgm'], ['sSe', 'oSe', 'se']]) { const r = $(id); r.value = SET[k]; $(o).textContent = SET[k]; r.oninput = () => { SET[k] = +r.value; $(o).textContent = r.value; AUD.setVol(); saveSet(); }; }
  canvas.addEventListener('pointerdown', () => $('set').classList.remove('open'));
}
let last = performance.now(), frames = 0;
function loop(now) {
  const dt = Math.min(DEV ? 0.3 : 0.05, (now - last) / 1000); last = now;
  updTweens(dt);
  if (G.cur && G.cur.update) G.cur.update(dt);
  if (DG.grp.visible) updDough(dt);
  updHand(HR, dt); updHand(HL, dt);
  updCamera(dt); updParticles(dt);
  if (flourDirty) { FLOUR.tex.needsUpdate = true; flourDirty = 0; }
  render(); frames++;
  requestAnimationFrame(loop);
}
async function boot() {
  try {
    camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 58 : 48; camera.updateProjectionMatrix();
    progress(0.05, '木の板を削っています…'); await nextFrame();
    buildTextures(); progress(0.35, '粉をふっています…'); await nextFrame();
    buildFlourCanvas(); buildMaterials(); progress(0.5, 'キッチンを整えています…'); await nextFrame();
    buildRoom(); buildBoard(); buildBowl(); buildIngredients(); buildTools(); buildOven(); buildParticles(); buildHands();
    progress(0.7, '生地を用意しています…'); await nextFrame();
    initDoughGrid(); calibrateShapes(); setDoughType('roll'); DG.grp.visible = false;
    progress(0.85, 'オーブンを温めています…'); await nextFrame();
    setupPost(); buildPick(); wireUI(); setTemp(200);
    CAM.pos.set(0, 0.62, 0.42); view('wide', 1);
    renderer.compile(scene, camera);
    progress(1, ''); $('ov').classList.add('ready');
    requestAnimationFrame(loop);
    $('go').onclick = () => { AUD.unlock(); $('ov').classList.add('gone'); $('hud').classList.add('on'); go('pick'); };
    if (DEV) window.LB = { cutCam, doughPaint, doughScoreLine, GN, G, go, startBread, DG, ST, PROPS, OVEN, CAM, setTemp, view, viewFromCol, doCut, updDough, judge, breadParams, shapeNow, setShape, HR, HL, camera, THREE, BOARD_C, hitPlaneY, toast, scene, renderer };
  } catch (e) { console.error(e); $('err').style.display = 'grid'; $('err').textContent = '読み込みに失敗しました：' + e.message; }
}
boot();
