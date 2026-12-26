// 画面（タイトル〜結果）の中身。ボタンは data-act で main.js に伝える。
import { SONGS } from './songs.js';
import { STAGES } from './stages.js';
import { DIFF } from './chart.js';
import { TYPE_COLOR } from './targets.js';
import { jacket } from './tex.js';
import { fmt } from './util.js';

const jk = new Map();
export const jacketURL = song => { let u = jk.get(song.id); if (!u) { u = jacket(song).toDataURL('image/jpeg', 0.9); jk.set(song.id, u); } return u; };
const btn = (act, label, cls = '') => `<button class="btn ${cls}" data-act="${act}">${label}</button>`;

export const title = touch => `<div class="screen" data-act="start">
  <div class="logo">BEATSHOT</div><div class="logo-sub">NEON PULSE CITY</div>
  <div style="height:6vh"></div>
  <button class="btn main pulse" data-act="start">${touch ? 'TAP' : 'CLICK'} TO START</button>
  <div class="note">音が出ます。ヘッドホンがおすすめです。</div></div>`;

export const menu = () => `<div class="screen">
  <div class="logo" style="font-size:clamp(40px,7vw,86px)">BEATSHOT</div><div class="logo-sub">RHYTHM × AIM</div>
  <div class="col" style="margin-top:3vh">${btn('play', 'PLAY', 'main')}${btn('how', '操作説明')}${btn('settings', '設定')}${btn('calib', 'タイミング調整')}</div></div>`;

export function select(cur, best) {
  return `<div class="screen"><h2>MUSIC SELECT<small>楽曲を選ぶ</small></h2>
  <div class="cards">${SONGS.map((s, i) => {
    const b = best(s.id);
    return `<button class="card panel ${s.id === cur ? 'on' : ''}" data-act="song" data-v="${s.id}" style="animation-delay:${i * 0.05}s"><img alt="" src="${jacketURL(s)}"><div class="t">${s.title}</div><div class="s"><span>${s.bpm} BPM</span><span>${s.tag}</span></div><div class="best">${b ? `BEST ${b.rank}  ${fmt(b.score)}（${DIFF[b.diff].label}）` : ''}</div></button>`;
  }).join('')}</div>
  <div class="note" id="loadnote">曲を選ぶとサビが試聴できます</div>
  <div class="row">${btn('menu', 'もどる', 'small')}${btn('to-diff', '決定', 'main')}</div></div>`;
}

export function difficulty(song, diff, stage, ready) {
  const d = { easy: '出る間隔に余裕<br>動きはゆっくり<br>判定 ±70 / 130 / 200ms', normal: '固定・移動・連続の<br>組み合わせ<br>判定 ±50 / 100 / 160ms', hard: '頻度・速さ・同時数が増加<br><br>判定 ±40 / 80 / 130ms' };
  return `<div class="screen"><h2>DIFFICULTY<small>難易度とステージ</small></h2>
  <div class="songline panel"><img alt="" src="${jacketURL(song)}"><div><b>${song.title}</b><div class="note" style="text-align:left">${song.bpm} BPM ・ ${song.tag}</div></div></div>
  <div class="diffs">${Object.entries(DIFF).map(([k, v]) => `<button class="diff panel ${k} ${k === diff ? 'on' : ''}" data-act="diff" data-v="${k}"><b>${v.label}</b><span>${d[k]}</span></button>`).join('')}</div>
  <div class="stages">${STAGES.map((s, i) => `<button class="stage-chip ${i === stage ? 'on' : ''}" data-act="stage" data-v="${i}" style="--a:${s.colors[0]};--b:${s.colors[1]}"><i>STAGE ${s.no}${i === song.stage ? ' ・ おすすめ' : ''}</i>${s.name}</button>`).join('')}</div>
  <div class="note">${STAGES[stage].jp}：${STAGES[stage].desc}</div>
  <div class="row">${btn('to-select', 'もどる', 'small')}<button class="btn main" data-act="go" ${ready ? '' : 'disabled style="opacity:.6"'}>${ready ? 'START' : '曲を準備中…'}</button></div></div>`;
}

