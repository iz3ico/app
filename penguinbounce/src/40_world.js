/* ================= ステージの部品と当たり判定 ================= */
let stageG = null, world = null;
function newWorld() {
  return { colliders: [], movers: [], bars: [], rollers: [], balls: [], piles: [], checkpoints: [], signs: [], animate: [], goal: null, killY: -6, route: [], path: [] };
}
const add = (m, { cast = true, recv = true } = {}) => { m.castShadow = cast; m.receiveShadow = recv; stageG.add(m); return m; };
function boxCol(x, z, top, w, d, thick, surf, extra = {}) {
  const c = { k: 'b', x, z, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: top - thick, maxY: top, surf, dx: 0, dy: 0, dz: 0, ...extra };
  world.colliders.push(c); return c;
}
function cylCol(x, z, top, r, thick, surf, extra = {}) {
  const c = { k: 'c', x, z, r, minY: top - thick, maxY: top, surf, dx: 0, dy: 0, dz: 0, ...extra };
  world.colliders.push(c); return c;
}

/* 角の丸い雪の塊。雪のふたは、ふちが少し垂れる */
function snowCapGeo(w, d, h, seed) {
  const g = new RoundedBoxGeometry(w + .3, h, d + .3, 4, Math.min(.24, h * .48));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < 0) {
      const drip = fbm((x + z) * 1.35 + seed, (x - z) * 1.1, 3);
      y -= smooth(.38, .72, drip) * .42 * -y / (h / 2);
      p.setY(i, y);
    }
  }
  g.computeVertexNormals();
  return worldUV(g, .22);
}
function cliffGeo(w, h, d, seed, taper = 0) {
  const g = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.round(w / 1.6)), Math.max(2, Math.round(h / 1.2)), Math.max(2, Math.round(d / 1.6))).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = (h / 2 - y) / h;                 // 0 上 → 1 下
    const n = fbm(x * .9 + z * .7 + seed, y * 1.1 + x * .3, 3) - .5;
    const side = 1 - taper * t * t + n * .16 * Math.min(1, t * 3);
    p.setXYZ(i, x * side, y + (fbm(x * 1.3, z * 1.3 + seed, 2) - .5) * .7 * (t > .9 ? 1 : 0), z * side);
  }
  g.computeVertexNormals();
  return worldUV(g, .2);
}
/* 雪の積もった氷の台（地面） */
function snowBlock(x, z, top, w, d, thick = 3, kind = 'powder', opt = {}) {
  const cap = add(new THREE.Mesh(snowCapGeo(w, d, .62, x + z), MAT[kind])); cap.position.set(x, top - .31, z);
  const body = add(new THREE.Mesh(cliffGeo(w - .12, thick - .4, d - .12, x * 3 + z, opt.taper || 0), MAT.iceDeep)); body.position.set(x, top - .4 - (thick - .4) / 2, z);
  return boxCol(x, z, top, w, d, thick, 'snow', { kind });
}
/* 空に浮かぶ雪の島：下は岩と氷のとんがり */
function island(x, z, top, w, d, kind = 'powder') {
  const c = snowBlock(x, z, top, w, d, 1.5, kind, { taper: .12 });
  const R = Math.min(w, d) * .48, g = new THREE.ConeGeometry(R, R * 1.7, 9, 5);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > -R * .8) { const k = 1 + (fbm(p.getX(i) * 2 + x, y * 2 + z + p.getZ(i), 3) - .5) * .7; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } }
  const ng = g.toNonIndexed(); ng.computeVertexNormals();
  const m = add(new THREE.Mesh(ng, MAT.rock), { cast: false }); m.rotation.x = Math.PI; m.position.set(x, top - 1.5 - R * .83, z); m.scale.set(w / (R * 2) * .9, 1, d / (R * 2) * .9);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + x, cr = add(new THREE.Mesh(new THREE.OctahedronGeometry(.45), MAT.iceDeep), { cast: false });
    cr.position.set(x + Math.cos(a) * w * .3, top - 1.9 - (i % 2) * .5, z + Math.sin(a) * d * .3); cr.scale.set(.7, 2.2, .7);
  }
  return c;
}
/* 透きとおる氷の足場 */
function icePlatform(x, z, top, w, d, thick = .9, opt = {}) {
  const g = new THREE.Group();
  const geo = worldUV(new RoundedBoxGeometry(w, thick, d, 3, .16), .3);
  const m = new THREE.Mesh(geo, MAT.ice); m.position.y = -thick / 2; m.castShadow = true; m.receiveShadow = true; g.add(m);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), MAT.iceDeep); core.position.y = -thick * .66; core.scale.set(w * .3, thick * .45, d * .3); g.add(core);
  /* 霜のふち（落ちる場所が分かるように白く） */
  const rim = new THREE.InstancedMesh(new THREE.SphereGeometry(.14, 10, 8), MAT.powder, Math.ceil((w + d) * 2 / .2));
  const o = new THREE.Object3D(); let n = 0;
  const R = rng((x * 100 + z * 7) | 0);
  const put = (px, pz) => { if (n >= rim.count) return; o.position.set(px, -.075, pz); o.scale.set(.8 + R() * .5, .45 + R() * .2, .8 + R() * .5); o.updateMatrix(); rim.setMatrixAt(n++, o.matrix); };
  for (let px = -w / 2 + .14; px <= w / 2 - .13; px += .21) { put(px, -d / 2 + .1); put(px, d / 2 - .1); }
  for (let pz = -d / 2 + .3; pz <= d / 2 - .3; pz += .21) { put(-w / 2 + .1, pz); put(w / 2 - .1, pz); }
  rim.count = n; rim.receiveShadow = true; g.add(rim);
  for (let i = 0; i < 3; i++) {
    const ic = new THREE.Mesh(new THREE.ConeGeometry(.16 + R() * .12, .7 + R() * .8, 6), MAT.iceDeep);
    ic.rotation.x = Math.PI; ic.position.set((R() - .5) * w * .7, -thick - .35, (R() - .5) * d * .7); g.add(ic);
  }
  g.position.set(x, top, z); stageG.add(g);
  const c = boxCol(x, z, top, w, d, thick, 'ice', opt);
  c.mesh = g; return c;
}
/* ゆっくり動く足場 */
function movingPlatform(x, z, top, w, d, fn) {
  const c = icePlatform(x, z, top, w, d, .7, { moving: true });
  const mark = new THREE.Mesh(new THREE.TorusGeometry(Math.min(w, d) * .24, .09, 8, 32), MAT.orange); mark.rotation.x = -Math.PI / 2; mark.position.y = .015; mark.scale.z = .35; c.mesh.add(mark);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(.14, 14, 10), MAT.yellow); b.position.set(sx * (w / 2 - .18), .06, sz * (d / 2 - .18)); b.castShadow = true; c.mesh.add(b); }
  world.movers.push({ c, fn, x, y: top, z, w, d });
  return c;
}
function updateMovers(t) {
  for (const m of world.movers) {
    const [ox, oy, oz] = m.fn(t), c = m.c, nx = m.x + ox, ny = m.y + oy, nz = m.z + oz;
    c.dx = nx - c.x; c.dy = ny - c.maxY; c.dz = nz - c.z;
    const th = c.maxY - c.minY;
    c.x = nx; c.z = nz; c.minX = nx - m.w / 2; c.maxX = nx + m.w / 2; c.minZ = nz - m.d / 2; c.maxZ = nz + m.d / 2; c.maxY = ny; c.minY = ny - th;
    c.mesh.position.set(nx, ny, nz);
  }
}

