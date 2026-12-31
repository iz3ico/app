// ===== エンジン =====
const W=384,H=216,Q=s=>document.querySelector(s),clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.imageSmoothingEnabled=false;return[c,x]};
const cv=Q('#game'),cx=cv.getContext('2d');cx.imageSmoothingEnabled=false;
const IMG={};
function loadAll(){return Promise.all(Object.entries(ASSETS.img).map(([k,s])=>new Promise((ok,ng)=>{const i=new Image();i.onload=()=>{IMG[k]=i;ok()};i.onerror=ng;i.src=s})))}
/* ---- 文字 ---- */
const FI={};[...ASSETS.chars].forEach((c,i)=>FI[c]=i);const fcache={};
function fontOf(col){if(fcache[col])return fcache[col];const[c,x]=mk(IMG.font.width,IMG.font.height);x.drawImage(IMG.font,0,0);x.globalCompositeOperation='source-in';x.fillStyle=col;x.fillRect(0,0,c.width,c.height);return fcache[col]=c}
const cw=c=>c.charCodeAt(0)<256?8:16,tw=s=>{let w=0;for(const c of s)w+=cw(c);return w};
function text(c,s,x,y,col='#fff',sh){x|=0;y|=0;if(sh){text(c,s,x+1,y+1,sh)}const f=fontOf(col);for(const ch of s){const i=FI[ch];if(i!==undefined&&ch!==' '&&ch!=='　')c.drawImage(f,(i%64)*16,(i>>6)*18,16,18,x,y,16,18);x+=cw(ch)}}
const ctext=(c,s,x,y,col,sh)=>text(c,s,x-tw(s)/2,y,col,sh);
const NG='、。」』）！？…ー―ぁぃぅぇぉっゃゅょァィゥェォッャュョ';
function wrap(s,w){const out=[];for(const p of s.split('\n')){let l='',n=0;for(const c of p){if(n+cw(c)>w&&!(NG.includes(c)&&n+cw(c)<=w+16)){out.push(l);l='';n=0}l+=c;n+=cw(c)}out.push(l)}return out}
/* ---- 入力 ---- */
const Key={},Hit={};let lastInput='key';const stick={x:0,y:0,on:0};
const KM={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down',KeyZ:'ok',Enter:'ok',Space:'ok',KeyE:'ok',KeyX:'atk',KeyJ:'atk',KeyC:'menu',Escape:'menu',KeyM:'menu',ShiftLeft:'run',ShiftRight:'run'};
function press(k){if(!Key[k])Hit[k]=1;Key[k]=1}function release(k){Key[k]=0}
addEventListener('keydown',e=>{const k=KM[e.code];if(!k)return;e.preventDefault();Snd.init();lastInput='key';if(!e.repeat)press(k)});addEventListener('keyup',e=>{const k=KM[e.code];if(k)release(k)});
addEventListener('blur',()=>{for(const k in Key)Key[k]=0;stick.x=stick.y=0});
const padPrev={};function pollPad(){const g=[...(navigator.getGamepads?.()||[])].find(p=>p&&p.connected);if(!g)return;const b=i=>!!(g.buttons[i]&&g.buttons[i].pressed),ax=g.axes[0]||0,ay=g.axes[1]||0;
 const m={left:b(14)||ax<-.4,right:b(15)||ax>.4,up:b(12)||ay<-.4,down:b(13)||ay>.4,ok:b(0),atk:b(2)||b(5),menu:b(9)||b(3),run:b(1)||b(7)||Math.hypot(ax,ay)>.92};
 for(const k in m){if(m[k]&&!padPrev[k]){lastInput='pad';Snd.init();press(k)}if(!m[k]&&padPrev[k])release(k);padPrev[k]=m[k]}}
const isTouch=matchMedia('(pointer:coarse)').matches;if(isTouch){document.body.classList.add('touch');lastInput='touch'}
function setupTouch(){
 const st=Q('#stick'),kn=Q('#knob');let id=null;
 const mv=e=>{const r=st.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/R,y=(e.clientY-r.top-R)/R;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}kn.style.transform=`translate(${x*R*.55}px,${y*R*.55}px)`;const q=Math.min(l,1);
  const on={left:x<-.35&&q>.28,right:x>.35&&q>.28,up:y<-.42&&q>.3,down:y>.42&&q>.3,run:q>.82};for(const k in on)on[k]?press(k):release(k)};
 const end=e=>{if(e.pointerId!==id)return;id=null;kn.style.transform='';['left','right','up','down','run'].forEach(release)};
 st.addEventListener('pointerdown',e=>{e.preventDefault();Snd.init();lastInput='touch';id=e.pointerId;try{st.setPointerCapture(id)}catch(_){}mv(e)});st.addEventListener('pointermove',e=>{if(e.pointerId===id)mv(e)});st.addEventListener('pointerup',end);st.addEventListener('pointercancel',end);
 document.querySelectorAll('[data-k]').forEach(b=>{const k=b.dataset.k;b.addEventListener('pointerdown',e=>{e.preventDefault();Snd.init();lastInput='touch';press(k);b.classList.add('on')});for(const t of['pointerup','pointercancel','pointerleave'])b.addEventListener(t,()=>{release(k);b.classList.remove('on')})});
 cv.addEventListener('pointerdown',e=>{e.preventDefault();Snd.init();if(e.pointerType==='touch'){lastInput='touch';document.body.classList.add('touch')}const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W,y=(e.clientY-r.top)/r.height*H;
  for(let i=hits.length-1;i>=0;i--){const h=hits[i];if(x>=h[0]&&x<h[0]+h[2]&&y>=h[1]&&y<h[1]+h[3]){h[4](x);return}}
  if(dlg||UI.any)Hit.ok=1});
 addEventListener('contextmenu',e=>e.preventDefault());
 document.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
}
let hits=[];
function fit(){const d=devicePixelRatio||1,T=document.body.classList.contains('touch'),w=innerWidth,h=innerHeight,port=h>w;let aw=w,ah=h;if(T&&port)ah=Math.min(h,h-250);
 let s=Math.max(1,Math.floor(Math.min(aw*d/W,ah*d/H)));cv.style.width=W*s/d+'px';cv.style.height=H*s/d+'px';document.body.classList.toggle('port',port)}
