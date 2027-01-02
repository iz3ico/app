// 夜空: 星、大きな月、月に照らされた雲(最初に1度だけ焼く)、遠い山なみ
import * as THREE from 'three';
import {U,COMMON} from './mats.js';
import {fbm,smooth,clamp,lerp} from './util.js';
export const CLOUD={uCl:{value:null},uClT:{value:0}};
export const CLGLSL=`uniform sampler2D uCl;uniform float uClT;vec4 cloudAt(vec3 d){float az=atan(d.x,-d.z)/6.28318+.5;return texture2D(uCl,vec2(fract(az+uClT),clamp(d.y/.95,0.,1.)));}`;
export function makeSky(R,scene,moon){
 const rt=new THREE.WebGLRenderTarget(2048,768,{generateMipmaps:false,depthBuffer:false,wrapS:THREE.RepeatWrapping});
 const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:{M:{value:moon}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`precision highp float;varying vec2 u;uniform vec3 M;
 float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
 float f(vec3 p){float s=0.,a=.5;for(int i=0;i<6;i++){float v=n(p);s+=a*(i<3?1.-abs(v*2.-1.):v);p=p*2.07+vec3(3.1,1.7,5.3);a*=.5;}return s;}
 float den(vec3 d){float y=d.y;vec3 p=d*vec3(3.6,7.5,3.6);p+=.35*vec3(n(p*1.5),n(p*1.5+9.),n(p*1.5+4.));float v=f(p);float cover=mix(.50,.72,smoothstep(.10,.55,y))-.16*exp(-pow((y-.17)/.10,2.));float a=smoothstep(cover,cover+.20,v);float w=f(d*vec3(2.2,9.,2.2)+20.);return max(a,.42*smoothstep(.74,1.05,w)*smoothstep(.85,.3,y));}
 void main(){float az=(u.x-.5)*6.28318,y=u.y*.95;float c=sqrt(1.-y*y);vec3 d=vec3(sin(az)*c,y,-cos(az)*c);float a=den(d);float s=0.;vec3 t=normalize(M-d*dot(M,d));for(int i=1;i<=6;i++)s+=den(normalize(d+t*float(i)*.017+vec3(0.,.006*float(i),0.)));float md=max(dot(d,M),0.);float l=exp(-s*.55)*(.55+.45*md)+.10;float rim=pow(md,9.)*exp(-s*.25)*(1.-a*.55);gl_FragColor=vec4(a,l,rim,1.);}`}));
 const c=new THREE.OrthographicCamera(-1,1,1,-1,0,1),s=new THREE.Scene();s.add(q);R.setRenderTarget(rt);R.render(s,c);R.setRenderTarget(null);CLOUD.uCl.value=rt.texture;
 const sky=new THREE.Mesh(new THREE.SphereGeometry(900,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{...CLOUD,uMoonD:U.uMoonD,uHazeA:U.uHazeA,uHazeB:U.uHazeB,uT:U.uT,uRain:U.uRain},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.)).xyww;}',
  fragmentShader:`varying vec3 d;uniform vec3 uMoonD,uHazeA,uHazeB;uniform float uT,uRain;${COMMON}${CLGLSL}
  void main(){vec3 D=normalize(d);float y=max(D.y,0.);float md=dot(D,uMoonD);
   vec3 c=mix(vec3(.011,.044,.150),vec3(.002,.0095,.050),pow(smoothstep(0.,.85,y),.65));c+=vec3(.012,.024,.075)*exp(-y*6.);c+=vec3(.10,.085,.16)*pow(max(md,0.),10.)*.40+vec3(.30,.22,.20)*pow(max(md,0.),90.)*.5;
   // 星
   float st=0.;for(int k=0;k<2;k++){vec3 p=D*(k==0?150.:260.);vec3 i=floor(p);vec2 q=vec2(h21(i.xy+i.z*7.7),h21(i.yz+i.x*3.3));vec3 o=vec3(q,fract(q.x*7.+q.y*3.))*.6+.2;float l=length(fract(p)-o);float r=h21(i.xz+i.y*1.9);st+=step(.962,r)*smoothstep(.16,.0,l)*(k==0?1.7:.8)*(.65+.35*sin(uT*(1.+3.*q.x)+q.y*40.));}
   vec3 mwp=D-normalize(vec3(.55,.35,-.6))*dot(D,normalize(vec3(.55,.35,-.6)));float mw=exp(-pow(dot(D,normalize(vec3(.55,.35,-.6)))*5.,2.))*fb2(D.xy*9.+D.z*5.);c+=vec3(.055,.045,.10)*mw*.7;
   vec4 cl=cloudAt(D);float ca=cl.r*smoothstep(-.02,.05,D.y);
   c+=vec3(.95,.97,1.1)*st*(1.-ca)*smoothstep(.02,.2,y)*(1.-uRain);
   // 月: 海と放射状の光条
   float mr=.066;vec3 X=normalize(cross(vec3(0,1,0),uMoonD)),Y=cross(uMoonD,X);vec2 m=vec2(dot(D,X),dot(D,Y))/mr;float l=length(m);if(md>0.&&l<1.12){float e=smoothstep(1.,.975,l);float mare=smoothstep(.44,.64,fb2(m*1.9+4.7)*.75+fb2(m*4.3)*.28-.10*l+.10*smoothstep(.9,-.5,length(m-vec2(-.35,.25))));float cr=fb2(m*13.);vec2 tc=m-vec2(.12,-.62);float ray=exp(-length(tc)*2.6)*(.6+.4*sin(atan(tc.y,tc.x)*14.+fb2(m*5.)*5.));vec3 mc=mix(vec3(1.,.90,.72),vec3(.66,.56,.47),mare*.85)*(.86+.24*cr)+ray*.22;mc*=mix(1.,.78,l*l*l);c=mix(c,mc*mc*2.1*vec3(1.05,1.,.93),e*(1.-ca*.55));}
   c+=vec3(1.,.80,.55)*.16*exp(-max(l-1.,0.)*2.4)*step(0.,md)*(1.-smoothstep(.9,1.,1.-step(1.,l)))*(1.-ca*.5)*step(1.,l);
   vec3 cc=mix(vec3(.012,.020,.066),vec3(.150,.185,.370),pow(cl.g,1.25))+vec3(.95,.74,.66)*cl.b*.70+vec3(.022,.022,.060)*exp(-y*7.);c=mix(c,cc,ca*.93);
   vec3 hz=hazeCol(D,uMoonD,uHazeA,uHazeB);c=mix(c,hz,smoothstep(.13,-.03,D.y)*.9);c=mix(c,hz*.8,uRain*.6);
   gl_FragColor=vec4(c,1.);}`}));
 sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
 // 遠い山なみ 3列
 const rings=[[720,92,1.0,11],[520,64,.9,23],[370,42,.8,37]];const grp=new THREE.Group();
 rings.forEach(([r,hh,k,sd],ri)=>{const nu=360,nv=14,P=[],I=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const a=i/nu*Math.PI*2,x=Math.sin(a),z=-Math.cos(a);const e=fbm((x+2)*3.1+sd,(z+2)*3.1)*1.25+fbm((x+2)*11+sd,(z+2)*11)*.35-.34;const t=j/nv,H=hh*Math.max(.18,e);const rr=r-t*hh*.9*(.6+fbm(a*9+sd,t*3)*.9);const y=-12+(H+12)*Math.pow(1-t,1.25)*(1-.10*(fbm(a*40+sd,t*7)-.5)*4*t*(1-t));P.push(x*rr,y,z*rr);}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i;I.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{uMoonD:U.uMoonD,uHazeA:U.uHazeA,uHazeB:U.uHazeB,k:{value:[.72,.58,.42][ri]}},vertexShader:'varying vec3 n,w;void main(){n=normal;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
   fragmentShader:`varying vec3 n,w;uniform vec3 uMoonD,uHazeA,uHazeB;uniform float k;${COMMON}void main(){vec3 N=normalize(n);if(N.y<0.)N=-N;vec2 q=vec2(atan(w.x,-w.z)*90.,w.y*.35);float t=fb2(q*1.0),t2=fb2(q*3.7);N=normalize(N+vec3(t-.5,0.,t2-.5)*1.1);float l=max(dot(N,uMoonD)*.8+.2,0.);vec3 c=mix(vec3(.006,.010,.020),vec3(.055,.065,.125),l*(.35+.9*t2));vec3 d=normalize(w-cameraPosition);vec3 h=hazeCol(d,uMoonD,uHazeA,uHazeB);float m=mix(k,1.,smoothstep(34.,-8.,w.y)*.75);gl_FragColor=vec4(mix(c,h*.95,m),1.);}`}));m.renderOrder=-9+ri;m.frustumCulled=false;grp.add(m);});
 grp.position.z=-70;scene.add(grp);return{sky,grp};}
