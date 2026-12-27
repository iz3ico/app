#!/usr/bin/env python3
# MakeHuman(CC0)の素体から、装備を着せ替えできる骨付き人物 GLB を作る。
# 使い方: python3 -I make_humans.py <makehuman/data> <出力フォルダ>
import sys, json, struct, math, os
import numpy as np

DATA, OUT = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(7)

# ---------------- 素体 ----------------
V, VT, faces, fuv, group = [], [], [], [], []
g = None
for line in open(os.path.join(DATA, '3dobjs/base.obj')):
    p = line.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f':
        faces.append([int(s.split('/')[0]) - 1 for s in p[1:]])
        fuv.append([int(s.split('/')[1]) - 1 for s in p[1:]])
        group.append(g)
V0 = np.array(V); VT = np.array(VT)
NB = 13380

def target(name, verts, w):
    for line in open(os.path.join(DATA, 'targets/macrodetails', name + '.target')):
        if line.startswith('#'): continue
        p = line.split()
        if len(p) == 4: verts[int(p[0])] += w * np.array([float(x) for x in p[1:]])

skel = json.load(open(os.path.join(DATA, 'rigs/default.mhskel')))
mhw = json.load(open(os.path.join(DATA, 'rigs/default_weights.mhw')))['weights']
bones = skel['bones']; joints = skel['joints']

MAP = [  # 出力の骨, 親, 元の骨の接頭辞
    ('hips', None, ['root', 'pelvis']),
    ('spine', 'hips', ['spine05', 'spine04']),
    ('chest', 'spine', ['spine03', 'spine02', 'spine01', 'breast']),
    ('neck', 'chest', ['neck01', 'neck02', 'neck03']),
    ('head', 'neck', ['head', 'jaw', 'eye', 'levator', 'oculi', 'orbicularis', 'oris', 'risorius', 'special', 'temporalis', 'tongue']),
]
for s in ('L', 'R'):
    MAP += [
        ('clav' + s, 'chest', ['clavicle.' + s, 'shoulder01.' + s]),
        ('uarm' + s, 'clav' + s, ['upperarm01.' + s, 'upperarm02.' + s]),
        ('larm' + s, 'uarm' + s, ['lowerarm01.' + s, 'lowerarm02.' + s]),
        ('hand' + s, 'larm' + s, ['wrist.' + s, 'metacarpal', 'finger']),
        ('thigh' + s, 'hips', ['upperleg01.' + s, 'upperleg02.' + s]),
        ('shin' + s, 'thigh' + s, ['lowerleg01.' + s, 'lowerleg02.' + s]),
        ('foot' + s, 'shin' + s, ['foot.' + s, 'toe']),
    ]
NAMES = [m[0] for m in MAP]
HEADBONE = {'hips': 'root', 'spine': 'spine05', 'chest': 'spine03', 'neck': 'neck01', 'head': 'head'}
for s in ('L', 'R'):
    HEADBONE.update({'clav' + s: 'clavicle.' + s, 'uarm' + s: 'upperarm01.' + s, 'larm' + s: 'lowerarm01.' + s,
                     'hand' + s: 'wrist.' + s, 'thigh' + s: 'upperleg01.' + s, 'shin' + s: 'lowerleg01.' + s,
                     'foot' + s: 'foot.' + s})

def which(bname):
    side = bname[-1] if bname.endswith(('.L', '.R')) else None
    base = bname[:-2] if side else bname
    for name, _, prefs in MAP:
        ns = name[-1] if name[-1] in 'LR' else None
        for p in prefs:
            if '.' in p:
                if bname == p: return name
            else:
                if base.startswith(p) and (ns is None or ns == side):
                    if p == 'head' and base != 'head': continue
                    return name
    raise KeyError(bname)

def jpos(verts, jn): return verts[joints[jn]].mean(axis=0)

