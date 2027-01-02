/* ---------- shores, hills, THE ENCHANTED FOREST ---------- */
const GLOWS=[]; // glowing plants also get a faint halo
function glowPlant(S,r,x,z,s,teal){const y=H(x,z),c=teal?[.22,.75,.8]:[.55,.38,.95];
  const n=3+r.i(5);for(let i=0;i<n;i++){const px=x+r.s(.6*s),pz=z+r.s(.6*s),h=r.r(.2,.75)*s;S.add(VEG.tufts[0],MATS.blade,MT(px,y-.05,pz,0,r()*TAU,0,[.25*s,h*1.15,.25*s]),[.5,.8,.6]);S.add(VEG.bell,MATS.glowp,MT(px+r.s(.08),y+h,pz+r.s(.08),PI+r.s(.5),r()*TAU,r.s(.5),r.r(.09,.17)*s),c.map(v=>v*r.r(.7,1.2)))}
  if(r()<.6)addHalo(V(x,y+.5*s,z),1.6*s,teal?[.12,.5,.55]:[.32,.2,.65],.16)}
function mushrooms(A,r,x,z,glow){const n=2+r.i(5);for(let i=0;i<n;i++){const px=x+r.s(.55),pz=z+r.s(.55),y=H(px,pz),h=r.r(.1,.34),M=MT(px,y,pz,r.s(.2),0,r.s(.2));
  A.add('trim',prism(7,h*.17,h*.11,h),M,[.6,.55,.46]);A.add('cloth',lathe([[0,h*.02],[h*.55,-h*.04],[h*.46,h*.2],[h*.2,h*.36],[0,h*.4]],10),M.clone().multiply(MT(0,h*.95,0)),glow?[.2,.42,.55]:r()<.5?[.32,.07,.04]:[.3,.2,.11])}}