/* トランポリン */
const padTopMat = new THREE.MeshStandardMaterial({ roughness: .42, envMapIntensity: .4, map: canvasTex(256, g => {
  g.fillStyle = '#ffc928'; g.fillRect(0, 0, 256, 256);
  [[118, '#ff8a1f'], [92, '#fff6d8'], [64, '#ff8a1f'], [36, '#ffe27a']].forEach(([r, c]) => { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); });
  g.fillStyle = '#ff7a10'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 12 : 27; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.fill();
}, { repeat: false }) });
function bouncePad(x, z, base, power, r = 1.3) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, .17, 14, 40), MAT.orange); ring.rotation.x = -Math.PI / 2; ring.position.y = .25;
  const mem = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CircleGeometry(r - .03, 40), padTopMat); top.rotation.x = -Math.PI / 2; top.position.y = .3; mem.add(top);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .86, .24, 32, 1, true), MAT.navy); skirt.position.y = .13;
  g.add(ring, mem, skirt);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, leg = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 10), MAT.yellow); leg.position.set(Math.cos(a) * r, .1, Math.sin(a) * r); g.add(leg); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.position.set(x, base, z); stageG.add(g);
  const pad = { power, s: 0, v: 0, mem, ring };
  cylCol(x, z, base + .32, r, .32, 'pad', { pad });
  world.animate.push(dt => { pad.v += (-pad.s * 300 - pad.v * 9) * dt; pad.s += pad.v * dt; mem.position.y = pad.s * .5; ring.scale.setScalar(1 + Math.abs(pad.s) * .12); });
  return pad;
}

