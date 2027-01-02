/* ---------- the shape of the kingdom. water is y=0, south is +z, the first eye stands at (0,42,0) ---------- */
const CAS=V(0,54,-540);                     // castle centre on its hill
const GARDEN=V(232,9,-318), TOWER=V(-268,9,-286), FPATH=[[-147,-128],[-150,-148],[-153,-172],[-147,-194],[-155,-218],[-176,-236],[-198,-244],[-222,-258],[-244,-268],[-262,-276]];
const STREET=[[66,-148],[80,-180],[90,-210],[95,-242],[90,-276],[76,-308],[61,-342],[45,-385],[28,-418],[10,-446],[0,-452]];
const SIDE=[[[90,-210],[58,-226],[30,-244],[4,-268],[-6,-300],[-4,-348],[6,-392],[28,-418]],[[90,-276],[120,-280],[154,-298],[196,-314],[214,-318]],[[61,-342],[96,-354],[128,-372],[140,-410],[126,-450]],[[90,-210],[120,-204],[156,-222],[170,-262],[154,-298]]];
const WL=[[320,0,230],[-30,-8,140],[-90,-8,92],[-130,-12,74],[-170,-22,56],[-205,-25,40],[-260,-40,33],[-320,-56,36],[-400,-92,28],[-500,-140,22],[-640,-190,16],[-900,-250,12],[-1500,-300,8]];
function lineAt(z){if(z>=WL[0][0])return WL[0];for(let i=1;i<WL.length;i++)if(z>=WL[i][0]){const a=WL[i-1],b=WL[i],t=(z-a[0])/(b[0]-a[0]);return[z,mix(a[1],b[1],t),mix(a[2],b[2],t)]}return WL[WL.length-1]}
function waterSDF(x,z){const[,c,w]=lineAt(z);let s=w-abs(x-c)+n3(x*.045,.3,z*.045)*9+n3(x*.16,1.7,z*.16)*3;
  s=min(s,hypot(x-9,(z+204)*1.3)-15);          // the little headland with houses
  s=min(s,hypot((x+128)*.9,z+185)-34);         // forest tongue
  return s}
const segDist=(x,z,p)=>{let d=1e9;for(let i=1;i<p.length;i++){const ax=p[i-1][0],az=p[i-1][1],bx=p[i][0]-ax,bz=p[i][1]-az;const t=clamp(((x-ax)*bx+(z-az)*bz)/(bx*bx+bz*bz));d=min(d,hypot(x-ax-bx*t,z-az-bz*t))}return d};
function H(x,z){
  const s=waterSDF(x,z);
  let h;if(s>0)h=-min(9,.25+s*.16);else{
  const land=sstep(0,16,-s);
  h=.12+sstep(0,3,-s)*.9+land*(2.1+fbm3(x*.022,.5,z*.022,4)*3.4)+n3(x*.11,3.1,z*.11)*.35*land;
  // hills to the west, east and far north
  h+=sstep(-135,-430,x)*38*(.75+fbm3(x*.006,2.,z*.006,3)*.9)*land;
  h+=sstep(250,600,x)*52*(.7+fbm3(x*.006,5.,z*.006,3))*land;
  h+=sstep(-640,-1100,z)*46*(.8+fbm3(x*.005,9.,z*.005,3))*land;
  // castle hill: rocky flanks, level crown
  const d=hypot((x-CAS.x)*.93,(z-CAS.z)*1.04);
  if(d<230){const k=sstep(222,92,d);const rough=ridge(x*.022,.7,z*.022,4)*9*sstep(84,120,d)*sstep(220,170,d);h=max(h,h+(54-h)*pow(k,1.12)*(.12+.88*sstep(-4,46,-s))+rough*k*sstep(0,20,-s))}
  // road to the gate keeps an even grade
  const rd=segDist(x,z,STREET);if(rd<14&&z<-330){const t=clamp((-330-z)/122);const rh=mix(4.6,53.6,t*t*(3-2*t));h=mix(h,rh,sstep(14,5,rd))}
  // the great stair up to the gate runs true
  if(abs(x)<15&&z<-404&&z>-458){const t=clamp((-416-z)/40);h=mix(h,mix(43,54,t)-.6,sstep(15,7,abs(x))*sstep(-404,-414,z))}
  if(x<14&&x>-75&&z<-396&&z>-457){const t=clamp((-416-z)/40),cap=mix(43,54,t)-1.2+n3(x*.09,8,z*.09)*1.6+max(0,-x-34)*.25;if(h>cap)h=mix(h,cap,sstep(-396,-410,z)*sstep(-75,-52,x))}
  // level ground where people built
  const town=sstep(34,14,segDist(x,z,STREET.slice(0,6)));h=mix(h,4.2+n3(x*.05,0,z*.05)*.5,town*sstep(-330,-300,z));
  h=mix(h,GARDEN.y,sstep(62,40,hypot(x-GARDEN.x,z-GARDEN.z)));
  h=mix(h,TOWER.y,sstep(46,18,hypot(x-TOWER.x,z-TOWER.z)));
  const fp=segDist(x,z,FPATH);if(fp<10)h=mix(h,4.5+sstep(-200,-285,z)*4.5,sstep(10,2,fp));
  }
  // two bluffs that frame the first view
  const pm=(cx,cz,rx,rz,top)=>{const d=hypot((x-cx)/rx,(z-cz)/rz)+n3(x*.12,4,z*.12)*.28;if(d<1.35)h=max(h,mix(-3,top+n3(x*.2,7,z*.2)*2.2,sstep(1.3,.55,d)))};
  pm(-21,-53,12,21,22);pm(25,-61,11,17,9);
  return h}
