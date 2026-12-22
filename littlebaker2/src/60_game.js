// ================= game flow =================
const ray = new THREE.Raycaster();
const pointers = new Map();
let act = null;          // current stage handlers {down, move, up, update}
let token = 0;           // bumps whenever the player leaves a stage
let G = null;            // the bread being made
const alive = t => t === token;

// ---------- HUD ----------
const STEPS = ['材料', '混ぜる', 'こねる', '発酵', '成形', '二次発酵', '焼く', '鑑賞'];
function hud({ step, title, sub = '', meter = null, buttons = [], chips = null, extra = null }) {
  $('hud').hidden = false;
  if (step !== undefined) {
    $('steps').innerHTML = STEPS.map((s, i) => `<span class="${i < step ? 'done' : i === step ? 'now' : ''}">${i === step ? s : ''}</span>`).join('');
  }
  if (title !== undefined) $('title').textContent = title;
  $('sub').textContent = sub;
  $('meter').hidden = meter === null;
  if (meter !== null) setMeter(meter.v ?? meter, meter.label);
  const b = $('buttons');
  b.innerHTML = '';
  for (const o of buttons) {
    const e = document.createElement('button');
    e.textContent = o.label; e.className = o.kind || ''; e.id = o.id || '';
    e.disabled = !!o.disabled;
    e.onclick = () => { Sound.init(); Sound.tick(); o.fn(e); };
    b.appendChild(e);
  }
  const c = $('chips');
  c.innerHTML = ''; c.hidden = !chips;
  for (const o of chips || []) {
    const e = document.createElement('button');
    e.id = 'chip-' + o.id; e.innerHTML = `${o.label}<small>${o.note}</small>`;
    e.onclick = () => { Sound.init(); o.fn(e); };
    c.appendChild(e);
  }
  const x = $('extra');
  x.innerHTML = ''; x.hidden = !extra;
  if (extra) x.appendChild(extra);
}
function setMeter(v, label) {
  $('meterFill').style.width = (clamp(v) * 100).toFixed(1) + '%';
  if (label !== undefined) $('meterLabel').textContent = label;
}
function enable(id, on = true) { const e = $(id); if (e) e.disabled = !on; }
let toastTimer = 0;
function toast(t, sec = 2.2) {
  const e = $('toast'); e.textContent = t; e.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('show'), sec * 1000);
}

// ---------- pointer helpers ----------
function ndc(x, y) { return new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); }
function onPlane(x, y, h) {
  ray.setFromCamera(ndc(x, y), camera);
  const t = (h - ray.ray.origin.y) / ray.ray.direction.y;
  return t > 0 ? ray.ray.origin.clone().addScaledVector(ray.ray.direction, t) : null;
}
function screenOf(v) { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; }

// put a hand so its fingertips rest on a point
function handAt(h, p, o = {}) {
  const ry = o.ry !== undefined ? h.side * Math.abs(o.ry) + h.side * 0.4 : h.side * 0.82, d = (o.dz ?? 1.45) * 0.82;
  handTo(h, {
    pos: V3(p.x + h.side * (o.dx ?? 0.2) * 0.6 + Math.sin(ry) * d, p.y + (o.dy ?? 0.55) * 0.85, p.z + Math.cos(ry) * d),
    rx: o.rx ?? -0.22, ry, rz: o.rz ?? h.side * 0.12,
    curl: o.curl ?? 0.34, thumb: o.thumb ?? 0.35,
  });
}
const R_HAND = () => HANDS[0], L_HAND = () => HANDS[1];

