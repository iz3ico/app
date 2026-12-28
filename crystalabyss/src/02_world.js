/* ===================== world layout =====================
   +z = entrance (south), -z = cathedral (north). water level y=0 */
const AREAS=[
 {id:1,en:'THE GRAND ENTRANCE',ja:'大いなる入口',x:0,z:235},
 {id:2,en:'CRYSTAL MOUNTAINS',ja:'結晶の山脈',x:-28,z:142},
 {id:3,en:'THE ABYSSAL LAKE',ja:'深淵の地底湖',x:0,z:5},
 {id:4,en:'THE FALLING VEIL',ja:'落ちる帳の滝',x:102,z:-22},
 {id:5,en:'LUMINOUS GARDEN',ja:'光る植物の園',x:-145,z:-35},
 {id:6,en:'THE CRYSTAL CATHEDRAL',ja:'結晶の大聖堂',x:0,z:-228}];
/* voids: ellipsoid [cx,cy,cz,rx,ry,rz] / tunnel [ax,ay,az,bx,by,bz,r] */
const ROOMS=[[0,10,240,44,42,48],[-28,8,142,72,66,62],[0,2,-12,142,96,112],[-148,7,-35,60,44,62],[0,6,-228,108,152,100],[120,48,-20,52,56,54]];
const TUNS=[[0,14,230,-18,9,165,21],[-28,9,110,-8,8,70,26],[-100,8,-20,-145,8,-35,27],[-6,10,-90,0,10,-160,34],[-150,8,-70,-78,9,-175,19],[122,72,-20,185,82,-24,14],[-5,40,-30,-5,190,-55,15],[-10,35,-225,8,215,-212,17]];
const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25};
function baseSD(x,y,z){let d=1e3;
  for(const r of ROOMS){const dx=(x-r[0])/r[3],dy=(y-r[1])/r[4],dz=(z-r[2])/r[5];const k=sqrt(dx*dx+dy*dy+dz*dz);d=smin(d,(k-1)*min(r[3],r[4],r[5]),12)}
  for(const t of TUNS){const bx=t[3]-t[0],by=t[4]-t[1],bz=t[5]-t[2],px=x-t[0],py=y-t[1],pz=z-t[2],h=clamp((px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz));d=smin(d,hypot(px-bx*h,py-by*h,pz-bz*h)-t[6],10)}
  // waterfall buttress (solid rock) with a flat top at y=46
  {const qx=abs(x-146)-30,qy=abs(y-18)-42,qz=abs(z+20)-29;const b=hypot(max(qx,0),max(qy,0),max(qz,0))+min(max(qx,qy,qz),0)-3;d=max(d,-b)}
  return d}
/* negative = open space */
function SD(x,y,z){let d=baseSD(x,y,z);if(d<-16||d>16)return d;
  const wx=x+noise(x*.031,y*.031,z*.031)*7,wz=z+noise(x*.031+9,y*.031,z*.031)*7;
  d+=fbm(wx*.042,y*.05,wz*.042,3)*10+(ridged(wx*.105,y*.075,wz*.105,3)-.55)*7+(ridged(wx*.24,y*.2,wz*.24,2)-.5)*1.7+noise(wx*.34,y*.55,wz*.34)*.65+sin(y*.85+noise(x*.05,y*.08,z*.05)*6)*.85;
  return d}
const segD=(x,z,P)=>{let d=1e9;for(let i=1;i<P.length;i++){const[a,b]=P[i-1],[c,e]=P[i],dx=c-a,dz=e-b,t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz));d=min(d,hypot(x-a-dx*t,z-b-dz*t))}return d};
const PATHS=[[[0,262],[0,230],[-12,195],[-22,160],[-16,120],[-6,92],[-30,66]],
 [[-30,66],[8,58],[26,18],[30,-30],[24,-74],[0,-108],[0,-150],[0,-172]],
 [[-30,66],[-88,40],[-108,-6],[-142,-32],[-146,-72],[-110,-135],[-70,-172],[-30,-182]],
 [[8,58],[62,62],[88,34],[84,6]],
 [[0,-172],[42,-188],[58,-228],[34,-268],[-20,-272],[-55,-238],[-48,-194],[-30,-182],[0,-172]],
 [[84,6],[92,-10],[95,-24]]];
