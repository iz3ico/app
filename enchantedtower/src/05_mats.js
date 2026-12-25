/* ---------- materials ---------- */
const WIND=`float windAt(vec3 p,float t){return sin(t*.62+p.x*.21+p.z*.17)*.55+sin(t*1.37+p.x*.6-p.z*.45)*.28+sin(t*2.9+p.x*2.1+p.z*1.7+p.y)*.17;}`;
const MATS={};
const NOISE=`
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.55+vn(p*2.13+7.1)*.3+vn(p*4.51+3.7)*.15;}`;
/* world-space triplanar PBR surface with optional weathering and moss.
   o: map,nmap,rep,nk,rough,lum(use texture only as brightness),moss,weather,emit,mapMix */
function tri(name,o={}){
  const m=new THREE.MeshStandardMaterial({color:o.color??0xffffff,vertexColors:!!o.vc,roughness:o.rough??.9,metalness:o.metal??0,side:o.side??THREE.FrontSide,envMapIntensity:o.env??1});
  m.shadowSide=o.shadowSide??THREE.DoubleSide;m.name=name;
  const un={tA:{value:o.map||null},tN:{value:o.nmap||null}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,un,{uT:U.t});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;').replace('#include <project_vertex>',`#include <project_vertex>
 vec4 wp_=vec4(transformed,1.);vec3 wn_=objectNormal;
 #ifdef USE_INSTANCING
 wp_=instanceMatrix*wp_;wn_=mat3(instanceMatrix)*wn_;
 #endif
 vWP=(modelMatrix*wp_).xyz;vWN=normalize(mat3(modelMatrix)*wn_);`);
    let f=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform sampler2D tA,tN;vec3 triN;float wet=0.;float rgh=1.;'+NOISE);
    f=f.replace('#include <map_fragment>',`
 vec3 wn=normalize(vWN);if(!gl_FrontFacing)wn=-wn;triN=wn;
 ${o.map?`{vec3 bw=pow(abs(wn),vec3(4.));bw/=bw.x+bw.y+bw.z;vec3 tp=vWP*${(o.rep??.5).toFixed(3)};
  vec3 tx=texture2D(tA,tp.zy).rgb*bw.x+texture2D(tA,tp.xz).rgb*bw.y+texture2D(tA,tp.xy).rgb*bw.z;
  ${o.lum?`diffuseColor.rgb*=clamp(dot(tx,vec3(.3,.5,.2))*${(o.lumK??3).toFixed(2)}+.3,0.,1.6);`:`diffuseColor.rgb*=tx*${(o.gain??1).toFixed(2)};`}
  vec2 a=texture2D(tN,tp.zy).xy*2.-1.,b=texture2D(tN,tp.xz).xy*2.-1.,c=texture2D(tN,tp.xy).xy*2.-1.;
  triN=normalize(wn+(vec3(0.,a.y,a.x)*bw.x+vec3(b.x,0.,b.y)*bw.y+vec3(c.x,c.y,0.)*bw.z)*${(o.nk??1).toFixed(2)});}`:''}
 ${o.weather?`{float big=fbm(vWP*.45);float st=fbm(vec3(vWP.x*2.6,vWP.y*.22,vWP.z*2.6));
  diffuseColor.rgb*=mix(.74,1.16,big);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.52,.5,.47),smoothstep(.55,.82,st)*.75);
  diffuseColor.rgb*=.9+.2*vn(vWP*17.);
  float chip=smoothstep(.72,.8,vn(vWP*7.3));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.32,chip*.5);
  triN=normalize(triN+(vec3(vn(vWP*11.),vn(vWP*11.+5.2),vn(vWP*11.+9.4))-.5)*.5);}`:''}
 ${o.moss?`{float n=fbm(vWP*.9)*.62+vn(vWP*5.3)*.38;float up=clamp(wn.y,0.,1.);float low=1.-smoothstep(3.,13.,vWP.y);float shade=clamp(-wn.x*.6+.2,0.,1.);
  float k=smoothstep(.62,.78,n+up*.26+low*.16+shade*.08+${(o.moss-1).toFixed(3)});
  vec3 mc=mix(vec3(.045,.072,.012),vec3(.17,.2,.04),vn(vWP*9.))*(.75+.5*vn(vWP*31.));
  diffuseColor.rgb=mix(diffuseColor.rgb,mc,k);triN=normalize(mix(triN,wn+(vec3(vn(vWP*29.),vn(vWP*29.+3.),vn(vWP*29.+8.))-.5)*1.2,k));rgh=mix(1.,1.1,k);}`:''}
 ${o.frag||''}`);
    f=f.replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(roughness*rgh,.05,1.);');
    f=f.replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(triN,0.)).xyz);');
    if(o.emit)f=f.replace('#include <emissivemap_fragment>',o.emit);
    s.fragmentShader=f};
  m.customProgramCacheKey=()=>'tri'+name;return MATS[name]=m}

const TRANS_CHUNK=THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
 `reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
  reflectedLight.directDiffuse += saturate(dot(-geometryNormal,directLight.direction)*.75+.25)*directLight.color*uTrans*BRDF_Lambert(material.diffuseColor);`);
/* swaying, translucent, alpha-cut foliage */
function foliage(name,map,o={}){
  const m=new THREE.MeshStandardMaterial({map,vertexColors:true,side:THREE.DoubleSide,roughness:o.rough??.62,metalness:0,alphaTest:map?.4:0,envMapIntensity:o.env??1});m.alphaToCoverage=!!map;m.name=name;m.shadowSide=THREE.DoubleSide;
  const un={uTrans:{value:new THREE.Color(o.trans??0x7a8a28)}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,un,{uT:U.t});
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nattribute float sw;uniform float uT;${WIND}`).replace('#include <begin_vertex>',`#include <begin_vertex>
 {vec3 ip=position;
 #ifdef USE_INSTANCING
 ip=(instanceMatrix*vec4(position,1.)).xyz;
 #endif
 float w=windAt(ip,uT)*sw*${(o.amp??.05).toFixed(3)};transformed.x+=w;transformed.z+=w*.6+sin(uT*2.3+ip.x*3.+ip.y*4.)*sw*${((o.amp??.05)*.22).toFixed(4)};transformed.y-=abs(w)*.25;}`);
    let f=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uTrans;').replace('#include <lights_physical_pars_fragment>',TRANS_CHUNK)
     .replace('#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
    if(map)f=f.replace('#include <alphatest_fragment>',`{float fw=max(fwidth(diffuseColor.a),.0001);float al=clamp((diffuseColor.a-alphaTest)/fw+.5,0.,1.);if(al<.02)discard;diffuseColor.a=al;}`);
    s.fragmentShader=f};
  m.customProgramCacheKey=()=>'fol'+name;return MATS[name]=m}