# ---------------- GLB 書き出し ----------------
class GLB:
    def __init__(s): s.bin = bytearray(); s.views = []; s.acc = []
    def add(s, arr, ctype, atype, target=None, minmax=False, norm=False):
        while len(s.bin) % 4: s.bin.append(0)
        off = len(s.bin); b = arr.tobytes(); s.bin += b
        v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(b)}
        if target: v['target'] = target
        s.views.append(v)
        a = {'bufferView': len(s.views) - 1, 'componentType': ctype, 'count': len(arr), 'type': atype}
        if norm: a['normalized'] = True
        if minmax: a['min'] = arr.min(axis=0).tolist(); a['max'] = arr.max(axis=0).tolist()
        s.acc.append(a)
        return len(s.acc) - 1
    def save(s, path, js):
        js['bufferViews'] = s.views; js['accessors'] = s.acc; js['buffers'] = [{'byteLength': len(s.bin)}]
        j = json.dumps(js, separators=(',', ':')).encode()
        while len(j) % 4: j += b' '
        while len(s.bin) % 4: s.bin.append(0)
        total = 12 + 8 + len(j) + 8 + len(s.bin)
        with open(path, 'wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, total))
            f.write(struct.pack('<I4s', len(j), b'JSON')); f.write(j)
            f.write(struct.pack('<I4s', len(s.bin), b'BIN\0')); f.write(s.bin)

def smooth_normals(P, tris):
    N = np.zeros_like(P)
    fn = np.cross(P[tris[:, 1]] - P[tris[:, 0]], P[tris[:, 2]] - P[tris[:, 0]])
    for i in range(3): np.add.at(N, tris[:, i], fn)
    l = np.linalg.norm(N, axis=1); l[l == 0] = 1
    return N / l[:, None]

def build(sex):
    V = V0.copy()
    if sex == 'm':
        target('asian-male-young', V, 0.7); target('caucasian-male-young', V, 0.3)
        target('universal-male-young-averagemuscle-averageweight', V, 1.0)
        height = 1.74
    else:
        target('asian-female-young', V, 0.7); target('caucasian-female-young', V, 0.3)
        target('universal-female-young-averagemuscle-averageweight', V, 1.0)
        height = 1.63
    body_ids = np.arange(NB)
    ymin = V[body_ids, 1].min(); ymax = V[body_ids, 1].max()
    scale = height / (ymax - ymin)
    V = (V - [0, ymin, 0]) * scale
    nv = len(V)

    # 手の指を軽く曲げる(元の指の骨を使って焼き込む)
    W_src = {}
    for bn, lst in mhw.items():
        arr = np.array(lst, dtype=float)
        W_src[bn] = (arr[:, 0].astype(int), arr[:, 1])
    def rot(axis, ang):
        axis = axis / np.linalg.norm(axis); x, y, z = axis; c, s = math.cos(ang), math.sin(ang); C = 1 - c
        return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])
    def head(bn): return jpos(V, bones[bn]['head'])
    def tail(bn): return jpos(V, bones[bn]['tail'])
    Vposed = V.copy()
    for s in ('L', 'R'):
        sx = 1 if head('wrist.' + s)[0] > 0 else -1
        across = head('finger5-1.' + s) - head('finger2-1.' + s)
        along = head('finger3-1.' + s) - head('wrist.' + s)
        n = np.cross(across, along); n /= np.linalg.norm(n)
        if np.dot(n, [-sx, -1, 0]) < 0: n = -n
        for f in range(1, 6):
            angs = [0.12, 0.25, 0.2] if f == 1 else [0.45 + 0.05 * f, 0.65, 0.45]
            chain = [f'finger{f}-{k}.{s}' for k in (1, 2, 3)]
            M = []  # 累積の変換
            T = np.eye(4)
            for k, bn in enumerate(chain):
                d = tail(bn) - head(bn); ax = np.cross(d, n)
                h = head(bn)
                R = np.eye(4); R[:3, :3] = rot(ax, angs[k]); R[:3, 3] = h - R[:3, :3] @ h
                T = T @ R
                M.append(T.copy())
            for k, bn in enumerate(chain):
                if bn not in W_src: continue
                ids, w = W_src[bn]
                P = V[ids] @ M[k][:3, :3].T + M[k][:3, 3]
                Vposed[ids] += w[:, None] * (P - V[ids])
    Vrest = V
    V = Vposed

    # 重み(まとめた骨)
    W = np.zeros((nv, len(NAMES)))
    for bn, (ids, w) in W_src.items():
        np.add.at(W[:, NAMES.index(which(bn))], ids, w)
    tot = W.sum(axis=1); tot[tot == 0] = 1; W /= tot[:, None]
    dom = np.array(NAMES)[W.argmax(axis=1)]

    heads = {n: jpos(Vrest, bones[HEADBONE[n]]['head']) for n in NAMES}

    body_faces = [i for i, gr in enumerate(group) if gr == 'body']
    def tri_of(fids):
        t, u = [], []
        for i in fids:
            f, fu = faces[i], fuv[i]
            for k in range(1, len(f) - 1):
                t.append([f[0], f[k], f[k+1]]); u.append([fu[0], fu[k], fu[k+1]])
        return np.array(t), np.array(u)
    btris, buvs = tri_of(body_faces)
    BN = smooth_normals(V, btris)

    # 隣接(服をなめらかにする)
    nbr = [set() for _ in range(nv)]
    for i in body_faces:
        f = faces[i]
        for k in range(len(f)):
            a, b = f[k], f[(k+1) % len(f)]; nbr[a].add(b); nbr[b].add(a)

    eyeL = V[np.unique([v for i, gr in enumerate(group) if gr == 'helper-l-eye' for v in faces[i]])]
    eyeR = V[np.unique([v for i, gr in enumerate(group) if gr == 'helper-r-eye' for v in faces[i]])]
    eyec = (eyeL.mean(0) + eyeR.mean(0)) / 2
    neck_y = heads['neck'][1]; head_y = heads['head'][1]; waist_y = heads['spine'][1]; hip_y = heads['thighL'][1]
    ankle_y = heads['footL'][1]; knee_y = heads['shinL'][1]; wrist = {s: heads['hand' + s] for s in 'LR'}
    elbow = {s: heads['larm' + s] for s in 'LR'}; shoulder = {s: heads['uarm' + s] for s in 'LR'}

    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    isb = np.arange(nv) < NB
    arm = np.isin(dom, ['uarmL', 'uarmR', 'larmL', 'larmR'])
    hand = np.isin(dom, ['handL', 'handR'])
    leg = np.isin(dom, ['thighL', 'thighR', 'shinL', 'shinR'])
    foot = np.isin(dom, ['footL', 'footR'])
    trunk = np.isin(dom, ['hips', 'spine', 'chest', 'clavL', 'clavR'])
    neckm = dom == 'neck'; headm = dom == 'head'
    collar_y = neck_y + 0.015

    # 手首より先を「手」にする(前腕の軸で切る)
    handcut = np.zeros(nv, bool)
    for s in 'LR':
        ax = wrist[s] - elbow[s]; L = np.linalg.norm(ax); ax /= L
        t = (V - elbow[s]) @ ax
        side = x > 0 if wrist[s][0] > 0 else x < 0
        handcut |= side & (t > L - 0.025) & (arm | hand)

    shirt_v = isb & (trunk | arm | (leg & (y < waist_y + 0.1)) | (neckm & (y < collar_y))) & (y > waist_y - 0.09) & ~handcut
    shirt_v |= isb & arm & ~handcut
    pants_v = isb & (leg | trunk) & (y < waist_y + 0.015) & (y > ankle_y + 0.07)
    glove_v = isb & (handcut | hand)
    foot_v = isb & (foot | (leg & (y < ankle_y + 0.09)))
    skin_v = isb & ~(shirt_v | pants_v | foot_v)

    def face_set(mask, mode='all'):
        out = []
        for i in body_faces:
            m = [mask[v] for v in faces[i]]
            if (all(m) if mode == 'all' else any(m)): out.append(i)
        return out

    def layer(mask, offset, smooth=2, fit=None):
        fids = face_set(mask, 'any')
        ids = np.unique([v for i in fids for v in faces[i]])
        P = V.copy()
        for _ in range(smooth):
            Q = P.copy()
            for v in ids:
                if nbr[v]: Q[v] = P[v] * 0.4 + P[list(nbr[v])].mean(0) * 0.6
            P = Q
        off = offset if np.isscalar(offset) else offset
        P2 = P.copy()
        P2[ids] = P[ids] + BN[ids] * (off if np.isscalar(off) else off[ids][:, None])
        # なめらかにした分で肌の内側へ沈まないようにする
        want = np.minimum(off if np.isscalar(off) else off[ids], 0.0085)
        d = ((P2[ids] - V[ids]) * BN[ids]).sum(1)
        P2[ids] += BN[ids] * np.maximum(0, want - d)[:, None]
        if fit: fit(P2, ids)
        return P2, fids

    prims = []  # (名前, P, N, UV, JI, JW, col or None, idx)
    def emit(name, P, tris, uvt, col=None, vmap_w=None):
        key = {}; vs = []; uv = []; idx = []
        for t, u in zip(tris, uvt):
            for v, q in zip(t, u):
                k = (v, q)
                if k not in key: key[k] = len(vs); vs.append(v); uv.append(VT[q] if q >= 0 else [0, 0])
                idx.append(key[k])
        vs = np.array(vs); uv = np.array(uv, np.float32); uv[:, 1] = 1 - uv[:, 1]
        N = smooth_normals(P, tris)
        Wv = (vmap_w if vmap_w is not None else W)[vs]
        order = np.argsort(-Wv, axis=1)[:, :4]
        wsel = np.take_along_axis(Wv, order, axis=1); wsel /= np.maximum(wsel.sum(1, keepdims=True), 1e-9)
        c = col[vs] if col is not None else None
        prims.append((name, P[vs], N[vs], uv, order, wsel, c, np.array(idx)))

    def emit_faces(name, P, fids, col=None):
        t, u = tri_of(fids); emit(name, P, t, u, col)

    # --- 肌(顔の色つけ) ---
    skin_base = np.array([0.66, 0.43, 0.31])  # 線形色
    col = np.tile(skin_base, (nv, 1))
    col *= (1 + rng.normal(0, 0.018, nv))[:, None]
    lipw = np.zeros(nv)
    for bn, (ids, w) in W_src.items():
        if bn.startswith(('oris05', 'oris01', 'oris03', 'oris07', 'oris02', 'oris06')):
            np.add.at(lipw, ids, w)
    mouth = V[(lipw > 0.6) & isb]
    if len(mouth):
        mc = mouth.mean(0)
        d = np.sqrt(((V - mc) * [1.0, 2.6, 1.0]) ** 2 @ np.ones(3))
        lm = np.clip((0.028 - d) / 0.012, 0, 1) * (lipw > 0.25)
        col = col * (1 - lm[:, None]) + np.array([0.46, 0.18, 0.16]) * lm[:, None]
    for e in (eyeL.mean(0), eyeR.mean(0)):
        dx = np.abs(x - e[0]); dy = y - (e[1] + 0.024 + 0.004 * np.cos((x - e[0]) / 0.03))
        bm = np.clip(1 - (dy / 0.0075) ** 2, 0, 1) * np.clip((0.03 - dx) / 0.008, 0, 1) * (z > e[2] - 0.005)
        col = col * (1 - 0.8 * bm[:, None]) + np.array([0.06, 0.035, 0.025]) * 0.8 * bm[:, None]
        de = np.sqrt(((V - e) ** 2).sum(1))
        sh = np.clip((0.03 - de) / 0.02, 0, 1)
        col *= (1 - 0.14 * sh)[:, None]
    # 頬の赤み
    for sx in (-1, 1):
        c = np.array([sx * 0.045, eyec[1] - 0.04, eyec[2] - 0.005])
        d = np.sqrt(((V - c) ** 2).sum(1))
        a = np.clip(1 - d / 0.035, 0, 1) * 0.18
        col = col * (1 - a[:, None]) + np.array([0.6, 0.24, 0.2]) * a[:, None]
    skin_f = face_set(skin_v, 'any')
    emit_faces('skin', V, skin_f, col)

    # --- 目 ---
    for gr, nm in (('helper-l-eye', 'eyeL'), ('helper-r-eye', 'eyeR')):
        fids = [i for i, g_ in enumerate(group) if g_ == gr]
        ids = np.unique([v for i in fids for v in faces[i]])
        c = V[ids].mean(0); r = np.linalg.norm(V[ids] - c, axis=1).mean()
        # 自前の球(虹彩を色で描く)
        P, C, T = [], [], []
        seg, ring = 16, 12
        for j in range(ring + 1):
            th = math.pi * j / ring  # 0=正面
            for i in range(seg + 1):
                ph = 2 * math.pi * i / seg
                d = np.array([math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)])
                P.append(c + d * r * 0.98)
                if th < 0.19: C.append([0.008, 0.006, 0.005])
                elif th < 0.46: C.append([0.075, 0.035, 0.016])
                else: C.append([0.55, 0.52, 0.5])
        for j in range(ring):
            for i in range(seg):
                a = j * (seg + 1) + i; b = a + seg + 1
                T += [[a, b, a + 1], [a + 1, b, b + 1]]
        add_mesh(prims, 'eyes', np.array(P), np.array(T), 'head', col=np.array(C))

    # --- 服 ---
    bag = np.zeros(nv)
    bag[:] = 0.011
    bag[arm] = 0.010
    bag[hand] = 0.004
    # 肘・手首のしわ
    for s in 'LR':
        for p, amp, rad in ((elbow[s], 0.006, 0.08), (wrist[s], 0.004, 0.07)):
            d = np.linalg.norm(V - p, axis=1)
            bag += amp * np.clip(1 - d / rad, 0, 1) * (1 + np.sin(d * 180))
    P, f = layer(shirt_v, bag, 3); emit_faces('shirt', P, f)
    pbag = np.full(nv, 0.016)
    pbag[y < knee_y] = 0.02
    d = np.abs(y - knee_y); pbag += 0.006 * np.clip(1 - d / 0.09, 0, 1) * (1 + np.sin(y * 150))
    d = np.abs(y - (ankle_y + 0.1)); pbag += 0.009 * np.clip(1 - d / 0.08, 0, 1) * (1 + np.sin(y * 170))
    P, f = layer(pants_v, pbag, 4); emit_faces('pants', P, f)
    P, f = layer(glove_v, 0.0032, 0); emit_faces('gloves', P, f)
    emit_faces('hands', V + BN * 0.0006, face_set(glove_v, 'any'), col)

    # --- ブーツ(足の断面を積んで作る) ---
    for s in 'LR':
        side = (x > 0) == (heads['foot' + s][0] > 0)
        fv = V[isb & foot_v & side]
        zmin, zmax = fv[:, 2].min(), fv[:, 2].max()
        cx = heads['foot' + s][0]
        rings = []
        NZ, NA = 12, 20
        for k in range(NZ + 1):
            t = k / NZ
            zz = zmin - 0.012 + (zmax - zmin + 0.026) * t
            sl = fv[np.abs(fv[:, 2] - np.clip(zz, zmin + 0.01, zmax - 0.01)) < 0.022]
            sl = sl[sl[:, 1] < ankle_y + 0.03]
            if len(sl) < 3: sl = fv
            hw = (sl[:, 0].max() - sl[:, 0].min()) / 2 + 0.012
            mx = (sl[:, 0].max() + sl[:, 0].min()) / 2
            top = min(sl[:, 1].max(), ankle_y + 0.03) + 0.014
            endf = 1.0
            if t < 0.12: endf = 0.55 + 0.45 * (t / 0.12)
            if t > 0.84: endf = math.sqrt(max(0.06, 1 - ((t - 0.84) / 0.18) ** 2))
            ring = []
            for a in range(NA):
                an = 2 * math.pi * a / NA
                ca, sa = math.cos(an), math.sin(an)
                ex = math.copysign(abs(ca) ** 0.7, ca); ey = math.copysign(abs(sa) ** 0.7, sa)
                h = top / 2
                ring.append([mx + ex * hw * endf, max(0.0, h + ey * h * (endf ** 0.5 if sa > 0 else 1)), zz])
            rings.append(ring)
        add_loft(prims, 'boots', np.array(rings), 'foot' + s)
        # 足首の筒
        ankle = heads['foot' + s]; knee = heads['shin' + s]
        ax = knee - ankle; ax /= np.linalg.norm(ax)
        leg_pts = V[isb & side & (np.abs(y - (ankle_y + 0.08)) < 0.02) & (leg | foot)]
        c0 = leg_pts.mean(0); rx = (leg_pts[:, 0].max() - leg_pts[:, 0].min()) / 2 + 0.018; rz = (leg_pts[:, 2].max() - leg_pts[:, 2].min()) / 2 + 0.018
        rings = []
        for k, (yy, m) in enumerate([(ankle_y - 0.02, 1.02), (ankle_y + 0.04, 0.98), (ankle_y + 0.09, 1.0), (ankle_y + 0.13, 1.05), (ankle_y + 0.135, 0.94)]):
            ring = []
            for a in range(NA):
                an = -2 * math.pi * a / NA
                ring.append([c0[0] + math.cos(an) * rx * m, yy, c0[2] + math.sin(an) * rz * m])
            rings.append(ring)
        add_loft(prims, 'boots', np.array(rings), 'shin' + s, cap=False)
        add_box(prims, 'soles', [cx + (fv[:, 0].mean() - cx), 0.011, (zmin + zmax) / 2 + 0.004], [(fv[:, 0].max() - fv[:, 0].min()) / 2 + 0.012, 0.011, (zmax - zmin) / 2 + 0.012], 'foot' + s, bevel=0.3)

    # --- ベスト ---
    top_y = shoulder['L'][1] + 0.035
    armpit = shoulder['L'][1] - 0.09
    halfw = abs(shoulder['L'][0]) - 0.015
    vest_v = isb & trunk & (y > waist_y + 0.035) & (y < top_y) & ((y < armpit) | (np.abs(x) < halfw * 0.68)) & (np.abs(x) < halfw)
    vest_v &= ~((z > 0) & (y > neck_y - 0.075) & (np.abs(x) < 0.07))
    P, f = layer(vest_v, 0.027, 5); emit_faces('vest', P, f)
    vids = np.unique([v for i in f for v in faces[i]])
    def front_z(yy, xx):
        m = vids[(np.abs(P[vids, 1] - yy) < 0.035) & (np.abs(P[vids, 0] - xx) < 0.035) & (P[vids, 2] > 0)]
        if len(m) == 0: m = vids[P[vids, 2] > 0]
        return P[m, 2].max()
    def back_z(yy):
        m = vids[(np.abs(P[vids, 1] - yy) < 0.06) & (P[vids, 2] < 0)]
        return P[m, 2].min() if len(m) else -0.14
    py = waist_y + 0.115
    for px in (-0.082, 0.0, 0.082):
        zz = front_z(py, px)
        add_box(prims, 'pouches', [px, py, zz + 0.016], [0.035, 0.058, 0.022], 'spine', bevel=0.35)
        add_box(prims, 'pouches', [px, py + 0.05, zz + 0.028], [0.037, 0.014, 0.016], 'spine', bevel=0.4)
    cy = armpit - 0.005
    zz = front_z(cy, -0.055); add_box(prims, 'pouches', [-0.062, cy, zz + 0.012], [0.035, 0.045, 0.016], 'chest', bevel=0.4)
    zz = front_z(cy + 0.02, 0.06); add_box(prims, 'patch', [0.062, cy + 0.025, zz + 0.004], [0.036, 0.022, 0.004], 'chest', bevel=0.2)
    for sx in (-1, 1):
        add_box(prims, 'pouches', [sx * halfw * 0.84, waist_y + 0.1, 0.005], [0.022, 0.06, 0.045], 'spine', bevel=0.4)
    # ベルト
    belt_pts = V[isb & trunk & (np.abs(y - (waist_y - 0.035)) < 0.02)]
    bx = np.abs(belt_pts[:, 0]).max() + 0.022; zf = belt_pts[:, 2].max() + 0.022; zb = belt_pts[:, 2].min() - 0.022
    rings = []
    for yy in (waist_y - 0.06, waist_y - 0.055, waist_y - 0.015, waist_y - 0.01):
        m = 0.985 if yy in (waist_y - 0.06, waist_y - 0.01) else 1.0
        ring = []
        for a in range(40):
            an = -2 * math.pi * a / 40
            ca, sa = math.cos(an), math.sin(an)
            ring.append([math.copysign(abs(ca) ** 0.85, ca) * bx * m, yy, (zf + zb) / 2 + math.copysign(abs(sa) ** 0.85, sa) * (zf - zb) / 2 * m])
        rings.append(ring)
    add_loft(prims, 'belt', np.array(rings), 'hips', cap=False)
    add_box(prims, 'buckle', [0, waist_y - 0.035, zf + 0.004], [0.028, 0.019, 0.006], 'hips', bevel=0.3)
    # 背中のパック
    add_box(prims, 'pack', [0, (armpit + waist_y) / 2 + 0.06, back_z(armpit - 0.05) - 0.055], [0.12, 0.15, 0.06], 'chest', bevel=0.45)
    add_box(prims, 'pack', [0, (armpit + waist_y) / 2 + 0.01, back_z(armpit - 0.1) - 0.122], [0.085, 0.07, 0.018], 'chest', bevel=0.5)

    # --- 膝・肘当て ---
    for s in 'LR':
        k = heads['shin' + s]
        near = V[isb & (np.linalg.norm(V - k, axis=1) < 0.09) & (V[:, 2] > k[2])]
        zz = near[:, 2].max() + 0.026
        add_dome(prims, 'knee', [k[0], k[1] - 0.005, zz - 0.022], [0.056, 0.07, 0.035], 'shin' + s)
        e = heads['larm' + s]
        near = V[isb & (np.linalg.norm(V - e, axis=1) < 0.07)]
        add_dome(prims, 'elbow', [e[0], e[1], near[:, 2].min() - 0.004], [0.042, 0.055, 0.03], 'larm' + s, back=True)
        # チームの腕章
        a0 = shoulder[s] if False else heads['uarm' + s]; a1 = heads['larm' + s]
        ax = a1 - a0; L = np.linalg.norm(ax); ax /= L
        mid = a0 + ax * L * 0.45
        armpts = V[isb & arm & (np.abs((V - a0) @ ax - L * 0.45) < 0.025) & ((V[:, 0] > 0) == (a0[0] > 0))]
        cen = armpts.mean(0); rad = np.percentile(np.linalg.norm((armpts - cen) - np.outer((armpts - cen) @ ax, ax), axis=1), 92) + 0.016
        u = np.cross(ax, [0, 0, 1]); u /= np.linalg.norm(u); vv = np.cross(ax, u)
        rings = []
        for off, m in ((-0.035, 0.97), (-0.03, 1.02), (0.03, 1.02), (0.035, 0.97)):
            rings.append([cen + ax * off + (u * math.cos(t) + vv * math.sin(t)) * rad * m for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)])
        add_loft(prims, 'armband', np.array(rings), 'uarm' + s, cap=False)

    # --- 頭まわり ---
    hv = V[isb & headm]
    top = hv[:, 1].max(); crown = hv[hv[:, 1] > eyec[1] + 0.02]
    hx = np.abs(crown[:, 0]).max(); zmaxh = crown[:, 2].max(); zminh = crown[:, 2].min()
    hc = np.array([0, eyec[1] + 0.025, (zmaxh + zminh) / 2])
    hr = np.array([hx, top - hc[1], (zmaxh - zminh) / 2])

    # 髪(頭皮を押し出す)
    def scalp_mask(front, side, back):
        ang = np.arctan2(x, z - hc[2])  # 0=正面
        a = np.abs(ang)
        line = np.interp(a, [0, 0.6, 1.15, 1.6, 2.2, math.pi], [front, front - 0.006, side + 0.03, side, back, back])
        return isb & (headm | neckm) & (y > eyec[1] + line)
    for nm, (fr, sd, bk, off) in {'hair_short': (0.068, -0.005, -0.06, 0.008), 'hair_full': (0.06, -0.04, -0.095, 0.018)}.items():
        m = scalp_mask(fr, sd, bk)
        offs = np.full(nv, off) * (1 + rng.normal(0, 0.28, nv))
        offs += np.clip((y - (eyec[1] + 0.04)) / 0.08, 0, 1) * off * 0.7
        P, f = layer(m, offs, 0); emit_faces(nm, P, f)
    # ボブ/ポニー
    add_strand_sheet(prims, 'hair_bob', hc, hr, eyec)
    add_dome_ell(prims, 'hair_tail', [0, hc[1] - 0.035, zminh - 0.03], [0.042, 0.11, 0.045], 'head')

    # ヘルメット
    add_helmet(prims, hc + [0, 0.004, -0.004], hr * [1.0, 1.0, 1.0] + [0.024, 0.026, 0.022], eyec)
    # 帽子
    add_cap(prims, hc + [0, 0.012, -0.002], hr + [0.011, 0.01, 0.011], eyec)
    # ゴーグル
    add_goggles(prims, hc, hr, eyec, zmaxh, V[isb & headm])
    # フェイスガード
    add_mask(prims, V[isb & (headm)], eyec)
    # ネックゲイター
    nk = V[isb & (neckm | headm) & (y > neck_y - 0.0) & (y < eyec[1] - 0.085)]
    nc = V[isb & neckm].mean(0)
    rings = []
    nr = np.abs(V[isb & neckm][:, 0]).max() * 0.82
    for yy, m in ((neck_y - 0.03, 1.55), (neck_y + 0.01, 1.2), (neck_y + 0.045, 1.08), (neck_y + 0.075, 1.12), (neck_y + 0.078, 1.0)):
        rings.append([[math.cos(t) * nr * m, yy + 0.008 * math.sin(t * 7), nc[2] + 0.008 + math.sin(t) * nr * m * 1.02] for t in np.linspace(0, -2 * math.pi, 32, endpoint=False)])
    add_loft(prims, 'gaiter', np.array(rings), 'neck', cap=False)

    export(sex, prims, heads)

