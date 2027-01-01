/* ===================== everything that grows or was built ===================== */
/* a druse: a leading point, leaning neighbours, tiny seedlings */
let CSEED=100;
function cluster(p,n,size,hue,glow,o={}){const seed=CSEED++,r=RNG(seed*131+7),color=Array.isArray(hue)?hue:HUE[hue],up=jitterDir(n,r,o.spread??.2);const e1=V(r.s(1),r.s(1),r.s(1));e1.addScaledVector(n,-e1.dot(n)).normalize();const e2=n.clone().cross(e1);
  const at=(d,a,s)=>p.clone().addScaledVector(e1,cos(a)*d).addScaledVector(e2,sin(a)*d).addScaledVector(n,-s),drop=q=>{if(o.gy){const g=o.gy(q.x,q.z);if(g!=null)q.y=min(q.y,g)}return q};
  const thick=o.thick??r.r(.09,.17);crystalBoth(p.x,p.z,at(0,0,size*(o.sink||.07)),up,size,size*thick,color,glow,seed*13+1);
  const ns=o.n??(size>2?4+r.i(5):2+r.i(3));for(let i=0;i<ns;i++){const a=i/max(1,ns)*TAU+r.s(.5),d=size*r.r(.1,.34),h=size*r.r(.18,.64),out=e1.clone().multiplyScalar(cos(a)).addScaledVector(e2,sin(a));const c2=o.mix&&r()<.5?HUE[o.mix]:color;const q=drop(at(d,a,h*.05));q.addScaledVector(n,-h*.06);crystalBoth(p.x,p.z,q,up.clone().addScaledVector(out,r.r(.18,.85)).normalize(),h,h*r.r(.11,.19),c2,glow*r.r(.35,1.25),seed*13+2+i)}
  if(size>1.4){const nd=o.druse??7;for(let i=0;i<nd;i++){const a=r()*TAU,d=size*r.r(.2,.55),h=min(1.25,size*r.r(.04,.12)),q=drop(at(d,a,h*.1));crystalBoth(p.x,p.z,q,jitterDir(n,r,.7),h,h*r.r(.18,.3),color,glow*r.r(.3,1),seed*13+40+i)}}
  if(glow>.12&&!o.dark){const c=p.clone().addScaledVector(n,size*.45);addLight(c.x,c.y,c.z,color,glow*(1.5+min(size,30)*.06),min(70,8+size*2.4))}}
