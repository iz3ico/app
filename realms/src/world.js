import * as T from 'three';
import {V3,RNG,TAU,clamp,lerp,sstep,mat,mesh,inst,U,GLSL_NOISE} from './lib.js';
import {H,streamD,WY} from './land.js';
import {DRB,drGeo} from './dragon_geo.js';
import {dotTex} from './tex.js';

/* ── dragons: skinned, wing beat + body wave ── */
export function dragons(){
  const g=new T.Group(),list=[];const geo=drGeo(false);
  const kind=geo.attributes.kind,col=new Float32Array(kind.count*3);
  const pal=[[.055,.07,.045],[.2,.1,.06],[.25,.22,.17],[.6,.35,.05],[.055,.07,.045]];
  for(let i=0;i<kind.count;i++){const c=pal[kind.getX(i)|0]||pal[0];const n=.75+Math.random()*.5;col.set([c[0]*n,c[1]*n,c[2]*n],i*3)}
  geo.setAttribute('color',new T.BufferAttribute(col,3));
  for(const[k,cfg]of[[0,{r:190,y:78,sp:.045,ph:-1.75,cx:30,cz:-150,s:.9}],[1,{r:300,y:135,sp:-.028,ph:2,cx:-60,cz:-200,s:1.1}],[2,{r:150,y:120,sp:.035,ph:.6,cx:-40,cz:60,s:.75}],[3,{r:80,y:60,sp:.07,ph:3.9,cx:5,cz:-95,s:.85}]]){
    const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.6,metalness:.1});
    const d=new T.SkinnedMesh(geo,m);const bones=DRB.map(()=>new T.Bone());DRB.forEach((b,i)=>{const pp=b.p<0?[0,0,0]:DRB[b.p].pos;bones[i].position.set(b.pos[0]-pp[0],b.pos[1]-pp[1],b.pos[2]-pp[2]);(b.p<0?d:bones[b.p]).add(bones[i])});
    d.updateMatrixWorld(true);d.bind(new T.Skeleton(bones));d.frustumCulled=false;d.scale.setScalar(cfg.s);g.add(d);list.push({d,bones,...cfg,k})}
  const I=DRB.idx;
  return{group:g,list,update(t){for(const a of list){const th=a.ph+t*a.sp,dir=Math.sign(a.sp);
    a.d.position.set(a.cx+Math.cos(th)*a.r,a.y+Math.sin(t*.23+a.k*2)*9,a.cz+Math.sin(th)*a.r);
    a.d.rotation.set(Math.cos(t*.23+a.k*2)*-.08,Math.atan2(-Math.sin(th)*dir,Math.cos(th)*dir),-.22*dir,'YXZ');
    const glide=sstep(.1,.5,Math.sin(t*.31+a.k*1.7)),f=t*2.6+a.k,amp=1-glide*.85;const b=a.bones;
    for(const s of[1,-1]){b[I['sh'+s]].rotation.z=s*(Math.sin(f)*.55*amp+.05);b[I['el'+s]].rotation.z=s*Math.sin(f-.8)*.38*amp;b[I['wr'+s]].rotation.z=s*Math.sin(f-1.5)*.4*amp}
    for(let i=0;i<14;i++)b[I['t'+i]].rotation.set(Math.sin(f-i*.45-1)*.03*amp,Math.sin(t*1.1-i*.4)*.035,0);
    for(let i=0;i<6;i++)b[I['n'+i]].rotation.x=-Math.sin(f-.4-i*.2)*.025*amp}}}}

