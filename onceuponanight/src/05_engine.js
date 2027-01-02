/* ---------- renderer / scene ---------- */
const QS=new URLSearchParams(location.search);
const LOWQ=isTouch||QS.has('lite');
const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false,stencil:false,depth:false});
renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.autoClear=false;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
const ANISO=min(8,renderer.capabilities.getMaxAnisotropy());
const scene=new THREE.Scene(),fx=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(40,1,.6,9000);
const U={t:{value:0}};
const TX={};
async function loadTex(name,file,srgb){const img=await new THREE.ImageLoader().loadAsync('assets/'+file);const t=new THREE.Texture(img);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=ANISO;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;TX[name]=t}
const loadAssets=()=>Promise.all([loadTex('rockC','rock_c.jpg',1),loadTex('rockN','rock_n.jpg'),loadTex('groundC','ground_c.jpg',1),loadTex('groundN','ground_n.jpg'),loadTex('barkC','bark_c.jpg',1),loadTex('barkN','bark_n.jpg')]);

/* the moon seen in the concept painting: pixel (392,395), focal 1400, horizon row 610 */
const MOON=V(-250/1400,215/1400,-1).normalize();

/* ---------- warm lamps: analytic near ones + a baked top-down glow map for the whole kingdom ---------- */
const LN=LOWQ?20:40;
const uLamp={value:[...Array(LN)].map(()=>new THREE.Vector4())},uLampC={value:[...Array(LN)].map(()=>new THREE.Vector4(1,.55,.2,1))};
const LAMPS=[]; // {p,c,i,r,flick,glow}
const addLamp=(p,o={})=>{const l={p:p.clone(),c:o.c||[1,.52,.18],i:o.i??3,r:o.r??11,flick:o.flick??.06,glow:o.glow??1,map:o.map??1,halo:o.halo??0};LAMPS.push(l);return l};
const GB={x0:-460,z0:-760,w:920,h:900,n:512};
const glowData=new Float32Array(GB.n*GB.n*4);
const glowTex=new THREE.DataTexture(new Uint16Array(GB.n*GB.n*4),GB.n,GB.n,THREE.RGBAFormat,THREE.HalfFloatType);
glowTex.magFilter=glowTex.minFilter=THREE.LinearFilter;glowTex.needsUpdate=true;
const uGlow={value:glowTex},uGB={value:new THREE.Vector4(GB.x0,GB.z0,1/GB.w,1/GB.h)};
function bakeGlow(){const W=new Float32Array(GB.n*GB.n),px=GB.w/GB.n,pz=GB.h/GB.n;glowData.fill(0);
  for(const l of LAMPS){if(!l.map)continue;const R=l.r*1.15,cx=(l.p.x-GB.x0)/px,cz=(l.p.z-GB.z0)/pz,rx=R/px,rz=R/pz;
    for(let j=max(0,floor(cz-rz));j<min(GB.n,cz+rz+1);j++)for(let i=max(0,floor(cx-rx));i<min(GB.n,cx+rx+1);i++){const q=((i+.5-cx)/rx)**2+((j+.5-cz)/rz)**2;if(q>=1)continue;
      const k=(1-q)*(1-q)*l.i*.27/(1+q*5),o=(j*GB.n+i)*4;glowData[o]+=l.c[0]*k;glowData[o+1]+=l.c[1]*k;glowData[o+2]+=l.c[2]*k;glowData[o+3]+=(l.p.y-2.6)*k;W[j*GB.n+i]+=k}}
  const d=glowTex.image.data;for(let i=0;i<GB.n*GB.n;i++){const w=W[i];d[i*4]=THREE.DataUtils.toHalfFloat(min(glowData[i*4],3));d[i*4+1]=THREE.DataUtils.toHalfFloat(min(glowData[i*4+1],3));d[i*4+2]=THREE.DataUtils.toHalfFloat(min(glowData[i*4+2],3));d[i*4+3]=THREE.DataUtils.toHalfFloat(w?glowData[i*4+3]/w:0)}
  glowTex.needsUpdate=true}