/* the stone way up to the foot of the great crystal: a gentle zigzag from the cathedral floor to a ledge at 30 m */
const CLIMB=[[0,-171],[7,-183],[-7,-196],[7,-208],[0,-220]],CLEN=CLIMB.slice(1).map((p,i)=>hypot(p[0]-CLIMB[i][0],p[1]-CLIMB[i][1])),CTOT=CLEN.reduce((a,b)=>a+b,0);
function climbAt(x,z){let d=1e9,s=0,acc=0;for(let i=1;i<CLIMB.length;i++){const[a,b]=CLIMB[i-1],[c,e]=CLIMB[i],dx=c-a,dz=e-b,t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)),k=hypot(x-a-dx*t,z-b-dz*t);if(k<d){d=k;s=acc+t*CLEN[i-1]}acc+=CLEN[i-1]}return{d,u:s/CTOT}}
const climbD=(x,z)=>climbAt(x,z).d;
/* overlooks [x,z,height,flat radius] */
const VIEWS=[[-46,50,3.6,6],[-52,150,15,6],[84,40,11,6],[-168,-8,9,5],[44,-188,13,7],[2,252,14,8]];
function F(x,z){
  const n1=fbm(x*.045,3.1,z*.045,3),n2=noise(x*.17,7.7,z*.17);let h=2.3+n1*3+n2*.45+noise(x*.6,1,z*.6)*.1+(ridged(x*.13,4.4,z*.13,3)-.6)*1.7+noise(x*.37,2.2,z*.37)*.22;
  h+=sstep(150,262,z)*11;
  const pd=min(...PATHS.map(p=>segD(x,z,p)));
  // crystal mountain ranges
  {const m=sstep(92,45,hypot(x+28,(z-140)*1.15));if(m>0){const a=sstep(5,26,pd);h+=m*a*(ridged(x*.035,.5,z*.035,3)*30-9)}}
  // abyssal lake
  {const e=hypot((x-12)/108,(z+28)/86)+fbm(x*.028,9,z*.028,3)*.42;const s=sstep(1.03,.62,e);if(s>0)h=mix(h,-1.1-s*s*13+noise(x*.12,2,z*.12)*1.3+max(0,noise(x*.2,5,z*.2))*1.1,sstep(0,.16,s))}
  // rocky headland carrying the great cluster at the lake overlook
  {const d=hypot(x+43,(z-21)*.9);if(d<15)h=mix(h,max(h,5.2+n2*.8+noise(x*.3,8,z*.3)*.8),sstep(14,5,d))}
  // clear shallow inlet below the overlook
  {const d=hypot(x+27,(z-41)*1.05)+noise(x*.12,3,z*.12)*4;if(d<17&&segD(x,z,PATHS[1])>8)h=mix(h,-.45-sstep(12,0,d)*2.4+max(0,noise(x*.4,5,z*.4))*.5,sstep(17,10,d))}
  // central crystal island and cathedral massif
  {const d=hypot(x+5,(z+54)*1.1);if(d<44){const m=sstep(42,6,d);h=max(h,mix(h,3+m*21+ridged(x*.09,2,z*.09,3)*10*m,sstep(44,30,d)))}}
  {const d=hypot(x,z+228);if(d<52){const m=sstep(48,8,d);h+=m*m*24+ridged(x*.085,4,z*.085,3)*6*m}}
  // causeways over water
  {const c=min(segD(x,z,PATHS[1]),segD(x,z,PATHS[3]),segD(x,z,PATHS[5]));if(c<11){const t=.75+noise(x*.3,0,z*.3)*.35;h=mix(h,max(h,t),sstep(10,3.5,c))}}
  // mirror pool before the cathedral massif, and a garden pond
  {const d=hypot(x,z+228),m=sstep(27,33,d)*sstep(50,43,d)*sstep(-228,-214,z);if(m>0)h=mix(h,-2.4,m*sstep(3,8,segD(x,z,PATHS[4])))}
  {const d=hypot(x+166,z+52);if(d<20)h=mix(h,-2,sstep(17,8,d))}
  // luminous garden hummocks
  {const d=hypot(x+148,z+35);if(d<55)h+=max(0,noise(x*.11,11,z*.11))*2.6*sstep(55,25,d)*sstep(3,9,pd)}
  for(const v of VIEWS){const d=hypot(x-v[0],z-v[1]);if(d<v[3]+v[2]*2){h=mix(h,v[2]+n2*.25,sstep(v[3]+v[2]*1.9,v[3],d))}}
  if(z<-166&&z>-232&&abs(x)<18){const c=climbAt(x,z);if(c.d<8){const e=mix(c.u,c.u*c.u*(3-2*c.u),.4),t=1.7+28.3*e+n2*.14;h=mix(h,t,sstep(8,3.6,c.d)*sstep(0,.12,c.u))}}
  return h}

