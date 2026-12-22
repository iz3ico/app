// ================= renderer / scene =================
const canvas = $('gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: TIER !== 'low', powerPreference: 'high-performance', preserveDrawingBuffer: false });
} catch (e) { $('err').style.display = 'grid'; $('err').textContent = 'この端末では 3D 表示（WebGL）が使えないようです。'; throw e; }
const DPR = Math.min(devicePixelRatio || 1, TIER === 'high' ? 2 : TIER === 'medium' ? 1.5 : 1);
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a1a10);
scene.fog = new THREE.Fog(0x3a2616, 2.4, 6);
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.01, 20);
camera.position.set(0, 0.56, 0.38);

const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.22;

// ---- lights: late-afternoon sun through a window on the left, warm fill ----
const SUN_FROM = new THREE.Vector3(-1.05, 1.0, -0.55).normalize();
const sun = new THREE.DirectionalLight(0xffc27a, 3.9);
sun.position.copy(SUN_FROM).multiplyScalar(3);
sun.target.position.set(0, 0, 0);
sun.castShadow = true;
const SHN = TIER === 'low' ? 1024 : 2048;
sun.shadow.mapSize.set(SHN, SHN);
Object.assign(sun.shadow.camera, { left: -0.95, right: 0.95, top: 0.8, bottom: -0.8, near: 0.5, far: 6 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 4;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xffdcb4, 0x4a2c16, 0.42);
scene.add(hemi);
const fill = new THREE.PointLight(0xffb878, 0.35, 3, 1.6);
fill.position.set(0.5, 0.9, 0.9); scene.add(fill);
const bounce = new THREE.PointLight(0xffb070, 0.35, 2, 1.5);
bounce.position.set(-0.3, 0.25, 0.3); scene.add(bounce);

// ================= textures =================
const TX = {};
function woodPix(o) {
  return (u, v, out) => {
    const pw = o.plank || 0, x = u, y = v;
    let row = 0, gx = x, gy = y;
    if (pw) { row = Math.floor(x * pw); gx = x * pw - row; gy = y + hash2(row, 0, o.seed) * 3.7; }
    const warp = fbm(gx * 2 + row * 3.1, gy * 3, 3, 0, 0, o.seed) * 2 - 1;
    const ring = Math.sin((gx * (o.rings || 26) + warp * 2.2 + fbm(gx * 6, gy * 1.2, 2, 0, 0, o.seed + 4) * 3) * Math.PI);
    const grain = fbm(gx * 80, gy * 4, 3, 0, 0, o.seed + 2);
    const pores = vnoise(gx * 300, gy * 30, 0, 0, o.seed + 9);
    let k = 0.86 + 0.08 * ring + 0.12 * (grain - 0.5) - (pores > 0.88 ? 0.08 : 0);
    k *= 0.92 + 0.16 * hash2(row, 7, o.seed);
    let h = 0.5 + 0.12 * ring + 0.2 * (grain - 0.5);
    if (pw) { const e = Math.min(gx, 1 - gx); const gap = smooth(0.012, 0.0, e); k *= 1 - 0.55 * gap; h -= 0.6 * gap; }
    const wear = fbm(x * 5, y * 5, 3, 0, 0, o.seed + 11);
    k *= 0.95 + 0.1 * wear;
    const c = o.col;
    out.r = c[0] * k; out.g = c[1] * k; out.b = c[2] * k; out.h = clamp(h); out.ro = o.ro + 0.12 * (grain - 0.5) + (pw ? 0.2 * smooth(0.012, 0, Math.min(gx, 1 - gx)) : 0);
  };
}
function plasterPix(u, v, o) {
  const f = fbm(u * 8, v * 8, 5, 8, 8, 3), f2 = fbm(u * 40, v * 40, 3, 40, 40, 5);
  const k = 0.9 + 0.08 * f + 0.05 * (f2 - 0.5);
  o.r = 0.96 * k; o.g = 0.9 * k; o.b = 0.8 * k; o.h = f * 0.6 + f2 * 0.4; o.ro = 0.95;
}
function tilePix(u, v, o) {
  const nx = 4, ny = 8, x = u * nx, y = v * ny, row = Math.floor(y), xx = x + (row % 2) * 0.5, col = Math.floor(xx);
  const fx = xx - col, fy = y - row, e = Math.min(fx, 1 - fx, (fy) * 0.5, (1 - fy) * 0.5) * 2;
  const grout = smooth(0.03, 0.0, e), bev = smooth(0.12, 0.03, e);
  const f = fbm(u * 30, v * 30, 3, 30, 30, 4), tint = 0.94 + 0.06 * hash2(col, row, 3);
  const k = (1 - grout * 0.45) * tint * (0.97 + 0.04 * f);
  o.r = 0.95 * k; o.g = 0.9 * k; o.b = 0.8 * k * (1 - grout * 0.1); o.h = 0.8 - grout * 0.7 - bev * 0.25 + f * 0.04; o.ro = grout > 0.5 ? 0.95 : 0.22 + 0.1 * f;
}
function knitPix(u, v, o) {
  const x = u * 24, y = v * 32, fx = x - Math.floor(x), fy = y - Math.floor(y);
  const vv = Math.abs(fx - 0.5) * 2, st = Math.pow(Math.sin((fy + (fx < 0.5 ? fx : 1 - fx) * 0.9) * Math.PI), 2);
  const h = (1 - vv * vv) * 0.6 + st * 0.4, f = fbm(u * 90, v * 90, 2, 90, 90, 2);
  const k = 0.8 + 0.2 * h + 0.06 * (f - 0.5);
  o.r = 0.93 * k; o.g = 0.86 * k; o.b = 0.74 * k; o.h = h; o.ro = 0.95;
}
function linenPix(u, v, o) {
  const a = Math.sin(u * 220 * Math.PI) * 0.5 + 0.5, b = Math.sin(v * 220 * Math.PI) * 0.5 + 0.5, f = fbm(u * 30, v * 30, 3, 30, 30, 6);
  const k = 0.86 + 0.08 * (a * b) + 0.08 * (f - 0.5);
  o.r = 0.95 * k; o.g = 0.92 * k; o.b = 0.86 * k; o.h = 0.5 * a + 0.5 * b; o.ro = 0.95;
}
function buildTextures() {
  const N = TEXN;
  TX.counter = makeMaps(N, woodPix({ plank: 4, seed: 3, rings: 18, col: [0.88, 0.7, 0.48], ro: 0.62 }), { ns: 3 });
  TX.board = makeMaps(N, woodPix({ seed: 7, rings: 30, col: [0.5, 0.31, 0.19], ro: 0.55 }), { ns: 4 });
  TX.woodL = makeMaps(N >> 1, woodPix({ seed: 12, rings: 14, col: [0.9, 0.7, 0.45], ro: 0.5 }), { ns: 3 });
  TX.plaster = makeMaps(N >> 1, plasterPix, { ns: 3 });
  TX.tile = makeMaps(N >> 1, tilePix, { ns: 5 });
  TX.knit = makeMaps(256, knitPix, { ns: 4 });
  TX.linen = makeMaps(256, linenPix, { ns: 2 });
}

// ---- canvas labels ----
function labelTex(w, h, draw) { const c = mkCanvas(w, h), x = c.getContext('2d'); draw(x, w, h); return canvasTex(c); }
function serif(x, txt, px, X, Y, col = '#5a3a1e', al = 'center', it = false) { x.font = (it ? 'italic ' : '') + '600 ' + px + 'px "Cormorant Garamond",Georgia,serif'; x.fillStyle = col; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(txt, X, Y); }
function agedPaper(x, w, h, base = '#efe2c4') {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  const r = RNG(5); for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(120,80,40,${r() * 0.04})`; x.beginPath(); x.arc(r() * w, r() * h, r() * w * 0.12, 0, TAU); x.fill(); }
}

// ================= flour on the board (paintable) =================
const FLOUR = { c: null, x: null, tex: null, W: 0.54, D: 0.4, cx: 0.03, cz: -0.03 };
function buildFlourCanvas() {
  const S = TIER === 'low' ? 512 : 1024;
  FLOUR.c = mkCanvas(S, Math.round(S * FLOUR.D / FLOUR.W)); FLOUR.x = FLOUR.c.getContext('2d');
  const x = FLOUR.x, w = FLOUR.c.width, h = FLOUR.c.height, r = RNG(42);
  x.clearRect(0, 0, w, h);
  // broad dusting
  for (let i = 0; i < 26; i++) {
    const cx = w * (0.2 + 0.6 * r()), cy = h * (0.2 + 0.6 * r()), rad = w * (0.06 + 0.12 * r());
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, `rgba(255,252,245,${0.05 + 0.07 * r()})`); g.addColorStop(1, 'rgba(255,252,245,0)');
    x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  // patchy drifts of dust
  for (let i = 0; i < 70; i++) {
    const cx = w * (0.1 + 0.8 * r()), cy = h * (0.1 + 0.8 * r()), rad = w * (0.015 + 0.05 * r());
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, `rgba(255,252,245,${0.02 + 0.035 * r()})`); g.addColorStop(1, 'rgba(255,252,245,0)');
    x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  speckle(0.5, 0.5, 0.55, 3200, r); speckle(0.45, 0.5, 0.25, 2000, r);
  FLOUR.tex = canvasTex(FLOUR.c); FLOUR.tex.wrapS = FLOUR.tex.wrapT = THREE.ClampToEdgeWrapping;
}
function speckle(u, v, rad, n, r = Math.random) {
  const x = FLOUR.x, w = FLOUR.c.width, h = FLOUR.c.height;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.pow(r(), 0.7) * rad;
    const px = (u + Math.cos(a) * d) * w, py = (v + Math.sin(a) * d * (FLOUR.W / FLOUR.D)) * h, s = 0.6 + r() * 1.8 * (w / 1024);
    x.fillStyle = `rgba(255,253,248,${0.25 + r() * 0.6})`; x.fillRect(px, py, s, s);
  }
}
// world xz -> flour uv
function flourUV(wx, wz) { return [(wx - FLOUR.cx) / FLOUR.W + 0.5, (wz - FLOUR.cz) / FLOUR.D + 0.5]; }
let flourDirty = 0;
function paintFlour(wx, wz, rad, amt = 1, mode = 'dust') {
  const [u, v] = flourUV(wx, wz); if (u < -0.1 || u > 1.1 || v < -0.1 || v > 1.1) return;
  const x = FLOUR.x, w = FLOUR.c.width, h = FLOUR.c.height, R = rad / FLOUR.W * w;
  if (mode === 'wipe') { x.save(); x.globalCompositeOperation = 'destination-out'; const g = x.createRadialGradient(u * w, v * h, 0, u * w, v * h, R); g.addColorStop(0, `rgba(0,0,0,${0.08 * amt})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(u * w - R, v * h - R, R * 2, R * 2); x.restore(); }
  else { const g = x.createRadialGradient(u * w, v * h, 0, u * w, v * h, R); g.addColorStop(0, `rgba(255,252,246,${0.1 * amt})`); g.addColorStop(1, 'rgba(255,252,246,0)'); x.fillStyle = g; x.fillRect(u * w - R, v * h - R, R * 2, R * 2); speckle(u, v, rad / FLOUR.W, Math.round(60 * amt)); }
  flourDirty = 1;
}

