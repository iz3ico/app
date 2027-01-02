// 仕上げ: 接触の陰、霧の中の提灯の光(光の格子を視線に沿って集める)、にじみ、色
import * as THREE from 'three';
import {U,LVGLSL} from './mats.js';
const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));tri.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2));
const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const pass=(fs,un)=>{const m=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'precision highp float;varying vec2 vUv;'+fs,uniforms:un,depthTest:false,depthWrite:false}),s=new THREE.Scene(),q=new THREE.Mesh(tri,m);q.frustumCulled=false;s.add(q);return{s,u:un};};
const v=x=>({value:x??null});
export class Post{
 constructor(R){this.R=R;const DEP=`uniform sampler2D tD;uniform mat4 uIP,uCW;uniform vec2 nf;vec3 vpos(vec2 u){float z=texture2D(tD,u).x*2.-1.;vec4 p=uIP*vec4(u*2.-1.,z,1.);return p.xyz/p.w;}float IGN(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
  this.cu={tD:v(),uIP:v(new THREE.Matrix4()),uCW:v(new THREE.Matrix4()),nf:v(new THREE.Vector2())};
  this.vol=pass(DEP+LVGLSL+`uniform float uT,uFog;uniform vec2 px;
   float h2(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h2(i),h2(i+vec3(1,0,0)),f.x),mix(h2(i+vec3(0,1,0)),h2(i+vec3(1,1,0)),f.x),f.y),mix(mix(h2(i+vec3(0,0,1)),h2(i+vec3(1,0,1)),f.x),mix(h2(i+vec3(0,1,1)),h2(i+vec3(1,1,1)),f.x),f.y),f.z);}
   void main(){vec3 p=vpos(vUv);vec3 o=uCW[3].xyz;vec3 w=(uCW*vec4(p,1.)).xyz;vec3 d=w-o;float L=length(d);d/=L;float D=min(L,70.);float j=IGN(gl_FragCoord.xy);vec3 s=vec3(0.);const int N=18;float pt=0.;for(int i=0;i<N;i++){float t=pow((float(i)+j)/float(N),1.6)*D;float dt=t-pt;pt=t;vec3 q=o+d*t;float f=.62+.75*n3(q*vec3(.22,.5,.22)+vec3(uT*.06,-uT*.02,uT*.03));s+=lvC(q)*dt*f*exp(-t*.012);}
    // 接触の陰
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));float ao=0.,r=.55;float a0=j*6.283;if(L<60.){for(int i=0;i<10;i++){float a=a0+float(i)*2.4,rr=sqrt((float(i)+.5)/10.);vec2 uo=vec2(cos(a),sin(a))*rr*r/max(-p.z,.3)*px;uo=clamp(uo,vec2(-.12),vec2(.12));vec3 q=vpos(vUv+uo)-p;float l=length(q);ao+=max(dot(q/max(l,1e-4),n)-.12,0.)*smoothstep(r*2.2,r*.4,l);}ao=clamp(1.-ao/10.*2.1,0.,1.);ao=mix(ao,1.,smoothstep(30.,60.,L));}else ao=1.;
    gl_FragColor=vec4(s*uFog*vec3(.92,.78,1.02),ao);}`,{...this.cu,uLV:U.uLV,uLD:U.uLD,uLO:U.uLO,uLS:U.uLS,uLK:U.uLK,uLF:U.uLF,uFO:U.uFO,uFS:U.uFS,uT:U.uT,uFog:v(.0080),px:v(new THREE.Vector2(1,1))});
  this.bl=pass(DEP+`uniform sampler2D t;uniform vec2 d;void main(){float z=-vpos(vUv).z;vec4 s=vec4(0.);float w=0.;for(int i=-4;i<=4;i++){vec2 u=vUv+d*float(i);float q=-vpos(u).z;float k=exp(-float(i*i)*.09)*exp(-abs(q-z)/(.04*z+.05));s+=texture2D(t,u)*k;w+=k;}gl_FragColor=s/max(w,1e-4);}`,{...this.cu,t:v(),d:v(new THREE.Vector2())});
  this.mix=pass(`uniform sampler2D t,tV;void main(){vec3 c=texture2D(t,vUv).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0.);c=max(c,0.);vec4 q=texture2D(tV,vUv);float l=dot(c,vec3(.3,.6,.1));c*=mix(q.a,1.,clamp(l*.9-.15,0.,1.));gl_FragColor=vec4(min(c+q.rgb,vec3(24.)),1.);}`,{t:v(),tV:v()});
  this.dn=pass(`uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);s+=texture2D(t,vUv+o*px).rgb*.19;}s+=texture2D(t,vUv).rgb*.24;if(th>0.){float l=max(s.r,max(s.g,s.b));s*=smoothstep(th*.55,th*1.8,l);s=min(s,vec3(7.));}gl_FragColor=vec4(s,1.);}`,{t:v(),px:v(new THREE.Vector2()),th:v(0)});
  this.up=pass(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 s=texture2D(t,vUv).rgb*.25;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);s+=texture2D(t,vUv+o*px).rgb*.125;vec2 q=i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.);s+=texture2D(t,vUv+q*px*1.4).rgb*.0625;}gl_FragColor=vec4(texture2D(b,vUv).rgb+s*k,1.);}`,{t:v(),b:v(),px:v(new THREE.Vector2()),k:v(.9)});
  this.fin=pass(`uniform sampler2D t,b;uniform float ex,uT,fade;uniform vec2 px;
   vec3 aces(vec3 x){const mat3 I=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=I*x;vec3 a=x*(x+.0245786)-.000090537,b=x*(.983729*x+.432951)+.238081;return clamp(O*(a/b),0.,1.);}
   void main(){vec3 c=texture2D(t,vUv).rgb;vec3 s=(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*.25;c=max(c+clamp((c-s)*.35,-.12,.12),0.);c+=texture2D(b,vUv).rgb*.085;c*=ex;
    float l=dot(c,vec3(.25,.65,.1));c=mix(c,c*vec3(.80,.95,1.28),smoothstep(.22,.0,l)*.7);c=aces(c);l=dot(c,vec3(.25,.65,.1));c=max(mix(vec3(l),c,1.05),0.);vec2 q=vUv-.5;c*=1.-dot(q,q)*.55;c=mix(1.055*pow(max(c,0.),vec3(1./2.4))-.055,c*12.92,step(c,vec3(.0031308)));
    c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)/190.;gl_FragColor=vec4(c*fade,1.);}`,{t:v(),b:v(),ex:v(1.25),uT:U.uT,px:v(new THREE.Vector2()),fade:v(1)});}
 setSize(w,h,samples,half=2){this.dispose();const o={type:THREE.HalfFloatType,depthBuffer:false};this.w=w;this.h=h;this.rt=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples});this.rt.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);this.mx=new THREE.WebGLRenderTarget(w,h,o);const a=Math.max(2,w/half|0),b=Math.max(2,h/half|0);this.v1=new THREE.WebGLRenderTarget(a,b,o);this.v2=new THREE.WebGLRenderTarget(a,b,o);this.B=[];this.C=[];let x=w,y=h;for(let i=0;i<6;i++){x=Math.max(2,x>>1);y=Math.max(2,y>>1);this.B.push(new THREE.WebGLRenderTarget(x,y,o));this.C.push(new THREE.WebGLRenderTarget(x,y,o));}}
 dr(p,t){this.R.setRenderTarget(t);this.R.render(p.s,cam);}
 render(scene,camera){const R=this.R;R.setRenderTarget(this.rt);R.clear();R.render(scene,camera);this.cu.tD.value=this.rt.depthTexture;this.cu.uIP.value.copy(camera.projectionMatrixInverse);this.cu.uCW.value.copy(camera.matrixWorld);
  const e=camera.projectionMatrix.elements;this.vol.u.px.value.set(e[0]*.5,e[5]*.5);this.dr(this.vol,this.v1);const a=this.v1.width,b=this.v1.height;this.bl.u.t.value=this.v1.texture;this.bl.u.d.value.set(1/a,0);this.dr(this.bl,this.v2);this.bl.u.t.value=this.v2.texture;this.bl.u.d.value.set(0,1/b);this.dr(this.bl,this.v1);
  this.mix.u.t.value=this.rt.texture;this.mix.u.tV.value=this.v1.texture;this.dr(this.mix,this.mx);
  let s=this.mx;this.B.forEach((t,i)=>{this.dn.u.t.value=s.texture;this.dn.u.px.value.set(1/s.width,1/s.height);this.dn.u.th.value=i?0:.95;this.dr(this.dn,t);s=t;});
  let p=this.B[5];for(let i=4;i>=0;i--){this.up.u.t.value=p.texture;this.up.u.b.value=this.B[i].texture;this.up.u.px.value.set(1/p.width,1/p.height);this.dr(this.up,this.C[i]);p=this.C[i];}
  this.fin.u.t.value=this.mx.texture;this.fin.u.b.value=p.texture;this.fin.u.px.value.set(1/this.w,1/this.h);this.dr(this.fin,null);}
 dispose(){if(!this.rt)return;this.rt.depthTexture.dispose();for(const t of[this.rt,this.mx,this.v1,this.v2,...this.B,...this.C])t.dispose();this.rt=null;}
}
