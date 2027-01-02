// 百鬼商店街: 町家を1軒ずつ違う造りで組む。店の中も作る。
import {roof} from './geo.js';
import {LC,WARM,AMB,shapes} from './props.js';
const PI=Math.PI;
// 格子 (縦桟)
function koshi(B,x0,x1,y0,y1,z,gap=.085,m='wood',t=.028){const n=Math.max(2,Math.round((x1-x0)/gap));for(let i=0;i<=n;i++)B.box(m,x0+(x1-x0)*i/n,(y0+y1)/2,z,t,y1-y0,.035);for(const y of[y0,(y0+y1)/2,y1])B.box(m,(x0+x1)/2,y,z-.012,x1-x0,.045,.03);}
// 障子 1枚。灯り k=明るさ
function shoji(B,x0,x1,y0,y1,z,o={}){const k=o.k??1,w=x1-x0,h=y1-y0,cx=(x0+x1)/2,cy=(y0+y1)/2,m=o.m||'wood';if(o.sh)B.pic('signG',cx,cy,z-.012,w,h,o.sh,{c:[k*.75,k*.75,k*.75]});else B.quad('shoji',[x0,y0,z-.012],[x1,y0,z-.012],[x1,y1,z-.012],[x0,y1,z-.012],{uv:[x0*.5+y0,y0*.5,x1*.5+y0,y1*.5],c:[k,k,k]});
 for(const y of[y0,y1])B.box(m,cx,y,z,w,.06,.035);for(const x of[x0,x1])B.box(m,x,cy,z,.045,h,.035);const nx=o.nx??Math.max(2,Math.round(w/.24)),ny=o.ny??Math.max(2,Math.round(h/.26));for(let i=1;i<nx;i++)B.box(m,x0+w*i/nx,cy,z+.004,.014,h,.018);for(let i=1;i<ny;i++)B.box(m,cx,y0+h*i/ny,z+.002,w,.014,.016);}
function boards(B,m,x0,x1,y0,y1,z,v=true,o={}){const d=.03,bw=o.bw||.20;if(v){const n=Math.max(1,Math.round((x1-x0)/bw));for(let i=0;i<n;i++)B.box(m,x0+(x1-x0)*(i+.5)/n,(y0+y1)/2,z+(i%2)*.006,(x1-x0)/n-.006,y1-y0,d,{skip:['z-']});}else{const n=Math.max(1,Math.round((y1-y0)/bw));for(let i=0;i<n;i++)B.box(m,(x0+x1)/2,y0+(y1-y0)*(i+.5)/n,z,x1-x0,(y1-y0)/n+.012,d,{rx:.07,skip:['z-']});}}
// 手すり(欄干)
function ran(B,x0,x1,y,z,h=.75,m='wood',st=0){const n=Math.max(1,Math.round((x1-x0)/1.1));for(let i=0;i<=n;i++)B.box(m,x0+(x1-x0)*i/n,y+h/2,z,.075,h,.075);B.box(m,(x0+x1)/2,y+h,z,x1-x0+.24,.06,.10,{ch:.01});B.box(m,(x0+x1)/2,y+h*.72,z,x1-x0,.035,.04);B.box(m,(x0+x1)/2,y+.10,z,x1-x0,.05,.06);
 for(let i=0;i<n;i++){const a=x0+(x1-x0)*i/n,b=x0+(x1-x0)*(i+1)/n;if(st===0)for(let k=1;k<5;k++)B.box(m,a+(b-a)*k/5,y+h*.41,z,.022,h*.58,.022);else{B.beam(m,[a,y+.12,z],[b,y+h*.7,z],.025,.025);B.beam(m,[b,y+.12,z],[a,y+h*.7,z],.025,.025);}}}
