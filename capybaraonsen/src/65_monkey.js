/* ---------- カピバラの着ぐるみを着た猿（たまに乱入） ----------
   座標は原画どおり：着ぐるみの底が y=0、てっぺんが 1、正面が +z */
const MPROF = [[0, 0], [0, .19], [.036, .325], [.1, .412], [.2, .495], [.31, .527], [.41, .524], [.52, .492], [.62, .475], [.72, .447], [.83, .404], [.9, .346], [.964, .242], [.992, .13], [1, 0]];
const mCurve = new THREE.SplineCurve(MPROF.map(([y, r]) => new THREE.Vector2(r, y)));
/* フードの開き口（正面から見た形） */
function openDist(x, y) { const cy = .585, rx = .356, ry = y > cy ? .212 : .186, n = 2.35;
  return (Math.pow(Math.pow(Math.abs(x / rx), n) + Math.pow(Math.abs((y - cy) / ry), n), 1 / n) - 1) * .22; }
const M_MZ = { y: .9, z: .305, tilt: -.62 };   // フードの鼻づら
function monkeyGeometry() {
  const nu = MOBILE ? 112 : 160, nv = MOBILE ? 88 : 128, pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = mCurve.getPoint(j / nv), r = Math.max(0, p.x), y = clamp(p.y, 0, 1), phi = i / nu * TAU + PI, c = Math.cos(phi);
    const x = Math.sin(phi) * r; let z = c * r * (c > 0 ? .92 : .96);
    if (c > 0) { const d = openDist(x, y), inside = smooth(.014, -.026, d), rim = Math.exp(-(((d - .03) / .026) ** 2));
      z += -.058 * inside + .019 * rim + .034 * inside * Math.max(0, 1 - (x / .29) ** 2 - ((y - .55) / .19) ** 2); }
    pos.push(x, y, z);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setIndex(idx); body.computeVertexNormals();
  const n = body.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; const x = (n.getX(a) + n.getX(b)) / 2, y = (n.getY(a) + n.getY(b)) / 2, z = (n.getZ(a) + n.getZ(b)) / 2; n.setXYZ(a, x, y, z); n.setXYZ(b, x, y, z); }
  for (let i = 0; i <= nu; i++) { n.setXYZ(i, 0, -1, 0); n.setXYZ(nv * (nu + 1) + i, 0, 1, 0); }
  const parts = [[body, 0]];
  const ball = (r, sx, sy, sz, x, y, z, id, seg = 28) => { const g = new THREE.SphereGeometry(r, seg, seg * .75 | 0); g.scale(sx, sy, sz); g.translate(x, y, z); parts.push([g, id]); };
  for (const s of [-1, 1]) { const L = s < 0;
    ball(.084, 1.02, 1.02, .76, s * .255, .982, .025, L ? 1 : 2);                    // 耳
    ball(1, .096, .052, .125, s * .262, .004, .13, L ? 3 : 4);                       // 足
    ball(.03, .9, 1.02, .66, s * .214, .907, .262, 6, 20);                           // フードの目
    const a = V3(s * .39, .44, .08), b = V3(s * .49, .442, .215), d = b.clone().sub(a);   // 袖
    const g = new THREE.CapsuleGeometry(.094, d.length(), 8, 24);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); parts.push([g, L ? 7 : 8]);
    ball(.09, 1, 1, .94, s * .535, .452, .268, L ? 9 : 10);                           // 手
  }
  // 鼻づら：角のまるい楕円の塊
  const mz = new THREE.SphereGeometry(1, 44, 32), mp = mz.attributes.position;
  for (let i = 0; i < mp.count; i++) { const x = mp.getX(i), y = mp.getY(i); mp.setXY(i, Math.sign(x) * Math.pow(Math.abs(x), .8), Math.sign(y) * Math.pow(Math.abs(y), .86)); }
  mz.scale(.146, .086, .074); mz.computeVertexNormals(); mz.rotateX(M_MZ.tilt); mz.translate(0, M_MZ.y, M_MZ.z); parts.push([mz, 5]);
  return mergeParts(parts);
}

