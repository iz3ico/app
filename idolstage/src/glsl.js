// 全部の材質で共有する値と関数。色・スポット・霧・観客の動きをここだけで決める。
import * as THREE from 'three';
export const NS = 12;
const v4 = n => Array.from({ length: n }, () => new THREE.Vector4());
const v3 = n => Array.from({ length: n }, () => new THREE.Vector3());
export const U = {
  uT: { value: 0 }, uBeat: { value: 0 }, uShow: { value: 0 }, uMotion: { value: 0 }, uLit: { value: 0 }, uWave: { value: -9 },
  uMain: { value: new THREE.Vector3(1, .2, .6) }, uPen: { value: new THREE.Vector3(1, .2, .6) }, uDeep: { value: new THREE.Vector3(.1, .08, .3) }, uWhite: { value: new THREE.Vector3(.80, .84, 1) },
  uSpP: { value: v4(NS) }, uSpD: { value: v4(NS) }, uSpC: { value: v3(NS) },
  uKey: { value: 0 }, uKeyP: { value: new THREE.Vector3(0, 15.5, -25) },
  uClip: { value: 0 }, uMe: { value: new THREE.Vector4(0, 0, 0, 0) }, uNear: { value: new THREE.Vector3(0, 0, 0) }, uFa: { value: v4(3) }, uFb: { value: v4(3) }, uPx: { value: .001 }, uLed: { value: 0 },
};
export const COMMON = /* glsl */`
precision highp float;
uniform float uT,uBeat,uShow,uMotion,uLit,uKey,uClip,uPx,uLed,uWave;
uniform vec4 uMe; uniform vec3 uNear; uniform vec4 uFa[3],uFb[3];
uniform vec3 uMain,uPen,uDeep,uWhite,uKeyP;
uniform vec4 uSpP[${NS}],uSpD[${NS}]; uniform vec3 uSpC[${NS}];
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
// 会場を回るスポットの照度(逆二乗+光の輪の縁)
vec3 spotAt(vec3 p,vec3 n,float wrap){vec3 s=vec3(0.);
  for(int i=0;i<${NS};i++){vec3 L=uSpP[i].xyz-p;float d=length(L);L/=d;float c=dot(-L,uSpD[i].xyz);
    float a=smoothstep(uSpD[i].w,mix(uSpD[i].w,1.,.45),c);
    if(a>0.)s+=uSpC[i]*(a*uSpP[i].w*260./(d*d+120.)*clamp((dot(n,L)+wrap)/(1.+wrap),0.,1.));}
  return s;}
// 空気:客席の近くは光の海の色、高い所は暗い藍。遠いほど濃い
vec3 airCol(vec3 p,vec3 rd){
  float sea=exp(-abs(p.y-3.)/11.);
  vec3 c=uDeep*(.08+.66*uLit)*(1.-.35*smoothstep(8.,45.,p.y))+uPen*uShow*sea*.050+uMain*uLit*.016*exp(-max(p.y,0.)/26.);
  vec3 k=normalize(uKeyP-cameraPosition);
  c+=mix(uMain,uWhite,.35)*uKey*.30*pow(max(dot(rd,k),0.),14.);
  return c;}
vec3 air(vec3 col,vec3 p){vec3 v=p-cameraPosition;float d=length(v);
  float f=1.-exp(-max(d-4.,0.)*.0060);return mix(col,airCol(p,v/d),f);}
`;
export const mat = (o) => {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...o, uniforms: { ...U, ...(o.uniforms || {}) },
    vertexShader: COMMON + o.vertexShader, fragmentShader: COMMON + 'layout(location=0) out highp vec4 outC;\n' + o.fragmentShader });
  return m;
};
// 物理ベースの反射(GGX)。周りの映り込みは会場の光の分布を式で近似
export const PBR = /* glsl */`
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return a/(3.1416*d*d+1e-5);}
vec3 lightOne(vec3 L,vec3 li,vec3 N,vec3 V,vec3 alb,float ro,vec3 F0){
  float nl=max(dot(N,L),0.);if(nl<=0.)return vec3(0.);vec3 H=normalize(L+V);
  float nh=max(dot(N,H),0.),nv=max(dot(N,V),.04),vh=max(dot(V,H),0.);
  vec3 F=F0+(1.-F0)*pow(1.-vh,5.);float k=(ro+1.);k=k*k/8.;
  float G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);
  return (alb/3.1416*(1.-F)+F*ggx(nh,ro)*G)*li*nl;}
vec3 envAt(vec3 r,float ro){float s=mix(.05,.5,ro);
  float band=exp(-pow(max(abs(r.y-.06)-.05,0.)/s,2.));
  float front=.6+.4*smoothstep(.6,-.4,r.z);
  vec3 c=uDeep*(.10+.35*uLit)+uPen*uShow*band*.42*front;
  c+=mix(uMain,uWhite,.4)*uLit*.35*pow(max(r.y,0.),2.);
  c+=mix(uMain,uWhite,.5)*uLed*.5*smoothstep(.45,.95,r.z)*smoothstep(-.1,.3,r.y);
  return c;}
`;
// 人の動き。6つの型を人ごとに選び、時間で入れかえる。腕・体・ペンライトが同じ関数を読む
export const POSE = /* glsl */`
struct Pose{vec3 hR,dR,hL,dL;float sway,hop,two,on,ex,fs;};
void pat(int k,float b,float g,vec4 s,out vec3 hR,out vec3 dR,out vec3 hL,out vec3 dL){
  float w=sin(3.14159*b),w2=cos(3.14159*b);
  hL=vec3(-.17,.95,.13);dL=normalize(vec3(-.1,.2,1.));
  if(k==0){float a=w*.50*g+(s.z-.5)*.36;hR=vec3(.13+sin(a)*.44,1.40+cos(a)*.44,.16);dR=normalize(vec3(sin(a*1.25),cos(a*1.25),.12));}
  else if(k==1){float y=.5+.5*sin(6.28318*b*.5+.6);hR=vec3(.19,1.42+.42*y*g,.24-.06*y);dR=normalize(vec3(.05,1.,.85-y*.9));}
  else if(k==2){float a=w*.3*g+(s.z-.5)*.2;hR=vec3(.27+a*.5,1.83+.05*w2,.08);dR=normalize(vec3(.22+a,1.,.05));hL=vec3(-.27+a*.5,1.83+.05*w2,.08);dL=normalize(vec3(-.22+a,1.,.05));}
  else if(k==3){float a=w*.55*g;hR=vec3(.16+a*.22,1.36,.33);dR=normalize(vec3(a*.9,1.,.25));}
  else if(k==4){float c=abs(sin(3.14159*b));float o=.05+.15*c*g;hR=vec3(o,1.40+.04*c,.36);dR=normalize(vec3(.25+c*.3,1.,.2));hL=vec3(-o,1.38+.04*c,.36);dL=normalize(vec3(-.2,1.,.2));}
  else{float a=sin(b*1.1+s.x*9.)*.12+(s.z-.5)*.4;hR=vec3(.17+a*.4,1.86,.06);dR=normalize(vec3(a+.06,1.,.04));}
}
int pick(vec4 s,float n){float r=h21(vec2(s.x*97.3+n*7.7,s.y*53.1+n*3.1));
  return r<.40?0:r<.55?1:r<.66?2:r<.80?3:r<.87?4:5;}
// ファンサが届いた席か。x:強さ y:種類 (uFa 位置と向き / uFb 時刻・上下・距離・種類)
vec2 fansa(vec3 ip,vec4 s){vec2 o=vec2(0.);for(int i=0;i<3;i++){if(uFb[i].z<1.)continue;float k=uFb[i].w,hw=k<.5?.22:k<1.5?.52:.29,du=k<.5?4.2:k<1.5?4.6:5.;vec3 v=ip+vec3(0.,1.5,0.)-uFa[i].xyz;float d=max(length(v.xz),.3);
  float t=uT-uFb[i].x-.22-d/40.-s.z*.45;if(t<0.||t>du||d>uFb[i].z)continue;float c=dot(v.xz/d,-vec2(sin(uFa[i].w),cos(uFa[i].w)));
  float f=smoothstep(cos(hw),cos(hw*.78),c)*smoothstep(.0,.10,.45+.6*max(0.,1.-d/8.)-abs(atan(v.y,d)-uFb[i].y))*smoothstep(uFb[i].z,uFb[i].z*.85,d)*smoothstep(0.,.22,t)*smoothstep(du,du-1.3,t);if(f>o.x)o=vec2(f,k);}return o;}
Pose pose(vec3 ip,vec4 s){Pose P;
  float ang=atan(ip.x,-ip.z-2.);
  float ph=(s.y-.5)*.62+(s.z-.5)*.34+length(ip.xz)*.0022;       // 人ごとのずれ+音の届く遅れ
  float b=uBeat+ph,g=.62+.6*s.w;
  float sp=mix(18.,34.,s.z),ti=uT/sp+s.x*5.,n=floor(ti),f=smoothstep(.93,1.,fract(ti));
  int k0=pick(s,n),k1=pick(s,n+1.);
  vec3 a,bb,c,d,a1,b1,c1,d1;pat(k0,b,g,s,a,bb,c,d);
  if(f>0.){pat(k1,b,g,s,a1,b1,c1,d1);a=mix(a,a1,f);bb=normalize(mix(bb,b1,f));c=mix(c,c1,f);d=normalize(mix(d,d1,f));}
  float idle=sin(uT*(.5+s.y)+s.x*40.)*.5;
  float m=clamp(uMotion*1.5-s.z*.5,0.,1.);m=m*m*(3.-2.*m);
  vec3 r0=vec3(.20+idle*.04,1.50+.26*s.w,.24),r1=normalize(vec3(idle*.18+(s.x-.5)*.6,1.,.35));
  P.hR=mix(r0,a,m);P.dR=normalize(mix(r1,bb,m));
  P.two=step(.70,s.w*.5+s.x*.5);
  if(k0==0||k0==3){vec3 l=a*vec3(1.,1.,1.);l.x-=.34;float t=P.two*(1.-f);c=mix(c,l,t);d=normalize(mix(d,bb,t));}
  P.hL=mix(vec3(-.17,1.0,.2),c,m);P.dL=normalize(mix(r1,d,m));
  float wv=exp(-pow((ang-uWave)*3.2,2.));                         // ときどき会場をわたる波
  P.hR=mix(P.hR,vec3(.2,1.93,.03),wv);P.hL=mix(P.hL,vec3(-.2,1.93,.03),wv);P.dR=normalize(mix(P.dR,vec3(.1,1.,0.),wv));
  P.sway=sin(3.14159*b)*.045*m*g;P.hop=(.5+.5*sin(6.28318*b))*.03*m*step(.5,s.y);
  // 目の前に来た時: 手を伸ばす・両手を振る・ほおに手をあてて叫ぶ
  float md=length(ip.xz-uMe.xz),er=3.4+1.8*s.x;P.ex=ip.y<-1.?uMe.w*smoothstep(er,er-1.3,md):0.;vec2 fs=fansa(ip,s);P.fs=fs.x;P.ex=max(P.ex,fs.x);
  if(P.ex>0.){float q=uT*(6.+4.*s.z)+s.y*20.,j=sin(q),ty=fract(s.x*7.3+s.w*3.1);if(fs.x>.02)ty=fs.y==1.?ty*.74:fs.y==2.?(ty<.6?.9:.5):ty;vec3 A,B,C,D;float hp=1.;
    if(ty<.42){A=vec3(.20+.15*j,1.86,.14);B=normalize(vec3(.55*j+.1,1.,.1));C=vec3(-.09+.03*j,1.52+.03*j,.50);D=normalize(vec3(-.1,.8,.6));}
    else if(ty<.74){A=vec3(.24+.07*j,1.83+.05*cos(q),.12);B=normalize(vec3(.25+.4*j,1.,.1));C=vec3(-.24+.07*j,1.83+.05*cos(q),.12);D=normalize(vec3(-.25+.4*j,1.,.1));hp=1.4;}
    else{A=vec3(.125,1.55+.012*j,.115);B=normalize(vec3(.35,1.,.12));C=vec3(-.115,1.55+.012*j,.115);D=normalize(vec3(-.35,1.,.12));hp=.5;}
    float x=P.ex;P.hR=mix(P.hR,A,x);P.dR=normalize(mix(P.dR,B,x));P.hL=mix(P.hL,C,x);P.dL=normalize(mix(P.dL,D,x));P.hop+=x*hp*(1.+1.1*fs.x)*pow(abs(sin(q*.5)),1.4)*.075;P.sway=mix(P.sway,.03*j,x);}
  P.hL.z=max(P.hL.z,.29*(1.-smoothstep(1.42,1.62,P.hL.y))*(1.-smoothstep(.14,.32,abs(P.hL.x))));P.hR.z=max(P.hR.z,.29*(1.-smoothstep(1.42,1.62,P.hR.y))*(1.-smoothstep(.14,.32,abs(P.hR.x))));  // 手が胴に埋まらないように
  float far=clamp((length(ip.xz)-10.)/125.,0.,1.);                // 遠い席から順に灯る
  float t0=(1.-far)*.62+s.x*.30+s.y*.06;float x=clamp((uShow-t0)/.03,0.,1.);
  P.on=x*(x<1.?step(.35,fract(x*3.7+s.z)):1.);
  return P;}
`;
