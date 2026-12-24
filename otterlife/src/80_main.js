/* ================= らっこたち、空の移ろい、カメラ、画面の操作 ================= */
const COL = { top: [215, 190, 172], cream: [255, 248, 232], dark: [180, 149, 128] };
const tone = (m, mc = m, md = m) => ({ top: COL.top.map((v, i) => Math.min(255, v * m[i])), cream: COL.cream.map((v, i) => Math.min(255, v * mc[i])), dark: COL.dark.map((v, i) => Math.min(255, v * md[i])) });
const DEFS = [
  { id: 'hotate', name: 'ほたて', note: '原画の子。ピンクの貝がお気に入り', size: 1.0, ...tone([1, 1, 1]), carry: true, per: { energy: 1.0, sleepy: 1.0, calm: 1.4, playful: 1.0 } },
  { id: 'konbu', name: 'こんぶ', note: 'こげ茶の、泳ぎ上手', size: 1.06, ...tone([.70, .64, .60], [.93, .90, .87], [.74, .68, .66]), carry: false, per: { energy: 1.6, sleepy: .7, calm: .7, playful: 1.4 } },
  { id: 'shijimi', name: 'しじみ', note: 'はいいろの、のんびり屋', size: 1.02, ...tone([.86, .89, .94], [.99, 1, 1.02], [.82, .85, .90]), carry: false, per: { energy: .7, sleepy: 1.8, calm: 1.6, playful: .6 } },
  { id: 'asari', name: 'あさり', note: 'きなこ色の、貝わり名人', size: .93, ...tone([1.08, .99, .86], [1.02, 1, .95], [1.06, .98, .90]), carry: true, per: { energy: 1.2, sleepy: .8, calm: .9, playful: 1.1 } },
  { id: 'mozuku', name: 'もずく', note: 'ほんのり赤茶。くるくる回る', size: .95, ...tone([.90, .76, .70], [.98, .93, .90], [.88, .78, .74]), carry: false, per: { energy: 1.4, sleepy: .8, calm: .8, playful: 2.2 } },
  { id: 'shirasu', name: 'しらす', note: 'いちばん小さい、白っぽい子', size: .72, eye: 1.13, fur: 1.3, ...tone([1.14, 1.18, 1.22], [1.03, 1.05, 1.07], [1.22, 1.20, 1.20]), carry: false, per: { energy: 1.3, sleepy: 1.2, calm: .9, playful: 1.4 } },
];

