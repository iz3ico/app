/* ---------- THE MOONLIT CASTLE ---------- */
const CSTONE=[[.4,.38,.37],[.36,.35,.37],[.45,.41,.36],[.33,.32,.34],[.42,.39,.39]];
const CROOF=[[.055,.075,.125],[.045,.06,.1],[.075,.075,.11],[.05,.085,.11]];
function cwin(A,x,y,z,a,w,h,r,o={}){addWindow(A,MT(x,y,z,0,a,0),w,h,{arch:o.arch||'point',lit:r()<(o.p??.55)+.22?r.r(.7,1.45):0,seed:r(),col:[.46,.42,.38],t:o.t??.16,sill:o.sill??true,lod:o.lod,outline:o.outline})}
function finial(A,x,y,z,h){A.add('gold',prism(6,.12,.02,h),MT(x,y,z),[.5,.36,.14]);A.add('gold',ball,MT(x,y+h*.3,z,0,0,0,.34),[.55,.4,.15]);A.add('gold',ball,MT(x,y+h*.62,z,0,0,0,.2),[.55,.4,.15])}
function pinnacle(A,x,y,z,s,col,roof){A.add('castle',prism(4,.55*s,.5*s,1.8*s),MT(x,y,z,0,.3,0),col);A.add('croof',spire(4,.75*s,3.2*s,.1),MT(x,y+1.8*s,z,0,.3,0),roof);A.add('gold',ball,MT(x,y+5.1*s,z,0,0,0,.16*s),[.5,.36,.14])}
/* every tower is its own composition: plan, crown, roof and windows all vary */
function tower(A,o){const r=RNG(o.seed),x=o.x,z=o.z,y0=o.y0??CAS.y,R=o.r,n=o.sides??8,h=o.h,col=tone(r,r.pick(CSTONE),.07),rc=tone(r,r.pick(CROOF),.12);
  A.add('castle',prism(n,R*1.22,R*1.05,o.plinth??4),MT(x,y0-1.5,z),col);
  A.add('castle',prism(n,R*1.05,R*.96,h),MT(x,y0,z),col);
  for(let y=r.r(7,10);y<h-4;y+=r.r(8,13))A.add('trim',prism(n,R+.34,R+.34,.5),MT(x,y0+y,z),[.5,.47,.44]);
  if(o.buttress)for(let k=0;k<4;k++){const a=(k+.5)*PI/2,bh=h*r.r(.45,.6);for(let s=0;s<3;s++)A.add('castle',wbox(1.6-s*.3,bh*(1-s*.27),1.4),MT(x+sin(a)*(R+.55-s*.14),y0+bh*.0+ (s?0:0),z+cos(a)*(R+.55-s*.14),0,a,0),col);pinnacle(A,x+sin(a)*(R+.5),y0+bh,z+cos(a)*(R+.5),.55,col,rc)}
  // corbelled crown
  let top=y0+h;const nc=max(10,round(TAU*R/1.3));
  for(let k=0;k<nc;k++){const a=k/nc*TAU;A.add('trim',wbox(.42,.9,.75),MT(x+sin(a)*(R+.28),top-.9,z+cos(a)*(R+.28),0,a,0),[.45,.43,.41])}
  A.add('castle',prism(n,R+.75,R+.75,.7),MT(x,top,z),col);
  const merl=max(8,round(TAU*(R+.6)/1.7));for(let k=0;k<merl;k++){const a=(k+.5)/merl*TAU;A.add('castle',wbox(.75,.9,.45),MT(x+sin(a)*(R+.55),top+.7,z+cos(a)*(R+.55),0,a,0),col)}
  top+=.7;
  const d=o.drum??R*r.r(.9,1.6);
  if(d>0){const R2=R*.8;A.add('castle',prism(n,R2,R2,d),MT(x,top,z),col);
    const nw=n<=8?n:8;for(let k=0;k<nw;k++){const a=(k)/nw*TAU;const ap=n<=10?R2*cos(PI/n):R2;cwin(A,x+sin(a)*(ap+.02),top+d*.2,z+cos(a)*(ap+.02),a,min(1.3,R2*.34),min(d*.62,3.6),r,{p:.6,sill:false})}
    top+=d;A.add('trim',prism(n,R2+.5,R2+.5,.45),MT(x,top-.2,z),[.5,.47,.44]);
    const RR=R2+.55,rh=o.roofH;A.add('croof',spire(o.roofSides??(r()<.5?8:20),RR,rh,o.flare??.2),MT(x,top+.2,z),rc);
    // gablets and pinnacles around the foot of the roof
    const ng=o.gablets??(r()<.5?4:0);for(let k=0;k<ng;k++){const a=k/ng*TAU+.0,gx=x+sin(a)*RR*.68,gz=z+cos(a)*RR*.68,gy=top+rh*.13;A.add('castle',wbox(1.5,2.1,1.6),MT(gx,gy,gz,0,a,0),col);A.add('croof',spire(4,1.35,2.6,.1),MT(gx,gy+2.1,gz,0,a,0),rc);cwin(A,gx+sin(a)*.82,gy+.3,gz+cos(a)*.82,a,.7,1.5,r,{p:.7,sill:false,t:.1})}
    if(o.pinn??r()<.6)for(let k=0;k<6;k++){const a=(k+.5)/6*TAU;pinnacle(A,x+sin(a)*(RR+.15),top-.3,z+cos(a)*(RR+.15),.45,col,rc)}
    finial(A,x,top+rh-.2,z,o.fin??4)}
  else{A.add('croof',spire(n,R+.9,o.roofH,.18),MT(x,top,z),rc);finial(A,x,top+o.roofH-.2,z,o.fin??3.5)}
  // windows spiralling up the shaft, mostly toward the town
  const step=o.wstep??6.4;let ang=r.r(-.8,.8);for(let y=o.wy0??7;y<h-4;y+=step){ang=r.r(-1.35,1.35);const a=n<=10?round(ang/(TAU/n))*(TAU/n):ang;const ap=(n<=10?cos(PI/n):1)*mix(R*1.05,R*.96,y/h);
    cwin(A,x+sin(a)*(ap+.03),y0+y,z+cos(a)*(ap+.03),a,r.r(.75,1.15),r.r(2,3),r,{p:o.p??.55});
    if(r()<.55&&R>3){const a2=a+(a>0?-1:1)*(TAU/n);cwin(A,x+sin(a2)*(ap+.03),y0+y+r.s(1),z+cos(a2)*(ap+.03),a2,.7,1.7,r,{p:.4})}}
  if(o.balcony)balcony(A,x,y0+h*o.balcony,z,R,r)
  if(o.turret){const a=o.turret,tx=x+sin(a)*(R+.4),tz=z+cos(a)*(R+.4),ty=y0+h*.62,th=h*.38+4,tr=R*.36;A.add('trim',prism(8,.25,tr,4),MT(tx,ty-4,tz),[.45,.43,.4]);A.add('castle',prism(8,tr,tr,th),MT(tx,ty,tz),col);A.add('croof',spire(8,tr+.45,th*.62,.18),MT(tx,ty+th,tz),rc);finial(A,tx,ty+th+th*.62-.2,tz,2);for(let y=2;y<th-2;y+=4.5)cwin(A,tx+sin(a)*(tr*.93),ty+y,tz+cos(a)*(tr*.93),a,.55,1.5,r,{p:.6,sill:false,t:.1})}
  if(o.up!==0)addLamp(V(x+sin(.1)*(R+4),y0+2.5,z+cos(.1)*(R+4)),{i:(o.up??1)*3.2,r:max(14,h*.55),c:[1,.5,.16],flick:.02,map:0})}