const MDEFORM_GLSL = `
uniform vec4 uA; uniform vec4 uB; uniform float uWalk; uniform vec2 uArm;
attribute float part;
vec3 rotY(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); }
vec3 rotX(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z); }
void capyDeform(inout vec3 p, inout vec3 n){
  if(part>2.5&&part<4.5){ float ph=uB.w+(part>3.5?3.14159:0.); p.y+=max(0.,sin(ph))*.11*uWalk; p.z+=cos(ph)*.085*uWalk; return; }
  if((part>.5&&part<2.5)||part>6.5){
    bool ear=part<2.5; float s=(part<1.5||(part>6.5&&part<7.5)||(part>8.5&&part<9.5))?-1.:1.;
    float a=ear? (s<0.?uB.y:uB.z)*s : (s<0.?uArm.x:uArm.y)*s;
    vec3 piv=ear? vec3(s*.255,.93,.025) : vec3(s*.39,.44,.08);
    vec3 q=p-piv; float c=cos(a),sn=sin(a); q.xy=mat2(c,sn,-sn,c)*q.xy; p=piv+q; n.xy=mat2(c,sn,-sn,c)*n.xy; }
  float h=clamp(p.y,0.,1.);
  float bell=exp(-pow((h-.3)/.3,2.));
  p.x*=1.+uA.x*.012*bell; p.z*=1.+uA.x*.024*bell; p.y*=1.+uA.x*.009;
  float k=1./sqrt(uA.y); p.y*=uA.y; p.x*=k; p.z*=k;
  float tw=uA.z*smoothstep(.12,.8,h); p=rotY(p,tw); n=rotY(n,tw);
  float nd=uA.w*smoothstep(.18,.9,h); vec3 q=p-vec3(0.,.34,0.); q=rotX(q,nd); p=q+vec3(0.,.34,0.); n=rotX(n,nd);
  p.x+=uB.x*h*h; p.y-=abs(uB.x)*h*h*.18;
}
`;

