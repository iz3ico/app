/* dragon geometry: reused from our earlier work "THE LITTLE SQUARE" */
import * as T from 'three';
import {RNG,TAU,clamp,lerp,sstep} from './lib.js';
const {abs,min,max,pow,sin,cos,PI,hypot}=Math;
const V={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
 cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>hypot(...a),nrm:a=>{const l=hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l]},
 mix:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],mad:(a,b,s)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s]};
const DRB=(()=>{ // bones: [name, parent index, rest position]
 const B=[];const add=(n,p,pos)=>{B.push({n,p,pos});return B.length-1};
 const ch=add('chest',-1,[0,0,0]);let pr=ch;
 const NECK=[[0,.15,1.6],[0,.35,2.4],[0,.55,3.2],[0,.7,4.0],[0,.8,4.8],[0,.85,5.5]];NECK.forEach((p,i)=>pr=add('n'+i,pr,p));add('head',pr,[0,.9,6.1]);
 pr=add('b1',ch,[0,-.05,-1.4]);pr=add('b2',pr,[0,-.1,-2.9]);for(let i=0;i<14;i++)pr=add('t'+i,pr,[0,-.15-.004*i,-3.9-i*.646]);
 for(const s of[1,-1]){const sh=add('sh'+s,ch,[s*1.0,.75,1.2]),el=add('el'+s,sh,[s*4.0,1.05,.1]),wr=add('wr'+s,el,[s*8.8,1.3,1.4]);
  const F=[[[12.3,1.42,1.0],[15.6,1.36,.2]],[[11.3,1.36,-.8],[13.6,1.3,-3.0]],[[10.3,1.3,-1.8],[11.7,1.25,-4.6]],[[8.95,1.26,-1.6],[8.9,1.2,-4.6]]];
  F.forEach((f,i)=>{const a=add('f'+i+'a'+s,wr,[s*8.8,1.3,1.4]);add('f'+i+'b'+s,a,[s*f[0][0],f[0][1],f[0][2]]);B[a].tip=[s*f[1][0],f[1][1],f[1][2]];B[a].mid=[s*f[0][0],f[0][1],f[0][2]]})}
 const idx={};B.forEach((b,i)=>idx[b.n]=i);B.idx=idx;return B})();
// spine bones in order from the nose to the tail tip, with their rest z
const DRSP=(()=>{const I=DRB.idx;const a=['head','n5','n4','n3','n2','n1','n0','chest','b1','b2'];for(let i=0;i<14;i++)a.push('t'+i);return a.map(n=>[I[n],DRB[I[n]].pos[2]])})();
function drSpineW(z){if(z>=DRSP[0][1])return[[DRSP[0][0],1]];const L=DRSP[DRSP.length-1];if(z<=L[1])return[[L[0],1]];for(let i=0;i<DRSP.length-1;i++){const a=DRSP[i],b=DRSP[i+1];if(z<=a[1]&&z>=b[1]){const t=(a[1]-z)/(a[1]-b[1]);return[[a[0],1-t],[b[0],t]]}}return[[DRSP[7][0],1]]}
// body centreline and cross-section radii (rx, top, bottom) through z
const DRC=[[8.05,.62],[7.2,.72],[6.4,.88],[5.9,.9],[5.4,.85],[4.0,.7],[3.2,.55],[2.4,.35],[1.6,.15],[.6,.02],[0,0],[-1.4,-.05],[-2.9,-.1],[-4,-.15],[-12.65,-.2]];
const DRR=[[8.05,.03,.02,.03],[7.85,.17,.12,.15],[7.6,.25,.19,.22],[7.0,.34,.27,.33],[6.5,.45,.35,.42],[6.15,.47,.4,.42],[5.75,.38,.37,.37],[4.8,.42,.42,.44],[4.0,.48,.48,.5],[3.2,.56,.55,.6],[2.4,.7,.68,.75],[1.6,.95,.88,.95],[.8,1.2,1.05,1.15],[0,1.25,1.1,1.2],[-1,1.15,1.0,1.1],[-2,1.0,.9,.95],[-2.9,.9,.8,.8],[-3.8,.72,.65,.62],[-5,.55,.5,.48],[-7,.38,.34,.32],[-9,.24,.22,.2],[-11,.13,.12,.11],[-12.65,.015,.015,.015]];
function drLerpT(T,z,k){if(T===DRR&&k>0){const v=drLerpT0(T,z,k);return v*(1+.14*Math.exp(-pow((z-.5)/3.2,2))+.06*Math.exp(-pow((z-4)/1.5,2)))}return drLerpT0(T,z,k)}
function drLerpT0(T,z,k){if(z>=T[0][0])return T[0][k];for(let i=0;i<T.length-1;i++){const a=T[i],b=T[i+1];if(z<=a[0]&&z>=b[0]){const t=(a[0]-z)/(a[0]-b[0]),s=t*t*(3-2*t);return a[k]+(b[k]-a[k])*(T===DRR?s:t)}}return T[T.length-1][k]}

