/* ===================== water ===================== */
const FALLS=[]; // {x,z,y,w,dir:[dx,dz],v}
const RIP=[...Array(10)].map(()=>new THREE.Vector4(0,0,-99,0));let ripI=0;
function ripple(x,z,str){RIP[ripI].set(x,z,U.uT.value,str);ripI=(ripI+1)%RIP.length}
let waterMat;
function buildWater(){
  const fallV=[...Array(3)].map((_,i)=>new THREE.Vector4(...(FALLS[i]?[FALLS[i].fx,FALLS[i].fz,FALLS[i].w,1]:[0,0,0,0])));
  waterMat=mat(
  `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  `uniform highp sampler2D tDepth;uniform sampler2D tScene,tRefl;uniform mat4 uRM,uInvPV;uniform vec2 uRes;uniform vec4 uFall[3],uRip[10];varying vec3 vW;
vec3 wpos(vec2 uv,float d){vec4 p=uInvPV*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
float wave(vec2 p){float t=uT;
  return texture(n3,vec3(p*.021+vec2(t*.0045,t*.002),t*.012)).r*1.0+texture(n3,vec3(p.yx*.057-vec2(t*.011,-t*.006),t*.021)).g*.42+texture(n3,vec3(p*.17+vec2(-t*.022,t*.017),t*.05)).b*.11;}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;float sd=texture2D(tDepth,uv).r;
  if(gl_FragCoord.z>sd)discard;
  vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;
  float e=.35;float h=wave(vW.xz);vec2 g=vec2(wave(vW.xz+vec2(e,0.))-h,wave(vW.xz+vec2(0.,e))-h)/e*.62;
  float churn=0.;
  for(int i=0;i<3;i++){vec4 f=uFall[i];if(f.w<.5)continue;vec2 d=vW.xz-f.xy;d.y=sign(d.y)*max(0.,abs(d.y)-f.z*.45);float r=length(d)+.001;
    float a=exp(-r*.055);g+=d/r*cos(r*2.1-uT*7.+texture(n3,vec3(vW.xz*.09,uT*.1)).r*5.)*.16*a;
    float nz=texture(n3,vec3(vW.xz*.19-d/r*uT*.35,uT*.23)).g;churn=max(churn,smoothstep(13.,1.,r+nz*9.-4.));g+=(vec2(texture(n3,vec3(vW.xz*.31,uT*.5)).r,texture(n3,vec3(vW.zx*.29,uT*.55)).g)-.5)*.8*a*a;}
  for(int i=0;i<10;i++){vec4 p=uRip[i];float age=uT-p.z;if(age<0.||age>4.5)continue;vec2 d=vW.xz-p.xy;float r=length(d)+.001,x=r-age*1.7-.1;
    g+=d/r*sin(x*11.)*exp(-x*x*3.)*p.w*(1.-age/4.5)*.35;}
  g*=1./(1.+dist*.012);
  vec3 N=normalize(vec3(-g.x,1.,-g.y));
  bool below=cameraPosition.y<0.;
  vec3 bot=wpos(uv,sd);float depth=max(0.,-bot.y);float thick=sd>=.99999?40.:length(bot-vW);
  // refraction
  vec2 ruv=uv+N.xz*.045*clamp(thick*.35,0.,1.)/(1.+dist*.025);
  float rd=texture2D(tDepth,ruv).r;if(rd<gl_FragCoord.z){ruv=uv;rd=sd;}
  vec3 rb=wpos(ruv,rd);thick=rd>=.99999?40.:length(rb-vW);depth=max(0.,-rb.y);
  vec3 refr=texture2D(tScene,ruv).rgb;
  vec3 ab=exp(-(thick*.45+depth*.6)*vec3(.21,.048,.030));
  vec3 lit=lvol(vW+vec3(0.,4.,0.));
  vec3 deep=vec3(.002,.022,.072)+lit*vec3(.012,.045,.075);
  vec3 shallow=vec3(.008,.230,.270)*(1.+lit*.55);
  vec3 body=mix(shallow,deep,smoothstep(.5,8.,depth));
  vec3 under=refr*ab*vec3(.86,1.02,1.08)+body*(1.-ab.g);
  // reflection
  vec4 rp=uRM*vec4(vW,1.);vec2 muv=rp.xy/rp.w+N.xz*vec2(.035,.09)/(1.+dist*.018);
  vec3 refl=texture2D(tRefl,muv).rgb*.6+texture2D(tRefl,muv+vec2(0.,.006+g.y*.02)).rgb*.25+texture2D(tRefl,muv-vec2(0.,.012)).rgb*.15;
  float nv=max(dot(N,V),0.);float fr=.028+.972*pow(1.-nv,4.6);
  vec3 c=mix(under,refl*vec3(.86,.95,1.08),clamp(fr,0.,1.));
  // glints
  vec4 ld=ldir(vW+vec3(0.,4.,0.));vec3 Ld=normalize(ld.xyz+vec3(0.,.5,0.));vec3 H=normalize(Ld+V);
  c+=lit*pow(max(dot(N,H),0.),320.)*1.8;
  c+=vec3(.55,.75,1.)*pow(max(dot(N,normalize(vec3(.15,.55,-.82)+V)),0.),600.)*1.4;
  // shore foam & churn
  float sh=1.-smoothstep(0.,.35,depth);float fn=texture(n3,vec3(vW.xz*.55,uT*.09)).r;
  float foam=max(sh*smoothstep(.56,.72,fn+sin(depth*38.-uT*1.8)*.05)*.45,churn*smoothstep(.38,.7,texture(n3,vec3(vW.xz*.42,uT*.45)).b+churn*.2));
  c=mix(c,(lit*.55+vec3(.20,.34,.55)),clamp(foam,0.,.85));
  c=mix(texture2D(tScene,uv).rgb,c,smoothstep(0.,.06,max(0.,-wpos(uv,sd).y)));
  if(below){c=mix(refr,vec3(.01,.08,.13),.45);}
  gl_FragColor=vec4(c,1.);}`,
  {tDepth:{value:null},tScene:{value:null},tRefl:{value:null},uRM:{value:new THREE.Matrix4()},uInvPV:{value:new THREE.Matrix4()},uRes:{value:new THREE.Vector2()},uFall:{value:fallV},uRip:{value:RIP}},{depthTest:false,depthWrite:false,side:THREE.DoubleSide});
  const g=new THREE.PlaneGeometry(460,700,1,1);g.rotateX(-PI/2);const m=new THREE.Mesh(g,waterMat);m.position.set(0,0,-20);waterScene.add(m)}

/* ===================== waterfalls, spray, motes ===================== */
/* shared fx uniforms: depth for soft intersection */
const FXU={tDepth:{value:null},uRes:{value:new THREE.Vector2()},uNF:{value:new THREE.Vector2(.15,900)},uPx:{value:600}};
const SOFT=`uniform highp sampler2D tDepth;uniform vec2 uRes,uNF;
float lz(float d){return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);}
float soft(float k){float s=texture2D(tDepth,gl_FragCoord.xy/uRes).r;return clamp((lz(s)-lz(gl_FragCoord.z))/k,0.,1.);}
`;
const fxm=(vs,fs,u={},o={})=>mat(vs,SOFT+fs,{...FXU,...u},{transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,...o});
/* lip: find where the rock face is, march from open air toward the wall */
function findFall(px,py,pz,dx,dz,w,vel){let best=1e9;const d=V(dx,0,dz).normalize();
  for(let dzz=-w*.45;dzz<=w*.45;dzz+=w*.18)for(let y=py;y>1;y-=(py-1)/7){const o=V(px-d.z*dzz,y,pz+d.x*dzz);if(SD(o.x,o.y,o.z)>0)continue;const h=march(o,d,200);if(h){const t=(h.p.x-o.x)*d.x+(h.p.z-o.z)*d.z;const reach=vel*sqrt(2*(py-y)/9.8);best=min(best,t+reach)}}
  if(best>1e8)return;const x=px+d.x*(best-.8),z=pz+d.z*(best-.8),out=[-d.x,-d.z],T=sqrt(2*py/9.8);
  FALLS.push({x,y:py,z,w,out,v:vel,fx:x+out[0]*vel*T,fz:z+out[1]*vel*T})}
function fallPoint(f,s,across,depth){const T=sqrt(2*f.y/9.8),t=s*T,v=f.v*(1+depth);return V(f.x+f.out[0]*v*t-f.out[1]*across,f.y-4.9*t*t,f.z+f.out[1]*v*t+f.out[0]*across)}
function buildFalls(){
  const r=RNG(8);
  findFall(55,63,-20,1,0,34,2.8);findFall(48,34,-58,.45,-1,8,1.8);findFall(-20,62,-232,-1,-.25,9,2.2);
  const sheetMat=fxm(
  `attribute vec4 aF;varying vec4 vF;varying vec3 vW;void main(){vF=aF;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  `varying vec4 vF;varying vec3 vW;void main(){float s=vF.x,a=vF.y,id=vF.z;
   float fall=sqrt(s+.015);
   float n1=texture(n3,vec3(a*.21+id,fall*2.3-uT*.62,id*.7)).r;float n2=texture(n3,vec3(a*.83+id*3.,fall*4.6-uT*1.35,.3)).g;float n3_=texture(n3,vec3(a*2.6,fall*13.-uT*3.6,id)).b;
   float al=smoothstep(.34,.78,n1*.55+n2*.45+(n3_-.5)*.35);
   al*=1.-smoothstep(.45,1.,abs(vF.w))*(.7+.3*n1);
   al=clamp(al*(1.1-s*.25)+smoothstep(.1,0.,s)*.12,0.,1.)*smoothstep(0.,.035+n1*.06,s);
   vec3 L=lvol(vW)*.45+vec3(.12,.23,.47);
   vec3 c=L*(.6+n2*1.1+n3_*.5)+vec3(.55,.70,.95)*pow(n3_,3.)*.9;
   c*=1.+smoothstep(.75,1.,s)*.2;c*=mix(.62,1.,smoothstep(12.,70.,length(vW-cameraPosition)));
   al*=mix(.4,1.,smoothstep(10.,55.,length(vW-cameraPosition)));
   gl_FragColor=vec4(c,al*.66*soft(1.5)*(.55+.45*smoothstep(1.02,.93,s)));}`);
  const P=[],F_=[],I=[];
  for(const f of FALLS){const strands=Math.round(f.w*2.6);
    for(let k=0;k<strands;k++){let across=(k/(strands-1)-.5)*f.w+r.s(.5);const ch=noise(across*.19+7.3,f.w*.11,.5),notch=f.w>15?noise(across*.13,2.2,1.7)*5.5-max(0,abs(across)/f.w-.3)*12:noise(across*.45,4.2,1.7)*2.6-max(0,abs(across)/f.w-.25)*7;if(f.w>15&&ch<-.12&&r()<.85)continue;const wd=r.r(.5,2.6),depth=r.s(.4),drop=r.r(-2.4,1.1)*(f.w>15?1:.4),id=r()*9,base=P.length/3,N=30;
      for(let j=0;j<=N;j++){const s=j/N;for(let i=0;i<=3;i++){const e=i/3-.5,p=fallPoint(f,s,across+e*wd*(1+s*1.5),depth);p.y+=(notch+drop*.4)*(1-s);const bulge=(1-4*e*e)*wd*.35;p.x+=f.out[0]*bulge+noise(across*.6,s*6,id)*s*.9;p.z+=f.out[1]*bulge+noise(id,s*6,across*.6)*s*.9;P.push(p.x,max(-.2,p.y),p.z);F_.push(s,across+e*wd,id,e*2)}}
      for(let j=0;j<N;j++)for(let i=0;i<3;i++){const a=base+j*4+i;I.push(a,a+4,a+1,a+1,a+4,a+5)}}
    // the stream feeding the lip
    const base=P.length/3;for(let j=0;j<=8;j++){const t=j/8;for(let i=0;i<=10;i++){const ac=(i/10-.5)*f.w*(1-t*.5);P.push(f.x-f.out[0]*t*9-f.out[1]*ac,f.y+.15+t*.9,f.z-f.out[1]*t*9+f.out[0]*ac);F_.push(.02,ac,3.3,(i/10-.5)*2.6)}}
    for(let j=0;j<8;j++)for(let i=0;i<10;i++){const a=base+j*11+i;I.push(a,a+11,a+1,a+1,a+11,a+12)}
    if(f.w>15)for(const k of[-1,1])for(const h of[8,30])addLight(f.fx+f.out[0]*2-f.out[1]*k*f.w*.8,h,f.fz+f.out[1]*2+f.out[0]*k*f.w*.8,[.18,.36,.85],2.4,28);
    for(let s=.15;s<=1;s+=.28){const p=fallPoint(f,s,0,0);addLight(p.x+f.out[0]*3,p.y,p.z+f.out[1]*3,[.32,.52,.9],f.w>15?3:1.6,f.w>15?38:22)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('aF',new THREE.Float32BufferAttribute(F_,4));g.setIndex(I);const sm=new THREE.Mesh(g,sheetMat);sm.frustumCulled=false;fxScene.add(sm);

  /* drops: falling water, splashes, mist, motes, cave drips */
  const points=(n,gen,vs,fs,o)=>{const A=new Float32Array(n*3),B=new Float32Array(n*4),C=new Float32Array(n*4);for(let i=0;i<n;i++){const d=gen(i);A.set(d.p,i*3);B.set(d.a,i*4);C.set(d.b,i*4)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(A,3));g.setAttribute('aA',new THREE.BufferAttribute(B,4));g.setAttribute('aB',new THREE.BufferAttribute(C,4));
    const m=new THREE.Points(g,fxm(`precision highp sampler3D;attribute vec4 aA,aB;uniform float uT,uPx;uniform sampler3D uLV;uniform vec3 uVMin,uVInv;varying vec4 vK;varying vec3 vC;`+vs,fs,{},o));m.frustumCulled=false;fxScene.add(m);return m};
  const PFS=`varying vec4 vK;varying vec3 vC;void main(){vec2 q=gl_PointCoord-.5;float d=length(q*vec2(vK.y,1.));if(d>.5)discard;gl_FragColor=vec4(vC,vK.x*smoothstep(.5,.1,d)*soft(vK.z));}`;
  const big=()=>{const f=r()<.72?FALLS[0]:r.pick(FALLS);return f};
  if(!FALLS.length)return;
  points(5200,()=>{const f=big();return{p:[f.x,f.y,f.z],a:[f.out[0],f.out[1],r.s(.55)*f.w,f.v*(1+r.s(.35))],b:[r(),r.r(.6,1.6),r.r(.05,.2),r.s(1)]}},
   `void main(){float T=sqrt(2.*position.y/9.8);float t=fract(aB.x+uT/T*aB.y*.85)*T;vec3 p=position;p.xz+=aA.xy*aA.w*t+vec2(-aA.y,aA.x)*(aA.z+aB.w*t*.7);p.y-=4.9*t*t;
    vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(24.,aB.z*uPx*(1.+t)/-mv.z);vK=vec4(.5*smoothstep(2.,22.,-mv.z),2.4,.6,0.);vC=texture(uLV,(p-uVMin)*uVInv).rgb*.5+vec3(.40,.62,.95);}`,PFS);
  points(3600,()=>{const f=big();return{p:[f.fx,.1,f.fz],a:[f.out[0],f.out[1],r.s(.55)*f.w,r()],b:[r.s(1),r.r(2,9),r.r(.05,.18),r.r(.5,1.2)]}},
   `void main(){float life=fract(aA.w+uT*aB.w*.55),t=life*aB.y*.2;vec3 p=position;float ang=aB.x*3.14159;p.xz+=vec2(-aA.y,aA.x)*aA.z+(aA.xy*cos(ang)+vec2(-aA.y,aA.x)*sin(ang))*t*3.5;p.y+=aB.y*t-4.9*t*t;
    vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(30.,aB.z*uPx/-mv.z);vK=vec4(p.y<0.?0.:(1.-life)*.75*mix(.45,1.,smoothstep(4.,25.,-mv.z)),1.,.4,0.);gl_PointSize=min(gl_PointSize,14.);vC=texture(uLV,(p-uVMin)*uVInv).rgb*.6+vec3(.45,.66,.98);}`,PFS);
  points(560,()=>{const f=big(),big_=f.w/22;return{p:[f.fx,0,f.fz],a:[f.out[0],f.out[1],r.s(.65)*f.w,r()],b:[r.r(-2,11),r.r(.4,1),r.r(5,15)*(.45+big_*.55),r()]}},
   `void main(){float life=fract(aA.w+uT*.055*aB.y);vec3 p=position;p.xz+=vec2(-aA.y,aA.x)*aA.z*(1.+life*.3)+aA.xy*(aB.x*.6+life*11.);p.y+=.5+life*life*16.*aB.w+aB.w*2.;
    vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(420.,aB.z*uPx*(.6+life)/-mv.z);vK=vec4(.19*sin(life*3.14159)*mix(.04,1.,smoothstep(14.,85.,-mv.z))*smoothstep(1.,6.,-mv.z),1.,6.,aA.w);vC=texture(uLV,(p-uVMin)*uVInv).rgb*.55+vec3(.13,.23,.46);}`,
   `uniform sampler3D n3;uniform float uT;varying vec4 vK;varying vec3 vC;void main(){vec2 q=gl_PointCoord-.5;float n=texture(n3,vec3(q*1.3+vK.w*7.,uT*.05+vK.w)).r;float a=smoothstep(.5,.0,length(q)+(n-.5)*.5);gl_FragColor=vec4(vC,a*vK.x*soft(vK.z));}`.replace('uniform sampler3D n3;uniform float uT;',''));
}
function buildMotes(){
  const r=RNG(12),n=2600,A=new Float32Array(n*3),B=new Float32Array(n*4);for(let i=0;i<n;i++){A.set([r()*60,r()*36,r()*60],i*3);B.set([r(),r(),r(),r()],i*4)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(A,3));g.setAttribute('aA',new THREE.BufferAttribute(B,4));
  const m=new THREE.Points(g,fxm(`precision highp sampler3D;attribute vec4 aA;uniform float uT,uPx;uniform sampler3D uLV;uniform vec3 uVMin,uVInv;varying vec4 vK;varying vec3 vC;
  void main(){vec3 box=vec3(60.,36.,60.);vec3 p=position+vec3(sin(uT*.11+aA.x*30.)*1.5+uT*.12*(aA.y-.5),uT*.09*(aA.z-.45)+sin(uT*.17+aA.w*20.)*.6,cos(uT*.09+aA.y*30.)*1.5);
   p=mod(p-cameraPosition+box*.5,box)+cameraPosition-box*.5;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float s=(.018+pow(aA.x,8.)*.07)*uPx/-mv.z;gl_PointSize=clamp(s,1.,14.);
   float tw=.55+.45*sin(uT*(.6+aA.y)+aA.z*40.);vK=vec4(tw*clamp(s,.25,1.)*smoothstep(.6,3.,-mv.z)*(p.y>0.?1.:0.),1.,1.,0.);vC=texture(uLV,(p-uVMin)*uVInv).rgb*1.1+mix(vec3(.10,.28,.6),vec3(.42,.22,.65),aA.w)*.8;}`,
  `varying vec4 vK;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vC*1.6,vK.x*smoothstep(.5,.05,d)*soft(.5));}`,{},{blending:THREE.AdditiveBlending}));
  m.frustumCulled=false;fxScene.add(m);
  // a few large, soft specks right in front of the lens
  const nb=70,A2=new Float32Array(nb*3),B2=new Float32Array(nb*4);for(let i=0;i<nb;i++){A2.set([r()*14,r()*9,r()*14],i*3);B2.set([r(),r(),r(),r()],i*4)}
  const g2=new THREE.BufferGeometry();g2.setAttribute('position',new THREE.BufferAttribute(A2,3));g2.setAttribute('aA',new THREE.BufferAttribute(B2,4));
  const bk=new THREE.Points(g2,fxm(`precision highp sampler3D;attribute vec4 aA;uniform float uT,uPx;uniform sampler3D uLV;uniform vec3 uVMin,uVInv;varying vec4 vK;varying vec3 vC;
  void main(){vec3 box=vec3(14.,9.,14.);vec3 p=position+vec3(sin(uT*.13+aA.x*30.)*.7+uT*.07*(aA.y-.5),uT*.05*(aA.z-.4),cos(uT*.11+aA.y*30.)*.7);
   p=mod(p-cameraPosition+box*.5,box)+cameraPosition-box*.5;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float z=-mv.z;gl_PointSize=min(46.,(.022+aA.x*.035)*uPx/z);
   vK=vec4(.16*smoothstep(.8,1.8,z)*(1.-smoothstep(4.,7.,z))*(.6+.4*sin(uT*.5+aA.w*30.))*(p.y>0.?1.:0.),1.,1.,0.);vC=texture(uLV,(p-uVMin)*uVInv).rgb*1.2+vec3(.20,.34,.62);}`,
  `varying vec4 vK;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vC,vK.x*smoothstep(.5,.28,d)*(.75+.25*smoothstep(.2,.42,d))*soft(.6));}`,{},{blending:THREE.AdditiveBlending}));
  bk.frustumCulled=false;fxScene.add(bk);
  // spores rising slowly in the garden, along the shores and in the cathedral
  const spots=[[-148,-35,48,520,0],[-46,48,16,90,1],[-5,-54,40,160,1],[0,-228,60,380,2],[-28,142,50,150,2]],A3=[],B3=[];
  for(const[cx,cz,rad,n,hue]of spots)for(let i=0;i<n;i++){const a=r()*TAU,d=sqrt(r())*rad,x=cx+cos(a)*d,z=cz+sin(a)*d;A3.push(x,max(0,F(x,z)),z);B3.push(r(),r(),r(),hue)}
  const g3=new THREE.BufferGeometry();g3.setAttribute('position',new THREE.Float32BufferAttribute(A3,3));g3.setAttribute('aA',new THREE.Float32BufferAttribute(B3,4));
  const sp=new THREE.Points(g3,fxm(`attribute vec4 aA;uniform float uT,uPx;varying vec4 vK;varying vec3 vC;
  void main(){float life=fract(aA.x+uT*(.018+.022*aA.y));vec3 p=position;p.y+=.2+life*(3.+aA.z*7.);p.x+=sin(uT*.3+aA.y*40.+life*5.)*.9;p.z+=cos(uT*.24+aA.z*40.+life*4.)*.9;
   vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float s=(.07+aA.z*.07)*uPx/-mv.z;gl_PointSize=clamp(s,1.5,18.);
   float tw=.6+.4*sin(uT*(1.2+aA.y*2.)+aA.x*60.);vK=vec4(sin(life*3.14159)*tw*clamp(s*.6,.2,1.)*smoothstep(.8,3.,-mv.z),1.,1.,0.);
   vC=aA.w<.5?mix(vec3(.25,1.,.75),vec3(1.,.55,.8),step(.7,aA.y)):aA.w<1.5?vec3(.3,.8,1.):mix(vec3(.75,.5,1.),vec3(1.,.82,.55),step(.65,aA.y));}`,
  `varying vec4 vK;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vC*1.5,vK.x*(smoothstep(.5,.05,d)*.55+smoothstep(.2,.02,d))*soft(.4));}`,{},{blending:THREE.AdditiveBlending}));
  sp.frustumCulled=false;fxScene.add(sp)}
/* drips from the stalactites */
const DR=[];let dripGeo;
function buildDrips(){const n=36;for(let i=0;i<n;i++)DR.push({y:-1,v:0,x:0,z:0,w:Math.random()*5});
  dripGeo=new THREE.BufferGeometry();dripGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));
  const m=new THREE.Points(dripGeo,fxm(`uniform float uPx;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(.13*uPx/-mv.z,0.,16.);}`,
  `void main(){vec2 q=(gl_PointCoord-.5)*vec2(2.6,1.);float d=length(q);if(d>.5)discard;gl_FragColor=vec4(.45,.75,1.1,smoothstep(.5,.1,d)*.85*soft(.3));}`));m.frustumCulled=false;fxScene.add(m)}
function updateDrips(dt,cam,onSplash){const A=dripGeo.attributes.position.array;DR.forEach((d,i)=>{
  if(d.y<0){d.w-=dt;if(d.w<=0){const near=[];for(const p of DRIPS)if(abs(p.x-cam.x)<55&&abs(p.z-cam.z)<55)near.push(p);if(near.length){const p=near[floor(Math.random()*near.length)];d.x=p.x;d.z=p.z;d.y=p.y;d.v=0;d.g=max(0,F(p.x,p.z))}else d.w=2}}
  else{d.v+=9.8*dt;d.y-=d.v*dt;if(d.y<=d.g){if(d.g<=0)ripple(d.x,d.z,.8);onSplash(d.x,max(0,d.g),d.z);d.y=-1;d.w=.5+Math.random()*4}}
  A.set([d.x,d.y<0?-50:d.y,d.z],i*3)});dripGeo.attributes.position.needsUpdate=true}
