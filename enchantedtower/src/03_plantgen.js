/* reused from CAMPFIRE: rocks, broadleaf trees, pines */
function rockGeo(seed,seg=44,o={}){const r=RNG(seed),ox=r()*90,oy=r()*90,oz=r()*90,cuts=[];for(let i=0;i<(o.cuts??11);i++){const d=V(r.s(1),r.s(.8)+.15,r.s(1)).normalize();cuts.push([d,r.r(.52,.86)])}
  const f=(x,y,z)=>{let k=1+fbm3(x*1.1+ox,y*1.1+oy,z*1.1+oz,3)*.5;for(const[d,c]of cuts){const t=(x*d.x+y*d.y+z*d.z)*k;if(t>c)k-=(t-c)*.95}k+=ridge(x*2.3+ox,y*2.3+oy,z*2.3,3)*(o.rg??.1)+fbm3(x*6+ox,y*6,z*6+oz,3)*(o.fine??.07);return k};
  return grid(seg,floor(seg*.6),(a,b)=>{const t=a*TAU,p=(b-.5)*PI,x=cos(p)*cos(t),y=sin(p),z=cos(p)*sin(t),k=f(x,y,z);return[x*k,y*k,z*k]},{closeU:true,flip:true,poles:[0,1]})}
function leafCard(L,r,p,dir,size,cen,crR,o={}){ // bent two-segment spray
  const d=dir.clone().normalize(),sd=V(r.s(1),r.s(.6),r.s(1)).cross(d).normalize(),nn=d.clone().cross(sd).normalize(),c=r()<.5?0:.5,base=L.p.length/3,fl=r()<.5;
  const out=p.clone().addScaledVector(d,size*.5).sub(cen);const dist=clamp(out.length()/crR);out.y*=1.25;out.normalize();const ao=mix(.28,1.12,pow(dist,1.4))*r.r(.8,1.15);const hue=r.s(.12);
  const pine=o.pine;
  for(let j=0;j<3;j++)for(const s of[-1,1]){const t=j/2,q=p.clone().addScaledVector(d,size*t).addScaledVector(sd,s*size*.5).addScaledVector(nn,size*.1*sin(t*PI));q.y-=t*t*size*(o.droop??.2);L.p.push(q.x,q.y,q.z);
    const n=out.clone().addScaledVector(nn,.35*(nn.dot(out)<0?-1:1)).addScaledVector(sd,s*.25).normalize();L.n.push(n.x,n.y,n.z);const uu=(fl?-s:s)*.5+.5;L.u.push(pine?uu:c+uu*.5,t);L.c.push(ao*(1+hue),ao,ao*(1-hue*.5));L.x.push((.35+t)*.8)}
  L.i.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4,base+3,base+5,base+4)}