addEventListener('resize',fit);addEventListener('orientationchange',()=>setTimeout(fit,200));
/* ---- 状態 ---- */
const newG=()=>({ch:0,map:'room',world:'flower',x:112,y:146,dir:1,view:'side',hp:5,f:{},kills:[],heaps:[],time:'day',play:0});
let G=newG(),P={},ents=[],parts=[],floats=[],dlg=null,scene='boot',tok=0,busy=0,T0=0,cam={x:0,y:0},shake=0,fade=1,fadeCol='#07050f',flash=0,stop=0,mix=0,card=null,center=null,glitch=0,cine=0,saveMsg=0,autoT=0,SPEED=1;
const CFG={bgm:.7,amb:.7,sfx:.8,voice:.6,speed:1,shake:1};
const LV=()=>G.ch<=1?1:G.ch===3?2:3;
/* ---- セーブ ---- */
const SK='hananishizumu_v1';let store={};try{store=JSON.parse(localStorage.getItem(SK))||{}}catch(e){}
Object.assign(CFG,store.cfg||{});const flush=()=>{store.cfg=CFG;try{localStorage.setItem(SK,JSON.stringify(store));return true}catch(e){return false}};
const snap=()=>{const s=JSON.parse(JSON.stringify(G));s.x=P.x|0;s.y=P.y|0;s.dir=P.dir;s.view=P.view;s.at=Date.now();return s};
function save(slot){store[slot]=snap();const ok=flush();if(slot==='auto')autoT=ok?1.4:0;return ok}
/* ---- 世界の画像 ---- */
const cache={};
function grade(c,x,f){const d=x.getImageData(0,0,c.width,c.height),a=d.data;for(let i=0;i<a.length;i+=4){const l=a[i]*.35+a[i+1]*.45+a[i+2]*.2,k=f.s;a[i]=((a[i]*k+l*(1-k))*f.c[0])/6*6|0;a[i+1]=((a[i+1]*k+l*(1-k))*f.c[1])/6*6|0;a[i+2]=((a[i+2]*k+l*(1-k))*f.c[2])/6*6|0}x.putImageData(d,0,0)}
const REAL={s:.34,c:[.56,.6,.74]},DARK={s:.28,c:[.36,.38,.54]},ODD={s:.72,c:[.97,.95,.98]};
function mapImg(m,w){const k=m+w+(w==='flower'?LV():'')+(w==='dream'&&G.ch===4?'o':'');if(cache[k])return cache[k];const src=IMG[m+'_'+(w==='flower'?'flower':'dream')],[c,x]=mk(src.width,src.height);
 if(w==='flower'){x.drawImage(src,0,0);for(const s of MAPS[m].stamps)if(s[0]<=LV()&&'bg'.includes(s[4]))stamp(x,s[1],s[2],s[3])}else{x.drawImage(src,0,0);if(w==='real')grade(c,x,m==='room'?DARK:REAL);else if(G.ch===4)grade(c,x,ODD)}
 return cache[k]=c}
function farImg(w){if(w!=='real')return IMG['far_'+w];if(cache.farr)return cache.farr;const[c,x]=mk(IMG.far_dream.width,IMG.far_dream.height);x.drawImage(IMG.far_dream,0,0);grade(c,x,{s:.12,c:[.66,.68,.76]});return cache.farr=c}
const AT=()=>ASSETS.atlas;
function stamp(c,n,x,y){const a=AT()[n];c.drawImage(IMG.atlas,a[0],a[1],a[2],a[3],x-a[2]/2|0,y-a[3]|0,a[2],a[3])}
function sway(c,n,x,y,amp=1.6,sp=1){const a=AT()[n],X=x-a[2]/2|0,Y=y-a[3]|0;for(let j=0;j<a[3];j+=4){const k=1-j/a[3],o=Math.round(Math.sin(T0*sp+x*.05+j*.05)*amp*k);c.drawImage(IMG.atlas,a[0],a[1]+j,a[2],Math.min(4,a[3]-j),X+o,Y+j,a[2],Math.min(4,a[3]-j))}}
/* ---- 人 ---- */
const FR={side:{idle:[0,1],walk:[2,3,4,5],run:[6,7,8,9],atk:[10,11,12],hurt:[13]},front:{idle:[14,15],walk:[14,16,14,17],run:[14,16,14,17],atk:[16,16,17],hurt:[15]},back:{idle:[18,19],walk:[18,20,18,21],run:[18,20,18,21],atk:[20,20,21],hurt:[19]}};
const greyP={};function peopleImg(w){if(w!=='real')return IMG.people;if(greyP.c)return greyP.c;const[c,x]=mk(IMG.people.width,IMG.people.height);x.drawImage(IMG.people,0,0);const d=x.getImageData(0,0,c.width,c.height);grade(c,x,{s:.42,c:[.7,.72,.86]});return greyP.c=c}
function person(c,who,view,anim,fr,x,y,dir,o={}){const A=ASSETS.people,i=FR[view][anim],f=i[fr%i.length],r=A.rows.indexOf(who),im=peopleImg(o.world);c.save();c.translate(x|0,y|0);
 if(o.lie){c.rotate(-Math.PI/2*(o.lie));c.drawImage(im,f*A.w,r*A.h,A.w,A.h,-6,-23,A.w,A.h);c.restore();return}
 if(dir<0)c.scale(-1,1);if(o.alpha!==undefined)c.globalAlpha=o.alpha;c.drawImage(im,f*A.w,r*A.h,A.w,A.h,-17,-43+(o.sit||0),A.w,A.h-(o.sit||0));c.restore()}
function weapon(c,p,w){if(!G.f.weapon||w==='dream'||p.noWeapon)return;const x=p.x|0,y=p.y|0,d=p.dir;c.fillStyle=w==='real'?'#8a90a8':'#c9a9d6';let a,b,L=20;const an=p.anim,f=p.fr;
 if(p.view==='side'){if(an==='atk'){[a,b]=f===0?[-8,-31]:[14,-20+f*2];const t=f===0?-2.3:f===1?-.25:.35;for(let i=-4;i<L;i++)c.fillRect(x+d*Math.round(a+Math.cos(t)*i),y+Math.round(b+Math.sin(t)*i),2,2);if(f===1){c.fillStyle='#f6c6de';for(let k=0;k<9;k++){const q=-1.9+k*.2;c.fillRect(x+d*Math.round(10+Math.cos(q)*24),y+Math.round(-20+Math.sin(q)*22),2,k>4?3:1)}}}
  else{const t=.95;for(let i=-3;i<L-2;i++)c.fillRect(x+d*Math.round(-1-Math.cos(t)*i),y-12+Math.round(Math.sin(t)*i*.62),2,1)}}
 else{const up=p.view==='back'?-1:1;if(an==='atk'){for(let i=0;i<L;i++)c.fillRect(x+7,y-14+up*i,2,1);c.fillStyle='#f6c6de';for(let k=0;k<11;k++){const q=(k-5)*.24;c.fillRect(x+Math.round(Math.sin(q)*20),y-12+up*Math.round(Math.cos(q)*20),2,2)}}else for(let i=0;i<14;i++)c.fillRect(x+9+(i>>2),y-17+i,2,1)}}