// ---------- objects belonging to the current bread ----------
const bench = group(0, BOARD_Y, BOARD_Z, world);   // things lying on the board
let temps = [];          // meshes to remove on reset
function addTemp(o) { temps.push(o); return o; }
function disposeObj(o) {
  o.removeFromParent();
  o.traverse(m => { if (m.isMesh) { m.geometry.dispose(); if (m.userData.ownMat !== false && m.material.userData.u) m.material.dispose(); } });
}
function doughify(geo, brown = 0.5, seed = 0) {
  const n = geo.attributes.position.count, rest = new Float32Array(n * 3), br = new Float32Array(n).fill(brown);
  const p = geo.attributes.position.array;
  for (let i = 0; i < n * 3; i++) rest[i] = p[i] + seed;
  geo.setAttribute('aRest', new THREE.BufferAttribute(rest, 3));
  geo.setAttribute('aBrown', new THREE.BufferAttribute(br, 1));
  geo.setAttribute('aMask', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return geo;
}
function resetBench() {
  token++;
  act = null;
  TWEENS.length = 0;
  Sound.hum(false);
  for (const t of temps) disposeObj(t);
  temps = [];
  if (G && G.halves) { G.halves.dispose(); G.halves = null; }
  for (const i of Object.values(ING)) { i.group.position.copy(i.home); i.group.rotation.set(0, 0, 0); i.group.visible = true; i.ring.material.opacity = 0; i.want = i.done = false; }
  ING.water.group.visible = false;
  bowl.visible = false; bowl.position.set(0, BOARD_Y, BOARD_Z - 0.05);
  scraper.visible = false; knife.visible = false;
  pin.position.copy(PIN_HOME.pos); pin.rotation.set(0, PIN_HOME.ry, 0);
  sideProps.visible = true; flourLayer.mesh.visible = true; boardMesh.visible = true;
  setOvenHeat(0);
  restHands(); HANDS.forEach(h => h.orient.visible = true);
  cam.lookX = cam.lookY = 0; cam.zoom = 1;
}

// ================= title =================
function goTitle() {
  resetBench();
  G = null;
  $('hud').hidden = true; $('gallery').hidden = true; $('menu').hidden = false; $('home').hidden = true;
  setView('title');
  HANDS.forEach(h => h.orient.visible = false);
  // the three breads, freshly baked, on the board
  const show = [['croi', -1.18, 0.25, 0.3, 0.6], ['shoku', 0.12, -0.55, -0.1, 0.62], ['roll', 1.12, 0.45, 0.4, 0.62], ['roll', 0.28, 0.78, 1.7, 0.6]];
  show.forEach(([type, x, z, ry, bake], i) => {
    const m = addTemp(makeBread(type, { proof: 1, rise: 1, bake, seed: i + 3, scores: type === 'roll' ? [0.5 + i, 0.5 + i + Math.PI / 2] : [], wash: type !== 'shoku' || true }, bench));
    m.position.set(x, 0, z); m.rotation.y = ry;
    if (type === 'shoku') m.scale.setScalar(0.82);
  });
}

// ================= 1. ingredients =================
const RECIPES = {
  roll: [['flour', '250g'], ['sugar', '20g'], ['salt', '4g'], ['yeast', '4g'], ['water', '155ml'], ['butter', '20g']],
  shoku: [['flour', '280g'], ['sugar', '24g'], ['salt', '5g'], ['yeast', '4g'], ['milk', '200ml'], ['butter', '25g']],
  croi: [['flour', '250g'], ['sugar', '28g'], ['salt', '5g'], ['yeast', '5g'], ['milk', '135ml'], ['butter', '20g']],
};
const ADD_COL = { flour: 0xf4eee0, sugar: 0xfbf8f0, salt: 0xf2f4f6, yeast: 0xc59a62, water: 0xcfe6ea, milk: 0xfbf7ee, butter: 0xf6d46a };

function start(type) {
  resetBench();
  G = { type, mix: 0, knead: 0, proof1: 0, proof2: 0, seed: 1 + Math.floor(Math.random() * 9999), pieces: [], wash: false, temp: KINDS[type].temp };
  $('menu').hidden = true; $('home').hidden = false;
  stageIngredients();
}

function stageIngredients() {
  const t = token, list = RECIPES[G.type];
  setView('pantry');
  bowl.visible = true;
  flourLayer.reset();
  ING.water.group.visible = G.type === 'roll'; ING.milk.group.visible = G.type !== 'roll';
  restHands();
  const contents = G.contents = group(0, 0, 0, bowl);
  addTemp(contents);
  let added = 0, busy = Promise.resolve();
  for (const [id] of list) ING[id].want = true;
  const pick = id => {
    const ing = ING[id];
    if (!ing.want) return;
    ing.want = false; ing.ring.material.opacity = 0;
    const chip = $('chip-' + id); if (chip) chip.disabled = true;
    busy = busy.then(async () => {
      if (!alive(t)) return;
      await pourIngredient(id, contents, t);
      if (!alive(t)) return;
      ing.done = true; added++;
      setMeter(added / list.length, `${added} / ${list.length}`);
      if (added === list.length) {
        Sound.ok();
        hud({ step: 0, title: '材料がそろいました', sub: 'ボウルの中で混ぜ合わせます', buttons: [{ label: '混ぜる', kind: 'main', fn: stageMix }] });
      }
    });
  };
  hud({
    step: 0, title: `${KINDS[G.type].name}の材料`, sub: '光っている材料をタップしてボウルへ',
    meter: { v: 0, label: `0 / ${list.length}` },
    chips: list.map(([id, amt]) => ({ id, label: ING[id].name, note: amt, fn: () => pick(id) })),
  });
  act = {
    up(e, moved) {
      if (moved > 12) return;
      ray.setFromCamera(ndc(e.clientX, e.clientY), camera);
      const hits = ray.intersectObjects(list.map(([id]) => ING[id].hit));
      if (hits[0]) { Sound.tick(); pick(hits[0].object.userData.ing); }
    },
    update(dt, now) {
      for (const [id] of list) ING[id].ring.material.opacity = ING[id].want ? 0.45 + 0.35 * Math.sin(now * 4) : 0;
    },
  };
}

async function pourIngredient(id, contents, t) {
  const ing = ING[id], g = ing.group, home = ing.home.clone();
  const dir = home.x < 0 ? -1 : 1;
  const hand = dir > 0 ? R_HAND() : L_HAND();
  const liquid = id === 'water' || id === 'milk';
  const over = V3(bowl.position.x + dir * 0.75, 1.75, bowl.position.z + 0.05);
  const follow = () => handTo(hand, { pos: V3(g.position.x + dir * 1.05, g.position.y + 0.35, g.position.z + 0.45), ry: dir * 1.3, rx: -0.05, rz: dir * 0.45, curl: 0.62, thumb: 0.55 });
  follow();
  await wait(0.18); if (!alive(t)) return;
  await tween(0.42, k => { g.position.lerpVectors(home, over, k); g.position.y += Math.sin(k * Math.PI) * 0.5; follow(); });
  if (!alive(t)) return;
  Sound.pour(liquid);
  let acc = 0;
  await tween(0.75, k => {
    const tilt = Math.sin(clamp(k * 1.25) * Math.PI / 2) * (id === 'butter' ? 0.9 : 1.75);
    g.rotation.z = dir * tilt;
    follow();
    acc += 1;
    if (k > 0.25) {
      const mouth = V3(0, id === 'flour' ? 1.1 : 1.05, 0).applyAxisAngle(V3(0, 0, 1), dir * tilt).add(g.position);
      if (id !== 'butter') for (let i = 0; i < (liquid ? 2 : 4); i++) particle({ pos: mouth.clone().add(V3((Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.08)), color: ADD_COL[id], size: liquid ? 0.085 : 0.05 + Math.random() * 0.05, vel: V3(-dir * (0.5 + Math.random() * 0.2), -0.2, (Math.random() - 0.5) * 0.2), gravity: -5, life: 0.6, floor: bowl.position.y + 0.2 });
    }
  }, false);
  if (!alive(t)) return;
  addToBowl(id, contents);
  if (id === 'butter') Sound.plop();
  await tween(0.38, k => { g.rotation.z = dir * (1 - k) * (id === 'butter' ? 0.9 : 1.75); g.position.lerpVectors(over, home, k); g.position.y += Math.sin(k * Math.PI) * 0.4; follow(); });
  g.position.copy(home); g.rotation.z = 0;
  handRest(hand);
}

function addToBowl(id, contents) {
  const spot = { flour: [0, 0], sugar: [-0.36, -0.2], salt: [0.4, -0.22], yeast: [0.05, -0.42], water: [-0.3, 0.3], milk: [-0.3, 0.3], butter: [0.33, 0.24] }[id];
  let m;
  if (id === 'water' || id === 'milk') {
    m = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), phys({ color: ADD_COL[id], roughness: 0.08, clearcoat: 1, transparent: true, opacity: id === 'water' ? 0.55 : 0.96 }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, 0.215, 0.05); m.receiveShadow = true; contents.add(m);
  } else if (id === 'butter') {
    m = mesh(new RoundedBoxGeometry(0.3, 0.2, 0.26, 3, 0.04), MAT.butter.clone(), spot[0], 0.5, spot[1], contents);
  } else {
    const big = id === 'flour', r = big ? 0.66 : 0.2;
    const geo = new THREE.SphereGeometry(r, 48, 20, 0, TAU, 0, Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.09 * fbm3(x * 9, y * 9, z * 9);
      p.setXYZ(i, x * n, y * n * (big ? 0.55 : 0.6), z * n);
    }
    geo.computeVertexNormals();
    m = mesh(geo, std({ color: ADD_COL[id], roughness: 1 }), spot[0], big ? 0.13 : id === 'yeast' ? 0.4 : 0.42, spot[1], contents);
  }
  m.userData.kind = id;
  m.scale.multiplyScalar(0.2);
  const full = 1;
  tween(0.25, k => m.scale.setScalar(lerp(0.2, full, k)));
}

// ================= 2. mixing =================
function stageMix() {
  const t = token;
  setView('bowl');
  Object.values(ING).forEach(i => { i.group.visible = false; });
  const contents = G.contents;
  const dough = new SoftDough(bowl, 0.66, 36);
  dough.mesh.position.y = 0.1;
  addTemp(dough.mesh);
  G.dough = dough;
  Object.assign(dough.state, { scale: 0.3, shaggy: 1, smooth: 0, height: 0.55 });
  dough.build();
  dough.mesh.visible = false;
  const spoon = addTemp(group(0, 0, 0, bowl));
  const shaft = mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.7, 14), MAT.pin.clone(), 0, 0.85, 0, spoon);
  const head = mesh(new THREE.SphereGeometry(0.19, 28, 18), MAT.pin.clone(), 0, 0.03, 0, spoon); head.scale.set(1, 0.5, 1.25);
  spoon.position.set(0.45, 0.5, 0.25);
  let lastA = null, soundAcc = 0;
  const follow = () => {
    const sp = spoon.position;
    spoon.rotation.set(0.45 + sp.z * 0.25, 0, -0.42 - sp.x * 0.2);
    const top = V3(0, 1.5, 0).applyEuler(spoon.rotation).add(sp).add(bowl.position);
    handTo(R_HAND(), { pos: top.add(V3(0.32, 0.12, 0.5)), rx: -0.25, ry: 0.55, rz: 0.55, curl: 0.95, thumb: 0.7 });
    handTo(L_HAND(), { pos: V3(-1.85, 0.75, 1.45), rx: -0.1, ry: -0.75, rz: -0.6, curl: 0.45, thumb: 0.2 });
  };
  follow();
  hud({ step: 1, title: 'ぐるぐる混ぜよう', sub: 'ボウルの中を指で円を描くようになぞる', meter: { v: 0, label: '粉っぽい' }, buttons: [{ id: 'next', label: '台に出してこねる', kind: 'main', disabled: true, fn: stageKnead }] });
  act = {
    down() { lastA = null; return true; },
    move(e, d) {
      if (!d.down) return;
      const p = onPlane(e.clientX, e.clientY, bowl.position.y + 0.45);
      if (!p) return;
      let x = p.x - bowl.position.x, z = p.z - bowl.position.z;
      const r = Math.hypot(x, z);
      if (r > 1.5) return;
      if (r > 0.68) { x *= 0.68 / r; z *= 0.68 / r; }
      spoon.position.set(x, bowlFloor(Math.hypot(x, z)) + 0.1, z);
      follow();
      const a = Math.atan2(z, x);
      if (lastA !== null) {
        let da = a - lastA;
        while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        const amt = Math.abs(da) * clamp(r / 0.4);
        G.mix = clamp(G.mix + amt / (TAU * 6));
        contents.rotation.y -= da * 0.55;
        dough.mesh.rotation.y -= da * 0.75;
        soundAcc += amt;
        if (soundAcc > 2) { soundAcc = 0; G.mix < 0.45 ? Sound.swish() : Sound.squish(0.6); }
        apply();
      }
      lastA = a;
    },
    up() { lastA = null; },
  };
  function apply() {
    const m = G.mix;
    for (const c of contents.children) {
      const k = c.userData.kind;
      const f = (k === 'water' || k === 'milk') ? clamp(1 - m * 2.6) : clamp(1 - smooth(0.15, 0.85, m));
      c.scale.setScalar(Math.max(0.001, f));
      c.visible = f > 0.02;
    }
    dough.mesh.visible = m > 0.14;
    dough.state.scale = lerp(0.55, 1.0, smooth(0.14, 0.9, m));
    dough.state.shaggy = lerp(1, 0.55, m);
    dough.state.smooth = 0;
    dough.mat.userData.u.uFlour.value = 0.8 * (1 - m);
    dough.dirty = true;
    setMeter(m, m < 0.3 ? '粉っぽい' : m < 0.65 ? 'ぽろぽろ' : m < 1 ? 'まとまってきた' : 'ひとまとまり');
    if (m >= 1) enable('next');
  }
}

