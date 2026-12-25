/* ---------- forest ---------- */
// conifer: whorls of drooping needle sprays; height HT
function genFir(seed,HT,q=1,o={}){const r=RNG(seed),B=new Bag(),L=new Bag(),I=new THREE.Matrix4(),rad=HT*.017;
  B.add(tube([V(0,-.6,0),V(HT*.004,HT*.35,0),V(-HT*.003,HT*.7,HT*.003),V(0,HT,0)],t=>rad*(1-t*.9),q?9:5,{tile:1.6,disp:q?(t,l)=>rad*.5*exp(-l*.9):null}),I,[.7,.6,.55]);
  const rows=o.rows||(q?30:17),base=o.base??.22;for(let j=0;j<rows;j++){const t=(j+r()*.6)/rows,y=HT*mix(base,.98,t),R=HT*mix(o.spread??.17,.025,pow(t,.9))*r.r(.65,1.2),n=floor(mix(q?7:5,q?5:4,t));const a0=r()*TAU;
    for(let i=0;i<n;i++){const a=a0+i/n*TAU+r.s(.45),el=mix(-.22,.45,t)+r.s(.16);const d=V(cos(a)*cos(el),sin(el),sin(a)*cos(el));const p=V(0,y+r.s(HT*.012),0);const sd=V(-sin(a),r.s(.45),cos(a)).normalize(),w=R*(q?.34:.45);const ao=mix(.55,1.05,t)*r.r(.75,1.25),b0=L.p.length/3;
      for(let k=0;k<3;k++)for(const s of[-1,1]){const u=k/2,qv=p.clone().addScaledVector(d,R*u).addScaledVector(sd,s*w);qv.y-=u*u*R*.3+abs(s)*.07*R;L.p.push(qv.x,qv.y,qv.z);const nn=V(cos(a)*.75*u+sd.x*s*.3,.6,sin(a)*.75*u+sd.z*s*.3).normalize();L.n.push(nn.x,nn.y,nn.z);L.u.push(s*.5+.5,u);const c=ao*mix(.4,1.15,u);L.c.push(c,c,c);L.x.push(u*.6)}
      L.i.push(b0,b0+1,b0+2,b0+1,b0+3,b0+2,b0+2,b0+3,b0+4,b0+3,b0+5,b0+4)}}
  return{bark:B.geo(),leaf:rawGeo(L)}}
const withSway=(t)=>{t.leaf.setAttribute('sw',t.leaf.attributes.sw||new THREE.Float32BufferAttribute(new Float32Array(t.leaf.attributes.position.count),1));return t};
function addTree(tree,x,z,s,barkMat,leafMat,o={}){const y=o.y??H(x,z)-.1;
  const b=new THREE.Mesh(tree.bark,barkMat),l=new THREE.Mesh(tree.leaf,leafMat);for(const m of[b,l]){m.position.set(x,y,z);m.rotation.y=o.ry||0;m.scale.setScalar(s);m.receiveShadow=true;m.castShadow=o.cast!==false;scene.add(m)}return[b,l]}