function balcony(A,x,y,z,R,r){const a=r.r(-.5,.5),m=MT(x+sin(a)*(R+.8),y,z+cos(a)*(R+.8),0,a,0);const c=[.46,.43,.4],P=(X,Y,Z)=>m.clone().multiply(MT(X,Y,Z));
  A.add('trim',wbox(3.2,.35,1.8),P(0,0,0),c);for(const s of[-1.2,0,1.2])A.add('trim',wbox(.35,1.4,.9),P(s,-1.2,-.4),c);
  for(let k=0;k<=9;k++)A.add('trim',prism(6,.09,.07,.9),P(-1.45+k*.322,.35,.8),c);for(const s of[-1,1])for(let k=0;k<3;k++)A.add('trim',prism(6,.09,.07,.9),P(s*1.45,.35,.8-k*.5),c);
  A.add('trim',wbox(3.2,.18,.22),P(0,1.25,.8),c);addWindow(A,P(0,.35,-.66),1.3,2.6,{arch:'point',lit:1.2,seed:r(),col:c,t:.14,sill:false});addLamp(V(0,1.6,.3).applyMatrix4(m),{i:1.8,r:7,map:0})}
/* a straight run of rampart with arrow loops, buttresses and crenels */
function rampart(A,x0,z0,x1,z1,h,o={}){const dx=x1-x0,dz=z1-z0,L=hypot(dx,dz),a=Math.atan2(-dz,dx),mx=(x0+x1)/2,mz=(z0+z1)/2,r=RNG(floor(abs(x0*31+z0*17))+3),y=CAS.y,col=tone(r,CSTONE[1],.06);
  // outward normal
  let nx=-dz/L,nz=dx/L;if(nx*(mx-CAS.x)+nz*(mz-CAS.z)<0){nx=-nx;nz=-nz}const out=Math.atan2(nx,nz);
  const M=(t,Y,off,ry)=>MT(mx+dx*t+nx*off,Y,mz+dz*t+nz*off,0,ry??out,0);
  A.add('castle',wbox(L,h+9,3.4,r()*9),M(0,y-9,0),col);A.add('trim',wbox(L,.5,4),M(0,y+h-1.6,0),[.48,.45,.42]);
  const nm=floor(L/2.1);for(let k=0;k<nm;k++){const t=(k+.5)/nm-.5;A.add('castle',wbox(1.15,1.25,.7),M(t,y+h,1.45),col);A.add('trim',wbox(1.3,.18,.85),M(t,y+h+1.25,1.45),[.5,.47,.44]);A.add('trim',wbox(.45,.75,.8),M(t+.5/nm,y+h-1.6-.7,1.9),[.42,.4,.38])}
  const nb=max(1,floor(L/13));for(let k=1;k<nb;k++){const t=k/nb-.5;A.add('castle',wbox(2.2,h*.75+8,1.6),M(t,y-8,2.1),col);A.add('croof',spire(4,1.6,1.8,.1),M(t,y+h*.75,2.1),CROOF[0])}
  for(let k=0;k<nb;k++){const t=(k+.5)/nb-.5;if(r()<.75)cwin(A,mx+dx*t+nx*1.73,y+h*r.r(.3,.55),mz+dz*t+nz*1.73,out,.8,2.1,r,{p:.45,sill:false,t:.14,arch:r()<.5?'point':'round'})}}
