/* ===================== pipeline: opaque(MSAA+depth) → water → spray → volumetric fog → bloom → grade ===================== */
const Q={lv:1,dyn:1,ms:4,ao:true,steps:20,refl:.5,inner:4,mp:1.4e6};
const LV=[{mp:.55e6,ms:0,ao:false,steps:11,refl:.34,inner:2,plant:80},{mp:1.15e6,ms:2,ao:true,steps:17,refl:.45,inner:3,plant:115},{mp:2.6e6,ms:4,ao:true,steps:28,refl:.6,inner:4,plant:165}];
const fsCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fsGeo=new THREE.BufferGeometry();
fsGeo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
const fsMesh=new THREE.Mesh(fsGeo);fsMesh.frustumCulled=false;const fsScene=new THREE.Scene();fsScene.add(fsMesh);
const FSV='varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const fsm=(fs,u={},d={})=>new THREE.ShaderMaterial({vertexShader:FSV,fragmentShader:GLIB+'varying vec2 vUv;'+fs,uniforms:{...U,...u},defines:d,depthTest:false,depthWrite:false});
function pass(m,rt){fsMesh.material=m;renderer.setRenderTarget(rt);renderer.render(fsScene,fsCam)}
const mkRT=(w,h,o={})=>new THREE.WebGLRenderTarget(max(1,w|0),max(1,h|0),{type:HF,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o});
let W=0,H_=0,rtO,rtC,rtR,rtF,rtA,rtA2,rtH,bloom=[],ups=[];
const uCam={cX:{value:V()},cY:{value:V()},cF:{value:V()},uNF:FXU.uNF};
const CAM=`uniform vec3 cX,cY,cF;uniform vec2 uNF;uniform highp sampler2D tDepth;float lz(float d){return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);}`;
const mCopy=fsm(`uniform sampler2D t;void main(){gl_FragColor=texture2D(t,vUv);}`,{t:{value:null}});
const mAO=fsm(`uniform vec2 uR;${CAM}
vec3 P(vec2 u){float z=lz(texture2D(tDepth,u).r);vec2 n=u*2.-1.;return vec3(n.x*length(cX),n.y*length(cY),-1.)*z;}
void main(){float d0=texture2D(tDepth,vUv).r;if(d0>=.99999){gl_FragColor=vec4(1.);return;}vec3 p=P(vUv);vec2 e=1./uR;vec3 a=P(vUv+vec2(e.x,0.))-p,b=p-P(vUv-vec2(e.x,0.)),c=P(vUv+vec2(0.,e.y))-p,d=p-P(vUv-vec2(0.,e.y));vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(d.z)?c:d;vec3 n=normalize(cross(dx,dy));
 float R=.9;vec2 rr=vec2(R/length(cX),R/length(cY))/(-p.z)*.5;rr=min(rr,vec2(.1));float an=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))*6.283;float o=0.;
 for(int i=0;i<10;i++){float k=(float(i)+.5)/10.;float q=an+float(i)*2.399;vec3 v=P(vUv+vec2(cos(q),sin(q))*rr*k)-p;float vv=dot(v,v);o+=max(0.,dot(v,n)-.02-.0015*-p.z)/(vv+.03)*max(0.,1.-vv/(R*R*4.))*.3;}
 gl_FragColor=vec4(clamp(1.-o*.8,0.,1.),-p.z,0.,1.);}`,{uR:{value:new THREE.Vector2()},tDepth:FXU.tDepth,...uCam});
