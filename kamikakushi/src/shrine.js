// 千鳥居神社: 広場、石段、拝殿、塔、千本鳥居、鳥居の先の異界。地形と歩ける高さもここで決める。
import * as THREE from 'three';
import {roof} from './geo.js';
import {koshi,boards,shoji} from './town.js';
import {LC,WARM,AMB,shapes} from './props.js';
import {U,mk,COMMON,LVGLSL} from './mats.js';
import {fbm,vn,smooth,clamp,lerp} from './util.js';
const PI=Math.PI;
// 高台から先は設計座標(高さ12・奥-134から)で組み、DY,DZ だけずらして置く
export const Z={st0:-106,st1:-122,te:-170,pe:-226,RZ:-48.5},HH=7,DY=-5,DZ=12,SL=16;
export const pathXw=z=>pathX(z-DZ),pathHw=z=>pathY(z-DZ)+DY;
export const pathX=z=>{const t=clamp((Z.te-z)/(Z.te-Z.pe),0,1);return 12*(1-t)+5.2*Math.sin(t*PI*2);};
export const pathY=z=>12+8*smooth(0,1,(Z.te-z)/(Z.te-Z.pe));
const prof=z=>z>Z.st0?0:z>Z.st1?HH*(Z.st0-z)/SL:z-DZ>Z.te?HH:pathY(z-DZ)+DY;
const CRAG=[[27,-181,15,47,2.4],[36,-128,16,25,2.2],[-31,-153,15,25,2.3],[-44,-205,20,40,2],[60,-210,26,52,2]];
export function terrH(x,z){const c=prof(z),zo=z-DZ,ax=Math.abs(x-(zo<Z.te?pathX(zo):0));
 const hw=z>-84?lerp(13.5,13.2,smooth(-60,-84,z)):z>Z.st0?13.2:z>Z.st1+2?lerp(13.2,7.6,smooth(Z.st0+1,Z.st0-4,z)):zo>Z.te?19.5:lerp(12,2.6,smooth(Z.te,Z.te-7,zo));
 const dx=ax-hw,n=fbm(x*.05+9,z*.05+4);let h;if(dx<=0)h=c-.35;else{const A=z>-84?24:lerp(17,22,n);h=c-.35+A*Math.pow(smooth(0,z>-84?62:34,dx),.8)*(.55+.9*n)+(fbm(x*.21,z*.21)-.45)*Math.min(1,dx/5)*4.2;if(z<-84)h+=smooth(0,2.2,dx)*1.5;}
 for(const[cx,cz,r,H,p]of CRAG){const d=Math.hypot(x-cx,z-cz)/r,k=Math.exp(-Math.pow(d,p+1.5)*.9);if(dx>-1)h=Math.max(h,lerp(h,H+(Math.abs(fbm(x*.11+3,z*.11)-.5)*34-5+(fbm(x*.4,z*.4)-.5)*5)*smooth(.55,1,d),k*smooth(-1,3,dx)));}
 const rv=Math.abs(z-Z.RZ);if(rv<22){if(rv<5.3)h=-2.9;else if(dx>0)h=lerp(-.3,h,smooth(5.6,22,rv));}
 if(zo<-208&&dx>0)h=lerp(h,-40,smooth(-208,-224,zo)*smooth(0,7,dx));const e=smooth(-236,-248,zo);h=lerp(h,-40,e);if(zo<-224)h=Math.min(h,12.5);return h;}
export function makeTerrain(scene,mats){const g=new THREE.BufferGeometry(),xs=[],zs=[];for(let x=-170;x<=170;){xs.push(x);x+=Math.abs(x)<48?1.25:5;}for(let z=60;z>=-262;){zs.push(z);z-=(z<-38&&z>-60)?.8:1.9;}const nx=xs.length,nz=zs.length,P=new Float32Array(nx*nz*3),UV=new Float32Array(nx*nz*2),C=new Uint8Array(nx*nz*4).fill(255),I=[];for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i;P[k*3]=xs[i];P[k*3+1]=terrH(xs[i],zs[j]);P[k*3+2]=zs[j];UV[k*2]=xs[i];UV[k*2+1]=zs[j];if(i<nx-1&&j<nz-1)I.push(k,k+1,k+nx,k+1,k+nx+1,k+nx);}
 g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('uv',new THREE.BufferAttribute(UV,2));g.setAttribute('color',new THREE.BufferAttribute(C,4,true));g.setIndex(I);g.computeVertexNormals();const m=new THREE.Mesh(g,mats.ground);m.receiveShadow=true;m.castShadow=true;m.name='terrain';scene.add(m);return m;}
export function groundAt(K){return(x,z)=>{ // 歩ける高さ。歩けない所は null
 const ax=Math.abs(x);if(z>10.9)return null;if(z>-41.4)return ax<5.85?0:null;
 if(z>-55.6){const t=(z-Z.RZ)/7;if(ax<2.4&&Math.abs(t)<1)return K.bridgeY(z);const r=Math.abs(z-Z.RZ);return r>5.5&&ax<9.3?0:null;}
 if(z>-62.8)return ax<9.3?0:null;if(z>-84)return ax<6.3?0:null;if(z>Z.st0)return ax<11.6?0:null;if(z>Z.st1)return ax<4.7?HH*(Z.st0-z)/SL:null;
 const y=up(x,z-DZ);return y===null?null:y+DY;};}
function up(x,z){const ax=Math.abs(x);
 if(z>Z.te){if(ax>18)return null;if(z<-141.2&&z>-147&&ax<9.2){const s=clamp((-141.2-z)/1.9,0,1);return ax<3.4?12+1.25*s:z<-143.1?13.25:12;}return 12;}
 if(z>Z.pe-1.4){const d=Math.abs(x-pathX(z));if(z>Z.te-6&&ax<18&&x>4)return d<4?pathY(z):null;return d<1.12?pathY(z):null;}
 return Math.hypot(x,z+233)<6.6?20:null;}
