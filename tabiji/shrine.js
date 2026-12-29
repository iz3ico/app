/* 霧の参道：社の脇の岩の口が洞窟へ。参道の入口を戻ると野営地へ */
const MOUTH={x:-5.1,z:2.7};
const toCave=tabiExit(MOUTH.x,MOUTH.z,1.0,'cave'),toCamp=tabiExit(0,48,.7,'camp');
function buildMouth(){const g=new THREE.Group();
 // 岩は参道の大石と同じ形と模様を使う。口は東（境内側）を向く
 const bag=new Bag(),at=V(MOUTH.x-.45,baseY(MOUTH.z),MOUTH.z);  
 const rock=(x,y,z,r,seed)=>bag.add(rockGeo(seed,isTouch?22:32,{cuts:9,rg:.09}),MT(at.x+x,at.y+y,at.z+z,0,seed,0,r),STD);
 for(const s of[-1,1]){rock(-.1,.35,s*1.35,.75,41+s);rock(-.2,1.15,s*1.25,.65,51+s);rock(-.35,1.9,s*.9,.6,61+s)}
 rock(-.35,2.4,0,.75,71);rock(-1.9,1,0,1.3,72);rock(-.9,.4,-1.4,.85,73);rock(-.9,.4,1.4,.85,74);
 {const o=new THREE.Mesh(bag.geo(),MATS.rock);o.castShadow=o.receiveShadow=true;scene.add(o)}
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const glow=new THREE.Mesh(new THREE.CircleGeometry(1,28),new THREE.MeshBasicMaterial({color:new THREE.Color(.03,.16,.6)}));glow.rotation.y=Math.PI/2;glow.scale.set(.85,1.55,1);glow.position.set(.06,.55,0);g.add(glow);
 const cm=new THREE.MeshBasicMaterial({color:new THREE.Color(.1,.5,1.2)});
 for(const[x,z,h]of[[.35,.85,.55],[.5,.68,.3],[.4,-.9,.7],[.55,-.72,.35]]){const c=new THREE.Mesh(new THREE.ConeGeometry(.09,h,6),cm);c.position.set(x,h/2,z);c.rotation.z=(rnd()-.5)*.5;g.add(c)}
 const l=new THREE.PointLight(0x3a9bff,4,6,2);l.position.set(.9,1.2,0);g.add(l);
 g.position.set(MOUTH.x-.45,baseY(MOUTH.z),MOUTH.z);scene.add(g);
 for(const s of[-1,1])COL.push({x:MOUTH.x-.4,z:MOUTH.z+s*1.35,r:.55})}
const walk0=camStep;
camStep=function(dt){walk0(dt);if(inGame&&!over){toCave(P.x,P.z);toCamp(P.x,P.z)}};
window.tabiEnter=()=>{buildMouth();sun.shadow.needsUpdate=true;document.querySelector('#go').click();
  if(TABI.from==='cave'){P.x=MOUTH.x+2.2;P.z=MOUTH.z;P.yaw=G.yaw=-Math.PI/2;P.pitch=G.pitch=.05;P.gy=baseY(P.z)}
  tabiHint.textContent='参道をのぼる・社の手前、左に青く光る岩の口'};
window.tabiDebug={P,G,MOUTH,step:d=>camStep(d),look:(x,z,y)=>{P.x=x;P.z=z;P.yaw=G.yaw=y;P.pitch=G.pitch=0;P.gy=baseY(z)}};
