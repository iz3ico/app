/* ---------- ivy and blossom: grown over the surfaces, guided by the painted masses ---------- */
// regions in painting pixels [density, polygon]
const IVY=[
  [1.0,[[372,1345],[388,1190],[424,1055],[438,960],[456,880],[478,905],[470,1050],[462,1140],[505,1220],[535,1300],[548,1370],[372,1370]]],
  [.9,[[436,975],[434,820],[446,690],[460,632],[500,628],[474,760],[464,880],[462,975]]],
  [.72,[[444,625],[572,622],[584,700],[566,770],[548,838],[522,872],[506,836],[490,888],[468,864],[458,780],[448,718]]],
  [.85,[[546,765],[584,680],[578,850],[584,950],[590,1050],[598,1105],[562,1105],[556,1010],[538,935],[556,855]]],
  [.9,[[505,1135],[592,1085],[610,1140],[555,1200],[542,1265],[500,1265],[492,1190]]],
  [.55,[[478,880],[505,860],[502,990],[486,1050],[470,1000]]]];
const inPoly=(x,y,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[a,b]=P[i],[d,e]=P[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
function onScreenTower(u,v){const dx=(u-CX0)/F0,dy=-(v-VH)/F0;let lo=55,prev=null;
  for(let d=56;d<=66;d+=.05){const x=dx*d,y=HC+dy*d,z=-d;if(hypot(x-AX,z-AZ)<=RT(y)+.06)return{phi:atan2(x-AX,z-AZ),y}}return null}
const LEAVES=[],BLOOMS=[[],[],[],[]],VINES=new Bag();
function leafGeo(cell,cols=2){const p=[],n=[],u=[],c=[],sw=[],idx=[];for(let j=0;j<=2;j++)for(let i=0;i<=2;i++){const a=i/2,b=j/2,x=a-.5,y=b-.5;const z=.16*(1-4*x*x)*.6+(1-b)*.08-y*y*.14;p.push(x,y,z);
    const nn=V(x*.9,y*.5,1).normalize();n.push(nn.x,nn.y,nn.z);u.push((cell%cols+a)/cols,(1-(cell>>1)+b)/2);const k=.82+.3*b;c.push(k,k,k);sw.push(.25+(1-b)*.9)}
  for(let j=0;j<2;j++)for(let i=0;i<2;i++){const a=j*3+i;idx.push(a,a+1,a+3,a+1,a+4,a+3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('sw',new THREE.Float32BufferAttribute(sw,1));g.setIndex(idx);g.computeBoundingSphere();return g}
const _Z=V(0,0,1),_Y=V(0,1,0);
// card facing `n`, rolled so that it hangs tip-down
function cardM(r,pos,n,size,roll=.7,tiltJit=.5){const nn=n.clone().add(V(r.s(tiltJit),r.s(tiltJit)+.15,r.s(tiltJit))).normalize();let up=_Y.clone().addScaledVector(nn,-nn.y).normalize();if(!isFinite(up.x)||up.lengthSq()<.1)up=V(1,0,0);
  const x=up.clone().cross(nn).normalize();const a=r.s(roll);const X=x.clone().multiplyScalar(cos(a)).addScaledVector(up,sin(a)),Y=up.clone().multiplyScalar(cos(a)).addScaledVector(x,-sin(a));
  return new THREE.Matrix4().makeBasis(X,Y,nn).scale(V(size,size,size)).setPosition(pos)}
function addLeaf(r,pos,n,size,shade=1,cell){const k=shade*(.72+r()*.55),warm=r();
  LEAVES.push({m:cardM(r,pos,n,size),c:[k*(warm>.82?1.45:1),k*(warm>.82?1.22:1),k*(warm<.2?1.25:.9)],cell:cell??r.i(4)})}
function addBloom(r,pos,n,size,kind){const k=.85+r()*.3;BLOOMS[kind].push({m:cardM(r,pos,n,size,3.1,.35),c:[k,k,k]})}
const radial=phi=>V(sin(phi),0,cos(phi));
function vine(r,phi,y,dirPhi,len,thick,mask,depth=0){const pts=[];let a=dirPhi;const step=.3;
  for(let i=0;i<len;i++){const R=RT(y);const off=.05+r()*.05;const p=onT(phi,y,off);if(y>25.7||y<2.8)break;
    if(mask){const[u,v]=toPx(p);const front=cos(phi)>-.1;if(front&&!mask(u,v)&&i>2&&r()<.6)break}
    pts.push(p);a=clamp(a*.82+r.s(.55),-1.5,1.5);phi+=sin(a)*step/R;y+=cos(a)*step*(r()<.06?-.6:1);
    if(inOpening(phi,y,.12))break;
    const nl=radial(phi);const nLeaf=mask?2:(y<8||r()<.35?2:1);for(let q=0;q<nLeaf;q++)addLeaf(r,onT(phi+r.s(.22)/R,y+r.s(.22),.08+r()*.12),nl,r.r(.22,.42)*(depth?0.85:1),mix(.8,1.15,r()));
    if(r()<.01)addBloom(r,onT(phi+r.s(.2)/R,y+r.s(.2),.3),nl,r.r(.22,.36),r()<.6?0:1);
    if(depth<2&&i>2&&r()<.065)vine(r,phi,y,a+(r()<.5?-1:1)*r.r(.7,1.3),floor(len*.45),thick*.6,mask,depth+1)}
  if(pts.length>2)VINES.add(tube(pts,t=>thick*(1-t*.8),4,{tile:.6}),new THREE.Matrix4(),[.34,.25,.17])}
function buildIvy(){const r=RNG(2024);
  // dense clumped mats inside the painted regions
  for(const[dens,P]of IVY){let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(const[u,v]of P){u0=min(u0,u);u1=max(u1,u);v0=min(v0,v);v1=max(v1,v)}
    const n=floor((u1-u0)*(v1-v0)*.12*dens);
    for(let i=0;i<n;i++){const u=r.r(u0,u1)+r.s(5),v=r.r(v0,v1)+r.s(5);if(!inPoly(u,v,P))continue;const h=onScreenTower(u,v);if(!h)continue;
      const clump=fbm3(h.phi*RT(h.y)*.9,h.y*.9,7,3);if(clump<-.02&&r()<.92)continue;if(inOpening(h.phi,h.y,.16))continue;
      const th=max(0,clump)*.75;const off=.08+r()*.22+th*(.4+r()*.6);const nl=radial(h.phi);
      addLeaf(r,onT(h.phi,h.y,off),nl,r.r(.3,.55),clamp(.55+off*1.1,.5,1.18));
      const fl=fbm3(h.phi*RT(h.y)*.55+9,h.y*.55,2,3);if(fl>.12&&r()<.09)addBloom(r,onT(h.phi,h.y,off+.12),nl,r.r(.18,.32),fl>.2?0:1)}
    // woody runners through each mass
    for(let i=0;i<n/260;i++){const u=r.r(u0,u1),v=mix(v1,v0,r()*r());if(!inPoly(u,v,P))continue;const h=onScreenTower(u,v);if(h)vine(r,h.phi,h.y,r.s(.8),r.i(14)+10,.07,(a,b)=>inPoly(a,b,P))}}
  // the sides and back, unseen in the painting: the same clumped mats, thinning with height
  {const q=RNG(3030);for(let i=0;i<26000;i++){const phi=q.r(78,282)*D2R,y=q.r(2.6,26),R=RT(y);
      const c=fbm3(cos(phi)*R*.55+4,y*.2,sin(phi)*R*.55,3)+(y<9?(9-y)*.02:0)-(y>17?.05:0);if(c<.02||inOpening(phi,y,.16))continue;
      const th=min(.3,c)*.75,off=.08+q()*.2+th*(.4+q()*.6),nl=radial(phi);addLeaf(q,onT(phi,y,off),nl,q.r(.3,.55),clamp(.6+off*1.1,.55,1.18));
      if(c>.1&&q()<.05)addBloom(q,onT(phi,y,off+.12),nl,q.r(.18,.32),q()<.6?0:q()<.5?1:2)}
    for(let i=0;i<16;i++)vine(q,q.r(80,280)*D2R,q.r(3,17),q.s(.8),q.i(16)+12,.07,null)}
  // old trunks of ivy climbing from the ground, and wandering tendrils all round
  for(const[phi,y,d,l,t]of[[-56,3,.2,48,.18],[-42,3,.0,40,.15],[-72,3,-.1,30,.12],[62,3,-.1,26,.1],[112,3,0,45,.13],[172,3,-.2,40,.12],[-128,3,.2,50,.13],[-92,3,.1,34,.09],[34,14,.6,14,.04],[-46,19,.3,16,.05]])vine(r,phi*D2R,y,d,l,t,null);
  // framing of the windows
  for(const[a,y0,w,h]of SWIN)for(let i=0;i<70;i++){const t=r()*r()<.5?1:0,s=r()<.5?-1:1;let dx,dy;if(r()<.6){dx=s*(w/2+r.r(.2,.55));dy=r.r(-.3,h+.3)}else{const q=r.r(0,PI);dx=cos(q)*(w/2+r.r(.22,.45));dy=h+sin(q)*(w/2+r.r(.22,.45))}
      if(r()<.45)continue;const phi=a*D2R+dx/RT(y0+dy);addLeaf(r,onT(phi,y0+dy,.3+r()*.1),radial(phi),r.r(.22,.4),1)}
  // garlands on the gallery, spilling under the eaves
  const garland=(y,R,amp,n,hang,size)=>{for(let i=0;i<n;i++){const phi=r.s(PI);const m=fbm3(cos(phi)*3+y,sin(phi)*3,y*.7,3);if(m<-.02&&r()<.93)continue;const drop=r()*r()*hang*(1+m*2.5);const rr=R+r()*.16-min(drop,1)*.15;
      const p=V(AX+sin(phi)*rr,TY(y)-drop+r.s(amp),AZ+cos(phi)*rr);addLeaf(r,p,radial(phi),r.r(.7,1.15)*size,clamp(1.05-drop*.15,.6,1.1));if(r()<.05)addBloom(r,p.clone().addScaledVector(radial(phi),.14),radial(phi),r.r(.18,.3),r()<.5?0:1)}};
  garland(30.95,4.55,.14,850,.9,.4);garland(30.15,4.35,.1,90,.6,.34);garland(33.02,4.7,.08,260,.45,.3);
  for(let i=0;i<160;i++){const phi=r.s(PI),y=r.r(27.8,29);if(fbm3(phi*3,y,4,3)<.04)continue;const R=mix(2.62,4.05,pow(clamp((y-27.3)/2.7),1.6))+.14;addLeaf(r,V(AX+sin(phi)*R,TY(y),AZ+cos(phi)*R),radial(phi),r.r(.28,.46),.9)}
  // creepers on the roof
  for(let i=0;i<14;i++){let phi=r.s(PI),y=33.3;for(let j=0;j<floor(r.r(6,24));j++){const R=coneR(y)+.09,nl=radial(phi);for(let q=0;q<3;q++)addLeaf(r,V(AX+sin(phi+r.s(.2)/R)*R,TY(y)+r.s(.14),AZ+cos(phi)*R+r.s(.1)),nl,r.r(.18,.32),.95);y+=.14;phi+=r.s(.2)/max(1,R)}}
  // ivy over the house roofs (left slope of the gable and the low wings)
  const roofIvy=[[[522,1145],[640,1086],[690,1096],[668,1150],[628,1185],[606,1252],[520,1275]],[[320,1262],[520,1250],[660,1268],[668,1300],[520,1318],[320,1330]]];
  for(const q of ROOFPTS){const[u,v]=toPx(q.p);const inside=roofIvy.some(P=>inPoly(u+r.s(9),v+r.s(9),P));const m=fbm3(q.p.x*.8,q.p.y*.8,q.p.z*.8,3);
    if(!(inside&&m>-.16)&&!(m>.3))continue;for(let i=0;i<(inside?4:2);i++){const p=q.p.clone().addScaledVector(q.n,.12+r()*.2+max(0,m)*.3).add(V(r.s(.2),r.s(.15),r.s(.2)));addLeaf(r,p,q.n,r.r(.26,.46),mix(.75,1.15,r()));if(r()<.015)addBloom(r,p.clone().addScaledVector(q.n,.1),q.n,r.r(.18,.3),r()<.5?0:1)}}
}
function flushIvy(){const col=new THREE.Color();
  for(let cell=0;cell<4;cell++){const l=LEAVES.filter(o=>o.cell===cell);if(!l.length)continue;const im=new THREE.InstancedMesh(leafGeo(cell),MATS.ivy,l.length);l.forEach((it,k)=>{im.setMatrixAt(k,it.m);im.setColorAt(k,col.setRGB(...it.c))});im.castShadow=im.receiveShadow=true;im.frustumCulled=false;scene.add(im)}
  BLOOMS.forEach((l,cell)=>{if(!l.length)return;const im=new THREE.InstancedMesh(leafGeo(cell),MATS.flower,l.length);l.forEach((it,k)=>{im.setMatrixAt(k,it.m);im.setColorAt(k,col.setRGB(...it.c))});im.receiveShadow=true;im.frustumCulled=false;scene.add(im)});
  if(VINES.p.length){const m=new THREE.Mesh(VINES.geo(),MATS.wood);m.castShadow=m.receiveShadow=true;scene.add(m)}}
