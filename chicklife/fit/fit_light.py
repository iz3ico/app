# 原画の画素へ、毛の色の式（16の係数×3色）を最小二乗で当てはめる
import asyncio, sys, json, re, pathlib, numpy as np, cv2
sys.path.insert(0,'chicklife/fit'); from shot import *
W,H = 836,470
POSE = '''(() => { const d = __dev; d.setQuality('high'); d.flock.slice(1).forEach(s => s.root.visible = false); d.floor.visible = false; d.sky.visible = false;
  const s = d.flock[0]; s.shells.forEach(l => l.forEach((m,i) => { m.visible = i === 0; })); s.hairs.forEach(h => h.visible = false);
  s.eyes.forEach(e => e.g.visible = false); s.beak.visible = false; s.feetG.visible = false; })()'''
async def main():
    async with async_playwright() as p:
        b,pg,logs = await open_page(p,W,H)
        await pg.evaluate(POSE)
        for m in (1,2,3):
            d = await pg.evaluate(f'(()=>{{ __dev.debugU.value={m}; __dev.renderer.render(__dev.scene,__dev.camera); return __dev.renderer.domElement.toDataURL(); }})()')
            (ROOT/f'fit/d{m}.png').write_bytes(base64.b64decode(d.split(',')[1]))
        await b.close()
def solve():
    ref = cv2.resize(cv2.imread(str(ROOT/'fit/ref.png')), (W,H), interpolation=cv2.INTER_AREA)[:,:,::-1].astype(float)/255
    d = [cv2.imread(str(ROOT/f'fit/d{m}.png'))[:,:,::-1].astype(float)/255 for m in (1,2,3)]
    part = np.round(d[2][:,:,1]*8-1).astype(int)
    use = (part>=0)&(part<=4)&(d[2][:,:,1]<.7)
    use = cv2.erode(use.astype(np.uint8), np.ones((5,5)))>0
    ex = np.zeros((H,W), np.uint8)
    for (x,y,r) in [(684,371,52),(975,372,52),(831,400,66),(613,862,70),(1044,862,70)]: cv2.circle(ex,(x//2,y//2),r//2,1,-1)
    use &= (ex==0)
    rm = cv2.resize(np.load(ROOT/'fit/mask.npy').astype(np.uint8), (W,H), interpolation=cv2.INTER_NEAREST)
    use &= cv2.erode(rm, np.ones((13,13)))>0
    n = d[0][use]*2-1; occ=d[1][use][:,0]; y0=d[1][use][:,1]*2.5; rim=d[1][use][:,2]; vh=d[2][use][:,0]*2.5; sh=d[2][use][:,2]; pt=part[use]
    nx,ny,nz = n[:,0],n[:,1],np.maximum(n[:,2],-.05)
    h = np.clip(y0,.26,2.1)-1; low=np.exp(-vh/.16); low2=np.exp(-vh/.55)
    wing=((pt==1)|(pt==2)).astype(float); tuft=(pt==3).astype(float)
    F = np.stack([np.ones_like(nx),nx,ny,nz,nx*nx,ny*ny,h,h*h,h*h*h,occ,low,rim,wing,tuft,low2,sh],1)
    T = ref[use]
    lam = np.diag([0,.3,.05,.05,.05,.05,.02,.02,.02,.05,.05,8.,.2,.5,.05,.05])*len(T)*.002
    C = np.zeros((16,3))
    for c in range(3):
        w = np.ones(len(T))
        for k in range(6):
            C[:,c] = np.linalg.solve((F*w[:,None]).T@F+lam, (F*w[:,None]).T@T[:,c])
            w = 1/np.maximum(np.abs(F@C[:,c]-T[:,c]),.012); w/=w.mean()
    pred = F@C
    print('pixels',len(T),'mae(255)',(np.abs(pred-T).mean(0)*255).round(1))
    for k,sel in [('body',pt==0),('wing',wing>0),('tuft',tuft>0)]: print(k,sel.sum(),(T[sel].mean(0)*255).round(),(pred[sel].mean(0)*255).round())
    mat=(ROOT/'src/30_material.js').read_text()
    mat=re.sub(r'/\*LIGHT\*/.*?/\*END\*/','/*LIGHT*/'+json.dumps([[round(float(v),4) for v in r] for r in C])+'/*END*/',mat,flags=re.S)
    (ROOT/'src/30_material.js').write_text(mat)
if __name__=='__main__':
    asyncio.run(main()); solve()
