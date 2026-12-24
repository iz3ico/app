/* ================= 8匹の犬・カメラ・画面の操作 ================= */
/* 色は画面に出る色（0〜255）。1匹目が原画の子 */
const COAT = /*COAT*/{"top": [224, 191, 163], "white": [249, 241, 231], "ear": [235, 199, 168], "tail": [249, 240, 228]}/*END*/;
const k01 = a => a.map(v => v / 255);
const mul = (a, m) => a.map((v, i) => Math.min(1, v / 255 * m[i]));
const DEFS = [
  { id: 'mugi', name: 'むぎ', note: 'おっとり。クリーム色の、いつもの子', size: 1.0, ref: true,
    top: k01(COAT.top), white: k01(COAT.white), ear: mul(COAT.ear, [.965, .93, .9]), tail: k01(COAT.tail), tailBase: 0,
    per: { energy: 1.0, sleepy: 1.1, social: 1.0, curious: 1.0, rolly: 1.0, bouncy: .9, calm: 1.3, loner: 0, mimic: .2 } },
  { id: 'shira', name: 'しらたま', note: '毛がいちばんふかふか。だれとでも仲良し', size: 1.06, fur: 1.35, tailSize: 1.08,
    top: [.985, .975, .965], white: [1, .995, .988], ear: [.95, .92, .89], tail: [1, .992, .98], lipColor: [150, 108, 96],
    per: { energy: .9, sleepy: 1.0, social: 2.2, curious: 1.1, rolly: 1.1, bouncy: 1.0, calm: 1.0, loner: 0, mimic: .2 } },
  { id: 'cara', name: 'きゃらめる', note: 'よく走る。じっとしていない', size: .95, fur: .85,
    top: [.82, .575, .345], white: [.985, .935, .855], ear: [.66, .43, .24], tail: [.89, .675, .45], earSize: [1.02, .94], earLean: [.12, .12], tailBase: .1,
    per: { energy: 1.6, sleepy: .45, social: 1.1, curious: 1.2, rolly: 1.2, bouncy: 1.6, calm: .4, loner: 0, mimic: .2 } },
  { id: 'kumo', name: 'くもり', note: 'マイペース。長めのしっぽ', size: 1.02,
    top: [.775, .775, .795], white: [.93, .93, .935], ear: [.62, .62, .655], tail: [.80, .80, .825], tailSize: 1.24, tailBase: .3, earSize: [.92, 1.0], noseColor: [110, 96, 96], lipColor: [116, 100, 100],
    per: { energy: .75, sleepy: 1.3, social: .5, curious: .8, rolly: .9, bouncy: .7, calm: 1.8, loner: 1.0, mimic: .1 } },
  { id: 'chacha', name: 'ちゃちゃ', note: 'ぶち模様の、知りたがり', size: .92,
    top: [.985, .962, .935], white: [1, .99, .975], ear: [.60, .39, .25], tail: [.985, .955, .92], patch: 1, patchColor: [.66, .445, .285], earSize: [.96, 1.0], earLean: [0, .55], tailBase: .2,
    per: { energy: 1.25, sleepy: .7, social: 1.3, curious: 2.2, rolly: 1.1, bouncy: 1.1, calm: .6, loner: 0, mimic: .4 } },
  { id: 'kuro', name: 'くろまめ', note: 'もの静か。毛先が光にすける', size: 1.1,
    top: [.225, .205, .2], white: [.76, .715, .69], brow: [.70, .56, .45], ear: [.165, .148, .15], tail: [.23, .21, .208], whiteK: 1.02, lid: [14, 10, 10], noseColor: [46, 36, 36], lipColor: [66, 46, 42], eye: 1.03, tailBase: .4,
    per: { energy: .7, sleepy: 1.4, social: .6, curious: .7, rolly: .6, bouncy: .6, calm: 2.0, loner: .5, mimic: .1 } },
  { id: 'cocoa', name: 'ここあ', note: 'ころんと転がるのが好き', size: .86,
    top: [.60, .44, .345], white: [.95, .895, .835], ear: [.45, .31, .235], tail: [.66, .50, .40], earSize: [1.12, 1.05], earLean: [.2, .2], tailSize: .9, tailBase: .15,
    per: { energy: 1.1, sleepy: .9, social: 1.0, curious: 1.0, rolly: 2.6, bouncy: 1.2, calm: .8, loner: .2, mimic: .3 } },
  { id: 'pon', name: 'ぽん', note: 'いちばん小さい、まねっこ', size: .76, eye: 1.14,
    top: [.965, .87, .73], white: [1, .975, .94], ear: [.82, .63, .43], tail: [.99, .93, .83], patch: 1, patchColor: [.83, .63, .42], earSize: [.9, .92], earLean: [.55, 0], tailBase: .25,
    per: { energy: 1.2, sleepy: 1.0, social: 1.8, curious: 1.3, rolly: 1.2, bouncy: 1.4, calm: .7, loner: 0, mimic: 1.0 } },
];
/* 仲良し・いっしょに寝る・追いかけっこの組 */
Object.assign(BONDS, {
  'mugi:shira': 1.6, 'mugi:pon': 1.4, 'mugi:kuro': 1.1, 'shira:kuro': 1.3, 'shira:pon': 1.1, 'cara:chacha': 1.6, 'cara:cocoa': 1.3, 'chacha:cocoa': 1.0,
  'kumo:kuro': .9, 'kumo:cara': .1, 'kumo:pon': .25, 'kuro:cara': .15, 'cocoa:pon': 1.0, 'mugi:cocoa': .8,
});
const START = [[0, 3.6, 0], [-4.6, 1.0, .8], [5.6, -.6, -.6], [-6.4, -3.4, .55], [3.2, -4.6, -.25], [-1.6, -5.0, .2], [5.8, 3.4, -1.1], [-4.4, 4.2, 1.2]].map(([x, z, a], i) => i && innerWidth < innerHeight ? [x * .7, z * .9, a] : [x, z, a]);
const FIRST = ['rest', 'sleep', 'walk', 'stare', 'sniff', 'rest', 'look', 'tilt'];

