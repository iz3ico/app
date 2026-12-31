'use strict';
/* ===== ドット絵の土台：1 = ゲームの1ドット ===== */
const C={ink:'#0c0914',ink2:'#171122',
 d0:'#1c1019',d1:'#2a1720',d2:'#3b2127',d3:'#54302d',d4:'#744536',d5:'#9a6244',d6:'#c48c5e',
 w0:'#2c0c1b',w1:'#4a1126',w2:'#6e1a33',w3:'#932843',w4:'#ba4358',w5:'#d9737a',
 g0:'#4a2e1e',g1:'#7d5428',g2:'#b5823c',g3:'#e0b35c',g4:'#ffe09a',g5:'#fff4cf',
 i0:'#5c4650',i1:'#87696a',i2:'#b39488',i3:'#d8bda3',i4:'#f1dfc3',i5:'#fff8e6',
 n0:'#10101f',n1:'#191a33',n2:'#272a4d',n3:'#3b4070',n4:'#5b639a',n5:'#8f9ac6',
 s0:'#33232f',s1:'#463240',s2:'#5d4552',s3:'#7a5f68',s4:'#9b7f82',s5:'#c0a6a0',
 l0:'#15211f',l1:'#22362c',l2:'#345038',l3:'#527048',l4:'#7f9a5c',l5:'#b3c27c',
 r3:'#c9566b',r4:'#e88b93',r5:'#ffc4bd'};
function mk(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
let _seed=1;function srand(s){_seed=s>>>0||1}
function rnd(){_seed^=_seed<<13;_seed>>>=0;_seed^=_seed>>>17;_seed^=_seed<<5;_seed>>>=0;return _seed/4294967296}
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
class G{
 constructor(w,h){if(w instanceof HTMLCanvasElement){this.c=w}else this.c=mk(w,h);this.w=this.c.width;this.h=this.c.height;this.x=this.c.getContext('2d',{willReadFrequently:true});this.x.imageSmoothingEnabled=false;this.ox=0;this.oy=0}
 at(x,y){this.ox=x;this.oy=y;return this}
 r(x,y,w,h,c){if(w<=0||h<=0)return this;this.x.fillStyle=c;this.x.fillRect(Math.round(x+this.ox),Math.round(y+this.oy),Math.round(w),Math.round(h));return this}
 px(x,y,c){return this.r(x,y,1,1,c)}
 pts(a,c){for(const p of a)this.r(p[0],p[1],p[2]||1,p[3]||1,c);return this}
 l(x0,y0,x1,y1,c,t=1){x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;for(;;){this.r(x0,y0,t,t,c);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}return this}
 e(cx,cy,rx,ry,c){for(let y=-Math.ceil(ry);y<=ry;y++){const k=1-(y*y)/((ry+.3)*(ry+.3));if(k<0)continue;const w=Math.round(rx*Math.sqrt(k));this.r(cx-w,cy+y,w*2+1,1,c)}return this}
 eo(cx,cy,rx,ry,c){let p=null;for(let y=-Math.ceil(ry);y<=ry;y++){const k=1-(y*y)/((ry+.3)*(ry+.3));if(k<0)continue;const w=Math.round(rx*Math.sqrt(k));const q=p===null?0:Math.min(p,w-1);const q2=y>0?w:q;const nk=1-((y+1)*(y+1))/((ry+.3)*(ry+.3));const nw=nk<0?0:Math.round(rx*Math.sqrt(nk));const a=y<=0?Math.max(1,w-q):Math.max(1,w-nw);this.r(cx-w,cy+y,a,1,c);this.r(cx+w-a+1,cy+y,a,1,c);p=w}return this}
 p(pt,c){let a=1e9,b=-1e9;for(const p of pt){a=Math.min(a,p[1]);b=Math.max(b,p[1])}for(let y=Math.floor(a);y<=b;y++){const s=[];for(let i=0;i<pt.length;i++){const A=pt[i],B=pt[(i+1)%pt.length];const yy=y+.5;if((A[1]<=yy&&B[1]>yy)||(B[1]<=yy&&A[1]>yy))s.push(A[0]+(yy-A[1])/(B[1]-A[1])*(B[0]-A[0]))}s.sort((m,n)=>m-n);for(let i=0;i+1<s.length;i+=2){const x0=Math.round(s[i]),x1=Math.round(s[i+1]);this.r(x0,y,x1-x0,1,c)}}return this}
 box(x,y,w,h,c,o=C.ink){return this.r(x,y,w,h,o).r(x+1,y+1,w-2,h-2,c)}
 /* 面取りの板：上と左が明るい */
 bev(x,y,w,h,hi,c,lo,o=C.ink){this.box(x,y,w,h,c,o);this.r(x+1,y+1,w-2,1,hi).r(x+1,y+h-2,w-2,1,lo).r(x+1,y+1,1,h-2,hi).r(x+w-2,y+1,1,h-2,lo);return this}
 panel(x,y,w,h,hi,c,lo){/* へこんだ板 */this.r(x,y,w,h,c).r(x,y,w,1,lo).r(x,y,1,h,lo).r(x,y+h-1,w,1,hi).r(x+w-1,y,1,h,hi);return this}
 bands(x,y,w,h,cs){const n=cs.length;for(let i=0;i<n;i++){const a=Math.round(h*i/n),b=Math.round(h*(i+1)/n);this.r(x,y+a,w,b-a,cs[i])}return this}
 d(s,x,y,flip){const c=s.c||s;const X=Math.round(x+this.ox),Y=Math.round(y+this.oy);if(flip){this.x.save();this.x.translate(X+c.width,Y);this.x.scale(-1,1);this.x.drawImage(c,0,0);this.x.restore()}else this.x.drawImage(c,X,Y);return this}
 outline(col=C.ink){const w=this.w,h=this.h,im=this.x.getImageData(0,0,w,h),a=im.data,o=[];const A=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&a[(y*w+x)*4+3]>20;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!A(x,y)&&(A(x-1,y)||A(x+1,y)||A(x,y-1)||A(x,y+1)))o.push([x,y]);for(const p of o){this.x.fillStyle=col;this.x.fillRect(p[0],p[1],1,1)}return this}
 a(v){this.x.globalAlpha=v;return this}
}
const _cache={};
function spr(name,w,h,f){return _cache[name]||(_cache[name]=(()=>{const g=new G(w,h);srand(name.length*977+w*31+h);f(g);return g.c})())}