/* ---- 化け物 ---- */
const KIND={m1:{hp:4,sp:20,who:'friend'},m2:{hp:4,sp:11,who:'master'},m3:{hp:3,sp:0,who:'neighbor'},m4:{hp:5,sp:26,who:'police',dash:1},m5:{hp:3,sp:18,who:'florist'},m6:{hp:3,sp:34,who:'baker',dash:1},m7:{hp:4,sp:22,who:'suitm',shout:1},m8:{hp:99,sp:60,who:'police'},m9:{hp:4,sp:30,who:'suitw'},m10:{hp:9,sp:18,who:'police',dash:1,shout:1,big:1}};
const LINES={m6:['待って！','お願い……！'],m7:['違う……！','聞いて……！'],m9:['待って……！','違う……！'],m5:['お願い……！'],m4:['やめて……！','待って！'],m1:['お願い……！'],m2:['いらっしゃ……'],m10:['落ち着いて！','もう大丈夫だから！','やめて……！'],m8:['止まりなさい！','それを置いて！'],m3:['……どうしたの？']};
const NOISE='縺繧譁蜷蛹髢蟄鬆ｻ█□■／＼・゛ァヴゥ゜';const noiseStr=n=>{let s='';for(let i=0;i<n;i++)s+=pick([...NOISE]);return s};
function addE(kind,x,o={}){const K=KIND[kind],e={kind,x,y:o.y??MAPS[G.map].floor,hp:K.hp,max:K.hp,sp:K.sp,dir:-1,t:rnd(6),cd:rnd(1,2.5),flash:0,kx:0,ky:0,st:'walk',home:x,dmg:1,range:150,said:0,...o};ents.push(e);return e}
function shoutE(e,word){const W0=word??(Math.random()<.42?pick(LINES[e.kind]||['……']):null);e.talk={t:0,L:W0?1.25:1,w:W0,n:3+Math.random()*3|0};Snd.garble(.13,.6+Math.random()*.5,W0?.35:0,Math.random()<.5)}
function drawE(c,e,w){const x=e.x|0,y=e.y|0;
 if(w!=='flower'){const who=e.human||KIND[e.kind].who;const mv=e.mv?'walk':'idle';person(c,who,'side',mv,T0*(e.mv?6:1.6)+e.t|0,x,y,e.dir,{world:w,alpha:e.alpha});return}
 const a=AT()[e.kind],hw=a[2]/2,rag=e.st==='lunge'?6:e.st==='wind'?-4:0,bob=e.mv?Math.abs(Math.sin(T0*5+e.t))*2|0:0;
 c.save();c.translate(x,y);if(e.dir>0)c.scale(-1,1);if(e.alpha!==undefined)c.globalAlpha=e.alpha;const im=e.flash>0?white():IMG.atlas;
 for(let j=0;j<a[3];j+=3){const k=1-j/a[3],o=Math.round(Math.sin(T0*(e.mv?3.4:1.7)+e.t+j*.09)*(1.6*k+.3)-rag*k*k+(glitch>0&&Math.random()<.12?rnd(-7,7):0));const h=Math.min(3,a[3]-j);c.drawImage(im,a[0],a[1]+j,a[2],h,-hw+o|0,-a[3]+j-bob*(k>.25),a[2],h)}
 c.restore()}
let wh;function white(){if(wh)return wh;const[c,x]=mk(IMG.atlas.width,IMG.atlas.height);x.drawImage(IMG.atlas,0,0);x.globalCompositeOperation='source-atop';x.fillStyle='#ffd3e6';x.fillRect(0,0,c.width,c.height);return wh=c}
function burst(x,y,n,big){for(let i=0;i<n;i++){const a=rnd(6.28),v=rnd(20,big?120:80);parts.push({x,y:y-rnd(10,34),vx:Math.cos(a)*v,vy:Math.sin(a)*v*.7-40,g:Math.random()<.5?190:45,t:0,L:rnd(.6,big?2.6:1.3),c:pick(['#d378b3','#f0a0c8','#b860a5','#ffc9e0','#e26aa8']),s:Math.random()<.4?2:1,fl:y+rnd(-3,8),drop:Math.random()<.5})}}
function hurtE(e,dir,dy=0){if(e.hp<=0||e.inv)return;e.hp--;e.flash=.1;stop=.055;shake=Math.max(shake,2.5);e.kx=dir*95;e.ky=dy*95;e.st='stun';e.cd=.4;burst(e.x,e.y,12);Snd.sfx('hit');
 if(e.kind==='m8'){e.st='stun';e.cd=1.2;return}
 if(e.hp>0&&Math.random()<.55)shoutE(e);if(e.hp<=0)killE(e)}
function killE(e){e.dead=1;burst(e.x,e.y,54,1);Snd.sfx('kill');shake=5;stop=.12;Snd.garble(.1,.9,.2);G.kills.push(e.human||KIND[e.kind].who);if(e.id)G.f[e.id]=1;G.heaps.push([G.map,e.x|0,e.y|0,G.ch]);ents=ents.filter(q=>q!==e);if(e.onKill)e.onKill(e)}
/* ---- 当たり判定 ---- */
function blocked(x,y,r=6){const M=MAPS[G.map];if(M.type==='side')return false;if(x<24||x>M.w-24||y<38||y>M.h-2)return true;for(const w of M.walls)if(x>w[0]-r&&x<w[0]+w[2]+r&&y>w[1]&&y<w[1]+w[3]+4)return true;for(const t of M.trees)if(Math.abs(x-t[1])<r+4&&y>t[2]-6&&y<t[2]+5)return true;return false}
function lims(){const M=MAPS[G.map];let a=M.min,b=M.max;if(P.lim){a=Math.max(a,P.lim[0]);b=Math.min(b,P.lim[1])}return[a,b]}
/* ---- 更新 ---- */
function near(){const M=MAPS[G.map];let best=null,bd=99;const all=[...M.objs.map(o=>({...o,obj:1})),...M.exits.filter(e=>!e.edge).map(e=>({...e,exit:1})),...ents.filter(e=>e.npc&&!e.hide).map(e=>({id:e.id,x:e.x,y:e.y,r:22,npc:e})),...ents.filter(e=>e.item).map(e=>({id:e.id,x:e.x,y:e.y,r:28,item:e}))];
 for(const o of all){if(o.obj&&!STORY.has(G.map,o.id))continue;const d=M.type==='top'?Math.hypot(P.x-o.x,(P.y-o.y)*1.2):Math.abs(P.x-o.x);const pr=o.npc||o.item?-14:0;if(d<=o.r+(M.type==='top'?4:2)&&d+pr<bd){bd=d+pr;best=o}}return best}