// 1軒。手前(+z)が通り。o: w,type,roof,wall,f2,floors
export function machiya(B,K,L,o){const{w}=o,R=B.R,d=o.d||7,h1=o.h1||2.85,h2=o.h2||2.55,fl=o.floors||2,uv=K.uv,wm=o.wood||'wood',tr=o.trim||'woodB',X=w/2,step=.42;
 B.solid(-X,0,-d,X,8,-4.4);B.solid(-X,h1+.55,-4.5,X,h1+(fl-1)*h2+1.0,-.9);
 B.col(-X,-d,X,o.open?-.15:-.05,-1,20);
 // 土台と柱
 B.box('stone',0,.09,-.05,w,.18,.44,{ch:.03});B.box('stone',0,.09,-d/2,w-.05,.18,d-.3);
 const bays=o.bays||3;for(let i=0;i<=bays;i++){const x=-X+.10+(w-.2)*i/bays;if(o.skipPost&&o.skipPost.includes(i))continue;B.box(wm,x,h1/2+.1,0,.17,h1,.17,{ch:.018,c:[.72,.68,.66]});B.box('stone',x,.16,0,.30,.14,.30,{ch:.03});}
 for(const s of[1,-1]){B.at(s*(X-.03),0,-d/2,s*PI/2,()=>{boards(B,wm,-d/2+.05,d/2-.05,.18,h1+(fl-1)*h2+.4,0,false,{bw:.30});for(let i=0;i<5;i++)B.box(tr,-d/2+d*i/4,(h1+h2)/2,.02,.11,h1+(fl-1)*h2+.5,.06);});}
 B.box(wm,0,2.28,0,w,.20,.15,{ch:.015,c:[.75,.7,.68]});B.box(wm,0,h1+.02,.02,w+.06,.26,.20,{ch:.02,c:[.72,.68,.66]});
 // 庇
 const hd=o.hd||1.5;if(o.hisashi!==0){B.at(0,h1+.02-.26,hd/2-.05,0,()=>{const H=.62;if(o.hisashi==='ita'){for(let i=0;i<Math.round(w/.30);i++)B.box('woodB',-X-.1+(i+.5)*(w+.2)/Math.round(w/.30),H*.5+.08+(i%2)*.014,0,.31,.030,hd*1.10,{rx:.40,c:[.8,.8,.85]});for(const q of[-.45,0,.45])B.box('woodP',0,H*.5+.14-q*.47,q*hd*.9,w+.24,.04,.05,{c:[.45,.38,.32]});for(let i=0;i<w*2.4;i++)B.ball('stoneM',R.r(-X,X),H*.5+.20-(i%3-1)*.47*.45*1.0,((i%3)-1)*hd*.42,.085,{seg:6,sy:.7});}
   else slopeRoof(B,w+.24,hd,H);for(let i=0;i<Math.round(w/.42);i++){const x=-X+.05+(i+.5)*(w-.1)/Math.round(w/.42);B.beam(wm,[x,H-.10,-hd/2],[x,-.07,hd/2-.03],.065,.085,{c:[.9,.85,.8]});}B.box(wm,0,.02,hd/2-.06,w+.22,.10,.06,{c:[.85,.8,.75]});});
  for(let i=0;i<=bays;i++){const x=-X+.10+(w-.2)*i/bays;B.beam(wm,[x,h1-.45,.05],[x,h1-.10,hd*.72],.085,.10);B.box(wm,x,h1-.09,hd*.40,.10,.12,hd*.8);}B.box(wm,0,h1-.04,hd*.70,w+.1,.13,.11,{ch:.012});}
 // 2階・3階
 for(let f=1;f<fl;f++){const y=h1+(f===1?.30:.30+(f-1)*h2),z=-.45*(f>1?1.5:1),top=h1+f*h2+.20,ty=(o.f2&&o.f2[f-1])||'shoji';const wall=o.wall||'wood';
  for(let i=0;i<=bays;i++){const x=-X+.09+(w-.18)*i/bays;B.box(wm,x,(y+top)/2,z,.14,top-y,.14,{ch:.012,c:[.7,.66,.64]});}B.box(wm,0,top-.07,z+.02,w,.18,.16,{ch:.015,c:[.7,.66,.64]});B.box(wm,0,y+.12,z+.01,w,.22,.13,{c:[.75,.7,.68]});
  const bw=(w-.18)/bays;for(let i=0;i<bays;i++){const a=-X+.09+bw*i+.07,b=a+bw-.14,k=(o.lit?o.lit[i%o.lit.length]:1)*(.85+.3*R());const yb=y+.24,yt=top-.16,t=Array.isArray(ty)?ty[i%ty.length]:ty;
   if(t==='shoji'){const sh=o.shadow===i&&f===1?uv[o.shK||'shCat']:null,m=(a+b)/2;if(sh){shoji(B,a,b,yb+.5,yt,z-.04,{k,sh,nx:4,ny:4});}else{shoji(B,a,m+.02,yb+.5,yt,z-.04,{k});shoji(B,m-.02,b,yb+.5,yt,z-.07,{k:k*.92});}boards(B,wm,a,b,yb,yb+.5,z-.05,true);B.box(wm,m,yb+.5,z-.0,b-a,.07,.09);if(k>.45)B.light(m,(yb+yt)/2+.2,z+.5,WARM,.42*k,4);}
   else if(t==='mushiko'){B.box('plaster',(a+b)/2,(yb+yt)/2,z-.06,b-a,yt-yb,.06,{c:o.wc||[1,1,1]});const ya=yb+.35,yc=yt-.3,n=Math.round((b-a-.4)/.15);B.quad('shoji',[a+.2,ya,z-.028],[b-.2,ya,z-.028],[b-.2,yc,z-.028],[a+.2,yc,z-.028],{c:[k,k,k]});for(let q=0;q<=n;q++)B.box('plaster',a+.2+(b-a-.4)*q/n,(ya+yc)/2,z,.065,yc-ya+.06,.10,{ch:.02,c:o.wc||[1,1,1]});for(const q of[ya,yc])B.box('plaster',(a+b)/2,q,z,b-a-.3,.07,.12,{ch:.02,c:o.wc||[1,1,1]});B.light((a+b)/2,(ya+yc)/2,z+.5,WARM,.3*k,3.5);}
   else if(t==='koshi'){B.quad('shoji',[a,yb,z-.07],[b,yb,z-.07],[b,yt,z-.07],[a,yt,z-.07],{c:[k,k,k]});koshi(B,a,b,yb,yt,z,.095,wm);B.light((a+b)/2,(yb+yt)/2,z+.5,WARM,.35*k,3.5);}
   else if(t==='board'){boards(B,wm,a,b,yb,yt,z-.05,i%2>0);const c=(a+b)/2;shoji(B,c-.42,c+.42,yb+.55,yt-.25,z-.01,{k,nx:3,ny:3});for(const q of[.47,-.47])B.box(tr,c+q,(yb+yt)/2+.15,z+.02,.08,yt-yb-.65,.1);B.box(tr,c,yb+.48,z+.05,1.1,.08,.18);B.box(tr,c,yt-.18,z+.04,1.1,.08,.14);B.light(c,(yb+yt)/2+.2,z+.5,WARM,.3*k,3.5);}
   else if(t==='plaster'){B.box('plaster',(a+b)/2,(yb+yt)/2,z-.05,b-a,yt-yb,.06,{c:o.wc||[1,1,1]});const c=(a+b)/2;koshi(B,c-.5,c+.5,yb+.5,yt-.25,z+.03,.10,wm);B.quad('shoji',[c-.5,yb+.5,z-.015],[c+.5,yb+.5,z-.015],[c+.5,yt-.25,z-.015],[c-.5,yt-.25,z-.015],{c:[k,k,k]});for(const q of[yb+.47,yt-.22])B.box(wm,c,q,z+.02,1.14,.08,.12);B.light(c,(yb+yt)/2+.2,z+.5,WARM,.3*k,3.5);}}
  if(o.balc&&f>=1){const zz=z+.62;B.box(wm,0,y+.15,z+.34,w-.1,.07,.75);ran(B,-X+.1,X-.1,y+.16,zz,.72,o.balM||wm,o.balS||0);}
  if(f<fl-1)B.at(0,top+.05,z+.35,0,()=>slopeRoof(B,w+.3,1.1,.42));}
 // 本屋根
 const top=h1+(fl-1)*h2+(fl>1?.22:.35),ov=o.ov||.75,zc=-d/2+(fl>1?-.25:0);
 if(o.roof==='tsuma')B.at(0,top,-d/2+.15,PI/2,()=>{roof(B,{w:d+1.0,d:w+.9,h:(w+.9)*.27,f:0,curve:o.curve??.12,sp:.285,gwall:1,gmat:'plaster',gin:.62,gc:o.wc||[.9,.86,.8],gable:(a,b,c)=>{B.box(wm,0,.12,.10,w+.3,.20,.12);B.box(wm,0,b*.46,.10,w*.52,.14,.10);B.box(wm,0,b*.42,.09,.14,b*.84,.09);for(const s of[1,-1])B.box(wm,s*w*.22,b*.25,.09,.11,b*.5,.08);},oni:1.1});});
 else if(o.roof==='iri')B.at(0,top,-d/2,0,()=>roof(B,{w:w+1.3,d:d+1.5,h:(d+1.5)*.27,f:.45,curve:.34,lift:.22,sp:.285,gmat:'plaster',gc:[.8,.75,.7]}));
 else B.at(0,top,-d/2+.1,0,()=>roof(B,{w:w+(o.gv??.36),d:d+ov*2-.1,h:(d+1.4)*(o.pitch||.24),f:0,curve:.10,sp:.285,sides:1,gwall:1,gmat:wm,gin:.22}));
 // 店の中
 if(o.open!==undefined&&o.open){const y=step,bk=-3.5;B.box('woodP',0,y-.03,bk/2-.45,w-.3,.06,-bk-.7,{c:[.5,.38,.30]});for(let i=0;i<Math.round(w/.3);i++)B.box('woodP',-X+.2+i*.3,y+.005,bk/2-.45,.285,.02,-bk-.7,{c:[.42+.12*R(),.32+.08*R(),.25+.06*R()],axis:2});B.box(wm,0,y-.06,-.72,w-.3,.14,.10);boards(B,wm,-X+.1,X-.1,y,h1,bk,true,{bw:.24});for(const s of[1,-1])B.at(s*(X-.10),0,bk/2,-s*PI/2,()=>boards(B,wm,bk/2,-bk/2,.1,h1,0,false));
  B.box(wm,0,h1+.02,bk/2,w-.2,.05,-bk,{c:[.5,.42,.38]});for(let i=0;i<6;i++)B.box(wm,0,h1-.08,-.3+bk*i/6,w-.2,.13,.09);B.light(0,2.0,-1.6,AMB,o.il||2.6,6.5);B.light(X*.5,1.5,-2.5,AMB,.8,4);B.light(-X*.5,1.5,-2.5,AMB,.8,4);
  o.open(y,bk);}
 else if(o.front)o.front();
 B.at(0,0,hd,0,()=>{});return{top,h1};}
