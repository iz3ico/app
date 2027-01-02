/* ---------- plants: every leaf is geometry, instanced and grouped so that only what is seen is drawn ---------- */
const _col=new THREE.Color(),_Z=V(0,0,1),_Y=V(0,1,0);
/* instances are gathered into cells so frustum culling works */
class Scatter{constructor(area,cell=80){this.a=area;this.cell=cell;this.l=new Map()}
  add(geo,mat,m,c,cast=false){const k=geo.uuid+mat.name+'|'+floor(m.elements[12]/this.cell)+','+floor(m.elements[14]/this.cell);let e=this.l.get(k);if(!e)this.l.set(k,e={geo,mat,m:[],c:[],cast});e.m.push(m);e.c.push(c||[1,1,1])}
  flush(){for(const e of this.l.values()){const im=new THREE.InstancedMesh(e.geo,e.mat,e.m.length);for(let i=0;i<e.m.length;i++){im.setMatrixAt(i,e.m[i]);im.setColorAt(i,_col.setRGB(...e.c[i]))}im.castShadow=e.cast;im.receiveShadow=true;im.computeBoundingSphere();this.a.g.add(im)}this.l.clear()}}
const geoFrom=(p,n,u,c,sw,idx)=>{const g=new THREE.BufferGeometry(),a=(k,d,s)=>g.setAttribute(k,new THREE.Float32BufferAttribute(d,s));a('position',p,3);a('normal',n,3);a('uv',u,2);a('color',c,3);a('sw',sw,1);g.setIndex(idx);g.computeBoundingSphere();return g};
/* a cupped card with a stalk end, cell of a 2x2 atlas */
function cardGeo(cell){const p=[],n=[],u=[],c=[],sw=[],idx=[];for(let j=0;j<=2;j++)for(let i=0;i<=2;i++){const a=i/2,b=j/2,x=a-.5,y=b-.5;const z=.16*(1-4*x*x)*.6+(1-b)*.08-y*y*.14;p.push(x,y,z);
    const nn=V(x*.9,y*.5,1).normalize();n.push(nn.x,nn.y,nn.z);u.push((cell%2+a)/2,(1-(cell>>1)+b)/2);const k=.82+.3*b;c.push(k,k,k);sw.push(.25+(1-b)*.9)}
  for(let j=0;j<2;j++)for(let i=0;i<2;i++){const a=j*3+i;idx.push(a,a+1,a+3,a+1,a+4,a+3)}return geoFrom(p,n,u,c,sw,idx)}
function cardM(r,pos,n,size,roll=.7,tiltJit=.5){const nn=n.clone().add(V(r.s(tiltJit),r.s(tiltJit)+.15,r.s(tiltJit))).normalize();let up=_Y.clone().addScaledVector(nn,-nn.y).normalize();if(!isFinite(up.x)||up.lengthSq()<.1)up=V(1,0,0);
  const x=up.clone().cross(nn).normalize();const a=r.s(roll);const X=x.clone().multiplyScalar(cos(a)).addScaledVector(up,sin(a)),Y=up.clone().multiplyScalar(cos(a)).addScaledVector(x,-sin(a));
  return new THREE.Matrix4().makeBasis(X,Y,nn).scale(V(size,size,size)).setPosition(pos)}

/* a leaf with a folded midrib (vertex modelled), used for tufts and fronds */
function bladeTuft(seed,o={}){const r=RNG(seed),p=[],n=[],u=[],c=[],sw=[],idx=[];const nb=o.n??16;
  for(let b=0;b<nb;b++){const a=r()*TAU,l=r.r(.45,1)*(o.len??1),w=r.r(.018,.036)*(o.w??1),lean=r.r(.2,.9),ox=r.s(.22),oz=r.s(.22),base=p.length/3;
    for(let j=0;j<=4;j++){const t=j/4,out=lean*t*t*l,y=l*t*(1-lean*t*.35),ww=w*(1-t*t*.92);for(const s of[-1,0,1]){p.push(ox+cos(a)*out-sin(a)*s*ww,y+(s?0:ww*.35),oz+sin(a)*out+cos(a)*s*ww);const nn=V(-cos(a)*lean*t+(-sin(a))*s*.5,.9,-sin(a)*lean*t+cos(a)*s*.5).normalize();n.push(nn.x,nn.y,nn.z);u.push(s*.5+.5,t);const k=mix(.3,1.15,t);c.push(k,k,k*.85);sw.push(t*t*l)}}
    for(let j=0;j<4;j++){const q=base+j*3;for(let k=0;k<2;k++)idx.push(q+k,q+k+1,q+k+3,q+k+1,q+k+4,q+k+3)}}
  return geoFrom(p,n,u,c,sw,idx)}
