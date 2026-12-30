// コントローラーでメニューを操作する:十字キー/左スティックで移動、Aで決定、Bで戻る、右スティックで送る。
import { BTN } from '../core/pad.js';

const $ = s => document.querySelector(s);
const shown = e => e && !e.classList.contains('hidden');
const BACK = ['戻る', '閉じる', '試合に戻る', '続ける'];

export class PadNav {
  // hooks: menuId() / escape() / armory() / turn(dx) / zoom(k)
  constructor(hooks) { this.hooks = hooks; this.cur = null; this.key = ''; this.at = null; this.held = ''; this.wait = 0; }

  root() {
    if (shown($('#error'))) return $('#error .panel');
    if (shown($('#loading'))) return $('#loading');
    if (shown($('#screen'))) return $('#panel');
    if (shown($('#customBar'))) return $('#customBar');
    if (shown($('#title'))) return $('#title');
    return null;
  }
  list(root) { return [...root.querySelectorAll('button, input')].filter(e => !e.disabled && !e.hidden && e.getClientRects().length); }

  clear() { this.cur?.classList.remove('padfocus'); this.cur = null; this.key = ''; }
  focus(e) {
    this.cur?.classList.remove('padfocus'); this.cur = e || null;
    if (!e) return;
    e.classList.add('padfocus'); e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = e.getBoundingClientRect(); this.at = [r.left + r.width / 2, r.top + r.height / 2];
  }
  initial(root, list) {
    if (root.id === 'customBar') return list.find(e => e.classList.contains('on')) || list[0];
    // 待合室の「抜ける」には最初から合わせない(うっかり抜けないように)
    return list.find(e => e.classList.contains('btn') && !e.classList.contains('ghost')) || list.find(e => e.id !== 'bQuit');
  }
  // 画面が変わったら最初の位置へ。同じ画面の描き直しなら近い所へ戻す
  sync(root, list) {
    const key = `${root.id}|${this.hooks.menuId()}|${root.querySelector('h1')?.textContent || ''}`;
    if (key !== this.key) { this.key = key; this.focus(this.initial(root, list)); return; }
    if (this.cur && list.includes(this.cur)) { if (!this.cur.classList.contains('padfocus')) this.cur.classList.add('padfocus'); return; }
    if (!this.at) return;
    const d = e => { const r = e.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - this.at[0], r.top + r.height / 2 - this.at[1]); };
    this.focus(list.slice().sort((a, b) => d(a) - d(b))[0]);
  }
  move(dir, list) {
    if (!this.cur) { this.focus(list[0]); return; }
    const a = this.cur.getBoundingClientRect(), vert = dir === 'up' || dir === 'down', sign = dir === 'down' || dir === 'right' ? 1 : -1;
    let best = null, score = Infinity;
    for (const e of list) {
      if (e === this.cur) continue;
      const b = e.getBoundingClientRect();
      const ahead = vert ? (b.top + b.height / 2 - a.top - a.height / 2) * sign : (b.left + b.width / 2 - a.left - a.width / 2) * sign;
      // 進む向きにはっきり先にあるものだけ
      const clear = vert ? (sign > 0 ? b.top >= a.bottom - 6 : b.bottom <= a.top + 6) : (sign > 0 ? b.left >= a.right - 6 : b.right <= a.left + 6);
      if (!clear || ahead <= 0) continue;
      const gap = vert ? Math.max(0, b.left - a.right, a.left - b.right) : Math.max(0, b.top - a.bottom, a.top - b.bottom);
      const off = vert ? Math.abs(b.left + b.width / 2 - a.left - a.width / 2) : Math.abs(b.top + b.height / 2 - a.top - a.height / 2);
      if (!vert && gap > 0) continue; // 左右は同じ段の中だけ
      const s = ahead + gap * 3 + off * 0.2;
      if (s < score) { score = s; best = e; }
    }
    // 左右の端では、前後の項目へ
    if (!best && !vert) { const i = list.indexOf(this.cur) + sign; best = list[i] || null; }
    if (best) this.focus(best);
  }
  back(root, list) {
    const b = list.find(e => e.id === 'bArmoryDone' || e.id === 'bDone') || list.find(e => e.tagName === 'BUTTON' && BACK.includes(e.firstChild?.textContent));
    if (b) b.click(); else if (this.hooks.menuId() === 'pause') this.hooks.escape();
  }

  // メニューが出ている間は true(ゲームの操作には渡さない)
  update(p, dt) {
    const root = this.root();
    if (!root) { this.clear(); this.fresh = false; return false; }
    if (root.id === 'loading') return true;
    const list = this.list(root);
    this.sync(root, list);

    const dir = p.down(BTN.UP) || p.l.y < -0.6 ? 'up' : p.down(BTN.DOWN) || p.l.y > 0.6 ? 'down' : p.down(BTN.LEFT) || p.l.x < -0.6 ? 'left' : p.down(BTN.RIGHT) || p.l.x > 0.6 ? 'right' : '';
    if (this.fresh) { this.fresh = false; this.held = dir; this.wait = 0.38; return true; }
    let go = false;
    if (dir !== this.held) { this.held = dir; this.wait = 0.38; go = !!dir; }
    else if (dir && (this.wait -= dt) <= 0) { this.wait = 0.11; go = true; }
    if (go) {
      const c = this.cur;
      if (c?.type === 'range' && (dir === 'left' || dir === 'right')) {
        dir === 'right' ? c.stepUp() : c.stepDown();
        c.dispatchEvent(new Event('input', { bubbles: true }));
      } else this.move(dir, list);
    }

    if (this.hooks.armory()) {
      if (p.r.x) this.hooks.turn(p.r.x * 420 * dt);
      if (p.down(BTN.LT)) this.hooks.zoom(1 - dt); if (p.down(BTN.RT)) this.hooks.zoom(1 + dt);
    }
    if (Math.abs(p.r.y) > 0.3) root.scrollTop += p.r.y * 700 * dt;

    const c = this.cur;
    if (p.edge(BTN.A) && c) { if (c.tagName === 'INPUT') c.focus(); else c.click(); }
    else if (p.edge(BTN.B)) this.back(root, list);
    else if (p.edge(BTN.MENU)) {
      const main = list.find(e => ['bStart', 'bJoin', 'bDone', 'bArmoryDone'].includes(e.id));
      if (main) main.click(); else this.back(root, list);
    }
    return true;
  }
}
