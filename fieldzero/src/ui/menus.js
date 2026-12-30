// 施設のメニュー(フィールド選択・装備・設定・ルール・結果)。
import { TEAM, SKINS, HAIR_COLORS, CLOTH_COLORS, PATTERNS, PATTERN_JP, camoCanvas } from '../chars/human.js';
import { MODES } from '../game/match.js';
import { ITEMS } from '../gear/catalog.js';
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export const FIELDS = {
  woodland: { name: 'WOODLAND', jp: '森', desc: '密な木々と沢、丸太の遮蔽' },
  industrial: { name: 'INDUSTRIAL', jp: '屋内倉庫', desc: '鉄骨とコンテナ、天窓の光' },
  town: { name: 'ABANDONED TOWN', jp: '廃れた町', desc: '古い建物と草むした通り' },
  openfield: { name: 'OPEN FIELD', jp: '屋外広場', desc: '広い草地と競技用の構造物' },
};
export const WEATHER = { clear: '晴れ', overcast: 'くもり', rain: '雨' };
const LEVEL_JP = { easy: 'やさしい', normal: 'ふつう', hard: 'つよい' };

function chips(parent, title, entries, current, onPick) {
  if (title) parent.appendChild(el('h3', '', title));
  const row = el('div', 'row'); parent.appendChild(row);
  for (const [key, label, sub] of entries) {
    const b = el('button', 'opt' + (key === current ? ' on' : ''), label);
    if (sub) b.appendChild(el('small', '', sub));
    b.onclick = () => { row.querySelectorAll('.opt').forEach(x => x.classList.remove('on')); b.classList.add('on'); onPick(key); };
    row.appendChild(b);
  }
  return row;
}
function actions(parent, list) {
  const a = el('div', 'actions'); parent.appendChild(a);
  for (const [label, fn, ghost, id] of list) { const b = el('button', 'btn' + (ghost ? ' ghost' : ''), label); if (id) b.id = id; b.onclick = fn; a.appendChild(b); }
}

export { chips, actions, el };

export class Menus {
  constructor(audio) { this.audio = audio; this.screen = $('#screen'); this.panel = $('#panel'); this.bar = $('#customBar'); this.open = null; this.onClose = null; }
  begin(id, h2, h1) {
    this.open = id; this.panel.innerHTML = ''; this.screen.classList.remove('hidden');
    this.panel.appendChild(el('h2', '', h2)); this.panel.appendChild(el('h1', '', h1)); this.panel.scrollTop = 0;
    return this.panel;
  }
  close() { this.open = null; this.screen.classList.add('hidden'); this.bar.classList.add('hidden'); }

  fieldSelect(s, onStart, onBack, onArmory) {
    const p = this.begin('field', 'FIELD SELECT', 'フィールドとルールを選ぶ');
    const cards = el('div', 'cards'); p.appendChild(cards);
    for (const [id, f] of Object.entries(FIELDS)) {
      const b = el('button', 'card' + (s.field === id ? ' on' : ''));
      b.style.backgroundImage = `url(a/thumbs/${id}.jpg)`; b.dataset.field = id;
      const sp = el('span', '', f.name); sp.appendChild(el('small', '', `${f.jp}｜${f.desc}`)); b.appendChild(sp);
      b.onclick = () => { this.audio.click(); s.field = id; cards.querySelectorAll('.card').forEach(x => x.classList.remove('on')); b.classList.add('on'); syncWeather(); };
      cards.appendChild(b);
    }
    chips(p, 'ルール', Object.entries(MODES).map(([k, m]) => [k, m.jp, m.name]), s.mode, k => { this.audio.click(); s.mode = k; desc.textContent = MODES[k].desc; });
    const desc = el('p', '', MODES[s.mode].desc); desc.style.cssText = 'font-size:12px;color:#9aa1a9;margin-top:8px;line-height:1.7'; p.appendChild(desc);
    const wwrap = el('div'); p.appendChild(wwrap);
    const syncWeather = () => {
      wwrap.innerHTML = '';
      if (s.field === 'industrial') return;
      chips(wwrap, '天気', Object.entries(WEATHER), s.weather, k => s.weather = k);
    };
    syncWeather();
    chips(p, 'チーム', TEAM.map((t, i) => [i, `${t.jp}チーム`]), s.team, k => s.team = k);
    chips(p, '人数', [[3, '3 対 3'], [5, '5 対 5'], [7, '7 対 7']], s.size, k => s.size = k);
    chips(p, '相手の強さ', Object.entries(LEVEL_JP), s.level, k => s.level = k);
    p.appendChild(el('h3', '', '装備'));
    const eq = el('button', 'opt', `メイン ${ITEMS[s.loadout.primary].name}　／　サブ ${ITEMS[s.loadout.secondary].name}`); eq.id = 'bLoadout';
    eq.appendChild(el('small', '', 'タップで ARMORY を開いて変更')); eq.onclick = () => { this.audio.click(); onArmory(); }; p.appendChild(eq);
    actions(p, [['戻る', onBack, true], ['試合開始', () => { this.audio.click(); onStart(); }, false, 'bStart']]);
  }

