/* ===== UIManager：画面の組み立て。ボタンは data-act で GameManager に届く ===== */
import { HORSES, STAT_KEYS, STAT_LABEL, STYLES, GATE_COLORS, SURFACES, DISTANCES, css, inkOn, conditionLabel, horseById, Store, raceName } from './10_data.js';
import { COURSES, trackPoint, FINISH_S } from './20_track.js';
import { BET_TYPES, STAKES } from './80_betting.js';
import { CAM_LABEL } from './60_camera.js';
import { EVENT_NAMES } from './25_sim.js';

const $ = s => document.querySelector(s);
export const chip = no => `<b class="chip" style="background:${css(GATE_COLORS[no - 1])};color:${inkOn(GATE_COLORS[no - 1])}">${no}</b>`;
const fmt = t => `${t / 60 | 0}:${(t % 60).toFixed(2).padStart(5, '0')}`;
const logText = id => { const h = Store.data.horses[id]; return h && h.log.length ? h.log.slice(0, 5).map(r => r + '着').join(' ') : '初出走'; };
const bars = stats => `<div class="bars">${STAT_KEYS.map(k => `<span><i>${STAT_LABEL[k]}</i><em><u style="width:${stats[k]}%"></u></em><s>${stats[k]}</s></span>`).join('')}</div>`;
const betLabel = b => `${BET_TYPES[b.type].name} ${b.picks.join('→')}`;

