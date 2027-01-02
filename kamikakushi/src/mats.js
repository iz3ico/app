// 質感はGPUで焼く。全材質に「提灯の光の格子」「濡れ」「苔」「空気のかすみ」「床の映り込み」を足す。
import * as THREE from 'three';
export const U={uT:{value:0},uLV:{value:null},uLD:{value:null},uLO:{value:new THREE.Vector3()},uLS:{value:new THREE.Vector3(1,1,1)},uLK:{value:.72},uLF:{value:null},uFO:{value:new THREE.Vector3()},uFS:{value:new THREE.Vector3(1,1,1)},uMY:{value:0},uWet:{value:.75},uMoonD:{value:new THREE.Vector3()},uMoonC:{value:new THREE.Color()},uHazeA:{value:new THREE.Color(.018,.040,.118)},uHazeB:{value:new THREE.Color(.058,.072,.175)},uHaze:{value:.0054},uMir:{value:null},uMM:{value:new THREE.Matrix4()},uInM:{value:0},uRain:{value:0},uWind:{value:1},uPL:{value:[0,1,2,3].map(()=>new THREE.Vector4(0,-99,0,1))},uPC:{value:[0,1,2,3].map(()=>new THREE.Vector3())}};
export const LVMAX=14;
const COMMON=/*glsl*/`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb2(vec2 p){return vn2(p)*.53+vn2(p*2.03+7.1)*.27+vn2(p*4.1+3.3)*.13+vn2(p*8.3+1.7)*.07;}
vec3 hazeCol(vec3 d,vec3 md,vec3 a,vec3 b){float k=max(dot(normalize(vec3(d.x,0.,d.z)+1e-4),normalize(vec3(md.x,0.,md.z))),0.);return mix(a,b,pow(k,3.)*.75+.12);}
`;
export {COMMON};
export const LVGLSL=/*glsl*/`uniform mediump sampler3D uLV;uniform mediump sampler3D uLD;uniform vec3 uLO,uLS;uniform float uLK;uniform mediump sampler3D uLF;uniform vec3 uFO,uFS;
bool lvO(vec3 q){return any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)));}
vec3 lvC(vec3 p){vec3 q=(p-uLO)*uLS;if(lvO(q)){q=(p-uFO)*uFS;if(lvO(q))return vec3(0.);vec3 f=texture(uLF,q).rgb;return f*f*${LVMAX.toFixed(1)}*uLK;}vec3 a=texture(uLV,q).rgb;return a*a*${LVMAX.toFixed(1)}*uLK;}
vec3 lvD(vec3 p){vec3 q=(p-uLO)*uLS;if(lvO(q))return vec3(0.,-.35,0.);return texture(uLD,q).xyz*2.-1.;}
`;
const P=/*glsl*/`
float h(vec2 p){p=fract(p*vec2(.1031,.1030)+.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float n(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,per),b=mod(i+1.,per);return mix(mix(h(a),h(vec2(b.x,a.y)),f.x),mix(h(vec2(a.x,b.y)),h(b),f.x),f.y);}
float fb(vec2 u,vec2 per){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(u*per+float(i)*17.,per);per*=2.;a*=.5;}return s*1.03;}
float vor(vec2 u,vec2 per,out vec2 id){vec2 p=u*per,i=floor(p),f=fract(p);float d=9.,d2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,per);vec2 o=vec2(h(c),h(c+71.3));float q=length(g+o-f);if(q<d){d2=d;d=q;id=c;}else d2=min(d2,q);}return d2-d;}
`;
// surf: a=色(暗い色で8bitを使い切るよう平方根で保存), hh=高さ, r=粗さ, m=金属
const S={
wood:[1024,2.4,`vec2 g=vec2(u.x*3.,u.y);float w=fb(u,vec2(3.,5.))*.10+fb(u+.3,vec2(6.,12.))*.03;float ring=fract((u.y+w)*13.);float gr=fb(vec2(u.x,u.y+w*.5),vec2(5.,110.));float fine=fb(vec2(u.x,u.y+w*.4),vec2(14.,256.));
 vec2 kp=vec2(.31,.62)-u;kp.x*=.55;float kn=exp(-dot(kp,kp)*900.);float lines=smoothstep(.55,1.,ring)*(.5+.5*n(u*vec2(8.,26.),vec2(8.,26.)));
 float crack=smoothstep(.60,.72,fb(vec2(u.x,u.y+w),vec2(3.,70.)))*smoothstep(.5,.7,fb(u+.7,vec2(5.,9.)));
 vec3 c=mix(vec3(.175,.105,.070),vec3(.345,.225,.150),gr);c=mix(c,vec3(.17,.085,.045),lines*.55);c*=.78+.44*fine;c=mix(c,vec3(.10,.05,.03),max(crack*.9,kn*.85));c=mix(c,c*vec3(.62,.66,.78),smoothstep(.45,.75,fb(u+.2,vec2(3.,4.)))*.55);
 a=c;hh=gr*.35+fine*.25-lines*.18-crack*.9-kn*.2;r=.50+.22*fine+.2*crack-.1*lines;`],
red:[512,1.2,`float b=fb(u,vec2(4.,90.)),q=fb(u+.4,vec2(6.,7.)),chip=.6*smoothstep(.80,.88,fb(u+.1,vec2(23.,29.))+.10*b);vec3 c=mix(vec3(.56,.050,.016),vec3(.74,.095,.026),q);c*=.84+.3*b;c=mix(c,vec3(.20,.04,.02),chip*.85);c=mix(c,c*.6,smoothstep(.55,.8,fb(u,vec2(3.,3.)))*.6);a=c;hh=b*.22-chip*.5;r=.30+.14*b+.35*chip+.1*q;`],
kawara:[512,1.6,`float q=fb(u,vec2(5.,5.)),f=fb(u+.3,vec2(40.,26.)),st=fb(u,vec2(36.,3.));vec3 c=mix(vec3(.085,.095,.125),vec3(.20,.215,.255),q*.7+f*.3);c=mix(c,vec3(.30,.31,.34),smoothstep(.58,.75,st)*.35);c=mix(c,vec3(.10,.12,.07),smoothstep(.60,.72,fb(u+.6,vec2(7.,9.)))*.55);a=c;hh=f*.3+q*.2;r=.36+.25*f;m=.12;`],
stone:[1024,3.2,`float q=fb(u,vec2(4.,4.)),f=fb(u+.2,vec2(64.,64.)),sp=h(floor(u*420.)),pit=smoothstep(.62,.75,fb(u+.5,vec2(28.,28.)));vec2 id;float cr=vor(u+.02*q,vec2(3.,3.),id);float line=(1.-smoothstep(.0,.025,cr))*smoothstep(.52,.62,fb(u+.77,vec2(4.,4.)));vec3 c=mix(vec3(.19,.19,.205),vec3(.37,.36,.36),q*.65+f*.35);c*=.82+.36*sp;c=mix(c,vec3(.10,.10,.11),max(pit*.55,line*.8));c=mix(c,vec3(.43,.44,.38),smoothstep(.63,.70,fb(u+.9,vec2(9.,9.)))*.45);a=c;hh=q*.5+f*.35-pit*.5-line*.8;r=.72+.2*f;`],
// 敷石: 1枚 = 4.8m x 4.8m。長い板石を互い違いに
pave:[2048,5.,`vec2 per=vec2(5.,10.);vec2 p=u*per;float row=floor(p.y);p.x+=.5*mod(row,2.)+.18*(h(vec2(row,3.))-.5);vec2 i=vec2(mod(floor(p.x),per.x),row),f=fract(p);float rn=h(i+5.);
 vec2 sz=vec2(.96,.48),e=min(f,1.-f)*sz;float wob=(fb(u,vec2(24.,24.))-.5)*.030+(fb(u+.3,vec2(70.,70.))-.5)*.014;float ed=min(e.x,e.y)+wob;float cn=length(max(vec2(.05)-e,0.));ed-=cn*.35;float body=smoothstep(.001,.017,ed);
 float q=fb(u+rn,vec2(7.,7.)),fi=fb(u+rn*.37,vec2(90.,90.)),ch=fb(vec2(u.x+u.y*.3,u.y)+rn,vec2(30.,8.));float chip=smoothstep(.63,.70,fb(u+.33,vec2(18.,18.)))*smoothstep(.16,.02,ed);
 vec3 c=mix(vec3(.13,.13,.15),vec3(.27,.255,.265),rn*.55+q*.45);c*=.74+.5*fi;c=mix(c,c*vec3(1.1,.98,.9),h(i+9.));c=mix(vec3(.035,.036,.032),c,body);c=mix(c,vec3(.05,.07,.03),(1.-body)*smoothstep(.5,.65,fb(u,vec2(9.,9.)))*.8);c*=1.-chip*.35;
 a=c;hh=body*1.0+q*.30+fi*.11+ch*.12-chip*.5+(rn-.5)*.16;r=.42+.3*fi+.2*(1.-body);`],
plaster:[512,1.,`float q=fb(u,vec2(3.,3.)),f=fb(u+.2,vec2(50.,50.)),s=fb(u+.4,vec2(22.,2.));vec3 c=vec3(.66,.62,.55)*(.72+.38*q)*(.92+.14*f);c=mix(c,c*vec3(.55,.5,.46),smoothstep(.52,.75,s)*.6);a=c;hh=f*.3+q*.2;r=.86;`],
paper:[512,.6,`float f=fb(u,vec2(120.,16.)),g=fb(u+.3,vec2(20.,130.)),q=fb(u,vec2(3.,3.));a=vec3(.93,.86,.74)*(.78+.16*f+.16*g+.1*q);hh=f*.3;r=.9;`],
cloth:[512,1.2,`float w=.5+.5*sin(u.x*6.28318*128.),v=.5+.5*sin(u.y*6.28318*128.);float q=fb(u,vec2(6.,6.));a=vec3(.72+.14*w*v+.14*q);hh=w*.5+v*.5;r=.9;`],
gold:[256,.8,`float q=fb(u,vec2(6.,6.)),f=fb(u+.2,vec2(40.,40.));a=mix(vec3(.72,.43,.12),vec3(1.,.72,.30),q)*(.7+.4*f);a=mix(a,vec3(.16,.09,.05),smoothstep(.62,.75,fb(u+.6,vec2(9.,9.)))*.7);hh=f*.4;r=.26+.25*f;m=.95;`],
rope:[256,4.,`float t=fract(u.y*2.+u.x);float tw=abs(t-.5)*2.;float st=fb(vec2(u.x+u.y*.5,u.y),vec2(60.,16.));vec3 c=mix(vec3(.30,.20,.09),vec3(.80,.62,.34),(1.-tw*tw)*.75+st*.3);a=c;hh=(1.-tw*tw)*1.2+st*.4;r=.9;`],
straw:[512,2.,`float st=fb(u,vec2(4.,150.)),q=fb(u,vec2(5.,5.));a=mix(vec3(.26,.20,.09),vec3(.56,.46,.24),st)*(.8+.3*q);hh=st;r=.9;`],
bark:[512,5.,`float w=fb(u,vec2(3.,3.))*.1;float r1=fb(vec2(u.x+w,u.y),vec2(18.,4.)),f=fb(u,vec2(40.,20.));float cr=smoothstep(.42,.56,r1);a=mix(vec3(.05,.035,.03),vec3(.27,.20,.17),cr)*(.7+.5*f);a=mix(a,vec3(.12,.17,.05),smoothstep(.6,.7,fb(u+.4,vec2(5.,6.)))*.5);hh=cr*1.+f*.3;r=.9;`],
ground:[1024,3.,`float q=fb(u,vec2(6.,6.)),f=fb(u+.2,vec2(80.,80.)),b=fb(u+.5,vec2(30.,30.));a=mix(vec3(.040,.055,.022),vec3(.13,.17,.05),q*.5+f*.5);a=mix(a,vec3(.11,.085,.06),smoothstep(.55,.68,b));a*=.6+.7*f;hh=f*.8+b*.5;r=.95;`],
};
const VS='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function bakeAll(R,only){const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),sc=new THREE.Scene(),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));q.frustumCulled=false;sc.add(q);const out={};
 const an=Math.min(8,R.capabilities.getMaxAnisotropy());
 for(const k in S){const[sz,ns,src]=S[k];const body=`precision highp float;varying vec2 u;${P}void surf(vec2 u,out vec3 a,out float hh,out float r,out float m){m=0.;${src}}`;
  const mk=()=>{const t=new THREE.WebGLRenderTarget(sz,sz,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,depthBuffer:false,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping});t.texture.anisotropy=an;return t;};
  const A=mk(),N=mk(),H=new THREE.WebGLRenderTarget(sz,sz,{type:THREE.HalfFloatType,depthBuffer:false,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping});
  const run=(t,fs,un={})=>{q.material=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:fs,uniforms:un});R.setRenderTarget(t);R.render(sc,cam);q.material.dispose();};
  run(H,body+`void main(){vec3 a;float hh,r,m;surf(u,a,hh,r,m);gl_FragColor=vec4(hh,r,m,1.);}`);
  run(A,body+`void main(){vec3 a;float hh,r,m;surf(u,a,hh,r,m);gl_FragColor=vec4(sqrt(clamp(a,0.,1.)),r);}`);
  // xy=法線, z=くぼみの陰, w=金属
  run(N,`precision highp float;varying vec2 u;uniform sampler2D t;void main(){vec2 e=vec2(1./${sz}.,0.);float c=texture2D(t,u).x,l=texture2D(t,u-e).x,r=texture2D(t,u+e).x,d=texture2D(t,u-e.yx).x,p=texture2D(t,u+e.yx).x;vec3 n=normalize(vec3((l-r)*${ns.toFixed(2)},(d-p)*${ns.toFixed(2)},1.));float s=0.;for(int i=0;i<8;i++){float a=float(i)*.785;s+=texture2D(t,u+vec2(cos(a),sin(a))*${(5/sz).toFixed(6)}).x+texture2D(t,u+vec2(cos(a),sin(a))*${(12/sz).toFixed(6)}).x;}float ao=clamp(1.-(s/16.-c)*1.1,.35,1.);gl_FragColor=vec4(n.xy*.5+.5,ao,texture2D(t,u).z);}`,{t:{value:H.texture}});
  H.dispose();out[k]={a:A.texture,n:N.texture};}
 R.setRenderTarget(null);return out;}

