/* ================= 1匹ぶんの材質と動き ================= */
/* ふくらみの混ぜかた：おなかとほっぺが先にふくらむ */
const MORPH = /* glsl */`
uniform vec4 uFx;      // x: ふくらみ(0..1、はずむと少しこえる), y: のびちぢみ, z: 時刻, w: ぷるぷる
float puffK(vec3 a){
  float lead = smoothstep(.45, -.65, a.y) * .8 + smoothstep(.25, .9, abs(a.x)) * smoothstep(-.2, .6, a.z) * .5;
  return uFx.x + (lead - .45) * .42 * sin(3.14159 * clamp(uFx.x, 0., 1.));
}
vec3 wobble(vec3 p){
  p.y *= 1. + uFx.y; p.x *= 1. - uFx.y * .5; p.z *= 1. - uFx.y * .35;
  p *= 1. + uFx.w * sin(uFx.z * 17. + p.y * 3.4 + p.x * 2.1) * .5;
  return p;
}
`;
const VS_BODY = MORPH + `
attribute vec3 posB, norB; attribute float sp;
varying vec3 vW, vN, vObj; varying float vSp;
void main(){
  float k = puffK(position);
  vec3 p, n;
  if (sp > 0.) {                                          // とげは、ふくらんでから顔を出す
    float s = smoothstep(.45, 1., uFx.x);
    p = mix(mix(position, posB, clamp(k, 0., 1.)) - norB * .05, posB, s) + (posB - position) * max(k - 1., 0.);
    n = normalize(mix(normal, norB, s));
  } else { p = mix(position, posB, k); n = normalize(mix(normal, norB, clamp(k, 0., 1.))); }
  vObj = position; vSp = sp; p = wobble(p);
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * (n / vec3(dot(modelMatrix[0].xyz, modelMatrix[0].xyz), dot(modelMatrix[1].xyz, modelMatrix[1].xyz), dot(modelMatrix[2].xyz, modelMatrix[2].xyz))));
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
/* やわらかく、水の中の光を含んだ肌 */
const SKIN = /* glsl */`
vec3 skin(vec3 alb, vec3 N, vec3 V, vec3 wp){
  float wrap = clamp(dot(N, uKey) * .5 + .5, 0., 1.);
  vec3 shade = mix(vec3(.74,.72,.70), vec3(1.07,1.045,1.0), smoothstep(.12, .95, wrap));
  shade += vec3(.02,.045,.045) * max(N.y, 0.) + vec3(.11,.085,.03) * max(-N.y, 0.);
  vec3 col = alb * shade;
  float f = pow(1. - clamp(dot(N, V), 0., 1.), 2.4);
  float rim = f * (.3 + .65 * max(dot(N, uSun), 0.) + .2 * max(N.y, 0.));
  col = mix(col, vec3(1.02,1.0,.90), clamp(rim * .8, 0., .62));
  col += vec3(1.,.97,.93) * pow(max(dot(N, normalize(uKey + V)), 0.), 24.) * .09;
  col += vec3(.9,.95,.76) * caustic(wp) * .2 * smoothstep(.25, .95, N.y);
  return col;
}`;
const OTHERS = `uniform float uMe;
/* uMe = 薄くする度合い（0 そのまま） */
void ghost(){ if (uMe > .01 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.00583715, .06711056)))) < uMe) discard; }
`;
const FS_BODY = OTHERS + SKIN + `
uniform vec3 uTop, uBel, uDot, uBack; uniform float uDots, uMarble, uSeed, uDotS;
uniform vec4 uFx;
varying vec3 vW, vN, vObj; varying float vSp;
vec3 hash3(vec3 p){ return vec3(h13(p), h13(p + 19.19), h13(p + 47.7)); }
/* まるい斑点：ます目ごとに 1 つ、大きさと場所をばらつかせる */
float dots(vec3 p){
  vec3 i = floor(p), f = fract(p); float m = 9.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z)), c = i + g + uSeed;
    float r = h13(c + 9.1); r = r < .3 ? 0. : .15 + .17 * r;
    m = min(m, length(g + hash3(c) * .8 + .1 - f) - r);
  }
  return 1. - smoothstep(-.06, .07, m);
}
void main(){
  ghost();
  float k = clamp(uFx.x, 0., 1.);
  vec3 q = vObj;
  float edge = q.y - .06 - k * .2 + max(q.z, 0.) * (.02 + k * .12) + (vn(q * 3.4 + uSeed) - .5) * .28;
  float top = smoothstep(-.2, .24, edge);
  vec3 alb = mix(uBel, uTop, top);
  alb = mix(alb, uBack, smoothstep(.34, .68, q.y + (vn(q * 2.6 + 3.) - .5) * .35 - q.z * .1));
  if (uMarble > 0.) {
    float m = fbm(q * 2.7 + uSeed);
    alb = mix(alb, uDot, uMarble * smoothstep(.50, .60, m) * smoothstep(-.12, .26, edge));
  }
  if (uDots > 0.) {
    float on = smoothstep(-.02, .28, edge);
    if (on > 0.) alb = mix(alb, uDot, uDots * on * max(dots(q * uDotS), dots(q * uDotS * 2.3 + 5.) * .55) * (.82 + .3 * vn(q * 11.)));
  }
  /* 細かい肌のつぶ */
  alb *= 1. + (vn(q * 30.) - .5) * .06 + (vn(q * 72.) - .5) * .055;
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  N = normalize(N + (vec3(vn(q*40.), vn(q*40.+5.), vn(q*40.+9.)) - .5) * .12);
  if (vSp > 0.) alb = mix(alb, vec3(1.0,.86,.55), smoothstep(.25, 1., vSp) * .85);
  vec3 col = skin(alb, N, V, vW);
  gl_FragColor = vec4(applyWater(col, vW), 1.);
}`;
/* 目・口など（まるごと動かす部品） */
const VS_PART = `
varying vec3 vW, vNv, vL;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vL = position;
  vNv = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FS_EYE = OTHERS + `
varying vec3 vW, vNv;
void main(){
  ghost();
  vec3 n = normalize(vNv);
  vec3 c = mix(vec3(.11,.065,.05), vec3(.03,.024,.028), smoothstep(-.7, .4, n.y));
  c += vec3(.16,.12,.08) * pow(max(dot(n, normalize(vec3(.3, -.75, .5))), 0.), 5.);
  float hi = smoothstep(.955, .974, dot(n, normalize(vec3(-.40, .50, .77))));
  float hi2 = smoothstep(.984, .995, dot(n, normalize(vec3(.34, -.30, .89))));
  c = mix(mix(c, applyWater(c, vW), .3), vec3(1.), max(hi * .95, hi2 * .55));
  gl_FragColor = vec4(c, 1.);
}`;
const FS_PART = OTHERS + `uniform vec3 uC; varying vec3 vW, vNv;
void main(){ ghost(); vec3 n = normalize(vNv); vec3 c = uC * (.86 + .2 * n.y + .1 * n.z); c += vec3(.14) * pow(max(dot(n, normalize(vec3(-.3,.5,.8))), 0.), 20.); gl_FragColor = vec4(applyWater(c, vW), 1.); }`;
/* ひれ：すけていて、すじがある */
const VS_FIN = `
attribute float fr, fa; uniform float uWave, uPh;
varying vec3 vW, vN; varying vec2 vF;
void main(){
  vec3 p = position;
  p.z += sin(uPh - fr * 2.6 + fa * 1.7) * uWave * fr * fr;
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vF = vec2(fr, fa);
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FS_FIN = OTHERS + `
uniform vec3 uFin, uTop; varying vec3 vW, vN; varying vec2 vF;
void main(){
  ghost();
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  if (dot(N, V) < 0.) N = -N;
  float ray = pow(abs(sin(vF.y * 3.14159 * 8.)), 6.);
  vec3 c = mix(mix(uTop, uFin, .25), uFin, smoothstep(0., .5, vF.x));
  c = mix(c, vec3(1.0, .99, .93), smoothstep(.3, 1., vF.x) * .55);
  c = mix(c, uTop * .93, ray * (1. - .65 * vF.x) * .75);                 // すじ
  c = mix(c, vec3(1.04, 1.02, .96), smoothstep(.88, 1., vF.x) * .8);      // ふちは白く光る
  float wrap = dot(N, uKey) * .5 + .5;
  c *= .84 + .24 * wrap;
  c += vec3(.25,.24,.16) * pow(max(dot(-V, uSun), 0.), 2.);
  float a = mix(.97, .58, smoothstep(.1, 1., vF.x)) + ray * .25 + smoothstep(.88, 1., vF.x) * .2;
  a *= smoothstep(0., .05, vF.y) * smoothstep(1., .95, vF.y) * .5 + .5;
  gl_FragColor = vec4(applyWater(c, vW), clamp(a, 0., 1.));
}`;
/* びっくりの「！」 */
const VS_MARK = `uniform float uS; varying vec2 vU;
void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * uS; gl_Position = projectionMatrix * mv; }`;
const FS_MARK = `uniform float uA; varying vec2 vU;
void main(){ if (uA < .02) discard; gl_FragColor = vec4(1.02, .97, .80, uA); }`;

const GEO = {};
function markGeo() {
  const pos = [], uv = [], idx = [];
  const wedge = (cx, cy, ang, len, w0, w1) => {
    const d = [Math.sin(ang), Math.cos(ang)], s = [d[1], -d[0]], b = pos.length / 3, N = 8;
    pos.push(cx, cy, 0); uv.push(0, 0);
    for (let i = 0; i <= N; i++) { const a = Math.PI + i / N * Math.PI; pos.push(cx + s[0] * Math.cos(a) * w0 + d[0] * Math.sin(a) * w0, cy + s[1] * Math.cos(a) * w0 + d[1] * Math.sin(a) * w0, 0); uv.push(0, 0); }
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI; pos.push(cx + d[0] * (len + Math.sin(a) * w1) + s[0] * Math.cos(a) * w1, cy + d[1] * (len + Math.sin(a) * w1) + s[1] * Math.cos(a) * w1, 0); uv.push(0, 1); }
    const n = 2 * (N + 1);
    for (let i = 0; i < n; i++) idx.push(b, b + 1 + i, b + 1 + (i + 1) % n);
  };
  wedge(-.12, 0, -.60, .24, .03, .072); wedge(.09, .08, -.14, .24, .03, .072);
  return makeGeo(pos, null, idx, { uv: [uv, 2] });
}
function buildSharedGeo() {
  buildAnchors();
  GEO.body = buildBodyGeo();
  GEO.face = faceParts();
  GEO.pec = buildFinGeo(.95, .52, .2);
  GEO.tail = buildFinGeo(.72, .60, .12);
  GEO.back = buildFinGeo(.62, .36, .25);
  GEO.mark = markGeo();
}
const rgb = a => new THREE.Color(a[0] / 255, a[1] / 255, a[2] / 255);
const _za = V3(0, 0, 1), _n = V3(), _p0 = V3();

class Puffer {
  constructor(def, i) {
    this.def = def; this.name = def.name; this.size = def.size; this.i = i; this.ph = i * 2.39 + rand(.5);
    this.group = new THREE.Group(); this.group.rotation.order = 'YXZ';
    const sh = def.shape || [1, 1, 1];
    this.sh = sh; this.tailSide = def.yaw < 0 ? 1 : -1;
    this.group.scale.set(def.size * sh[0], def.size * sh[1], def.size * sh[2]);
    const me = this.me = { value: 0 };
    const fx = this.fx = { value: new THREE.Vector4() };
    const add = (geo, m, parent = this.group) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; parent.add(o); return o; };
    add(GEO.body, mat(VS_BODY, FS_BODY, { uMe: me, uFx: fx, uTop: { value: rgb(def.top) }, uBel: { value: rgb(def.bel) }, uDot: { value: rgb(def.dot) }, uBack: { value: rgb(def.back) }, uDots: { value: def.dots || 0 }, uDotS: { value: def.dotS || 4.2 }, uMarble: { value: def.marble || 0 }, uSeed: { value: i * 7 + 3 } }));
    /* 顔 */
    const part = c => mat(VS_PART, FS_PART, { uMe: me, uC: { value: rgb(c) } });
    const eyeM = mat(VS_PART, FS_EYE, { uMe: me }), ringM = part(def.ring), lidM = part([92, 62, 48]);
    this.eyes = ANCH.eye.map(a => {
      const g = new THREE.Group(); this.group.add(g);
      const ball = add(GEO.face.eye, eyeM, g); ball.position.z = -.022;
      const ring = add(GEO.face.ring, ringM, g); ring.position.z = -.008;
      const lid = add(GEO.face.lid, lidM, g); lid.visible = false; lid.position.z = .05;
      return { g, ball, ring, lid, a };
    });
    this.mouth = new THREE.Group(); this.group.add(this.mouth);
    this.lips = add(GEO.face.lips, part(def.lip || [240, 160, 146]), this.mouth);
    this.hole = add(GEO.face.hole, part([150, 66, 62]), this.mouth);
    /* ひれ */
    const fin = def.fin || 1;
    const finM = ph => mat(VS_FIN, FS_FIN, { uMe: me, uFin: { value: rgb(def.finCol) }, uTop: { value: rgb(def.top) }, uWave: { value: .06 }, uPh: ph }, { transparent: true, side: THREE.DoubleSide, depthWrite: true });
    const mkFin = (geo, a, s, rotate) => {
      const ph = { value: rand(6) }, o = add(geo, finM(ph)); o.rotation.order = 'YZX'; o.scale.setScalar(s); o.renderOrder = 1;
      return { o, a, ph, rotate };
    };
    this.pec = [0, 1].map(k => mkFin(GEO.pec, ANCH.pec[k], fin * (def.pec || 1), 0));
    this.tail = mkFin(GEO.tail, ANCH.tail, fin * (def.tail || 1));
    this.dor = mkFin(GEO.back, ANCH.dor, fin * (def.dor || 1));
    this.anal = mkFin(GEO.back, ANCH.anal, fin * .86 * (def.dor || 1));
    /* びっくりマーク */
    this.markU = { uA: { value: 0 }, uS: { value: 1 } };
    this.mark = add(GEO.mark, new THREE.ShaderMaterial({ uniforms: this.markU, vertexShader: VS_MARK, fragmentShader: FS_MARK, side: THREE.DoubleSide, transparent: true, depthFunc: THREE.AlwaysDepth, depthWrite: true }), scene);
    this.mark.renderOrder = 9; this.mark.visible = false; this.markT = 0;
    scene.add(this.group);
    /* 体の状態 */
    this.pos = V3(); this.vel = V3(); this.yaw = 0; this.pitch = 0; this.roll = 0; this.yawV = 0;
    this.kS = new Spring(0, 1.8, .46); this.sq = new Spring(0, 2.3, .26); this.amp = new Spring(.3, .9, .9);
    this.puff = { phase: 'none', t: 0, hold: 10 };
    this.tailPh = rand(6); this.finPh = rand(6); this.blink = rand(2, 6); this.blinkT = 0;
    this.sleeping = false; this.resting = false; this.gapeT = 0; this.gapeCool = rand(2, 7); this.wob = 0;
  }
  /* いまのふくらみ (0..1) */
  get k() { return clamp(this.kS.x, -.1, 1.2); }
  get puffed() { return this.puff.phase !== 'none'; }
  /* 中心から床（おなか）までの高さ */
  get belly() { return this.group.scale.y * lerp(.72, 1.22, clamp(this.k, 0, 1)); }
  get radius() { return this.size * lerp(.98, 1.32, clamp(this.k, 0, 1)); }
  /* タップされた。ふくらんでいる間は受けつけない */
  tap() {
    if (this.puffed) return false;
    this.puff = { phase: 'notice', t: 0, hold: rand(9, 12.5) };
    this.sleeping = false; this.resting = false; this.markT = 1.6; this.sq.v -= 1.5;
    return true;
  }
  /* 原画の構図のための、はじめからふくらんでいる状態 */
  startPuffed(hold) { this.puff = { phase: 'hold', t: 0, hold }; this.kS.x = this.kS.t = 1; this.kS.v = 0; this.markT = 6; }
  stepPuff(dt) {
    const p = this.puff, s = this.kS;
    p.t += dt;
    if (p.phase === 'notice' && p.t > .17) { p.phase = 'inflate'; p.t = 0; s.f = 1.8; s.z = .46; s.t = 1; this.wob = .03; this.onPuff?.(this); }
    else if (p.phase === 'inflate' && p.t > .85) { p.phase = 'hold'; p.t = 0; }
    else if (p.phase === 'hold' && p.t > p.hold) { p.phase = 'deflate'; p.t = 0; s.f = 2.4; s.z = .8; this.onDeflate?.(this); }
    else if (p.phase === 'deflate') {
      s.t = 1 - smooth(0, 3.0, p.t);
      if (p.t > 3.0) { s.f = 2.5; s.z = .3; s.t = 0; s.v -= 1.5; this.sq.v += 1.1; this.wob = .018; p.phase = 'settle'; p.t = 0; }
    } else if (p.phase === 'settle' && p.t > .8) { p.phase = 'none'; p.t = 0; this.onSettle?.(this); }
    s.step(dt);
    this.wob = damp(this.wob, 0, 3.2, dt);
  }
  animate(dt, t) {
    const speed = this.vel.length();
    this.stepPuff(dt);
    const k = this.k, ck = clamp(k, 0, 1);
    const sq = this.sq.step(dt) + Math.sin(t * 1.7 + this.ph) * (this.resting ? .016 : .009);
    this.fx.value.set(k, sq, t, this.wob);
    this.amp.t = this.sleeping ? .06 : this.resting ? .12 : clamp(.24 + speed * .7, .24, .7); this.amp.step(dt);
    this.tailPh += dt * (this.resting ? 2 : this.puffed ? 7 : 3.4 + speed * 8);
    this.finPh += dt * (this.sleeping ? 1.6 : this.resting ? 4 : this.puffed ? 14 : 9 + speed * 7);
    /* 取りつけ位置を、ふくらみに合わせて動かす（体と同じように のびちぢみも） */
    const place = (obj, a, out = 0) => {
      _p0.copy(a.p).lerp(a.pB, k); _n.copy(a.n).lerp(a.nB, ck).normalize();
      _p0.addScaledVector(_n, out);
      _p0.y *= 1 + sq; _p0.x *= 1 - sq * .5; _p0.z *= 1 - sq * .35;
      obj.position.copy(_p0);
      return _n;
    };
    const flap = Math.sin(this.finPh) * this.amp.x;
    this.pec.forEach((f, i) => {
      const s = i ? 1 : -1; place(f.o, f.a, -.02);
      const dx = s * lerp(.58, .84, ck), dz = lerp(-.81, -.54, ck);
      f.o.rotation.set(.12 * s * flap, Math.atan2(-dz, dx) + s * flap * .6, -.12 + flap * .18);
      f.ph.value = this.finPh - 1.2;
    });
    const ts = this.tailSide > 0 ? 1 : 0;
    place(this.tail.o, ANCH.tailSide[ts], -.05); this.tail.o.rotation.set(0, lerp(Math.PI / 2, ts ? .72 : Math.PI - .72, ck) + Math.sin(this.tailPh) * (.16 + this.amp.x * .45) + this.yawV * .5, .06);
    this.tail.ph.value = this.tailPh - 1.4;
    place(this.dor.o, this.dor.a, -.03); this.dor.o.rotation.set(0, Math.PI / 2 + flap * .35, lerp(.72, .92, ck)); this.dor.ph.value = this.finPh;
    place(this.anal.o, this.anal.a, -.03); this.anal.o.rotation.set(0, Math.PI / 2 - flap * .35, lerp(-.72, -.88, ck)); this.anal.ph.value = this.finPh + 2;
    /* 目とまばたき */
    this.blink -= dt; if (this.blink < 0) { this.blinkT = .15; this.blink = rand(2.5, 8); }
    this.blinkT -= dt;
    const closed = this.sleeping && !this.puffed, squint = this.blinkT > 0 && !this.puffed;
    const wide = this.puff.phase === 'notice' || this.puff.phase === 'inflate' ? 1.14 : 1;
    this.eyes.forEach(e => {
      const n = place(e.g, e.a); e.g.quaternion.setFromUnitVectors(_za, n);
      e.ball.visible = e.ring.visible = !closed; e.lid.visible = closed;
      e.ball.scale.set(wide, squint ? .12 : wide, 1); e.ring.scale.set(wide, squint ? .5 : wide, 1);
    });
    /* 口をぱくぱく */
    this.gapeCool -= dt;
    if (this.gapeCool < 0 && !this.sleeping && !this.puffed) { this.gapeT = rand(.9, 2.4); this.gapeCool = rand(5, 18) / (this.def.per.gape || 1); this.onGape?.(this); }
    let open = .72;
    if (this.gapeT > 0) { this.gapeT -= dt; open = .45 + .75 * Math.max(0, Math.sin(this.gapeT * 8)); }
    if (this.puff.phase === 'notice' || this.puff.phase === 'inflate') open = 1.2;
    else if (this.puffed) open = .95;
    if (this.sleeping) open = .35;
    const n = place(this.mouth, ANCH.mouth, .012); this.mouth.quaternion.setFromUnitVectors(_za, n);
    this.lips.scale.set(1, lerp(.55, 1.05, open), 1); this.hole.scale.set(1, clamp(open, .2, 1.1), 1);
    this.group.position.copy(this.pos);
    this.group.rotation.set(this.pitch, this.yaw, this.roll);
    /* びっくりマーク */
    this.markT -= dt;
    this.mark.visible = this.markT > 0;
    if (this.mark.visible) {
      const age = this.markT > 1.6 ? 1 : 1.6 - this.markT;
      this.markU.uA.value = clamp(this.markT * 3, 0, 1) * smooth(0, .06, age);
      this.markU.uS.value = this.size * .85 * (1 + Math.max(0, .5 - age * 2.6));
      this.mark.position.copy(this.pos); this.mark.position.y += this.radius * .98; this.mark.position.x -= this.radius * .60;
    }
  }
}

/* 9匹。最初の場所は原画の画素（中心 u,v と奥行き d）。原画の7匹＋奥にオレンジとクリームの子
   top: 背の色, back: いちばん上の濃い色, bel: おなか, dot: 模様, ring: 目のふち */
const DEFS = [
  { name: 'こはく', kind: 'イエロー', note: '白いおなかの、まんまるな子', size: 1.06, pix: [1090, 556, 8.5], yaw: -.14, pose: 'puffed',
    top: [250, 216, 140], back: [218, 172, 102], bel: [255, 244, 220], dot: [164, 112, 62], dots: .9, dotS: 4.6, ring: [236, 208, 146], finCol: [255, 234, 184],
    tall: [0.4, 1.45, 0.6],
    per: { swim: 1, rest: .9, sleep: .4, social: 1, curious: 1.3, loner: 0, speed: 1, gape: 1.2 } },
  { name: 'まめ', kind: 'イエロー', note: '点々もようの、好奇心の強い子', size: .80, pix: [412, 678, 8.3], yaw: 1.04, pose: 'float',
    top: [220, 180, 108], back: [172, 130, 78], bel: [255, 242, 214], dot: [124, 82, 44], dots: .95, dotS: 4.4, ring: [232, 200, 132], finCol: [252, 228, 176],
    tall: [-1.15, 0.82, 1.7],
    per: { swim: 1.3, rest: .6, sleep: .3, social: 1, curious: 2.0, loner: 0, speed: 1.15, gape: 1.3 } },
  { name: 'ちゃちゃ', kind: 'ブラウン', note: '茶色い斑点の、げんきな子', size: .77, pix: [408, 200, 10.5], yaw: .98, pose: 'float',
    top: [208, 164, 96], back: [156, 112, 66], bel: [252, 238, 208], dot: [104, 70, 42], dots: .95, dotS: 4.8, ring: [224, 192, 126], finCol: [248, 226, 180], shape: [1, .96, 1.03],
    tall: [-1.15, 3.75, -0.4],
    per: { swim: 1.9, rest: .4, sleep: .3, social: 1.1, curious: 1.4, loner: 0, speed: 1.35, gape: .9 } },
  { name: 'まぶる', kind: 'マーブル', note: '黄色と白のまだら模様、マイペース', size: .80, pix: [662, 386, 12.5], yaw: .92, pose: 'float',
    top: [244, 237, 218], back: [228, 214, 180], bel: [252, 248, 234], dot: [226, 172, 74], marble: .95, dots: 0, dotS: 5.2, ring: [190, 174, 134], finCol: [238, 232, 208], fin: 1.04,
    tall: [0.35, 2.95, -1.6],
    per: { swim: .9, rest: 1.1, sleep: .8, social: .35, curious: .7, loner: 1, speed: .85, gape: .7 } },
  { name: 'ぽん', kind: 'イエロー', note: 'いちばん小さい、仲間が大好き', size: .55, pix: [236, 452, 10.2], yaw: .72, pose: 'float',
    top: [236, 204, 134], back: [196, 158, 96], bel: [255, 244, 220], dot: [126, 92, 56], dots: .8, dotS: 3.8, ring: [240, 214, 150], finCol: [250, 232, 190], fin: 1.12,
    tall: [-1.55, 2.4, -0.2],
    per: { swim: 1.2, rest: .7, sleep: .7, social: 2.6, curious: 1.1, loner: 0, speed: 1.1, gape: 1 } },
  { name: 'しらたま', kind: 'ホワイト', note: '乳白色の、のんびり屋', size: .74, pix: [1336, 162, 12], yaw: -.55, pose: 'float',
    top: [222, 216, 214], back: [182, 174, 178], bel: [252, 246, 236], dot: [128, 118, 126], marble: .35, dots: .55, dotS: 4.6, ring: [176, 168, 160], finCol: [244, 240, 228], shape: [1.02, 1.03, .96],
    tall: [1.3, 4.15, -1.0],
    per: { swim: .6, rest: 1.7, sleep: 1.8, social: .9, curious: .6, loner: .2, speed: .75, gape: .8 } },
  { name: 'くり', kind: 'ブラウン', note: 'こげ茶の背中の、おっとりした子', size: .73, pix: [1532, 390, 10.5], yaw: -1.0, pose: 'float',
    top: [164, 120, 80], back: [112, 80, 56], bel: [250, 236, 210], dot: [236, 208, 160], marble: 0, dots: .62, dotS: 3.6, ring: [224, 190, 128], finCol: [240, 216, 172], tail: 1.06,
    tall: [1.65, 2.55, -0.6],
    per: { swim: .8, rest: 1.3, sleep: 1, social: .8, curious: .9, loner: .4, speed: .85, gape: .9 } },
  { name: 'みかん', kind: 'オレンジ', note: '背中に細かな模様、少し小柄', size: .68, pix: [765, 182, 15], yaw: -.5, pose: 'float',
    top: [250, 170, 84], back: [226, 128, 58], bel: [255, 240, 212], dot: [168, 88, 40], dots: .85, dotS: 6.4, ring: [255, 208, 132], finCol: [255, 218, 160], shape: [.97, 1, 1.02],
    tall: [-0.1, 4.3, -3.2],
    per: { swim: 1.6, rest: .5, sleep: .4, social: 1.6, curious: 1.1, loner: 0, speed: 1.25, gape: 1.1 } },
  { name: 'みるく', kind: 'クリーム', note: '大きめで、おなかの白いのんびり屋', size: 1.02, pix: [1262, 322, 16.5], yaw: -.62, pose: 'float',
    top: [246, 226, 180], back: [230, 202, 150], bel: [255, 252, 242], dot: [204, 164, 110], dots: .35, dotS: 4.2, ring: [236, 212, 160], finCol: [255, 242, 208],
    tall: [.85, 3.45, -2.8], per: { swim: .7, rest: 1.5, sleep: 1.3, social: 1.2, curious: .6, loner: 0, speed: .75, gape: .9 } },
];
