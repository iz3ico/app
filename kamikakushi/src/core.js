// 描画の芯: 組み立て、月の光と影、鏡の床、1コマの描画
import * as THREE from 'three';
import {Mesher} from './geo.js';
import {U,makeMats,LVGLSL} from './mats.js';
import {bakeLights} from './lightvol.js';
import {makeSky} from './sky.js';
import {Post} from './post.js';
import {makeAtlas,makeProps,Lamps} from './props.js';
import {buildTown} from './town.js';
import {buildShrine,buildVista,makeTerrain,groundAt,pathXw,pathHw} from './shrine.js';
import {buildFlora} from './flora.js';
import {buildLife} from './life.js';
const nap=()=>new Promise(r=>setTimeout(r,0));
export async function makeWorld(R,say=()=>{}){
 const W={scene:new THREE.Scene(),cam:new THREE.PerspectiveCamera(62,1,.06,1400),tm:{}},{scene,cam}=W;let t0=performance.now();const lap=k=>{const t=performance.now();W.tm[k]=Math.round(t-t0);t0=t;};
 R.outputColorSpace=THREE.LinearSRGBColorSpace;R.toneMapping=THREE.NoToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.autoClear=true;R.info.autoReset=false;
 const el=23.5*Math.PI/180,az=14*Math.PI/180;const md=new THREE.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));U.uMoonD.value.copy(md);W.md=md;
 await say(.05,'夜の空を張る');makeSky(R,scene,md);lap('sky');
 await say(.12,'木と瓦と石を焼く');const A=makeAtlas();const mats=makeMats(R,A.tex);W.mats=mats;lap('mats');
 const B=new Mesher(),K=makeProps(B,A),L=new Lamps(B);K.atlas=A;
 await say(.24,'百鬼商店街に暖簾をかける');buildTown(B,K,L,A);lap('town');
 await say(.42,'千の鳥居を立てる');buildShrine(B,K,L,A);lap('shrine');
 await say(.56,'山と森を起こす');makeTerrain(scene,mats);lap('terrain');W.petals=buildFlora(scene,B,K).petals;lap('flora');
 await say(.68,'組み上げる');W.tris=B.build(scene,mats);lap('build');
 const V=buildVista(scene,B,K,mats);scene.add(V);W.tris+=B.build(V,mats);W.vista=V;lap('vista');L.build(scene);
 // 床と水
 const floor=(x0,x1,z0,z1,y,m)=>{const g=new THREE.PlaneGeometry(x1-x0,z0-z1).rotateX(-Math.PI/2).translate((x0+x1)/2,y,(z0+z1)/2),p=g.attributes.position,uv=g.attributes.uv,c=new Uint8Array(p.count*4).fill(255);for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i),p.getZ(i));g.setAttribute('color',new THREE.BufferAttribute(c,4,true));const q=new THREE.Mesh(g,mats[m]);q.receiveShadow=true;q.userData.noMir=1;scene.add(q);};
 for(const f of[[-6.3,6.3,14,-41.3],[-22,22,-41.3,-43.6],[-22,22,-53.4,-63.2],[-7.4,7.4,-63.2,-84.6],[-13.7,13.7,-84.6,-106.3]])floor(...f,0,'pave');floor(-170,170,-42,-55,-1.25,'water');
 await say(.78,'提灯に火を入れる');await nap();W.lv=bakeLights(B.lights,B.solids,[-22,-2,-246,22,30,12],W.cell||.6);bakeLights(B.lights.map(l=>{const q=[...l];q[6]=Math.max(9,l[6]*1.4);return q;}),[],[-116,-6,-430,116,84,22],3,1);lap('lights');
 scene.traverse(o=>{if(o.isMesh){if(mats.pave===o.material||mats.water===o.material)o.userData.noMir=1;if(o.matrixAutoUpdate){o.updateMatrix();o.matrixAutoUpdate=false;}}});
 const moon=new THREE.DirectionalLight(0x8fa6ff,.62);moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);moon.shadow.bias=-.0006;moon.shadow.normalBias=.05;const S=36,sc=moon.shadow.camera;sc.left=sc.bottom=-S;sc.right=sc.top=S;sc.near=1;sc.far=190;scene.add(moon,moon.target);W.moon=moon;
 const hemi=new THREE.HemisphereLight(0x3c4690,0x1c1426,.55);scene.add(hemi);W.hemi=hemi;
 {const es=new THREE.Scene();const g=new THREE.SphereGeometry(50,32,16);es.add(new THREE.Mesh(g,new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{M:{value:md}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 d;uniform vec3 M;void main(){vec3 D=normalize(d);float y=D.y;vec3 c=mix(vec3(.05,.045,.14),vec3(.012,.018,.07),smoothstep(0.,.7,y));c+=vec3(1.6,1.25,1.)*pow(max(dot(D,M),0.),90.)*2.;float a=atan(D.x,D.z);c+=vec3(1.,.42,.13)*.55*exp(-pow((y-.10)*6.,2.))*(.35+.65*smoothstep(.2,.9,sin(a*9.)*.5+.5));c=mix(c,vec3(.07,.035,.02),smoothstep(0.,-.25,y));gl_FragColor=vec4(c,1.);}`})));
  const pm=new THREE.PMREMGenerator(R);scene.environment=pm.fromScene(es,0,.1,100).texture;pm.dispose();}
 const post=new Post(R);W.post=post;const mc=new THREE.PerspectiveCamera(),mrt=()=>W.mrt;
 W.size=(w,h,o={})=>{W.o=o;post.setSize(w,h,o.msaa??4,o.half??2);R.setSize(w,h,false);W.mrt?.dispose();const k=o.mir??.5;W.mrt=new THREE.WebGLRenderTarget(Math.max(4,w*k|0),Math.max(4,h*k|0),{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});U.uMir.value=W.mrt.texture;cam.aspect=w/h;cam.updateProjectionMatrix();W.w=w;W.h=h;};
 W.ground=groundAt(K);W.K=K;W.B=B;W.L=L;W.cols=B.cols;W.pathX=pathXw;W.pathH=pathHw;W.life=buildLife(W);
 // 雨
 {const n=1400,g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3));g.setIndex([0,1,2,0,2,3]);const a=new Float32Array(n*3);for(let i=0;i<n*3;i++)a[i]=Math.random();g.setAttribute('a',new THREE.InstancedBufferAttribute(a,3));g.instanceCount=n;const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{...U,uA:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,vertexShader:`attribute vec3 a;uniform float uT,uA;varying float k;varying vec3 w;void main(){vec3 B=vec3(18.,11.,18.);vec3 p=a*B;p.y-=uT*(9.5+3.*a.x);p.x+=uT*.8;p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition;vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);w=p+R*position.x*.009+vec3(-.045,.50,0.)*position.y;k=position.y*(1.-position.y)*4.*step(a.z,uA);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,fragmentShader:`varying float k;varying vec3 w;uniform float uInM,uMY;${LVGLSL}void main(){if(uInM>.5&&w.y<uMY)discard;gl_FragColor=vec4((lvC(w)*.30+vec3(.05,.06,.11))*k,1.);}`}));m.frustumCulled=false;m.visible=false;m.renderOrder=9;scene.add(m);W.rain=m;}let sx=1e9,sz=0;const v=new THREE.Vector3(),F=new THREE.Vector3(),UP=new THREE.Vector3();W.mirY=0;
 W.shadowAt=(x,y,z,force)=>{if(!force&&Math.hypot(x-sx,z-sz)<5)return;sx=x;sz=z;moon.target.position.set(x,y,z);moon.position.copy(md).multiplyScalar(95).add(moon.target.position);moon.updateMatrixWorld();moon.target.updateMatrixWorld();R.shadowMap.needsUpdate=true;};
 W.blank=new THREE.DataTexture(new Uint8Array(4),1,1);W.blank.needsUpdate=true;scene.traverse(o=>{if(o.isMesh&&mats.pave===o.material)o.userData.noMir=1;});const FINE=new Set(['matte','gloss','ceramic','fabric','metal','glass','sign','paper']),fine=[];scene.traverse(o=>{if(!o.isMesh||!o.userData.chunk)return;const[m,c]=o.name.split('|');o.geometry.computeBoundingSphere();fine.push({o,c,f:FINE.has(m),s:o.geometry.boundingSphere});});
 // 遠い店の小物、隠れて見えない区画は描かない。影は動かない物だけなので月の向きは変わらない
 W.cull=p=>{for(const q of fine){const d=Math.hypot(q.s.center.x-p.x,q.s.center.z-p.z)-q.s.radius;let v=true;if(q.f&&d>34)v=false;const pathy=q.c[0]==='P'||q.c==='E';if(pathy&&p.z>-118)v=false;if((q.c[0]==='L'||q.c[0]==='R')&&p.z<-150)v=false;q.o.visible=v;q.v=v;q.m=v&&!(q.f&&d>9)&&d<70;}};W.fine=fine;
 W.noMir=[];scene.traverse(o=>{if(o.userData.noMir)W.noMir.push(o);});
 W.frame=()=>{cam.updateMatrixWorld();cam.getWorldDirection(F);const p=cam.position;W.vista.visible=p.z<-160;W.cull(p);W.shadowAt(p.x+F.x*17,p.y-1.6,p.z+F.z*17);
  const my=W.mirY;U.uMY.value=my;mc.position.set(p.x,2*my-p.y,p.z);UP.set(0,1,0).applyQuaternion(cam.quaternion);mc.up.set(UP.x,-UP.y,UP.z);v.set(p.x+F.x,2*my-p.y-F.y,p.z+F.z);mc.lookAt(v);mc.projectionMatrix.copy(cam.projectionMatrix);mc.projectionMatrixInverse.copy(cam.projectionMatrixInverse);mc.near=cam.near;mc.far=cam.far;mc.updateMatrixWorld();U.uMM.value.multiplyMatrices(mc.projectionMatrix,mc.matrixWorldInverse);
  R.info.reset();for(const q of fine)q.o.visible=q.m;for(const o of W.noMir){o.userData.v=o.visible;o.visible=false;}if(W.o.mir<=.3)scene.traverse(o=>{if(o.isInstancedMesh&&o.castShadow&&!o.userData.noMir){o.userData.noMir=1;o.userData.v=true;o.visible=false;W.noMir.push(o);}});U.uInM.value=1;U.uMir.value=W.blank;R.setRenderTarget(W.mrt);R.clear();R.render(scene,mc);U.uInM.value=0;U.uMir.value=W.mrt.texture;for(const o of W.noMir)o.visible=o.userData.v;for(const q of fine)q.o.visible=q.v;
  post.render(scene,cam);};
 return W;}