let target=null,stepT=0,idleT=0;
function updPlayer(dt){const M=MAPS[G.map];P.inv=Math.max(0,P.inv-dt);
 if(P.anim==='atk'){P.at+=dt;P.fr=P.at<.1?0:P.at<.22?1:2;if(P.at>=.1&&!P.did){P.did=1;let hit=0;for(const e of[...ents]){if(!e.kind)continue;const a=AT()[e.kind],hw=Math.min(20,a[2]*.3);if(M.type==='side'){const d=(e.x-P.x)*P.dir;if(d>-8&&d<34+hw){hurtE(e,P.dir);hit=1}}else{const v=P.view==='side'?[P.dir,0]:P.view==='back'?[0,-1]:[0,1];const dx=e.x-P.x,dy=e.y-P.y,al=dx*v[0]+dy*v[1],sd=Math.abs(dx*v[1])+Math.abs(dy*v[0]);if(al>-8&&al<36&&sd<24){hurtE(e,v[0],v[1]);hit=1}}}if(!hit&&STORY.swing)STORY.swing()}if(P.at>.36){P.anim='idle'}return}
 if(P.hurtT>0){P.hurtT-=dt;P.anim='hurt';P.x+=P.kx*dt;if(M.type==='top'&&blocked(P.x,P.y))P.x-=P.kx*dt;const[a,b]=lims();if(M.type==='side')P.x=clamp(P.x,a,b-2);if(P.hurtT<=0)P.anim='idle';return}
 if(busy)return;
 if(Hit.menu){openMenu();return}
 if(Hit.atk&&G.f.weapon&&G.world==='flower'){P.anim='atk';P.at=0;P.fr=0;P.did=0;Snd.sfx('swing');return}
 target=near();if(target&&target.obj&&ents.some(e=>e.kind&&e.awake&&!e.inv&&Math.abs(e.x-P.x)<130))target=null;
 if((Hit.ok||(Hit.up&&M.type==='side'&&target&&target.exit))&&target){Hit.ok=0;interact(target);return}
 let dx=(Key.right?1:0)-(Key.left?1:0),dy=M.type==='top'?(Key.down?1:0)-(Key.up?1:0):0;const run=Key.run,sp=run?106:64;
 if(dx||dy){const l=Math.hypot(dx,dy);const vx=dx/l*sp*dt,vy=dy/l*sp*dt;if(dx){P.dir=dx}
  P.view=M.type==='side'?'side':dx&&Math.abs(dx)>=Math.abs(dy)?'side':dy<0?'back':'front';
  if(M.type==='side'){const[a,b]=lims();P.x+=vx;for(const e of M.exits)if(e.edge){if(e.edge>0&&P.x>=M.w-6&&(!P.lim||P.lim[1]>=M.w)){P.x=M.w-8;goExit(e);return}if(e.edge<0&&P.x<=9){P.x=10;goExit(e);return}}
   for(const e of ents)if(e.kind&&e.solid&&Math.abs(e.x-P.x)<20)P.x=e.x+Math.sign(P.x-e.x)*20;P.x=clamp(P.x,a,b)}
  else{if(!blocked(P.x+vx,P.y))P.x+=vx;if(!blocked(P.x,P.y+vy))P.y+=vy;if(dy>0&&P.y>M.h-14)for(const e of M.exits)if(e.down&&Math.abs(P.x-e.x)<30){goExit(e);return}}
  P.anim=run?'run':'walk';P.ft+=dt*(run?11:7.4);const f=P.ft|0;if(f!==P.lf&&f%2===0)Snd.sfx(M.indoor?'stepIn':'step');P.lf=f;P.fr=f}
 else{P.anim='idle';P.fr=T0*1.6|0;if(M.type==='side')P.view='side'}
 if(dx||dy)for(const e of ents)if(e.item&&Math.hypot(P.x-e.x,(P.y-e.y)*1.2)<15){interact({id:e.id,x:e.x,y:e.y,item:e});return}
 STORY.tick&&STORY.tick()}
function damage(e){if(P.inv>0||busy||!e.dmg)return;G.hp--;P.inv=1.3;P.hurtT=.28;P.kx=Math.sign(P.x-e.x||1)*110;P.dir=-Math.sign(P.x-e.x||1);shake=4;flash=.25;Snd.sfx('hurt');burst(P.x,P.y,6);if(G.hp<=0)run(STORY.down)}
function updE(e,dt){e.t+=0;e.flash-=dt;if(e.talk){e.talk.t+=dt;if(e.talk.t>e.talk.L)e.talk=null}
 if(!e.kind){if(e.path){const d=e.path.x-e.x;e.mv=1;e.dir=Math.sign(d)||e.dir;const s=(e.path.sp||50)*dt;if(Math.abs(d)<=s){e.x=e.path.x;e.mv=0;const r=e.path.ok;e.path=null;r()}else e.x+=Math.sign(d)*s}return}
 if(e.path){const d=e.path.x-e.x;e.mv=1;e.dir=Math.sign(d)||e.dir;const s=(e.path.sp||30)*dt;if(Math.abs(d)<=s){e.x=e.path.x;e.mv=0;const r=e.path.ok;e.path=null;r()}else e.x+=Math.sign(d)*s;return}
 if(Math.abs(e.kx)+Math.abs(e.ky)>4){const nx=e.x+e.kx*dt,ny=e.y+e.ky*dt;if(!blocked(nx,ny,2)){e.x=nx;e.y=ny}e.kx*=.86;e.ky*=.86}
 if(busy||e.still){e.mv=0;return}
 const top=MAPS[G.map].type==='top',dx=P.x-e.x,dy=top?P.y-e.y:0,d=Math.hypot(dx,dy);e.dir=dx>0?1:-1;const K=KIND[e.kind];
 if(!e.awake){if(d<e.range)e.awake=1;else{e.mv=0;return}}
 e.said-=dt;if(e.said<=0&&d<200){e.said=rnd(2.2,4.5);shoutE(e)}
 e.cd-=dt;const ux=dx/(d||1),uy=dy/(d||1);let sp=e.sp;
 if(e.st==='stun'){e.mv=0;if(e.cd<=0){e.st='walk';e.cd=rnd(.8,1.8)}return}
 if(e.st==='wind'){e.mv=0;if(e.cd<=0){e.st='lunge';e.cd=.5;e.lx=ux;e.ly=uy}return}
 if(e.st==='lunge'){e.mv=1;const nx=e.x+e.lx*150*dt,ny=e.y+e.ly*150*dt;if(!blocked(nx,ny,2)){e.x=nx;e.y=ny}if(e.cd<=0){e.st='stun';e.cd=.9}}
 else if(d>(e.keep||15)){e.mv=sp>0;const nx=e.x+ux*sp*dt,ny=e.y+uy*sp*dt;if(!blocked(nx,ny,2)){e.x=nx;e.y=ny}else if(!blocked(nx,e.y,2))e.x=nx;else if(!blocked(e.x,ny,2))e.y=ny;if(K.dash&&e.cd<=0&&d<92&&!e.calm){e.st='wind';e.cd=.5;shoutE(e)}}else e.mv=0;
 if(!top)e.x=clamp(e.x,e.minx??-40,MAPS[G.map].w+110);
 if(d<(K.big?26:15)&&e.dmg)damage(e)}
