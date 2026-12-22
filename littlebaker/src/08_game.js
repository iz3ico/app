// ================= game: recipes, stages, judging =================
const RECIPE = {
  croissant: { items: [['flour', 60, '強力粉', 'g'], ['milk', 34, '牛乳', 'g'], ['sugar', 6, '砂糖', 'g'], ['salt', 1, '塩', 'g'], ['yeast', 1, 'イースト', 'g'], ['butter', 4, 'バター', 'g']], R: 0.036, level: '★★★', desc: 'バターを折りこんで、層を重ねる。くるくる巻いて三日月に。' },
  roll: { items: [['flour', 50, '強力粉', 'g'], ['milk', 33, '牛乳', 'g'], ['sugar', 4, '砂糖', 'g'], ['salt', 1, '塩', 'g'], ['yeast', 1, 'イースト', 'g'], ['butter', 4, 'バター', 'g']], R: 0.037, level: '★', desc: 'こねて、まあるくまるめる。切りこみを入れて焼くと、ぱかっと開く。' },
  shokupan: { items: [['flour', 250, '強力粉', 'g'], ['milk', 175, '牛乳', 'g'], ['sugar', 15, '砂糖', 'g'], ['salt', 4, '塩', 'g'], ['yeast', 3, 'イースト', 'g'], ['butter', 10, 'バター', 'g']], R: 0.056, level: '★★', desc: '牛乳たっぷりの生地をのばして巻き、型に入れて山型に焼く。' },
};
const ING_NAME = { flour: '強力粉', milk: '牛乳', sugar: '砂糖', salt: '塩', yeast: 'イースト', butter: 'バター' };
const G = { stage: null, cur: null, type: 'roll', rec: null, gen: 0, hold: false, tool: null };
const BOARD_C = new THREE.Vector3(FLOUR.cx, BOARD_Y, FLOUR.cz);
function newRec(type) { return { type, flour: 0, milk: 0, mix: 0, gluten: 0, shapeQ: 1, layers: 1, proof: 0, pmin: 0, temp: BREADS[type].temp, min: 0, bake: 0, done: 0, spring: 0, wash: 0, scores: [], date: 0, id: 0 }; }
function go(stage) {
  if (G.cur && G.cur.exit) G.cur.exit();
  G.stage = stage; G.cur = ST[stage]; G.gen++; G.hold = false; G.tool = null;
  $('ovp').classList.remove('on'); $('res').classList.remove('on'); setMeter(null); setActs([]); drawCutLine(null);
  if (G.cur.enter) G.cur.enter(G.gen);
}
const alive = gen => gen === G.gen;
// --------- per-bread live shape params, from the record (single source for proof, bake, collection) ---------
function breadParams(rec, base = {}) {
  const p = Math.min(rec.proof, 1.3), over = smooth(1.3, 1.9, rec.proof), s = rec.spring, sz = RECIPE[rec.type].R / 0.037;
  if (rec.type === 'croissant') {
    const lay = clamp(rec.layers / 27);
    return Object.assign(croisP({ Th: 2.15 }), base, { Rm: 0.0205 * (1 + 0.42 * p - 0.1 * over) * (1 + 0.3 * s * (0.6 + 0.4 * lay)), Rc: 0.064 * (1 + 0.08 * p + 0.05 * s), flare: s * (0.4 + 0.6 * lay) * (1 - 0.5 * over) });
  }
  if (rec.type === 'roll') return rollP({ R: 0.043 * sz * (1 + 0.13 * p + 0.08 * s + 0.04 * over), H: 0.028 * sz * (1 + 0.42 * p + 0.38 * s - 0.3 * over), pw: 0.7 + 0.15 * over, open: s * (0.4 + 0.6 * smooth(0.2, 0.9, p)) });
  const L = PROPS.panDim.L - 0.008, W = PROPS.panDim.Wd - 0.008;
  return loafP({ L, W, hp: Math.min(PROPS.panDim.H - 0.004, 0.044 + 0.042 * p - 0.008 * over), dome: 0.15 + 0.5 * p + 0.32 * s - 0.35 * over, bulge: s, hump: 0.7 + 0.3 * (1 - over) });
}
// ---------------- judging ----------------
function judge(rec) {
  const R = RECIPE[rec.type], tf = R.items[0][1], tm = R.items[1][1];
  const ingErr = Math.abs(rec.flour / tf - 1) + Math.abs(rec.milk / tm - 1);
  const sIng = clamp(1 - ingErr * 2.2), sKnead = clamp(rec.gluten / 0.9), sProof = clamp(1 - Math.abs(rec.proof - 1) * 1.6);
  const sCol = clamp(1 - Math.max(0, Math.abs(rec.bake - 1.05) - 0.12) * 1.6), sDone = clamp((rec.done - 0.6) / 0.35);
  const sLay = rec.type === 'croissant' ? clamp(rec.layers / 27) : 1;
  const tot = 0.12 * sIng + 0.15 * sKnead + 0.1 * rec.shapeQ + 0.18 * sProof + 0.25 * sCol + 0.15 * sDone + 0.05 * sLay;
  const stars = tot > 0.84 ? 3 : tot > 0.62 ? 2 : 1;
  const b = rec.bake, col = b < 0.55 ? '白っぽい' : b < 0.82 ? 'うすめのきつね色' : b < 1.25 ? 'きれいなきつね色' : b < 1.6 ? 'こんがり濃いめ' : '焦げ気味';
  const vol = rec.proof < 0.6 ? '小さめ' : rec.proof < 0.85 ? 'ややひかえめ' : rec.proof < 1.3 ? 'ふっくら' : 'ふくらみすぎ';
  let crumb = rec.done < 0.85 ? '生焼け気味' : rec.gluten < 0.55 ? 'ややつまった' : rec.proof > 1.35 ? '気泡があらい' : rec.type === 'croissant' ? (rec.layers >= 27 ? 'サクサクの層' : '層がすくなめ') : rec.type === 'shokupan' ? 'しっとりきめ細か' : 'ふんわり';
  let note;
  if (stars === 3) note = rec.type === 'croissant' ? '層がきれいに立ちあがった、お店のようなクロワッサン。' : rec.type === 'shokupan' ? '山がきれいに三つ並んだ、ふかふかの食パン。' : 'ぱかっと開いた、香ばしいまるパン。';
  else if (rec.done < 0.85) note = '中まで火が通りきっていないみたい。もう少し長く焼いてみよう。';
  else if (b > 1.6) note = '焼きすぎて焦げてしまった。温度を下げるか、早めに取り出そう。';
  else if (b < 0.7) note = '色が浅め。もう少し焼くと香ばしくなるよ。';
  else if (rec.proof < 0.7) note = '発酵が足りなくて、ふくらみが小さめ。指で押して、ゆっくり戻るまで待とう。';
  else if (rec.proof > 1.3) note = '発酵させすぎて、生地がだれてしまった。';
  else if (rec.gluten < 0.7) note = 'もう少しこねると、なめらかでふんわりした生地になるよ。';
  else note = 'おいしそうに焼けました！';
  return { stars, tot, col, vol, crumb, note, sIng, sKnead, sProof, sCol, sDone };
}
// ---------------- helpers ----------------
function doughWorld() { return DG.grp.getWorldPosition(new THREE.Vector3()); }
function doughTopY() { DG.geo.computeBoundingBox(); return doughWorld().y + DG.geo.boundingBox.max.y * DG.grp.scale.y; }
function handsOff() { HR.visible = 0; HL.visible = 0; }
function placeDough(parent, x, y, z) { parent.add(DG.grp); DG.grp.position.set(x, y, z); }
function pointOnBoard(x, y, h = 0) { return hitPlaneY(x, y, BOARD_Y + h); }
function setHover(H, p, pose = 'hover', h = 0.045) { H.visible = 1; H.pose = pose; H.target.set(p.x, p.y + h, p.z); }

