import * as T from 'three';
import {V3,clamp,lerp,sstep,TAU,U,EYE,mat,mesh} from './lib.js';
import {H,streamD,heightTex,terrain,WY} from './land.js';
import {vegetation,cover,COL} from './veg.js';
import {buildArch,TOWER} from './arch.js';
import {makeSky,TIMES,WEATHER} from './sky.js';
import {makePost} from './post.js';
import {dragons,magic,landmarks,air} from './world.js';
import {makeAudio} from './audio.js';

const DEV=location.hash.includes('dev');
const $=s=>document.querySelector(s);
const qs=new URLSearchParams(location.search);
const mobile=qs.get('q')==='low'||(qs.get('q')!=='high'&&(matchMedia('(pointer:coarse)').matches||Math.min(screen.width,screen.height)<700));
const Q=mobile?{msaa:2,steps:14,shadow:2048,px:1.35e6,grass:4400,tuft:300,tuftS:1.3,fern:130,rock:90,lite:true,flower:.7,bush:40,trees:300,far:2600,cards:.72,motes:350,rain:2600,snow:3500}
  :{msaa:4,steps:20,shadow:4096,px:2.4e6,grass:9000,tuft:650,tuftS:1.2,fern:230,rock:170,lite:false,flower:1,bush:80,trees:440,far:3600,cards:1,motes:800,rain:6000,snow:8000};

const bar=$('#prog'),msg=$('#msg');
const step=async(p,t)=>{bar.style.width=p+'%';msg.textContent=t;await new Promise(r=>setTimeout(r,16))};
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
$('#view').appendChild(renderer.domElement);
renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
const clip=new T.Plane(V3(0,1,0),1e5);renderer.clippingPlanes=[clip];
const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.3,3000);camera.layers.enable(1);
const hemi=new T.HemisphereLight(0xaaccff,0x443322,1.2),sun=new T.DirectionalLight(0xffcc88,4);
sun.castShadow=true;sun.shadow.mapSize.set(Q.shadow,Q.shadow);{const c=sun.shadow.camera;c.left=c.bottom=-44;c.right=c.top=44;c.near=10;c.far=260;sun.shadow.bias=-.0004;sun.shadow.normalBias=.035;sun.shadow.radius=mobile?2:3}
sun.target.position.set(0,5,2);scene.add(hemi,sun,sun.target);
const lamp=new T.PointLight(0xffa046,0,14,1.6);lamp.position.set(3.5,1.5,6.3);const lamp2=new T.PointLight(0xffb060,0,16,1.6);lamp2.position.set(TOWER.x,17.3,TOWER.z+3.3);scene.add(lamp,lamp2);

await step(8,'素材を集めています');
const tl=new T.TextureLoader(),tex={},models={};
const names=['bark_c','bark_n','brick_c','brick_n','brick_r','rock_c','rock_n','ground_c','ground_n','fern_c','fern_n','mrock_c','mrock_n','tuft_c','tuft_n'];
await Promise.all(names.map(async n=>{const t=await tl.loadAsync(`a/${n}.webp`);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(n.endsWith('_c'))t.colorSpace=T.SRGBColorSpace;if(/^(fern|mrock|tuft)/.test(n))t.flipY=false;tex[n]=t}));
{const[meta,bin]=await Promise.all([fetch('a/models.json').then(r=>r.json()),fetch('a/models.bin').then(r=>r.arrayBuffer())]);
 for(const k in meta)models[k]=meta[k].map(e=>{const g=new T.BufferGeometry();let o=e.off;const f=(n,c)=>{const a=new Float32Array(bin,o,e.n*c);o+=a.byteLength;g.setAttribute(n,new T.BufferAttribute(a,c))};f('position',3);f('normal',3);f('uv',2);g.setIndex(new T.BufferAttribute(new Uint32Array(bin,o,e.ni),1));return g})}
