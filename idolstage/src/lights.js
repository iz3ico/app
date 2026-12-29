// ムービングライトと霧の中の光線、照明の流れ
import * as THREE from 'three';
import { U, NS, mat } from './glsl.js';
import { Geo, clamp, lerp, rng } from './geo.js';
import { pbrMat } from './venue.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// 種類 f:天井手前の弧 r:天井の大きな光 b:背中側から頭上を越える g:足もと p:舞台の袖
export function makeLamps(q) {
  const L = [], add = (k, i, s, pos, o) => L.push({ k, i, s, pos, dir: V(0, -1, -.2), I: 0, w: 0, ...o });
  for (let i = -5; i <= 5; i++) { if (!i) continue; const a = i * .27; add('f', i, Math.sign(i), V(Math.sin(a) * 19, 16.6 - Math.abs(i) * .05, -14 - Math.cos(a) * 13), { ang: .036, len: 85, white: i % 2 ? 0 : .28 }); }
  for (let i = 0; i < 10; i++) { const a = (i - 4.5) * .34; add('r', i - 4.5, a < 0 ? -1 : 1, V(Math.sin(a) * 27, 26.4, -34 - Math.cos(a) * 23), { ang: .080, len: 75, white: i % 3 === 1 ? 1 : .8 }); }
  for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 5.2; add('b', i - 3.5, x < 0 ? -1 : 1, V(x, 14.6 - Math.abs(i - 3.5) * .3, 9.5), { ang: .026, len: 150, white: i % 2 ? .55 : .08 }); }
  for (const s of [-1, 1]) { add('g', s, s, V(s * 4.35, .62, -6.35), { ang: .05, len: 26, white: .15, big: 1 }); add('g', s * 2, s, V(s * 5.05, .62, -5.35), { ang: .045, len: 90, white: .3, big: 1.3 });
    for (let i = 0; i < 3; i++) add('p', s * (i + 1), s, V(s * 23, 7 + i * 4.4, 3.4), { ang: .034, len: 120, white: i === 1 ? .6 : .1 }); }
  return L;
}
export function buildFixtures(L) {
  const group = new THREE.Group(), BL = { c: [.028, .028, .032], r: .38 }, MT = { c: [.25, .25, .28], r: .3, m: 1 };
  const h = new Geo(); // 頭(前=+z)
  h.add(new THREE.CylinderGeometry(.235, .20, .34, 24), BL, 0, 0, .05, Math.PI / 2); h.add(new THREE.CylinderGeometry(.20, .13, .16, 24), BL, 0, 0, -.20, Math.PI / 2);
  h.add(new THREE.TorusGeometry(.236, .020, 8, 28), MT, 0, 0, .225); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; h.box(BL, Math.cos(a) * .215, Math.sin(a) * .215, -.05, .022, .06, .24, 0, 0, a + Math.PI / 2); }
  h.add(new THREE.CircleGeometry(.222, 28), { c: [1, 1, 1], e: 100 }, 0, 0, .232);
  const y = new Geo(); for (const s of [-1, 1]) { y.box(BL, s * .295, -.08, 0, .075, .56, .17); y.add(new THREE.CylinderGeometry(.075, .075, .05, 14), MT, s * .335, 0, 0, 0, 0, Math.PI / 2); }
  y.box(BL, 0, -.36, 0, .66, .08, .19);
  const b = new Geo(); b.box(BL, 0, -.52, 0, .54, .24, .44); b.box({ c: [.05, .05, .06], r: .15 }, 0, -.51, .222, .2, .1, .01); b.box({ c: [1, 1, 1], e: .5 }, 0, -.505, .229, .13, .03, .004); for (const s of [-1, 1]) b.box(MT, s * .29, -.50, 0, .03, .05, .26);
  const n = L.length, m = pbrMat(true), meshes = [h, y, b].map(x => { const s = x.build(), g = new THREE.InstancedBufferGeometry(); for (const k in s.attributes) g.setAttribute(k, s.attributes[k]);
    const M = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16), I = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('iM', M); g.setAttribute('iL', I); g.instanceCount = n; const o = new THREE.Mesh(g, m); o.frustumCulled = false; group.add(o); return { M, I }; });
  const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), sc = V(1, 1, 1);
  const update = () => { L.forEach((l, i) => { const up = l.k === 'g', yaw = Math.atan2(l.dir.x, l.dir.z), pit = -Math.asin(clamp(l.dir.y, -1, 1)), s = l.big || 1.35; sc.set(s, s, s);
      const P = l.big ? V(l.pos.x, .64 * s, l.pos.z) : l.pos;
      e.set(pit, yaw, 0); mt.compose(P, q.setFromEuler(e), sc); meshes[0].M.array.set(mt.elements, i * 16);
      e.set(0, yaw, up ? 0 : Math.PI); mt.compose(P, q.setFromEuler(e), sc); meshes[1].M.array.set(mt.elements, i * 16);
      e.set(0, up ? Math.PI : 0, up ? 0 : Math.PI); mt.compose(P, q.setFromEuler(e), sc); meshes[2].M.array.set(mt.elements, i * 16);
      for (const x of meshes) { x.I.array[i * 2] = l.I; x.I.array[i * 2 + 1] = l.white; } });
    for (const x of meshes) x.M.needsUpdate = x.I.needsUpdate = true; };
  return { group, update };
}
function noise3() { const N = 32, R = rng(3), d = new Uint8Array(N ** 3), lat = [4, 8, 16].map(n => ({ n, v: Float32Array.from({ length: n ** 3 }, R) }));
  const at = (l, x, y, z) => l.v[((x % l.n) * l.n + (y % l.n)) * l.n + (z % l.n)], sm = t => t * t * (3 - 2 * t);
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, a = .55; for (const l of lat) { const f = l.n / N, X = x * f, Y = y * f, Z = z * f, i = X | 0, j = Y | 0, k = Z | 0, u = sm(X - i), v = sm(Y - j), w = sm(Z - k);
    const c = (p, q) => lerp(at(l, i, j + p, k + q), at(l, i + 1, j + p, k + q), u); s += a * lerp(lerp(c(0, 0), c(1, 0), v), lerp(c(0, 1), c(1, 1), v), w); a *= .55; } d[(z * N + y) * N + x] = clamp(s / 1.02, 0, 1) * 255; }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
