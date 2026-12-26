// 曲と効果音の合成（サンプル単位で書くので、拍の位置がずれない）。ブラウザの Worker でも Node でも動く。
import { parseMel, songInfo } from './songs.js';

const TAU = Math.PI * 2;
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
export const degToMidi = (root, mode, d) => {
  const sc = mode === 'minor' ? MIN : MAJ;
  const o = Math.floor(d / 7);
  return root + o * 12 + sc[d - o * 7];
};
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

function noiseGen(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 2147483648 - 1; };
}
const blep = (t, dt) => {
  if (t < dt) { const x = t / dt; return x + x - x * x - 1; }
  if (t > 1 - dt) { const x = (t - 1) / dt; return x * x + x + x + 1; }
  return 0;
};

class Bus {
  constructor(n) { this.L = new Float32Array(n); this.R = new Float32Array(n); this.n = n; }
  add(buf, at, gain = 1, pan = 0) {
    const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
    const s = Math.round(at), len = Math.min(buf.length, this.n - s);
    for (let i = Math.max(0, -s); i < len; i++) { this.L[s + i] += buf[i] * gl; this.R[s + i] += buf[i] * gr; }
  }
}

// ---- 単発の音 ----
export function makeKick(sr, punch = 1) {
  const n = Math.round(sr * 0.34), b = new Float32Array(n);
  let ph = 0; const nz = noiseGen(7);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const f = 47 + 118 * Math.exp(-t * 34) + 60 * Math.exp(-t * 260);
    ph += f / sr;
    const env = Math.min(1, t * 900) * Math.exp(-t * 9) * (1 - Math.pow(i / n, 6));
    b[i] = Math.tanh(Math.sin(TAU * ph) * 1.7 * punch) * env * 0.9 + (t < 0.004 ? nz() * 0.25 * (1 - t / 0.004) : 0);
  }
  return b;
}
export function makeClap(sr) {
  const n = Math.round(sr * 0.24), b = new Float32Array(n), nz = noiseGen(31);
  let lp = 0, hp = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, x = nz();
    lp += (x - lp) * 0.55; hp += (lp - hp) * 0.14;
    let env = 0;
    for (const o of [0, 0.011, 0.022]) if (t >= o) env = Math.max(env, Math.exp(-(t - o) * 110));
    env = Math.max(env, t > 0.022 ? 0.55 * Math.exp(-(t - 0.022) * 19) : 0);
    ph += 190 / sr;
    b[i] = (lp - hp) * env * 1.5 + Math.sin(TAU * ph) * Math.exp(-t * 28) * 0.3;
  }
  return b;
}
export function makeHat(sr, dur, seed = 5) {
  const n = Math.round(sr * dur), b = new Float32Array(n), nz = noiseGen(seed);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) {
    const x = nz(); const h1 = x - p1; p1 = x; const h2 = h1 - p2; p2 = h1;
    b[i] = h2 * 0.28 * Math.exp(-i / n * 5.5) * Math.min(1, i / 20);
  }
  return b;
}
function makeImpact(sr) {
  const n = Math.round(sr * 2.2), b = new Float32Array(n), nz = noiseGen(99);
  let lp = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    ph += (38 + 60 * Math.exp(-t * 6)) / sr;
    lp += (nz() - lp) * (0.02 + 0.4 * Math.exp(-t * 5));
    b[i] = Math.sin(TAU * ph) * Math.exp(-t * 2.6) * 0.6 + lp * Math.exp(-t * 2.2) * 0.45;
  }
  return b;
}
function makeRiser(sr, dur) {
  const n = Math.round(sr * dur), b = new Float32Array(n), nz = noiseGen(123);
  let low = 0, band = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const f = 2 * Math.sin(Math.PI * Math.min(9000, 300 + 8500 * k * k) / sr);
    low += f * band; const high = nz() - low - 0.35 * band; band += f * high;
    b[i] = band * k * k * 0.22 * Math.min(1, (n - i) / (sr * 0.02));
  }
  return b;
}

