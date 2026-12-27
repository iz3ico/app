/* ================= クラゲ一匹ぶん：組み立て・色と体型の個体差・表情・ぷわぷわの動き ================= */
const COLORS = {
  baby:     { name: 'さくらいろ', col: [.985, .820, .890] },
  peach:    { name: 'ももいろ',   col: [.995, .830, .825] },
  milk:     { name: 'ミルクいろ', col: [.945, .870, .945] },
  lavender: { name: 'すみれいろ', col: [.860, .775, .985] },
  coral:    { name: 'コーラル',   col: [.995, .700, .770] },
  soda:     { name: 'ソーダいろ', col: [.775, .885, .995] },
};
/* 性格 act:よく泳ぐ soc:仲間が好き slp:ねぼすけ cur:こっちを見る。art は原画の [u, v, 距離, 向き, かたむき] */
const DEFS = [
  { name: 'ぷるる',   c: 'baby',     size: .82,  p: [1.0, 1.1, .5, 1.7], art: [1696, 662, 5.8, -.29, .21],  arm: .91, note: 'こっちを見るのが好き' },
  { name: 'すやら',   c: 'baby',     size: .53,  p: [.5, .9, 2.4, .6],   art: [664, 1092, 7.6, .05, -.34],  arm: .86, sleep: true, note: 'すぐねむくなる' },
  { name: 'ふわり',   c: 'baby',     size: .55,  p: [1.2, 1.4, .8, 1.0], art: [2196, 285, 9.6, -.16, .34],  arm: .95, note: '高いところが好き' },
  { name: 'ぽわ',     c: 'baby',     size: .55,  p: [1.3, 1.0, .8, .9],  art: [934, 688, 10.8, .20, -.28],  arm: 1.02, note: 'おさんぽが好き' },
  { name: 'こもも',   c: 'baby',     size: .55,  p: [1.0, 1.5, .9, 1.0], art: [2345, 872, 10.1, -.10, -.14], arm: 1.00, note: 'くっつきたがり' },
  { name: 'まるる',   c: 'baby',     size: .50,  p: [.8, 1.6, 1.0, 1.0], art: [515, 815, 12.6, .10, -.18],  arm: .96, note: 'だれかのそばが好き' },
  { name: 'ゆらら',   c: 'baby',     size: .48,  p: [1.6, .9, .7, 1.0],  art: [1197, 1008, 12.4, -.05, .06], arm: 1.05, note: 'ちいさくて元気' },
  { name: 'しずく',   c: 'milk',     size: .40,  p: [1.0, 1.0, 1.1, .8], art: [436, 622, 20, .5, -.1],      arm: 1.00, note: 'とおくが好き' },
  { name: 'あわ',     c: 'milk',     size: .28,  p: [1.4, 1.1, .7, 1.0], art: [1420, 1252, 13.0, -.4, .08], arm: .95, note: 'いちばんのおちびさん' },
  { name: 'みるく',   c: 'peach',    size: .62,  p: [.9, 1.2, 1.3, 1.0], arm: 1.04, note: 'おっとりさん' },
  { name: 'すみれ',   c: 'lavender', size: .56,  p: [.9, .9, 1.0, 1.4],  arm: 1.08, note: 'くるくるが得意' },
  { name: 'らむね',   c: 'soda',     size: .50,  p: [1.5, 1.1, .7, 1.1], arm: .98, note: '泳ぎがじょうず' },
];
const MSCALE = 1;
const G = {};                        // 全員で共有する網目
const EYE_X = .360, EYE_Y = -.035;
function buildJellyShared() {
  G.inner = outward(latheGeo(P_INNER, LITE ? 48 : 80));
  G.outer = outward(latheGeo(P_OUTER, LITE ? 64 : 112, (r, y, a) => {
    const k = smooth(-.20, -.50, y);                          // すそは、ゆるい波
    return [r * (1 + Math.sin(a * 14) * .016 * k), y + Math.sin(a * 14 + 1.57) * .018 * k];
  }));
  G.frill = [outward(frillGeo(.50, -.415, .715, -.645, 15, .052, 0)), outward(frillGeo(.36, -.470, .535, -.715, 11, .050, 1.7))];
  /* 口腕4本。正面から見て、左右に広がる */
  const arms = [
    { a: -.62, len: 1.02, wid: .150, out: .26, curl: -.14 }, { a: .34, len: 1.22, wid: .168, out: .14, curl: .12 },
    { a: 1.28, len: 1.00, wid: .145, out: .34, curl: .20 }, { a: 2.75, len: .95, wid: .140, out: .20, curl: -.10 },
    { a: -1.75, len: .90, wid: .100, out: .24, curl: -.05 },
  ];
  G.arms = mergeGeo(arms.flatMap((s, i) => armPieces(s, 21 + i * 7)).map(smoothNormals));
  G.tent = mergeGeo([
    { x: -.56, z: .22, dx: -.36, len: 1.00 }, { x: .60, z: .10, dx: .62, len: .70 },
    { x: -.40, z: -.40, dx: -.34, len: .56 }, { x: .43, z: -.38, dx: .36, len: .60 },
  ].map((s, i) => smoothNormals(tentacleGeo(s, 51 + i * 5))));
  for (const g of [G.inner, G.outer, ...G.frill, G.arms, G.tent]) g.boundingSphere = new THREE.Sphere(V3(0, -.4, 0), 2.4);
  G.eyeBall = new THREE.SphereGeometry(1, 28, 20);
  G.arc = new THREE.TorusGeometry(1, .17, 8, 24, Math.PI);
  G.eyes = [-1, 1].map(s => {
    const x = s * EYE_X, y = EYE_Y, z = innerZ(x, y);
    return { s, p: V3(x, y, z), n: V3(x * .9, .05, z / (ZS * ZS)).normalize() };
  });
}
/* 頂点の式と同じ動きを、目のつけ根にも当てる */
function deformPoint(out, p, a) {
  const U0 = a.U; out.copy(p);
  const pl = U0.uPulse.value, low = smooth(.55, -.50, out.y), k = 1 - pl * .150 * low + pl * .030 * (1 - low);
  out.x *= k; out.z *= k; out.y *= 1 + pl * .085;
  const j = U0.uJig.value;
  out.x *= 1 + j.x * .070 * Math.sin(j.y - out.y * 3.4) + j.z * .5;
  out.z *= 1 + j.x * .062 * Math.sin(j.y * 1.13 - out.y * 2.9 + 1.4) + j.z * .5;
  out.y *= 1 + j.x * .045 * Math.sin(j.y * 1.21 + out.x * 2.6) - j.z;
  return out;
}
const _v = V3(), _z = V3(0, 0, 1), _qi = new THREE.Quaternion(), _tr = V3(), _dn = V3();
/* 泳ぎの1拍（0〜1）：はじめの2割ですっと縮み、3割で戻り、残りの半分は休んで滑る */
const beatAt = ph => { const x = ((ph / 6.2831853) % 1 + 1) % 1; return x < .2 ? smooth(0, .2, x) : 1 - smooth(.2, .52, x); };
/* 進む勢い：縮むとぐっと出て、休むあいだも少しずつ滑る（1拍の平均は約 .89） */
const thrustAt = ph => { const x = ((ph / 6.2831853) % 1 + 1) % 1; return x < .2 ? .486 + 1.214 * smooth(0, .2, x) : .4 + 1.3 * Math.exp(-(x - .2) * 3.4); };
class Jelly {
  constructor(def, i) {
    this.def = def; this.i = i; this.col = COLORS[def.c];
    this.size = def.size * MSCALE; this.radius = 1.02 * this.size;
    this.pos = V3(); this.vel = V3(); this.yaw = 0; this.pitch = 0; this.roll = 0;
    this.group = new THREE.Group(); this.group.rotation.order = 'YXZ'; scene.add(this.group);
    /* 見た目の動き（目あての値へ、なめらかに近づける） */
    this.anim = { amp: .03, spd: 1.6, tuck: 0, pulse: 0, closed: 0, flap: 1 };
    this.want = { amp: .03, spd: 1.6, tuck: 0, pulse: 0, closed: 0, flap: 1 };
    this.ph = rand(6.28); this.wavePh = rand(6.28); this.jig = 0; this.jigPh = rand(6.28); this.squash = 0; this.squashV = 0;
    this.blinkT = rand(1, 6); this.blink = 0; this.trail = V3(); this.calm = 1;
    this.U = {
      uPulse: { value: 0 }, uBeat: { value: V3() }, uPh: { value: 0 }, uTuck: { value: 0 }, uWave: { value: 1 }, uFade: { value: 1 }, uSeed: { value: i * 3.17 },
      uJig: { value: V3() }, uTrail: { value: V3() }, uCol: { value: V3(...this.col.col) },
    };
    const inner = new THREE.Mesh(G.inner, jellyMat(INNER_FRAG, this.U, null, { side: THREE.FrontSide }));
    const frill = G.frill.map(g => new THREE.Mesh(g, jellyMat(SOFT_FRAG, this.U, 'FRILL', softOpts)));
    const arms = new THREE.Mesh(G.arms, jellyMat(SOFT_FRAG, this.U, 'LIMB', softOpts));
    const tent = new THREE.Mesh(G.tent, jellyMat(SOFT_FRAG, this.U, 'LIMB', { ...softOpts, side: THREE.FrontSide }));
    arms.scale.y = def.arm; tent.scale.y = def.arm; arms.position.y = tent.position.y = .50 * (def.arm - 1);
    const outer = new THREE.Mesh(G.outer, jellyMat(OUTER_FRAG, this.U, null, { ...softOpts, side: THREE.FrontSide }));
    this.layers = [[arms, 1], [tent, 2], [frill[1], 3], [frill[0], 4], [outer, 5]];
    this.group.add(inner, ...this.layers.map(l => l[0]));
    this.eyes = G.eyes.map(E => {
      const g = new THREE.Group();
      const ball = new THREE.Mesh(G.eyeBall, eyeMat); ball.scale.set(.092, .101, .062);
      const lid = new THREE.Mesh(G.arc, lineMat); lid.scale.set(.093, .058, .09); lid.rotation.z = Math.PI - E.s * .05; lid.position.set(0, .010, .016); lid.visible = false;
      g.add(ball, lid); this.group.add(g);
      return { g, ball, lid, E };
    });
  }
  setVisible(v) { this.group.visible = v; this.on = v; }
  setFade(v) { this.fade = v; this.U.uFade.value = v; for (const e of this.eyes) e.g.visible = v > .6; }
  poke(k = .7) { this.jig = Math.min(1.4, this.jig + k); }
  /* 透きとおる部分は、遠いクラゲから順に描く */
  order(rank) { for (const [m, n] of this.layers) m.renderOrder = rank * 8 + n; }
  update(dt, t) {
    const a = this.anim, w = this.want;
    for (const k in a) a[k] = damp(a[k], w[k], k === 'closed' ? 7 : 2.4, dt);
    this.ph += dt * a.spd * 2.1; this.wavePh += dt * (.9 + a.spd * .55);
    this.jig *= Math.exp(-1.5 * dt); this.jigPh += dt * 13;
    this.squashV += (-this.squash * 90 - this.squashV * 7) * dt; this.squash += this.squashV * dt; this.squash = clamp(this.squash, -.14, .14);
    const U0 = this.U;
    const breath = Math.sin(t * 1.5 + this.i * 1.3) * .14 * (1 - a.tuck * .7) * this.calm, amp = a.pulse * this.calm;
    U0.uPulse.value = amp * (beatAt(this.ph) * 1.7 - .6) + breath;          // 開いた形で休む
    U0.uBeat.value.set(this.ph % 6.2831853, amp, breath);                    // 口腕は、この拍を遅れて追う
    U0.uPh.value = this.wavePh * 1.6; U0.uWave.value = (.45 + a.amp * 7 + a.flap * .15) * (1 - a.tuck * .75) * this.calm;
    U0.uTuck.value = a.tuck;
    U0.uJig.value.set(this.jig, this.jigPh, this.squash);
    this.group.scale.setScalar(this.size);
    this.group.position.copy(this.pos);
    this.group.rotation.set(this.pitch, this.yaw, this.roll);
    /* なびき：進む向きと反対へ流れ、かたむいても口腕は下へたれる */
    _qi.copy(this.group.quaternion).invert();
    _tr.copy(this.vel).multiplyScalar(-.42 / Math.max(.4, this.size)).applyQuaternion(_qi);
    _dn.set(0, -1, 0).applyQuaternion(_qi); _dn.y += 1;
    _tr.addScaledVector(_dn, .55).clampLength(0, .85);
    if (this.pose) _tr.copy(this.pose);
    this.trail.lerp(_tr, 1 - Math.exp(-2.2 * dt)); U0.uTrail.value.copy(this.trail);
    /* まばたきと、閉じた目 */
    this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = rand(2.2, 7); this.blink = .16; }
    this.blink = Math.max(0, this.blink - dt);
    const open = clamp(1 - a.closed, 0, 1) * (this.blink > 0 ? Math.abs(this.blink - .08) / .08 : 1);
    for (const e of this.eyes) {
      deformPoint(_v, e.E.p, this);
      e.g.position.copy(_v).addScaledVector(e.E.n, .006);
      e.g.quaternion.setFromUnitVectors(_z, e.E.n);
      const shut = open < .25;
      e.ball.visible = !shut; e.lid.visible = shut; e.ball.scale.y = .101 * Math.max(.2, open);
    }
  }
}
