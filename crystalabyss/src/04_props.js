/* ===================== rock props: stalactites, columns, boulders, arch ===================== */
const RCH=new Map(),SCH=new Map();const smallBag=(x,z)=>chunkOf(SCH,x,z,44,()=>new Bag());
const rockBag=(x,z)=>chunkOf(RCH,x,z,56,()=>new Bag());
/* push deformed geometry with baked light into the rock material */
function pushRock(bag,pos,idx,ao){const nv=pos.length/3,nor=new Float32Array(nv*3);
  for(let t=0;t<idx.length;t+=3){const a=idx[t]*3,b=idx[t+1]*3,c=idx[t+2]*3;_a.set(pos[b]-pos[a],pos[b+1]-pos[a+1],pos[b+2]-pos[a+2]);_b.set(pos[c]-pos[a],pos[c+1]-pos[a+1],pos[c+2]-pos[a+2]);_n.crossVectors(_a,_b);for(const o of[a,b,c]){nor[o]+=_n.x;nor[o+1]+=_n.y;nor[o+2]+=_n.z}}
  const base=bag.count,lit=[];for(let v=0;v<nv;v++){const o=v*3;_n.set(nor[o],nor[o+1],nor[o+2]).normalize();lit.length=0;const d=vertexLight(pos[o],pos[o+1],pos[o+2],_n.x,_n.y,_n.z,lit);
    bag.p.push(pos[o],pos[o+1],pos[o+2]);bag.n.push(_n.x,_n.y,_n.z);bag.c.push(lit[0],lit[1],lit[2],ao?ao(v):.85);bag.x.push(d[0],d[1],d[2],0)}
  for(const i of idx)bag.i.push(base+i)}
/* stalactite / stalagmite: fluted, ringed by dripstone ledges */
function spike(base,dir,len,rad,seed,seg=12){if(dir.y>0&&base.y<40&&climbD(base.x,base.z)<rad+3)return;const r=RNG(seed),bag=seg<10?smallBag(base.x,base.z):rockBag(base.x,base.z),n=seg<10?6:max(7,min(18,Math.round(len*1.2))),pos=[],idx=[],u=dir.clone().normalize();
  const e1=V(1,0,0);if(abs(u.x)>.9)e1.set(0,0,1);e1.sub(u.clone().multiplyScalar(e1.dot(u))).normalize();const e2=u.clone().cross(e1),bx=r.s(.09)*len,bz=r.s(.09)*len,ph=r()*9,fl=3+r.i(5);
  for(let j=0;j<=n;j++){const t=j/n,taper=pow(1-t,r.r(.95,1.15))*.93+.035;const ledge=1+.20*pow(abs(sin(t*len*1.3+ph)),6)+noise(t*len*.55,ph,0)*.45;
    for(let i=0;i<seg;i++){const a=i/seg*TAU,f=1+.19*sin(a*fl+noise(t*3,a,ph)*3)+noise(cos(a)*2+ph,t*len*.4,sin(a)*2)*.5;const q=rad*taper*ledge*f;
      const p=base.clone().addScaledVector(u,(t-.06)*len).addScaledVector(e1,cos(a)*q+bx*t*t).addScaledVector(e2,sin(a)*q+bz*t*t);pos.push(p.x,p.y,p.z)}}
  for(let j=0;j<n;j++)for(let i=0;i<seg;i++){const a=j*seg+i,b=j*seg+(i+1)%seg,c=a+seg,d=b+seg;idx.push(a,b,c,b,d,c)}
  const tip=pos.length/3;const T=base.clone().addScaledVector(u,len*.96).addScaledVector(e1,bx).addScaledVector(e2,bz);pos.push(T.x,T.y,T.z);
  for(let i=0;i<seg;i++)idx.push(n*seg+i,n*seg+(i+1)%seg,tip);
  pushRock(bag,pos,idx,v=>.5+.45*min(1,(v/seg)/(n*.4)));return T}