// ================= 3. kneading =================
function stageKnead() {
  const t = token;
  const dough = G.dough;
  setView('work');
  bowl.visible = false;
  G.contents.visible = false;
  for (const o of temps) if (o.parent === bowl && o !== dough.mesh) o.visible = false;
  bench.add(dough.mesh);
  addTemp(dough.mesh);
  dough.mesh.position.set(0, 0, 0); dough.mesh.rotation.set(0, 0, 0);
  Object.assign(dough.state, { scale: 1.12, shaggy: 0.5, height: 0.66, smooth: 0.08 });
  dough.off.fill(0);
  dough.mat.userData.u.uFlour.value = 0.25;
  dough.build();
  flourPuff(V3(0, BOARD_Y, BOARD_Z), 24); Sound.slap();
  restHands();
  let grab = null, travel = 0, start = null, sinceSound = 0, idle = 0, folds = 0;
  const center = () => V3(0, BOARD_Y + 0.5, BOARD_Z);
  const progress = amt => {
    G.knead = clamp(G.knead + amt);
    const k = G.knead;
    dough.state.smooth = 0.08 + k * 0.92;
    dough.state.shaggy = Math.max(0, 0.5 - k * 1.4);
    dough.mat.userData.u.uFlour.value = 0.25 * (1 - k);
    setMeter(k, k < 0.25 ? 'べたべた' : k < 0.55 ? 'まとまってきた' : k < 0.82 ? 'なめらか' : k < 1 ? 'つやつや' : '完璧なグルテン膜');
    if (k >= 0.6) enable('next');
  };
  const fold = async () => {
    folds++;
    Sound.slap();
    const P = dough.geo.attributes.position.array, snap = P.slice(), b = [0, 0, 0];
    await tween(0.42, k => {
      const a = Math.sin(k * Math.PI * 0.5);
      for (let i = 0; i < dough.n; i++) {
        const j = i * 3;
        let x = snap[j], y = snap[j + 1], z = snap[j + 2];
        // the near half is gathered up and pushed away, staying in one piece (no self-crossing)
        const dz = z + 0.06;
        if (dz > 0) {
          const bend = smooth(0, 0.55, dz) * a;
          z = -0.06 + dz * (1 - 0.72 * bend);
          y = y * (1 + 0.6 * bend) + 0.12 * bend * Math.sin(clamp(y * 2) * Math.PI * 0.5);
        }
        dough.base(i, b);
        dough.off[j] = x - b[0]; dough.off[j + 1] = y - b[1]; dough.off[j + 2] = z - b[2];
      }
      dough.dirty = true;
    });
    if (!alive(t)) return;
    Sound.squish(1.2); flourPuff(center().add(V3(0, -0.4, -0.5)), 8);
    const folded = dough.off.slice();
    tween(0.5, k => { for (let i = 0; i < folded.length; i++) dough.off[i] = folded[i] * (1 - 0.7 * k); dough.dirty = true; });
    progress(0.055);
  };
  hud({ step: 2, title: '生地をこねよう', sub: '押す＝つぶれる　なぞる＝のびる　奥へ大きくはらう＝折りたたむ', meter: { v: 0, label: 'べたべた' }, buttons: [{ id: 'next', label: '一次発酵へ', kind: 'main', disabled: true, fn: stageFerment }] });
  act = {
    down(e) {
      const p = onPlane(e.clientX, e.clientY, BOARD_Y + 0.42);
      if (!p || Math.hypot(p.x, p.z - BOARD_Z) > 1.55) return false;
      grab = p.clone(); start = { x: e.clientX, y: e.clientY, p: p.clone() }; travel = 0;
      const local = p.clone().sub(bench.position);
      dough.press(local, 0.11, 0.42);
      Sound.squish(1);
      flourPuff(V3(p.x, BOARD_Y + 0.02, p.z + 0.5), 3);
      flourLayer.puff(p.x + (Math.random() - 0.5), p.z + (Math.random() - 0.5) * 0.6, 0.22, 60, 0.6);
      return true;
    },
    move(e) {
      if (!grab) return;
      const p = onPlane(e.clientX, e.clientY, BOARD_Y + 0.42);
      if (!p) return;
      const d = p.clone().sub(grab);
      const len = d.length();
      if (len < 0.004 || len > 1.5) { grab.copy(p); return; }
      const local = grab.clone().sub(bench.position); local.y = 0.38;
      dough.drag(local, V3(d.x * 0.9, Math.min(0.03, len * 0.1), d.z * 0.9), 0.46);
      grab.copy(p);
      travel += len; sinceSound += len;
      if (sinceSound > 0.55) { sinceSound = 0; Sound.squish(0.7); flourLayer.puff(p.x, p.z, 0.2, 30, 0.4); }
      progress(len * 0.014);
    },
    up(e) {
      if (!grab) return;
      grab = null;
      const dy = start.y - e.clientY, dx = e.clientX - start.x;
      if (dy > innerHeight * 0.11 && dy > Math.abs(dx) && travel > 0.7) fold();
      else progress(0.012);
      restHands();
    },
    update(dt, now) {
      if (grab) {
        const top = Math.max(0.22, dough.topAt(grab.x - bench.position.x, grab.z - bench.position.z, 0.3));
        const local = grab.clone().sub(bench.position);
        dough.press(local, dt * 0.16, 0.36);
        const push = 0.04 * Math.sin(now * 7);
        handAt(R_HAND(), V3(grab.x + 0.2, BOARD_Y + top + push, grab.z - 0.05), { dx: 0.28, curl: 0.45 });
        handAt(L_HAND(), V3(grab.x - 0.2, BOARD_Y + top - push, grab.z + 0.02), { dx: 0.28, curl: 0.45 });
        idle = 0;
      }
    },
  };
}

// ================= 4. first fermentation =================
function stageFerment() {
  const t = token, dough = G.dough;
  setView('bowl');
  restHands();
  bowl.visible = true;
  G.contents.visible = false;
  for (const o of temps) if (o.parent === bowl && o !== dough.mesh) o.visible = false;
  bowl.add(dough.mesh);
  dough.mesh.position.set(0, 0.1, 0);
  dough.off.fill(0);
  const s = dough.state;
  Object.assign(s, { shaggy: 0, scale: 0.84, height: 0.62, puff: 0, bubbles: 0 });
  dough.mat.userData.u.uFlour.value = 0;
  dough.build();
  let min = 0, running = true, tickAcc = 0;
  const stop = async () => {
    if (!running) return;
    running = false; enable('stop', false);
    G.proof1 = min / 45;
    const hand = R_HAND();
    // the finger test
    handTo(hand, { pos: V3(1.15, 2.0, bowl.position.z + 0.95), rx: -0.45, ry: 0.95, rz: 0.1, curl: 0.08, thumb: 0.5 });
    await wait(0.5); if (!alive(t)) return;
    const top = dough.topAt(0, 0.05, 0.3);
    await tween(0.35, k => handTo(hand, { pos: V3(1.05, 2.0 - k * (1.2 - top * 0.4), bowl.position.z + 0.88) }));
    for (let i = 0; i < 8; i++) dough.press(V3(0, top, 0.05), 0.028, 0.15);
    Sound.squish(1.1);
    await wait(0.45); if (!alive(t)) return;
    handRest(hand);
    const p = G.proof1;
    const [v, msg] = p < 0.75 ? ['若い', '指の跡がすぐ戻ります。少し固めで、小さめの焼き上がりに'] : p <= 1.25 ? ['ちょうどいい', '指の跡がゆっくり残る、最高の発酵です'] : ['過発酵', 'ぷしゅっとしぼみます。気泡が粗くなります'];
    hud({ step: 3, title: `フィンガーテスト：${v}`, sub: msg, buttons: [{ label: 'ガス抜きして成形へ', kind: 'main', fn: punch }] });
  };
  const punch = async () => {
    hud({ step: 3, title: 'ガス抜き', sub: 'ぷしゅ…' });
    const hand = R_HAND();
    handTo(hand, { pos: V3(0.95, 2.0, bowl.position.z + 0.95), rx: -0.45, ry: 0.95, curl: 0.2 });
    await wait(0.3); if (!alive(t)) return;
    handTo(hand, { pos: V3(0.82, 0.85, bowl.position.z + 0.75) });
    Sound.slap();
    const from = s.scale, puff = s.puff, bub = s.bubbles;
    await tween(0.5, k => { s.scale = lerp(from, 0.92, k); s.puff = puff * (1 - k); s.bubbles = bub * (1 - k); if (k < 0.5) dough.press(V3(0, 0.6, 0), 0.02, 0.4); dough.dirty = true; });
    if (!alive(t)) return;
    flourPuff(V3(0, 0.9, bowl.position.z), 12);
    handRest(hand);
    await wait(0.3); if (!alive(t)) return;
    stageShape();
  };
  hud({ step: 3, title: '一次発酵（28℃）', sub: 'ふくらみを見て、好きなところで止めよう。目安は2倍（45分）', meter: { v: 0, label: '0分' }, buttons: [{ id: 'stop', label: '指で確認する', kind: 'main', fn: stop }] });
  act = {
    update(dt) {
      if (!running) return;
      min = Math.min(75, min + dt * 6);
      const p = min / 45;
      s.scale = 0.84 + 0.34 * smooth(0, 1.15, p) + Math.max(0, p - 1.15) * 0.06;
      s.puff = smooth(0, 1.1, p); s.bubbles = smooth(0.35, 1.5, p);
      dough.dirty = true;
      setMeter(min / 75, `${Math.floor(min)}分　${p < 0.3 ? '' : p < 0.75 ? 'ふっくらしてきた' : p <= 1.25 ? '2倍にふくらみました' : 'ふくらみすぎ…'}`);
      tickAcc += dt;
      if (tickAcc > 1) { tickAcc = 0; Sound.tick(); }
      if (min >= 75) stop();
    },
  };
}

