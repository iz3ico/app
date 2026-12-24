import json, subprocess, re, sys, numpy as np, pathlib
from PIL import Image, ImageDraw
app = pathlib.Path('/home/claude/app/otterlife'); T = pathlib.Path('/home/claude/otter')
setup = """(()=>{const d=__dev; d.setQuality('mid'); const h=d.otters[0];
 for(const c of d.scene.children) if(c!==h.root) c.visible=false; h.root.visible=true;
 h.root.position.set(0,0,0); h.root.updateMatrixWorld(true); h.U.uFloorY.value=0; h.lod(900,{shell:1,hair:1});
 h.root.traverse(o=>{ if(o.isMesh && !o.material.uniforms.uShell) o.visible=false; });
 const c=d.camera; c.fov=18; c.aspect=1; c.position.copy(d.refCam.position); c.quaternion.copy(d.refCam.quaternion); c.updateProjectionMatrix(); c.updateMatrixWorld(); return null})()"""
steps = [[setup, None]]
for i, n in [(0, 'final'), (1, 'nrm'), (2, 'aux'), (3, 'alb'), (4, 'hgt')]:
    steps.append(["(()=>{__dev.debugU.value=%d; __dev.render(); return null})()" % i, str(T / f'fit/{n}.png')])
(T / 'tools/fit.json').write_text(json.dumps(steps))
subprocess.run(['python3', str(T / 'tools/shot.py'), '1024', '1024', str(T / 'tools/fit.json')], check=True, stdout=subprocess.DEVNULL)
load = lambda n: np.asarray(Image.open(T / f'fit/{n}.png').convert('RGB'), np.float64) / 255
ref = np.asarray(Image.open(T / 'fit/ref.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS), np.float64) / 255
nrm, aux, alb, hgt = load('nrm'), load('aux'), load('alb'), load('hgt')
bg = np.array([0xee, 0xf6, 0xf6]) / 255
mask = (np.abs(alb - bg).sum(2) > .04) & (np.abs(nrm - bg).sum(2) > .04) & (ref.sum(2) < 2.93) & (ref.sum(2) > .7)
ex = Image.new('L', (2048, 2048), 0); g = ImageDraw.Draw(ex)
for box in [(675, 1020, 1015, 1350), (595, 620, 720, 750), (1045, 630, 1175, 765), (740, 660, 975, 850), (460, 755, 590, 865), (1180, 775, 1310, 885), (665, 505, 720, 545), (1060, 520, 1115, 560), (0, 1900, 2048, 2048)]:
    g.rectangle(box, fill=255)
mask &= np.asarray(ex.resize((1024, 1024))) < 128
m1 = np.zeros_like(mask); m1[3:-3, 3:-3] = mask[3:-3, 3:-3] & mask[:-6, 3:-3] & mask[6:, 3:-3] & mask[3:-3, :-6] & mask[3:-3, 6:]
mask = m1
src = (app / 'src/80_main.js').read_text(encoding='utf-8')
COL = {k: np.array(json.loads(v), float) / 255 for k, v in re.findall(r"(top|cream|dark): (\[[\d, ]+\])", src.split('const tone')[0])}
alb_p = alb[mask]
ratios = np.stack([np.linalg.norm(alb_p / np.linalg.norm(alb_p, axis=1, keepdims=True) * 0 + alb_p - COL[k], axis=1) for k in ('top', 'cream', 'dark')], 1)
cls = np.argmin(ratios, 1); W = np.exp(-ratios / .035); W /= W.sum(1, keepdims=True)
n = nrm[mask] * 2 - 1; a = aux[mask]; h = hgt[mask][:, 0] / .4
F = np.stack([np.ones(len(n)), n[:, 0], n[:, 1], n[:, 2], a[:, 0], a[:, 1], a[:, 2], n[:, 1] ** 2, n[:, 0] ** 2, np.clip(h * .5 - .5, -.5, .6)], 1)
prior = np.array([.93, 0, .07, .05, -.14, -.05, 0, 0, -.05, .05])
K = np.ones((3, 3))   # class x channel
refm = ref[mask]
C = [None] * 3
for outer in range(8):
    A_all = alb_p * (W @ K)
    for c in range(3):
        A = F * A_all[:, c:c + 1]; y = refm[:, c]; w = np.ones(len(y))
        for it in range(8):
            lam = np.diag([0, 2, 2, 60, 2, 2, 3, 6, 3, 3.]) * 1.0
            x = np.linalg.solve((A * w[:, None]).T @ A + lam, (A * w[:, None]).T @ y + lam @ prior)
            r = np.abs(A @ x - y); w = np.minimum(1, .04 / (r + 1e-9))
        C[c] = x
        L = F @ x
        for k in range(3):
            s_ = (cls == k)
            if s_.sum() > 200:
                ratio = y[s_] / np.maximum(.05, L[s_] * alb_p[s_, c])
                K[k, c] = np.median(ratio)
    # 上の色の明るさは 1 のまわりに固定して、光と色を分ける
    base = K[0].mean(); K /= base; 
    for c in range(3): C[c] = C[c] * base
coef = [[round(float(C[c][k]), 3) for c in range(3)] for k in range(10)]
for c in range(3): print('ch', c, np.round(C[c], 3))
print('K', np.round(K, 3))
pred = np.stack([F @ C[c] for c in range(3)], 1) * alb_p * (W @ K)
print('median err', np.round(np.median(np.abs(pred - refm), 0) * 255, 1))
new = {k: [int(round(min(255, v))) for v in COL[k] * K[i] * 255] for i, k in enumerate(('top', 'cream', 'dark'))}
print(new)
if '--colors' in sys.argv:
    head, tail = src.split('const tone', 1)
    for k, v in new.items(): head = re.sub(k + r": \[[\d, ]+\]", f"{k}: {v}", head)
    (app / 'src/80_main.js').write_text(head + 'const tone' + tail, encoding='utf-8')
p = app / 'src/30_material.js'; s = p.read_text(encoding='utf-8')
s = re.sub(r'/\*LIGHT\*/.*?/\*END\*/', lambda m: '/*LIGHT*/' + json.dumps(coef) + '/*END*/', s, flags=re.S); p.write_text(s, encoding='utf-8')
subprocess.run(['python3', str(app / 'build.py')], check=True)
f = load('final'); Image.fromarray((np.concatenate([ref, f], 1) * 255).astype(np.uint8)).save(T / 'shots/side.png')