function buildCrystals(){const r=RNG(77),hues=['blue','violet','violet','mixed','mixed','glass','silver','cyan','pink'];
  const on=(x,z,s,h,g=.5,o={})=>VIEWP.some((p,i)=>i&&i!=4&&hypot(x-p[0],z-p[2])<5+s*1.3)||cluster(V(x,groundY(x,z),z),o.ax?V(...o.ax).normalize():V(r.s(.15),1,r.s(.15)).normalize(),s,h,g,{gy:groundY,...o});
  // the near shore, composed for the first view
  on(-20,258,18,'pink',.34,{ax:[.34,1,.05],thick:.125,n:8,mix:'glass',spread:.02,sink:.17,druse:26});on(-25.5,262,10.5,'mixed',.35,{ax:[.10,1,.1],n:5});on(-19,263,4.2,'violet',.4);
  on(30.5,262.5,13.4,'glass',.30,{ax:[-.36,1,.02],thick:.135,n:9,mix:'cyan',spread:.02,sink:.20,druse:30});on(34,258.5,8.5,'glass',.28,{ax:[-.15,1,.1],n:4,mix:'pink',spread:.05});on(28,266,2.2,'cyan',.6);on(38,264,4.8,'violet',.45);
  on(42,228,10.5,'violet',.42,{ax:[-.05,1,.02],thick:.16,n:11,mix:'pink',druse:16});on(35,229,3.4,'pink',.5,{n:6});on(50,224,4.5,'mixed',.4,{n:6});
  on(-7.5,211,7.8,'glass',.5,{ax:[.1,1,0],n:5,mix:'violet'});on(-1.5,211.5,5,'pink',.5,{n:6});on(-26,199,3.4,'blue',.5,{n:5});on(-52,222,8.8,'violet',.28,{ax:[.02,1,0],n:5,mix:'blue'});on(-46,226,3.6,'mixed',.45);
  on(-22,203,3,'cyan',.7,{thick:.30,n:3});on(-84,226,9,'mixed',.4,{n:7});on(-104,205,13,'blue',.42,{n:7,mix:'violet'});on(92,216,7,'glass',.45,{n:7});on(108,224,12,'mixed',.4,{n:8,mix:'pink'});
  // lower basin shores
  let k=0;for(let i=0;i<2600&&k<165;i++){const a=r()*TAU,d=r.r(106,RC(a)-6),x=cos(a)*d,z=sin(a)*d,y=LH_(x,z);if(y<.25||hypot(x-14,z-292)<15||(z>225&&abs(x-14)<46))continue;k++;on(x,z,r()<.14?r.r(6,15):r.r(1,4.5),r.pick(hues),r()<.35?.1:r.r(.25,.6))}
  // plateau: groves of crystal standing round the roots and along the brink
  for(const[a,d,s,h,g,m]of[[128,62,17,'glass',.5,'cyan'],[136,68,11,'silver',.45,'blue'],[121,70,7,'pink',.5,0],[52,60,18,'glass',.5,'cyan'],[44,66,12,'glass',.5,'violet'],[62,72,7,'pink',.5,0],[160,58,12,'violet',.45,'blue'],[20,64,13,'mixed',.4,'pink'],[355,60,15,'blue',.45,'glass'],[285,62,19,'violet',.45,'mixed'],[232,64,16,'glass',.45,'blue'],[205,58,11,'mixed',.5,'pink'],[90,44,4.5,'pink',.55,'glass'],[75,48,3.4,'cyan',.6,0]])on(cos(a*D2R)*d,sin(a*D2R)*d,s,h,g,{n:8,mix:m||undefined,druse:10,thick:.105});
  k=0;for(let i=0;i<1400&&k<120;i++){const a=r()*TAU,d=PR(a)*sqrt(r.r(.15,.97)),x=cos(a)*d,z=sin(a)*d,y=PH(x,z);if(y<37.9||hypot(x-VIEWP[1][0],z-VIEWP[1][2])<7||hypot(x-VIEWP[2][0],z-VIEWP[2][2])<5)continue;k++;on(x,z,r()<.12?r.r(4,8):r.r(.7,3),r.pick(hues),r()<.3?.1:r.r(.25,.6))}
  // on the cliffs
  for(let i=0;i<70;i++){const a=r()*TAU,R=PR(a)*.985,y=r.r(6,33);cluster(V(cos(a)*R,y,sin(a)*R),V(cos(a),r.r(.1,.8),sin(a)).normalize(),r.r(1.5,6),r.pick(hues),r.r(.15,.55),{n:5})}
  // roots that became crystal
  for(const q of TR.roots){const d=V(cos(q.a),0,sin(q.a));if(q.big){const p=q.p;cluster(V(p.x,p.y-.5,p.z),V(d.x*.8,.8,d.z*.8).normalize(),r.r(4,9),r.pick(['glass','cyan','pink','violet']),.6,{n:6});cluster(V(q.mid.x,q.mid.y+q.r*.6,q.mid.z),V(d.x*.5,1,d.z*.5).normalize(),r.r(1.5,3.6),r.pick(['glass','cyan','pink']),.6,{n:5})}}
  // crystals breaking out of the trunk and limbs
  const tubes=TR.tubes.filter(t=>t.solid&&t.lv<2&&!t.heart);for(let i=0;i<120;i++){const t=r.pick(tubes),j=1+r.i(t.pts.length-2),p=t.pts[j],R=t.rads[j],g=t.pts[j+1].clone().sub(t.pts[j-1]).normalize();let n=V(r.s(1),r.s(1)+.3,r.s(1));const ax=V(p.x,0,p.z);if(p.y<104&&ax.length()<40)n.copy(ax.normalize()).add(V(r.s(.3),r.r(.2,.9),r.s(.3)));n.addScaledVector(g,-n.dot(g)).normalize();n.addScaledVector(g,.5).normalize();cluster(p.clone().addScaledVector(n,R*.8),n,r.r(.9,min(5.5,1.6+R*1.1)),r.pick(['glass','cyan','violet','pink','silver']),r.r(.35,.75),{n:4,druse:3})}
  {const[vx,vy,vz]=VIEWP[2],e=V(vx,vy,vz),a0=atan2(vz,vx);for(let i=0;i<22;i++){const a=a0+r.s(.95),y=r.r(64,98),d=V(cos(a),0,sin(a));let R=50;while(R>6&&treeSD(d.x*R,y,d.z*R)>0)R-=.5;const p=V(d.x*R,y,d.z*R);if(p.distanceTo(e)<9)continue;cluster(p,V(d.x,r.r(.4,1.3),d.z).normalize(),i<7?r.r(3.2,6):r.r(1,2.8),['glass','violet','cyan','pink','silver'][i%5],r.r(.4,.7),{n:6,druse:6})}}
  // violet points and small rose lights at the tips of the boughs
  let c=0;for(const t of TR.tips){if(c++%(isTouch?5:2))continue;const s=r.r(.8,t.lv===3?2.3:1.3);crystal(chunkOf(CCH,t.p.x,t.p.z,64,()=>({hi:new CBag(),lo:new CBag(),any:new CBag()})).any,t.p,t.d.clone().add(V(0,.25,0)),s,s*.17,r()<.68?HUE.violet:r()<.6?HUE.pink:HUE.glass,r.r(.5,.95),c+900,false)}
  /* islands */
  const IS=id=>ISL.find(o=>o.id===id);const place=(o,u,a,s,h,g,q={})=>{const p=o.at(u,a);cluster(p,q.ax?V(...q.ax).normalize():V(r.s(.14),1,r.s(.14)).normalize(),s,h,g,{n:6,druse:4,...q})};
  {const o=IS('amethyst');place(o,.02,0,74,'mixed',.5,{thick:.13,n:10,mix:'violet'});for(let i=0;i<34;i++)place(o,sqrt(r())*.85,r()*TAU,r.r(8,44)*(r()<.3?1:.55),r.pick(['violet','mixed','blue','violet','pink']),r.r(.3,.55),{thick:r.r(.11,.17)})}
  {const o=IS('falls');for(let i=0;i<26;i++)place(o,r()*.62,r()*TAU,r.r(7,26),r.pick(['glass','silver','mixed','pink']),r.r(.3,.55));place(o,.05,1,48,'glass',.5,{thick:.10,n:9,mix:'pink'});place(o,.2,4,34,'mixed',.45,{thick:.1})}
  {const o=IS('needles');for(let i=0;i<70;i++)place(o,sqrt(r())*.92,r()*TAU,r.r(8,30),r.pick(['silver','glass','blue']),r.r(.25,.5),{thick:.055,n:3,druse:0,spread:.05})}
  {const o=IS('temple');for(let i=0;i<16;i++)place(o,r.r(.5,.95),r()*TAU,r.r(2,11),r.pick(hues),r.r(.3,.5))}
  {const o=IS('arch');for(let i=0;i<22;i++)place(o,r.r(.3,.97),r()*TAU,r.r(1.4,6.5),r.pick(hues),r.r(.3,.55))}
  {const o=IS('mirror');for(let i=0;i<24;i++)place(o,r.r(.72,.97),r()*TAU,r.r(5,26),r.pick(['cyan','blue','glass']),r.r(.3,.5))}
  {const o=IS('garden');for(let i=0;i<14;i++)place(o,r()*.9,r()*TAU,r.r(5,16),r.pick(['cyan','pink']),.5)}
  for(const[id,n,s]of[['f1',10,34],['f2',26,70],['f3',18,90],['f4',14,90],['f5',18,64],['f6',16,46],['f7',14,40],['f8',18,70],['f9',12,50]]){const o=IS(id);for(let i=0;i<n;i++)place(o,r()*.8,r()*TAU,s*r.r(.25,1),r.pick(['mixed','violet','silver','blue']),r.r(.25,.45),{n:5,druse:0,thick:r.r(.08,.15)})}
  // crystal roots hanging beneath every island
  for(const o of ISL){if(o.id==='s'){if(r()<.6)cluster(V(o.x,o.y-.4*o.R,o.z),V(r.s(.5),-1,r.s(.5)).normalize(),o.R*1.5,r.pick(hues),.35,{n:4,druse:0,dark:1});continue}const n=o.R>120?16:12;for(let i=0;i<n;i++){const u=sqrt(r())*.72,a=r()*TAU,R=o.Rf(a)*u;cluster(V(o.x+cos(a)*R,o.y-(o.cliff??o.R*.28)-(o.depth??o.R*1.1)*(.12+.28*(1-u)),o.z+sin(a)*R),V(r.s(.25),-1,r.s(.25)).normalize(),o.R*r.r(.12,.42),r.pick(['violet','mixed','blue','glass','pink']),r.r(.25,.5),{n:4,druse:0,dark:1})}}
  for(let i=0;i<50;i++){const a=r()*TAU,R=RC(a)*r.r(.55,.98);cluster(V(cos(a)*R,-46-30*r()-60*(1-R/360),sin(a)*R),V(cos(a)*.3,-1,sin(a)*.3).normalize(),r.r(14,46),r.pick(['violet','mixed','blue','glass']),r.r(.3,.5),{n:5,druse:0,dark:1})}
}
function flushCrystals(){for(const ch of CCH.values()){if(ch.any.count)addMesh(ch.any.geo(),cryMat,1e9,gemScene);if(ch.hi.count){const m=addMesh(ch.hi.geo(),cryMat,1e9,gemScene);if(ch.lo.count){const g=ch.lo.geo(),l=addMesh(g,cryMat,1e9,gemScene);l.visible=false;const e=CULL[CULL.length-2];e.lod=l;CULL.pop();const b=new THREE.Mesh(g,behindMat);b.matrixAutoUpdate=false;loScene.add(b)}}}CCH.clear()}

