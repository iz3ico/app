/* ---------- layout: positions are reverse-projected from the concept painting ---------- */
const F0=1800,CX0=512,VH=1310,HC=4; // focal length / principal point in painting pixels, camera height
const at=(u,v,d)=>V((u-CX0)*d/F0,HC-(v-VH)*d/F0,-d);
const toPx=p=>[CX0+F0*p.x/-p.z,VH-F0*(p.y-HC)/-p.z];
const SUN=V(.8,.5,.34).normalize();

/* ---------- tower profile ---------- */
const AX=-.25,AZ=-64;
// the gallery sits a little lower and the cone a little taller than the drawing coordinates below
const GDY=-1.8,TY=y=>(y>33.05?33.05+(y-33.05)*1.13:y)+GDY;
const PROF=[[1.5,5.3],[3,4.9],[4.2,4.25],[6,3.85],[8,3.5],[11.5,2.95],[15,2.48],[18.6,2.22],[23,2.3],[27.6,2.45],[31,2.5]];
function RT(y){if(y<=PROF[0][0])return PROF[0][1];for(let i=1;i<PROF.length;i++)if(y<=PROF[i][0]){const[a,ra]=PROF[i-1],[b,rb]=PROF[i];return mix(ra,rb,(y-a)/(b-a))}return PROF[PROF.length-1][1]}
// phi: 0 faces the camera, +phi turns to the right
const onT=(phi,y,off=0)=>{const r=RT(y)+off;return V(AX+sin(phi)*r,y,AZ+cos(phi)*r)};
const KT=(phi,y,off=0)=>{const p=onT(phi,y,off);return new Kit().at(p.x,p.y,p.z,0,phi,0)};
const D2R=PI/180;
// shaft windows [phi deg, sill y, width, height]
const SWIN=[[-5,21.6,.8,1.35],[23,15.6,.85,1.4],[-27,10.2,.9,1.45],[62,19.2,.75,1.2],[-68,16,.75,1.15],[150,13,.8,1.3],[-150,22,.8,1.3]];
const BALC={phi:40*D2R,y:21.2};
function inOpening(phi,y,pad){const r=RT(y);for(const[a,y0,w,h]of SWIN){let d=atan2(sin(phi-a*D2R),cos(phi-a*D2R))*r;if(abs(d)<w/2+pad&&y>y0-pad&&y<y0+h+w*.5+pad){if(y<y0+h)return true;if(hypot(d,y-(y0+h))<w/2+pad)return true}}
  {let d=atan2(sin(phi-BALC.phi),cos(phi-BALC.phi))*r;if(abs(d)<.62+pad&&y>BALC.y-.05&&y<BALC.y+2.45+pad)return true}return false}

