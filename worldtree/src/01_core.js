import * as THREE from 'three';
const {abs,min,max,sin,cos,sqrt,floor,hypot,atan2,pow,exp,PI}=Math,TAU=PI*2;
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,sstep=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
function RNG(seed){let a=seed>>>0;const f=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};f.r=(x,y)=>x+(y-x)*f();f.s=x=>(f()*2-1)*x;f.i=n=>floor(f()*n);f.pick=x=>x[floor(f()*x.length)];return f}
/* 3D gradient noise */
const PERM=new Uint8Array(512);{const r=RNG(1234),p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=r.i(i+1);[p[i],p[j]]=[p[j],p[i]]}for(let i=0;i<512;i++)PERM[i]=p[i&255]}
const grad=(h,x,y,z)=>{h&=15;const u=h<8?x:y,v=h<4?y:h===12||h===14?x:z;return((h&1)?-u:u)+((h&2)?-v:v)};
function noise(x,y,z){const X=floor(x),Y=floor(y),Z=floor(z);x-=X;y-=Y;z-=Z;const a=X&255,b=Y&255,c=Z&255,u=x*x*x*(x*(x*6-15)+10),v=y*y*y*(y*(y*6-15)+10),w=z*z*z*(z*(z*6-15)+10);
  const A=PERM[a]+b,AA=PERM[A]+c,AB=PERM[A+1]+c,B=PERM[a+1]+b,BA=PERM[B]+c,BB=PERM[B+1]+c;
  return mix(mix(mix(grad(PERM[AA],x,y,z),grad(PERM[BA],x-1,y,z),u),mix(grad(PERM[AB],x,y-1,z),grad(PERM[BB],x-1,y-1,z),u),v),mix(mix(grad(PERM[AA+1],x,y,z-1),grad(PERM[BA+1],x-1,y,z-1),u),mix(grad(PERM[AB+1],x,y-1,z-1),grad(PERM[BB+1],x-1,y-1,z-1),u),v),w)}
const fbm=(x,y,z,o=4)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*noise(x,y,z);x=x*2.03+17.1;y=y*2.01+3.7;z=z*2.02+9.2;a*=.5}return s};
const ridged=(x,y,z,o=3)=>{let s=0,a=.55;for(let i=0;i<o;i++){const n=1-abs(noise(x,y,z));s+=a*n*n;x=x*2.07+5.3;y=y*2.03+1.9;z=z*2.05+7.7;a*=.5}return s};

/* broken rock: every cell is one block, so neighbouring faces step instead of flowing. returns [block value, distance to the joint] */
function blocks(x,y,z){const X=floor(x),Y=floor(y),Z=floor(z);let a=9,b=9,v=0;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++){const A=PERM[(X+i)&255],B=PERM[(A+Y+j)&255],C=PERM[(B+Z+k)&255],D=PERM[C],E=PERM[D];const dx=X+i+C/256-x,dy=Y+j+D/256-y,dz=Z+k+E/256-z,d=dx*dx+dy*dy+dz*dz;if(d<a){b=a;a=d;v=PERM[E+1]/255}else if(d<b)b=d}return[v,sqrt(b)-sqrt(a)]}
const isTouch=matchMedia('(pointer:coarse)').matches;
const store={get(k,d){try{const v=localStorage.getItem('worldtree_'+k);return v===null?d:JSON.parse(v)}catch(_){return d}},set(k,v){try{localStorage.setItem('worldtree_'+k,JSON.stringify(v))}catch(_){}}};
const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:location.hash.startsWith('#test')});
renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.autoClear=false;renderer.info.autoReset=false;renderer.setClearColor(0x0a1438,1);
const scene=new THREE.Scene(),waterScene=new THREE.Scene(),fxScene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(50,1,.3,6000);
const HF=THREE.HalfFloatType;
const col=(h)=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]};

/* tiling 3D noise texture, four decorrelated channels */
const N3=(()=>{const S=48,d=new Uint8Array(S*S*S*4);
  const G=(per,seed)=>{const r=RNG(seed),g=new Float32Array(per*per*per);for(let i=0;i<g.length;i++)g[i]=r();return(x,y,z)=>{x*=per;y*=per;z*=per;const X=floor(x),Y=floor(y),Z=floor(z);let fx=x-X,fy=y-Y,fz=z-Z;fx*=fx*(3-2*fx);fy*=fy*(3-2*fy);fz*=fz*(3-2*fz);
    const D=(i,j,k)=>g[(X+i)%per+((Y+j)%per)*per+((Z+k)%per)*per*per];return mix(mix(mix(D(0,0,0),D(1,0,0),fx),mix(D(0,1,0),D(1,1,0),fx),fy),mix(mix(D(0,0,1),D(1,0,1),fx),mix(D(0,1,1),D(1,1,1),fx),fy),fz)}};
  const oc=[0,1,2,3].map(c=>[G(6,11+c),G(12,31+c),G(24,51+c)]);
  for(let z=0,k=0;z<S;z++)for(let y=0;y<S;y++)for(let x=0;x<S;x++)for(let c=0;c<4;c++,k++){const o=oc[c],X=x/S,Y=y/S,Z=z/S;d[k]=clamp((o[0](X,Y,Z)*.58+o[1](X,Y,Z)*.29+o[2](X,Y,Z)*.13-.5)*1.45+.5)*255}
  const t=new THREE.Data3DTexture(d,S,S,S);t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.unpackAlignment=1;t.needsUpdate=true;return t})();