/* ── magic ── */
export function magic(tex){
  const g=new T.Group(),R=RNG(33);const uvs=geo=>{const u=geo.attributes.uv,p=geo.attributes.position,n=geo.attributes.normal;for(let i=0;i<u.count;i++){const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));const[x,y,z]=[p.getX(i),p.getY(i),p.getZ(i)];const c=ay>ax&&ay>az?[x,z]:ax>az?[z,y]:[x,y];u.setXY(i,c[0]*.55,c[1]*.55)}return geo};
  const cry=new T.MeshStandardMaterial({color:0x6fd8e8,emissive:0x2aa6c8,emissiveIntensity:.5,roughness:.12,metalness:.2,transparent:true,opacity:.92});
  const shard=(()=>{const gg=new T.CylinderGeometry(0,.5,1,6,1);gg.translate(0,.5,0);const b=new T.CylinderGeometry(.5,.36,1.6,6,1,true);b.translate(0,-.8,0);const p=[gg,b].map(x=>x.toNonIndexed());const pos=[];for(const x of p)pos.push(...x.attributes.position.array);const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(pos,3));o.computeVertexNormals();return o})();
  const cluster=(x,z,s)=>{const l=[];for(let i=0;i<7;i++){const a=R()*TAU,r=i?R.r(.1,.45)*s:0;l.push({p:V3(x+Math.cos(a)*r,H(x,z)+.1*s,z+Math.sin(a)*r),rx:Math.sin(a)*r*.9,rz:-Math.cos(a)*r*.9,sx:s*(i?.12:.2),sy:s*(i?R.r(.18,.35):.5),sz:s*(i?.12:.2)})}g.add(inst(shard,cry,l))};
  cluster(-12.5,-3,1.4);{const l=[];for(let i=0;i<34;i++){const a=R()*TAU,r=Math.sqrt(R())*62,s=R.r(2,6)*(i<5?2.2:1);l.push({p:V3(262+Math.cos(a)*r,H(260,20)+2,18+Math.sin(a)*r),rx:R.s(.35),rz:R.s(.35),sx:s,sy:s*R.r(1.4,2.6),sz:s})}g.add(inst(shard,cry,l,{cast:false}))}cluster(-10,27,.55);cluster(9.5,24,.45);cluster(-15,-6,1);
  /* the old altar in the glade */
  const stone=mat({map:tex.rock_c,normalMap:tex.rock_n,color:0xffffff,moss:.1,roughness:.95,key:'alt'});stone.color.setRGB(1.7,1.8,2.05);
  const ax=-11.5,az=-4.5,ay=H(ax,az);
  for(const[r,h,y]of[[2.2,.3,0],[1.6,.3,.28],[.7,.7,.7]]){const m=mesh(uvs(new T.CylinderGeometry(r,r*1.06,h,24)),stone);m.position.set(ax,ay+y,az);g.add(m)}
  for(let i=0;i<7;i++){const a=i/7*TAU,h=R.r(1.6,2.8);const m=mesh(uvs(new T.BoxGeometry(.5,h,.34,2,6,2)),stone);const p=m.geometry.attributes.position;for(let k=0;k<p.count;k++)p.setXYZ(k,p.getX(k)*(1-(p.getY(k)/h+.5)*.3)+R.s(.03),p.getY(k)+R.s(.03),p.getZ(k)+R.s(.03));m.geometry.computeVertexNormals();m.position.set(ax+Math.cos(a)*3.1,ay+h/2-.2,az+Math.sin(a)*3.1);m.rotation.set(R.s(.08),-a+1.57,R.s(.08));g.add(m)}
  const rune=new T.Mesh(new T.RingGeometry(.3,.56,48,1),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:U.time,night:U.night},
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float time,night;varying vec2 p;void main(){float a=atan(p.y,p.x),r=length(p);float s=step(.55,fract(a*3.82+floor(r*14.)*.37))*step(.2,fract(r*14.))+smoothstep(.015,0.,abs(r-.54))+smoothstep(.015,0.,abs(r-.32));gl_FragColor=vec4(vec3(.3,.9,1.)*s*(.35+night*1.6)*(.75+.25*sin(time*1.3+a*2.)),1.);}'}));
  rune.rotation.x=-Math.PI/2;rune.position.set(ax,ay+1.06,az);g.add(rune);
  /* floating isles over the far north-east */
  const isles=[];for(let i=0;i<7;i++){const s=R.r(4,13);const gg=new T.IcosahedronGeometry(1,3);const p=gg.attributes.position;for(let k=0;k<p.count;k++){const v=V3().fromBufferAttribute(p,k);const n=1+(Math.sin(v.x*4.1+i)*Math.sin(v.y*5.3)*Math.sin(v.z*4.7))*.35;v.multiplyScalar(n);if(v.y>.25)v.y=.25+(v.y-.25)*.2;else v.y*=1.6;p.setXYZ(k,v.x,v.y,v.z)}gg.computeVertexNormals();
    const m=mesh(gg,stone,{cast:false});m.scale.setScalar(s);m.position.set(170+R.s(70),95+R.s(35),-230+R.s(60));g.add(m);isles.push({m,y:m.position.y,ph:R()*TAU})}
  return{group:g,cry,update(t,night){cry.emissiveIntensity=.35+night*1.6+Math.sin(t*1.7)*.08;for(const i of isles)i.m.position.y=i.y+Math.sin(t*.25+i.ph)*2.5}}}