/* gothic hall: buttresses, tall lancets, steep roof. long axis along local x */
function hall(A,x,y,z,ry,w,d,h,rh,o={}){const r=RNG(o.seed||floor(abs(x*7+z*3))+11),col=tone(r,r.pick(CSTONE),.06),rc=tone(r,r.pick(CROOF),.1),M=MT(x,y,z,0,ry,0),P=(X,Y,Z,rY)=>M.clone().multiply(MT(X,Y,Z,0,rY||0,0));
  A.add('castle',wbox(w,h+3,d,r()*9),P(0,-3,0),col);A.add('trim',wbox(w+.7,.6,d+.7),P(0,h-.3,0),[.5,.47,.44]);
  A.add('croof',gable(w,d,rh,.7,.3),P(0,h+.3,0),rc);for(const s of[-1,1]){A.add('castle',gableTri(d,rh),P(s*(w/2-.02),h+.3,0),col);
    const ex=s*(w/2+.04),ey=h+rh*.14,g=P(ex,ey,0,s*PI/2);if(rh>5)addWindow(A,g,min(d*.24,3.4),min(d*.24,3.4),{outline:ROSEW(min(d*.12,1.7)),lit:1.15,seed:r(),col:[.5,.45,.4],t:.2,sill:false});
    for(const t of[-1,1])pinnacle(A,...P(s*w/2,h,t*d/2).elements.slice(12,15),.75,col,rc);finial(A,...P(s*(w/2+.3),h+rh+.3,0).elements.slice(12,15),2.4);
    const nl=max(1,floor(d/4.4));for(let k=0;k<nl;k++){const zz=(k+.5)/nl*d-d/2;const m=P(s*(w/2+.03),h*.3,zz,s*PI/2);addWindow(A,m,1.35,h*.5,{arch:'point',lit:r()<(o.p??.6)?r.r(.7,1.3):0,seed:r(),col:[.48,.44,.4],t:.17})}}
  const nb=max(2,floor(w/5));for(let k=0;k<=nb;k++){const X=-w/2+w*k/nb;for(const s of[-1,1]){A.add('castle',wbox(1.1,h*.82,1.5),P(X,0,s*(d/2+.7)),col);A.add('castle',wbox(.9,h*.2,.9),P(X,h*.82,s*(d/2+.45)),col);if(o.pinn!==false)pinnacle(A,...P(X,h,s*(d/2+.3)).elements.slice(12,15),.42,col,rc);
      if(k<nb){const xx=X+w/nb/2;addWindow(A,P(xx,h*.3,s*(d/2+.03),s>0?0:PI),min(1.7,w/nb*.36),h*.52,{arch:'point',lit:r()<(o.p??.6)?r.r(.7,1.35):0,seed:r(),col:[.48,.44,.4],t:.17});if(h>16)addWindow(A,P(xx,h*.09,s*(d/2+.03),s>0?0:PI),.9,1.8,{arch:'round',lit:r()<.45?1:0,seed:r(),col:[.48,.44,.4],t:.14})}}}}