# ---------------- 形の部品 ----------------
def onehot(n, bone):
    W = np.zeros((n, 4)); W[:, 0] = 1
    J = np.zeros((n, 4), int); J[:, 0] = NAMES.index(bone)
    return J, W

def add_mesh(prims, name, P, tris, bone, col=None, uv=None, flip=False):
    tris = np.asarray(tris)
    if flip: tris = tris[:, ::-1]
    N = smooth_normals(P, tris)
    J, W = onehot(len(P), bone)
    if uv is None: uv = np.stack([P[:, 0] * 3 + P[:, 2] * 3, P[:, 1] * 3], 1)
    prims.append((name, P, N, uv.astype(np.float32), J, W, col, tris.reshape(-1)))

def add_loft(prims, name, rings, bone, cap=True):
    nr, na, _ = rings.shape
    P = rings.reshape(-1, 3).tolist(); T = []
    for k in range(nr - 1):
        for a in range(na):
            b = (a + 1) % na
            p, q, r, s = k*na+a, k*na+b, (k+1)*na+b, (k+1)*na+a
            T += [[p, q, r], [p, r, s]]
    if cap:
        for k, rev in ((0, True), (nr - 1, False)):
            c = len(P); P.append(rings[k].mean(0).tolist())
            for a in range(na):
                b = (a + 1) % na
                T.append([c, k*na+b, k*na+a] if rev else [c, k*na+a, k*na+b])
    P = np.array(P); T = np.array(T)
    # 外向きにそろえる
    cen = P.mean(0)
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    fc = P[T].mean(1) - cen
    if (fn * fc).sum() < 0: T = T[:, ::-1]
    add_mesh(prims, name, P, T, bone)