await step(22,'谷の地形を造っています');
const hTex=heightTex();scene.add(terrain(tex));
await step(38,'千年の森を育てています');
const veg=vegetation(tex,Q);scene.add(veg.group);
await step(58,'塔の石を積んでいます');
const arch=buildArch(tex,veg);scene.add(arch);
await step(70,'草花を植えています');
const ground=cover(tex,models,veg,Q);ground.traverse(o=>o.layers.set(1));scene.add(ground);
await step(82,'遠い国々を描いています');
const sky=makeSky();scene.add(sky);
const dr=dragons(),mg=magic(tex),lm=landmarks(tex),ar=air(Q);scene.add(dr.group,mg.group,lm.group,ar.group);
const wisp=new T.Group();{const core=new T.Mesh(new T.SphereGeometry(.11,16,12),new T.MeshBasicMaterial({color:new T.Color(3,3.6,4)}));wisp.add(core);const l=new T.PointLight(0x9fd8ff,2,7,1.8);wisp.add(l);
  for(let i=0;i<5;i++){const o=new T.Mesh(new T.SphereGeometry(.025,8,6),new T.MeshBasicMaterial({color:new T.Color(1.4,2.4,3)}));o.userData.i=i;wisp.add(o)}}
wisp.visible=true;wisp.scale.setScalar(.001);scene.add(wisp);
const post=makePost(renderer,Q,hTex),audio=makeAudio();

/* ── time of day & weather ── */
const env={time:'afternoon',weather:'clear',cur:null,dirty:8,flash:0,nextFlash:4};
const snap=()=>{const t=TIMES[env.time],w=WEATHER[env.weather];return{...w,d:[...t.d],sc:[...t.sc],si:t.si,hs:[...t.hs],hg:[...t.hg],hi:t.hi,z:[...t.z],h:[...t.h],f:[...t.f],fs:[...t.fs],fd:t.fd,sh:t.sh,ex:t.ex,n:t.n}};
env.cur=snap();
function applyEnv(dt){
  const c=env.cur,to=snap(),k=1-Math.exp(-dt*1.6);let delta=0;
  for(const key in to){if(Array.isArray(to[key]))to[key].forEach((v,i)=>{delta+=Math.abs(v-c[key][i]);c[key][i]=lerp(c[key][i],v,k)});else{if(key==='n'||key==='cloud'||key==='sun')delta+=Math.abs(to[key]-c[key]);c[key]=lerp(c[key],to[key],k)}}
  if(delta>.02)env.dirty=Math.max(env.dirty,2);
  const gray=sstep(.5,1,c.cloud),dim=lerp(1,.62,sstep(.8,1,c.cloud))*(env.weather==='storm'?.82:1);
  U.sunDir.value.set(...c.d).normalize();sun.position.copy(sun.target.position).addScaledVector(U.sunDir.value,120);
  sun.color.setRGB(...c.sc);sun.intensity=c.si*c.sun;
  hemi.color.setRGB(...c.hs).lerp(new T.Color(.55,.6,.68).multiplyScalar(1-c.n*.75),gray*.8);hemi.groundColor.setRGB(...c.hg);hemi.intensity=c.hi*lerp(1,1.35,gray)*dim;
  U.night.value=c.n;U.wet.value=c.wet;U.wind.value=c.wind;
  U.snow.value=clamp(U.snow.value+dt*(c.snow>.2?.14:-.12),0,.92);
  const su=sky.userData.u;su.zen.value.setRGB(...c.z).multiplyScalar(dim);su.hor.value.setRGB(...c.h).multiplyScalar(dim);su.sunCol.value.setRGB(...c.sc).multiplyScalar(Math.min(1,c.si/2));su.cover.value=c.cloud;su.grey.value=gray;
  // lightning
  if(c.th>.5){env.nextFlash-=dt;if(env.nextFlash<0){env.flash=1;env.nextFlash=5+Math.random()*9;audio.on&&audio.thunder()}}
  env.flash*=Math.exp(-dt*7);const fl=env.flash*(Math.sin(U.time.value*50)>-.3?1:.2);su.flash.value=fl;hemi.intensity+=fl*3.5;
  const P=post.common;P.fogC.value.setRGB(...c.f).lerp(new T.Color(.34,.37,.42).multiplyScalar(dim*(1-c.n*.85)),gray*.85);P.fogS.value.setRGB(...c.fs).lerp(P.fogC.value,gray);
  if(c.snow>.2){P.fogC.value.lerp(new T.Color(.66,.7,.78).multiplyScalar(1-c.n*.8),.6)}
  P.fogD.value=c.fd*c.fog;P.sunCol.value.setRGB(...c.sc).multiplyScalar(c.si*c.sun*.3+.05);P.shaft.value=c.sh*Math.max(.12,c.sun);
  post.compM.uniforms.skyRef.value.setRGB(...c.h);post.compM.uniforms.rain.value=c.rain;post.compM.uniforms.flash.value=fl;
  post.fin.uniforms.exposure.value=c.ex;
  arch.userData.glass.emissiveIntensity=c.n*2.6;lm.win.emissiveIntensity=c.n*4;lamp.intensity=c.n*14;lamp2.intensity=c.n*12;
  ar.set({motes:(1-c.n)*c.sun*(c.rain>.1?0:1)*.55,flies:sstep(.3,.8,c.n)*(c.rain>.1||c.snow>.1?0:1),snow:sstep(0,.3,c.snow)*.9,rain:c.rain});
}

