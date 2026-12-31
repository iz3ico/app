/* ===== 音（すべて合成） ===== */
const Snd=(()=>{let ac,mas,mus,se,amb,rev,ready=false,bufs={},cur='',tm=null,pos=0,t0=0,loops={},vol={m:.7,s:.8};
 const f=m=>440*Math.pow(2,(m-69)/12);
 function strike(midi,kind){const sr=ac.sampleRate,L=kind==='box'?2.2:3.6,n=sr*L|0,b=ac.createBuffer(1,n,sr),d=b.getChannelData(0),F=f(midi);
  const parts=kind==='box'?[[1,1,1.9],[2.76,.32,.7],[5.4,.16,.3],[8.9,.06,.12]]:Array.from({length:9},(_,i)=>[(i+1)*Math.sqrt(1+.00035*(i+1)*(i+1)),Math.pow(i+1,-1.55)*(i%2?.8:1),(2.6-(midi-48)*.022)/(1+i*.42)]);
  for(const[p,a,dec]of parts){const w=2*Math.PI*F*p/sr;if(F*p>sr/2.2)continue;let s0=0,s1=Math.sin(w),c=2*Math.cos(w),g=a,k=Math.exp(-1/(sr*Math.max(.05,dec)*.55));for(let i=0;i<n;i++){d[i]+=s0*g;g*=k;const s2=c*s1-s0;s0=s1;s1=s2}}
  const at=sr*(kind==='box'?.001:.004);for(let i=0;i<at;i++)d[i]*=i/at;if(kind!=='box')for(let i=0;i<sr*.02;i++)d[i]+=(Math.random()*2-1)*.05*(1-i/(sr*.02));for(let i=0;i<sr*.3;i++)d[n-1-i]*=i/(sr*.3);let mx=0;for(let i=0;i<n;i++)mx=Math.max(mx,Math.abs(d[i]));for(let i=0;i<n;i++)d[i]/=mx;return b}
 async function init(){if(ac)return ac.resume();try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}ac=new (window.AudioContext||window.webkitAudioContext)();mas=ac.createDynamicsCompressor();mas.threshold.value=-14;mas.ratio.value=3;mas.connect(ac.destination);
  mus=ac.createGain();se=ac.createGain();amb=ac.createGain();[mus,se,amb].forEach(g=>g.connect(mas));rev=ac.createConvolver();{const n=ac.sampleRate*2.4|0,b=ac.createBuffer(2,n,ac.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3.2)*.5}rev.buffer=b}const rg=ac.createGain();rg.gain.value=.34;rev.connect(rg);rg.connect(mus);
  setVol();for(const k of['pno','box'])for(let m=36;m<=96;m+=6){bufs[k+m]=strike(m,k);await new Promise(r=>setTimeout(r,0))}ready=true;if(cur){const c=cur;cur='';music(c)}}
 function setVol(){if(!ac)return;mus.gain.value=vol.m*vol.m*1.1;se.gain.value=vol.s*vol.s*1.1;amb.gain.value=vol.s*vol.s}
 function pluck(k,m,t,v,len){const b=clamp(Math.round(m/6)*6,36,96),s=ac.createBufferSource();s.buffer=bufs[k+b];s.playbackRate.value=Math.pow(2,(m-b)/12);const g=ac.createGain(),lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=k==='box'?7000:900+v*5200;g.gain.setValueAtTime(v*.34,t);if(len){g.gain.setTargetAtTime(0,t+len,.22)}s.connect(lp);lp.connect(g);g.connect(curBus);g.connect(rev);s.start(t);s.stop(t+(len?len+1.4:4))}
 function pad(m,t,len,v){const g=ac.createGain(),lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=700+v*900;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.05,t+Math.min(1.1,len*.4));g.gain.setValueAtTime(v*.05,t+len*.8);g.gain.linearRampToValueAtTime(0,t+len+.7);for(const d of[-6,5]){const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=f(m);o.detune.value=d;o.connect(lp);o.start(t);o.stop(t+len+.8)}lp.connect(g);g.connect(curBus);g.connect(rev)}
 let curBus;
 const N={C:0,D:2,E:4,F:5,G:7,A:9,B:11},nt=s=>{const m=/([A-G])(#|b)?(\d)/.exec(s);return N[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)+(+m[3]+1)*12};
 const CH3={D:['D3','F#3','A3'],Bm:['B2','F#3','B3'],G:['G2','D3','B3'],A:['A2','E3','C#4'],A7:['A2','G3','C#4'],Fm:['F#2','C#3','A3'],Em:['E2','B2','G3'],D7:['D3','F#3','C4'],Gm:['G2','D3','Bb3']};
 const TH='F#5:2 E5:1|D5:2 B4:1|D5:1 E5:1 G5:1|F#5:1.5 E5:1.5|A5:2 F#5:1|E5:2 C#5:1|B4:1 D5:1 G5:1|E5:3|F#5:2 B5:1|A5:2 F#5:1|G5:1 F#5:1 E5:1|F#5:2 D5:1|E5:1 G5:1 B4:1|C#5:2 E5:1|D5:3|-:3'.split('|');
 const HA='D Bm G A7 D Fm G A Bm Fm G D Em A7 D D'.split(' ');
 const TB='B5:2 A5:1|G5:2 F#5:1|E5:1 F#5:1 G5:1|F#5:3|G5:2 F#5:1|E5:1 D5:1 E5:1|F#5:1.5 E5:1.5|D5:2 -:1'.split('|'),HB='G D Em Bm G Em A7 D'.split(' ');
 function lay(bars,harm,o){const e=[];let bt=0;bars.forEach((b,i)=>{let t=bt;b.split(' ').forEach(n=>{const[p,d]=n.split(':');if(p!=='-')e.push([t,o.lead,nt(p)+(o.oct||0),+d,o.lv||.62]);t+=+d});const c=CH3[harm[i]].map(nt);
   if(o.acc==='waltz'){e.push([bt,'pno',c[0],1.6,.42]);for(const q of[1,2])e.push([bt+q,'pno',c[1]+0,.7,.24],[bt+q,'pno',c[2],.7,.26])}
   else if(o.acc==='arp'){[c[0],c[1],c[2],c[1]+12,c[2],c[1]].forEach((m,k)=>e.push([bt+k*.5,o.ai||'pno',m+(o.ao||0),1.6,k?.2:.3]))}
   else if(o.acc==='slow'){e.push([bt,'pno',c[0],2.8,.34],[bt+.5,'pno',c[1],2.4,.2],[bt+1,'pno',c[2],2,.22])}
   if(o.pad){e.push([bt,'pad',c[1]+12,3,o.pad],[bt,'pad',c[2]+12,3,o.pad],[bt,'pad',c[0]+12,3,o.pad*.8])}bt+=3});return[e,bt]}
 function seq(...ps){let e=[],o=0;for(const[x,l]of ps){e=e.concat(x.map(n=>[n[0]+o,...n.slice(1)]));o+=l}return[e,o]}
 const T={
  title:()=>({bpm:60,ev:seq(lay(TH,HA,{lead:'box',acc:'arp',lv:.5}),lay(TB,HB,{lead:'box',acc:'slow',lv:.45,pad:.4}))}),
  lobby:()=>({bpm:80,ev:seq(lay(TH,HA,{lead:'pno',acc:'waltz'}),lay(TB,HB,{lead:'pno',acc:'waltz'}),lay(TH,HA,{lead:'pno',acc:'waltz',oct:0,pad:.35}),[[],6])}),
  quiet:()=>{const e=[];[['Bm','F#5',0],['G','D5',0],['Em','B4',0],['Fm','C#5',0],['Bm','D5',0],['G','B4',0],['A7','E5',0],['D','F#5',0]].forEach((x,i)=>{const c=CH3[x[0]].map(nt),b=i*6;e.push([b,'pno',c[0],5,.3],[b+1.5,'pno',c[1],4,.17],[b+3,'pno',c[2],3,.17],[b+2,'pno',nt(x[1]),3.5,.36],[b+4.5,'pno',nt(x[1])-(i%2?5:3)+(i%2?0:0),1.4,.2],[b,'pad',c[1]+12,6,.4],[b,'pad',c[2],6,.35])});return{bpm:66,ev:[e.filter(n=>!(n[1]==='pno'&&n[3]===1.4)),48]}},
  box:()=>({bpm:104,ev:seq(lay(TB,HB,{lead:'box',acc:'arp',ai:'box',ao:12,lv:.5}),lay(TH.slice(0,8),HA.slice(0,8),{lead:'box',acc:'arp',ai:'box',ao:12,lv:.5}),[[],3])}),
  archive:()=>{const e=[];for(let i=0;i<4;i++)e.push([i*12,'pad',nt(['B1','A1','G1','F#1'][i]),12,1.5],[i*12,'pad',nt(['F#2','E2','D2','C#2'][i]),12,.9],[i*12+5,'box',nt(['F#5','E5','D5','C#5'][i]),3,.13],[i*12+8.5,'pno',nt(['B2','A2','G2','F#2'][i]),3,.16]);return{bpm:54,ev:[e,48]}},
  room000:()=>({bpm:64,ev:seq(lay(TH,HA,{lead:'box',acc:'slow',lv:.46}),lay(TB,HB,{lead:'pno',acc:'arp',lv:.5,pad:.4}),lay(TH,HA,{lead:'pno',acc:'arp',lv:.5,pad:.5}))}),
  truth:()=>({bpm:60,ev:seq(lay(TB,HB,{lead:'pno',acc:'slow',lv:.42,pad:.6}),lay(TH,HA,{lead:'pno',acc:'slow',lv:.45,pad:.7}))}),
  dance:()=>({bpm:92,ev:seq(lay(TH,HA,{lead:'pno',acc:'waltz',lv:.7,pad:.8}),lay(TB,HB,{lead:'pno',acc:'waltz',lv:.72,pad:1}),lay(TH,HA,{lead:'pno',acc:'waltz',lv:.74,oct:0,pad:1}))}),
  ending:()=>({bpm:56,ev:seq(lay(TH,HA,{lead:'pno',acc:'arp',lv:.48,pad:.75}),lay(TB,HB,{lead:'box',acc:'slow',lv:.4,pad:.7}),lay(TH,HA,{lead:'pno',acc:'arp',lv:.5,pad:.85}))})
 };const made={};
 function music(k){if(k===cur)return;cur=k;if(!ready)return;clearInterval(tm);if(curBus){const b=curBus;b.gain.setTargetAtTime(0,ac.currentTime,.5);setTimeout(()=>b.disconnect(),3500)}curBus=null;if(!k||k==='none')return;
  const tr=made[k]||(made[k]=T[k]()),ev=tr.ev[0].slice().sort((a,b)=>a[0]-b[0]),len=tr.ev[1],sp=60/tr.bpm;curBus=ac.createGain();curBus.gain.value=1;curBus.connect(mus);let i=0,base=ac.currentTime+.5;const tick=()=>{if(ac.state!=='running')return;if(base+(ev[i]?ev[i][0]:0)*sp<ac.currentTime-1)base=ac.currentTime+.1-(ev[i]?ev[i][0]:0)*sp;while(true){if(i>=ev.length){i=0;base+=len*sp}const n=ev[i],t=base+n[0]*sp;if(t>ac.currentTime+.5)break;const T=Math.max(t,ac.currentTime+.01)+(n[1]==='pad'?0:Math.random()*.012);if(n[1]==='pad')pad(n[2],T,n[3]*sp,n[4]);else pluck(n[1],n[2],T,n[4]*(.92+Math.random()*.16),n[3]*sp);i++}};tm=setInterval(tick,120);tick()}
 /* 効果音 */
 let nb;const noise=()=>{if(!nb){nb=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}const s=ac.createBufferSource();s.buffer=nb;s.loop=true;return s};
 function nz(t,len,fr,q,v,type='bandpass',fr2){const s=noise(),b=ac.createBiquadFilter(),g=ac.createGain();b.type=type;b.frequency.setValueAtTime(fr,t);if(fr2)b.frequency.exponentialRampToValueAtTime(fr2,t+len);b.Q.value=q;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0005,t+len);s.connect(b);b.connect(g);g.connect(se);s.start(t,Math.random()*2);s.stop(t+len+.05)}
 function tn(t,fr,len,v,type='sine',fr2){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(fr,t);if(fr2)o.frequency.exponentialRampToValueAtTime(fr2,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0005,t+len);o.connect(g);g.connect(se);g.connect(rev);o.start(t);o.stop(t+len+.05)}
 const S={
  step(t,s){const k={marble:[1500,3,.07],wood:[420,2,.14],carpet:[260,1,.08],stone:[900,2,.09],grass:[2600,1,.05]}[s]||[500,2,.1];nz(t,.07,k[0]*(.9+Math.random()*.2),k[1],k[2]);tn(t,s==='carpet'?70:110,.05,.05)},
  text(t){tn(t,620+Math.random()*30,.025,.022,'triangle')},ok(t){tn(t,880,.09,.07,'triangle');tn(t+.05,1320,.12,.05,'triangle')},move(t){tn(t,660,.05,.04,'triangle')},no(t){tn(t,240,.14,.08,'triangle',190)},
  door(t){nz(t,.09,900,4,.14);nz(t+.12,.45,340,7,.09,'bandpass',520);tn(t+.6,95,.16,.16);nz(t+.6,.1,300,1,.2)},
  bell(t){[1,2.76,5.4].forEach((p,i)=>tn(t,1568*p,1.3/(i+1),.13/(i+1)))},
  phone(t){for(let r=0;r<2;r++)for(let i=0;i<9;i++){tn(t+r*.75+i*.055,i%2?1180:1480,.07,.07,'triangle')}},
  chime(t){[76,72,74,67].forEach((m,i)=>{tn(t+i*.55,f(m),1.8,.1);tn(t+i*.55,f(m)*2.4,.8,.03)})},
  toll(t){[1,2,2.4,3,4.2].forEach((p,i)=>tn(t,98*p,5/(1+i*.6),.24/(1+i*.8)))},
  strike(t){[1,2.02,3.1].forEach((p,i)=>tn(t,262*p,2.2/(1+i),.14/(1+i)))},
  keys(t){for(let i=0;i<5;i++)tn(t+i*.05+Math.random()*.02,2600+Math.random()*2200,.13,.045)},paper(t){nz(t,.16,3200,1,.1,'highpass');nz(t+.13,.2,2400,1,.07,'bandpass')},
  fire(t){nz(t,.9,500,.8,.2,'bandpass',1400)},elev(t){tn(t,58,2.1,.16,'triangle',74);nz(t,2.1,180,1,.1);tn(t+2,1046,1.1,.1);nz(t+2.1,.6,420,3,.1)},giggle(t){[0,.11,.22,.36].forEach((d,i)=>tn(t+d,[980,1180,1050,1320][i],.1,.045,'sine',[1180,980,1250,1100][i]))},
  item(t){[74,78,81,86].forEach((m,i)=>tn(t+i*.1,f(m),1.1,.08));},rise(t){[62,66,69,74,78].forEach((m,i)=>tn(t+i*.18,f(m),2.4,.05))},wind(t){nz(t,1.4,500,1.5,.13,'bandpass',900)},tick(t){tn(t,2100,.03,.05,'square');nz(t,.02,4000,2,.05)}
 };
 function sfx(k,a){if(!ac||ac.state!=='running')return;S[k]&&S[k](ac.currentTime+.005,a)}
 function loop(k,v){if(!ac)return;let L=loops[k];if(!L){if(!v)return;const g=ac.createGain();g.gain.value=0;g.connect(amb);if(k==='rain'){const s=noise(),l=ac.createBiquadFilter(),h=ac.createBiquadFilter();l.type='lowpass';l.frequency.value=2600;h.type='highpass';h.frequency.value=350;s.connect(l);l.connect(h);h.connect(g);s.start()}else{const s=noise(),l=ac.createBiquadFilter();l.type='lowpass';l.frequency.value=160;s.connect(l);l.connect(g);s.start()}L=loops[k]=g}L.gain.setTargetAtTime(v,ac.currentTime,.6)}
 return{init,music,sfx,loop,vol,setVol,get cur(){return cur},get on(){return !!ac&&ac.state==='running'},susp(b){if(ac)b?ac.suspend():ac.resume()},T}})();
