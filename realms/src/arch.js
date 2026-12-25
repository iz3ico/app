import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {V3,RNG,TAU,clamp,lerp,sstep,noise,mat,mesh,inst} from './lib.js';
import {H,streamD,WY} from './land.js';
import {COL,tube} from './veg.js';
import {flowerTex} from './tex.js';

export const TOWER={x:-.05,z:-.4};
/* shaft radius by height (from the art) */
const SH=[[-.5,2.35],[.4,2.2],[1.5,2.02],[3,1.78],[4.5,1.64],[7,1.55],[9.6,1.46],[11.7,1.24],[13.2,1.22],[14.8,1.36],[16.4,1.55]];
export const shaftR=y=>{if(y<=SH[0][0])return SH[0][1];for(let i=0;i<SH.length-1;i++){const a=SH[i],b=SH[i+1];if(y<=b[0])return lerp(a[1],b[1],(y-a[0])/(b[0]-a[0]))}return SH[SH.length-1][1]};

const windows=[];
export function buildArch(tex,veg){
  const G=new T.Group(),R=RNG(17);
  const rep=(t,x,y)=>{const c=t.clone();c.wrapS=c.wrapT=T.RepeatWrapping;c.repeat.set(x,y);c.needsUpdate=true;return c};
  const brickM=mat({map:tex.brick_c,normalMap:tex.brick_n,normalScale:new T.Vector2(1.2,1.2),roughnessMap:tex.brick_r,roughness:1,color:0xffe0c4,moss:.05,key:'br'});brickM.color.setRGB(1.55,1.14,1.04);
  const stoneM=mat({map:tex.rock_c,normalMap:tex.rock_n,color:0xc9b49a,roughness:.92,moss:.35,key:'st'});
  const woodM=mat({color:0x7a3f22,normalMap:tex.bark_n,normalScale:new T.Vector2(.45,.45),roughness:.72,key:'wd'});
  const woodL=mat({color:0xb4692c,normalMap:tex.bark_n,normalScale:new T.Vector2(.35,.35),roughness:.68,key:'wd2'});
  const plaster=mat({color:0xd9b872,normalMap:tex.rock_n,normalScale:new T.Vector2(.25,.25),roughness:.95,key:'pl'});
  const slate=mat({color:0xffffff,normalMap:tex.rock_n,normalScale:new T.Vector2(.5,.5),roughness:.68,moss:.12,key:'sl'});
  const gold=mat({color:0xe0a83c,metalness:.85,roughness:.32,noSnow:true,key:'gd'});
  const glass=new T.MeshStandardMaterial({color:0x10161c,roughness:.08,metalness:.6,emissive:0xffa13c,emissiveIntensity:0});
  G.userData.glass=glass;
  const M4=new T.Matrix4(),Q=new T.Quaternion();
  const box=(w,h,d,m,p,ry=0,rx=0,rz=0,round=.02,parent=G)=>{const g=round?new RoundedBoxGeometry(w,h,d,2,Math.min(round,w/3,h/3,d/3)):new T.BoxGeometry(w,h,d);const x=mesh(g,m);x.position.copy(p);x.rotation.set(rx,ry,rz,'YXZ');parent.add(x);return x};
  const lathe=(prof,m,seg=72,uRep=6,vScale=.5)=>{const pos=[],uv=[],idx=[];let L=0;for(let i=0;i<prof.length;i++){const[y,r]=prof[i];if(i)L+=Math.hypot(y-prof[i-1][0],r-prof[i-1][1]);for(let j=0;j<=seg;j++){const a=j/seg*TAU;pos.push(Math.sin(a)*r,y,Math.cos(a)*r);uv.push(j/seg*uRep,L*vScale)}}
    for(let i=0;i<prof.length-1;i++)for(let j=0;j<seg;j++){const a=i*(seg+1)+j,b=a+seg+1;idx.push(a,a+1,b,a+1,b+1,b)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const x=mesh(g,m);x.position.set(TOWER.x,0,TOWER.z);G.add(x);return x};
  const onT=(a,r,y)=>V3(TOWER.x+Math.sin(a)*r,y,TOWER.z+Math.cos(a)*r);
  /* ── shaft ── */
  const prof=[];for(let y=-.5;y<=16.4;y+=.3)prof.push([y,shaftR(y)]);lathe(prof,brickM,80,5,.45);
  { // individual stones standing proud of the wall
    const sg=new RoundedBoxGeometry(1,1,1,1,.18);const list=[];
    for(let i=0;i<1500;i++){const y=R()<.3?R.r(-.2,2.2):R.r(.2,14.4),a=R()*TAU,r=shaftR(y)-.012;const low=y<1.8;
      const t=R.r(.75,1.12);list.push({p:onT(a,r,y),ry:a,sx:R.r(.18,low?.5:.3),sy:R.r(.075,low?.24:.11),sz:R.r(.05,low?.16:.07),c:[.66*t,.4*t*R.r(.92,1.08),.27*t]})}
    G.add(inst(sg,mat({color:0xffffff,normalMap:tex.rock_n,roughness:.92,moss:.2,key:'sb'}),list))}
  /* narrow slit windows up the stair */
  for(const[a,y]of[[.55,5.4],[-.35,9.2],[.3,13]]){const r=shaftR(y);box(.34,.8,.2,glass,onT(a,r-.02,y),a);box(.56,.14,.3,stoneM,onT(a,r+.05,y+.52),a);box(.56,.12,.34,stoneM,onT(a,r+.07,y-.46),a);for(const s of[-1,1])box(.1,.92,.26,stoneM,onT(a+s*.23/r,r+.04,y),a)}
  /* ── corbelled crown ── */
  lathe([[14.2,1.34],[14.35,1.52],[14.5,1.38]],stoneM,72,8,.6);
  lathe([[14.5,1.36],[15.2,1.42],[15.8,1.7],[16.2,2.1]],woodM,64,5,.4);
  { const sh=new T.Shape();sh.moveTo(0,0);sh.lineTo(.14,0);sh.bezierCurveTo(.2,.65,.45,1.05,1.05,1.45);sh.lineTo(1.08,1.75);sh.lineTo(0,1.75);sh.closePath();
    const cg=new T.ExtrudeGeometry(sh,{depth:.2,bevelEnabled:true,bevelThickness:.025,bevelSize:.025,bevelSegments:2,curveSegments:10});cg.translate(0,0,-.1);cg.rotateY(-Math.PI/2);
    const list=[];for(let i=0;i<22;i++){const a=(i+.5)/22*TAU;list.push({p:onT(a,1.36,14.45),ry:a})}G.add(inst(cg,woodL,list))}
  const ring=(y,r,t,m)=>{const x=mesh(new T.TorusGeometry(r,t,10,96),m);x.rotation.x=Math.PI/2;x.position.set(TOWER.x,y,TOWER.z);G.add(x)};
  lathe([[16.15,2.1],[16.2,2.52],[16.42,2.55],[16.5,2.36],[16.62,2.34]],woodM,80,8,.8);ring(16.2,2.48,.07,woodL);ring(16.45,2.53,.05,gold);
  lathe([[16.62,2.22],[18.05,2.22]],plaster,80,6,.5);ring(16.7,2.26,.07,woodM);ring(17.95,2.3,.09,woodL);
  const win=(p,ry,w,h,depth=.16,par=G)=>{ // recessed, mullioned window
    const g=new T.Group();g.position.copy(p);g.rotation.y=ry;par.add(g);
    box(w,h,.05,glass,V3(0,0,-depth*.3),0,0,0,0,g);
    for(const s of[-1,1]){box(.09,h+.16,depth+.08,woodM,V3(s*(w/2+.04),0,0),0,0,0,.02,g);box(.035,h,.05,plaster,V3(s*w/6,0,0),0,0,0,0,g)}
    box(w+.24,.1,depth+.14,woodL,V3(0,h/2+.06,.02),0,0,0,.02,g);box(w+.28,.1,depth+.2,woodL,V3(0,-h/2-.06,.05),0,0,0,.02,g);
    box(w,.035,.05,plaster,V3(0,h*.08,0),0,0,0,0,g);return g};
  for(let i=0;i<14;i++){const a=(i+.5)/14*TAU;box(.12,1.35,.12,woodM,onT(a,2.23,17.32),a)}
  for(const a of[-.62,.66,2.5,-2.4]){ // projecting bay windows
    const c=onT(a,2.38,17.3);box(1.0,1.25,.42,woodM,onT(a,2.3,17.3),a);win(onT(a,2.55,17.34),a,.74,.92,.14);box(1.14,.14,.62,woodL,onT(a,2.4,16.62),a);box(.8,.22,.34,woodM,onT(a,2.36,16.45),a)}
  for(const a of[-.14,.2,1.45,-1.45,3.14]){win(onT(a,2.24,17.32),a,.3,.66,.1);for(const s of[-1,1])box(.17,.72,.05,woodM,onT(a+s*.16,2.25,17.32),a+s*.16)}
  /* ── conical roof: every slate laid ── */
  const RP=[[17.95,3.0],[18.25,2.55],[18.65,1.98],[19.2,1.55],[20.1,1.12],[21.0,.68],[21.8,.36],[22.5,.1]];
  const rAt=y=>{for(let i=0;i<RP.length-1;i++){const a=RP[i],b=RP[i+1];if(y<=b[0])return lerp(a[1],b[1],(y-a[0])/(b[0]-a[0]))}return .1};
  lathe(RP.map(([y,r])=>[y,r-.07]),mat({color:0x2a2a2c,roughness:.9,key:'ru'}),48);
  lathe([[18.02,2.2],[17.97,3.0]],woodM,80,10,1);ring(17.99,2.99,.06,woodL);
  const tileG=(()=>{const s=new T.Shape();s.moveTo(-.5,.5);s.lineTo(.5,.5);s.lineTo(.5,-.2);s.quadraticCurveTo(.42,-.5,0,-.5);s.quadraticCurveTo(-.42,-.5,-.5,-.2);s.closePath();const g=new T.ExtrudeGeometry(s,{depth:.09,bevelEnabled:false,curveSegments:3});g.translate(0,0,-.045);
    const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)*.3+.5,p.getY(i)*.3+.5);return g})();
  const tiles=[];const tc=()=>{const t=R.r(.65,1.25),w=R();return w<.12?[.15*t,.14*t,.09*t]:[.115*t,.112*t,.108*t]};
  { let y=18.0,row=0;while(y<22.3){const r=rAt(y),r2=rAt(y+.05);const slope=Math.atan2(r-r2,.05);const n=Math.max(7,Math.round(TAU*r/.25));
      for(let i=0;i<n;i++){const a=(i+(row%2)*.5+R.s(.06))/n*TAU;const e=new T.Euler(-slope,a,R.s(.05),'YXZ');const q=new T.Quaternion().setFromEuler(e);
        const m=new T.Matrix4().compose(onT(a,r+.01,y),q,V3(TAU*r/n*1.06,.34,.5));tiles.push({m,c:tc()})}
      y+=.19*Math.cos(slope)+.015;row++}}
  lathe([[21.62,.5],[21.68,.52],[21.95,.4],[22.0,.36]],gold,32);
  lathe([[22.35,.2],[22.55,.22],[22.7,.09],[22.85,.16],[23.0,.06],[23.6,.012]],gold,20);
  /* ── cottage ── */
  const gableRoof=(o)=>{ // house: centre of front gable base, yaw, half width, eave y, ridge y, length
    const{p,yaw,w,eave,ridge,len,over=.35,face=true,walls=true,wall=plaster}=o;const g=new T.Group();g.position.set(p.x,p.y,p.z);g.rotation.y=yaw;G.add(g);
    const rise=ridge-eave,slope=Math.atan2(rise,w),sl=Math.hypot(w,rise)+over;
    if(walls){box(w*2,eave+.4,len,wall,V3(0,eave/2-.2,-len/2),0,0,0,0,g);
      const sh=new T.Shape();sh.moveTo(-w,0);sh.lineTo(w,0);sh.lineTo(0,rise);sh.closePath();const tg=new T.ExtrudeGeometry(sh,{depth:len,bevelEnabled:false});const tm=mesh(tg,wall);tm.position.set(0,eave,-len);g.add(tm);
      for(const x of[-w,-w*.45,w*.45,w])box(.13,eave+.3,.1,woodM,V3(x,eave/2-.1,.03),0,0,0,.02,g);
      box(w*2+.1,.16,.14,woodL,V3(0,eave,.04),0,0,0,.02,g);box(w*2+.1,.2,.14,woodM,V3(0,.05,.03),0,0,0,.02,g)}
    g.updateMatrixWorld();
    for(const s of[-1,1]){ // two slopes
      const base=V3(0,ridge,-len/2);const d=V3(s*Math.cos(slope),-Math.sin(slope),0);const nrm=V3(s*Math.sin(slope),Math.cos(slope),0);
      const deck=box(sl,.09,len+over,woodM,base.clone().addScaledVector(d,sl/2).addScaledVector(nrm,.0),0,0,-s*slope,0,g);
      const along=V3(0,0,1);const basis=new T.Matrix4().makeBasis(s>0?V3(0,0,-1):along,V3().copy(d).negate(),nrm);const q=new T.Quaternion().setFromRotationMatrix(basis);
      let row=0;for(let t=sl-.1;t>.04;t-=.17,row++){const n=Math.ceil((len+over)/.21);for(let i=0;i<n;i++){const zz=-len-over/2+(i+(row%2)*.5)*(len+over)/n+.05;
        const lp=V3(0,ridge,zz).addScaledVector(d,t).addScaledVector(nrm,.085+R()*.012);const qq=q.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(.1,0,R.s(.05))));
        const m=new T.Matrix4().compose(lp,qq,V3((len+over)/n*1.05,.28,.42));m.premultiply(g.matrixWorld);tiles.push({m,c:tc()})}}
      // bargeboard along the front gable edge
      box(sl+.05,.2,.11,woodL,V3(0,ridge,over/2+.02).addScaledVector(d,sl/2),0,0,-s*slope,.03,g);
      box(sl,.07,.14,woodM,V3(0,ridge-.14,over/2).addScaledVector(d,sl/2),0,0,-s*slope,.02,g)}
    box(.2,.14,len+over+.1,woodM,V3(0,ridge+.06,-len/2),0,0,0,.05,g);box(.1,.5,.1,woodM,V3(0,ridge+.2,over/2),0,0,0,.03,g);
    return g};
  const yaw=.62,dir=V3(Math.sin(yaw),0,Math.cos(yaw));
  const gc=V3(3.12,0,3.6);
  const main=gableRoof({p:gc,yaw,w:1.55,eave:2.45,ridge:5.5,len:4.4});
  win(V3(0,3.1,.1),0,.66,.82,.14,main);box(.9,.09,.3,woodM,V3(0,2.62,.14),0,0,0,.02,main);
  /* long low wing with plank walls */
  const wing=(x0,x1,z0,z1,h)=>{const cx=(x0+x1)/2,cz=(z0+z1)/2,w=x1-x0,d=z1-z0;
    box(w,h+.5,d,woodM,V3(cx,h/2-.25,cz),0,0,0,0);
    for(let y=.08;y<h-.06;y+=.17)box(w+.04,.15,.05,woodL,V3(cx,y,z1+.02),0,0,R.s(.004),.015);
    for(let x=x0;x<=x1+.01;x+=w/6)box(.13,h+.1,.14,woodM,V3(x,h/2,z1+.04));
    box(w+.2,.14,.3,woodL,V3(cx,h+.02,z1+.05))};
  wing(-3.35,5.35,1.3,4.35,1.3);
  { // pent roof of the wing
    const x0=-3.55,x1=5.55,z0=2.0,z1=4.95,y0=2.25,y1=1.35;const a=Math.atan2(y0-y1,z1-z0),L=Math.hypot(y0-y1,z1-z0);
    box(x1-x0,.08,L,woodM,V3((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),0,a,0,0);
    const q=new T.Quaternion().setFromEuler(new T.Euler(a-Math.PI/2,0,0));let row=0;for(let t=L-.08;t>0;t-=.17,row++){const n=Math.round((x1-x0)/.22);for(let i=0;i<n;i++){const x=x0+(i+.5+(row%2)*.5)*(x1-x0)/n;if(x>x1)continue;
      const p=V3(x,y0-Math.sin(a)*t+.08,z0+Math.cos(a)*t);tiles.push({m:new T.Matrix4().compose(p,q.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(.1,0,R.s(.06)))),V3((x1-x0)/n*1.05,.28,.42)),c:tc()})}}}
  for(const x of[1.75,4.55]){win(V3(x,.66,4.44),0,.62,.6,.12)}
  /* porch + door */
  const porch=gableRoof({p:V3(3.3,0,5.05),yaw:.16,w:.68,eave:1.6,ridge:2.85,len:1.3,over:.22,walls:false});
  for(const s of[-1,1])box(.16,1.75,.16,woodM,V3(s*.6,.78,-.05),0,0,0,.03,porch);
  { const s=new T.Shape();s.moveTo(-.4,0);s.lineTo(.4,0);s.lineTo(.4,1.1);s.quadraticCurveTo(.36,1.55,0,1.62);s.quadraticCurveTo(-.36,1.55,-.4,1.1);s.closePath();
    const dg=new T.ExtrudeGeometry(s,{depth:.1,bevelEnabled:true,bevelSize:.02,bevelThickness:.02});const d=mesh(dg,mat({color:0x4a5a44,normalMap:tex.bark_n,roughness:.7,key:'door'}));d.position.set(0,0,-.65);porch.add(d);
    for(const x of[-.2,0,.2])box(.018,1.45,.03,woodM,V3(x,.72,-.52),0,0,0,0,porch);for(const y of[.35,1.05])box(.62,.06,.03,mat({color:0x2a2622,metalness:.7,roughness:.45,key:'iron'}),V3(-.06,y,-.51),0,0,0,0,porch);
    const kn=mesh(new T.SphereGeometry(.045,10,8),gold);kn.position.set(.24,.72,-.5);porch.add(kn)}
  for(let i=0;i<3;i++)box(1.5-i*.2,.14,.42,stoneM,V3(3.45,-.02+(2-i)*.07,5.05+i*.33),.16,0,0,.05);
  /* foundation stones */
  { const sg=new RoundedBoxGeometry(1,1,1,2,.2),list=[];for(let x=-3.4;x<5.4;x+=R.r(.3,.5))list.push({p:V3(x,H(x,4.45)+.05,4.43),sx:R.r(.34,.5),sy:R.r(.2,.34),sz:.24,ry:R.s(.1),c:[.3*R.r(.8,1.2),.26,.21]});G.add(inst(sg,stoneM,list))}
  /* annex roof at the right */
  gableRoof({p:V3(5.1,0,3.2),yaw:1.25,w:.95,eave:1.15,ridge:2.25,len:1.6,over:.25,wall:woodM});
  G.add(inst(tileG,slate,tiles));
  /* ── ivy: creeping up the tower & over the roof, with tiny blossoms ── */
  { const C=new veg.Cards(),F=new veg.Cards(),Ri=RNG(23);const stems=[];
    const leafAt=(p,n,s)=>{const d=V3(Ri.s(1),Ri.s(1)-.4,Ri.s(1));d.addScaledVector(n,-d.dot(n)).normalize();C.add(p.clone().addScaledVector(n,Ri.r(.02,.14)),d,n.clone().add(V3(Ri.s(.5),Ri.s(.5),Ri.s(.5))).normalize(),s,s,p.clone().addScaledVector(n,-.8),.15,.12);
      if(Ri()<.075)F.add(p.clone().addScaledVector(n,.17),d,n,.2,.2,p.clone().addScaledVector(n,-.8),.2,0)};
    // coverage mask on the shaft, painted like the art: thick at the foot and left, bands up to the crown
    const cov=(a,y)=>{const u=Math.atan2(Math.sin(a),Math.cos(a));const g=(a0,y0,sa,sy)=>Math.exp(-(((Math.atan2(Math.sin(u-a0),Math.cos(u-a0)))/sa)**2+((y-y0)/sy)**2));
      return g(-1.0,2,1.1,4.5)*1.5+g(-.45,7,.5,3.5)+g(-.15,10.5,.45,2.4)+g(.55,13,.55,2.2)+g(1.25,9,.45,4)+g(-1.6,11,.8,4)+g(2.6,6,1,6)+g(0,.8,2.4,1.4)*.8+g(-.2,14,1.6,.9)*.7+(noise(u*3.1+4,y*.9)-.5)*1.1+(noise(u*9,y*3.3)-.5)*.6-.66};
    for(let i=0,n=0;i<60000&&n<3600;i++){const a=Ri()*TAU,y=Math.pow(Ri(),1.15)*14.6;const c=cov(a,y);if(c<.12||Ri()>c*1.4)continue;n++;const nn=V3(Math.sin(a),.1,Math.cos(a)).normalize();leafAt(onT(a,shaftR(y)+.03,y),nn,Ri.r(.26,.46))}
    for(let i=0;i<1100;i++){const a=Ri()*TAU,[y,r]=Ri()<.45?[16.55+Ri.s(.14),2.55]:Ri()<.5?[18.0-Math.pow(Ri(),2)*.9,2.27]:[15+Ri()*1.3,0];const rr=r||lerp(1.45,2.3,(y-15)/1.3);if(noise(a*4,y*2)<.45)continue;leafAt(onT(a,rr,y),V3(Math.sin(a),.2,Math.cos(a)).normalize(),Ri.r(.22,.36))}
    // vines on the roofs
    main.updateMatrixWorld();const slope=Math.atan2(3.05,1.55);
    for(let i=0;i<1900;i++){const t=Ri()*3.4,z=-Ri()*4.6+.1;if(noise(t*1.8,z*1.5)+(-z*.14)+(t>2.4?.2:0)<.66)continue;const n=V3(-Math.sin(slope),Math.cos(slope),0);const p=V3(-Math.cos(slope)*t,5.5-Math.sin(slope)*t,z).addScaledVector(n,.13).applyMatrix4(main.matrixWorld);leafAt(p,n.clone().transformDirection(main.matrixWorld),Ri.r(.2,.34))}
    for(let i=0;i<1500;i++){const x=Ri.r(-3.6,3),z=Ri.r(2.1,5);if(noise(x*1.6,z*2)-(x>0?x*.11:0)<.42)continue;leafAt(V3(x,2.25-(z-2)*.305+.13,z),V3(0,.95,.3),Ri.r(.22,.38))}
    for(let k=0;k<9;k++){let a=Ri.r(-1.9,.6),y=0;const pts=[];while(y<Ri.r(9,15)){pts.push(onT(a,shaftR(y)+.02,y));y+=.8;a+=Ri.s(.16)}if(pts.length>2)G.add(mesh(tube(pts,pts.map((_,i)=>.06*(1-i/pts.length)+.012),5,{}),veg.barkM))}
    G.add(mesh(C.geo(),veg.M.ivy));G.add(mesh(F.geo(),veg.leafM(flowerTex("#f4efd0","#e6c23c",5),.9,.02,"ivf")))}
  /* ── red rowing boat ── */
  { const boat=new T.Group();const red=mat({color:0x9e2413,normalMap:tex.bark_n,normalScale:new T.Vector2(.3,.3),roughness:.45,key:'boat',side:T.DoubleSide});
    const N=28,M=10,pos=[],uv=[],idx=[];for(let i=0;i<=N;i++){const t=i/N*2-1,w=.5*Math.pow(Math.max(0,1-t*t*(t>0?1:.75)),.65),sheer=.36+t*t*.13;for(let j=0;j<=M;j++){const a=j/M*Math.PI-Math.PI/2;pos.push(t*1.2,sheer-Math.pow(Math.max(0,Math.cos(a)),.7)*sheer*.98,Math.sin(a)*w);uv.push(i/N*2,j/M)}}
    for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i*(M+1)+j,b=a+M+1;idx.push(a,b,a+1,a+1,b,b+1)}
    const bg=new T.BufferGeometry();bg.setAttribute('position',new T.Float32BufferAttribute(pos,3));bg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));bg.setIndex(idx);bg.computeVertexNormals();boat.add(mesh(bg,red));
    for(const s of[-1,1]){const pts=[];for(let i=0;i<=N;i++){const t=i/N*2-1;pts.push(V3(t*1.2,.36+t*t*.13,s*.5*Math.pow(Math.max(0,1-t*t*(t>0?1:.75)),.65)))}boat.add(mesh(tube(pts,pts.map(()=>.033),7,{}),woodL))}
    for(const x of[-.45,.35])box(.2,.035,.86,woodL,V3(x,.25,0),0,0,0,.01,boat);
    box(1.5,.03,.45,woodM,V3(0,.07,0),0,0,0,0,boat);
    boat.position.set(2.35,WY-.1,16.2);boat.rotation.y=.06;G.add(boat);G.userData.boat=boat}
  /* collision */
  COL.push([TOWER.x,TOWER.z,2.3],[1.6,2.6,1.9],[-1.6,2.8,1.8],[4.2,3.0,1.6],[3.1,1.6,1.8]);
  return G}
