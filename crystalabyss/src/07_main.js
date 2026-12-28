/* ===================== audio : everything synthesised ===================== */
const AU={ctx:null,on:store.get('sound',true)};
const BGM=new Audio();BGM.loop=true;BGM.preload='auto';
fetch('bgm.mp3').then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>{BGM.src=URL.createObjectURL(b);bgmPlay()}).catch(()=>{BGM.src='bgm.mp3';bgmPlay()});
function audioStart(){if(AU.ctx){if(AU.ctx.state==='suspended')AU.ctx.resume();bgmPlay();return}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const x=AU.ctx=new C();
  const master=x.createGain();master.gain.value=0;const comp=x.createDynamicsCompressor();master.connect(comp).connect(x.destination);AU.master=master;
  const sr=x.sampleRate,buf=(sec,ch,f)=>{const b=x.createBuffer(ch,sec*sr|0,sr);for(let c=0;c<ch;c++)f(b.getChannelData(c),c);return b};
  const rv=x.createConvolver();rv.buffer=buf(5,2,d=>{let l=0;for(let i=0;i<d.length;i++){const t=i/sr;l+=((Math.random()*2-1)-l)*(.55*exp(-t*.5)+.06);d[i]=l*exp(-t*1.15)*min(1,t*40)}});const wet=x.createGain();wet.gain.value=.8;rv.connect(wet).connect(master);AU.rv=rv;
  const noiseBuf=brown=>buf(4,2,d=>{let l=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;if(brown){l=(l+.02*w)/1.02;d[i]=l*3.5}else d[i]=w*.5}const n=sr*.2|0;for(let i=0;i<n;i++){const t=i/n;d[i]=d[i]*t+d[d.length-n+i]*(1-t)}});
  const loop=(b,type,f,q,g,dest)=>{const s=x.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=0;s.loopEnd=3.8;const fl=x.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const gn=x.createGain();gn.gain.value=g;s.connect(fl).connect(gn).connect(dest);s.start(0,Math.random()*3);return{gn,fl}};
  const br=noiseBuf(true),wh=noiseBuf(false);
  // falls: roar and hiss, placed in space
  const pan=x.createStereoPanner?x.createStereoPanner():x.createGain(),fall=x.createGain();fall.gain.value=0;fall.connect(pan).connect(master);pan.connect(rv);
  AU.fall=fall;AU.pan=pan;loop(br,'lowpass',420,.3,.9,fall);loop(wh,'bandpass',1100,.4,.22,fall);AU.hiss=loop(wh,'highpass',2600,.3,.07,fall).gn;
  // the deep voice of the cave
  loop(br,'lowpass',90,1.2,.5,master);const air=loop(br,'bandpass',260,2.5,.12,rv);const lfo=x.createOscillator(),lg=x.createGain();lfo.frequency.value=.043;lg.gain.value=110;lfo.connect(lg).connect(air.fl.frequency);lfo.start();
  // music: the supplied track, on its own gain so the ambience compressor leaves it alone
  const mg=x.createGain();mg.gain.value=0;x.createMediaElementSource(BGM).connect(mg).connect(x.destination);AU.mus=mg;
  setVol()}