function fernGeo(seed){const r=RNG(seed),p=[],n=[],u=[],c=[],sw=[],idx=[];const nf=r.i(3)+7;
  for(let f=0;f<nf;f++){const a=f/nf*TAU+r.s(.3),L=r.r(.8,1.25),rise=r.r(.55,1.05),w=L*.24,base=p.length/3;const ca=cos(a),sa=sin(a);
    for(let j=0;j<=6;j++){const t=j/6,out=L*t,y=L*(rise*sin(t*2.1)*.75-t*t*.25);for(const s of[-1,0,1]){p.push(ca*out-sa*s*w,y+(s?-.04:0)*L,sa*out+ca*s*w);const nn=V(-ca*cos(t*2.1)*rise*.6,1,-sa*cos(t*2.1)*rise*.6).addScaledVector(V(-sa,0,ca),s*.25).normalize();n.push(nn.x,nn.y,nn.z);u.push(s*.5+.5,t);const k=mix(.45,1.1,t);c.push(k,k,k);sw.push(t*t*.8)}}
    for(let j=0;j<6;j++){const q=base+j*3;for(let k=0;k<2;k++)idx.push(q+k,q+k+1,q+k+3,q+k+1,q+k+4,q+k+3)}}
  return geoFrom(p,n,u,c,sw,idx)}
function bushGeo(seed,n=60){const r=RNG(seed),L=new Bag();const cen=V(0,.45,0);for(let i=0;i<n;i++){const d=V(r.s(1),r.r(-.1,1),r.s(1)).normalize(),p=cen.clone().addScaledVector(d,r.r(.1,.6));leafCard(L,r,p,d,r.r(.4,.68),cen,1.1,{droop:.2})}return L.geo()}
/* flower: stalk plus a head of curved petals */
function petalHead(layers,o={}){const p=[],n=[],u=[],c=[],sw=[],idx=[];const r=RNG(o.seed??3);
  layers.forEach(([count,rad,lift,open,shade],li)=>{for(let k=0;k<count;k++){const a=k/count*TAU+li*.9+r.s(.15),base=p.length/3,ca=cos(a),sa=sin(a);
    for(let j=0;j<=3;j++){const t=j/3;const out=rad*sin(t*1.45)*(.3+open*.7),y=lift+rad*(1-cos(t*1.45))*(1.25-open)+rad*.22*t,w=rad*sin(min(1,t*1.12)*PI*.72)*.72+rad*.05;
      for(const s of[-1,0,1]){const curl=s*s*rad*.16*t;p.push(ca*(out-curl)-sa*s*w,y+(s?curl*.5:0),sa*(out-curl)+ca*s*w);const nn=V(-ca*(.9-open*.5),.55+open*.4,-sa*(.9-open*.5)).addScaledVector(V(-sa,0,ca),-s*.4).normalize();n.push(nn.x,nn.y,nn.z);u.push(s*.5+.5,t);const q=shade*(.62+.55*t);c.push(q,q,q);sw.push(.35)}}
    for(let j=0;j<3;j++){const q=base+j*3;for(let m=0;m<2;m++)idx.push(q+m,q+m+1,q+m+3,q+m+1,q+m+4,q+m+3)}}});
  return geoFrom(p,n,u,c,sw,idx)}