function updCam(dt,snapc){const M=MAPS[G.map],mh=M.h||H;const tx=clamp((cam.fx??P.x+P.dir*14)-W/2,0,M.w-W),ty=clamp(P.y-H/2-10,0,mh-H);if(snapc){cam.x=tx;cam.y=ty}else{const k=1-Math.exp(-dt*(cam.fx!=null?2.6:4.5));cam.x+=(tx-cam.x)*k;cam.y+=(ty-cam.y)*k}}
const petals=[...Array(46)].map(()=>({x:rnd(W+60),y:rnd(H),v:rnd(8,26),s:rnd(6.28),z:rnd(.6,1.5)}));
const motes=[...Array(16)].map(()=>({x:rnd(134,236),y:rnd(60,190),s:rnd(6.28)}));
function update(dt){T0+=dt;G.play+=dt;if(stop>0){stop-=dt;return}
 shake=Math.max(0,shake-dt*14);flash=Math.max(0,flash-dt);glitch=Math.max(0,glitch-dt);saveMsg=Math.max(0,saveMsg-dt);autoT=Math.max(0,autoT-dt);
 for(const p of petals){p.x-=p.v*dt*(1+.5*Math.sin(T0*.3));p.y+=p.v*.62*dt;p.s+=dt*2;if(p.x<-10||p.y>H+6){p.x=rnd(W*.2,W+120);p.y=-6}}
 parts=parts.filter(p=>{p.t+=dt;if(p.y<p.fl||p.vy<0){p.vy+=p.g*dt;p.x+=p.vx*dt+(p.g<100?Math.sin(p.t*5+p.L*9)*.3:0);p.y+=p.vy*dt;p.vx*=.985}else p.t+=dt*.2;return p.t<p.L});
 floats=floats.filter(f=>(f.t+=dt)<f.L);
 if(scene==='play'){if(!UI.menu){updPlayer(dt);for(const e of[...ents])updE(e,dt);if(P.path){const d=P.path.x-P.x,s=(P.path.sp||54)*dt;P.dir=Math.sign(d)||P.dir;P.view='side';P.anim='walk';P.ft+=dt*7.4;P.fr=P.ft|0;if(P.fr!==P.lf&&P.fr%2===0)Snd.sfx(MAPS[G.map].indoor?'stepIn':'step');P.lf=P.fr;if(Math.abs(d)<=s){P.x=P.path.x;P.anim='idle';const r=P.path.ok;P.path=null;r()}else P.x+=Math.sign(d)*s}else if(busy&&P.anim!=='atk'&&!(P.hurtT>0)){P.anim='idle';P.fr=T0*1.6|0}}updCam(dt)}}
/* ---- 描画 ---- */
const[tc,tx]=mk(W,H);const bayer=[0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];
const pats=[];function pat(t){const i=clamp(t*64|0,0,64);if(pats[i])return pats[i];const[c,x]=mk(16,16);x.fillStyle='#000';for(let k=0;k<64;k++)if(bayer[k]<i)x.fillRect((k%8)*2,(k>>3)*2,2,2);return pats[i]=cx.createPattern(c,'repeat')}
function drawWorld(c,w){const M=MAPS[G.map],ox=Math.round(cam.x),oy=Math.round(cam.y),top=M.type==='top';
 c.fillStyle=w==='flower'?'#151130':'#8fb0ea';c.fillRect(0,0,W,H);
 if(M.far)c.drawImage(farImg(w),-Math.round(cam.x*.25)-(M.w-W>400?0:20),-14);
 c.save();c.translate(-ox,-oy);c.drawImage(mapImg(G.map,w),0,0);
 if(w==='flower'){for(const s of M.stamps)if(s[0]<=LV()&&(s[4]==='x'&&G.ch<=1||s[4]==='w'&&s[2]>0&&(G.map==='shotengai'?G.ch<=3:G.ch===3)))sway(c,s[1],s[2],s[3],1.2);
  for(const h of G.heaps)if(h[0]===G.map&&h[3]===G.ch)stamp(c,'heap',h[1],h[2]+4)}
 if(G.map==='room'){STORY.roomDraw&&STORY.roomDraw(c,w);if(w!=='real'){c.fillStyle=w==='flower'?'#e58abb':'#fff6dc';for(const m of motes){c.globalAlpha=.3+.3*Math.sin(T0*1.3+m.s);c.fillRect(m.x+Math.sin(T0*.4+m.s)*9|0,m.y+Math.sin(T0*.27+m.s*3)*12|0,1,1)}c.globalAlpha=1}}
 const L=[];for(const e of ents)if(!e.hide)L.push([e.y+(e.z||0),()=>{if(e.only&&e.only!==w)return;if(e.kind)shadow(c,e.x,e.y,e.kind==='m10'?34:16),drawE(c,e,w);else if(e.item){const b=Math.sin(T0*3)*1.5|0,g=9+Math.sin(T0*3)*2|0;c.fillStyle='#ffe9c4';for(let i=-g;i<=g;i++){c.globalAlpha=.3;const q=g-Math.abs(i);c.fillRect(e.x-q|0,e.y-7+i*.8|0,q*2,1)}c.globalAlpha=1;stamp(c,e.item,e.x,e.y-2+b);if(Math.sin(T0*4)>.6){c.fillStyle='#fff';c.fillRect(e.x+3|0,e.y-14+b|0,1,3);c.fillRect(e.x+2|0,e.y-13+b|0,3,1)}}else if(e.npc){shadow(c,e.x,e.y,9);person(c,e.who,e.view||'side',e.mv?'walk':e.pose||'idle',T0*(e.mv?7:1.5)+e.t|0,e.x,e.y,e.dir,{world:w,sit:e.sit,alpha:e.alpha})}else if(e.lie)drawLie(c,e,w)}]);
 if(top){for(const t of M.trees)L.push([t[2],()=>{const hid=o=>o.y<t[2]&&o.y>t[2]-92&&Math.abs(o.x-t[1])<44;if(hid(P)||ents.some(e=>!e.hide&&hid(e)))c.globalAlpha=.38;stamp(c,t[0]+(w==='flower'?'F':'D'),t[1],t[2]+2);c.globalAlpha=1}]);if(w==='flower')for(const s of M.stamps)if(s[4]==='y'&&s[0]<=LV())L.push([s[3],()=>sway(c,s[1],s[2],s[3],1.2)])}
 if(!P.hide)L.push([P.y+.5,()=>{if(P.inv>0&&!busy&&(T0*14|0)%2)return;if(P.lie){person(c,'hero','side','idle',0,P.x,P.y,1,{lie:1,world:w});if(P.cover)cover(c,w);return}shadow(c,P.x,P.y,9);const bk=P.view==='back'||(P.anim==='atk'&&P.fr===0);if(bk)weapon(c,P,w);person(c,'hero',P.view,P.anim,P.fr,P.x,P.y,P.dir,{world:w,sit:P.sit});if(!bk)weapon(c,P,w)}]);
 L.sort((a,b)=>a[0]-b[0]);for(const l of L)l[1]();
 if(w==='flower')for(const s of M.stamps)if(s[0]<=LV()&&s[4]==='f')sway(c,s[1],s[2],s[3],1.8);
 for(const p of parts){c.fillStyle=p.c;c.globalAlpha=p.t>p.L*.7?.6:1;c.fillRect(p.x|0,p.y|0,p.s+(p.drop&&p.y>=p.fl?1:0),p.drop?1:p.s)}c.globalAlpha=1;
 c.restore();
 if(!top&&!M.indoor){const f=w==='flower'?'fgF':'fgD';if(w!=='real')for(let i=-1;i<8;i++){const x=i*210+(i%2?40:0)-cam.x*1.3;if(x>-130&&x<W+10){const a=AT()[f+(i&1)];const o=Math.round(Math.sin(T0*.9+i)*1.2);c.drawImage(IMG.atlas,a[0],a[1],a[2],a[3],x+o|0,H-a[3]+16,a[2],a[3])}}}
 if(!M.indoor||w==='flower'){const n=w==='flower'?(M.indoor?12:[0,26,36,46][LV()]):w==='dream'?14:0;for(let i=0;i<n;i++){const p=petals[i];c.fillStyle=w==='flower'?(i%3?'#d378b3':'#f7a9c8'):(i%3?'#fbd0dc':'#fff0f2');const q=Math.sin(p.s);c.fillRect(p.x|0,p.y|0,q>.3?3:2,q>-.3?2:1);if(p.z>1.3)c.fillRect(p.x+1|0,p.y-1|0,2,3)}}
 tint(c,w)}
