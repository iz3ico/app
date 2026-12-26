/* ================= 海の景色：背景の水・水面・砂・岩・珊瑚・海藻・貝・泡・粒 ================= */
const loading = new THREE.LoadingManager();
const texReady = new Promise(res => { loading.onLoad = res; loading.onError = () => setTimeout(res, 200); setTimeout(res, 6000); });
const rockTex = new THREE.TextureLoader(loading).load('a/rock_c.webp');
rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping; rockTex.anisotropy = 4;

function makeGeo(pos, idx, nrm, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (idx && idx.length) g.setIndex(idx);
  if (nrm) g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); else if (idx && idx.length) g.computeVertexNormals();
  for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(extra[k][0], extra[k][1]));
  return g;
}
const sandH = (x, z) => (vnoise(x * .33 + 3, 0, z * .33) - .5) * .30 + (vnoise(x * 1.2, 1, z * 1.2) - .5) * .06
  + smooth(13, 24, Math.hypot(x, z + 3)) * 1.2 * vnoise(x * .12, 2, z * .12)
  - .85 * smooth(-.6, -5.5, z);                    // 奥は一段ゆるく下がり、青い水にとける

/* 原画の画素と距離で置く。[u, v(中心), 距離, 横半径px, 縦半径px, 奥行き, 種] */
const ART_ROCKS = [
  [95, 645, 13.0, 190, 215, 1.4, 3], [310, 615, 14.6, 190, 260, 1.5, 11], [465, 745, 13.6, 185, 130, 1.2, 43], [600, 805, 12.4, 110, 80, .8, 13],
  [-60, 800, 10.5, 210, 130, 1.0, 17], [1285, 850, 10.2, 115, 62, .6, 7], [1590, 775, 10.8, 170, 150, 1.1, 19], [1420, 800, 13.5, 150, 80, 1.0, 23],
  [1215, 795, 14.5, 90, 45, .7, 29], [10, 975, 5.3, 160, 92, .35, 31], [250, 1008, 5.0, 140, 58, .3, 37], [1600, 905, 7.0, 150, 80, .5, 41],
  [780, 874, 7.2, 62, 26, .2, 47], [1152, 887, 7.0, 16, 9, .05, 53], [76, 814, 8.2, 24, 15, .1, 59], [1046, 912, 6.4, 13, 8, .04, 61],
];
const ROCKS = [];
for (const [u, v, d, rx, ry, rz, seed] of ART_ROCKS) {
  const c = fromPix(u, v, d), k = d / REF.f;
  if (rx < 70) c.y -= ry * k * .45;                 // 小石は砂に半分うもれる
  ROCKS.push({ c: [c.x, c.y, c.z], r: [rx * k, ry * k, Math.max(rz, rx * k * .8)], seed });
}
/* はじめの画面に入らない所にも、岩場を散らす */
{
  const R = seeded(91);
  const spots = [[-9.5, -1], [-8.2, -6.5], [8.6, -2.5], [9.8, -7.5], [-4.5, -13.5], [1.5, -15], [7.5, -13], [-11, -11], [12, 1], [-11.5, 4], [10.5, 6], [-6, 9.5], [5, 10.5], [-15, -5], [15, -10]];
  for (const [x, z] of spots) {
    const s = R(.9, 2.0);
    ROCKS.push({ c: [x, s * .3 + sandH(x, z), z], r: [s * R(.9, 1.3), s * R(.55, .95), s * R(.8, 1.1)], seed: R(1, 999) | 0 });
    if (R() < .7) ROCKS.push({ c: [x + R(-1.8, 1.8), .1 + sandH(x, z), z + R(-1.4, 1.4)], r: [s * .5, s * .36, s * .5], seed: R(1, 999) | 0 });
  }
  for (let i = 0; i < 26; i++) {      // 遠くの岩の影
    const a = R(0, Math.PI * 2), d = R(19, 34), s = R(1.2, 3.4);
    ROCKS.push({ c: [Math.cos(a) * d, s * .3 - .5, -3 + Math.sin(a) * d], r: [s * R(.8, 1.4), s * R(.6, 1.3), s], seed: R(1, 999) | 0, far: true });
  }
}
function floorHeight(x, z) {
  let h = sandH(x, z);
  for (const k of ROCKS) {
    if (k.far) continue;
    const q = ((x - k.c[0]) / (k.r[0] * 1.02)) ** 2 + ((z - k.c[2]) / (k.r[2] * 1.02)) ** 2;
    if (q < 1) h = Math.max(h, k.c[1] + k.r[1] * Math.sqrt(1 - q));
  }
  return h;
}

