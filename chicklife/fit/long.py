import asyncio, sys, json; sys.path.insert(0,'chicklife/fit'); from shot import *
async def main():
    async with async_playwright() as p:
        b,pg,logs = await open_page(p,640,400)
        await pg.evaluate("__dev.setQuality('low')")
        await pg.evaluate("""(()=>{const d=__dev; const S=window.__S={acts:{},ev:{},nan:0,maxR:0,ovSum:0,ovMax:0,n:0,deep:0,stuck:{},last:{}};
          window.__run=(sec)=>{ for(let i=0;i<sec*30;i++){ d.step(1/30);
            if(i%15) continue; S.n++;
            const F=d.flock;
            F.forEach((s,k)=>{ const v=[s.x,s.z,s.yaw,s.lift,s.perchY]; if(v.some(a=>!Number.isFinite(a))) S.nan++;
              S.maxR=Math.max(S.maxR,Math.hypot(s.x,s.z)); S.acts[s.st.name]=(S.acts[s.st.name]||0)+1;
              const L=S.last[k]; if(L&&L.n===s.st.name&&L.st===s.st){ const age=s.st.t; S.stuck[s.st.name]=Math.max(S.stuck[s.st.name]||0,age);} S.last[k]={n:s.st.name,st:s.st}; });
            for(let a=0;a<F.length;a++) for(let b=a+1;b<F.length;b++){ const x=F[a],y=F[b]; const dist=Math.hypot(x.x-y.x,x.z-y.z), need=(x.size+y.size)*1.0;
              const ov=Math.max(0,1-dist/need); if(ov>.45 && Math.abs((x.perchY+x.lift)-(y.perchY+y.lift))<.3) S.deep++; S.ovMax=Math.max(S.ovMax,ov);}
            if(d.EV.last) S.ev[d.EV.last.name]=(S.ev[d.EV.last.name]||0)+1;
          } }; })()""")
        for m in range(20):
            await pg.evaluate("__run(60)")
        S = await pg.evaluate("__S")
        print('samples',S['n'],'nan',S['nan'],'maxR',round(S['maxR'],1),'ovMax',round(S['ovMax'],2),'deep',S['deep'])
        print('acts',json.dumps(S['acts']))
        print('events',list(S['ev'].keys()))
        print('maxage',{k:round(v) for k,v in S['stuck'].items()})
        names = await pg.evaluate("Object.keys(__dev.ACT)")
        print('never', [n for n in names if n not in S['acts']])
        for l in logs:
            if 'ERR' in l or l.startswith('error'): print(l[:600])
        await b.close()
asyncio.run(main())
