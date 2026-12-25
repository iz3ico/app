import * as THREE from 'three';
const TAU=Math.PI*2, PI=Math.PI, {sin,cos,abs,min,max,sqrt,floor,hypot,exp,pow,atan2,round}=Math;
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t, sstep=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
function RNG(seed){let a=seed>>>0;const f=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};f.r=(a,b)=>a+(b-a)*f();f.s=(a)=>(f()*2-1)*a;f.i=(n)=>floor(f()*n);f.pick=a=>a[floor(f()*a.length)];return f}
const isTouch=matchMedia('(pointer:coarse)').matches;

/* ---------- 3D gradient noise (JS) ---------- */
const PERM=new Uint8Array(512);{const r=RNG(7);const p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=r.i(i+1);[p[i],p[j]]=[p[j],p[i]]}for(let i=0;i<512;i++)PERM[i]=p[i&255]}
const fade=t=>t*t*t*(t*(t*6-15)+10);
const grd=(h,x,y,z)=>{h&=15;const u=h<8?x:y,v=h<4?y:(h===12||h===14?x:z);return((h&1)?-u:u)+((h&2)?-v:v)};
function n3(x,y,z){const X=floor(x),Y=floor(y),Z=floor(z);x-=X;y-=Y;z-=Z;const a=X&255,b=Y&255,c=Z&255,u=fade(x),v=fade(y),w=fade(z),
 A=PERM[a]+b,AA=PERM[A]+c,AB=PERM[A+1]+c,B=PERM[a+1]+b,BA=PERM[B]+c,BB=PERM[B+1]+c;
 return mix(mix(mix(grd(PERM[AA],x,y,z),grd(PERM[BA],x-1,y,z),u),mix(grd(PERM[AB],x,y-1,z),grd(PERM[BB],x-1,y-1,z),u),v),
 mix(mix(grd(PERM[AA+1],x,y,z-1),grd(PERM[BA+1],x-1,y,z-1),u),mix(grd(PERM[AB+1],x,y-1,z-1),grd(PERM[BB+1],x-1,y-1,z-1),u),v),w)}
function fbm3(x,y,z,o=4){let s=0,a=.5;for(let i=0;i<o;i++){s+=a*n3(x,y,z);x=x*2.03+17.1;y=y*2.01+3.7;z=z*2.02+9.2;a*=.5}return s}
const ridge=(x,y,z,o=3)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*(1-abs(n3(x,y,z))*2);x*=2.1;y*=2.1;z*=2.1;a*=.5}return s};

/* ---------- geometry primitives: {p,n,u,i} plain arrays ---------- */
// parametric surface. f(a,b) -> [x,y,z,u,v]; a,b in 0..1
function grid(nu,nv,f,o={}){
  const p=[],u=[],N=(nu+1)*(nv+1),n=new Array(N*3).fill(0),idx=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const a=i/nu,b=j/nv,q=f(a,b,i,j);p.push(q[0],q[1],q[2]);u.push(q[3]===undefined?a:q[3],q[4]===undefined?b:q[4])}
  const W=nu+1;
  const tri=(a,b,c)=>{const ax=p[a*3],ay=p[a*3+1],az=p[a*3+2],e1x=p[b*3]-ax,e1y=p[b*3+1]-ay,e1z=p[b*3+2]-az,e2x=p[c*3]-ax,e2y=p[c*3+1]-ay,e2z=p[c*3+2]-az;
    const x=e1y*e2z-e1z*e2y,y=e1z*e2x-e1x*e2z,z=e1x*e2y-e1y*e2x;if(x*x+y*y+z*z<1e-16)return;
    idx.push(a,b,c);for(const k of[a,b,c]){n[k*3]+=x;n[k*3+1]+=y;n[k*3+2]+=z}};
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*W+i,b=a+1,c=a+W,d=c+1;if(o.flip){tri(a,c,b);tri(b,c,d)}else{tri(a,b,c);tri(b,d,c)}}
  const weld=(a,b)=>{for(let k=0;k<3;k++){const s=n[a*3+k]+n[b*3+k];n[a*3+k]=n[b*3+k]=s}};
  if(o.closeU)for(let j=0;j<=nv;j++)weld(j*W,j*W+nu);
  if(o.closeV)for(let i=0;i<=nu;i++)weld(i,nv*W+i);
  for(const pole of(o.poles||[])){const j=pole?nv:0;let s=[0,0,0];for(let i=0;i<=nu;i++)for(let k=0;k<3;k++)s[k]+=n[(j*W+i)*3+k];for(let i=0;i<=nu;i++)for(let k=0;k<3;k++)n[(j*W+i)*3+k]=s[k]}
  if(o.up||o.out){let s=0;if(o.up)for(let k=0;k<N;k++)s+=n[k*3]*o.up[0]+n[k*3+1]*o.up[1]+n[k*3+2]*o.up[2];else{let c=[0,0,0];for(let k=0;k<N*3;k++)c[k%3]+=p[k]/N;for(let k=0;k<N*3;k++)s+=n[k]*(p[k]-c[k%3])}if(s<0){for(let k=0;k<N*3;k++)n[k]=-n[k];for(let k=0;k<idx.length;k+=3){const t=idx[k+1];idx[k+1]=idx[k+2];idx[k+2]=t}}}
  for(let k=0;k<N;k++){const l=hypot(n[k*3],n[k*3+1],n[k*3+2])||1;n[k*3]/=l;n[k*3+1]/=l;n[k*3+2]/=l}
  return{p,n,u,i:idx}}