function shadow(c,x,y,r){c.fillStyle='rgba(12,8,32,.32)';c.fillRect(x-r|0,y-1|0,r*2,3);c.fillRect(x-r+2|0,y-2|0,r*2-4,5)}
function cover(c,w){if(w==='flower'){c.fillStyle='#482f65';c.fillRect(46,110,56,18);c.fillStyle='#694082';c.fillRect(46,110,56,3);c.fillRect(46,110,5,18)}else{c.fillStyle='#9db9e6';c.fillRect(46,110,56,18);c.fillStyle='#cddcf6';c.fillRect(46,110,56,3);c.fillRect(46,110,5,18)}}
function drawLie(c,e,w){c.save();c.translate(e.x|0,e.y|0);if(e.dir<0)c.scale(-1,1);c.rotate(-Math.PI/2);const A=ASSETS.people,r=A.rows.indexOf(e.who);c.drawImage(peopleImg('real'),14*A.w*0,r*A.h,A.w,A.h,-6,-23,A.w,A.h);c.restore();c.fillStyle='rgba(12,10,34,.35)';c.fillRect(e.x-22|0,e.y-2|0,44,4);const q=e.x*7;for(let i=0;i<9;i++){c.fillStyle=i%3?'#8a6a86':'#a78aa4';c.fillRect(e.x-22+(q+i*17)%44|0,e.y-9+(q+i*5)%12|0,2,1)}}
const TM={evening:['rgba(255,140,80,.26)','multiply'],night:['rgba(60,70,150,.62)','multiply']};
function tint(c,w){if(w==='dream'&&TM[G.time]){c.save();c.globalCompositeOperation='multiply';c.fillStyle=G.time==='evening'?'#ffc6a0':'#7f88cc';c.fillRect(0,0,W,H);if(G.time==='evening'){c.globalCompositeOperation='screen';c.fillStyle='#2a1016';c.fillRect(0,0,W,H)}c.restore()}
 if(w==='flower'){c.fillStyle='rgba(16,8,40,.34)';c.fillRect(0,0,W,3);c.fillRect(0,0,4,H);c.fillRect(W-4,0,4,H);c.fillStyle='rgba(16,8,40,.18)';c.fillRect(0,3,W,4);c.fillRect(4,0,5,H);c.fillRect(W-9,0,5,H)}}
function render(){const c=cx;c.setTransform(1,0,0,1,0,0);hits=[];
 if(scene==='title'||scene==='boot'||scene==='ending'){drawTitle(c)}else{
 c.save();if(shake>0&&CFG.shake)c.translate(Math.round(rnd(-shake,shake)),Math.round(rnd(-shake,shake)*.6));
 const w=G.world;if(mix>0&&mix<1){drawWorld(c,w);tx.globalCompositeOperation='source-over';drawWorld(tx,G.mixTo||'real');tx.globalCompositeOperation='destination-in';tx.fillStyle=pat(mix);tx.fillRect(0,0,W,H);tx.globalCompositeOperation='source-over';c.drawImage(tc,0,0)}else drawWorld(c,mix>=1?(G.mixTo||'real'):w);
 c.restore();
 if(glitch>0)for(let i=0;i<5;i++){const y=rnd(H)|0,h=rnd(2,9)|0;c.drawImage(cv,0,y,W,h,rnd(-10,10)|0,y,W,h)}
 drawTalk(c);if(sepia>0){c.save();c.globalCompositeOperation='color';c.globalAlpha=sepia*.9;c.fillStyle='#a8937c';c.fillRect(0,0,W,H);c.globalCompositeOperation='source-over';c.globalAlpha=sepia*.38;c.fillStyle='#f6ead2';c.fillRect(0,0,W,H);c.restore();if(memo)memo(c)}
 if(!cine&&!UI.menu&&G.world!=='real')drawHUD(c)}
 if(flash>0){c.fillStyle=`rgba(240,120,170,${flash*.5})`;c.fillRect(0,0,W,H)}
 if(fade>0){c.fillStyle=fadeCol;if(fade>=1)c.fillRect(0,0,W,H);else{c.globalAlpha=Math.min(1,fade);c.fillRect(0,0,W,H);c.globalAlpha=1}}
 if(card)drawCard(c);if(center)drawCenter(c);
 for(const f of floats)if(f.fx){const a=Math.min(1,f.t*4,(f.L-f.t)*2);c.globalAlpha=a;ctext(c,f.s,f.x+(Math.random()<.1?rnd(-2,2):0),f.y-f.t*3,f.c||'#ffe3ee','#1a1030');c.globalAlpha=1}
 if(bigItem){const k=Math.min(1,bigItem.t*3);bigItem.t+=1/60;c.fillStyle=`rgba(14,10,34,${.62*k})`;c.fillRect(0,30,W,96);const a=AT()[bigItem.n];c.drawImage(IMG.atlas,a[0],a[1],a[2],a[3],W/2-a[2]*2,78-a[3]*2,a[2]*4,a[3]*4)}
 if(dlg)drawDlg(c);UI.draw(c);
 if(autoT>0&&!dlg&&scene==='play'){c.globalAlpha=Math.min(1,autoT*2)*(.6+.4*Math.sin(T0*8));const a=AT().f5;c.drawImage(IMG.atlas,a[0],a[1],a[2],a[3],W-22,H-20,a[2],a[3]);c.globalAlpha=1}
 if(saveMsg>0&&!dlg){c.globalAlpha=Math.min(1,saveMsg);text(c,'セーブしました',W-122,H-20,'#f6e6f0','#1a1030');c.globalAlpha=1}}
