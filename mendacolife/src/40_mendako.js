/* ================= メンダコ一匹ぶん：形の組み立て・色と体型の個体差・表情・しぐさの動き ================= */
const COLORS = {
  baby:     { name: 'ベビーピンク',   col: [.915, .610, .668], cream: [.985, .895, .888] },
  salmon:   { name: 'サーモンピンク', col: [.955, .555, .550], cream: [1.0, .855, .835] },
  milk:     { name: 'ミルキーホワイト', col: [.905, .815, .875], cream: [.985, .935, .950] },
  lavender: { name: 'ラベンダー',     col: [.745, .610, .875], cream: [.930, .880, .980] },
  coral:    { name: 'コーラル',       col: [.925, .455, .525], cream: [1.0, .815, .815] },
  peach:    { name: 'ピーチ',         col: [.975, .690, .620], cream: [1.0, .900, .850] },
};
/* 性格 act:よく泳ぐ soc:仲間が好き slp:ねぼすけ cur:こっちを見る。art は原画の [u, v, 距離, 向き] */
const DEFS = [
  { name: 'ももた',   c: 'baby',     size: .96, round: 1.00, wide: 1.00, arm: 1.00, ear: 1.00, p: [1.0, 1.1, .6, 1.6], art: [1092, 500, 5.95, -.30], note: 'こっちを見るのが好き' },
  { name: 'ねむ',     c: 'baby',     size: 1.0,  round: .94,  wide: 1.05, arm: .97,  ear: .96,  p: [.5, .9, 2.4, .6],  art: [345, 776, 8.3, .50], sleep: true, note: 'すぐねむくなる' },
  { name: 'しらたま', c: 'milk',     size: .98,  round: 1.06, wide: .98,  arm: .93,  ear: .94,  p: [.8, 1.6, 1.0, 1.0], art: [592, 470, 14.6, .42], note: 'だれかのそばが好き' },
  { name: 'こぺ',     c: 'salmon',   size: .72,  round: .96,  wide: 1.02, arm: 1.10, ear: 1.14, p: [1.7, .9, .7, 1.0],  art: [738, 658, 16.0, .25], note: 'ちいさくて元気' },
  { name: 'ぴーち',   c: 'peach',    size: .80,  round: 1.02, wide: .96,  arm: 1.04, ear: 1.08, p: [1.4, 1.0, .8, .9],  art: [1496, 226, 11.6, -.45], note: 'おさんぽが好き' },
  { name: 'さくら',   c: 'baby',     size: .93,  round: 1.08, wide: .97,  arm: .90,  ear: .90,  p: [1.0, 1.4, 1.1, .8], art: [1508, 662, 11.4, -.35], note: 'おっとりさん' },
  { name: 'ふじ',     c: 'lavender', size: 1.04, round: .97,  wide: 1.03, arm: 1.06, ear: 1.05, p: [.8, 1.0, 1.4, .8],  note: 'ゆっくり回るのがくせ' },
  { name: 'こはる',   c: 'coral',    size: .86,  round: 1.04, wide: 1.00, arm: 1.00, ear: 1.10, p: [1.6, 1.3, .6, 1.2], note: 'くっつきたがり' },
  { name: 'だいふく', c: 'milk',     size: 1.10, round: .92,  wide: 1.08, arm: .88,  ear: .86,  p: [.5, 1.2, 1.9, .7],  note: 'いちばんのもちもち' },
  { name: 'あんず',   c: 'peach',    size: .84,  round: 1.00, wide: 1.00, arm: 1.12, ear: 1.02, p: [1.5, 1.1, .7, 1.1], note: '泳ぎがじょうず' },
  { name: 'すみれ',   c: 'lavender', size: .88,  round: 1.07, wide: .95,  arm: .95,  ear: 1.16, p: [.9, .9, 1.0, 1.3],  note: '大きなおみみ' },
  { name: 'いちご',   c: 'coral',    size: .96,  round: 1.01, wide: 1.02, arm: 1.02, ear: .98,  p: [1.1, 1.5, .9, 1.0], note: 'まねっこ上手' },
];
const FUR = .046, MSCALE = .83;       // MSCALE は原画の大きさに合わせる倍率
const G = {};                        // 全員で共有する網目
const LOD_SHELLS = LITE ? [12, 8, 6, 3] : [18, 12, 8, 4];
function geomOf(m) {
  const g = makeGeo(m.pos, m.idx, m.nrm, { arm: [m.arm, 3], cream: [m.cream, 1], kind: [m.kind, 1] });
  g.boundingSphere = new THREE.Sphere(V3(), 1.9);
  return g;
}
function instanced(base, n) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  g.instanceCount = n + 1; g.boundingSphere = base.boundingSphere;
  return g;
}
function hairGeo(samples, stride) {
  const P = [], N = [], A = [], C = [], K = [], S = [], I = [], SEG = 3;
  for (let s = 0; s < samples.length; s += stride) {
    const h = samples[s], base = P.length / 3;
    for (let i = 0; i < SEG; i++) for (const side of [-1, 1]) {
      P.push(...h.p); N.push(...h.n); A.push(...h.arm); C.push(h.cream); K.push(0); S.push(i / (SEG - 1), side * stride ** .5, h.rnd[0], h.rnd[1]);
    }
    for (let i = 0; i < SEG - 1; i++) { const a = base + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = makeGeo(P, I, N, { arm: [A, 3], cream: [C, 1], kind: [K, 1], sd: [S, 4] });
  g.boundingSphere = new THREE.Sphere(V3(), 1.9);
  return g;
}
function surfZ(x, y) { let z = 1.6; while (z > 0 && bodySDF(x, y, z) > 0) z -= .004; return z; }
function buildMendakoShared() {
  const { body, ear } = buildShapes();
  const b = geomOf(body), e = geomOf(ear);
  G.body = LOD_SHELLS.map(n => instanced(b, n));
  G.ear = LOD_SHELLS.map(n => instanced(e, n));
  const bs = scatter(body, LITE ? 6500 : 13000, 7), es = scatter(ear, LITE ? 420 : 850, 8);
  G.bodyHair = [hairGeo(bs, 1), hairGeo(bs, 3)];
  G.earHair = [hairGeo(es, 1), hairGeo(es, 3)];
  G.eyeBall = new THREE.SphereGeometry(1, 24, 18);
  G.arc = new THREE.TorusGeometry(1, .19, 8, 20, Math.PI);
  G.dot = new THREE.SphereGeometry(1, 8, 6);
  G.eyes = [-1, 1].map(s => { const x = s * .352, y = .085, z = surfZ(x, y); return { s, p: V3(x, y, z), n: grad(bodySDF, x, y, z, .02) }; });
  G.ears = [-1, 1].map(s => {
    const d = V3(s * .70, .645, -.05).normalize(); let t = 1.6; while (bodySDF(d.x * t, d.y * t, d.z * t) > 0) t -= .004;
    return { s, p: d.multiplyScalar(t - .03) };
  });
  G.mouthZ = surfZ(0, -.07);
}
/* 頂点の式と同じ動きを、目や耳のつけ根にも当てる */
function deformPoint(out, p, a) {
  const U0 = a.U;
  out.copy(p);
  const pl = U0.uPulse.value;
  const k = 1 + pl * smooth(.1, .7, p.y) * .045; out.x *= k; out.z *= k; out.y += pl * smooth(-.2, .6, p.y) * .06;
  const tk = U0.uTuck.value; out.x *= 1 + tk * .07; out.z *= 1 + tk * .07; out.y *= 1 - tk * .08;
  const j = U0.uJig.value;
  out.x *= 1 + j.x * .075 * Math.sin(j.y - out.y * 3.4) + j.z * .5;
  out.z *= 1 + j.x * .065 * Math.sin(j.y * 1.13 - out.y * 2.9 + 1.4) + j.z * .5;
  out.y *= 1 + j.x * .05 * Math.sin(j.y * 1.21 + out.x * 2.6) - j.z;
  return out;
}
const _v = V3(), _z = V3(0, 0, 1);
/* 泳ぎの1拍（0〜1）：はじめの2割ですっと縮み、3割で戻り、残りの半分は休んで滑る */
const beatAt = ph => { const x = ((ph / 6.2831853) % 1 + 1) % 1; return x < .2 ? smooth(0, .2, x) : 1 - smooth(.2, .52, x); };
/* 進む勢い：縮むとぐっと出て、休むあいだも少しずつ滑る（1拍の平均は約 .89） */
const thrustAt = ph => { const x = ((ph / 6.2831853) % 1 + 1) % 1; return x < .2 ? .486 + 1.214 * smooth(0, .2, x) : .4 + 1.3 * Math.exp(-(x - .2) * 3.4); };
class Mendako {
  constructor(def, i) {
    this.def = def; this.i = i; this.col = COLORS[def.c];
    this.size = def.size * MSCALE; this.radius = .98 * this.size * def.wide;
    this.pos = V3(); this.vel = V3(); this.yaw = 0; this.pitch = 0; this.roll = 0;
    this.group = new THREE.Group(); this.group.rotation.order = 'YXZ'; scene.add(this.group);
    /* 見た目の動き（目あての値へ、なめらかに近づける） */
    this.anim = { amp: .03, spd: 1.6, lift: 0, out: 0, tuck: 0, pulse: 0, closed: 0, flap: 1 };
    this.want = { amp: .03, spd: 1.6, lift: 0, out: 0, tuck: 0, pulse: 0, closed: 0, flap: 1 };
    this.ph = rand(6.28); this.jig = 0; this.jigPh = rand(6.28); this.squash = 0; this.squashV = 0; this.twist = 0; this.prevYaw = 0;
    this.blinkT = rand(1, 6); this.blink = 0; this.earPh = rand(6.28); this.lod = 0;
    const own = () => ({
      uArmAmp: { value: .03 }, uArmPh: { value: 0 }, uArmLift: { value: 0 }, uArmOut: { value: 0 }, uArmLen: { value: def.arm }, uTuck: { value: 0 }, uTwist: { value: 0 }, uPulse: { value: 0 }, uBeat: { value: V3() },
      uJig: { value: V3() }, uFur: { value: FUR }, uShells: { value: 12 }, uTime2: U.uTime, uSeed: { value: def.size * 37 + i * 3.1 }, uWidth: { value: .0034 }, uHair: { value: 0 }, uFade: { value: 1 },
      uCol: { value: V3(...this.col.col) }, uCreamCol: { value: V3(...this.col.cream) },
    });
    this.U = own(); this.EU = own(); this.EU.uArmLen.value = 1; this.EU.uSeed.value += 11;
    const bm = furMaterial(this.U, false), em = furMaterial(this.EU, false), bh = furMaterial(this.U, true), eh = furMaterial(this.EU, true);
    this.mats = [bm, em, bh, eh];
    this.body = new THREE.Mesh(G.body[0], bm); this.hair = new THREE.Mesh(G.bodyHair[0], bh);
    this.group.add(this.body, this.hair);
    this.ears = G.ears.map(E => {
      const g = new THREE.Group(), m = new THREE.Mesh(G.ear[0], em), h = new THREE.Mesh(G.earHair[0], eh);
      g.add(m, h); g.scale.setScalar(def.ear * 1.07); this.group.add(g);
      return { g, m, h, s: E.s, p: E.p };
    });
    this.eyes = G.eyes.map(E => {
      const g = new THREE.Group();
      const ball = new THREE.Mesh(G.eyeBall, eyeMat); ball.scale.set(.103, .110, .072);
      const lid = new THREE.Mesh(G.arc, lineMat); lid.scale.set(.084, .056, .1); lid.rotation.z = Math.PI - E.s * .06; lid.position.set(0, .012, .030); lid.visible = false;
      g.add(ball, lid); this.group.add(g);
      return { g, ball, lid, E };
    });
    this.mouth = new THREE.Group();
    for (const s of [-1, 1]) { const a = new THREE.Mesh(G.arc, lineMat); a.scale.set(.030, .028, .05); a.rotation.z = Math.PI; a.position.x = s * .030; this.mouth.add(a); }
    this.group.add(this.mouth); this.mouth.visible = false;
  }
  setVisible(v) { this.group.visible = v; this.on = v; }
  setFade(v) { this.fade = v; this.U.uFade.value = this.EU.uFade.value = v; for (const e of this.eyes) e.g.visible = v > .6; if (v <= .6) this.mouth.visible = false; }
  poke(k = .7) { this.jig = Math.min(1.4, this.jig + k); }
  /* 画面上の大きさで、毛の層と本数を切りかえる */
  detail(msaa) {
    const d = camera.position.distanceTo(this.pos), px = this.size * 2 * U.uPx.value / Math.max(.5, d);
    const lod = px > 330 ? 0 : px > 150 ? 1 : px > 70 ? 2 : 3;
    this.lod = lod; this.camDist = d;
    this.body.geometry = G.body[lod]; this.U.uShells.value = this.EU.uShells.value = LOD_SHELLS[lod];
    for (const e of this.ears) e.m.geometry = G.ear[lod];
    const hair = msaa && lod < 3, hl = lod === 0 ? 0 : 1;
    this.hair.visible = hair; this.hair.geometry = G.bodyHair[hl];
    for (const e of this.ears) { e.h.visible = hair; e.h.geometry = G.earHair[hl]; }
    this.U.uWidth.value = this.EU.uWidth.value = Math.max(.0031, .55 / (U.uPx.value / d) / this.size);
    for (const m of this.mats) m.alphaToCoverage = msaa;
  }
  update(dt, t) {
    const a = this.anim, w = this.want;
    for (const k in a) a[k] = damp(a[k], w[k], k === 'closed' ? 7 : 2.4, dt);
    this.ph += dt * a.spd * 2.1;
    this.jig *= Math.exp(-1.5 * dt); this.jigPh += dt * 13;
    /* つぶれたら、ばねで戻る */
    this.squashV += (-this.squash * 90 - this.squashV * 7) * dt; this.squash += this.squashV * dt; this.squash = clamp(this.squash, -.14, .14);
    const dy = wrapA(this.yaw - this.prevYaw) / Math.max(dt, 1e-3); this.prevYaw = this.yaw;
    this.twist = damp(this.twist, clamp(-dy * .32, -.55, .55), 3, dt);
    const U0 = this.U;
    U0.uArmPh.value = this.ph; U0.uArmAmp.value = a.amp; U0.uArmLift.value = a.lift; U0.uArmOut.value = a.out; U0.uTuck.value = a.tuck; U0.uTwist.value = this.twist;
    const breath = Math.sin(t * 1.3 + this.i) * .045 * (1 - a.tuck * .6);       // 呼吸のようなふくらみ
    U0.uPulse.value = a.pulse * (beatAt(this.ph) * 1.7 - .6) + breath;
    U0.uBeat.value.set(this.ph % 6.2831853, a.pulse, breath);
    U0.uJig.value.set(this.jig, this.jigPh, this.squash);
    this.EU.uJig.value.set(this.jig * .5, this.jigPh + 1, 0); this.EU.uArmPh.value = this.ph;

    const sx = this.size * this.def.wide, sy = this.size * this.def.round;
    this.group.scale.set(sx, sy, sx);
    this.group.position.copy(this.pos);
    this.group.rotation.set(this.pitch, this.yaw, this.roll);
    /* 耳のようなヒレ：波打つように動く */
    this.earPh += dt * (1.7 + a.flap * 1.5 + a.pulse * 2);
    for (const e of this.ears) {
      deformPoint(_v, e.p, this); e.g.position.copy(_v);
      const f = Math.sin(this.earPh - (e.s > 0 ? .5 : 0)) * (.10 + .15 * a.flap) * (1 - a.closed * .7);
      e.g.rotation.set(-.10 + Math.sin(this.earPh * .7 + e.s) * .12 * a.flap - a.tuck * .25, e.s * .12, -e.s * (.73 + f + a.tuck * .28 + a.closed * .12));
    }
    /* まばたきと、閉じた目 */
    this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = rand(2.2, 7); this.blink = .16; }
    this.blink = Math.max(0, this.blink - dt);
    const open = clamp(1 - a.closed, 0, 1) * (this.blink > 0 ? Math.abs(this.blink - .08) / .08 : 1);
    for (const e of this.eyes) {
      deformPoint(_v, e.E.p, this);
      e.g.position.copy(_v).addScaledVector(e.E.n, .016);
      e.g.quaternion.setFromUnitVectors(_z, e.E.n);
      const shut = open < .25;
      e.ball.visible = !shut; e.lid.visible = shut; e.ball.scale.y = .110 * Math.max(.2, open);
      e.lid.position.z = FUR * .9;
    }
    this.mouth.visible = a.closed > .75 && !(this.fade <= .6);
    if (this.mouth.visible) { _v.set(0, -.07, G.mouthZ); deformPoint(this.mouth.position, _v, this); this.mouth.position.z += FUR * .95; }
  }
}
