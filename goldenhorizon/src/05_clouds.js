/* ---------- clouds: tileable 3-D noise + volumetric raymarch ---------- */
const NOISE3_FS=`
uniform float uSlice,uSize,uKind;out vec4 o;
uvec3 h3(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 rnd(ivec3 c,int per){ivec3 w=((c%per)+per)%per;return vec3(h3(uvec3(w)+uvec3(per))&uvec3(0xffffu))/65535.0;}
float worley(vec3 p,int per){p*=float(per);ivec3 c=ivec3(floor(p));vec3 f=fract(p);float m=1.0;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 d=vec3(x,y,z)+rnd(c+ivec3(x,y,z),per)-f;m=min(m,dot(d,d));}
  return 1.0-clamp(sqrt(m),0.0,1.0);}
float perlin(vec3 p,int per){p*=float(per);ivec3 c=ivec3(floor(p));vec3 f=fract(p),u=f*f*f*(f*(f*6.0-15.0)+10.0);
  float n[8];for(int i=0;i<8;i++){ivec3 k=ivec3(i&1,(i>>1)&1,(i>>2)&1);vec3 g=normalize(rnd(c+k,per)*2.0-1.0+1e-4);n[i]=dot(g,f-vec3(k));}
  return mix(mix(mix(n[0],n[1],u.x),mix(n[2],n[3],u.x),u.y),mix(mix(n[4],n[5],u.x),mix(n[6],n[7],u.x),u.y),u.z);}
float wfbm(vec3 p,int per){return worley(p,per)*0.625+worley(p,per*2)*0.25+worley(p,per*4)*0.125;}
void main(){
  vec3 p=vec3(gl_FragCoord.xy/uSize,(uSlice+0.5)/uSize);
  if(uKind<0.5){
    float pf=perlin(p,4)*0.6+perlin(p,8)*0.28+perlin(p,16)*0.14;pf=clamp(pf*1.15+0.5,0.0,1.0);
    float w=wfbm(p,4);
    float pw=clamp((pf-(w-1.0))/(2.0-w),0.0,1.0);
    o=vec4(pw,wfbm(p,6),wfbm(p,12),pf);
  }else{
    o=vec4(wfbm(p,3),wfbm(p,6),wfbm(p,10),1.0);
  }
}`;
function make3D(P,size,kind){
  const t=gl.createTexture();gl.activeTexture(gl.TEXTURE15);gl.bindTexture(gl.TEXTURE_3D,t);
  gl.texStorage3D(gl.TEXTURE_3D,Math.log2(size)|0,gl.RGBA8,size,size,size);
  for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT],[gl.TEXTURE_WRAP_R,gl.REPEAT]])gl.texParameteri(gl.TEXTURE_3D,k,v);
  const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,size,size);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
  for(let z=0;z<size;z++){gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,t,0,z);use(P,{uSlice:z,uSize:size,uKind:kind});fsTri()}
  gl.deleteFramebuffer(f);gl.activeTexture(gl.TEXTURE15);gl.bindTexture(gl.TEXTURE_3D,t);gl.generateMipmap(gl.TEXTURE_3D);return t;
}

/* two towering cumulonimbus, built from clustered spheres (km) */
function buildTowers(){
  const R=RNG(8812),blobs=[],bounds=[],ranges=[];
  const tower=(azDeg,dist,base,top,wid,lean,anvil)=>{
    const az=azDeg*D2R,cx=Math.sin(az)*dist,cz=-Math.cos(az)*dist,rx=Math.cos(az),rz=Math.sin(az),start=blobs.length,H=top-base;
    const add=(lx,y,lz,r)=>blobs.push([cx+rx*lx-rz*lz,y,cz+rz*lx+rx*lz,r]);
    /* broad shelf at the base */
    for(let i=0;i<5;i++)add((i-2)*wid*0.46+R.r(-.4,.4),base+wid*0.16+R.r(-.1,.3),R.r(-1,1),wid*R.r(0.26,0.40));
    /* stacked turrets */
    for(let i=0;i<8;i++){const f=i/7;add(lean*f*H*0.30+R.r(-1,1)*wid*0.22*(1-f*0.4),base+H*(0.14+0.70*f),R.r(-1,1)*wid*0.18,wid*mix(0.50,0.27,f)*R.r(0.85,1.15))}
    /* side cells */
    for(let i=0;i<5;i++)add((R()<0.5?-1:1)*wid*R.r(0.45,0.85),base+H*R.r(0.14,0.45),R.r(-.6,.6)*wid*0.3,wid*R.r(0.17,0.29));
    if(anvil)for(let i=0;i<4;i++)add(lean*H*0.3+(i-1.2)*wid*0.40,top-wid*0.13-Math.abs(i-1.5)*0.18,R.r(-.5,.5),wid*0.24);
    let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
    for(let i=start;i<blobs.length;i++){const b=blobs[i];for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],b[k]-b[3]-0.9);hi[k]=Math.max(hi[k],b[k]+b[3]+0.9)}}
    const c=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2];
    bounds.push([c[0],c[1],c[2],Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2*0.9]);ranges.push([start,blobs.length]);
  };
  tower(-23,27,1.6,10.6,6.2,0.55,true);
  tower(3,48,1.4,10.4,7.6,-0.5,true);
  return{blobs,bounds,ranges};

}

