import {streamD} from './land.js';
export function makeAudio(){
  let on=true;try{on=localStorage.getItem('realms_sound')!=='0'}catch(e){}
  let ac=null,master,ch={},buf={},stepT=0,nextThunder=0;
  const load=async n=>{try{const r=await fetch(`a/${n}.mp3`);return await ac.decodeAudioData(await r.arrayBuffer())}catch(e){return null}};
  const loop=(name,gain=0)=>{const g=ac.createGain();g.gain.value=gain;g.connect(master);ch[name]=g;load(name).then(b=>{if(!b)return;const s=ac.createBufferSource();s.buffer=b;s.loop=true;s.connect(g);s.start()})};
  const noiseBuf=()=>{const b=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;l=l*.6+w*.4;d[i]=l}return b};
  function start(){if(ac){if(ac.state==='suspended'&&on)ac.resume();return}if(!on)return;
    ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=.9;master.connect(ac.destination);
    for(const n of['forest','kingdom','birds','night','river','wind'])loop(n);
    const r=ac.createBufferSource();r.buffer=noiseBuf();r.loop=true;const f=ac.createBiquadFilter();f.type='highpass';f.frequency.value=900;ch.rain=ac.createGain();ch.rain.gain.value=0;r.connect(f).connect(ch.rain).connect(master);r.start();
    for(const n of['step_grass_1','step_grass_2','step_dirt_1','step_dirt_2'])load(n).then(b=>buf[n]=b)}
  const set=(n,v)=>ch[n]&&ch[n].gain.setTargetAtTime(v,ac.currentTime,1.2);
  function thunder(){const s=ac.createBufferSource();s.buffer=noiseBuf();s.loop=true;const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=220;const g=ac.createGain();const t=ac.currentTime+.6+Math.random()*1.5;
    g.gain.setValueAtTime(0,ac.currentTime);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1.6,t+.08);g.gain.exponentialRampToValueAtTime(.3,t+.7);g.gain.linearRampToValueAtTime(.9,t+1.1);g.gain.exponentialRampToValueAtTime(.001,t+4.5);s.connect(f).connect(g).connect(master);s.start();s.stop(t+5)}
  return{start,thunder,get on(){return on},
    toggle(){on=!on;try{localStorage.setItem('realms_sound',on?'1':'0')}catch(e){}if(on){start();ac&&ac.resume()}else ac&&ac.suspend();return on},
    update(cam,night,w,walking,dt){if(!ac||!on)return;const south=Math.max(0,Math.min(1,(cam.z-90)/120));
      set('forest',.5*(1-south));set('kingdom',.5*south);set('birds',.5*(1-night)*(w.rain>0||w.snow>0?.15:1));set('night',.5*night*(w.rain>0?.3:1));
      set('river',.75*Math.max(0,1-Math.max(0,streamD(cam.x,cam.z))/16)*Math.max(0,1-cam.y/30));set('wind',Math.min(.9,.08+(w.wind-1)*.28+Math.max(0,cam.y-10)*.01));set('rain',w.rain*.22);
      if(walking){stepT+=dt;if(stepT>.52){stepT=0;const k=streamD(cam.x,cam.z)<0?'step_dirt_':'step_grass_';const b=buf[k+(1+(Math.random()*2|0))];if(b){const s=ac.createBufferSource(),g=ac.createGain();g.gain.value=.35;s.buffer=b;s.playbackRate.value=.9+Math.random()*.2;s.connect(g).connect(master);s.start()}}}}}}