/* 回転する棒 */
const stripeTex = canvasTex(128, g => { g.fillStyle = '#ffc928'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ff7a12'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 32, 128, 16); });
function spinningBar(x, z, floor, len, speed, phase = 0) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: stripeTex.clone(), roughness: .4, envMapIntensity: .4 }); mat.map.repeat.set(1, len * 1.2); mat.map.needsUpdate = true;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, len * 2, 18), mat); bar.rotation.z = Math.PI / 2; bar.position.y = .46;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.36, .48, .9, 20), MAT.navy); post.position.y = .45;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.32, 20, 14), MAT.yellow); knob.position.y = .98;
  g.add(bar, post, knob);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.27, 18, 14), MAT.orange); e.position.set(s * len, .46, 0); g.add(e); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.position.set(x, floor, z); stageG.add(g);
  cylCol(x, z, floor + 1.1, .42, 1.1, 'snow', { solid: true });
  world.bars.push({ x, z, y: floor + .46, len, speed, a: phase, g });
}

/* ふかふかの雪の山 */
function snowPile(x, z, y, r = 1.5) {
  const g = new THREE.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + (fbm(p.getX(i) * 1.8 + x, p.getZ(i) * 1.8 + z, 3) - .5) * .28 * smooth(0, .5, p.getY(i));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * .72 * k, p.getZ(i) * k);
  }
  g.computeVertexNormals(); worldUV(g, .35);
  const m = add(new THREE.Mesh(g, MAT.powder)); m.position.set(x, y - .03, z);
  const pile = { x, z, y, r, s: 0, v: 0, m };
  world.piles.push(pile);
  world.animate.push(dt => { pile.v += (-pile.s * 160 - pile.v * 8) * dt; pile.s += pile.v * dt; m.scale.set(1 - pile.s * .25, 1 + pile.s * .5, 1 - pile.s * .25); });
}

