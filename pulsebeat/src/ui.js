// UIManager：画面・HUD・暗転。ゲーム専用の見た目（医療機器の表示ではない）
export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
export const logo = () => `<h1 class="logo">PULSE <b>BEAT</b></h1><p class="tag">EVERY SECOND MATTERS.</p><svg class="ecg" viewBox="0 0 420 34" preserveAspectRatio="none"><path d="M0 20H110l8-6 8 6h16l7 9 9-27 9 30 8-12h20l10-8 12 8h120l8-5 9 5h76"/></svg>`;
export class UIManager {
  constructor(root) {
    this.root = root;
    this.hud = el(`<div id="hud" hidden><div id="obj" hidden><small>MISSION</small><span></span></div><button id="menuBtn" aria-label="メニュー">☰</button><div id="dot"></div><button id="prompt" hidden></button><div id="seats" hidden></div><div id="toast" hidden></div></div>`);
    this.fadeEl = el(`<div id="fade"><div></div></div>`);
    root.append(this.hud, this.fadeEl);
    this.current = null;
    this.hud.querySelector('#menuBtn').addEventListener('click', () => this.onMenu && this.onMenu());
    addEventListener('keydown', e => {
      if (!this.current) return;
      if (['ArrowDown', 'ArrowUp'].includes(e.code) && !/INPUT|SELECT/.test(e.target.tagName)) { const b = [...this.current.querySelectorAll('button:not(:disabled)')]; if (!b.length) return; e.preventDefault(); const i = b.indexOf(document.activeElement); b[(i + (e.code === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); }
    });
  }
  // 画面を出して、data-act のボタンが押されたらその値を返す
  screen(html, { cls = 'dim', onReady, onAct } = {}) {
    this.close();
    const s = this.current = el(`<div class="screen ${cls}">${html}</div>`); this.root.append(s);
    return new Promise(res => {
      s.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; this.onClick && this.onClick(b.dataset.act); if (onAct && onAct(b.dataset.act, b, s) === false) return; res(b.dataset.act); });
      onReady && onReady(s);
    });
  }
  close() { if (this.current) this.current.remove(); this.current = null; }
  showHud(on) { this.hud.hidden = !on; }
  objective(text) { const o = this.hud.querySelector('#obj'); o.hidden = !text; if (text) o.querySelector('span').textContent = text; }
  prompt(label, touch) { const p = this.hud.querySelector('#prompt'); if (!label) { p.hidden = true; this._p = null; return; } if (label !== this._p) { this._p = label; p.innerHTML = ''; p.append(el(`<kbd>${touch ? 'タップ' : 'E'}</kbd>`), document.createTextNode(label)); } p.hidden = false; }
  seats(list, onPick) { const s = this.hud.querySelector('#seats'); s.hidden = !list; s.innerHTML = ''; if (list) list.forEach((n, i) => { const b = el(`<button></button>`); b.textContent = n; b.onclick = () => onPick(i); s.append(b); }); }
  toast(text, ms = 2600) { const t = this.hud.querySelector('#toast'); t.textContent = text; t.hidden = false; clearTimeout(this._tt); this._tt = setTimeout(() => t.hidden = true, ms); }
  async fade(on, title = '', sub = '') {
    const f = this.fadeEl, d = f.firstChild; d.innerHTML = '';
    if (title) d.append(el(`<div class="big"></div>`)), d.lastChild.textContent = title;
    if (sub) d.append(el(`<div class="small"></div>`)), d.lastChild.textContent = sub;
    f.classList.toggle('on', on); await new Promise(r => setTimeout(r, on ? 500 : 250));
  }
}
