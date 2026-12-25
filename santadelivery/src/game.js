/* ========== 光と空気 ========== */
const DURATION = 120, GRAV = 22, SPEED = 13, PENALTY = 50;
function buildLights() {
  // 金や赤い板に映り込む環境
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){float y=normalize(d).y;vec3 c=y>0.?mix(vec3(.45,.45,.75),vec3(.08,.12,.32),y):mix(vec3(.45,.45,.75),vec3(.2,.16,.24),-y*3.);gl_FragColor=vec4(c,1.);}' })));
  for (const [x, y, z, s, c] of [[8, 6, 10, 4, [7, 6, 5]], [-12, 3, 2, 3, [6, 3, 1.2]], [4, 1, -12, 2.5, [5, 2.4, .8]], [-3, 10, -6, 3, [2, 3, 6]]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) })); m.position.set(x, y, z); env.add(m); }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .02).texture; pm.dispose();
  for (const m of [MAT, MAT_FLAT]) m.envMapIntensity = .22;
  SM.envMapIntensity = .5;
  scene.add(new THREE.HemisphereLight(0x8496f0, 0x3a2b52, .72));
  const moon = new THREE.DirectionalLight(0xb4c6ff, 1.15);
  moon.castShadow = true; moon.shadow.mapSize.set(COARSE ? 1024 : 2048, COARSE ? 1024 : 2048);
  const c = moon.shadow.camera; c.left = c.bottom = -62; c.right = c.top = 62; c.near = 10; c.far = 220; moon.shadow.bias = -.0006; moon.shadow.normalBias = .5;
  scene.add(moon, moon.target);
  const warm = new THREE.PointLight(0xffc08a, 9, 14, 1.6); scene.add(warm);
  const rim = new THREE.DirectionalLight(0xffb48a, .3); rim.position.set(-.6, .25, -1); scene.add(rim);
  return { moon, warm };
}

/* ---------- 粒子 ---------- */
class Parts {
  constructor(n, additive) {
    this.n = n; this.i = 0; const g = new THREE.BufferGeometry();
    this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.s = new Float32Array(n); this.a = new Float32Array(n);
    this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.gr = new Float32Array(n); this.sz = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(this.a, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, vertexColors: true,
      vertexShader: 'attribute float size;attribute float alpha;varying vec3 vc;varying float va;void main(){vc=color;va=alpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=min(size*620./-mv.z,220.);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'varying vec3 vc;varying float va;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.2,d)*va;if(a<.01)discard;gl_FragColor=vec4(vc,a);}' });
    this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; scene.add(this.pts);
  }
  emit(x, y, z, vx, vy, vz, col, size, life, grav = 0) {
    const i = this.i; this.i = (i + 1) % this.n;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); _col.set(col); this.c.set([_col.r, _col.g, _col.b], i * 3);
    this.sz[i] = size; this.life[i] = this.max[i] = life; this.gr[i] = grav;
  }
  burst(x, y, z, n, cols, speed, size, life, grav = 6, up = 0) {
    for (let k = 0; k < n; k++) { const a = Math.random() * TAU, e = Math.random() * 2 - 1, r = Math.sqrt(1 - e * e), s = speed * (.4 + Math.random() * .6); this.emit(x, y, z, Math.cos(a) * r * s, e * s + up, Math.sin(a) * r * s, cols[k % cols.length], size * (.5 + Math.random()), life * (.6 + Math.random() * .6), grav); }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.a[i] = 0; this.s[i] = 0; continue; }
      this.life[i] -= dt; const k = i * 3; this.v[k + 1] -= this.gr[i] * dt;
      const d = 1 - dt * 1.2; this.v[k] *= d; this.v[k + 2] *= d;
      this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt;
      const t = clamp(this.life[i] / this.max[i], 0, 1); this.a[i] = Math.min(1, t * 2.2); this.s[i] = this.sz[i] * (.45 + .55 * t);
    }
    const a = this.pts.geometry.attributes; a.position.needsUpdate = a.color.needsUpdate = a.size.needsUpdate = a.alpha.needsUpdate = true;
  }
}
let sparks, puffs, snowMat;
function buildSnowfall() {
  const n = COARSE ? 1400 : 2600, p = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) p[i] = Math.random() * 90;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  snowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() } },
    vertexShader: 'uniform float t;uniform vec3 c;varying float f;void main(){vec3 p=position;p.y-=t*(2.2+fract(p.x*.37)*1.6);p.x+=sin(t*.8+p.z)*.9+t*.6;p=mod(p-c+45.,90.)-45.+c;vec4 mv=viewMatrix*vec4(p,1.);gl_PointSize=min((.07+fract(position.z*.71)*.08)*620./-mv.z,9.);f=smoothstep(2.,8.,-mv.z);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying float f;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.35,d)*.8*f;if(a<.02)discard;gl_FragColor=vec4(.95,.97,1.,a);}' });
  const s = new THREE.Points(g, snowMat); s.frustumCulled = false; scene.add(s);
}

