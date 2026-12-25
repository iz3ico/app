/* ---------- renderer ---------- */
const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false,stencil:false,depth:false});
renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.autoClear=false;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
const ANISO=min(8,renderer.capabilities.getMaxAnisotropy());
const scene=new THREE.Scene(),fx=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(54,1,.5,900);
const U={t:{value:0}};

/* ---------- downloaded CC0 textures ---------- */
const TX={};
async function loadTex(name,file,srgb){const img=await new THREE.ImageLoader().loadAsync('assets/'+file);const t=new THREE.Texture(img);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=ANISO;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;TX[name]=t}
const MESH={};
async function loadAssets(){
  await Promise.all([loadTex('rockC','rock_c.jpg',1),loadTex('rockN','rock_n.jpg'),loadTex('groundC','ground_c.jpg',1),loadTex('groundN','ground_n.jpg'),
    loadTex('barkC','bark_c.jpg',1),loadTex('barkN','bark_n.jpg'),loadTex('mrockC','mrock_c.jpg',1),loadTex('mrockN','mrock_n.jpg'),loadTex('grass','grass.webp',1)]);
  const [meta,bin]=await Promise.all([fetch('assets/mesh.json').then(r=>r.json()),fetch('assets/mesh.bin').then(r=>{if(!r.ok)throw new Error('mesh '+r.status);return r.arrayBuffer()})]);
  for(const k in meta)MESH[k]=meta[k].map(m=>{const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(bin,m.p,m.v*3),3));
    g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(bin,m.n,m.v*3),3,true));
    g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(bin,m.u,m.v*2),2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin,m.ix,m.i),1));g.computeBoundingSphere();return{g,h:m.h,r:m.r}})}

/* ---------- painted textures: ivy, flowers, birch, wood, plaster ---------- */
function canvasTex(w,h,draw,srgb=true){const[c,g]=cv(w,h);draw(g,w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=ANISO;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t}
// lobed ivy leaf with raised veins, base at (x,y), pointing along ang
function ivyLeaf(g,r,x,y,ang,L,H,Lg){g.save();g.translate(x,y);g.rotate(ang);
  const W=L*r.r(.46,.56);
  const half=s=>{g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-L*.1,s*W*.55,L*.08,s*W*1.05,L*.3,s*W*.92);g.quadraticCurveTo(L*.34,s*W*.5,L*.46,s*W*.52);g.quadraticCurveTo(L*.56,s*W*.72,L*.68,s*W*.58);g.quadraticCurveTo(L*.7,s*W*.2,L*1.0,0);g.lineTo(0,0);g.closePath()};
  for(const s of[-1,1]){half(s);const gr=g.createLinearGradient(0,0,L*.6,s*W);const d=s<0?4:-3;gr.addColorStop(0,hsl(H-4,42,Lg+d-3));gr.addColorStop(.7,hsl(H,46,Lg+d+3));gr.addColorStop(1,hsl(H-9,48,Lg+d+8));g.fillStyle=gr;g.fill()}
  g.strokeStyle=hsl(H-16,34,Lg+24,.85);g.lineCap='round';
  for(const[tx,ty,w]of[[.96,0,.028],[.62,.66,.018],[.62,-.66,.018],[.16,.82,.014],[.16,-.82,.014]]){g.lineWidth=max(.7,L*w);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(L*tx*.5,W*ty*.25,L*tx*.92,W*ty*.9);g.stroke()}
  g.restore()}
