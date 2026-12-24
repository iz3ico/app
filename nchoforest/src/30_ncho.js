/* ===================== んちょめちょぽ本体 =====================
   原画の形をそのまま数式にする。横幅 1 を基準に、
   dome  … 下が平らな、おもちのような山（芽生え・まるい花の子）
   stand … 頭とおなかがつながり、まんなかに少しくびれがある立ち姿
   2 つの形を同じ頂点の並びで作り、育ちに合わせて連続してまぜる。 */
const BODY = { nu: 72, nv: 48 };
const sminf = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };
function fDome(x, y, z) {
  const H = .72, y0 = .25, r = Math.hypot(x, z / .9) / .5;
  if (y >= y0) return Math.pow(r, 2.25) + Math.pow((y - y0) / (H - y0), 2.1) - 1;
  return Math.pow(r, 2.6) + Math.pow((y0 - y) / y0, 3.4) - 1;
}
function fStand(x, y, z) {
  const e = (cy, rx, ry, rz, p = 2) => (Math.pow(Math.pow(Math.abs(x / rx), p) + Math.pow(Math.abs((y - cy) / ry), p) + Math.pow(Math.abs(z / rz), p), 1 / p) - 1) * Math.min(rx, ry);
  const head = e(.895, .47, .45, .43);
  const belly = e(.45, .50, .36, .455, 2.15);
  return sminf(head, belly, .105);
}
function shellPoints(f, cy) {
  const { nu, nv } = BODY, pts = [];
  const solve = (dx, dy, dz) => { let lo = 0, hi = 1.6; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; f(dx * m, cy + dy * m, dz * m) > 0 ? hi = m : lo = m; } return [dx * lo, cy + dy * lo, dz * lo]; };
  pts.push(solve(0, -1, 0));
  for (let j = 1; j < nv; j++) { const t = -PI / 2 + PI * j / nv; for (let i = 0; i < nu; i++) { const p = i / nu * TAU; pts.push(solve(Math.cos(t) * Math.sin(p), Math.sin(t), Math.cos(t) * Math.cos(p))); } }
  pts.push(solve(0, 1, 0));
  return new Float32Array(pts.flat());
}
let BODY_DOME, BODY_STAND, BODY_IDX;
function initBodyShapes() {
  BODY_DOME = shellPoints(fDome, .3); BODY_STAND = shellPoints(fStand, .66);
  const { nu, nv } = BODY, idx = [], id = (i, j) => 1 + (j - 1) * nu + (i % nu), top = 1 + (nv - 1) * nu;
  for (let i = 0; i < nu; i++) { idx.push(0, id(i + 1, 1), id(i, 1)); for (let j = 1; j < nv - 1; j++) idx.push(id(i, j), id(i + 1, j), id(i, j + 1), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)); idx.push(id(i, nv - 1), id(i + 1, nv - 1), top); }
  BODY_IDX = idx;
}
/* 形の上の、正面の点（顔の位置合わせ） */
function frontZ(f, x, y) { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; f(x, y, m) > 0 ? hi = m : lo = m; } return lo; }
function sideR(f, y, a) { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; f(Math.sin(a) * m, y, Math.cos(a) * m) > 0 ? hi = m : lo = m; } return lo; }

/* ---------- 色：原画のクレヨン塗り ---------- */
const INK = 0x5b3d31;
const NCHO_U = { time: U.time, sunDir: U.sun, sunCol: U.sunCol, amb: U.amb, dapple: U.dapple, wet: U.wet,
  fogColor: { value: scene.fog.color }, fogDensity: { value: scene.fog.density } };
