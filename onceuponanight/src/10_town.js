/* ---------- THE OLD TOWN, the villages on the shore and up the castle hill ---------- */
const onLand=(x,z,m=4)=>waterSDF(x,z)<-m;
function clearOf(x,z,rad){for(const h of HOUSES){const dx=h.x-x,dz=h.z-z,d=rad+h.r;if(dx*dx+dz*dz<d*d*.78)return false}return true}
const roadDist=(x,z)=>{let d=segDist(x,z,STREET);for(const s of SIDE)d=min(d,segDist(x,z,s));return d};
const inSpecial=(x,z)=>hypot(x-GARDEN.x,z-GARDEN.z)<54||hypot(x-TOWER.x,z-TOWER.z)<52||segDist(x,z,FPATH)<22||segDist(x,z,[[-24,-402],[-2,-462]])<22||hypot(x-252,z+287)<26||hypot((x-CAS.x)*.93,(z-CAS.z)*1.04)<104||(abs(x-CAS.x)<14&&z<-412&&z>-470);
function buildTown(){
  const A=new Area('town',70),S=new Scatter(A,70),r=RNG(1201);
  for(const[pts,w]of[[STREET,3.6],...SIDE.map(s=>[s,2.3])]){splatLine(pts,w,0,.9);splatLine(pts,w+1.6,1,1.5)}
  // houses facing the streets
  const along=(pts,w,lodAt)=>{for(const s of[-1,1]){let acc=2;for(let i=1;i<pts.length;i++){const[ax,az]=pts[i-1],[bx,bz]=pts[i],dx=bx-ax,dz=bz-az,L=hypot(dx,dz);
        while(acc<L){const t=acc/L,hw=r.r(5,7.6),d=r.r(5.2,6.8);const nx=-dz/L*s,nz=dx/L*s;const off=w+d/2+r.r(.5,1.3);const x=ax+dx*t+nx*off,z=az+dz*t+nz*off;
          if(onLand(x,z,hw*.6)&&!inSpecial(x,z)&&roadDist(x,z)>w+d/2-.6&&clearOf(x,z,hypot(hw,d)/2))house(A,x,z,Math.atan2(-nx,-nz)+r.s(.07),{w:hw,d,lod:lodAt(x,z),seed:r.i(1e9)});
          acc+=hw*r.r(1,1.2)}acc-=L}}};
  const lodAt=(x,z)=>(z>-345&&z<-140&&x>40&&x<130)?2:z>-430&&abs(x)<200?1:0;
  along(STREET,3.6,lodAt);for(const s of SIDE)along(s,2.3,(x,z)=>min(lodAt(x,z),1));
  // the waterfront row on the right-hand shore
  for(let z=-108;z>-440;z-=r.r(7,9.5)){const[,c,w]=lineAt(z);let x=c+w-4;while(waterSDF(x,z)>-5&&x<c+w+40)x+=1;x+=r.r(0,2.5);
    if(!inSpecial(x,z)&&roadDist(x,z)>6.5&&clearOf(x,z,4)){house(A,x,z,-PI/2+r.s(.22),{lod:1,lit:.8,seed:r.i(1e9)});
      if(r()<.75){const x2=x+r.r(9,12);if(onLand(x2,z,4)&&!inSpecial(x2,z)&&roadDist(x2,z)>6.5&&clearOf(x2,z,4))house(A,x2,z+r.s(2),-PI/2+r.s(.5),{lod:1,lit:.72,seed:r.i(1e9)})}}}
  // houses on the little headland
  for(const[x,z]of[[3,-203],[14,-207],[9,-196]])house(A,x,z,r.s(.4),{lod:1,lit:.7,w:6,d:6,floors:2,seed:r.i(1e9)});
  // the far shore on the left has only a few cottages
  for(const[x,z]of[[-92,-292],[-104,-318],[-83,-352],[-118,-368],[-76,-398],[-100,-420],[-66,-372]])if(onLand(x,z,3)&&clearOf(x,z,4))house(A,x,z,r.r(.2,1.1),{lod:0,lit:.55,seed:r.i(1e9)});
  // roofs climbing the castle hill and spreading east
  let n=0;for(let i=0;i<5200&&n<(LOWQ?330:520);i++){const near=r()<.62;let x,z;if(near){const a=r.r(-1.95,1.85),d=r.r(105,232);x=CAS.x+sin(a)*d;z=CAS.z+cos(a)*d}else{x=r.r(34,330);z=r.r(-520,-110)}
    if(!onLand(x,z,6)||inSpecial(x,z)||roadDist(x,z)<7||x<-95)continue;if(x<-30&&r()<.55)continue;if(fbm3(x*.022,4,z*.022,2)<-.08&&r()<.85)continue;
    const dzc=hypot(x-CAS.x,z-CAS.z);if(!clearOf(x,z,4.6))continue;
    house(A,x,z,Math.atan2(CAS.x-x,CAS.z-z)+PI+r.s(.6),{lod:0,lit:.66,seed:r.i(1e9),floors:r()<.25?3:2,stone:dzc<170&&r()<.5});n++}
  // parish church and two gate towers give the roofline some spikes
  for(const[x,z,h]of[[112,-330,17],[58,-452,14],[176,-250,15]]){const y=H(x,z)-1;const col=[.36,.32,.3];
    A.add('hstone',wbox(6,h,6),MT(x,y,z,0,.2,0),col);A.add('trim',wbox(6.6,.4,6.6),MT(x,y+h,z,0,.2,0),[.46,.43,.4]);
    for(let k=0;k<4;k++){const a=k*PI/2+.2;addWindow(A,MT(x+sin(a)*3.02,y+h-4,z+cos(a)*3.02,0,a,0),1.1,2.6,{arch:'point',lit:r()<.6?1:0,seed:r(),col:[.5,.46,.42]})}
    A.add('croof',spire(8,4.5,12,.18),MT(x,y+h+.4,z,0,.2,0),[.06,.07,.11]);A.add('gold',ball,MT(x,y+h+12.6,z,0,0,0,.3),[.5,.36,.14]);house(A,x+6.5,z+1,PI/2+.2,{lod:1,w:9,d:7,floors:2,stone:true,seed:r.i(1e9)})}
  // street lamps
  const lampRow=(pts,off,step,o)=>{let acc=4,k=0;for(let i=1;i<pts.length;i++){const[ax,az]=pts[i-1],[bx,bz]=pts[i],dx=bx-ax,dz=bz-az,L=hypot(dx,dz);while(acc<L){const t=acc/L,s=k++%2?1:-1,x=ax+dx*t-dz/L*s*off,z=az+dz*t+dx/L*s*off;if(onLand(x,z,1)&&!(z<-420&&abs(x)<12))streetLamp(A,x,z,Math.atan2(dz/L*s,-dx/L*s),o);acc+=step}acc-=L}};
  lampRow(STREET,3.5,15);for(const s of SIDE)lampRow(s,2.4,25,{i:3,r:11,s:.85});
  // barrels, crates, flower tubs and greenery along the main street
  for(let i=1;i<STREET.length-2;i++){const[ax,az]=STREET[i-1],[bx,bz]=STREET[i],L=hypot(bx-ax,bz-az);for(let k=0;k<L/3.4;k++){const t=r(),s=r()<.5?-1:1,x=mix(ax,bx,t)-(bz-az)/L*s*r.r(3.7,4.3),z=mix(az,bz,t)+(bx-ax)/L*s*r.r(3.7,4.3),y=H(x,z);if(!clearOf(x,z,.3))continue;
      const q=r();if(q<.25){A.add('timber',lathe([[0,0],[.34,0],[.42,.45],[.34,.92],[0,.92]],14),MT(x,y,z),[.24,.14,.08]);for(const h of[.14,.76])A.add('iron',lathe([[.37,h],[.395,h+.04],[.375,h+.08]],14),MT(x,y,z),[.05,.045,.04])}
      else if(q<.4)A.add('timber',wbox(.8,.7,.8,r()*5),MT(x,y,z,0,r()*3,0),tone(r,[.26,.17,.09],.2));
      else if(q<.72){A.add('trim',prism(8,.3,.42,.5),MT(x,y,z),[.3,.17,.11]);putBush(S,r,x,z,r.r(.5,.8),undefined,y+.45);putFlowers(S,r,x,z,.35,7,r.i(4),y+.9)}
      else{putTuft(S,r,x,z,r.r(.5,.9))}}}
  // old stone bridge over the narrow river
  {const z=-430,[,c,w]=lineAt(z),x0=c-w-9,x1=c+w+9,L=x1-x0,n=26;
    for(let k=0;k<n;k++){const t=(k+.5)/n,y=2.2+sin(t*PI)*3.4,x=x0+L*t,sl=Math.atan(cos(t*PI)*PI*3.4/L);A.add('hstone',wbox(L/n*1.08,.9,7,k*2),MT(x,y,z,0,0,sl),[.34,.31,.29]);for(const s of[-1,1])A.add('hstone',wbox(L/n*1.05,.9,.6,k*3),MT(x,y+.9,z+s*3.3,0,0,sl),[.38,.35,.32])}
    for(let k=0;k<=3;k++){const x=x0+L*k/3,y=2.2+sin(k/3*PI)*3.4;A.add('hstone',wbox(3,y+5,8.4),MT(x,-5,z),[.3,.28,.27])}
    for(const t of[.18,.5,.82])for(const s of[-1,1]){const x=x0+L*t,y=2.2+sin(t*PI)*3.4+1.8,p=lantern(A,MT(x,y+.4,z+s*3.3),1.1);addLamp(p,{i:2.6,r:10});addHalo(p,.8,[1,.55,.2],.4)}}
  // quay, jetties, mooring posts and boats
  const boat=(x,z,ry,o={})=>{const M=MT(x,.02,z,0,ry,0);const hull=grid(18,8,(a,b)=>{const u=a*2-1,w=(1-pow(abs(u),2.4))*.85,th=(b-.5)*PI;return[u*2.4,.5-cos(th)*.62*(.55+.45*(1-u*u))+pow(abs(u),3)*.42,sin(th)*w]},{out:true});
    A.add('timber',hull,M,tone(r,[.2,.11,.06],.2));for(const s of[-1,1])A.add('timber',tube([...Array(11)].map((_,i)=>{const u=i/5-1;return[u*2.4,.52+pow(abs(u),3)*.42,s*(1-pow(abs(u),2.4))*.86]}),.055,5),M.clone(),[.3,.17,.08]);
    for(const u of[-.45,.3])A.add('timber',wbox(.3,.07,1.3),M.clone().multiply(MT(u*2.4,.3,0)),[.26,.16,.09]);
    if(o.lamp){A.add('iron',prism(6,.03,.03,1.4),M.clone().multiply(MT(1.8,.4,0)),[.04,.035,.03]);const p=lantern(A,M.clone().multiply(MT(1.8,2.1,0)),.7);addLamp(p,{i:2,r:8});addHalo(p,.55,[1,.55,.2],.5)}
    if(o.sail){A.add('timber',prism(6,.07,.05,5.6),M.clone().multiply(MT(.2,.2,0)),[.2,.12,.07]);A.add('cloth',grid(8,10,(a,b)=>{const y=1+b*4.3,w=(1-b)*2.2;return[.2-a*w,y,sin(a*PI)*sin(b*PI)*.5]},{}),M.clone(),[.5,.45,.36])}};
  for(let z=-118;z>-330;z-=r.r(26,44)){const[,c,w]=lineAt(z);let x=c+w-8;while(waterSDF(x,z)>0&&x<c+w+30)x+=.8;const len=r.r(7,11);
    for(let k=0;k<len;k+=.42)A.add('timber',wbox(.36,.12,2.4,k*3),MT(x-k,.62+r.s(.02),z,0,r.s(.03),0),tone(r,[.2,.13,.08],.2));
    for(let k=1;k<=len;k+=2.6)for(const s of[-1,1])A.add('timber',prism(8,.14,.12,3.2),MT(x-k,-2,z+s*1.25),[.15,.1,.06]);
    const p=lantern(A,MT(x-len+.4,2.5,z+1.1),.8);A.add('timber',prism(6,.08,.06,1.7),MT(x-len+.4,.6,z+1.1),[.15,.1,.06]);addLamp(p,{i:3,r:11});addHalo(p,.8,[1,.55,.2],.45);
    boat(x-len*.6,z-3.2,r.s(.25),{lamp:r()<.4})}
  boat(-26,-176,.5,{lamp:1,sail:1});boat(-4,-236,-.3,{sail:1});boat(-44,-226,1.2,{lamp:1});boat(14,-141,.25,{lamp:1});boat(-58,-132,-.5);boat(-16,-300,.2,{lamp:1,sail:1});
  // lanterns standing at the water's edge
  for(let z=-104;z>-420;z-=r.r(11,19)){const[,c,w]=lineAt(z);let x=c+w-8;while(waterSDF(x,z)>-1.2&&x<c+w+40)x+=.6;if(inSpecial(x,z)||!clearOf(x,z,.2))continue;const y=H(x,z);
    A.add('timber',prism(6,.09,.07,1.9),MT(x,y-.2,z),[.14,.09,.05]);const p=lantern(A,MT(x,y+2,z),1.15);addLamp(p,{i:r.r(2.6,4),r:12});addHalo(p,1.3,[1,.52,.17],.55)}
  // hill lanes: small lamps scattered between the climbing roofs
  for(let i=0,n=0;i<900&&n<110;i++){const h=r.pick(HOUSES);if(!h||hypot(h.x-CAS.x,h.z-CAS.z)>240&&r()<.6)continue;const a=r.r(-1.4,1.4),x=h.x+sin(a)*(h.r+.8),z=h.z+cos(a)*(h.r+.8);if(!onLand(x,z,1))continue;const p=V(x,H(x,z)+2.6,z);addLamp(p,{i:r.r(1.6,3.2),r:11});addHalo(p,r.r(1.1,2),[1,.48,.14],r.r(.3,.6));n++}
  // gardens and trees between the roofs
  for(let i=0;i<2600;i++){const x=r.r(-60,340),z=r.r(-540,-100);if(!onLand(x,z,3)||inSpecial(x,z)||roadDist(x,z)<6||!clearOf(x,z,1.6))continue;const near=z>-340&&abs(x)<170;
    if(r()<.45)putTree(S,r,x,z,r.r(.45,near?.8:.95),{q:near?2:1,pine:r()<.35});else{putBush(S,r,x,z,r.r(.8,2.2));if(near&&r()<.3)putFlowers(S,r,x+r.s(1),z+r.s(1),.6,6,r.i(4))}}
  for(const h of HOUSES){if(h.x<40||h.x>130||h.z<-345||h.z>-140||r()<.45)continue;const a=r()*TAU,x=h.x+sin(a)*h.r*.85,z=h.z+cos(a)*h.r*.85;if(roadDist(x,z)<4.2)continue;ivyOn(S,r,V(x,H(x,z),z),V(sin(a),0,cos(a)),r.r(1.5,3),r.r(2,5),.5,.8,.04)}
  S.flush();A.finish();return A}