def add_box(prims, name, c, h, bone, bevel=0.3):
    # 角の丸い箱(超楕円体)
    c = np.array(c, float); h = np.array(h, float)
    e = max(0.18, bevel * 0.8)
    nu, nv_ = 14, 10
    P = []; T = []
    def sp(v, p): return math.copysign(abs(v) ** p, v)
    for j in range(nv_ + 1):
        th = -math.pi / 2 + math.pi * j / nv_
        for i in range(nu):
            ph = 2 * math.pi * i / nu
            P.append(c + h * np.array([sp(math.cos(th), e) * sp(math.cos(ph), e), sp(math.sin(th), e), sp(math.cos(th), e) * sp(math.sin(ph), e)]))
    for j in range(nv_):
        for i in range(nu):
            a = j*nu+i; b = j*nu+(i+1)%nu; d = a + nu; f = b + nu
            T += [[a, d, b], [b, d, f]]
    add_mesh(prims, name, np.array(P), np.array(T), bone)

def add_dome(prims, name, c, r, bone, back=False):
    c = np.array(c, float); nu, nv_ = 16, 8
    P = []; T = []
    for j in range(nv_ + 1):
        a = (math.pi / 2) * j / nv_
        for i in range(nu):
            ph = 2 * math.pi * i / nu
            d = np.array([math.sin(a) * math.cos(ph), math.sin(a) * math.sin(ph), math.cos(a)])
            if back: d[2] = -d[2]
            P.append(c + d * r)
    for j in range(nv_):
        for i in range(nu):
            a = j*nu+i; b = j*nu+(i+1)%nu; d = a+nu; f = b+nu
            T += [[a, d, b], [b, d, f]]
    add_mesh(prims, name, np.array(P), np.array(T), bone, flip=back)

