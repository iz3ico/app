/* ---------- framing: a level camera and a shifted lens, so that verticals stay vertical ---------- */
const QS=new URLSearchParams(location.search);
function frameRect(A){ // painting-space rectangle shown for a screen aspect
  if(A<=.5627){let h=1820,w=h*A;if(w<600){w=600;h=w/A}const extra=h-1820;return[CX0-w/2,-extra*.6,w,h]}
  const k=sstep(.5627,1.25,A),v0=mix(0,140,k),v1=mix(1820,1610,k),h=v1-v0;return[CX0-h*A/2,v0,h*A,h]}
function setLens(A){let[u0,v0,w,h]=viewRect(A);const z=QS.get('view');if(z){const[u,v,s]=({win:[505,515,330],top:[505,420,620],base:[560,1240,620],shaft:[505,850,560],water:[640,1560,640]})[z]||[512,910,1820];h=s;w=h*A;u0=u-w/2;v0=v-h/2}
  const n=camera.near,l=(u0-CX0)/F0,r=(u0+w-CX0)/F0,t=(VH-v0)/F0,b=(VH-v0-h)/F0;
  camera.projectionMatrix.makePerspective(l*n,r*n,t*n,b*n,n,camera.far);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  uView.uH.value.set((r-l)/2,(t-b)/2);uView.uS0.value.set((r+l)/2,(t+b)/2);uView.uNF.value.set(n,camera.far);return[l,r,t,b]}
camera.rotation.order='YXZ';camera.position.set(0,HC,0);camera.updateMatrixWorld();

/* ---------- render targets ---------- */
let W=0,HH=0,rtS,rtA,rtA2,rtC,rtSh,rtSh2,rtRef,bloom=[],PFX=[],staticDirty=true,viewDirty=true,dyn=1;
const HF=THREE.HalfFloatType;
const rt=(w,h,o={})=>new THREE.WebGLRenderTarget(max(1,w),max(1,h),{type:HF,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o});
function resize(){const cw=max(2,canvas.clientWidth),ch=max(2,canvas.clientHeight);const dpr=min(devicePixelRatio||1,2);const cap=(isTouch?1.7e6:3.2e6);
  const s=min(dpr,sqrt(cap/(cw*ch)))*dyn;const w=max(16,round(cw*s)),h=max(16,round(ch*s));if(w===W&&h===HH)return;W=w;HH=h;
  for(const r of[rtS,rtA,rtA2,rtC,rtSh,rtSh2,rtRef,...bloom,...bloom.map(b=>b.up)])if(r){r.depthTexture&&r.depthTexture.dispose();r.dispose()}
  renderer.setPixelRatio(1);renderer.setSize(W,HH,false);
  const dt=new THREE.DepthTexture(W,HH,THREE.UnsignedIntType);rtS=rt(W,HH,{depthBuffer:true,depthTexture:dt,samples:4});uView.tDepth.value=dt;rtC=rt(W,HH);
  const a=W>>1,b=HH>>1;rtA=rt(a,b,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});rtA2=rt(a,b);rtSh=rt(a,b);rtSh2=rt(a,b);rtRef=rt(W*.6|0,HH*.6|0,{depthBuffer:true,samples:2});
  bloom=[];let x=W,y=HH;for(let i=0;i<6;i++){x>>=1;y>>=1;if(min(x,y)<4)break;bloom.push(rt(x,y))}
  setLens(cw/ch);WATER.material.uniforms.uRes.value.set(W,HH);WATER.material.uniforms.tR.value=rtRef.texture;for(const m of PFX)m.uniforms.uRes.value.set(W,HH);staticDirty=true}
/* shadows are baked once; reflection, AO and light shafts only when the viewpoint changes */
function renderView(moving){
  applyPose();
  if(staticDirty){renderer.shadowMap.needsUpdate=true;setLens(canvas.clientWidth/canvas.clientHeight);renderer.setRenderTarget(rtS);renderer.clear();renderer.render(scene,camera);staticDirty=false}
  // mirrored eye below the water; the lens is flipped to match
  const A=canvas.clientWidth/canvas.clientHeight,[l,r,t,b]=setLens(A),n=camera.near,y=camera.position.y;
  camera.position.y=-y;camera.updateMatrixWorld();camera.projectionMatrix.makePerspective(l*n,r*n,-b*n,-t*n,n,camera.far);
  GROUND.visible=WATER.visible=false;if(moving)for(const m of LOW)m.visible=false;
  renderer.setRenderTarget(rtRef);renderer.setClearColor(0x0a1006,1);renderer.clear();renderer.render(scene,camera);
  GROUND.visible=WATER.visible=true;if(moving)for(const m of LOW)m.visible=true;
  camera.position.y=y;camera.updateMatrixWorld();setLens(A);
  renderer.setRenderTarget(rtS);renderer.clear();renderer.render(scene,camera);
  mAO.uniforms.uR.value.set(rtA.width,rtA.height);pass(mAO,rtA);mBlur.uniforms.t.value=rtA.texture;mBlur.uniforms.uR.value.set(rtA.width,rtA.height);pass(mBlur,rtA2);
  mShaft.uniforms.tSh.value=sun.shadow.map.texture;mShaft.uniforms.uSM.value.copy(sun.shadow.matrix);mShaft.uniforms.uCam.value.copy(camera.matrixWorld);pass(mShaft,rtSh);
  mSoft.uniforms.t.value=rtSh.texture;mSoft.uniforms.uR.value.set(rtSh.width,rtSh.height);pass(mSoft,rtSh2);
  viewDirty=moving}
