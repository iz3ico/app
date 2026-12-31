/* ===== 進行・移動・描画・画面 ===== */
const $=q=>document.querySelector(q),el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.innerHTML=h;return e};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KEY='lastguest.v1.',mem={};
const store={get(k){try{const v=localStorage.getItem(KEY+k);return v?JSON.parse(v):null}catch(e){return mem[k]||null}},set(k,v){mem[k]=v;try{localStorage.setItem(KEY+k,JSON.stringify(v));return true}catch(e){return false}},del(k){delete mem[k];try{localStorage.removeItem(KEY+k)}catch(e){}}};
const cfg=Object.assign({m:7,s:8,spd:1,hero:1,fill:0},store.get('cfg')||{});
let S=null,mode='boot',busy=false,token=0,fast=false,T=0,view={W:480,H:270,u:1,t:1,por:false};
const fresh=()=>({v:1,name:'あなた',step:'',map:'lobby',x:380,y:322,dir:'u',flags:{},items:[],log:[],play:0});
const cleared=()=>!!store.get('clear');
/* ---------- 画面の大きさ ---------- */
const cv=$('#cv'),cx=cv.getContext('2d'),lo=mk(480,270),L=lo.getContext('2d'),li=mk(480,270),lx=li.getContext('2d');
function layout(){const W=innerWidth,H=innerHeight,d=window.devicePixelRatio||1,por=W/H<1.05;view.por=por;view.W=por?300:480;view.H=270;
 let s=por?Math.min(W/300,H*.46/270):Math.min(W/480,H/270);if(!por&&!cfg.fill){const k=Math.floor(s*d+.001);if(k>=1&&k/(s*d)>.8)s=k/d}
 view.u=s;view.t=por?Math.max(1,Math.min(W/330,1.9)):s;const K=Math.max(1,Math.ceil(s*d-.001));cv.width=view.W*K;cv.height=view.H*K;cx.imageSmoothingEnabled=false;view.K=K;lo.width=li.width=view.W;lo.height=li.height=view.H;
 const st=$('#stage').style;st.width=view.W*s+'px';st.height=view.H*s+'px';st.left=Math.round((W-view.W*s)/2*d)/d+'px';st.top=por?Math.max(0,Math.round(H*.03))+'px':Math.round((H-view.H*s)/2*d)/d+'px';
 const b=document.documentElement.style;b.setProperty('--u',s+'px');b.setProperty('--t',view.t+'px');b.setProperty('--sb',(por?Math.round(H*.03)+270*s:0)+'px');document.body.classList.toggle('por',por)}
addEventListener('resize',layout);addEventListener('orientationchange',()=>setTimeout(layout,200));
/* ---------- 枠の絵 ---------- */
function frames(){const mkf=(n,f)=>{const g=new G(36,36);f(g);document.documentElement.style.setProperty('--'+n,`url(${g.c.toDataURL()})`)};
 const base=(bg,a,b,c)=>g=>{g.r(1,1,34,34,C.ink).r(2,2,32,32,a).r(3,3,30,30,bg).eo(17,17,0,0,bg);g.r(5,5,26,1,b).r(5,30,26,1,b).r(5,5,1,26,b).r(30,5,1,26,b);for(const[x,y,p,q]of[[2,2,1,1],[33,2,-1,1],[2,33,1,-1],[33,33,-1,-1]]){const P=(i,j,k)=>g.px(x+i*p,y+j*q,k);for(let i=0;i<9;i++)for(let j=0;j<9;j++)if(i+j<9)P(i,j,bg);P(-1,-1,C.ink);for(let i=0;i<10;i++){P(i,0,a);P(0,i,a)}P(1,1,c);P(2,2,c);P(3,3,c);P(4,4,a);for(const k of[5,6,7]){P(k,3,a);P(3,k,a)}P(8,4,a);P(4,8,a);P(7,5,b);P(5,7,b);P(5,5,c)}};
 mkf('fd',base('#130e1d',C.g2,C.g0,C.g4));mkf('fw',base('#2c0c1b',C.g2,C.g1,C.g4));
 mkf('fn',g=>{g.p([[4,0],[32,0],[36,8],[36,28],[32,36],[4,36],[0,28],[0,8]],C.ink).p([[5,1],[31,1],[35,9],[35,27],[31,35],[5,35],[1,27],[1,9]],C.g2).p([[6,2],[30,2],[34,9],[34,27],[30,34],[6,34],[2,27],[2,9]],'#1d1526')});
 mkf('fp',g=>{g.r(0,0,36,36,C.ink).r(1,1,34,34,C.i3).r(2,2,32,32,C.i4).r(1,1,34,1,C.i5).r(4,4,28,1,C.g2).r(4,31,28,1,C.g2).r(4,4,1,28,C.g2).r(31,4,1,28,C.g2);for(const[x,y]of[[3,3],[30,3],[3,30],[30,30]])g.r(x,y,3,3,C.g2).px(x+1,y+1,C.i5)});
 mkf('fb',g=>{g.p([[3,0],[33,0],[36,3],[36,33],[33,36],[3,36],[0,33],[0,3]],C.g1).r(1,3,34,30,C.g1).r(2,2,32,32,'#1d1526')});mkf('fs',g=>{g.p([[3,0],[33,0],[36,3],[36,33],[33,36],[3,36],[0,33],[0,3]],C.g4).r(1,3,34,30,C.g4).r(2,2,32,32,C.g1).r(3,3,30,30,'#4a2430')})}
