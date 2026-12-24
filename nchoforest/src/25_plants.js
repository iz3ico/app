/* ===================== 植物：んちょめちょぽから見れば、森の木や丘 ===================== */
const tone = (a = .8, b = 1.2) => { const t = rr(a, b); return [t * rr(.92, 1.1), t, t * rr(.85, 1.08)]; };
/* 開けた場所（水たまり・やわらかい土・大事な通り道）には背の高いものを置かない */
const openSpot = (x, z, pad = 0) => puddleD(x, z) > .25 + pad && softAt(x, z) < .15 && !blocked(x, z, pad);
/* 手前の眺めを塞がない高さ */
const frontLimit = (x, z) => (z > 3 && Math.abs(x) < 6.5) ? lerp(1, .28, smooth(3, 5.5, z)) : 1;

/* 葉一枚：付け根が原点、+z へ伸びる */
function leafletGeo(len, wid, cup, bend, segs = 4) {
  const pos = [], idx = [], col = [];
  for (let i = 0; i <= segs; i++) { const t = i / segs, w = wid * Math.sin(PI * Math.min(.96, t * .9 + .07)), y = -bend * t * t, L = .72 + t * .4;
    pos.push(-w, y + cup * w, t * len, 0, y, t * len, w, y + cup * w, t * len); col.push(L, L, L, L * .8, L * .85, L * .7, L, L, L); }
  for (let i = 0; i < segs; i++) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
  return geoFrom(pos, idx, { color: [col, 3] });
}
function mergeInto(list) {
  const pos = [], col = [], nrm = [], idx = []; let base = 0;
  for (const [g, m] of list) { const c = g.clone().applyMatrix4(m); const p = c.attributes.position, n = c.attributes.normal, k = c.attributes.color;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nrm.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(k ? k.getX(i) : 1, k ? k.getY(i) : 1, k ? k.getZ(i) : 1); }
    const ix = c.index.array; for (let i = 0; i < ix.length; i++) idx.push(ix[i] + base); base += p.count; }
  return geoFrom(pos, idx, { color: [col, 3], normal: [nrm, 3] });
}
const M4 = (p, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? V3(...s) : V3(s, s, s));
const foliage = (color, o = {}) => patchMat(new THREE.MeshStandardMaterial({ color, vertexColors: true, side: THREE.DoubleSide, roughness: .72, envMapIntensity: .45 }),
  { wind: o.wind ?? .02, back: o.back ?? .22, cut: o.cut !== false, wetting: .55, spot: .5, key: 'fol' });

/* シダ：弓なりの軸に、左右の小葉 */
function frondGeo() {
  const parts = [], N = 17, curve = t => V3(0, Math.sin(t * 2.35) * .50, t * .92);
  const rach = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => curve(i / 8))), 16, .011, 4);
  rach.setAttribute('color', new THREE.Float32BufferAttribute(new Array(rach.attributes.position.count * 3).fill(.8), 3));
  parts.push([rach, new THREE.Matrix4()]);
  for (let i = 1; i <= N; i++) { const t = i / (N + 1.3), p = curve(t), p2 = curve(t + .01), pitch = -Math.atan2(p2.y - p.y, p2.z - p.z);
    const L = .27 * Math.sin(PI * (t * .82 + .14)), g = leafletGeo(L, L * .19, .5, L * .28);
    for (const s of [-1, 1]) parts.push([g, M4([p.x, p.y, p.z + (s > 0 ? .012 : 0)], pitch * .8, s * 1.22, s * -.1)]); }
  parts.push([leafletGeo(.11, .022, .4, .03), M4([0, curve(.95).y, curve(.95).z], .7, 0, 0)]);
  return mergeInto(parts);
}
function buildFerns() {
  const geo = frondGeo(), list = [], back = [];
  const fern = (x, z, s, n = 9, to = list) => { const y = groundHeight(x, z), t = tone(.78, 1.3), a0 = rr(0, 6);
    for (let k = 0; k < n; k++) to.push({ p: [x, y - .03, z], r: [rr(-.55, .05), a0 + k / n * TAU + rr(-.25, .25), rr(-.12, .12)], s: s * rr(.72, 1.15), c: t });
    OBSTACLES.push({ x, z, r: .18 }); };
  [[-6.1, -2.3, 3.0], [-7.2, 1.8, 2.3], [5.9, -3.1, 2.7], [7.9, .6, 2.2], [3.9, -5.0, 2.4], [-5.4, -4.9, 2.6], [-4.6, -5.9, 2.2], [1.9, -6.5, 2.0], [-7.9, -1.0, 2.8], [8.9, 3.6, 2.4], [-8.2, 5.2, 2.2], [5.2, -6.6, 2.5]].forEach(([x, z, s]) => fern(x, z, s, 11));
  for (let i = 0; i < 64 * Q.density; i++) { const a = rr(PI * .72, PI * 2.28), d = rr(7.5, 16), x = Math.cos(a) * d, z = Math.sin(a) * d * .9 - .6; if (!blocked(x, z, .2)) fern(x, z, rr(1.4, 3.3), 8, back); }
  for (let i = 0; i < 26 * Q.density; i++) { const x = rr(-6.5, 6.5), z = rr(-5.5, 1); if (openSpot(x, z, .25) && Math.hypot(x, z) > 3.6) fern(x, z, rr(.45, .9), 6); }
  const fm = foliage(0x4f8a2c, { wind: .035, back: .3 });
  instanced(geo, fm, list); instanced(geo, fm, back, { cast: false });   // 遠くのシダは影を落とさない
}