/* 坂・滑り台・氷の橋：z に沿った帯。pts = [[z, x, y], …]（z は小さくなる向き） */
function track(keys, width, surf, { rails = false, mat = null, thick = .7, step = .5 } = {}) {
  const z0 = keys[0][0], z1 = keys[keys.length - 1][0], n = Math.ceil((z0 - z1) / step), dz = (z0 - z1) / n, pts = [];
  for (let i = 0; i <= n; i++) {
    const z = z0 - i * dz; let j = 0; while (j < keys.length - 2 && z < keys[j + 1][0]) j++;
    const a = keys[j], b = keys[j + 1], t = clamp((a[0] - z) / (a[0] - b[0]), 0, 1), e = t * t * (3 - 2 * t);
    pts.push({ z, x: lerp(a[1], b[1], e), y: lerp(a[2], b[2], surf === 'ramp' ? t : e * .35 + t * .65) });
  }
  const pos = [], uv = [], idx = [], hw = width / 2;
  const ring = [[-hw, 0], [hw, 0], [hw, -thick], [-hw, -thick]];
  const faces = [[0, 1], [1, 2], [2, 3], [3, 0]];
  faces.forEach(([a, b]) => {
    const base = pos.length / 3;
    pts.forEach(p => {
      for (const k of [a, b]) {
        const inset = ring[k][1] < 0 ? .84 : 1;
        pos.push(p.x + ring[k][0] * inset, p.y + ring[k][1], p.z);
        uv.push((ring[k][0] + ring[k][1]) * .3, p.z * .3);
      }
    });
    for (let i = 0; i < n; i++) { const o = base + i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  });
  for (const [p, flip] of [[pts[0], false], [pts[n], true]]) {   // 両端のふた
    const base = pos.length / 3;
    ring.forEach(([dx, dy]) => { pos.push(p.x + dx * (dy < 0 ? .84 : 1), p.y + dy, p.z); uv.push(dx * .3, dy * .3); });
    const q = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    q.forEach(k => idx.push(base + k));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const material = (mat || (surf === 'ramp' ? MAT.packed : MAT.icePath)).clone();
  material.onBeforeCompile = (mat || (surf === 'ramp' ? MAT.packed : MAT.icePath)).onBeforeCompile; material.side = THREE.DoubleSide;
  add(new THREE.Mesh(g, material), { cast: surf !== 'slide' });
  if (rails || surf === 'bridge') for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3(pts.filter((p, i) => i % 4 === 0 || i === n).map(p => new THREE.Vector3(p.x + s * (hw + (rails ? .12 : -.08)), p.y + (rails ? .12 : -.02), p.z)));
    const tube = new THREE.TubeGeometry(curve, Math.max(20, n), rails ? .28 : .11, 10, false); worldUV(tube, .3);
    add(new THREE.Mesh(tube, MAT.powder));
    for (const end of [curve.getPoint(0), curve.getPoint(1)]) { const cap = add(new THREE.Mesh(new THREE.SphereGeometry(rails ? .28 : .11, 12, 10), MAT.powder)); cap.position.copy(end); }
  }
  const c = { k: 't', pts, z0, z1, dz, n, hw, surf, rails, thick, minY: Math.min(...pts.map(p => p.y)) - thick, maxY: Math.max(...pts.map(p => p.y)), dx: 0, dy: 0 };
  world.colliders.push(c); return c;
}
function trackAt(c, z) {
  if (z > c.z0 || z < c.z1) return null;
  const f = clamp((c.z0 - z) / c.dz, 0, c.n - 1e-4), i = f | 0, t = f - i, a = c.pts[i], b = c.pts[i + 1];
  _ta.x = lerp(a.x, b.x, t); _ta.y = lerp(a.y, b.y, t); _ta.slope = (a.y - b.y) / c.dz; _ta.curve = (b.x - a.x) / c.dz;
  return _ta;
}
const _ta = { x: 0, y: 0, slope: 0, curve: 0 };

/* ころがる雪玉 */
const ballGeo = (() => {
  const g = new THREE.SphereGeometry(1, 30, 22), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + (fbm(v.x * 3 + v.z, v.y * 3 - v.z, 3) - .5) * .2; v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return worldUV(g, .9);
})();
function roller(o) { world.rollers.push({ ...o, t: o.first ?? 0, k: 0 }); }
function updateRollers(dt) {
  for (const r of world.rollers) {
    r.t -= dt;
    if (r.t <= 0) {
      r.t = r.interval;
      const lane = r.lanes[[0, 2, 1, 0, 1, 2][r.k++ % 6] % r.lanes.length];
      const m = add(new THREE.Mesh(ballGeo, MAT.ripple)); m.scale.setScalar(r.radius);
      world.balls.push({ m, x: lane, z: r.from, end: r.to, r: r.radius, speed: r.speed, track: r.track, y: 0, born: 0 });
    }
  }
  for (let i = world.balls.length - 1; i >= 0; i--) {
    const b = world.balls[i]; b.z += b.speed * dt; b.born += dt;
    const p = trackAt(b.track, b.z);
    if (!p || b.z > b.end) { FX.burst(b.m.position, 26, 3.6, .3); stageG.remove(b.m); world.balls.splice(i, 1); Sound.thud(.35, b.m.position); continue; }
    const grow = Math.min(1, b.born * 3);
    b.y = p.y + b.r * grow * .94 + Math.abs(Math.sin(b.born * 5)) * .12;
    b.m.position.set(p.x + b.x, b.y, b.z); b.m.rotation.x += b.speed / b.r * dt; b.m.scale.setScalar(b.r * grow);
  }
}

/* 旗のチェックポイント */
function flagMesh(color, w = 1.0, h = .66) {
  const g = new THREE.PlaneGeometry(w, h, 14, 6); g.translate(w / 2, 0, 0);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: .7, emissive: new THREE.Color(color).multiplyScalar(.18) }));
  m.castShadow = true;
  const base = g.attributes.position.array.slice();
  m.userData.wave = (t, amp = 1) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = base[i * 3]; p.setZ(i, Math.sin(x * 5 - t * 7) * .11 * x * amp); p.setY(i, base[i * 3 + 1] - x * x * .05); }
    p.needsUpdate = true; g.computeVertexNormals();
  };
  return m;
}
function checkpoint(x, y, z, side = 1) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 2.1, 12), MAT.wood); pole.position.y = 1.05; pole.castShadow = true;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(.15, 16, 12), MAT.yellow); tip.position.y = 2.16;
  const flag = flagMesh(0x9fb4cc); flag.position.y = 1.7;
  const base = new THREE.Mesh(new THREE.SphereGeometry(.34, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), MAT.powder); base.scale.y = .6;
  g.add(pole, tip, flag, base); g.position.set(x + side * 2.1, y, z); if (side > 0) flag.rotation.y = Math.PI; stageG.add(g);
  const cp = { x, y, z, g, flag, on: false, pop: 0 };
  world.checkpoints.push(cp);
  world.animate.push((dt, t) => { flag.userData.wave(t, cp.on ? 1 : .35); cp.pop = Math.max(0, cp.pop - dt * 1.6); g.scale.setScalar(1 + Math.sin(cp.pop * 12) * cp.pop * .22); });
  return cp;
}