/* 音の大きさと左右は、カメラからの位置で */
const _v = new THREE.Vector3();
function voice(s, kind, k = 1) {
  if (!Snd.ac) return;
  _v.set(s.x, .7, s.z);
  const d = _v.distanceTo(camera.position), focus = cam.focus === s ? 1.35 : cam.focus ? .55 : 1;
  _v.project(camera);
  Snd.play(kind, clamp(10 / (d + 3), 0, 1.15) * k * focus * (Math.abs(_v.x) > 1.3 ? .35 : 1), _v.x * .65, s.size);
}
function spawn() {
  DEFS.forEach((def, i) => {
    const s = new Dog(def);
    [s.x, s.z] = START[i]; s.yaw = START[i][2];
    s.st = { name: 'rest', t: 0, dur: 5 }; s.m = {};
    begin(s, FIRST[i]); s.last = ''; s.st.dur = i ? rand(2, 5) + i * .9 : 12;
    if (!i) s.m.still = true;
    s.onStep = s => voice(s, 'step', .7);
    s.onLand = (s, h) => voice(s, 'land', clamp(.45 + h, .4, 1.1));
    s.onThud = s => voice(s, 'thud');
    s.onBump = (s, v) => voice(s, 'bump', clamp(v * 1.4, .3, 1));
    s.onSniff = s => voice(s, 'sniff', .9);
    s.onShake = s => voice(s, 'rustle', 1);
    s.onYawn = s => voice(s, 'yawn', .9);
    s.onSkid = s => voice(s, 'thud', .7);
    flock.push(s);
  });
}