function setVol(){if(!AU.master)return;AU.master.gain.setTargetAtTime(AU.on?.85:0,AU.ctx.currentTime,.4);AU.mus.gain.setTargetAtTime(AU.on?.4:0,AU.ctx.currentTime,.5);if(AU.on)bgmPlay();else setTimeout(()=>{if(!AU.on)BGM.pause()},1200)}
function bgmPlay(){if(AU.on&&AU.ctx&&!document.hidden&&BGM.src&&BGM.paused)BGM.play().catch(()=>{})}
/* phones only start sound from a touch, so try again on any touch or key */
for(const e of['pointerdown','keydown'])addEventListener(e,()=>{if(AU.ctx){if(AU.ctx.state==='suspended'&&AU.on)AU.ctx.resume();bgmPlay()}},{passive:true});
function plink(vol,p){const x=AU.ctx;if(!x||!AU.on||vol<.003||x.state!=='running')return;const t=x.currentTime,o=x.createOscillator(),g=x.createGain(),f=700+Math.random()*900;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*2.1,t+.07);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(1e-4,t+.16);o.connect(g);g.connect(AU.rv);g.connect(AU.master);o.start(t);o.stop(t+.2)}
function footstep(wet,run){const x=AU.ctx;if(!x||!AU.on||x.state!=='running')return;const t=x.currentTime;
  if(!AU.stepBuf){const b=x.createBuffer(1,x.sampleRate*.4|0,x.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(Math.random()<.5?1:.25);AU.stepBuf=b}
  const hit=(type,f,q,vol,len,at)=>{const s=x.createBufferSource();s.buffer=AU.stepBuf;const fl=x.createBiquadFilter();fl.type=type;fl.frequency.value=f*(.85+Math.random()*.3);fl.Q.value=q;const g=x.createGain();g.gain.setValueAtTime(1e-4,t+at);g.gain.exponentialRampToValueAtTime(vol*(run?1.3:1),t+at+.008);g.gain.exponentialRampToValueAtTime(1e-4,t+at+len);
    s.connect(fl).connect(g);g.connect(AU.master);g.connect(AU.rv);s.start(t+at,Math.random()*.1,len+.02)};
  hit('lowpass',190,.7,.11,.11,0);
  if(wet){hit('bandpass',1500,.8,.055,.24,.01);hit('highpass',3200,.5,.022,.3,.04)}else{hit('bandpass',950,.9,.030,.085,.004);hit('highpass',2400,.6,.010,.06,.035)}}
function audioFrame(){if(!AU.ctx||!AU.on)return;let g=0,px=0;const rx=cos(P.yaw),rz=-sin(P.yaw);for(const f of FALLS){const dx=f.fx-P.x,dz=f.fz-P.z,d=hypot(dx,dz),k=(f.w/22)/(1+pow(d/30,2));g+=k;px+=k*(dx*rx+dz*rz)/(d+1)}
  const T=AU.ctx.currentTime;AU.fall.gain.setTargetAtTime(min(.75,.04+g*.8),T,.2);AU.hiss.gain.setTargetAtTime(min(.12,g*.12),T,.2);if(AU.pan.pan)AU.pan.pan.setTargetAtTime(clamp(px/(g+.05)*.8,-.8,.8),T,.2)}
document.addEventListener('visibilitychange',()=>{if(!AU.ctx)return;if(document.hidden){BGM.pause();AU.ctx.suspend()}else{AU.ctx.resume();bgmPlay()}});

/* ===================== player ===================== */
const P={x:-46,z:50,y:5.3,yaw:-.72,pitch:.06,vx:0,vz:0,bob:0};
/* camera feel: P holds what the hand asked for, C is the lens that follows it */
const C={yaw:-.72,pitch:.06,roll:0,run:0,arrive:0,amp:0,wet:0,prevYaw:-.72,fov:76};
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1;
const glide={x:0,y:0,px:0,py:0};
function camSnap(){C.yaw=C.prevYaw=P.yaw;C.pitch=P.pitch;C.roll=C.run=C.amp=0;glide.x=glide.y=glide.px=glide.py=0;snapFocus=true}
function camStep(dt){
  // a flicked view keeps drifting for a moment
  if(look.size){const k=1-exp(-dt*18);glide.x+=(clamp(glide.px/max(dt,.001),-2.6,2.6)-glide.x)*k;glide.y+=(clamp(glide.py/max(dt,.001),-1.6,1.6)-glide.y)*k}
  else if(calm){P.yaw+=glide.x*dt;P.pitch=clamp(P.pitch+glide.y*dt,-1.35,1.45);const k=exp(-dt*7.5);glide.x*=k;glide.y*=k}
  glide.px=glide.py=0;
  const k=1-exp(-dt*15);C.yaw+=(P.yaw-C.yaw)*k;C.pitch+=(P.pitch-C.pitch)*k;
  const sp=hypot(P.vx,P.vz),side=P.vx*cos(C.yaw)-P.vz*sin(C.yaw),turn=(C.yaw-C.prevYaw)/max(dt,.001);C.prevYaw=C.yaw;
  C.roll+=(calm*clamp(-side*.0024+turn*.008,-.03,.03)-C.roll)*(1-exp(-dt*5));
  C.run+=(clamp((sp-5.2)/5,0,1)-C.run)*(1-exp(-dt*3.5));
  C.amp+=(min(1,sp/4)-C.amp)*(1-exp(-dt*6));
  C.arrive*=exp(-dt*1.3);
  let near=0;for(const f of FALLS){const d=hypot(f.fx-P.x,f.fz-P.z);near=max(near,clamp(1-(d-12)/(f.w>15?26:12),0,1))}
  C.wet+=(near-C.wet)*(1-exp(-dt*(near>C.wet?.7:.25)));mOut.uniforms.uWet.value=C.wet}
const CH_=new Map();
function hashCollide(){for(const c of COLLIDE.filter(c=>c.keep||climbD(c.x,c.z)>c.r+1.6))for(let i=floor((c.x-c.r-1)/8);i<=floor((c.x+c.r+1)/8);i++)for(let k=floor((c.z-c.r-1)/8);k<=floor((c.z+c.r+1)/8);k++){const key=i+','+k;let a=CH_.get(key);if(!a)CH_.set(key,a=[]);a.push(c)}}
function canStand(x,z,fx,fz){const y=F(x,z);if(y<-.95)return false;if(SD(x,y+1.2,z)>-.5||SD(x,y+2.1,z)>-.3)return false;
  if(fx!==undefined){const d=hypot(x-fx,z-fz);if(d>1e-4&&(y-F(fx,fz))/d>1.35)return false}
  const a=CH_.get(floor(x/8)+','+floor(z/8));if(a)for(const c of a){const d=hypot(x-c.x,z-c.z);if(d<c.r+.35&&y<c.y&&(fx===undefined||d<hypot(fx-c.x,fz-c.z)))return false}
  return true}
function move(dx,dz){const L=hypot(dx,dz);if(L<1e-5)return;const n=max(1,Math.ceil(L/.3));for(let i=0;i<n;i++){const sx=dx/n,sz=dz/n;let ok=false;
  for(const a of[0,.5,-.5,1,-1,1.35,-1.35]){const c=cos(a),s=sin(a),k=cos(a),mx=(sx*c-sz*s)*k,mz=(sx*s+sz*c)*k;if(canStand(P.x+mx,P.z+mz,P.x,P.z)){P.x+=mx;P.z+=mz;ok=true;break}}if(!ok)break}}
const keys=new Set(),stick={id:null,x:0,y:0,ox:0,oy:0},look=new Map();let playing=false,padRun=false;
const lookBy=(dx,dy,k)=>{P.yaw-=dx*k;P.pitch=clamp(P.pitch-dy*k,-1.35,1.45);glide.px-=dx*k;glide.py-=dy*k};
const $=s=>document.querySelector(s),stickEl=$('#stick');
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{if(!playing)return;$('#menu').classList.remove('on');try{canvas.setPointerCapture(e.pointerId)}catch(_){}
  if(e.pointerType!=='mouse'&&stick.id===null&&e.clientX<innerWidth*.45){stick.id=e.pointerId;stick.ox=e.clientX;stick.oy=e.clientY;stick.x=stick.y=0;stickEl.style.display='block';stickEl.style.left=e.clientX+'px';stickEl.style.top=e.clientY+'px';stickEl.firstChild.style.transform=''}
  else{look.set(e.pointerId,[e.clientX,e.clientY]);glide.x=glide.y=glide.px=glide.py=0}});
