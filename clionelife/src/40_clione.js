/* ================= クリオネ一匹ぶん：形の組み立て・色の個体差・表情・しぐさの動き ================= */
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const tone = (name, head, body, tail, core, top, wing) => ({ name, head: hex(head), body: hex(body), tail: hex(tail), core: hex(core), coreTop: hex(top), wing: hex(wing), col: hex(core) });
const COLORS = {
  sakura:  tone('さくら',   '#fbe9f4', '#e3e4fc', '#cfdcfb', '#ff747e', '#ffb47c', '#d6e5ff'),
  milk:    tone('ミルク',   '#fdf4f8', '#eaeefe', '#d6e6fd', '#ff8486', '#ffbe96', '#e0eeff'),
  peach:   tone('ピーチ',   '#ffece4', '#f4e2f2', '#dcdcf8', '#ff7a66', '#ffb272', '#e4e6ff'),
  strawb:  tone('いちご',   '#fde2f0', '#ecdcfa', '#d4d8fa', '#f9507a', '#ff8a92', '#dcdfff'),
  sora:    tone('そら',     '#eef2ff', '#d6e6ff', '#c0dcff', '#ff7690', '#ffaaa0', '#cce6ff'),
  fuji:    tone('ふじ',     '#f4eaff', '#e2dcfe', '#d0d4fc', '#ee68a8', '#ff98b0', '#e0dcff'),
};
/* 性格 act:よく泳ぐ soc:仲間が好き slp:ねぼすけ cur:こっちを見る。art は原画の [u, v(首の下), 距離, 向き] */
const DEFS = [
  { name: 'ましろ',   c: 'sakura', size: 1.00, wide: 1.00, wing: 1.00, p: [1.0, 1.1, .6, 1.6], art: [1105, 448, 6.0, -.30], note: 'こっちを見るのが好き' },
  { name: 'ゆきみ',   c: 'sakura', size: .93,  wide: 1.02, wing: .97,  p: [1.1, 1.0, 1.2, 1.0], art: [425, 737, 9.0, .28], note: 'のんびりや' },
  { name: 'ぽぷら',   c: 'milk',   size: .91,  wide: .98,  wing: 1.02, p: [1.2, 1.4, .8, .9],  art: [570, 482, 13.6, .25], note: 'だれかのそばが好き' },
  { name: 'ことり',   c: 'sakura', size: .90,  wide: 1.00, wing: 1.05, p: [1.6, .9, .6, 1.0],  art: [802, 672, 16.6, -.20], note: 'はばたきが速い' },
  { name: 'そらら',   c: 'sora',   size: .92,  wide: .97,  wing: 1.04, p: [1.4, 1.0, .8, .9],  art: [1378, 168, 11.8, -.30], note: '上のほうが好き' },
  { name: 'もも',     c: 'peach',  size: .84,  wide: 1.03, wing: .95,  p: [.8, 1.4, 1.1, .8],  art: [1492, 590, 12.2, -.25], note: 'おっとりさん' },
  { name: 'すみれ',   c: 'fuji',   size: .96,  wide: .97,  wing: 1.06, p: [.8, 1.0, 1.4, .8],  note: 'ゆっくり回るのがくせ' },
  { name: 'いちご',   c: 'strawb', size: .84,  wide: 1.00, wing: 1.00, p: [1.6, 1.3, .6, 1.2], note: 'くっつきたがり' },
  { name: 'しずく',   c: 'milk',   size: 1.08, wide: 1.05, wing: .92,  p: [.5, 1.2, 1.9, .7],  note: 'いちばんのふっくら' },
  { name: 'あんず',   c: 'peach',  size: .82,  wide: 1.00, wing: 1.12, p: [1.5, 1.1, .7, 1.1], note: '泳ぎがじょうず' },
  { name: 'ラムネ',   c: 'sora',   size: .80,  wide: .95,  wing: 1.08, p: [1.2, .9, 1.0, 1.3],  note: '泡を追いかける' },
  { name: 'こはく',   c: 'peach',  size: .95,  wide: 1.01, wing: 1.02, p: [1.1, 1.5, .9, 1.0], note: 'まねっこ上手' },
];
const MSCALE = .80;                  // 原画の大きさに合わせる倍率
const G = {};                        // 全員で共有する網目
function buildClioneShared() {
  const b = surfaceNets(bodySDF, [-.86, -1.58, -.66], [.86, 1.48, .70], LITE ? .046 : .034);
  G.body = makeGeo(b.pos, b.idx, b.nrm); G.body.boundingSphere = new THREE.Sphere(V3(), 1.9);
  const w = wingShape();
  G.wing = makeGeo(w.pos, w.idx, w.nrm, { ws: [w.ws, 2] }); G.wing.boundingSphere = new THREE.Sphere(V3(), 2.2);
  G.eyeBall = new THREE.SphereGeometry(1, 28, 20);
  G.arc = new THREE.TorusGeometry(1, .19, 8, 20, Math.PI);
  G.eyes = [-1, 1].map(s => { const x = s * .325, y = .555; let z = 1.2; while (z > 0 && bodySDF(x, y, z) > 0) z -= .003; return { s, p: V3(x, y, z), n: grad(bodySDF, x, y, z, .02) }; });
}
const _v = V3(), _z = V3(0, 0, 1);
function deformPoint(out, p, a) {
  const u = a.U; out.copy(p);
  const j = u.uJig.value, sq = u.uSquash.value;
  out.x *= 1 + j.x * .08 * Math.sin(j.y - out.y * 3.4) + sq * .5;
  out.z *= 1 + j.x * .07 * Math.sin(j.y * 1.13 - out.y * 2.9 + 1.4) + sq * .5;
  out.y *= 1 + j.x * .045 * Math.sin(j.y * 1.21 + out.x * 2.6) - sq + u.uPulse.value * .025;
  return out;
}
/* すける物は、まず奥行きだけを書き、次に色を一番手前の面にだけ塗る */
const clear = (vs, fs, uni, o = {}) => mat(vs, fs, uni, { transparent: true, ...o });
class Clione {
  constructor(def, i) {
    this.def = def; this.i = i; this.col = COLORS[def.c];
    this.size = def.size * MSCALE; this.radius = .86 * this.size * def.wide;
    this.pos = V3(); this.vel = V3(); this.yaw = 0; this.pitch = 0; this.roll = 0;
    this.group = new THREE.Group(); this.group.rotation.order = 'YXZ'; scene.add(this.group);
    this.anim = { amp: .34, spd: 1.6, lift: .06, sweep: -.1, closed: 0, glow: 0, tail: .10 };
    this.want = { ...this.anim };
    this.ph = rand(6.28); this.jig = 0; this.jigPh = rand(6.28); this.squash = 0; this.squashV = 0; this.tailPh = rand(6.28);
    this.blinkT = rand(1, 6); this.blink = 0; this.flash = 0; this.fade = 1;
    const C = this.col;
    this.U = {
      uPulse: { value: 0 }, uTail: { value: .1 }, uTailPh: { value: 0 }, uSquash: { value: 0 }, uJig: { value: V3() }, uPuff: { value: 0 },
      uHead: { value: V3(...C.head) }, uBodyCol: { value: V3(...C.body) }, uTailCol: { value: V3(...C.tail) }, uCore: { value: V3(...C.core) }, uCoreTop: { value: V3(...C.coreTop) },
      uCamL: { value: V3(0, 0, 9) }, uSeed: { value: def.size * 37 + i * 3.1 }, uGlow: { value: 0 }, uFade: { value: 1 }, uMsaaK: { value: 1 },
    };
    const W = side => ({
      uFlap: { value: 0 }, uFlapPh: { value: 0 }, uAmp: { value: .3 }, uSweep: { value: -.1 }, uSide: { value: side }, uSquash: this.U.uSquash,
      uRoot: { value: V3(...WING.root) }, uWingCol: { value: V3(...C.wing) }, uCoreTop: this.U.uCoreTop, uSeed: { value: def.size * 11 + i + side * 7 }, uFade: this.U.uFade, uPull: { value: 0 }, uOver: { value: 0 },
    });
    const pre = (vs, uni, side) => clear(vs, DEPTH_FRAG, uni, { colorWrite: false, side, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });   // 色の回が、必ず通るように少し奥へ
    const fuzzU = k => ({ ...this.U, uPuff: { value: k } });
    this.parts = [];                                   // [網目, 体か羽か, 重ね順]
    const add = (geo, m, group, order) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; this.group.add(o); this.parts.push({ o, group, order }); return o; };
    add(G.body, pre(BODY_VERT, this.U, THREE.FrontSide), 'body', 0);
    add(G.body, clear(BODY_VERT, BODY_FRAG, this.U, { depthWrite: false }), 'body', 1);
    this.fuzz = [.020, .040].map((k, n) => add(G.body, clear(BODY_VERT, FUZZ_FRAG, fuzzU(k), { depthWrite: false }), 'body', 2 + n));
    this.seam = [];
    this.wings = [1, -1].map(side => {
      const u = W(side), ds = THREE.DoubleSide;
      add(G.wing, pre(WING_VERT, u, ds), 'wing', 0);
      add(G.wing, clear(WING_VERT, WING_FRAG, u, { depthWrite: false, side: ds }), 'wing', 1);
      const over = { ...u, uPull: { value: .24 }, uOver: { value: 1 } };
      this.seam.push({ o: add(G.wing, clear(WING_VERT, WING_FRAG, over, { depthWrite: false, side: THREE.FrontSide }), 'seam', 4), u: over });
      return u;
    });
    this.eyes = G.eyes.map(E => {
      const g = new THREE.Group();
      const ball = new THREE.Mesh(G.eyeBall, eyeMat); ball.scale.set(.097, .108, .066);
      const lid = new THREE.Mesh(G.arc, lineMat); lid.scale.set(.088, .056, .1); lid.rotation.z = Math.PI - E.s * .06; lid.position.set(0, .015, .045); lid.visible = false;
      g.add(ball, lid); this.group.add(g);
      return { g, ball, lid, E };
    });
  }
  setVisible(v) { this.group.visible = v; this.on = v; }
  setFade(v) { this.fade = v; this.U.uFade.value = v; for (const e of this.eyes) e.g.visible = v > .6; }
  poke(k = .7) { this.jig = Math.min(1.4, this.jig + k); this.flash = Math.min(1, this.flash + k * .8); }
  /* 奥の子から順に描く。羽と体は、こちらから見て奥にあるほうを先に */
  order(rank, msaa) {
    this.group.updateMatrixWorld();
    const c = this.U.uCamL.value.copy(camera.position); this.group.worldToLocal(c);
    const front = c.z > -.3, base = 10 + rank * 12;
    for (const p of this.parts) p.o.renderOrder = base + p.order + (p.group === 'seam' || (p.group === 'body') === front ? 6 : 0);
    const px = this.size * 2.8 * U.uPx.value / Math.max(.5, camera.position.distanceTo(this.pos));
    for (const f of this.fuzz) f.visible = px > 90 && this.fade > .6;
    const k = smooth(.25, .75, c.z / Math.max(1e-4, c.length()));          // 正面から見るときだけ
    for (const m of this.seam) { m.u.uOver.value = Math.max(k, 1e-3); m.o.visible = px > 60 && k > .01; }
  }
  update(dt, t) {
    const a = this.anim, w = this.want;
    for (const k in a) a[k] = damp(a[k], w[k], k === 'closed' ? 7 : 2.4, dt);
    this.ph += dt * a.spd * 3.1;
    this.tailPh += dt * (1.2 + a.spd * .8);
    this.jig *= Math.exp(-1.5 * dt); this.jigPh += dt * 13; this.flash *= Math.exp(-1.1 * dt);
    this.squashV += (-this.squash * 90 - this.squashV * 7) * dt; this.squash += this.squashV * dt; this.squash = clamp(this.squash, -.14, .14);
    const u = this.U, beat = Math.sin(this.ph - .5), heart = Math.pow(Math.max(0, Math.sin(t * 2.1 + this.i * 1.3)), 6);
    u.uPulse.value = beat * a.amp * .5 + Math.sin(t * 1.3 + this.i) * .12;
    u.uTail.value = a.tail; u.uTailPh.value = this.tailPh; u.uSquash.value = this.squash;
    u.uJig.value.set(this.jig, this.jigPh, 0);
    u.uGlow.value = Math.max(a.glow * (.6 + .4 * Math.sin(t * 3 + this.i)), this.flash) + heart * .25;
    const level = -clamp(wrapA(this.roll), -.8, .8) * .55;                 // 体がかたむいても、羽は少し水平に近く
    for (const wg of this.wings) {
      wg.uFlap.value = a.lift + level * wg.uSide.value + this.jig * .15 * Math.sin(this.jigPh);
      wg.uFlapPh.value = this.ph; wg.uAmp.value = a.amp; wg.uSweep.value = a.sweep;
    }
    const sx = this.size * this.def.wide;
    this.group.scale.set(sx, this.size, sx);
    this.group.position.copy(this.pos);
    this.group.position.y += -beat * a.amp * .035 * this.size;           // はばたくたびに、ふわっと上下
    this.group.rotation.set(this.pitch, this.yaw, this.roll);
    this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = rand(2.2, 7); this.blink = .16; }
    this.blink = Math.max(0, this.blink - dt);
    const open = clamp(1 - a.closed, 0, 1) * (this.blink > 0 ? Math.abs(this.blink - .08) / .08 : 1);
    for (const e of this.eyes) {
      deformPoint(_v, e.E.p, this);
      e.g.position.copy(_v).addScaledVector(e.E.n, .018);
      e.g.quaternion.setFromUnitVectors(_z, e.E.n);
      const shut = open < .25;
      e.ball.visible = !shut; e.lid.visible = shut; e.ball.scale.y = .108 * Math.max(.2, open);
    }
    for (const e of this.eyes) e.ball.scale.x = .097 * this.def.wide ** -.5;
  }
}
/* 画面に出ている子を、奥から順に並べる */
const _ord = [];
function orderAll(list, msaa) {
  _ord.length = 0; for (const m of list) if (m.on) { m.camDist = camera.position.distanceTo(m.pos); _ord.push(m); }
  _ord.sort((a, b) => b.camDist - a.camDist);
  _ord.forEach((m, i) => m.order(i, msaa));
}
