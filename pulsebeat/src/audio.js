// AudioManager: 音量の系統、効果音、環境音、3D音源、曲の読み込み。合成音と CC0 の録音を併用。
import { getBuffer, clamp } from './util.js';
export class AudioManager {
  constructor(save) { this.save = save; this.ctx = null; this.buffers = {}; this.pending = {}; this.loops = {}; this.sources = new Set(); }
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return this.ctx; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    const c = this.ctx = new C({ latencyHint: 'interactive' });
    this.master = c.createDynamicsCompressor(); this.master.threshold.value = -8; this.master.ratio.value = 6; this.master.connect(c.destination);
    this.bus = {};
    for (const n of ['music', 'sfx', 'voice', 'amb']) { const g = c.createGain(); g.connect(this.master); this.bus[n] = g; }
    // 室内の響き
    this.verb = c.createConvolver(); const len = c.sampleRate * 1.3, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.verb.buffer = ir; this.verbSend = c.createGain(); this.verbSend.gain.value = 0.12; this.verbSend.connect(this.verb); this.verb.connect(this.bus.sfx);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.noise = nb;
    this.applyVolumes(); c.resume(); return c;
  }
  applyVolumes() { if (!this.ctx) return; const s = this.save.s; this.bus.music.gain.value = s.music; this.bus.sfx.gain.value = s.sfx; this.bus.voice.gain.value = s.voice; this.bus.amb.gain.value = s.amb; }
  async load(name) {
    if (this.buffers[name]) return this.buffers[name];
    return this.pending[name] ||= (async () => {
      try { const ab = await getBuffer(`a/${name}.mp3`); this.buffers[name] = await new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)); return this.buffers[name]; }
      finally { delete this.pending[name]; }
    })();
  }
  preload() { for (const n of ['step_stone1', 'step_stone2', 'step_stone3', 'step_stone4', 'step_wood1', 'step_wood2', 'step_wood3', 'step_wood4', 'door_open', 'door_close', 'drawer_open', 'switch_on', 'pickup_keys', 'clang_metal', 'bell']) this.load(n).catch(() => { }); }
  panner(pos, ref = 1.5, roll = 1.2) {
    const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
    return p;
  }
  setListener(cam) {
    if (!this.ctx) return; const l = this.ctx.listener, p = cam.getWorldPosition(this._p ||= cam.position.clone()), f = cam.getWorldDirection(this._f ||= cam.position.clone());
    if (l.positionX) { const t = this.ctx.currentTime; l.positionX.setTargetAtTime(p.x, t, .03); l.positionY.setTargetAtTime(p.y, t, .03); l.positionZ.setTargetAtTime(p.z, t, .03); l.forwardX.setTargetAtTime(f.x, t, .03); l.forwardY.setTargetAtTime(f.y, t, .03); l.forwardZ.setTargetAtTime(f.z, t, .03); l.upY.value = 1; }
    else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
  }
  play(name, { vol = 1, rate = 1, pos = null, bus = 'sfx', verb = false } = {}) {
    if (!this.ctx) return; const b = this.buffers[name]; if (!b) { this.load(name).catch(() => { }); return; }
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g);
    let out = g; if (pos) { const p = this.panner(pos); g.connect(p); out = p; } out.connect(this.bus[bus]); if (verb) out.connect(this.verbSend); s.start();
  }
  tone(freq, dur, { type = 'sine', vol = .2, at = 0, bus = 'sfx', slide = 0, pos = null } = {}) {
    if (!this.ctx) return; const c = this.ctx, t = at || c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); if (pos) { const p = this.panner(pos); g.connect(p); p.connect(this.bus[bus]); } else g.connect(this.bus[bus]); o.start(t); o.stop(t + dur + .02);
  }
  noiseHit(dur, f, vol, type = 'bandpass', bus = 'sfx', q = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.bus[bus]); s.start(t, Math.random()); s.stop(t + dur);
  }
  ui(kind = 'move') { if (kind === 'ok') { this.tone(720, .09, { vol: .12 }); this.tone(1080, .14, { vol: .1, at: this.ctx && this.ctx.currentTime + .05 }); } else if (kind === 'back') this.tone(420, .12, { vol: .12, slide: .7 }); else this.tone(880, .05, { vol: .06 }); }
  radio(on = true) { this.noiseHit(.12, 2200, .18, 'bandpass', 'voice', 2); this.tone(on ? 1500 : 1100, .08, { vol: .07, type: 'square', bus: 'voice' }); }
  step(surface) { const n = 1 + (Math.random() * 4 | 0); this.play((surface === 'wood' ? 'step_wood' : 'step_stone') + n, { vol: surface === 'soft' ? .15 : .32, rate: .92 + Math.random() * .16 }); }
  // --- くり返し環境音 ---
  loop(id, make) { if (!this.ctx) return null; if (this.loops[id]) return this.loops[id]; const g = this.ctx.createGain(); g.gain.value = 0; const stop = make(this.ctx, g); return this.loops[id] = { g, stop }; }
  level(id, v, t = .4) { const l = this.loops[id]; if (l) l.g.gain.setTargetAtTime(v, this.ctx.currentTime, t); }
  startAmbience() {
    if (!this.ctx || this.loops.rain) return; const c = this.ctx;
    const noiseSrc = (rate = 1) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate; s.start(); return s; };
    const chain = (src, type, f, q, g) => { const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; src.connect(fl); fl.connect(g); return fl; };
    this.loop('rain', (c, g) => { chain(noiseSrc(), 'highpass', 1400, .5, g); const g2 = c.createGain(); g2.gain.value = .5; chain(noiseSrc(.5), 'lowpass', 700, .7, g2); g2.connect(g); g.connect(this.bus.amb); });
    this.loop('wind', (c, g) => { const f = chain(noiseSrc(.6), 'bandpass', 320, 1.4, g); const lfo = c.createOscillator(), a = c.createGain(); lfo.frequency.value = .13; a.gain.value = 160; lfo.connect(a); a.connect(f.frequency); lfo.start(); g.connect(this.bus.amb); });
    this.loop('city', (c, g) => { chain(noiseSrc(.3), 'lowpass', 220, .7, g); g.connect(this.bus.amb); });
    this.loop('room', (c, g) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = 100; a.gain.value = .03; o.connect(a); a.connect(g); o.start(); chain(noiseSrc(.4), 'lowpass', 300, .5, g); g.connect(this.bus.amb); });
    this.loop('engine', (c, g) => { const o = c.createOscillator(), o2 = c.createOscillator(), fl = c.createBiquadFilter(); o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.value = 58; o2.frequency.value = 87; fl.type = 'lowpass'; fl.frequency.value = 190; o.connect(fl); o2.connect(fl); fl.connect(g); o.start(); o2.start(); chain(noiseSrc(.35), 'lowpass', 380, .5, g); g.connect(this.bus.amb); this.engineOsc = [o, o2]; });
    // 救急車のサイレン（ピーポー）
    this.loop('siren', (c, g) => { const o = c.createOscillator(), fl = c.createBiquadFilter(); o.type = 'square'; fl.type = 'lowpass'; fl.frequency.value = 2100; o.frequency.value = 960; o.connect(fl); fl.connect(g); o.start();
      let k = 0; const tick = () => { const t = c.currentTime; for (let i = 0; i < 4; i++) { const at = Math.ceil(t / 1.3) * 1.3 + i * 1.3; o.frequency.setValueAtTime(960, at); o.frequency.setValueAtTime(770, at + .65); } }; tick(); this.sirenTimer = setInterval(tick, 5000); g.connect(this.bus.sfx); });
    // 医療機器を模した電子音（演出。実機の警告音ではない）
  }
  quiet() { for (const id in this.loops) this.level(id, 0, .1); }
  // --- 曲 ---
  async song(meta) {
    const [a, b] = await Promise.all([this.load(meta.id), this.load(meta.id + '_boost')]);
    // MP3 の先頭の遅れを、最初のカウント音の位置から測る
    const d = a.getChannelData(0); let i = 0; const lim = Math.min(d.length, a.sampleRate * 1.5); while (i < lim && Math.abs(d[i]) < 0.04) i++;
    const skew = i < lim ? clamp(i / a.sampleRate, 0, .12) : 0;
    return { a, b, skew };
  }
  playSong(song, at) {
    const c = this.ctx, mk = (buf, vol) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = vol; s.connect(g); return { s, g }; };
    const a = mk(song.a, 1), b = mk(song.b, 0), flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 20000;
    a.g.connect(flt); b.g.connect(flt); flt.connect(this.bus.music); a.s.start(at); b.s.start(at);
    return {
      boost: v => b.g.gain.setTargetAtTime(v, c.currentTime, .5),
      muffle: () => { const t = c.currentTime; flt.frequency.cancelScheduledValues(t); flt.frequency.setValueAtTime(1100, t); flt.frequency.exponentialRampToValueAtTime(20000, t + .5); },
      stop: () => { try { a.s.stop(); b.s.stop(); } catch (e) { } flt.disconnect(); },
    };
  }
  async bgm(name) {
    if (!this.ctx || this.bgmName === name) return; this.bgmName = name; const c = this.ctx;
    if (this.bgmNode) { const o = this.bgmNode; o.g.gain.setTargetAtTime(0, c.currentTime, .4); setTimeout(() => { try { o.s.stop(); } catch (e) { } }, 2000); this.bgmNode = null; }
    if (!name) return;
    try { const b = await this.load(name); if (this.bgmName !== name) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopEnd = b.duration - .05; g.gain.value = 0; g.gain.setTargetAtTime(.6, c.currentTime, 1); s.connect(g); g.connect(this.bus.music); s.start(); this.bgmNode = { s, g }; } catch (e) { console.warn(e); this.bgmName = null; }
  }
}