function slopeRoof(B,w,run,h){ // 手前へ下がる片流れの瓦庇。原点=軒先と壁の中間、y0=軒先
 const P=B.chunk;const sp=.28,n=Math.round(w/sp),s=w/n,row=Math.max(3,Math.round(Math.hypot(run,h)/.26));B.at(0,0,-run/2,0,()=>{roof(B,{w,d:run*2,h,f:0,curve:.06,sp:.28,sides:1,trim:'wood',raf:0,rs:.01,eave:.07,orn:'wood',norid:1});});B.box('plaster',0,h+.06,-run/2+.03,w,.14,.10,{ch:.03,c:[.5,.48,.46]});}
export {koshi,shoji,boards,ran};
// 棚
function shelf(B,x,y,z,w,h,n,dp=.32,m='woodP'){const c=[.55,.42,.33];for(const s of[1,-1])B.box(m,x+s*w/2,y+h/2,z,.04,h,dp,{c});for(let i=0;i<=n;i++)B.box(m,x,y+h*i/n,z,w,.03,dp,{c});return i=>y+h*i/n+.016;}
function counter(B,x,y,z,w,h,d,m='wood'){boards(B,m,x-w/2,x+w/2,y,y+h,z+d/2,true,{bw:.16});for(const s of[1,-1])B.at(x+s*w/2,0,z,s*PI/2,()=>boards(B,m,-d/2,d/2,y,y+h,0,true,{bw:.16}));B.box('woodP',x,y+h+.025,z,w+.12,.05,d+.10,{ch:.01,c:[.62,.47,.36]});B.box(m,x,y+.05,z+d/2+.02,w,.10,.04);}
function daiza(B,x,y,z,w,d,tilt=.22,h=.65){ // 店先の傾いた陳列台
 B.at(x,y+h,z,0,()=>B.box('woodP',0,0,0,w,.03,d,{c:[.5,.38,.3]}),1,tilt);for(const s of[1,-1]){B.box('wood',x+s*(w/2-.04),y+h/2+.03,z-d/2+.05,.06,h+.10,.06);B.box('wood',x+s*(w/2-.04),y+h/2-.06,z+d/2-.05,.06,h-.08,.06);}return(u,v)=>[x+u*w/2,y+h+.02-v*d/2*Math.sin(tilt),z+v*d/2*Math.cos(tilt)];}