canvas.addEventListener('pointermove',e=>{if(e.pointerId===stick.id){let dx=(e.clientX-stick.ox)/52,dy=(e.clientY-stick.oy)/52;const l=hypot(dx,dy);if(l>1){dx/=l;dy/=l}stick.x=dx;stick.y=dy;stickEl.firstChild.style.transform=`translate(${dx*36}px,${dy*36}px)`;return}
  const p=look.get(e.pointerId);if(!p)return;lookBy(e.clientX-p[0],e.clientY-p[1],e.pointerType==='mouse'?.0035:.0052);p[0]=e.clientX;p[1]=e.clientY});
const pup=e=>{if(e.pointerId===stick.id){stick.id=null;stick.x=stick.y=0;stickEl.style.display='none'}look.delete(e.pointerId)};
canvas.addEventListener('pointerup',pup);canvas.addEventListener('pointercancel',pup);
for(const t of['touchmove','gesturestart','dblclick'])document.addEventListener(t,e=>{if(!e.target.closest||!e.target.closest('#menu'))e.preventDefault()},{passive:false});
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;keys.add(e.code);if(e.code.startsWith('Arrow'))e.preventDefault();if(e.code==='KeyM')$('#bSound').click()});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
function control(dt){
  let f=0,s=0,run=keys.has('ShiftLeft')||keys.has('ShiftRight');
  if(keys.has('KeyW')||keys.has('ArrowUp'))f+=1;if(keys.has('KeyS')||keys.has('ArrowDown'))f-=1;if(keys.has('KeyA'))s-=1;if(keys.has('KeyD'))s+=1;
  if(keys.has('ArrowLeft'))P.yaw+=dt*1.7;if(keys.has('ArrowRight'))P.yaw-=dt*1.7;
  if(stick.id!==null){const l=hypot(stick.x,stick.y);if(l>.12){f-=stick.y;s+=stick.x;if(l>.97&&-stick.y>.8)run=true}}
  const gp=navigator.getGamepads?[...navigator.getGamepads()].find(g=>g):null;
  if(gp){const dz=v=>abs(v)>.16?v:0;s+=dz(gp.axes[0]||0);f-=dz(gp.axes[1]||0);P.yaw-=dz(gp.axes[2]||0)*dt*2.4;P.pitch=clamp(P.pitch-dz(gp.axes[3]||0)*dt*1.8,-1.35,1.45);if(gp.buttons[10]&&gp.buttons[10].pressed||gp.buttons[7]&&gp.buttons[7].pressed)run=true}
  const l=hypot(f,s);if(l>1){f/=l;s/=l}
  const sp=run?11:4.8,wade=F(P.x,P.z)<-.05?.55:1,tx=(-sin(P.yaw)*f+cos(P.yaw)*s)*sp*wade,tz=(-cos(P.yaw)*f-sin(P.yaw)*s)*sp*wade,k=1-exp(-dt*(f||s?4.6:6.5));
  P.vx+=(tx-P.vx)*k;P.vz+=(tz-P.vz)*k;const ox=P.x,oz=P.z;move(P.vx*dt,P.vz*dt);
  const moved=hypot(P.x-ox,P.z-oz),pb=P.bob;P.bob+=moved*(run?1.2:1.7);
  const g=F(P.x,P.z);P.y+=(g+1.68-P.y)*(1-exp(-dt*10));
  if(moved>.002&&floor(P.bob/PI)!==floor(pb/PI)){const wet=g<-.05;footstep(wet,run);if(wet){ripple(P.x,P.z,1.1);plink(.025,0)}}}
