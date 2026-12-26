// 画面表示（HUD・ショップ・メニュー・クリア演出・タッチ操作）
import { TOOLS, UPGRADES, CARTS, STAGES, ENH_MAX, enhPrice } from './data.js';
import { fmt, clamp } from './util.js';
import css from './ui.css';

const S = (body, vb = '0 0 64 64') => `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
export const ICONS = [
  S('<path d="M22 34V14a4 4 0 0 1 8 0v16-20a4 4 0 0 1 8 0v20-16a4 4 0 0 1 8 0v20-9a4 4 0 0 1 8 0v17c0 11-8 18-18 18-9 0-12-4-18-14l-6-9c-2-4 3-7 6-4l4 6"/>'),
  S('<path d="M40 24 56 8"/><path d="M50 6l8 8"/><path d="M12 30l22-8 8 8-8 22c-8 8-24 6-26-2s0-16 4-20z"/><circle cx="20" cy="42" r="3"/><circle cx="29" cy="40" r="3"/>'),
  S('<path d="M8 50h34l-6-18H14z"/><path d="M25 32V12"/><path d="M50 8 46 34"/><path d="M39 34h14l3 16H36z"/>'),
  S('<path d="M50 6 28 36"/><path d="M14 34l28 12-6 12-30-12z"/><path d="M14 47l-3 9M24 51l-3 9"/>'),
  S('<path d="M10 24h26a10 10 0 0 1 0 20H26l-4 12h-8l3-13c-8-2-9-19-7-19z"/><path d="M46 28l14-6v24l-14-6"/>'),
  S('<rect x="24" y="22" width="30" height="30" rx="8"/><path d="M24 34H16c-6 0-8-6-8-12V10"/><path d="M4 8h12"/><circle cx="32" cy="56" r="3"/><circle cx="48" cy="56" r="3"/><path d="M32 32h14"/>'),
  S('<path d="M14 16h10l8 14"/><rect x="18" y="28" width="38" height="18" rx="6"/><circle cx="26" cy="52" r="6"/><circle cx="50" cy="52" r="5"/><path d="M4 54h12M6 48l8 6"/>'),
  S('<rect x="16" y="20" width="36" height="22" rx="5"/><path d="M24 20v-8h18v8"/><path d="M4 46h56"/><circle cx="14" cy="54" r="5"/><circle cx="32" cy="54" r="5"/><circle cx="50" cy="54" r="5"/><path d="M52 8v6M46 10l3 4M58 10l-3 4"/>')
];
const COIN = '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#ffc531" stroke="#a86a00" stroke-width="2.4"/><circle cx="16" cy="16" r="9.5" fill="none" stroke="#fff2b8" stroke-width="2"/><path d="M19.5 12.5c-4-3-9 1-3.5 3.3s.5 6.5-3.8 3.7M16 9v14" fill="none" stroke="#8a5200" stroke-width="2.2" stroke-linecap="round"/></svg>';
const BAG = S('<path d="M20 22c-8 6-12 16-10 26 1 7 7 10 22 10s21-3 22-10c2-10-2-20-10-26l6-12c-8 4-10-2-18-2s-10 6-18 2z"/><path d="M20 22h24"/>');
const UPI = { cap: BAG, speed: S('<path d="M10 20h18M6 32h16M10 44h18"/><path d="M34 14l20 18-20 18z"/>'), rate: S('<path d="M34 4 14 36h16l-4 24 22-34H32z"/>'), range: S('<circle cx="32" cy="32" r="7"/><circle cx="32" cy="32" r="18"/><path d="M32 4v8M32 52v8M4 32h8M52 32h8"/>') };

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

export function createUI(root, cb) {
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  root.innerHTML = '';
  const hud = el('div', 'hud hidden'); root.appendChild(hud);
  hud.innerHTML = `
    <div class="tl"><div class="logo">BB CLEANUP <span>✦</span></div><div class="money">${COIN}<b>$ <i data-k="money">0</i></b></div></div>
    <div class="tr">
      <div class="boxes">
        <div class="box"><small>COLLECTED</small><b data-k="collected">0</b></div>
        <div class="box capbox"><small>CAPACITY</small><b>${BAG}<span data-k="held">0</span><em>/<span data-k="cap">1</span></em></b></div>
        <div class="box stage"><small data-k="stageNo">STAGE 1</small><b data-k="stageName">SMALL WAREHOUSE</b></div>
      </div>
      <div class="prog"><small>COLLECTION PROGRESS</small><div class="bar"><div data-k="bar"></div></div><b data-k="pct">0%</b></div>
      <div class="remain" data-k="remain"></div>
    </div>
    <div class="bl"><div class="toolname" data-k="toolname">素手</div><div class="slots" data-k="slots"></div></div>
    <div class="br">
      <div><kbd>左クリック</kbd>回収（長押し）</div><div><kbd>E</kbd>回収ボックスに入れる</div><div><kbd>Tab</kbd>ショップを開く</div><div><kbd>Shift</kbd>走る</div><div><kbd>F</kbd>残りを探す</div><div><kbd>Esc</kbd>メニュー</div>
    </div>
    <div class="cross"><i></i></div>
    <div class="prompt" data-k="prompt"></div>
    <div class="marks" data-k="marks"></div>
    <div class="toasts" data-k="toasts"></div>
    <button class="menubtn" data-a="menu" aria-label="メニュー">≡</button>
    <div class="touch">
      <div class="stick" data-k="stick"><i></i></div>
      <button class="t-act" data-k="tact">回収</button>
      <button class="t-e" data-a="use">E<small>使う</small></button>
      <button class="t-shop" data-a="shop">ショップ</button>
      <button class="t-run" data-k="trun">走る</button>
    </div>`;
  const q = k => hud.querySelector(`[data-k="${k}"]`);
  const k = {}; ['money', 'collected', 'held', 'cap', 'stageNo', 'stageName', 'bar', 'pct', 'remain', 'toolname', 'slots', 'prompt', 'marks', 'toasts', 'stick', 'tact', 'trun'].forEach(n => { k[n] = q(n); });
  const capbox = hud.querySelector('.capbox'), moneyBox = hud.querySelector('.money');
  hud.addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (a) { e.stopPropagation(); cb.action(a.dataset.a, a.dataset.v); } });

  const slots = TOOLS.map((t, i) => {
    const b = el('button', 'slot', ICONS[i] + `<span>${i + 1}</span><em>🔒</em>`); b.dataset.a = 'equip'; b.dataset.v = i; b.title = t.name; k.slots.appendChild(b); return b;
  });

  let last = {}, shown = { money: 0 };
  const bump = e => { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
  function set(key, val, node, anim) {
    if (last[key] === val) return false;
    last[key] = val; node.textContent = val; if (anim) bump(node); return true;
  }
  function update(s, dt) {
    if (shown.money !== s.money) {
      const d = s.money - shown.money;
      shown.money = Math.abs(d) < 1.5 ? s.money : shown.money + d * clamp(dt * 9, 0, 1);
      if (d > 0 && !moneyBox.classList.contains('bump')) bump(moneyBox);
    } else moneyBox.classList.remove('bump');
    set('money', fmt(shown.money), k.money);
    set('collected', fmt(s.collected), k.collected, true);
    set('held', fmt(s.held), k.held, true);
    set('cap', fmt(s.cap), k.cap);
    set('stageNo', 'STAGE ' + (s.stage + 1), k.stageNo);
    set('stageName', STAGES[s.stage].name, k.stageName);
    const pct = s.remaining === 0 ? '100%' : (s.collected / s.total < 0.1 ? (Math.floor(s.collected / s.total * 1000) / 10).toFixed(1) : Math.floor(s.collected / s.total * 100)) + '%';
    if (set('pct', pct, k.pct)) k.bar.style.width = (s.collected / s.total * 100) + '%';
    set('remain', 'のこり ' + fmt(s.remaining) + ' 個', k.remain);
    set('toolname', TOOLS[s.tool].name, k.toolname);
    const sig = s.tool + ':' + s.owned.join();
    if (last.sig !== sig) { last.sig = sig; slots.forEach((b, i) => { b.classList.toggle('on', i === s.tool); b.classList.toggle('locked', !s.owned.includes(i)); }); }
    const full = s.held >= s.cap;
    if (last.full !== full) { last.full = full; capbox.classList.toggle('full', full); }
  }
  let promptText = null;
  function prompt(t) { if (t === promptText) return; promptText = t; k.prompt.innerHTML = t || ''; k.prompt.classList.toggle('show', !!t); }
  function toast(t, cls = '') {
    const e = el('div', 'toast ' + cls, t); k.toasts.appendChild(e);
    while (k.toasts.children.length > 3) k.toasts.firstChild.remove();
    setTimeout(() => e.remove(), 2600);
  }
  function gain(n) { const e = el('div', 'gain', '+ $' + fmt(n)); moneyBox.appendChild(e); setTimeout(() => e.remove(), 1400); }
  const markPool = [];
  function markers(list) {
    while (markPool.length < list.length) { const m = el('div', 'mark', '<i></i><b></b>'); k.marks.appendChild(m); markPool.push(m); }
    markPool.forEach((m, i) => {
      const d = list[i];
      if (!d) { m.style.display = 'none'; return; }
      m.style.display = 'block'; m.style.transform = `translate(${d.x}px, ${d.y}px)`; m.className = 'mark ' + d.cls + (d.off ? ' off' : '');
      m.firstChild.style.transform = d.off ? `rotate(${d.ang}rad)` : '';
      if (m.lastChild.textContent !== d.label) m.lastChild.textContent = d.label;
    });
  }

  /* ---------- 画面（モーダル） ---------- */
  const layer = el('div', 'layer'); root.appendChild(layer);
  let open = null, data = null, tab = 'tools', icons = ICONS;
  function show(name, html, cls = '') {
    open = name; layer.innerHTML = `<div class="panel ${cls}">${html}</div>`; layer.className = 'layer show ' + name; hud.classList.toggle('dim', name !== 'clear');
  }
  function close() { open = null; layer.className = 'layer'; layer.innerHTML = ''; hud.classList.remove('dim'); }
  layer.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (!a || a.disabled) return;
    e.stopPropagation();
    if (a.dataset.a === 'tab') { tab = a.dataset.v; renderShop(); return; }
    cb.action(a.dataset.a, a.dataset.v, a);
  });
  layer.addEventListener('input', e => { const a = e.target.closest('[data-o]'); if (a) cb.option(a.dataset.o, a.type === 'checkbox' ? a.checked : a.type === 'range' ? +a.value : a.value); });

  const price = (p, money) => `<span class="price ${money < p ? 'short' : ''}">${COIN}$${fmt(p)}</span>`;
  function renderShop() {
    const s = data(), scroll = layer.querySelector('.scroll'), y = scroll && open === 'shop' ? scroll.scrollTop : 0;
    let body = '';
    if (tab === 'tools') {
      body = '<div class="cards">' + TOOLS.map((t, i) => {
        const own = s.owned.includes(i), eq = s.tool === i, lv = s.enh[i];
        const perf = `容量 ${fmt(cb.capOf(i))} ／ ${t.mode === 'tap' ? 'クリックで回収' : '長押しで連続回収'}`;
        const main = own ? (eq ? '<button class="btn on" disabled>装備中</button>' : `<button class="btn" data-a="equip" data-v="${i}">装備する</button>`)
          : `<button class="btn buy" data-a="buyTool" data-v="${i}" ${s.money < t.price ? 'disabled' : ''}>購入する</button>`;
        const sub = !own ? price(t.price, s.money) : lv >= ENH_MAX ? '<span class="max">性能強化 MAX</span>'
          : `<button class="btn enh" data-a="enh" data-v="${i}" ${s.money < enhPrice(i, lv) ? 'disabled' : ''}>性能強化 Lv${lv + 1}　$${fmt(enhPrice(i, lv))}</button>`;
        return `<div class="card ${eq ? 'eq' : ''} ${own ? 'own' : ''}"><div class="ic">${icons[i]}</div><div class="nm"><b>${t.name}</b><small>LEVEL ${i} ・ ${t.en}${own && lv ? ' ・ 強化' + lv : ''}</small></div><p>${t.desc}<br><span>${perf}</span></p><div class="act">${sub}${main}</div></div>`;
      }).join('') + '</div>';
    } else if (tab === 'up') {
      body = '<div class="cards">' + UPGRADES.map(u => {
        const lv = s.up[u.id], p = u.prices[lv];
        return `<div class="card"><div class="ic">${UPI[u.id]}</div><div class="nm"><b>${u.name}</b><small>Lv ${lv} / ${u.max}</small></div><p>${u.unit} +${Math.round(u.per * 100)}% ずつ<br><span>いま +${Math.round(u.per * lv * 100)}%</span></p><div class="act">${lv >= u.max ? '<span class="max">MAX</span>' : price(p, s.money) + `<button class="btn buy" data-a="buyUp" data-v="${u.id}" ${s.money < p ? 'disabled' : ''}>購入する</button>`}</div></div>`;
      }).join('') + (() => {
        const n = CARTS[s.cart + 1];
        return `<div class="card"><div class="ic">${S('<path d="M6 12h8l6 30h32l6-22H18"/><circle cx="26" cy="52" r="5"/><circle cx="48" cy="52" r="5"/>')}</div><div class="nm"><b>回収カート</b><small>${CARTS[s.cart].name}</small></div><p>後ろをついてくる台車。<br><span>持てる数 +${fmt(CARTS[s.cart].add)}${n ? ' → +' + fmt(n.add) : ''}</span></p><div class="act">${n ? price(n.price, s.money) + `<button class="btn buy" data-a="buyCart" ${s.money < n.price ? 'disabled' : ''}>購入する</button>` : '<span class="max">MAX</span>'}</div></div>`;
      })() + '</div>';
    } else {
      body = '<div class="cards">' + STAGES.map((t, i) => {
        const un = s.unlocked[i], here = s.stage === i, p = s.progress[i];
        return `<div class="card ${here ? 'eq' : ''}"><div class="ic num">${i + 1}</div><div class="nm"><b>${t.name}</b><small>${t.ja} ・ BB弾 ${fmt(t.count)}個 ・ 1個 $${t.price}</small></div><p><span class="pbar"><i style="width:${p * 100}%"></i></span>${s.done[i] ? '100% CLEANED ✔' : Math.floor(p * 100) + '%'}</p><div class="act">${here ? '<button class="btn on" disabled>いまここ</button>' : un ? `<button class="btn" data-a="goStage" data-v="${i}">移動する</button>` : '<button class="btn" disabled>🔒 前のステージを100%</button>'}</div></div>`;
      }).join('') + '</div>';
    }
    show('shop', `
      <header><h2>清掃用品ショップ</h2><div class="money">${COIN}<b>$ ${fmt(s.money)}</b></div><button class="x" data-a="close">×</button></header>
      <nav>${[['tools', '道具'], ['up', '強化・カート'], ['stage', 'ステージ']].map(([id, n]) => `<button class="${tab === id ? 'on' : ''}" data-a="tab" data-v="${id}">${n}</button>`).join('')}</nav>
      <div class="scroll">${body}</div>
      <footer>Tab / Esc で閉じる</footer>`, 'shop');
    const sc = layer.querySelector('.scroll'); if (sc) sc.scrollTop = y;
  }
  const openShop = (getData, t) => { data = getData; if (t) tab = t; renderShop(); };

  const HELP = `<div class="help">
      <div><b>PC</b>WASD：移動 ／ マウス：見る ／ 左クリック：回収（長押し） ／ E：箱に入れる ／ Tab：ショップ ／ Shift：走る ／ 1〜8：道具 ／ F：残りを探す</div>
      <div><b>スマホ</b>左の丸：移動 ／ 右側を指でなぞる：見る ／ 回収ボタン：回収</div></div>`;
  function start(hasSave) {
    show('start', `<div class="biglogo">BB CLEANUP<span>✦</span></div><p class="lead">床じゅうのBB弾を集めて売り、道具を育てて、施設をピカピカにしよう。</p>
      <button class="btn big" data-a="play">${hasSave ? '▶ つづきから' : '▶ はじめる'}</button>${HELP}<p class="note">進み具合はこの端末に自動で保存されます。音が出ます。</p>`, 'startp');
  }
  function menu(o) {
    const opt = (name, val, list) => `<select data-o="${name}">${list.map(([v, t]) => `<option value="${v}" ${v === val ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    const rng = (name, val, max = 1, min = 0) => `<input type="range" data-o="${name}" min="${min}" max="${max}" step="0.05" value="${val}">`;
    show('menu', `<header><h2>メニュー</h2><button class="x" data-a="close">×</button></header>
      <div class="scroll">
      <div class="mrow"><button class="btn buy" data-a="close">つづける</button><button class="btn" data-a="shop">ショップ</button><button class="btn" data-a="stages">ステージ移動</button></div>
      <label>BB弾の見た目の大きさ ${opt('size', o.size, [['big', '大きめ（見やすい）'], ['mid', '中くらい'], ['real', '実寸に近い（約9mm）']])}</label>
      <label>画質 ${opt('quality', o.quality, [['auto', '自動'], ['high', '高'], ['mid', '中'], ['low', '軽い']])}</label>
      <label>効果音 ${rng('sfx', o.sfx)}</label><label>BGM ${rng('bgm', o.bgm)}</label><label>環境音 ${rng('amb', o.amb)}</label>
      <label>視点の速さ ${rng('sens', o.sens, 2.5, 0.3)}</label>
      <label>上下の視点を反対にする <input type="checkbox" data-o="invert" ${o.invert ? 'checked' : ''}></label>
      ${HELP}
      <button class="btn danger" data-a="reset">セーブを消して最初から</button>
      <p class="note">効果音の一部：Luka Aleksic（CC0）／壁の質感：ambientCG（CC0）／3D描画：three.js（MIT）</p>
      </div>`, 'menup');
  }
  function clear(info) {
    show('clear', `<div class="cleaned"><span>100%</span> CLEANED!</div>
      <p class="lead">${STAGES[info.stage].name} のBB弾 ${fmt(info.total)} 個をすべて回収しました。</p>
      <p class="bonus">${COIN}クリアボーナス $${fmt(info.bonus)}</p>
      <div class="mrow">${info.next != null ? `<button class="btn buy big" data-a="goStage" data-v="${info.next}">次のステージへ ▶</button>` : '<p class="lead all">全ステージ制覇！ おそうじマスターです。</p>'}<button class="btn" data-a="close">このまま歩く</button></div>`, 'clearp');
  }
  function loading(t) { show('loading', `<div class="biglogo">BB CLEANUP<span>✦</span></div><p class="lead">${t}</p><div class="spin"></div>`, 'startp'); }

  return {
    setIcons(urls) { icons = urls.map(u => `<img src="${u}" alt="" draggable="false">`); slots.forEach((b, i) => { const s = b.querySelector('svg'); if (s) s.outerHTML = icons[i]; }); },
    update, prompt, toast, gain, markers, openShop, refreshShop: () => { if (open === 'shop') renderShop(); }, start, menu, clear, loading, close,
    get open() { return open; }, showHud(v) { hud.classList.toggle('hidden', !v); }, setTouch(v) { document.body.classList.toggle('touchmode', v); },
    resetMoney(v) { shown.money = v; last = {}; }, stick: k.stick, tact: k.tact, trun: k.trun
  };
}
