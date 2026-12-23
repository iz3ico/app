/* ---------- 柚子 ---------- */
let yuzuGeo, yuzuMat, leafGeoY, leafMatY, stemMat;
function yuzuInit() {
  yuzuGeo = new THREE.IcosahedronGeometry(1, 5);
  const p = yuzuGeo.attributes.position, v = V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + (vnoise(v.x * 7 + 3, v.y * 7 + v.z * 5) - .5) * .045 + .03 * Math.pow(Math.max(0, v.y), 8) - .05 * Math.pow(Math.max(0, v.y), 40);
    p.setXYZ(i, v.x * k, v.y * k * .86, v.z * k); }
  yuzuGeo.computeVertexNormals();
  const bump = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < .65 ? '20,20,20' : '230,230,230'},.55)`; g.beginPath(); g.arc(rr(0, w), rr(0, h), rr(.8, 2.4), 0, 7); g.fill(); } }, false);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(2, 2);
  // Icosahedron の uv を球面で作り直す
  const uv = yuzuGeo.attributes.uv; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); uv.setXY(i, Math.atan2(v.z, v.x) / TAU + .5, Math.acos(clamp(v.y, -1, 1)) / PI); }
  yuzuMat = new THREE.MeshPhysicalMaterial({ color: 0xffc50f, roughness: .42, bumpMap: bump, bumpScale: 1.1, clearcoat: .35, clearcoatRoughness: .4, emissive: 0x4a2c00, envMapIntensity: .8 });
  stemMat = new THREE.MeshStandardMaterial({ color: 0x57702a, roughness: .7 });
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.45, .42, 1.1, .05); s.quadraticCurveTo(.5, -.42, 0, 0);
  leafGeoY = new THREE.ShapeGeometry(s, 10); leafGeoY.rotateX(-PI / 2);
  leafMatY = new THREE.MeshStandardMaterial({ color: 0x3f7a1e, roughness: .55, side: THREE.DoubleSide });
}
function makeYuzu(r, leaf) {
  const g = new THREE.Group();
  const b = mesh(yuzuGeo, yuzuMat, 0, 0, 0, { parent: g }); b.scale.setScalar(r);
  mesh(new THREE.CylinderGeometry(r * .1, r * .14, r * .16, 8), stemMat, 0, r * .9, 0, { parent: g });
  if (leaf) { const l = mesh(leafGeoY, leafMatY, 0, r * .92, 0, { parent: g }); l.scale.setScalar(r * .85); l.rotation.set(rr(-.15, .15), rr(0, 6), .28); }
  scene.add(g); return g;
}
const FLOATS = [], LEAVES = [];
function buildFloats(capys) {
  const spots = [[-3.2, -.9], [-1.4, 1.5], [-.9, 2.1], [1.2, -1.9], [1.7, 1.9], [3.1, -.6], [-2.9, 1.5], [.2, .25], [3.3, 1.3], [-1.8, -1.9], [1.05, 2.25]];
  spots.forEach(([x, z], i) => { const r = rr(.115, .15), o = makeYuzu(r, i % 3 === 0); FLOATS.push({ o, r, x, z, vx: 0, vz: 0, ph: rr(0, 6), ry: rr(0, 6), tx: rr(-.6, .6), tz: rr(-.6, .6) }); });
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-PI / 2);
  for (let i = 0; i < 16; i++) { const c = [[.66, .12, .02], [.82, .30, .02], [.75, .50, .04], [.18, .30, .04]][i % 4];
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: ASSET.fallTex, alphaTest: .5, side: THREE.DoubleSide, color: new THREE.Color(...c) }));
    let x = 0, z = 0; do { x = rr(-4.2, 4.2); z = rr(-3, 3); } while (poolSDF(x, z) > -.35);
    m.position.set(x, .012, z); m.scale.setScalar(rr(.13, .2)); m.receiveShadow = true; scene.add(m); LEAVES.push({ o: m, x, z, vx: 0, vz: 0, ry: rr(0, 6), w: rr(-.12, .12) }); }
}
function drift(f, dt, t, capys, rad) {
  // ゆるい渦と、湯口からの流れ
  const d = Math.hypot(f.x - STRUCT.pour.x, f.z - STRUCT.pour.z) + .3;
  f.vx += (-f.z * .006 + (f.x - STRUCT.pour.x) / d / d * .05 + Math.sin(t * .13 + f.z * 2 + (f.ph || 0)) * .012) * dt;
  f.vz += (f.x * .006 + (f.z - STRUCT.pour.z) / d / d * .05 + Math.cos(t * .11 + f.x * 2) * .012) * dt;
  for (const c of capys) { if (c.onLand) continue; const dx = f.x - c.root.position.x, dz = f.z - c.root.position.z, l = Math.hypot(dx, dz), m = c.size * .66 + rad;
    if (l < m && l > 1e-3) { f.vx += dx / l * (m - l) * 2.2 * dt; f.vz += dz / l * (m - l) * 2.2 * dt; f.x += dx / l * (m - l) * Math.min(1, dt * 3); f.z += dz / l * (m - l) * Math.min(1, dt * 3); } }
  for (const g of FLOATS) { if (g === f) continue; const dx = f.x - g.x, dz = f.z - g.z, l = Math.hypot(dx, dz), m = rad + g.r; if (l < m && l > 1e-3) { f.vx += dx / l * (m - l) * 3 * dt; f.vz += dz / l * (m - l) * 3 * dt; } }
  const s = poolSDF(f.x, f.z) + rad + .12; if (s > 0) { const l = Math.hypot(f.x, f.z) || 1; f.vx -= f.x / l * s * 1.4 * dt; f.vz -= f.z / l * s * 1.4 * dt; }
  const k = Math.exp(-dt * .55); f.vx *= k; f.vz *= k; f.x += f.vx * dt; f.z += f.vz * dt;
}
function updateFloats(dt, t, capys) {
  for (const f of FLOATS) { drift(f, dt, t, capys, f.r);
    const b = Math.sin(t * 1.3 + f.ph) * .012; f.ry += (f.vx - f.vz) * dt * 1.5;
    f.o.position.set(f.x, f.r * .28 + b, f.z); f.o.rotation.set(f.tx * .5 + Math.sin(t * .9 + f.ph) * .09, f.ry, f.tz * .5 + Math.cos(t * 1.1 + f.ph) * .09);
    f.acc = (f.acc || rand(0, 2)) - dt; if (f.acc < 0) { f.acc = rand(1.6, 3.6); drop(f.x, f.z, .009 + Math.hypot(f.vx, f.vz) * .05, f.r * 1.3); } }
  for (const l of LEAVES) { drift(l, dt, t, capys, .1); l.ry += l.w * dt; l.o.position.set(l.x, .012, l.z); l.o.rotation.y = l.ry; }
}