/* ---------- hand-cut stone blocks ---------- */
function stoneGeo(seed){const r=RNG(seed),NX=5,NY=4,p=[],n=[],u=[],idx=[];
  const F=(i,j)=>{const a=i/NX,b=j/NY;let x=a-.5,y=b-.5;const edge=(i===0||i===NX)|0,edgeY=(j===0||j===NY)|0;
    let z=.5-(edge+edgeY)*.13+fbm3(a*2.3+seed,b*2.3,seed*.7,3)*.3;
    if(edge)x*=.93+r.s(.06);else x+=r.s(.05);if(edgeY)y*=.92+r.s(.07);else y+=r.s(.07);
    if(edge&&edgeY){x*=.93;y*=.9;z-=.08+r()*.12}return[x,y,z]};
  const G=grid(NX,NY,(a,b,i,j)=>F(i,j),{up:[0,0,1]});
  p.push(...G.p);n.push(...G.n);u.push(...G.u);idx.push(...G.i);
  // side skirt back into the mortar
  const ring=[];for(let i=0;i<NX;i++)ring.push(i);for(let j=0;j<NY;j++)ring.push(j*(NX+1)+NX);for(let i=NX;i>0;i--)ring.push(NY*(NX+1)+i);for(let j=NY;j>0;j--)ring.push(j*(NX+1));
  for(let k=0;k<ring.length;k++){const a=ring[k],b=ring[(k+1)%ring.length],base=p.length/3;const A=[G.p[a*3],G.p[a*3+1],G.p[a*3+2]],B=[G.p[b*3],G.p[b*3+1],G.p[b*3+2]];
    const nx=(A[0]+B[0])/2,ny=(A[1]+B[1])/2,side=abs(nx)*1>abs(ny)*1.0?[Math.sign(nx),0,.35]:[0,Math.sign(ny),.35];
    p.push(...A,...B,A[0],A[1],-.5,B[0],B[1],-.5);for(let q=0;q<4;q++)n.push(...side);u.push(0,0,1,0,0,1,1,1);
    idx.push(base,base+2,base+1,base+1,base+2,base+3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(idx);g.computeBoundingSphere();return g}
const STONE_TONES=[[.72,.40,.25],[.80,.50,.32],[.64,.36,.23],[.82,.56,.37],[.58,.34,.24],[.74,.45,.31],[.86,.62,.43],[.50,.33,.25],[.78,.42,.25]];
function buildStones(){
  const r=RNG(9001),geos=[1,2,3,4,5,6].map(i=>stoneGeo(i*13)),lists=geos.map(()=>[]),_col=new THREE.Color();
  const put=(phi,y,w,h,depth,off,tone_)=>{const p=onT(phi,y,off-depth*.5);const slope=atan2(RT(y-.3)-RT(y+.3),.6);
    const m=new THREE.Matrix4(),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(-slope+r.s(.025),phi+r.s(.02),r.s(.022),'YXZ'));
    m.compose(p,q,V(w,h,depth));const k=(1+r.s(.14));const warm=fbm3(phi*1.4,y*.16,3,3);
    lists[r.i(6)].push({m,c:[tone_[0]*k*(1+warm*.25),tone_[1]*k,tone_[2]*k*(1-warm*.2)]})};
  const course=(y0,y1,hh,off,wmin,wmax,depth,test)=>{let y=y0;while(y<y1-.08){let h=hh*r.r(.82,1.2);if(y+h>y1-.12)h=y1-y;const R=RT(y+h/2)+off;let a=r()*TAU;const end=a+TAU;
      while(a<end-.02){let w=r.r(wmin,wmax);let da=w/R;if(a+da>end-wmin*.7/R){da=end-a;w=da*R}const pc=a+da/2,phi=atan2(sin(pc),cos(pc));
        if(!test||!test(phi,y+h/2,w/2))put(phi,y+h/2,w-.022,h-.02,.3+r.s(.04),off+r.s(.022),r.pick(STONE_TONES));a+=da}y+=h}};
  course(1.2,4.3,.5,.3,.55,1.05,.6);                                  // heavy footing
  course(4.3,4.62,.32,.42,.7,1.1,.6);                                 // water-table ledge
  course(4.62,25.9,.25,0,.26,.56,.3,(phi,y,hw)=>inOpening(phi,y,hw*.55+.1));
  geos.forEach((g,i)=>{const l=lists[i],im=new THREE.InstancedMesh(g,MATS.stone,l.length);l.forEach((it,k)=>{im.setMatrixAt(k,it.m);im.setColorAt(k,_col.setRGB(...it.c))});im.castShadow=im.receiveShadow=true;im.computeBoundingSphere();scene.add(im)});
  // mortar core behind the blocks
  const prof=[];for(let y=1;y<=26.4;y+=.5)prof.push([RT(y)+(y<4.3?.12:-.11),y]);
  const core=new THREE.Mesh(toGeo(lathe(prof,96),[1,1,1]),MATS.mortar);core.position.set(AX,0,AZ);core.receiveShadow=core.castShadow=true;scene.add(core)}

/* ---------- arched window ---------- */
const WOOD=[.42,.27,.17],WOODR=[.52,.2,.13],WOODD=[.27,.18,.12],TRIM=[.66,.55,.42],LEAD=[.16,.14,.12];
function archPts(w,h,z,n=14){const p=[V(-w/2,0,z),V(-w/2,h,z)];for(let i=1;i<n;i++){const a=PI-PI*i/n;p.push(V(cos(a)*w/2,h+sin(a)*w/2,z))}p.push(V(w/2,h,z),V(w/2,0,z));return p}
function archFill(w,h,z){const hw=w/2,N=16;return grid(N,1,(a,b)=>{const x=-hw+a*w,top=h+sqrt(max(0,hw*hw-x*x));return[x,b*top,z]},{up:[0,0,1]})}
function arched(k,w,h,o={}){const d=o.d??.34,r=RNG(floor(w*977+h*131));
  // dressed stone surround: jambs, voussoirs, projecting sill
  for(const s of[-1,1])for(let y=0;y<h;y+=.34){const q=min(.33,h-y);k.add('trim',cbox(.26+((y/.34|0)%2)*.08,q-.025,d+.1,.035,r,.012),tone(r,TRIM,.14),s*(w/2+.13),y+q/2,d/2-.14)}
  const nv=9;for(let i=0;i<nv;i++){const a=PI-PI*(i+.5)/nv,R=w/2+.14;k.add('trim',cbox(R*PI/nv-.03,i===4?.36:.28,d+.12,.03,r,.01),tone(r,TRIM,.16),cos(a)*R,h+sin(a)*R,d/2-.13,0,0,a-PI/2)}
  k.add('trim',cbox(w+.72,.16,d+.3,.04,r,.015),tone(r,TRIM,.1),0,-.09,d/2-.06);
  // lintel hood and little brackets
  for(const s of[-1,1])k.add('trim',cbox(.16,.22,d*.8,.05,r,.02),tone(r,TRIM,.1),s*(w/2+.2),-.27,d*.3);
  // wooden frame, mullions, glass
  k.add('wood',tube(archPts(w-.07,h,d-.06),.05,6,{tile:1}),WOOD);
  k.add('wood',cbox(.055,h+w*.46,.05,.008),WOOD,0,(h+w*.46)/2,d-.07);
  for(const y of[h*.42,h])k.add('wood',cbox(w-.1,.05,.045,.008),WOOD,0,y,d-.07);
  k.add('glass',archFill(w-.08,h,d-.09),[1,1,1]);
  // the room behind: recess, curtains, a sill shelf with things on it
  k.add('inner',archFill(w+.06,h,.015),[.16,.08,.05]);
  for(const s of[-1,1])k.add('inner',grid(8,10,(a,b)=>{const x=s*(w/2-.02-a*w*.3*(.45+.75*abs(b-.38))),y=b*(h+.1);return[x,y,d-.17+sin(a*14)*.018]},{up:[0,0,1]}),[.62,.14,.12]);
  k.add('inner',cbox(w-.1,.04,.18,.006),WOODD,0,h*.16,d-.2);
  k.add('inner',lathe([[0,0],[.06,.01],[.085,.1],[.04,.17],[.05,.2],[0,.2]],10),[.25,.4,.5],w*.16,h*.18,d-.2);
  for(let i=0;i<6;i++)k.add('inner',disc(.035,6,1),r.pick([[.9,.5,.6],[.95,.9,.8],[.6,.45,.85]]),w*.16+r.s(.08),h*.18+.24+r()*.08,d-.2+r.s(.04),PI/2,0,0);
  k.add('glow',lathe([[0,0],[.025,.02],[.03,.07],[0,.1]],8),[1,1,1],-w*.18,h*.18+.08,d-.21);
  k.add('inner',lathe([[0,0],[.03,0],[.03,.09],[0,.09]],8),[.9,.85,.7],-w*.18,h*.18,d-.21);
  const p=k.pos(0,h*.45,d-.2);if(LAMP.length<4)LAMP.push(new THREE.Vector4(p.x,p.y,p.z,.9))}

/* ---------- wooden balcony on the shaft ---------- */
function buildBalcony(){const k=KT(BALC.phi,BALC.y,0),r=RNG(55);
  for(let i=0;i<13;i++){const x=-1.2+i*.2;const dz=1.25*sqrt(max(.15,1-(x/1.45)**2));k.add('wood',cbox(.19,.09,dz+.3,.012,r,.008),tone(r,WOOD,.18),x,-.05,dz/2-.15)}
  const rim=[];for(let i=0;i<=16;i++){const x=-1.25+i*2.5/16;rim.push(V(x,0,1.25*sqrt(max(.15,1-(x/1.45)**2))))}
  rim.forEach((q,i)=>{if(i%1===0)k.add('wood',lathe([[0,0],[.035,0],[.025,.2],[.055,.42],[.025,.66],[.035,.82],[0,.82]],7),tone(r,WOODR,.1),q.x,0,q.z)});
  k.add('wood',tube(rim.map(q=>V(q.x,.86,q.z)),.065,6,{tile:1}),WOODD);k.add('wood',tube(rim.map(q=>V(q.x,-.12,q.z)),.1,6,{tile:1}),WOODD);
  for(const x of[-.9,0,.9]){k.add('wood',tube(curve([V(x,-1.45,-.05),V(x,-1.0,.25),V(x,-.5,.7),V(x,-.12,1.0)],14),.085,6,{tile:1}),WOODD);k.add('wood',cbox(.14,.14,1.2,.02),WOODD,x,-.16,.45)}
  // door
  const w=.95,h=1.75;k.add('inner',archFill(w,h,.0),[.3,.14,.07]);
  for(let i=0;i<5;i++){const x=-w/2+w/5*(i+.5);k.add('wood',cbox(w/5-.015,h+sqrt(max(0,(w/2)**2-x*x))-.04,.09,.01,r,.006),tone(r,WOODR,.12),x,(h+sqrt(max(0,(w/2)**2-x*x)))/2,.07)}
  k.add('wood',tube(archPts(w+.1,h,.12),.09,6,{tile:1}),WOODD);k.add('gold',disc(.06,10,1),[.9,.68,.25],.28,.9,.125,PI/2,0,0);
  for(const y of[.35,1.5])k.add('wood',cbox(w-.1,.09,.03,.006),LEAD,0,y,.125)}

/* ---------- corbelled gallery and living storey ---------- */
const FY=30.95,CY=33.35,RO=3.92,RI=3.66;
const ringPt=(phi,y,r)=>[AX+sin(phi)*r,y,AZ+cos(phi)*r];
function ring(mat,prof,col,seg=96){const g=lathe(prof,seg);const k=new Kit().at(AX,0,AZ);k.add(mat,g,col)}
function lowerSince(mark,sh,lamps){for(const id in BAGS){const p=BAGS[id].p;for(let i=(mark[id]||0)+1;i<p.length;i+=3)p[i]=TY(p[i])}
  SHINGLES.forEach((l,k)=>{for(let i=sh[k];i<l.length;i++)l[i].m.elements[13]=TY(l[i].m.elements[13])});for(let i=lamps;i<LAMP.length;i++)LAMP[i].y+=GDY}
function buildGallery(){const mark={},sh=SHINGLES.map(l=>l.length),lamps=LAMP.length;for(const id in BAGS)mark[id]=BAGS[id].p.length;galleryParts();lowerSince(mark,sh,lamps)}
function galleryParts(){const r=RNG(321);
  // flaring neck and curved timber brackets
  ring('plaster',[[2.42,27.55],[2.55,28.3],[2.82,29.1],[3.3,29.8],[3.55,30.05]],[1.7,1.3,.8]);
  ring('trim',[[2.5,27.35],[2.78,27.42],[2.8,27.62],[2.52,27.72]],TRIM);
  for(let i=0;i<22;i++){const phi=i/22*TAU+.07,k=new Kit().at(AX,0,AZ,0,phi,0);
    const path=curve([V(0,27.25,2.46),V(0,28.1,2.72),V(0,28.95,3.15),V(0,29.6,3.72),V(0,30.05,4.12)],18);
    k.add('wood',tube(path,t=>.14+t*.11,6,{tile:1}),tone(r,WOODR,.12));
    k.add('wood',cbox(.34,.24,.42,.04),tone(r,WOODD,.1),0,27.3,2.55)}
  ring('wood',[[3.3,29.95],[4.22,29.98],[4.3,30.12],[4.25,30.55],[4.12,30.62],[3.8,30.66]],WOODR);
  ring('gold',[[4.27,30.14],[4.36,30.18],[4.34,30.27],[4.27,30.29]],[.75,.52,.2]);
  ring('trim',[[3.6,30.62],[4.55,30.66],[4.62,30.8],[4.58,30.94],[3.7,30.98]],TRIM);
  // balustrade round the ledge
  for(let i=0;i<40;i++){const phi=i/40*TAU,p=ringPt(phi,30.96,4.46);new Kit().add('wood',lathe([[0,0],[.035,0],[.022,.09],[.045,.2],[.022,.32],[.035,.4],[0,.4]],6),tone(r,WOOD,.15),...p)}
  ring('wood',[[4.39,31.34],[4.53,31.34],[4.55,31.42],[4.39,31.42],[4.39,31.34]],WOOD);
  // storey wall with real openings  [phi deg, half angle deg, y0, y1, kind]
  const OP=[[-51,13,31.55,32.95,'bay'],[49,13,31.55,32.95,'bay'],[-26,5.4,31.6,32.9,'win'],[-2,5.4,31.6,32.9,'win'],[23,5.4,31.6,32.9,'win'],[-92,6,31.6,32.9,'win'],[93,6,31.6,32.9,'win'],[140,8,31.6,32.9,'win'],[-140,8,31.6,32.9,'win']];
  const cuts=new Set([-180,180]);for(const[c,h]of OP){cuts.add(c-h);cuts.add(c+h)}
  const cs=[...cuts].sort((a,b)=>a-b);
  const patch=(a0,a1,y0,y1,rad,flip,mat,col)=>{const n=max(1,Math.ceil((a1-a0)/4));const g=grid(n,1,(a,b)=>{const p=(a0+(a1-a0)*a)*D2R;return[AX+sin(p)*rad,mix(y0,y1,b),AZ+cos(p)*rad,0,0]});
    // normals: radial
    for(let k=0;k<g.p.length/3;k++){const x=g.p[k*3]-AX,z=g.p[k*3+2]-AZ,l=hypot(x,z)*(flip?-1:1);g.n[k*3]=x/l;g.n[k*3+1]=0;g.n[k*3+2]=z/l}
    new Kit().add(mat,g,col)};
  for(let i=0;i<cs.length-1;i++){const a0=cs[i],a1=cs[i+1],mid=(a0+a1)/2,op=OP.find(([c,h])=>abs(mid-c)<h);
    const spans=op?[[30.95,op[2]],[op[3],CY]]:[[30.95,CY]];
    for(const[y0,y1]of spans){patch(a0,a1,y0,y1,RO,false,'plaster',[2.0,1.62,.9]);patch(a0,a1,y0,y1,RI,true,'inner',[.72,.5,.3])}}
  for(const[c,h,y0,y1,kind]of OP){const half=h*D2R*RO;
    for(const s of[-1,1]){const p=(c+s*h)*D2R;new Kit().at(AX,0,AZ,0,p,0).add('wood',cbox(.13,y1-y0+.16,.42,.015),WOODR,0,(y0+y1)/2,3.79)}
    if(kind==='win'){const k=new Kit().at(AX,0,AZ,0,c*D2R,0),w=half*2,H0=y1-y0;
      k.add('wood',cbox(w+.3,.12,.52,.02),WOODR,0,y0-.05,3.84);k.add('wood',cbox(w+.36,.14,.46,.02),WOODR,0,y1+.05,3.84);
      k.add('wood',cbox(.05,H0,.05,.006),[.75,.66,.5],0,(y0+y1)/2,3.93);for(const q of[.34,.68])k.add('wood',cbox(w,.04,.05,.005),[.75,.66,.5],0,y0+H0*q,3.93);
      k.add('glass',grid(1,1,(a,b)=>[(a-.5)*w,mix(y0,y1,b),3.9],{up:[0,0,1]}),[1,1,1]);
      // shutters folded back against the wall
      
    }else buildBay(c*D2R,half*2,y0,y1)}
  // timber framing
  for(let i=0;i<12;i++){const c=i*30+10.5-180;if(OP.some(([a,h])=>abs(c-a)<h+3))continue;new Kit().at(AX,0,AZ,0,c*D2R,0).add('wood',cbox(.14,2.45,.12,.012),tone(r,WOOD,.1),0,32.17,3.93)}
  for(const y of[31.08,33.22])ring('wood',[[3.9,y-.1],[4.02,y-.08],[4.02,y+.08],[3.9,y+.1]],WOOD);
  buildRoom();buildRoof()}

function buildBay(phi,w,y0,y1){const k=new Kit().at(AX,0,AZ,0,phi,0),r=RNG(77),H0=y1-y0;
  const z0=3.84,z1=4.72,fw=w*.6;
  const faces=[[V(-w/2-.04,0,z0),V(-fw/2,0,z1)],[V(-fw/2,0,z1),V(fw/2,0,z1)],[V(fw/2,0,z1),V(w/2+.04,0,z0)]];
  for(const[a,b]of faces){const dx=b.x-a.x,dz=b.z-a.z,L=hypot(dx,dz),ry=atan2(-dz,dx),mx=(a.x+b.x)/2,mz=(a.z+b.z)/2,f=k.at(mx,0,mz,0,ry,0);
    f.add('glass',grid(1,1,(p,q)=>[(p-.5)*L,mix(y0,y1,q),0],{up:[0,0,1]}),[1,1,1]);
    for(const x of[-L/2,0,L/2])f.add('wood',cbox(x?.1:.045,H0,x?.1:.05,.008),x?WOODR:[.8,.72,.55],x,(y0+y1)/2,0);
    for(const q of[.36,.68])f.add('wood',cbox(L,.04,.05,.005),[.8,.72,.55],0,y0+H0*q,0);
    f.add('wood',cbox(L+.08,.14,.16,.02),WOODR,0,y0-.02,0);f.add('wood',cbox(L+.08,.16,.18,.02),WOODR,0,y1+.04,0);
    f.add('wood',cbox(L+.04,.34,.1,.02),tone(r,WOODD,.1),0,y0-.24,-.01)}
  // floor, little roof and carved base
  const top=(pts,y,col,mat,up)=>{const g={p:[],n:[],u:[],i:[]};pts.forEach(([x,z])=>{g.p.push(x,y(x,z),z);g.n.push(0,up,0);g.u.push(x,z)});for(let i=1;i<pts.length-1;i++)g.i.push(0,up>0?i:i+1,up>0?i+1:i);k.add(mat,g,col)};
  const poly=[[-w/2,3.7],[-fw/2,z1],[fw/2,z1],[w/2,3.7]];
  top(poly,()=>y0-.04,WOOD,'inner',1);
  const roof=[[-w/2-.3,3.8],[-fw/2-.2,z1+.3],[fw/2+.2,z1+.3],[w/2+.3,3.8]];
  top(roof,(x,z)=>y1+.14+(z1+.3-z)*.55,[.2,.19,.21],'shingle',1);
  for(let i=0;i<3;i++){const[ax,az]=roof[i],[bx,bz]=roof[i+1];k.add('wood',tube([V(ax,y1+.14+(z1+.3-az)*.55,az),V(bx,y1+.14+(z1+.3-bz)*.55,bz)],.07,5,{tile:1}),WOODD)}
  for(const x of[-fw/2+.08,fw/2-.08])k.add('wood',tube(curve([V(x,30.55,4.1),V(x,30.95,4.35),V(x,y0-.36,z1-.08)],10),.1,6,{tile:1}),WOODR);
  k.add('wood',cbox(fw+.1,.14,.95,.02),WOODD,0,y0-.46,4.2)}

/* ---------- the living room ---------- */
function buildRoom(){const r=RNG(808),K0=new Kit().at(AX,0,AZ);
  const lamp=(x,y,z,s)=>LAMP.push(new THREE.Vector4(AX+x,y,AZ+z,s));
  // plank floor and ceiling with radial beams
  for(let x=-3.6;x<3.6;x+=.3){const h=sqrt(max(0,RI*RI-(x+.15)**2))*2;if(h>.2)K0.add('inner',cbox(.29,.06,h,.008),tone(r,[.45,.27,.15],.2),x+.15,FY,0)}
  K0.add('inner',disc(RI,48,1),[.5,.34,.2],0,CY-.02,0);
  for(let i=0;i<12;i++){const a=i/12*TAU+.13;K0.add('inner',cbox(.17,.2,RI,.02),tone(r,[.3,.17,.09],.15),sin(a)*RI/2,CY-.13,cos(a)*RI/2,0,a,0)}
  K0.add('inner',lathe([[.0,CY-.45],[.22,CY-.42],[.26,CY],[0,CY]],12),[.28,.16,.09]);
  const book=(k,x,y,z,n)=>{let q=x;for(let i=0;i<n;i++){const w=r.r(.05,.1),h=r.r(.22,.36);k.add('inner',cbox(w-.008,h,.2,.006),r.pick([[.55,.12,.1],[.12,.28,.4],[.18,.36,.2],[.7,.52,.2],[.36,.14,.34],[.75,.66,.5]]),q+w/2,y+h/2,z,0,0,r()<.12?r.s(.18):0);q+=w}};
  const shelf=(phi)=>{const k=new Kit().at(AX,0,AZ,0,phi,0);const z=3.38;
    for(const x of[-.75,.75])k.add('inner',cbox(.1,2.1,.36,.015),[.34,.18,.09],x,FY+1.08,z);
    for(let i=0;i<4;i++){const y=FY+.25+i*.55;k.add('inner',cbox(1.5,.06,.36,.01),[.4,.22,.11],0,y,z);if(i<3)book(k,-.66+r()*.1,y+.03,z-.02,r.i(5)+9)}
    k.add('inner',lathe([[0,0],[.08,0],[.14,.14],[.07,.24],[.09,.3],[0,.3]],12),[.2,.42,.55],-.35,FY+1.93,z)};
  shelf(180*D2R);shelf(118*D2R);shelf(-118*D2R);shelf(12*D2R+PI);
  // desk under the middle window, chair beside it
  {const k=new Kit().at(AX-.45,0,AZ+2.55,0,.12,0);k.add('inner',cbox(1.5,.08,.75,.015),[.45,.24,.11],0,FY+.82,0);for(const x of[-.68,.68])for(const z of[-.3,.3])k.add('inner',cbox(.08,.8,.08,.012),[.34,.18,.09],x,FY+.4,z);
    book(k,-.6,FY+.86,-.1,4);k.add('inner',cbox(.42,.02,.3,.004),[.9,.84,.68],.05,FY+.87,.05,0,.3,0);
    k.add('inner',lathe([[0,0],[.1,0],[.06,.05],[.03,.3],[0,.3]],10),[.55,.4,.15],.48,FY+.86,0);k.add('glow',lathe([[0,0],[.07,.03],[.1,.14],[.05,.26],[0,.27]],10),[1,1,1],.48,FY+1.16,0);lamp(.03,FY+1.4,2.55,2.4)}
  {const k=new Kit().at(AX+.62,0,AZ+2.15,0,-2.6,0);k.add('inner',cbox(.55,.07,.55,.015),[.5,.2,.14],0,FY+.48,0);for(const x of[-.23,.23]){k.add('inner',cbox(.07,.48,.07,.01),[.34,.18,.09],x,FY+.24,.23);k.add('inner',cbox(.07,1.25,.07,.01),[.34,.18,.09],x,FY+.62,-.23)}
    for(const y of[.95,1.18])k.add('inner',cbox(.5,.11,.04,.01),[.4,.22,.11],0,FY+y,-.23)}
  // flowers in vases by the two bays
  for(const phi of[-51,49]){const k=new Kit().at(AX,0,AZ,0,phi*D2R,0);const z=4.12;
    k.add('inner',cbox(.55,.06,.42,.012),[.42,.23,.12],.28,FY+.66,z);k.add('inner',cbox(.09,.66,.09,.01),[.34,.18,.09],.28,FY+.33,z);
    k.add('inner',lathe([[0,0],[.09,0],[.15,.16],[.08,.3],[.11,.38],[0,.38]],12),phi<0?[.2,.45,.55]:[.8,.72,.6],.28,FY+.69,z);
    for(let i=0;i<22;i++){const a=r()*TAU,q=r()*.22,x=.28+cos(a)*q,y=FY+1.2+r()*.32,zz=z+sin(a)*q*.7;k.add('inner',disc(.055,7,1),r.pick([[.95,.55,.68],[.98,.93,.85],[.62,.45,.9],[.9,.3,.3]]),x,y,zz,r.r(.6,1.5),r()*TAU,0);if(i%3===0)k.add('inner',tube([V(.28,FY+1.0,z),V(x,y,zz)],.008,3),[.2,.35,.1])}
    // full-height curtains tied at the sides
    for(const s of[-1,1])k.add('inner',grid(14,14,(a,b)=>{const open=.36+.64*abs(b-.36)**.8;const x=s*(.86-a*.46*open*1.5),y=31.5+b*1.62;return[x,y,3.7+sin(a*17+b*2)*.05]},{up:[0,0,1]}),s<0?[.72,.18,.15]:[.66,.15,.13]);
    k.add('inner',cbox(1.95,.06,.06,.01),[.6,.45,.18],0,33.14,3.72);
    const p=k.pos(0,32.7,3.2);LAMP.push(new THREE.Vector4(p.x,p.y,p.z,1.3))}
  // things close to the glass: little lanterns, flower pots and bottles on the sills
  for(const phi of[-26,-2,23,-51,49]){const k=new Kit().at(AX,0,AZ,0,phi*D2R,0),z=3.56;
    k.add('inner',cbox(.86,.06,.26,.01),[.42,.23,.12],0,31.56,z-.02);
    k.add('inner',tube([V(.2,32.78,z),V(.2,33.3,z)],.01,3),[.2,.15,.1]);k.add('glow',lathe([[0,-.05],[.06,-.02],[.075,.06],[.05,.12],[0,.13]],8),[1,1,1],.2,32.62,z);k.add('inner',lathe([[.09,.11],[.02,.19],[0,.2]],8),[.3,.2,.08],.2,32.62,z);
    k.add('inner',lathe([[0,0],[.09,0],[.12,.17],[.1,.19],[0,.19]],10),[.75,.32,.16],-.2,31.59,z);
    for(let i=0;i<12;i++){const a=r()*TAU,q=r()*.15;k.add('inner',disc(.042,6,1),r.pick([[1,.55,.65],[1,.95,.85],[.85,.25,.2],[.3,.45,.12]]),-.2+cos(a)*q,31.84+r()*.2,z+sin(a)*q*.5,PI/2,0,r.s(.6))}
    k.add('inner',lathe([[0,0],[.05,0],[.05,.14],[.018,.2],[.02,.27],[0,.27]],8),[.25,.5,.45],.08,31.59,z-.03)}
  // curtains at the three front windows
  for(const phi of[-26,-2,23]){const k=new Kit().at(AX,0,AZ,0,phi*D2R,0);for(const s of[-1,1])k.add('inner',grid(8,12,(a,b)=>{const x=s*(.44-a*.3*(.4+abs(b-.4))),y=31.55+b*1.42;return[x,y,3.6+sin(a*11)*.035]},{up:[0,0,1]}),[.85,.62,.38])}
  // hanging lanterns, drying herbs, a round rug and a cosy bed at the back
  for(const[x,z,y]of[[1.3,1.9,32.45],[-1.9,1.2,32.55],[0,-.6,32.3]]){K0.add('inner',tube([V(x,y+.25,z),V(x,CY,z)],.012,4),[.2,.15,.1]);K0.add('inner',lathe([[0,.28],[.05,.26],[.15,.2],[.15,.17],[0,.17]],8),[.3,.22,.1],x,y,z);K0.add('glow',lathe([[0,-.07],[.09,-.03],[.11,.08],[.08,.16],[0,.17]],8),[1,1,1],x,y,z);lamp(x,y,z,1.5)}
  for(let i=0;i<9;i++){const a=r.r(-1.3,1.3),q=r.r(2.2,3.3),x=sin(a)*q,z=cos(a)*q;K0.add('inner',lathe([[0,0],[.02,0],[.09,.28],[.02,.42],[0,.42]],6),r.pick([[.3,.36,.14],[.45,.38,.2],[.4,.25,.45]]),x,CY-.62,z)}
  K0.add('inner',disc(1.5,32,2),[.55,.13,.1],0,FY+.05,.6);K0.add('inner',disc(1.05,32,1),[.75,.55,.28],0,FY+.056,.6);
  K0.add('inner',cbox(1.1,.45,2.0,.1),[.75,.66,.55],-2.2,FY+.3,-1.3,0,.9,0)}

/* ---------- conical roof with individual shingles ---------- */
const CONE=[[33.05,4.85],[33.45,4.3],[33.95,3.55],[34.55,2.95],[35.3,2.38],[36.3,1.82],[37.5,1.26],[38.7,.74],[39.7,.34],[40.1,.2]];
function coneR(y){for(let i=1;i<CONE.length;i++)if(y<=CONE[i][0]){const[a,ra]=CONE[i-1],[b,rb]=CONE[i];return mix(ra,rb,(y-a)/(b-a))}return .2}
function shingleGeo(seed){const r=RNG(seed);const g=grid(3,2,(a,b)=>{const x=a-.5;let y=b-.5,z=(1-b)*.55+sin(a*PI)*.16;if(b===0)y+=abs(x)*abs(x)*1.2+r.s(.05);return[x*(1-.06*b)+r.s(.02),y,z]},{up:[0,0,1]});
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(g.n,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(g.u,2));G.setIndex(g.i);return G}
const SHINGLES=[[],[],[]];
const SH_TONES=[[.11,.105,.13],[.15,.125,.13],[.085,.085,.105],[.18,.145,.13],[.11,.12,.115]];
function addShingle(r,pos,xAxis,up,normal,w,h,tones=SH_TONES){const x=xAxis.clone().normalize(),y=up.clone().normalize(),z=x.clone().cross(y).normalize();if(z.dot(normal)<0){z.negate();x.negate()}
  const m=new THREE.Matrix4().makeBasis(x,y,z);m.scale(V(w,h,.075));m.setPosition(pos.clone().addScaledVector(z,.035));
  const t=r.pick(tones),k=1+r.s(.22);SHINGLES[r.i(3)].push({m,c:[t[0]*k,t[1]*k,t[2]*k]})}
function flushShingles(){const col=new THREE.Color();SHINGLES.forEach((l,i)=>{const im=new THREE.InstancedMesh(shingleGeo(i+3),MATS.shingle,l.length);l.forEach((it,k)=>{im.setMatrixAt(k,it.m);im.setColorAt(k,col.setRGB(...it.c))});im.castShadow=im.receiveShadow=true;scene.add(im)})}
function buildRoof(){const r=RNG(4141);
  // slant parameterisation of the flared cone
  const S=[0];for(let i=1;i<CONE.length;i++)S.push(S[i-1]+hypot(CONE[i][0]-CONE[i-1][0],CONE[i][1]-CONE[i-1][1]));
  const atS=s=>{for(let i=1;i<S.length;i++)if(s<=S[i]){const t=(s-S[i-1])/(S[i]-S[i-1]);return[mix(CONE[i-1][0],CONE[i][0],t),mix(CONE[i-1][1],CONE[i][1],t),CONE[i][0]-CONE[i-1][0],CONE[i][1]-CONE[i-1][1]]}return null};
  for(let s=.1,row=0;s<S[S.length-1]-.05;s+=.2,row++){const q=atS(s);if(!q)break;const[y,R,dy,dR]=q;const n=max(7,Math.round(TAU*R/.3)),a0=r()*TAU;const L=hypot(dy,dR);
    for(let i=0;i<n;i++){const a=a0+(i+(row%2)*.5)/n*TAU,sa=sin(a),ca=cos(a);const up=V(sa*dR/L,dy/L,ca*dR/L),nr=V(sa*dy/L,-dR/L,ca*dy/L);
      addShingle(r,V(AX+sa*R,y+r.s(.015),AZ+ca*R),V(ca,0,-sa),up,nr,TAU*R/n*1.03,.34)}}
  ring('wood',CONE.map(([y,R])=>[max(.05,R-.05),y-.02]),[.22,.16,.12]);
  // eaves: soffit, fascia and rafter ends
  ring('wood',[[3.85,33.3],[4.76,33.02]],[.8,.5,.3]);ring('wood',[[4.8,32.96],[4.93,33.0],[4.93,33.12],[4.84,33.16]],WOODR);
  for(let i=0;i<40;i++){const a=i/40*TAU,k=new Kit().at(AX,0,AZ,0,a,0);k.add('wood',cbox(.13,.17,.95,.015),tone(r,WOODD,.1),0,33.08,4.38,.27,0,0)}
  ring('gold',[[coneR(38.75)+.06,38.68],[coneR(38.75)+.13,38.8],[coneR(38.95)+.07,38.95],[coneR(39.0)+.02,39.0]],[.95,.72,.28]);
  ring('gold',[[.3,39.85],[.36,40.0],[.16,40.15],[.1,40.45],[.26,40.72],[.09,40.98],[.05,41.5],[.14,41.66],[.04,41.82],[.025,42.7],[0,42.75]],[1,.78,.3],24)}
