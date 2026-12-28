/* ===================== crystals ===================== */
const HUE={blue:[.07,.26,1],cyan:[.05,.66,.92],violet:[.36,.12,1],clear:[.46,.62,1],pink:[.92,.28,.72]};
const HUES=['blue','blue','cyan','cyan','violet','violet','clear','clear','pink'];
const gemScene=new THREE.Scene(),loScene=new THREE.Scene();
/* front-most large crystal per pixel, so the layer behind it can be drawn for it to look through */
const frontMat=()=>mat(`attribute vec4 aA;varying vec3 vW;varying float vR;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=aA.w;gl_Position=projectionMatrix*viewMatrix*w;}`,
`varying vec3 vW;varying float vR;void main(){gl_FragColor=vec4(length(cameraPosition-vW)+vR*2.3,0.,0.,1.);}`,{},{side:THREE.DoubleSide});
const crystalMat=(see=1,peel=0)=>mat(
`attribute vec4 aC,aX,aO,aA;varying vec3 vW,vN;varying vec4 vC,vX,vO,vA;
void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normal;vC=aC;vX=aX;vO=aO;vA=aA;gl_Position=projectionMatrix*viewMatrix*w;}`,
`uniform int uInner;uniform float uSee,uPeel;uniform sampler2D uBehind,uFrontT;uniform vec2 uRes;uniform mat4 uPV;varying vec3 vW,vN;varying vec4 vC,vX,vO,vA;
/* what a ray sees of the cave: soft glow plus broken panels of light, which make facets read as glass */
float gBig=0.;
vec3 env(vec3 p,vec3 d){
  vec3 l=lvol(p+d*9.);l/=1.+l*.45;vec3 sky=mix(uFogCol*.6,vec3(.20,.36,.74),smoothstep(-.2,.95,d.y));
  float a=texture(n3,d*.62+.13).r,b=texture(n3,d*1.9+.41).g;
  float panel=smoothstep(.50,.76,a)*.8+smoothstep(.62,.80,b)*1.3;panel=mix(panel,.45,.25+gBig*.55);
  return l*(.30+panel*.85)+sky*(.16+panel*.8);
}
/* leave the six-sided solid along o+d*t: exit distance, face normal, and how close a second face is (an inner edge) */
float trace(vec3 o,vec3 d,float A,float H,float S,vec2 c0,out vec3 n,out float gap){
  float t1=1e5,t2=1e5;n=vec3(0.,0.,1.);vec2 c=c0;const vec2 R6=vec2(.5,.8660254);
  for(int i=0;i<6;i++){
    float dn=dot(c,d.xy);if(dn>1e-4){float t=max(0.,(A-dot(c,o.xy))/dn);if(t<t1){t2=t1;t1=t;n=vec3(c,0.);}else if(t<t2)t2=t;}
    vec3 m=normalize(vec3(c*(H-S),A));float dm=dot(m,d);if(dm>1e-4){float t=max(0.,(m.z*H-dot(m,o))/dm);if(t<t1){t2=t1;t1=t;n=m;}else if(t<t2)t2=t;}
    c=vec2(c.x*R6.x-c.y*R6.y,c.x*R6.y+c.y*R6.x);}
  if(d.z<-1e-4){float t=max(0.,(-.1*H-o.z)/d.z);if(t<t1){t2=t1;t1=t;n=vec3(0.,0.,-1.);}else if(t<t2)t2=t;}
  gap=t2-t1;return t1;
}
void main(){
  if(vW.y<uClip)discard;
  vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;
  if(uPeel>.5&&dist<texture2D(uFrontT,gl_FragCoord.xy/uRes).r)discard;vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
  float t=vX.x,H=vX.y,sd=vX.z,bev=vX.w;
  vec3 ax=normalize(vA.xyz);vec3 e1=abs(ax.x)>.9?vec3(0.,0.,1.):vec3(1.,0.,0.);e1=normalize(e1-ax*dot(e1,ax));vec3 e2=cross(ax,e1);
  float fk=floor(vO.w/10.),sq=fk/100.,rot=vO.w-fk*10.-1.;
  vec3 p=vW-vO.xyz;float w=dot(p,ax),near_=smoothstep(75.,7.,dist),big_=smoothstep(10.,45.,H);
  // growth striations across the prism faces, stepped ledges, fine scratches
  gBig=big_;
  float g1=texture(n3,vec3(w*mix(1.6,.45,big_)+sd*7.,sd,.31)).r-.5;float g2=texture(n3,vec3(w*mix(6.5,2.2,big_)+sd*3.,.7,sd)).g-.5;
  vec3 bump=texture(n3,vW*.85+sd).rgb-.5;float side=1.-smoothstep(.35,.7,abs(dot(N,ax)));
  vec3 Ns=normalize(N+ax*(g1*.040+g2*.020*near_*(1.-big_*.8))*side+bump*.022*near_);
  float ledge=smoothstep(.014,0.,abs(g1))*side*near_;
  float nv=clamp(dot(Ns,V),0.,1.);
  vec3 tint=vC.rgb;tint*=mix(vec3(1.),vec3(.78,.9,1.),step(.4,tint.r)*step(tint.r,.5));tint=mix(tint,tint.brg,.20*smoothstep(.55,.85,texture(n3,vW*.09+sd).b));
  float glow=vC.a*(1.+.10*sin(uT*.7+sd*40.));
  vec4 ld=ldir(vW+N*3.);vec3 Ld=length(ld.xyz)>.05?normalize(ld.xyz):vec3(.2,.9,.3);
  // ---- inside the stone ----
  vec3 R=refract(-V,Ns,.649);
  vec3 o=vec3(dot(p,e1),dot(p,e2)/sq,w),d=normalize(vec3(dot(R,e1),dot(R,e2)/sq,dot(R,ax)));
  float A=vA.w*.90,S=H*.74;vec2 c0=vec2(cos(rot+.5236),sin(rot+.5236));
  {vec2 c=c0;float m=0.;for(int i=0;i<6;i++){m=max(m,dot(c,o.xy));c=vec2(c.x*.5-c.y*.8660254,c.x*.8660254+c.y*.5);}A=max(A,m*1.015);}
  vec3 n1;float gap1;float t1=trace(o,d,A,H,S,c0,n1,gap1);
  vec3 n1w=normalize(e1*n1.x+e2*n1.y/sq+ax*n1.z);
  float ci=clamp(dot(R,n1w),0.,1.),kk=1.-2.372*(1.-ci*ci);float F1=kk<0.?1.:.04+.96*pow(1.-sqrt(kk),5.);
  vec3 out1=kk<0.?reflect(R,n1w):normalize(refract(R,-n1w,1.54));
  vec3 K=normalize(vec3(-.55,.65,.52));
  float tone1=.22+1.35*pow(max(dot(n1w,Ld)*.5+.5,0.),4.)+.9*pow(abs(dot(n1w,K)),5.);
  vec3 inside=env(vW,out1)*tone1*(1.-uSee*.30);float path=t1,gap2=1e5;
  if(uInner>2&&dist<110.){
    vec3 q=o+d*t1-n1*A*.012;vec3 d2=reflect(d,n1);vec3 n2;float t2=trace(q,d2,A*1.01,H,S,c0,n2,gap2);
    vec3 n2w=normalize(e1*n2.x+e2*n2.y/sq+ax*n2.z),R2=reflect(R,n1w);
    float tone2=.18+1.3*pow(max(dot(n2w,Ld)*.5+.5,0.),4.)+1.1*pow(abs(dot(n2w,K)),6.);
    inside=mix(inside,env(vW,reflect(R2,n2w))*tone2,clamp(F1+.22,0.,.85));path+=t2*.5;
  }else inside*=1.+F1*.4;
  float thick=clamp(path/A,0.,4.);
  inside*=exp(-(1.-tint)*thick*.62);
  // a lamp along the heart of the crystal, seen through the faces with true parallax
  float s_=clamp(-dot(o.xy,d.xy)/max(dot(d.xy,d.xy),1e-4),0.,t1);vec3 qc=o+d*s_;float c2=length(qc.xy)/A;
  float low=1.-smoothstep(0.,1.,qc.z/H);float wisp=texture(n3,vec3(qc.xy/A*.55,qc.z/max(A*3.,1.))+sd).g;
  float core=exp(-c2*c2*3.4)*mix(smoothstep(.36,.70,wisp)*1.7,.55+wisp*.35,big_)+exp(-c2*c2*9.)*.35;
  inside+=mix(tint,vec3(.82,.92,1.),.25*core)*glow*(core*(.30+1.15*low)+.05+.50*low*low*low)*(.55+.25*thick);
  // ---- things suspended at different depths: they slide past each other as you move ----
  float Tm=1.;{vec3 cl=vec3(0.);int NV=(uInner>2&&dist<70.)?9:4;float jit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
    vec3 amb=mix(tint,vec3(.85,.92,1.),.35)*(.07+glow*.36)+lvol(vW+N*2.)*.12;
    for(int i=0;i<NV;i++){float s=(float(i)+.25+jit*.5)/float(NV)*t1;vec3 q=o+d*s;vec3 nq=vec3(q.xy/(A*1.7),q.z/(A*3.2))+sd*vec3(3.1,1.7,2.3);
      float rho=smoothstep(.54,.80,texture(n3,nq).b)*mix(1.5,.20,smoothstep(.02,.62,q.z/H));
      float k=1.-exp(-rho*min(t1/float(NV)/A,.6)*1.5);cl+=Tm*k*amb*(.75+.5*texture(n3,nq*2.7).r);Tm*=1.-k;}
    inside=inside*(.35+.65*Tm)+cl;}
  // healed fracture planes crossing the body, filmed with rainbow
  if(dist<95.){for(int i=0;i<3;i++){vec3 h=fract(sin(vec3(1.,2.3,3.7)*(sd*91.7+float(i)*13.1))*43758.5453);
      vec3 pn=normalize(vec3(h.x-.5,h.y-.5,.18+h.z*.55)),pc=vec3((h.y-.5)*A*.8,(h.z-.5)*A*.8,H*(.10+.22*float(i)+.14*h.x));float dn=dot(d,pn);if(abs(dn)<1e-3)continue;float s=dot(pc-o,pn)/dn;if(s<0.||s>t1)continue;
      vec3 rel=o+d*s-pc;vec3 u1=normalize(cross(pn,vec3(1.,0.,0.))),u2=cross(pn,u1);vec2 uv=vec2(dot(rel,u1),dot(rel,u2))/A;
      vec4 nz=texture(n3,vec3(uv*.34,h.x+float(i)*.31));float mask=smoothstep(1.25,.25,length(uv)+(nz.g-.5)*2.4);if(mask<=0.)continue;
      float line=smoothstep(.055,0.,abs(nz.r-.5)),sheet=smoothstep(.45,.85,nz.b);
      vec3 film=.5+.5*cos(6.283*(length(uv)*.8+abs(dn)*2.4+nz.a*.7+vec3(0.,.33,.67)));
      float a_=mask*(sheet*.55+line*.9)*(.35+1.5*pow(max(1.-abs(dn),0.),2.));
      inside+=mix(vec3(.85,.93,1.),film,.65)*a_*(.10+glow*.32)*exp(-s/A*.22);}}
  // fine needles grown through the stone
  if(dist<60.&&H>2.4&&uInner>2){for(int i=0;i<5;i++){vec3 h=fract(sin(vec3(5.1,7.9,11.3)*(sd*57.3+float(i)*7.7))*43758.5453),g=fract(h.yzx*97.13);
      vec3 c_=vec3((h.x-.5)*A*1.1,(h.y-.5)*A*1.1,H*(.08+.60*h.z)),u=normalize(vec3(g.x-.5,g.y-.5,(g.z-.5)*1.4));float L=A*(.45+.9*g.x);
      vec3 w0=o-c_;float bb=dot(d,u),dd=dot(d,w0),ee=dot(u,w0),den=max(1.-bb*bb,1e-3);float r_=clamp((ee-bb*dd)/den,-L,L),s=clamp(r_*bb-dd,0.,t1);float m_=length(w0+d*s-u*r_);
      float wd=A*.010+dist*.0008;float ln=smoothstep(wd*1.8,wd*.2,m_)*(1.-abs(r_/L)*.8);
      inside+=mix(vec3(1.,.92,.78),tint,.25)*ln*(.22+glow*.5)*exp(-s/A*.3)*min(1.,A*.025/wd+.25);}}
  // an older, smaller crystal ghosted inside (phantom growth)
  if(sd>.30&&dist<120.&&uInner>2){vec2 c=c0;float tn=-1e5,tf=1e5,tn2=-1e5,tf2=1e5;vec3 pn=vec3(0.),pf=vec3(0.);float Ai=A*.55,Hi=H*(.50+.18*fract(sd*7.)),Si=Hi*.74;
    for(int i=0;i<6;i++){vec3 m=vec3(c,0.);for(int j=0;j<2;j++){float dd=j==0?Ai:m.z*Hi;float dn=dot(m,d),tt=(dd-dot(m,o))/(abs(dn)<1e-4?1e-4:dn);if(dn<0.){if(tt>tn){tn2=tn;tn=tt;pn=m;}else if(tt>tn2)tn2=tt;}else{if(tt<tf){tf2=tf;tf=tt;pf=m;}else if(tt<tf2)tf2=tt;}m=normalize(vec3(c*(Hi-Si),Ai));}c=vec2(c.x*.5-c.y*.8660254,c.x*.8660254+c.y*.5);}
    if(tn<tf&&tf>0.&&tn<t1&&tf<9e4&&tn>-9e4){float lw=A*.022+dist*.0009;vec3 pw=normalize(e1*pn.x+e2*pn.y/sq+ax*pn.z),qw=normalize(e1*pf.x+e2*pf.y/sq+ax*pf.z);
      float front=tn>0.?.04+.26*pow(abs(dot(pw,K)),3.)+.75*smoothstep(lw*2.,0.,tn-tn2):0.;float back=.03+.12*pow(abs(dot(qw,Ld)),3.)+.40*smoothstep(lw*2.,0.,tf2-tf);
      inside+=mix(tint,vec3(1.),.45)*(front+back)*(.22+glow*.55);}}
  // inner edges catch the light
  float ew=A*.035+dist*.0011;
  float edge=smoothstep(ew*2.2,0.,gap1)*.75+smoothstep(ew*1.6,0.,gap2)*.35;
  inside+=mix(tint,vec3(.85,.93,1.),.5)*edge*(.16+glow*.55);
  // pin-point glitter at three depths
  if(dist<34.){for(int k=1;k<4;k++){vec3 q=(o+d*t1*(float(k)*.26))*(7.5/clamp(A,.6,2.5))+sd*19.;vec3 id=floor(q),f=fract(q)-.5;float h=fract(sin(dot(id,vec3(12.9898,78.233,37.719)))*43758.5453);
    inside+=vec3(.8,.9,1.)*step(.972,h)*smoothstep(.20,.03,length(f))*(.5+.5*sin(uT*2.+h*300.))*1.5*smoothstep(34.,12.,dist)/float(k);}}
  // ---- the polished skin ----
  float fr=pow(1.-nv,5.),Fk=.05+.95*fr;
  vec3 c=inside*(1.-Fk*.8)+env(vW,reflect(-V,Ns))*Fk*1.25;
  vec3 H1=normalize(Ld+V),H2=normalize(K+V),H3=normalize(vec3(.6,.35,-.72)+V);
  float sp=pow(max(dot(Ns,H1),0.),160.)*2.2+pow(max(dot(Ns,H2),0.),260.)*2.6+pow(max(dot(Ns,H3),0.),420.)*3.2;
  c+=sp*mix(vec3(.75,.86,1.),tint,.25);
  float fv=.5+.5*sin(dot(N,vec3(5.3,8.1,4.2))+sd*20.);c*=.80+.40*fv;
  c+=ledge*mix(tint,vec3(1.),.4)*(.025+glow*.05);
  c+=bev*.65*mix(tint,vec3(1.),.45)*(.10+glow*.30+pow(1.-nv,2.)*.6+sp*.4);
  // a stony foot where it leaves the rock
  float foot=smoothstep(mix(.17,.05,big_),-.02,t+(texture(n3,vW*.5).a-.5)*.22);c=mix(c,c*.22+vec3(.015,.025,.055),foot*.8);
  c*=mix(vec3(1.),(.42+.78*smoothstep(.0,.9,t))*mix(vec3(1.),.45+.75*tint/max(tint.b,.6),.45),big_);
  // hold the brightness down so colour survives instead of burning to white
  float lu=dot(c,vec3(.3,.5,.2));c/=1.+lu*(.52+.45*big_);c=max(mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.22),0.);
  if(uSee>.5){
    vec3 R0=refract(-V,N,.649);float c0i=clamp(dot(R0,n1w),0.,1.),k0=1.-2.372*(1.-c0i*c0i);vec3 o0=k0<0.?R0:normalize(refract(R0,-n1w,1.54));
    vec4 cp=uPV*vec4(vW+R0*min(t1,A*4.)+o0*min(A*1.7,7.),1.);vec2 uv0=gl_FragCoord.xy/uRes;vec2 off=cp.w>0.?cp.xy/cp.w*.5+.5-uv0:vec2(0.);
    off*=min(1.,.075/max(length(off),1e-4));
    vec4 b0=texture2D(uBehind,uv0+off);if(b0.a<dist-.4){off=vec2(0.);b0=texture2D(uBehind,uv0);}
    vec3 bh=vec3(texture2D(uBehind,uv0+off*1.14).r,b0.g,texture2D(uBehind,uv0+off*.86).b);
    vec3 hueT=tint/max(max(tint.r,tint.g),max(tint.b,.01));
    vec3 T=mix(vec3(1.),hueT,.50)*exp(-(1.-tint)*thick*.20)*(.55+.45*Tm);
    float clear=mix(.80,.54,big_)*(1.-foot*.85)*(1.-Fk*.75);
    c*=1.-clear*.42;
    c+=bh*T*clear*1.12+hueT*(edge*.05+.012)*clear;
  }
  if(any(isnan(c))||any(isinf(c)))c=tint*.25;
  gl_FragColor=vec4(c,1.);}`,{uInner:{value:4},uSee:{value:see},uPeel:{value:peel},uBehind:{value:null},uFrontT:{value:null},uRes:{value:new THREE.Vector2(1,1)},uPV:{value:new THREE.Matrix4()}},{side:THREE.DoubleSide});
