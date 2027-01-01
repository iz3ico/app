/* ===================== land: one great continent, and the islands around it ===================== */
const WL=[0,37.6]; // the outer lake, and the pool at the foot of the Tree
const D2R=PI/180,angd=(a,b)=>{let d=(a-b)%TAU;if(d>PI)d-=TAU;if(d<-PI)d+=TAU;return abs(d)};
const ISL=[];const FALLS=[];
/* falls leaving the plateau: [angle, width, pour] */
const PF=[[113,23,1],[102.5,3,.5],[97,8,.7],[149,6,.6],[59,23,1],[40,8,.7],[196,15,.9],[262,20,1],[327,11,.8]];
const PR=a=>{const c=cos(a),s=sin(a);let r=97*(1+.16*fbm(c*1.25+4,s*1.25,1.3)+.05*noise(c*5,s*5,7));return r/sqrt(c*c/1.69+s*s)};
function PH(x,z){const r=hypot(x,z),a=atan2(z,x),R=PR(a);
  const n=fbm(x*.032,z*.032,3.1),n2=fbm(x*.11,z*.11,8.2,3);
  let h=36.9+n*5.5+n2*1.5;h+=sstep(.93,1,r/R)*1.6;
  for(const f of PF){const d=angd(a,f[0]*D2R)*R/f[1];if(d<1.5)h=mix(h,36.5+n2*.5,sstep(1.3,.5,d)*sstep(.5,.72,r/R))}
  const rb=r*(1+.14*noise(cos(a)*2.2,sin(a)*2.2,2.2));let m=sstep(68,22,rb);let hm=m*19+m*n2*3;const st=2.9,q=hm/st,fr=q-floor(q);hm=(floor(q)+sstep(.25,.95,fr))*st*.75+hm*.25;
  return h+hm}
/* the lower basin */
const LAND=[[-62,229,54,15,4.6],[-116,206,46,22,6.5],[-19,196,26,7,2.5],[-7,211,15,6,3],[-38,262,22,15,3.6],[1,277,9.5,7,1.75],[-8,284,9,8,2.0],
 [73,205,24,11,3],[104,222,34,24,7],[40,230,16,7,2.6],[35,258,13,11,3.0],[52,268,18,14,4.2],[38,276,8,5,1.7],[33,290,9,7,2.4],[14,300,34,8,2.5],
 [-205,150,48,26,7],[-250,40,26,60,8],[190,128,36,30,8],[238,-20,28,60,7],[-180,-170,60,38,9],[150,-210,66,34,10],[10,-262,60,24,8],[-120,118,18,10,3],[128,96,20,10,3.4]];
const RC=a=>352*(1+.10*fbm(cos(a)*1.6+9,sin(a)*1.6,5)+.03*noise(cos(a)*7,sin(a)*7,1));
const RF=[[168,34],[187,15],[214,46],[246,20],[285,52],[318,26],[346,44],[12,22],[30,9],[150,8]];
function LH_(x,z){const r=hypot(x,z),a=atan2(z,x),n=fbm(x*.03,z*.03,1.7),n2=fbm(x*.13,z*.13,4.4,3);
  const dc=hypot(x-14,z-292);let h=mix(-1.5,-7,sstep(5,75,dc))+n*2.6+n2*1.1;
  for(const[lx,lz,rx,rz,lh]of LAND){const dx=(x-lx)/rx,dz=(z-lz)/rz,d=sqrt(dx*dx+dz*dz)+n2*.35;if(d<1.5){const k=lh*1.25*(1-d*d*1.05);h=max(h,mix(h,k+n2*1.7,sstep(1.5,.95,d)))}}
  // talus at the foot of the cliffs
  const pr=PR(a);if(r<pr+16)h=max(h,mix(-5,3,sstep(pr+14,pr-2,r))+n2*5);
  const R=RC(a);let rim=sstep(R-34,R-9,r);if(rim>0){let t=2.2+fbm(cos(a)*5,sin(a)*5,3)*13;for(const f of RF){const d=angd(a,f[0]*D2R)*R/f[1];if(d<1)t=mix(t,-.55+n2*.5,sstep(.9,.5,d))}
    if(angd(a,90*D2R)<.45)t=mix(t,1.5,.6);h=mix(h,max(t,-.8)+n2*1.4,rim)}
  return h}
const groundY=(x,z)=>{const r=hypot(x,z);return r<PR(atan2(z,x))-.5?PH(x,z):LH_(x,z)};

