/* ===== 進行：30日・施設・好感度・イベント・セーブ ===== */
const PEOPLE = {
  ma: { id: 'masaomi', full: '御堂院 雅臣', age: 78, sex: '男性', job: '元大企業役員', like: '紅茶・クラシック音楽・身だしなみ', secret: '実は少し方向音痴', line: '君と過ごす午後は、なかなか悪くないものだね。', fav: 'tea' },
  ge: { id: 'genzo', full: '田中 源三', age: 82, sex: '男性', job: '元大工', like: 'プリン・将棋・冗談', secret: '勝手にイベントを始める', line: '千代ちゃん！今日のおやつ、プリンじゃぞ！！', fav: 'pudding' },
  so: { id: 'soichiro', full: '黒瀬 宗一郎', age: 80, sex: '男性', job: '元高校教師', like: '読書・将棋・甘いもの', secret: '実はかなりの負けず嫌い', line: '……君が来ると、読書が進まなくなる。', fav: 'book' },
  ch: { id: 'charlie', full: '佐伯 チャーリー', age: 76, sex: '男性', job: '元ミュージシャン', like: 'ロック・派手な服・突然の歌', secret: '無許可ライブの常習犯', line: '人生はアンコールの連続だぜ！', fav: 'record' },
  ha: { id: 'hanako', full: '西園寺 華子', age: 79, sex: '女性', job: '元華道家', like: '美しいもの・噂話・花', secret: '実は嫉妬深い', line: 'あら、あなた。なかなか面白い方ね。', fav: 'seed' },
  fu: { id: 'fumi', full: '小野寺 ふみ', age: 77, sex: '女性', job: '元給食調理員', like: '料理・食事・お茶', secret: '話がよく急に脱線する', line: 'あらあら、千代さん。今日も一緒にお茶しましょ。', fav: 'recipe' },
};
const ITEMS = { origami: '手作りの折り紙', tea: '紅茶の缶', pudding: 'とっておきプリン', book: '古い文庫本', record: '昔のレコード', seed: '花の種の袋', recipe: '手書きのレシピ帳' };
const FIND = { hobby: 'origami', entrance: 'tea', dining: 'pudding', library: 'book', hall: 'record', courtyard: 'seed', garden: 'seed', rooftop: 'seed', lounge: 'recipe', terrace: 'tea', karaoke: 'record' };
const HAUNT = { ma: ['lounge', 'library', 'terrace', 'garden', 'entrance'], ge: ['lounge', 'hobby', 'garden', 'dining', 'bath'], so: ['library', 'library', 'lounge', 'rooftop', 'hobby'], ch: ['karaoke', 'karaoke', 'rooftop', 'hall', 'courtyard', 'rehab'], ha: ['garden', 'garden', 'courtyard', 'hobby', 'terrace', 'bath'], fu: ['dining', 'dining', 'terrace', 'courtyard', 'rehab', 'bath'] };
const PLACES = ['entrance', 'lounge', 'dining', 'garden', 'courtyard', 'karaoke', 'library', 'rehab', 'rooftop', 'bath', 'hall', 'room', 'terrace', 'hobby'];
const PLACE_LABEL = { room: '個室（自分の部屋）', bath: '大浴場（湯上がり処）' };
const STEPS = ['朝', '午前', '昼', '午後', '夕方', '夜'];
const GAGS = [
  ['g_names', '名前が出てこない事件', 'lunch', 2], ['g_seat', 'お茶会の席取り合戦', 'lunch', 2], ['g_glasses', 'メガネどこじゃ事件', 'library', 3], ['g_teeth', '入れ歯失踪事件', 'lunch', 4],
  ['g_snack', 'おやつ争奪戦', 'lounge', 4], ['g_karaoke', 'カラオケ大暴走', 'karaoke', 5], ['g_dish', 'ふみの謎料理', 'dining', 5], ['g_call', '職員さん呼びすぎ事件', 'eve', 5],
  ['g_nap', '昼寝選手権', 'terrace', 6], ['g_fashion', '華子のファッションチェック', 'courtyard', 6], ['g_bonsai', '盆栽移動事件', 'garden', 7], ['g_shogi', '将棋王決定戦', 'hobby', 8],
  ['g_shippu', '湿布交換会議', 'rehab', 9], ['g_calendar', 'カレンダー勘違い事件', 'entrance', 10], ['g_select', 'カラオケ選曲問題', 'eve', 12],
  ['g_hear', '聞き間違い伝言ゲーム', 'lounge', 2], ['g_why', '何しに来たんだっけ事件', 'hall', 2], ['g_candy', '飴ちゃん無限事件', 'lunch', 2],
  ['g_teeth2', '入れ歯ロケット事件', 'lunch', 5], ['g_same', '武勇伝、七回目', 'lunch', 5], ['g_remote', '冷えたリモコン事件', 'eve', 3], ['g_early', '早起き競争', 'eve', 6],
  ['g_yokkora', '「よっこいしょ」選手権', 'rehab', 4], ['g_radio', 'ラジオ体操、盆踊り事件', 'garden', 4], ['g_loupe', '虫眼鏡争奪戦', 'library', 6],
  ['g_photo', '記念写真、天井事件', 'courtyard', 7], ['g_order', '通販まとめ買い事件', 'entrance', 8], ['g_brag', '体のガタ自慢大会', 'bath', 9],
].map(([id, name, place, min]) => ({ id, name, place, min }));
/* 章の条件：[好感度, 日, ルート必須] */
const CHAP = { 1: [0, 1, false], 2: [12, 4, false], 3: [25, 15, true], 4: [35, 19, true], 5: [48, 23, true] };
const CHAP_NAME = ['出会いと交流', '出会いと交流', '趣味や日常の共有', '特別なイベント', '過去を知る', '本音', '最終章 二人の未来'];
const LAST_DAY = 30;

