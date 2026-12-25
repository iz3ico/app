import * as T from 'three';
export const V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const TAU=Math.PI*2, clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t;
export const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export function RNG(s){let a=s*2654435761>>>0;const f=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};f.r=(x,y)=>x+f()*(y-x);f.s=k=>(f()*2-1)*k;f.i=n=>f()*n|0;return f}
const h2=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};
export function noise(x,y){const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);return lerp(lerp(h2(i,j),h2(i+1,j),u),lerp(h2(i,j+1),h2(i+1,j+1),u),v)}
export const fbm=(x,y,o=4)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*noise(x,y);x=x*2.03+17.3;y=y*2.03+5.1;a*=.5}return s};
// art pixel (1024x1820) at camera distance d -> world
export const EYE=V3(0,3.5,45), FPX=2200, HZ=1200;
export const P=(u,v,d)=>V3((u-512)*d/FPX, EYE.y+(HZ-v)*d/FPX, EYE.z-d);
export const U={time:{value:0},wind:{value:1},snow:{value:0},wet:{value:0},sunDir:{value:V3(.6,.6,.5).normalize()},night:{value:0}};
export const GLSL_NOISE=`float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.3,5.1);a*=.5;}return s;}`;
/* standard material + wind, leaf translucency, snow, wetness, moss */
export function mat(o={}){
  const {leaf=0,wind=0,moss=0,noSnow=false,hook,key='',...p}=o;
  const m=new T.MeshStandardMaterial({roughness:.85,metalness:0,...p});
  m.userData.trans={value:leaf};
  m.customProgramCacheKey=()=>`re|${leaf>0}|${wind}|${moss}|${noSnow}|${key}`;
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{uTime:U.time,uWind:U.wind,uSnow:U.snow,uWet:U.wet,uSunDir:U.sunDir,uTrans:m.userData.trans});
    s.vertexShader='attribute float sway;uniform float uTime,uWind;varying vec3 vWP;\n'+s.vertexShader.replace('#include <project_vertex>',
`vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
 mvPosition=instanceMatrix*mvPosition;
#endif
 mvPosition=modelMatrix*mvPosition;
 ${wind?`{float w=sway*uWind*${wind.toFixed(3)};float ph=uTime*1.6+mvPosition.x*.35+mvPosition.z*.29;
  float gust=.6+.4*sin(uTime*.43+mvPosition.x*.07);
  mvPosition.xz+=vec2(sin(ph)+.35*sin(ph*2.7+mvPosition.y),cos(ph*.83)*.6)*w*gust;
  mvPosition.y+=sin(ph*3.1+mvPosition.x*2.)*w*.25;}`:''}
 vWP=mvPosition.xyz;
 mvPosition=viewMatrix*mvPosition;
 gl_Position=projectionMatrix*mvPosition;`);
    let f=s.fragmentShader;
    if(leaf>0) f=f.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''));
    f=f.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 {vec3 wn=inverseTransformDirection(normal,viewMatrix);
 ${moss?`float mn=vn(vWP.xz*1.7)*.6+vn(vWP.xy*4.3+vWP.z)*.4;float mk=smoothstep(.45,.8,wn.y*${moss.toFixed(2)}+mn-.35);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.12,.018)*(.55+1.1*vn(vWP.xz*13.+vWP.y*7.)),mk);roughnessFactor=mix(roughnessFactor,1.,mk);`:''}
 ${noSnow?'':`float sn=uSnow*smoothstep(.25,.75,wn.y+.35*(vn(vWP.xz*2.3)-.5)${leaf>0?'+.25':''});
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.9),sn);roughnessFactor=mix(roughnessFactor,.75,sn);`}
 float wt=uWet*smoothstep(-.2,.6,wn.y);diffuseColor.rgb*=1.-.32*uWet;roughnessFactor*=1.-.62*wt;}`);
    if(leaf>0) f=f.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
 #if NUM_DIR_LIGHTS>0
 {vec3 Vd=normalize(cameraPosition-vWP);float bk=pow(max(dot(-Vd,uSunDir),0.),3.);
  float away=max(-dot(inverseTransformDirection(normal,viewMatrix),uSunDir),0.);
  reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*uTrans*(.06+.34*bk+.22*away)*vec3(1.15,1.1,.6);}
 #endif`);
    s.fragmentShader='uniform float uSnow,uWet,uTrans;uniform vec3 uSunDir;varying vec3 vWP;\n'+GLSL_NOISE+'\n'+f;
    hook&&hook(s);
  };
  return m;
}
export function mesh(g,m,o={}){const x=new T.Mesh(g,m);x.castShadow=o.cast!==false;x.receiveShadow=true;return x}
export function inst(g,m,list,o={}){
  const x=new T.InstancedMesh(g,m,list.length);const M=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),s=V3(),c=new T.Color();
  list.forEach((a,i)=>{if(a.m){x.setMatrixAt(i,a.m)}else{e.set(a.rx||0,a.ry||0,a.rz||0,a.order||'YXZ');q.setFromEuler(e);const k=a.s??1;s.set(a.sx??k,a.sy??k,a.sz??k);M.compose(a.p,q,s);x.setMatrixAt(i,M)}
    if(a.c)x.setColorAt(i,c.setRGB(...a.c))});
  x.castShadow=o.cast!==false;x.receiveShadow=true;x.computeBoundingSphere();return x}