function buildNature(){
  VEG.bell=petalHead([[6,1,0,.2,1]],{seed:5});
  const A=new Area('wild',90),S=new Scatter(A,90),r=RNG(4400);
  const free=(x,z,m=2)=>onLand(x,z,m)&&roadDist(x,z)>5&&clearOf(x,z,1.5)&&hypot(x-GARDEN.x,z-GARDEN.z)>52;
  // ---- the whole shoreline: stones, reeds, shrubs
  for(let z=-20;z>-900;z-=1.35){const[,c,w]=lineAt(z);for(const s of[-1,1]){let x=c+s*(w-12),g=0;while(waterSDF(x,z)>0&&g++<60)x+=s*.8;if(g>=60)continue;const near=z>-340;
      if(r()<.55)putRock(S,r,x+r.s(1),z+r.s(1),r.r(.35,near?1.5:2),{y:-.1,wet:1});
      if(near&&r()<.5)for(let k=0;k<3;k++)S.add(VEG.reeds[0],MATS.blade,MT(x-s*r.r(-.6,1.6),-.15,z+r.s(1.2),0,r()*TAU,0,r.r(.6,1.1)),[.9,1,.7]);
      const bx=x+s*r.r(1.5,6);if(r()<(near?.45:.25)&&free(bx,z,1))putBush(S,r,bx,z+r.s(1),r.r(.9,2.4));
      if(near&&r()<.5){const tx=x+s*r.r(.5,4);if(free(tx,z,0))putTuft(S,r,tx,z+r.s(1),r.r(.7,1.4))}}}
  // ---- left-hand forest, the far hills and the slopes around the castle
  const forestAt=(x,z)=>{if(x<-86)return 1;if(x>300||z<-640)return .85;if(x<-40&&z<-440)return .8;const d=hypot(x-CAS.x,z-CAS.z);if(d>80&&d<240&&z<-540)return .7;if(x>190&&z>-250)return .6;return 0};
  const cnt=LOWQ?5200:8600;
  for(let i=0,n=0;i<90000&&n<cnt;i++){const zone=r();let x,z;if(zone<.5){x=r.r(-520,-70);z=r.r(-640,10)}else if(zone<.72){x=r.r(-640,640);z=r.r(-1000,-600)}else if(zone<.86){x=r.r(-130,130);z=r.r(-700,-420)}else{x=r.r(190,620);z=r.r(-640,20)}
    const f=forestAt(x,z);if(r()>f||!free(x,z,2))continue;if(segDist(x,z,FPATH)<34||hypot(x-TOWER.x,z-TOWER.z)<46||hypot(x+22,z+395)<30)continue;
    const d=hypot(x,z+150),slope=abs(H(x+4,z)-H(x-4,z))/8;if(slope>1.1&&r()<.7)continue;
    const q=d<190?2:d<330?1:0;const hill=hypot(x-CAS.x,z-CAS.z)<200;if(hill&&(!clearOf(x,z,3)||(z>-520&&abs(x)<40)))continue;
    putTree(S,r,x,z,q===0?r.r(.7,1.35):r.r(.75,1.5),{q,pine:q===0||r()<(x<-200?.65:.45)});n++}
  // ---- the path through the deep forest
  splatLine(FPATH,1.7,1,1.6);
  const P=FPATH.map(([x,z])=>V(x,0,z)),path=new THREE.CatmullRomCurve3(P,false,'catmullrom',.5);
  const at=t=>{const p=path.getPoint(t),d=path.getTangent(t);return[p,V(-d.z,0,d.x).normalize()]};
  for(let i=0;i<=34;i++)for(const s of[-1,1]){const t=clamp(i/34+r.s(.012)),[p,n]=at(t);const off=r.r(4.6,9)*s,x=p.x+n.x*off,z=p.z+n.z*off;if(!onLand(x,z,1))continue;
    if(r()<.72)putTree(S,r,x,z,r.r(.75,1.3),{q:3,pine:r()<.18,c:tone3(r,.2,.08)});}
  for(let i=0;i<520;i++){const t=r(),[p,n]=at(t),s=r()<.5?-1:1,off=r.r(9,34)*s,x=p.x+n.x*off,z=p.z+n.z*off;if(!free(x,z,1)||hypot(x-TOWER.x,z-TOWER.z)<34)continue;putTree(S,r,x,z,r.r(.6,1.45),{q:off*off<324?2:2,pine:r()<.4})}
  const nU=LOWQ?.55:1;
  for(let i=0;i<5200*nU;i++){const t=r(),[p,n]=at(t),s=r()<.5?-1:1,off=(1.6+pow(r(),1.6)*14)*s,x=p.x+n.x*off+r.s(1),z=p.z+n.z*off+r.s(1);if(!onLand(x,z,.5))continue;const q=r();
    if(q<.55)putTuft(S,r,x,z,r.r(.45,1.15));else if(q<.82)putFern(S,r,x,z,r.r(.6,1.55));else if(q<.9)putBush(S,r,x,z,r.r(.5,1.4));else if(q<.96)putFlowers(S,r,x,z,.5,5,r()<.5?1:2);else putRock(S,r,x,z,r.r(.15,.55),{c:[.28,.3,.28]})}
  // fallen leaves and pebbles on the path itself
  for(let i=0;i<2400*nU;i++){const t=r(),[p,n]=at(t),off=r.s(2.6),x=p.x+n.x*off,z=p.z+n.z*off,y=H(x,z);
    if(r()<.7)S.add(VEG.cards[r.i(4)],MATS.ivy,MT(x,y+.03,z,-PI/2+r.s(.25),r()*TAU,0,r.r(.12,.24)),r.pick([[2.4,1.2,.4],[1.7,.9,.35],[1.1,1,.5]]));else putRock(S,r,x,z,r.r(.05,.16),{lift:0})}
  for(let i=0;i<46;i++){const[p,n]=at((i+.5)/46),s=r()<.5?-1:1,off=r.r(2.3,5.5)*s;glowPlant(S,r,p.x+n.x*off,p.z+n.z*off,r.r(.7,1.25),r()<.6)}
  for(let i=0;i<26;i++){const[p,n]=at(r.r(.03,.34)),s=r()<.5?-1:1,off=r.r(2,6)*s;glowPlant(S,r,p.x+n.x*off,p.z+n.z*off,r.r(.55,1.05),r()<.55);if(r()<.6){putFlowers(S,r,p.x-n.x*off*.8,p.z-n.z*off*.8,.6,7,1+r.i(2))}}
  for(let i=0;i<34;i++){const[p,n]=at(r()),s=r()<.5?-1:1,off=r.r(2.2,7)*s;mushrooms(A,r,p.x+n.x*off,p.z+n.z*off,r()<.45)}
  // roots crossing, mossy boulders, a fallen trunk
  for(let i=0;i<22;i++){const[p,n]=at((i+.3)/22),s=r()<.5?-1:1;const pts=[];for(let k=0;k<=8;k++){const t=k/8,x=p.x+n.x*s*(4.5-t*5)+r.s(.3),z=p.z+n.z*s*(4.5-t*5)+r.s(.3);pts.push(V(x,H(x,z)+.14*(1-t)-.02+sin(t*9)*.03,z))}A.add('bark',tube(pts,t=>.16*(1-t*.85),7,{tile:1.25}),M0,[.7,.65,.6])}
  for(let i=0;i<26;i++){const[p,n]=at(r()),s=r()<.5?-1:1,off=r.r(3.5,10)*s;putRock(S,r,p.x+n.x*off,p.z+n.z*off,r.r(.8,2.1),{c:[.27,.3,.27]})}
  {const[p,n]=at(.3),a=V(p.x+n.x*6,0,p.z+n.z*6),b=a.clone().add(V(3,0,-7));a.y=H(a.x,a.z)+.5;b.y=H(b.x,b.z)+.55;A.add('bark',tube([a,a.clone().lerp(b,.5),b],.55,14,{tile:1.25,disp:(t,l)=>fbm3(cos(t)*2,l,sin(t)*2,3)*.14}),M0,[.75,.7,.62]);for(let i=0;i<60;i++){const q=a.clone().lerp(b,r());q.y+=.55;S.add(VEG.cards[r.i(4)],MATS.ivy,cardM(r,q.add(V(r.s(.4),r.s(.15),r.s(.4))),V(0,1,0),r.r(.25,.5)),tone3(r,.2,.1))}}
  // two small lanterns mark the way
  for(const t of[.1,.24,.4,.62,.86]){const[p,n]=at(t),x=p.x+n.x*2.4,z=p.z+n.z*2.4;A.add('timber',prism(6,.11,.09,1.5),MT(x,H(x,z)-.1,z),[.16,.1,.06]);const lp=lantern(A,MT(x,H(x,z)+1.75,z),1);addLamp(lp,{i:3.2,r:10});addHalo(lp,.9,[1,.55,.2],.55)}
  // ---- foreground of the grand view: the rocky bluff with its lantern, and the dark pines to the right
  const bluff=(cx,cz,rx,rz,nr,nb,nt)=>{for(let i=0;i<nr;i++){const a=r()*TAU,q=pow(r(),.5),x=cx+cos(a)*rx*q,z=cz+sin(a)*rz*q,y=H(x,z);if(y<0)continue;putRock(S,r,x,z,r.r(.8,3),{y:y-.3,c:[.11,.115,.135],tall:1.25,wet:1})}
    for(let i=0;i<nb;i++){const a=r()*TAU,q=pow(r(),.5),x=cx+cos(a)*rx*q,z=cz+sin(a)*rz*q,y=H(x,z);if(y<.3)continue;const k=r();if(k<.4)putBush(S,r,x,z,r.r(.7,2.1),[.7,.85,.8]);else if(k<.8)putTuft(S,r,x,z,r.r(.7,1.5));else if(k<.92)putFern(S,r,x,z,r.r(.8,1.6));else putFlowers(S,r,x,z,.6,5,r()<.5?1:2)}};
  bluff(-19,-52,12,20,55,430,0);for(const[x,z,s,t]of[[-13,-50,3.2,.7],[-17,-46,3.6,.8],[-11,-60,2.6,.9],[-20,-56,3,.6],[-14,-68,3.2,1],[-9,-44,2.2,.8]])putRock(S,r,x,z,s,{y:H(x,z)-s*.25,c:[.1,.105,.125],tall:t,wet:1});
  for(const[x,z,s]of[[-34,-160,2.4],[-30,-178,1.6],[-43,-205,2.8],[-25,-150,1.2],[-49,-232,2.2],[-38,-158,1],[-52,-190,1.7],[21,-112,4.2],[26,-106,2.6],[17,-118,1.8]])putRock(S,r,x,z,s,{y:-s*.25,wet:1,c:[.2,.22,.27],tall:.8});bluff(23,-60,11,16,26,380,0);
  for(const[x,z,s]of[[-27,-50,1.0],[-29,-62,1.15],[-23,-44,.6],[-31,-74,1.1],[-19,-70,.5],[23,-57,1.3],[28,-63,1.6],[19,-68,1.0],[31,-52,1.4],[18,-50,.6],[29,-74,1.2],[36,-64,1.7]])putTree(S,r,x,z,s,{q:3,pine:r()<.8||x<0,c:[.72,.86,.86]});
  {const x=-13.2,z=-52,y=H(x,z);A.add('trim',prism(7,.5,.38,.9),MT(x,y-.2,z),[.3,.3,.32]);const lp=lantern(A,MT(x,y+1.35,z),2.3);addLamp(lp,{i:6,r:17});addHalo(lp,2.6,[1,.55,.2],.5);
    // a deer, standing still on the edge
    const dx=-16.2,dz=-55,dy=H(dx,dz)+.1,D=MT(dx,dy,dz,0,.35,0,1.25),c=[.045,.03,.022],P=(X,Y,Z,rx,ry,rz,s)=>D.clone().multiply(MT(X,Y,Z,rx||0,ry||0,rz||0,s||1));
    A.add('leafy',ball2,P(0,1.45,0,0,0,0,[.85,.46,.34]),c);for(const[lx,lz]of[[.55,.18],[.55,-.18],[-.55,.18],[-.55,-.18]])A.add('leafy',tube([[lx*.95,1.35,lz],[lx*1.08,.75,lz*1.15],[lx,0,lz*1.1]],t=>.11-t*.07,6),D.clone(),c);
    A.add('leafy',tube([[.6,1.6,0],[1,2.05,0],[1.15,2.45,0]],t=>.23-t*.11,8),D.clone(),c);A.add('leafy',ball2,P(1.28,2.55,0,0,0,-.25,[.3,.15,.14]),c);for(const s of[-1,1]){A.add('leafy',ball2,P(1.08,2.75,s*.14,s*.6,0,.3,[.05,.17,.07]),c);
      A.add('leafy',tube([[1.14,2.66,s*.08],[.98,3.05,s*.22],[.9,3.35,s*.42],[1.0,3.62,s*.4]],t=>.035-t*.02,5),D.clone(),c);A.add('leafy',tube([[.98,3.05,s*.22],[1.25,3.3,s*.3],[1.34,3.48,s*.3]],.018,4),D.clone(),c);A.add('leafy',tube([[.91,3.3,s*.4],[.66,3.45,s*.5]],.015,4),D.clone(),c)}}
  // ---- meadows near the water on both sides
  for(let i=0;i<5200*nU;i++){const x=r()<.5?r.r(-170,-70):r.r(10,190),z=r.r(-300,-40);if(!free(x,z,.5))continue;const q=r();if(q<.66)putTuft(S,r,x,z,r.r(.7,1.6));else if(q<.86)putBush(S,r,x,z,r.r(.7,2));else if(q<.94)putFlowers(S,r,x,z,.8,6,r.i(3));else putRock(S,r,x,z,r.r(.3,1.3))}
  // crags under the castle
  for(let i=0;i<900;i++){const a=r.r(-PI,PI),d=r.r(90,158),x=CAS.x+sin(a)*d*1.06,z=CAS.z+cos(a)*d*.95;if(!onLand(x,z,2)||roadDist(x,z)<9||!clearOf(x,z,3)||(z>-520&&abs(x)<17))continue;const sl=abs(H(x+3,z)-H(x-3,z))+abs(H(x,z+3)-H(x,z-3));
    if(sl>5&&r()<.65)putRock(S,r,x,z,r.r(2,5.5),{y:H(x,z)-1.6,c:[.27,.27,.29],tall:1.3,cast:true});else if(r()<.8)putTree(S,r,x,z,r.r(.55,1),{q:1,pine:r()<.75});else putBush(S,r,x,z,r.r(1.5,3))}
  // the rocky western face of the castle hill
  for(let i=0;i<1100;i++){const a=r.r(-2.25,-.5),d=r.r(92,215),x=CAS.x+sin(a)*d,z=CAS.z+cos(a)*d;if(!onLand(x,z,1)||roadDist(x,z)<8||!clearOf(x,z,3))continue;const k=r();
    if(k<.3)putRock(S,r,x,z,r.r(2,6),{y:H(x,z)-1.8,c:[.26,.27,.3],tall:1.5,cast:true});else if(k<.78)putTree(S,r,x,z,r.r(.6,1.15),{q:1,pine:r()<.8});else putBush(S,r,x,z,r.r(1.6,3.4))}
  // scrub and outcrops on the slope below the gate
  for(let i=0;i<900;i++){const a=r.r(-.62,-.04),d=r.r(94,196),x=CAS.x+sin(a)*d,z=CAS.z+cos(a)*d;if(!onLand(x,z,1)||roadDist(x,z)<6||!clearOf(x,z,2.5)||abs(x)<13)continue;const k=r();
    if(k<.62)putBush(S,r,x,z,r.r(1.2,3),[.8,.95,.85]);else if(k<.82)putRock(S,r,x,z,r.r(1,3.4),{y:H(x,z)-.9,c:[.25,.26,.29],tall:1.2});else if(!blocked(x,z))S.add(r.pick(VEG.pineFar).leaf,MATS.pinel,MT(x,H(x,z)-.3,z,0,r()*TAU,0,r.r(.3,.55)),[.8,.9,.9])}
  // the garden beside the great stair: shrubs, roses of light, fallen stones
  for(let i=0;i<1500;i++){const x=(r()<.6?-1:1)*r.r(6.4,r()<.5?18:44),z=r.r(-458,-400),y=H(CAS.x+x,z);if(segDist(x,z,STREET)<4.5||!clearOf(x,z,1.5))continue;if(segDist(CAS.x+x,z,[[-27,-398],[-19,-414],[-11,-428],[-3,-443]])<2.2)continue;let q=r();const near=abs(x+6)<16,see=segDist(CAS.x+x,z,[[-25,-401],[0,-458]])<11||hypot(x+25,z+401)<17;if(see&&q>=.5&&q<.72)q=.2;
    if(q<.5)S.add(r.pick(VEG.tufts),MATS.blade,MT(x,y-.05,z,0,r()*TAU,0,r.r(.5,1.3)),tone3(r,.3,.14));else if(q<.72)S.add(r.pick(VEG.bushes),MATS.oak,MT(x,y-.2,z,0,r()*TAU,0,r.r(.7,near?1.5:3)),[.85,1,.9]);else if(q<.86){for(let k=0;k<5;k++)S.add(VEG.cards[r.i(3)],MATS.blossom,cardM(r,V(x+r.s(.6),y+r.r(.2,.6),z+r.s(.6)),V(r.s(.3),1,.6),r.r(.3,.5),3.1,.3),[.9,.9,.95])}else S.add(r.pick(VEG.rocks),MATS.boulder,MT(x,y,z,r.s(.3),r()*TAU,r.s(.3),r.r(.3,see?.6:1.3)),[.3,.3,.33])}
  // a footpath from the foot of the hill to the great stair, lit by two old lanterns
  for(const[x,z]of[[-22,-412],[-16,-426]]){A.add('timber',prism(6,.1,.08,1.9),MT(x,H(x,z)-.1,z),[.16,.1,.06]);const lp=lantern(A,MT(x,H(x,z)+2.15,z),1.15);addLamp(lp,{i:4,r:14});addHalo(lp,1.2,[1,.55,.2],.6)}
  for(let i=0;i<260;i++){const t=r(),x=mix(-25,-6,t)+r.s(9),z=mix(-405,-446,t)+r.s(4);if(segDist(x,z,[[-25,-401],[-12,-428],[-4,-444]])<1.6)continue;if(r()<.6)putFlowers(S,r,x,z,.7,6,r.i(4));else if(r()<.3)glowPlant(S,r,x,z,r.r(.5,.9),r()<.5);else S.add(r.pick(VEG.tufts),MATS.blade,MT(x,H(x,z)-.05,z,0,r()*TAU,0,r.r(.4,.8)),tone3(r,.4,.14))}
  {const way=[[-27,-398],[-19,-414],[-11,-428],[-3,-443]];splatLine(way,1.3,0,.6);splatLine(way,2.2,1,1)}
  // ivy creeping up the castle walls
  for(const s of[-1,1])for(const a of[.55,1.0,1.45]){const n=V(sin(s*a),0,cos(s*a));ivyOn(S,r,V(CAS.x+s*11.5,CAS.y-1,CAS.z+80).addScaledVector(n,5.35),n,2.4,a<.8?7:r.r(9,15),.95,1.1)}
  for(const[x,z,rad,h]of[[-68,-8,4.6,16],[-38,-6,5.6,20],[33,2,3.8,14],[-5,-4,8.2,20]])for(let a=-.9;a<1;a+=.45){if(r()<.35)continue;const n=V(sin(a),0,cos(a));ivyOn(S,r,V(CAS.x+x,CAS.y,CAS.z+z).addScaledVector(n,rad+.15),n,rad*.6,h*r.r(.4,1),1.1,.6)}
  S.flush();A.finish();return A}
