/* ---------- seven fixed cameras. a level eye and a shifted lens keep every tower upright ---------- */
const VIEWS=[
 {id:'overview',en:'KINGDOM OVERVIEW',ja:'月の王国',pos:[0,42,0],yaw:0,cx:0,cy:-.033,hw:.459,hh:.433,phw:.3,focus:[10,75,-500],moon:[-.55,.6,.3],sc:[10,20,-430],ss:350,exp:1.22,dens:.00095,near:150,mist:.0095,mistH:5.5,shaft:[.012,.02,.038],reach:220,birds:1,
   beds:{wind:1,leaves:.5,water:.9},crickets:.7},
 {id:'castle',en:'THE MOONLIT CASTLE',ja:'月光の城',pos:[-25,null,-401],eye:5,yaw:-.29,cx:0,cy:.55,hw:.64,hh:.69,phw:.46,star:.3,focus:[0,66,-462],moon:[-.62,.55,.5],sc:[0,80,-505],ss:150,exp:1.4,dens:.0007,near:150,mist:.003,mistH:6,shaft:[.012,.02,.04],reach:130,
   beds:{wind:1.5,leaves:.6,water:.15},crickets:.5},
 {id:'town',en:'THE OLD TOWN',ja:'石畳の旧市街',pos:[79,null,-174],eye:3.3,yaw:-.2,cx:0,cy:.16,hw:.56,hh:.46,phw:.3,star:.5,focus:[90,7,-214],moon:[-.45,.72,.3],sc:[88,8,-245],ss:105,exp:1.5,dens:.0011,near:45,mist:.0035,mistH:2,shaft:[.008,.013,.026],reach:80,
   beds:{wind:.6,leaves:.4,water:.35},crickets:.45},
 {id:'forest',en:'THE ENCHANTED FOREST',ja:'魔法の森',pos:[-147,null,-131],eye:3.1,yaw:.12,cx:0,cy:.08,hw:.6,hh:.46,phw:.3,focus:[-151,6,-176],moon:[-.35,.75,-.55],sc:[-156,8,-192],ss:75,exp:2.15,dens:.0026,near:22,mist:.01,mistH:2.6,shaft:[.09,.15,.26],reach:85,hemi:3.2,moonI:2.4,
   beds:{wind:.9,leaves:1.8,water:.2},crickets:1.5},
 {id:'lake',en:'THE SILVER LAKE',ja:'銀の湖',pos:[-22,6.6,-108],yaw:.07,cx:0,cy:.13,hw:.62,hh:.41,phw:.3,focus:[-10,8,-190],moon:[-.45,.5,-.3],sc:[10,10,-330],ss:260,exp:1.55,dens:.0007,near:100,mist:.0075,mistH:2,shaft:[.012,.022,.04],reach:200,birds:1,
   beds:{wind:.8,leaves:.3,water:2.4},crickets:.8},
 {id:'garden',en:'THE ROSE GARDEN',ja:'薔薇の庭園',pos:[246.8,null,-296],eye:5,yaw:.59,cx:0,cy:.11,hw:.6,hh:.46,phw:.31,focus:[234,11,-312],moon:[-.5,.68,.45],sc:[232,10,-318],ss:52,exp:1.6,dens:.0007,near:80,mist:.0035,mistH:1.6,shaft:[.012,.018,.032],reach:70,
   beds:{wind:.6,leaves:.8,water:1.7},crickets:1.1},
 {id:'tower',en:'THE HIDDEN TOWER',ja:'隠された塔',pos:[-234,null,-229],eye:3.6,yaw:0,look:[-268,-286],cx:0,cy:.37,hw:.5,hh:.54,phw:.34,focus:[-264,14,-280],moon:[-.55,.55,.35],sc:[-268,24,-286],ss:58,exp:1.6,dens:.0012,near:55,mist:.01,mistH:3,shaft:[.035,.06,.11],reach:120,
   beds:{wind:1,leaves:1.5,water:.1},crickets:1.3}];