const G = {
  S: null, gen: 0, ff: 0, queue: [], rec: [], n: 0, cp: '', replay: false,
  newState(name, family) { const seed = 1 + Math.floor(Math.random() * 2147483000); return { name, family: family || '花村', day: 1, step: 0, aff: { ma: 0, ge: 0, so: 0, ch: 0, ha: 0, fu: 0 }, ch: {}, flags: {}, items: {}, used: {}, gags: {}, seen: {}, dated: {}, gifted: {}, today: [], diary: [], route: null, seed, rng: seed }; },
  rand() { const s = G.S; s.rng = (s.rng * 16807) % 2147483647; return (s.rng - 1) / 2147483646; },
  tod() { const s = G.S ? G.S.step : 1; return ['morning', 'day', 'day', 'day', 'evening', 'night'][s] || 'day'; },
  wait(ms) { const g = G.gen; return new Promise(r => setTimeout(() => { if (g === G.gen) r(); }, G.ff > 0 ? 0 : ms)); },
  async input(ask) { if (G.queue.length) { const v = G.queue.shift(); G.rec.push(v); return v; } const v = await ask(); G.rec.push(v); return v; },
  addAff(k, v) {
    if (G.replay) return;
    const s = G.S; s.aff[k] = Math.max(0, Math.min(100, s.aff[k] + v));
    if (G.ff > 0) return;
    if (v >= 6) { G.toast(`♥♥ ${SHORT[k]}との距離がぐっと縮まった`); AU.se('notify'); VN.fx('hearts'); }
    else if (v > 0) { G.toast(`♥ ${SHORT[k]}との距離が少し縮まった`); AU.se('kira'); }
    else if (v < 0) G.toast(`${SHORT[k]}は少し複雑そうだ…`);
  },
  getItem(id) { if (G.replay) return; G.S.items[id] = (G.S.items[id] || 0) + 1; if (G.ff <= 0) { G.toast(`「${ITEMS[id]}」を手に入れた`); AU.se('notify'); } },
  toast(t) { const d = el('div', '', t); $('#toast').appendChild(d); while ($('#toast').children.length > 3) $('#toast').firstChild.remove(); setTimeout(() => d.remove(), 2600); },

  /* ---- セーブ ---- */
  snapshot() { return { v: 1, cp: G.cp, rec: G.rec.slice(), n: G.n, day: G.S.day, step: G.S.step, name: G.S.name, line: $('#text').textContent.slice(0, 34), at: Date.now() }; },
  saveSlot(i) { if (!G.S || G.replay || !G.cp) return false; return store.set('save_' + i, G.snapshot()); },
  slot(i) { const d = store.get('save_' + i, null); return d && d.v === 1 && d.cp ? d : null; },
  latest() { return ['auto', 1, 2, 3, 4, 5, 6].map(i => G.slot(i)).filter(Boolean).sort((a, b) => b.at - a.at)[0] || null; },
  onLine() { if (!G.replay && G.ff <= 0 && G.cp) store.set('save_auto', G.snapshot()); },
  continueGame() { const d = G.latest(); if (d) G.load(d); },
  load(d) {
    G.enter(); G.replay = false;
    G.S = JSON.parse(d.cp); G.queue = d.rec.slice(); G.ff = Math.max(0, d.n - 1);
    G.loop();
  },
  enter() { G.gen++; VN.reset(); AU.cut(); $('#real').hidden = true; $('#fake').hidden = true; $('#panel').hidden = true; $('#map').hidden = true; $('#bg').innerHTML = ''; $('#game').hidden = false; G.replay = false; G.ff = 0; G.queue = []; },
  toTitle() { G.gen++; VN.reset(); $('#map').hidden = true; G.replay = false; G.ff = 0; G.cp = ''; Title.real(false); },

  /* ---- 開始 ---- */
  newGame(name, family) { G.enter(); G.S = G.newState(name, family); G.loop(); },

  /* ---- 1日の流れ ---- */
  async loop() {
    const gen = G.gen;
    while (gen === G.gen) {
      const s = G.S;
      G.cp = JSON.stringify(s); G.rec = []; G.n = 0;
      if (!G.queue.length && G.ff <= 0) store.set('save_auto', { v: 1, cp: G.cp, rec: [], n: 0, day: s.day, step: s.step, name: s.name, line: '', at: Date.now() });
      G.hud(); $('#textbox').hidden = true; VN.hide('all'); VN.cg();
      if (s.day === 31) return;
      await G.step();
      if (gen !== G.gen) return;
      G.ff = 0;
      if (s.ended) return G.ending();
      s.step++;
      if (s.step > 5) { s.step = 0; s.day++; s.today = []; s.gifted = {}; }
    }
  },
  hud() { const s = G.S; $('#day').textContent = `${s.day}日目　${STEPS[s.step]}`; },
  async play(id) { if (!SCN[id]) return; G.S.seen[id] = 1; if (!G.replay) { META.ev[id] = 1; saveMeta(); } await VN.run(id); },
  pool(key, ids) { const s = G.S; let u = s.used[key] || []; let rest = ids.filter(i => !u.includes(i)); if (!rest.length) { u = []; rest = ids.slice(); } const id = rest[Math.floor(G.rand() * rest.length)]; s.used[key] = u.concat(id); return id; },
  ids(prefix) { return Object.keys(SCN).filter(k => k.startsWith(prefix) && /^\d+$/.test(k.slice(prefix.length))); },

  async step() {
    const s = G.S, gen = G.gen;
    switch (s.step) {
      case 0: {
        AU.bgm('morning');
        if (s.day === 1) { await G.play('pro'); break; }
        VN.bg('room', 'morning'); await G.wait(450);
        if (s.day === LAST_DAY) { await G.play('day30'); break; }
        await G.play(G.pool('morning', G.ids('morning')));
        break;
      }
      case 1: case 3: {
        if (s.day === 1 && s.step === 1) { await G.play('d1_am'); break; }
        if (s.day === 1) { await G.play('d1_pm'); break; }
        if (s.day === 2 && s.step === 1) { await G.play('d2_am'); break; }
        if (s.day === 3 && s.step === 1) { await G.play('d3_am'); break; }
        if (s.day === LAST_DAY && s.step === 3) { await G.play('day30_pm'); break; }
        await G.freeAction();
        break;
      }
      case 2: {
        AU.bgm('daily'); VN.bg('dining', 'day'); await G.wait(400);
        if (s.day === 1) { await G.play('d1_lunch'); break; }
        if (s.day === 2) { await G.playGag('g_teeth'); break; }
        if (s.day === 3) { await G.playGag('g_seat'); break; }
        const g = G.pickGag(x => x.place === 'lunch' || (s.day >= 16));
        if (g && G.rand() < .7) await G.playGag(g.id); else await G.play(G.pool('lunch', G.ids('lunch')));
        break;
      }
      case 4: await G.evening(); break;
      case 5: await G.night(); break;
    }
    if (gen !== G.gen) return;
  },
  pickGag(filter) { const s = G.S, list = GAGS.filter(x => !s.gags[x.id] && s.day >= x.min && filter(x)); return list.length ? list[Math.floor(G.rand() * list.length)] : null; },
  async playGag(id) { const g = GAGS.find(x => x.id === id); if (G.S.gags[id]) return; G.S.gags[id] = 1; G.S.today.push(`「${g.name}」が起きた。`); VN.hide('all'); AU.bgm('gag'); await G.play(id); AU.bgm('daily'); },

  where(k) { const s = G.S; let h = 2166136261; const str = `${s.seed}:${s.day}:${s.step}:${k}`; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0; h ^= h >>> 13; h = Math.imul(h, 1274126177) >>> 0; h ^= h >>> 16; const list = HAUNT[k]; return list[(h >>> 0) % list.length]; },
  chapterReady(k) {
    const s = G.S, n = (s.ch[k] || 0) + 1;
    if (!CHAP[n] || s.today.includes('ch_' + k)) return 0;
    const [aff, day, route] = CHAP[n];
    if (s.aff[k] < aff || s.day < day || (route && s.route !== k)) return 0;
    return n;
  },
  async chapter(k, n) { const s = G.S; s.ch[k] = n; s.today.push('ch_' + k); s.today.push(`${SHORT[k]}と第${n}章「${CHAP_NAME[n]}」のひととき。`); VN.hide('all'); AU.setDuck(n >= 4 ? .55 : 1); await G.play(`${k}_c${n}`); AU.setDuck(1); },

  async freeAction() {
    const s = G.S;
    AU.bgm('daily'); $('#textbox').hidden = true; VN.hide('all');
    const place = await G.input(() => G.mapPick());
    if (!G.queue.length && G.ff <= 0) AU.se(place === 'room' ? 'door' : 'step');
    VN.bg(place); await G.wait(450);
    const here = KEYS.filter(k => G.where(k) === place);
    const gag = G.pickGag(x => x.place === place);
    if (gag && G.rand() < .65) { await G.playGag(gag.id); return; }
    if (place === 'room') { await G.play(G.pool('rest', G.ids('rest'))); return; }
    if (!here.length) {
      await G.play('solo_' + place);
      const it = FIND[place];
      if (it && !s.items[it] && G.rand() < .8) { await VN.say(null, null, `ふと見ると、${ITEMS[it]}がある。職員さんに聞くと「ご自由にどうぞ」とのこと。`); G.getItem(it); }
      return;
    }
    let k = here[0];
    if (here.length > 1) {
      VN.hide('all'); here.forEach(x => VN.show(PEOPLE[x].id, 'normal'));
      await VN.say(null, null, `${here.map(x => SHORT[x]).join('と')}がいる。`);
      const i = await VN.choose(here.map(x => `${SHORT[x]}に声をかける`));
      k = here[i];
    }
    await G.visit(k, place);
  },
  async visit(k, place) {
    const s = G.S, n = G.chapterReady(k);
    if (n) await G.chapter(k, n);
    else {
      VN.hide('all'); VN.show(PEOPLE[k].id, 'smile');
      const talks = G.ids(k + '_t'), done = s.used['t_' + k] || [];
      if (done.length < talks.length) await G.play(G.pool('t_' + k, talks));
      else await G.play(G.pool('s_' + k, G.ids(k + '_s')));
      s.today.push(`${PLACE_LABEL[place] || BG.NAMES[place]}で${SHORT[k]}とおしゃべり。`);
    }
    await G.gift(k);
  },
  async gift(k) {
    const s = G.S, have = Object.keys(s.items).filter(i => s.items[i] > 0);
    if (!have.length || s.gifted[k]) return;
    const i = await VN.choose(['今日はここまでにする', ...have.map(x => `${ITEMS[x]}を贈る`)]);
    if (!i) return;
    const item = have[i - 1]; s.items[item]--; s.gifted[k] = 1;
    VN.show(PEOPLE[k].id);
    const good = PEOPLE[k].fav === item, ok = item === 'origami';
    await VN.run(`${k}_gift_${good ? 'good' : 'ok'}`);
    G.addAff(k, good ? 8 : ok ? 4 : 2);
  },

  async evening() {
    const s = G.S;
    AU.bgm('love');
    if (s.day === 14 && !s.route) return G.routeChoice();
    if (s.day === LAST_DAY) return G.finale();
    const force = { 18: 3, 23: 4, 27: 5 }[s.day];
    if (s.route && force && (s.ch[s.route] || 0) < force) { const n = (s.ch[s.route] || 0) + 1; await VN.say(null, null, `夕方、${SHORT[s.route]}が少し改まった顔で声をかけてきた。`); await G.chapter(s.route, n); return; }
    if (s.route && s.day > 14) { const n = G.chapterReady(s.route); if (n >= 3 && G.rand() < .55) { await G.chapter(s.route, n); return; } }
    VN.bg(G.rand() < .5 ? 'garden' : 'lounge', 'evening'); await G.wait(400);
    const dates = KEYS.filter(k => s.aff[k] >= 45 && (s.ch[k] || 0) >= 2 && !s.dated[k] && (!s.route || s.route === k));
    if (dates.length) {
      await VN.say(null, null, '夕暮れの時間。誰かを誘ってみようか。');
      const i = await VN.choose([...dates.map(k => `${SHORT[k]}をデートに誘う`), '今日はひとりで過ごす']);
      if (i < dates.length) { const k = dates[i]; s.dated[k] = 1; s.today.push(`${SHORT[k]}と夕方のデート。`); await G.play(`${k}_date`); return; }
    }
    const g = G.pickGag(x => x.place === 'eve' || s.day >= 20);
    if (g && G.rand() < .55) return G.playGag(g.id);
    await G.play(G.pool('eve', G.ids('eve')));
  },
  async routeChoice() {
    const s = G.S;
    const sorted = KEYS.slice().sort((a, b) => s.aff[b] - s.aff[a]);
    let list = sorted.filter(k => s.aff[k] >= 20); if (list.length < 2) list = sorted.slice(0, 2);
    await G.play('route_q');
    const i = await VN.choose(list.map(k => `${PEOPLE[k].full}`));
    s.route = list[i]; s.today.push(`${SHORT[s.route]}のことをもっと知りたいと思った。`);
    VN.show(PEOPLE[s.route].id, 'smile');
    await VN.say(null, null, `――これからは、${SHORT[s.route]}との物語が深まっていく。`);
  },
  async night() {
    const s = G.S;
    AU.bgm('menu'); VN.bg('room', 'night'); await G.wait(400);
    if (s.day === 1) await G.play('d1_night');
    else if (s.day < LAST_DAY) {
      const fav = s.route || KEYS.slice().sort((a, b) => s.aff[b] - s.aff[a])[0];
      if (s.aff[fav] >= 18 && G.rand() < .45) await G.play(G.pool('n_' + fav, G.ids(fav + '_n')));
      else await G.play(G.pool('night', G.ids('night')));
    }
    const lines = s.today.filter(t => !t.startsWith('ch_'));
    const entry = lines.length ? lines.join('') : 'のんびりした一日だった。それもまた、いいものである。';
    s.diary.push({ day: s.day, text: entry });
    VN.hide('all');
    await VN.say(null, null, `【${s.name}の日記・${s.day}日目】${entry}`);
  },
  async finale() {
    const s = G.S;
    if (!s.route) s.route = KEYS.slice().sort((a, b) => s.aff[b] - s.aff[a])[0];
    await G.play(`${s.route}_final`);
    const a = s.aff[s.route], want = s.flags.end_love ? 'love' : s.flags.end_comedy ? 'comedy' : 'friend';
    s.ended = want === 'love' ? (a >= 70 ? 'love' : a >= 40 ? 'friend' : 'comedy') : want === 'friend' ? (a >= 40 ? 'friend' : 'comedy') : 'comedy';
  },
  async ending() {
    const s = G.S, k = s.route, type = s.ended, gen = G.gen;
    VN.hide('all'); VN.cg(); $('#textbox').hidden = true;
    AU.bgm(type === 'comedy' ? 'gag' : 'emotion');
    await G.play(`${k}_${type}`);
    if (gen !== G.gen) return;
    META.end[`${k}_${type}`] = 1; META.cleared = true; saveMeta();
    try { localStorage.removeItem('sls_save_auto'); } catch (e) {}
    G.cp = '';
    const label = { love: 'LOVE END', friend: 'FRIEND END', comedy: 'COMEDY END' }[type];
    AU.se('fanfare');
    await Panel.endCard(label, `${PEOPLE[k].full}　${label}`, k, type);
    if (gen !== G.gen) return;
    G.toTitle();
  },
  grandUnlocked() { return KEYS.every(k => META.end[k + '_love']); },
  async grand() {
    G.enter(); G.S = G.newState(store.get('name', '千代'), store.get('family', '花村')); G.S.step = 4; G.cp = ''; G.replay = true;
    const gen = G.gen; $('#day').textContent = 'GRAND END';
    AU.bgm('emotion'); await VN.run('grand'); if (gen !== G.gen) return;
    META.end.grand = 1; saveMeta(); AU.se('fanfare');
    await Panel.endCard('GRAND END', '花咲大感謝祭', null, 'grand');
    if (gen !== G.gen) return;
    G.toTitle();
  },
  async recall(id) {
    const back = !$('#game').hidden && G.cp ? G.snapshot() : null;
    G.enter(); G.S = G.newState(store.get('name', '千代'), store.get('family', '花村')); G.replay = true; G.cp = '';
    const gen = G.gen; $('#day').textContent = 'イベント回想'; AU.bgm(id.startsWith('g_') ? 'gag' : 'memory');
    await VN.run(id); if (gen !== G.gen) return;
    G.replay = false;
    if (back) G.load(back); else G.toTitle();
  },

  /* ---- 施設マップ ---- */
  mapPick() {
    return new Promise(resolve => {
      const m = $('#map'), s = G.S, gen = G.gen; m.innerHTML = `<h2>どこへ行こう？</h2><div id="places"></div>`; m.hidden = false;
      const box = m.querySelector('#places');
      PLACES.forEach(id => {
        const here = KEYS.filter(k => G.where(k) === id);
        const b = el('button', 'place' + (here.length ? ' busy' : ''));
        b.dataset.place = id;
        b.innerHTML = `<div class="fill">${BG.html(id, G.tod())}</div><div class="who">${here.map(k => `<span title="${SHORT[k]}">${Art.html(PEOPLE[k].id, 'smile', { crop: 'face', par: 'xMidYMid slice' })}</span>`).join('')}</div><b>${PLACE_LABEL[id] || BG.NAMES[id]}<br><small>${here.map(k => SHORT[k]).join('・') || '　'}</small></b>`;
        if (here.some(k => G.chapterReady(k))) b.appendChild(el('div', 'new', 'EVENT'));
        b.onclick = (e) => { e.stopPropagation(); if (gen !== G.gen) return; m.hidden = true; resolve(id); };
        box.appendChild(b);
      });
    });
  },
};
