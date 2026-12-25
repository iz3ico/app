/* ---------- foliage atlases (canvas, un-premultiplied with dilated colour) ---------- */
function cv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d',{willReadFrequently:true})]}
function leafTex(w,h,avg,draw){const[c,g]=cv(w,h);draw(g,w,h);const d=g.getImageData(0,0,w,h),a=d.data;
  for(let i=0;i<a.length;i+=4){const t=a[i+3]/255;if(t<.02){a[i]=avg[0];a[i+1]=avg[1];a[i+2]=avg[2]}}
  // flip rows so v=0 is the bottom
  const o=new Uint8Array(a.length),W=w*4;for(let y=0;y<h;y++)o.set(a.subarray(y*W,y*W+W),(h-1-y)*W);
  const t=new THREE.DataTexture(o,w,h,THREE.RGBAFormat);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=ANISO;t.needsUpdate=true;return t}
const hsl=(h,s,l,a=1)=>`hsla(${h},${s}%,${l}%,${a})`;
// ovate leaf with toothed edge, two-tone halves and veins
function oneLeaf(g,r,x,y,ang,L,W,H,S,Lg,o={}){g.save();g.translate(x,y);g.rotate(ang);const n=o.lobes||0,T=o.teeth??7;
  const side=s=>{g.beginPath();g.moveTo(0,0);const N=28;for(let i=1;i<=N;i++){const t=i/N;let w=sin(PI*pow(t,.72))*W*(1-.12*t);if(n)w*=.72+.34*abs(sin(t*PI*n));else w*=1+.07*((t*T)%1);g.lineTo(t*L,s*w+sin(t*3)*L*.03)}g.lineTo(L,0);g.quadraticCurveTo(L*.5,L*.035,0,0);g.closePath()};
  for(const s of[-1,1]){side(s);const gr=g.createLinearGradient(0,0,L,s*W);const dl=s<0?5:-3;gr.addColorStop(0,hsl(H,S,Lg+dl-4));gr.addColorStop(.6,hsl(H+r.s(5),S,Lg+dl+3));gr.addColorStop(1,hsl(H-8,S,Lg+dl+5));g.fillStyle=gr;g.fill()}
  g.lineWidth=max(.8,L*.014);g.strokeStyle=hsl(H-6,S*.75,Lg+17,.8);g.beginPath();g.moveTo(-L*.1,0);g.quadraticCurveTo(L*.5,L*.035,L*.97,0);g.stroke();
  g.lineWidth=max(.5,L*.006);g.strokeStyle=hsl(H-6,S*.7,Lg+13,.5);for(let i=1;i<7;i++){const t=i/7.5,w=sin(PI*pow(t+.06,.72))*W*.82;for(const s of[-1,1]){g.beginPath();g.moveTo(t*L,0);g.quadraticCurveTo(t*L+L*.05,s*w*.55,t*L+L*.13,s*w);g.stroke()}}
  if(r()<.35){g.fillStyle=hsl(30,40,16,.35);g.beginPath();g.arc(L*r.r(.3,.8),r.s(W*.4),L*r.r(.02,.06),0,TAU);g.fill()}g.restore()}
function stemLine(g,p,w0,w1,col){for(let i=1;i<p.length;i++){g.strokeStyle=col;g.lineWidth=mix(w0,w1,i/p.length);g.lineCap='round';g.beginPath();g.moveTo(...p[i-1]);g.lineTo(...p[i]);g.stroke()}}
function oneLeafS(g,x,y,a,L,W,col){const c=cos(a),s=sin(a);g.fillStyle=col;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+c*L*.5-s*W,y+s*L*.5+c*W,x+c*L,y+s*L);g.quadraticCurveTo(x+c*L*.5+s*W,y+s*L*.5-c*W,x,y);g.fill()}