const std=(name,o)=>{const m=new THREE.MeshStandardMaterial(o);m.name=name;return MATS[name]=m};
/* interiors: own warm lamp light baked into the shader (the sun cannot reach in) */
const LAMP=[];
function makeMats(){
  tri('stone',{map:TX.rockC,nmap:TX.rockN,rep:.42,lum:1,lumK:3,nk:1.1,weather:1,moss:.93});
  tri('mortar',{map:TX.rockC,nmap:TX.rockN,rep:1.3,lum:1,lumK:2.4,nk:1.4,color:0xa88c70,weather:1,moss:1.02});
  tri('trim',{map:TX.rockC,nmap:TX.rockN,rep:.8,lum:1,lumK:2.6,nk:.8,vc:1,weather:1,moss:.86});
  tri('wood',{map:TX.wood,nmap:TX.barkN,rep:.55,nk:.35,vc:1,rough:.75,gain:1.25,moss:.8});
  tri('plaster',{map:TX.plaster,nmap:TX.rockN,rep:.34,nk:.22,vc:1,rough:.95,weather:1});
  tri('shingle',{map:TX.rockC,nmap:TX.rockN,rep:.9,lum:1,lumK:2.8,nk:.5,rough:.68,moss:.9});
  tri('rock',{map:TX.rockC,nmap:TX.rockN,rep:.2,nk:1.8,vc:1,lum:1,lumK:2.3,weather:1,moss:.82});
  tri('gold',{vc:1,metal:.95,rough:.32,env:1.6});
  const glass=std('glass',{color:0x9db4c0,roughness:.06,metalness:0,transparent:true,opacity:.14,envMapIntensity:3.2,depthWrite:false});
  const inner=std('inner',{vertexColors:true,roughness:.8,side:THREE.DoubleSide});
  inner.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>','#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vWP;uniform vec4 uLamp[8];`).replace('#include <emissivemap_fragment>',`{float e=0.;for(int i=0;i<8;i++){vec3 d=uLamp[i].xyz-vWP;e+=uLamp[i].w/(1.+dot(d,d)*1.1);}totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.58,.24)*e*1.15;}`);
    s.uniforms.uLamp={value:LAMP}};
  inner.customProgramCacheKey=()=>'inner';
  std('glow',{color:0x000000,emissive:0xffa040,emissiveIntensity:5,roughness:1});
  std('pane',{color:0x1a0e06,emissive:0xff8420,emissiveIntensity:.62,roughness:.25,envMapIntensity:.6});
  // foliage
  foliage('ivy',LT.ivy,{amp:.045,trans:0x8a9a30,rough:.52});
  foliage('flower',LT.flower,{amp:.04,trans:0x808070,rough:.7});
  foliage('twig',LT.twig,{amp:.1,trans:0x8a9a2c});
  foliage('frame',LT.twig,{amp:.09,trans:0xb0a830});
  foliage('birch',LT.birch,{amp:.14,trans:0x90a038});
  foliage('pine',LT.pine,{amp:.04,trans:0x3a4a14,rough:.8});
  foliage('fern',LT.fern,{amp:.045,trans:0x8aa034});
  foliage('grassTex',TX.grass,{amp:.06,trans:0x8a9a36});
  foliage('blade',null,{amp:.07,trans:0x8a9a30,rough:.7});
  std('birchBark',{map:TX.birch,normalMap:TX.barkN,normalScale:new THREE.Vector2(.25,.25),roughness:.8,vertexColors:true});
  const bk=TX.barkC.clone(),bn=TX.barkN.clone();for(const t of[bk,bn]){t.repeat.set(1.25,.62);t.needsUpdate=true}
  std('bark',{map:bk,normalMap:bn,roughness:.92,vertexColors:true,color:0xd8c4b0});
  std('mrock',{map:TX.mrockC,normalMap:TX.mrockN,roughness:.88,color:0xd8d0c0});
  for(const n of['bark','twig','birchBark','birch'])fadeVariant(n,n+'T',4.6,23);
  fadeVariant('pine','pineT',4.6,23);fadeVariant('twig','twigB',1.4,17);
  fadeVariant('bark','barkF',-1,0);fadeVariant('frame','frameF',-1,0);
  const PINE=[(915-512)*45/1800,-45];fadeVariant('bark','barkP',1.2,12,PINE);fadeVariant('frame','frameP',1.2,12,PINE)}
