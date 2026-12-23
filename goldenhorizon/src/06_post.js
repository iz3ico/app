/* ---------- per-frame composite + lens ---------- */
const BG_FS=`
${G_ATMOS}${G_NOISE}
uniform sampler2D tCloudA,tCloudB,tAmb,tSun;
uniform float uMix,uDtA,uDtB;
uniform vec4 uCam;
uniform vec2 uSunC;
in vec2 vUv;out vec4 o;
vec4 soft(sampler2D s,vec2 uv,vec2 px){return 0.25*(texture(s,uv+px)+texture(s,uv-px)+texture(s,uv+vec2(px.x,-px.y))+texture(s,uv+vec2(-px.x,px.y)));}
void main(){
  vec2 ndc=vUv*2.0-1.0;
  vec3 d=normalize(vec3(ndc.x*uCam.x,(ndc.y-uCam.z)*uCam.y,-1.0));
  vec4 amb=texture(tAmb,vUv),sun=texture(tSun,vUv);
  float cov=sun.a;
  vec3 sky=vec3(0);
  float ang=length(d-uSun);
  /* how clear is the way from here to the sun? clear lanes become shafts of light */
  float lane=1.0;
  if(ang<0.75&&cov<0.999){
    vec2 p0=vec2(vUv.x,max((ndc.y-uCam.w)/(1.0-uCam.w),(0.004-uCam.w+uCam.z*0.0)/(1.0-uCam.w)));
    float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
    float acc=0.0,ws=0.0;
    for(int i=0;i<12;i++){
      float f=(float(i)+j)/12.0;
      vec2 q=mix(p0,uSunC,f*0.93);
      float T=mix(textureLod(tCloudA,q,0.0).a,textureLod(tCloudB,q,0.0).a,uMix);
      float w=1.0-0.4*f;acc+=T*w;ws+=w;
    }
    /* even a little cloud on the way counts: that is what draws the shafts */
    lane=clamp(1.0-(1.0-acc/ws)*2.4,0.0,1.0);
    lane=mix(lane,1.0,smoothstep(0.42,0.75,ang));
  }
  float beam=lane*lane;
  if(cov<0.999){
    sky=skyGrad(d);
    float R=0.0400;
    float disc=1.0-smoothstep(R*0.82,R*1.16,ang);
    float mu=sqrt(max(1.0-min(ang/(R*1.16),1.0)*min(ang/(R*1.16),1.0),0.0));
    vec3 sunCol=mix(vec3(9.0,2.3,0.10),vec3(16.0,9.0,1.2),smoothstep(0.0,0.55,mu));
    sunCol=mix(sunCol,vec3(80.0,66.0,42.0),smoothstep(0.52,0.93,mu));
    /* aureole: forward scattering in the evening haze, white-gold fading to orange */
    vec3 aur=vec3(4.4,2.15,0.42)*exp(-ang/0.017)+vec3(1.55,0.60,0.070)*exp(-ang/0.060)+vec3(0.46,0.155,0.020)*exp(-ang/0.21);
    sky+=aur;
    float through=1.0;
    float cy=(ndc.y-uCam.w)/(1.0-uCam.w);
    if(cy>0.0){
      /* slide each snapshot by the wind so the cross-fade never ghosts */
      float k=0.011/27.0*0.5/uCam.x;
      vec2 px=0.6/vec2(textureSize(tCloudA,0));
      vec4 a=soft(tCloudA,vec2(vUv.x-k*uDtA,cy),px),b=soft(tCloudB,vec2(vUv.x-k*uDtB,cy),px);
      vec4 c=mix(a,b,uMix);
      sky=sky*c.a+c.rgb;
      through=c.a*c.a;
    }
    sky+=sunCol*disc*through;
  }
  vec3 col=sky*(1.0-cov);
  if(cov>0.001){
    float dist=amb.a/cov;
    vec3 eye=vec3(0,uEye,0),w=eye+d*dist;
    float sh=cloudShade(w.xz);
    float wk=1.0-smoothstep(150.0,900.0,dist);
    float g=gustAt(w.xz);
    vec3 land=amb.rgb+sun.rgb*sh*(1.0+(g-0.25)*0.26*wk);
    float mist=0.55+0.9*vn((w.xz+vec2(uTime*3.1,uTime*1.3))/260.0+7.0);
    col+=applyAir(land,cov,d,dist,mist);
  }
  /* sunlight standing in the air: beams where the way is clear, dim lanes behind cloud */
  {
    float air=mix(1.0,(1.0-exp(-max(amb.a/max(cov,0.001),0.0)/1100.0)),cov);
    float near=exp(-ang/0.21);
    col+=vec3(1.15,0.52,0.10)*exp(-ang/0.28)*beam*0.72*air;
    col*=1.0-0.30*(1.0-lane)*exp(-ang/0.45)*(1.0-cov);
  }
  o=vec4(col,1.0);
}`;
/* 13-tap downsample / tent upsample bloom */
const DOWN_FS=`uniform sampler2D tSrc;uniform vec2 uTexel;uniform float uFirst;in vec2 vUv;out vec4 o;
vec3 s(float x,float y){vec3 c=texture(tSrc,vUv+vec2(x,y)*uTexel).rgb;if(uFirst>0.5)c=min(c,vec3(80.0));return c;}
void main(){
  vec3 a=s(-2.,-2.),b=s(0.,-2.),c=s(2.,-2.),d=s(-2.,0.),e=s(0.,0.),f=s(2.,0.),g=s(-2.,2.),h=s(0.,2.),i=s(2.,2.),j=s(-1.,-1.),k=s(1.,-1.),l=s(-1.,1.),m=s(1.,1.);
  o=vec4(e*0.125+(a+c+g+i)*0.03125+(b+d+f+h)*0.0625+(j+k+l+m)*0.125,1.0);
}`;
const UP_FS=`uniform sampler2D tSrc;uniform vec2 uTexel;uniform float uAmt;in vec2 vUv;out vec4 o;
void main(){vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture(tSrc,vUv+vec2(x,y)*uTexel).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(c/16.0*uAmt,1.0);}`;
/* crepuscular rays */
const MASK_FS=`uniform sampler2D tSrc;uniform vec2 uSunUV;in vec2 vUv;out vec4 o;
void main(){vec3 c=texture(tSrc,vUv).rgb;float l=dot(c,vec3(0.3,0.55,0.15));
  vec2 d=(vUv-uSunUV)*vec2(1.7778,1.0);
  float k=smoothstep(1.3,4.5,l)*exp(-dot(d,d)*5.0);
  o=vec4(min(c,vec3(10.0))*k,1.0);}`;
