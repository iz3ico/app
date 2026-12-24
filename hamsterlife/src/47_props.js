/* ================= 回し車と、床のひまわりの種 ================= */
const PORTRAIT = innerWidth < innerHeight;
const WHEEL = { x: PORTRAIT ? -4.6 : -7.4, z: PORTRAIT ? -5.0 : -3.6, R: 1.62, floor: .17, cy: 1.79, angle: 0, v: 0, drive: 0, swing: 0, rider: null };
const nearWheel = (x, z) => Math.abs(x - WHEEL.x) < 3.2 && Math.abs(z - WHEEL.z) < 2.7;
function toyMat(c, fade = 1) {
  return new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.LinearSRGBColorSpace) }, uFogA: { value: 0 } },
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 c; varying vec3 vN; void main(){ vec3 n = normalize(vN); float l = .86 + .14 * n.y + .05 * n.z;
      gl_FragColor = vec4(min(c * l + .10 * pow(max(dot(n, normalize(vec3(.3, .75, .6))), 0.), 14.), 1.), 1.); }` });
}
const wheelRoot = new THREE.Group(), wheelSpin = new THREE.Group();
(() => {
  const R = WHEEL.R, wood = toyMat([238, 211, 178]), pink = toyMat([247, 196, 188]), mint = toyMat([196, 226, 214]);
  wheelRoot.position.set(WHEEL.x, 0, WHEEL.z); wheelSpin.position.y = WHEEL.cy; wheelRoot.add(wheelSpin);
  const bar = (a, b, r, mat, to = wheelRoot) => {
    const d = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 12), mat);
    m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); to.add(m);
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const z of [-.86, .86]) { const t = new THREE.Mesh(new THREE.TorusGeometry(R + .05, .07, 12, 96), pink); t.position.z = z; wheelSpin.add(t); }
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, x = Math.cos(a) * (R + .06), y = Math.sin(a) * (R + .06); bar(V(x, y, -.86), V(x, y, .86), .034, i % 10 ? wood : mint, wheelSpin); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; bar(V(0, 0, -.90), V(Math.cos(a) * R, Math.sin(a) * R, -.90), .042, mint, wheelSpin); }
  bar(V(0, 0, -1.12), V(0, 0, -.80), .15, pink, wheelSpin);
  for (const s of [-1, 1]) { bar(V(0, WHEEL.cy, -1.08), V(s * 1.05, .06, -1.16), .085, wood); }
  bar(V(-1.35, .06, -1.16), V(1.35, .06, -1.16), .085, wood);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vU; void main(){ vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vU; void main(){ float d = length(vU * vec2(1.05, 1.25)); gl_FragColor = vec4(.50, .43, .41, .17 * (1. - smoothstep(.2, 1., d))); }` }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .004; shadow.renderOrder = -1; wheelRoot.add(shadow);
  scene.add(wheelRoot);
})();

const SEEDS = Array.from({ length: 16 }, () => ({ on: false, x: 0, z: 0, y: 0, vy: 0, yaw: rand(6.28), owner: null, back: 0 }));
const seedInst = new THREE.InstancedMesh(seedGeo, seedMat, SEEDS.length); seedInst.frustumCulled = false; scene.add(seedInst);
function placeSeed(q, drop, far = 0) {
  for (let i = 0; i < 30; i++) {
    const a = rand(Math.PI * 2), d = 1.5 + Math.sqrt(Math.random()) * 5, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (Math.abs(x) < far || nearWheel(x, z) || flock.some(o => Math.hypot(o.x - x, o.z - z) < 1.3 * o.size)) continue;
    q.x = x; q.z = z; q.on = true; q.owner = null; q.y = drop ? rand(3, 7) : 0; q.vy = 0; return;
  }
  q.back = 3;
}
function takeSeed(q) { q.on = false; q.owner = null; q.back = rand(25, 60); }
function dropSeeds(n) { for (const q of SEEDS) if (!q.on && n > 0) { placeSeed(q, true); n--; } }
function nearSeed(s) {
  let best = null, bd = 1e9;
  for (const q of SEEDS) if (q.on && !q.owner && q.y < .1) { const d = Math.hypot(q.x - s.x, q.z - s.z); if (d < bd) { bd = d; best = q; } }
  return best;
}
const _sm = new THREE.Matrix4(), _sq = new THREE.Quaternion(), _se = new THREE.Euler(), _ss = new THREE.Vector3(), _sv = new THREE.Vector3();
function updateProps(dt) {
  WHEEL.v = damp(WHEEL.v, WHEEL.drive, WHEEL.drive ? 3 : 1.1, dt); WHEEL.angle -= WHEEL.v * dt;
  wheelSpin.rotation.z = WHEEL.angle + WHEEL.swing;
  if (Math.abs(WHEEL.v) > .4 && (WHEEL.tick = (WHEEL.tick || 0) + Math.abs(WHEEL.v) * dt) > .55) { WHEEL.tick = 0; if (WHEEL.rider) voice(WHEEL.rider, 'wheel', 1); } WHEEL.drive = 0; WHEEL.swing = 0;
  SEEDS.forEach((q, i) => {
    if (!q.on && i < 10 && (q.back -= dt) <= 0) placeSeed(q, true);
    if (q.on && q.y > 0) { q.vy -= 12 * dt; q.y += q.vy * dt; if (q.y <= 0) { q.y = 0; q.vy = q.vy < -3 ? -q.vy * .28 : 0; if (q.vy) q.y = .001; } }
    _se.set(-Math.PI / 2 + q.y * 1.7, q.yaw, 0, 'YXZ');
    seedInst.setMatrixAt(i, _sm.compose(_sv.set(q.x, q.y + .055, q.z), _sq.setFromEuler(_se), _ss.setScalar(q.on ? 1.25 : 0)));
  });
  seedInst.instanceMatrix.needsUpdate = true;
}
