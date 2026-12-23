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

/* Cumulonimbus shapes: a few hand-placed masses, each budding smaller and smaller heads (km).
   They are baked once into 3-D textures, so thousands of bumps cost nothing per frame. */
function buildTowers(){
  const R=RNG(8812);
  const dir=()=>{for(;;){const x=R.r(-1,1),y=R.r(-1,1),z=R.r(-1,1),l=Math.hypot(x,y,z);if(l<=1&&l>0.2)return[x/l,y/l,z/l]}};
  const tower=(azDeg,dist,grow,prim,seedKids)=>{
    const az=azDeg*D2R,cx=Math.sin(az)*dist,cz=-Math.cos(az)*dist;
    const main=prim.map(p=>[(p[0]+R.r(-.15,.15))*grow,1.8+(p[1]-1.8)*grow,(p[2]+R.r(-.25,.25))*grow,p[3]*grow]),all=[...main];
    const buried=(x,y,z,r,skip)=>main.some(q=>q!==skip&&Math.hypot(x-q[0],y-q[1],z-q[2])+r<q[3]*0.94);
    for(const P of main){
      const n=Math.round(seedKids*Math.pow(P[3]/1.5,1.3));
      for(let i=0,tries=0;i<n&&tries<n*6;tries++){
        const d=dir();if(d[1]<-0.2||d[2]<-0.45)continue;
        const big=R()<0.16,r=P[3]*(big?R.r(0.46,0.62):R.r(0.18,0.40)),k=P[3]*R.r(0.80,0.98);
        const x=P[0]+d[0]*k,y=P[1]+d[1]*k,z=P[2]+d[2]*k;
        if(buried(x,y,z,r,P))continue;
        all.push([x,y,z,r]);i++;
        for(let j=0,t2=0;j<6&&t2<30;t2++){
          const e=dir();if(e[0]*d[0]+e[1]*d[1]+e[2]*d[2]<0.1||e[2]<-0.5)continue;
          const rr=r*R.r(0.24,0.46),kk=r*R.r(0.84,1.02),X=x+e[0]*kk,Y=y+e[1]*kk,Z=z+e[2]*kk;
          if(buried(X,Y,Z,rr,P))continue;
          all.push([X,Y,Z,rr]);j++;
        }
      }
    }
    const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
    for(const b of all)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],b[k]-b[3]-0.75);hi[k]=Math.max(hi[k],b[k]+b[3]+0.75)}
    return{spheres:all,frame:[cx,cz,Math.cos(az),Math.sin(az)],min:lo,size:hi.map((v,k)=>v-lo[k])};
  };
  return[
    /* the great head on the left: one tall column, two lower turrets with sky between them */
    tower(-23,25,1.08,[
      [-4.6,2.3,0.2,0.80],[-3.0,2.5,0.4,0.92],[-1.2,2.8,0.0,1.32],[0.9,2.9,0.2,1.70],[2.8,2.5,0.4,1.05],[4.8,2.2,0.3,0.55],
      [0.0,4.3,0.0,1.75],[0.8,5.9,0.1,1.40],[0.35,7.2,-0.2,1.28],[1.35,8.5,0.0,1.12],[0.75,9.5,0.2,0.72],[2.2,7.7,0.3,0.70],
      [-3.7,4.0,0.7,1.05],[-4.0,5.2,0.6,0.78],[-3.5,6.0,0.7,0.52],
      [3.6,3.9,0.9,0.92],[4.3,4.8,0.9,0.55]],20),
    /* a second, far away and leaning, veiled by the evening air */
    tower(3,44,1.06,[
      [-5.2,2.3,0,0.80],[-3.2,2.6,0,1.25],[-0.4,2.9,0,1.75],[2.6,2.4,0,1.15],[5.2,2.1,0,0.65],
      [-0.5,4.6,0,1.55],[-1.5,6.0,0,1.35],[-1.7,7.3,0,1.15],[-0.9,8.3,0,0.85],[-2.9,8.0,0,0.60],
      [3.4,3.7,0,0.80]],16),
  ];
}
const BAKE_R=0.7,VOL=[192,160,88];
/* splat every sphere into the slices it crosses; MAX blending makes their union */
function bakeTower(P,t){
  const[sx,sy,sz]=VOL,tex=gl.createTexture();gl.activeTexture(gl.TEXTURE15);gl.bindTexture(gl.TEXTURE_3D,tex);
  gl.texStorage3D(gl.TEXTURE_3D,1,gl.R8,sx,sy,sz);
  for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_3D,k,v);
  const f=gl.createFramebuffer(),vao=gl.createVertexArray(),buf=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(t.spheres.flat()),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);gl.vertexAttribDivisor(0,1);
  gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,sx,sy);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendEquation(gl.MAX);
  for(let z=0;z<sz;z++){
    gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,0,z);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    use(P,{uZ:t.min[2]+t.size[2]*(z+0.5)/sz,uMin:t.min,uSize:t.size,uK:BAKE_R});gl.bindVertexArray(vao);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,t.spheres.length);
  }
  gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.deleteVertexArray(vao);gl.deleteBuffer(buf);gl.deleteFramebuffer(f);
  return tex;
}
const BAKE_VS=`
layout(location=0) in vec4 iS;
uniform float uZ,uK;uniform vec3 uMin,uSize;
out vec2 vP;flat out vec4 vS;
void main(){
  float dz=uZ-iS.z,rr=(iS.w+uK)*(iS.w+uK)-dz*dz;
  vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.0-1.0;
  vP=iS.xy+c*sqrt(max(rr,0.0));vS=iS;
  gl_Position=rr<=0.0?vec4(2.0,2.0,2.0,1.0):vec4((vP-uMin.xy)/uSize.xy*2.0-1.0,0.0,1.0);
}`;
const BAKE_FS=`
uniform float uZ,uK;in vec2 vP;flat in vec4 vS;out vec4 o;
void main(){o=vec4(clamp(0.5-(length(vec3(vP,uZ)-vS.xyz)-vS.w)/(2.0*uK),0.0,1.0));}`;

