/* ================= 水槽：砂・石・流木・水草・水面・泡 ================= */
const TEX = {};
const loading = new THREE.LoadingManager();
const texReady = new Promise(res => { loading.onLoad = res; loading.onError = () => setTimeout(res, 200); setTimeout(res, 8000); });
function loadTex(name) {
  const t = new THREE.TextureLoader(loading).load('a/' + name + '.webp');
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; TEX[name] = { value: t }; return TEX[name];
}
const sandH = (x, z) => (vnoise(x * .42 + 3, 0, z * .42) - .5) * .2 + (vnoise(x * 1.3, 1, z * 1.3) - .5) * .05 + smooth(-3, -8, z) * .55;

/* 石：c 中心, r 半径, moss こけの量 */
const ROCKS = [
  { c: [-3.85, .08, .75], r: [1.2, .72, .9], moss: 1, seed: 3 },       // 左手前のこけ石
  { c: [-3.05, -.05, 1.95], r: [.78, .56, .62], moss: 0, seed: 11 },   // 左下の黒い石
  { c: [-1.3, -.03, 1.35], r: [.36, .27, .3], moss: 0, seed: 43 },     // 手前の小石
  { c: [-1.05, .1, -2.6], r: [1.02, .72, .8], moss: 1, seed: 13 },     // まんなか左のこけ石
  { c: [-1.6, .28, -5.2], r: [1.05, .85, .75], moss: .25, seed: 17 },
  { c: [4.3, .12, -.45], r: [.98, .82, .82], moss: 0, seed: 7 },       // 右の大きな黒い石
  { c: [5.35, .45, -3.0], r: [1.15, .95, .95], moss: .15, seed: 19 },
  { c: [6.3, .3, .2], r: [1.0, .75, .9], moss: .5, seed: 23 },
  { c: [-6.2, .3, -.6], r: [1.3, .9, 1.0], moss: .9, seed: 29 },
  { c: [2.0, .35, -6.4], r: [1.3, 1.0, .9], moss: .8, seed: 31 },
  { c: [-4.6, .2, -4.6], r: [1.2, 1.1, 1.0], moss: .8, seed: 37 },
  { c: [2.55, -.03, -1.9], r: [.42, .3, .36], moss: 0, seed: 41 },
  { c: [2.5, -.05, 2.3], r: [.26, .18, .22], moss: 0, seed: 47 },
  { c: [6.4, .2, -5.6], r: [1.5, 1.2, 1.1], moss: .7, seed: 53 },
];
function floorHeight(x, z) {
  let h = sandH(x, z);
  for (const k of ROCKS) {
    const q = ((x - k.c[0]) / (k.r[0] * .97)) ** 2 + ((z - k.c[2]) / (k.r[2] * .97)) ** 2;
    if (q < 1) h = Math.max(h, k.c[1] + k.r[1] * Math.sqrt(1 - q));
  }
  return h;
}
/* 流木（ここは泳いでよける） */
const WOOD = [
  { pts: [[-8.6, 4.5, -1.4], [-5.7, 3.45, -1.5], [-4.15, 2.72, -2.0], [-2.85, 1.92, -2.15], [-2.02, 1.16, -2.35], [-1.3, .35, -2.7]], r: [.78, .3] },
  { pts: [[-4.4, 2.75, -2.0], [-4.9, 1.9, -1.9], [-4.85, .9, -1.6], [-5.4, -.05, -1.2]], r: [.42, .62] },
  { pts: [[-4.0, 2.65, -2.05], [-4.1, 3.3, -2.6], [-3.7, 3.85, -3.1]], r: [.2, .05] },
  { pts: [[-2.6, 1.7, -2.2], [-2.9, .9, -2.9], [-2.6, .0, -3.5]], r: [.24, .14] },
];
const HIDES = [[-3.4, -3.8], [-1.4, -4.1], [-5.2, -3.7], [5.0, -3.6], [1.2, -5.6], [3.2, -5.0], [-3.0, -5.6], [4.6, -.9], [-.2, -4.4]];