// ---- 音程のある音（フィルターつきのシンセ） ----
export function tone(sr, o) {
  const { f, dur, wave = 'saw', a = 0.004, d = 0.2, s = 0.6, r = 0.05, cut = 6000, cutEnv = 0, cutDecay = 0.15, q = 0.7, voices = 1, detune = 0.012, fm = 0, fmRatio = 2, fmDecay = 0.1, bend = 0 } = o;
  const n = Math.round(sr * (dur + r)), b = new Float32Array(n);
  const ph = [], dt = [];
  for (let v = 0; v < voices; v++) {
    ph.push((v * 0.618 + 0.13) % 1);
    dt.push(f * (voices > 1 ? 1 + detune * (v / (voices - 1) * 2 - 1) : 1) / sr);
  }
  let low = 0, band = 0, mph = 0;
  const damp = 1 / q, norm = 1 / Math.sqrt(voices);
  let fc = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let env = t < a ? t / a : s + (1 - s) * Math.exp(-(t - a) / d);
    if (t > dur) env *= Math.max(0, 1 - (t - dur) / r);
    const bm = bend ? 1 + bend * Math.exp(-t * 30) : 1;
    let x = 0;
    if (wave === 'sine' || wave === 'fm') {
      mph += f * fmRatio / sr;
      const mod = fm ? Math.sin(TAU * mph) * fm * Math.exp(-t / fmDecay) : 0;
      ph[0] += dt[0] * bm; x = Math.sin(TAU * ph[0] + mod);
    } else {
      for (let v = 0; v < voices; v++) {
        const step = dt[v] * bm;
        let p = ph[v] + step; if (p >= 1) p -= 1; ph[v] = p;
        if (wave === 'saw') x += 2 * p - 1 - blep(p, step);
        else if (wave === 'square') x += (p < 0.5 ? 1 : -1) + blep(p, step) - blep((p + 0.5) % 1, step);
        else x += 4 * Math.abs(p - 0.5) - 1;
      }
      x *= norm;
    }
    if (cut < 18000) {
      if ((i & 15) === 0) fc = 2 * Math.sin(Math.PI * Math.min(sr / 6.5, cut + cutEnv * Math.exp(-t / cutDecay)) / sr);
      low += fc * band; const high = x - low - damp * band; band += fc * high;
      x = low;
    }
    b[i] = x * env;
  }
  return b;
}

// ---- 残響とやまびこ ----
function reverb(bus, sr, wet) {
  const out = new Bus(bus.n);
  const combs = [[1557, 1617, 1491, 1422], [1580, 1640, 1514, 1445]];
  for (let ch = 0; ch < 2; ch++) {
    const src = ch ? bus.R : bus.L, dst = ch ? out.R : out.L;
    for (const len0 of combs[ch]) {
      const len = Math.round(len0 * sr / 44100), buf = new Float32Array(len);
      let idx = 0, lp = 0;
      for (let i = 0; i < bus.n; i++) {
        const y = buf[idx];
        lp += (y - lp) * 0.55;
        buf[idx] = src[i] + lp * 0.80;
        if (++idx === len) idx = 0;
        dst[i] += y * 0.25;
      }
    }
    for (const len0 of [225, 556]) {
      const len = Math.round((len0 + ch * 23) * sr / 44100), buf = new Float32Array(len);
      let idx = 0;
      for (let i = 0; i < bus.n; i++) {
        const y = buf[idx], x = dst[i];
        buf[idx] = x + y * 0.5; dst[i] = y - x * 0.5;
        if (++idx === len) idx = 0;
      }
    }
    for (let i = 0; i < bus.n; i++) dst[i] *= wet;
  }
  return out;
}
function pingpong(bus, sr, delay, fb, wet) {
  const out = new Bus(bus.n);
  const len = Math.round(delay * sr), bl = new Float32Array(len), br = new Float32Array(len);
  let idx = 0;
  for (let i = 0; i < bus.n; i++) {
    const l = bl[idx], r = br[idx];
    bl[idx] = (bus.L[i] + bus.R[i]) * 0.5 + r * fb;
    br[idx] = l * fb;
    out.L[i] = l * wet; out.R[i] = r * wet;
    if (++idx === len) idx = 0;
  }
  return out;
}