const BOULD=[];
function makeBoulders(){for(const detail of[1,2,3,4])for(let k=0;k<(detail===4?6:10);k++){const r=RNG(900+detail*31+k),g=new THREE.IcosahedronGeometry(1,detail===4?12:detail===3?6:detail===2?3:1);
  const src=g.attributes.position.array,map=new Map(),pos=[],idx=[];for(let i=0;i<src.length;i+=3){const key=src[i].toFixed(4)+src[i+1].toFixed(4)+src[i+2].toFixed(4);let v=map.get(key);if(v===undefined){v=pos.length/3;map.set(key,v);pos.push(src[i],src[i+1],src[i+2])}idx.push(v)}
  const cuts=[];for(let i=0;i<10;i++){cuts.push([V(r.s(1),r.s(1),r.s(1)).normalize(),r.r(.62,.95)])}const o=r()*50;
  for(let v=0;v<pos.length;v+=3){const p=V(pos[v],pos[v+1],pos[v+2]);for(const[n,d]of cuts){const q=p.dot(n)-d;if(q>0)p.addScaledVector(n,-q*.86)}
    const f=1+fbm(p.x*1.6+o,p.y*1.6,p.z*1.6,3)*.55+(ridged(p.x*3.4,p.y*3.4+o,p.z*3.4,3)-.55)*(detail>2?.2:.13)+noise(p.x*11,p.y*11+o,p.z*11)*(detail===4?.028:0);p.multiplyScalar(f);pos[v]=p.x;pos[v+1]=p.y;pos[v+2]=p.z}
  (BOULD[detail]||(BOULD[detail]=[])).push({pos,idx})}}
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler();
function boulder(x,y,z,sx,sy,sz,seed,detail){if(min(sx,sz)>.45&&climbD(x,z)<max(sx,sz)*1.15+2.8)return;const r=RNG(seed),B=BOULD[detail][r.i(BOULD[detail].length)];
  _m.compose(V(x,y,z),_q.setFromEuler(_e.set(r.s(.25),r()*TAU,r.s(.25))),V(sx,sy,sz));const pos=[];for(let i=0;i<B.pos.length;i+=3){_c.set(B.pos[i],B.pos[i+1],B.pos[i+2]).applyMatrix4(_m);pos.push(_c.x,_c.y,_c.z)}
  pushRock(detail<3&&max(sx,sz)<2.6?smallBag(x,z):rockBag(x,z),pos,B.idx,v=>clamp(.62+B.pos[v*3+1]*.5,.25,1));
  if(min(sx,sz)>.85&&y+sy*.6>F(x,z)+.7)COLLIDE.push({x,z,r:min(sx,sz)*1.02,y:y+sy*1.25})}
function tubeRock(pts,radius,seed){const c=new THREE.CatmullRomCurve3(pts.map(p=>V(...p))),n=72,seg=30,pos=[],idx=[],fr=c.computeFrenetFrames(n,false);
  for(let j=0;j<=n;j++){const t=j/n,p=c.getPointAt(t);for(let i=0;i<seg;i++){const a=i/seg*TAU,d=fr.normals[j].clone().multiplyScalar(cos(a)).addScaledVector(fr.binormals[j],sin(a));
    const q=p.clone().addScaledVector(d,radius(t));const f=fbm(q.x*.16+seed,q.y*.16,q.z*.16,3)*2.6+(ridged(q.x*.45,q.y*.8,q.z*.45,3)-.55)*1.5;q.addScaledVector(d,f);pos.push(q.x,q.y,q.z)}}
  for(let j=0;j<n;j++)for(let i=0;i<seg;i++){const a=j*seg+i,b=j*seg+(i+1)%seg,d=a+seg,e=b+seg;idx.push(a,b,d,b,e,d)}
  const mid=c.getPointAt(.5);pushRock(rockBag(mid.x,mid.z),pos,idx,()=>.75)}