/* ================= 画質と後処理（背景をやわらかくぼかす・白い光がにじむ） ================= */
const QUALITY = {
  high: { label: 'きれい', shell: 1, hair: 1, post: true, pr: 1.75 },
  mid:  { label: 'ふつう', shell: 1, hair: .7, post: false, pr: 1.75 },
  low:  { label: '軽い', shell: .55, hair: .25, post: false, pr: 1.25 },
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
    float coc(float z){ float k = abs(z - uFocus) - uFocus * .09; return clamp(k / z * uAp, 0., uMax); }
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
      vec3 g = texture2D(tS, vU).rgb;            // 白い背景の光が、毛の輪郭にほんのりにじむ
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
      u.uMax.value = H / 1000 * 11; u.uAp.value = H / 1000 * (cam.focus ? 34 : 14);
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
  renderer.setPixelRatio(pixelRatio); fitDistance(); for (const s of flock) s.keep = -1;
}

/* ================= カメラ ================= */
const FOCUS_Y = REF.camY;
const cam = { yaw: 0, pitch: 0, dist: 9, yawT: 0, pitchT: 0, zoom: 1, zoomT: 1, focus: null, group: null, top: false, look: new THREE.Vector3(0, FOCUS_Y, 0), baseD: 9, lift: 0, auto: true };
function fitDistance() {
  const asp = innerWidth / innerHeight;
  camera.fov = asp < 1 ? 22 : 18;
  camera.aspect = asp; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
}
const _c = new THREE.Vector3(), _f = new THREE.Vector3();
/* これより近づくと毛の中に入ってしまう距離（縦長の画面は、横はばで決まる） */
const closest = () => cam.focus.size * Math.max(3.9, .62 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect));
function updateCamera(dt) {
  const tanH = Math.tan(camera.fov * Math.PI / 360), asp = camera.aspect;
  if (cam.focus) {
    const s = cam.focus;
    _c.set(s.x, FOCUS_Y * s.size + (s.lift + s.perchY) * .7, s.z);
    const near = smooth(.95, .5, cam.zoom);           // 近づいたら、こちら側の毛の表面を中心にする
    _c.x += Math.sin(cam.yaw) * .8 * s.size * near; _c.z += Math.cos(cam.yaw) * .8 * s.size * near; _c.y += .1 * s.size * near;
    /* 原画と同じ大きさ（原画の横幅 1402×1122 で、距離 REF.dist） */
    const half = REF.dist * Math.tan(18 * Math.PI / 360);
    cam.baseD = Math.max(half / tanH, half * 1402 / 1122 / (tanH * asp) * (asp < 1 ? .9 : 1)) * s.size;
  } else {
    const list = cam.group || flock;
    _c.set(0, 0, 0); for (const s of list) _c.add(s.sphere.c); _c.divideScalar(list.length); _c.y = .7;
    let rx = 0, rz = 0;                               // 画面の横・奥に、全員が入る距離
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    for (const s of list) { const dx = s.x - _c.x, dz = s.z - _c.z; const pad = (asp < 1 ? 1.2 : 1.55) * s.size; rx = Math.max(rx, Math.abs(dx * cy - dz * sy) + pad); rz = Math.max(rz, Math.abs(dx * sy + dz * cy) + pad); }
    const sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
    const want = clamp(Math.max(rx / (tanH * asp * .96), (rz * sp + 1.5 * cp) / (tanH * .8) + rz * cp * .55, asp < 1 ? rx / (tanH * asp * .96) + rz * cp * .55 : 0), 10, asp < 1 ? 90 : 62);
    cam.baseD = damp(cam.baseD, want, .8, dt);
  }
  cam.yaw = damp(cam.yaw, cam.yawT, 7, dt); cam.pitch = damp(cam.pitch, cam.pitchT, 6, dt); cam.zoom = damp(cam.zoom, cam.zoomT, 6, dt);
  cam.look.lerp(_c, 1 - Math.exp(-dt * (cam.focus ? 3 : 1.2)));
  let need = 0;                                       // 手前に誰かいるときは、少し上から見る
  if (cam.focus) {
    const s = cam.focus, sx = Math.sin(cam.yaw), sz = Math.cos(cam.yaw);
    for (const o of flock) {
      if (o === s) continue;
      const dx = o.x - s.x, dz = o.z - s.z, along = dx * sx + dz * sz, side = Math.abs(dx * sz - dz * sx);
      if (along > .5 && along < cam.dist && side < 1.0 * (o.size + s.size)) need = Math.max(need, Math.atan2(2.3 * o.size - .8 * s.size, Math.max(.8, along - .9 * o.size)));
    }
  }
  cam.lift = damp(cam.lift, clamp(need - cam.pitch, 0, .7), 2, dt);
  const pit = Math.min(1.45, cam.pitch + cam.lift);
  cam.dist = damp(cam.dist, Math.max(cam.baseD * cam.zoom, cam.focus ? closest() : 0), 2.6, dt);
  camera.position.set(Math.sin(cam.yaw) * Math.cos(pit), Math.sin(pit), Math.cos(cam.yaw) * Math.cos(pit)).multiplyScalar(cam.dist).add(cam.look);
  if (camera.position.y < .25) camera.position.y = .25;
  camera.lookAt(cam.look);
  floorU.uYaw.value = cam.yaw;
  fogU.uFogA.value = cam.dist + 3; fogU.uFogB.value = cam.dist + 48;
  skyU.uK.value = damp(skyU.uK.value, cam.focus && pit < .12 ? 0 : .55 + Math.min(.45, pit), 1.5, dt);
}