function place(){const t=U.uT.value,a=C.amp*calm,still=(1-C.amp)*calm*(playing?1:0),step=sin(P.bob);
  const up=(abs(step)-.64)*(.085+.05*C.run)*a+sin(t*1.45)*.014*still,side=cos(P.bob)*.034*a;
  camera.position.set(P.x+cos(C.yaw)*side,P.y+up,P.z-sin(C.yaw)*side);
  camera.rotation.set(C.pitch+sin(t*1.45+1.1)*.0022*still-abs(step)*.0035*a,C.yaw+sin(t*.37)*.0026*still,C.roll+cos(P.bob)*.0042*a,'YXZ');
  const fov=C.fov+calm*(C.run*7+C.arrive*9);if(abs(camera.fov-fov)>.02){camera.fov=fov;camera.updateProjectionMatrix()}}

/* ===================== places, UI ===================== */
const SPOTS=[
 ['01 大いなる入口',0,251,0,.1],['02 結晶の山脈',-52,150,-1.45,.05],['03 深淵の地底湖',-46,50,-.72,.06],['04 落ちる帳の滝',84,40,-.55,.12],['05 光る植物の園',-168,-8,-.55,-.04],['06 結晶の大聖堂',44,-188,.83,.3],
 ['展望｜滝の水しぶき',88,-3,-.72,.26],['展望｜湖の堤道',10,40,.3,.08],['展望｜大聖堂の南',0,-160,0,.36],['展望｜入口の高台',2,252,.05,-.02],['展望｜大結晶の根元',0,-216,0,.5]];
