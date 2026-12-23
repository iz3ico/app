/* ---------- boot, painting of the far land, frame loop ---------- */
const $=id=>document.getElementById(id);
const tick=()=>new Promise(r=>{let done=false;const f=()=>{if(!done){done=true;r()}};requestAnimationFrame(()=>setTimeout(f,0));setTimeout(f,60)});
const HASH=new URLSearchParams(location.hash.slice(1));
const TIERS={
  high:{w:2560,h:1440,density:1.0,samples:4,cw:2048,ch:680,steps:72,lsteps:8,terr:576,name:'高'},
  mid:{w:1920,h:1080,density:0.8,samples:4,cw:1600,ch:528,steps:60,lsteps:7,terr:448,name:'中'},
  low:{w:1440,h:810,density:0.5,samples:4,cw:1152,ch:380,steps:46,lsteps:6,terr:352,name:'軽'},
  test:{w:960,h:540,density:0.22,samples:4,cw:480,ch:160,steps:40,lsteps:4,terr:288,name:'試'},
};
function autoTier(){
  const coarse=matchMedia('(pointer:coarse)').matches,short=Math.min(screen.width,screen.height);
  if(coarse&&short<600)return'low';if(coarse)return'mid';
  return Math.max(screen.width,screen.height)*(devicePixelRatio||1)>=2400?'high':'mid';
}
let qName='auto';try{qName=localStorage.getItem('goldenhorizon.quality')||'auto'}catch(e){}
if(HASH.get('q'))qName=HASH.get('q');
for(const k of['w','h','density','cw','ch','steps','terr'])if(HASH.get(k))TIERS.test[k]=+HASH.get(k);
let Q=null,P={},NOISE=null,BAKE={},LIVE=null,HDR=null,renderScale=1,fillScreen=false,T0=0,now=0,fadeStart=-1,ready=false;
const CLOUD_PERIOD=7;

function viewProj(near,far){const m=new Float32Array(16);m[0]=1/TANH;m[5]=1/TANV;m[9]=-YH;m[10]=(far+near)/(near-far);m[11]=-1;m[13]=-EYE/TANV;m[14]=2*far*near/(near-far);return m}
const landUniforms=()=>({uNoise:NOISE,uHeight:HTEX,uShadow:STEX,uMap:MAPU(),uSun:SUN,uEye:EYE,uTime:now});
function makeNoiseTex(){const d=new Uint8Array(65536),R=RNG(4242);for(let i=0;i<65536;i++)d[i]=R()*256|0;return tex2D(256,256,gl.R8,gl.RED,gl.UNSIGNED_BYTE,d,gl.LINEAR,gl.REPEAT)}

function progress(p,msg){$('bar').firstChild.style.width=(p*100).toFixed(0)+'%';if(msg!==undefined)$('msg').textContent=msg}

