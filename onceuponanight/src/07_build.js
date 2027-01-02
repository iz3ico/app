/* ---------- batched architecture: everything is real geometry, grouped by place for culling ---------- */
const AREAS=[];
class Area{constructor(name,cell=90){this.name=name;this.cell=cell;this.bags={};this.wins={};this.g=new THREE.Group();this.g.name=name;scene.add(this.g);AREAS.push(this)}
  key(M){return floor(M.elements[12]/this.cell)+','+floor(M.elements[14]/this.cell)}
  add(mat,g,M,col,o){const id=mat+'|'+this.key(M);(this.bags[id]=this.bags[id]||new Bag()).add(g,M,col||[1,1,1],o)}
  win(M){const id=this.key(M);return this.wins[id]=this.wins[id]||new WinBag()}
  finish(){for(const id in this.bags){const mn=id.split('|')[0],m=new THREE.Mesh(this.bags[id].geo(),MATS[mn]);m.castShadow=mn!=='flame';m.receiveShadow=mn!=='flame';this.g.add(m)}
    for(const id in this.wins){const m=this.wins[id].mesh();if(m)this.g.add(m)}this.bags={};this.wins={}}}
/* box standing on y=0; uv in metres with v = height, so courses of stone stay level */
function wbox(w,h,d,o=0){const p=[],n=[],u=[],i=[];const x=w/2,z=d/2;
  const q=(a,b,c,d2,nn,u0,u1,v0,v1)=>{const k=p.length/3;p.push(...a,...b,...c,...d2);for(let j=0;j<4;j++)n.push(...nn);u.push(u0,v0,u1,v0,u1,v1,u0,v1);i.push(k,k+1,k+2,k,k+2,k+3)};
  q([-x,0,z],[x,0,z],[x,h,z],[-x,h,z],[0,0,1],o,o+w,0,h);q([x,0,-z],[-x,0,-z],[-x,h,-z],[x,h,-z],[0,0,-1],o+3,o+3+w,0,h);
  q([x,0,z],[x,0,-z],[x,h,-z],[x,h,z],[1,0,0],o+7,o+7+d,0,h);q([-x,0,-z],[-x,0,z],[-x,h,z],[-x,h,-z],[-1,0,0],o+11,o+11+d,0,h);
  q([-x,h,z],[x,h,z],[x,h,-z],[-x,h,-z],[0,1,0],0,w,0,d);q([-x,0,-z],[x,0,-z],[x,0,z],[-x,0,z],[0,-1,0],0,w,0,d);return{p,n,u,i}}
/* faceted frustum (towers): n sides, radius r0 at the bottom, r1 at the top */
function prism(n,r0,r1,h,cap=true){const p=[],nn=[],u=[],i=[];const flat=n<=10;
  if(flat){for(let k=0;k<n;k++){const a=(k-.5)/n*TAU,b=(k+.5)/n*TAU,m=(a+b)/2,base=p.length/3,L=2*r0*sin(PI/n);p.push(sin(a)*r0,0,cos(a)*r0,sin(b)*r0,0,cos(b)*r0,sin(b)*r1,h,cos(b)*r1,sin(a)*r1,h,cos(a)*r1);for(let j=0;j<4;j++)nn.push(sin(m),(r0-r1)/h,cos(m));u.push(k*L,0,(k+1)*L,0,(k+1)*L,h,k*L,h);i.push(base,base+1,base+2,base,base+2,base+3)}}
  else{const per=TAU*(r0+r1)/2;for(let k=0;k<=n;k++){const a=k/n*TAU;p.push(sin(a)*r0,0,cos(a)*r0,sin(a)*r1,h,cos(a)*r1);for(let j=0;j<2;j++)nn.push(sin(a),(r0-r1)/h,cos(a));u.push(k/n*per,0,k/n*per,h)}for(let k=0;k<n;k++){const b=k*2;i.push(b,b+2,b+3,b,b+3,b+1)}}
  if(cap){const b=p.length/3;p.push(0,h,0);nn.push(0,1,0);u.push(0,0);for(let k=0;k<=n;k++){const a=(k-(flat?.5:0))/n*TAU;p.push(sin(a)*r1,h,cos(a)*r1);nn.push(0,1,0);u.push(sin(a)*r1,cos(a)*r1)}for(let k=0;k<n;k++)i.push(b,b+1+k,b+2+k)}
  return{p,n:nn,u,i}}