const ROCKC=[.060,.055,.150],TURF=[.095,.060,.185];
const landGeo=(P,C,I)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('aC',new THREE.Float32BufferAttribute(C,4));g.setIndex(I);g.computeVertexNormals();return g};
/* a body of land: top field, broken cliff, and a hanging root of rock */
function landmass(o){const{x,y,z,R,top,cliff,depth=0,seed,NA=180,NT=34,NC=16,NB=26,amp=.05,tp=1.5}=o;const P=[],C=[],I=[],ring=[];
  const A=j=>j/NA*TAU;
  const put=(px,py,pz,c,ao)=>{P.push(px,py,pz);C.push(c[0],c[1],c[2],ao)};
  const S=seed*3.7,f=1/max(10,cliff*.55);
  for(let i=0;i<=NT;i++){const s=1-pow(1-i/NT,tp);for(let j=0;j<NA;j++){const a=A(j),r=s*R(a),px=x+cos(a)*r,pz=z+sin(a)*r;put(px,y+top(px,pz,s,a),pz,TURF,1)}}
  for(let i=1;i<=NC;i++){const t=i/NC;for(let j=0;j<NA;j++){const a=A(j),r0=R(a),c=cos(a),s=sin(a);const ex=x+c*r0,ez=z+s*r0,yt=y+top(ex,ez,1,a),yy=mix(yt,y-cliff,t);
      const col_=ridged(ex*f*1.3+S,yy*f*.28,ez*f*1.3,3),chunk=fbm(ex*f*.8,yy*f*.9,ez*f*.8+S,3),led=noise(ex*f*.3+S,yy*f*2.4,ez*f*.3);
      const k=sstep(0,.10,t);
      // beds of hard and soft stone, tilted a little, then split by joints into blocks
      const bs=o.bed||max(1.6,cliff*.13),tilt=(ex*.06+ez*.035)+noise(ex*f*.5,S,ez*f*.5)*bs*1.6,lv=(yy+tilt)/bs,li=floor(lv),lf=lv-li,hard=i=>PERM[(i+seed*17)&255]/255,bed=mix(hard(li),hard(li+1),sstep(.78,1,lf));
      const q1=1/(bs*2.3),w1=noise(ex*q1*.7,yy*q1*.7,ez*q1*.7)*.5,[b1,j1]=blocks(ex*q1+w1,yy*q1*.55+li*.37,ez*q1+w1),[b2,j2]=blocks(ex*q1*2.9,yy*q1*1.9+S,ez*q1*2.9);
      const cut=(1-sstep(0,.10,j1))*.9+(1-sstep(0,.09,j2))*.28,split=(bed-.5)*bs*.95+(b1-.5)*bs*1.25+(b2-.5)*bs*.36-cut*bs*.42;let d=((col_-.55)*.9+chunk*.9+max(0,led)*.55)*r0*amp*2.4*k-(o.foot?-t*t*r0*.05:t*r0*.05);
      const r=r0+d*.72+split*k;put(x+c*r,yy+chunk*2*k,z+s*r,ROCKC,clamp(.66+(col_-.5)*.7+chunk*.4+(bed-.5)*.28+(b1-.5)*.2-cut*.45,.12,1))}}
  if(depth)for(let i=1;i<=NB;i++){const u=i/NB;for(let j=0;j<NA;j++){const a=A(j),c=cos(a),s=sin(a),r0=R(a)*(1-u)*(.95);const ex=x+c*r0,ez=z+s*r0,q=.9/(R(0)*.34);
      const sp=ridged(ex*q+S,S,ez*q,3),sp2=ridged(ex*q*2.6,S,ez*q*2.6,2);const env=pow(1-pow(1-u,2.1),.8);const fade=sstep(0,.12,u);
      const[h1,hj]=blocks(ex*q*2.4+S,u*3,ez*q*2.4);const Yc=y-cliff-depth*env*(.16+.95*pow(sp,2.2)+.20*sp2+.20*(h1-.4));put(x+c*r0+fbm(ex*q*2,u*4,S)*R(0)*.10*fade,mix(y-cliff,Yc,fade),z+s*r0+fbm(ez*q*2,u*4,S+4)*R(0)*.10*fade,ROCKC,clamp(.22+.7*(1-sp)+u*.2+.25*h1-.3*(1-sstep(0,.12,hj)),.12,1))}}
  const rows=P.length/3/NA;for(let i=0;i<rows-1;i++)for(let j=0;j<NA;j++){const k=(j+1)%NA,a=i*NA+j,b=i*NA+k,c=(i+1)*NA+j,d=(i+1)*NA+k;I.push(a,b,c,b,d,c)}
  return landGeo(P,C,I)}
