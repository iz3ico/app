"""本タイトルの背景：午後の日差しのシニアレジデンスと庭園。描画の部品は ../fake/make_bg.py を使う。"""
import sys, math, random, pathlib, numpy as np, cv2
here = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent / 'fake'))
from make_bg import surf, arr, over, rgb, petal, flower, cluster, branch

def scene(W, H, seed=21):
    random.seed(seed); S = min(W, H) / 720
    hz = H * (.72 if W > H else .64); cx = W / 2; u = min(W / 1280, 1.0) if W > H else .74
    ys = np.array([0, .40, .72, 1.0]) * H
    cols = np.array([(150, 190, 232), (246, 214, 190), (255, 228, 178), (240, 205, 150)], np.float32)[:, ::-1]
    base = np.stack([np.interp(np.arange(H), ys, cols[:, k]) for k in range(3)], 1)[:, None, :].repeat(W, 1).astype(np.float32)
    s, c = surf(W, H)
    for _ in range(20):
        x, y = random.random() * W, random.random() * H * .34
        for _ in range(7):
            rgb(c, 'fff3dd', .2); c.arc(x + random.uniform(-90, 90) * S, y + random.uniform(-12, 12) * S, random.uniform(20, 48) * S, 0, 6.29); c.fill()
    base = over(base, arr(s), 14 * S)
    # レジデンス（瓦色の屋根、アーチ窓、灯り）
    s, c = surf(W, H)
    def box(x, y, w, h, col, a=1): rgb(c, col, a); c.rectangle(x, y, w, h); c.fill()
    def arch(x, y, w, h, col): rgb(c, col); c.arc(x + w / 2, y + w / 2, w / 2, math.pi, 0); c.line_to(x + w, y + h); c.line_to(x, y + h); c.close_path(); c.fill()
    def wing(x, w, h, rows):
        box(x, hz - h, w, h, 'f8e7c9')
        rgb(c, '9c4a3c'); c.move_to(x - 24 * u, hz - h); c.line_to(x + 30 * u, hz - h - 58 * u); c.line_to(x + w - 30 * u, hz - h - 58 * u); c.line_to(x + w + 24 * u, hz - h); c.fill()
        box(x - 12 * u, hz - h, w + 24 * u, 9 * u, 'e9cfa4')
        for row in range(rows):
            for k in range(int((w - 20 * u) // (66 * u))):
                wx = x + 24 * u + k * 66 * u; wy = hz - h + 30 * u + row * (h - 30 * u) / rows
                arch(wx - 4, wy - 4, 34 * u + 8, (h / rows) * .62 + 6, 'fffaf0'); arch(wx, wy, 34 * u, (h / rows) * .62, random.choice(['ffd98a', 'a9bfd8', 'ffcf7a']))
            box(x, hz - h + 30 * u + row * (h - 30 * u) / rows + (h / rows) * .68, w, 6 * u, 'c98d6a', .8)
    wing(cx - 610 * u, 420 * u, 250 * u, 3); wing(cx + 190 * u, 420 * u, 250 * u, 3); wing(cx - 195 * u, 390 * u, 330 * u, 4)
    rgb(c, '8d3d34'); c.move_to(cx - 110 * u, hz - 388 * u); c.line_to(cx, hz - 470 * u); c.line_to(cx + 110 * u, hz - 388 * u); c.fill()
    rgb(c, 'fff4d8'); c.arc(cx, hz - 410 * u, 20 * u, 0, 6.29); c.fill()
    base = over(base, arr(s), 3.0 * S, .95)
    # 庭：芝、小道、生け垣、噴水、花壇
    s, c = surf(W, H)
    rgb(c, '9fb568'); c.rectangle(0, hz, W, H - hz); c.fill()
    rgb(c, 'f2ddb4'); c.move_to(cx - 55 * u, hz); c.line_to(cx + 55 * u, hz); c.line_to(cx + W * .36, H); c.line_to(cx - W * .36, H); c.fill()
    for side in (-1, 1):
        for i in range(16):
            x = cx + side * (90 * u + i * 44 * u); y = hz + 6 * S
            cluster_r = (30 + random.uniform(-6, 8)) * S
            rgb(c, random.choice(['6f8f48', '7fa052', '5f8040'])); c.arc(x, y, cluster_r, 0, 6.29); c.fill()
    for _ in range(int(1500 * S)):
        x = random.random() * W; y = hz + 24 * S + (H - hz) * random.random()
        t = (y - hz) / (H - hz)
        if abs(x - cx) < 55 * u + t * W * .3: continue
        r = (3 + t * 8) * S
        flower(c, x, y, r, random.choice([(255, 180, 196), (255, 221, 120), (255, 245, 235), (214, 170, 226), (244, 130, 130)]), 1.0, False)
    for rx, ry, col in [(110, 26, 'e8d6b8'), (80, 16, '9fd0e0')]:
        c.save(); c.translate(cx, hz + 44 * u); c.scale(rx * u, ry * u); c.arc(0, 0, 1, 0, 6.29); c.restore(); rgb(c, col); c.fill()
    base = over(base, arr(s), 1.8 * S)
    # 両脇の木立
    s, c = surf(W, H)
    for side in (0, 1):
        for i in range(5):
            x = (-.03 + i * .045) * W if W > H else (-.05 + i * .05) * W
            if side: x = W - x
            y = hz - (170 - i * 24) * S
            rgb(c, '7a5236'); c.set_line_width(max(4, (16 - i * 2) * S)); c.move_to(x, hz + 24 * S); c.line_to(x, y); c.stroke()
            for _ in range(46):
                rgb(c, random.choice(['6f9244', '8aab52', '587a38', 'a8c062']), .95)
                c.arc(x + random.uniform(-80, 80) * S * (1 - i * .1), y + random.uniform(-70, 50) * S * (1 - i * .1), random.uniform(16, 30) * S * (1 - i * .08), 0, 6.29); c.fill()
    base = over(base, arr(s), 3.2 * S)
    # 午後の日差し
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    def glow(x, y, r, col, k):
        nonlocal base
        m = (np.exp(-(((xx - x) ** 2 + (yy - y) ** 2) / (r * r))) * k)[..., None]
        base = base + (np.array(col[::-1], np.float32) - base) * m
    glow(W * .84, H * .02, 560 * S, (255, 226, 150), .9)
    glow(W * .50, H * .50, 520 * S, (255, 240, 214), .45)
    s, c = surf(W, H)
    for i in range(8):
        t = math.pi * (.54 + i * .062) + random.uniform(-.02, .02); w = random.uniform(.012, .03)
        c.move_to(W * .88, -40); c.line_to(W * .88 + math.cos(t - w) * 2400, -40 + math.sin(t - w) * 2400); c.line_to(W * .88 + math.cos(t + w) * 2400, -40 + math.sin(t + w) * 2400); c.close_path()
        rgb(c, 'ffe9b0', .2); c.fill()
    base = over(base, arr(s), 12 * S)
    # 手前の藤
    s, c = surf(W, H)
    n = 16 if W > H else 11
    for side in (0, 1):
        for i in range(n):
            x = i * 16 * S + random.uniform(-8, 8) * S
            if side: x = W - x
            L = (250 - i * 11) * S * random.uniform(.7, 1.05) if W > H else (230 - i * 14) * S * random.uniform(.7, 1.05)
            y = -6
            while y < L:
                t = y / max(L, 1)
                for _ in range(3):
                    flower(c, x + random.uniform(-9, 9) * S * (1 - t * .6), y, (10 - 6 * t) * S, random.choice([(192, 164, 226), (214, 190, 240), (170, 140, 212)]), 1.0, False)
                y += 9 * S
        for i in range(60):
            x = random.uniform(0, 240) * S; y = random.uniform(0, 46) * S
            if side: x = W - x
            c.save(); c.translate(x, y); c.rotate(random.random() * 6.28); c.scale(1, .5); rgb(c, random.choice(['6c8f45', '88a857'])); c.arc(0, 0, random.uniform(10, 20) * S, 0, 6.29); c.fill(); c.restore()
    base = over(base, arr(s), .7)
    s, c = surf(W, H)
    for _ in range(80):
        x, y, r = random.random() * W, random.random() * H, random.uniform(3, 15) * S
        rgb(c, random.choice(['fff6d0', 'ffe6a8', 'ffffff']), random.uniform(.15, .5)); c.arc(x, y, r, 0, 6.29); c.fill()
    base = over(base, arr(s), 2.5 * S)
    return np.clip(base, 0, 255).astype(np.uint8)

if __name__ == '__main__':
    cv2.imwrite(str(here / 'bg_wide.webp'), scene(1560, 720), [cv2.IMWRITE_WEBP_QUALITY, 88])
    cv2.imwrite(str(here / 'bg_tall.webp'), scene(720, 1560, 33), [cv2.IMWRITE_WEBP_QUALITY, 88])
