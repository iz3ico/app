import json,glob,os,shutil,numpy as np
from PIL import Image
R='/home/claude/re/raw'; O='/home/claude/re/dist/a'
def find(p): return glob.glob(f'{R}/*/{p}')[0]
def save(src,name,size=1024,q=82):
    im=Image.open(src).convert('RGB')
    if im.width!=size: im=im.resize((size,size),Image.LANCZOS)
    im.save(f'{O}/{name}.webp',quality=q,method=4)
for tag,pre,s in [('bark','Bark014_1K-JPG',1024),('brick','Bricks087_1K-JPG',1024),('rock','Rock063_1K-JPG',1024),('ground','Ground086_1K-JPG',1024)]:
    save(find(pre+'_Color.jpg'),tag+'_c',s); save(find(pre+'_NormalGL.jpg'),tag+'_n',s,85)
    save(find(pre+'_Roughness.jpg'),tag+'_r',512,75)
for tag,d,n in [('fern','fern_02','fern_02'),('mrock','rock_moss_set_01','rock_moss_set_01'),('tuft','grass_medium_02','grass_medium_02')]:
    save(find(f'textures/{d}_diff_1k.jpg'),tag+'_c',1024); save(find(f'textures/{d}_nor_gl_1k.jpg'),tag+'_n',512)
CT={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def load(g):
    j=json.load(open(g)); b=open(os.path.join(os.path.dirname(g),j['buffers'][0]['uri']),'rb').read()
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; dt=CT[a['componentType']]; n=NC[a['type']]
        off=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',0) or n*dt().itemsize
        raw=np.frombuffer(b,np.uint8,count=st*(a['count']-1)+n*dt().itemsize,offset=off)
        idx=np.arange(a['count'])[:,None]*st+np.arange(n*dt().itemsize)[None,:]
        return raw[idx].copy().view(dt).reshape(a['count'],n)
    out=[]
    for m in j['meshes']:
        P,N,U,I=[],[],[],[];base=0
        for p in m['primitives']:
            pos=acc(p['attributes']['POSITION']).astype(np.float32); P.append(pos)
            N.append(acc(p['attributes']['NORMAL'])); U.append(acc(p['attributes']['TEXCOORD_0']))
            I.append(acc(p['indices']).astype(np.uint32).ravel()+base); base+=len(pos)
        out.append([np.vstack(P),np.vstack(N),np.vstack(U),np.concatenate(I)])
    return out
def cluster(m,cell):
    P,N,U,I=m
    key=np.floor(np.hstack([P/cell,U*14,N*1.2])).astype(np.int64)
    _,inv,cnt=np.unique(key,axis=0,return_inverse=True,return_counts=True); inv=inv.ravel()
    def avg(a):
        o=np.zeros((len(cnt),a.shape[1]));np.add.at(o,inv,a);return (o/cnt[:,None]).astype(np.float32)
    nn=avg(N);nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9
    T=inv[I].reshape(-1,3);T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
    return [avg(P),nn.astype(np.float32),avg(U),T.ravel().astype(np.uint32)]
blob=bytearray(); meta={}
def add(name,m):
    P,N,U,I=m
    c=(P.min(0)+P.max(0))/2; P=P-[c[0],P[:,1].min(),c[2]]
    size=(P.max(0)-P.min(0)).tolist()
    e={'n':len(P),'ni':len(I),'size':size,'off':len(blob)}
    for a in (P.astype(np.float32),N.astype(np.float32),U.astype(np.float32),I.astype(np.uint32)): blob.extend(a.tobytes())
    meta.setdefault(name,[]).append(e)
    print(name,len(I)//3,[round(s,2) for s in size])
for m in load(find('fern_02_1k.gltf')): add('fern',m)
for m in load(find('grass_medium_02_1k.gltf')): add('tuft',m)
for m in load(find('rock_moss_set_01_1k.gltf')):
    s=(m[0].max(0)-m[0].min(0)).max()
    add('rockhi',cluster(m,s/44)); add('rocklo',cluster(m,s/13))
open(f'{O}/models.bin','wb').write(blob); json.dump(meta,open(f'{O}/models.json','w'))
S='/home/claude/app/infiniteearth/assets'
for f in ['music/forest.mp3','music/kingdom.mp3','snd/birds.mp3','snd/river.mp3','snd/wind.mp3','snd/night.mp3','snd/step_grass_1.mp3','snd/step_grass_2.mp3','snd/step_dirt_1.mp3','snd/step_dirt_2.mp3']:
    shutil.copy(f'{S}/{f}',f'{O}/{os.path.basename(f)}')
