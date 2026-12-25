import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {V3,RNG,TAU,clamp,lerp,sstep,noise,mat,mesh,inst,P} from './lib.js';
import {H,streamD,pathX,WY} from './land.js';
import * as X from './tex.js';
export const COL=[]; // [x,z,r] blockers

/* tapered tube along points */
export function tube(pts,rad,seg,{uk=1,vk=.35,sway=0,flare=0,seed=1}={}){
  const pos=[],nor=[],uv=[],sw=[],idx=[];let L=0,N=null;const R=RNG(seed);
  for(let i=0;i<pts.length;i++){const t=V3().subVectors(pts[Math.min(i+1,pts.length-1)],pts[Math.max(i-1,0)]).normalize();
    if(!N)N=V3().crossVectors(t,Math.abs(t.y)<.9?V3(0,1,0):V3(1,0,0)).normalize();else N.addScaledVector(t,-N.dot(t)).normalize();
    const B=V3().crossVectors(t,N);if(i)L+=pts[i].distanceTo(pts[i-1]);
    for(let j=0;j<=seg;j++){const a=j/seg*TAU,n=V3().addScaledVector(N,Math.cos(a)).addScaledVector(B,Math.sin(a));
      let r=rad[i];if(flare){const f=Math.exp(-L*1.6);r*=1+f*flare*(.6+.8*Math.max(0,Math.sin(a*5+seed)))}
      r*=1+(noise(j%seg*3.1+seed,L*2.3)-.5)*.12;
      pos.push(pts[i].x+n.x*r,pts[i].y+n.y*r,pts[i].z+n.z*r);nor.push(n.x,n.y,n.z);uv.push(j/seg*uk,L*vk);sw.push(sway*i/(pts.length-1))}}
  for(let i=0;i<pts.length-1;i++)for(let j=0;j<seg;j++){const a=i*(seg+1)+j,b=a+seg+1;idx.push(a,a+1,b,a+1,b+1,b)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('sway',new T.Float32BufferAttribute(sw,1));g.setIndex(idx);return g}

/* leaf card: bent quad, normals puffed out from a clump centre */
class Cards{
  constructor(){this.p=[];this.n=[];this.u=[];this.s=[];this.i=[]}
  add(c,dir,up,w,h,cen,sway,bend=.18){
    const x=V3().crossVectors(dir,up).normalize(),nn=V3().crossVectors(x,dir).normalize();const b=this.p.length/3;
    for(let j=0;j<=1;j++)for(let i=0;i<=2;i++){const fx=i/2-.5,fy=j-.5;const p=V3().copy(c).addScaledVector(x,fx*w).addScaledVector(dir,fy*h).addScaledVector(nn,(i===1?bend:-bend*.3)*w);
      this.p.push(p.x,p.y,p.z);const n=V3().subVectors(p,cen).normalize().multiplyScalar(1).addScaledVector(nn,.25).add(V3(0,.45,0)).normalize();this.n.push(n.x,n.y,n.z);this.u.push(i/2,j);this.s.push(sway)}
    for(let i=0;i<2;i++){const a=b+i,d=a+3;this.i.push(a,a+1,d,a+1,d+1,d)}}
  geo(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.setAttribute('sway',new T.Float32BufferAttribute(this.s,1));g.setIndex(this.i);return g}
}
const rdir=R=>{const a=R()*TAU,y=R.s(1),r=Math.sqrt(1-y*y);return V3(r*Math.cos(a),y,r*Math.sin(a))};
function clump(C,R,cen,rad,n,size,sq=.7){for(let k=0;k<n;k++){const d=rdir(R),r=Math.pow(R(),.4);const p=V3(d.x*rad*r,d.y*rad*sq*r,d.z*rad*r).add(cen);
  const out=V3().copy(d).addScaledVector(rdir(R),.8).normalize();const dir=rdir(R);dir.addScaledVector(out,-dir.dot(out)).normalize();
  C.add(p,dir,out,size*R.r(.75,1.3),size*R.r(.75,1.3),cen,clamp(.3+r*.7))}}
/* generic tree: returns {wood, leaves} in local space, base at origin */
export function tree(seed,o){
  const R=RNG(seed),{h=18,r=.3,kind='birch',crown=.35,cards=1}=o;const wood=[],C=new Cards();
  const lean=V3(R.s(.04),0,R.s(.04));const pts=[],rad=[];const NS=14;
  for(let i=0;i<=NS;i++){const t=i/NS;pts.push(V3(lean.x*h*t+Math.sin(t*5+seed)*r*.5*t,h*t-.3,lean.z*h*t+Math.cos(t*4+seed)*r*.5*t));rad.push(r*(1-t*.86)+.015)}
  wood.push(tube(pts,rad,o.seg||12,{uk:Math.max(1,Math.round(r*5)),vk:.45,flare:.5,seed,sway:.25}));
  const at=t=>{const f=clamp(t)*NS,i=Math.min(NS-1,f|0);return pts[i].clone().lerp(pts[i+1],f-i)};
  const branch=(t,az,len,el,th,droop)=>{const b=at(t),d=V3(Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el));const q=[b],qr=[th];
    for(let k=1;k<=5;k++){const u=k/5;q.push(b.clone().addScaledVector(d,len*u).add(V3(R.s(len*.05),-droop*len*u*u+R.s(len*.04),R.s(len*.05))));qr.push(th*(1-u*.85))}
    wood.push(tube(q,qr,5,{uk:1,vk:.5,sway:.5,seed:seed+k0++}));return q};
  let k0=1;
  if(kind==='pine'){ const base=o.base??.25;const N=o.nb??34;
    for(let i=0;i<N;i++){const t=base+(1-base)*(i/N)*.97,az=i*2.4+R.s(.4),len=(1-t)*h*crown+1.1;const q=branch(t,az,len,R.r(-.18,.12),r*(1-t)*.28+.03,.1);
      for(let k=1;k<=5;k++){const p=q[k],d=q[k].clone().sub(q[k-1]).normalize();const s=len*.34+.35;for(let j=0;j<2*cards;j++){const dd=d.clone().add(V3(R.s(.7),R.s(.2)-.12,R.s(.7))).normalize();C.add(p.clone().addScaledVector(dd,s*.3),dd,V3(R.s(.4),1,R.s(.4)).normalize(),s*R.r(.7,.95),s*R.r(1,1.35),V3(p.x*.2,p.y-1.5,p.z*.2),.6,.1)}}}
    for(let j=0;j<8;j++){const d=V3(R.s(.5),1,R.s(.5)).normalize();C.add(at(1),d,rdir(R),.7,1.4,at(.95),.8)}for(let k=0;k<5;k++){const t=.9+k*.023,y=at(t);for(let j=0;j<Math.ceil(6*cards);j++){const a=j*2.4+k,d=V3(Math.cos(a),-.2,Math.sin(a)).normalize(),s=1.9-k*.28;C.add(y.clone().addScaledVector(d,s*.3),d,V3(0,1,0),s*.8,s*1.1,at(t-.05),.6)}}
  }else if(kind==='snag'){ // tall bare trunk with broken stubs
    for(let i=0;i<22;i++){const t=R.r(.12,.97),az=R()*TAU;branch(t,az,R.r(.25,.8),R.r(-.2,.6),r*.16,0)}
    for(let i=0;i<7;i++){const t=R.r(.68,.98),az=R()*TAU,q=branch(t,az,R.r(2,4.5),R.r(.15,.8),r*.2,-.05);for(let k=2;k<=5;k++)if(R()<.3)clump(C,R,q[k],.7,7*cards,.6)}
  }else{ const base=o.base??.42,N=o.nb??22,birch=kind==='birch';
    for(let i=0;i<N;i++){const t=base+(1-base)*Math.pow(i/N,.95),az=i*2.4+R.s(.7);const len=h*crown*(.45+.75*Math.sin(Math.PI*clamp((t-base)/(1-base)*.85+.1)))*R.r(.7,1.15);
      const q=branch(t,az,len,birch?R.r(.35,.9):R.r(.05,.6),r*(1-t*.75)*.36+.02,birch?.22:.08);
      for(const k of[2,3,4,5]){if(birch&&k<3&&R()<.5)continue;clump(C,R,q[k],len*(birch?.2:.3)+.25,Math.round((birch?9:13)*cards),birch?.62:.95,birch?1.1:.65)}
      if(birch&&R()<.8){const p=q[2],d=rdir(R);d.y=.5;wood.push(tube([p,p.clone().addScaledVector(d,len*.4),p.clone().addScaledVector(d,len*.6).add(V3(0,-.3,0))],[.03,.018,.006],4,{sway:.8}))}}
    clump(C,R,at(.99),h*crown*.35,26*cards,birch?.62:.95,1.2)}
  return{wood:mergeGeometries(wood),leaves:C.geo()}}