/* ── camera & exploring ── */
const nav={mode:'view',pos:V3(1.5,0,24),yaw:0,pitch:.05,vy:0,offYaw:0,offPit:0,zoom:0,shift:1,blend:1,from:{p:V3(),q:new T.Quaternion(),f:45},tour:0,tourT:0};
const keys={},joy={x:0,y:0,id:null,ox:0,oy:0};
const TOUR=[ // position, target, fov, title
  [[0,3.5,45],[0,9,0],42,'森の塔'],[[9,2.2,23],[-1,5,0],50,'小川と赤い舟'],[[-2.6,2.3,13.5],[2.8,2.7,3],50,'蔦の小屋'],[[11,19,17],[0,17,0],45,'塔の灯り部屋'],
  [[-7.6,4.6,-3.4],[-11.8,.9,-4.6],60,'古い祭壇'],[[2,30,70],[0,8,-40],55,'谷を見おろす'],[[40,95,-90],[150,190,-380],50,'空の城塞'],[[-60,60,150],[-40,25,330],50,'王の都'],[[-120,55,-170],[-200,30,-330],52,'凍れる北'],[[-150,55,60],[-270,20,20],52,'忘れられた帝国'],[[150,45,70],[280,15,10],55,'水晶の湖'],[null,null,48,'空を舞う竜']];