/* ========== ソリ隊 ========== */
const ride = { s: 0, pos: new THREE.Vector3(), heading: 0, speed: SPEED, boost: 0, turb: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0, t: 0, bank: 0 };
const santaState = { mood: null, moodT: 0, armR: 0, jig: 0, jigV: 0, hatFly: 0 };
let sleigh, santa, team = [], reins = [], LIGHTS;
function buildTeam() {
  VELVET = null;
  sleigh = buildSleigh();
  santa = buildSanta(); santa.root.position.set(0, .66, -.3); sleigh.group.add(santa.root);
  // 目立つように鈴の帯
  sleigh.group.rotation.order = 'YXZ'; scene.add(sleigh.group);
  const slots = [[-.95, 5.0], [.95, 5.3], [-.95, 8.2], [.95, 8.5], [0, 11.6]];
  team = slots.map(([x, z], i) => { const r = buildReindeer(i === 4); r.off = { x, z }; r.ph = i * 1.1; r.group.rotation.order = 'YXZ'; r.group.scale.setScalar(.94); scene.add(r.group); return r; });
  reins = []; for (let i = 0; i < 6; i++) { const r = new Rein(); scene.add(r.m); reins.push(r); }
}
const _p = new THREE.Vector3(), _t = new THREE.Vector3();
const altitude = s => 16.5 + Math.sin(s * .012) * 1.8 + Math.sin(s * .031) * .7;
function sleighWorld(lx, ly, lz, out) { return out.set(lx, ly, lz).applyEuler(sleigh.group.rotation).add(sleigh.group.position); }
const _ha = new THREE.Vector3(), _hb = new THREE.Vector3();
function updateRide(dt, t) {
  ride.t += dt;
  ride.boost = Math.max(0, ride.boost - dt); ride.turb = Math.max(0, ride.turb - dt);
  const want = SPEED * (ride.boost > 0 ? 2.1 : 1);
  ride.speed += (want - ride.speed) * damp(ride.boost > 0 ? 7 : 2.2, dt);
  ride.s += ride.speed * dt;
  pathAt(ride.s, _p, _t);
  const head = Math.atan2(_t.x, _t.z); let dh = head - ride.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  ride.heading = head; ride.bank += (clamp(dh / Math.max(dt, .001) * -.7, -.3, .3) - ride.bank) * damp(3, dt);
  ride.pos.set(_p.x, altitude(ride.s), _p.z);
  // コミカルなばね揺れ
  const wob = ride.turb > 0 ? 9 : ride.boost > 0 ? 4 : .7;
  ride.rollV += (-ride.roll * 30 - ride.rollV * 2.6 + (Math.random() - .5) * wob * 14 + Math.sin(ride.t * 1.7) * .9) * dt; ride.roll += ride.rollV * dt;
  ride.pitchV += (-ride.pitch * 36 - ride.pitchV * 3 + (Math.random() - .5) * wob * 8 + (ride.boost > 0 ? -5 : 0)) * dt; ride.pitch += ride.pitchV * dt;
  const sg = sleigh.group; sg.position.copy(ride.pos); sg.position.y += Math.sin(ride.t * 2.4) * .16;
  sg.rotation.set(ride.pitch * .5, ride.heading, ride.bank + ride.roll * .5);
  // トナカイは同じ道を先行する
  const gal = ride.t * (ride.boost > 0 ? 17 : 9.5);
  for (const r of team) {
    pathAt(ride.s + r.off.z, _p, _t);
    const h = Math.atan2(_t.x, _t.z), ph = gal + r.ph;
    r.group.position.set(_p.x - _t.z * -r.off.x, altitude(ride.s + r.off.z) + .2 + r.off.z * .03 + Math.sin(ph) * .2, _p.z + _t.x * -r.off.x);
    r.group.rotation.set(Math.sin(ph + 1) * .09 - .04, h, ride.bank * .7);
    r.legs.forEach((l, i) => { const a = Math.sin(ph + (l.front ? 0 : 2.4) + (i % 2) * .45); l.hip.rotation.x = a * .75; l.knee.rotation.x = l.front ? Math.max(0, -Math.cos(ph + (i % 2) * .45)) * 1.3 : -Math.max(0, Math.cos(ph + 2.4 + (i % 2) * .45)) * 1.1; });
    r.head.rotation.x = Math.sin(ph + 2) * .09;
    r.group.updateMatrixWorld();
  }
  updateSanta(dt);
  // 手綱
  sg.updateMatrixWorld();
  const collar = (r, side, out) => out.set(side * .5, 1.55, .15).applyMatrix4(r.group.matrixWorld);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    sleighWorld(s * .34, 1.75, .55, _ha); collar(team[i], s, _hb); reins[i].set(_ha, _hb, .35 + Math.sin(ride.t * 7 + i) * .08);
    collar(team[i], s, _ha); collar(team[i + 2], s, _hb); reins[i + 2].set(_ha, _hb, .15);
    collar(team[i + 2], -s * .5, _ha); collar(team[4], s, _hb); reins[i + 4].set(_ha, _hb, .15);
  }
  LIGHTS.moon.position.set(ride.pos.x - 38, ride.pos.y + 68, ride.pos.z + 46); LIGHTS.moon.target.position.set(ride.pos.x, 4, ride.pos.z);
  sleighWorld(2.6, 4, -2.5, LIGHTS.warm.position);
  // 急加速の風切り
  if (ride.boost > 0) for (let i = 0; i < 4; i++) { const fx = Math.sin(ride.heading), fz = Math.cos(ride.heading), d = 14 + Math.random() * 22, w = (Math.random() - .5) * 26; sparks.emit(ride.pos.x + fx * d - fz * w, ride.pos.y - 6 + Math.random() * 14, ride.pos.z + fz * d + fx * w, -fx * 55, 0, -fz * 55, 0xbfd8ff, .42, .45); }
  // 鈴の光と足跡の星くず
  if (Math.random() < dt * (ride.boost > 0 ? 90 : 34)) { sleighWorld((Math.random() < .5 ? -1.1 : 1.1), 0, -2.4, _ha); sparks.emit(_ha.x, _ha.y, _ha.z, (Math.random() - .5), Math.random() * .6, (Math.random() - .5), Math.random() < .5 ? 0xffd97a : 0x9fd0ff, .22, .9, 1.5); }
}
function setMood(m, t) { santaState.mood = m; santaState.moodT = t; santaState.jigV += m === 'happy' ? 5 : m === 'sad' ? -3 : 2; }
function updateSanta(dt) {
  const S = santaState; S.moodT -= dt; if (S.moodT <= 0) S.mood = null;
  S.armR = Math.max(0, S.armR - dt * 4.5);
  S.jigV += (-S.jig * 70 - S.jigV * 5) * dt; S.jig += S.jigV * dt;
  const [aL, aR] = santa.arms, m = S.mood, t = ride.t;
  let lx = 0, rx = 0, lz = 0, rz = 0, hx = 0, hy = Math.sin(t * .7) * .25, bx = 0, sy = 1 + S.jig * .08;
  if (m === 'happy') { lx = rx = -2.2 + Math.sin(t * 22) * .25; lz = -.4; rz = .4; hx = -.2; sy += Math.abs(Math.sin(t * 13)) * .1; }
  else if (m === 'sad') { lx = rx = -1.5; lz = .65; rz = -.65; hx = .75; bx = .35; sy -= .12; hy = Math.sin(t * 9) * .22; }
  else if (m === 'panic') { lx = -2.4 + Math.sin(t * 31) * .7; rx = -2.4 + Math.cos(t * 27) * .7; bx = -.3; hy = Math.sin(t * 20) * .35; }
  if (S.armR > 0) { rx = -2.8 * S.armR + .5 * (1 - S.armR); rz = -.3; }
  const k = damp(16, dt);
  aL.rotation.x += (lx - aL.rotation.x) * k; aL.rotation.z += (lz - aL.rotation.z) * k; aR.rotation.x += (rx - aR.rotation.x) * (S.armR > 0 ? 1 : k); aR.rotation.z += (rz - aR.rotation.z) * k;
  santa.head.rotation.x += (hx - santa.head.rotation.x) * k; santa.head.rotation.y += (hy - santa.head.rotation.y) * k;
  santa.body.rotation.x += (bx - santa.body.rotation.x) * k; santa.body.rotation.z = -ride.roll * .7 + S.jig * .06;
  santa.body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
  santa.tip.rotation.x = -ride.speed * .02 + Math.sin(t * 8) * .14 + S.jig * .3; santa.tip.rotation.z = Math.sin(t * 5.3) * .2 - ride.roll;
  // 突風で帽子が飛んで戻ってくる
  if (S.hatFly > 0) { S.hatFly = Math.max(0, S.hatFly - dt); const u = 1 - S.hatFly / 2.4, q = Math.sin(u * Math.PI); santa.hat.position.set(Math.sin(u * TAU) * 1.6, .48 + q * 2.4, -.02 - q * 2.8); santa.hat.rotation.set(u * TAU * 3, u * TAU * 2, 0); if (!S.hatFly) { santa.hat.position.set(0, .48, -.02); santa.hat.rotation.set(0, 0, 0); S.jigV -= 4; tone(300, .15, 'sine', .2, 150); } }
  sleigh.pile.children.forEach((b, i) => { b.position.y += (([0, .02, -.02, .5, .56, .35, .95][i]) + Math.abs(Math.sin(t * 9 + i * 1.7)) * (ride.boost > 0 || ride.turb > 0 ? .32 : .05) - b.position.y) * damp(14, dt); });
}