let T;
// o: tex, scale[u,v], tint, moss, wetK, emis, floor, sway, rough, side, basic
export function mk(o={}){const t=o.tex?T[o.tex]:null;const p={vertexColors:true,color:o.color??0xffffff,roughness:o.rough??1,metalness:o.metal??0,side:o.side??THREE.FrontSide,envMapIntensity:o.env??.5};
 if(o.map)p.map=o.map;if(o.alpha){p.alphaTest=o.alpha;}if(o.transparent){p.transparent=true;p.opacity=o.opacity??1;p.depthWrite=o.depthWrite??false;}
 const M=new THREE.MeshStandardMaterial(p);M.defines={...M.defines};if(t)M.defines.USE_UV='';
 const un={...U,tA:{value:t?.a},tN:{value:t?.n},uSc:{value:new THREE.Vector2(...(o.scale||[1,1]))},...(o.un||{})};
 M.userData.un=un;M.userData.noCast=o.noCast;
 M.onBeforeCompile=s=>{Object.assign(s.uniforms,un);
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
   varying vec3 vWP;uniform float uT,uWind;${o.sway?'attribute float aS;':''}${o.vpars||''}`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
   ${o.sway?`{vec3 w0=(modelMatrix*vec4(position,1.)).xyz;float ph=w0.x*1.3+w0.z*1.1;transformed+=objectNormal*aS*uWind*(.09*sin(uT*1.9+ph+w0.y*1.4)+.05*sin(uT*3.7+ph*2.3+w0.y*3.)+.05);}`:''}${o.vbody||''}`)
   .replace('#include <project_vertex>',`vec4 wp_=vec4(transformed,1.);
   #ifdef USE_INSTANCING
   wp_=instanceMatrix*wp_;
   #endif
   vWP=(modelMatrix*wp_).xyz;
   #include <project_vertex>`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 vWP;uniform float uT,uWet,uHaze,uInM,uRain,uMY;uniform vec3 uMoonD,uHazeA,uHazeB,uMoonC;uniform vec4 uPL[4];uniform vec3 uPC[4];uniform sampler2D tA,tN,uMir;uniform mat4 uMM;uniform vec2 uSc;
   ${COMMON}${LVGLSL}float gAO=1.,gWet=0.;vec3 gN;${o.fpars||''}`)
   .replace('#include <map_fragment>',`#include <map_fragment>
   vec4 tx_=vec4(1.),tn_=vec4(.5,.5,1.,0.);${t?`vec2 tu_=vUv*uSc;tx_=texture2D(tA,tu_);tn_=texture2D(tN,tu_);diffuseColor.rgb*=tx_.rgb*tx_.rgb;gAO=tn_.z;`:''}
   vec3 wN_=normalize(inverseTransformDirection(normalize(vNormal),viewMatrix));if(!gl_FrontFacing&&${o.side===THREE.DoubleSide?'true':'false'})wN_=-wN_;
   ${o.moss?`{float mo=smoothstep(.50,.66,fb2(vWP.xz*1.7+vWP.y*1.3)*.75+wN_.y*.24+${(o.moss-.5).toFixed(2)}*.5-.02*tx_.a);vec3 mc=mix(vec3(.030,.050,.012),vec3(.11,.155,.030),fb2(vWP.xz*23.+vWP.yy*19.));diffuseColor.rgb=mix(diffuseColor.rgb,mc,mo*.92);gWet=-mo;}`:''}
   ${o.fcol||''}`)
   .replace('#include <roughnessmap_fragment>',`float roughnessFactor=roughness*${t?'tx_.a':'1.'};if(gWet<0.)roughnessFactor=mix(roughnessFactor,.95,-gWet);${o.floor?'':`{float up=clamp(wN_.y,0.,1.);roughnessFactor=mix(roughnessFactor,roughnessFactor*.55,uWet*up*${(o.wetK??.6).toFixed(2)});diffuseColor.rgb*=1.-.25*uWet*up*${(o.wetK??.6).toFixed(2)};}`}${o.frough||''}`)
   .replace('#include <metalnessmap_fragment>',`float metalnessFactor=max(metalness,${t?'tn_.w':'0.'});`)
   .replace('#include <normal_fragment_maps>',`${t?`{vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(tu_),s1=dFdy(tu_);vec3 N_=normal;vec3 q1p=cross(q1,N_),q0p=cross(N_,q0);vec3 T_=q1p*s0.x+q0p*s1.x,B_=q1p*s0.y+q0p*s1.y;float dt=max(dot(T_,T_),dot(B_,B_));float sc=dt==0.?0.:inversesqrt(dt);vec2 nx=(tn_.xy*2.-1.)*${(o.nk??1).toFixed(2)};normal=normalize(T_*nx.x*sc+B_*nx.y*sc+N_);}`:''}${o.fnor||''}gN=inverseTransformDirection(normal,viewMatrix);`)
   .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   {vec3 LP=vWP+wN_*.42;vec3 Lc=lvC(LP);vec3 Ld=lvD(LP);float dl=clamp(length(Ld),0.,1.);vec3 Dw=Ld/max(dl,1e-3);vec3 Dv=normalize((viewMatrix*vec4(Dw,0.)).xyz);
   float nl=dot(normal,Dv);float dif=mix(.42,max(nl*.85+.15,0.)*1.15,dl);${o.trans?`dif=mix(dif,.55+.35*abs(nl),${o.trans.toFixed(2)});`:''}
   reflectedLight.directDiffuse+=Lc*dif*BRDF_Lambert(material.diffuseColor)*3.14159;
   PhysicalMaterial m2_=material;m2_.roughness=max(material.roughness,.16);vec3 sp=BRDF_GGX(Dv,geometryViewDir,normal,m2_);reflectedLight.directSpecular+=Lc*max(nl,0.)*dl*min(sp,vec3(5.))*2.2;
   reflectedLight.indirectSpecular+=Lc*.06*material.specularColor*(1.-material.roughness);}
   for(int i=0;i<4;i++){vec3 q=uPL[i].xyz-vWP;float d2=dot(q,q),r2=uPL[i].w*uPL[i].w;if(d2<r2){float k=1.-d2/r2;vec3 l=normalize((viewMatrix*vec4(q,0.)).xyz);reflectedLight.directDiffuse+=uPC[i]*k*k/(d2+1.)*max(dot(normal,l)*.8+.2,0.)*material.diffuseColor;}}
   ${o.flights||''}`)
   .replace('#include <aomap_fragment>',`reflectedLight.indirectDiffuse*=gAO;reflectedLight.directDiffuse*=mix(1.,gAO,.7);reflectedLight.indirectSpecular*=gAO;`)
   .replace('#include <opaque_fragment>',`${o.femit||''}
   ${o.mirror?`{${o.mirror}}`:''}
   if(uInM>.5&&vWP.y<uMY+${(o.clipY??-.02).toFixed(2)}&&${o.keepM?'false':'true'})discard;
   #include <opaque_fragment>
   {vec3 dv=vWP-cameraPosition;float ds=length(dv);float hz=1.-exp(-pow(ds*uHaze,1.15));hz*=${(o.hazeK??1).toFixed(2)};gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeCol(dv/ds,uMoonD,uHazeA,uHazeB),hz);}
   ${o.fend||''}`);
  if(o.hook)o.hook(s);};
 M.customProgramCacheKey=()=>o.key||JSON.stringify([o.tex,o.moss,o.sway,o.floor,o.wetK,o.nk,o.trans,o.vbody,o.femit,o.mirror,o.fcol,o.frough,o.fnor,o.fend,o.flights,o.hazeK,o.clipY,o.keepM,o.side]);
 if(o.sway||o.vdepth){const D=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});D.onBeforeCompile=()=>{};M.userData.depth=D;}
 return M;}
