/* ---------- grass: individual blades, seed heads ---------- */
/* per vertex: aV = (t, side, blade id rnd, part)   aB = (offset x, offset z, yaw, height factor)
   aE = extra local position for seed head pieces (right, up, forward) */
function bladeMesh(nBlades,seg,radius,seed){
  const R=RNG(seed),V=[],B=[],E=[],I=[];let n=0;
  const push=(t,s,rn,part,b,e)=>{V.push(t,s,rn,part);B.push(...b);E.push(...e);return n++};
  for(let k=0;k<nBlades;k++){
    const a=R()*TAU,d=Math.sqrt(R())*radius;
    const b=[Math.cos(a)*d,Math.sin(a)*d,R()*TAU,0.55+0.55*R()+(R()<0.08?0.3:0)],rn=R();
    const start=n;
    for(let i=0;i<seg;i++){const t=i/seg;push(t,-1,rn,0,b,[0,0,0]);push(t,1,rn,0,b,[0,0,0])}
    push(1,0,rn,0,b,[0,0,0]);
    for(let i=0;i<seg-1;i++){const p=start+i*2;I.push(p,p+1,p+2,p+1,p+3,p+2)}
    const p=start+(seg-1)*2;I.push(p,p+1,p+2);
  }
  return{V,B,E,I};
}
/* one stalk carrying a bearded seed head */
function earMesh(seg,grains,awns,seed){
  const R=RNG(seed),V=[],B=[],E=[],I=[];let n=0;
  const b=[0,0,0,1];
  const push=(t,s,rn,part,e)=>{V.push(t,s,rn,part);B.push(...b);E.push(...e);return n++};
  for(let i=0;i<=seg;i++){const t=i/seg;push(t,-1,0.5,1,[0,0,0]);push(t,1,0.5,1,[0,0,0])}
  for(let i=0;i<seg;i++){const p=i*2;I.push(p,p+1,p+2,p+1,p+3,p+2)}
  /* barley head: a slim core wrapped in pointed grains that lean up and outward */
  const L=0.105;
  const c0=push(1,0,0.2,2,[-0.0026,0,0]),c1=push(1,0,0.2,2,[0.0026,0,0]),c2=push(1,0,0.6,2,[0,L+0.018,0]);
  I.push(c0,c1,c2);
  for(let g=0;g<grains;g++){
    const u=(g+0.2)/grains,sgn=g%2?1:-1,y=u*L,rn=(g*0.618)%1,taper=1-u*0.38;
    const tx=sgn*0.0090*taper,ty=0.028*taper,hw=0.0032*taper,len=Math.hypot(tx,ty),px=-ty/len*hw,py=tx/len*hw,z=(R()-0.5)*0.007;
    const base=push(1,-1,rn,2,[sgn*0.001,y,z]),l=push(1,0,rn*0.7,2,[sgn*0.001+tx*0.45+px,y+ty*0.45+py,z+0.002]),
      r=push(1,0,(rn+0.35)%1,2,[sgn*0.001+tx*0.45-px,y+ty*0.45-py,z-0.002]),tip=push(1,1,rn,2,[sgn*0.001+tx,y+ty,z]);
    I.push(base,r,l,l,r,tip);
  }
  for(let a=0;a<awns;a++){
    const u=(a+0.3)/awns,y=u*L,sgn=a%2?1:-1,sp=sgn*(0.008+0.026*R()),len=0.085+0.07*R(),rn=R(),dz=(R()-0.5)*0.03;
    const x0=sgn*0.005;
    const p0=push(1,-1,rn,3,[x0,y,0.005]),p1=push(1,1,rn,3,[x0,y,0.005]),p2=push(1,0,rn,3,[x0+sp,y+len,dz]);
    I.push(p0,p1,p2);
  }
  return{V,B,E,I};
}
function grassVAO(mesh,inst){
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);const bufs=[];
  const attr=(loc,data,size,div)=>{const b=gl.createBuffer();bufs.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(loc,div);return b};
  attr(0,new Float32Array(mesh.V),4,0);attr(1,new Float32Array(mesh.B),4,0);attr(2,new Float32Array(mesh.E),3,0);const instBuf=attr(3,inst,4,1);
  const ib=gl.createBuffer();bufs.push(ib);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(mesh.I),gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return{vao,count:mesh.I.length,n:inst.length/4,inst:instBuf,bufs};
}
/* plants per m² as a function of distance */
function ramp(tbl,r){for(let i=1;i<tbl.length;i++)if(r<=tbl[i][0]){const a=tbl[i-1],b=tbl[i];return a[1]*Math.pow(b[1]/a[1],Math.log(r/a[0])/Math.log(b[0]/a[0]))}return 0}
function scatter(r0,r1,tbl,mul,seed,keep){
  const R=RNG(seed),out=[],half=46*D2R,bins=Math.ceil(Math.log(r1/r0)/0.08);
  for(let b=0;b<bins;b++){const ra=r0*Math.pow(r1/r0,b/bins),rb=r0*Math.pow(r1/r0,(b+1)/bins),rm=Math.sqrt(ra*rb);
    let n=half*(rb*rb-ra*ra)*ramp(tbl,rm)*mul;n=Math.floor(n)+(R()<n%1?1:0);
    for(let i=0;i<n;i++){const az=(R()*2-1)*half,r=Math.sqrt(ra*ra+R()*(rb*rb-ra*ra)),x=Math.sin(az)*r,z=-Math.cos(az)*r,s=R();
      if(keep&&!keep(x,z,r,R))continue;out.push(x,heightAt(x,z),z,s)}}
  /* near first, so early-z can reject what hides behind */
  return new Float32Array(out);
}
const CLUMPS=[[1.6,34],[11,30],[24,15],[55,4.5],[130,1.5],[360,0.34],[1100,0.035]];
const EARS=[[2.4,9],[12,11],[30,4.2],[56,1.3]];
const GRASS={live:[],baked:[],ears:[]};
const TALL=1.35; /* how far above the old crop the barley stands */
const HERO=[[2.8,3.4],[4.5,3.2],[9,1.2]];
function buildGrass(q){
  const free=a=>a.forEach(o=>{gl.deleteVertexArray(o.vao);o.bufs.forEach(b=>gl.deleteBuffer(b))});free(GRASS.live);free(GRASS.baked);free(GRASS.ears);
  const d=q.density;
  /* live bands (animated) */
  GRASS.live=[
    {...grassVAO(bladeMesh(15,5,0.17,11),scatter(1.6,11,CLUMPS,d,101)),w:0.0050,h:0.56*TALL},
    {...grassVAO(bladeMesh(9,3,0.24,12),scatter(11,25,CLUMPS,d,102)),w:0.0088,h:0.55*TALL},
    {...grassVAO(bladeMesh(6,2,0.36,13),scatter(25,RSPLIT,CLUMPS,d*1.05,103)),w:0.016,h:0.54*TALL},
  ];
  /* painted-once bands */
  GRASS.baked=[
    {...grassVAO(bladeMesh(8,3,0.45,14),scatter(RSPLIT,140,CLUMPS,d*1.25,104)),w:0.032,h:0.56*1.3},
    {...grassVAO(bladeMesh(6,2,0.8,15),scatter(140,390,CLUMPS,d*1.3,105)),w:0.085,h:0.66*1.18},
    {...grassVAO(bladeMesh(5,2,1.6,16),scatter(390,1100,CLUMPS,d*1.3,106)),w:0.24,h:0.85*1.08},
  ];
  /* ears grow in drifts, not evenly */
  const drift=(x,z,r,R)=>noise2(x/6.5+40,z/6.5)+noise2(x/2.1,z/2.1+8)*0.45>R()*0.9-0.34;
  GRASS.ears=[
    {...grassVAO(earMesh(6,12,10,21),scatter(2.4,13,EARS,d*1.25,201,drift)),w:0.0044,h:0.66*TALL},
    {...grassVAO(earMesh(4,8,6,22),scatter(13,30,EARS,d*1.3,202,drift)),w:0.0067,h:0.65*TALL},
    {...grassVAO(earMesh(2,4,3,23),scatter(30,RSPLIT,EARS,d*1.4,203,drift)),w:0.012,h:0.64*TALL},
    /* a few tall heads right in front of the lens */
    {...grassVAO(earMesh(8,18,18,24),scatter(2.8,9,HERO,1.0,207,(x,z,r,R)=>noise2(x*0.9+3,z*0.9)+(x>0?0.12:0)>R()*0.5-0.15)),w:0.0035,h:0.86*1.2},
  ];
}
const GRASS_VS=`${G_ATMOS}${G_NOISE}${G_MAP}
layout(location=0) in vec4 aV;layout(location=1) in vec4 aB;layout(location=2) in vec3 aE;layout(location=3) in vec4 aI;
uniform mat4 uVP;uniform float uW,uH,uPix,uHead;
out vec3 vAmb,vSun;out float vCov,vEdge;
#ifndef BAKE
out vec3 vFog;out float vT;
#else
out float vDist;
#endif
float h1(float n){return fract(sin(n)*43758.5453);}
void main(){
  float s=aI.w,part=aV.w,t=aV.x,side=aV.y;
  vec3 root=aI.xyz;vec2 xz=root.xz;
  float yaw=s*6.2831*7.0,cs=cos(yaw),sn=sin(yaw);
  float patchA=vn(xz/13.0+3.0),patchB=vn(xz/4.3+29.0),patchC=vn(xz/61.0+47.0);
  float sc=0.72+0.55*h1(s*91.7);
  float hgt=uH*aB.w*sc*(0.62+0.85*patchA*patchB+0.18*patchC);
  if(part>0.5)hgt=uH*(0.80+0.34*h1(s*33.1))*(0.78+0.45*patchA);
  vec2 off=vec2(cs*aB.x-sn*aB.y,sn*aB.x+cs*aB.y)*(part>0.5?0.0:1.0);
  vec3 base=root+vec3(off.x,-0.03,off.y);
  base.y=hAt(base.xz)-0.03;
  float rn=h1(aV.z*117.3+s*311.7);
  /* resting lean + wind */
  float ba=aB.z+yaw+(rn-0.5);
  vec2 lean=vec2(cos(ba),sin(ba))*(0.10+0.55*h1(rn*13.0))+vec2(-0.16,0.09)*(0.4+patchC);
  if(part>0.5)lean=vec2(cos(ba),sin(ba))*0.10+vec2(-0.12,0.07);
  float g=gustAt(base.xz);
  vec2 wd=vec2(-0.86,0.5);
  float fl=sin(uTime*(2.3+1.7*rn)+rn*40.0+dot(base.xz,vec2(1.7,1.3)))*(0.035+0.05*g)
          +sin(uTime*1.1+dot(base.xz,vec2(0.31,-0.23)))*0.07;
  vec2 bend=lean+wd*(0.06+0.52*g)+vec2(wd.x*fl,wd.y*fl+fl*0.45);
  if(part>0.5)bend*=0.5;
  float bl=length(bend);if(bl>0.92){bend*=0.92/bl;bl=0.92;}
  vec3 p1=base+vec3(bend.x*0.14*hgt,hgt*0.60,bend.y*0.14*hgt);
  vec3 p2=base+vec3(bend.x*hgt*0.78,hgt*(1.0-0.42*bl*bl),bend.y*hgt*0.78);
  float u=1.0-t;
  vec3 P=base*u*u+p1*2.0*u*t+p2*t*t;
  vec3 T=normalize((p1-base)*u+(p2-p1)*t+vec3(0,1e-4,0));
  vec3 eye=vec3(0,uEye,0);
  vec3 Vw=eye-P;float dist=length(Vw);Vw/=dist;
  float ya=aB.z+yaw*1.7;
  vec3 face=vec3(cos(ya),0.25,sin(ya));
  vec3 W=normalize(cross(T,Vw));
  vec3 W2=normalize(cross(T,face));
  W=normalize(mix(W,W2*(dot(W,W2)<0.0?-1.0:1.0),0.45));
  float pix=dist*uPix;
  vCov=1.0;vEdge=side;
  float wdt=uW*(0.7+0.6*rn);
  if(part<0.5){wdt*=(1.0-t*t*0.92);}
  else if(part<1.5){wdt=uW*0.55*(1.0-t*0.45);}
  vec3 N=normalize(cross(W,T));
  if(dot(N,Vw)<0.0)N=-N;
  if(part<1.5){
    float need=pix*0.62;
    float ww=max(wdt,need);
    vCov=clamp(wdt/ww*1.25,0.0,1.0);
    P+=W*side*ww;
    N=normalize(N+W*side*0.55);
  }else{
    vec3 Ex=normalize(cross(T,vec3(Vw.x,0.0,Vw.z)));vec3 Ez=cross(Ex,T);
    float k=(0.85+0.45*h1(s*57.0))*uHead;
    float big=max(1.0,pix/0.0055);
    P+=(Ex*aE.x*big+T*aE.y+Ez*aE.z)*k;
    if(part>2.5){P+=Ex*side*max(0.00042,pix*0.24);vCov=clamp(0.0016/max(pix,0.0005),0.30,0.9);}
    N=normalize(Vw*0.55+Ex*aE.x*90.0+vec3(0,0.4,0));
  }
  /* ---- colour & light, per vertex ---- */
  vec3 c0=vec3(0.50,0.325,0.095),c1=vec3(0.66,0.51,0.25),c2=vec3(0.37,0.185,0.048),c3=vec3(0.29,0.265,0.075),c4=vec3(0.22,0.105,0.038);
  vec3 alb=mix(c0,c1,smoothstep(0.35,0.95,h1(rn*7.0+s)));
  alb=mix(alb,c2,smoothstep(0.40,0.66,patchA)*0.9);
  alb=mix(alb,c4,smoothstep(0.58,0.74,vn(vec2(xz.x/11.0,xz.y/6.0)+61.0))*0.65);
  alb=mix(alb,c1*1.08,smoothstep(0.56,0.72,vn(vec2(xz.x/9.0,xz.y/5.0)+17.0))*0.7);
  alb=mix(alb,c3,smoothstep(0.55,0.76,vn(xz/17.0+88.0))*step(0.35,h1(rn*3.1))*0.85);
  alb=mix(alb,c4,smoothstep(0.54,0.70,vn(vec2(xz.x/340.0,xz.y/150.0)+13.0))*0.8);
  alb=mix(alb,c1,smoothstep(0.55,0.76,vn(xz/29.0+71.0))*0.6);
  alb=mix(alb,c2,smoothstep(0.52,0.68,vn(xz/3.1+9.0))*0.75);
  alb=mix(alb,c1*1.15,smoothstep(0.58,0.74,vn(xz/2.3+43.0))*0.6);
  alb*=(0.78+0.44*h1(rn*19.0))*(0.78+0.44*h1(s*13.7));
  if(part>1.5)alb=mix(vec3(0.34,0.18,0.05),vec3(0.72,0.54,0.25),h1(rn*5.0)*0.7+h1(s*3.0)*0.3);
  float ht=(part>1.5)?1.0:t;
  float aoMin=0.13;
#ifdef BAKE
  aoMin=mix(0.16,0.62,smoothstep(70.0,320.0,dist));
#endif
  float ao=mix(aoMin,1.0,smoothstep(0.0,0.85,ht));
  float yRel=P.y-base.y;
  float nearSh=vn(base.xz*1.9+5.0)*0.6+vn(base.xz*0.55)*0.4;
  float canopy=smoothstep(0.0,0.30,yRel-uH*nearSh*0.62+0.10);
  float vis=sunVis(base.xz,yRel)*mix(aoMin*0.8,1.0,canopy);
  float LdV=max(dot(-Vw,uSun),0.0);
  float trans=(0.18+1.75*pow(LdV,5.0))*(part>2.5?2.1:1.0)*(part>1.5?0.72:1.0);
  float diff=abs(dot(N,uSun))*0.34;
  vec3 H=normalize(uSun+Vw);
  float th=dot(T,H);float spec=pow(max(1.0-th*th,0.0),28.0)*0.22*smoothstep(0.1,0.8,ht);
  float tipGlow=(part<1.5)?0.55+0.75*ht*ht:1.0;
  float grainSh=(part>1.5&&part<2.5)?0.78+0.42*side:1.0;
  vSun=grainSh*SUNLIGHT*vis*(alb*(diff+trans*0.31*tipGlow)+vec3(1.0,0.82,0.52)*spec*(0.25+LdV));
  vAmb=grainSh*alb*ao*(vec3(0.25,0.27,0.42)*(0.55+0.45*N.y)+vec3(0.22,0.125,0.04)*0.75)*0.95;
  gl_Position=uVP*vec4(P,1.0);
#ifndef BAKE
  vec3 D=P-eye;float dd=length(D);
  float tr=exp(-airDepth(D/dd,dd,1.0));
  vFog=airColor(D/dd)*(1.0-tr);vT=tr;
  float cs2=cloudShade(base.xz);vSun*=cs2;
#else
  vDist=distance(eye,P);
#endif
}`;
const GRASS_FS=`
in vec3 vAmb,vSun;in float vCov,vEdge;
#ifdef BAKE
layout(location=0) out vec4 oAmb;layout(location=1) out vec4 oSun;
uniform float uEye;
in float vDist;
#else
in vec3 vFog;in float vT;
out vec4 oCol;
#endif
void main(){
  float rib=1.0-0.20*(1.0-abs(vEdge))*step(0.01,abs(vEdge));
#ifdef BAKE
  oAmb=vec4(vAmb*rib,vDist);oSun=vec4(vSun*rib,1.0);
#else
  oCol=vec4((vAmb+vSun)*rib*vT+vFog,vCov);
#endif
}`;