/* faceted glass: any convex stone, traced plane by plane (the idea of GEM GALLERY). Used for the domes by the water and the shards that drift */
const MAXP=26;
function planesOf(list){const a=[];for(let i=0;i<MAXP;i++){const p=list[i]||[0,-1,0,9];a.push(new THREE.Vector4(...p))}return a}
function polyGeo(pl){const P=[],N=[],E=[];for(let i=0;i<pl.length;i++){const n=V(pl[i][0],pl[i][1],pl[i][2]),d=pl[i][3];const u=V(0,1,0);if(abs(n.y)>.9)u.set(1,0,0);u.cross(n).normalize();const v=n.clone().cross(u);let q=[[9,9],[-9,9],[-9,-9],[9,-9]].map(([a,b])=>n.clone().multiplyScalar(d).addScaledVector(u,a).addScaledVector(v,b));
    for(let j=0;j<pl.length&&q.length;j++){if(j===i)continue;const m=V(pl[j][0],pl[j][1],pl[j][2]),e=pl[j][3],o=[];for(let k=0;k<q.length;k++){const A=q[k],B=q[(k+1)%q.length],a=m.dot(A)-e,b=m.dot(B)-e;if(a<=0)o.push(A);if(a*b<0)o.push(A.clone().lerp(B,a/(a-b)))}q=o}
    if(q.length<3)continue;const c=q.reduce((s,p)=>s.add(p),V()).multiplyScalar(1/q.length);for(let k=0;k<q.length;k++){const A=q[k],B=q[(k+1)%q.length];for(const p of[c,A,B]){P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);E.push(p===c?0:1)}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('aE',new THREE.Float32BufferAttribute(E,1));return g}
const STONES=[];
function stoneMat(pl){const m=mat(`attribute float aE;attribute vec4 iC;varying vec3 vL,vO,vN,vW;varying float vE;varying vec4 vC;varying mat3 vI;
  void main(){mat4 M=modelMatrix*instanceMatrix;vec4 w=M*vec4(position,1.);vW=w.xyz;vI=inverse(mat3(M));vL=position;vN=normal;vO=vI*(cameraPosition-M[3].xyz);vE=aE;vC=iC;gl_Position=projectionMatrix*viewMatrix*w;}`,
  `uniform vec4 uP[${MAXP}];uniform float uCap;uniform sampler2D uBehind;uniform vec2 uRes;uniform float uSee;varying vec3 vL,vO,vN,vW;varying float vE;varying vec4 vC;varying mat3 vI;
  float hit(vec3 o,vec3 d,out vec3 n,out float gap){float a=1e5,b=1e5;n=vec3(0.,1.,0.);for(int i=0;i<${MAXP};i++){float dn=dot(uP[i].xyz,d);if(dn>1e-5){float t=(uP[i].w-dot(uP[i].xyz,o))/dn;if(t>-1e-3){if(t<a){b=a;a=t;n=uP[i].xyz;}else if(t<b)b=t;}}}gap=b-a;return max(a,0.);}
  vec3 E(vec3 d){float a=texture(n3,d*.7+.2).r,b=texture(n3,d*2.1+.5).g;return envS(d)*(.9+1.5*smoothstep(.45,.75,a))+lvol(vW+d*8.)*.35+vec3(.10,.13,.34)*smoothstep(.58,.74,b)*.9;}
  void main(){if(vW.y<uClip)discard;vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;mat3 NM=transpose(vI);vec3 N=normalize(NM*vN);if(dot(N,V)<0.)N=-N;
   float sc=1./max(length(vI[0]),1e-4);vec3 bn=texture(n3,vW*.9).rgb-.5,bn2=texture(n3,vW*4.3).rgb-.5;vec3 Ns=normalize(N+bn*.05+bn2*.018);
   vec3 R=refract(-V,Ns,.66);vec3 ld=vI*R;vec3 n1;float g1;float t1=hit(vL,ld,n1,g1);vec3 w1=normalize(NM*n1);vec3 tint=vC.rgb;
   float ci=clamp(dot(R,w1),0.,1.),kk=1.-2.296*(1.-ci*ci);float F=kk<0.?1.:.04+.96*pow(1.-sqrt(kk),5.);vec3 o1=kk<0.?reflect(R,w1):normalize(refract(R,-w1,1.515));
   vec3 R2=reflect(R,w1),n2;float g2;vec3 p2=vL+ld*t1*.999;float t2=hit(p2,vI*R2,n2,g2);vec3 w2=normalize(NM*n2);
   vec3 K=normalize(vec3(-.5,.62,.6));float tn1=.45+1.3*pow(abs(dot(w1,K)),3.),tn2=.4+1.4*pow(abs(dot(w2,uMoon)),3.);
   vec3 in1=E(o1)*tn1,in2=E(reflect(R2,w2))*tn2;in1/=1.+dot(in1,vec3(.3,.5,.2))*1.1;in2/=1.+dot(in2,vec3(.3,.5,.2))*1.1;
   if(uSee>.5){vec2 uv=gl_FragCoord.xy/uRes;vec2 off=(viewMatrix*vec4(o1+V,0.)).xy*.10*min(1.,9./dist);vec3 bh=vec3(texture2D(uBehind,uv+off*1.05).r,texture2D(uBehind,uv+off).g,texture2D(uBehind,uv+off*.95).b);in1=mix(in1*.55,bh,.80)+in1*.16;}
   vec3 c=mix(in1,in2,clamp(F+.16,0.,.8))*.95+tint*vec3(.030,.040,.085);float th=(t1+t2*.5)*sc;c*=exp(-(1.-tint)*min(th/sc,2.4)*.62);
   float ew=.020+dist*.0009/sc;float ed=smoothstep(ew*2.2,0.,g1)*.8+smoothstep(ew*1.8,0.,g2)*.35;c+=mix(tint,vec3(.72,.78,1.15),.6)*ed*(.12+vC.a*.42);
   float wp=smoothstep(.52,.72,texture(n3,(vL+ld*t1*.45)*.42+vC.rgb).g);c+=tint*wp*(.02+vC.a*.14);
   // healed fractures inside
   for(int i=0;i<2;i++){vec3 pn=normalize(vec3(.3-.7*float(i),.5,.6*float(i)-.35)+vC.brg*.4);vec3 fl=vec3(0.);float dn=dot(ld,pn);if(abs(dn)<1e-3)continue;float s=(.12*float(i)-dot(vL,pn))/dn;if(s<0.||s>t1)continue;vec3 h=vL+ld*s;vec4 z=texture(n3,h*.55+float(i)*.3);float m=smoothstep(.50,.72,z.b)*smoothstep(1.1,.3,length(h));c+=mix(vec3(.72,.80,1.1),.5+.5*cos(6.28*(length(h)*1.2+z.a+vec3(0.,.33,.67))),.30)*m*(.06+vC.a*.25);}
   float nv=max(dot(Ns,V),0.),fr=.045+.955*pow(1.-nv,5.);c=c*(1.-fr)+E(reflect(-V,Ns))*fr*1.25;
   c+=vec3(.8,.85,1.)*(pow(max(dot(Ns,normalize(uMoon+V)),0.),260.)*2.6+pow(max(dot(Ns,normalize(K+V)),0.),200.)*1.4);
   float be=smoothstep(.965,1.,vE);c+=mix(tint,vec3(.75,.8,1.2),.5)*be*(.10+.5*pow(1.-nv,2.));
   float lu=dot(c,vec3(.3,.5,.2));c/=1.+lu*.28+max(lu-.45,0.)*.9;{float m=max(c.r,max(c.g,c.b)),q=uCap+.45*be;c*=min(1.,(q+(m-q)*.16)/max(m,1e-3));};gl_FragColor=vec4(max(c,0.),1.);}`,{uCap:{value:.24},uP:{value:planesOf(pl)},uBehind:{value:null},uRes:{value:new THREE.Vector2(1,1)},uSee:{value:1}});STONES.push(m);return m}
const shards=[];
function buildStones(){const r=RNG(909);
  // domes worn by the lake
  const dome=s=>{const q=RNG(s),L=[];const ring=(n,y,o,d)=>{for(let i=0;i<n;i++){const a=(i+o)/n*TAU+q.s(.22),e=y+q.s(.07),c=sqrt(1-e*e);L.push([cos(a)*c,e,sin(a)*c,d*q.r(.93,1.05)])}};L.push([.05,.997,.05,.86]);ring(5,.80,.2,.94);ring(8,.38,.5,1);ring(8,-.1,.1,1);L.push([0,-1,0,.5]);return L};
  const D=[[9.4,-.25,284.6,2.9,2.5,2.7,.3],[11.4,-.55,287.6,2.5,1.9,2.1,1.9],[20.6,-.5,284.3,2.0,1.3,1.8,3.1],[33,-.3,283,2.4,1.5,2,.9],[-4,-.2,271,3,2.4,3,2]];
  const mk=(pl,list,see)=>{const g=polyGeo(pl),m=new THREE.InstancedMesh(g,stoneMat(pl),list.length),C=new Float32Array(list.length*4);list.forEach((o,i)=>{m.setMatrixAt(i,o.m);C.set(o.c,i*4)});g.setAttribute('iC',new THREE.InstancedBufferAttribute(C,4));m.frustumCulled=false;gemScene.add(m);return m};
  D.forEach((d,i)=>mk(dome(40+i),[{m:new THREE.Matrix4().compose(V(d[0],d[1],d[2]),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,d[6],0)),V(d[3],d[4],d[5])),c:[...[[.74,.80,1],[.80,.84,1],[.66,.82,1],[.78,.68,1],[.72,.74,1]][i],.35]}]).material.uniforms.uCap.value=.95);
  // drifting shards: two cuts
  const shard=s=>{const q=RNG(s),L=[];for(let i=0;i<6;i++){const a=i/6*TAU+q.s(.2);L.push([cos(a),0,sin(a),.30*q.r(.85,1.15)]);for(const t of[1,-1]){const e=q.r(.34,.46);L.push([cos(a)*sqrt(1-e*e),t*e,sin(a)*sqrt(1-e*e),q.r(.40,.47)])}}return L};
  for(const s of[5,6,7]){const list=[];for(let i=0;i<(isTouch?26:46);i++){let x,y,z,k;if(i<7){const a=(r()<.5?-1:1)*r.r(.30,.66),d=r.r(26,70);x=14+sin(a)*d;z=292-cos(a)*d;y=r.r(9,42)*d/60+3;k=r.r(.5,1.25)}else{const a=r()*TAU,d=r.r(70,520);x=cos(a)*d;z=sin(a)*d;y=r.r(18,200);k=r.r(.8,4.2)*(d>250?1.7:1);if(hypot(x,z)<165&&y>60)y=r.r(24,52)}
      const o={p:V(x,y,z),k,ax:V(r.s(1),r.s(1),r.s(1)).normalize(),sp:r.r(.03,.12)*(r()<.5?-1:1),ph:r()*TAU,q0:new THREE.Quaternion().setFromEuler(new THREE.Euler(r.s(.5),r()*6,r.s(.5)))};o.m=new THREE.Matrix4();o.c=[...r.pick([HUE.glass,[.6,.75,1],[.66,.55,1],[.95,.66,.95],[.8,.86,1]]),r.r(.3,.6)];list.push(o)}
    const m=mk(shard(s),list);shards.push({m,list})}}
