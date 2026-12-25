/* ---------- ground, stream, rocks, boat and undergrowth ---------- */
const tab=(T,q)=>{if(q<=T[0][0])return T[0][1];for(let i=1;i<T.length;i++)if(q<=T[i][0]){const[a,va]=T[i-1],[b,vb]=T[i];return mix(va,vb,(q-a)/(b-a))}return T[T.length-1][1]};
const SC=[[0,1.4],[10,1.6],[15,2],[20,2.2],[26,2.7],[32,3.6],[36,5.4],[40,8.5],[48,13],[60,19]],SW=[[0,1.6],[10,2],[15,2.5],[20,3.1],[26,3.9],[32,3],[36,1.9],[40,1.2],[48,.8],[60,.4]];
const PATHT=[[8,-4.6],[16,-3.4],[24,-4.4],[32,-2.6],[40,.4],[46,4.4],[52,6.4],[56,6.6]];
const streamS=(x,d)=>abs(x-tab(SC,d))-tab(SW,d)*(1+.24*n3(x*.35,d*.3,4));
const pathS=(x,d)=>abs(x-tab(PATHT,d)-.5*n3(d*.13,2,1))-.75;
function H(x,z){const d=-z;
  let b=.5+max(0,-x-1)*.055*sstep(52,20,d);
  b=mix(b,3.05,sstep(33,55,d)*sstep(26,12,abs(x-2)));
  b+=3.4*sstep(-7.5,-13,x)*sstep(33,45,d)*sstep(75,55,d)+3.2*sstep(11,16.5,x)*sstep(40,50,d)*sstep(80,60,d);
  b+=max(0,d-92)*.085+max(0,abs(x)-30)*.07+max(0,-20-d)*.085;
  b+=fbm3(x*.11,d*.11,1,3)*1.0*sstep(1,6,streamS(x,d))+fbm3(x*.6,d*.6,8,3)*.22;
  const s=streamS(x,d);if(s<0)return max(-.7,s*.55)-.04;
  return b*sstep(0,2.8,s)+.05*sstep(0,.35,s)-.03}
let GROUND,WATER;
function buildGround(){
  const NX=300,ND=390;
  const g=grid(NX,ND,(a,b)=>{const t=a*2-1,x=Math.sign(t)*pow(abs(t),1.9)*170+tab(SC,20)*(1-abs(t));const j=b*ND,d=j>=90?1+pow((j-90)/300,1.9)*330:1-pow((90-j)/90,1.5)*240;return[x,H(x,-d),-d]},{up:[0,1,0]});
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(g.n,3));
  const col=new Float32Array(g.p.length);
  for(let k=0;k<g.p.length/3;k++){const x=g.p[k*3],y=g.p[k*3+1],d=-g.p[k*3+2];
    const moss=clamp(.62+fbm3(x*.16,d*.16,3,3)*1.6);const path=sstep(.45,-.15,pathS(x,d))*sstep(58,54,d)*sstep(5,10,d);const bank=sstep(.55,.05,streamS(x,d));
    col[k*3]=moss*(1-path);col[k*3+1]=path;col[k*3+2]=bank}
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setIndex(new THREE.Uint32BufferAttribute(g.i,1));
  tri('ground',{vc:1,rough:.97,frag:`{vec3 vcol=vColor.rgb;diffuseColor.rgb=diffuse; vec2 q=vWP.xz;
    vec3 a=texture2D(tA,q*.23).rgb,a2=texture2D(tA,q*.061+.37).rgb;vec3 base=mix(a,a2,.45)*1.25;float l=dot(base,vec3(.3,.5,.2));
    vec3 green=mix(vec3(.07,.105,.012),vec3(.24,.27,.04),fbm(vec3(q*.55,1.)))*(.35+l*5.)*(.8+.4*vn(vec3(q*23.,2.)));
    base=mix(base,green,smoothstep(.2,.75,vcol.r+(vn(vec3(q*3.,5.))-.5)*.7));
    base=mix(base,vec3(.23,.16,.085)*(.5+l*4.),vcol.g*.85);base=mix(base,a*.45,vcol.b);
    diffuseColor.rgb*=base;rgh=mix(1.,.55,vcol.b);
    vec2 n=texture2D(tN,q*.23).xy*2.-1.;triN=normalize(wn+vec3(n.x,0.,-n.y)*.9+(vec3(vn(vec3(q*9.,0.)),0.,vn(vec3(q*9.,4.)))-vec3(.5,0.,.5))*.35);}`});
  const m=MATS.ground;const un={tA:{value:TX.groundC},tN:{value:TX.groundN}};const prev=m.onBeforeCompile;
  m.onBeforeCompile=s=>{prev(s);Object.assign(s.uniforms,un);s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','')};
  GROUND=new THREE.Mesh(geo,m);GROUND.receiveShadow=true;scene.add(GROUND)}