/* ---------- 入力 ---------- */
const keys={},KM={ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
const Nav=[];/* いま選べるボタンの組 */
function navSet(box,back){ffOff();const o={box,back,i:-1};Nav.push(o);const bs=()=>[...box.querySelectorAll('button:not([disabled])')];box.addEventListener('pointerover',e=>{const b=e.target.closest('button');if(b)navFocus(o,bs().indexOf(b))});requestAnimationFrame(()=>{if(o.i<0)navFocus(o,Math.max(0,bs().findIndex(b=>b.dataset.first)))});return()=>{const k=Nav.indexOf(o);if(k>=0)Nav.splice(k,1)}}
function navFocus(o,i){if(!o||!o.box)return;const bs=[...o.box.querySelectorAll('button:not([disabled])')];if(!bs.length)return;o.i=clamp(i,0,bs.length-1);bs.forEach((b,k)=>b.classList.toggle('on',k===o.i));bs[o.i].scrollIntoView({block:'nearest'})}
function navMove(d){const o=Nav[Nav.length-1];if(!o)return;const bs=[...o.box.querySelectorAll('button:not([disabled])')],c=bs[o.i];if(!c)return navFocus(o,0);const r=c.getBoundingClientRect(),X=r.left+r.width/2,Y=r.top+r.height/2;let b=-1,bd=1e9;bs.forEach((e,k)=>{if(k===o.i)return;const q=e.getBoundingClientRect(),x=q.left+q.width/2-X,y=q.top+q.height/2-Y;const f=d==='u'?-y:d==='d'?y:d==='l'?-x:x,sd=Math.abs(d==='u'||d==='d'?x:y);if(f>2&&f+sd*2.2<bd){bd=f+sd*2.2;b=k}});if(b>=0){navFocus(o,b);Snd.sfx('move')}}
function press(){if(ffOff())return;/* 決定 */if(Nav.length){const o=Nav[Nav.length-1],b=o.box.querySelectorAll('button:not([disabled])')[o.i];if(b)b.click();return}if(advance){advance();return}if(mode==='map'&&!busy)interact()}
let advance=null;
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'){if(e.key==='Enter'&&!e.isComposing)e.target.dispatchEvent(new Event('go'));return}const c=e.code;Snd.init();
 if(KM[c]){if(Nav.length){if(!e.repeat||1)navMove(KM[c])}else keys[KM[c]]=1;e.preventDefault()}
 else if(c==='KeyE'||c==='Enter'||c==='Space'||c==='KeyZ'){if(!e.repeat)press();e.preventDefault()}
 else if(c==='Escape'||c==='KeyX'){if(!e.repeat)back();e.preventDefault()}
 else if(c==='ShiftLeft'||c==='ShiftRight')fast=true;
 else if(c==='KeyM'&&mode==='map'&&!busy&&!Nav.length)openMenu()});
addEventListener('keyup',e=>{if(KM[e.code])keys[KM[e.code]]=0;if(e.code.startsWith('Shift'))fast=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=0;fast=false});
function back(){const o=Nav[Nav.length-1];if(o){if(o.back)o.back();return}if((mode==='map'||mode==='scene')&&S)openMenu()}
document.addEventListener('visibilitychange',()=>Snd.susp(document.hidden));
addEventListener('pointerdown',e=>{Snd.init();if(e.pointerType==='touch')document.body.classList.add('tc')},{capture:true});
if(matchMedia('(pointer:coarse)').matches)document.body.classList.add('tc');
$('#ui').addEventListener('click',e=>{if(e.target.closest('button,input,.panel'))return;if(ffOff())return;if(advance)advance()});
$('#cv').addEventListener('click',()=>{if(ffOff())return;if(advance)advance()});
/* 移動パッド */
{const p=$('#pad');let id=null;const mv=e=>{const r=p.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;keys.u=keys.d=keys.l=keys.r=0;if(Math.hypot(x,y)<.1)return;const a=Math.abs(x),b=Math.abs(y);if(a>b*.42)keys[x>0?'r':'l']=1;if(b>a*.42)keys[y>0?'d':'u']=1;for(const k of'udlr')p.classList.toggle('p'+k,!!keys[k])};const up=e=>{if(e.pointerId!==id)return;id=null;keys.u=keys.d=keys.l=keys.r=0;p.className=''};
 p.addEventListener('pointerdown',e=>{id=e.pointerId;p.setPointerCapture(id);mv(e);e.preventDefault()});p.addEventListener('pointermove',e=>{if(e.pointerId===id)mv(e)});p.addEventListener('pointerup',up);p.addEventListener('pointercancel',up);
 $('#act').addEventListener('pointerdown',e=>{e.preventDefault();press()});$('#mbtn').addEventListener('click',()=>{if(!Nav.length)openMenu()});$('#ff').addEventListener('click',e=>{e.stopPropagation();ffT=!ffT;$('#ff').classList.toggle('on',ffT);if(ffT&&advance)advance()})}
let ffT=false;const isFast=()=>fast||ffT;
/* 早送りは、その会話の間だけ。選択肢・画面・章の題・歩ける時・画面を押した時に止まる */
function ffOff(){if(!ffT)return false;ffT=false;$('#ff').classList.remove('on');return true}
/* コントローラー */
let gpP={};function pollPad(){const g=navigator.getGamepads&&[...navigator.getGamepads()].find(p=>p&&p.connected);if(!g)return;const B=i=>g.buttons[i]&&g.buttons[i].pressed,ax=g.axes[0]||0,ay=g.axes[1]||0;const st={u:B(12)||ay<-.5,d:B(13)||ay>.5,l:B(14)||ax<-.5,r:B(15)||ax>.5,a:B(0),b:B(1)||B(9)};for(const k in st){if(st[k]!==gpP[k]){if('udlr'.includes(k)){if(st[k]&&Nav.length)navMove(k);else keys[k]=st[k]?1:0}else if(st[k])k==='a'?press():back()}}gpP=st}
/* ---------- 待ち ---------- */
const live=(tk,f)=>v=>{if(tk===token)f(v)};
const P_=f=>{const tk=token;return new Promise(r=>f(live(tk,r)))};
const wait=ms=>P_(r=>setTimeout(r,isFast()?Math.min(ms,60):ms));
let fade=0,fadeTo=0,fadeCol='#07050b',fadeV=3.4,flash=0;
const fadeOut=(v=3.4,c='#07050b')=>{fadeCol=c;fadeV=v;fadeTo=1;return wait(1000/v+30)},fadeIn=(v=3.4)=>{fadeV=v;fadeTo=0;return wait(1000/v+30)};
/* ---------- 会話 ---------- */
const WHO={m:'支配人',g:'紳士',c:'小さなお客様',l:'婦人',d:'鹿の紳士',o:'老人',n:'',y:'',t:'電話',s:'小さな影'};
let hideDlg=0;
async function say(who,...lines){for(const line of lines)await say1(who,line);}
/* 長い行は、句読点の後ろで折る */
function brk(l,cap){const w=t=>[...t].reduce((a,c)=>a+(c.charCodeAt(0)<128?.5:1),0);if(w(l)<=cap)return l;const c=[...l],W=w(l);let b=0,bs=1e9;for(let i=3;i<c.length-2;i++){if(!'。、　？！』…'.includes(c[i])||'。、』…）」'.includes(c[i+1]))continue;const a=w(c.slice(0,i+1).join(''));if(a>cap)break;const s=Math.abs(a-W/2)+(c[i]==='。'||c[i]==='　'?-3:0)+(W-a>cap?6:0);if(s<bs){bs=s;b=i+1}}return b?c.slice(0,b).join('')+'\n'+brk((l[0]==='（'||l[0]==='『'?'　':'')+c.slice(b).join('').replace(/^　/,''),cap):l}
function say1(who,txt){txt=txt.replace(/\{name\}/g,S.name);const name=WHO[who]===undefined?who:WHO[who];S.log.push([who==='y'?'あなた':name,txt]);if(S.log.length>240)S.log.shift();
 return P_(res=>{const d=$('#dlg');clearTimeout(hideDlg);d.hidden=false;d.className='w-'+who;$('#who').textContent=name;$('#who').hidden=!name;const b=$('#txt');b.textContent='';$('#nx').hidden=true;const cap=Math.floor((b.clientWidth-2)/(parseFloat(getComputedStyle(b).fontSize)*1.02));const ch=[...txt.split('\n').map(l=>brk(l,cap)).join('\n')];const sp=[];ch.forEach(c=>{if(c==='\n'){b.append(el('br'));return}const s=el('span','',esc(c));b.append(s);sp.push(s)});let i=0,tm;
  const done=()=>{clearTimeout(tm);sp.forEach(s=>s.classList.add('v'));i=sp.length;$('#nx').hidden=false;advance=fin;if(isFast())tm=setTimeout(()=>{if(isFast())fin()},70)};
  const fin=()=>{clearTimeout(tm);advance=null;hideDlg=setTimeout(()=>{$('#dlg').hidden=true},60);res()};
  const step=()=>{if(i>=sp.length)return done();if(isFast())return done();const c=sp[i++];c.classList.add('v');const h=c.textContent;if(i%2&&!'　。、…「」――'.includes(h))Snd.sfx('text');tm=setTimeout(step,('。？！'.includes(h)?210:h==='、'?110:h==='…'||h==='―'?90:30)*[1.7,1,.45][cfg.spd])};
  advance=done;step()})}