const RAY_FS=`uniform sampler2D tSrc;uniform vec2 uSunUV;uniform float uLen;in vec2 vUv;out vec4 o;
void main(){vec3 c=vec3(0);float w=0.0;vec2 d=(uSunUV-vUv)*uLen/16.0;
  float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(0.0671,0.00584))));
  for(int i=0;i<16;i++){float k=1.0-float(i)/20.0;c+=texture(tSrc,vUv+d*(float(i)+j)).rgb*k;w+=k;}
  o=vec4(c/w,1.0);}`;
const FINAL_FS=`uniform sampler2D tSrc,tBloom,tRays;uniform float uTime,uFade;uniform vec2 uSunUV;in vec2 vUv;out vec4 o;
/* ACES fitted */
vec3 aces(vec3 c){
  c=mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777)*c;
  vec3 a=c*(c+0.0245786)-0.000090537,b=c*(0.983729*c+0.4329510)+0.238081;c=a/b;
  return clamp(mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602)*c,0.0,1.0);
}
float fan(float th,float n,float seed){
  float x=fract(th)*n,i=floor(x),f=x-i;f=f*f*(3.0-2.0*f);
  return mix(fract(sin(mod(i,n)*91.7+seed)*4375.85),fract(sin(mod(i+1.0,n)*91.7+seed)*4375.85),f);
}
void main(){
  vec3 c=texture(tSrc,vUv).rgb;
  vec3 bl=texture(tBloom,vUv).rgb;
  c=mix(c,bl,0.052);
  c+=texture(tRays,vUv).rgb*vec3(1.0,0.68,0.34)*0.30;
  /* glare in the lens, as strong as the disc is uncovered */
  float see=0.0;
  for(int i=0;i<5;i++){vec2 off=i==0?vec2(0):vec2(cos(float(i)*1.5708),sin(float(i)*1.5708)*1.7778)*0.006;
    see+=smoothstep(5.0,30.0,dot(min(texture(tSrc,uSunUV+off).rgb,vec3(80.0)),vec3(0.3,0.55,0.15)));}
  see/=5.0;
  vec2 d=(vUv-uSunUV)*vec2(1.7778,1.0);float r=length(d);
  c+=(0.30+0.70*see)*(vec3(1.0,0.68,0.25)*0.50*exp(-r*23.0)+vec3(1.0,0.46,0.07)*0.22*exp(-r*8.5)+vec3(1.0,0.45,0.10)*0.040*exp(-r*2.5));
  /* shafts through the gaps: broad, uneven, never a star */
  {
    float th=atan(d.y,d.x)/6.2831853+uTime*0.00035;
    float sh=smoothstep(0.30,0.74,fan(th,13.0,1.7)*0.62+fan(th,31.0,8.3)*0.38);
    float fall=smoothstep(0.040,0.130,r)*exp(-r/0.34)*smoothstep(0.24,0.40,vUv.y)*(0.35+0.65*see);
    float down=mix(0.62,1.0,smoothstep(0.35,-0.55,d.y/max(r,1e-4)));
    c*=1.0+(sh-0.52)*0.42*fall*down;
    c+=vec3(1.0,0.48,0.10)*sh*sh*0.17*fall*down;
  }
  c=aces(c*0.87);
  /* keep the gold in the glow: the film curve would bleach it to cream */
  float gold=exp(-r*2.8)*smoothstep(0.030,0.095,r);
  c*=mix(vec3(1.0),vec3(1.06,0.83,0.45),gold);
  float limb=smoothstep(0.024,0.047,r)*exp(-max(r-0.049,0.0)*26.0);
  c*=mix(vec3(1.0),vec3(1.02,0.91,0.50),limb);
  float l=dot(c,vec3(0.2126,0.7152,0.0722));
  c=clamp(mix(vec3(l),c,1.09),0.0,1.0);
  /* cool the deep shadows a touch so the gold does not take over */
  c+=vec3(-0.004,0.000,0.012)*(1.0-smoothstep(0.0,0.35,l));
  vec2 v=vUv-0.5;c*=1.0-dot(v,v)*0.30;
  c=pow(max(c,0.0),vec3(1.0/2.2));
  float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime*7.31)*113.0,vec2(12.9898,78.233)))*43758.5453);
  c+=(g-0.5)*(1.6/255.0);
  o=vec4(c*uFade,1.0);
}`;
const POST={mips:[],rays:[]};
function initPost(){POST.down=prog(FSVS,DOWN_FS);POST.up=prog(FSVS,UP_FS);POST.mask=prog(FSVS,MASK_FS);POST.ray=prog(FSVS,RAY_FS);POST.fin=prog(FSVS,FINAL_FS);POST.bg=prog(FSVS,BG_FS)}
function sizePost(w,h){
  POST.mips.forEach(freeTarget);POST.rays.forEach(freeTarget);POST.mips=[];
  for(let i=1;i<=6;i++)POST.mips.push(target(Math.max(2,w>>i),Math.max(2,h>>i)));
  POST.rays=[target(w>>2,h>>2),target(w>>2,h>>2)];
}
const sunUV=()=>[(SUN[0]/-SUN[2]/TANH)*0.5+0.5,(SUN[1]/-SUN[2]/TANV+YH)*0.5+0.5];
function drawPost(src,time,fade){
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  const m=POST.mips,to=r=>{gl.bindFramebuffer(gl.FRAMEBUFFER,r?r.f:null);gl.viewport(0,0,r?r.w:canvas.width,r?r.h:canvas.height)};
  let s=src;
  for(let i=0;i<m.length;i++){to(m[i]);use(POST.down,{tSrc:s.t,uTexel:[1/s.w,1/s.h],uFirst:i?0:1});fsTri();s=m[i]}
  const suv=sunUV(),[ra,rb]=POST.rays;
  to(ra);use(POST.mask,{tSrc:m[1].t,uSunUV:suv});fsTri();
  let a=ra,b=rb;
  for(const len of[0.9,0.34,0.11]){to(b);use(POST.ray,{tSrc:a.t,uSunUV:suv,uLen:len});fsTri();[a,b]=[b,a]}
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  for(let i=m.length-1;i>0;i--){to(m[i-1]);use(POST.up,{tSrc:m[i].t,uTexel:[1/m[i].w,1/m[i].h],uAmt:0.72});fsTri()}
  gl.disable(gl.BLEND);
  /* normalise the accumulated bloom energy in the final mix */
  to(null);use(POST.fin,{tSrc:src.t,tBloom:POST.mips[0].t,tRays:a.t,uTime:time,uFade:fade,uSunUV:suv});fsTri();
}