/* a tall roof with a soft flare at the eaves */
function spire(n,r,h,flare=.16){const p=[],nn=[],u=[],i=[],NV=10,flat=n<=10,sides=flat?n:max(n,16);
  const R=t=>r*((1-t)*(1-flare)+flare*pow(1-t,6))*(1+0*t);
  const slant=hypot(r,h);
  const ring=(k,half)=>(k-half)/sides*TAU;
  for(let k=0;k<sides;k++){const base=p.length/3;const a=ring(k,flat?.5:0),b=ring(k+1,flat?.5:0),m=(a+b)/2;
    for(let j=0;j<=NV;j++){const t=j/NV,rr=R(t),y=t*h,drr=(R(min(1,t+.02))-R(max(0,t-.02)))/(.04*h);for(const[ang,uu]of[[a,k],[b,k+1]]){p.push(sin(ang)*rr,y,cos(ang)*rr);const na=flat?m:ang;const l=hypot(1,drr);nn.push(sin(na)/l,-drr/l,cos(na)/l);u.push(uu*TAU*r/sides,t*slant)}}
    for(let j=0;j<NV;j++){const q=base+j*2;i.push(q,q+1,q+3,q,q+3,q+2)}}
  return{p,n:nn,u,i}}
/* steep gable roof, ridge along x. eave at y=0, ridge at y=rh */
function gable(w,d,rh,over=.45,th=.18){const p=[],n=[],u=[],i=[];const X=w/2+over,Z=d/2+over,sag=.0;const slope=hypot(Z,rh*Z/(d/2));const drop=rh*over/(d/2);
  const q=(pts,nn,uv)=>{const k=p.length/3;for(const a of pts)p.push(...a);for(let j=0;j<pts.length;j++)n.push(...nn);u.push(...uv);i.push(k,k+1,k+2,k,k+2,k+3)};
  for(const s of[1,-1]){const nl=hypot(rh,d/2),nn=[0,(d/2)/nl,s*rh/nl];const NS=6;
    for(let j=0;j<NS;j++){const t0=j/NS,t1=(j+1)/NS;const Y=t=>mix(-drop,rh,t)+th-sin(t*PI)*rh*.035,Zt=t=>s*mix(Z,0,t),x0=s>0?-X:X,x1=-x0;
      q([[x0,Y(t0),Zt(t0)],[x1,Y(t0),Zt(t0)],[x1,Y(t1),Zt(t1)],[x0,Y(t1),Zt(t1)]],nn,[0,t0*slope,2*X,t0*slope,2*X,t1*slope,0,t1*slope])}
    q([[s*-X,-drop,s*Z],[s*X,-drop,s*Z],[s*X,-drop+th,s*Z],[s*-X,-drop+th,s*Z]],[0,0,s],[0,0,2*X,0,2*X,th,0,th]);
    q([[s*X,-drop,s*Z],[s*-X,-drop,s*Z],[s*-X,rh-th*.2,0],[s*X,rh-th*.2,0]],[0,-nn[1],-nn[2]],[0,0,2*X,0,2*X,slope,0,slope])}
  return{p,n,u,i}}
function gableTri(d,rh){const z=d/2;return{p:[0,0,-z,0,0,z,0,rh,0, 0,0,z,0,0,-z,0,rh,0],n:[1,0,0,1,0,0,1,0,0,-1,0,0,-1,0,0,-1,0,0],u:[0,0,d,0,z,rh,0,0,d,0,z,rh],i:[0,2,1,3,5,4]}}
const fromBuf=g=>{const a=g.attributes;return{p:Array.from(a.position.array),n:Array.from(a.normal.array),u:Array.from(a.uv.array),i:g.index?Array.from(g.index.array):[...Array(a.position.count).keys()]}};
const ball=fromBuf(new THREE.SphereGeometry(1,8,6)),ball2=fromBuf(new THREE.IcosahedronGeometry(1,1));
/* window outlines, origin bottom centre */
function arch(w,h,kind){const o=[[-w/2,0],[w/2,0]];
  if(kind==='rect'){o.push([w/2,h],[-w/2,h]);return o}
  const point=kind==='point';const rise=point?w*.8:w/2,ys=max(0,h-rise);o.push([w/2,ys]);
  if(point){const R=(w*w/4+rise*rise)/w;const cx=w/2-R;const a1=Math.asin(min(1,rise/R));for(let k=1;k<=6;k++){const a=a1*k/6;o.push([cx+cos(a)*R,ys+sin(a)*R])}for(let k=5;k>=0;k--){const a=a1*k/6;o.push([-cx-cos(a)*R,ys+sin(a)*R])}}
  else for(let k=1;k<=10;k++){const a=k/10*PI;o.push([cos(a)*w/2,ys+sin(a)*w/2])}
  return o}