function ask(...op){return P_(res=>{const c=$('#ask');c.innerHTML='';c.hidden=false;clearTimeout(hideDlg);$('#dlg').hidden=$('#txt').textContent==='';op.forEach((o,i)=>{const b=el('button','opt',esc(o));b.onclick=()=>{off();c.hidden=true;$('#dlg').hidden=true;Snd.sfx('ok');S.log.push(['あなた',o]);res(i)};c.append(b)});const off=navSet(c)})}
/* ---------- 会話の絵 ---------- */
let sc=null;/* {bg,b,x,custom} */
const BGL={desk:[[104,90,150],[178,160,90]],hall:[[436,80,150],[60,120,80]],r203:[[410,150,150],[70,70,80,'cool']],r108:[[190,130,130],[90,70,110,'cool']],r212:[[226,140,120],[150,70,120,'cool']],r305:[[260,120,200],[80,90,90,'cool']],r301:[[170,70,170,'cool'],[300,150,120,'cool']],archive:[[234,60,210]],lounge:[[320,110,170],[80,80,90,'cool']],window:[[270,60,200,'cool'],[80,140,110],[400,140,110]],r000:[[440,150,170],[90,60,100,'cool'],[250,120,190]]};
async function scene(bg,b,o={}){if(!bg){if(sc){await fadeOut(6);sc=null;if(mode==='scene')mode='map';await fadeIn(6)}return}if(sc&&sc.bg===bg){if(sc.b!==b){sc.b=b;sc.t=T}Object.assign(sc,o);return}await fadeOut(6);sc=Object.assign({bg,b,t:T},o);if(mode==='map')mode='scene';await fadeIn(6)}
function drawScene(){const g=L,X=view.por?95:0;const im=typeof sc.bg==='string'?BG[sc.bg]():sc.bg;g.drawImage(im,-X,0);if(sc.draw)sc.draw(g,X);if(sc.b){const y=Math.sin(T*1.6)>.2?1:0,a=clamp((T-sc.t)*3,0,1);g.globalAlpha=Math.ceil(a*4)/4;g.drawImage(B[sc.b](),(sc.x||188)-X,y+(sc.y||0)-(sc.b==='child'&&!view.por?30:0));g.globalAlpha=1}
 lx.globalCompositeOperation='source-over';lx.globalAlpha=1;lx.fillStyle=sc.amb||'#9d8794';lx.fillRect(0,0,view.W,view.H);lx.globalCompositeOperation='lighter';(sc.lights||BGL[sc.bg]||[]).forEach(a=>{lx.globalAlpha=.62;lx.drawImage(lightSpr(a[2],a[3]||'warm'),a[0]-a[2]-X,a[1]-a[2])});g.globalCompositeOperation='multiply';g.drawImage(li,0,0);g.globalCompositeOperation='source-over';
 if(sc.over)sc.over(g,X);if(cfg.hero&&!sc.nohero)g.drawImage(B.back(),view.por?-14:14,122+(Math.sin(T*1.3+1)>.3?1:0))}
/* ---------- 物を手に入れる ---------- */
let show=null;
async function give(id,quiet){const it=Items[id];if(!S.items.includes(id))S.items.push(id);show={s:it.pic(),t:T,name:it.name};Snd.sfx('item');const b=$('#get');b.innerHTML=`<b>${esc(it.name)}</b><span>${quiet||'を受け取った'}</span>`;b.hidden=false;await P_(r=>{const k=setTimeout(()=>{advance=null;r()},isFast()?200:2600);advance=()=>{if(T-(show?show.t:0)<.45)return;clearTimeout(k);advance=null;r()}});b.hidden=true;show=null}
async function look(pic,...lines){show={s:pic,t:T,hold:1};Snd.sfx('paper');await wait(300);for(const l of lines)Array.isArray(l)?await say(l[0],...l.slice(1)):await say('n',l);show=null}
/* ---------- 地図 ---------- */
const rc={};let actors=[],shake=0,camX=0,camY=0,wt=0,near=null,hotT=0,puff=[];
const room=()=>Rooms[S.map],step=()=>S&&Steps[S.step]||{};
const vkey=()=>S.map+(S.flags.passage?'p':'')+(S.flags.dawn?'d':'');
const bgOf=()=>rc[vkey()]||(rc[vkey()]=roomCanvas(room(),S.flags));
let props=[],solids=[];
function setMap(){const R=room();props=R.props(S.flags);actors=[];const st=step();const npc=(st.npcs?st.npcs(S):[]);for(const a of npc)if(a.map===S.map)actors.push(Object.assign({},a));
 for(const k in Residents){const r=Residents[k];if(r.map===S.map&&S.flags['in'+k]&&!S.flags.dawn&&!st.away&&!npc.some(a=>a.k===r.k))actors.push(Object.assign({id:k},r))}
 if(cleared()&&!S.flags.dawn&&NGP[S.map]&&!S.flags['ng'+S.map])actors.push(Object.assign({id:'ngs',k:'shadow',ghost:1},NGP[S.map]));
 solids=props.filter(p=>p.solid).map(p=>[p.x+p.solid[0],p.solid[1],p.solid[2],p.solid[3]]).concat(R.solids||[]);snapCam();const w=RainW[S.map];Snd.loop('rain',S.flags.dawn||S.flags.still?0:w||0);Snd.loop('air',S.map==='archive'||S.map==='storage'?.5:0);Snd.music(st.music&&(!st.mm||st.mm.includes(S.map))?st.music:R.music)}