// ---- 曲 ----
export function renderSong(song, sr = 44100) {
  const info = songInfo(song);
  const { spb } = info;
  const s16 = spb / 4;
  const n = Math.round(info.duration * sr);
  const drum = new Bus(n), music = new Bus(n), leadB = new Bus(n), sendR = new Bus(n), sendD = new Bus(n), fx = new Bus(n);
  const kick = makeKick(sr), clap = makeClap(sr), hat = makeHat(sr, 0.05), open = makeHat(sr, 0.22, 17), impact = makeImpact(sr);
  const kickTimes = [], cache = new Map();
  const T = (bar, step) => {
    const sw = (step % 4 === 2) ? (song.drums.swing || 0) : 0;
    return (bar * 16 + step + sw) * s16 * sr;
  };
  const note = (key, opts) => {
    let b = cache.get(key);
    if (!b) { b = tone(sr, opts); cache.set(key, b); }
    return b;
  };
  const mel = {};
  for (const k of Object.keys(song.mel)) mel[k] = parseMel(song.mel[k]);
  const leadOnsets = [];

  const playLead = (bar, step, midi, len, gain, kind, pan = 0) => {
    const dur = len * s16 * 0.95;
    let o;
    if (kind === 'square') o = { wave: 'square', voices: 2, detune: 0.006, cut: 2600, cutEnv: 3800, cutDecay: 0.09, d: 0.16, s: 0.45, r: 0.07 };
    else if (kind === 'saw') o = { wave: 'saw', voices: 3, detune: 0.009, cut: 2800, cutEnv: 4200, cutDecay: 0.12, d: 0.22, s: 0.5, r: 0.08 };
    else if (kind === 'super') o = { wave: 'saw', voices: 5, detune: 0.016, cut: 4800, cutEnv: 2500, cutDecay: 0.2, d: 0.3, s: 0.65, r: 0.12 };
    else if (kind === 'bubble') o = { wave: 'fm', fm: 2.6, fmRatio: 2, fmDecay: 0.05, bend: -0.18, cut: 20000, d: 0.14, s: 0.3, r: 0.08 };
    else o = { wave: 'fm', fm: 1.8, fmRatio: 3.5, fmDecay: 0.3, cut: 20000, d: 0.4, s: 0.1, r: 0.3 };
    const b = note(kind + midi + '_' + len, { f: hz(midi), dur, ...o });
    const at = T(bar, step);
    leadB.add(b, at, gain, pan);
    sendD.add(b, at, gain * 0.34);
    sendR.add(b, at, gain * 0.22);
  };

  let barNo = 0;
  for (const [name, bars] of song.sections) {
    const prog = song.prog[name];
    const big = name === 'chorus' || name === 'last';
    for (let i = 0; i < bars; i++, barNo++) {
      const bar = barNo;
      const chordDeg = prog[i % prog.length];
      const chord = [0, 2, 4].map(k => degToMidi(song.root, song.mode, chordDeg + k));
      const rootMidi = degToMidi(song.root, song.mode, chordDeg);
      const lastBar = i === bars - 1;
      // ドラム
      let kicks = song.drums.kick;
      if (name === 'intro') kicks = i < 2 ? [] : [0, 8];
      if (name === 'break') kicks = [];
      if (name === 'verseB' && lastBar) kicks = [0, 4];
      if (name === 'outro') kicks = i < 2 ? [0, 4, 8, 12] : i === 2 ? [0, 8] : [];
      for (const st of kicks) { drum.add(kick, T(bar, st), 0.92); kickTimes.push((bar * 16 + st) * s16); }
      const hasSnare = !['intro', 'break'].includes(name) && !(name === 'outro' && i > 1) && !(name === 'verseB' && lastBar);
      if (hasSnare) for (const st of song.drums.snare) { drum.add(clap, T(bar, st), big || name === 'drop' ? 0.55 : 0.42); sendR.add(clap, T(bar, st), 0.12); }
      if (name !== 'break' && !(name === 'outro' && i > 2)) {
        for (const st of song.drums.hat) drum.add(st % 4 === 2 && (big || name === 'drop') ? open : hat, T(bar, st), st % 4 === 2 ? 0.34 : 0.22, (st % 8 < 4 ? 0.25 : -0.25));
        if (big || name === 'drop') for (let st = 1; st < 16; st += 2) drum.add(hat, T(bar, st), 0.12, st % 4 === 1 ? -0.4 : 0.4);
      }
      if (name === 'verseB' && lastBar) for (let st = 4; st < 16; st += st < 8 ? 2 : 1) drum.add(clap, T(bar, st), 0.18 + st * 0.022);
      // ベース
      if (name !== 'intro' && name !== 'break' && !(name === 'outro' && i > 2)) {
        const pat = name === 'verseB' ? [0, 2, 4, 6, 8, 10, 12, 14] : song.bass;
        for (let k = 0; k < pat.length; k++) {
          const st = pat[k];
          const m = rootMidi - 24 + ((name === 'drop' || big) && k % 3 === 2 ? 12 : 0);
          const nx = k + 1 < pat.length ? pat[k + 1] : 16;
          const len = Math.min(3, nx - st);
          const b = note('bs' + m + '_' + len + (name === 'drop' ? 'd' : ''), { f: hz(m), dur: len * s16 * 0.9, wave: 'saw', voices: 2, detune: 0.004, cut: name === 'drop' ? 300 : 420, cutEnv: name === 'drop' ? 2600 : 1400, cutDecay: 0.08, q: name === 'drop' ? 2.6 : 1.1, d: 0.2, s: 0.7, r: 0.03 });
          music.add(b, T(bar, st), 0.34);
          const sub = note('sub' + m + '_' + len, { f: hz(m), dur: len * s16 * 0.9, wave: 'sine', cut: 20000, d: 0.3, s: 0.8, r: 0.03 });
          music.add(sub, T(bar, st), 0.26);
        }
      }
      // 和音
      if (name === 'intro' || name === 'break' || name === 'verseB' || big || name === 'outro') {
        const open2 = name === 'intro' ? 500 + i * 650 : name === 'verseB' ? 900 + (i / bars) * 3500 : name === 'break' ? 1800 : 3600;
        chord.forEach((m, k) => {
          const b = note('pad' + m + '_' + Math.round(open2), { f: hz(m), dur: 16 * s16 * 0.98, wave: 'saw', voices: big ? 5 : 3, detune: 0.014, cut: open2, a: 0.04, d: 1.5, s: 0.75, r: 0.2 });
          music.add(b, T(bar, 0), big ? 0.085 : 0.1, (k - 1) * 0.5);
          sendR.add(b, T(bar, 0), 0.035);
        });
      }
      if (name === 'verseA' || name === 'chorus' || name === 'last' || name === 'drop') {
        const hits = song.chord === 'stab' ? [2, 6, 10, 14] : [0, 3, 6, 10, 13];
        chord.forEach((m, k) => {
          const b = note('stab' + m, { f: hz(m + 12), dur: s16 * 1.4, wave: song.chord === 'stab' ? 'square' : 'saw', voices: 3, detune: 0.012, cut: 1500, cutEnv: 3000, cutDecay: 0.07, d: 0.09, s: 0.25, r: 0.08 });
          for (const st of hits) { music.add(b, T(bar, st), name === 'drop' ? 0.05 : 0.075, (k - 1) * 0.6); sendR.add(b, T(bar, st), 0.018); }
        });
      }
      // 分散和音
      if (name === 'intro' || name === 'last' || name === 'break' || (name === 'chorus' && i % 2 === 1)) {
        const every = name === 'break' ? 2 : 1;
        for (let st = 0; st < 16; st += every) {
          const m = chord[[0, 1, 2, 1][(st / every) % 4 | 0]] + 12 + (st % 8 >= 4 ? 12 : 0);
          const b = note('arp' + m, { f: hz(m), dur: s16 * 0.8, wave: 'tri', cut: 7000, d: 0.08, s: 0.2, r: 0.06 });
          music.add(b, T(bar, st), name === 'intro' ? 0.055 + i * 0.012 : 0.055, st % 2 ? 0.6 : -0.6);
          sendD.add(b, T(bar, st), 0.02);
        }
      }
      // メロディ
      const mk = name === 'last' ? 'chorus' : name === 'break' ? 'verseA' : name === 'outro' ? (i < 2 ? 'chorus' : null) : mel[name] ? name : null;
      if (mk) {
        const line = mel[mk][i % mel[mk].length];
        for (const [st, deg, len] of line) {
          const midi = degToMidi(song.root, song.mode, deg);
          if (name === 'break') { if (st % 4 === 0) playLead(bar, st, midi + 12, len, 0.1, 'bell'); }
          else {
            const g = name === 'verseA' || name === 'verseB' ? 0.17 : name === 'drop' ? 0.2 : 0.19;
            const kind = name === 'drop' ? (song.lead === 'bubble' ? 'bubble' : 'square') : name === 'verseA' && song.lead === 'super' ? 'square' : song.lead;
            playLead(bar, st, midi, len, g, kind);
            if (name === 'last') playLead(bar, st, midi + 12, len, 0.07, 'bell', 0.35);
          }
          leadOnsets.push(bar * 4 + st / 4);
        }
      }
      if (i === 0 && (big || name === 'drop')) { fx.add(impact, T(bar, 0), 0.55); }
      if (lastBar && (name === 'verseB' || name === 'break' || name === 'chorus')) {
        const d = name === 'chorus' ? spb * 2 : spb * 4;
        fx.add(makeRiser(sr, d), T(bar + 1, 0) - d * sr, 0.8);
      }
    }
  }
  // しめの和音
  {
    const chord = [0, 2, 4, 7].map(k => degToMidi(song.root, song.mode, k));
    for (const m of chord) { const b = tone(sr, { f: hz(m), dur: 1.0, wave: 'saw', voices: 5, detune: 0.014, cut: 3200, d: 0.6, s: 0.4, r: 0.8 }); music.add(b, T(info.bars, 0), 0.09); sendR.add(b, T(info.bars, 0), 0.08); }
    drum.add(kick, T(info.bars, 0), 0.9); fx.add(impact, T(info.bars, 0), 0.4);
  }

  // キックに合わせて伴奏を少し下げる
  const duck = new Float32Array(n).fill(1);
  for (const t of kickTimes) {
    const a = Math.round(t * sr), len = Math.round(spb * 0.62 * sr);
    for (let i = 0; i < len && a + i < n; i++) { const k = i / len; duck[a + i] = Math.min(duck[a + i], 0.3 + 0.7 * k * k); }
  }
  const rv = reverb(sendR, sr, 0.5), dl = pingpong(sendD, sr, spb * 0.75, 0.38, 0.55);
  const L = new Float32Array(n), R = new Float32Array(n);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const d = duck[i];
    const l = drum.L[i] + (music.L[i] + leadB.L[i] * 0.95) * d + (rv.L[i] + dl.L[i]) * (0.5 + 0.5 * d) + fx.L[i] * 0.7;
    const r = drum.R[i] + (music.R[i] + leadB.R[i] * 0.95) * d + (rv.R[i] + dl.R[i]) * (0.5 + 0.5 * d) + fx.R[i] * 0.7;
    L[i] = Math.tanh(l * 0.95); R[i] = Math.tanh(r * 0.95);
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const g = 0.89 / (peak || 1);
  for (let i = 0; i < n; i++) { L[i] *= g; R[i] *= g; }
  // 画面の演出用：1/60秒ごとの低音・中音・高音の強さ
  const hop = Math.round(sr / 60), frames = Math.ceil(n / hop);
  const env = { low: new Float32Array(frames), mid: new Float32Array(frames), high: new Float32Array(frames) };
  const srcs = { low: drum, mid: leadB, high: music };
  for (const k of Object.keys(env)) {
    let max = 1e-6;
    for (let f = 0; f < frames; f++) {
      let s = 0; const a = f * hop, b = Math.min(n, a + hop);
      for (let i = a; i < b; i += 2) s += srcs[k].L[i] * srcs[k].L[i];
      env[k][f] = Math.sqrt(s / hop * 2); max = Math.max(max, env[k][f]);
    }
    for (let f = 0; f < frames; f++) env[k][f] /= max;
  }
  return { L, R, sr, env, leadOnsets: [...new Set(leadOnsets)].sort((a, b) => a - b), duration: n / sr };
}