const $ = id => document.getElementById(id);
const _v = new THREE.Vector3();
/* 音の大きさと左右は、カメラからの位置で */
function voice(o, kind, k = 1) {
  if (!Snd.ac) return;
  _v.copy(o.sphere.c);
  const d = _v.distanceTo(camera.position), focus = cam.focus === o ? 1.35 : cam.focus ? .5 : 1;
  _v.project(camera);
  Snd.play(kind, clamp(12 / (d + 4), 0, 1.15) * k * focus * (Math.abs(_v.x) > 1.3 ? .35 : 1), _v.x * .65, o.size);
}
function spawn() {
  DEFS.forEach(def => {
    const o = new Otter(def);
    o.carry = def.carry; o.m = {};
    o.onStep = o => voice(o, 'step', .7);
    o.onPaddle = o => { voice(o, 'paddle', .5); FX.ripple(o.x + Math.sin(o.yaw) * .7, o.z + Math.cos(o.yaw) * .7, .35); };
    o.onJump = o => { if (inWater(o)) FX.splash(o.x, o.z, .6); voice(o, 'jump'); };
    o.onLand = (o, J) => { if (inWater(o)) { FX.splash(o.x, o.z, 1.5); voice(o, 'splash', 1.1); o.sp.sink.v += 2.2; } else voice(o, 'land', .5 + J.h * .4); };
    o.onSplash = (o, v) => voice(o, 'splash', v);
    o.onKnock = (o, last) => voice(o, last ? 'crack' : 'knock', 1.1);
    o.onMunch = o => voice(o, 'munch');
    o.onYawn = o => voice(o, 'yawn', .8);
    o.onSqueak = (o, v = 1) => voice(o, 'squeak', v);
    o.onZ = o => { _v.set(.45, .35, .1); o.head.localToWorld(_v); FX.mark('z', _v.x, _v.y + .25, _v.z, o.size * 1.7); };
    otters.push(o);
  });
}
/* はじめの並び：手前に原画の子、うしろの池で手つなぎ寝・貝たたき・背泳ぎ */
function place(o, x, z, yaw, medium) {
  o.x = x; o.z = z; o.yaw = yaw; o.medium = medium; o.baseY = medium === 'water' ? 0 : groundY(x, z);
}
function opening() {
  const [hotate, konbu, shijimi, asari, mozuku, shirasu] = otters;
  place(hotate, 0, 0, 0, 'land'); hotate.m.ref = true; begin(hotate, 'sit'); hotate.st.dur = 13;
  startPair([shijimi, shirasu], [-2.45, -6.0], true);
  place(asari, 2.35, -4.7, -.5, 'water'); begin(asari, 'crack'); asari.st.n = 9;
  place(konbu, 5.2, -7.6, 1.9, 'water'); begin(konbu, 'swim', { to: [-5, -8.5] });
  place(mozuku, -5.4, .9, 1.2, 'land'); begin(mozuku, 'walk', { to: [-2.9, 1.1] });
  /* お水の中の形から始めるので、ばねは なじませておく */
  for (const o of [shijimi, shirasu, asari, konbu]) { const P = POSE.float; o.sp.pitch.x = o.sp.pitch.t = P[0]; o.sp.ph.x = o.sp.ph.t = P[1]; o.sp.hp.x = .6; }
}

/* ---- 空の移ろい ---- */
let timeMode = store.get('time', 'auto'), dayT = 0;
const nowTime = { a: 'day', b: 'day', k: 1 };
const curMix = { day: 1, evening: 0, night: 0 };
function updateSky(dt) {
  let want = timeMode;
  if (timeMode === 'auto') {
    dayT += dt;
    const total = CYCLE.reduce((s, c) => s + c[1], 0); let u = dayT % total;
    want = CYCLE.find(c => (u -= c[1]) < 0)?.[0] || 'day';
  }
  let sum = 0;
  for (const n in curMix) { curMix[n] = damp(curMix[n], n === want ? 1 : 0, .45, dt); sum += curMix[n]; }
  const m = k => Object.keys(curMix).reduce((s, n) => s + curMix[n] / sum * TIMES[n][k], 0);
  const mv = k => [0, 1, 2].map(i => Object.keys(curMix).reduce((s, n) => s + curMix[n] / sum * TIMES[n][k][i], 0));
  G.uTint.value.set(...mv('tint')); G.uAir.value.set(...mv('air')); G.uWaterCol.value.set(...mv('water'));
  ENV.uSkyTop.value.set(...mv('top')); ENV.uSkyHor.value.set(...mv('hor')); ENV.uNight.value = m('night');
  DIR.night = ENV.uNight.value;
  if (DIR.night > .5 && Math.random() < dt * 3) FX.glow(rand(-7, 7), rand(.2, 1.4), rand(-9, 2));
}