let areaId=0,areaT=0;
function showArea(a){const el=$('#area');el.querySelector('b').textContent=a.en;el.querySelector('span').textContent=a.ja;el.classList.add('on');clearTimeout(areaT);areaT=setTimeout(()=>el.classList.remove('on'),4200)}
function checkArea(){let best=null,bd=1e9;for(const a of AREAS){const d=hypot(P.x-a.x,(P.z-a.z))/(a.id===3?95:a.id===6?80:52);if(d<bd){bd=d;best=a}}if(bd<1&&best.id!==areaId){areaId=best.id;showArea(best)}}
let fade=0,fadeTo=1,pending=null;
function teleport(x,z,yaw,pitch){P.x=x;P.z=z;if(!canStand(x,z)){o:for(let r=1;r<30;r+=1)for(let a=0;a<TAU;a+=.4)if(canStand(x+cos(a)*r,z+sin(a)*r)){P.x=x+cos(a)*r;P.z=z+sin(a)*r;break o}}P.yaw=yaw;P.pitch=pitch;P.vx=P.vz=0;P.y=F(P.x,P.z)+1.68;areaId=0;camSnap();updateMood(P.x,P.z,1)}
const go=(...a)=>{pending=a;fadeTo=0};
{const m=$('#menu');for(const s of SPOTS){const b=document.createElement('button');b.textContent=s[0];b.onclick=()=>{m.classList.remove('on');go(...s.slice(1))};m.appendChild(b)}}
$('#bMap').onclick=()=>$('#menu').classList.toggle('on');
const soundUI=()=>{$('#bSound').textContent=AU.on?'音 ON':'音 OFF';$('#bSound').setAttribute('aria-pressed',AU.on)};
$('#bSound').onclick=()=>{AU.on=!AU.on;store.set('sound',AU.on);audioStart();setVol();soundUI()};
function setQuality(l,save){Q.lv=l;const q=LV[l];Object.assign(Q,{ms:q.ms,ao:q.ao,steps:q.steps,refl:q.refl,mp:q.mp,dyn:1});mFog.defines.STEPS=q.steps;mFog.needsUpdate=true;cryMat.uniforms.uInner.value=q.inner;W=0;resize();if(save)store.set('q',l);$('#bQ').textContent='画質 '+['軽','中','高'][l]}
function resize(){const w=innerWidth,h=innerHeight,dpr=min(devicePixelRatio||1,2);let s=dpr;if(w*h*s*s>Q.mp)s=sqrt(Q.mp/(w*h));s*=Q.dyn;const a=w/max(1,h);camera.aspect=a;C.fov=camera.fov=a<.8?76:a<1.3?68:60;camera.updateProjectionMatrix();sizeRT(Math.round(w*s),Math.round(h*s))}
let autoQ=true;$('#bQ').onclick=()=>{autoQ=false;setQuality((Q.lv+1)%3,true)};
let quietT=0;const wake=()=>{document.body.classList.remove('quiet');clearTimeout(quietT);quietT=setTimeout(()=>document.body.classList.add('quiet'),4500)};
for(const e of['pointerdown','keydown'])addEventListener(e,wake,{passive:true});
function enter(){if(playing)return;audioStart();soundUI();const t=$('#title');t.style.opacity=0;t.style.pointerEvents='none';t.inert=true;go(0,251,0,.1);
  setTimeout(()=>{playing=true;document.body.classList.add('play');wake();const h=$('#help');h.textContent=isTouch?'左側をなぞって歩く（いっぱいに倒すと走る）・右側をなぞって見回す':'WASD / 矢印で歩く・ドラッグで見回す・Shiftで走る';h.classList.add('on');setTimeout(()=>h.classList.remove('on'),9000)},700)}
$('#go').onclick=enter;addEventListener('resize',()=>{W=0;resize()});