function buildProps(){
  const r=RNG(555);let sd=2000;makeBoulders();
  // stalactites
  const hang=(cx,cy,cz,rad,n,lmin,lmax)=>{for(let i=0;i<n;i++){const h=surfSpot(r,cx,cy,cz,rad,r.r(.72,.99));if(!h||h.n.y>-.3)continue;const len=r()<.14?r.r(lmax*.7,lmax):r.r(lmin,lmax*.45);
      const tip=spike(h.p.clone().addScaledVector(h.n,-.8),V(r.s(.06),-1,r.s(.06)),len,len*r.r(.09,.17),sd++);
      if(tip.y>2&&DRIPS.length<260&&r()<.5)DRIPS.push(tip);
      for(let k=0;k<2;k++){const q=h.p.clone().add(V(r.s(len*.3),.6,r.s(len*.3)));spike(q,V(r.s(.08),-1,r.s(.08)),len*r.r(.18,.45),len*r.r(.025,.05),sd++,8)}}};
  hang(0,26,235,40,70,2,13);hang(-28,32,142,62,110,2,17);hang(0,42,-12,130,240,3,26);hang(0,75,-228,95,120,4,30);hang(-148,22,-35,52,60,1.5,10);hang(-8,22,-120,30,30,1.5,9);
  // stalagmites and drapery along the sides
  for(const[cx,cz,rad,n]of[[0,235,42,26],[-28,142,66,34],[0,-12,135,60],[0,-228,95,56],[-148,-35,56,18],[-150,-110,34,12]])for(let i=0;i<n;i++){const p=floorSpot(r,cx,cz,rad,8);if(!p||p.y<0)continue;const len=r()<.15?r.r(6,13):r.r(1,4.5);spike(p.clone().add(V(0,-.3,0)),V(r.s(.06),1,r.s(.06)),len,len*r.r(.13,.22),sd++);if(len>5)COLLIDE.push({x:p.x,z:p.z,r:len*.17,y:p.y+len});
    for(let k=0;k<3;k++){const x=p.x+r.s(len*.5),z=p.z+r.s(len*.5),l=len*r.r(.15,.4);spike(V(x,F(x,z)-.2,z),V(0,1,0),l,l*.22,sd++,8)}}
  // massive columns framing the entrance and the passages
  for(const[x,z,rad]of[[-27,214,5.5],[26,221,4.2],[-27,82,6],[26,80,4.5],[-40,-112,4.5],[38,-132,5.5],[-62,-200,6.5],[66,-214,7]]){let y=F(x,z),top=y+10;while(top<y+120&&SD(x,top,z)<0)top+=3;const h=top-y;spike(V(x,y-1,z),V(0,1,0),h*.75,rad,sd++,22);spike(V(x+r.s(1),top+2,z+r.s(1)),V(0,-1,0),h*.62,rad*1.05,sd++,22);COLLIDE.push({x,z,r:rad*1.35,y:y+h})}
  // natural stone bridges over the water
  tubeRock([[40,-3,-86],[52,13,-80],[68,19,-70],[86,14,-62],[104,8,-58]],t=>5.2-2.6*sin(t*PI),3);
  tubeRock([[-92,0,-66],[-80,17,-58],[-64,22,-52],[-50,15,-48],[-36,6,-50]],t=>5.8-3.4*sin(t*PI),9);
  // boulders: shore rubble, underwater stones, path edges
  for(let i=0;i<650;i++){const a=r()*TAU,k=r.r(.9,1.1),x=12+cos(a)*108*k,z=-28+sin(a)*86*k;if(!inCave(x,F(x,z)+2,z)||pathDist(x,z)<3.4)continue;const s=r()<.09?r.r(2,4.5):r.r(.35,1.5),near=hypot(x+46,z-50)<26;if(near&&(s>.9||pathDist(x,z)<8||hypot(x+46,z-50)<12))continue;boulder(x,F(x,z)+s*.12,z,s*r.r(.8,1.5),s*r.r(.45,.8),s*r.r(.8,1.4),sd++,near?3:2)}
  for(let i=0;i<520;i++){const x=12+r.s(100),z=-28+r.s(78),y=F(x,z);if(y>-.6)continue;const s=r.r(.4,y>-4?1.7:3);boulder(x,y+s*.15,z,s*1.2,s*.55,s,sd++,2)}
  for(const p of PATHS)for(let i=1;i<p.length;i++){const[a,b]=p[i-1],[c,e]=p[i],L=hypot(c-a,e-b),nx=-(e-b)/L,nz=(c-a)/L;for(let d=0;d<L;d+=1.9){const side=r()<.5?-1:1,off=r.r(3.8,9)*side,x=a+(c-a)*d/L+nx*off,z=b+(e-b)*d/L+nz*off;if(pathDist(x,z)<3.2||hypot(x+46,z-50)<16||!inCave(x,F(x,z)+1.5,z))continue;const s=r()<.08?r.r(1.5,3):r.r(.18,.85);boulder(x,F(x,z)+s*.1,z,s*r.r(.8,1.4),s*r.r(.45,.9),s,sd++,s>1.5?3:2)}}
  for(const[cx,cz,rad,n]of[[0,235,42,450],[-28,142,66,600],[10,58,45,250],[0,-228,90,800],[-148,-35,55,300],[0,-140,28,200],[-45,45,18,160]])for(let i=0;i<n;i++){const a=r()*TAU,d=sqrt(r())*rad,x=cx+cos(a)*d,z=cz+sin(a)*d,y=F(x,z);if(y<-.6||!inCave(x,y+1,z))continue;const s=r()<.07?r.r(.35,.75):r.r(.07,.3);boulder(x,y+s*.15,z,s*r.r(.8,1.5),s*r.r(.4,.8),s,sd++,1)}
  for(const{p,n,size}of BASES){const k=size>20?9:size>7?5:2;for(let i=0;i<k;i++){const s=min(5,size*r.r(.1,.2)),q=p.clone().addScaledVector(n,-s*.35);q.x+=r.s(size*.22);q.z+=r.s(size*.22);q.y+=r.s(size*(n.y>.6?.02:.18));if(pathDist(q.x,q.z)<3.4&&q.y<F(q.x,q.z)+3)continue;boulder(q.x,q.y,q.z,s*r.r(.8,1.4),s*r.r(.6,1),s,sd++,s>2.4?3:s>.8?2:1)}}
  // craggy flanks on the crystal island and the cathedral massif
  for(const[cx,cz,rad,n]of[[-5,-54,38,170],[0,-228,45,240]])for(let i=0;i<n;i++){const a=r()*TAU,d=rad*(.25+.75*r()),x=cx+cos(a)*d,z=cz+sin(a)*d,y=F(x,z);if(pathDist(x,z)<3.6)continue;const s=r()<.1?r.r(2.6,4.6):r.r(.6,2.2);boulder(x,y+s*.1,z,s,s*r.r(.7,1.4),s,sd++,s>2.4?3:2)}
  // talus against walls
  for(let i=0;i<420;i++){const c=r.pick(AREAS),h=surfSpot(r,c.x,14,c.z,c.id===6?100:c.id===3?130:55,r.r(-.15,.05));if(!h)continue;const x=h.p.x-h.n.x*-2.5,z=h.p.z-h.n.z*-2.5;if(pathDist(x,z)<6)continue;const s=r.r(1,4.2);boulder(x,F(x,z)+s*.15,z,s*1.3,s*r.r(.6,1.1),s,sd++,s>2.8?3:2)}
  // broken rock along the lip and foot of the great fall, and on the headland
  for(const f of FALLS){for(let i=0;i<Math.round(f.w*2.1);i++){const k=r.r(-.95,.95)*f.w,side=abs(k)>f.w*.52,y=side?r.r(1,f.y+6):r()<.5?f.y-r.r(0,1.5):r.r(-.5,1.5),back=side?r.r(1,6):y>10?r.r(2,4):r.r(-3,7),s=side?r.r(2,6):r.r(1,3);boulder(f.x-f.out[0]*back-f.out[1]*k,y,f.z-f.out[1]*back+f.out[0]*k,s,s*r.r(.6,1.3),s,sd++,s>2.4?3:2)}}
  for(let i=0;i<60;i++){const a=r()*TAU,d=r.r(3,15),x=-43+cos(a)*d,z=21+sin(a)*d,s=r.r(.5,2.6);boulder(x,F(x,z),z,s*r.r(.8,1.4),s*r.r(.5,1.2),s,sd++,s>1.4?3:2)}
  for(let i=0;i<46;i++){const x=-27+r.s(13),z=41+r.s(12),y=F(x,z);if(y>-.35)continue;const s=r.r(.35,1.3);boulder(x,y+s*.1,z,s*r.r(.9,1.5),s*r.r(.35,.6),s,sd++,3)}
  // detailed wet rocks at the lake overlook
  for(const[x,z,sx,sy,sz]of[[-46.2,43.2,1.3,0.7,1.1],[-47.7,44.0,1.8,1.2,1.5],[-45.6,39.7,2.0,1.1,1.6],[-44.8,35.1,2.6,1.6,2.2],[-37.8,48.6,1.5,0.55,1.2],[-33.8,47.5,2.2,0.8,1.6],[-41.7,50.9,1.0,0.4,0.8],[-47.0,22.5,4.5,3.4,4],[-43.2,16.5,4,3.8,4],[-41.2,42.3,0.7,0.3,0.6]])boulder(x,F(x,z)+sy*.1,z,sx,sy,sz,sd++,4);
}
function flushRock(){for(const b of RCH.values())if(b.count)addMesh(b.geo(),rockMat);RCH.clear();for(const b of SCH.values())if(b.count)addMesh(b.geo(),rockMat,105);SCH.clear()}

