# 原画の輪郭の左右の幅に、体とはねの超楕円体を合わせる
import numpy as np
from scipy.optimize import least_squares
M=np.load('fit/mask.npy'); D=7.82; CY=1.015; F=470.5/np.tan(np.radians(9)); CX=836
rows=np.array([150,180,220,260,300,350,400,440,480,520,560,600,640,680,720,750,780,800,820])
def ref_half():
    out=[]
    for y in rows:
        xs=np.where(M[y,300:1400])[0]+300
        out.append(((CX-xs.min())+(xs.max()-CX))/2)
    return np.array(out,float)
T=ref_half()
def surf(c,r,rb,p,rot=(0,0,0),taper=0,nt=160,nh=200):
    t=np.linspace(-np.pi/2,np.pi/2,nt)[:,None]; th=np.linspace(-np.pi,np.pi,nh)[None,:]
    st,ct=np.sin(t),np.cos(t); up=st>=0
    b=np.where(up,r[1],rb); pp=np.where(up,p[0],p[1])
    h=np.abs(ct)**(2/pp); y=b*np.sign(st)*np.abs(st)**(2/pp); k=1-taper*y/r[1]
    X=r[0]*h*k*np.sin(th); Z=r[2]*h*k*np.cos(th); Y=np.broadcast_to(y,X.shape)
    P=np.stack([X,Y,Z],-1).reshape(-1,3)
    a,b_,cc=rot
    Rx=np.array([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]])
    Ry=np.array([[np.cos(b_),0,np.sin(b_)],[0,1,0],[-np.sin(b_),0,np.cos(b_)]])
    Rz=np.array([[np.cos(cc),-np.sin(cc),0],[np.sin(cc),np.cos(cc),0],[0,0,1]])
    return P@(Ry@Rz@Rx).T+np.array(c)
def half(P):
    d=D-P[:,2]; sx=np.abs(P[:,0])*F/d; sy=470.5-(P[:,1]-CY)*F/d
    iy=np.round(sy).astype(int); w=np.zeros(941)
    m=(iy>=0)&(iy<941); np.maximum.at(w,iy[m],sx[m])
    out=[]
    for y in rows: out.append(w[max(0,y-4):y+5].max())
    return np.array(out)
def model(q):
    rx,ry,cy,p0,p1,rb,wx,wy,wr,wh,wrot,fur=q
    b=surf([0,cy,0],[rx,ry,1.05],rb,[p0,p1])
    w=surf([wx,wy,.30],[.15,wh,wr],wh,[2.1,2.1],(-.05,.12,wrot),.30,90,120)
    return half(np.concatenate([b,w]))+fur*F/D
q0=np.array([1.15,1.19,.726,2.1,2.55,.77,1.072,.875,.29,.31,.58,.045])
def res(q):
    r=model(q)-T
    # 頭のてっぺん（row150）の高さと底を保つ
    top=(470.5-((q[2]+q[1])-CY)*F/D)-(120+17)
    bot=(470.5-((q[2]-q[5])-CY)*F/D)-(862)
    reg=(q-q0)*np.array([5,5,30,10,8,20,10,10,20,20,10,1500])
    return np.concatenate([r,[top*1.0,bot*1.0],reg])
sol=least_squares(res,q0,diff_step=1e-3,loss='soft_l1',f_scale=6)
q=sol.x
print(dict(zip('rx ry cy p0 p1 rb wx wy wr wh wrot fur'.split(),q.round(3))))
print('ref ',T.round()); print('fit ',model(q).round()); print('old ',model(q0).round())