def add_dome_ell(prims, name, c, r, bone):
    c = np.array(c, float); nu, nv_ = 14, 14
    P = []; T = []
    for j in range(nv_ + 1):
        th = -math.pi/2 + math.pi * j / nv_
        for i in range(nu):
            ph = 2 * math.pi * i / nu
            taper = 0.55 + 0.45 * (j / nv_)
            P.append(c + r * np.array([math.cos(th) * math.cos(ph) * taper, math.sin(th), math.cos(th) * math.sin(ph) * taper]) + [0, 0, 0.012 * math.sin(th)])
    for j in range(nv_):
        for i in range(nu):
            a = j*nu+i; b = j*nu+(i+1)%nu; d = a+nu; f = b+nu
            T += [[a, d, b], [b, d, f]]
    add_mesh(prims, name, np.array(P), np.array(T), bone)

def add_strand_sheet(prims, name, hc, hr, eyec):
    na, nh = 40, 8
    P = []; T = []
    for j in range(nh + 1):
        t = j / nh
        for i in range(na + 1):
            ang = 0.95 + (2 * math.pi - 1.9) * i / na  # 顔の前を空ける
            m = 1.1 + 0.12 * math.sin(t * math.pi) + 0.02 * math.sin(i * 2.3) * t
            yy = hc[1] + 0.035 - t * 0.155 + 0.006 * math.sin(i * 1.7) * t
            curl = 1 - 0.16 * max(0, t - 0.7) / 0.3
            P.append([math.sin(ang) * hr[0] * m * curl, yy, hc[2] + math.cos(ang) * hr[2] * m * curl])
    for j in range(nh):
        for i in range(na):
            a = j*(na+1)+i; b = a+1; d = a+na+1; f = d+1
            T += [[a, d, b], [b, d, f]]
    add_mesh(prims, name, np.array(P), np.array(T), 'head')