/* broad steps */
function stairs(A,x,z0,y0,z1,y1,w,o={}){const n=max(4,round(abs(y1-y0)/.3)),r=RNG(5);for(let k=0;k<n;k++){const t=k/n,z=mix(z0,z1,(k+.5)/n),y=mix(y0,y1,(k+1)/n),d=abs(z1-z0)/n;
    A.add('trim',wbox(w,3,d*1.06,k*.7),MT(x,y-3,z),tone(r,[.4,.38,.36],.08))}
  for(const s of[-1,1])for(let k=0;k<=8;k++){const t=k/8,z=mix(z0,z1,t),y=mix(y0,y1,t);A.add('castle',wbox(1.1,4,abs(z1-z0)/8+.3),MT(x+s*(w/2+.55),y-2.8,z),CSTONE[0]);
    if(k%2===0){A.add('trim',wbox(1.35,.7,1.35),MT(x+s*(w/2+.55),y+1.2,z),[.5,.47,.44]);if(o.lamps){const lp=lantern(A,MT(x+s*(w/2+.55),y+2.55,z),1.5);A.add('iron',prism(6,.09,.07,.3),MT(x+s*(w/2+.55),y+1.8,z),[.04,.035,.03]);addLamp(lp,{i:3.4,r:13,map:0});addHalo(lp,1.1,[1,.55,.2],.5)}else A.add('trim',ball2,MT(x+s*(w/2+.55),y+2.25,z,0,0,0,.45),[.5,.47,.44])}}}