const lookQ=(p,t)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(p,t,V3(0,1,0)));
function setMode(m){
  nav.from.p.copy(camera.position);nav.from.q.copy(camera.quaternion);nav.from.f=camera.fov;nav.blend=0;
  const e=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ'),look=e.x+(nav.mode==='view'?.13:0); // .13 = tilt of the framed view's shifted lens
  if((m==='walk'||m==='third')&&nav.mode!=='walk'&&nav.mode!=='third'){const p=camera.position;
    if(Math.hypot(p.x,p.z-10)<50){nav.pos.set(p.x,0,p.z);nav.yaw=e.y;nav.pitch=clamp(look,-.9,1.2)}else{nav.pos.set(1.6,0,24);nav.yaw=0;nav.pitch=.14}}
  if(m==='fly'){nav.yaw=e.y;nav.pitch=look;nav.pos.copy(camera.position)}
  if(m==='view'){nav.offYaw=nav.offPit=nav.zoom=0}
  if(m==='tour'){nav.tour=nav.mode==='tour'?(nav.tour+1)%TOUR.length:0;nav.tourT=0}
  nav.mode=m;document.querySelectorAll('[data-m]').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
  $('#hint').textContent={view:'画面をなぞると視点が回る・左下の丸で歩く',walk:'左下の丸で歩く・画面をなぞって視点',third:'光の精と歩く・左下の丸で移動',fly:'左下の丸で飛ぶ・上を向いて進むと昇る',tour:'画面をなぞると自由に見回せる'}[m];
}
const DIR=()=>V3(-Math.sin(nav.yaw)*Math.cos(nav.pitch),Math.sin(nav.pitch),-Math.cos(nav.yaw)*Math.cos(nav.pitch));
const floor=(x,z)=>Math.max(H(x,z),WY-.45);
function move(dt){
  let mx=(keys.d?1:0)-(keys.a?1:0)+joy.x,mz=(keys.w?1:0)-(keys.s?1:0)-joy.y,up=(keys.e?1:0)-(keys.q?1:0);
  nav.yaw-=((keys.arrowright?1:0)-(keys.arrowleft?1:0))*dt*1.4;nav.pitch+=((keys.arrowup?1:0)-(keys.arrowdown?1:0))*dt*1.1;
  const gp=navigator.getGamepads?.()[0];if(gp){const dz=v=>Math.abs(v)>.15?v:0;mx+=dz(gp.axes[0]);mz-=dz(gp.axes[1]);nav.yaw-=dz(gp.axes[2])*dt*2;nav.pitch-=dz(gp.axes[3]||0)*dt*1.5}
  nav.pitch=clamp(nav.pitch,-1.35,1.35);const l=Math.hypot(mx,mz);if(l>1){mx/=l;mz/=l}
  const f=V3(-Math.sin(nav.yaw),0,-Math.cos(nav.yaw)),r=V3(Math.cos(nav.yaw),0,-Math.sin(nav.yaw));
  if(nav.mode==='fly'){const sp=(keys.shift?40:12)*dt*(1+Math.max(0,nav.pos.y-30)*.03);nav.pos.addScaledVector(DIR(),mz*sp).addScaledVector(r,mx*sp);nav.pos.y+=up*sp;
    nav.pos.y=clamp(nav.pos.y,Math.max(H(nav.pos.x,nav.pos.z),WY)+.6,260)}
  else{const sp=(keys.shift?7.5:3.6)*dt;const p=nav.pos.clone().addScaledVector(f,mz*sp).addScaledVector(r,mx*sp);
    for(const[cx,cz,cr]of COL){const dx=p.x-cx,dz=p.z-cz,d=Math.hypot(dx,dz),m=cr+.35;if(d<m&&d>1e-4){p.x=cx+dx/d*m;p.z=cz+dz/d*m}}
    const R=Math.hypot(p.x,p.z);if(R>140){p.x*=140/R;p.z*=140/R}
    if(floor(p.x,p.z)-floor(nav.pos.x,nav.pos.z)<.55)nav.pos.copy(p)}
  nav.pos.x=clamp(nav.pos.x,-420,420);nav.pos.z=clamp(nav.pos.z,-420,420);
  return l>.1}
