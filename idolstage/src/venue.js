// ドーム、客席の段、ステージ、つり物、LEDスクリーン
import * as THREE from 'three';
import { U, mat, PBR } from './glsl.js';
import { Geo, lerp, rng } from './geo.js';
import { RUN, frontZ } from './walk.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// 客席の外形(角の丸い楕円)。ステージの後ろは開ける
export const BOWL = { cz: -44, a: 40, b: 46, e: 2.5 };
export function bowl(t, off, out = V(0, 0, 0)) {
  const c = Math.cos(t), s = Math.sin(t), k = 2 / BOWL.e;
  return out.set(Math.sign(c) * Math.abs(c) ** k * (BOWL.a + off), 0, BOWL.cz + Math.sign(s) * Math.abs(s) ** k * (BOWL.b + off));
}
export const open = p => p.z > -14 && Math.abs(p.x) < 31;    // ステージの両脇より内側は席を置かない
// 段: 始まりの奥行き・高さ、列数、1列の奥行きと高さ
export const TIERS = [
  { off: 1.5, y: .9, rows: 22, d: .86, h: .40 },
  { off: 19.5, y: 13.4, rows: 13, d: .84, h: .56 },
  { off: 31.5, y: 24.2, rows: 16, d: .84, h: .66 },
];
export const ARENA_Y = -2.2;
export const AISLES = 34;

const CONC = { c: [.13, .13, .15], r: .85 }, DARK = { c: [.035, .035, .045], r: .6 }, STEEL = { c: [.22, .225, .25], r: .62, m: .7 }, BLACK = { c: [.022, .022, .026], r: .42 };
const GLOW = { c: [1, 1, 1], e: 2.2 }, WGLOW = { c: [1, 1, 1], e: -1.4 }, CHROME = { c: [.6, .62, .66], r: .16, m: 1 }, GLASS = { c: [.05, .055, .07], r: .06, m: .6 };