const CAND=[[.95,.25,.35],[.98,.80,.25],[.40,.80,.55],[.45,.60,.98],[.98,.96,.92],[.85,.45,.9]];
export function buildTown(B,K,L,A){const R=B.R,uv=A.uv,RX=4.55;
 K.roof=roof;const side=(s,z,fn,ch)=>{B.chunk=(s<0?'L':'R')+ch;B.at(s*(RX+1.25),0,z,s<0?PI/2:-PI/2,fn);};
 const G={};
 // ---- 商品 ----
 G.dango=(w)=>(y,bk)=>{counter(B,0,.18,-.42,w-.9,.78,.62);const X=w/2;const top=1.01;for(let k=0;k<4;k++){const px=-X+.95+k*(w-1.9)/3;K.plate(px,top,-.42,.26,[.08,.03,.03]);for(let i=0;i<7;i++)K.dango(px-.18+i*.06,top+.04+(i%2)*.012,-.42,[[[.95,.60,.68],[.96,.94,.86],[.55,.72,.38]],[[.55,.27,.08],[.62,.32,.09],[.5,.22,.06]],[[.96,.94,.86]],[[.25,.14,.12],[.3,.18,.14]]][k]);}
  B.box('black',X-1.2,1.13,-.45,.7,.16,.4,{ch:.01});for(let i=0;i<6;i++)K.dango(X-1.45+i*.10,1.25,-.45,[[.68,.38,.12]]);B.light(X-1.2,1.3,-.3,[1,.3,.08],.5,2);B.box('glow',X-1.2,1.20,-.45,.6,.02,.3,{c:[.9,.25,.05]});
  const f=shelf(B,-X*.45,y,bk+.25,1.7,1.7,4);for(let i=0;i<4;i++)for(let j=0;j<5;j++)K.bowl(-X*.45-.64+j*.32,f(i),bk+.25,.10,[[.15,.25,.5],[.9,.88,.8],[.5,.15,.1]][(i+j)%3]);const g=shelf(B,X*.45,y,bk+.25,1.5,1.7,3);for(let i=0;i<3;i++)for(let j=0;j<3;j++)K.crate(X*.45-.45+j*.45,g(i),bk+.25,.36,.30,.26);};
 G.wagashi=(w)=>(y,bk)=>{const X=w/2;for(let t=0;t<2;t++){const p=daiza(B,-X/2+t*X,.10,-.10,X-.35,.95,.30,.74);for(let i=0;i<6;i++)for(let j=0;j<4;j++){const q=p(-.84+i*.336,-.72+j*.48),c=[[.98,.62,.72],[.95,.92,.80],[.55,.75,.45],[.72,.45,.72],[.95,.70,.30],[.45,.25,.18]][(i+j*2+t)%6];B.box('black',q[0],q[1]+.0,q[2],.25,.03,.19,{rx:.3});for(const a of[-.055,.055])(i+j)%3===0?B.ball('matte',q[0]+a,q[1]+.05,q[2],.048,{sy:.75,seg:9,c}):(i+j)%3===1?B.cyl('matte',q[0]+a,q[1]+.045,q[2],.040,.046,.05,5,{c}):B.box('matte',q[0]+a,q[1]+.045,q[2],.075,.05,.075,{ch:.012,c});}}
  const f=shelf(B,0,y,bk+.25,w-1.2,1.7,4);for(let i=0;i<4;i++)for(let j=0;j<8;j++)B.box('fabric',-(w-1.5)/2+j*(w-1.5)/7,f(i)+.09,bk+.25,.30,.18,.24,{ch:.01,c:CAND[(i*3+j)%6].map(c=>c*.7)});};
 G.gofuku=(w)=>(y,bk)=>{const X=w/2;['kA','kB','kC'].forEach((k,i)=>{const x=-X+1.1+i*(w-2.2)/2;B.at(x,y,-1.9,0,()=>{B.cyl('black',0,1.62,0,.02,.02,1.5,8,{rz:PI/2});for(const s of[1,-1])B.cyl('black',s*.62,.8,0,.022,.022,1.6,8);const S=[[-.72,1.58],[.72,1.58],[.72,.98],[.44,.95],[.40,.10],[-.40,.10],[-.44,.95],[-.72,.98]];B.poly('fabric',S,.05,{c:[[.5,.06,.16],[.05,.12,.30],[.75,.68,.54]][i]});const u=uv[k];B.pic('sign',0,.84,.056,.80,1.48,u);for(const s of[1,-1])B.pic('sign',s*.56,1.28,.056,.32,.60,[u[0],u[1],u[0]+(u[2]-u[0])*.4,u[1]+(u[3]-u[1])*.4]);for(const s of[1,-1])B.beam('fabric',[s*.15,1.58,.065],[-s*.05,1.0,.07],.09,.015,{c:[.95,.9,.8]});});});
  const p=daiza(B,0,.10,-.12,w-.8,.9,.25,.66);for(let i=0;i<Math.round((w-1)/.17);i++){const q=p(-.94+i*1.88/(Math.round((w-1)/.17)-1),0),c=[[.62,.06,.16],[.10,.18,.42],[.85,.70,.32],[.25,.42,.28],[.48,.16,.46],[.90,.84,.74],[.85,.38,.22]][i%7];B.cyl('fabric',q[0],q[1]+.06,q[2],.062,.062,.78,12,{rx:PI/2+.25,c});B.cyl('woodP',q[0],q[1]+.06,q[2],.015,.015,.80,6,{rx:PI/2+.25});}
  const f=shelf(B,0,y,bk+.25,w-.8,1.9,5);for(let i=0;i<5;i++)for(let j=0;j<Math.round((w-1)/.2);j++)B.cyl('fabric',-(w-1.1)/2+j*.2,f(i)+.08,bk+.27,.07,.07,.30,10,{rx:PI/2,c:[[.55,.08,.18],[.1,.2,.4],[.8,.65,.3],[.3,.45,.3],[.8,.78,.7],[.4,.18,.42]][(i*5+j*3)%6]});};
 G.dagashi=(w)=>(y,bk)=>{const X=w/2;for(let t=0;t<2;t++){const p=daiza(B,-X/2+t*X,.08,-.05,X-.4,1.05,.34,.72);for(let i=0;i<5;i++)for(let j=0;j<3;j++){const q=p(-.80+i*.40,-.62+j*.62);B.at(q[0],q[1],q[2],0,()=>{for(const a of[1,-1]){B.box('woodP',0,.04,a*.135,.42,.09,.014,{c:[.6,.45,.3]});B.box('woodP',a*.21,.04,0,.014,.09,.27,{c:[.6,.45,.3]});}for(let n=0;n<9;n++){const c=CAND[R.i(0,5)],a=R.r(-.16,.16),b=R.r(-.10,.10);(i+j)%3?B.ball('gloss',a,.05+R()*.03,b,.034,{seg:6,c}):B.cyl('gloss',a,.055+R()*.02,b,.014,.014,.13,5,{rz:1.5,ry:R()*3,c});}},1,.34);}}
  const f=shelf(B,0,y,bk+.28,w-.9,1.8,3,.36);for(let i=0;i<3;i++)for(let j=0;j<7;j++)K.jar(-(w-1.4)/2+j*(w-1.4)/6,f(i),bk+.28,.14,.34,[CAND[(i+j)%6],CAND[(i+j+2)%6]]);for(let i=0;i<9;i++)K.pinwheel(-X+.6+i*(w-1.2)/8,2.05-(i%2)*.22,.28,.15,i%6,0,0);};
 G.kotto=(w)=>(y,bk)=>{const X=w/2;const C=[[.12,.22,.45],[.85,.83,.76],[.35,.50,.42],[.45,.18,.10],[.08,.07,.09],[.75,.55,.25]];for(let i=0;i<7;i++)K.vase(-X+.55+i*(w-1.1)/6,.18,-.15+.15*Math.sin(i*3),.8+R()*.55,C[i%6],i);const f=shelf(B,-X*.42,y,bk+.3,w*.50,1.9,4,.36);for(let i=0;i<4;i++)for(let j=0;j<5;j++)K.vase(-X*.42-w*.20+j*w*.10,f(i),bk+.3,.40+R()*.22,C[(i*2+j)%6],i+j);
  B.at(X*.48,y,bk+.5,0,()=>{for(let i=0;i<5;i++)for(let j=0;j<4;j++){B.box('woodB',-.53+j*.353,.14+i*.25,.0,.34,.235,.4,{ch:.008});B.ball('gold',-.53+j*.353,.14+i*.25,.21,.02,{seg:6});}K.daruma(-.35,1.28,0,.34);K.daruma(.25,1.28,0,.46);});B.mesh&&B.at(X-.9,.18,-.1,-.3,()=>B.mesh('ceramic',shapes.tanuki(),{c:[.42,.25,.14]}),1.15);B.at(.3,2.15,-.6,0,()=>{B.lathe('gold',[[.02,.0],[.26,.02],[.28,-.06],[.25,-.06]],20,0,0,0,{});},1,1.2);};
 G.omen=(w)=>(y,bk)=>{const X=w/2;let n=0;for(let r=0;r<4;r++)for(let c=0;c<Math.floor((w-.7)/.47);c++){K.mask(-X+.58+c*.47,.86+r*.44,-1.05-.0*r,.37,[0,2,1,4,0,3,5][(n++*3+r)%7]);}koshi(B,-X+.25,X-.25,.45,2.45,-1.14,.47,'woodP',.03);for(let c=0;c<Math.floor((w-.9)/.52);c++)K.mask(-X+.65+c*.52,2.04,.20,.36,[0,0,2,1,0,4][c%6]);const p=daiza(B,0,.08,-.15,w-.8,.8,.5,.55);for(let i=0;i<Math.floor((w-1)/.45);i++){const q=p(-.86+i*1.72/(Math.floor((w-1)/.45)-1),.05);B.at(q[0],q[1]+.05,q[2],0,()=>K.mask(0,.0,0,.40,(i*2)%6),1,-.95);}};
 G.cha=(w)=>(y,bk)=>{const X=w/2;B.at(-X+1.3,.0,-.9,0,()=>{B.cyl('plaster',0,.42,0,.46,.52,.84,20,{c:[.55,.42,.32]});B.lathe('metal',[[0,.80],[.34,.82],[.40,.95],[.34,1.10],[.20,1.14],[.19,1.18],[.06,1.20],[.05,1.24],[0,1.26]],20,0,0,0,{c:[.12,.11,.11]});B.box('glow',0,.35,.50,.34,.24,.03,{c:[1,.35,.06]});B.light(0,.4,.75,[1,.35,.1],1.1,3);});K.steam=K.steam||[];K.steam.push(B.w(-X+1.3,1.3,-.9));
  for(let i=0;i<2;i++){const x=.2+i*1.9;B.box('red',x,.46,.55,1.6,.06,.62,{ch:.01});B.surf('fabric',8,4,(u,v)=>[x+(u-.5)*1.5,.50-(Math.max(0,v-.85)*1.4),.25+v*.64],{flip:1,c:[.75,.05,.06]});for(const a of[1,-1])for(const b of[1,-1])B.box('woodB',x+a*.7,.22,.55+b*.24,.07,.44,.07);K.bowl(x+.2,.50,.5,.065,[.35,.45,.32]);K.plate(x-.15,.50,.5,.13);for(let k=0;k<3;k++)B.ball('matte',x-.20+k*.05,.545,.5,.035,{seg:8,c:[.96,.93,.88]});B.col(x-.8,.2,x+.8,.9,-1,.5);}
  const f=shelf(B,X*.35,y,bk+.25,w*.52,1.7,4);for(let i=0;i<4;i++)for(let j=0;j<6;j++)(i+j)%2?B.cyl('ceramic',X*.35-w*.22+j*w*.088,f(i)+.12,bk+.25,.075,.08,.24,12,{c:[[.10,.30,.18],[.55,.12,.08],[.75,.60,.25]][j%3]}):K.bowl(X*.35-w*.22+j*w*.088,f(i),bk+.25,.09,[.2,.28,.24]);};
 K.fish=[];G.kingyo=(w)=>(y,bk)=>{const X=w/2;const bowl=(x,Y,z,r)=>{B.lathe('glass',[[0,.0],[r*.55,.01],[r*.95,r*.45],[r,r*.85],[r*.8,r*1.35],[r*.62,r*1.5],[r*.74,r*1.62]],20,x,Y,z,{c:[.85,.95,1]});B.lathe('glass',[[r*.55,.02],[r*.93,r*.45],[r*.97,r*.85],[r*.86,r*1.2],[0,r*1.2]],20,x,Y,z,{c:[.25,.60,.85]});for(let i=0;i<7;i++)B.ball('gloss',x+R.r(-.4,.4)*r,Y+.04,z+R.r(-.4,.4)*r,r*.09,{seg:5,c:CAND[i%6]});for(let i=0;i<3;i++)K.fish.push({c:B.w(x,Y+r*.7,z),r:r*.5,s:r*.40,k:R.i(0,2)});B.light(x,Y+r,z+.3,[.3,.65,1],.35,2.2);};
  for(let i=0;i<5;i++)bowl(-X+.7+i*(w-1.4)/4,i%2?.82:1.02,-.25,.19+.03*(i%3));counter(B,0,.18,-.28,w-.7,.60,.55);for(let i=1;i<5;i+=2)B.box('woodB',-X+.7+(i-1)*(w-1.4)/4+(w-1.4)/4*0,.90,-.25,.34,.20,.34);
  B.at(0,.0,.75,0,()=>{const W=2.3;for(const a of[1,-1]){B.box('woodP',0,.22,a*.5,W,.36,.05,{c:[.5,.42,.35]});B.box('woodP',a*W/2,.22,0,.05,.36,1.05,{c:[.5,.42,.35]});}B.box('gloss',0,.12,0,W-.06,.04,.96,{c:[.10,.45,.70]});B.surf('glass',1,1,(u,v)=>[(u-.5)*W,.34,(.5-v)],{c:[.4,.8,1]});for(let i=0;i<16;i++)K.fish.push({c:B.w(R.r(-.8,.8),.24,R.r(-.3,.3)),r:.25,s:.062,k:R.i(0,2)});B.col(-W/2,-.55,W/2,.55,-1,.5);B.light(0,.7,.1,[.35,.7,1],.7,3);});
  const f=shelf(B,0,y,bk+.3,w-1,1.8,3,.4);for(let i=0;i<3;i++)for(let j=0;j<5;j++)if((i+j)%2)bowl(-(w-1.6)/2+j*(w-1.6)/4,f(i),bk+.3,.17);else K.vase(-(w-1.6)/2+j*(w-1.6)/4,f(i),bk+.3,.6,[.2,.45,.7],i);};
 G.furin=(w)=>(y,bk)=>{const X=w/2;for(let r=0;r<4;r++)for(let i=0;i<9;i++)K.chime(-X+.5+i*(w-1)/8,2.14-(r%2)*.12,-.1-r*.55,(i+r)%6);const f=shelf(B,0,y,bk+.3,w-1,1.7,4);for(let i=0;i<4;i++)for(let j=0;j<8;j++)B.lathe('ceramic',[[.09,0],[.105,.06],[.07,.13],[0,.15]],12,-(w-1.5)/2+j*(w-1.5)/7,f(i),bk+.3,{c:CAND[(i+j)%6].map(c=>c*.8)});counter(B,0,.18,-.5,w-1.2,.55,.5);for(let i=0;i<8;i++)B.lathe('glass',[[.09,0],[.11,.07],[.075,.14],[0,.16]],12,-X+1+i*(w-2)/7,.79,-.5,{c:CAND[i%6]});};
 G.kasa=(w)=>(y,bk)=>{const X=w/2;const cs=[[.62,.05,.07],[.25,.10,.42],[.85,.60,.20],[.08,.28,.42],[.82,.78,.70],[.60,.20,.35]];for(let i=0;i<5;i++)K.kasa(-X+.9+i*(w-1.8)/4,1.05+.55*(i%2),-1.5-(i%2)*.6,.68,cs[i],{rx:-1.15,band:1,pole:.5});for(let i=0;i<12;i++){const x=-X+.6+i*(w-1.2)/11;B.at(x,.20,-.25,0,()=>{B.lathe('cloth2',[[.018,.0],[.045,.25],[.05,.62],[.025,.82]],9,0,0,0,{c:cs[i%6]});B.cyl('woodB',0,.45,0,.012,.012,1.0,6);},1,-.12,R.r(-.05,.05));}B.box('woodB',0,.62,-.34,w-.8,.05,.05);};
 G.sake=(w)=>(y,bk)=>{const X=w/2;for(let r=0;r<3;r++)for(let i=0;i<5-r;i++)K.barrel(-X+.95+i*.62+r*.31,-1.5,1,{y:y+r*.66,nc:1,c:[.85,.75,.6]});const f=shelf(B,X*.5,y,bk+.3,w*.38,1.8,4);for(let i=0;i<4;i++)for(let j=0;j<6;j++)B.lathe('ceramic',[[0,0],[.055,0],[.06,.16],[.022,.26],[.024,.33],[0,.33]],10,X*.5-w*.16+j*w*.064,f(i),bk+.3,{c:[[.85,.83,.76],[.1,.2,.16],[.35,.18,.08]][(i+j)%3]});counter(B,X*.3,.18,-.55,w*.5,.75,.5);for(let i=0;i<5;i++)B.lathe('ceramic',[[0,0],[.045,0],[.055,.07],[.02,.13],[.03,.17]],10,X*.3-.7+i*.35,.99,-.55,{c:[.9,.88,.82]});};
 G.soba=(w)=>(y,bk)=>{const X=w/2;counter(B,0,.18,-.45,w-.7,.85,.55);for(let i=0;i<5;i++){const x=-X+.9+i*(w-1.8)/4;K.bowl(x,1.08,-.4,.13,[.10,.06,.08]);B.cyl('matte',x,1.19,-.4,.11,.11,.01,12,{c:[.55,.32,.14]});B.ball('matte',x+.03,1.195,-.39,.04,{sy:.3,seg:7,c:[.95,.7,.72]});(K.steam=K.steam||[]).push(B.w(x,1.25,-.4));}for(let i=0;i<4;i++){const x=-X+1+i*(w-2)/3;B.cyl('woodB',x,.42,.45,.16,.16,.05,14);B.cyl('woodB',x,.2,.45,.04,.05,.4,8);B.col(x-.16,.3,x+.16,.6,-1,.5);}const f=shelf(B,0,y,bk+.25,w-1,1.7,4);for(let i=0;i<4;i++)for(let j=0;j<9;j++)K.bowl(-(w-1.4)/2+j*(w-1.4)/8,f(i),bk+.25,.10,[[.5,.1,.08],[.1,.1,.14],[.85,.8,.7]][(i+j)%3]);};
 // 閉じた正面(宿・湯屋): 格子と玄関
 const closed=(w,k,doorLit=1.1)=>()=>{const X=w/2,b=(w-.2)/3;for(const s of[-1,1]){const a=s*b-b/2+.1,c=s*b+b/2-.1;boards(B,'wood',a,c,.18,.75,-.03,true);B.quad('shoji',[a,.75,-.07],[c,.75,-.07],[c,2.2,-.07],[a,2.2,-.07],{c:[.8,.8,.8]});koshi(B,a,c,.75,2.2,0,.09);B.light(s*b,1.5,.5,WARM,.6,4);}shoji(B,-b/2+.1,0.02,.2,2.18,-.35,{k:doorLit,nx:4,ny:7});shoji(B,-.02,b/2-.1,.2,2.18,-.40,{k:doorLit,nx:4,ny:7});B.box('stone',0,.10,.25,b,.2,.5,{ch:.03});B.light(0,1.3,.4,WARM,1,4.5);K.noren(0,2.16,.12,b-.1,.85,k);};
 const S=[ // 左列 (手前から)
 {s:-1,w:7.2,t:'wagashi',n:'norenP',sg:'sWaga',f2:[['shoji','shoji','shoji']],roof:'hira',balc:0,lit:[1.1,1,1.15],pitch:.26},
 {s:-1,w:5.6,t:'dagashi',n:'norenO',sg:'sDaga',f2:['board'],roof:'tsuma',his:'ita'},
 {s:-1,w:6.6,t:'cha',n:'norenI',sg:'sCha',f2:['shoji'],roof:'hira',balc:1,balS:1,shadow:1,shK:'shCat'},
 {s:-1,w:5.4,t:'kotto',n:'norenM',sg:'sKotto',f2:['mushiko'],wc:[.78,.74,.66],roof:'hira'},
 {s:-1,w:6.8,t:'yado',n:'norenR',sg:'sYado',floors:3,f2:['shoji','koshi'],roof:'iri',balc:1,balM:'red',shadow:0,shK:'shFox',h2:2.35},
 {s:-1,w:5.6,t:'furin',n:'norenB',sg:'sFuu',f2:['plaster'],roof:'hira',his:'ita'},
 {s:-1,w:6.0,t:'soba',n:'norenI',sg:'sSoba',f2:['koshi'],roof:'tsuma'},
 // 右列
 {s:1,w:6.4,t:'dango',n:'norenR',sg:'sDango',floors:1,f2:['board'],roof:'hira',h2:2.2,pitch:.22},
 {s:1,w:6.4,t:'omen',n:'norenM',sg:'sMen',floors:1,f2:['shoji'],roof:'iri'},
 {s:1,w:7.0,t:'gofuku',n:'norenK',sg:'sGofu',f2:['mushiko'],wc:[1,1,1],roof:'hira',h2:2.4},
 {s:1,w:5.6,t:'kingyo',n:'norenB',sg:'sKin',f2:['shoji'],roof:'hira',balc:1,his:'ita'},
 {s:1,w:5.6,t:'kasa',n:'norenP',sg:'sKasa',f2:['plaster'],wc:[.72,.30,.24],roof:'tsuma'},
 {s:1,w:6.8,t:'yu',n:'norenI',sg:'sYu',floors:3,f2:['koshi','shoji'],roof:'iri',balc:1,h2:2.3},
 {s:1,w:5.6,t:'sake',n:'norenR',sg:'sSake',f2:['board'],roof:'hira'}];
 const z0={'-1':7.5,'1':6.3};const shopPos=[];
 S.forEach((c,i)=>{const z=z0[c.s]-c.w/2;z0[c.s]-=c.w+.14;c.z=z;shopPos.push(c);side(c.s,z,()=>{const w=c.w,X=w/2,hd=1.5;
  const closedT=c.t==='yado'||c.t==='yu';machiya(B,K,L,{w,bays:w>6.5?3:c.t==='omen'?2:3,floors:c.floors,f2:c.f2,roof:c.roof,wc:c.wc,balc:c.balc,balM:c.balM,balS:c.balS,h2:c.h2,h1:2.85+(i%3)*.08,hisashi:c.his||1,shadow:c.shadow,shK:c.shK,lit:c.lit||[1,.75,1.1,.2,.95],pitch:c.pitch,open:closedT?0:G[c.t](w),front:closedT?closed(w,c.n):null,skipPost:closedT?null:(w>6.5?[1]:[2]),wood:['wood','woodB','wood','woodR','wood'][i%5]});
  if(!closedT){const nw=w>6.5?w*.58:w*.55;K.noren(-X+.25+nw/2,2.20,.16,nw,.80,c.n);}
  // 看板(屋根の上か軒下)と袖看板
  K.sign(0,h1S(i)+.95,hd*.62-.15,Math.min(2.5,w*.44),.60,c.sg,{rx:-.16});
  // 軒の提灯
  const n=Math.max(2,Math.round(w/1.9)),kinds=[[LC.redS,LC.cream],[LC.redS,LC.stripe],[LC.goju,LC.red],[LC.redS,LC.purple],[LC.red,LC.cream],[LC.white,LC.blue],[LC.matsuri,LC.redS]][i%7];for(let k=0;k<n;k++){const x=-X+.55+(w-1.1)*k/(n-1);L.hang(k%2&&i%2?'long':'round',x,2.58,1.20,kinds[k%2],{s:.92+R()*.22});}
  if(i%2===0)for(let k=0;k<3;k++)K.chime(-X+1.2+k*.5,2.60,1.34,k+i,1.1);
  },'s'+(i%7>>1));});
 function h1S(i){return 2.85+(i%3)*.08;}
 // ---- 原画1の手前の並び ----
 B.chunk='L0';
 B.at(-4.55,0,2.0,0,()=>{});// 招き猫の台
 side(-1,2.5,()=>{B.at(0,0,2.1,.25,()=>{boards(B,'wood',-.75,.75,0,.98,.36,true,{bw:.155});for(const s of[1,-1])B.at(s*.75,0,0,s*PI/2,()=>boards(B,'wood',-.36,.36,0,.98,0,true,{bw:.155}));B.box('woodP',0,1.01,0,1.64,.06,.84,{ch:.014,c:[.6,.45,.35]});B.col(-.8,-.4,.8,.4,-1,1.1);K.maneki(.05,1.04,-.02,-.75,1.22);B.light(.6,1.6,.8,WARM,1.4,3.2);});},'0');
 K.andon(-3.72,3.9,{w:.50,h:.86,p:1.3});K.andon(-3.92,-2.1,{w:.44,h:.84,p:1.2});K.andon(3.95,-.9,{w:.42,h:.72,p:1.2});
 B.chunk='L1';K.cart(-4.15,-4.4,.10);K.kasa(-4.35,1.35,-3.0,1.15,[.58,.03,.09],{rx:.10,rz:-.12,pole:1.7,n:34,band:0});B.cyl('stone',-4.35,.1,-3.0,.3,.34,.2,12);B.light(-4.1,1.5,-3.0,WARM,.9,3);
 K.nobori(-3.95,-7.0,'noboriF',3.6,0,{rz:-.16,H:2.1});K.nobori(-4.0,-20,'noboriR',3.8,.2);K.nobori(3.95,-16,'noboriB',3.6,2.9);K.nobori(4.0,-29,'noboriR',3.8,2.9);K.nobori(-4.0,-34,'noboriF',3.6,.2);
 B.chunk='R0';
 // 右手前: やきもち看板、りんご飴の台、樽
 side(1,2.2,()=>{B.box('woodP',1.0,1.75,.16,.66,2.0,.06,{ch:.01});B.pic('sign',1.0,1.75,.195,.56,1.86,uv.bMochi);},'0');
 B.at(4.35,0,1.2,-PI/2,()=>{const t=.80;B.box('woodP',0,t,0,1.5,.06,.72,{ch:.012,c:[.6,.45,.35]});for(const a of[1,-1])for(const b of[1,-1])B.box('wood',a*.66,t/2,b*.28,.08,t,.08);B.box('wood',0,.3,0,1.4,.05,.6);B.cyl('woodP',-.25,t+.12,0,.30,.34,.18,18,{c:[.8,.66,.48]});for(let r=0;r<3;r++)for(let i=0;i<[9,6,3][r];i++){const a=i/[9,6,3][r]*6.28+r,q=[.24,.14,.04][r];K.ringo(-.25+Math.cos(a)*q,t+.34+r*.085,Math.sin(a)*q,1.25);}K.plate(.42,t+.03,.05,.22);for(let i=0;i<7;i++)B.ball('matte',.42+Math.cos(i*.9)*.10*(i?1:0),t+.09+(i>5?.06:0),.05+Math.sin(i*.9)*.10*(i?1:0),.055,{sy:.7,seg:9,c:[.92,.74,.48]});B.col(-.78,-.4,.78,.4,-1,1);B.light(0,1.5,.5,WARM,.8,2.6);});
 K.barrel(4.05,2.5,1.15);K.barrel(4.45,3.15,1.15);K.barrel(3.95,.05,1.0);
 K.pinwheel(3.55,3.55,-.9,.52,0,-.25,3.4);B.cyl('woodP',3.55,1.75,-.93,.022,.028,3.5,7);
 // 通りの小物
 B.chunk='L2';for(const[x,z,ry]of[[-3.95,-11.6,0],[3.95,-9.6,0],[-3.95,-17.3,0],[3.95,-14.2,0],[-3.95,-24.8,0],[3.95,-22.5,0],[-3.95,-31.0,0],[3.95,-34.0,0],[3.95,-39.2,0],[-3.95,-38.6,0]])K.andon(x,z,{k:R()<.5?'anS':R()<.5?'anK':'anP',h:.72+R()*.16,p:1.15});
 for(const[x,z]of[[-4.1,-13.2],[-4.35,-13.8],[4.15,-19.3],[4.3,-32.0],[4.0,-32.5],[-4.2,-27.4]])K.barrel(x,z,1+R()*.2);
 K.crate(4.2,0,-24.9,.7,.5,.5,.1);K.crate(4.25,.5,-24.9,.5,.4,.4,-.2);K.crate(-4.2,0,-36,.7,.5,.5,.3);
 K.kasa(4.25,1.75,-11.6,1.05,[.50,.12,.52],{rz:.08,pole:2.0,band:1});K.kasa(-4.3,1.8,-15.0,1.15,[.62,.05,.06],{rx:.04,pole:2.1,band:1});K.kasa(4.3,1.85,-26.6,1.1,[.80,.42,.08],{rz:.06,pole:2.1,band:1});
 for(let i=0;i<5;i++)K.pinwheel(i%2?4.15:-4.15,1.6+.3*(i%3),-8.6-i*6.1,.24,i,i%2?-.3:.3,1.6);
 // 通りをまたぐ提灯の列
 const ropes=[[-6.5,7.3],[-16.5,7.6],[-26,7.4],[-40.6,5.6]];ropes.forEach(([z,y],ri)=>{const a=[-5.9,y+.35,z+1.0],b=[5.9,y+.1,z-1.2],n=9+(ri%2)*2,P=[];const at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-1.15*(1-Math.pow(2*t-1,2)),a[2]+(b[2]-a[2])*t];for(let i=0;i<=24;i++)P.push(at(i/24));B.chunk='ST'+ri;B.tube('matte',P,.013,5,{c:[.10,.07,.06]});for(let i=0;i<n;i++){const p=at((i+1)/(n+1));L.hang('round',p[0],p[1],p[2],[LC.redS,LC.cream,LC.pink,LC.redS,LC.white,LC.matsuri][(i+ri)%6],{s:.66,p:.8,r:6.5,sw:1.4});}});
 // 側溝と縁石・店先の敷板
 B.chunk='G';for(const s of[1,-1]){let z=8.5;while(z>-42.4){const l=R.r(.9,1.35);B.box('stone',s*3.52,.055,z-l/2,.26,.15,l-.015,{ch:.025});z-=l;}}
 // 川岸: 石垣、柳の土手の手すり、太鼓橋
 B.chunk='BR';const rz=-48.5,hw=5.2;for(const s of[1,-1]){const z=rz+s*hw;for(let i=0;i<46;i++)for(let j=0;j<5;j++){const w=.95+R()*.25;B.box('stoneM',-22+i*.96+(j%2)*.48,-2.2+j*.46,z+s*(.28-j*.045)+R()*.05,w,.47,.5,{ch:.06,ry:R.r(-.03,.03)});}B.box('stone',0,.02,z+s*.25,46,.16,.7,{ch:.03});for(const q of[1,-1])K.fence(q*3.3,z+s*.3,q*21,z+s*.3,0,0);for(const q of[1,-1])for(let i=0;i<4;i++)K.stoneLantern(q*(6.2+i*4.6),.08,z+s*1.2,.78,0,{p:2.6});}
 const bH=1.55,bL=7.0,arch=t=>bH*(1-Math.pow(t,2));K.bridgeY=z=>{const t=(z-rz)/bL;return Math.abs(t)<1?arch(t):0;};
 const N=44;for(let i=0;i<N;i++){const t=(i+.5)/N*2-1,z=rz+t*bL,y=arch(t),sl=Math.atan2(arch(t+.01)-arch(t-.01),.02*bL);B.box('woodP',0,y-.03,z,5.2,.07,2*bL/N*1.03,{rx:-sl,c:[.95,.50,.38]});}
 for(const s of[1,-1]){const X=s*2.55;const ar=(h,w,d,m,n=30)=>{for(let i=0;i<n;i++){const a=i/n*2-1,b=(i+1)/n*2-1;B.beam(m,[X,arch(a)+h,rz+a*bL],[X,arch(b)+h,rz+b*bL],d,w);}};ar(-.15,.30,.26,'red');ar(.98,.10,.16,'red');ar(.62,.07,.07,'red');ar(.26,.07,.07,'red');const m=14;for(let i=0;i<=m;i++){const t=i/m*2-1,y=arch(t),e=i%7===0||i===m;B.box('red',X,y+(e?.60:.50),rz+t*bL,e?.20:.11,e?1.4:1.05,e?.20:.11,{ch:.015});if(e){B.lathe('gold',[[.12,0],[.125,.06],[.07,.09],[.13,.18],[.10,.28],[0,.42]],14,X,y+1.3,rz+t*bL);B.box('gold',X,y+1.18,rz+t*bL,.215,.06,.215);}}B.col(X-.14,rz-bL,X+.14,rz+bL,-5,9);for(const q of[-.55,0,.55]){B.cyl('red',X*.8,-1.2+arch(q)*.45,rz+q*bL*1.0,.16,.16,2.6+arch(q)*.9,12);}}
 for(const q of[-.55,0,.55])B.box('red',0,arch(q)-.45,rz+q*bL,5.2,.22,.2);
 for(const s of[1,-1])for(const q of[1,-1])K.andon(s*3.25,rz+q*(bL+.5),{w:.46,h:.95,p:1.3,k:'anS',red:1});
 for(const t of[-.9,-.45,0,.45,.9])for(const s of[1,-1])B.light(s*3.3,arch(t)+1.2,rz+t*bL,WARM,3.6,6);for(const s of[1,-1])B.light(s*2.9,1.7,rz+bL+1.6,AMB,4.5,8);B.light(0,3.2,rz+bL+.5,AMB,4.5,8);
 // 橋の先の町なみ
 const S2=[{s:-1,w:6.2,t:'soba',n:'norenR',sg:'sSoba',f2:['shoji'],roof:'hira',balc:1},{s:-1,w:6.4,t:'omen',n:'norenM',sg:'sMen',f2:['mushiko'],roof:'tsuma',wc:[.85,.8,.72]},{s:-1,w:6.0,t:'sake',n:'norenI',sg:'sSake',f2:['koshi'],roof:'hira'},{s:1,w:6.2,t:'furin',n:'norenP',sg:'sFuu',f2:['koshi'],roof:'tsuma'},{s:1,w:6.4,t:'dagashi',n:'norenO',sg:'sDaga',f2:['shoji'],roof:'hira',balc:1,shadow:2,shK:'shCat'},{s:1,w:6.0,t:'dango',n:'norenR',sg:'sDango',f2:['board'],roof:'hira'}];
 const z2={'-1':-63.5,'1':-63.5};S2.forEach((c,i)=>{const z=z2[c.s]-c.w/2;z2[c.s]-=c.w+.16;shopPos.push({...c,z});B.chunk='T'+c.s;B.at(c.s*(RX+1.9),0,z,c.s<0?PI/2:-PI/2,()=>{const w=c.w,X=w/2;machiya(B,K,L,{w,bays:3,f2:c.f2,roof:c.roof,wc:c.wc,balc:c.balc,hisashi:i%2?'ita':1,shadow:c.shadow,shK:c.shK,lit:[1,.8,1.05],open:G[c.t](w),skipPost:[1],wood:['woodR','wood','woodB'][i%3]});K.noren(-.3,2.2,.16,w*.5,.8,c.n);K.sign(0,3.8,.78,2.4,.58,c.sg,{rx:-.16});for(let k=0;k<3;k++)L.hang('round',-X+.6+k*(w-1.2)/2,2.58,1.2,[LC.redS,LC.cream,LC.goju][(k+i)%3],{s:1});});});
 B.chunk='T';for(const z of[-66,-72.5,-79])for(const s of[1,-1])K.andon(s*4.5,z,{k:z===-72.5?'anK':'anS',p:1.2});
 for(const z of[-70,-77.5]){const P=[];for(let i=0;i<=20;i++){const t=i/20;P.push([-6.2+12.4*t,5.6-1.0*(1-Math.pow(2*t-1,2)),z]);}B.tube('matte',P,.013,5,{c:[.1,.07,.06]});for(let i=1;i<10;i++){const q=P[i*2];L.hang('round',q[0],q[1],q[2],[LC.redS,LC.cream,LC.pink][i%3],{s:.66,p:.8,r:6});}}
 // 通りの始まり: 木戸の宿(振り返った時の景色)
 B.chunk='E0';for(const s of[1,-1])side(s,9.95,()=>{machiya(B,K,L,{w:4.7,bays:3,f2:[s>0?'shoji':'koshi'],roof:s>0?'hira':'tsuma',front:closed(4.7,s>0?'norenO':'norenB'),hisashi:s>0?1:'ita'});K.sign(0,3.8,.78,1.8,.5,s>0?'sCha':'sYado',{rx:-.16});for(const q of[1,-1])L.hang('round',q*1.6,2.58,1.2,LC.redS,{s:1});},'e');B.chunk='E0';B.at(0,0,13.2,PI,()=>{machiya(B,K,L,{w:9.4,bays:3,floors:3,f2:['shoji','koshi'],roof:'iri',balc:1,balM:'red',h2:2.35,shadow:1,shK:'shFox',lit:[1.1,.9,1.1],front:closed(9.4,'norenK'),wood:'woodR'});K.sign(0,3.9,.8,2.6,.62,'sYado',{rx:-.16});for(let k=0;k<5;k++)L.hang('round',-3.8+k*1.9,2.58,1.2,[LC.redS,LC.cream][k%2],{s:1});for(const s of[1,-1])K.andon(s*2.3,1.7,{k:'anS',p:1.2});});
 K.shops=shopPos;K.rz=rz;K.hw=hw;
 // 脇道をふさぐ札(次の段階で川・広場・森へつながる所)
 for(const[x,z,ry]of[[-9.5,-41.3,PI/2],[9.5,-41.3,-PI/2],[-9.5,-57.0,PI/2],[9.5,-57.0,-PI/2]])B.at(x,0,z,ry,()=>{for(let i=0;i<9;i++){B.cyl('woodP',-1.1+i*.275,.65,0,.035,.035,1.3,7,{c:[.45,.5,.25]});}for(const y of[.35,.95])B.cyl('woodP',0,y,.05,.03,.03,2.5,7,{rz:PI/2,c:[.5,.52,.28]});B.box('woodP',0,1.05,.10,.86,.42,.04,{ch:.01});B.pic('sign',0,1.05,.125,.8,.37,uv.mado);B.light(0,1.5,.6,WARM,.5,3);});
}
