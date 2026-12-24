import numpy as np
from scipy.optimize import least_squares
for n,top,bot in [('tb',172,1040),('bi',200,1052)]:
    m=np.load(f'fit/mask_{n}.npy')
    pts=[]
    for y in range(top+200,bot-70,12):
        x=np.where(m[y])[0]; pts.append((x[0],y))
    for x in range(600,740,12):
        yy=np.where(m[:,x])[0]; pts.append((x,yy[0])); pts.append((x,yy[-1]))
    pts=np.array(pts,float)
    def res(v):
        cx,cy,a,bt,bb,pt,pb=v
        dx=(pts[:,0]-cx)/a; dy=cy-pts[:,1]
        up=dy>=0; b=np.where(up,bt,bb); p=np.where(up,pt,pb)
        r=(np.abs(dx)**p+np.abs(dy/b)**p)**(1/p)
        return (r-1)*np.minimum(a,b)
    s=least_squares(res,[668,650,505,475,390,2,2.6],loss='soft_l1',f_scale=4)
    cx,cy,a,bt,bb,pt,pb=s.x
    print(n,np.round(s.x,3),'rms',np.sqrt(np.mean(res(s.x)**2)).round(2))
    k=8.746/3542
    print(' world a',a*k,'bt',bt*k,'bb',bb*k,'floor gap',)