/* ===================== loop ===================== */
let last=0,acc=0,cnt=0,fallRip=0,saveT=0;
function tick(dt){U.uT.value+=dt;const t=U.uT.value;
  if(playing&&!pending)control(dt);
  if(!playing&&!pending){P.yaw=(camera.aspect<.8?-.27:-.72)+sin(t*.07)*(camera.aspect<.8?.1:.16);P.pitch=.07+sin(t*.05)*.035}
  fade+=(fadeTo-fade)*(1-exp(-dt*(fadeTo?2.2:9)));if(pending&&fade<.04){teleport(...pending);pending=null;fadeTo=1;C.arrive=1}
  mOut.uniforms.uFade.value=fade;camStep(dt);updateMood(P.x,P.z,1-exp(-dt*.9));place();
  updateDrips(dt,camera.position,(x,y,z)=>{const d=hypot(x-P.x,y-P.y,z-P.z);plink(.05/(1+d*d*.03),0)});
  fallRip-=dt;if(fallRip<0&&FALLS.length){fallRip=.35;const f=FALLS[0];ripple(f.fx+(Math.random()-.5)*8,f.fz+(Math.random()-.5)*f.w,.7)}
  if(playing)checkArea();audioFrame()}
function loop(now){requestAnimationFrame(loop);const raw=(now-last)/1000;last=now;const dt=clamp(raw,0,.05);
  if(!document.hidden&&raw<.5){acc+=raw;cnt++;if(acc>2){const fps=cnt/acc;acc=cnt=0;let d=Q.dyn;if(fps<30)d=max(.6,d*.86);else if(fps>55&&d<1)d=min(1,d*1.07);if(abs(d-Q.dyn)>.01){Q.dyn=d;resize()}else if(fps<20&&autoQ&&Q.lv>0&&d<=.61)setQuality(Q.lv-1)}}
  tick(dt);renderFrame()}

/* ===================== build ===================== */
async function build(){
  const bar=$('#bar'),msg=$('#lmsg'),steps=[];const st=(w,m,f)=>steps.push([w,m,f]);
  const cell=isTouch?2.8:2.4;
  st(3,'岩肌を焼いています',()=>{bakeRockTex(isTouch?512:1024);rockMat=mat(ROCK_VS,ROCK_FS,{},{side:THREE.DoubleSide});cryMat=crystalMat();behindMat=crystalMat(0,1);behindMat.uniforms.uInner.value=2;frontInfoMat=frontMat();plantMaterial=plantMat()});
  st(14,'結晶を育てています',()=>{buildCrystals()});
  st(14,'花を咲かせています',()=>{buildPlants()});
  st(3,'滝を落としています',()=>{buildFalls()});
  st(12,'光を満たしています',()=>{hashLights()});
  st(20,'洞窟を掘っています',()=>{buildWalls(cell)});
  st(14,'大地をならしています',()=>{buildFloor(isTouch?1.6:1.33)});
  st(10,'岩と鍾乳石を据えています',()=>{buildProps();flushRock()});
  st(6,'仕上げています',()=>{buildSprouts();buildLightsExtra();bakeVolume();flushCrystals();flushPlants();hashCollide();buildWater();buildMotes();buildDrips();
    FALLS.slice(0,3).forEach((f,i)=>mFog.uniforms.uFallM.value[i].set(f.fx,f.fz,f.w*.8+4,f.w>15?1:.55));
    autoQ=store.get('q',null)===null;setQuality(clamp(store.get('q',isTouch?1:2),0,2));soundUI()});
  const tot=steps.reduce((a,s)=>a+s[0],0);let done=0;const T0=performance.now(),times=[];
  for(const[w,m,f]of steps){msg.textContent=m;await new Promise(r=>setTimeout(r,30));const a=performance.now();f();times.push([m,Math.round(performance.now()-a)]);done+=w;bar.style.width=done/tot*100+'%'}
  msg.textContent='';$('#load i').style.display='none';$('#go').disabled=false;P.y=F(P.x,P.z)+1.68;
  const hot=window.claude?.hot;
  const restore=d=>{if(d&&d.playing){playing=true;document.body.classList.add('play');$('#title').style.display='none';teleport(d.x,d.z,d.yaw,d.pitch);fade=0}};
  hot?.snapshot?.(()=>({playing,x:P.x,z:P.z,yaw:P.yaw,pitch:P.pitch}));if(hot?.ready)hot.ready(restore);else restore(hot?.data);
  if(location.hash==='#test'){window.CA={BGM,AU,C,tick,renderFrame,control,camera,times,T0,P,Q,canStand,F,SD,SPOTS,FALLS,AREAS,VIEWS,LIGHTS,COLLIDE,PATHS,renderer,setQuality,
    shot(x,z,yaw,pitch,o={}){$('#title').style.display=o.title?'':'none';playing=false;pending=null;teleport(x,z,yaw,pitch);if(o.y!==undefined)P.y=o.y;C.wet=o.wet??0;mOut.uniforms.uWet.value=C.wet;fade=1;mOut.uniforms.uFade.value=1;U.uT.value=o.t??23;place();renderFrame();return{info:{...renderer.info.render},x:P.x,z:P.z,y:P.y}}};return}
  last=performance.now();requestAnimationFrame(loop)}
