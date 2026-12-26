// エイム（中心からの距離）とリズム（拍との時間差）を別々に採点し、低い方を最終判定にする。
import { posAt } from './chart.js';

export const GRADES = ['MISS', 'GOOD', 'GREAT', 'PERFECT'];
export const AIM_PERFECT = 0.35, AIM_GREAT = 0.65;
const POINTS = [0, 400, 700, 1000];
const WEIGHT = [0, 0.45, 0.75, 1];

export const aimGrade = d => d <= AIM_PERFECT ? 3 : d <= AIM_GREAT ? 2 : d <= 1 ? 1 : 0;
export const timeGrade = (dt, w) => { const a = Math.abs(dt); return a <= w[0] ? 3 : a <= w[1] ? 2 : a <= w[2] ? 1 : 0; };
export const aimScore = d => d > 1 ? 0 : d <= 0.2 ? 100 : 100 - (d - 0.2) / 0.8 * 50;
export const timeScore = (dt, w) => { const a = Math.abs(dt), h = w[0] / 2; return a > w[2] ? 0 : a <= h ? 100 : 100 - (a - h) / (w[2] - h) * 50; };

// 視線（始点と向き）が球のどこを通るか。戻り値は中心からの距離÷半径。
export function rayOffset(o, d, c, r) {
  const vx = c.x - o.x, vy = c.y - o.y, vz = c.z - o.z;
  const s = vx * d.x + vy * d.y + vz * d.z;
  if (s <= 0) return Infinity;
  return Math.sqrt(Math.max(0, vx * vx + vy * vy + vz * vz - s * s)) / r;
}

export class Judge {
  constructor(chart) {
    this.chart = chart;
    this.windows = chart.diff.windows;
    this.done = new Uint8Array(chart.notes.length);
    this.first = 0;
    this.score = 0; this.combo = 0; this.maxCombo = 0;
    this.count = [0, 0, 0, 0]; // MISS, GOOD, GREAT, PERFECT
    this.wild = 0; this.expired = 0; this.hits = 0;
    this.aimSum = 0; this.timeSum = 0;
    this.history = [];
    this._p = { x: 0, y: 0, z: 0 };
  }
  push(g, extra) {
    this.count[g]++;
    if (g) { this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); }
    else this.combo = 0;
    this.history.push({ g, ...extra });
  }
  // t = 撃った瞬間の曲の位置（秒、タイミング補正ずみ）。tp = その瞬間に画面に出ている曲の位置（的の場所を出すのに使う）
  shoot(t, origin, dir, tp = t) {
    const { notes } = this.chart, w = this.windows;
    let best = null, bestD = 0, bestScore = Infinity, early = null;
    for (let i = this.first; i < notes.length; i++) {
      const n = notes[i];
      if (n.t - t > 4) break;
      if (this.done[i] || tp < n.spawn + 0.03) continue;
      const d = rayOffset(origin, dir, posAt(n, tp, this._p), n.radius);
      if (d > 1) continue;
      const dt = t - n.t;
      if (dt < -w[2]) { if (!early) early = { n, d, dt }; continue; }
      if (dt > w[2]) continue;
      const s = Math.abs(dt) + d * 0.02;
      if (s < bestScore) { best = n; bestD = d; bestScore = s; }
    }
    if (!best) {
      this.wild++;
      const reason = early ? 'early' : 'empty';
      this.push(0, { reason });
      return { grade: 0, reason, note: early ? early.n : null, dt: early ? early.dt : 0 };
    }
    const dt = t - best.t;
    const ag = aimGrade(bestD), tg = timeGrade(dt, w);
    const grade = Math.min(ag, tg);
    const as = aimScore(bestD), ts = timeScore(dt, w);
    this.done[best.id] = 1;
    this.hits++; this.aimSum += as; this.timeSum += ts;
    this.push(grade, { dt, d: bestD });
    const points = Math.round(POINTS[grade] * (0.5 + (as + ts) / 400) * (1 + Math.min(this.combo, 100) / 100));
    this.score += points;
    const point = { ...posAt(best, tp, this._p) };
    return { grade, aim: ag, rhythm: tg, note: best, dt, d: bestD, aimScore: as, timeScore: ts, points, point };
  }
  // 判定時間を過ぎた的は MISS
  expire(t) {
    const { notes } = this.chart, out = [];
    const limit = this.windows[2] + 0.04;
    for (let i = this.first; i < notes.length; i++) {
      const n = notes[i];
      if (t - n.t <= limit) break;
      if (!this.done[i]) { this.done[i] = 1; this.expired++; this.push(0, { reason: 'late' }); out.push(n); }
    }
    while (this.first < notes.length && this.done[this.first]) this.first++;
    return out;
  }
  get finished() { return this.first >= this.chart.notes.length; }
  summary() {
    const total = this.chart.notes.length;
    const judged = this.hits + this.expired;
    const aimAcc = this.hits + this.wild ? this.aimSum / (this.hits + this.wild) : 0;
    const rhythmAcc = this.hits + this.expired ? this.timeSum / (this.hits + this.expired) : 0;
    const perf = (this.count[1] * WEIGHT[1] + this.count[2] * WEIGHT[2] + this.count[3] * WEIGHT[3]) / Math.max(1, total + this.wild * 0.5);
    const rank = perf >= 0.92 && this.expired + this.wild <= total * 0.04 ? 'S' : perf >= 0.78 ? 'A' : perf >= 0.62 ? 'B' : perf >= 0.42 ? 'C' : 'D';
    return {
      score: this.score, aimAcc, rhythmAcc, hitRate: total ? this.hits / total * 100 : 0, maxCombo: this.maxCombo,
      perfect: this.count[3], great: this.count[2], good: this.count[1], miss: this.count[0], wild: this.wild, expired: this.expired,
      total, judged, rank, perf,
    };
  }
}
