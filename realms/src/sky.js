import * as T from 'three';
import {V3,lerp,U,GLSL_NOISE} from './lib.js';
const C=a=>new T.Color(...a);
/* [sun direction, sun colour, sun power, hemi sky, hemi ground, hemi power, zenith, horizon, haze, sun haze, haze density, shaft, exposure, night] */
export const TIMES={
 dawn:     {d:[.85,.2,-.2],sc:[1,.55,.38],si:2.6,hs:[.5,.5,.72],hg:[.16,.12,.1],hi:1.3,z:[.14,.22,.45],h:[.9,.55,.45],f:[.45,.38,.45],fs:[1,.55,.35],fd:.012,sh:1.3,ex:1.05,n:.15},
 morning:  {d:[.75,.5,.15],sc:[1,.84,.66],si:3.8,hs:[.55,.68,.92],hg:[.2,.18,.11],hi:1.45,z:[.16,.34,.72],h:[.66,.78,.9],f:[.45,.55,.62],fs:[1,.85,.62],fd:.009,sh:1,ex:1.0,n:0},
 noon:     {d:[.3,.92,.25],sc:[1,.96,.9],si:4.2,hs:[.55,.72,1],hg:[.22,.2,.12],hi:1.5,z:[.1,.3,.75],h:[.55,.72,.92],f:[.4,.55,.7],fs:[.85,.85,.8],fd:.0055,sh:.6,ex:.92,n:0},
 afternoon:{d:[.66,.57,.42],sc:[1,.74,.44],si:5.0,hs:[.5,.62,.82],hg:[.24,.18,.09],hi:1.7,z:[.09,.33,.82],h:[.55,.76,.95],f:[.36,.42,.34],fs:[1,.74,.38],fd:.0068,sh:1.25,ex:1.12,n:0},
 sunset:   {d:[.88,.22,.3],sc:[1,.46,.18],si:4.4,hs:[.48,.42,.62],hg:[.2,.12,.08],hi:1.2,z:[.12,.18,.42],h:[1,.48,.22],f:[.42,.26,.25],fs:[1,.45,.16],fd:.01,sh:1.4,ex:1.05,n:.1},
 dusk:     {d:[.7,.12,.4],sc:[.55,.4,.6],si:1.0,hs:[.3,.34,.62],hg:[.08,.07,.09],hi:1.25,z:[.04,.07,.2],h:[.32,.2,.34],f:[.12,.12,.22],fs:[.45,.22,.3],fd:.011,sh:.6,ex:1.15,n:.6},
 night:    {d:[-.35,.66,.45],sc:[.45,.6,1],si:.85,hs:[.14,.22,.5],hg:[.03,.035,.05],hi:1.0,z:[.004,.008,.028],h:[.022,.038,.085],f:[.016,.028,.062],fs:[.08,.12,.24],fd:.009,sh:.7,ex:1.35,n:1}};
export const WEATHER={
 clear:{cloud:.38,sun:1,fog:1,rain:0,snow:0,wet:0,wind:1,th:0},partly:{cloud:.52,sun:.85,fog:1.1,rain:0,snow:0,wet:0,wind:1.3,th:0},
 overcast:{cloud:.92,sun:.25,fog:1.5,rain:0,snow:0,wet:0,wind:1.4,th:0},rain:{cloud:.95,sun:.18,fog:2,rain:.45,snow:0,wet:.75,wind:1.7,th:0},
 heavy:{cloud:1,sun:.1,fog:2.8,rain:1,snow:0,wet:1,wind:2.4,th:0},fog:{cloud:.7,sun:.35,fog:5,rain:0,snow:0,wet:.25,wind:.5,th:0},
 storm:{cloud:1,sun:.08,fog:2.4,rain:1,snow:0,wet:1,wind:3.4,th:1},snow:{cloud:.85,sun:.4,fog:1.8,rain:0,snow:.5,wet:0,wind:.8,th:0},
 blizzard:{cloud:1,sun:.15,fog:5.5,rain:0,snow:1,wet:0,wind:4,th:0}};
export function makeSky(){
  const u={zen:{value:C([0,0,0])},hor:{value:C([0,0,0])},sunCol:{value:C([1,1,1])},sunDir:U.sunDir,time:U.time,cover:{value:.3},night:U.night,flash:{value:0},grey:{value:0}};
  const m=new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww;}',
    fragmentShader:`uniform vec3 zen,hor,sunCol,sunDir;uniform float time,cover,night,flash,grey;varying vec3 d;`+GLSL_NOISE+`
float cl(vec2 p){vec2 w=vec2(fbm2(p*1.7+3.),fbm2(p*1.7+9.));return fbm2(p+w*.85)*.72+fbm2(p*3.7+w*2.)*.28;}
void main(){vec3 r=normalize(d);float y=max(r.y,0.);vec3 col=mix(hor,zen,pow(y,.55));
 float s=max(dot(r,sunDir),0.);col+=sunCol*(pow(s,8.)*.22+pow(s,80.)*.5)*(1.-grey);col+=sunCol*smoothstep(.9994,.9997,s)*mix(14.,3.,night)*(1.-grey);
 if(night>.3){vec3 sp=r*260.;vec3 c=floor(sp);float h=h21(c.xy+c.z*17.3);float st=step(.986,h)*smoothstep(.45,.1,length(fract(sp)-.5))*(.6+.4*sin(time*2.+h*400.));col+=vec3(st)*(night-.3)*2.2*smoothstep(0.,.15,r.y)*(1.-grey);}
 if(r.y>-.02){vec2 p=r.xz/(r.y+.16)*1.25+time*vec2(.006,.002);float n=cl(p);float lo=mix(.66,.18,cover);float a=smoothstep(lo,lo+.22,n);
  float n2=cl(p+normalize(sunDir.xz+1e-4)*.09);float lit=clamp(.62+(n-n2)*3.2,0.,1.);
  vec3 base=mix(hor*.75+zen*.25,vec3(dot(hor,vec3(.33))),grey);vec3 cc=mix(base*.85,base*.6+sunCol*.72,lit*(1.-grey*.85));cc*=1.-grey*.45*smoothstep(.4,.9,n);
  col=mix(col,cc,a*smoothstep(-.02,.14,r.y)*(.82+.18*cover));}
 col=mix(col,vec3(dot(col,vec3(.3,.5,.2))),grey*.6);col+=flash*vec3(.7,.75,.95);
 gl_FragColor=vec4(col,1.);}`});
  const x=new T.Mesh(new T.SphereGeometry(10,48,24),m);x.frustumCulled=false;x.renderOrder=-10;x.userData.u=u;return x}