let sepia=0,memo=null,bigItem=null;
function drawTalk(c){const ox=Math.round(cam.x),oy=Math.round(cam.y);for(const e of ents){const k=e.talk;if(!k||G.world!=='flower'||mix>=1)continue;const a=AT()[e.kind]||[0,0,0,60],y=e.y-a[3]-18-oy;let s;const real=k.w&&k.t>.38&&k.t<.86;s=real?k.w:noiseStr(k.n);c.globalAlpha=real?.72:.5+rnd(.4);ctext(c,s,clamp(e.x-ox+rnd(-1,1.5),tw(s)/2+4,W-tw(s)/2-4),Math.max(22,y)+rnd(-1,1),real?'#fff0f6':'#c98ab8','#150d2c');c.globalAlpha=1}
 drawMarks(c);if(target&&!target.down&&!busy&&scene==='play'&&!UI.menu){const M=MAPS[G.map],y=(M.type==='top'?target.y-(target.npc?52:34):P.y-54)-oy+(Math.sin(T0*4)>0?1:0),x=(target.npc?target.x:P.x)-ox|0;const s=target.exit?'▲':target.npc?'…':'！';c.fillStyle='#1a1434';c.fillRect(x-9,y-1|0,18,17);c.fillStyle=G.world==='flower'?'#f0a0c8':'#ffffff';c.fillRect(x-8,y|0,16,15);c.fillRect(x-1,y+15|0,3,2);text(c,s,x-8,y-2|0,'#2a2048')}}
/* 見下ろしのマップ：次に向かう場所の印（画面の外なら端に出す） */
function drawMarks(c){if(busy||UI.menu||scene!=='play'||MAPS[G.map].type!=='top')return;const m=STORY.mark();if(!m||target&&!target.down&&Math.hypot(P.x-m.x,P.y-m.y)<30)return;
 const b=Math.round(Math.sin(T0*5)*2),x=clamp(m.x-cam.x,14,W-14)|0,yy=m.y-cam.y-(m.up||0),y=clamp(yy,m.x-cam.x>W-70&&yy<56?56:30,H-16)+b|0,side=m.x-cam.x<6?-1:m.x-cam.x>W-6?1:0,up=yy<14;
 for(const[o,k]of[[1,'#1a1030'],[0,'#fff0d8']]){c.fillStyle=k;for(let i=-o;i<7+o;i++){const w=(7-i)+o,j=side?0:up?6-i:i;if(side)c.fillRect(x+side*(i-3),y-w,1,w*2);else c.fillRect(x-w,y+j-6,w*2,1)}}}
function drawHUD(c){for(let i=0;i<5;i++){const a=AT()[i<G.hp?'heart1':'heart0'];c.drawImage(IMG.atlas,a[0],a[1],a[2],a[3],8+i*13,7,a[2],a[3])}
 const x=W-54,y=6,fl=G.world==='flower';c.fillStyle=fl?'#8c5197':'#f0eaf2';c.fillRect(x,y,48,34);c.fillStyle=fl?'#1b1538':'#6b7196';c.fillRect(x+1,y+1,46,32);for(const l of LINKS){c.fillStyle=l[0]===G.map?(fl?'#a65a9c':'#dfe6fa'):(fl?'#46366d':'#929bc0');c.fillRect(x+l[1],y+l[2],l[3],l[4])}
 const l=LINKS.find(l=>l[0]===G.map),M=MAPS[G.map];if((T0*2|0)%2){c.fillStyle=fl?'#ffd6e8':'#e0607e';c.fillRect(x+l[1]+(P.x/M.w)*(l[3]-2)|0,y+l[2]+(M.type==='top'?P.y/M.h*(l[4]-2):l[4]/2-1)|0,2,2)}}
/* ---- 会話 ---- */
function boxStyle(){return G.world==='flower'&&mix<.6?{b:'#d08cc4',f:'rgba(18,14,46,.93)',t:'#f8d3e4',n:'#f7a9c8'}:G.world==='real'||mix>=.6?{b:'#a8adc2',f:'rgba(24,26,42,.94)',t:'#e6e8f0',n:'#c8cde0'}:{b:'#f4eef2',f:'rgba(48,46,82,.93)',t:'#fdf6f4',n:'#ffe2b4'}}
function frame(c,x,y,w,h,s){c.fillStyle='#0e0a24';c.fillRect(x-1,y-1,w+2,h+2);c.fillStyle=s.b;c.fillRect(x,y,w,h);c.fillStyle=s.f.replace(/[\d.]+\)$/,'1)');c.fillRect(x+2,y+2,w-4,h-4);c.fillStyle=s.b;for(const[a,b]of[[4,4],[w-6,4],[4,h-6],[w-6,h-6]])c.fillRect(x+a,y+b,2,2)}
function drawDlg(c){const s=boxStyle(),M=MAPS[G.map],up=scene==='play'&&M.type==='top'&&P.y-cam.y>128&&!memo&&sepia<=0,X=22,Y=up?46:150,B=W-44,HH=62;frame(c,X,Y,B,HH,s);
 if(dlg.name){const w=tw(dlg.name)+16;frame(c,X+8,Y-21,w,20,s);text(c,dlg.name,X+16,Y-20,s.n)}
 let n=dlg.n|0;dlg.lines.forEach((l,i)=>{if(n<=0)return;let t=l.slice(0,n);n-=l.length;if(dlg.noise)t=[...t].map(q=>Math.random()<dlg.noise?pick([...NOISE]):q).join('');text(c,t,X+14,Y+6+i*17,dlg.col||s.t)});
 if(dlg.done&&!dlg.opts&&(T0*2.4|0)%2){c.fillStyle=s.b;for(let i=0;i<4;i++)c.fillRect(X+B-18+i,Y+HH-12+i,8-i*2,1)}
 if(dlg.opts&&dlg.done){const w=Math.max(...dlg.opts.map(tw))+40,h=dlg.opts.length*20+10,ox=X+B-w,oy=up?Y+HH+6:Y-h-6;frame(c,ox,oy,w,h,s);dlg.opts.forEach((o,i)=>{const y=oy+5+i*20;if(i===dlg.sel){c.fillStyle=s.b;c.globalAlpha=.22;c.fillRect(ox+5,y,w-10,19);c.globalAlpha=1;text(c,'→',ox+8,y,s.n)}text(c,o,ox+28,y,i===dlg.sel?'#ffffff':s.t);hits.push([ox,y,w,20,()=>{dlg.sel=i;Hit.ok=1}])})}}
function updDlg(dt){if(!dlg)return;const tot=dlg.lines.reduce((a,l)=>a+l.length,0);
 if(!dlg.done){const o=dlg.n|0;dlg.n+=dt*(dlg.slow?11:[18,34,70][CFG.speed]);const n=dlg.n|0;if(n>o&&n%2===0){const ch=dlg.lines.join('')[n];if(ch&&!'…。、　─'.includes(ch))Snd.blip(dlg.pitch||(dlg.name?520:380))}if(n>=tot||(Hit.ok&&dlg.n>1&&!dlg.auto)){dlg.n=tot;dlg.done=1;dlg.t=0}Hit.ok=0;return}
 dlg.t+=dt;if(dlg.auto){if(dlg.t>dlg.auto){const r=dlg.ok;dlg=null;r()}return}
 if(dlg.opts){if(Hit.up||Hit.down){dlg.sel=(dlg.sel+(Hit.down?1:-1)+dlg.opts.length)%dlg.opts.length;Snd.sfx('cursor')}}
 if(Hit.ok||(Hit.atk&&!dlg.opts)){Hit.ok=Hit.atk=0;Snd.sfx(dlg.opts?'decide':'cursor');const r=dlg.ok,v=dlg.sel;dlg=null;r(v)}}
