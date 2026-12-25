import * as T from 'three';
import {V3,clamp,lerp,sstep,noise,fbm,mat,mesh} from './lib.js';
export const WY=-.8;
const STREAM=[[60,-20,1.2],[30,-6,1.4],[14,6,1.7],[6,13,2.0],[2.9,17,2.3],[2.0,23,2.2],[.9,30,2.1],[0,38,2.6],[-2,50,3],[-9,72,4],[-20,110,5]];
export function streamD(x,z){let best=1e9;for(let i=0;i<STREAM.length-1;i++){const a=STREAM[i],b=STREAM[i+1],dx=b[0]-a[0],dz=b[1]-a[1];const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz));
  const d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)-lerp(a[2],b[2],t);if(d<best)best=d}return best}
export const pathX=z=>3.4+Math.sin(z*.17)*1.2-(z<-6?(z+6)*-.25:0);
export function H(x,z){
  let h=-.28+(fbm(x*.09+3,z*.09)-.47)*1.5+(noise(x*.7,z*.7)-.5)*.14;
  const mound=Math.exp(-(((x-.6)/11)**2+((z-2)/10)**2));h=lerp(h,.06+(noise(x*.5,z*.5)-.5)*.16,clamp(mound*1.35));
  h+=sstep(6.5,17,-x)*2.6+sstep(8,20,x)*2.4;                       // valley sides
  h+=sstep(12,70,-z)*7*(.5+fbm(x*.04,z*.04));
  h+=Math.exp(-(((x-19)/9)**2+((z+46)/11)**2))*9;                  // hazy bluff behind
  const r=Math.hypot(x,z);h+=sstep(55,150,r)*(fbm(x*.014+9,z*.014)*26-7);
  h=h*(1-sstep(30,48,z)*sstep(20,0,Math.abs(x))*.6);
  const m=sstep(260,520,r);if(m>0){const north=sstep(-.2,.9,-z/r);h+=m*(Math.pow(fbm(x*.006,z*.006,5),2.4)*(230+north*200)+10)*(1-sstep(760,900,r)*.6)}
  const sd=streamD(x,z);if(sd<2.2){const bank=sstep(2.2,-.15,sd);h=lerp(h,WY-.12-sstep(.2,-1.8,sd)*.65+(noise(x*3,z*3)-.5)*.16,bank)}
  return h}
export function heightTex(size=512,ext=120){const d=new Float32Array(size*size);for(let j=0;j<size;j++)for(let i=0;i<size;i++)d[j*size+i]=H((i/(size-1)-.5)*ext*2,(j/(size-1)-.5)*ext*2);
  const t=new T.DataTexture(d,size,size,T.RedFormat,T.FloatType);t.magFilter=t.minFilter=T.NearestFilter;t.needsUpdate=true;return t}
function grid(xs,zs,fn){const nx=xs.length,nz=zs.length,pos=new Float32Array(nx*nz*3),msk=new Float32Array(nx*nz*4),idx=[];
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const[p,m]=fn(xs[i],zs[j]);pos.set(p,(j*nx+i)*3);msk.set(m,(j*nx+i)*4)}
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+nx;idx.push(a,b,a+1,a+1,b,b+1)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('msk',new T.BufferAttribute(msk,4));g.setIndex(idx);g.computeVertexNormals();return g}
export function terrain(tex){
  const m=mat({key:'land',roughness:.95,hook:s=>{
    Object.assign(s.uniforms,{gC:{value:tex.ground_c},gN:{value:tex.ground_n},rC:{value:tex.rock_c}});
    s.vertexShader='attribute vec4 msk;varying vec4 vMsk;varying vec3 vN0;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMsk=msk;vN0=normal;');
    s.fragmentShader='uniform sampler2D gC,gN,rC;varying vec4 vMsk;varying vec3 vN0;\n'+s.fragmentShader
     .replace('#include <map_fragment>',`
  vec2 wp=vWP.xz;vec3 gr=texture2D(gC,wp*.42).rgb;vec3 gr2=texture2D(gC,wp.yx*.113+.37).rgb;gr=mix(gr,gr2,smoothstep(.3,.7,vn(wp*.35)));
  float n=fbm2(wp*.55),n2=vn(wp*7.);
  vec3 grass=mix(vec3(.045,.085,.012),vec3(.16,.19,.028),smoothstep(.25,.75,n))*(.6+.8*n2)+gr*.12;
  vec3 col=mix(gr*vec3(.9,.78,.62),grass,smoothstep(.25,.7,vMsk.x+(n-.5)*.9));
  col=mix(col,gr*vec3(1.5,1.2,.85),vMsk.y);                       /* path */
  float st=smoothstep(.62,.85,vn(wp*5.3));
  col=mix(col,mix(vec3(.10,.085,.06),vec3(.25,.2,.13),st)*(.6+.8*vn(wp*17.)),vMsk.z); /* pebble bed */
  float slope=1.-vN0.y;vec3 rk=mix(texture2D(rC,vWP.zy*.11).rgb,texture2D(rC,vWP.xy*.11).rgb,step(abs(vN0.x),abs(vN0.z)))*vec3(1.25,1.08,.9);
  col=mix(col,rk,smoothstep(.22,.45,slope+(n-.5)*.25));
  float far=smoothstep(70.,190.,length(wp));col=mix(col,mix(vec3(.022,.05,.018),vec3(.06,.09,.03),n)*(.7+.6*vn(wp*.8)),far*(1.-smoothstep(.35,.6,slope)));
  float sm=smoothstep(95.,150.,vWP.y+vn(wp*.03)*50.-40.*smoothstep(0.,400.,-wp.y));col=mix(col,vec3(.75,.8,.9),sm*(1.-smoothstep(.45,.8,slope)));
  float nz=smoothstep(.0,1.,(-wp.y-215.)/70.)*smoothstep(.0,1.,(-wp.x-60.)/70.);col=mix(col,vec3(.66,.72,.82)*(.85+.3*vn(wp*.21)),nz*(1.-smoothstep(.5,.85,slope)));
  diffuseColor.rgb*=col;`)
     .replace('#include <normal_fragment_maps>',`
  {vec3 t=texture2D(gN,vWP.xz*.42).xyz*2.-1.;vec3 wn=inverseTransformDirection(normal,viewMatrix);
   wn=normalize(wn+vec3(t.x,0.,-t.y)*.9*(1.-smoothstep(20.,60.,length(vViewPosition))));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`);
  }});
  const fill=(x,z)=>{const sd=streamD(x,z),y=H(x,z);const bed=sstep(.75,-.1,sd);
    const grass=clamp(sstep(.0,1.2,sd)*(1-Math.exp(-(((x-3)/3)**2+((z-5.5)/2)**2))*.9));
    const path=Math.abs(z-24)<50&&z>4&&z<14?sstep(1.1,.2,Math.abs(x-pathX(z)))*.45:0;return[[x,y,z],[grass,path,bed,0]]};
  // near: fine; far: graded rings
  const axis=(fine,step,out)=>{const a=[];for(let v=-fine;v<=fine+1e-6;v+=step)a.push(v);let v=fine,s=step;while(v<out){s*=1.09;v+=s;a.push(Math.min(v,out));a.unshift(-Math.min(v,out))}return a};
  const xs=axis(46,.42,920);const g=grid(xs,xs,fill);
  return mesh(g,m,{cast:false});
}