/* ===================== luminous plants ===================== */
const plantMat=()=>mat(
`attribute vec4 aC,aX;varying vec3 vW,vN;varying vec4 vC,vX;uniform float uT;
void main(){vec3 p=position;float sw=aX.w;p.x+=sin(uT*.9+p.z*.6+p.x*.3)*.05*sw;p.z+=cos(uT*.7+p.x*.5)*.04*sw;
 vec3 nn=normal;
#ifdef USE_INSTANCING
 p=(instanceMatrix*vec4(p,1.)).xyz;nn=normalize(mat3(instanceMatrix)*nn);
#endif
 vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=nn;vC=aC;vX=aX;gl_Position=projectionMatrix*viewMatrix*w;}`,
`varying vec3 vW,vN;varying vec4 vC,vX;
void main(){
  if(vW.y<uClip)discard;
  vec3 V=normalize(cameraPosition-vW);vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
  float u=vX.x,v=vX.y,k=vX.z;vec3 L=lvol(vW+N*1.5);vec3 amb=L*.8+vec3(.06,.10,.22);
  float fr=pow(1.-max(dot(N,V),0.),2.);vec3 c;
  if(k<.5){ // translucent petal
    float vein=pow(abs(sin(v*PI_*7.+sin(u*5.)*.6)),14.)*smoothstep(1.,.2,u)+smoothstep(.07,0.,abs(v))*.7*(1.-u);
    float core=exp(-u*3.4);float edge=smoothstep(.55,1.,abs(v));
    c=vC.rgb*vC.a*(.12+core*1.0+vein*.42+edge*.2+fr*.34)+mix(vec3(1.,.82,.9),vC.rgb,.62)*core*core*vC.a*1.05+amb*.2*(.3+vC.rgb);c*=1.14;c=max(mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.28),0.);
    c+=pow(max(dot(N,normalize(V+vec3(.2,.9,.1))),0.),40.)*.35;
  }else if(k<1.5){ // leaf
    float mid=smoothstep(.06,0.,abs(v));float side=pow(abs(sin((u*11.-abs(v)*3.5)*PI_)),18.)*(1.-abs(v));
    float diff=max(dot(N,normalize(vec3(.3,.8,.2))),0.);
    c=vC.rgb*(amb*(.8+diff*1.4))+vec3(.03,.32,.36)*(mid*.8+side*.45)*vC.a*(1.-u*.6)+vC.rgb*fr*vC.a*.8;
    c+=pow(max(dot(N,normalize(V+vec3(.2,.9,.1))),0.),24.)*amb*.6;
  }else if(k<2.5){c=vC.rgb*(amb+.2)+vec3(.02,.18,.24)*vC.a*u;} // stem
  else{c=vC.rgb*vC.a*(3.2+sin(uT*2.+vW.x*7.+vW.z*5.)*.5);} // light organ
  gl_FragColor=vec4(c,1.);}`.replace(/PI_/g,'3.14159'),{},{side:THREE.DoubleSide});
