/* 結晶の洞窟：入口の背後にともる灯りが、社への戻り道 */
const LAMP={x:0,z:256};
const toShrine=tabiExit(LAMP.x,LAMP.z,1.4,'shrine');
let ring=null;
const walk0=control;
control=function(dt){walk0(dt);toShrine(P.x,P.z)};
window.tabiEnter=()=>{
  const y=F(LAMP.x,LAMP.z);
  ring=new THREE.Mesh(new THREE.TorusGeometry(1.25,.07,10,48),new THREE.MeshBasicMaterial({color:new THREE.Color(5,2.4,.8)}));
  ring.position.set(LAMP.x,y+1.3,LAMP.z);scene.add(ring);
  document.querySelector('#go').click();
  tabiHint.textContent='奥へ進む・背後の橙の灯りで社へ戻る'};
window.tabiDebug={P,LAMP,step:d=>control(d)};