/* choose the lamps that matter for this eye, then let them breathe a little */
let ACTIVE=[];
function pickLamps(eye,look){const s=LAMPS.map(l=>{const d=l.p.distanceTo(eye),front=l.p.clone().sub(eye).dot(look)>-6;return[d/(sqrt(l.i*l.r))*(front?1:5),l]}).sort((a,b)=>a[0]-b[0]);ACTIVE=s.slice(0,LN).map(a=>a[1])}
function flickerLamps(t){for(let k=0;k<LN;k++){const l=ACTIVE[k];if(!l){uLamp.value[k].w=0;continue}const f=1+l.flick*(sin(t*7.3+k*2.1)*.5+sin(t*12.7+k*5.3)*.3+sin(t*2.2+k)*.6);uLamp.value[k].set(l.p.x,l.p.y,l.p.z,l.i*f);uLampC.value[k].set(l.c[0],l.c[1],l.c[2],l.r)}}

/* ---------- splat mask: paving / dirt / rock painted on the ground ---------- */
const SP={x0:-450,z0:-720,w:900,h:780,n:1024};
const splatData=new Uint8Array(SP.n*SP.n*4);
const splatTex=new THREE.DataTexture(splatData,SP.n,SP.n,THREE.RGBAFormat);splatTex.magFilter=splatTex.minFilter=THREE.LinearFilter;
const uSplat={value:splatTex},uSB={value:new THREE.Vector4(SP.x0,SP.z0,1/SP.w,1/SP.h)};
function splat(x,z,rad,ch,soft=1.2,v=255){const px=SP.w/SP.n,pz=SP.h/SP.n,cx=(x-SP.x0)/px,cz=(z-SP.z0)/pz,rx=(rad+soft)/px,rz=(rad+soft)/pz;
  for(let j=max(0,floor(cz-rz));j<min(SP.n,cz+rz+1);j++)for(let i=max(0,floor(cx-rx));i<min(SP.n,cx+rx+1);i++){const d=hypot((i+.5-cx)*px,(j+.5-cz)*pz);const k=sstep(rad+soft,rad-soft*.3,d)*v,o=(j*SP.n+i)*4+ch;if(k>splatData[o])splatData[o]=k}}
function splatLine(pts,w,ch,soft){for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],L=hypot(b[0]-a[0],b[1]-a[1]),n=max(1,floor(L/.8));for(let k=0;k<=n;k++)splat(mix(a[0],b[0],k/n),mix(a[1],b[1],k/n),w,ch,soft)}}

/* ---------- shader parts ---------- */
const WIND=`float windAt(vec3 p,float t){return sin(t*.62+p.x*.21+p.z*.17)*.55+sin(t*1.37+p.x*.6-p.z*.45)*.28+sin(t*2.9+p.x*2.1+p.z*1.7+p.y)*.17;}`;
const MATS={};
const NOISE=`
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.55+vn(p*2.13+7.1)*.3+vn(p*4.51+3.7)*.15;}`;
const LAMPGL=`
uniform vec4 uLamp[${LN}],uLampC[${LN}];uniform sampler2D uGlow;uniform vec4 uGB;
vec3 lampLight(vec3 p,vec3 n){vec3 s=vec3(0.);
 for(int i=0;i<${LN};i++){vec4 L=uLamp[i];if(L.w<=0.)continue;vec3 d=L.xyz-p;float r=uLampC[i].w;float dd=dot(d,d);float q=dd/(r*r);if(q>=1.)continue;
  float a=(1.-q)*(1.-q)/(1.+q*11.);float nd=clamp(dot(n,d*inversesqrt(dd+.01))*.78+.22,0.,1.);s+=uLampC[i].rgb*(L.w*a*nd);}
 vec4 g=texture2D(uGlow,(p.xz-uGB.xy)*uGB.zw);float h=p.y-g.a;
 s+=g.rgb*exp(-max(h-1.,0.)/5.)*(.45+.55*clamp(n.y*.6+.55,0.,1.))*1.15;
 return s;}`;
