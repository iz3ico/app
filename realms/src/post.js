import * as T from 'three';
import {V3,GLSL_NOISE,U} from './lib.js';
import {WY} from './land.js';
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const WORLD=`uniform mat4 invP,camW;uniform vec3 camP;
vec3 wpos(vec2 uv,float d){vec4 p=invP*vec4(uv*2.-1.,d*2.-1.,1.);p/=p.w;return(camW*p).xyz;}`;
export function makePost(renderer,q,heightTex){
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);const quad=new T.Mesh(new T.PlaneGeometry(2,2));scene.add(quad);
  const rt=(w,h,o={})=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false,...o});
  const main=rt(4,4,{samples:q.msaa,depthBuffer:true,depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType)});
  const vol=rt(2,2),comp=rt(4,4),b=[rt(2,2),rt(2,2),rt(2,2)],ref=rt(2,2,{depthBuffer:true});
  const sm=(f,u)=>new T.ShaderMaterial({vertexShader:VS,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false});
  const common={invP:{value:new T.Matrix4()},camW:{value:new T.Matrix4()},camP:{value:V3()},tD:{value:main.depthTexture},sunDir:U.sunDir,time:U.time,
    fogC:{value:new T.Color()},fogS:{value:new T.Color()},fogD:{value:.008},sunCol:{value:new T.Color()},shaft:{value:1}};
  const volM=sm(`#include <packing>
uniform sampler2D tD,tS;uniform mat4 sMat;uniform vec3 sunDir,sunCol,fogS;uniform float shaft,time,fogD;varying vec2 v;`+WORLD+GLSL_NOISE+`
float lit(vec3 p){vec4 c=sMat*vec4(p,1.);vec3 s=c.xyz/c.w;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.)return .8;return step(s.z-.002,unpackRGBAToDepth(texture2D(tS,s.xy)));}
void main(){float d=texture2D(tD,v).x;vec3 p=wpos(v,d);vec3 r=p-camP;float len=length(r);vec3 rd=r/len;float mx=min(len,105.);
 float st=mx/float(STEPS);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float c=dot(rd,sunDir);float g=.6;float ph=(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.3+.55;vec3 acc=vec3(0);
 for(int i=0;i<STEPS;i++){float t=(float(i)+j)*st;vec3 q=camP+rd*t;float dens=exp(-max(q.y,0.)*.055)*smoothstep(10.,34.,t);
  vec3 e=(q-vec3(13.,8.,-34.))/vec3(17.,13.,20.);float glow=exp(-dot(e,e));dens*=1.+glow*4.5;
  acc+=(lit(q)*ph+.04+glow*.12)*dens*st;}
 vec3 vl=acc*sunCol*.0042*shaft*(fogD/.0085);
 /* ambient occlusion */
 float ao=1.;if(len<70.&&d<1.){vec3 n=normalize(cross(dFdx(p),dFdy(p)));float R=clamp(len*.03,.25,1.1);float occ=0.;
  for(int i=0;i<10;i++){float a=float(i)*2.39996+j*6.28;float rr=(float(i)+.5)/10.;vec2 o=vec2(cos(a),sin(a))*rr*R/len*1.3;
   vec3 q=wpos(v+o,texture2D(tD,v+o).x)-p;float l=length(q);occ+=max(dot(q/(l+1e-4),n)-.12,0.)*smoothstep(R*1.8,0.,l);}
  ao=clamp(1.-occ*.2,0.,1.);}
 gl_FragColor=vec4(vl,ao);}`,{...common,tS:{value:null},sMat:{value:new T.Matrix4()}});
  volM.defines={STEPS:q.steps};
  const compM=sm(`uniform sampler2D tC,tD,tV,tR,tH;uniform vec3 sunDir,sunCol,fogC,fogS,skyRef;uniform float fogD,time,rain,snowAmt,flash;uniform mat4 refM;uniform vec2 px;varying vec2 v;`+WORLD+GLSL_NOISE+`
float terr(vec2 p){return texture2D(tH,p/240.+.5).x;}
vec2 grad(vec2 p){float e=.08;float a=vn(p),b=vn(p+vec2(e,0)),c=vn(p+vec2(0,e));return vec2(b-a,c-a)/e;}
void main(){float d=texture2D(tD,v).x;vec3 p=wpos(v,d);vec3 r=p-camP;float len=length(r);vec3 rd=r/len;
 vec3 col=texture2D(tC,v).rgb;
 vec4 V=vec4(0);vec2 vp=px*2.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)V+=texture2D(tV,v+vec2(i,j)*vp)*(2.-abs(float(i)))*(2.-abs(float(j)));V/=16.;
 bool sky=d>=.999999;
 if(!sky)col*=mix(1.,V.a,.85);
 float dist=sky?900.:len;
 /* water */
 if(rd.y<-.002&&camP.y>WY){float t=(WY-camP.y)/rd.y;vec3 h=camP+rd*t;
  if(t<len+.02&&abs(h.x)<110.&&abs(h.z)<110.&&terr(h.xz)<WY+.02){
   vec2 q=h.xz;vec2 g=grad(q*1.6+vec2(0.,-time*.55))*.55+grad(q*4.3+vec2(time*.3,-time*.9))*.3+grad(q*.55+time*.08)*.4;
   g*=(.045+rain*.05)/(1.+t*.012);
   if(rain>0.){vec2 c=floor(q*2.6);vec2 f=fract(q*2.6)-.5;float ph=fract(time*1.4+h21(c));float ring=sin((length(f)-ph*.5)*45.)*smoothstep(.09,0.,abs(length(f)-ph*.5))*(1.-ph);g+=normalize(f+1e-4)*ring*.12*rain;}
   vec3 n=normalize(vec3(-g.x,1.,-g.y));float thick=max(len-t,0.);float depth=max(WY-terr(q),0.);
   vec2 ruv=v+vec2(n.x,n.z)*.035*min(thick,1.);if(texture2D(tD,ruv).x<1.&&length(wpos(ruv,texture2D(tD,ruv).x)-camP)<t)ruv=v;
   vec3 bed=texture2D(tC,ruv).rgb*mix(1.,V.a,.5);
   float pathL=min(thick,6.)+depth;vec3 trans=exp(-pathL*vec3(.95,.55,.7));vec3 deep=vec3(.010,.022,.012)*(.4+dot(skyRef,vec3(.4)));
   vec3 under=bed*trans*.8+deep*(1.-trans);
   vec4 rc=refM*vec4(h.x,WY,h.z,1.);vec2 uvr=rc.xy/rc.w*.5+.5+vec2(n.x,n.z*2.2)*.6;
   vec3 rf=texture2D(tR,clamp(uvr,.001,.999)).rgb;
   float fr=.04+.96*pow(1.-max(dot(-rd,n),0.),4.);fr=clamp(fr*1.25+.1,0.,1.);
   col=mix(under,rf*.92,fr);
   col+=sunCol*pow(max(dot(reflect(rd,n),sunDir),0.),220.)*1.6;
   float foam=smoothstep(.09,.0,depth)*smoothstep(.45,.75,vn(q*9.+vec2(0.,-time*.8)));col=mix(col,vec3(.5,.55,.5)*(.3+dot(skyRef,vec3(.4))),foam*.5);
   col=mix(texture2D(tC,v).rgb,col,smoothstep(0.,.05,depth));
   dist=t;p=h;}}
 /* aerial perspective + sun haze */
 if(!sky){float s=pow(max(dot(rd,sunDir),0.),4.);float hy=(camP.y+p.y)*.5;float od=fogD*max(dist-30.*(1.-smoothstep(.012,.03,fogD)),0.)*(exp(-max(hy,0.)*.016)*.85+.15);
  float f=min(1.-exp(-od),.93-.25*smoothstep(120.,450.,dist)*step(fogD,.02));vec3 fc=mix(fogC,fogS,clamp(s*.8+.12,0.,1.)*(1.-.6*smoothstep(90.,350.,dist)));fc=mix(fc,skyRef*vec3(.86,.93,1.04),smoothstep(45.,260.,dist));col=mix(col,fc+flash*.3,f*(1.-.28*smoothstep(150.,500.,dist)*step(fogD,.02)));}
 col+=V.rgb*(sky?.45:1.);
 gl_FragColor=vec4(col,1.);}`,{...common,WY:{value:WY},tC:{value:main.texture},tV:{value:vol.texture},tR:{value:ref.texture},tH:{value:heightTex},refM:{value:new T.Matrix4()},px:{value:new T.Vector2()},rain:{value:0},snowAmt:{value:0},flash:{value:0},skyRef:{value:new T.Color()}});
  compM.fragmentShader='#define WY '+WY.toFixed(3)+'\n'+compM.fragmentShader;
  const down=sm(`uniform sampler2D t;uniform vec2 px;uniform float thr;varying vec2 v;void main(){vec3 c=vec3(0);float w=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){float k=exp(-float(i*i+j*j)*.32);vec3 s=texture2D(t,v+vec2(i,j)*px).rgb;float l=dot(s,vec3(.3,.6,.1));s*=max(l-thr,0.)/(l+1e-4);c+=min(s,vec3(8.))*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`,{t:{value:null},px:{value:new T.Vector2()},thr:{value:1}});
  const fin=sm(`uniform sampler2D tC,b0,b1,b2;uniform float exposure,time,grain,fade;varying vec2 v;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 aces(vec3 x){const mat3 i=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=i*x;vec3 a=x*(x+.0245786)-.000090537,b=x*(.983729*x+.4329510)+.238081;return clamp(o*(a/b),0.,1.);}
void main(){vec2 c=v-.5;vec3 col=texture2D(tC,v).rgb;col+=(texture2D(b0,v).rgb*.11+texture2D(b1,v).rgb*.09+texture2D(b2,v).rgb*.08);
 col=aces(col*exposure*1.12);col=pow(col,vec3(1./2.2));
 col=mix(col,col*col*(3.-2.*col),.28);float l=dot(col,vec3(.299,.587,.114));col=mix(vec3(l),col,1.05);col+=vec3(.022,.006,-.018)*smoothstep(.3,.9,l)+vec3(-.008,.004,.008)*(1.-smoothstep(0.,.4,l));
 col*=1.-dot(c,c)*.42;col+=(h(v*913.+fract(time))-.5)*.016*grain;gl_FragColor=vec4(col*fade,1.);}`,{tC:{value:comp.texture},b0:{value:b[0].texture},b1:{value:b[1].texture},b2:{value:b[2].texture},exposure:{value:1},time:U.time,grain:{value:1},fade:{value:0}});
  const run=(m,target)=>{quad.material=m;renderer.setRenderTarget(target);renderer.render(scene,cam)};
  let W=4,Hh=4;
  return{common,volM,compM,fin,main,ref,
    size(w,h){W=w;Hh=h;main.setSize(w,h);comp.setSize(w,h);vol.setSize(w>>1,h>>1);ref.setSize(w>>1,h>>1);b[0].setSize(w>>2,h>>2);b[1].setSize(w>>3,h>>3);b[2].setSize(w>>4,h>>4);compM.uniforms.px.value.set(1/w,1/h)},
    render(camera,sun){common.invP.value.copy(camera.projectionMatrixInverse);common.camW.value.copy(camera.matrixWorld);common.camP.value.setFromMatrixPosition(camera.matrixWorld);
      volM.uniforms.tS.value=sun.shadow.map.texture;volM.uniforms.sMat.value=sun.shadow.matrix;run(volM,vol);run(compM,comp);
      let src=comp;for(let i=0;i<3;i++){down.uniforms.t.value=src.texture;down.uniforms.px.value.set(1/src.width,1/src.height);down.uniforms.thr.value=i?0:1.05;run(down,b[i]);src=b[i]}
      run(fin,null)}}}