export function buildVenue() {
  const g = new Geo(), group = new THREE.Group();
  // --- 客席の段 ---
  const N = 200, ts = []; for (let i = 0; i <= N; i++) ts.push(i / N * Math.PI * 2);
  const strip = (s, o0, y0, o1, y1) => { for (let i = 0; i < N; i++) {
    const a = bowl(ts[i], o0), b = bowl(ts[i + 1], o0); if (open(a) || open(b)) continue;
    const c = bowl(ts[i + 1], o1), d = bowl(ts[i], o1); a.y = b.y = y0; c.y = d.y = y1; g.quad(s, a, d, c, b);
  } };
  TIERS.forEach((T, k) => {
    for (let r = 0; r < T.rows; r++) {
      const o = T.off + r * T.d, y = T.y + r * T.h;
      strip(CONC, o, y - T.h, o, y); strip(CONC, o, y, o + T.d, y);
    }
    const oe = T.off + T.rows * T.d, ye = T.y + (T.rows - 1) * T.h;
    strip(DARK, oe, ye, oe, ye + 3.4);                                        // 後ろの通路の壁
    const y0 = T.y - T.h;
    if (k) {                                                                    // 張り出しの前面と発光帯
      strip(DARK, T.off - .5, y0 - 1.6, T.off - .5, T.y + .85); strip(CONC, T.off - .5, T.y + .85, T.off - .2, T.y + .85); strip(DARK, T.off - .2, y0, T.off - .2, T.y + .85);
      strip(DARK, T.off + 9, y0 - 1.2, T.off - .5, y0 - 1.6);                  // 下面
    } else { strip(DARK, T.off - .1, -2.2, T.off - .1, T.y + .95); strip(CONC, T.off - .1, T.y + .95, T.off, T.y + .95); };
  });
  // ボックス席の窓(中段の下)と出入口の明かり
  const R = rng(5);
  for (let i = 0; i < 150; i++) { const t = i / 150 * Math.PI * 2, p = bowl(t, 20.3), q = bowl(t + .004, 20.3); if (open(p)) continue;
    const ry = Math.atan2(q.x - p.x, q.z - p.z); const on = R() < .32;
    g.box(on ? { c: [1, .8, .62], e: 0, r: .5 } : GLASS, p.x, 11.1, p.z, .12, 1.15, 1.7, 0, ry, 0);
    if (on) g.box({ c: [1, 1, 1], e: -.28 }, p.x * .998, 11.15, p.z + (44 + p.z) * -.002, .13, .8, 1.3, 0, ry, 0); }
  for (const [off, y] of [[20.2, 9.6], [31.2, 21.6], [45.2, 35.6]]) for (let i = 0; i < 34; i++) { const t = (i + .5) / 34 * Math.PI * 2, p = bowl(t, off); if (open(p)) continue;
    const q = bowl(t + .004, off); g.box({ c: [1, 1, 1], e: -.5 }, p.x, y, p.z, .1, .22, .8, 0, Math.atan2(q.x - p.x, q.z - p.z), 0); }
  // 柵(アリーナ最前)
  const fence = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.3)), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]); g.box(STEEL, (a[0] + b[0]) / 2, -1.22, (a[1] + b[1]) / 2, L, .05, .05, 0, ry, 0); g.box(BLACK, (a[0] + b[0]) / 2, -1.72, (a[1] + b[1]) / 2, L, .84, .02, 0, ry, 0);
    for (let i = 0; i <= n; i++) g.box(STEEL, lerp(a[0], b[0], i / n), -1.7, lerp(a[1], b[1], i / n), .05, .96, .05, 0, ry, 0); };
  const fo = x => [x, frontZ(x) - .9 * (Math.abs(x) > 8.5 ? 1.1 : 1)], fw = RUN.w + .27, fr = RUN.r + .34;
  for (const s of [-1, 1]) { fence(fo(s * fw), fo(s * 8.5)); fence(fo(s * 8.52), fo(s * 22)); fence(fo(s * fw), [s * fw, RUN.cz + Math.sqrt(fr * fr - fw * fw)]); }
  { const a0 = Math.asin(fw / fr), n = 14; for (let i = 0; i < n; i++) { const p = k => { const a = lerp(a0, Math.PI * 2 - a0, k / n); return [Math.sin(a) * fr, RUN.cz + Math.cos(a) * fr]; }; fence(p(i), p(i + 1)); } }
  // 花道(なだらかに下りる)とセンターステージ
  { const DK = { c: [.17, .17, .19], r: .10, m: .95 }, w = RUN.w, y = RUN.y, ze = RUN.cz + 2.6, tilt = Math.atan2(-y, RUN.z0 - RUN.z1), ln = Math.hypot(y, RUN.z0 - RUN.z1), zm = (RUN.z0 + RUN.z1) / 2;
    g.quad(DK, V(-w, 0, RUN.z0), V(w, 0, RUN.z0), V(w, y, RUN.z1), V(-w, y, RUN.z1)); g.quad(DK, V(-w, y, RUN.z1), V(w, y, RUN.z1), V(w, y, ze), V(-w, y, ze));
    for (const s of [-1, 1]) { g.quad(BLACK, V(s * w, 0, RUN.z0), V(s * w, y, RUN.z1), V(s * w, -2.2, RUN.z1), V(s * w, -2.2, RUN.z0)); g.quad(BLACK, V(s * w, y, RUN.z1), V(s * w, y, ze), V(s * w, -2.2, ze), V(s * w, -2.2, RUN.z1));
      const x = s * (w - .07); g.box(GLOW, x, y / 2 + .012, zm, .045, .016, ln, -tilt, 0, 0); g.box(GLOW, x, y + .010, (RUN.z1 + ze) / 2, .045, .016, RUN.z1 - ze); g.box(CHROME, s * w, y / 2, zm, .05, .05, ln, -tilt, 0, 0); g.box(CHROME, s * w, y, (RUN.z1 + ze) / 2, .05, .05, RUN.z1 - ze); g.box({ c: [1, 1, 1], e: 1.2 }, s * (w + .012), -1.75, (RUN.z0 + ze) / 2, .01, .05, RUN.z0 - ze); }
    const SO = { c: [1, 1, 1], e: .75 }; for (let z = RUN.z1 - 1; z > ze + 1; z -= 1.6) for (const s of [-1, 1]) g.box(SO, s * .30, y + .006, z, .022, .008, .92, 0, s * .82, 0);
    g.add(new THREE.CylinderGeometry(RUN.r, RUN.r, 1.1, 64), DK, 0, -1.652, RUN.cz); g.add(new THREE.TorusGeometry(RUN.r, .03, 6, 72), CHROME, 0, y, RUN.cz, Math.PI / 2);
    for (const [r, t, e] of [[RUN.r - .1, .024, 2.2], [2.15, .013, 1], [2.02, .007, .8]]) g.add(new THREE.TorusGeometry(r, t, 6, 72), { c: [1, 1, 1], e }, 0, y - .002, RUN.cz, Math.PI / 2);
    for (let i = 0; i < 5; i++) { const p = k => { const a = k * Math.PI * .8; return V(Math.sin(a) * 1.9, y + .002, RUN.cz + Math.cos(a) * 1.9); }; g.bar({ c: [1, 1, 1], e: 1 }, p(i), p(i + 1), .011); }
    g.add(new THREE.TorusGeometry(RUN.r + .012, .02, 6, 72), { c: [1, 1, 1], e: 1.2 }, 0, -1.75, RUN.cz, Math.PI / 2); }
  g.box({ c: [.03, .03, .035], r: .9 }, 0, ARENA_Y - .05, -44, 100, .1, 110);

  // --- ステージ(黒い舞台の縁、段、側面) ---
  const edge = STAGE; for (let i = 0; i < edge.length - 1; i++) { const a = edge[i], b = edge[i + 1];
    g.quad(BLACK, V(a[0], -2.2, a[1]), V(b[0], -2.2, b[1]), V(b[0], -.02, b[1]), V(a[0], -.02, a[1]));
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    g.box(CHROME, mx, -.005, mz, L, .03, .07, 0, ry, 0);
    const k = 1 - .62 / Math.max(1, Math.hypot(mx, mz)); g.box(GLOW, mx * k, .008, mz * k + .1, L * .965, .012, .045, 0, ry, 0); }

  // --- 背面セット(振り向くと見える/客席からの絵の基準) ---
  for (let i = 0; i < 5; i++) { const w = 26 - i * 2.4, y = .25 + i * .32, z = 8.5 + i * .75; g.box(BLACK, 0, y - .16 + 0, z + 2.5, w, .32, 5.8); g.box(GLOW, 0, y - .02, z - .41, w - .1, .035, .03); }
  g.box(GLASS, 0, .95, 13.2, 14, 1.8, 3);
  const frame = (x, y, z, w, h, ry) => { const c = Math.cos(ry), s = Math.sin(ry); for (const [dx, dy, ww, hh] of [[0, h / 2 + .12, w + .5, .24], [0, -h / 2 - .12, w + .5, .24], [w / 2 + .12, 0, .24, h], [-w / 2 - .12, 0, .24, h]]) g.box(STEEL, x + dx * c, y + dy, z - dx * s + .12 * c, ww, hh, .5, 0, ry, 0);
    g.box(BLACK, x + s * .2, y, z + .25 * c, w, h, .3, 0, ry, 0); };
  for (const [x, y, z, w, h, ry] of SCREENS) frame(x, y, z, w, h, ry);
  for (const s of [-1, 1]) {
    for (const [x, h, z] of [[10.4, 11, 13.6], [12.2, 8.5, 13.2], [19.4, 12, 11.4], [32, 13, 7]]) { g.box(GLASS, s * x, h / 2, z, .9, h, .5); g.box(GLOW, s * (x - .5), h / 2, z - .26, .06, h, .05); g.box(GLOW, s * (x + .5), h / 2, z - .26, .06, h, .05); }
    // 三角の光の枠
    const A = [V(s * 8.2, .1, 7.2), V(s * 11.4, 3.1, 8), V(s * 14.8, .1, 7.2)]; g.bar(GLOW, A[0], A[1], .05); g.bar(GLOW, A[1], A[2], .05); g.bar(CHROME, V(s * 9.4, .1, 7.6), V(s * 11.4, 2, 8), .05); g.bar(CHROME, V(s * 11.4, 2, 8), V(s * 13.4, .1, 7.6), .05);
    // 袖のやぐら
    g.truss(STEEL, [V(s * 23, 0, 4), V(s * 23, 17, 4)], .9, 1.4, .05); g.truss(STEEL, [V(s * 23, 0, 12), V(s * 23, 17, 12)], .9, 1.4, .05);
    // つり下げスピーカー(曲線に並ぶ箱)
    for (let i = 0; i < 12; i++) { const a = .02 + i * i * .0042, y = 18.6 - i * .56, z = -9.5 + i * i * .012; g.box(BLACK, s * 17.5, y, z, 1.7, .5, .9, a, -s * .22, 0); g.box({ c: [.09, .09, .1], r: .5, m: .5 }, s * 17.5, y, z - .47, 1.6, .42, .03, a, -s * .22, 0); }
    g.bar(STEEL, V(s * 17, 19, -9.4), V(s * 17, 30, -9.4), .03); g.bar(STEEL, V(s * 18, 19, -9.4), V(s * 18, 30, -9.4), .03);
  }
  // 王冠(中央の上)
  const crown = [[-3.6, 0], [-4.4, 3.3], [-2.1, 1.7], [0, 4.6], [2.1, 1.7], [4.4, 3.3], [3.6, 0], [-3.6, 0]];
  for (const off of [0, .32]) for (let i = 0; i < 7; i++) { const a = crown[i], b = crown[i + 1], k = 1 - off * .42; g.bar(off ? WGLOW : { c: [1, 1, 1], e: 4 }, V(a[0] * k, 15.4 + a[1] * k + off, 13.2), V(b[0] * k, 15.4 + b[1] * k + off, 13.2), off ? .05 : .1, 8); }
  const ball = new THREE.SphereGeometry(.3, 12, 8); for (const [x, y] of [[-4.4, 3.3], [0, 4.6], [4.4, 3.3]]) g.add(ball, { c: [1, 1, 1], e: 5 }, x, 15.5 + y, 13.2);

  // --- 天井のつり物 ---
  const ring = (cz, y, rx, rz, a0, a1, n, w) => { const p = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); p.push(V(Math.sin(a) * rx, y, cz - Math.cos(a) * rz)); } g.truss(STEEL, p, w, 1.4, .05); return p; };
  ring(-14, 17.2, 19, 13, -1.6, 1.6, 22, .8);
  ring(-34, 27, 27, 23, -Math.PI, Math.PI, 40, 1.1);
  ring(-44, 36, 40, 42, -Math.PI, Math.PI, 48, 1.4);
  for (const x of [-22, -11, 0, 11, 22]) g.truss(STEEL, [V(x, 38 - Math.abs(x) * .06, 0), V(x, 42 - Math.abs(x) * .08, -44), V(x, 38 - Math.abs(x) * .06, -88)], 1.5, 2.4, .06);
  for (const z of [-8, -26, -62, -80]) g.truss(STEEL, [V(-42, 35, z), V(0, 40.5, z), V(42, 35, z)], 1.5, 2.4, .06);
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; g.bar(STEEL, V(Math.sin(a) * 27, 27, -34 - Math.cos(a) * 23), V(Math.sin(a) * 27, 39, -34 - Math.cos(a) * 23), .025); }
  // 足もとの返しスピーカー
  const w = new THREE.Shape([[-.36, 0], [.36, 0], [.36, .16], [.05, .50], [-.36, .44]].map(p => new THREE.Vector2(...p)));
  const wedge = new THREE.ExtrudeGeometry(w, { depth: 1.02, bevelEnabled: true, bevelSize: .022, bevelThickness: .022, bevelSegments: 2, steps: 1 }); wedge.translate(0, .024, -.51);
  const props = new Geo(), grille = (() => { const P = [], q = (t, z) => [.355 - .31 * t + .026, .165 + .34 * t + .024 + .024, z], a = q(.07, -.46), b = q(.07, .46), c = q(.93, .46), d = q(.93, -.46); for (const v of [a, c, b, a, d, c]) P.push(...v); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; })();
  for (const s of [-1, 1]) {
    // 斜めの面(網)が手前の自分を向く
    const ry = -Math.PI / 2 + s * .30, x = s * 2.85, z = -6.45; props.add(wedge, { c: [.03, .03, .034], r: .55 }, x, 0, z, 0, ry, 0);
    props.add(grille, { c: [.075, .075, .085], r: .4, m: .75 }, x, 0, z, 0, ry, 0);
    props.add(new THREE.BoxGeometry(.05, .05, .22), { c: [.004, .004, .005], r: .9 }, x, .40, z + .0, 0, ry, 0);
    
  }
  const m = pbrMat(), mesh = new THREE.Mesh(g.build(), m); mesh.frustumCulled = false; group.add(mesh);
  const pm = new THREE.Mesh(props.build(), m); pm.frustumCulled = false; group.add(pm);
  group.add(dome());
  return { group, props: pm };
}
export const STAGE = [[-27, 3], [-22, -1.2], [-8.5, -7.4], [8.5, -7.4], [22, -1.2], [27, 3]];
// 背面の画面: x,y,z,幅,高さ,向き(客席=-z向き)
export const SCREENS = [[0, 8.2, 14.6, 17, 9.6, 0], [15.4, 7.4, 12.6, 5.6, 9.2, -.1], [25.4, 7, 9.6, 8.6, 6.4, -.22], [-15.4, 7.4, 12.6, 5.6, 9.2, .1], [-25.4, 7, 9.6, 8.6, 6.4, .22]];

