/* ===== データ：出走馬・レース種別・保存 ===== */
/* 馬を増やすときは HORSES に1件足すだけでよい（出走は12頭を選ぶ） */
export const STAT_KEYS = ['spd', 'acc', 'sta', 'trn', 'con', 'lck'];
export const STAT_LABEL = { spd: 'SPEED', acc: 'ACCEL', sta: 'STAMINA', trn: 'TURNING', con: 'CONSIST', lck: 'LUCK' };
export const STYLES = {
  nige: '逃げ', senko: '先行', sashi: '差し', oikomi: '追い込み',
  mood: '気分屋', late: '終盤特化', unstable: '不安定',
};
/* shape: s=全体の大きさ w=胴の太さ len=胴の長さ head=頭の大きさ leg=脚の長さ neck=首の高さ mane=たてがみ */
export const HORSES = [
  { id: 'king', name: 'KING RUNNER', style: 'senko', stats: [87, 74, 76, 75, 90, 45],
    bio: '王道の競走馬。どんな展開でも崩れない優等生。', quirk: '胸を張って一礼する',
    coat: 0xa9603a, mane: [0x8a4a24, 0x56301a], muzzle: 0xf7d9ab, hoof: 0x4a2a1c,
    shape: { s: 1, w: 1, len: 1, head: 1, leg: 1, neck: 0 }, gait: { freq: 1, bounce: 1, swing: 1 } },
  { id: 'potato', name: 'POTATO', style: 'sashi', stats: [79, 60, 97, 64, 82, 50],
    bio: 'ずんぐりむっくり。どれだけ走っても土の香りのまま粘る。', quirk: 'その場でごろりと体を揺する',
    coat: 0xc9a060, mane: [0x8c6a3a, 0x70532c], muzzle: 0xeed9a8, hoof: 0x5a4028, lumpy: 0.07,
    shape: { s: 1, w: 1.17, len: 1.06, head: .93, leg: .78, neck: -.12, mane: .6 }, gait: { freq: 1.08, bounce: 1.3, swing: .85, roll: .13 } },
  { id: 'prince', name: 'PRINCE', style: 'mood', stats: [91, 76, 69, 79, 46, 60],
    bio: '美しい白馬。ご機嫌なら誰も追いつけない。ご機嫌なら。', quirk: '前髪をふぁさっと払う',
    coat: 0xf4f1ec, mane: [0xf7e7b4, 0xd9c2ee], muzzle: 0xffe1d6, hoof: 0xb89a62,
    shape: { s: 1.02, w: .9, len: 1, head: .96, leg: 1.14, neck: .1, mane: 1.2 }, gait: { freq: .96, bounce: 1.15, swing: 1.05, prance: .5 } },
  { id: 'chaos', name: 'CHAOS', style: 'unstable', stats: [85, 90, 66, 58, 24, 96],
    bio: '本人にも次の一歩が分からない。突然の加速に注意。', quirk: '急にくるっと回る',
    coat: 0x7a5aa8, mane: [0xff5f8f, 0x35d0c0, 0xffd23f], muzzle: 0xf4d8ee, hoof: 0x3a2a55, oddEyes: true,
    shape: { s: .98, w: .98, len: .98, head: 1.04, leg: 1.02, neck: 0, mane: 1.25 }, gait: { freq: 1.18, bounce: 1.2, swing: 1.2, wobble: .16 } },
  { id: 'shorty', name: 'SHORTY', style: 'nige', stats: [72, 90, 66, 98, 74, 55],
    bio: '脚は短いが回転は誰より速い。コーナーの名人。', quirk: '背伸びをする',
    coat: 0xd98a4a, mane: [0xa4552a, 0x7c3c1e], muzzle: 0xffe2bd, hoof: 0x4a2a1c,
    shape: { s: .86, w: 1.04, len: .9, head: 1.04, leg: .5, neck: -.06 }, gait: { freq: 1.75, bounce: .7, swing: 1.15 } },
  { id: 'tall', name: 'TALL GUY', style: 'senko', stats: [95, 55, 74, 45, 72, 48],
    bio: '見上げる背丈と大きな歩幅。曲がるのだけは苦手。', quirk: '遠くをじっと眺める',
    coat: 0x8f7a63, mane: [0x4d3d30, 0x35291f], muzzle: 0xe8d3b4, hoof: 0x2e2018,
    shape: { s: 1.02, w: .84, len: .94, head: .86, leg: 2.05, neck: .62 }, gait: { freq: .66, bounce: 1.1, swing: 1.05, sway: .07 } },
  { id: 'golden', name: 'GOLDEN BOY', style: 'sashi', stats: [83, 72, 68, 70, 50, 70],
    bio: '黄金の馬体。まぶしいほど速い日と、ただまぶしい日がある。', quirk: 'ポーズを決めて光る',
    coat: 0xf2b829, mane: [0xfff1a8, 0xd99a12], muzzle: 0xffefc0, hoof: 0x8a5a10, metal: true,
    shape: { s: 1.03, w: .97, len: 1.02, head: .98, leg: 1.1, neck: .06, mane: 1.1 }, gait: { freq: 1, bounce: 1, swing: 1.05 } },
  { id: 'sleepy', name: 'SLEEPY', style: 'oikomi', stats: [81, 52, 92, 68, 66, 52],
    bio: 'いつも眠い。目が覚めるのは、だいたい最後の直線。', quirk: 'こっくり舟をこぐ',
    coat: 0x8fa0bd, mane: [0x60719a, 0x4a5a80], muzzle: 0xe3e6f2, hoof: 0x333c58, sleepy: true,
    shape: { s: 1, w: 1.08, len: 1.02, head: 1.04, leg: .92, neck: -.16 }, gait: { freq: .84, bounce: .8, swing: .9, nod: .2 } },
  { id: 'floof', name: 'FLOOF', style: 'mood', stats: [89, 70, 80, 70, 40, 80],
    bio: '巨大なふわふわが風を受ける。走るかどうかは風しだい。', quirk: '毛をぶるぶる震わせる',
    coat: 0xf0c9a4, mane: [0xfff6ea, 0xffd9e2], muzzle: 0xfff0e0, hoof: 0x8a6048, floof: true,
    shape: { s: .98, w: 1.04, len: .98, head: .98, leg: .86, neck: 0 }, gait: { freq: 1, bounce: 1.25, swing: 1, ears: 1.6 } },
  { id: 'meatball', name: 'MEATBALL', style: 'unstable', stats: [89, 68, 88, 74, 56, 68],
    bio: '走るというより弾む。まんまるの重戦車。', quirk: 'ぽよんと跳ねる',
    coat: 0x8a4432, mane: [0x5a2418, 0x3f170f], muzzle: 0xf0c4a0, hoof: 0x2e120c,
    shape: { s: .98, w: 1.3, len: .8, head: 1.06, leg: .66, neck: -.1, mane: .7 }, gait: { freq: 1.15, bounce: 2.3, swing: .8, squash: .12 } },
  { id: 'spotty', name: 'SPOTTY', style: 'unstable', stats: [89, 77, 72, 74, 34, 78],
    bio: '白地にぶち模様。当たりの日と外れの日の差がすごい。', quirk: '耳を交互にぱたぱた',
    coat: 0xf3e9dc, mane: [0x6b3c24, 0x2f2019], muzzle: 0xf9d8c4, hoof: 0x3b2418, spots: 0x6a3a22,
    shape: { s: .99, w: 1, len: 1, head: 1, leg: 1.04, neck: .02 }, gait: { freq: 1.06, bounce: 1.1, swing: 1.1 } },
  { id: 'boss', name: 'FINAL BOSS', style: 'late', stats: [90, 80, 74, 60, 70, 40],
    bio: '黒い馬体に紅のたてがみ。最後の直線で本当の力を出す。', quirk: '鼻息で土ぼこりを上げる',
    coat: 0x2b2630, mane: [0xc8243c, 0x7a0f24], muzzle: 0x8a7078, hoof: 0x14101a, boss: true,
    shape: { s: 1.14, w: 1.08, len: 1.06, head: .97, leg: 1.12, neck: .14, mane: 1.35 }, gait: { freq: .88, bounce: 1.1, swing: 1.1 } },
];
for (const h of HORSES) { const s = {}; STAT_KEYS.forEach((k, i) => s[k] = h.stats[i]); h.stats = s; }
export const horseById = id => HORSES.find(h => h.id === id);