function paintMat(base, shade, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...NCHO_U, base: { value: new THREE.Color(base) }, shade: { value: new THREE.Color(shade) }, grain: { value: o.grain ?? 1 }, bottom: { value: o.bottom ?? 0 }, height: { value: 1 } },
    vertexShader: `varying vec3 vN, vO, vW, vView;
      void main(){ vO=position; vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz;
        vN=normalize(mat3(modelMatrix)*(normal/vec3(dot(modelMatrix[0].xyz,modelMatrix[0].xyz),dot(modelMatrix[1].xyz,modelMatrix[1].xyz),dot(modelMatrix[2].xyz,modelMatrix[2].xyz))));
        vView=cameraPosition-wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform float time, dapple, wet, grain, bottom, height, fogDensity; uniform vec3 base, shade, sunDir, sunCol, amb, fogColor;
      varying vec3 vN, vO, vW, vView; ${GLSL_NOISE} ${DAPPLE_GLSL}
      void main(){
        vec3 n=normalize(vN), v=normalize(vView);
        /* もちもちの表面：ごく浅い凹凸 */
        vec3 bp=vO*9.; float b0=n3(bp);
        n=normalize(n+.16*grain*vec3(n3(bp+vec3(.35,0,0))-b0, n3(bp+vec3(0,.35,0))-b0, n3(bp+vec3(0,0,.35))-b0));
        float ndl=dot(n,sunDir);
        float lit=smoothstep(-.55,.85,ndl);
        float low=bottom>0. ? smoothstep(.52,-.02,vO.y/height) : 0.;
        float k=clamp((1.-lit)*.85+low*.75-.06,0.,1.);
        /* クレヨンの紙目 */
        float g=n3(vO*46.)*.6+n3(vO*105.)*.4;
        k=clamp(k+(g-.5)*.42*grain*(.35+k),0.,1.);
        vec3 c=mix(base,shade,k);
        c*=1.+(g-.5)*.13*grain;
        vec3 light=amb*(.70+.10*n.y)+sunCol*lit*.34;
        float dp=dappleAt(vW); light+=sunCol*(dp*.16-.06)*dapple;
        c*=light;
        float fr=pow(1.-max(dot(n,v),0.),3.);
        c+=base*sunCol*fr*.13;
        c+=sunCol*pow(max(dot(n,normalize(sunDir+v)),0.),38.)*wet*.16;
        float fd=length(vView); float fk=1.-exp(-fogDensity*fogDensity*fd*fd);
        c=mix(c,fogColor,fk);
        gl_FragColor=vec4(c,1.); }` });
}
/* クレヨンの輪郭線：裏返した面を、むらのある太さでふくらませる */
function inkMat(w) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...NCHO_U, w: { value: w }, col: { value: new THREE.Color(INK) } },
    vertexShader: `uniform float w; varying vec3 vO, vView; ${GLSL_NOISE}
      void main(){ vO=position; vec4 wp=modelMatrix*vec4(position,1.);
        vec3 wn=normalize(mat3(modelMatrix)*normal);
        float d=distance(cameraPosition,wp.xyz);
        float k=w*(.62+.85*n3(position*13.))*clamp(d*.17,.55,1.5);
        wp.xyz+=wn*k; vView=cameraPosition-wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform vec3 col, fogColor, amb; uniform float fogDensity; varying vec3 vO, vView; ${GLSL_NOISE}
      void main(){ float g=n3(vO*70.)*.65+n3(vO*160.)*.35; vec3 c=col*(.75+g*.75)*(.45+.55*amb);
        float fd=length(vView); c=mix(c,fogColor,1.-exp(-fogDensity*fogDensity*fd*fd)); gl_FragColor=vec4(c,1.); }` });
}
const inkFlat = () => new THREE.MeshBasicMaterial({ color: INK });
function inked(geo, mat, w, parent) {
  const m = new THREE.Mesh(geo, mat), o = new THREE.Mesh(geo, inkMat(w));
  m.castShadow = true; m.add(o); m.userData.ink = o; parent.add(m); return m;
}
/* しずく形（手・足） */
function blobGeo(rx, ry, rz, taper = 0) {
  const g = new THREE.SphereGeometry(1, 24, 18); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - taper * (y + 1) / 2; p.setXYZ(i, p.getX(i) * rx * k, y * ry, p.getZ(i) * rz * k); }
  g.computeVertexNormals(); return g;
}
/* 輪郭を線で囲んだ、ぷくっとした板（葉と花びら） */
function petalPart(pts2, fill, lineR, curl = 0) {
  const curve = new THREE.CatmullRomCurve3(pts2.map(([x, y]) => V3(x, y, curl * x * x)), true, 'centripetal');
  const g = new THREE.Group(), N = 48, ring = curve.getSpacedPoints(N).slice(0, N);
  const c = ring.reduce((a, p) => a.add(p), V3()).divideScalar(N);
  const pos = [], idx = [], R = 5;
  for (const side of [1, -1]) {
    const base = pos.length / 3; pos.push(c.x, c.y, c.z + .022 * side);
    for (let r = 1; r <= R; r++) { const t = r / R; for (const p of ring) { const q = c.clone().lerp(p, t); pos.push(q.x, q.y, q.z + .022 * side * Math.sqrt(1 - t * t)); } }
    const id = (r, i) => base + 1 + (r - 1) * N + (i % N);
    for (let i = 0; i < N; i++) {
      side > 0 ? idx.push(base, id(1, i), id(1, i + 1)) : idx.push(base, id(1, i + 1), id(1, i));
      for (let r = 1; r < R; r++) side > 0 ? idx.push(id(r, i), id(r + 1, i), id(r + 1, i + 1), id(r, i), id(r + 1, i + 1), id(r, i + 1)) : idx.push(id(r, i), id(r + 1, i + 1), id(r + 1, i), id(r, i), id(r, i + 1), id(r + 1, i + 1));
    }
  }
  const m = new THREE.Mesh(geoFrom(pos, idx), fill); m.castShadow = true; g.add(m);
  const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, lineR, 6, true), inkMat(.002)); line.material.side = THREE.DoubleSide; g.add(line);
  return g;
}
function stemMesh(h, r, lean, mat) {
  const c = new THREE.QuadraticBezierCurve3(V3(0, -.03, 0), V3(lean, h * .55, 0), V3(0, h, 0));
  return new THREE.Mesh(new THREE.TubeGeometry(c, 14, r, 8, false), mat);
}
/* ---------- 顔 ---------- */
const FACE_RAY = new THREE.Raycaster(); FACE_RAY.ray.direction.set(0, 0, -1);
const _probe = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
const FACE_PROBE = g => { _probe.geometry = g; return _probe; };
function makeEye() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), inkFlat()); ring.scale.set(.054, .069, .020); g.add(ring);
  const fill = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), paintMat(0xfbe3ca, 0xe6c3a6, { grain: .5 })); fill.scale.set(.028, .041, .010); fill.position.z = .018; g.add(fill);
  g.userData.fill = fill; return g;
}
function createNchoModel(opt = {}) {
  const root = new THREE.Group();        // 足元の位置と向き
  const tilt = new THREE.Group();        // ころん・よちよち
  const squash = new THREE.Group();      // ぷよぷよ
  root.add(tilt); tilt.add(squash);
  const M = { root, tilt, squash, opt, shapeKey: -1, height: .72, m: 0 };
  const geo = geoFrom(Array.from(BODY_DOME), BODY_IDX);
  M.bodyMat = paintMat(0xeee7cb, 0x9a7b66, { bottom: 1 });
  M.body = inked(geo, M.bodyMat, .017, squash);
  const limbMat = paintMat(0xe7ddc0, 0x8f715d);
  M.arms = [-1, 1].map(s => { const g = new THREE.Group(); squash.add(g); const a = inked(blobGeo(.105, .215, .095, .38), limbMat, .016, g); a.position.y = -.15; return { g, a, s }; });
  M.feet = [-1, 1].map(s => { const g = new THREE.Group(); squash.add(g); inked(blobGeo(.108, .088, .125), limbMat, .015, g); return { g, s }; });
  /* 顔 */
  M.face = new THREE.Group(); squash.add(M.face);
  M.eyes = [-1, 1].map(s => { const e = makeEye(); M.face.add(e); return e; });
  M.mouth = new THREE.Mesh(new THREE.CapsuleGeometry(.0105, .042, 3, 8).rotateZ(PI / 2), inkFlat()); M.face.add(M.mouth);
  /* 頭の上：双葉と花 */
  M.head = new THREE.Group(); squash.add(M.head);
  const stemM = paintMat(0x8a6a50, 0x6b4a3a, { grain: .4 });
  M.stem = stemMesh(.125, .013, .018, stemM); M.head.add(M.stem);
  const leafFill = paintMat(0xc3dcb4, 0x8ea680);
  M.sprout = new THREE.Group(); M.sprout.position.y = .12; M.head.add(M.sprout);
  M.leaves = [-1, 1].map(s => {
    const pts = [[0, 0], [.055, .050], [.13, .070], [.195, .052], [.212, .010], [.178, -.030], [.11, -.040], [.045, -.026]].map(([x, y]) => [x * s, y]);
    const l = petalPart(pts, leafFill, .0105, .9); M.sprout.add(l); return l;
  });
  const petalFill = paintMat(opt.petal ?? 0xf0d9cc, opt.petalShade ?? 0xc09a8c);
  M.flower = new THREE.Group(); M.flower.position.y = .175; M.head.add(M.flower);
  M.petals = [0, 1, 2, 3].map(i => {
    const pts = [[0, .006], [.052, .040], [.066, .092], [.038, .122], [.004, .108], [-.030, .124], [-.064, .098], [-.050, .042]];
    const p = petalPart(pts, petalFill, .009, .8); p.rotation.z = i * PI / 2 + .16; M.flower.add(p); return p;
  });
  const core = inked(new THREE.SphereGeometry(.033, 16, 12), paintMat(0xf2dc8c, 0xc9a85a), .007, M.flower); core.position.z = .03; core.scale.z = .7;
  M.core = core;
  /* いちばんえらい子の花の杖 */
  if (opt.staff) {
    const st = M.staff = new THREE.Group(); squash.add(st);
    const rod = inked(new THREE.CylinderGeometry(.02, .02, .86, 10), stemM, .009, st); rod.position.y = .05;
    const fl = new THREE.Group(); fl.position.y = .55; fl.scale.setScalar(1.25); st.add(fl);
    for (let i = 0; i < 4; i++) { const pts = [[0, .006], [.06, .046], [.076, .106], [.044, .14], [.004, .124], [-.035, .142], [-.074, .112], [-.058, .048]]; const p = petalPart(pts, paintMat(0xeee0d6, 0xb59c92), .010, .7); p.rotation.z = i * PI / 2 + .55; fl.add(p); }
    const c2 = inked(new THREE.SphereGeometry(.038, 16, 12), paintMat(0xf2dc8c, 0xc9a85a), .007, fl); c2.position.z = .03;
    st.rotation.z = -.42; st.position.set(.60, .44, .14);
  }
  return M;
}
/* 形を育ちに合わせる。m: 0=まる 1=立ち姿、limb: 手足の育ち、leaf / bloom: 双葉と花 */
function shapeNcho(M, m, limb, leaf, bloom) {
  const key = Math.round(m * 200) + Math.round(limb * 100) * 1000 + Math.round(leaf * 100) * 1e6 + Math.round(bloom * 100) * 1e9;
  if (key === M.shapeKey) return; M.shapeKey = key; M.m = m;
  const pos = M.body.geometry.attributes.position;
  for (let i = 0; i < pos.array.length; i++) pos.array[i] = BODY_DOME[i] + (BODY_STAND[i] - BODY_DOME[i]) * m;
  pos.needsUpdate = true; M.body.geometry.computeVertexNormals(); M.body.geometry.computeBoundingSphere();
  const H = lerp(.72, 1.345, m), lift = limb * m * .02;
  M.height = H; M.bodyMat.uniforms.height.value = H;
  /* 顔：まぜたあとの体の表面に、正面から当てて置く */
  const fx = lerp(.152, .174, m), fy = lerp(.432, .925, m), my = lerp(.368, .855, m);
  const hit = (x, y) => { FACE_RAY.ray.origin.set(x, y, 2); const h = FACE_RAY.intersectObject(FACE_PROBE(M.body.geometry), false)[0]; return h ? h.point.z : .4; };
  M.eyes.forEach((e, i) => { const x = (i ? 1 : -1) * fx, z = hit(x, fy);
    const nx = (hit(x + .03, fy) - hit(x - .03, fy)) / .06, ny = (hit(x, fy + .03) - hit(x, fy - .03)) / .06;
    e.position.set(x, fy, z - .002); e.rotation.set(Math.atan(ny) * .9, Math.atan(-nx) * .9, 0, 'YXZ'); });
  M.mouth.position.set(0, my, hit(0, my) + .005);
  /* 手：まるい体では脇の小さなこぶ、立つと下へ垂れる */
  const ay = lerp(.31, .66, m);
  M.arms.forEach(({ g, s }) => { const r = lerp(sideR(fDome, lerp(.31, ay, 0), s * PI / 2), sideR(fStand, lerp(ay, .66, m), s * PI / 2), m);
    g.position.set(s * (r - .035), ay, .03); g.scale.setScalar(Math.max(.001, limb)); g.userData.rz = s * lerp(.95, .50, m); g.rotation.set(0, 0, g.userData.rz); g.visible = limb > .02; });
  M.feet.forEach(({ g, s }) => { g.position.set(s * lerp(.24, .185, m), lerp(.045, .072, m), lerp(.30, .11, m)); g.scale.setScalar(Math.max(.001, limb)); g.userData.base = g.position.clone(); g.visible = limb > .02; });
  M.head.position.set(0, H - .006, 0);
  /* 双葉 → 花 */
  M.sprout.visible = leaf > .02; M.sprout.scale.setScalar(Math.max(.001, leaf));
  M.flower.visible = bloom > .02; M.flower.scale.setScalar(Math.max(.001, bloom * 1.45)); M.flower.position.y = .175 + bloom * .035;
  M.petals.forEach((p, i) => { p.rotation.x = -(1 - smooth(.2, .9, bloom)) * 1.1 * (i % 2 ? 1 : -1) * (i < 2 ? 1 : -1) * .6; });
}
