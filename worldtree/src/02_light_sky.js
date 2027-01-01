/* ===================== light volume ===================== */
const LIGHTS=[];const addLight=(x,y,z,c,i,r)=>LIGHTS.push({x,y,z,c,i,r});
function bakeVolume(){const m=U.uVMin.value,nx=86,ny=45,nz=86,cx=860/nx,cy=270/ny,A=new Float32Array(nx*ny*nz*4);
  for(const L of LIGHTS){const R=max(L.r,14),x0=max(0,floor((L.x-R-m.x)/cx)),x1=min(nx-1,floor((L.x+R-m.x)/cx)),y0=max(0,floor((L.y-R-m.y)/cy)),y1=min(ny-1,floor((L.y+R-m.y)/cy)),z0=max(0,floor((L.z-R-m.z)/cx)),z1=min(nz-1,floor((L.z+R-m.z)/cx));
    for(let k=z0;k<=z1;k++)for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const dx=L.x-(m.x+(i+.5)*cx),dy=L.y-(m.y+(j+.5)*cy),dz=L.z-(m.z+(k+.5)*cx),d2=dx*dx+dy*dy+dz*dz;if(d2>=R*R)continue;const w=1-d2/(R*R),f=L.i*w*w/(1+d2/(R*R*.10)),o=(i+j*nx+k*nx*ny)*4;A[o]+=L.c[0]*f;A[o+1]+=L.c[1]*f;A[o+2]+=L.c[2]*f}}
  const H=new Uint16Array(A.length),h=THREE.DataUtils.toHalfFloat;for(let o=0;o<A.length;o++)H[o]=h(min(A[o],12));
  const t=new THREE.Data3DTexture(H,nx,ny,nz);t.type=HF;t.format=THREE.RGBAFormat;t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;U.uLV.value=t}
