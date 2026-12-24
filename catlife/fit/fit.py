import numpy as np, json
from PIL import Image, ImageFilter
from scipy import ndimage
ref = Image.open('fit/ref_tb.png').convert('RGB')
blur = np.asarray(ref.filter(ImageFilter.GaussianBlur(4))).astype(float)/255
mask = np.load('fit/mask_tb.npy')
D,F,YC,CXP,CYP = 8.746,3542.0,1.159,701.0,561.0
CAMX = (701-674)*D/F
BODY=dict(c=(0,1.02,0), r=(1.249,1.113,1.13), rb=1.048, p=(1.84,2.63))
def ear(s): return dict(c=(s*.60,1.862,.02), r=(.315,.41,.135), rb=.41, p=(1.36,2.0), rz=-s*.30, ry=s*.18)
def paw(s): return dict(c=(s*.60,.112,.66), r=(.185,.115,.27), rb=.112, p=(2.1,2.3))
PARTS=[BODY,ear(-1),ear(1),paw(-1),paw(1)]
def local(P,q):
    d=q-np.array(P['c']); rz,ry=P.get('rz',0),P.get('ry',0)
    c,s=np.cos(-rz),np.sin(-rz); x,y,z=d[...,0],d[...,1],d[...,2]
    x,y=c*x-s*y, s*x+c*y
    c,s=np.cos(-ry),np.sin(-ry); x,z=c*x+s*z, -s*x+c*z
    return x,y,z
def val(P,q):
    x,y,z=local(P,q); a,b,cc=P['r']; up=y>=0
    b=np.where(up,b,P['rb']); p=np.where(up,P['p'][0],P['p'][1])
    h=np.sqrt((x/a)**2+(z/cc)**2)
    return (h**p+np.abs(y/b)**p)**(1/p)-1
def sdf(P,q): return val(P,q)*min(P['r'][0],P['r'][2],(P['r'][1]+P['rb'])/2)
def normal(P,q):
    e=1e-4; g=np.stack([val(P,q+np.array(v)*e)-val(P,q-np.array(v)*e) for v in np.eye(3)],-1)
    return g/(np.linalg.norm(g,axis=-1,keepdims=True)+1e-12)
O=np.array([CAMX,YC,D])
def cast(xs,ys):
    dirs=np.stack([(xs-CXP)/F,-(ys-CYP)/F,-np.ones_like(xs,float)],-1)
    ts=np.linspace(D-1.6,D+.8,241)
    best=np.full(len(xs),np.inf); who=np.full(len(xs),-1)
    for k,P in enumerate(PARTS):
        hit=np.full(len(xs),np.inf)
        for i in range(0,len(xs),4000):
            d=dirs[i:i+4000]; q=O+d[:,None,:]*ts[None,:,None]
            v=val(P,q)<0; any_=v.any(1); j=v.argmax(1)
            lo=ts[np.maximum(j-1,0)]; hi=ts[j]
            for it in range(12):
                m=(lo+hi)/2; inside=val(P,O+d*m[:,None])<0
                hi=np.where(inside,m,hi); lo=np.where(inside,lo,m)
            hit[i:i+4000]=np.where(any_,hi,np.inf)
        w=hit<best; best[w]=hit[w]; who[w]=k
    return who, O+dirs*np.where(np.isfinite(best),best,0)[:,None]