const $ = id => document.getElementById(id);
function marks() {
  $('bAll').classList.toggle('on', !cam.focus && !cam.top && !cam.group); $('bTop').classList.toggle('on', !cam.focus && cam.top); $('bNext').classList.toggle('on', !!cam.focus);
  $('cap').style.opacity = cam.focus ? 1 : 0;
  if (cam.focus) { $('cap').children[0].textContent = cam.focus.name; $('cap').children[1].textContent = cam.focus.def.note; }
}
/* 手前をふさがれにくい向きをえらぶ */
function clearYaw(s, base) {
  let want = base, best = 1e9;
  [0, .45, -.45, .95, -.95, 1.5, -1.5].forEach((off, k) => {
    const a = base + off, sx = Math.sin(a), sz = Math.cos(a); let n = k * .16;
    for (const o of flock) {
      if (o === s) continue;
      const dx = o.x - s.x, dz = o.z - s.z, along = dx * sx + dz * sz, side = Math.abs(dx * sz - dz * sx);
      if (along > .3 && along < 18 && side < o.size + s.size) n += 3 * o.size / Math.max(1, along * .5);
    }
    if (n < best) { best = n; want = a; }
  });
  return want;
}
function setFocus(s, top = false) {
  if (s !== cam.focus || cam.group) cam.zoomT = 1;
  cam.focus = s; cam.group = null; cam.top = top; cam.auto = true; lookAim = null; lookT = 1.5;
  if (s) {                                           // 顔の正面から。手前に誰かいたら、少し横から
    cam.yawT = cam.yaw + wrapA(clearYaw(s, s.yaw - REF.yaw) - cam.yaw);
    cam.pitchT = Math.min(cam.pitchT, .06);
  } else {
    cam.zoomT = 1;
    cam.pitchT = top ? 1.22 : innerWidth < innerHeight ? .56 : .27;
    if (innerWidth < innerHeight && flock.length) {   // 縦長の画面では、横に広がらない向きから
      let best = cam.yaw, bw = 1e9;
      for (let k = -8; k <= 8; k++) {
        const a = cam.yaw + k * .2, c = Math.cos(a), sn = Math.sin(a);
        let lo = 1e9, hi = -1e9; for (const o of flock) { const u = o.x * c - o.z * sn; lo = Math.min(lo, u - o.size); hi = Math.max(hi, u + o.size); }
        const w = hi - lo + Math.abs(k) * .14; if (w < bw) { bw = w; best = a; }
      }
      cam.yawT = best;
    }
  }
  marks();
}
function setGroup(list) { setFocus(null); cam.group = list; cam.pitchT = innerWidth < innerHeight ? .38 : .24; marks(); }
function nextDog() { setMode('free'); setFocus(flock[(flock.indexOf(cam.focus) + 1) % flock.length]); }
const ray = new THREE.Raycaster(), _sph = new THREE.Sphere(), _fr = new THREE.Frustum(), _pm = new THREE.Matrix4();
function pickDog(x, y) {
  ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, camera);
  let best = null, bd = 1e9;
  for (const s of flock) {
    _sph.set(s.sphere.c, s.sphere.r * 1.08);
    const hit = ray.ray.intersectSphere(_sph, _f);
    if (hit) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = s; } }
  }
  return best;
}