const MFACE_GLSL = `
uniform vec3 uBody, uDark, uPaw, uFur, uSkin;
uniform vec4 uM;    // x:目の形(0 ＞＜ / 1 まんまる / 2 にっこり) y:口の開き z:まばたき w:ほっぺ
uniform vec4 uS;
varying vec3 vRest; varying float vPart;
float gGlow=0.; float gGloss=0.;
float aa(float d){ float w=fwidth(d)*.9+1e-4; return 1.-smoothstep(-w,w,d); }
float seg(vec2 p,vec2 a,vec2 b){ vec2 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
float fine(vec3 q){ return n3(q*84.)*.5+n3(q*190.)*.5; }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float openD(vec2 p){ float ry=p.y>.585?.212:.186; vec2 q=abs(vec2(p.x/.356,(p.y-.585)/ry)); return (pow(pow(q.x,2.35)+pow(q.y,2.35),1./2.35)-1.)*.22; }
vec3 capyColor(vec3 q, float part, out float shine){
  shine=0.;
  float g=fine(q), soft=n3(q*11.);
  float weave=n3(vec3(q.x*130.,q.y*46.,q.z*130.));
  vec3 body=uBody*(.88+.17*g+.08*weave)*(.965+.07*soft);
  vec3 paw=uPaw*(.88+.24*g);
  if(part>8.5) return paw;                                  // 手
  if(part>6.5) return body;                                 // 袖
  if(part>5.5){                                             // フードの黒い目
    shine=1.; gGloss=1.; vec2 e=q.xy-vec2(sign(q.x)*.214,.907);
    return mix(vec3(.007,.005,.004),vec3(.75),aa(length(e-vec2(-.008,.011))-.0062)); }
  if(part>4.5){                                             // フードの鼻づら
    vec3 d=q-vec3(0.,${M_MZ.y.toFixed(3)},${M_MZ.z.toFixed(3)});
    float c=cos(${(-M_MZ.tilt).toFixed(3)}),s=sin(${(-M_MZ.tilt).toFixed(3)}); d=vec3(d.x,c*d.y-s*d.z,s*d.y+c*d.z);
    vec3 col=uDark*(.86+.3*g);
    if(d.z>0.){
      for(int i=0;i<2;i++){ float sx=i==0?-1.:1.; vec2 e=d.xy-vec2(sx*.058,.03); float cs=cos(sx*.22),sn=sin(sx*.22); e=vec2(cs*e.x+sn*e.y,-sn*e.x+cs*e.y);
        float k=aa((length(e/vec2(.022,.011))-1.)*.011); col=mix(col,vec3(.035,.014,.008),k); shine=max(shine,k*.45); }
      float l=seg(d.xy,vec2(0.,-.004),vec2(0.,-.085)); float k=aa(l-.0045); col=mix(col,vec3(.045,.018,.01),k*.9); shine=max(shine,k*.45); }
    return col; }
  if(part>2.5) return paw*.95;                              // 足
  if(part>.5){ vec2 e=q.xy-vec2(sign(q.x)*.255,.975); float in_=(1.-smoothstep(.038,.058,length(e)+(n3(q*60.)-.5)*.01))*step(.055,q.z);
    return mix(body,vec3(.33,.10,.062)*(.86+.3*g),in_); }   // 耳
  if(q.z<.02) return body;
  vec2 p=q.xy;
  float od=openD(p);
  // 開き口のふち（少し明るい縫い目）と、内側の影
  vec3 c=body*(1.+.10*exp(-pow((od-.022)/.018,2.)))*(1.-.13*exp(-pow((od-.052)/.007,2.)));
  if(od>.006) return c;
  float inner=aa(od);
  vec3 fur=uFur*(.86+.28*g); fur*=mix(1.,.62,smoothstep(-.05,0.,od)*smoothstep(.55,.8,p.y));
  // ピンクの顔（ふくらんだ二つのおでこ＋下ぶくれ）
  float f1=length(p-vec2(-.128,.646))-.118, f2=length(p-vec2(.128,.646))-.118;
  vec2 b=(p-vec2(0.,.535))/vec2(.295,.147); float f3=(length(b)-1.)*.14;
  float fd=smin(min(f1,f2),f3,.028);
  float skin=aa(fd);
  vec3 sk=uSkin*(.975+.05*g);
  sk=mix(sk,vec3(.93,.29,.27),(1.-smoothstep(.015,.075,length((p-vec2(sign(p.x)*.203,.548))*vec2(1.,1.25))))*.55*uM.w);
  sk*=1.-.16*smoothstep(-.022,0.,fd);
  vec3 ink=vec3(.047,.012,.008);
  float sx=sign(p.x); vec2 ap=vec2(abs(p.x),p.y);
  // 目
  float eye=0.;
  if(uM.x<.5){ eye=aa(min(seg(ap,vec2(.207,.668),vec2(.118,.638)),seg(ap,vec2(.118,.638),vec2(.207,.607)))-.0108); }
  else if(uM.x<1.5){ vec2 e=ap-vec2(.152,.632); e.y/=max(.08,1.-uM.z); eye=aa(length(e*vec2(1.,.9))-.031);
    sk=mix(sk,ink,eye); float gl=aa(length(p-vec2(sx*.152-.010,.645))-.0085)*(1.-uM.z); sk=mix(sk,vec3(.95),gl*eye); eye=0.; shine=max(shine,.0); }
  else { vec2 e=ap-vec2(.155,.612); float r=length(e-vec2(0.,-.0)); float arc=abs(r-.05)-.0105; arc=max(arc,-(e.y-.012)); eye=aa(arc); }
  sk=mix(sk,ink,eye);
  // 鼻
  vec2 n=p-vec2(0.,.630); float nd=max(length(n*vec2(1.,1.7))-.030, -(n.y)-.020+abs(n.x)*.8);
  sk=mix(sk,vec3(.80,.19,.21),aa(nd));
  // 口
  float o=uM.y;
  float lip=min(seg(p,vec2(0.,.618),vec2(0.,.600)), min(seg(ap,vec2(0.,.600),vec2(.020,.589)),seg(ap,vec2(.020,.589),vec2(.036,.598))));
  sk=mix(sk,ink*2.,aa(lip-.0042)*(1.-.7*step(.5,o)));
  if(o>.02){ float top=.592; vec2 m=p-vec2(0.,top-.075*o);
    float w=.059*(.6+.4*o)*(1.-.22*clamp(m.y/(.075*o),0.,1.));
    float md=(length(m/vec2(w,.075*o))-1.)*min(w,.075*o);
    vec3 mouth=mix(vec3(.16,.018,.018),vec3(.74,.16,.17),aa((length((m-vec2(0.,-.052*o))/vec2(.044,.036*o))-1.)*.03));
    sk=mix(sk,mouth,aa(md)); }
  vec3 face=mix(fur,sk,skin);
  gGlow=inner*skin;
  shine=max(shine,inner*skin*.4);
  return mix(c,face,inner);
}
`;

