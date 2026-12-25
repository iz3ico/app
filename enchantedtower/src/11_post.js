/* ---------- lights ---------- */
const sun=new THREE.DirectionalLight(0xffc57a,6.6);
{const t=V(0,8,-52);sun.target.position.copy(t);sun.position.copy(t).addScaledVector(SUN,120);scene.add(sun,sun.target);sun.castShadow=true;const c=sun.shadow.camera;c.left=-46;c.right=46;c.top=46;c.bottom=-46;c.near=10;c.far=260;sun.shadow.bias=-.0004;sun.shadow.normalBias=.05;sun.shadow.radius=2}
const fill=new THREE.DirectionalLight(0xffd2a0,0);fill.position.set(-.6,.45,-.66);scene.add(fill);
const hemi=new THREE.HemisphereLight(0xb8c8e0,0x6a5226,1.1);scene.add(hemi);
function buildEnv(){const es=new THREE.Scene();es.add(new THREE.Mesh(new THREE.SphereGeometry(10,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{uS:{value:SUN}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;uniform vec3 uS;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.5,.62,.7),vec3(.2,.38,.8),smoothstep(0.,.9,n.y));
    float trees=smoothstep(.45,.15,n.y+.1*sin(atan(n.x,n.z)*9.)+.06*sin(atan(n.x,n.z)*23.));c=mix(c,vec3(.075,.11,.03),trees);c=mix(c,vec3(.1,.085,.035),smoothstep(0.,-.3,n.y));
    c+=vec3(1.,.72,.38)*(pow(max(0.,dot(n,uS)),8.)*1.3+pow(max(0.,dot(n,uS)),200.)*6.);gl_FragColor=vec4(c,1.);}`})));
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(es,.02).texture;pm.dispose()}

/* ---------- sky with slowly drifting cloud ---------- */
const sky=new THREE.Mesh(new THREE.SphereGeometry(1,32,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{uT:U.t,uS:{value:SUN}},
  vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:`precision highp float;varying vec3 d;uniform float uT;uniform vec3 uS;${NOISE}
  float cl(vec3 p){return vn(p)*.5+vn(p*2.1+3.)*.25+vn(p*4.3+7.)*.13+vn(p*9.1)*.07+vn(p*19.)*.05;}
  void main(){vec3 n=normalize(d);float y=max(n.y,0.);
    vec3 c=mix(vec3(.66,.84,.95),vec3(.16,.45,.86),smoothstep(0.,.75,y));float sd=max(0.,dot(n,uS));c+=vec3(.5,.34,.14)*pow(sd,3.);
    vec2 p=n.xz/(y+.22)*2.3;vec3 q=vec3(p*vec2(1.,1.9)+vec2(uT*.006,uT*.002),uT*.004);float D=cl(q),D2=cl(q+vec3(.28,-.06,0.));
    float cov=smoothstep(.49,.74,D);vec3 cc=mix(vec3(.6,.68,.8),vec3(1.12,1.04,.9),clamp(.55+(D-D2)*3.,0.,1.));
    c=mix(c,cc,cov*.85*smoothstep(.02,.2,y));gl_FragColor=vec4(c,1.);}`}));
sky.frustumCulled=false;sky.renderOrder=1000;scene.add(sky);

/* ---------- fullscreen helpers ---------- */
const fsCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fsGeo=new THREE.BufferGeometry();
fsGeo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
const fsMesh=new THREE.Mesh(fsGeo);fsMesh.frustumCulled=false;const fsScene=new THREE.Scene();fsScene.add(fsMesh);
const FSV='varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const fsMat=(fs,u={},d={})=>new THREE.ShaderMaterial({vertexShader:FSV,fragmentShader:fs,uniforms:u,defines:d,depthTest:false,depthWrite:false,toneMapped:false});
function pass(mat,rt){fsMesh.material=mat;renderer.setRenderTarget(rt);renderer.render(fsScene,fsCam)}

/* ---------- AO, light shafts, aerial haze, bloom, grade ---------- */
const uView={uH:{value:new THREE.Vector2(1,1)},uS0:{value:new THREE.Vector2()},uNF:{value:new THREE.Vector2(.5,900)},tDepth:{value:null}};
const LIB=`precision highp float;varying vec2 vUv;uniform highp sampler2D tDepth;uniform vec2 uH,uS0,uNF;
float lz(float d){return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);}
vec3 rayAt(vec2 u){return vec3(uS0+(u*2.-1.)*uH,-1.);}
vec3 posAt(vec2 u){return rayAt(u)*lz(texture2D(tDepth,u).r);}`;
const mAO=fsMat(LIB+`uniform vec2 uR;
 void main(){float d0=texture2D(tDepth,vUv).r;if(d0>=.99999){gl_FragColor=vec4(1.);return;}vec3 p=posAt(vUv);vec2 e=1./uR;
 vec3 a=posAt(vUv+vec2(e.x,0.))-p,b=p-posAt(vUv-vec2(e.x,0.)),c=posAt(vUv+vec2(0.,e.y))-p,d=p-posAt(vUv-vec2(0.,e.y));vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(d.z)?c:d;vec3 n=normalize(cross(dx,dy));
 float R=clamp(-p.z*.022,.35,2.2);vec2 rr=R/(-p.z)*.5/uH;vec2 g=mod(gl_FragCoord.xy,4.);float an=(g.x*4.+g.y)*.3927;float o=0.;
 for(int i=0;i<12;i++){float k=(float(i)+.5)/12.;float q=an+float(i)*2.399;vec3 v=posAt(vUv+vec2(cos(q),sin(q))*rr*k)-p;float vv=dot(v,v);o+=max(0.,dot(v,n)-.02-.0016*-p.z)/(vv+.03*R)*max(0.,1.-vv/(R*R*1.6))*R*.36;}
 gl_FragColor=vec4(clamp(1.-o*.7,0.,1.),-p.z,0.,1.);}`,{...uView,uR:{value:new THREE.Vector2()}});
const mBlur=fsMat(`precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 uR;void main(){vec2 c=texture2D(t,vUv).rg;float s=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=texture2D(t,vUv+(vec2(x,y)+.5)/uR).rg;float k=1./(.02+abs(q.g-c.g)/(c.g*.03+.02));s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`,{t:{value:null},uR:{value:new THREE.Vector2()}});
const mShaft=fsMat(`#include <packing>
 `+LIB+`uniform sampler2D tSh;uniform mat4 uSM,uCam;uniform vec3 uSun;${NOISE}
 void main(){float d0=texture2D(tDepth,vUv).r;vec3 ray=rayAt(vUv);float len=length(ray);float t1=min(d0>=.99999?150.:lz(d0)*len,150.);vec3 rd=normalize((uCam*vec4(ray,0.)).xyz);vec3 ro=uCam[3].xyz;
 vec3 e1=normalize(cross(uSun,vec3(0,0,1))),e2=cross(uSun,e1);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float t0=14.;float ds=max(0.,t1-t0)/40.;float acc=0.;
 for(int i=0;i<40;i++){vec3 p=ro+rd*(t0+ds*(float(i)+j));vec4 sc=uSM*vec4(p,1.);vec3 s=sc.xyz/sc.w;float lit=1.;
  if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.)lit=step(s.z-.002,unpackRGBAToDepth(texture2D(tSh,s.xy)));
  vec2 q=vec2(dot(p,e1),dot(p,e2));float st=smoothstep(.46,.72,vn(vec3(q*.16,.5))*.65+vn(vec3(q*.47,3.))*.35);
  float dens=(.35+.65*smoothstep(35.,110.,(t0+ds*(float(i)+j))/len))*exp(-max(p.y-6.,0.)/34.);
  acc+=lit*st*dens*ds;}
 gl_FragColor=vec4(acc*.014,0.,0.,1.);}`,{...uView,tSh:{value:null},uSM:{value:new THREE.Matrix4()},uCam:{value:new THREE.Matrix4()},uSun:{value:SUN}});
const mSoft=fsMat(`precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 uR;void main(){float s=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++)s+=texture2D(t,vUv+vec2(x,y)*1.3/uR).r;gl_FragColor=vec4(s/25.,0.,0.,1.);}`,{t:{value:null},uR:{value:new THREE.Vector2()}});
const mComp=fsMat(LIB+`uniform sampler2D tC,tAO,tShaft;uniform mat4 uCam;uniform vec3 uSun;uniform float uT,uGlow;${NOISE}
 void main(){vec3 c=min(max(texture2D(tC,vUv).rgb,0.),vec3(40.));float d=texture2D(tDepth,vUv).r;bool sk=d>=.99999;vec3 ray=rayAt(vUv);vec3 rd=normalize((uCam*vec4(ray,0.)).xyz);vec3 ro=uCam[3].xyz;float z=lz(d);float t=sk?190.:z*length(ray);
 if(!sk){float ao=texture2D(tAO,vUv).r;float l=dot(c,vec3(.3,.5,.2));c*=mix(vec3(ao)*mix(vec3(.9,.95,1.05),vec3(1.),ao),vec3(1.),smoothstep(.7,3.,l)*.7);}
 float mu=max(0.,dot(rd,uSun));vec3 p=ro+rd*t;
 // aerial perspective: blue-green in the shade, gold toward the sun
 float Hs=38.;float od=mix(.3,1.,uGlow)*(.0058+.0045*smoothstep(-.05,.4,rd.x))*max(0.,t-34.)*exp(-max(p.y-4.,0.)/Hs);
 vec3 fc=mix(vec3(.22,.29,.25),vec3(1.0,.70,.34),clamp(pow(mu,2.2)*1.25+smoothstep(-.1,.5,rd.x)*.35,0.,1.));
 float T=exp(-od);if(sk){T=1.-(1.-T)*exp(-max(rd.y,0.)*7.)*.9;}c=c*T+fc*(1.-T);
 // shafts of sunlight, breathing slowly
 float sh=texture2D(tShaft,vUv).r;float br=.8+.4*vn(vec3(vUv*vec2(3.,5.)+vec2(uT*.035,uT*.021),uT*.05));
 c+=vec3(1.,.70,.33)*uGlow*sh*br*(.42+1.2*pow(mu,3.)+.55*smoothstep(-.15,.4,rd.x))*(sk?.4:1.);
 gl_FragColor=vec4(c,1.);}`,{...uView,tC:{value:null},tAO:{value:null},tShaft:{value:null},uCam:{value:new THREE.Matrix4()},uSun:{value:SUN},uT:U.t,uGlow:{value:1}});
const mDown=fsMat(`precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 uR;uniform float uF;vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o/uR).rgb;return uF>.5?max(c-.75,0.)/(1.+max(c.r,max(c.g,c.b))*.2):c;}void main(){vec3 c=s(vec2(0.))*.125;c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;c+=(s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0)))*.0625;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;gl_FragColor=vec4(c,1.);}`,{t:{value:null},uR:{value:new THREE.Vector2()},uF:{value:0}});
const mUp=fsMat(`precision highp float;varying vec2 vUv;uniform sampler2D t,b;uniform vec2 uR;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+vec2(x,y)/uR).rgb*w;}gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*.9,1.);}`,{t:{value:null},b:{value:null},uR:{value:new THREE.Vector2()}});
const mOut=fsMat(`precision highp float;varying vec2 vUv;uniform sampler2D t,b;uniform vec2 uR;uniform float uFade;
 vec3 aces(vec3 x){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
 void main(){vec3 c=texture2D(t,vUv).rgb;c+=texture2D(b,vUv).rgb*.085;c*=1.02*(1.-.3*smoothstep(.34,0.,vUv.y));vec2 q=vUv-.5;c*=mix(1.,.62,smoothstep(.34,.82,length(q*vec2(1.05,.95))));
 c=aces(c*1.36);float l=dot(c,vec3(.25,.62,.13));c=mix(vec3(l),c,1.07);
 c*=mix(vec3(.96,.99,1.03),vec3(1.09,1.0,.87),smoothstep(.02,.5,l));
 c=pow(max(c,0.),vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.16);
 float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);c+=(g-.5)/255.;gl_FragColor=vec4(c*uFade,1.);}`,{t:{value:null},b:{value:null},uR:{value:new THREE.Vector2()},uFade:{value:0}});

/* ---------- drifting petals and motes in the light ---------- */
function particles(n,petal){const r=RNG(petal?31:32),base=new THREE.PlaneGeometry(1,1),g=new THREE.InstancedBufferGeometry();g.index=base.index;g.setAttribute('position',base.attributes.position);g.setAttribute('uv',base.attributes.uv);
  const a=new Float32Array(n*4),b=new Float32Array(n*4);for(let i=0;i<n;i++){const d=petal?r.r(14,58):r.r(9,62);const p=at(r.r(-60,1090),petal?r.r(500,1650):r.r(300,1700),d);a.set([p.x,p.y,p.z,r()],i*4);b.set([r(),r(),r(),r()],i*4)}
  g.setAttribute('aP',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('aR',new THREE.InstancedBufferAttribute(b,4));g.instanceCount=n;
  const m=new THREE.ShaderMaterial({uniforms:{uT:U.t,tDepth:uView.tDepth,uNF:uView.uNF,uRes:{value:new THREE.Vector2()}},transparent:true,depthTest:false,depthWrite:false,blending:petal?THREE.NormalBlending:THREE.AdditiveBlending,side:THREE.DoubleSide,defines:petal?{PETAL:1}:{},
    vertexShader:`attribute vec4 aP,aR;uniform float uT;varying vec2 vU;varying float vZ,vK;varying vec4 vR;
    void main(){vU=uv;vR=aR;vec3 c=aP.xyz;float t=uT;
    #ifdef PETAL
     float fall=mod(t*(.22+.3*aR.x)+aP.w*14.,14.);c.y=aP.y+7.-fall;c.x+=sin(t*(.5+aR.y)+aP.w*20.)*1.1+fall*.25-1.7;c.z+=cos(t*(.4+aR.z)+aP.w*11.)*.8;
     float s=.05+.05*aR.w;float a=t*(1.+aR.y*2.)+aP.w*9.,b=t*(.7+aR.z)+aP.w*5.;vec3 q=vec3(position.x*s,position.y*s*.7,0.);q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),0.);q=vec3(q.x,q.y*cos(b),q.y*sin(b));vec4 mv=viewMatrix*vec4(c+q,1.);vK=smoothstep(0.,1.5,fall)*smoothstep(14.,12.,fall)*(.55+.45*abs(cos(b)));
    #else
     c+=vec3(sin(t*.11*(1.+aR.x)+aP.w*30.),sin(t*.09*(1.+aR.y)+aP.w*17.),cos(t*.1*(1.+aR.z)+aP.w*23.))*1.3;float s=.02+.035*aR.w*aR.w;vec4 mv=viewMatrix*vec4(c,1.);mv.xy+=position.xy*s;vK=pow(.5+.5*sin(t*(.4+aR.x)+aP.w*40.),3.);
    #endif
     vZ=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`precision highp float;uniform highp sampler2D tDepth;uniform vec2 uRes,uNF;varying vec2 vU;varying float vZ,vK;varying vec4 vR;
    void main(){float d=texture2D(tDepth,gl_FragCoord.xy/uRes).r;float z=uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);if(vZ>z)discard;vec2 q=vU*2.-1.;
    #ifdef PETAL
     if(length(q*vec2(1.,1.15+.3*q.x))>1.)discard;vec3 c=mix(vec3(1.1,.62,.7),vec3(1.25,1.1,.95),step(.55,vR.x));gl_FragColor=vec4(c*(.75+.25*vU.y),vK*.92);
    #else
     float a=smoothstep(1.,.1,length(q));gl_FragColor=vec4(vec3(1.6,1.2,.62)*a*vK*.8,1.);
    #endif
    }`});
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;fx.add(mesh);return m}