/* ゴールの門 */
function goalGate(x, y, z) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(worldUV(new THREE.CylinderGeometry(.34, .46, 3.4, 8), .5), MAT.ice); pillar.position.set(s * 2.6, 1.7, 0);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.56, 20, 14), MAT.powder); cap.position.set(s * 2.6, 3.45, 0); cap.scale.y = .7;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.33), MAT.yellow); gem.position.set(s * 2.6, 4.1, 0);
    g.add(pillar, cap, gem);
    world.animate.push((dt, t) => { gem.rotation.y = t * 2; gem.position.y = 4.1 + Math.sin(t * 2.4 + s) * .1; });
    boxCol(x + s * 2.6, z, y + 3.4, .7, .7, 3.4, 'ice');
    const f = flagMesh(s < 0 ? 0xff8a1f : 0xffc928, 1.2, .75); f.position.set(s * 2.6, 2.6, .5); if (s < 0) f.rotation.y = Math.PI; g.add(f);
    world.animate.push((dt, t) => f.userData.wave(t + s, world.goal.done ? 1.9 : 1));
  }
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(4.7, 1.05, 30, 4), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7, emissive: 0x222222, map: canvasTex(512, c => {
    c.fillStyle = '#ff8a1f'; c.fillRect(0, 0, 512, 512); c.fillStyle = '#ffc928'; for (let i = -8; i < 16; i += 2) { c.beginPath(); c.moveTo(i * 40, 0); c.lineTo(i * 40 + 40, 0); c.lineTo(i * 40 - 60, 512); c.lineTo(i * 40 - 100, 512); c.fill(); }
    c.save(); c.translate(256, 256); c.scale(1, 4.3); c.font = '700 84px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 14; c.strokeStyle = '#1c3a5e'; c.strokeText('★ GOAL ★', 0, 4); c.fillStyle = '#fff'; c.fillText('★ GOAL ★', 0, 4); c.restore();
  }, { repeat: false }) }));
  banner.position.y = 3.0;
  const bb = banner.geometry.attributes.position.array.slice();
  world.animate.push((dt, t) => { const p = banner.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const bx = bb[i * 3]; p.setZ(i, Math.sin(bx * 2 - t * 3) * .07); p.setY(i, bb[i * 3 + 1] - (1 - (bx / 2.35) ** 2) * .16); } p.needsUpdate = true; });
  g.add(banner);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.position.set(x, y, z); stageG.add(g);
  world.goal = { x, y, z, done: false };
}

function signBoard(x, y, z, text, yaw = 0) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .9, 8), MAT.wood); post.position.y = .45;
  const board = new THREE.Mesh(new RoundedBoxGeometry(1.25, .72, .14, 2, .06), MAT.wood); board.position.y = 1.15;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .58), new THREE.MeshStandardMaterial({ roughness: .8, map: canvasTex(256, c => {
    c.fillStyle = '#fff4d8'; c.fillRect(0, 0, 256, 256); c.save(); c.translate(128, 128); c.scale(1, 1.9); c.fillStyle = '#1c3a5e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 96px "M PLUS Rounded 1c", sans-serif'; c.fillText(text.icon, 0, 4); c.restore();
  }, { repeat: false }) })); face.position.set(0, 1.15, .076);
  const snow = new THREE.Mesh(new RoundedBoxGeometry(1.36, .18, .26, 3, .09), MAT.powder); snow.position.y = 1.55;
  g.add(post, board, face, snow); g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.position.set(x, y, z); g.rotation.y = yaw; stageG.add(g);
  world.signs.push({ x, y, z, msg: isTouch && text.touch ? text.touch : text.msg });
}

