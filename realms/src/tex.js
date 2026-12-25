import * as T from 'three';
import {RNG,TAU} from './lib.js';
const cv=n=>{const c=document.createElement('canvas');c.width=c.height=n;return[c,c.getContext('2d',{willReadFrequently:true})]};
/* alpha mip chain that keeps coverage so foliage doesn't thin out with distance */
function cutout(c,aniso=4){
  const cover=(d,k)=>{let n=0;for(let i=3;i<d.length;i+=4)if(d[i]*k>127)n++;return n/(d.length/4)};
  const g=c.getContext('2d');const base=g.getImageData(0,0,c.width,c.height);const want=cover(base.data,1);
  // bleed colour under transparent texels
  let r=0,gg=0,b=0,n=0;const d=base.data;for(let i=0;i<d.length;i+=4)if(d[i+3]>200){r+=d[i];gg+=d[i+1];b+=d[i+2];n++}
  for(let i=0;i<d.length;i+=4)if(d[i+3]<8){d[i]=r/n;d[i+1]=gg/n;d[i+2]=b/n}
  const lv=img=>{const x=document.createElement('canvas');x.width=img.width;x.height=img.height;x.getContext('2d').putImageData(img,0,0);return x};
  const mips=[base];let cur=base;
  while(cur.width>1){const w=cur.width>>1,o=new ImageData(w,w),s=cur.data,W=cur.width;
    for(let y=0;y<w;y++)for(let x=0;x<w;x++){const p=[(y*2*W+x*2)*4,(y*2*W+x*2+1)*4,((y*2+1)*W+x*2)*4,((y*2+1)*W+x*2+1)*4];for(let k=0;k<4;k++)o.data[(y*w+x)*4+k]=(s[p[0]+k]+s[p[1]+k]+s[p[2]+k]+s[p[3]+k])/4}
    mips.push(o);cur=o}
  const out=mips.map((m,i)=>{if(i){let lo=.6,hi=4;for(let t=0;t<10;t++){const k=(lo+hi)/2;cover(m.data,k)>want?hi=k:lo=k}const k=lo,q=new ImageData(new Uint8ClampedArray(m.data),m.width,m.height);for(let j=3;j<q.data.length;j+=4)q.data[j]*=k;return lv(q)}return lv(m)});
  const t=new T.Texture(out[0]);t.mipmaps=out;t.generateMipmaps=false;t.minFilter=T.LinearMipmapLinearFilter;t.colorSpace=T.SRGBColorSpace;t.anisotropy=aniso;t.premultiplyAlpha=false;t.needsUpdate=true;return t}
function leafShape(g,x,y,a,len,w,col,R,kind){
  g.save();g.translate(x,y);g.rotate(a);const[h,s,l]=col;const li=l+R.s(7);
  const gr=g.createLinearGradient(0,-w,len,w);gr.addColorStop(0,`hsl(${h+R.s(6)},${s}%,${li-6}%)`);gr.addColorStop(.55,`hsl(${h},${s}%,${li+3}%)`);gr.addColorStop(1,`hsl(${h-6},${s}%,${li+7}%)`);
  g.fillStyle=gr;g.beginPath();
  if(kind==='heart'){g.moveTo(0,0);g.bezierCurveTo(-len*.2,-w*1.3,len*.55,-w,len,0);g.bezierCurveTo(len*.55,w,-len*.2,w*1.3,0,0)}
  else{g.moveTo(0,0);g.bezierCurveTo(len*.25,-w,len*.72,-w*.8,len,0);g.bezierCurveTo(len*.72,w*.8,len*.25,w,0,0)}
  g.fill();g.strokeStyle=`hsla(${h-10},${s}%,${li+18}%,.55)`;g.lineWidth=Math.max(1,w*.09);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(len*.5,R.s(w*.2),len*.92,0);g.stroke();g.restore()}