let plantMaterial;const PCH=new Map();
const plantBag=(x,z)=>chunkOf(PCH,x,z,28,()=>new Bag());
function sheet(bag,nu,nv,f,color,glow,kind,sway){const base=bag.count,P=[];for(let j=0;j<=nu;j++)for(let i=0;i<=nv;i++)P.push(f(j/nu,i/nv*2-1));
  const w=nv+1;for(let j=0;j<=nu;j++)for(let i=0;i<=nv;i++){const p=P[j*w+i];_a.subVectors(P[min(j+1,nu)*w+i],P[max(j-1,0)*w+i]);_b.subVectors(P[j*w+min(i+1,nv)],P[j*w+max(i-1,0)]);_n.crossVectors(_a,_b).normalize();if(_n.lengthSq()<.5)_n.set(0,1,0);
    bag.p.push(p.x,p.y,p.z);bag.n.push(_n.x,_n.y,_n.z);bag.c.push(color[0],color[1],color[2],glow);bag.x.push(j/nu,i/nv*2-1,kind,sway*(j/nu))}
  for(let j=0;j<nu;j++)for(let i=0;i<nv;i++){const a=base+j*w+i;bag.i.push(a,a+w,a+1,a+1,a+w,a+w+1)}}
function stalk(bag,pts,r0,r1,color,glow,sides=6,kind=2){const c=new THREE.CatmullRomCurve3(pts),n=8,base=bag.count,fr=c.computeFrenetFrames(n,false);
  for(let j=0;j<=n;j++){const t=j/n,p=c.getPointAt(t),r=mix(r0,r1,t);for(let i=0;i<sides;i++){const a=i/sides*TAU,d=fr.normals[j].clone().multiplyScalar(cos(a)).addScaledVector(fr.binormals[j],sin(a));bag.p.push(p.x+d.x*r,p.y+d.y*r,p.z+d.z*r);bag.n.push(d.x,d.y,d.z);bag.c.push(color[0],color[1],color[2],glow);bag.x.push(t,0,kind,t*.6)}}
  for(let j=0;j<n;j++)for(let i=0;i<sides;i++){const a=base+j*sides+i,b=base+j*sides+(i+1)%sides;bag.i.push(a,b,a+sides,b,b+sides,a+sides)}}
function orb(bag,p,r,color,glow,m=8,h=5){const base=bag.count;for(let j=0;j<=h;j++){const b=j/h*PI;for(let i=0;i<m;i++){const a=i/m*TAU,x=sin(b)*cos(a),y=cos(b),z=sin(b)*sin(a);bag.p.push(p.x+x*r,p.y+y*r,p.z+z*r);bag.n.push(x,y,z);bag.c.push(color[0],color[1],color[2],glow);bag.x.push(1,0,3,.6)}}
  for(let j=0;j<h;j++)for(let i=0;i<m;i++){const a=base+j*m+i,b=base+j*m+(i+1)%m;bag.i.push(a,a+m,b,b,a+m,b+m)}}