const RainW={lobby:.05,restaurant:.1,lounge:.11,office:.1,hall2:.08,r203:.1,r305:.09,storage:.08};
function hit(x,y){const R=room(),w=R.walk||[7,R.wall+5,R.w-14,R.h-R.wall-6];if(x-6<w[0]||x+6>w[0]+w[2]||y-4<w[1]-3||y>w[1]+w[3])return true;for(const s of solids)if(x+6>s[0]&&x-6<s[0]+s[2]&&y>s[1]&&y-5<s[1]+s[3])return true;for(const a of actors)if(!a.ghost&&Math.abs(a.x-x)<14&&Math.abs(a.y-y)<8)return true;return false}
function snapCam(){const R=room();const f=(p,v,w)=>w<=v?(w-v)/2:clamp(p-v/2,0,w-v);camX=f(S.x,view.W,R.w);camY=f(S.y-24,view.H,R.h)}
async function warp(to,x,y,dir,snd='door'){Snd.sfx(snd);await fadeOut(5);S.map=to;S.x=x;S.y=y;if(dir)S.dir=dir;setMap();if(dir==='u'&&!hit(x,y-10))S.y=y-10;$('#place').textContent=room().name;hud();await fadeIn(5)}
async function run(f){if(busy)return;busy=true;hud();try{await f()}finally{busy=false;hud();if(mode==='map')autosave()}}
function autosave(){if(!S||!S.step||S.flags.nosave)return;store.set('auto',pack())}
const pack=()=>Object.assign({},S,{at:Date.now(),label:(step().ch||'')+'　'+(step().time||''),place:room().name});
/* 目的地までの道しるべ */
const EDGE=()=>{const e=[];for(const k in Rooms)for(const x of Rooms[k].exits)if(x.to!=='hall000'||1)e.push([k,x.to,x.x+x.w/2,x.dir==='u'?x.y-70:x.y-16]);['108','203','212','301','305'].forEach(n=>{const s=Rooms.hall2.spots['d'+n];e.push(['hall2','r'+n,s.x,8])});const ev={lobby:[570,14],hall2:[420,2],archive:[60,2]};for(const a in ev)for(const b in ev)if(a!==b)e.push([a,b,...ev[a]]);e.push(['archive','storage',406,18]);if(S.flags.passage)e.push(['lobby','hall000',768,14]);e.push(['hall000','r000',140,18]);return e};
function goalMark(){const st=step();let gs=st.goal?(typeof st.goal==='function'?st.goal(S):st.goal):null;if(!gs)return[];if(typeof gs[0]==='string')gs=[gs];const out=[];const E=EDGE();for(const[m,id]of gs){if(m===S.map){const a=actors.find(a=>a.id===id);if(a){out.push([a.x,a.y-(H_[a.k]||52)-8]);continue}const s=room().spots[id];if(s)out.push([s.x,s.my!==undefined?s.my:s.y-46]);continue}const q=[[S.map,null]],seen={[S.map]:1};let f=null;while(q.length&&!f){const[c,first]=q.shift();for(const e of E)if(e[0]===c&&!seen[e[1]]){if(e[1]==='office'&&!S.flags.office)continue;seen[e[1]]=1;const ff=first||e;if(e[1]===m){f=ff;break}q.push([e[1],ff])}}if(f&&!out.some(o=>o[0]===f[2]))out.push([f[2],Math.max(f[3],10)])}return out}
const H_={player:46,manager:54,gent:56,child:34,lady:54,deer:66,old:52,shadow:28};
function findNear(){const R=room();let b=null,bd=1e9;const fx=S.dir==='l'?-10:S.dir==='r'?10:0,fy=S.dir==='u'?-10:S.dir==='d'?8:0;const tr=(x,y,r,o)=>{const d=Math.hypot(S.x+fx-x,(S.y+fy-y)*1.1),d0=Math.hypot(S.x-x,S.y-y);if(d0<r+8&&d<bd){bd=d;b=o}};for(const a of actors)tr(a.x,a.y,30,{a,x:a.x,y:a.y-(H_[a.k]||50)-4,id:a.id});for(const k in R.spots){const s=R.spots[k],key=S.map+'.'+k;if(!canUse(key))continue;tr(s.x,s.y,s.r,{s,x:s.x,y:s.y-40,id:k})}return b}
const canUse=key=>{const st=step();return(st.on&&st.on[key])||Def[key]&&(!Def[key].if||Def[key].if(S))};
function interact(){if(!near)return;const n=near,key=S.map+'.'+n.id,st=step();if(n.a&&!n.a.ghost){S.dir=Math.abs(n.a.x-S.x)>Math.abs(n.a.y-S.y)?(n.a.x>S.x?'r':'l'):(n.a.y>S.y?'d':'u')}
 const h=(st.on&&st.on[key]);if(h)return run(()=>h());if(n.a){if(n.a.ghost)return;return run(()=>idle(n.a))}const D=Def[key];if(!D)return;run(async()=>{const v=typeof D==='function'?await D():D.f?await D.f():D;if(typeof v==='string')await say('n',...v.split('|'));else if(Array.isArray(v))for(const l of v)Array.isArray(l)?await say(...l):await say('n',l)})}
async function idle(a){const ls=(typeof Idle[a.k]==='function'?Idle[a.k](S):Idle[a.k])||[];for(const l of ls)await say(...l)}
async function elevator(){Snd.sfx('move');const o=['1階　ロビー','2階　客室'];const m=['lobby','hall2'];if(S.flags.b1){o.push('地下　資料保管室');m.push('archive')}const i=m.indexOf(S.map);if(i>=0){o.splice(i,1);m.splice(i,1)}await say('n','エレベーターの扉が開いた。どちらへ？');const c=await ask(...o,'やめる');if(c>=m.length)return;const P={lobby:[570,130],hall2:[420,118],archive:[60,118]}[m[c]];Snd.sfx('elev');await fadeOut(4);await wait(1700);S.map=m[c];S.x=P[0];S.y=P[1];S.dir='d';setMap();hud();await fadeIn(4)}
/* 出口を踏んだら移動 */
function exits(){const R=room();for(const e of R.exits){if(keys[e.dir]&&S.x>e.x-2&&S.x<e.x+e.w+2&&(e.dir==='d'?S.y+6>e.y:S.y<e.y+13)){if(e.lock&&!S.flags[e.lock]){if(!exits.t||T-exits.t>2.5){exits.t=T;run(()=>say('n','支配人室だ。鍵がかかっている。'))}return}const st=step();if(st.leave){const r=st.leave(S,e);if(r){run(r);return}}exits.t=0;run(async()=>{await warp(e.to,e.tx,e.ty,e.dir==='u'?'u':'d',R.id==='hall000'&&e.dir==='u'?'door':'door');const a=step().arrive;if(a&&a[e.to])await a[e.to]()});return}}
 if(S.flags.passage&&S.map==='lobby'&&keys.u&&Math.abs(S.x-768)<18&&S.y<121)run(async()=>{await warp('hall000',140,452,'u','wind');const a=step().arrive;if(a&&a.hall000)await a.hall000()})}