// 朱塗りの御殿
function hall(B,K,o){const{w,d,h=3.4}=o,far=o.far,X=w/2,D=d/2,nb=o.nb||Math.round(w/2.1),nd=o.nd||Math.max(1,Math.round(d/2.1)),base=o.base??.9,k=o.k??1;
 B.box(o.bm||'stoneM',0,base/2-.5,0,w+2.0,base+1,d+2.0,{ch:.05});B.box('red',0,base+.09,0,w+1.7,.18,d+1.7,{ch:.02});
 const y=base+.18;const col=(x,z)=>{B.cyl('red',x,y+h/2,z,.17,.185,h,far?8:14);if(!far){B.cyl('gold',x,y+.16,z,.20,.20,.16,14);B.cyl('gold',x,y+h-.45,z,.185,.185,.12,14);}};
 const sideP=(W,Dd,n,ry,front)=>B.at(0,0,0,ry,()=>{for(let i=0;i<=n;i++)col(-W/2+W*i/n,Dd/2);for(let i=0;i<n;i++){const a=-W/2+W*i/n+.17,b=-W/2+W*(i+1)/n-.17;if(front&&o.openC&&Math.abs(i+.5-n/2)<o.openC)continue;B.quad('shoji',[a,y+.5,Dd/2-.06],[b,y+.5,Dd/2-.06],[b,y+h-.75,Dd/2-.06],[a,y+h-.75,Dd/2-.06],{c:[k,k,k]});B.box('red',(a+b)/2,y+.25,Dd/2-.05,b-a,.5,.08);if(far){for(const q of[.25,.5,.75])B.box('red',lerp(a,b,q),y+h/2,Dd/2-.03,.05,h-1,.05);B.box('red',(a+b)/2,y+h*.5,Dd/2-.03,b-a,.05,.05);}else koshi(B,a,b,y+.5,y+h-.75,Dd/2-.02,.16,'red',.035);}
   for(const[q,t]of[[h-.66,.16],[h-.28,.20],[.52,.10]])B.box('red',0,y+q,Dd/2,W+.4,t,.20,{ch:.015});
   const m=Math.round(W/(far?1.4:.72));for(let i=0;i<=m;i++){const x=-W/2+W*i/m;B.box('red',x,y+h+.02,Dd/2+.06,.20,.14,.42);B.box('red',x,y+h+.17,Dd/2+.18,.40,.12,.16);if(!far){B.box('red',x,y+h+.30,Dd/2+.30,.16,.14,.60);B.box('gold',x,y+h+.30,Dd/2+.605,.10,.09,.012);}}B.box('red',0,y+h+.10,Dd/2-.02,W+.2,.42,.10);
   if(!o.norail){const q=Dd/2+.78,L=W+1.5;const gap=front&&o.openC?o.gap||2.6:0;for(const[a,b]of gap?[[-L/2,-gap],[gap,L/2]]:[[-L/2,L/2]])far?(()=>{for(const t of[.75,.45])B.box('red',(a+b)/2,y+t,q,b-a,.07,.07);const s=Math.round((b-a)/1.6);for(let i=0;i<=s;i++)B.box('red',lerp(a,b,i/s),y+.4,q,.09,.85,.09);})():K.fence(a,q,b,q,y,y,{nc:1});}
   const nl=Math.max(1,Math.round(W/(far?5:3)));for(let i=0;i<nl;i++)B.light(-W/2+W*(i+.5)/nl,y+h*.55,Dd/2+.55,AMB,(far?2.4:1.3)*k,far?8:6);});
 sideP(w,d,nb,0,true);sideP(w,d,nb,PI,false);sideP(d,w,nd,PI/2,false);sideP(d,w,nd,-PI/2,false);
 const rt=y+h+.34,rw=w+(o.ov??3.2),rd=d+(o.ov??3.2);B.at(0,rt,0,0,()=>roof(B,{w:rw,d:rd,h:o.rh??rd*.36,f:o.f??.5,curve:.46,lift:o.lift??.65,sp:o.sp||.34,kind:'hon',near:far?0:1,trim:'red',eave:.13,rs:o.rs??1.25,raf:far?0:1,gmat:'red',gc:[.8,.7,.7],orn:'gold',hc:[1,1,1]}));B.solid(-X,0,-D,X,rt,D);return{y,rt,rd,rh:o.rh??rd*.36};}