function drGeo(lo){
 const P=[],N=[],SI=[],SW=[],K=[],PV=[],I=[];const R=RNG(77);
 const vert=(p,kind,pv,w)=>{P.push(...p);K.push(kind);PV.push(...pv);w=w.slice().sort((a,b)=>b[1]-a[1]).slice(0,4);let s=0;for(const x of w)s+=x[1];const si=[0,0,0,0],sw=[0,0,0,0];w.forEach((x,i)=>{si[i]=x[0];sw[i]=x[1]/s});SI.push(...si);SW.push(...sw);return P.length/3-1};
 // ── body: rings from the nose to the tail tip
 const nz=lo?54:150,na=lo?12:30;const zs=[];for(let i=0;i<=nz;i++){const u=i/nz;const w=u<.12?u/.12*.28:u<.45?.28+(u-.12)/.33*.32:.6+(u-.45)/.55*.4;zs.push(8.05-w*20.7)}
 let arc=0;const b0=P.length/3;let pz=zs[0];
 for(let i=0;i<=nz;i++){const z=zs[i];arc+=abs(pz-z);pz=z;const cy=drLerpT(DRC,z,1),rx=drLerpT(DRR,z,1),rt=drLerpT(DRR,z,2),rb=drLerpT(DRR,z,3);const ravg=(rx+rt+rb)/3;const head=z>5.7;
  for(let j=0;j<=na;j++){const a=j/na*TAU-PI;const sa=sin(a),ca=cos(a);let x=rx*sa,y=(ca>0?rt:rb)*ca;
   if(!head){y+=rt*.09*pow(max(0,ca),12);} // dorsal ridge
   else{const bt=(z-5.7)/2.35;y+=rt*.12*max(0,ca)*(1-abs(sa))*sstep(.1,.5,bt);if(ca<0)x*=1-.12*sstep(.3,.9,bt);if(abs(sa)>.6&&ca>-.2&&ca<.35)x*=1+.07*sstep(.1,.45,bt)*(1-sstep(.6,1,bt))} // brow ridge, narrower jaw, cheek
   const bel=(1-ca)/2;vert([x,cy+y,z],0,[arc,a*ravg,bel,0],drSpineW(z))}}
 for(let i=0;i<nz;i++)for(let j=0;j<na;j++){const a=b0+i*(na+1)+j,b=a+na+1;I.push(a,b,a+1,a+1,b,b+1)}
 const bodyEnd=P.length/3;
 // ── tubes: limbs, wing arms, fingers, horns, spikes
 const tube=(pts,rad,seg,kind,wfn,cap)=>{const n=pts.length;const s0=P.length/3;let T0=V.nrm(V.sub(pts[1],pts[0]));let Nn=V.nrm(V.cross(T0,abs(T0[1])<.9?[0,1,0]:[1,0,0]));let L=0;
  for(let i=0;i<n;i++){const t=V.nrm(V.sub(pts[min(i+1,n-1)],pts[max(i-1,0)]));Nn=V.nrm(V.sub(Nn,V.mul(t,V.dot(Nn,t))));const Bn=V.cross(t,Nn);if(i)L+=V.len(V.sub(pts[i],pts[i-1]));
   for(let j=0;j<=seg;j++){const a=j/seg*TAU;const o=V.add(V.mul(Nn,cos(a)*rad[i]),V.mul(Bn,sin(a)*rad[i]));vert(V.add(pts[i],o),kind,[L,a*rad[i],i/(n-1),0],wfn(i,pts[i]))}}
  for(let i=0;i<n-1;i++)for(let j=0;j<seg;j++){const a=s0+i*(seg+1)+j,b=a+seg+1;I.push(a,b,a+1,a+1,b,b+1)}
  if(cap){const c=vert(pts[n-1],kind,[L,0,1,0],wfn(n-1,pts[n-1]));for(let j=0;j<seg;j++){const a=s0+(n-1)*(seg+1)+j;I.push(a,c,a+1)}}};
 const spW=(i,p)=>drSpineW(p[2]);const Bi=DRB.idx;const fix=b=>()=>[[b,1]];
 const curve=(ps,k)=>{const o=[];for(let i=0;i<ps.length-1;i++)for(let s=0;s<k;s++){const t=s/k;o.push(V.mix(ps[i],ps[i+1],t))}o.push(ps[ps.length-1]);return o};
 const sg=lo?5:9;
 // horns: two great ones sweeping back, two small below; a nose horn
 for(const s of[1,-1]){tube(curve([[s*.22,1.18,6.2],[s*.33,1.42,5.6],[s*.42,1.62,4.9],[s*.41,1.74,4.3],[s*.36,1.78,3.85]],lo?1:3),[.15,.12,.09,.055,.008].flatMap((r,i,a)=>i<a.length-1?Array(lo?1:3).fill(0).map((_,k)=>lerp(r,a[i+1],k/(lo?1:3))):[r]),sg,2,fix(Bi.head),1);
  tube([[s*.36,.98,6.0],[s*.5,1.02,5.55],[s*.6,1.0,5.15]],[.075,.04,.006],lo?4:6,2,fix(Bi.head),1);
  if(!lo)for(let k=0;k<3;k++){const z=6.45-k*.28;tube([[s*.42,.83-k*.03,z],[s*.56,.78-k*.03,z-.18]],[.035,.004],5,2,fix(Bi.head),1)}
  // eye
  const ec=[s*.36,.99,6.58];const er=.07;const s0=P.length/3,nu=lo?5:9,nv=lo?4:7;for(let i=0;i<=nv;i++)for(let j=0;j<=nu;j++){const th=i/nv*PI,ph=j/nu*TAU;const d=[sin(th)*cos(ph)*.7,cos(th)*.8,sin(th)*sin(ph)];vert(V.add(ec,V.mul([d[0]*s>0?d[0]+.0:d[0],d[1],d[2]],er)),3,[d[0]*s,d[1],d[2],0],[[Bi.head,1]])}for(let i=0;i<nv;i++)for(let j=0;j<nu;j++){const a=s0+i*(nu+1)+j,b=a+nu+1;I.push(a,b,a+1,a+1,b,b+1)}}
 tube([[0,.84,7.55],[0,.97,7.35]],[.05,.004],5,2,fix(Bi.head),1);
 // dorsal spikes from the back of the head to the tail tip
 for(let z=5.5;z>-12.2;z-=lo?1.1:.58){const cy=drLerpT(DRC,z,1),rt=drLerpT(DRR,z,2);const big=sstep(-12.5,-2,z)*(1-sstep(3,5.6,z)*.45);const h=(.16+.42*big)*(.75+.5*R())*(rt>.2?1:rt/.2+.2),r=.05+.13*big;const base=[0,cy+rt*1.05,z];tube([base,[0,base[1]+h,z-h*.55]],[r,.004],lo?3:5,2,(i,p)=>drSpineW(z),1)}
 // tail fin: a pair of blades near the tip
 for(const s of[1,-1])tube([[0,-.18,-11.9],[s*.18,-.12,-12.3],[s*.3,-.1,-12.75]],[.05,.03,.003],lo?3:5,2,fix(DRSP[DRSP.length-1][0]),1);
 // legs tucked for flight: forelegs folded under the chest, hind legs trailing along the tail
 for(const s of[1,-1]){const fl=[[s*.72,-.7,1.0],[s*.86,-1.3,.1],[s*.78,-1.4,.85],[s*.7,-1.22,1.35]];tube(curve(fl,lo?1:3),curve([[.38],[.24],[.17],[.13]],lo?1:3).map(x=>x[0]),sg,4,(i,p)=>drSpineW(p[2]-.0),0);
  for(let k=0;k<4;k++){const a=(k-1.5)*.35;tube([[s*.7+sin(a)*.08,-1.22,1.38],[s*.7+sin(a)*.14,-1.32,1.6],[s*.68+sin(a)*.16,-1.45,1.68]],[.05,.035,.004],lo?3:5,2,fix(Bi.chest),1)}
  const hl=[[s*.72,-.45,-2.5],[s*.88,-1.0,-3.5],[s*.72,-.82,-4.6],[s*.6,-.66,-5.55]];tube(curve(hl,lo?1:3),curve([[.55],[.32],[.2],[.12]],lo?1:3).map(x=>x[0]),sg,4,(i,p)=>drSpineW(p[2]),0);
  for(let k=0;k<4;k++){const a=(k-1.5)*.32;tube([[s*.6+sin(a)*.05,-.66,-5.55],[s*.6+sin(a)*.12,-.64,-5.85],[s*.6+sin(a)*.14,-.72,-6.05]],[.05,.035,.004],lo?3:5,2,(i,p)=>drSpineW(-5.6),1)}}
 // ── wings
 for(const s of[1,-1]){const ib=n=>Bi[n+s];const S=DRB[ib('sh')].pos,E=DRB[ib('el')].pos,W=DRB[ib('wr')].pos;
  const F=[0,1,2,3].map(i=>{const b=DRB[ib('f'+i+'a')];return[W,b.mid,b.tip]});const H=[s*1.02,.42,-3.2],M1=[s*1.05,.62,-.7],M2=[s*1.03,.52,-2.2];
  // bone segments for skin weights
  const SEG=[[S,E,ib('sh')],[E,W,ib('el')]];F.forEach((f,i)=>{SEG.push([f[0],f[1],ib('f'+i+'a')],[f[1],f[2],ib('f'+i+'b')])});SEG.push([S,M1,Bi.chest],[M1,M2,Bi.b1],[M2,H,Bi.b2]);
  const segD=(p,a,b)=>{const ab=V.sub(b,a);const t=clamp(V.dot(V.sub(p,a),ab)/V.dot(ab,ab));return V.len(V.sub(p,V.mad(a,ab,t)))};
  const wW=p=>SEG.map(([a,b,bi])=>[bi,1/pow(segD(p,a,b)+.06,3)]).reduce((acc,x)=>{const f=acc.find(y=>y[0]==x[0]);f?f[1]+=x[1]:acc.push(x.slice());return acc},[]);
  // arm and finger tubes
  tube(curve([S,E,W],lo?2:5),curve([[.34],[.24],[.17]],lo?2:5).map(x=>x[0]),sg,4,(i,p)=>wW(p),0);
  F.forEach((f,i)=>tube(curve(f,lo?2:5),curve([[.13-.015*i],[.075],[.025]],lo?2:5).map(x=>x[0]),lo?4:7,4,(k,p)=>wW(p),1));
  tube([W,V.add(W,[s*.12,-.06,.45]),V.add(W,[s*.15,-.22,.7])],[.09,.05,.004],lo?4:6,2,fix(ib('wr')),1); // the wrist claw
  // membranes: a patch between two edges, scalloped at the trailing edge, billowing a little
  const along=(pl,t)=>{const L=[0];for(let i=1;i<pl.length;i++)L.push(L[i-1]+V.len(V.sub(pl[i],pl[i-1])));const d=t*L[L.length-1];for(let i=1;i<pl.length;i++)if(d<=L[i]+1e-9){const u=(d-L[i-1])/(L[i]-L[i-1]||1);return V.mix(pl[i-1],pl[i],u)}return pl[pl.length-1]};
  const patch=(A,B,nr,nf,sc,bil)=>{const s0=P.length/3;for(let i=0;i<=nr;i++)for(let j=0;j<=nf;j++){const r=i/nr,f=j/nf;const rr=r*(1-sc*sin(PI*f)*pow(r,3));let p=V.mix(along(A,rr),along(B,rr),f);p=V.add(p,[0,bil*sin(PI*f)*sin(PI*min(1,rr*1.1)),0]);vert(p,1,[p[0],p[2],f,rr],wW(p))}
   for(let i=0;i<nr;i++)for(let j=0;j<nf;j++){const a=s0+i*(nf+1)+j,b=a+nf+1;if(s>0)I.push(a,b,a+1,a+1,b,b+1);else I.push(a,a+1,b,a+1,b+1,b)}};
  const nr=lo?6:16,nf=lo?4:10;for(let i=0;i<3;i++)patch(F[i],F[i+1],nr,nf,.3-.03*i,.22);
  patch([S,M1,M2,H],[W,F[3][1],F[3][2]],lo?7:18,lo?6:16,.16,.3);
  // the small membrane in front of the arm, shoulder to wrist
  {const s0=P.length/3,n=lo?6:14;for(let i=0;i<=n;i++){const t=i/n;const lead=V.mix(S,W,t),arm=t<.38?V.mix(S,E,t/.38):V.mix(E,W,(t-.38)/.62);for(const [f,q] of[[0,lead],[1,V.mix(lead,arm,.5)],[2,arm]]){const p=V.add(q,[0,.04*(f==1),0]);vert(p,1,[p[0],p[2],f/2,t*.6],wW(p))}}for(let i=0;i<n;i++)for(let j=0;j<2;j++){const a=s0+i*3+j,b=a+3;if(s>0)I.push(a,a+1,b,a+1,b+1,b);else I.push(a,b,a+1,a+1,b,b+1)}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('kind',new T.Float32BufferAttribute(K,1));g.setAttribute('pv',new T.Float32BufferAttribute(PV,4));
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(SI,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(SW,4));g.setIndex(I);g.computeVertexNormals();
 // the body's seam (under the belly) shares normals
 const nm=g.attributes.normal;for(let i=0;i<=nz;i++){const a=b0+i*(na+1),b=a+na;const x=(nm.getX(a)+nm.getX(b))/2,y=(nm.getY(a)+nm.getY(b))/2,z=(nm.getZ(a)+nm.getZ(b))/2;nm.setXYZ(a,x,y,z);nm.setXYZ(b,x,y,z)}
 return g}

export {DRB,drGeo};