function genTree(seed,o={}){
  const r=RNG(seed),B=new Bag(),L=new Bag(),q=o.q??2,HT=o.h||11,r0=o.r||.34,I=new THREE.Matrix4(),tips=[];
  const crown0=o.crown||.42;
  const grow=(P,D,len,rad,lv)=>{ // returns points
    const n=lv===0?(q?14:7):lv===1?(q?8:4):(q>1?5:q?3:2),pts=[P.clone()],d=D.clone().normalize();let p=P.clone();for(let i=0;i<n;i++){d.x+=r.s(lv?.2:.07);d.z+=r.s(lv?.2:.07);d.y+=lv===1?.07:lv>1?.01:.02;d.normalize();p=p.clone().addScaledVector(d,len/n);pts.push(p)}return pts};
  const at=(pts,t)=>{const f=t*(pts.length-1),i=min(pts.length-2,floor(f));return[pts[i].clone().lerp(pts[i+1],f-i),pts[i+1].clone().sub(pts[i]).normalize()]};
  const trunk=o.path?curve(o.path,q>1?34:18):grow(V(0,-.35,0),V(r.s(.12),1,r.s(.12)),HT*.82,r0,0);
  const lobes=[...Array(5)].map(()=>[r()*TAU,r.r(.6,1.2)]),seg=o.seg||(q>1?30:q?12:6);
  const tr=t=>r0*(pow(1-t,.75)*.86+.14)*(t>.97?.6:1);
  B.add(tube(trunk,tr,seg,{tile:1.25,disp:q?(t,l)=>{const R=r0;let k=0;const b=exp(-max(0,l-.3)/(R*1.5));for(const[a,s]of lobes){const c=cos(t-a);if(c>0)k+=pow(c,4)*s}k*=b*R*.95;k+=b*R*.22;k+=ridge(cos(t)*2.1+seed,l*.5/R*.35,sin(t)*2.1,3)*R*.13+fbm3(cos(t)*1.1,l*.9+seed,sin(t)*1.1,2)*R*.34;return k}:null}),I,(x,y,z)=>{const k=mix(.5,1,sstep(-.1,1.1,y))*(1-.35*sstep(HT*.35,HT*.7,y));return[k,k,k]});
  // surface roots
  if(q)for(const[a,s]of lobes){const n=q>1?12:6,p=[];let A=a,x=cos(a)*r0*.7,z=-sin(a)*r0*.7,LN=r0*r.r(2.6,4.8);A=-a;for(let i=0;i<=n;i++){const t=i/n;p.push(V(x,r0*.75*pow(1-t,2.1)-t*t*.34+sin(t*9+a)*.03,z));A+=r.s(.35);x+=cos(A)*LN/n;z+=sin(A)*LN/n}B.add(tube(p,t=>r0*.36*s*(1-t*.82),q>1?9:6,{tile:1.25,disp:(t,l)=>fbm3(cos(t)*2,l*3+a,sin(t)*2,2)*r0*.12}),I,[.72,.72,.72])}
  const limbs=[];
  if(o.limbs)for(const l of o.limbs){const[p]=at(trunk,l.t);limbs.push([p,V(...l.d),l.len,l.r,l.up])}
  else{const n=o.nl||7;let a=r()*TAU;for(let i=0;i<n;i++){const t=mix(crown0,.97,i/(n-1)),[p]=at(trunk,t);a+=2.4+r.s(.4);const el=mix(.35,1.1,(i/(n-1))**1.3);limbs.push([p,V(cos(a)*cos(el),sin(el),sin(a)*cos(el)),HT*mix(.42,.22,i/n)*r.r(.85,1.2)*(o.sp||1),tr(t)*.62])}}
  const all=[];
  for(const[p,d,len,rad,up]of limbs){const pts=grow(p,d,len,rad,1);B.add(tube(pts,t=>rad*(1-t*.8),q>1?10:q?6:4,{tile:1.25,disp:q>1?(t,l)=>fbm3(cos(t)+seed,l*2,sin(t),2)*rad*.3:null}),I,[.62,.62,.62]);
    const m=o.sub||(q>1?7:q?5:3);for(let j=0;j<m;j++){const t=mix(.22,1,j/(m-1)),[sp,sd]=at(pts,min(t,.999));const s=V(r.s(1),r.s(.5)+.15,r.s(1)).normalize();const dd=sd.clone().multiplyScalar(.55).add(s.multiplyScalar(.8)).normalize();const L2=len*r.r(.26,.46)*(1-t*.25)*(q?1:.65),R2=max(.012,rad*(1-t*.7)*.5);const tp=grow(sp,dd,L2,R2,2);if(q)B.add(tube(tp,t=>R2*(1-t*.8),q>1?6:4,{tile:1.25}),I,[.5,.5,.5]);all.push(tp)}all.push(pts.slice(floor(pts.length*.45)))}
  let cen=V(0,0,0),k=0;for(const a of all)for(const p of a){cen.add(p);k++}cen.multiplyScalar(1/k);let cr=0;for(const a of all)for(const p of a)cr=max(cr,p.distanceTo(cen));cr*=1.02;
  const N=o.cards||(q>1?1300:q?430:90),sz=o.card||(q>1?.95:q?1.5:2.9);
  for(let i=0;i<N;i++){const a=all[i%all.length],t=(pow(r(),.7)*.98+.01)*(q?1:.62);const[p,d]=at(a,t);const dr=V(r.s(1),r.s(.55)+.12,r.s(1)).normalize().add(d.multiplyScalar(.6)).normalize();p.add(V(r.s(1),r.s(.7),r.s(1)).multiplyScalar(sz*(q>1?.22:q?.26:.14)));if(!q)p.lerp(cen,.2);leafCard(L,r,p,dr,sz*r.r(.7,1.2),cen,cr,{droop:.22})}
  return{bark:B.geo(),leaf:L.geo(),r0}}
function genPine(seed,q=1){const r=RNG(seed),B=new Bag(),L=new Bag(),HT=12,I=new THREE.Matrix4();
  B.add(tube([V(0,-.4,0),V(.05,HT*.35,0),V(-.04,HT*.7,.05),V(0,HT,0)],t=>.2*(1-t*.86),q?9:5,{tile:1.25,disp:q?(t,l)=>.06*exp(-l*1.4):null}),I,[.55,.5,.48]);
  const rows=q?32:13;for(let j=0;j<rows;j++){const t=j/rows,y=HT*mix(.16,.97,t),R=mix(2.5,.3,pow(t,.85))*r.r(.7,1.2),n=floor(mix(q?9:6,q?5:4,t));const a0=r()*TAU;for(let i=0;i<n;i++){const a=a0+i/n*TAU+r.s(.35),el=mix(-.22,.5,t)+r.s(.14)+sstep(.8,.97,t)*.7;const d=V(cos(a)*cos(el),sin(el),sin(a)*cos(el));const p=V(0,y+r.s(.2),0).addScaledVector(d,R*.05);const base=L.p.length/3,sd=V(-sin(a),r.s(.35),cos(a)).normalize(),w=R*(q?.33:.42);const ao=mix(.6,1,t)*r.r(.8,1.2);for(let k=0;k<3;k++)for(const s of[-1,1]){const u=k/2,qv=p.clone().addScaledVector(d,R*u).addScaledVector(sd,s*w);qv.y-=u*u*R*.28+(s?abs(s)*.08*R:0);L.p.push(qv.x,qv.y,qv.z);const nn=V(cos(a)*.75*u+sd.x*s*.3,.62,sin(a)*.75*u+sd.z*s*.3).normalize();L.n.push(nn.x,nn.y,nn.z);L.u.push(s*.5+.5,u);const q2=ao*mix(.35,1.1,u);L.c.push(q2,q2,q2);L.x.push(u)}L.i.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4,base+3,base+5,base+4)}}
  return{bark:B.geo(),leaf:L.geo(),r0:.2}}

