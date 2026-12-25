/* ===== BettingManager：ゲーム内ポイントだけを使う予想。購入も換金もできない ===== */
export const BET_TYPES = {
  win: { name: '単勝', en: 'WIN', n: 1, help: '1着になる馬を当てる' },
  place: { name: '複勝', en: 'PLACE', n: 1, help: '3着までに入る馬を当てる' },
  exacta: { name: '2連単', en: 'EXACTA', n: 2, help: '1着と2着を順番どおりに当てる' },
  trifecta: { name: '3連単', en: 'TRIFECTA', n: 3, help: '1着・2着・3着を順番どおりに当てる' },
};
export const STAKES = [10, 50, 100, 500];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.floor(v * 10 + 1e-6) / 10;

export class BettingManager {
  constructor() { this.bets = []; this.table = null; }
  open(table) { this.table = table; this.bets = []; this.closed = false; }
  get staked() { return this.bets.reduce((a, b) => a + b.stake, 0); }
  /* picks は馬番の配列 */
  odds(type, picks) {
    const { pw, pp } = this.table, q = picks.map(no => pw[no - 1]);
    if (type === 'win') return r1(clamp(.85 / q[0], 1.1, 99.9));
    if (type === 'place') return r1(clamp(.85 / pp[picks[0] - 1], 1.1, 20));
    let p = q[0] * q[1] / (1 - q[0]);
    if (type === 'exacta') return r1(clamp(.85 / p, 1.5, 500));
    p *= q[2] / (1 - q[0] - q[1]);
    return r1(clamp(.85 / p, 2, 3000));
  }
  add(type, picks, stake, points) {
    if (this.closed) return '発走後は予想できません';
    if (picks.length !== BET_TYPES[type].n) return `馬を${BET_TYPES[type].n}頭選んでください`;
    if (new Set(picks).size !== picks.length) return '同じ馬は選べません';
    if (stake + this.staked > points) return 'ポイントが足りません';
    if (this.bets.length >= 8) return '予想は8件までです';
    this.bets.push({ type, picks: picks.slice(), stake, odds: this.odds(type, picks) });
    return '';
  }
  remove(i) { if (!this.closed) this.bets.splice(i, 1); }
  close() { this.closed = true; }
  /* order: 着順の馬番 */
  settle(order) {
    let payout = 0;
    const rows = this.bets.map(b => {
      const hit = b.type === 'place' ? order.slice(0, 3).includes(b.picks[0]) : b.picks.every((no, i) => order[i] === no);
      const get = hit ? Math.round(b.stake * b.odds) : 0; payout += get;
      return { ...b, hit, get };
    });
    return { rows, payout, stake: this.staked, gain: payout - this.staked };
  }
}