// ================= materials =================
const M = {};
function std(o) { return new THREE.MeshStandardMaterial(o); }
function buildMaterials() {
  const set = (t, rx, ry) => { for (const k of ['map', 'normal', 'rough']) { t[k].repeat.set(rx, ry); } return t; };
  set(TX.counter, 2.2, 1.4);
  M.counter = std({ map: TX.counter.map, normalMap: TX.counter.normal, roughnessMap: TX.counter.rough, roughness: 1, normalScale: new THREE.Vector2(0.7, 0.7) });
  M.board = std({ map: TX.board.map, normalMap: TX.board.normal, roughnessMap: TX.board.rough, roughness: 1, normalScale: new THREE.Vector2(0.8, 0.8) });
  M.woodL = std({ map: TX.woodL.map, normalMap: TX.woodL.normal, roughnessMap: TX.woodL.rough, roughness: 1, vertexColors: true });
  M.plaster = std({ map: TX.plaster.map, normalMap: TX.plaster.normal, roughness: 0.95 });
  TX.plaster.map.repeat.set(3, 2); TX.plaster.normal.repeat.set(3, 2);
  M.tile = std({ map: TX.tile.map, normalMap: TX.tile.normal, roughnessMap: TX.tile.rough, roughness: 1 });
  M.ceramic = new THREE.MeshPhysicalMaterial({ color: 0xf3ead8, roughness: 0.25, clearcoat: 0.7, clearcoatRoughness: 0.15, vertexColors: true });
  M.ceramicIn = new THREE.MeshPhysicalMaterial({ color: 0xf6efe2, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  M.enamel = new THREE.MeshPhysicalMaterial({ color: 0xf0e2c6, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.12 });
  M.enamelRed = new THREE.MeshPhysicalMaterial({ color: 0xb8432e, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.12 });
  M.steel = std({ color: 0xc8c6c2, metalness: 1, roughness: 0.32 });
  M.steelDark = std({ color: 0x3a3836, metalness: 0.85, roughness: 0.42 });
  M.brass = std({ color: 0xd7a85a, metalness: 1, roughness: 0.3 });
  M.chrome = std({ color: 0xe8e8e8, metalness: 1, roughness: 0.12 });
  M.black = std({ color: 0x1b1714, roughness: 0.55 });
  M.ovenIn = std({ color: 0x2a221c, roughness: 0.7, metalness: 0.3 });
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0xf6fbff, roughness: 0.04, transparent: true, opacity: 0.18, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide });
  M.glassDark = new THREE.MeshPhysicalMaterial({ color: 0x40302a, roughness: 0.06, transparent: true, opacity: 0.34, envMapIntensity: 1.6, depthWrite: false });
  M.milk = new THREE.MeshPhysicalMaterial({ color: 0xfbf8f1, roughness: 0.25, sheen: 0.4, sheenColor: new THREE.Color(0xfff6e0) });
  M.flourPow = std({ color: 0xfbf7ee, roughness: 0.98, vertexColors: true });
  M.butter = new THREE.MeshPhysicalMaterial({ color: 0xf7e19a, roughness: 0.4, sheen: 0.3, sheenColor: new THREE.Color(0xfff2c0) });
  M.sugar = std({ color: 0xfdfcf8, roughness: 0.4, vertexColors: true });
  M.salt = std({ color: 0xf6f4f0, roughness: 0.55, vertexColors: true });
  M.yeast = std({ color: 0xb78e58, roughness: 0.8, vertexColors: true });
  M.cork = std({ color: 0xb48a58, roughness: 0.9, normalMap: TX.plaster.normal, normalScale: new THREE.Vector2(2, 2) });
  M.egg = new THREE.MeshPhysicalMaterial({ color: 0xc8895a, roughness: 0.6, sheen: 0.2 });
  M.eggW = new THREE.MeshPhysicalMaterial({ color: 0xf5ece0, roughness: 0.55 });
  M.linen = std({ map: TX.linen.map, normalMap: TX.linen.normal, roughness: 0.95, side: THREE.DoubleSide, vertexColors: true });
  M.parchment = std({ color: 0xeee0c2, roughness: 0.92, side: THREE.DoubleSide, normalMap: TX.linen.normal, normalScale: new THREE.Vector2(0.3, 0.3) });
  M.flour = new THREE.MeshStandardMaterial({ map: FLOUR.tex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.bristle = std({ color: 0xe8d6a8, roughness: 0.85 });
  M.leaf = std({ color: 0x5f7a3a, roughness: 0.6, side: THREE.DoubleSide, vertexColors: true });
  M.terracotta = std({ color: 0xb4623a, roughness: 0.85 });
  M.knit = std({ map: TX.knit.map, normalMap: TX.knit.normal, roughness: 0.95, color: 0xffffff });
  TX.knit.map.repeat.set(1, 1);
  M.skyWin = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 1.15) });
  M.occluder = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  M.heat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.06, 0.01) });
  M.label = (tex) => std({ map: tex, roughness: 0.85 });
}