export const intro = (stage, song, diff) => `<div class="screen intro" data-act="skip">
  <div class="no">STAGE ${stage.no}</div><div class="nm">${stage.name}</div>
  <div class="note" style="font-size:15px">♪ ${song.title} ・ ${song.bpm} BPM ・ ${DIFF[diff].label}</div>
  <div class="note">クリックで次へ</div></div>`;

export const hud = (song, diff, sections, duration, touch) => `<div class="hud">
  <div class="box panel tl"><b>${song.title}</b><span>${song.bpm} BPM ・ ${DIFF[diff].label}</span><div class="beats"><i></i><i></i><i></i><i></i></div></div>
  <div class="combo"><b>0</b><span>COMBO</span></div>
  <div class="box panel tr"><span>SCORE</span><b id="score">0</b></div>
  <div class="banner"></div>
  <div class="pops"></div>
  <svg class="cross" viewBox="0 0 54 54"><g class="pop" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round">
    <circle cx="27" cy="27" r="10.5" stroke-width="1.6" opacity=".9"/><circle cx="27" cy="27" r="2.3" fill="#2ff3ff" stroke="#fff" stroke-width="1"/>
    <path d="M27 8v6M27 40v6M8 27h6M40 27h6"/></g>
    <path class="mark" d="M13 13l7 7M41 13l-7 7M13 41l7-7M41 41l-7-7" stroke="#ffe45c" stroke-width="3.2" fill="none" stroke-linecap="round"/></svg>
  <div class="timing"></div>
  <div class="count hidden"></div>
  <div class="box panel bottom"><div class="info"><div>命中率 <b id="rate">--</b></div><div class="hist"></div><div>AIM <b id="aim">--</b>　BEAT <b id="beat">--</b></div></div>
    <div class="bar"><i></i>${sections.slice(1).map(s => `<s style="left:${(s.time / duration * 100).toFixed(2)}%"></s>`).join('')}</div><div class="section">&nbsp;</div></div>
  ${touch ? '<button class="shotbtn">SHOT</button><button class="pausebtn" data-act="pause">Ⅱ</button>' : ''}
  <div class="lockmsg panel hidden">マウスを固定できないため、ポインタの位置で狙います（ESCで一時停止）</div></div>`;

export const pause = () => `<div class="screen dim"><h2>PAUSE<small>一時停止中（曲と時間は止まっています）</small></h2>
  <div class="col">${btn('resume', '再開', 'main')}${btn('retry', '最初からやり直す')}${btn('settings', '設定')}${btn('quit', '楽曲選択へ')}</div></div>`;