const art={aspect:1024/1820};
function frame(dt){
  const asp=camera.aspect;let pos=V3(),quat,fov,walking=false;
  const narrow=asp<art.aspect,tanV=narrow?512/2200/asp:910/2200;
  const exFov=clamp(2*Math.atan(Math.tan(.48)/asp)*57.2958,55,76);
  if(nav.mode==='view'){
    pos.copy(EYE).add(V3(-Math.sin(nav.offYaw)*nav.zoom,0,-Math.cos(nav.offYaw)*nav.zoom));pos.y=Math.max(pos.y,H(pos.x,pos.z)+1.4);
    quat=new T.Quaternion().setFromEuler(new T.Euler(nav.offPit,nav.offYaw,0,'YXZ'));
    const b=Math.sin(U.time.value*.13);pos.x+=b*.12;pos.y+=Math.sin(U.time.value*.19)*.05;fov=2*Math.atan(tanV)*57.2958}
  else if(nav.mode==='tour'){nav.tourT+=dt;if(nav.tourT>12){nav.from.p.copy(camera.position);nav.from.q.copy(camera.quaternion);nav.from.f=camera.fov;nav.blend=0;nav.tour=(nav.tour+1)%TOUR.length;nav.tourT=0}
    const[p,t,f]=TOUR[nav.tour];let tg;if(p){tg=V3(...t);pos.set(...p).sub(tg).applyAxisAngle(V3(0,1,0),(nav.tourT-6)*.006).add(tg)}
    else{const d=dr.list[3].d,y=d.rotation.y,fw=V3(Math.sin(y),0,Math.cos(y));tg=d.position.clone().addScaledVector(fw,3);pos.copy(d.position).addScaledVector(fw,14+Math.sin(nav.tourT*.2)*10).add(V3(fw.z*30,9,-fw.x*30))}quat=lookQ(pos,tg);fov=clamp(2*Math.atan(Math.tan(f*.5*.01745)*Math.max(1,.8/asp))*57.2958,30,80);
    $('#place').textContent=TOUR[nav.tour][3]}
  else{walking=move(dt)&&nav.mode!=='fly';const d=DIR();quat=new T.Quaternion().setFromEuler(new T.Euler(nav.pitch,nav.yaw,0,'YXZ'));fov=exFov;
    if(nav.mode==='fly')pos.copy(nav.pos);
    else{const gy=floor(nav.pos.x,nav.pos.z);nav.pos.y=lerp(nav.pos.y||gy,gy,1-Math.exp(-dt*12));
      if(nav.mode==='walk'){pos.set(nav.pos.x,nav.pos.y+1.65+(walking?Math.sin(U.time.value*12)*.025:0),nav.pos.z)}
      else{const head=V3(nav.pos.x,nav.pos.y+1.35,nav.pos.z);let dist=4.6;for(;dist>1.2;dist-=.3){const c=head.clone().addScaledVector(d,-dist);if(c.y>floor(c.x,c.z)+.35&&!COL.some(([x,z,r])=>Math.hypot(c.x-x,c.z-z)<r&&c.y<14))break}pos.copy(head).addScaledVector(d,-dist);pos.y=Math.max(pos.y+.4,floor(pos.x,pos.z)+.4)}}}
  nav.shift=lerp(nav.shift,nav.mode==='view'?1:0,1-Math.exp(-dt*2.5));
  if(nav.blend<1){nav.blend=Math.min(1,nav.blend+dt/(nav.mode==='tour'?3:1.3));const k=nav.blend*nav.blend*(3-2*nav.blend);
    camera.position.lerpVectors(nav.from.p,pos,k);camera.quaternion.slerpQuaternions(nav.from.q,quat,k);camera.fov=lerp(nav.from.f,fov,k);
    if(nav.mode==='tour')camera.position.y+=Math.sin(k*Math.PI)*nav.from.p.distanceTo(pos)*.12}
  else{camera.position.copy(pos);camera.quaternion.copy(quat);camera.fov=fov}
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[9]=nav.shift*290/(narrow?512/asp:910);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  // the guide spirit
  const ws=nav.mode==='third'?1:.001;wisp.scale.setScalar(lerp(wisp.scale.x,ws,1-Math.exp(-dt*6)));wisp.position.set(nav.pos.x,nav.pos.y+1.15+Math.sin(U.time.value*2)*.08,nav.pos.z);
  for(const o of wisp.children)if(o.userData.i!==undefined){const a=U.time.value*2.2+o.userData.i*1.26;o.position.set(Math.cos(a)*.3,Math.sin(a*1.7)*.18,Math.sin(a)*.3)}
  if(nav.mode!=='tour'){const p=nav.mode==='view'?null:(nav.mode==='fly'?camera.position:nav.pos);let s='';if(p)for(const[x,z,r,t]of SPOTS)if(Math.hypot(p.x-x,p.z-z)<r){s=t;break}$('#place').textContent=s}
  return walking}