/* 観察モード：自由（自分で見る）／おまかせ（カメラが勝手に見どころをめぐる） */
let mode = 'free';
const tour = { t: 0, n: 0, spin: 1, seen: null };
function setMode(m) {
  if (m === mode) return;
  mode = m; tour.t = 0;
  $('bAuto').classList.toggle('on', m === 'auto');
  $('mFree').classList.toggle('on', m === 'free'); $('mAuto').classList.toggle('on', m === 'auto');
}
function updateTour(dt) {
  if (mode !== 'auto') return;
  tour.t -= dt;
  cam.yawT += dt * .045 * tour.spin;
  if (EV.last && EV.last !== tour.seen && tour.t < 8) {   // 出来事が起きたら、そちらへ
    tour.seen = EV.last; const w = EV.last.who;
    if (w.length === 1) setFocus(w[0]); else setGroup(w);
    tour.t = EV.last.name === 'dango' ? 30 : 11; return;
  }
  if (tour.t > 0) return;
  tour.n++; tour.spin = Math.random() < .5 ? -1 : 1;
  const k = tour.n % 4;
  if (k === 0) { setFocus(null); tour.t = rand(9, 14); }
  else if (k === 2 && flock.some(s => s.st.name === 'dango')) { setGroup(flock.filter(s => s.st.name === 'dango')); tour.t = 16; }
  else { const live = flock.filter(s => s !== cam.focus && s.st.name !== 'rest'); const s = pick(live.length ? live : flock); setFocus(s); cam.zoomT = rand(.6, 1.15); tour.t = rand(9, 15); }
}