let cur=0,W=0,HH=0,rtS,rtA,rtA2,rtC,rtSh,rtSh2,rtRef,rtOut,rtPrev,bloom=[],staticDirty=true,dyn=1,mixT=0,birds=null;
const clip=new THREE.Plane(V(0,1,0),1e5);renderer.clippingPlanes=[clip];
function frameOf(v,A){let hh=v.hh,hw=hh*A,cy=v.cy;if(hw<v.phw){hw=v.phw;hh=hw/A;cy=v.cy+(hh-v.hh)*.16}return[v.cx-hw,v.cx+hw,cy+hh,cy-hh]}
function setLens(){const v=VIEWS[cur],A=canvas.clientWidth/canvas.clientHeight,[l,r,t,b]=frameOf(v,A),n=camera.near;
  camera.projectionMatrix.makePerspective(l*n,r*n,t*n,b*n,n,camera.far);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  uView.uH.value.set((r-l)/2,(t-b)/2);uView.uS0.value.set((r+l)/2,(t+b)/2);uView.uNF.value.set(n,camera.far);return[l,r,t,b]}
function placeCamera(v){const[x,y,z]=v.pos;camera.position.set(x,y??max(H(x,z),0)+v.eye,z);camera.rotation.set(0,v.look?Math.atan2(x-v.look[0],z-v.look[1]):v.yaw,0);camera.updateMatrixWorld(true)}
const HF=THREE.HalfFloatType;
const rt=(w,h,o={})=>new THREE.WebGLRenderTarget(max(1,w),max(1,h),{type:HF,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o});
function resize(){const cw=max(2,canvas.clientWidth),ch=max(2,canvas.clientHeight);const dpr=min(devicePixelRatio||1,2);const cap=+(QS.get('px')||0)||(LOWQ?1.6e6:3.4e6);
  const s=min(dpr,sqrt(cap/(cw*ch)))*dyn;const w=max(16,round(cw*s)),h=max(16,round(ch*s));if(w===W&&h===HH)return false;W=w;HH=h;
  for(const r of[rtS,rtA,rtA2,rtC,rtSh,rtSh2,rtRef,rtOut,rtPrev,...bloom,...bloom.map(b=>b.up)])if(r){r.depthTexture&&r.depthTexture.dispose();r.dispose()}
  renderer.setPixelRatio(1);renderer.setSize(W,HH,false);
  const dt=new THREE.DepthTexture(W,HH,THREE.UnsignedIntType);rtS=rt(W,HH,{depthBuffer:true,depthTexture:dt,samples:4});uView.tDepth.value=dt;rtC=rt(W,HH);
  const a=W>>1,b=HH>>1;rtA=rt(a,b,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});rtA2=rt(a,b);rtSh=rt(a,b);rtSh2=rt(a,b);rtRef=rt(W*.62|0,HH*.62|0,{depthBuffer:true,samples:2});
  rtOut=rt(W,HH,{type:THREE.UnsignedByteType});rtPrev=rt(W,HH,{type:THREE.UnsignedByteType});mixT=0;
  bloom=[];let x=W,y=HH;for(let i=0;i<6;i++){x>>=1;y>>=1;if(min(x,y)<4)break;bloom.push(rt(x,y))}
  setLens();const wu=WATER.material.uniforms;wu.uRes.value.set(W,HH);wu.tR.value=rtRef.texture;for(const m of PFX)m.uniforms.uRes.value.set(W,HH);staticDirty=true;return true}
