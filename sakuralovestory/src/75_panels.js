/* ===== 各種パネル（セーブ／日記／好感度／アルバム／回想／設定） ===== */
const Panel = (() => {
let closer = null;
function open(title, body, opt = {}) {
  const p = $('#panel'); p.innerHTML = ''; p.hidden = false;
  const w = el('div', 'win'), h = el('header', '', `<span>${title}</span>`), b = el('div', 'body');
  if (!opt.noClose) { const x = el('button', '', '×'); x.onclick = () => { AU.se('click'); close(); }; h.appendChild(x); }
  if (typeof body === 'string') b.innerHTML = body; else b.appendChild(body);
  w.append(h, b); p.appendChild(w); closer = opt.onClose || null;
  p.onclick = (e) => e.stopPropagation();
  return b;
}
function close() { $('#panel').hidden = true; $('#panel').innerHTML = ''; const c = closer; closer = null; if (c) c(); }
const btn = (label, fn, cls = '') => { const b = el('button', 'btn ' + cls, label); b.onclick = () => { AU.se('click'); fn(); }; return b; };
const card = (html, fn, dis) => { const c = el(fn ? 'button' : 'div', 'card', html); if (fn) { c.onclick = () => { AU.se('click'); fn(); }; c.disabled = !!dis; } return c; };
const wrap = (cls, items) => { const d = el('div', 'grid ' + cls); items.forEach(i => d.appendChild(i)); return d; };
const inGame = () => !$('#game').hidden && !!G.cp && !G.replay;
const date = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

function save(mode) {
  const slots = (mode === 'load' ? ['auto'] : []).concat([1, 2, 3, 4, 5, 6]);
  const snap = mode === 'save' ? G.snapshot() : null;
  const items = slots.map(i => {
    const d = G.slot(i);
    const label = i === 'auto' ? 'オートセーブ' : `スロット ${i}`;
    const html = d ? `<h3>${label}</h3>${d.name}　${d.day}日目 ${STEPS[d.step]}<small>${d.line || '（時間帯のはじめ）'}</small><small>${date(d.at)}</small>` : `<h3>${label}</h3><small>データなし</small>`;
    return card(html, () => {
      if (mode === 'load') { if (d) G.load(d); return; }
      const ok = store.set('save_' + i, snap); close(); G.toast(ok ? `スロット${i}にセーブしました` : 'この端末では保存できませんでした');
    }, mode === 'load' && !d);
  });
  open(mode === 'save' ? 'セーブ' : 'ロード', wrap('g2', items));
}
function hearts(v) { const n = Math.round(v / 20); return '<span class="hearts5">' + '♥'.repeat(n) + '♡'.repeat(5 - n) + '</span>'; }
function affection() {
  const s = G.S;
  const items = KEYS.map(k => card(`<div class="face">${Art.html(PEOPLE[k].id, s.aff[k] >= 40 ? 'smile' : 'normal', { crop: 'face', par: 'xMidYMid slice' })}</div><h3>${PEOPLE[k].full}</h3>${hearts(s.aff[k])}<small>${META.cleared ? `好感度 ${s.aff[k]} / 100` : s.aff[k] >= 60 ? '特別な存在' : s.aff[k] >= 30 ? '気になる人' : s.aff[k] > 0 ? '顔なじみ' : 'これから'}</small><small>第${s.ch[k] || 0}章まで${s.route === k ? '　★ルート' : ''}</small>`));
  open('好感度一覧', wrap('g3', items));
}
function diary() { const d = G.S.diary.slice().reverse(); open('日記', d.length ? `<div class="log">${d.map(x => `<p><b>${x.day}日目</b>${x.text}</p>`).join('')}</div>` : 'まだ日記はありません。'); }
function album() {
  const box = el('div');
  const ids = Object.keys(BG.CGS);
  box.appendChild(el('h3', '', `イベントCG　${ids.filter(i => META.cg[i]).length} / ${ids.length}`));
  box.appendChild(wrap('g4', ids.map(id => card(`<div class="pic">${META.cg[id] ? BG.cg(id) : '？'}</div><small>${META.cg[id] ? BG.CGS[id][5] : '？？？'}</small>`, () => view(id), !META.cg[id]))));
  box.appendChild(el('h3', '', 'エンディング'));
  box.appendChild(wrap('g3', KEYS.map(k => card(`<h3>${SHORT[k]}</h3>${['love', 'friend', 'comedy'].map(t => `<small>${META.end[`${k}_${t}`] ? '●' : '○'} ${t.toUpperCase()} END</small>`).join('')}`))));
  box.appendChild(el('p', '', META.end.grand ? '● GRAND END 達成' : G.grandUnlocked() ? '✦ GRAND END 解放中' : '○ GRAND END（6人全員の LOVE END で解放）'));
  const r = el('div', 'row'); r.appendChild(btn('イベント回想を見る', recallList)); box.appendChild(r);
  open('思い出アルバム', box);
}
function view(id) { const v = el('div', 'cgview fill', BG.cgFrame(id)); v.onclick = (e) => { e.stopPropagation(); v.remove(); }; $('#panel').appendChild(v); }
function recallList() {
  const list = Object.keys(SCN).filter(id => META.ev[id] && SCN[id].title);
  const items = list.map(id => card(`<h3>${SCN[id].title}</h3><small>${id.startsWith('g_') ? '日常の事件' : '物語'}</small>`, () => { if (inGame() && !confirm('回想を見たあと、いまの場面に戻ります。見ますか？')) return; G.recall(id); }));
  open('イベント回想', list.length ? wrap('g3', items) : 'まだ回想できる出来事はありません。');
}
function options() {
  const box = el('div');
  const range = (label, key, min, max, step, fmt) => { const r = el('div', 'row', `<span style="width:190px">${label}</span>`); const i = el('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = fmt ? fmt(CFG[key]) : CFG[key]; i.oninput = () => { CFG[key] = fmt ? fmt(+i.value) : +i.value; saveCfg(); }; if (key === 'se') i.onchange = () => AU.se('chin'); r.appendChild(i); box.appendChild(r); };
  range('BGM 音量', 'bgm', 0, 1, .05); range('効果音 音量', 'se', 0, 1, .05);
  range('文字の速さ（右が速い）', 'speed', 5, 70, 1, (v) => 75 - v);
  range('オートの待ち時間', 'auto', .5, 2, .1);
  const r = el('div', 'row', '<span style="width:190px">スキップ対象</span>');
  const b = btn(CFG.skipAll ? '未読もスキップ' : '既読だけ', () => { CFG.skipAll = !CFG.skipAll; saveCfg(); b.textContent = CFG.skipAll ? '未読もスキップ' : '既読だけ'; }, 'sub'); r.appendChild(b); box.appendChild(r);
  open('オプション', box);
}
function log() { const b = open('ログ', `<div class="log">${VN.log.map(([w, t]) => `<p>${w ? `<b>${w}</b>` : ''}${t}</p>`).join('') || 'まだありません。'}</div>`); b.scrollTop = 1e6; }
function chars() {
  const all = [...KEYS.map(k => ({ k, ...PEOPLE[k] })), { id: 'chiyo', full: '花村 千代', age: 80, sex: '女性', job: '主人公', like: '新しいもの全部', secret: '恋愛には意外と積極的', line: 'まあ、面白そうじゃないの！' }];
  const items = all.map(c => card(`<div class="face">${Art.html(c.id, 'smile', { crop: 'face', par: 'xMidYMid slice' })}</div><h3>${c.full}</h3>${c.age}歳・${c.sex}<small>${c.job}</small>`, () => detail(c)));
  open('人物紹介', wrap('g3', items));
}
function detail(c) {
  const d = el('div', '', `<div class="full">${Art.html(c.id, 'gentle')}</div><h3 style="font:700 30px var(--mincho);color:#7c2a4b">${c.full}（${c.age}歳）</h3><p>${c.job}</p><p>好きなもの：${c.like}</p><p>ひみつ：${c.secret}</p><p style="font-family:var(--mincho);font-size:1.15em">「${c.line}」</p><div class="exprs" ${Art.PHOTO[c.id] ? 'hidden' : ''}>${Art.EXPR.map((e, i) => `<figure><div>${Art.html(c.id, e, { crop: 'face', par: 'xMidYMid slice' })}</div>${['通常', '笑顔', '微笑み', '驚き', '困惑', '怒り', '悲しみ', '照れ'][i]}</figure>`).join('')}</div>`);
  const r = el('div', 'row'); r.style.clear = 'both'; r.appendChild(btn('一覧へ戻る', chars, 'sub')); d.appendChild(r);
  open('人物紹介', d);
}
function nameEntry() {
  const d = el('div', '', '<p>主人公の名前を決めてください。</p><p><small>会話では、この名前で呼ばれます。</small></p>');
  const field = (label, key, def) => { const r = el('div', 'row', `<span style="width:60px">${label}</span>`); const i = el('input', 'name'); i.style.maxWidth = '300px'; i.value = store.get(key, def); i.maxLength = 8; r.appendChild(i); d.appendChild(r); return () => { const v = i.value.trim().replace(/[<>&"'`\\]/g, '') || def; store.set(key, v); return v; }; };
  const fam = field('姓', 'family', '花村'), given = field('名', 'name', '千代');
  const r = el('div', 'row'); r.appendChild(btn('この名前で始める', () => { const n = given(), f = fam(); close(); G.newGame(n, f); })); d.appendChild(r);
  open('はじめから', d);
}
function menu() {
  VN.setAuto(false); VN.setSkip(false);
  const list = [['日記', diary], ['好感度一覧', affection], ['思い出アルバム', album], ['イベント回想', recallList], ['セーブ', () => save('save')], ['ロード', () => save('load')], ['オプション', options], ['タイトルへ戻る', () => { close(); G.toTitle(); }]];
  const disabled = (t) => !inGame() && ['日記', '好感度一覧', 'セーブ'].includes(t);
  open('メニュー', wrap('g2', list.map(([t, f]) => card(`<h3>${t}</h3>`, f, disabled(t)))));
}
function endCard(label, sub, k, type) {
  return new Promise(res => {
    const d = el('div', '', `<p style="text-align:center;font:700 64px var(--mincho);color:#a8486a">${label}</p><p style="text-align:center;font-size:1.2em">${sub}</p><p style="text-align:center">${type === 'grand' ? '花咲の毎日は、まだまだ続きます。' : G.grandUnlocked() ? '✦ タイトル画面に GRAND END が解放されました！' : `6人全員の LOVE END で GRAND END が解放されます（${KEYS.filter(x => META.end[x + '_love']).length} / 6）`}</p><p style="text-align:center"><small>これで、好感度の数値が見られるようになりました。</small></p>`);
    const r = el('div', 'row'); r.style.justifyContent = 'center'; r.appendChild(btn('タイトルへ', () => { close(); res(); })); d.appendChild(r);
    open('― Fin ―', d, { noClose: true });
  });
}
/* 偽タイトル用：学園ものの体裁のまま */
function fakeLoad() { open('LOAD GAME', '<p style="text-align:center;padding:40px">記録はまだありません。<br>まずは START GAME から、最後の春を始めましょう。</p>'); }
function fakeGallery() { open('GALLERY', wrap('g4', Array.from({ length: 8 }, () => card('<div class="pic" style="background:linear-gradient(135deg,#f8c3d5,#fbe6c9);color:#fff">❀</div><small style="text-align:center">？？？</small>')))); }
function fakeOption() {
  const box = el('div', 'row', '<span style="width:140px">音量</span>'); const i = el('input'); i.type = 'range'; i.min = 0; i.max = 1; i.step = .05; i.value = CFG.bgm; i.oninput = () => { CFG.bgm = +i.value; saveCfg(); AU.bgm('sakura'); }; box.appendChild(i); open('OPTION', box);
}
return { open, close, save, affection, diary, album, recallList, options, log, chars, nameEntry, menu, endCard, fakeLoad, fakeGallery, fakeOption };
})();