/* ---- イベント命令 ---- */
const waits=[];const never=new Promise(()=>{});
const guard=t=>v=>t===tok?v:never;
const wait=s=>{const t=tok;return new Promise(r=>waits.push({t:s,r,k:t})).then(guard(t))};
const say=(a,b,o={})=>{const t=tok;const name=b===undefined||typeof b==='object'?null:a,s=name===null?a:b;if(b&&typeof b==='object')o=b;return new Promise(r=>{dlg={name,lines:wrap(s,W-44-26),n:0,done:0,sel:0,ok:r,...o}}).then(guard(t))};
const ask=(s,opts,o={})=>say(s,{...o,opts});
const lines=async(...a)=>{for(const s of a)await(Array.isArray(s)?say(...s):say(s))};
const tween=(s,f)=>{const t=tok;return new Promise(r=>{waits.push({t:s,L:s,f,r,k:t})}).then(guard(t))};
const fadeOut=(s=.8,col)=>{if(col)fadeCol=col;else fadeCol='#07050f';const a=fade;return tween(s,k=>fade=lerp(a,1,k))},fadeIn=(s=.8)=>{const a=fade;return tween(s,k=>fade=lerp(a,0,k))};
const walkTo=(e,x,sp)=>{const t=tok;return new Promise(ok=>e.path={x,sp,ok}).then(guard(t))};
const panTo=async(x,s=1)=>{cam.fx=x;await wait(s)};const panBack=()=>{delete cam.fx};
const waitKey=()=>{const t=tok;return new Promise(r=>waits.push({t:1e9,r,k:t,key:1})).then(guard(t))};
function run(fn,...a){busy++;target=null;const t=tok;return Promise.resolve(fn(...a)).then(()=>{if(t===tok){busy=Math.max(0,busy-1)}},e=>{console.error(e);if(t===tok)busy=Math.max(0,busy-1)})}
function updWaits(dt){for(let i=waits.length-1;i>=0;i--){const w=waits[i];if(w.k!==tok){waits.splice(i,1);continue}if(w.key){if(Hit.ok||Hit.atk||Hit.menu){Hit.ok=Hit.atk=Hit.menu=0;waits.splice(i,1);w.r()}continue}if(w.atk&&Hit.atk)w.t=0;w.t-=dt;if(w.f)w.f(clamp(1-w.t/w.L,0,1));if(w.t<=0){waits.splice(i,1);w.r()}}}
async function chapter(a,b){cine=1;card={a,b,t:0};await tween(3.6,k=>card.t=k);card=null;cine=0}
function drawCard(c){const k=card.t,a=clamp(Math.min(k*5,(1-k)*5),0,1);c.globalAlpha=a*.86;c.fillStyle='#0c0820';c.fillRect(0,76,W,58);c.globalAlpha=a;const col=G.world==='flower'?'#f0a0c8':'#fdeef2',w=clamp(k*4,0,1)*130|0;c.fillStyle=col;c.fillRect(W/2-w,76,w*2,1);c.fillRect(W/2-w,133,w*2,1);ctext(c,card.a,W/2,84,G.world==='flower'?'#c98ab8':'#c9cdf0');ctext(c,card.b,W/2,107,col);c.globalAlpha=1}
async function centerText(s,L=2.4,o={}){center={s,t:0,...o};await tween(L,k=>center.t=k);center=null}
function drawCenter(c){const k=center.t;c.globalAlpha=clamp(Math.min(k*4,(1-k)*4),0,1)*(center.a||1);const l=center.s.split('\n');l.forEach((s,i)=>ctext(c,s,W/2+(center.jit?rnd(-1,1):0),H/2-9-(l.length-1)*11+i*22+(center.dy||0),center.c||'#eadcf0'));c.globalAlpha=1}
const floatText=(s,x,y,L=2.6,c)=>floats.push({s,x,y,L,t:0,fx:1,c});
/* ---- 移動 ---- */
function setMusic(){const[b,a]=STORY.sound();Snd.bgm(b);Snd.ambience(a)}
function place(map,x,y,dir=1){G.map=map;const M=MAPS[map];P={x,y:M.type==='side'?M.floor:y,dir,view:M.type==='side'?'side':'back',anim:'idle',fr:0,ft:0,inv:0,hurtT:0,at:0,kx:0};ents=[];parts=[];target=null;delete cam.fx;STORY.spawn(map);updCam(0,1)}
async function goMap(to){await fadeOut(.35);const M=MAPS[to[0]];place(to[0],to[1],M.type==='top'?to[2]:M.floor,M.type==='top'?1:to[2]);setMusic();G.hp0=G.hp;save('auto');await fadeIn(.4);await STORY.enter(to[0])}
function goExit(e){run(async()=>{const r=await STORY.gate(G.map,e.id);if(r){await say(r);if(e.edge)P.x-=e.edge*10;if(e.down){P.y=Math.min(P.y,MAPS[G.map].h-26);P.view='back'}return}if(!e.edge&&MAPS[G.map].type==='side'||MAPS[e.to[0]].indoor)Snd.sfx('door');await goMap(e.to)})}
function interact(t){if(t.exit)return goExit(t);run(async()=>{if(t.npc){const e=t.npc;if(!e.sit&&!e.fix)e.dir=P.x<e.x?-1:1;if(MAPS[G.map].type==='side'){const d=Math.sign(P.x-e.x)||-P.dir;if(Math.abs(P.x-e.x)<22&&!e.sit){await walkTo(P,clamp(e.x+d*24,14,MAPS[G.map].w-14),50)}P.dir=e.x<P.x?-1:1;if(!e.sit&&!e.fix)e.dir=-P.dir}}await STORY.look(G.map,t.id,t.npc||t.item)})}
async function changeWorld(ch,world,time='day'){G.ch=ch;G.world=world;G.time=time;G.hp=5;for(const k in cache)delete cache[k]}
/* ベッドの場面転換（全章共通） */
async function sleepScene(next,o={}){cine=1;if(o.pill){Snd.sfx('pill');bigItem={n:'pill2',t:0};await wait(1.6);bigItem=null}
 P.view='side';if(MAPS[G.map].wake)await walkTo(P,108,60);await wait(.2);P.lie=1;P.cover=1;P.noWeapon=1;P.x=48;P.y=127;await wait(.8);Snd.bgm(null,2);Snd.sfx('trans');await fadeOut(2.4);Snd.ambience('clock');await wait(o.pill?2.4:1.8);await next()}
async function wakeScene(o={}){place('room',48,146,1);P.lie=1;P.cover=1;P.y=127;P.noWeapon=1;cine=1;if(!o.noAlarm){Snd.sfx('alarm');await centerText(o.text||'……ジリリリリ……',2.6)}setMusic();await fadeIn(o.slow||2.2);await wait(.7);place('room',112,146,1);cine=1;await wait(.4);cine=0}
