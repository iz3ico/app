// 観客とペンライト。近い席=立体の人(腕は2本の骨)、中・遠=立体から焼いた絵の板+腕、光る棒は全員に1〜2本。
import * as THREE from 'three';
import { U, mat, POSE } from './glsl.js';
import { rng, lerp } from './geo.js';
import { seatOK } from './walk.js';
import { bowl, open, TIERS, ARENA_Y, AISLES } from './venue.js';

// ---- 立体の人(1種類の体+髪型ちがい) ----
function person(style, seg, hi) {
  const P = [], N = [], B = [], C = [];  // 位置 法線 骨 色の種類(0髪 .5服 1肌)
  const put = (g, bone, kind, f) => { if (f) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, ...v); } }
    g.computeVertexNormals(); if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); B.push(bone); C.push(typeof kind === 'function' ? kind(p.getX(i), p.getY(i), p.getZ(i)) : kind); } };
  const S = (r, w = seg, h = Math.ceil(seg * .7)) => new THREE.SphereGeometry(r, w, h);
  // 胴: 高さごとの断面
  const rows = [[.0, .10, .09], [.45, .13, .10], [.80, .165, .12], [1.0, .145, .10], [1.18, .175, .115], [1.32, .205, .11], [1.40, .175, .095], [1.45, .07, .065]];
  const cyl = new THREE.CylinderGeometry(1, 1, 1, seg, rows.length - 1, true);
  put(cyl, 0, .5, (x, y, z) => { const i = Math.round((.5 + y) * (rows.length - 1)), r = rows[i]; return [x * r[1] * (Math.abs(x) > .8 ? 1.04 : 1), r[0], z * r[2] + (i === 4 || i === 5 ? .012 : 0)]; });
  put(new THREE.CylinderGeometry(.052, .06, .13, 8, 1, true), 0, 1, (x, y, z) => [x, y + 1.475, z]);
  const ex = (x, y, a, b, c, d) => Math.exp(-(((x - a) / c) ** 2) - ((y - b) / d) ** 2);
  // 頭: あご・ほお・鼻
  if (hi) put(S(.105, 34, 30), 7, 1, (x, y, z) => { const u = y / .105, k = u < 0 ? 1 - u * u * .36 : 1, f = z > 0 ? 1 : 0, a = Math.abs(x);
    const d = ex(x, y, 0, -.020, .011, .011) * .015 + ex(x, y, 0, .002, .009, .026) * .008 - ex(a, y, .036, .006, .017, .013) * .006 + ex(x, y, 0, -.044, .019, .009) * .005 + ex(x, y, 0, -.084, .022, .014) * .007 + ex(a, y, .046, -.026, .022, .02) * .004;
    return [x * .80 * k, y * 1.16 + 1.605, z * .90 * (u < 0 ? 1 + u * .08 : 1) + d * f]; });
  else put(S(.105, seg + 2), 7, 1, (x, y, z) => { const k = y < 0 ? 1 - (-y / .105) ** 2 * .30 : 1; const nose = Math.exp(-((x / .016) ** 2 + ((y + .012) / .03) ** 2)) * (z > 0 ? .02 : 0); return [x * .80 * k, y * 1.16 + 1.605, z * .92 * (y < 0 ? 1 - (-y / .105) * .10 : 1) + nose]; });
  // 髪
  const cap = (gx, gy, gz, cut) => put(S(.118, seg + 2), 7, 0, (x, y, z) => { let Y = y, Z = z; if (z > .02 && y < cut) { Z = Math.min(z, .035); } return [x * gx, Y * gy + 1.622, Z * gz - .008]; });
  if (style === 0) cap(.88, 1.08, .96, .045);
  if (style === 1) { cap(.92, 1.08, 1, .04); put(S(.12, seg), 7, 0, (x, y, z) => [x * .98, y * 1.0 + 1.545, Math.min(z, .02) * .95 - .012]); }                                   // ボブ
  if (style === 2) { cap(.90, 1.08, 1, .04); put(S(.12, seg), 7, 0, (x, y, z) => [x * .98, y * 1.9 + 1.45, Math.min(z, .012) * .85 - .02]); }                                 // ロング
  if (style === 3) { cap(.88, 1.08, .98, .05); for (const s of [-1, 1]) put(S(.05, 8), 7, 0, (x, y, z) => [x * .9 + s * .125, y * 2.6 + 1.53, z - .03]); }                 // 二つ結び
  if (style === 4) { put(S(.12, seg + 2), 7, .5, (x, y, z) => [x * .9, Math.max(y, .012) * 1.02 + 1.63, z * .98]); put(new THREE.CylinderGeometry(.075, .08, .012, 10), 7, .5, (x, y, z) => [x, y + 1.648, z + .085]); cap(.86, 1, .92, .07); } // 帽子
  if (style === 5) { cap(.90, 1.08, 1, .045); put(S(.055, 8), 7, 0, (x, y, z) => [x, y + 1.76, z - .03]); }                                                               // お団子
  if (hi && style !== 0) for (const s of [-1, 1]) put(S(.03, 10, 10), 7, 0, (x, y, z) => [x * .42 + s * (.081 - Math.max(0, -y) * .25), y * (style === 1 ? 2.3 : 3.1) + 1.60, z * 1.0 + .036]);   // 横の髪
  // 腕: y=0..1 が骨に沿う
  for (const s of [0, 3]) {
    if (hi) { put(S(.057, 12, 8), 1 + s, .5, (x, y, z) => [x, y / .28, z]); put(S(.0405, 10, 7), 2 + s, 1, (x, y, z) => [x, y / .28, z]);
      const fg = (r, l, x, y, z, rx, rz) => { const c = new THREE.CapsuleGeometry(r, l, 3, 7); c.translate(0, l / 2, 0); c.rotateX(rx); c.rotateZ(rz); c.translate(x, y, z); put(c, 3 + s, 1); };
      if (s) { put(S(.04, 12, 9), 6, 1, (x, y, z) => [x * .98, y * 1.15 + .044, z * .42]); for (let i = 0; i < 4; i++) fg(.0088, [.050, .062, .058, .044][i], -.029 + i * .0195, .080 + (i === 1 || i === 2 ? .006 : 0), 0, .16, -(i - 1.5) * -.10); fg(.0105, .042, .034, .030, .006, .1, -.75); }
      else { put(S(.036, 12, 9), 3, 1, (x, y, z) => [x * 1.02, y * 1.1 + .034, z * .92]); for (let i = 0; i < 4; i++) fg(.0098, .034, .020, .010 + i * .0165, .030, 0, Math.PI / 2); fg(.0108, .034, -.026, .058, .026, .1, -1.1); } }
    put(new THREE.CylinderGeometry(.040, .052, 1, 7, 1, true), 1 + s, (x, y) => y < .25 ? .5 : 1, (x, y, z) => [x, y + .5, z]);
    put(new THREE.CylinderGeometry(.027, .040, 1, 7, 1, true), 2 + s, 1, (x, y, z) => [x, y + .5, z]);
    if (!hi) put(S(.040, 7), 3 + s, 1, (x, y, z) => [x * .85, y * 1.15, z]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 1)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 1));
  return g;
}