// ================= 5. shaping =================
function stageShape() {
  const dough = G.dough;
  setView('work');
  bowl.visible = false;
  bench.add(dough.mesh);
  dough.mesh.position.set(0, 0, 0);
  dough.off.fill(0);
  Object.assign(dough.state, { scale: 1.08, height: 0.6, puff: 0, bubbles: 0.12, smooth: Math.max(0.6, dough.state.smooth), shaggy: 0 });
  dough.build();
  flourPuff(V3(0, BOARD_Y, BOARD_Z), 14); Sound.slap();
  flourLayer.puff(0, BOARD_Z, 0.9, 500);
  restHands();
  if (G.type === 'croi') return shapeCroissant(dough);
  const n = G.type === 'roll' ? 3 : 2;
  divide(dough, n, G.type === 'roll' ? roundBalls : shokuRoll);
}

// swipe the scraper across to divide
function divide(dough, n, next) {
  const t = token;
  let sx = null;
  scraper.visible = true;
  scraper.position.set(1.7, BOARD_Y + 0.02, BOARD_Z + 0.2); scraper.rotation.set(0, Math.PI / 2, 0);
  let done = false;
  const doIt = async () => {
    if (done) return; done = true;
    hud({ step: 4, title: `${n}つに分割`, sub: '' });
    const xs = n === 3 ? [-0.34, 0.34] : [0];
    for (const x of xs) {
      scraper.position.set(x, BOARD_Y + 1.2, BOARD_Z);
      handTo(R_HAND(), { pos: V3(x + 0.35, BOARD_Y + 1.75, BOARD_Z + 1.2), rx: -0.3, curl: 0.75, thumb: 0.6 });
      await tween(0.2, k => scraper.position.y = BOARD_Y + 1.2 - k * 1.18);
      if (!alive(t)) return;
      Sound.cut(); flourPuff(V3(x, BOARD_Y, BOARD_Z), 6);
      await wait(0.16); if (!alive(t)) return;
    }
    scraper.visible = false;
    dough.mesh.visible = false;
    const balls = [];
    for (let i = 0; i < n; i++) {
      const d = new SoftDough(bench, n === 3 ? 0.47 : 0.55, 32);
      addTemp(d.mesh);
      d.mesh.userData.soft = () => { if (d.dirty) d.build(); };
      Object.assign(d.state, { smooth: 0.45, shaggy: 0.28, height: 0.7, bubbles: 0.06 });
      const x = (i - (n - 1) / 2) * (n === 3 ? 1.18 : 1.6);
      d.mesh.position.set(x * 0.4, 0, 0); d.mesh.rotation.y = i * 2.1;
      d.build(); balls.push(d);
      tween(0.3, k => d.mesh.position.x = lerp(x * 0.4, x, k));
    }
    restHands();
    await wait(0.4); if (!alive(t)) return;
    next(balls);
  };
  hud({ step: 4, title: 'スケッパーで分割', sub: '生地を指で切るようにサッとなぞる', buttons: [{ label: '切る', kind: 'main', fn: doIt }] });
  act = {
    down(e) { sx = { x: e.clientX, y: e.clientY }; return true; },
    up(e) { if (sx && Math.hypot(e.clientX - sx.x, e.clientY - sx.y) > 50) doIt(); sx = null; },
  };
}

function roundBalls(balls) {
  const prog = balls.map(() => 0);
  let cur = -1, lastA = null, lastP = null, acc = 0;
  const report = () => {
    const tot = prog.reduce((a, b) => a + b, 0) / prog.length;
    setMeter(tot, `${prog.filter(v => v >= 1).length} / ${balls.length} 個`);
    if (tot >= 0.999) { enable('next'); }
  };
  hud({ step: 4, title: '丸めよう', sub: '生地の上で、指で小さく円を描く', meter: { v: 0, label: `0 / ${balls.length} 個` }, buttons: [{ id: 'next', label: '天板に並べる', kind: 'main', disabled: true, fn: () => stageProof2(balls.map(b => ({}))) }] });
  act = {
    down(e) {
      const p = onPlane(e.clientX, e.clientY, BOARD_Y + 0.35);
      if (!p) return false;
      let best = 0.85; cur = -1;
      balls.forEach((b, i) => { const d = Math.hypot(p.x - b.mesh.position.x, p.z - BOARD_Z); if (d < best) { best = d; cur = i; } });
      lastA = null; lastP = p;
      return cur >= 0;
    },
    move(e) {
      if (cur < 0) return;
      const p = onPlane(e.clientX, e.clientY, BOARD_Y + 0.35), b = balls[cur];
      if (!p) return;
      const len = p.distanceTo(lastP); lastP = p;
      const local = p.clone().sub(bench.position).sub(b.mesh.position);
      if (len < 1) {
        const amt = len * 0.16;
        prog[cur] = clamp(prog[cur] + amt);
        b.state.smooth = 0.45 + 0.55 * prog[cur]; b.state.shaggy = 0.28 * (1 - prog[cur]); b.state.height = 0.7 + 0.2 * prog[cur];
        b.mesh.rotation.y += len * 2.2;
        b.mesh.position.x += (p.x - b.mesh.position.x) * 0.02;
        b.dirty = true;
        acc += len; if (acc > 0.7) { acc = 0; Sound.squish(0.45); }
        if (prog[cur] >= 1 && !b.donezo) { b.donezo = true; Sound.ok(); }
        report();
      }
      const top = b.mesh.position;
      handTo(R_HAND(), { pos: V3(p.x + 0.55, BOARD_Y + 0.95, p.z + 1.25), rx: -0.2, ry: 0.95, rz: 0.5, curl: 0.55, thumb: 0.2 });
      handTo(L_HAND(), { pos: V3(top.x - 0.95, BOARD_Y + 0.7, BOARD_Z + 1.15), rx: -0.18, ry: -1.0, rz: -0.7, curl: 0.55, thumb: 0.2 });
    },
    up() { cur = -1; restHands(); },
  };
}

// roll out with the pin, then curl up
function rollingAct(target, onFull, opts = {}) {
  // target: SoftDough to flatten
  let lastZ = null, lastSound = 0, amt = target.state.flat, finished = false;
  return {
    down(e) { const p = onPlane(e.clientX, e.clientY, BOARD_Y + 0.2); if (!p) return false; lastZ = p.z; return true; },
    move(e) {
      if (lastZ === null || finished) return;
      const p = onPlane(e.clientX, e.clientY, BOARD_Y + 0.2);
      if (!p) return;
      const z = clamp(p.z, BOARD_Z - 1.15, BOARD_Z + 1.15), dz = Math.abs(z - lastZ);
      lastZ = z;
      const x = target.mesh.position.x;
      const top = Math.max(target.topAt(0, z - BOARD_Z, 0.18), target.state.sheetH * 0.8);
      pin.position.set(x, BOARD_Y + top + 0.155, z); pin.rotation.set(0, 0, 0);
      pin.userData.spin.rotateY(dz * 6);
      handAt(R_HAND(), V3(x + 1.05, BOARD_Y + top + 0.22, z), { dx: 0.15, dz: 1.2, dy: 0.42, curl: 0.55, ry: 0.35 });
      handAt(L_HAND(), V3(x - 1.05, BOARD_Y + top + 0.22, z), { dx: 0.15, dz: 1.2, dy: 0.42, curl: 0.55, ry: -0.35 });
      amt = clamp(amt + dz / (opts.dist || 7));
      target.state.flat = smooth(0, 1, amt) * 0.6 + amt * 0.4;
      target.state.smooth = Math.max(target.state.smooth, 0.85);
      target.off.fill(0); target.dirty = true;
      lastSound += dz; if (lastSound > 0.35) { lastSound = 0; Sound.roll(); flourLayer.puff(x, z, 0.3, 25, 0.35); }
      setMeter(amt, `${Math.round(amt * 100)}%`);
      if (amt >= 1) {
        finished = true; Sound.ok();
        setTimeout(() => { if (!target.mesh.parent) return; pin.position.copy(PIN_HOME.pos); pin.rotation.set(0, PIN_HOME.ry, 0); restHands(); onFull(); }, 550);
      }
    },
    up() { lastZ = null; restHands(); },
  };
}