const CLOUD_FS=(n)=>`
${G_ATMOS}
uniform sampler3D tBase,tDet;
uniform vec4 uBlob[${n}];uniform vec4 uBound[2];uniform vec4 uRange;
uniform float uT,uSteps,uLSteps;
uniform vec4 uCam; /* tanH tanV yH yLo */
in vec2 vUv;out vec4 o;
const vec3 WIND=vec3(0.011,0.0,0.002);

float towerSDF(vec3 p,int a,int b){
  float d=1e3;
  for(int i=a;i<b;i++){vec4 s=uBlob[i];float e=length(p-s.xyz)-s.w;float h=clamp(0.5+0.5*(d-e)/0.55,0.0,1.0);d=mix(d,e,h)-0.55*h*(1.0-h);}
  return d;
}
/* density: kind 0,1 = towers, 2 = low cumulus, 3 = high golden bank */
float density(vec3 p,int kind,bool fine){
  vec3 q=p-WIND*uT;
  if(kind<2){
    int a=int(kind==0?uRange.x:uRange.z),b=int(kind==0?uRange.y:uRange.w);
    float sd=towerSDF(q,a,b);
    if(sd>1.3)return 0.0;
    vec3 ev=vec3(0.0,-uT*0.0022,uT*0.0009);
    vec4 n1=texture(tBase,(q+ev)/7.3);
    vec4 n2=texture(tBase,(q+ev*1.7)/2.45+0.37);
    sd+=0.55-n1.g*1.05+(0.5-n2.g)*0.95;
    if(fine){vec3 dn=texture(tDet,(q+ev*3.0)/0.9).rgb;sd+=(0.52-(dn.r*0.6+dn.g*0.4))*0.42;}
    float d=clamp(-sd/0.30,0.0,1.0);
    return d*smoothstep(1.15,1.95,p.y+(n2.r-0.5)*0.5);
  }
  if(kind==2){
    float hf=(p.y-1.7)/1.3;if(hf<0.0||hf>1.0)return 0.0;
    vec4 cov=texture(tBase,vec3(q.x/61.0,0.31,q.z/61.0));
    float c=smoothstep(0.50,0.76,cov.r*0.55+cov.g*0.45);
    if(c<=0.0)return 0.0;
    float s=texture(tBase,q/4.7).r;
    float prof=smoothstep(0.0,0.14,hf)*smoothstep(1.0,0.25,hf);
    float d=s*prof-(1.0-c*0.72);
    if(fine)d-=(1.0-texture(tDet,q/1.1).r)*0.14;
    return clamp(d*3.2,0.0,1.0);
  }
  float hf=(p.y-4.6)/0.8;if(hf<0.0||hf>1.0)return 0.0;
  /* golden altocumulus: broad bands, broken into many small puffs */
  vec2 r=vec2(q.x*0.94+q.z*0.34,-q.x*0.34+q.z*0.94);
  vec4 cov=texture(tBase,vec3(r.x/83.0,0.63,r.y/31.0));
  vec2 m=(r-vec2(2.0,-25.0))/vec2(30.0,12.0);
  float patchM=exp(-dot(m,m))*0.24;
  float c=smoothstep(0.56,0.82,cov.r*0.5+cov.g*0.5+patchM);
  if(c<=0.0)return 0.0;
  vec2 wp=texture(tBase,vec3(r.x/17.0,0.11,r.y/13.0)).gb-0.55;
  r+=wp*3.2;
  vec4 cell=texture(tBase,vec3(r.x/9.0,0.37+p.y/13.0,r.y/6.2));
  float puffs=smoothstep(0.30,0.78,cell.g*0.72+cell.b*0.28);
  float broad=texture(tBase,vec3(r.x/21.0,0.81,r.y/8.0)).r;
  float d=(puffs*0.85+broad*0.55)*smoothstep(0.0,0.25,hf)*smoothstep(1.0,0.4,hf)-(1.06-c*0.62);
  if(fine){vec3 dn=texture(tDet,vec3(r.x/1.9,p.y/1.2,r.y/1.5)).rgb;d-=(1.0-(dn.r*0.6+dn.g*0.4))*0.20;}
  return clamp(d*2.4,0.0,1.0);
}
float hg(float c,float g){float g2=g*g;return (1.0-g2)/pow(1.0+g2-2.0*g*c,1.5);}
/* returns premultiplied radiance + transmittance, and mean distance */
vec4 march(vec3 ro,vec3 rd,float t0,float t1,int kind,float steps,float jit,out float depth){
  depth=1e5;
  if(t1<=t0)return vec4(0,0,0,1);
  bool tw=kind<2;
  float sigma=tw?7.5:(kind==2?4.5:3.8);
  float dt=(t1-t0)/steps;
  float T=1.0;vec3 col=vec3(0);float wd=0.0,wsum=0.0;
  /* light the clouds from a little further round than the disc, so they model well */
  vec3 L=normalize(vec3(sin(1.05),0.17,-cos(1.05)));
  if(kind>=2)L=normalize(vec3(uSun.x,0.02,uSun.z));
  float cosA=dot(rd,uSun);
  float t=t0+dt*jit;
  for(int i=0;i<200;i++){
    if(t>t1||T<0.012)break;
    vec3 p=ro+rd*t;
    float d=density(p,kind,true);
    if(d>0.002){
      float tau=0.0,ls=tw?0.14:0.09,lt=0.0;
      for(int k=0;k<8;k++){
        if(float(k)>=uLSteps)break;
        lt+=ls;
        tau+=density(p+L*lt,kind,k<2)*ls;
        ls*=1.75;
      }
      tau*=sigma*0.75;
      float e=0.0,a=1.0,b=1.0,g=1.0;
      for(int k=0;k<3;k++){
        float ph=mix(hg(cosA,0.62*g),hg(cosA,-0.18*g),0.38)+0.22*hg(cosA,0.88*g)*g;
        e+=a*exp(-tau*b)*min(ph,kind==3?2.2:(kind==2?2.6:6.0));a*=0.52;b*=0.30;g*=0.6;
      }
      float alt=clamp((p.y-1.0)/8.0,0.0,1.0);
      vec3 sc=mix(vec3(1.0,0.42,0.13),vec3(1.0,0.70,0.40),alt)*(tw?3.0:(kind==2?1.6:1.7));
      float hf=tw?clamp((p.y-1.4)/7.0,0.0,1.0):(kind==2?clamp((p.y-1.7)/1.3,0.0,1.0):clamp((p.y-4.6)/1.1,0.0,1.0));
      vec3 amb=mix(vec3(0.075,0.070,0.165),vec3(0.24,0.30,0.54),hf);
      if(kind==3)amb=mix(vec3(0.15,0.080,0.16),vec3(0.12,0.16,0.37),hf);
      float powder=1.0-0.55*exp(-d*5.0)*(1.0-clamp(cosA,0.0,1.0));
      if(tw)sc*=mix(vec3(0.36,0.27,0.36),vec3(1.0),smoothstep(1.3,4.2,p.y));
      vec3 S=sc*e*0.62*powder+amb*(1.0-d*0.35);
      float Tr=exp(-d*sigma*dt);
      col+=T*(1.0-Tr)*S;
      float w=T*(1.0-Tr);wd+=t*w;wsum+=w;
      T*=Tr;
    }
    t+=dt;
  }
  if(wsum>1e-4){
    depth=wd/wsum;
    /* air between us and the cloud */
    float f=exp(-depth/88.0);
    col=col*f+skyGrad(rd)*(1.0-T)*(1.0-f);
  }
  return vec4(col,T);
}
vec2 sphereHit(vec3 ro,vec3 rd,vec4 s){vec3 oc=ro-s.xyz;float b=dot(oc,rd),c=dot(oc,oc)-s.w*s.w,h=b*b-c;if(h<0.0)return vec2(1.0,0.0);h=sqrt(h);return vec2(max(-b-h,0.0),-b+h);}
void main(){
  float ny=mix(uCam.w,1.0,vUv.y);
  vec3 rd=normalize(vec3((vUv.x*2.0-1.0)*uCam.x,(ny-uCam.z)*uCam.y,-1.0));
  vec3 ro=vec3(0.0,0.002,0.0);
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  vec4 c[4];float z[4];
  vec3 rw=ro;
  for(int k=0;k<2;k++){
    vec4 b=uBound[k];b.xz+=WIND.xz*uT;
    vec2 h=sphereHit(rw,rd,b);
    c[k]=march(ro,rd,h.x,h.y,k,uSteps,jit,z[k]);
  }
  float y=max(rd.y,0.004);
  c[2]=march(ro,rd,1.7/y,min(3.0/y,1.7/y+12.0),2,rd.y>-0.01?uSteps*1.3:0.0,jit*0.7+0.15,z[2]);
  c[3]=march(ro,rd,4.6/y,min(5.4/y,4.6/y+8.0),3,rd.y>0.02?uSteps*1.8:0.0,jit*0.6+0.2,z[3]);
  /* keep a window of clear sky around the low sun */
  float sa=length(rd-uSun);float hole=exp(-sa*sa/0.0046)*0.93;
  float lowK=smoothstep(0.075,0.14,rd.y);c[2].rgb*=lowK;c[2].a=mix(1.0,c[2].a,lowK);
  float low3=smoothstep(0.05,0.11,rd.y);c[3].rgb*=low3;c[3].a=mix(1.0,c[3].a,low3);
  for(int k=0;k<4;k++){c[k].rgb*=1.0-hole;c[k].a=mix(c[k].a,1.0,hole);}
  /* composite nearest first */
  vec3 col=vec3(0);float T=1.0;bool used[4]=bool[4](false,false,false,false);
  for(int n=0;n<4;n++){
    int best=-1;float bz=1e9;
    for(int i=0;i<4;i++)if(!used[i]&&z[i]<bz){bz=z[i];best=i;}
    if(best<0)break;
    used[best]=true;col+=T*c[best].rgb;T*=c[best].a;
  }
  /* high thin cirrus, far behind everything */
  if(rd.y>0.02){
    float t=9.0/rd.y;vec2 p=(ro+rd*t).xz+vec2(uT*0.02,0.0);
    vec2 r=vec2(p.x*0.88-p.y*0.47,p.x*0.47+p.y*0.88);
    float n=texture(tBase,vec3(r.x/190.0,0.17,r.y/36.0)).b*0.55+texture(tBase,vec3(r.x/57.0,0.71,r.y/9.0)).g*0.45;
    float a=smoothstep(0.52,0.86,n)*0.42*smoothstep(0.02,0.12,rd.y)*exp(-t/400.0);
    float cs=max(dot(rd,uSun),0.0);
    vec3 cc=mix(vec3(0.44,0.34,0.46),vec3(1.25,0.68,0.30),pow(cs,4.0));
    col+=T*cc*a;T*=1.0-a;
  }
  o=vec4(col,T);
}`;