let landMat;
const LAND_VS=`attribute vec4 aC;varying vec3 vW,vN;varying vec4 vC;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normal;vC=aC;gl_Position=projectionMatrix*viewMatrix*w;}`;
const LAND_FS=`varying vec3 vW,vN;varying vec4 vC;
float caustic(vec2 uv,float t){vec2 p=fract(uv)*6.2831853,g=vec2(0.);vec3 h=vec3(0.);
 const vec4 X0=vec4(1.,-2.,2.,3.),Y0=vec4(2.,1.,2.,-1.),S0=vec4(0.076,0.076,0.046,0.0411),W0=vec4(1.1,-0.9,1.3,-1.2),F0=vec4(0.3,1.9,4.1,2.6);
 const vec4 X1=vec4(-1.,-3.,2.,4.),Y1=vec4(3.,-2.,-4.,2.),S1=vec4(0.0411,0.0277,0.0179,0.0179),W1=vec4(1.,1.6,-1.7,1.9),F1=vec4(5.2,0.9,3.3,1.2);
 vec4 c0=cos(X0*p.x+Y0*p.y+W0*t+F0)*S0;g+=vec2(dot(c0,X0),dot(c0,Y0));vec4 c1=cos(X1*p.x+Y1*p.y+W1*t+F1)*S1;g+=vec2(dot(c1,X1),dot(c1,Y1));p-=g;
 vec4 q0=-sin(X0*p.x+Y0*p.y+W0*t+F0)*S0;h+=vec3(dot(q0,X0*X0),dot(q0,Y0*Y0),dot(q0,X0*Y0));vec4 q1=-sin(X1*p.x+Y1*p.y+W1*t+F1)*S1;h+=vec3(dot(q1,X1*X1),dot(q1,Y1*Y1),dot(q1,X1*Y1));
 return 0.143/(abs((1.+h.x)*(1.+h.y)-h.z*h.z)+.25);}
vec4 tri(vec3 p,vec3 w,float s,inout vec3 dn){vec4 a=texture2D(uFacet,p.zy*s),b=texture2D(uFacet,p.xz*s+.37),c=texture2D(uFacet,p.xy*s+.71);
 vec2 na=a.gb*2.-1.,nb=b.gb*2.-1.,nc=c.gb*2.-1.;dn=vec3(0.,na.y,na.x)*w.x+vec3(nb.x,0.,nb.y)*w.y+vec3(nc.x,nc.y,0.)*w.z;return a*w.x+b*w.y+c*w.z;}
void main(){if(vW.y<uClip)discard;
 vec3 Vv=cameraPosition-vW;float dist=length(Vv);vec3 V=Vv/dist,N=normalize(vN);if(dot(N,V)<-.25)N=-N;
 vec3 w=pow(abs(N)+.02,vec3(5.));w/=w.x+w.y+w.z;vec3 d1,d2,d3=vec3(0.);
 vec4 A=tri(vW,w,.0135,d1),B=tri(vW,w,.071,d2),C=vec4(.4,.5,.5,0.);float nearK=smoothstep(210.,40.,dist);if(nearK>0.)C=tri(vW,w,.39,d3);
 vec3 d4=vec3(0.);float mK=smoothstep(26.,4.,dist);vec4 D=vec4(.5,.5,.5,0.);if(mK>0.)D=tri(vW,w,1.55,d4);
 bool marble=vC.a>1.5;float ao=marble?vC.a-2.:vC.a;
 float flat_=smoothstep(.62,.90,N.y);float soft_=marble?.25:mix(1.,.55,flat_);
 vec3 n=normalize(N+(d1*1.15+d2*.95*smoothstep(900.,120.,dist)+d3*.75*nearK+d4*.7*mK)*soft_);
 float cav=clamp(.35+A.r*.75+B.r*.45,0.,1.25);ao*=cav;
 float ma=texture(n3,vW*.011+.3).r,mb=texture(n3,vW*.05).g;
 vec3 alb=vC.rgb;
 if(!marble){alb=mix(ROCKA,ROCKB,smoothstep(.35,.7,ma));alb*=.72+.75*A.r;
  // beds of stone: thin bands of slate, violet and pale quartz that follow the strata
  float wv=texture(n3,vW*.006).r*26.+vW.x*.06+vW.z*.035,bd=texture(n3,vec3(.31,(vW.y+wv)*.021,.7)).r*.6+texture(n3,vec3(.77,(vW.y+wv)*.093,.2)).g*.4,st_=1.-smoothstep(.5,.85,abs(N.y));
  alb=mix(alb,alb*mix(vec3(.50,.52,.72),vec3(1.75,1.55,1.50),smoothstep(.36,.64,bd)),st_*.8);
  float qz=smoothstep(.030,.0,abs(bd-.52))*st_*smoothstep(.42,.6,mb);alb+=vec3(.16,.16,.24)*qz;
  // silvered growth and turf on whatever faces the sky
  float tf=smoothstep(.55,.82,N.y+(B.r-.4)*.35+(mb-.5)*.3);vec3 turf=mix(vec3(.064,.062,.125),vec3(.158,.108,.215),smoothstep(.35,.65,mb));turf=mix(turf,vec3(.075,.135,.190),smoothstep(.55,.72,ma)*.7);
  alb=mix(alb,turf*(.25+1.3*C.r*C.r+.5*B.r),tf*.85);alb*=.55+.9*smoothstep(.25,.7,B.r*.6+C.r*.4);alb*=max(1.,vC.b*5.);}
 else alb*=(.75+.5*B.r+.15*C.r)*.60;
 alb*=mix(1.,.45+1.05*D.r,mK);
 float wet=vW.y<1.5&&vW.y>-12.&&length(vW.xz)<400.?smoothstep(1.3,.1,vW.y):0.;if(abs(vW.y-37.6)<1.1&&length(vW.xz)<130.)wet=smoothstep(38.5,37.7,vW.y);
 alb*=1.-wet*.45;
 vec3 L=lightAt(vW,n,clamp(ao,0.,1.));
 L+=vec3(.15,.18,.36)*pow(clamp(.62-n.y*.5,0.,1.),1.5)*smoothstep(60.,-60.,vW.y)*clamp(ao*1.3,0.,1.)*(length(vW.xz)<300.?.35:1.);L+=vec3(.060,.072,.150)*(.45+.55*clamp(-N.y*.6+.6,0.,1.))*clamp(ao,0.,1.);vec3 c=alb*L*2.15*mix(.55,1.,clamp(cav,0.,1.));
 // crystalline sheen: each facet flashes its own slice of sky
 vec3 R=reflect(-V,n);float fr=pow(1.-max(dot(n,V),0.),5.);float gl=marble?.10:.035+.30*A.r*(1.-flat_)*smoothstep(.45,.62,ma)+wet*.34;
 vec3 er=envS(R)+lvol(vW+R*8.)*.25;c+=er*(gl*.55+fr*.75)*clamp(ao*1.2,0.,1.);
 vec3 T=normalize(uTree-vW);float td=length(uTree-vW);float sp=pow(max(dot(n,normalize(T+V)),0.),46.)*1.1+pow(max(dot(n,normalize(uMoon+V)),0.),70.)*1.1*shadow(vW+N);
 c+=sp*vec3(.66,.62,1.)*(gl*1.4+.03)*ao/(1.+sq(td/260.));
 // edges that face the sky behind them
 c+=vec3(.20,.26,.62)*pow(1.-max(dot(n,V),0.),2.6)*.30*ao*(.5+.8*A.r);
 // veins of light inside the ground
 if(!marble){float pul=.72+.28*sin(uT*.35+ma*26.);float zone=smoothstep(.50,.68,texture(n3,vW*.0085+.61).b);float cr=A.a*zone*.45*smoothstep(.45,.62,mb)+B.a*.6*zone*smoothstep(.45,.6,mb)*smoothstep(260.,40.,dist)+C.a*.35*nearK*zone*flat_;
  vec3 vc=mix(vec3(.34,.46,1.),vec3(.78,.42,1.),smoothstep(.42,.62,texture(n3,vW*.006+.2).g));c+=vc*cr*pul*(.05+.20*(1.-flat_*.55))*smoothstep(.46,.68,texture(n3,vW*.021+.9).a)*.9;
  // seed crystals glittering in the surface
  if(dist<70.){vec3 q=vW*3.1;vec3 id=floor(q);float h=fract(sin(dot(id,vec3(12.9898,78.233,37.719)))*43758.5453);float g=step(.965,h)*smoothstep(.42,.05,length(fract(q)-.5));c+=vec3(.75,.78,1.)*g*pow(.5+.5*sin(h*900.+dot(V,vec3(31.,17.,23.))),6.)*.9*smoothstep(70.,15.,dist);}}
 // light gathered by the ripples, on the bed
 float wl=length(vW.xz)<130.&&vW.y>20.?37.6:0.;float dep=wl-vW.y;if(dep>0.&&dep<14.&&length(vW.xz)<380.){float ca=caustic(vW.xz*.085,uT*.38)+caustic(vW.zx*.137+.3,uT*.31);c+=(vec3(.28,.40,.80)*.6+L*.5)*ca*.95*exp(-dep*.24)*smoothstep(0.,.5,dep)*max(N.y,0.);}
 gl_FragColor=vec4(max(c,0.),1.);}`.replace('ROCKA','vec3(.046,.050,.098)').replace('ROCKB','vec3(.118,.104,.190)');