const mBlur=fsm(`uniform sampler2D t;uniform vec2 uR;void main(){vec2 c=texture2D(t,vUv).rg;float s=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=texture2D(t,vUv+(vec2(x,y)+.5)/uR).rg;float k=1./(.02+abs(q.g-c.g)/(c.g*.04+.02));s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`,{t:{value:null},uR:{value:new THREE.Vector2()}});
const BEAMS=[[[26,86,-84],[-16,0,-30],13,1.35],[[40,90,-66],[12,0,-12],6,.9],[[4,90,-92],[-38,0,-8],5,.8],[[14,150,-236],[-12,6,-214],13,1.0],[[-38,140,-216],[-30,0,-196],7,.7],[[36,130,-250],[26,8,-232],6,.6],[[-8,62,232],[-4,6,204],6,.7],[[-134,60,-20],[-150,0,-38],7,.8],[[-46,80,128],[-26,0,146],7,.55]];
const mFog=fsm(`uniform vec3 uBA[9],uBD[9];uniform vec2 uBP[9];uniform vec4 uFallM[3];uniform float uDens,uMist,uShaft;${CAM}
void main(){
 float d=texture2D(tDepth,vUv).r;vec2 n=vUv*2.-1.;vec3 ray=cF+cX*n.x+cY*n.y;float z=lz(d);float len=length(ray);vec3 rd=ray/len,ro=cameraPosition;
 float t=d>=.99999?320.:len*z;
 if(ro.y>0.&&rd.y<0.){float tw=ro.y/-rd.y;if(tw<t&&ro.y+rd.y*t<-.01)t=tw;}
 float tm=min(t,260.);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec3 sum=vec3(0.);float T=1.,prev=0.;
 for(int i=0;i<STEPS;i++){float k=(float(i)+1.)/float(STEPS);float tt=tm*k*k*.72+tm*k*.28;float dt=tt-prev;vec3 p=ro+rd*(prev+dt*j);prev=tt;
  float nz=texture(n3,p*.012+vec3(uT*.006,-uT*.002,uT*.004)).r;
  // wisps of mist crawling low over water and rock
  float wn=texture(n3,p*vec3(.034,.09,.034)+vec3(uT*.011,0.,-uT*.007)).g;float low=exp(-max(p.y,0.)/2.3)*smoothstep(.50,.68,nz*.4+wn*.6);
  float dens=(.0013+.0016*smoothstep(.3,.8,nz))*uDens+.024*uMist*low;
  for(int f=0;f<3;f++){vec4 m=uFallM[f];if(m.w>0.){vec3 q=p-vec3(m.x,3.,m.y);q.y*=1.7;dens+=m.w*exp(-dot(q,q)/(m.z*m.z))*(.3+nz*1.4)*.015;}}
  vec3 lv=lvol(p);vec3 L=uFogCol*(.44+.75*smoothstep(-10.,90.,p.y))+lv*(.37+.30*low+.10*dot(lv,vec3(.3,.4,.3)));
  float a=1.-exp(-dens*dt);sum+=T*a*L;
  // light shafts through the openings
  float bm=0.;for(int b=0;b<9;b++){vec3 q=p-uBA[b];float h=dot(q,uBD[b]);if(h<0.)continue;vec3 o=q-uBD[b]*h;float r=uBP[b].x*(.6+h*.006);float r2=dot(o,o)/(r*r);if(r2<1.){
     float st=texture(n3,vec3(o.x*.11+o.y*.02,o.z*.11,uT*.008+float(b)*.13)).g*.72+texture(n3,vec3(o.x*.37,o.z*.37,uT*.014+float(b)*.31)).r*.28;bm+=(1.-r2)*(1.-r2)*uBP[b].y*smoothstep(.34,.76,st)*smoothstep(0.,30.,h);}}
  sum+=T*bm*dt*(vec3(.20,.36,.66)+uFogCol*.8)*.030*uShaft*smoothstep(0.,2.,p.y);
  T*=exp(-dens*dt);}
 gl_FragColor=vec4(sum,T);}`,{tDepth:FXU.tDepth,uBA:{value:BEAMS.map(b=>V(...b[0]))},uBD:{value:BEAMS.map(b=>V(...b[1]).sub(V(...b[0])).normalize())},uBP:{value:BEAMS.map(b=>new THREE.Vector2(b[2],b[3]))},uFallM:{value:[0,1,2].map(()=>new THREE.Vector4())},uDens:{value:1},uMist:{value:1},uShaft:{value:1},...uCam},{STEPS:17});