const BUMP=`{vec3 sx=dFdx(vWP),sy=dFdy(vWP);float hx=dFdx(bh),hy=dFdy(bh);vec3 r1=cross(sy,triN),r2=cross(triN,sx);float det=dot(sx,r1);
 vec3 gr=sign(det)*(hx*r1+hy*r2);triN=normalize(abs(det)*triN-gr+triN*1e-7);}`;

/* one surface shader, many materials. kind: stone plaster roof wood cobble ground rock flat */
function surf(name,o={}){
  const kind=o.kind||'flat';
  const m=new THREE.MeshStandardMaterial({color:o.color??0xffffff,vertexColors:!!o.vc,roughness:o.rough??.9,metalness:o.metal??0,side:o.side??THREE.FrontSide,envMapIntensity:o.env??1});
  m.shadowSide=THREE.DoubleSide;m.name=name;
  const rep=(o.rep??.35).toFixed(3);
  const TRIP=(nk,lumK)=>`{vec3 bw=pow(abs(wn),vec3(4.));bw/=bw.x+bw.y+bw.z;vec3 tp=vWP*${rep};
   vec3 tx=texture2D(tA,tp.zy).rgb*bw.x+texture2D(tA,tp.xz).rgb*bw.y+texture2D(tA,tp.xy).rgb*bw.z;
   diffuseColor.rgb*=clamp(dot(tx,vec3(.3,.5,.2))*${lumK.toFixed(2)}+.34,0.,1.7);
   vec2 a=texture2D(tN,tp.zy).xy*2.-1.,b=texture2D(tN,tp.xz).xy*2.-1.,c=texture2D(tN,tp.xy).xy*2.-1.;
   triN=normalize(wn+(vec3(0.,a.y,a.x)*bw.x+vec3(b.x,0.,b.y)*bw.y+vec3(c.x,c.y,0.)*bw.z)*${nk.toFixed(2)});}`;
  const MOSS=k=>`{float n=fbm(vWP*.55)*.6+vn(vWP*4.1)*.4;float up=clamp(wn.y,0.,1.);float k=smoothstep(.63,.8,n+up*.22+${(k-1).toFixed(3)});
   vec3 mc=mix(vec3(.028,.052,.018),vec3(.1,.14,.045),vn(vWP*7.))*(.7+.6*vn(vWP*23.));diffuseColor.rgb=mix(diffuseColor.rgb,mc,k);rgh=mix(rgh,1.12,k);bh+=k*vn(vWP*15.)*.035;}`;
  const BODY={
  flat:'',
  stone:`{float H=${(o.bh??.55).toFixed(3)},BW=${(o.bw??1.15).toFixed(3)};vec2 q=vU;q+=(vec2(vn(vec3(q*1.7,1.)),vn(vec3(q*1.7,5.)))-.5)*.07;
    float row=floor(q.y/H);float x=q.x/(BW*(.8+.4*h13(vec3(row,2.,7.))))+h13(vec3(row,9.,1.));float col=floor(x);
    float fx=fract(x),fy=fract(q.y/H);float e=min(min(fx,1.-fx)*BW,min(fy,1.-fy)*H)+(vn(vec3(q*8.,3.))-.5)*.05;
    float px=max(fwidth(vU.x),fwidth(vU.y));float aa=clamp(1.3-px/(H*.45),0.,1.);
    float mort=smoothstep(.05,.012,e)*aa;float id=h13(vec3(col,row,3.)),id2=h13(vec3(col,row,11.));
    diffuseColor.rgb*=mix(1.,.66+.66*id,aa);diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.1,1.,.9),vec3(.88,.97,1.1),id2),aa);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.45,mort);
    bh+=aa*(smoothstep(0.,.1,e)*.055+(vn(vWP*5.)-.5)*.03+(id-.5)*.03);
    float chip=smoothstep(.7,.82,vn(vWP*6.3))*aa;diffuseColor.rgb*=1.+chip*.25;bh-=chip*.02;}
    ${TRIP(.7,2.2)}
    {float st=fbm(vec3(vWP.x*1.6,vWP.y*.13,vWP.z*1.6));diffuseColor.rgb*=mix(.8,1.12,fbm(vWP*.21));diffuseColor.rgb*=1.-.4*smoothstep(.56,.82,st);}
    ${MOSS(o.moss??.9)}`,
  plaster:`${TRIP(.25,1.0)} {float n=fbm(vWP*1.3);float st=fbm(vec3(vWP.x*3.,vWP.y*.4,vWP.z*3.));diffuseColor.rgb*=mix(.76,1.12,n)*(1.-.28*smoothstep(.55,.8,st));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.62,.55),smoothstep(.66,.8,vn(vWP*2.3)));bh+=vn(vWP*9.)*.014+vn(vWP*31.)*.004;}`,
  roof:`{float H=${(o.bh??.34).toFixed(3)},BW=${(o.bw??.36).toFixed(3)};vec2 q=vU;q.y+=(vn(vec3(q.x*2.3,q.y*.7,1.))-.5)*.09;
    float row=floor(q.y/H);float x=q.x/BW+h13(vec3(row,4.,2.))*3.7+(vn(vec3(q.x*1.9,row,0.))-.5)*.5;float col=floor(x);float fx=fract(x),fy=fract(q.y/H);
    float px=max(fwidth(vU.x),fwidth(vU.y));float aa=clamp(1.4-px/(H*.5),0.,1.);
    float id=h13(vec3(col,row,5.));float lip=fy-.16*pow(abs(fx-.5)*2.,2.)-(id-.5)*.14;
    float gap=smoothstep(.07,.015,min(fx,1.-fx));float under=smoothstep(.62,1.,lip);
    diffuseColor.rgb*=mix(1.,(.6+.8*id)*(1.-.55*gap)*(1.-.5*under)*(1.+.25*smoothstep(.25,.02,lip)),aa);
    diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.12,.98,.88),vec3(.86,.98,1.14),h13(vec3(col,row,8.))),aa);
    bh+=aa*((1.-fy)*.055-gap*.025+id*.012);}
    diffuseColor.rgb*=mix(.78,1.18,fbm(vWP*.5));${MOSS(o.moss??.8)}`,
  wood:`{vec2 q=vU*vec2(1.,.45);vec3 tx=texture2D(tA,q).rgb;float l=dot(tx,vec3(.3,.5,.2));diffuseColor.rgb*=tx*2.6;bh+=l*.05+vn(vWP*40.)*.003;rgh=.75+vn(vWP*3.)*.4;
    diffuseColor.rgb*=.7+.55*fbm(vWP*2.1);diffuseColor.rgb*=1.-.45*smoothstep(.74,.86,vn(vec3(vU*vec2(9.,1.4),2.)));}`,
  cobble:`{vec2 q=vWP.xz*${(o.cs??2.6).toFixed(2)};vec2 ip=floor(q),fp=fract(q);float d1=9.,d2=9.;vec2 id=vec2(0.);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=vec2(h13(vec3(ip+g,1.)),h13(vec3(ip+g,2.)))*.75+.12;vec2 r=g+o-fp;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=ip+g;}else if(d<d2)d2=d;}
    float e=sqrt(d2)-sqrt(d1);float aa=clamp(1.4-fwidth(q.x)-fwidth(q.y),0.,1.);float st=smoothstep(.02,.2,e);
    float r=h13(vec3(id,6.));diffuseColor.rgb*=mix(1.,mix(.4,.72+.62*r,st),aa);bh+=aa*(sqrt(st)*.06+(r-.5)*.02-d1*.02);rgh=mix(1.,.45+.5*r,st*aa);
    diffuseColor.rgb*=.8+.4*fbm(vWP*.7);}`,
  ground:`{vec4 sm=texture2D(uSplat,(vWP.xz-uSB.xy)*uSB.zw);vec2 p=vWP.xz;
    vec3 tA1=texture2D(tA,p*.21).rgb,tA2=texture2D(tA,p*.047+.31).rgb;float l=dot(mix(tA1,tA2,.5),vec3(.3,.5,.2));
    vec3 grass=mix(vec3(.02,.04,.022),vec3(.075,.105,.045),fbm(vec3(p*.13,1.)))*(.45+l*3.6)*(.75+.5*vn(vec3(p*3.1,2.)));
    float slope=1.-clamp(wn.y,0.,1.);vec3 rockc=vec3(.12,.125,.135)*(.4+l*3.)*(.7+.6*fbm(vec3(vWP.x*.2,vWP.y*1.1,vWP.z*.2)));
    float rk=max(smoothstep(.17,.42,slope+(fbm(vWP*.09)-.5)*.3),sm.b);
    vec3 base=mix(grass,rockc,rk);
    vec3 dirt=vec3(.11,.08,.052)*(.5+l*3.2);base=mix(base,dirt,smoothstep(.25,.75,sm.g+(vn(vec3(p*1.9,4.))-.5)*.5));
    base=mix(base,vec3(.03,.035,.03),smoothstep(.9,.1,vWP.y)*.8);
    float pv=smoothstep(.35,.65,sm.r+(vn(vec3(p*2.7,7.))-.5)*.25);
    vec2 tn=texture2D(tN,p*.21).xy*2.-1.;triN=normalize(wn+vec3(tn.x,0.,-tn.y)*.8);
    if(pv>0.){vec2 q=p*2.5;vec2 ip=floor(q),fp=fract(q);float d1=9.,d2=9.;vec2 id=vec2(0.);
     for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=vec2(h13(vec3(ip+g,1.)),h13(vec3(ip+g,2.)))*.75+.12;vec2 r=g+o-fp;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=ip+g;}else if(d<d2)d2=d;}
     float e=sqrt(d2)-sqrt(d1);float aa=clamp(1.4-fwidth(q.x)-fwidth(q.y),0.,1.);float st=smoothstep(.015,.17,e);float r=h13(vec3(id,6.));
     vec3 cob=vec3(.19,.175,.17)*mix(1.,mix(.28,.66+.7*r,st),aa)*(.7+.6*fbm(vWP*.9))*(.7+l*1.6);
     cob=mix(cob,vec3(.03,.06,.025),(1.-st)*aa*smoothstep(.45,.75,fbm(vec3(p*.6,9.))));
     base=mix(base,cob,pv);bh+=pv*aa*(sqrt(st)*.055+(r-.5)*.022-d1*.015);rgh=mix(1.,mix(1.,.42+.4*r,st),pv);}
    else{bh+=vn(vWP*7.)*.03*(1.-rk)+rk*fbm(vWP*.8)*.35;}
    diffuseColor.rgb*=base;}`,
  rock:`${TRIP(1.5,2.6)} {float n=fbm(vWP*.33);diffuseColor.rgb*=mix(.65,1.25,n)*${(o.dark??1).toFixed(2)};diffuseColor.rgb*=1.-.35*smoothstep(.55,.8,vn(vec3(vWP.x*1.1,vWP.y*5.,vWP.z*1.1)));bh+=vn(vWP*3.)*.07+vn(vWP*11.)*.015;}${MOSS(o.moss??.85)}`,
  }[kind];
  const needTex={stone:'rock',plaster:'rock',rock:'rock',ground:'ground',wood:'wood'}[kind];
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uT:U.t,uLamp,uLampC,uGlow,uGB,uSplat,uSB});
    if(needTex){s.uniforms.tA={value:needTex==='rock'?TX.rockC:needTex==='ground'?TX.groundC:TX.wood};s.uniforms.tN={value:needTex==='ground'?TX.groundN:TX.rockN}}
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP,vWN;varying vec2 vU;').replace('#include <project_vertex>',`#include <project_vertex>
 vec4 wp_=vec4(transformed,1.);vec3 wn_=objectNormal;
 #ifdef USE_INSTANCING
 wp_=instanceMatrix*wp_;wn_=mat3(instanceMatrix)*wn_;
 #endif
 vWP=(modelMatrix*wp_).xyz;vWN=normalize(mat3(modelMatrix)*wn_);vU=uv;`);
    let f=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vWP,vWN;varying vec2 vU;uniform sampler2D tA,tN,uSplat;uniform vec4 uSB;uniform float uT;vec3 triN;float rgh=1.;${NOISE}${LAMPGL}`);
    f=f.replace('#include <map_fragment>',`vec3 wn=normalize(vWN);if(!gl_FrontFacing)wn=-wn;triN=wn;float bh=0.;\n${BODY}\n${BUMP}`);
    f=f.replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(roughness*rgh,.08,1.);');
    f=f.replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(triN,0.)).xyz);');
    f=f.replace('#include <emissivemap_fragment>',o.emit||`totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vWP,triN)*${(o.lampK??1).toFixed(2)};`);
    s.fragmentShader=f};
  m.customProgramCacheKey=()=>'s_'+name;return MATS[name]=m}

