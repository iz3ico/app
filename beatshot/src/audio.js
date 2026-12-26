// 音の再生と「曲の今の位置」。ゲームの進行はすべてこの位置を基準にする。
import { renderSfx, renderSong } from './synth.js';
import { SONGS, songInfo } from './songs.js';

/* global __WORKER_SRC__ */

export class AudioEngine {
  constructor() {
    this.ctx = null; this.cache = new Map(); this.pending = new Map();
    this.vol = { music: 0.72, sfx: 0.8 };
    this.src = null; this.srcGain = null;
    // 曲の時計
    this.startAt = 0; this.frozen = null; this.playing = false;
    this.perf = () => performance.now();
  }
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC({ latencyHint: 'interactive' });
    const c = this.ctx;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -4; this.comp.knee.value = 3; this.comp.ratio.value = 8; this.comp.attack.value = 0.002; this.comp.release.value = 0.12;
    this.comp.connect(c.destination);
    this.musicGain = c.createGain(); this.musicGain.connect(this.comp);
    this.sfxGain = c.createGain(); this.sfxGain.connect(this.comp);
    this.setVolume();
    this.sfxBuf = {};
    for (const [k, v] of Object.entries(renderSfx(c.sampleRate))) {
      let peak = 0; for (const x of v) peak = Math.max(peak, Math.abs(x));
      if (peak > 0.92) for (let i = 0; i < v.length; i++) v[i] *= 0.92 / peak;
      const b = c.createBuffer(1, v.length, c.sampleRate); b.copyToChannel(v, 0); this.sfxBuf[k] = b;
    }
    if (c.state !== 'running') c.resume();
    try {
      const url = URL.createObjectURL(new Blob([__WORKER_SRC__], { type: 'text/javascript' }));
      this.worker = new Worker(url);
      this.worker.onmessage = e => this.receive(e.data);
      this.worker.onerror = () => { this.worker = null; for (const [id] of this.pending) this.renderHere(id); };
    } catch { this.worker = null; }
  }
  setVolume(music = this.vol.music, sfx = this.vol.sfx) {
    this.vol = { music, sfx };
    if (!this.ctx) return;
    this.musicGain.gain.value = music; this.sfxGain.gain.value = sfx;
  }
  receive(d) {
    const p = this.pending.get(d.id); if (!p) return;
    this.pending.delete(d.id);
    const buffer = this.ctx.createBuffer(2, d.L.length, d.sr);
    buffer.copyToChannel(d.L, 0); buffer.copyToChannel(d.R, 1);
    const data = { buffer, env: d.env, duration: d.duration };
    this.cache.set(d.id, data);
    while (this.cache.size > 3) this.cache.delete(this.cache.keys().next().value);
    p.resolve(data);
  }
  renderHere(id) { this.receive({ id, sr: this.ctx.sampleRate, ...renderSong(SONGS.find(s => s.id === id), this.ctx.sampleRate) }); }
  load(id) {
    if (this.cache.has(id)) return Promise.resolve(this.cache.get(id));
    if (this.pending.has(id)) return this.pending.get(id).promise;
    let resolve; const promise = new Promise(r => resolve = r);
    this.pending.set(id, { promise, resolve });
    if (this.worker) this.worker.postMessage({ id, sr: this.ctx.sampleRate });
    else setTimeout(() => this.renderHere(id), 30);
    return promise;
  }

  stopSource(fade = 0) {
    if (!this.src) return;
    const s = this.src, g = this.srcGain, t = this.ctx.currentTime;
    this.src = null;
    try {
      if (fade) { g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); s.stop(t + fade + 0.02); }
      else s.stop();
    } catch { /* すでに止まっている */ }
  }
  startSource(buffer, when, offset, loop) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = buffer;
    const g = c.createGain(); s.connect(g); g.connect(this.musicGain);
    if (loop) { s.loop = true; s.loopStart = loop[0]; s.loopEnd = loop[1]; g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(0.8, when + 0.4); }
    s.start(when, offset);
    this.src = s; this.srcGain = g;
  }
  // 選曲画面の試聴（サビをくり返す）
  preview(id, data) {
    this.stopSource(0.25); this.playing = false; this.frozen = null;
    const song = SONGS.find(s => s.id === id), info = songInfo(song);
    const chorus = info.sections.find(s => s.name === 'chorus');
    const a = chorus.time, b = a + chorus.bars * 4 * info.spb;
    this.startSource(data.buffer, this.ctx.currentTime + 0.05, a, [a, b]);
    this.previewStart = this.ctx.currentTime + 0.05 - a; this.previewLoop = [a, b]; this.previewing = id;
  }
  stopPreview() { this.stopSource(0.2); this.previewing = null; }
  previewTime() {
    if (!this.previewing) return 0;
    const t = this.ctx.currentTime - this.previewStart, [a, b] = this.previewLoop;
    return t < b ? Math.max(a, t) : a + (t - a) % (b - a);
  }

  // 本番：lead 秒のカウントのあと曲の頭から（カウント中の曲の位置はマイナス）
  play(data, lead) {
    this.stopSource(); this.previewing = null;
    this.data = data;
    const when = this.ctx.currentTime + lead;
    this.startSource(data.buffer, when, 0);
    this.startAt = when; this.frozen = null; this.holdUntil = 0; this.playing = true;
  }
  pause() {
    if (!this.playing || this.frozen !== null) return;
    this.frozen = this.holdUntil && this.ctx.currentTime < this.holdUntil ? this.holdAt : this.songTime();
    this.holdUntil = 0;
    this.stopSource();
  }
  // lead 秒待ってから、止めた位置のまま再開（待つあいだは時計も的も止まっている）
  resume(lead) {
    if (this.frozen === null) return;
    const pos = this.frozen, when = this.ctx.currentTime + lead;
    this.frozen = null;
    if (pos < 0) { this.startSource(this.data.buffer, when - pos, 0); this.startAt = when - pos; this.holdUntil = when; this.holdAt = pos; }
    else { this.startSource(this.data.buffer, when, Math.min(pos, this.data.duration - 0.05)); this.startAt = when - pos; this.holdUntil = when; this.holdAt = pos; }
  }
  stop() { this.stopSource(0.15); this.playing = false; this.frozen = null; this.holdUntil = 0; }
  // 画面の時刻 perfMs の瞬間にスピーカーから聞こえている、音の時計の時刻
  audibleAt(perfMs) {
    const c = this.ctx;
    const latency = c.outputLatency || c.baseLatency || 0;
    const fallback = c.currentTime - latency + (perfMs - this.perf()) / 1000;
    const ts = c.getOutputTimestamp ? c.getOutputTimestamp() : null;
    if (ts && ts.performanceTime > 0 && ts.contextTime > 0) {
      const v = ts.contextTime + (perfMs - ts.performanceTime) / 1000;
      if (Math.abs(v - fallback) < 0.2) return v;
    }
    return fallback;
  }
  songTime(perfMs) {
    if (this.frozen !== null) return this.frozen;
    const t = this.audibleAt(perfMs === undefined ? this.perf() : perfMs);
    if (this.holdUntil) { if (t < this.holdUntil) return this.holdAt; }
    return t - this.startAt;
  }
  // 再開の待ち時間の残り（秒）
  holdLeft() { return this.holdUntil && this.frozen === null ? Math.max(0, this.holdUntil - this.audibleAt(this.perf())) : 0; }

  sfx(name, vol = 1, rate = 1, when = 0) {
    if (!this.ctx || !this.sfxBuf[name]) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.sfxBuf[name]; s.playbackRate.value = rate;
    const g = this.ctx.createGain(); g.gain.value = vol;
    s.connect(g); g.connect(this.sfxGain);
    s.start(when || 0);
  }
}