/* ================= 雪のつぶと足あと ================= */
const FX = (() => {
  const N = 700, pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N), col = new Float32Array(N * 3);
  const vel = Array.from({ length: N }, () => new THREE.Vector3()), life = new Float32Array(N), max = new Float32Array(N), sz = new Float32Array(N), grav = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1)); geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { map: { value: softDot }, uH: { value: 600 } },
    vertexShader: 'attribute float aSize,aAlpha; attribute vec3 aColor; uniform float uH; varying float vA; varying vec3 vC; void main(){ vA=aAlpha; vC=aColor; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=aSize*uH/max(1.,-mv.z); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform sampler2D map; varying float vA; varying vec3 vC; void main(){ float a=texture2D(map,gl_PointCoord).a*vA; if(a<.02) discard; gl_FragColor=vec4(vC,a);\n#include <colorspace_fragment>\n }'
  });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false; points.renderOrder = 5; scene.add(points);
  let head = 0;
  const WHITE = [.96, .98, 1];
  function emit(x, y, z, vx, vy, vz, s, l, g = 6, c = WHITE) {
    const i = head; head = (head + 1) % N;
    pos.set([x, y, z], i * 3); vel[i].set(vx, vy, vz); life[i] = max[i] = l; sz[i] = s; grav[i] = g; col.set(c, i * 3);
  }
  function burst(p, n, speed, s = .18, c) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = speed * (.35 + Math.random() * .65); emit(p.x + Math.cos(a) * .35, p.y + .08, p.z + Math.sin(a) * .35, Math.cos(a) * v, Math.random() * speed * .8 + .6, Math.sin(a) * v, s * (.5 + Math.random() * .6), .3 + Math.random() * .4, 8, c); }
  }
  /* 降る雪 */
  const FN = HIGH ? 420 : 220, fp = new Float32Array(FN * 3), fg = new THREE.BufferGeometry();
  for (let i = 0; i < FN; i++) fp.set([(Math.random() - .5) * 34, Math.random() * 18, (Math.random() - .5) * 34], i * 3);
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const fall = new THREE.Points(fg, new THREE.PointsMaterial({ map: softDot, size: .1, transparent: true, opacity: .85, depthWrite: false }));
  fall.frustumCulled = false; scene.add(fall);
  /* 足あと */
  const PN = 90, prints = new THREE.InstancedMesh(new THREE.PlaneGeometry(.3, .38).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTex(64, g => {
    g.fillStyle = 'rgba(255,255,255,1)'; const blob = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    g.filter = 'blur(2px)'; blob(32, 40, 13, 15); blob(17, 20, 7, 11); blob(32, 15, 7, 12); blob(47, 20, 7, 11);
  }, { repeat: false }), color: 0x6f93bd, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), PN);
  prints.frustumCulled = false; scene.add(prints);
  const plife = new Float32Array(PN), ppos = Array.from({ length: PN }, () => [0, -999, 0, 0]); let phead = 0;
  const dummy = new THREE.Object3D();
  function footprint(x, y, z, yaw) { ppos[phead] = [x, y + .012, z, yaw]; plife[phead] = 9; phead = (phead + 1) % PN; }
  function clear() { life.fill(0); plife.fill(0); }
  function update(dt, center) {
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) { alpha[i] = 0; continue; }
      life[i] -= dt; const v = vel[i]; v.y -= grav[i] * dt; v.multiplyScalar(Math.exp(-1.6 * dt));
      pos[i * 3] += v.x * dt; pos[i * 3 + 1] += v.y * dt; pos[i * 3 + 2] += v.z * dt;
      const k = clamp(life[i] / max[i], 0, 1); alpha[i] = Math.min(1, k * 1.8); size[i] = sz[i] * (.6 + .4 * k);
    }
    for (const a of Object.values(geo.attributes)) a.needsUpdate = true;
    mat.uniforms.uH.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
    for (let i = 0; i < FN; i++) {
      fp[i * 3 + 1] -= dt * (.8 + (i % 7) * .08); fp[i * 3] += Math.sin(fp[i * 3 + 1] * .8 + i) * dt * .35;
      if (fp[i * 3 + 1] < -4) fp[i * 3 + 1] += 18;
    }
    fg.attributes.position.needsUpdate = true;
    fall.position.set(center.x, center.y, center.z - 6);
    for (let i = 0; i < PN; i++) {
      plife[i] -= dt; const s = clamp(plife[i] / 3, 0, 1); const [x, y, z, yaw] = ppos[i];
      dummy.position.set(x, y, z); dummy.rotation.set(0, yaw, 0); dummy.scale.setScalar(s > 0 ? .5 + s * .5 : 0); dummy.updateMatrix(); prints.setMatrixAt(i, dummy.matrix);
    }
    prints.instanceMatrix.needsUpdate = true;
  }
  return { emit, burst, footprint, update, clear };
})();