let cryMat,behindMat,frontInfoMat;
const BASES=[];const COLLIDE=[];const DRIPS=[];
const CCH=new Map();
function chunkOf(map,x,z,size,mk){const k=floor(x/size)+','+floor(z/size);let c=map.get(k);if(!c)map.set(k,c=mk());return c}
const _a=V(),_b=V(),_c=V(),_n=V();
class CBag extends Bag{constructor(){super();this.o=[];this.a=[]}
  geo(){const g=super.geo();g.setAttribute('aO',new THREE.Float32BufferAttribute(this.o,4));g.setAttribute('aA',new THREE.Float32BufferAttribute(this.a,4));return g}}
let FO=[0,0,0,0],FA=[0,1,0,1];
function tri(bag,A,B,C,ca,xa,xb,xc){_a.subVectors(B,A);_b.subVectors(C,A);_n.crossVectors(_a,_b).normalize();for(const[P,x]of[[A,xa],[B,xb],[C,xc]]){bag.p.push(P.x,P.y,P.z);bag.n.push(_n.x,_n.y,_n.z);bag.c.push(...ca);bag.x.push(...x);if(bag.o){bag.o.push(...FO);bag.a.push(...FA)}}}
/* one natural quartz-like point: irregular faces, bevelled edges, growth striations, uneven termination */
function crystal(bag,base,axis,h,rad,color,glow,seed,hi){
  const r=RNG(seed),u=axis.clone().normalize(),e1=V(1,0,0);if(abs(u.x)>.9)e1.set(0,0,1);e1.sub(u.clone().multiplyScalar(e1.dot(u))).normalize();const e2=u.clone().cross(e1);
  const s=r()<.78?6:r()<.6?5:7,sd=r(),ang=[],fm=[];const rot=r()*TAU,flat=r.r(.72,1);
  for(let k=0;k<s;k++){ang.push(rot+k/s*TAU+r.s(.2));fm.push(r.r(.74,1.24))}
  const corner=[];const bv=hi?.085:0;for(let k=0;k<s;k++){if(hi){corner.push([ang[k]-bv,fm[k]*.985,1,k]);corner.push([ang[k]+bv,fm[k]*.985,0,k])}else corner.push([ang[k],fm[k],0,k])}
  FO=[base.x,base.y,base.z,Math.round(flat*100)*10+(rot%TAU)+1];FA=[u.x,u.y,u.z,rad];
  const bodyEnd=r.r(.66,.84),taper=r.r(.04,.26),ts=[-.1];if(hi){let t=.06;while(t<bodyEnd-.09){ts.push(t);t+=r.r(.05,.15)}}ts.push(-1);
  const off=[...Array(s)].map((_,k)=>(k%2?.045:-.045)+r.s(.05));const lean=[r.s(.03),r.s(.03)];
  const pt=(a,rr,t)=>{const q=base.clone().addScaledVector(u,t*h).addScaledVector(e1,cos(a)*rr+lean[0]*h*t*t).addScaledVector(e2,sin(a)*rr*flat+lean[1]*h*t*t);return q};
  let prev=null,prevT=null;const C=[color[0],color[1],color[2],glow];
  ts.forEach((t,j)=>{const last=j===ts.length-1;const stri=hi?1+(j%2?.009:-.007)*r.r(.3,1.4):1;const ring=[],tt=[];
    for(const c of corner){const T=last?clamp(bodyEnd+off[c[3]],.55,.92):t;ring.push(pt(c[0],rad*c[1]*(1.07-taper*max(T,0))*stri*(hi?1+r.s(.012):1),T));tt.push(T)}
    if(prev){const n=ring.length;for(let k=0;k<n;k++){const l=(k+1)%n,b=hi&&corner[k][2]===1?1:0;const X=(T)=>[T,h,sd,b];tri(bag,prev[k],prev[l],ring[l],C,X(prevT[k]),X(prevT[l]),X(tt[l]));tri(bag,prev[k],ring[l],ring[k],C,X(prevT[k]),X(tt[l]),X(tt[k]))}}
    prev=ring;prevT=tt});
  const ax=r.s(.32)*rad,ay=r.s(.32)*rad,n=prev.length;
  const apex=base.clone().addScaledVector(u,h).addScaledVector(e1,ax+lean[0]*h).addScaledVector(e2,ay+lean[1]*h);
  const trunc=hi&&r()<.18;
  if(!trunc){for(let k=0;k<n;k++){const l=(k+1)%n,b=hi&&corner[k][2]===1?1:0;tri(bag,prev[k],prev[l],apex,C,[prevT[k],h,sd,b],[prevT[l],h,sd,b],[1,h,sd,b])}}
  else{const top=prev.map((p,k)=>p.clone().lerp(apex,.62+.1*sin(k*2.1)));const cen=apex.clone().addScaledVector(u,-h*.12);
    for(let k=0;k<n;k++){const l=(k+1)%n,b=corner[k][2]===1?1:0,X=[.95,h,sd,b],Y=[prevT[k],h,sd,b];tri(bag,prev[k],prev[l],top[l],C,Y,Y,X);tri(bag,prev[k],top[l],top[k],C,Y,X,X);tri(bag,top[k],top[l],cen,C,X,X,X)}}
}
function overgrowth(bag,base,axis,h,rad,color,glow,seed){const r=RNG(seed*7+777),u=axis.clone().normalize(),e1=V(1,0,0);if(abs(u.x)>.9)e1.set(0,0,1);e1.sub(u.clone().multiplyScalar(e1.dot(u))).normalize();const e2=u.clone().cross(e1);
  const n=h>40?14:h>14?7:3+r.i(3);for(let i=0;i<n;i++){const a=r()*TAU,out=e1.clone().multiplyScalar(cos(a)).addScaledVector(e2,sin(a)),t=pow(r(),1.6)*.5,len=h*r.r(.06,h>40?.11:.2),q=base.clone().addScaledVector(u,t*h).addScaledVector(out,rad*.70);
    crystal(bag,q,u.clone().addScaledVector(out,r.r(.12,.55)).normalize(),len,len*r.r(.12,.2),color,glow*r.r(.55,1.25),seed*31+i,len>3)}}
