/* ===================== sound, made on the spot ===================== */
const AU={ctx:null,on:store.get('sound',true)};
function audioStart(){if(AU.ctx){if(AU.ctx.state!=='running'&&AU.on)AU.ctx.resume();return}const C=window.AudioContext||window.webkitAudioContext;if(!C||!AU.on)return;try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch(_){}
  const x=AU.ctx=new C(),sr=x.sampleRate,master=x.createGain(),cp=x.createDynamicsCompressor();master.gain.value=0;master.connect(cp).connect(x.destination);AU.master=master;
  const buf=(sec,f)=>{const b=x.createBuffer(2,sec*sr|0,sr);for(let c=0;c<2;c++)f(b.getChannelData(c));return b};
  const rv=x.createConvolver();rv.buffer=buf(6,d=>{let l=0;for(let i=0;i<d.length;i++){const t=i/sr;l+=((Math.random()*2-1)-l)*(.5*exp(-t*.5)+.05);d[i]=l*exp(-t*.9)*min(1,t*30)}});const wet=x.createGain();wet.gain.value=.7;rv.connect(wet).connect(master);AU.rv=rv;
  const br=buf(5,d=>{let l=0;for(let i=0;i<d.length;i++){l=(l+.02*(Math.random()*2-1))/1.02;d[i]=l*3.5}const n=sr*.4|0;for(let i=0;i<n;i++){const t=i/n;d[i]=d[i]*t+d[d.length-n+i]*(1-t)}});
  const loop=(type,f,q,g,dest)=>{const s=x.createBufferSource();s.buffer=br;s.loop=true;s.loopEnd=4.6;const fl=x.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const gn=x.createGain();gn.gain.value=g;s.connect(fl).connect(gn).connect(dest);s.start(0,Math.random()*3);return fl};
  const fall=x.createGain();fall.gain.value=.1;fall.connect(master);AU.fall=fall;loop('lowpass',380,.3,.8,fall);loop('bandpass',1300,.4,.9,fall);const air=loop('bandpass',300,1.6,.10,rv),lf=x.createOscillator(),lg=x.createGain();lf.frequency.value=.037;lg.gain.value=120;lf.connect(lg).connect(air.frequency);lf.start();
  setVol();AU.n=0;AU.next=x.currentTime+.3;AU.bell=x.currentTime+3}
const CHORD=[[45,52,57,61,64,71],[42,49,57,61,64,68],[38,50,57,61,66,69],[40,52,56,59,66,71]],hz=m=>440*pow(2,(m-69)/12);
function audioFrame(){const x=AU.ctx;if(!x||!AU.on||x.state!=='running')return;const t=x.currentTime;
  if(t>AU.next-.2){const c=CHORD[AU.n++%4],D=15;c.forEach((m,i)=>{for(const k of[-3,3]){const o=x.createOscillator(),g=x.createGain(),p=x.createStereoPanner?x.createStereoPanner():x.createGain();o.type=i<2?'triangle':'sine';o.frequency.value=hz(m);o.detune.value=k;if(p.pan)p.pan.value=k*.16*(i%2?1:-1);const s=AU.next+i*.5,v=(i<2?.030:.017);g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(v,s+5);g.gain.linearRampToValueAtTime(0,s+D+4);o.connect(g).connect(p);p.connect(AU.rv);p.connect(AU.master);o.start(s);o.stop(s+D+5)}});AU.next+=D}
  if(t>AU.bell){AU.bell=t+1.6+Math.random()*4.5;const c=CHORD[(AU.n+3)%4],m=c[2+floor(Math.random()*4)]+(Math.random()<.6?24:12),f=hz(m);[[1,.030,4],[2.76,.008,1.6],[5.4,.003,.7]].forEach(([k,v,d])=>{const o=x.createOscillator(),g=x.createGain();o.frequency.value=f*k;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(1e-5,t+d);o.connect(g).connect(AU.rv);o.start(t);o.stop(t+d+.1)})}
  let g=.03;for(const f of FALLS){const d=hypot(f.fx-camera.position.x,f.fz-camera.position.z);g+=f.w/24/(1+pow(d/55,2))}AU.fall.gain.setTargetAtTime(min(.55,g*.34),t,.5)}
function setVol(){if(AU.master)AU.master.gain.setTargetAtTime(AU.on?.8:0,AU.ctx.currentTime,.6)}
document.addEventListener('visibilitychange',()=>{if(!AU.ctx)return;if(document.hidden)AU.ctx.suspend();else if(AU.on)AU.ctx.resume()});