const mComb=fsm(`uniform sampler2D t,tF,tAO;uniform vec2 uF;uniform float uAO;
void main(){vec3 c=max(texture2D(t,vUv).rgb,0.);c=min(c,vec3(30.));
 if(uAO>0.){float ao=texture2D(tAO,vUv).r;float l=dot(c,vec3(.3,.5,.2));c*=mix(1.,ao,(1.-smoothstep(.35,1.6,l))*uAO);}
 vec4 f=texture2D(tF,vUv)*.4+(texture2D(tF,vUv+vec2(uF.x,uF.y))+texture2D(tF,vUv-vec2(uF.x,uF.y))+texture2D(tF,vUv+vec2(uF.x,-uF.y))+texture2D(tF,vUv-vec2(uF.x,-uF.y)))*.15;
 gl_FragColor=vec4(c*f.a+f.rgb,1.);}`,{t:{value:null},tF:{value:null},tAO:{value:null},uF:{value:new THREE.Vector2()},uAO:{value:1}});
const mDown=fsm(`uniform sampler2D t;uniform vec2 uR;uniform float uF;
vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o/uR).rgb;if(uF>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.45,1.5,l);c/=1.+l*.06;}return c;}
void main(){vec3 c=s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125+(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625;gl_FragColor=vec4(c,1.);}`,{t:{value:null},uR:{value:new THREE.Vector2()},uF:{value:0}});
const mUp=fsm(`uniform sampler2D t,b;uniform vec2 uR;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+vec2(x,y)/uR).rgb*w;}gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*.9,1.);}`,{t:{value:null},b:{value:null},uR:{value:new THREE.Vector2()}});
/* the air of each area: haze colour & thickness, low mist, shaft strength, shadow and highlight tint */
const MOODS=[
 [1,0,235,62,[.018,.046,.128],.95,1.0,1.35,[.000,.008,.022],[.96,1.00,1.05],1.05],
 [2,-28,142,70,[.040,.036,.140],.95,0.9,1.0,[.012,.000,.026],[1.03,.98,1.05],1.02],
 [3,0,-12,120,[.010,.062,.128],.90,1.7,1.0,[-.004,.012,.018],[.95,1.03,1.03],1.02],
 [4,74,0,52,[.026,.058,.122],1.0,1.3,.8,[.004,.012,.022],[.97,1.01,1.04],0.8],
 [5,-148,-35,66,[.010,.052,.086],.90,1.5,.8,[-.004,.014,.008],[1.04,1.02,.97],0.93],
 [6,0,-228,105,[.052,.030,.125],1.05,1.2,1.4,[.020,-.002,.026],[1.07,.98,1.02],0.86]];
const mood={fog:[...MOODS[0][4]],dens:1,mist:1,shaft:1,sh:[...MOODS[0][8]],hi:[...MOODS[0][9]],exp:MOODS[0][10]};
function updateMood(x,z,k){let W_=0;const t={fog:[0,0,0],dens:0,mist:0,shaft:0,sh:[0,0,0],hi:[0,0,0],exp:0};
  for(const[,cx,cz,r,fog,dens,mist,shaft,sh,hi,ex]of MOODS){const d=hypot(x-cx,z-cz)/r,w=1/(.02+d*d*d*d);W_+=w;t.dens+=dens*w;t.mist+=mist*w;t.shaft+=shaft*w;t.exp+=ex*w;for(let i=0;i<3;i++){t.fog[i]+=fog[i]*w;t.sh[i]+=sh[i]*w;t.hi[i]+=hi[i]*w}}
  for(const n of['dens','mist','shaft','exp'])mood[n]+=(t[n]/W_-mood[n])*k;for(const n of['fog','sh','hi'])for(let i=0;i<3;i++)mood[n][i]+=(t[n][i]/W_-mood[n][i])*k;
  U.uFogCol.value.setRGB(...mood.fog);mFog.uniforms.uDens.value=mood.dens;mFog.uniforms.uMist.value=mood.mist;mFog.uniforms.uShaft.value=mood.shaft;const nearGiant=clamp(1-(hypot(x,z+228)-8)/34,0,1);mOut.uniforms.uExp.value=mood.exp*(1-.24*nearGiant);mFog.uniforms.uDens.value=mood.dens*(1-.55*nearGiant);
  mOut.uniforms.uSh.value.set(...mood.sh);mOut.uniforms.uHi.value.set(...mood.hi)}