def add_helmet(prims, c, r, eyec):
    na, nh = 36, 12
    P = []; T = []
    for layer_, m in ((0, 1.0), (1, 0.93)):
        for j in range(nh + 1):
            t = j / nh
            for i in range(na):
                ang = 2 * math.pi * i / na  # 0=正面
                a = abs(math.atan2(math.sin(ang), math.cos(ang)))
                cut = float(np.interp(a, [0, 0.55, 1.1, 1.55, 2.0, 2.5, math.pi], [0.048, 0.042, 0.018, 0.02, -0.03, -0.055, -0.055]))
                lo = eyec[1] + cut - c[1]
                lat_lo = math.asin(max(-0.95, min(0.95, lo / r[1])))
                th = lat_lo + (math.pi / 2 - lat_lo) * t
                cl = math.cos(th) ** 0.82 if math.cos(th) > 0 else 0
                sl = math.copysign(abs(math.sin(th)) ** 0.92, math.sin(th))
                P.append(c + r * m * np.array([math.sin(ang) * cl, sl, math.cos(ang) * cl]))
    base = (nh + 1) * na
    for L in (0, 1):
        for j in range(nh):
            for i in range(na):
                a = L*base + j*na+i; b = L*base + j*na+(i+1)%na; d = a+na; f = b+na
                if L == 0: T += [[a, b, d], [b, f, d]]
                else: T += [[a, d, b], [b, d, f]]
    for i in range(na):  # ふち
        a = i; b = (i+1) % na
        T += [[a, base+a, b], [b, base+a, base+b]]
    add_mesh(prims, 'helmet', np.array(P), np.array(T), 'head')
    for sx in (-1, 1):
        add_box(prims, 'helmet_parts', [c[0] + sx * r[0] * 0.99, eyec[1] + 0.055, c[2] - 0.005], [0.008, 0.013, 0.06], 'head', bevel=0.3)
        add_box(prims, 'helmet_parts', [c[0] + sx * r[0] * 0.98, eyec[1] + 0.012, c[2] - 0.012], [0.01, 0.03, 0.028], 'head', bevel=0.6)
    add_box(prims, 'helmet_parts', [0, eyec[1] + 0.074, c[2] + r[2] * 0.93], [0.022, 0.018, 0.01], 'head', bevel=0.3)

