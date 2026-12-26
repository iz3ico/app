// MissionManager と各モードの進行
import * as THREE from 'three';
import { CHAPTERS, ALL_MISSIONS, SCENES, PATIENTS } from './story.js';
import { TIMES } from './world/env.js';
import { STATION_PARK, HOSPITAL_PARK } from './scene.js';
import { rankOf, DIFF } from './rhythm.js';
import { el, logo } from './ui.js';
import { LOOKS } from './people.js';
import { pick, sleep, isTouch, clamp } from './util.js';

const ABORT = Symbol('abort');
const SEATS = ['処置席', '後ろ向きの席', '助手席'];
// 出発する道（左側通行）
const OUT = [[-62, -17], [-62, -9], [-59, -3.5], [-52, -1.8]];
const DRIVE = {
  park: [[-80, -1.8], [-62, -1.8], [-44, -1.8], [-32, -1.9], [-24, -2.4], [-19, -2.6]],
  lobby: [...OUT, [-46, -1.8], [-38, -.5], [-31, 1.8], [-24.4, 2.4]],
  street: [...OUT, [-30, -1.8], [-8, -1.8], [6, -1.8], [12, -2], [16, -2.2]],
  shops: [...OUT, [-30, -1.8], [-8, -1.8], [8, -1.2], [15, 1.6], [22.6, 2.3]],
  house: [...OUT, [-28, -1.8], [-8, -1.8], [-2.2, -6], [-1.8, -18], [-1.8, -34], [2, -39.6], [12, -40], [25.4, -40]],
};
const TRANSPORT = {
  park: [[-19, -2.6], [-6, -1.8], [10, -1.8], [30, -1.6], [37.5, .5], [40, 3], [40, 6.4]],
  lobby: [[-24.4, 2.4], [-12, 1.8], [0, -1.6], [16, -1.8], [31, -1.6], [37.5, .5], [40, 3], [40, 6.4]],
  street: [[16, -2.2], [24, -1.8], [32, -1.5], [37.5, .5], [40, 3], [40, 6.4]],
  shops: [[22.6, 2.3], [27, -1], [31, -1.6], [37.5, .5], [40, 3], [40, 6.4]],
  house: [[25.4, -40], [12, -39], [2, -38], [1.8, -30], [1.8, -12], [3, -3], [10, -1.8], [30, -1.6], [37.5, .5], [40, 3], [40, 6.4]],
};

export class Game {
  constructor(ctx) { Object.assign(this, ctx); this.runId = 0; this.state = 'title'; }
  alive(id) { if (id !== this.runId) throw ABORT; }
  async guard(fn) { try { await fn(this.runId); } catch (e) { if (e !== ABORT) { console.error(e); this.fatal(e); } } }
  fatal(e) { this.ui.screen(`<div class="wrap"><h2>問題が起きました</h2><p class="small"></p><div class="row"><button class="btn" data-act="r">読み込み直す</button></div></div>`, { cls: 'solid center', onReady: s => s.querySelector('p').textContent = String(e && e.message || e) }).then(() => location.reload()); }

  // ========== 共通 ==========
  reset() {
    this.isFree = false; this.runId++; this.dialog.cancel(); this.rhythm.abort(); this.inter.clear(); this.ui.close(); this.ui.showHud(false); this.ui.objective(null); this.ui.seats(null); this.player.release(); this.player.mode = 'menu';
    this.arms.show('none'); this.world.hideAll(); this.world.insideAmb = false; this.world.amb.lightsOn = false; this.world.amb.open = 0; this.world.beat = 0;
    this.audio.level('siren', 0, .2); this.audio.level('engine', 0, .2); this.drivingNow = false; this.busy = false; this.paused = false;
  }
  time(name) { this.world.setTime(name); const a = this.audio, p = this.world.preset; this.amb = { rain: p.rain ? .3 : 0, wind: p.rain ? .16 : .035, city: p.rain ? .1 : .13 }; }
  hud() { this.ui.showHud(true); }
  async fade(id, on, a, b) { await this.ui.fade(on, a, b); this.alive(id); }
  async wait(id, sec) { let t = 0; while (t < sec) { await sleep(100); this.alive(id); if (!this.paused) t += .1; } }
  say(id, lines, opts) { return this.dialog.say(lines, opts).then(() => this.alive(id)); }
  // 対象を使うまで待つ
  use(id, at, label, extra) { return new Promise(res => this.inter.add({ at, label, once: true, onUse: () => res(), ...extra })).then(() => this.alive(id)); }
  seat(i) {
    const P = [[[.52, 1.74, -1.15], Math.PI / 2], [[-.1, 1.74, .12], 0], [[.48, 1.9, 1.02], Math.PI]][i];
    this.player.seat(this.world.amb.group, new THREE.Vector3(...P[0]), P[1], -.14); this.seatIdx = i;
  }
  board(mateKey, patientKey) {
    const w = this.world, g = w.amb.group; w.insideAmb = true; w.amb.open = 0; w.doorOpen = 0;
    if (mateKey) w.place(mateKey, -.1, .62, .16, Math.PI, 'sit', { parent: g });
    if (patientKey) { w.lay(patientKey, -.14, 1.085, -1.25, Math.PI, { parent: g }); }
    this.seat(mateKey ? 0 : 0); this.ui.seats(mateKey ? [SEATS[0], SEATS[2]] : SEATS, i => this.seat(mateKey ? [0, 2][i] : i));
  }
  unboard() { this.world.insideAmb = false; this.ui.seats(null); }
  siren(on) { const w = this.world; w.amb.lightsOn = on; this.audio.level('siren', on ? (w.insideAmb ? .028 : .05) : 0, .3); }
  atStation(staff = true) {
    const w = this.world; w.park(STATION_PARK); w.amb.open = 1; w.doorOpen = 1;
    if (staff) { w.place('kuroda', -57.6, 0, -13.2, -.5); w.place('mizuno', -59.2, 0, -12.8, .15, 'stand', { mood: 'smile' }); w.place('arai', -56.4, 0, -16.5, -1.2); w.place('shiraishi', -43.2, 0, -15.6, Math.PI / 2, 'sit'); }
  }

