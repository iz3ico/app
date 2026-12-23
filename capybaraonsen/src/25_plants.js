/* ---------- 植生（葉はキャンバスに描いた房を板にして重ねる） ---------- */
function leafSprite(kind) {
  return canvasTex(256, 256, (g, w, h) => {
    const leaf = (x, y, a, len, wid, col, vein) => { g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .4, -wid, len, 0); g.quadraticCurveTo(len * .4, wid, 0, 0); g.fill();
      if (vein) { g.strokeStyle = vein; g.lineWidth = 1; g.beginPath(); g.moveTo(2, 0); g.lineTo(len * .8, 0); g.stroke(); } g.restore(); };
    const col = (H, S, L) => `hsl(${H},${S}%,${L}%)`;
    if (kind === 'broad') for (let i = 0; i < 150; i++) { const a = rr(0, TAU), r = Math.sqrt(rnd()) * 96; const L = rr(20, 44);
      leaf(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, a + rr(-.8, .8), rr(24, 34), rr(8, 13), col(rr(74, 112), rr(38, 58), L), col(80, 40, L + 14)); }
    if (kind === 'maple') for (let i = 0; i < 75; i++) { const a = rr(0, TAU), r = Math.sqrt(rnd()) * 96, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, b = rr(0, TAU), H = rr(12, 42), L = rr(36, 58);
      for (let k = -2; k <= 2; k++) leaf(x, y, b + k * .62, 21 - Math.abs(k) * 4, 4.2, col(H, 72, L), null); }
    if (kind === 'bamboo') for (let i = 0; i < 60; i++) { const x = rr(50, 190), y = rr(30, 190); leaf(x, y, rr(.3, 2.8), rr(44, 70), rr(5, 8), col(rr(72, 98), rr(40, 55), rr(28, 50)), col(80, 45, 58)); }
    if (kind === 'needle') for (let i = 0; i < 620; i++) { const a = rr(0, TAU), r = Math.sqrt(rnd()) * 104; const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r * .8;
      leaf(x, y, rr(.5, 2.6), rr(14, 24), 2.4, col(rr(92, 140), rr(28, 45), rr(17, 34)), null); }
    if (kind === 'fern') { g.strokeStyle = '#4a6a22'; g.lineWidth = 4; g.beginPath(); g.moveTo(128, 254); g.lineTo(128, 10); g.stroke();
      for (let i = 0; i < 24; i++) { const t = i / 24, y = 244 - t * 232, L = (1 - t * .85) * 92 * (t < .1 ? .6 : 1);
        for (const s of [-1, 1]) leaf(128, y - (s > 0 ? 3 : 0), s > 0 ? -.42 : PI + .42, L, 8 * (1 - t * .5), col(rr(80, 100), 55, rr(30, 45)), col(80, 45, 52)); } }
    if (kind === 'fallen') { for (let k = -2; k <= 2; k++) leaf(128, 150, -PI / 2 + k * .7, 120 - Math.abs(k) * 22, 24, '#fff', 'rgba(0,0,0,.25)'); }
  });
}
function leafMat(tex, o = {}) {
  const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .42, side: THREE.DoubleSide });
  m.alphaToCoverage = true;
  return patchMat(m, { wind: o.wind ?? .025, cut: o.cut !== false, back: o.back ?? .12, key: 'leaf',
    // 板の裏表で暗くならないよう、法線はいつも表向き
    frag: f => f.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;') });
}
/* 交差した板。法線を外向きにそろえて、房がまるく光を受けるようにする */
function tuftGeo(n = 3, up = .35) {
  const pos = [], nrm = [], uv = [], idx = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * PI, tilt = (i - (n - 1) / 2) * .5, c = Math.cos(a), s = Math.sin(a), base = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x = (u - .5) * 2, y = (v - .5) * 2;
      pos.push(c * x + -s * y * tilt * .3, y * Math.cos(tilt), s * x + y * Math.sin(tilt));
      const nv = V3(c * x * .6, y * .6 + up + .5, s * x * .6 + .35).normalize(); nrm.push(nv.x, nv.y, nv.z); uv.push(u, v);
    }
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function barkTex() {
  const t = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#6b5744'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { const x = rr(0, w), y = rr(0, h), l = rr(20, 90), L = rr(14, 46);
      g.strokeStyle = `hsl(${rr(20, 36)},${rr(18, 34)}%,${L}%)`; g.lineWidth = rr(2, 7); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + rr(-5, 5), y + l * .3, x + rr(-5, 5), y + l * .6, x + rr(-4, 4), y + l); g.stroke(); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `hsla(${rr(70, 100)},40%,${rr(20, 36)}%,${rr(.2, .7)})`; g.beginPath(); g.arc(rr(0, w), h - Math.pow(rnd(), 2.4) * h, rr(1, 4), 0, 7); g.fill(); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function buildPlants() {
  const S = { broad: leafSprite('broad'), maple: leafSprite('maple'), bamboo: leafSprite('bamboo'), needle: leafSprite('needle'), fern: leafSprite('fern') };
  const tg = tuftGeo(3);
  const tone = (a = .8, b = 1.2) => { const t = rr(a, b); return [t * rr(.92, 1.1), t, t * rr(.85, 1.05)]; };

  /* 高い木 */
  const bark = patchMat(new THREE.MeshStandardMaterial({ map: barkTex(), roughness: .95 }), { cut: true, key: 'bark' });
  bark.map.repeat.set(2, 3);
  const trunk = new THREE.CylinderGeometry(.55, 1, 1, 12, 8, true); trunk.translate(0, .5, 0);
  { const p = trunk.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), fl = 1 + .55 * Math.pow(1 - y, 8); const a = Math.atan2(p.getZ(i), p.getX(i)); const k = fl * (1 + .06 * Math.sin(a * 5 + y * 9)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } trunk.computeVertexNormals(); }
  const trunks = [], needles = [], broads = [], maples = [];
  const spots = [[-7.6, -6.4, .5, 13], [8.4, -6.8, .55, 14], [-11, -2.5, .42, 12], [11.5, -1, .38, 11], [-3.4, -10.5, .4, 14], [4.2, -11.5, .45, 13], [.4, -14, .5, 15], [-9.5, -11.5, .38, 12], [10.5, -12, .4, 13], [-13.5, 5, .4, 12], [13.5, 6, .42, 12]];
  for (let i = 0; i < 46; i++) { const a = rr(PI * .98, PI * 2.02), r = rr(13, 27); spots.push([Math.cos(a) * r, Math.sin(a) * r * .95 - 1, rr(.22, .42), rr(9, 15)]); }
  for (let i = 0; i < 12; i++) spots.push([(i % 2 ? 1 : -1) * rr(13, 22), rr(-4, 14), rr(.25, .4), rr(9, 13)]);
  // 手前側の外周（回り込んだときの背景）
  for (let i = 0; i < 30; i++) { const a = rr(PI * .04, PI * .96), r = rr(21, 29); spots.push([Math.cos(a) * r, Math.sin(a) * r, rr(.24, .4), rr(8, 12)]); }
  // 手前の左右は、少し近くに中くらいの木
  for (let i = 0; i < 14; i++) { const a = (i % 2 ? rr(-.04, .2) : rr(.8, 1.04)) * PI, r = rr(14, 19); spots.push([Math.cos(a) * r, Math.sin(a) * r, rr(.18, .3), rr(5.5, 8)]); }
  spots.forEach(([x, z, r, h], i) => {
    const y = groundHeight(x, z) - .25; trunks.push({ p: [x, y, z], r: [rr(-.03, .03), rr(0, 6), rr(-.03, .03)], s: [r, h, r] });
    const conifer = i % 3 !== 2;
    const n = Math.round((conifer ? 30 : 34) * (i < 11 ? 1.3 : .75) * Q.density);
    for (let k = 0; k < n; k++) {
      const t = k / n, hy = conifer ? lerp(.34, 1.03, t) : rr(.52, 1.0), a = rr(0, TAU);
      const rad = conifer ? (1 - t * .8) * h * .2 * rr(.5, 1.1) : rr(.3, h * .24);
      (conifer ? needles : broads).push({ p: [x + Math.cos(a) * rad, y + h * hy, z + Math.sin(a) * rad], r: [rr(-.25, .25), rr(0, 6), rr(-.25, .25)],
        s: conifer ? [rr(.8, 1.3) * (1.25 - t * .6), rr(.45, .7), rr(.8, 1.3) * (1.25 - t * .6)] : rr(.75, 1.5), c: tone(.7, 1.25) });
    }
  });
  instanced(trunk, bark, trunks);

  /* もみじ（差し色） */
  for (const [x, z, h, spread] of [[6.4, -5.0, 3.4, 1.9], [-8.6, .3, 2.9, 1.5]]) {
    const y = groundHeight(x, z);
    instanced(trunk, bark, [{ p: [x, y - .1, z], r: [0, 0, x > 0 ? .22 : -.2], s: [.17, h, .17] }, { p: [x + (x > 0 ? -.35 : .35), y + h * .5, z], r: [.2, 0, x > 0 ? .75 : -.7], s: [.08, h * .5, .08] }]);
    for (let k = 0; k < 85 * Q.density; k++) { const a = rr(0, TAU), rad = Math.sqrt(rnd()) * spread;
      maples.push({ p: [x + (x > 0 ? -.7 : .6) + Math.cos(a) * rad, y + h * .98 + rr(-.45, .5) - rad * rad * .12, z + Math.sin(a) * rad * .8], r: [rr(-1.2, -.6), rr(0, 6), 0], s: rr(.3, .55), c: tone(.85, 1.3) }); }
  }

  /* しげみ */
  const bush = (x, z, rad, n, list, lift = .1) => { const y = groundHeight(x, z); for (let k = 0; k < n * Q.density; k++) { const a = rr(0, TAU), r = Math.sqrt(rnd()) * rad;
    list.push({ p: [x + Math.cos(a) * r, y + lift + rr(0, rad * .75) * (1 - r / rad * .6), z + Math.sin(a) * r], r: [rr(-.4, .4), rr(0, 6), rr(-.4, .4)], s: rr(.2, .42), c: tone(.65, 1.15) }); } };
  [[-6.3, -5.4, 1.1], [-4.6, -5.6, .8], [-2.2, -5.7, .9], [1.6, -5.6, 1.0], [4.4, -5.7, .85], [7.6, -4.6, 1.1], [-7.8, -2.6, 1.1], [-8.4, 3.4, 1.0], [9.0, -1.6, 1.0], [9.2, 4.6, 1.2], [-9.6, 6.8, 1.3], [-6.2, -.3, .6]].forEach(([x, z, r]) => bush(x, z, r, 70, broads));
  // 柵の向こうの下草
  for (let i = 0; i < 70; i++) { const x = rr(-19, 19), z = rr(-15, -7.6); bush(x, z, rr(.8, 1.7), 24, broads, .2); }
  // 手前の外周のしげみ
  for (let i = 0; i < 64; i++) { const a = rr(-.12 * PI, 1.12 * PI), r = rr(12.5, 20.5); bush(Math.cos(a) * r, Math.sin(a) * r, rr(.6, 1.6), 30, broads, .1); }
  instanced(tg, leafMat(S.needle, { wind: .02 }), needles, { recv: false });
  instanced(tg, leafMat(S.broad), broads);
  instanced(tg, leafMat(S.maple, { back: .3, wind: .03 }), maples);

  /* 竹やぶ */
  const culmMat = patchMat(new THREE.MeshStandardMaterial({ roughness: .42 }), { cut: true, key: 'culm', frag: f => f.replace('#include <color_fragment>', `#include <color_fragment>
      { float nd=fract(vWp.y*2.6); float ring=smoothstep(.0,.035,nd)*(1.-smoothstep(.94,.975,nd));
        diffuseColor.rgb*=mix(1.55,1.,ring)*(.85+.3*n3(vec3(vWp.x*30.,vWp.y*2.,vWp.z*30.))); }`) });
  const cg = new THREE.CylinderGeometry(.8, 1, 1, 9, 1, true); cg.translate(0, .5, 0);
  const culms = [], bl = [];
  for (let i = 0; i < 90 * Q.density; i++) { const side = rnd(); const x = side < .55 ? rr(-11, -3) : rr(3.2, 12), z = rr(-11, -7.5) + Math.abs(x) * .12;
    const y = groundHeight(x, z) - .1, h = rr(3.6, 6.4), r = rr(.045, .075), lean = rr(-.07, .07);
    const t = rr(.7, 1.15); culms.push({ p: [x, y, z], r: [rr(-.04, .04), 0, lean], s: [r, h, r], c: [.20 * t, .31 * t, .07 * t] });
    for (let k = 0; k < 7; k++) { const hy = rr(.5, 1.02); bl.push({ p: [x - Math.sin(lean) * h * hy + rr(-.45, .45), y + h * hy, z + rr(-.45, .45)], r: [rr(-.3, .3), rr(0, 6), rr(-.3, .3)], s: rr(.35, .65), c: tone(.85, 1.3) }); } }
  instanced(cg, culmMat, culms); instanced(tg, leafMat(S.bamboo, { wind: .05, back: .2 }), bl);

  /* シダ：弓なりの葉を放射状に */
  const frond = new THREE.PlaneGeometry(.42, 1, 1, 6); frond.translate(0, .5, 0);
  { const p = frond.attributes.position, n = frond.attributes.normal; for (let i = 0; i < p.count; i++) { const t = p.getY(i); p.setY(i, Math.sin(t * 2.1) * .5); p.setZ(i, t * .9); n.setXYZ(i, 0, 1, .2); } }
  const ferns = [];
  const fern = (x, z, s) => { const y = groundHeight(x, z); const n = 7 + (rnd() * 4 | 0); const t = tone(.85, 1.25); for (let k = 0; k < n; k++) ferns.push({ p: [x, y - .02, z], r: [rr(-.18, .08), k / n * TAU + rr(-.2, .2), 0], s: s * rr(.7, 1.15), c: t }); };
  for (let i = 0; i < 90 * Q.density; i++) { const [x, z] = poolEdge(rr(PI * .55, PI * 2.45), rr(.85, 3.6)); if (x > 3.8 && z > -1 && z < 2.8) continue; if (z > 2.4 && Math.abs(x) < 3.5) continue; fern(x, z, rr(.35, .75) * (z > 1 ? .7 : 1)); }
  [[-5.9, 3.9, .7], [5.8, 3.6, .75], [7.6, 2.9, .9], [-7.4, 4.6, .9], [4.9, 4.2, .5], [-3.1, 4.55, .45]].forEach(a => fern(...a));
  instanced(frond, leafMat(S.fern, { wind: .018, back: .16, cut: true }), ferns, { cast: false });

  /* 草むら（一本ずつの葉） */
  const bp = [], bn = [], bi = [], bc = [];
  for (let b = 0; b < 9; b++) { const a = rr(0, TAU), r = rr(0, .07), bx = Math.cos(a) * r, bz = Math.sin(a) * r, h = rr(.12, .27), lx = Math.cos(a) * rr(.02, .12), lz = Math.sin(a) * rr(.02, .12), base = bp.length / 3, wx = -Math.sin(a) * .012, wz = Math.cos(a) * .012;
    for (let k = 0; k <= 3; k++) { const t = k / 3, w = 1 - t * .92, x = bx + lx * t * t, z = bz + lz * t * t, y = h * (t - .18 * t * t);
      bp.push(x - wx * w, y, z - wz * w, x + wx * w, y, z + wz * w); bn.push(0, 1, .2, 0, 1, .2); const L = .35 + t * .9; bc.push(.11 * L, .19 * L, .035 * L, .11 * L, .19 * L, .035 * L); }
    for (let k = 0; k < 3; k++) { const o = base + k * 2; bi.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); gg.setIndex(bi);
  const grassM = patchMat(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { wind: .012, back: .12, key: 'grass' });
  const grass = [];
  for (let i = 0; i < 4200 * Q.density; i++) { const x = rr(-15, 15), z = rr(-8, 17); const d = poolSDF(x, z); if (d < .55) continue;
    if (x > DECK.x0 - .1 && x < DECK.x1 + .15 && z > DECK.z0 - .15 && z < DECK.z1 + .15) continue;
    if (fbm(x * .7, z * .7) < .47 && d > 1.1) continue;
    grass.push({ p: [x, groundHeight(x, z) - .02, z], r: [0, rr(0, 6), 0], s: rr(.6, 1.35), c: tone(.8, 1.45) }); }
  instanced(gg, grassM, grass, { cast: false });

  /* 落ち葉 */
  const fg = new THREE.PlaneGeometry(1, 1); fg.rotateX(-PI / 2); ASSET.fallTex = leafSprite('fallen');
  const fm = new THREE.MeshLambertMaterial({ map: ASSET.fallTex, alphaTest: .5, side: THREE.DoubleSide });
  const fallen = [];
  const fc = () => { const c = [[.62, .10, .02], [.78, .28, .02], [.70, .45, .04], [.30, .20, .05]][rnd() * 4 | 0]; return c; };
  for (let i = 0; i < 420 * Q.density; i++) { const [x, z] = poolEdge(rr(0, TAU), Math.pow(rnd(), 1.6) * 5.5 + .5); if (x > DECK.x0 && x < DECK.x1 && z > DECK.z0 && z < DECK.z1) continue;
    fallen.push({ p: [x, groundHeight(x, z) + rr(.015, .04), z], r: [rr(-.2, .2), rr(0, 6), rr(-.2, .2)], s: rr(.08, .17), c: fc() }); }
  for (let i = 0; i < 22; i++) fallen.push({ p: [rr(DECK.x0 + .2, DECK.x1 - .2), DECK.y + .008, rr(DECK.z0 + .1, DECK.z1 - .1)], r: [0, rr(0, 6), 0], s: rr(.08, .15), c: fc() });
  instanced(fg, fm, fallen, { cast: false });

  /* 遠くの森（影絵の輪） */
  const far = canvasTex(1024, 256, (g, w, h) => { for (let i = 0; i < 230; i++) { const x = rr(0, w), th = rr(70, 215), tw = rr(14, 30); g.fillStyle = `hsl(${rr(85, 140)},${rr(14, 26)}%,${rr(14, 27)}%)`;
      for (const dx of [-w, 0, w]) { g.beginPath(); g.moveTo(x + dx, h - th); for (let k = 1; k <= 7; k++) { const t = k / 7; g.lineTo(x + dx + tw * t * rr(.6, 1.3), h - th + th * t); g.lineTo(x + dx + tw * t * .4, h - th + th * t); } for (let k = 7; k >= 1; k--) { const t = k / 7; g.lineTo(x + dx - tw * t * .4, h - th + th * t); g.lineTo(x + dx - tw * t * rr(.6, 1.3), h - th + th * t); } g.fill(); } }
    g.fillStyle = '#1d2a18'; g.fillRect(0, h - 36, w, 36); });
  far.wrapS = THREE.RepeatWrapping;
  for (const [r, hh, y, rep, o] of [[31, 13, -1, 4, 1], [42, 20, 0, 3, .85]]) {
    const t = far.clone(); t.needsUpdate = true; t.repeat.set(rep, 1); t.offset.x = r * .13;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hh, 64, 1, true), new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, side: THREE.BackSide, color: new THREE.Color(o, o, o) }));
    m.position.y = y + hh / 2; scene.add(m); }
}
