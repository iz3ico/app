/* ---------- 空と光 ---------- */
const lin = h => new THREE.Color(h);   // ColorManagement により sRGB→リニア
function buildSky() {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: U.sun },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 sun; varying vec3 d; ${GLSL_NOISE}
    void main(){ vec3 n=normalize(d); float y=n.y;
      vec3 c=mix(vec3(.62,.55,.34), vec3(.52,.62,.66), smoothstep(.0,.3,y));
      c=mix(c, vec3(.20,.34,.55), smoothstep(.3,.9,y));
      float s=max(dot(n,sun),0.); c+=vec3(1.,.72,.38)*(pow(s,6.)*.55+pow(s,90.)*2.2);
      float cl=n3(n*vec3(3.,9.,3.))*.65+n3(n*vec3(9.,24.,9.))*.35; c=mix(c,vec3(.95,.80,.62),smoothstep(.56,.82,cl)*.45*smoothstep(.04,.2,y));
      c=mix(vec3(.10,.13,.07),c,smoothstep(-.12,.04,y));
      gl_FragColor=vec4(c,1.); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 20), mat); sky.frustumCulled = false; scene.add(sky);
  const es = new THREE.Scene(); es.add(new THREE.Mesh(sky.geometry, mat));
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .03, .1, 200).texture; pm.dispose();
}
let sunLight;
function buildLights() {
  const hemi = new THREE.HemisphereLight(0xcfe0f0, 0x5a5232, 1.05); scene.add(hemi);
  sunLight = new THREE.DirectionalLight(0xffd29a, 2.6); sunLight.position.copy(U.sun.value).multiplyScalar(24);
  const s = sunLight.shadow; sunLight.castShadow = true; s.mapSize.set(Q.shadow, Q.shadow);
  Object.assign(s.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 4, far: 48 }); s.bias = -.0008; s.normalBias = .09; s.radius = 4;
  scene.add(sunLight);
  // 顔を明るくする、手前からのやわらかい返し光
  const fill = new THREE.DirectionalLight(0xffe3c4, 1.15); fill.position.set(3.5, 5, 9); scene.add(fill);
}

/* ---------- 地面と池の底 ---------- */
function buildGround() {
  const N = MOBILE ? 150 : 220, S = 62;
  const g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-PI / 2);
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    // 中央ほど細かい格子
    const u = p.getX(i) / (S / 2), v = p.getZ(i) / (S / 2);
    const x = Math.sign(u) * Math.pow(Math.abs(u), 1.7) * S / 2, z = Math.sign(v) * Math.pow(Math.abs(v), 1.7) * S / 2;
    p.setXYZ(i, x, groundHeight(x, z), z);
    const d = poolSDF(x, z), n = fbm(x * .8, z * .8);
    let c = [lerp(.55, .92, n), lerp(.58, .9, n), lerp(.45, .72, n)];
    if (d < .25) c = [.50 + n * .2, .50 + n * .2, .42 + n * .15];   // 池の底の砂利
    col.push(...c);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4);
  const mat = new THREE.MeshStandardMaterial({ map: ASSET.ground_c, normalMap: ASSET.ground_n, vertexColors: true, roughness: .93, envMapIntensity: .5 });
  patchMat(mat, { moss: .52, wet: true });
  mesh(g, mat, 0, 0, 0, { cast: false });
}