function pagoda(B,K,n,s=1){B.box('stoneM',0,-.6,0,8.6,2.8,8.6,{ch:.06});let y=.8,w=6.2;for(let i=0;i<n;i++){const h=i?2.1:3.0;const nb=3;for(let q=0;q<4;q++)B.at(0,y,0,q*PI/2,()=>{for(let k=0;k<=nb;k++)B.cyl('red',-w/2+w*k/nb,h/2,w/2,.15,.15,h,8);for(let k=0;k<nb;k++){const a=-w/2+w*k/nb+.15,b=a+w/nb-.3;B.quad('shoji',[a,.45,w/2-.05],[b,.45,w/2-.05],[b,h-.45,w/2-.05],[a,h-.45,w/2-.05],{c:[1.0,1,1]});for(const t of[.25,.5,.75])B.box('red',lerp(a,b,t),h/2,w/2-.02,.05,h-.8,.05);B.box('red',(a+b)/2,h*.5,w/2-.02,b-a,.05,.05);}for(const t of[.3,h-.3,h])B.box('red',0,t,w/2,w+.4,.18,.2);
   for(let k=0;k<=6;k++){B.box('red',-w/2+w*k/6,h+.16,w/2+.2,.18,.18,.8);B.box('gold',-w/2+w*k/6,h+.16,w/2+.61,.1,.1,.02);}const L=w+1.5;for(const t of[.62,.36])B.box('red',0,t,w/2+.72,L,.06,.07);for(let k=0;k<=8;k++)B.box('red',-L/2+L*k/8,.32,w/2+.72,.07,.66,.07);B.box('red',0,0,w/2+.35,L,.10,.95);B.light(0,h*.5,w/2+.6,AMB,2.3,8);});
  const last=i===n-1;B.at(0,y+h+.22,0,0,()=>roof(B,{w:w+4.4,d:w+4.4,h:last?3.0:2.0,f:last?1:.56,curve:.5,lift:.62,sp:.40,kind:'hon',near:0,trim:'red',eave:.12,rs:1.1,raf:0,norid:!last}));for(const a of[1,-1])for(const b of[1,-1])B.lathe('gold',[[.02,.28],[.08,.2],[.12,0],[.10,0]],8,a*(w/2+2.05),y+h-.05+.3,b*(w/2+2.05));y+=h+(last?3.1:1.25);w*=.90;}
 B.cyl('gold',0,y+3,0,.07,.11,6.2,8,{c:[1,1,1]});B.box('gold',0,y+.05,0,.9,.4,.9);for(let i=0;i<9;i++)B.lathe('gold',[[.50-i*.032,-.05],[.56-i*.032,0],[.50-i*.032,.05]],14,0,y+.9+i*.42,0,{c:[1,1,1]});B.ball('gold',0,y+5.3,0,.24,{seg:10,c:[1,1,1]});B.lathe('gold',[[0,0],[.20,.15],[.0,.55]],10,0,y+5.7,0,{c:[1,1,1]});}