export function vegetation(tex,q){
  const g=new T.Group(),R=RNG(5);
  const L={broad:X.sprayTex(1,{col:[78,52,27],n:120,len:52,w:17}),lime:X.sprayTex(2,{col:[60,66,38],n:120,len:52,w:17}),
    birch:X.sprayTex(3,{col:[84,30,42],n:95,len:30,w:11}),dark:X.sprayTex(4,{col:[108,36,19],n:170,len:42,w:13}),
    pine:X.needleTex(5,{col:[92,34,21]}),fir:X.needleTex(6,{col:[112,30,17]}),ivy:X.sprayTex(7,{col:[95,42,23],n:110,len:50,w:24,kind:'heart'}),bush:X.sprayTex(9,{col:[75,55,28],n:190,len:34,w:12})};
  const leafM=(t,leaf=1,wind=.09,key='')=>mat({map:t,alphaTest:.5,alphaToCoverage:q.msaa>0,side:T.DoubleSide,leaf,wind,roughness:.82,key:'lf'+key});
  const M={broad:leafM(L.broad,1.15),lime:leafM(L.lime,1.15),birch:leafM(L.birch,1.25),dark:leafM(L.dark,.8),pine:leafM(L.pine,.7,.05),fir:leafM(L.fir,.6,.05),ivy:leafM(L.ivy,.7,.025),bush:leafM(L.bush,1,.05)};
  const barkM=mat({map:tex.bark_c,normalMap:tex.bark_n,roughness:.95,wind:.05,moss:.55,color:0xc8a890});
  const pineBarkM=mat({map:tex.bark_c,normalMap:tex.bark_n,roughness:.95,wind:.03,moss:.3,color:0xffc49a,key:'pb'});
  const whiteM=mat({map:X.barkWhiteTex(),normalMap:tex.bark_n,normalScale:new T.Vector2(.35,.35),roughness:.8,wind:.05,key:'w'});
  /* keep the afternoon sun's path to the tower, cottage and glade open */
  const shades=(x,z,h)=>{for(const k of[.25,.4,.55,.7,.85,1]){const px=x-h*k*1.15,pz=z-h*k*.73;if(px>-11&&px<9&&pz>-7&&pz<34)return true}return false};
  const put=(t,pos,wm,lm,rot=0,s=1)=>{for(const[geo,m]of[[t.wood,wm],[t.leaves,lm]]){const x=mesh(geo,m,{cast:geo===t.wood||!shades(pos.x,pos.z,20)});x.position.copy(pos);x.rotation.y=rot;x.scale.setScalar(s);g.add(x)}};
  const ground=(x,z,o=0)=>V3(x,H(x,z)+o,z);
  /* ── trees placed from the art ── */
  const c=q.cards;
  put(tree(11,{kind:'snag',h:34,r:.47,cards:c,seg:18}),ground(7.55,7),pineBarkM,M.broad,.4);
  const hero=[ // seed,kind,x,z,h,r,leaf,crown,base
    [21,'birch',-3.3,-11,27,.33,'birch',.24,.38],[22,'birch',5.0,-7,18,.17,'birch',.22,.4],[23,'birch',13,-15,26,.26,'birch',.22,.4],
    [24,'birch',-8,-20,25,.28,'birch',.24,.35],[25,'birch',10.5,-4,21,.2,'birch',.2,.5],
    [31,'pine',-9.8,1.6,23,.5,'fir',.27,.2],[32,'pine',-13,9,21,.45,'pine',.3,.08],[33,'pine',-7.2,-9,17,.34,'fir',.26,.08],
    [34,'pine',-16,-8,26,.55,'pine',.27,.1],[35,'pine',15,2,19,.4,'pine',.26,.3],[36,'broad',-11.5,-16,22,.45,'lime',.3,.3],
    [37,'broad',6.5,-23,15,.3,'lime',.34,.28],[38,'broad',-4,-27,19,.35,'broad',.32,.3],[39,'broad',14,-27,17,.35,'broad',.3,.25],
    [40,'broad',-13.5,23,17,.42,'dark',.34,.5],[41,'broad',12.5,19,18,.4,'broad',.3,.55],[42,'pine',-18,30,20,.45,'fir',.28,.2],[43,'pine',17,33,22,.45,'fir',.28,.2],
    [44,'pine',2.5,-19,11,.2,'pine',.3,.08],[45,'pine',8.5,-13,9,.18,'fir',.3,.05],[46,'pine',-5,-6,8,.16,'fir',.3,.04]];
  for(const[s,kind,x,z,h,r,lf,crown,base]of hero){put(tree(s,{kind,h,r,crown,base,cards:c,nb:kind==='pine'?Math.round(h*1.7):undefined}),ground(x,z),kind==='birch'?whiteM:kind==='pine'?pineBarkM:barkM,M[lf],R()*TAU);COL.push([x,z,r*1.5])}
  /* overhanging boughs that frame the picture */
  const boughs=new Map();const bough=(a,b,lm,n,rad,seed)=>{const Rb=RNG(seed);let C=boughs.get(lm);if(!C)boughs.set(lm,C=new Cards());
    const mid=a.clone().lerp(b,.5).add(V3(0,.7,0));const pts=[a,a.clone().lerp(mid,.6),mid,mid.clone().lerp(b,.55),b];const w=mesh(tube(pts,[.16,.12,.09,.05,.015],6,{sway:.4,seed}),barkM);g.add(w);
    for(let k=1;k<pts.length;k++)for(let j=0;j<3;j++){const p=pts[k-1].clone().lerp(pts[k],j/3).add(V3(Rb.s(rad),Rb.s(rad*.6)-.15,Rb.s(rad)));g.add(mesh(tube([pts[k-1].clone().lerp(pts[k],j/3),p],[.025,.008],4,{sway:.7}),barkM,{cast:false}));clump(C,Rb,p,rad*.75,Math.round(n*c),.5,.6)}};
  bough(P(-160,30,19),P(235,175,21),M.lime,11,.75,3);bough(P(-150,190,21),P(95,310,22),M.lime,10,.65,4);bough(P(-80,-120,18),P(330,-10,20),M.dark,14,1,5);
  bough(P(260,-150,22),P(690,-15,23),M.dark,11,.85,6);bough(P(1180,-20,20),P(850,120,23),M.dark,16,1.1,7);bough(P(1170,380,27),P(790,545,31),M.lime,13,1.0,8);
  bough(P(1180,850,24),P(975,925,26),M.dark,11,.8,9);bough(P(-180,620,27),P(150,700,31),M.dark,14,1.2,10);
  /* the dense dark wall of leaves on the left */
  bough(P(-200,330,38),P(190,400,42),M.dark,16,1.9,11);bough(P(-200,520,40),P(170,610,43),M.broad,16,1.9,12);bough(P(-150,800,39),P(120,880,42),M.dark,15,1.6,13);bough(P(-120,230,34),P(110,300,36),M.broad,13,1.4,14);
  for(const[lm,C]of boughs)g.add(mesh(C.geo(),lm,{cast:false}));
  /* ── forest all around: instanced variants ── */
  const variants=[];const mk=(seed,o,wm,lm,w)=>{const t=tree(seed,{...o,cards:o.cards*c,seg:7});variants.push({t,wm,lm,w,list:[],open:[]})};
  mk(101,{kind:'pine',h:18,r:.34,crown:.27,base:.14,nb:22,cards:.6},pineBarkM,M.fir,3);mk(102,{kind:'pine',h:23,r:.42,crown:.24,base:.22,nb:26,cards:.6},pineBarkM,M.pine,3);
  mk(103,{kind:'broad',h:17,r:.34,crown:.32,base:.3,nb:14,cards:.6},barkM,M.broad,2);mk(104,{kind:'broad',h:14,r:.28,crown:.34,base:.25,nb:13,cards:.6},barkM,M.lime,1);
  mk(105,{kind:'birch',h:21,r:.24,crown:.22,base:.4,nb:15,cards:.55},whiteM,M.birch,2);mk(106,{kind:'broad',h:19,r:.4,crown:.32,base:.2,nb:15,cards:.6},barkM,M.dark,2);
  const bag=variants.flatMap(v=>Array(v.w).fill(v));
  const plant=(x,z,s)=>{const v=bag[R.i(bag.length)];(shades(x,z,17*s)&&R()<.9?v.open:v.list).push({p:ground(x,z,-.1),ry:R()*TAU,s,c:[R.r(.8,1.15),R.r(.85,1.1),R.r(.8,1.05)]})};
  for(let i=0,n=0;i<6000&&n<q.trees;i++){const a=R()*TAU,r=14+Math.pow(R(),.9)*88,x=Math.cos(a)*r,z=Math.sin(a)*r+2;
    if(z>9&&Math.abs(x)<13+(z-9)*.1&&z<70)continue;              // keep the view corridor
    if(z>-16&&z<=9&&Math.abs(x)<13)continue;
    if(z<-10&&z>-60&&x>-1&&x<8+(-z)*.12&&r<60&&R()<.75)continue; // the sunlit gap behind
    if(streamD(x,z)<1.5)continue;
    const hGap=(x>-2&&x<28&&z<-10&&z>-95)?.62:1;plant(x,z,R.r(.65,1.15)*hGap);n++}
  for(const v of variants)for(const[l,c]of[[v.list,true],[v.open,false]]){if(!l.length)continue;g.add(inst(v.t.wood,v.wm,l,{cast:c}));g.add(inst(v.t.leaves,v.lm,l,{cast:c}))}
  /* far canopy: a sea of simple crowns out to the hills */
  {const C=new Cards(),Rf=RNG(61);for(let k=0;k<4;k++){const y=1.5+k*2.1,rr=2.7*(1-k*.2);for(let j=0;j<7;j++){const a=j/7*TAU+k;const d=V3(Math.cos(a)*.35,1,Math.sin(a)*.35).normalize();const nn=V3(Math.cos(a),.2,Math.sin(a));C.add(V3(Math.cos(a)*rr*.5,y+Rf.s(.4),Math.sin(a)*rr*.5),d,nn,rr*1.15,rr*1.5,V3(0,y-2,0),.2)}}
    const far=[];for(let i=0;i<q.far*3&&far.length<q.far;i++){const a=R()*TAU,r=95+Math.pow(R(),1.3)*300,x=Math.cos(a)*r,z=Math.sin(a)*r,y=H(x,z);if(y>70)continue;if([[260,20,92],[-40,330,62],[-190,-330,42],[-270,20,58],[-325,20,45]].some(([a,b,c])=>Math.hypot(x-a,z-b)<c))continue;if(z<-60&&Math.abs(x-18)<22&&r<190)continue;const nz=z<-240&&x<-80;far.push({p:V3(x,y-.5,z),ry:R()*TAU,s:R.r(.9,2.0),c:nz?[4.5,4.2,6.5]:[R.r(.6,1.1),R.r(.7,1.1),R.r(.7,1)]})}
    g.add(inst(C.geo(),M.fir,far,{cast:false}))}
  /* ── ivy climbing the tower and roofs is added by arch via this helper ── */
  return{group:g,M,L,leafM,clump,Cards,whiteM,barkM}}