  // ========== 現場 ==========
  stage(m) {
    const w = this.world, S = SCENES[m.scene], [px, py, pz, yaw] = S.patient, famKey = m.family; w.park(S.park); w.amb.open = 1; w.doorOpen = 1;
    const patient = w.lay(m.patient, px, py, pz, yaw, { closed: true });
    const mateKey = m.mate || 'mizuno'; w.place(mateKey, S.mate[0], py, S.mate[1], S.mate[2], 'care', { mood: 'serious' });
    if (famKey) w.place(famKey, S.family[0], py, S.family[1], S.family[2], 'stand', { mood: 'sad' });
    const other = mateKey === 'arai' ? 'kuroda' : 'arai'; const rear = w.ambPoint(1.5, 0, -3.1); w.place(other, rear.x, 0, rear.z, S.park[2] + Math.PI, 'stand');
    this.spot = { S, chest: new THREE.Vector3(px, py + .3, pz), mate: new THREE.Vector3(S.mate[0], py, S.mate[1]), patient, mateKey };
    w.workLight(this.spot.chest); const [sx, sz, syaw] = S.start; this.player.walk(sx, sz, syaw);
    const to = this.spot.chest; this.player.yaw = Math.atan2(-(to.x - sx), -(to.z - sz));
  }
  kneelView() {
    const { chest, mate } = this.spot, d = new THREE.Vector3(chest.x - mate.x, 0, chest.z - mate.z).normalize();
    const head = this.spot.patient.B.head.getWorldPosition(new THREE.Vector3()), mid = chest.clone().lerp(head, .5);
    const pos = mid.clone().addScaledVector(d, .62); pos.y = chest.y + .86; const to = mid.clone().addScaledVector(d, -.2); to.y += .06; this.player.fixed(pos, to);
    this.arms.show('push');
  }
  async playRhythm(id, meta, opts) {
    const song = await this.audio.song(meta); this.alive(id);
    this.ui.showHud(false); this.audio.bgm(null); this.state = 'rhythm'; this.player.release();
    const arms = this.arms, w = this.world;
    const r = await this.rhythm.play(meta, song, { difficulty: this.save.s.difficulty, ...opts, onHit: (j) => { arms.push(); w.beat = 1; if (j !== 'miss' && this.spot && !this.save.s.flashReduce) w.ripple(this.spot.chest, j === 'perfect' ? 0x9fe8ff : 0x4fb4ff); if (j === 'perfect') this.player.shake = this.save.s.shake; } });
    this.alive(id); this.state = 'play'; this.ui.showHud(true); return r;
  }