/* 指を右へ → 右を向く、上へ → 上を向く */
let idleAt = performance.now(), touched = false, autoSpin = store.get('spin', false);
const wake = () => { touched = true; idleAt = performance.now(); document.body.classList.remove('idle'); };
function orbit(dx, dy) { setMode('free'); cam.auto = false; cam.yawT -= dx * .0062; cam.pitchT = clamp(cam.pitchT + dy * .0048, 0, 1.4); }
const zoomBy = k => { cam.zoomT = clamp(cam.zoomT * k, cam.focus ? Math.min(1, closest() / cam.baseD) : .3, 2.2); };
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
    const s = pickDog(e.clientX, e.clientY);
    if (s) { setMode('free'); setFocus(s); voice(s, 'kuun'); s.sp.sy.v -= 1.2; s.tail.ang.v += 2; }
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
  flock.forEach(s => {
    const b = document.createElement('button'), d = s.def;
    b.innerHTML = `<i></i><span><b></b><small></small></span><em></em>`;
    b.querySelector('i').style.background = `radial-gradient(circle at 60% 35%, rgb(${d.white.map(v => v * 255 | 0)}) 0 18%, rgb(${d.top.map(v => v * 255 | 0)}) 70%)`;
    b.querySelector('b').textContent = d.name; b.querySelector('small').textContent = d.note;
    b.onclick = () => { setMode('free'); setFocus(s); voice(s, 'kuun'); closeSheets(); };
    $('list').appendChild(b); rows.push({ s, b, em: b.querySelector('em') });
  });
}
function fillList() { for (const r of rows) { const t = LABEL[r.s.st.name] || ''; if (r.em.textContent !== t) r.em.textContent = t; r.b.classList.toggle('on', cam.focus === r.s); } }
function soundLabel() { $('bSound').classList.toggle('on', Snd.on); $('bSound').textContent = Snd.on ? '音' : '音 なし'; }
function initUI() {
  buildList();
  $('bAll').onclick = () => { Snd.start(); wake(); closeSheets(); setMode('free'); setFocus(null); };
  $('bTop').onclick = () => { Snd.start(); wake(); closeSheets(); setMode('free'); setFocus(null, true); };
  $('bNext').onclick = () => { Snd.start(); wake(); closeSheets(); nextDog(); };
  $('bList').onclick = () => { Snd.start(); wake(); openSheet('list', 'bList'); };
  $('bSet').onclick = () => { Snd.start(); wake(); openSheet('set', 'bSet'); };
  $('bAuto').onclick = $('mAuto').onclick = () => { Snd.start(); wake(); closeSheets(); setMode(mode === 'auto' ? 'free' : 'auto'); };
  $('mFree').onclick = () => { wake(); setMode('free'); };
  $('bSound').onclick = () => { wake(); Snd.toggle(); soundLabel(); };
  for (const [id, k] of [['vBgm', 'bgm'], ['vSe', 'se']]) { $(id).value = Math.round(Snd[k] * 100); $(id).oninput = e => { wake(); Snd.start(); Snd[k] = e.target.value / 100; Snd.apply(); }; }
  const qb = [...document.querySelectorAll('[data-q]')];
  const mq = () => qb.forEach(b => b.classList.toggle('on', b.dataset.q === qName));
  qb.forEach(b => b.onclick = () => { wake(); setQuality(b.dataset.q); mq(); }); mq();
  $('vSpin').checked = autoSpin; $('vSpin').onchange = e => { wake(); autoSpin = e.target.checked; store.set('spin', autoSpin); };
  soundLabel();
}
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  Snd.start(); wake(); const k = e.key;
  if (k === 'ArrowLeft') orbit(-22, 0); else if (k === 'ArrowRight') orbit(22, 0);
  else if (k === 'ArrowUp') orbit(0, -18); else if (k === 'ArrowDown') orbit(0, 18);
  else if (k === '+' || k === '=') zoomBy(.88); else if (k === '-') zoomBy(1.14);
  else if (k === '0') { setMode('free'); setFocus(null); }
  else if (k === 'Escape') { closeSheets(); setMode('free'); setFocus(null); }
  else if (k === 't') setFocus(null, true);
  else if (k >= '1' && k <= String(flock.length)) { setMode('free'); setFocus(flock[+k - 1]); }
  else if (k === 'n' || k === ' ') { e.preventDefault(); nextDog(); }
  else if (k === 'a') $('bAuto').click();
  else if (k === 'm') $('bSound').click();
  else if (k === 'h') document.body.classList.toggle('noui');
});
addEventListener('resize', fitDistance);