const CLOUD={buf:[],prog:null,blobs:null};
function initClouds(){
  const NP=prog(FSVS,NOISE3_FS);
  CLOUD.base=make3D(NP,128,0);CLOUD.det=make3D(NP,32,1);
  const t=buildTowers();CLOUD.towers=t;
  CLOUD.prog=prog(FSVS,CLOUD_FS(t.blobs.length));
}
function sizeClouds(w,h){CLOUD.buf.forEach(b=>freeTarget(b.rt));CLOUD.buf=[0,1,2].map(()=>({rt:target(w,h),t:0}));CLOUD.row=0}
/* render rows [y0,y0+n) of the sky for time uT */
function cloudStrip(buf,y0,n,q){
  const{rt}=buf,tw=CLOUD.towers;
  gl.bindFramebuffer(gl.FRAMEBUFFER,rt.f);gl.viewport(0,0,rt.w,rt.h);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  gl.enable(gl.SCISSOR_TEST);gl.scissor(0,y0,rt.w,n);
  use(CLOUD.prog,{tBase:CLOUD.base,tDet:CLOUD.det,uBlob:tw.blobs.flat(),uBound:tw.bounds.flat(),uRange:[...tw.ranges[0],...tw.ranges[1]],
    uT:buf.t,uSteps:q.steps,uLSteps:q.lsteps,uCam:[TANH,TANV,YH,YH-0.04],uSun:SUN,uEye:EYE});
  /* use() sends vec4 arrays through uniform4fv */
  fsTri();gl.disable(gl.SCISSOR_TEST);
}