function crystalBoth(x,z,base,axis,h,rad,color,glow,seed){const ch=chunkOf(CCH,x,z,64,()=>({hi:new CBag(),lo:new CBag(),any:new CBag()}));
  if(h<1.3){crystal(ch.any,base,axis,h,rad,color,glow,seed,false);return}
  crystal(ch.hi,base,axis,h,rad,color,glow,seed,true);if(h>4.5)overgrowth(ch.hi,base,axis,h,rad,color,glow,seed);if(h>3.5)crystal(ch.lo,base,axis,h,rad,color,glow,seed,false)}
function jitterDir(n,r,a){return n.clone().add(V(r.s(a),r.s(a),r.s(a))).normalize()}
/* a druse: one or two leading points, leaning neighbours and tiny seedlings */
function cluster(p,n,size,hue,glow,seed,o={}){
  if(!o.keep&&n.y>.3&&p.y<40&&climbD(p.x,p.z)<size*(o.thick??.13)*1.5+size*.3+3)return;const r=RNG(seed),color=HUE[hue];const up=jitterDir(n,r,o.spread??.22);
  const e1=V(r.s(1),r.s(1),r.s(1));e1.sub(n.clone().multiplyScalar(e1.dot(n))).normalize();const e2=n.clone().cross(e1);
  const at=(d,a,sink)=>p.clone().addScaledVector(e1,cos(a)*d).addScaledVector(e2,sin(a)*d).addScaledVector(n,-sink);
  const thick=o.thick??r.r(.095,.17);
  crystalBoth(p.x,p.z,at(0,0,size*.08),up,size,size*thick,color,glow,seed*13+1);
  const ns=o.n??(size>2?5+r.i(5):3+r.i(3));
  for(let i=0;i<ns;i++){const a=i/ns*TAU+r.s(.5),d=size*r.r(.1,.34),h=size*r.r(.2,.66),out=e1.clone().multiplyScalar(cos(a)).addScaledVector(e2,sin(a));
    const dir=up.clone().addScaledVector(out,r.r(.2,.95)).normalize(),q=at(d,a,size*.07+h*.05),rad=h*r.r(.11,.19),gl=glow*r.r(.35,1.25);if(n.y>.5)q.y=min(q.y,F(q.x,q.z)-h*.05);if(n.y>.3&&climbD(q.x,q.z)<h*.3+2.5)continue;crystalBoth(p.x,p.z,q,dir,h,rad,color,gl,seed*13+2+i)}
  if(size>1.4){const nd=o.druse??8;for(let i=0;i<nd;i++){const a=r()*TAU,d=size*r.r(.2,.55),h=min(1.25,size*r.r(.04,.12)),q=at(d,a,size*.05+h*.15);if(n.y>.5)q.y=min(q.y,F(q.x,q.z)-h*.12);crystalBoth(p.x,p.z,q,jitterDir(n,r,.7),h,h*r.r(.18,.3),color,glow*r.r(.3,1),seed*13+40+i)}}
  if(size>2.2)BASES.push({p,n,size});
  if(glow>.12){const c=p.clone().addScaledVector(n,size*.45);addLight(c.x,c.y,c.z,color,glow*(2.1+min(size,30)*.12),min(84,7+size*2.6))}
  if(size>3.2&&n.y>.5)COLLIDE.push({x:p.x,z:p.z,r:o.col??size*thick*1.5,y:p.y+size,keep:o.keep})}