/* ===================== looking ===================== */
const $=s=>document.querySelector(s),calm=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1;
const VIEWS=[['世界樹の全景','THE WORLD TREE'],['世界樹の根元','ROOTS OF LIGHT'],['幹の内なる結晶','THE CRYSTAL HEART'],['湖の水面','STILL WATER'],['大陸の端の大滝','THE GREAT FALL'],['群島を見わたす','ISLES OF THE SKY'],['星空','ETERNITY'],['世界樹を見上げる','BENEATH THE BOUGHS']];
const AIM=[[0,.24],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]];
function placeViews(){const look=(i,x,y,z)=>{const p=VIEWP[i],dx=x-p[0],dy=y-p[1],dz=z-p[2];AIM[i]=[atan2(-dx,-dz),atan2(dy,hypot(dx,dz))]};
  for(const i of[1,7]){let best=-1,bp=null;const p=VIEWP[i];for(let k=0;k<60;k++){const a=k*2.4,d=sqrt(k)*1.5,x=p[0]+cos(a)*d,z=p[2]+sin(a)*d,y=groundY(x,z)+1.9,l=hypot(x,z);let m=9;for(const s of[0,3,7,12,18])m=min(m,treeSD(x-x/l*s,y+s*.35,z-z/l*s)*(1+s*.06));m-=d*.10;if(y<39.4)m-=3;if(m>best){best=m;bp=[x,0,z]}}VIEWP[i]=bp}
  {const p=VIEWP[2];let b=-1,q=null;for(let k=0;k<80;k++){const a=k*2.4,d=sqrt(k)*.9,x=p[0]+cos(a)*d,z=p[2]+sin(a)*d,y=68+(k%5)*2,m=min(treeSD(x,y,z),treeSD(x*.9,y+1,z*.9)+1,7)-d*.1;if(m>b){b=m;q=[x,y,z]}}VIEWP[2]=q}
  for(const i of[1,5,6,7])VIEWP[i][1]=max(groundY(VIEWP[i][0],VIEWP[i][2]),38)+1.75;
  {const f=FALLS.find(f=>f.rim&&f.w>45&&f.z<0),a=atan2(f.out[1],f.out[0])-.13,R=hypot(f.x,f.z)+112;VIEWP[4]=[cos(a)*R,-4,sin(a)*R];look(4,f.x*.93,12,f.z*.93)}
  AIM[0]=[.085,.262];look(1,-2,80,0);look(2,-1,80,2);look(3,4,58,0);look(5,-360,96,-300);AIM[6]=[.66,.60];look(7,-3,118,0)}