// ---- 効果音 ----
export function renderSfx(sr = 44100) {
  const mk = dur => new Float32Array(Math.round(sr * dur));
  const mix = (dst, src, at, g) => { const s = Math.round(at * sr); for (let i = 0; i < src.length && s + i < dst.length; i++) dst[s + i] += src[i] * g; return dst; };
  const nz = noiseGen(77);
  const sweep = (dur, f0, f1, k, wave) => {
    const b = mk(dur); let ph = 0;
    for (let i = 0; i < b.length; i++) { const t = i / sr; ph += (f1 + (f0 - f1) * Math.exp(-t * k)) / sr; const x = Math.sin(TAU * ph); b[i] = (wave ? Math.tanh(x * 3) : x) * Math.exp(-t * 4 / dur) * Math.min(1, i / 30); }
    return b;
  };
  const noise = (dur, k, hpK) => { const b = mk(dur); let p = 0; for (let i = 0; i < b.length; i++) { const x = nz(); b[i] = (x - p * hpK) * Math.exp(-i / sr * k); p = x; } return b; };
  const bell = (f, dur, g = 1) => tone(sr, { f, dur: dur * 0.6, wave: 'fm', fm: 1.1, fmRatio: 3, fmDecay: 0.08, cut: 20000, d: dur * 0.25, s: 0.0, r: dur * 0.4 }).map(v => v * g);
  const out = {};
  out.shot = mix(mix(sweep(0.13, 1900, 260, 38, true), noise(0.05, 90, 0.9), 0, 0.5), sweep(0.1, 220, 70, 30), 0, 0.7).map(v => v * 0.55);
  out.dry = mix(mk(0.12), noise(0.05, 120, 0.6), 0, 0.3);
  out.hit = mix(mix(mk(0.22), noise(0.12, 34, 0.95), 0, 0.45), sweep(0.18, 900, 420, 18), 0, 0.5);
  out.great = mix(mix(mk(0.3), out.hit, 0, 0.7), bell(1568, 0.26, 0.4), 0, 1);
  out.perfect = mix(mix(mix(mix(mk(0.55), out.hit, 0, 0.6), bell(2093, 0.3, 0.42), 0, 1), bell(2637, 0.34, 0.34), 0.035, 1), bell(3136, 0.36, 0.22), 0.07, 1);
  out.miss = mix(mk(0.26), sweep(0.24, 260, 90, 10), 0, 0.5);
  out.burst = mix(mix(mix(mk(0.9), noise(0.6, 7, 0.7), 0, 0.35), sweep(0.5, 500, 60, 8), 0, 0.6), bell(1760, 0.7, 0.3), 0.04, 1);
  [10, 30, 50, 100].forEach((c, k) => {
    const b = mk(0.9 + k * 0.2);
    const notes = [1047, 1319, 1568, 2093, 2637, 3136].slice(0, 3 + k);
    notes.forEach((f, i) => mix(b, bell(f, 0.4 + k * 0.08, 0.26), i * 0.055, 1));
    if (k >= 1) mix(b, noise(0.7, 6, 0.95), 0.02, 0.1 + k * 0.03);
    if (k >= 2) mix(b, sweep(0.6, 90, 220, 3), 0, 0.3);
    out['combo' + c] = b;
  });
  out.ui = mix(mk(0.09), bell(1400, 0.09, 0.45), 0, 1);
  out.hover = mix(mk(0.05), sweep(0.05, 2400, 2000, 40), 0, 0.14);
  out.decide = mix(mix(mk(0.4), bell(880, 0.25, 0.4), 0, 1), bell(1320, 0.3, 0.4), 0.07, 1);
  out.count = mix(mk(0.14), bell(880, 0.14, 0.6), 0, 1);
  out.go = mix(mk(0.4), bell(1760, 0.38, 0.6), 0, 1);
  out.click = mix(mk(0.08), sweep(0.06, 1600, 1500, 40), 0, 0.7);
  out.rank = mix(mix(mix(mix(mk(1.6), bell(784, 0.8, 0.35), 0, 1), bell(988, 0.8, 0.35), 0.1, 1), bell(1175, 0.9, 0.35), 0.2, 1), bell(1568, 1.2, 0.4), 0.32, 1);
  return out;
}