// 映り込み(床と水で共用)。R: 反射の色。縦に長くにじませる
export const MIRROR=(str,blur,f0)=>`vec3 V_=normalize(cameraPosition-vWP);vec3 Nr=normalize(mix(vec3(0.,1.,0.),gN,mirN));vec3 Rv=reflect(-V_,Nr);Rv.y=abs(Rv.y)+.002;float tt=clamp(9./max(Rv.y*2.,.25),6.,26.);vec3 Q=vWP+Rv*tt;vec4 c_=uMM*vec4(Q.x,Q.y,Q.z,1.);vec2 uv_=c_.xy/c_.w*.5+.5;float ro=clamp(mirR,0.,1.);
 vec3 R_=vec3(0.);float W_=0.,j_=h21(gl_FragCoord.xy*.731+.17)-.5;for(int i=0;i<9;i++){float k=(float(i)-4.+j_)/4.;float w=exp(-k*k*2.2);vec2 of=vec2((h21(vec2(float(i),j_))-.5)*.010,k*${blur})*ro;R_+=min(textureLod(uMir,clamp(uv_+of,.003,.997),.6+ro*4.).rgb,vec3(9.))*w;W_+=w;}R_/=W_;
 float F_=${f0}+(1.-${f0})*pow(1.-max(dot(V_,Nr),0.),5.);outgoingLight+=R_*F_*${str};`;