// drag upward to curl a sheet into a roll
function curlAct(sheets, onAll, opts = {}) {
  let cur = null, sy = 0, p0 = 0, acc = 0;
  const done = sheets.map(() => false);
  return {
    down(e) {
      const p = onPlane(e.clientX, e.clientY, BOARD_Y + 0.15);
      if (!p) return false;
      let best = opts.pick || 0.9; cur = null;
      sheets.forEach((s, i) => { if (done[i]) return; const d = Math.abs(p.x - s.mesh.position.x); if (d < best) { best = d; cur = i; } });
      if (cur === null) return false;
      sy = e.clientY; p0 = sheets[cur].p;
      return true;
    },
    move(e) {
      if (cur === null) return;
      const s = sheets[cur];
      const v = clamp(p0 + (sy - e.clientY) / (innerHeight * 0.26));
      if (v < s.p) return;
      acc += v - s.p; if (acc > 0.14) { acc = 0; Sound.squish(0.5); }
      s.set(v);
      const z = s.mesh.position.z + BOARD_Z + s.frontZ(), x = s.mesh.position.x;
      const w = s.o.width(v * 0.9) / 2;
      handAt(R_HAND(), V3(x + w * 0.6, BOARD_Y + 0.4, z), { dx: 0.3, curl: 0.45, dz: 1.35 });
      handAt(L_HAND(), V3(x - w * 0.6, BOARD_Y + 0.4, z), { dx: 0.3, curl: 0.45, dz: 1.35 });
      if (v >= 1 && !done[cur]) {
        done[cur] = true; cur = null; Sound.ok(); restHands();
        if (opts.each) opts.each(s);
        setMeter(done.filter(Boolean).length / sheets.length, `${done.filter(Boolean).length} / ${sheets.length}`);
        if (done.every(Boolean)) onAll();
      }
    },
    up() { cur = null; restHands(); },
  };
}

function shokuRoll(balls) {
  const t = token;
  const sheets = [];
  let i = 0;
  const next = () => {
    if (i >= balls.length) return curl();
    const b = balls[i];
    balls.forEach((o, k) => { if (k > i) o.mesh.visible = false; });
    b.mesh.visible = true; b.mesh.rotation.y = 0;
    tween(0.35, k => b.mesh.position.x = lerp(b.mesh.position.x, 0, k));
    Object.assign(b.state, { sheetW: 0.94, sheetL: 2.3, sheetH: 0.085, scale: 1.0, bubbles: 0 });
    hud({ step: 4, title: `めん棒でのばす（${i + 1}/2）`, sub: '上下になぞって、たてに長くのばす', meter: { v: 0, label: '0%' } });
    act = rollingAct(b, () => {
      b.mesh.visible = false;
      const s = new SheetRoll(bench, { L: 2.3, h: 0.085, width: () => 0.94 });
      addTemp(s.mesh);
      sheets.push(s);
      // park the finished sheet to one side
      if (i === 0) tween(0.4, k => s.mesh.position.x = -0.72 * k);
      else { s.mesh.position.x = 0.72; }
      i++;
      next();
    });
  };
  const curl = () => {
    hud({ step: 4, title: 'くるくる巻こう', sub: 'それぞれの生地を、下から上へなぞる', meter: { v: 0, label: '0 / 2' } });
    act = curlAct(sheets, async () => {
      act = null;
      hud({ step: 4, title: '型に入れます', sub: '' });
      await wait(0.6); if (!alive(t)) return;
      const tin = makeTin(bench); addTemp(tin);
      tin.position.set(0, 0, -0.55);
      await tween(0.4, k => tin.scale.setScalar(lerp(0.01, 1, k)));
      for (let k = 0; k < 2; k++) {
        const s = sheets[k], from = s.mesh.position.clone(), R = 0.27;
        const to = V3(k ? 0.47 : -0.47, 0.03, -0.55);
        // the roll sits near the far end of the sheet; turn it about its own centre
        const off = V3(0, 0, -s.o.L / 2);
        handTo(k ? R_HAND() : L_HAND(), { pos: V3(to.x, 1.6, 1.0), curl: 0.6 });
        await tween(0.6, u => {
          const a = u * Math.PI / 2;
          const c = from.clone().add(off).lerp(to, u);
          c.y += Math.sin(u * Math.PI) * 0.9;
          s.mesh.rotation.y = a;
          s.mesh.position.copy(c).sub(off.clone().applyAxisAngle(V3(0, 1, 0), a));
        });
        if (!alive(t)) return;
        Sound.plop(); restHands();
      }
      await wait(0.5); if (!alive(t)) return;
      stageProof2([{}]);
    });
  };
  next();
}

function shapeCroissant(dough) {
  const t = token;
  Object.assign(dough.state, { sheetW: 2.7, sheetL: 1.7, sheetH: 0.13, bubbles: 0 });
  let folds = 0;
  const layers = () => 3 ** folds;
  const slabGeo = (w, h, d, seed) => doughify(new RoundedBoxGeometry(w, h, d, 6, Math.min(h * 0.45, 0.06)), 0.5, seed);
  const slabMat = () => { const m = doughMaterial({ mottle: 0.3 }); m.userData.u.uBump.value = 0.7; return m; };

  const rollOut = (label, after) => {
    dough.mesh.visible = true;
    dough.state.flat = folds ? 0.45 : 0;
    Object.assign(dough.state, { sheetW: 2.7, sheetL: 1.7, sheetH: folds === 3 ? 0.11 : 0.13 });
    dough.off.fill(0); dough.build();
    hud({ step: 4, title: label, sub: '上下になぞって、長方形にのばす', meter: { v: 0, label: '0%' } });
    act = rollingAct(dough, after, { dist: folds ? 4 : 7 });
    if (folds) { act = rollingAct(dough, after, { dist: 4 }); }
  };

  const addButter = () => {
    hud({ step: 4, title: 'バターを包む', sub: '冷たいバターのシートをのせます', buttons: [{ label: 'バターをのせる', kind: 'main', fn: butter }] });
    act = null;
  };
  const butter = async () => {
    hud({ step: 4, title: 'バターを包む', sub: '' });
    const b = mesh(new RoundedBoxGeometry(0.86, 0.07, 1.4, 3, 0.03), MAT.butter.clone(), 0, 1.4, 0, bench);
    addTemp(b);
    handTo(R_HAND(), { pos: V3(0.6, 1.9, BOARD_Z + 1.2), curl: 0.3 });
    await tween(0.55, k => { b.position.y = lerp(1.4, 0.165, k); handTo(R_HAND(), { pos: V3(0.6, BOARD_Y + b.position.y + 0.4, BOARD_Z + 1.2) }); });
    if (!alive(t)) return;
    Sound.slap(); restHands();
    await wait(0.4); if (!alive(t)) return;
    foldStage(b);
  };
  const foldStage = (butterMesh) => {
    const go = async () => {
      act = null;
      hud({ step: 4, title: '三つ折り', sub: '' });
      const W = 2.7, D = 1.7, h = 0.085;
      dough.mesh.visible = false;
      const g = addTemp(group(0, 0, 0, bench));
      const mid = mesh(slabGeo(W / 3, h, D, 3), slabMat(), 0, h / 2, 0, g);
      const flaps = [-1, 1].map(s => {
        const pivot = group(s * W / 6, h, 0, g);
        mesh(slabGeo(W / 3, h, D, 7 + s), slabMat(), s * W / 6, -h / 2, 0, pivot);
        return { pivot, s };
      });
      if (butterMesh) g.add(butterMesh);
      for (let k = 0; k < 2; k++) {
        const { pivot, s } = flaps[k];
        const hand = s > 0 ? R_HAND() : L_HAND();
        Sound.swish();
        await tween(0.55, u => {
          const a = u * Math.PI;
          pivot.rotation.z = s * a;
          pivot.position.y = h + u * k * (h + 0.01) + u * 0.012;
          const edge = V3(s * (W / 6 + Math.cos(a) * W / 3), 0.2 + Math.sin(a) * W / 3, 0);
          handTo(hand, { pos: V3(edge.x + s * 0.2, BOARD_Y + edge.y + 0.4, BOARD_Z + 1.2), curl: 0.6 });
        });
        if (!alive(t)) return;
        Sound.slap(); handRest(hand);
      }
      folds++;
      toast(`${layers()}層になりました`);
      await wait(0.9); if (!alive(t)) return;
      g.visible = false;
      if (folds < 3) rollOut(`のばす（${layers()}層）`, () => foldStage(null));
      else rollOut('仕上げにのばす（27層）', cutStage);
    };
    let s0 = null;
    hud({ step: 4, title: `三つ折り（${folds + 1}回目）`, sub: '生地を指で横にはらって折りたたむ', buttons: [{ label: '折る', kind: 'main', fn: go }] });
    let fired = false;
    act = {
      down(e) { s0 = e.clientX; return true; },
      up(e) { if (s0 !== null && !fired && Math.abs(e.clientX - s0) > 40) { fired = true; go(); } s0 = null; },
    };
  };
  const cutStage = () => {
    let s0 = null, cut = false;
    const L = 1.6;
    const go = async () => {
      if (cut) return; cut = true; act = null;
      hud({ step: 4, title: '三角形にカット', sub: '' });
      knife.visible = true;
      for (let i = 0; i < 3; i++) {
        const x = -0.9 + i * 0.9;
        knife.position.set(x + 0.25, BOARD_Y + 0.14, BOARD_Z + 0.2); knife.rotation.set(0, 0.22 * (i - 1) + 0.25, 0);
        handTo(R_HAND(), { pos: V3(x + 0.7, BOARD_Y + 0.8, BOARD_Z + 2.0), curl: 0.85, thumb: 0.6 });
        Sound.cut();
        await tween(0.3, k => knife.position.z = BOARD_Z - 0.6 + k * 1.5);
        if (!alive(t)) return;
      }
      knife.visible = false; restHands();
      dough.mesh.visible = false;
      const sheets = [0, 1, 2].map(i => {
        const s = new SheetRoll(bench, { L, h: 0.09, width: u => 0.95 * (1 - 0.86 * u), layers: 27 });
        addTemp(s.mesh);
        tween(0.4, k => s.mesh.position.x = (i - 1) * 1.14 * k);
        return s;
      });
      await wait(0.45); if (!alive(t)) return;
      hud({ step: 4, title: '根元から巻こう', sub: '三角の生地を、下から上へなぞる', meter: { v: 0, label: '0 / 3' } });
      act = curlAct(sheets, async () => {
        act = null;
        await wait(0.9); if (!alive(t)) return;
        stageProof2([{}, {}, {}]);
      }, { pick: 0.6, each: s => tween(0.5, k => s.set(1, 0.42 * k)) });
    };
    knife.visible = false;
    hud({ step: 4, title: 'ナイフで切り分ける', sub: '生地の上をサッとなぞる', buttons: [{ label: '切る', kind: 'main', fn: go }] });
    act = {
      down(e) { s0 = { x: e.clientX, y: e.clientY }; return true; },
      up(e) { if (s0 && Math.hypot(e.clientX - s0.x, e.clientY - s0.y) > 50) go(); s0 = null; },
    };
  };
  rollOut('めん棒でのばす', addButter);
}