// ================= props =================
const PROPS = {};     // named objects
const PICKS = [];     // clickable {obj, name}
function addPick(obj, name) { obj.traverse(o => { if (o.isMesh) o.userData.pick = name; }); PICKS.push({ obj, name }); }

function buildRoom() {
  // counter
  const ct = mesh(new THREE.BoxGeometry(3.4, 0.06, 1.6), M.counter, { cast: false });
  ct.position.set(0, -0.03, -0.1); scene.add(ct);
  // counter front edge (rounded)
  const edge = mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.4, 16), M.counter, { cast: false }); edge.rotation.z = Math.PI / 2; edge.position.set(0, -0.03, 0.7); scene.add(edge);
  // back wall: tiles then plaster
  const W = 3.4, wallZ = -0.86;
  const tiles = mesh(new THREE.PlaneGeometry(W, 0.6), M.tile, { cast: false });
  TX.tile.map.repeat.set(8, 1.5); TX.tile.normal.repeat.set(8, 1.5); TX.tile.rough.repeat.set(8, 1.5);
  tiles.position.set(0, 0.3, wallZ); scene.add(tiles);
  const pl = mesh(new THREE.PlaneGeometry(W, 1.4), M.plaster, { cast: false }); pl.position.set(0, 1.3, wallZ); scene.add(pl);
  // the rest of the room, so the inspection orbit never looks into the void
  const room = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.6, 3.2), new THREE.MeshStandardMaterial({ map: TX.plaster.map, color: 0xb89a7c, roughness: 0.95, side: THREE.BackSide }));
  room.position.set(0, 1.2, 0.6); room.receiveShadow = true; scene.add(room);
  const cab = mesh(new THREE.BoxGeometry(3.4, 0.9, 0.62), std({ color: 0x8a6446, roughness: 0.7 }), { cast: false }); cab.position.set(0, -0.51, -0.1); scene.add(cab);
  // a little shelf with jars and a plant on the wall
  const sh = mesh(new RoundedBoxGeometry(1.0, 0.03, 0.16, 2, 0.008), M.woodL); colorize(sh.geometry, [0.95, 0.82, 0.68]); sh.position.set(0.55, 0.78, wallZ + 0.08); scene.add(sh);
  for (const [x, h, c] of [[0.25, 0.16, 0xd9c7a8], [0.38, 0.12, 0xc9d6c0], [0.5, 0.2, 0xe6d6b8]]) {
    const j = mesh(lathe([[0, 0], [0.045, 0], [0.05, 0.01], [0.05, h - 0.02], [0.03, h - 0.005], [0.03, h], [0, h]], 24), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 0.5 }));
    j.position.set(x, 0.795, wallZ + 0.08); scene.add(j);
  }
  // plant
  const pot = mesh(lathe([[0, 0], [0.05, 0], [0.065, 0.1], [0.07, 0.1], [0, 0.1]], 20), M.terracotta); pot.position.set(0.85, 0.795, wallZ + 0.08); scene.add(pot);
  const leaves = [], rr = RNG(9);
  for (let i = 0; i < 16; i++) { const g = new THREE.SphereGeometry(0.035, 8, 6); g.scale(0.5, 0.12, 1); const a = rr() * TAU, t = 0.5 + rr() * 0.7; xform(g, Math.cos(a) * 0.04, 0.12 + rr() * 0.1, Math.sin(a) * 0.04, rr() - 0.5, a, 0.6 * t); colorize(g, lin3([0.38 + rr() * 0.1, 0.52 + rr() * 0.1, 0.25]), 0.1, i); leaves.push(g); }
  const lv = mesh(merge(leaves), M.leaf); lv.position.copy(pot.position); scene.add(lv);
  // window on the left wall section (bright), with frame
  const win = new THREE.Group();
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), M.skyWin); win.add(glow);
  const fr = M.woodL;
  for (const [w, h, x, y] of [[0.96, 0.05, 0, 0.36], [0.96, 0.05, 0, -0.36], [0.05, 0.76, -0.46, 0], [0.05, 0.76, 0.46, 0], [0.03, 0.7, 0, 0], [0.9, 0.03, 0, 0.05]]) { const b = mesh(new THREE.BoxGeometry(w, h, 0.05), fr); colorize(b.geometry, [0.96, 0.92, 0.85]); b.position.set(x, y, 0.02); win.add(b); }
  win.position.set(-0.95, 1.05, wallZ + 0.01); scene.add(win);
  // invisible window-frame occluders between the sun and the counter -> soft bar shadows like late light through a window
  const occ = new THREE.Group();
  for (const x of [-0.35, 0.0, 0.35]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.4, 0.035), M.occluder); b.position.set(x, 0, 0); b.castShadow = true; occ.add(b); }
  for (const y of [0.55, -0.62]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.03, 0.03), M.occluder); b.position.set(0, y, 0); b.castShadow = true; occ.add(b); }
  occ.position.copy(SUN_FROM).multiplyScalar(1.25); occ.position.y += 0.05; occ.lookAt(0, 0, 0); occ.rotateZ(0.12); occ.translateX(0.2); scene.add(occ);
}