export class UIManager {
  constructor(act) {
    this.act = act; this.el = $('#screen'); this.hud = $('#hud'); this.thumbs = {}; this.sub = $('#sub'); this.subT = 0; this.banT = 0; this.toastT = 0;
    const handle = e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) act(b.dataset.act, b.dataset.arg, b); };
    for (const r of [this.el, this.hud, $('#modal')]) r.addEventListener('click', handle);
    document.addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && b !== this.hovered && e.pointerType === 'mouse') { this.hovered = b; act('hover'); } });
    for (const r of [this.el, $('#modal')]) r.addEventListener('input', e => { const b = e.target.closest('[data-set]'); if (b) act('set', b.dataset.set, b); });
  }
  show(cls, html) { this.el.className = cls; const sc = this.el.querySelector('.scroll'), top = sc && this.kind === cls ? sc.scrollTop : 0; this.kind = cls; this.el.innerHTML = html; const n = this.el.querySelector('.scroll'); if (n) n.scrollTop = top; }
  clear() { this.el.className = ''; this.el.innerHTML = ''; this.kind = ''; }
  modal(html) { const m = $('#modal'); m.innerHTML = html ? `<div class="panel">${html}</div>` : ''; m.classList.toggle('on', !!html); }
  toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); this.toastT = 2.2; }
  banner(type, name) { const b = $('#banner'); b.innerHTML = `<strong>${EVENT_NAMES[type]}</strong><span>${name || ''}</span>`; b.className = 'on ' + type; this.banT = 2; }
  subtitle(text) { this.sub.textContent = text; this.sub.classList.toggle('on', !!text && Store.data.set.subs); this.subT = 3.8; }
  tick(dt) {
    if (this.subT > 0 && (this.subT -= dt) <= 0) this.sub.classList.remove('on');
    if (this.banT > 0 && (this.banT -= dt) <= 0) $('#banner').className = '';
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('#toast').classList.remove('on');
  }

  menu() {
    this.show('menu', `
      <div class="title"><h1>HORSE RACING<em>CHAOS</em></h1><p>A SERIOUS RACECOURSE. A RIDICULOUS HORSE RACE.</p></div>
      <nav>
        <button class="big" data-act="start">START RACE<small>レース場へ</small></button>
        <button data-act="start" data-arg="jockey">JOCKEY MODE<small>自分で乗る</small></button>
        <button data-act="start" data-arg="spectator">SPECTATOR MODE<small>予想して観戦</small></button>
        <button data-act="collection">HORSE COLLECTION<small>馬の図鑑</small></button>
        <button data-act="history">RACE HISTORY<small>戦績</small></button>
        <button data-act="settings">SETTINGS<small>設定</small></button>
      </nav>
      <div class="pts">所持ポイント <b>${Store.data.points.toLocaleString()}</b> pt<small>ゲーム内だけのポイントです（購入・換金はできません）</small></div>`);
  }

  setup(s) {
    const opt = (act, key, label, sub, on) => `<button class="opt${on ? ' sel' : ''}" data-act="${act}" data-arg="${key}">${label}<small>${sub}</small></button>`;
    this.show('setup', `<div class="panel scroll">
      <header><button class="back" data-act="menu">← メニュー</button><h2>レースを選ぶ</h2></header>
      <h3>遊び方</h3><div class="opts two">
        ${opt('mode', 'jockey', 'JOCKEY MODE', '自分の馬に乗って走る', s.mode === 'jockey')}
        ${opt('mode', 'spectator', 'SPECTATOR MODE', '着順を予想して観戦する', s.mode === 'spectator')}</div>
      <h3>コース</h3><div class="opts">${Object.values(SURFACES).map(f => opt('surface', f.key, f.title, f.desc, s.surface === f.key)).join('')}</div>
      <h3>距離</h3><div class="opts three">${Object.values(DISTANCES).map(d => opt('distance', d.key, d.en, `${d.name} ${d.m}m`, s.distance === d.key)).join('')}</div>
      <button class="go" data-act="toEntry">出走表を見る →</button></div>`);
  }

  entry(g, phase) {
    const s = g.sel, rows = g.entries, jockey = s.mode === 'jockey', predict = phase === 'predict';
    const body = rows.map(e => {
      const sel = jockey ? g.myNo === e.no : g.picks.includes(e.no), ord = !jockey ? g.picks.indexOf(e.no) : -1;
      return `<tr class="${sel ? 'sel' : ''}" data-act="${jockey ? 'ride' : 'pick'}" data-arg="${e.no}">
        <td>${chip(e.no)}${ord >= 0 ? `<span class="ord">${ord + 1}</span>` : ''}</td>
        <td class="th"><img src="${this.thumbs[e.h.id]}" alt=""></td>
        <td class="nm"><b>${e.h.name}</b><span>${STYLES[e.h.style]}・<i class="cond c${['絶好調', '好調', '普通', '不調'].indexOf(conditionLabel(e.form))}">${conditionLabel(e.form)}</i></span><small>${logText(e.h.id)}</small></td>
        <td class="st">${bars(e.h.stats)}</td>
        <td class="od">${g.betting.table ? `<b>${g.betting.odds('win', [e.no]).toFixed(1)}</b><small>複 ${g.betting.odds('place', [e.no]).toFixed(1)}</small>` : '…'}</td></tr>`;
    }).join('');
    let side = '';
    if (jockey) {
      const e = rows[g.myNo - 1];
      side = e ? `<div class="mine">${chip(e.no)}<b>${e.h.name}</b><p>${e.h.bio}</p></div>` : `<div class="mine"><p>表から乗る馬を1頭選んでください。</p></div>`;
    } else {
      const t = BET_TYPES[g.betType], B = g.betting;
      const ready = B.table && g.picks.length === t.n;
      side = `<div class="bet">
        <div class="tabs">${Object.entries(BET_TYPES).map(([k, v]) => `<button class="${k === g.betType ? 'sel' : ''}" data-act="betType" data-arg="${k}">${v.name}<small>${v.en}</small></button>`).join('')}</div>
        <p>${t.help}${t.n > 1 ? '（表を順に押してください）' : ''}</p>
        <div class="stakes">${STAKES.map(v => `<button class="${v === g.stake ? 'sel' : ''}" data-act="stake" data-arg="${v}">${v}pt</button>`).join('')}</div>
        <div class="myview"><span>レース中の視点</span>${[[true, '賭けた馬に固定'], [false, 'おまかせ']].map(([v, n]) => `<button class="${Store.data.set.myView === v ? 'sel' : ''}" data-act="myView" data-arg="${v}">${n}</button>`).join('')}</div>
        <button class="add" data-act="addBet" ${ready ? '' : 'disabled'}>${ready ? `${betLabel({ type: g.betType, picks: g.picks })} ×${B.odds(g.betType, g.picks).toFixed(1)} を予想する` : `馬を${t.n}頭選ぶ`}</button>
        <ul>${B.bets.map((b, i) => `<li><span>${betLabel(b)}</span><span>${b.stake}pt ×${b.odds.toFixed(1)}</span><button data-act="delBet" data-arg="${i}">取消</button></li>`).join('')}</ul>
      </div>`;
    }
    const pts = Store.data.points - g.betting.staked;
    this.show('entry' + (predict ? ' predict' : ''), `<div class="panel wide">
      <header><button class="back" data-act="${predict || phase === 'after' ? 'toEntry' : 'setup'}">← 戻る</button>
        <h2>${raceName(s.surface, s.distance)}<small>${SURFACES[s.surface].title}・${DISTANCES[s.distance].m}m・${jockey ? '騎乗' : predict ? '予想' : '出走表'}</small></h2>
        <span class="pt">${pts.toLocaleString()}pt</span></header>
      <div class="cols"><div class="scroll"><table><thead><tr><th>番</th><th></th><th>馬名・脚質・調子・近走</th><th class="st">能力</th><th>単勝</th></tr></thead><tbody>${body}</tbody></table></div>
      <aside>${g.betting.table ? '' : `<p class="calc">予想倍率を計算中… ${Math.round((g.oddsProgress || 0) * 100)}%</p>`}${side}
        <div class="acts">
          <button data-act="paddock">パドックで見る</button>
          <button class="go" data-act="toGate" ${!g.betting.table || (jockey && !g.myNo) ? 'disabled' : ''}>${jockey ? 'ゲートへ →' : g.betting.bets.length ? '締め切って発走 →' : '予想せずに観戦 →'}</button>
        </div></aside></div></div>`);
  }

  paddock(g) {
    this.show('paddock', `<div class="bar"><button data-act="paddockBack">← 出走表</button><b>PADDOCK</b><button class="go" data-act="toPredict">${g.sel.mode === 'jockey' ? 'ゲートへ →' : '予想へ →'}</button></div>
      <p class="help">${matchMedia('(pointer:coarse)').matches ? '左下をスライドで歩く／画面をなぞって見回す／馬をタップ' : 'WASDで歩く／ドラッグで見回す／馬をクリック（Shiftで速歩き）'}</p>
      <div id="tags">${g.entries.map(e => `<span data-no="${e.no}">${chip(e.no)}${e.h.name}</span>`).join('')}</div>
      <div id="card"></div>`);
  }
  card(g, e) {
    const c = $('#card'); if (!c) return;
    if (!e) { c.innerHTML = ''; return; }
    const h = e.h, rec = Store.data.horses[h.id];
    c.innerHTML = `<div class="panel"><button class="x" data-act="cardClose">✕</button><h3>${chip(e.no)} ${h.name}</h3>
      <p>${h.bio}</p><p class="meta">${STYLES[h.style]}／調子：${conditionLabel(e.form)}<br>戦績：${rec ? `${rec.runs}戦${rec.wins}勝` : '初出走'}<br>しぐさ：${h.quirk}</p>${bars(h.stats)}
      <button data-act="quirk" data-arg="${e.no}">しぐさを見せて</button></div>`;
  }

  raceHud(g) {
    const jockey = g.sel.mode === 'jockey';
    this.clear();
    this.hud.className = 'on ' + g.sel.mode + (!jockey && g.betting.bets.length ? ' hasmine' : '');
    this.hud.innerHTML = `
      <div class="top"><button data-act="pause">Ⅱ</button><div><b id="hName">${g.sim.name}</b><span>残り <strong id="hRem">${g.sim.D}</strong>m</span><span id="hTime">0:00.00</span></div></div>
      <ol id="hOrder"></ol>
      <div class="right"><canvas id="mini" width="220" height="130"></canvas></div>
      <div class="bottom">
        ${jockey ? `<div class="mepanel"><span id="hMe"></span><div class="sta"><i id="hSta"></i><em>加速ゲージ</em></div><span id="hSpd"></span></div>
          <div class="pad left"><button data-hold="left">◀</button><button data-hold="right">▶</button></div>
          <div class="pad rightp"><button data-hold="crouch">前傾<small>SHIFT</small></button><button data-hold="spurt" class="spurt">SPURT<small>SPACE</small></button><button data-hold="down">減速<small>S</small></button><button data-hold="up" class="acc">加速<small>W</small></button></div>`
        : `<div class="cams">${[...new Set(g.betting.bets.flatMap(b => b.picks))].map(no => `<button class="mine" data-act="mine" data-arg="${no}">${chip(no)}を固定</button>`).join('')}${g.betting.bets.length ? '<i></i>' : ''}${['auto', ...Object.keys(CAM_LABEL)].map(k => `<button data-act="cam" data-arg="${k}">${CAM_LABEL[k] || 'AUTO'}</button>`).join('')}</div>
          <div class="mybets" id="hBets">${g.betting.bets.map(b => `<span>${betLabel(b)}　${b.stake}pt</span>`).join('')}</div>`}
        <button id="skip" data-act="skip" hidden>結果へ →</button>
      </div>
      ${Store.data.set.chaos == 2 ? '<button id="wildBtn" data-act="wild"><b>ハチャ<br>メチャ！</b><i></i><small>E</small></button>' : ''}
      <div id="count"></div>
      ${jockey ? '<p id="hint">加速とスパートはゲージを使い、離して走ると回復します。<br>コーナーは内側が近道。</p>' : ''}`;
    this.orderKey = ''; this.hudT = 0;
  }
  hideHud() { this.hud.className = ''; this.hud.innerHTML = ''; this.sub.classList.remove('on'); $('#banner').className = ''; }
  count(text) { const c = $('#count'); if (c) { c.textContent = text; c.className = text ? 'on' : ''; void c.offsetWidth; } }

  updateHud(g, dt) {
    const sim = g.sim, me = sim.horses.find(e => e.player), watch = me || g.spectator.followEntry(sim);
    this.miniDraw(sim, watch);
    if ((this.hudT -= dt) > 0) return; this.hudT = .12;
    $('#hRem').textContent = Math.max(0, Math.ceil(sim.D - (me ? me.p : sim.order[0].p)));
    $('#hTime').textContent = fmt(me && me.done ? me.time : sim.t);
    const key = sim.order.map(e => e.no).join() + watch.no + g.spectator.cam + g.spectator.mine;
    if (key !== this.orderKey) {
      this.orderKey = key;
      $('#hOrder').innerHTML = sim.order.map((e, i) => `<li class="${e === watch ? 'me' : ''}${i > 4 && e !== watch ? ' low' : ''}" data-act="follow" data-arg="${e.no}"><i>${i + 1}</i>${chip(e.no)}<span>${e.h.name}</span></li>`).join('');
    }
    if (me) {
      $('#hMe').innerHTML = `<b>${me.rank}</b>番手 ${chip(me.no)} ${me.h.name}`;
      const st = $('#hSta'); st.style.width = me.sta * 100 + '%'; st.className = me.sta < .2 ? 'low' : me.sta < .45 ? 'mid' : '';
      $('#hSpd').textContent = `${Math.round(me.v * 3.6)} km/h`;
    } else for (const b of this.hud.querySelectorAll('.cams button')) b.classList.toggle('sel', b.dataset.act === 'mine' ? g.spectator.cam === 'mine' && +b.dataset.arg === g.spectator.mine : b.dataset.arg === g.spectator.cam);
    const hint = $('#hint'); if (hint) { const low = me && me.sta < .02 && !me.done; hint.classList.toggle('low', low); if (low) hint.textContent = 'ゲージ切れ！ 加速ボタンを離すと回復'; hint.hidden = !low && sim.t > 7; }
    $('#skip').hidden = !(sim.firstTime && (!me || me.done || sim.t - sim.firstTime > 4));
  }
  miniDraw(sim, watch) {
    const c = $('#mini'); if (!c) return;
    const x = c.getContext('2d'), w = c.width, h = c.height, R = sim.course.R, W = sim.course.W, k = Math.min(w / (170 + 2 * (R + W) + 14), h / (2 * (R + W) + 14)), tp = {};
    const P = (s, d) => { trackPoint(R, s, d, tp); return [w / 2 + tp.x * k, h / 2 + tp.z * k]; };
    x.clearRect(0, 0, w, h);
    x.lineWidth = W * k; x.strokeStyle = sim.surface.key === 'dirt' ? 'rgba(200,160,110,.85)' : sim.surface.key === 'snow' ? 'rgba(230,238,248,.85)' : 'rgba(120,190,90,.85)';
    x.beginPath(); for (let s = 0; s <= 340 + 6.2832 * R; s += 8) { const p = P(s, W / 2); s ? x.lineTo(...p) : x.moveTo(...p); } x.closePath(); x.stroke();
    x.lineWidth = 2; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(...P(FINISH_S, -1)); x.lineTo(...P(FINISH_S, W + 1)); x.stroke();
    for (const e of sim.order.slice().reverse()) {
      const [px, py] = P(sim.startS + e.p, e.d);
      x.beginPath(); x.arc(px, py, e === watch ? 6 : 3.8, 0, 7); x.fillStyle = css(GATE_COLORS[e.no - 1]); x.fill();
      x.lineWidth = e === watch ? 2.5 : 1; x.strokeStyle = e === watch ? '#ff2d55' : '#000a'; x.stroke();
    }
  }

  results(g) {
    const R = g.res, win = R.order[0], wh = horseById(win.id);
    const rows = R.order.map((r, i) => `<tr class="${r.player ? 'sel' : ''}"><td>${i + 1}</td><td>${chip(r.no)}</td><td class="nm"><b>${horseById(r.id).name}</b></td><td>${fmt(r.time)}</td><td>${i ? '+' + (r.time - win.time).toFixed(2) : '—'}</td></tr>`).join('');
    let prize = '';
    if (R.mode === 'jockey') prize = `<div class="prize"><b>あなたは ${R.playerRank}着</b><span>獲得 +${R.gain}pt</span></div>`;
    else if (R.bet.rows.length) prize = `<div class="prize"><b>予想結果　${R.bet.rows.some(b => b.hit) ? '的中！' : 'はずれ'}</b>
      ${R.bet.rows.map(b => `<span class="${b.hit ? 'hit' : ''}">${b.hit ? '◎' : '×'} ${betLabel(b)}　${b.hit ? `+${b.get}pt` : `-${b.stake}pt`}</span>`).join('')}
      <span>収支 ${R.bet.gain >= 0 ? '+' : ''}${R.bet.gain}pt</span></div>`;
    else prize = `<div class="prize"><b>観戦しました</b><span>予想するとポイントが増減します</span></div>`;
    this.show('results', `<div class="winner"><small>WINNER</small><b>${chip(win.no)} ${wh.name}</b><span>${fmt(win.time)}${R.isRecord ? '　<em>NEW RECORD!</em>' : ''}</span></div>
      <div class="panel scroll">${prize}${R.refill ? `<p class="meta">ポイントが少なくなったので ${R.refill}pt を補充しました。</p>` : ''}
        <table><thead><tr><th>着</th><th>番</th><th>馬名</th><th>タイム</th><th>差</th></tr></thead><tbody>${rows}</tbody></table>
        <p class="meta">所持ポイント ${Store.data.points.toLocaleString()}pt</p>
        <div class="acts"><button data-act="menu">メニュー</button><button class="go" data-act="next">NEXT RACE →</button></div></div>`);
  }

  collection(g) {
    const h = horseById(g.viewId), rec = Store.data.horses[h.id];
    this.show('collection', `<header><button class="back" data-act="menu">← メニュー</button><h2>HORSE COLLECTION</h2></header>
      <div class="list">${HORSES.map(o => `<button class="${o.id === h.id ? 'sel' : ''}" data-act="view" data-arg="${o.id}"><img src="${this.thumbs[o.id]}" alt=""><span>${o.name}</span></button>`).join('')}</div>
      <div class="panel scroll info"><h3>${h.name}</h3><p>${h.bio}</p>
        <p class="meta">走り方：${STYLES[h.style]}／しぐさ：${h.quirk}<br>
        出走 ${rec ? rec.runs : 0}回　勝利 ${rec ? rec.wins : 0}回　最高順位 ${rec && rec.best ? rec.best + '着' : '—'}<br>近走：${logText(h.id)}</p>${bars(h.stats)}
        <div class="anims">${[['idle', '待機'], ['walk', '歩く'], ['trot', '速歩'], ['run', '疾走'], ['win', '勝利'], ['lose', 'しょんぼり']].map(([k, n]) => `<button class="${g.viewAnim === k ? 'sel' : ''}" data-act="anim" data-arg="${k}">${n}</button>`).join('')}<button data-act="viewQuirk">しぐさ</button></div></div>`);
  }

  history() {
    const d = Store.data, keys = Object.keys(d.best);
    this.show('history', `<div class="panel scroll"><header><button class="back" data-act="menu">← メニュー</button><h2>RACE HISTORY</h2></header>
      <h3>コースレコード</h3>${keys.length ? `<ul class="rec">${keys.map(k => { const [s, x] = k.split('_'); return `<li><span>${raceName(s, x)}</span><span>${horseById(d.best[k].id).name}</span><b>${fmt(d.best[k].time)}</b></li>`; }).join('')}</ul>` : '<p>まだ記録がありません。</p>'}
      <h3>最近のレース</h3>${d.history.length ? d.history.map(r => `<div class="hist"><div><b>${r.name}</b><small>${new Date(r.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}・${r.mode === 'jockey' ? '騎乗' : '観戦'}</small></div>
        <ol>${r.order.slice(0, 3).map(([id, t, no]) => `<li>${chip(no)} ${horseById(id).name} <small>${fmt(t)}</small></li>`).join('')}</ol>
        <p>${r.player ? `あなた：${horseById(r.player.id).name} ${r.player.rank}着　` : ''}${r.gain ? (r.gain > 0 ? '+' : '') + r.gain + 'pt' : ''}</p></div>`).join('') : '<p>まだレースをしていません。</p>'}</div>`);
  }

  settings(g) {
    const s = Store.data.set;
    const range = (k, n) => `<label><span>${n}</span><input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-set="${k}"></label>`;
    const seg = (k, n, list) => `<label><span>${n}</span><div class="seg">${list.map(([v, t]) => `<button class="${String(s[k]) === String(v) ? 'sel' : ''}" data-act="seg" data-arg="${k}:${v}">${t}</button>`).join('')}</div></label>`;
    this.show('settings', `<div class="panel scroll"><header><button class="back" data-act="menu">← メニュー</button><h2>SETTINGS</h2></header>
      ${range('bgm', 'BGM')}${range('se', '効果音・歓声')}${range('voice', '実況の声の大きさ')}
      ${seg('speak', '実況の音声', [[true, 'あり'], [false, 'なし']])}
      ${seg('subs', '実況の字幕', [[true, 'あり'], [false, 'なし']])}
      ${seg('chaos', 'ハプニング', [[0, 'なし'], [1, '普通'], [2, 'はちゃめちゃ']])}
      ${seg('quality', '画質', [['auto', '自動'], ['high', '高'], ['low', '軽量']])}
      ${seg('shake', '画面の揺れ・ぶれ', [[true, 'あり'], [false, 'なし']])}
      <button class="danger" data-act="reset">${g.confirmReset ? 'もう一度押すと消去します' : '戦績とポイントを最初に戻す'}</button>
      <p class="meta">操作：W/↑ 加速　S/↓ 減速　A/← 左　D/→ 右　SPACE スパート　SHIFT 前傾<br>ポイントはゲーム内だけのもので、現金の賭け・購入・換金はありません。</p></div>`);
  }
}