const LOCAL = /* glsl */`
in vec3 iP; in vec4 iS;
void basis(out vec3 X,out vec3 Z){vec3 t=cameraPosition-iP;t.y=0.;Z=normalize(t+vec3((iS.y-.5)*6.*clamp((length(t)-3.)/14.,0.,1.),0.,0.));X=vec3(Z.z,0.,-Z.x);}
float bodyH(){return .90+.15*iS.z;}
vec3 clampArm(vec3 S,vec3 h){vec3 d=h-S;float l=length(d);return S+d*min(1.,.53/max(l,.01));}
vec3 elbow(vec3 S,vec3 H,float sd){vec3 d=H-S;float l=length(d);float k=sqrt(max(.0756-l*l*.25,0.));vec3 pl=normalize(vec3(sd*.75,-.55,.25));pl=normalize(pl-d*dot(pl,d)/max(l*l,1e-4));return S+d*.5+pl*k;}
`;
const CLOTH = /* glsl */`
vec3 clothCol(vec4 s){float r=h11(s.x*311.+s.w*17.);return r<.36?mix(uMain,vec3(.9),.35)*.55:r<.62?vec3(.035,.034,.04):r<.80?vec3(.55,.54,.56):r<.90?vec3(.10,.12,.2):vec3(.28,.2,.19);}
vec3 hairCol(vec4 s){float r=h11(s.y*197.+s.z*31.);return r<.66?vec3(.012,.010,.011):r<.9?vec3(.05,.026,.016):vec3(.17,.10,.055);}
vec3 skinCol(vec4 s){return mix(vec3(.62,.40,.30),vec3(.78,.56,.45),h11(s.z*71.));}
// 人にあたる光: 舞台からの光+回るスポット+自分と周りのペンライト
vec3 lit(vec3 alb,vec3 n,vec3 X,vec3 Z,vec3 spot,float on,float h,float up){
  vec3 N=normalize(X*n.x+vec3(0.,n.y,0.)+Z*n.z);
  float own=on*exp(-abs(h-1.62)*2.2)*(.35+.65*max(0.,dot(n,normalize(vec3(.35,.25,.9)))));
  vec3 c=uDeep*(.10+1.5*uLit)*(.6+.4*n.y);
  c+=uPen*(own*.60+uShow*.10*(.55+.45*n.y)*smoothstep(.9,1.6,h));
  c+=mix(uMain,uWhite,.4)*uLed*.16*max(n.z,0.);
  float rim=pow(1.-clamp(n.z,0.,1.),2.5);c+=mix(uMain,uWhite,.35)*rim*(uKey*.10*max(n.y+.3,0.)+uShow*.16);
  return alb*(c*.50+spot*.75)+rim*spot*.04;}
`;
export function buildCrowd(renderer, q) {
  const R = rng(77), groups = [];
  const seat = (x, y, z) => [x, y, z, R(), R(), R(), R()];
  const G = (name, mirror) => { const g = { name, mirror, d: [] }; groups.push(g); return g; };
  // アリーナ(平らな席、通路つき)
  const ar = G('arena', false);
  const pitch = q.pitch;
  for (let z = -3.08, row = 0; z > -86; z -= .82, row++) {
    if ((Math.abs(z + 36) < 1.1 && !(z < -36)) || Math.abs(z + 60) < 1.1) continue;
    for (let x = -46; x <= 46; x += pitch) {
      const px = x + (row & 1) * pitch * .5 + (R() - .5) * .30, pz = z + (R() - .5) * .26, a = Math.abs(px);
      const u = Math.abs(px) / 40.5, v = Math.abs(pz + 44) / 46.5; if (u ** 2.5 + v ** 2.5 > .97) continue;
      if (!seatOK(px, pz) || (z > -11.5 && a > 27) || (a < .75 && z < -40) || Math.abs(a - 12.5) < .7 || Math.abs(a - 25) < .7) continue;
      const s = seat(px, ARENA_Y, pz);
      ar.d.push(s);
    }
  }
  // スタンド
  const sect = Array.from({ length: 6 }, (_, i) => G('stand' + i, true)), v = new THREE.Vector3(), w = new THREE.Vector3();
  for (const T of TIERS) for (let r = 0; r < T.rows; r++) {
    const off = T.off + r * T.d + .42, y = T.y + r * T.h; let t = 0;
    while (t < Math.PI * 2) {
      bowl(t, off, v); bowl(t + .002, off, w); const l = v.distanceTo(w) / .002; const dt = pitch / Math.max(l, 8);
      const f = (t / (Math.PI * 2) * AISLES) % 1, gap = .62 / (l * Math.PI * 2 / AISLES); t += dt;
      if (open(v) || f < gap || f > 1 - gap) continue;
      const a = Math.atan2(v.x, -v.z + 2); const k = Math.max(0, Math.min(5, Math.floor((a + 1.9) / 3.8 * 6)));
      sect[k].d.push(seat(v.x + (R() - .5) * .14, y, v.z + (R() - .5) * .14));
    }
  }
  // 焼きつけ: 立体の人を正面から撮って板の絵にする
  const atlas = bake(renderer);
  const geoB = card([[0], [1], [2]]), geoF = card([[0]]), geoL = card([[3], [4]]);
  const group = new THREE.Group(), reflect = [];
  const mB = bodyMat(atlas), mL = lightMat();
  const inst = (base, d) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    const a = new Float32Array(d.length * 3), b = new Float32Array(d.length * 4); d.forEach((s, i) => { a.set(s.slice(0, 3), i * 3); b.set(s.slice(3), i * 4); });
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = d.length;
    const bx = new THREE.Box3(); d.forEach(s => bx.expandByPoint(v.set(s[0], s[1] + 1.2, s[2]))); g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 1.6; return g; };
  let total = 0;
  const add = (base, d, m, mirror, order) => { if (!d.length) return; const x = new THREE.Mesh(inst(base, d), m); x.userData.noReflect = !mirror; x.renderOrder = order; group.add(x); return x; };
  for (const g of groups) { total += g.d.length; g.d.sort((a, b) => b[2] - a[2]); const close = g.name === 'arena' ? s => s[2] > q.arm : () => false;
    add(geoB, g.d.filter(close), mB, false, 1); add(geoF, g.d.filter(s => !close(s)), mB, false, 1); add(geoL, g.d, mL, true, 2); }
  // 近くの人は、いる場所と向きに合わせて立体に入れ替える(板のほうはシェーダーの uNear で消す)
  const m3 = near3dMat(), tier = [[q.seg, false, 420], [20, true, 60]].map(([sg, hi, cap]) => Array.from({ length: 6 }, (_, i) => { const base = person(i, sg, hi), g = new THREE.InstancedBufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', a); g.setAttribute('iS', b); g.instanceCount = 0;
    const x = new THREE.Mesh(g, m3); x.frustumCulled = false; x.userData.noReflect = true; group.add(x); return { g, a, b, cap, n: 0, x }; }));
  const cand = ar.d, out = { group, total, near: 0, close: 0, around: [] }; let lx = 1e9, lz = 0, ly = 0;
  out.update = (x, z, yaw, half) => { const dy = Math.atan2(Math.sin(yaw - ly), Math.cos(yaw - ly)); if (Math.hypot(x - lx, z - lz) < .5 && Math.abs(dy) < .22) return; lx = x; lz = z; ly = yaw;
    U.uNear.value.set(x, z, q.r3d); for (const t of tier) for (const m of t) m.n = 0; out.around.length = 0; out.near = out.close = 0; const fx = -Math.sin(yaw), fz = -Math.cos(yaw), cs = Math.cos(Math.min(3.1, half + .5));
    for (const s of cand) { const dx = s[0] - x, dz = s[2] - z, d2 = dx * dx + dz * dz; if (d2 > q.r3d * q.r3d + .5) continue; const d = Math.sqrt(d2); if (d < 7) out.around.push(s); if (d > 3.2 && (dx * fx + dz * fz) / d < cs) continue;
      const hi = d < q.rHi, m = tier[hi ? 1 : 0][(s[6] * 5.99) | 0]; if (m.n >= m.cap) continue; m.a.array.set(s.slice(0, 3), m.n * 3); m.b.array.set(s.slice(3), m.n * 4); m.n++; out.near++; if (hi) out.close++; }
    for (const t of tier) for (const m of t) { m.g.instanceCount = m.n; m.x.visible = m.n > 0; m.a.needsUpdate = m.b.needsUpdate = true; } };
  return out;
}
function card(parts) { const p = [], ix = []; parts.forEach(([k], i) => { for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) p.push(u, v, k); const o = i * 4; ix.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }

function bake(renderer) {
  const W = 128, H = 256, rt = new THREE.WebGLRenderTarget(W * 6, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-.36, .36, 1.80, 0, -2, 2); cam.position.z = 1; cam.updateMatrixWorld();
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'in float aB,aC;out vec3 vN;out float vC;out float vB;out vec3 vL;void main(){vB=aB;vN=normal;vC=aC;vL=position;vec3 p=position;if(aB>.5&&aB<6.5)p=vec3(9.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'precision highp float;in vec3 vN,vL;in float vC,vB;out vec4 o;void main(){vec3 n=normalize(vN);o=vec4(n.x*.5+.5,n.y*.5+.5,vC,1.);}' });
  const oc = new THREE.Color(); renderer.getClearColor(oc); const oa = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor(0x808080, 0); renderer.clear(); const ac = renderer.autoClear; renderer.autoClear = false;
  for (let i = 0; i < 6; i++) { const x = new THREE.Mesh(person(i, 18), m); x.frustumCulled = false; sc.add(x); rt.viewport.set(i * W, 0, W, H); rt.scissor.set(i * W, 0, W, H); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(sc, cam); sc.remove(x); x.geometry.dispose(); }
  rt.scissorTest = false; rt.viewport.set(0, 0, W * 6, H); renderer.autoClear = ac; renderer.setRenderTarget(null); renderer.setClearColor(oc, oa);
  return rt.texture;
}
const bodyMat = atlas => mat({ uniforms: { tA: { value: atlas } }, side: THREE.DoubleSide, vertexShader: POSE + LOCAL + /* glsl */`
out vec3 vP,vX,vZ,vSp,vQ;out vec2 vU;flat out vec4 vS;out float vH,vOn;
void main(){Pose P=pose(iP,iS);vec3 X,Z;basis(X,Z);float h=bodyH();vec3 q=position;vS=iS;vOn=P.on;vec3 l;vQ=vec3(q.xy,q.z);
 if(q.z<.5){l=vec3(q.x*.36+P.sway*q.y,q.y*1.80+P.hop,0.);vU=vec2((q.x*.5+.5+floor(iS.w*5.99))/6.,q.y);}
 else{float sd=q.z<1.5?1.:-1.;vec3 S=vec3(sd*.175+P.sway,1.37+P.hop,.02),H=clampArm(S,q.z<1.5?P.hR:P.hL),E=elbow(S,H,sd);
  vec3 d=normalize((H-S).xy==vec2(0.)?vec3(0.,1.,0.):H-S);vec2 nn=normalize(vec2(-d.y,d.x)+1e-4);
  l=(q.y<.5?S:H)+vec3(nn*q.x*(q.y<.5?.05:.034),0.);l=mix(l,l+(E-(S+H)*.5)*.6,.0);vU=vec2(q.x,q.y);}
 vH=l.y;l*=h;vec3 w=iP+X*l.x+vec3(0.,l.y,0.)+Z*(l.z+(q.z>.5?.05:0.));vP=w;vX=X;vZ=Z;vSp=spotAt(iP+vec3(0.,1.4,0.),Z*.8+vec3(0.,.6,0.),.45);
 gl_Position=iP.y<-1.&&distance(iP.xz,uNear.xy)<uNear.z?vec4(9.,9.,9.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: CLOTH + /* glsl */`
in vec3 vP,vX,vZ,vSp,vQ;in vec2 vU;flat in vec4 vS;in float vH,vOn;uniform sampler2D tA;
void main(){vec3 n;float k;
 if(vQ.z<.5){vec4 a=texture(tA,vU);if(a.a<.5)discard;a.rgb/=a.a;n=vec3(a.rg*2.-1.,0.);k=a.b;}else{n=vec3(vU.x*.9,.2,0.);k=vU.y<.3?.5:1.;}
 n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));
 vec3 alb=k<.5?mix(hairCol(vS),clothCol(vS),k*2.):mix(clothCol(vS),skinCol(vS),k*2.-1.);
 vec3 c=lit(alb,n,vX,vZ,vSp,vOn,vH,0.)*smoothstep(-.2,1.15,vH);
 outC=vec4(air(c,vP),1.);}` });

const near3dMat = () => mat({ side: THREE.DoubleSide, vertexShader: POSE + LOCAL + /* glsl */`
in float aB,aC;out vec3 vP,vX,vZ,vSp,vNl,vHd;flat out vec4 vS;out float vH,vOn,vK,vBn,vEx;
void main(){Pose P=pose(iP,iS);vec3 X,Z;basis(X,Z);float h=bodyH();vS=iS;vOn=P.on;vEx=P.ex;vK=aC;vBn=aB;vec3 l,n=normal;vHd=position-vec3(0.,1.605,0.);
 vec3 sh=vec3(P.sway,P.hop,0.);vec2 to=vec2(length(cameraPosition.xz-iP.xz),cameraPosition.y-iP.y-1.58*h);
 if(aB<.5){l=position;l.x+=P.sway*smoothstep(.3,1.4,l.y);l.y+=P.hop;}
 else if(aB>6.5){float a=P.sway*2.4+(iS.x-.5)*.20;float c=cos(a),s=sin(a);vec3 r=position-vec3(0.,1.47,0.);r.xy=mat2(c,-s,s,c)*r.xy;n.xy=mat2(c,-s,s,c)*n.xy;
  float t=clamp(atan(to.y,to.x),-.2,.75)*.72*smoothstep(18.,6.,to.x);c=cos(t);s=sin(t);r.yz=vec2(r.y*c+r.z*s,r.z*c-r.y*s);n.yz=vec2(n.y*c+n.z*s,n.z*c-n.y*s);l=r+vec3(0.,1.47,0.)+sh;}
 else{float sd=aB<3.5?1.:-1.,b=aB<3.5?aB:aB-3.;vec3 S=vec3(sd*.175,1.37,.01)+sh,H=clampArm(S,(sd>0.?P.hR:P.hL)+sh),E=elbow(S,H,sd);
  vec3 a=b<1.5?S:E,c=b<1.5?E:H,d=normalize(c-a+1e-5);if(b>2.5)d=normalize(mix(d,sd>0.?P.dR:P.dL,sd>0.?.85:.35*P.ex));vec3 u=normalize(cross(d,vec3(.13,.21,.97))),v=cross(u,d);
  if(b>2.5){l=H+u*position.x+d*(position.y-.03)+v*position.z;n=u*n.x+d*n.y+v*n.z;}
  else{l=mix(a,c,position.y)+u*position.x+v*position.z;n=normalize(u*n.x+v*n.z+d*n.y*.3);}}
 vH=l.y;vNl=n;l*=h;vec3 w=iP+X*l.x+vec3(0.,l.y,0.)+Z*l.z;vP=w;vX=X;vZ=Z;vSp=spotAt(iP+vec3(0.,1.4,0.),Z*.8+vec3(0.,.6,0.),.45);
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: CLOTH + /* glsl */`
in vec3 vP,vX,vZ,vSp,vNl,vHd;flat in vec4 vS;in float vH,vOn,vK,vBn,vEx;
float ell(vec2 p,vec2 r){float k=length(p/r);float w=fwidth(k)+.02;return smoothstep(1.+w,1.-w,k);}
float ln(float d,float w){float a=fwidth(d)+.0004;return smoothstep(w+a,w-a,abs(d));}
void main(){vec3 n=normalize(vNl);float k=vK;vec3 hair=hairCol(vS),skin=skinCol(vS);vec3 alb=k<.5?mix(hair,clothCol(vS),k*2.):mix(clothCol(vS),skin,k*2.-1.);
 float shine=0.,dc=length(vP-cameraPosition),fine=smoothstep(9.,4.,dc),hr=0.;float r1=h11(vS.x*53.+vS.y*17.),r2=h11(vS.w*91.+vS.z*7.);
 if(vBn>6.5&&k<.2)hr=1.;
 if(vBn>6.5&&k>.9&&vHd.z>.0){vec2 f=vec2(abs(vHd.x),vHd.y),q=vHd.xy;vec3 lip=mix(skin*vec3(.95,.55,.55),vec3(.62,.12,.16),.35+.4*r2);
  // ほお・鼻のかげ
  alb=mix(alb,alb*vec3(1.12,.62,.62),.55*exp(-dot((f-vec2(.047,-.022))/vec2(.017,.012),(f-vec2(.047,-.022))/vec2(.017,.012)))*(.6+.6*vEx));
  alb*=1.-.35*ell(f-vec2(.0065,-.0265),vec2(.0035,.0022));alb*=1.-.13*exp(-pow((q.y+.031)/.004,2.)-pow(q.x/.013,2.));
  // 目: 白目・ひとみ・光・まつげ。うれしい時は細める人もいる
  float sm=step(.62,r1)*smoothstep(.4,.8,vEx),op=mix(1.,.0,sm);vec2 e=f-vec2(.0335,.0065);float arch=e.x*e.x*22.;
  float up=.0098*(.88+.24*r2)-arch,lo=-.0078+arch*.75;float in1=smoothstep(-.0006,.0006,up-e.y)*smoothstep(-.0006,.0006,e.y-lo)*step(abs(e.x),.0185)*op;
  vec2 g=vec2((q.x>0.?1.:-1.)*e.x,e.y)-vec2(0.,.0006);vec3 ic=mix(vec3(.035,.014,.008),vec3(.12,.055,.025),r2);
  vec3 ey=mix(vec3(.78,.76,.78),ic*(.6+1.6*smoothstep(.004,-.007,g.y)),ell(g,vec2(.0082,.0092)));ey=mix(ey,vec3(.004),ell(g,vec2(.0042,.0048)));ey*=.55+.45*smoothstep(.0,.006,up-e.y);
  float hl=max(ell(g-vec2(-.0026,.0034),vec2(.0024,.0024)),.7*ell(g-vec2(.0030,-.0036),vec2(.0014,.0014)));
  alb=mix(alb,ey,in1);shine=hl*in1;
  float lash=ln(e.y-up-.0006,.0013+.0009*smoothstep(-.012,.016,e.x))*step(abs(e.x),.0190)*op;lash=max(lash,.45*ln(e.y-lo,.0005)*step(abs(e.x-.004),.0125)*op);lash=max(lash,.35*ln(e.y-up-.0050,.0004)*step(abs(e.x),.0165)*op);
  lash=max(lash,sm*ln(e.y-.0045+e.x*e.x*30.,.0013)*step(abs(e.x),.0165));alb=mix(alb,vec3(.018,.009,.008),lash);
  vec2 b=f-vec2(.0345,.0300+.004*vEx);alb=mix(alb,hair*1.6+vec3(.015),.72*ln(b.y+b.x*b.x*16.-b.x*.05,.0019)*step(abs(b.x),.0190));
  // 口: ふだんは笑い、近くでは大きくあけて叫ぶ
  float yl=.5+.5*sin(uT*(3.+2.*r1)+r2*9.),o=mix(.0030+.004*r2*step(.5,r1),.0115+.0065*yl,vEx),mw=mix(.0215,.0165+.003*r1,vEx);vec2 m=vec2(q.x,q.y+.0500+o*.45-q.x*q.x*mix(16.,7.,vEx));
  float mo=ell(m,vec2(mw,o));alb=mix(alb,lip,ell(m,vec2(mw+.0028,o+.0036))*.8);vec3 inn=vec3(.10,.012,.018);inn=mix(inn,vec3(.42,.12,.13),ell(m+vec2(0.,o*.75),vec2(mw*.62,o*.55)));inn=mix(inn,vec3(.72,.70,.68),smoothstep(o*.50,o*.62,m.y)*step(.0045,o));alb=mix(alb,inn,mo);
  // 前髪: 額にかかる束
  float bx=q.x*(1.+.0*r1),sw=(r2-.5)*.05,cut=.036+.010*r1+abs(bx-sw)*-.22*step(.35,r2)-pow(abs(bx)/.085,3.)*.05;cut+=.0075*(abs(fract(bx*62.+r1*3.)-.5)*2.-.5)+.004*sin(bx*210.+r2*9.);
  float bg=smoothstep(-.0012,.0012,q.y-cut);alb*=1.-.30*smoothstep(cut-.016,cut,q.y);if(bg>.0){alb=mix(alb,hair,bg);hr=bg;}
 }
 if(hr>0.){float a=atan(vHd.x,vHd.z+.02);float st=vn(vec2(a*34.,vHd.y*7.))*.6+vn(vec2(a*90.,vHd.y*11.))*.4;alb=mix(alb,alb*(.45+1.25*st),hr*fine);n=normalize(n+vX*0.+vec3((st-.5)*.5*fine*hr,0.,0.));}
 // 服: しわ・えり・胸の印
 if(vBn<.5&&k<.75){float w=vn(vec2(vHd.x*16.+vHd.y*7.,vHd.y*11.))+.5*vn(vec2(vHd.x*34.-vHd.y*20.,vHd.y*19.));n=normalize(n+vec3((w-.75)*.55,(vn(vHd.yx*21.)-.5)*.35,0.)*fine);
  vec2 p=vec2(vHd.x,vHd.y+.365)*13.;float mk=0.;if(vNl.z>.2&&r1<.72){if(r2<.4){p=p*.85+vec2(0.,.55);p.x=abs(p.x);float hh=p.y+p.x>1.?length(p-vec2(.25,.75))-.3536:min(length(p-vec2(0.,1.)),length(p-.5*max(p.x+p.y,0.)))*sign(p.x-p.y);mk=smoothstep(.02,-.02,hh);}
   else if(r2<.75){float yy=fract(p.y*.9);mk=step(abs(p.y),.75)*smoothstep(.1,.14,yy)*smoothstep(.5,.46,yy)*step(abs(p.x),.95-.3*step(0.,p.y));}
   else{float cr=abs(fract(p.x*.95+.5)-.5)*1.15;mk=step(abs(p.x),.80)*step(-.45,p.y)*step(p.y,.02+cr);}}
  vec3 ink=dot(alb,vec3(.33))>.3?uMain*.35:mix(uWhite,uMain,.35)*.8;alb=mix(alb,ink,mk*.85);
  // すその線と、下の服(デニム・黒・白)、足のあいだの影
  float bt=smoothstep(.004,-.004,vHd.y+.735+.012*sin(vHd.x*30.+r1*9.));if(bt>0.){float rb=h11(vS.y*131.+vS.x*7.);vec3 bc=rb<.45?vec3(.05,.075,.16):rb<.75?vec3(.022,.022,.028):vec3(.36,.33,.33);bc*=.8+.4*w*fine;bc*=1.-.8*smoothstep(.014,.002,abs(vHd.x+.002))*smoothstep(-.80,-.92,vHd.y);alb=mix(alb,bc,bt);}
  alb*=1.-.45*smoothstep(-.70,-.733,vHd.y)*(1.-bt);
  alb*=1.-.4*ln(vHd.y+.172+vHd.x*vHd.x*-6.,.004)*step(.0,vNl.z);}
 vec3 c=lit(alb,n,vX,vZ,vSp,vOn,vH,0.)*smoothstep(-.1,1.1,vH);
 // 目の前のファンには、自分を追う光のこぼれが届く
 vec3 N=normalize(vX*n.x+vec3(0.,n.y,0.)+vZ*n.z);float ml=uMe.w*smoothstep(7.,1.5,length(vP.xz-uMe.xz));vec3 L=normalize(vec3(uMe.x,uMe.y+2.6,uMe.z)-vP);
 c+=alb*mix(uWhite,uMain,.38)*ml*(max(dot(N,L),0.)*.42+.07);
 c+=(uWhite*.75+uPen*.5)*shine*(.35+.65*uShow);
 if(hr>.3){vec3 t=normalize(vec3(n.x,n.y-.4,n.z));c+=mix(uMain,uWhite,.4)*pow(max(0.,1.-abs(t.y-.35)),14.)*(uKey*.05+uShow*.04+ml*.05)*hr;}
 outC=vec4(air(c,vP),1.);}` });

