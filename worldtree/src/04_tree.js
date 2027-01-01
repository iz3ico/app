/* ===================== the World Tree : strands of wood and glass that run from root tip to limb ===================== */
const TR={segs:[],tubes:[],leaf:[],tips:[],roots:[],grid:new Map()};
const TG=10,gk=(i,j,k)=>(i+200)*160000+(j+200)*400+(k+200);
function regSeg(a,b,ra,rb){const s={a,b,ra,rb},R=max(ra,rb)+6;for(let i=floor((min(a.x,b.x)-R)/TG);i<=floor((max(a.x,b.x)+R)/TG);i++)for(let j=floor((min(a.y,b.y)-R)/TG);j<=floor((max(a.y,b.y)+R)/TG);j++)for(let k=floor((min(a.z,b.z)-R)/TG);k<=floor((max(a.z,b.z)+R)/TG);k++){const q=gk(i,j,k);let c=TR.grid.get(q);if(!c)TR.grid.set(q,c=[]);c.push(s)}}
/* smooth union of every strand near a point, so that crossings melt together like living wood */
function treeSD(x,y,z){const c=TR.grid.get(gk(floor(x/TG),floor(y/TG),floor(z/TG)));if(!c)return 9;let d=9;for(const s of c){const ax=x-s.a.x,ay=y-s.a.y,az=z-s.a.z,bx=s.b.x-s.a.x,by=s.b.y-s.a.y,bz=s.b.z-s.a.z,t=clamp((ax*bx+ay*by+az*bz)/(bx*bx+by*by+bz*bz+1e-6)),e=sqrt((ax-bx*t)**2+(ay-by*t)**2+(az-bz*t)**2)-(s.ra+(s.rb-s.ra)*t),k=min(2.6,.3+(s.ra+s.rb)*.28);const h=max(k-abs(d-e),0)/k;d=min(d,e)-h*h*k*.25}return d}
function tube(pts,rads,o={}){TR.tubes.push({pts,rads,...o});if(o.solid)for(let i=1;i<pts.length;i++)regSeg(pts[i-1],pts[i],rads[i-1],rads[i])}
function growTree(){const r=RNG(2027),base=PH(0,0);
  const axis=y=>V(7*sin((y-56)*.030)-2,y,4*sin((y-50)*.024));
  const trunkR=y=>10.2+25*pow(clamp((97-y)/41),1.75)+3.2*sstep(98,122,y);
  // limbs: where the great arms reach (shaped after the painting, never mirrored)
  const LIMB=[[-138,146,24,1.05],[-76,119,46,.72],[-94,182,-30,.95],[-42,199,28,.85],[6,222,-14,.9],[60,204,34,.85],[106,188,-26,.95],[152,149,14,1.05],[102,116,48,.74],[-34,160,104,.85],[52,150,112,.8],[-66,166,-104,.9],[70,162,-106,.9],[-8,136,-138,.8],[-118,128,-70,.75],[128,140,-82,.75]];
  const fork=LIMB.map((L,i)=>{const d=V(L[0],0,L[2]).normalize(),y=100+((i*7)%5)*4.2+(L[1]-110)*.08;return axis(y).addScaledVector(d,5)});
  const mkLimb=(L,i,thin=1)=>{const a=fork[i],e=V(L[0],L[1],L[2]),dir=V(L[0],0,L[2]),len=a.distanceTo(e);const c1=a.clone().addScaledVector(dir.clone().normalize(),len*.16).add(V(0,len*.30,0)),c2=a.clone().lerp(e,.62).add(V(r.s(12),L[1]>170?-6:12+r.s(6),r.s(12)));
    const cv=new THREE.CubicBezierCurve3(a,c1,c2,e),P=[],R=[],n=34;for(let k=0;k<=n;k++){const t=k/n,p=cv.getPoint(t),w=sstep(0,.18,t);p.x+=noise(t*4.2,i*9.1,1)*9*w+noise(t*11,i*5.1,1)*2.4*w;p.y+=noise(t*4.6,i*7.7,5)*8*w+noise(t*12,i*3.3,7)*2*w;p.z+=noise(t*4.2,i*4.3,9)*9*w;P.push(p);R.push(L[3]*thin*(5.1*pow(1-t,.9)+.75))}
    tube(P,R,{solid:1,lv:1,sides:14});return{P,R,i,len}};
  const limbs=LIMB.map((L,i)=>mkLimb(L,i));
  // strands: root tip -> trunk -> along a limb
  const NS=19;for(let i=0;i<NS;i++){const ph=i/NS*TAU+r.s(.10),L=limbs[(i*5+2)%limbs.length],P=[],R=[];const tw=.020+r.s(.004),sr=r.r(.8,1.2);
    const big=i%3===0,len=abs(((ph-.5+2.72+PI*3)%TAU)-PI)<.45?24:big?r.r(50,84):r.r(20,46),K=big?26:16;
    const side=r.s(.6);
    for(let k=K;k>=1;k--){const t=k/K,rad=34+len*t,a=ph-.5+side*t*t+noise(t*3.1,i*3.7,2)*.5*t,x=cos(a)*rad,z=sin(a)*rad;const sink=big?sin(t*6.5+i)*2.6+2.2*(1-t):0,rr=(big?5.4:3.6)*sr*pow(1-t,.62)+.28;let g=PH(x,z);const R0=PR(atan2(z,x));if(rad>R0-3)g=min(g,37-(rad-R0+3)*1.3);P.push(V(x,g+rr*.25+sink*(1-t*.3)-t*1.2,z));R.push(rr)}
    for(let y=base+1;y<100;y+=2.3){const f=(y-base)/(100-base),a=ph-.5*pow(1-min(1,f*3),2)+(y-56)*tw,c=axis(y),rr=trunkR(y)*(.94+.06*sin(i*2.4)),q=c.add(V(cos(a)*rr,0,sin(a)*rr));q.y+=(1-f)*(1-f)*sin(i*1.7)*1.5;if(y<base+3)q.y=max(q.y,base-1);P.push(q);R.push(mix(big?6.2:4.3,3.5,pow(f,.7))*sr*(1+.10*noise(y*.1,i,0)))}
    // over the fork and out along the limb, winding round it
    const LP=L.P,LR=L.R,m=r.i(9)+12;for(let k=2;k<m;k++){const t=k/m,p=LP[k].clone(),d=LP[k+1].clone().sub(LP[k-1]).normalize(),u=V(0,1,0).cross(d).normalize(),v=d.clone().cross(u),a=i*2.3+k*.24,o=LR[k]*.82;p.addScaledVector(u,cos(a)*o).addScaledVector(v,sin(a)*o);P.push(p);R.push(mix(3.0,.55,t)*sr)}
    const cv=new THREE.CatmullRomCurve3(P,false,'centripetal'),N=P.length*2|0,Q=[],RR=[];for(let k=0;k<=N;k++){const t=k/N,ix=t*(P.length-1),j=min(P.length-2,floor(ix));Q.push(cv.getPoint(t));RR.push(mix(R[j],R[j+1],ix-j))}
    tube(Q,RR,{solid:1,lv:0,sides:13,root:K*2});TR.roots.push({p:P[0].clone(),big,a:ph,mid:P[K>>1].clone(),r:R[K>>1]})}
  // inner heartwood so that no gap looks hollow
  {const P=[],R=[];for(let y=base-4;y<112;y+=3){P.push(axis(y));R.push(trunkR(y)*.84)}tube(P,R,{lv:0,sides:26,heart:1})}
  // lighter boughs that close the dome of the crown
  for(const L of[[-62,206,-4,.72],[32,221,-34,.66],[92,201,10,.74],[-118,168,-6,.74],[136,172,4,.74],[-20,211,-52,.66],[58,186,-78,.7]]){const i=LIMB.length;LIMB.push(L);const d=V(L[0],0,L[2]).normalize();fork.push(axis(112+(i%3)*4).addScaledVector(d,3));limbs.push(mkLimb(L,i,.72))}
  /* branches: each order leans outward and up, then levels into shelves of foliage */
  const branch=(p,d,len,rad,lv,sd)=>{const n=lv===2?12:lv===3?7:4,P=[p.clone()],R=[rad],st=len/n;const q=p.clone(),dir=d.clone();
    for(let k=1;k<=n;k++){const t=k/n;dir.x+=noise(q.x*.06,q.y*.06,sd)*.42;dir.y+=noise(q.y*.06,q.z*.06,sd+9)*.34+(lv===2?.045-.10*max(0,dir.y-.2):.02-.16*dir.y);dir.z+=noise(q.z*.06,q.x*.06,sd+5)*.42;dir.normalize();q.addScaledVector(dir,st);P.push(q.clone());R.push(rad*pow(1-t,.8)+(lv===4?.035:.09))}
    tube(P,R,{solid:lv===2,lv,sides:lv===2?8:lv===3?5:3});
    const at=t=>{const x=t*n,j=min(n-1,floor(x));return[P[j].clone().lerp(P[j+1],x-j),P[j+1].clone().sub(P[j]).normalize(),mix(R[j],R[j+1],x-j)]};
    if(lv<4){const m=lv===2?8+r.i(3):5+r.i(2);let roll=r()*TAU;for(let i=0;i<m;i++){const t=mix(lv===2?.20:.16,1,(i+.6*r())/m),[a,g,rr]=at(min(.995,t));roll+=2.4+r.s(.5);const u=V(0,1,0).cross(g);if(u.lengthSq()<.01)u.set(1,0,0);u.normalize();const v=g.clone().cross(u);const s=cos(roll),c2=sin(roll)*.62+.12;const nd=g.clone().multiplyScalar(r.r(.55,1.0)).addScaledVector(u,s*r.r(.7,1.1)).addScaledVector(v,c2).normalize();branch(a,nd,len*(lv===2?r.r(.34,.56):r.r(.38,.62))*(1.15-.5*t),max(.06,rr*.62),lv+1,r()*99)}}
    if(lv>=3){const m=lv===4?44:20;for(let i=0;i<m;i++){const[a,g]=at(mix(lv===4?.05:.4,1,i/(m-1||1)));const lx=a.x+r.s(.9),ly=a.y+r.s(.8),lz=a.z+r.s(.9),ex=hypot(lx/150,(ly-128)/88,lz/135),nn=noise(lx*.045,ly*.075,lz*.045);if((lz<25||abs(lx)>85||ly>178||r()<.40)&&r()<sstep(.46,.78,ex+nn*.40)*sstep(-.44,-.14,nn))TR.leaf.push(lx,ly,lz,g.x,g.y,g.z)}}
    if(lv===3||(lv===4&&r()<.05))TR.tips.push({p:P[n],d:dir.clone(),lv})};
  for(const L of limbs){const n=L.P.length-1,m=11+r.i(3);let roll=r()*TAU;for(let i=0;i<m;i++){const t=mix(.30,1,(i+r()*.6)/m),j=min(n-1,floor(t*n)),p=L.P[j],g=L.P[j+1].clone().sub(L.P[j]).normalize();roll+=2.4+r.s(.5);const u=V(0,1,0).cross(g).normalize(),v=g.clone().cross(u),s=cos(roll),c2=sin(roll)*.7+.30;
      branch(p,g.clone().multiplyScalar(.8).addScaledVector(u,s).addScaledVector(v,c2).normalize(),L.len*r.r(.26,.42)*(1.2-.5*t),max(.5,L.R[j]*.55),2,r()*99)}
    branch(L.P[n],L.P[n].clone().sub(L.P[n-2]).normalize(),L.len*.26,L.R[n],2,r()*99)}
}
let treeMat,leafMat,leafMesh,leafShadowMat;
function treeGeometry(){const P=[],N=[],A=[],O=[],I=[];const q=V(),n=V(),T=V(),e1=V(),e2=V(),t0=V();
  for(const tb of TR.tubes){if(tb.lv===4&&isTouch)continue;const{pts,rads,sides}=tb,b0=P.length/3,m=pts.length;let along=0;const sd=(b0*.37)%17;T.copy(pts[1]).sub(pts[0]).normalize();e1.set(0,1,0);if(abs(T.y)>.9)e1.set(1,0,0);e1.addScaledVector(T,-e1.dot(T)).normalize();
    for(let i=0;i<m;i++){t0.copy(pts[min(m-1,i+1)]).sub(pts[max(0,i-1)]).normalize();e1.addScaledVector(t0,-e1.dot(t0)).normalize();e2.copy(t0).cross(e1);if(i)along+=pts[i].distanceTo(pts[i-1]);const R=rads[i];
      for(let k=0;k<=sides;k++){const a=k/sides*TAU,c=cos(a),s=sin(a);n.copy(e1).multiplyScalar(c).addScaledVector(e2,s);const knob=tb.solid?1+.13*noise(along*.10+sd,c*1.3,s*1.3+sd)+.07*noise(along*.33,c*2.6+sd,s*2.6):1;q.copy(pts[i]).addScaledVector(n,R*knob);let ao=1;
        if(tb.solid&&tb.lv<2){ // settle onto the melted surface
          for(let z=0;z<2;z++){const d=treeSD(q.x,q.y,q.z),e=.25;if(d<-.75)break;const gx=treeSD(q.x+e,q.y,q.z)-d,gy=treeSD(q.x,q.y+e,q.z)-d,gz=treeSD(q.x,q.y,q.z+e)-d,l=hypot(gx,gy,gz);if(l<1e-4)break;n.set(gx/l,gy/l,gz/l);if(d<0)q.addScaledVector(n,-d*.9+(z?(TR.tubes.indexOf(tb)%9)*.03:0))}
          q.addScaledVector(n,((ridged(q.x*.16,q.y*.05,q.z*.16,2)-.5)*.9+(ridged(along*.05+sd,c*1.5+sd,s*1.5,2)-.5)*1.5)*min(1,R*.3));
          const o1=treeSD(q.x+n.x*1.6,q.y+n.y*1.6,q.z+n.z*1.6)/1.6,o2=treeSD(q.x+n.x*4.4,q.y+n.y*4.4,q.z+n.z*4.4)/4.4;ao=clamp(.15+.45*o1+.5*o2,.08,1)}
        P.push(q.x,q.y,q.z);N.push(n.x,n.y,n.z);A.push(along,a,sd,R);O.push(ao,tb.lv,tb.heart?1:0)}
      if(i)for(let k=0;k<sides;k++){const a=b0+(i-1)*(sides+1)+k,b=a+1,c=a+sides+1,d=c+1;I.push(a,b,c,b,d,c)}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('aT',new THREE.Float32BufferAttribute(A,4));g.setAttribute('aO',new THREE.Float32BufferAttribute(O,3));g.setIndex(I);return g}
const HUEF=`vec3 treeHue(vec3 p){float a=texture(n3,p*.0052+vec3(.12,.40,.33)).r,b=texture(n3,p*.0083+vec3(.7,.1,.5)).g;vec3 c=mix(vec3(.50,.40,1.),vec3(.26,.66,1.),smoothstep(.47,.60,a));return mix(c,vec3(.98,.50,.90),smoothstep(.53,.66,b)*.8);}
`;
function buildTreeMeshes(){
  treeMat=mat(`attribute vec4 aT;attribute vec3 aO;varying vec3 vW,vN;varying vec4 vT;varying vec3 vO;uniform float uT;void main(){vec3 p=position;if(aO.y>2.5)p+=.10*(aO.y-2.)*vec3(sin(uT*.5+p.x*.09),sin(uT*.43+p.z*.11)*.7,cos(uT*.47+p.y*.1));vec4 w=vec4(p,1.);vW=p;vN=normal;vT=aT;vO=aO;gl_Position=projectionMatrix*viewMatrix*w;}`,
  HUEF+`varying vec3 vW,vN;varying vec4 vT;varying vec3 vO;
  float gBr=1.;
  float bark(vec3 q){return texture(n3,q).r*.55+texture(n3,q*vec3(2.7,2.7,2.2)+.3).g*.30+texture(n3,q*vec3(7.,7.,4.)+.6).b*.15;}
  void main(){if(vW.y<uClip)discard;vec3 Vv=cameraPosition-vW;float dist=length(Vv);vec3 V=Vv/dist,N=normalize(vN);if(dot(N,V)<0.)N=-N;
   float R=max(vT.w,.1),thin=vO.y;float ao=vO.x;
   // grain that follows each strand
   vec3 q=vec3(vec2(cos(vT.y),sin(vT.y))*min(R,5.)*.085+vT.z,vT.x*.0115);
   float h=bark(q);vec3 dpx=dFdx(vW),dpy=dFdy(vW);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dpy,N),r2=cross(N,dpx);float det=dot(dpx,r1);vec3 gr=sign(det)*(hx*r1+hy*r2);float nearK=smoothstep(420.,60.,dist);
   vec3 wg=pow(abs(N)+.02,vec3(4.));wg/=wg.x+wg.y+wg.z;float fs=.052;
   // where the wood has turned to crystal
   float nz=texture(n3,vW*.0125+.41).r,nz2=texture(n3,vW*vec3(.045,.018,.045)).g;
   vec3 qs=vec3(vec2(cos(vT.y),sin(vT.y))*min(R,6.)*.050+vT.z*1.7,vT.x*.0085);float g0=nz*.34+texture(n3,qs).r*.44+texture(n3,qs*vec3(3.1,3.1,2.)+.4).g*.22+(thin>.5?.045*thin:0.)+.10*smoothstep(80.,57.,vW.y)*step(thin,.5);float glass=smoothstep(.43,.56,g0);
   vec3 R0=refract(-V,N,.66);
   // facets under the skin, at two depths: they slide as the eye moves
   vec3 p1=vW+R0*min(R*.35,1.1),p2=vW+R0*min(R*.9,3.4);
   vec4 f0=texture2D(uFacet,vW.zy*fs)*wg.x+texture2D(uFacet,vW.xz*fs)*wg.y+texture2D(uFacet,vW.xy*fs)*wg.z;
   vec4 f1=texture2D(uFacet,p1.zy*fs*.8+.3)*wg.x+texture2D(uFacet,p1.xz*fs*.8+.3)*wg.y+texture2D(uFacet,p1.xy*fs*.8+.3)*wg.z;
   vec4 f2=texture2D(uFacet,p2.zy*fs*.55+.6)*wg.x+texture2D(uFacet,p2.xz*fs*.55+.6)*wg.y+texture2D(uFacet,p2.xy*fs*.55+.6)*wg.z;
   vec2 fn=f0.gb*2.-1.;vec3 tb=normalize(cross(N,vec3(.3,.9,.2))),bt=cross(N,tb);
   // blades of crystal and plates of bark that follow each strand, at two sizes: edges stay crisp up close
   vec2 su=vec2(vT.y*.15915,vT.x);vec4 kA=vec4(.5,.5,.5,0.),kB=kA;float kN=step(vO.z,.5)*step(thin,1.5)*smoothstep(330.,90.,dist);
   if(kN>0.){float sdv=vT.z*.61;kA=texture2D(uFacet,vec2(su.x*2.+sdv,su.y*.030+sdv));kB=texture2D(uFacet,vec2(su.x*6.+sdv*2.3,su.y*.105+sdv));}
   vec3 tu=normalize(cross(N,vec3(.02,1.,.03))),tv=cross(tu,N);vec2 kn=((kA.gb*2.-1.)*1.05+(kB.gb*2.-1.)*.75*smoothstep(150.,40.,dist))*kN;vec3 kN3=tu*kn.x+tv*kn.y;float kF=mix(1.,(.30+1.15*kA.r)*(.55+.85*kB.r),kN),kE=(kA.a+kB.a*.55*smoothstep(110.,30.,dist))*kN;
   vec3 nw=normalize(abs(det)*N-gr*(.8+min(R,2.5)*.32)*(.35+.65*nearK)+1e-9*N);nw=normalize(mix(N,nw,.85));
   vec4 fb=texture2D(uFacet,vW.zy*.017+.2)*wg.x+texture2D(uFacet,vW.xz*.017+.2)*wg.y+texture2D(uFacet,vW.xy*.017+.2)*wg.z;vec2 fbn=fb.gb*2.-1.;
   float fineG=texture(n3,vec3(vec2(cos(vT.y),sin(vT.y))*min(R,6.)*.42+vT.z,vT.x*.05)).r-.5;
   vec3 ng=normalize(N+(tb*(fn.x*.50+fbn.x*.62)+bt*(fn.y*.50+fbn.y*.62))*step(thin,1.5)+(tb*fn.x+bt*fn.y)*.4*step(1.5,thin)+tb*fineG*.35*nearK);
   ng=normalize(ng+kN3*.9);nw=normalize(nw+kN3*.55);
   vec3 n=normalize(mix(nw,ng,glass));
   vec3 hue=treeHue(vW);
   float up=vW.y-uTree.y+72.;
   // ---- living wood: silver, lavender in the light, dark in its folds
   float cav=smoothstep(.34,.62,h);vec3 alb=mix(vec3(.17,.14,.33),vec3(.40,.35,.64),cav);alb=mix(alb,alb*hue*1.5,.35);
   vec3 L=lightAt(vW,nw,ao);L+=vec3(.16,.13,.34)*ao*(.5+.5*nw.y);
   vec3 wood=alb*L*1.5*(.50+.50*cav);
   // light leaking through the cracks
   float flow=texture(n3,vec3(vW.xz*.030,vW.y*.012-uT*.018)+vT.z*.1).r,flow2=texture(n3,vec3(vW.xz*.07+.3,vW.y*.03-uT*.036)).g;
   float pulse=smoothstep(.42,.72,flow*.65+flow2*.35);
   float crack=smoothstep(.075,0.,abs(texture(n3,q*vec3(1.7,1.7,1.1)+.17).b-.5))*smoothstep(.46,.60,nz2+.05)*nearK;
   vec3 heart=mix(vec3(.88,.56,.98),vec3(.54,.72,1.),smoothstep(.40,.62,texture(n3,vW*.011+.8).b));heart=mix(heart,hue,.35);
   wood+=heart*crack*(.35+1.3*pulse)*.75;
   // ---- crystal
   float nv=max(dot(n,V),0.),fr=.045+.955*pow(1.-nv,5.);float core=pow(max(dot(N,V),0.),1.6);
   vec3 inner=vec3(0.);float tone1=f1.r,tone2=f2.r;
   float heartGlow=(.30+1.15*smoothstep(104.,58.,vW.y)*step(thin,1.5)+.25*step(1.5,thin));
   inner+=mix(heart,vec3(1.),.15)*core*(.16+1.25*pulse)*heartGlow*(.10+1.35*tone2*tone2)*.95*(.45+.55*ao);
   inner+=mix(hue,vec3(.8,.88,1.),.3)*(.10+.50*tone1*tone1+.45*f1.a+.35*f2.a)*(.45+.55*pulse)*.62*(.3+.7*ao);
   inner+=envS(normalize(R0+(tb*(f1.g-.5)+bt*(f1.b-.5))*1.4))*hue*(.35+tone1*1.1)*(.35+.65*ao);
   inner+=hue*lightAt(vW,-N,ao)*.10;inner*=(.35+.75*f0.r)*(.55+.9*fb.r);gBr=.72+1.1*fineG*nearK;inner*=gBr;
   vec3 rf=reflect(-V,n);vec3 gls=inner*(1.-fr)+(textureLod(uEnv,rf,2.2).rgb*1.15+lvol(vW+rf*6.)*.3)*fr*(.35+.65*ao);
   gls+=vec3(.75,.80,1.)*(pow(max(dot(n,normalize(uMoon+V)),0.),140.)*.65+pow(max(dot(n,normalize(normalize(vec3(-.5,.35,.7))+V)),0.),90.)*.22)*ao;
   gls+=mix(hue,vec3(.9,.94,1.),.45)*pow(1.-max(dot(N,V),0.),2.6)*.55*(.3+.7*ao);
   gls+=f0.a*mix(hue,vec3(1.),.5)*.06*nearK*ao*step(thin,1.5);
   float seam=smoothstep(.0,.5,glass)*smoothstep(1.,.5,glass);
   vec3 c=mix(wood,gls,glass)+seam*heart*.30*(.4+pulse)*ao;
   c+=mix(hue,vec3(.7,.8,1.),.4)*pow(1.-max(dot(N,V),0.),3.5)*.26*ao;
   if(vO.z>.5){float lo=smoothstep(104.,58.,vW.y);c=mix(vec3(.45,.30,.95),vec3(1.05,.62,1.),lo)*(.10+.75*pulse)*(.15+.9*f1.r)*(.3+.75*lo)+f1.a*heart*.5;}
   c*=mix(1.,kF,mix(.72,.95,glass));c=mix(c,c*.30,kE*(1.-glass)*.8);c+=mix(hue,vec3(.88,.93,1.),.6)*kE*glass*(.05+.22*pulse+.34*pow(1.-abs(dot(n,V)),2.))*ao;
   c+=kN*glass*ao*vec3(.80,.86,1.)*pow(max(dot(n,normalize(normalize(uTree+vec3(-90.,40.,160.)-vW)+V)),0.),60.)*.30;
   c*=mix(1.,.62,smoothstep(1.,3.5,thin));
   // the light within finds its way out through every seam between the strands
   {float seep=sq(1.-clamp(ao,0.,1.))*step(thin,1.5)*step(vO.z,.5);float lo=smoothstep(125.,58.,vW.y);c+=mix(vec3(.42,.42,1.),vec3(.98,.54,.98),lo)*seep*(.05+.42*lo)*(.25+1.2*pulse)*breath();
    float veil=pow(max(dot(N,V),0.),2.2)*glass*step(thin,1.5);c+=heart*veil*(.02+.07*lo)*(.2+f2.r+pulse)*breath();c*=mix(1.,.93+.07*breath(),.5);
    // from afar the whole foot of the Tree is a lantern: pale rose at the heart, ice towards the boughs
    float far_=smoothstep(95.,230.,length(cameraPosition-vW))*step(thin,1.5)*(vW.y<60.?smoothstep(88.,58.,length(vW.xz)):1.);float fl=.25+1.1*pulse+.6*tone2;
    c+=mix(mix(vec3(.34,.58,1.05),vec3(.66,.46,1.05),smoothstep(.42,.62,f2.b)),mix(vec3(1.10,.62,1.02),vec3(1.25,1.02,1.15),smoothstep(.5,.8,flow2+pulse*.2)),smoothstep(112.,52.,vW.y+(f1.g-.5)*40.))*far_*fl*(.10+.42*pow(max(dot(N,V),0.),1.5))*(.50+.50*glass)*(.16+.84*ao*ao)*mix(1.15,1.50,smoothstep(125.,70.,vW.y))*(.45+.55*smoothstep(-.2,.9,dot(N,normalize(vec3(-.5,.35,.7)))))*breath();}
   gl_FragColor=vec4(max(c,0.),1.);}`,{},{side:THREE.DoubleSide});
  const tm=addMesh(treeGeometry(),treeMat);tm.frustumCulled=false;treeMesh=tm;
  /* leaves: blades of thin glass with a raised rib on both faces */
  const G=[],E=[];{const o=[[0,0],[.30,.30],[.235,.66],[0,1],[-.235,.66],[-.30,.30]];for(const s of[1]){const m=[0,.44,.085*s];for(let i=0;i<6;i++){const a=o[i],b=o[(i+1)%6],A=[a[0],a[1],.05*(a[1]-.5)**2],B=[b[0],b[1],.05*(b[1]-.5)**2];const t=s>0?[A,B,m]:[B,A,m];for(const v of t){G.push(v[0],v[1]-.0,v[2]);E.push(v===m?0:1)}}}}
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(G,3));g.setAttribute('aE',new THREE.Float32BufferAttribute(E,1));g.computeVertexNormals();
  const r=RNG(55),n=TR.leaf.length/6,idx=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=r.i(i+1);[idx[i],idx[j]]=[idx[j],idx[i]]}
  const ip=new Float32Array(n*4),iq=new Float32Array(n*4),id=new Float32Array(n*4);const Q=new THREE.Quaternion(),M=new THREE.Matrix4(),x=V(),y=V(),z=V();
  for(let w=0;w<n;w++){const i=idx[w]*6,L=TR.leaf;y.set(L[i+3]*.8+r.s(.8),L[i+4]*.6+r.s(.6)-.12,L[i+5]*.8+r.s(.8)).normalize();z.set(r.s(.75),1,r.s(.75)).normalize();x.copy(y).cross(z).normalize();z.copy(x).cross(y);M.makeBasis(x,y,z);Q.setFromRotationMatrix(M);
    ip.set([L[i],L[i+1],L[i+2],r.r(1.0,2.1)],w*4);iq.set([Q.x,Q.y,Q.z,Q.w],w*4);const ex=hypot(L[i]/150,(L[i+1]-128)/88,L[i+2]/140);id.set([r(),clamp(ex,0,1.2),r(),r()],w*4)}
  g.setAttribute('iP',new THREE.InstancedBufferAttribute(ip,4));g.setAttribute('iQ',new THREE.InstancedBufferAttribute(iq,4));g.setAttribute('iD',new THREE.InstancedBufferAttribute(id,4));g.instanceCount=n;
  const LV_=`attribute float aE;attribute vec4 iP,iQ,iD;uniform float uT,uBig;varying vec3 vW,vN;varying vec3 vL;varying vec4 vD;vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
   void main(){vec3 p=position*iP.w*uBig;float s=sin(uT*(.55+iD.x*.5)+iP.x*.07+iP.z*.05+iD.z*6.);p.z+=s*.06*p.y;p.x+=s*.03*p.y;vec3 w=rot(iQ,p)+iP.xyz+.16*vec3(sin(uT*.5+iP.x*.09),sin(uT*.43+iP.z*.11)*.7,cos(uT*.47+iP.y*.1));vW=w;vN=rot(iQ,normal);vL=vec3(position.xy,aE);vD=iD;gl_Position=PM*vec4(w,1.);}`;
  leafMat=mat(LV_.replace('PM','projectionMatrix*viewMatrix'),HUEF+`uniform sampler2D uBehind;uniform vec2 uRes;uniform float uSee;varying vec3 vW,vN,vL;varying vec4 vD;
  void main(){if(vW.y<uClip)discard;vec3 Vv=cameraPosition-vW;float dist=length(Vv);vec3 V=Vv/dist,N=normalize(vN);if(dot(N,V)<0.)N=-N;
   vec3 hue=treeHue(vW*1.0+(vD.xzw-.5)*16.);hue=mix(hue,vec3(.80,.84,1.),.10+.28*vD.w*vD.w);
   float deep=smoothstep(.35,.98,vD.y);
   float e=smoothstep(.55,1.,vL.z),rib=smoothstep(.045,.0,abs(vL.x));
   vec3 T=uTree-vW;float td=length(T);T/=td;
   float back=pow(max(dot(-V,-N)*0.+abs(dot(N,T)),0.),1.)*(.35+.65*max(dot(-V,T),0.));
   float sh=shadow(vW+uMoon*3.);float mo=abs(dot(N,uMoon));
   vec3 L=vec3(.105,.100,.26)*(.35+.65*deep)+vec3(.95,.60,1.)*.30*exp(-length((vW-uTree-vec3(0.,-22.,0.))*vec3(1.,1.3,1.))/58.)*breath()+vec3(.50,.55,1.)*mo*(.12+.88*sh)*.95+mix(vec3(1.,.62,.95),vec3(.62,.70,1.),vD.x)*(.30+1.1*back)*1.05/(1.+sq(td/88.))+lvol(vW)*.25;
   vec3 c=hue*L*(.56+.25*vD.w)*mix(1.,breath(),.6);
   vec3 rf=reflect(-V,N);float nv=max(dot(N,V),0.),fr=.06+.94*pow(1.-nv,5.);
   c+=envS(rf)*fr*1.5+envS(refract(-V,N,.7))*hue*.55;
   float gl=pow(max(dot(N,normalize(uMoon+V)),0.),50.)*sh*2.2+pow(max(dot(N,normalize(T+V)),0.),36.)*.8;c+=gl*mix(hue,vec3(1.),.6);
   float tw=pow(.5+.5*sin(vD.z*91.+uT*(.25+vD.x*.4)),18.);c+=mix(hue,vec3(1.),.5)*tw*.55*deep;
   c+=mix(hue,vec3(.9,.95,1.),.5)*(e*.16+rib*.10)*(.35+.9*deep);
   // the crown is a great lit cloud: moonlit above, lantern-lit within, dusk beneath its shelves
   {vec3 cd=(vW-uTree)/vec3(150.,88.,140.);float top_=smoothstep(-.35,.75,dot(cd,normalize(vec3(.25,.85,.35)))+(texture(n3,vW*.016).r-.5)*1.5);float shelf=texture(n3,vW*vec3(.022,.05,.022)+.3).g;c*=(.34+.80*top_)*(.55+.95*smoothstep(.34,.66,shelf));}
   // veins
   {float vn_=abs(fract((vL.y-abs(vL.x)*.9)*6.5)-.5);c+=mix(hue,vec3(1.),.35)*smoothstep(.12,.0,vn_)*.10*smoothstep(90.,25.,dist)*(.4+deep);}
   if(uSee>.5){vec2 uv=gl_FragCoord.xy/uRes+(N.xy*.012)*min(1.,60./dist);c=mix(c,texture2D(uBehind,uv).rgb*mix(vec3(1.),hue,.6)*1.1+c*.55,.34);}
   gl_FragColor=vec4(max(c,0.),1.);}`,{uBehind:{value:null},uRes:{value:new THREE.Vector2(1,1)},uSee:{value:1},uBig:{value:1}},{side:THREE.DoubleSide});
  leafShadowMat=new THREE.ShaderMaterial({vertexShader:LV_.replace('PM','projectionMatrix*viewMatrix'),fragmentShader:'void main(){gl_FragColor=vec4(1.);}',uniforms:{uT:U.uT,uBig:{value:1}},side:THREE.DoubleSide});
  leafMesh=new THREE.Mesh(g,leafMat);leafMesh.frustumCulled=false;leafScene.add(leafMesh)}
let treeMesh;const leafScene=new THREE.Scene();
