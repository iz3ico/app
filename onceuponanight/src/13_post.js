/* ---------- night light ---------- */
const moonL=new THREE.DirectionalLight(0x8fa8e0,1.1);scene.add(moonL,moonL.target);moonL.castShadow=true;
moonL.shadow.bias=-.0006;moonL.shadow.normalBias=.14;moonL.shadow.radius=2.5;
function aimMoon(center,dir,size){moonL.target.position.copy(center);moonL.position.copy(center).addScaledVector(dir.clone().normalize(),600);const c=moonL.shadow.camera;c.left=-size;c.right=size;c.top=size;c.bottom=-size;c.near=100;c.far=1100;c.updateProjectionMatrix();moonL.target.updateMatrixWorld()}
/* a cool light skimming from behind the mountains outlines roofs and towers */
const rimL=new THREE.DirectionalLight(0x6f8ad8,.42);rimL.position.set(-250,190,-900);scene.add(rimL);
const hemi=new THREE.HemisphereLight(0x34498a,0x0c0f0c,1.0);scene.add(hemi);
function buildEnv(){const es=new THREE.Scene();es.add(new THREE.Mesh(new THREE.SphereGeometry(10,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{uM:{value:MOON}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;uniform vec3 uM;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.11,.16,.29),vec3(.025,.045,.11),smoothstep(0.,.8,n.y));c=mix(c,vec3(.018,.022,.025),smoothstep(.05,-.2,n.y));
    c+=vec3(.35,.45,.7)*pow(max(0.,dot(n,uM)),20.)+vec3(1.2,1.4,1.9)*pow(max(0.,dot(n,uM)),400.);gl_FragColor=vec4(c,1.);}`})));
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(es,.02).texture;pm.dispose()}

/* ---------- fullscreen helpers ---------- */
const fsCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fsGeo=new THREE.BufferGeometry();
fsGeo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
const fsMesh=new THREE.Mesh(fsGeo);fsMesh.frustumCulled=false;const fsScene=new THREE.Scene();fsScene.add(fsMesh);
const FSV='varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const fsMat=(fs,u={},o={})=>new THREE.ShaderMaterial({vertexShader:FSV,fragmentShader:fs,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,...o});
function pass(mat,rt){fsMesh.material=mat;renderer.setRenderTarget(rt);renderer.render(fsScene,fsCam)}

/* ---------- ambient occlusion, moon shafts, mist and distance ---------- */
const uView={uH:{value:new THREE.Vector2(1,1)},uS0:{value:new THREE.Vector2()},uNF:{value:new THREE.Vector2(.6,9000)},tDepth:{value:null}};
const LIB=`precision highp float;varying vec2 vUv;uniform highp sampler2D tDepth;uniform vec2 uH,uS0,uNF;
float lz(float d){return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);}
vec3 rayAt(vec2 u){return vec3(uS0+(u*2.-1.)*uH,-1.);}
vec3 posAt(vec2 u){return rayAt(u)*lz(texture2D(tDepth,u).r);}`;
const mAO=fsMat(LIB+`uniform vec2 uR;
 void main(){float d0=texture2D(tDepth,vUv).r;if(d0>=.99999){gl_FragColor=vec4(1.,1e4,0.,1.);return;}vec3 p=posAt(vUv);vec2 e=1./uR;
 vec3 a=posAt(vUv+vec2(e.x,0.))-p,b=p-posAt(vUv-vec2(e.x,0.)),c=posAt(vUv+vec2(0.,e.y))-p,d=p-posAt(vUv-vec2(0.,e.y));vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(d.z)?c:d;vec3 n=normalize(cross(dx,dy));
 float R=clamp(-p.z*.024,.45,4.5);vec2 rr=R/(-p.z)*.5/uH;vec2 g=mod(gl_FragCoord.xy,4.);float an=(g.x*4.+g.y)*.3927;float o=0.;
 for(int i=0;i<12;i++){float k=(float(i)+.5)/12.;float q=an+float(i)*2.399;vec3 v=posAt(vUv+vec2(cos(q),sin(q))*rr*k)-p;float vv=dot(v,v);o+=max(0.,dot(v,n)-.02-.0016*-p.z)/(vv+.03*R)*max(0.,1.-vv/(R*R*1.6))*R*.36;}
 gl_FragColor=vec4(clamp(1.-o*.75,0.,1.),-p.z,0.,1.);}`,{...uView,uR:{value:new THREE.Vector2()}});
const mBlur=fsMat(`precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 uR;void main(){vec2 c=texture2D(t,vUv).rg;float s=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=texture2D(t,vUv+(vec2(x,y)+.5)/uR).rg;float k=1./(.02+abs(q.g-c.g)/(c.g*.03+.02));s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`,{t:{value:null},uR:{value:new THREE.Vector2()}});
const mShaft=fsMat(`#include <packing>
 `+LIB+`uniform sampler2D tSh;uniform mat4 uSM,uCam;uniform vec3 uSun;uniform float uReach;${NOISE}
 void main(){float d0=texture2D(tDepth,vUv).r;vec3 ray=rayAt(vUv);float len=length(ray);float t1=min(d0>=.99999?uReach:lz(d0)*len,uReach);vec3 rd=normalize((uCam*vec4(ray,0.)).xyz);vec3 ro=uCam[3].xyz;
 vec3 e1=normalize(cross(uSun,vec3(0,0,1))),e2=cross(uSun,e1);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float t0=6.;float ds=max(0.,t1-t0)/36.;float acc=0.;
 for(int i=0;i<36;i++){vec3 p=ro+rd*(t0+ds*(float(i)+j));vec4 sc=uSM*vec4(p,1.);vec3 s=sc.xyz/sc.w;float lit=1.;
  if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.)lit=step(s.z-.0015,unpackRGBAToDepth(texture2D(tSh,s.xy)));
  vec2 q=vec2(dot(p,e1),dot(p,e2));float st=smoothstep(.42,.74,vn(vec3(q*.13,.5))*.65+vn(vec3(q*.41,3.))*.35);
  acc+=lit*(.25+st)*ds*exp(-max(p.y-14.,0.)/18.);}
 gl_FragColor=vec4(acc/uReach,0.,0.,1.);}`,{...uView,tSh:{value:null},uSM:{value:new THREE.Matrix4()},uCam:{value:new THREE.Matrix4()},uSun:{value:new THREE.Vector3(0,1,0)},uReach:{value:90}});
const mSoft=fsMat(`precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 uR;void main(){float s=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++)s+=texture2D(t,vUv+vec2(x,y)*1.4/uR).r;gl_FragColor=vec4(s/25.,0.,0.,1.);}`,{t:{value:null},uR:{value:new THREE.Vector2()}});
const mComp=fsMat(LIB+`uniform sampler2D tC,tAO,tShaft;uniform mat4 uCam;uniform vec3 uMoon,uShaftC;uniform float uT,uDens,uNear,uMist,uMistH;${NOISE}
 void main(){vec3 c=min(max(texture2D(tC,vUv).rgb,0.),vec3(60.));float d=texture2D(tDepth,vUv).r;bool sk=d>=.99999;vec3 ray=rayAt(vUv);vec3 rd=normalize((uCam*vec4(ray,0.)).xyz);vec3 ro=uCam[3].xyz;float t=sk?2600.:lz(d)*length(ray);
 if(!sk){float ao=texture2D(tAO,vUv).r;float l=dot(c,vec3(.3,.5,.2));c*=mix(vec3(ao)*mix(vec3(.88,.93,1.1),vec3(1.),ao),vec3(1.),smoothstep(.35,2.2,l)*.75);}
 vec3 p=ro+rd*t;float mu=max(0.,dot(rd,uMoon));
 vec3 haze=mix(vec3(.030,.047,.096),vec3(.085,.12,.22),pow(mu,5.))+vec3(.012,.016,.03)*(1.-smoothstep(0.,.25,rd.y));
 // distance: thinner with height, so towers stay crisp above the valley
 float od=uDens*max(0.,t-uNear)*exp(-max(p.y-6.,0.)/90.);
 // mist lying on water and between trunks, drifting
 float mist=0.;float span=min(t,900.);for(int i=0;i<12;i++){float k=(float(i)+.5)/12.;vec3 q=ro+rd*(span*k*k);float h=exp(-abs(q.y-1.)/uMistH);if(h<.03)continue;
  float n=vn(vec3(q.x*.028+uT*.035,q.y*.11,q.z*.028+uT*.012))*.65+vn(vec3(q.x*.09+uT*.07,q.y*.25-uT*.02,q.z*.09))*.35;
  mist+=h*smoothstep(.38,.78,n)*span*2.*k/12.*smoothstep(8.,40.,span*k*k);}
 float Tm=exp(-mist*uMist);float T=exp(-od);if(sk)T=1.-(1.-T)*exp(-max(rd.y,0.)*14.)*.75;
 c=c*T+haze*(1.-T);
 vec3 mc=mix(vec3(.052,.078,.145),vec3(.13,.18,.3),pow(mu,4.));
 // the lamps of the town tint the mist around them
 c=c*Tm+mc*(1.-Tm);
 float sh=texture2D(tShaft,vUv).r;c+=uShaftC*sh*(.85+.3*vn(vec3(vUv*vec2(3.,5.)+uT*.03,uT*.04)))*(sk?.3:1.);
 gl_FragColor=vec4(c,1.);}`,{...uView,tC:{value:null},tAO:{value:null},tShaft:{value:null},uCam:{value:new THREE.Matrix4()},uMoon:{value:MOON},uShaftC:{value:new THREE.Vector3()},uT:U.t,uDens:{value:.0006},uNear:{value:120},uMist:{value:.004},uMistH:{value:3.5}});
const mDown=fsMat(`precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 uR;uniform float uF;vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o/uR).rgb;return uF>.5?max(c-.8,0.)/(1.+max(c.r,max(c.g,c.b))*.3):c;}void main(){vec3 c=s(vec2(0.))*.125;c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;c+=(s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0)))*.0625;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;gl_FragColor=vec4(c,1.);}`,{t:{value:null},uR:{value:new THREE.Vector2()},uF:{value:0}});
const mUp=fsMat(`precision highp float;varying vec2 vUv;uniform sampler2D t,b;uniform vec2 uR;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+vec2(x,y)/uR).rgb*w;}gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*.85,1.);}`,{t:{value:null},b:{value:null},uR:{value:new THREE.Vector2()}});
const mOut=fsMat(`precision highp float;varying vec2 vUv;uniform sampler2D t,b,tPrev;uniform float uFade,uMix,uExp,uBloom;
 vec3 aces(vec3 x){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
 void main(){vec3 c=texture2D(t,vUv).rgb;c+=texture2D(b,vUv).rgb*uBloom;vec2 q=vUv-.5;c*=mix(1.,.7,smoothstep(.4,.9,length(q*vec2(1.05,.95))));
 c=aces(c*uExp);float l=dot(c,vec3(.25,.62,.13));c=mix(vec3(l),c,1.08);
 float wm=smoothstep(-.05,.03,c.r-c.b);c*=mix(vec3(.93,.98,1.08),mix(vec3(.99,1.,1.03),vec3(1.04,1.0,.93),wm),smoothstep(.03,.55,l));
 c=pow(max(c,0.),vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.08);
 float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);c+=(g-.5)/255.;
 c=mix(c,texture2D(tPrev,vUv).rgb,uMix);gl_FragColor=vec4(c*uFade,1.);}`,{t:{value:null},b:{value:null},tPrev:{value:null},uFade:{value:0},uMix:{value:0},uExp:{value:1.5},uBloom:{value:.075}});
const mCopy=fsMat('precision highp float;varying vec2 vUv;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,vUv);}',{t:{value:null}});

/* ---------- halos round lanterns, fireflies, drifting petals ---------- */
function quadCloud(n,fill,vs,fs,extra={}){const base=new THREE.PlaneGeometry(1,1),g=new THREE.InstancedBufferGeometry();g.index=base.index;g.setAttribute('position',base.attributes.position);g.setAttribute('uv',base.attributes.uv);
  const a=new Float32Array(n*4),b=new Float32Array(n*4);for(let i=0;i<n;i++)fill(i,a,b);g.setAttribute('aP',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('aR',new THREE.InstancedBufferAttribute(b,4));g.instanceCount=n;
  const m=new THREE.ShaderMaterial({uniforms:{uT:U.t,tDepth:uView.tDepth,uNF:uView.uNF,uRes:{value:new THREE.Vector2()}},transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    vertexShader:'attribute vec4 aP,aR;uniform float uT;varying vec2 vU;varying float vZ,vK;varying vec4 vR;\n'+vs,
    fragmentShader:'precision highp float;uniform highp sampler2D tDepth;uniform vec2 uRes,uNF;varying vec2 vU;varying float vZ,vK;varying vec4 vR;\nfloat sceneZ(){float d=texture2D(tDepth,gl_FragCoord.xy/uRes).r;return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);}\n'+fs,...extra});
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;fx.add(mesh);return mesh}
const PFX=[];
function buildFx(){
  // lamp halos: small and faint, hidden by whatever stands in front
  const halo=quadCloud(HALOS.length,(i,a,b)=>{const h=HALOS[i];a.set(h.slice(0,4),i*4);b.set([h[4],h[5],h[6],h[7]],i*4)},
    `void main(){vU=uv;vR=aR;vec4 mv=viewMatrix*vec4(aP.xyz,1.);vZ=-mv.z;float s=aP.w*2.2;s=max(s,-mv.z*.0042);mv.xy+=position.xy*s;mv.z+=aP.w*.8;vK=1.+.08*sin(uT*7.+aR.w*40.)+.05*sin(uT*13.+aR.w*17.);gl_Position=projectionMatrix*mv;}`,
    `void main(){float vis=smoothstep(-2.5,.5,sceneZ()-vZ);if(vis<=0.)discard;vec2 q=vU*2.-1.;float r=dot(q,q);if(r>1.)discard;float g=exp(-r*7.)*.55+exp(-r*40.)*1.1;gl_FragColor=vec4(vR.rgb*g*vK*vis*(1.-r),1.);}`);
  const R=RNG(31),mot=(n,spots,size,col,speed)=>{const tot=spots.reduce((s,a)=>s+a[2],0);return quadCloud(n,(i,a,b)=>{let k=R()*tot,sp=spots[0];for(const s of spots){k-=s[2];if(k<=0){sp=s;break}}const c=sp[0],e=sp[1];const x=c.x+R.s(e.x),z=c.z+R.s(e.z),y=(sp[3]?H(x,z):c.y)+R.r(.3,e.y);a.set([x,max(y,.4),z,R()],i*4);b.set([R(),R(),R(),R()],i*4)},
      `void main(){vU=uv;vR=aR;vec3 c=aP.xyz;float t=uT*${speed.toFixed(2)};c+=vec3(sin(t*.31*(1.+aR.x)+aP.w*30.)+.4*sin(t*.9+aR.y*9.),sin(t*.23*(1.+aR.y)+aP.w*17.)*.7,cos(t*.27*(1.+aR.z)+aP.w*23.)+.4*cos(t*.7+aR.x*7.))*1.1;
       vec4 mv=viewMatrix*vec4(c,1.);vZ=-mv.z;float s=(${size.toFixed(3)})*(.5+aR.w);s=max(s,-mv.z*.0016);mv.xy+=position.xy*s;vK=pow(.5+.5*sin(uT*(.5+aR.x)+aP.w*40.),3.)*smoothstep(1.,4.,vZ);gl_Position=projectionMatrix*mv;}`,
      `void main(){if(vZ>sceneZ())discard;float a=smoothstep(1.,.05,length(vU*2.-1.));gl_FragColor=vec4(vec3(${col})*a*a*vK,1.);}`)};
  const fpm=FPATH.map(([x,z])=>[V(x,0,z),V(12,5,12),1,true]);
  mot(LOWQ?200:380,fpm,.09,'1.3,1.9,.75',1);                                         // fireflies on the path
  mot(LOWQ?70:120,fpm,.06,'.45,1.1,1.6',.6);
  mot(LOWQ?90:160,[[TOWER,V(22,9,22),3,true],[GARDEN,V(24,7,24),2,true]],.08,'1.7,1.25,.55',.8);
  mot(LOWQ?80:150,[[V(-24,0,-60),V(14,8,20),1,true],[V(26,0,-70),V(14,8,20),1,true],[V(-20,0,-200),V(60,7,90),1,false]],.09,'1.4,1.15,.55',.7);
  // petals on the night air
  const n=LOWQ?110:220,pet=quadCloud(n,(i,a,b)=>{const g=R()<.75?GARDEN:TOWER;a.set([g.x+R.s(24),g.y+R.r(2,11),g.z+R.s(24),R()],i*4);b.set([R(),R(),R(),R()],i*4)},
    `void main(){vU=uv;vR=aR;vec3 c=aP.xyz;float t=uT;float fall=mod(t*(.25+.3*aR.x)+aP.w*11.,11.);c.y=aP.y+2.-fall;c.x+=sin(t*(.5+aR.y)+aP.w*20.)*1.1+fall*.3-1.5;c.z+=cos(t*(.4+aR.z)+aP.w*11.)*.8;
     float s=.09+.07*aR.w;float a=t*(1.+aR.y*2.)+aP.w*9.,b=t*(.7+aR.z)+aP.w*5.;vec3 q=vec3(position.x*s,position.y*s*.7,0.);q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),0.);q=vec3(q.x,q.y*cos(b),q.y*sin(b));vec4 mv=viewMatrix*vec4(c+q,1.);vK=smoothstep(0.,1.5,fall)*smoothstep(11.,9.,fall)*(.55+.45*abs(cos(b)));vZ=-mv.z;gl_Position=projectionMatrix*mv;}`,
    `void main(){if(vZ>sceneZ())discard;vec2 q=vU*2.-1.;if(length(q*vec2(1.,1.15+.3*q.x))>1.)discard;vec3 c=mix(vec3(.3,.11,.15),vec3(.36,.33,.34),step(.55,vR.x));gl_FragColor=vec4(c*(.75+.25*vU.y),vK*.92);}`,{blending:THREE.NormalBlending});
  PFX.push(halo.material,pet.material,...fx.children.filter(o=>o!==halo&&o!==pet).map(o=>o.material));
  // a few night birds far out over the water
  const birds=new THREE.Group();scene.add(birds);const bm=new THREE.MeshBasicMaterial({color:0x04070f,side:THREE.DoubleSide});const br=RNG(12),list=[];
  const wing=s=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.35,0,0,-.3,s*1.1,.1,-.05, s*1.1,.1,-.05,0,0,-.3,s*2,0,-.45],3));return new THREE.Mesh(g,bm)};
  for(let i=0;i<13;i++){const b=new THREE.Group(),l=wing(-1),rr=wing(1);b.add(l,rr);b.userData={l,r:rr,p:br()*TAU,ox:br.s(26),oy:br.s(8),oz:br.s(20),s:br.r(.8,1.5)};b.scale.setScalar(b.userData.s);birds.add(b);list.push(b)}
  return t=>{for(const b of list){const u=b.userData,a=t*.035+u.ox*.004;b.position.set(-66+sin(a)*55+u.ox,66+u.oy+sin(t*.3+u.p)*1.5,-330+cos(a)*40+u.oz);b.rotation.y=a+PI/2;const f=sin(t*3.1+u.p)*.55+.12;u.l.rotation.z=-f;u.r.rotation.z=f}}}
