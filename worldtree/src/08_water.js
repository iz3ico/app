/* ===================== the eight places to stand ===================== */
const VIEWP=[[14,3.2,292],[24,0,76],[-31,70,35],[-58,1.0,172],[0,0,0],[-84,0,-38],[-90,0,-50],[18,0,-64]];
/* ===================== water ===================== */
let waterMat;const waters=[];
function buildWater(){
  waterMat=mat(`varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  `uniform highp sampler2D tDepth;uniform sampler2D tScene,tRefl;uniform mat4 uRM,uInvPV;uniform vec2 uRes;uniform vec4 uFall[6];uniform float uLevel;varying vec3 vW;
vec3 wpos(vec2 uv,float d){vec4 p=uInvPV*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
float wave(vec2 p){float t=uT;return texture(n3,vec3(p*.019+vec2(t*.0032,t*.0015),t*.008)).r+texture(n3,vec3(p.yx*.052-vec2(t*.007,-t*.004),t*.014)).g*.40+texture(n3,vec3(p*vec2(.13,.19)+vec2(-t*.014,t*.011),t*.03)).b*.12;}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;float sd=texture2D(tDepth,uv).r;if(gl_FragCoord.z>sd)discard;
  vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;
  float e=.35+dist*.004;float h=wave(vW.xz);vec2 g=vec2(wave(vW.xz+vec2(e,0.))-h,wave(vW.xz+vec2(0.,e))-h)/e*.50;
  float churn=0.;
  for(int i=0;i<6;i++){vec4 f=uFall[i];if(f.w<.5)continue;vec2 d=vW.xz-f.xy;float L=max(0.,length(d)-f.z*.42)+.01;if(L>90.)continue;vec2 u=d/max(length(d),.01);
    float a=exp(-L*.050);g+=u*cos(L*1.15-uT*2.6+texture(n3,vec3(vW.xz*.05,uT*.06)).r*6.)*.085*a;
    float nz=texture(n3,vec3(vW.xz*.10-u*uT*.10,uT*.11)).g;churn=max(churn,smoothstep(17.,1.,L+nz*13.-6.));g+=(vec2(texture(n3,vec3(vW.xz*.21,uT*.25)).r,texture(n3,vec3(vW.zx*.19,uT*.27)).g)-.5)*.5*a*a;}
  g*=1./(1.+dist*.0065);vec3 N=normalize(vec3(-g.x,1.,-g.y));
  vec3 bot=wpos(uv,sd);float thick=sd>=.99999?60.:length(bot-vW);
  vec2 ruv=uv+N.xz*.06*clamp(thick*.3,0.,1.)/(1.+dist*.02);float rd=texture2D(tDepth,ruv).r;if(rd<gl_FragCoord.z){ruv=uv;rd=sd;}
  vec3 rb=wpos(ruv,rd);thick=rd>=.99999?60.:length(rb-vW);float depth=max(0.,vW.y-rb.y);
  vec3 refr=texture2D(tScene,ruv).rgb;
  // clear water: a long way to the blue, nothing milky in it
  vec3 ab=exp(-(thick*.35+depth*.5)*vec3(.062,.044,.026));vec3 lit=lvol(vW+vec3(0.,4.,0.));
  vec3 body=vec3(.012,.014,.050)+lit*vec3(.020,.030,.060);vec3 under=refr*ab+body*(1.-ab.r);
  vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 refl;
  if(abs(vW.y-uLevel)<.5){vec4 rp=uRM*vec4(vW,1.);vec2 m=rp.xy/rp.w+N.xz*vec2(.060,.20)/(1.+dist*.010);float st=.006+.010*smoothstep(20.,200.,dist);
    refl=texture2D(tRefl,m).rgb*.34+texture2D(tRefl,m+vec2(0.,st)).rgb*.25+texture2D(tRefl,m-vec2(0.,st)).rgb*.25+texture2D(tRefl,m+vec2(0.,st*2.4)).rgb*.16;}
  else refl=envS(R);
  {float mi=smoothstep(.20,.0,R.y)*smoothstep(330.,120.,length(vW.xz))*.75;refl=mix(refl,vec3(.21,.24,.56),mi*(.55+.45*texture(n3,vec3(vW.xz*.006+N.xz*.2,uT*.004)).r));}
  refl/=1.+max(max(refl.r,refl.b)-.35,0.)*.9;
  float nv=max(dot(N,V),0.),fr=.028+.972*pow(1.-nv,4.4);
  vec3 c=mix(under,refl*vec3(.98,.95,1.0),clamp(fr*1.02,0.,1.));
  vec3 T=normalize(uTree-vW);c+=vec3(.80,.70,1.)*pow(max(dot(N,normalize(T+V)),0.),420.)*.9+vec3(.7,.8,1.)*pow(max(dot(N,normalize(uMoon+V)),0.),700.)*1.5;
  // small stars of light riding the crests
  {vec2 q=vW.xz*(dist<60.?2.3:.8);vec2 id=floor(q);float r=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453);c+=mix(vec3(.9,.55,1.),vec3(.6,.85,1.),fract(r*17.))*step(.972,r)*smoothstep(.40,.0,length(fract(q)-.5))*pow(.5+.5*sin(uT*.8+r*400.+h*30.),10.)*.9*smoothstep(150.,20.,dist);}
  float sh=1.-smoothstep(0.,.30,depth);float fn=texture(n3,vec3(vW.xz*.45,uT*.04)).r;
  float foam=max(sh*smoothstep(.55,.72,fn+sin(depth*30.-uT*.9)*.05)*.38,churn*smoothstep(.34,.66,texture(n3,vec3(vW.xz*.26,uT*.2)).b+churn*.22));
  c=mix(c,lit*.35+vec3(.20,.26,.50),clamp(foam,0.,.62));
  c=mix(texture2D(tScene,uv).rgb,c,smoothstep(0.,.05,max(0.,vW.y-wpos(uv,sd).y)));
  float hz=1.-exp(-dist*.0006);c=mix(c,uFogCol*1.2,hz*.5);
  gl_FragColor=vec4(max(c,0.),1.);}`,
  {tDepth:{value:null},tScene:{value:null},tRefl:{value:null},uRM:{value:new THREE.Matrix4()},uInvPV:{value:new THREE.Matrix4()},uRes:{value:new THREE.Vector2()},uLevel:{value:0},uFall:{value:[...Array(6)].map(()=>new THREE.Vector4())}},{depthTest:false,depthWrite:false,side:THREE.DoubleSide});
  FALLS.filter(f=>f.lake).sort((a,b)=>b.w-a.w).slice(0,6).forEach((f,i)=>{const T=sqrt(2*f.h/9.8)*f.v;waterMat.uniforms.uFall.value[i].set(f.x+f.out[0]*T,f.z+f.out[1]*T,f.w,1)});
  const disc=(R,y,cx=0,cz=0)=>{const P=[cx,y,cz],I=[],n=200;for(let i=0;i<n;i++){const a=i/n*TAU,r=R(a);P.push(cx+cos(a)*r,y,cz+sin(a)*r);I.push(0,1+(i+1)%n,1+i)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);const m=new THREE.Mesh(g,waterMat);m.frustumCulled=false;waterScene.add(m)};
  const q=ISL.find(o=>o.id==='mirror');disc(a=>q.Rf(a)*.985,q.y-.6,q.x,q.z);disc(a=>RC(a)-1.2,0);disc(a=>PR(a)-.6,WL[1])}

/* ===================== falls: many threads of water, each on its own arc ===================== */
const FXU={tDepth:{value:null},uRes:{value:new THREE.Vector2()},uNF:{value:new THREE.Vector2(.3,6000)},uPx:{value:600},uSoft:{value:1}};
const SOFT=`uniform highp sampler2D tDepth;uniform vec2 uRes,uNF;uniform float uSoft;
float lz(float d){return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);}
float soft(float k){if(uSoft<.5)return 1.;float s=texture2D(tDepth,gl_FragCoord.xy/uRes).r;return clamp((lz(s)-lz(gl_FragCoord.z))/k,0.,1.);}
vec3 air(vec3 c,float d){return mix(uFogCol*1.9+vec3(.03,.05,.10),c,exp(-d*.00085));}
`;
const fxm=(vs,fs,u={},o={})=>mat(vs,SOFT+fs,{...FXU,...u},{transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,...o});
const fxFront=new THREE.Scene(),fxMid=new THREE.Scene();let sheetMat;
function buildFalls(){const r=RNG(8);
  sheetMat=fxm(`attribute vec4 aF,aG;varying vec4 vF,vG;varying vec3 vW;void main(){vF=aF;vG=aG;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  `varying vec4 vF,vG;varying vec3 vW;void main(){if(vW.y<uClip)discard;float s=vF.x,a=vF.y,id=vF.z,h=vG.x;
   // arrival time, so the pattern stretches as the water gathers speed
   float tt=sqrt(s+.012)*sqrt(h)*.452;float dist=length(vW-cameraPosition);float fine=smoothstep(520.,60.,dist);
   float q=1./vG.y;
   float n1=texture(n3,vec3(a*.16*q+id,tt*.42-uT*.20,id*.7)).r,n2=texture(n3,vec3(a*.62*q+id*3.,tt*.85-uT*.42,.3+id)).g,n4=texture(n3,vec3(a*1.9*q,tt*2.3-uT*1.1,id)).b;
   float edge=abs(vF.w);
   float al=smoothstep(.30,.80,n1*.55+n2*.45+(n4-.5)*.26*fine+.05*(1.-s));
   al*=1.-smoothstep(.30,1.,edge+(n2-.5)*.5);
   al=clamp(al*(1.12-s*.30)+smoothstep(.07,0.,s)*.22*(1.-edge),0.,1.)*smoothstep(0.,.012+n1*.02,s);
   float end=vG.z>.5?smoothstep(1.02,.94,s):smoothstep(1.,.38,s+(n1-.5)*.35);
   vec3 N=normalize(vec3(vG.w,0.,0.)+vec3(.0001,.35,.0));
   vec3 L=lvol(vW)*.40+vec3(.20,.22,.52)+vec3(.52,.56,1.)*.42*shadow(vW)+mix(vec3(.55,.35,.9),vec3(.3,.45,.9),s)*.25;
   L*=mix(1.,.62,vG.z>.5?0.:smoothstep(.0,.5,s));vec3 c=L*(.30+n2*.66+n4*.30*fine)*.36+vec3(.80,.84,1.1)*pow(max(n4*.5+n2*.6,0.),3.6)*.50;
   c*=.9+.25*smoothstep(.75,1.,s);c=air(c,dist);
   gl_FragColor=vec4(c,clamp(al*.54*soft(1.5)*end,0.,1.));}`);
  const P=[],F_=[],G_=[],I=[];
  for(const f of FALLS){const T=sqrt(2*f.h/9.8),dens=f.lake?2.2:f.rim?(f.main?1.35:1):1.6,ns=Math.round(clamp(f.w*dens,7,f.main?70:34)*(isTouch?.7:1)),gs=f.w/ns,N=f.lake?26:34,sc=max(1,gs/.55);
    f.fx=f.x+f.out[0]*f.v*T;f.fz=f.z+f.out[1]*f.v*T;
    for(let k=0;k<ns;k++){const across=(k/(ns-1)-.5)*f.w+r.s(gs*.6),ch=noise(across*.23/sc+7.3,f.w*.11,f.x*.1);if(f.w>10&&ch<-.16&&r()<.85)continue;
      const wd=gs*r.r(2.0,6.5),dp=r.s(.38)+ch*.35,drop=noise(across*.3/sc,2.2,1.7)*min(3,f.w*.10),id=r()*9,b=P.length/3,end=f.lake?1:r.r(.72,1);
      for(let j=0;j<=N;j++){const s=pow(j/N,1.35)*end,t=sqrt(s)*T,v=f.v*(1+dp),y=f.y-4.9*t*t;for(let i=0;i<=3;i++){const e=i/3-.5,ac=across+e*wd*(1+s*1.4)+noise(id,s*5,across*.3)*s*gs*2.2,bl=(1-4*e*e)*wd*.30+noise(across*.5/sc,s*5,id)*s*sc*1.6;
          P.push(f.x+f.out[0]*(v*t+bl)-f.out[1]*ac,y+drop*(1-s)*(s>.0?1:0),f.z+f.out[1]*(v*t+bl)+f.out[0]*ac);F_.push(s,across+e*wd,id,e*2);G_.push(f.h,sc,f.lake?1:0,e)}}
      for(let j=0;j<N;j++)for(let i=0;i<3;i++){const a=b+j*4+i;I.push(a,a+4,a+1,a+1,a+4,a+5)}}
    const near=f.lake||f.rim;if(near)for(let s=.1;s<=1;s+=.3)addLight(f.x+f.out[0]*(f.v*T*sqrt(s)+4),f.y-f.h*s,f.z+f.out[1]*(f.v*T*sqrt(s)+4),[.42,.46,.95],f.main?1.6:.9,f.main?44:24)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('aF',new THREE.Float32BufferAttribute(F_,4));g.setAttribute('aG',new THREE.Float32BufferAttribute(G_,4));g.setIndex(I);const m=new THREE.Mesh(g,sheetMat);m.frustumCulled=false;fxScene.add(m)}
