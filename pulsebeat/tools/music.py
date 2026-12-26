# PULSE BEAT のオリジナル曲（すべてコードで合成）と譜面を作る。  python3 tools/music.py a
import sys, json, subprocess, numpy as np
from scipy.signal import fftconvolve, lfilter, butter
SR = 44100
OUT = sys.argv[1]
rng = np.random.default_rng(3)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def env(n, a, d, s, r):
    t = np.arange(n) / SR; L = n / SR
    e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    return e * np.clip((L - t) / max(r, 1e-4), 0, 1)
def lp(x, f, o=2): b, a = butter(o, min(f, SR * .45) / (SR / 2)); return lfilter(b, a, x)
def hp(x, f, o=2): b, a = butter(o, f / (SR / 2), 'high'); return lfilter(b, a, x)
def saw(f, t, ph=0): return 2 * ((t * f + ph) % 1) - 1
def add(buf, t, sig, gain=1, pan=0):
    i = int(round(t * SR)); n = min(len(sig), len(buf) - i)
    if n <= 0: return
    buf[i:i + n, 0] += sig[:n] * gain * np.cos((pan + 1) * np.pi / 4) * 1.414
    buf[i:i + n, 1] += sig[:n] * gain * np.sin((pan + 1) * np.pi / 4) * 1.414
def t_(dur): return np.arange(int(dur * SR)) / SR
def pad(m, dur, cut=1800):
    t = t_(dur + .6); f = hz(m)
    x = sum(saw(f * d, t, p) for d, p in ((.996, 0), (1.0, .33), (1.004, .66))) / 3
    return lp(x, cut) * env(len(t), .35, 9, .9, .6)
def strings(m, dur):
    t = t_(dur + .4); f = hz(m); vib = 1 + .004 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t * 2, 0, 1)
    ph = np.cumsum(f * vib) / SR
    x = sum((2 * ((ph * d) % 1) - 1) for d in (.994, .998, 1.003, 1.007)) / 4
    return lp(hp(x, 180), 3600) * env(len(t), .18, 5, .85, .4)
def bass(m, dur):
    t = t_(dur); f = hz(m)
    x = .8 * np.sin(2 * np.pi * f * t) + .35 * lp(saw(f, t), 500)
    return np.tanh(x * 1.6) * env(len(t), .008, .25, .7, .05)
def pluck(m, dur):
    t = t_(dur + .25); f = hz(m)
    x = saw(f, t) * .5 + np.sign(np.sin(2 * np.pi * f * 1.002 * t)) * .25
    y = lp(x, 5200) * np.exp(-t * 7) + lp(x, 1400) * (1 - np.exp(-t * 7))
    return y * env(len(t), .004, .28, .25, .12)
def bell(m, dur):
    t = t_(dur + .9); f = hz(m)
    mod = np.sin(2 * np.pi * f * 3.001 * t) * 1.8 * np.exp(-t * 4)
    return np.sin(2 * np.pi * f * t + mod) * env(len(t), .003, .55, 0, .2)
def lead(m, dur):
    t = t_(dur + .15); f = hz(m); vib = 1 + .005 * np.sin(2 * np.pi * 5.5 * t) * np.clip((t - .2) * 4, 0, 1)
    ph = np.cumsum(f * vib) / SR
    x = (2 * (ph % 1) - 1) * .5 + (2 * ((ph * 1.005) % 1) - 1) * .5 + .5 * np.sin(np.pi * ph)
    return lp(x, 3000) * env(len(t), .015, .5, .7, .12)
def kick():
    t = t_(.45); f = 46 + 110 * np.exp(-t * 32)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8) + .25 * rng.standard_normal(len(t)) * np.exp(-t * 300)
def snare():
    t = t_(.3); n = hp(rng.standard_normal(len(t)), 1400)
    return .7 * n * np.exp(-t * 17) + .5 * np.sin(2 * np.pi * 185 * t) * np.exp(-t * 22)
def hat(o=False):
    t = t_(.22 if o else .06); return hp(rng.standard_normal(len(t)), 7500) * np.exp(-t * (16 if o else 70))
def tom(m):
    t = t_(.5); f = hz(m) * (1 + .5 * np.exp(-t * 20)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7)
