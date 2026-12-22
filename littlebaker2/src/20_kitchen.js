// ================= the one compact baking corner =================
const BOARD_Y = 0.12;
const world = group();
const ING = {};   // ingredient containers on the back row

function labelPlate(text, sub, w, h, curveR) {
  const [c, g] = canvas2d(512, Math.round(512 * h / w));
  const H = c.height;
  g.fillStyle = '#f6efdc'; g.beginPath(); g.roundRect(6, 6, 500, H - 12, 40); g.fill();
  g.strokeStyle = '#7a4a28'; g.lineWidth = 8; g.beginPath(); g.roundRect(24, 24, 464, H - 48, 26); g.stroke();
  g.fillStyle = '#5a321b'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = H * 0.46;
  do { g.font = `700 ${size}px "Hiragino Mincho ProN","Noto Serif JP",serif`; size -= 4; } while (g.measureText(text).width > 420);
  g.fillText(text, 256, H * (sub ? 0.43 : 0.52));
  if (sub) { g.font = `600 ${H * 0.16}px Georgia,serif`; g.fillText(sub, 256, H * 0.76); }
  const geo = curveR
    ? new THREE.CylinderGeometry(curveR, curveR, h, 24, 1, true, -w / curveR / 2, w / curveR)
    : new THREE.PlaneGeometry(w, h);
  return new THREE.Mesh(geo, std({ map: canvasTexture(c), roughness: 0.7 }));
}

// ---------- table, wall, cloth ----------
{
  const top = mesh(new THREE.BoxGeometry(30, 0.4, 9), MAT.table, 0, -0.2, -0.7, world);
  top.castShadow = false;
  // wall with warm plaster
  const [c, g] = canvas2d(1024, 512);
  const r = RNG(3);
  g.fillStyle = '#d9b98f'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 5000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,238,205,.09)' : 'rgba(120,80,45,.07)'; g.beginPath(); g.arc(r() * 1024, r() * 512, 2 + r() * 14, 0, TAU); g.fill(); }
  const wallTex = canvasTexture(c);
  const wall = mesh(new THREE.PlaneGeometry(40, 14), std({ map: wallTex, roughness: 0.95 }), 0, 3.6, -7.6, world, false);
  // window with soft daylight
  const [wc, wg] = canvas2d(256, 320);
  const gr = wg.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, '#cfe6f4'); gr.addColorStop(0.55, '#fff1cf'); gr.addColorStop(1, '#c9d29a');
  wg.fillStyle = gr; wg.fillRect(0, 0, 256, 320);
  for (let i = 0; i < 90; i++) { wg.fillStyle = `rgba(${110 + r() * 60 | 0},${135 + r() * 60 | 0},${70 + r() * 30 | 0},.35)`; wg.beginPath(); wg.arc(r() * 256, 250 + r() * 70, 8 + r() * 22, 0, TAU); wg.fill(); }
  const winM = new THREE.MeshBasicMaterial({ map: canvasTexture(wc) });
  const frame = woodMat(0xc08a58, 0.3, 0.3);
  for (const x of [-4.4, 4.4]) {
    mesh(new THREE.PlaneGeometry(2.2, 2.8), winM, x, 2.5, -7.56, world, false);
    for (const [w, h, px, py] of [[2.45, 0.14, 0, 1.45], [2.45, 0.18, 0, -1.47], [0.14, 2.95, -1.17, 0], [0.14, 2.95, 1.17, 0], [0.07, 2.8, 0, 0], [2.2, 0.07, 0, 0.2]])
      mesh(new THREE.BoxGeometry(w, h, 0.1), frame, x + px, 2.5 + py, -7.5, world);
  }
  // shelf with jars
  mesh(new THREE.BoxGeometry(4.6, 0.14, 0.7), frame, 0, 4.1, -7.25, world);
  const jr = RNG(11);
  for (let i = 0; i < 7; i++) {
    const h = 0.45 + jr() * 0.4, x = -1.9 + i * 0.63;
    mesh(lathe([[0, 0], [0.2, 0], [0.23, 0.05], [0.23, h - 0.08], [0.15, h], [0.15, h + 0.06]], 20), [MAT.cream, MAT.terracotta, MAT.sage, MAT.blue][i % 4], x, 4.17, -7.25, world);
  }
}