/* ========== 照準 ========== */
const aim = { yaw: 0, pitch: -.4, sens: store.get('sdc_sens', 1), lock: null, grade: null, err: new THREE.Vector3(), point: new THREE.Vector3(), shake: 0, cool: 0, held: false };
function look(dx, dy) { aim.yaw = clamp(aim.yaw - dx * aim.sens, -2.7, 2.7); aim.pitch = clamp(aim.pitch - dy * aim.sens, -1.05, .12); }
const camDir = new THREE.Vector3();
function updateCamera(dt) {
  const vy = ride.heading + aim.yaw, fx = Math.sin(vy), fz = Math.cos(vy), tall = camera.aspect < .8, side = tall ? 2.3 : 4.3, back = tall ? 10 : 9.2;
  camera.position.set(ride.pos.x - fx * back - fz * side, ride.pos.y + (tall ? 8.8 : 6.9) + (aim.pitch + .4) * -3.5, ride.pos.z - fz * back + fx * side);
  aim.shake = Math.max(0, aim.shake - dt * 2.4);
  const sh = aim.shake * aim.shake * .5 + (ride.boost > 0 ? .12 : 0);
  camera.position.x += (Math.random() - .5) * sh; camera.position.y += (Math.random() - .5) * sh;
  camera.rotation.set(aim.pitch + (Math.random() - .5) * sh * .02, vy + Math.PI, ride.bank * .22 + (Math.random() - .5) * sh * .03, 'YXZ');
  const base = camera.aspect < .8 ? 82 : camera.aspect < 1.3 ? 70 : 60, fov = base + (ride.boost > 0 ? 14 : 0);
  if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * damp(5, dt); camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  camera.getWorldDirection(camDir);
}
function surfaceAt(x, y, z) {
  if (y <= 0) return true;
  const l = hgAt(x, z); if (!l) return false;
  for (const h of l) {
    if (h.cyl) { if (y < h.h && Math.hypot(x - h.x, z - h.z) < h.r) return true; continue; }
    const [lx, lz] = W2L(h, x, z); if (Math.abs(lx) < h.hw && Math.abs(lz) < h.hd && y < roofY(h, lx, lz)) return true;
  }
  return false;
}
function updateLock() {
  const cp = camera.position, lockA = COARSE ? .095 : .07;
  let best = null, bs = 1e9, ba = 0;
  for (const c of chimneys) {
    if (c.done || c.pending > 0) continue;
    const dx = c.x - cp.x, dz = c.z - cp.z; if (dx * dx + dz * dz > 75 * 75) continue;
    const dy = c.top - cp.y, d = Math.hypot(dx, dy, dz), a = Math.acos(clamp((dx * camDir.x + dy * camDir.y + dz * camDir.z) / d, -1, 1));
    const lim = lockA * clamp(26 / d, .75, 1.35), score = a / lim * (c.target ? 1 : 1.4);
    if (a < lim && score < bs) { bs = score; best = c; ba = a / lim; }
  }
  aim.lock = best; aim.grade = best ? (ba < .42 ? 'perfect' : ba < .8 ? 'nice' : 'graze') : null;
  if (best) {
    aim.point.set(best.x, best.top, best.z);
    // ずれた向き（照準が通っている側）
    const d = _p.copy(aim.point).sub(cp).length(); aim.err.copy(camDir).multiplyScalar(d).add(cp).sub(aim.point); aim.err.y = 0; if (aim.err.lengthSq() < .01) aim.err.set(1, 0, 0); aim.err.normalize();
  } else {
    let d = 10; for (; d < 80; d += .9) { if (surfaceAt(cp.x + camDir.x * d, cp.y + camDir.y * d, cp.z + camDir.z * d)) break; }
    aim.point.copy(camDir).multiplyScalar(d).add(cp); aim.point.y = Math.max(.2, aim.point.y);
  }
}

