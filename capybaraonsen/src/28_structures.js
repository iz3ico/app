/* ---------- 木と竹と石の造作 ---------- */
const STRUCT = { lamps: [], spout: V3(1.55, .62, -2.95), pour: V3(1.35, 0, -2.28) };
function woodMat(tint = 0xffffff, o = {}) {
  return patchMat(new THREE.MeshStandardMaterial({ color: tint, roughness: o.rough ?? .72, envMapIntensity: .55 }), { tri: { c: ASSET.wood_c, n: ASSET.wood_n, s: o.s ?? .8, k: .5 }, cut: o.cut, key: 'wood' + (o.cut ? 'c' : '') });
}
function boxAt(w, h, d, mat, x, y, z, o = {}) { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, o); return m; }
function buildStructures() {
  const pale = woodMat(0xf3d6ae, { rough: .6 }), dark = woodMat(0x9a7050, { cut: true }), roof = woodMat(0x6d5c4b, { cut: true, rough: .9 });
  /* 縁台（すのこ） */
  const n = 12, pw = (DECK.z1 - DECK.z0) / n;
  for (let i = 0; i < n; i++) boxAt(DECK.x1 - DECK.x0 + rr(-.06, .06), .07, pw - .022, pale, (DECK.x0 + DECK.x1) / 2 + rr(-.03, .03), DECK.y - .035, DECK.z0 + pw * (i + .5));
  for (const x of [DECK.x0 + .28, (DECK.x0 + DECK.x1) / 2, DECK.x1 - .2]) { boxAt(.12, .12, DECK.z1 - DECK.z0, dark, x, DECK.y - .13, (DECK.z0 + DECK.z1) / 2);
    for (const z of [DECK.z0 + .2, DECK.z1 - .2]) boxAt(.14, .6, .14, dark, x, DECK.y - .42, z); }
  /* 桶と柄杓 */
  const bucket = (x, y, z, r, h) => { const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
    const pts = [[0, 0], [r * .86, 0], [r, h], [r * .9, h], [r * .8, .03], [0, .03]].map(p => new THREE.Vector2(...p));
    mesh(new THREE.LatheGeometry(pts, 30), pale, 0, 0, 0, { parent: g });
    const band = new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: .5, metalness: .3 });
    for (const k of [.2, .74]) { const t = mesh(new THREE.TorusGeometry(lerp(r * .86, r, k) + .006, .012, 6, 36), band, 0, h * k, 0, { parent: g }); t.rotation.x = PI / 2; }
    return g; };
  bucket(6.55, DECK.y, -.12, .26, .24); bucket(6.95, DECK.y, .36, .17, .17);
  const lad = new THREE.Group(); lad.position.set(6.45, DECK.y + .27, -.12); lad.rotation.set(0, -.7, .12); scene.add(lad);
  mesh(new THREE.CylinderGeometry(.016, .016, .7, 8), pale, .25, .03, 0, { parent: lad }).rotation.z = PI / 2;
  mesh(new THREE.CylinderGeometry(.085, .075, .12, 16), pale, -.14, 0, 0, { parent: lad });
  // たたんだ手ぬぐい
  const towel = new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 1 });
  boxAt(.5, .05, .3, towel, 6.2, DECK.y + .03, 1.75).rotation.y = .4;
  boxAt(.45, .045, .27, towel, 6.21, DECK.y + .075, 1.74).rotation.y = .47;

  /* 湯小屋（切妻の東屋） */
  { const g = new THREE.Group(); g.position.set(-7.1, groundHeight(-7.1, -4.2) - .05, -4.2); g.rotation.y = .55; scene.add(g);
    const b = (w, h, d, m, x, y, z, rz = 0, rx = 0) => { const k = boxAt(w, h, d, m, x, y, z, { parent: g }); k.rotation.set(rx, 0, rz); return k; };
    b(3.5, .16, 2.7, dark, 0, .2, 0);
    for (const x of [-1.55, 1.55]) for (const z of [-1.15, 1.15]) { b(.17, 2.5, .17, dark, x, 1.45, z); b(.34, .14, .34, roof, x, .07, z); }
    for (const z of [-1.15, 1.15]) { b(3.5, .16, .14, dark, 0, 2.55, z); b(.12, .66, .1, dark, 0, 2.95, z); }
    for (const x of [-1.55, 1.55]) b(.14, .14, 2.5, dark, x, 2.62, 0);
    b(.16, .16, 3.0, dark, 0, 3.32, 0);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const t = (i + .5) / 9; b(.28, .045, 3.3 - rr(0, .06), roof, s * (t * 2.12 + .02), 3.45 - t * .98 + (i % 2) * .012, 0, -s * .44); }
    b(.3, .12, 3.36, roof, 0, 3.52, 0);
    for (let i = 0; i < 11; i++) b(.07, 1.05, .05, pale, -1.4 + i * .28, .82, -1.18);
    b(3.1, .09, .08, dark, 0, 1.38, -1.18);
    const lm = new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffa850, emissiveIntensity: 2.2, roughness: 1 });
    const l = mesh(new THREE.CylinderGeometry(.17, .17, .38, 20), lm, .9, 2.14, 1.15, { parent: g, cast: false });
    for (const y of [.2, -.2]) mesh(new THREE.CylinderGeometry(.19, .19, .05, 20), roof, 0, y, 0, { parent: l });
    g.updateMatrixWorld(); const w = l.getWorldPosition(V3()); const pl = new THREE.PointLight(0xffa24a, 5, 6, 1.8); pl.position.copy(w); scene.add(pl); STRUCT.lamps.push(pl);
  }

  /* 石灯籠 */
  const stone = patchMat(new THREE.MeshStandardMaterial({ color: 0xd9d4c4, roughness: .9 }), { tri: { c: ASSET.rock_c, n: ASSET.rock_n, s: 1.3, k: .7 }, moss: .38, key: 'lantern' });
  const lanternLit = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xff9a3c, emissiveIntensity: 2.6 });
  for (const [x, z, s] of [[-5.15, -.95, 1], [5.15, -2.05, .85]]) {
    const g = new THREE.Group(); g.position.set(x, groundHeight(x, z) - .02, z); g.scale.setScalar(s); g.rotation.y = x < 0 ? .5 : -.4; scene.add(g);
    const c = (r0, r1, h, y, seg = 6, m = stone) => mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m, 0, y, 0, { parent: g });
    c(.3, .36, .16, .08); c(.12, .16, .55, .43); c(.3, .18, .14, .76);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; mesh(new THREE.BoxGeometry(.055, .3, .055), stone, Math.sin(a) * .2, .98, Math.cos(a) * .2, { parent: g }); }
    c(.13, .13, .24, .98, 12, lanternLit); c(.09, .47, .25, 1.26); c(.28, .26, .04, 1.14);
    mesh(new THREE.SphereGeometry(.09, 12, 10), stone, 0, 1.44, 0, { parent: g });
    const pl = new THREE.PointLight(0xff9a40, 2.6, 4.5, 1.8); pl.position.set(x, g.position.y + .98 * s, z); scene.add(pl); STRUCT.lamps.push(pl);
  }

  /* 竹垣（建仁寺垣ふう） */
  const fenceM = patchMat(new THREE.MeshStandardMaterial({ roughness: .48 }), { cut: true, key: 'fence', frag: f => f.replace('#include <color_fragment>', `#include <color_fragment>
      { float nd=fract(vWp.y*3.1+n3(floor(vWp*17.))*.9); diffuseColor.rgb*=mix(.55,1.,smoothstep(.0,.05,nd))*(.8+.4*n3(vec3(vWp.x*24.,vWp.y*3.,vWp.z*24.))); }`) });
  const cg = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false); cg.translate(0, .5, 0);
  const posts = [], rails = [], caps = [];
  const path = [[-10.6, -.6], [-9.4, -4.4], [-6.0, -6.7], [-1.5, -7.0], [3.0, -7.0], [7.4, -6.2], [10.0, -3.6], [10.9, .4]];
  const curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => V3(x, 0, z)));
  const L = curve.getLength(), step = .118;
  for (let i = 0; i < L / step; i++) { const p = curve.getPointAt(i * step / L), y = groundHeight(p.x, p.z) - .1; const t = rr(.82, 1.15);
    if (Math.abs(p.x + 7.1) < 1.9 && p.z > -6) continue;
    posts.push({ p: [p.x, y, p.z], s: [.054, 1.5 + rr(-.02, .02), .054], c: [.50 * t, .36 * t, .13 * t] }); }
  for (let i = 0; i < L / .9; i++) { const u = i * .9 / L, p = curve.getPointAt(u), q = curve.getPointAt(Math.min(1, (i + 1) * .9 / L)); const d = q.clone().sub(p), ry = Math.atan2(-d.z, d.x);
    const y = groundHeight(p.x, p.z) - .1, len = d.length() + .04;
    for (const [hy, rr0] of [[.32, .05], [.95, .05], [1.52, .062]]) for (const off of [.085, ...(hy > 1.4 ? [] : [])]) {
      const nx = -d.z / d.length(), nz = d.x / d.length(), s = nz > 0 ? 1 : -1;
      rails.push({ p: [p.x + nx * s * off, y + hy, p.z + nz * s * off], r: [0, ry, -PI / 2 + Math.atan2(groundHeight(q.x, q.z) - groundHeight(p.x, p.z), len)], s: [rr0, len, rr0], c: [.34, .25, .09] });
      if (i % 2 === 0) caps.push({ p: [p.x + nx * s * (off + .02), y + hy, p.z + nz * s * (off + .02)], s: .042, c: [.05, .03, .02] }); } }
  instanced(cg, fenceM, posts); instanced(cg, fenceM, rails); instanced(new THREE.SphereGeometry(1, 8, 6), fenceM, caps, { cast: false });

  /* 筧（かけひ）：竹の樋から湯が落ちる */
  const green = patchMat(new THREE.MeshStandardMaterial({ color: 0x8c9a3c, roughness: .34 }), { key: 'kakei' });
  const S = STRUCT.spout, P = STRUCT.pour;
  const tube = (a, b, r) => { const d = b.clone().sub(a), m = mesh(new THREE.CylinderGeometry(r, r, d.length(), 14), green, 0, 0, 0); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); return m; };
  const mouth = V3(lerp(S.x, P.x, .5), S.y - .05, lerp(S.z, P.z, .42));
  tube(V3(S.x + .5, S.y + .12, S.z - .75), mouth, .085);
  for (const t of [.05, .55]) tube(V3(S.x + .5, S.y + .12, S.z - .75).lerp(mouth, t), V3(S.x + .5, S.y + .12, S.z - .75).lerp(mouth, t + .03), .094);
  for (const [x, z] of [[S.x + .5, S.z - .75], [S.x + .12, S.z - .18]]) { const h = S.y + .06 - groundHeight(x, z); mesh(new THREE.CylinderGeometry(.05, .055, h, 10), green, x, groundHeight(x, z) + h / 2, z); }
  STRUCT.mouth = mouth;
  // 落ちる湯
  const fall = new THREE.QuadraticBezierCurve3(mouth.clone(), V3(lerp(mouth.x, P.x, .7), mouth.y - .06, lerp(mouth.z, P.z, .7)), P.clone().setY(-.01));
  const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: U.time }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vN=normalMatrix*normal; vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }',
    fragmentShader: `uniform float time; varying vec2 vUv; varying vec3 vN; varying vec3 vV; ${GLSL_NOISE}
      void main(){ float s=n3(vec3(vUv.x*14.-time*9., vUv.y*7., 1.)); float rim=1.-abs(dot(normalize(vN),normalize(vV)));
        gl_FragColor=vec4(mix(vec3(.55,.72,.66),vec3(1.,.95,.85),s*s), .32+rim*.4+s*.2); }` });
  mesh(new THREE.TubeGeometry(fall, 24, .034, 10), fm, 0, 0, 0, { cast: false, recv: false });
}