/* 苔：こんもりした座ぶとん＋一本ずつの芽 */
function buildMoss() {
  const cush = [], shoots = [];
  const dome = new THREE.SphereGeometry(1, 28, 16, 0, TAU, 0, PI * .55);
  { const p = dome.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + (vnoise(v.x * 3 + 1, v.z * 3 + v.y * 2) - .5) * .42; p.setXYZ(i, v.x * k, v.y * k, v.z * k); } dome.computeVertexNormals(); }
  const star = (() => { const parts = []; for (let i = 0; i < 4; i++) parts.push([leafletGeo(1, .18, .4, .15, 2), M4([0, i % 2 * .18, 0], -.75 - (i % 3) * .2, i / 4 * TAU, 0, .85 + (i % 2) * .25)]); parts.push([leafletGeo(1, .12, .4, 0, 2), M4([0, .1, 0], -1.45, 0, 0, .9)]); return mergeInto(parts); })();
  const cushion = (x, z, r, h, n) => { const y = groundHeight(x, z); cush.push({ p: [x, y - h * .25, z], r: [0, rr(0, 6), 0], s: [r, h, r * rr(.8, 1.15)], c: tone(.8, 1.15) });
    const t = tone(.75, 1.35); for (let i = 0; i < n * Q.density; i++) { const a = rr(0, TAU), q = Math.sqrt(rnd()) * 1.02, px = x + Math.cos(a) * q * r, pz = z + Math.sin(a) * q * r, hy = y - h * .25 + h * Math.sqrt(Math.max(0, 1 - q * q * .93));
      shoots.push({ p: [px, hy - .02, pz], r: [Math.sin(a) * q * .7, rr(0, 6), -Math.cos(a) * q * .7], s: rr(.055, .11), c: t }); } };
  const fixed = [[-4.7, .1, .75, .34], [4.6, 1.5, .5, .24], [-5.6, 4.2, 1.1, .46], [5.0, 3.6, .95, .38], [-1.9, 4.9, .7, .2], [2.4, 5.2, .9, .22], [1.0, -3.3, .7, .3], [-3.6, -3.1, .85, .38], [4.3, -2.6, 1.0, .45], [-6.3, -.6, 1.2, .6], [6.3, -1.2, 1.1, .55], [.0, 6.3, 1.3, .24], [-3.4, 5.9, 1.0, .25]];
  for (const [x, z, r, h] of fixed) { cushion(x, z, r, h, r * r * 330); if (h > .28) OBSTACLES.push({ x, z, r: r * .72 }); }
  for (let i = 0; i < 120; i++) { const a = rr(0, TAU), d = rr(5.2, 15), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!openSpot(x, z, .5)) continue; const r = rr(.4, 1.4); cushion(x, z, r, r * rr(.28, .55) * frontLimit(x, z), d < 9 ? r * r * 110 : r * 16); }
  /* 平らな所の苔の斑 */
  for (let i = 0; i < 90; i++) { const x = rr(-6, 6), z = rr(-4.5, 5.5); if (!openSpot(x, z, .1)) continue; const t = tone(.75, 1.3);
    for (let k = 0; k < 34 * Q.density; k++) { const px = x + rr(-.42, .42) * rr(.3, 1), pz = z + rr(-.42, .42) * rr(.3, 1); shoots.push({ p: [px, groundHeight(px, pz) - .012, pz], r: [rr(-.3, .3), rr(0, 6), rr(-.3, .3)], s: rr(.035, .075), c: t }); } }
  const cm = patchMat(new THREE.MeshStandardMaterial({ color: 0x3f6416, roughness: 1, envMapIntensity: .35, normalMap: ASSET.soil_n }), { moss: 1, wetting: .5, spot: .6, key: 'cush',
    frag: f => f.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb*=.55+.9*n3(vWp*34.)*n3(vWp*13.)+.25*n3(vWp*77.);`) });
  instanced(dome, cm, cush);
  instanced(star, foliage(0x6b9c2a, { wind: .006, back: .25, cut: false }), shoots, { cast: false });
}

/* 草の葉（背が高い） */
function buildGrass() {
  const parts = [];
  for (let b = 0; b < 7; b++) { const a = rr(0, TAU), r = rr(0, .09), h = rr(.45, 1), lean = rr(.08, .42), w = .022;
    const pos = [], idx = [], col = [], K = 6, c = Math.cos(a), s = Math.sin(a);
    for (let k = 0; k <= K; k++) { const t = k / K, ww = w * (1 - Math.pow(t, 1.6) * .93), x = c * r + c * lean * t * t, z = s * r + s * lean * t * t, y = h * (t - .2 * t * t * t), L = .45 + t * .75;
      pos.push(x + s * ww, y, z - c * ww, x, y + .006, z, x - s * ww, y, z + c * ww); col.push(L, L, L, L * 1.15, L * 1.15, L, L, L, L); }
    for (let k = 0; k < K; k++) { const o = k * 3; idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 4, o + 1, o + 4, o + 2, o + 2, o + 4, o + 5); }
    parts.push([geoFrom(pos, idx, { color: [col, 3] }), new THREE.Matrix4()]); }
  const gg = mergeInto(parts), list = [];
  const clump = (x, z, s) => list.push({ p: [x, groundHeight(x, z) - .03, z], r: [0, rr(0, 6), 0], s: s * frontLimit(x, z), c: tone(.75, 1.4) });
  for (let i = 0; i < 1500 * Q.density; i++) { const x = rr(-17, 17), z = rr(-13, 13), d = Math.hypot(x, z);
    if (!openSpot(x, z, .05)) continue; if (fbm(x * .55 + 2, z * .55) < (d < 5.6 ? .60 : .44)) continue; clump(x, z, d < 5.6 ? rr(.25, .55) : rr(.6, 1.7)); }
  for (let i = 0; i < 46; i++) { const a = rr(0, TAU), x = PUDDLE.x + Math.cos(a) * (PUDDLE.r + rr(.2, .5)), z = PUDDLE.z + Math.sin(a) * (PUDDLE.r * .85 + rr(.2, .5)); if (Math.sin(a) > .55 || puddleD(x, z) < .05) continue; clump(x, z, rr(.4, 1.0)); }
  instanced(gg, foliage(0x6f9e35, { wind: .05, back: .28 }), list, { cast: false });
}

/* 落ち葉（んちょめちょぽには大きな敷物） */
function deadLeafTex() {
  return canvasTex(256, 256, g => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) { g.fillStyle = `rgba(${rr(40, 90)},${rr(24, 50)},10,${rr(.03, .22)})`; g.beginPath(); g.arc(rr(0, 256), rr(0, 256), rr(1, 7), 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(70,40,15,.55)'; g.lineWidth = 4; g.beginPath(); g.moveTo(128, 256); g.lineTo(128, 6); g.stroke();
    g.lineWidth = 1.6; for (let i = 0; i < 8; i++) { const y = 228 - i * 27; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(128 + s * 45, y - 16, 128 + s * 105, y - 52); g.stroke(); } }
  });
}
function deadLeafGeo() {
  const N = 14, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) { const t = i / N, w = .36 * Math.pow(Math.sin(PI * clamp(t * .92 + .03, 0, 1)), .8) * (1 + .08 * Math.sin(t * 31)), z = t - .5;
    for (let k = -2; k <= 2; k++) { const u = k / 2; pos.push(u * w, u * u * .11 + Math.sin(t * PI * 1.3) * .05 + Math.sin(t * 9 + k) * .012, z); uv.push(.5 + u * w, t); } }
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k, b = a + 5; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  return geoFrom(pos, idx, { uv: [uv, 2] });
}
function buildLitter() {
  const mat = patchMat(new THREE.MeshStandardMaterial({ map: deadLeafTex(), side: THREE.DoubleSide, roughness: .8, envMapIntensity: .5 }), { wetting: .9, spot: .6, key: 'litter' });
  const list = [], col = () => { const c = [[.36, .17, .045], [.46, .27, .06], [.24, .12, .045], [.30, .25, .07], [.40, .13, .035]][rnd() * 5 | 0], t = rr(.7, 1.3); return c.map(v => v * t); };
  const put = (x, z, s) => { if (puddleD(x, z) < .1) return; list.push({ p: [x, groundHeight(x, z) + rr(.008, .04), z], r: [rr(-.14, .14), rr(0, 6), rr(-.14, .14)], s, c: col() }); };
  for (let i = 0; i < 16; i++) { const cx = rr(-9, 9), cz = rr(-7, 7); for (let k = 0; k < 26 * Q.density; k++) { const x = cx + rr(-1.2, 1.2), z = cz + rr(-1.2, 1.2); if (softAt(x, z) < .2) put(x, z, rr(.28, .75)); } }
  for (let i = 0; i < 330 * Q.density; i++) { const x = rr(-15, 15), z = rr(-12, 11); if (softAt(x, z) < .4) put(x, z, rr(.18, .65)); }
  instanced(deadLeafGeo(), mat, list, { cast: false });
  /* 小枝 */
  const tw = new THREE.CylinderGeometry(.6, 1, 1, 6, 1); tw.rotateX(PI / 2);
  const twigs = []; for (let i = 0; i < 90; i++) { const x = rr(-8, 8), z = rr(-6, 7); if (!openSpot(x, z)) continue; const L = rr(.3, 1.3); twigs.push({ p: [x, groundHeight(x, z) + .02, z], r: [rr(-.06, .06), rr(0, 6), 0], s: [L * .018, L * .018, L], c: tone(.6, 1.2) }); }
  instanced(tw, patchMat(new THREE.MeshStandardMaterial({ map: ASSET.bark_c, roughness: .9 }), { wetting: .9, key: 'twig' }), twigs, { cast: false });
}

/* きのこ */
function buildMushrooms() {
  const capG = new THREE.LatheGeometry([[0, .34], [.16, .33], [.32, .27], [.43, .17], [.50, .05], [.49, 0], [.44, .005], [.40, .03]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 30);
  const gillG = new THREE.LatheGeometry([[.06, .07], [.25, .055], [.43, .022]].map(([x, y]) => new THREE.Vector2(x, y)), 60);
  { const p = gillG.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const k = (Math.floor(i / 3) % 2) ? 1 : .62; c.push(k, k, k); } gillG.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); }
  const stemG = new THREE.CylinderGeometry(.075, .115, 1, 12, 8); stemG.translate(0, .5, 0);
  { const p = stemG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.sin(y * 2.2) * .07); } stemG.computeVertexNormals(); }
  const caps = [], gills = [], stems = [];
  const one = (x, z, s, c, lean) => { const y = groundHeight(x, z) - .04, h = s * rr(.8, 1.35), lz = lean + rr(-.12, .12), lx = rr(-.1, .1);
    stems.push({ p: [x, y, z], r: [lx, 0, lz], s: [s, h, s], c: [.93, .87, .72] });
    const top = V3(Math.sin(2.2) * .07 * s, h, 0).applyEuler(new THREE.Euler(lx, 0, lz, 'YXZ')).add(V3(x, y, z));
    caps.push({ p: [top.x, top.y - .06 * s, top.z], r: [lx, rr(0, 6), lz], s: s * 1.05, c }); gills.push({ p: [top.x, top.y - .065 * s, top.z], r: [lx, rr(0, 6), lz], s: s * 1.05, c: [.86, .76, .6] }); };
  const cluster = (x, z, s, c, n) => { for (let i = 0; i < n; i++) { const a = rr(0, TAU), d = i ? s * rr(.28, .6) : 0; one(x + Math.cos(a) * d, z + Math.sin(a) * d, s * (i ? rr(.3, .7) : 1), c.map(v => v * rr(.85, 1.15)), i ? -Math.cos(a) * .25 : 0); } OBSTACLES.push({ x, z, r: s * .34 }); };
  cluster(-4.3, -.9, 1.35, [.42, .19, .06], 5); cluster(3.9, -3.6, 1.6, [.55, .36, .16], 4); cluster(4.9, 2.5, .72, [.66, .52, .30], 6);
  cluster(-5.9, 2.5, .9, [.50, .07, .03], 3); cluster(.2, -4.6, .65, [.62, .46, .26], 7); cluster(-2.9, -4.3, .95, [.34, .17, .07], 4);
  cluster(2.9, 4.5, .34, [.70, .60, .42], 5); cluster(6.6, -5.0, 1.9, [.36, .20, .09], 3); cluster(-7.4, -3.6, 1.8, [.56, .30, .09], 4);
  const cm = patchMat(new THREE.MeshStandardMaterial({ roughness: .62, envMapIntensity: .55 }), { wetting: .4, spot: .45, key: 'cap',
    frag: f => f.replace('#include <color_fragment>', `#include <color_fragment>
      { float n=n3(vWp*17.)*.6+n3(vWp*55.)*.4; diffuseColor.rgb*=.78+n*.5;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.66,.5),smoothstep(.73,.8,n3(vWp*9.+3.))*.6); }`) });
  instanced(capG, cm, caps);
  instanced(gillG, patchMat(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 }), { back: .2, key: 'gill' }), gills, { cast: false });
  instanced(stemG, patchMat(new THREE.MeshStandardMaterial({ roughness: .7 }), { back: .1, key: 'mstem' }), stems);
}

/* 野の花 */
function buildFlowers() {
  const petals = []; const pg = leafletGeo(1, .42, .35, -.16, 4);
  for (let i = 0; i < 5; i++) petals.push([pg, M4([0, 0, 0], -.28, i / 5 * TAU, 0)]);
  const head = mergeInto(petals), coreG = new THREE.SphereGeometry(.26, 10, 8);
  const stemG = new THREE.CylinderGeometry(.6, 1, 1, 5, 6); stemG.translate(0, .5, 0);
  { const p = stemG.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.pow(p.getY(i), 2) * 6); stemG.computeVertexNormals(); }
  stemG.setAttribute('color', new THREE.Float32BufferAttribute(new Array(stemG.attributes.position.count * 3).fill(1), 3));
  const hs = [], cs = [], ss = [], COL = [[.88, .86, .74], [.45, .52, .90], [.95, .66, .10], [.86, .42, .52]];
  for (let i = 0; i < 46; i++) { const cx = rr(-9, 9), cz = rr(-7, 7); if (!openSpot(cx, cz, .2)) continue; const col = COL[rnd() * 4 | 0], near = Math.hypot(cx, cz) < 5.4;
    for (let k = 0; k < 2 + rnd() * 5; k++) { const x = cx + rr(-.4, .4), z = cz + rr(-.4, .4), h = rr(.18, near ? .5 : 1.2) * frontLimit(x, z), y = groundHeight(x, z), a = rr(0, TAU), st = .012;
      ss.push({ p: [x, y - .03, z], r: [0, a, 0], s: [st, h, st], c: [.7, .8, .5] });
      const top = [x + Math.cos(-a) * 6 * st, y - .03 + h, z + Math.sin(-a) * 6 * st], s = rr(.055, .1);
      hs.push({ p: top, r: [rr(-.35, .35), rr(0, 6), rr(-.35, .35)], s, c: col }); cs.push({ p: [top[0], top[1] + s * .12, top[2]], s: s * .9, c: [.95, .70, .08] }); } }
  instanced(stemG, foliage(0x86a94a, { wind: .03 }), ss, { cast: false });
  instanced(head, patchMat(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .65 }), { back: .25, wind: .0, key: 'petal' }), hs, { cast: false });
  instanced(coreG, patchMat(new THREE.MeshStandardMaterial({ roughness: .8 }), { key: 'pcore' }), cs, { cast: false });
}
