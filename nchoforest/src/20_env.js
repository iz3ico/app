/* ---------- 空（高い樹冠と、そのすきまの明るさ） ---------- */
const SKY_U = { sun: U.sun, top: { value: new THREE.Color(0x3d5a3c) }, mid: { value: new THREE.Color(0xa9bd96) }, low: { value: new THREE.Color(0x8c9a78) }, glow: { value: new THREE.Color(0xffe6b0) }, gap: { value: 1 } };
let hemiLight, sunLight, fillLight, skyScene;
function buildSky() {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: SKY_U,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 sun, top, mid, low, glow; uniform float gap; varying vec3 d; ${GLSL_NOISE}
    void main(){ vec3 n=normalize(d); float y=n.y;
      vec3 c=mix(low, mid, smoothstep(-.05,.22,y)); c=mix(c, top, smoothstep(.2,.75,y));
      float s=max(dot(n,sun),0.); c+=glow*(pow(s,5.)*.45+pow(s,60.)*1.2)*gap;
      float leaf=n3(n*vec3(9.,13.,9.))*.6+n3(n*vec3(23.,31.,23.))*.4;
      c+=glow*smoothstep(.63,.83,leaf)*smoothstep(.06,.4,y)*.55*gap;
      c*=1.-smoothstep(.55,.3,leaf)*.22*smoothstep(.05,.3,y);
      gl_FragColor=vec4(c,1.); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 20), mat); sky.frustumCulled = false; scene.add(sky);
  skyScene = new THREE.Scene(); skyScene.add(new THREE.Mesh(sky.geometry, mat));
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(skyScene, .04, .1, 200).texture; pm.dispose();
}
function buildLights() {
  hemiLight = new THREE.HemisphereLight(0xd6e4d0, 0x54472e, 1.0); scene.add(hemiLight);
  sunLight = new THREE.DirectionalLight(0xffe2b4, 2.4);
  const s = sunLight.shadow; sunLight.castShadow = true; s.mapSize.set(Q.shadow, Q.shadow);
  Object.assign(s.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 2, far: 50 }); s.bias = -.0006; s.normalBias = .05; s.radius = 5;
  scene.add(sunLight); sunLight.position.copy(U.sun.value).multiplyScalar(24);
  fillLight = new THREE.DirectionalLight(0xdfe8ff, .5); fillLight.position.set(-6, 5, 7); scene.add(fillLight);
}

/* ---------- 地面：湿った土 ---------- */
let groundMat;
function buildGround() {
  const N = MOBILE ? 170 : 240, S = 64;
  const g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-PI / 2);
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (S / 2), v = p.getZ(i) / (S / 2);
    const x = Math.sign(u) * Math.pow(Math.abs(u), 1.8) * S / 2, z = Math.sign(v) * Math.pow(Math.abs(v), 1.8) * S / 2;
    p.setXYZ(i, x, groundHeight(x, z), z);
    const n = fbm(x * .9 + 5, z * .9), soft = softAt(x, z), d = puddleD(x, z);
    let c = [lerp(.55, 1.05, n), lerp(.54, 1.0, n), lerp(.50, .9, n)];
    if (soft > 0) c = c.map((q, k) => lerp(q, [.60, .46, .36][k], soft));       // やわらかい黒土
    if (d < .3) { const t = 1 - smooth(-.05, .3, d); c = c.map((q, k) => lerp(q, [.36, .33, .27][k], t)); }
    col.push(...c);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3.1, p.getZ(i) / 3.1);
  groundMat = new THREE.MeshStandardMaterial({ map: ASSET.soil_c, normalMap: ASSET.soil_n, normalScale: new THREE.Vector2(1.3, 1.3), vertexColors: true, roughness: .95, envMapIntensity: .45 });
  patchMat(groundMat, { moss: .34, wetting: 1, spot: .7 });
  mesh(g, groundMat, 0, 0, 0, { cast: false });
}

/* ---------- ぶつかるもの（円） ---------- */
const OBSTACLES = [];
const blocked = (x, z, r = 0) => OBSTACLES.some(o => Math.hypot(x - o.x, z - o.z) < o.r + r);

