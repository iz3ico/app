# MakeHuman(CC0)の基本メッシュから登場人物を作る。出力: a/people.bin + a/people.json + a/skin_*.jpg
import sys, json, struct, numpy as np, cv2
sys.path.insert(0, __file__.rsplit('/', 1)[0] or '.')
from obj import *
OUT = sys.argv[1]
V0, VT, F = load_obj()
T = MH + '/targets/'
KEEP = {'body': 0, 'helper-upper-teeth': 1, 'helper-lower-teeth': 1, 'helper-tongue': 2}
skel = json.load(open(MH + '/rigs/default.mhskel'))
W = json.load(open(MH + '/rigs/default_weights.mhw'))['weights']
bones = skel['bones']; joints = skel['joints']

# ---- 骨を減らす ----
keep = ['root', 'spine05', 'spine03', 'spine01', 'neck01', 'head', 'jaw']
for s in 'LR':
    keep += [f'{b}.{s}' for b in ['clavicle', 'upperarm01', 'lowerarm01', 'wrist', 'upperleg01', 'lowerleg01', 'foot']]
    keep += [f'finger{a}-{b}.{s}' for a in range(1, 6) for b in range(1, 4)]
alias = {}
for s in 'LR':
    alias.update({f'upperarm02.{s}': f'upperarm01.{s}', f'lowerarm02.{s}': f'lowerarm01.{s}', f'upperleg02.{s}': f'upperleg01.{s}',
                  f'lowerleg02.{s}': f'lowerleg01.{s}', f'shoulder01.{s}': f'clavicle.{s}'})
def resolve(n):
    while True:
        if n in keep: return keep.index(n)
        if n in alias: n = alias[n]; continue
        n = bones[n]['parent'] or 'root'
parent = []
for n in keep:
    p = bones[n]['parent']
    parent.append(-1 if p is None else resolve(p))
NB = len(keep)
wt = np.zeros((len(V0), NB), np.float32)
for bn, lst in W.items():
    b = resolve(bn)
    for i, w in lst: wt[i, b] += w
order = np.argsort(-wt, axis=1)[:, :4]
ww = np.take_along_axis(wt, order, 1)
ww[ww.sum(1) == 0, 0] = 1
ww /= ww.sum(1, keepdims=True)

# ---- 頂点の展開（位置番号, UV番号） ----
pairs = {}; tris = [[], [], []]
def vid(k):
    if k not in pairs: pairs[k] = len(pairs)
    return pairs[k]
ptris = []
for g, f in F:
    if g not in KEEP: continue
    ids = [vid(k) for k in f]
    for a in range(1, len(f) - 1):
        tris[KEEP[g]] += [ids[0], ids[a], ids[a + 1]]
        ptris.append((f[0][0], f[a][0], f[a + 1][0]))
keys = list(pairs)
pi = np.array([k[0] for k in keys]); ti = np.array([k[1] for k in keys])
ptris = np.array(ptris)
NV = len(keys)

def apply(spec):
    V = V0.copy()
    for path, w in spec:
        i, d = target(T + path + '.target'); V[i] += d * w
    return V

def macro(g, age, muscle='averagemuscle', weight='averageweight', old=0.0):
    out = []
    for a, k in (('young', 1 - old), ('old', old)):
        if k <= 0: continue
        out += [(f'macrodetails/asian-{g}-{a}', k), (f'macrodetails/universal-{g}-{a}-{muscle}-{weight}', k)]
    return out

CHARS = {
  'haru':   macro('male', 0),
  'mizuno': macro('female', 0, old=0.18) + [('head/head-oval', .6), ('nose/nose-scale-horiz-decr', .2) ] ,
  'kuroda': macro('male', 0, 'maxmuscle', old=0.45) + [('head/head-square', .6), ('chin/chin-width-incr', .4), ('neck/neck-scale-horiz-incr', 0)],
  'arai':   macro('male', 0, weight='minweight') + [('head/head-invertedtriangular', .45), ('head/head-scale-vert-incr', .2)],
  'shiraishi': macro('female', 0) + [('head/head-round', .5)],
  'todo':   macro('male', 0, old=0.6) + [('head/head-rectangular', .55)],
  'nurse':  macro('female', 0, weight='maxweight', old=0.1) + [('head/head-round', .25)],
  'gran':   macro('female', 0, weight='maxweight', old=0.9) + [('head/head-fat-incr', .3)],
  'taka':   macro('male', 0, weight='maxweight', old=0.3) + [('head/head-fat-incr', .25)],
  'yui':    macro('female', 0, weight='minweight') + [('head/head-diamond', .35)],
}
import os
CHARS = {k: [(p, w) for p, w in v if w and os.path.exists(T + p + '.target')] for k, v in CHARS.items()}
for k, v in CHARS.items():
    if not v: raise SystemExit('no targets ' + k)