// chamfered box, uv in metres, grain along the long axis
function cbox(w,h,d,b=.008,r=null,jit=0){
  b=min(b,w*.45,h*.45,d*.45);const S=[w/2,h/2,d/2],p=[],n=[],u=[],idx=[],ou=r?r()*9:0,ov=r?r()*9:0;
  const long=w>=h&&w>=d?0:h>=w&&h>=d?1:2;
  const id=(c,ax)=>c*3+ax;
  for(let c=0;c<8;c++){const s=[(c&1)?1:-1,(c&2)?1:-1,(c&4)?1:-1];const j=r&&jit?[r.s(jit),r.s(jit),r.s(jit)]:[0,0,0];
    for(let ax=0;ax<3;ax++){const q=[0,1,2].map(k=>s[k]*(S[k]-(k===ax?0:b))+j[k]);p.push(...q);const nn=[0,0,0];nn[ax]=s[ax];n.push(...nn);
      const o=[0,1,2].filter(k=>k!==ax);let a=o[0],c2=o[1];if(c2===long){[a,c2]=[c2,a]}u.push(q[a]+ou+ax*.37,q[c2]+ov+ax*.61+s[ax]*.23)}}
  const T=(a,b2,c)=>{const P=k=>[p[k*3],p[k*3+1],p[k*3+2]],A=P(a),B=P(b2),C=P(c),e=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],f=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];
    const x=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];let s=0;for(const k of[a,b2,c])for(let m=0;m<3;m++)s+=x[m]*n[k*3+m];s<0?idx.push(a,c,b2):idx.push(a,b2,c)};
  for(let ax=0;ax<3;ax++){const o=[0,1,2].filter(k=>k!==ax);for(const s of[0,1]){const c=(x,y)=>id((s<<ax)|(x<<o[0])|(y<<o[1]),ax);T(c(0,0),c(1,0),c(1,1));T(c(0,0),c(1,1),c(0,1))}
    for(const x of[0,1])for(const y of[0,1]){const c=e=>(e<<ax)|(x<<o[0])|(y<<o[1]);const a=id(c(0),o[0]),b2=id(c(1),o[0]),c2=id(c(1),o[1]),d2=id(c(0),o[1]);T(a,b2,c2);T(a,c2,d2)}}
  for(let c=0;c<8;c++)T(id(c,0),id(c,1),id(c,2));
  return{p,n,u,i:idx}}
// lathe: prof=[[r,y],...] ; uv metres
function lathe(prof,seg=28,o={}){let L=[0];for(let i=1;i<prof.length;i++)L.push(L[i-1]+hypot(prof[i][0]-prof[i-1][0],prof[i][1]-prof[i-1][1]));
  const R=max(...prof.map(q=>q[0])),rep=o.rep||max(1,Math.round(TAU*R));
  return grid(seg,prof.length-1,(a,b,i,j)=>{const t=a*TAU,[r,y]=prof[j];const d=o.disp?o.disp(t,y,r):0;return[cos(t)*(r+d),y+(o.dy?o.dy(t,y,r):0),sin(t)*(r+d),a*(o.ru||TAU*R),L[j]]},{closeU:true,flip:true})}
// smooth a profile with rounded corners via Catmull-Rom
function smoothP(pts,n=6){const c=new THREE.CatmullRomCurve3(pts.map(q=>V(q[0],q[1],q[2]||0)),false,'catmullrom',.5);return c.getPoints(pts.length*n).map(v=>[max(0,v.x),v.y])}
// tube along points
function tube(pts,rad,seg=8,o={}){
  const P=pts.map(q=>q.isVector3?q:V(...q)),n=P.length,F=[];let T0=P[1].clone().sub(P[0]).normalize(),N=abs(T0.y)>.9?V(1,0,0):V(0,1,0);N.sub(T0.clone().multiplyScalar(N.dot(T0))).normalize();let len=0;
  for(let i=0;i<n;i++){const T=(i===0?P[1].clone().sub(P[0]):i===n-1?P[n-1].clone().sub(P[n-2]):P[i+1].clone().sub(P[i-1])).normalize();N.sub(T.clone().multiplyScalar(N.dot(T))).normalize();const B=T.clone().cross(N);if(i)len+=P[i].distanceTo(P[i-1]);F.push({P:P[i],N:N.clone(),B,len})}
  const R=typeof rad==='function'?rad:()=>rad,r0=R(0);const ru=o.ru||max(1,Math.round(TAU*r0/(o.tile||1)))*(o.tile||1);
  return grid(seg,n-1,(a,b,i,j)=>{const f=F[j],t=a*TAU;let r=R(b,t);if(o.disp)r+=o.disp(t,f.len,b);if(o.cap&&(j===0||j===n-1))r=0;const c=cos(t)*r,s=sin(t)*r;return[f.P.x+f.N.x*c+f.B.x*s,f.P.y+f.N.y*c+f.B.y*s,f.P.z+f.N.z*c+f.B.z*s,(o.swap?f.len:a*ru),(o.swap?a*ru:f.len)]},{closeU:true})}