async function enterRoom(n){await warp('r'+n,Rooms['r'+n].w/2,Rooms['r'+n].h-16,'u')}
/* ---------- 毎コマ ---------- */
function drawFlame(g,x,y,s=1){const f=(T*8|0)%4,h=[[15,10,6],[12,14,8],[16,9,9],[11,13,5]][f];const F=(X,w,hh,c)=>{for(let j=0;j<hh;j++){const k=Math.max(1,Math.round(w*Math.pow(1-j/hh,.8)));g.fillStyle=c;g.fillRect(Math.round(x+X-k/2+(j>hh*.6?[1,0,-1,0][f]:0)),y-j,k,1)}};F(-8,9,h[0]*s,'#c24a24');F(1,12,(h[1]+5)*s,'#c24a24');F(9,8,h[2]*s,'#c24a24');F(-7,6,h[0]*.7,'#f0913a');F(1,8,h[1]*.9,'#f0913a');F(8,5,h[2]*.7,'#f0913a');F(1,4,h[1]*.5,'#ffe39a')}
function drawMap(){const R=room(),g=L,X=Math.round(camX),Y=Math.round(camY);g.fillStyle='#07050b';g.fillRect(0,0,view.W,view.H);g.drawImage(bgOf(),-X,-Y);const F=S.flags;
 if(!F.dawn&&!F.still)(Wins[S.map]||[]).forEach(w=>{g.save();g.beginPath();g.rect(w[0]-X,w[1]-Y,w[2],w[3]);g.clip();g.fillStyle='#7d8cc4';for(let i=0;i<w[2]/5;i++){const p=(i*37%23)/23,y=((T*1.5+p)%1)*(w[3]+10)-8;g.globalAlpha=.55;g.fillRect(Math.round(w[0]+i*5+(i*13%4)-y*.12)-X,Math.round(w[1]+y)-Y,1,5)}g.restore()});
 if(S.map==='lobby'){/* 柱時計の針と振り子 */const tm=(step().time||'20:00').split(':'),h=+tm[0],m=+tm[1],a=(h%12+m/60)*Math.PI/6,b=m*Math.PI/30,q=new Gx(g,484-X,58-Y);q.l(0,0,Math.sin(a)*4,-Math.cos(a)*4,C.ink);q.l(0,0,Math.sin(b)*7,-Math.cos(b)*7,C.d3);const s=Math.round(Math.sin(T*Math.PI)*4);q.l(0,17,s,35,C.g2);q.r(s-2,34,5,5,C.g3);q.r(s-1,35,1,1,C.g5);const sec=Math.floor(T);if(sec!==drawMap.s){drawMap.s=sec;if(!busy||mode==='map')Snd.sfx('tick')}}
 const list=props.map(p=>({by:p.by,p}));actors.forEach(a=>list.push({by:a.y,a}));if(!S.flags.noplayer)list.push({by:S.y,me:1});list.sort((a,b)=>a.by-b.by);
 for(const o of list){if(o.p){g.drawImage(o.p.s,o.p.x-X,o.p.y-Y);if(o.p.s===P.fireplace()){if(S.map!=='lobby'||F.fire)drawFlame(g,o.p.x+43-X,o.p.y+72-Y)}}
  else{const a=o.a,x=(a?a.x:S.x),y=(a?a.y:S.y);if(!a&&!cfg.hero){/* 映さない設定：足もとの灯り */g.globalAlpha=.5;g.fillStyle=C.g4;g.fillRect(x-7-X|0,y-3-Y|0,14,3);g.fillRect(x-4-X|0,y-5-Y|0,8,7);g.globalAlpha=1;continue}
   if(!(a&&a.k==='old')){g.globalAlpha=.35;g.fillStyle='#07050b';g.fillRect((x-9-X)|0,(y-3-Y)|0,18,4);g.fillRect((x-7-X)|0,(y-4-Y)|0,14,6);g.globalAlpha=1}
   const s=a?CH[a.k](Math.sin(T*1.7+(a.x||0))>.3?1:0):CH.player(S.dir,moving?(wt*7|0)%4:0);if(a&&a.alpha!==undefined)g.globalAlpha=a.alpha;const c=a&&a.clip;if(c)g.drawImage(s,0,0,s.width,c,Math.round(x-s.width/2-X),Math.round(y-s.height-Y+(a.dy||0)),s.width,c);else g.drawImage(s,Math.round(x-s.width/2-X),Math.round(y-s.height-Y));g.globalAlpha=1}}
 (R.hang||[]).forEach(h=>{const s=h[0]();g.drawImage(s,h[1]-(s.width>>1)-X,h[2]-Y)});
 /* 光 */const dim=dimV;let amb=F.dawn?'#e6c9b4':R.amb;const n=parseInt(amb.slice(1),16);let c=[n>>16,n>>8&255,n&255].map(v=>F.dawn?v:Math.min(255,v*1.2+44));c=c.map(v=>v*(1-dim*.72)|0);lx.globalCompositeOperation='source-over';lx.globalAlpha=1;lx.fillStyle=`rgb(${c})`;lx.fillRect(0,0,view.W,view.H);lx.globalCompositeOperation='lighter';
 const ls=R.lights.filter(a=>!(a[4]==='fire'&&S.map==='lobby'&&!F.fire)&&!(S.map==='restaurant'&&!F.candle&&a[1]>150));for(const a of ls){const k=a[4]||'warm',fl=k==='fire'?(.86+.14*Math.sin(T*9+Math.sin(T*23))):1;lx.globalAlpha=clamp(a[3]*(F.dawn?.35:.92)*fl*(1-dim*.8),0,1);lx.drawImage(lightSpr(a[2]*1.15|0,k),a[0]-(a[2]*1.15|0)-X,a[1]-(a[2]*1.15|0)-Y)}
 if(S.map==='hall000'){for(let i=0;i<4;i++){const y=140+i*84,on=S.y<y+90||F.seen000;if(on)for(const x of[69,211]){lx.globalAlpha=.75;lx.drawImage(lightSpr(56,'warm'),x-56-X,y-10-56-Y)}}}
 g.globalCompositeOperation='multiply';g.drawImage(li,0,0);
 g.globalCompositeOperation='screen';for(const a of ls){g.globalAlpha=.16*(1-dim)*(F.dawn?.3:1);const r=a[2]*.62|0;g.drawImage(lightSpr(r,a[4]||'warm'),a[0]-r-X,a[1]-r-Y)}
 if(F.dawn){g.fillStyle='#ffd9a0';for(let i=0;i<4;i++){const x=120+i*180-X,p=Math.sin(T*.4+i)*.03;g.globalAlpha=.17+p;g.beginPath();for(let y=0;y<R.h;y++){g.fillRect(Math.round(x+y*.55),y-Y,56,1)}}}
 g.globalAlpha=1;g.globalCompositeOperation='source-over';
 /* しるし */if(mode==='map'&&!busy){const b=Math.sin(T*4)>0?1:0;for(const m of goalMark()){const x=clamp(Math.round(m[0]-X),12,view.W-12),y=clamp(Math.round(m[1]-Y),34,view.H-20)-b*2;const off=m[0]-X<8||m[0]-X>view.W-8;mark(g,x,y,off?(m[0]-X<8?-1:1):0)}if(near&&!goalMark().some(m=>Math.abs(m[0]-near.x)<20&&Math.abs(m[1]-near.y)<40)){const x=Math.round(near.x-X),y=Math.round(near.y-Y)-b;bub(g,x,Math.max(8,y))}}}
