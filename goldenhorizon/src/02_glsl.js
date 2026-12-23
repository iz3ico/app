/* ---------- shared GLSL: sky, air, light ---------- */
const G_ATMOS=`
uniform vec3 uSun;
uniform float uEye;
const vec3 SUNLIGHT=vec3(1.0,0.60,0.27)*5.2;
/* clear-sky radiance for a view direction (no sun disc) */
vec3 skyGrad(vec3 d){
  float e=max(d.y,0.0);
  float c=dot(d,uSun);
  vec2 dh=normalize(d.xz+vec2(1e-5)),sh=normalize(uSun.xz);
  float toward=max(dot(dh,sh),0.0);
  float t2=toward*toward,t8=t2*t2*t2*t2;
  vec3 hor=mix(vec3(0.36,0.38,0.52),vec3(0.72,0.47,0.34),t2);
  hor=mix(hor,vec3(1.12,0.56,0.20),t8);
  vec3 low=mix(vec3(0.33,0.45,0.64),vec3(0.68,0.52,0.38),t8*0.8);
  vec3 mid=vec3(0.135,0.265,0.50);
  vec3 zen=vec3(0.040,0.095,0.28);
  vec3 s=mix(hor,low,smoothstep(0.0,0.11,e));
  s=mix(s,mid,smoothstep(0.07,0.25,e));
  s=mix(s,zen,smoothstep(0.22,0.62,e));
  float cp=max(c,0.0);
  s+=vec3(1.0,0.50,0.16)*(pow(cp,14.0)*0.22)+vec3(1.0,0.60,0.22)*(pow(cp,90.0)*0.34)+vec3(1.0,0.70,0.34)*(pow(cp,900.0)*0.55);
  return s;
}
/* colour that distant things dissolve into */
vec3 airColor(vec3 d){
  vec3 f=normalize(vec3(d.x,0.012,d.z));
  float c=max(dot(normalize(d),uSun),0.0);
  float t=max(dot(normalize(d.xz+vec2(1e-5)),normalize(uSun.xz)),0.0);
  vec3 cool=vec3(0.23,0.25,0.40);
  vec3 warm=vec3(0.72,0.41,0.22);
  vec3 col=mix(cool,warm,pow(t,5.0));
  col+=vec3(1.0,0.55,0.20)*(pow(c,24.0)*0.28)+vec3(1.0,0.66,0.30)*(pow(c,200.0)*0.45);
  return col;
}
/* optical depth: thin haze everywhere + mist lying in the valleys */
float airDepth(vec3 dir,float dist,float mistMul){
  const float MB=-23.0,MH=8.0,MA=1.0/1300.0,HZ=1.0/17000.0;
  float y0=uEye,y1=uEye+dir.y*dist;
  float a=exp(-(y0-MB)/MH),b=exp(-max(y1-MB,-4.0)/MH);
  float dy=(y1-y0)/MH;
  float m=abs(dy)<0.001?a:(a-b)/dy;
  float sunBoost=1.0+0.8*pow(max(dot(dir,uSun),0.0),6.0);
  return dist*(HZ+MA*clamp(m,0.0,2.0)*mistMul)*sunBoost;
}
vec3 applyAir(vec3 col,float cover,vec3 dir,float dist,float mistMul){
  float T=exp(-airDepth(dir,dist,mistMul));
  return col*T+airColor(dir)*(1.0-T)*cover;
}`;

const G_NOISE=`
uniform sampler2D uNoise;
uniform float uTime;
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.0-2.0*f);return textureLod(uNoise,(i+f+0.5)/256.0,0.0).r;}
/* drifting cloud shadows over the land */
float cloudShade(vec2 xz){
  vec2 p=(xz+vec2(uTime*7.0,uTime*2.2));
  float n=vn(p/190.0)*0.62+vn(p/71.0+37.0)*0.26+vn(p/27.0+11.0)*0.12;
  float far=smoothstep(45.0,190.0,length(xz));
  return 1.0-0.72*smoothstep(0.50,0.64,n)*far;
}
/* wind gust strength, 0..1, travelling over the grass */
float gustAt(vec2 xz){
  vec2 w=vec2(-0.86,0.5);
  vec2 p=vec2(dot(xz,w),dot(xz,vec2(-w.y,w.x)));
  float a=vn(vec2((p.x-uTime*4.6)/13.0,p.y/10.0));
  float b=vn(vec2((p.x-uTime*7.3)/4.1+51.0,p.y/6.0));
  return clamp((a*0.72+b*0.28-0.34)*2.3,0.0,1.0);
}`;

/* height & sun-shadow lookup in the (azimuth, log r) grid */
const G_MAP=`
uniform sampler2D uHeight,uShadow;
uniform vec4 uMap; /* az0, azSpan, r0, log(r1/r0) */
vec2 mapUV(vec2 xz){float r=max(length(xz),uMap.z);return vec2((atan(xz.x,-xz.y)-uMap.x)/uMap.y,log(r/uMap.z)/uMap.w);}
float hAt(vec2 xz){return texture(uHeight,mapUV(xz)).r;}
/* sun visibility for a point yRel above the ground */
float sunVis(vec2 xz,float yRel){float s=texture(uShadow,mapUV(xz)).r;float soft=0.12+length(xz)*0.0025;return smoothstep(-soft,soft,yRel+0.06-s);}`;