/* swaying, translucent, alpha-cut foliage that also catches lamp light */
const TRANS_CHUNK=THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
 `reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
  reflectedLight.directDiffuse += saturate(dot(-geometryNormal,directLight.direction)*.75+.25)*directLight.color*uTrans*BRDF_Lambert(material.diffuseColor);`);
function foliage(name,map,o={}){
  const m=new THREE.MeshStandardMaterial({map,color:o.color??0xffffff,vertexColors:true,side:THREE.DoubleSide,roughness:o.rough??.68,metalness:0,alphaTest:map?.4:0,envMapIntensity:o.env??.7});m.alphaToCoverage=!!map;m.name=name;m.shadowSide=THREE.DoubleSide;
  const un={uTrans:{value:new THREE.Color(o.trans??0x6a7a40)}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,un,{uT:U.t,uLamp,uLampC,uGlow,uGB});
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nattribute float sw;uniform float uT;varying vec3 vWP,vWN;${WIND}`).replace('#include <begin_vertex>',`#include <begin_vertex>
 {vec3 ip=position;
 #ifdef USE_INSTANCING
 ip=(instanceMatrix*vec4(position,1.)).xyz;
 #endif
 float w=windAt(ip,uT)*sw*${(o.amp??.05).toFixed(3)};transformed.x+=w;transformed.z+=w*.6+sin(uT*2.3+ip.x*3.+ip.y*4.)*sw*${((o.amp??.05)*.22).toFixed(4)};transformed.y-=abs(w)*.25;}`)
    .replace('#include <project_vertex>',`#include <project_vertex>
 {vec4 wp_=vec4(transformed,1.);vec3 wn_=objectNormal;
 #ifdef USE_INSTANCING
 wp_=instanceMatrix*wp_;wn_=mat3(instanceMatrix)*wn_;
 #endif
 vWP=(modelMatrix*wp_).xyz;vWN=normalize(mat3(modelMatrix)*wn_);}`);
    let f=s.fragmentShader.replace('#include <common>',`#include <common>\nuniform vec3 uTrans;varying vec3 vWP,vWN;${LAMPGL}`).replace('#include <lights_physical_pars_fragment>',TRANS_CHUNK)
     .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n material.specularColor=vec3(.008);material.specularF90=.04;').replace('#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
     .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vWP,normalize(cameraPosition-vWP))*.8;${o.glow?`totalEmissiveRadiance+=diffuseColor.rgb*${o.glow.toFixed(2)};`:''}`);
    if(map)f=f.replace('#include <alphatest_fragment>',`{float fw=max(fwidth(diffuseColor.a),.0001);float al=clamp((diffuseColor.a-alphaTest)/fw+.5,0.,1.);if(al<.02)discard;diffuseColor.a=al;}`);
    s.fragmentShader=f};
  m.customProgramCacheKey=()=>'fol_'+name;return MATS[name]=m}

/* ---------- windows: interior mapping (a real room with depth behind the glass) ---------- */
const winMat=new THREE.ShaderMaterial({uniforms:{uT:U.t,uMoon:{value:MOON}},side:THREE.DoubleSide,
  vertexShader:`attribute vec4 aW;attribute vec3 aT;varying vec4 vW;varying vec3 vT,vN,vP;varying vec2 vU;
   void main(){vW=aW;vU=uv;vT=aT;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`precision highp float;varying vec4 vW;varying vec3 vT,vN,vP;varying vec2 vU;uniform float uT;uniform vec3 uMoon;${NOISE}
  float box(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return step(max(d.x,d.y),0.);}
  void main(){vec3 N=normalize(vN),T=normalize(vT),B=vec3(0.,1.,0.);vec3 vd=normalize(vP-cameraPosition);
   vec3 rd=vec3(dot(vd,T),vd.y,max(-dot(vd,N),.06));float W=vW.x,H=vW.y,sd=vW.z,lit=vW.w;
   vec3 ro=vec3(vU.x*W,vU.y*H,0.);float D=max(W,1.)*1.6;
   float x0=-.45*W,x1=1.45*W,y0=-.5,y1=H+.45;
   float tx=((rd.x>0.?x1:x0)-ro.x)/(abs(rd.x)<1e-4?1e-4:rd.x),ty=((rd.y>0.?y1:y0)-ro.y)/(abs(rd.y)<1e-4?1e-4:rd.y),tz=D/rd.z;
   float t=min(tz,min(tx,ty));vec3 h=ro+rd*t;
   float s2=fract(sd*7.31),s3=fract(sd*13.7);
   vec3 wall=mix(mix(vec3(.55,.27,.1),vec3(.42,.3,.16),s2),vec3(.5,.16,.09),step(.82,s3));
   vec3 col;
   if(t==tz){col=wall*(.8+.2*step(.5,fract(h.x*3.2)))*(h.y<H*.22?.5:1.);
     float shelf=box(h.xy,vec2(W*(.25+.5*s3),H*.55),vec2(W*.34,H*.34));
     if(shelf>0.){float bk=h13(vec3(floor(h.x*11.),floor(h.y/(H*.17)),sd*9.));col=mix(vec3(.12,.05,.02),vec3(.45,.18,.08)*bk+vec3(.05,.08,.1)*(1.-bk),step(.2,fract(h.y/(H*.17))));}
     col=mix(col,vec3(.9,.75,.4)*.5,box(h.xy,vec2(W*(.8-.6*s3),H*.62),vec2(W*.12,H*.1))*step(.5,s2));}
   else if(t==ty){col=rd.y>0.?vec3(.22,.11,.05)*(.6+.4*step(.18,fract(h.x*2.1))):vec3(.2,.09,.04)*(.7+.3*step(.08,fract(h.x*4.)));}
   else col=wall*.55;
   vec3 lp=vec3(W*(.2+.6*s2),H*(.55+.2*s3),D*.55);
   float fl=1.+.07*sin(uT*7.+sd*40.)+.05*sin(uT*11.3+sd*17.);
   col*=(.28+1.7/(1.+dot(h-lp,h-lp)*(1.6/(W*W+.4))))*fl;
   // furniture silhouettes standing in the middle of the room
   float tm=D*.6/rd.z;if(tm<t){vec2 m=(ro+rd*tm).xy;float fx=W*(.15+.7*s3);
     float f=box(m,vec2(fx,H*.2),vec2(W*.26,.035))+box(m,vec2(fx-W*.2,H*.09),vec2(.035,H*.11))+box(m,vec2(fx+W*.2,H*.09),vec2(.035,H*.11));
     f+=box(m,vec2(W-fx,H*.24),vec2(W*.11,.03))+box(m,vec2(W-fx-W*.1,H*.33),vec2(.03,H*.3));
     if(f>0.)col=vec3(.09,.04,.015)*fl;
     float c=box(m,vec2(fx+W*.07,H*.27),vec2(.022,H*.06));if(c>0.)col=vec3(.8,.6,.35);
     vec2 fm=m-vec2(fx+W*.07,H*.355);float flame=smoothstep(.07,.01,length(fm*vec2(1.6,1.)));col+=vec3(3.2,1.7,.5)*flame*fl;col+=vec3(.5,.22,.06)*exp(-dot(fm,fm)*9.)*fl;}
   // curtains just behind the glass
   float tc=.09/rd.z;vec2 c=(ro+rd*tc).xy;float cx=c.x/W,cy=c.y/H;
   float open=.16+.13*s2+.11*smoothstep(.25,.9,cy)-.1*smoothstep(.3,0.,cy);
   float side=max(open-cx,open*(s3>.7?.4:1.)-(1.-cx));
   if(side>0.&&s2>.12){float fold=.55+.45*sin(cx*W*34.+sin(cy*5.+sd*30.)*1.4);vec3 cc=mix(mix(vec3(.55,.1,.05),vec3(.16,.2,.3),step(.55,s3)),vec3(.8,.6,.34),step(.8,s2));col=cc*(.3+.75*fold)*fl;}
   if(cy>.9-.04*abs(sin(cx*W*9.))&&s3>.35)col=vec3(.36,.07,.04)*(.6+.4*sin(cx*W*25.));
   col*=vec3(1.,.77,.45)*lit*2.9;
   // unlit rooms stay dim, moonlit
   col+=vec3(.012,.018,.035)*(1.-step(.02,lit));
   // glass: thickness wobble and a reflection of the night sky
   vec3 wob=vec3(vn(vec3(vP.xy*5.,vP.z*5.))-.5,vn(vec3(vP.yz*5.,3.))-.5,0.)*.12;
   vec3 r=reflect(vd,normalize(N+wob));float fr=.05+.95*pow(1.-abs(dot(vd,N)),5.);
   vec3 sky=mix(vec3(.05,.075,.13),vec3(.012,.022,.06),clamp(r.y,0.,1.))+vec3(.5,.62,.85)*pow(max(dot(r,uMoon),0.),60.);
   col=mix(col,sky,fr*.8)+sky*.18;
   // lead cames and wooden mullions
   vec2 g=vec2(vU.x*W,vU.y*H);float aa=fwidth(g.x)+fwidth(g.y);
   float bar=max(smoothstep(.035+aa,.035,abs(g.x-W*.5)),smoothstep(.03+aa,.03,abs(g.y-H*.6)));
   bar=max(bar,smoothstep(.05+aa,.05,min(min(g.x,W-g.x),g.y)));
   if(sd>.5){vec2 dg=vec2(g.x+g.y,g.x-g.y)/.19;vec2 ff=abs(fract(dg)-.5);bar=max(bar,smoothstep(.43,.47,max(ff.x,ff.y))*.8*clamp(1.-aa*9.,0.,1.));}
   else bar=max(bar,smoothstep(.014+aa,.014,abs(fract(g.y/.34)-.5)*.34)*clamp(1.-aa*7.,0.,1.));
   col=mix(col,vec3(.018,.012,.009),bar*.92);
   gl_FragColor=vec4(col,1.);}`});