/* whatever cannot move while the camera rests is computed once per view: shadows, reflection, AO, shafts */
function renderStatic(){
  const v=VIEWS[cur];placeCamera(v);const[l,r,t,b]=setLens(),n=camera.near;
  aimMoon(V(...v.sc),V(...v.moon),v.ss);hemi.intensity=v.hemi??1;moonL.intensity=v.moonI??1.1;
  // ONCE-GFX-01: the shadow map is redrawn by the reflection render just below (shadows ignore the clip plane), so no extra full render here
  renderer.shadowMap.needsUpdate=true;
  // mirrored eye below the water; the lens is flipped to match
  const y=camera.position.y;camera.position.y=-y;camera.updateMatrixWorld(true);camera.projectionMatrix.makePerspective(l*n,r*n,-b*n,-t*n,n,camera.far);
  WATER.visible=false;sky.material.uniforms.uStar.value=.25*(v.star??1);clip.constant=.06;renderer.setRenderTarget(rtRef);renderer.setClearColor(0x050a16,1);renderer.clear();renderer.render(scene,camera);WATER.visible=true;clip.constant=1e5;sky.material.uniforms.uStar.value=v.star??1;
  camera.position.y=y;camera.updateMatrixWorld(true);setLens();
  const wu=WATER.material.uniforms.uF.value;wu.set(.04/max(.3,(r-l)/2)*.6,.01*.43/max(.3,(t-b)/2)*1.6);
  renderer.setRenderTarget(rtS);renderer.clear();renderer.render(scene,camera);
  mAO.uniforms.uR.value.set(rtA.width,rtA.height);pass(mAO,rtA);mBlur.uniforms.t.value=rtA.texture;mBlur.uniforms.uR.value.set(rtA.width,rtA.height);pass(mBlur,rtA2);
  mShaft.uniforms.tSh.value=moonL.shadow.map.texture;mShaft.uniforms.uSM.value.copy(moonL.shadow.matrix);mShaft.uniforms.uCam.value.copy(camera.matrixWorld);mShaft.uniforms.uSun.value.set(...v.moon).normalize();mShaft.uniforms.uReach.value=v.reach;pass(mShaft,rtSh);
  mSoft.uniforms.t.value=rtSh.texture;mSoft.uniforms.uR.value.set(rtSh.width,rtSh.height);pass(mSoft,rtSh2);
  const c=mComp.uniforms;c.uDens.value=v.dens;c.uNear.value=v.near;c.uMist.value=v.mist;c.uMistH.value=v.mistH;c.uShaftC.value.set(...v.shaft);mOut.uniforms.uExp.value=v.exp;
  staticDirty=false}
function renderFrame(){
  if(staticDirty)renderStatic();
  flickerLamps(U.t.value);if(birds){birds(U.t.value)}
  renderer.setRenderTarget(rtS);renderer.clear();renderer.render(scene,camera);
  mComp.uniforms.tC.value=rtS.texture;mComp.uniforms.tAO.value=rtA2.texture;mComp.uniforms.tShaft.value=rtSh2.texture;mComp.uniforms.uCam.value.copy(camera.matrixWorld);pass(mComp,rtC);
  renderer.setRenderTarget(rtC);renderer.render(fx,camera);
  let src=rtC;bloom.forEach((b,i)=>{mDown.uniforms.t.value=src.texture;mDown.uniforms.uR.value.set(src.width,src.height);mDown.uniforms.uF.value=i?0:1;pass(mDown,b);src=b});
  for(let i=bloom.length-2;i>=0;i--){const b=bloom[i];b.up=b.up||rt(b.width,b.height);const s=i===bloom.length-2?bloom[i+1]:bloom[i+1].up;mUp.uniforms.t.value=s.texture;mUp.uniforms.b.value=b.texture;mUp.uniforms.uR.value.set(s.width,s.height);pass(mUp,b.up)}
  mOut.uniforms.t.value=rtC.texture;mOut.uniforms.b.value=bloom[0].up.texture;mOut.uniforms.tPrev.value=rtPrev.texture;mOut.uniforms.uMix.value=sstep(0,1,mixT);pass(mOut,rtOut);
  mCopy.uniforms.t.value=rtOut.texture;pass(mCopy,null)}