function addFall(x,y,z,ang,w,drop,v,o={}){FALLS.push({x,y,z,w,out:[cos(ang),sin(ang)],h:drop,v,...o})}
function buildLand(){landMat=mat(LAND_VS,LAND_FS,{},{side:THREE.DoubleSide});const lo=isTouch?.7:1;
  addMesh(landmass({x:0,y:0,z:0,R:PR,top:(x,z)=>PH(x,z),cliff:9,seed:3,NA:960*lo|0,NT:84*lo|0,NC:isTouch?56:104,bed:3.1,amp:.045,tp:1.25,foot:1}),landMat);
  const near=(x,z)=>x>-80&&x<80&&z>196&&z<306;
  addMesh(landmass({x:0,y:0,z:0,R:RC,top:(x,z)=>LH_(x,z)-(near(x,z)?1.1:0),cliff:46,depth:170,seed:9,NA:900*lo|0,NT:110*lo|0,NC:isTouch?30:64,NB:56,bed:4.6,amp:.028,tp:1.35}),landMat);
  {const P=[],C=[],I=[],s=lo<1?.9:.62,nx=164/s|0,nz=114/s|0;for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=-82+i*s,z=194+j*s;P.push(x,LH_(x,z),z);C.push(...TURF,1)}for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;I.push(a,c,b,b,c,d)}addMesh(landGeo(P,C,I),landMat)}
  for(const[a,w,p]of PF){const t=a*D2R,R=PR(t);addFall(cos(t)*(R-1.5),WL[1]+.1,sin(t)*(R-1.5),t,w,WL[1],3.2*p+.8,{main:w>18,lake:1})}
  for(const[a,w]of RF){const t=a*D2R,R=RC(t);addFall(cos(t)*(R-2),.05,sin(t)*(R-2),t,w*.9,150,4.5,{main:w>40,rim:1})}
  buildIslands()}