let VEG;
function natureMats(){
  foliage('oak',LT.twig,{trans:0x54682a,amp:.09,color:0xb4c4ae});foliage('pinel',LT.pine,{trans:0x2a3a22,amp:.07,color:0xc4d4c8,rough:.8});
  foliage('fernl',LT.fern,{trans:0x546e28,amp:.08,color:0xaac0a0});foliage('ivy',LT.ivy,{trans:0x3e5a20,amp:.05,color:0xa8b89a,rough:.55,env:1});
  foliage('blossom',LT.flower,{trans:0x886060,amp:.05});foliage('blade',null,{trans:0x4a5c22,amp:.16,color:0x41552a});
  foliage('petal',null,{trans:0x905860,amp:.02,rough:.55});foliage('glowp',null,{trans:0x204848,amp:.04,glow:1.5,rough:.5});
  const bark=surf('bark',{vc:1,rough:.95});const prev=bark.onBeforeCompile;
  bark.onBeforeCompile=s=>{prev(s);s.uniforms.bkA={value:TX.barkC};s.fragmentShader=s.fragmentShader.replace('uniform float uT;','uniform float uT;uniform sampler2D bkA;').replace('float bh=0.;\n','float bh=0.;{vec3 tx=texture2D(bkA,vU*vec2(.8,.55)).rgb;diffuseColor.rgb*=tx*2.1;bh+=dot(tx,vec3(.33))*.12;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.055,.02),smoothstep(.55,.8,fbm(vWP*1.3))*.8);}\n')};
  surf('boulder',{kind:'rock',vc:1,rep:.22,moss:.93});surf('wet',{kind:'rock',vc:1,rep:.3,rough:.3,moss:.62,env:1.1,dark:.42});
  VEG={cards:[0,1,2,3].map(cardGeo),ferns:[11,12,13].map(fernGeo),tufts:[1,2,3].map(s=>bladeTuft(s)),reeds:[bladeTuft(9,{n:22,len:1.7,w:.7})],
    bushes:[31,32,33].map(s=>bushGeo(s,LOWQ?44:64)),
    rocks:[1,2,3,4].map(s=>toGeo(rockGeo(s*17,28),[1,1,1])),rocksLo:[5,6].map(s=>toGeo(rockGeo(s*13,12),[1,1,1])),
    oakHi:[101,202].map(s=>genTree(s,{q:2,h:13,r:.46,cards:LOWQ?650:1000,card:1.15})),
    oakMid:[303,404,505].map(s=>genTree(s,{q:1,h:11,r:.3,cards:LOWQ?220:340,card:1.6,crown:.3})),
    oakFar:[606,707,808].map(s=>genTree(s,{q:0,h:10,r:.3,cards:70,card:3,crown:.25})),
    pineMid:[21,22,23].map(s=>genPine(s,1)),pineFar:[24,25,26].map(s=>genPine(s,0)),
    pineDot:(()=>{const parts={p:[],n:[],u:[],i:[]};for(let k=0;k<3;k++){const y=1+k*3.1,R=2.7-k*.6,h=5.6-k*.5,base=parts.p.length/3,N=9;const rr=RNG(k+2);
        parts.p.push(0,y+h,0);parts.n.push(0,1,0);parts.u.push(.5,1);for(let i=0;i<N;i++){const a=i/N*TAU,q=R*(i%2?.62:1)*rr.r(.8,1.15);parts.p.push(sin(a)*q,y+(i%2?.6:-.2),cos(a)*q);parts.n.push(sin(a)*.8,.55,cos(a)*.8);parts.u.push(i/N,0)}for(let i=0;i<N;i++)parts.i.push(base,base+1+i,base+1+(i+1)%N)}
      return toGeo(parts,[1,1,1])})()};
  surf('dot',{vc:1,rough:1,color:0x0d1a14,side:THREE.DoubleSide});
}
const tone3=(r,a=.2,warm=.1)=>{const k=1+r.s(a),w=r.s(warm);return[k*(1+w),k,k*(1-w*.6)]};
const CLEAR=[[[-24,-402],[-4,-466],24],[[-24,-402],[-5,-540],10],[[-147,-128],[-150,-150],7],[[79,-174],[93,-236],7],[[253,-286],[232,-318],8],[[253,-286],[150,-384],14],[[-234,-229],[-268,-286],13]];
const blocked=(x,z)=>CLEAR.some(([a,b,w])=>segDist(x,z,[a,b])<w);
/* one tree; q: 3 hero, 2 middle, 1 far, 0 silhouette */
function putTree(S,r,x,z,s,o={}){if(blocked(x,z))return;const y=(o.y??H(x,z))-.15,q=o.q??2,pine=o.pine??(r()<.5),M=MT(x,y,z,0,r()*TAU,0,[s*r.r(.9,1.1),s*r.r(.88,1.18),s*r.r(.9,1.1)]);const c=o.c||tone3(r,.22,.1);
  if(q===0){S.add(VEG.pineDot,MATS.dot,M,c);return}
  const T=pine?(q===1?r.pick(VEG.pineFar):r.pick(VEG.pineMid)):(q===3?r.pick(VEG.oakHi):q===2?r.pick(VEG.oakMid):r.pick(VEG.oakFar));
  S.add(T.bark,MATS.bark,M,[.9,.85,.8],q>1);S.add(T.leaf,pine?MATS.pinel:MATS.oak,M,c,q>1)}