const HY=(x,z)=>H(x,z);

let GROUND,WATER;
function buildTerrain(){
  const NX=LOWQ?330:460,NZ=LOWQ?300:420;
  const warp=t=>Math.sign(t)*(abs(t)*430+pow(abs(t),3.2)*1150);
  const g=grid(NX,NZ,(a,b)=>{const x=warp(a*2-1);const q=b*2-1;const z=-300+Math.sign(q)*(abs(q)*380+pow(abs(q),3.2)*(q<0?950:260));return[x,H(x,z),z]},{up:[0,1,0]});
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(g.n,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(g.u,2));geo.setIndex(new THREE.Uint32BufferAttribute(g.i,1));
  GROUND=new THREE.Mesh(geo,surf('ground',{kind:'ground',rough:.97}));GROUND.receiveShadow=true;GROUND.castShadow=true;scene.add(GROUND)}

/* ---------- mountains: the skyline of the painting, continued all the way round ---------- */
function skyline(pts,u){if(u<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++)if(u<=pts[i][0]){const[a,b]=pts[i-1],[c,d]=pts[i];return mix(b,d,(u-a)/(c-a))}return pts[pts.length-1][1]}
const SKY1=[[-900,430],[-400,400],[-60,372],[20,340],[75,296],[130,350],[215,438],[262,446],[302,404],[332,424],[360,438],[396,414],[424,430],[466,458],[540,505],[640,525],[710,486],[790,440],[846,432],[900,396],[952,330],[1000,290],[1042,322],[1100,398],[1162,370],[1222,318],[1284,268],[1420,300],[1750,400],[2300,360]];
const SKY2=[[-900,520],[0,478],[90,510],[180,575],[300,600],[450,590],[700,596],[850,566],[940,520],[1010,500],[1090,546],[1170,490],[1284,420],[1420,385],[1750,470],[2300,500]];
function buildMountains(){
  const make=(D,pts,seed,col,amp,foot)=>{const NA=520,NT=64;
    const crest=th=>{const k=sstep(1.25,.85,abs(th));let y=0;if(k>0){const u=642+1400*Math.tan(clamp(th,-1.25,1.25));y=42+(610-skyline(pts,u))*D*cos(th)/1400}
      const other=D*(.09+.11*max(0,fbm3(cos(th)*3.1+seed,sin(th)*3.1,seed,4)+.35));return mix(other,y,k)};
    const g=grid(NA,NT,(a,b)=>{const th=(a*2-1)*PI,c=crest(th);const r0=D/max(cos(clamp(th,-.85,.85)),.66);
      const rid=ridge(th*19+seed,b*2.6,seed*.3,4),gul=ridge(th*47+seed,b*6,seed,3);
      const t=pow(b,1.05);let y=c*(1-t)-14*t+(rid-.45)*amp*sin(min(1,b*1.5)*PI*.62)+(gul-.45)*amp*.34*sstep(0,.14,b)+fbm3(th*70,b*11,seed,3)*amp*.22*sstep(0,.05,b)+fbm3(th*160,1.,seed,2)*amp*.1;
      const r=r0-(t*D*.3)-(rid-.4)*D*.07*sin(min(1,b*1.3)*PI*.8)-(gul-.4)*D*.022*sstep(0,.2,b);
      return[sin(th)*r,y,-cos(th)*r]},{});
    // make sure normals look toward the kingdom
    let s=0;for(let k=0;k<g.p.length/3;k+=97)s+=g.n[k*3]*-g.p[k*3]+g.n[k*3+2]*-g.p[k*3+2];if(s<0){for(let k=0;k<g.n.length;k++)g.n[k]=-g.n[k];for(let k=0;k<g.i.length;k+=3){const t=g.i[k+1];g.i[k+1]=g.i[k+2];g.i[k+2]=t}}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(g.n,3));geo.setIndex(new THREE.Uint32BufferAttribute(g.i,1));
    const m=new THREE.ShaderMaterial({uniforms:{uMoon:{value:MOON},uC:{value:new THREE.Color(...col)}},side:THREE.DoubleSide,
      vertexShader:'varying vec3 vP,vN;void main(){vN=normal;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:`precision highp float;varying vec3 vP,vN;uniform vec3 uMoon,uC;${NOISE}
       void main(){vec3 n=normalize(vN);n=normalize(n+(vec3(vn(vP*.035),vn(vP*.035+7.),vn(vP*.035+13.))-.5)*.9+(vec3(vn(vP*.13),vn(vP*.13+3.),vn(vP*.13+9.))-.5)*.5);
        float d=max(dot(n,normalize(vec3(-.55,.55,-.25))),0.);float rim=pow(max(dot(normalize(vP-cameraPosition),uMoon),0.),18.);
        float snow=smoothstep(.62,.8,fbm(vP*.018)+n.y*.35)*smoothstep(150.,420.,vP.y);
        float tree=smoothstep(150.,60.,vP.y+fbm(vP*.02)*70.);
        vec3 c=uC*(.55+.75*fbm(vP*.011))*(1.-.5*tree);c*=.66+d*.85+n.y*.2;c+=snow*vec3(.014,.022,.042)*(.35+d);c+=uC*rim*.8*d;
        c=mix(c,mix(vec3(.03,.042,.082),vec3(.085,.115,.2),pow(max(dot(normalize(vP-cameraPosition),uMoon),0.),6.)),.2+.72*smoothstep(230.,0.,vP.y));
        gl_FragColor=vec4(c,1.);}`});
    const mesh=new THREE.Mesh(geo,m);mesh.frustumCulled=false;scene.add(mesh)};
  make(2300,SKY1,3,[.025,.038,.076],120,0);
  make(1350,SKY2,11,[.012,.02,.043],62,0)}

/* ---------- night sky ---------- */
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{uT:U.t,uM:{value:MOON},uStar:{value:1}},
  vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:`precision highp float;varying vec3 d;uniform float uT,uStar;uniform vec3 uM;${NOISE}
  float cl(vec3 p){return vn(p)*.5+vn(p*2.1+3.)*.25+vn(p*4.3+7.)*.13+vn(p*9.1)*.07+vn(p*19.)*.05;}
  vec3 stars(vec3 n,float sc,float th,float k){vec3 p=n*sc;vec3 i=floor(p),f=fract(p);float h=h13(i);if(h<th)return vec3(0.);
    vec3 c=vec3(h13(i+1.3),h13(i+2.7),h13(i+4.1))*.6+.2;float r=length(f-c);float px=fwidth(p.x)+fwidth(p.y)+fwidth(p.z);
    float mag=pow(h13(i+9.),5.);float s=smoothstep(px*.72,0.,r)*(.1+mag*1.9);s*=.85+.15*sin(uT*(1.+h13(i+3.)*2.)+h*90.);
    return mix(vec3(.7,.8,1.),vec3(1.,.87,.72),step(.82,h13(i+5.)))*s*k;}
  void main(){vec3 n=normalize(d);float y=max(n.y,0.);float md=max(dot(n,uM),0.);
    vec3 c=mix(vec3(.04,.056,.104),vec3(.013,.021,.051),smoothstep(0.,.3,y));c=mix(c,vec3(.0035,.0055,.017),smoothstep(.18,.75,y));
    c*=.92+.16*fbm(n*2.6);
    c+=vec3(.13,.18,.29)*pow(md,26.)+vec3(.22,.29,.44)*pow(md,400.)+vec3(.022,.034,.07)*pow(md,5.);
    // milky river and clustered stars
    float band=exp(-pow(dot(n,normalize(vec3(.55,.45,.7)))*3.2,2.));float clump=smoothstep(.35,.75,fbm(n*4.7+3.));
    c+=vec3(.012,.016,.03)*band*fbm(n*13.);
    float vis=smoothstep(.015,.16,n.y)*(1.-.8*pow(md,12.));
    c+=(stars(n,190.,.9935-band*.018-clump*.006,.8)+stars(n,430.,.9955-band*.028-clump*.01,.26))*vis*uStar; // ONCE-GFX-01: fewer stars, as in the painting
    // thin cloud, lit where it passes the moon
    vec2 p=n.xz/(y+.16);vec3 q=vec3(p*vec2(.75,2.3)+vec2(uT*.0045,uT*.0012),uT*.0016);
    float D=cl(q+vec3(cl(q*1.7),cl(q*1.7+5.),0.)*.7),D2=cl(q+vec3(.16,-.05,0.)+vec3(cl(q*1.7),cl(q*1.7+5.),0.)*.7);
    float cov=smoothstep(.54,.82,D)*smoothstep(.0,.1,y)*smoothstep(.8,.25,y);
    vec3 cc=vec3(.026,.038,.07)+vec3(.07,.1,.17)*clamp((D-D2)*4.+.2,0.,1.)*(.35+2.4*pow(md,6.))+vec3(.3,.38,.55)*pow(md,40.)*(1.-cov*.6);
    c=mix(c,cc,cov*.72);
    // the moon: a sphere with seas and craters
    float ang=acos(clamp(dot(n,uM),-1.,1.));const float R=.0162;
    if(ang<R*1.08){vec3 r=normalize(cross(uM,vec3(0,1,0))),u=cross(r,uM);vec2 m=vec2(dot(n,r),dot(n,u))/R;float rr=dot(m,m);float z=sqrt(max(0.,1.-rr));vec3 sp=vec3(m,z);
      float sea=smoothstep(.46,.66,fbm(sp*2.3+4.));float cr=fbm(sp*7.)*.5+vn(sp*19.)*.3+vn(sp*41.)*.2;
      vec3 mc=vec3(.84,.93,1.1)*(1.-.4*sea)*(.72+.56*cr);mc*=.55+.45*pow(z,.45);
      mc*=clamp(.55+dot(sp,normalize(vec3(-.45,.3,.85)))*.6,0.,1.1);
      c=mix(c,mc*1.55*(1.-cov*.45),smoothstep(1.05,.95,sqrt(rr)));}
    gl_FragColor=vec4(c,1.);}`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(1,40,28),skyMat);sky.frustumCulled=false;sky.renderOrder=900;scene.add(sky);

/* ---------- lake and river: planar reflection, ripples, depth colour, soft shore ---------- */
const DM={x0:-420,z0:-960,w:720,h:1060,n:512};
function buildWater(){
  const d=new Uint8Array(DM.n*DM.n);for(let j=0;j<DM.n;j++)for(let i=0;i<DM.n;i++){const x=DM.x0+(i+.5)/DM.n*DM.w,z=DM.z0+(j+.5)/DM.n*DM.h;d[j*DM.n+i]=clamp(-H(x,z)/6)*255}
  const dt=new THREE.DataTexture(d,DM.n,DM.n,THREE.RedFormat);dt.magFilter=dt.minFilter=THREE.LinearFilter;dt.unpackAlignment=1;dt.needsUpdate=true;
  const mat=new THREE.ShaderMaterial({transparent:true,uniforms:{tR:{value:null},uT:U.t,uRes:{value:new THREE.Vector2(1,1)},uM:{value:MOON},tD:{value:dt},uDB:{value:new THREE.Vector4(DM.x0,DM.z0,1/DM.w,1/DM.h)},uF:{value:new THREE.Vector2(1,1)},uS:{value:[...Array(28)].map(()=>new THREE.Vector4())},uLamp,uLampC,uGlow,uGB},
    vertexShader:'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`precision highp float;varying vec3 vP;uniform sampler2D tR,tD;uniform float uT;uniform vec2 uRes,uF;uniform vec3 uM;uniform vec4 uDB;uniform vec4 uS[28];${NOISE}${LAMPGL}
    float wav(vec2 p){float t=uT;return vn(vec3(p*vec2(.11,.19)+vec2(t*.07,t*.11),t*.05))*.9+vn(vec3(p*vec2(.42,.66)+vec2(-t*.19,t*.23),t*.1))*.42+vn(vec3(p*1.7+vec2(t*.33,-t*.21),t*.2))*.13+vn(vec3(p*4.7+vec2(-t*.6,-t*.5),t*.4))*.035;}
    void main(){vec2 p=vP.xz;vec3 V_=cameraPosition-vP;float dist=length(V_);vec3 v=V_/dist;
      float e=.09+dist*.0016;float h0=wav(p);vec2 g=vec2(wav(p+vec2(e,0.))-h0,wav(p+vec2(0.,e))-h0)/e;
      float calm=1./(1.+dist*.0042);g*=(.12+.1*smoothstep(.3,.7,vn(vec3(p*.035,uT*.02))))*(.45+.55*calm);
      vec3 n=normalize(vec3(-g.x,1.,-g.y));
      float depth=texture2D(tD,(p-uDB.xy)*uDB.zw).r*6.;
      vec2 uv=gl_FragCoord.xy/uRes;
      vec2 off=vec2(n.x*.55,0.)*uF.x;float st=(abs(n.z)*1.3+.004+.012*calm)*uF.y;
      vec3 rf=vec3(0.);float ws=0.;for(int i=-4;i<=4;i++){float k=1.-abs(float(i))/5.;vec2 q=vec2(uv.x+off.x/(1.+dist*.01),1.-uv.y+float(i)*st*.28+n.z*.24*uF.y);q=clamp(q,vec2(.002),vec2(.998));rf+=min(texture2D(tR,q).rgb,vec3(9.))*k;ws+=k;}rf/=ws;
      float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.);fr=clamp(fr*1.3+.14,0.,.93);
      vec3 deep=vec3(.0032,.0075,.016),shal=vec3(.011,.028,.033);vec3 body=mix(shal,deep,smoothstep(.2,3.4,depth));
      body+=body*lampLight(vP,n)*2.;
      vec3 col=mix(body,rf,fr);
      vec3 hf=normalize(v+uM);float nh=max(dot(n,hf),0.);
      float spark=smoothstep(.55,.95,vn(vec3(p*vec2(2.2,3.6)+uT*.6,uT*.7)))*2.+.35;
      col+=vec3(.55,.7,1.)*(pow(nh,700.)*2.6*spark+pow(nh,90.)*.11);
      // every lantern on the shore draws its own trembling column
      vec3 rr=reflect(-v,normalize(vec3(n.x*.35,1.,n.z*1.0)));vec2 ra=vec2(atan(rr.x,-rr.z),rr.y);
      for(int i=0;i<28;i++){vec4 s=uS[i];if(s.w<=0.)continue;vec3 d=s.xyz-vP;float l=length(d);d/=l;float da=(atan(d.x,-d.z)-ra.x)*length(d.xz),de=d.y-ra.y;
        float wa=.0022+.5/l*.006;float sh=.35+1.3*smoothstep(.3,.75,vn(vec3(p*vec2(.7,1.7)+vec2(uT*.5,uT*.9),uT*.6)));col+=vec3(1.,.5,.15)*s.w*sh*exp(-da*da/(wa*wa)-de*de/.011)*(1.-smoothstep(60.,520.,l));}
      // shore: clear water over the bed, faint foam
      float a=smoothstep(.0,1.3,depth+(vn(vec3(p*1.4,uT*.2))-.5)*.25);a=mix(.3,1.,a);
      col+=vec3(.03,.045,.065)*smoothstep(.34,.04,depth)*smoothstep(.45,.75,vn(vec3(p*3.+vec2(uT*.25,0.),uT*.3)));
      gl_FragColor=vec4(col,a);}`});
  const g=new THREE.PlaneGeometry(1100,1500,1,1);g.rotateX(-PI/2);g.translate(-60,0,-560);WATER=new THREE.Mesh(g,mat);WATER.renderOrder=2;scene.add(WATER)}
