/* ---------- THE ROSE GARDEN ---------- */
const waterFxMat=(kind)=>new THREE.ShaderMaterial({uniforms:{uT:U.t,uM:{value:MOON}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:'varying vec2 vU;varying vec3 vP;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:kind==='jet'?`precision highp float;varying vec2 vU;varying vec3 vP;uniform float uT;${NOISE}
    void main(){float n=vn(vec3(vU.x*9.,vU.y*9.-uT*7.,uT));float a=smoothstep(.35,.85,n)*.55+.14;vec3 c=mix(vec3(.18,.28,.46),vec3(.85,.9,1.),smoothstep(.55,.9,n))+vec3(.5,.26,.08)*smoothstep(12.,9.5,vP.y)*.5;gl_FragColor=vec4(c,a);}`
  :`precision highp float;varying vec2 vU;varying vec3 vP;uniform float uT;uniform vec3 uM;${NOISE}
    void main(){vec2 p=vP.xz*2.6;float e=.12;float h=vn(vec3(p,uT*1.3))+.5*vn(vec3(p*2.3,uT*2.));vec2 g=vec2(vn(vec3(p+vec2(e,0.),uT*1.3))+.5*vn(vec3((p+vec2(e,0.))*2.3,uT*2.))-h,vn(vec3(p+vec2(0.,e),uT*1.3))+.5*vn(vec3((p+vec2(0.,e))*2.3,uT*2.))-h)/e;
      vec3 n=normalize(vec3(-g.x*.16,1.,-g.y*.16)),v=normalize(cameraPosition-vP),r=reflect(-v,n);float fr=.06+.94*pow(1.-max(dot(n,v),0.),5.);
      vec3 sky=mix(vec3(.1,.15,.27),vec3(.015,.026,.07),clamp(r.y,0.,1.))+vec3(.8,.9,1.2)*pow(max(dot(r,uM),0.),120.)*2.;sky+=vec3(1.,.5,.15)*smoothstep(.86,.99,vn(vec3(r.xz*7.,2.)))*.5;
      gl_FragColor=vec4(vec3(.008,.02,.03)+sky*(fr*1.4+.16),.9);}`});
function roseBush(S,r,x,z,s,c,n,y){const by=y??H(x,z);const cen=V(x,by+.55*s,z);
  for(let i=0;i<34*s;i++){const d=V(r.s(1),r.r(-.35,1),r.s(1)).normalize(),p=cen.clone().addScaledVector(d,r.r(.15,.55)*s);S.add(VEG.cards[r.i(4)],MATS.ivy,cardM(r,p,d,r.r(.26,.46)*s),tone3(r,.25,.1))}
  for(let i=0;i<n;i++){const d=V(r.s(1),r.r(.05,1),r.s(1)).normalize(),p=cen.clone().addScaledVector(d,r.r(.55,.74)*s);const q=new THREE.Quaternion().setFromUnitVectors(_Y,d.clone().add(V(0,.6,0)).normalize());const m=new THREE.Matrix4().compose(p,q,V(1,1,1).multiplyScalar(r.r(.13,.2)));S.add(r.pick(VEG.roses),MATS.petal,m,c.map(v=>v*r.r(.85,1.12)))}}
function buildGarden(){
  VEG.roses=[[[5,1,0,.82,1],[5,.8,.08,.55,.95],[4,.56,.18,.3,.9],[3,.34,.26,.08,.82]],[[6,1,0,.66,1],[5,.74,.1,.42,.93],[4,.5,.2,.2,.86],[3,.28,.28,.05,.8]],[[5,.95,0,.95,1],[5,.7,.08,.7,.94],[4,.45,.16,.4,.88]]].map((l,i)=>petalHead(l,{seed:i+9}));
  const A=new Area('garden',40),S=new Scatter(A,40),r=RNG(7700),G=GARDEN,gx=G.x,gz=G.z,y=G.y;
  const PINK=[.78,.28,.36],BLUSH=[.82,.52,.52],WHITE=[.78,.76,.7],DEEP=[.45,.05,.1];
  // paving: a round court, two walks and a ring
  splat(gx,gz,11.5,0,.8);splatLine([[gx-30,gz],[gx+30,gz]],2.2,0,.6);splatLine([[gx,gz-28],[gx,gz+30]],2.2,0,.6);splatLine([[gx,gz],[gx+22,gz+33]],2,0,.6);
  splatLine([...Array(33)].map((_,i)=>{const a=i/32*TAU;return[gx+cos(a)*22,gz+sin(a)*22]}),1.6,0,.5);splat(gx,gz,40,1,6,200);
  const F=MT(gx,y,gz),stone=[.62,.6,.57],dark=[.45,.43,.42],P=(X,Y,Z,ry=0,s=1)=>MT(gx+X,y+Y,gz+Z,0,ry,0,s);
  // great fountain: octagonal basin, two bowls, a spire of water
  A.add('trim',prism(8,7.4,7.4,.22,false),F,dark);for(let k=0;k<8;k++){const a=(k+.5)/8*TAU,ap=6.6*cos(PI/8),L=2*6.6*sin(PI/8);const M=P(sin(a)*ap,0,cos(a)*ap,a);
    A.add('trim',wbox(L+.3,.85,.6),M,stone);A.add('trim',wbox(L+.55,.2,.88),M.clone().multiply(MT(0,.85,0)),[.68,.66,.62]);A.add('trim',wbox(L*.62,.5,.1),M.clone().multiply(MT(0,.2,.33)),dark);
    const v=(k)/8*TAU,px=sin(v)*6.75,pz=cos(v)*6.75;A.add('trim',prism(8,.42,.34,1.25),P(px,0,pz),stone);A.add('trim',ball2,P(px,1.5,pz,0,.3),stone)}
  A.add('trim',lathe(smoothP([[1.9,0],[1.5,.35],[.75,.75],[.55,1.5],[.8,2.15],[.6,2.4]]),24),F,stone);
  const bowl=(yy,R)=>{A.add('trim',lathe(smoothP([[.45,yy-.62],[R*.55,yy-.45],[R*.92,yy-.14],[R,yy+.06],[R*1.04,yy+.16],[R*.9,yy+.18],[R*.82,yy+.04],[.3,yy-.02]]),40),F,[.66,.64,.6]);
    for(let k=0;k<12;k++){const a=k/12*TAU;A.add('trim',ball,P(sin(a)*R*1.01,yy+.04,cos(a)*R*1.01,a,[.13,.17,.13]),stone)}};
  bowl(3,3.1);A.add('trim',lathe(smoothP([[.5,3],[.3,3.5],[.42,4.2],[.28,4.7]]),18),F,stone);bowl(5.1,1.7);A.add('trim',lathe(smoothP([[.25,5.1],[.16,5.6],[.3,5.9],[.12,6.3],[0,6.55]]),14),F,stone);
  const flat=new THREE.Group();A.g.add(flat);const pool=(R,yy)=>{const g=new THREE.CircleGeometry(R,48);g.rotateX(-PI/2);const m=new THREE.Mesh(g,waterFxMat('pool'));m.position.set(gx,y+yy,gz);m.renderOrder=3;A.g.add(m)};
  pool(6.35,.66);pool(2.82,3.08);pool(1.52,5.18);
  const jetM=waterFxMat('jet'),jet=(pts,rad)=>{const m=new THREE.Mesh(toGeo(tube(pts,t=>rad*(1-t*.45),6,{tile:1}),[1,1,1]),jetM);m.renderOrder=4;A.g.add(m)};
  const arc=(a,r0,y0,r1,y1,hump,rad)=>jet([...Array(12)].map((_,i)=>{const t=i/11,R=mix(r0,r1,t);return[gx+sin(a)*R,y+mix(y0,y1,t)+sin(t*PI)*hump,gz+cos(a)*R]}),rad);
  for(let k=0;k<10;k++){const a=k/10*TAU;arc(a,1.6,5.22,2.55,3.1,.45,.05);arc(a+.3,3.0,3.12,4.3,.7,.55,.06)}for(let k=0;k<6;k++)arc(k/6*TAU+.2,.06,6.5,1.1,5.2,1.25,.035);
  for(let k=0;k<8;k++){const a=(k+.5)/8*TAU;arc(a,5.9,.9,3.4,.68,1.9,.045)}
  addLamp(V(gx,y+1.4,gz+5),{i:2.6,r:13,c:[1,.62,.28]});addLamp(V(gx,y+1.4,gz-5),{i:2.6,r:13,c:[1,.62,.28]});addLamp(V(gx+5,y+1.4,gz),{i:2.2,r:12,c:[1,.62,.28]});
  // flower beds in the four quarters, roses in ranks of height
  for(const[sx,sz]of[[1,1],[-1,1],[1,-1],[-1,-1]]){const cx=gx+sx*13,cz=gz+sz*12.5;
    for(let i=0;i<150;i++){const x=cx+r.s(8),z=cz+r.s(7.5);const dC=hypot(x-gx,z-gz),ring=abs(dC-22);if(dC<13.2||ring<2.8||abs(x-gx)<3.4||abs(z-gz)<3.4)continue;const c=(sx*sz>0)?(r()<.7?PINK:BLUSH):(r()<.65?WHITE:BLUSH);roseBush(S,r,x,z,r.r(.6,1.25),r()<.07?DEEP:c,7+r.i(9))}
    for(let i=0;i<260;i++){const x=cx+r.s(8.6),z=cz+r.s(8);const dC=hypot(x-gx,z-gz);if(dC<12.6||abs(dC-22)<2.2||abs(x-gx)<2.8||abs(z-gz)<2.8)continue;if(r()<.6)putTuft(S,r,x,z,r.r(.3,.7));else putFlowers(S,r,x,z,.5,6,r.i(3))}}
  // roses and lavender hugging the court
  for(let i=0;i<150;i++){const a=r()*TAU,R=r.r(12.3,13.6),x=gx+cos(a)*R,z=gz+sin(a)*R;if(abs(x-gx)<3||abs(z-gz)<3||segDist(x,z,[[gx,gz],[gx+22,gz+33]])<3)continue;if(r()<.6)roseBush(S,r,x,z,r.r(.45,.75),r()<.5?WHITE:PINK,6);else{for(let k=0;k<5;k++)putTuft(S,r,x+r.s(.4),z+r.s(.4),r.r(.35,.6),[.7,.8,1.1]);putFlowers(S,r,x,z,.4,8,2)}}
  // clipped hedges
  const hedge=(x0,z0,x1,z1,h,w)=>{const L=hypot(x1-x0,z1-z0),n=floor(L*h*w*34),nx=-(z1-z0)/L,nz=(x1-x0)/L;for(let i=0;i<n;i++){const t=r(),q=r(),s=r()<.5?-1:1;let ox,oy,N;if(q<.34){ox=r.s(w/2);oy=h;N=V(0,1,0)}else{ox=s*w/2;oy=r()*h;N=V(nx*s,.15,nz*s)}S.add(VEG.cards[r.i(4)],MATS.ivy,cardM(r,V(mix(x0,x1,t)+nx*ox+r.s(.08),H(mix(x0,x1,t),mix(z0,z1,t))+oy+r.s(.08),mix(z0,z1,t)+nz*ox+r.s(.08)),N,r.r(.24,.36),3,.45),[.62+r()*.25,.8+r()*.2,.6])}
    A.add('leafy',wbox(L,h-.18,w-.24),MT((x0+x1)/2,H((x0+x1)/2,(z0+z1)/2),(z0+z1)/2,0,Math.atan2(-(z1-z0),x1-x0),0),[.012,.028,.014])};
  for(const s of[-1,1]){hedge(gx+s*26,gz-24,gx+s*26,gz-4,1.7,1.3);hedge(gx+s*26,gz+4,gx+s*26,gz+24,1.7,1.3);hedge(gx-24,gz+s*26.5,gx-4,gz+s*26.5,1.5,1.2);hedge(gx+4,gz+s*26.5,gx+15,gz+s*26.5,1.5,1.2)}
  // ivy-and-rose arches over the walks
  const arch_=(cx,cz,ry)=>{const R=2.6,c=cos(ry),s=sin(ry);for(const o of[-.9,.9]){const pts=[...Array(21)].map((_,i)=>{const t=i/20,a=PI*t,lx=cos(a)*R,ly=t<.0?0:(sin(a)*R+2.1*min(1,sin(a)*3+0));return V(cx+c*lx+s*o,y+(sin(a)*R*.9+2.3*sstep(0,.14,min(t,1-t))),cz-s*lx+c*o)});A.add('iron',tube(pts,.09,6),M0,[.05,.055,.05])}
    for(let i=0;i<520;i++){const t=r(),a=PI*t,lx=cos(a)*(R+r.s(.35)),o=r.s(1.1),p=V(cx+c*lx+s*o,y+sin(a)*R*.9+2.3*sstep(0,.14,min(t,1-t))+r.s(.35),cz-s*lx+c*o);const N=V(c*cos(a)+r.s(.5),sin(a)+r.s(.5)+.2,-s*cos(a)+r.s(.5)).normalize();S.add(VEG.cards[r.i(4)],MATS.ivy,cardM(r,p,N,r.r(.3,.55)),tone3(r,.25,.1));
      if(r()<.17){const q=new THREE.Quaternion().setFromUnitVectors(_Y,N);S.add(r.pick(VEG.roses),MATS.petal,new THREE.Matrix4().compose(p.clone().addScaledVector(N,.18),q,V(1,1,1).multiplyScalar(r.r(.11,.18))),r()<.5?WHITE:PINK)}}};
  arch_(gx+17,gz+25.6,-.59);arch_(gx-22,gz,PI/2);arch_(gx+22,gz,PI/2);arch_(gx,gz-22,0);
  // benches
  for(const a of[.95,2.2,4.1,5.35]){const R=10.1,M=P(sin(a)*R,0,cos(a)*R,a+PI);for(let k=0;k<4;k++)A.add('timber',wbox(2.6,.09,.19,k*3),M.clone().multiply(MT(0,.72,-.3+k*.22)),[.34,.22,.12]);for(let k=0;k<3;k++)A.add('timber',wbox(2.6,.17,.07,k*5),M.clone().multiply(MT(0,1.02+k*.24,-.46-k*.03,-.12,0,0)),[.34,.22,.12]);
    for(const s of[-1.2,1.2]){A.add('iron',tube([[s,0,.34],[s,.55,.3],[s,.72,.05],[s,.7,-.38],[s,1.6,-.55]],.055,6),M.clone(),[.05,.05,.05]);A.add('iron',tube([[s,0,-.4],[s,.72,-.36]],.055,6),M.clone(),[.05,.05,.05]);A.add('iron',tube([[s,.72,.3],[s,1.05,.22],[s,1.08,-.36]],.045,5),M.clone(),[.05,.05,.05])}}
  // urns on pedestals and a pair of stone swans
  for(const[x,z]of[[-3.6,13],[3.6,13],[-3.6,-13],[3.6,-13],[13,3.6],[-13,3.6],[-3.6,27],[3.6,27]]){const M=P(x,0,z);A.add('trim',wbox(1,.25,1),M,stone);A.add('trim',wbox(.7,1.1,.7),M.clone().multiply(MT(0,.25,0)),dark);A.add('trim',wbox(.95,.18,.95),M.clone().multiply(MT(0,1.35,0)),stone);
    A.add('trim',lathe(smoothP([[.22,1.53],[.14,1.75],[.44,1.95],[.62,2.35],[.72,2.5],[.6,2.55],[0,2.5]]),22),M,[.66,.64,.6]);roseBush(S,r,gx+x,gz+z,.62,r()<.5?WHITE:PINK,10,y+2.25)}
  for(const s of[-1,1]){const M=P(s*9.2,0,9.2,Math.atan2(s,1),1.25),w=[.74,.73,.7];A.add('trim',prism(8,.9,.8,.6),M,dark);A.add('trim',ball2,M.clone().multiply(MT(0,1.02,0,0,0,0,[.5,.42,.78])),w);
    A.add('trim',tube([[0,1.1,.55],[0,1.5,.88],[0,1.95,.78],[0,2.22,.55],[0,2.3,.72],[0,2.16,.95]],t=>.17-t*.09,9),M.clone(),w);A.add('trim',ball2,M.clone().multiply(MT(0,2.2,.9,.5,0,0,[.1,.1,.17])),w);
    for(const q of[-1,1])A.add('trim',grid(8,6,(a,b)=>{const t=a*2-1;return[q*(.42+b*.22+sin(a*PI)*.12),1.05+b*.75*(1-a*.5)+.1*a,.55-a*1.4-b*.35]},{out:false}),M.clone(),w)}
  // lanterns around the walks
  for(const[x,z]of[[-9,9],[9,-9],[-9,-9],[-3.4,21],[3.4,-19],[-19,3.4],[19,-3.4],[10,20]]){streetLamp(A,gx+x,gz+z,Math.atan2(-x,-z),{i:4.4,r:13})}
  // surrounding shrubs and old trees, open toward the castle
  for(let i=0;i<240;i++){const a=r()*TAU,R=r.r(31,52),x=gx+cos(a)*R,z=gz+sin(a)*R;const toCam=segDist(x,z,[[gx,gz],[gx+30,gz+46]])<11,toCas=(x<gx-18&&z<gz+4)&&r()<.75;if(toCam||!onLand(x,z,2)||!clearOf(x,z,2))continue;
    if(R>36&&!toCas&&r()<.55)putTree(S,r,x,z,r.r(.6,1.15),{q:2,pine:r()<.4});else if(r()<.6)putBush(S,r,x,z,r.r(1,2.6));else roseBush(S,r,x,z,r.r(.9,1.5),r()<.5?WHITE:PINK,10)}
  // lawn detail
  for(let i=0;i<2600;i++){const x=gx+r.s(36),z=gz+r.s(36),d=hypot(x-gx,z-gz);if(d<13||abs(d-22)<2.3||abs(x-gx)<2.6||abs(z-gz)<2.6)continue;putTuft(S,r,x,z,r.r(.25,.6))}
  for(let i=0;i<700;i++){const a=r()*TAU,R=r.r(2,34),x=gx+cos(a)*R,z=gz+sin(a)*R;S.add(VEG.roses[2],MATS.petal,MT(x,H(x,z)+.04,z,r.s(.4),r()*TAU,r.s(.4),[.07,.015,.05]),r()<.5?BLUSH:WHITE)}
  S.flush();A.finish();return A}

/* ---------- THE HIDDEN TOWER ---------- */
function stoneBlock(seed){const r=RNG(seed),NX=5,NY=4,G=grid(NX,NY,(a,b,i,j)=>{let x=a-.5,y=b-.5;const ex=(i===0||i===NX),ey=(j===0||j===NY);let z=.5-((ex?1:0)+(ey?1:0))*.13+fbm3(a*2.3+seed,b*2.3,seed*.7,3)*.3;if(ex)x*=.93+r.s(.06);else x+=r.s(.05);if(ey)y*=.92+r.s(.07);else y+=r.s(.07);if(ex&&ey){x*=.93;y*=.9;z-=.08+r()*.12}return[x,y,z]},{up:[0,0,1]});
  const p=[...G.p],n=[...G.n],u=[...G.u],idx=[...G.i];const ring=[];for(let i=0;i<NX;i++)ring.push(i);for(let j=0;j<NY;j++)ring.push(j*(NX+1)+NX);for(let i=NX;i>0;i--)ring.push(NY*(NX+1)+i);for(let j=NY;j>0;j--)ring.push(j*(NX+1));
  for(let k=0;k<ring.length;k++){const a=ring[k],b=ring[(k+1)%ring.length],base=p.length/3,A=G.p.slice(a*3,a*3+3),B=G.p.slice(b*3,b*3+3),mx=(A[0]+B[0])/2,my=(A[1]+B[1])/2,side=abs(mx)>abs(my)?[Math.sign(mx),0,.35]:[0,Math.sign(my),.35];p.push(...A,...B,A[0],A[1],-.5,B[0],B[1],-.5);for(let q=0;q<4;q++)n.push(...side);u.push(0,0,1,0,0,1,1,1);idx.push(base,base+2,base+1,base+1,base+2,base+3)}
  return toGeo({p,n,u,i:idx},[1,1,1])}
function buildTower(){
  const A=new Area('tower',60),S=new Scatter(A,60),r=RNG(9009),T=TOWER,x=T.x,z=T.z,y=T.y-.3;
  surf('block',{kind:'rock',vc:0,rep:.55,moss:.9,color:0xffffff});
  const front=Math.atan2(FPATH[FPATH.length-1][0]-x,FPATH[FPATH.length-1][1]-z); // the side the path arrives on
  const RT=h=>h<3?mix(7.6,6.4,h/3):h<30?mix(6.4,5.5,(h-3)/27):5.5;
  const wins=[[0,9,1.3,2.2],[.75,15.5,1.2,2],[-.85,19.5,1.1,2],[.15,23.5,1.2,2.1],[-.35,14,1,1.8],[1.9,11,1,1.8],[-2.1,22,1,1.8],[2.7,18,1,1.8]].map(([a,h,w,ht])=>[a+front,h,w,ht]);
  const doorA=front;
  const hole=(a,h,pad)=>{const R=RT(h);for(const[wa,wy,w,wh]of wins){const d=Math.atan2(sin(a-wa),cos(a-wa))*R;if(abs(d)<w/2+pad&&h>wy-pad&&h<wy+wh+pad)return true}const d=Math.atan2(sin(a-doorA),cos(a-doorA))*R;return abs(d)<1.25+pad&&h<4.3+pad};
  // every block is its own stone
  const blocks=[1,2,3,4,5,6].map(i=>stoneBlock(i*13)),TONES=[[.46,.42,.38],[.4,.38,.36],[.52,.45,.37],[.36,.35,.36],[.47,.4,.34]];
  for(let h=0;h<29.6;){const ch=h<3?.85:r.r(.52,.72);let a=r()*TAU;const end=a+TAU,R=RT(h+ch/2);while(a<end-.02){let w=r.r(.7,1.45)*(h<3?1.4:1),da=w/R;if(a+da>end-.55/R){da=end-a;w=da*R}const pc=a+da/2;
      if(!hole(pc,h+ch/2,w*.28)){const k=1+r.s(.16),t=r.pick(TONES);S.add(blocks[r.i(6)],MATS.block,MT(x+sin(pc)*(R-.18),y+h+ch/2,z+cos(pc)*(R-.18),r.s(.02),pc+r.s(.02),r.s(.02),[w-.035,ch-.035,.5+r.s(.06)]),[t[0]*k,t[1]*k,t[2]*k],true)}a+=da}h+=ch}
  A.add('hstone',prism(48,6.95,5.75,3,false),MT(x,y,z),[.12,.11,.1]);A.add('hstone',prism(48,5.95,5.15,26.6,false),MT(x,y+3,z),[.12,.11,.1]);
  const onT=(a,h,off)=>[x+sin(a)*(RT(h)+off),y+h,z+cos(a)*(RT(h)+off)];
  for(const[a,h,w,wh]of wins){const[px,py,pz]=onT(a,h,-.05),M=MT(px,py,pz,0,a,0);addWindow(A,M,w,wh,{arch:'round',lit:r.r(.9,1.35),seed:r(),col:[.52,.47,.4],t:.19});
    const o=onT(a,h,1.1);if(abs(Math.atan2(sin(a-front),cos(a-front)))<1.2)addLamp(V(o[0],o[1]+1,o[2]),{i:1.7,r:7,map:0});
    // window box full of blossom
    if(r()<.7){const bx=MT(...onT(a,h-.42,.32),0,a,0);A.add('timber',wbox(w+.35,.28,.42),bx,[.24,.14,.08]);const c=V().setFromMatrixPosition(bx);for(let i=0;i<22;i++){const q=V(r.s(w/2+.1),.34+r.s(.14),r.s(.18)).applyMatrix4(bx);S.add(VEG.cards[r()<.5?3:r.i(2)],MATS.blossom,cardM(r,q,V(sin(a),.5,cos(a)),r.r(.24,.4),3.1,.3),[1,1,1])}}}
  // the door
  {const[px,py,pz]=onT(doorA,0,.02),M=MT(px,py+.25,pz,0,doorA,0),out=arch(2.2,3.6,'point'),sh=new THREE.Shape(out.map(q=>new THREE.Vector2(...q)));A.add('timber',fromBuf(new THREE.ExtrudeGeometry(sh,{depth:.12,bevelEnabled:false})),M.clone(),[.2,.11,.055]);
    for(let k=1;k<out.length;k++){const a=out[k],b=out[(k+1)%out.length],dx=b[0]-a[0],dy=b[1]-a[1];A.add('trim',wbox(hypot(dx,dy)+.16,.42,.55),M.clone().multiply(MT((a[0]+b[0])/2,(a[1]+b[1])/2,.06,0,0,Math.atan2(dy,dx))).multiply(MT(0,-.34,0)),[.52,.47,.4])}
    for(const Y of[.7,2.2])A.add('iron',wbox(1.7,.11,.05),M.clone().multiply(MT(-.1,Y,.14)),[.03,.028,.025]);A.add('gold',ball,M.clone().multiply(MT(.6,1.5,.18,0,0,0,.08)),[.5,.35,.12]);
    for(let k=0;k<4;k++)A.add('trim',wbox(3.6-k*.3,.22,1),MT(x+sin(doorA)*(8.6-k*.55),y+.22*(3-k)-.5,z+cos(doorA)*(8.6-k*.55),0,doorA,0),[.44,.42,.38]);
    for(const s of[-1,1]){const q=V(s*2,3.3,.8).applyMatrix4(M);A.add('iron',wbox(.07,.07,.8),M.clone().multiply(MT(s*2,3.62,.35)),[.04,.035,.03]);const lp=lantern(A,MT(q.x,q.y,q.z,0,doorA,0),1.2);addLamp(lp,{i:3.6,r:12});addHalo(lp,1.1,[1,.55,.2],.55)}}
  // the living quarters on top: jettied timber storey with its own windows
  const top=y+29.6,HR=7.1;
  A.add('trim',prism(16,6,6.7,.8,false),MT(x,top-1.2,z),[.46,.42,.37]);
  for(let k=0;k<16;k++){const a=(k+.5)/16*TAU;A.add('timber',wbox(.28,.3,2.6),MT(x+sin(a)*5.9,top-1.5,z+cos(a)*5.9,.62,a,0),[.2,.12,.07])}
  A.add('timber',prism(16,HR+.15,HR+.15,.5),MT(x,top-.45,z),[.2,.12,.07]);A.add('plaster',prism(16,HR-.25,HR-.25,6.4,false),MT(x,top,z),[.55,.45,.3]);
  for(let k=0;k<16;k++){const a=(k)/16*TAU,m=(k+.5)/16*TAU,ap=HR*cos(PI/16)-.22,L=2*HR*sin(PI/16);
    A.add('timber',wbox(.3,6.4,.28),MT(x+sin(a-PI/16)*(HR-.2),top,z+cos(a-PI/16)*(HR-.2),0,a-PI/16,0),[.2,.12,.07]);
    for(const hh of[1.15,5.2])A.add('timber',wbox(L,.22,.14),MT(x+sin(a)*ap,top+hh,z+cos(a)*ap,0,a,0),[.2,.12,.07]);
    if(k%2===0)addWindow(A,MT(x+sin(a)*(ap+.03),top+1.7,z+cos(a)*(ap+.03),0,a,0),1.5,2.9,{arch:'round',lit:r.r(.8,1.3),seed:r(),frame:'timber',col:[.22,.13,.07],t:.14});
    else{const dg=hypot(L,4);A.add('timber',wbox(dg,.17,.1),MT(x+sin(a)*ap,top+1.3,z+cos(a)*ap,0,a,0).multiply(MT(0,2,0,0,0,(k%4===1?1:-1)*Math.atan2(4,L))),[.2,.12,.07])}}
  // little gallery under the windows
  A.add('timber',prism(16,8,8,.22),MT(x,top+.3,z),[.22,.13,.07]);for(let k=0;k<64;k++){const a=k/64*TAU;A.add('timber',wbox(.1,1.1,.1),MT(x+sin(a)*7.85,top+.5,z+cos(a)*7.85,0,a,0),[.24,.14,.08])}
  for(let k=0;k<32;k++){const a=(k+.5)/32*TAU;A.add('timber',wbox(1.6,.14,.16),MT(x+sin(a)*7.82,top+1.58,z+cos(a)*7.82,0,a,0),[.26,.16,.09])}
  for(let k=0;k<4;k++){const a=front+(k-1.5)*.7,lp=V(x+sin(a)*7.7,top+4.2,z+cos(a)*7.7);addLamp(lp,{i:2.2,r:11,map:0})}
  // the cone of shingles
  A.add('timber',prism(32,8.5,8.5,.4),MT(x,top+6.2,z),[.18,.11,.06]);
  A.add('roof',spire(32,9.1,19,.2),MT(x,top+6.5,z),[.1,.085,.125]);
  for(let k=0;k<3;k++){const a=front+(k-1)*1.15,R=6.1,gy=top+9.4;const M=MT(x+sin(a)*R,gy,z+cos(a)*R,0,a,0);A.add('plaster',wbox(2.2,2.3,2.4),M,[.55,.45,.3]);A.add('roof',gable(3,2.3,1.7,.3,.14),M.clone().multiply(MT(0,2.3,0,0,PI/2,0)),[.1,.085,.125]);A.add('plaster',gableTri(2.3,1.7),M.clone().multiply(MT(0,2.3,1.2,0,-PI/2,0)),[.55,.45,.3]);addWindow(A,M.clone().multiply(MT(0,.35,1.22)),1.1,1.7,{arch:'round',lit:1.15,seed:r(),frame:'timber',col:[.22,.13,.07]})}
  finial(A,x,top+25.3,z,4);
  {const a=front+2.2,cx=x+sin(a)*6,cz=z+cos(a)*6;A.add('hstone',wbox(1.3,9,1.3),MT(cx,top+5.5,cz,0,a,0),[.34,.3,.27]);A.add('trim',wbox(1.7,.3,1.7),MT(cx,top+14.5,cz,0,a,0),[.4,.38,.35])}
  // ivy climbs, thick at the foot and winding up to the eaves
  for(let i=0;i<9000;i++){const a=r()*TAU,hh=pow(r(),1.35)*36;const R=hh<29.6?RT(hh):hh<30.5?8:7.1;const m=fbm3(sin(a)*R*.22,hh*.13,cos(a)*R*.22,4)+sin(a*3+hh*.23)*.12-hh*.006;if(m<.03)continue;if(hh<29&&hole(a,hh,.45))continue;if(hh>30.6&&r()<.8)continue;
    const off=.14+r()*.3+m*.7,p=V(x+sin(a)*(R+off),y+hh,z+cos(a)*(R+off)),N=V(sin(a),.1,cos(a));S.add(VEG.cards[r.i(4)],MATS.ivy,cardM(r,p,N,r.r(.55,1)),tone3(r,.3,.14),false);if(r()<.035&&m>.12)S.add(VEG.cards[r.i(3)],MATS.blossom,cardM(r,p.addScaledVector(N,.25),N,r.r(.35,.6),3.1,.35),[1,1,1])}
  for(let k=0;k<5;k++){let a=r()*TAU;const pts=[];for(let h=0;h<28;h+=1.6){a+=r.s(.14);pts.push(V(x+sin(a)*(RT(h)+.12),y+h,z+cos(a)*(RT(h)+.12)))}A.add('bark',tube(pts,t=>.2*(1-t*.8),6,{tile:1.25}),M0,[.6,.55,.5])}
  // flower field, stone walk and old trees about it
  const gate=FPATH[FPATH.length-1],walk=[[gate[0],gate[1]],[x+sin(front)*11,z+cos(front)*11],[x+sin(front)*9,z+cos(front)*9]];splatLine(walk,1.5,0,.5);splatLine(walk,2.6,1,1);
  // the approach the last viewpoint looks along: a winding stone way through flowers
  const way=[[-231,-224],[-240,-238],[-251,-246],[-253,-260],[gate[0],gate[1]]];splatLine(way,1.6,0,.6);splatLine(way,2.8,1,1);
  for(let i=0;i<1500;i++){const k=r.i(way.length-1),t=r(),[ax,az]=way[k],[bx,bz]=way[k+1],L=hypot(bx-ax,bz-az),off=(r()<.5?-1:1)*(2+pow(r(),1.4)*11),px=mix(ax,bx,t)-(bz-az)/L*off,pz=mix(az,bz,t)+(bx-ax)/L*off;if(segDist(px,pz,way)<1.9||!onLand(px,pz,1))continue;const q=r();
    if(q<.34){putFlowers(S,r,px,pz,.8,7,r.i(4));putTuft(S,r,px,pz,r.r(.4,.9))}else if(q<.66)putTuft(S,r,px,pz,r.r(.5,1.1));else if(q<.8)putFern(S,r,px,pz,r.r(.6,1.3));else if(q<.9)roseBush(S,r,px,pz,r.r(.6,1.1),r()<.5?[.8,.76,.7]:[.7,.3,.4],6);else putRock(S,r,px,pz,r.r(.25,.9))}
  for(let i=0;i<40;i++){const k=r.i(way.length-1),t=r(),[ax,az]=way[k],[bx,bz]=way[k+1],L=hypot(bx-ax,bz-az),off=(r()<.5?-1:1)*r.r(2,7);glowPlant(S,r,mix(ax,bx,t)-(bz-az)/L*off,mix(az,bz,t)+(bx-ax)/L*off,r.r(.7,1.2),r()<.5)}
  for(const[k,s]of[[0,1],[1,-1],[2,1],[3,-1],[4,1]]){const[px,pz]=way[k],lx=px+s*2.6,lz=pz-s*1.2;A.add('timber',prism(6,.1,.08,1.7),MT(lx,H(lx,lz)-.1,lz),[.16,.1,.06]);const lp=lantern(A,MT(lx,H(lx,lz)+1.95,lz),1.1);addLamp(lp,{i:3.4,r:12});addHalo(lp,1.1,[1,.55,.2],.55)}
  for(let i=0;i<1500;i++){const a=r()*TAU,R=r.r(7.6,30),px=x+sin(a)*R,pz=z+cos(a)*R;if(segDist(px,pz,walk)<2.1||!onLand(px,pz,1))continue;const q=r();if(q<.45){putFlowers(S,r,px,pz,.8,6,r.i(4));putTuft(S,r,px,pz,r.r(.4,.9))}else if(q<.75)putTuft(S,r,px,pz,r.r(.5,1.2));else if(q<.86)putFern(S,r,px,pz,r.r(.7,1.5));else if(q<.95&&R<13)roseBush(S,r,px,pz,r.r(.7,1.3),r()<.5?[.8,.76,.7]:[.7,.3,.4],7);else putRock(S,r,px,pz,r.r(.3,1.1))}
  for(let i=0;i<30;i++){const t=r(),px=mix(walk[0][0],walk[2][0],t)+r.s(2.6),pz=mix(walk[0][1],walk[2][1],t)+r.s(2.6);if(segDist(px,pz,walk)>1.7)glowPlant(S,r,px,pz,r.r(.7,1.1),r()<.5)}
  for(let i=0;i<240;i++){const a=r()*TAU,R=r.r(27,62),px=x+sin(a)*R,pz=z+cos(a)*R;const d=Math.atan2(sin(a-front),cos(a-front));if((abs(d)<.5&&R<70)||!onLand(px,pz,2)||segDist(px,pz,FPATH)<6)continue;putTree(S,r,px,pz,r.r(.9,1.75),{q:R<40?3:2,pine:r()<.45})}
  S.flush();A.finish();return A}