/* each island has its own shape and its own life */
function isl(o){const r=RNG(o.seed),sx=o.sx||1;o.Rf=a=>o.R*(1+.30*fbm(cos(a)*1.3+o.seed,sin(a)*1.3*sx,o.seed*.7)+.09*noise(cos(a)*5,sin(a)*5,o.seed))*(sx===1?1:1/sqrt(sq_(cos(a)/sx)+sq_(sin(a))));
  const base=o.top||((x,z,s)=>0);o.topF=(px,pz,s,a)=>{const q=1/o.R;let h=fbm((px-o.x)*q*2.2,(pz-o.z)*q*2.2,o.seed)*o.R*.16+fbm(px*q*7,pz*q*7,o.seed,3)*o.R*.05+base((px-o.x)/o.R,(pz-o.z)/o.R,s)*o.R;
    for(const f of o.falls||[])h=mix(h,-.01*o.R,sstep(1.2,.5,angd(a,f[0]*D2R)*o.R/max(f[1],o.R*.10))*sstep(.3,.7,s));return h};
  o.at=(u,a)=>{const R=o.Rf(a)*u,x=o.x+cos(a)*R,z=o.z+sin(a)*R;return V(x,o.y+o.topF(x,z,u,a),z)};
  addMesh(landmass({x:o.x,y:o.y,z:o.z,R:o.Rf,top:o.topF,cliff:o.cliff??o.R*.28,depth:o.depth??o.R*.7,seed:o.seed,NA:(o.id==='s'?44:(o.NA||170)*1.5)*(isTouch?.6:1)|0,NT:o.id==='s'?8:22,NC:o.id==='s'?8:isTouch?18:34,NB:o.id==='s'?14:isTouch?28:46,amp:.055}),landMat);
  for(const[a,w,d]of o.falls||[]){const t=a*D2R,p=o.at(.985,t);addFall(p.x,p.y+.2,p.z,t,w,d||o.R*1.9,2.2+w*.06,{isl:1})}
  ISL.push(o);return o}