/* ========== プレゼント ========== */
const gifts = [];
const GIFT_COLS = [[0x39b54a, 0xffe24a], [0xf28a1e, 0x2e63d8], [0x2e63d8, 0xffffff], [0xd83a8f, 0xffe9a0], [0xffd23f, 0xd9263c], [0x22b8b0, 0xffffff], [0xe3262b, 0xffffff]];
function throwGift() {
  if (G.state !== 'play' || aim.cool > 0) return;
  aim.cool = .2; santaState.armR = 1;
  const s = sleighWorld(.95, 2.5, .1, new THREE.Vector3());
  const T = aim.point.clone(), c = aim.lock, grade = aim.grade;
  if (c) {
    if (grade === 'nice') { T.addScaledVector(aim.err, c.half * .28); T.x += (Math.random() - .5) * .3; T.z += (Math.random() - .5) * .3; }
    else if (grade === 'graze') { T.addScaledVector(aim.err, c.half * (.75 + Math.random() * .75)); }
    c.pending = (c.pending || 0) + 1;
  }
  if (ride.turb > 0 || ride.boost > 0) { const j = c ? .28 : 1.2; T.x += (Math.random() - .5) * j; T.z += (Math.random() - .5) * j; }
  const d = s.distanceTo(T), tau = clamp(d / 34, .62, 1.6);
  const v = new THREE.Vector3((T.x - s.x) / tau, (T.y - s.y + .5 * GRAV * tau * tau) / tau, (T.z - s.z) / tau);
  const col = GIFT_COLS[Math.floor(Math.random() * GIFT_COLS.length)], m = giftMesh(col[0], col[1], .78);
  m.castShadow = false; m.position.copy(s); scene.add(m);
  gifts.push({ m, v, w: new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6), t: 0, missed: false, rim: false, bounces: 0, c, grade, from: s.clone(), trail: col[1] });
  G.throws++; SFX.throw();
}
function miss(g, why) {
  if (g.missed) return;
  g.missed = true; release(g);
  if (G.combo >= 2) feed(`コンボ終了… (${G.combo})`);
  G.combo = 0; G.misses++;
  setMood('sad', 1.1);
  if (G.clock - G.lastSad > 1.6) { G.lastSad = G.clock; SFX.sad(); }
  // 外したプレゼントは1個につき減点（制限時間内だけ）
  if (G.state === 'play') {
    G.score -= PENALTY; G.dropped++;
    popup(g.m.position, `${why} −${PENALTY}`, 'minus');
    const sc = $('score'); sc.classList.remove('hurt'); void sc.offsetWidth; sc.classList.add('hurt');
  } else popup(g.m.position, why);
  if (G.clock - G.lastGlum > .9) { G.lastGlum = G.clock; popup(sleighWorld(0, 4.1, -.3, new THREE.Vector3()), ['ガーン…', '(´;ω;`)', 'トホホ…', 'ノォォ！'][Math.floor(Math.random() * 4)]); puffs.burst(..._hb.copy(sleighWorld(0, 3.2, -.3, _ha)).toArray(), 10, [0x6fb6ff, 0xaad4ff], 2.6, .3, .7, 9, 2); }
}
function release(g) { if (g.c) { g.c.pending--; g.c = null; } }
function removeGift(i) { const g = gifts[i]; release(g); scene.remove(g.m); gifts.splice(i, 1); }
function updateGifts(dt) {
  for (let i = gifts.length - 1; i >= 0; i--) {
    const g = gifts[i], p = g.m.position; g.t += dt;
    const n = Math.ceil(dt / (1 / 120)), h = dt / n; let gone = false;
    for (let k = 0; k < n && !gone; k++) gone = stepGift(g, h);
    g.m.rotation.x += g.w.x * dt; g.m.rotation.y += g.w.y * dt; g.m.rotation.z += g.w.z * dt;
    if (!g.missed && Math.random() < dt * 45) sparks.emit(p.x, p.y, p.z, 0, 0, 0, g.trail, .3, .35);
    if (gone || g.t > 5 || (g.bounces > 0 && g.restT > 1.4)) { if (!gone && !g.missed && !g.dup) miss(g, 'はずれ'); if (!gone) puffs.burst(p.x, p.y, p.z, 6, [0xffffff], 2, .5, .5, 2); removeGift(i); continue; }
    if (g.bounces > 0) { g.restT = (g.restT || 0) + dt; if (g.restT > 1) g.m.scale.setScalar(.78 * clamp((1.4 - g.restT) / .4, .01, 1)); }
  }
}
function bounce(g, nx, ny, nz, rest) {
  const v = g.v, d = v.x * nx + v.y * ny + v.z * nz; if (d >= 0) return;
  v.x -= (1 + rest) * d * nx; v.y -= (1 + rest) * d * ny; v.z -= (1 + rest) * d * nz;
  g.w.set(Math.random() * 26 - 13, Math.random() * 26 - 13, Math.random() * 26 - 13); g.bounces++;
}
function stepGift(g, dt) {
  const p = g.m.position, v = g.v, px = p.x, py = p.y, pz = p.z;
  v.y -= GRAV * dt; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
  const l = hgAt(p.x, p.z);
  if (l) for (const h of l) {
    if (h.cyl) { const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz); if (p.y < h.h && d < h.r) { bounce(g, dx / d, .15, dz / d, .6); p.x = h.x + dx / d * h.r; p.z = h.z + dz / d * h.r; miss(g, 'ポヨン！'); SFX.boing(); } continue; }
    const c = h.ch;
    if (c && Math.abs(p.x - c.x) < 2.2 && Math.abs(p.z - c.z) < 2.2) {
      const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), lx = (p.x - c.x) * cs - (p.z - c.z) * sn, lz = (p.x - c.x) * sn + (p.z - c.z) * cs;
      if (py >= c.top && p.y < c.top && v.y < 0) {
        if (Math.abs(lx) < c.half && Math.abs(lz) < c.half) { enter(g, c); return true; }
        if (Math.abs(lx) < c.outer + .3 && Math.abs(lz) < c.outer + .3) {
          // ふちに当たって跳ねる（そのまま入ればラッキー）
          p.y = c.top; v.y = Math.abs(v.y) * .32 + 2; const inward = Math.random() < .34 ? -1 : 1;
          if (inward < 0) { const t = 2 * v.y / GRAV; v.x = (c.x - p.x) / t; v.z = (c.z - p.z) / t; } else { v.x = v.x * .35 + (p.x - c.x) * 4; v.z = v.z * .35 + (p.z - c.z) * 4; }
          g.rim = true; g.bounces++; g.restT = 0; SFX.boing(); popup(p, 'カツン！'); return false;
        }
      } else if (p.y < c.top - .1 && p.y > h.wallH + h.roofH * .3 && Math.abs(lx) < c.outer && Math.abs(lz) < c.outer) {
        const ax = Math.abs(lx) > Math.abs(lz), s = Math.sign(ax ? lx : lz); bounce(g, ax ? s * cs : s * sn, .2, ax ? -s * sn : s * cs, .5); p.x = px; p.z = pz; miss(g, 'ゴツン！'); SFX.boing();
      }
    }
    const [lx, lz] = W2L(h, p.x, p.z);
    if (Math.abs(lx) < h.hw + .4 && Math.abs(lz) < h.hd + .4) {
      const sy = roofY(h, lx, lz) + .45;
      if (p.y < sy) {
        const [ox, oz] = W2L(h, px, pz), cs = Math.cos(h.yaw), sn = Math.sin(h.yaw);
        if (py >= roofY(h, ox, oz) + .2) {
          const inSlope = h.alongX ? Math.abs(lz) < h.hd + .4 : Math.abs(lx) < h.hw + .4;
          let nlx = 0, nlz = 0; const half = h.alongX ? h.hd + .5 : h.hw + .5;
          if (inSlope) { if (h.alongX) nlz = Math.sign(lz) * h.roofH; else nlx = Math.sign(lx) * h.roofH; }
          const len = Math.hypot(nlx, half, nlz);
          bounce(g, (nlx * cs + nlz * sn) / len, half / len, (-nlx * sn + nlz * cs) / len, .72);
          p.y = sy; v.y += g.bounces < 3 ? 3.5 : 0; v.x += (Math.random() - .5) * 5; v.z += (Math.random() - .5) * 5;
          puffs.burst(p.x, p.y, p.z, 12, [0xffffff, 0xdce8ff], 4, .6, .7, 7, 2);
          if (!g.dup) miss(g, 'ボヨーン！'); if (g.bounces < 4) SFX.boing();
        } else {
          const ax = Math.abs(ox) / h.hw > Math.abs(oz) / h.hd, s = Math.sign(ax ? ox : oz);
          bounce(g, ax ? s * cs : s * sn, 0, ax ? -s * sn : s * cs, .55); p.x = px; p.z = pz;
          if (!g.dup) miss(g, 'ベチッ！'); if (g.bounces < 4) SFX.boing();
        }
      }
    }
  }
  if (p.y < .4) {
    p.y = .4; puffs.burst(p.x, .5, p.z, 14, [0xffffff, 0xcfdcff], 3.5, .7, .8, 6, 2.5);
    if (!g.dup) miss(g, 'ズボッ'); SFX.poof(); v.y = Math.abs(v.y) * .3; v.x *= .5; v.z *= .5; g.bounces++; if (g.bounces > 2) return true;
  }
  return false;
}
function enter(g, c) {
  const at = new THREE.Vector3(c.x, c.top + .4, c.z);
  puffs.burst(c.x, c.top, c.z, 8, [0x6a6478, 0x9a93a8], 2, .7, .8, -1.5, 2);
  if (c.done) { release(g); if (!g.missed) { G.throws--; popup(at, '配達済み！'); } return; }
  if (g.missed) return;
  if (G.state !== 'play') { release(g); return; } // 時間切れ後は点を動かさない
  release(g); c.done = true; c.used = G.clock;
  const lucky = g.rim, perfect = g.grade === 'perfect' && !lucky;
  G.deliv++; G.combo++; G.hits++; G.maxCombo = Math.max(G.maxCombo, G.combo); if (perfect) G.perfect++;
  const mult = Math.min(5, 1 + Math.floor(G.combo / 3) * .5);
  const dist = g.from.distanceTo(at);
  let pts = 100 * mult + (perfect ? 100 : g.grade === 'nice' ? 40 : 0) + (lucky ? 60 : 0) + (c.target ? 80 : 0) + Math.floor(Math.max(0, dist - 28)) * 2;
  if (G.golden > 0) pts *= 2;
  pts = Math.round(pts); G.score += pts;
  if (c.target) { G.targetHit++; countTarget(c); }
  banner('DELIVERY SUCCESS!', (perfect ? '★ PERFECT ★' : lucky ? 'ラッキー！' : g.grade === 'nice' ? 'NICE!' : 'お見事') + (G.combo > 1 ? `　${G.combo} COMBO ×${mult}` : ''));
  popup(at, '+' + pts); feed(c.target ? '🎁 お届け先に配達！' : '🎁 ボーナス配達！');
  sparks.burst(c.x, c.top + .3, c.z, perfect ? 90 : 55, [0xffd23f, 0xff4d6a, 0x4ae08a, 0x5ac8ff, 0xffffff], 9, .55, 1.3, 7, 7);
  for (let k = 0; k < 26; k++) sparks.emit(c.x + (Math.random() - .5), c.top + Math.random() * 2, c.z + (Math.random() - .5), 0, 3 + Math.random() * 9, 0, 0xffe39a, .5, .9, 0);
  lightUp(c.house);
  setMood('happy', 1.1); SFX.success(G.combo);
  if (perfect) flash(.7);
  if (G.combo % 5 === 0) { fireworks(3 + Math.min(4, G.combo / 5)); SFX.firework(); SFX.hoho(); flash(1); say(`${G.combo}コンボ！ 花火だ！`); }
}
const litMeshes = [];
function lightUp(h) {
  const a = new Acc(); eaveLights(a, h, true);
  for (const s of [-1, 1]) { const [x, z] = L2W(h, 0, s * (h.hd + .12)); a.box(0xffe2a0, x, 1.8, z, h.hw * 1.6, 1.5, .03, h.yaw); }
  const m = a.mesh(GLOW_HI, false, false); scene.add(m); litMeshes.push(m);
}
function fireworks(n) {
  for (let i = 0; i < n; i++) {
    const d = 45 + Math.random() * 35, a = ride.heading + aim.yaw + (Math.random() - .5) * 1.1;
    fx.push({ t: i * .22, run() { const x = ride.pos.x + Math.sin(a) * d, z = ride.pos.z + Math.cos(a) * d, y = ride.pos.y - 2 + Math.random() * 12, col = [0xff4d6a, 0xffd23f, 0x4ae08a, 0x5ac8ff, 0xd58bff][Math.floor(Math.random() * 5)]; sparks.burst(x, y, z, 110, [col, col, 0xffffff], 17, 1.1, 1.5, 6); } });
  }
}
const fx = [];
function updateFx(dt) { for (let i = fx.length - 1; i >= 0; i--) { fx[i].t -= dt; if (fx[i].t <= 0) { fx[i].run(); fx.splice(i, 1); } } }