function buildLightsExtra(){
  for(const b of BEAMS){const a=b[0],c=b[1];addLight(c[0],c[1]+6,c[2],[.3,.5,.95],2.6*b[3],40);addLight(mix(a[0],c[0],.15),mix(a[1],c[1],.15),mix(a[2],c[2],.15),[.55,.72,1],5*b[3],46)}
  for(let i=0;i<46;i++){const a=i/46*TAU,x=12+cos(a)*88,z=-28+sin(a)*70;if(F(x,z)<-.5)addLight(x,-.5,z,[.04,.55,.85],2.4,26)}
  addLight(-27,-.4,41,[.04,.6,.85],2.6,20);addLight(-20,1,36,[.05,.55,.9],2,18);
  for(const[x,y,z,c]of[[-16,14,232,[.10,.45,.9]],[18,18,222,[.35,.18,.9]],[-24,10,196,[.08,.55,.85]],[6,30,206,[.3,.5,1]]])addLight(x,y,z,c,3.2,40);
  // bright openings in the roof
  const bag=new Bag(),r=RNG(61);
  for(const b of[BEAMS[0],BEAMS[1],BEAMS[3],BEAMS[6],BEAMS[7]]){const to=V(...b[1]),from=V(...b[0]),d=from.clone().sub(to).normalize(),h=march(to.clone().add(V(0,8,0)),d,190);if(!h)continue;const p=h.p.clone().addScaledVector(d,-2.5),R=b[2]*.8;
    const[e1,,e2]=frame(d);const ring=[];for(let i=0;i<24;i++){const a=i/24*TAU,k=R*(.55+r()*.6);ring.push(p.clone().addScaledVector(e1,cos(a)*k).addScaledVector(e2,sin(a)*k))}
    for(let i=0;i<24;i++){const j=(i+1)%24;tri(bag,p,ring[i],ring[j],[.62,.78,1,1],[1,0,0,0],[0,0,0,0],[0,0,0,0])}
    addLight(p.x-d.x*6,p.y-d.y*6,p.z-d.z*6,[.55,.72,1],6,42)}
  if(!bag.count)return;
  const m=mat(`attribute vec4 aX;varying vec3 vW;varying float vK;void main(){vW=position;vK=aX.x;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   `varying vec3 vW;varying float vK;void main(){if(vW.y<uClip)discard;float n=texture(n3,vW*.07).r;float a=smoothstep(.0,.75,vK+(n-.5)*.7);if(a<.04)discard;gl_FragColor=vec4(mix(vec3(.10,.22,.50),vec3(1.5,2.0,2.8),a*a),1.);}`,{},{side:THREE.DoubleSide});
  addMesh(bag.geo(),m)}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('#title').style.cssText='';$('#lmsg').textContent='描画が止まりました。ページを読み込みなおしてください。'});
build().catch(e=>{console.error(e);$('#lmsg').textContent='この端末では表示できませんでした（WebGL2が必要です）。'});
</script></body></html>
