/* ---------- music and night sounds, all played live by the page ---------- */
const mtof=m=>440*pow(2,(m-69)/12);
function makeScore(){ // 64 bars of 3/4 in D minor: quiet opening, theme, swell, a long farewell
  const BEAT=60/66,BAR=3*BEAT,ev=[];
  const CH={Dm:[50,57,62,65,69],Bb:[46,53,58,62,65],F:[41,53,57,60,65],C:[48,55,60,64,67],Gm:[43,55,58,62,67],A:[45,52,57,61,64],Am:[45,52,57,60,64],Eb:[39,55,58,63,67],Fa:[45,53,57,60,65],Dadd:[50,57,62,66,69],G:[43,55,59,62,67]};
  const INTRO=['Dm','Dm','Bb','Bb','F','F','A','A'];
  const THEME=['Dm','Bb','F','C','Dm','Gm','A','A','Dm','Bb','Fa','C','Gm','Dm','A','Dm'];
  const WIDE=['Bb','F','C','Dm','Bb','F','Gm','A','Bb','C','Am','Dm','Gm','Bb','A','A'];
  const END=['Dm','Bb','Gm','Dm','Eb','Bb','Gm','A','Dm','Gm','Dm','Gm','Bb','A','Dadd','Dadd'];
  const M1=[[69,2],[74,1],[76,1],[77,2],[76,1],[74,1],[72,2],[76,2],[72,1],[74,3],[70,2],[74,1],[73,3],[76,2],[69,1],[74,2],[77,1],[79,2],[77,1],[77,2],[72,1],[76,3],[74,2],[70,1],[69,2],[65,1],[64,2],[73,1],[74,3]];
  const M2=[[82,2],[81,1],[81,2],[77,1],[79,2],[76,1],[77,3],[82,2],[81,1],[84,2],[81,1],[82,2],[79,1],[81,3],[86,2],[84,1],[84,2],[79,1],[81,2],[76,1],[77,3],[79,2],[82,1],[81,2],[77,1],[76,3],[73,3]];
  const add=(t,inst,m,dur,v,pan=0)=>ev.push({t,inst,m,dur,v,pan});
  let t=0;
  const bar=(name,o)=>{const c=CH[name];
    if(o.pad)c.slice(1,4).forEach((m,i)=>add(t,'str',m,BAR*1.12,o.pad,(i-1)*.45));
    if(o.low)add(t,'str',c[0],BAR*1.1,o.low,0);
    if(o.harp){const seq=[c[0],c[1],c[2],c[3],c[4],c[3]];seq.forEach((m,i)=>add(t+i*BEAT/2,'harp',m+12,2.4,o.harp*(i?.8:1),-.35+i*.04))}
    if(o.choir)[c[2]+12,c[3]+12,c[4]].forEach((m,i)=>add(t,'choir',m,BAR*1.15,o.choir,(i-1)*.6));
    if(o.cel)for(let i=0;i<3;i++)add(t+i*BEAT+BEAT*.5,'cel',c[2+(i%3)]+24,1.6,o.cel,.4);
    if(o.horn)add(t,'horn',c[2]-(c[2]>60?12:0),BAR*.95,o.horn,-.25);
    if(o.pf){add(t,'piano',c[0],BAR,o.pf,-.1);add(t+BEAT,'piano',c[2],BEAT*1.6,o.pf*.6,.05);add(t+BEAT*2,'piano',c[3],BEAT*1.2,o.pf*.55,.1)}
    t+=BAR};
  const melody=(notes,start,inst,v,oct=0,pan=0)=>{let b=0;for(const[m,len]of notes){add(start+b*BEAT,inst,m+oct,len*BEAT*(inst==='cel'?1:1.08),v,pan);b+=len}};
  INTRO.forEach((n,i)=>bar(n,{harp:.16,pad:i>1?.045:.02,cel:i>5?.045:0}));
  const t1=t;THEME.forEach((n,i)=>bar(n,{harp:.11,pad:.055,low:.05,pf:i<8?0:.09}));melody(M1,t1,'piano',.23,0,.08);melody(M1.slice(0,11),t1+BAR*8,'cel',.07,12,.35);
  const t2=t;WIDE.forEach((n,i)=>bar(n,{harp:.13,pad:.08,low:.085,choir:i<8?.028:.045,horn:i%2?0:.07,cel:i>11?.04:0}));melody(M2,t2,'violin',.085,-12,.2);melody(M2,t2,'piano',.1,0,-.15);
  END.forEach((n,i)=>bar(n,{harp:i<13?.11:.14,pad:max(.02,.07-i*.003),low:max(.02,.07-i*.003),choir:i<8?.03:.015,cel:i>11?.05:0}));
  melody(M1.slice(0,13),t2+BAR*16,'cel',.09,12,.2);melody([[74,3],[70,3],[69,6],[70,3],[69,3],[74,12]],t2+BAR*24,'piano',.17,0,0);
  ev.sort((a,b)=>a.t-b.t);return{ev,len:t+BAR*1.5}}