/* 馬番ごとの枠の色（帽子とゼッケン） */
export const GATE_COLORS = [0xffffff, 0x222428, 0xe5383b, 0x2f6fe4, 0xf2c419, 0x2a9d5c, 0xf08030, 0xf07ab0, 0x8b5cf6, 0x35c2d6, 0x8d6e53, 0x9ccc3c];
export const css = c => '#' + c.toString(16).padStart(6, '0');
export const inkOn = c => (((c >> 16) * .3 + ((c >> 8) & 255) * .59 + (c & 255) * .11) > 140 ? '#1b1d22' : '#fff');

export const SURFACES = {
  grass: { key: 'grass', name: '芝', title: 'GRASS RACE', desc: '基本の芝レース', course: 'turf', speed: 1, drain: 1, grip: 1 },
  dirt: { key: 'dirt', name: 'ダート', title: 'DIRT RACE', desc: '砂ぼこりの力くらべ', course: 'dirt', speed: .95, drain: 1.07, grip: .92 },
  night: { key: 'night', name: 'ナイター', title: 'NIGHT RACE', desc: '照明と光る観客席', course: 'turf', speed: 1.005, drain: .98, grip: 1 },
  snow: { key: 'snow', name: '雪', title: 'SNOW RACE', desc: '雪を蹴って走る', course: 'turf', speed: .9, drain: 1.12, grip: .72 },
};
export const DISTANCES = {
  short: { key: 'short', name: '短距離', en: 'SHORT', m: 360, drain: .76 },
  middle: { key: 'middle', name: '中距離', en: 'MIDDLE', m: 660, drain: 1 },
  long: { key: 'long', name: '長距離', en: 'LONG', m: 1050, drain: 1.2 },
};
const CUP = { grass: '若草', dirt: '赤土', night: '星あかり', snow: '粉雪' };
export const raceName = (s, d) => `${CUP[s]}${{ short: 'スプリント', middle: 'ステークス', long: '大賞典' }[d]}`;
export const CONDITIONS = [['絶好調', 1.012], ['好調', 1.004], ['普通', .995], ['不調', 0]];
export const conditionLabel = f => CONDITIONS.find(c => f >= c[1])[0];