// ペンライト: 透ける筒の中が光る。遠くでは1画素より細くせず、そのぶん明るさを下げる
const lightMat = () => mat({ side: THREE.DoubleSide, vertexShader: POSE + LOCAL + /* glsl */`
out vec3 vP;out vec2 vU;out float vF,vR,vV;
void main(){Pose P=pose(iP,iS);vec3 X,Z;basis(X,Z);float h=bodyH();bool L=position.z>3.5;
 vec3 sh=vec3(P.sway,P.hop,0.),S=vec3((L?-1.:1.)*.175,1.37,.01)+sh;vec3 H=clampArm(S,(L?P.hL:P.hR)+sh),d=L?P.dL:P.dR;
 vec3 w=iP+(X*H.x+vec3(0.,H.y,0.)+Z*H.z)*h+vec3(0.,uClip*step(iP.y,-1.)*1.25,0.),D=normalize(X*d.x+vec3(0.,d.y,0.)+Z*d.z);
 vec3 tc=cameraPosition-w;float ds=length(tc);float hw=.0235,ln=.40,px=uPx*ds;float ww=max(hw,px*.62);
 float show=(L?P.two:1.)*P.on;
 vec3 sd=normalize(cross(D,tc)+1e-5);float v=position.y*(ln+ww)-.09;
 w+=D*v+sd*position.x*ww;
 vU=vec2(position.x,v);vR=ww;vF=pow(hw/ww,.40)*show*(.82+.36*iS.z);vV=smoothstep(.5,3.,hw/px);vP=w;
 gl_Position=(show<.01&&ds>40.)||(L&&P.two<.5)?vec4(9.,9.,9.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: /* glsl */`
in vec3 vP;in vec2 vU;in float vF,vR,vV;
void main(){if(uClip>.5&&vP.y<.015)discard;
 float y=vU.y,e=.31-vR;vec2 q=vec2(vU.x*vR,y-clamp(y,-.09+vR*.3,e));if(length(q)>vR)discard;
 float r=abs(vU.x),c=sqrt(max(0.,1.-r*r));
 float tube=smoothstep(.0,.012,y);
 // 芯は白く、縁へ行くほど担当カラーが濃い
 float along=.78+.22*smoothstep(.0,.30,y);
 vec3 g=uPen*(1.9+4.0*c)*along+uWhite*(pow(c,4.)*1.5+smoothstep(.93,1.,r)*.25)*mix(.60,1.,vV);
 vec3 grip=vec3(.012)+uPen*.05*c+uWhite*.05*pow(c,12.);
 vec3 col=mix(grip,g*vF*1.15,tube);
 vec3 v=vP-cameraPosition;float d=length(v);float f=1.-exp(-max(d-4.,0.)*.0046);
 outC=vec4(mix(col,airCol(vP,v/d),f*.8),1.);}` });