function buildBoard() {
  const g = new RoundedBoxGeometry(FLOUR.W, 0.022, FLOUR.D, 3, 0.006);
  const b = mesh(g, M.board); b.position.set(FLOUR.cx, 0.011, FLOUR.cz); scene.add(b); PROPS.board = b;
  const f = new THREE.Mesh(new THREE.PlaneGeometry(FLOUR.W - 0.006, FLOUR.D - 0.006), M.flour); f.rotation.x = -Math.PI / 2; f.position.set(FLOUR.cx, 0.0222, FLOUR.cz); f.receiveShadow = true; scene.add(f); PROPS.flour = f;
}
const BOARD_Y = 0.022;

function buildBowl() {
  const grp = new THREE.Group();
  const prof = [[0, 0.004], [0.06, 0.004], [0.065, 0], [0.072, 0.002], [0.09, 0.02], [0.115, 0.055], [0.128, 0.085], [0.132, 0.092], [0.126, 0.094], [0.118, 0.086], [0.106, 0.06], [0.084, 0.03], [0.06, 0.014], [0, 0.012]];
  const g = lathe(prof, 56);
  // blue band near rim via vertex colour
  const P = g.attributes.position, c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), r = Math.hypot(P.getX(i), P.getZ(i)); const band = (y > 0.062 && y < 0.072 && r > 0.11) ? 1 : 0; const col = band ? lin3([0.42, 0.55, 0.72]) : [1, 1, 1]; c.set(col, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  const m = mesh(g, M.ceramic); grp.add(m);
  grp.position.set(-0.4, 0, -0.1); scene.add(grp); PROPS.bowl = grp; addPick(grp, 'bowl');
  // ingredient contents (scaled from 0)
  const C = {};
  // flour mound
  const fg = parametric(24, 40, (u, v, p) => { const r = u * 0.07, a = v * TAU; const h = 0.045 * Math.pow(1 - u, 1.3) * (1 + 0.08 * Math.sin(a * 3)); p.x = r * Math.cos(a); p.z = r * Math.sin(a); p.y = h + (fbm3(p.x * 80, 0, p.z * 80, 2) - 0.5) * 0.004; p.r = p.g = p.b = 0.95 + 0.05 * fbm3(p.x * 200, 1, p.z * 200, 1); }, { flip: true, closed: false });
  C.flour = mesh(fg, M.flourPow); C.flour.position.set(0.0, 0.012, 0.0);
  const mg = new THREE.CircleGeometry(0.085, 40); mg.rotateX(-Math.PI / 2); C.milk = mesh(mg, M.milk); C.milk.position.y = 0.03;
  C.butter = mesh(new RoundedBoxGeometry(0.03, 0.02, 0.022, 2, 0.004), M.butter); C.butter.position.set(0.035, 0.05, 0.02); C.butter.rotation.y = 0.5;
  const pile = (mat, col, n, sz, seed) => { const r = RNG(seed), gs = []; for (let i = 0; i < n; i++) { const gg = new THREE.IcosahedronGeometry(sz * (0.6 + r() * 0.6), 0); const a = r() * TAU, d = Math.pow(r(), 0.6) * 0.014; xform(gg, Math.cos(a) * d, r() * 0.004 * (1 - d / 0.014), Math.sin(a) * d, r() * 6, r() * 6, 0); colorize(gg, col, 0.15, i); gs.push(gg); } return mesh(merge(gs), mat); };
  C.sugar = pile(M.sugar, [1, 1, 1], 70, 0.0016, 3); C.sugar.position.set(-0.03, 0.05, 0.02);
  C.salt = pile(M.salt, [1, 1, 1], 40, 0.0011, 4); C.salt.position.set(-0.01, 0.052, -0.035);
  C.yeast = pile(M.yeast, [1, 1, 1], 60, 0.0012, 5); C.yeast.position.set(0.025, 0.052, -0.025);
  for (const k in C) { C[k].visible = false; C[k].scale.setScalar(0.001); grp.add(C[k]); }
  PROPS.bowlC = C;
}