const MONKEY = {};
function monkeyMaterial(u, shell, len) {
  return capyMaterial(u, shell, len, { deform: MDEFORM_GLSL, color: MFACE_GLSL, key: 'saru', thin: '(part>2.5&&part<6.5)||part>8.5',
    rough: '\n if(gGloss>.5) roughnessFactor=.25;', light: 'outgoingLight += diffuseColor.rgb*.20*gGlow;' });
}
function monkeyDepthMaterial(u) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
    sh.vertexShader = MDEFORM_GLSL + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=vec3(position); vec3 nn=vec3(0.,1.,0.); capyDeform(transformed,nn);'); };
  m.customProgramCacheKey = () => 'sarudepth';
  return m;
}
/* びっくりマーク */
let bangTex;
function makeBang() {
  bangTex ||= canvasTex(128, 160, (g) => { g.clearRect(0, 0, 128, 160); g.font = '900 140px "Arial Rounded MT Bold",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#5a2c14'; g.strokeText('!', 64, 86); g.fillStyle = '#ffdc4a'; g.fillText('!', 64, 86); }, true);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bangTex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  s.layers.set(LAYER_FX); s.renderOrder = 20; s.visible = false; scene.add(s); return s;
}

function buildMonkey() {
  const geo = monkeyGeometry(), C = h => new THREE.Color(h);
  const u = {
    uA: { value: new THREE.Vector4(0, 1, 0, 0) }, uB: { value: new THREE.Vector4(0, 0, 0, 0) }, uWalk: { value: 0 }, uWet: { value: 0 }, uWater: { value: 0 },
    uArm: { value: new THREE.Vector2() }, uM: { value: new THREE.Vector4(1, 0, 0, 1) }, uS: { value: new THREE.Vector4() },
    uBody: { value: C(0xd29d70) }, uDark: { value: C(0x8c6152) }, uPaw: { value: C(0x976852) }, uFur: { value: C(0xa4704f) }, uSkin: { value: C(0xfccdb4) },
  };
  const size = 1.14, root = new THREE.Group(), body = new THREE.Group(); body.scale.setScalar(size); body.position.y = .04 * size; root.add(body);
  const base = new THREE.Mesh(geo, monkeyMaterial(u, 0, 0)); base.castShadow = true; base.receiveShadow = false; base.customDepthMaterial = monkeyDepthMaterial(u); base.frustumCulled = false; body.add(base);
  for (let i = 1; i <= Q.shells; i++) { const s = new THREE.Mesh(geo, monkeyMaterial(u, i, .0095 * i / Q.shells)); s.receiveShadow = false; s.frustumCulled = false; body.add(s); }
  root.visible = false; scene.add(root);
  Object.assign(MONKEY, { root, body, u, size, A: u.uA.value, B: u.uB.value, M: u.uM.value, arm: u.uArm.value, pos: V3(), yaw: 0, c: { size }, bang: makeBang() });
  for (const c of CAPYS) { c.bang = makeBang(); c.turnRate = .5; }
  EV.next = location.hash.includes('saru') ? 4 : rand(45, 70);
}

