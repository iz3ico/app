/* ---------- the little timber house at the foot of the tower ---------- */
const PLAS=[.93,.68,.32],TIMB=[.36,.2,.11],ROOFT=[[.2,.18,.19],[.27,.21,.19],[.17,.16,.17],[.3,.25,.2],[.2,.2,.18]];
const COT={x:4.28,y:2.75,z:-57.8,ry:35*D2R,W:5.2,L:4.4,H:2.85,rise:5.1};
const cotM=()=>MT(COT.x,COT.y,COT.z,0,COT.ry,0);
const ROOFPTS=[]; // world points on the visible roof slopes (for climbing ivy)
const gableY=x=>COT.H-.12+(COT.rise+.12)*pow(max(0,1-abs(x)/(COT.W/2+.5)),1.22);
function litWindow(k,x,y,z,w,h,ry=0){const f=k.at(x,y,z,0,ry,0);
  f.add('pane',grid(1,1,(a,b)=>[(a-.5)*w,b*h,.02],{up:[0,0,1]}),[1,1,1]);
  for(const s of[-1,1])f.add('wood',cbox(.11,h+.14,.14,.012),TIMB,s*(w/2+.04),h/2,.05);
  for(const q of[0,1])f.add('wood',cbox(w+.3,.11,.17,.012),TIMB,0,q*h+(q?.05:-.04),.06);
  for(let i=1;i<3;i++)f.add('wood',cbox(.04,h,.04,.004),TIMB,-w/2+w*i/3,h/2,.06);f.add('wood',cbox(w,.04,.04,.004),TIMB,0,h*.55,.06)}
/* a slope of shingles between two curves: fn(t,s)->local point, t 0 ridge..1 eave, s along the ridge */
function slope(k,fn,rows,lenS,out,keep){const r=RNG(floor(lenS*91+rows)),nm=new THREE.Matrix3().setFromMatrix4(k.m);
  k.add('wood',grid(rows,6,(t,s)=>{const p=fn(t,s);return[p.x,p.y-.07,p.z]},{up:[0,1,0]}),[.2,.14,.1]);
  for(let j=0;j<rows;j++){const t=(j+.8)/rows,n=max(2,Math.round(lenS/.3));
    for(let i=0;i<n;i++){const s=clamp((i+(j%2)*.5+.25)/n,0,1),p=fn(t,s),p0=fn(max(0,t-.04),s),ps=fn(t,min(1,s+.03)),ps0=fn(t,max(0,s-.03));
      const up=p0.sub(p).applyMatrix3(nm),ax=ps.sub(ps0).applyMatrix3(nm),nr=out.clone().applyMatrix3(nm);const w=p.clone().applyMatrix4(k.m);
      addShingle(r,w,ax,up,nr,lenS/n*1.05,.5,ROOFT);if(keep&&r()<.9)ROOFPTS.push({p:w,n:nr.clone().normalize()})}}}