const PETAL=[[.55,.66,1],[.42,.80,1],[.70,.55,1],[.95,.55,.85],[.62,.78,1],[.30,.75,.95]];
const LEAFC=[[.06,.22,.17],[.05,.18,.22],[.09,.26,.16],[.04,.15,.20]];
function frame(dir){const u=dir.clone().normalize(),a=V(1,0,0);if(abs(u.x)>.9)a.set(0,0,1);a.sub(u.clone().multiplyScalar(a.dot(u))).normalize();return[a,u,u.clone().cross(a)]}
function blossom(bag,head,dir,R,color,r,hi){const[e1,u,e2]=frame(dir);const n=r()<.45?6:r()<.6?5:r()<.5?8:7,wid=r.r(.2,.42),open=r.r(.12,.8),curl=r.s(.5),point=r.r(.6,1.5),rot=r()*TAU,glow=r.r(.5,1.05);
  const layers=R>.3&&r()<.55?2:1;
  for(let l=0;l<layers;l++){const sc=l?.62:1;for(let k=0;k<n;k++){const a=rot+(k+l*.5)/n*TAU+r.s(.13),d=e1.clone().multiplyScalar(cos(a)).addScaledVector(e2,sin(a)),s=u.clone().cross(d),len=R*sc*r.r(.85,1.12),el=open+l*.35;
    sheet(bag,hi?9:4,hi?6:2,(t,w)=>{const wd=len*wid*pow(sin(PI*min(.97,t*.93+.03)),.75)*(1-pow(t,4)*.3*point);const up=len*(sin(el)*t+curl*t*t*.55-t*t*t*.12)+w*w*wd*.42;
      return head.clone().addScaledVector(d,len*cos(el)*t).addScaledVector(u,up).addScaledVector(s,w*wd)},color,glow,0,.5)}}
  const ns=hi?7:4;for(let i=0;i<ns;i++){const a=r()*TAU,tip=head.clone().addScaledVector(e1,cos(a)*R*r.r(.08,.24)).addScaledVector(e2,sin(a)*R*r.r(.08,.24)).addScaledVector(u,R*r.r(.25,.55));
    if(hi)stalk(bag,[head,head.clone().lerp(tip,.5).addScaledVector(u,R*.08),tip],R*.008,R*.005,[.8,.7,.9],.6,4);orb(bag,tip,R*.034,[1,.82,.62],.9,hi?8:5,hi?5:3)}
  orb(bag,head,R*.095,[.9,.85,1],.55,hi?8:6,hi?5:4)}
function leaf(bag,root,yaw,len,wid,rise,color,glow,hi){const d=V(cos(yaw),0,sin(yaw)),s=V(-d.z,0,d.x);
  sheet(bag,hi?9:5,hi?4:2,(t,w)=>{const wd=wid*pow(sin(PI*min(.99,t*.9+.06)),.9);return root.clone().addScaledVector(d,len*t*(1-.25*rise*t)).add(V(0,len*(rise*t*1.5-t*t*rise*.95),0)).addScaledVector(s,w*wd).add(V(0,w*w*wd*.35+sin(t*9+w*3)*wd*.06,0))},color,glow,1,.7)}
function flowerPlant(x,z,sc,seed,o={}){const r=RNG(seed),y=F(x,z)-.03,bag=plantBag(x,z),hi=sc>.55||o.hi;sc=sc<2?sc*1.34+.08:sc*1.14+.2;const color=o.color||r.pick(PETAL),root=V(x,y,z);
  const h=sc*r.r(.55,1.3),lx=r.s(.3)*h,lz=r.s(.3)*h,head=V(x+lx,y+h,z+lz);
  stalk(bag,[root,V(x+lx*.15,y+h*.45,z+lz*.15),V(x+lx*.6,y+h*.82,z+lz*.6),head],sc*.028,sc*.015,[.10,.32,.26],.5,sc>1?8:5);
  blossom(bag,head,V(lx*.9+r.s(.3),1,lz*.9+r.s(.3)),sc*r.r(.42,.64),color,r,hi);
  const nl=2+r.i(4);for(let i=0;i<nl;i++)leaf(bag,root,i/nl*TAU+r.s(.7),sc*r.r(.45,.95),sc*r.r(.07,.19),r.r(.25,.9),r.pick(LEAFC),r.r(.25,.8),hi);
  if(r()<.4){const q=V(x+r.s(sc*.4),y+h*r.r(.45,.7),z+r.s(sc*.4));stalk(bag,[root,root.clone().lerp(q,.5).add(V(0,h*.12,0)),q],sc*.016,sc*.009,[.10,.32,.26],.5,4);blossom(bag,q,V(r.s(.5),1,r.s(.5)),sc*r.r(.16,.25),color,r,false)}}
function tuftPlant(x,z,sc,seed){const r=RNG(seed),y=F(x,z)-.03,bag=plantBag(x,z),root=V(x,y,z),c=r.pick(LEAFC),n=5+r.i(8),broad=r()<.3;
  for(let i=0;i<n;i++)leaf(bag,root,r()*TAU,sc*r.r(.4,1),sc*(broad?r.r(.12,.24):r.r(.025,.07)),r.r(.4,1.1),c,r()<.25?r.r(.6,1.2):.25,false);
  if(r()<.35)for(let i=0;i<3+r.i(6);i++){const tip=V(x+r.s(sc*.5),y+sc*r.r(.25,.8),z+r.s(sc*.5));stalk(bag,[root,root.clone().lerp(tip,.6).add(V(0,sc*.15,0)),tip],sc*.008,sc*.004,[.1,.3,.3],.5,3);orb(bag,tip,sc*.025,r.pick(PETAL),.7)}}