export function makeMats(R,atlas){T=bakeAll(R);const D=THREE.DoubleSide;
 const m={wood:mk({tex:'wood',scale:[.5,1.3]}),woodR:mk({tex:'wood',scale:[.5,1.3],color:0xd8886a}),woodP:mk({tex:'wood',scale:[.4,1.],color:0xffe2b8}),woodB:mk({tex:'wood',scale:[.5,1.3],color:0x6b625f}),
  red:mk({tex:'red',scale:[.5,.5],env:1,wetK:.9}),black:mk({tex:'red',scale:[.5,.5],color:0x24242c,env:1}),kawara:mk({tex:'kawara',scale:[1,1],env:1.3,wetK:1}),stone:mk({tex:'stone',scale:[.5,.5]}),stoneM:mk({tex:'stone',scale:[.5,.5],moss:.52,wetK:.5}),rock:mk({tex:'stone',scale:[.22,.22],moss:.6,color:0xa9a4b4,nk:1.3}),
  plaster:mk({tex:'plaster',scale:[.4,.4],wetK:.2}),paper:mk({tex:'paper',scale:[1,1],wetK:0}),cloth:mk({tex:'cloth',scale:[1,1],side:D,sway:1,trans:.6,wetK:0}),fabric:mk({tex:'cloth',scale:[1,1],wetK:0,trans:.3}),cloth2:mk({tex:'paper',scale:[2,2],side:D,trans:.75,wetK:0,femit:'outgoingLight+=vColor.rgb*lvC(vWP-wN_*.3)*.07;'}),gold:mk({tex:'gold',scale:[2,2],env:2.2,wetK:0}),rope:mk({tex:'rope',scale:[1,1],wetK:0,color:0xfff0e0,fcol:'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4,.5,.1))),.30);'}),straw:mk({tex:'straw',scale:[1,1],wetK:.2}),bark:mk({tex:'bark',scale:[1,.5]}),
  ceramic:mk({rough:.16,env:1.5,wetK:0}),matte:mk({rough:.75,wetK:.2}),gloss:mk({rough:.28,env:1.2,wetK:0}),metal:mk({rough:.34,metal:.9,env:1.6}),
  glow:mk({rough:1,wetK:0,noCast:1,femit:'outgoingLight=vColor.rgb*vColor.rgb*3.2;'}),
  // 灯りのともった障子・窓。頂点色=明るさ
  shoji:mk({tex:'paper',scale:[1,1],wetK:0,femit:`{float q=fb2(vWP.xz*.9+vWP.yy*.8);outgoingLight=outgoingLight*.35+vec3(1.35,.52,.125)*vColor.rgb*tx_.rgb*tx_.rgb*(.42+1.15*q);}`}),
  sign:mk({map:atlas,rough:.7,wetK:.2}),signS:mk({map:atlas,rough:.9,side:D,sway:1,trans:.6,wetK:0,tex:'cloth',scale:[6,6]}),signG:mk({map:atlas,rough:.9,wetK:0,noCast:1,femit:'outgoingLight=diffuseColor.rgb*vec3(2.0,1.02,.36)*vColor.rgb+outgoingLight*.2;'}),
  ground:mk({tex:'ground',scale:[.25,.25],fcol:`{float sl=1.-wN_.y;float q=fb2(vWP.xz*.12);diffuseColor.rgb*=.55+.8*q;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.095,.11)*(.5+fb2(vWP.xy*.8+vWP.zz*.6)),smoothstep(.30,.55,sl));}`}),
  glass:mk({rough:.06,env:2,wetK:0,transparent:true,opacity:.28,noCast:1}),
 };
 m.pave=mk({tex:'pave',scale:[1/4.8,1/4.8],floor:1,clipY:-.5,fcol:`float pud=smoothstep(.50,.66,fb2(vWP.xz*.33+3.1)*.8+fb2(vWP.xz*1.3)*.26);float wetA=clamp(.42+pud*.65,0.,1.)*uWet;diffuseColor.rgb*=mix(1.,.50,wetA);`,
  frough:`roughnessFactor=mix(roughnessFactor,.10+.25*tx_.a,wetA);`,fnor:`normal=normalize(mix(normal,normalize(vNormal),wetA*.55));`,
  mirror:`float mirN=mix(.30,.06,pud);if(uRain>0.){gN.xz+=uRain*.25*(vec2(vn2(vWP.xz*14.+uT*3.),vn2(vWP.zx*14.-uT*3.))-.5);}float mirR=mix(.62,.10,pud*uWet);`+MIRROR('mix(.6,3.0,wetA)*gAO','.12','.075')});
 m.paveS=mk({tex:'stone',scale:[.5,.5],fcol:`float wetA=.8*uWet*max(wN_.y,0.);diffuseColor.rgb*=mix(1.,.55,wetA);`,floor:1,frough:`roughnessFactor=mix(roughnessFactor,.16+.3*tx_.a,wetA);`,mirror:`if(wN_.y>.9){float mirN=.16;float mirR=.55;`+MIRROR('wetA*1.3*gAO','.07','.05')+`}`});
 m.water=mk({rough:.08,color:0x0a1418,floor:1,clipY:-9,keepM:1,env:0,fnor:`{vec2 p=vWP.xz;p.x+=uT*.55;float e=.05;
   #define WV(q) (fb2((q)*vec2(.9,1.7)+uT*.10)*.6+fb2((q)*3.7-uT*.22)*.22)
   float a=WV(p),b=WV(p+vec2(e,0.)),c=WV(p+vec2(0.,e));vec3 n=normalize(vec3((a-b)/e*.16,1.,(a-c)/e*.16));normal=normalize((viewMatrix*vec4(n,0.)).xyz);}`,
  mirror:`float mirN=1.;float mirR=.22;`+MIRROR('2.2','.07','.10')});
 for(const k of['plaster','ground'])m[k].userData.k=k;return m;}
export {T as TEX};