/* a tree grown from a given leaf size/count, with the leaf sway attribute attached */
function broad(seed,o){const r=RNG(seed);const t=genTree(seed,o);return t}
function buildForest(){const r=RNG(1357);
  /* slender pale-barked trees framing the tower */
  const birch=[0,1,2].map(i=>genTree(800+i*11,{q:2,h:22,r:.2,cards:760,card:.78,nl:13,sub:5,crown:.4,seg:14,sp:.46}));
  for(const[i,u,vTop,d,lean]of[[0,398,110,74,.05],[1,736,390,76,-.02],[2,968,420,72,.01],[1,185,200,92,.03],[2,268,420,104,-.03],[0,645,620,112,.02],[1,880,420,118,.02]]){
    const p=at(u,VH,d),gy=H(p.x,p.z),top=at(u,vTop,d).y,s=(top-gy)/22;const[b,l]=addTree(birch[i],p.x,p.z,s,MATS.birchBarkT,MATS.birchT,{ry:r()*TAU});b.rotation.z=l.rotation.z=lean}
  /* the tall russet pine at right, bare below, with dead stubs */
  {const d=45,a=at(955,1420,d),m1=at(915,800,d),b=at(884,-60,d);const I=new THREE.Matrix4(),B=new Bag();
    B.add(tube(curve([a,at(940,1100,d),m1,at(897,380,d),b,at(880,-300,d)],40),t=>.52*(1-t*.62),16,{tile:1.6,disp:(t,l)=>.06*n3(cos(t)*3,l*.7,sin(t)*3)+.35*exp(-l*1.1)}),I,[1.25,.78,.52]);
    for(const[u,v,du,dv,rad]of[[898,330,-60,35,.09],[890,190,-120,-30,.11],[893,250,55,-45,.07],[900,520,-48,-20,.08],[908,720,-40,25,.09],[915,860,34,-18,.07],[928,1010,-30,8,.11],[935,1160,28,-10,.09],[946,1230,24,6,.1],[886,80,-90,-70,.09]]){
      const p0=at(u,v,d),p1=at(u+du*.55,v+dv*.3,d+r.s(.6)),p2=at(u+du,v+dv,d+r.s(1));B.add(tube([p0,p1,p2],t=>rad*(1-t*.75),6,{tile:1}),I,[1,.66,.46])}
    // fine dead twigs against the sky
    for(let i=0;i<34;i++){const u=r.r(660,880),v=r.r(60,250);const t=(880-u)/220;const p0=at(890-t*120+r.s(30),160-t*40+r.s(50),d);const p1=p0.clone().add(V(-r.r(.3,1.2),r.s(.7),r.s(.4)));B.add(tube([p0,p0.clone().lerp(p1,.5).add(V(0,r.s(.25),0)),p1],t=>.035*(1-t*.8),3,{tile:1}),I,[.6,.45,.36])}
    const m=new THREE.Mesh(B.geo(),MATS.barkP);m.castShadow=m.receiveShadow=true;scene.add(m)}
  /* big dark firs on the left, young firs and pines around */
  const fir=[0,1,2].map(i=>genFir(900+i*7,30,1,{rows:40,spread:.18,base:.2+i*.06}));
  for(const[i,u,vTop,d]of[[0,30,330,56],[1,120,430,66],[2,215,300,80],[0,-95,200,62],[1,60,620,49],[2,-40,540,44],[1,290,700,96],[0,-200,380,70],[2,1085,520,62],[0,1150,260,78],[1,1030,650,90],[2,1250,420,68],[0,-330,260,88],[1,1350,200,95]]){
    const p=at(u,VH,d),gy=H(p.x,p.z),s=(at(u,vTop,d).y-gy)/30;const[b,l]=addTree(fir[i],p.x,p.z,s,MATS.barkT,MATS.pineT,{ry:r()*TAU});}
  // young firs
  for(const[i,u,vTop,d]of[[0,845,1085,80],[1,790,1180,88],[2,300,1010,86],[1,715,1160,100],[0,215,1120,62],[2,1010,1090,66]]){const p=at(u,VH,d),gy=H(p.x,p.z),s=(at(u,vTop,d).y-gy)/30;addTree(fir[i],p.x,p.z,s,MATS.barkT,MATS.pineT,{ry:r()*TAU})}
  // bare russet trunks deep in the wood, with a few dead stubs
  for(const[u,d,rad]of[[245,88,.34],[322,104,.3],[20,70,.4],[190,120,.36],[632,135,.4]]){const p=at(u,VH,d),y=H(p.x,p.z),B=new Bag(),I=new THREE.Matrix4(),lean=r.s(1.6),top=r.r(24,34);
    B.add(tube([V(0,-1,0),V(lean*.3,top*.45,0),V(lean,top,0)],t=>rad*(1-t*.7),9,{tile:1.6}),I,[.72,.52,.42]);
    for(let i=0;i<6;i++){const t=r.r(.35,.95),a=r()*TAU,q=V(lean*t,top*t,0);B.add(tube([q,q.clone().add(V(cos(a)*1.1,r.r(0,.6),sin(a)*1.1)),q.clone().add(V(cos(a)*2.1,r.r(.2,1.4),sin(a)*2.1))],v=>.1*(1-v*.8),4,{tile:1}),I,[.6,.46,.38])}
    const m=new THREE.Mesh(B.geo(),MATS.barkT);m.position.set(p.x,y,p.z);m.receiveShadow=m.castShadow=true;scene.add(m)}
  /* broadleaf masses */
  MATS.pine.color.setRGB(1.7,1.55,.9);
  const mid=[0,1,2,3].map(i=>genTree(600+i*7,{q:1,h:[13,16,12,15][i],r:[.36,.44,.3,.4][i],cards:430,card:1.85,crown:.28,nl:8,sub:5}));
  const far=[0,1,2].map(i=>genTree(700+i*7,{q:0,h:[13,15,12][i],r:[.36,.4,.32][i],cards:120,card:3.4,crown:.24,nl:6})),dlists=[[],[],[]];
  const lists=mid.map(()=>[]),flists=[[],[],[]],farFir=[genFir(951,22,0),genFir(952,26,0,{spread:.15}),genFir(953,18,0,{spread:.21})];
  const pts=[];const free=(x,z,g)=>pts.every(p=>(p[0]-x)**2+(p[1]-z)**2>g*g);
  const put=(x,d,s,c,fir_)=>{const z=-d,y=H(x,z)-.2,m=MT(x,y,z,r.s(.05),r()*TAU,r.s(.05),s);if(fir_)flists[r.i(3)].push({m,c});else if(d>125)dlists[r.i(3)].push({m,c});else lists[r.i(4)].push({m,c})};
  const green=()=>{const k=r.r(.7,1.25);const w=r();return w<.36?[k*2.2,k*1.7,k*.5]:w<.7?[k*1.3,k*1.22,k*.7]:[k*.75,k*.85,k*.75]};
  // hand-placed mid-distance crowns that catch the light
  for(const[u,v,d,s]of[[650,900,100,1.15],[600,1150,88,.75],[790,1010,105,.9],[260,520,118,1.5],[310,1180,80,.7],[870,1210,70,.6],[125,1180,72,.75],[700,600,150,1.6],[850,640,135,1.5]]){const p=at(u,VH,d),gy=H(p.x,p.z),h=at(u,v,d).y-gy;put(p.x,d,h/14,[2,1.75,.55],false);pts.push([p.x,-d])}
  // the deep forest, lower behind the tower so that sky stays open
  const N=isTouch?900:1300;
  for(let i=0,n=0;i<N*5&&n<N;i++){const d=sqrt(r.r(68**2,330**2)),x=r.r(-.72,.72)*d;if(!free(x,-d,4.6))continue;
    const u=CX0+F0*x/d;if(u>800&&u<900&&d<118&&d>100)continue;
    const isF=r()<(x<0?.66:.42);let s=r.r(.7,1.35);
    const vmin=tab([[-400,250],[150,480],[300,780],[500,900],[700,850],[900,760],[1100,420],[1500,300]],u)+r.s(120);
    const h=(isF?22:14)*s,topMax=HC+(VH-vmin)*d/F0-H(x,-d);if(h>topMax)s*=max(.45,topMax/h);
    pts.push([x,-d]);put(x,d,s,green(),isF);n++}
  // nearer trees off to the sides for wide screens
  for(let i=0;i<150;i++){const d=r.r(22,75),side=r()<.5?-1:1,x=side*(d*r.r(.36,1.0)+r.r(1,7));if(!free(x,-d,4)||!onLand(x,d,1.5)||abs(x)<12)continue;pts.push([x,-d]);put(x,d,r.r(.75,1.3),green(),r()<.5)}
  // the painted view only needed a wedge of forest; close the circle for every other side
  {const q=RNG(2468),tint=()=>{const k=q.r(.7,1.25),w=q();return w<.34?[k*2.1,k*1.65,k*.5]:w<.7?[k*1.3,k*1.22,k*.7]:[k*.75,k*.85,k*.75]};
   const ring=(r0,r1,n,gap,keep)=>{for(let i=0,got=0;i<n*6&&got<n;i++){const rr=sqrt(q.r(r0*r0,r1*r1)),a=q()*TAU,x=AX+sin(a)*rr,z=AZ+cos(a)*rr,d=-z;
       if(keep&&!keep(a,x,d))continue;if(!free(x,z,gap)||!onLand(x,d,1.5))continue;pts.push([x,z]);got++;
       const isF=q()<.55,m=MT(x,H(x,z)-.25,z,q.s(.05),q()*TAU,q.s(.05),q.r(.62,1.2)),c=tint();
       if(isF)flists[q.i(3)].push({m,c});else if(rr>104)dlists[q.i(3)].push({m,c});else lists[q.i(4)].push({m,c})}};
   const outside=(a,x,d)=>d<10||abs(x)>d*.5;   // keep the sky the painting left open
   ring(34,70,isTouch?60:80,6.5,(a,x,d)=>cos(a)<.25&&outside(a,x,d));
   ring(73,118,isTouch?260:340,5.2,(a,x,d)=>d<66||abs(x)>d*.72);
   ring(118,235,isTouch?650:950,5,(a,x,d)=>d<66||abs(x)>d*.72);
   // a few tall trees to give the other sides their own foreground
   for(const[a,rr,h,i]of[[96,31,26,0],[128,40,30,1],[158,27,23,2],[196,36,28,0],[232,29,24,1],[262,44,30,2],[300,37,27,0],[178,52,31,1],[76,55,29,2],[215,74,30,0],[145,78,27,2],[282,76,29,1]]){
     const x=AX+sin(a*D2R)*rr,z=AZ+cos(a*D2R)*rr;addTree(fir[i],x,z,h/30,MATS.barkT,MATS.pineT,{ry:q()*TAU});pts.push([x,z])}
   for(const[a,rr,h,i]of[[112,17,20,0],[205,15,23,1],[248,19,19,2]]){const x=AX+sin(a*D2R)*rr,z=AZ+cos(a*D2R)*rr;addTree(birch[i],x,z,h/22,MATS.birchBarkT,MATS.birchT,{ry:q()*TAU});pts.push([x,z])}
   // crown for the russet pine, which the eye can now climb to
   {const top=at(880,-300,45),l=[];for(let i=0;i<150;i++){const t=q(),a=q()*TAU,w=(1-t)*3.6+.5;const p=V(top.x+cos(a)*w*sqrt(q()),top.y-5+t*8,top.z+sin(a)*w*sqrt(q()));const k=q.r(.7,1.2);l.push({m:cardM(q,p,V(cos(a),.7,sin(a)).normalize(),q.r(1,1.7),3.1,.4),c:[k*1.4,k*1.2,k*.5]})}instances(sprayGeo(0),MATS.frameP,l)}}
  mid.forEach((t,i)=>{instances(t.bark,MATS.barkT,lists[i].map(o=>({m:o.m})));instances(t.leaf,MATS.twigT,lists[i],false)});
  far.forEach((t,i)=>{instances(t.bark,MATS.barkT,dlists[i].map(o=>({m:o.m})));instances(t.leaf,MATS.twigT,dlists[i])});
  farFir.forEach((t,i)=>{instances(t.bark,MATS.barkT,flists[i].map(o=>({m:o.m})));instances(t.leaf,MATS.pineT,flists[i])});
  buildBoughs()}