const VS = /* glsl */`
in vec3 aCol,aMat,aLoc;
#ifdef INST
in mat4 iM; in vec2 iL;
#endif
out vec3 vP,vN,vC,vM,vL; out vec2 vI;
void main(){vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef INST
 p=iM*p;n=mat3(iM)*n;vI=iL;
#else
 vI=vec2(0.);
#endif
 p=modelMatrix*p;vP=p.xyz;vN=mat3(modelMatrix)*n;vC=aCol;vM=aMat;vL=aLoc;gl_Position=projectionMatrix*viewMatrix*p;}`;
const FS = PBR + /* glsl */`
in vec3 vP,vN,vC,vM,vL; in vec2 vI;
void main(){ if(uClip>.5&&vP.y<.015)discard;
 vec3 N=normalize(vN),V=normalize(cameraPosition-vP);if(dot(N,V)<0.)N=-N;
 float ro=clamp(vM.x+(vn(vP.xz*1.7+vP.y)-.5)*.12,.05,1.),me=vM.y,e=vM.z;vec3 col;
 if(e>50.){ // レンズ: 六角に並ぶLEDの粒
  vec2 q=vL.xy*e*.115;vec2 r=vec2(1.,1.732),h=r*.5;vec2 a=mod(q,r)-h,b=mod(q-h,r)-h;vec2 c=dot(a,a)<dot(b,b)?a:b;
  float f=max(dot(N,V),0.);float cell=smoothstep(.47,.30,length(c)),hot=smoothstep(.34,.0,length(c));
  vec3 lc=mix(uMain,uWhite,vI.y);
  col=lc*(vI.x*pow(f,1.6)*(cell*3.+hot*7.)+.02)+uWhite*hot*vI.x*f*2.2+vec3(.006);
 } else if(e!=0.){ col=e>0.?mix(uMain,uWhite,.12)*e*uLit:uWhite*(-e)*(.35+.65*uShow)*vC; }
 else {
  float hole=0.;if(me>.745&&me<.755){vec2 g=vec2(vL.z,vL.y*1.36)*62.;g.x+=.5*step(.5,fract(g.y*.5));float fw=fwidth(g.x)+fwidth(g.y);hole=smoothstep(.42,.30,length(fract(g)-.5))*clamp(1.3-fw,.35,1.);}
  vec3 alb=vC*(1.-.8*hole)*(.85+.3*vn(vP.xz*.8+vP.yy*.5));vec3 F0=mix(vec3(.04),alb,me);alb*=1.-me;
  col=vec3(0.);vec3 KL=uKeyP-vP;float kd=length(KL);
  col+=lightOne(KL/kd,mix(uMain,uWhite,.45)*uKey*900./(kd*kd+60.),N,V,alb,ro,F0);
  for(int i=0;i<${12};i+=1){vec3 L=uSpP[i].xyz-vP;float d=length(L);L/=d;float a=smoothstep(uSpD[i].w,mix(uSpD[i].w,1.,.45),dot(-L,uSpD[i].xyz));
   if(a>.001)col+=lightOne(L,uSpC[i]*a*uSpP[i].w*820./(d*d+120.),N,V,alb,ro,F0);}
  // 観客の光の海からの照り返し(下・前から)
  vec3 sea=uPen*uShow*.55*exp(-max(vP.y-4.,0.)/16.);
  col+=alb*(sea*(.55+.45*max(-N.y,0.)+.25*max(-N.z,0.))+uDeep*(.12+.55*uLit)*(.7+.3*N.y)+mix(uMain,uWhite,.4)*uLed*smoothstep(-4.,9.,vP.z)*.35);
  vec3 R=reflect(-V,N);vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-max(dot(N,V),0.),5.);
  col+=envAt(R,ro)*F*(1.-.35*ro);col*=1.-.75*hole;
 }
 outC=vec4(air(col,vP),1.);}`;