/* merge nearby vertices: small stones don't need the full scan */
function decimate(g,div){g.computeBoundingBox();const b=g.boundingBox,cell=Math.max(b.max.x-b.min.x,b.max.y-b.min.y,b.max.z-b.min.z)/div;
  const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,ix=g.index,map=new Map(),acc=[],of=new Int32Array(p.count);
  for(let i=0;i<p.count;i++){const k=`${Math.round(p.getX(i)/cell)},${Math.round(p.getY(i)/cell)},${Math.round(p.getZ(i)/cell)},${Math.round(u.getX(i)*6)},${Math.round(u.getY(i)*6)}`;let j=map.get(k);if(j===undefined){j=acc.length;map.set(k,j);acc.push([0,0,0,0,0,0,0,0,0])}of[i]=j;const a=acc[j];
    [p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),u.getX(i),u.getY(i),1].forEach((x,c)=>a[c]+=x)}
  const out=[];for(let i=0;i<ix.count;i+=3){const a=of[ix.getX(i)],c=of[ix.getX(i+1)],d=of[ix.getX(i+2)];if(a!==c&&c!==d&&a!==d)out.push(a,c,d)}
  const r=new T.BufferGeometry(),f=(o,s)=>new T.Float32BufferAttribute(acc.flatMap(a=>a.slice(o,o+s).map(x=>x/a[8])),s);r.setAttribute('position',f(0,3));r.setAttribute('normal',f(3,3));r.setAttribute('uv',f(6,2));r.setIndex(out);return r}