/* ── the other five regions, seen on the horizon ── */
export function landmarks(tex){
  const g=new T.Group(),R=RNG(44);
  const rep=(t,n)=>{const c=t.clone();c.wrapS=c.wrapT=T.RepeatWrapping;c.repeat.set(n,n);c.needsUpdate=true;return c};
  const wall=mat({map:rep(tex.brick_c,4),color:0xffffff,roughness:.95,key:'cw'}),dark=mat({map:rep(tex.rock_c,3),color:0x9a9088,key:'cd'}),
    roofB=mat({color:0x34465e,roughness:.7,key:'rb'}),roofR=mat({color:0x7a3a28,roughness:.7,key:'rr'}),win=new T.MeshStandardMaterial({color:0x14161c,emissive:0xffb050,emissiveIntensity:0}),
    ice=mat({color:0xbcd6ea,roughness:.18,metalness:.1,key:'ice'}),crag=mat({map:rep(tex.rock_c,8),normalMap:rep(tex.rock_n,8),color:0x9a9498,moss:.3,key:'crag'});
  wall.color.setRGB(1.9,2.0,2.2);
  const add=(geo,m,x,y,z,p=g,ry=0)=>{const o=mesh(geo,m,{cast:false});o.position.set(x,y,z);o.rotation.y=ry;p.add(o);return o};
  const tower=(p,x,z,r,h,roof,y=0)=>{add(new T.CylinderGeometry(r,r*1.1,h,16),wall,x,y+h/2,z,p);add(new T.CylinderGeometry(r*1.22,r*1.05,h*.07,16),wall,x,y+h,z,p);add(new T.ConeGeometry(r*1.4,r*3.2,16),roof,x,y+h*1.035+r*1.6,z,p);
    for(let i=0;i<9;i++){const a=i*2.4,yy=y+h*(.3+.65*(i/9));add(new T.BoxGeometry(r*.18,r*.55,r*.12),win,x+Math.sin(a)*r*1.02,yy,z+Math.cos(a)*r*1.02,p,a)}};
  const castle=(x,y,z,s,roof,ry=0)=>{const p=new T.Group();p.position.set(x,y,z);p.scale.setScalar(s);p.rotation.y=ry;g.add(p);
    add(new T.BoxGeometry(20,18,16),wall,0,9,0,p);add(new T.ConeGeometry(13,10,4),roof,0,23,0,p,Math.PI/4);tower(p,-11,-7,3,30,roof);tower(p,11,-7,3.4,36,roof);tower(p,-10,8,2.6,24,roof);tower(p,10,8,2.6,26,roof);tower(p,0,-3,2.4,44,roof);
    for(const[ax,az,w,ry2]of[[0,24,52,0],[0,-24,52,0],[26,0,48,1.571],[-26,0,48,1.571]]){add(new T.BoxGeometry(w,8,2.4),wall,ax,4,az,p,ry2);for(let k=-w/2+1.5;k<w/2;k+=3.2)add(new T.BoxGeometry(1.4,1.6,2.6),wall,ax+(ry2?0:k),8.7,az+(ry2?k:0),p,ry2)}
    for(const[ax,az]of[[26,24],[-26,24],[26,-24],[-26,-24]])tower(p,ax,az,3,13,roof);
    for(let i=0;i<60;i++)add(new T.BoxGeometry(.8,1.6,.3),win,R.s(9),R.r(4,16),8.1,p)};
  const peak=(x,z,r,h,m=crag)=>{const gg=new T.ConeGeometry(r,h,40,24);const p=gg.attributes.position;for(let k=0;k<p.count;k++){const v=V3().fromBufferAttribute(p,k);const t=v.y/h+.5;const a=Math.atan2(v.z,v.x);const n=1+(Math.sin(a*5+v.y*.05)*.18+Math.sin(a*11-v.y*.13)*.1+Math.sin(a*23+v.y*.3)*.05)*(1-t*.6);v.x*=n*(1-.25*Math.sin(t*3.14));v.z*=n*(1-.25*Math.sin(t*3.14));p.setXYZ(k,v.x,v.y,v.z)}gg.computeVertexNormals();return add(gg,m,x,h/2-6,z)};
  /* Royal Kingdom (south) */        castle(-40,H(-40,330)-2,330,1.5,roofB,Math.PI);
  /* Sky Citadel (north-east) */     peak(150,-380,110,170);peak(230,-340,70,115);peak(80,-420,80,120);castle(150,150,-380,.9,roofB,.4);
  /* Frozen North */                 castle(-190,H(-190,-330)-1,-330,.8,roofB,.6);for(let i=0;i<14;i++){const x=-230+R.s(60),z=-300+R.s(50);add(new T.ConeGeometry(R.r(2,6),R.r(8,30),6),ice,x,H(x,z)+6,z)}
  /* Forgotten Empire (west) */      {const cx=-270,cz=20,y=H(cx,cz);for(let i=0;i<40;i++){const x=cx+(i%8)*9-32,z=cz+(i/8|0)*14-28,h=R()<.4?R.r(5,12):22;add(new T.CylinderGeometry(1.5,1.8,h,12),wall,x,H(x,z)+h/2-1,z);if(h>20){add(new T.BoxGeometry(4.6,1.6,4.6),wall,x,H(x,z)+h-.5,z);if(i%8<7&&R()<.6)add(new T.BoxGeometry(9.4,2.2,3),dark,x+4.5,H(x,z)+h+1.3,z)}}
      for(let k=0;k<4;k++)add(new T.BoxGeometry(50-k*10,5,40-k*8),dark,cx-55,y+2+k*5,cz)}
  /* Crystal Lake (east) */          {const water=new T.MeshStandardMaterial({color:0x3fa8c0,emissive:0x0d3a50,roughness:.08,metalness:.25});const y=H(260,20)+1.5;const l=add(new T.CircleGeometry(80,64),water,260,y,20);l.rotation.x=-Math.PI/2;
      for(let k=0;k<5;k++){add(new T.TorusGeometry(7,1.4,8,24,Math.PI),wall,215+k*14,y-.5,45,g,0)}add(new T.BoxGeometry(76,1.6,5),wall,243,y+7.6,45);
      const fall=new T.Mesh(new T.PlaneGeometry(9,42,1,16),new T.ShaderMaterial({transparent:true,side:T.DoubleSide,uniforms:{time:U.time},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'uniform float time;varying vec2 u;'+GLSL_NOISE+'void main(){float n=vn(vec2(u.x*22.,u.y*7.+time*3.))*.6+vn(vec2(u.x*50.,u.y*19.+time*6.))*.4;float a=smoothstep(.25,.75,n)*smoothstep(0.,.2,u.x)*smoothstep(1.,.8,u.x);gl_FragColor=vec4(vec3(.75,.85,.9),a*.85);}'}));
      fall.position.set(330,y+20,0);fall.rotation.y=-Math.PI/2;g.add(fall);peak(385,0,55,70)}
  return{group:g,win}}