function impulse(ctx,sec=3.6){const n=floor(ctx.sampleRate*sec),b=ctx.createBuffer(2,n,ctx.sampleRate),r=RNG(5);for(let c=0;c<2;c++){const d=b.getChannelData(c);let lp=0;for(let i=0;i<n;i++){const t=i/n;lp+=((r()*2-1)-lp)*(.75-.6*t);d[i]=lp*pow(1-t,2.6)*(i<ctx.sampleRate*.012?i/(ctx.sampleRate*.012):1)}}return b}
class Night{
  constructor(ctx){this.ctx=ctx;const out=this.out=ctx.createGain();out.gain.value=0;const comp=ctx.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=3;out.connect(comp);comp.connect(ctx.destination);
    const rv=ctx.createConvolver();rv.buffer=impulse(ctx);const wet=this.wet=ctx.createGain();wet.gain.value=.5;wet.connect(rv);rv.connect(out);
    this.music=ctx.createGain();this.music.gain.value=.9;this.music.connect(out);this.music.connect(wet);
    this.amb=ctx.createGain();this.amb.gain.value=.55;this.amb.connect(out);
    this.score=makeScore();this.i=0;this.t0=0;
    const n=floor(ctx.sampleRate*4),nb=ctx.createBuffer(1,n,ctx.sampleRate),d=nb.getChannelData(0),r=RNG(9);let br=0;for(let i=0;i<n;i++){const w=r()*2-1;br=(br+w*.02)/1.02;d[i]=br*2.6+w*.12}this.noise=nb;
    this.beds={wind:this.bed('lowpass',380,.5,.16,.071,.09),leaves:this.bed('bandpass',3200,.7,.022,.113,.016),water:this.bed('bandpass',720,.9,.06,.19,.028)};
    this.nextCricket=0;this.nextBell=9;this.nextDrop=1;this.r=RNG(21)}
  bed(type,f,q,g,rate,depth){const c=this.ctx,s=c.createBufferSource();s.buffer=this.noise;s.loop=true;const fl=c.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const gn=c.createGain();gn.gain.value=g;const l=c.createOscillator(),lg=c.createGain();l.frequency.value=rate;lg.gain.value=depth;l.connect(lg);lg.connect(gn.gain);s.connect(fl);fl.connect(gn);const mixg=c.createGain();gn.connect(mixg);mixg.connect(this.amb);s.start(0,Math.random()*3);l.start();return mixg}
  place(o){const c=this.ctx;for(const k in this.beds)this.beds[k].gain.setTargetAtTime(o[k]??1,c.currentTime,1.2);this.cr=o.crickets??1}
  env(g,t,a,peak,dur,rel){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.setTargetAtTime(0,t+max(a,dur),rel)}
  osc(type,f,t,end,dest,det=0){const o=this.ctx.createOscillator();o.type=type;o.frequency.value=f;o.detune.value=det;o.connect(dest);o.start(t);o.stop(end);return o}
  note(e,t){const c=this.ctx,f=mtof(e.m),g=c.createGain(),p=c.createStereoPanner();p.pan.value=e.pan;g.connect(p);p.connect(this.music);const d=e.dur,v=e.v;
    const lp=(hz,q=.4)=>{const x=c.createBiquadFilter();x.type='lowpass';x.frequency.value=hz;x.Q.value=q;x.connect(g);return x};
    const partial=(mul,amp,dec,type='sine')=>{const a=c.createGain();a.connect(g);a.gain.setValueAtTime(amp,t);a.gain.setTargetAtTime(0,t+.01,dec);this.osc(type,f*mul,t,t+d+3,a)};
    if(e.inst==='piano'){const x=lp(min(5200,f*7));this.env(g,t,.008,v,d*.8,.55);const a=c.createGain();a.gain.value=1;a.connect(x);this.osc('triangle',f,t,t+d+2.6,a,-2);this.osc('sine',f*2.003,t,t+d+1.2,a).detune.value=2;partial(3.01,.09,.35);g.gain.setTargetAtTime(v*.45,t+.02,.6);g.gain.setTargetAtTime(0,t+d,.5)}
    else if(e.inst==='harp'){this.env(g,t,.006,v,.02,.55);const x=lp(min(3800,f*5));this.osc('triangle',f,t,t+3.2,x);partial(2,.25,.3);partial(4,.06,.12)}
    else if(e.inst==='cel'){this.env(g,t,.004,v,.03,.6);this.osc('sine',f,t,t+3.4,g);partial(3,.22,.22);partial(6.27,.07,.1)}
    else if(e.inst==='str'||e.inst==='violin'){const x=lp(e.inst==='violin'?min(4200,f*4.5):min(2400,f*3.6),.3);this.env(g,t,e.inst==='violin'?.28:.9,v*.5,d*.85,.7);
      const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=4.8+(e.m%5)*.17;lg.gain.value=e.inst==='violin'?11:5;lfo.connect(lg);lfo.start(t);lfo.stop(t+d+3);for(const det of[-9,0,8]){const o=this.osc('sawtooth',f,t,t+d+3,x,det);lg.connect(o.detune)}}
    else if(e.inst==='horn'){const x=lp(f*1.5,.8);x.frequency.setValueAtTime(f*1.2,t);x.frequency.linearRampToValueAtTime(f*3.2,t+.5);x.frequency.setTargetAtTime(f*1.6,t+d*.7,.4);this.env(g,t,.22,v*.55,d*.8,.45);this.osc('sawtooth',f,t,t+d+2,x,-4);this.osc('square',f,t,t+d+2,x,4).detune.value=5}
    else if(e.inst==='choir'){this.env(g,t,1.1,v,d*.85,.8);const bus=c.createGain();bus.gain.value=1;for(const[hz,q,k]of[[720,6,1],[1120,8,.6],[2500,9,.18]]){const bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=q;const a=c.createGain();a.gain.value=k*2.4;bus.connect(bp);bp.connect(a);a.connect(g)}
      const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=5.2+(e.m%7)*.11;lg.gain.value=14;lfo.connect(lg);lfo.start(t);lfo.stop(t+d+4);for(const det of[-11,9]){const o=this.osc('sawtooth',f,t,t+d+4,bus,det);lg.connect(o.detune)}}}
  cricket(t){const c=this.ctx,r=this.r,g=c.createGain(),p=c.createStereoPanner();p.pan.value=r.s(.9);g.gain.value=0;g.connect(p);p.connect(this.amb);const f=r.r(4100,4700),n=3+r.i(3),v=r.r(.006,.016)*this.cr;
    for(let i=0;i<n;i++){const s=t+i*.055;g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(v,s+.008);g.gain.linearRampToValueAtTime(0,s+.04)}this.osc('sine',f,t,t+n*.055+.05,g)}
  bell(t){const c=this.ctx,g=c.createGain(),p=c.createStereoPanner();p.pan.value=.35;g.gain.value=1;g.connect(p);p.connect(this.amb);p.connect(this.wet);
    for(const[m,a,d]of[[.5,.5,3.2],[1,1,2.6],[1.19,.55,2],[1.5,.35,1.5],[2,.4,1.2],[2.74,.18,.8]]){const x=c.createGain();x.connect(g);x.gain.setValueAtTime(0,t);x.gain.linearRampToValueAtTime(.028*a,t+.015);x.gain.setTargetAtTime(0,t+.02,d);this.osc('sine',293.7*m,t,t+d*5,x)}}
  drop(t){const c=this.ctx,r=this.r,g=c.createGain();g.connect(this.beds.water);const f=r.r(380,900);this.env(g,t,.006,r.r(.01,.03),.01,.05);const o=this.osc('sine',f,t,t+.3,g);o.frequency.exponentialRampToValueAtTime(f*1.8,t+.09)}
  pump(ahead=1.6){const now=this.ctx.currentTime;if(!this.t0)this.t0=now+.2;const S=this.score;
    for(;;){if(this.i>=S.ev.length){this.i=0;this.t0+=S.len}const e=S.ev[this.i],t=this.t0+e.t;if(t>now+ahead)break;if(t>now-.05)this.note(e,max(t,now));this.i++}
    while(this.nextCricket<now+ahead){const t=max(now,this.nextCricket);this.cricket(t);this.nextCricket=t+this.r.r(.35,1.3)}
    while(this.nextDrop<now+ahead){const t=max(now,this.nextDrop);this.drop(t);this.nextDrop=t+this.r.r(.3,2.2)}
    if(now+ahead>this.nextBell){this.bell(max(now,this.nextBell));this.nextBell=now+this.r.r(26,46)}}
  fade(v,s=1.5){this.out.gain.cancelScheduledValues(this.ctx.currentTime);this.out.gain.setTargetAtTime(v,this.ctx.currentTime,s/3)}}