  pause(title, list) {
    const p = this.begin('pause', 'MENU', title);
    const col = el('div', 'row'); col.style.flexDirection = 'column'; p.appendChild(col);
    for (const [label, fn, sub] of list) { const b = el('button', 'opt', label); if (sub) b.appendChild(el('small', '', sub)); b.onclick = () => { this.audio.click(); fn(); }; col.appendChild(b); }
  }

  settings(s, apply, onBack) {
    const p = this.begin('settings', 'SETTINGS', '設定');
    const slider = (label, key, min, max, step, fmt) => {
      const l = el('label', 'slider'); l.appendChild(el('span', '', label));
      const i = document.createElement('input'); Object.assign(i, { type: 'range', min, max, step }); i.value = s[key];
      const v = el('b', '', fmt(s[key])); v.style.width = '48px';
      i.oninput = () => { s[key] = +i.value; v.textContent = fmt(s[key]); apply(); };
      l.append(i, v); p.appendChild(l);
    };
    slider('視点の感度', 'sens', 0.3, 2.5, 0.05, v => (+v).toFixed(2));
    slider('音量', 'vol', 0, 1, 0.05, v => Math.round(v * 100) + '%');
    slider('歩行の揺れ', 'bob', 0, 1.5, 0.1, v => Math.round(v * 100) + '%');
    chips(p, '画質', [['auto', '自動'], ['high', '高'], ['low', '軽量', 'スマホ向け']], s.quality, k => { s.quality = k; apply(true); });
    chips(p, '上下の視点', [[0, 'ふつう'], [1, '反転']], s.invertY ? 1 : 0, k => { s.invertY = !!k; apply(); });
    chips(p, '英語の場内アナウンス', [[1, 'あり'], [0, 'なし']], s.voice ? 1 : 0, k => { s.voice = !!k; apply(); });
    actions(p, [['閉じる', onBack]]);
  }

  rules(onBack) {
    const p = this.begin('rules', 'SAFE ZONE', '場内ルールと遊び方');
    const ul = el('ul', 'rules'); p.appendChild(ul);
    for (const t of ['フィールド内では必ずゴーグルを着ける（この施設では常に装着）', '当たったら手を上げて「HIT」。拠点の待機エリアへ戻る', 'セーフゾーンと受付ではマーカーを構えない', '装備はすべて架空の競技用。残りの表示が0になると自動で充填される', '缶は霧に触れた相手、ゴム製ナイフはタッチした相手がHIT', '旗を運んでいる間はサブ装備だけを使える', 'しゃがむと当たりにくく、遮蔽物に隠れやすい']) ul.appendChild(el('li', '', t));
    for (const m of Object.values(MODES)) { p.appendChild(el('h3', '', `${m.name}　${m.jp}`)); const d = el('p', '', m.desc); d.style.fontSize = '13px'; p.appendChild(d); }
    actions(p, [['閉じる', onBack]]);
  }

  result(r, onLobby, onAgain, labels = ['ロビーへ戻る', 'もう一度']) {
    const p = this.begin('result', `RESULT　${r.modeName} ／ ${FIELDS[r.fieldId]?.name || ''}`, '');
    p.querySelector('h1').remove();
    const head = el('div'); head.id = 'resultHead'; p.appendChild(head);
    const big = el('b', '', r.win === null ? (r.mode === 'practice' ? 'COMPLETE' : 'DRAW') : r.win ? 'WIN' : 'LOSE');
    if (r.win !== null) big.style.color = r.win ? '#e0ad3b' : '#9aa1a9';
    const dur = `${Math.floor(r.duration / 60)}分${String(Math.floor(r.duration % 60)).padStart(2, '0')}秒`;
    head.append(big, el('span', '', `試合時間 ${dur}`));
    if (r.mode !== 'practice') {
      const sl = el('div', 'scoreline'); p.appendChild(sl);
      TEAM.forEach((t, i) => { const d = el('div'); d.style.borderBottom = `3px solid ${t.css}`; d.append(el('small', '', `${t.name}${i === r.team ? '（あなた）' : ''}`), el('b', '', r.scores[i])); sl.appendChild(d); });
    }
    const st = r.stats, grid = el('div', 'stats'); p.appendChild(el('h3', '', 'あなたの成績')); p.appendChild(grid);
    const items = r.mode === 'practice'
      ? [['得点', st.score], ['倒した的', st.targets], ['命中率', st.accuracy + '%'], ['発射数', st.shots], ['最長距離', st.longest + 'm'], ['連続命中', st.streak], ['頭部', st.head], ['移動距離', st.distance + 'm']]
      : [['個人得点', st.score], ['当てた数', st.hits], ['当たった数', st.outs], ['命中率', st.accuracy + '%'], ['発射数', st.shots], ['連続命中', st.streak], [r.mode === 'flag' ? '旗の得点' : '最長距離', r.mode === 'flag' ? st.captures : st.longest + 'm'], ['移動距離', st.distance + 'm']];
    for (const [k, v] of items) { const d = el('div'); d.append(el('small', '', k), el('b', '', v)); grid.appendChild(d); }
    if (r.players.length) {
      p.appendChild(el('h3', '', '参加者'));
      const tb = el('table'); p.appendChild(tb);
      tb.innerHTML = '<tr><th>名前</th><th>チーム</th><th>当てた</th><th>当たった</th><th>得点</th></tr>';
      for (const q of r.players) { const tr = el('tr', q.me ? 'me' : ''); [q.name, TEAM[q.team].name, q.hits, q.outs, q.score].forEach((v, i) => { const td = el('td', i === 1 ? 't' + q.team : '', v); tr.appendChild(td); }); tb.appendChild(tr); }
    }
    actions(p, [[labels[0], onLobby, true, 'bLobby'], [labels[1], onAgain, false, 'bAgain']]);
  }

