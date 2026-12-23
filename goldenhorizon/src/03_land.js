/* ---------- the land ---------- */
const MAP={az0:-78*D2R,az1:78*D2R,r0:0.8,r1:42000,nu:768,nv:1024};
MAP.lr=Math.log(MAP.r1/MAP.r0);
const RSPLIT=56; /* nearer: drawn every frame (moves). farther: painted once */

/* designed ridges: az(deg), dist, half length, half width, height, tilt(deg) */
const RIDGES=[
  [-33,150,90,46,17,18],
  [30,235,120,52,11,-24],
  [-9,390,210,80,17,9],
  [19,610,260,105,19,-12],
  [-30,760,240,150,37,28],
  [2,1150,520,190,27,4],
  [34,1500,420,300,48,-30],
  [-22,2100,800,330,56,12],
  [9,3100,1400,420,58,-6],
  [-36,4300,1500,700,128,30],
  [28,5600,2200,800,120,-18],
  [-6,7600,3600,900,128,3],
].map(([a,d,l,w,h,t])=>{const az=a*D2R,cx=Math.sin(az)*d,cz=-Math.cos(az)*d,ta=az+t*D2R;return{cx,cz,ux:Math.cos(ta),uz:Math.sin(ta),l,w,h}});

const BASE=[[0,0],[7,-0.12],[16,-0.9],[30,-2.9],[60,-8.5],[110,-17],[190,-23],[400,-24],[900,-27],[2000,-30],[5000,-36],[12000,-40],[50000,-40]];
function baseH(r){for(let i=1;i<BASE.length;i++)if(r<=BASE[i][0]){const a=BASE[i-1],b=BASE[i];const t=(r-a[0])/(b[0]-a[0]);return mix(a[1],b[1],t*t*(3-2*t)*0.5+t*0.5)}return -40}

function landH(x,z){
  const r=Math.hypot(x,z);
  const wx=x+noise2(x/330+3,z/330)*75*sstep(40,600,r),wz=z+noise2(x/330,z/330+9)*75*sstep(40,600,r);
  let h=baseH(r);
  /* ridges combine like a soft maximum so crests stay distinct */
  let sum=0;
  for(const q of RIDGES){const dx=wx-q.cx,dz=wz-q.cz;const a=(dx*q.ux+dz*q.uz)/q.l,b=(-dx*q.uz+dz*q.ux)/q.w;
    const e=a*a*a*a*0.55+a*a*0.45+b*b;if(e>9)continue;
    const lump=1+0.28*noise2(wx/(q.w*1.1)+q.h,wz/(q.w*1.1));
    const v=q.h*Math.exp(-e*1.15)*lump;sum+=v*v*v}
  h+=Math.cbrt(sum);
  h+=noise2(x/21,z/21)*0.55*sstep(5,40,r);
  h+=noise2(x/63+17,z/63)*2.3*sstep(14,110,r);
  h+=noise2(wx/180,wz/180+5)*5.0*sstep(60,330,r);
  h+=noise2(wx/520+8,wz/520)*8.5*sstep(200,900,r);
  h+=noise2(wx/1500,wz/1500+2)*13*sstep(700,2600,r);
  h+=noise2(x/5.3,z/5.3)*0.09*sstep(2,9,r);
  /* a wide vale opening toward the sun */
  const az=Math.atan2(x,-z),dv=(az-SUN_AZ*0.9)/0.23;
  h-=Math.exp(-dv*dv)*sstep(150,700,r)*(1-sstep(5000,9000,r))*11;
  /* the far Rockies-like range */
  if(r>7000){const m=sstep(9000,14500,r)*(1-sstep(17500,26000,r));
    let s=0,amp=1,f=1/2600;for(let o=0;o<5;o++){const n=1-Math.abs(noise2(x*f+o*7.3,z*f));s+=n*n*amp;amp*=0.52;f*=2.13}
    const gap=1-0.5*Math.exp(-Math.pow((az-SUN_AZ)/0.14,2));
    h+=m*gap*Math.max(0,s-0.55)*(345+noise2(x/6000,z/6000)*200)}
  return h;
}