/* ---------- 乱入の流れ ---------- */
const EV = { phase: 'away', t: 0, next: 90, seg: null, starer: null, wakeQ: [] };
const M_WATER = () => -.30 * MONKEY.size;
// 手前の飛び石 → ふちの手前でキョロキョロ → ぽちゃん → 湯の中をそーっと → 子たちの間へ
const M_PATH = [[-8.2, 6.5], [-4.9, 4.35], [-2.55, 3.5], [-1.8, 1.95], [-1.25, 1.2], [-.85, .65]];
const mLand = (x, z) => Math.max(0, groundHeight(x, z));
function mAt(i) { const [x, z] = M_PATH[i]; return V3(x, i >= 3 ? M_WATER() : mLand(x, z), z); }
function mMove(from, to, dur, o = {}) { EV.seg = { from, to, dur, k: 0, arc: o.arc || 0, walk: o.walk ?? 1, pace: o.pace || 9, face: o.face ?? true, sub: from.y < -.05 }; }
function mPhase(name) { EV.phase = name; EV.t = 0; EV.step = 0; }
function startVisit() {
  if (EV.phase !== 'away' || travel.who) return false;
  const m = MONKEY; m.pos.copy(mAt(0)); m.yaw = 2; m.root.visible = true; m.u.uWet.value = 0;
  m.M.set(1, 0, 0, 1); m.A.set(0, 1, 0, 0); m.arm.set(.15, .15); m.jt = undefined;
  mPhase('sneak'); mMove(mAt(0), mAt(1), 4.2, { pace: 7 }); return true;
}
function capyHold(c) { if (c.hold || c.state === 'travel') return; startAct(c, 'idle'); c.hold = true; c.turnRate = .5; }
function capyRelease(c) { if (!c.hold) return; c.hold = false; c.lookYaw = null; c.mouth = 0; c.bang.visible = false; startAct(c, 'idle'); c.dur = rand(4, 14); }
function yawTo(from, to) { return Math.atan2(to.x - from.x, to.z - from.z); }
/* 猿の方を向く。ただし驚いた顔が見えるよう、見ている人の側から大きくは背けない */
function capyLook(c, limit) { const view = Math.atan2(camera.position.x - c.pos.x, camera.position.z - c.pos.z), to = yawTo(c.pos, MONKEY.pos);
  c.lookYaw = view + clamp(Math.atan2(Math.sin(to - view), Math.cos(to - view)), -limit, limit); }
function capySurprise(c, big) {
  capyHold(c); if (!c.hold) return;
  Object.assign(c.g, { eye: 2, sleep: 0, lean: 0, twist: 0, nod: -.06, sq: 1.05 }); c.eyeV = 2; c.turnRate = 4; capyLook(c, .9); c.mouth = .42;
  c.jt = 0; c.jh = c.onLand ? .16 : (big ? .34 : .2); c.bang.visible = true; c.bangT = 0;
  if (!c.onLand) drop(c.pos.x, c.pos.z, .09, c.size * .55);
  SFX.squeak(c);
}
function placeBang(s, obj, t) { const k = Math.min(1, t / .25), pop = k < 1 ? k * 1.35 : 1 + .35 * Math.max(0, 1 - (t - .25) * 4);
  s.position.set(obj.root.position.x, obj.root.position.y + obj.size * 1.02 + .66, obj.root.position.z); s.scale.set(.56 * pop, .7 * pop, 1); }