function buildCastle(){
  const A=new Area('castle',130),C=CAS,Y=C.y,X=x=>C.x+x,Z=z=>C.z+z;
  const T=(x,z,h,r,roofH,o={})=>tower(A,{x:X(x),z:Z(z),h,r,roofH,seed:floor(abs(x*13+z*7+h))+1,...o});
  // the great central spire
  T(-5,-4,72,8.2,44,{sides:8,drum:19,buttress:1,gablets:8,pinn:1,roofSides:8,flare:.14,fin:9,p:.6,up:1.5,balcony:.66,wstep:7});
  for(const[a,hh]of[[.79,84],[-.79,79],[2.35,70],[-2.35,75]])T(-5+sin(a)*9.6,-4+cos(a)*9.6,hh,2.5,19,{sides:8,drum:5,roofSides:8,up:.0,wstep:9,fin:3.5,pinn:1});
  T(-38,-6,66,5.6,30,{sides:20,drum:10,gablets:4,turret:.9,balcony:.55,fin:6});
  T(13,-12,74,5.2,27,{sides:8,drum:11,roofSides:8,turret:-1,pinn:1,fin:6});
  T(-53,4,40,4.4,26,{sides:12,drum:7,fin:4,balcony:.7});
  T(-68,-8,28,4.6,19,{sides:6,drum:6,roofSides:6});
  T(33,2,30,3.8,18,{sides:8,drum:5,turret:1.2});
  T(51,-14,31,4.2,19,{sides:20,drum:5,balcony:.6});
  T(23,-30,56,3.4,26,{sides:8,drum:8,up:.4});T(-24,-28,52,3.6,24,{sides:12,drum:8,up:.4});T(2,-40,60,3,28,{sides:8,drum:6,up:0});
  // ring of walls with a tower at every turn
  const ring=[[-9,80],[-40,70],[-72,44],[-86,6],[-72,-40],[-34,-68],[16,-72],[58,-52],[84,-14],[78,34],[46,66],[9,80]];
  for(let i=0;i<ring.length-1;i++){const a=ring[i],b=ring[i+1];rampart(A,X(a[0]),Z(a[1]),X(b[0]),Z(b[1]),12+((i*7)%3))}
  const RT=[[-40,70,21,5.2,13,6],[-72,44,26,6,15,20],[-86,6,17,4.6,22,8],[-72,-40,30,5,18,12],[-34,-68,24,4.4,15,8],[16,-72,36,4.8,20,8],[58,-52,23,5.4,13,4],[84,-14,19,4.8,16,20],[78,34,27,5.8,14,8],[46,66,20,4.6,17,12]];
  RT.forEach(([x,z,h,r,rh,n],i)=>T(x,z,h,r,rh,{sides:n,drum:i%3===1?0:r*(i%2?.8:1.3),up:i<2||i>7?.8:.35,wstep:5.6,wy0:5,y0:Y-3,plinth:8}));
  // gatehouse: twin towers, a deep pointed arch, portcullis
  for(const s of[-1,1])T(s*11.5,80,27,5.6,17,{sides:8,drum:5,roofSides:8,gablets:4,pinn:1,up:.0,wstep:6,wy0:8,y0:Y-1,plinth:6,fin:4});
  {const gz=Z(81),sh=new THREE.Shape([[-7.6,-3],[7.6,-3],[7.6,19],[-7.6,19]].map(q=>new THREE.Vector2(...q)));
    const hole=new THREE.Path(arch(7,11.6,'point').map(q=>new THREE.Vector2(q[0],q[1])));sh.holes.push(hole);
    const g=fromBuf(new THREE.ExtrudeGeometry(sh,{depth:5,bevelEnabled:false}));A.add('castle',g,MT(X(0),Y,gz-3),CSTONE[2]);
    for(let ring=0;ring<4;ring++){const w=7+ring*.95,h=11.6+ring*.72,o=arch(w,h,'point'),zz=gz+2.1+ring*.16;
      for(let k=1;k<o.length;k++){const a=o[k],b=o[(k+1)%o.length],dx=b[0]-a[0],dy=b[1]-a[1],L=hypot(dx,dy),an=Math.atan2(dy,dx),nv=max(1,round(L/.8));
        for(let j=0;j<nv;j++){const t=(j+.5)/nv;A.add('trim',wbox(L/nv*.92,.5,.55),MT(X(a[0]+dx*t),Y+a[1]+dy*t,zz,0,0,an).multiply(MT(0,-.45,0)),tone(RNG(ring*99+k*7+j),ring%2?[.34,.32,.31]:[.55,.5,.44],.14))}}}
    // portcullis, half raised, and the warm hall beyond
    for(let k=-3;k<=3;k++){A.add('iron',wbox(.16,4.4,.16),MT(X(k*1.0),Y+7.4,gz+.6),[.05,.04,.03])}for(let j=0;j<4;j++)A.add('iron',wbox(7,.14,.14),MT(X(0),Y+7.8+j*1.05,gz+.6),[.05,.04,.03]);
    addLamp(V(X(0),Y+6,gz-6),{i:7,r:20,c:[1,.5,.15]});addHalo(V(X(0),Y+4,gz-7),6,[1,.45,.12],.12);
    // the vaulted passage, its great doors left ajar on a lit court
    for(const s of[-1,1]){A.add('castle',wbox(1.2,13,9),MT(X(s*4.4),Y,gz-7),CSTONE[1]);for(let k=0;k<3;k++)A.add('trim',wbox(.5,11,.6),MT(X(s*3.75),Y,gz-4-k*2.6),[.5,.46,.42])}
    A.add('castle',wbox(10,1,9),MT(X(0),Y+12,gz-7),CSTONE[1]);A.add('cloth',wbox(8,.06,9),MT(X(0),Y+.02,gz-7),[.16,.1,.06]);
    addWindow(A,MT(X(0),Y,gz-11.2),9,12.4,{arch:'point',lit:1.1,seed:.93,t:.2,sill:false,lod:0,halo:0});
    for(const s of[-1,1]){const M=MT(X(s*3.55),Y,gz-10.6,0,-s*.75,0);for(let k=0;k<5;k++)A.add('timber',wbox(.56,10.6,.22,k*2),M.clone().multiply(MT(-s*(.3+k*.6),0,0)),tone(RNG(k+40),[.2,.11,.055],.18));for(const h of[1.6,5,8.4])A.add('iron',wbox(3,.2,.06),M.clone().multiply(MT(-s*1.5,h,.14)),[.04,.035,.03])}
    for(const s of[-1,1]){const lp=lantern(A,MT(X(s*5.6),Y+5.6,gz+3.4),2.2);A.add('iron',wbox(.12,.12,1.3),MT(X(s*5.6),Y+6.4,gz+2.8),[.05,.04,.03]);addLamp(lp,{i:5,r:18});addHalo(lp,1.7,[1,.5,.18],.55);
      A.add('cloth',wbox(1.9,7.4,.12),MT(X(s*6.1),Y+8.3,gz+2.12),[.11,.028,.04]);A.add('gold',wbox(2.3,.16,.22),MT(X(s*6.1),Y+15.7,gz+2.15),[.5,.36,.14]);A.add('gold',ball,MT(X(s*6.1),Y+12.4,gz+2.22,0,0,0,[.55,.75,.08]),[.5,.36,.14])}
    A.add('gold',ball,MT(X(0),Y+15.8,gz+2.3,0,0,0,[1.1,1.35,.2]),[.5,.36,.14]);
    for(const x of[-4.6,4.6])cwin(A,X(x),Y+14.6,gz+2.04,0,1.1,2.4,RNG(77+x),{p:1});
    const nm=8;for(let k=0;k<nm;k++){A.add('castle',wbox(1.1,1.3,.8),MT(X(-6.7+k*1.91),Y+19,gz+1.7),CSTONE[2])}
    A.add('trim',wbox(15.4,.7,5.6),MT(X(0),Y+18.4,gz-.5),[.5,.47,.44]);
    hall(A,X(0),Y+19.6,gz-1,0,11,5,6,6,{p:.8,pinn:false})}
  // approach: the long stair up from the town road
  stairs(A,X(0),Z(124),H(X(0),Z(124)),Z(84),Y,9,{lamps:true});
  // courtyard stairs, terrace and the keep
  stairs(A,X(0),Z(58),Y,Z(38),Y+7,14,{lamps:true});
  A.add('castle',wbox(70,8,44),MT(X(-6),Y-1,Z(16)),CSTONE[0]);for(let k=0;k<30;k++){const x=-40+k*2.36;if(abs(x)>8)A.add('castle',wbox(1.2,1.3,.6),MT(X(x),Y+7,Z(38)),CSTONE[0])}
  hall(A,X(-22),Y+7,Z(20),0,26,14,19,13,{seed:4});hall(A,X(19),Y+7,Z(18),0,22,13,16,12,{seed:9});
  hall(A,X(-4),Y+7,Z(17),PI/2,27,15,29,18,{seed:2,p:.8});
  hall(A,X(-44),Y,Z(30),.45,22,11,15,10,{seed:5});hall(A,X(46),Y,Z(20),-.5,24,12,17,11,{seed:6});hall(A,X(-56),Y,Z(-18),1.2,24,11,19,11,{seed:7});hall(A,X(44),Y,Z(-30),-1.1,26,12,22,12,{seed:8});hall(A,X(-10),Y,Z(-44),.1,34,14,31,16,{seed:10});
  // a forest of slender turrets
  const r=RNG(808);for(let i=0;i<34;i++){const a=r()*TAU,R=r.r(13,66),x=sin(a)*R*1.05-4,z=cos(a)*R*.8-6;if(abs(x)<9&&z>30)continue;const k=1-hypot(x+5,z+4)/86;const h=14+k*50*r.r(.55,1.1),rr=r.r(1.3,2.4);T(x,z,h,rr,r.r(9,17)*(rr/1.9),{sides:r()<.6?8:12,drum:r()<.5?rr*1.6:0,up:0,wstep:r.r(7,11),wy0:h*.45,plinth:2,pinn:r()<.4,gablets:0,fin:2.4,p:.6})}
  // outlying watch towers along the ridge
  T(-93,14,19,3.6,17,{y0:H(X(-93),Z(14))-1,sides:8,plinth:8,drum:4});T(116,24,31,3.2,14,{y0:H(X(116),Z(24))-1,sides:12,plinth:8,drum:5,wy0:12});T(130,-6,28,4,19,{y0:H(X(130),Z(-6))-1,sides:8,plinth:8});
  // court glow
  for(const[x,z,i]of[[-30,44,4],[30,44,4],[0,62,3],[-60,16,3],[62,8,3],[-16,30,4],[14,30,4]])addLamp(V(X(x),Y+(abs(z)<39?9.5:2.5),Z(z)),{i,r:19,c:[1,.5,.17]});
  A.finish();return A}
