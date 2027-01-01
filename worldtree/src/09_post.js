/* ===================== pipeline ===================== */
/* where each view is focused, and how shallow the lens is */
const FOCUS=[[150,1.5],[45,2.2],[24,3.2],[90,1.2],[110,1.2],[120,.5],[900,1.2],[60,1.4]];let viewI=0;
const Q={lv:1,dyn:1,mp:1.4e6,refl:.5};
const LV=[{mp:.60e6,steps:16,refl:.34,inner:2,leaf:.55},{mp:1.15e6,steps:22,refl:.45,inner:3,leaf:.8},{mp:2.4e6,steps:30,refl:.6,inner:4,leaf:1}];
if(isTouch)for(const l of LV)l.leaf*=.68;
const fsCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fsGeo=new THREE.BufferGeometry();fsGeo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
const fsMesh=new THREE.Mesh(fsGeo);fsMesh.frustumCulled=false;const fsScene=new THREE.Scene();fsScene.add(fsMesh);
const fsm=(fs,u={},d={})=>new THREE.ShaderMaterial({vertexShader:'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:GLIB+'varying vec2 vUv;'+fs,uniforms:{...U,...u},defines:d,depthTest:false,depthWrite:false});
function pass(m,rt){fsMesh.material=m;if(rt!==undefined)renderer.setRenderTarget(rt);renderer.render(fsScene,fsCam)}
const mkRT=(w,h,o={})=>new THREE.WebGLRenderTarget(max(1,w|0),max(1,h|0),{type:HF,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o});
const uCam={cX:{value:V()},cY:{value:V()},cF:{value:V()},uNF:FXU.uNF};
const CAM=`uniform vec3 cX,cY,cF;uniform vec2 uNF;uniform highp sampler2D tDepth;float lz(float d){return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);}`;
const mCopy=fsm(`uniform sampler2D t;void main(){gl_FragColor=texture2D(t,vUv);}`,{t:{value:null}});
/* ---------- sky ---------- */
const mSkyBase=fsm(SKYLIB+`uniform vec3 cX,cY,cF;void main(){vec2 n=vUv*2.-1.;gl_FragColor=vec4(skyBase(normalize(cF+cX*n.x+cY*n.y)),1.);}`,{cX:{value:V()},cY:{value:V()},cF:{value:V()},uPlanet:{value:new THREE.Vector4()}});
const mSky=fsm(SKYLIB+`uniform vec3 cX,cY,cF;uniform vec2 uJ;uniform float uAng,uFar;uniform samplerCube uSkyC;void main(){vec2 n=vUv*2.-1.-uJ;vec3 d=normalize(cF+cX*n.x+cY*n.y);vec3 c=textureCube(uSkyC,d).rgb;float cov;vec3 s=stars(d,uAng);c=planet(d,c,cov);c+=s*(1.-cov);
 if(uFar>.5){float w=sf(d*vec3(1.1,2.2,1.1)+.3),h=d.y;c=mix(c,mix(vec3(.16,.14,.44),vec3(.50,.48,.92),smoothstep(.42,.66,w)),smoothstep(.20,-.03,h-(w-.5)*.35)*.85);}
 gl_FragColor=vec4(c,1.);}`,{cX:{value:V()},cY:{value:V()},cF:{value:V()},uJ:{value:new THREE.Vector2()},uAng:{value:.001},uFar:{value:0},uSkyC:{value:null},uPlanet:{value:new THREE.Vector4(PLANET.d.x,PLANET.d.y,PLANET.d.z,PLANET.r)}});
function rays(u,cam){const e=cam.matrixWorld.elements,p=cam.projectionMatrix.elements;u.cX.value.set(e[0],e[1],e[2]).multiplyScalar(1/p[0]);u.cY.value.set(e[4],e[5],e[6]).multiplyScalar(1/p[5]);u.cF.value.set(-e[8],-e[9],-e[10])}
function drawSky(cam,h,far,jx=0,jy=0){const u=mSky.uniforms;rays(u,cam);u.uAng.value=2*u.cY.value.length()/h;u.uFar.value=far;u.uJ.value.set(jx,jy);pass(mSky)}
const cubeRT=(s,mip)=>new THREE.WebGLCubeRenderTarget(s,{type:HF,generateMipmaps:mip,minFilter:mip?THREE.LinearMipmapLinearFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:mip});
let skyCube,envCube,cubeCam;
function bakeSky(){skyCube=cubeRT(isTouch?512:768,false);cubeCam=new THREE.CubeCamera(.5,6000,skyCube);cubeCam.coordinateSystem=renderer.coordinateSystem;cubeCam.updateCoordinateSystem();cubeCam.updateMatrixWorld(true);
  cubeCam.children.forEach((c,i)=>{c.updateProjectionMatrix();rays(mSkyBase.uniforms,c);renderer.setRenderTarget(skyCube,i);pass(mSkyBase)});mSky.uniforms.uSkyC.value=skyCube.texture;U.uEnv.value=skyCube.texture;envCube=cubeRT(256,true)}
/* what the stones around this place reflect: the real world seen from here */
function captureEnv(p){U.uEnv.value=skyCube.texture;cubeCam.position.copy(p);cubeCam.updateMatrixWorld(true);const n=leafMesh.geometry.instanceCount;leafMesh.geometry.instanceCount=n*.5|0;leafMat.uniforms.uSee.value=0;leafMat.uniforms.uBig.value=1.4;
  envCube.texture.generateMipmaps=false;cubeCam.children.forEach((c,i)=>{renderer.setRenderTarget(envCube,i);renderer.clear();drawSky(c,256,1);renderer.render(scene,c);if(i===5)envCube.texture.generateMipmaps=true;renderer.render(leafScene,c)});
  leafMesh.geometry.instanceCount=n;leafMat.uniforms.uBig.value=1;U.uEnv.value=envCube.texture}
/* the moon never moves, so its shadow is drawn once */
function bakeShadow(){const s=isTouch?2048:4096,rt=new THREE.WebGLRenderTarget(s,s,{depthBuffer:true,depthTexture:new THREE.DepthTexture(s,s,THREE.UnsignedIntType),minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
  const c=new THREE.OrthographicCamera(-390,390,390,-390,10,1500);c.position.copy(MOON).multiplyScalar(750).add(V(0,40,40));c.lookAt(0,40,40);c.updateMatrixWorld();
  U.uShM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  const o=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});renderer.setRenderTarget(rt);renderer.clear();const sv=shrubM.visible;shrubM.visible=false;scene.overrideMaterial=o;renderer.render(scene,c);scene.overrideMaterial=null;shrubM.visible=sv;
  const lm=leafMesh.material;leafMesh.material=leafShadowMat;leafShadowMat.uniforms.uBig.value=.85;renderer.render(leafScene,c);leafMesh.material=lm;renderer.setRenderTarget(null);U.uShT.value=rt.depthTexture}
/* ---------- air: haze, rays that fan out from the Tree, mist on the lake, and the sea of cloud ---------- */
const mFog=fsm(`uniform sampler2D tPrev;uniform float uFr,uKeep;uniform vec3 uDP;uniform vec3 pX,pY,pF;uniform vec4 uMis[6];${CAM}
float cn(vec3 p){return texture(n3,p).r*.55+texture(n3,p*2.37+.2).g*.27;}
float cloud(vec3 p,bool fine){float r=length(p.xz);if(r<330.)return 0.;float top=mix(-34.,105.,smoothstep(330.,950.,r))+130.*smoothstep(1000.,2600.,r);float big=texture(n3,vec3(p.xz*.00052,.37)+vec3(uT*.0003,0.,0.)).b;top+=(big-.45)*420.*smoothstep(330.,1000.,r);
 float h=(top-p.y)/190.;if(h<0.||p.y<-260.)return 0.;vec3 q=p*vec3(.00175,.0027,.00175)+vec3(uT*.0006,-uT*.0002,uT*.0004);float n=cn(q);if(fine)n+=texture(n3,q*5.7+.5).b*.115+texture(n3,q*13.+.1).a*.055;else n+=.085;
 return smoothstep(0.,.20,n-.60+min(h,1.)*.42-.10*smoothstep(.35,0.,h));}
void main(){
 float d=texture2D(tDepth,vUv).r;vec2 n=vUv*2.-1.;vec3 ray=cF+cX*n.x+cY*n.y;float len=length(ray);vec3 rd=ray/len,ro=cameraPosition;
 float t=d>=.99999?1e5:len*lz(d);
 if(rd.y<0.){for(int i=0;i<2;i++){float L=i==0?0.:37.6;float tw=(ro.y-L)/-rd.y;if(tw>0.&&tw<t&&length(ro.xz+rd.xz*tw)<(i==0?345.:112.))t=tw;}}
 float tm=min(t,2900.);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFr*.61803399);
 vec3 sum=vec3(0.);float T=1.,prev=0.;
 for(int i=0;i<STEPS;i++){float k=(float(i)+1.)/float(STEPS);float tt=tm*mix(k,k*k*k,.72);float dt=tt-prev;vec3 p=ro+rd*(prev+dt*j);float di=prev+dt*j;prev=tt;if(T<.02)break;
  float r=length(p.xz),re=length(p.xz*vec2(.77,1.));
  float nz=texture(n3,p*.0062+vec3(uT*.0020,-uT*.0008,uT*.0014)).r;
  float dens=(.00003+.00040*smoothstep(260.,1100.,di)*exp(-max(p.y,0.)/300.)+.00022*exp(-length(p-uTree-vec3(0.,-10.,0.))/70.)+.00024*exp(-max(p.y+20.,0.)/95.))*(.45+1.1*nz);
  // mist gathered round the foot of the cliffs
  float wn=texture(n3,p*vec3(.016,.030,.016)+vec3(uT*.004,-uT*.002,-uT*.003)).g*.65+texture(n3,p*vec3(.05,.08,.05)+vec3(uT*.008,-uT*.006,0.)).b*.35;
  if(p.y<60.&&r<345.&&r>86.){float b=smoothstep(215.,98.,re+(wn-.5)*90.);b*=b;float ht=3.+13.*b;dens+=(.0005+.015*b)*exp(-max(p.y,0.)/ht)*smoothstep(.40,.66,wn);}
  for(int f=0;f<6;f++){vec4 m=uMis[f];vec3 q=p-vec3(m.x,5.,m.y);q.y*=1.9;float g=exp(-dot(q,q)/(m.z*m.z));dens+=m.w*g*smoothstep(.34,.64,wn)*.017;}
  vec3 dt_=p-uTree;float td=length(dt_);vec3 dn=dt_/max(td,1.);
  // broken light: bright where a gap in the crown lets it out
  float ray_=smoothstep(.42,.68,texture(n3,dn*.95+vec3(uT*.0016,.1,.3)).g*.62+texture(n3,dn*2.6+vec3(.3,uT*.002,.7)).r*.38);
  vec3 glow=mix(vec3(.95,.60,1.),vec3(.42,.52,1.),smoothstep(30.,190.,td))*(.06+2.3*ray_*ray_)*.80/(1.+sq(td/56.))*breath();
  vec3 L=mix(uFogCol*1.15,vec3(.088,.120,.325),smoothstep(200.,1100.,di))+glow+lvol(p)*.30;
  // moonlight, cut into beams by the crown and the islands
  if(di<900.)L+=vec3(.075,.110,.215)*shadow1(p)*(.35+1.1*pow(max(dot(rd,uMoon)*.5+.5,0.),3.));
  L+=vec3(.30,.32,.70)*.62*clamp(dens*60.,0.,1.);
  float a=1.-exp(-dens*dt);sum+=T*a*L;T*=1.-a;
  if(di>150.){float c=cloud(p,true);if(c>.004){float s=cloud(p+uMoon*34.,false)*.55+cloud(p+uMoon*95.,false)*.45;float lit=exp(-s*2.3);
    float far=smoothstep(700.,2800.,di);vec3 cc=mix(vec3(.070,.082,.255),vec3(.47,.53,.92),lit)*(.72+.45*(1.-c));cc+=mix(vec3(.85,.45,.95),vec3(.45,.5,1.),smoothstep(300.,900.,td))*.50/(1.+sq(td/330.));cc=mix(cc,uFogCol*2.3+vec3(.02,.02,.06),far*.62);
    float ca=1.-exp(-c*dt*.020);sum+=T*ca*cc;T*=1.-ca;}}}
 vec4 o=vec4(sum,T);
 if(uKeep>0.){vec3 rp=rd*min(t,4000.)+uDP;vec3 q=vec3(dot(rp,pX)/dot(pX,pX),dot(rp,pY)/dot(pY,pY),dot(rp,pF));vec2 u=q.xy/max(q.z,1e-3)*.5+.5;if(q.z>0.&&all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){vec4 h=texture2D(tPrev,u);if(!any(isnan(h))&&abs(h.a-o.a)<.55)o=mix(o,h,uKeep);}}
 gl_FragColor=o;}`,{tDepth:FXU.tDepth,tPrev:{value:null},uFr:{value:0},uKeep:{value:0},uDP:{value:V()},pX:{value:V()},pY:{value:V()},pF:{value:V()},uMis:{value:[...Array(6)].map(()=>new THREE.Vector4(0,0,1,0))},...uCam},{STEPS:22});
/* soft contact shade: the radius grows with distance, so a pebble and a cliff both sit on the ground */
const mAO=fsm(`uniform vec2 uR;uniform float uFr;${CAM}
vec3 P(vec2 u){float z=lz(texture2D(tDepth,u).r);vec2 n=u*2.-1.;return vec3(n.x*length(cX),n.y*length(cY),-1.)*z;}
void main(){float d0=texture2D(tDepth,vUv).r;if(d0>=.99999){gl_FragColor=vec4(1.,6000.,0.,1.);return;}vec3 p=P(vUv);vec2 e=1./uR;vec3 a=P(vUv+vec2(e.x,0.))-p,b=p-P(vUv-vec2(e.x,0.)),c=P(vUv+vec2(0.,e.y))-p,d=p-P(vUv-vec2(0.,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
 float R=clamp(-p.z*.035,.45,9.);vec2 rr=min(vec2(R/length(cX),R/length(cY))/(-p.z)*.5,vec2(.1));float an=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583)))+uFr*.618)*6.283,o=0.;
 for(int i=0;i<9;i++){float k=(float(i)+.5)/9.;float q=an+float(i)*2.399;vec3 v=(P(vUv+vec2(cos(q),sin(q))*rr*k)-p)/R;float vv=dot(v,v);o+=max(0.,dot(v,n)-.03)/(vv+.04)*max(0.,1.-vv*.3)*.26;}
 gl_FragColor=vec4(clamp(1.-o*.75,0.,1.),-p.z,0.,1.);}`,{uR:{value:new THREE.Vector2()},uFr:{value:0},tDepth:FXU.tDepth,...uCam});
const mBlur=fsm(`uniform sampler2D t;uniform vec2 uR;void main(){vec2 c=texture2D(t,vUv).rg;float s=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=texture2D(t,vUv+(vec2(x,y)+.5)/uR).rg;float k=1./(.02+abs(q.g-c.g)/(c.g*.04+.02));s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`,{t:{value:null},uR:{value:new THREE.Vector2()}});
const mComb=fsm(`uniform sampler2D tAO;uniform float uAO;uniform sampler2D t,tF;uniform vec2 uF,uNF;uniform highp sampler2D tDepth;float lz(float d){return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);}
void main(){vec3 c=texture2D(t,vUv).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0.);c=clamp(c,0.,24.);{float ao=texture2D(tAO,vUv).r,l=dot(c,vec3(.3,.5,.2));c*=mix(vec3(1.),mix(vec3(.16,.19,.34),vec3(1.),ao),uAO*(1.-smoothstep(.35,1.4,l)));}
 // the mist is thinner than the picture: take it only from neighbours that stand as far away as this point
 float z0=1./lz(texture2D(tDepth,vUv).r);vec4 f=vec4(0.);float ww=0.;vec2 g=floor(vUv/uF-.5);
 for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec2 u=(g+vec2(x,y)+.5)*uF;float z=1./lz(texture2D(tDepth,u).r);vec2 d=(u-vUv)/uF;float w=exp(-dot(d,d)*.55)/(.002+abs(z-z0)/(max(z,z0)+1e-4));f+=texture2D(tF,u)*w;ww+=w;}f/=ww;
 gl_FragColor=vec4(c*f.a+f.rgb,1.);}`,{t:{value:null},tF:{value:null},uF:{value:new THREE.Vector2()},tDepth:FXU.tDepth,uNF:FXU.uNF,tAO:{value:null},uAO:{value:1}});
/* the eye never travels while it looks, so turning can be undone exactly: history gives every leaf many samples */
const mTaa=fsm(`uniform highp sampler2D tDepth;uniform vec2 uNF;uniform vec3 uDP;float lz(float d){return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);}uniform sampler2D t,tPrev;uniform vec2 uR,uJ;uniform float uKeep;uniform vec3 cX,cY,cF,pX,pY,pF;
vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 it(vec3 c){return c/max(1e-3,1.-max(c.r,max(c.g,c.b)));}
void main(){vec2 e=1./uR;vec3 m=vec3(0.),s=vec3(0.),c0=vec3(0.);float w0=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 c=tm(texture2D(t,vUv+vec2(x,y)*e).rgb);m+=c;s+=c*c;vec2 o=vec2(x,y)-uJ;float w=exp(-dot(o,o)*2.1);c0+=c*w;w0+=w;}
 c0/=w0;m/=9.;s=sqrt(max(s/9.-m*m,0.));vec3 o=c0;
 if(uKeep>0.){vec2 n=vUv*2.-1.;float dz=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)dz=min(dz,texture2D(tDepth,vUv+vec2(x,y)*e).r);vec3 rd=(cF+cX*n.x+cY*n.y)*(dz>=.99999?5000.:lz(dz))+uDP;vec3 q=vec3(dot(rd,pX)/dot(pX,pX),dot(rd,pY)/dot(pY,pY),dot(rd,pF));vec2 u=q.xy/max(q.z,1e-3)*.5+.5;if(q.z>0.&&all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){vec3 h=tm(texture2D(tPrev,u).rgb);h=clamp(h,m-s*1.5,m+s*1.5);o=mix(c0,h,uKeep);}}
 gl_FragColor=vec4(it(min(o,vec3(.985))),1.);}`,{t:{value:null},tPrev:{value:null},uR:{value:new THREE.Vector2()},uJ:{value:new THREE.Vector2()},uKeep:{value:0},uDP:mFog.uniforms.uDP,tDepth:FXU.tDepth,pX:mFog.uniforms.pX,pY:mFog.uniforms.pY,pF:mFog.uniforms.pF,...uCam});
const mDown=fsm(`uniform sampler2D t;uniform vec2 uR;uniform float uF;
vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o/uR).rgb;if(uF>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.55,1.7,l);c/=1.+l*.10;}return c;}
void main(){vec3 c=s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125+(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625;gl_FragColor=vec4(c,1.);}`,{t:{value:null},uR:{value:new THREE.Vector2()},uF:{value:0}});
const mUp=fsm(`uniform sampler2D t,b;uniform vec2 uR;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+vec2(x,y)/uR).rgb*w;}gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*.9,1.);}`,{t:{value:null},b:{value:null},uR:{value:new THREE.Vector2()}});
const mSoft=fsm(`uniform sampler2D t;uniform vec2 uR;void main(){vec3 c=vec3(0.);float w=0.;for(int i=0;i<14;i++){float a=float(i)*2.39996,r=sqrt((float(i)+.5)/14.)*2.4;vec3 s=texture2D(t,vUv+vec2(cos(a),sin(a))*r/uR).rgb;float k=1.+dot(s,vec3(.5));c+=s*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`,{t:{value:null},uR:{value:new THREE.Vector2()}});
const mOut=fsm(`uniform sampler2D tDof;uniform highp sampler2D tDepth;uniform vec2 uNF,uFoc;uniform sampler2D t,b;uniform float uFade,uExp;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 q=vUv-.5;vec2 ca=q*dot(q,q)*.0022;vec3 c=vec3(texture2D(t,vUv-ca).r,texture2D(t,vUv).g,texture2D(t,vUv+ca).b);
 {vec2 e=1./vec2(textureSize(t,0));vec3 a=texture2D(t,vUv+vec2(e.x,0.)).rgb,b0=texture2D(t,vUv-vec2(e.x,0.)).rgb,d=texture2D(t,vUv+vec2(0.,e.y)).rgb,f=texture2D(t,vUv-vec2(0.,e.y)).rgb;vec3 lo=min(min(a,b0),min(d,f)),hi=max(max(a,b0),max(d,f));c=clamp(c+(c-(a+b0+d+f)*.25)*.55,min(lo,c)*.92,max(hi,c)*1.06);}
 if(uFoc.y>0.){float z=uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*texture2D(tDepth,vUv).r);float k=clamp(abs(1./z-1./uFoc.x)*uFoc.y-.07,0.,1.);c=mix(c,texture2D(tDof,vUv).rgb,smoothstep(0.,.45,k)*.88);}
 c+=texture2D(b,vUv).rgb*.13;c*=uExp;{float m=max(c.r,max(c.g,c.b));c/=1.+max(m-.95,0.)*.38;}c*=uFade;c=aces(c);float l=dot(c,vec3(.25,.6,.15));c=max(mix(vec3(l),c,.97),0.);c=pow(c,vec3(1./2.2));
 c=mix(c,c*c*(3.-2.*c),.80);c=pow(c,vec3(1.16));l=dot(c,vec3(.25,.6,.15));c+=vec3(.002,.008,.030)*(1.-smoothstep(0.,.5,l))*uFade;
 c*=mix(1.,.70,smoothstep(.34,.84,length(q*vec2(1.,.92))));
 c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.014*(1.-l*.6);gl_FragColor=vec4(max(c,0.),1.);}`,{tDof:{value:null},tDepth:FXU.tDepth,uNF:FXU.uNF,uFoc:{value:new THREE.Vector2(100,0)},t:{value:null},b:{value:null},uFade:{value:1},uExp:{value:1.16}});
const mBehind=fsm(CAM+`uniform sampler2D t;void main(){float d=texture2D(tDepth,vUv).r;vec2 n=vUv*2.-1.;float dist=d>=.99999?9999.:lz(d)*length(cF+cX*n.x+cY*n.y);vec3 c=texture2D(t,vUv).rgb;if(any(isnan(c))||any(isinf(c)))c=uFogCol;gl_FragColor=vec4(c,dist);gl_FragDepth=d;}`,{t:{value:null},tDepth:FXU.tDepth,...uCam});
mBehind.depthTest=true;mBehind.depthWrite=true;mBehind.depthFunc=THREE.AlwaysDepth;
let W=0,H_=0,rtA,rtA2,rtD1,rtD2,rtD3,rtO,rtC,rtR,rtF,rtF2,rtT,rtT2,rtH,rtB,rtFr,bloom=[],ups=[],hist=0,frameN=0;
function sizeRT(w,h){w=max(32,w|0);h=max(32,h|0);if(w===W&&h===H_&&rtO)return;W=w;H_=h;for(const r of[rtA,rtA2,rtD1,rtD2,rtD3,rtB,rtFr,rtO,rtC,rtR,rtF,rtF2,rtT,rtT2,rtH,...bloom,...ups])if(r)r.dispose();renderer.setSize(W,H_,false);
  const dt=new THREE.DepthTexture(W,H_,THREE.UnsignedIntType);rtO=mkRT(W,H_,{depthBuffer:true,depthTexture:dt});FXU.tDepth.value=dt;rtC=mkRT(W,H_);rtH=mkRT(W,H_);rtT=mkRT(W,H_);rtT2=mkRT(W,H_);
  const k=[.5,.6,.75][Q.lv];rtB=mkRT(W*k,H_*k,{depthBuffer:true});rtFr=mkRT(W*k,H_*k,{depthBuffer:true,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
  rtR=mkRT(W*Q.refl,H_*Q.refl,{depthBuffer:true});rtF=mkRT(W/2,H_/2);rtF2=mkRT(W/2,H_/2);{const o={minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter};rtA=mkRT(W/2,H_/2,o);rtA2=mkRT(W/2,H_/2)}rtD1=mkRT(W/2,H_/2);rtD2=mkRT(W/4,H_/4);rtD3=mkRT(W/4,H_/4);
  bloom=[];ups=[];let x=W,y=H_;for(let i=0;i<6;i++){x>>=1;y>>=1;if(min(x,y)<4)break;bloom.push(mkRT(x,y));ups.push(mkRT(x,y))}FXU.uRes.value.set(W,H_);hist=0}
const reflCam=new THREE.PerspectiveCamera(),_fw=V(),_up=V();const _rm=new THREE.Matrix4(),_pp=V();let mirrorY=0,leafN=0,shrubN=0;
function cull(cam,rf){const p=cam.position;for(const e of CULL)if(e.lod){const near=!rf&&hypot(p.x-e.c.x,p.y-e.c.y,p.z-e.c.z)-e.r<[35,60,95][Q.lv];e.m.visible=near;e.lod.visible=!near}}
const see=v=>{cryMat.uniforms.uSee.value=v;leafMat.uniforms.uSee.value=v;for(const m of STONES)m.uniforms.uSee.value=v};
const HAL=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=floor(i/b)}return r-.5};
function renderFrame(){frameN++;camera.updateProjectionMatrix();camera.updateMatrixWorld();renderer.info.reset();
  const pu=mFog.uniforms;pu.pX.value.copy(uCam.cX.value);pu.pY.value.copy(uCam.cY.value);pu.pF.value.copy(uCam.cF.value);rays(uCam,camera);pu.uDP.value.copy(camera.position).sub(_pp);_pp.copy(camera.position);const e=camera.matrixWorld.elements,th=Math.tan(camera.fov*PI/360),kp=hist?min(pu.pF.value.distanceTo(uCam.cF.value)+abs(pu.pX.value.length()-uCam.cX.value.length())>.0012?.78:.90,hist/(hist+1)):0;
  // mirrored world for the water nearest the eye
  const cp=camera.position,my=mirrorY;_fw.set(-e[8],-e[9],-e[10]);_up.set(e[4],e[5],e[6]);reflCam.position.set(cp.x,2*my-cp.y,cp.z);reflCam.up.set(_up.x,-_up.y,_up.z);reflCam.lookAt(cp.x+_fw.x,2*my-cp.y-_fw.y,cp.z+_fw.z);reflCam.updateMatrixWorld();reflCam.projectionMatrix.copy(camera.projectionMatrix);reflCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  const wu=waterMat.uniforms;_rm.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);
  const lg=leafMesh.geometry,sg=shrubM.geometry;if(Q.lv>1||frameN&1||hist<2){wu.uLevel.value=my;wu.uRM.value.copy(_rm);cull(camera,1);sg.instanceCount=shrubN*.3|0;shrubM.material.uniforms.uBig.value=1.7;
  U.uClip.value=my-.15;see(0);renderer.setRenderTarget(rtR);renderer.clear();drawSky(reflCam,rtR.height,1);renderer.render(scene,reflCam);renderer.render(gemScene,reflCam);lg.instanceCount=leafN*.4|0;leafMat.uniforms.uBig.value=1.5;renderer.render(leafScene,reflCam);
  sheetMat.depthTest=true;FXU.uSoft.value=0;renderer.render(fxScene,reflCam);sheetMat.depthTest=false;FXU.uSoft.value=1;sg.instanceCount=shrubN;shrubM.material.uniforms.uBig.value=1}cull(camera);
  lg.instanceCount=leafN*LV[Q.lv].leaf|0;leafMat.uniforms.uBig.value=1/sqrt(LV[Q.lv].leaf);U.uClip.value=-1e4;
  const ji=frameN%16+1,jx=HAL(ji,2),jy=HAL(ji,3);camera.projectionMatrix.elements[8]-=jx*2/W;camera.projectionMatrix.elements[9]-=jy*2/H_;
  renderer.setRenderTarget(rtO);renderer.clear();drawSky(camera,H_,0,jx*2/W,jy*2/H_);renderer.render(scene,camera);
  {const peel=Q.lv>0;if(peel){renderer.setRenderTarget(rtFr);renderer.clear();loScene.overrideMaterial=frontInfoMat;renderer.render(loScene,camera);loScene.overrideMaterial=null}
    renderer.setRenderTarget(rtB);renderer.clear();mBehind.uniforms.t.value=rtO.texture;pass(mBehind,rtB);if(peel){const u=behindMat.uniforms;u.uFrontT.value=rtFr.texture;u.uRes.value.set(rtB.width,rtB.height);renderer.render(loScene,camera)}
    see(1);const u=cryMat.uniforms;u.uPV.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);for(const m of[cryMat,leafMat,...STONES]){m.uniforms.uBehind.value=rtB.texture;m.uniforms.uRes.value.set(W,H_)}
    renderer.setRenderTarget(rtO);renderer.render(leafScene,camera);renderer.render(gemScene,camera)}
  mCopy.uniforms.t.value=rtO.texture;pass(mCopy,rtC);
  wu.tDepth.value=FXU.tDepth.value;wu.tScene.value=rtO.texture;wu.tRefl.value=rtR.texture;wu.uRes.value.set(W,H_);wu.uInvPV.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).invert();renderer.setRenderTarget(rtC);renderer.render(waterScene,camera);
  FXU.uPx.value=H_/(2*th);pu.tPrev.value=rtF2.texture;pu.uFr.value=frameN%64;pu.uKeep.value=kp;pass(mFog,rtF);
  if(Q.lv>0){mAO.uniforms.uR.value.set(rtA.width,rtA.height);mAO.uniforms.uFr.value=frameN%32;pass(mAO,rtA);mBlur.uniforms.t.value=rtA.texture;mBlur.uniforms.uR.value.set(rtA.width,rtA.height);pass(mBlur,rtA2)}mComb.uniforms.tAO.value=rtA2.texture;mComb.uniforms.uAO.value=Q.lv>0?1:0;
  mComb.uniforms.t.value=rtC.texture;mComb.uniforms.tF.value=rtF.texture;mComb.uniforms.uF.value.set(1/rtF.width,1/rtF.height);pass(mComb,rtH);renderer.render(fxScene,camera);renderer.render(fxMid,camera);
  {const u=mTaa.uniforms;u.t.value=rtH.texture;u.tPrev.value=rtT2.texture;u.uR.value.set(W,H_);u.uJ.value.set(jx,jy);u.uKeep.value=kp;pass(mTaa,rtT)}
  mCopy.uniforms.t.value=rtT.texture;pass(mCopy,rtH);let s=rtF;rtF=rtF2;rtF2=s;s=rtT;rtT=rtT2;rtT2=s;hist++;
  FXU.uPx.value=H_/(2*th);camera.updateProjectionMatrix();renderer.render(fxFront,camera); // these are drawn after the frames are settled, so without the sub-pixel shake
  let src=rtH;bloom.forEach((b,i)=>{mDown.uniforms.t.value=src.texture;mDown.uniforms.uR.value.set(src.width,src.height);mDown.uniforms.uF.value=i?0:1;pass(mDown,b);src=b});
  for(let i=bloom.length-2;i>=0;i--){const q=i===bloom.length-2?bloom[i+1]:ups[i+1];mUp.uniforms.t.value=q.texture;mUp.uniforms.b.value=bloom[i].texture;mUp.uniforms.uR.value.set(q.width,q.height);pass(mUp,ups[i])}
  {const f=mOut.uniforms.uFoc.value;f.set(FOCUS[viewI][0],Q.lv>0?FOCUS[viewI][1]:0);if(f.y>0){const dn=(a,b)=>{mDown.uniforms.t.value=a.texture;mDown.uniforms.uR.value.set(a.width,a.height);mDown.uniforms.uF.value=0;pass(mDown,b)};dn(rtH,rtD1);dn(rtD1,rtD2);mSoft.uniforms.t.value=rtD2.texture;mSoft.uniforms.uR.value.set(rtD2.width,rtD2.height);pass(mSoft,rtD3);mOut.uniforms.tDof.value=rtD3.texture}}
  mOut.uniforms.t.value=rtH.texture;mOut.uniforms.b.value=ups[0].texture;pass(mOut,null)}