/* a batch of window panes. outline: flat list of [x,y] in the window plane, origin bottom-centre */
class WinBag{constructor(){this.p=[];this.n=[];this.u=[];this.w=[];this.t=[];this.i=[]}
  add(out,w,h,M,seed,lit){const b=this.p.length/3,e=M.elements,nx=e[8],ny=e[9],nz=e[10],nl=hypot(nx,ny,nz),tx=e[0],ty=e[1],tz=e[2],tl=hypot(tx,ty,tz);const W=w*tl,H=h*hypot(e[4],e[5],e[6]);
    const push=(x,y)=>{const q=V(x,y,0).applyMatrix4(M);this.p.push(q.x,q.y,q.z);this.n.push(nx/nl,ny/nl,nz/nl);this.u.push(x/w+.5,y/h);this.w.push(W,H,seed,lit);this.t.push(tx/tl,ty/tl,tz/tl)};
    push(0,h*.45);for(const[x,y]of out)push(x,y);for(let k=0;k<out.length;k++)this.i.push(b,b+1+k,b+1+(k+1)%out.length)}
  mesh(){if(!this.i.length)return null;const g=new THREE.BufferGeometry(),a=(n,d,s)=>g.setAttribute(n,new THREE.Float32BufferAttribute(d,s));a('position',this.p,3);a('normal',this.n,3);a('uv',this.u,2);a('aW',this.w,4);a('aT',this.t,3);g.setIndex(this.i);g.computeBoundingSphere();return new THREE.Mesh(g,winMat)}}