/* ── air: pollen motes, fireflies, rain, snow ── */
export function air(q){
  const g=new T.Group(),R=RNG(55);const dot=dotTex();
  const pts=(n,fn,o)=>{const p=new Float32Array(n*3);for(let i=0;i<n;i++)p.set(fn(),i*3);const gg=new T.BufferGeometry();gg.setAttribute('position',new T.BufferAttribute(p,3));
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:o.add?T.AdditiveBlending:T.NormalBlending,uniforms:{time:U.time,map:{value:dot},col:{value:new T.Color(...o.col)},op:{value:1},size:{value:o.size},H:{value:900},blink:{value:o.blink||0}},
      vertexShader:`uniform float time,size,H,blink;varying float a;void main(){vec3 p=position;float k=position.x*13.1+position.z*7.7;p+=vec3(sin(time*.23+k),sin(time*.31+k*1.7)*.6,cos(time*.19+k*.6))*${(o.drift??.8).toFixed(2)};
        ${o.fall?`p.y=mod(position.y-time*${o.fall.toFixed(2)},18.)-1.;p.x=cameraPosition.x+mod(p.x+time*.4-cameraPosition.x,40.)-20.;p.z=cameraPosition.z+mod(p.z-cameraPosition.z,40.)-20.;`:''}
        vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(size*H*.5*projectionMatrix[1][1]/-v.z,0.,40.);a=1.-blink*(.5+.5*sin(time*2.1+k*3.));a*=smoothstep(2.,6.,-v.z);}`,
      fragmentShader:'uniform sampler2D map;uniform vec3 col;uniform float op;varying float a;void main(){float k=texture2D(map,gl_PointCoord).a*a*op;gl_FragColor=vec4(col,k);}'});
    const x=new T.Points(gg,m);x.frustumCulled=false;g.add(x);return x};
  const motes=pts(q.motes,()=>[R.s(10),R.r(0,13),R.r(-5,38)],{add:true,col:[.9,.75,.45],size:.035,drift:.9});
  const flies=pts(160,()=>{const x=R.s(14),z=R.r(-8,36);return[x,H(x,z)+R.r(.3,2.2),z]},{add:true,col:[2.2,2.6,.8],size:.11,blink:1,drift:.7});
  const snow=pts(q.snow,()=>[R.s(20),R.r(0,18),R.s(20)],{col:[.92,.95,1],size:.06,fall:1.3,drift:.45});
  const rg=new T.BufferGeometry();{const p=new Float32Array(q.rain*6),e=new Float32Array(q.rain*2);for(let i=0;i<q.rain;i++){const x=R.s(18),y=R.r(0,16),z=R.s(18);p.set([x,y,z,x,y,z],i*6);e.set([0,1],i*2)}rg.setAttribute('position',new T.BufferAttribute(p,3));rg.setAttribute('end',new T.BufferAttribute(e,1))}
  const rm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:U.time,op:{value:0},wind:U.wind},vertexShader:'attribute float end;uniform float time,wind;varying float a;void main(){vec3 p=position;p.y=mod(position.y-time*13.,16.)-2.;p.x=cameraPosition.x+mod(p.x-cameraPosition.x+18.,36.)-18.;p.z=cameraPosition.z+mod(p.z-cameraPosition.z+18.,36.)-18.;p.y+=end*.42;p.x-=end*.035*wind;vec4 v=viewMatrix*vec4(p,1.);a=end*smoothstep(1.,4.,-v.z);gl_Position=projectionMatrix*v;}',
    fragmentShader:'uniform float op;varying float a;void main(){gl_FragColor=vec4(.55,.63,.76,a*op*.34);}'});
  const rain=new T.LineSegments(rg,rm);rain.frustumCulled=false;g.add(rain);
  return{group:g,set(o){motes.material.uniforms.op.value=o.motes;flies.material.uniforms.op.value=o.flies;flies.visible=o.flies>.01;snow.material.uniforms.op.value=o.snow;snow.visible=o.snow>.01;rm.uniforms.op.value=o.rain;rain.visible=o.rain>.01},size(h){for(const p of[motes,flies,snow])p.material.uniforms.H.value=h}}}