/* ---------- お届け先の目印 ---------- */
let markers = [];
function iconTex(bg, draw) { const [c, g] = mkCanvas(128, 128); g.fillStyle = bg; g.beginPath(); g.arc(64, 54, 46, 0, TAU); g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff6e2'; g.stroke(); g.beginPath(); g.moveTo(48, 98); g.lineTo(64, 122); g.lineTo(80, 98); g.fillStyle = '#fff6e2'; g.fill(); draw(g); return canvasTex(c); }
function buildMarkers() {
  const tex = iconTex('#e3283a', g => { g.fillStyle = '#ffd23f'; g.fillRect(38, 46, 52, 36); g.fillRect(34, 36, 60, 14); g.fillStyle = '#fff'; g.fillRect(59, 36, 10, 46); g.lineWidth = 7; g.strokeStyle = '#fff'; g.beginPath(); g.arc(54, 30, 8, 0, TAU); g.stroke(); g.beginPath(); g.arc(74, 30, 8, 0, TAU); g.stroke(); });
  const beamGeo = new THREE.CylinderGeometry(.55, .95, 9, 12, 1, true);
  { const p = beamGeo.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = p.getY(i) < 0 ? .5 : 0; col.set([k, k * .72, k * .25], i * 3); } beamGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const sm = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false });
  markers = chimneys.filter(c => c.target).map(c => {
    const s = new THREE.Sprite(sm); s.scale.setScalar(2.4); s.renderOrder = 10;
    const b = new THREE.Mesh(beamGeo, beamMat); b.position.set(c.x, c.top + 4.5, c.z); scene.add(s, b);
    // 巡回路上の位置（通り過ぎ判定用）
    let bs = 0, bd = 1e9; const v = new THREE.Vector3(); for (let q = 0; q < PATH.len; q += 3) { pathAt(q, v); const d = (v.x - c.x) ** 2 + (v.z - c.z) ** 2; if (d < bd) { bd = d; bs = q; } }
    c.s = bs; return { c, s, b };
  });
}
function countTarget(c) { if (!c.counted) { c.counted = true; G.targetSeen++; } }
function updateMarkers() {
  for (const { c, s, b } of markers) {
    const d = Math.hypot(c.x - ride.pos.x, c.z - ride.pos.z), vis = !c.done && d < 150;
    s.visible = b.visible = vis;
    if (vis) { s.position.set(c.x, c.top + 3.2 + Math.sin(G.clock * 3 + c.x) * .35, c.z); s.scale.setScalar(clamp(d / 16, 1.5, 4.2) * (aim.lock === c ? 1.25 : 1)); }
    // ソリが12m通り過ぎたら「お届け先」に数える
    if (G.state === 'play' && !c.counted && ride.s > c.s + 12) countTarget(c);
  }
}

