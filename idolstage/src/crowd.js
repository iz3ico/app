// 観客とペンライト。近い席=立体の人(腕は2本の骨)、中・遠=立体から焼いた絵の板+腕、光る棒は全員に1〜2本。
import * as THREE from 'three';
import { U, mat, POSE } from './glsl.js';
import { rng, lerp } from './geo.js';
import { bowl, open, TIERS, ARENA_Y, AISLES } from './venue.js';

// ---- 立体の人(1種類の体+髪型ちがい) ----
function person(style, seg) {
  const P = [], N = [], B = [], C = [];  // 位置 法線 骨 色の種類(0髪 .5服 1肌)
  const put = (g, bone, kind, f) => { if (g.index) g = g.toNonIndexed(); if (f) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, ...v); } }
    g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); B.push(bone); C.push(typeof kind === 'function' ? kind(p.getX(i), p.getY(i), p.getZ(i)) : kind); } };
  const S = (r, w = seg, h = Math.ceil(seg * .7)) => new THREE.SphereGeometry(r, w, h);
  // 胴: 高さごとの断面
  const rows = [[.0, .10, .09], [.45, .13, .10], [.80, .165, .12], [1.0, .145, .10], [1.18, .175, .115], [1.32, .205, .11], [1.40, .175, .095], [1.45, .07, .065]];
  const cyl = new THREE.CylinderGeometry(1, 1, 1, seg, rows.length - 1, true);
  put(cyl, 0, .5, (x, y, z) => { const i = Math.round((.5 + y) * (rows.length - 1)), r = rows[i]; return [x * r[1] * (Math.abs(x) > .8 ? 1.04 : 1), r[0], z * r[2] + (i === 4 || i === 5 ? .012 : 0)]; });
  put(new THREE.CylinderGeometry(.052, .06, .13, 8, 1, true), 0, 1, (x, y, z) => [x, y + 1.475, z]);
  // 頭: あご・ほお・鼻
  put(S(.105, seg + 2), 7, 1, (x, y, z) => { const k = y < 0 ? 1 - (-y / .105) ** 2 * .30 : 1; const nose = Math.exp(-((x / .016) ** 2 + ((y + .012) / .03) ** 2)) * (z > 0 ? .02 : 0); return [x * .80 * k, y * 1.16 + 1.605, z * .92 * (y < 0 ? 1 - (-y / .105) * .10 : 1) + nose]; });
  // 髪
  const cap = (gx, gy, gz, cut) => put(S(.118, seg + 2), 7, 0, (x, y, z) => { let Y = y, Z = z; if (z > .02 && y < cut) { Z = Math.min(z, .035); } return [x * gx, Y * gy + 1.622, Z * gz - .008]; });
  if (style === 0) cap(.88, 1.08, .96, .045);
  if (style === 1) { cap(.92, 1.08, 1, .04); put(S(.12, seg), 7, 0, (x, y, z) => [x * .98, y * 1.0 + 1.545, Math.min(z, .02) * .95 - .012]); }                                   // ボブ
  if (style === 2) { cap(.90, 1.08, 1, .04); put(S(.12, seg), 7, 0, (x, y, z) => [x * .98, y * 1.9 + 1.45, Math.min(z, .012) * .85 - .02]); }                                 // ロング
  if (style === 3) { cap(.88, 1.08, .98, .05); for (const s of [-1, 1]) put(S(.05, 8), 7, 0, (x, y, z) => [x * .9 + s * .125, y * 2.6 + 1.53, z - .03]); }                 // 二つ結び
  if (style === 4) { put(S(.12, seg + 2), 7, .5, (x, y, z) => [x * .9, Math.max(y, .012) * 1.02 + 1.63, z * .98]); put(new THREE.CylinderGeometry(.075, .08, .012, 10), 7, .5, (x, y, z) => [x, y + 1.648, z + .085]); cap(.86, 1, .92, .07); } // 帽子
  if (style === 5) { cap(.90, 1.08, 1, .045); put(S(.055, 8), 7, 0, (x, y, z) => [x, y + 1.76, z - .03]); }                                                               // お団子
  // 腕: y=0..1 が骨に沿う
  for (const s of [0, 3]) {
    put(new THREE.CylinderGeometry(.040, .052, 1, 7, 1, true), 1 + s, (x, y) => y < .25 ? .5 : 1, (x, y, z) => [x, y + .5, z]);
    put(new THREE.CylinderGeometry(.027, .040, 1, 7, 1, true), 2 + s, 1, (x, y, z) => [x, y + .5, z]);
    put(S(.040, 7), 3 + s, 1, (x, y, z) => [x * .85, y * 1.15, z]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 1)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 1));
  return g;
}