/* shared uniforms */
const TREE=V(0,128,0),MOON=V(.60,.58,.44).normalize();
const U={uT:{value:0},n3:{value:N3},uLV:{value:null},uVMin:{value:V(-430,-40,-430)},uVInv:{value:V(1/860,1/270,1/860)},uClip:{value:-1e4},uFacet:{value:null},uEnv:{value:null},uShT:{value:null},uShM:{value:new THREE.Matrix4()},uTree:{value:TREE},uMoon:{value:MOON},uFogCol:{value:new THREE.Color().setRGB(.070,.068,.235)}};
const GLIB=`precision highp float;precision highp int;precision highp sampler3D;
uniform float uT,uClip;uniform sampler3D n3,uLV;uniform vec3 uVMin,uVInv,uFogCol,uTree,uMoon;uniform sampler2D uFacet;uniform highp sampler2D uShT;uniform mat4 uShM;uniform samplerCube uEnv;
float sq(float x){return x*x;}
/* the Tree breathes: one slow swell, shared by everything it lights */
float breath(){return .90+.13*sin(uT*.42)+.05*sin(uT*.17+1.3);}
float shadow1(vec3 p){vec4 q=uShM*vec4(p,1.);if(any(lessThan(q.xyz,vec3(0.)))||any(greaterThan(q.xyz,vec3(1.))))return 1.;return step(q.z-.0016,texture2D(uShT,q.xy).r);}
vec3 lvol(vec3 p){vec3 v=texture(uLV,(p-uVMin)*uVInv).rgb;return v/(1.+v*.25);}
vec4 ldir(vec3 p){vec3 e=uVInv.xyz;vec3 u=(p-uVMin)*e;float d=.012;float c=dot(texture(uLV,u).rgb,vec3(1.));vec3 g=vec3(dot(texture(uLV,u+vec3(d,0.,0.)).rgb,vec3(1.)),dot(texture(uLV,u+vec3(0.,d*3.,0.)).rgb,vec3(1.)),dot(texture(uLV,u+vec3(0.,0.,d)).rgb,vec3(1.)))-c;return vec4(normalize(g*40.+normalize(uTree-p)*.6+vec3(0.,.2,0.)),c);}
vec3 envS(vec3 d){return textureCube(uEnv,d).rgb;}
float shadow(vec3 p){vec4 q=uShM*vec4(p,1.);if(any(lessThan(q.xyz,vec3(0.)))||any(greaterThan(q.xyz,vec3(1.))))return 1.;float s=0.;
 // the further the thing that casts it, the softer its edge; the grain is settled by the history of frames
 float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583)))+uT*7.13)*6.283,b=0.,nb=0.;
 for(int i=0;i<3;i++){float t=a+float(i)*2.1;float z=texture2D(uShT,q.xy+vec2(cos(t),sin(t))*.0022).r;if(z<q.z-.0016){b+=q.z-z;nb+=1.;}}
 float R=nb>0.?clamp(b/nb*.030,.00022,.0030):.0005;
 for(int i=0;i<6;i++){float t=a+float(i)*2.39996,r=R*sqrt((float(i)+.5)/6.);s+=step(q.z-.0009-r*.5,texture2D(uShT,q.xy+vec2(cos(t),sin(t))*r).r);}return s/6.;}
/* light of the night: star sky, pale moon, and the glow of the World Tree */
vec3 lightAt(vec3 p,vec3 n,float ao){
 vec3 a=mix(vec3(.040,.040,.105),vec3(.090,.130,.300),n.y*.5+.5)*ao;
 float m=max(dot(n,uMoon),0.);if(m>0.)m*=shadow(p+n*.8);
 vec3 L=uTree-p;float d=length(L);L/=d;float w=max(dot(n,L)*.72+.28,0.);
 vec3 t=mix(vec3(1.,.60,.92),vec3(.46,.62,1.),smoothstep(50.,230.,d))*w*w*1.18*breath()/(1.+sq(d/105.));
 return a+m*vec3(.50,.66,1.)*1.05+t*(.35+.65*ao)+lvol(p+n*3.)*(.35+.65*ao)*.42;}
`;
const mat=(vs,fs,u={},o={})=>new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:GLIB+fs,uniforms:{...U,...u},...o});
/* geometry accumulator */
class Bag{constructor(){this.p=[];this.n=[];this.c=[];this.x=[];this.i=[]}
  get count(){return this.p.length/3}
  geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('aC',new THREE.Float32BufferAttribute(this.c,4));g.setAttribute('aX',new THREE.Float32BufferAttribute(this.x,4));if(this.i.length)g.setIndex(this.i);g.computeBoundingSphere();return g}}
const CULL=[]; // {m, far}
function addMesh(geo,material,far=1e9,sc=scene){if(!geo.boundingSphere)geo.computeBoundingSphere();const m=new THREE.Mesh(geo,material);m.matrixAutoUpdate=false;sc.add(m);CULL.push({m,far,c:geo.boundingSphere.center,r:geo.boundingSphere.radius});return m}