def riser(dur):
    t = t_(dur); n = rng.standard_normal(len(t)); return (lp(n, 900) * (1 - t / dur) + hp(n, 2500) * (t / dur)) * (t / dur) ** 2
def impact():
    t = t_(2.2); return (np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-t * 6)) / SR) + .4 * lp(rng.standard_normal(len(t)), 700)) * np.exp(-t * 2.2)
def click(m):
    t = t_(.07); return np.sin(2 * np.pi * hz(m) * t) * np.exp(-t * 60)
def reverb(x, secs=2.4, wet=.28):
    t = t_(secs); out = x.copy()
    for c in (0, 1):
        ir = rng.standard_normal(len(t)) * np.exp(-t * 6.2 / secs); ir = lp(hp(ir, 300), 6000)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] += wet * fftconvolve(hp(x[:, c], 200), ir)[:len(x)]
    return out

# name, bpm, key(MIDI), chords(度数の和音), drums style, sections
MIN = [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]]          # i VI III VII
MIN2 = [[0, 3, 7], [5, 8, 12], [-4, 0, 3], [-5, -1, 2]]        # i iv VI V
MAJ = [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]]        # I V vi IV
AMB = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 5]]
SONGS = [
  dict(id='first_call', title='FIRST CALL', sub='はじめての出動', bpm=128, key=57, prog=MIN, style='four', bars=40, seed=11),
  dict(id='night_rain', title='NIGHT RAIN', sub='雨の東雲', bpm=92, key=50, prog=MIN2, style='half', bars=32, seed=23),
  dict(id='red_light', title='RED LIGHT RUSH', sub='赤色灯', bpm=140, key=52, prog=MIN, style='break', bars=44, seed=35),
  dict(id='quiet_ward', title='QUIET WARD', sub='白い廊下', bpm=84, key=53, prog=AMB, style='soft', bars=28, seed=47),
  dict(id='shinonome', title='SHINONOME DAWN', sub='東雲の朝', bpm=150, key=50, prog=MAJ, style='four', bars=48, seed=59),
]
SCALE_MIN = [0, 2, 3, 5, 7, 8, 10]; SCALE_MAJ = [0, 2, 4, 5, 7, 9, 11]
# 16分の位置（1小節=16）。医療の速さを思わせない、裏拍を多く含むゲーム用のリズム
MOTIFS = [
  [(0, 3), (3, 3), (6, 2), (10, 2), (12, 4)],
  [(0, 2), (2, 2), (4, 4), (11, 1), (12, 2), (14, 2)],
  [(2, 4), (6, 3), (9, 3), (12, 4)],
  [(0, 8), (10, 2), (12, 2), (14, 2)],
  [(0, 3), (3, 1), (4, 2), (7, 3), (10, 6)],
  [(1, 2), (4, 2), (6, 2), (8, 6), (14, 2)],
]
def compose(s):
    r = np.random.default_rng(s['seed'])
    beat = 60 / s['bpm']; bar = beat * 4; s16 = beat / 4
    LEAD = beat * 4                       # 冒頭1小節はカウント
    total = LEAD + s['bars'] * bar + 3
    N = int(total * SR)
    base = np.zeros((N, 2)); boost = np.zeros((N, 2)); drums = np.zeros((N, 2)); pads = np.zeros((N, 2))
    for i in range(4): add(base, i * beat, click(96 if i == 0 else 89), .5)
    scale = SCALE_MAJ if s['prog'] is MAJ or s['prog'] is AMB else SCALE_MIN
    notes = []   # (t, dur, midi, accent)
    B = s['bars']
    sec = lambda b: 'intro' if b < 4 else 'outro' if b >= B - 2 else 'break' if B // 2 <= b < B // 2 + 4 else 'chorus' if (b >= B // 2 + 4 or 12 <= b < B // 2) else 'verse'
    motifs = [MOTIFS[i] for i in r.permutation(len(MOTIFS))]
    degs = [r.choice([0, 2, 4, 1, 3], 6) for _ in range(6)]
    K, Sn, H, Ho = kick(), snare(), hat(), hat(True)
    soft = s['style'] == 'soft'
    for b in range(B):
        t0 = LEAD + b * bar; kind = sec(b); ch = s['prog'][(b // (2 if soft else 1)) % 4]
        root = s['key'] + ch[0]
        for n in ch:
            add(pads, t0, pad(s['key'] + n + 12, bar, 1300 if kind in ('intro', 'break') else 2300), .085, (n % 5 - 2) * .25)
            add(boost, t0, strings(s['key'] + n + 24, bar), .060, (n % 7 - 3) * .2)
        add(pads, t0, pad(root - 12, bar, 500), .10)
        for i in range(16):                              # アルペジオ（コンボで加わる層）
            n = ch[[0, 1, 2, 1][i % 4] % len(ch)] + (12 if i % 8 >= 4 else 0)
            add(boost, t0 + i * s16, pluck(s['key'] + n + 24, s16 * .6), .075, .6 if i % 2 else -.6)
        kicks = []
        if kind not in ('intro', 'break'):
            pat = {'four': [0, 4, 8, 12], 'half': [0, 7, 10], 'break': [0, 3, 10, 11], 'soft': [0, 10]}[s['style']]
            for i in pat: kicks.append(t0 + i * s16); add(drums, t0 + i * s16, K, .72 if not soft else .45)
            for i in {'four': [4, 12], 'half': [8], 'break': [4, 12], 'soft': [8]}[s['style']]: add(drums, t0 + i * s16, Sn, .34 if not soft else .16)
            for i in range(0, 16, 2 if s['style'] != 'break' else 1): add(drums, t0 + i * s16, H, .12 if i % 4 == 2 else .06, .3)
            if kind == 'chorus':
                for i in (2, 6, 10, 14): add(drums, t0 + i * s16, Ho, .07, -.3)
            bp = {'four': [(2, 2), (6, 2), (10, 2), (14, 2)], 'half': [(0, 6), (7, 3), (10, 6)], 'break': [(0, 3), (3, 3), (6, 4), (11, 3)], 'soft': [(0, 10), (10, 6)]}[s['style']]
            for i, d in bp: add(base, t0 + i * s16, bass(root - 24 + (12 if i % 8 == 6 else 0), d * s16 * .95), .36)
        if kind == 'break' and b == B // 2 + 3:
            add(drums, t0, riser(bar), .22)
            for i in range(8, 16): add(drums, t0 + i * s16, tom(45 + (i - 8)), .12 + i * .018, (i - 12) * .15)
        if b in (4, 12, B // 2 + 4): add(drums, t0, impact(), .34)
        # 主旋律
        mi = (b // 2) % 2 if kind == 'verse' else (2 + (b % 4) % 3 if kind == 'chorus' else 3)
        if kind == 'intro' and b < 2: continue
        motif = motifs[mi % len(motifs)]
        for k, (i, d) in enumerate(motif):
            deg = int(degs[mi][k]) + (b % 2 if k > 2 else 0)
            tone = [ch[0], ch[1], ch[2]]
            if k % 2 == 0: m = s['key'] + tone[deg % 3] + 24
            else:
                base_i = min(range(7), key=lambda j: abs(scale[j] - (ch[0] % 12)))
                j = base_i + deg; m = s['key'] + scale[j % 7] + 12 * (j // 7) + 24
            if kind == 'outro' and k > 1: break
            t = t0 + i * s16; dur = d * s16
            if kind in ('intro', 'break') or soft: add(base, t, bell(m, dur), .17, (k % 3 - 1) * .35)
            elif kind == 'chorus': add(base, t, lead(m, dur * .92), .13); add(base, t, bell(m + 12, dur), .05, .3)
            else: add(base, t, pluck(m, dur * .8), .24, (k % 3 - 1) * .2)
            notes.append((t, dur, m, i == 0, kind))
    end = LEAD + B * bar
    for n in s['prog'][0]: add(pads, end, pad(s['key'] + n + 12, 2.0, 2000), .11)
    add(drums, end, impact(), .4)
    # サイドチェイン
    duck = np.ones(N)
    tt = t_(.3); shape = 1 - .55 * np.exp(-tt * 14)
    for b in range(B):
        if sec(b) not in ('intro', 'break'):
            for i in range(4 if s['style'] == 'four' else 1):
                k = int((LEAD + b * bar + i * beat) * SR); duck[k:k + len(shape)] = np.minimum(duck[k:k + len(shape)], shape[:max(0, min(len(shape), N - k))])
    pads *= duck[:, None]
    mix = reverb(base + pads, 2.6, .30) + reverb(drums, 1.2, .10)
    boost = reverb(boost * duck[:, None], 2.2, .35)
    g = .92 / max(1e-6, np.percentile(np.abs(mix), 99.9))
    mix = np.tanh(mix * g * .95); boost = np.tanh(boost * g * .9)
    fade = np.clip((total - np.arange(N) / SR) / 1.5, 0, 1)[:, None]
    return mix * fade, boost * fade, notes, dict(lead=LEAD, beat=beat, dur=total)

def chart(notes, info, gap, holds, density):
    beat = info['beat']; out = []; last = -9; busy = -9; prev_m = 0; lane = 1
    r = np.random.default_rng(int(beat * 1000))
    cand = []
    for t, d, m, acc, kind in notes: cand.append((t, d, m, acc))
    if density > 1:                       # むずかしい譜面は間を足す
        extra = []
        for (t, d, m, acc), nxt in zip(cand, cand[1:]):
            if nxt[0] - t >= beat * .95: extra.append((t + beat * .5, beat * .25, m + 2, False))
            if nxt[0] - t >= beat * 1.9: extra.append((t + beat * 1.25, beat * .25, m - 2, False))
        cand = sorted(cand + extra)
    for t, d, m, acc in cand:
        if t - last < gap - 1e-3 or t < busy - 1e-3: continue
        step = int(np.sign(m - prev_m))
        lane = int(np.clip(lane + (step if step else int(r.choice([-1, 1]))), 0, 2)); prev_m = m
        h = 0
        if holds and d >= beat * 1.45: h = round(float(min(d, beat * 3) - beat * .25), 3); busy = t + h + max(gap, beat * .5)
        out.append([round(float(t), 3), lane, h]); last = t
    return out

meta = []
for s in SONGS:
    mix, boost, notes, info = compose(s)
    for name, x, br in ((s['id'], mix, '112k'), (s['id'] + '_boost', boost, '80k')):
        pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes()
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', br, f'{OUT}/{name}.mp3'], input=pcm, check=True)
    b = info['beat']
    meta.append(dict(id=s['id'], title=s['title'], sub=s['sub'], bpm=s['bpm'], lead=round(info['lead'], 4), dur=round(info['dur'], 2),
        charts=[chart(notes, info, b * .98, False, 1), chart(notes, info, b * .49, True, 1), chart(notes, info, b * .24, True, 2)]))
    print(s['id'], round(info['dur']), [len(c) for c in meta[-1]['charts']])

# タイトル・待機中の静かな曲（譜面なし・ループ）
def ambient(name, key, prog, bpm, bars, bells):
    bar = 240 / bpm; L = bars * bar; N = int((L + 4) * SR); x = np.zeros((N, 2)); r = np.random.default_rng(int(key * 13))
    for b in range(bars):
        ch = prog[(b // 2) % 4]
        if b % 2 == 0:
            for n in ch: add(x, b * bar, pad(key + n + 12, bar * 2, 1400), .10, (n % 5 - 2) * .3)
            add(x, b * bar, bass(key + ch[0] - 24, bar * 1.8), .16)
        for i in range(8):
            if r.random() < bells: add(x, b * bar + i * bar / 8, bell(key + int(r.choice(ch)) + 24, .3), .06, r.uniform(-.7, .7))
    x = reverb(x, 3.2, .5)
    tail = x[int(L * SR):].copy(); x = x[:int(L * SR)]; x[:len(tail)] += tail[:len(x)]
    x *= .7 / max(1e-6, np.abs(x).max())
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '80k', f'{OUT}/{name}.mp3'], input=(x * 32767).astype(np.int16).tobytes(), check=True)
ambient('bgm_title', 57, AMB, 70, 16, .28)
ambient('bgm_city', 55, AMB, 64, 16, .14)
json.dump(meta, open(OUT + '/songs.json', 'w'), separators=(',', ':'), ensure_ascii=False)