// ================= 6. second proof, finishing touches =================
const TRAY_SPOTS = { roll: [[-0.86, 0.12, 0.2], [0.04, -0.2, 1.3], [0.9, 0.16, 2.4]], croi: [[-0.82, 0.06, -1.32], [0.04, 0.02, -1.5], [0.9, 0.06, -1.7]], shoku: [[0, 0, 0]] };
function breadParams(piece) {
  return { proof: G.proof2, rise: 0, bake: 0, seed: piece.seed, scores: piece.scores, wash: G.wash };
}
function stageProof2() {
  const t = token;
  setView('work');
  restHands();
  for (const o of temps) o.visible = false;
  pin.position.copy(PIN_HOME.pos); pin.rotation.set(0, PIN_HOME.ry, 0);
  const type = G.type;
  const tray = G.tray = addTemp(group(0, 0, 0, bench));
  if (type === 'shoku') makeTin(tray); else makeTray(tray);
  const base = type === 'shoku' ? 0.035 : 0.055;
  G.pieces = TRAY_SPOTS[type].map(([x, z, ry], i) => {
    const piece = { seed: G.seed % 97 + i * 3 + 1, scores: [] };
    piece.mesh = makeBread(type, { ...breadParams(piece), proof: 0 }, tray);
    piece.mesh.position.set(x, base, z); piece.mesh.rotation.y = ry;
    if (type === 'croi') piece.mesh.scale.setScalar(0.66);
    if (type === 'roll') piece.mesh.scale.setScalar(0.9);
    return piece;
  });
  flourPuff(V3(0, BOARD_Y + 0.1, BOARD_Z), 8); Sound.plop();
  let min = 0, running = true, shaped = -1;
  const reshape = () => G.pieces.forEach(p => shapeBread(type, p.mesh.geometry, breadParams(p)));
  const stop = () => {
    if (!running) return;
    running = false; reshape(); Sound.ok();
    finishing();
  };
  hud({ step: 5, title: '二次発酵（35℃）', sub: 'ひとまわり大きく、ふるふるになったら止めよう', meter: { v: 0, label: '0分' }, buttons: [{ label: 'ここで止める', kind: 'main', fn: stop }] });
  act = {
    update(dt) {
      if (!running) return;
      min = Math.min(70, min + dt * 6);
      G.proof2 = min / 45;
      if (Math.abs(G.proof2 - shaped) > 0.025) { shaped = G.proof2; reshape(); }
      setMeter(min / 70, `${Math.floor(min)}分　${G.proof2 < 0.75 ? 'まだ小さい' : G.proof2 <= 1.2 ? 'ふるふる、ちょうどいい' : 'だれてきた…'}`);
      if (min >= 70) stop();
    },
  };

  function finishing() {
    let scoring = null;
    const panel = () => {
      const buttons = [];
      if (!G.wash) buttons.push({ label: type === 'shoku' ? 'バターを塗る' : '卵液を塗る', fn: wash });
      buttons.push({ label: 'オーブンへ', kind: 'main', fn: stageOven });
      hud({ step: 5, title: '仕上げ', sub: type === 'roll' ? '生地の上をなぞるとクープ（切り込み）が入ります' : 'つや出しを塗るかは、お好みで', buttons });
    };
    const wash = async () => {
      hud({ step: 5, title: 'つやを塗ります', sub: '' });
      const brush = addTemp(group(0, 0, 0, bench));
      mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.8, 12), MAT.pin.clone(), 0, 0.62, 0, brush);
      mesh(new THREE.BoxGeometry(0.26, 0.24, 0.07), std({ color: 0xeadcb4, roughness: 0.8 }), 0, 0.12, 0, brush);
      brush.rotation.z = -0.55;
      for (const p of G.pieces) {
        const c = p.mesh.position, top = base + p.mesh.geometry.boundingBox.max.y * p.mesh.scale.y;
        Sound.swish();
        await tween(0.6, k => {
          brush.position.set(c.x + Math.sin(k * Math.PI * 4) * (type === 'shoku' ? 0.8 : 0.28), top - 0.02, c.z);
          handTo(R_HAND(), { pos: V3(brush.position.x + 0.9, BOARD_Y + top + 0.75, BOARD_Z + c.z + 0.9), curl: 0.85, thumb: 0.7, rz: 0.4 });
        });
        if (!alive(t)) return;
        setWash(p.mesh.material, true, 0);
        p.mesh.material.userData.u.uRaw.value.setRGB(0.91, 0.75, 0.42, THREE.SRGBColorSpace);
      }
      G.wash = true; brush.visible = false; restHands();
      panel();
    };
    panel();
    act = type !== 'roll' ? null : {
      down(e) {
        const p = onPlane(e.clientX, e.clientY, BOARD_Y + 0.45);
        if (!p) return false;
        let best = null, bd = 0.7;
        for (const pc of G.pieces) { const d = Math.hypot(p.x - pc.mesh.position.x, p.z - BOARD_Z - pc.mesh.position.z); if (d < bd) { bd = d; best = pc; } }
        scoring = best ? { piece: best, a: p } : null;
        return !!best;
      },
      move(e) {
        if (!scoring) return;
        const p = onPlane(e.clientX, e.clientY, BOARD_Y + 0.55);
        if (!p) return;
        knife.visible = true; knife.scale.setScalar(0.62);
        knife.position.set(p.x, p.y - 0.06, p.z);
        const d = p.clone().sub(scoring.a);
        if (d.lengthSq() > 0.01) knife.rotation.set(-0.15, Math.atan2(d.x, d.z) + Math.PI, 0);
        handTo(R_HAND(), { pos: V3(p.x + 0.45, p.y + 0.6, p.z + 1.45), curl: 0.85, thumb: 0.6 });
      },
      up(e) {
        if (!scoring) return;
        const p = onPlane(e.clientX, e.clientY, BOARD_Y + 0.45), s = scoring;
        scoring = null; knife.visible = false; knife.scale.setScalar(1); restHands();
        if (!p || p.distanceTo(s.a) < 0.22) return;
        if (s.piece.scores.length >= 3) return toast('クープは3本まで');
        // swipe direction in the bread's own frame
        const d = p.clone().sub(s.a).applyAxisAngle(V3(0, 1, 0), -s.piece.mesh.rotation.y);
        s.piece.scores.push(Math.atan2(d.z, d.x));
        shapeBread('roll', s.piece.mesh.geometry, breadParams(s.piece));
        Sound.cut();
      },
    };
  }
}