function renderFrame(moving=false){
  if(staticDirty||viewDirty||moving)renderView(moving);
  renderer.setRenderTarget(rtS);renderer.clear();renderer.render(scene,camera);
  mComp.uniforms.tC.value=rtS.texture;mComp.uniforms.tAO.value=rtA2.texture;mComp.uniforms.tShaft.value=rtSh2.texture;mComp.uniforms.uCam.value.copy(camera.matrixWorld);pass(mComp,rtC);
  renderer.setRenderTarget(rtC);renderer.render(fx,camera);
  let src=rtC;bloom.forEach((b,i)=>{mDown.uniforms.t.value=src.texture;mDown.uniforms.uR.value.set(src.width,src.height);mDown.uniforms.uF.value=i?0:1;pass(mDown,b);src=b});
  for(let i=bloom.length-2;i>=0;i--){const b=bloom[i];b.up=b.up||rt(b.width,b.height);const s=i===bloom.length-2?bloom[i+1]:bloom[i+1].up;mUp.uniforms.t.value=s.texture;mUp.uniforms.b.value=b.texture;mUp.uniforms.uR.value.set(s.width,s.height);pass(mUp,b.up)}
  mOut.uniforms.t.value=rtC.texture;mOut.uniforms.b.value=bloom[0].up.texture;mOut.uniforms.uR.value.set(W,HH);pass(mOut,null)}

/* ---------- static batches ---------- */
function flushBags(){for(const id in BAGS){const mn=id.split('|')[0],m=new THREE.Mesh(BAGS[id].geo(),MATS[mn]);m.castShadow=!['glass','glow','pane'].includes(mn);m.receiveShadow=true;if(mn==='glass')m.renderOrder=5;scene.add(m)}}

/* ---------- loop ---------- */
let last=0,fadeIn=0,acc=0,cnt=0,held=false,still=0;
const STEP=isTouch?1/30:0;
function loop(now){requestAnimationFrame(loop);const raw=(now-last)/1000;if(raw<STEP-.004)return;last=now;const dt=clamp(raw,0,.06);if(document.hidden)return;
  const moving=stepView(dt);still=moving?0:still+dt;showHome();if(held&&!moving&&!viewDirty&&!staticDirty)return;
  U.t.value+=dt;fadeIn=min(1,fadeIn+dt/1.6);mOut.uniforms.uFade.value=sstep(0,1,fadeIn);resize();
  if(raw<.5&&!moving){acc+=raw;cnt++;if(acc>2.5){const fps=cnt/acc;acc=cnt=0;const goal=isTouch?27:48;if(fps<goal&&dyn>.6)dyn=max(.6,dyn*.86);}}
  // while travelling keep everything up to date; once at rest, one full-quality pass
  renderFrame(moving||(viewDirty&&still<.2))}

/* ---------- build ---------- */
const $=s=>document.querySelector(s);
async function build(){
  const bar=$('#bar'),msg=$('#msg');
  const steps=[['素材を読み込んでいます',loadAssets],['葉を描いています',()=>{makeTextures();makeMats();buildEnv()}],
    ['塔の石を一つずつ積んでいます',buildStones],['窓と部屋をつくっています',()=>{for(const[a,y0,w,h]of SWIN)arched(KT(a*D2R,y0,0),w,h);buildBalcony();buildGallery();while(LAMP.length<8)LAMP.push(new THREE.Vector4());LAMP.length=8}],
    ['麓の家を建てています',()=>{buildCottage();flushShingles()}],['蔦を育てています',buildIvy],['地面と小川をつくっています',()=>{buildGround();buildWater();buildRocks();buildBoat()}],
    ['草花を植えています',()=>{buildPlants();flushIvy()}],['森を広げています',buildForest],['光を整えています',()=>{flushBags();PFX=[particles(isTouch?90:150,true),particles(isTouch?260:450,false)];sun.shadow.mapSize.setScalar(isTouch?2048:4096);resize();U.t.value=11;mOut.uniforms.uFade.value=1;renderFrame()}]];
  let i=0;for(const[m,f]of steps){msg.textContent=m;await new Promise(r=>setTimeout(r,16));const t0=performance.now();await f();console.log(m,Math.round(performance.now()-t0),'ms');bar.style.transform=`scaleX(${++i/steps.length})`}
  document.body.classList.add('ready');held=QS.has('still');mOut.uniforms.uFade.value=0;last=performance.now();
  if(held){mOut.uniforms.uFade.value=1;renderFrame()}
  addEventListener('resize',()=>{dyn=1;limit(GOAL);limit(CAM);if(held){resize();renderFrame()}});
  bindControls();requestAnimationFrame(loop);
  window.__tower={renderFrame,renderer,scene,time:t=>{U.t.value=t;mOut.uniforms.uFade.value=1;renderFrame()},ready:true,
    view:(o={},shot=true)=>{Object.assign(GOAL,HOME,o,{yaw:(o.yaw||0)*D2R});Object.assign(CAM,GOAL);spin=0;viewDirty=true;if(shot){mOut.uniforms.uFade.value=1;renderFrame()}},
    state:()=>({...CAM,eye:camera.position.toArray()})}}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('#msg').textContent='描画が止まりました。ページを読み込みなおしてください。';document.body.classList.remove('ready')});
build().catch(e=>{console.error(e);$('#msg').textContent='この端末では表示できませんでした。'});