/* ── ground cover ── */
export function cover(tex,models,veg,q){
  const g=new T.Group(),R=RNG(9);const{M,Cards,clump}=veg;
  const free=(x,z)=>!(Math.hypot((x-.6)/1,(z-.3)/1)<3&&z<3)&&!(x>-3.8&&x<5.6&&z>0&&z<5.2);
  const scatter=(n,fn)=>{const out=[];for(let i=0;i<n*5&&out.length<n;i++){const r=fn(R);if(r)out.push(r)}return out};
  /* area sampler: dense in the framed view, thinner around */
  const area=R=>R()<.72?[R.s(9.5),R.r(-2,36)]:[R.s(30),R.r(-25,48)];
  /* grass blades */
  {const geo=(()=>{const pos=[],nor=[],col=[],sw=[],idx=[];const Rb=RNG(3);for(let b=0;b<16;b++){const a=Rb()*TAU,o=Rb.r(0,.16),bx=Math.cos(a)*o,bz=Math.sin(a)*o,h=Rb.r(.16,.42),lean=Rb.r(.05,.24),w=Rb.r(.006,.011),la=a+Rb.s(.8),base=pos.length/3;
        for(let k=0;k<=3;k++){const t=k/3,cx=bx+Math.cos(la)*lean*t*t,cz=bz+Math.sin(la)*lean*t*t,y=h*(t-t*t*.18),ww=w*(1-t*.85);const px=-Math.sin(la),pz=Math.cos(la);
          pos.push(cx-px*ww,y,cz-pz*ww,cx+px*ww,y,cz+pz*ww);const n=V3(Math.cos(la)*.35,1,Math.sin(la)*.35).normalize();nor.push(n.x,n.y,n.z,n.x,n.y,n.z);const v=.35+t*.9;col.push(v,v,v*.8,v,v,v*.8);sw.push(t*t,t*t)}
        for(let k=0;k<3;k++){const i=base+k*2;idx.push(i,i+2,i+1,i+1,i+2,i+3)}}
      const g=new T.BufferGeometry();for(const[n,a,s]of[['position',pos,3],['normal',nor,3],['color',col,3],['sway',sw,1]])g.setAttribute(n,new T.Float32BufferAttribute(a,s));g.setIndex(idx);return g})();
    const list=scatter(q.grass,R=>{const[x,z]=area(R),sd=streamD(x,z);if(sd<.15||!free(x,z))return;if(noise(x*.6,z*.6)<.3&&R()<.7)return;const path=Math.abs(x-pathX(z))<.7&&z>4&&z<14;if(path&&R()<.85)return;
      const glade=z>4&&z<24&&Math.abs(x)<6&&sd>.9;const tall=glade?.55:sd<1.3?1.2:noise(x*.25+7,z*.25)>.6?1.25:.8;const hue=noise(x*.4,z*.4);return{p:V3(x,H(x,z)-.02,z),ry:R()*TAU,s:R.r(.65,1.25)*tall,c:[lerp(.17,.4,hue),lerp(.23,.4,hue),.045]}});
    g.add(inst(geo,mat({vertexColors:true,side:T.DoubleSide,leaf:1.4,wind:.1,key:'blade'}),list,{cast:false}))}
  models.rocktiny=models.rocklo.map(x=>decimate(x,11));
  const mdl=(name,i)=>models[name][i%models[name].length];
  const sprigM=(t,n,color,leaf)=>mat({map:t,normalMap:n,color,side:T.DoubleSide,leaf,wind:.05,roughness:.85,key:'sprig'});
  /* reeds & broad grass tufts (photo-scanned) */
  const tm=sprigM(tex.tuft_c,tex.tuft_n,0xd8e0a0,1.2);
  for(let v=0;v<5;v++){const list=scatter(q.tuft/5,R=>{const[x,z]=area(R),sd=streamD(x,z);if(sd<-.25||!free(x,z))return;if(sd>.7&&R()<.6)return;if(z>5&&z<23&&Math.abs(x)<6&&sd>.9&&R()<.8)return;return{p:V3(x,Math.max(H(x,z),WY-.25)-.03,z),ry:R()*TAU,s:R.r(1.4,3.4)*q.tuftS,sway:1}});
    const geo=mdl('tuft',v).clone();swayByHeight(geo,.9);g.add(inst(geo,tm,list,{cast:false}))}
  const fm=sprigM(tex.fern_c,tex.fern_n,0xd5e59a,1.6);
  for(let v=0;v<4;v++){const list=scatter(q.fern/4,R=>{let x,z;if(R()<.55){const pick=[[-4.6,25],[-3.2,30],[-5.5,17],[-3,11],[5,27],[-6,8],[6,11],[-4,35],[5.5,35],[-1.6,13]][R.i(10)];x=pick[0]+R.s(2.2);z=pick[1]+R.s(2.4)}else{[x,z]=area(R)}const sd=streamD(x,z);if(sd<.1||!free(x,z))return;if(Math.abs(x-.8)<3.2&&z>3&&z<14&&R()<.85)return;
      return{p:V3(x,H(x,z)-.04,z),ry:R()*TAU,s:R.r(.6,1.65),c:[R.r(.75,1.15),R.r(.9,1.1),R.r(.7,1)]}});
    const geo=mdl('fern',v).clone();swayByHeight(geo,.6);g.add(inst(geo,fm,list))}
  /* rocks: scanned moss rocks */
  const rm=mat({map:tex.mrock_c,normalMap:tex.mrock_n,roughness:.9,moss:.5,color:0xd8c8b4,key:'rk'});
  for(let v=0;v<6;v++){const list=scatter(q.rock/6,R=>{let x,z;if(R()<.75){z=R.r(6,40);x=R.s(8)}else[x,z]=area(R);const sd=streamD(x,z);if(Math.abs(sd)>.55&&R()<.85)return;if(!free(x,z))return;const s=Math.pow(R(),2.4)*.3+.045;return{p:V3(x,Math.max(H(x,z),WY-.3)-s*.35,z),ry:R()*TAU,rx:R.s(.3),rz:R.s(.3),s}});
    g.add(inst(mdl('rocktiny',v),rm,list))}
  { const Rr=RNG(91),om=mat({map:tex.mrock_c,normalMap:tex.mrock_n,normalScale:new T.Vector2(1.5,1.5),roughness:.95,moss:.2,color:0xfff0da,key:'crop'});om.color.setRGB(2.7,2.4,2.05);
    const big=[[-6.1,14,1.9],[-6.9,13,2.3],[-4.9,14.6,1],[-6.6,14,1.5],[-7.8,12,1.9],[-5.6,15.5,1],[-8.8,15,1.7],[-7,10,1.3],[-9.5,9,2],[-5.2,17,.7],[-10.5,13,2.2],[-6,12.6,.8],[9,1,1.3],[10.5,-2,1.8],[8.2,3.5,.8]];
    for(let v=0;v<6;v++){const list=big.filter((_,i)=>i%6===v).map(([x,z,s])=>({p:V3(x,H(x,z)-s*.35,z),ry:Rr()*TAU,rx:Rr.s(.25),rz:Rr.s(.25),sx:s*.8,sy:s*Rr.r(.75,1.1),sz:s*.8}));g.add(inst(mdl(q.lite?'rocklo':'rockhi',v),om,list))}
    for(let v=0;v<6;v++){const list=[];for(let z=8+v*.45;z<43;z+=Rr.r(1.1,3.2)){for(const side of[-1,1]){let x=pathX(z);let best=null,bd=9;for(let k=-9;k<=9;k+=.2){const d=Math.abs(streamD(k,z));if(d<bd&&(side<0?k<2.6:k>1.4)){bd=d;best=k}}if(best===null||bd>.4||Rr()<.25)continue;
          for(let c=0,n=1+Rr.i(3);c<n;c++){const s=Math.pow(Rr(),1.8)*.42+.05;list.push({p:V3(best+Rr.s(.65),WY-s*.3,z+Rr.s(.8)),ry:Rr()*TAU,rx:Rr.s(.4),rz:Rr.s(.3),s})}}}if(list.length)g.add(inst(mdl('rocktiny',v),om,list))}}
  /* flowers */
  const fl=[['#c7162b','#f2c230',60,(R)=>R()<.6?[2.6+R.s(1.2),12+R.s(2)]:[R.r(-2.8,5),5.6+R.s(.7)]],['#e8e2d0','#d9a520',42,R=>[R.r(-6,6),R.r(4,30)]],['#d94f7a','#f4d24a',40,R=>[R.r(-3.6,.2),5.4+R.s(.5)]],['#f0c830','#8a5a10',60,R=>[R.r(-9,9),R.r(8,32)]],['#8090e8','#f4e070',40,R=>[R.r(5,9),R.r(2,20)]]];
  fl.forEach(([a,b,n,f],k)=>{const C=new Cards(),Rc=RNG(70+k);for(let i=0;i<7;i++){const p=V3(Rc.s(.2),Rc.r(.14,.34),Rc.s(.2));C.add(p,V3(Rc.s(.3),.35,-1).normalize(),V3(0,1,0),.17,.17,V3(0,-.6,0),.8,0)}
    const geo=C.geo();const list=scatter(Math.round(n*q.flower),R=>{const[x,z]=f(R);if(streamD(x,z)<.1||!free(x,z))return;return{p:V3(x,H(x,z)-.03,z),ry:R.s(.8),s:R.r(.8,1.3)}});
    g.add(inst(geo,veg.leafM(X.flowerTex(a,b,k+1),.9,.06,'fl'),list,{cast:false}))});
  /* bushes */
  {const C=new Cards(),Rb=RNG(31);for(let i=0;i<9;i++)clump(C,Rb,V3(Rb.s(.6),Rb.r(.3,.8),Rb.s(.6)),.5,Math.round(16*q.cards),.42,.8);const geo=C.geo();
    const spots=[[5.6,11,1.25],[-6.4,19,.9],[6.3,9,1.5],[7.4,11,1.1],[-6.4,12,1.3],[-7.8,5,1.7],[8.6,6,1.4],[-4.4,4.6,.9],[5.9,4.4,.8],[-8,18,1.5],[8,22,1.3],[-6.5,29,1.6],[6.8,31,1.4],[-9,-10,2],[9.5,0,1.8],[-3.9,3,1],[11,13,2],[-11,3,2.2]];
    for(let i=0;i<q.bush;i++){const a=R()*TAU,r=R.r(10,45);const x=Math.cos(a)*r,z=Math.sin(a)*r;if(streamD(x,z)<1||(Math.abs(x)<8&&z>-4&&z<50))continue;spots.push([x,z,R.r(.7,2.2)])}
    const a=[],b=[];spots.forEach(([x,z,s],i)=>(i%3?a:b).push({p:V3(x,H(x,z)-.15,z),ry:R()*TAU,s,c:[R.r(.8,1.1),R.r(.9,1.1),.9]}));
    g.add(inst(geo,M.bush,a));g.add(inst(geo,M.broad,b))}
  return g}
function swayByHeight(g,k){const p=g.attributes.position;let m=0;for(let i=0;i<p.count;i++)m=Math.max(m,p.getY(i));const s=new Float32Array(p.count);for(let i=0;i<p.count;i++)s[i]=Math.pow(Math.max(0,p.getY(i))/m,2)*k;g.setAttribute('sway',new T.BufferAttribute(s,1))}