  custom(look, team, onChange, onClose) {
    this.open = 'custom'; this.screen.classList.add('hidden');
    const b = this.bar; b.classList.remove('hidden'); b.innerHTML = '';
    b.appendChild(el('h2', '', 'EQUIPMENT ROOM')); b.appendChild(el('h1', '', '装備と見た目'));
    const set = (k, v) => { look[k] = v; this.audio.click(); onChange(); };
    chips(b, '体型', [['m', '男性型'], ['f', '女性型']], look.sex, k => set('sex', k));
    const swatches = (title, colors, key) => {
      b.appendChild(el('h3', '', title)); const row = el('div', 'row'); b.appendChild(row);
      colors.forEach((c, i) => { const s = el('button', 'swatch' + (look[key] === i ? ' on' : '')); s.style.background = c; s.setAttribute('aria-label', `${title} ${i + 1}`); s.onclick = () => { row.querySelectorAll('.swatch').forEach(x => x.classList.remove('on')); s.classList.add('on'); set(key, i); }; row.appendChild(s); });
    };
    const toCss = m => { const g = v => Math.round(Math.pow(Math.min(1, v), 1 / 2.2) * 255); return `rgb(${g(0.66 * m[0])},${g(0.43 * m[1])},${g(0.31 * m[2])})`; };
    swatches('肌の色', SKINS.map(toCss), 'skin');
    chips(b, '髪型', [['short', '短髪'], ['full', '長め'], ['bob', 'ボブ'], ['tail', '結び'], ['none', '坊主']], look.hair, k => set('hair', k));
    swatches('髪の色', HAIR_COLORS, 'hairColor');
    chips(b, '頭', [['helmet', 'ヘルメット'], ['cap', 'キャップ'], ['none', 'なし']], look.head, k => set('head', k));
    chips(b, 'ゴーグル', [['smoke', 'スモーク'], ['clear', 'クリア'], ['amber', 'アンバー'], ['mirror', 'ミラー']], look.lens, k => set('lens', k));
    b.appendChild(el('h3', '', '服の柄'));
    const row = el('div', 'row'); b.appendChild(row);
    for (const name of PATTERNS) {
      const s = el('button', 'swatch' + (look.pattern === name ? ' on' : '')); s.title = PATTERN_JP[name]; s.setAttribute('aria-label', PATTERN_JP[name]);
      s.style.background = name === 'solid' ? 'repeating-linear-gradient(45deg,#666 0 4px,#777 4px 8px)' : `url(${camoCanvas(name).toDataURL('image/jpeg', 0.7)}) center/220%`;
      s.onclick = () => { row.querySelectorAll('.swatch').forEach(x => x.classList.remove('on')); s.classList.add('on'); set('pattern', name); };
      row.appendChild(s);
    }
    swatches('服の色（単色のとき）', CLOTH_COLORS, 'color');
    swatches('ズボンの色（単色のとき）', CLOTH_COLORS, 'pants');
    chips(b, 'ベスト', [[1, 'あり'], [0, 'なし']], look.vest ? 1 : 0, k => set('vest', !!k));
    swatches('ベストの色', ['#4b5138', '#1f2124', '#8b7b5d'], 'vestColor');
    const toggle = (title, key) => chips(b, title, [[1, 'あり'], [0, 'なし']], look[key] ? 1 : 0, k => set(key, !!k));
    toggle('グローブ', 'gloves'); toggle('膝当て', 'pads'); toggle('フェイスガード', 'mask'); toggle('ネックゲイター', 'gaiter'); toggle('背中のポーチ', 'pack');
    chips(b, 'チームカラー（腕章）', TEAM.map((t, i) => [i, t.jp]), team.value, k => { team.value = k; this.audio.click(); onChange(); });
    actions(b, [['決定', onClose, false, 'bDone']]);
  }
}