/* ---------- near branches that frame the picture ---------- */
function sprayGeo(half){const b=new Bag();const p=[],n=[],u=[],c=[],sw=[],idx=[];for(let j=0;j<=3;j++)for(let i=0;i<=2;i++){const a=i/2,t=j/3,x=(a-.5)*(1),y=t-.5;p.push(x,y,sin(t*PI)*.14-abs(x)*.1);const nn=V(x*.6,.2,1).normalize();n.push(nn.x,nn.y,nn.z);u.push((half+a)*.5,t);const k=.75+t*.35;c.push(k,k,k);sw.push(t)}
  for(let j=0;j<3;j++)for(let i=0;i<2;i++){const a=j*3+i;idx.push(a,a+1,a+3,a+1,a+4,a+3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('sw',new THREE.Float32BufferAttribute(sw,1));g.setIndex(idx);g.computeBoundingSphere();return g}
function buildBoughs(){const r=RNG(7777),lists=[[],[]],B=new Bag(),I=new THREE.Matrix4();
  /* cluster: centre (u,v) in painting px, radii, depth, count, colour; limb from (u0,v0) */
  const cl=(u,v,ru,rv,d,n,col,size,from)=>{const c=at(u,v,d);if(from){const a=at(from[0],from[1],d+1),m=a.clone().lerp(c,.55).add(V(0,.5,0));B.add(tube(curve([a,m,c],12),t=>.14*(1-t*.75),6,{tile:1.2}),I,[.5,.4,.32])}
    for(let i=0;i<n;i++){const q=sqrt(r()),a=r()*TAU;const p=at(u+cos(a)*q*ru,v+sin(a)*q*rv,d+r.s(1.6));
      if(from&&i%9===0)B.add(tube([c.clone().lerp(p,.15),c.clone().lerp(p,.6).add(V(0,.15,0)),p],t=>.035*(1-t*.8),3,{tile:1}),I,[.45,.36,.28]);
      const nn=V(r.s(.7),r.r(.1,1),r.r(.2,1)).normalize();const k=r.r(.7,1.25);lists[r.i(2)].push({m:cardM(r,p,nn,size*r.r(.7,1.25),3.1,.4),c:[col[0]*k,col[1]*k,col[2]*k]})}};
  const SUNNY=[1.9,1.65,.45],DEEP=[.45,.55,.32],OLIVE=[1.05,1.05,.45];
  // upper left: a sunlit broad bough
  cl(40,60,150,110,19,90,DEEP,1.1,[-200,-60]);cl(90,170,135,80,18,80,SUNNY,.9,[-160,150]);cl(190,120,70,55,18.5,34,SUNNY,.8,[20,110]);cl(30,300,95,60,20,44,OLIVE,.85,[-150,300]);
  // the lintel of leaves along the top
  cl(330,-10,150,45,17,70,DEEP,.95,[100,-90]);cl(520,-25,120,45,17.5,46,DEEP,.9,[330,-90]);cl(660,5,70,38,16.5,28,DEEP,.8,[520,-80]);
  // upper right
  cl(960,40,120,110,18,90,DEEP,1.05,[1180,-80]);cl(1010,170,80,75,19,40,DEEP,.95,[1180,120]);
  // the gold-lit spray hanging from the russet pine
  cl(900,500,120,62,43,110,SUNNY,1.35,[915,455]);cl(815,535,62,40,43.5,42,SUNNY,1.15,[900,480]);cl(985,440,75,52,44,46,OLIVE,1.3,[900,430]);
  cl(1015,930,55,75,30,34,DEEP,.9,[1150,900]);cl(10,1180,60,80,32,30,DEEP,1.0,[-140,1150]);
  const g=[sprayGeo(0),sprayGeo(1)];lists.forEach((l,i)=>instances(g[i],MATS.frameF,l,true));
  const m=new THREE.Mesh(B.geo(),MATS.barkF);m.castShadow=true;scene.add(m)}