const _q=new THREE.Quaternion(),_s=V(),_p=V();
function moveShards(t){for(const{m,list}of shards){list.forEach((o,i)=>{_q.setFromAxisAngle(o.ax,o.ph+t*o.sp).multiply(o.q0);_p.copy(o.p);_p.y+=sin(t*.18+o.ph)*.5*o.k;_s.setScalar(o.k*1.5);o.m.compose(_p,_q,_s);m.setMatrixAt(i,o.m)});m.instanceMatrix.needsUpdate=true}}

/* ---------- plants ---------- */
let plantMat;const PB=new Map();class PBag extends Bag{}
const pbag=(x,z)=>chunkOf(PB,x,z,48,()=>new PBag());
function quadStrip(bag,rows,c,sway,ph){/* rows: [left,right,v] */const b=bag.count;for(const[l,rr,v,n]of rows){for(const[p,u]of[[l,-1],[rr,1]]){bag.p.push(p.x,p.y,p.z);bag.n.push(n.x,n.y,n.z);bag.c.push(...c);bag.x.push(sway*v*v,u,v,ph)}}for(let i=0;i<rows.length-1;i++){const a=b+i*2;bag.i.push(a,a+1,a+2,a+1,a+3,a+2)}}
function blade(bag,p,h,w,lean,a,c,ph,N=4){const d=V(cos(a),0,sin(a)),s=V(-sin(a),0,cos(a)),rows=[];for(let i=0;i<=N;i++){const t=i/N,q=p.clone().addScaledVector(d,lean*h*t*t);q.y+=h*t*(1-.25*lean*t);const ww=w*pow(1-t,.8)*.5+.002;rows.push([q.clone().addScaledVector(s,-ww),q.clone().addScaledVector(s,ww),t,V(-d.x*.3,.8,-d.z*.3).normalize()])}quadStrip(bag,rows,c,h*.10,ph)}
/* a glass lily: six recurved petals, drawn in threes, with stamens */
function lily(x,z,h,s,seed,c,gy=groundY){const r=RNG(seed),bag=pbag(x,z),b=V(x,gy(x,z)-.05,z),a0=r()*TAU,ln=r.r(.1,.35),top=b.clone().add(V(cos(a0)*ln*h,h,sin(a0)*ln*h)),ph=r()*9;
  blade(bag,b,h*1.02,.05*s+.02,ln,a0,[.16,.22,.42,.05],ph,5);for(let i=0;i<5;i++)blade(bag,b,h*r.r(.35,.7),.09*s+.03,r.r(.5,1),r()*TAU,[.13,.16,.42,.05],ph,5);
  const n=V(cos(a0)*.5+.1,r.r(.55,1),sin(a0)*.5+.45).normalize(),u=V(0,1,0).cross(n).normalize(),v=n.clone().cross(u);
  for(let k=0;k<6;k++){const a=k/6*TAU+r.s(.07),in_=k%2,o=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a)),sd=n.clone().cross(o),L=s*(in_?.92:1)*r.r(.94,1.06),rows=[],N=7;for(let i=0;i<=N;i++){const t=i/N,out=L*(t*.95),up=L*(.42*t-.62*t*t*t+(in_?.05:0)),w=L*.30*pow(sin(min(1,t*.93+.07)*PI),.72)*(in_?1.12:.92)+.004,q=top.clone().addScaledVector(o,out).addScaledVector(n,up),nn=n.clone().multiplyScalar(.9).addScaledVector(o,-.42+1.5*t*t).normalize(),cup=w*.28;rows.push([q.clone().addScaledVector(sd,-w).addScaledVector(n,cup),q.clone(),t,nn.clone().addScaledVector(sd,.35).normalize(),0]);rows[rows.length-1].q=[q.clone(),q.clone().addScaledVector(sd,w).addScaledVector(n,cup),t,nn.clone().addScaledVector(sd,-.35).normalize()]}
    const C=[...c,.5];const half=(R,f)=>{const bb=bag.count;for(const[l,rr,t,nn]of R){for(const[p,uu]of[[l,f?0:-1],[rr,f?1:0]]){bag.p.push(p.x,p.y,p.z);bag.n.push(nn.x,nn.y,nn.z);bag.c.push(...C);bag.x.push(h*.10,uu,2+t,ph)}}for(let i=0;i<R.length-1;i++){const q=bb+i*2;bag.i.push(q,q+1,q+2,q+1,q+3,q+2)}};half(rows,0);half(rows.map(e=>e.q),1)}
  for(let k=0;k<5;k++){const a=k/5*TAU+.3,o=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a)),q0=top.clone(),rows=[];for(let i=0;i<=3;i++){const t=i/3,q=q0.clone().addScaledVector(n,s*.52*t).addScaledVector(o,s*.20*t*t),w=s*(i===3?.022:.008);rows.push([q.clone().addScaledVector(u,-w),q.clone().addScaledVector(u,w),1,n])}quadStrip(bag,rows,[1,.86,.96,1.1],h*.10,ph)}}
