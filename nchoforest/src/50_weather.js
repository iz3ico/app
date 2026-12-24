/* ===================== 天気と時間 ===================== */
const WEATHERS = ['晴れ', 'くもり', '雨'], TIMES = ['朝', '昼', '夕方'];
const ENV = { weather: 0, time: 1, autoW: true, autoT: true, tw: 150, tt: 210, rain: 0, sunny: 1 };
const TIME_SET = [
  { dir: [-.55, .50, .55], sun: 0xffe3bd, int: 2.2, fog: 0xb5c2ae, fd: .033, top: 0x52705a, mid: 0xc6d0b4, low: 0x97a283, glow: 0xffe9c2, hs: 0xdbe6dc, hg: 0x55492f },
  { dir: [.45, .72, .52], sun: 0xfff0d2, int: 2.6, fog: 0x9fb093, fd: .026, top: 0x3f6040, mid: 0xaec49a, low: 0x8a9a74, glow: 0xfff0c4, hs: 0xd8e8d2, hg: 0x54472e },
  { dir: [.72, .33, .42], sun: 0xffa95e, int: 2.7, fog: 0xa8866a, fd: .03, top: 0x3a4640, mid: 0xc69a72, low: 0x80684c, glow: 0xffb566, hs: 0xd9c4ae, hg: 0x4a3826 }];
const WEATHER_SET = [{ sun: 1, fog: 1, dapple: 1, shaft: 1, gap: 1, hemi: 1, grey: 0, rain: 0, amb: 1 },
  { sun: .34, fog: 1.25, dapple: .18, shaft: .06, gap: .2, hemi: 1.28, grey: .55, rain: 0, amb: .93 },
  { sun: .16, fog: 1.55, dapple: 0, shaft: 0, gap: .05, hemi: 1.15, grey: .72, rain: 1, amb: .80 }];
