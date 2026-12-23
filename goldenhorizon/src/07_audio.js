/* ---------- sound: orchestral score (recorded instruments) + synthesised field wind ---------- */
const AUDIO={ctx:null,on:true,vol:0.8};
try{const s=JSON.parse(localStorage.getItem('goldenhorizon.sound')||'null');if(s){AUDIO.on=s.on!==false;AUDIO.vol=clamp(+s.vol||0.8)}}catch(e){}
function saveSound(){try{localStorage.setItem('goldenhorizon.sound',JSON.stringify({on:AUDIO.on,vol:AUDIO.vol}))}catch(e){}}
let bgmData=null;
function preloadBGM(){bgmData=fetch('bgm.mp3').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).catch(()=>null)}
function noiseBuffer(ctx,sec,color){const n=ctx.sampleRate*sec|0,b=ctx.createBuffer(2,n,ctx.sampleRate);
  for(let c=0;c<2;c++){const d=b.getChannelData(c),R=RNG(77+c*31+color);let b0=0,b1=0,b2=0,last=0;
    for(let i=0;i<n;i++){const w=R()*2-1;
      if(color===0){b0=0.99765*b0+w*0.099046;b1=0.963*b1+w*0.2965164;b2=0.57*b2+w*1.0526913;d[i]=(b0+b1+b2+w*0.1848)*0.16}
      else if(color===1){last=(last+0.02*w)/1.02;d[i]=last*3.2}
      else d[i]=w*0.6}
    /* crossfade the ends so the loop is seamless */
    const f=ctx.sampleRate*0.5|0;for(let i=0;i<f;i++){const k=i/f;d[i]=d[i]*k+d[n-f+i]*(1-k)}}
  return b}
function startAudio(){
  if(AUDIO.ctx){AUDIO.ctx.resume();return}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  const ctx=AUDIO.ctx=new AC();
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
  const master=AUDIO.master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
  const amb=ctx.createGain();amb.gain.value=0.55;amb.connect(master);
  const loop=(buf,len)=>{const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;s.loopStart=0;s.loopEnd=buf.duration-0.5;s.start(0,Math.random()*len);return s};
  const layer=(color,sec,type,freq,q,gain,pan)=>{const s=loop(noiseBuffer(ctx,sec,color),sec-1),f=ctx.createBiquadFilter(),g=ctx.createGain();
    f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=gain;s.connect(f).connect(g);
    if(pan!==undefined&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p).connect(amb)}else g.connect(amb);
    return{f,g}};
  AUDIO.low=layer(1,11,'lowpass',240,0.5,0.32);           /* distant air over the land */
  AUDIO.mid=layer(0,13,'bandpass',520,0.55,0.22);         /* the wind itself */
  AUDIO.hiL=layer(2,7,'bandpass',4200,0.7,0.012,-0.6);    /* grass rustling, left */
  AUDIO.hiR=layer(2,9,'bandpass',5600,0.8,0.010,0.6);     /* and right */
  AUDIO.whistle=layer(0,8,'bandpass',960,5.0,0.02,0.2);
  if(bgmData)bgmData.then(a=>a&&ctx.decodeAudioData(a.slice(0),buf=>{const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=buf;s.loop=true;s.loopStart=0.5;s.loopEnd=0.5+48*4*60/63;g.gain.value=0;s.connect(g).connect(master);s.start(0,0.5);AUDIO.music=true;g.gain.setTargetAtTime(0.9,ctx.currentTime,2.5)},()=>{}));
  applySound();ctx.resume();
}
function applySound(){const c=AUDIO.ctx;if(!c)return;AUDIO.master.gain.setTargetAtTime(AUDIO.on?AUDIO.vol*AUDIO.vol*1.25:0,c.currentTime,0.6)}
let audT=0;
/* follow the gusts that the grass is showing */
function updateAudio(t){const c=AUDIO.ctx;if(!c||t-audT<0.09)return;audT=t;
  const g=clamp(0.5+noise2(t*0.13,3.3)*0.9+noise2(t*0.47,9.1)*0.35),g2=clamp(0.5+noise2(t*0.21,21)*0.9),now=c.currentTime,T=0.35;
  AUDIO.low.g.gain.setTargetAtTime(0.24+0.2*g,now,T*2);
  AUDIO.mid.g.gain.setTargetAtTime(0.10+0.26*g,now,T);AUDIO.mid.f.frequency.setTargetAtTime(360+420*g,now,T);
  AUDIO.hiL.g.gain.setTargetAtTime(0.004+0.030*g*g,now,T*0.6);
  AUDIO.hiR.g.gain.setTargetAtTime(0.003+0.026*g2*g2,now,T*0.6);
  AUDIO.whistle.g.gain.setTargetAtTime(0.004+0.026*g*g*g,now,T);AUDIO.whistle.f.frequency.setTargetAtTime(760+340*g2,now,T*2);
}
document.addEventListener('visibilitychange',()=>{const c=AUDIO.ctx;if(!c)return;if(document.hidden)c.suspend();else c.resume()});
