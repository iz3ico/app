/* ---------- the viewpoint: walk round the tower, rise, and lean in ----------
   The camera stays level (verticals stay vertical) on a circle about the tower; height and
   close-ups are made by shifting and narrowing the lens. All zero = the painted view. */
const HOME={yaw:0,lift:0,zoom:1,px:0,py:0};
const CAM={...HOME},GOAL={...HOME};
let spin=0;
const wrapA=a=>atan2(sin(a),cos(a));
function eyePose(){const y=CAM.yaw,c=cos(y),s=sin(y),x=AX-AX*c-AZ*s,z=AZ+AX*s-AZ*c;const turned=sstep(0,1.2,abs(wrapA(y)));
  let g=0;for(const[dx,dz]of[[0,0],[5,0],[-5,0],[0,5],[0,-5]])g+=max(0,H(x+dx,z+dz))/5;
  const base=HC+7*turned+CAM.lift,h=turned>0?mix(base,max(base,g+3.4),sstep(0,.25,abs(wrapA(y)))):base;return[x,max(1.7,h),z]}
/* painting-space rectangle for the current pose */
function viewRect(A){const[u0,v0,w,h]=frameRect(A),ey=camera.position.y,z=CAM.zoom;
  const cu=u0+w/2+CAM.px,cv=v0+h/2+F0*(ey-HC)/64+CAM.py;return[cu-w/z/2,cv-h/z/2,w/z,h/z]}
function applyPose(){const[x,y,z]=eyePose();camera.position.set(x,y,z);camera.rotation.set(0,CAM.yaw,0);camera.updateMatrixWorld();
  const a=abs(wrapA(CAM.yaw));VF.uEye.value.set(x,z);VF.uOn.value=max(sstep(.02,.2,a),sstep(2,9,CAM.lift));
  VF.uFrame.value=(1-sstep(.19,.21,a))*(1-sstep(3.9,4.1,abs(CAM.lift)))*(1-sstep(2.1,2.14,CAM.zoom));
  fill.intensity=2.1*sstep(.35,2.3,a);mComp.uniforms.uGlow.value=1-.7*sstep(.3,1.3,a)}
function limit(o){o.zoom=clamp(o.zoom,1,5);o.lift=clamp(o.lift,-2.2,32);
  const[,,w,h]=frameRect(canvas.clientWidth/canvas.clientHeight),k=max(0,1-1/o.zoom);
  o.px=clamp(o.px,-w*.5*k,w*.5*k);o.py=clamp(o.py,-h*.5*k-900*k,h*.5*k+300*k)}
/* returns true while the view is still travelling */
function stepView(dt){if(spin){GOAL.yaw+=spin*dt;spin*=exp(-dt*3.2);if(abs(spin)<.02)spin=0}
  let moving=false;const k=min(1,dt*13);
  for(const n in HOME){const d=GOAL[n]-CAM[n],eps=n==='px'||n==='py'?.4:.0006;if(abs(d)>eps){CAM[n]+=d*k;moving=true}else if(d){CAM[n]=GOAL[n];moving=true}}
  return moving}
const away=()=>abs(wrapA(GOAL.yaw))>.04||abs(GOAL.lift)>.5||abs(GOAL.zoom-1)>.03||hypot(GOAL.px,GOAL.py)>8;
function goHome(){spin=0;const turns=Math.round(CAM.yaw/TAU)*TAU;Object.assign(GOAL,HOME,{yaw:turns})}
/* keep the painted point under (sx,sy) still while the lens narrows */
function zoomAt(f,sx,sy){const A=canvas.clientWidth/canvas.clientHeight,[,,w,h]=frameRect(A),z0=GOAL.zoom,z1=clamp(z0*f,1,5);
  if(z1===z0)return;GOAL.px+=(sx-.5)*w*(1/z0-1/z1);GOAL.py+=(sy-.5)*h*(1/z0-1/z1);GOAL.zoom=z1;if(z1<=1){GOAL.px=GOAL.py=0}limit(GOAL)}
