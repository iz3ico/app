// オンライン対戦の画面:入る前の注意と合言葉、相手を待つ部屋。
import { chips, actions, el, FIELDS, WEATHER } from '../ui/menus.js';
import { MODES } from '../game/match.js';
import { ONLINE_MODES, MAX_PLAYERS } from './online.js';
import { TEAM } from '../chars/human.js';

export function onlineScreens({ menus, audio, settings, save, getOnline, join, quit }) {
  let sig = '', stat = null, list = null, info = null, start = null;

  function entry(onBack) {
    const p = menus.begin('online', 'ONLINE', 'オンライン対戦');
    p.appendChild(el('p', 'note', '同じくこのページでオンライン対戦を開いている人と対戦します。合言葉を入れると、同じ合言葉の人とだけになります。'));
    p.appendChild(el('h3', '', '合言葉（なくてもよい）'));
    const word = el('input', 'word'); Object.assign(word, { id: 'onWord', type: 'text', maxLength: 24, placeholder: '空欄なら、開いている人と対戦', autocomplete: 'off' });
    word.addEventListener('keydown', e => e.stopPropagation()); word.addEventListener('keyup', e => e.stopPropagation());
    p.appendChild(word);
    p.appendChild(el('p', 'note warn', '端末どうしを直接つなぐので、相手と、相手さがしに使う公開の中継には、あなたのIPアドレス（おおよその地域がわかる通信の番号）が見える可能性があります。知らない人とつながりたくない時は合言葉を使ってください。文字や声のやりとりはありません。'));
    actions(p, [['戻る', onBack, true], ['つなぐ', () => { audio.click(); join(word.value.trim()); }, false, 'bJoin']]);
  }

  function lobby() {
    sig = '';
    const p = menus.begin('lobby', 'ONLINE', getOnline().word ? '合言葉の部屋' : '対戦の待合室');
    stat = el('p', 'note'); stat.id = 'onStat'; p.appendChild(stat);
    list = el('ul', 'roster'); p.appendChild(list);
    actions(p, [['抜ける', () => { audio.click(); quit(); }, true, 'bQuit'], ['今すぐ開始', () => { const o = getOnline(); if (o?.isHost && !o.game && o.players().length >= 2) { audio.click(); o.begin(); } }, false, 'bNow']]);
    start = p.querySelector('#bNow');
    info = el('div'); p.appendChild(info);
    refresh();
  }

  function refresh() {
    const o = getOnline(); if (!o || menus.open !== 'lobby') return;
    const ids = o.players(), n = ids.length, c = o.isHost ? o.lobby.choice : o.lobby.choice, count = o.lobby.count, r = o.relays;
    let text;
    if (o.full) text = `満員です（${MAX_PLAYERS}人まで）。空くまで待ちます。`;
    else if (n < 2) text = r.open ? '相手をさがしています… 相手が「オンライン対戦」を開くとここに出ます。' : '中継につないでいます…';
    else if (o.game) text = '試合を読み込んでいます…';
    else text = count === null ? '準備中…' : `${Math.ceil(count)} 秒で試合開始`;
    if (stat.textContent !== text) stat.textContent = text;
    start.hidden = !(o.isHost && !o.game && n >= 2);
    const s = [o.name, ids.join(), o.hostId, c.field, c.mode, c.weather, r.open, r.total, o.error].join('|');
    if (s === sig) return;
    sig = s;
    list.innerHTML = '';
    for (const id of ids) list.appendChild(el('li', '', `${id === o.id ? `${o.name}（あなた）` : o.nameFor(id)}${id === o.hostId ? '　★進行役' : ''}`));
    info.innerHTML = '';
    if (o.isHost) {
      // 進行役がフィールドとルールを選ぶ
      chips(info, 'フィールド', Object.entries(FIELDS).map(([k, f]) => [k, f.jp, f.name]), c.field, k => { audio.click(); settings.field = k; save(); });
      chips(info, 'ルール', ONLINE_MODES.map(k => [k, MODES[k].jp]), c.mode, k => { audio.click(); settings.mode = k; save(); });
      if (c.field !== 'industrial') chips(info, '天気', Object.entries(WEATHER), c.weather, k => { audio.click(); settings.weather = k; save(); });
    } else info.appendChild(el('p', 'note', `次の試合：${FIELDS[c.field].jp}／${MODES[c.mode].jp}（進行役が選びます）`));
    info.appendChild(el('p', 'note', `チーム分けは自動（${TEAM[0].jp}・${TEAM[1].jp}）。中継 ${r.open}/${r.total} 接続。`));
    if (o.error) info.appendChild(el('p', 'note warn', o.error));
  }
  return { entry, lobby, refresh };
}