function mushroom(x,z,sc,seed){const r=RNG(seed),y=F(x,z)-.03,bag=plantBag(x,z),color=r.pick([[.15,.7,.9],[.45,.3,1],[.2,.55,1]]),n=3+r.i(5);
  for(let i=0;i<n;i++){const s=sc*r.r(.35,1),root=V(x+r.s(sc),0,z+r.s(sc));root.y=F(root.x,root.z)-.03;const top=root.clone().add(V(r.s(s*.3),s*r.r(.6,1.3),r.s(s*.3)));
    stalk(bag,[root,root.clone().lerp(top,.5).add(V(r.s(s*.12),0,r.s(s*.12))),top],s*.09,s*.055,[.45,.6,.8],.7,6);
    const R=s*r.r(.28,.55),dome=r.r(.3,.8);sheet(bag,7,12,(t,w)=>{const a=w*PI,q=R*sin(t*PI*.52);return V(top.x+cos(a)*q,top.y+R*dome*cos(t*PI*.52)+sin(a*9)*t*t*R*.035,top.z+sin(a)*q)},color,r.r(.45,.9),0,.2)}}
function buildPlants(){
  const r=RNG(4242);let sd=5000;
  const patch=(cx,cz,rad,n,sc0,sc1,o={})=>{const color=r()<.7?r.pick(PETAL):null;let lit=false;for(let i=0;i<n;i++){const a=r()*TAU,d=pow(r(),.7)*rad,x=cx+cos(a)*d,z=cz+sin(a)*d,y=F(x,z);if(y<.12||!inCave(x,y+1,z)||(!o.path&&pathDist(x,z)<2.2))continue;const sc=r.r(sc0,sc1)*(1-d/rad*.35);const q=r();
        if(q<(o.fl??.5))flowerPlant(x,z,sc,sd++,{color:r()<.8?color:null,hi:o.hi});else if(q<.93)tuftPlant(x,z,sc*.8,sd++);else mushroom(x,z,sc*.45,sd++);
        if(!lit){addLight(x,y+1,z,color||PETAL[0],.55+rad*.05,7+rad*1.3);lit=true}}};
  // foreground of the lake overlook
  for(const[x,z,s,c]of[[-45.7,45.9,1.15,0],[-45.8,44.3,1.35,0],[-46.7,45.4,0.8,4],[-44.2,44.4,0.72,0],[-45.4,46.8,0.42,4],[-44.0,45.9,0.34,4],[-45.2,42.4,0.9,1],[-39.6,48.2,0.45,0],[-38.3,48.0,0.6,2],[-40.8,48.5,0.3,4],[-43.4,41.6,0.5,4],[-42.3,48.5,0.22,0]])flowerPlant(x,z,s,sd++,{hi:true,color:PETAL[c]});
  addLight(-46,5.4,45,PETAL[0],.7,10);
  patch(-46.4,44.4,5,60,.14,.4,{fl:.45,hi:true,path:true});patch(-36.9,48.7,4,28,.14,.38,{path:true});patch(-46.1,36.6,5,26,.2,.7,{path:true});
  // lake shores
  for(let i=0;i<60;i++){const a=r()*TAU,k=r.r(.97,1.12);patch(12+cos(a)*108*k,-28+sin(a)*86*k,r.r(2,5),6+r.i(14),.2,.75)}
  // the luminous garden: dense natural colonies and giants
  for(let i=0;i<70;i++){const p=floorSpot(r,-148,-35,52,2.5);if(p)patch(p.x,p.z,r.r(2.5,6),12+r.i(20),.3,1.5,{fl:.55})}
  for(let i=0;i<46;i++){const p=floorSpot(r,-148,-35,48,5);if(!p||p.y<.2)continue;const s=r.r(2.6,i<7?10:5.5);flowerPlant(p.x,p.z,s,sd++,{hi:true});addLight(p.x,p.y+s,p.z,r.pick(PETAL),.8+s*.12,8+s*2.6);if(s>5)COLLIDE.push({x:p.x,z:p.z,r:s*.06,y:p.y+s})}
  // along the paths and in other chambers, sparser
  for(const p of PATHS)for(let i=1;i<p.length;i++){const[a,b]=p[i-1],[c,e]=p[i],L=hypot(c-a,e-b);for(let d=4;d<L;d+=11){const side=r()<.5?-1:1,off=r.r(4,9)*side;patch(a+(c-a)*d/L-(e-b)/L*off,b+(e-b)*d/L+(c-a)/L*off,r.r(1.2,3),3+r.i(8),.18,.6)}}
  for(const v of VIEWS)patch(v[0]+r.s(4),v[1]+r.s(4),v[3],16,.2,.6,{path:true});
  for(let i=0;i<16;i++){const p=floorSpot(r,0,-228,80,4);if(p)patch(p.x,p.z,4,12,.3,1)}
  moreFlowers();
}
/* bright drifts of flowers that stand out against the blue rock: rose, gold, white, violet */
const BLOOM=[[1,.22,.62],[1,.56,.10],[.86,.90,1],[.66,.20,1],[.12,.86,1],[1,.30,.34]];
function moreFlowers(){const r=RNG(9091);let sd=20000;
  const drift=(cx,cz,rad,n,sc0,sc1,o={})=>{const color=o.color||r.pick(BLOOM),second=r.pick(BLOOM);let lit=false;for(let i=0;i<n;i++){const a=r()*TAU,d=pow(r(),.7)*rad,x=cx+cos(a)*d,z=cz+sin(a)*d,y=F(x,z),sc=r.r(sc0,sc1)*(1-d/rad*.3),c=r()<.72?color:second,s=sd++;
    if(y<.12||!inCave(x,y+1,z)||pathDist(x,z)<(o.gap??2.4)||climbD(x,z)<2.2||SPOTS.some(p=>hypot(x-p[1],z-p[2])<2.6))continue;
    flowerPlant(x,z,sc,s,{color:c});if(!lit){addLight(x,y+1.2,z,c,.5+rad*.06,8+rad*1.4);lit=true}}};
  // beside every path, alternating sides
  for(const p of PATHS)for(let i=1;i<p.length;i++){const[a,b]=p[i-1],[c,e]=p[i],L=hypot(c-a,e-b);let side=r()<.5?-1:1;for(let d=2;d<L;d+=6.5){side=-side;const off=side*r.r(2.9,5.4);drift(a+(c-a)*d/L-(e-b)/L*off,b+(e-b)*d/L+(c-a)/L*off,r.r(1.4,3),8+r.i(9),.35,1.05)}}
  // meadows in each area
  for(const[cx,cz,rad,n]of[[0,232,32,28],[-28,142,60,28],[-148,-35,52,14],[0,-200,42,14],[0,-228,82,16],[96,-6,22,6],[62,58,26,5]])for(let i=0;i<n;i++){const p=floorSpot(r,cx,cz,rad,3);if(p)drift(p.x,p.z,r.r(2.2,4.6),9+r.i(14),.3,1.25)}
  // rings round the lookout ledges, so their foreground blooms
  for(const[vx,vz,,flat]of VIEWS)for(let i=0;i<7;i++){const a=i/7*TAU+r.s(.3),d=r.r(4.2,flat+2.5);drift(vx+cos(a)*d,vz+sin(a)*d,2,7+r.i(6),.3,.8,{gap:1.5})}
  // round the lake overlook and along the near shore
  for(const[x,z,n]of[[-38,56,22],[-52,38,18],[-30,52,16],[-52,58,14],[-22,62,16],[-58,28,12]])drift(x,z,3.6,n,.25,.9);
  // both sides of the climb to the great crystal
  for(let i=1;i<CLIMB.length;i++){const[a,b]=CLIMB[i-1],[c,e]=CLIMB[i],L=CLEN[i-1],nx=-(e-b)/L,nz=(c-a)/L;for(let d=4;d<L;d+=6)for(const side of[-1,1])drift(a+(c-a)*d/L+nx*side*3.9,b+(e-b)*d/L+nz*side*3.9,1.3,5,.2,.6,{gap:0})}
}
function flushPlants(){for(const b of PCH.values())if(b.count)addMesh(b.geo(),plantMaterial,125);PCH.clear()}
/* carpet of small sprouts, instanced */
function buildSprouts(){const r=RNG(31),bag=new Bag();for(let i=0;i<9;i++)sheet(bag,3,2,((a,l,w,rs)=>(t,q)=>V(cos(a)*l*t-sin(a)*q*w*sin(PI*(t*.9+.06)),l*(rs*t*1.5-t*t*rs*.95),sin(a)*l*t+cos(a)*q*w*sin(PI*(t*.9+.06))))(i*2.4,.22+r()*.16,.018+r()*.02,.6+r()*.5),[.07,.24,.2],.5,1,.7);for(let i=0;i<3;i++){const t=V(r.s(.15),.14+r()*.14,r.s(.15));stalk(bag,[V(0,0,0),t.clone().multiplyScalar(.6),t],.004,.002,[.1,.3,.3],.5,3);orb(bag,t,.012,[.45,.75,1],.7,4,2)}
  const geo=bag.geo(),cells=new Map();for(let i=0;i<9000;i++){const c=i<4200?[0,-12,135]:i<5600?[-148,-35,54]:i<6600?[-28,142,62]:i<7200?[0,235,40]:i<8400?[0,-228,85]:[-46,50,14];
    const a=r()*TAU,d=sqrt(r())*c[2],x=c[0]+cos(a)*d,z=c[1]+sin(a)*d,y=F(x,z);if(y<.1||noise(x*.13,0,z*.13)<-.02||!inCave(x,y+1,z))continue;chunkOf(cells,x,z,36,()=>[]).push([x,y,z,r.r(.6,1.9),r()*TAU])}
  for(const list of cells.values()){const m=new THREE.InstancedMesh(geo,plantMaterial,list.length);let cx=0,cy=0,cz=0;list.forEach(([x,y,z,s,a],i)=>{_m.compose(V(x,y,z),_q.setFromEuler(_e.set(0,a,0)),V(s,s,s));m.setMatrixAt(i,_m);cx+=x;cy+=y;cz+=z});m.instanceMatrix.needsUpdate=true;m.frustumCulled=false;scene.add(m);CULL.push({m,far:60,c:V(cx/list.length,cy/list.length,cz/list.length),r:28})}}