/* ---------- 照準の先の目安 ---------- */
let reticle;
function buildReticle() {
  reticle = new THREE.Mesh(new THREE.TorusGeometry(1.35, .11, 6, 36), new THREE.MeshBasicMaterial({ color: 0x66ff9c, depthTest: false, transparent: true }));
  reticle.rotation.x = -Math.PI / 2; reticle.renderOrder = 9; reticle.visible = false; scene.add(reticle);
}

/* ========== カオスな出来事 ========== */
const storm = [];
let penguin = null;
function eventBoost() { ride.boost = 3.2; aim.shake = 1.4; SFX.dash(); setMood('panic', 3.2); alertMsg('🦌 トナカイ暴走！ 急加速！！'); }
function eventTurb() { ride.turb = 3; aim.shake = 1; santaState.hatFly = 2.4; setMood('panic', 2.2); noise(2, .24, 300, 'bandpass', 0, 1, 900); alertMsg('💨 突風！ サンタの帽子が！'); }
function eventStorm() {
  alertMsg('🎁 プレゼント大暴走！'); SFX.dash();
  const dir = Math.random() < .5 ? 1 : -1, vy = ride.heading + aim.yaw, fwd = new THREE.Vector3(Math.sin(vy), 0, Math.cos(vy)), rt = new THREE.Vector3(-fwd.z, 0, fwd.x);
  for (let i = 0; i < 70; i++) {
    const col = GIFT_COLS[i % GIFT_COLS.length], m = giftMesh(col[0], col[1], .5 + Math.random() * .8); m.castShadow = false;
    const d = 13 + Math.random() * 24;
    const rel = fwd.clone().multiplyScalar(d).addScaledVector(rt, -dir * (d * 1.2 + Math.random() * 30)); rel.y = -2 - Math.random() * 11;
    m.position.copy(ride.pos).add(rel); scene.add(m);
    storm.push({ m, rel, v: rt.clone().multiplyScalar(dir * (26 + Math.random() * 18)).setY(Math.random() * 6 - 1), t: 3.2 });
  }
}
function eventGolden() { G.golden = 10; alertMsg('✨ ゴールデンタイム！ 得点2倍'); jingle(.3); jingle(.3, .25); jingle(.3, .5); }
function eventPenguin() {
  alertMsg('🐧 謎の配達ペンギンが通過中…');
  if (penguin) scene.remove(penguin.g);
  const g = new THREE.Group(), a = new Acc();
  a.sph(0x23293f, 0, 0, 0, 1.2, 1.5, 1.1, false); a.sph(0xf5f7ff, 0, -.12, .52, .88, 1.14, .66, false);
  a.sph(0x14141c, -.34, .72, 1.02, .13); a.sph(0x14141c, .34, .72, 1.02, .13); a.cone(0xffa32a, 0, .42, 1.22, .3, .5);
  a.put(new THREE.TorusGeometry(.86, .2, 8, 22), 0xe3283a, 0, .2, 0, 1.12, 1.12, 1.12, 0, Math.PI / 2);
  for (const s of [-1, 1]) a.sph(0xffa32a, s * .55, -1.5, .35, .42, .18, .6);
  a.cyl(0xc9ced8, 0, -.2, -1.35, .42, 2.2, 12); a.cone(0xe3283a, 0, 1.25, -1.35, .44, .7);
  g.add(a.mesh(SM));
  const wing = new THREE.Group(); wing.position.set(1.05, .2, 0); const w = new Acc(); w.add(capsule([0, 0, 0], [.8, .7, 0], .2, 0x23293f, .1)); wing.add(w.mesh(SM)); g.add(wing);
  g.scale.setScalar(1.25); scene.add(g);
  penguin = { g, wing, t: 0 };
}
function updateEvents(dt) {
  for (let i = storm.length - 1; i >= 0; i--) { const s = storm[i]; s.t -= dt; s.rel.addScaledVector(s.v, dt); s.v.y -= 2 * dt; s.m.position.copy(ride.pos).add(s.rel); s.m.rotation.x += dt * 7; s.m.rotation.y += dt * 5; if (s.t <= 0) { scene.remove(s.m); storm.splice(i, 1); } }
  if (penguin) {
    const p = penguin; p.t += dt; const u = p.t / 5.5, vy = ride.heading + aim.yaw, fx_ = Math.sin(vy), fz = Math.cos(vy), side = (u - .5) * 46;
    p.g.position.set(ride.pos.x + fx_ * 13 - fz * side, ride.pos.y + 3.2 + Math.sin(u * 14) * 1.1, ride.pos.z + fz * 13 + fx_ * side);
    p.g.rotation.set(0, vy + Math.PI - .5, Math.sin(p.t * 4) * .2); p.wing.rotation.z = Math.sin(p.t * 16) * .8;
    if (Math.random() < dt * 60) sparks.emit(p.g.position.x + fz * 1.9, p.g.position.y - 1.6, p.g.position.z - fx_ * 1.9, 0, -5, 0, 0xffb03a, .9, .5);
    if (u > 1) { scene.remove(p.g); penguin = null; }
  }
  G.golden = Math.max(0, G.golden - dt);
  if (G.state === 'play' && G.time < DURATION - 9 && G.time > 6) {
    G.nextEvent -= dt;
    if (G.nextEvent <= 0) { const ev = G.events.shift(); G.events.push(ev); ev(); G.nextEvent = 13 + Math.random() * 4; }
  }
}
function updateScenery(dt, t) {
  for (const h of clockHands) {
    if (h.spin) h.spin.rotation.y += dt * 1.4;
    else if (h.sky) h.sky.position.copy(camera.position);
    else h.piv.rotation.z = h.key === 'm' ? -t * .3 : -t * .025 - 5.2;
  }
  skyMat.uniforms.t.value = t;
  if (giantSnowman) giantSnowman.arm.rotation.z = Math.sin(t * 2.4) * .38;
  snowMat.uniforms.t.value = t; snowMat.uniforms.c.value.copy(camera.position);
}