/* the shore lanterns this view can see in the water */
let SHORE=null;
function pickStreaks(v){SHORE=SHORE||LAMPS.filter(l=>l.p.y<12&&waterSDF(l.p.x,l.p.z)>-13);const u=WATER.material.uniforms.uS.value,look=V(...v.focus).sub(camera.position).normalize();
  const s=SHORE.map(l=>{const d=l.p.clone().sub(camera.position),n=d.length();return[d.dot(look)<n*.6?1e9:n/(l.i*l.i),l]}).sort((a,b)=>a[0]-b[0]);
  for(let k=0;k<28;k++){const e=s[k];if(!e||e[0]>=1e9){u[k].set(0,0,0,0);continue}u[k].set(e[1].p.x,e[1].p.y,e[1].p.z,min(.75,e[1].i*.19))}}

/* ---------- moving between views ---------- */
let audio=null,soundOn=true;try{soundOn=localStorage.getItem('once_sound')!=='off'}catch(e){}
const $=s=>document.querySelector(s);
function show(i,instant){i=(i+VIEWS.length)%VIEWS.length;const first=!rtOut;
  if(!first&&!instant){const a=rtPrev;rtPrev=rtOut;rtOut=a;mixT=1}else mixT=0;
  cur=i;const v=VIEWS[i];placeCamera(v);pickStreaks(v);pickLamps(V(...v.focus),V(...v.focus).sub(camera.position).normalize());staticDirty=true;
  $('#no').textContent='VIEW 0'+(i+1);$('#en').textContent=v.en;$('#ja').textContent=v.ja;document.querySelectorAll('#dots button').forEach((b,k)=>b.setAttribute('aria-current',k===i));
  const cap=$('#cap');cap.classList.remove('in');void cap.offsetWidth;cap.classList.add('in');
  if(audio)audio.place({...v.beds,crickets:v.crickets});if(held&&!first){mixT=0;renderFrame()}}
function startSound(){if(!soundOn)return;if(!audio){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audio=new Night(new C());audio.place({...VIEWS[cur].beds,crickets:VIEWS[cur].crickets});setInterval(()=>{if(audio.ctx.state==='running')audio.pump(document.hidden?2.5:1.6)},250)}
  audio.ctx.resume();audio.pump();audio.fade(1,3)}
function toggleSound(){soundOn=!soundOn;try{localStorage.setItem('once_sound',soundOn?'on':'off')}catch(e){}$('#snd').setAttribute('aria-pressed',soundOn);$('#snd').textContent=soundOn?'音 あり':'音 なし';if(soundOn)startSound();else if(audio){audio.fade(0,.6);setTimeout(()=>{if(!soundOn)audio.ctx.suspend()},900)}}
function bindUI(){
  const dots=$('#dots');VIEWS.forEach((v,i)=>{const b=document.createElement('button');b.type='button';b.textContent=i+1;b.setAttribute('aria-label',v.en+' '+v.ja);b.onclick=()=>show(i);dots.appendChild(b)});
  $('#prev').onclick=()=>show(cur-1);$('#next').onclick=()=>show(cur+1);$('#snd').onclick=e=>{e.stopPropagation();toggleSound()};$('#hide').onclick=()=>document.body.classList.add('bare');
  $('#snd').setAttribute('aria-pressed',soundOn);$('#snd').textContent=soundOn?'音 あり':'音 なし';
  let px=0,py=0;canvas.addEventListener('pointerdown',e=>{px=e.clientX;py=e.clientY});
  canvas.addEventListener('pointerup',e=>{const dx=e.clientX-px,dy=e.clientY-py;if(abs(dx)>50&&abs(dx)>abs(dy)*1.4)show(cur+(dx<0?1:-1));else if(hypot(dx,dy)<10)document.body.classList.toggle('bare')});
  const first=e=>{if(e&&e.target&&e.target.id==='snd')return;startSound()};addEventListener('pointerup',first);addEventListener('keydown',first);
  addEventListener('keydown',e=>{if(e.key>='1'&&e.key<='7')show(+e.key-1);else if(e.key==='ArrowRight')show(cur+1);else if(e.key==='ArrowLeft')show(cur-1);else if(e.key==='h'||e.key===' '){e.preventDefault();document.body.classList.toggle('bare')}else if(e.key==='m')toggleSound()});
  document.addEventListener('visibilitychange',()=>{if(!audio)return;if(document.hidden)audio.fade(0,.4);else if(soundOn){audio.ctx.resume();audio.fade(1,1.5)}})}