if __name__=='__main__':
    step=5
    ys,xs=np.mgrid[0:mask.shape[0]:step,0:mask.shape[1]:step]
    inner=ndimage.binary_erosion(mask,iterations=10)
    sel=inner[ys,xs]; xs,ys=xs[sel],ys[sel]
    who,pts=cast(xs,ys); ok=who>=0; xs,ys,who,pts=xs[ok],ys[ok],who[ok],pts[ok]
    N=np.zeros_like(pts)
    for k,P in enumerate(PARTS): N[who==k]=normal(P,pts[who==k])
    occ=np.zeros(len(pts))
    for d,w in [(.05,.45),(.13,.35),(.3,.2)]:
        q=pts+N*d; m=np.full(len(pts),9.)
        for k,P in enumerate(PARTS): m=np.minimum(m,np.where(who==k,9.,sdf(P,q)))
        m=np.minimum(m,q[:,1]); occ+=w*np.clip((d-m)/d,0,1)
    V=O-pts; V/=np.linalg.norm(V,axis=1,keepdims=True)
    nv=np.clip((N*V).sum(1),0,1); h=np.maximum(pts[:,1],0)
    nx,ny,nz=N[:,0],N[:,1],np.maximum(N[:,2],-.05)
    A=np.stack([np.ones_like(nx),nx,ny,nz,nx*ny,ny*nz,nx*nz,nx*nx-ny*ny,3*nz*nz-1,occ,np.exp(-h/.16),np.exp(-h/.55),(1-nv)**2,((who==3)|(who==4))*1.,((who==1)|(who==2))*1.],1)
    col=blur[ys,xs]
    # 顔まわりは当てはめから外す
    face=(((xs-485)**2+(ys-420)**2<55**2)|((xs-777)**2+(ys-420)**2<55**2)|((np.abs(xs-627)<65)&(np.abs(ys-448)<36))|((np.abs(ys-465)<40)&((np.abs(xs-355)<55)|(np.abs(xs-915)<55))))
    warm=col[:,0]-col[:,2]
    pink=((who==1)|(who==2))&((col[:,0]-col[:,1])>.075)
    # 白い毛の領域: 目より下で、側面のしまを除く
    bx=np.interp(xs,[160,300,420,560,627,700,840,960,1080,1200],[700,540,400,330,305,330,400,530,650,760])
    white=(ys>bx+45)&(who!=1)&(who!=2)
    grey=(~white)&(~face)&(~pink)&(~((ys>bx-25)))
    alb=np.ones((len(xs),3))
    region=np.where(pink,2,np.where(white,0,np.where(grey,1,-1)))
    keep=(region>=0)&(~face)&(region!=2)
    a=[np.ones(3),np.array([.9,.87,.86]),np.ones(3)]
    w=np.ones(len(xs))
    for it in range(30):
        al=np.where((region==1)[:,None],a[1],a[0])
        coef=np.zeros((A.shape[1],3))
        for c in range(3):
            X=A[keep]*(al[keep,c]*w[keep])[:,None]; y=col[keep,c]*w[keep]
            R=np.eye(A.shape[1])*.02; R[0,0]=0
            coef[:,c]=np.linalg.solve(X.T@X+R,X.T@y)
        L=A@coef
        r1=(region==1)&keep
        a[1]=np.array([np.sum(w[r1]*L[r1,c]*col[r1,c])/np.sum(w[r1]*L[r1,c]**2) for c in range(3)])
        res=np.abs(L*al-col).mean(1); w=1/np.sqrt(np.maximum(res,.01)/.01)
    res=np.abs(A@coef*al-col)*255
    print('n',keep.sum(),'err white',res[keep&(region==0)].mean().round(2),'grey',res[keep&(region==1)].mean().round(2))
    print('grey albedo',a[1].round(3))
    p=(region==2); print('pink albedo',np.median(col[p]/(A[p]@coef),axis=0).round(3), p.sum())
    L=A@coef
    for n,(px,py) in {'stripe':(636,235),'stripe2':(565,250),'greytop':(520,270),'sidestripe':(1040,540),'tail':(1250,480),'tailstripe':(1230,580),'belly':(640,800),'face':(627,560)}.items():
        i=np.argmin((xs-px)**2+(ys-py)**2); print(n,(col[i]*255).astype(int),'alb',(col[i]/L[i]).round(3),'xyz',pts[i].round(2))
    json.dump(np.round(coef,4).tolist(),open('fit/light.json','w'))
    img=np.full((mask.shape[0]//step+1,mask.shape[1]//step+1,3),254/255)
    img[ys//step,xs//step]=np.clip(L*np.where((region==1)[:,None],a[1],1.),0,1)
    Image.fromarray((img*255).astype(np.uint8)).resize((701,561),Image.NEAREST).save('fit/pred.png')