/* ===================== light sources ===================== */
const LIGHTS=[];
function addLight(x,y,z,c,i,r){LIGHTS.push({x,y,z,c,i,r})}
/* march from p in dir until rock; returns hit point and inward normal */
function march(p,d,maxT=160){let t=0;for(let i=0;i<90&&t<maxT;i++){const x=p.x+d.x*t,y=p.y+d.y*t,z=p.z+d.z*t,s=SD(x,y,z);if(s>-.25){const q=V(x,y,z);return{p:q,n:sdNormal(q)}}t+=max(.6,-s*.55)}return null}
function sdNormal(p,e=.8){return V(SD(p.x-e,p.y,p.z)-SD(p.x+e,p.y,p.z),SD(p.x,p.y-e,p.z)-SD(p.x,p.y+e,p.z),SD(p.x,p.y,p.z-e)-SD(p.x,p.y,p.z+e)).normalize()}
function fNormal(x,z,e=.6){return V(F(x-e,z)-F(x+e,z),2*e,F(x,z-e)-F(x,z+e)).normalize()}

/* light volume (irradiance + dominant direction) */
const VOL={min:V(-224,-20,-344),cell:4,nx:112,ny:60,nz:168};
function bakeVolume(){const{min:m,cell:c,nx,ny,nz}=VOL,A=new Float32Array(nx*ny*nz*4),D=new Float32Array(nx*ny*nz*4);
  for(const L of LIGHTS){const R=L.r,x0=max(0,floor((L.x-R-m.x)/c)),x1=min(nx-1,floor((L.x+R-m.x)/c)),y0=max(0,floor((L.y-R-m.y)/c)),y1=min(ny-1,floor((L.y+R-m.y)/c)),z0=max(0,floor((L.z-R-m.z)/c)),z1=min(nz-1,floor((L.z+R-m.z)/c));
    for(let k=z0;k<=z1;k++)for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const dx=L.x-(m.x+(i+.5)*c),dy=L.y-(m.y+(j+.5)*c),dz=L.z-(m.z+(k+.5)*c),d2=dx*dx+dy*dy+dz*dz;if(d2>=R*R)continue;
      const w=(1-d2/(R*R));const f=L.i*w*w/(1+d2/(R*R*.06)),o=(i+j*nx+k*nx*ny)*4,l=(L.c[0]+L.c[1]+L.c[2])*f,il=1/(sqrt(d2)+.5);
      A[o]+=L.c[0]*f;A[o+1]+=L.c[1]*f;A[o+2]+=L.c[2]*f;D[o]+=dx*il*l;D[o+1]+=dy*il*l;D[o+2]+=dz*il*l;D[o+3]+=l}}
  const HA=new Uint16Array(A.length),HD=new Uint16Array(D.length),h=THREE.DataUtils.toHalfFloat;
  for(let o=0;o<A.length;o+=4){HA[o]=h(min(A[o],40));HA[o+1]=h(min(A[o+1],40));HA[o+2]=h(min(A[o+2],40));HA[o+3]=h(1);const w=D[o+3]+1e-5;HD[o]=h(D[o]/w);HD[o+1]=h(D[o+1]/w);HD[o+2]=h(D[o+2]/w);HD[o+3]=h(min(w,100))}
  const tex=d=>{const t=new THREE.Data3DTexture(d,nx,ny,nz);t.type=HF;t.format=THREE.RGBAFormat;t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t};
  U.uLV.value=tex(HA);U.uLD.value=tex(HD);U.uVMin.value.copy(m);U.uVInv.value.set(1/(nx*c),1/(ny*c),1/(nz*c))}
