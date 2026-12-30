// Xbox などのコントローラー。ブラウザの「標準配置」の番号で読む。
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const DEAD = 0.16;

// スティックの遊び(中心のぶれ)を丸く取り除く
function stick(x = 0, y = 0) {
  const l = Math.hypot(x, y);
  if (l < DEAD) return { x: 0, y: 0, m: 0 };
  const m = Math.min(1, (l - DEAD) / (1 - DEAD));
  return { x: x / l * m, y: y / l * m, m };
}

export class Pad {
  constructor() { this.prev = []; }
  get device() {
    let list = [];
    try { list = navigator.getGamepads?.() || []; } catch { return null; } // 埋め込み先で例外になることがある
    let other = null;
    for (const p of list) {
      if (!p || !p.connected) continue;
      if (p.mapping === 'standard') return p;
      other ||= p.buttons.length >= 12 ? p : null;
    }
    return other;
  }
  read() {
    const d = this.device;
    if (!d) { this.prev = []; return null; }
    // 引き金は少し引いた所で反応させる
    const down = d.buttons.map((b, i) => !!b && (i === BTN.LT || i === BTN.RT ? b.value > 0.3 || b.pressed : b.pressed));
    const prev = this.prev; this.prev = down;
    const l = stick(d.axes[0], d.axes[1]), r = stick(d.axes[2], d.axes[3]);
    return { down: i => !!down[i], edge: i => !!down[i] && !prev[i], l, r, active: down.some(Boolean) || l.m > 0.3 || r.m > 0.3 };
  }
  rumble(pattern) {
    const ms = Array.isArray(pattern) ? pattern.reduce((a, b) => a + b, 0) : +pattern || 100;
    this.device?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: 0.7, weakMagnitude: 0.5 })?.catch?.(() => {});
  }
}