const SPOTS=[[3.4,6,3.2,'小屋の戸口 ― 窓の灯りは、夜になるとともる'],[2.4,16,3,'赤い小舟 ― だれかが舫ったまま、長い年月が過ぎた'],[-11.5,-4.5,5,'古い祭壇 ― 石の文字が、かすかに青く息づく'],[-12.5,-3,3,'青い結晶'],[0,0,9,'蔦の塔 ― 森より古い見張りの塔'],[7.5,7,3,'雷に打たれた大松']];

/* ── input ── */
const cv=renderer.domElement,ptr=new Map();let pinch=0;
/* the round pad walks; dragging anywhere else turns the view */
const pad=$('#joy'),knob=pad.firstElementChild;
const padAt=()=>{const r=pad.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,r.width]};
function stick(e){let x=(e.clientX-joy.ox)/44,y=(e.clientY-joy.oy)/44;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}joy.x=x;joy.y=y;knob.style.transform=`translate(${x*30}px,${y*30}px)`}
cv.addEventListener('pointerdown',e=>{try{cv.setPointerCapture(e.pointerId)}catch(_){}
  const[cx,cy,w]=padAt();
  if(joy.id===null&&w&&Math.hypot(e.clientX-cx,e.clientY-cy)<w*.8){if(nav.mode==='view'||nav.mode==='tour')setMode('walk');joy.id=e.pointerId;joy.ox=cx;joy.oy=cy;stick(e)}
  else ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0});
  try{audio.start()}catch(_){}});
cv.addEventListener('pointermove',e=>{if(e.pointerId===joy.id){stick(e);return}
  const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch&&nav.mode==='view')nav.zoom=clamp(nav.zoom+(d-pinch)*.06,-8,26);pinch=d;return}
  if(nav.mode==='tour'){p.moved+=Math.hypot(dx,dy);if(p.moved<8)return;setMode('fly');nav.blend=1}
  /* drag right = look right, drag up = look up */
  const k=(e.pointerType==='touch'?1.6:1)*.0030;
  if(nav.mode==='view'){nav.offYaw-=dx*k;nav.offPit=clamp(nav.offPit-dy*k,-.8,1.15)}
  else{nav.yaw-=dx*k;nav.pitch=clamp(nav.pitch-dy*k,-1.35,1.35)}});
const end=e=>{ptr.delete(e.pointerId);pinch=0;if(e.pointerId===joy.id){joy.id=null;joy.x=joy.y=0;knob.style.transform=''}};
cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);cv.addEventListener('lostpointercapture',end);
addEventListener('gesturestart',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{e.preventDefault();if(nav.mode==='view')nav.zoom=clamp(nav.zoom-e.deltaY*.01,-8,26)},{passive:false});
addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;const m={1:'view',2:'walk',3:'third',4:'fly',5:'tour'}[k];if(m)setMode(m);else if(/^(w|a|s|d|arrow.*)$/.test(k)&&(nav.mode==='view'||nav.mode==='tour')&&!/SELECT/.test(e.target.tagName))setMode('walk');if(k==='r')setMode('view');if(k==='m')snd();if(k.startsWith('arrow'))e.preventDefault()});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
document.addEventListener('dblclick',e=>e.preventDefault(),{passive:false});
const snd=()=>{$('#snd').textContent=audio.toggle()?'♪ 音あり':'♪ 音なし'};
$('#snd').textContent=audio.on?'♪ 音あり':'♪ 音なし';$('#snd').onclick=snd;
$('#hint').textContent='画面をなぞると視点が回る・左下の丸で歩く';
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{audio.start();setMode(b.dataset.m)});
$('#tm').onchange=e=>{env.time=e.target.value};$('#wx').onchange=e=>{env.weather=e.target.value};
$('#hide').onclick=()=>document.body.classList.toggle('clean');