/* per-vertex direct light for rock: crisp pools of colour around every emitter */
let LH=null;const LHS=16;
function hashLights(){LH=new Map();for(const L of LIGHTS){const R=min(L.r,46);for(let i=floor((L.x-R)/LHS);i<=floor((L.x+R)/LHS);i++)for(let k=floor((L.z-R)/LHS);k<=floor((L.z+R)/LHS);k++){const key=(i+64)*256+k+64;let a=LH.get(key);if(!a)LH.set(key,a=[]);a.push(L)}}}
function vertexLight(x,y,z,nx,ny,nz,out){let r=0,g=0,b=0,ax=0,ay=0,az=0,aw=1e-5;const a=LH.get((floor(x/LHS)+64)*256+floor(z/LHS)+64);
  if(a)for(const L of a){const dx=L.x-x,dy=L.y-y,dz=L.z-z,d2=dx*dx+dy*dy+dz*dz,R=min(L.r,46);if(d2>=R*R)continue;const d=sqrt(d2)+1e-4,w=1-d2/(R*R),nl=max(0,(dx*nx+dy*ny+dz*nz)/d*.8+.2),f=L.i*w*w*nl/(1+d2/(R*R*.03));
    r+=L.c[0]*f;g+=L.c[1]*f;b+=L.c[2]*f;const l=(L.c[0]+L.c[1]+L.c[2])*f;ax+=dx/d*l;ay+=dy/d*l;az+=dz/d*l;aw+=l}
  const k=1/(1+max(r,g,b)*.34);out.push(r*k,g*k,b*k);return[ax/aw,ay/aw,az/aw]}

/* ===================== rock material ===================== */
function bakeRockTex(size){const rt=new THREE.WebGLRenderTarget(size,size,{depthBuffer:false,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true});
  rt.texture.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy());
  const m=new THREE.ShaderMaterial({vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`precision highp float;varying vec2 v;uniform float uPx;
  vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
  float vn(vec2 x,float P){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);float a=h2(mod(i,P)).x,b=h2(mod(i+vec2(1,0),P)).x,c=h2(mod(i+vec2(0,1),P)).x,d=h2(mod(i+1.,P)).x;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
  vec2 vor(vec2 x,float P){vec2 i=floor(x),f=fract(x);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){vec2 g=vec2(k,y),o=h2(mod(i+g,P));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b-a);}
  float H(vec2 u){vec2 w=vec2(vn(u*6.,6.),vn(u*6.+3.1,6.))-.5;vec2 q=u+w*.12;float h=0.,a=.5,f=5.;for(int i=0;i<6;i++){float n=vn(q*f,f);h+=a*(i<3?1.-abs(n*2.-1.):n);a*=.52;f*=2.;}
    vec2 q2=u+(vec2(vn(u*14.,14.),vn(u*14.+7.3,14.))-.5)*.09+w*.2;vec2 c=vor(q2*5.,5.);h+=c.x*.10;h-=smoothstep(.05,0.,c.y)*.16*smoothstep(.55,.8,vn(u*8.+2.,8.));float rg=vn(q*vec2(4.,19.),19.);h+=(1.-abs(vn(q2*13.,13.)*2.-1.))*.13+rg*.07;h-=smoothstep(.25,0.,vor(u*41.,41.).x)*.05;h+=vn(u*97.,97.)*.025;return h;}
  void main(){float e=1./uPx;float h=H(v),hx=H(v+vec2(e,0.)),hy=H(v+vec2(0.,e));vec2 g=vec2(h-hx,h-hy)*uPx*.018;vec3 n=normalize(vec3(g,1.));
    float av=(H(v+vec2(.012,0.))+H(v-vec2(.012,0.))+H(v+vec2(0.,.012))+H(v-vec2(0.,.012)))*.25;float cav=clamp(.62+(h-av)*5.,0.,1.);
    gl_FragColor=vec4(n.xy*.5+.5,cav,clamp((h-.25)*.9,0.,1.));}`,uniforms:{uPx:{value:size}}});
  const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m),s=new THREE.Scene();s.add(q);renderer.setRenderTarget(rt);renderer.render(s,new THREE.OrthographicCamera());renderer.setRenderTarget(null);U.uRock.value=rt.texture}