function points(n,gen,vs,fs,o,sc=fxFront){const A=new Float32Array(n*3),B=new Float32Array(n*4),C=new Float32Array(n*4);for(let i=0;i<n;i++){const d=gen(i);A.set(d.p,i*3);B.set(d.a,i*4);C.set(d.b||[0,0,0,0],i*4)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(A,3));g.setAttribute('aA',new THREE.BufferAttribute(B,4));g.setAttribute('aB',new THREE.BufferAttribute(C,4));
  const m=new THREE.Points(g,fxm(`precision highp sampler3D;attribute vec4 aA,aB;uniform float uT,uPx;uniform sampler3D uLV;uniform vec3 uVMin,uVInv;varying vec4 vK;varying vec3 vC;`+vs,`varying vec4 vK;varying vec3 vC;`+fs,{},o));m.frustumCulled=false;sc.add(m);return m}
function buildAir(){const r=RNG(12),q=isTouch?.5:1,add={blending:THREE.AdditiveBlending};const lake=FALLS.filter(f=>f.lake),big=FALLS.filter(f=>f.main);
  const pick=()=>{const t=r();return t<.66?r.pick(big):r.pick(FALLS)};
  // drops thrown off the falls
  points(5200*q|0,()=>{const f=pick();return{p:[f.x,f.y,f.z],a:[f.out[0],f.out[1],r.s(.52)*f.w,f.v*(1+r.s(.45))],b:[r(),f.h*(f.lake?1:.7),r.r(.05,.16)*(f.lake?1:1.5),r.s(1)]}},
   `void main(){float T=sqrt(2.*aB.y/9.8);float k=fract(aB.x+uT/T*.42),t=k*T;vec3 p=position;p.xz+=aA.xy*aA.w*t+vec2(-aA.y,aA.x)*(aA.z+aB.w*t*.8);p.y-=4.9*t*t;vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float s=aB.z*uPx*(1.+k)/-mv.z;gl_PointSize=clamp(s,1.,7.);vK=vec4(.55*min(1.,s)*(1.-k*.5),2.2,.6,0.);vC=texture(uLV,(p-uVMin)*uVInv).rgb*.4+vec3(.62,.66,1.05);}`,
   `void main(){vec2 q=gl_PointCoord-.5;float d=length(q*vec2(vK.y,1.));if(d>.5)discard;gl_FragColor=vec4(vC,vK.x*smoothstep(.5,.1,d)*soft(vK.z));}`,{},fxMid);
  // steam that stands where water meets water, or trails off beneath an island
  points(620*q|0,i=>{const f=r()<.75?r.pick(lake):r.pick(FALLS),k=f.lake?1:0;return{p:k?[f.fx-(f.fx-f.x)*(i%3?0:.5),i%3?0:f.h*r.r(.1,.6),f.fz-(f.fz-f.z)*(i%3?0:.5)]:[f.x+(f.fx-f.x)*.75,f.y-f.h*r.r(.55,1),f.z+(f.fz-f.z)*.75],a:[f.out[0],f.out[1],r.s(.62)*f.w,r()],b:[r.r(-3,10),r.r(.4,1),(k?r.r(6,15):r.r(12,30))*(.4+min(f.w,40)/26),k]}},
   `void main(){float life=fract(aA.w+uT*.026*aB.y);vec3 p=position;p.xz+=vec2(-aA.y,aA.x)*aA.z*(1.+life*.4)+aA.xy*(aB.x*.7+life*13.);p.y+=aB.w*(.8+life*life*15.*aB.y);vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float z=-mv.z;gl_PointSize=min(380.,aB.z*uPx*(.6+life)/z);vK=vec4(.17*sin(life*3.14159)*smoothstep(10.,80.,z)*exp(-z*.0011),1.,7.,aA.w);vC=texture(uLV,(p-uVMin)*uVInv).rgb*.30+vec3(.20,.24,.52);}`,
   `void main(){vec2 q=gl_PointCoord-.5;float n=texture(n3,vec3(q*1.2+vK.w*7.,uT*.025+vK.w)).r;float a=smoothstep(.5,.0,length(q)+(n-.5)*.55);gl_FragColor=vec4(vC,a*vK.x*soft(vK.z));}`,{},fxMid);
  // lights that wander in the air around the eye, near and far
  const mote=(n,bx,by,s0,s1,am)=>points(n*q|0,()=>({p:[r()*bx,r()*by,r()*bx],a:[r(),r(),r(),r()]}),
   `void main(){vec3 box=vec3(${bx}.,${by}.,${bx}.);vec3 p=position+vec3(sin(uT*.09+aA.x*30.)*1.2+uT*.08*(aA.y-.5),uT*.07*(aA.z-.45)+sin(uT*.13+aA.w*20.)*.5,cos(uT*.07+aA.y*30.)*1.2);p=mod(p-cameraPosition+box*.5,box)+cameraPosition-box*.5;vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float z=-mv.z,s=(${s0}+pow(aA.x,7.)*${s1})*uPx/z;gl_PointSize=clamp(s,2.6,13.);
    float tw=.5+.5*sin(uT*(.35+aA.y*.6)+aA.z*40.);vK=vec4(tw*clamp(s*.6,.08,1.)*smoothstep(1.,5.,z)*smoothstep(${bx}.*.5,${bx}.*.3,z)*${am},1.,1.,0.);vC=texture(uLV,(p-uVMin)*uVInv).rgb*.5+(aA.w<.45?vec3(.62,.50,1.15):aA.w<.72?vec3(.45,.70,1.2):aA.w<.9?vec3(1.1,.55,1.05):vec3(1.05,1.,1.2));}`,
   `void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vC*1.5,vK.x*(smoothstep(.5,.05,d)*.5+smoothstep(.17,.02,d))*soft(.5));}`,add);
  mote(1300,54,30,'.014','.055','1.');mote(2200,300,130,'.04','.20','.42');
  // the Tree sheds light, very slowly
  points(2400*q|0,()=>{const a=r()*TAU,d=sqrt(r())*150;return{p:[cos(a)*d,r.r(44,215),sin(a)*d*.9],a:[r(),r(),r(),r()]}},
   `void main(){float k=fract(aA.x+uT*(.006+.006*aA.y));vec3 p=position;p.y-=k*46.-20.;p.x+=sin(uT*.16+aA.z*40.+k*8.)*3.;p.z+=cos(uT*.13+aA.w*40.+k*7.)*3.;vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float s=(.16+pow(aA.z,6.)*.5)*uPx/-mv.z;gl_PointSize=clamp(s,2.6,12.);vK=vec4(sin(k*3.14159)*(.35+.65*pow(.5+.5*sin(uT*(.5+aA.y)+aA.w*50.),2.))*clamp(s,.3,1.)*smoothstep(1.,6.,-mv.z),1.,1.,0.);vC=aA.w<.4?vec3(1.1,.62,1.1):aA.w<.75?vec3(.72,.66,1.3):vec3(.55,.85,1.3);}`,
   `void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vC*1.6,vK.x*(smoothstep(.5,.05,d)*.45+smoothstep(.17,.02,d))*soft(.5));}`,add)}