const LT={};
function campLeaves(){const k=isTouch?.5:1;
  // broadleaf twig sprays ×2 (tree canopy)
  LT.twig=leafTex(1024*k,512*k,[62,80,34],(g,w,h)=>{g.scale(w/1024,h/512);for(let v=0;v<2;v++){const r=RNG(90+v),ox=v*512;g.save();g.beginPath();g.rect(ox,0,512,512);g.clip();
    const spray=(x,y,a,L,d)=>{const p=[[x,y]];let q=a;const N=d?8:11;for(let i=0;i<N;i++){x+=cos(q)*L/N;y+=sin(q)*L/N;q+=r.s(.13);p.push([x,y])}stemLine(g,p,d?3.5:6,1.4,hsl(28,30,20));
      if(d<1)for(let i=2;i<N;i+=2)for(const s of[-1,1])if(r()<.95)spray(p[i][0],p[i][1],a+s*r.r(.55,1.1),L*r.r(.4,.62)*(1-i/N*.35),d+1);
      for(let i=d?1:4;i<=N;i++){const s=i%2?1:-1;for(let z=0;z<2;z++){const l=r.r(30,47);oneLeaf(g,r,p[i][0]+r.s(7),p[i][1]+r.s(7),a+(z?-s:s)*r.r(.35,1.3),l,l*r.r(.24,.31),94+r.s(20),r.r(30,46),r.r(14,29))}}oneLeaf(g,r,x,y,a+r.s(.2),r.r(34,46),11,84,42,27)};
    spray(ox+256,506,-PI/2+r.s(.05),400,0);g.restore()}});
  // fern frond
  LT.fern=leafTex(512*k,1024*k,[52,78,32],(g,w,h)=>{g.scale(w/512,h/1024);const r=RNG(5);const N=34;stemLine(g,[[256,1020],[256,500],[256,10]],9,2,hsl(62,32,26));
    for(let i=0;i<N;i++){const t=i/N,y=930-t*915,L=mix(0,1,sstep(-.12,.2,t))*pow(1-t,.75)*238+8;for(const s of[-1,1]){const a=s>0?-.3-t*.45:PI+.3+t*.45,ca=cos(a),sa=sin(a),yy=y+s*6;const M=15;
      for(let j=0;j<M;j++){const q=j/M,lw=(1-q*.82)*L*.12+2.5;for(const e of[-1,1]){const X=256+ca*L*q,Y=yy+sa*L*q+q*q*L*.1;oneLeafS(g,X,Y,a+e*1.12,lw*1.18,lw*.36,hsl(86+r.s(8)-t*8,r.r(40,54),r.r(19,30)+(e<0?4:0)+t*6))}}
      g.strokeStyle=hsl(70,38,33);g.lineWidth=2.4;g.beginPath();g.moveTo(256,yy);g.quadraticCurveTo(256+ca*L*.6,yy+sa*L*.6+L*.03,256+ca*L,yy+sa*L+L*.1);g.stroke()}}});
  // conifer branch
  LT.pine=leafTex(512*k,512*k,[26,40,30],(g,w,h)=>{g.scale(w/512,h/512);const r=RNG(44);const br=(x,y,a,L,d)=>{const N=floor(L/7);const p=[[x,y]];for(let i=0;i<N;i++){x+=cos(a)*7;y+=sin(a)*7;a+=r.s(.03);p.push([x,y])}stemLine(g,p,d?2.6:6,1,hsl(26,26,15));for(let i=1;i<N;i++){const t=i/N;if(!d&&i%5===0&&i>2)for(const s of[-1,1])br(p[i][0],p[i][1],a+s*r.r(.75,1),L*.52*(1-t*.8),1);for(let j=0;j<3;j++)for(const s of[-1,1]){const q=a+s*r.r(.45,1.15),l=r.r(17,30)*(1-t*.3);g.strokeStyle=hsl(138+r.s(16),r.r(22,36),r.r(9,24));g.lineWidth=r.r(1.6,2.8);g.beginPath();g.moveTo(p[i][0],p[i][1]);g.lineTo(p[i][0]+cos(q)*l,p[i][1]+sin(q)*l);g.stroke()}}};br(256,508,-PI/2,490,0)});
}