/* shrubs are built of the same glass leaves as the Tree */
const SHR=[];
function shrub(x,z,R,hue,seed,gy=groundY){const r=RNG(seed),y=gy(x,z),vd=min(...VIEWP.map(p=>hypot(x-p[0],z-p[2]))),dn=sstep(110,30,vd)*.84+.16,n=min(900,60+R*R*110)*dn*(isTouch?.5:1)|0;const lobes=[...Array(5+r.i(4))].map(()=>[r.s(.62)*R,r.r(.15,.62)*R,r.s(.62)*R,r.r(.36,.6)*R]);for(let i=0;i<n;i++){const l=r.pick(lobes),t=r()*TAU,e=r.r(-.35,1),c=sqrt(max(0,1-e*e)),k=pow(r(),.33),nx=cos(t)*c,nz=sin(t)*c;SHR.push(x+l[0]+nx*l[3]*k,y+l[1]+e*l[3]*k,z+l[2]+nz*l[3]*k,nx,e+.35,nz,hue,k,R/sqrt(dn))}}
function shrubMesh(){const g0=leafMesh.geometry,g=new THREE.InstancedBufferGeometry();for(const k of['position','normal','aE'])g.setAttribute(k,g0.attributes[k]);const n=SHR.length/9,ip=new Float32Array(n*4),iq=new Float32Array(n*4),id=new Float32Array(n*4),r=RNG(5),Q=new THREE.Quaternion(),M=new THREE.Matrix4(),x=V(),y=V(),z=V();
  const od=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=r.i(i+1);[od[i],od[j]]=[od[j],od[i]]}for(let i=0;i<n;i++){const o=od[i]*9;z.set(SHR[o+3]+r.s(.5),SHR[o+4]+r.s(.5),SHR[o+5]+r.s(.5)).normalize();y.set(r.s(1),r()*.8,r.s(1)).cross(z).normalize();x.copy(y).cross(z);M.makeBasis(x,y,z);Q.setFromRotationMatrix(M);ip.set([SHR[o],SHR[o+1],SHR[o+2],r.r(.15,.29)*pow(SHR[o+8],.55)],i*4);iq.set([Q.x,Q.y,Q.z,Q.w],i*4);id.set([r(),SHR[o+7],SHR[o+6],r()],i*4)}
  g.setAttribute('iP',new THREE.InstancedBufferAttribute(ip,4));g.setAttribute('iQ',new THREE.InstancedBufferAttribute(iq,4));g.setAttribute('iD',new THREE.InstancedBufferAttribute(id,4));g.instanceCount=n;
  const m=mat(leafMat.vertexShader,`varying vec3 vW,vN,vL;varying vec4 vD;void main(){if(vW.y<uClip)discard;vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float k=smoothstep(.25,1.,vD.y);
   vec3 h=vD.z<.33?vec3(.44,.22,.92):vD.z<.66?vec3(.28,.34,.95):vec3(.86,.42,.86);h=mix(h,vec3(.75,.7,1.),vD.w*.25);
   vec3 L=lightAt(vW,N,k)+.35*lightAt(vW,-N,k);vec3 c=h*L*.95*(.35+.65*k);vec3 rf=reflect(-V,N);float fr=.05+.95*pow(1.-max(dot(N,V),0.),5.);c+=envS(rf)*fr*.8*k;
   c+=pow(max(dot(N,normalize(uMoon+V)),0.),40.)*.55*k*shadow(vW+N)*mix(h,vec3(1.),.6);c+=mix(h,vec3(1.),.3)*smoothstep(.72,1.,vL.z)*.07*k;gl_FragColor=vec4(c,1.);}`,{uBig:{value:1}});
  const mm=new THREE.Mesh(g,m);mm.frustumCulled=false;scene.add(mm);shrubM=mm}