/* ---- 砂 ---- */
function buildSand() {
  const w = TANK.x1 - TANK.x0, d = TANK.z1 - TANK.z0, g = new THREE.PlaneGeometry(w, d, 220, 220);
  g.rotateX(-Math.PI / 2); g.translate((TANK.x0 + TANK.x1) / 2, 0, (TANK.z0 + TANK.z1) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, sandH(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(`
    varying vec3 vW, vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
    varying vec3 vW, vN;
    float hgt(vec2 q){ return vn(vec3(q * 17., 0.)) * .6 + vn(vec3(q * 41., 3.)) * .4; }
    void main(){
      float dist = length(vW - cameraPosition);
      float e = .015, h = hgt(vW.xz);
      float k = smoothstep(17., 6., dist);
      vec3 N = normalize(vN + vec3(h - hgt(vW.xz + vec2(e, 0.)), 0., h - hgt(vW.xz + vec2(0., e))) * 1.3 * k);
      float patchy = fbm(vec3(vW.xz * .8, 1.));
      vec3 alb = mix(vec3(.80,.72,.64), vec3(.93,.86,.78), smoothstep(.3, .72, patchy));
      float g1 = vn(vec3(vW.xz * 26., 2.)), g2 = vn(vec3(vW.xz * 55., 8.));
      alb *= 1. + ((g1 - .5) * .34 + (g2 - .5) * .24) * k;
      alb = mix(alb, vec3(.56,.50,.42), smoothstep(.76, .84, vn(vec3(vW.xz * 19., 5.))) * .5 * k);
      alb = mix(alb, vec3(1.,.98,.92), smoothstep(.8, .87, vn(vec3(vW.xz * 23., 11.))) * .8 * k);
      float wrap = clamp(dot(N, uKey), 0., 1.);
      vec3 col = alb * (mix(vec3(.58,.62,.70), vec3(1.02,.97,.95), wrap));
      col *= blobShadow(vW);
      col += vec3(.95,.93,.82) * caustic(vW) * .3;
      gl_FragColor = vec4(applyWater(col, vW), 1.);
    }`));
  scene.add(m);
}
/* ---- 小石 ---- */
function buildPebbles() {
  const R = seeded(101), bases = [0, 1, 2, 3].map(k => {
    const g = new THREE.IcosahedronGeometry(1, k < 3 ? 0 : 1), p = g.attributes.position, m = new Map(), pos = [], idx = [];
    for (let i = 0; i < p.count; i++) {
      const key = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3);
      if (!m.has(key)) { m.set(key, pos.length / 3); const s = .8 + .4 * vnoise(p.getX(i) * 1.7 + k * 9, p.getY(i) * 1.7, p.getZ(i) * 1.7); pos.push(p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); }
      idx.push(m.get(key));
    }
    const out = makeGeo(pos, null, idx); return out;
  });
  const pos = [], nor = [], col = [], idx = [];
  const tints = [[.92,.85,.77], [.85,.79,.74], [.99,.94,.86], [.76,.69,.62], [.94,.82,.70], [.88,.86,.86], [.97,.91,.81]];
  const n = LITE ? 2600 : 6500;
  const q = new THREE.Quaternion(), e = new THREE.Euler(), v = V3(), s = V3(), mm = new THREE.Matrix4(), nm = new THREE.Matrix3();
  for (let i = 0; i < n; i++) {
    const near = i < n * .72;
    const x = near ? R(-5.2, 5.2) : R(TANK.x0 + .2, TANK.x1 - .2), z = near ? R(-3, 4) : R(TANK.z0 + .2, 8);
    const big = R() < .005, r = big ? R(.09, .16) : R(.022, .05) * (R() < .1 ? 1.5 : 1);
    const b = bases[big ? 3 : i % 3], bp = b.attributes.position, bn = b.attributes.normal, t = tints[R(tints.length) | 0], sh = R(.88, 1.12);
    if (floorHeight(x, z) > sandH(x, z) + .02) continue;
    mm.compose(v.set(x, sandH(x, z) + r * .22, z), q.setFromEuler(e.set(R(-.3, .3), R(6.3), R(-.3, .3))), s.set(r * R(.9, 1.4), r * R(.55, .85), r * R(.8, 1.2)));
    nm.getNormalMatrix(mm);
    const base = pos.length / 3;
    for (let k = 0; k < bp.count; k++) {
      v.fromBufferAttribute(bp, k).applyMatrix4(mm); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(bn, k).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      col.push(t[0] * sh, t[1] * sh, t[2] * sh);
    }
    for (let k = 0; k < b.index.count; k++) idx.push(base + b.index.getX(k));
  }
  scene.add(new THREE.Mesh(makeGeo(pos, nor, idx, { tint: [col, 3] }), mat(`
    attribute vec3 tint; varying vec3 vW, vN, vC; void main(){ vW = position; vN = normal; vC = tint; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
    varying vec3 vW, vN, vC;
    void main(){
      vec3 N = normalize(vN);
      vec3 alb = vC * (.88 + .26 * vn(vW * 38.));
      vec3 col = alb * mix(vec3(.66,.67,.74), vec3(1.05,1.01,.97), clamp(dot(N, uKey) * .6 + .4, 0., 1.));
      col *= blobShadow(vW);
      col += vec3(.95,.97,.80) * caustic(vW) * .36 * max(N.y, 0.);
      col += vec3(.2) * pow(max(dot(N, normalize(uKey + normalize(cameraPosition - vW))), 0.), 30.);
      gl_FragColor = vec4(applyWater(col, vW), 1.);
    }`)));
}
/* ---- 石 ---- */
function rockPoint(k, d, out) {
  const s = 1 + (vnoise(d.x * 1.6 + k.seed, d.y * 1.6, d.z * 1.6) - .5) * .34 + (vnoise(d.x * 4 + k.seed, d.y * 4, d.z * 4) - .5) * .11 * (k.moss ? 1 : .35);
  return out.set(k.c[0] + d.x * k.r[0] * s, k.c[1] + d.y * k.r[1] * s, k.c[2] + d.z * k.r[2] * s);
}
function buildRocks() {
  const rc = loadTex('rock_c'), rn = loadTex('rock_n');
  const material = (moss, tone) => mat(`
    varying vec3 vW, vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
    uniform sampler2D tC, tN; uniform float uMoss; uniform vec3 uTone; varying vec3 vW, vN;
    void main(){
      cutAway(vW);
      vec3 N = normalize(vN), bl = pow(abs(N), vec3(4.)); bl /= bl.x + bl.y + bl.z;
      float sc = .46;
      vec3 alb = texture2D(tC, vW.zy * sc).rgb * bl.x + texture2D(tC, vW.xz * sc).rgb * bl.y + texture2D(tC, vW.xy * sc).rgb * bl.z;
      vec3 tx = texture2D(tN, vW.zy * sc).xyz * 2. - 1., ty = texture2D(tN, vW.xz * sc).xyz * 2. - 1., tz = texture2D(tN, vW.xy * sc).xyz * 2. - 1.;
      N = normalize(N + (vec3(0., tx.y, tx.x) * bl.x + vec3(ty.x, 0., ty.y) * bl.y + vec3(tz.x, tz.y, 0.) * bl.z) * (.1 + .65 * uMoss));
      float lum = dot(alb, vec3(.333));
      alb = (vec3(.57,.56,.53) + (mix(vec3(lum), alb, .4) - .36) * (.8 + uMoss)) * uTone;
      float m = smoothstep(.05, .5, normalize(vN).y + (fbm(vW * 2.6) - .5) * 1.5 - (1. - uMoss) * .9) * step(.01, uMoss);
      vec3 mc = mix(vec3(.32,.48,.17), vec3(.66,.80,.33), fbm(vW * 7.)) * (.8 + .42 * vn(vW * 34.));
      alb = mix(alb, mc, m);
      float wrap = clamp(dot(N, uKey) * .55 + .45, 0., 1.);
      vec3 col = alb * mix(vec3(.46,.56,.62), vec3(1.12,1.07,.96), wrap);
      col *= .72 + .28 * smoothstep(0., .55, vW.y + .15);
      col *= blobShadow(vW);
      col += vec3(.9,.97,.72) * caustic(vW) * .34 * max(N.y, 0.);
      col += vec3(.75,.9,.6) * pow(1. - abs(dot(N, normalize(cameraPosition - vW))), 3.) * .22 * m;
      gl_FragColor = vec4(applyWater(col, vW), 1.);
    }`, { tC: rc, tN: rn, uMoss: { value: moss }, uTone: { value: new THREE.Color(...tone) } });
  const unit = new THREE.IcosahedronGeometry(1, LITE ? 14 : 20), up = unit.attributes.position;
  const d = V3(), o = V3();
  for (const k of ROCKS) {
    const m = new Map(), pos = [], idx = [];
    for (let i = 0; i < up.count; i++) {
      const key = Math.round(up.getX(i) * 4096) + ',' + Math.round(up.getY(i) * 4096) + ',' + Math.round(up.getZ(i) * 4096);
      if (!m.has(key)) { m.set(key, pos.length / 3); d.fromBufferAttribute(up, i).normalize(); rockPoint(k, d, o); pos.push(o.x, o.y, o.z); }
      idx.push(m.get(key));
    }
    scene.add(new THREE.Mesh(makeGeo(pos, null, idx), material(k.moss, k.moss > .4 ? [.86, .90, .86] : [.74, .78, .90])));
  }
}
/* ---- 流木 ---- */
function buildWood() {
  const wc = loadTex('wood_c'), wn = loadTex('wood_n');
  const pos = [], uv = [], idx = [];
  WOOD.forEach((w, wi) => {
    const curve = new THREE.CatmullRomCurve3(w.pts.map(p => V3(...p))), seg = 90, sides = 22, fr = curve.computeFrenetFrames(seg, false), base = pos.length / 3, len = curve.getLength();
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, p = curve.getPointAt(t);
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * Math.PI * 2, n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
        const r = lerp(w.r[0], w.r[1], t) * (1 + (vnoise(Math.cos(a) * 2.2 + wi * 5, Math.sin(a) * 2.2, t * len * 1.4) - .5) * .7 + (vnoise(Math.cos(a) * 7, Math.sin(a) * 7, t * len * 2.2) - .5) * .28) * (i === seg || i === 0 ? .6 : 1);
        pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); uv.push(j / sides, t * len * .32);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const a = base + i * (sides + 1) + j, b = a + 1, c = a + sides + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  });
  scene.add(new THREE.Mesh(makeGeo(pos, null, idx, { tuv: [uv, 2] }), mat(`
    attribute vec2 tuv; varying vec3 vW, vN; varying vec2 vUv2;
    void main(){ vW = position; vN = normal; vUv2 = tuv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
    uniform sampler2D tC, tN; varying vec3 vW, vN; varying vec2 vUv2;
    void main(){
      cutAway(vW);
      vec2 q = vec2(vUv2.y, vUv2.x * 2.);
      vec3 N = normalize(vN);
      vec3 t = texture2D(tN, q).xyz * 2. - 1.;
      N = normalize(N + vec3(t.x, t.y, 0.) * .6);
      vec3 tx = texture2D(tC, q).rgb;
      vec3 alb = mix(vec3(.15,.12,.11), vec3(.42,.33,.27), smoothstep(.2, .8, dot(tx, vec3(.333)))) * (.7 + .6 * vn(vW * vec3(6., 14., 6.)));
      float bark = vn(vec3(vUv2.x * 46. + vn(vW * 2.5) * 5., vUv2.y * 6., 1.));
      alb *= .62 + .7 * smoothstep(.2, .8, bark);
      N = normalize(N + vec3(bark - .5, (bark - .5) * .6, 0.) * .5);
      float moss = smoothstep(.45, .85, normalize(vN).y + (fbm(vW * 2.4) - .42) * 2.);
      alb = mix(alb, vec3(.30,.44,.14) * (.7 + .7 * vn(vW * 30.)), moss);
      float wrap = clamp(dot(N, uKey) * .55 + .45, 0., 1.);
      vec3 col = alb * mix(vec3(.5,.58,.66), vec3(1.14,1.08,1.0), wrap);
      col += vec3(.9,.95,.7) * caustic(vW) * .3 * max(N.y, 0.);
      col += vec3(.9,.82,.6) * pow(1. - abs(dot(N, normalize(cameraPosition - vW))), 3.) * .3 * max(N.y + .4, 0.);
      gl_FragColor = vec4(applyWater(col, vW), 1.);
    }`, { tC: wc, tN: wn }, { side: THREE.DoubleSide })));
}