/* ---------- 岩 ---------- */
function rockGeo(seed, detail = 4) {
  const g = new THREE.IcosahedronGeometry(1, detail * 2); const p = g.attributes.position, v = V3();
  const planes = []; let s = seed * 97 + 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9; i++) planes.push([V3(r() - .5, r() - .5, r() - .5).normalize(), .72 + r() * .3]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let k = 1 + (vnoise(v.x * 1.6 + seed, v.y * 1.6 + v.z * 1.1) - .5) * .42 + (vnoise(v.z * 4 + seed, v.x * 4 - v.y * 3) - .5) * .13;
    v.multiplyScalar(k);
    for (const [n, h] of planes) { const d = v.dot(n) - h; if (d > 0) v.addScaledVector(n, -d * .85); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
function buildRocks() {
  const mat = patchMat(new THREE.MeshStandardMaterial({ roughness: .86, envMapIntensity: .6 }), { tri: { c: ASSET.rock_c, n: ASSET.rock_n, s: .55, k: .9 }, moss: .5, wet: true });
  const geos = [1, 2, 3, 4, 5].map(i => rockGeo(i, MOBILE ? 3 : 4));
  const lists = geos.map(() => []);
  const tint = () => { const t = rr(.85, 1.25); return [t * rr(.97, 1.05), t, t * rr(.9, 1.0)]; };
  // 縁石：二重に不ぞろいに並べる
  let a = 0;
  while (a < TAU) {
    const [x, z] = poolEdge(a, .26);
    const big = rr(.3, .56) * (z < -1 ? 1.18 : z > 1.6 ? .74 : 1);
    const onDeck = x > DECK.x0 - .1 && z > DECK.z0 && z < DECK.z1;
    if (!onDeck) lists[(rnd() * 5) | 0].push({ p: [x + rr(-.1, .1), .02 + big * .08, z + rr(-.1, .1)], r: [rr(-.25, .25), rr(0, TAU), rr(-.25, .25)], s: [big * rr(.95, 1.35), big * rr(.55, .85), big * rr(.85, 1.15)], c: tint() });
    a += (big * 1.45) / Math.hypot(POOL.rx * Math.sin(a), POOL.rz * Math.cos(a));
  }
  // 外側の小岩と、奥の大岩
  for (let i = 0; i < 70; i++) { const [x, z] = poolEdge(rr(0, TAU), rr(.7, 1.6)); if (x > 3.6 && z > -.8 && z < 2.7) continue;
    const s = rr(.08, .24); lists[(rnd() * 5) | 0].push({ p: [x, groundHeight(x, z) + s * .2, z], r: [rr(-1, 1), rr(0, 6), rr(-1, 1)], s: [s * 1.2, s * .7, s], c: tint() }); }
  [[-3.5, -3.75, 1.15, 1.25], [-1.9, -4.05, .8, .9], [3.4, -3.75, 1.0, 1.0], [4.5, -2.9, .75, .85], [-5.2, -1.4, .8, .7], [.3, -4.35, .65, .6], [6.3, -2.4, .7, .6]].forEach(([x, z, s, h]) =>
    lists[(rnd() * 5) | 0].push({ p: [x, .12 + h * .2, z], r: [rr(-.15, .15), rr(0, 6), rr(-.15, .15)], s: [s, h * .72, s * .85], c: tint() }));
  // 池の底の石
  for (let i = 0; i < 260 * Q.density; i++) { const x = rr(-4.5, 4.5), z = rr(-3.3, 3.3); if (poolSDF(x, z) > -.15) continue;
    const s = rr(.06, .2) * (rnd() < .08 ? 1.7 : 1); const t = rr(.8, 1.7);
    lists[(rnd() * 5) | 0].push({ p: [x, groundHeight(x, z) + s * .15, z], r: [rr(-.3, .3), rr(0, 6), rr(-.3, .3)], s: [s * 1.3, s * .55, s], c: [t, t * rr(.92, 1.02), t * rr(.8, .98)] }); }
  // 飛び石（手前左から湯へ）
  [[-4.3, 3.55], [-4.95, 4.3], [-5.8, 4.85], [-6.55, 5.6], [-7.4, 6.1], [-3.45, 3.95]].forEach(([x, z], i) =>
    lists[i % 5].push({ p: [x, groundHeight(x, z) + .01, z], r: [0, rr(0, 6), 0], s: [rr(.36, .48), .09, rr(.3, .4)], c: [1.45, 1.42, 1.3] }));
  // 陸で湯冷ましする子の、平たい岩
  lists[1].push({ p: [-3.9, .16, 2.82], r: [0, .7, 0], s: [.9, .235, .78], c: [1.25, 1.22, 1.12] });
  geos.forEach((g, i) => instanced(g, mat, lists[i]));

  // 苔むした実岩（PolyHaven, CC0）
  const mm = patchMat(new THREE.MeshStandardMaterial({ map: ASSET.mrock_c, normalMap: ASSET.mrock_n, roughness: .9, envMapIntensity: .6 }), { wet: true, key: 'mr' });
  ASSET.mrock_c.flipY = ASSET.mrock_n.flipY = false; ASSET.mrock_c.needsUpdate = ASSET.mrock_n.needsUpdate = true;
  const places = [
    [[-4.4, -2.75, .95], [5.9, -3.6, 1.3], [-7.2, 1.3, .7]],
    [[2.4, -3.95, .85], [-6.6, -3.2, 1.2], [7.9, .2, .9]],
    [[-4.75, .7, .55], [4.0, 3.2, .42], [-.9, -4.2, .6], [-2.5, 3.65, .34]],
    [[-5.3, 2.6, .75], [1.7, 3.55, .3], [8.2, 3.6, 1.0]]];
  ASSET.mrocks.forEach((r, i) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b64(r.pos, Float32Array), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(b64(r.nrm, Int8Array), 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(b64(r.uv, Float32Array), 2));
    g.setIndex(new THREE.BufferAttribute(b64(r.idx, Uint16Array), 1));
    instanced(g, mm, places[i].map(([x, z, s]) => ({ p: [x, groundHeight(x, z) + s * .16, z], r: [0, rr(0, 6), 0], s })));
  });
}