let shrubM;
function buildPlants(){const r=RNG(31);
  plantMat=mat(`attribute vec4 aC,aX;uniform float uT;varying vec3 vW,vN;varying vec4 vC,vX;void main(){vec3 p=position;p.x+=sin(uT*.55+aX.w+p.x*.2)*aX.x*.5;p.z+=cos(uT*.47+aX.w*1.7+p.z*.2)*aX.x*.4;vW=p;vN=normal;vC=aC;vX=aX;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  `varying vec3 vW,vN;varying vec4 vC,vX;void main(){if(vW.y<uClip)discard;vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;bool pet=vX.z>1.5;float v=pet?vX.z-2.:vX.z;vec3 L=lightAt(vW,N,1.)+.55*lightAt(vW,-N,1.);
   vec3 c=vC.rgb*L*(pet?.95:.9)*(pet?1.:.25+.75*v);if(pet){float rib=smoothstep(.10,.0,abs(vX.y)),vn=.5+.5*sin(vX.y*(30.-v*12.)+v*3.),cell=texture(n3,vec3(vX.y*.35,v*.9,vX.w)).r;
   float thn=smoothstep(.1,.95,abs(vX.y))*.55+smoothstep(.35,1.,v)*.45;vec3 thr=mix(vec3(.62,.40,.95),vec3(.86,.90,1.12),thn);
   c*=thr*(.52+.34*vn+.40*(cell-.3));c*=mix(.62,1.,smoothstep(.0,.55,v));c=mix(c,c*vec3(1.15,.55,.95),smoothstep(.50,0.,v)*.8);
   vec3 tl=normalize(uTree-vW);c+=vC.rgb*thr*pow(max(dot(-V,tl)*.5+.5,0.),3.)*(.10+.16*thn)*(.5+.5*vn);c+=vC.rgb*vec3(1.,.72,.96)*exp(-v*6.)*.55*vC.a;c+=vC.rgb*(.035+rib*.07)*vC.a*(.6+.4*sin(uT*.4+vX.w));c+=smoothstep(.80,1.,abs(vX.y))*vC.rgb*.10;}else c+=vC.rgb*vC.a*(.4+.6*v);
   float fr=pow(1.-max(dot(N,V),0.),4.);c+=envS(reflect(-V,N))*(.05+.6*fr)+vC.rgb*fr*.16;c+=pow(max(dot(N,normalize(uMoon+V)),0.),60.)*.5*shadow(vW+N*.2);gl_FragColor=vec4(c,1.);}`,{},{side:THREE.DoubleSide});
  const W_=[.62,.66,.80],P_=[.98,.62,.95],B_=[.45,.68,1.1],L_=[.68,.52,1.1];let s=1;
  // the white lilies of the first view
  for(const[x,z,h,q]of[[3.2,281.4,1.75,.62],[4.3,281.9,1.45,.66],[5.0,280.6,1.55,.58],[2.3,282.6,1.95,.58],[3.7,283.2,1.25,.6],[5.9,280.2,1.1,.5],[1.5,281.2,1.6,.6],[6.9,279.0,1.9,.46],[4.9,278.6,1.25,.5],[2.9,279.6,1.1,.52],[.6,283.4,1.5,.6],[1.2,285,1.3,.58]])lily(x,z,h,q,s++,W_);
  for(let i=0;i<170;i++){const x=r.r(-10,10),z=r.r(271,290);if(LH_(x,z)<.5||hypot(x-14,z-292)<6)continue;lily(x,z,r.r(.4,1.1),r.r(.18,.38),s++,r()<.6?W_:r()<.5?L_:P_)}
  const patch=(x,z,R,n,g=groundY,min_=.3,sc=1)=>{const c=r.pick([W_,W_,P_,B_,L_]);for(let i=0;i<n;i++){const a=r()*TAU,d=sqrt(r())*R,X=x+cos(a)*d,Z=z+sin(a)*d;if(g(X,Z)<min_)continue;lily(X,Z,r.r(.5,1.5)*sc,r.r(.22,.5)*sc,s++,r()<.75?c:r.pick([W_,P_,B_]),g)}};
  for(const[x,z,R,n]of[[-30,226,10,34],[-48,221,12,34],[-14,198,9,26],[-5,210,6,18],[-66,232,13,30],[46,252,8,20],[57,262,10,26],[74,206,16,34],[35,277,5,12],[-40,263,12,24],[97,216,16,26],[-112,205,22,34]])patch(x,z,R,n,groundY,.5,1.25);
  for(let i=0;i<34;i++){const a=r()*TAU,d=r.r(36,PR(a)-5);patch(cos(a)*d,sin(a)*d,r.r(3,8),r.i(14)+6,groundY,37.9,1.2)}
  {const[vx,,vz]=VIEWP[1];patch(vx-7,vz-8,6,26,groundY,37.9,1);patch(vx+8,vz-7,5,18,groundY,37.9,1)}
  // turf
  const tuft=(x,z,y0,k)=>{const y=groundY(x,z);if(y<y0)return;const b=pbag(x,z),p=V(x,y-.05,z);for(let j=0;j<3+r.i(4);j++)blade(b,p.clone().add(V(r.s(.18),0,r.s(.18))),r.r(.22,.62)*k,.045*k,r.r(.3,1.1),r()*TAU,r()<.5?[.21,.17,.42,.03]:[.13,.25,.44,.04],r()*9,3)};
  for(let i=0;i<(isTouch?3000:9000);i++){const a=r.r(-1.15,1.1),d=5+pow(r(),1.6)*92;tuft(14+sin(a)*d,292-cos(a)*d,.35,1+d*.012)}
  for(const q of[1,5,7])for(let i=0;i<(isTouch?900:2600);i++){const[vx,,vz]=VIEWP[q],a=r()*TAU,d=1.5+r()*26;tuft(vx+cos(a)*d,vz+sin(a)*d,37.8,r.r(1.1,2.1))}
  for(const q of[1,5,7]){const[vx,,vz]=VIEWP[q];for(let i=0;i<9;i++){const a=r()*TAU,d=r.r(5,17);patch(vx+cos(a)*d,vz+sin(a)*d,r.r(1.2,3),13,groundY,37.85,.85)}}
  // a mat of fine leaves creeping between the stones
  for(const q of[0,1,5,7])for(let i=0;i<(isTouch?300:1500);i++){const[vx,,vz]=VIEWP[q],a=r()*TAU,d=1.4+pow(r(),.8)*(q?15:20),x=vx+cos(a)*d,z=vz+sin(a)*d;if(noise(x*.28+9,z*.28,1)<r.r(-.1,.3)||(q?groundY(x,z)<37.6:LH_(x,z)<.25))continue;const p=V(x,groundY(x,z)-.01,z),h=r.r(.05,.15),n=3+r.i(3),C=r()<.5?[.16,.24,.46,.02]:[.27,.17,.44,.02];for(let j=0;j<n;j++)blade(pbag(x,z),p,h*r.r(.7,1.2),h*r.r(.35,.6),r.r(.5,1.1),r()*TAU,C,r()*9,2)}
  {const[vx,,vz]=VIEWP[5],h=.811;for(const[o,d,R,n]of[[.50,7.5,1.5,13],[-.42,9,2,16],[.12,13,2.6,18],[-.62,6,1.2,9],[.72,11,2,14],[-.15,17,3,16]]){const x=vx-sin(h-o)*d,z=vz-cos(h-o)*d,x2=vx+sin(h-o)*d;patch(x,z,R,n,groundY,37.4,.9);patch(x2,z,R,n,groundY,37.4,.9)}}
  // shrubs
  s=7000;const sh=(x,z,R,h,g)=>shrub(x,z,R,h,s++,g);
  for(const[x,z,R,h]of[[-14.5,266,4.6,.1],[-10,270,3.2,.1],[-19,270,4.5,.1],[-7,274,2.2,.4],[-28,268,4,.1],[-34,258,3.6,.4],[-44,226,3.4,.1],[-37,222,2.6,.8],[-58,231,4,.1],[-22,198,2.6,.1],[-12,197,2.2,.8],[-3,209,2,.1],[46,246,2.6,.1],[62,263,5,.1],[55,270,4,.4],[50,257,2.5,.1],[66,256,4.6,.8],[70,205,3.6,.1],[80,207,4.4,.4],[88,212,4,.1],[39,272,2,.1],[33,291,2.3,.1],[72,270,5,.1]])sh(x,z,R,h);
  for(let i=0;i<3000&&s<7180;i++){const a=r()*TAU,d=r.r(104,345),x=cos(a)*d,z=sin(a)*d;if(LH_(x,z)<.6||hypot(x-14,z-292)<26)continue;sh(x,z,r.r(1.6,5),r.pick([.1,.1,.4,.8]))}
  for(let i=0;i<1500&&s<7290;i++){const a=r()*TAU,d=r.r(40,PR(a)-3),x=cos(a)*d,z=sin(a)*d;if(PH(x,z)<38.1||[1,2,5,6,7].some(q=>hypot(x-VIEWP[q][0],z-VIEWP[q][2])<15))continue;sh(x,z,r.r(1.2,4),r.pick([.1,.1,.4,.8]))}
  for(const id of['temple','arch','garden','falls','mirror']){const o=ISL.find(q=>q.id===id),g=(x,z)=>{const a=atan2(z-o.z,x-o.x),R=o.Rf(a);return o.y+o.topF(x,z,min(1,hypot(x-o.x,z-o.z)/R),a)};for(let i=0;i<(id==='garden'?44:20);i++){const a=r()*TAU,d=o.Rf(a)*sqrt(r.r(.1,.92));sh(o.x+cos(a)*d,o.z+sin(a)*d,r.r(2,6)*(o.R>60?1.6:1),r.pick([.1,.4,.8]),g)}
    if(id==='garden')for(let i=0;i<60;i++){const a=r()*TAU,d=o.Rf(a)*sqrt(r())*.9,k=r.r(6,18);lily(o.x+cos(a)*d,o.z+sin(a)*d,k,k*.42,s++,r.pick([B_,P_,W_,L_]),g)}}
}
/* stones, pebbles and broken rock: nothing should meet the ground with a bare line */
function buildRocks(){const r=RNG(404),base=mergeIco(3),P=[],C=[],I=[];const put=(x,y,z,s,sd)=>{const b=P.length/3,sx=r.r(.8,1.5),sy=r.r(.45,.9),sz=r.r(.8,1.4),ry=r()*TAU,c=cos(ry),q=sin(ry);for(const v of base.v){const k=1+.55*fbm(v[0]*1.3+sd,v[1]*1.3,v[2]*1.3+sd,3);let f=1;for(let i=0;i<5;i++){const a=i*2.4+sd,e=sin(i*1.7+sd),h=sqrt(1-e*e),d=v[0]*cos(a)*h+v[1]*e+v[2]*sin(a)*h;if(d>.62)f=min(f,.62/d)}const X=v[0]*k*f*sx*s,Y=v[1]*k*f*sy*s,Z=v[2]*k*f*sz*s;P.push(x+X*c-Z*q,y+Y,z+X*q+Z*c);C.push(.06,.055,.34,clamp(.62+.45*v[1],.2,1))}for(const i of base.i)I.push(b+i)};
  const at=(x,z,s,lo=-1.2)=>{const y=groundY(x,z);if(y>lo)put(x,y-s*.12,z,s,r()*90)};
  for(let i=0,n=0;i<4000&&n<(isTouch?150:300);i++){const a=r.r(-1.3,1.25),d=5+pow(r(),1.5)*80,x=14+sin(a)*d,z=292-cos(a)*d,y=LH_(x,z);if(y<-.9||(y>1.1&&r()<.72))continue;n++;at(x,z,r()<.14?r.r(.6,1.5)*(1+d*.01):r.r(.10,.5)*(1+d*.014))}
  for(const q of[1,5,7])for(let i=0;i<(isTouch?90:240);i++){const[vx,,vz]=VIEWP[q],a=r()*TAU,d=2.2+r()*24;const x=vx+cos(a)*d,z=vz+sin(a)*d;if(groundY(x,z)>37.3)at(x,z,r()<.12?r.r(.6,1.5):r.r(.10,.45),37)}
  // gravel, thick in the hollows and thin on the crowns of the ground
  {const g1=mergeIco(1),pb=(x,z,s)=>{const y=groundY(x,z),b=P.length/3,ry=r()*TAU,c=cos(ry),q=sin(ry),sx=r.r(.7,1.5),sy=r.r(.4,.8),k0=r()*50,sd0=r.r(.36,.72);for(const v of g1.v){const k=1+.5*noise(v[0]*1.6+k0,v[1]*1.6,v[2]*1.6),X=v[0]*k*sx*s,Z=v[2]*k*s;P.push(x+X*c-Z*q,y+v[1]*k*sy*s+s*.12,z+X*q+Z*c);C.push(.06,.055,sd0,clamp(.95+.3*v[1],.5,1))}for(const i of g1.i)I.push(b+i)};
   for(const q of[0,1,5,7]){const[vx,,vz]=VIEWP[q],N=isTouch?260:900;for(let i=0,n=0;i<N*5&&n<N;i++){const a=r()*TAU,d=1.6+pow(r(),1.3)*(q?17:26),x=vx+cos(a)*d,z=vz+sin(a)*d;if(noise(x*.35,z*.35,3)<r.r(-.25,.35)||(q?groundY(x,z)<37.4:LH_(x,z)<-.5))continue;n++;pb(x,z,r.r(.018,.075)*(1+d*.05))}}}
  for(let i=0;i<150;i++){const a=r()*TAU,d=PR(a)+r.r(-1,9);put(cos(a)*d,r.r(-1.4,.6),sin(a)*d,r.r(1.2,4.2),r()*90)}
  addMesh(landGeo(P,C,I),landMat)}
function mergeIco(n){const g=new THREE.IcosahedronGeometry(1,n),p=g.attributes.position,m=new Map(),v=[],i=[];for(let k=0;k<p.count;k++){const a=[p.getX(k),p.getY(k),p.getZ(k)],q=a.map(x=>Math.round(x*1e3)).join();let j=m.get(q);if(j===undefined){j=v.length;m.set(q,j);v.push(a)}i.push(j)}return{v,i}}
function flushPlants(){for(const b of PB.values())if(b.count)addMesh(b.geo(),plantMat,1e9);PB.clear();shrubMesh()}

/* ---------- ruins of pale stone ---------- */
function buildRuins(){const P=[],N=[],C=[],I=[];const r=RNG(64);const M=[.60,.56,.86];
  const add=(g,m)=>{g=g.index?g:g;const b=P.length/3,p=g.attributes.position,n=g.attributes.normal,nm=new THREE.Matrix3().getNormalMatrix(m),v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);P.push(v.x,v.y,v.z);v.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();N.push(v.x,v.y,v.z);C.push(...M,3)}const ix=g.index;for(let i=0;i<ix.count;i++)I.push(b+ix.getX(i))};
  const mx=(x,y,z,ry=0,sx=1,sy=1,sz=1,rz=0)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,ry,rz)),V(sx,sy,sz));
  const lathe=new THREE.LatheGeometry([[0,0],[.82,0],[.82,.05],[.70,.07],[.74,.10],[.52,.13],[.47,.5],[.42,.86],[.5,.89],[.72,.95],[.74,1],[0,1]].map(a=>new THREE.Vector2(...a)),16);
  {// flutes
    const p=lathe.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);if(y>.12&&y<.87){const a=atan2(p.getZ(i),p.getX(i)),k=1+.05*cos(a*16);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}}lathe.computeVertexNormals()}
  const box=new THREE.BoxGeometry(1,1,1,3,2,2);
  const col_=(x,y,z,h,R)=>add(lathe,mx(x,y,z,r()*3,R*2,h,R*2));
  const arch=(x,y,z,ry,w,h,d)=>{const s=new THREE.Shape(),R=w*.5;s.moveTo(-R*1.24,0);s.lineTo(-R*1.24,R*1.30);s.lineTo(R*1.24,R*1.30);s.lineTo(R*1.24,0);s.lineTo(R,0);s.absarc(0,0,R,0,PI,false);s.lineTo(-R*1.24,0);const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelThickness:d*.06,bevelSize:d*.06,bevelSegments:1,curveSegments:16});g.setIndex([...Array(g.attributes.position.count).keys()]);add(g,mx(x,y+h,z,ry).multiply(new THREE.Matrix4().makeTranslation(0,0,-d/2)))};
  /* an arcade along a line; some bays have fallen */
  const arcade=(x0,z0,x1,z1,y,n,h,o={})=>{const L=hypot(x1-x0,z1-z0),ry=-atan2(z1-z0,x1-x0),b=L/n,R=b*.095;for(let i=0;i<=n;i++){const t=i/n,x=mix(x0,x1,t),z=mix(z0,z1,t);const g=o.g?o.g(x,z):y;const br=(o.broken||[]).includes(i);const H=y+h-g;col_(x,g-.3,z,br?H*r.r(.35,.7):H+.3,R);if(!br&&i<n&&!(o.broken||[]).includes(i+1))arch(mix(x0,x1,t+.5/n),y+h-.02,mix(z0,z1,t+.5/n),ry,b-R*2.6,0,R*2.4)}
    const top=y+h+(b-R*2.6)*.65;for(let i=0;i<n;i++){if((o.broken||[]).includes(i)||(o.broken||[]).includes(i+1))continue;const t=(i+.5)/n;add(box,mx(mix(x0,x1,t),top+b*.045,mix(z0,z1,t),ry,b*1.02,b*.09,R*3.4));add(box,mx(mix(x0,x1,t),top+b*.105,mix(z0,z1,t),ry,b*1.02,b*.035,R*4.2))}};
  const temple=(x,y,z,ry,w,d,h,nx,nz)=>{const c=cos(ry),s=sin(ry),W=(a,b)=>[x+a*c+b*s,z-a*s+b*c];for(let i=0;i<3;i++)add(box,mx(x,y+h*.04*i,z,ry,w*(1.16-.05*i),h*.05,d*(1.16-.05*i)));const R=h*.055;for(let i=0;i<nx;i++)for(const k of[-.5,.5]){const[a,b]=W((i/(nx-1)-.5)*w,k*d);col_(a,y+h*.12,b,h*.72,R)}for(let j=1;j<nz-1;j++)for(const k of[-.5,.5]){const[a,b]=W(k*w,(j/(nz-1)-.5)*d);col_(a,y+h*.12,b,h*.72,R)}
    add(box,mx(x,y+h*.88,z,ry,w*1.08,h*.08,d*1.08));add(box,mx(x,y+h*.94,z,ry,w*1.15,h*.035,d*1.15));const q=new THREE.Shape();q.moveTo(-.57,0);q.lineTo(.57,0);q.lineTo(0,.24);const g=new THREE.ExtrudeGeometry(q,{depth:1.1,bevelEnabled:false});g.setIndex([...Array(g.attributes.position.count).keys()]);add(g,mx(x,y+h*.955,z,ry,w,h*.95,d).multiply(new THREE.Matrix4().makeTranslation(0,0,-.55)))};
  const tower=(x,y,z,h,R)=>{const g=new THREE.CylinderGeometry(R*.86,R,h*.72,12,4),c=new THREE.ConeGeometry(R*1.05,h*.42,12,3),k=new THREE.CylinderGeometry(R*1.12,R*.95,h*.05,12);add(g,mx(x,y+h*.36,z));add(k,mx(x,y+h*.74,z));add(c,mx(x,y+h*.97,z))};
  /* a drowned city's keep: stepped walls, buttresses, towers in tiers, each crowned with a spire */
  const spire=(x,y,z,h,R)=>{const n=8,cy=(a,b,hh,yy,s=n)=>add(new THREE.CylinderGeometry(a,b,hh,s,1),mx(x,yy+hh/2,z,ph));const ph=r()*3;let yy=y,w=R;const k=2+r.i(2);for(let i=0;i<k;i++){const hh=h*.62/k*(1.2-.25*i);cy(w*.90,w,hh,yy);cy(w*1.10,w*.92,h*.018,yy+hh);cy(w*1.02,w*1.10,h*.014,yy+hh+h*.018);for(let j=0;j<8;j++){const a=ph+j/8*TAU;add(box,mx(x+sin(a)*w*.93,yy+hh*.5,z+cos(a)*w*.93,a,w*.13,hh,w*.16))}yy+=hh+h*.03;w*=.74}cy(.02,w*1.06,h*.36,yy);cy(w*.05,w*.05,h*.05,yy+h*.355,5)};
  const keep=(o,u,a,S,nn)=>{const p=o.at(u,a),W=(b,c)=>{const x=p.x+cos(b)*c,z=p.z+sin(b)*c,t=atan2(z-o.z,x-o.x);return[x,o.y+o.topF(x,z,min(1,hypot(x-o.x,z-o.z)/o.Rf(t)),t)-S*.03,z]};spire(...W(0,0),S,S*.085);for(let i=0;i<nn;i++){const b=i*2.4+r.s(.3),d=S*(.10+.055*sqrt(i)*1.5);spire(...W(b,d),S*r.r(.34,.72)*(1-i/nn*.35),S*r.r(.038,.062))}for(let i=0;i<5;i++){const b=i/5*TAU,q=W(b,S*.2),q2=W(b+TAU/5,S*.2);const L=hypot(q2[0]-q[0],q2[2]-q[2]);add(box,mx((q[0]+q2[0])/2,min(q[1],q2[1])+S*.05,(q[2]+q2[2])/2,-atan2(q2[2]-q[2],q2[0]-q[0]),L,S*.15,S*.022))}};
  for(const[id,u,a,S,nn]of[['needles',.25,1.2,62,7],['garden',.2,2,44,5],['f1',.25,1.4,70,7],['f2',.35,1.0,110,9],['f3',.1,1.5,120,9],['f4',.3,1.2,150,9],['f5',.2,1.4,120,9],['f6',.3,0,60,6],['f7',.3,3.6,64,6],['f8',.3,4.6,90,7],['f9',.2,3,76,6],['mirror',.62,2.4,46,6]]){const o=ISL.find(q=>q.id===id);if(o)keep(o,u,a,S,isTouch?nn>>1:nn)}
  // plateau: colonnades either side of the Tree
  const pg=(a,d)=>[cos(a*D2R)*d,sin(a*D2R)*d];{let[a,b]=pg(52,88),[c,d]=pg(14,86);arcade(a,b,c,d,37.5,6,7.6,{g:(x,z)=>min(PH(x,z),38.2),broken:[4]})}
  {let[a,b]=pg(141,88),[c,d]=pg(170,84);arcade(a,b,c,d,37.6,4,6.5,{g:(x,z)=>min(PH(x,z),38.5),broken:[3]});tower(...(([x,z])=>[x,37,z])(pg(133,86)),13,2.6);tower(...(([x,z])=>[x,37,z])(pg(56,87)),17,2.7)}
  {let[a,b]=pg(222,86),[c,d]=pg(250,84);arcade(a,b,c,d,37.6,5,8,{g:(x,z)=>min(PH(x,z),38.5)})}
  // the right-hand pillar: great arches
  {const o=ISL.find(q=>q.id==='arch'),g=(x,z)=>{const a=atan2(z-o.z,x-o.x);return o.y+o.topF(x,z,min(1,hypot(x-o.x,z-o.z)/o.Rf(a)),a)};arcade(118,150,168,112,o.y+1,5,13,{g,broken:[]});arcade(150,158,178,142,o.y+1,3,9,{g,broken:[2]});temple(168,g(168,132)+.3,132,.5,16,12,11,5,4)}
  {const o=ISL.find(q=>q.id==='temple'),p=o.at(.42,40*D2R);temple(p.x,o.y+1,p.z,-.55,30,15,13,7,4);arcade(p.x-30,p.z+2,p.x-15,p.z+14,o.y+1,3,7,{broken:[1]})}
  {const o=ISL.find(q=>q.id==='amethyst');for(let i=0;i<9;i++){const q=o.at(r.r(.3,.9),r()*TAU);tower(q.x,q.y-1,q.z,r.r(12,30),r.r(2,4))}const a=o.at(.9,-.1),b=o.at(.98,.5);arcade(a.x,a.z,b.x,b.z,o.y+3,6,10,{g:()=>o.y-6})}
  {const o=ISL.find(q=>q.id==='f5');for(let i=0;i<8;i++){const q=o.at(r.r(.2,.8),r()*TAU);tower(q.x,q.y-2,q.z,r.r(24,60),r.r(4,7))}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('aC',new THREE.Float32BufferAttribute(C,4));g.setIndex(I);addMesh(g,landMat);
  // crystal arches: natural bridges of fused stone across the basin
  for(const[x,z,ry,R,h]of[[-126,196,.5,17,19],[226,70,1.3,24,30],[-236,-40,1.4,26,30],[90,-226,.2,26,34],[40,-70,.3,9,11]]){const q=[],n=20,s=V(cos(ry),0,-sin(ry)),b=groundY(x,z)-3;for(let i=0;i<=n;i++){const a=i/n*PI;q.push(V(x,b,z).addScaledVector(s,cos(a)*R).add(V(0,sin(a)*h,0)))}
    const P2=[],C2=[],I2=[],m=14,sd=x*.3;for(let i=0;i<=n;i++){const d=q[min(n,i+1)].clone().sub(q[max(0,i-1)]).normalize(),u=V(-s.z,0,s.x),v=d.clone().cross(u);for(let j=0;j<m;j++){const a=j/m*TAU,rr=R*(.15+.13*abs(cos(i/n*PI))**3)*(1+.55*fbm(i*.35+sd,cos(a)*1.1,sin(a)*1.1+sd));const p=q[i].clone().addScaledVector(u,cos(a)*rr*1.3).addScaledVector(v,sin(a)*rr);P2.push(p.x,p.y,p.z);C2.push(...ROCKC,.9)}}for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*m+j,c=i*m+(j+1)%m;I2.push(a,c,a+m,c,c+m,a+m)}addMesh(landGeo(P2,C2,I2),landMat);
    for(let i=2;i<n-1;i+=2){const p=q[i];cluster(p.clone(),V(s.x*cos(i/n*PI),.9,s.z*cos(i/n*PI)).normalize(),R*r.r(.18,.42),r.pick(['glass','cyan','violet','pink','silver']),.5,{n:5,druse:3})}}
}