/* ================= 画質と後処理（背景をやわらかくぼかす・白い光がにじむ） ================= */
const QUALITY = {
  high: { label: 'きれい', shell: 1, hair: 1, post: true, pr: 1.75 },
  mid:  { label: 'ふつう', shell: .75, hair: .65, post: false, pr: 1.75 },
  low:  { label: '軽い', shell: .5, hair: .25, post: false, pr: 1.25 },
};
let qName = store.get('quality', LITE || TOUCH ? 'mid' : 'high'); if (!QUALITY[qName]) qName = 'mid';
let q = QUALITY[qName];
const post = (() => {
  const quad = new THREE.PlaneGeometry(2, 2), oc = new THREE.Camera(), vs = `varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
  let rt = null, small = null, W = 0, H = 0;
  const pass = (fs, u) => { const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false }); const me = new THREE.Mesh(quad, m); me.frustumCulled = false; s.add(me); return s; };
  const du = { tC: { value: null }, uPx: { value: new THREE.Vector2() } };
  const down = pass(`uniform sampler2D tC; uniform vec2 uPx; varying vec2 vU;
    void main(){ vec3 c = vec3(0.); for (int i = -1; i <= 2; i += 2) for (int j = -1; j <= 2; j += 2) c += texture2D(tC, vU + uPx * vec2(float(i), float(j))).rgb; gl_FragColor = vec4(c * .25, 1.); }`, du);
  const u = { tC: { value: null }, tD: { value: null }, tS: { value: null }, uPx: { value: new THREE.Vector2() }, uNear: { value: .1 }, uFar: { value: 400 }, uFocus: { value: 9 }, uAp: { value: 0 }, uMax: { value: 8 } };
  const comp = pass(`uniform sampler2D tC, tD, tS; uniform vec2 uPx; uniform float uNear, uFar, uFocus, uAp, uMax; varying vec2 vU;
    float dist(vec2 p){ float d = texture2D(tD, p).x; float z = d * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
    float coc(float z){ float k = abs(z - uFocus) - uFocus * .12; return clamp(k / z * uAp, 0., uMax); }
    void main(){
      vec3 c = texture2D(tC, vU).rgb;
      float z = dist(vU), r = coc(z);
      vec3 sum = c; float w = 1.;
      for (int i = 1; i <= 16; i++) {
        float a = float(i) * 2.39996, rr = sqrt(float(i) / 16.);
        vec2 p = vU + vec2(cos(a), sin(a)) * rr * uMax * uPx;
        float zs = dist(p), rs = coc(zs);
        if (zs > z) rs = min(rs, r * 2.);
        float k = smoothstep(rr * uMax - 1., rr * uMax + 1., rs);
        sum += mix(sum / w, texture2D(tC, p).rgb, k); w += 1.;
      }
      vec3 col = sum / w;
      vec3 g = texture2D(tS, vU).rgb;            // 明るい水と空の光が、毛の輪郭にほんのりにじむ
      vec2 o = uPx * 12.;
      g = (g * 2. + texture2D(tS, vU + vec2(o.x, o.y)).rgb + texture2D(tS, vU + vec2(-o.x, o.y)).rgb + texture2D(tS, vU + vec2(o.x, -o.y)).rgb + texture2D(tS, vU - o).rgb) / 6.;
      col += max(g - col, 0.) * .075;
      gl_FragColor = vec4(col, 1.);
    }`, u);
  return {
    render() {
      const s = renderer.getDrawingBufferSize(new THREE.Vector2());
      if (!rt || W !== s.x || H !== s.y) {
        W = s.x; H = s.y; rt?.dispose(); small?.dispose();
        rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
        small = new THREE.WebGLRenderTarget(Math.max(1, W >> 2), Math.max(1, H >> 2), { depthBuffer: false });
      }
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      du.tC.value = rt.texture; du.uPx.value.set(1 / W, 1 / H);
      renderer.setRenderTarget(small); renderer.render(down, oc);
      u.tC.value = rt.texture; u.tD.value = rt.depthTexture; u.tS.value = small.texture; u.uPx.value.set(1 / W, 1 / H);
      u.uNear.value = camera.near; u.uFar.value = camera.far; u.uFocus.value = cam.dist;
      u.uMax.value = H / 1000 * 10; u.uAp.value = H / 1000 * (cam.focus ? 30 : cam.ref ? 18 : 6);
      renderer.setRenderTarget(null); renderer.render(comp, oc);
    },
    drop() { rt?.dispose(); small?.dispose(); rt = small = null; },
  };
})();
function render() { if (q.post) post.render(); else draw(); }
function setQuality(name) {
  qName = name; q = QUALITY[name]; store.set('quality', name);
  if (!q.post) post.drop();
  pixelRatio = Math.min(devicePixelRatio || 1, LITE ? Math.min(q.pr, 1.7) : q.pr);
  renderer.setPixelRatio(pixelRatio); fitDistance(); for (const o of otters) o.keep = -1;
}

/* ================= カメラ ================= */
const cam = { yaw: 0, pitch: .4, dist: 20, yawT: 0, pitchT: .4, zoom: 1, zoomT: 1, focus: null, group: null, top: false, look: V(0, .7, -3), baseD: 20, auto: true, ref: false };
/* 原画の横幅が画面に入る距離（縦長では横はばで決まる） */
const refDist = () => Math.max(1.52, 1.3 / camera.aspect) / Math.tan(camera.fov * Math.PI / 360);
function fitDistance() {
  const asp = innerWidth / innerHeight;
  camera.fov = asp < 1 ? 24 : 20;
  camera.aspect = asp; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
  FX.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
}
const _c = V(), _f = V();
const closest = () => cam.focus.size * Math.max(3.6, .7 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect));
function updateCamera(dt) {
  const tanH = Math.tan(camera.fov * Math.PI / 360), asp = camera.aspect;
  if (cam.ref) {
    _c.copy(REF_AIM); _c.y += groundY(0, 0); cam.baseD = refDist();
  } else if (cam.focus) {
    const o = cam.focus;
    _c.copy(o.sphere.c); _c.y = Math.max(_c.y, .35);
    cam.baseD = Math.max(1.55 / tanH, 1.75 / (tanH * asp)) * o.size;
    if (cam.group) { _c.set(0, 0, 0); for (const a of cam.group) _c.add(a.sphere.c); _c.divideScalar(cam.group.length); cam.baseD = Math.max(2.0 / tanH, (1.2 + cam.group.length * 1.15) / (tanH * asp)); }
  } else {
    _c.set(0, 0, 0); for (const o of otters) _c.add(o.sphere.c); _c.divideScalar(otters.length);
    _c.x *= .5; _c.y = .35; _c.z = clamp(_c.z, -6, -1.5);
    let rx = 0, rz = 0;                               // 画面の横・奥に、全員が入る距離
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    for (const o of otters) { const dx = o.x - _c.x, dz = o.z - _c.z, pad = (asp < 1 ? .9 : 1.5) * o.size; rx = Math.max(rx, Math.abs(dx * cy - dz * sy) + pad); rz = Math.max(rz, Math.abs(dx * sy + dz * cy) + pad); }
    const sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
    const want = clamp(Math.max(rx / (tanH * asp * .97), (rz * sp + 1.5 * cp) / (tanH * .82) + rz * cp * .4) + (asp < 1 ? rz * cp * .4 : 0), 13, asp < 1 ? 66 : 54);
    cam.baseD = damp(cam.baseD, want, .8, dt);
  }
  cam.yaw = damp(cam.yaw, cam.yawT, 7, dt); cam.pitch = damp(cam.pitch, cam.pitchT, 6, dt); cam.zoom = damp(cam.zoom, cam.zoomT, 6, dt);
  cam.look.lerp(_c, 1 - Math.exp(-dt * (cam.focus ? 3.2 : 1.2)));
  cam.dist = damp(cam.dist, Math.max(cam.baseD * cam.zoom, cam.focus && !cam.group ? closest() : 0), 2.4, dt);
  const pit = cam.ref ? REF.pitch : cam.pitch;
  camera.position.set(Math.sin(cam.yaw) * Math.cos(pit), Math.sin(pit), Math.cos(cam.yaw) * Math.cos(pit)).multiplyScalar(cam.dist).add(cam.look);
  const floor = Math.max(.22, groundY(camera.position.x, camera.position.z) + .35);
  if (camera.position.y < floor) camera.position.y = floor;
  camera.lookAt(cam.look);
  G.uFogA.value = cam.dist + 9; G.uFogB.value = cam.dist + 46;
}

function marks() {
  $('bAll').classList.toggle('on', !cam.focus && !cam.top); $('bTop').classList.toggle('on', !cam.focus && cam.top); $('bNext').classList.toggle('on', !!cam.focus && !cam.group);
  $('bHands').classList.toggle('on', !!cam.group);
  $('cap').style.opacity = cam.focus ? 1 : 0;
  if (cam.focus) {
    $('cap').children[0].textContent = cam.group ? cam.group.map(o => o.name).join(' と ') : cam.focus.name;
    $('cap').children[1].textContent = cam.group ? 'はぐれないように、手をつなぐ' : cam.focus.def.note;
  }
}
/* 顔が見える向き（水の上の子は、足のほうから少し見下ろす） */
const faceYaw = o => inWater(o) ? o.yaw + (wrapA(cam.yaw - o.yaw) > 0 ? .45 : -.45) : o.yaw + .12;
function facePitch(o) { return inWater(o) ? .62 : .12; }
function setFocus(o, top = false) {
  cam.ref = false;
  if (o !== cam.focus || cam.group) cam.zoomT = 1;
  cam.focus = o; cam.group = null; cam.top = top; cam.auto = true; lookT = 1.5; cam.medium = o?.medium;
  if (o) { cam.yawT = cam.yaw + wrapA(faceYaw(o) - cam.yaw); cam.pitchT = facePitch(o); }
  else {
    cam.zoomT = 1;
    cam.pitchT = top ? 1.2 : innerWidth < innerHeight ? .60 : .36;
    cam.yawT = cam.yaw + wrapA(-cam.yaw) * (top ? .5 : 1);
  }
  marks();
}
function setGroup(list) {
  if (!list || list.length < 1) return;
  setFocus(list[0]); cam.group = list;
  const p = list[0].st.pair;
  cam.yawT = cam.yaw + wrapA((p ? p.yaw : list[0].yaw) - cam.yaw); cam.pitchT = .78;
  marks();
}
function nextOne() { setMode('free'); setFocus(otters[(otters.indexOf(cam.focus) + 1) % otters.length]); }
const ray = new THREE.Raycaster(), _sph = new THREE.Sphere(), _fr = new THREE.Frustum(), _pm = new THREE.Matrix4();
function pickOne(x, y) {
  ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, camera);
  let best = null, bd = 1e9;
  for (const o of otters) {
    _sph.set(o.sphere.c, o.sphere.r * .95);
    const hit = ray.ray.intersectSphere(_sph, _f);
    if (hit) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = o; } }
  }
  return best;
}

/* 観察モード：自由（自分で見る）／おまかせ（カメラが勝手に見どころをめぐる） */
let mode = 'free';
const tour = { t: 0, n: 0, spin: 1 };
function setMode(m) {
  if (m === mode) return;
  mode = m; tour.t = 0;
  $('bAuto').classList.toggle('on', m === 'auto');
  $('mFree').classList.toggle('on', m === 'free'); $('mAuto').classList.toggle('on', m === 'auto');
}
function updateTour(dt) {
  if (mode !== 'auto') return;
  tour.t -= dt;
  cam.yawT += dt * .03 * tour.spin;
  if (tour.t > 0) return;
  tour.n++; tour.spin = Math.random() < .5 ? -1 : 1; tour.t = rand(9, 14);
  const k = tour.n % 4, pair = DIR.pairs.find(p => p.holding), cr = otters.find(o => o.st.name === 'crack');
  if (k === 0) setFocus(null);
  else if (k === 1 && cr) setFocus(cr);
  else if (k === 2 && pair) setGroup(pair.list);
  else setFocus(pick(otters.filter(o => o !== cam.focus)));
  if (cam.focus) cam.zoomT = rand(.85, 1.25);
}

/* 指を右へ → 右を向く、上へ → 上を向く */
let idleAt = performance.now(), touched = false, autoSpin = store.get('spin', false);
const wake = () => { touched = true; idleAt = performance.now(); document.body.classList.remove('idle'); };
function endRef() { if (cam.ref) { cam.ref = false; for (const o of otters) o.m.ref = false; setFocus(null); } }
function orbit(dx, dy) { endRef(); setMode('free'); cam.auto = false; cam.yawT -= dx * .0062; cam.pitchT = clamp(cam.pitchT + dy * .0048, 0, 1.4); }
const zoomBy = k => { endRef(); cam.zoomT = clamp(cam.zoomT * k, cam.focus ? Math.min(1, closest() / cam.baseD) : .3, 2.0); };
const ptr = new Map(); let downAt = null, pinch = 0;
const el = renderer.domElement;
el.addEventListener('pointerdown', e => {
  Snd.start(); wake(); closeSheets(); el.setPointerCapture(e.pointerId);
  ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  downAt = ptr.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 } : null;
  pinch = 0; el.classList.add('drag');
});
el.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; wake();
  if (ptr.size === 1) { if (downAt) downAt.moved += Math.abs(dx) + Math.abs(dy); if (!downAt || downAt.moved > 6) orbit(dx, dy); }
  else if (ptr.size === 2) {
    const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch && d) zoomBy(pinch / d); pinch = d;
  }
});
const up = e => {
  if (!ptr.delete(e.pointerId)) return; pinch = 0;
  if (!ptr.size) el.classList.remove('drag');
  if (downAt && e.type === 'pointerup' && downAt.moved < 10 && performance.now() - downAt.t < 500) {
    document.body.classList.remove('noui');
    const o = pickOne(e.clientX, e.clientY);
    if (o) {
      for (const a of otters) a.m.ref = false;
      setMode('free'); poke(o); setFocus(o);
    } else {                                            // 水をつつくと、波紋
      ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, camera);
      const t = -ray.ray.origin.y / ray.ray.direction.y;
      if (t > 0) { ray.ray.at(t, _f); if (pondS(_f.x, _f.z) < -.1) { FX.splash(_f.x, _f.z, .35); Snd.play('plop', 1, 0); } }
    }
  }
  downAt = null;
};
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
el.addEventListener('wheel', e => { e.preventDefault(); wake(); zoomBy(Math.exp(clamp(e.deltaY, -120, 120) * .0017)); }, { passive: false });
el.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });

/* ---- 子の一覧と設定 ---- */
function closeSheets() { for (const id of ['list', 'set']) $(id).classList.remove('open'); $('bList').classList.remove('on'); $('bSet').classList.remove('on'); }
function openSheet(id, btn) { const was = $(id).classList.contains('open'); closeSheets(); if (!was) { $(id).classList.add('open'); $(btn).classList.add('on'); if (id === 'list') fillList(); } }
const rows = [];
function buildList() {
  otters.forEach(o => {
    const b = document.createElement('button'), d = o.def;
    b.innerHTML = `<i></i><span><b></b><small></small></span><em></em>`;
    b.querySelector('i').style.background = `radial-gradient(circle at 50% 62%, rgb(${d.cream.map(v => v | 0)}) 0 36%, rgb(${d.top.map(v => v | 0)}) 44%)`;
    b.querySelector('b').textContent = d.name; b.querySelector('small').textContent = d.note;
    b.onclick = () => { for (const a of otters) a.m.ref = false; setMode('free'); setFocus(o); voice(o, 'squeak'); closeSheets(); };
    $('list').appendChild(b); rows.push({ o, b, em: b.querySelector('em') });
  });
}
const label = o => LABEL[o.st.name === 'crack' && o.st.eating ? 'eat' : o.st.name] || '';
function fillList() { for (const r of rows) { const t = label(r.o); if (r.em.textContent !== t) r.em.textContent = t; r.b.classList.toggle('on', cam.focus === r.o); } }
function soundLabel() { $('bSound').classList.toggle('on', Snd.on); $('bSound').textContent = Snd.on ? '音' : '音 なし'; }
function initUI() {
  buildList();
  const act = f => () => { Snd.start(); wake(); closeSheets(); for (const a of otters) a.m.ref = false; f(); };
  $('bAll').onclick = act(() => { setMode('free'); setFocus(null); });
  $('bTop').onclick = act(() => { setMode('free'); setFocus(null, true); });
  $('bNext').onclick = act(nextOne);
  $('bShell').onclick = act(() => { setMode('free'); const o = giveShell(cam.focus); if (o) { setFocus(o); voice(o, 'squeak'); FX.mark('h', o.sphere.c.x, o.sphere.c.y + .7, o.sphere.c.z); } });
  $('bHands').onclick = act(() => { setMode('free'); const l = holdNow(cam.focus); if (l) setGroup(l); });
  $('bList').onclick = () => { Snd.start(); wake(); openSheet('list', 'bList'); };
  $('bSet').onclick = () => { Snd.start(); wake(); openSheet('set', 'bSet'); };
  $('bAuto').onclick = $('mAuto').onclick = act(() => setMode(mode === 'auto' ? 'free' : 'auto'));
  $('mFree').onclick = () => { wake(); setMode('free'); };
  $('bSound').onclick = () => { wake(); Snd.toggle(); soundLabel(); };
  for (const [id, k] of [['vBgm', 'bgm'], ['vSe', 'se']]) { $(id).value = Math.round(Snd[k] * 100); $(id).oninput = e => { wake(); Snd.start(); Snd[k] = e.target.value / 100; Snd.apply(); }; }
  const qb = [...document.querySelectorAll('[data-q]')];
  const mq = () => qb.forEach(b => b.classList.toggle('on', b.dataset.q === qName));
  qb.forEach(b => b.onclick = () => { wake(); setQuality(b.dataset.q); mq(); }); mq();
  const tb = [...document.querySelectorAll('[data-t]')];
  const mt = () => tb.forEach(b => b.classList.toggle('on', b.dataset.t === timeMode));
  tb.forEach(b => b.onclick = () => { wake(); timeMode = b.dataset.t; dayT = 0; store.set('time', timeMode); mt(); }); mt();
  $('vSpin').checked = autoSpin; $('vSpin').onchange = e => { wake(); autoSpin = e.target.checked; store.set('spin', autoSpin); };
  soundLabel();
}
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  Snd.start(); wake(); const k = e.key;
  if (k === 'ArrowLeft') orbit(-22, 0); else if (k === 'ArrowRight') orbit(22, 0);
  else if (k === 'ArrowUp') orbit(0, -18); else if (k === 'ArrowDown') orbit(0, 18);
  else if (k === '+' || k === '=') zoomBy(.88); else if (k === '-') zoomBy(1.14);
  else if (k === '0' || k === 'Escape') { closeSheets(); $('bAll').click(); }
  else if (k === 't') $('bTop').click();
  else if (k >= '1' && k <= String(otters.length)) { endRef(); setMode('free'); setFocus(otters[+k - 1]); }
  else if (k === 'n' || k === ' ') { e.preventDefault(); $('bNext').click(); }
  else if (k === 'k') $('bShell').click();
  else if (k === 'j') $('bHands').click();
  else if (k === 'a') $('bAuto').click();
  else if (k === 'm') $('bSound').click();
  else if (k === 'h') document.body.classList.toggle('noui');
});
addEventListener('resize', fitDistance);

let breathIn = false, chirp = 8, listT = 0, lookT = 1;
function step(dt) {
  G.uTime.value += dt;
  updateSky(dt);
  director(dt);
  for (const o of otters) { const k = think(o, dt); o.animate(dt, k); }
  collide(dt);
  updateTour(dt);
  if (autoSpin && mode === 'free' && !ptr.size) cam.yawT += dt * .05;
  else if (cam.focus && !cam.group && cam.auto && mode === 'free') {   // 自分で回していなければ、顔が見える向きへゆっくり回る
    const o = cam.focus;
    if (cam.medium !== o.medium) { cam.medium = o.medium; cam.pitchT = facePitch(o); }
    if (Math.abs(wrapA(o.yaw - cam.yawT)) > 1.0 && !o.hopJ) cam.yawT += wrapA(faceYaw(o) - cam.yawT) * Math.min(1, dt * .7);
  }
  FX.step(dt);
  updateCamera(dt);
  /* 体の下の影と、水面への映りこみ */
  otters.forEach((o, i) => {
    ENV.uOt.value[i].set(o.x, o.z, (o.hopJ ? .5 : .8) * o.size, inWater(o) ? 1 : 0);
    ENV.uOtC.value[i].copy(o.U.cTop.value).lerp(o.U.cCream.value, .25);
  });
  camera.updateMatrixWorld();
  ENV.uCamP.value.copy(camera.position); ENV.uInvVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  const tanH = Math.tan(camera.fov * Math.PI / 360), H = renderer.domElement.height;
  _fr.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const o of otters) { _sph.set(o.sphere.c, o.sphere.r * 1.7); o.root.visible = _fr.intersectsSphere(_sph); }
  for (const o of otters) o.lod(o.size * 2.3 / (2 * tanH * camera.position.distanceTo(o.sphere.c)) * H, q);
  const f = cam.focus && asleep(cam.focus) ? cam.focus : otters.find(asleep);   // 寝息
  if (f) { const inNow = Math.cos(f.breath) > 0; if (inNow !== breathIn) { breathIn = inNow; voice(f, inNow ? 'in' : 'out', cam.focus === f ? 1 : .5); } }
  if ((chirp -= dt) < 0) { chirp = rand(7, 16); const o = pick(otters); if (!asleep(o) && o.st.name !== 'crack') { voice(o, 'squeak', .7); o.sp.mouth.v += 4; } }
  Snd.music(dt); Snd.lap(dt);
  if (cam.focus && !cam.group) { const t = label(cam.focus); const c = $('cap').children[2]; if (c.textContent !== t) c.textContent = t; }
  else if (cam.group) { const t = cam.group[0].st.pair?.holding ? 'ねんね中' : 'あつまって…'; const c = $('cap').children[2]; if (c.textContent !== t) c.textContent = t; if (!cam.group[0].st.pair) { setFocus(cam.group[0]); } }
  if ((listT -= dt) < 0) { listT = .5; if ($('list').classList.contains('open')) fillList(); }
}

let last = 0, paused = false, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - (last || now)) / 1000; last = now;
  if (paused) return;
  const dt = clamp(raw, .001, 1 / 20);
  step(dt);
  render();
  if (performance.now() - idleAt > 7000 && !document.querySelector('.sheet.open')) document.body.classList.add('idle');
  /* 重い端末では、解像度 → 画質の順に下げる */
  if (raw > 1 / 40 && raw < .5) slow++;
  if (++frames === 90) {
    if (slow > 45) {
      if (pixelRatio > 1.2) { pixelRatio = Math.max(1.2, pixelRatio - .4); renderer.setPixelRatio(pixelRatio); fitDistance(); }
      else if (qName !== 'low') { const keep = store.get('quality', null); setQuality(qName === 'high' ? 'mid' : 'low'); store.set('quality', keep ?? (LITE || TOUCH ? 'mid' : 'high')); }
    }
    frames = slow = 0;
  }
}

requestAnimationFrame(() => setTimeout(() => {
  spawn(); initUI(); setQuality(qName); opening();
  cam.ref = true; cam.auto = false; cam.yaw = cam.yawT = 0; cam.pitch = cam.pitchT = REF.pitch;
  cam.look.copy(REF_AIM); cam.look.y += groundY(0, 0); cam.baseD = cam.dist = refDist();
  for (let i = 0; i < 45; i++) step(1 / 30);
  $('cap').style.opacity = 0;
  if (!DEV) setTimeout(() => { if (!touched) { for (const o of otters) o.m.ref = false; setFocus(null); } }, 9500);
  render();
  $('load').style.opacity = 0;
  setTimeout(() => { $('title').style.opacity = 0; }, 6500);
  requestAnimationFrame(frame);
  if (DEV) window.__dev = { otters, cam, DIR, begin, step, setFocus, setGroup, setMode, setQuality, giveShell, holdNow, poke, startPair, place, renderer, scene, camera, debugU, coefU, Snd, pause: v => { paused = v; }, render, G, ENV, FX, setTime: m => { timeMode = m; for (const n in curMix) curMix[n] = n === m ? 1 : 0; }, THREE, refCam, groundY };
}, 30));