// ---------- pastry board ----------
const BOARD_W = 3.9, BOARD_D = 3.0, BOARD_Z = 0.2;
const boardMesh = (() => {
  const s = new THREE.Shape();
  const w = BOARD_W / 2, d = BOARD_D / 2, r = 0.14;
  s.moveTo(-w + r, -d); s.lineTo(w - r, -d); s.quadraticCurveTo(w, -d, w, -d + r); s.lineTo(w, d - r); s.quadraticCurveTo(w, d, w - r, d);
  s.lineTo(-w + r, d); s.quadraticCurveTo(-w, d, -w, d - r); s.lineTo(-w, -d + r); s.quadraticCurveTo(-w, -d, -w + r, -d);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  return mesh(geo, MAT.board, 0, 0.005, BOARD_Z, world);
})();

// flour dusting on the board (painted, grows as you work)
const flourLayer = (() => {
  const [c, g] = canvas2d(1024, 800);
  const tex = canvasTexture(c);
  const m = mesh(new THREE.PlaneGeometry(BOARD_W * 0.99, BOARD_D * 0.99), std({ map: tex, transparent: true, roughness: 1, depthWrite: false }), 0, BOARD_Y + 0.004, BOARD_Z, world, false);
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  const r = RNG(21);
  let dirty = true;
  function puff(x, z, radius, n, strength = 1) {
    const px = (x / (BOARD_W * 0.99) + 0.5) * 1024, py = ((z - BOARD_Z) / (BOARD_D * 0.99) + 0.5) * 800;
    const R = radius / (BOARD_W * 0.99) * 1024;
    const soft = g.createRadialGradient(px, py, 0, px, py, R);
    soft.addColorStop(0, `rgba(248,243,232,${0.20 * strength})`); soft.addColorStop(1, 'rgba(248,243,232,0)');
    g.fillStyle = soft; g.beginPath(); g.arc(px, py, R, 0, TAU); g.fill();
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = Math.pow(r(), 0.65) * R * 1.25, s = r() < 0.03 ? 2 + r() * 4 : 0.5 + r() * 1.7;
      g.fillStyle = `rgba(250,246,236,${(0.25 + r() * 0.65) * strength})`;
      g.beginPath(); g.arc(px + Math.cos(a) * d, py + Math.sin(a) * d * 0.9, s, 0, TAU); g.fill();
    }
    dirty = true;
  }
  return {
    puff,
    reset() {
      g.clearRect(0, 0, 1024, 800);
      for (let i = 0; i < 14; i++) puff((r() - 0.5) * 2.0, BOARD_Z + (r() - 0.5) * 1.5, 0.25 + r() * 0.45, 300, 0.75);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(250,246,236,${r() * 0.7})`; g.fillRect(r() * 1024, r() * 800, 1.5 + r(), 1.5 + r()); }
      dirty = true;
    },
    update() { if (dirty) { tex.needsUpdate = true; dirty = false; } },
    mesh: m,
  };
})();
flourLayer.reset();

// ---------- ingredient row ----------
function ingredient(id, name, x, z, build) {
  const g = group(x, 0, z, world);
  build(g);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.25, 10), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.6; hit.userData.ing = id; g.add(hit);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.53, 40), new THREE.MeshBasicMaterial({ color: 0xffd26a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; g.add(ring);
  ING[id] = { id, name, group: g, hit, ring, home: g.position.clone(), want: false, done: false };
}
const jar = (g, fillColor, level, grain = 1) => {
  mesh(lathe([[0, 0.02], [0.3, 0.02], [0.33, 0.09], [0.33, 0.62], [0.25, 0.72], [0.25, 0.78]], 32), MAT.glass, 0, 0, 0, g, false);
  mesh(lathe([[0, 0.04], [0.3, 0.04], [0.31, 0.1], [0.31, level], [0.16, level + 0.04 * grain], [0, level + 0.07 * grain]], 32), std({ color: fillColor, roughness: 0.95 }), 0, 0, 0, g);
  mesh(lathe([[0, 0.76], [0.25, 0.76], [0.27, 0.8], [0.27, 0.88], [0.22, 0.91], [0, 0.91]], 32), MAT.cork, 0, 0, 0, g);
};
ingredient('flour', '小麦粉', -1.95, -2.05, g => {
  const tinM = phys({ color: 0xc9a15e, roughness: 0.34, metalness: 0.35, clearcoat: 0.5 });
  mesh(new RoundedBoxGeometry(0.82, 1.05, 0.62, 4, 0.06), tinM, 0, 0.525, 0, g);
  mesh(new RoundedBoxGeometry(0.86, 0.12, 0.66, 3, 0.04), MAT.brass, 0, 1.08, 0, g);
  const l = labelPlate('小麦粉', 'FLOUR', 0.66, 0.46); l.position.set(0, 0.52, 0.314); g.add(l);
});
ingredient('sugar', '砂糖', -1.1, -2.1, g => { jar(g, 0xf7f3ea, 0.5); const l = labelPlate('砂糖', 'SUGAR', 0.42, 0.22, 0.335); l.position.y = 0.34; g.add(l); });
ingredient('salt', '塩', -0.36, -2.15, g => {
  mesh(lathe([[0, 0], [0.24, 0], [0.34, 0.14], [0.34, 0.42], [0.28, 0.5], [0.24, 0.5], [0.24, 0.44], [0, 0.44]], 40), MAT.blue, 0, 0, 0, g);
  mesh(lathe([[0, 0.56], [0.08, 0.55], [0.24, 0.5], [0.3, 0.49]], 40), MAT.blue, 0, 0, 0, g);
  mesh(new THREE.SphereGeometry(0.065, 20, 14), MAT.cork, 0, 0.6, 0, g);
  const l = labelPlate('塩', 'SALT', 0.36, 0.22, 0.345); l.position.y = 0.27; g.add(l);
});
ingredient('yeast', 'イースト', 0.36, -2.15, g => { jar(g, 0xc59a62, 0.34, 1.4); const l = labelPlate('イースト', 'YEAST', 0.5, 0.22, 0.335); l.position.y = 0.46; g.add(l); });
function bottle(g, liquid, name, sub) {
  const body = [[0, 0], [0.25, 0], [0.3, 0.06], [0.3, 0.66], [0.26, 0.8], [0.13, 0.96], [0.12, 1.12], [0.15, 1.15], [0.15, 1.19], [0.1, 1.19]];
  mesh(lathe(body, 40), liquid, 0, 0, 0, g);
  mesh(lathe([[0, 1.18], [0.1, 1.18], [0.12, 1.28], [0, 1.29]], 20), MAT.cork, 0, 0, 0, g);
  const l = labelPlate(name, sub, 0.5, 0.32, 0.305); l.position.y = 0.4; g.add(l);
}
ingredient('milk', '牛乳', 1.1, -2.12, g => bottle(g, MAT.white, '牛乳', 'MILK'));
ingredient('water', 'ぬるま湯', 1.1, -2.12, g => bottle(g, phys({ color: 0xbcd8dc, roughness: 0.06, clearcoat: 1, metalness: 0.1, envMapIntensity: 1.6 }), 'ぬるま湯', 'WATER'));
ingredient('butter', 'バター', 1.93, -2.05, g => {
  mesh(lathe([[0, 0], [0.36, 0], [0.42, 0.05], [0.44, 0.08], [0.34, 0.06], [0, 0.06]], 40), MAT.cream, 0, 0, 0, g);
  mesh(new RoundedBoxGeometry(0.46, 0.24, 0.3, 4, 0.035), MAT.butter, 0, 0.19, 0, g).rotation.y = 0.25;
});

// ---------- side props (kept quiet so the bread stays the star) ----------
const sideProps = group(0, 0, 0, world);
{
  // copper pot
  const pot = group(-3.45, 0, -2.0, sideProps);
  mesh(lathe([[0, 0], [0.66, 0], [0.74, 0.08], [0.74, 0.8], [0.79, 0.84], [0.73, 0.86]], 48), MAT.copper, 0, 0, 0, pot);
  mesh(lathe([[0, 1.02], [0.3, 0.99], [0.62, 0.9], [0.75, 0.86]], 48), MAT.copper, 0, 0, 0, pot);
  mesh(new THREE.SphereGeometry(0.09, 20, 12), MAT.brass, 0, 1.08, 0, pot);
  // utensil crock with spoons
  const cr = group(-2.95, 0, -0.55, sideProps);
  mesh(lathe([[0, 0], [0.34, 0], [0.4, 0.07], [0.4, 0.66], [0.44, 0.7], [0.36, 0.72], [0.34, 0.66], [0.34, 0.1], [0, 0.1]], 40), MAT.cream, 0, 0, 0, cr);
  for (const [rx, rz, kind] of [[-0.3, -0.34, 0], [0.12, -0.45, 1], [-0.1, 0.16, 2]]) {
    const u = group(0, 0.2, 0, cr); u.rotation.set(rx, 0, rz);
    mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.15, 12), MAT.pin, 0, 0.55, 0, u);
    if (kind < 2) { const head = mesh(new THREE.SphereGeometry(0.16, 24, 16), MAT.pin, 0, 1.22, 0, u); head.scale.set(kind ? 0.8 : 1, 1.35, 0.25); }
    else mesh(new RoundedBoxGeometry(0.24, 0.38, 0.04, 2, 0.015), MAT.pin, 0, 1.28, 0, u);
  }
  // egg bowl
  const eb = group(-2.75, 0, 0.75, sideProps);
  mesh(lathe([[0, 0], [0.22, 0], [0.42, 0.14], [0.52, 0.34], [0.54, 0.36], [0.49, 0.36], [0.4, 0.17], [0.2, 0.07], [0, 0.07]], 48), MAT.white, 0, 0, 0, eb);
  for (const [x, z, y, rz] of [[-0.17, 0.05, 0.27, 0.9], [0.16, -0.08, 0.26, -0.6], [0.08, 0.19, 0.27, 1.6], [-0.02, -0.02, 0.4, 0.3]]) {
    const e = mesh(new THREE.SphereGeometry(0.145, 28, 20), MAT.egg, x, y, z, eb); e.scale.set(1, 1.3, 1); e.rotation.set(0.4, x * 3, rz);
  }
  // flour bowl and scoop
  const fb = group(2.8, 0, -0.85, sideProps);
  mesh(lathe([[0, 0], [0.26, 0], [0.46, 0.12], [0.52, 0.28], [0.54, 0.3], [0.48, 0.31], [0.43, 0.16], [0, 0.1]], 48), MAT.terracotta, 0, 0, 0, fb);
  const fl = mesh(new THREE.SphereGeometry(0.44, 40, 20, 0, TAU, 0, Math.PI / 2), MAT.flour, 0, 0.16, 0, fb); fl.scale.y = 0.42;
  const sc = group(0.1, 0.34, -0.05, fb); sc.rotation.set(0, -0.6, 0.5);
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 12), MAT.handle, 0.3, 0, 0, sc).rotation.z = Math.PI / 2;
  // measuring cups
  for (const [x, z, s] of [[2.75, 0.2, 1], [3.15, 0.55, 0.75]]) {
    const cup = group(x, 0, z, sideProps); cup.scale.setScalar(s);
    mesh(lathe([[0, 0], [0.22, 0], [0.26, 0.04], [0.28, 0.34], [0.3, 0.36], [0.25, 0.36], [0.23, 0.06], [0, 0.06]], 36), MAT.steel, 0, 0, 0, cup);
    mesh(new RoundedBoxGeometry(0.4, 0.04, 0.09, 2, 0.015), MAT.steel, 0.44, 0.32, 0, cup);
  }
  // folded linen
  const linen = linenMaterial();
  const lg = group(2.85, 0, 1.55, sideProps); lg.rotation.y = -0.25;
  const cg = new THREE.PlaneGeometry(1.3, 1.1, 40, 36); cg.rotateX(-Math.PI / 2);
  const p = cg.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.03 + 0.035 * fbm3(p.getX(i) * 4, 2, p.getZ(i) * 4) + 0.035 * smooth(0.1, 0.16, p.getX(i)));
  cg.computeVertexNormals();
  mesh(cg, linen, 0, 0, 0, lg);
}

// ---------- tools ----------
function rollingPin(parent) {
  const g = group(0, 0, 0, parent);
  const m = mesh(lathe([[0, -0.95], [0.13, -0.95], [0.165, -0.91], [0.17, 0], [0.165, 0.91], [0.13, 0.95], [0, 0.95]], 40), MAT.pin, 0, 0, 0, g);
  m.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) {
    const h = mesh(lathe([[0, -0.2], [0.055, -0.2], [0.07, -0.14], [0.055, 0.0], [0.05, 0.14], [0.075, 0.19], [0, 0.21]], 24), MAT.handle, s * 1.13, 0, 0, g);
    h.rotation.z = -s * Math.PI / 2;
  }
  g.userData.spin = m;
  return g;
}
const pin = rollingPin(world);
const PIN_HOME = { pos: V3(2.55, 0.17, 1.05), ry: 1.35 };
pin.position.copy(PIN_HOME.pos); pin.rotation.y = PIN_HOME.ry;

const scraper = group(0, 0, 0, world);
mesh(new RoundedBoxGeometry(0.75, 0.42, 0.028, 2, 0.01), MAT.steel, 0, 0.21, 0, scraper);
mesh(new RoundedBoxGeometry(0.72, 0.17, 0.1, 3, 0.04), MAT.handle, 0, 0.46, 0, scraper);
scraper.visible = false;

const knife = group(0, 0, 0, world);
{
  const s = new THREE.Shape();
  s.moveTo(-0.95, 0); s.lineTo(0.62, 0); s.lineTo(0.62, 0.26); s.lineTo(-0.7, 0.26); s.quadraticCurveTo(-0.98, 0.2, -0.95, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: false });
  geo.translate(0, 0, -0.009); geo.rotateY(Math.PI / 2);
  mesh(geo, MAT.steel, 0, 0, 0, knife);
  mesh(new RoundedBoxGeometry(0.11, 0.2, 0.7, 3, 0.045), MAT.handle, 0, 0.14, -0.95, knife);
}
knife.visible = false;

// ---------- mixing bowl ----------
const bowl = group(0, BOARD_Y, BOARD_Z - 0.05, world);
mesh(lathe([[0, 0], [0.55, 0], [0.62, 0.05], [0.98, 0.3], [1.16, 0.66], [1.22, 0.72], [1.17, 0.75], [1.09, 0.68], [0.9, 0.36], [0.55, 0.14], [0, 0.11]], 72), MAT.cream, 0, 0, 0, bowl);
mesh(new THREE.TorusGeometry(1.19, 0.028, 10, 72), MAT.blue, 0, 0.735, 0, bowl).rotation.x = Math.PI / 2;
// inner height of the bowl at radius r
const bowlFloor = r => r < 0.55 ? 0.115 + 0.03 * (r / 0.55) ** 2 : r < 0.9 ? lerp(0.14, 0.36, (r - 0.55) / 0.35) : lerp(0.36, 0.68, clamp((r - 0.9) / 0.19));
bowl.visible = false;

// ---------- loaf tin & baking tray ----------
function makeTin(parent) {
  const g = group(0, 0, 0, parent);
  const w = 2.0, d = 1.02, h = 0.72, t = 0.03;
  mesh(new THREE.BoxGeometry(w, t, d), MAT.tin, 0, t / 2, 0, g);
  for (const s of [-1, 1]) {
    mesh(new RoundedBoxGeometry(w + t, h, t, 2, 0.01), MAT.tin, 0, h / 2, s * (d / 2 + t / 2), g);
    mesh(new RoundedBoxGeometry(t, h, d + t, 2, 0.01), MAT.tin, s * (w / 2 + t / 2), h / 2, 0, g);
    mesh(new THREE.CylinderGeometry(0.025, 0.025, w + 0.08, 10), MAT.tin, 0, h, s * (d / 2 + t), g).rotation.z = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.025, 0.025, d + 0.06, 10), MAT.tin, s * (w / 2 + t), h, 0, g).rotation.x = Math.PI / 2;
  }
  return g;
}
function makeTray(parent) {
  const g = group(0, 0, 0, parent);
  mesh(new RoundedBoxGeometry(2.8, 0.05, 1.8, 2, 0.02), MAT.tray, 0, 0.025, 0, g);
  for (const s of [-1, 1]) {
    mesh(new RoundedBoxGeometry(2.86, 0.09, 0.07, 2, 0.02), MAT.tray, 0, 0.06, s * 0.9, g);
    mesh(new RoundedBoxGeometry(0.07, 0.09, 1.86, 2, 0.02), MAT.tray, s * 1.4, 0.06, 0, g);
  }
  return g;
}

// ---------- oven ----------
const oven = group(0, 0, -5.0, world);
const ovenGlow = new THREE.PointLight(0xff7a22, 0, 4.5, 1.6);
const ovenElements = [];
{
  const body = phys({ color: 0xa8432c, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const inner = std({ color: 0x3a322c, roughness: 0.65, metalness: 0.4 });
  const W = 3.9, H = 2.9, D = 2.0, winW = 2.95, winY0 = 0.42, winY1 = 2.08;
  mesh(new RoundedBoxGeometry(W, winY0, D, 4, 0.08), body, 0, winY0 / 2, 0, oven);
  mesh(new RoundedBoxGeometry(W, H - winY1, D, 4, 0.1), body, 0, (H + winY1) / 2, 0, oven);
  for (const s of [-1, 1]) mesh(new RoundedBoxGeometry((W - winW) / 2 + 0.06, winY1 - winY0 + 0.1, D, 3, 0.05), body, s * (W + winW) / 4, (winY0 + winY1) / 2, 0, oven);
  mesh(new THREE.BoxGeometry(winW, winY1 - winY0, 0.08), inner, 0, (winY0 + winY1) / 2, -D / 2 + 0.12, oven);
  mesh(new THREE.BoxGeometry(winW, 0.04, D - 0.15), inner, 0, winY0 + 0.02, 0, oven);
  mesh(new THREE.BoxGeometry(winW, 0.04, D - 0.15), inner, 0, winY1 - 0.02, 0, oven);
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.04, winY1 - winY0, D - 0.15), inner, s * (winW / 2 - 0.02), (winY0 + winY1) / 2, 0, oven);
  // wire rack
  for (let i = -6; i <= 6; i++) mesh(new THREE.CylinderGeometry(0.014, 0.014, D - 0.4, 6), MAT.steel, i * 0.21, 0.66, 0.05, oven).rotation.x = Math.PI / 2;
  // glowing elements
  for (const y of [winY1 - 0.12, winY0 + 0.1]) {
    const em = std({ color: 0x241410, emissive: 0xff5a10, emissiveIntensity: 0 });
    ovenElements.push(em);
    for (const z of [-0.55, -0.1]) mesh(new THREE.CylinderGeometry(0.028, 0.028, winW - 0.2, 8), em, 0, y, z, oven, false).rotation.z = Math.PI / 2;
  }
  // handle, frame, knobs
  const frame = [[winW + 0.14, 0.08, 0, winY1 + 0.02], [winW + 0.14, 0.08, 0, winY0 - 0.02], [0.08, winY1 - winY0, -winW / 2 - 0.03, (winY0 + winY1) / 2], [0.08, winY1 - winY0, winW / 2 + 0.03, (winY0 + winY1) / 2]];
  for (const [w, h, x, y] of frame) mesh(new RoundedBoxGeometry(w, h, 0.07, 2, 0.02), MAT.brass, x, y, D / 2 + 0.02, oven);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 16), MAT.brass, 0, winY1 + 0.28, D / 2 + 0.2, oven).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 10), MAT.brass, s * 1.15, winY1 + 0.28, D / 2 + 0.1, oven).rotation.x = Math.PI / 2;
  for (const x of [-1.3, -0.65, 0.65, 1.3]) mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.14, 28), MAT.brass, x, H - 0.3, D / 2 + 0.05, oven).rotation.x = Math.PI / 2;
  ovenGlow.position.set(0, 1.7, 0.3); oven.add(ovenGlow);
}
const RACK_Y = 0.68;
function setOvenHeat(k) {
  ovenGlow.intensity = k * 5.5;
  for (const m of ovenElements) m.emissiveIntensity = k * 2.6;
}