const ROSEW=r=>[...Array(20)].map((_,k)=>{const a=-PI/2+k/20*TAU;return[cos(a)*r,r+sin(a)*r]});
const M0=new THREE.Matrix4();
/* one window: pane with a room behind it, stone or timber surround, sill, shutters */
function addWindow(A,M,w,h,o={}){const out=o.outline||arch(w,h,o.arch||'rect');const seed=o.seed??Math.random();let lit=o.lit??1;
  // ONCE-GFX-01: the painting shows dark houses with only a few bright windows, and warm slits high on the castle.
  // decided from the window's own seed, so no random draw is added and the layout stays the same
  const fr=x=>x-Math.floor(x);
  if(A.name==='town'&&o.lod===0&&lit>0&&fr(seed*91.37)<.4)lit=0; // far houses only; the old-town close view keeps its lights
  if(A.name==='castle'&&M.elements[13]>CAS.y+24){if(lit<=0&&fr(seed*53.1)<.6)lit=.9+fr(seed*17.3)*.5;lit*=1.35}
  const at=(x,y,z,rz=0,s)=>M.clone().multiply(MT(x,y,z,0,0,rz,s||1));
  A.win(M).add(out,w,h,at(0,0,.045),seed,lit);
  const mat=o.frame||'trim',col=o.col||[.62,.6,.58],t=o.t??.09;
  if(lit>.3&&(o.lod===0?Math.random()<.55:o.halo!==0)){const q=V(0,h*.5,.35).applyMatrix4(M);addHalo(q,o.lod===0?1.5:1.1,[1,.5,.15],o.lod===0?.5:.14)}
  if(o.lod===0)return;
  for(let k=0;k<out.length;k++){const a=out[k],b=out[(k+1)%out.length],dx=b[0]-a[0],dy=b[1]-a[1],L=hypot(dx,dy);if(L<.01)continue;A.add(mat,wbox(L+t*.9,t*1.5,t*2.1),at((a[0]+b[0])/2,(a[1]+b[1])/2,.04,Math.atan2(dy,dx)).multiply(MT(0,-t*.75,0)),col)}
  if(o.sill!==false){A.add(mat,wbox(w+t*5,t*1.3,t*4.4),at(0,-t*2.1,.08),col)}
  if(o.shutters){for(const s of[-1,1]){const m=at(s*(w/2+w*.27+t),0,.07);A.add('timber',wbox(w*.5,h*.86,.06),m,o.shutters);for(const y of[.16,.62])A.add('timber',wbox(w*.5,.06,.03),m.clone().multiply(MT(0,h*y,.045)),[.18,.12,.08])}}}

/* ---------- lanterns ---------- */
const HALOS=[]; // [x,y,z,size,r,g,b,flick]
const addHalo=(p,size,c=[1,.55,.2],k=1)=>HALOS.push([p.x,p.y,p.z,size,c[0]*k,c[1]*k,c[2]*k,Math.random()]);
function lantern(A,M,s=1){ // cage with glowing panes; returns world position of the flame
  const at=(x,y,z,sc)=>M.clone().multiply(MT(x*s,y*s,z*s,0,0,0,sc?sc.map(v=>v*s):s));
  A.add('iron',prism(6,.17,.2,.05),at(0,-.3,0),[.04,.035,.03]);
  A.add('flame',prism(6,.105,.15,.36,false),at(0,-.24,0),[1,1,1]);
  for(let k=0;k<6;k++){const a=(k+.5)/6*TAU;A.add('iron',wbox(.026,.42,.026),at(sin(a)*.15,-.27,cos(a)*.15),[.03,.028,.025])}
  A.add('iron',spire(6,.25,.26),at(0,.12,0),[.05,.045,.04]);A.add('iron',ball,at(0,.42,0,[.04,.05,.04]),[.08,.06,.03]);
  return V(0,-.04*s,0).applyMatrix4(M)}