/* one finger: across = walk round, up/down = rise (or slide along the tower when close) */
function dragBy(dx,dy){const cw=canvas.clientWidth,ch=canvas.clientHeight,[,,,h]=frameRect(cw/ch),close=sstep(1.05,1.9,GOAL.zoom);
  GOAL.yaw-=dx/cw*PI*(cw<ch?.9:1.3)/sqrt(GOAL.zoom);GOAL.lift+=dy/ch*44*(1-close);GOAL.py-=dy/ch*h/GOAL.zoom*close;limit(GOAL)}
function panBy(dx,dy){const cw=canvas.clientWidth,ch=canvas.clientHeight,[,,w,h]=frameRect(cw/ch);GOAL.px-=dx/cw*w/GOAL.zoom;GOAL.py-=dy/ch*h/GOAL.zoom;limit(GOAL)}
let touched=false;
function bindControls(){const P=new Map(),hint=document.querySelector('#hint'),home=document.querySelector('#home');
  let lastTap=0,moved=0,vx=0,vt=0;
  const used=()=>{touched=true;hint.classList.remove('on')};
  const mid=()=>{const[a,b]=[...P.values()];return[(a.x+b.x)/2,(a.y+b.y)/2,hypot(a.x-b.x,a.y-b.y)]};
  canvas.addEventListener('pointerdown',e=>{try{canvas.setPointerCapture(e.pointerId)}catch{}P.set(e.pointerId,{x:e.clientX,y:e.clientY,b:e.button});spin=0;vx=0;if(P.size===1){moved=0;canvas.classList.add('drag')}else moved=99});
  canvas.addEventListener('pointermove',e=>{const p=P.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(P.size===1){p.x=e.clientX;p.y=e.clientY;moved+=abs(dx)+abs(dy);if(moved<4)return;used();
      if(p.b===2||e.shiftKey)panBy(dx,dy);else{const y0=GOAL.yaw;dragBy(dx,dy);const now=performance.now(),dt=max(8,now-vt)/1000;vt=now;vx=mix(vx,(GOAL.yaw-y0)/dt,.5)}}
    else if(P.size===2){const[mx,my,d]=mid();p.x=e.clientX;p.y=e.clientY;const[nx,ny,nd]=mid(),r=canvas.getBoundingClientRect();used();
      if(d>10&&nd>10)zoomAt(nd/d,(nx-r.left)/r.width,(ny-r.top)/r.height);panBy(nx-mx,ny-my)}});
  const up=e=>{const p=P.get(e.pointerId);if(!p)return;P.delete(e.pointerId);if(P.size)return;canvas.classList.remove('drag');
    if(e.type==='pointerup'&&moved<8){const now=performance.now();if(now-lastTap<320){goHome();used();lastTap=0}else lastTap=now}
    else if(performance.now()-vt<90&&abs(vx)>.35)spin=clamp(vx,-3,3)};
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{e.preventDefault();const r=canvas.getBoundingClientRect();used();spin=0;zoomAt(exp(-clamp(e.deltaY*(e.deltaMode?30:1),-240,240)*(e.ctrlKey?.008:.0016)),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)},{passive:false});
  addEventListener('keydown',e=>{const k=e.key;if(k==='ArrowLeft')GOAL.yaw-=.16;else if(k==='ArrowRight')GOAL.yaw+=.16;else if(k==='ArrowUp')dragBy(0,canvas.clientHeight*.07);else if(k==='ArrowDown')dragBy(0,-canvas.clientHeight*.07);
    else if(k==='+'||k===';'||k==='=')zoomAt(1.2,.5,.5);else if(k==='-')zoomAt(1/1.2,.5,.5);else if(k==='r'||k==='R'||k==='0'||k==='Home')goHome();else return;e.preventDefault();used();limit(GOAL)});
  // iOS page zoom would fight the pinch
  for(const t of['gesturestart','gesturechange','dblclick'])document.addEventListener(t,e=>e.preventDefault(),{passive:false});
  home.addEventListener('click',()=>{goHome();used()});
  setTimeout(()=>{if(!touched)hint.classList.add('on')},1700);setTimeout(()=>hint.classList.remove('on'),8500)}
let homeShown=false;
function showHome(){const s=away()&&!document.querySelector('#hint.on');if(s!==homeShown){homeShown=s;document.querySelector('#home').classList.toggle('on',s)}}