function buildIngredients() {
  // flour tin
  const tin = new THREE.Group();
  const tg = new RoundedBoxGeometry(0.11, 0.2, 0.11, 3, 0.008);
  const tlab = labelTex(512, 512, (x, w, h) => { x.fillStyle = '#e9d39c'; x.fillRect(0, 0, w, h); const r = RNG(3); for (let i = 0; i < 200; i++) { x.fillStyle = `rgba(140,100,40,${r() * 0.05})`; x.fillRect(r() * w, r() * h, r() * 30, r() * 4); } x.strokeStyle = '#7a5a2a'; x.lineWidth = 6; x.strokeRect(40, 150, w - 80, 210); serif(x, 'FLOUR', 120, w / 2, 250, '#5a3a1e'); serif(x, 'farine de blé', 36, w / 2, 330, '#7a5a2a', 'center', true); });
  const tm = [M.label(tlab), M.label(tlab), new THREE.MeshPhysicalMaterial({ color: 0xe9d39c, roughness: 0.35, metalness: 0.3, clearcoat: 0.4 }), M.label(tlab), M.label(tlab), M.label(tlab)];
  for (const m of [tm[0], tm[1], tm[3], tm[4], tm[5]]) { m.metalness = 0.25; m.roughness = 0.4; }
  const tb = mesh(new THREE.BoxGeometry(0.11, 0.2, 0.11), tm); tb.position.y = 0.1; tin.add(tb);
  const lid = mesh(new RoundedBoxGeometry(0.116, 0.025, 0.116, 2, 0.006), M.brass); lid.position.y = 0.205; tin.add(lid);
  tin.position.set(-0.13, 0, -0.44); tin.rotation.y = 0.35; scene.add(tin); PROPS.flourTin = tin; addPick(tin, 'flour');
  // milk bottle
  const mb = new THREE.Group();
  const bprof = [[0, 0], [0.034, 0], [0.038, 0.006], [0.038, 0.11], [0.032, 0.14], [0.02, 0.17], [0.018, 0.19], [0.021, 0.195], [0.019, 0.2], [0, 0.2]];
  const bot = mesh(lathe(bprof, 32), new THREE.MeshPhysicalMaterial({ color: 0xfbf8f2, roughness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.08, sheen: 0.3 })); mb.add(bot);
  const mlab = labelTex(512, 256, (x, w, h) => { x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, w, h); x.fillStyle = '#b8432e'; x.fillRect(0, 0, w, 26); x.fillRect(0, h - 26, w, 26); serif(x, 'MILK', 96, w / 2, h / 2 + 4, '#b8432e'); });
  const lab = mesh(new THREE.CylinderGeometry(0.0385, 0.0385, 0.05, 32, 1, true, -0.9, 1.8), M.label(mlab)); lab.position.y = 0.065; lab.rotation.y = Math.PI * 0.5; mb.add(lab);
  const cap = mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.012, 20), M.enamelRed); cap.position.y = 0.2; mb.add(cap);
  mb.position.set(-0.31, 0, -0.4); scene.add(mb); PROPS.milk = mb; addPick(mb, 'milk');
  // jars: sugar, salt, yeast
  const jar = (name, x, z, h, fillMat, lbl) => {
    const g = new THREE.Group();
    const gl = mesh(lathe([[0, 0], [0.03, 0], [0.033, 0.004], [0.033, h - 0.012], [0.028, h - 0.006], [0.028, h], [0, h]], 28), M.glass, { cast: false }); g.add(gl);
    const fl = mesh(new THREE.CylinderGeometry(0.03, 0.03, h * 0.62, 24), fillMat); fl.position.y = h * 0.31 + 0.003; g.add(fl);
    colorize(fl.geometry, [1, 1, 1]);
    const lid = mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.016, 24), M.cork); lid.position.y = h + 0.006; g.add(lid);
    const lt = labelTex(256, 128, (x, w, hh) => { agedPaper(x, w, hh); x.strokeStyle = '#8a6a40'; x.lineWidth = 3; x.strokeRect(8, 8, w - 16, hh - 16); serif(x, lbl, 46, w / 2, hh / 2 + 2, '#5a3a1e'); });
    const l = mesh(new THREE.CylinderGeometry(0.0335, 0.0335, 0.03, 24, 1, true, -0.7, 1.4), M.label(lt), { cast: false }); l.position.y = h * 0.45; l.rotation.y = Math.PI * 0.5; g.add(l);
    g.position.set(x, 0, z); scene.add(g); PROPS[name] = g; addPick(g, name); return g;
  };
  jar('sugar', -0.47, -0.37, 0.1, M.sugar, 'SUCRE');
  jar('salt', -0.56, -0.25, 0.08, M.salt, 'SEL');
  jar('yeast', 0.06, -0.42, 0.075, M.yeast, 'LEVURE');
  // butter dish
  const bd = new THREE.Group();
  const plate = mesh(lathe([[0, 0], [0.06, 0], [0.07, 0.008], [0.072, 0.01], [0, 0.006]], 32), M.ceramic); plate.scale.set(1.25, 1, 0.9); colorize(plate.geometry, [1, 1, 1]); bd.add(plate);
  const bu = mesh(new RoundedBoxGeometry(0.075, 0.035, 0.045, 3, 0.006), M.butter); bu.position.y = 0.025; bd.add(bu);
  bd.position.set(0.24, 0, -0.38); bd.rotation.y = -0.3; scene.add(bd); PROPS.butter = bd; addPick(bd, 'butter');
  // decorative: eggs in a small bowl, a second milk bottle, wooden spoon crock
  const eb = new THREE.Group();
  const ebowl = mesh(lathe([[0, 0.003], [0.035, 0], [0.055, 0.02], [0.062, 0.035], [0.057, 0.036], [0.05, 0.023], [0.032, 0.008], [0, 0.008]], 28), M.ceramic); colorize(ebowl.geometry, [1, 1, 1]); eb.add(ebowl);
  const er = RNG(2); for (let i = 0; i < 3; i++) { const e = mesh(new THREE.SphereGeometry(0.019, 16, 12), M.egg); e.scale.set(1, 1.28, 1); const a = i / 3 * TAU; e.position.set(Math.cos(a) * 0.022, 0.03, Math.sin(a) * 0.022); e.rotation.set(er() - 0.5, 0, er() - 0.5 + 0.6); eb.add(e); }
  eb.position.set(0.42, 0, -0.5); scene.add(eb);
  const crock = new THREE.Group();
  const cr = mesh(lathe([[0, 0], [0.045, 0], [0.05, 0.01], [0.05, 0.13], [0.054, 0.135], [0.046, 0.135], [0.044, 0.02], [0, 0.02]], 28), M.ceramic); colorize(cr.geometry, lin3([0.86, 0.8, 0.68])); crock.add(cr);
  for (let i = 0; i < 3; i++) { const sp = mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.24, 8), M.woodL); colorize(sp.geometry, [0.95, 0.85, 0.7]); sp.position.set((i - 1) * 0.015, 0.14, (i % 2) * 0.01); sp.rotation.z = (i - 1) * 0.18; crock.add(sp); const hd = mesh(new THREE.SphereGeometry(0.018, 12, 8), M.woodL); hd.scale.set(0.9, 1.4, 0.35); colorize(hd.geometry, [0.95, 0.85, 0.7]); hd.position.set((i - 1) * 0.015 + Math.sin((i - 1) * 0.18) * -0.12, 0.27, (i % 2) * 0.01); crock.add(hd); }
  crock.position.set(-0.68, 0, -0.42); scene.add(crock);
  // linen cloth (front right) where tools rest
  const cl = parametric(30, 30, (u, v, p) => { p.x = (u - 0.5) * 0.2; p.z = (v - 0.5) * 0.16; p.y = 0.002 + 0.004 * fbm3(u * 3, 0, v * 3, 2); p.r = p.g = p.b = 1; const st = (Math.abs(u - 0.12) < 0.02 || Math.abs(u - 0.88) < 0.02) ? 1 : 0; if (st) { p.r = 0.75; p.g = 0.36; p.b = 0.3; } p.u = u * 3; p.v = v * 3; }, { flip: true, closed: false });
  const cloth = mesh(cl, M.linen); cloth.position.set(0.43, 0, 0.12); cloth.rotation.y = 0.15; scene.add(cloth);
}

