// RhythmManager：独自の「パルスコア」画面。判定は音声の時計で行い、描画の速さに左右されない
// ゲームの演出であり、実際の救命処置の手順・速さ・判断を示すものではない
import { clamp } from './util.js';
export const WINDOWS = { perfect: .045, great: .09, good: .14 };
export const DIFF = ['EASY', 'NORMAL', 'HARD'];
const KEYS = { KeyD: 0, KeyF: 0, ArrowLeft: 0, Space: 1, ArrowDown: 1, ArrowUp: 1, KeyJ: 2, KeyK: 2, ArrowRight: 2 };
const COL = [['#4fd8ff', '#f2f7ff', '#ff5a6b'], ['#3aa0ff', '#ffffff', '#ffb000']]; // 通常／色覚サポート
export const rankOf = s => s >= 950000 ? 'S' : s >= 880000 ? 'A' : s >= 750000 ? 'B' : s >= 600000 ? 'C' : 'D';

export class RhythmManager {
  constructor(audio, save, root) {
    this.audio = audio; this.save = save; this.root = root; this.active = false;
    const el = this.el = document.createElement('div'); el.id = 'rhythm'; el.hidden = true;
    el.innerHTML = `<canvas></canvas><button class="rpause" aria-label="一時停止">Ⅱ</button><div class="rnote">ゲームの演出です。実際の胸骨圧迫の手順・テンポ・医療判断ではありません。</div>`;
    root.appendChild(el); this.cv = el.querySelector('canvas'); this.g = this.cv.getContext('2d');
    el.querySelector('.rpause').addEventListener('click', e => { e.stopPropagation(); this.onPause && this.onPause(); });
    this.cv.addEventListener('pointerdown', e => { if (!this.active || this.paused) return; e.preventDefault(); const lane = this._laneAt(e.clientX, e.clientY); this.pointers.set(e.pointerId, lane); this._press(lane, e.timeStamp); try { this.cv.setPointerCapture(e.pointerId); } catch (_) { } });
    const up = e => { if (!this.pointers || !this.pointers.has(e.pointerId)) return; const lane = this.pointers.get(e.pointerId); this.pointers.delete(e.pointerId); this._release(lane, e.timeStamp); };
    this.cv.addEventListener('pointerup', up); this.cv.addEventListener('pointercancel', up);
    addEventListener('keydown', e => { if (!this.active || this.paused) return; const l = KEYS[e.code]; if (l === undefined) return; e.preventDefault(); if (e.repeat || this.keys.has(e.code)) return; this.keys.set(e.code, l); this._press(l, e.timeStamp); });
    addEventListener('keyup', e => { if (!this.keys || !this.keys.has(e.code)) return; const l = this.keys.get(e.code); this.keys.delete(e.code); this._release(l, e.timeStamp); });
    addEventListener('resize', () => this.resize());
  }
  resize() {
    const d = Math.min(devicePixelRatio || 1, 2), w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight; this.cv.width = w * d; this.cv.height = h * d; this.W = w; this.H = h; this.g.setTransform(d, 0, 0, d, 0, 0);
    const s = this.s = Math.min(w / 900, h / 620, 1.25), cx = w / 2; this.cx = cx;
    const spread = Math.min(w * .32, 300 * Math.max(s, .75));
    this.core = { x: cx, y: h * .27 }; this.sockets = [-1, 0, 1].map(i => ({ x: cx + i * spread, y: h - Math.max(105, h * .17) - (i === 0 ? -6 : 14) }));
  }
  // 曲を始める。戻り値は結果（中断なら null）
  play(meta, song, { difficulty = 1, title = '', sub = '', onHit = null, tutorial = false } = {}) {
    const c = this.audio.ctx;
    this.el.hidden = false; this.resize(); this.active = true; this.paused = false; this.meta = meta; this.title = title || meta.title; this.sub = sub; this.onHit = onHit; this.tutorial = tutorial;
    this.notes = meta.charts[difficulty].map(([t, lane, hold]) => ({ t, lane, hold, state: 0 })); this.diff = difficulty;
    this.total = this.notes.length; this.counts = { perfect: 0, great: 0, good: 0, miss: 0 }; this.combo = 0; this.maxCombo = 0; this.points = 0; this.score = 0; this.sync = .5; this.early = 0; this.late = 0;
    this.judge = null; this.fx = []; this.keys = new Map(); this.pointers = new Map(); this.down = [0, 0, 0]; this.boost = 0;
    this.startAt = c.currentTime + 1.6; this.skew = song.skew; this.player = this.audio.playSong(song, this.startAt); this._clock();
    this.song = song;
    return new Promise(res => { this.done = res; });
  }
  _clock() { this.ct = this.audio.ctx.currentTime; this.pt = performance.now(); }
  time(stamp) {
    const c = this.audio.ctx; let t = c.currentTime;
    if (stamp !== undefined && !this.paused) t = this.ct + (stamp - this.pt) / 1000;
    const lat = (c.outputLatency || 0);
    return t - this.startAt - this.skew - lat - this.save.s.offset / 1000;
  }
  _laneAt(x, y) { let best = 1, bd = 1e9; this.sockets.forEach((s, i) => { const d = Math.abs(x - s.x); if (d < bd) { bd = d; best = i; } }); return best; }
  _press(lane, stamp) {
    const t = this.time(stamp); this.down[lane]++;
    let best = null, bd = WINDOWS.good;
    for (const n of this.notes) { if (n.state || n.lane !== lane) continue; const d = Math.abs(t - n.t); if (d <= bd) { bd = d; best = n; } if (n.t > t + WINDOWS.good) break; }
    this.fx.push({ lane, at: performance.now(), kind: 'tap' });
    if (!best) return;
    const dt = t - best.t; if (dt < -.02) this.early++; else if (dt > .02) this.late++;
    const j = bd <= WINDOWS.perfect ? 'perfect' : bd <= WINDOWS.great ? 'great' : 'good';
    if (best.hold) { best.state = 2; best.j = j; this._show(j, lane); this.audio.tone(520 + lane * 130, .08, { vol: .12, type: 'triangle' }); this.onHit && this.onHit(j, lane, true); }
    else { best.state = 1; this._score(j, lane); }
  }
  _release(lane, stamp) {
    if (this.down[lane] > 0) this.down[lane]--;
    if (this.down[lane] > 0) return;
    const t = this.time(stamp);
    for (const n of this.notes) if (n.state === 2 && n.lane === lane) { if (t >= n.t + n.hold - .16) { n.state = 1; this._score(n.j, lane); } else { n.state = 3; this._score('miss', lane); } }
  }
  _show(j, lane) { this.judge = { j, lane, at: performance.now() }; }
  _score(j, lane) {
    this.counts[j]++; this._show(j, lane);
    const w = { perfect: 1, great: .75, good: .45, miss: 0 }[j]; this.points += w;
    if (j === 'miss') { this.combo = 0; this.sync = Math.max(0, this.sync - .07); this.player.muffle(); this.audio.tone(130, .14, { vol: .1, type: 'sawtooth', slide: .6 }); }
    else { this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); this.sync = Math.min(1, this.sync + (j === 'perfect' ? .028 : j === 'great' ? .018 : .006));
      this.fx.push({ lane, at: performance.now(), kind: j });
      this.audio.tone([784, 988, 1175][lane], .09, { vol: j === 'perfect' ? .1 : .07, type: 'triangle' });
      this.onHit && this.onHit(j, lane, false);
    }
    // コンボ数で曲に音が重なる
    const b = this.combo >= 30 ? 1 : this.combo >= 12 ? .65 : 0; if (b !== this.boost) { this.boost = b; this.player.boost(b); }
    const base = this.points / this.total * 900000, bonus = this.maxCombo / this.total * 100000; this.score = Math.round(base + bonus);
  }
  pause() { if (!this.active || this.paused) return; this.paused = true; this.audio.ctx.suspend(); this.keys.clear(); this.pointers.clear(); this.down = [0, 0, 0]; }
  async resume() {
    if (!this.paused) return;
    for (let i = 3; i > 0; i--) { this.countdown = i; this.draw(); await new Promise(r => setTimeout(r, 600)); if (!this.active) return; }
    this.countdown = 0; await this.audio.ctx.resume(); this._clock(); this.paused = false;
    for (const n of this.notes) if (n.state === 2) { n.state = 1; this._score(n.j, n.lane); }
  }
  abort() { if (!this.active) return; this.active = false; this.player.stop(); if (this.paused) this.audio.ctx.resume(); this.paused = false; this.el.hidden = true; this.done(null); }
  finish() {
    this.active = false; this.player.stop(); this.el.hidden = true;
    const r = { score: this.score, rank: rankOf(this.score), maxCombo: this.maxCombo, counts: { ...this.counts }, total: this.total, sync: this.sync, early: this.early, late: this.late, title: this.title, difficulty: this.diff, full: this.counts.miss === 0 };
    this.done(r);
  }
  update() {
    if (!this.active) return; if (this.paused) { this.draw(); return; }
    this._clock(); const t = this.time();
    for (const n of this.notes) {
      if (n.state === 0 && t - n.t > WINDOWS.good) { n.state = 3; this._score('miss', n.lane); }
      else if (n.state === 2) { if (t >= n.t + n.hold) { n.state = 1; this._score(n.j, n.lane); } else if (Math.random() < .2) this.fx.push({ lane: n.lane, at: performance.now(), kind: 'hold' }); }
      if (n.t > t + 3) break;
    }
    this.draw();
    if (t > this.meta.dur - .4) this.finish();
  }
  _path(lane, u) { // u=0:中心 → u=1:受け口
    const a = this.core, b = this.sockets[lane], c = { x: a.x + (b.x - a.x) * 1.15, y: a.y + (b.y - a.y) * .2 }, v = 1 - u;
    return { x: v * v * a.x + 2 * v * u * c.x + u * u * b.x, y: v * v * a.y + 2 * v * u * c.y + u * u * b.y };
  }
  _hex(x, y, r, rot = 0) { const g = this.g; g.beginPath(); for (let i = 0; i < 6; i++) { const a = rot + i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); }
  _shape(lane, x, y, r) { // 色に頼らない形の違い
    const g = this.g; g.beginPath(); if (lane === 0) { g.moveTo(x - r, y); g.lineTo(x + r * .6, y - r * .8); g.lineTo(x + r * .6, y + r * .8); g.closePath(); } else if (lane === 1) { g.arc(x, y, r * .62, 0, 7); } else { g.moveTo(x + r, y); g.lineTo(x - r * .6, y - r * .8); g.lineTo(x - r * .6, y + r * .8); g.closePath(); } g.fill();
  }
  draw() {
    const g = this.g, W = this.W, H = this.H, s = this.s, cx = this.cx, t = this.time(), now = performance.now(), set = this.save.s, col = COL[set.colorblind ? 1 : 0], bpm = this.meta.bpm;
    const beat = t * bpm / 60, pulse = set.flashReduce ? .2 : Math.pow(1 - (((beat % 1) + 1) % 1), 3);
    g.clearRect(0, 0, W, H);
    let gr = g.createRadialGradient(cx, H * .55, H * .1, cx, H * .55, Math.max(W, H) * .75); gr.addColorStop(0, 'rgba(6,12,28,.62)'); gr.addColorStop(1, 'rgba(3,6,16,.3)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // 中央のコア画面
    const c = this.core, R = Math.max(52, 84 * s);
    g.save(); g.translate(c.x, c.y);
    g.fillStyle = 'rgba(8,18,40,.85)'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
    for (let i = 0; i < 3; i++) { g.strokeStyle = [col[0], 'rgba(255,255,255,.35)', col[2]][i]; g.lineWidth = i === 1 ? 1 : 2.5; const a = t * (i + 1) * .35 * (i % 2 ? -1 : 1); g.beginPath(); g.arc(0, 0, R + 7 + i * 7 + pulse * 3, a, a + 1.6 + i); g.stroke(); }
    // 飾りの波形（測定値ではない）
    for (let k = 0; k < 2; k++) { g.strokeStyle = k ? 'rgba(255,255,255,.3)' : col[0]; g.lineWidth = k ? 1 : 2; g.beginPath(); for (let x = -R + 10; x <= R - 10; x += 4) { const u = x / R, y = Math.sin(u * 7 + t * 4 + k * 2) * Math.sin(u * 3 - t * 2.3) * (8 + pulse * 14 + this.sync * 8) * (1 - u * u) + R * .42; x === -R + 10 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `800 ${R * .5}px system-ui,sans-serif`; g.fillText(this.combo > 1 ? this.combo : '♪', 0, R * .02);
    g.font = `700 ${R * .15}px system-ui,sans-serif`; g.fillStyle = '#8fb4e8'; g.fillText(this.combo > 1 ? 'COMBO' : 'PULSE SYNC', 0, R * .22);
    g.restore();
    // 流れる道
    for (let l = 0; l < 3; l++) {
      g.strokeStyle = 'rgba(120,170,255,.16)'; g.lineWidth = 34 * Math.max(s, .7); g.beginPath(); for (let i = 0; i <= 24; i++) { const p = this._path(l, .14 + i / 24 * .86); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); } g.stroke();
      g.strokeStyle = col[l]; g.globalAlpha = this.down && this.down[l] ? .9 : .4; g.lineWidth = 1.5; g.stroke(); g.globalAlpha = 1;
    }
    // ノーツ
    const approach = 1.75 / set.noteSpeed, S = Math.max(17, 25 * s);
    const U = nt => .14 + .86 * Math.pow(clamp(1 - (nt - t) / approach, 0, 1.12), 1.35);
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const n = this.notes[i]; if (n.state === 1 || n.t - t > approach || (n.state === 3 && t - n.t - n.hold > .25)) continue;
      const u = n.state === 2 ? 1 : U(n.t), p = this._path(n.lane, u), r = S * (.45 + .55 * u), dim = n.state === 3 ? .25 : 1;
      g.globalAlpha = dim;
      if (n.hold) { const u2 = U(n.t + n.hold); g.strokeStyle = col[n.lane]; g.lineCap = 'round'; g.globalAlpha = dim * (n.state === 2 ? .85 : .5); g.lineWidth = r * .9; g.beginPath(); for (let k = 0; k <= 12; k++) { const q = this._path(n.lane, u2 + (u - u2) * k / 12); k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } g.stroke(); g.globalAlpha = dim; }
      g.fillStyle = 'rgba(8,16,36,.9)'; this._hex(p.x, p.y, r, Math.PI / 6); g.fill(); g.strokeStyle = col[n.lane]; g.lineWidth = 3; g.stroke(); g.fillStyle = col[n.lane]; this._shape(n.lane, p.x, p.y, r * .55);
      g.globalAlpha = 1;
    }
    // 受け口
    const labels = ['D / F', 'SPACE', 'J / K'], touch = matchMedia('(pointer: coarse)').matches, SR = Math.max(34, 46 * s);
    this.sockets.forEach((p, l) => {
      const on = this.down && this.down[l] > 0;
      g.fillStyle = on ? col[l] + '55' : 'rgba(10,20,44,.8)'; g.beginPath(); g.arc(p.x, p.y, SR, 0, 7); g.fill();
      g.strokeStyle = col[l]; g.lineWidth = on ? 6 : 3; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; this._hex(p.x, p.y, S * 1.08, Math.PI / 6); g.stroke();
      g.fillStyle = col[l]; g.globalAlpha = .45; this._shape(l, p.x, p.y, S * .5); g.globalAlpha = 1;
      g.fillStyle = '#cfe0ff'; g.textAlign = 'center'; g.font = '700 13px system-ui,sans-serif'; g.fillText(touch ? ['左', '中', '右'][l] : labels[l], p.x, p.y + SR + 17);
    });
    // 光の輪
    this.fx = this.fx.filter(f => now - f.at < 420);
    for (const f of this.fx) { const p = this.sockets[f.lane], k = (now - f.at) / 420; g.strokeStyle = col[f.lane]; g.globalAlpha = (1 - k) * (set.flashReduce ? .35 : .9) * (f.kind === 'tap' ? .35 : 1); g.lineWidth = f.kind === 'perfect' ? 4 : 2; g.beginPath(); g.ellipse(p.x, p.y, SR + k * 46, SR + k * 46, 0, 0, 7); g.stroke(); if (f.kind === 'perfect') { this._hex(p.x, p.y, SR * .8 + k * 60, k); g.stroke(); } g.globalAlpha = 1; }
    // 判定
    if (this.judge && now - this.judge.at < 600) { const k = (now - this.judge.at) / 600, j = this.judge.j; g.globalAlpha = 1 - k * k; g.textAlign = 'center'; g.font = `italic 900 ${Math.max(30, 46 * s) * (1 + (1 - Math.min(1, k * 4)) * .25)}px system-ui,sans-serif`; g.lineWidth = 5; g.strokeStyle = 'rgba(0,6,20,.85)'; g.fillStyle = { perfect: '#ffe58a', great: col[0], good: '#b9f3c8', miss: col[2] }[j]; const y = H * .56; g.strokeText(j.toUpperCase(), cx, y); g.fillText(j.toUpperCase(), cx, y); g.globalAlpha = 1; }
    // 左上：任務の情報
    const pad = 14, narrow = W < 620;
    g.textAlign = 'left'; g.fillStyle = 'rgba(8,16,36,.75)'; const bw = Math.min(narrow ? W * .56 : 340, W - 28); g.fillRect(pad, pad, bw, 66); g.fillStyle = col[2]; g.fillRect(pad, pad, 4, 66);
    g.fillStyle = '#8fb4e8'; g.font = '700 11px system-ui,sans-serif'; g.fillText(this.sub || 'MISSION', pad + 14, pad + 18, bw - 20); g.fillStyle = '#fff'; g.font = '700 17px system-ui,sans-serif'; g.fillText(this.title, pad + 14, pad + 40, bw - 20); g.fillStyle = '#8fb4e8'; g.font = '600 11px system-ui,sans-serif'; g.fillText(`${DIFF[this.diff]}  ♪${this.meta.bpm} BPM（ゲーム曲の速さ）`, pad + 14, pad + 57, bw - 20);
    // 右上：スコア
    g.textAlign = 'right'; const rx = W - pad - 52; g.fillStyle = '#8fb4e8'; g.font = '700 11px system-ui,sans-serif'; g.fillText('SCORE', rx, pad + 16); g.fillStyle = '#fff'; g.font = `800 ${narrow ? 22 : 30}px system-ui,sans-serif`; g.fillText(String(this.score).padStart(7, '0'), rx, pad + (narrow ? 40 : 46));
    g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(rx - 130, pad + 56, 130, 6); g.fillStyle = this.sync > .35 ? col[0] : col[2]; g.fillRect(rx - 130, pad + 56, 130 * this.sync, 6); g.fillStyle = '#8fb4e8'; g.font = '600 10px system-ui,sans-serif'; g.fillText('チームの呼吸', rx, pad + 75);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, W, 3); g.fillStyle = col[0]; g.fillRect(0, 0, W * clamp(t / this.meta.dur, 0, 1), 3);
    // 始まりの合図
    g.textAlign = 'center';
    const lead = 4 * 60 / bpm; if (t < lead) { g.fillStyle = '#fff'; g.font = `900 ${56 * Math.max(s, .8)}px system-ui,sans-serif`; g.fillText(t < 0 ? 'READY' : String(4 - Math.floor(beat)), cx, H * .66); }
    if (this.tutorial && t < 14) { g.fillStyle = '#ffe58a'; g.font = '700 15px system-ui,sans-serif'; g.fillText('光が受け口に重なる瞬間に押す。長い帯は押したまま。', cx, H * .72, W - 24); }
    if (this.paused && this.countdown) { g.fillStyle = 'rgba(3,6,16,.6)'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = '900 90px system-ui,sans-serif'; g.fillText(String(this.countdown), cx, H / 2); }
  }
}