const L={yaw:0,pitch:.2,ty:0,tp:.2,gx:0,gy:0,zoom:1,tz:1,idle:0};let view=0,fade=0,fadeTo=0,pending=-1,ready=false;
const FOV=[59,55,48,54,52,54,60,62];
const fovOf=()=>{const a=camera.aspect,f=FOV[view];return a<.62?f*.5+41:a<.8?f*.5+36:a<1.2?f+5:f};
const HOME_=V(),SIDE=V();let since=0;
function setView(i){view=viewI=i;const p=VIEWP[i];HOME_.set(...p);since=0;SIDE.set(cos(AIM[i][0]),0,-sin(AIM[i][0]));camera.position.copy(HOME_);_pp.copy(HOME_);mirrorY=p[1]>37&&hypot(p[0],p[2])<128?WL[1]:0;L.yaw=L.ty=AIM[i][0];L.pitch=L.tp=AIM[i][1]+(camera.aspect<.8&&i===0?.03:0);L.zoom=L.tz=1;L.gx=L.gy=0;captureEnv(camera.position);hist=0;document.querySelectorAll('#dots button').forEach((b,k)=>b.setAttribute('aria-current',k===i))}
function go(i){i=(i+8)%8;if(pending===i||!ready)return;pending=i;fadeTo=0;const e=$('#name');e.classList.remove('on')}
function showName(){const e=$('#name');e.querySelector('b').textContent=VIEWS[view][1];e.querySelector('span').textContent=VIEWS[view][0];e.classList.add('on');clearTimeout(showName.t);showName.t=setTimeout(()=>e.classList.remove('on'),4200)}
const ptr=new Map();let pinch=0;
const turn=(dx,dy)=>{const k=2*Math.tan(camera.fov*PI/360)/innerHeight*1.15;L.ty+=dx*k;L.tp=clamp(L.tp+dy*k,-1.45,1.5);L.px=(L.px||0)+dx*k;L.py=(L.py||0)+dy*k;L.idle=0};
canvas.addEventListener('pointerdown',e=>{try{canvas.setPointerCapture(e.pointerId)}catch(_){}ptr.set(e.pointerId,[e.clientX,e.clientY]);L.gx=L.gy=0;L.idle=0;pinch=0});
canvas.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;if(ptr.size===1)turn(dx,dy);else if(ptr.size===2){const[a,b]=[...ptr.values()],d=hypot(a[0]-b[0],a[1]-b[1]);if(pinch)L.tz=clamp(L.tz*d/pinch,.8,4);pinch=d;turn(dx*.5,dy*.5)}});
const up=e=>{ptr.delete(e.pointerId);pinch=0};canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{e.preventDefault();L.tz=clamp(L.tz*exp(-clamp(e.deltaY,-90,90)*.0016),.8,4);L.idle=0},{passive:false});
for(const t of['touchmove','gesturestart','dblclick'])document.addEventListener(t,e=>e.preventDefault(),{passive:false});
const keys=new Set();addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.code.startsWith('Arrow')){keys.add(e.code);e.preventDefault()}const n=+e.key;if(n>=1&&n<=8)go(n-1);if(e.code==='KeyM')$('#snd').click()});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
function lookStep(dt){const k=dt*.9/L.zoom;if(keys.has('ArrowLeft'))turnKey(k,0);if(keys.has('ArrowRight'))turnKey(-k,0);if(keys.has('ArrowUp'))turnKey(0,k);if(keys.has('ArrowDown'))turnKey(0,-k);
  if(ptr.size){const q=1-exp(-dt*16);L.gx+=(clamp((L.px||0)/max(dt,.004),-2,2)-L.gx)*q;L.gy+=(clamp((L.py||0)/max(dt,.004),-1.4,1.4)-L.gy)*q}else if(calm){L.ty+=L.gx*dt;L.tp=clamp(L.tp+L.gy*dt,-1.45,1.5);const q=exp(-dt*3.4);L.gx*=q;L.gy*=q}L.px=L.py=0;L.idle+=dt;
  const s=1-exp(-dt*11);L.yaw+=(L.ty-L.yaw)*s;L.pitch+=(L.tp-L.pitch)*s;L.zoom+=(L.tz-L.zoom)*(1-exp(-dt*7));
  since+=dt;{ // a weightless crane: it settles in from the side, then only breathes
    const t=U.uT.value,s=calm*(i=>i*i*i)(1-min(1,since/11)),near=view===0||view===3?.55:1;camera.position.copy(HOME_).addScaledVector(SIDE,(s*1.5+calm*(.16*sin(t*.19)+.07*sin(t*.083+2)))*near);camera.position.y+=(s*.5+calm*.07*sin(t*.27+.8))*near}
  const t=U.uT.value,w=calm*sstep(4,14,L.idle)/L.zoom;camera.rotation.set(L.pitch+sin(t*.11)*.012*w,L.yaw+sin(t*.067)*.030*w,0,'YXZ');camera.fov=2*Math.atan(Math.tan(fovOf()*PI/360)/L.zoom)*180/PI}