function streetLamp(A,x,z,ry,o={}){const y=H(x,z)-.05,M=MT(x,y,z,0,ry,0);const iron=[.045,.042,.04];
  A.add('iron',prism(8,.19,.13,.35),M.clone(),iron);A.add('iron',prism(8,.07,.05,3.1),M.clone().multiply(MT(0,.3,0)),iron);
  A.add('iron',ball,M.clone().multiply(MT(0,1.1,0,0,0,0,[.11,.07,.11])),iron);A.add('iron',ball,M.clone().multiply(MT(0,3.4,0,0,0,0,[.09,.09,.09])),iron);
  A.add('iron',tube([[0,3.25,0],[0,3.62,.16],[0,3.66,.42],[0,3.5,.55]],.028,5),M.clone(),iron);
  const p=lantern(A,M.clone().multiply(MT(0,3.12,.55)),o.s||1);addLamp(p,{i:o.i??4.2,r:o.r??14,halo:1});addHalo(p,.85,[1,.55,.2],.55)}

/* ---------- houses ---------- */
const ROOFS=[[.16,.085,.06],[.085,.095,.13],[.11,.1,.095],[.19,.1,.055],[.07,.11,.1],[.1,.075,.09]];
const PLASTER=[[.62,.55,.42],[.66,.6,.5],[.55,.4,.3],[.6,.58,.52],[.5,.47,.34],[.68,.5,.34],[.45,.5,.48]];
const HSTONE=[[.34,.3,.26],[.28,.28,.29],[.4,.33,.25],[.3,.25,.22]];
const HOUSES=[];
function house(A,x,z,ry,o={}){
  const r=RNG(o.seed??floor((x*73.3+z*19.7)*13)&0xffffff),lod=o.lod??1;
  const w=o.w??r.r(5.2,8.6),d=o.d??r.r(5,7.4),floors=o.floors??(r()<.3?3:r()<.85?2:1),stone=o.stone??(r()<.3);
  let y=1e9;for(const[a,b]of[[-w/2,-d/2],[w/2,-d/2],[-w/2,d/2],[w/2,d/2],[0,d/2+1]])y=min(y,H(x+a*cos(ry)+b*sin(ry),z-a*sin(ry)+b*cos(ry)));y=max(y,.5)-.1;
  const M=MT(x,y,z,0,ry,0),P=(X,Y,Z,rx,rY,rz,s)=>M.clone().multiply(MT(X,Y,Z,rx||0,rY||0,rz||0,s||1));
  const sc=tone(r,r.pick(HSTONE),.12),pc=tone(r,r.pick(PLASTER),.1),rc=tone(r,r.pick(ROOFS),.14),wd=tone(r,[.2,.125,.072],.18);
  const h0=r.r(2.8,3.3),hf=r.r(2.55,2.9),jet=stone||lod===0?0:r.r(.16,.38);
  A.add('hstone',wbox(w,h0+1.6,d,r()*9),P(0,-1.6,0),sc);
  let W=w,D=d,Y=h0;const levels=[{y:0,h:h0,w,d,ground:true}];
  for(let f=1;f<floors;f++){W+=jet;D+=jet;A.add(stone?'hstone':'plaster',wbox(W,hf,D,r()*9),P(0,Y,0),stone?sc:pc);levels.push({y:Y,h:hf,w:W,d:D});Y+=hf}
  const along=o.along??(r()<.42),rw=along?D:W,rd=along?W:D,rh=rd*r.r(.62,.92);
  const RM=P(0,Y,0,0,along?PI/2:0,0);
  A.add('roof',gable(rw,rd,rh,lod?.5:.35),RM,rc);
  for(const s of[-1,1]){const gm=RM.clone().multiply(MT(s*(rw/2-.01),0,0));A.add(stone?'hstone':'plaster',gableTri(rd,rh),gm,stone?sc:pc);
    if(lod){const L=hypot(rd/2+.5,rh*(rd/2+.5)/(rd/2)),a=Math.atan2(rh,rd/2);for(const t of[-1,1])A.add('timber',wbox(.14,.24,L),RM.clone().multiply(MT(s*(rw/2+.43),rh*.5*(1-.5/(rd/2))-.12+.08,t*(rd/4+.25),t*a,0,0)),wd);
      if(!stone){A.add('timber',wbox(.09,rh*.92,.15),gm.clone().multiply(MT(s*.04,0,0)),wd);A.add('timber',wbox(.09,.15,rd*.56),gm.clone().multiply(MT(s*.04,rh*.42,0)),wd)}}
    if(rh>2.6){const am=gm.clone().multiply(MT(s*.07,rh*.14,0,0,s*PI/2,0));addWindow(A,am,.8,1.15,{arch:r()<.5?'round':'rect',lit:r()<(o.lit??.55)?r.r(.6,1.2):0,seed:r(),frame:'timber',col:wd,lod})}}
  if(lod)A.add('timber',wbox(rw+1.1,.16,.2),RM.clone().multiply(MT(0,rh+.1,0)),wd);
  // chimneys
  const nc=lod?(r()<.75?1:2):r()<.6?1:0;for(let k=0;k<nc;k++){const cx=(k?-1:1)*r.r(.18,.36)*rw,cz=r.s(rd*.18),base=rh*(1-abs(cz)/(rd/2))-.6,ch=r.r(1.6,2.6);const cm=RM.clone().multiply(MT(cx,base,cz));
    A.add('hstone',wbox(.62,ch,.55,k*3),cm,sc);if(lod){A.add('trim',wbox(.78,.16,.7),cm.clone().multiply(MT(0,ch,0)),[.4,.38,.36]);for(const s of[-.16,.16])A.add('hstone',prism(8,.11,.085,.38),cm.clone().multiply(MT(s,ch+.14,0)),[.3,.15,.09])}}
  // dormer
  if(lod&&rh>3&&r()<.6){const s=r()<.5?1:-1,cx=r.s(rw*.24),t=.3,zz=s*(rd/2)*(1-t),dm=RM.clone().multiply(MT(cx,rh*t-.1,zz,0,s>0?0:PI,0));
    A.add(stone?'hstone':'plaster',wbox(1.15,1.25,1.2),dm.clone().multiply(MT(0,0,-.35)),stone?sc:pc);
    A.add('roof',gable(1.5,1.15,.75,.18,.09),dm.clone().multiply(MT(0,1.25,-.2,0,PI/2,0)),rc);A.add(stone?'hstone':'plaster',gableTri(1.15,.75),dm.clone().multiply(MT(0,1.25,.25,0,-PI/2,0)),stone?sc:pc);
    addWindow(A,dm.clone().multiply(MT(0,.18,.26)),.62,.85,{lit:r()<(o.lit??.55)?1:0,seed:r(),frame:'timber',col:wd})}
  // walls: timber frame, windows, door
  const faces=L=>[[0,0,L.d/2,L.w],[PI,0,-L.d/2,L.w],[PI/2,L.w/2,0,L.d],[-PI/2,-L.w/2,0,L.d]];
  const doorFace=0,doorX=r.s(w*.22),ak=r()<.45?'round':r()<.3?'point':'rect',shut=r()<.3?tone(r,r.pick([[.09,.17,.13],[.2,.07,.05],[.07,.1,.18]]),.2):null;
  levels.forEach((L,li)=>{faces(L).forEach(([a,fx,fz,len],fi)=>{const F=P(fx,L.y,fz,0,a,0),FQ=(X,Y,Z,rz)=>F.clone().multiply(MT(X,Y,Z,0,0,rz||0));
      if(lod&&!stone&&li>0){A.add('timber',wbox(len+.14,.2,.13),FQ(0,0,.02),wd);A.add('timber',wbox(len+.14,.17,.13),FQ(0,L.h-.17,.02),wd);
        const nb=max(2,Math.round(len/r.r(1.05,1.5)));for(let k=0;k<=nb;k++){const X=-len/2+len*k/nb;A.add('timber',wbox(k&&k<nb?.13:.2,L.h,.1),FQ(X*.985,0,.02),wd)}
        for(let k=0;k<nb;k++)if(r()<.38){const bw=len/nb,X=-len/2+bw*(k+.5),dg=hypot(bw,L.h*.62),an=Math.atan2(L.h*.62,bw)*(r()<.5?1:-1);A.add('timber',wbox(dg,.11,.07),FQ(X,L.h*.36,.015,an).multiply(MT(0,-.055,0)),wd)}
        if(jet>0&&fi<2)for(let k=0;k<=nb;k+=1){const X=-len/2+len*k/nb;A.add('timber',wbox(.13,.16,jet+.3),F.clone().multiply(MT(X*.97,-.16,-jet*.4)),wd)}}
      const slots=max(1,floor(len/(lod?1.85:2.3)));for(let k=0;k<slots;k++){const X=-len/2+len*(k+.5)/slots+r.s(.08);
        if(L.ground&&fi===doorFace&&abs(X-doorX)<1.25)continue;if(r()<(L.ground?.45:.2)||(!lod&&r()<.3))continue;
        const ww=r.r(.62,.95)*(L.ground?.95:1),wh=r.r(1,1.35),wy=L.ground?1.05:L.h*.5-wh*.48;const lit=r()<(o.lit??.62)?r.r(.55,1.25):0;
        addWindow(A,FQ(X,wy,.035),ww,wh,{arch:ak,lit,seed:r(),frame:L.ground||stone?'trim':'timber',col:L.ground||stone?[.5,.47,.43]:wd,shutters:lod&&!L.ground&&shut&&slots<4?shut:null,lod});
        if(lod>1&&!L.ground&&fi===0&&r()<.32){const fm=FQ(X,wy-.34,.24);A.add('timber',wbox(ww+.2,.2,.24),fm,wd);for(let q=0;q<14;q++){const bm=fm.clone().multiply(MT(r.s(ww*.55),.24+r.s(.08),r.s(.1)));A.add('leafy',ball2,bm.multiply(MT(0,0,0,r()*3,r()*3,0,[.09,.07,.08])),tone(r,[.045,.1,.035],.3));if(q%3===0)A.add('leafy',ball2,fm.clone().multiply(MT(r.s(ww*.55),.32+r.s(.05),r.s(.12),0,0,0,[.05,.045,.05])),r.pick([[.5,.08,.1],[.6,.55,.45],[.55,.2,.28]]))}}}})});
  // door with a stone surround and a lantern beside it
  const DM=P(doorX,0,d/2+.03);const dw=1.15,dh=2.25;
  const out=arch(dw,dh,r()<.6?'round':'point');
  {const sh=new THREE.Shape(out.map(q=>new THREE.Vector2(q[0],q[1])));const dg=fromBuf(new THREE.ExtrudeGeometry(sh,{depth:.06,bevelEnabled:false}));A.add('timber',dg,DM.clone(),tone(r,[.19,.105,.055],.25))}
  if(lod){for(let k=0;k<out.length;k++){const a=out[k],b=out[(k+1)%out.length],dx=b[0]-a[0],dy=b[1]-a[1];if(k===0)continue;A.add('trim',wbox(hypot(dx,dy)+.12,.2,.22),DM.clone().multiply(MT((a[0]+b[0])/2,(a[1]+b[1])/2,.04,0,0,Math.atan2(dy,dx))).multiply(MT(0,-.14,0)),[.46,.43,.4])}
    for(const Y2 of[.55,1.5]){A.add('iron',wbox(.8,.07,.03),DM.clone().multiply(MT(-.1,Y2,.07)),[.03,.028,.025])}A.add('gold',ball,DM.clone().multiply(MT(.34,1.05,.1,0,0,0,.045)),[.5,.35,.12]);
    A.add('trim',wbox(1.7,.22,.7),DM.clone().multiply(MT(0,-.12,.3)),[.38,.36,.33]);
    const lx=(doorX>0?-1:1)*(dw*.5+.45);
    A.add('iron',wbox(.05,.05,.42),P(doorX+lx,2.55,d/2+.2),[.04,.035,.03]);
    const lp=lantern(A,P(doorX+lx,2.22,d/2+.4),.72);addLamp(lp,{i:r.r(1.6,2.6),r:8,map:1});addHalo(lp,.45,[1,.55,.2],.4)}
  else addLamp(P(doorX,2,d/2+1.2).elements?V(0,0,0).setFromMatrixPosition(P(doorX,2,d/2+1.2)):V(x,y,z),{i:1.6,r:9});
  // balcony
  if(lod>1&&floors>1&&r()<.28){const L=levels[1],bx=r.s(w*.2),bm=P(bx,L.y,L.d/2+.45);A.add('timber',wbox(2.2,.14,.95),bm,wd);for(let k=0;k<=8;k++)A.add('timber',wbox(.07,.95,.07),bm.clone().multiply(MT(-1.05+k*.2625,.1,.43)),wd);A.add('timber',wbox(2.28,.09,.12),bm.clone().multiply(MT(0,1.05,.43)),wd);for(const s of[-1,1])A.add('timber',wbox(.1,1.1,.1),bm.clone().multiply(MT(s*.95,-.75,-.2,.75,0,0)),wd)}
  // hanging shop sign and awning
  if(lod>1&&(o.shop??r()<.3)){const sx=doorX+(doorX>0?-1.5:1.5),sm=P(sx,2.85,d/2+.1);A.add('iron',wbox(.05,.05,1.05),sm.clone().multiply(MT(0,.44,.45)),[.04,.035,.03]);
    A.add('iron',tube([[0,0,0],[0,.36,.45],[0,.45,.95]],.018,4),sm.clone(),[.04,.035,.03]);
    A.add('timber',wbox(.07,.6,.72),sm.clone().multiply(MT(0,-.3,.6)),tone(r,[.24,.13,.06],.3));for(const s of[-1,1]){A.add('gold',ball,sm.clone().multiply(MT(s*.045,0,.6,0,0,0,[.02,.17,.17])),[.55,.38,.12])}
    const am=P(sx,2.55,d/2+.55,.42,0,0);A.add('cloth',wbox(2.1,.05,1.15),am,r.pick([[.2,.045,.035],[.05,.09,.17],[.06,.13,.08]]));
    A.add('timber',wbox(1.9,.9,.5),P(sx,0,d/2+.35),wd);for(let q=0;q<16;q++)A.add('cloth',ball2,P(sx+r.s(.8),.98,d/2+.35+r.s(.18),0,0,0,.09),tone(r,r.pick([[.28,.12,.03],[.18,.03,.02],[.1,.16,.03],[.3,.22,.1]]),.2))}
  HOUSES.push({x,z,r:hypot(w,d)/2})}
