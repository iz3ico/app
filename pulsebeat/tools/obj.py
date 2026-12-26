import numpy as np, json
import os
MH=os.environ.get('MH_DATA','makehuman/data')  # MakeHuman（CC0）の data フォルダ
def load_obj():
    V=[];VT=[];F=[];g=None
    for l in open(MH+'/3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': VT.append([float(x) for x in p[1:3]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f':
            F.append((g,[(int(a.split('/')[0])-1,int(a.split('/')[1])-1) for a in p[1:]]))
    return np.array(V),np.array(VT),F
def target(path):
    idx=[];d=[]
    for l in open(path):
        p=l.split()
        if len(p)==4 and not l.startswith('#'): idx.append(int(p[0]));d.append([float(x) for x in p[1:]])
    return np.array(idx,int),np.array(d,float).reshape(-1,3)