// ================= stages =================
const ST = {};
// ---------------- 0. pick ----------------
ST.pick = {
  enter() {
    $('pick').classList.add('on'); view('wide'); handsOff(); setHint(null); setStep(1); $('dots').innerHTML = '';
    $('stepT').innerHTML = '<b>THE LITTLE BAKER</b>';
    DG.grp.visible = false; for (const k of ['tray', 'pan', 'rack', 'spatula', 'butterSlab']) PROPS[k].visible = false;
    resetProps(); clearCut();
  },
  exit() { $('pick').classList.remove('on'); },
};
function resetProps() {
  for (const k of Object.keys(PROPS.bowlC)) { PROPS.bowlC[k].visible = false; PROPS.bowlC[k].scale.setScalar(0.001); }
  for (const k of ['flourTin', 'milk', 'sugar', 'salt', 'yeast', 'butter']) { const o = PROPS[k]; if (!o.userData.home) o.userData.home = { p: o.position.clone(), r: o.rotation.clone() }; o.position.copy(o.userData.home.p); o.rotation.copy(o.userData.home.r); o.scale.setScalar(1); }
  detachTool(PROPS.pin, PROPS.pinHome); PROPS.pin.rotation.set(0, PROPS.pinHome.r, 0);
  detachTool(PROPS.brush, PROPS.brushHome); PROPS.brush.rotation.set(0, PROPS.brushHome.r, 0);
  detachTool(PROPS.knife, PROPS.knifeHome);
  scene.attach(PROPS.spatula); PROPS.spatula.visible = false;
  for (const k of ['tray', 'pan']) { scene.attach(PROPS[k]); PROPS[k].visible = false; PROPS[k].rotation.set(0, 0, 0); }
  OVEN.door.rotation.x = 0; setOvenHeat(0); AUD.oven(false);
  stream.visible = false;
}
function startBread(type) {
  G.type = type; G.rec = newRec(type);
  resetDoughState(type);
  DG.grp.visible = false;
  go('select');
}
// ---------------- 1-2. select & pour ----------------
const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 1, 10, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xfbf8f1, roughness: 0.3, transparent: true, opacity: 0.95 }));
stream.visible = false; scene.add(stream);
const ITEMOBJ = { flour: 'flourTin', milk: 'milk', sugar: 'sugar', salt: 'salt', yeast: 'yeast', butter: 'butter' };
ST.select = {
  enter(gen) {
    setStep(1); view('select'); this.added = {}; this.busy = false; this.hover = null; this.pouring = null;
    DG.grp.visible = false; this.hint();
    HR.visible = 1; HR.pose = 'hover';
  },
  hint() {
    const R = RECIPE[G.type];
    const list = R.items.map(([k, g, n]) => this.added[k] ? `<span style="opacity:.5">✓${n}</span>` : `<b>${n} ${g}g</b>`).join('　');
    setHint('材料をクリックして、ボウルに入れよう', list);
  },
  move(p) {
    if (this.busy) return;
    const k = pickAt(p.x, p.y), it = k && ITEMOBJ[k];
    if (this.hover && this.hover !== it) { PROPS[this.hover].scale.setScalar(1); }
    this.hover = it && !this.added[k] ? it : null;
    if (this.hover) PROPS[this.hover].scale.setScalar(1.06);
    canvas.style.cursor = this.hover ? 'pointer' : '';
    const q = pointOnBoard(p.x, p.y, 0.0); if (q) setHover(HR, q, 'hover', 0.07);
  },
  down(p) {
    if (this.pouring) { this.holdPour(true); return; }
    if (this.busy) return;
    const k = pickAt(p.x, p.y); if (!k || !ITEMOBJ[k]) return;
    if (this.added[k]) { toast(ING_NAME[k] + 'はもう入れたよ'); return; }
    this.pick(k);
  },
  up() { if (this.pouring) this.holdPour(false); },
  key(t) { if (this.pouring) this.holdPour(t === 'keydown'); },
  async pick(k) {
    const gen = G.gen; this.busy = true; canvas.style.cursor = '';
    const o = PROPS[ITEMOBJ[k]]; o.scale.setScalar(1); AUD.pop();
    const R = RECIPE[G.type], target = R.items.find(i => i[0] === k)[1];
    const bowl = PROPS.bowl.position, liquid = k === 'milk', big = k === 'flour' || k === 'milk';
    setStep(2); view('bowl', 2.6);
    const to = new THREE.Vector3(bowl.x + (big ? 0.13 : 0.085), big ? 0.25 : 0.17, bowl.z + 0.0);
    const r0 = o.rotation.clone();
    HR.visible = 1; HR.pose = 'grab';
    await tween(0.7, t => { o.position.lerpVectors(o.userData.home.p, to, t); o.position.y += Math.sin(Math.PI * t) * 0.06; o.rotation.z = lerp(r0.z, big ? 1.85 : 2.0, smooth(0.3, 1, t)); o.rotation.y = lerp(r0.y, 0, t); HR.target.copy(o.position).add(new THREE.Vector3(0.025, -0.05, 0.04)); });
    if (!alive(gen)) return;
    const C = PROPS.bowlC[k]; C.visible = true;
    if (!big) {
      // spoonful: sprinkle once, exact amount
      AUD.sprinkle();
      for (let i = 0; i < 14; i++) setTimeout(() => emit(bowl.x + 0.01, 0.1, bowl.z, 3, 'flour', 0.02), i * 25);
      await tween(0.6, t => { C.scale.setScalar(Math.max(0.001, t)); o.rotation.z = 2.1 + Math.sin(t * TAU * 2) * 0.12; });
      this.added[k] = true; if (k === 'butter') AUD.thump();
      await this.putBack(o, gen); return;
    }
    // hold to pour
    this.pouring = { k, o, C, target, amt: 0, liquid };
    setHint(liquid ? '長押しで牛乳を注ごう' : '長押しで粉を入れよう', `目盛りの白い枠（${target}g）で手をはなそう`);
    setActs([{ id: 'pour', label: '長押しで注ぐ', icon: liquid ? '🥛' : '🌾', cls: 'hold hl', hold: on => this.holdPour(on) }, { id: 'ok', label: 'これでOK', on: () => this.finishPour() }]);
    enableAct('ok', false);
    this.meter();
  },
  holdPour(on) { if (!this.pouring) return; G.hold = on; AUD.pour(on); AUD.pourKind(this.pouring.liquid); },
  meter() { const P = this.pouring; setMeter(ING_NAME[P.k], P.amt / (P.target * 1.5), [0.9 / 1.5, 1.1 / 1.5], Math.round(P.amt) + 'g'); },
  async finishPour() {
    const P = this.pouring; if (!P) return; const gen = G.gen;
    this.pouring = null; G.hold = false; AUD.pour(false); stream.visible = false; setActs([]); setMeter(null);
    G.rec[P.k] = P.amt; this.added[P.k] = true;
    const err = Math.abs(P.amt / P.target - 1);
    toast(err < 0.1 ? 'ぴったり！' : err < 0.25 ? 'だいたいOK' : P.amt > P.target ? 'ちょっと多め…' : 'ちょっと少なめ…');
    await this.putBack(P.o, gen);
  },
  async putBack(o, gen) {
    const from = o.position.clone(), r0 = o.rotation.clone();
    await tween(0.6, t => { o.position.lerpVectors(from, o.userData.home.p, t); o.position.y += Math.sin(Math.PI * t) * 0.05; o.rotation.set(lerp(r0.x, o.userData.home.r.x, t), lerp(r0.y, o.userData.home.r.y, t), lerp(r0.z, o.userData.home.r.z, t)); HR.target.copy(o.position).add(new THREE.Vector3(0.04, 0.0, 0.035)); });
    if (!alive(gen)) return;
    HR.pose = 'hover'; this.busy = false; setStep(1); view('select'); this.hint();
    if (RECIPE[G.type].items.every(i => this.added[i[0]])) {
      setHint('材料がそろった！'); AUD.success(); await wait(0.8); if (alive(gen)) go('mix');
    }
  },
  update(dt) {
    const P = this.pouring; if (!P) return;
    const bowl = PROPS.bowl.position;
    if (G.hold) {
      P.amt += dt * P.target / 2.3 * (P.amt > P.target * 0.8 ? 0.55 : 1);
      P.o.rotation.z = lerp(P.o.rotation.z, P.liquid ? 2.1 : 2.2, dt * 5);
      this.meter(); if (P.amt > P.target * 0.4) enableAct('ok', true);
      const s = clamp(P.amt / P.target, 0, 1.6);
      if (P.k === 'flour') { P.C.scale.set(0.5 + 0.6 * Math.sqrt(s), Math.max(0.001, s * 0.95), 0.5 + 0.6 * Math.sqrt(s)); if (Math.random() < 0.5) emit(bowl.x + (Math.random() - 0.5) * 0.03, 0.05, bowl.z + (Math.random() - 0.5) * 0.03, 2, 'flour', 0.03); }
      else { P.C.scale.setScalar(0.6 + 0.4 * Math.min(1, s)); P.C.position.y = 0.018 + 0.022 * Math.min(1.4, s); }
      // stream from the item's mouth to the bowl
      const mouth = P.o.localToWorld(new THREE.Vector3(0, P.liquid ? 0.2 : 0.2, 0)), hit = new THREE.Vector3(bowl.x, 0.03, bowl.z);
      const mid = mouth.clone().add(hit).multiplyScalar(0.5), len = mouth.distanceTo(hit);
      stream.visible = true; stream.position.copy(mid); stream.scale.set(P.liquid ? 1 : 1.6, len, P.liquid ? 1 : 1.6); stream.lookAt(hit); stream.rotateX(Math.PI / 2);
      stream.material.color.setRGB(...(P.liquid ? [1, 0.99, 0.96] : [1, 1, 1])); stream.material.opacity = P.liquid ? 0.95 : 0.6;
    } else { stream.visible = false; P.o.rotation.z = lerp(P.o.rotation.z, 1.85, dt * 5); }
  },
  exit() { stream.visible = false; AUD.pour(false); canvas.style.cursor = ''; },
};
// ---------------- 3. mix ----------------
ST.mix = {
  enter(gen) {
    setStep(3); view('bowl', 2.6); this.prog = 0; this.ang = null;
    const R = RECIPE[G.type].R, bowl = PROPS.bowl.position;
    placeDough(scene, bowl.x, 0.012, bowl.z); DG.grp.visible = true; DG.grp.scale.setScalar(0.5);
    Object.assign(DG.st, { rough: 1, flour: 1, wet: 0.6, gluten: 0 });
    shapeNow('ball', ballP({ R: R * 1.02, rough: 1.4, ht: 0.55, hb: 0.3 }));
    PROPS.spatula.visible = true; this.place(new THREE.Vector3(bowl.x + 0.04, 0.035, bowl.z + 0.02));
    HR.visible = 1; HR.pose = 'hold';
    setHint('ボウルの中で、円をえがくようにドラッグしてまぜよう', 'ぐるぐる回すほど、粉と牛乳がひとつになっていく');
    setMeter('まぜる', 0);
  },
  place(q) {
    // spatula blade in the dough, handle leaning back toward you; the hand holds the top of the handle
    const sp = PROPS.spatula; sp.position.set(q.x, 0.03, q.z); sp.rotation.set(-0.85, 0, -0.35);
    sp.updateMatrixWorld(); const top = sp.localToWorld(new THREE.Vector3(0, 0.15, 0));
    HR.target.set(top.x + 0.012, top.y - 0.025, top.z + 0.02);
  },
  handAt(p) {
    const bowl = PROPS.bowl.position, q = hitPlaneY(p.x, p.y, 0.05); if (!q) return null;
    const d = new THREE.Vector2(q.x - bowl.x, q.z - bowl.z); const L = d.length(); if (L > 0.085) d.multiplyScalar(0.085 / L);
    return new THREE.Vector3(bowl.x + d.x, 0.045, bowl.z + d.y);
  },
  down(p) { const q = this.handAt(p); if (q) { this.ang = Math.atan2(q.z - PROPS.bowl.position.z, q.x - PROPS.bowl.position.x); } },
  move(p) {
    const q = this.handAt(p); if (!q) return;
    this.place(q);
    if (!PTR.down || this.ang == null || this.prog >= 1) return;
    const a = Math.atan2(q.z - PROPS.bowl.position.z, q.x - PROPS.bowl.position.x);
    let da = a - this.ang; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; this.ang = a;
    const before = this.prog;
    this.prog = Math.min(1, this.prog + Math.abs(da) / (TAU * 3.2));
    DG.grp.rotation.y -= da * 0.35;
    if (Math.floor(before * 12) !== Math.floor(this.prog * 12)) AUD.stir();
    doughPress(q, 0.02, 0.003 * (1 - this.prog * 0.6), 0.6);
    if (this.prog >= 1) this.done();
  },
  async done() {
    const gen = G.gen; G.rec.mix = 1; toast('ひとまとまりになった！'); AUD.success();
    setActs([{ label: '台に出してこねる', icon: '👐', cls: 'hl', on: () => go('knead') }]);
  },
  update(dt) {
    const t = this.prog, C = PROPS.bowlC;
    for (const k of ['flour', 'milk', 'sugar', 'salt', 'yeast', 'butter']) { const c = C[k]; if (!c.visible) continue; const f = Math.max(0.001, 1 - t * 1.35); c.scale.x = c.scale.z = Math.max(0.001, Math.min(c.scale.x, f + 0.001)); c.scale.y = Math.max(0.001, Math.min(c.scale.y, f)); if (f <= 0.002) c.visible = false; }
    DG.grp.scale.setScalar(lerp(0.45, 1, smooth(0, 0.7, t)));
    DG.P.rough = lerp(1.4, 1.0, t); DG.P.ht = lerp(0.5, 0.7, t); DG.st.flour = lerp(1, 0.6, t); DG.st.wet = lerp(0.2, 0.55, smooth(0, 0.5, t));
    setMeter('まぜる', t);
    if (!PTR.down) { const s = PROPS.spatula; }
  },
  exit() { PROPS.spatula.visible = false; },
};
// ---------------- 4. knead ----------------
ST.knead = {
  async enter(gen) {
    setStep(4); view('board', 2.6); this.k = null; this.busy = true;
    const C = PROPS.bowlC; for (const k in C) C[k].visible = false;
    HR.visible = 0;
    const to = BOARD_C.clone(); to.y = BOARD_Y;
    await arc(DG.grp, to, 0.12, 0.7);
    if (!alive(gen)) return;
    DG.grp.scale.setScalar(1); AUD.thump(); emit(to.x, BOARD_Y + 0.01, to.z, 30, 'flour', 0.08); paintFlour(to.x, to.z, 0.06, 3);
    this.busy = false;
    setHint('生地を奥へ押しのばして（ドラッグ）、はなすと折りたたむ', 'くりかえすほどグルテンができて、表面がなめらかになる');
    this.meter(); setActs([{ id: 'next', label: '成形へ', icon: '→', on: () => go('shape') }]); enableAct('next', false);
    this.rest();
  },
  meter() { setMeter('グルテン', DG.st.gluten, [0.85, 1]); },
  rest() { const c = doughWorld(); HL.visible = 1; HL.pose = 'relax'; HL.target.set(c.x - 0.1, BOARD_Y + 0.012, c.z + 0.07); HR.visible = 1; HR.pose = 'relax'; HR.target.set(c.x + 0.1, BOARD_Y + 0.012, c.z + 0.07); },
  down(p) {
    if (this.busy) return;
    const h = hitDough(p.x, p.y), q = pointOnBoard(p.x, p.y, 0.02);
    const c = doughWorld(); if (!q) return;
    if (!h && Math.hypot(q.x - c.x, q.z - c.z) > 0.08) return;
    this.k = { start: q.clone(), push: 0, ez0: DG.P.ez, hitY: h ? h.point.y : doughTopY() };
    HR.pose = 'heel'; HL.pose = 'flat'; DG.holding = false; AUD.squish(0.6);
    HL.target.set(c.x - 0.07, doughTopY() * 0.6 + BOARD_Y * 0.4, c.z + 0.035); HR.target.set(q.x, doughTopY() - 0.006, q.z);
  },
  move(p) {
    const q = pointOnBoard(p.x, p.y, 0.02); if (!q) return;
    const c = doughWorld();
    if (!this.k) { if (!this.busy && !IS_TOUCH) setHover(HR, q, 'hover', 0.06); return; }
    const d = this.k.start.z - q.z, push = clamp(d / 0.075);
    this.k.push = Math.max(this.k.push * 0.98, push);
    DG.P.ez = lerp(this.k.ez0, 1.0 + 0.95, push); DG.P.ht = lerp(0.72 + 0.12 * DG.st.gluten, 0.55, push);
    const hy = doughTopY();
    HR.target.set(q.x, hy - 0.006, Math.min(q.z, c.z + 0.02)); HR.pose = 'heel';
    HL.target.set(c.x - 0.07, hy * 0.6 + BOARD_Y * 0.4, c.z + 0.035);
    if (Math.random() < 0.5) doughPress(new THREE.Vector3(q.x, hy, q.z), 0.022, 0.0025, 0.5);
    if (Math.random() < 0.08) { emit(q.x, BOARD_Y + 0.005, q.z, 2, 'flour', 0.03); paintFlour(q.x, q.z, 0.03, 0.6, 'wipe'); }
  },
  async up(p) {
    const K = this.k; this.k = null; if (!K) return; HR.pose = 'hover';
    if (K.push > 0.35) {
      // fold back over itself and give it a quarter turn
      this.busy = true; const gen = G.gen; AUD.thump(); AUD.squish(1);
      const ez0 = DG.P.ez, ht0 = DG.P.ht, r0 = DG.grp.rotation.y;
      DG.st.gluten = Math.min(1, DG.st.gluten + 0.12 * K.push + 0.02);
      emit(doughWorld().x, BOARD_Y + 0.02, doughWorld().z, 12, 'flour', 0.05);
      HR.pose = 'cup';
      await tween(0.42, t => { DG.P.ez = lerp(ez0, 1.0, t); DG.P.ht = lerp(ht0, 0.72 + 0.12 * DG.st.gluten, t); DG.P.crease = Math.sin(Math.PI * Math.min(1, t * 1.4)) * 1 + t * 0.6; DG.grp.rotation.y = r0 + Math.PI / 2 * smooth(0.35, 1, t); });
      if (!alive(gen)) return;
      this.busy = false; this.meter(); this.rest();
      if (DG.st.gluten >= 0.5) enableAct('next', true);
      if (DG.st.gluten >= 0.85 && !this.said) { this.said = 1; toast('つるんとなめらか！'); AUD.success(); setHint('なめらかな生地になった！', 'このまま成形へ進もう'); }
    } else if (PTR.moved < 6) {
      const h = hitDough(p.x, p.y); if (h) { doughPress(h.point, 0.014, 0.008); AUD.squish(0.8); HR.pose = 'point'; setTimeout(() => HR.pose = 'hover', 300); }
    } else { DG.P.ez = lerp(DG.P.ez, 1, 0.5); }
  },
  update(dt) {
    const g = DG.st.gluten;
    DG.P.rough = Math.pow(1 - g, 1.5) * 0.95 + 0.02; DG.P.hb = 0.42 - 0.06 * g;
    if (!this.k) { DG.P.crease *= Math.exp(-dt * 0.7); if (!this.busy) DG.P.ez = damp(DG.P.ez, 1, 3, dt); }
    DG.st.flour = 0.5 * (1 - g) + 0.08; DG.st.wet = 0.45 * (1 - g); DG.st.rough = 1 - g;
  },
  exit() { G.rec.gluten = DG.st.gluten; HL.visible = 0; },
};
// ---------------- 5. shape ----------------
const SHAPE_STEPS = {
  roll: [['round']],
  croissant: [['pin', { W: 0.12, D: 0.1, th: 0.02 }], ['butter'], ['fold', 3], ['pin', { W: 0.14, D: 0.11, th: 0.015 }], ['fold', 9], ['pin', { W: 0.15, D: 0.12, th: 0.012 }], ['fold', 27], ['pin', { W: 0.2, D: 0.165, th: 0.0068 }], ['cut'], ['rollup'], ['curve']],
  shokupan: [['pin', { W: 0.13, D: 0.18, th: 0.017 }], ['rollupLog'], ['pan']],
};
ST.shape = {
  enter(gen) {
    setStep(5); view('board', 2.6); this.i = -1; this.g = null; DG.P.crease = 0;
    DG.st.rough = 0; DG.P.rough = Math.min(DG.P.rough, 0.3);
    this.next();
  },
  async next() {
    const gen = G.gen; this.i++; const S = SHAPE_STEPS[G.type][this.i];
    setActs([]); setMeter(null); this.g = null; HL.visible = 0;
    if (!S) { await wait(0.3); if (alive(gen)) go('proof'); return; }
    const [kind, arg] = S; this.kind = kind; this.arg = arg; this.prog = 0;
    const R = RECIPE[G.type].R;
    if (kind === 'round') {
      setShape('roll', rollP({ R: 0.043 * R / 0.037, H: 0.028 * R / 0.037 }));
      setHint('生地の上で、円をえがくようにドラッグしてまるめよう', '表面がぴんと張って、つやが出てくる'); setMeter('まるめ', 0);
    } else if (kind === 'pin') {
      setShape('sheet', Object.assign({ tri: 0 }, arg));
      this.pinOn();
      setHint('めん棒を手前と奥にドラッグして、生地をのばそう', DG.st.layers > 1 ? `いま ${DG.st.layers} 層` : 'まずは平たくのばす'); setMeter('のばす', 0);
    } else if (kind === 'butter') {
      this.pinOff();
      setHint('冷たいバターをのせて、包みこむ', '折りこむたびに層が三倍になる');
      setActs([{ label: 'バターをのせる', icon: '🧈', cls: 'hl', on: () => this.butter() }]);
    } else if (kind === 'fold') {
      this.pinOff();
      setHint('三つ折りにして、層を重ねよう', `${DG.st.layers} 層 → ${arg} 層`);
      setActs([{ label: '三つ折りにする', icon: '📄', cls: 'hl', on: () => this.fold(arg) }]);
    } else if (kind === 'cut') {
      this.pinOff(); this.cuts = 0;
      attachTool(PROPS.knife, HR, [0, -0.005, 0.01], [0, 0, 0]);
      setHint('ナイフで生地の上をなぞって、三角形に切ろう', '左右に一本ずつ、斜めにドラッグ');
    } else if (kind === 'rollup' || kind === 'rollupLog') {
      detachTool(PROPS.knife, PROPS.knifeHome);
      this.pinOff();
      const sh = DG.P, log = kind === 'rollupLog';
      const D2 = sh.D / 2;
      const target = log ? { L: PROPS.panDim.L - 0.02, r: 0.029, oz: 0 } : Object.assign(croisP({ Th: 0.55, Rm: 0.0205, Rc: 0.07 }), { oz: 0 });
      this.rollTarget = target; this.D2 = D2;
      setShape(log ? 'log' : 'croissant', target, { wfn: (k, r) => { const zN = sgnpow(DG.D[k * 3 + 2], 0.32), tt = (1 - zN) * 0.5; return smooth(tt - 0.1, tt + 0.04, r * 1.14); } });
      setHint('手前のはしから奥へドラッグして、くるくる巻こう', log ? 'しっかり巻くと、きれいな山になる' : '三角の先が上にくるように');
      setMeter('巻く', 0);
    } else if (kind === 'curve') {
      setHint('両はしを曲げて、三日月にしよう');
      setActs([{ label: '三日月にまげる', icon: '🌙', cls: 'hl', on: () => this.curve() }]);
    } else if (kind === 'pan') {
      setHint('巻いた生地を食パン型に入れよう');
      const pan = PROPS.pan; pan.visible = true; pan.position.set(BOARD_C.x + 0.0, BOARD_Y, BOARD_C.z - 0.205); pan.rotation.set(0, 0, 0);
      setActs([{ label: '型に入れる', icon: '🍞', cls: 'hl', on: () => this.toPan() }]);
    }
  },
  pinOn() {
    const pin = PROPS.pin; scene.attach(pin); this.pinZ = doughWorld().z + 0.06; this.pinA = 0;
    HR.visible = 1; HL.visible = 1; HR.pose = 'pin'; HL.pose = 'pin';
  },
  pinOff() { detachTool(PROPS.pin, PROPS.pinHome); PROPS.pin.rotation.set(0, PROPS.pinHome.r, 0); HL.visible = 0; HR.pose = 'hover'; },
  down(p) {
    if (this.busy) return;
    const q = pointOnBoard(p.x, p.y, 0.01); if (!q) return;
    this.g = { start: q.clone(), last: q.clone(), ang: null };
    if (this.kind === 'round') { const c = doughWorld(); this.g.ang = Math.atan2(q.z - c.z, q.x - c.x); HR.pose = 'cup'; }
    if (this.kind === 'cut') { this.g.sx = p.x; this.g.sy = p.y; }
    if (this.kind === 'rollup' || this.kind === 'rollupLog') HR.pose = 'grab';
  },
  move(p, dx, dy) {
    const q = pointOnBoard(p.x, p.y, 0.01); if (!q) return;
    const c = doughWorld(), k = this.kind;
    if (k === 'pin') {
      if (PTR.down && this.g) {
        const dz = q.z - this.g.last.z; this.g.last.copy(q);
        const nz = clamp(this.pinZ + dz, c.z - DG.P.D * 0.62 - 0.02, c.z + DG.P.D * 0.62 + 0.02);
        const moved = nz - this.pinZ; this.pinZ = nz; this.pinA += moved / 0.022;
        const over = Math.abs(this.pinZ - c.z) < DG.P.D * 0.6 + 0.02;
        if (over && Math.abs(moved) > 0) { this.prog = Math.min(1, this.prog + Math.abs(moved) / 0.32); DG.morph = smooth(0, 1, this.prog); if (Math.random() < 0.3) AUD.roll(); doughPressLine(new THREE.Vector3(c.x, BOARD_Y + lerp(0.03, DG.P.th, this.prog), this.pinZ), new THREE.Vector3(1, 0, 0), 0.012, 0.004); if (Math.random() < 0.1) paintFlour(c.x + (Math.random() - 0.5) * 0.15, this.pinZ, 0.04, 0.4, 'wipe'); }
        setMeter('のばす', this.prog);
        if (this.prog >= 1 && !this.busy) { this.busy = true; toast(DG.st.layers > 1 ? `${DG.st.layers} 層！` : 'うすくのびた！'); AUD.pop(); setTimeout(() => { if (G.stage === 'shape') { this.busy = false; this.next(); } }, 450); }
      } else this.pinZ = damp(this.pinZ, clamp(q.z, c.z - 0.1, c.z + 0.12), 6, 0.016);
      return;
    }
    if (k === 'round') {
      setHover(HR, new THREE.Vector3(lerp(c.x, q.x, 0.35), doughTopY() - 0.02, lerp(c.z, q.z, 0.35)), PTR.down ? 'cup' : 'hover', 0.0);
      if (!PTR.down || !this.g || this.prog >= 1) return;
      const a = Math.atan2(q.z - c.z, q.x - c.x); let da = a - this.g.ang; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; this.g.ang = a;
      if (Math.hypot(q.x - c.x, q.z - c.z) > 0.15) return;
      this.prog = Math.min(1, this.prog + Math.abs(da) / (TAU * 2.6)); DG.morph = this.prog; DG.grp.rotation.y -= da * 0.6;
      if (Math.random() < 0.15) AUD.squish(0.4);
      setMeter('まるめ', this.prog);
      if (this.prog >= 1) { G.rec.shapeQ = 1; toast('ぴんと張った！'); AUD.success(); HR.pose = 'hover'; setTimeout(() => { if (G.stage === 'shape') this.next(); }, 600); }
      return;
    }
    if (k === 'cut') {
      setHover(HR, q, 'hold', 0.03);
      if (PTR.down && this.g) drawCutLine({ x: this.g.sx, y: this.g.sy }, { x: p.x, y: p.y });
      return;
    }
    if (k === 'rollup' || k === 'rollupLog') {
      const zN = clamp((c.z + this.D2 - q.z) / (this.D2 * 2));
      if (PTR.down && this.g) { this.prog = Math.max(this.prog, Math.min(1, zN * 1.05)); DG.morph = this.prog; DG.P.oz = lerp(this.D2 - 0.03, 0, smooth(0, 1, this.prog)); setMeter('巻く', this.prog); if (Math.random() < 0.15) AUD.squish(0.3); }
      const front = c.z + this.D2 - this.prog * this.D2 * 2;
      setHover(HR, new THREE.Vector3(c.x + 0.01, BOARD_Y + 0.02, front + 0.02), PTR.down ? 'grab' : 'hover', 0.0);
      HL.visible = PTR.down ? 1 : 0; HL.pose = 'grab'; HL.target.set(c.x - 0.05, BOARD_Y + 0.02, front + 0.02);
      if (this.prog >= 1 && !this.busy) { this.busy = true; G.rec.shapeQ = 1; toast('くるくる巻けた！'); AUD.success(); HL.visible = 0; setTimeout(() => { if (G.stage === 'shape') { this.busy = false; this.next(); } }, 500); }
      return;
    }
    if (!this.busy) setHover(HR, q, 'hover', 0.06);
  },
  up(p) {
    const g = this.g; this.g = null;
    if (this.kind === 'cut' && g) {
      drawCutLine(null);
      const a = pointOnBoard(g.sx, g.sy, 0.01), b = pointOnBoard(p.x, p.y, 0.01);
      if (a && b && a.distanceTo(b) > 0.06) {
        this.cuts++; AUD.knife(); const tri0 = DG.P.tri, tri1 = Math.min(1, this.cuts * 0.5);
        emit((a.x + b.x) / 2, BOARD_Y + 0.01, (a.z + b.z) / 2, 6, 'flour', 0.05);
        tween(0.35, t => { DG.P.tri = lerp(tri0, tri1, t); });
        if (this.cuts >= 2) { toast('三角形になった！'); setTimeout(() => { if (G.stage === 'shape') this.next(); }, 500); }
      } else toast('生地の上を長めになぞろう');
    }
    if (this.kind === 'round') HR.pose = 'hover';
  },
  async butter() {
    const gen = G.gen; setActs([]); const bs = PROPS.butterSlab, c = doughWorld();
    bs.visible = true; bs.scale.setScalar(1); bs.position.set(c.x, BOARD_Y + 0.08, c.z); bs.rotation.y = Math.PI / 4;
    await tween(0.45, t => { bs.position.y = lerp(BOARD_Y + 0.08, BOARD_Y + DG.P.th + 0.003, t * t); });
    AUD.thump(); if (!alive(gen)) return; await wait(0.3); if (alive(gen)) this.next();
  },
  async fold(n) {
    const gen = G.gen; setActs([]); const bs = PROPS.butterSlab; const W0 = DG.P.W, th0 = DG.P.th;
    AUD.squish(1);
    await tween(0.6, t => { DG.P.W = lerp(W0, W0 / 2.6, t); DG.P.th = lerp(th0, th0 * 2.4, t); if (bs.visible) bs.scale.set(Math.max(0.01, 1 - t), 1, 1); });
    bs.visible = false; DG.st.layers = n; G.rec.layers = n; toast(`${n} 層になった`); AUD.pop();
    if (alive(gen)) this.next();
  },
  async curve() {
    const gen = G.gen; setActs([]); const T0 = DG.P.Th; HL.visible = 0; AUD.squish(0.6);
    await tween(0.6, t => { DG.P.Th = lerp(T0, 2.15, t); });
    toast('三日月クロワッサン！'); AUD.success(); if (alive(gen)) this.next();
  },
  async toPan() {
    const gen = G.gen; setActs([]); const pan = PROPS.pan, c = doughWorld();
    // the pan slides to the centre while the log hops in
    const pp = pan.position.clone(), to = BOARD_C.clone();
    await tween(0.5, t => { pan.position.lerpVectors(pp, to, t); });
    if (!alive(gen)) return;
    const lp = new THREE.Vector3(to.x, BOARD_Y + 0.003, to.z);
    await arc(DG.grp, lp, 0.1, 0.55, 0);
    if (!alive(gen)) return;
    placeDough(pan, 0, 0.003, 0); DG.grp.rotation.set(0, 0, 0);
    setShape('loaf', breadParams(Object.assign({}, G.rec, { proof: 0, spring: 0 })));
    AUD.thump(); await tween(0.5, t => { DG.morph = t; });
    if (alive(gen)) this.next();
  },
  update(dt) {
    if (this.kind === 'pin' && PROPS.pin.parent === scene) {
      const c = doughWorld(), pin = PROPS.pin;
      const y = BOARD_Y + lerp(0.045, DG.P.th + 0.002, smooth(0, 1, this.prog)) + 0.022 * 0.9;
      pin.position.set(c.x, y, this.pinZ); pin.rotation.set(this.pinA, 0, 0);
      HR.target.set(c.x + 0.11, y + 0.012, this.pinZ + 0.004); HL.target.set(c.x - 0.11, y + 0.012, this.pinZ + 0.004); HR.pose = HL.pose = 'pin';
    }
  },
  exit() { this.pinOff(); detachTool(PROPS.knife, PROPS.knifeHome); drawCutLine(null); PROPS.butterSlab.visible = false; },
};
// ---------------- 6. proof ----------------
ST.proof = {
  async enter(gen) {
    setStep(6); view('boardLow', 2.4); this.min = 0; this.busy = true; DG.elMul = 1; handsOff();
    if (G.type !== 'shokupan') {
      const tr = PROPS.tray; tr.visible = true; tr.position.set(BOARD_C.x, BOARD_Y + 0.12, BOARD_C.z - 0.01); tr.rotation.set(0, 0, 0);
      const c = doughWorld(); DG.grp.position.y += 0.0;
      await tween(0.5, t => { tr.position.y = lerp(BOARD_Y + 0.12, BOARD_Y, t * t); DG.grp.position.y = lerp(c.y, c.y + 0.06, smooth(0, 0.5, t)); });
      if (!alive(gen)) return;
      const to = new THREE.Vector3(BOARD_C.x, BOARD_Y + 0.0075, BOARD_C.z - 0.01);
      await arc(DG.grp, to, 0.03, 0.4); placeDough(tr, 0, 0.0075, 0);
      AUD.thump();
    }
    // freeze the shaped dough into the live bread shape
    const base = G.type === 'croissant' ? { Th: DG.P.Th || 2.15 } : {};
    this.base = base; setShape(G.type === 'croissant' ? 'croissant' : G.type === 'roll' ? 'roll' : 'loaf', breadParams(G.rec, base));
    await tween(0.3, t => { DG.morph = t; });
    if (!alive(gen)) return;
    this.busy = false;
    setHint('長押しで時間を進めて、生地をふくらませよう', '指で押して、ゆっくり戻ったら食べごろ');
    setActs([{ id: 'wait', label: '長押しで待つ', icon: '⏳', cls: 'hold hl', hold: on => { G.hold = on; } }, { id: 'poke', label: '指で押してみる', icon: '👉', on: () => this.poke() }, { id: 'next', label: 'オーブンへ', icon: '→', on: () => go('prep') }]);
    this.meter();
  },
  meter() { setMeter('発酵', G.rec.proof / 1.6, [0.85 / 1.6, 1.2 / 1.6], Math.round(this.min) + '分'); },
  down(p) { const h = hitDough(p.x, p.y); if (h && !this.busy) this.poke(h.point); },
  move(p) { if (this.busy) return; const q = pointOnBoard(p.x, p.y, 0.02); if (q) { HR.visible = 1; setHover(HR, q, 'point', 0.07); } },
  poke(pt) {
    const gen = G.gen;
    if (!pt) { const c = doughWorld(); pt = new THREE.Vector3(c.x + 0.01, doughTopY(), c.z + 0.005); }
    const p = G.rec.proof;
    DG.elMul = p < 0.7 ? 2.4 : p < 1.25 ? 0.22 : 0.02;
    HR.visible = 1; HR.pose = 'point'; HR.target.copy(pt).add(new THREE.Vector3(0, -0.004, 0));
    doughPress(pt, 0.007, 0.007, 0.2); AUD.squish(0.5);
    toast(p < 0.7 ? 'すぐ戻る…まだ早い' : p < 1.25 ? 'ゆっくり戻る。ちょうどいい！' : '戻らない…発酵しすぎかも', 2000);
    setTimeout(() => { if (alive(gen)) { HR.target.y += 0.05; HR.pose = 'hover'; } }, 450);
    setTimeout(() => { if (alive(gen)) DG.elMul = 1; }, 4500);
  },
  key(t) { G.hold = t === 'keydown'; },
  update(dt) {
    if (this.busy) return;
    if (G.hold) {
      const before = this.min; this.min += dt * 13; G.rec.proof = this.min / 50; G.rec.pmin = this.min;
      if (Math.floor(before / 5) !== Math.floor(this.min / 5)) AUD.tickTock();
      Object.assign(DG.P, breadParams(G.rec, this.base)); this.meter();
      DG.st.flour = Math.max(0.03, DG.st.flour - dt * 0.02);
      if (G.rec.proof > 1.32 && !this.warned) { this.warned = 1; toast('ふくらみすぎ注意！'); }
    }
  },
  exit() { DG.elMul = 1; G.hold = false; },
};
// ---------------- 7. prep (wash / score / temperature) -> into the oven ----------------
let ovTemp = 200;
function setTemp(t) { ovTemp = clamp(Math.round(t / 5) * 5, 150, 250); $('tempV').innerHTML = ovTemp + '<small>℃</small>'; $('dialI').style.transform = `rotate(${(ovTemp - 200) / 50 * 135}deg)`; if (G.rec) G.rec.temp = ovTemp; }
(() => {
  const ticks = $('ticks'); let s = '';
  for (let t = 150; t <= 250; t += 10) { const a = ((t - 200) / 50 * 135 - 90) * Math.PI / 180, r0 = t % 50 === 0 ? 52 : 55; s += `<line x1="${62 + Math.cos(a) * r0}" y1="${62 + Math.sin(a) * r0}" x2="${62 + Math.cos(a) * 60}" y2="${62 + Math.sin(a) * 60}" stroke="rgba(255,240,220,.7)" stroke-width="${t % 50 === 0 ? 2 : 1}"/>`; }
  ticks.innerHTML = s;
  const d = $('dial'); let drag = null;
  const ang = e => { const r = d.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
  d.addEventListener('pointerdown', e => { d.setPointerCapture(e.pointerId); drag = { a: ang(e), t: ovTemp }; AUD.unlock(); });
  d.addEventListener('pointermove', e => { if (!drag) return; let da = ang(e) - drag.a; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; drag.a = ang(e); drag.t += da / (135 * Math.PI / 180) * 50; const o = ovTemp; setTemp(drag.t); if (o !== ovTemp) AUD.tickTock(); });
  d.addEventListener('pointerup', () => drag = null); d.addEventListener('pointercancel', () => drag = null);
  d.addEventListener('wheel', e => { e.preventDefault(); setTemp(ovTemp + (e.deltaY < 0 ? 5 : -5)); }, { passive: false });
})();
ST.prep = {
  enter() {
    setStep(7); view('boardLow', 2.4); this.tool = null; this.g = null; handsOff();
    setTemp(G.rec.temp || BREADS[G.type].temp);
    $('ovp').classList.add('on'); $('clockL').textContent = 'おすすめ'; $('clock').textContent = BREADS[G.type].temp + '℃';
    const tools = [{ id: 'brush', label: 'ハケで塗る', icon: '🖌️', on: () => this.pick('brush') }];
    if (G.type === 'roll') tools.push({ id: 'blade', label: '切りこみ', icon: '🔪', on: () => this.pick('blade') });
    tools.push({ id: 'go', label: 'オーブンに入れる', icon: '🔥', cls: 'hl', on: () => this.toOven() });
    setActs(tools);
    setHint(G.type === 'roll' ? 'ハケで卵を塗ったり、ナイフで切りこみを入れたりしよう' : G.type === 'croissant' ? 'ハケで卵を塗ると、つやつやに焼ける' : 'ハケで卵を塗ると、つやのある焼き色に', '右のダイヤルで温度を決めて、オーブンへ');
  },
  pick(t) {
    this.tool = this.tool === t ? null : t;
    for (const k of ['brush', 'blade']) if (ACT[k]) ACT[k].classList.toggle('sel', this.tool === k);
    detachTool(PROPS.brush, PROPS.brushHome); PROPS.brush.rotation.set(0, PROPS.brushHome.r, 0); detachTool(PROPS.knife, PROPS.knifeHome);
    if (this.tool === 'brush') { attachTool(PROPS.brush, HR, [0, -0.004, 0.02], [0.3, 0, 0]); HR.visible = 1; HR.pose = 'hold'; setHint('パンの上をドラッグして、卵を塗ろう'); }
    else if (this.tool === 'blade') { attachTool(PROPS.knife, HR, [0, -0.005, 0.01], [0, 0, 0]); HR.visible = 1; HR.pose = 'hold'; setHint('パンの上をなぞって、切りこみを入れよう', '十字にすると、ぱかっと開く'); }
    else HR.visible = 0;
  },
  down(p) { if (!this.tool) return; this.g = { sx: p.x, sy: p.y }; },
  move(p) {
    if (!this.tool) return;
    const h = hitDough(p.x, p.y), q = h ? h.point : pointOnBoard(p.x, p.y, 0.04);
    if (q) setHover(HR, q, 'hold', this.tool === 'brush' ? 0.018 : 0.012);
    if (!PTR.down || !this.g) return;
    if (this.tool === 'brush' && h) { if (doughPaint(h.point, 0.016, 'wash', 0.22)) { if (Math.random() < 0.2) AUD.stir(); } }
    if (this.tool === 'blade') drawCutLine({ x: this.g.sx, y: this.g.sy }, { x: p.x, y: p.y });
  },
  up(p) {
    const g = this.g; this.g = null; if (!g) return;
    if (this.tool === 'blade') {
      drawCutLine(null);
      const y = doughTopY() - 0.006, a = hitPlaneY(g.sx, g.sy, y), b = hitPlaneY(p.x, p.y, y);
      if (a && b && a.distanceTo(b) > 0.02) {
        doughScoreLine(a, b, 0.0032); AUD.knife();
        G.rec.scores.push([toLocal(a).toArray(), toLocal(b).toArray()].map(v => v.map(x => +x.toFixed(4))));
      }
    }
  },
  async toOven() {
    const gen = G.gen; this.pick(null); setActs([]); setHint(null); $('ovp').classList.remove('on');
    // wash coverage
    let n = 0, w = 0; const nrm = DG.geo.attributes.normal.array; for (let k = 0; k < GN; k++) if (nrm[k * 3 + 1] > 0.3) { n++; w += DG.wash[k]; }
    G.rec.wash = n ? w / n : 0;
    const box = G.type === 'shokupan' ? PROPS.pan : PROPS.tray;
    ovenView(); await wait(0.5); if (!alive(gen)) return;
    AUD.door(true); setOvenHeat(0.55);
    await tween(0.6, t => { OVEN.door.rotation.x = 1.45 * t; });
    if (!alive(gen)) return;
    // carry the tray / pan in
    const p0 = box.getWorldPosition(new THREE.Vector3()), q0 = box.getWorldQuaternion(new THREE.Quaternion());
    const p2 = OVEN.inside.getWorldPosition(new THREE.Vector3()), q2 = OVEN.inside.getWorldQuaternion(new THREE.Quaternion());
    const front = new THREE.Vector3(0, 0, 0.36).applyQuaternion(q2).add(p2); front.y = p2.y + 0.02;
    HR.visible = 1; HL.visible = 1; HR.pose = HL.pose = 'grab';
    await tween(1.1, t => {
      const a = smooth(0, 0.65, t), b = smooth(0.6, 1, t);
      const mid = p0.clone().lerp(front, a); mid.y += Math.sin(Math.PI * a) * 0.08; box.position.copy(mid.lerp(p2, b)); box.quaternion.copy(q0.clone().slerp(q2, a));
      const e = new THREE.Vector3(0.13, 0.02, 0).applyQuaternion(box.quaternion); HR.target.copy(box.position).add(e); HL.target.copy(box.position).sub(e);
    });
    if (!alive(gen)) return;
    OVEN.inside.attach(box); handsOff();
    await wait(0.2); AUD.door(false);
    await tween(0.5, t => { OVEN.door.rotation.x = 1.45 * (1 - t); });
    if (alive(gen)) go('bake');
  },
  exit() { this.pick(null); },
};
// ---------------- 8. bake ----------------
ST.bake = {
  enter() {
    setStep(8); ovenView(); this.min = 0; this.said = {}; G.hold = false; AUD.oven(true);
    $('ovp').classList.add('on'); $('clockL').textContent = '焼き時間';
    const B = BREADS[G.type];
    setHint('オーブンの中を見守ろう', `目安：${B.temp}℃ で ${B.bakeMin} 分くらい。好きなときに取り出せる`);
    setActs([{ id: 'ff', label: '長押しで早送り', icon: '⏩', cls: 'hold', hold: on => { G.hold = on; } }, { id: 'out', label: '取り出す', icon: '🧤', cls: 'hl', on: () => go('remove') }]);
    enableAct('out', false);
    this.base = ST.proof.base || {};
  },
  key(t) { G.hold = t === 'keydown'; },
  update(dt) {
    const B = BREADS[G.type], R = G.rec, T = ovTemp;
    const rate = (G.hold ? 9 : 1.9) * dt; // game minutes
    this.min += rate; R.min = this.min; R.temp = T;
    setOvenHeat(clamp(0.55 + (T - 150) / 200 + Math.sin(performance.now() * 0.004) * 0.03));
    R.bake += rate / B.bakeMin * Math.exp((T - B.temp) / 28);
    R.done += rate / B.doneMin * Math.pow(T / B.temp, 1.5);
    const over = smooth(1.3, 1.9, R.proof), sMax = B.sprMax * (0.55 + 0.45 * smooth(0.4, 1.0, Math.min(R.proof, 1.2))) * (1 - 0.5 * over) * smooth(145, 205, T);
    R.spring = sMax * smooth(0, 8, this.min);
    DG.st.bake = R.bake; DG.st.open = R.spring; DG.st.flour = Math.max(0, DG.st.flour - rate * 0.01);
    Object.assign(DG.P, breadParams(R, this.base));
    const m = Math.floor(this.min), s = Math.floor((this.min - m) * 60);
    $('clock').textContent = m + ':' + String(s).padStart(2, '0');
    if (this.min > 3) enableAct('out', true);
    const top = doughWorld(); top.y = doughTopY();
    if (this.min < 9 && Math.random() < 0.25 * (G.hold ? 2 : 1)) emit(top.x, top.y, top.z, 1, 'steam', 0.03);
    if (R.bake > 1.55 && Math.random() < 0.3) emit(top.x, top.y, top.z, 1, 'smoke', 0.04);
    if (Math.random() < 0.08) AUD.crackle();
    const say = (k, c, msg) => { if (c && !this.said[k]) { this.said[k] = 1; toast(msg, 2200); if (k === 'gold') AUD.ding(); } };
    say('rise', R.spring > 0.5 * sMax && this.min > 3, 'ぐんぐんふくらんでる！');
    say('col', R.bake > 0.55, 'うっすら色づいてきた');
    say('gold', R.bake > 0.95 && R.done > 0.9, 'きつね色！取り出しどき');
    say('dark', R.bake > 1.35, 'こんがり…そろそろ');
    say('burn', R.bake > 1.7, '焦げてる！早く出して！');
  },
  exit() { G.hold = false; },
};
// ---------------- 9. remove ----------------
ST.remove = {
  async enter(gen) {
    setStep(9); $('ovp').classList.add('on'); AUD.oven(false); AUD.door(true); setHint('あつあつのパンを取り出そう');
    const box = G.type === 'shokupan' ? PROPS.pan : PROPS.tray;
    await tween(0.6, t => { OVEN.door.rotation.x = 1.45 * t; setOvenHeat(0.6 * (1 - t)); });
    if (!alive(gen)) return;
    const top = doughWorld(); for (let i = 0; i < 20; i++) emit(top.x, top.y + 0.02, top.z, 1, 'steam', 0.06);
    const p0 = box.getWorldPosition(new THREE.Vector3()), q0 = box.getWorldQuaternion(new THREE.Quaternion());
    const front = new THREE.Vector3(0, 0, 0.36).applyQuaternion(q0).add(p0); front.y += 0.03;
    const dest = new THREE.Vector3(BOARD_C.x + 0.0, BOARD_Y, BOARD_C.z), q2 = new THREE.Quaternion();
    scene.attach(box); HR.visible = 1; HL.visible = 1; HR.pose = HL.pose = 'grab';
    view('board', 2.2);
    await tween(1.2, t => {
      const a = smooth(0, 0.4, t), b = smooth(0.35, 1, t);
      const pp = p0.clone().lerp(front, a).lerp(dest, b); pp.y += Math.sin(Math.PI * b) * 0.1; box.position.copy(pp); box.quaternion.copy(q0.clone().slerp(q2, b));
      const e = new THREE.Vector3(0.13, 0.025, 0).applyQuaternion(box.quaternion); HR.target.copy(box.position).add(e); HL.target.copy(box.position).sub(e);
    });
    if (!alive(gen)) return;
    AUD.thump(); handsOff();
    AUD.door(false); tween(0.5, t => { OVEN.door.rotation.x = 1.45 * (1 - t); });
    await wait(0.3);
    // lift the bread off the tray / tip it out of the pan onto the board
    const bw = doughWorld(); scene.attach(DG.grp);
    if (G.type === 'shokupan') {
      const pan = PROPS.pan, pp = pan.position.clone();
      await tween(0.7, t => { pan.rotation.z = -0.5 * Math.sin(Math.PI * t); pan.position.y = pp.y + 0.05 * Math.sin(Math.PI * t); DG.grp.position.y = bw.y + 0.11 * smooth(0, 0.5, t); DG.grp.position.x = bw.x + 0.0; });
      if (!alive(gen)) return;
      await tween(0.6, t => { pan.position.x = pp.x + 0.5 * t; pan.position.z = pp.z - 0.3 * t; DG.grp.position.y = lerp(bw.y + 0.11, BOARD_Y, smooth(0, 1, t)); });
      pan.visible = false;
    } else {
      const tr = PROPS.tray, tp = tr.position.clone();
      await tween(0.5, t => { DG.grp.position.y = bw.y + 0.08 * Math.sin(Math.PI * 0.5 * t); });
      await tween(0.6, t => { tr.position.x = tp.x + 0.5 * t; tr.position.z = tp.z - 0.35 * t; DG.grp.position.y = lerp(bw.y + 0.08, BOARD_Y, smooth(0, 1, t)); });
      tr.visible = false;
    }
    if (!alive(gen)) return;
    AUD.thump(); AUD.crunch();
    this.steamT = 6;
    go('inspect');
  },
};
// ---------------- 10. inspect & cut ----------------
const CUT = { halves: null, planeL: null };
function cutCam() { const n = CUT.n, o = CAM.orbit; o.center = CUT.o.clone().addScaledVector(CUT.e1, CUT.w * 0.28); o.center.y = ST.inspect.center.y * 0.8; o.yawT = Math.atan2(n.x, n.z); while (o.yawT - o.yaw > Math.PI) o.yawT -= TAU; while (o.yawT - o.yaw < -Math.PI) o.yawT += TAU; o.pitchT = 0.38; o.distT = Math.max(0.17, (CUT.w + ST.inspect.size) * 1.5); }
function makeBreadMat() {
  const m = buildDoughMaterial(), su = DG.mesh.material.userData.u, u = m.userData.u;
  for (const k in su) { if (su[k].value && su[k].value.isColor) u[k].value.copy(su[k].value); else u[k].value = su[k].value; }
  m.normalMap = DG.mesh.material.normalMap; m.normalScale = DG.mesh.material.normalScale.clone(); m.clearcoat = DG.mesh.material.clearcoat; m.clipShadows = true;
  return m;
}
function clearCut() {
  if (!CUT.halves) return;
  for (const h of CUT.halves) { scene.remove(h.grp); h.cap && h.cap.geometry.dispose(); h.shell.material.dispose(); }
  CUT.geo && CUT.geo.dispose(); CUT.halves = null; DG.mesh.visible = true;
}
function doCut(aW, bW) {
  clearCut();
  DG.mesh.updateMatrixWorld();
  const mw = DG.mesh.matrixWorld, inv = mw.clone().invert();
  const aL = aW.clone().applyMatrix4(inv), bL = bW.clone().applyMatrix4(inv), upL = aW.clone().add(new THREE.Vector3(0, 1, 0)).applyMatrix4(inv).sub(aL).normalize();
  const nL = bL.clone().sub(aL).cross(upL).normalize(), dL = nL.dot(aL);
  const geo = DG.geo.clone(); CUT.geo = geo;
  const sec = sectionSegments(geo, nL, dL);
  if (sec.segs.length < 12) { toast('パンの上をまっすぐなぞってね'); CUT.geo.dispose(); CUT.geo = null; return false; }
  let s0 = 1e9, s1 = -1e9, sc = 0; for (let i = 0; i < sec.segs.length; i += 2) { s0 = Math.min(s0, sec.segs[i]); s1 = Math.max(s1, sec.segs[i]); }
  sc = (s0 + s1) / 2;
  const cp = crumbParams(G.rec), capM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: cp.under > 0.3 ? 0.6 : 0.92, normalMap: crumbNormal(G.type), normalScale: new THREE.Vector2(0.22, 0.22) });
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(); mw.decompose(pos, quat, scl);
  const nW = nL.clone().applyQuaternion(quat).normalize(), e1W = sec.e1.clone().applyQuaternion(quat).normalize();
  const oW = sec.o.clone().add(sec.e1.clone().multiplyScalar(sc)).applyMatrix4(mw); oW.y = BOARD_Y;
  const width = (s1 - s0) * scl.x;
  CUT.halves = [];
  for (const side of [1, -1]) {
    // side +1 keeps the -n half (cap faces +n); side -1 keeps the +n half (cap faces -n)
    const piv = new THREE.Group(); piv.position.copy(oW); scene.add(piv);
    const grp = new THREE.Group(); grp.position.copy(pos).sub(oW); grp.quaternion.copy(quat); grp.scale.copy(scl); piv.add(grp);
    const shell = new THREE.Mesh(geo, makeBreadMat()); shell.castShadow = shell.receiveShadow = true; grp.add(shell);
    const pl = side > 0 ? new THREE.Plane(nL.clone().negate(), dL) : new THREE.Plane(nL.clone(), -dL);
    shell.material.clippingPlanes = [new THREE.Plane()];
    const cg = buildCap(sec, cp, side); let cap = null;
    if (cg) { cap = new THREE.Mesh(cg, capM); cap.castShadow = cap.receiveShadow = true; grp.add(cap); }
    CUT.halves.push({ grp: piv, inner: grp, shell, cap, pl, side });
  }
  CUT.o = oW; CUT.n = nW; CUT.e1 = e1W; CUT.w = width; CUT.open = 0;
  DG.mesh.visible = false; CUT.nW = nW;
  AUD.crunch(); AUD.knife();
  for (let i = 0; i < 16; i++) emit(lerp(aW.x, bW.x, Math.random()), aW.y, lerp(aW.z, bW.z, Math.random()), 1, 'flour', 0.01);
  return true;
}
function updCut(dt) {
  if (!CUT.halves) return;
  CUT.open = damp(CUT.open, 1, 2.6, dt);
  const t = CUT.open, gap = CUT.w * 0.56 + 0.012;
  for (const h of CUT.halves) {
    // the +n half turns round and lies beside the other one, so both cut faces look the same way
    if (h.side < 0) { h.grp.rotation.y = Math.PI * smooth(0, 0.85, t); h.grp.position.copy(CUT.o).addScaledVector(CUT.e1, gap * smooth(0.1, 1, t)).addScaledVector(CUT.n, 0.004 * t); }
    else { h.grp.position.copy(CUT.o).addScaledVector(CUT.e1, -gap * 0.08 * t).addScaledVector(CUT.n, -0.002 * t); }
    h.grp.updateMatrixWorld(true);
    h.shell.material.clippingPlanes[0].copy(h.pl).applyMatrix4(h.shell.matrixWorld);
  }
}
ST.inspect = {
  enter(gen) {
    setStep(10); $('ovp').classList.remove('on'); handsOff(); this.mode = 'rotate'; this.g = null;
    DG.mesh.updateMatrixWorld(); DG.geo.computeBoundingBox();
    const bb = DG.geo.boundingBox.clone().applyMatrix4(DG.mesh.matrixWorld), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
    this.center = c; this.size = Math.max(sz.x, sz.z, sz.y);
    CAM.orbit = { center: c.clone(), yaw: 0.35, yawT: 0.35, pitch: 0.55, pitchT: 0.5, dist: 0.5, distT: Math.max(0.2, this.size * 2.3), min: Math.max(0.07, this.size * 0.7), max: 0.7 };
    if (!G.rec.date) { G.rec.date = Date.now(); G.rec.id = G.rec.date; this.saved = false; }
    const J = judge(G.rec); this.J = J; this.showRes(J);
    setHint('ドラッグで回して、ホイール／ピンチで近づいて眺めよう', 'ナイフで切ると、中の気泡や層が見える');
    this.acts();
    if (!this.saved && !G.fromCol) setTimeout(() => { if (alive(gen)) this.save(); }, 1800);
    G.fromCol = false; this.steam = ST.remove.steamT || 0; ST.remove.steamT = 0;
    if (J.stars === 3 && this.steam) setTimeout(() => AUD.success(), 400);
  },
  acts() {
    const L = [];
    if (!CUT.halves) L.push({ id: 'cut', label: 'ナイフで切る', icon: '🔪', cls: 'hl', on: () => this.cutMode() });
    else L.push({ id: 'undo', label: 'もとにもどす', icon: '↺', on: () => { clearCut(); this.acts(); CAM.orbit.pitchT = 0.5; CAM.orbit.center.copy(this.center); } });
    L.push({ id: 'again', label: 'もう一度焼く', icon: '🍞', on: () => go('pick') });
    setActs(L);
  },
  showRes(J) {
    const B = BREADS[G.rec.type], R = G.rec, el = $('res');
    el.innerHTML = `<h4>${B.name}</h4><div class="jn">${B.jp}</div><div class="st">${'★'.repeat(J.stars)}${'☆'.repeat(3 - J.stars)}</div>
      <ul><li><b>焼き色</b>${J.col}</li><li><b>ふくらみ</b>${J.vol}</li><li><b>中身</b>${J.crumb}</li><li><b>焼き</b>${R.temp}℃・${Math.round(R.min)}分</li>${R.type === 'croissant' ? `<li><b>層</b>${R.layers} 層</li>` : ''}</ul><p>${J.note}</p>`;
    el.classList.add('on'); el.classList.remove('min');
  },
  cutMode() {
    this.mode = 'cut'; setActs([{ label: 'やめる', on: () => { this.mode = 'rotate'; this.acts(); CAM.orbit.pitchT = 0.5; detachTool(PROPS.knife, PROPS.knifeHome); HR.visible = 0; } }]);
    CAM.orbit.pitchT = 1.2; CAM.orbit.distT = Math.max(0.22, this.size * 2.6); $('res').classList.add('min');
    setHint('パンの上をなぞって、ナイフで切ろう', 'はしからはしまで、まっすぐドラッグ');
    attachTool(PROPS.knife, HR, [0, -0.005, 0.01], [0, 0, 0]); HR.visible = 1; HR.pose = 'hold';
  },
  down(p) { this.g = { sx: p.x, sy: p.y, yaw: CAM.orbit.yawT, pitch: CAM.orbit.pitchT }; },
  move(p, dx, dy) {
    if (this.mode === 'cut') {
      const q = hitPlaneY(p.x, p.y, this.center.y); if (q) setHover(HR, q, 'hold', 0.03 + this.size * 0.3);
      if (PTR.down && this.g) drawCutLine({ x: this.g.sx, y: this.g.sy }, { x: p.x, y: p.y });
      return;
    }
    if (!PTR.down || !this.g) return;
    CAM.orbit.yawT -= dx * 0.008; CAM.orbit.pitchT = clamp(CAM.orbit.pitchT + dy * 0.006, 0.05, 1.45);
  },
  up(p) {
    const g = this.g; this.g = null; if (!g || this.mode !== 'cut') return;
    drawCutLine(null);
    const a = hitPlaneY(g.sx, g.sy, this.center.y), b = hitPlaneY(p.x, p.y, this.center.y);
    if (!a || !b || a.distanceTo(b) < this.size * 0.5) { toast('パンをまたぐように、長めになぞろう'); return; }
    // extend the line well past the bread
    const d = b.clone().sub(a).normalize(); a.addScaledVector(d, -0.3); b.addScaledVector(d, 0.3);
    if (doCut(a, b)) {
      this.mode = 'rotate'; detachTool(PROPS.knife, PROPS.knifeHome); HR.visible = 0;
      cutCam();
      setHint('断面を見てみよう', '気泡や層のようすで、こね・発酵・焼きの出来がわかる');
      this.acts(); $('res').classList.remove('min');
    }
  },
  update(dt) {
    updCut(dt);
    if (this.steam > 0) { this.steam -= dt; if (Math.random() < 0.5) { const c = this.center; emit(c.x + (Math.random() - 0.5) * this.size * 0.5, c.y + this.size * 0.3, c.z + (Math.random() - 0.5) * this.size * 0.5, 1, 'steam', 0.02); } if (Math.random() < 0.06) AUD.crackle(); }
  },
  save() {
    if (this.saved) return; this.saved = true;
    const R = G.rec, J = this.J;
    let thumb = '';
    try {
      render(); const src = renderer.domElement, c = mkCanvas(240, 180), x = c.getContext('2d');
      const sw = src.width, sh = src.height, k = Math.min(sw / 240, sh / 180) * 0.75, w = 240 * k, h = 180 * k;
      x.drawImage(src, (sw - w) / 2, (sh - h) / 2, w, h, 0, 0, 240, 180); thumb = c.toDataURL('image/jpeg', 0.78);
    } catch (e) { }
    const col = loadCol(); col.unshift(Object.assign({}, R, { stars: J.stars, thumb }));
    while (col.length > 36) col.pop();
    try { localStorage.setItem(CKEY, JSON.stringify(col)); } catch (e) { try { col.forEach((c, i) => { if (i > 10) c.thumb = ''; }); localStorage.setItem(CKEY, JSON.stringify(col)); } catch (e2) { } }
    toast('コレクションに追加しました');
  },
  exit() { clearCut(); CAM.orbit = null; detachTool(PROPS.knife, PROPS.knifeHome); $('res').classList.remove('on'); },
};
// ---------------- collection ----------------
function loadCol() { try { return JSON.parse(localStorage.getItem(CKEY) || '[]'); } catch (e) { return []; } }
function openCol() {
  const col = loadCol(), grid = $('colGrid');
  grid.innerHTML = col.length ? '' : '<div class="empty">まだパンがありません。焼いたパンはここに並びます。</div>';
  col.forEach((r, i) => {
    const B = BREADS[r.type], d = new Date(r.date), b = document.createElement('button'); b.type = 'button'; b.className = 'cc';
    b.innerHTML = `<div class="im" style="background-image:url(${r.thumb || ''})"></div><div class="t"><b>${B.jp}</b><span class="st">${'★'.repeat(r.stars || 1)}</span> ${r.temp}℃・${Math.round(r.min)}分<br>${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</div>`;
    b.addEventListener('click', () => { $('col').classList.remove('on'); viewFromCol(r); });
    grid.appendChild(b);
  });
  $('col').classList.add('on');
}
function viewFromCol(r) {
  $('pick').classList.remove('on');
  if (G.cur && G.cur.exit) G.cur.exit();
  resetProps(); clearCut();
  G.type = r.type; G.rec = Object.assign(newRec(r.type), r); G.fromCol = true;
  resetDoughState(r.type); DG.grp.visible = true;
  placeDough(scene, BOARD_C.x, BOARD_Y, BOARD_C.z);
  Object.assign(DG.st, { gluten: r.gluten, rough: 0, flour: 0.02, bake: r.bake, open: r.spring, layers: r.layers, wet: 0 });
  shapeNow(r.type === 'croissant' ? 'croissant' : r.type === 'roll' ? 'roll' : 'loaf', breadParams(G.rec, r.type === 'croissant' ? { Th: 2.15 } : {}));
  updDough(0.016); DG.mesh.updateMatrixWorld();
  const nrm = DG.geo.attributes.normal.array; if (r.wash) for (let k = 0; k < GN; k++) if (nrm[k * 3 + 1] > 0.2) DG.wash[k] = Math.min(1, r.wash * 1.2);
  for (const [a, b] of r.scores || []) { const A = DG.mesh.localToWorld(new THREE.Vector3(...a)), Bp = DG.mesh.localToWorld(new THREE.Vector3(...b)); doughScoreLine(A, Bp, 0.0032); }
  updDough(0.016);
  G.stage = 'inspect'; G.cur = ST.inspect; G.gen++; setActs([]); setMeter(null); $('ovp').classList.remove('on');
  ST.inspect.saved = true; ST.inspect.enter(G.gen);
}