/* ---------- stream: planar reflection (rendered once, the camera never moves) + ripples ---------- */
function buildWater(){
  const mat=new THREE.ShaderMaterial({uniforms:{tR:{value:null},uT:U.t,uRes:{value:new THREE.Vector2(1,1)},uSun:{value:SUN}},
    vertexShader:'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`precision highp float;varying vec3 vP;uniform sampler2D tR;uniform float uT;uniform vec2 uRes;uniform vec3 uSun;${NOISE}
    float hgt(vec2 p){return vn(vec3(p*1.3+vec2(uT*.11,uT*.05),uT*.17))*.6+vn(vec3(p*3.7-vec2(uT*.2,-uT*.09),uT*.31))*.3+vn(vec3(p*9.,uT*.5))*.1;}
    void main(){vec2 p=vP.xz;float e=.04;float h=hgt(p);vec2 gr=vec2(hgt(p+vec2(e,0.))-h,hgt(p+vec2(0.,e))-h)/e;vec3 n=normalize(vec3(-gr.x*.05,1.,-gr.y*.05));
      vec3 V=normalize(cameraPosition-vP);float fr=.06+.94*pow(1.-max(0.,dot(n,V)),4.);
      vec2 uv=gl_FragCoord.xy/uRes;uv.y=1.-uv.y;uv+=n.xz*vec2(.35,.9)*.12;
      vec3 rf=texture2D(tR,uv).rgb;
      vec3 deep=vec3(.012,.018,.007)+vec3(.035,.028,.008)*vn(vec3(p*1.7,3.));
      vec3 c=mix(deep,rf,clamp(fr*1.6+.14,0.,.92));
      vec3 hv=normalize(V+uSun);c+=vec3(3.,2.2,1.1)*pow(max(0.,dot(n,hv)),420.)*.6;
      gl_FragColor=vec4(c,1.);}`});
  const g=new THREE.PlaneGeometry(60,302,1,1);g.rotateX(-PI/2);g.translate(6,0,89);WATER=new THREE.Mesh(g,mat);scene.add(WATER)}

/* ---------- rocks ---------- */
function outcrop(seed,x,y,z,sx,sy,sz,col,ry=0,seg=48){const g=rockGeo(seed,seg,{cuts:16,rg:.13,fine:.1});const k=new Kit().at(x,y,z,0,ry,(seed%5-2)*.04,[sx,sy,sz]);
  const b=new Bag();b.add(g,k.m,col);const m=new THREE.Mesh(b.geo(),MATS.rock);m.castShadow=m.receiveShadow=true;scene.add(m)}
const ROCKS=[];
function rockAt(r,x,z,s,y){const i=r.i(MESH.rock.length);const mm=MESH.rock[i];ROCKS.push({i,m:MT(x,y??H(x,z)+s*.12,z,r.s(.25),r()*TAU,r.s(.25),[s/mm.r*r.r(.85,1.2),s/mm.r*r.r(.7,1.15),s/mm.r*r.r(.85,1.2)])})}
function buildRocks(){const r=RNG(5151);
  const TAN=[.7,.44,.3],TAN2=[.56,.38,.28],GREY=[.55,.5,.42];
  // the pale crag on the left, the ledge on the right, a distant cliff
  for(const[s,u,v,d,sx,sy,sz]of[[11,28,1335,44,2.4,2.3,2.2],[12,105,1320,46,2.8,2.6,2.4],[13,182,1350,45,2.1,1.9,1.8],[14,235,1375,43,1.2,1,1.1],[15,60,1395,40,1.7,1,1.4],[16,-60,1290,48,3.4,3.4,3]]){const p=at(u,v,d);outcrop(s,p.x,p.y,p.z,sx,sy,sz,TAN,s*1.7)}
  for(const[s,u,v,d,sx,sy,sz]of[[21,905,1345,52,2.6,2.1,2.4],[22,990,1310,54,3,3.2,2.8],[23,1065,1260,56,3.2,4,3],[24,870,1395,47,1.3,.8,1.2]]){const p=at(u,v,d);outcrop(s,p.x,p.y,p.z,sx,sy,sz,TAN2,s)}
  for(const[s,u,v,d,sx,sy,sz]of[[31,862,1060,128,8,17,7],[32,900,975,136,6,13,6],[33,815,1150,132,9,10,7],[34,960,1100,140,11,19,9]]){const p=at(u,v,d);outcrop(s,p.x,p.y,p.z,sx,sy,sz,GREY,s,40)}
  // stones lining the stream
  for(let i=0;i<330;i++){const d=r.r(10,42),side=r()<.5?-1:1,w=tab(SW,d)*(1+.24*n3((tab(SC,d)+side*tab(SW,d))*.35,d*.3,4));const x=tab(SC,d)+side*(w+r.r(-.45,.55));rockAt(r,x,-d,pow(r(),2.4)*.55+.07)}
  // boulders placed as in the painting
  for(const[u,v,d,s]of[[500,1770,13.6,.55],[575,1800,13,.5],[430,1810,12.6,.45],[455,1745,15,.3],[552,1590,26,.75],[575,1630,24,.5],[500,1575,30,.4],[950,1668,19,.55],[995,1745,15,.45],[150,1425,36,.8],[205,1430,37,.7],[290,1425,38,.9],[330,1418,39,.6],[800,1478,37,.55],[905,1470,40,.7],[930,1440,44,.6],[70,1650,18,.55],[25,1760,13,.5]]){const p=at(u,v,d);rockAt(r,p.x,p.z,s,max(H(p.x,p.z),0)+s*.18)}
  MESH.rock.forEach((mm,i)=>instances(mm.g,MATS.mrock,ROCKS.filter(o=>o.i===i),true));
  // a fallen log resting against the right-hand ledge
  {const a=at(806,1282,62),b=at(950,1232,50);const m=new THREE.Mesh(toGeo(tube([a,a.clone().lerp(b,.5).add(V(0,-.15,0)),b],t=>.34-.08*t,12,{tile:1.25}),[.7,.62,.54]),MATS.bark);m.castShadow=m.receiveShadow=true;scene.add(m)}}

/* ---------- the little red boat ---------- */
function buildBoat(){const p=at(692,1530,33);const k=new Kit().at(p.x,.16,p.z,0,.06,.02);const L=3.1,W=1.15;
  const half=(t)=>W/2*pow(max(0,1-abs(t)**2.6),.7)+.02;
  const hull=(s,shrink,y0)=>grid(30,6,(a,b)=>{const t=a*2-1,w=half(t)*shrink;const ang=b*PI/2;return[t*L/2*(shrink<1?.96:1),y0+(1-cos(ang))*.42+pow(abs(t),3)*.16*b,s*w*sin(ang)]},{up:[0,.3,s]});
  for(const s of[-1,1]){k.add('wood',hull(s,1,-.2),[1.15,.16,.08]);k.add('wood',hull(s,.9,-.14),[.6,.36,.2]);
    const rim=[];for(let i=0;i<=24;i++){const t=i/12-1;rim.push(V(t*L/2,.22+pow(abs(t),3)*.16,s*half(t)*.97))}k.add('wood',tube(rim,.045,6,{tile:1}),[1.3,.28,.12])}
  for(const x of[-.6,.35])k.add('wood',cbox(.24,.05,half(x/(L/2))*1.8,.01),[.7,.45,.25],x,.12,0);
  k.add('wood',cbox(2.1,.035,.06,.008),[.8,.55,.3],.1,.27,.18,0,.1,.03)}

/* ---------- undergrowth ---------- */
const LOW=[]; // small plants, skipped in the reflection while the view is moving
function instances(geo,mat,list,cast=false,low=false){if(!list.length)return;const cells=new Map(),c=new THREE.Color();
  for(const o of list){const e=o.m.elements,dx=e[12]-AX,dz=e[14]-AZ,q=hypot(dx,dz),key=floor((atan2(dx,dz)+PI)/TAU*8)%8+8*(q<30?0:q<76?1:2);let l=cells.get(key);if(!l)cells.set(key,l=[]);l.push(o)}
  for(const l of cells.values()){const im=new THREE.InstancedMesh(geo,mat,l.length);l.forEach((o,i)=>{im.setMatrixAt(i,o.m);if(o.c)im.setColorAt(i,c.setRGB(...o.c))});im.receiveShadow=true;im.castShadow=cast;im.computeBoundingSphere();scene.add(im);if(low)LOW.push(im)}}
const rawGeo=(b)=>{const g=b.geo();g.setAttribute('sw',new THREE.Float32BufferAttribute(b.x,1));return g};
function bladeTuft(seed){const r=RNG(seed),p=[],n=[],c=[],sw=[],idx=[];
  for(let i=0;i<13;i++){const a=r()*TAU,q=r()*.14,x=cos(a)*q,z=sin(a)*q,h=r.r(.22,.52),w=r.r(.008,.016),lean=r.r(.06,.3),da=r()*TAU,lx=cos(da)*lean,lz=sin(da)*lean,base=p.length/3,sx=-sin(da)*w,sz=cos(da)*w;
    for(let s=0;s<4;s++){const t=s/3,wk=1-t*t*.9;for(const e of[-1,1]){p.push(x+lx*t*t+e*sx*wk,h*(t-.18*t*t),z+lz*t*t+e*sz*wk);n.push(lx*.8,1,lz*.8);const k=.35+t*.85;c.push(.19*k,.25*k,.045*k);sw.push(t*t)}}
    for(let s=0;s<3;s++){const q0=base+s*2;idx.push(q0,q0+1,q0+2,q0+1,q0+3,q0+2)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('sw',new THREE.Float32BufferAttribute(sw,1));g.setIndex(idx);g.computeBoundingSphere();return g}
function swayAttr(geo,h){const P=geo.attributes.position,sw=new Float32Array(P.count),col=new Float32Array(P.count*3);for(let i=0;i<P.count;i++){const t=clamp(P.getY(i)/h);sw[i]=t*t;const k=.45+.75*t;col[i*3]=col[i*3+1]=col[i*3+2]=k}geo.setAttribute('sw',new THREE.BufferAttribute(sw,1));geo.setAttribute('color',new THREE.BufferAttribute(col,3));return geo}
function fernGeo(seed){const r=RNG(seed),b=new Bag(),I=new THREE.Matrix4();
  for(let i=0;i<10;i++){const a=i/10*TAU+r.s(.3),L=r.r(.7,1.15),lift=r.r(.55,1),w=L*.34;const dx=cos(a),dz=sin(a);
    const f=(u,t)=>{const s=(u-.5)*w,q=t*L;return[dx*q*.82-dz*s,.05+lift*(1.5*t-1.25*t*t)*L*.62-abs(u-.5)*.1,dz*q*.82+dx*s,u,t]};
    const g=grid(2,7,f,{up:[0,1,0]});const base=b.p.length/3;const k=r.r(.8,1.15);b.add(g,I,[k,k,k]);for(let v=0;v<g.p.length/3;v++)b.x.push(g.u[v*2+1]**2)}
  return rawGeo(b)}
function bushGeo(seed,n=70){const r=RNG(seed),L=new Bag(),cen=V(0,.55,0);
  for(let i=0;i<n;i++){const d=V(r.s(1),r.r(-.1,1),r.s(1)).normalize();const p=d.clone().multiplyScalar(r.r(.25,.75));p.y+=.2;leafCard(L,r,p,d.clone().add(V(r.s(.6),r.s(.5),r.s(.6))).normalize(),r.r(.34,.55),cen,1.1,{droop:.25})}
  return rawGeo(L)}
const onLand=(x,d,m=.25)=>streamS(x,d)>m;
function buildPlants(){const r=RNG(6006);
  const COTR=(x,d)=>(x>-6.4&&x<9.4&&d>54.2&&d<66)||(x>.5&&x<9&&d>52.6&&d<62);
  // scanned grass clumps up close
  const gl=MESH.grass.map(()=>[]);
  for(let i=0;i<760;i++){const d=r.r(9.5,29),x=r.r(-.42,.42)*d+1;if(!onLand(x,d,.05)||pathS(x,d)<.15)continue;const k=r.i(5),s=r.r(1.5,2.9)*(streamS(x,d)<.8?1.25:1);const t=r.r(.8,1.25);gl[k].push({m:MT(x,H(x,-d)-.04,-d,r.s(.12),r()*TAU,r.s(.12),s),c:[t*r.r(.9,1.25),t,t*.8]})}
  MESH.grass.forEach((mm,k)=>instances(swayAttr(mm.g,mm.h),MATS.grassTex,gl[k],false,true));
  // meadow tufts everywhere else
  const tufts=[bladeTuft(1),bladeTuft(2),bladeTuft(3)],tl=[[],[],[]];
  const tuft=(x,d,s,c)=>tl[r.i(3)].push({m:MT(x,H(x,-d)-.03,-d,r.s(.1),r()*TAU,r.s(.1),s),c});
  for(let i=0;i<14000;i++){const d=r()<.62?r.r(9,42):r.r(36,70),x=r.r(-.82,.82)*d+1;if(!onLand(x,d,.02)||COTR(x,d))continue;if(pathS(x,d)<0&&r()<.95)continue;if(fbm3(x*.3,d*.3,9,2)<-.1&&r()<.7)continue;const t=r.r(.75,1.3);tuft(x,d,r.r(.55,1.25),[t*r.r(.85,1.35),t,t*r.r(.6,1)])}
  for(let i=0;i<420;i++){const d=r.r(10,36),side=r()<.5?-1:1,x=tab(SC,d)+side*(tab(SW,d)+r.r(-.15,.5));if(!onLand(x,d,-.25))continue;tl[r.i(3)].push({m:MT(x,max(H(x,-d),-.05),-d,r.s(.2),r()*TAU,r.s(.2),[r.r(.7,1.1),r.r(1.4,2.6),r.r(.7,1.1)]),c:[1,1.05,.7]})}
  tufts.forEach((g,i)=>instances(g,MATS.blade,tl[i],false,true));
  // ferns
  const ferns=[fernGeo(11),fernGeo(12),fernGeo(13)],fl=[[],[],[]];
  const fern=(x,d,s)=>{if(!onLand(x,d,.1)||COTR(x,d))return;const t=r.r(.8,1.2);fl[r.i(3)].push({m:MT(x,H(x,-d)-.02,-d,r.s(.15),r()*TAU,r.s(.15),s),c:[t*r.r(.9,1.2),t,t*.8]})};
  for(const[u,v,d,n,s]of[[210,1740,13,10,1.15],[120,1790,11.5,8,1],[320,1800,11.5,6,.9],[950,1760,13,9,1.1],[1010,1680,17,6,1.1],[260,1690,15,9,1],[355,1665,17,6,1.1],[120,1600,20,9,1.15],[290,1470,34,14,1.25],[470,1455,37,9,1.15],[590,1470,36,7,1],[75,1730,13,7,.85],[850,1520,33,7,1],[150,1500,30,10,1.2],[1000,1560,27,6,1]]){const p=at(u,v,d);for(let i=0;i<n;i++)fern(p.x+r.s(1.3),d+r.s(2),s*r.r(.65,1.15))}
  for(let i=0;i<240;i++){const d=r.r(13,75),x=r.r(-.6,.6)*d;if(pathS(x,d)<.6)continue;fern(x,d,r.r(.5,1.3))}
  // leafy bushes
  const bushes=[bushGeo(31),bushGeo(32),bushGeo(33)],bl=[[],[],[]];
  const bush=(x,y,z,s,c)=>bl[r.i(3)].push({m:MT(x,y,z,r.s(.1),r()*TAU,r.s(.1),s),c});
  // the flowering shrub at right of the house and the beds along the walls
  for(const[u,v,d,n,s,c]of[[872,1375,42,9,1.5,[1.5,1.35,.6]],[345,1352,54,8,.9,[.8,.95,.8]],[430,1362,54,7,.8,[1,1,.8]],[560,1372,52.5,5,.75,[1.1,1.05,.7]],[640,1376,52,4,.6,[.9,1,.8]],[755,1366,54,6,.9,[1,1,.7]],[250,1345,52,7,1.1,[.7,.85,.7]],[640,1500,35,5,.7,[1.2,1.15,.6]],[30,1420,30,8,1.2,[1.9,1.6,.7]],[800,1410,46,5,.9,[1.1,1.05,.7]]]){const p=at(u,v,d);for(let i=0;i<n;i++){const x=p.x+r.s(1.4*s),z=p.z+r.s(1.1);bush(x,H(x,z)-.12,z,s*r.r(.6,1.15),c)}}
  for(let i=0;i<520;i++){const d=r.r(24,115),x=r.r(-.65,.65)*d;if(!onLand(x,d,.8)||(x>-11&&x<13&&d>30&&d<70))continue;const t=r.r(.6,1.3);bush(x,H(x,-d)-.15,-d,r.r(.8,2.3),[t*r.r(.8,1.4),t,t*.8])}
  bushes.forEach((g,i)=>instances(g,MATS.twigB,bl[i],true));
  // thickets toward the edges of wide screens
  {const wl=[[],[],[]];for(let i=0;i<170;i++){const d=r.r(17,52),s=r()<.5?-1:1,x=s*r.r(.36,.82)*d;if(!onLand(x,d,.6)||abs(x)<8)continue;const t=r.r(.6,1.2);wl[r.i(3)].push({m:MT(x,H(x,-d)-.12,-d,0,r()*TAU,0,r.r(.7,1.5)),c:[t*r.r(.9,1.5),t,t*.75]})}
    wl.forEach((l,i)=>instances(bushes[i],MATS.twigB,l,true));
    for(let i=0;i<200;i++){const d=r.r(14,55),s=r()<.5?-1:1,x=s*r.r(.34,.82)*d;fern(x,d,r.r(.7,1.5))}}
  ferns.forEach((g,i)=>instances(g,MATS.fern,fl[i],true,true));
  // blossom: pale pink, white, violet, and red beds
  const bloom=[[],[],[],[]];
  const flower=(x,d,kind,s,lift)=>{if(!onLand(x,d,.1))return;const y=H(x,-d);bloom[kind].push({m:cardM(r,V(x,y+lift,-d),V(0,.75,.65).normalize(),s,3.1,.5),c:[1,1,1]})};
  for(const[u,v,d,n,kind,spread]of[[395,1362,53,60,3,.9],[470,1378,52,50,1,1.6],[560,1385,51.5,30,0,1],[650,1372,51.5,45,3,.7],[740,1370,53,30,0,.8],[715,1472,36,45,3,.9],[868,1468,38,30,3,.7],[320,1370,52,40,2,1.2],[40,1395,31,55,1,1.2],[220,1310,40,30,3,.8],[175,1190,46,40,1,1]]){const p=at(u,v,d);for(let i=0;i<n;i++){const x=p.x+r.s(spread),dd=d+r.s(spread*1.2);flower(x,dd,kind,r.r(.2,.36),r.r(.1,.5)+(u===715||u===868?r()*.35:0))}}
  for(let i=0;i<900;i++){const d=r.r(11,56),x=r.r(-.5,.5)*d+1;if(fbm3(x*.45,d*.45,12,2)<.1||pathS(x,d)<.2)continue;flower(x,d,[1,1,2,0,2][r.i(5)],r.r(.1,.2),r.r(.06,.24))}
  bloom.forEach((l,i)=>instances(leafGeo(i),MATS.flower,l,false,true));
  // tall flower spikes by the crag
  {const p=at(165,1225,45);const k=new Kit();for(let i=0;i<14;i++){const x=p.x+r.s(.9),z=p.z+r.s(.6),h=r.r(1,2),y=H(x,z);const tip=V(x+r.s(.3),y+h,z);k.add('wood',tube([V(x,y,z),V(x,y+h*.6,z),tip],.018,3),[.3,.45,.12]);for(let j=0;j<7;j++)LEAVES.push({m:cardM(r,tip.clone().add(V(r.s(.16),r.s(.22),r.s(.16))),V(0,.3,1).normalize(),.2),c:[2.6,2.5,2.2],cell:r.i(4)})}}
  // fallen leaves on the path and banks
  {const g=disc(.07,6,1,{y:(t,b)=>sin(t*2)*.015*b});const b=new Bag();b.add(g,new THREE.Matrix4(),[1,1,1]);const geo=b.geo();const m=std('litter',{roughness:.9,side:THREE.DoubleSide});const l=[];
    for(let i=0;i<2600;i++){const d=r.r(9,52),x=r()<.5?tab(PATHT,d)+r.s(1.8):r.r(-.5,.5)*d+1;if(!onLand(x,d,.05))continue;const c=r.pick([[.34,.17,.04],[.45,.3,.06],[.22,.12,.04],[.3,.24,.07]]);l.push({m:MT(x,H(x,-d)+.035,-d,r.s(.4),r()*TAU,r.s(.4),r.r(.6,1.3)),c})}instances(geo,m,l,false,true)}
  buildSurround(tufts,ferns,bushes);
  // gnarled roots spreading from the tower foot
  for(let i=0;i<9;i++){const a=-1.45+i*.36+r.s(.1),p=[];let x=AX+sin(a)*4.8,z=AZ+cos(a)*4.8;for(let j=0;j<8;j++){const t=j/7;p.push(V(x,H(x,z)+.5*pow(1-t,2)-.12,z));x+=sin(a+r.s(.6))*.55;z+=cos(a+r.s(.6))*.55}const m=new THREE.Mesh(toGeo(tube(p,t=>.2*(1-t*.85),7,{tile:1.25}),[.55,.5,.42]),MATS.bark);m.castShadow=m.receiveShadow=true;scene.add(m)}}

/* everything the painted view never saw: meadow, ferns, shrubs and blossom all the way round */
function buildSurround(tufts,ferns,bushes){const r=RNG(12012);
  const seen=(x,d)=>d>9&&d<70&&abs(x-1)<.8*d;            // already planted
  const house=(x,d)=>x>-7&&x<10.5&&d>53&&d<67;
  const spot=(r0,r1)=>{for(let k=0;k<9;k++){const q=sqrt(r.r(r0*r0,r1*r1)),a=r()*TAU,x=AX+sin(a)*q,z=AZ+cos(a)*q;if(!seen(x,-z)&&!house(x,-z)&&onLand(x,-z,.15))return[x,z,q]}return null};
  const tl=[[],[],[]],fl=[[],[],[]],bl=[[],[],[]],bloom=[[],[],[],[]];
  for(let i=0,n=isTouch?11000:17000;i<n;i++){const s=spot(5,i%3?46:78);if(!s)continue;const[x,z]=s;if(fbm3(x*.3,z*.3,9,2)<-.1&&r()<.6)continue;const t=r.r(.75,1.3);
    tl[r.i(3)].push({m:MT(x,H(x,z)-.03,z,r.s(.1),r()*TAU,r.s(.1),r.r(.7,1.6)),c:[t*r.r(.85,1.35),t,t*r.r(.6,1)]})}
  for(let i=0;i<900;i++){const s=spot(5.5,72);if(!s)continue;const[x,z]=s,t=r.r(.75,1.2);fl[r.i(3)].push({m:MT(x,H(x,z)-.02,z,r.s(.15),r()*TAU,r.s(.15),r.r(.6,1.5)),c:[t*r.r(.9,1.2),t,t*.8]})}
  for(let i=0;i<520;i++){const s=spot(6,80);if(!s)continue;const[x,z,q]=s,t=r.r(.6,1.25);bl[r.i(3)].push({m:MT(x,H(x,z)-.14,z,0,r()*TAU,0,q<12?r.r(.5,1.1):r.r(.7,1.9)),c:[t*r.r(.8,1.4),t,t*.8]})}
  for(let c=0;c<46;c++){const s=spot(5,c<24?13:44);if(!s)continue;const[x0,z0]=s,kind=r.i(4),n=c<24?34:18;
    for(let i=0;i<n;i++){const x=x0+r.s(1.3),z=z0+r.s(1.3);if(!onLand(x,-z,.1)||house(x,-z))continue;bloom[kind].push({m:cardM(r,V(x,H(x,z)+r.r(.1,.45),z),V(sin(atan2(x-AX,z-AZ)),.8,cos(atan2(x-AX,z-AZ))).normalize(),r.r(.18,.34),3.1,.5),c:[1,1,1]})}}
  tufts.forEach((g,i)=>instances(g,MATS.blade,tl[i],false,true));ferns.forEach((g,i)=>instances(g,MATS.fern,fl[i],false,true));
  bushes.forEach((g,i)=>instances(g,MATS.twigB,bl[i],true));bloom.forEach((l,i)=>instances(leafGeo(i),MATS.flower,l,false,true))}