export function settings(cfg) {
  const r = (k, label, min, max, step, v, show) => `<label for="s-${k}">${label}</label><input id="s-${k}" type="range" data-set="${k}" min="${min}" max="${max}" step="${step}" value="${v}"><output id="o-${k}">${show}</output>`;
  const seg = (k, label, opts) => `<label>${label}</label><div class="seg">${opts.map(([v, t]) => `<button data-act="opt" data-k="${k}" data-v="${v}" class="${String(cfg[k]) === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  return `<div class="screen dim"><h2>SETTINGS<small>設定</small></h2><div class="sheet panel"><div class="set">
  ${r('sens', 'マウス感度', 0.2, 3, 0.05, cfg.sens, cfg.sens.toFixed(2))}
  ${r('music', '曲の音量', 0, 1, 0.01, cfg.music, Math.round(cfg.music * 100))}
  ${r('sfx', '効果音の音量', 0, 1, 0.01, cfg.sfx, Math.round(cfg.sfx * 100))}
  ${r('offset', '判定タイミング', -150, 150, 5, cfg.offset, `${cfg.offset > 0 ? '+' : ''}${cfg.offset}ms`)}
  ${seg('invert', '上下の向き', [['0', 'そのまま'], ['1', '反転']])}
  ${seg('quality', '画質', [['high', '高'], ['mid', '中'], ['low', '軽量']])}
  </div><p class="note" style="margin-top:10px">いつも「LATE（遅い）」と出る場合は、判定タイミングを＋にします。</p></div>${btn('close', '閉じる', 'main')}</div>`;
}

export const how = touch => `<div class="screen dim"><h2>HOW TO PLAY<small>操作説明</small></h2><div class="how panel">
  <h3>操作</h3><table>
  ${touch ? '<tr><td>画面をなぞる</td><td>視点を動かす（指を右へ → 右を向く）</td></tr><tr><td>SHOTボタン</td><td>撃つ</td></tr><tr><td>Ⅱボタン</td><td>一時停止</td></tr>'
    : '<tr><td>マウス移動</td><td>視点と照準（感度は設定で変更）</td></tr><tr><td>左クリック／Z・X・Space</td><td>撃つ</td></tr><tr><td>ESC</td><td>一時停止（再開は「再開」ボタン）</td></tr>'}</table>
  <h3>ルール</h3>
  的の外から<b>リングが縮んで的に重なった瞬間</b>に撃ちます。<b>中心に近いほどAIM</b>、<b>拍に近いほどBEAT</b>が高くなり、<b>低いほうが判定</b>になります（PERFECT／GREAT／GOOD／MISS）。空撃ち・早撃ち・撃ち逃しはMISSで、コンボが切れます。
  <h3>的の種類</h3><div class="kinds">
  <div style="--c:${TYPE_COLOR.static}"><b>STATIC</b>止まっている的</div>
  <div style="--c:${TYPE_COLOR.moving}"><b>MOVING</b>動く的。追いかけて撃つ</div>
  <div style="--c:${TYPE_COLOR.multi}"><b>MULTI</b>まとめて出る。番号順に拍で撃つ</div>
  <div style="--c:${TYPE_COLOR.burst}"><b>BURST</b>大型。まわりの判定点を1つずつ撃つ</div></div>
  <h3>コンボ</h3>10・30・50・100コンボで演出が広がります。</div>${btn('close', '閉じる', 'main')}</div>`;

export const calib = () => `<div class="screen dim" data-act="tap"><h2>TIMING<small>タイミング調整</small></h2><div class="sheet panel" style="text-align:center">
  <p class="note">鳴る「コッ」という音に合わせて、${'ontouchstart' in window ? '画面をタップ' : 'クリックか Space を'}してください（12回）。</p>
  <div class="cal-dot" id="caldot">0</div><p class="note" id="calmsg">最初の4回の音を聞いてから始めます</p></div>${btn('close', '閉じる', 'small')}</div>`;

const RANK_COLOR = { S: '#ffd23f', A: '#ff4fc3', B: '#2ff3ff', C: '#8dff9a', D: '#b7b0e8' };
export function result(song, diff, stage, r, isNew, meanDt) {
  const timing = meanDt === null ? '' : Math.abs(meanDt) < 0.012 ? 'タイミングのかたより：ほぼなし' : `タイミングのかたより：平均 ${Math.round(Math.abs(meanDt) * 1000)}ms ${meanDt > 0 ? '遅め' : '早め'}${Math.abs(meanDt) > 0.035 ? '（設定で調整できます）' : ''}`;
  const st = (k, v) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`;
  return `<div class="screen result">
  <div class="jk panel"><img alt="" src="${jacketURL(song)}"><div class="note" style="margin-top:8px">${song.title} ・ ${DIFF[diff].label}<br>STAGE ${stage.no} ${stage.name}</div></div>
  <div class="board panel"><div class="head"><div><div class="note" style="text-align:left;letter-spacing:.3em">TOTAL SCORE</div><div class="score" id="rscore">0</div>${isNew ? '<div class="new">NEW RECORD!</div>' : ''}</div>
    <div style="text-align:center"><div class="rank" style="--r:${RANK_COLOR[r.rank]}">${r.rank}</div><div class="note" style="letter-spacing:.3em">RANK</div></div></div>
  <div class="stats">${st('AIM ACCURACY', r.aimAcc.toFixed(1) + '%')}${st('RHYTHM ACCURACY', r.rhythmAcc.toFixed(1) + '%')}${st('HIT RATE', r.hitRate.toFixed(1) + '%')}</div>
  <div class="stats counts">${st('PERFECT', r.perfect)}${st('GREAT', r.great)}${st('GOOD', r.good)}${st('MISS', r.miss)}</div>
  <div class="stats">${st('MAX COMBO', r.maxCombo)}${st('的の数', r.total)}${st('空撃ち・早撃ち', r.wild)}</div>
  <div class="note" style="margin:8px 0">${timing}</div>
  <div class="row">${btn('retry', 'RETRY', 'main')}${btn('to-select', 'MUSIC SELECT')}</div></div></div>`;
}