export {hall,pagoda};
export function buildShrine(B,K,L,A){const R=B.R,uv=A.uv;
 // 大鳥居(橋の先)と二の鳥居
 const up=(z,x,h,p=3.4)=>{for(const s of[1,-1]){B.light(s*x,1.6,z+1.7,[1,.40,.12],p,h*.8);B.light(s*x*.8,h*.62,z+2.2,[1,.40,.12],p,h*.8);}B.light(0,h*.80,z+2.6,[1,.42,.14],p*1.1,h*.8);};up(-59.2,5.1,11.6);up(-84.5,4.1,8.6,2.6);up(-99.2,4.2,9.5,3.2);
 B.chunk='S0';K.torii(0,0,-59.2,10.2,11.6,{gaku:'gaku2',r:.62});
 {const P=[];for(let i=0;i<=24;i++){const t=i/24;P.push([-5.0+10*t,7.25-.5*(1-Math.pow(2*t-1,2)),-58.5]);}B.tube('matte',P,.014,5,{c:[.1,.07,.06]});for(let i=0;i<9;i++){const q=P[Math.round((i+1)*2.4)];L.hang('round',q[0],q[1],q[2],[LC.redS,LC.cream][i%2],{s:.95,p:1.5,r:7});}}
 K.torii(0,0,-84.5,8.2,8.6,{gaku:'gaku'});
 // ---- 神社の広場 (原画2) ----
 B.chunk='S1';K.torii(0,0,-99.2,8.4,9.5,{gaku:'gaku',nawa:{t:3,ts:2.1},r:.52});
 for(const s of[1,-1]){
  // 狐の石像と苔の台座
  B.at(s*7.35,0,-101.6,0,()=>{const st=[[2.6,.6],[2.25,.7],[1.95,1.05],[2.15,.24]];let y=0;for(const[q,h]of st){const n=Math.round(q/.62);for(let a=0;a<4;a++)B.at(0,y+h/2,0,a*PI/2,()=>{for(let i=0;i<n;i++)B.box('stoneM',-q/2+q*(i+.5)/n,0,q/2-.2,q/n-.02,h-.02,.42,{ch:.035});});B.box('stoneM',0,y+h/2,0,q-.1,h-.04,q-.1);y+=h;}B.at(0,y-.02,-.15,-s*.95,()=>{B.mesh('stone',shapes.fox(),{c:[1,1,1],us:1.3});
    B.surf('fabric',18,5,(u,v)=>{const a=u*6.2832,r=.098+.045*(1-v)+.010*Math.sin(a*7)*(1-v);return[Math.sin(a)*r,.625-.10*(1-v)*(.35+.65*Math.max(0,Math.cos(a)))+.02*v,.118+Math.cos(a)*r*.98+.02*(1-v)];},{two:1,c:[.72,.03,.03]});B.tube('rope',Array.from({length:17},(_,i)=>{const a=i/16*6.2832;return[Math.sin(a)*.102,.640,.118+Math.cos(a)*.102];}),.012,6,{c:[.9,.15,.1]});},3.0);B.col(-1.2,-1.2,1.2,1.2,-1,9);B.light(s*-1.6,3.6,2.6,WARM,4.2,7);});
  K.redLantern(s*5.95,0,-94.2,1.08,{ry:0,H:1.05,p:2.6,r:8});K.stoneLantern(s*4.75,0,-95.4,.80,0,{p:2});K.fence(s*4.1,-96.4,s*11.4,-96.4,0,0);
  for(const[x,z,q]of[[10.2,-98.4,.85],[6.0,-104.6,.8],[10.6,-103.6,.8]])K.redLantern(s*x,0,z,q,{H:1.1,p:2.2,r:7});K.stoneLantern(s*4.9,0,-104.4,.85,0,{p:1.6});
  // 石段の両脇の灯籠
  for(let i=0;i<6;i++){const z=-108.0-i*2.7,y=HH*(Z.st0-z)/SL;K.redLantern(s*(6.35+(i%2)*.75),y-.2,z,.74+(i%2)*.1,{H:1.35,p:2.2,r:7,nc:1,far:i>4});}
  // 石段の袖石と欄干
  const W=4.95,sl=12/(Z.st0-Z.st1);for(const[a,b]of[[Z.st0,Z.st1]]){const ya=HH*(Z.st0-a)/SL,yb=HH*(Z.st0-b)/SL;B.beam('stone',[s*W,ya+.20,a+.3],[s*W,yb+.28,b-.2],.48,.62,{ch:.04});}B.box('stoneM',s*W,.55,Z.st0+.55,.72,1.1,.72,{ch:.05});
  K.fence(s*5.05,Z.st0+.4,s*5.05,Z.st0-4,.45,HH*4/SL+.35,{nc:1});
  for(let j=0;j<8;j++)for(let i=0;i<15;i++){const z=Z.st0-.4-i*1.08,y=HH*(Z.st0-z)/SL-.25-j*.0;if(j>2)continue;B.box('stoneM',s*(5.45+j*.15),y+.15-j*.55+.35,z,.5,.53,1.04,{ch:.06,ry:R.r(-.04,.04)});}
 }
 // 石段 (欠けと目地のある1段ずつの石)
 B.chunk='S2';const n=42;for(let i=0;i<6;i++)for(const s of[1,-1])B.light(s*2.4,HH*(i+.5)/6+1.7,Z.st0-(i+.5)*SL/6,AMB,1.5,5);for(let i=0;i<n;i++){const y=HH*(i+1)/n,z=Z.st0-(i+.5)*SL/n;let x=-4.75;while(x<4.74){const w=Math.min(4.75-x,R.r(1.2,2.1)),q=4.75-x-w<.6?4.75-x:w;B.box('paveS',x+q/2,y-.16+R()*.006,z-.06,q-.012,.32,SL/n+.16,{ch:.022,c:(t=>[t,t,t])(.72+.28*R()),skip:['z-','y-']});x+=q;}}
 // 両脇の建物 (原画2の左右)
 B.chunk='S3';B.at(-15.6,0,-100.5,PI/2,()=>hall(B,K,{w:13,d:4.6,h:2.9,base:1.1,rh:2.3,f:.4,k:1}));B.at(16.2,0,-102.5,-PI/2,()=>{const q=hall(B,K,{w:7.5,d:6.0,h:3.3,base:1.6,rh:1.7,f:.60,lift:.5});B.at(0,q.y+4.5,0,0,()=>hall(B,K,{w:5.2,d:4.2,h:2.4,base:0,rh:2.3,f:.5,lift:.55,bm:'red',ov:3}));});
 // 高台の石畳・拝殿
 const OS=-134;B.at(0,DY,DZ,0,()=>{B.chunk='S4';for(let i=0;i<30;i++)for(let j=0;j<24;j++){const x=-18+i*1.2+.6,z=OS-.02-j*1.5-.75;if(z<-146.5&&Math.abs(x)<7.6)continue;B.box('paveS',x+(j%2)*.0,11.9,z,1.19,.2,1.49,{ch:.018,c:(t=>[t,t,t])(.72+.28*R()),skip:['y-','x-','z-']});}
 B.at(0,12,-150.5,0,()=>{const w=15.4,d=10.5,base=1.07;const q=hall(B,K,{w,d,h:4.2,base,rh:6.2,f:.46,lift:1.0,openC:1.6,nb:7,nd:4,ov:5.0,sp:.36,rs:1.7,gap:3.2});
  // 中: 幣と鏡
  for(let i=0;i<12;i++)B.box('woodP',-3+i*.55,q.y+.01,1.5,.54,.05,7.2,{c:[.6,.45,.34],axis:2});boards(B,'woodR',-3.3,3.3,q.y,q.y+4,-1.8,true);for(const s of[1,-1]){B.at(s*3.3,0,1.6,-s*PI/2,()=>boards(B,'woodR',-3.4,3.4,q.y,q.y+4,0,true));}
  B.box('woodB',0,q.y+4.0,1.6,6.6,.1,7);B.box('black',0,q.y+.45,-.9,3.6,.9,.9,{ch:.02});B.box('gold',0,q.y+.92,-.9,3.7,.05,1.0);B.cyl('gold',0,q.y+1.85,-1.0,.62,.62,.08,28,{rx:PI/2,c:[1,1,1]});B.cyl('glow',0,q.y+1.85,-.95,.52,.52,.06,28,{rx:PI/2,c:[1,.86,.55]});for(const s of[1,-1]){B.lathe('gold',[[.05,0],[.12,.04],[.05,.1],[.04,.5],[.14,.62],[.15,.66]],12,s*1.3,q.y+.95,-.8);K.andon(s*2.3,.6,{y:q.y,nc:1,k:'anK',p:1.6});for(let i=0;i<3;i++)L.hang('long',s*(1.5+i*.75),q.y+3.5,2.6,LC.kami,{s:1.1,p:1.0});}B.light(0,q.y+1.9,0,[1,.72,.32],6,8);B.light(0,q.y+2.4,3,AMB,4,7);
  // 向拝と唐破風
  const pz=d/2+3.5;for(const s of[1,-1]){B.box('stone',s*3.15,.18,pz,.8,.36,.8,{ch:.05});B.box('red',s*3.15,2.6,pz,.42,4.6,.42,{ch:.05});B.box('gold',s*3.15,.50,pz,.46,.20,.46);B.box('gold',s*3.15,4.55,pz,.46,.16,.46);B.beam('red',[s*3.15,4.7,pz],[s*3.15,5.1,d/2],.28,.34);for(let i=0;i<3;i++)B.box(i%2?'gold':'red',s*3.15,4.98+i*.16,pz,.5+i*.22,.13,.5,{ch:.02});}
  B.box('red',0,4.55,pz,7.2,.46,.34,{ch:.05});B.box('red',0,5.35,pz,8.2,.26,.34,{ch:.04});for(let i=-1;i<2;i++)B.poly('gold',[],0)||B.at(i*1.5,4.95,pz+.1,0,()=>B.poly('gold',[[-.5,-.2],[.5,-.2],[.28,.0],[.16,.22],[-.16,.22],[-.28,0]],.08,{c:[1,1,1]}));
  // 唐破風: 中央が高くふくらみ両端が反る曲線
  const KW=5.6,ky=x=>{const t=Math.min(1,Math.abs(x)/KW);return 1.55*(Math.cos(Math.min(1,t/.72)*PI)*.5+.5)+.34*Math.pow(Math.max(0,(t-.60)/.40),2);};const z0=d/2-.6,z1=pz+2.0,nn=Math.round(KW*2/.30);
  for(let i=0;i<nn;i++){const a=-KW+i*2*KW/nn,b=a+2*KW/nn;const c=.8+.2*R();B.surf('kawara',6,12,(u,v)=>{const x=lerp(a,b,u),e=u>.5?Math.sin((u-.5)*2*PI)*.085:0;return[x,5.62+ky(x)+e+.02*Math.round(v*12%1),lerp(z1,z0,v)];},{c:[c,c,c],uv:(u,v)=>[u*.3,v*5]});}
  for(let i=0;i<32;i++){const x0=-KW+i*2*KW/32,x1=x0+2*KW/32;B.beam('red',[x0,5.40+ky(x0),z1-.05],[x1,5.40+ky(x1),z1-.05],.34,.14);B.beam('gold',[x0,5.55+ky(x0),z1+.03],[x1,5.55+ky(x1),z1+.03],.05,.05);B.beam('gold',[x0,5.24+ky(x0),z1+.03],[x1,5.24+ky(x1),z1+.03],.04,.04);}
  B.surf('red',24,1,(u,v)=>{const x=lerp(-KW+.1,KW-.1,u);return[x,5.48+ky(x),lerp(z1,z0,v)];},{flip:1,us:5,c:[.7,.6,.6]});for(let i=0;i<22;i++){const x=-KW+.3+i*(KW*2-.6)/21;B.beam('red',[x,5.40+ky(x),z1-.1],[x,5.40+ky(x),z0],.09,.10);}
  {const pts=[];for(let i=0;i<=20;i++){const x=-3.3+i*.33;pts.push([x,5.2+ky(x)]);}B.at(0,0,pz+.18,0,()=>B.poly('red',[[-3.3,5.35],...pts,[3.3,5.35]],.05,{c:[.7,.6,.6]}));}
  // 破風の金の飾り
  B.at(0,6.55,z1+.06,0,()=>{for(let i=0;i<9;i++){const a=(i-4)*.36;B.at(Math.sin(a)*.25,Math.cos(a)*.1-.12,0,0,()=>B.poly('gold',[[0,0],[-.11,-.36],[0,-.60],[.11,-.36]],.05,{c:[1,1,1]}),1,0,-a*2);}B.ball('gold',0,-.08,.06,.16,{sz:.5,c:[1,1,1]});});B.at(0,5.72,pz+.26,0,()=>{for(const s of[1,-1]){const p=[];for(let i=0;i<=30;i++){const t=i/30;p.push([s*(.2+t*2.0),.12*Math.sin(t*9)+.12,0]);}B.tube('gold',p,q=>.055*(1-q*.7),7,{c:[1,1,1]});for(let i=0;i<4;i++)B.ball('gold',s*(.45+i*.45),.14+.14*Math.sin(i*2),.03,.12-i*.016,{sz:.5,seg:10,c:[1,1,1]});}B.ball('gold',0,.18,.05,.24,{sz:.5,c:[1,1,1]});});
  B.at(0,5.62+1.55+.10,z1-.1,0,()=>{B.poly('kawara',[[-.5,-.05],[.5,-.05],[.42,.25],[.2,.6],[0,.72],[-.2,.6],[-.42,.25]],.14);B.ball('gold',0,.28,.14,.16,{sz:.5,c:[1,1,1]});});B.tube('kawara',[[0,7.28,z1-.15],[0,7.28,z0]],.16,8);
  // 鈴と緒・賽銭箱・注連縄・幕
  K.shimenawa(0,4.72,pz+.30,6.1,.55,.15,{t:3,ts:3.1,shide:.46});B.lathe('gold',[[0,-.42],[.20,-.40],[.38,-.22],[.40,-.06],[.44,0],[.40,.06],[.38,.24],[.20,.42],[.07,.47],[.06,.56],[0,.58]],24,0,4.05,pz-.55,{c:[1,1,1]});B.box('matte',0,3.70,pz-.55,.5,.05,.06,{c:[.03,.02,.02]});K.bell=B.w(0,4,pz-.55);
  {const p=[];for(let i=0;i<=20;i++)p.push([0,3.6-i*.115,pz-.45+.02*Math.sin(i)]);for(const[a,c]of[[0,[.85,.1,.1]],[2.09,[.95,.92,.85]],[4.18,[.95,.7,.2]]])B.tube('fabric',p.map((q,i)=>[q[0]+Math.cos(a+i*.9)*.045,q[1],q[2]+Math.sin(a+i*.9)*.045]),.05,7,{c});}
  B.box('woodB',0,base+.62,d/2+.55,2.1,.14,.95,{ch:.02});for(const s of[1,-1])B.box('woodB',0,base+.30,d/2+.55+s*.42,2.0,.60,.06);for(const s of[1,-1])B.box('woodB',s*1.0,base+.30,d/2+.55,.06,.60,.9);for(let i=0;i<13;i++)B.box('woodP',-.9+i*.15,base+.72,d/2+.55,.05,.07,.85,{rz:.7,c:[.5,.36,.28]});for(const x of[-.9,.9])B.box('gold',x,base+.3,d/2+1.0,.12,.60,.01);
  for(const s of[1,-1]){const u=uv.norenP;B.surf('signS',16,6,(a,b)=>{const x=s*(1.0+a*3.2);return[x,4.35-.95*(1-b)*(1-.55*a)-.1+.0*b+ (b)*.0,d/2+.45+.05*Math.sin(a*20)];},{uv:(a,b)=>[lerp(u[0],u[2],s>0?a:1-a),lerp(u[1],u[3],b)],sway:(a,b)=>(1-b)*.5,c:[1,1,1]});}
  for(const s of[1,-1])for(let i=0;i<2;i++)L.hang('big',s*(2.3+i*2.5),4.9-(i?.2:0),pz+.2-(i?2.1:0),LC.kami,{s:.85,p:3.0});
  // 正面の木の階段
  for(let i=0;i<8;i++)B.box('woodR',0,base*(i+.5)/8+.09,d/2+2.95-i*.24,6.2,base/8+.02,.34,{ch:.012});for(const s of[1,-1]){B.beam('red',[s*3.15,.9,d/2+3.1],[s*3.15,base+.95,d/2+.9],.12,.12);B.beam('red',[s*3.15,.45,d/2+3.1],[s*3.15,base+.5,d/2+.9],.07,.07);}
  B.light(0,2.6,d/2+4.6,WARM,3.2,8);B.light(0,5.0,d/2+1.6,AMB,2.6,6);B.col(-w/2-.9,-d/2-1,-3.3,d/2+.0,-1,20);B.col(3.3,-d/2-1,w/2+.9,d/2,-1,20);B.col(-3.3,-d/2,3.3,1.0,-1,20);for(const s of[1,-1])B.col(s*3.15-.25,pz-.25,s*3.15+.25,pz+.25,-1,9);B.col(-1.05,d/2,1.05,d/2+1.05,-1,3);});
 for(const s of[1,-1]){K.redLantern(s*6.2,12,-136.6,1.0,{p:2.4,r:8});K.redLantern(s*11.5,12,-139.2,1.0,{p:2.4,r:8});K.stoneLantern(s*15.5,12,-144,1.0,0,{p:2});K.stoneLantern(s*15.5,12,-152,1.0,0,{p:2});K.fence(s*5.4,OS-.2,s*18.2,OS-.2,12,12);K.fence(s*18.2,OS-.2,s*18.2,Z.te,12,12,{slim:1});}
 K.fence(-18.2,Z.te,7.8,Z.te,12,12,{slim:1});K.fence(16.2,Z.te,18.2,Z.te,12,12);
 // 絵馬掛け
 B.at(-13.2,12,-140.5,.5,()=>{for(const s of[1,-1])B.box('woodR',s*1.6,1.1,0,.12,2.2,.12);B.at(0,2.15,0,0,()=>roof(B,{w:4.1,d:1.5,h:.5,f:0,curve:.2,sp:.3,rs:.5,trim:'woodR',raf:0}));for(const y of[.8,1.25,1.7]){B.box('woodR',0,y,0,3.3,.05,.05);for(let i=0;i<17;i++)B.pic('sign',-1.5+i*.19+R()*.03,y-.16+R()*.03,.05+(i%2)*.02,.20,.15,uv.ema,{rz:R.r(-.12,.12)});}B.col(-1.7,-.3,1.7,.3,-1,2);B.light(0,1.6,.9,WARM,1.0,3.5);});
 // 手水舎
 B.at(13.2,12,-140.2,-.4,()=>{for(const a of[1,-1])for(const b of[1,-1])B.box('red',a*1.5,1.35,b*1.0,.18,2.7,.18,{ch:.02});for(const b of[1,-1])B.box('red',0,2.5,b*1.0,3.6,.2,.16);B.at(0,2.68,0,0,()=>roof(B,{w:4.8,d:3.8,h:1.25,f:.4,curve:.4,lift:.25,sp:.3,kind:'hon',trim:'red',rs:.7,raf:1}));B.box('stoneM',0,.35,0,2.2,.7,1.1,{ch:.08});B.box('gloss',0,.68,0,1.9,.05,.8,{c:[.06,.14,.18]});for(let i=0;i<5;i++)B.cyl('woodP',-.7+i*.33,.77,0,.014,.014,1.1,6,{rx:PI/2});L.hang('long',0,2.4,.4,LC.kami,{s:1});B.col(-1.6,-1.1,1.6,1.1,-1,3);});
 });
 // 塔と御殿(遠景)
 B.chunk='F1';B.at(36,25.2,-128,-.45,()=>pagoda(B,K,5),1.05);B.chunk='F2';B.at(-31,25.2,-153,.3,()=>pagoda(B,K,3),.9);
 B.chunk='F3';B.at(25.5,47,-181,-.12,()=>{const q=hall(B,K,{w:17,d:10,h:3.6,base:1.5,far:1,f:.5,rh:5.2,ov:4,lift:.9,sp:.5,rs:1.6});B.at(0,q.y+5.0,0,0,()=>hall(B,K,{w:10.5,d:6,h:2.6,base:0,far:1,f:.5,rh:3.6,ov:3.6,lift:.8,sp:.5,bm:'red',rs:1.4}));B.at(-14,-1.2,2.5,.15,()=>hall(B,K,{w:7.5,d:5.5,h:2.8,base:1,far:1,f:.5,rh:2.8,ov:3,sp:.5}));B.at(14.5,-2.4,1.5,-.2,()=>hall(B,K,{w:8,d:5.5,h:2.8,base:1,far:1,f:.5,rh:2.8,ov:3,sp:.5}));});
 B.chunk='F4';[[-40,-122,.5,8],[-26,-118,.35,7],[27,-150,-.3,7],[-24,-128.5,.3,6],[24,-117,-.5,6],[-52,-95,.6,8],[55,-96,-.6,8],[30,-136,-.4,6.5]].forEach(([x,z,ry,w])=>{B.at(x,terrH(x,z)+.2,z,ry,()=>hall(B,K,{w,d:w*.7,h:2.7,base:1,far:1,f:.5,rh:w*.36,ov:2.8,sp:.5,lift:.6}));});
 // ---- 千本鳥居 ----
 B.at(0,DY,DZ,0,()=>{
 B.chunk='P0';let z=Z.te-1.2,i=0;while(z>Z.pe+.5){const t=(Z.te-z)/(Z.te-Z.pe);B.chunk='P'+(t*4|0);const x=pathX(z),y=pathY(z),a=Math.atan2(pathX(z-.5)-pathX(z+.5),-1);const big=i%9===0;K.torii(x,y-.15,z,big?3.0:2.72,big?3.75:3.25+.12*Math.sin(i*1.7),{ry:PI+a,lite:1,seg:10,r:big?.16:.135});
  for(const s of[1,-1]){B.at(x,y,z,PI+a,()=>{if(i%4===2)K.andon(s*1.02,.42,{w:.24,h:.42,p:2.2,r:5.5,nc:1,k:i%2?'anS':'anK'});});}z-=.92;i++;}
 for(let q=0;q<124;q++){const zz=Z.te+.2-q*.46,x=pathX(zz),y=pathY(zz);B.chunk='P'+(Math.min(3,q/31|0));B.box('paveS',x,y-.10,zz,2.5,.22,.50,{ch:.03,c:(t=>[t,t,t])(.7+.3*R()),ry:Math.atan2(pathX(zz-.5)-pathX(zz+.5),1)*-.6});}
 // 先の台
 B.chunk='E';B.cyl('stoneM',0,17.0,-233,7.3,8.6,5.9,40);for(let r=0;r<6;r++){const m=Math.max(1,r*6);for(let k=0;k<m;k++){const a0=k/m*6.2832,a1=(k+1)/m*6.2832,r0=r?r*1.15-.55:0,r1=(r+1)*1.15-.55;B.surf('paveS',Math.max(2,Math.round(30/m)),1,(u,v)=>{const a=lerp(a0,a1,u)+(.006),q=lerp(r1-.02,r0,v);return[Math.cos(a)*q,20.0+.01*((k*7+r)%3),-233+Math.sin(a)*q];},{flip:1,c:(t=>[t,t,t])(.7+.3*R()),uv:(u,v)=>[(a0+u)*2+r,v*1.1]});}}
 const ring=22;for(let k=0;k<ring;k++){const a=PI/2+.34+(k/ring)*(6.2832-.68),b=PI/2+.34+((k+1)/ring)*(6.2832-.68);K.fence(Math.cos(a)*6.75,-233+Math.sin(a)*6.75,Math.cos(b)*6.75,-233+Math.sin(b)*6.75,20,20,{nc:1,slim:k%2});}
 for(const s of[1,-1])B.light(s*2.6,22,-236.8,[1,.42,.13],3.6,7);B.light(0,24.5,-236.5,[1,.42,.13],3,7);B.light(0,21.6,-231,AMB,1.4,7);K.torii(0,20,-238.6,5.4,6.2,{gaku:'gaku2',nawa:{t:3,ts:2.3},r:.30});for(const s of[1,-1]){K.stoneLantern(s*4.6,20,-236.0,.9,0,{p:2});B.at(s*3.6,20,-229.6,0,()=>{B.box('stoneM',0,.45,0,1.0,.9,1.2,{ch:.05});B.at(0,.9,0,-s*.5+PI*0,()=>B.mesh('stone',shapes.fox(),{c:[1,1,1]}),1.25);B.col(-.6,-.7,.6,.7,-1,3);});}
 });
}
// 鳥居の先の異界: 雲の海、月へ昇る鳥居、浮き島、九尾
export function buildVista(scene,B,K,mats){const g=new THREE.Group();
 const sea=new THREE.Mesh(new THREE.PlaneGeometry(900,700,1,1).rotateX(-PI/2).translate(0,DY,-458),new THREE.ShaderMaterial({uniforms:{...U},vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:`varying vec3 w;uniform float uT;uniform vec3 uMoonD,uHazeA,uHazeB;${COMMON}
  float f(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){float v=vn2(p);s+=a*(1.-abs(v*2.-1.));p=p*2.03+5.1;a*=.5;}return s;}
  void main(){vec3 V=normalize(w-cameraPosition);vec3 c=vec3(0.);float A=0.;for(int i=0;i<14;i++){float h=6.-float(i)*1.0;float t=(h-cameraPosition.y)/min(V.y,-1e-3);vec3 p=cameraPosition+V*t;if(V.y>-1e-3)break;float d=f(p.xz*.022+vec2(uT*.006,uT*.002))*.75+f(p.xz*.09-uT*.008)*.25;float th=.46+.030*float(13-i);float a=smoothstep(th,th+.07,d);if(a>0.){float d2=f((p.xz+uMoonD.xz*-9.)*.022+vec2(uT*.006,uT*.002))*.75+f((p.xz+uMoonD.xz*-9.)*.09-uT*.008)*.25;float l=clamp(.45+(d2-d)*-3.2+.045*float(13-i),0.,1.);vec3 q=mix(vec3(.030,.034,.115),vec3(.17,.19,.40),l)+vec3(.50,.27,.20)*pow(max(dot(normalize(vec3(V.x,0.,V.z)),normalize(vec3(uMoonD.x,0.,uMoonD.z))),0.),14.)*l*.55;c+=q*a*(1.-A);A+=a*(1.-A);}if(A>.97)break;}
   c+=vec3(.022,.026,.090)*(1.-A);float ds=length(w-cameraPosition);c=mix(c,hazeCol(V,uMoonD,uHazeA,uHazeB)*1.15,smoothstep(120.,620.,ds)*.85);gl_FragColor=vec4(c,1.);}`}));
 sea.frustumCulled=false;g.add(sea);sea.userData.noMir=1;
 // 雲の峰: 海から立ち上がる雲のかたまり
 {const n=150,q=new THREE.InstancedBufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));q.setIndex([0,1,2,0,2,3]);const a=[];for(let i=0;i<n;i++){const d=32+Math.pow(B.R(),.8)*330,an=(B.R()*2-1)*1.25;a.push([Math.sin(an)*d,1.5-d*.008+B.R()*3+(i%9===0?d*.03:0),-226-Math.cos(an)*d,13+d*.16*(.6+B.R())]);}a.sort((x,y)=>x[2]-y[2]);q.setAttribute('a',new THREE.InstancedBufferAttribute(new Float32Array(a.flat()),4));q.instanceCount=n;
 const m=new THREE.Mesh(q,new THREE.ShaderMaterial({uniforms:{...U},transparent:true,depthWrite:false,vertexShader:`attribute vec4 a;varying vec2 u;varying float s;varying vec3 w;uniform float uT;void main(){u=position.xy;s=a.x+a.z;vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);w=a.xyz+vec3(sin(uT*.03+s)*3.,0.,0.)+R*u.x*a.w*1.9+vec3(0.,1.,0.)*u.y*a.w*.62;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,fragmentShader:`varying vec2 u;varying float s;varying vec3 w;uniform float uT;uniform vec3 uMoonD,uHazeA,uHazeB;${COMMON}float pf(vec2 p){return fb2(p*2.4+s*3.1+vec2(uT*.01,0.))*.6+fb2(p*6.3+s)*.4;}void main(){float n=pf(u*vec2(1.9,1.));float r=length(u*vec2(1.,1.15));float d=.50-r+(n-.5)*.42;float a=smoothstep(.02,.24,d)*smoothstep(-.5,-.12,u.y+.12*n);float n2=pf((u+vec2(.05,.10))*vec2(1.9,1.));float l=clamp(.42+(n-n2)*2.4+u.y*.95,0.,1.);vec3 V=normalize(w-cameraPosition);vec3 c=mix(vec3(.030,.036,.115),vec3(.20,.22,.43),l)+vec3(.85,.50,.38)*pow(max(dot(normalize(vec3(V.x,0.,V.z)),normalize(vec3(uMoonD.x,0.,uMoonD.z))),0.),16.)*l*.34;c=mix(c,hazeCol(V,uMoonD,uHazeA,uHazeB)*1.1,smoothstep(90.,520.,length(w-cameraPosition))*.8);gl_FragColor=vec4(c,a*.92);}`}));m.frustumCulled=false;m.renderOrder=1;m.userData.noMir=1;g.add(m);}
 B.chunk='V';const R=B.R,md=U.uMoonD.value;const az=Math.atan2(md.x,-md.z);
 B.at(0,DY,DZ,0,()=>{for(let i=0;i<11;i++){const d=24+i*17+i*i*1.4,w=Math.sin(i*.9)*(2.5+i*1.2),x=Math.sin(az)*d+Math.cos(az)*w,z=-238-Math.cos(az)*d+Math.sin(az)*w,y=16+i*3.4+i*i*.36;K.torii(x,y,z,8+i*1.3,9.5+i*1.5,{ry:-az*1.0+Math.sin(i)*.12,lite:i>1});B.light(x,y+(9.5+i*1.5)*.45,z+4,[1,.42,.15],7+i*1.5,16+i*1.5);for(const s of[1,-1])B.ball('glow',x+s*(5.6+i*.9),y+3.5,z,.35+i*.04,{seg:8,c:[.5,.62,1]});}
 const isl=[[-52,18,-300,15,0],[50,30,-330,17,1],[-96,34,-380,24,2],[104,20,-400,22,0],[-26,46,-430,15,1],[24,8,-285,8,3],[-30,6,-272,7,3],[140,60,-470,26,2]];for(const[x,y,z,r,t]of isl){const s=R()*50;B.at(x,y,z,R()*.6-.3,()=>{B.surf('rock',36,18,(u,v)=>{const a=-u*6.28318,c=Math.cos(a),q=Math.sin(a);const n=fbm(c*2+s,q*2+v*3+s)*1.1+.45;const rr=v>.72?r*(1-(v-.72)/.28*.999)*(.8+.35*n):r*(.06+Math.pow(v/.72,.62)*.94)*(.55+.62*n);const yy=v>.72?(v-.72)*r*.34*n:-Math.pow(1-v/.72,1.25)*r*1.55+(fbm(c*5+s,q*5+v*9)-.5)*r*.25*(1-v/.72);return[c*rr,yy,q*rr];},{wrap:1,us:r*.5,vs:r*.4});
   if(t===0)B.at(0,r*.07,0,0,()=>pagoda(B,K,3),.8);if(t===1)B.at(0,r*.07+.3,0,0,()=>hall(B,K,{w:9,d:6,h:3,base:1,far:1,f:.5,rh:3.4,ov:3.4,sp:.5,lift:.9}));if(t===2)B.at(0,r*.07+.3,0,0,()=>{hall(B,K,{w:15,d:9,h:3.6,base:1,far:1,f:.5,rh:5,ov:4,sp:.6,lift:1});B.at(-r*.5,0,3,0,()=>pagoda(B,K,5),.7);});if(t===3)K.stoneLantern(0,r*.1,0,1.3,0,{});});}});
 return g;}
