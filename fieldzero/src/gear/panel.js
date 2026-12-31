// ARMORY の操作パネル:カテゴリ → 機種 → 装備・見た目 → プリセット保存。
import { CATS, ITEMS, ITEM_IDS, RARITY, COLORS, ACCENTS, FINISHES, PATTERNS, ACCESSORIES, EFFECTS, DEFAULT_LOOKS, cloneLook, normalizeLoadout } from './catalog.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const SLOT_JP = { primary: 'メイン', secondary: 'サブ' };

export function armoryPanel(bar, state, hooks) {
  // state = { id, settings } / hooks = { change(), click(), done() }
  const s = state.settings;
  const btn = (cls, text, fn, on) => { const b = el('button', cls + (on ? ' on' : ''), text); b.onclick = () => { hooks.click(); fn(); }; return b; };
  const row = (parent, title) => { if (title) parent.appendChild(el('h3', '', title)); const r = el('div', 'row'); parent.appendChild(r); return r; };
  const render = () => {
    const top = bar.scrollTop; bar.innerHTML = '';
    const id = state.id, d = ITEMS[id], lo = s.loadout, look = lo.looks[id], rar = RARITY[d.rarity];
    const update = () => { render(); hooks.change(); };
    bar.appendChild(el('h2', '', 'ARMORY'));
    const eq = el('div', 'eqline'); for (const slot of ['primary', 'secondary']) { const sp = el('span'); sp.append(el('small', '', SLOT_JP[slot]), el('b', '', ITEMS[lo[slot]].name)); eq.appendChild(sp); } bar.appendChild(eq);

    const cats = row(bar); cats.className = 'row cats';
    for (const c of CATS) {
      const b = btn('opt', c.en, () => { state.id = ITEM_IDS.find(k => ITEMS[k].cat === c.id && (k === lo.primary || k === lo.secondary)) || ITEM_IDS.find(k => ITEMS[k].cat === c.id); bar.scrollTop = 0; update(); }, d.cat === c.id);
      b.dataset.cat = c.id; b.appendChild(el('small', '', c.jp)); cats.appendChild(b);
    }
    const models = ITEM_IDS.filter(k => ITEMS[k].cat === d.cat);
    if (models.length > 1) { const m = row(bar, '機種'); for (const k of models) { const b = btn('opt', ITEMS[k].name, () => { state.id = k; update(); }, k === id); b.dataset.item = k; b.appendChild(el('small', '', ITEMS[k].jp)); m.appendChild(b); } }

    const card = el('div', 'icard'); card.style.borderColor = rar.css; bar.appendChild(card);
    const head = el('div', 'ihead'); head.append(el('b', '', d.name), el('i', '', rar.name)); head.lastChild.style.background = rar.css; card.appendChild(head);
    card.appendChild(el('p', '', d.desc));
    const info = d.kind === 'swing' ? 'タッチ型・回数の表示なし' : d.kind === 'throw' ? `1回の出番で${d.ammo}個` : `残り表示 ${d.ammo}・自動で充填`;
    card.appendChild(el('small', '', `${d.slots.map(x => SLOT_JP[x]).join('・')}で使える ／ ${info}${d.zoom ? ' ／ 覗いて拡大' : d.aim ? ' ／ 構えて狙える' : ''}`));
    const equip = el('div', 'row equip'); card.appendChild(equip);
    for (const slot of ['primary', 'secondary']) {
      if (!d.slots.includes(slot)) continue;
      const on = lo[slot] === id;
      const b = btn('opt', on ? `✓ ${SLOT_JP[slot]}に装備中` : `${SLOT_JP[slot]}に装備する`, () => {
        lo[slot] = id; const other = slot === 'primary' ? 'secondary' : 'primary';
        if (lo[other] === id) lo[other] = other === 'primary' ? 'rifle' : 'pistol';
        update();
      }, on);
      b.dataset.equip = slot; equip.appendChild(b);
    }

    const swatches = (title, list, key) => {
      const r = row(bar, title);
      for (const [k, name, css] of list) { const b = btn('swatch', '', () => { look[key] = k; update(); }, look[key] === k); b.style.background = css; b.title = name; b.setAttribute('aria-label', `${title} ${name}`); b.dataset.k = `${key}:${k}`; r.appendChild(b); }
    };
    const pick = (title, map, key) => { const r = row(bar, title); for (const [k, name] of Object.entries(map)) { const b = btn('opt', name, () => { look[key] = k; update(); }, look[key] === k); b.dataset.k = `${key}:${k}`; r.appendChild(b); } };
    swatches('本体の色', COLORS, 'color');
    swatches('差し色・光の色', ACCENTS, 'accent');
    pick('仕上げ', FINISHES, 'finish');
    pick('模様', PATTERNS, 'pattern');
    const acc = row(bar, 'アクセサリー');
    for (const [k, name] of Object.entries(ACCESSORIES)) {
      if (k === 'topper' && (id === 'sniper' || id === 'grenade' || id === 'knife')) continue;
      const b = btn('opt', name, () => { look.acc[k] = !look.acc[k]; update(); }, !!look.acc[k]); b.dataset.k = `acc:${k}`; acc.appendChild(b);
    }
    pick('レアリティ演出', EFFECTS, 'fx');
    const reset = row(bar); reset.style.marginTop = '8px'; reset.appendChild(btn('opt', 'この装備の見た目を初期に戻す', () => { lo.looks[id] = cloneLook(DEFAULT_LOOKS[id]); update(); }));

    bar.appendChild(el('h3', '', '装備プリセット（4つまで保存）'));
    s.presets.forEach((pr, i) => {
      const line = el('div', 'preset'); bar.appendChild(line);
      const active = pr && JSON.stringify(pr) === JSON.stringify(lo);
      const txt = el('span'); txt.append(el('b', '', `${i + 1}${active ? '　使用中' : ''}`), el('small', '', pr ? `${ITEMS[pr.primary].name} ／ ${ITEMS[pr.secondary].name}` : '空き')); line.appendChild(txt);
      const save = btn('opt', '保存', () => { s.presets[i] = normalizeLoadout(JSON.parse(JSON.stringify(lo))); update(); }); save.dataset.save = i; line.appendChild(save);
      const load = btn('opt', '呼び出す', () => { s.loadout = normalizeLoadout(JSON.parse(JSON.stringify(s.presets[i]))); state.id = s.loadout.primary; update(); }); load.dataset.load = i; load.disabled = !pr; line.appendChild(load);
    });
    bar.appendChild(el('p', 'note', '装備はすべてこのゲームの架空のもの。ドラッグで回転、ホイール・2本指で拡大。旗を運ぶ間はサブのみ。練習モードでは全装備を試せます。'));
    const a = el('div', 'actions'); const done = btn('btn', '決定', hooks.done); done.id = 'bArmoryDone'; a.appendChild(done); bar.appendChild(a);
    bar.scrollTop = top;
  };
  bar.classList.remove('hidden'); bar.classList.add('armory'); bar.scrollTop = 0; render();
}