const CLOUD_FS=`
${G_ATMOS}
uniform sampler3D tBase,tDet,tT0,tT1;
uniform sampler2D tHist;
uniform vec4 uF0,uF1;uniform vec3 uMin0,uSize0,uMin1,uSize1;
uniform float uT,uSteps,uLSteps,uHistW,uShift,uSeed;
uniform vec4 uCam; /* tanH tanV yH yLo */
in vec2 vUv;out vec4 o;
const vec3 WIND=vec3(0.011,0.0,0.002);
/* the great heads wander to and fro over many minutes, so the composition never leaves the frame */
vec3 drift(float t){return vec3(1.0,0.0,0.18)*(2.2*(sin(t*0.005)+0.35*sin(t*0.0131+1.7))-0.62);}

/* rough signed distance to the baked mass (km, negative inside) */
float towerSD(vec3 q,int k){
  vec4 F=k==0?uF0:uF1;vec2 d=q.xz-F.xy;
  vec3 l=vec3(F.z*d.x+F.w*d.y,q.y,-F.w*d.x+F.z*d.y);
  vec3 u=(l-(k==0?uMin0:uMin1))/(k==0?uSize0:uSize1);
  if(any(lessThan(u,vec3(0)))||any(greaterThan(u,vec3(1))))return 9.0;
  float f=k==0?textureLod(tT0,u,0.0).r:textureLod(tT1,u,0.0).r;
  return (0.5-f)*1.4;
}
/* density: kind 0,1 = towers, 2 = low cumulus, 3 = high golden bank; lod 0 = full detail */
float density(vec3 p,int kind,int lod){
  vec3 q=p-(kind<2?drift(uT):WIND*uT);
  if(kind<2){
    /* slow churning: the whole outline creeps, the small buds change faster */
    vec3 w=textureLod(tBase,q/8.3+vec3(uT*0.00021,-uT*0.00037,uT*0.00013),0.0).gba;
    float sd=towerSD(q+(w-vec3(0.45,0.45,0.55))*vec3(0.75,0.55,0.75),kind);
    if(sd>0.62)return 0.0;
    vec3 ev=vec3(uT*0.0006,-uT*0.0021,uT*0.0009);
    vec4 n1=textureLod(tBase,(q+ev)/3.3,0.0);
    sd+=(0.50-n1.g)*0.44+(0.5-n1.b)*0.08;
    if(lod<2){vec3 dn=textureLod(tDet,(q+ev*2.2)/1.15,0.0).rgb;sd+=(0.50-(dn.r*0.62+dn.g*0.38))*0.17;}
    float low=smoothstep(4.6,2.0,p.y);
    if(lod<1){
      vec3 e2=textureLod(tDet,(q+ev*3.5)/0.39+n1.rgb*0.35,0.0).rgb;
      float h=e2.r*0.6+e2.g*0.3+e2.b*0.1;
      sd+=mix(0.50-h,h-0.50,low)*0.08;   /* cauliflower above, torn rags below */
    }
    float d=clamp(-sd/mix(0.085,0.30,low),0.0,1.0);
    d*=clamp(0.35+1.25*n1.r*n1.r+0.2*n1.a,0.0,1.4);
    /* thin ragged veil trailing off the flanks */
    if(sd>-0.05){
      float v=textureLod(tBase,vec3(q.x/2.3,q.y/1.6,q.z/2.3)+ev*0.4,0.0).r;
      d=max(d,smoothstep(0.55,0.0,sd)*smoothstep(0.66,0.94,v)*0.08);
    }
    return d*smoothstep(1.72,2.12,p.y+(n1.a-0.5)*0.75);
  }
  if(kind==2){
    float hf=(p.y-1.7)/1.2;if(hf<0.0||hf>1.0)return 0.0;
    vec4 cov=textureLod(tBase,vec3(q.x/53.0,0.31,q.z/53.0),0.0);
    float c=smoothstep(0.54,0.80,cov.r*0.55+cov.g*0.45);
    if(c<=0.0)return 0.0;
    vec4 s=textureLod(tBase,q/3.7+vec3(0.0,-uT*0.0004,0.0),0.0);
    float prof=smoothstep(0.0,0.16,hf)*smoothstep(1.0,0.2,hf);
    float d=(s.r*0.8+s.g*0.2)*prof-(1.0-c*0.66);
    if(lod<1){vec3 a=textureLod(tDet,q/0.95,0.0).rgb,b=textureLod(tDet,q/0.33,0.0).rgb;d-=(1.0-a.r)*0.22+(1.0-b.r)*0.09-0.07;}
    return clamp(d*2.6,0.0,1.0);
  }
  float hf=(p.y-4.6)/0.8;if(hf<0.0||hf>1.0)return 0.0;
  /* altocumulus torn into uneven drifts, no two puffs alike */
  vec2 r=vec2(q.x*0.94+q.z*0.34,-q.x*0.34+q.z*0.94);
  vec2 wp=textureLod(tBase,vec3(r.x/19.0,0.11,r.y/14.0),0.0).gb-0.5;
  r+=wp*5.0;
  float cov=textureLod(tBase,vec3(r.x/79.0,0.63,r.y/29.0),0.0).r*0.55+textureLod(tBase,vec3(r.x/27.0,0.23,r.y/11.0),0.0).g*0.45;
  vec2 m=(r-vec2(4.0,-27.0))/vec2(26.0,11.0);
  float c=smoothstep(0.51,0.80,cov+exp(-dot(m,m))*0.17-0.03);
  if(c<=0.0)return 0.0;
  float body=textureLod(tBase,vec3(r.x/13.0,0.37+p.y/13.0,r.y/6.5),0.0).r;
  float grain=textureLod(tBase,vec3(r.x/4.3,0.71+p.y/5.0,r.y/3.1),0.0).g;
  float d=(body*0.62+grain*0.55)*smoothstep(0.0,0.3,hf)*smoothstep(1.0,0.35,hf)-(1.03-c*0.50);
  if(lod<1){vec3 dn=textureLod(tDet,vec3(r.x/1.5,p.y/0.8,r.y/1.1),0.0).rgb;d-=(1.0-(dn.r*0.6+dn.g*0.4))*0.30-0.13;}
  return clamp(d*2.0,0.0,1.0)*(0.55+0.45*c);
}
float hg(float c,float g){float g2=g*g;return (1.0-g2)/pow(1.0+g2-2.0*g*c,1.5);}
/* returns premultiplied radiance + transmittance, and mean distance */
vec4 march(vec3 ro,vec3 rd,float t0,float t1,int kind,float steps,float jit,out float depth){
  depth=1e5;
  if(t1<=t0||steps<1.0)return vec4(0,0,0,1);
  bool tw=kind<2;
  float sigma=tw?8.0:(kind==2?4.2:3.1);
  float dt=(t1-t0)/steps;
  float T=1.0;vec3 col=vec3(0);float wd=0.0,wsum=0.0;
  /* light the clouds from a little further round than the disc, so they model well */
  vec3 L=normalize(vec3(sin(1.45),0.06,-cos(1.45)));
  if(kind>=2)L=normalize(vec3(uSun.x,-0.015,uSun.z));
  float cosA=dot(rd,uSun),fwd=max(cosA,0.0);
  float t=t0+dt*jit;
  for(int i=0;i<220;i++){
    if(t>t1||T<0.008)break;
    vec3 p=ro+rd*t;
    float d=density(p,kind,0);
    if(d>0.002){
      float tau=0.0,ls=tw?0.07:0.08,lt=0.0;
      for(int k=0;k<9;k++){
        if(float(k)>=uLSteps)break;
        lt+=ls;
        tau+=density(p+L*(lt-ls*0.5),kind,k<3?1:2)*ls;
        ls*=1.6;
      }
      tau*=sigma*(tw?1.15:0.75);
      float face=1.0,roof=1.0,flank=0.0;
      if(tw){
        vec3 pw=p-drift(uT);float s0=towerSD(pw,kind);
        float k1=(towerSD(pw+L*0.28,kind)-s0)/0.28,k2=(towerSD(pw+L*1.1,kind)-s0)/1.1;
        face=mix(0.22,1.30,smoothstep(-0.45,0.85,k1*0.55+k2*0.65));
        flank=smoothstep(0.05,0.95,(towerSD(pw+uSun*0.42,kind)-s0)/0.42);
        roof=smoothstep(-0.5,0.7,(towerSD(pw+vec3(0.0,0.6,0.0),kind)-s0)/0.6);
      }
      float e=0.0,a=1.0,b=1.0,g=1.0;
      for(int k=0;k<3;k++){
        float ph=mix(hg(cosA,0.62*g),hg(cosA,-0.18*g),0.38)+0.22*hg(cosA,0.88*g)*g;
        e+=a*exp(-tau*b)*min(ph,kind==3?2.2:(kind==2?3.0:6.0));a*=0.44;b*=0.30;g*=0.6;
      }
      float hf=tw?clamp((p.y-1.6)/7.2,0.0,1.0):(kind==2?clamp((p.y-1.7)/1.2,0.0,1.0):clamp((p.y-4.6)/0.9,0.0,1.0));
      /* how much open sky sits above this point */
      float up=tw?density(p+vec3(0.0,0.30,0.0),kind,2)+density(p+vec3(0.0,0.95,0.0),kind,2)*1.2:0.0;
      float open=exp(-up*1.9)*mix(0.45,1.0,roof);
      vec3 sunc=mix(vec3(1.0,0.38,0.17),vec3(1.0,0.63,0.33),smoothstep(2.0,5.0,p.y));
      sunc=mix(sunc,vec3(1.0,0.80,0.57),smoothstep(5.0,9.5,p.y));
      if(kind==2)sunc=vec3(1.0,0.48,0.22);
      if(kind==3)sunc=vec3(1.0,0.64,0.36);
      vec3 sc=sunc*face*(tw?3.3:(kind==2?1.25:1.05));
      if(tw)sc*=mix(vec3(0.09,0.10,0.20),vec3(1.0),smoothstep(1.9,6.2,p.y));
      vec3 amb=mix(vec3(0.062,0.080,0.165),vec3(0.21,0.27,0.51),hf)*(0.34+0.66*open)+vec3(0.022,0.014,0.022)*(1.0-hf);
      if(kind==3)amb=mix(vec3(0.19,0.11,0.19),vec3(0.12,0.15,0.34),hf);
      float powder=1.0-0.50*exp(-d*4.0)*(1.0-fwd);
      vec3 S=sc*e*0.62*powder+amb*(1.0-min(d,1.0)*0.30);
      /* golden lining where the edge is thin and the sun reaches it */
      S+=vec3(1.0,0.60,0.20)*exp(-tau*0.8)*(1.0-clamp(d*1.6,0.0,1.0))*(0.12+5.5*pow(fwd,10.0));
      /* the sides that face the sun itself wear a warm golden rim */
      S+=vec3(1.0,0.56,0.15)*flank*pow(fwd,5.0)*1.9*(1.0-min(d,1.0)*0.55)*smoothstep(1.8,3.2,p.y);
      float Tr=exp(-d*sigma*dt);
      col+=T*(1.0-Tr)*S;
      float w=T*(1.0-Tr);wd+=t*w;wsum+=w;
      T*=Tr;
      t+=dt;
    }else t+=dt*(tw?1.35:1.0);
  }
  if(wsum>1e-4){
    depth=wd/wsum;
    /* air between us and the cloud: near heads stay crisp, far ones turn pale */
    float f=exp(-max(depth-14.0,0.0)/(kind==1?95.0:80.0));
    col=col*f+(skyGrad(rd)*1.04+vec3(0.02,0.015,0.02))*(1.0-T)*(1.0-f);
  }
  return vec4(col,T);
}
vec2 towerBox(vec3 ro,vec3 rd,vec4 F,vec3 mn,vec3 sz){
  F.xy+=drift(uT).xz;vec2 d=ro.xz-F.xy;
  vec3 o=vec3(F.z*d.x+F.w*d.y,ro.y,-F.w*d.x+F.z*d.y),r=vec3(F.z*rd.x+F.w*rd.z,rd.y,-F.w*rd.x+F.z*rd.z);
  r+=vec3(1e-6);
  vec3 a=(mn-o)/r,b=(mn+sz-o)/r,lo=min(a,b),hi=max(a,b);
  float t0=max(max(lo.x,lo.y),max(lo.z,0.0)),t1=min(hi.x,min(hi.y,hi.z));
  return vec2(t0,t1);
}
void over(inout vec3 col,inout float T,vec3 c,float a){col+=T*c*a;T*=1.0-a;}
float nz(vec2 p,float z){return textureLod(tBase,vec3(p,z),0.0).r;}
void main(){
  float ny=mix(uCam.w,1.0,vUv.y);
  vec3 rd=normalize(vec3((vUv.x*2.0-1.0)*uCam.x,(ny-uCam.z)*uCam.y,-1.0));
  vec3 ro=vec3(0.0,0.002,0.0);
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))+uSeed);
  vec4 c[4];float z[4];
  vec2 h0=towerBox(ro,rd,uF0,uMin0,uSize0),h1=towerBox(ro,rd,uF1,uMin1,uSize1);
  c[0]=march(ro,rd,h0.x,h0.y,0,uSteps*1.7,jit,z[0]);
  c[1]=march(ro,rd,h1.x,h1.y,1,uSteps*1.1,jit,z[1]);
  float y=max(rd.y,0.004);
  c[2]=march(ro,rd,1.7/y,min(2.9/y,1.7/y+12.0),2,rd.y>-0.01?uSteps*1.3:0.0,jit*0.7+0.15,z[2]);
  c[3]=march(ro,rd,4.6/y,min(5.4/y,4.6/y+8.0),3,rd.y>0.02?uSteps*1.8:0.0,jit*0.6+0.2,z[3]);
  /* keep the disc itself clear */
  float sa=length(rd-uSun);float hole=exp(-sa*sa/0.0026)*0.92;
  /* the flat decks must not slice across the great heads */
  float clearOf=smoothstep(0.0,1.0,c[0].a*c[1].a);
  float lowK=smoothstep(0.055,0.12,rd.y)*clearOf;c[2].rgb*=lowK;c[2].a=mix(1.0,c[2].a,lowK);
  float low3=smoothstep(0.05,0.11,rd.y)*clearOf;c[3].rgb*=low3;c[3].a=mix(1.0,c[3].a,low3);
  for(int k=0;k<4;k++){c[k].rgb*=1.0-hole;c[k].a=mix(c[k].a,1.0,hole);}
  /* composite nearest first */
  vec3 col=vec3(0);float T=1.0;bool used[4]=bool[4](false,false,false,false);
  for(int n=0;n<4;n++){
    int best=-1;float bz=1e9;
    for(int i=0;i<4;i++)if(!used[i]&&z[i]<bz){bz=z[i];best=i;}
    if(best<0)break;
    used[best]=true;col+=T*c[best].rgb;T*=c[best].a;
  }
  /* angles for the thin layers that only need to be painted */
  float az=atan(rd.x,-rd.z)-uT*0.000035,el=asin(clamp(rd.y,-1.0,1.0)),cs=max(dot(rd,uSun),0.0);
  float sunAz=atan(uSun.x,-uSun.z),sunEl=asin(uSun.y);
  /* torn bars of cloud round the low sun: the shafts of light slip between them */
  if(abs(el-sunEl-0.02)<0.17&&abs(az-sunAz)<0.62){
    vec2 w=textureLod(tBase,vec3(az*2.1,el*6.0,0.27+uT*0.00012),0.0).gb-0.5;
    float fray=(nz(vec2(az*7.0+w.x*0.8,el*46.0+w.y*1.4),0.55)-0.62)+(nz(vec2(az*23.0,el*120.0),0.13)-0.62)*0.55;
    float a=0.0;
    /* x: azimuth from the sun, y: height over the sun, z: half length, w: half thickness */
    vec4 B[5]=vec4[5](vec4(-0.135,0.030,0.105,0.0105),vec4(0.150,0.047,0.150,0.0125),vec4(0.045,-0.031,0.135,0.0072),
                      vec4(-0.060,0.082,0.170,0.0150),vec4(0.270,0.004,0.095,0.0090));
    for(int i=0;i<5;i++){
      vec2 q=vec2(az-sunAz-B[i].x+w.x*0.05,el-sunEl-B[i].y+w.y*0.020-(az-sunAz)*0.035);
      float body=1.0-length(q/B[i].zw)*0.78+fray*1.55;
      a=max(a,smoothstep(0.08,0.72,body));
    }
    {
      float u=az-sunAz,h=el-sunEl-0.098-u*0.055;
      float body=1.0-length(vec2(u/0.33,h/0.036))*0.85+fray*0.95;
      float gaps=smoothstep(0.55,0.68,nz(vec2(az*6.3+w.x*0.5,el*1.6),0.83)*0.75+nz(vec2(az*19.0,el*7.0),0.37)*0.25);
      a=max(a,smoothstep(0.0,0.55,body)*mix(0.05,1.0,gaps)*(1.0-smoothstep(0.42,0.60,abs(u))));
    }
    float rim=a*(1.0-a)*4.0;
    vec3 cc=mix(vec3(0.34,0.19,0.27),vec3(1.20,0.50,0.13),pow(cs,45.0))+vec3(5.2,2.6,0.62)*pow(cs,55.0)*(rim*0.8+(1.0-a)*0.35);
    over(col,T,cc,a*0.86);
  }
  /* far-off cumulus sitting along the horizon, pale with distance */
  if(el>0.004&&el<0.10){
    float e=el-0.012;
    float cl=smoothstep(0.50,0.80,nz(vec2(az*1.35,0.5),0.42));
    float top=cl*(0.010+0.050*nz(vec2(az*5.0,0.2),0.66)*nz(vec2(az*13.0,0.7),0.91)*1.8);
    float bump=(nz(vec2(az*22.0,el*30.0),0.35+uT*0.0001)-0.6)*0.016+(nz(vec2(az*61.0,el*83.0),0.77)-0.6)*0.006;
    float a=smoothstep(-0.006,0.011,top-e+bump)*smoothstep(-0.004,0.004,e+bump*0.4)*step(0.002,top);
    float lit=smoothstep(-0.015,0.004,e+bump-top*0.55);
    vec3 cc=mix(skyGrad(rd)*vec3(0.80,0.74,0.86),skyGrad(rd)*1.12+vec3(0.22,0.11,0.05),lit);
    a*=0.50*(1.0-exp(-sa*sa/0.012));
    over(col,T,cc,a);
  }
  /* long thin sheets at mid height, spreading out behind the towers */
  if(el>0.03&&el<0.22){
    vec2 w=textureLod(tBase,vec3(az*1.3,el*3.0,0.67),0.0).gb-0.5;
    vec2 u=vec2(az*0.95+w.x*0.10,el*11.0+w.y*0.14-az*0.35);
    float n=nz(u,0.21)*0.55+nz(u*vec2(3.1,2.4)+0.57,0.47)*0.30+nz(u*vec2(9.0,6.5),0.93)*0.15;
    float shelf=exp(-pow((el-0.085-0.02*sin(az*3.1))/0.052,2.0));
    float a=smoothstep(0.55,0.84,n+shelf*0.07)*shelf*(1.0-exp(-sa*sa/0.016))*smoothstep(0.030,0.066,el);
    vec3 cc=mix(vec3(0.235,0.200,0.335),vec3(1.00,0.50,0.22),pow(cs,7.0));
    cc+=vec3(0.95,0.48,0.19)*smoothstep(0.0,1.0,(el-0.085)/0.05)*0.45+vec3(2.2,1.1,0.32)*pow(cs,40.0)*a*(1.0-a)*3.0;
    over(col,T,cc,a*0.82);
  }
  /* high thin cirrus and spreading veils, far behind everything */
  if(rd.y>0.02){
    float t=9.0/rd.y;vec2 p=(ro+rd*t).xz+vec2(uT*0.02,0.0);
    vec2 r=vec2(p.x*0.88-p.y*0.47,p.x*0.47+p.y*0.88);
    r+=(textureLod(tBase,vec3(r.x/120.0,0.4,r.y/80.0),0.0).gb-0.5)*3.0;
    float n=nz(vec2(r.x/170.0,r.y/34.0),0.17)*0.50+nz(vec2(r.x/49.0,r.y/8.0),0.71)*0.34+nz(vec2(r.x/13.0,r.y/2.3),0.29)*0.16;
    float a=smoothstep(0.60,0.92,n)*0.34*smoothstep(0.02,0.12,rd.y)*exp(-t/400.0);
    vec3 cc=mix(vec3(0.46,0.37,0.50),vec3(1.35,0.74,0.32),pow(cs,4.0));
    over(col,T,cc,a);
  }
  vec4 res=vec4(col,T);
  /* temporal accumulation: average the grain away across successive skies */
  vec2 hu=vec2(vUv.x-uShift,vUv.y);
  if(uHistW>0.0&&hu.x>0.0&&hu.x<1.0)res=mix(res,texture(tHist,hu),uHistW);
  o=res;
}`;