  // ========== ミッション ==========
  async mission(id, m, { emergency = false } = {}) {
    const w = this.world, ui = this.ui, chap = CHAPTERS[m.chapter], sc = SCENES[m.scene];
    this.current = m; this.state = 'play'; this.restart = () => this.startMission(m, { emergency });
    await this.fade(id, true, emergency ? 'EMERGENCY DISPATCH' : `第${m.chapter + 1}章　${chap.title}`, `${m.title}　／　${TIMES[m.time].label}`);
    const meta = this.songs.find(s => s.id === m.song); const songLoad = this.audio.song(meta); songLoad.catch(() => { });
    this.reset(); id = this.runId;
    this.time(m.time); this.atStation(); if (m.absent) { w.people[m.absent].group.removeFromParent(); w.used.delete(m.absent); } this.hud(); this.player.walk(-58.6, -10.4, -.0); this.player.yaw = .18; this.audio.bgm('bgm_city');
    await this.wait(id, .8); await this.fade(id, false);
    if (m.brief) { ui.objective('朝のブリーフィング'); if (m.brief.some(l => l[0] === 'todo')) w.place('todo', -60.4, 0, -13, .4); await this.say(id, m.brief); }
    // 出動要請
    this.audio.tone(988, .3, { vol: .18 }); this.audio.tone(740, .4, { vol: .18, at: this.audio.ctx.currentTime + .32 }); ui.objective('出動指令');
    await this.say(id, [['shiraishi', `救急1、出動指令。${m.call}`, 'serious'], ['kuroda', '出るぞ。乗れ！', 'serious']], { radio: false });
    ui.objective('救急車の後ろから乗り込む');
    await this.use(id, () => w.ambPoint(0, 1.5, -3.0), '救急車に乗り込む', { r: 2.8, angle: .4 });
    // 移動
    await this.fade(id, true, '現場へ移動', sc.label);
    this.reset(); id = this.runId; this.hud(); const mateKey = m.mate || 'mizuno';
    this.board(mateKey); w.drive(DRIVE[m.scene], 34); this.drivingNow = true; this.siren(true); this.audio.level('engine', .09);
    await this.fade(id, false);
    let checked = 0; const items = [[[-.65, 1.4, -.72], '車内モニターを点検', 'モニター、電源と固定を確認。'], [[-.66, 1.4, -1.9], '資器材バッグを確認', 'バッグの中身、そろっています。'], [[-.74, 1.3, .25], '酸素ボンベの固定を確認', 'ボンベの固定、よし。']];
    const show = () => ui.objective(`移動中の資器材チェック ${checked}/3`); show();
    for (const [p, label, line] of items) this.inter.add({ at: () => w.ambPoint(...p), label, r: 3, angle: .86, once: true, onUse: () => { checked++; show(); this.audio.play('switch_on', { vol: .4 }); ui.toast(line); } });
    const driveLines = m.drive || []; await this.say(id, driveLines, { auto: true });
    while (checked < 3 && w.driveState && w.driveState.t < w.driveState.duration) await this.wait(id, .2);
    if (checked < 3) await this.wait(id, 4); else await this.wait(id, 1.2);
    this.inter.clear();
    // 到着
    await this.fade(id, true, '現場到着', sc.label);
    const done = checked; this.reset(); id = this.runId; this.hud(); this.stage(m); this.audio.play('door_open', { vol: .5 });
    w.amb.lightsOn = true; await this.fade(id, false);
    ui.objective('家族や通報者の話を聞く');
    const famLine = m.famLine;
    await this.use(id, () => w.people[famLine[0]].B.head.getWorldPosition(new THREE.Vector3()), '話を聞く', { r: 3.2, angle: .55 });
    await this.say(id, [famLine, [mateKey, 'ありがとうございます。あとは任せてください。']]);
    // 状況確認
    let n = 0; const checks = sc.checks, label = () => ui.objective(`状況を確認する ${n}/${checks.length}`); label();
    await Promise.all(checks.map(c => this.use(id, new THREE.Vector3(...c.at), c.label, { r: 2.6, angle: .5 }).then(() => { n++; label(); return this.dialog.say([c.line]); })));
    this.alive(id);
    ui.objective('患者さんのそばへ');
    await this.use(id, this.spot.chest, 'そばにひざをつく', { r: 2.2, angle: .4 });
    // チームで合わせる
    this.kneelView(); ui.objective('チーム連携'); this.world.amb.lightsOn = false;
    await this.say(id, [m.mateLine]);
    let r;
    for (; ;) {
      r = await this.playRhythm(id, meta, { title: emergency ? '緊急出動' : m.title, sub: `${sc.label}　／　${PATIENTS[m.patient]}` });
      if (!r) throw ABORT;
      if (r.rank !== 'D') break;
      const a = await ui.screen(`<div class="wrap"><h2>呼吸を合わせ直そう <small>RETRY?</small></h2><p>チームの呼吸がそろいませんでした。もう一度挑戦しますか。</p><div class="row"><button class="btn main" data-act="again">もう一度</button><button class="btn" data-act="go">このまま進む</button></div></div>`, { cls: 'dim center' }); this.alive(id); ui.close(); if (a === 'go') break;
      this.save.data.settings.difficulty = Math.max(0, this.save.s.difficulty - (r.score < 400000 ? 1 : 0));
    }
    this.arms.show('idle'); this.player.walk(this.spot.chest.x + (this.spot.chest.x - this.spot.mate.x) * .9, this.spot.chest.z + (this.spot.chest.z - this.spot.mate.z) * .9, 0, -.4);
    this.player.yaw = Math.atan2(-(this.spot.chest.x - this.player.pos.x), -(this.spot.chest.z - this.player.pos.z));
    this.spot.patient.closed = false;
    ui.objective('搬送の準備'); await this.say(id, m.after);
    await this.use(id, this.spot.chest, '担架に乗せて車へ運ぶ', { r: 2.4, angle: .3 });
    // 搬送
    await this.fade(id, true, '病院へ搬送', '東雲市立総合病院');
    this.reset(); id = this.runId; this.hud(); this.arms.show('idle'); w.park(sc.park); this.board(null, m.patient); w.drive(TRANSPORT[m.scene], 16); this.siren(true); this.audio.level('engine', .09); this.drivingNow = true;
    await this.fade(id, false); ui.objective('搬送中');
    await this.say(id, [[mateKey, '到着前の連絡は済んだ。声をかけ続けて。', 'serious'], ['haru', `${PATIENTS[m.patient]}、もうすぐ着きます。`]], { auto: true });
    while (w.driveState && w.driveState.t < w.driveState.duration) await this.wait(id, .2);
    // 引き継ぎ
    await this.fade(id, true, '病院到着', '救急入口');
    this.reset(); id = this.runId; this.hud(); this.arms.show('idle'); w.park(HOSPITAL_PARK); w.amb.open = 1; w.doorOpen = 1; w.amb.lightsOn = true;
    w.lay(m.patient, 45, .73, 20.7, 0, { closed: false }); w.place('todo', 43.4, 0, 20.4, 1.75); w.place('nurse', 46.5, 0, 20.4, -1.7); w.place(mateKey, 44, 0, 18.9, .5);
    this.player.walk(40, 10.6, Math.PI);
    await this.fade(id, false); ui.objective('救急外来の藤堂先生に引き継ぐ');
    await this.use(id, () => w.people.todo.B.head.getWorldPosition(new THREE.Vector3()), '藤堂先生に引き継ぐ', { r: 2.8, angle: .5 });
    w.amb.lightsOn = false; await this.say(id, [m.doctor]);
    const opts = m.report.a.map((t, i) => ({ t, ok: i === 0 })).sort(() => Math.random() - .5);
    this.player.release();
    const ans = await ui.screen(`<div class="wrap"><h2>引き継ぎ <small>REPORT</small></h2><div class="card"><p></p><div class="list"></div></div><p class="small">現場で見聞きした事実を選びます。医療判断は含みません。</p></div>`, { cls: 'dim center', onReady: s => { s.querySelector('p').textContent = m.report.q; opts.forEach((o, i) => { const b = el(`<button class="btn" data-act="${i}"></button>`); b.textContent = o.t; s.querySelector('.list').append(b); }); } });
    this.alive(id); ui.close(); const good = opts[+ans].ok;
    await this.say(id, good ? [['todo', '正確で助かる。あとは引き受けた。', 'smile']] : [['todo', 'いや、そこは違うようだ。落ち着いて思い出そう。', 'serious'], [mateKey, `正しくは「${m.report.a[0]}」。次は大丈夫。`], ['todo', 'よし、引き受けた。']]);
    // リザルト
    const total = r.score + done * 10000 + (good ? 50000 : 0), rank = rankOf(Math.min(1000000, total));
    if (!emergency) { this.save.data.story.done[m.id] = true; this.save.record(m.id, { ...r, score: total, rank }); } else { this.save.data.emergency.count++; this.save.data.emergency.best = Math.max(this.save.data.emergency.best, total); this.save.write(); }
    this.player.release();
    await this.result(r, { total, rank, title: m.title, extra: `資器材チェック ${done}/3　／　引き継ぎ ${good ? '正確' : '要確認'}`, buttons: [['next', emergency ? 'タイトルへ' : '署に戻る']] }); this.alive(id); ui.close();
    if (emergency) return this.toTitle();
    // 物語
    await this.fade(id, true, '帰署', '東雲消防署');
    this.reset(); id = this.runId; this.hud(); this.time(m.time === 'morning' || m.time === 'day' ? 'evening' : m.time);
    this.atStation(false); w.park(STATION_PARK); w.amb.open = 0; w.doorOpen = 0;
    const who = [...new Set(m.story.map(l => l[0]))].filter(k => k !== 'haru');
    const spots = [[-47.6, -24.6, .35], [-45.6, -24.9, -.2], [-48.8, -23.1, 1.0], [-44.6, -23.4, -1.2]];
    who.forEach((k, i) => w.place(k, spots[i][0], 0, spots[i][1], spots[i][2])); if (!who.length) w.place('mizuno', ...[-47.6, 0, -24.6, .35]);
    this.player.walk(-46.3, -21, 0, -.08); this.player.yaw = .1; await this.fade(id, false); ui.objective('休憩室にて');
    await this.say(id, m.story);
    const next = ALL_MISSIONS[ALL_MISSIONS.findIndex(x => x.id === m.id) + 1];
    this.player.release();
    const a = await ui.screen(`<div class="wrap"><h2>${m.id === '12-2' ? '全章クリア' : 'ミッション完了'} <small>${m.id}</small></h2><p class="small">${m.id === '12-2' ? '東雲市での一年を走り抜けました。物語は章の一覧から何度でも遊べます。' : ''}</p><div class="list">${next ? `<button class="btn main" data-act="next">次のミッション<small></small></button>` : ''}<button class="btn" data-act="list">章の一覧へ</button><button class="btn" data-act="title">タイトルへ</button></div></div>`, { cls: 'dim center', onReady: s => { const n = s.querySelector('small:last-child'); if (next) s.querySelector('[data-act=next] small').textContent = next.title; } });
    this.alive(id); ui.close();
    if (a === 'next') return this.startMission(next);
    this.toTitle(a === 'list' ? 'story' : null);
  }
  startMission(m, o) { this.reset(); this.guard(id => this.mission(id, m, o)); }

