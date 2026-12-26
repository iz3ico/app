import cairocffi as cairo, numpy as np, cv2, math, random

def surf(W,H): s=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); return s,cairo.Context(s)
def arr(s): s.flush(); return np.frombuffer(s.get_data(),np.uint8).reshape(s.get_height(),s.get_stride()//4,4).copy()
def over(base,layer,blur=0,op=1.0):
    if blur: layer=cv2.GaussianBlur(layer,(0,0),blur)
    a=layer[...,3:4].astype(np.float32)/255*op
    return base*(1-a)+layer[...,:3].astype(np.float32)*op   # premultiplied BGR
def rgb(c,h,a=1.0): c.set_source_rgba(int(h[0:2],16)/255,int(h[2:4],16)/255,int(h[4:6],16)/255,a)

def petal(c,r):
    c.move_to(0,0); c.curve_to(r*.75,-r*.3,r*.68,-r*1.05,r*.16,-r); c.line_to(0,-r*.82); c.line_to(-r*.16,-r)
    c.curve_to(-r*.68,-r*1.05,-r*.75,-r*.3,0,0); c.close_path()
def flower(c,x,y,r,col,a=1.0,detail=True):
    c.save(); c.translate(x,y); c.rotate(random.random()*6.28); c.scale(1,random.uniform(.72,1.0))
    for i in range(5):
        c.save(); c.rotate(i*6.2832/5); petal(c,r)
        g=cairo.RadialGradient(0,0,0,0,0,r)
        g.add_color_stop_rgba(0,.93,.50,.64,a); g.add_color_stop_rgba(.55,*[v/255 for v in col],a); g.add_color_stop_rgba(1,1,.96,.97,a)
        c.set_source(g); c.fill(); c.restore()
    if detail:
        rgb(c,'c4466f',a); c.arc(0,0,r*.11,0,6.29); c.fill()
        for i in range(9):
            t=i*.7+random.random(); d=r*random.uniform(.25,.5)
            c.set_line_width(max(.6,r*.025)); rgb(c,'d8668a',a*.8); c.move_to(0,0); c.line_to(math.cos(t)*d,math.sin(t)*d); c.stroke()
            rgb(c,'f3c558',a); c.arc(math.cos(t)*d,math.sin(t)*d,r*.045,0,6.29); c.fill()
    c.restore()
PINK=[(255,205,221),(255,218,231),(250,186,208),(255,232,240)]
def cluster(c,x,y,rad,n,r,a=1.0,detail=False):
    for _ in range(n):
        t=random.random()*6.28; d=rad*math.sqrt(random.random())
        flower(c,x+math.cos(t)*d,y+math.sin(t)*d*.7,r*random.uniform(.7,1.2),random.choice(PINK),a,detail)

def branch(c,fl,x,y,ang,length,w,depth,scale):
    px,py=x,y; a=ang
    for i in range(4):
        a+=random.uniform(-.22,.22); nx=px+math.cos(a)*length/4; ny=py+math.sin(a)*length/4
        rgb(c,'6b4450',.95); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_width(max(1.2,w*(1-i*.14))); c.move_to(px,py); c.line_to(nx,ny); c.stroke()
        if random.random()<.85: fl.append((nx,ny))
        if depth>0 and i in(1,2): branch(c,fl,nx,ny,a+random.choice([-1,1])*random.uniform(.5,1.0),length*.55,w*.5,depth-1,scale)
        px,py=nx,ny
    fl.append((px,py))

def scene(W,H,seed=7):
    random.seed(seed); S=min(W,H)/720
    # 空
    ys=np.array([0,.42,.70,1.0])*H
    cols=np.array([(184,214,246),(232,226,246),(253,232,238),(252,234,224)],np.float32)[:,::-1]
    base=np.stack([np.interp(np.arange(H),ys,cols[:,k]) for k in range(3)],1)[:,None,:].repeat(W,1).astype(np.float32)
    # 雲
    s,c=surf(W,H)
    for _ in range(26):
        x=random.random()*W; y=random.random()*H*.4
        for _ in range(7):
            rgb(c,'ffffff',.22); c.arc(x+random.uniform(-90,90)*S,y+random.uniform(-14,14)*S,random.uniform(22,52)*S,0,6.29); c.fill()
    base=over(base,arr(s),14*S)
    # 校舎（ぼかした遠景）
    s,c=surf(W,H); hz=H*(.74 if W>H else .66); cx=W/2
    u=min(W/1280,1.0) if W>H else .72
    def box(x,y,w,h,col,a=1): rgb(c,col,a); c.rectangle(x,y,w,h); c.fill()
    def wing(x,w,h):
        box(x,hz-h,w,h,'fbeee6'); box(x-6,hz-h-14*u,w+12,16*u,'d9a2a8')
        for row in range(3):
            for k in range(int(w//(58*u))):
                wx=x+16*u+k*58*u; wy=hz-h+22*u+row*(h/3.3)
                box(wx-3,wy-3,34*u+6,h/5+6,'ffffff'); box(wx,wy,34*u,h/5,'b9d3ee'); box(wx+16*u,wy,2,h/5,'ffffff')
    wing(cx-590*u,400*u,230*u); wing(cx+190*u,400*u,230*u); wing(cx-190*u,380*u,295*u)
    box(cx-70*u,hz-420*u,140*u,130*u,'fdf3ec')
    rgb(c,'cf8f9c'); c.move_to(cx-90*u,hz-420*u); c.line_to(cx,hz-500*u); c.line_to(cx+90*u,hz-420*u); c.fill()
    rgb(c,'ffffff'); c.arc(cx,hz-362*u,38*u,0,6.29); c.fill(); rgb(c,'c9a45c'); c.set_line_width(5*u); c.arc(cx,hz-362*u,38*u,0,6.29); c.stroke()
    c.move_to(cx,hz-390*u); c.line_to(cx,hz-362*u); c.line_to(cx+20*u,hz-354*u); c.stroke()
    box(cx-38*u,hz-76*u,76*u,76*u,'b98a94')
    base=over(base,arr(s),3.2*S,.92)
    # 地面と並木道
    s,c=surf(W,H); box=None
    rgb(c,'f6dcd8'); c.rectangle(0,hz,W,H-hz); c.fill()
    g=cairo.LinearGradient(0,hz,0,H); g.add_color_stop_rgb(0,.99,.95,.92); g.add_color_stop_rgb(1,1,.97,.93); c.set_source(g)
    c.move_to(cx-60*u,hz); c.line_to(cx+60*u,hz); c.line_to(cx+W*.42,H); c.line_to(cx-W*.42,H); c.fill()
    for _ in range(int(900*S)):
        x=random.random()*W; y=hz+(H-hz)*random.random()**1.3; r=random.uniform(2,6)*S*(.5+(y-hz)/(H-hz))
        c.save(); c.translate(x,y); c.scale(1,.45); rgb(c,random.choice(['ffc4d8','ffd9e6','f7adc6']),.8); c.arc(0,0,r,0,6.29); c.fill(); c.restore()
    base=over(base,arr(s),1.2)
    # 中景の桜並木
    for layer,(blur,rr,a) in enumerate([(5.0,9,.95),(2.2,11,.97)]):
        s,c=surf(W,H)
        for side in (0,1):
            n=5
            for i in range(n):
                x=(-.02+i*.055+layer*.02)*W if W>H else (-.04+i*.06+layer*.03)*W
                if side: x=W-x
                y=hz-(190-i*22-layer*10)*S+random.uniform(-20,20)*S
                rgb(c,'8a6068',.8); c.set_line_width(max(3,(13-i*2)*S)); c.move_to(x,hz+30*S-i*4); c.line_to(x+random.uniform(-10,10),y); c.stroke()
                for _ in range(9):
                    cluster(c,x+random.uniform(-80,80)*S*(1-i*.12),y+random.uniform(-60,55)*S*(1-i*.12),(42-i*4)*S,16,(rr-i)*S,a)
        base=over(base,arr(s),blur*S)
    # 光
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    def glow(x,y,r,col,k):
        nonlocal base
        m=(np.exp(-(((xx-x)**2+(yy-y)**2)/(r*r)))*k)[...,None]
        base=base+(np.array(col[::-1],np.float32)-base)*m
    glow(W*.80,H*.04,520*S,(255,244,214),.85)
    glow(W*.50,H*.52,560*S,(255,250,250),.55)
    s,c=surf(W,H)
    for i in range(7):
        t=math.pi*(.55+i*.065)+random.uniform(-.02,.02); w=random.uniform(.012,.03)
        c.move_to(W*.84,-40); c.line_to(W*.84+math.cos(t-w)*2400,-40+math.sin(t-w)*2400); c.line_to(W*.84+math.cos(t+w)*2400,-40+math.sin(t+w)*2400); c.close_path()
        rgb(c,'fff6dc',.17); c.fill()
    base=over(base,arr(s),12*S)
    # 手前の枝
    def limbs(starts,blur,fr,fn):
        nonlocal base
        s,c=surf(W,H); fl=[]
        for (x,y,a,L,w) in starts: branch(c,fl,x,y,a,L*S,w*S,2,S)
        for x,y in fl:
            cluster(c,x,y,fr*1.9*S,random.randint(*fn),fr*S,1.0,True)
        base=over(base,arr(s),blur)
    if W>H:
        limbs([(-30,40,.12,330,20),(-30,190,-.35,190,11),(W+30,20,math.pi-.14,340,20),(W+30,200,math.pi+.4,180,10)],0.6,19,(2,5))
    else:
        limbs([(-30,60,.18,270,17),(W+30,30,math.pi-.2,290,17),(-30,330,-.2,140,8),(W+30,360,math.pi+.25,150,8)],0.6,18,(2,5))
    # ボケ花びら
    for blur,cnt,sz,a in [(6,14,(20,34),.8),(1.2,60,(6,13),.95)]:
        s,c=surf(W,H)
        for _ in range(cnt):
            x=random.random()*W; y=random.random()*H
            if blur>3 and W*.14<x<W*.86: x=random.choice([random.uniform(0,W*.12),random.uniform(W*.88,W)])
            c.save(); c.translate(x,y); c.rotate(random.random()*6.28); c.scale(1,random.uniform(.45,1)); petal(c,random.uniform(*sz)*S); rgb(c,random.choice(['ffc1d6','ffd6e4','f8a9c3']),a); c.fill(); c.restore()
        base=over(base,arr(s),blur*S)
    s,c=surf(W,H)
    for _ in range(70):
        x=random.random()*W; y=random.random()*H; r=random.uniform(3,16)*S
        rgb(c,random.choice(['ffffff','fff0c8','ffe0ec']),random.uniform(.15,.5)); c.arc(x,y,r,0,6.29); c.fill()
    base=over(base,arr(s),2.5*S)
    return np.clip(base,0,255).astype(np.uint8)

if __name__ == '__main__':
    import pathlib
    out=str(pathlib.Path(__file__).resolve().parent)+'/'
    cv2.imwrite(out+'bg_wide.webp',scene(1560,720),[cv2.IMWRITE_WEBP_QUALITY,88])
    cv2.imwrite(out+'bg_tall.webp',scene(720,1560,11),[cv2.IMWRITE_WEBP_QUALITY,88])