let breathIn = false, chirp = 6, listT = 0, swishT = 0, lookT = 1, lookAim = null;
function step(dt) {
  timeU.value += dt;
  updateEvents(dt);
  for (const s of flock) { const o = think(s, dt); s.animate(dt, o); }
  collide(dt);
  updateFloor(flock);
  updateTour(dt);
  if (autoSpin && mode === 'free' && !ptr.size) cam.yawT += dt * .06;
  else if (cam.focus && cam.auto && mode === 'free') {   // 自分で回していなければ、顔が見えて、手前をふさがれない向きへゆっくり回る
    const s = cam.focus;
    if ((lookT -= dt) < 0) {
      lookT = 1.2;
      const sx = Math.sin(cam.yaw), sz = Math.cos(cam.yaw);
      const hidden = flock.some(o => { if (o === s) return false; const dx = o.x - s.x, dz = o.z - s.z, along = dx * sx + dz * sz; return along > .5 && along < cam.dist && Math.abs(dx * sz - dz * sx) < (o.size + s.size) * .7; });
      const away = Math.abs(wrapA(s.yaw - REF.yaw - cam.yawT)) > 1.0;
      lookAim = hidden || away ? cam.yawT + wrapA(clearYaw(s, s.yaw - REF.yaw) - cam.yawT) : null;
    }
    if (lookAim !== null) cam.yawT += (lookAim - cam.yawT) * Math.min(1, dt * .9);
  }
  updateCamera(dt);
  const tanH = Math.tan(camera.fov * Math.PI / 360), H = renderer.domElement.height;
  camera.updateMatrixWorld();                          // 画面の外の子は描かない
  _fr.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const s of flock) { _sph.set(s.sphere.c, s.sphere.r * 1.6); s.root.visible = _fr.intersectsSphere(_sph); }
  for (const s of flock) s.lod(s.size * 2.3 / (2 * tanH * camera.position.distanceTo(s.sphere.c)) * H, q);
  const f = cam.focus && asleep(cam.focus) ? cam.focus : flock.find(asleep);   // 寝息
  if (f) { const inNow = Math.cos(f.breath) > 0; if (inNow !== breathIn) { breathIn = inNow; voice(f, inNow ? 'in' : 'out', cam.focus === f ? 1 : .55); } }
  if ((chirp -= dt) < 0) { chirp = rand(6, 15); const s = pick(flock); if (!asleep(s)) { voice(s, Math.random() < .55 ? 'bark' : 'kuun', .85); s.sp.mouth.v += 5; } }
  if ((swishT -= dt) < 0) { swishT = .42; const s = cam.focus || pick(flock); if (s.tail.amp > .8) voice(s, 'swish', .8); }
  Snd.music(dt);
  if (cam.focus) { const t = LABEL[cam.focus.st.name] || ''; const c = $('cap').children[2]; if (c.textContent !== t) c.textContent = t; }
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
  spawn(); initUI(); setQuality(qName);
  for (let i = 0; i < 30; i++) step(1 / 30);
  EV.next = 20; EV.dango = 45; EV.last = null;
  /* はじめは原画と同じ構図。しばらくして、ひとりでに全体へひく */
  const s0 = flock[0];
  s0.x = REF.x; s0.z = START[0][1]; s0.yaw = REF.yaw; s0.sp.hy.x = 0;
  for (let i = 0; i < 4; i++) step(1 / 60);
  setFocus(s0); cam.yaw = cam.yawT = 0; cam.pitch = cam.pitchT = 0; cam.lift = 0;
  cam.look.set(0, FOCUS_Y, s0.z);
  for (let i = 0; i < 20; i++) updateCamera(.5);
  cam.look.set(0, FOCUS_Y, s0.z); cam.dist = cam.baseD;
  updateCamera(.0001);
  cam.auto = false; $('cap').style.opacity = 0;   // はじめの一枚は、原画のまま
  if (!DEV) setTimeout(() => { if (!touched) setFocus(null); }, 11000);
  render();
  $('load').style.opacity = 0;
  setTimeout(() => { $('title').style.opacity = 0; }, 6500);
  requestAnimationFrame(frame);
  if (DEV) window.__dev = { flock, cam, begin, step, setFocus, setGroup, setMode, setQuality, renderer, scene, camera, EV, fireEvent, ACT, debugU, coefU, skyU, floor, sky, Snd, pause: v => { paused = v; }, render, THREE };
}, 30));