const ROCK_VS=`attribute vec4 aC,aX;varying vec3 vW,vN,vL,vD;varying vec4 vC;
void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normal;vL=aC.rgb;vC=aC;vD=aX.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const ROCK_FS=`uniform sampler2D uRock;varying vec3 vW,vN,vL,vD;varying vec4 vC;
void main(){
  if(vW.y<uClip)discard;
  vec3 N=normalize(vN);vec3 V=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);
  vec3 bw=pow(abs(N),vec3(4.));bw/=bw.x+bw.y+bw.z;
  vec3 nn=vec3(0.);float cav=0.,hgt=0.;
  for(int s=0;s<2;s++){float sc=s==0?.085:.43;float k=s==0?1.:.75;
    vec4 tx=texture2D(uRock,vW.zy*sc),ty=texture2D(uRock,vW.xz*sc),tz=texture2D(uRock,vW.xy*sc);
    vec2 a=(tx.rg*2.-1.)*k,b=(ty.rg*2.-1.)*k,c=(tz.rg*2.-1.)*k;
    nn+=vec3(0.,a.y,a.x)*bw.x+vec3(b.x,0.,b.y)*bw.y+vec3(c.x,c.y,0.)*bw.z;
    float cv=tx.b*bw.x+ty.b*bw.y+tz.b*bw.z;float hh=tx.a*bw.x+ty.a*bw.y+tz.a*bw.z;
    if(s==0){cav=cv;hgt=hh;}else{cav*=.45+cv*.9;hgt=mix(hgt,hh,.35);}}
  N=normalize(N+nn*1.7);
  vec4 big=texture(n3,vW*.0135),med=texture(n3,vW*.071);
  // layered mineral colour
  float st=texture(n3,vec3(vW.x*.008,vW.y*.11+big.r*.9,vW.z*.008)).g;
  vec3 alb=mix(vec3(.030,.040,.072),vec3(.105,.118,.170),smoothstep(.2,.8,st));
  alb=mix(alb,vec3(.098,.062,.150),smoothstep(.56,.8,big.g));
  alb=mix(alb,vec3(.040,.090,.115),smoothstep(.6,.82,big.b));
  alb*=.35+hgt*1.35;
  float ledge=texture(n3,vec3(vW.x*.006,vW.y*.047+big.g*.35,vW.z*.006)).b;alb*=.55+.9*smoothstep(.3,.7,ledge);
  float vein=smoothstep(.020,0.,abs(med.r-.5))*smoothstep(.55,.75,big.a);
  // moss on ledges
  float up=normalize(vN).y;float moss=smoothstep(.50,.72,med.g*.75+up*.34-.12+(1.-cav)*.12)*smoothstep(-.3,.4,vW.y)*smoothstep(48.,20.,vW.y);
  alb=mix(alb,mix(vec3(.012,.046,.036),vec3(.035,.085,.050),med.b),moss);
  float crv=smoothstep(.015,.11,abs(texture(n3,vW*vec3(.034,.011,.034)).g-.5));alb*=mix(.66,1.06,max(crv,smoothstep(.5,.9,normalize(vN).y)));
  float wet=max(smoothstep(1.7,.15,vW.y+med.a*.6),smoothstep(.55,.72,big.r*.6+med.b*.4));
  alb*=mix(1.,.55,wet*(1.-moss));
  float rough=mix(.62,.16,wet*(1.-moss*.8));
  float ao=pow(vC.a,1.7)*(.25+.95*cav);
  // baked direct light from crystals and plants
  vec3 L=vL;float dl=length(vD);vec3 Ld=dl>.05?vD/dl:N;
  float nl=clamp(dot(N,Ld)*.75+.35,0.,1.3);
  vec3 amb=lvol(vW+N*3.5)*.42+mix(vec3(.042,.058,.140),vec3(.105,.165,.345),N.y*.5+.5);
  vec3 sky=vec3(.10,.17,.34)*max(0.,dot(N,vec3(.15,.95,-.2)))*.6;
  vec3 c=alb*(amb+sky+L*nl*1.45)*ao*2.2;
  vec3 H=normalize(Ld+V);float sp=pow(max(dot(N,H),0.),mix(14.,160.,1.-rough))*(1.-rough)*(1.-rough);
  c+=(L+amb*.25)*sp*ao*1.5*(.3+wet);
  float fr=pow(1.-max(dot(N,V),0.),4.);c+=lvol(vW+reflect(-V,N)*9.)*fr*(1.-rough)*.55*ao;
  c+=vein*(L*.22+vec3(.004,.02,.04))*ao*smoothstep(.6,.3,abs(normalize(vN).y));
  // luminous moss specks
  if(dist<70.){float sk=texture(n3,vW*2.9).r*texture(n3,vW*1.3+.3).g;float g=smoothstep(.50,.62,sk)*moss*smoothstep(70.,25.,dist);
    c+=g*mix(vec3(.02,.24,.32),vec3(.09,.08,.36),smoothstep(.45,.6,big.a))*(1.+.3*sin(uT*1.3+med.r*30.));}
  // caustics under water
  if(vW.y<0.){vec2 p=vW.xz*.11;float a=texture(n3,vec3(p+vec2(uT*.018,0.),uT*.031)).r,b=texture(n3,vec3(p*1.37-vec2(0.,uT*.022),.5-uT*.027)).g;
    float ca=pow(1.-min(1.,abs(a-b)*3.2),7.);c+=ca*vec3(.10,.42,.50)*smoothstep(-11.,-.2,vW.y)*max(N.y,0.)*(1.+vL*1.5);
    c+=(alb*.7+.012)*vec3(.15,1.6,1.9)*smoothstep(-10.,0.,vW.y);}
  gl_FragColor=vec4(c,1.);}`;
let rockMat;

/* ---------- walls & ceiling : naive surface nets over the cave SDF ---------- */
function buildWalls(cell,prog){
  const X0=-216,Y0=-6,Z0=-340,nx=Math.ceil(432/cell)+1,ny=Math.ceil(232/cell)+1,nz=Math.ceil(656/cell)+1;
  const S=new Float32Array(nx*ny*nz),B=4,id=(i,j,k)=>i+j*nx+k*nx*ny,band=B*cell*.9+9;
  for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){const d=baseSD(X0+(i+1.5)*cell,Y0+(j+1.5)*cell,Z0+(k+1.5)*cell),far=abs(d)>band;
    for(let c=k;c<min(k+B,nz);c++)for(let b=j;b<min(j+B,ny);b++)for(let a=i;a<min(i+B,nx);a++)S[id(a,b,c)]=far?d:SD(X0+a*cell,Y0+b*cell,Z0+c*cell)}
  const VI=new Int32Array(nx*ny*nz).fill(-1),P=[];
  const E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]],off=[0,1,nx,nx+1,nx*ny,nx*ny+1,nx*ny+nx,nx*ny+nx+1],s=new Array(8);
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const o=id(i,j,k);let m=0;for(let q=0;q<8;q++){s[q]=S[o+off[q]];if(s[q]<0)m|=1<<q}if(m===0||m===255)continue;
    let x=0,y=0,z=0,n=0;for(const[a,b]of E){if((s[a]<0)===(s[b]<0))continue;const t=s[a]/(s[a]-s[b]);x+=(a&1)+((b&1)-(a&1))*t;y+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t;z+=(a>>2)+((b>>2)-(a>>2))*t;n++}
    VI[o]=P.length/3;P.push(X0+(i+x/n)*cell,Y0+(j+y/n)*cell,Z0+(k+z/n)*cell)}
  const nv=P.length/3,T=[];const step=[1,nx,nx*ny];
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const o=id(i,j,k),a=S[o]<0;
    for(let ax=0;ax<3;ax++){if((S[o+step[ax]]<0)===a)continue;const u=step[(ax+1)%3],v=step[(ax+2)%3],q=[VI[o-u-v],VI[o-v],VI[o],VI[o-u]];if(q.some(w=>w<0))continue;
      const tri=(A,B,C)=>{if(a)T.push(A,C,B);else T.push(A,B,C)};tri(q[0],q[1],q[2]);tri(q[0],q[2],q[3])}}
  prog&&prog();
  /* normals from the smooth SDF, ambient occlusion and baked light */
  const NR=new Float32Array(nv*3),C=new Float32Array(nv*4),X=new Float32Array(nv*4),lit=[];
  const below=new Uint8Array(nv);
  for(let v=0;v<nv;v++){const x=P[v*3],y=P[v*3+1],z=P[v*3+2];if(y<F(x,z)-4){below[v]=1;continue}
    const gi=(a,b,c)=>S[id(clamp(a,0,nx-1),clamp(b,0,ny-1),clamp(c,0,nz-1))];
    const fx=(x-X0)/cell,fy=(y-Y0)/cell,fz=(z-Z0)/cell,I=Math.round(fx),J=Math.round(fy),K=Math.round(fz);
    const n=V(gi(I-1,J,K)-gi(I+1,J,K),gi(I,J-1,K)-gi(I,J+1,K),gi(I,J,K-1)-gi(I,J,K+1)).normalize();
    NR.set([n.x,n.y,n.z],v*3);
    let occ=0;for(const[t,w]of[[2.5,.45],[6,.35],[13,.2]]){const d=-gi(Math.round((x+n.x*t-X0)/cell),Math.round((y+n.y*t-Y0)/cell),Math.round((z+n.z*t-Z0)/cell));occ+=w*clamp(d/t)}
    lit.length=0;const d=vertexLight(x+n.x,y+n.y,z+n.z,n.x,n.y,n.z,lit);
    C.set([lit[0],lit[1],lit[2],.28+.72*occ],v*4);X.set([d[0],d[1],d[2],0],v*4)}
  /* split into 72 m chunks for culling */
  const chunks=new Map();
  for(let t=0;t<T.length;t+=3){const a=T[t],b=T[t+1],c=T[t+2];if(below[a]&&below[b]&&below[c])continue;const key=floor(P[a*3]/72)+','+floor(P[a*3+1]/90)+','+floor(P[a*3+2]/72);let ch=chunks.get(key);if(!ch)chunks.set(key,ch=[]);ch.push(a,b,c)}
  const remap=new Int32Array(nv).fill(-1);
  for(const tri of chunks.values()){const bag=new Bag(),used=[];for(const v of tri){if(remap[v]<0){remap[v]=used.length;used.push(v);bag.p.push(P[v*3],P[v*3+1],P[v*3+2]);bag.n.push(NR[v*3],NR[v*3+1],NR[v*3+2]);bag.c.push(C[v*4],C[v*4+1],C[v*4+2],C[v*4+3]||.4);bag.x.push(X[v*4],X[v*4+1],X[v*4+2],0)}bag.i.push(remap[v])}
    for(const v of used)remap[v]=-1;addMesh(bag.geo(),rockMat)}
}
/* ---------- floor : height field ---------- */
function buildFloor(cell){
  const X0=-214,Z0=-336,W=428,D=632,T=48;const lit=[];
  for(let tz=0;tz<D;tz+=T)for(let tx=0;tx<W;tx+=T){const n=Math.round(T/cell),st=T/n,bag=new Bag(),h=[],keep=[];
    for(let j=-1;j<=n+1;j++)for(let i=-1;i<=n+1;i++)h.push(F(X0+tx+i*st,Z0+tz+j*st));
    const H=(i,j)=>h[(j+1)*(n+3)+i+1];
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const x=X0+tx+i*st,z=Z0+tz+j*st,y=H(i,j);keep.push(baseSD(x,y+1,z)<9)}
    let any=false;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;if(keep[a]||keep[a+1]||keep[a+n+1]||keep[a+n+2]){bag.i.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);any=true}}
    if(!any)continue;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const x=X0+tx+i*st,z=Z0+tz+j*st,y=H(i,j),nr=V(H(i-1,j)-H(i+1,j),2*st,H(i,j-1)-H(i,j+1)).normalize();
      bag.p.push(x,y,z);bag.n.push(nr.x,nr.y,nr.z);
      if(!keep[j*(n+1)+i]){bag.c.push(0,0,0,.3);bag.x.push(0,1,0,0);continue}
      const av=(H(i-1,j)+H(i+1,j)+H(i,j-1)+H(i,j+1))/4,wall=clamp(-SD(x,y+2.5,z)/5);
      lit.length=0;const d=vertexLight(x,y+1,z,nr.x,nr.y,nr.z,lit);
      bag.c.push(lit[0],lit[1],lit[2],clamp(.85+(y-av)*.9/st,.35,1)*(.45+.55*wall));bag.x.push(d[0],d[1],d[2],0)}
    addMesh(bag.geo(),rockMat)}
}