/* autofocus kept in a 1x1 texture, so focus eases like a lens */
let snapFocus=false,focA=null,focB=null;
const mFocus=fsm(`uniform sampler2D tPrev;uniform float uK;${CAM}
void main(){float s=0.;for(int i=0;i<5;i++){vec2 o=i==0?vec2(0.):i==1?vec2(.05,0.):i==2?vec2(-.05,0.):i==3?vec2(0.,.035):vec2(0.,-.035);s+=log(clamp(lz(texture2D(tDepth,vec2(.5,.47)+o).r),.5,160.));}
 float z=exp(s/5.),p=texture2D(tPrev,vec2(.5)).r;gl_FragColor=vec4(p>0.?mix(p,z,uK):z,0.,0.,1.);}`,{tPrev:{value:null},uK:{value:.1},tDepth:FXU.tDepth,uNF:FXU.uNF});
const mSoft=fsm(`uniform sampler2D t;uniform vec2 uR;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+vec2(x,y)*1.25/uR).rgb*w;}gl_FragColor=vec4(c/16.,1.);}`,{t:{value:null},uR:{value:new THREE.Vector2()}});
let rtD1,rtD2,rtD3;
const mOut=fsm(`uniform sampler2D t,b,tDof,tFoc;uniform float uFade,uExp,uDof,uWet,uAsp;uniform vec3 uSh,uHi;uniform vec2 uNF;uniform highp sampler2D tDepth;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float h21(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
/* droplets on the lens near the falls: refraction offset + a tiny glint */
vec3 drops(vec2 uv,float sc,float seed){vec2 g=uv*vec2(uAsp,1.)*sc;vec2 id=floor(g),f=fract(g)-.5;float h=h21(id+seed);if(h>uWet*.3)return vec3(0.);
 float life=fract(uT*(.05+.09*h21(id+seed+3.))+h21(id+seed+7.));vec2 o=(vec2(h21(id+seed+1.),h21(id+seed+2.))-.5)*.5;vec2 d=f-o;d.y*=.82;d.y+=life*life*.12*step(.6,h21(id+seed+5.));
 float r=.09+.15*h21(id+seed+4.),l=length(d),m=smoothstep(r,r*.45,l)*smoothstep(1.,.55,life)*smoothstep(0.,.02,life);
 return vec3(-d*m*1.7/(sc*vec2(uAsp,1.)),m*smoothstep(r*.55,0.,length(d-vec2(-r,r)*.3)));}
void main(){vec2 q=vUv-.5;vec2 ca=q*dot(q,q)*.0028;vec2 uv=vUv;float glint=0.;
 if(uWet>.01){vec3 a=drops(vUv,7.,0.),c2=drops(vUv,15.,19.);uv+=a.xy+c2.xy;glint=a.z+c2.z*.6;}
 vec3 c=vec3(texture2D(t,uv-ca).r,texture2D(t,uv).g,texture2D(t,uv+ca).b);
 if(uDof>0.){float d=texture2D(tDepth,uv).r;float z=min(uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d),300.);float f=texture2D(tFoc,vec2(.5)).r;
  float near=(1.-smoothstep(1.1,max(1.2,min(f*.55,4.5)),z))*.75;
  float far=smoothstep(f*1.35,f*4.5,z)*(1.-smoothstep(5.,24.,f));
  float away=smoothstep(70.,230.,z)*.34;
  float coc=max(max(near,far*.82),away)*uDof;c=mix(c,texture2D(tDof,uv).rgb,clamp(coc,0.,1.));}
 vec3 bl=texture2D(b,uv).rgb;
 c+=bl*.15;c+=glint*.35;c*=uExp*uFade;
 c=aces(c);float l=dot(c,vec3(.25,.6,.15));c=max(mix(vec3(l),c,1.12),0.);c=pow(c,vec3(1./2.2));
 // film-like tone: deeper shadows, tinted per area, gentle vignette
 c=mix(c,c*c*(3.-2.*c),.44);c=pow(c,vec3(1.015));l=dot(c,vec3(.25,.6,.15));c+=uSh*(1.-smoothstep(0.,.55,l))*uFade;c*=mix(vec3(1.),uHi,smoothstep(.3,.9,l));
 c*=mix(1.,.66,smoothstep(.28,.80,length(q*vec2(1.,.92))));
 c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.018*(1.-l*.6);gl_FragColor=vec4(max(c,0.),1.);}`,{t:{value:null},b:{value:null},tDof:{value:null},tFoc:{value:null},uFade:{value:1},uExp:{value:1.12},uDof:{value:1},uWet:{value:0},uAsp:{value:1},uSh:{value:V()},uHi:{value:V(1,1,1)},tDepth:FXU.tDepth,uNF:FXU.uNF});