/* ---- 水草 ---- */
function buildPlants() {
  const R = seeded(2024), P = { pos: [], nor: [], col: [], sw: [], lv: [], idx: [] };
  const C = (r, g, b) => [r / 255, g / 255, b / 255];
  const GREEN = { bright: [C(122, 178, 58), C(202, 232, 112)], lime: [C(140, 190, 74), C(214, 236, 138)], mid: [C(70, 134, 70), C(148, 196, 98)], deep: [C(44, 100, 82), C(98, 156, 112)], olive: [C(110, 128, 54), C(176, 184, 92)], teal: [C(62, 122, 104), C(128, 182, 144)], dead: [C(140, 104, 52), C(196, 160, 82)] };
  const up = V3(0, 1, 0), t1 = V3(), t2 = V3(), side = V3(), nrm = V3();
  const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  /* 1枚の葉。dir 向きに len、幅 wid、droop で先が垂れる */
  function leaf(base, dir, len, wid, cols, sway0, sway1, ph, droop = .25, round = false, seg = 6, face = up) {
    const b0 = P.pos.length / 3, d = dir.clone().normalize();
    side.crossVectors(d, face); if (side.lengthSq() < .01) side.set(1, 0, 0); side.normalize();
    const col = lerp3(cols[0], cols[1], R(.9)), sh = R(.86, 1.14), pts = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg; pts.push(V3().copy(base).addScaledVector(d, len * t).addScaledVector(up, -droop * len * t * t)); }
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const w = wid * .5 * (round ? Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) + .04 : Math.pow(Math.sin(Math.PI * (t * .9 + .05)), .85) * (1 - t * .25));
      t1.subVectors(pts[Math.min(seg, i + 1)], pts[Math.max(0, i - 1)]).normalize(); nrm.crossVectors(side, t1).normalize(); if (nrm.y < 0) nrm.negate();
      const c = lerp3(col, cols[1], t * .5);
      for (let j = -1; j <= 1; j++) {
        const p = t2.copy(pts[i]).addScaledVector(side, w * j).addScaledVector(nrm, Math.abs(j) * w * .45);
        P.pos.push(p.x, p.y, p.z);
        const n = V3().copy(nrm).addScaledVector(side, -j * .45).normalize(); P.nor.push(n.x, n.y, n.z);
        P.col.push(c[0] * sh, c[1] * sh, c[2] * sh); P.sw.push(lerp(sway0, sway1, t), ph); P.lv.push(j, t);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < 2; j++) { const a = b0 + i * 3 + j, b = a + 1, c = a + 3, e = c + 1; P.idx.push(a, b, c, b, e, c); }
  }
  /* 有茎草：茎に葉が対になってつく（原画の左右の明るい水草） */
  function stem(x, z, h, o = {}) {
    h *= .9; const y0 = floorHeight(x, z) - .05, ph = R(6.3), lx = o.lx ?? R(-.5, .5), lz = o.lz ?? R(-.3, .3), cols = o.cols || GREEN.bright;
    const at = t => V3(x + lx * t * t, y0 + h * t, z + lz * t * t), n = Math.max(4, Math.round(h * (o.dens || 3.4)));
    for (let i = 1; i <= n; i++) {
      const t = i / n, p = at(t), q = at((i - 1) / n), sw = t * t * Math.min(1, h / 3);
      const stemDir = V3().subVectors(p, q), L = stemDir.length();
      leaf(q, stemDir, L * 1.02, .035, [C(84, 120, 46), C(150, 176, 84)], (i - 1) / n * sw, sw, ph, 0, false, 2, V3(0, 0, 1));
      const rot = i * 1.9 + ph, k = i === n ? 4 : 2;
      for (let j = 0; j < k; j++) {
        const a = rot + j * Math.PI * 2 / k, d = V3(Math.cos(a), R(.2, .85), Math.sin(a));
        const sz = (o.leaf || .62) * R(.75, 1.25) * (1 - .3 * t);
        leaf(p, d, sz, sz * R(.25, .34), cols, sw, sw + .25, ph + j, R(.15, .5));
      }
    }
  }
  /* 細長い草 */
  function grass(x, z, h, n, cols = GREEN.mid, spread = .35) {
    for (let i = 0; i < n; i++) {
      const bx = x + R(-spread, spread), bz = z + R(-spread, spread), len = h * R(.55, 1.1);
      const d = V3(R(-.28, .28), 1, R(-.22, .22));
      leaf(V3(bx, floorHeight(bx, bz) - .05, bz), d, len, R(.06, .12), cols, 0, Math.min(1.2, len / 2.6), R(6.3), R(.02, .22), false, 10, V3(R(-.5, .5), 0, 1));
    }
  }
  /* 丸い葉 */
  function roundPlant(x, z, s, n, cols = GREEN.teal) {
    const y = floorHeight(x, z);
    for (let i = 0; i < n; i++) {
      const a = R(6.3), up2 = R(.3, 1), L = s * R(.5, 1.3), base = V3(x + R(-.2, .2), y - .03, z + R(-.2, .2));
      const d = V3(Math.cos(a) * (1.1 - up2), up2, Math.sin(a) * (1.1 - up2)).normalize(), tip = base.clone().addScaledVector(d, L), ph = R(6.3);
      leaf(base, d, L, .03, [C(80, 122, 58), C(130, 170, 80)], 0, .25, ph, 0, false, 3, V3(0, 0, 1));
      const sz = s * R(.4, .65);
      leaf(tip, V3(Math.cos(a), R(-.1, .5), Math.sin(a)), sz, sz * R(.68, .85), cols, .25, .42, ph, R(0, .3), true, 7);
    }
  }
  /* こんもりした茂み */
  function bush(x, z, s, n, cols = GREEN.mid) {
    const y = floorHeight(x, z);
    for (let i = 0; i < n; i++) {
      const a = R(6.3), e = R(.05, 1.45), r = s * Math.pow(R(), .6);
      const p = V3(x + Math.cos(a) * r * Math.cos(e) * .8, y + r * Math.sin(e) * .9, z + Math.sin(a) * r * Math.cos(e) * .8);
      const d = V3(Math.cos(a) * Math.cos(e) + R(-.4, .4), Math.sin(e) + R(-.2, .5), Math.sin(a) * Math.cos(e) + R(-.4, .4));
      const sz = R(.2, .42) * Math.min(1.3, s);
      leaf(p, d, sz, sz * R(.3, .45), cols, r / s * .3, r / s * .3 + .18, R(6.3), R(.1, .4), false, 4);
    }
  }
  function carpet(x, z, rad, n, cols = GREEN.lime) {
    for (let i = 0; i < n; i++) {
      const a = R(6.3), r = rad * Math.sqrt(R()), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * .7;
      const p = V3(px, floorHeight(px, pz) + R(0, .05), pz), sz = R(.055, .12);
      leaf(p, V3(R(-1, 1), R(.2, 1), R(-1, 1)), sz, sz * R(.55, .8), cols, .02, .1, R(6.3), .2, true, 3);
    }
  }

  /* 原画の構図：左の明るい茂み（流木の後ろ、水面近くまで） */
  [[-6.6, -3.0, 5.6], [-5.9, -3.9, 5.9], [-5.3, -3.2, 4.9], [-4.6, -4.4, 5.3], [-4.0, -3.6, 3.7], [-6.9, -1.8, 4.6], [-7.6, -3.6, 5.2], [-3.4, -4.8, 3.4], [-6.0, -5.6, 5.6], [-7.8, -5.0, 5.4], [-5.0, -6.4, 5.0]].forEach(([x, z, h], i) => stem(x, z, h * R(.93, 1.02), { lx: R(.1, .8), leaf: .8, dens: 3.8, cols: i % 4 === 3 ? GREEN.mid : GREEN.bright }));
  [[-6.2, -2.7, 4.4], [-5.5, -4.6, 4.6], [-4.3, -3.0, 3.0], [-6.6, -4.3, 4.0], [-5.0, -.9, 1.9]].forEach(([x, z, h]) => stem(x, z, h, { leaf: .78, dens: 3.6, lx: R(.2, .7) }));
  [[-5.6, -.4, 3.6], [-6.5, -.6, 2.2], [-6.6, .8, 3.3]].forEach(([x, z, h]) => stem(x, z, h, { leaf: .55, lx: R(-.3, .5) }));
  /* 右の明るい水草 */
  [[5.45, -.9, 4.3], [5.85, -1.9, 5.0], [5.6, -3.3, 4.3], [6.6, -.6, 3.9], [7.0, -3.0, 5.4], [5.9, -4.4, 4.9], [4.9, -4.3, 3.0], [5.2, -.2, 2.3]].forEach(([x, z, h]) => stem(x, z, h, { lx: R(-.7, -.1), leaf: .82, dens: 3.8 }));
  [[5.0, -2.9, 2.6], [6.2, -2.5, 3.4]].forEach(([x, z, h]) => stem(x, z, h, { leaf: .72, lx: R(-.5, .1) }));
  /* 奥：背の高い草と茂み。まんなかは低くして水の奥行きを見せる */
  for (let i = 0; i < 34; i++) {
    const x = R(-8.6, 8.6), z = R(-8.3, -6.2), mid = Math.abs(x) < 3.4;
    grass(x, z, mid ? R(.9, 2.1) : R(2.4, 4.6), mid ? 9 : 13, R() < .5 ? GREEN.deep : GREEN.mid, .5);
  }
  for (let i = 0; i < 46; i++) {
    const x = R(-8.4, 8.4), z = R(-7.6, -4.2), mid = Math.abs(x) < 3;
    bush(x, z, mid ? R(.4, .85) : R(.8, 1.5), 110, [GREEN.mid, GREEN.deep, GREEN.teal, GREEN.olive][R(4) | 0]);
  }
  [[-2.6, -5.0, 2.3], [2.7, -5.4, 2.8], [3.6, -6.6, 3.6], [-3.2, -6.9, 3.9], [4.6, -5.8, 3.3], [.4, -7.2, 1.8], [7.8, -6.0, 4.6]].forEach(([x, z, h]) => stem(x, z, h, { cols: R() < .5 ? GREEN.mid : GREEN.lime, leaf: .5 }));
  /* 中景 */
  [[-1.9, -6.9, 3.1], [-.7, -7.7, 2.6], [.9, -6.2, 2.4], [2.3, -7.1, 3.3], [3.1, -5.0, 2.9], [-3.3, -5.9, 3.3]].forEach(([x, z, h]) => stem(x, z, h, { cols: R() < .5 ? GREEN.mid : GREEN.deep, leaf: .6, dens: 4 }));
  [[-1.2, -6.0], [.3, -5.6], [1.7, -6.4], [-2.2, -7.4], [2.4, -4.6]].forEach(([x, z]) => bush(x, z, R(.8, 1.15), 170, R() < .5 ? GREEN.mid : GREEN.deep));
  grass(-.6, -6.6, 2.6, 16, GREEN.deep, .4); grass(1.4, -7.4, 3.0, 16, GREEN.mid, .4);
  bush(-2.6, -3.9, .9, 190, GREEN.mid); bush(.85, -4.6, .75, 150, GREEN.lime); bush(3.9, -3.0, 1.0, 200, GREEN.mid);
  bush(-4.2, .7, .5, 80, GREEN.olive); bush(4.6, -1.6, .7, 130, GREEN.lime);
  roundPlant(2.55, -3.3, .9, 16); roundPlant(-4.5, -2.0, .8, 12, GREEN.mid); roundPlant(-6.4, 2.6, .9, 12); roundPlant(6.7, 2.2, .9, 12, GREEN.mid);
  grass(3.6, -4.2, 2.0, 22, GREEN.lime, .3); grass(-3.1, -2.9, 1.4, 16, GREEN.olive, .25); grass(5.0, .9, 1.2, 12, GREEN.mid, .25);
  grass(-7.6, 2.0, 2.6, 16, GREEN.deep, .4); grass(7.8, 1.4, 3.0, 16, GREEN.deep, .4);
  /* 手前のぼけた葉（原画の左下・右下） */
  stem(-4.35, 1.2, 3.1, { lx: .35, leaf: .82, dens: 3.0 }); stem(-4.7, -.2, 3.9, { lx: .45, leaf: .85, dens: 3.0 });
  stem(2.75, 3.35, .72, { lx: -.3, leaf: .72, dens: 5 }); stem(3.35, 2.9, .9, { lx: -.4, leaf: .66, dens: 4.5 });
  stem(-.95, 3.3, .3, { leaf: .42, dens: 10 }); stem(5.0, .9, 2.3, { lx: -.5, leaf: .7 });
  grass(-5.6, 4.2, 1.6, 10, GREEN.lime, .4); grass(5.9, 4.4, 1.5, 9, GREEN.lime, .4);
  /* じゅうたん草 */
  [[-2.0, -1.7, .7], [3.2, -1.6, .8], [-.2, -3.8, 1.0], [-4.1, 1.9, .9], [4.2, 1.3, .7], [1.6, -5.0, 1.2], [-2.6, 1.3, .45], [3.4, .9, .5], [-6.0, -.8, 1.0], [6.0, -5.0, 1.2]].forEach(([x, z, r]) => carpet(x, z, r, r * r * 260 | 0));
  /* 石の上のこけ：小さな葉をびっしり */
  const d = V3(), o = V3();
  for (const k of ROCKS) {
    if (k.moss < .5) continue;
    const n = (LITE ? 450 : 1000) * k.r[0] * k.r[2] | 0;
    for (let i = 0; i < n; i++) {
      d.set(R(-1, 1), R(-.1, 1), R(-1, 1)).normalize();
      if (d.y + (vnoise(d.x * 3 + k.seed, d.y * 3, d.z * 3) - .5) * 1.4 < .42) continue;
      rockPoint(k, d, o);
      const nn = V3(d.x / k.r[0], d.y / k.r[1], d.z / k.r[2]).normalize(), sz = R(.04, .085);
      leaf(o.clone().addScaledVector(nn, -.012), nn.add(V3(R(-.7, .7), R(-.2, .7), R(-.7, .7))), sz, sz * .42, [C(104, 150, 58), C(196, 222, 104)], 0, .03, R(6.3), .2, false, 2);
    }
  }
  /* 落ち葉 */
  [[.1, .9], [-1.3, 2.2], [2.2, -1.0], [4.0, -2.2], [-3.9, 1.6], [.9, -2.3], [-.9, -4.0]].forEach(([x, z]) => {
    const a = R(6.3), y = floorHeight(x, z) + .03;
    leaf(V3(x, y, z), V3(Math.cos(a), .02, Math.sin(a)), R(.3, .5), R(.14, .22), GREEN.dead, 0, 0, 0, .05);
  });
  /* 根もとの堆積物 */
  carpet(-5.2, -3.3, .9, 60, GREEN.dead); carpet(5.9, -1.8, .8, 50, GREEN.dead); carpet(-2.0, -5.5, 1.0, 50, GREEN.dead);

  scene.add(new THREE.Mesh(makeGeo(P.pos, P.nor, P.idx, { tint: [P.col, 3], sw: [P.sw, 2], lv: [P.lv, 2] }), mat(`
    attribute vec3 tint; attribute vec2 sw, lv; uniform vec4 uBlob[10];
    varying vec3 vW, vN, vC; varying vec2 vL; varying float vZ;
    void main(){
      vec3 p = position; float s = sw.x, ph = sw.y;
      p.x += (sin(uTime * .62 + ph + p.y * .55 + p.x * .3) * .13 + sin(uTime * 1.7 + ph * 2.3) * .022) * s;
      p.z += sin(uTime * .48 + ph * 1.3 + p.y * .4) * .09 * s;
      p.y += sin(uTime * 1.2 + ph + lv.y * 3.) * .012 * s;
      for (int i = 0; i < 10; i++) {
        vec3 d = p - uBlob[i].xyz; float l = length(d), r = uBlob[i].w * 1.75;
        if (l < r) p += d / max(l, .01) * pow(1. - l / r, 2.) * .75 * min(s, 1.);
      }
      vW = p; vN = normal; vC = tint; vL = lv;
      vec4 mv = viewMatrix * vec4(p, 1.); vZ = -mv.z; gl_Position = projectionMatrix * mv;
    }`, `
    varying vec3 vW, vN, vC; varying vec2 vL; varying float vZ;
    void main(){
      nearFade(vZ, 1.6, 3.4); cutAway(vW);
      vec3 V = normalize(cameraPosition - vW), N = normalize(vN);
      if (dot(N, V) < 0.) N = -N;
      float vein = smoothstep(.13, .0, abs(vL.x)) * .14 + smoothstep(.35, .5, abs(fract(vL.y * 5. - abs(vL.x) * 1.3) - .5)) * .06;
      vec3 alb = vC * (1. + vein) * (.9 + .2 * vn(vW * 9.));
      float wrap = clamp(dot(N, uKey) * .5 + .5, 0., 1.);
      vec3 col = alb * mix(vec3(.46,.62,.66), vec3(1.08,1.05,.90), wrap);
      col += alb * vec3(.7,.85,.25) * (pow(max(dot(-V, uSun), 0.), 2.) * .5 + .08) * (.6 + .4 * vL.y);
      col *= .7 + .3 * smoothstep(-.1, 1.1, vW.y);
      col += vec3(.8,.95,.55) * caustic(vW) * .2;
      col += vec3(.8,.95,.85) * pow(max(dot(N, normalize(uSun + V)), 0.), 18.) * .35;
      gl_FragColor = vec4(applyWater(col, vW), 1.);
    }`, {}, { side: THREE.DoubleSide })));
}