// ================= 7. baking =================
function bakeWord(b) { return b < 0.1 ? '生地の色' : b < 0.3 ? 'うっすら色づき' : b < 0.48 ? '淡いきつね色' : b < 0.74 ? 'こんがり黄金色' : b < 0.92 ? '濃いめの焼き色' : b < 1.08 ? '焼きすぎ' : '黒こげ…'; }
async function stageOven() {
  const t = token, kind = KINDS[G.type], tray = G.tray;
  act = null;
  knife.visible = false;
  hud({ step: 6, title: 'オーブンへ', sub: '' });
  setView('oven');
  Object.values(ING).forEach(i => i.group.visible = false);
  G.dough && (G.dough.mesh.visible = false);
  // carry the tray into the oven
  scene.attach(tray);
  const from = tray.position.clone(), to = V3(0, RACK_Y, -4.98);
  const sc = G.type === 'shoku' ? 1.0 : 0.95;
  const carry = () => {
    handTo(R_HAND(), { pos: V3(tray.position.x + 1.55, tray.position.y + 0.25, tray.position.z + 1.5), rx: 0.02, ry: 0.35, rz: 0.2, curl: 0.6, thumb: 0.3 });
    handTo(L_HAND(), { pos: V3(tray.position.x - 1.55, tray.position.y + 0.25, tray.position.z + 1.5), rx: 0.02, ry: -0.35, rz: -0.2, curl: 0.6, thumb: 0.3 });
  };
  await tween(1.3, k => { tray.position.lerpVectors(from, to, k); tray.position.y += Math.sin(k * Math.PI) * 0.7; tray.scale.setScalar(lerp(1, sc, k)); carry(); });
  if (!alive(t)) return;
  HANDS.forEach(h => h.orient.visible = false);
  Sound.plop();

  const wrap = document.createElement('label');
  wrap.className = 'temp';
  wrap.innerHTML = `<span>温度 <b id="tv">${G.temp}</b>℃</span><input id="tr" type="range" min="150" max="250" step="5" value="${G.temp}">`;
  wrap.querySelector('input').oninput = e => { G.temp = +e.target.value; wrap.querySelector('b').textContent = G.temp; };
  hud({ step: 6, title: '温度を決めて焼こう', sub: `おすすめは ${kind.temp}℃・${kind.min}分`, extra: wrap, buttons: [{ label: '焼きはじめる', kind: 'main', fn: bake }] });

  function bake() {
    let min = 0, b = 0, done = 0, shaped = -1, rang = false, out = false, crackle = 0;
    setOvenHeat(1); Sound.hum(true);
    const takeOut = () => {
      if (out) return; out = true;
      G.bake = b; G.done = done; G.min = Math.round(min);
      stageTakeOut();
    };
    hud({ step: 6, title: '焼いています', sub: '好きな焼き色で取り出そう', meter: { v: 0, label: '0分' }, extra: wrap, buttons: [{ label: '取り出す', kind: 'main', fn: takeOut }] });
    act = {
      update(dt, now) {
        const dm = Math.min(dt, 0.1) * (kind.min / 14);      // a full bake takes about 14 s
        min += dm;
        const heat = Math.exp((G.temp - kind.temp) / 34);
        b += dm / kind.min * 0.64 * heat * smooth(0, kind.min * 0.42, min) * 1.3;
        done += dm / kind.min * clamp((G.temp - 95) / (kind.temp - 95), 0, 1.5);
        const rise = smooth(0.5, kind.min * 0.5, min);
        if (Math.abs(rise - shaped) > 0.035 || (rise === 1 && shaped !== 1)) {
          shaped = rise;
          for (const p of G.pieces) shapeBread(G.type, p.mesh.geometry, { ...breadParams(p), rise });
          G.rise = rise;
        }
        for (const p of G.pieces) { p.mesh.material.userData.u.uBake.value = b; setWash(p.mesh.material, G.wash, b); }
        ovenGlow.intensity = 5.5 + Math.sin(now * 9) * 0.25;
        setMeter(b / 1.15, `${Math.floor(min)}分　${bakeWord(b)}`);
        if (!rang && min >= kind.min) { rang = true; Sound.ding(); toast('おすすめの時間になりました'); }
        crackle += dt;
        if (b > 0.3 && crackle > 0.9) { crackle = 0; Sound.crackle(0.5); }
        if (b >= 1.4) takeOut();
      },
    };
  }
}

async function stageTakeOut() {
  const t = token, tray = G.tray;
  act = null;
  Sound.hum(false); Sound.ding();
  hud({ step: 6, title: '焼きあがり！', sub: '' });
  HANDS.forEach(h => h.orient.visible = true);
  const from = tray.position.clone(), to = V3(0, BOARD_Y, BOARD_Z);
  const sc = tray.scale.x;
  const carry = () => {
    handTo(R_HAND(), { pos: V3(tray.position.x + 1.55, tray.position.y + 0.25, tray.position.z + 1.5), rx: 0.02, ry: 0.35, rz: 0.2, curl: 0.6 });
    handTo(L_HAND(), { pos: V3(tray.position.x - 1.55, tray.position.y + 0.25, tray.position.z + 1.5), rx: 0.02, ry: -0.35, rz: -0.2, curl: 0.6 });
  };
  HANDS.forEach(h => h.orient.position.set(h.side * 1.6, 1, -3.2));
  carry(); setOvenHeat(0.35);
  await wait(0.35); if (!alive(t)) return;
  setView('work');
  await tween(1.4, k => { tray.position.lerpVectors(from, to, k); tray.position.y += Math.sin(k * Math.PI) * 0.6; tray.scale.setScalar(lerp(sc, 1, k)); carry(); });
  if (!alive(t)) return;
  bench.attach(tray);
  setOvenHeat(0); restHands(); Sound.plop();
  let steamT = 0, crack = 0, elapsed = 0;
  act = {
    update(dt) {
      elapsed += dt; steamT += dt; crack += dt;
      if (steamT > 0.11 && elapsed < 6) { steamT = 0; const p = G.pieces[Math.floor(Math.random() * G.pieces.length)]; const w = p.mesh.getWorldPosition(V3()); steam(w.add(V3(0, p.mesh.geometry.boundingBox.max.y * 0.8, 0)), 0.5); }
      if (crack > 0.45 && elapsed < 7) { crack = 0; Sound.crackle(1 - elapsed / 8); }
    },
  };
  Sound.fanfare();
  hud({ step: 6, title: `${KINDS[G.type].name}が焼きあがりました`, sub: `${G.temp}℃で${G.min}分・${bakeWord(G.bake)}。パチパチと音がします`, buttons: [{ label: 'じっくり鑑賞する', kind: 'main', fn: () => stageInspect() }] });
}

// ================= 8. inspection =================
function grade(r) {
  const notes = [];
  let score = 100;
  const bd = r.bake - 0.66;
  if (Math.abs(bd) < 0.13) notes.push('焼き色が美しい');
  else { score -= Math.min(40, Math.abs(bd) * 90); notes.push(bd < 0 ? '少し白っぽい' : '焼き色が濃い'); }
  if (r.done < 0.85) { score -= (0.85 - r.done) * 90; notes.push('中が少し生焼け'); }
  const p = r.proof2;
  if (p >= 0.8 && p <= 1.2) notes.push('ふんわり発酵');
  else { score -= Math.min(25, Math.abs(p - 1) * 50); notes.push(p < 1 ? '目が詰まっている' : '気泡が粗い'); }
  if (r.proof1 < 0.7 || r.proof1 > 1.35) score -= 10;
  if (r.knead < 0.8) { score -= (0.8 - r.knead) * 40; notes.push('こねは控えめ'); } else notes.push('よくこねた');
  const stars = score >= 88 ? 3 : score >= 66 ? 2 : 1;
  return { stars, notes: notes.slice(0, 3), score: Math.max(0, Math.round(score)) };
}
const loadColl = () => { try { return JSON.parse(localStorage.getItem('littlebaker2_coll') || '[]'); } catch (e) { return []; } };
const storeColl = l => { try { localStorage.setItem('littlebaker2_coll', JSON.stringify(l.slice(0, 24))); return true; } catch (e) { return false; } };

function makeThumb() {
  renderer.render(scene, camera);
  const src = renderer.domElement, [c, g] = canvas2d(240, 180);
  const h = src.height * 0.36, w = h * 4 / 3, ww = Math.min(w, src.width), hh = ww * 3 / 4;
  const p = screenOf(G.stand.getWorldPosition(V3()).add(V3(0, 0.45, 0)));
  const k = src.width / innerWidth;
  g.drawImage(src, clamp(p.x * k - ww / 2, 0, src.width - ww), clamp(p.y * k - hh / 2, 0, src.height - hh), ww, hh, 0, 0, 240, 180);
  return c.toDataURL('image/jpeg', 0.75);
}

