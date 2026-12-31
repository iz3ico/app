# python3 title.py 原画.png  … 題字画像はこのあと src/img/title.png の (232,76)-(251,88) を左隣 (213,76) の写しで消す
import cv2,numpy as np
im=cv2.imread(__import__('sys').argv[1])[0:378,0:829]
# --- 文字と飾りを消した背景
def clean(im,rects):
    m=np.zeros(im.shape[:2],np.uint8)
    for x0,y0,x1,y1,th in rects:
        s=im[y0:y1,x0:x1]; l=s.max(2).astype(int)
        base=cv2.medianBlur(s,31).max(2).astype(int)
        mm=((l>th)).astype(np.uint8)*255
        m[y0:y1,x0:x1]=np.maximum(m[y0:y1,x0:x1],mm)
    m=cv2.dilate(m,np.ones((7,7),np.uint8))
    return cv2.inpaint(im,m,5,cv2.INPAINT_TELEA)
menu=[(0,0,125,34,62),(0,30,60,112,62),(428,94,462,106,60)]
def fillmenu(a):
    # メニュー部分は暗い木立の色で埋める
    b=a.copy(); sub=a[218:360,64:300]
    src=a[196:226,60:300]
    h,w=sub.shape[:2]
    rng=np.random.RandomState(4)
    base=np.array([34,18,18],float)
    g=np.zeros((h,w,3),float)+base
    n=cv2.resize(rng.rand(12,20).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)
    n2=cv2.resize(rng.rand(34,60).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)
    g*= (0.65+0.45*n+0.3*(n2>.62))[...,None]
    mask=np.zeros((h,w),np.float32); mask[8:-8,10:-10]=1; mask=cv2.GaussianBlur(mask,(0,0),6)[...,None]
    b[218:360,64:300]=(sub*(1-mask)+g*mask).astype(np.uint8)
    return b
a=fillmenu(clean(im,menu))
logo=[(60,34,480,204,92)]
def fillsky(a):
    m=np.zeros(a.shape[:2],np.uint8); x0,y0,x1,y1,_=logo[0]
    s=a[y0:y1,x0:x1].astype(int); hot=(s[...,2]>s[...,0]+2)|(s.max(2)>84)
    m[y0:y1,x0:x1]=hot; m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((2,2),np.uint8)); m=cv2.dilate(m,np.ones((9,9),np.uint8)); m[:,462:]=0
    w=(1-m).astype(np.float32); f=a.astype(np.float32); num=0; den=0
    for sg in (6,14,30):
        k=sg**-4.; num=num+k*cv2.GaussianBlur(f*w[...,None],(0,0),sg); den=den+k*cv2.GaussianBlur(w,(0,0),sg)
    g=num/np.maximum(den,1e-9)[...,None]
    mm=cv2.GaussianBlur(m.astype(np.float32),(0,0),1.5)[...,None]
    return (f*(1-mm)+g*mm).astype(np.uint8)
bg=fillsky(a)
def toDots(a,k=56,pal=None):
    s=.65; a=a[:, 72:72+int(480/s)+1]
    a=cv2.resize(a,(480,246),interpolation=cv2.INTER_AREA)
    top=cv2.GaussianBlur(np.repeat(a[1:7].mean(0,keepdims=True),14,0),(0,0),14).astype(np.uint8); bot=a[-11:-1][::-1]
    a=np.vstack([top,a,(bot*.8).astype(np.uint8)])
    bl=cv2.GaussianBlur(a,(0,0),1.0); a=np.clip(a.astype(float)*1.5-bl*.5,0,255)
    lab=cv2.cvtColor(a.astype(np.uint8),cv2.COLOR_BGR2LAB).astype(np.float32).reshape(-1,3)
    if pal is None:
        _,l,pal=cv2.kmeans(lab,k,None,(3,40,.5),2,cv2.KMEANS_PP_CENTERS)
    d=((lab[:,None]-pal[None])**2).sum(2); o=pal[d.argmin(1)].reshape(270,480,3)
    return cv2.cvtColor(np.clip(o,0,255).astype(np.uint8),cv2.COLOR_LAB2BGR),pal
cv2.setRNGSeed(3)
t,p=toDots(a); b,_=toDots(bg,pal=p)
import os; os.makedirs('../src/img',exist_ok=True)
from PIL import Image
for n,i in(('title',t),('hotel',b)):
    P=Image.fromarray(i[...,::-1]).quantize(64,dither=0); P.save(f'../src/img/{n}.png',optimize=True); print(os.path.getsize(f'../src/img/{n}.png'))
cv2.imwrite('tt.png',cv2.resize(np.vstack([t,b]),None,fx=3,fy=3,interpolation=0))