let rtB,rtFr;
/* copy of the opaque scene with its depth and distance: the background the crystals look through */
const mBehind=fsm(CAM+`uniform sampler2D t;void main(){float d=texture2D(tDepth,vUv).r;vec2 n=vUv*2.-1.;float dist=d>=.99999?9999.:lz(d)*length(cF+cX*n.x+cY*n.y);vec3 col=texture2D(t,vUv).rgb;if(any(isnan(col))||any(isinf(col)))col=uFogCol;gl_FragColor=vec4(col,dist);gl_FragDepth=d;}`,{t:{value:null},tDepth:FXU.tDepth,...uCam});
mBehind.depthTest=true;mBehind.depthWrite=true;mBehind.depthFunc=THREE.AlwaysDepth;
function sizeRT(w,h){w=max(32,w|0);h=max(32,h|0);if(w===W&&h===H_&&rtO)return;W=w;H_=h;
  for(const r of[rtB,rtFr,rtO,rtC,rtR,rtF,rtA,rtA2,rtH,rtD1,rtD2,rtD3,...bloom,...ups])if(r)r.dispose();renderer.setSize(W,H_,false);
  const dt=new THREE.DepthTexture(W,H_,THREE.UnsignedIntType);rtO=mkRT(W,H_,{depthBuffer:true,depthTexture:dt,samples:Q.ms});FXU.tDepth.value=dt;rtC=mkRT(W,H_);rtH=mkRT(W,H_);
  {const k=[.5,.6,.75][Q.lv];rtB=mkRT(W*k,H_*k,{depthBuffer:true});rtFr=mkRT(W*k,H_*k,{depthBuffer:true,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});}
  rtR=mkRT(W*Q.refl,H_*Q.refl,{depthBuffer:true});rtF=mkRT(W/2,H_/2);rtA=mkRT(W/2,H_/2,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});rtA2=mkRT(W/2,H_/2);
  rtD1=mkRT(W/2,H_/2);rtD2=mkRT(W/4,H_/4);rtD3=mkRT(W/2,H_/2);mOut.uniforms.uAsp.value=W/H_;
  if(!focA){const o={minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter};focA=mkRT(1,1,o);focB=mkRT(1,1,o);snapFocus=true}
  bloom=[];ups=[];let x=W,y=H_;for(let i=0;i<6;i++){x>>=1;y>>=1;if(min(x,y)<4)break;bloom.push(mkRT(x,y));ups.push(mkRT(x,y))}
  FXU.uRes.value.set(W,H_)}
const reflCam=new THREE.PerspectiveCamera(),frustum=new THREE.Frustum(),_pm=new THREE.Matrix4(),_fw=V(),_up=V();
function cull(cam,farScale=1,refl=false){const p=cam.position;for(const e of CULL){const d=hypot(p.x-e.c.x,p.y-e.c.y,p.z-e.c.z)-e.r;const far=(e.far===1e9?[230,280,340][Q.lv]:e.far*LV[Q.lv].plant/115)*farScale;
    let vis=d<far;if(refl&&(e.far<200))vis=false;
    if(e.lod){const near=d<e.lodAt*(refl?0:[.55,.75,1][Q.lv]);e.m.visible=vis&&near;e.lod.visible=vis&&!near}else e.m.visible=vis}}