function archMats(){
  surf('hstone',{kind:'stone',vc:1,bh:.32,bw:.55,moss:.82,rep:.5});
  surf('castle',{kind:'stone',vc:1,bh:.95,bw:1.9,moss:.86,rep:.2,emit:`{float up=exp(-max(vWP.y-57.,0.)/27.);float pat=smoothstep(.42,.75,fbm(vWP*vec3(.2,.022,.2)));
    float face=.3+.7*clamp(dot(triN,normalize(vec3(.1,-.25,1.)))*.9+.35,0.,1.);
    totalEmissiveRadiance+=diffuseColor.rgb*(lampLight(vWP,triN)*1.3+vec3(1.,.45,.11)*(up*(.16+pat*3.6)*face+.012));}`});
  surf('trim',{kind:'rock',vc:1,rep:.6,moss:.8});
  surf('plaster',{kind:'plaster',vc:1,rep:.34});
  surf('timber',{kind:'wood',vc:1,rough:.8});
  surf('roof',{kind:'roof',vc:1,bh:.3,bw:.34,rough:.66,moss:.82});
  surf('croof',{kind:'roof',vc:1,bh:.6,bw:.62,rough:.42,moss:.7,env:1.6});
  surf('iron',{vc:1,metal:.7,rough:.45});surf('gold',{vc:1,metal:.9,rough:.34,env:2.2});surf('cloth',{vc:1,rough:.95,side:THREE.DoubleSide});surf('leafy',{vc:1,rough:.7});
  const fl=new THREE.MeshBasicMaterial({color:new THREE.Color(5.2,2.5,.8)});MATS.flame=fl}