class Gx{constructor(c,ox,oy){this.c=c;this.ox=Math.round(ox);this.oy=Math.round(oy)}r(x,y,w,h,k){this.c.fillStyle=k;this.c.fillRect(this.ox+Math.round(x),this.oy+Math.round(y),w,h)}}Gx.prototype.l=G.prototype.l;
function mark(g,x,y,s){const D=(r,c)=>{g.fillStyle=c;for(let j=-r;j<=r;j++)g.fillRect(x-(r-Math.abs(j)),y+j,(r-Math.abs(j))*2+1,1)};if(s){for(let r=6;r>=0;r--){}g.fillStyle=C.ink;for(let i=0;i<8;i++)g.fillRect(x+s*(3-i)-(0),y-i-1,2,i*2+3);g.fillStyle=C.g4;for(let i=1;i<6;i++)g.fillRect(x+s*(2-i),y-i,1,i*2+1);return}D(7,C.ink);D(6,C.g2);D(4,C.g4);D(2,C.g5)}
function bub(g,x,y){g.fillStyle=C.ink;g.fillRect(x-6,y-5,13,10);g.fillRect(x-1,y+5,3,2);g.fillStyle=C.i4;g.fillRect(x-5,y-4,11,8);g.fillRect(x,y+4,1,2);g.fillStyle=C.w3;for(const i of[-3,0,3])g.fillRect(x+i,y-1,1+(i===0?0:0),2)}
let dimV=0,dimTo=0,moving=false,titleT=0;
function frame(dt){T+=dt;pollPad();fade+=clamp(fadeTo-fade,-fadeV*dt,fadeV*dt);dimV+=clamp(dimTo-dimV,-1.6*dt,1.6*dt);
 L.imageSmoothingEnabled=false;L.globalAlpha=1;L.globalCompositeOperation='source-over';
 if(mode==='map'&&S){moving=false;if(!busy&&!Nav.length){if(ffT)ffOff();S.play+=dt;let dx=(keys.r?1:0)-(keys.l?1:0),dy=(keys.d?1:0)-(keys.u?1:0);if(dx||dy){S.dir=dx&&!(dy&&(S.dir==='u'||S.dir==='d'))?(dx>0?'r':'l'):dy?(dy>0?'d':'u'):S.dir;if(dx&&dy){dx*=.72;dy*=.72}const v=98*dt;const ox=S.x,oy=S.y;if(!hit(S.x+dx*v,S.y))S.x+=dx*v;if(!hit(S.x,S.y+dy*v))S.y+=dy*v;moving=Math.hypot(S.x-ox,S.y-oy)>.05;if(moving){const p=wt;wt+=dt;if((p*3.5|0)!==(wt*3.5|0))Snd.sfx('step',onRug()?'carpet':room().step)}else wt=0;exits()}near=busy?null:findNear();
    for(const a of actors)if(a.ghost&&Math.hypot(a.x-S.x,a.y-S.y)<64&&!a.gone){a.gone=T;Snd.sfx('giggle');S.flags['ng'+S.map]=1}}
   for(const a of actors){if(a.f)a.f(a,dt);if(a.gone)a.alpha=Math.max(0,1-Math.floor((T-a.gone)*6)/4);if(a.tx!==undefined){const d=Math.hypot(a.tx-a.x,a.ty-a.y),v=(a.v||70)*dt;if(d<=v){a.x=a.tx;a.y=a.ty;delete a.tx;a.arr&&a.arr()}else{a.x+=(a.tx-a.x)/d*v;a.y+=(a.ty-a.y)/d*v}}}actors=actors.filter(a=>a.alpha!==0||!a.gone);
   const R=room();if(!camLock){const cX=R.w<=view.W?(R.w-view.W)/2:clamp(S.x-view.W/2,0,R.w-view.W),cY=R.h<=view.H?(R.h-view.H)/2:clamp(S.y-24-view.H/2,0,R.h-view.H);camX+=(cX-camX)*Math.min(1,dt*9);camY+=(cY-camY)*Math.min(1,dt*9)}else{camX+=(clamp(camLock[0]-view.W/2,0,Math.max(0,R.w-view.W))-camX)*Math.min(1,dt*camLock[2]);camY+=(clamp(camLock[1]-view.H/2,0,Math.max(0,R.h-view.H))-camY)*Math.min(1,dt*camLock[2])}
   if(!window.__nodraw)drawMap();const dm=S.x-camX<view.W*.56&&S.y-camY<112;if(dm!==frame.dm){frame.dm=dm;$('#hud').classList.toggle('dim',dm)}}
 else if(sc)drawScene();else if(mode==='title')drawTitle(dt);else if(mode==='ext')drawExt();else{L.fillStyle='#07050b';L.fillRect(0,0,view.W,view.H)}
 if(show){const k=clamp((T-show.t)*5,0,1);L.fillStyle='#07050b';L.globalAlpha=.68*k;L.fillRect(0,0,view.W,view.H);L.globalAlpha=1;const cy=show.hold?98:112,x=view.W/2;if(!show.hold){L.globalCompositeOperation='lighter';L.globalAlpha=.5*k;L.drawImage(lightSpr(110,'warm'),x-110,cy-110);L.globalAlpha=1;L.globalCompositeOperation='source-over';for(let i=0;i<8;i++){const a=i*.785+T*.35,r=78+(i%2)*10;L.fillStyle=i%2?C.g3:C.g5;L.fillRect(Math.round(x+Math.cos(a)*r),Math.round(cy+Math.sin(a)*r*.8),2,2)}}const s=show.s;L.drawImage(s,Math.round(x-s.width/2),Math.round(cy-s.height/2+(1-k)*14))}
 if(fade>0){L.globalAlpha=Math.ceil(fade*8)/8;L.fillStyle=fadeCol;L.fillRect(0,0,view.W,view.H);L.globalAlpha=1}
 cx.imageSmoothingEnabled=false;cx.drawImage(lo,0,0,cv.width,cv.height)}