/* ---------- loop ---------- */
let last=0,fadeIn=0,acc=0,cnt=0,held=false,fpsNow=0;
const STEP=LOWQ?1/30:0;
function loop(now){requestAnimationFrame(loop);const raw=(now-last)/1000;if(raw<STEP-.004)return;last=now;const dt=clamp(raw,0,.06);if(held||document.hidden)return;
  U.t.value+=dt;fadeIn=min(1,fadeIn+dt/2.4);mOut.uniforms.uFade.value=sstep(0,1,fadeIn);if(mixT>0&&!staticDirty)mixT=max(0,mixT-dt/1.6);resize();
  if(raw<.3){acc+=raw;cnt++;if(acc>2.5){fpsNow=cnt/acc;acc=cnt=0;const goal=LOWQ?26:45;if(fpsNow<goal&&dyn>.55)dyn=max(.55,dyn*.86)}}
  renderFrame()}

/* ---------- build ---------- */
async function build(){
  const bar=$('#bar'),msg=$('#msg');
  const steps=[['素材を読み込んでいます',loadAssets],['葉を描いています',()=>{makeTextures();archMats();natureMats();buildEnv()}],
    ['大地と湖を形づくっています',()=>{buildTerrain();buildMountains()}],['城の石を積んでいます',buildCastle],['旧市街の家を建てています',buildTown],
    ['森を育てています',buildNature],['薔薇を植えています',buildGarden],['隠された塔を建てています',buildTower],
    ['月の光を整えています',()=>{splatTex.needsUpdate=true;bakeGlow();buildWater();birds=buildFx();moonL.shadow.mapSize.setScalar(LOWQ?2048:4096);bindUI();
      cur=clamp((+QS.get('v')||1)-1,0,VIEWS.length-1);show(cur,true);U.t.value=20;resize();mOut.uniforms.uFade.value=1;renderFrame()}]];
  let i=0;for(const[m,f]of steps){msg.textContent=m;await new Promise(r=>setTimeout(r,16));const t0=performance.now();await f();console.log(m,Math.round(performance.now()-t0),'ms');bar.style.transform=`scaleX(${++i/steps.length})`}
  document.body.classList.add('ready');held=QS.has('still');mOut.uniforms.uFade.value=0;last=performance.now();
  if(held){mOut.uniforms.uFade.value=1;renderFrame()}else requestAnimationFrame(loop);
  addEventListener('resize',()=>{dyn=1;if(held){resize();renderFrame()}});
  window.__ou={ready:true,show:(i,t)=>{held=true;U.t.value=t??20;mOut.uniforms.uFade.value=1;show(i,true);renderFrame()},frame:t=>{if(t!==undefined)U.t.value=t;renderFrame()},run:()=>{held=false;last=performance.now();requestAnimationFrame(loop)},
    get fps(){return fpsNow},get size(){return[W,HH]},renderer,scene,camera,VIEWS,H,audio:()=>audio,makeScore,Night,get info(){const s=renderer.info;return{calls:s.render.calls,tris:s.render.triangles,geo:s.memory.geometries,tex:s.memory.textures}}}}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('#msg').textContent='描画が止まりました。ページを読み込みなおしてください。';document.body.classList.remove('ready')});
build().catch(e=>{console.error(e);$('#msg').textContent='この端末では表示できませんでした。';document.body.classList.add('failed')});