function putRock(S,r,x,z,s,o={}){if(blocked(x,z))return;const y=(o.y??max(H(x,z),-.4))+s*(o.lift??.15);S.add(r.pick(s>1.4?VEG.rocks:VEG.rocksLo),MATS[o.wet?'wet':'boulder'],MT(x,y,z,r.s(.3),r()*TAU,r.s(.3),[s*r.r(.8,1.25),s*r.r(.55,.95)*(o.tall??1),s*r.r(.8,1.25)]),o.c||tone(r,[.3,.3,.31],.18),o.cast??(s>1.5))}
const putBush=(S,r,x,z,s,c,y)=>!blocked(x,z)&&S.add(r.pick(VEG.bushes),MATS.oak,MT(x,(y??H(x,z))-.1,z,r.s(.1),r()*TAU,r.s(.1),s),c||tone3(r,.25,.12));
const putTuft=(S,r,x,z,s,c,y)=>S.add(r.pick(VEG.tufts),MATS.blade,MT(x,(y??H(x,z))-.04,z,r.s(.1),r()*TAU,r.s(.1),s),c||tone3(r,.3,.14));
const putFern=(S,r,x,z,s,y)=>S.add(r.pick(VEG.ferns),MATS.fernl,MT(x,(y??H(x,z))-.04,z,r.s(.15),r()*TAU,r.s(.15),s),tone3(r,.2,.1));
function putFlowers(S,r,x,z,s,n,kind,y){for(let i=0;i<n;i++){const px=x+r.s(s),pz=z+r.s(s),py=(y??H(px,pz))+r.r(.06,.34);const sz=r.r(.16,.34);S.add(VEG.cards[kind],MATS.blossom,cardM(r,V(px,py,pz),V(r.s(.3),1,r.s(.3)+.4),sz,3.1,.3),tone3(r,.15,0))}}
/* ivy spreading over a wall: base point, outward normal, along-wall width and height */
function ivyOn(S,r,p,n,w,h,size=.6,dens=1,flower=0){const side=V(-n.z,0,n.x).normalize(),N=floor(w*h*3.2*dens/(size*size*4));
  for(let i=0;i<N;i++){const a=r.s(.5),b=pow(r(),1.5);const m=fbm3(a*w*.55+p.x,b*h*.55+p.y,p.z*.3,3);if(m<b*.35-.12&&r()<.93)continue;const q=p.clone().addScaledVector(side,a*w*(1-b*.55)).addScaledVector(_Y,b*h).addScaledVector(n,.1+r()*.22+max(0,m)*.4);
    S.add(VEG.cards[r.i(4)],MATS.ivy,cardM(r,q,n,size*r.r(.75,1.35)),tone3(r,.28,.14));if(flower&&r()<flower)S.add(VEG.cards[r.i(2)],MATS.blossom,cardM(r,q.clone().addScaledVector(n,.18),n,size*.55,3.1,.3),[1,1,1])}}