function makeTextures(){const k=isTouch?.5:1;
  // ivy: 2x2 atlas of hanging sprigs
  LT.ivy=leafTex(1024*k,1024*k,[62,86,36],(g,w,h)=>{g.scale(w/1024,h/1024);for(let c=0;c<4;c++){const r=RNG(201+c),ox=(c%2)*512,oy=(c>>1)*512;g.save();g.beginPath();g.rect(ox,oy,512,512);g.clip();
    const H=[92,86,100,78][c],Lg=[24,28,20,32][c];
    // stems
    const nodes=[];for(let s=0;s<5;s++){let x=ox+256+r.s(30),y=oy+60+r.s(30),a=PI/2+(s-2)*.55+r.s(.2);const p=[[x,y]];for(let i=0;i<7;i++){x+=cos(a)*30;y+=sin(a)*30;a+=r.s(.35)+(PI/2-a)*.12;p.push([x,y]);nodes.push([x,y,a])}stemLine(g,p,4,1.5,hsl(38,32,22))}
    nodes.sort((a,b)=>r()-.5);
    for(const[x,y,a]of nodes){const s=r()<.5?-1:1;const q=a+s*r.r(.5,1.4),l=r.r(62,104)*(c===3?.82:1);const px=x+cos(q)*14,py=y+sin(q)*14;g.strokeStyle=hsl(50,35,28);g.lineWidth=2.5;g.beginPath();g.moveTo(x,y);g.lineTo(px,py);g.stroke();ivyLeaf(g,r,px,py,q+r.s(.3),l,H+r.s(12),Lg+r.r(-6,10))}
    g.restore()}});
  // flowers: 2x2 (pale pink, white, violet, rose red) small clusters
  LT.flower=leafTex(512*k,512*k,[190,170,170],(g,w,h)=>{g.scale(w/512,h/512);const cols=[['#ffe6ee','#f3a9c2'],['#ffffff','#e8ecd8'],['#c9b3ff','#7a56c8'],['#ff8b84','#b3222c']];
    for(let c=0;c<4;c++){const r=RNG(301+c),ox=(c%2)*256,oy=(c>>1)*256;g.save();g.beginPath();g.rect(ox,oy,256,256);g.clip();
      for(let i=0;i<5;i++)ivyLeaf(g,r,ox+128+r.s(30),oy+128+r.s(30),r()*TAU,r.r(60,95),92,26);
      for(let i=0;i<13;i++){const x=ox+128+r.s(84),y=oy+128+r.s(84),R=r.r(17,30),a0=r()*TAU;for(let p=0;p<5;p++){const a=a0+p/5*TAU;const gr=g.createRadialGradient(x,y,2,x,y,R);gr.addColorStop(0,cols[c][1]);gr.addColorStop(.75,cols[c][0]);g.fillStyle=gr;g.beginPath();g.ellipse(x+cos(a)*R*.55,y+sin(a)*R*.55,R*.55,R*.38,a,0,TAU);g.fill()}g.fillStyle='#f0c648';g.beginPath();g.arc(x,y,R*.2,0,TAU);g.fill()}
      g.restore()}});
  // birch / aspen spray: small round leaves on thin hanging twigs
  LT.birch=leafTex(1024*k,512*k,[118,140,56],(g,w,h)=>{g.scale(w/1024,h/512);for(let v=0;v<2;v++){const r=RNG(401+v),ox=v*512;g.save();g.beginPath();g.rect(ox,0,512,512);g.clip();
    for(let s=0;s<9;s++){let x=ox+256+r.s(60),y=500-r.r(0,60),a=-PI/2+r.s(1.3);const p=[[x,y]];for(let i=0;i<13;i++){x+=cos(a)*32;y+=sin(a)*32;a+=r.s(.3);p.push([x,y])}stemLine(g,p,2.6,.8,hsl(40,18,28));
      for(let i=2;i<p.length;i++)for(const sd of[-1,1])if(r()<.8){const q=a+sd*r.r(.6,2.2),l=r.r(22,36);oneLeaf(g,r,p[i][0]+r.s(10),p[i][1]+r.s(10),q,l,l*.42,82+r.s(14),r.r(36,50),r.r(28,44),{teeth:4})}}
    g.restore()}});
  // wood grain
  TX.wood=canvasTex(512,512,(g,w,h)=>{const r=RNG(61);g.fillStyle='#8d6a47';g.fillRect(0,0,w,h);for(let i=0;i<520;i++){const x=r()*w;g.strokeStyle=r()<.5?`rgba(48,28,14,${r.r(.08,.4)})`:`rgba(205,170,120,${r.r(.06,.26)})`;g.lineWidth=r.r(.6,3);g.beginPath();let X=x;g.moveTo(X,0);for(let y=16;y<=h;y+=16){X=x+sin(y*.02+i)*3+r.s(1);g.lineTo(X,y)}g.stroke()}
    for(let i=0;i<9;i++){const x=r()*w,y=r()*h;for(let k=5;k>0;k--){g.strokeStyle=`rgba(50,28,12,${.12+.05*k})`;g.beginPath();g.ellipse(x,y,k*1.7,k*5,0,0,TAU);g.stroke()}}
    for(let x=0;x<w;x+=64){g.fillStyle='rgba(20,10,4,.55)';g.fillRect(x,0,2.5,h)}});
  // lime plaster
  TX.plaster=canvasTex(512,512,(g,w,h)=>{const d=g.createImageData(w,h),a=d.data,r=RNG(8);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;const u=x/w*TAU,v=y/h*TAU;const n=fbm3(cos(u)*2.2+5,sin(u)*2.2+cos(v)*2.2,sin(v)*2.2,5);const k=1+n*.5+r.s(.06);const s=sstep(.08,.3,fbm3(cos(u)*1.1+9,sin(u)*1.1+cos(v)*1.1,sin(v)*1.1,3));a[i]=(226-s*50)*k;a[i+1]=(188-s*56)*k;a[i+2]=(132-s*52)*k;a[i+3]=255}g.putImageData(d,0,0)});
  // birch bark: chalky white with dark lenticels
  TX.birch=canvasTex(256,1024,(g,w,h)=>{const r=RNG(71);g.fillStyle='#d8d3c6';g.fillRect(0,0,w,h);for(let i=0;i<900;i++){g.fillStyle=r()<.5?`rgba(255,252,240,${r.r(.1,.4)})`:`rgba(150,135,115,${r.r(.08,.28)})`;g.fillRect(r()*w,r()*h,r.r(6,60),r.r(1,5))}
    for(let i=0;i<150;i++){g.fillStyle=`rgba(38,30,24,${r.r(.45,.9)})`;const x=r()*w,y=r()*h;g.beginPath();g.ellipse(x,y,r.r(3,22),r.r(1,3.4),0,0,TAU);g.fill()}
    for(let i=0;i<11;i++){const x=r()*w,y=r()*h,s=r.r(8,26);g.fillStyle='rgba(32,26,20,.85)';g.beginPath();g.moveTo(x-s*1.4,y+s*.6);g.quadraticCurveTo(x,y-s*1.1,x+s*1.4,y+s*.6);g.quadraticCurveTo(x,y-s*.1,x-s*1.4,y+s*.6);g.fill()}});
  campLeaves()}