// ---- tools ----
function buildTools() {
  // rolling pin
  const pin = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 28), M.woodL); colorize(body.geometry, [0.98, 0.86, 0.66]); body.rotation.z = Math.PI / 2; pin.add(body);
  for (const s of [-1, 1]) { const h = mesh(lathe([[0, 0], [0.008, 0], [0.011, 0.02], [0.012, 0.055], [0.009, 0.07], [0, 0.072]], 16), M.woodL); colorize(h.geometry, [0.92, 0.76, 0.55]); h.rotation.z = -s * Math.PI / 2; h.position.x = s * 0.13; pin.add(h); }
  pin.position.set(0.33, BOARD_Y + 0.022, -0.02); pin.rotation.y = Math.PI / 2 + 0.25; scene.add(pin); PROPS.pin = pin;
  PROPS.pinHome = { p: pin.position.clone(), r: pin.rotation.y };
  // pastry brush
  const br = new THREE.Group();
  const hdl = mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.13, 10), M.woodL); colorize(hdl.geometry, [0.9, 0.72, 0.5]); hdl.rotation.x = Math.PI / 2; hdl.position.z = 0.065; br.add(hdl);
  const fer = mesh(new THREE.BoxGeometry(0.03, 0.008, 0.016), M.steel); fer.position.z = -0.004; br.add(fer);
  const bri = mesh(new RoundedBoxGeometry(0.03, 0.007, 0.032, 2, 0.003), M.bristle); bri.position.z = -0.026; br.add(bri);
  br.position.set(0.47, 0.008, 0.1); br.rotation.y = 0.5; scene.add(br); PROPS.brush = br; PROPS.brushHome = { p: br.position.clone(), r: br.rotation.y };
  // knife / lame
  const kn = new THREE.Group();
  const bl = mesh(new THREE.BoxGeometry(0.004, 0.022, 0.12), M.chrome); bl.position.set(0, 0.011, -0.06); kn.add(bl);
  const kh = mesh(new RoundedBoxGeometry(0.014, 0.02, 0.09, 2, 0.005), M.woodL); colorize(kh.geometry, [0.55, 0.36, 0.22]); kh.position.set(0, 0.01, 0.045); kn.add(kh);
  kn.position.set(0.4, 0.004, 0.17); kn.rotation.set(0, 0.2, Math.PI / 2); scene.add(kn); PROPS.knife = kn; PROPS.knifeHome = { p: kn.position.clone(), r: kn.rotation.clone() };
  // spatula (for mixing)
  const sp = new THREE.Group();
  const sh = mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.2, 10), M.woodL); colorize(sh.geometry, [0.95, 0.82, 0.62]); sh.position.y = 0.1; sp.add(sh);
  const sb = mesh(new THREE.SphereGeometry(0.028, 16, 10), M.woodL); sb.scale.set(0.9, 1.3, 0.22); colorize(sb.geometry, [0.95, 0.82, 0.62]); sb.position.y = -0.01; sp.add(sb);
  sp.visible = false; scene.add(sp); PROPS.spatula = sp;
  // baking tray with parchment
  const tr = new THREE.Group();
  const M_alu = std({ color: 0xb5b0a8, metalness: 0.85, roughness: 0.42 }); const tray = mesh(new RoundedBoxGeometry(0.24, 0.006, 0.2, 2, 0.002), M_alu); tray.position.y = 0.003; tr.add(tray);
  for (const [w, d, x, z] of [[0.24, 0.004, 0, 0.1], [0.24, 0.004, 0, -0.1], [0.004, 0.2, 0.12, 0], [0.004, 0.2, -0.12, 0]]) { const r = mesh(new RoundedBoxGeometry(w + 0.003, 0.014, d + 0.003, 2, 0.0018), M_alu); r.position.set(x, 0.007, z); tr.add(r); }
  const pa = mesh(parametric(12, 12, (u, v, p) => { p.x = (u - 0.5) * 0.215; p.z = (v - 0.5) * 0.175; p.y = 0.0068 + 0.0006 * (1 + Math.sin(u * 9) * Math.sin(v * 7)); }, { flip: true, closed: false }), M.parchment); tr.add(pa);
  tr.visible = false; scene.add(tr); PROPS.tray = tr;
  // loaf pan (shokupan)
  const pan = new THREE.Group();
  const L = 0.17, Wd = 0.1, H = 0.09, t = 0.002;
  const pg = []; const side = (w, h, x, y, z, rx, rz) => { const g = new THREE.BoxGeometry(w, h, t); xform(g, x, y, z, rx, 0, rz); pg.push(g); };
  const bot = new THREE.BoxGeometry(L - 0.01, t, Wd - 0.01); xform(bot, 0, t / 2, 0); pg.push(bot);
  side(L, H, 0, H / 2, Wd / 2, -0.04, 0); side(L, H, 0, H / 2, -Wd / 2, 0.04, 0);
  for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(t, H, Wd); xform(g, s * L / 2, H / 2, 0, 0, 0, s * 0.04); pg.push(g); }
  const rim = new THREE.TorusGeometry(1, 0.003, 6, 4); // unused placeholder kept simple
  const pm = mesh(merge(pg), new THREE.MeshStandardMaterial({ color: 0x8a8580, metalness: 0.75, roughness: 0.36, side: THREE.DoubleSide, vertexColors: true }));
  pan.add(pm);
  for (const s of [-1, 1]) { const lip = mesh(new THREE.BoxGeometry(L + 0.012, 0.004, 0.008), M.steelDark); lip.position.set(0, H, s * (Wd / 2 + 0.004)); pan.add(lip); const lip2 = mesh(new THREE.BoxGeometry(0.008, 0.004, Wd + 0.02), M.steelDark); lip2.position.set(s * (L / 2 + 0.004), H, 0); pan.add(lip2); }
  pan.visible = false; scene.add(pan); PROPS.pan = pan; PROPS.panDim = { L, Wd, H };
  // cooling rack
  const rack = new THREE.Group(); const wires = [];
  for (let i = -6; i <= 6; i++) { const g = new THREE.CylinderGeometry(0.0013, 0.0013, 0.22, 6); g.rotateX(Math.PI / 2); xform(g, i * 0.022, 0.014, 0); wires.push(g); }
  for (const z of [-0.1, -0.04, 0.04, 0.1]) { const g = new THREE.CylinderGeometry(0.0015, 0.0015, 0.28, 6); g.rotateZ(Math.PI / 2); xform(g, 0, 0.012, z); wires.push(g); }
  for (const x of [-0.13, 0.13]) for (const z of [-0.1, 0.1]) { const g = new THREE.CylinderGeometry(0.0015, 0.0015, 0.014, 6); xform(g, x, 0.006, z); wires.push(g); }
  const rk = mesh(merge(wires), M.steel); rack.add(rk); rack.visible = false; scene.add(rack); PROPS.rack = rack;
  // butter slab for lamination
  const bs = mesh(new RoundedBoxGeometry(0.08, 0.006, 0.08, 2, 0.002), M.butter); bs.visible = false; scene.add(bs); PROPS.butterSlab = bs;
}