function renderFrame(){
  camera.updateMatrixWorld();const e=camera.matrixWorld.elements,th=Math.tan(camera.fov*PI/360);
  uCam.cX.value.set(e[0],e[1],e[2]).multiplyScalar(th*camera.aspect);uCam.cY.value.set(e[4],e[5],e[6]).multiplyScalar(th);uCam.cF.value.set(-e[8],-e[9],-e[10]);
  renderer.info.reset();
  // mirrored view for the lake
  const cp=camera.position;_fw.set(-e[8],-e[9],-e[10]);_up.set(e[4],e[5],e[6]);
  reflCam.position.set(cp.x,-cp.y,cp.z);reflCam.up.set(_up.x,-_up.y,_up.z);reflCam.lookAt(cp.x+_fw.x,-cp.y-_fw.y,cp.z+_fw.z);reflCam.updateMatrixWorld();reflCam.projectionMatrix.copy(camera.projectionMatrix);
  waterMat.uniforms.uRM.value.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);
  U.uClip.value=-.15;cull(reflCam,.8,true);renderer.setRenderTarget(rtR);renderer.clear();renderer.render(scene,reflCam);cryMat.uniforms.uSee.value=0;renderer.render(gemScene,reflCam);U.uClip.value=-1e4;
  cull(camera);renderer.setRenderTarget(rtO);renderer.clear();renderer.render(scene,camera);
  // crystals: first what lies behind the front ones, then the front ones looking through it
  {const peel=Q.lv>0;
    if(peel){renderer.setRenderTarget(rtFr);renderer.clear();loScene.overrideMaterial=frontInfoMat;renderer.render(loScene,camera);loScene.overrideMaterial=null}
    renderer.setRenderTarget(rtB);renderer.clear();mBehind.uniforms.t.value=rtO.texture;pass(mBehind,rtB);
    if(peel){const u=behindMat.uniforms;u.uFrontT.value=rtFr.texture;u.uRes.value.set(rtB.width,rtB.height);renderer.render(loScene,camera)}
    const u=cryMat.uniforms;u.uSee.value=1;u.uBehind.value=rtB.texture;u.uRes.value.set(W,H_);u.uPV.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    renderer.setRenderTarget(rtO);renderer.render(gemScene,camera)}
  mCopy.uniforms.t.value=rtO.texture;pass(mCopy,rtC);
  const wu=waterMat.uniforms;wu.tDepth.value=FXU.tDepth.value;wu.tScene.value=rtO.texture;wu.tRefl.value=rtR.texture;wu.uRes.value.set(W,H_);wu.uInvPV.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).invert();
  renderer.setRenderTarget(rtC);renderer.render(waterScene,camera);
  FXU.uPx.value=H_/(2*th);renderer.render(fxScene,camera);
  if(Q.ao){mAO.uniforms.uR.value.set(rtA.width,rtA.height);pass(mAO,rtA);mBlur.uniforms.t.value=rtA.texture;mBlur.uniforms.uR.value.set(rtA.width,rtA.height);pass(mBlur,rtA2)}
  pass(mFog,rtF);
  mComb.uniforms.t.value=rtC.texture;mComb.uniforms.tF.value=rtF.texture;mComb.uniforms.tAO.value=rtA2.texture;mComb.uniforms.uAO.value=Q.ao?1:0;mComb.uniforms.uF.value.set(.7/rtF.width,.7/rtF.height);pass(mComb,rtH);
  let src=rtH;bloom.forEach((b,i)=>{mDown.uniforms.t.value=src.texture;mDown.uniforms.uR.value.set(src.width,src.height);mDown.uniforms.uF.value=i?0:1;pass(mDown,b);src=b});
  for(let i=bloom.length-2;i>=0;i--){const s=i===bloom.length-2?bloom[i+1]:ups[i+1];mUp.uniforms.t.value=s.texture;mUp.uniforms.b.value=bloom[i].texture;mUp.uniforms.uR.value.set(s.width,s.height);pass(mUp,ups[i])}
  const dof=Q.lv>0;mOut.uniforms.uDof.value=dof?1:0;
  if(dof){const down=(src_,dst)=>{mDown.uniforms.t.value=src_.texture;mDown.uniforms.uR.value.set(src_.width,src_.height);mDown.uniforms.uF.value=0;pass(mDown,dst)};down(rtH,rtD1);down(rtD1,rtD2);
    mSoft.uniforms.t.value=rtD2.texture;mSoft.uniforms.uR.value.set(rtD2.width,rtD2.height);pass(mSoft,rtD3);
    mFocus.uniforms.tPrev.value=focA.texture;mFocus.uniforms.uK.value=snapFocus?1:.09;pass(mFocus,focB);const tf=focA;focA=focB;focB=tf;snapFocus=false;
    mOut.uniforms.tDof.value=rtD3.texture;mOut.uniforms.tFoc.value=focA.texture}
  mOut.uniforms.t.value=rtH.texture;mOut.uniforms.b.value=ups[0].texture;pass(mOut,null)}