const LOCAL = /* glsl */`
in vec3 iP; in vec4 iS;
void basis(out vec3 X,out vec3 Z){vec3 t=cameraPosition-iP;t.y=0.;Z=normalize(t+vec3((iS.y-.5)*6.,0.,0.));X=vec3(Z.z,0.,-Z.x);}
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
  const R = rng(77), near = [[], [], [], [], [], []], groups = [];
  const seat = (x, y, z) => [x, y, z, R(), R(), R(), R()];
  const G = (name, mirror) => { const g = { name, mirror, d: [] }; groups.push(g); return g; };
  // アリーナ(平らな席、通路つき)
  const ar = G('arena', false), nz = q.near;
  const pitch = q.pitch;
  for (let z = -12.1, row = 0; z > -86; z -= .82, row++) {
    if (Math.abs(z + 36) < 1.1 || Math.abs(z + 60) < 1.1) continue;
    for (let x = -46; x <= 46; x += pitch) {
      const px = x + (row & 1) * pitch * .5 + (R() - .5) * .30, pz = z + (R() - .5) * .26, a = Math.abs(px);
      const u = Math.abs(px) / 40.5, v = Math.abs(pz + 44) / 46.5; if (u ** 2.5 + v ** 2.5 > .97) continue;
      if (a < .75 || Math.abs(a - 12.5) < .7 || Math.abs(a - 25) < .7) continue;
      const s = seat(px, ARENA_Y, pz);
      if (z > nz && a < q.nearX + (-z - 12) * .9) near[(R() * 6) | 0].push(s); else ar.d.push(s);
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
  const m3 = near3dMat(); near.forEach((d, i) => { total += d.length; add(person(i, q.seg), d, m3, false, 0); add(geoL, d, mL, true, 2); });
  return { group, total, near: near.reduce((a, b) => a + b.length, 0) };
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
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: CLOTH + /* glsl */`
in vec3 vP,vX,vZ,vSp,vQ;in vec2 vU;flat in vec4 vS;in float vH,vOn;uniform sampler2D tA;
void main(){vec3 n;float k;
 if(vQ.z<.5){vec4 a=texture(tA,vU);if(a.a<.5)discard;a.rgb/=a.a;n=vec3(a.rg*2.-1.,0.);k=a.b;}else{n=vec3(vU.x*.9,.2,0.);k=vU.y<.3?.5:1.;}
 n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));
 vec3 alb=k<.5?mix(hairCol(vS),clothCol(vS),k*2.):mix(clothCol(vS),skinCol(vS),k*2.-1.);
 vec3 c=lit(alb,n,vX,vZ,vSp,vOn,vH,0.)*smoothstep(-.2,1.15,vH);
 outC=vec4(air(c,vP),1.);}` });

const near3dMat = () => mat({ side: THREE.DoubleSide, vertexShader: POSE + LOCAL + /* glsl */`
in float aB,aC;out vec3 vP,vX,vZ,vSp,vNl,vHd;flat out vec4 vS;out float vH,vOn,vK,vBn;
void main(){Pose P=pose(iP,iS);vec3 X,Z;basis(X,Z);float h=bodyH();vS=iS;vOn=P.on;vK=aC;vBn=aB;vec3 l,n=normal;vHd=position-vec3(0.,1.605,0.);
 vec3 sh=vec3(P.sway,P.hop,0.);
 if(aB<.5){l=position;l.x+=P.sway*smoothstep(.3,1.4,l.y);l.y+=P.hop;}
 else if(aB>6.5){float a=P.sway*2.4+(iS.x-.5)*.16;float c=cos(a),s=sin(a);vec3 r=position-vec3(0.,1.47,0.);r.xy=mat2(c,-s,s,c)*r.xy;n.xy=mat2(c,-s,s,c)*n.xy;l=r+vec3(0.,1.47,0.)+sh;}
 else{float sd=aB<3.5?1.:-1.,b=aB<3.5?aB:aB-3.;vec3 S=vec3(sd*.175,1.37,.01)+sh,H=clampArm(S,(sd>0.?P.hR:P.hL)+sh),E=elbow(S,H,sd);
  vec3 a=b<1.5?S:E,c=b<1.5?E:H,d=normalize(c-a+1e-5);vec3 u=normalize(cross(d,vec3(.13,.21,.97))),v=cross(u,d);
  if(b>2.5){l=H+u*position.x+d*position.y+v*position.z;n=u*n.x+d*n.y+v*n.z;}
  else{l=mix(a,c,position.y)+u*position.x+v*position.z;n=normalize(u*n.x+v*n.z);}}
 vH=l.y;vNl=n;l*=h;vec3 w=iP+X*l.x+vec3(0.,l.y,0.)+Z*l.z;vP=w;vX=X;vZ=Z;vSp=spotAt(iP+vec3(0.,1.4,0.),Z*.8+vec3(0.,.6,0.),.45);
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: CLOTH + /* glsl */`
in vec3 vP,vX,vZ,vSp,vNl,vHd;flat in vec4 vS;in float vH,vOn,vK,vBn;
void main(){vec3 n=normalize(vNl);float k=vK;vec3 alb=k<.5?mix(hairCol(vS),clothCol(vS),k*2.):mix(clothCol(vS),skinCol(vS),k*2.-1.);
 float eye=0.;
 if(vBn>6.5&&k>.9&&vHd.z>.03){vec2 f=vec2(abs(vHd.x),vHd.y); // 顔: 目・まゆ・笑った口
  float e=length((f-vec2(.034,.012))/vec2(.0150,.0125));alb=mix(alb,vec3(.015),smoothstep(1.,.75,e));eye=smoothstep(.45,.2,length((f-vec2(.030,.018))/vec2(.0100,.0100)));
  alb*=1.-.75*smoothstep(1.,.6,length((f-vec2(.036,.040-abs(f.x-.036)*.2))/vec2(.020,.005)));
  float mo=length((vec2(f.x,vHd.y+.058+f.x*f.x*-14.))/vec2(.026,.012+.010*vS.y));alb=mix(alb,vec3(.20,.03,.04),smoothstep(1.,.75,mo));
  alb+=vec3(.12,.0,.01)*exp(-dot((f-vec2(.05,-.028))*42.,(f-vec2(.05,-.028))*42.));}
 vec3 c=lit(alb,n,vX,vZ,vSp,vOn,vH,0.)*smoothstep(-.1,1.1,vH);c+=uPen*eye*vOn*.35;
 if(k<.1){vec3 t=normalize(vec3(n.x,n.y-.4,n.z));c+=mix(uMain,uWhite,.4)*pow(max(0.,1.-abs(t.y-.35)),14.)*(uKey*.05+uShow*.04);}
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
 gl_Position=show<.01&&ds>40.?vec4(9.,9.,9.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: /* glsl */`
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