// ---- oven ----
const OVEN = { g: null, door: null, heat: [], light: null, glow: 0, open: 0, pos: new THREE.Vector3(0.68, 0, -0.3), rotY: -0.62, inside: new THREE.Object3D() };
function buildOven() {
  const g = new THREE.Group();
  const W = 0.44, H = 0.3, D = 0.34;
  const y0 = 0.012, ctrlW = 0.12, sideW = 0.035, botH = 0.045, topH = 0.035;
  const parts = [[W, topH, D, 0, y0 + H - topH / 2, 0], [W, botH, D, 0, y0 + botH / 2, 0], [sideW, H, D, -W / 2 + sideW / 2, y0 + H / 2, 0], [ctrlW, H, D, W / 2 - ctrlW / 2, y0 + H / 2, 0], [W, H, 0.03, 0, y0 + H / 2, -D / 2 + 0.015]];
  for (const [w, h, d, x, y, z] of parts) { const b = mesh(new RoundedBoxGeometry(w, h, d, 3, 0.012), M.enamel); b.position.set(x, y, z); g.add(b); }
  const cW = W - sideW - ctrlW, cH = H - botH - topH, cx = -W / 2 + sideW + cW / 2, cy = y0 + botH + cH / 2;
  const cav = mesh(new THREE.BoxGeometry(cW - 0.004, cH - 0.004, D - 0.034), new THREE.MeshStandardMaterial({ color: 0x241b14, roughness: 0.75, metalness: 0.2, envMapIntensity: 0.15, side: THREE.BackSide }), { cast: false, recv: false }); cav.position.set(cx, cy, 0.015); g.add(cav);
  const fp = []; for (const [w, h, x, y] of [[cW + 0.02, 0.01, 0, cH / 2 + 0.005], [cW + 0.02, 0.01, 0, -cH / 2 - 0.005], [0.01, cH, -cW / 2 - 0.005, 0], [0.01, cH, cW / 2 + 0.005, 0]]) { const b = new THREE.BoxGeometry(w, h, 0.006); xform(b, cx + x, cy + y, D / 2 + 0.001); fp.push(b); }
  g.add(mesh(merge(fp), M.black));
  // heating elements
  for (const y of [cy + cH / 2 - 0.02, cy - cH / 2 + 0.018]) {
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(new THREE.Vector3(cx - cW / 2 + 0.02 + t * (cW - 0.04), y, -0.1 + 0.03 * Math.sin(t * TAU * 3))); }
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.0035, 6, false);
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.06, 0.02) }); const hm = new THREE.Mesh(tg, m); g.add(hm); OVEN.heat.push(m);
  }
  // rack
  const rk = []; for (let i = 0; i < 9; i++) { const c = new THREE.CylinderGeometry(0.0015, 0.0015, D - 0.08, 6); c.rotateX(Math.PI / 2); xform(c, cx - cW / 2 + 0.03 + i * (cW - 0.06) / 8, cy - cH / 2 + 0.045, -0.01); rk.push(c); }
  const rack = mesh(merge(rk), M.steel); g.add(rack);
  OVEN.inside.position.set(cx, cy - cH / 2 + 0.047, 0.0); g.add(OVEN.inside);
  // door (hinged at bottom)
  const door = new THREE.Group(); door.position.set(cx, cy - cH / 2 - 0.012, D / 2 + 0.004);
  const dfr = []; const dw = cW + 0.04, dh = cH + 0.035;
  for (const [w, h, x, y] of [[dw, 0.025, 0, dh - 0.0125], [dw, 0.022, 0, 0.011], [0.022, dh, -dw / 2 + 0.011, dh / 2], [0.022, dh, dw / 2 - 0.011, dh / 2]]) { const b = new THREE.BoxGeometry(w, h, 0.014); xform(b, x, y, 0.007); dfr.push(b); }
  const dm = mesh(merge(dfr), M.enamel); door.add(dm);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(dw - 0.04, dh - 0.045), M.glassDark); gl.position.set(0, dh / 2, 0.01); door.add(gl);
  const hd = mesh(new THREE.CylinderGeometry(0.005, 0.005, dw - 0.06, 12), M.chrome); hd.rotation.z = Math.PI / 2; hd.position.set(0, dh - 0.008, 0.03); door.add(hd);
  for (const s of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.022, 8), M.chrome); p.rotation.x = Math.PI / 2; p.position.set(s * (dw / 2 - 0.04), dh - 0.008, 0.02); door.add(p); }
  g.add(door); OVEN.door = door;
  // control panel: dials + little window light
  const px = W / 2 - 0.06;
  for (const [y, i] of [[cy + 0.06, 0], [cy - 0.01, 1]]) { const k = new THREE.Group(); const base = mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.006, 24), M.chrome); base.rotation.x = Math.PI / 2; k.add(base); const kn = mesh(lathe([[0, 0], [0.017, 0], [0.018, 0.012], [0.012, 0.02], [0, 0.021]], 20), M.brass); kn.rotation.x = Math.PI / 2; kn.position.z = 0.003; k.add(kn); const ptr = mesh(new THREE.BoxGeometry(0.003, 0.012, 0.004), M.black); ptr.position.set(0, 0.008, 0.024); k.add(ptr); k.position.set(px, y, D / 2 + 0.004); g.add(k); OVEN['knob' + i] = k; }
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.006, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.1, 0.05) })); lamp.position.set(px, cy - 0.065, D / 2 + 0.004); g.add(lamp); OVEN.lamp = lamp.material;
  const plate = labelTex(256, 64, (x, w, h) => { x.fillStyle = '#d7a85a'; x.fillRect(0, 0, w, h); serif(x, 'Petit Four', 40, w / 2, h / 2, '#4a2a10', 'center', true); });
  const nm = mesh(new THREE.PlaneGeometry(0.08, 0.02), new THREE.MeshStandardMaterial({ map: plate, metalness: 0.8, roughness: 0.35 })); nm.position.set(cx, H + 0.012 - 0.025, D / 2 + 0.006); g.add(nm);
  // feet
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const f = mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.014, 12), M.black); f.position.set(sx * (W / 2 - 0.04), 0.007, sz * (D / 2 - 0.04)); g.add(f); }
  OVEN.light = new THREE.PointLight(0xff8a3a, 0, 0.35, 2); OVEN.light.position.set(cx, cy + 0.04, 0.02); g.add(OVEN.light);
  g.position.copy(OVEN.pos); g.rotation.y = OVEN.rotY; scene.add(g); OVEN.g = g; addPick(g, 'oven');
  OVEN.cav = { cx, cy, cW, cH, D };
}
function setOvenHeat(k) { // 0..1
  OVEN.glow = k;
  for (const m of OVEN.heat) m.color.setRGB(0.25 + 3.2 * k, 0.06 + 0.9 * k * k, 0.02 + 0.15 * k * k);
  OVEN.light.intensity = 0.15 + 0.75 * k;
  OVEN.lamp.color.setRGB(0.3 + 2.5 * k, 0.1 + 0.8 * k, 0.05);
}

