// 歩く・見る・見つける
import * as THREE from 'three';
import {makeWorld} from './core.js';
import {U} from './mats.js';
import {Sound} from './audio.js';
import {clamp,lerp,smooth,store} from './util.js';
const $=i=>document.getElementById(i),DEV=location.hash==='#dev',cv=$('c'),PI=Math.PI;
const touch=matchMedia('(pointer:coarse)').matches;if(touch)document.body.classList.add('touch');
const S=Object.assign({q:-1,vol:.8,mus:.7,sens:1,bob:!matchMedia('(prefers-reduced-motion:reduce)').matches,inv:false,w:'hare'},JSON.parse(store.get('kk.set')||'{}'));const save=()=>store.set('kk.set',JSON.stringify(S));
const found=new Set(JSON.parse(store.get('kk.found')||'[]')),snd=new Sound();
let R;try{R=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:DEV});}catch(e){$('go').textContent='この端末では3Dを表示できません';throw e;}
const SPOTS={start:['商店街の入口',.3,9.4,0,.10],cha:['茶屋の前',-.6,-12,.2,.05],bridge:['太鼓橋の上',0,-48.5,0,.10],plaza:['神社の大鳥居',0,-84.8,0,.20],top:['拝殿の前',0,-126.5,0,.12],path:['千本鳥居',11.9,-157.2,0,.02],end:['鳥居の先',0,-219.0,-.05,.04]};
const WX={hare:['晴れ',{rain:0,fog:1,petal:.55,wind:1,wet:.75,haze:1}],hana:['花吹雪',{rain:0,fog:.9,petal:1,wind:1.9,wet:.6,haze:1}],kiri:['霧',{rain:0,fog:2.3,petal:.3,wind:.7,wet:.85,haze:2.6}],ame:['雨',{rain:1,fog:1.5,petal:.15,wind:1.3,wet:1,haze:1.6}]};
(async()=>{const say=async(p,s)=>{$('bar').style.width=p*100+'%';$('go').textContent=s;await new Promise(r=>setTimeout(r,16));};
 await Promise.race([Promise.all([...new Set('神隠横丁百鬼夜祭屋茶団子')].map(c=>document.fonts.load('40px YS',c))),new Promise(r=>setTimeout(r,4000))]).catch(()=>{});
 const W=await makeWorld(R,say),L=W.life,cam=W.cam,K=W.K;cam.rotation.order='YXZ';
 // ---- 図鑑 ----
 const shop=(t)=>{const s=K.shops.find(q=>q.t===t);return[s.s*4.3,1.5,s.z];};const v3=a=>()=>a;
 const E=[
 ['maneki','物','招き猫',v3([-3.7,2.0,2.5]),4.5,'右手で福を、左手で客を招く。ここでは誰も来ないのに、手はいつも温かい。','商店街の入口の左'],
 ['waga','店','和菓子屋',v3(shop('wagashi')),4,'練り切りは朝になると消え、夜になるとまた並んでいる。','紫の暖簾の店'],
 ['daga','店','駄菓子屋',v3(shop('dagashi')),4,'代金は小さな箱へ。葉っぱのお金でも怒られないらしい。','風車の並ぶ店'],
 ['men','店','百面屋',v3(shop('omen')),4,'面のほうが客を選ぶ店。合う面があると、そっと目が合う。','狐の面が並ぶ店'],
 ['gofu','店','呉服屋',v3(shop('gofuku')),4,'月の光で染めた反物。広げると夜桜の匂いがする。','反物の並ぶ店'],
 ['kin','店','金魚屋',v3(shop('kingyo')),4,'夜が更けると、いちばん古い金魚から空へ帰っていく。','青く光る店'],
 ['yado','隠し','宿の影',v3([-5.3,4.4,K.shops.find(q=>q.t==='yado').z+1.9]),12,'二階の障子に狐の影。数えるたびに、しっぽの数がちがう。','宿の二階の障子を見上げる'],
 ['hashi','場所','太鼓橋',v3([0,1.9,-48.5]),3.5,'川のこちらは町の灯り、むこうは神さまの灯り。','川にかかる橋'],
 ['kitsune','場所','狐の石像',v3([-7.3,4.0,-101.4]),8,'苔の台座に座る一対。赤い前掛けは毎晩新しくなる。','大鳥居の両脇'],
 ['suzu','場所','拝殿の大鈴',v3([0,8.9,-130.3]),6,'鳴らすと、遠くの山で龍が目を覚ます。','石段の上の拝殿'],
 ['ema','場所','絵馬掛け',v3([-13,8.4,-128.5]),4.5,'願いごとは全部ひらがな。書いたのは木霊たちらしい。','境内の左手前'],
 ['shin','場所','神木',v3([-13.8,9.3,-147.2]),6.5,'町ができる前から立つ杉。耳をあてると、川の音がする。','境内の左奥'],
 ['senbon','場所','千本鳥居',v3([W.pathX(-184),W.pathH(-184)+1.5,-184]),3,'くぐった数は、行きと帰りで必ずちがう。','境内の右奥から続く道'],
 ['saki','場所','鳥居の先',v3([0,17.5,-226.4]),5,'雲の海に、月へのぼる鳥居が続く。ここから先は、神さまの道。','千本鳥居を抜けた先'],
 ['kasa','妖怪','唐傘お化け',()=>pos(L.parade[1].g,1),4,'雨が好きで、晴れの日も下駄をはいて跳ねまわる。','通りの行列の中'],
 ['chochin','妖怪','提灯お化け',()=>pos(L.parade[2].g,.4),4,'油が減ると眠くなる。舌を出すのは、ごきげんのしるし。','通りの行列の中'],
 ['tanuki','妖怪','列頭の狸',()=>pos(L.parade[0].g,.6),4,'行列の先頭。道を知っているふりがうまい。','通りの行列の先頭'],
 ['neko','隠し','化け猫',()=>pos(L.cat.g,.5),9,'看板の上が定位置。下を通る足音で、だれか当てる。','右側の屋根の上'],
 ['kappa','妖怪','河童',()=>pos(L.kappa.g,.6),9,'橋の下で皿に月を映している。胡瓜屋の開店を待って百年。','太鼓橋から川をのぞく'],
 ['byakko','妖怪','白狐',()=>pos(L.whiteFox.g,.6),5,'橋のたもとの案内役。ついて来いとは、けっして言わない。','太鼓橋の上'],
 ['kodama','妖怪','木霊',v3([-11.2,7.4,-146.4]),5,'神木の根元に集まる。首をかしげる音が、ころころと鳴る。','神木の根元'],
 ['kyubi','隠し','九尾の狐',()=>L.kyubi.g.visible?pos(L.kyubi.g,.7):[0,-99,0],12,'大鈴の音に誘われて現れる。九つの尾の先に、九つの火。','大鈴を鳴らしたあとの境内'],
 ['ittan','空','一反木綿',()=>{const p=L.ittan.position;return[p.x,p.y,p.z];},30,'風にのって屋根の上を行き来する。洗濯物にまぎれるのが得意。','商店街の空を見つめる'],
 ['koi','空','光の錦鯉',()=>{const p=L.fish[0].pos;return[p.x,p.y,p.z];},60,'雲の間を泳ぐ大きな鯉。通ったあとに、金の粒がのこる。','空の大きな鯉を見つめる'],
 ['ryu','空','月を渡る龍',()=>L.dr.far>6&&L.dr.far<40||L.dr.near>4&&L.dr.near<30?[L.headPos.x,L.headPos.y,L.headPos.z]:[0,-99,0],600,'月の前をよぎる銀の龍。見えた夜は、よい夢をみる。','月のあたりを見張る。大鈴も試す']];
 const tv=new THREE.Vector3();function pos(g,h){const s=g.scale.y;return[g.position.x,g.position.y+h*s,g.position.z];}
 // ---- 表示 ----
 let noteT=0,areaT=0,area='';const note=(b,t,s=7)=>{$('note').innerHTML='';const e=document.createElement('b');e.textContent=b;$('note').append(e,t);$('note').classList.add('on');noteT=s;};
 const learn=e=>{const n=!found.has(e[0]);if(n){found.add(e[0]);store.set('kk.found',JSON.stringify([...found]));snd.found();}note(e[2],e[5]+(n?'　図鑑に記した（'+found.size+'／'+E.length+'）':''));if(found.size===E.length&&n)setTimeout(()=>note('すべて見つけた','この町は、もうあなたを知っている。',9),7500);};
 const el=(t,p={},...c)=>{const n=document.createElement(t);Object.assign(n,p);n.append(...c);return n;};let open=null,lastF=null;
 const show=k=>{if(open===null)lastF=document.activeElement;open=k;keys.clear();document.exitPointerLock?.();const s=$('sheet');s.innerHTML='';const x=el('button',{textContent:'町へもどる',onclick:hide});s.append(el('header',{},el('h3',{textContent:{book:'発見図鑑　'+found.size+'／'+E.length,go:'場所をえらぶ',set:'設定'}[k]}),x));
  if(k==='book')for(const c of['店','場所','物','妖怪','空','隠し']){s.append(el('h4',{textContent:c}));const g=el('div',{id:'book'});for(const e of E.filter(q=>q[1]===c)){const f=found.has(e[0]);g.append(el('div',{className:f?'':'no'},el('b',{textContent:f?e[2]:'まだ見ぬもの'}),f?e[5]:'てがかり：'+e[6]));}s.append(g);}
  if(k==='go'){const r=el('div',{className:'row'});for(const q in SPOTS)r.append(el('button',{textContent:SPOTS[q][0],onclick:()=>{hide();warp(q);}}));s.append(r);}
  if(k==='set'){const r=el('div',{className:'row'});for(const q in WX)r.append(el('button',{textContent:WX[q][0],className:S.w===q?'on':'',onclick(){S.w=q;save();[...r.children].forEach(b=>b.classList.toggle('on',b===this));}}));s.append(el('h4',{textContent:'天気'}),r);
   const rg=(t,k,a,b)=>el('label',{},el('span',{textContent:t}),el('input',{type:'range',min:a,max:b,step:.05,value:S[k],oninput(){S[k]=+this.value;snd.vol=S.vol;snd.mus=S.mus;save();}}));s.append(el('h4',{textContent:'音'}),rg('全体の音量','vol',0,1),rg('音楽','mus',0,1),el('h4',{textContent:'操作と見た目'}),rg('視点の速さ','sens',.3,2.5));
   const ck=(t,k)=>el('label',{},el('span',{textContent:t}),el('input',{type:'checkbox',checked:S[k],onchange(){S[k]=this.checked;save();}}));s.append(ck('歩く揺れ','bob'),ck('上下を反転','inv'));
   const qr=el('div',{className:'row'});[[-1,'自動'],[0,'軽い'],[1,'標準'],[2,'きれい'],[3,'最高']].forEach(([q,t])=>qr.append(el('button',{textContent:t,className:S.q===q?'on':'',onclick(){S.q=q;save();if(q>=0)setQ(q);[...qr.children].forEach(b=>b.classList.toggle('on',b===this));}})));s.append(el('h4',{textContent:'画質'}),qr);}
  $('panel').classList.add('on');x.focus();};
 const hide=()=>{open=null;$('panel').classList.remove('on');lastF?.focus?.();cv.focus?.();};$('panel').onclick=e=>{if(e.target===$('panel'))hide();};$('bBook').onclick=()=>show('book');$('bGo').onclick=()=>show('go');$('bSet').onclick=()=>show('set');
 // ---- 画質 ----
 const Q=[{px:.5e6,msaa:0,mir:.3,half:3,sh:1024},{px:.95e6,msaa:2,mir:.4,half:2,sh:2048},{px:2.1e6,msaa:4,mir:.5,half:2,sh:2048},{px:4.2e6,msaa:4,mir:.6,half:2,sh:2048}];let qi=S.q>=0?S.q:touch?0:2;
 const resize=()=>{const w=innerWidth,h=innerHeight,q=Q[qi],d=Math.min(devicePixelRatio||1,2),s=Math.min(d,Math.sqrt(q.px/(w*h)));W.size(Math.max(2,w*s|0),Math.max(2,h*s|0),q);L.spark.material.uniforms.pxh.value=h*s*.5;cam.fov=w>h?clamp(2*Math.atan(Math.tan(37*PI/180)/(w/h))*57.3,46,64):70;cam.updateProjectionMatrix();};
 const setQ=q=>{qi=q;resize();};addEventListener('resize',resize);
 // ---- 動き ----
 const P=new THREE.Vector3(.3,0,9.4);let yaw=0,pitch=.10,vy=0,vx=0,vz=0,air=false,eye=1.6,bob=0,stp=0,gy=0,t=0,started=false,look=null,gaze=0,gz=null,bellT=-99;const keys=new Set(),mv={x:0,y:0};
 const warp=k=>{const s=SPOTS[k];$('fade').classList.add('on');setTimeout(()=>{P.set(s[1],0,s[2]);P.y=gy=W.ground(P.x,P.z)??0;yaw=s[3];pitch=s[4];vx=vz=vy=0;area='';setTimeout(()=>$('fade').classList.remove('on'),120);},480);};
 const free=(x,z,y)=>{const g=W.ground(x,z);if(g===null||g-y>.62)return false;for(const c of W.cols)if(x>c[0]-.24&&x<c[2]+.24&&z>c[1]-.24&&z<c[3]+.24&&y<c[5]-.12&&y+1.5>c[4])return false;return true;};
 const act=()=>{if(!look)return;learn(look);if(look[0]==='suzu'){snd.ring([0,8.9,-130.3]);bellT=t;setTimeout(()=>{L.callNear();setTimeout(()=>snd.roar([L.headPos.x,L.headPos.y,L.headPos.z]),3500);},5000);}};
 $('act').onclick=act;const jump=()=>{if(!air){vy=4.3;air=true;}};$('jump').onpointerdown=e=>{e.preventDefault();jump();};
 addEventListener('keydown',e=>{if(!started)return;if(open){if(e.key==='Escape')hide();return;}const k=e.code;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault();if(k==='KeyE'||k==='Enter'){if(!e.repeat&&document.activeElement?.tagName!=='BUTTON'||k==='KeyE')act();return;}if(k==='KeyB')return show('book');if(k==='KeyM')return show('go');if(k==='Space'&&!e.repeat)jump();keys.add(k);});
 addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
 const turn=(dx,dy,k)=>{yaw-=dx*k*S.sens;pitch=clamp(pitch-dy*k*S.sens*(S.inv?-1:1),-1.35,1.45);};
 let drag=null,stick=null;cv.addEventListener('pointerdown',e=>{if(!started||open)return;$('help').classList.add('hide');if(e.pointerType==='mouse'){if(document.pointerLockElement===cv){act();return;}const r=cv.requestPointerLock?.();r?.catch?.(()=>{});drag={id:e.pointerId,x:e.clientX,y:e.clientY};return;}
  cv.setPointerCapture?.(e.pointerId);if(e.clientX<innerWidth*.42&&e.clientY>innerHeight*.35&&!stick)stick={id:e.pointerId,x:e.clientX,y:e.clientY};else if(!drag)drag={id:e.pointerId,x:e.clientX,y:e.clientY};});
 addEventListener('pointermove',e=>{if(document.pointerLockElement===cv){turn(e.movementX,e.movementY,.0021);return;}if(drag&&e.pointerId===drag.id){turn(e.clientX-drag.x,e.clientY-drag.y,e.pointerType==='mouse'?.0035:.0052);drag.x=e.clientX;drag.y=e.clientY;}else if(stick&&e.pointerId===stick.id){let x=(e.clientX-stick.x)/46,y=(e.clientY-stick.y)/46;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}mv.x=x;mv.y=y;mv.run=l>1.5;$('nub').style.transform=`translate(${x*36}px,${y*36}px)`;}});
 const up=e=>{if(drag?.id===e.pointerId)drag=null;if(stick?.id===e.pointerId){stick=null;mv.x=mv.y=0;$('nub').style.transform='';}};addEventListener('pointerup',up);addEventListener('pointercancel',up);
 const wx={...WX[S.w in WX?S.w:'hare'][1]};const F=new THREE.Vector3(),hz0=U.uHaze.value,fog0=W.post.vol.u.uFog.value;let farT=9;
 const step=dt=>{t+=dt;U.uT.value=t;const tg=WX[S.w in WX?S.w:'hare'][1];for(const k in tg)wx[k]+=(tg[k]-wx[k])*Math.min(1,dt*.6);U.uRain.value=wx.rain<.01?0:wx.rain;U.uWet.value=wx.wet;U.uWind.value=wx.wind;U.uHaze.value=hz0*wx.haze;W.post.vol.u.uFog.value=fog0*wx.fog;W.petals.material.uniforms.uAmt.value=wx.petal;W.rain.visible=wx.rain>.02;W.rain.material.uniforms.uA.value=wx.rain;
  if(started&&!open){const k=q=>keys.has(q)?1:0;let mx=k('KeyD')+k('ArrowRight')-k('KeyA')-k('ArrowLeft')+mv.x,mz=k('KeyS')+k('ArrowDown')-k('KeyW')-k('ArrowUp')+mv.y;const l=Math.hypot(mx,mz);if(l>1){mx/=l;mz/=l;}const run=k('ShiftLeft')||k('ShiftRight')||mv.run&&stick,sp=run?6.2:2.9,c=Math.cos(yaw),s=Math.sin(yaw);const wx_=(mx*c+mz*s)*sp,wz=(-mx*s+mz*c)*sp,a=1-Math.exp(-dt*(air?2:10));vx+=(wx_-vx)*a;vz+=(wz-vz)*a;
   const n=Math.ceil(Math.hypot(vx,vz)*dt/.12)||1;for(let i=0;i<n;i++){const dx=vx*dt/n,dz=vz*dt/n;if(free(P.x+dx,P.z,P.y))P.x+=dx;else vx*=.2;if(free(P.x,P.z+dz,P.y))P.z+=dz;else vz*=.2;const g=W.ground(P.x,P.z);if(g!==null)gy=g;}
   if(air||gy<P.y-.5){air=true;vy-=12*dt;P.y+=vy*dt;if(P.y<=gy){P.y=gy;air=false;if(vy<-2)snd.foot('stone',1.5);vy=0;}}else{P.y+=(gy-P.y)*(1-Math.exp(-dt*14));}
   const v=Math.hypot(vx,vz);if(!air&&v>.4){const q=bob;bob+=v*dt*(run?1.05:1.42);if(Math.floor(bob)!==Math.floor(q))snd.foot(Math.abs(P.z+48.5)<7&&Math.abs(P.x)<2.6||P.z<-129&&P.z>-136&&P.y>7.2?'wood':'stone',run?1.3:1);}
   stp+=((v>.4&&!air&&S.bob?1:0)-stp)*Math.min(1,dt*6);}
  cam.position.set(P.x+Math.cos(bob*PI)*.012*stp*Math.cos(yaw),P.y+eye+Math.abs(Math.sin(bob*PI))*.030*stp,P.z);cam.rotation.set(pitch,yaw,Math.cos(bob*PI)*.0016*stp);cam.updateMatrixWorld();cam.getWorldDirection(F);
  W.mirY=P.z>Z0?0:gy;
  farT-=dt;if(farT<0){farT=170+Math.random()*120;if(W.K)L.callFar();}
  L.kyubi.g.visible=t-bellT<90&&t-bellT>4||(t%420)>360;
  L.update(t,dt,cam.position);snd.update(dt,cam.position,F,K,wx);
  // 見つける
  if(started){let b=null,bs=-1,sky=null;for(const e of E){const p=e[3]();tv.set(p[0]-cam.position.x,p[1]-cam.position.y,p[2]-cam.position.z);const d=tv.length();if(d>e[4])continue;const c=tv.dot(F)/d;if(e[1]==='空'){if(c>.93&&!found.has(e[0]))sky=e;}else{const need=Math.cos(Math.atan(1.25/d)+.10),s=c-need;if(s>0&&s*3-d*.05>bs){bs=s*3-d*.05;b=e;}}}
   if(b!==look){look=b;$('act').classList.toggle('on',!!b);if(b){$('act').innerHTML='';$('act').append(el('b',{textContent:touch?'調べる':'E'}),b[2]);}}
   if(sky&&sky===gz){gaze+=dt;if(gaze>1.1){learn(sky);gaze=0;gz=null;}}else{gz=sky;gaze=0;}
   const a=P.z>-41?'百鬼商店街':P.z>-56?'浮世川':P.z>-84?'参道の店なみ':P.z>-157?'千鳥居神社':P.z>-213?'千本鳥居':'鳥居の先';if(a!==area){area=a;$('area').innerHTML='';$('area').append(a,el('small',{textContent:{百鬼商店街:'HYAKKI SHOTENGAI',浮世川:'UKIYO RIVER',参道の店なみ:'SANDO',千鳥居神社:'SENDORII SHRINE',千本鳥居:'THOUSAND TORII',鳥居の先:'BEYOND THE GATE'}[a]}));$('area').classList.add('on');areaT=5;}
   if(areaT>0&&(areaT-=dt)<=0)$('area').classList.remove('on');if(noteT>0&&(noteT-=dt)<=0)$('note').classList.remove('on');}};
 const Z0=-106;const begin=()=>{started=true;$('title').classList.add('off');document.body.classList.add('play');$('title').inert=true;snd.vol=S.vol;snd.mus=S.mus;snd.start();cv.tabIndex=-1;cv.focus();$('help').textContent='W A S D で歩く　Shift で走る　Space で跳ぶ　マウスで見回す（画面をクリック）　E で調べる　B 図鑑　M 場所';setTimeout(()=>$('help').classList.add('hide'),16000);};$('go').onclick=begin;
 document.addEventListener('visibilitychange',()=>{if(!snd.c)return;document.hidden?snd.c.suspend():snd.c.resume();});
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;$('title').inert=false;$('title').classList.remove('off');$('lead').textContent='表示が止まりました。ページを読み込み直すと、つづきから歩けます。';$('go').disabled=false;$('go').textContent='読み込み直す';$('go').onclick=()=>location.reload();});
 let last=0,lost=false,acc=0,cnt=0,hold=0;resize();await say(.93,'月を磨いています');step(.016);W.frame();await say(1,'のれんをくぐる');$('go').disabled=false;$('bar').style.opacity=0;
 const loop=n=>{if(lost)return;requestAnimationFrame(loop);const raw=(n-last)/1000;last=n;const dt=clamp(raw,.001,.05);if(open&&cnt++%4)return;step(dt);W.frame();
  // 重い時は画質を自動で下げ、余裕が続けば戻す
  if(S.q<0&&started&&!document.hidden&&raw<.5){acc=acc*.97+raw*.03;if((hold-=raw)<0){if(acc>.030&&qi>0){setQ(qi-1);hold=6;acc=.02;W.maxQ=qi;}else if(acc<.0125&&qi<Math.min(2,W.maxQ??2)){setQ(qi+1);hold=12;acc=.018;}}}};
 if(DEV){window.__k={free,act,sheet:show,hide,W,U,R,THREE,E,found,snd,step,begin,warp,keys,S,wx,P,
  get st(){return{x:P.x,y:P.y,z:P.z,yaw,pitch,air,area,look:look?.[2],qi};},set(x,z,y,p){P.set(x,0,z);P.y=gy=W.ground(x,z)??0;yaw=y;pitch=p;vx=vz=0;},
  shot(w,h,x,y,z,ya,pi,fov=60,tt=8,ev){W.size(w,h,{msaa:2});L.spark.material.uniforms.pxh.value=h/2;cam.fov=fov;cam.updateProjectionMatrix();cam.position.set(x,y,z);cam.rotation.set(pi,ya,0);cam.updateMatrixWorld();U.uT.value=tt;if(ev){L.dr[ev[0]]=ev[1];L.anchor.copy(cam.position);}for(let i=0;i<40;i++)L.update(tt-4+i*.1,.1,cam.position);if(ev)L.dr[ev[0]]=ev[1];L.update(tt,0,cam.position);L.kyubi.g.visible=true;W.mirY=z<-106?(W.ground(x,z)??0):0;W.frame();return[R.info.render.triangles,R.info.render.calls];}};console.log('ready',JSON.stringify(W.tm),W.tris,JSON.stringify(W.lv));}
 else requestAnimationFrame(n=>{last=n;loop(n);});
})().catch(e=>{console.error('FAIL',e.stack);$('go').textContent='読み込めませんでした';});