function updateMonkey(dt, t) {
  const m = MONKEY;
  for (const c of CAPYS) if (c.bang.visible) { c.bangT += dt; placeBang(c.bang, c, c.bangT); if (c.bangT > 1.7) c.bang.visible = false; }
  if (EV.phase === 'away') { EV.next -= dt; if (EV.next <= 0 && !startVisit()) EV.next = 8; return; }
  EV.t += dt; travel.next = Math.max(travel.next, 25);
  let walk = 0, eyes = 1, mouth = 0, armL = .15, armR = .15, nod = 0, sq = 1, twist = 0, lookYaw = null, turn = 2.4;
  const S = EV.seg;
  if (S) {   // 移動
    S.k = Math.min(1, S.k + dt / S.dur); const k = S.k;
    m.pos.lerpVectors(S.from, S.to, k);
    if (S.arc) m.pos.y = lerp(S.from.y, S.to.y, smooth(.15, .85, k)) + Math.sin(k * PI) * S.arc;
    else if (S.from.y >= -.05 && S.to.y >= -.05) m.pos.y = mLand(m.pos.x, m.pos.z);
    walk = S.walk; if (S.face) lookYaw = yawTo(S.from, S.to); m.B.w += dt * S.pace;
    const sub = m.pos.y < -.07;
    if (sub !== S.sub) { S.sub = sub; drop(m.pos.x, m.pos.z, sub ? -.13 : .09, m.size * .55); SFX.plop(m, sub ? (EV.phase === 'flee' ? 1.2 : .45) : .8); }
    if (k >= 1) EV.seg = null;
  }
  const P = EV.phase;
  if (P === 'sneak') {          // そーっと現れる
    armL = armR = .5 + Math.sin(m.B.w) * .12; nod = .09;
    if (!S && EV.step === 0) { EV.step = 1; mMove(mAt(1), mAt(2), 2.4, { pace: 8 }); }
    else if (!S && EV.step === 1) { EV.step = 2; EV.t = 0; SFX.uki(m, 0); }
    else if (EV.step === 2) { walk = 0; const k = EV.t / 2.6; lookYaw = k < .35 ? .1 : k < .7 ? 3.6 : 2.6; sq = 1 + .05 * Math.sin(Math.min(1, k * 3) * PI); armL = armR = .2;
      if (EV.t > 2.6) { mPhase('dip'); mMove(mAt(2), mAt(3), .95, { arc: .62, walk: .3 }); } }
  } else if (P === 'dip') {     // 湯へ
    armL = armR = 1.0; eyes = 2;
    if (!S) { if (EV.step === 0) { EV.step = 1; mMove(mAt(3), mAt(4), 2.6, { pace: 4, walk: .5 }); } else if (EV.step === 1) { EV.step = 2; mMove(mAt(4), mAt(5), 3.4, { pace: 4, walk: .5 }); } else mPhase('soak'); }
    if (EV.step > 0) { armL = armR = .25; eyes = 1; nod = .06; twist = Math.sin(EV.t * 1.3) * .18; }
  } else if (P === 'soak') {    // しれっと一緒に入る
    lookYaw = -.08 + (CAPYS[0].viewTurn || 0); turn = 1.4;
    if (EV.t < 1.4) { eyes = 1; }
    else if (EV.t < 4.6) { eyes = 0; mouth = smooth(1.4, 1.9, EV.t) * (1 - smooth(3.9, 4.5, EV.t)); armL = armR = .2 + .75 * mouth; nod = -.1 * mouth; sq = 1 + .03 * mouth;
      if (!EV.step) { EV.step = 1; SFX.uki(m, 1); EV.dur = rand(17, 24); } }
    else { eyes = 2; nod = .04; twist = Math.sin(EV.t * .33) * .1; armL = armR = .05; }
    if (EV.t > (EV.dur || 20)) { mPhase('notice'); const c = [CAPYS[0], CAPYS[3], CAPYS[2]].find(c => c.state !== 'travel') || CAPYS[1]; EV.starer = c; capyHold(c);
      Object.assign(c.g, { eye: .55, sleep: 0, lean: 0 }); }
  } else if (P === 'notice') {  // 一匹が、じわじわ気づく
    const c = EV.starer; lookYaw = -.08 + (c.viewTurn || 0); turn = 1; eyes = 2; armL = armR = .05;
    c.turnRate = .42; if (EV.t > .8) { capyLook(c, .9); c.g.twist = Math.sign(Math.atan2(Math.sin(yawTo(c.pos, m.pos) - c.yaw), Math.cos(yawTo(c.pos, m.pos) - c.yaw))) * .22; }
    c.g.eye = EV.t < 1.6 ? .55 : EV.t < 1.75 ? 0 : EV.t < 2.3 ? 1 : EV.t < 2.45 ? 0 : 1.7;   // ぱち、ぱち、じーっ
    if (EV.t > 3.6) { eyes = 1; twist = Math.sign(c.pos.x - m.pos.x) * .42; }
    if (EV.t > 3.6 && !EV.step) { EV.step = 1; SFX.uki(m, 0); }
    if (EV.t > 5.1) { mPhase('boom'); capySurprise(c, true); m.jt = 0; m.bang.visible = true; m.bangT = 0; SFX.uki(m, 2); drop(m.pos.x, m.pos.z, .13, m.size * .6); SFX.plop(m, 1);
      EV.wakeQ = CAPYS.filter(o => o !== c).map(o => ({ c: o, at: .2 + o.pos.distanceTo(m.pos) * .09 + Math.random() * .15 })); }
  } else if (P === 'boom') {    // びっくり！
    eyes = 0; mouth = 1; armL = armR = 1.15 + Math.sin(EV.t * 22) * .2; sq = 1.04; lookYaw = (CAPYS[0].viewTurn || 0);  turn = 6;
    if (EV.t > 1.35) { mPhase('flee'); mMove(m.pos.clone(), mAt(4), .55, { pace: 24 }); EV.leg = 4; SFX.uki(m, 2); }
  } else if (P === 'flee') {    // ささっと帰る
    eyes = 0; mouth = .7; armL = .9 + Math.sin(EV.t * 24) * .45; armR = .9 - Math.sin(EV.t * 24) * .45; nod = .14; turn = 9;
    if (!EV.seg) { EV.leg--;
      if (EV.leg === 3) mMove(mAt(4), mAt(3), .5, { pace: 24 });
      else if (EV.leg === 2) mMove(mAt(3), mAt(2), .6, { arc: .72, walk: .4 });
      else if (EV.leg === 1) mMove(mAt(2), mAt(1), .6, { pace: 28 });
      else if (EV.leg === 0) mMove(mAt(1), mAt(0), 1.0, { pace: 28 });
      else { mPhase('after'); m.root.visible = false; m.bang.visible = false; if (CAM.follow === m) goHome(); } }
    if (EV.phase === 'flee' && Math.random() < dt * 14 && m.pos.y < -.05) drop(m.pos.x + rand(-.4, .4), m.pos.z + rand(-.4, .4), .08, .3);
  } else if (P === 'after') {   // 行ってしまった方を見送って、また元どおり
    if (EV.t > 1.6) for (const c of CAPYS) if (c.hold) { c.g.eye = 1; c.mouth = 0; c.g.sq = 1; }
    for (const [i, c] of CAPYS.entries()) if (c.hold && EV.t > 3 + i * .45) capyRelease(c);
    if (EV.t > 7) { CAPYS.forEach(capyRelease); mPhase('away'); EV.next = rand(160, 280); travel.next = rand(30, 70); EV.dur = 0; EV.starer = null; }
    return;
  }
  // 驚きの輪がひろがる
  if (EV.wakeQ.length && (EV.phase === 'boom' || EV.phase === 'flee')) { EV.wakeQ = EV.wakeQ.filter(w => { w.at -= dt; if (w.at > 0) return true; capySurprise(w.c, false); return false; }); }
  if (EV.phase === 'flee' || EV.phase === 'boom') for (const c of CAPYS) if (c.hold) { capyLook(c, .9); c.turnRate = 2.5; if (c.bangT > .9) { c.mouth = .2; c.g.sq = 1; } }
  // 体と表情
  if (lookYaw !== null) { const d = Math.atan2(Math.sin(lookYaw - m.yaw), Math.cos(lookYaw - m.yaw)); m.yaw += clamp(d, -dt * turn * 1.6, dt * turn * 1.6); }
  const k = 1 - Math.exp(-dt * 7);
  m.u.uWalk.value += (walk - m.u.uWalk.value) * k;
  m.arm.x += (armL - m.arm.x) * k; m.arm.y += (armR - m.arm.y) * k;
  m.A.x = Math.sin(t * 1.7); m.A.z += (twist - m.A.z) * k * .6; m.A.w += (nod - m.A.w) * k; m.A.y += (sq - m.A.y) * k;
  m.blinkT = (m.blinkT ?? 2) - dt; const blink = m.blinkT < .14 ? Math.sin(clamp((.14 - m.blinkT) / .28, 0, 1) * PI) : 0; if (m.blinkT < -.14) m.blinkT = rand(1.2, 4);
  m.M.set(eyes, mouth, blink, 1);
  let jump = 0; if (m.jt !== undefined) { m.jt += dt; const j = m.jt / .6; if (j < 1) jump = Math.sin(j * PI) * .5; else { m.jt = undefined; drop(m.pos.x, m.pos.z, -.14, m.size * .65); SFX.plop(m, 1); } }
  const inWater = m.pos.y < -.05, bob = inWater && !EV.seg ? Math.sin(t * 1.1 + 2) * .014 : 0;
  m.root.position.set(m.pos.x, m.pos.y + bob + jump, m.pos.z); m.root.rotation.y = m.yaw;
  m.root.rotation.z = Math.sin(m.B.w) * .11 * m.u.uWalk.value;
  m.u.uWet.value += ((m.root.position.y < -.05 ? 1 : 0) - m.u.uWet.value) * dt * (inWater ? 3 : .5);
  if (inWater) { m.rip = (m.rip || 0) - dt; if (m.rip <= 0) { m.rip = EV.seg ? .24 : 1.8; const a = rand(0, TAU); drop(m.pos.x + Math.cos(a) * .5, m.pos.z + Math.sin(a) * .5, EV.seg ? -.045 : .014, .28); } }
  if (m.bang.visible) { m.bangT += dt; placeBang(m.bang, m, m.bangT); if (m.bangT > 1.4) m.bang.visible = false; }
}