// 光線: 円すいと視線の交わる区間を求め、その中を刻んで霧の濃さを足す
export function buildBeams(L, steps) {
  const base = new THREE.CylinderGeometry(1, 1, 1, 14, 1); base.translate(0, .5, 0); const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position);
  const n = L.length, A = k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute(k, a); return a; }, a0 = A('iA'), a1 = A('iB'), a2 = A('iC'); g.instanceCount = n;
  const uD = { tD: { value: null }, uHasD: { value: 0 }, uInv: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2(1, 1) }, tN: { value: noise3() } };
  const m = mat({ defines: { ST: steps }, uniforms: uD, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.BackSide,
    vertexShader: /* glsl */`in vec4 iA,iB,iC;out vec3 vP;flat out vec4 A,B,C;
void main(){A=iA;B=iB;C=iC;vec3 d=iB.xyz,u=normalize(cross(d,abs(d.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),v=cross(u,d);float s=position.y*iC.w,r=(.16*iC.z+s*iB.w)*1.12;
vP=iA.xyz+d*(s-.3*(1.-position.y))+(u*position.x+v*position.z)*r;gl_Position=iC.x<.004?vec4(9.,9.,9.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: /* glsl */`in vec3 vP;flat in vec4 A,B,C;uniform sampler2D tD;uniform highp sampler3D tN;uniform float uHasD;uniform mat4 uInv;uniform vec2 uRes;
void main(){vec3 ro=cameraPosition,rd=normalize(vP-ro);vec3 D=B.xyz;float k=B.w,r0=.16*C.z,L=C.w;
 vec3 ap=A.xyz-D*(r0/k);float c2=1./(1.+k*k);              // 円すいの頂点はレンズの奥
 vec3 co=ro-ap;float dd=dot(rd,D),cd=dot(co,D);float a=dd*dd-c2,b=dd*cd-dot(rd,co)*c2,c=cd*cd-dot(co,co)*c2,h=b*b-a*c;
 float t0=0.,t1=1e4;
 if(h<0.){if(a<0.)discard;}else{h=sqrt(h);float x=(-b-h)/a,y=(-b+h)/a;float lo=min(x,y),hi=max(x,y);
  if(a<0.){t0=max(t0,lo);t1=min(t1,hi);}else if(dd>0.)t0=max(t0,hi);else t1=min(t1,lo);}
 float s0=r0/k,s1=s0+L;                                      // 長さで切る
 if(abs(dd)>1e-4){float x=(s0-cd)/dd,y=(s1-cd)/dd;t0=max(t0,min(x,y));t1=min(t1,max(x,y));}
 if(uHasD>.5){vec2 uv=gl_FragCoord.xy/uRes;float z=texture(tD,uv).r;vec4 w=uInv*vec4(uv*2.-1.,z*2.-1.,1.);t1=min(t1,length(w.xyz/w.w-ro));}
 if(t1<=t0)discard;float dt=(t1-t0)/float(ST),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float sum=0.,nr=0.;
 for(int i=0;i<ST;i++){vec3 p=ro+rd*(t0+dt*(float(i)+j));vec3 q=p-ap;float s=dot(q,D),r=length(q-D*s),R=s*k;float x=r/R;
  float prof=exp(-x*x*3.4)*smoothstep(1.,.72,x);float l=s-s0;
  float fall=(1.+1.6*exp(-l*.16))/(1.+l*.050+l*l*.0011)*smoothstep(L,L*.45,l);
  vec3 nq=p*vec3(.030,.042,.030);float n=texture(tN,nq+vec3(uT*.006,-uT*.004,uT*.003)).r*.65+texture(tN,nq*3.1-vec3(uT*.017,.0,uT*.011)).r*.35;
  float q1=prof*fall*(.22+1.5*smoothstep(.30,.78,n))*step(uClip*.02-50.*(1.-uClip),p.y)*exp(-max(length(p-ro)-20.,0.)*.007)*smoothstep(1.,17.,length(p-ro));sum+=q1;nr+=q1*exp(-l*.055);}
 // 光の向きによる散乱(こちらへ向くほど明るい)
 float g=.30,cs=dot(rd,-D);float ph=(1.-g*g)/pow(1.+g*g-2.*g*cs,1.5)*.55+.35;
 vec3 col=mix(uMain,mix(uDeep*2.2,uWhite,.72),C.y*.8);col=mix(col*.42+uDeep*1.25,col,clamp(nr/max(sum,1e-5)*1.25,0.,1.));  // 霧の奥ほど藍へ沈む
float v=sum*dt*C.x*ph*1.38;if(!(v>=0.&&v<20.))v=0.;outC=vec4(min(col*v,vec3(8.)),1.);}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; const scene = new THREE.Scene(); scene.add(mesh);
  const update = () => { L.forEach((l, i) => { a0.setXYZW(i, l.pos.x, l.big ? .64 * l.big : l.pos.y, l.pos.z, 0); a1.setXYZW(i, l.dir.x, l.dir.y, l.dir.z, l.ang * (l.zoom || 1)); a2.setXYZW(i, l.I, l.white, l.big || 1.35, l.len); }); a0.needsUpdate = a1.needsUpdate = a2.needsUpdate = true; };
  return { scene, mesh, u: uD, update };
}
// まぶしさ: こちらを向いた灯体の光芒
export function buildGlare(L) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const n = L.length + 1, a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('iA', a); g.setAttribute('iB', b); g.instanceCount = n;
  const m = mat({ transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthWrite: false, depthTest: false, vertexShader: /* glsl */`in vec4 iA,iB;out vec2 vQ;flat out vec4 vB;
void main(){vQ=position.xy;vB=iB;vec4 v=viewMatrix*vec4(iA.xyz,1.);v.xy+=position.xy*iA.w;gl_Position=iB.x<.01?vec4(9.,9.,9.,1.):projectionMatrix*v;}`, fragmentShader: /* glsl */`in vec2 vQ;flat in vec4 vB;
void main(){float r=length(vQ),e=smoothstep(1.,.55,r);float a=atan(vQ.y,vQ.x);
 float c=exp(-r*r*vB.w*60.)*2.6+exp(-r*7.)*.42+exp(-r*2.6)*.055;
 float st=(pow(abs(cos(a*3.+.26)),90.)+.45*pow(abs(cos(a*4.)),160.))*exp(-r*3.4)*.55*vB.z;
 st+=pow(.5+.5*sin(a*37.+sin(a*11.)*3.),3.)*exp(-r*6.)*.16*vB.z;
 vec3 col=mix(uMain,uWhite,vB.y);outC=vec4((mix(col,uWhite,exp(-r*r*vB.w*70.)*.8)*c+col*st)*e*vB.x,1.);}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.userData.noReflect = false; const d = V(0, 0, 0);
  const update = cam => { L.forEach((l, i) => { d.subVectors(cam, l.pos); const D = d.length(); const f = Math.max(0, d.divideScalar(D).dot(l.dir)); const o = .25 * (l.big || 1.35); a.setXYZW(i, l.pos.x + l.dir.x * o, (l.big ? .64 * l.big : l.pos.y) + l.dir.y * o, l.pos.z + l.dir.z * o, .9 + D * .075); b.setXYZW(i, l.k === 'b' && l.pos.z > cam.z ? 0 : l.I * (.34 + .75 * f ** 5), l.white, .3 + f ** 4, 1.6); });
    const k = L.length, K = U.uKeyP.value; a.setXYZW(k, K.x, K.y, K.z, 12); b.setXYZW(k, U.uKey.value * 1.15, .45, 1, 3.2); a.needsUpdate = b.needsUpdate = true; };
  return { mesh, update };
}

// ---- 照明の流れ。灯体は「狙う場所」へゆっくり首を振る ----
const GA = (l, t) => [l.s * (3.4 + Math.abs(l.i) * 1.1 + Math.sin(t * .21 + l.i) * .8), 4.6 + Math.sin(t * .17 + l.i * 2) * 1.1, 6];   // 足もと: 舞台へ向けた逆光
const PROG = [
  // 0 会場をなでる
  { f: 1, r: .75, b: .8, g: .7, p: .55, key: 1, aim: (l, t) => l.k === 'f' ? [l.i * 6.8 + Math.sin(t * .23 + l.i) * 5, 1, -34 + Math.cos(t * .19 + l.i * .8) * 12] : l.k === 'r' ? [l.i * 9 + Math.sin(t * .13 + l.i) * 9, 0, -52 + Math.cos(t * .11 + l.i * 1.7) * 16] : l.k === 'b' ? [l.i * 13 + Math.sin(t * .17) * 12, 21 + Math.sin(t * .21 + l.i) * 7, -110] : l.k === 'g' ? GA(l, t) : [-l.s * 10 + Math.sin(t * .15 + l.i) * 16, 12 + l.pos.y, -80] },
  // 1 大きな扇
  { f: .9, r: .5, b: 1.15, g: 1, p: .8, key: .85, aim: (l, t) => { const o = 1 + .28 * Math.sin(t * .33); return l.k === 'f' ? [l.i * 9.5 * o, 4, -42] : l.k === 'r' ? [l.i * 12, 2, -58 + Math.sin(t * .2) * 10] : l.k === 'b' ? [l.i * 21 * o, 30, -100] : l.k === 'g' ? GA(l, t) : [l.s * 26 * o, 26, -90]; } },
  // 2 交差
  { f: .85, r: .65, b: .7, g: .8, p: .6, key: .9, aim: (l, t) => { const w = Math.sin(t * .28); return l.k === 'f' ? [-l.i * 5 + w * 9, 2, -44 - Math.abs(l.i) * 4] : l.k === 'r' ? [-l.i * 5 + w * 8, 0, -46] : l.k === 'b' ? [-l.i * 9 + w * 14, 17, -108] : l.k === 'g' ? GA(l, t) : [-l.s * (30 + w * 10), 25, -86]; } },
  // 3 あなたへ集まる
  { f: 1.15, r: .45, b: .55, g: .55, p: .5, key: 1.3, aim: (l, t) => l.k === 'f' ? [U.uMe.value.x + l.i * .95 + Math.sin(t * .3 + l.i) * .8, U.uMe.value.y, U.uMe.value.z - 5.4 + Math.cos(t * .27 + l.i) * .8] : l.k === 'r' ? [l.i * 5, 0, -26 + Math.sin(t * .2 + l.i) * 8] : l.k === 'b' ? [l.i * 11, 27, -110] : l.k === 'g' ? GA(l, t) : [l.s * 18, 22, -90] },
  // 4 光の海だけ(照明を落とす)
  { f: .16, r: .22, b: .24, g: .12, p: .15, key: .28, aim: (l, t) => l.k === 'b' ? [l.i * 15 + Math.sin(t * .1 + l.i) * 9, 23, -108] : l.k === 'g' ? GA(l, t) : l.k === 'p' ? [l.s * 20, 20, -90] : [l.i * 8, 0, -50 + Math.sin(t * .12 + l.i) * 10] },
  // 5 白い光
  { f: .8, r: 1, b: .95, g: .75, p: .7, key: 1.15, white: .45, aim: (l, t) => l.k === 'f' ? [l.i * 8 + Math.sin(t * .2) * 6, 3, -50] : l.k === 'r' ? [l.i * 7 + Math.sin(t * .16 + l.i * 2) * 14, 0, -48 + Math.cos(t * .16 + l.i * 2) * 18] : l.k === 'b' ? [l.i * 17, 25 + Math.sin(t * .25) * 8, -106] : l.k === 'g' ? GA(l, t) : [Math.sin(t * .18 + l.i) * 26, 24, -92] },
];
const ORDER = [0, 1, 3, 2, 4, 5, 0, 2, 1, 4, 3, 5];
export class Show {
  constructor(L) { this.L = L; this.t = -1; this.pi = 0; this.pt = 0; this.wh = 0; this.v = V(0, 0, 0); this.base = L.map(l => l.white); this.fast = 1; this.wave = 20; }
  start() { this.t = 0; this.pi = 0; this.pt = 0; }
  // 開演: 0暗転 1.5〜10 奥から灯る 9〜 舞台が染まる 11.5〜 光線が広がる 13〜 揺れ始める
  update(dt, cam) {
    const s = (a, b) => { const x = clamp((this.t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, on = this.t >= 0; if (on) this.t += dt;
    const T = U.uT.value, open = this.t < 0;
    U.uShow.value = open ? 0 : lerp(0, 1, clamp((this.t - 1.6) / 9.4, 0, 1)); const lit = open ? .16 : lerp(.16 * (1 - s(0, 1.4)), 1, s(8.8, 13)); U.uMotion.value = open ? 0 : s(12.5, 18);
    U.uLed.value = open ? .10 : lerp(.10 * (1 - s(0, 1.2)), .8 + .1 * Math.sin(T * .3), s(9.4, 13));
    if (on && this.t > 14) { this.pt += dt; if (this.pt > 21) { this.pt = 0; this.pi = (this.pi + 1) % ORDER.length; } }
    const P = PROG[open ? 0 : ORDER[this.pi]], k = 1 - Math.exp(-dt * .85), kd = 1 - Math.exp(-dt * .9);
    this.lv ??= { f: 0, r: 0, b: 0, g: 0, p: 0, key: 0 }; for (const n in this.lv) this.lv[n] += (P[n] - this.lv[n]) * (this.t < 14 ? 1 : k); this.wh += ((P.white || 0) - this.wh) * k;
    U.uLit.value = lit * (.55 + .45 * Math.min(1, this.lv.f)); 
    const bg = { f: s(10.2, 12.4), r: s(9, 12.5), b: s(11.4, 13), g: s(11, 12.6), p: s(11.8, 13.4) }, pulse = 1 + .07 * Math.sin(U.uBeat.value * Math.PI) * U.uMotion.value;
    U.uKey.value = open ? .20 : lerp(.20 * (1 - s(0, 1.2)), this.lv.key, s(8.6, 11.5)) * pulse;
    for (let i = 0; i < this.L.length; i++) { const l = this.L[i]; let [x, y, z] = P.aim(l, T);
      if (!open && this.t < 13.5 && (l.k === 'b' || l.k === 'p')) { const u = s(11.2, 13.5); y = lerp(2, y, u); x *= .3 + .7 * u; }  // 光線が開いていく
      this.v.set(x, y, z).sub(l.pos).normalize(); l.dir.lerp(this.v, l.seen ? kd : 1).normalize(); l.seen = 1;
      const br = .86 + .14 * Math.sin(T * .7 + i * 1.7); let I = this.lv[l.k] * br * bg[l.k];
      if (open) I = l.k === 'r' ? .30 * br * (Math.abs(l.i) < 3 ? 1 : .5) : l.k === 'f' && Math.abs(l.i) > 2 ? .20 * br : 0;
      l.I += (I - l.I) * (this.t < 0 || this.t > 14 ? k * 1.6 : 1 - Math.exp(-dt * 5)); l.white = clamp(this.base[i] + this.wh, 0, .92); }
    // 客席と舞台を実際に照らす12本
    let n = 0; const G = { f: 1.05, r: 2.0, g: 0 }; for (const l of this.L) { if (n >= NS) break; if (l.k !== 'f' && !(l.k === 'r' && Math.abs(l.i) < 1.6)) continue;
      U.uSpP.value[n].set(l.pos.x, l.pos.y, l.pos.z, l.I * G[l.k]); U.uSpD.value[n].set(l.dir.x, l.dir.y, l.dir.z, Math.cos(Math.atan(l.ang * 1.25))); U.uSpC.value[n].lerpVectors(U.uMain.value, U.uWhite.value, l.white); n++; }
    if (U.uMotion.value > .9) { this.wave -= dt; if (this.wave < 0) { this.wave = 48; this.wv = -2.6; } } if (this.wv !== undefined) { this.wv += dt * .62; U.uWave.value = this.wv; if (this.wv > 2.8) { this.wv = undefined; U.uWave.value = -9; } }
  }
}