const CUR = {};
const _c = new THREE.Color(), _g = new THREE.Color();
const greyed = (hex, k, dim = 1) => { _c.set(hex); const l = _c.r * .25 + _c.g * .6 + _c.b * .15; _g.setRGB(l * .96, l, l * 1.06); return _c.lerp(_g, k).multiplyScalar(dim); };
function updateEnv(dt) {
  if (ENV.autoW) { ENV.tw -= dt; if (ENV.tw <= 0) { const r = Math.random(); ENV.weather = ENV.weather === 0 ? (r < .65 ? 1 : 2) : ENV.weather === 1 ? (r < .6 ? 0 : 2) : (r < .5 ? 1 : 0); ENV.tw = ENV.weather === 2 ? rand(70, 120) : rand(150, 260); } }
  if (ENV.autoT) { ENV.tt -= dt; if (ENV.tt <= 0) { ENV.time = (ENV.time + 1) % 3; ENV.tt = rand(200, 280); } }
  const T0 = TIME_SET[ENV.time], W = WEATHER_SET[ENV.weather], k = dt > 5 ? 1 : 1 - Math.exp(-dt * .45);
  const num = (n, v) => { CUR[n] = CUR[n] === undefined ? v : CUR[n] + (v - CUR[n]) * k; return CUR[n]; };
  const col = (n, c) => { if (!CUR[n]) CUR[n] = c.clone(); else CUR[n].lerp(c, k); return CUR[n]; };
  const sunI = num('sunI', T0.int * W.sun);
  U.sun.value.lerp(V3(...T0.dir).normalize(), k).normalize();
  sunLight.position.copy(U.sun.value).multiplyScalar(24);
  sunLight.color.copy(col('sunC', greyed(T0.sun, W.grey * .6))); sunLight.intensity = sunI;
  U.sunCol.value.copy(sunLight.color).multiplyScalar(clamp(sunI / 2.4, 0, 1.1));
  const amb = num('amb', W.amb); U.amb.value.copy(sunLight.color).lerp(_g.setRGB(1, 1, 1), .7).multiplyScalar(amb);
  scene.fog.color.copy(col('fog', greyed(T0.fog, W.grey, lerp(1, .8, W.grey)))); scene.fog.density = num('fd', T0.fd * W.fog) * (CAM.cur ? clamp(13 / CAM.cur.dist, .62, 1.12) * (1 - smooth(.6, 1.1, CAM.cur.pitch) * .35) : 1);
  NCHO_U.fogDensity.value = scene.fog.density; WATER_U.fogDensity.value = scene.fog.density;
  SKY_U.top.value.copy(col('top', greyed(T0.top, W.grey, lerp(1, .85, W.grey)))); SKY_U.mid.value.copy(col('mid', greyed(T0.mid, W.grey, lerp(1, .75, W.grey))));
  SKY_U.low.value.copy(col('low', greyed(T0.low, W.grey, lerp(1, .75, W.grey)))); SKY_U.glow.value.copy(col('glow', greyed(T0.glow, W.grey)));
  SKY_U.gap.value = num('gap', W.gap); WATER_U.sky.value.copy(SKY_U.mid.value);
  hemiLight.color.copy(col('hs', greyed(T0.hs, W.grey))); hemiLight.groundColor.copy(col('hg', greyed(T0.hg, W.grey * .5))); hemiLight.intensity = num('hemi', W.hemi);
  fillLight.intensity = num('fill', .5 * lerp(1, .7, W.grey));
  U.dapple.value = num('dapple', W.dapple);
  SHAFT_U.col.value.copy(sunLight.color); SHAFT_U.k.value = num('shaft', W.shaft * (ENV.time === 1 ? .75 : 1.15)) * (1 - smooth(.55, .95, CAM.cur ? CAM.cur.pitch : .3));
  ENV.rain += (W.rain - ENV.rain) * (dt > 5 ? 1 : 1 - Math.exp(-dt * .5));
  ENV.sunny = ENV.weather === 0 ? 1 : ENV.weather === 1 ? .55 : .3;
  const wt = W.rain ? 1 : 0; U.wet.value += (wt - U.wet.value) * (dt > 5 ? 1 : 1 - Math.exp(-dt * (wt ? .12 : .018)));
  DROPS.visible = U.wet.value > .25; if (DROPS.visible) DROPS.material.opacity = .38 * smooth(.25, .7, U.wet.value);
  for (const [m, o] of farMats) m.color.copy(scene.fog.color).multiplyScalar(o * 1.5);
  /* 環境光（映り込み）は空が大きく変わったときだけ作り直す */
  const sig = ENV.weather * 3 + ENV.time;
  if (ENV.envSig === undefined) ENV.envSig = sig;
  if (ENV.envSig !== sig) { ENV.envWait = (ENV.envWait || 0) + dt; if (ENV.envWait > 5 || dt > 5) { ENV.envSig = sig; ENV.envWait = 0; const pm = new THREE.PMREMGenerator(renderer); scene.environment?.dispose(); scene.environment = pm.fromScene(skyScene, .04, .1, 200).texture; pm.dispose(); } }
  updateRain(dt);
}
/* 雨 */
let rainMesh; const RAIN = [];
function buildRain() {
  const n = MOBILE ? 500 : 1000;
  const g = new THREE.CylinderGeometry(.0035, .0035, .42, 3, 1, true);
  rainMesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xd4e2ea, transparent: true, opacity: .34, depthWrite: false }), n);
  rainMesh.frustumCulled = false; rainMesh.visible = false; scene.add(rainMesh);
  for (let i = 0; i < n; i++) RAIN.push({ x: rand(-10, 10), y: rand(0, 9), z: rand(-9, 9), v: rand(9, 12) });
}
const _d = new THREE.Object3D();
function updateRain(dt) {
  rainMesh.visible = ENV.rain > .03; if (!rainMesh.visible) return;
  const act = Math.floor(RAIN.length * ENV.rain); rainMesh.count = act;
  const step = Math.min(dt, .05);
  for (let i = 0; i < act; i++) { const r = RAIN[i]; r.y -= r.v * step; r.x += .7 * step;
    if (r.y < groundHeight(r.x, r.z)) { const gy = puddleD(r.x, r.z) < 0 ? PUDDLE.level : groundHeight(r.x, r.z);
      if (puddleD(r.x, r.z) < -.05) { if (Math.random() < .14) ripple(r.x, r.z, .55); } else if (i % 7 === 0) for (let k = 0; k < 2; k++) SPLASH.emit(r.x, gy + .03, r.z, rand(-.4, .4), rand(.5, 1), rand(-.4, .4), .012, .35);
      r.y = rand(6, 9); r.x = rand(-10, 10); r.z = rand(-9, 9); }
    _d.position.set(r.x, r.y, r.z); _d.rotation.set(0, 0, .065); _d.updateMatrix(); rainMesh.setMatrixAt(i, _d.matrix); }
  rainMesh.instanceMatrix.needsUpdate = true;
}