let HMAP,HTEX,EYE=2;
function mapXZ(u,v){const az=MAP.az0+(MAP.az1-MAP.az0)*u,r=MAP.r0*Math.exp(MAP.lr*v);return[Math.sin(az)*r,-Math.cos(az)*r]}
async function buildHeights(progress){
  const{nu,nv}=MAP;HMAP=new Float32Array(nu*nv);
  for(let j=0;j<nv;j++){for(let i=0;i<nu;i++){const[x,z]=mapXZ((i+0.5)/nu,(j+0.5)/nv);HMAP[j*nu+i]=landH(x,z)}
    if(j%64===63){progress(j/nv);await tick()}}
  HTEX=tex2D(nu,nv,gl.R16F,gl.RED,gl.FLOAT,HMAP);
  EYE=heightAt(0,-1)+1.42;
}
function heightAt(x,z){const{nu,nv}=MAP;const r=Math.max(Math.hypot(x,z),MAP.r0);
  let u=(Math.atan2(x,-z)-MAP.az0)/(MAP.az1-MAP.az0)*nu-0.5,v=Math.log(r/MAP.r0)/MAP.lr*nv-0.5;
  u=clamp(u,0,nu-1.001);v=clamp(v,0,nv-1.001);const i=u|0,j=v|0,fu=u-i,fv=v-j,k=j*nu+i;
  return mix(mix(HMAP[k],HMAP[k+1],fu),mix(HMAP[k+nu],HMAP[k+nu+1],fu),fv)}

/* height above ground at which the low sun reaches each spot (soft, long shadows) */
let STEX;
function buildShadows(){
  const P=prog(FSVS,`${G_MAP}
  uniform vec3 uSun;in vec2 vUv;out vec4 o;
  void main(){
    float az=uMap.x+uMap.y*vUv.x,r=uMap.z*exp(uMap.w*vUv.y);
    vec2 p=vec2(sin(az),-cos(az))*r;
    float h0=texture(uHeight,vUv).r;
    vec2 sd=normalize(uSun.xz);float k=uSun.y/length(uSun.xz);
    float need=-4.0,t=0.35+r*0.004;
    for(int i=0;i<150;i++){
      vec2 q=p+sd*t;
      float h=texture(uHeight,mapUV(q)).r;
      need=max(need,h-(h0+t*k));
      t*=1.062;t+=0.12;
      if(t>12000.0)break;
    }
    o=vec4(need,0,0,1);
  }`);
  const rt=target(1024,1280,gl.R16F);gl.viewport(0,0,rt.w,rt.h);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  use(P,{uHeight:HTEX,uMap:MAPU(),uSun:SUN});fsTri();STEX=rt.t;
}
const MAPU=()=>[MAP.az0,MAP.az1-MAP.az0,MAP.r0,MAP.lr];

