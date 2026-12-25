/* ===== AudioManager：BGM・ひづめ・歓声・効果音はすべてその場で合成、実況は端末の日本語音声 ===== */
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return 12 * (+m[3] + 1) + N[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const hz = m => 440 * 2 ** ((m - 69) / 12);
const chord = s => s.split(' ').map(midi);
/* mel: 1小節=8つの八分音符。'-'は伸ばし、'.'は休み */
const SONGS = {
  menu: { bpm: 112, ch: ['C3 E4 G4', 'G2 D4 G4', 'A2 C4 E4', 'F2 C4 F4'], mel: ['G4 . C5 . E5 - D5 C5', 'D5 - - G4 B4 - D5 .', 'E5 . E5 F5 E5 - C5 .', 'A4 - C5 - F5 E5 D5 .', 'G4 . C5 . E5 - G5 E5', 'D5 - G5 - F5 E5 D5 .', 'C5 E5 A5 - G5 - E5 .', 'F5 E5 D5 B4 C5 - - .'], lead: 'brass', drum: 'march' },
  paddock: { bpm: 84, ch: ['F3 A3 C4', 'D3 F3 A3', 'Bb2 D3 F3', 'C3 E3 G3'], mel: ['A4 - - C5 F5 - E5 -', 'D5 - - - A4 - . .', 'Bb4 - D5 - F5 - G5 F5', 'E5 - - - C5 - . .'], lead: 'flute', drum: null },
  race: { bpm: 148, ch: ['D3 F4 A4', 'Bb2 F4 Bb4', 'C3 E4 G4', 'A2 E4 A4'], mel: ['D5 . D5 E5 F5 . A5 .', 'G5 F5 E5 F5 D5 - . .', 'E5 . E5 F5 G5 . C6 .', 'A5 - G5 F5 E5 - C#5 .'], lead: 'brass', drum: 'gallop' },
  final: { bpm: 168, ch: ['E3 G4 B4', 'F3 A4 C5', 'G3 B4 D5', 'B2 F#4 B4'], mel: ['E5 E5 G5 E5 B5 - A5 G5', 'F5 F5 A5 F5 C6 - B5 A5', 'G5 G5 B5 G5 D6 - C6 B5', 'B5 - A5 - F#5 - D#5 -'], lead: 'brass', drum: 'gallop', tension: true },
  win: { bpm: 120, ch: ['C3 E4 G4', 'F3 A4 C5', 'G3 B4 D5', 'C3 E4 G4'], mel: ['C5 E5 G5 C6 - - G5 -', 'A5 - F5 A5 C6 - - .', 'B5 G5 D5 G5 B5 - D6 -', 'C6 - - - G5 - C6 .'], lead: 'brass', drum: 'march' },
  lose: { bpm: 76, ch: ['A2 C4 E4', 'D3 F4 A4', 'E3 G#4 B4', 'A2 C4 E4'], mel: ['E5 - - D5 C5 - - .', 'F5 - E5 - D5 - - .', 'B4 - C5 - D5 - B4 -', 'A4 - - - - - . .'], lead: 'flute', drum: null },
};

export class AudioManager {
  constructor(set) { this.set = set; this.ctx = null; this.scene = null; this.want = null; this.hoofT = 0; this.packT = 0; this.excite = .2; }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    const comp = c.createDynamicsCompressor(); comp.connect(c.destination);
    this.bgmG = c.createGain(); this.seG = c.createGain(); this.bgmG.connect(comp); this.seG.connect(comp);
    const len = c.sampleRate * 2, buf = this.noise = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    /* 歓声：帯域をしぼったノイズを2層 */
    this.crowdG = c.createGain(); this.crowdG.gain.value = 0; this.crowdG.connect(this.seG);
    for (const [f, q, lf] of [[520, .7, .23], [1400, 1.1, .41]]) {
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      const g = c.createGain(); g.gain.value = .5;
      const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = lf; lg.gain.value = .18; l.connect(lg); lg.connect(g.gain); l.start();
      s.connect(bp); bp.connect(g); g.connect(this.crowdG); s.start(0, Math.random());
    }
    this.apply();
    setInterval(() => this.schedule(), 90);
    if (this.want) { const w = this.want; this.want = null; this.music(w); }
  }
  apply() { if (!this.ctx) return; this.bgmG.gain.value = this.set.bgm * .5; this.seG.gain.value = this.set.se; }

  tone(t, f, dur, { type = 'sine', vol = .2, a = .01, r = .08, cut, out, slide, detune } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    if (detune) o.detune.value = detune;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, t + Math.max(a, dur - r)); g.gain.linearRampToValueAtTime(0, t + dur + r);
    let n = o;
    if (cut) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(cut * .5, t); lp.frequency.linearRampToValueAtTime(cut, t + a * 2); o.connect(lp); n = lp; }
    n.connect(g); g.connect(out || this.seG); o.start(t); o.stop(t + dur + r + .02);
  }
  hiss(t, dur, { f = 1000, q = 1, vol = .2, type = 'bandpass', out, a = .002 } = {}) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise;
    const bp = c.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(bp); bp.connect(g); g.connect(out || this.seG); s.start(t, Math.random()); s.stop(t + dur + .02);
  }

  music(name) {
    if (!this.ctx) { this.want = name; return; }
    if (name === this.scene) return;
    this.scene = name; this.step = 0;
    if (this.songG) { const g = this.songG; g.gain.setTargetAtTime(0, this.ctx.currentTime, .12); setTimeout(() => g.disconnect(), 900); }
    this.songG = null; if (!name) return;
    this.songG = this.ctx.createGain(); this.songG.connect(this.bgmG); this.nextT = this.ctx.currentTime + .15;
  }
  inst(kind, t, m, dur, vol) {
    const out = this.songG, f = hz(m);
    if (kind === 'brass') { for (const d of [-7, 7]) this.tone(t, f, dur, { type: 'sawtooth', vol: vol * .5, a: .03, cut: 2600, out, detune: d }); }
    else if (kind === 'flute') { this.tone(t, f, dur, { type: 'triangle', vol: vol * 1.1, a: .08, r: .2, out }); this.tone(t, f * 2, dur, { vol: vol * .18, a: .1, out }); }
    else if (kind === 'string') { for (const d of [-9, 9]) this.tone(t, f, dur, { type: 'sawtooth', vol: vol * .4, a: .25, r: .3, cut: 1500, out, detune: d }); }
    else if (kind === 'bass') this.tone(t, f, dur, { type: 'triangle', vol, a: .01, out });
  }
  schedule() {
    const c = this.ctx; if (!c || !this.songG || c.state !== 'running') return;
    const s = SONGS[this.scene], e = 60 / s.bpm / 2;
    if (this.nextT < c.currentTime) this.nextT = c.currentTime + .05;
    while (this.nextT < c.currentTime + .35) {
      const t = this.nextT, i = this.step, beat = i % 8, bar = i / 8 | 0, ch = chord(s.ch[bar % s.ch.length]), mel = s.mel[bar % s.mel.length].split(' '), out = this.songG;
      const nt = mel[beat];
      if (nt !== '.' && nt !== '-') { let n = 1; while (mel[beat + n] === '-') n++; this.inst(s.lead, t, midi(nt), e * n * .95, .13); }
      if (beat === 0) for (const m of ch.slice(1)) this.inst('string', t, m, e * 7.6, .07);
      if (beat % 2 === 0) this.inst('bass', t, ch[0] - (beat % 4 ? -7 : 0), e * 1.4, .22);
      if (s.drum === 'march') {
        if (beat % 4 === 0) this.tone(t, 90, .16, { slide: 45, vol: .4, out });
        if (beat === 2 || beat === 6 || beat === 7) this.hiss(t, .11, { f: 2400, vol: .12, out });
        if (beat === 0 && bar % 4 === 0) this.hiss(t, 1.2, { f: 6000, type: 'highpass', vol: .12, out });
      } else if (s.drum === 'gallop') {
        if (beat % 2 === 0) this.tone(t, 95, .13, { slide: 45, vol: .42, out });
        this.hiss(t, .06, { f: 3200, vol: beat % 2 ? .09 : .05, out });
        this.hiss(t + e * .5, .05, { f: 3200, vol: .045, out });
        if (s.tension) { this.tone(t, hz(ch[1] + 12), e * .4, { type: 'sawtooth', vol: .035, cut: 3000, out }); this.tone(t + e * .5, hz(ch[2] + 12), e * .4, { type: 'sawtooth', vol: .035, cut: 3000, out }); }
      }
      this.step++; this.nextT += e;
    }
  }

  /* ひづめ：速さに合わせた間隔。ground で音色が変わる */
  clop(t, vol, ground) {
    const f = ground === 'snow' ? 500 : ground === 'dirt' ? 750 : 1100;
    this.hiss(t, .07, { f: f * (.85 + Math.random() * .3), q: 1.6, vol: vol * .9 });
    this.tone(t, ground === 'snow' ? 90 : 140, .06, { slide: 55, vol: vol * .55 });
  }
  hooves(dt, speed, ground, packSpeed) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (speed > .4) {
      this.hoofT -= dt;
      if (this.hoofT <= 0) {
        const gallop = speed > 8, per = 1 / (gallop ? 1.55 + speed * .085 : 1.6 + speed * .16);
        this.hoofT = per;
        const off = gallop ? [0, .1, .24, .34] : [0, .25, .5, .75];
        off.forEach(o => this.clop(t + .02 + o * per, gallop ? .2 : .1, ground));
      }
    }
    if (packSpeed > 6) {
      this.packT -= dt;
      if (this.packT <= 0) { this.packT = .045 + Math.random() * .04; this.hiss(t, .09, { f: 260 + Math.random() * 220, q: .8, vol: .09 }); }
    }
  }
  crowd(level, dt) {
    if (!this.ctx) return;
    this.excite += (level - this.excite) * Math.min(1, dt * 1.6);
    this.crowdG.gain.value = this.excite * .36;
  }

  sfx(name) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + .01;
    switch (name) {
      case 'hover': this.tone(t, 900, .03, { vol: .05 }); break;
      case 'click': this.tone(t, 620, .05, { type: 'triangle', vol: .18 }); this.tone(t + .05, 930, .07, { type: 'triangle', vol: .16 }); break;
      case 'coin': [1318, 1760].forEach((f, i) => this.tone(t + i * .07, f, .12, { type: 'square', vol: .06, cut: 4000 })); break;
      case 'count': this.tone(t, 660, .18, { type: 'square', vol: .1, cut: 2500 }); break;
      case 'gate': this.hiss(t, .35, { f: 1800, q: .6, vol: .7 }); [180, 247, 392].forEach(f => this.tone(t, f, .25, { type: 'square', vol: .1, cut: 1800, r: .3 })); this.tone(t, 880, .5, { type: 'square', vol: .09 }); break;
      case 'fanfare': [['G4', 0, .14], ['G4', .16, .14], ['G4', .32, .14], ['C5', .48, .34], ['E5', .86, .16], ['C5', 1.04, .16], ['G5', 1.22, .7]].forEach(([n, o, d]) => { const f = hz(midi(n)); for (const k of [1, .5]) this.tone(t + o, f * k, d, { type: 'sawtooth', vol: .1, a: .02, cut: 3000 }); }); break;
      case 'goal': [784, 988, 1175, 1568].forEach((f, i) => this.tone(t + i * .06, f, .45, { type: 'triangle', vol: .16, r: .4 })); this.hiss(t, 1.4, { f: 5000, type: 'highpass', vol: .18 }); break;
      case 'trophy': [1047, 1319, 1568, 2093, 2637].forEach((f, i) => { this.tone(t + i * .11, f, .5, { vol: .12, r: .6 }); this.tone(t + i * .11, f * 2.01, .2, { vol: .04 }); }); break;
      case 'event': this.tone(t, 300, .35, { type: 'sawtooth', slide: 1200, vol: .09, cut: 3000 }); this.hiss(t, .4, { f: 2500, vol: .12, a: .2 }); break;
      case 'cheer': for (let i = 0; i < 14; i++) this.hiss(t + i * .06, .7, { f: 600 + Math.random() * 1500, q: 2, vol: .09, a: .2 }); break;
      case 'boing': this.tone(t, 190, .28, { type: 'triangle', slide: 620, vol: .22 }); break;
      case 'slip': this.tone(t, 1500, .45, { type: 'sine', slide: 260, vol: .18 }); this.hiss(t, .2, { f: 3000, vol: .15 }); break;
      case 'giant': [110, 147, 196, 262].forEach((f, i) => this.tone(t + i * .12, f, .3, { type: 'sawtooth', vol: .13, cut: 1400 })); this.hiss(t + .5, .5, { f: 120, q: 1, vol: .6 }); break;
      case 'rocket': this.hiss(t, 1.8, { f: 700, q: .7, vol: .6, a: .25 }); this.tone(t, 200, 1.6, { type: 'sawtooth', slide: 900, vol: .07, cut: 2000 }); break;
      case 'ufo': for (let i = 0; i < 14; i++) this.tone(t + i * .13, i % 2 ? 880 : 620, .13, { vol: .12, slide: i % 2 ? 620 : 880 }); break;
      case 'banana': this.tone(t, 700, .12, { type: 'square', vol: .08, cut: 2500 }); this.tone(t + .14, 520, .18, { type: 'square', vol: .08, cut: 2500 }); break;
      case 'melon': for (let i = 0; i < 16; i++) this.hiss(t + i * .11, .16, { f: 90 + (i % 2) * 60, q: 1, vol: .55 }); break;
      case 'tornado': this.hiss(t, 2.6, { f: 500, q: 4, vol: .35, a: .6 }); this.hiss(t + .2, 2.4, { f: 1300, q: 6, vol: .18, a: .5 }); break;
      case 'carrot': [1047, 1319, 1568, 1976, 2349, 2637].forEach((f, i) => this.tone(t + i * .07, f, .2, { type: 'triangle', vol: .11 })); break;
      case 'moon': [392, 523, 659, 784].forEach((f, i) => this.tone(t + i * .15, f, .6, { vol: .1, slide: f * 1.5, r: .4 })); break;
      case 'moonwalk': [330, 294, 262, 220].forEach((f, i) => this.tone(t + i * .14, f, .12, { type: 'square', vol: .09, cut: 1800 })); break;
      case 'balloon': this.tone(t, 320, 1.1, { type: 'sine', slide: 900, vol: .14 }); break;
      case 'jockey': this.tone(t, 400, .7, { type: 'square', slide: 1500, vol: .07, cut: 3000 }); break;
      case 'snort': this.hiss(t, .25, { f: 380, q: 2, vol: .3, a: .03 }); this.hiss(t + .2, .2, { f: 300, q: 2, vol: .22, a: .03 }); break;
      case 'neigh': this.tone(t, 900, .5, { type: 'sawtooth', slide: 320, vol: .1, cut: 1800 }); this.tone(t, 915, .5, { type: 'sawtooth', slide: 340, vol: .07, cut: 1800 }); break;
    }
  }

  say(text, urgent) {
    const ss = window.speechSynthesis;
    if (!ss || !this.set.speak || !this.set.voice) return;
    if (ss.speaking && !urgent) return;
    ss.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/KING RUNNER/g, 'キングランナー').replace(/TALL GUY/g, 'トールガイ').replace(/GOLDEN BOY/g, 'ゴールデンボーイ').replace(/FINAL BOSS/g, 'ファイナルボス').replace(/POTATO/g, 'ポテト').replace(/PRINCE/g, 'プリンス').replace(/CHAOS/g, 'カオス').replace(/SHORTY/g, 'ショーティー').replace(/SLEEPY/g, 'スリーピー').replace(/FLOOF/g, 'フルーフ').replace(/MEATBALL/g, 'ミートボール').replace(/SPOTTY/g, 'スポッティー'));
    u.lang = 'ja-JP'; u.rate = 1.2; u.pitch = 1.05; u.volume = this.set.voice;
    const v = ss.getVoices().find(v => v.lang.startsWith('ja')); if (v) u.voice = v;
    ss.speak(u);
  }
  hush() { if (window.speechSynthesis) speechSynthesis.cancel(); }
}