# ---- 髪の生え際 ----
def hairmask(P):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    th = np.degrees(np.arctan2(np.abs(x), z - 0.55))
    h = np.interp(th, [0, 30, 48, 62, 72, 80, 95, 108, 135, 180], [7.93, 7.95, 7.78, 7.55, 7.12, 7.45, 7.46, 7.12, 6.72, 6.62])
    return np.clip((y - h) * 2.2, -1, 1)
base_hair = hairmask(V0)

blob = bytearray(); meta = {'bones': keep, 'parent': parent, 'nv': NV, 'chars': {}, 'scale': 1 / 8000}
def put(a):
    while len(blob) % 4: blob.append(0)
    off = len(blob); blob.extend(a.tobytes()); return [off, int(a.size)]
meta['uv'] = put((VT[ti] * 65535).round().astype(np.uint16))
meta['tri'] = [put(np.array(t, np.uint16)) for t in tris]
meta['si'] = put(order[pi].astype(np.uint8))
meta['sw'] = put((ww[pi] * 255).round().astype(np.uint8))
dom = order[pi, 0]
meta['dom'] = put(dom.astype(np.uint8))
meta['hair'] = put((base_hair[pi] * 127).astype(np.int8))

def normals(P):
    a, b, c = P[ptris[:, 0]], P[ptris[:, 1]], P[ptris[:, 2]]
    n = np.cross(b - a, c - a); N = np.zeros_like(P)
    for j in range(3): np.add.at(N, ptris[:, j], n)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    return N