// ---- generic particles (flour puffs, steam, crumbs) ----
const PART = { pts: null, n: 260, i: 0, pos: null, vel: null, life: null, col: null, size: null };
function buildParticles() {
  const n = PART.n, g = new THREE.BufferGeometry();
  PART.pos = new Float32Array(n * 3); PART.vel = new Float32Array(n * 3); PART.life = new Float32Array(n); PART.col = new Float32Array(n * 4); PART.kind = new Uint8Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(PART.pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(PART.col, 4));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uScale: { value: innerHeight * DPR } },
    vertexShader: 'attribute vec4 aCol;varying vec4 vC;uniform float uScale;void main(){vC=aCol;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=uScale*0.004*(1.0+aCol.a*2.0)/-mv.z;}',
    fragmentShader: 'varying vec4 vC;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);if(d>.5)discard;gl_FragColor=vec4(vC.rgb,(1.-d*2.)*vC.a);}',
  });
  PART.pts = new THREE.Points(g, m); PART.pts.frustumCulled = false; scene.add(PART.pts); PART.mat = m;
  for (let i = 0; i < n; i++) PART.pos[i * 3 + 1] = -10;
}
function emit(x, y, z, n, kind = 'flour', spread = 0.01) {
  for (let k = 0; k < n; k++) {
    const i = PART.i = (PART.i + 1) % PART.n;
    PART.pos.set([x + (Math.random() - 0.5) * spread, y, z + (Math.random() - 0.5) * spread], i * 3);
    const a = Math.random() * TAU, s = kind === 'steam' ? 0.006 : 0.04 * Math.random();
    PART.vel.set([Math.cos(a) * s, kind === 'steam' ? 0.03 + Math.random() * 0.03 : 0.03 + Math.random() * 0.05, Math.sin(a) * s], i * 3);
    PART.life[i] = kind === 'steam' ? 2.2 + Math.random() : 0.8 + Math.random() * 0.8; PART.kind[i] = kind === 'steam' ? 1 : kind === 'smoke' ? 2 : 0;
  }
}
function updParticles(dt) {
  for (let i = 0; i < PART.n; i++) {
    if (PART.life[i] <= 0) { PART.col[i * 4 + 3] = 0; continue; }
    PART.life[i] -= dt; const k = PART.kind[i];
    PART.vel[i * 3 + 1] -= (k === 0 ? 0.09 : -0.004) * dt;
    for (let a = 0; a < 3; a++) { PART.vel[i * 3 + a] *= Math.exp(-dt * (k === 0 ? 3 : 0.8)); PART.pos[i * 3 + a] += PART.vel[i * 3 + a] * dt; }
    if (k === 0 && PART.pos[i * 3 + 1] < BOARD_Y) { PART.pos[i * 3 + 1] = BOARD_Y; PART.vel[i * 3 + 1] = 0; }
    const L = PART.life[i];
    if (k === 0) PART.col.set([1, 0.99, 0.96, Math.min(1, L) * 0.55], i * 4);
    else if (k === 1) PART.col.set([1, 0.98, 0.95, Math.min(1, L * 0.5) * 0.16 * smooth(0, 0.4, 3 - L)], i * 4);
    else PART.col.set([0.25, 0.22, 0.2, Math.min(1, L * 0.5) * 0.25], i * 4);
  }
  PART.pts.geometry.attributes.position.needsUpdate = true; PART.pts.geometry.attributes.aCol.needsUpdate = true;
}
