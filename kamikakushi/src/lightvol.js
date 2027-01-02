// 提灯の光を立体の格子へ焼く。灯りが何百個あっても、描く時は格子を2回読むだけ。霧の中の光の広がりにも同じ格子を使う。
import * as THREE from 'three';
import {U,LVMAX} from './mats.js';
export function bakeLights(lights,solids,box,cell,far){const[x0,y0,z0,x1,y1,z1]=box,nx=Math.ceil((x1-x0)/cell),ny=Math.ceil((y1-y0)/cell),nz=Math.ceil((z1-z0)/cell),n=nx*ny*nz;
 const occ=new Uint8Array(n),C=new Float32Array(n*3),D=new Float32Array(n*3),ix=(i,j,k)=>i+nx*(j+ny*k);
 for(const s of solids){const a=[Math.max(0,Math.round((s[0]-x0)/cell)),Math.max(0,Math.round((s[1]-y0)/cell)),Math.max(0,Math.round((s[2]-z0)/cell))],b=[Math.min(nx,Math.round((s[3]-x0)/cell)),Math.min(ny,Math.round((s[4]-y0)/cell)),Math.min(nz,Math.round((s[5]-z0)/cell))];
  for(let k=a[2];k<b[2];k++)for(let j=a[1];j<b[1];j++)for(let i=a[0];i<b[0];i++)occ[ix(i,j,k)]=1;}
 for(const[lx,ly,lz,r,g,b,R]of lights){const a0=Math.max(0,Math.floor((lx-R-x0)/cell)),a1=Math.min(nx-1,Math.ceil((lx+R-x0)/cell)),b0=Math.max(0,Math.floor((ly-R-y0)/cell)),b1=Math.min(ny-1,Math.ceil((ly+R-y0)/cell)),c0=Math.max(0,Math.floor((lz-R-z0)/cell)),c1=Math.min(nz-1,Math.ceil((lz+R-z0)/cell)),R2=R*R,lum=r*.4+g*.5+b*.1;
  for(let k=c0;k<=c1;k++){const dz=z0+(k+.5)*cell-lz;for(let j=b0;j<=b1;j++){const dy=y0+(j+.5)*cell-ly;for(let i=a0;i<=a1;i++){const dx=x0+(i+.5)*cell-lx,d2=dx*dx+dy*dy+dz*dz;if(d2>=R2)continue;const id=ix(i,j,k);if(occ[id])continue;let w=1-d2*d2/(R2*R2);w=w*w/(d2+.35);if(w*lum<.0012)continue;
    const d=Math.sqrt(d2),st=Math.floor(d/(cell*1.1));let vis=1;for(let q=1;q<st;q++){const t=q/st;const a=Math.floor((lx+dx*t-x0)/cell),e=Math.floor((ly+dy*t-y0)/cell),f=Math.floor((lz+dz*t-z0)/cell);if(a>=0&&e>=0&&f>=0&&a<nx&&e<ny&&f<nz&&occ[ix(a,e,f)]){vis*=.35;if(vis<.1)break;}}
    w*=vis;const q=id*3;C[q]+=r*w;C[q+1]+=g*w;C[q+2]+=b*w;const l=lum*w/(d+.05);D[q]-=dx*l;D[q+1]-=dy*l;D[q+2]-=dz*l;}}}}
 const A=new Uint8Array(n*4),B=new Uint8Array(n*4);
 for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const id=ix(i,j,k);let r=0,g=0,b=0,x=0,y=0,z=0,m=0;
  const add=q=>{r+=C[q];g+=C[q+1];b+=C[q+2];x+=D[q];y+=D[q+1];z+=D[q+2];m++;};
  if(occ[id]){for(const[a,c,e]of[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const p=i+a,q=j+c,s=k+e;if(p<0||q<0||s<0||p>=nx||q>=ny||s>=nz)continue;const t=ix(p,q,s);if(!occ[t])add(t*3);}}else add(id*3);
  if(!m){B[id*4]=B[id*4+1]=B[id*4+2]=128;continue;}r/=m;g/=m;b/=m;x/=m;y/=m;z/=m;const e=v=>Math.min(255,Math.round(Math.sqrt(v/LVMAX)*255)),L=r*.4+g*.5+b*.1+1e-5;
  A[id*4]=e(r);A[id*4+1]=e(g);A[id*4+2]=e(b);A[id*4+3]=255;const f=v=>Math.max(0,Math.min(255,Math.round((v/L*.5+.5)*255)));B[id*4]=f(x);B[id*4+1]=f(y);B[id*4+2]=f(z);B[id*4+3]=255;}
 const mkT=d=>{const t=new THREE.Data3DTexture(d,nx,ny,nz);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t;};
 if(far){U.uLF.value=mkT(A);U.uFO.value.set(x0,y0,z0);U.uFS.value.set(1/(nx*cell),1/(ny*cell),1/(nz*cell));return;}
 U.uLV.value=mkT(A);U.uLD.value=mkT(B);U.uLO.value.set(x0,y0,z0);U.uLS.value.set(1/(nx*cell),1/(ny*cell),1/(nz*cell));return{cells:n,lights:lights.length};}