/* polar terrain mesh, finer near the eye */
const TERR={};
function buildTerrain(nAz){
  const az0=-47*D2R,az1=47*D2R,nr=Math.round(nAz*1.06);
  const rows=[];const r0=0.8,r1=34000;
  for(let j=0;j<=nr;j++){const t=j/nr;rows.push(r0*Math.pow(r1/r0,t))}
  const nx=nAz+1,pos=new Float32Array(nx*(nr+1)*3);
  for(let j=0;j<=nr;j++)for(let i=0;i<nx;i++){const az=mix(az0,az1,i/nAz),r=rows[j],x=Math.sin(az)*r,z=-Math.cos(az)*r,k=(j*nx+i)*3;pos[k]=x;pos[k+1]=heightAt(x,z);pos[k+2]=z}
  const idx=new Uint32Array(nAz*nr*6);let p=0,split=0;
  for(let j=0;j<nr;j++){if(rows[j]<RSPLIT)split=(j+1)*nAz*6;for(let i=0;i<nAz;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;idx[p++]=a;idx[p++]=b;idx[p++]=c;idx[p++]=b;idx[p++]=d;idx[p++]=c}}
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,pos,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);gl.bindVertexArray(null);
  if(TERR.vao){gl.deleteVertexArray(TERR.vao);TERR.bufs.forEach(b=>gl.deleteBuffer(b))}
  Object.assign(TERR,{vao,near:split,total:idx.length,bufs:[vb,ib]});
}
const TERR_VS=`
layout(location=0) in vec3 aPos;
uniform mat4 uVP;uniform float uEye;
out vec3 vP;
void main(){vP=aPos;gl_Position=uVP*vec4(aPos,1.0);}`;
const TERR_FS=`${G_ATMOS}${G_NOISE}${G_MAP}
in vec3 vP;
#ifdef BAKE
layout(location=0) out vec4 oAmb;layout(location=1) out vec4 oSun;
#else
out vec4 oCol;
#endif
void main(){
  vec2 xz=vP.xz;float r=length(xz);
  vec3 V=normalize(vec3(0.0,uEye,0.0)-vP);
  float e=max(0.35,r*0.004);
  vec3 N=normalize(vec3(hAt(xz-vec2(e,0))-hAt(xz+vec2(e,0)),2.0*e,hAt(xz-vec2(0,e))-hAt(xz+vec2(0,e))));
  /* tussock-scale relief that the mesh can't hold */
  /* blend between fixed scales (a scale that follows r would smear into radial stripes) */
  float fs=clamp(r*0.006,0.5,9.0),lv=log2(fs),s0=exp2(floor(lv)),s1=s0*2.0,lf=fract(lv);
  float n0=mix(vn(xz/s0),vn(xz/s1),lf);
  float nx=mix(vn(xz/s0+vec2(0.6,0.0)),vn(xz/s1+vec2(0.6,0.0)),lf),nz=mix(vn(xz/s0+vec2(0.0,0.6)),vn(xz/s1+vec2(0.0,0.6)),lf);
  N=normalize(N+vec3(n0-nx,0.0,n0-nz)*0.85);
  /* patches of straw, ochre, beige, russet: several scales, no repeats */
  float a=vn(xz/97.0+vec2(vn(xz/41.0)*1.4,3.0)),b=vn(xz/29.0+71.0),c=vn(vec2(xz.x/340.0,xz.y/150.0)+13.0),d=vn(xz/7.3+5.0);
  vec3 alb=mix(vec3(0.36,0.215,0.062),vec3(0.56,0.40,0.155),smoothstep(0.38,0.66,a));
  alb=mix(alb,vec3(0.60,0.48,0.27),smoothstep(0.55,0.76,b)*0.7);
  alb=mix(alb,vec3(0.245,0.125,0.045),smoothstep(0.54,0.70,c)*0.85);
  alb=mix(alb,vec3(0.25,0.22,0.075),smoothstep(0.62,0.80,vn(xz/230.0+91.0))*0.6);
  alb*=0.80+0.40*d;
  /* combed streaks left by the wind */
  vec2 sc=vec2(dot(xz,vec2(0.86,0.5))/5.0,dot(xz,vec2(-0.5,0.86))/0.7);
  float st=mix(vn(sc/s0+33.0),vn(sc/s1+33.0),lf);
  alb*=0.84+0.32*st;
  float nearK=smoothstep(12.0,110.0,r);
  alb*=mix(0.34,1.0,nearK); /* dark thatch under the near grass */
  if(r<40.0){vec2 sc2=vec2(dot(xz,vec2(0.86,-0.5))*3.0,dot(xz,vec2(0.5,0.86))*19.0);
    alb*=mix(0.35+1.3*vn(sc2)*vn(xz*7.0+31.0)*1.5,1.0,smoothstep(14.0,40.0,r));}
  float vis=sunVis(xz,mix(0.05,0.35,nearK));
  float ndl=dot(N,uSun);
  float back=pow(max(dot(-V,uSun),0.0),5.0);
  /* grass is a fuzzy surface: wrapped light + glow along grazing crests */
  float graze=pow(1.0-clamp(dot(N,V),0.0,1.0),5.0);
  vec3 sunC=SUNLIGHT*vis*alb*(clamp(ndl*0.9+0.16,0.0,1.0)*0.56+back*(0.10+graze*0.85)*smoothstep(-0.12,0.12,ndl+0.06));
  float ao=mix(0.55,1.0,smoothstep(0.2,0.75,vn(xz/23.0+19.0)*0.6+N.y*0.4));
  vec3 amb=alb*(vec3(0.24,0.27,0.43)*(0.55+0.45*N.y)+vec3(0.20,0.11,0.035)*(1.0-0.5*N.y))*ao*0.92;
#ifdef BAKE
  oAmb=vec4(amb,distance(vec3(0,uEye,0),vP));oSun=vec4(sunC,1.0);
#else
  vec3 col=amb+sunC*cloudShade(xz);
  vec3 D=vP-vec3(0,uEye,0);float dist=length(D);
  oCol=vec4(applyAir(col,1.0,D/dist,dist,1.0),1.0);
#endif
}`;