const CLOUD={buf:[],prog:null,n:0};
function initClouds(){
  const NP=prog(FSVS,NOISE3_FS);
  CLOUD.base=make3D(NP,128,0);CLOUD.det=make3D(NP,32,1);
  const BP=prog(BAKE_VS,BAKE_FS);
  CLOUD.towers=buildTowers().map(t=>Object.assign(t,{tex:bakeTower(BP,t)}));
  CLOUD.prog=prog(FSVS,CLOUD_FS);
}
function sizeClouds(w,h){CLOUD.buf.forEach(b=>freeTarget(b.rt));CLOUD.buf=[0,1,2].map(()=>({rt:target(w,h),t:0,seed:0}));CLOUD.row=0}
/* render rows [y0,y0+n) of the sky for time buf.t, blending in an earlier sky */
function cloudStrip(buf,y0,n,q,hist){
  const{rt}=buf,[a,b]=CLOUD.towers;
  if(y0===0)buf.seed=(++CLOUD.n*0.6180339887)%1;
  gl.bindFramebuffer(gl.FRAMEBUFFER,rt.f);gl.viewport(0,0,rt.w,rt.h);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  gl.enable(gl.SCISSOR_TEST);gl.scissor(0,y0,rt.w,n);
  use(CLOUD.prog,{tBase:CLOUD.base,tDet:CLOUD.det,tT0:a.tex,tT1:b.tex,tHist:(hist||CLOUD.buf.find(x=>x!==buf)).rt.t,
    uF0:a.frame,uMin0:a.min,uSize0:a.size,uF1:b.frame,uMin1:b.min,uSize1:b.size,
    uHistW:hist?0.5:0,uShift:hist?0.011/27*0.5/TANH*(buf.t-hist.t):0,uSeed:buf.seed,
    uT:buf.t,uSteps:q.steps,uLSteps:q.lsteps,uCam:[TANH,TANV,YH,YH-0.04],uSun:SUN,uEye:EYE});
  fsTri();gl.disable(gl.SCISSOR_TEST);
}