export function pbrMat(inst) { return mat({ defines: inst ? { INST: 1 } : {}, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide }); }

function dome() { // 膜の屋根: 骨組みと継ぎ目
  const p = [], ix = [], M = 96, K = 18, v = V(0, 0, 0);
  for (let j = 0; j <= K; j++) for (let i = 0; i <= M; i++) { const r = 1 - j / K, t = i / M * Math.PI * 2; bowl(t, 47.5, v); p.push(v.x * r, 37 + 27 * (1 - r ** 2.1), BOWL.cz + (v.z - BOWL.cz) * r); }
  const base = p.length / 3; for (let i = 0; i <= M; i++) { bowl(i / M * Math.PI * 2, 47.5, v); p.push(v.x, -3, v.z); }
  for (let j = 0; j < K; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i, b = a + M + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  for (let i = 0; i < M; i++) ix.push(i, base + i, i + 1, i + 1, base + i, base + i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = mat({ side: THREE.DoubleSide, vertexShader: 'out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: /* glsl */`
in vec3 vP;
float ln(float x,float w){float f=fwidth(x)+1e-5;float d=abs(fract(x-.5)-.5);return (1.-smoothstep(w,w+f*1.5,d))*min(1.,w/f*1.6+.15);}
void main(){vec3 q=vP-vec3(0.,0.,-44.);float a=atan(q.x,q.z)/6.28318,r=length(q.xz*vec2(1.,.92));
 float rib=ln(a*48.,.035),hoop=ln(r/7.,.03),thin=ln(a*192.,.02)*.35*step(30.,r),up=smoothstep(36.,39.,vP.y);
 vec3 c=uDeep*(.05+.20*uLit)*(.6+.5*vn(vec2(a*48.,r*.3)));
 c+=mix(uMain,uDeep,.45)*uLit*.035*smoothstep(90.,20.,r)*up;
 c+=uPen*uShow*.05*exp(-(vP.y-36.)/9.)*up;
 c=mix(c*.35,c,up);c*=1.-.55*max(rib,hoop)*up;c+=uDeep*(.03+.3*uLit)*(rib*.8+hoop*.6+thin)*.35*up;
 outC=vec4(air(c,vP),1.);}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; return mesh;
}

// 鏡のような黒い床
export function buildFloor(refl, shadow) {
  const s = new THREE.Shape([...STAGE, [27, 20], [-27, 20]].map(([x, z]) => new THREE.Vector2(x, -z))), g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2);
  const m = mat({ uniforms: { tR: { value: refl.rt.texture }, uRM: { value: refl.mat }, tS: shadow.tS, uSM: shadow.uSM, uRS: { value: 1 } }, side: THREE.DoubleSide,
    vertexShader: 'out vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragmentShader: PBR + /* glsl */`
in vec3 vP;uniform sampler2D tR;uniform highp sampler2DShadow tS;uniform mat4 uRM,uSM;
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
void main(){vec2 p=vP.xz;vec3 V=normalize(cameraPosition-vP);float dc=length(cameraPosition-vP);
 // 板の継ぎ目・細かいすり傷・拭きむら
 vec2 t=p/vec2(2.44,1.22),fw=fwidth(t);t.x+=.5*step(.5,fract(floor(t.y)*.5));vec2 e=abs(fract(t-.5)-.5)*vec2(2.44,1.22);
 float seam=1.-smoothstep(.002,.006+max(fw.x*2.44,fw.y*1.22),min(e.x,e.y));seam*=min(1.,.02/(max(fw.x,fw.y)+.004));
 float tone=h21(floor(t)),smud=vn(p*.9)*.55+vn(p*3.1+7.)*.3+vn(p*11.)*.15;
 float scr=smoothstep(.93,1.,vn(vec2(p.x*46.+p.y*9.,p.y*2.3)))*.5+smoothstep(.94,1.,vn(vec2(p.x*2.1,p.y*52.-p.x*7.)))*.5;
 float ro=clamp(.035+.075*smud+.02*tone+.05*scr,.03,.4);
 vec3 N=normalize(vec3((vn(p*2.3)-.5)*.010+(tone-.5)*.004,1.,(vn(p*2.3+19.)-.5)*.010+(h21(floor(t)+3.)-.5)*.004));
 float nv=max(dot(N,V),.03);vec3 F0=vec3(.13);vec3 F=F0+(1.-F0)*pow(1.-nv,5.);
 vec4 rc=uRM*vec4(vP+vec3(N.x,0.,N.z)*6.,1.);vec2 uv=rc.xy/rc.w;
 // 光沢のにじみ: 縦に長く伸びる
 vec3 R=vec3(0.);float W=0.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 for(int i=0;i<13;i++){float k=(float(i)-6.+j)/6.;float w=exp(-k*k*2.6);vec2 o=vec2((fract(float(i)*.618+j)-.5)*.004,k*.17)*(ro*5.);
  R+=min(textureLod(tR,clamp(uv+o,.002,.998),1.2+ro*9.*abs(k)).rgb,vec3(14.))*w;W+=w;}
 R/=W;
 vec3 alb=vec3(.010,.010,.012)*(.7+.6*tone);
 vec4 sc=uSM*vec4(vP,1.);vec3 sp=sc.xyz/sc.w;float sh=0.;for(int i=0;i<12;i++){float a=float(i)*2.4+j*6.28;vec2 o=vec2(cos(a),sin(a))*sqrt(float(i)+.5)*.0011;sh+=texture(tS,vec3(sp.xy+o,sp.z-.0006));}sh/=12.;
 if(sp.x<0.||sp.x>1.||sp.y<0.||sp.y>1.)sh=1.;
 vec3 KL=uKeyP-vP;float kd=length(KL);
 vec3 col=lightOne(KL/kd,mix(uMain,uWhite,.45)*uKey*900./(kd*kd+60.),N,V,alb*2.2,ro+.20,F0)*sh;col=col/(1.+max(col.r,max(col.g,col.b))*.75);  // 縦画面で中央の映り込みが白く潰れないように

 for(int i=0;i<12;i++){vec3 L=uSpP[i].xyz-vP;float d=length(L);L/=d;float a=smoothstep(uSpD[i].w,mix(uSpD[i].w,1.,.45),dot(-L,uSpD[i].xyz));
  if(a>.001)col+=lightOne(L,uSpC[i]*a*uSpP[i].w*820./(d*d+120.),N,V,alb,ro+.05,F0);}
 // 床のLEDラインからのこぼれ光
 vec2 q=vec2(abs(p.x),p.y);float dl=min(seg(q,vec2(0.,-6.85),vec2(8.0,-6.85)),seg(q,vec2(8.0,-6.85),vec2(21.4,-1.0)));
 col+=uMain*uLit*(.028/(dl*dl*6.+.10)+.02*exp(-dl*.8))*(.35+smud*.5);
 col+=alb*(uDeep*(.5+uLit)+uPen*uShow*.4+mix(uMain,uWhite,.4)*uLed*1.6)*mix(.6,1.,sh);
 col+=R*F*1.9*(1.-seam*.75)*(1.-ro*.5)*mix(.75,1.,sh);
 col*=1.-seam*.5;
 outC=vec4(air(col,vP),1.);}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.userData.noReflect = true; mesh.renderOrder = 6; return mesh;
}

// LED画面と客席の発光帯
export function buildLed(font) {
  const group = new THREE.Group();
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 512); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#fff';
  const crown = (x, y, s) => { c.save(); c.translate(x, y); c.scale(s, s); const p = [[-38, 26], [-46, -10], [-22, 8], [0, -30], [22, 8], [46, -10], [38, 26]]; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(-36, 34); c.lineTo(36, 34); c.stroke(); c.fillStyle = '#fff'; for (const q of [p[1], p[3], p[5]]) { c.beginPath(); c.arc(q[0], q[1] - 6, 5, 0, 7); c.fill(); } c.restore(); };
  c.shadowColor = '#fff'; c.shadowBlur = 16; c.lineWidth = 5; crown(512, 150, 2.5);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `104px ${font},serif`; c.fillText('IDOL STAGE', 512, 385); c.shadowBlur = 8; c.font = `32px ${font},serif`; c.fillText('YOUR COLOR, YOUR STAGE.', 512, 448);
  const cv2 = document.createElement('canvas'); cv2.width = 2048; cv2.height = 64; const d = cv2.getContext('2d'); d.fillStyle = '#000'; d.fillRect(0, 0, 2048, 64); d.fillStyle = '#fff'; d.font = `46px ${font},serif`; d.textBaseline = 'middle';
  let x = 20; for (const s of ['IDOL STAGE', '✦', 'YOUR COLOR, YOUR STAGE.', '✦', 'IDOL STAGE', '✦', 'YOUR COLOR, YOUR STAGE.', '✦']) { d.fillText(s, x, 34); x += d.measureText(s).width + 46; }
  const wT = x / 2048, T = q => { const t = new THREE.CanvasTexture(q); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; return t; };
  const tC = T(cv), tT = T(cv2);
  const VSL = 'in float aK;out vec3 vP;out vec2 vU;out float vK;void main(){vK=aK;vU=uv;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}';
  const m = mat({ uniforms: { tC: { value: tC }, tT: { value: tT }, uTW: { value: wT } }, side: THREE.DoubleSide, vertexShader: VSL, fragmentShader: /* glsl */`
in vec3 vP;in vec2 vU;in float vK;uniform sampler2D tC,tT;uniform float uTW;
float fb(vec2 p){return vn(p)*.5+vn(p*2.1+3.)*.28+vn(p*4.3+9.)*.14+vn(p*8.7)*.08;}
void main(){if(uClip>.5&&vP.y<.015)discard;vec3 c;
 if(vK<.5){ // 映像: 雲と光と王冠
  vec2 u=vU;float ar=1.8;vec2 q=vec2(u.x*ar,u.y)*2.2;float t=uT*.05;
  float n=fb(q+vec2(t,0.)+fb(q*1.3-t)*.9);
  c=mix(uMain*.30+uDeep*.7,mix(uMain,uWhite,.18),smoothstep(.34,.80,n))*(.26+.55*u.y);c=mix(c,uDeep*2.0+uMain*.08,smoothstep(.55,.28,n)*.75);
  c+=mix(uMain,uWhite,.45)*.75*exp(-length((u-vec2(.5,.28))*vec2(ar,1.2))*3.2)*(1.+.12*sin(uT*.8));
  float ray=pow(.5+.5*sin(atan(u.x-.5,u.y+.1)*26.+uT*.25),6.)*smoothstep(1.1,.1,length(u-vec2(.5,0.)));c+=mix(uMain,uWhite,.5)*ray*.22;
  vec2 g=vec2(u.x*ar,u.y)*16.,gi=floor(g);float r=h21(gi);vec2 gp=fract(g)-.5-(vec2(h21(gi+7.),h21(gi+13.))-.5)*.6;
  float st=step(.8,r)*pow(max(0.,sin(uT*(.6+r)+r*40.)),6.)*(.012/(abs(gp.x*gp.y)*16.+.012))*smoothstep(.45,.0,length(gp));c+=uWhite*st*1.4;
  c+=mix(uWhite,uMain,.1)*texture(tC,u).r*1.7;
  vec2 pxl=u*vec2(ar,1.)*220.;float gv=max(fwidth(pxl.x),fwidth(pxl.y));vec2 pc=abs(fract(pxl)-.5);c*=mix(1.,1.25*smoothstep(.5,.3,max(pc.x,pc.y)),clamp(1.2-gv*2.,0.,1.)*.7);
  c*=uLed*1.05;
 } else { // 帯: 流れる文字と光の粒
  float s=vU.x/(uTW*13.)+uT*.004;float tx=texture(tT,vec2(fract(s)*uTW,clamp((vU.y-.5)*1.15+.5,0.,1.))).r;
  float ch=smoothstep(.35,.0,abs(fract(vU.x*.25-uT*.35+abs(vU.y-.5)*.5)-.5));
  float md=smoothstep(.45,.55,sin(uT*.11+vK*2.)*.5+.5);
  c=mix(uMain,uWhite,.25)*mix(tx*1.9+.10,ch*1.1+.12,md)*(.15+.85*uLit)*step(.01,uShow+uLit);
 }
 vec3 a=air(c,vP);outC=vec4(mix(a,c,.55),1.);}` });
  const p = [], uv = [], k = [], q4 = (a, b, c2, d2, u0, u1, kk) => { for (const [v, u, w] of [[a, u0, 0], [b, u1, 0], [c2, u1, 1], [a, u0, 0], [c2, u1, 1], [d2, u0, 1]]) { p.push(v.x, v.y, v.z); uv.push(u, w); k.push(kk); } };
  for (const [x, y, z, w, h, ry] of SCREENS) { const cc = Math.cos(ry), s = Math.sin(ry), P = (dx, dy) => V(x + dx * cc, y + dy, z - dx * s - .06); q4(P(w / 2, -h / 2), P(-w / 2, -h / 2), P(-w / 2, h / 2), P(w / 2, h / 2), 0, 1, 0); }
  // 会場の奥と左右につった大画面(自分から見える)
  for (const [ang, w, h, y, R] of [[0, 23, 8.8, 41.4, 120], [-.62, 17, 8.4, 40.2, 104], [.62, 17, 8.4, 40.2, 104]]) { const n = 1; for (let i = 0; i < n; i++) { const at = f => { const k = (f - .5) * w; return V(Math.sin(ang) * R + Math.cos(ang) * k, 0, -Math.cos(ang) * R + Math.sin(ang) * k); }; const a = at(i / n), b = at((i + 1) / n), up = v => V(v.x, y + h / 2, v.z), dn = v => V(v.x, y - h / 2, v.z); q4(dn(a), dn(b), up(b), up(a), i / n, (i + 1) / n, 0); } }
  // 張り出しの帯
  for (const T of TIERS.slice(1)) { const N = 240; let L = 0; for (let i = 0; i < N; i++) { const a = bowl(i / N * Math.PI * 2, T.off - .56), b = bowl((i + 1) / N * Math.PI * 2, T.off - .56), l = a.distanceTo(b); L += l; if (open(a) || open(b)) continue; const y0 = T.y - T.h - 1.35, y1 = y0 + .95, S = (v, y) => V(v.x, y, v.z); q4(S(a, y0), S(b, y0), S(b, y1), S(a, y1), L - l, L, T.y > 20 ? 2 : 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1));
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; group.add(mesh); return group;
}