function stageInspect(record) {
  const fromColl = !!record;
  let rec = record;
  resetBench();
  $('home').hidden = false;
  if (fromColl) {
    G = { ...rec, pieces: [], tray: null };
    $('gallery').hidden = true; $('menu').hidden = true;
  } else {
    const p = G.pieces[G.pieces.length > 1 ? 1 : 0];
    rec = { type: G.type, seed: p.seed, scores: p.scores, wash: G.wash, proof1: G.proof1, proof2: G.proof2, knead: G.knead, bake: G.bake, done: G.done, rise: G.rise, temp: G.temp, min: G.min };
    rec.stars = grade(rec).stars;
    G = { ...rec, pieces: [] };
  }
  const t = token, type = rec.type;
  setView('inspect');
  HANDS.forEach(h => h.orient.visible = false);
  sideProps.visible = false;
  Object.values(ING).forEach(i => i.group.visible = false);
  // a stand on the board; the bread can be turned on it
  const stand = G.stand = addTemp(group(0, 0, 0.1, bench));
  mesh(new THREE.CylinderGeometry(1.3, 1.34, 0.07, 80), woodMat(0xd7a46c, 0.5, 0.5, 0.5), 0, 0.035, 0, stand, true);
  const spin = group(0, 0.072, 0, stand);
  const m = makeBread(type, { proof: rec.proof2, rise: rec.rise ?? 1, bake: rec.bake, seed: rec.seed, scores: rec.scores, wash: rec.wash }, spin);
  const size = type === 'shoku' ? 1.0 : type === 'croi' ? 1.02 : 1.35;
  m.scale.setScalar(size);
  if (type === 'croi') spin.rotation.y = -0.25; else if (type === 'shoku') spin.rotation.y = -0.45;
  const g = grade(rec);
  let drag = null, pinch = null, cutting = false, cutDone = false, sawAcc = 0, spinVel = 0, pitch = 0;
  const stars = '★'.repeat(g.stars) + '☆'.repeat(3 - g.stars);

  const look = () => setView({ ...VIEW.inspect, pitch: VIEW.inspect.pitch + pitch });
  const main = () => {
    const buttons = [];
    if (!cutDone) buttons.push({ label: '切る', kind: 'main', fn: startCut });
    else buttons.push({ label: '元に戻す', fn: () => stageInspect(rec) });
    if (!fromColl) buttons.push({ id: 'save', label: rec.saved ? '保存済み' : '図鑑に保存', disabled: rec.saved, fn: save });
    buttons.push(fromColl ? { label: '図鑑へ', fn: () => { goTitle(); openGallery(); } } : { label: 'もう一度', fn: goTitle });
    hud({ step: 7, title: `${KINDS[type].name}　${stars}`, sub: cutDone ? crumbText() : `${g.notes.join('・')}　（指で回転・2本指で拡大）`, buttons });
    $('steps').hidden = fromColl;
  };
  const crumbText = () => ({ roll: 'ふんわり細かな気泡の、やわらかなクラム', shoku: 'きめ細かく絹のような断面。巻き目の渦が見えます', croi: '何層にも重なった生地がつくる、蜂の巣状の気泡' })[type] + (rec.done < 0.85 ? '。中心はまだしっとり生焼け' : '');
  const save = () => {
    const list = loadColl();
    list.unshift({ ...rec, saved: true, date: new Date().toISOString().slice(0, 10), thumb: makeThumb() });
    if (storeColl(list)) { rec.saved = true; Sound.ok(); toast('図鑑に保存しました'); main(); }
    else toast('この環境では保存できませんでした');
  };
  const startCut = () => {
    cutting = true;
    spinVel = 0;
    const want = 0, from = spin.rotation.y;
    tween(0.5, k => { spin.rotation.y = lerp(from, want, k); });
    pitch = 0; look();
    knife.visible = true;
    const top = m.geometry.boundingBox.max.y * size;
    knife.position.set(0, BOARD_Y + 0.07 + top + 0.35, BOARD_Z + 0.1); knife.rotation.set(0, 0, 0);
    hud({ step: 7, title: 'パンを切る', sub: '切りたい場所で、指を上下に動かしてギコギコ', meter: { v: 0, label: '' }, buttons: [{ label: 'やめる', fn: () => { cutting = false; knife.visible = false; restHands(); HANDS.forEach(h => h.orient.visible = false); main(); } }] });
    HANDS[0].orient.visible = true;
  };
  let prog = 0, cx = 0, lastY = 0;
  const saw = (dy, x) => {
    const top = m.geometry.boundingBox.max.y * size, ext = m.geometry.boundingBox.max.x * size;
    if (prog < 0.08) cx = clamp(x, -ext * 0.55, ext * 0.55);
    prog = clamp(prog + Math.abs(dy) / (innerHeight * 1.1));
    const stroke = Math.sin(prog * Math.PI * 9) * 0.45;
    knife.position.set(cx, BOARD_Y + 0.08 + top * (1.05 - prog), BOARD_Z + 0.1 + stroke);
    handTo(R_HAND(), { pos: V3(knife.position.x + 0.45, knife.position.y + 0.55, knife.position.z + 1.75), curl: 0.9, thumb: 0.65, rx: -0.15 });
    sawAcc += Math.abs(dy); if (sawAcc > 45) { sawAcc = 0; Sound.saw(); if (Math.random() < 0.5) particle({ pos: V3(cx, knife.position.y, BOARD_Z + 0.5), color: 0xc98a45, size: 0.035, vel: V3((Math.random() - 0.5) * 1.5, 0.8, 0.6), life: 0.9, floor: BOARD_Y + 0.08 }); }
    setMeter(prog);
    if (prog >= 1) finishCut();
  };
  const finishCut = async () => {
    cutting = false; cutDone = true; knife.visible = false; drag = null;
    HANDS.forEach(h => h.orient.visible = false);
    const halves = cutBread(m, cx / size, { proof: rec.proof2, bake: rec.bake, done: rec.done, seed: rec.seed });
    if (!halves) return main();
    G.halves = halves;
    Sound.cut(); Sound.crackle();
    const box = m.geometry.boundingBox;
    const plans = halves.map(h => {
      const mid = h.side > 0 ? (box.min.x + cx / size) / 2 : (box.max.x + cx / size) / 2;
      const pivot = V3((mid + cx / size) / 2, 0, (box.min.z + box.max.z) / 2);
      const a = -h.side * (type === 'croi' ? 1.12 : type === 'shoku' ? 1.05 : 1.15);
      const gap = type === 'shoku' ? 0.62 : 0.55;
      const goal = V3(-h.side * gap, 0, type === 'shoku' ? 0 : 0.05);
      const start = h.holder.position.clone().add(pivot.clone().multiplyScalar(size));
      return { h, pivot, a, goal, start };
    });
    await tween(0.9, k => {
      for (const { h, pivot, a, goal, start } of plans) {
        const c = start.clone().lerp(goal, k); c.y += Math.sin(k * Math.PI) * 0.12;
        h.holder.rotation.y = a * k;
        h.holder.position.copy(c).sub(pivot.clone().multiplyScalar(size).applyAxisAngle(V3(0, 1, 0), a * k));
        h.sync();
      }
      spin.rotation.y = 0;
    });
    if (!alive(t)) return;
    for (let i = 0; i < 26; i++) steam(V3((Math.random() - 0.5) * 1.6, BOARD_Y + 0.4 + Math.random() * 0.3, BOARD_Z + 0.2), 0.3);
    pitch = -0.19; look();
    main();
  };

  act = {
    down(e) {
      drag = { x: e.clientX, y: e.clientY };
      lastY = e.clientY;
      return true;
    },
    move(e, d) {
      if (pointers.size >= 2) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) cam.zoom = clamp(cam.zoom * dist / pinch, 0.7, 3);
        pinch = dist; drag = null;
        return;
      }
      pinch = null;
      if (!drag || !d.down) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag = { x: e.clientX, y: e.clientY };
      if (cutting) {
        const p = onPlane(e.clientX, e.clientY, BOARD_Y + 0.5);
        if (p) saw(dy, p.x);
        return;
      }
      spin.rotation.y += dx * 0.011; spinVel = dx * 0.011;
      pitch = clamp(pitch + dy * 0.006, -0.42, 0.75);
      look();
    },
    up() { drag = null; pinch = null; },
    wheel(e) { cam.zoom = clamp(cam.zoom * Math.exp(-e.deltaY * 0.0012), 0.7, 3); },
    update(dt) {
      if (!drag && !cutting && !cutDone && Math.abs(spinVel) > 0.0005) { spin.rotation.y += spinVel; spinVel *= Math.exp(-4 * dt); }
      if (G.halves) for (const h of G.halves) h.sync();
    },
  };
  main();
}

// ================= collection =================
function openGallery() {
  const list = loadColl(), box = $('cards');
  box.innerHTML = '';
  if (!list.length) box.innerHTML = '<p class="empty">まだ何もありません。<br>焼きあがったパンを「図鑑に保存」すると、ここに並びます。</p>';
  list.forEach((r, i) => {
    const e = document.createElement('button');
    e.innerHTML = `<img alt="" src="${/^data:image\//.test(r.thumb) ? r.thumb : ''}"><b>${KINDS[r.type]?.name || ''}</b><span>${'★'.repeat(clamp(r.stars | 0, 0, 3))}</span><small>${bakeWord(+r.bake)}・${String(r.date).slice(0, 10).replace(/[<>&]/g, '')}</small>`;
    e.onclick = () => { Sound.init(); if (KINDS[r.type]) stageInspect({ ...r, saved: true }); };
    box.appendChild(e);
  });
  $('menu').hidden = true; $('gallery').hidden = false;
}