const turnKey=(x,y)=>{L.ty+=x;L.tp=clamp(L.tp+y,-1.45,1.5);L.idle=0};
/* ===================== the few controls ===================== */
VIEWS.forEach((v,i)=>{const b=document.createElement('button');b.title=v[0];b.setAttribute('aria-label',v[0]);b.onclick=()=>go(i);$('#dots').appendChild(b)});$('#prev').onclick=()=>go((pending<0?view:pending)-1);$('#next').onclick=()=>go((pending<0?view:pending)+1);
const sndUI=()=>{$('#snd').textContent=AU.on?'音 入':'音 切';$('#snd').setAttribute('aria-pressed',AU.on)};$('#snd').onclick=()=>{AU.on=!AU.on;store.set('sound',AU.on);audioStart();setVol();sndUI()};
const qUI=()=>{$('#qual').textContent='画質 '+['軽','中','高'][Q.lv]};
function setQuality(l,save){Q.lv=l;Q.mp=LV[l].mp;Q.refl=LV[l].refl;Q.dyn=1;mFog.defines.STEPS=LV[l].steps;mFog.needsUpdate=true;cryMat.uniforms.uInner.value=LV[l].inner;W=0;resize();if(save)store.set('q',l);qUI()}
function resize(){const w=innerWidth,h=max(1,innerHeight);let s=min(devicePixelRatio||1,2);if(w*h*s*s>Q.mp)s=sqrt(Q.mp/(w*h));s*=Q.dyn;camera.aspect=w/h;sizeRT(Math.round(w*s),Math.round(h*s))}
let autoQ=true;$('#qual').onclick=()=>{autoQ=false;setQuality((Q.lv+1)%3,true)};addEventListener('resize',()=>{if(ready)resize()});
let qt=0;const wake=()=>{document.body.classList.remove('quiet');clearTimeout(qt);qt=setTimeout(()=>document.body.classList.add('quiet'),9000)};for(const e of['pointerdown','pointermove','keydown'])addEventListener(e,wake,{passive:true});
for(const e of['pointerup','keydown','touchend'])addEventListener(e,()=>{if(ready)audioStart()},{passive:true});
let last=0,acc=0,cnt=0;
function tick(dt){U.uT.value+=dt;fade+=(fadeTo-fade)*(1-exp(-dt*(fadeTo?1.5:6)));if(pending>=0&&fade<.03){setView(pending);pending=-1;fadeTo=1;showName()}mOut.uniforms.uFade.value=fade;lookStep(dt);moveShards(U.uT.value);audioFrame()}
function loop(now){requestAnimationFrame(loop);const raw=(now-last)/1000;last=now;if(!document.hidden&&raw<.5){acc+=raw;cnt++;if(acc>2.5){const fps=cnt/acc;acc=cnt=0;let d=Q.dyn;if(fps<27)d=max(.6,d*.86);else if(fps>56&&d<1)d=min(1,d*1.08);if(abs(d-Q.dyn)>.01){Q.dyn=d;resize()}else if(fps<20&&autoQ&&Q.lv>0)setQuality(Q.lv-1)}}tick(clamp(raw,0,.05));renderFrame()}
/* ===================== the making of the world ===================== */
async function build(){const st=[['夜空をひらいています',()=>{bakeFacet(isTouch?512:1024);bakeSky();cryMat=crystalMat();behindMat=crystalMat(0,1);behindMat.uniforms.uInner.value=2;frontInfoMat=frontMat()}],['大陸を浮かべています',buildLand],['世界樹を育てています',()=>{growTree();buildTreeMeshes();leafN=leafMesh.geometry.instanceCount;placeViews()}],['結晶を育てています',()=>{buildCrystals();buildStones()}],['花を咲かせています',()=>{buildPlants();buildRuins();buildRocks();flushPlants();shrubN=shrubM.geometry.instanceCount}],['水を満たしています',()=>{buildFalls();buildWater();buildAir()}],['光をともしています',()=>{for(let i=0;i<5;i++){const a=i/5*TAU+.9;addLight(cos(a)*34,66,sin(a)*34,i%2?[.55,.55,1]:[1,.58,.95],2.2,52)}bakeVolume();flushCrystals();
    FALLS.filter(f=>f.lake).sort((a,b)=>b.w-a.w).slice(0,6).forEach((f,i)=>mFog.uniforms.uMis.value[i].set(f.fx,f.fz,f.w*.55+9,f.main?1:.5));bakeShadow();autoQ=store.get('q',null)===null;ready=true;setQuality(clamp(store.get('q',isTouch?1:2),0,2));setView(0)}]];
  const times=[];for(let i=0;i<st.length;i++){$('#msg').textContent=st[i][0];await new Promise(r=>setTimeout(r,30));const a=performance.now();st[i][1]();times.push([st[i][0],Math.round(performance.now()-a)]);$('#bar').style.width=(i+1)/st.length*100+'%'}
  sndUI();if(location.hash.startsWith('#test')){window.WT={times,renderer,camera,L,Q,U,tick,renderFrame,setQuality,setView,VIEWP,AIM,LIGHTS,FALLS,ISL,scene,gemScene,leafScene,leafN,mOut,groundY,CULL,THREE,
    shot(i,o={}){document.body.classList.add('shot');if(o.p)VIEWP[i]=o.p;if(o.a)AIM[i]=o.a;setView(i);since=99;if(o.zoom)L.zoom=L.tz=o.zoom;U.uT.value=o.t??20;fade=1;mOut.uniforms.uFade.value=1;L.idle=0;const n=o.n??6;for(let k=0;k<n;k++){U.uT.value+=.02;lookStep(0);moveShards(U.uT.value);renderFrame()}return{info:{...renderer.info.render},p:VIEWP[i],a:AIM[i]}}};$('#title').style.display='none';return}
  $('#load').style.opacity=0;fadeTo=1;document.body.classList.add('live');wake();setTimeout(()=>$('#title').classList.add('gone'),5200);setTimeout(()=>{const h=$('#help');h.textContent=isTouch?'なぞって見わたす・つまんで寄る・下の点で場所を移る':'ドラッグで見わたす・ホイールで寄る・下の点で場所を移る';h.classList.add('on');wake();setTimeout(()=>h.classList.remove('on'),8000)},6200);last=performance.now();requestAnimationFrame(loop)}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('#title').classList.remove('gone');$('#load').style.opacity=1;$('#msg').textContent='描画が止まりました。ページを読み込みなおしてください。'});
build().catch(e=>{console.error(e);$('#msg').textContent='この端末では表示できませんでした（WebGL2が必要です）。'});
</script></body></html>