def add_cap(prims, c, r, eyec):
    na, nh = 40, 12
    P = []; T = []
    for j in range(nh + 1):
        t = j / nh
        for i in range(na):
            ang = 2 * math.pi * i / na
            a = abs(math.atan2(math.sin(ang), math.cos(ang)))
            cut = float(np.interp(a, [0, 1.2, math.pi], [0.052, 0.035, -0.005]))
            lat_lo = math.asin(max(-0.95, min(0.95, (eyec[1] + cut - c[1]) / r[1])))
            th = lat_lo + (math.pi / 2 - lat_lo) * t
            cl = max(0, math.cos(th)) ** 0.85
            P.append(c + r * np.array([math.sin(ang) * cl, math.sin(th), math.cos(ang) * cl]))
    for j in range(nh):
        for i in range(na):
            a = j*na+i; b = j*na+(i+1)%na; d = a+na; f = b+na
            T += [[a, b, d], [b, f, d]]
    add_mesh(prims, 'cap', np.array(P), np.array(T), 'head')
    # つば
    P = []; T = []; na = 20; nr = 5
    for side, dy in ((0, 0.0), (1, -0.005)):
        for j in range(nr + 1):
            t = j / nr
            for i in range(na + 1):
                ang = -0.95 + 1.9 * i / na
                base = np.array([math.sin(ang) * r[0] * 0.93, eyec[1] + 0.05, c[2] + math.cos(ang) * r[2] * 0.93])
                out = np.array([math.sin(ang) * 0.012, -0.014 * (1 + (i / na - 0.5) ** 2 * 3), 0.072 * math.cos(ang * 1.25)])
                P.append(base + out * t + [0, dy, 0])
    stride = (nr + 1) * (na + 1)
    for side in (0, 1):
        for j in range(nr):
            for i in range(na):
                a = side*stride + j*(na+1)+i; b = a+1; d = a+na+1; f = d+1
                if side == 0: T += [[a, d, b], [b, d, f]]
                else: T += [[a, b, d], [b, f, d]]
    for i in range(na):
        a = nr*(na+1)+i
        T += [[a, stride+a, a+1], [a+1, stride+a, stride+a+1]]
    add_mesh(prims, 'cap', np.array(P), np.array(T), 'head')

def add_goggles(prims, hc, hr, eyec, zmaxh, hv):
    cz = hc[2]
    na = 40
    front = hv[(np.abs(hv[:, 1] - eyec[1]) < 0.02) & (np.abs(hv[:, 0]) < 0.02)][:, 2].max()
    rz = front - cz + 0.02; rx = hr[0] + 0.008
    def arc(ang, yy, grow=0.0):
        return np.array([math.sin(ang) * (rx + grow), yy, cz + math.cos(ang) * (rz + grow)])
    def profile(i):
        ang = -1.22 + 2.44 * i / na
        nose = 0.013 * math.exp(-(ang / 0.13) ** 2)
        side = 1 - 0.25 * (abs(ang) / 1.22) ** 3
        return ang, eyec[1] - 0.028 * side + nose, eyec[1] + 0.028 * side
    P = []; T = []
    nh = 6
    for j in range(nh + 1):
        for i in range(na + 1):
            ang, lo, hi = profile(i)
            t = j / nh
            P.append(arc(ang, lo + (hi - lo) * t, 0.006 * math.sin(math.pi * t)))
    for j in range(nh):
        for i in range(na):
            a = j*(na+1)+i; b = a+1; d = a+na+1; f = d+1
            T += [[a, b, d], [b, f, d]]
    add_mesh(prims, 'lens', np.array(P), np.array(T), 'head')
    def tube(name, pts, rad, bone='head', ns=8):
        pts = np.array(pts); rings = []
        for k in range(len(pts)):
            d = pts[min(k+1, len(pts)-1)] - pts[max(k-1, 0)]; d /= np.linalg.norm(d)
            u = np.cross(d, [0, 1, 0]);
            if np.linalg.norm(u) < 1e-3: u = np.cross(d, [1, 0, 0])
            u /= np.linalg.norm(u); v = np.cross(d, u)
            rings.append([pts[k] + (u * math.cos(t) + v * math.sin(t)) * rad for t in np.linspace(0, 2*math.pi, ns, endpoint=False)])
        add_loft(prims, name, np.array(rings), bone)
    tube('gframe', [arc(profile(i)[0], profile(i)[1], 0.001) for i in range(na+1)], 0.0042)
    tube('gframe', [arc(profile(i)[0], profile(i)[2], 0.001) for i in range(na+1)], 0.0048)
    for sx in (-1, 1):
        i = 0 if sx < 0 else na
        tube('gframe', [arc(profile(i)[0], profile(i)[1]), arc(profile(i)[0], profile(i)[2])], 0.005)
    back = [np.array([math.sin(a) * (hr[0] + 0.014), eyec[1] + 0.004 + 0.012 * max(0, -math.cos(a)), cz + math.cos(a) * (hr[2] + 0.014)]) for a in np.linspace(1.2, 2*math.pi - 1.2, 32)]
    rings = []
    for k, p in enumerate(back):
        rings.append([p + [0, -0.011, 0], p * 1 + [p[0]*0.03, -0.011, (p[2]-cz)*0.03], p + [p[0]*0.03, 0.011, (p[2]-cz)*0.03], p + [0, 0.011, 0]])
    add_loft(prims, 'strap', np.array(rings), 'head', cap=False)