/* ---- 水の奥、部屋（水槽の外から見たとき） ---- */
function buildBackdrop() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), mat(`
    varying vec3 vW; void main(){ vec4 w = vec4(position + cameraPosition, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `
    varying vec3 vW;
    void main(){
      vec3 ro = cameraPosition, d = normalize(vW - ro);
      vec3 inv = 1. / (d + vec3(1e-5)), a = (TMIN - ro) * inv, b = (TMAX - ro) * inv, mn = min(a, b), mx = max(a, b);
      float tn = max(max(mn.x, mn.y), max(mn.z, 0.)), tf = min(min(mx.x, mx.y), mx.z);
      vec3 room = mix(vec3(.10,.13,.17), vec3(.30,.36,.42), smoothstep(-.5, .5, d.y));
      room += vec3(.10,.09,.07) * pow(max(dot(d, normalize(vec3(-.6, .5, -.6))), 0.), 4.);
      vec3 c = room;
      if (tf > tn) {
        c = waterColor(d);
        float az = atan(d.x, -d.z);
        float top = .045 + .06 * smoothstep(.1, .5, abs(az)) + (fbm(vec3(az * 7., 0., 2.)) - .5) * .13;
        float f1 = smoothstep(.035, -.05, d.y - top + (fbm(vec3(az * 19., d.y * 42., 5.)) - .5) * .09);
        c = mix(c, mix(vec3(.19,.42,.34), vec3(.50,.70,.42), fbm(vec3(az * 27., d.y * 60., 9.))), f1 * .72 * smoothstep(-.45, -.12, d.y));
        vec2 g = vec2(az * 30. + d.y * 9., d.y * 55.);
        c += vec3(.25,.3,.18) * smoothstep(.72, .9, vn(vec3(g, uTime * .09))) * f1 * .35;
      }
      gl_FragColor = vec4(c, 1.);
    }`, {}, { side: THREE.BackSide, depthWrite: false, depthTest: false }));
  m.renderOrder = -10; m.frustumCulled = false; scene.add(m);
}
/* ---- 水面 ---- */
let surfaceMat = null;
function buildSurface() {
  const g = new THREE.PlaneGeometry(TANK.x1 - TANK.x0, TANK.z1 - TANK.z0);
  g.rotateX(Math.PI / 2); g.translate((TANK.x0 + TANK.x1) / 2, TANK.H, (TANK.z0 + TANK.z1) / 2);
  const m = new THREE.Mesh(g, mat(`
    varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
    varying vec3 vW;
    float wave(vec2 q){
      float t = uTime;
      return sin(q.x * 1.3 + q.y * .9 + t * 1.1) * .25 + sin(q.x * -.8 + q.y * 2.1 + t * 1.5) * .18
        + vn(vec3(q.x * 1.6, q.y * 3.1, t * .55)) * .8 + vn(vec3(q.x * 4.3 + t * .3, q.y * 7.7, t * .9)) * .35;
    }
    void main(){
      vec3 V = vW - cameraPosition; float dist = length(V); V /= dist;
      float e = .06, h = wave(vW.xz);
      vec3 N = normalize(vec3((h - wave(vW.xz + vec2(e, 0.))) / e * .16, -1., (h - wave(vW.xz + vec2(0., e))) / e * .16));
      vec3 c; float a = 1.;
      if (cameraPosition.y < TMAX.y) {
        vec3 rf = reflect(V, N);
        float gl = dot(N, -V);
        c = mix(vec3(.28,.48,.58), vec3(.52,.72,.80), smoothstep(-.3, .05, rf.y));
        c = mix(c, vec3(.86,.94,.98), smoothstep(.42, .08, gl));
        c += vec3(.5,.55,.5) * smoothstep(.62, .95, vn(vec3(vW.x * 1.3 + N.x * 7., vW.z * 3.6 + N.z * 9., uTime * .4))) * .7;
        float s = max(dot(V, normalize(vec3(-.38, .30, -.87))), 0.);
        c += vec3(1.,.95,.75) * (pow(s, 30.) * .35 + pow(s, 6.) * .07);
        c = mix(c, waterColor(V), 1. - exp(-max(dist - 9., 0.) * .1));
        c = mix(c, waterColor(V), smoothstep(TMIN.z + 4., TMIN.z, vW.z));
      } else {
        float fr = pow(1. - abs(dot(N, V)), 3.);
        c = vec3(.75,.9,.95) + vec3(.4) * smoothstep(.7, .95, vn(vec3(vW.xz * 2.2 + N.xz * 6., uTime * .3)));
        a = .06 + .45 * fr;
      }
      gl_FragColor = vec4(c, a);
    }`, {}, { side: THREE.DoubleSide, transparent: true }));
  m.renderOrder = 2; scene.add(m); surfaceMat = m.material;
}
/* ---- 泡と、ただよう小さな粒 ---- */
const bubbleSpots = [[1.5, -2.8, .15, 14], [-2.2, -1.5, .3, 12], [-3.3, -.8, .5, 7], [4.0, -2.0, .3, 12], [-.9, -2.2, .25, 7], [.2, -4.6, .3, 10], [3.4, -.9, .4, 6]];
function buildBubbles() {
  const R = seeded(55), seed = [], base = [], mote = [];
  for (const [x, z, y, n] of bubbleSpots) for (let i = 0; i < n * 3; i++) { base.push(x, y, z); seed.push(R(), R(), R() < .2 ? R(.09, .15) : R(.025, .07), R()); }
  const g = makeGeo(base, [], null, { seed: [seed, 4] }); g.deleteAttribute('normal');
  const bubbles = new THREE.Points(g, mat(`
    attribute vec4 seed; uniform float uPx; varying float vA; varying vec3 vW;
    void main(){
      float life = fract(uTime * (.045 + .05 * seed.x) + seed.y);
      vec3 p = position;
      p.y = mix(position.y, ${TANK.H.toFixed(2)} - .05, life);
      p.x += sin(p.y * 3.1 + seed.w * 20. + uTime) * .09 + (seed.x - .5) * .5 * life;
      p.z += cos(p.y * 2.3 + seed.w * 13.) * .08;
      vW = p; vA = smoothstep(0., .03, life) * smoothstep(1., .93, life);
      vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
      gl_PointSize = min(64., seed.z * 2. * uPx / -mv.z);
    }`, `
    varying float vA; varying vec3 vW;
    void main(){
      vec2 q = gl_PointCoord * 2. - 1.; float r = length(q); if (r > 1.) discard;
      float rim = smoothstep(.45, .98, r), hi = smoothstep(.28, .05, length(q - vec2(-.35, -.4))), lo = smoothstep(.22, .04, length(q - vec2(.3, .45)));
      vec3 c = mix(vec3(.80,.94,.98), vec3(1.), hi + lo);
      float a = (rim * .8 + hi + lo * .6 + .06) * smoothstep(1., .9, r) * vA;
      if (a < .16) discard;
      gl_FragColor = vec4(c, min(a, 1.));
    }`, { uPx: U.uPx }, { transparent: true }));
  bubbles.frustumCulled = false; bubbles.renderOrder = 3; scene.add(bubbles);
  /* あちこちに、ゆっくりのぼる大きめの泡 */
  const lone = [];
  for (let i = 0; i < 46; i++) lone.push(R(-5, 5), .2, R(-4, .6));
  const ls = []; for (let i = 0; i < 46; i++) ls.push(R(), R(), R(.07, .14), R());
  const g3 = makeGeo(lone, [], null, { seed: [ls, 4] }); g3.deleteAttribute('normal');
  const lb = new THREE.Points(g3, bubbles.material); lb.frustumCulled = false; lb.renderOrder = 3; scene.add(lb);
  for (let i = 0; i < 420; i++) mote.push(R(-7, 7), R(.1, 5.6), R(-6, 5));
  const g2 = makeGeo(mote, [], null); g2.deleteAttribute('normal');
  const motes = new THREE.Points(g2, mat(`
    uniform float uPx; varying float vA;
    void main(){
      vec3 p = position; float h = fract(sin(dot(position, vec3(12.9, 78.2, 37.7))) * 4375.5);
      p += vec3(sin(uTime * .13 + h * 40.) * .35 + sin(uTime * .05 + h * 7.) * .3, sin(uTime * .1 + h * 17.) * .25, cos(uTime * .11 + h * 29.) * .3);
      vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((.008 + .013 * h) * uPx / -mv.z, 1., 6.); vA = (.14 + .3 * fract(h * 7.)) * smoothstep(1.5, 3., -mv.z);
    }`, `
    varying float vA; void main(){ float r = length(gl_PointCoord * 2. - 1.); gl_FragColor = vec4(1., .99, .92, vA * smoothstep(1., .2, r)); }`, { uPx: U.uPx }, { transparent: true, depthWrite: false }));
  motes.frustumCulled = false; motes.renderOrder = 3; scene.add(motes);
}
/* ---- ガラスと台（水槽の外に出たときだけ見える） ---- */
const outside = new THREE.Group();
function buildGlass() {
  const { x0, x1, z0, z1, H, y0 } = TANK, w = x1 - x0, d = z1 - z0, top = H + .5;
  const frame = (sx, sy, sz, x, y, z, c) => {
    const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z);
    const m = new THREE.Mesh(g, mat(`varying vec3 vN, vW; void main(){ vN = normal; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      `uniform vec3 uC; varying vec3 vN, vW; void main(){ vec3 N = normalize(vN); float l = .55 + .5 * max(dot(N, uKey), 0.); gl_FragColor = vec4(uC * l * (.92 + .16 * vn(vW * vec3(.6, 9., 9.))), 1.); }`, { uC: { value: new THREE.Color(...c) } }));
    outside.add(m);
  };
  const metal = [.40, .45, .50], wood = [.46, .33, .23];
  for (const x of [x0, x1]) for (const z of [z0, z1]) frame(.14, top - y0, .14, x, (top + y0) / 2, z, metal);
  for (const y of [y0, top]) { for (const z of [z0, z1]) frame(w + .14, .14, .14, 0, y, z, metal); for (const x of [x0, x1]) frame(.14, .14, d, x, y, (z0 + z1) / 2, metal); }
  frame(w + 1.2, .8, d + 1.2, 0, y0 - .47, (z0 + z1) / 2, wood);
  /* 砂の断面 */
  const sandWall = mat(`varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    `varying vec3 vW; void main(){ float k = vn(vW * 14.) * .6 + vn(vW * 37.) * .4; gl_FragColor = vec4(vec3(.62,.54,.42) * (.7 + .6 * k), 1.); }`, {}, { side: THREE.DoubleSide });
  const wall = (ax, az, bx, bz) => {
    const pos = [], idx = [], n = 120;
    for (let i = 0; i <= n; i++) { const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n); pos.push(x, y0, z, x, sandH(x, z), z); }
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    outside.add(new THREE.Mesh(makeGeo(pos, null, idx), sandWall));
  };
  wall(x0, z1, x1, z1); wall(x0, z0, x0, z1); wall(x1, z0, x1, z1); wall(x0, z0, x1, z0);
  /* ガラスの映りこみ */
  const glass = mat(`varying vec3 vW, vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    `varying vec3 vW, vN; void main(){
      vec3 V = normalize(cameraPosition - vW), N = normalize(vN);
      float f = pow(1. - abs(dot(N, V)), 3.);
      float s = vW.x * .33 + vW.z * .33 + vW.y * .55;
      float streak = smoothstep(.9, 1., sin(s * .9)) * .6 + smoothstep(.985, 1., sin(s * 2.3 + 1.)) * .5;
      gl_FragColor = vec4(vec3(.8,.9,1.), .02 + f * .3 + streak * .07);
    }`, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
  for (const [sw, x, z, ry] of [[w, 0, z1, 0], [w, 0, z0, 0], [d, x0, (z0 + z1) / 2, Math.PI / 2], [d, x1, (z0 + z1) / 2, Math.PI / 2]]) {
    const g = new THREE.PlaneGeometry(sw, top - y0); g.rotateY(ry); g.translate(x, (top + y0) / 2, z);
    const m = new THREE.Mesh(g, glass); m.renderOrder = 4; outside.add(m);
  }
  outside.visible = false; scene.add(outside);
}
function buildTank() { buildBackdrop(); buildSand(); buildPebbles(); buildRocks(); buildWood(); buildPlants(); buildSurface(); buildBubbles(); buildGlass(); }
