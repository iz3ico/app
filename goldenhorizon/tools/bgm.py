#!/usr/bin/env python3
"""GOLDEN HORIZON score. Original composition, rendered with VSCO 2 Community Edition (CC0) recordings.
usage: bgm.py <VSCO dir> <out.mp3>"""
import sys, re, glob, os, subprocess
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt

SR = 44100
VS = sys.argv[1]
OUT = sys.argv[2]
NAMES = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
rng = np.random.default_rng(7)


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
    # trim the silence before the bow starts
    env = np.abs(a).max(axis=1)
    start = int(np.argmax(env > env.max() * 0.03))
    return a[max(0, start - 200):]


def measure_midi(a, guess):
    """fundamental near the named note, allowing an octave naming offset"""
    m = a.mean(axis=1)
    i0 = min(len(m) // 4, SR)
    seg = m[i0:i0 + 32768]
    if len(seg) < 32768:
        seg = np.pad(seg, (0, 32768 - len(seg)))
    f = np.fft.rfft(seg * np.hanning(len(seg)), 1 << 18)
    ac = np.fft.irfft(np.abs(f) ** 2)
    best = None
    for octv in (24, 12, 0, -12):   # shortest period first: a longer one always correlates too
        hz = 440 * 2 ** ((guess + octv - 69) / 12)
        lag = SR / hz
        lo, hi = int(lag * 0.96), int(np.ceil(lag * 1.04)) + 1
        if lo < 8 or hi >= len(ac) // 2:
            continue
        v = ac[lo:hi].max() / ac[0]
        # prefer the shortest period that explains the signal
        if best is None or v > best[0] + 0.15:
            best = (v, octv)
    return guess + (best[1] if best else 0)


class Inst:
    def __init__(self, pattern, pan, gain, attack, release):
        self.pan, self.gain, self.attack, self.release = pan, gain, attack, release
        files = sorted(glob.glob(os.path.join(VS, pattern)))
        assert files, pattern
        items = []
        for p in files:
            mm = re.search(r'_(A#|C#|D#|F#|G#|[A-G])(\d)', os.path.basename(p))
            midi = NAMES[mm.group(1)] + 12 * (int(mm.group(2)) + 1)
            items.append((midi, p))
        # one octave convention per instrument: take the majority of the measurements
        offs = []
        for midi, p in items[::max(1, len(items) // 6)]:
            offs.append(measure_midi(load(p), midi) - midi)
        off = max(set(offs), key=offs.count)
        print(os.path.dirname(pattern), 'octave offset', off, offs)
        self.files = {midi + off: p for midi, p in items}
        self.cache = {}

    def sample(self, midi):
        k = min(self.files, key=lambda x: (abs(x - midi), x))
        if k not in self.cache:
            a = load(self.files[k])
            body = a[SR // 3: SR * 2]
            a = a / (np.sqrt((body ** 2).mean()) + 1e-9) * 0.1
            self.cache[k] = a
        return k, self.cache[k]

    def note(self, midi, dur, vel=1.0, sustain=True):
        k, a = self.sample(midi)
        ratio = 2 ** ((midi - k) / 12) * (1 + rng.uniform(-0.0012, 0.0012))
        n = int((dur + self.release) * SR)
        pos = np.arange(n) * ratio
        need = int(pos[-1]) + 2
        if sustain and need > len(a) - SR // 2:
            # extend a bowed/blown note by cross-fading its steady middle
            xf = SR
            lo, hi = int(len(a) * 0.25), int(len(a) * 0.80)
            loop = a[lo:hi]
            out = a[:hi].copy()
            ramp = np.linspace(0, 1, xf)[:, None]
            while len(out) < need:
                out[-xf:] = out[-xf:] * np.sqrt(1 - ramp) + loop[:xf] * np.sqrt(ramp)
                out = np.concatenate([out, loop[xf:]])
            a = out
        pos = pos[pos < len(a) - 1]
        i = pos.astype(int)
        fr = (pos - i)[:, None]
        y = a[i] * (1 - fr) + a[i + 1] * fr
        t = np.arange(len(y)) / SR
        env = np.ones(len(y))
        if sustain:
            env *= np.clip(t / self.attack, 0, 1) ** 1.4
        rel = np.clip((t - dur) / self.release, 0, 1)
        env *= (1 - rel) ** 2
        y = y * env[:, None] * vel * self.gain
        l = np.cos((self.pan + 1) * np.pi / 4)
        r = np.sin((self.pan + 1) * np.pi / 4)
        return y * np.array([l, r]) * 1.41


vln = Inst('Strings/Violin Section/susVib/*_v1.wav', -0.45, 0.80, 0.70, 1.3)
vla = Inst('Strings/Viola Section/susvib/*_v1_1.wav', -0.12, 0.66, 0.90, 1.6)
vc = Inst('Strings/Cello Section/susvib/*_v1_1.wav', 0.34, 0.80, 0.80, 1.8)
cb = Inst('Strings/Solo Contrabass/SusVib/*_v1_rr1.wav', 0.45, 0.62, 0.60, 1.6)
hn = Inst('Brass/F Horn/sus/*.wav', -0.28, 0.62, 0.35, 0.9)
fl = Inst('Woodwinds/Flute/susvib/*_1.wav', 0.10, 0.50, 0.18, 0.7)
hp = Inst('Strings/Harp/*.wav', -0.55, 0.85, 0.01, 2.5)

BEAT = 60 / 63.0
BAR = 4 * BEAT
BARS = 48
L = int(round(BARS * BAR * SR))
mix = np.zeros((L + SR * 12, 2))
wet = np.zeros_like(mix)


def put(inst, midi, beat, beats, vel=1.0, send=0.55, sustain=True):
    y = inst.note(midi, beats * BEAT, vel, sustain)
    s = int(max(0, beat * BEAT + rng.uniform(-0.012, 0.012)) * SR)
    e = min(len(mix), s + len(y))
    mix[s:e] += y[:e - s] * (1 - send * 0.45)
    wet[s:e] += y[:e - s] * send


def n(s):
    m = re.match(r'([A-G]#?)(-?\d)', s)
    return NAMES[m.group(1)] + 12 * (int(m.group(2)) + 1)


# chord: bass, cello, viola pair, violin pair
CH = {
    'D': ('D2', 'A2', 'F#3 A3', 'D4 F#4'),
    'A/C#': ('C#2', 'A2', 'E3 A3', 'C#4 E4'),
    'Bm': ('B1', 'F#2', 'D3 F#3', 'B3 D4'),
    'G': ('G1', 'D3', 'G3 B3', 'D4 G4'),
    'D/F#': ('F#1', 'D3', 'A3 D4', 'F#4 A4'),
    'Em7': ('E2', 'B2', 'D3 G3', 'B3 E4'),
    'A7s': ('A1', 'E3', 'G3 A3', 'D4 E4'),
    'A': ('A1', 'E3', 'A3 C#4', 'E4 A4'),
    'Gmaj7': ('G1', 'D3', 'F#3 B3', 'D4 F#4'),
    'F#m': ('F#1', 'C#3', 'F#3 A3', 'C#4 F#4'),
}
PROG = [
    'D', 'A/C#', 'Bm', 'G', 'D/F#', 'Em7', 'Gmaj7', 'A7s',   # dawn of the theme
    'D', 'A/C#', 'Bm', 'F#m', 'G', 'D/F#', 'Em7', 'A',       # horn
    'Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em7', 'A',              # violins rise
    'Gmaj7', 'D/F#', 'Em7', 'D/F#', 'Gmaj7', 'F#m', 'Em7', 'A7s',  # flute, open air
    'D', 'A/C#', 'Bm', 'G', 'D/F#', 'G', 'Em7', 'A',         # full
    'D', 'Gmaj7', 'D/F#', 'Gmaj7', 'Em7', 'D/F#', 'Gmaj7', 'A7s',  # settle
]
assert len(PROG) == BARS
# swell per bar
DYN = [.55, .6, .62, .66, .64, .66, .7, .68, .7, .72, .74, .76, .8, .8, .82, .86,
       .86, .9, .92, .94, .94, .98, 1.0, .96, .6, .58, .58, .6, .62, .64, .68, .76,
       1.0, 1.02, 1.06, 1.08, 1.04, 1.0, .9, .82, .66, .62, .58, .56, .54, .52, .52, .54]

for i, c in enumerate(PROG):
    bass, cello, vlas, vlns = CH[c]
    b, d = i * 4, DYN[i]
    put(cb, n(bass) + (12 if n(bass) < n('C1') + 0 else 0), b, 4.15, 0.75 * d, 0.45)
    put(vc, n(cello), b, 4.2, 0.80 * d)
    for v in vlas.split():
        put(vla, n(v), b, 4.2, 0.55 * d)
    if i >= 4 and not 24 <= i < 30:
        for v in vlns.split():
            put(vln, n(v), b, 4.2, (0.34 if 16 <= i < 40 else 0.42) * d)
    # harp: rolling arpeggios, resting while the brass carries the tune
    tones = [n(cello) + 12] + [n(v) for v in vlas.split()] + [n(v) for v in vlns.split()]
    tones.append(tones[1] + 24)
    if i < 8 or 24 <= i < 32 or i >= 40:
        pat = [0, 1, 2, 3, 4, 3, 2, 1] if i % 2 == 0 else [0, 2, 3, 4, 5, 4, 3, 2]
        for k, j in enumerate(pat):
            put(hp, tones[j], b + k * 0.5, 2.0, (0.34 if i < 40 else 0.28) * (1.0 if k else 1.25), 0.6, False)
    elif i % 2 == 0:
        for k, j in enumerate([0, 2, 3, 4, 5]):
            put(hp, tones[j], b + k * 0.09, 3.5, 0.30 * d, 0.6, False)


def line(inst, start_bar, notes, vel, send=0.6):
    b = start_bar * 4
    for tok in notes.split():
        name, dur = tok.split(':')
        dur = float(dur)
        if name != 'r':
            put(inst, n(name), b, dur * 1.04, vel * DYN[min(BARS - 1, int(b // 4))], send)
        b += dur


# the theme
A = 'F#3:2 A3:1 D4:1 C#4:3 B3:1 B3:1.5 C#4:.5 D4:2 A3:4'
B = 'B3:2 D4:1 G4:1 F#4:3 E4:1 E4:1.5 D4:.5 B3:2 C#4:4'
line(hn, 8, A + ' ' + B, 0.72)
# violins take it an octave up, then climb
line(vln, 16, 'F#5:3 E5:1 D5:2 B4:2 A4:2 D5:1 F#5:1 E5:4 F#5:2 B5:2 A5:2 G5:1 F#5:1 G5:2 F#5:1 E5:1 E5:4', 0.66)
line(vc, 16, 'D3:2 F#3:2 G3:2 B3:2 A3:4 A3:2 C#4:2 D4:4 D4:2 B3:2 G3:4 A3:4', 0.55, 0.5)
# flute alone over the harp
line(fl, 24, 'r:2 D5:1 E5:1 F#5:3 A5:1 G5:2 E5:2 F#5:4 r:1 B4:1 D5:1 F#5:1 E5:3 C#5:1 B4:2 G4:2 A4:4', 0.66, 0.7)
# everyone
T = 'F#5:2 A5:1 D6:1 C#6:3 B5:1 B5:1.5 C#6:.5 D6:2 B5:2 D6:2 A5:3 F#5:1 G5:2 B5:2 A5:2 G5:1 F#5:1 E5:4'
line(vln, 32, T, 0.60)
line(hn, 32, A + ' B3:2 D4:2 A3:3 F#3:1 B3:2 D4:2 E4:2 C#4:2', 0.80)
line(fl, 32, 'r:4 r:4 D5:2 F#5:2 G5:4 r:4 r:4 B5:2 G5:2 A5:4', 0.34)
# last words, far away
line(hn, 40, 'r:4 r:2 F#3:1 A3:1 D4:4 r:4', 0.42, 0.85)
line(fl, 44, 'r:2 B4:2 A4:3 F#4:1 G4:4 A4:4', 0.34, 0.8)

# a large, soft hall
t = np.arange(int(SR * 3.6)) / SR
ir = rng.standard_normal((len(t), 2)) * np.exp(-t * 2.1)[:, None]
ir = sosfilt(butter(2, 4600, 'low', fs=SR, output='sos'), ir, axis=0)
ir = sosfilt(butter(1, 180, 'high', fs=SR, output='sos'), ir, axis=0)
ir[:int(SR * 0.022)] *= 0
ir /= np.sqrt((ir ** 2).sum(axis=0))
for ch in range(2):
    mix[:, ch] += fftconvolve(wet[:, ch], ir[:, ch])[:len(mix)] * 0.78

# fold everything past the end back onto the beginning, so the loop has no seam
loop = mix[:L].copy()
tail = mix[L:]
loop[:len(tail)] += tail
loop = sosfilt(butter(2, 38, 'high', fs=SR, output='sos'), np.concatenate([loop[-SR:], loop]), axis=0)[SR:]
peak = np.abs(loop).max()
loop = loop / peak * 0.8
full = np.concatenate([loop[-SR // 2:], loop, loop[:SR]])
pcm = (np.tanh(full * 1.05) * 0.95).astype(np.float32).tobytes()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-',
                '-af', 'volume=0dB', '-b:a', '128k', OUT], input=pcm, check=True)
print('loop seconds', L / SR, 'bytes', os.path.getsize(OUT))