/* a hanging spray: twigs from the centre with many leaves */
export function sprayTex(seed,{col=[82,55,30],n=130,len=44,w=13,kind='oval',twig='#3c2b18',size=512,reach=.46}={}){
  const R=RNG(seed),[c,g]=cv(size),m=size/2;g.lineCap='round';
  const tw=[];for(let i=0;i<9;i++){const a=i/9*TAU+R.s(.3),l=size*reach*R.r(.6,.92);const ex=m+Math.cos(a)*l,ey=m+Math.sin(a)*l,qx=m+Math.cos(a+R.s(.5))*l*.55,qy=m+Math.sin(a+R.s(.5))*l*.55;tw.push([qx,qy,ex,ey,a]);g.strokeStyle=twig;g.lineWidth=3.5;g.beginPath();g.moveTo(m,m);g.quadraticCurveTo(qx,qy,ex,ey);g.stroke()}
  for(let i=0;i<n;i++){const t=tw[i%tw.length],u=Math.pow(R(),.6);const x=(1-u)*(1-u)*m+2*u*(1-u)*t[0]+u*u*t[2],y=(1-u)*(1-u)*m+2*u*(1-u)*t[1]+u*u*t[3];
    const shade=(i/n-.5)*12;leafShape(g,x+R.s(14),y+R.s(14),t[4]+R.s(1.5),len*R.r(.7,1.2),w*R.r(.75,1.2),[col[0]+R.s(8),col[1],col[2]+shade],R,kind)}
  return cutout(c)}
export function needleTex(seed,{col=[95,35,20],size=512}={}){
  const R=RNG(seed),[c,g]=cv(size);g.lineCap='round';
  const twig=(x0,y0,x1,y1,w,ln)=>{g.strokeStyle='#33261a';g.lineWidth=w;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();
    const dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
    for(let s=0;s<L;s+=2.6){const x=x0+dx*s/L,y=y0+dy*s/L;for(const side of[-1,1]){const aa=a+side*R.r(.55,1.15),l=ln*R.r(.7,1.15)*(1-.35*s/L);g.strokeStyle=`hsl(${col[0]+R.s(10)},${col[1]}%,${col[2]+R.s(8)+(side<0?5:0)}%)`;g.lineWidth=2.3;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(aa)*l,y+Math.sin(aa)*l);g.stroke()}}};
  twig(20,size/2,size-25,size/2,6,44);
  for(let i=0;i<13;i++){const x=40+i*size*.066,side=i%2?1:-1,l=(size-x)*R.r(.34,.55)+40;const a=side*R.r(.55,.85);twig(x,size/2,x+Math.cos(a)*l,size/2+Math.sin(a)*l,3,34)}
  return cutout(c)}
export function flowerTex(petal,centre,seed){const R=RNG(seed),[c,g]=cv(128);
  for(let k=0;k<6;k++){const x=30+R()*68,y=30+R()*68,r=R.r(13,21),n=5+R.i(2),a0=R()*TAU;
    for(let i=0;i<n;i++){g.save();g.translate(x,y);g.rotate(a0+i/n*TAU);g.fillStyle=petal;g.beginPath();g.ellipse(r*.55,0,r*.55,r*.32,0,0,TAU);g.fill();g.restore()}
    g.fillStyle=centre;g.beginPath();g.arc(x,y,r*.22,0,TAU);g.fill()}
  return cutout(c)}
export function barkWhiteTex(){const R=RNG(8),[c,g]=cv(512);g.fillStyle='#cfc9bb';g.fillRect(0,0,512,512);
  for(let i=0;i<2600;i++){g.fillStyle=`hsla(${R.r(30,60)},${R.r(5,18)}%,${R.r(45,88)}%,.5)`;g.fillRect(R()*512,R()*512,R.r(2,26),R.r(1,3))}
  for(let i=0;i<150;i++){const x=R()*512,y=R()*512,w=R.r(8,70),h=R.r(2,7);g.fillStyle=`rgba(38,32,26,${R.r(.45,.95)})`;for(const ox of[0,-512]){g.beginPath();g.ellipse(x+ox,y,w/2,h/2,R.s(.08),0,TAU);g.fill()}}
  for(let i=0;i<14;i++){const x=R()*512,y=R()*512;g.fillStyle='rgba(30,25,20,.85)';g.beginPath();g.moveTo(x-R.r(18,34),y+R.r(8,18));g.lineTo(x,y-R.r(5,12));g.lineTo(x+R.r(18,34),y+R.r(8,18));g.lineTo(x,y+3);g.fill()}
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
export function dotTex(){const[c,g]=cv(64);const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new T.CanvasTexture(c)}
