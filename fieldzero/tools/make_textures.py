#!/usr/bin/env python3
# 質感と葉の画像を作る。使い方: python3 -I make_textures.py <素材の展開先> <plaster元フォルダ> <出力 a/tex>
import sys, os, glob, math
import numpy as np
import cv2
import cairocffi as cairo

RAW, PLASTER, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(12)

def save(name, img, q=84):
    cv2.imwrite(os.path.join(OUT, name), img, [cv2.IMWRITE_JPEG_QUALITY, q])

# ---------------- ambientCG(CC0) ----------------
def pbr(src, name, size=1024, sat=1.0, gain=1.0, q=82):
    d = os.path.join(RAW, src)
    def rd(k, flag=cv2.IMREAD_COLOR):
        f = glob.glob(f'{d}/*_{k}.jpg')
        return cv2.resize(cv2.imread(f[0], flag), (size, size), interpolation=cv2.INTER_AREA) if f else None
    c = rd('Color')
    if sat != 1.0 or gain != 1.0:
        g = cv2.cvtColor(cv2.cvtColor(c, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR)
        c = cv2.addWeighted(c, sat * gain, g, (1 - sat) * gain, 0)
    save(f'{name}_c.jpg', c, q)
    save(f'{name}_n.jpg', rd('NormalGL'), 86)
    ao = rd('AmbientOcclusion', 0); r = rd('Roughness', 0)
    if ao is None: ao = np.full((size, size), 255, np.uint8)
    save(f'{name}_o.jpg', cv2.merge([np.zeros_like(r), r, ao]), 80)

pbr('Ground106', 'soil', 1024)
pbr('Grass006', 'grass', 1024, sat=0.72, gain=0.9)
pbr('Bark014', 'bark', 1024, sat=0.8)
pbr('Bricks087', 'brick', 1024, sat=0.8)
pbr('PavingStones149', 'paving', 1024, sat=0.8)
pbr('Planks021', 'planks', 512, sat=0.8, gain=0.92)
pbr('WoodFloor051', 'floor', 1024)
pbr('Marble006', 'marble', 512)
pbr('Fabric048', 'fabric', 512)
import shutil
shutil.copy(os.path.join(PLASTER, 'plaster_c.jpg'), os.path.join(OUT, 'plaster_c.jpg'))
shutil.copy(os.path.join(PLASTER, 'plaster_n.jpg'), os.path.join(OUT, 'plaster_n.jpg'))

# ---------------- 手続きで作る(継ぎ目なし) ----------------
N = 1024
def fbm(beta=1.8, lo=1, hi=None, n=N, stretch=(1, 1)):
    f = np.fft.fftfreq(n) * n
    fx, fy = np.meshgrid(f * stretch[0], f * stretch[1])
    r = np.sqrt(fx * fx + fy * fy); r[0, 0] = 1
    a = r ** (-beta); a[r < lo] = 0
    if hi: a[r > hi] = 0
    ph = rng.uniform(0, 2 * np.pi, (n, n))
    v = np.real(np.fft.ifft2(a * np.exp(1j * ph)))
    v -= v.mean(); v /= v.std() + 1e-9
    return v.astype(np.float32)

def normal_from_height(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    nz = np.ones_like(h)
    n = np.dstack([-dx, dy, nz]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return (np.clip(n[..., ::-1] * 0.5 + 0.5, 0, 1) * 255).astype(np.uint8)

def wrap_lines(img, pts, color, th):
    for ox in (-N, 0, N):
        for oy in (-N, 0, N):
            cv2.polylines(img, [(pts + [ox, oy]).astype(np.int32)], False, color, th, cv2.LINE_AA)

def cracks(count, length, th=1):
    m = np.zeros((N, N), np.uint8)
    for _ in range(count):
        p = rng.uniform(0, N, 2); a = rng.uniform(0, 6.28); pts = [p]
        for _ in range(length):
            a += rng.normal(0, 0.45); p = p + [math.cos(a) * 9, math.sin(a) * 9]; pts.append(p)
        wrap_lines(m, np.array(pts), 255, th)
    return m.astype(np.float32) / 255

def col(bgr): return np.array(bgr, np.float32)
def mix(a, b, t):
    t = np.clip(t, 0, 1)[..., None]
    return a * (1 - t) + b * t
def u8(a): return np.clip(a, 0, 255).astype(np.uint8)
def orm(rough, ao=None, metal=None):
    ao = np.ones((N, N)) if ao is None else ao
    metal = np.zeros((N, N)) if metal is None else metal
    return u8(np.dstack([metal, rough, ao]) * 255)
def base(bgr): return np.ones((N, N, 3), np.float32) * col(bgr)

def concrete(name, tone, stains, crack_n, joints=False, streaks=False):
    a, b, grain = fbm(2.0), fbm(1.3), fbm(0.4)
    c = base(tone) * (1 + 0.055 * a + 0.03 * b + 0.035 * grain)[..., None]
    c = mix(c, col((52, 62, 70)), np.clip(fbm(2.2) - 0.7, 0, 1) * stains)
    c = mix(c, col((40, 50, 60)), np.clip(fbm(2.6) - 1.2, 0, 1) * stains)
    h = 0.35 * fbm(1.6, 4) + 0.18 * grain
    pits = (fbm(0.2) > 2.4).astype(np.float32); pits = cv2.GaussianBlur(pits, (3, 3), 0)
    c = mix(c, col((45, 46, 48)), pits * 0.8); h -= pits * 1.5
    if crack_n:
        cr = cracks(crack_n, 50)
        c = mix(c, col((40, 42, 45)), cr * 0.75); h -= cr * 2.0
    if streaks:
        s = fbm(1.5, 2, None, N, (9, 0.6))
        ramp = np.clip(fbm(2.4) * 0.5 + 0.5, 0, 1)
        c = mix(c, col((55, 66, 80)), np.clip(s - 0.6, 0, 1) * 0.55 * ramp)
    if joints:
        j = np.zeros((N, N), np.float32)
        for k in (0, N // 2):
            j[k:k+3, :] = 1; j[:, k:k+3] = 1
        c = mix(c, col((55, 56, 58)), j * 0.8); h -= j * 2.5
    save(f'{name}_c.jpg', u8(c))
    save(f'{name}_n.jpg', normal_from_height(cv2.GaussianBlur(h.astype(np.float32), (3, 3), 0), 0.9), 86)
    rough = np.clip(0.78 + 0.08 * a - 0.28 * np.clip(fbm(2.4) - 0.5, 0, 1), 0.25, 1)
    if joints: rough = np.clip(rough - 0.16, 0.2, 1)
    save(f'{name}_o.jpg', orm(rough), 80)

concrete('concrete', (132, 135, 136), 0.55, 9, joints=True)
concrete('wall', (150, 156, 160), 0.45, 5, streaks=True)

# アスファルト
g = fbm(0.15); g2 = fbm(0.6); big = fbm(2.3)
c = base((62, 61, 60)) * (1 + 0.16 * g + 0.05 * big)[..., None]
c = mix(c, col((150, 148, 145)), (fbm(0.05) > 2.2) * 0.8)
patch = np.clip((fbm(2.8) - 0.9) * 4, 0, 1)
c = mix(c, col((42, 42, 43)), patch * 0.7)
cr = np.maximum(cracks(12, 70, 2), cracks(30, 25, 1) * 0.7)
c = mix(c, col((22, 23, 24)), cr * 0.9)
save('asphalt_c.jpg', u8(c))
save('asphalt_n.jpg', normal_from_height((g * 0.5 + g2 * 0.4 - cr * 2.5).astype(np.float32), 0.8), 86)
save('asphalt_o.jpg', orm(np.clip(0.86 - 0.2 * patch + 0.04 * big, 0, 1)), 80)

# 錆びた鉄
m1 = fbm(2.1); m2 = fbm(1.4); gr = fbm(0.3)
paint = base((96, 100, 98)) * (1 + 0.05 * m2 + 0.04 * gr)[..., None]
rustc = mix(base((34, 62, 108)), col((18, 38, 62)), np.clip(fbm(1.7) * 0.6 + 0.3, 0, 1)) * (1 + 0.18 * gr)[..., None]
rm = np.clip((m1 + 0.45 * m2 - 0.55) * 2.2, 0, 1)
edge = np.clip(1 - np.abs(m1 + 0.45 * m2 - 0.55) * 4, 0, 1)
c = mix(paint, col((45, 90, 140)), edge * 0.5); c = mix(c, rustc, rm)
s = np.clip(fbm(1.4, 2, None, N, (11, 0.5)) - 0.8, 0, 1) * np.clip(m2 + 0.4, 0, 1)
c = mix(c, col((30, 70, 122)), s * 0.6)
h = -rm * 0.8 + gr * 0.12 * rm
save('rust_c.jpg', u8(c))
save('rust_n.jpg', normal_from_height(h.astype(np.float32), 1.0), 86)
save('rust_o.jpg', orm(np.clip(0.45 + 0.45 * rm, 0, 1), None, np.clip(0.75 - 0.7 * rm, 0, 1)), 82)

# 塗装鉄板(色は材質側で付ける)
m1 = fbm(2.0); gr = fbm(0.35)
c = base((205, 205, 205)) * (1 + 0.035 * m1 + 0.02 * gr)[..., None]
sc = np.zeros((N, N), np.uint8)
for _ in range(260):
    p = rng.uniform(0, N, 2); a = rng.uniform(-0.5, 0.5) + (rng.random() < 0.3) * 1.57; L = rng.uniform(8, 90)
    wrap_lines(sc, np.array([p, p + [math.cos(a) * L, math.sin(a) * L]]), int(rng.uniform(90, 220)), 1)
sc = sc.astype(np.float32) / 255
c = mix(c, col((240, 240, 240)), sc * 0.55)
dirt = np.clip(fbm(2.2) - 0.6, 0, 1)
c = mix(c, col((80, 92, 105)), dirt * 0.4)
save('paint_c.jpg', u8(c))
save('paint_n.jpg', normal_from_height((0.1 * gr - sc * 0.5).astype(np.float32), 0.6), 86)
save('paint_o.jpg', orm(np.clip(0.42 + 0.2 * dirt - 0.1 * sc + 0.03 * m1, 0, 1)), 82)

# 波板
x = np.arange(N, dtype=np.float32)
ridge = np.tile(np.sin(x / N * 2 * np.pi * 14), (N, 1)).astype(np.float32)
m1 = fbm(2.0); m2 = fbm(1.2); st = fbm(1.4, 2, None, N, (8, 0.5))
rm = np.clip((m1 + 0.3 * st - 0.7) * 1.6, 0, 1)
c = base((150, 150, 146)) * (1 + 0.05 * m2 + 0.07 * ridge)[..., None]
c = mix(c, col((38, 68, 112)), rm * 0.92)
c = mix(c, col((60, 66, 72)), np.clip(st - 0.9, 0, 1) * 0.5)
save('corrugated_c.jpg', u8(c))
save('corrugated_n.jpg', normal_from_height(ridge * 9 - rm * 0.4, 0.55), 88)
save('corrugated_o.jpg', orm(np.clip(0.48 + 0.4 * rm, 0, 1), np.clip(0.86 + 0.14 * ridge, 0, 1), np.clip(0.7 - 0.65 * rm, 0, 1)), 82)

# ゴム床(施設)
gr = fbm(0.1); m = fbm(2.0)
c = base((54, 52, 50)) * (1 + 0.07 * gr + 0.04 * m)[..., None]
c = mix(c, col((120, 120, 120)), (fbm(0.05) > 2.4) * 0.6)
save('rubber_c.jpg', u8(c)); save('rubber_n.jpg', normal_from_height(gr * 0.3, 0.7), 86)
save('rubber_o.jpg', orm(np.clip(0.7 + 0.05 * m, 0, 1)), 80)

# ---------------- 葉の板(透過) ----------------
def surf(w, h): s = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, h); return s, cairo.Context(s)

def leaf(cx, x, y, ang, L, W, rgb, serr=False):
    cx.save(); cx.translate(x, y); cx.rotate(ang)
    r, g, b = rgb
    grad = cairo.LinearGradient(0, -W, 0, W)
    grad.add_color_stop_rgb(0, r * 1.18, g * 1.15, b * 1.05)
    grad.add_color_stop_rgb(0.5, r, g, b)
    grad.add_color_stop_rgb(1, r * 0.72, g * 0.76, b * 0.72)
    cx.set_source(grad)
    cx.move_to(0, 0)
    cx.curve_to(L * 0.22, -W * 1.15, L * 0.68, -W * 0.85, L, 0)
    cx.curve_to(L * 0.68, W * 0.85, L * 0.22, W * 1.15, 0, 0)
    cx.fill()
    cx.set_source_rgba(min(1, r * 1.5), min(1, g * 1.35), b, 0.55)
    cx.set_line_width(max(0.8, W * 0.07))
    cx.move_to(0, 0); cx.line_to(L * 0.92, 0); cx.stroke()
    cx.set_line_width(max(0.5, W * 0.035))
    for k in (0.25, 0.45, 0.65):
        for sg in (-1, 1):
            cx.move_to(L * k, 0); cx.line_to(L * (k + 0.16), sg * W * 0.55); cx.stroke()
    cx.restore()

def twig_cluster(cx, S, greens, leafL, count):
    base = (S * 0.5, S * 0.98)
    tips = []
    cx.set_source_rgb(0.2, 0.15, 0.09); cx.set_line_cap(cairo.LINE_CAP_ROUND)
    for k in range(7):
        ang = -math.pi / 2 + (k - 3) * 0.34 + rng.normal(0, 0.1)
        L = S * rng.uniform(0.42, 0.74)
        ex, ey = base[0] + math.cos(ang) * L, base[1] + math.sin(ang) * L
        mx, my = base[0] + math.cos(ang) * L * 0.5 + rng.normal(0, S * 0.03), base[1] + math.sin(ang) * L * 0.5
        cx.set_line_width(S * 0.008)
        cx.move_to(*base); cx.curve_to(mx, my, mx, my, ex, ey); cx.stroke()
        tips.append((base, (mx, my), (ex, ey)))
    for i in range(count):
        a, m, e = tips[i % len(tips)]
        t = rng.uniform(0.25, 1.02)
        px = (1-t)**2 * a[0] + 2*(1-t)*t * m[0] + t*t * e[0]
        py = (1-t)**2 * a[1] + 2*(1-t)*t * m[1] + t*t * e[1]
        ang = math.atan2(e[1] - a[1], e[0] - a[0]) + rng.uniform(-1.5, 1.5)
        L = leafL * rng.uniform(0.7, 1.25)
        px = min(max(px, L), S - L); py = min(max(py, L), S - L)
        gc = greens[rng.integers(len(greens))]
        f = rng.uniform(0.85, 1.15)
        leaf(cx, px, py, ang, L, L * 0.33, (gc[0]*f, gc[1]*f, gc[2]*f))

def conifer_spray(cx, S):
    cx.set_line_cap(cairo.LINE_CAP_ROUND)
    def needles(x0, y0, x1, y1, n, L):
        cx.set_source_rgb(0.2, 0.14, 0.09); cx.set_line_width(S * 0.005)
        cx.move_to(x0, y0); cx.line_to(x1, y1); cx.stroke()
        ang = math.atan2(y1 - y0, x1 - x0)
        for i in range(n):
            t = i / n
            px, py = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            for sg in (-1, 1):
                a = ang + sg * rng.uniform(0.6, 1.1)
                ll = L * (1 - 0.45 * t) * rng.uniform(0.7, 1.2)
                f = rng.uniform(0.75, 1.2)
                cx.set_source_rgb(0.13 * f, 0.25 * f, 0.13 * f); cx.set_line_width(S * 0.0055)
                cx.move_to(px, py); cx.line_to(px + math.cos(a) * ll, py + math.sin(a) * ll); cx.stroke()
    bx, by = S * 0.5, S * 0.99
    needles(bx, by, S * 0.5, S * 0.06, 60, S * 0.085)
    for i in range(9):
        t = 0.08 + i * 0.095
        y = by - (by - S * 0.06) * t
        L = S * 0.4 * (1 - t * 0.75)
        for sg in (-1, 1):
            needles(bx, y, bx + sg * L, y - L * rng.uniform(0.25, 0.55), 30, S * 0.06)

def to_bgra(s):
    s.flush()
    a = np.frombuffer(s.get_data(), np.uint8).reshape(s.get_height(), s.get_stride() // 4, 4).copy()
    al = a[..., 3:4].astype(np.float32)
    rgb = a[..., :3].astype(np.float32) * 255 / np.maximum(al, 1)
    return np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), a[..., 3]])

def bleed(img):
    # 透明部分に近くの色を広げて、ふちの黒ずみを防ぐ
    rgb = img[..., :3].astype(np.float32); a = (img[..., 3] > 20).astype(np.float32)
    acc = rgb * a[..., None]; w = a.copy()
    out = rgb.copy(); filled = a > 0
    for k in (5, 15, 45, 135, 401):
        bc = cv2.blur(acc, (k, k)); bw = cv2.blur(w, (k, k))
        m = (~filled) & (bw > 1e-4)
        out[m] = bc[m] / bw[m][:, None]; filled |= m
    img[..., :3] = np.clip(out, 0, 255).astype(np.uint8)
    return img

S = 512
greens_a = [(0.27, 0.40, 0.13), (0.33, 0.46, 0.15), (0.22, 0.34, 0.12), (0.40, 0.47, 0.14)]
greens_b = [(0.20, 0.33, 0.14), (0.26, 0.38, 0.16), (0.31, 0.42, 0.17)]
atlas = np.zeros((1024, 1024, 4), np.uint8)
for idx, fn in enumerate([
        lambda cx: twig_cluster(cx, S, greens_a, 44, 230),
        lambda cx: twig_cluster(cx, S, greens_b, 34, 300),
        lambda cx: conifer_spray(cx, S),
        lambda cx: twig_cluster(cx, S, greens_a[:2] + greens_b[:1], 62, 120)]):
    s, cx = surf(S, S); fn(cx)
    atlas[(idx // 2) * S:(idx // 2 + 1) * S, (idx % 2) * S:(idx % 2 + 1) * S] = to_bgra(s)
cv2.imwrite(os.path.join(OUT, 'leaves.png'), bleed(atlas))

def grass_clump(cx, S, n, cols, hmin, hmax, seeds=0):
    for i in range(n):
        x = S * 0.5 + rng.normal(0, S * 0.14)
        x = min(max(x, S * 0.08), S * 0.92)
        h = S * rng.uniform(hmin, hmax); bend = rng.normal(0, S * 0.13)
        w = S * rng.uniform(0.008, 0.018)
        c = cols[rng.integers(len(cols))]; f = rng.uniform(0.8, 1.2)
        tip = (min(max(x + bend, 8), S - 8), S - h)
        gr = cairo.LinearGradient(0, S, 0, S - h)
        gr.add_color_stop_rgb(0, c[0]*f*0.45, c[1]*f*0.45, c[2]*f*0.45)
        gr.add_color_stop_rgb(1, c[0]*f*1.2, c[1]*f*1.15, c[2]*f)
        cx.set_source(gr)
        cx.move_to(x - w, S); cx.curve_to(x - w, S - h * 0.5, x + bend * 0.3, S - h * 0.85, *tip)
        cx.curve_to(x + bend * 0.3 + w * 0.6, S - h * 0.8, x + w, S - h * 0.45, x + w, S); cx.fill()
        if i < seeds:
            cx.set_source_rgb(0.55, 0.47, 0.27)
            for k in range(14):
                cx.arc(tip[0] + rng.normal(0, 5), tip[1] + k * 3.4, 3, 0, 7); cx.fill()

gatlas = np.zeros((512, 1024, 4), np.uint8)
s, cx = surf(512, 512); grass_clump(cx, 512, 95, [(0.30, 0.42, 0.14), (0.38, 0.47, 0.17), (0.24, 0.35, 0.12)], 0.35, 0.95)
gatlas[:, :512] = to_bgra(s)
s, cx = surf(512, 512); grass_clump(cx, 512, 80, [(0.55, 0.50, 0.24), (0.44, 0.48, 0.20), (0.36, 0.43, 0.16)], 0.4, 0.96, 9)
gatlas[:, 512:] = to_bgra(s)
cv2.imwrite(os.path.join(OUT, 'grass.png'), bleed(gatlas))

# 落ち葉(地面に散らす小さな葉の画像)
s, cx = surf(512, 512)
for gx in range(2):
    for gy in range(2):
        col_ = [(0.46, 0.30, 0.12), (0.55, 0.42, 0.16), (0.34, 0.22, 0.10), (0.36, 0.36, 0.13)][gx * 2 + gy]
        cxo, cyo = gx * 256 + 30, gy * 256 + 128
        leaf(cx, cxo, cyo, 0.05, 195, 62, col_)
cv2.imwrite(os.path.join(OUT, 'litter.png'), bleed(to_bgra(s)))

# 壁のツタ
s, cx = surf(1024, 1024)
def vine(x, y, a, n):
    for i in range(n):
        nx, ny = x + math.cos(a) * 22, y + math.sin(a) * 22
        cx.set_source_rgb(0.22, 0.17, 0.10); cx.set_line_width(3.5 * (1 - i / n) + 1)
        cx.move_to(x, y); cx.line_to(nx, ny); cx.stroke()
        for k in range(3):
            c = greens_a[rng.integers(len(greens_a))]
            lx = nx + rng.normal(0, 18); ly = ny + rng.normal(0, 14)
            if 30 < lx < 994 and 30 < ly < 1000:
                leaf(cx, lx, ly, rng.uniform(0.3, 2.8), rng.uniform(20, 36), rng.uniform(10, 15), c)
        x, y = nx, ny; a += rng.normal(0, 0.3); a = a * 0.9 + (-math.pi / 2) * 0.1
        if y < 40 or x < 30 or x > 994: break
        if rng.random() < 0.07 and n > 12: vine(x, y, a + rng.choice([-1.2, 1.2]), n // 2)
for k in range(9):
    vine(rng.uniform(120, 900), 1010, -math.pi / 2 + rng.normal(0, 0.35), int(rng.uniform(20, 46)))
cv2.imwrite(os.path.join(OUT, 'ivy.png'), bleed(to_bgra(s)))
print('textures done')
