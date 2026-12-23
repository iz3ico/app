/* ---------- per-frame composite + lens ---------- */
const BG_FS=`
${G_ATMOS}${G_NOISE}
uniform sampler2D tCloudA,tCloudB,tAmb,tSun;
uniform float uMix,uDtA,uDtB;
uniform vec4 uCam;
in vec2 vUv;out vec4 o;
vec4 soft(sampler2D s,vec2 uv,vec2 px){return 0.25*(texture(s,uv+px)+texture(s,uv-px)+texture(s,uv+vec2(px.x,-px.y))+texture(s,uv+vec2(-px.x,px.y)));}
void main(){
  vec2 ndc=vUv*2.0-1.0;
  vec3 d=normalize(vec3(ndc.x*uCam.x,(ndc.y-uCam.z)*uCam.y,-1.0));
  vec4 amb=texture(tAmb,vUv),sun=texture(tSun,vUv);
  float cov=sun.a;
  vec3 sky=vec3(0);
  if(cov<0.999){
    sky=skyGrad(d);
    float ang=length(d-uSun);
    float R=0.0215;
    float disc=1.0-smoothstep(R*0.93,R*1.04,ang);
    float limb=sqrt(max(1.0-pow(ang/(R*1.04),2.0),0.0));
    sky=mix(sky,mix(vec3(2.7,0.24,0.0),vec3(4.4,0.80,0.02),limb),disc);
    float cy=(ndc.y-uCam.w)/(1.0-uCam.w);
    if(cy>0.0){
      /* slide each snapshot by the wind so the cross-fade never ghosts */
      float k=0.011/27.0*0.5/uCam.x;
      vec2 px=0.6/vec2(textureSize(tCloudA,0));
      vec4 a=soft(tCloudA,vec2(vUv.x-k*uDtA,cy),px),b=soft(tCloudB,vec2(vUv.x-k*uDtB,cy),px);
      vec4 c=mix(a,b,uMix);
      sky=sky*c.a+c.rgb;
    }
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
  o=vec4(col,1.0);
}`;
/* 13-tap downsample / tent upsample bloom */
const DOWN_FS=`uniform sampler2D tSrc;uniform vec2 uTexel;uniform float uFirst;in vec2 vUv;out vec4 o;
vec3 s(float x,float y){vec3 c=texture(tSrc,vUv+vec2(x,y)*uTexel).rgb;if(uFirst>0.5)c=min(c,vec3(24.0));return c;}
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
  float k=smoothstep(0.85,2.6,l)*exp(-dot(d,d)*7.0);
  o=vec4(min(c,vec3(7.0))*k,1.0);}`;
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
void main(){
  vec3 c=texture(tSrc,vUv).rgb;
  vec3 bl=texture(tBloom,vUv).rgb;
  c=mix(c,bl,0.04);
  c+=texture(tRays,vUv).rgb*vec3(1.0,0.76,0.48)*0.24;
  /* veiling glare around the low sun */
  vec2 d=(vUv-uSunUV)*vec2(1.7778,1.0);float r=length(d);
  c+=vec3(1.0,0.46,0.12)*(0.085*exp(-r*7.0)+0.016*exp(-r*2.2));
  c=aces(c*0.90);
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