  async result(r, { total, rank, title, extra, buttons }) {
    this.audio.play('bell', { vol: .35 });
    const c = r.counts, timing = r.early > r.late * 1.6 ? '少し早めに押しています。設定の「判定タイミング」で調整できます。' : r.late > r.early * 1.6 ? '少し遅めです。設定の「判定タイミング」で調整できます。' : 'タイミングの偏りは小さめです。';
    return this.ui.screen(`<div class="wrap"><h2>RESULT <small>${DIFF[r.difficulty]}</small></h2><p class="small t"></p><div class="rank">${rank}</div><div class="score">${String(total).padStart(7, '0')}</div><p class="small">MAX COMBO ${r.maxCombo} / ${r.total}　${r.full ? 'FULL COMBO!' : ''}</p>
<div class="stats"><div><b>${c.perfect}</b>PERFECT</div><div><b>${c.great}</b>GREAT</div><div><b>${c.good}</b>GOOD</div><div><b>${c.miss}</b>MISS</div></div><p class="small x"></p><p class="small">${timing}</p><p class="small">このスコアはゲームの演奏の評価で、救命の技能を示すものではありません。</p><div class="row">${buttons.map((b, i) => `<button class="btn ${i ? '' : 'main'}" data-act="${b[0]}">${b[1]}</button>`).join('')}</div></div>`, { cls: 'dim center', onReady: s => { s.querySelector('.t').textContent = title; s.querySelector('.x').textContent = extra || ''; } });
  }

