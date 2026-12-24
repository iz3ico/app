/* ================= 1匹ぶんの材質と動き ================= */
const DEFORM = /* glsl */`
uniform vec4 uFx;      // x: つぶれ, y: 床でぺったり, z: 尾の位相, w: 尾のふり幅
uniform float uCheek, uBend;
vec3 deform(vec3 p){
  float ck = smoothstep(.15, .95, abs(p.x)) * smoothstep(-.6, .2, p.z) * (1. - smoothstep(-.1, .45, p.y));
  p.x *= 1. + uCheek * ck;
  p.y *= 1. + uFx.x; p.x *= 1. - uFx.x * .5; p.z *= 1. - uFx.x * .3;
  float low = smoothstep(-.15, -.7, p.y);
  p.xz *= 1. + uFx.y * .07 * low;
  if (p.y < -.56) p.y = mix(p.y, -.56 + (p.y + .56) * .25, uFx.y);
  float w = smoothstep(-.6, -2.2, p.z);
  p.x += sin(uFx.z + p.z * 2.4) * uFx.w * w * (.35 + .65 * w) + uBend * w * w;
  p.y += abs(uBend) * .09 * w * w;
  return p;
}
`;
const VS_BODY = DEFORM + `
attribute float occ; varying vec3 vW, vN, vObj; varying float vOcc;
void main(){
  vObj = position; vOcc = occ; vec3 p = deform(position);
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * (normal / vec3(dot(modelMatrix[0].xyz, modelMatrix[0].xyz), dot(modelMatrix[1].xyz, modelMatrix[1].xyz), dot(modelMatrix[2].xyz, modelMatrix[2].xyz))));
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
/* もちっとした、しっとりした肌の光り方 */
const SKIN = /* glsl */`
vec3 skin(vec3 alb, vec3 N, vec3 V, vec3 wp, float occ){
  float wrap = clamp(dot(N, uKey) * .5 + .5, 0., 1.);
  vec3 shade = mix(vec3(.77,.70,.76), vec3(1.055,1.035,1.02), smoothstep(.1, .93, wrap));
  shade += vec3(.015,.035,.04) * max(N.y, 0.) + vec3(.09,.065,.02) * max(-N.y, 0.);
  vec3 col = alb * shade * (1. - .22 * occ);
  float f = pow(1. - clamp(dot(N, V), 0., 1.), 2.3);
  float rim = f * (.26 + .7 * max(dot(N, uSun), 0.) + .12 * max(N.y, 0.));
  col = mix(col, vec3(1.02,.96,.95), clamp(rim * .7, 0., .6));
  col += vec3(1.,.97,.95) * pow(max(dot(N, normalize(uKey + V)), 0.), 14.) * .075;
  col += vec3(.85,.93,.82) * caustic(wp) * .17 * smoothstep(.25, .95, N.y);
  return col;
}`;
const OTHERS = `uniform float uMe;
/* uMe = 薄くする度合い（0 そのまま） */
void ghost(){ if (uMe > .01 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.00583715, .06711056)))) < uMe) discard; }
`;
const FS_BODY = OTHERS + SKIN + `
uniform vec3 uCol, uBel, uSpotCol; uniform float uSpot, uSeed;
varying vec3 vW, vN, vObj; varying float vOcc;
void main(){
  ghost();
  vec3 alb = mix(uBel, uCol, smoothstep(-.5, .42, vObj.y + .2 * (vn(vObj * 2.2) - .5)));
  if (uSpot > 0.) {
    float m = fbm(vObj * 3.3 + uSeed);
    float s = smoothstep(.555, .63, m) * smoothstep(-.12, .3, vObj.y);
    float s2 = smoothstep(.63, .7, vn(vObj * 9.5 + uSeed * 2.)) * smoothstep(.0, .35, vObj.y);
    alb = mix(alb, uSpotCol, uSpot * max(s, s2 * .8));
  }
  alb *= 1. + (vn(vObj * 34.) - .5) * .032 + (vn(vObj * 85.) - .5) * .028;
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  N = normalize(N + (vec3(vn(vObj*46.), vn(vObj*46.+5.), vn(vObj*46.+9.)) - .5) * .09);
  gl_FragColor = vec4(applyWater(skin(alb, N, V, vW, vOcc), vW), 1.);
}`;
const VS_GILL = DEFORM + `
attribute float gt, ft; attribute vec3 aroot;
uniform vec3 uFlow; uniform vec2 uGillK; uniform float uPh;
varying vec3 vW, vN; varying vec2 vG;
void main(){
  vec3 p = aroot + (position - aroot) * vec3(uGillK.x, uGillK.y, uGillK.x);
  float w = gt * gt, t = uTime;
  p += uFlow * w * .6;
  p += vec3(sin(t * 1.25 + uPh + aroot.y * 7.) * .035, sin(t * 1.05 + uPh * 1.7 + aroot.y * 11.) * .05, sin(t * .85 + uPh + aroot.x * 3.) * .04) * w;
  p += vec3(0., sin(t * 2.7 + gt * 23. + uPh), cos(t * 2.3 + gt * 31.)) * .009 * ft;
  p = deform(p);
  vec4 wp = modelMatrix * vec4(p, 1.); vW = wp.xyz; vG = vec2(gt, ft);
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FS_GILL = OTHERS + `
uniform vec3 uGill, uGillTip, uCol; varying vec3 vW, vN; varying vec2 vG;
void main(){
  ghost();
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  if (dot(N, V) < 0.) N = -N;
  vec3 c = vG.y < .01 ? uGill * (.9 + .12 * vG.x) : mix(uGill, uGillTip, clamp(vG.y * 1.2 + .35, 0., 1.)) + .05 * vG.y;
  c = mix(uCol, c, smoothstep(0., .3, vG.x + vG.y * .5));
  float wrap = dot(N, uKey) * .5 + .5;
  c *= .8 + .34 * wrap;
  c = mix(c, vec3(1.,.8,.84), pow(1. - abs(dot(N, V)), 1.5) * (vG.y < .01 ? .55 : 0.));
  c += uGillTip * (.05 + .25 * pow(max(dot(-V, uSun), 0.), 2.)) * (.3 + vG.y);
  c = mix(c, vec3(1.,.86,.89), pow(1. - abs(dot(N, V)), 2.) * .22);
  gl_FragColor = vec4(applyWater(c, vW), 1.);
}`;
const VS_FACE = DEFORM + `
varying vec3 vW, vNv;
void main(){
  vec3 p = deform(position); vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz;
  vNv = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FS_EYE = OTHERS + `
varying vec3 vW, vNv;
void main(){
  ghost();
  vec3 n = normalize(vNv);
  vec3 c = mix(vec3(.17,.09,.10), vec3(.085,.055,.07), smoothstep(-.6, .5, n.y));
  c = mix(c, vec3(1.), smoothstep(.942, .972, dot(n, normalize(vec3(-.36, .42, .83)))));
  c = mix(c, vec3(.82,.80,.86), smoothstep(.975, .99, dot(n, normalize(vec3(.3, -.34, .89)))) * .8);
  gl_FragColor = vec4(applyWater(c, vW), 1.);
}`;
const FS_LINE = OTHERS + `uniform vec3 uLine; varying vec3 vW, vNv; void main(){ ghost(); gl_FragColor = vec4(applyWater(uLine * (.92 + .16 * vNv.y), vW), 1.); }`;
const VS_TAIL = DEFORM + `
attribute float tu, edge; varying vec3 vW, vN, vObj; varying vec2 vT;
void main(){
  vec3 p = deform(position); vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vObj = position; vT = vec2(tu, edge);
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FS_TAIL = OTHERS + SKIN + `
uniform vec3 uCol, uBel, uSpotCol; uniform float uSpot, uSeed;
varying vec3 vW, vN, vObj; varying vec2 vT;
void main(){
  ghost();
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  if (dot(N, V) < 0.) N = -N;
  vec3 alb = mix(uBel, uCol, smoothstep(-.4, .2, vObj.y));
  if (uSpot > 0.) alb = mix(alb, uSpotCol, uSpot * smoothstep(.56, .64, fbm(vObj * 3.3 + uSeed)) * (1. - vT.x));
  float fin = smoothstep(.05, .75, vT.x) + pow(vT.y, 3.) * .6;
  alb = mix(alb, alb * .78 + vec3(.24,.21,.22), clamp(fin, 0., 1.));
  vec3 c = skin(alb, N, V, vW, 0.);
  c += vec3(.05,.045,.035) * sin(atan(vObj.y + .14, -vObj.z - .9) * 46.) * vT.x * .5;
  float a = mix(1., .86, clamp(fin, 0., 1.));
  gl_FragColor = vec4(applyWater(c, vW), a);
}`;

const GEO = {};
function buildSharedGeo() {
  GEO.body = buildBodyGeo();
  GEO.gill = [buildGillGeo(-1, 11), buildGillGeo(1, 29)];
  GEO.paw = [buildPawGeo(-1), buildPawGeo(1)];
  GEO.tail = buildTailGeo();
  GEO.face = faceParts();
}
const rgb = a => new THREE.Color(a[0] / 255, a[1] / 255, a[2] / 255);
/* 手足の付け根（体の座標）: 前足の左右、後ろ足の左右 */
const PAWS = [[-.86, -.2, .46, -1, 0], [.86, -.2, .46, 1, 0], [-.56, -.55, .2, -1, 1], [.56, -.55, .2, 1, 1]];

class Axolotl {
  constructor(def, i) {
    this.def = def; this.name = def.name; this.size = def.size; this.i = i; this.ph = i * 2.39 + rand(.5);
    this.group = new THREE.Group(); this.group.rotation.order = 'YXZ';
    const sh = def.shape || [1, 1, 1];
    this.group.scale.set(def.size * sh[0], def.size * sh[1], def.size * sh[2]);
    const me = this.me = { value: 0 };
    const fx = this.fx = { value: new THREE.Vector4() }, cheek = { value: def.cheek || 0 }, bend = this.bend = { value: def.bend || 0 };
    this.flow = { value: V3() };
    const skinU = { uMe: me, uFx: fx, uCheek: cheek, uBend: bend, uCol: { value: rgb(def.col) }, uBel: { value: rgb(def.bel) }, uSpot: { value: def.spot || 0 }, uSpotCol: { value: rgb(def.spotCol || [128, 122, 130]) }, uSeed: { value: i * 7.13 } };
    const add = (geo, m, parent = this.group) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; parent.add(o); return o; };
    add(GEO.body, mat(VS_BODY, FS_BODY, skinU));
    const gm = mat(VS_GILL, FS_GILL, { uMe: me, uFx: fx, uCheek: cheek, uBend: bend, uFlow: this.flow, uGillK: { value: new THREE.Vector2(def.gill?.[0] || 1, def.gill?.[1] || 1) }, uPh: { value: this.ph }, uGill: { value: rgb(def.gc) }, uGillTip: { value: rgb(def.gt) }, uCol: { value: rgb(def.col) } });
    add(GEO.gill[0], gm); add(GEO.gill[1], gm);
    this.tail = add(GEO.tail, mat(VS_TAIL, FS_TAIL, skinU, { transparent: true, side: THREE.DoubleSide }));
    const tl = def.tail || 1; this.tail.scale.set(1, 1, tl); this.tail.position.z = -.98 * (1 - tl); this.tail.renderOrder = 1;
    const faceU = { uMe: me, uFx: fx, uCheek: cheek, uBend: bend };
    const eyeM = mat(VS_FACE, FS_EYE, faceU);
    this.eyes = GEO.face.eyes.map(e => add(e.g, eyeM));
    const lineM = mat(VS_FACE, FS_LINE, { ...faceU, uLine: { value: rgb(def.lip || [176, 84, 96]) } });
    this.lids = GEO.face.lids.map(g => add(g, lineM)); this.lids.forEach(l => l.visible = false);
    add(GEO.face.mouth, lineM);
    this.gape = add(GEO.face.gape, mat(VS_FACE, FS_LINE, { ...faceU, uLine: { value: rgb([150, 66, 80]) } }));
    this.gape.position.copy(GEO.face.gapePos); this.gape.quaternion.setFromUnitVectors(V3(0, 0, 1), GEO.face.gapeN); this.gape.visible = false;
    const pawM = mat(VS_BODY, FS_BODY, { ...skinU, uMe: me, uFx: { value: new THREE.Vector4() }, uCheek: { value: 0 }, uBend: { value: 0 }, uSpot: { value: 0 }, uCol: { value: rgb(def.col) }, uBel: { value: rgb(def.bel) } });
    this.paws = PAWS.map(([x, y, z, s, hind]) => { const o = add(GEO.paw[s < 0 ? 0 : 1], pawM); o.position.set(x, y, z); o.scale.setScalar(hind ? .95 : 1); return o; });
    scene.add(this.group);
    /* 体の状態 */
    this.pos = V3(); this.vel = V3(); this.yaw = 0; this.pitch = 0; this.roll = 0; this.yawV = 0;
    this.restS = new Spring(0, .55, 1); this.sq = new Spring(0, 1.7, .32); this.amp = new Spring(.08, .9, .9);
    this.lag = [new Spring(0, .8, .42), new Spring(0, .8, .42), new Spring(0, .8, .42)];
    this.tailPh = rand(6); this.pawPh = rand(6); this.pawAmp = .15; this.pawT = .15;
    this.eyeClose = 0; this.blink = rand(2, 6); this.blinkT = 0; this.sleeping = false; this.resting = false;
    this.gapeT = 0; this.gapeCool = rand(3, 9); this.posed = true;
  }
  /* 中心から床（おなか）までの高さ */
  get belly() { return this.group.scale.y * (.73 - .13 * this.restS.x); }
  get radius() { return this.size * 1.12; }
  animate(dt, t) {
    const speed = this.vel.length(), sc = this.size;
    this.restS.t = this.resting ? 1 : 0; const rest = this.restS.step(dt);
    this.amp.t = this.sleeping ? .012 : this.resting ? .035 : clamp(.06 + speed * .28, .06, .3); this.amp.step(dt);
    this.tailPh += dt * (this.resting ? .9 : 1.8 + speed * 5.5);
    const sq = this.sq.step(dt) + Math.sin(t * 1.5 + this.ph) * (this.resting ? .014 : .009);
    this.fx.value.set(sq, rest, this.tailPh, this.amp.x);
    this.bend.value = damp(this.bend.value, clamp((this.posed ? this.def.bend || 0 : (this.def.bend || 0) * .12) + this.yawV * .6, -2.0, 2.0), this.posed ? 1.6 : .7, dt);   // 曲がるとき、尾はあとからついてくる
    /* 外鰓は、進む向きと反対へ少し遅れて流れる */
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const lx = this.vel.x * c - this.vel.z * s, lz = this.vel.x * s + this.vel.z * c;
    const tg = [-lx * .34 + this.yawV * .16, -this.vel.y * .34, -lz * .34];
    for (let k = 0; k < 3; k++) { this.lag[k].t = clamp(tg[k], -.45, .45); this.lag[k].step(dt); }
    this.flow.value.set(this.lag[0].x, this.lag[1].x, this.lag[2].x);
    /* 手足 */
    this.pawAmp = damp(this.pawAmp, this.resting ? (this.sleeping ? 0 : .03) : this.pawT + Math.min(.45, speed * .5), 2.5, dt);
    this.pawPh += dt * (2.2 + speed * 4.5);
    PAWS.forEach(([x, y, z, side, hind], k) => {
      const o = this.paws[k], w = Math.sin(this.pawPh + (side < 0 ? 0 : 2.1) + hind * 1.5) * this.pawAmp;
      o.position.set(x * (1 - sq * .5) * (1 + rest * (hind ? .12 : .02)), y * (1 + sq) + rest * (hind ? .06 : -.04), z);
      o.rotation.set(w * .55, side * (w * .7 - (hind ? .05 : .15) * (1 - rest)), side * (rest * (hind ? .12 : -.28) + w * .35 + (hind ? -.18 : .06)));
    });
    /* まばたき・眠り */
    this.blink -= dt; if (this.blink < 0) { this.blinkT = .16; this.blink = rand(2.5, 8); }
    this.blinkT -= dt;
    const closed = this.sleeping || this.blinkT > 0;
    if (closed !== this.lids[0].visible) { this.lids.forEach(l => l.visible = closed); this.eyes.forEach(e => e.visible = !closed); }
    /* 口をぱくぱく */
    this.gapeCool -= dt;
    if (this.gapeCool < 0 && !this.sleeping) { this.gapeT = rand(.9, 2.2); this.gapeCool = rand(6, 22) / (this.def.per.gape || 1); this.onGape?.(this); }
    if (this.gapeT > 0) { this.gapeT -= dt; const o = Math.max(0, Math.sin(this.gapeT * 7.5)); this.gape.visible = o > .12; this.gape.scale.set(1, .25 + o * .85, 1); } else this.gape.visible = false;
    this.group.position.copy(this.pos);
    this.group.rotation.set(this.pitch, this.yaw, this.roll);
  }
}

/* 8匹。最初の場所は原画の画素（中心 u,v と奥行き d）。原画の7匹＋金色の子 */
const DEFS = [
  { name: 'さくら', kind: 'ピンク', note: '淡い桜色の、まんまるな子', size: 1.33, pix: [1062, 648, 9.8], yaw: -.54, bend: 1.85, tail: 1.02, pose: 'floor',
    col: [250, 190, 204], bel: [254, 234, 229], gc: [238, 112, 146], gt: [255, 170, 190], shape: [1.03, 1, 1],
    per: { swim: 1, rest: 1, sleep: .5, social: 1, curious: 1.2, loner: 0, speed: 1, gape: 1.2 } },
  { name: 'しらゆき', kind: 'ホワイト', note: '乳白色で、ほんのり透ける', size: 1.12, pix: [478, 480, 11], yaw: .52, bend: -1.5, pose: 'float',
    col: [249, 218, 228], bel: [252, 238, 236], gc: [238, 118, 150], gt: [255, 176, 196], shape: [1.02, 1, 1], tail: 1.08, gill: [1.05, 1.05],
    per: { swim: 1.1, rest: .9, sleep: .6, social: 1.6, curious: 1, loner: 0, speed: 1, gape: .8 } },
  { name: 'もも', kind: 'ピーチ', note: '大きなほっぺの、お昼寝好き', size: .98, pix: [240, 650, 9.3], yaw: .5, bend: -1.55, pose: 'sleep',
    col: [254, 201, 160], bel: [253, 234, 214], gc: [236, 134, 128], gt: [252, 182, 170], shape: [1.04, .93, 1.02], cheek: .09, gill: [.85, .9], tail: .95,
    per: { swim: .55, rest: 1.7, sleep: 2.4, social: .9, curious: .6, loner: .2, speed: .75, gape: .7 } },
  { name: 'まるこ', kind: 'ホワイト', note: 'ぷかぷか浮かぶのが好き', size: .95, pix: [783, 214, 12.3], yaw: .12, pose: 'float',
    col: [254, 222, 214], bel: [255, 242, 232], gc: [232, 86, 122], gt: [253, 150, 170], shape: [.98, 1.06, .92], tail: .82, gill: [1.1, 1.08],
    per: { swim: .9, rest: .6, sleep: .7, social: 1, curious: 1, loner: .3, speed: .85, gape: 1.6 } },
  { name: 'いしころ', kind: 'マーブル', note: '白と淡いグレーのまだら', size: 1.06, pix: [1392, 204, 11.8], yaw: -1.02, pose: 'float',
    col: [240, 234, 238], bel: [250, 243, 240], gc: [186, 72, 116], gt: [232, 140, 170], spot: .92, spotCol: [132, 124, 136], shape: [.98, .97, 1.04], tail: 1.02, gill: [.9, .92],
    per: { swim: 1.5, rest: .6, sleep: .4, social: .8, curious: 1.9, loner: .2, speed: 1.2, gape: .9 } },
  { name: 'ぽて', kind: 'ホワイト', note: 'いちばん小さい、ついていく子', size: .84, pix: [1066, 388, 15], yaw: -.05, pose: 'float',
    col: [244, 240, 222], bel: [250, 247, 232], gc: [236, 130, 152], gt: [252, 190, 200], shape: [1, 1.02, .9], tail: .75,
    per: { swim: 1.3, rest: .7, sleep: .7, social: 2.4, curious: 1.2, loner: 0, speed: 1.1, gape: 1 } },
  { name: 'すみ', kind: 'ダーク', note: '落ち着いた、マイペースな子', size: 1.08, pix: [1412, 462, 11.6], yaw: -.48, pose: 'float',
    col: [96, 86, 100], bel: [144, 128, 134], gc: [188, 48, 92], gt: [236, 108, 144], shape: [1.04, .97, 1], tail: 1.02, lip: [66, 36, 48],
    per: { swim: .8, rest: 1.3, sleep: 1, social: .35, curious: .8, loner: 1, speed: .85, gape: .6 } },
  { name: 'こがね', kind: 'ゴールド', note: '淡い金色の、げんきな子', size: .98, pix: [1560, 300, 15.5], yaw: -.7, pose: 'float',
    col: [250, 200, 92], bel: [253, 232, 164], gc: [236, 140, 104], gt: [254, 196, 150], spot: .42, spotCol: [238, 170, 66], shape: [1, .98, 1], tail: 1.05, gill: [1, 1.1],
    per: { swim: 1.9, rest: .4, sleep: .3, social: 1.1, curious: 1.6, loner: 0, speed: 1.35, gape: 1 } },
];