function buildCottage(){const k=new Kit(cotM()),r=RNG(515),{W,L,H:h,rise}=COT,hw=W/2,hl=L/2;
  // stone plinth and plaster walls
  for(const[x,z,w,d]of[[0,hl,W+.2,.3],[0,-hl,W+.2,.3],[-hw,0,.3,L],[hw,0,.3,L]]){k.add('trim',cbox(w,.6,d,.07,r,.03),[.5,.42,.33],x,.2,z);k.add('plaster',cbox(w-(w>1?.2:.05),h-.4,d-(d>1?.2:.05),.02),PLAS,x,.4+(h-.4)/2,z)}
  for(const z of[hl,-hl]){const g=grid(24,6,(a,b)=>{const x=(a-.5)*W,top=gableY(x)-.12;return[x,mix(h-.02,top,b),z+(z>0?.1:-.1)]},{up:[0,0,z>0?1:-1]});k.add('plaster',g,PLAS)}
  // half-timbering
  for(const x of[-hw,-hw*.34,hw*.34,hw])k.add('wood',cbox(.17,h,.16,.015),TIMB,x,h/2,hl+.14);
  for(const y of[.55,h])k.add('wood',cbox(W+.25,.18,.18,.015),TIMB,0,y,hl+.15);
  k.add('wood',cbox(W*.5,.14,.16,.012),TIMB,0,h+2.05,hl+.14);
  for(const x of[-.95,.95])k.add('wood',cbox(.14,gableY(x)-h-.1,.15,.012),TIMB,x,h+(gableY(x)-h-.1)/2,hl+.13);
  k.add('wood',cbox(.13,.95,.14,.012),TIMB,0,h+2.55,hl+.13);
  for(const s of[-1,1])k.add('wood',cbox(.11,1.35,.13,.01),TIMB,s*1.6,h+.55,hl+.13,0,0,s*.75);
  for(const z of[-hl*.3,hl*.6]){k.add('wood',cbox(.16,h,.15,.015),TIMB,-hw-.13,h/2,z)}
  litWindow(k,0,h+.45,hl+.13,1.15,1.25);
  litWindow(k,-1.6,1.05,hl+.13,1.0,.95);
  litWindow(k,-hw-.14,1.05,.3,.9,.95,-PI/2);
  // roof: steep, gently swept slopes with deep verges
  for(const s of[-1,1]){const fn=(t,q)=>V(s*t*(hw+.5),gableY(t*(hw+.5))+.14,mix(-hl-.3,hl+.6,q));
    slope(k,fn,26,L+.9,V(s,.6,0),s<0);
    for(const z of[hl+.62,-hl-.32]){const pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push(V(s*t*(hw+.56),gableY(t*(hw+.5))+.12,z))}k.add('wood',tube(pts,.13,6,{tile:1}),tone(r,[.45,.24,.13],.06))}}
  k.add('wood',cbox(.2,.2,L+1.1,.04),TIMB,0,h+rise+.2,.15);
  k.add('wood',lathe([[0,0],[.1,.05],[.05,.3],[.11,.48],[.02,.8],[0,.82]],8),TIMB,0,h+rise+.15,hl+.68);
  // arched door under its own little porch
  {const d=k.at(1.35,0,hl+.16);const w=1.1,dh=1.6;d.add('inner',archFill(w,dh,0),[.2,.1,.05]);
    for(let i=0;i<6;i++){const x=-w/2+w/6*(i+.5),t=dh+sqrt(max(0,(w/2)**2-x*x));d.add('wood',cbox(w/6-.012,t-.05,.09,.008),tone(r,[.3,.3,.18],.12),x,t/2,.06)}
    d.add('wood',tube(archPts(w+.14,dh,.13),.1,6,{tile:1}),TIMB);d.add('gold',disc(.07,10,1),[.9,.68,.25],.3,.95,.13,PI/2,0,0);
    for(const x of[-.85,.85])d.add('wood',cbox(.14,2.3,.14,.015),TIMB,x,1.15,.95);
    for(const s of[-1,1]){const fn=(t,q)=>V(s*t*1.15,3.5-1.35*pow(t,.85),mix(-.05,1.25,q));slope(d,fn,7,1.3,V(s,.8,0),false);const pts=[];for(let i=0;i<=8;i++){const t=i/8;pts.push(V(s*t*1.18,3.48-1.35*pow(t,.85),1.28))}d.add('wood',tube(pts,.09,6,{tile:1}),TIMB)}
    d.add('plaster',grid(8,1,(a,b)=>{const x=(a-.5)*1.8,top=3.42-1.35*pow(abs(x)/1.15,.85);return[x,mix(2.2,top,b),1.0]},{up:[0,0,1]}),PLAS);
    d.add('wood',cbox(1.9,.13,.13,.012),TIMB,0,2.22,1.02);
    for(let i=0;i<3;i++)d.add('trim',cbox(1.7-i*.2,.15,.45,.05,r,.03),[.55,.48,.38],0,.45-i*.15,.35+i*.45);
    const p=d.pos(.75,1.8,1.1);d.add('glow',lathe([[0,0],[.08,.03],[.1,.16],[.06,.26],[0,.27]],8),[1,1,1],.75,1.65,1.06)}
  // long low wing wrapping the foot of the tower, and a small one to the right
  const wing=(x0,x1,zf,depth,y0,wh,rr,wins)=>{const g=new Kit().at((x0+x1)/2,y0,zf),len=x1-x0;
    g.add('trim',cbox(len+.2,.7,.4,.08,r,.04),[.5,.42,.33],0,.15,-.1);
    g.add('plaster',cbox(len,wh,.3,.02),[.82,.52,.24],0,wh/2,-.18);for(const s of[-1,1])g.add('plaster',cbox(.3,wh,depth,.02),[.82,.52,.24],s*(len/2-.16),wh/2,-depth/2);
    for(let x=-len/2+.1;x<=len/2;x+=len/Math.round(len/.9))g.add('wood',cbox(.14,wh,.12,.012),tone(r,TIMB,.1),x,wh/2,0);
    for(const y of[.55,wh-.05])g.add('wood',cbox(len+.15,.15,.14,.012),TIMB,0,y,.02);
    for(const x of wins)litWindow(g,x,.6,.03,.85,.72);
    g.add('plaster',cbox(len-.2,wh,.3,.02),[.82,.52,.24],0,wh/2,-depth+.15);g.add('trim',cbox(len+.2,.7,.4,.08,r,.04),[.5,.42,.33],0,.15,-depth);
    const fn=(t,q)=>V(mix(-len/2-.3,len/2+.3,q),wh+rr*pow(1-t,1.2)-.05,mix(-depth,.55,t));
    slope(g,fn,10,len+.6,V(0,1,.55),true);
    g.add('wood',cbox(len+.7,.13,.13,.012),TIMB,0,wh-.06,.55)};
  wing(-5.9,2.4,-55.7,3.6,2.7,1.95,1.35,[2.5,-1.4]);
  wing(6.1,9.0,-57.6,3,2.6,1.7,1.3,[.2])}