const glowClass=r=>{const q=r();return q<.24?r.r(.04,.1):q<.7?r.r(.22,.48):r.r(.7,1.15)};
const inCave=(x,y,z)=>SD(x,y,z)<-2;
const pathDist=(x,z)=>min(...PATHS.map(p=>segD(x,z,p)));
function floorSpot(r,cx,cz,rad,minPath=5){for(let i=0;i<30;i++){const a=r()*TAU,d=sqrt(r())*rad,x=cx+cos(a)*d,z=cz+sin(a)*d,y=F(x,z);if(pathDist(x,z)<minPath)continue;if(VIEWS.some(v=>hypot(x-v[0],z-v[1])<v[3]+2))continue;if(!inCave(x,y+2.5,z))continue;return V(x,y,z)}return null}
function surfSpot(r,cx,cy,cz,rad,dirY){for(let i=0;i<20;i++){const p=V(cx+r.s(rad*.6),cy+r.s(8),cz+r.s(rad*.6));if(!inCave(p.x,p.y,p.z)||p.y<F(p.x,p.z)+1)continue;const a=r()*TAU,ey=dirY==null?r.r(-.12,.7):dirY,d=V(cos(a)*sqrt(max(0,1-ey*ey)),ey,sin(a)*sqrt(max(0,1-ey*ey)));const h=march(p,d,190);if(h&&h.p.y>F(h.p.x,h.p.z)+.5)return h}return null}
function buildCrystals(){
  const r=RNG(77);let sd=100;
  const put=(p,n,size,o={})=>cluster(p,n,size,o.hue||r.pick(HUES),o.glow??glowClass(r),sd++,o);
  const onFloor=(x,z,size,o={})=>put(V(x,F(x,z),z),o.n3||jitterDir(fNormal(x,z,2),r,.2).lerp(V(0,1,0),.5).normalize(),size,o);
  // the lake overlook's great blue cluster and its companions
  onFloor(-42.2,20.0,15,{hue:'cyan',glow:.85,thick:.12,n:9,n3:V(.12,1,.06).normalize(),druse:14});onFloor(-46.4,21.7,7,{hue:'violet',glow:.5});onFloor(-35.9,20.3,5,{hue:'blue',glow:.7});onFloor(-46.7,38.7,2.4,{hue:'violet',glow:.65});onFloor(-43.2,37.8,1.5,{hue:'pink',glow:.55});onFloor(-33.3,49.2,2.2,{hue:'clear',glow:.55});onFloor(-27.0,48.1,3.6,{hue:'violet',glow:.6});
  // entrance: scattered exposures
  for(let i=0;i<34;i++){const h=surfSpot(r,0,14,225,48);if(h)put(h.p,h.n,r.r(1.2,5.5),{glow:r()<.4?.08:r.r(.25,.8)})}
  onFloor(-13,228,4.5,{hue:'cyan',glow:.7});onFloor(17,240,3,{hue:'violet',glow:.5});
  // crystal mountains
  for(const[x,z,s,h]of[[-68,150,30,'violet'],[-58,118,22,'blue'],[10,158,24,'cyan'],[16,122,17,'pink'],[-48,176,16,'clear'],[-72,118,19,'blue'],[6,180,12,'violet'],[-40,128,14,'cyan']])onFloor(x,z,s,{hue:h,glow:r.r(.45,.85),n:8,druse:10});
  for(let i=0;i<80;i++){const p=floorSpot(r,-28,142,66,6);if(p)put(p,jitterDir(fNormal(p.x,p.z,2),r,.25),r()<.2?r.r(7,13):r.r(1.5,6))}
  // central island: a mountain of crystal across the lake
  onFloor(-5,-54,31,{hue:'blue',glow:.8,n:10,thick:.11,druse:12});
  for(let i=0;i<30;i++){const a=r()*TAU,d=r.r(5,34),x=-5+cos(a)*d,z=-54+sin(a)*d*.9;if(F(x,z)>.3)onFloor(x,z,r.r(3,13)*(1-d/70),{hue:r.pick(['blue','cyan','violet','violet','pink','clear'])})}
  // shores
  for(let i=0;i<150;i++){const a=r()*TAU,k=r.r(.94,1.14),x=12+cos(a)*108*k,z=-28+sin(a)*86*k,y=F(x,z);if(y<.2||pathDist(x,z)<4||!inCave(x,y+2,z)||hypot(x+46,z-50)<22)continue;onFloor(x,z,r()<.12?r.r(5,9):r.r(.7,3.2))}
  // by the falls
  for(const[x,z,s]of[[100,14,9],[104,-58,11],[88,24,4],[96,-66,6],[78,-84,8]])if(F(x,z)>-3)onFloor(x,z,s,{glow:r.r(.45,.9)});
  // cathedral: the mountain-like giant at the heart
  const CZ=-228;
  onFloor(0,CZ,78,{hue:'clear',glow:.62,thick:.082,n:0,druse:0,spread:.05,keep:true,col:6.9,n3:V(.02,1,.03).normalize()});
  for(const[x,z,s,h,ax,az]of[[-11,3,56,'violet',-.14,.04],[12,1,50,'blue',.17,.02],[-4,-12,62,'cyan',-.04,-.12],[9,-10,42,'violet',.2,-.2],[-19,-4,38,'blue',-.3,0],[13,11,34,'violet',.08,.22],[-14,13,26,'clear',-.2,.3],[21,9,28,'cyan',.36,.16],[-24,10,22,'violet',-.42,.2],[17,-18,30,'blue',.3,-.3]])
    onFloor(x,CZ+z,s,{hue:h,glow:r.r(.32,.62),thick:r.r(.085,.12),n:5,spread:.06,keep:true,n3:V(ax*.55,1,az*.55).normalize(),druse:6});
  // small lamps of crystal marking both edges of the climb
  {let k=0;for(let i=1;i<CLIMB.length;i++){const[a,b]=CLIMB[i-1],[c,e]=CLIMB[i],L=CLEN[i-1],nx=-(e-b)/L,nz=(c-a)/L;for(let d=2.5;d<L;d+=5.2)for(const side of[-1,1]){const x=a+(c-a)*d/L+nx*side*3.5,z=b+(e-b)*d/L+nz*side*3.5;if(climbD(x,z)<3)continue;cluster(V(x,F(x,z),z),V(0,1,0),k%5?.75:1.25,k%3?'cyan':'violet',.75,9000+k++,{keep:true})}}}
  addLight(0,48,CZ+6,HUE.clear,6,100);addLight(0,20,CZ+28,HUE.violet,7,70);
  for(let i=0;i<85;i++){const p=floorSpot(r,0,CZ,88,5);if(p)put(p,jitterDir(fNormal(p.x,p.z,2),r,.3),r()<.2?r.r(9,19):r.r(1.5,7))}
  for(let i=0;i<70;i++){const h=surfSpot(r,0,45,CZ,110);if(h)put(h.p,h.n,r.r(4,17))}
  // walls and ceilings everywhere
  for(const R of[[0,22,142,62,70],[0,30,-12,128,190],[-148,18,-35,52,55],[-6,14,-115,34,30],[-116,16,-118,40,30],[0,22,235,38,20]])for(let i=0;i<R[4];i++){const h=surfSpot(r,R[0],R[1],R[2],R[3]);if(h)put(h.p,h.n,r()<.14?r.r(8,15):r.r(1.4,6.5))}
  for(const R of[[-28,30,142,66,24],[0,40,-12,125,46],[0,70,CZ,95,40],[-148,22,-35,52,12],[0,30,235,38,10],[125,62,-20,35,12]])for(let i=0;i<R[4];i++){const h=surfSpot(r,R[0],R[1],R[2],R[3],r.r(.75,.98));if(h&&h.n.y<-.25)put(h.p,jitterDir(h.n,r,.25).add(V(0,-.5,0)).normalize(),r()<.18?r.r(8,16):r.r(2,7),{hue:r.pick(['violet','violet','blue','cyan','clear'])})}
  // garden accents
  for(let i=0;i<26;i++){const p=floorSpot(r,-148,-35,50,4);if(p)put(p,V(0,1,0),r.r(.8,3.4),{glow:r.r(.25,.7)})}
}
function flushCrystals(){for(const ch of CCH.values()){
  if(ch.any.count)addMesh(ch.any.geo(),cryMat,150,gemScene);
  let hi=null,lo=null;if(ch.hi.count)hi=addMesh(ch.hi.geo(),cryMat,1e9,gemScene);if(ch.lo.count){lo=addMesh(ch.lo.geo(),cryMat,1e9,gemScene);lo.visible=false;const b=new THREE.Mesh(lo.geometry,behindMat);b.matrixAutoUpdate=false;loScene.add(b)}
  if(hi){const e=CULL[CULL.length-(lo?2:1)];e.lod=lo;e.lodAt=125;if(lo)CULL.pop()}}
  CCH.clear()}