/* uniforms driven by the viewpoint: all zero / one in the painted view, so it stays as composed */
const VF={uEye:{value:new THREE.Vector2()},uAxis:{value:new THREE.Vector2(-.25,-64)},uOn:{value:0},uFrame:{value:1}};
/* crown: crown radius at scale 1 (0 = low plant, only fades when very near; <0 = framing bough) */
function fadeVariant(from,name,crown,near,fix){const b=MATS[from],m=b.clone();m.name=name;m.shadowSide=b.shadowSide;m.alphaToCoverage=b.alphaToCoverage;
  const prev=b.onBeforeCompile;
  m.onBeforeCompile=(s,r)=>{prev.call(m,s,r);Object.assign(s.uniforms,VF);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec2 uEye,uAxis;uniform float uOn,uFrame;varying float vFade;').replace('#include <fog_vertex>',`#include <fog_vertex>
 ${crown<0?'vFade=uFrame;':`{vec4 og=vec4(0.,0.,0.,1.);float sc=1.;
 #ifdef USE_INSTANCING
 og=instanceMatrix*og;sc=length(instanceMatrix[0].xyz);
 #endif
 sc*=length(modelMatrix[0].xyz);vec2 o=${fix?`vec2(${fix[0].toFixed(2)},${fix[1].toFixed(2)})`:'(modelMatrix*og).xz'},ca=uAxis-uEye;${fix?'sc=1.;':''}float t=dot(o-uEye,ca)/dot(ca,ca);float W=${crown.toFixed(2)}*sc;
 float f=1.;${crown>0?'if(t>0.&&t<.97){float thr=(W+1.5+6.5*t)*uOn-(1.-uOn);f=smoothstep(thr-.15,thr+.15,length(o-uEye-ca*t));}':''}
 float nr=${near.toFixed(1)}*uOn;f=min(f,smoothstep(nr-.35,nr,length(o-uEye)-W*.5*uOn));
 vFade=f;}`}
 if(vFade<.004)gl_Position=vec4(2.,2.,2.,1.);`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vFade;').replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
 if(vFade<.996&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=vFade)discard;`)};
  m.customProgramCacheKey=()=>'fade'+name;return MATS[name]=m}