/* tiling crystalline facets: height, normal, crack */
function bakeFacet(size){const rt=new THREE.WebGLRenderTarget(size,size,{depthBuffer:false,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true});rt.texture.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy());
  const m=new THREE.ShaderMaterial({vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',uniforms:{uPx:{value:size}},fragmentShader:`precision highp float;varying vec2 v;uniform float uPx;
  vec3 h3(vec2 p){vec3 q=vec3(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(419.2,371.9)));return fract(sin(q)*43758.5453);}
  float vn(vec2 x,float P){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h3(mod(i,P)).x,h3(mod(i+vec2(1,0),P)).x,f.x),mix(h3(mod(i+vec2(0,1),P)).x,h3(mod(i+1.,P)).x,f.x),f.y);}
  vec2 fac(vec2 x,float P){vec2 i=floor(x),f=fract(x);float a=9.,b=9.,h=0.;for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){vec2 g=vec2(k,y);vec3 o=h3(mod(i+g,P));vec2 r=g+o.xy-f;float d=dot(r,r);if(d<a){b=a;a=d;vec3 q=h3(mod(i+g,P)+37.);h=dot(r,q.xy-.5)*1.5+q.z*.5;}else if(d<b)b=d;}return vec2(h,sqrt(b)-sqrt(a));}
  vec2 H(vec2 u){vec2 w=(vec2(vn(u*9.,9.),vn(u*9.+3.3,9.))-.5)*.035+(vec2(vn(u*33.,33.),vn(u*33.+1.7,33.))-.5)*.008;vec2 q=u+w;vec2 A=fac(q*5.,5.),B=fac(q*13.,13.),C=fac(q*37.,37.);
   float gr=vn(u*61.,61.)*.5+vn(u*131.,131.)*.3+vn(u*257.,257.)*.2;
   float h=A.x*.50+B.x*.26+C.x*.085+gr*.035+vn(u*4.,4.)*.3;float c=max(smoothstep(.055,0.,A.y),smoothstep(.06,0.,B.y)*.55*smoothstep(.45,.7,vn(u*7.,7.)));return vec2(h-c*.06,c);}
  void main(){float e=1./uPx;vec2 h=H(v);float hx=H(v+vec2(e,0.)).x,hy=H(v+vec2(0.,e)).x;vec3 n=normalize(vec3(vec2(h.x-hx,h.x-hy)*uPx*.085,1.));gl_FragColor=vec4(clamp(h.x+.05,0.,1.),n.xy*.5+.5,h.y);}`});
  const s=new THREE.Scene();s.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),m));renderer.setRenderTarget(rt);renderer.render(s,new THREE.OrthographicCamera(-1,1,1,-1,0,1));renderer.setRenderTarget(null);U.uFacet.value=rt.texture}

/* ===================== sky ===================== */
const PLANET={d:V(-.430,.455,-.780).normalize(),r:.118};
const SKYLIB=`
float sn(vec3 p){return texture(n3,p).r;}
float sf(vec3 p){return texture(n3,p).r*.5+texture(n3,p*2.13+.31).g*.27+texture(n3,p*4.7+.77).b*.15+texture(n3,p*9.9+.13).a*.08;}
vec3 skyBase(vec3 d){
 float h=d.y;vec3 c=mix(vec3(.048,.060,.205),vec3(.0065,.0120,.052),smoothstep(-.02,.42,h));c=mix(c,vec3(.0035,.0045,.027),smoothstep(.30,.95,h));
 c=mix(c,vec3(.085,.095,.29),smoothstep(.02,-.25,h)*.8);
 // the galactic river of gas, leaning across the sky
 vec3 G=normalize(vec3(.52,.60,.42));float b=dot(d,G)+.16*(sf(d*.55+.2)-.5);
 float band=exp(-b*b*17.),w=sf(d*.9+vec3(.1,.4,.2)),w2=sf(d*2.1+vec3(.6,.1,.9));
 float gas=smoothstep(.44,.74,w*.72+w2*.34)*band,dark=smoothstep(.50,.68,sf(d*1.7+.63))*band;
 vec3 gc=mix(vec3(.20,.12,.56),vec3(.60,.22,.62),smoothstep(.45,.66,sf(d*1.1+.9)));gc=mix(gc,vec3(.20,.42,.80),smoothstep(.55,.72,sf(d*1.3+.47))*.6);
 c+=gc*gas*(.34+.9*smoothstep(.5,.75,w2))*(1.-dark*.72)*smoothstep(-.02,.25,h);
 float wisp=smoothstep(.50,.80,sf(d*1.25+vec3(.9,.2,.5)));c+=vec3(.13,.08,.33)*wisp*.42*smoothstep(0.,.3,h);
 return c;}
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 stars(vec3 d,float px){vec3 s=vec3(0.);
 float den=.16+1.1*smoothstep(.40,.72,sf(d*.8+.35));vec3 G=normalize(vec3(.52,.60,.42));den+=exp(-sq(dot(d,G))*20.)*1.1;
 for(int k=0;k<4;k++){float sc=k==0?34.:k==1?75.:k==2?150.:270.;vec3 q=d*sc,id=floor(q);float r=h31(id+float(k)*17.3);float th=(k==0?.010:k==1?.014:k==2?.030:.060)*den;
  if(r<th){vec3 o=vec3(h31(id+5.1),h31(id+9.7),h31(id+2.3))*.6+.2;vec3 sd=normalize(id+o);float a=length(cross(d,sd))/px;float m=fract(r*7919./th);float mag=(k==0?3.6:k==1?1.3:k==2?.62:.34)*(.25+m*m*m*1.5);
   float R=k==0?1.1:.72;float g=exp(-a*a/(R*R))+(k==0?exp(-a*.55)*.10:0.);float tw=.86+.14*sin(uT*(.5+m*1.1)+m*60.);
   s+=mix(vec3(.68,.80,1.25),vec3(1.15,.86,1.12),h31(id+1.7))*g*mag*tw;}}
 return s*smoothstep(-.04,.22,d.y);}
uniform vec4 uPlanet;
vec3 planet(vec3 d,vec3 c,out float cover){vec3 P=uPlanet.xyz;float R=uPlanet.w;float cd=dot(d,P);cover=0.;if(cd<.6)return c;float a=length(cross(d,P));
 vec3 ux=normalize(cross(vec3(0.,1.,0.),P)),uy=cross(P,ux);vec3 L=normalize(-ux*.80-uy*.44+P*.42);vec2 q=vec2(dot(d,ux),dot(d,uy))/R;float r=length(q);
 float halo=exp(-max(r-1.,0.)*9.)*smoothstep(-.3,1.,dot(normalize(q+1e-4),normalize(vec2(dot(L,ux),dot(L,uy)))));
 if(r<1.02){vec3 n=normalize(ux*q.x+uy*q.y-P*sqrt(max(0.,1.-r*r)));float l=dot(n,L);float day=smoothstep(-.10,.75,l);
  float cont=sf(n*.55+.21),cr=sf(n*1.9+.6),fi=texture(n3,n*6.+.4).g;float bands=.5+.5*sin(dot(n,vec3(.25,.92,.1))*13.+cont*9.);
  vec3 alb=mix(vec3(.20,.20,.52),vec3(.70,.64,.98),smoothstep(.34,.66,cont*.6+cr*.3+bands*.12+fi*.08));
  vec3 s=alb*day*1.05+vec3(.020,.022,.085)*(.7+.9*cont)+vec3(.50,.52,1.)*pow(clamp(r,0.,1.),7.)*(.10+1.1*smoothstep(-.25,.55,l));
  cover=smoothstep(1.006,.994,r);c=mix(c,s+c*.25,cover);}
 return c+vec3(.30,.27,.80)*halo*.30*(1.-cover);}
`;