/* ===== ScoreManager：ポイント・戦績・設定を端末に保存 ===== */
export const Store = {
  key: 'hrc_save_v1', data: null,
  fresh() {
    return { points: 1000, history: [], horses: {}, best: {},
      set: { bgm: .5, se: .75, voice: .9, speak: true, subs: true, events: 1, quality: 'auto', shake: true, myView: true } };
  },
  load() {
    this.data = this.fresh();
    try {
      const v = JSON.parse(localStorage.getItem(this.key) || 'null');
      if (v) { Object.assign(this.data, v); this.data.set = Object.assign(this.fresh().set, v.set || {}); }
    } catch {}
    return this.data;
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch {} },
  reset() { const set = this.data.set; this.data = this.fresh(); this.data.set = set; this.save(); },
  horse(id) { return this.data.horses[id] || (this.data.horses[id] = { runs: 0, wins: 0, best: 0, log: [] }); },
  /* レース結果を記録して、新記録なら true */
  record(res) {
    const d = this.data, key = res.surface + '_' + res.distance, win = res.order[0];
    const isRecord = !d.best[key] || win.time < d.best[key].time;
    if (isRecord) d.best[key] = { time: win.time, id: win.id };
    res.order.forEach((r, i) => {
      const h = this.horse(r.id), rank = i + 1;
      h.runs++; if (rank === 1) h.wins++; if (!h.best || rank < h.best) h.best = rank;
      h.log.unshift(rank); h.log.length = Math.min(h.log.length, 10);
    });
    d.history.unshift({ at: Date.now(), name: res.name, surface: res.surface, distance: res.distance, mode: res.mode,
      order: res.order.map(r => [r.id, +r.time.toFixed(2), r.no]), player: res.player || null, gain: res.gain || 0 });
    d.history.length = Math.min(d.history.length, 40);
    this.save();
    return isRecord;
  },
};