let camLock=null;
const RUG={lobby:[[290,196,180,152],[38,196,190,112]],restaurant:[[60,140,360,112]],lounge:[[60,140,200,100]],office:[[60,130,200,96]],hall2:[[0,134,760,52]],r203:[[90,138,160,84]],r305:[[84,138,176,86]],r000:[[110,150,150,76]]};
const onRug=()=>(RUG[S.map]||[]).some(r=>S.x>r[0]&&S.x<r[0]+r[2]&&S.y>r[1]&&S.y<r[1]+r[3]);
const Wins={restaurant:[[54,12,52,54],[214,12,52,54],[374,12,52,54]],lounge:[[169,18,42,48]],office:[[141,14,38,50]],hall2:[[695,16,38,54]],r203:[[247,14,38,48]],r305:[[191,14,38,48]]};
/* ---------- タイトルと外観 ---------- */
const img={};
const TW=[[272,167],[353,197],[326,143],[388,101],[422,96],[306,109]];
function drawTitle(dt){titleT+=dt;const X=view.por?0:0;const im=img.title;if(view.por){/* 縦：ホテルを上、題は別に */L.drawImage(img.hotel,-180,0)}else L.drawImage(im,0,0);const ox=view.por?-180:0;
 /* 灯りのゆらぎ */L.globalCompositeOperation='lighter';[[213,211,26],[458,204,30],[388,190,46]].forEach((p,i)=>{L.globalAlpha=.16+.06*Math.sin(T*(2+i*.7)+i);L.drawImage(lightSpr(p[2],'warm'),p[0]-p[2]+ox,p[1]-p[2])});L.globalAlpha=1;L.globalCompositeOperation='source-over';
 /* 水面 */for(let y=246;y<268;y+=3){const s=Math.round(Math.sin(T*1.4+y*.7)*1.5);if(s)L.drawImage(lo,0,y,view.W,1,s,y,view.W,1)}
 /* 星 */for(let i=0;i<14;i++){const x=(i*71%470)+ox,y=8+(i*37%60);if(Math.sin(T*1.3+i*2.1)>.55&&!(x-ox>250&&x-ox<316)){L.fillStyle='#cfc8ee';L.fillRect(x,y,1,1)}}
 if(cleared()){/* 玄関の窓に小さな影 */const p=(titleT%11);if(p>3&&p<5.2||titleShade){const s=CH.shadow(0);L.globalAlpha=p<3.2||p>5?.5:1;L.drawImage(s,379+ox,199);L.globalAlpha=1}}
 if(view.por){}}
