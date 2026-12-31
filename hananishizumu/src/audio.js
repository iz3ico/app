// ===== 音 =====  すべてその場で合成する（外部の音源は使わない）
const Snd=(()=>{
const MX={bgm:2.3,amb:2,sfx:1.15,voice:1};let ac=null,bus={},rev,vol={bgm:.7,amb:.7,sfx:.8,voice:.6},cur=null,amb=null,noiseBuf;
const now=()=>ac.currentTime, f=n=>440*Math.pow(2,(n-69)/12);
function init(){
  if(ac){ if(ac.state!=='running')ac.resume(); return }
  const A=window.AudioContext||window.webkitAudioContext; if(!A)return;
  try{ac=new A()}catch(e){return}
  const m=ac.createDynamicsCompressor(); m.threshold.value=-14; m.connect(ac.destination);bus.m=m;
  const len=ac.sampleRate*2.6|0, ir=ac.createBuffer(2,len,ac.sampleRate);
  for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2)}
  rev=ac.createConvolver();rev.buffer=ir;const rg=ac.createGain();rg.gain.value=.34;rev.connect(rg);rg.connect(m);
  for(const k of['bgm','amb','sfx','voice']){const g=ac.createGain();g.gain.value=vol[k]**2*MX[k];g.connect(m);const s=ac.createGain();s.gain.value={bgm:.7,amb:.35,sfx:.18,voice:.08}[k];g.connect(s);s.connect(rev);bus[k]=g}
  noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  if(ac.state!=='running')ac.resume();
  const c=cur&&cur.name,a=amb&&amb.name;cur=amb=null;if(c)bgm(c);if(a)ambience(a);
}
function setVol(k,v){vol[k]=v;if(ac)bus[k].gain.setTargetAtTime(v*v*MX[k],now(),.05)}
function env(g,t,a,p,d,s=0.0001){g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(p,t+a);g.gain.exponentialRampToValueAtTime(Math.max(s,.0001),t+a+d)}
function tone(o,t,fr,type,a,p,d,det=0){const s=ac.createOscillator(),g=ac.createGain();s.type=type;s.frequency.value=fr;s.detune.value=det;env(g,t,a,p,d);s.connect(g);g.connect(o);s.start(t);s.stop(t+a+d+.05);return s}
function noise(o,t,d,p,type,fr,q=1,a=.005){const s=ac.createBufferSource();s.buffer=noiseBuf;s.loop=true;const b=ac.createBiquadFilter();b.type=type;b.frequency.value=fr;b.Q.value=q;const g=ac.createGain();env(g,t,a,p,d);s.connect(b);b.connect(g);g.connect(o);s.start(t,Math.random());s.stop(t+a+d+.05);return b}
// 楽器
const piano=(o,t,n,v=.2,L=2.2,det=0)=>{const F=f(n);tone(o,t,F,'triangle',.006,v,L,det);tone(o,t,F*2,'sine',.004,v*.32,L*.5,det);tone(o,t,F*3.01,'sine',.003,v*.1,L*.25,det);noise(o,t,.03,v*.1,'lowpass',900)};
const box=(o,t,n,v=.12,det=0)=>{const F=f(n);tone(o,t,F,'sine',.002,v,1.8,det);tone(o,t,F*4.02,'sine',.001,v*.3,.5,det);tone(o,t,F*6.3,'sine',.001,v*.1,.2,det)};
const pad=(o,t,n,L,v,cut=700)=>{for(const d of[-7,6]){const s=ac.createOscillator(),b=ac.createBiquadFilter(),g=ac.createGain();s.type='sawtooth';s.frequency.value=f(n);s.detune.value=d;b.type='lowpass';b.frequency.value=cut;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+L*.35);g.gain.linearRampToValueAtTime(0,t+L);s.connect(b);b.connect(g);g.connect(o);s.start(t);s.stop(t+L+.1)}};
// 主題（日常・タイトル・終章で共有する旋律）  [拍, 音, 長さ]
const M=[[0,72],[1,76],[2,79],[3.5,77],[4,76],[6,72],[8,74],[9,77],[10,81],[11.5,79],[12,77],[14,74],[16,76],[17,79],[18,84],[19.5,83],[20,81],[22,79],[24,77],[25,76],[26,74],[27.5,71],[28,72],
[32,81],[33,79],[34,77],[35,76],[36,77],[38,74],[40,79],[41,77],[42,76],[43,74],[44,76],[46,72],[48,74],[49,76],[50,77],[51.5,81],[52,79],[54,76],[56,74],[57,72],[58,71],[59.5,74],[60,72]];
const CH=[[48,55,64],[45,52,60],[50,57,65],[43,53,59],[48,55,64],[45,57,60],[41,53,57],[48,52,55],[41,53,60],[38,53,57],[43,55,59],[45,52,60],[38,50,57],[48,55,64],[43,53,59],[48,52,55]];
const T={
 daily:{bpm:84,len:64,step(o,b,t,s){const c=CH[(b/4|0)%16];if(b%4===0)piano(o,t,c[0],.16,2.6);if(b%2===1)piano(o,t,c[1],.07,1.4);if(b%4===2)piano(o,t,c[2],.09,1.6);},mel:(o,t,n,i)=>{piano(o,t,n,.17);if(i%5===0)box(o,t,n+12,.035)}},
 odd:{bpm:74,len:64,step(o,b,t){const c=CH[(b/4|0)%16],d=Math.sin(b*.7)*28;if(b%4===0)piano(o,t,c[0],.13,3,d);if(b%4===2)piano(o,t,c[2]-(b%16===10?1:0),.08,2,d);if(b%16===0)pad(o,t,36,9,.018,300)},mel:(o,t,n,i)=>{if(i%7===4)return;const d=Math.sin(i*1.3)*34;box(o,t+(i%4===3?.12:0),n,.11,d);if(i%9===5)piano(o,t+.3,n-1,.05,2,d)}},
 title:{bpm:58,len:64,step(o,b,t){const c=CH[(b/4|0)%16];if(b%8===0){pad(o,t,c[0]-15,9,.03,420);pad(o,t,c[1]-15,9,.018,520)}if(b%4===2)piano(o,t,c[2]-3,.06,3)},mel:(o,t,n,i)=>box(o,t,n-3,.12)},
 flower:{bpm:50,len:64,step(o,b,t){if(b%8===0){pad(o,t,[33,33,34,32][(b/8|0)%4],11,.06,220);pad(o,t,[40,41,40,38][(b/8|0)%4],11,.025,360)}if(Math.random()<.11){const n=[69,70,76,81,82,74][Math.random()*6|0];tone(o,t,f(n),'sine',.02,.035,4,Math.random()*60-30);tone(o,t+.02,f(n)*1.504,'sine',.02,.012,2.5)}if(b%16===9)noise(o,t,3,.05,'bandpass',300+Math.random()*500,9,1.4);if(b%32===20)for(let i=0;i<3;i++)box(o,t+i*1.1,[69,72,75][i],.035,-40)}},
 flower2:{bpm:62,len:64,step(o,b,t){if(b%8===0){pad(o,t,[33,34,31,32][(b/8|0)%4],9,.08,260);pad(o,t,[39,40,37,38][(b/8|0)%4],9,.035,420)}if(b%4===0){tone(o,t,52,'sine',.01,.18,.5);tone(o,t+.3,48,'sine',.01,.1,.5)}if(Math.random()<.2){const n=[69,70,75,81,82,63][Math.random()*6|0];tone(o,t,f(n),'triangle',.01,.03,3,Math.random()*90-45)}if(b%8===5)noise(o,t,2,.06,'bandpass',500+Math.random()*900,12,.9)}},
 chase:{bpm:128,len:32,step(o,b,t){tone(o,t,b%4===0?50:46,'sine',.005,.26,.22);if(b%2===0)noise(o,t+.23,.06,.08,'highpass',3000);if(b%4===0)pad(o,t,[33,33,34,36][(b/4|0)%4],2.2,.09,500);if(b%8===6)tone(o,t,f(82),'sawtooth',.2,.018,.8,-30)}},
 last:{bpm:46,len:64,step(o,b,t){if(b%8===0)pad(o,t,[33,29,31,28][(b/8|0)%4],11,.045,300)},mel:(o,t,n,i)=>{if(i%2===0)piano(o,t,n-15,.1,4)}},
 truth:{bpm:52,len:64,step(o,b,t){const c=CH[(b/4|0)%16];if(b%4===0)piano(o,t,c[0]-3,.1,4);if(b%8===4)piano(o,t,c[1]-3,.05,3)},mel:(o,t,n,i)=>{if(i%3!==1)piano(o,t,n-15,.12,4.5)}},
 end:{bpm:50,len:64,step(){},mel:(o,t,n,i)=>{if(i<23)box(o,t,n,.11)}}
};
function bgm(name,fade=1.6){
  if(cur&&cur.name===name)return; 
  if(!ac){cur=name?{name}:null;return}
  if(cur&&cur.g){const g=cur.g;g.gain.cancelScheduledValues(now());g.gain.setValueAtTime(g.gain.value,now());g.gain.linearRampToValueAtTime(0,now()+fade);setTimeout(()=>g.disconnect(),fade*1000+4000)}
  cur=null; if(!name)return;
  const g=ac.createGain();g.gain.setValueAtTime(0,now());g.gain.linearRampToValueAtTime(1,now()+fade);g.connect(bus.bgm);
  cur={name,g,t:now()+.25,b:0};
}
function duck(on){if(cur&&cur.g)cur.g.gain.setTargetAtTime(on?0:1,now(),on?.01:.4);if(amb&&amb.g)amb.g.gain.setTargetAtTime(on?0:1,now(),on?.01:.4)}
function tick(){
  if(!ac||ac.state!=='running')return;
  if(cur&&T[cur.name]){const T0=T[cur.name],sp=60/T0.bpm; if(cur.t<now()-1)cur.t=now()+.1;
    while(cur.t<now()+.35){const b=cur.b%T0.len;T0.step(cur.g,b,cur.t);if(T0.mel)M.forEach((m,i)=>{if(m[0]>=b&&m[0]<b+1)T0.mel(cur.g,cur.t+(m[0]-b)*sp,m[1],i)});cur.b++;cur.t+=sp}}
  if(amb&&amb.next&&now()>amb.next){amb.next=now()+amb.def.every[0]+Math.random()*amb.def.every[1];amb.def.one(amb.g,now()+.02)}
}
const bird=(o,t)=>{const n=2+Math.random()*4|0,F=2300+Math.random()*1500;for(let i=0;i<n;i++){const s=ac.createOscillator(),g=ac.createGain(),q=t+i*.13;s.frequency.setValueAtTime(F,q);s.frequency.exponentialRampToValueAtTime(F*(Math.random()<.5?1.35:.8),q+.07);env(g,q,.01,.028,.09);s.connect(g);g.connect(o);s.start(q);s.stop(q+.2)}};
const ticktock=(o,t)=>{noise(o,t,.02,.1,'bandpass',2600,6);noise(o,t+.5,.02,.07,'bandpass',2000,6)};
const AMB={
 flower:{wind:[260,.11],every:[5,8],one:(o,t)=>{Math.random()<.65?voice(o,t,.05+Math.random()*.05,Math.random()*.8+.6):noise(o,t,1.6,.06,'bandpass',2400,1.2,.5)}},
 flowerIn:{wind:[170,.06],every:[1,0],one:(o,t)=>{ticktock(o,t);if(Math.random()<.07)voice(o,t,.03,1)}},
 dream:{wind:[600,.018],every:[1.5,4],one:bird}, dreamIn:{wind:[300,.01],every:[1,0],one:(o,t)=>{ticktock(o,t);if(Math.random()<.18)bird(o,t+.3)}},
 cafe:{wind:[420,.02],every:[1.2,3],one:(o,t)=>{Math.random()<.5?tone(o,t,2900+Math.random()*1300,'sine',.001,.018,.3):noise(o,t,.5,.02,'bandpass',500,3,.2)}},
 real:{wind:[340,.07],every:[7,9],one:(o,t)=>noise(o,t,2.6,.05,'bandpass',700,2,1.2)}, clock:{wind:[120,.02],every:[1,0],one:ticktock}
};
function ambience(name){
  if(amb&&amb.name===name)return; if(!ac){amb=name?{name}:null;return}
  if(amb&&amb.g){const a=amb;a.g.gain.setTargetAtTime(0,now(),.4);setTimeout(()=>{try{a.src.stop()}catch(e){}a.g.disconnect()},2500)}
  amb=null;if(!name)return;const D=AMB[name],g=ac.createGain();g.gain.value=0;g.gain.setTargetAtTime(1,now(),.6);g.connect(bus.amb);
  const s=ac.createBufferSource();s.buffer=noiseBuf;s.loop=true;const b=ac.createBiquadFilter();b.type='lowpass';b.frequency.value=D.wind[0];const w=ac.createGain();w.gain.value=D.wind[1]*2;const l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=.11;lg.gain.value=D.wind[0]*.45;l.connect(lg);lg.connect(b.frequency);s.connect(b);b.connect(w);w.connect(g);s.start();l.start();
  amb={name,g,src:s,def:D,next:now()+1};
}
// 聞き取れない声。clear が 1 に近いほど人の声に近づく
function voice(o,t,v=.12,L=.8,clear=0,hi=0){
  const s=ac.createOscillator(),g=ac.createGain(),a=ac.createBiquadFilter(),b=ac.createBiquadFilter(),ring=ac.createGain(),ro=ac.createOscillator(),ra=ac.createGain();
  s.type='sawtooth';const F=(hi?230:130)+Math.random()*50;s.frequency.setValueAtTime(F,t);a.type=b.type='bandpass';a.Q.value=6;b.Q.value=9;
  const n=Math.max(2,L/.13|0);for(let i=0;i<n;i++){const q=t+i*L/n;s.frequency.linearRampToValueAtTime(F*(1+(Math.random()-.4)*.35),q+.08);a.frequency.linearRampToValueAtTime(300+Math.random()*600,q+.07);b.frequency.linearRampToValueAtTime(900+Math.random()*1500,q+.07);g.gain.linearRampToValueAtTime(i===n-1?0:v*(.4+Math.random()),q+.06)}
  g.gain.linearRampToValueAtTime(0,t+L+.1);ro.frequency.value=37+Math.random()*50;ra.gain.value=.9*(1-clear);ring.gain.value=1-.5*(1-clear);ro.connect(ra);ra.connect(ring.gain);
  s.connect(a);s.connect(b);a.connect(ring);b.connect(ring);ring.connect(g);g.connect(o);s.start(t);ro.start(t);s.stop(t+L+.2);ro.stop(t+L+.2);if(clear<.8)noise(o,t,L,v*.35*(1-clear),'bandpass',1500,1.5,.05);
}
const S={
 step:(o,t)=>noise(o,t,.05,.13,'lowpass',500+Math.random()*250), stepIn:(o,t)=>noise(o,t,.045,.22,'bandpass',260+Math.random()*90,2),
 cursor:(o,t)=>tone(o,t,880,'triangle',.002,.09,.06), decide:(o,t)=>{tone(o,t,660,'triangle',.002,.1,.08);tone(o,t+.06,990,'triangle',.002,.1,.16)}, cancel:(o,t)=>tone(o,t,420,'triangle',.002,.1,.12),
 door:(o,t)=>{noise(o,t,.06,.6,'bandpass',900,3);noise(o,t+.12,.35,.3,'bandpass',420,8,.1);noise(o,t+.5,.09,.8,'lowpass',240)},
 swing:(o,t)=>{const b=noise(o,t,.16,.42,'bandpass',900,1.4,.04);b.frequency.linearRampToValueAtTime(2600,t+.14)},
 hit:(o,t)=>{noise(o,t,.11,.5,'lowpass',700);tone(o,t,120,'sine',.002,.4,.14);noise(o,t+.03,.12,.12,'bandpass',1900,3)},
 kill:(o,t)=>{noise(o,t,.5,.4,'lowpass',500);noise(o,t+.05,1.4,.12,'bandpass',2600,.8,.2);tone(o,t,90,'sine',.002,.4,.6)},
 hurt:(o,t)=>{tone(o,t,200,'square',.002,.12,.12);tone(o,t+.05,130,'square',.002,.1,.18);noise(o,t,.12,.25,'lowpass',900)},
 alarm:(o,t)=>{for(let r=0;r<3;r++)for(let i=0;i<14;i++)tone(o,t+r*1.05+i*.045,i%2?2100:1750,'square',.001,.11,.035)},
 alarmFar:(o,t)=>{for(let r=0;r<5;r++)for(let i=0;i<14;i++)tone(o,t+r*1.1+i*.045,i%2?2100:1750,'sine',.001,.05+r*.02,.035)},
 trans:(o,t)=>{noise(o,t,2.2,.13,'lowpass',420,1,.9);tone(o,t,f(45),'sine',.8,.22,1.6);tone(o,t+.3,f(57),'sine',.5,.05,1.8)},
 pill:(o,t)=>{noise(o,t,.03,.2,'bandpass',3200,8);noise(o,t+.7,.12,.1,'lowpass',500,1,.04);noise(o,t+.95,.12,.1,'lowpass',450,1,.04)},
 shine:(o,t)=>[84,88,91].forEach((n,i)=>box(o,t+i*.09,n,.07)), eat:(o,t)=>{for(let i=0;i<3;i++)tone(o,t+i*.45,2600+i*160,'sine',.001,.05,.25)},
 glitch:(o,t)=>{for(let i=0;i<6;i++)noise(o,t+i*.05,.03,.16*Math.random()+.04,'bandpass',500+Math.random()*4000,6)},
 drop:(o,t)=>{for(let i=0;i<5;i++){tone(o,t+[0,.18,.31,.4,.46][i],1500+i*70,'triangle',.001,.16/(i+1),.3);noise(o,t+[0,.18,.31,.4,.46][i],.03,.2/(i+1),'highpass',1800)}},
 knock:(o,t)=>{for(let i=0;i<3;i++){noise(o,t+i*.28,.07,.4,'lowpass',320);tone(o,t+i*.28,105,'sine',.002,.3,.08)}},
 petal:(o,t)=>noise(o,t,.9,.08,'bandpass',3000,.8,.25)
};
function sfx(n){if(ac&&ac.state==='running')S[n](bus.sfx,now()+.005)}
let bl=0;function blip(k){if(!ac||now()-bl<.045)return;bl=now();tone(bus.voice,now(),k,'triangle',.002,.13,.045)}
function garble(v=.16,L=.8,clear=0,hi=0){if(ac&&ac.state==='running')voice(bus.sfx,now()+.01,v,L,clear,hi)}
return{init,setVol,bgm,ambience,tick,sfx,blip,garble,duck,vol,get cur(){return cur&&cur.name},get ctx(){return ac},get out(){return bus.m},get on(){return!!ac&&ac.state==='running'}}
})();