/* ---- 背景の水 ---- */
function buildBackdrop() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(90, 40, 24), mat(`
    varying vec3 vW; void main(){ vec4 w = vec4(position + cameraPosition, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `
    varying vec3 vW;
    void main(){
      vec3 d = normalize(vW - cameraPosition);
      vec3 c = waterColor(d);
      float az = atan(d.x, -d.z);
      /* 遠くの岩と珊瑚の影（2段） */
      for (int i = 0; i < 2; i++) {
        float fi = float(i);
        float top = -.055 + fi * -.03 + (vn(vec3(az * (5. + fi * 3.), fi * 9., 2.)) - .5) * .13 + (vn(vec3(az * 23., fi, 7.)) - .5) * .035;
        float f = smoothstep(top + .006, top - .008, d.y) * smoothstep(-.30, -.13, d.y);
        c = mix(c, c * vec3(.80, .86, .96), f * (.55 + .25 * fi));
      }
      /* 水の中の、ゆっくり流れる濃淡 */
      c *= 1. + (vn(vec3(az * 3.2 + uTime * .012, d.y * 7., uTime * .02)) - .5) * .07;
      gl_FragColor = vec4(c, 1.);
    }`, {}, { side: THREE.BackSide, depthWrite: false, depthTest: false }));
  m.renderOrder = -10; m.frustumCulled = false; scene.add(m);
}
/* ---- 水面（下から見上げる） ---- */
function buildSurface() {
  const g = new THREE.PlaneGeometry(150, 150); g.rotateX(Math.PI / 2); g.translate(0, SEA.top, -20);
  const m = new THREE.Mesh(g, mat(`
    varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
    varying vec3 vW;
    float wave(vec2 q){
      float t = uTime * .8;
      return sin(q.x * .9 + q.y * 1.3 + t * 1.1) * .22 + sin(q.x * -.7 + q.y * 1.9 + t * 1.5) * .16
        + vn(vec3(q.x * .9, q.y * 1.9, t * .45)) * .8 + vn(vec3(q.x * 2.7 + t * .3, q.y * 4.9, t * .8)) * .38;
    }
    void main(){
      vec3 V = vW - cameraPosition; float dist = length(V); V /= dist;
      float e = .09, h = wave(vW.xz * 1.25);
      vec2 gr = vec2(wave(vW.xz * 1.25 + vec2(e, 0.)) - h, wave(vW.xz * 1.25 + vec2(0., e)) - h) / e;
      float ridge = 1. - smoothstep(.0, .75, abs(length(gr) - .75));
      vec3 c = mix(uWTop * vec3(.55, .82, .99), vec3(.90, .97, 1.), pow(ridge, 2.2) * min(uCaus, 1.));
      c *= 1. - .14 * smoothstep(.55, 1.5, length(gr)) ;                 // 波の谷は少し濃く
      c += uSunCol * pow(max(dot(V, normalize(vec3(.08, .34, -.93)) ), 0.), 40.) * .42;
      float a = smoothstep(46., 14., dist) * smoothstep(.06, .20, V.y);
      gl_FragColor = vec4(c, a * .95);
    }`, {}, { side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  m.renderOrder = -5; m.frustumCulled = false; scene.add(m);
}
/* ---- 砂 ---- */
const shadowU = { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 1, 0)) };
function buildSand() {
  const g = new THREE.PlaneGeometry(96, 96, 300, 300); g.rotateX(-Math.PI / 2); g.translate(0, 0, -6);
  const p = g.attributes.position, ao = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); p.setY(i, sandH(x, z));
    let a = 1;
    for (const k of ROCKS) { const q = Math.hypot((x - k.c[0]) / k.r[0], (z - k.c[2]) / Math.max(.1, k.r[2])); if (q < 1.7) a *= 1 - .42 * smooth(1.7, .8, q); }
    ao[i] = a;
  }
  g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, mat(`
    attribute float ao; varying vec3 vW, vN; varying float vAo;
    void main(){ vW = position; vN = normal; vAo = ao; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
    uniform vec4 uShadow[14]; varying vec3 vW, vN; varying float vAo;
    float hgt(vec2 q){ return vn(vec3(q * 9., 0.)) * .5 + vn(vec3(q * 27., 3.)) * .35 + sin(q.x * 3.1 + q.y * 6. + vn(vec3(q * .8, 1.)) * 6.) * .25; }
    void main(){
      float dist = length(vW - cameraPosition);
      float e = .02, h = hgt(vW.xz), k = smoothstep(20., 5., dist);
      vec3 N = normalize(vN + vec3(h - hgt(vW.xz + vec2(e, 0.)), 0., h - hgt(vW.xz + vec2(0., e))) * 1.1 * k);
      float nl = dot(N, normalize(vec3(-.2, .8, .55)));
      vec3 lit = vec3(1.02, .945, .955) * uLight, shd = vec3(.74, .72, .90) * uShade;
      vec3 col = mix(shd, lit, smoothstep(.25, 1.0, nl));
      /* 砂つぶ */
      float g1 = h3(floor(vW * 62.)), g2 = vn(vW * 17.);
      col *= 1. + ((g1 - .5) * .10 + (g2 - .5) * .06) * k;
      col += vec3(.25) * step(.985, h3(floor(vW * 44.) + 3.)) * k;
      col *= 1. + (vn(vec3(vW.xz * .7, 4.)) - .5) * .12;
      col = mix(shd * .86, col, vAo);
      float sh = 1.;
      for (int i = 0; i < 14; i++) { vec4 s = uShadow[i]; if (s.w <= 0.) continue; float q = length(vW.xz - s.xy) / s.z; sh *= 1. - s.w * exp(-q * q * 1.7); }
      col = mix(col * vec3(.56, .50, .72), col, sh);
      col += vec3(.80, .86, 1.) * caustic(vW) * .10 * uLight;
      gl_FragColor = vec4(fogged(col, vW), 1.);
    }`, { uShadow: shadowU })));
}
/* ---- 岩 ---- */
function rockGeo(k, detail) {
  const small = Math.max(...k.r) < .45 ? 1.1 : 0;      // 小石は明るめ
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, out = new Float32Array(p.count * 3), v = V3(), cav = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const s = k.seed * 1.37;
    const n1 = vnoise(v.x * 2.1 + s, v.y * 2.1, v.z * 2.1), n2 = vnoise(v.x * 5 + s, v.y * 5, v.z * 5), n3 = vnoise(v.x * 11, v.y * 11 + s, v.z * 11);
    const f = 1 + (n1 - .5) * .52 + (n2 - .5) * .26 + (n3 - .5) * .11;
    cav[i] = clamp(.5 + (n2 - .5) * 1.5 + (n3 - .5) * 1.1, 0, 1) + small;
    out[i * 3] = k.c[0] + v.x * k.r[0] * f; out[i * 3 + 1] = k.c[1] + v.y * k.r[1] * f; out[i * 3 + 2] = k.c[2] + v.z * k.r[2] * f;
  }
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  g.setAttribute('cav', new THREE.BufferAttribute(cav, 1));
  /* 頂点をまとめて、なめらかな法線にする */
  const map = new Map(), idx = [], pos = [], cv = [];
  for (let i = 0; i < p.count; i++) {
    const key = out[i * 3].toFixed(4) + ',' + out[i * 3 + 1].toFixed(4) + ',' + out[i * 3 + 2].toFixed(4);
    let j = map.get(key); if (j === undefined) { j = pos.length / 3; map.set(key, j); pos.push(out[i * 3], out[i * 3 + 1], out[i * 3 + 2]); cv.push(cav[i]); }
    idx.push(j);
  }
  return makeGeo(pos, idx, null, { cav: [cv, 1] });
}
function buildRocks() {
  const m = mat(`
    attribute float cav; varying vec3 vW, vN; varying float vCav;
    void main(){ vW = position; vN = normal; vCav = cav; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
    uniform sampler2D tRock; varying vec3 vW, vN; varying float vCav;
    void main(){
      vec3 N = normalize(vN), an = abs(N); an /= (an.x + an.y + an.z);
      float t = dot(vec3(texture2D(tRock, vW.zy * .42).g, texture2D(tRock, vW.xz * .42).g, texture2D(tRock, vW.xy * .42).g), an);
      float nl = dot(N, normalize(vec3(-.2, .8, .55)));
      vec3 base = mix(vec3(.105, .200, .345), vec3(.300, .400, .560), min(vCav, 1.));
      base = mix(base, vec3(.60, .63, .76), max(vCav - 1., 0.) * .7);        // 小石は灰色がかった色
      base *= .60 + t * 1.0 + (vn(vW * 13.) - .5) * .30;
      base = mix(base, vec3(.34, .30, .60), smoothstep(.55, .75, vn(vW * 1.9)) * .45);        // ところどころ藤色の藻
      base = mix(base, vec3(.66, .70, .86), smoothstep(.80, .99, N.y + (vn(vW * 7.) - .5) * .34) * .7);   // 上につもった砂
      vec3 col = base * mix(vec3(.66, .70, .90) * uShade, vec3(1.14, 1.10, 1.12) * uLight, smoothstep(-.3, .95, nl));
      float nv = clamp(dot(N, normalize(cameraPosition - vW)), 0., 1.);
      col += uWTop * pow(1. - nv, 3.) * .16;
      col += vec3(.60, .78, 1.) * caustic(vW) * .16 * max(N.y, 0.) * uLight;
      col = mix(col * vec3(.74, .72, .90), col, smoothstep(-.05, .45, vW.y));
      gl_FragColor = vec4(fogged(col, vW), 1.);
    }`, { tRock: { value: rockTex } });
  for (const k of ROCKS) scene.add(new THREE.Mesh(rockGeo(k, k.far ? 8 : Math.max(...k.r) > .5 ? (LITE ? 14 : 22) : 8), m));
}
/* ---- 珊瑚：枝分かれする丸い先の管 ---- */
const CORALS = [];
function coralData() {
  return { pos: [], nrm: [], col: [], sway: [], idx: [] };
}
function tube(D, pts, r0, r1, col, sway0, sway1, sides = 7) {
  const base = D.pos.length / 3, n = pts.length;
  const T = V3(), N = V3(), B = V3(), up = V3(0, 0, 1);
  const add = (p, nr, k) => { D.pos.push(p.x, p.y, p.z); D.nrm.push(nr.x, nr.y, nr.z); D.col.push(col[0] * k, col[1] * k, col[2] * k); };
  const rings = n + 3;
  for (let i = 0; i < rings; i++) {
    const cap = Math.max(0, i - n + 1), j = Math.min(i, n - 1), t = j / (n - 1);
    T.subVectors(pts[Math.min(n - 1, j + 1)], pts[Math.max(0, j - 1)]).normalize();
    N.crossVectors(T, Math.abs(T.z) > .9 ? V3(1, 0, 0) : up).normalize(); B.crossVectors(T, N);
    const ang = cap / 3 * Math.PI / 2, r = lerp(r0, r1, t) * Math.cos(ang) + (cap === 3 ? .002 : 0), c = pts[j].clone().addScaledVector(T, Math.sin(ang) * r1);
    for (let s = 0; s < sides; s++) {
      const a = s / sides * Math.PI * 2, nr = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
      const nn = nr.clone().multiplyScalar(Math.cos(ang)).addScaledVector(T, Math.sin(ang));
      add(c.clone().addScaledVector(nr, r), nn, .9 + .22 * (i / rings)); D.sway.push(lerp(sway0, sway1, t));
    }
  }
  for (let i = 0; i < rings - 1; i++) for (let s = 0; s < sides; s++) {
    const a = base + i * sides + s, b = base + i * sides + (s + 1) % sides, c = a + sides, d = b + sides;
    D.idx.push(a, b, c, b, d, c);
  }
}
function branchCoral(D, base, h, col, seed, o = {}) {
  if (h > .55) CORALS.push({ p: [base.x, base.y + h * .5, base.z], r: h * .42 });   // カメラがよける目印
  const R = seeded(seed), r = h * (o.r ?? .07);
  const grow = (p, dir, len, rad, depth, sw) => {
    const pts = [p.clone()]; let d = dir.clone();
    for (let i = 1; i <= 3; i++) { d.add(V3(R(-.3, .3), R(-.05, .3), R(-.2, .2))).normalize(); pts.push(pts[i - 1].clone().addScaledVector(d, len / 3)); }
    tube(D, pts, rad, rad * .78, col, sw, sw + len * .05, 7);
    if (depth <= 0) return;
    const kids = 2 + (R() < .45 ? 1 : 0);
    for (let k = 0; k < kids; k++) {
      const at = 1 + (R() * 2.4 | 0), a = R(0, Math.PI * 2);
      grow(pts[Math.min(3, at)], d.clone().add(V3(Math.cos(a) * .9, R(-.1, .4), Math.sin(a) * .55)).normalize(), len * R(.55, .78), rad * .76, depth - 1, sw + len * .03);
    }
    /* こぶ */
    for (let k = 0; k < 3; k++) { const q = pts[1 + (k % 3)].clone(), a = R(0, 6.28), e = V3(Math.cos(a), R(.1, .7), Math.sin(a)).normalize(); tube(D, [q, q.clone().addScaledVector(e, rad * 2.1)], rad * .66, rad * .58, col, sw, sw, 6); }
  };
  const stems = o.stems ?? 3;
  for (let s = 0; s < stems; s++) {
    const a = s / stems * Math.PI * 2 + R();
    grow(base.clone().add(V3(Math.cos(a) * h * .12, 0, Math.sin(a) * h * .08)), V3(Math.cos(a) * .55, 1, Math.sin(a) * .35).normalize(), h * R(.42, .58), r, o.depth ?? 2, 0);
  }
}
/* 細長い葉の海藻 */
function weed(D, base, h, col, seed, n = 5, wid = .11) {
  const R = seeded(seed);
  for (let b = 0; b < n; b++) {
    const bh = h * R(.55, 1), x0 = base.x + R(-.28, .28), z0 = base.z + R(-.2, .2), lean = R(-.35, .35), ph = R(0, 6.28), w = wid * R(.7, 1.2), seg = 14, start = D.pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, x = x0 + lean * t * t * bh * .5 + Math.sin(t * 4 + ph) * .07 * t, y = base.y + t * bh, z = z0 + Math.cos(t * 3 + ph) * .06 * t;
      const ww = w * Math.sin(Math.PI * (.12 + .86 * t)) * (1 + .18 * Math.sin(t * 17 + ph));
      for (let s = -1; s <= 1; s++) {
        D.pos.push(x + s * ww, y, z - Math.abs(s) * ww * .35); D.nrm.push(s * .5, .2, .85);
        const k = (.72 + .45 * t) * (s ? 1 : 1.18); D.col.push(col[0] * k, col[1] * k, col[2] * k); D.sway.push(t * t * bh * .12);
      }
    }
    for (let i = 0; i < seg; i++) for (let s = 0; s < 2; s++) { const a = start + i * 3 + s, c = a + 3; D.idx.push(a, a + 1, c, a + 1, c + 1, c); }
  }
}
/* 貝がら（ほたて形） */
function shell(D, p, r, yaw, col) {
  const start = D.pos.length / 3, rib = 36, rad = 6, c = Math.cos(yaw), s = Math.sin(yaw);
  for (let j = 0; j <= rad; j++) for (let i = 0; i <= rib; i++) {
    const t = j / rad, a = (i / rib - .5) * 2.5;
    const rr = r * t * (1 + .05 * Math.abs(Math.sin(i * Math.PI / 4)) * t), lx = Math.sin(a) * rr, lz = -Math.cos(a) * rr;
    const y = r * (.30 * Math.sin(t * 2.6) + .05 * Math.abs(Math.sin(i * Math.PI / 4)) * t);
    D.pos.push(p.x + c * lx + s * lz, p.y + y, p.z - s * lx + c * lz);
    D.nrm.push(Math.sin(a) * .2 + .28 * Math.cos(i * Math.PI / 4) * t, .9, -.1);
    const k = .86 + .2 * Math.abs(Math.sin(i * Math.PI / 4)) - .08 * (j % 2); D.col.push(col[0] * k, col[1] * k, col[2] * k); D.sway.push(0);
  }
  for (let j = 0; j < rad; j++) for (let i = 0; i < rib; i++) { const a = start + j * (rib + 1) + i, b = a + rib + 1; D.idx.push(a, b, a + 1, a + 1, b, b + 1); }
}
function buildGarden() {
  const D = coralData(), at = (u, v, d) => fromPix(u, v, d);
  const PINK = [1.0, .70, .77], ROSE = [.93, .47, .58], PURPLE = [.72, .56, .84], YELLOW = [.95, .83, .60], PEACH = [.99, .70, .66], GREEN = [.14, .42, .48], OLIVE = [.34, .58, .54];
  /* 原画の位置 */
  branchCoral(D, at(75, 470, 12.2), 1.15, PURPLE, 5, { stems: 5 });
  branchCoral(D, at(5, 430, 11.6), 1.2, [.80, .56, .76], 6, { stems: 4 });
  branchCoral(D, at(318, 408, 13.4), .42, PEACH, 7, { stems: 4, depth: 1 });
  branchCoral(D, at(468, 706, 11.0), .72, ROSE, 8, { stems: 4 });
  branchCoral(D, at(655, 772, 10.6), .82, YELLOW, 9, { stems: 5 });
  branchCoral(D, at(1555, 952, 6.1), 1.22, PINK, 10, { stems: 5, depth: 3 });
  branchCoral(D, at(1665, 850, 6.6), 1.05, PINK, 11, { stems: 4 });
  branchCoral(D, at(1415, 965, 5.7), .60, [.99, .62, .66], 12, { stems: 4 });
  branchCoral(D, at(1370, 838, 8.4), .60, PEACH, 13, { stems: 4 });
  branchCoral(D, at(182, 978, 5.3), .42, YELLOW, 14, { stems: 4, depth: 1 });
  branchCoral(D, at(935, 835, 15), 1.0, PURPLE, 15, { stems: 5 });
  branchCoral(D, at(1075, 838, 17), 1.0, ROSE, 16, { stems: 4 });
  branchCoral(D, at(905, 812, 21), 1.3, PURPLE, 17, { stems: 4 });
  weed(D, at(10, 640, 10.4), 4.0, GREEN, 21, 5, .12);
  weed(D, at(612, 735, 12.2), 1.6, OLIVE, 22, 4, .10);
  weed(D, at(1335, 765, 11.4), 1.5, OLIVE, 23, 3, .10);
  weed(D, at(1402, 770, 11.0), 1.6, OLIVE, 24, 3, .09);
  weed(D, at(1668, 700, 11.2), 2.4, GREEN, 25, 4, .10);
  weed(D, at(395, 700, 12.4), 1.7, [.45, .72, .66], 26, 3, .12);
  /* まわりにも群れを作る */
  const R = seeded(303), cols = [PINK, ROSE, PURPLE, YELLOW, PEACH];
  for (const k of ROCKS.slice(ART_ROCKS.length)) {
    const n = k.far ? (R() < .6 ? 1 : 0) : 2;
    for (let i = 0; i < n; i++) {
      const a = R(0, 6.28), x = k.c[0] + Math.cos(a) * k.r[0] * R(.3, 1.05), z = k.c[2] + Math.sin(a) * k.r[2] * R(.3, 1.05), p = V3(x, floorHeight(x, z) - .08, z);
      if (R() < .55) branchCoral(D, p, R(.5, 1.25) * (k.far ? 1.6 : 1), cols[R() * cols.length | 0], R(1, 9999) | 0, { stems: 3 + (R() * 3 | 0), depth: k.far ? 1 : 2 });
      else weed(D, p, R(1, 3) * (k.far ? 1.5 : 1), R() < .5 ? GREEN : OLIVE, R(1, 9999) | 0, 3 + (R() * 4 | 0));
    }
  }
  const SH = [[.99, .86, .84], [.97, .93, .86], [.90, .80, .92], [.99, .78, .72]];
  for (const [u, v, d, r] of [[640, 893, 7.0, .13], [930, 905, 6.6, .09], [1240, 895, 6.9, .15], [520, 912, 6.2, .08], [1010, 858, 8.4, .12], [200, 870, 7.2, .11]]) {
    const p = at(u, v, d); p.y = sandH(p.x, p.z) - .012; shell(D, p, r, R(-.7, .7), SH[R() * 4 | 0]);
  }
  for (let i = 0; i < 40; i++) { const x = R(-9, 9), z = R(-11, 5); if (floorHeight(x, z) > sandH(x, z) + .02) continue; shell(D, V3(x, sandH(x, z) - .012, z), R(.07, .16), R(0, 6.28), SH[R() * 4 | 0]); }
  const g = makeGeo(D.pos, D.idx, D.nrm, { col: [D.col, 3], sway: [D.sway, 1] });
  const m = new THREE.Mesh(g, mat(`
    attribute vec3 col; attribute float sway; varying vec3 vW, vN, vC;
    void main(){
      vec3 p = position;
      p.x += sin(uTime * .9 + position.y * 1.7 + position.z) * sway;
      p.z += cos(uTime * .7 + position.y * 1.3 + position.x) * sway * .5;
      vW = p; vN = normal; vC = col; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`, `
    varying vec3 vW, vN, vC;
    void main(){
      vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < -.2) N = -N;
      vec3 c = vC * (1. + (vn(vW * 34.) - .5) * .22);
      float nl = dot(N, normalize(vec3(-.2, .8, .55)));
      vec3 col = c * mix(vec3(.66, .64, .88) * uShade, vec3(1.1, 1.06, 1.08) * uLight, smoothstep(-.6, .9, nl));
      col += vec3(1., .85, .92) * pow(1. - abs(dot(N, V)), 2.5) * .25 * uLight;
      col += vec3(.8, .9, 1.) * caustic(vW) * .16 * max(N.y, 0.);
      gl_FragColor = vec4(fogged(col, vW), 1.);
    }`, {}, { side: THREE.DoubleSide }));
  m.frustumCulled = false; scene.add(m);
}
/* ---- ゆれる光の筋（水の中の板状の光） ---- */
function buildShafts() {
  const R = seeded(77), pos = [], uv = [], sd = [], idx = [];
  for (let i = 0; i < 9; i++) {
    const x = R(-9, 10), z = R(-15, -5), w = R(.5, 1.5), base = pos.length / 3, s = R(), lean = R(1.4, 2.6);
    for (const [dx, t] of [[-w, 0], [w, 0], [-w * 1.9, 1], [w * 1.9, 1]]) { pos.push(x + dx + lean * (t ? -1 : 1), t ? -.5 : 9, z); uv.push(dx > 0 ? 1 : 0, t); sd.push(s); }
    idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  const g = makeGeo(pos, idx, pos.map((v, i) => i % 3 === 2 ? 1 : 0), { uvs: [uv, 2], sd: [sd, 1] });
  const m = new THREE.Mesh(g, mat(`
    attribute vec2 uvs; attribute float sd; varying vec2 vU; varying float vS, vD;
    void main(){ vec3 p = position; p.x += sin(uTime * .17 + sd * 30.) * .7; vU = uvs; vS = sd; vec4 mv = viewMatrix * vec4(p, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`, `
    varying vec2 vU; varying float vS, vD;
    void main(){
      float a = pow(sin(clamp(vU.x, 0., 1.) * 3.14159), 2.) * (1. - smoothstep(.35, 1., vU.y)) * smoothstep(0., .12, vU.y);
      a *= .55 + .45 * sin(uTime * (.3 + vS * .4) + vS * 20.);
      a *= .65 + .35 * vn(vec3(vU.x * 6. + vS * 9., uTime * .25, 1.));
      gl_FragColor = vec4(uSunCol, max(a, 0.) * .06 * smoothstep(4., 9., vD) * uCaus);
    }`, {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  m.frustumCulled = false; m.renderOrder = 4; scene.add(m);
}
/* ---- 泡と、ただよう小さな粒 ---- */
const BUB_FRAG = `
  varying float vA;
  void main(){
    vec2 q = gl_PointCoord * 2. - 1.; float r = length(q); if (r > 1.) discard;
    float rim = smoothstep(.55, .95, r) * smoothstep(1., .93, r), hi = smoothstep(.30, .08, length(q - vec2(-.38, -.42))), lo = smoothstep(.34, .06, length(q - vec2(.30, .50)));
    vec3 c = mix(vec3(.72, .90, 1.), vec3(1.), clamp(hi + lo, 0., 1.));
    float a = (rim * 1.0 + hi * 1.0 + lo * .55 + .12 * smoothstep(1., .4, r)) * vA;
    gl_FragColor = vec4(c, clamp(a, 0., 1.));
  }`;
let bubbleMat, moteCount = 0, moteGeo;
function buildBubbles() {
  const R = seeded(55), base = [], seed = [];
  bubbleMat = mat(`
    attribute vec4 seed; uniform float uPx; varying float vA;
    void main(){
      float sp = seed.x, life = fract(uTime * sp + seed.y);
      vec3 p = position;
      p.y += (life - seed.y) * ${'7.0'};
      p.y = mix(.1, ${(SEA.top + .6).toFixed(2)}, fract((p.y - .1) / ${(SEA.top + .5).toFixed(2)}));
      p.x += sin(p.y * 2.3 + seed.w * 20. + uTime * .6) * .10;
      p.z += cos(p.y * 1.9 + seed.w * 13.) * .08;
      vA = smoothstep(.1, .5, p.y) * smoothstep(${(SEA.top + .6).toFixed(2)}, ${(SEA.top - .6).toFixed(2)}, p.y);
      vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
      gl_PointSize = min(90., seed.z * 2. * uPx / -mv.z);
    }`, BUB_FRAG, { uPx: U.uPx }, { transparent: true, depthWrite: false });
  /* 原画にある大きな泡 */
  for (const [u, v, d, rpx] of [[392, 378, 9, 19], [460, 576, 8.2, 24], [773, 310, 12, 13], [1596, 328, 10, 21], [1101, 737, 8.6, 16], [1441, 73, 10, 12], [1589, 91, 11, 13], [1296, 135, 13, 13], [128, 246, 9, 13], [763, 383, 13, 12], [622, 247, 12, 12], [766, 521, 13, 11], [1638, 503, 9.5, 14], [1625, 285, 12, 10], [1564, 394, 13, 9]]) {
    const p = fromPix(u, v, d); base.push(p.x, p.y, p.z); seed.push(.012 + R() * .008, 0, rpx * 1.12 * d / REF.f, R());
    /* seed.y を 0 にして、はじめは原画の位置に */
  }
  /* 海底のあちこちから、細い列になってのぼる小さな泡 */
  for (const [x, z] of [[-4.2, -4.5], [3.1, -5.5], [-1.0, -8], [6.2, -2], [-7, 1], [1.8, -11]]) for (let i = 0; i < 22; i++) { base.push(x + R(-.15, .15), .2, z + R(-.15, .15)); seed.push(.04 + R(.012), R(), R(.018, .05), R()); }
  for (let i = 0; i < (LITE ? 50 : 90); i++) { base.push(R(-11, 11), R(.1, 6.5), R(-13, 5)); seed.push(.01 + R(.025), R(), R(.014, .05), R()); }
  const g = makeGeo(base, [], null, { seed: [seed, 4] });
  const b = new THREE.Points(g, bubbleMat); b.frustumCulled = false; b.renderOrder = 5; scene.add(b);
  const mote = [];
  moteCount = LITE ? 600 : 1200;
  for (let i = 0; i < moteCount; i++) mote.push(R(-13, 13), R(.1, 7), R(-15, 7));
  moteGeo = makeGeo(mote, [], null);
  const motes = new THREE.Points(moteGeo, mat(`
    uniform float uPx; varying float vA;
    void main(){
      vec3 p = position; float h = fract(sin(dot(position, vec3(12.9, 78.2, 37.7))) * 4375.5);
      p += vec3(sin(uTime * .13 + h * 40.) * .35 + sin(uTime * .05 + h * 7.) * .4, sin(uTime * .1 + h * 17.) * .25, cos(uTime * .11 + h * 29.) * .3);
      vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((.007 + .016 * h * h) * uPx / -mv.z, 1., 7.); vA = (.16 + .42 * fract(h * 7.)) * smoothstep(1.2, 2.8, -mv.z) * smoothstep(34., 12., -mv.z);
    }`, `
    varying float vA; void main(){ float r = length(gl_PointCoord * 2. - 1.); gl_FragColor = vec4(.96, .98, 1., vA * smoothstep(1., .15, r)); }`, { uPx: U.uPx }, { transparent: true, depthWrite: false }));
  motes.frustumCulled = false; motes.renderOrder = 5; scene.add(motes);
}
/* メンダコのまわりの水の流れ：泳ぐと、小さな泡と粒が後ろに残る */
const Wake = (() => {
  const N = 260, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N * 2); let head = 0, geo;
  return {
    build() {
      geo = makeGeo(Array.from(pos), [], null, { life: [Array.from(life), 2] });
      geo.attributes.position.setUsage(THREE.DynamicDrawUsage); geo.attributes.life.setUsage(THREE.DynamicDrawUsage);
      const p = new THREE.Points(geo, mat(`
        attribute vec2 life; uniform float uPx; varying float vA;
        void main(){ vec4 mv = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
          vA = smoothstep(0., .25, life.x) * min(life.x, 1.) * .75; gl_PointSize = life.x > 0. ? min(30., life.y * 2. * uPx / -mv.z) : 0.; }`, BUB_FRAG, { uPx: U.uPx }, { transparent: true, depthWrite: false }));
      p.frustumCulled = false; p.renderOrder = 5; scene.add(p);
    },
    add(p, v, size, t = 1.8) {
      const i = head = (head + 1) % N;
      pos.set([p.x, p.y, p.z], i * 3); vel.set([v.x, v.y, v.z], i * 3); life[i * 2] = t; life[i * 2 + 1] = size;
    },
    update(dt) {
      for (let i = 0; i < N; i++) if (life[i * 2] > 0) {
        life[i * 2] -= dt;
        vel[i * 3] *= 1 - dt * .8; vel[i * 3 + 2] *= 1 - dt * .8; vel[i * 3 + 1] += (.28 - vel[i * 3 + 1]) * dt;
        for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt;
      }
      geo.attributes.position.array.set(pos); geo.attributes.position.needsUpdate = true;
      geo.attributes.life.array.set(life); geo.attributes.life.needsUpdate = true;
    },
  };
})();
function buildSea() { buildBackdrop(); buildSurface(); buildSand(); buildRocks(); buildGarden(); buildShafts(); buildBubbles(); Wake.build(); }