const sq_=x=>x*x;
function buildIslands(){
  // 1 temple cliff, high on the left
  isl({id:'temple',x:-196,y:132,z:72,R:50,seed:11,cliff:26,depth:44,falls:[[38,7,120],[66,3.5,110],[10,4,120]],NA:240});
  // 2 the amethyst crown, mid left
  isl({id:'amethyst',x:-372,y:158,z:-330,R:98,seed:12,cliff:18,depth:62,top:(u,v,s)=>.34*exp(-(u*u+v*v)*5),falls:[[62,13,230],[120,6,190]],NA:230});
  // 3 garden of glass plants, small and high behind it
  isl({id:'garden',x:-330,y:318,z:-640,R:66,seed:13,sx:1.5,falls:[[80,9,210]]});
  // 4 needle forest, far centre-left
  isl({id:'needles',x:-205,y:258,z:-560,R:62,seed:14,depth:60,top:(u,v)=>.12*exp(-(u*u+v*v)*6)});
  // 5 isle of a hundred falls, right
  isl({id:'falls',x:212,y:156,z:-178,R:58,seed:15,cliff:16,depth:62,top:(u,v)=>.16*exp(-(u*u+v*v)*5),falls:[[116,8,190],[92,13,200],[70,4,170],[142,5,160],[40,6,170],[200,8,190]],NA:240});
  // 6 arches, right foreground pillar
  isl({id:'arch',x:158,y:38,z:137,R:42,seed:16,cliff:30,depth:50,falls:[[200,3,60]],NA:260});
  // 7 mirror lake island
  isl({id:'mirror',x:520,y:150,z:-120,R:120,seed:17,cliff:24,depth:130,top:(u,v)=>.10*sstep(.5,.9,hypot(u,v))-.04,falls:[[150,20,240],[100,7,200],[210,9,220]],NA:220});
  // 8 to 15: the far archipelago, each with its own outline
  isl({id:'f1',x:150,y:262,z:-760,R:70,seed:18,sx:1.3,falls:[[95,10,200]]});
  isl({id:'f2',x:-760,y:150,z:-420,R:150,seed:19,sx:1.2,top:(u,v)=>.45*exp(-((u-.2)**2+v*v)*7)+.2*exp(-((u+.4)**2+v*v)*14),falls:[[60,20,300],[100,9,260]]});
  isl({id:'f3',x:820,y:210,z:-820,R:170,seed:20,depth:260,top:(u,v)=>.5*exp(-(u*u+v*v)*9),falls:[[110,22,320]]});
  isl({id:'f4',x:-1150,y:260,z:-1100,R:220,seed:21,sx:1.5,depth:210,top:(u,v)=>.28*exp(-((u+.3)**2+v*v)*10),falls:[[80,28,420]]});
  isl({id:'f5',x:420,y:120,z:-1180,R:150,seed:22,depth:240,top:(u,v)=>.38*exp(-(u*u+v*v)*8),falls:[[90,18,320]]});
  isl({id:'f6',x:-520,y:60,z:330,R:110,seed:23,depth:150,top:(u,v)=>.2*exp(-(u*u+v*v)*6),falls:[[-20,14,240],[30,8,200]]});
  isl({id:'f7',x:560,y:190,z:420,R:120,seed:24,sx:1.4,depth:150,falls:[[190,16,300],[230,7,260]]});
  isl({id:'f8',x:-90,y:150,z:900,R:180,seed:25,depth:220,top:(u,v)=>.3*exp(-(u*u+v*v)*7),falls:[[270,24,320],[240,10,260]]});
  isl({id:'f9',x:980,y:330,z:-250,R:130,seed:26,depth:170,falls:[[170,15,320]]});
  // stepping stones of stone in the air between
  const r=RNG(321);for(let i=0;i<30;i++){const host=r()<.5?r.pick(ISL.slice(0,7)):null,a=r()*TAU,R=host?host.R*r.r(1.3,2):r.r(380,900),x=(host?host.x:0)+cos(a)*R,z=(host?host.z:0)+sin(a)*R,y=(host?host.y:130)+r.r(-60,40);if(hypot(x-14,z-292)<120||(hypot(x,z)<190&&y>20))continue;isl({id:'s',x,y,z,R:r.r(4,host?13:20),seed:40+i,NA:44,depth:r.r(12,34)})}
}