function drawBand(o,first,count){
  gl.bindVertexArray(o.vao);
  if(first){gl.bindBuffer(gl.ARRAY_BUFFER,o.inst);gl.vertexAttribPointer(3,4,gl.FLOAT,false,0,first*16)}
  gl.drawElementsInstanced(gl.TRIANGLES,o.count,gl.UNSIGNED_SHORT,0,count);
  if(first){gl.bindBuffer(gl.ARRAY_BUFFER,o.inst);gl.vertexAttribPointer(3,4,gl.FLOAT,false,0,0)}
  gl.bindVertexArray(null);
}
async function bakeFar(){
  const w=Q.w,h=Q.h;freeTarget(BAKE.amb);freeTarget(BAKE.sun);
  const ms=msaaFBO(w,h,2,Q.samples),vp=viewProj(12,60000),saved=now;now=0;
  const bind=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,ms.f);gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE)};
  bind();gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  use(P.terrBake,{...landUniforms(),uVP:vp});gl.bindVertexArray(TERR.vao);gl.drawElements(gl.TRIANGLES,TERR.total-TERR.near,gl.UNSIGNED_INT,TERR.near*4);gl.bindVertexArray(null);
  let total=GRASS.baked.reduce((a,o)=>a+o.n,0),done=0;
  for(const o of GRASS.baked){
    const step=9000;
    for(let i=0;i<o.n;i+=step){bind();
      use(P.grassBake,{...landUniforms(),uVP:vp,uW:o.w,uH:o.h,uPix:2*TANV/h});
      drawBand(o,i,Math.min(step,o.n-i));done+=Math.min(step,o.n-i);gl.flush();
      progress(0.34+0.3*done/total,'遠くの草原を描いています');await tick();}
  }
  BAKE={amb:target(w,h),sun:target(w,h)};
  resolve(ms,0,BAKE.amb);resolve(ms,1,BAKE.sun);ms.free();now=saved;
}
function sizeLive(){
  if(LIVE)LIVE.free();freeTarget(HDR);
  const w=Math.round(Q.w*renderScale/2)*2,h=Math.round(Q.h*renderScale/2)*2;
  LIVE=msaaFBO(w,h,1,Q.samples);HDR=target(w,h);sizePost(w,h);
  canvas.width=w;canvas.height=h;
}
async function renderSnapshot(buf,label,p0,p1,hist){
  const n=Math.max(8,Q.ch/24|0);
  for(let y=0;y<Q.ch;y+=n){cloudStrip(buf,y,Math.min(n,Q.ch-y),Q,hist);gl.flush();progress(mix(p0,p1,y/Q.ch),label);await tick()}
}
async function prepare(name){
  ready=false;Q=TIERS[name];renderScale=1;
  progress(0.04,'丘を形づくっています');await tick();
  if(!HTEX){await buildHeights(p=>progress(0.04+0.14*p));buildShadows()}
  buildTerrain(Q.terr);progress(0.2,'草を植えています');await tick();
  buildGrass(Q);
  progress(0.34);await tick();
  await bakeFar();
  sizeClouds(Q.cw,Q.ch);
  const[a,b,c]=CLOUD.buf;a.t=now;b.t=now+CLOUD_PERIOD;c.t=now+CLOUD_PERIOD*2;
  await renderSnapshot(a,'雲を育てています',0.66,0.99);
  /* the sky hardly moves in seven seconds: start on a copy, the next one grows while you watch */
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,a.rt.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,b.rt.f);
  gl.blitFramebuffer(0,0,a.rt.w,a.rt.h,0,0,b.rt.w,b.rt.h,gl.COLOR_BUFFER_BIT,gl.NEAREST);b.seed=a.seed;
  CLOUD.row=0;sizeLive();progress(1,'');ready=true;
}
/* keep a third snapshot of the sky growing a strip at a time */
function stepClouds(){
  let[a,b,c]=CLOUD.buf;
  const q=Q,h=q.ch;
  if(now>=b.t){
    if(CLOUD.row<h){cloudStrip(c,CLOUD.row,h-CLOUD.row,q,b);CLOUD.row=h}
    CLOUD.buf=[b,c,a];a.t=c.t+CLOUD_PERIOD;CLOUD.row=0;
    if(now>=CLOUD.buf[1].t){const base=now;CLOUD.buf[0].t=base-0.01;CLOUD.buf[1].t=base+CLOUD_PERIOD;CLOUD.buf[2].t=base+CLOUD_PERIOD*2}
    return;
  }
  const want=Math.min(h,Math.ceil(h*clamp((now-a.t)/CLOUD_PERIOD*1.2)));
  if(want-CLOUD.row>=2||(want===h&&CLOUD.row<h)){cloudStrip(c,CLOUD.row,want-CLOUD.row,q,b);CLOUD.row=want}
}
function render(fade){
  const w=HDR.w,h=HDR.h,[a,b]=CLOUD.buf;
  gl.bindFramebuffer(gl.FRAMEBUFFER,LIVE.f);gl.viewport(0,0,w,h);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
  use(POST.bg,{...landUniforms(),tCloudA:a.rt.t,tCloudB:b.rt.t,tAmb:BAKE.amb.t,tSun:BAKE.sun.t,
    uMix:clamp((now-a.t)/(b.t-a.t)),uDtA:now-a.t,uDtB:now-b.t,uCam:[TANH,TANV,YH,YH-0.04],uSunC:[sunUV()[0],((SUN[1]/-SUN[2]/TANV+YH)-(YH-0.04))/(1-(YH-0.04))]});fsTri();
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);
  const vp=viewProj(0.25,400),u={...landUniforms(),uVP:vp};
  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  const all=[...GRASS.live,...GRASS.ears];
  use(P.grass,{...u,uW:all[6].w,uH:all[6].h,uHead:1.05,uPix:2*TANV/h});drawBand(all[6],0,all[6].n);
  const order=[all[0],all[3],all[1],all[4]]; /* near first */
  for(const o of[...order,all[2],all[5]]){use(P.grass,{...u,uW:o.w,uH:o.h,uHead:1,uPix:2*TANV/h});drawBand(o,0,o.n)}
  gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  use(P.terr,u);gl.bindVertexArray(TERR.vao);gl.drawElements(gl.TRIANGLES,TERR.near,gl.UNSIGNED_INT,0);gl.bindVertexArray(null);
  resolve(LIVE,0,HDR);
  drawPost(HDR,now,fade);
}
/* ---------- layout ---------- */
function layout(){
  const W=innerWidth,H=innerHeight,s=fillScreen?Math.max(W/16,H/9):Math.min(W/16,H/9),cw=Math.round(16*s),ch=Math.round(9*s);
  const st=$('gl').style;st.width=cw+'px';st.height=ch+'px';
  st.left=Math.round(fillScreen?clamp(W/2-cw*0.66,W-cw,0):(W-cw)/2)+'px';st.top=Math.round((H-ch)/2)+'px';
  const hint=$('hint');hint.style.opacity=(H>W*1.15&&!fillScreen&&ready&&started)?0.6:0;
  $('bFill').textContent=fillScreen?'全体を見る':'画面いっぱい';
  $('bFill').style.display=Math.abs(W/H-16/9)<0.05?'none':'';
}
/* ---------- loop ---------- */
let started=false,last=0,frames=0,acc=0,hideAt=0;
function frame(ts){
  requestAnimationFrame(frame);
  if(!ready)return;
  const dt=last?Math.min((ts-last)/1000,0.1):0.016;last=ts;now+=dt;
  stepClouds();
  if(fadeStart<0)fadeStart=now;
  render(clamp((now-fadeStart)/2.2));
  updateAudio(now);
  if(started&&performance.now()>hideAt)$('ui').classList.add('hide');
  /* if the machine struggles, soften the resolution rather than stutter */
  frames++;acc+=dt;
  if(acc>4&&!document.hidden){const fps=frames/acc;frames=0;acc=0;
    if(fps<27&&renderScale>0.6&&qName==='auto'){renderScale=Math.max(0.6,renderScale*0.84);sizeLive()}}
}
function poke(){if(!started)return;$('ui').classList.remove('hide');hideAt=performance.now()+3600}
function bindUI(){
  const sb=$('bSound'),vol=$('vol');
  const sync=()=>{sb.textContent=AUDIO.on?'♪ 音 ON':'♪ 音 OFF';vol.value=AUDIO.vol*100};sync();
  sb.onclick=()=>{AUDIO.on=!AUDIO.on;startAudio();applySound();saveSound();sync();poke()};
  vol.oninput=()=>{AUDIO.vol=vol.value/100;if(AUDIO.vol>0)AUDIO.on=true;startAudio();applySound();saveSound();sync();poke()};
  $('bFill').onclick=()=>{fillScreen=!fillScreen;layout();poke()};
  const names=['auto','high','mid','low'],label=()=>$('bQ').textContent='画質 '+(qName==='auto'?'自動':TIERS[qName].name);label();
  $('bQ').onclick=()=>{qName=names[(names.indexOf(qName)+1)%names.length];try{localStorage.setItem('goldenhorizon.quality',qName)}catch(e){}label();poke();
    clearTimeout(bindUI.t);bindUI.t=setTimeout(async()=>{const n=qName==='auto'?autoTier():qName;if(TIERS[n]===Q||!ready)return;
      $('intro').classList.remove('gone');$('enter').style.display='none';progress(0,'画質を切り替えています');await tick();
      try{await prepare(n)}catch(e){fail(e)}$('intro').classList.add('gone');fadeStart=-1;label()},900)};
  const fs=$('bFull'),el=document.documentElement;
  if(!(el.requestFullscreen||el.webkitRequestFullscreen))fs.style.display='none';
  fs.onclick=()=>{const d=document;(d.fullscreenElement||d.webkitFullscreenElement)?(d.exitFullscreen||d.webkitExitFullscreen).call(d):(el.requestFullscreen||el.webkitRequestFullscreen).call(el);poke()};
  addEventListener('pointermove',poke);addEventListener('pointerdown',poke);addEventListener('keydown',poke);
  $('enter').onclick=()=>{started=true;startAudio();$('intro').classList.add('gone');$('ui').classList.remove('hide');hideAt=performance.now()+5000;layout()};
  addEventListener('resize',layout);
}
function fail(e){console.error(e);$('msg').textContent='表示できませんでした';$('bar').style.display='none';const f=$('fail');f.style.display='block';
  f.textContent='この端末のブラウザでは景色を描けませんでした。最新の Safari か Chrome でお試しください。（'+String(e&&e.message||e).slice(0,160)+'）'}
async function main(){
  layout();bindUI();preloadBGM();
  try{
    initGL($('gl'));emptyVAO=gl.createVertexArray();
    gl.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();location.reload()});
    progress(0.01,'光を整えています');await tick();
    NOISE=makeNoiseTex();
    P.terr=prog(TERR_VS,TERR_FS);P.terrBake=prog(TERR_VS,TERR_FS,'#define BAKE\n');
    P.grass=prog(GRASS_VS,GRASS_FS);P.grassBake=prog(GRASS_VS,GRASS_FS,'#define BAKE\n');
    initClouds();initPost();
    T0=+(HASH.get('t')||40);now=T0;
    const name=qName==='auto'?autoTier():(TIERS[qName]?qName:'mid');
    await prepare(name);
    $('intro').classList.add('glass');$('enter').style.display='inline-block';$('bar').style.visibility='hidden';
    window.__gh={render,stepClouds,set now(v){now=v},switchTo:n=>prepare(n),get now(){return now},get tier(){return Q},GRASS,
      shot(){stepClouds();render(1);return canvas.toDataURL('image/png')}};
    if(HASH.has('shot'))return;
    requestAnimationFrame(frame);
  }catch(e){fail(e)}
}
main();
