/* 野営地：眺めるだけの場所を、歩ける場所にする。北の鳥居が参道への出口 */
const GATE={x:0,z:-11.2};
const walk={x:.3,z:8.4},joy={x:0,y:0},held=new Set();
const exitTo=tabiExit(GATE.x,GATE.z,1.15,'shrine');
{const g=new THREE.Group(),red=new THREE.MeshStandardMaterial({color:0x8a2a1c,roughness:.8,emissive:0x2a0904}),dark=new THREE.MeshStandardMaterial({color:0x17100d,roughness:.9});
 const add=(geo,m,x,y,z=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o};
 for(const s of[-1,1]){add(new THREE.CylinderGeometry(.14,.18,3.2,14),red,s*1.35,1.6);add(new THREE.CylinderGeometry(.24,.26,.28,14),dark,s*1.35,.14);
   add(new THREE.SphereGeometry(.13,12,8),new THREE.MeshBasicMaterial({color:new THREE.Color(5,2.3,.7)}),s*1.35,2.05,.24);
   const l=new THREE.PointLight(0xff8a35,9,7,2);l.position.set(s*1.2,2,.5);g.add(l);COL.push({k:'c',x:GATE.x+s*1.35,z:GATE.z,r:.22,y1:H(GATE.x+s*1.35,GATE.z)+3.2})}
 add(new THREE.BoxGeometry(3.3,.17,.17),red,0,2.55);add(new THREE.BoxGeometry(3.7,.2,.24),red,0,3.1);add(new THREE.BoxGeometry(4,.13,.32),dark,0,3.27);add(new THREE.BoxGeometry(.16,.4,.12),red,0,2.82);
 g.position.set(GATE.x,H(GATE.x,GATE.z),GATE.z);scene.add(g)}
const orbit=camStep;
camStep=function(dt){
  if(!cam.on){orbit(dt);return}
  const c=cam,g=c.g,k=1-Math.exp(-dt*7);c.yaw+=(g.yaw-c.yaw)*k;c.pitch+=(g.pitch-c.pitch)*k;
  let f=(held.has('w')||held.has('arrowup')?1:0)-(held.has('s')||held.has('arrowdown')?1:0)-joy.y,s=(held.has('d')||held.has('arrowright')?1:0)-(held.has('a')||held.has('arrowleft')?1:0)+joy.x;
  const n=Math.max(1,Math.hypot(f,s)),v=2.4*dt/n;
  const p=V(walk.x+(-Math.sin(c.yaw)*f+Math.cos(c.yaw)*s)*v,0,walk.z+(-Math.cos(c.yaw)*f-Math.sin(c.yaw)*s)*v);
  p.y=H(p.x,p.z)+.9;collide(p,.28);walk.x=p.x;walk.z=p.z;
  camera.position.set(walk.x,H(walk.x,walk.z)+1.55,walk.z);
  camera.lookAt(walk.x-Math.sin(c.yaw)*Math.cos(c.pitch),camera.position.y-Math.sin(c.pitch),walk.z-Math.cos(c.yaw)*Math.cos(c.pitch));
  U.cut.value=0;exitTo(walk.x,walk.z)};
addEventListener('keydown',e=>{held.add(e.key.toLowerCase());if(e.key.startsWith('Arrow'))e.preventDefault()});
addEventListener('keyup',e=>held.delete(e.key.toLowerCase()));addEventListener('blur',()=>held.clear());
{const pad=document.createElement('div'),knob=document.createElement('i');
 pad.style.cssText='position:fixed;left:18px;bottom:calc(72px + env(safe-area-inset-bottom,0px));width:108px;height:108px;border-radius:50%;border:1px solid rgba(234,223,202,.45);background:rgba(8,8,14,.25);touch-action:none;z-index:3';
 knob.style.cssText='position:absolute;left:32px;top:32px;width:44px;height:44px;border-radius:50%;background:rgba(234,223,202,.35)';
 pad.appendChild(knob);document.body.appendChild(pad);let id=null;
 const set=(x,y)=>{joy.x=x;joy.y=y;knob.style.transform=`translate(${x*30}px,${y*30}px)`};
 const at=e=>{const r=pad.getBoundingClientRect();let x=(e.clientX-r.left-54)/34,y=(e.clientY-r.top-54)/34;const L=Math.max(1,Math.hypot(x,y));set(x/L,y/L)};
 pad.addEventListener('pointerdown',e=>{id=e.pointerId;pad.setPointerCapture(id);at(e)});pad.addEventListener('pointermove',e=>{if(e.pointerId===id)at(e)});
 for(const n of['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(n,()=>{id=null;set(0,0)})}
{const s=document.createElement('style');s.textContent='#help,#bR{display:none!important}';document.head.appendChild(s)}
window.tabiEnter=()=>{enter();cam.g.yaw=cam.yaw=0;cam.g.pitch=cam.pitch=.04;
  if(TABI.from==='shrine'){walk.x=GATE.x;walk.z=GATE.z+2.4;cam.g.yaw=cam.yaw=Math.PI}
  tabiHint.textContent='左下の丸（W A S D）で歩く・焚き火の奥の鳥居へ'};
window.tabiDebug={walk,cam,GATE,step:d=>camStep(d)};