const curve=(pts,n=20,t=.5)=>new THREE.CatmullRomCurve3(pts.map(q=>q.isVector3?q:V(...q)),false,'catmullrom',t).getPoints(n);
// disc facing +y, uv 0..1
function disc(r,seg=24,rings=3,o={}){return grid(seg,rings,(a,b)=>{const t=a*TAU,q=b*r*(o.rad?o.rad(t):1);return[cos(t)*q,(o.y?o.y(t,b):0),sin(t)*q,.5+cos(t)*b*.49,.5+sin(t)*b*.49]},{closeU:true,poles:[0]})}
// soft rounded box (superellipsoid-like) for cloth/leather
function pillow(w,h,d,e=.35,seg=20,disp=null,uvS=1){const f=(c,p)=>Math.sign(c)*pow(abs(c),p);
  return grid(seg,floor(seg*.7),(a,b)=>{const t=a*TAU,ph=(b-.5)*PI;const cp=f(cos(ph),e);let x=w/2*cp*f(cos(t),e),y=h/2*f(sin(ph),e),z=d/2*cp*f(sin(t),e);if(disp){const q=disp(x,y,z,a,b);x=q[0];y=q[1];z=q[2]}return[x,y,z,a*2*(w+d)*uvS,(b)*(h+(w+d)*.3)*uvS]},{closeU:true,flip:true,poles:[0,1]})}

/* ---------- static batching ---------- */
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler();
function MT(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1){const m=new THREE.Matrix4();_e.set(rx,ry,rz,'YXZ');return m.compose(V(x,y,z),_q.setFromEuler(_e),typeof s==='number'?V(s,s,s):V(...s))}
class Bag{constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.i=[];this.x=[]}
  add(g,m,col=[1,1,1],o={}){const base=this.p.length/3,e=m.elements,nm=new THREE.Matrix3().getNormalMatrix(m).elements,neg=m.determinant()<0,f=typeof col==='function'?col:null;
    const us=o.uv||1;
    for(let k=0,K=g.p.length/3;k<K;k++){const x=g.p[k*3],y=g.p[k*3+1],z=g.p[k*3+2];this.p.push(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]);
      const a=g.n[k*3],b=g.n[k*3+1],c=g.n[k*3+2];let X=nm[0]*a+nm[3]*b+nm[6]*c,Y=nm[1]*a+nm[4]*b+nm[7]*c,Z=nm[2]*a+nm[5]*b+nm[8]*c;const l=hypot(X,Y,Z)||1;this.n.push(X/l,Y/l,Z/l);
      this.u.push(g.u[k*2]*us,g.u[k*2+1]*us);const q=f?f(x,y,z,g.u[k*2],g.u[k*2+1]):col;this.c.push(q[0],q[1],q[2])}
    for(let k=0;k<g.i.length;k+=3)neg?this.i.push(base+g.i[k],base+g.i[k+2],base+g.i[k+1]):this.i.push(base+g.i[k],base+g.i[k+1],base+g.i[k+2])}
  geo(post){const g=new THREE.BufferGeometry();if(post)post(this);g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));if(this.x.length)g.setAttribute('sw',new THREE.Float32BufferAttribute(this.x,1));g.setIndex(this.p.length/3>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));g.computeBoundingSphere();return g}}
const BAGS={};
class Kit{constructor(m=new THREE.Matrix4()){this.m=m}
  at(x,y,z,rx,ry,rz,s){return new Kit(this.m.clone().multiply(MT(x,y,z,rx,ry,rz,s)))}
  add(mat,g,col,x,y,z,rx,ry,rz,s,o){const M=x===undefined?this.m:_m.copy(this.m).multiply(MT(x,y,z,rx,ry,rz,s)),e=M.elements,X=e[12],Z=e[14],id=mat+'|'+(hypot(X,Z)<1.35?9:floor((atan2(Z,X)+PI)/TAU*6)%6);(BAGS[id]=BAGS[id]||new Bag()).add(g,M,col,o);return this}
  pos(x=0,y=0,z=0){return V(x,y,z).applyMatrix4(this.m)}}
const toGeo=(g,col)=>{const b=new Bag();b.add(g,new THREE.Matrix4(),col);return b.geo()};
const tone=(r,c,v=.12)=>{const k=1+r.s(v);return[c[0]*k*(1+r.s(v*.2)),c[1]*k,c[2]*k*(1+r.s(v*.2))]};