/* ---------- 大木と根 ---------- */
let barkMat;
function trunkGeo(r, h, seed, flare = .7, seg = 72, rows = 40) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, y = Math.pow(t, 1.5) * h;
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * TAU, buttress = Math.pow(Math.max(0, Math.sin(a * 5 + seed)), 3) + .5 * Math.pow(Math.max(0, Math.sin(a * 9 + seed * 2)), 4);
      const ridge = (vnoise(i % seg * .55 + seed, y * .5) - .5) * .11 + (vnoise(i % seg * 1.7, y * 1.6 + seed) - .5) * .045;
      const k = r * (1 - t * .25 + ridge) * (1 + flare * Math.exp(-y * 1.3) * (.35 + buttress));
      pos.push(Math.cos(a) * k, y - .25, Math.sin(a) * k); uv.push(i / seg * Math.max(1, Math.round(r * 2.4)), y / 2.6);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return geoFrom(pos, idx, { uv: [uv, 2] });
}
/* 地面からうねって顔を出す根 */
function rootGeo(pts, r0, r1) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, up, z]) => V3(x, groundHeight(x, z) + up, z)));
  const n = 46, rad = 12, pos = [], uv = [], idx = [], fr = curve.computeFrenetFrames(n);
  for (let j = 0; j <= n; j++) {
    const t = j / n, p = curve.getPointAt(t), r = lerp(r0, r1, t) * (1 + (vnoise(t * 13, r0 * 9) - .5) * .35);
    for (let i = 0; i <= rad; i++) { const a = i / rad * TAU, k = r * (1 + (vnoise(i % rad * .9, t * 9) - .5) * .3);
      const q = p.clone().addScaledVector(fr.normals[j], Math.cos(a) * k).addScaledVector(fr.binormals[j], Math.sin(a) * k); pos.push(q.x, q.y, q.z); uv.push(i / rad * 2, t * curve.getLength() / 1.6); }
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < rad; i++) { const a = j * (rad + 1) + i, b = a + rad + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return geoFrom(pos, idx, { uv: [uv, 2] });
}
function buildTrees() {
  barkMat = patchMat(new THREE.MeshStandardMaterial({ map: ASSET.bark_c, normalMap: ASSET.bark_n, normalScale: new THREE.Vector2(1.6, 1.6), roughness: .92, envMapIntensity: .5 }), { moss: .46, wetting: .8, cut: true, key: 'bark' });
  for (const [x, z, r, seed] of [[-2.6, -9.6, 2.35, 1.7], [7.4, -9.0, 1.35, 4.2], [-11, -5.5, 1.1, 2.9], [12.6, -2.5, .9, 5.3]]) {
    const m = mesh(trunkGeo(r, 24, seed), barkMat, x, groundHeight(x, z), z); OBSTACLES.push({ x, z, r: r * 1.55 });
  }
  const far = [];
  for (let i = 0; i < 54; i++) { const a = rr(0, TAU), d = rr(15, 30), x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > 6 && Math.abs(x) < 10) continue;
    far.push({ p: [x, groundHeight(x, z) - .5, z], r: [rr(-.04, .04), rr(0, 6), rr(-.04, .04)], s: rr(.35, 1.0), c: [rr(.8, 1.1), rr(.8, 1.1), rr(.8, 1.05)] }); }
  instanced(trunkGeo(1, 26, 3.3, .35, 22, 14), barkMat, far, { cast: false });
  const roots = [
    [[[-2.6, 1.5, -8.2], [-3.4, .5, -5.8], [-3.0, .12, -3.9], [-4.2, .2, -2.8], [-4.9, -.2, -2.2]], .55, .10],
    [[[-1.4, 1.3, -8.0], [-.3, .42, -5.6], [.6, .22, -3.8], [.3, -.02, -2.9], [.8, -.22, -2.2]], .46, .07],
    [[[-.8, .9, -8.6], [1.4, .45, -7.0], [3.6, .15, -5.6], [4.8, .24, -4.2], [6.0, -.2, -3.4]], .42, .09],
    [[[-4.4, 1.0, -9.0], [-6.0, .35, -6.4], [-6.3, .1, -3.8], [-7.2, -.2, -2.0]], .45, .1],
    [[[7.0, .8, -7.8], [6.0, .22, -5.6], [6.4, .1, -3.2], [5.4, -.2, -1.6]], .3, .06],
  ];
  for (const [pts, a, b] of roots) { mesh(rootGeo(pts, a, b), barkMat); const c = new THREE.CatmullRomCurve3(pts.map(([x, u, z]) => V3(x, u, z)));
    for (let i = 0; i <= 14; i++) { const t = i / 14, p = c.getPointAt(t); if (p.y > -.05) OBSTACLES.push({ x: p.x, z: p.z, r: lerp(a, b, t) * .8 }); } }
}

/* ---------- 苔むした石（PolyHaven, CC0） ---------- */
function buildRocks() {
  const mm = patchMat(new THREE.MeshStandardMaterial({ map: ASSET.mrock_c, normalMap: ASSET.mrock_n, roughness: .9, envMapIntensity: .6 }), { wetting: .8, moss: .3, key: 'mr' });
  ASSET.mrock_c.flipY = ASSET.mrock_n.flipY = false; ASSET.mrock_c.needsUpdate = ASSET.mrock_n.needsUpdate = true;
  const places = [
    [[-5.4, .6, .95], [4.9, -.4, .8], [-6.8, 4.4, 1.2]],
    [[2.1, -3.4, .6], [6.9, 2.2, 1.25], [-2.0, 4.7, .42]],
    [[-5.1, 3.1, .55], [-4.9, 2.0, .36], [5.6, 4.6, .9]],
    [[-2.6, 3.55, .34], [8.4, -.6, 1.4], [-8.8, 1.4, 1.5], [2.0, 2.2, .3]]];
  ASSET.mrocks.forEach((r, i) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b64(r.pos, Float32Array), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(b64(r.nrm, Int8Array), 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(b64(r.uv, Float32Array), 2));
    g.setIndex(new THREE.BufferAttribute(b64(r.idx, Uint16Array), 1));
    g.computeBoundingBox(); const w = Math.max(g.boundingBox.max.x - g.boundingBox.min.x, g.boundingBox.max.z - g.boundingBox.min.z);
    instanced(g, mm, places[i % 4].map(([x, z, s]) => { OBSTACLES.push({ x, z, r: s * .52 }); return { p: [x, groundHeight(x, z) + s * .06, z], r: [0, rr(0, 6), 0], s: s / w * 1.15 }; }));
  });
}