/* ── size & loop ── */
let scale=1;
function resize(){const w=innerWidth,h=innerHeight,pr=Math.min(devicePixelRatio||1,Math.sqrt(Q.px/(w*h)))*scale;renderer.setPixelRatio(pr);renderer.setSize(w,h);camera.aspect=w/h;const s=renderer.getDrawingBufferSize(new T.Vector2());post.size(s.x,s.y);ar.size(s.y)}
addEventListener('resize',resize);resize();
const vcam=new T.PerspectiveCamera();let refTick=0;
function render(dt){
  U.time.value+=dt;applyEnv(dt);const walking=frame(dt);
  dr.update(U.time.value);mg.update(U.time.value,env.cur.n);
  sky.position.set(0,0,0);
  const boat=arch.userData.boat;boat.position.y=WY-.1+Math.sin(U.time.value*1.1)*.012;boat.rotation.z=Math.sin(U.time.value*.8)*.012;
  if(env.dirty>0){renderer.shadowMap.needsUpdate=true;env.dirty--}
  clip.constant=1e5;renderer.setRenderTarget(post.main);renderer.render(scene,camera);
  // mirrored view for the water
  if(camera.position.y>WY&&camera.position.y<60&&(nav.blend<1||(refTick++&1)===0)){ // the mirror is refreshed every other frame
    const f=V3(0,0,-1).applyQuaternion(camera.quaternion),up=V3(0,1,0).applyQuaternion(camera.quaternion);f.y*=-1;up.y*=-1;
    vcam.position.copy(camera.position);vcam.position.y=2*WY-camera.position.y;vcam.up.copy(up);vcam.lookAt(vcam.position.clone().add(f));vcam.updateMatrixWorld();
    vcam.projectionMatrix.copy(camera.projectionMatrix);vcam.projectionMatrix.elements[9]*=-1;vcam.projectionMatrixInverse.copy(vcam.projectionMatrix).invert();
    clip.constant=-WY+.01;renderer.setRenderTarget(post.ref);renderer.render(scene,vcam);clip.constant=1e5;
    post.compM.uniforms.refM.value.multiplyMatrices(vcam.projectionMatrix,vcam.matrixWorldInverse)}
  post.render(camera,sun);
  audio.update(camera.position,env.cur.n,env.cur,walking,dt)}
let last=performance.now(),acc=0,cnt=0,fade=0,paused=false;
function loop(now){
  if(paused)return;requestAnimationFrame(loop);const dt=Math.min(.05,Math.max(0,(now-last)/1000));const raw=(now-last)/1000;last=now;
  if(document.hidden)return;fade=Math.min(1,fade+dt*.8);post.fin.uniforms.fade.value=fade;render(dt);
  // adaptive resolution
  if(raw<.5){acc+=raw;cnt++}if(cnt>=90){const a=acc/cnt;acc=cnt=0;if(a>.036&&scale>.55){scale*=.86;resize()}else if(a<.018&&scale<1){scale=Math.min(1,scale*1.1);resize()}}}
await step(94,'光を焼き付けています');
render(0.016);
await step(100,'');
document.body.classList.add('ready');
$('#enter').onclick=()=>{audio.start();$('#title').classList.add('gone')};
if(DEV){window.__dev={env,nav,camera,renderer,setMode,TOUR,move,joy,audio,dr,scene,parts:{veg:veg.group,arch,ground,lm:lm.group,mg:mg.group},
  still(o={}){paused=true;if(o.clean)document.body.classList.add('clean');if(o.mode)setMode(o.mode);if(o.tour!=null)nav.tour=o.tour;if(o.time)env.time=o.time;if(o.weather)env.weather=o.weather;Object.assign(nav,o.nav||{});nav.blend=1;env.cur=snap();env.dirty=2;if(o.weather)U.snow.value=WEATHER[o.weather].snow>.2?.9:0;post.fin.uniforms.fade.value=1;$('#title').classList.add('gone');for(let i=0;i<3;i++){nav.shift=nav.mode==='view'?1:0;render(.001)}return renderer.info.render}}}
else requestAnimationFrame(loop);