def add_mask(prims, hv, eyec):
    na, nh = 28, 10
    P = []; T = []
    y1, y0 = eyec[1] - 0.026, eyec[1] - 0.108
    cz = eyec[2] - 0.07
    for j in range(nh + 1):
        t = j / nh
        yy = y0 + (y1 - y0) * t
        sl = hv[np.abs(hv[:, 1] - yy) < 0.012]
        for i in range(na + 1):
            ang = -1.2 + 2.4 * i / na
            d = np.array([math.sin(ang), math.cos(ang)])
            proj = (sl[:, [0, 2]] - [0, cz]) @ d if len(sl) else np.array([0.08])
            lat = (sl[:, [0, 2]] - [0, cz]) @ np.array([d[1], -d[0]]) if len(sl) else np.array([0])
            near = proj[np.abs(lat) < 0.02]
            rr = (near.max() if len(near) else proj.max()) + 0.012 + 0.005 * math.sin(math.pi * t)
            P.append([math.sin(ang) * rr, yy + (0.012 * (abs(ang) / 1.2) ** 2 if j == nh else 0), cz + math.cos(ang) * rr])
    for j in range(nh):
        for i in range(na):
            a = j*(na+1)+i; b = a+1; d = a+na+1; f = d+1
            T += [[a, b, d], [b, f, d]]
    add_mesh(prims, 'mask', np.array(P), np.array(T), 'head')

# ---------------- 書き出し ----------------
def export(sex, prims, heads):
    glb = GLB()
    merged = {}
    for p in prims:
        merged.setdefault(p[0], []).append(p)
    nodes = []
    for i, (n, par, _) in enumerate(MAP):
        pos = heads[n] - (heads[par] if par else 0)
        nodes.append({'name': n, 'translation': [float(v) for v in pos]})
    for i, (n, par, _) in enumerate(MAP):
        if par: nodes[NAMES.index(par)].setdefault('children', []).append(i)
    ibm = []
    for n in NAMES:
        m = np.eye(4); m[:3, 3] = -heads[n]; ibm.append(m.T.reshape(-1))
    ibm_acc = glb.add(np.array(ibm, np.float32), 5126, 'MAT4')
    meshes = []; mats = []
    roots = [0]
    for name, lst in merged.items():
        P = np.concatenate([p[1] for p in lst]).astype(np.float32)
        N = np.concatenate([p[2] for p in lst]).astype(np.float32)
        UV = np.concatenate([p[3] for p in lst]).astype(np.float32)
        J = np.concatenate([p[4] for p in lst]).astype(np.uint8)
        W = np.concatenate([p[5] for p in lst]).astype(np.float32)
        off = 0; I = []
        for p in lst: I.append(p[7] + off); off += len(p[1])
        I = np.concatenate(I).astype(np.uint16)
        attrs = {'POSITION': glb.add(P, 5126, 'VEC3', 34962, minmax=True), 'NORMAL': glb.add(N, 5126, 'VEC3', 34962),
                 'TEXCOORD_0': glb.add(UV, 5126, 'VEC2', 34962), 'JOINTS_0': glb.add(J, 5121, 'VEC4', 34962),
                 'WEIGHTS_0': glb.add(W, 5126, 'VEC4', 34962)}
        if lst[0][6] is not None:
            C = np.concatenate([p[6] for p in lst]).astype(np.float32)
            attrs['COLOR_0'] = glb.add(C, 5126, 'VEC3', 34962)
        mats.append({'name': name, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.8}, 'doubleSided': name in ('hair_bob', 'mask', 'lens', 'cap', 'helmet', 'gaiter', 'armband', 'belt', 'boots')})
        meshes.append({'name': name, 'primitives': [{'attributes': attrs, 'indices': glb.add(I, 5123, 'SCALAR', 34963), 'material': len(mats) - 1}]})
        nodes.append({'name': 'm_' + name, 'mesh': len(meshes) - 1, 'skin': 0})
        roots.append(len(nodes) - 1)
    js = {'asset': {'version': '2.0', 'generator': 'FIELD ZERO make_humans (MakeHuman CC0 base)'}, 'scene': 0,
          'scenes': [{'nodes': roots}], 'nodes': nodes, 'meshes': meshes, 'materials': mats,
          'skins': [{'joints': list(range(len(NAMES))), 'inverseBindMatrices': ibm_acc, 'skeleton': 0}]}
    path = os.path.join(OUT, f'human_{sex}.glb')
    glb.save(path, js)
    tri = sum(len(p[7]) // 3 for p in prims)
    print(sex, 'tris', tri, 'bytes', os.path.getsize(path), list(merged.keys()))

os.makedirs(OUT, exist_ok=True)
for s in ('m', 'f'): build(s)
