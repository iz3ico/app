// 形の道具。材質と区画(chunk)ごとに1つのメッシュへまとめる。
import * as THREE from 'three';
import {rng,clamp} from './util.js';
class Buf{constructor(sw){this.n=0;this.ni=0;this.cap=4096;this.ci=8192;this.P=new Float32Array(this.cap*3);this.N=new Int16Array(this.cap*3);this.U=new Float32Array(this.cap*2);this.C=new Uint8Array(this.cap*4);this.I=new Uint32Array(this.ci);this.sw=sw;if(sw)this.S=new Float32Array(this.cap);}
 need(v,i){if(this.n+v>this.cap){while(this.n+v>this.cap)this.cap*=2;const g=(a,k)=>{const b=new a.constructor(this.cap*k);b.set(a);return b;};this.P=g(this.P,3);this.N=g(this.N,3);this.U=g(this.U,2);this.C=g(this.C,4);if(this.sw)this.S=g(this.S,1);}
  if(this.ni+i>this.ci){while(this.ni+i>this.ci)this.ci*=2;const b=new Uint32Array(this.ci);b.set(this.I);this.I=b;}}}
const V=(a,b,c)=>new THREE.Vector3(a,b,c);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],nrm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];};
export {cross,sub,nrm};
export class Mesher{
 constructor(){this.bufs=new Map();this.M=new THREE.Matrix4();this.st=[];this.chunk='0';this.R=rng(7);this.lights=[];this.solids=[];this.cols=[];this.swayMats=new Set(['cloth','signS']);}
 at(x,y,z,ry,fn,s=1,rx=0,rz=0){const m=new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),typeof s==='number'?V(s,s,s):V(...s));this.st.push(this.M);this.M=this.M.clone().multiply(m);fn();this.M=this.st.pop();}
 w(x,y,z){const v=V(x,y,z).applyMatrix4(this.M);return[v.x,v.y,v.z];}
 yaw(){const e=this.M.elements;return Math.atan2(e[8],e[10]);}
 light(x,y,z,c,p=1,r=6){const w=this.w(x,y,z);this.lights.push([w[0],w[1],w[2],c[0]*p,c[1]*p,c[2]*p,r]);}
 solid(x0,y0,z0,x1,y1,z1){const a=this.w(x0,y0,z0),b=this.w(x1,y1,z1);this.solids.push([Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.min(a[2],b[2]),Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.max(a[2],b[2])]);}
 col(x0,z0,x1,z1,y0=-9,y1=99){const a=this.w(x0,0,z0),b=this.w(x1,0,z1);const o=this.w(0,0,0)[1];this.cols.push([Math.min(a[0],b[0]),Math.min(a[2],b[2]),Math.max(a[0],b[0]),Math.max(a[2],b[2]),y0+o,y1+o]);}
 buf(mat){const k=mat+'|'+this.chunk;let b=this.bufs.get(k);if(!b)this.bufs.set(k,b=new Buf(this.swayMats.has(mat)));return b;}
 tint(c,mat){if(c)return c;const t=.82+.18*this.R(),q=this.R()*.06;return mat&&mat[0]==='w'?[t,t*(1-q),t*(1-q*1.6)]:[t,t,t];}
 // pos: [[x,y,z]], nor, uv, idx
 raw(mat,pos,nor,uv,idx,c,sway,cols){const b=this.buf(mat);const n=pos.length;b.need(n,idx.length);const e=this.M.elements,det=this.M.determinant()<0;let p=b.n;
  for(let i=0;i<n;i++,p++){const q=pos[i],m=nor[i];b.P[p*3]=e[0]*q[0]+e[4]*q[1]+e[8]*q[2]+e[12];b.P[p*3+1]=e[1]*q[0]+e[5]*q[1]+e[9]*q[2]+e[13];b.P[p*3+2]=e[2]*q[0]+e[6]*q[1]+e[10]*q[2]+e[14];
   let nx=e[0]*m[0]+e[4]*m[1]+e[8]*m[2],ny=e[1]*m[0]+e[5]*m[1]+e[9]*m[2],nz=e[2]*m[0]+e[6]*m[1]+e[10]*m[2];const l=32767/(Math.hypot(nx,ny,nz)||1);b.N[p*3]=nx*l;b.N[p*3+1]=ny*l;b.N[p*3+2]=nz*l;
   b.U[p*2]=uv[i][0];b.U[p*2+1]=uv[i][1];const k=cols?cols[i]:c;b.C[p*4]=clamp(k[0]*255,0,255);b.C[p*4+1]=clamp(k[1]*255,0,255);b.C[p*4+2]=clamp(k[2]*255,0,255);b.C[p*4+3]=255;if(b.sw)b.S[p]=sway?sway[i]:0;}
  if(det)for(let i=0;i<idx.length;i+=3){b.I[b.ni++]=idx[i]+b.n;b.I[b.ni++]=idx[i+2]+b.n;b.I[b.ni++]=idx[i+1]+b.n;}else for(let i=0;i<idx.length;i++)b.I[b.ni++]=idx[i]+b.n;b.n+=n;}
 // 箱。木目は一番長い辺にそろえる。ch=面取り
 box(mat,x,y,z,w,h,d,o={}){if(o.rx||o.ry||o.rz){const q={...o,rx:0,ry:0,rz:0};return this.at(x,y,z,o.ry||0,()=>this.box(mat,0,0,0,w,h,d,q),1,o.rx||0,o.rz||0);}
  const c=this.tint(o.c,mat),s=[w/2,h/2,d/2],ch=o.ch?Math.min(o.ch,w*.3,h*.3,d*.3):0,ax=o.axis??(w>=h&&w>=d?0:h>=d?1:2),ou=this.R()*4,ov=this.R()*4;const P=[],N=[],U=[],I=[];
  const O=[x,y,z];
  const uvOf=(p,n)=>{const a=[p[0]-x,p[1]-y,p[2]-z];if(Math.abs(n[ax])>.7){const i=(ax+1)%3,j=(ax+2)%3;return[a[i]*.35+ou,a[j]+ov];}const u=a[ax];let v=0;for(let i=0;i<3;i++)if(i!==ax&&Math.abs(n[i])<.75)v+=a[i];return[u+ou,v+ov];};
  const quad=(ps,n)=>{const b=P.length;for(const p of ps){P.push(p);N.push(n);U.push(uvOf(p,n));}I.push(b,b+1,b+2,b,b+2,b+3);if(ps.length<4)I.length-=3;};
  for(let a=0;a<3;a++)for(const g of[1,-1]){if(o.skip&&o.skip.includes('xyz'[a]+(g>0?'+':'-')))continue;const i=(a+1)%3,j=(a+2)%3,n=[0,0,0];n[a]=g;const ps=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([p,q])=>{const v=[0,0,0];v[a]=O[a]+g*s[a];v[i]=O[i]+p*(s[i]-ch);v[j]=O[j]+q*(s[j]-ch);return v;});if(g<0)ps.reverse();quad(ps,n);}
  if(ch)for(let a=0;a<3;a++){const i=(a+1)%3,j=(a+2)%3;for(const p of[1,-1])for(const q of[1,-1]){const mk=(t,k)=>{const v=[0,0,0];v[a]=O[a]+t*(s[a]-ch);v[i]=O[i]+p*(s[i]-(k?ch:0));v[j]=O[j]+q*(s[j]-(k?0:ch));return v;};const n=[0,0,0];n[i]=p*.7071;n[j]=q*.7071;const ps=[mk(-1,0),mk(1,0),mk(1,1),mk(-1,1)];if(p*q>0)ps.reverse();quad(ps,n);}}
  this.raw(mat,P,N,U,I,c);}
 // 2点を結ぶ角材
 beam(mat,a,b,w,h,o={}){const d=sub(b,a),l=Math.hypot(...d),ry=Math.atan2(d[0],d[2]),rx=-Math.asin(d[1]/l);this.at((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,ry,()=>this.box(mat,0,0,0,w,h,l,o),1,rx);}
 surf(mat,nu,nv,fn,o={}){const P=[],N=[],U=[],I=[],S=o.sway?[]:null,C=o.cf?[]:null,us=o.us||1,vs=o.vs||1;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){P.push(fn(i/nu,j/nv));N.push([0,0,0]);U.push(o.uv?o.uv(i/nu,j/nv):[i/nu*us,j/nv*vs]);if(S)S.push(o.sway(i/nu,j/nv));if(C)C.push(o.cf(i/nu,j/nv));}
  const k=nu+1;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*k+i;if(o.flip)I.push(a,a+k,a+1,a+1,a+k,a+k+1);else I.push(a,a+1,a+k,a+1,a+k+1,a+k);}
  for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2],n=cross(sub(P[b],P[a]),sub(P[c],P[a]));for(const q of[a,b,c]){N[q][0]+=n[0];N[q][1]+=n[1];N[q][2]+=n[2];}}
  if(o.wrap)for(let j=0;j<=nv;j++){const a=N[j*k],b=N[j*k+nu],s=[a[0]+b[0],a[1]+b[1],a[2]+b[2]];N[j*k]=s;N[j*k+nu]=[...s];}
  for(const n of N)if(n[0]*n[0]+n[1]*n[1]+n[2]*n[2]<1e-16)n[1]=1;
  const c=this.tint(o.c,mat);this.raw(mat,P,N,U,I,c,S,C);if(o.two){const J=[];for(let t=0;t<I.length;t+=3)J.push(I[t],I[t+2],I[t+1]);this.raw(mat,P,N.map(n=>[-n[0],-n[1],-n[2]]),U,J,c,S,C);}}
 lathe(mat,pr,seg,x,y,z,o={}){const n=pr.length-1;let L=[0];for(let i=1;i<=n;i++)L.push(L[i-1]+Math.hypot(pr[i][0]-pr[i-1][0],pr[i][1]-pr[i-1][1]));const f=(u,v)=>{const k=Math.round(v*n),a=-u*Math.PI*2+(o.a0||0),r=pr[k][0];return[x+Math.cos(a)*r*(o.sx||1),y+pr[k][1],z+Math.sin(a)*r*(o.sz||1)];};const rm=Math.max(...pr.map(p=>p[0]));
  if(o.hard){for(let i=0;i<n;i++)this.lathe(mat,[pr[i],pr[i+1]],seg,x,y,z,{...o,hard:0,c:o.c||(o.c=this.tint(null,mat))});return;}
  this.surf(mat,seg,n,f,{...o,wrap:1,uv:(u,v)=>[u*(o.us||rm*6.28),L[Math.round(v*n)]*(o.vs||1)]});}
 cyl(mat,x,y,z,rt,rb,h,seg=12,o={}){if(o.rx||o.ry||o.rz){const q={...o,rx:0,ry:0,rz:0};return this.at(x,y,z,o.ry||0,()=>this.cyl(mat,0,0,0,rt,rb,h,seg,q),1,o.rx||0,o.rz||0);}
  const c=this.tint(o.c,mat);this.surf(mat,seg,1,(u,v)=>{const a=-u*Math.PI*2,r=v?rt:rb;return[x+Math.cos(a)*r,y+(v-.5)*h,z+Math.sin(a)*r];},{c,wrap:1,uv:(u,v)=>mat[0]==='w'||mat==='red'?[v*h,u*rb*6.28]:[u*rb*6.28,v*h]});
  if(!o.open)for(const g of[1,-1]){const r=g>0?rt:rb;if(r<1e-4)continue;const P=[[x,y+g*h/2,z]],N=[[0,g,0]],U=[[0,0]],I=[];for(let i=0;i<=seg;i++){const a=i/seg*6.2832;P.push([x+Math.cos(a)*r,y+g*h/2,z+Math.sin(a)*r]);N.push([0,g,0]);U.push([Math.cos(a)*r,Math.sin(a)*r]);if(i<seg)g>0?I.push(0,i+2,i+1):I.push(0,i+1,i+2);}this.raw(mat,P,N,U,I,c);}}
 ball(mat,x,y,z,r,o={}){const sx=o.sx||1,sy=o.sy||1,sz=o.sz||1,n=o.seg||10;this.surf(mat,n,Math.max(4,n*.7|0),(u,v)=>{const a=-u*6.28318,b=(v-.5)*3.14159;return[x+Math.cos(a)*Math.cos(b)*r*sx,y+Math.sin(b)*r*sy,z+Math.sin(a)*Math.cos(b)*r*sz];},{...o,wrap:1,us:r*6,vs:r*3});}
 tube(mat,pts,r,seg=8,o={}){const n=pts.length-1,rf=typeof r==='function'?r:()=>r;let L=[0];for(let i=1;i<=n;i++)L.push(L[i-1]+Math.hypot(...sub(pts[i],pts[i-1])));let up=[0,1,0];const F=pts.map((p,i)=>{const t=nrm(sub(pts[Math.min(n,i+1)],pts[Math.max(0,i-1)]));let s=cross(up,t);if(Math.hypot(...s)<.05)s=cross([1,0,0],t);s=nrm(s);const q=nrm(cross(t,s));up=q;return[s,q];});
  this.surf(mat,seg,n,(u,v)=>{const i=Math.round(v*n),a=u*6.28318,k=rf(i/n),[s,q]=F[i],c=Math.cos(a)*k,d=Math.sin(a)*k*(o.flat||1);return[0,1,2].map(j=>pts[i][j]+s[j]*c+q[j]*d);},{...o,wrap:1,uv:(u,v)=>o.along?[L[Math.round(v*n)]*(o.vs||1),u*(o.us||1)]:[u*(o.us||1),L[Math.round(v*n)]*(o.vs||1)]});}
 quad(mat,a,b,c,d,o={}){const n=nrm(cross(sub(b,a),sub(d,a))),u=o.uv||[0,0,1,1],cc=this.tint(o.c,mat);this.raw(mat,[a,b,c,d],[n,n,n,n],[[u[0],u[1]],[u[2],u[1]],[u[2],u[3]],[u[0],u[3]]],[0,1,2,0,2,3],cc);if(o.two){const m=n.map(v=>-v);this.raw(mat,[a,b,c,d],[m,m,m,m],[[u[0],u[1]],[u[2],u[1]],[u[2],u[3]],[u[0],u[3]]],[0,2,1,0,3,2],cc);}}
 // 正面を向いた板絵 (atlas の uv を使う)
 pic(mat,x,y,z,w,h,uv,o={}){const f=()=>this.quad(mat,[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0],{uv,c:[1,1,1],...o});this.at(x,y,z,o.ry||0,f,1,o.rx||0,o.rz||0);}
 poly(mat,pts,d,o={}){const c=this.tint(o.c,mat),s=pts.map(p=>new THREE.Vector2(p[0],p[1]));if(THREE.ShapeUtils.area(s)<0){s.reverse();pts=[...pts].reverse();}const T=THREE.ShapeUtils.triangulateShape(s,[]),us=o.us||1;
  for(const g of[1,-1]){if(g<0&&o.front)continue;this.raw(mat,pts.map(p=>[p[0],p[1],g>0?d:0]),pts.map(()=>[0,0,g]),pts.map(p=>[p[0]*us,p[1]*us]),T.flatMap(t=>g>0?t:[t[0],t[2],t[1]]),c);}
  if(d>0){const P=[],N=[],U=[],I=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],n=nrm([b[1]-a[1],a[0]-b[0],0]),k=P.length;P.push([a[0],a[1],0],[b[0],b[1],0],[b[0],b[1],d],[a[0],a[1],d]);N.push(n,n,n,n);const l=Math.hypot(b[0]-a[0],b[1]-a[1]);U.push([0,0],[l,0],[l,d],[0,d]);I.push(k,k+1,k+2,k,k+2,k+3);}this.raw(mat,P,N,U,I,c);}}
 mesh(mat,g,o={}){const c=this.tint(o.c,mat),p=g.P,P=[],N=[],U=[],C=g.C?[]:null;for(let i=0;i<p.length;i+=3){P.push([p[i],p[i+1],p[i+2]]);N.push([g.N[i],g.N[i+1],g.N[i+2]]);U.push([(p[i]+p[i+2]*.7)*(o.us||1),(p[i+1]+p[i+2]*.3)*(o.us||1)]);if(C)C.push([g.C[i],g.C[i+1],g.C[i+2]]);}this.raw(mat,P,N,U,g.I,c,null,C);}
 build(scene,mats,opt={}){let tri=0;for(const[k,b]of this.bufs){const[m,ch]=k.split('|');if(!b.ni)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(b.P.slice(0,b.n*3),3));g.setAttribute('normal',new THREE.BufferAttribute(b.N.slice(0,b.n*3),3,true));g.setAttribute('uv',new THREE.BufferAttribute(b.U.slice(0,b.n*2),2));g.setAttribute('color',new THREE.BufferAttribute(b.C.slice(0,b.n*4),4,true));if(b.sw)g.setAttribute('aS',new THREE.BufferAttribute(b.S.slice(0,b.n),1));
   g.setIndex(new THREE.BufferAttribute(b.n<65536?new Uint16Array(b.I.subarray(0,b.ni)):b.I.slice(0,b.ni),1));tri+=b.ni/3;if(!mats[m])throw Error('材質がない: '+m);const o=new THREE.Mesh(g,mats[m]);o.matrixAutoUpdate=false;o.castShadow=!mats[m].userData.noCast;o.receiveShadow=true;o.userData.chunk=ch;o.name=k;if(mats[m].userData.depth)o.customDepthMaterial=mats[m].userData.depth;scene.add(o);}
  this.bufs.clear();return tri;}
}
// 瓦屋根。w,d=軒先の外形, h=棟までの高さ, f=隅棟が止まる高さの割合(0=切妻,1=宝形/寄棟)
// z方向が流れ(前後)。curve=反り, lift=隅の跳ね上がり, sp=瓦1列の幅, kind 'san'|'hon'
export function roof(B,o){const{w,d,h,f=0,curve=.18,lift=0,sp=.3,kind='san',near=1,mat='kawara',trim='wood',sides=3,eave=.1,raf=1}=o;
 const H=v=>h*(v*(1-curve)+curve*v*v)+0,hw=v=>w/2-Math.min(v,f)*d/2;
 const Lf=(x,v,W)=>lift*Math.pow(clamp(Math.abs(x)/W,0,1),4)*Math.pow(1-clamp(v,0,1),3);
 const prof=kind==='san'?[[0,.012],[.16,-.02],[.45,-.028],[.68,-.004],[.84,.036],[1,.012]]:[[0,0],[.52,-.02],[.56,.0],[.6,.06],[.74,.095],[.9,.06],[.94,0],[1,0]];
 const slope=(W,run,vmax,hwf,tr,nside)=>{ // tr: (x,inward,y)->[x,y,z]
  const n=Math.max(2,Math.round(W/sp)),s=W/n,len=Math.hypot(run,h*vmax),row=near?Math.max(3,Math.round(len/(kind==='san'?.27:.42))):Math.max(3,Math.round(len/1.1));
  for(let i=0;i<n;i++){const x0=-W/2+i*s,xm=x0+s/2;let vm=vmax;if(hwf){for(let k=0;k<1;k++){const need=Math.abs(xm);let lo=0,hi=vmax;if(hwf(vmax)<need-.02){for(let q=0;q<12;q++){const m=(lo+hi)/2;hwf(m)>need?lo=m:hi=m;}vm=lo;}}}
   const nr=Math.max(1,Math.round(row*vm/vmax)),P=[],N=[],U=[],I=[],t0=.8+.2*B.R();const pr=near?prof:(kind==='san'?[[0,.0],[.5,-.02],[.84,.04],[1,0]]:[[0,0],[.55,0],[.75,.09],[.95,0],[1,0]]);const C=[];
   for(let j=0;j<nr;j++){const va=j/nr*vm,vb=(j+1)/nr*vm,lf=near?.035:0,tt=near?t0*(.84+.16*B.R()):t0;
    const pa=tr(xm,va*d/2,H(va)),pb=tr(xm,vb*d/2,H(vb)),t=nrm(sub(pb,pa)),sx=sub(tr(xm+.1,0,0),tr(xm,0,0)),nn=nrm(cross(nrm(sx),t)),up=nn[1]<0?nn.map(q=>-q):nn;
    const b=P.length,m=pr.length;for(const[v,l]of[[va,lf],[vb,0]])for(let k=0;k<m;k++){const x=x0+pr[k][0]*s,q=tr(x,v*d/2,H(v)+Lf(x,v,W/2)),e=pr[k][1]*(s/.3)+l;P.push([q[0]+up[0]*e,q[1]+up[1]*e,q[2]+up[2]*e]);
      const k0=Math.max(0,k-1),k1=Math.min(m-1,k+1),sl=-(pr[k1][1]-pr[k0][1])*(s/.3)/((pr[k1][0]-pr[k0][0])*s),X=nrm(sx);N.push(nrm([up[0]+X[0]*sl,up[1]+X[1]*sl,up[2]+X[2]*sl]));U.push([x*1.0,v*len/vmax]);C.push([tt,tt,tt]);}
    const flip=cross(X3(sx),t);const pos=flip[1]>0;for(let k=0;k<m-1;k++){const a=b+k;pos?I.push(a,a+1,a+m,a+1,a+m+1,a+m):I.push(a,a+m,a+1,a+1,a+m,a+m+1);}
    if(near){const b2=P.length;for(let k=0;k<m;k++){const p=P[b+k];P.push(p);P.push([p[0]-up[0]*.05,p[1]-up[1]*.05,p[2]-up[2]*.05]);const q=t.map(z=>-z);N.push(q,q);U.push(U[b+k],U[b+k]);C.push([tt*.6,tt*.6,tt*.6],[tt*.35,tt*.35,tt*.35]);}for(let k=0;k<m-1;k++){const a=b2+k*2;pos?I.push(a,a+1,a+2,a+1,a+3,a+2):I.push(a,a+2,a+1,a+1,a+2,a+3);}}
   }
   B.raw(mat,P,N,U,I,[1,1,1],null,C);
   if(near){const xr=x0+s*(kind==='san'?.84:.75),q=tr(xr,0,H(0)+Lf(xr,0,W/2)),q2=tr(xr,-.05,H(0)+Lf(xr,0,W/2)),dir=nrm(sub(q2,q)),r=kind==='san'?.045:s*.2;disc(B,mat,[q[0],q[1]+r*.45,q[2]],dir,r);}
  }};
 const X3=a=>nrm(a);
 const fr=(x,i,y)=>[x,y,d/2-i],bk=(x,i,y)=>[-x,y,-d/2+i],rt=(x,i,y)=>[w/2-i,y,-x],lt=(x,i,y)=>[-w/2+i,y,x];
 slope(w,d/2,1,f>0?hw:null,fr);if(sides>=2)slope(w,d/2,1,f>0?hw:null,bk);
 if(f>0&&sides>=3){const hz=v=>d/2-v*d/2;slope(d,d/2*f,f,hz,rt);slope(d,d/2*f,f,hz,lt);}
 // 軒裏と垂木
 const ew=w-.1,ed=d-.1;if(eave){const th=eave;for(const[tr,W,F]of[[fr,w,0],[bk,w,1],...(f>0?[[rt,d,2],[lt,d,3]]:[])]){if(F===1&&sides<2)continue;
   const iv=Math.min(.55,1.9/(d/2));B.surf(trim,Math.max(2,Math.round(W/1.5)),2,(u,v)=>{const vv=v*iv,x=(u-.5)*2*(f>0?Math.min(W/2,W/2-vv*d/2):W/2);const q=tr(x,vv*d/2+.02,H(vv)+Lf(x,vv,W/2)-th);return q;},{flip:1,us:W*.4,vs:2,c:[.55,.5,.5]});
   B.surf(trim,Math.max(2,Math.round(W/1.2)),1,(u,v)=>{const x=(u-.5)*W;return tr(x,.03,H(0)+Lf(x,0,W/2)-.02-(1-v)*th*1.2);},{us:W,vs:.1,c:[.8,.75,.72]});
   if(raf&&near){const nr=Math.round(W/.36);for(let i=0;i<nr;i++){const x=(i+.5)/nr*W-W/2;let b=iv;if(f>0&&Math.abs(x)>W/2-iv*d/2)b=(W/2-Math.abs(x))/(d/2);if(b<.05)continue;const A=tr(x,.07,H(0)+Lf(x,0,W/2)-th-.045),Q=tr(x,b*d/2,H(b)+Lf(x,b,W/2)-th-.045);B.beam(trim,A,Q,.07,.085,{c:[.95,.9,.85]});}}}}
 // 棟
 const top=H(1),rw=f>0?hw(1):w/2,k=o.rs||1;if(rw>.2&&!o.norid){for(let i=0;i<4;i++)B.box(mat,0,top+.03*k+i*.055*k,0,rw*2+(i%2?.0:.05),.045*k,(.34-.035*i)*k,{c:[.8,.8,.8]});B.tube(mat,[[-rw-.05,top+.26*k,0],[0,top+.26*k,0],[rw+.05,top+.26*k,0]],.085*k,8,{c:[.9,.9,.9]});
  for(const g of[1,-1])B.at(g*(rw+.02),top+.12*k,0,g*Math.PI/2,()=>oni(B,mat,k*(o.oni||1)));}
 if(f>0)for(const a of[1,-1])for(const b of[1,-1]){if(sides<3)continue;const pts=[];for(let i=0;i<=8;i++){const v=i/8*f;pts.push([a*(w/2-v*d/2),H(v)+lift*Math.pow(1-v,3)+.1*k,b*(d/2-v*d/2)]);}B.tube(mat,pts,.1*k,7,{c:[.85,.85,.85]});B.tube(mat,pts.map(p=>[p[0],p[1]-.08*k,p[2]]),.15*k,4,{c:[.7,.7,.7]});B.at(pts[0][0],pts[0][1]-.02,pts[0][2],Math.atan2(a,b),()=>oni(B,mat,.55*k));
   B.beam(trim,[pts[0][0]-a*.1,pts[0][1]-.26*k-eave,pts[0][2]-b*.1],[pts[3][0],pts[3][1]-.26*k-eave,pts[3][2]],.13*k,.16*k);}
 // 切妻・入母屋の破風
 if(f<1&&!o.norid){const fx=hw(1),n=8,iv=f;for(const g of[1,-1]){const wall=[];for(let i=0;i<=n;i++){const v=iv+(1-iv)*i/n;wall.push([d/2-v*d/2,H(v)]);}const pts=[...wall,...[...wall].reverse().slice(1).map(p=>[-p[0],p[1]])];if(f>0||o.gwall)B.at(g*(fx-(o.gin??.45)),0,0,g*Math.PI/2,()=>{B.poly(o.gmat||'wood',f>0?pts:[...pts],.04,{c:o.gc||[.7,.65,.6]});o.gable&&o.gable(H(iv),H(1),d/2-iv*d/2);});
   for(const s of[1,-1]){const ps=[];for(let i=0;i<=n;i++){const v=iv*.98+(1-iv*.98)*i/n;ps.push([v,d/2-v*d/2]);}B.surf(trim,n,1,(u,t)=>{const v=ps[Math.round(u*n)];return[g*(fx+.02),H(v[0])-.05-t*.26*k,s*v[1]];},{two:1,us:3,vs:.3,c:o.hc||[.9,.85,.8]});
    const e=ps.map(v=>[g*(fx-.02),H(v[0])+.07*k,s*v[1]]);B.tube(mat,e,.07*k,6,{c:[.9,.9,.9]});}
   B.at(g*(fx+.04),top-.42*k,0,g*Math.PI/2,()=>{B.poly(o.orn||trim,[[0,-.36],[.13,-.2],[.26,-.16],[.2,.05],[.1,.2],[-.1,.2],[-.2,.05],[-.26,-.16],[-.13,-.2]].map(p=>[p[0]*k,p[1]*k]),.05*k,{c:[1,.95,.9]});});}}
}
function disc(B,mat,p,d,r){const a=nrm(cross([0,1,0],d)),b=cross(d,a),P=[p.map((q,i)=>q+d[i]*.03)],N=[d],I=[],U=[[0,0]];for(let i=0;i<=8;i++){const t=i/8*6.2832,c=Math.cos(t)*r,s=Math.sin(t)*r;P.push(p.map((q,j)=>q+d[j]*.02+a[j]*c+b[j]*s));N.push(nrm(d.map((q,j)=>q+(a[j]*c+b[j]*s)/r*.7)));U.push([c,s]);if(i<8)I.push(0,i+1,i+2);}B.raw(mat,P,N,U,I,[.9,.9,.9]);}
export function oni(B,mat,s){B.poly(mat,[[-.22,-.1],[.22,-.1],[.27,.1],[.17,.2],[.2,.42],[.08,.3],[0,.4],[-.08,.3],[-.2,.42],[-.17,.2],[-.27,.1]].map(p=>[p[0]*s,p[1]*s]),.09*s,{c:[.85,.85,.85]});B.ball(mat,0,.1*s,.1*s,.1*s,{sz:.6,seg:8,c:[.95,.95,.95]});for(const g of[1,-1])B.ball(mat,g*.07*s,.15*s,.15*s,.025*s,{seg:6,c:[1,1,1]});}