let titleShade=0;
function drawExt(){const ox=view.por?-180:0;L.drawImage(img.hotel,ox,0);L.fillStyle='#1d1a38';/* 雨雲で月を隠す */[[283,54,48,30],[250,44,40,18],[320,40,50,20],[200,30,70,16],[380,18,80,16],[120,22,80,14]].forEach((e,i)=>{const q=Math.sin(T*.2+i)*4;new G0(L).e(e[0]+ox+q,e[1],e[2],e[3],i%2?'#1a1733':'#201c3d')});L.globalAlpha=.25;L.fillStyle='#0a0818';L.fillRect(0,0,view.W,view.H);L.globalAlpha=.5;L.fillStyle='#8f9ac6';for(let i=0;i<110;i++){const p=(i*61%97)/97,y=((T*1.7+p)%1)*290-10,x=(i*53%view.W)-y*.18+30;L.fillRect(Math.round(x),Math.round(y),1,i%3?6:9)}L.globalAlpha=.6;for(let i=0;i<26;i++){const p=(T*2.2+i*.37)%1;if(p<.4)L.fillRect(Math.round((i*97%view.W)+(p<.2?0:-1)),246+(i*7%22),p<.2?1:3,1)}L.globalAlpha=1}
class G0{constructor(x){this.x=x;this.ox=this.oy=0}}G0.prototype.r=G.prototype.r;G0.prototype.e=G.prototype.e;
/* ---------- 画面の文字 ---------- */
function hud(){const h=$('#hud'),st=step();h.hidden=!(S&&(mode==='map')&&S.step);$('#clk').textContent=st.time||'';$('#place').textContent=S?room().name:'';const o=typeof st.obj==='function'?st.obj(S):st.obj;$('#obj').textContent=o||'';$('#obj').hidden=!o;document.body.classList.toggle('inmap',mode==='map'&&!busy);document.body.classList.toggle('busy',!!busy);$('#mbtn').hidden=!S||mode==='title'||mode==='boot'}
let toastT;function toast(t){const e=$('#toast');e.textContent=t;e.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,1800)}
async function chapter(a,b,t){ffOff();await fadeOut(2.4);const c=$('#chap');c.innerHTML=`<i>${a}</i><b>${b}</b><span>${t}</span>`;c.hidden=false;Snd.sfx(t==='02:00'?'none':'strike');await wait(500);Snd.sfx('strike');await wait(2300);c.hidden=true;await wait(250)}
/* 汎用の板 */
function panel(cls,html,back){const w=el('div','panel '+cls,html);$('#ui').append(w);const off=navSet(w,back);return{w,close(){off();w.remove()}}}
const btn=(t,f,o={})=>{const b=el('button',o.c||'opt',t);b.onclick=e=>{e.stopPropagation();Snd.sfx(o.s||'ok');f(b)};if(o.first)b.dataset.first=1;if(o.dis)b.disabled=true;return b};
function openMenu(){Snd.sfx('ok');const p=panel('menu fd','<h2>メニュー</h2>',()=>p.close());const L=[['つづける',()=>p.close()],['手に入れた記録',()=>records()],['会話ログ',()=>logs()],['セーブ',()=>slots('save')],['ロード',()=>slots('load',()=>p.close())],['設定',()=>settings()],['タイトルへ戻る',()=>confirmBox(busy?'会話の途中です。\n最後の自動セーブに戻ります。よろしいですか？':'タイトルへ戻りますか？\n（ここまでは、自動で記録済みです）',()=>{if(!busy)autosave();p.close();toTitle()})]];L.forEach(x=>p.w.append(btn(x[0],x[1])))}
function confirmBox(t,f){const p=panel('conf fd','<p>'+esc(t).replace(/\n/g,'<br>')+'</p>',()=>p.close());p.w.append(btn('はい',()=>{p.close();f()}),btn('いいえ',()=>p.close(),{first:1}))}
function records(){const p=panel('recs fd','<h2>手に入れた記録</h2><div class="gr"></div><div class="de"></div>',()=>p.close());const g=p.w.querySelector('.gr'),d=p.w.querySelector('.de');if(!S.items.length)d.innerHTML='<p>まだ何もない。</p>';S.items.forEach(k=>{const it=Items[k],b=btn('',()=>sh(),{c:'cell',s:'paper'});const c=mk(it.pic().width,it.pic().height);c.getContext('2d').drawImage(it.pic(),0,0);b.append(c);const sh=()=>{d.innerHTML=`<h3>${esc(it.name)}</h3><p>${esc(it.text(S)).replace(/\n/g,'<br>')}</p>`};b.addEventListener('pointerenter',sh);new MutationObserver(()=>{if(b.classList.contains('on'))sh()}).observe(b,{attributes:true,attributeFilter:['class']});g.append(b)});p.w.append(btn('もどる',()=>p.close(),{c:'opt bk'}))}
function logs(){const p=panel('logs fd','<h2>会話ログ</h2><div class="ls"></div>',()=>p.close());const l=p.w.querySelector('.ls');l.innerHTML=S.log.map(x=>`<p>${x[0]?`<b>${esc(x[0])}</b>`:''}${esc(x[1]).replace(/\n/g,'')}</p>`).join('')||'<p>まだ会話がない。</p>';p.w.append(btn('もどる',()=>p.close(),{c:'opt bk'}));setTimeout(()=>l.scrollTop=1e6,30)}
function slotText(d){if(!d)return'<b>――</b><span>記録なし</span>';const t=new Date(d.at),z=n=>String(n).padStart(2,'0');return`<b>${esc(d.label||'')}</b><span>${esc(d.place||'')}　${z(t.getMonth()+1)}/${z(t.getDate())} ${z(t.getHours())}:${z(t.getMinutes())}</span>`}
function slots(m,cb){const p=panel('slots fd',`<h2>${m==='save'?'セーブ':'つづきから'}</h2>`,()=>p.close());if(m==='save'&&busy){p.w.append(el('p','','会話の途中はセーブできません。\n会話が終わると、自動でセーブされます。'),btn('もどる',()=>p.close(),{c:'opt bk'}));return}const ks=m==='save'?['s1','s2','s3']:['auto','s1','s2','s3'];ks.forEach((k,i)=>{const d=store.get(k);const b=btn(`<i>${k==='auto'?'自動':'記録'+(m==='save'?i+1:i)}</i>`+slotText(d),()=>{if(m==='save'){const go=()=>{const ok=store.set(k,pack());toast(ok?'セーブしました':'この端末では保存できませんでした');p.close()};d?confirmBox('この記録に上書きしますか？',go):go()}else{p.close();cb&&cb();loadGame(d)}},{c:'slot',dis:m==='load'&&!d});p.w.append(b)});p.w.append(btn('もどる',()=>p.close(),{c:'opt bk'}))}
function settings(){const p=panel('sets fd','<h2>設定</h2>',()=>p.close());const row=(n,v,f)=>{const r=el('div','row',`<label>${n}</label>`);const o=el('output','',v());r.append(btn('◀',()=>{f(-1);o.textContent=v();sv()},{c:'ar',s:'move'}),o,btn('▶',()=>{f(1);o.textContent=v();sv()},{c:'ar',s:'move'}));p.w.append(r)};const sv=()=>{store.set('cfg',cfg);Snd.vol.m=cfg.m/10;Snd.vol.s=cfg.s/10;Snd.setVol();layout()};
 row('音楽',()=>cfg.m,d=>cfg.m=clamp(cfg.m+d,0,10));row('効果音・環境音',()=>cfg.s,d=>cfg.s=clamp(cfg.s+d,0,10));row('文字の速さ',()=>['ゆっくり','ふつう','はやい'][cfg.spd],d=>cfg.spd=clamp(cfg.spd+d,0,2));row('主人公の姿',()=>['映さない','後ろ姿'][cfg.hero],d=>cfg.hero=cfg.hero?0:1);row('画面の拡大',()=>['ドット優先','画面いっぱい'][cfg.fill],d=>cfg.fill=cfg.fill?0:1);
 p.w.append(el('p','help','移動：矢印・WASD　調べる：E・Enter　メニュー：Esc<br>会話の早送り：Shiftを押したまま（右上の▶▶でも可。もう一度押すと止まる）'),btn('もどる',()=>p.close(),{c:'opt bk',first:1}))}
/* ---------- 開始・再開 ---------- */
function reset(){token++;advance=null;busy=false;sc=null;show=null;camLock=null;dimV=dimTo=0;fade=fadeTo=0;ffOff();['#dlg','#ask','#get','#chap','#hud','#toast'].forEach(q=>$(q).hidden=true);Nav.length=0;document.querySelectorAll('#ui .panel').forEach(e=>e.remove());$('#fin').hidden=true}
function toTitle(){reset();S=null;mode='title';titleT=0;$('#tt').hidden=false;const m=$('#tm');m.innerHTML='';const any=['auto','s1','s2','s3'].some(k=>store.get(k));m.append(btn('はじめから',()=>{const go=()=>{hideTitle();newGame()};store.get('auto')?confirmBox('最初から始めますか？\n（自動セーブは上書きされます）',go):go()},{first:!any}),btn('つづきから',()=>slots('load',hideTitle),{dis:!any,first:any}),btn('設定',()=>settings()));$('#tb').hidden=!cleared();document.body.classList.remove('inmap');hud();Snd.loop('rain',0);Snd.loop('air',0);Snd.music('title');navSet(m)}
function hideTitle(){$('#tt').hidden=true;Nav.length=0}
function loadGame(d){hideTitle();reset();S=JSON.parse(JSON.stringify(d));S.flags.noplayer=0;mode='map';fade=1;setMap();hud();fadeIn(2.5);if(step().resume)run(step().resume)}
async function next(id){S.step=id;const st=step();if(st.enter)await st.enter();if(mode==='map'){setMap2();hud()}}
function setMap2(){const x=camX,y=camY;const old=actors;setMap();camX=x;camY=y}
let last=0;function loopF(t){const dt=Math.min(.05,(t-last)/1000||0);last=t;if(!window.__manual)frame(dt);requestAnimationFrame(loopF)}
async function boot(){frames();layout();Snd.vol.m=cfg.m/10;Snd.vol.s=cfg.s/10;await Promise.all(Object.entries(IMG).map(([k,u])=>new Promise(r=>{const i=new Image();i.onload=()=>{const c=mk(i.width,i.height);c.getContext('2d').drawImage(i,0,0);img[k]=c;r()};i.src=u})));try{await Promise.race([document.fonts.load('16px LGDot','あ'),new Promise(r=>setTimeout(r,2500))])}catch(e){}$('#load').remove();requestAnimationFrame(loopF);toTitle()}