def jpos(V, name): return V[joints[name]].mean(0)
for cname, spec in CHARS.items():
    V = apply(spec)
    ground = jpos(V, bones['foot.L']['head'])  # 足首
    body = V[pi[dom < NB]]
    floor = V[np.unique(ptris[:len(tris[0]) // 3])][:, 1].min()
    P = (V - [0, floor, 0]) * 0.1
    N = normals(P)
    heads = np.array([(jpos(V, bones[b]['head']) - [0, floor, 0]) * 0.1 for b in keep])
    tails = np.array([(jpos(V, bones[b]['tail']) - [0, floor, 0]) * 0.1 for b in keep])
    eyes = [((jpos(V, 'joint-%s-eye' % s if ('joint-%s-eye' % s) in joints else bones['eye.' + s.upper()]['head']) - [0, floor, 0]) * 0.1).tolist() for s in 'lr']
    hc = (V - [0, floor, 0]) * 0.1
    meta['chars'][cname] = {
        'pos': put((P[pi] * 8000).round().astype(np.int16)),
        'nrm': put((N[pi] * 127).round().astype(np.int8)),
        'heads': heads.round(5).tolist(), 'tails': tails.round(5).tolist(), 'eyes': eyes,
        'height': float(P[np.unique(ptris)][:, 1].max()),
    }

# ---- 表情 ----
EX = 'expression/units/asian/'
def both(n): return [(EX + n.replace('#', 'left'), 1), (EX + n.replace('#', 'right'), 1)]
MORPHS = {
  'talk': [(EX + 'mouth-open', .55)],
  'smile': [(EX + 'mouth-corner-puller', .8), (EX + 'mouth-elevation', .15)],
  'sad': [(EX + 'mouth-depression', .7)] + [(p, .7) for p, _ in both('eyebrows-#-inner-up')],
  'serious': [(EX + 'mouth-compression', .5)] + [(p, .65) for p, _ in both('eyebrows-#-down')],
  'surprise': [(p, .9) for p, _ in both('eyebrows-#-up')] + [(p, .5) for p, _ in both('eye-#-opened-up')] + [(EX + 'mouth-open', .2)],
  'blink': both('eye-#-closure'),
}
meta['morphs'] = {}
for m, spec in MORPHS.items():
    D = np.zeros_like(V0)
    for path, w in spec:
        i, d = target(T + path + '.target'); D[i] += d * w
    D = D[pi] * 0.1
    idx = np.where(np.abs(D).max(1) > 0.00008)[0]
    meta['morphs'][m] = {'i': put(idx.astype(np.uint16)), 'd': put((D[idx] * 20000).round().astype(np.int16))}
open(OUT + '/people.bin', 'wb').write(blob)
json.dump(meta, open(OUT + '/people.json', 'w'), separators=(',', ':'))
print('verts', NV, 'bytes', len(blob))

# ---- 肌のテクスチャ ----
S = 1536
posmap = np.zeros((S, S, 3), np.float32); mask = np.zeros((S, S), np.uint8)
uvt = []
for g, f in F:
    if g != 'body': continue
    for a in range(1, len(f) - 1): uvt.append((f[0], f[a], f[a + 1]))
for t in uvt:
    uv = np.array([[VT[k[1]][0] * S, (1 - VT[k[1]][1]) * S] for k in t]); p = np.array([V0[k[0]] for k in t])
    x0, y0 = np.floor(uv.min(0)).astype(int) - 1; x1, y1 = np.ceil(uv.max(0)).astype(int) + 1
    x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, S - 1), min(y1, S - 1)
    if x1 <= x0 or y1 <= y0: continue
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
    d = (uv[1, 1] - uv[2, 1]) * (uv[0, 0] - uv[2, 0]) + (uv[2, 0] - uv[1, 0]) * (uv[0, 1] - uv[2, 1])
    if abs(d) < 1e-9: continue
    l0 = ((uv[1, 1] - uv[2, 1]) * (gx - uv[2, 0]) + (uv[2, 0] - uv[1, 0]) * (gy - uv[2, 1])) / d
    l1 = ((uv[2, 1] - uv[0, 1]) * (gx - uv[2, 0]) + (uv[0, 0] - uv[2, 0]) * (gy - uv[2, 1])) / d
    l2 = 1 - l0 - l1
    ins = (l0 >= -.04) & (l1 >= -.04) & (l2 >= -.04)
    ys, xs = np.where(ins); 
    q = l0[ins, None] * p[0] + l1[ins, None] * p[1] + l2[ins, None] * p[2]
    posmap[ys + y0, xs + x0] = q; mask[ys + y0, xs + x0] = 255

rng = np.random.default_rng(7)
def noise3(P, freq, seed=0):
    r = np.random.default_rng(seed).random((64, 64, 64)).astype(np.float32)
    q = P * freq; i = np.floor(q).astype(np.int32); f = q - i; f = f * f * (3 - 2 * f)
    out = np.zeros(P.shape[:2], np.float32)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                out += w * r[(i[..., 0] + dx) & 63, (i[..., 1] + dy) & 63, (i[..., 2] + dz) & 63]
    return out
X, Y, Z = posmap[..., 0], posmap[..., 1], posmap[..., 2]
AX = np.abs(X)
front = (Z > 0.75) & (mask > 0) & (Y > 5.9)
def blob2(cx, cy, rx, ry): return np.clip(1 - np.sqrt(((AX - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2), 0, 1) * front
def poly_mask(pts, feather):
    # 正面投影の多角形（顔の座標系）
    sc = 300
    cnv = np.zeros((int(3 * sc), int(2 * sc)), np.uint8)
    q = np.array([[(x + 1) * sc, (8.3 - y) * sc] for x, y in pts], np.int32)
    cv2.fillPoly(cnv, [q], 255, cv2.LINE_AA)
    cnv = cv2.GaussianBlur(cnv, (0, 0), feather * sc)
    u = np.clip((X + 1) * sc, 0, 2 * sc - 1).astype(np.float32); v = np.clip((8.3 - Y) * sc, 0, 3 * sc - 1).astype(np.float32)
    return cv2.remap(cnv, u, v, cv2.INTER_LINEAR).astype(np.float32) / 255 * front
def line_mask(pts, width, feather):
    sc = 300
    cnv = np.zeros((int(3 * sc), int(2 * sc)), np.uint8)
    for side in (1, -1):
        q = [[(side * x + 1) * sc, (8.3 - y) * sc] for x, y in pts]
        for k in range(len(q) - 1):
            w = width[k] if isinstance(width, list) else width
            cv2.line(cnv, tuple(map(int, q[k])), tuple(map(int, q[k + 1])), 255, max(1, int(w * sc)), cv2.LINE_AA)
    cnv = cv2.GaussianBlur(cnv, (0, 0), feather * sc)
    u = np.clip((X + 1) * sc, 0, 2 * sc - 1).astype(np.float32); v = np.clip((8.3 - Y) * sc, 0, 3 * sc - 1).astype(np.float32)
    return cv2.remap(cnv, u, v, cv2.INTER_LINEAR).astype(np.float32) / 255 * front

def paint(kind):
    base = np.array({'m': [186, 138, 112], 'f': [204, 158, 134], 'o': [180, 135, 112]}[kind], np.float32)
    img = np.ones((S, S, 3), np.float32) * base
    n1 = noise3(posmap, 5, 1) - .5; n2 = noise3(posmap, 17, 2) - .5; n3 = noise3(posmap, 55, 3) - .5
    img += (n1 * 16 + n2 * 9 + n3 * 9)[..., None] * np.array([1, .9, .85])
    def mix(m, col, k):
        a = np.clip(m * k, 0, 1)[..., None]; img[:] = img * (1 - a) + np.array(col, np.float32) * a
    mix(blob2(.45, 6.95, .34, .26), [196, 110, 100], .35 if kind == 'f' else .22)   # ほお
    mix(blob2(0, 6.92, .16, .14), [192, 112, 98], .3)                              # 鼻先
    mix(blob2(.33, 7.22, .26, .13), [150, 100, 92], .18)                           # 目のくま
    mix(((AX > .66) & (Y > 6.7) & (Y < 7.45) & (Z > -0.1) & (Z < .8) & (mask > 0)).astype(np.float32), [196, 108, 98], .25)  # 耳
    if kind == 'm':
        st = np.clip((6.82 - Y) * 5, 0, 1) * np.clip((Y - 6.05) * 6, 0, 1) * ((Z > .55) & (mask > 0))
        mix(st * (noise3(posmap, 90, 9) > .5), [86, 78, 76], .32)
        mix(st, [128, 112, 108], .14)
    lip = [(-.27, 6.612), (-.16, 6.675), (-.055, 6.722), (0, 6.702), (.055, 6.722), (.16, 6.675), (.27, 6.612), (.17, 6.535), (.08, 6.487), (0, 6.478), (-.08, 6.487), (-.17, 6.535)]
    lm = poly_mask(lip, .012)
    mix(lm, {'m': [158, 92, 86], 'f': [176, 76, 82], 'o': [156, 96, 92]}[kind], {'m': .62, 'f': .85, 'o': .55}[kind])
    mix(line_mask([(0, 6.608), (.12, 6.602), (.265, 6.612)], .012, .004), [96, 48, 46], .7)
    # まゆ
    brow = [(.12, 7.455), (.23, 7.50), (.38, 7.525), (.50, 7.505), (.575, 7.455)]
    bw = [.052, .050, .040, .026] if kind == 'm' else [.034, .032, .027, .018]
    hairs = .55 + .9 * noise3(posmap * np.array([1, 3.2, 1], np.float32), 38, 11)
    mix(line_mask(brow, bw, .010) * hairs, [58, 40, 32] if kind != 'o' else [120, 108, 100], .80 if kind != 'o' else .55)
    # まぶたの線
    mix(line_mask([(.175, 7.268), (.235, 7.318), (.31, 7.342), (.40, 7.325), (.475, 7.272)], .018, .006), [48, 28, 26], .8 if kind == 'f' else .6)
    mix(line_mask([(.19, 7.375), (.31, 7.405), (.45, 7.37)], .012, .008), [120, 80, 68], .35)
    if kind == 'o':
        for k, yy in enumerate((7.62, 7.70, 7.78)):
            mix(line_mask([(0, yy + .004 * k), (.2, yy + .012), (.42, yy - .008)], .010, .008), [128, 88, 76], .3)
        mix(line_mask([(.20, 6.90), (.30, 6.74), (.34, 6.55)], .018, .016), [130, 88, 76], .38)
        mix(line_mask([(.52, 7.27), (.62, 7.30)], .008, .006), [128, 88, 76], .3)
        mix((noise3(posmap, 26, 21) > .80).astype(np.float32), [140, 98, 70], .18)
    # 爪と指の赤み
    mix(((AX > 4.4) & (mask > 0)).astype(np.float32), [190, 116, 100], .22)
    img = np.clip(img, 0, 255).astype(np.uint8)
    inv = (mask == 0).astype(np.uint8) * 255
    img = cv2.inpaint(img, cv2.erode(inv, np.ones((1, 1), np.uint8)), 2, cv2.INPAINT_NS) if False else img
    for _ in range(6):
        d = cv2.dilate(img * (mask > 0)[..., None].astype(np.uint8), np.ones((3, 3), np.uint8))
        img = np.where((mask > 0)[..., None], img, d) if _ == 0 else np.where((grown > 0)[..., None], img, cv2.dilate(img * (grown > 0)[..., None].astype(np.uint8), np.ones((3, 3), np.uint8)))
        grown = cv2.dilate((mask if _ == 0 else grown), np.ones((3, 3), np.uint8))
    cv2.imwrite(f'{OUT}/skin_{kind}.jpg', cv2.cvtColor(img, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 90])
for k in 'mfo': paint(k)