  // ========== リズムモード ==========
  async songSelect(id) {
    const ui = this.ui;
    this.backdrop('amb'); this.state = 'menu';
    const a = await ui.screen(`<button class="back" data-act="back">← タイトル</button><div class="wrap"><h2>RHYTHM MODE <small>曲を選ぶ</small></h2><div class="tabs">${DIFF.map((d, i) => `<button data-diff="${i}" class="${i === this.save.s.difficulty ? 'on' : ''}">${d}</button>`).join('')}</div><div class="list">${this.songs.map(s => { const b = this.save.data.best[s.id]; return `<button class="btn" data-act="${s.id}">${s.title}<small>${s.bpm} BPM・${Math.round(s.dur)}秒<br>${b ? `BEST ${b.rank} ${b.score}` : '未プレイ'}</small></button>`; }).join('')}</div><p class="small">すべてこのゲームのために作ったオリジナル曲です。譜面はゲーム用で、胸骨圧迫の手順ではありません。</p></div>`,
      { onReady: s => s.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => { this.save.set('difficulty', +b.dataset.diff); s.querySelectorAll('[data-diff]').forEach(x => x.classList.toggle('on', x === b)); this.audio.ui(); }) });
    this.alive(id); ui.close(); if (a === 'back') return this.toTitle();
    this.freeSong(this.songs.find(s => s.id === a));
  }
  freeSong(meta, { tutorial = false } = {}) {
    this.reset(); this.restart = () => this.freeSong(meta, { tutorial });
    this.guard(async id => {
      const w = this.world; await this.fade(id, true, meta.title, meta.sub);
      const i = this.songs.indexOf(meta), night = i % 2 === 1;
      this.time(night ? 'night' : i === 4 ? 'morning' : 'evening'); this.hud();
      const m = { patient: ['taka', 'yui', 'gran', 'gran', 'taka'][i], family: null, scene: ['park', 'street', 'shops', 'house', 'lobby'][i] };
      this.stage(m); this.kneelView(); w.amb.lightsOn = i === 2 || i === 1; await this.fade(id, false);
      const r = await this.playRhythm(id, meta, { title: meta.title, sub: 'RHYTHM MODE', tutorial });
      if (!r) throw ABORT;
      this.save.record(meta.id, r); this.player.release();
      const a = await this.result(r, { total: r.score, rank: r.rank, title: meta.title, buttons: [['retry', 'もう一度'], ['songs', '曲を選ぶ'], ['title', 'タイトルへ']] }); this.alive(id); this.ui.close();
      if (a === 'retry') return this.freeSong(meta); if (a === 'songs') { this.reset(); return this.guard(x => this.songSelect(x)); } this.toTitle();
    });
  }

  // ========== 緊急出動 ==========
  emergency() {
    const scene = pick(Object.keys(SCENES)), patient = pick(['gran', 'taka', 'yui']), family = pick(['gran', 'taka', 'yui'].filter(k => k !== patient)), song = pick(this.songs).id, time = pick(['morning', 'day', 'evening', 'night']), mate = pick(['mizuno', 'arai']);
    const what = pick(['急に座り込んで動けない', '呼びかけへの返事がはっきりしない', '転倒して立てない', '気分が悪いと言って倒れた']);
    const m = { id: 'e', chapter: 0, title: '緊急出動', time, scene, patient, family, song, mate, call: `${SCENES[scene].label}で、${PATIENTS[patient]}が${what}との通報です。`,
      drive: [[mate, pick(['順番どおりにいこう。', '焦らない。急ぐ。', '着いたら周りをまず見て。'])], ['haru', 'はい。']],
      famLine: [family, `${PATIENTS[patient]}が、急に……。お願いします！`, 'sad'], mateLine: [mate, '合図に合わせて。いくよ。', 'serious'],
      after: [[patient, '……すみません、ご迷惑を。', 'sad'], ['haru', 'いいえ。病院まで一緒に行きます。']], doctor: ['todo', '引き継ぎを聞こう。'],
      report: { q: '通報の内容は？', a: [`${SCENES[scene].label}で、${what}`, `${pick(Object.values(SCENES).filter(s => s !== SCENES[scene])).label}で、${what}`, `${SCENES[scene].label}で、道に迷っている`] } };
    this.startMission(m, { emergency: true });
  }

  // ========== 章の一覧 ==========
  async storyList(id) {
    const ui = this.ui, done = this.save.data.story.done; this.state = 'menu';
    const unlocked = i => i === 0 || CHAPTERS[i - 1].missions.every(m => done[m.id]);
    let cur = 0; CHAPTERS.forEach((c, i) => { if (unlocked(i)) cur = i; });
    const a = await ui.screen(`<button class="back" data-act="back">← タイトル</button><div class="wrap"><h2>STORY MODE <small>全12章</small></h2>${CHAPTERS.map((c, i) => `<div class="card" id="ch${i}"><b>第${i + 1}章　${c.title}</b><div class="small">${c.note}</div><div class="list">${c.missions.map((m, j) => { const ok = unlocked(i) && (j === 0 || done[c.missions[j - 1].id]); const b = this.save.data.best[m.id]; return `<button class="btn ${ok && !done[m.id] ? 'main' : ''}" data-act="${m.id}" ${ok ? '' : 'disabled'}>${m.id}　${m.title}<small>${done[m.id] ? '★ ' + (b ? b.rank : '') : ok ? 'NEW' : '未解放'}</small></button>`; }).join('')}</div></div>`).join('')}</div>`,
      { onReady: s => setTimeout(() => { const c = s.querySelector('#ch' + cur); if (c && cur) c.scrollIntoView({ block: 'start' }); }, 50) });
    this.alive(id); ui.close(); if (a === 'back') return this.toTitle();
    this.startMission(ALL_MISSIONS.find(m => m.id === a));
  }

  // ========== 練習 ==========
  async training(id) {
    const ui = this.ui; this.state = 'menu';
    const a = await ui.screen(`<button class="back" data-act="back">← タイトル</button><div class="wrap"><h2>TRAINING <small>練習と学び</small></h2><div class="list"><button class="btn main" data-act="ctrl">操作の練習<small>歩く・見る・調べる</small></button><button class="btn" data-act="rhythm">リズムの練習<small>はじめの曲・EASY</small></button><button class="btn" data-act="cal">判定タイミング調整<small>端末ごとのずれを直す</small></button><button class="btn" data-act="learn">救命を学びたい人へ<small>ゲームとは別の案内</small></button></div></div>`);
    this.alive(id); ui.close();
    if (a === 'back') return this.toTitle();
    if (a === 'rhythm') { this.save.data.settings.difficulty = 0; return this.freeSong(this.songs.find(s => s.id === 'first_call'), { tutorial: true }); }
    if (a === 'cal') { await this.calibrate(); this.alive(id); return this.training(id); }
    if (a === 'learn') { await this.learn(); this.alive(id); return this.training(id); }
    this.tutorial();
  }
  tutorial() {
    this.reset(); this.restart = () => this.tutorial();
    this.guard(async id => {
      const w = this.world, ui = this.ui, touch = isTouch(); this.state = 'play';
      await this.fade(id, true, '操作の練習', '東雲消防署の車庫'); this.time('day'); this.atStation(false); w.place('mizuno', -59.5, 0, -12, .3, 'stand', { mood: 'smile' }); this.hud(); this.player.walk(-57.5, -9, .25); await this.fade(id, false);
      ui.objective('水野先輩の説明を聞く');
      await this.say(id, [['mizuno', 'まずは体の動かし方。焦らなくていいよ。', 'smile'], ['mizuno', touch ? '左下を指でなぞると歩く。右側をなぞると見回せる。' : 'WASDか矢印で歩いて、マウスで見回す。Shiftで早歩き。']]);
      ui.objective('目印の場所まで歩いて調べる（0/3）'); let n = 0;
      await Promise.all([[[-66.8, 1.5, -17], '資器材の棚を調べる'], [[-62, 1.3, -20.4], '救急車の後ろを調べる'], [[-52.2, 1.2, -14.3], '事務室の扉を調べる']].map(([p, l]) => this.use(id, new THREE.Vector3(...p), l, { r: 2.2 }).then(() => { n++; ui.objective(`目印の場所まで歩いて調べる（${n}/3）`); ui.toast('確認しました'); })));
      await this.say(id, [['mizuno', 'いいね。仕事中はこうやって一つずつ確認する。'], ['mizuno', 'リズムの練習は、TRAININGの画面から。', 'smile']]);
      this.toTitle('training');
    });
  }
  async learn() {
    await this.ui.screen(`<button class="back" data-act="back">← もどる</button><div class="wrap"><h2>救命を学びたい人へ <small>LEARN</small></h2><div class="card"><p><b>このゲームは救命の教材ではありません。</b></p><p>画面の光や曲の速さ、手の動き、台詞はすべてゲームの演出です。胸骨圧迫の手順・速さ・深さ・医療判断は扱っていません。専門家の監修を受けた教育コンテンツも、まだ入っていません。</p></div><div class="card"><p>実際の救命処置は、最新のガイドラインに沿った公式の講習で学んでください。</p><p class="small">・お住まいの市区町村の消防署が開く「救命講習」<br>・日本赤十字社の「救急法」などの講習<br>・総務省消防庁の応急手当に関する公開情報</p><p>目の前で人が倒れたら、ためらわず <b style="color:var(--red);font-size:22px">119</b> へ。指令員が電話で案内してくれます。</p></div></div>`, { cls: 'solid' });
  }
  async calibrate() {
    const ui = this.ui, audio = this.audio, c = audio.ctx; audio.bgm(null);
    let taps = [], beats = [], running = false;
    const res = await ui.screen(`<button class="back" data-act="back">← もどる</button><div class="wrap" style="margin:auto"><h2>判定タイミング調整 <small>CALIBRATION</small></h2><p>「はじめる」を押すと音が鳴ります。5回目の音から、音に合わせて下の大きなボタン（またはスペースキー）を押してください。</p><div class="row"><button class="btn main" data-start>はじめる</button></div><button class="btn" data-tap style="height:130px;justify-content:center;font-size:24px">ここを押す</button><p class="score" data-out>${this.save.s.offset} ms</p><p class="small">＋は「押すのが遅れて記録される端末」向けの補正です。設定画面でも手で直せます。</p></div>`,
      { cls: 'solid center', onReady: s => {
        const out = s.querySelector('[data-out]');
        const tap = () => { if (!running) return; const t = c.currentTime - (c.outputLatency || 0); let best = 1e9; for (const b of beats.slice(4)) if (Math.abs(t - b) < Math.abs(best)) best = t - b; if (Math.abs(best) < .35) taps.push(best); audio.tone(300, .04, { vol: .06 }); out.textContent = `あと ${Math.max(0, 8 - taps.length)} 回`; if (taps.length >= 8) { running = false; const v = taps.slice().sort((a, b) => a - b), med = (v[3] + v[4]) / 2, ms = clamp(Math.round(med * 1000 / 5) * 5, -250, 300); this.save.set('offset', ms); this.save.data.calibrated = true; this.save.write(); out.textContent = `${ms} ms に設定しました`; } };
        s.querySelector('[data-tap]').addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
        const key = e => { if (!s.isConnected) return removeEventListener('keydown', key); if (e.code === 'Space') { e.preventDefault(); !e.repeat && tap(); } }; addEventListener('keydown', key);
        s.querySelector('[data-start]').onclick = e => { e.target.blur(); audio.init(); taps = []; beats = []; running = true; const t0 = c.currentTime + .5; for (let i = 0; i < 20; i++) { const t = t0 + i * .6; beats.push(t); audio.tone(i % 4 ? 880 : 1320, .06, { vol: .25, at: t, bus: 'music' }); } out.textContent = '音を聞いて…'; };
      } });
    ui.close();
  }

  // ========== 設定 ==========
  async settings() {
    const s = this.save.s, ui = this.ui;
    const range = (k, label, min, max, step) => `<label class="opt"><span>${label} <span data-v="${k}" class="small">${s[k]}</span></span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}"></label>`;
    const check = (k, label) => `<label class="opt"><span>${label}</span><input type="checkbox" data-k="${k}" ${s[k] ? 'checked' : ''}></label>`;
    const sel = (k, label, list) => `<label class="opt"><span>${label}</span><select data-k="${k}">${list.map(([v, t]) => `<option value="${v}" ${String(s[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
    for (; ;) {
      const a = await ui.screen(`<button class="back" data-act="back">← もどる</button><div class="wrap"><h2>設定 <small>SETTINGS</small></h2><div class="card"><b>ゲーム</b>${sel('difficulty', '難易度', DIFF.map((d, i) => [i, d]))}${range('noteSpeed', 'ノーツの速さ', .7, 1.6, .1)}${range('offset', '判定タイミング(ms)', -250, 300, 5)}<div class="row"><button class="btn" data-act="cal">タップで自動調整</button></div></div>
<div class="card"><b>音</b>${range('music', '音楽', 0, 1, .05)}${range('sfx', '効果音・サイレン', 0, 1, .05)}${range('amb', '環境音', 0, 1, .05)}${range('voice', '声', 0, 1, .05)}${check('speech', '台詞の読み上げ（端末の音声）')}${check('subtitles', '字幕')}</div>
<div class="card"><b>見え方・操作</b>${check('colorblind', '色覚サポート（配色と形を変える）')}${check('flashReduce', '点滅・光の演出をひかえる')}${range('shake', 'カメラの揺れ', 0, 1, .1)}${check('motionBlur', '動きのぶれ')}${range('sens', '視点の感度', .4, 2, .1)}${sel('quality', '画質', [['auto', '自動'], ['high', '高'], ['mid', '中'], ['low', '低']])}</div>
<div class="row"><button class="btn" data-act="wipe">記録をすべて消す</button></div></div>`, { cls: 'solid', onReady: sc => sc.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; const v = e.target.type === 'checkbox' ? e.target.checked : k === 'quality' ? e.target.value : +e.target.value; this.save.set(k, v); const o = sc.querySelector(`[data-v="${k}"]`); if (o) o.textContent = v; this.audio.applyVolumes(); if (k === 'quality') this.onQuality(); }) });
      ui.close();
      if (a === 'cal') { await this.calibrate(); continue; }
      if (a === 'wipe') { const c = await ui.screen(`<div class="wrap"><h2>記録を消しますか</h2><p>物語の進み具合、スコア、設定がすべて消えます。元には戻せません。</p><div class="row"><button class="btn" data-act="no">やめる</button><button class="btn main" data-act="yes">消す</button></div></div>`, { cls: 'solid center' }); ui.close(); if (c === 'yes') { this.save.reset(); this.audio.applyVolumes(); } continue; }
      return;
    }
  }

  // ========== 自由探索 ==========
  free(time = 'evening') {
    this.reset(); this.restart = () => this.free(time);
    this.guard(async id => {
      const w = this.world, ui = this.ui; this.state = 'play'; this.freeTime = time; this.isFree = true;
      await this.fade(id, true, 'FREE MODE', `${TIMES[time].label}の東雲市`); this.time(time); this.atStation(true);
      w.place('todo', 43.4, 0, 20.4, 1.7); w.place('nurse', 46.5, 0, 17.4, -2.4); w.place('gran', -21, 0, -15.5, .5); w.place('yui', 13, 0, 7.4, -2.6); w.place('taka', 19.8, 0, 9.4, Math.PI);
      this.hud(); this.player.walk(-56, -8, .5); this.audio.bgm('bgm_city'); await this.fade(id, false);
      ui.objective('東雲市を自由に歩く'); ui.toast('署・街・病院をめぐれます。☰で時間帯を変えられます', 5000);
      const talk = { kuroda: ['点検は終わったのか。……冗談だ、ゆっくり歩いてこい。'], mizuno: ['街の道を覚えるのも仕事のうち。', '病院の入口は東の方だよ。'], arai: ['自販機、署の近くは種類が少ないんすよ。'], shiraishi: ['今は静かです。こういう時間、好きなんです。'], todo: ['病院の中も見ていくといい。'], nurse: ['救急外来の前では、静かにお願いしますね。'], gran: ['いいお天気ねえ。……どんな天気でも言うのよ。'], yui: ['救急隊の人だ。いつもお疲れさまです。'], taka: ['商店街も、よろしく頼むよ。'] };
      for (const k of Object.keys(talk)) this.inter.add({ at: () => w.people[k].B.head.getWorldPosition(new THREE.Vector3()), label: `${LOOKS[k].name.split(' ')[0]}と話す`, r: 2.4, marker: false, onUse: () => { this.dialog.say([[k, pick(talk[k]), 'smile']]); } });
      const note = (p, label, text) => this.inter.add({ at: new THREE.Vector3(...p), label, r: 2, onUse: () => ui.toast(text, 4200) });
      note([-67, 1.6, -17], '資器材の棚', 'ヘルメットと収納箱。ゲーム用の架空の装備です。'); note([-47.5, 1.8, -18.7], '管内図', '東雲市の管内図。署は西、総合病院は東にあります。'); note([-20, 1.1, -10.6], '公園の看板', '東雲中央公園。春は桜が有名、という設定です。'); note([31.9, 1.4, 9.4], '自販機', '温かい缶コーヒーを眺めた。'); note([-30, 1.6, 21.4], '掲示板', 'ごみ出しの曜日のお知らせ。'); note([21, 1.3, -52.3], 'たんすの上の写真', '家族の写真と花。');
      const ambIt = this.inter.add({ at: () => w.ambPoint(0, 1.5, -3.0), label: '救急車に乗る', r: 2.8, angle: .4, onUse: () => { this.inter.enabled = false; this.board(null); this.ui.seats([...SEATS, '降りる'], i => { if (i < 3) return this.seat(i); this.unboard(); this.player.walk(-62, -21.4, Math.PI); w.amb.open = 1; w.doorOpen = 1; this.inter.enabled = true; }); } });
    });
  }

  // ========== タイトル ==========
  backdrop(kind = 'title') {
    const w = this.world; this.backKind = kind; w.hideAll(); this.arms.show('none');
    if (kind === 'title') { this.time('evening'); this.atStation(false); w.park([-62, -11.5, 0]); w.amb.open = 0; w.doorOpen = 0; w.amb.lightsOn = true; w.place('mizuno', -60.4, 0, -8.4, -.35, 'stand'); w.place('haru', -59.5, 0, -8.8, -.6, 'stand'); }
    else { this.time('night'); this.atStation(false); w.amb.open = 1; w.doorOpen = 1; w.amb.lightsOn = false; }
  }
  toTitle(then) {
    this.reset(); this.state = 'title';
    this.guard(async id => {
      this.backdrop('title'); this.audio.bgm('bgm_title'); this.ui.fade(false);
      if (then === 'story') return this.storyList(id);
      if (then === 'training') return this.training(id);
      const done = Object.keys(this.save.data.story.done).length;
      const a = await this.ui.screen(`<div class="wrap" style="margin:auto 0">${logo()}<div class="list"><button class="btn main" data-act="story">STORY MODE<small>物語を進める ${done}/24</small></button><button class="btn" data-act="rhythm">RHYTHM MODE<small>曲を選んで遊ぶ</small></button><button class="btn" data-act="emergency">EMERGENCY MODE<small>ランダムな出動</small></button><button class="btn" data-act="training">TRAINING MODE<small>操作の練習と学び</small></button><button class="btn" data-act="free">FREE MODE<small>署・街・病院を歩く</small></button><button class="btn" data-act="settings">設定<small>音・判定・見え方</small></button></div><p class="small">架空の街の物語とゲーム演出です。医療の教材・医療機器ではありません。</p></div>`, { cls: 'title' });
      this.alive(id); this.ui.close();
      if (a === 'story') return this.storyList(id);
      if (a === 'rhythm') return this.songSelect(id);
      if (a === 'emergency') return this.emergency();
      if (a === 'training') return this.training(id);
      if (a === 'settings') { await this.settings(); this.alive(id); return this.toTitle(); }
      const t = await this.ui.screen(`<button class="back" data-act="back">← タイトル</button><div class="wrap" style="margin:auto 0"><h2>FREE MODE <small>時間帯</small></h2><div class="list">${Object.entries(TIMES).map(([k, v]) => `<button class="btn" data-act="${k}">${v.label}</button>`).join('')}</div></div>`);
      this.alive(id); this.ui.close(); if (t === 'back') return this.toTitle(); this.free(t);
    });
  }
  async pauseMenu() {
    if (this.state === 'title' || this.state === 'menu' || this.paused || this.ui.current) return;
    const inRhythm = this.state === 'rhythm'; this.paused = true; this.dialog.paused = true;
    if (inRhythm) this.rhythm.pause(); else this.player.release();
    const prevMode = this.player.mode; const id = this.runId; const wasRestart = this.restart;
    for (; ;) {
      const a = await this.ui.screen(`<div class="wrap"><h2>一時停止 <small>PAUSE</small></h2><div class="list"><button class="btn main" data-act="resume">続ける</button>${wasRestart ? '<button class="btn" data-act="restart">このモードを最初から</button>' : ''}${this.isFree ? '<button class="btn" data-act="time">時間帯を変える</button>' : ''}${inRhythm ? '' : '<button class="btn" data-act="settings">設定</button>'}<button class="btn" data-act="title">タイトルへ戻る</button></div></div>`, { cls: 'dim center' });
      if (id !== this.runId) return;
      this.ui.close();
      if (a === 'settings') { await this.settings(); continue; }
      this.paused = false; this.dialog.paused = false;
      if (a === 'title') { if (inRhythm) await this.audio.ctx.resume(); return this.toTitle(); }
      if (a === 'restart') { if (inRhythm) await this.audio.ctx.resume(); this.reset(); return wasRestart(); }
      if (a === 'time') { const k = Object.keys(TIMES); return this.free(k[(k.indexOf(this.freeTime) + 1) % k.length]); }
      if (inRhythm) await this.rhythm.resume(); return;
    }
  }
}
