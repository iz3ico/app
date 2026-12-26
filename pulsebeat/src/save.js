// SaveManager: 設定と進み具合を localStorage に保存（使えない環境でも動く）
const KEY = 'pulsebeat_save_v1';
const DEF = {
  settings: { music: 0.8, sfx: 0.8, voice: 0.9, amb: 0.7, subtitles: true, speech: true, colorblind: false, shake: 0.6, flashReduce: false,
    offset: 0, difficulty: 1, quality: 'auto', sens: 1, motionBlur: true, noteSpeed: 1 },
  story: { done: {} }, best: {}, emergency: { count: 0, best: 0 }, calibrated: false,
};
export class SaveManager {
  constructor() {
    this.data = JSON.parse(JSON.stringify(DEF));
    try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { Object.assign(this.data, s); this.data.settings = { ...DEF.settings, ...s.settings }; this.data.story = { done: {}, ...s.story }; this.data.emergency = { ...DEF.emergency, ...s.emergency }; this.data.best = s.best || {}; } } catch (e) { }
  }
  get s() { return this.data.settings; }
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { } }
  set(k, v) { this.data.settings[k] = v; this.write(); }
  record(id, r) { const b = this.data.best[id]; if (!b || r.score > b.score) this.data.best[id] = { score: r.score, rank: r.rank, combo: r.maxCombo }; this.write(); }
  reset() { this.data = JSON.parse(JSON.stringify(DEF)); this.write(); }
}
