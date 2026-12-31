// 競技用装備の一覧(すべて架空)。数値はこのゲームだけの値で、実物の仕組みや性能ではない。
export const CATS = [
  { id: 'handgun', en: 'HANDGUN', jp: 'ハンドガン' },
  { id: 'ar', en: 'ASSAULT RIFLE', jp: 'アサルト' },
  { id: 'smg', en: 'SUBMACHINE GUN', jp: 'サブマシン' },
  { id: 'shotgun', en: 'SHOTGUN', jp: 'ショットガン' },
  { id: 'grenade', en: 'GRENADE', jp: 'グレネード' },
  { id: 'sniper', en: 'SNIPER RIFLE', jp: 'スナイパー' },
  { id: 'knife', en: 'KNIFE', jp: 'ナイフ' },
];
export const RARITY = {
  common: { name: 'COMMON', css: '#aeb4bc', hex: 0xaeb4bc },
  rare: { name: 'RARE', css: '#4f9bff', hex: 0x3f86f0 },
  epic: { name: 'EPIC', css: '#b06cff', hex: 0x9a52f0 },
  legendary: { name: 'LEGENDARY', css: '#f0b53a', hex: 0xf0a820 },
};
const P = 'primary', S = 'secondary';
// kind: shot=弾を飛ばす / throw=塗料の缶を投げる / swing=ゴム製の刃でタッチ
export const ITEMS = {
  pistol: { cat: 'handgun', name: 'KESTREL P1', jp: 'ケストレル', rarity: 'rare', slots: [S], desc: '斜めの放熱口と光る窓がある小型の競技マーカー。握りの底板がアクセント色。', kind: 'shot', ammo: 14, rate: 0.2, auto: false, pellets: 1, spread: 0.006, speed: 55, drop: 3.4, life: 1.0, recharge: 1.0, kick: 1.0, sound: 'pistol', aim: 56 },
  rifle: { cat: 'ar', name: 'VANGUARD R4', jp: 'ヴァンガード', rarity: 'epic', slots: [P], desc: '長い通気ハンドガードと骨組みの肩当て、湾曲したエネルギーセル。扱いやすい万能型。', kind: 'shot', ammo: 30, rate: 0.13, auto: true, pellets: 1, spread: 0.005, speed: 62, drop: 3.0, life: 1.3, recharge: 1.6, kick: 0.8, sound: 'rifle', aim: 46 },
  smg: { cat: 'smg', name: 'HORNET M2', jp: 'ホーネット', rarity: 'rare', slots: [P], desc: '丸い円盤セルと持ち手、細いワイヤーの肩当て。連射が速い代わりに散りやすい。', kind: 'shot', ammo: 42, rate: 0.085, auto: true, pellets: 1, spread: 0.016, speed: 52, drop: 3.6, life: 0.9, recharge: 1.5, kick: 0.55, sound: 'smg', aim: 52 },
  classic: { cat: 'smg', name: 'FIELD MARKER', jp: 'フィールドマーカー', rarity: 'common', slots: [P], desc: '施設の標準レンタル品。透明な球ホッパーに色とりどりの弾が見える。', kind: 'shot', ammo: 40, rate: 0.15, auto: true, pellets: 1, spread: 0.005, speed: 58, drop: 3.2, life: 1.2, recharge: 1.3, kick: 0.8, sound: 'classic', aim: 50 },
  shotgun: { cat: 'shotgun', name: 'TIDEBREAKER S8', jp: 'タイドブレイカー', rarity: 'epic', slots: [P], desc: '上下2本の太い筒と、波形の溝が入った木目の握り。近い相手に広く飛ぶ。', kind: 'shot', ammo: 6, rate: 0.85, auto: false, pellets: 8, spread: 0.04, speed: 50, drop: 4.0, life: 0.55, recharge: 1.9, kick: 2.2, sound: 'shotgun', aim: 56 },
  compact: { cat: 'shotgun', name: 'BULLDOG S2', jp: 'ブルドッグ（コンパクト）', rarity: 'rare', slots: [P, S], desc: '横並びの太い筒先が開いた短い型。サブにも持てる。とても近くで強い。', kind: 'shot', ammo: 3, rate: 0.6, auto: false, pellets: 10, spread: 0.075, speed: 46, drop: 4.5, life: 0.36, recharge: 1.6, kick: 2.6, sound: 'compact', aim: 60 },
  grenade: { cat: 'grenade', name: 'BLOOM CANISTER', jp: 'ブルーム缶', rarity: 'common', slots: [S], desc: '投げると少し後に色の霧がふわっと広がる競技用の缶。霧に触れた相手はHIT。', kind: 'throw', ammo: 2, rate: 1.0, auto: false, radius: 2.8, fuse: 1.4, recharge: 0, kick: 0, sound: 'throw' },
  sniper: { cat: 'sniper', name: 'LONGWATCH L1', jp: 'ロングウォッチ', rarity: 'legendary', slots: [P], desc: '溝を刻んだ長い筒と大きな覗きレンズ、親指穴の肩当て。拡大して遠くを狙える。', kind: 'shot', ammo: 5, rate: 1.25, auto: false, pellets: 1, spread: 0.0012, speed: 90, drop: 1.6, life: 1.6, recharge: 2.0, kick: 2.4, zoom: 24, sound: 'sniper' },
  knife: { cat: 'knife', name: 'EMBER TRAINER', jp: 'エンバー（ゴム製）', rarity: 'common', slots: [S], desc: '先の丸いゴム製の練習用ナイフ。すぐ近くの相手にタッチするとHIT。', kind: 'swing', ammo: 0, rate: 0.6, auto: false, range: 2.1, recharge: 0, kick: 0, sound: 'swing' },
};
export const ITEM_IDS = Object.keys(ITEMS);
export const COLORS = [
  ['gunmetal', 'ガンメタル', '#454b53'], ['black', '黒', '#1b1c1f'], ['sand', '砂色', '#a9926a'], ['olive', 'オリーブ', '#5c6340'], ['white', '雪白', '#d7dbde'],
  ['crimson', '紅', '#97302f'], ['cobalt', '藍', '#27509c'], ['violet', '藤', '#63429a'], ['teal', '青緑', '#1f7374'], ['gold', '金', '#b98f2e'],
];
export const ACCENTS = [['orange', '橙', '#ff7a2a'], ['cyan', '水色', '#35d8ff'], ['lime', '黄緑', '#a6e83a'], ['pink', '桃', '#ff5ca8'], ['yellow', '黄', '#ffd23a'], ['white', '白', '#eef4ff']];
export const FINISHES = { matte: 'つや消し', satin: '半つや', gloss: '光沢', metal: '金属', chrome: '鏡面' };
export const PATTERNS = { none: '無地', slash: '斜め帯', digital: 'デジタル', hex: '六角', wave: '波', sakura: '桜' };
export const ACCESSORIES = { charm: 'チャーム', emblem: 'エンブレム', topper: '上の飾り', wrap: '握りのテープ' };
export const EFFECTS = { none: 'なし', glow: '光る線', spark: 'きらめき', prism: '虹の反射' };

const L = (color, accent, finish, pattern = 'none', acc = {}, fx = 'none') => ({ color, accent, finish, pattern, acc, fx });
export const DEFAULT_LOOKS = {
  pistol: L('gunmetal', 'orange', 'satin'), rifle: L('gunmetal', 'cyan', 'matte'), smg: L('black', 'yellow', 'satin', 'none'), classic: L('gunmetal', 'orange', 'satin'),
  shotgun: L('black', 'orange', 'metal'), compact: L('gunmetal', 'yellow', 'metal'), grenade: L('olive', 'pink', 'satin'), sniper: L('white', 'cyan', 'gloss'), knife: L('black', 'orange', 'matte'),
};
export const cloneLook = l => ({ ...l, acc: { ...(l.acc || {}) } });
export const defaultLoadout = () => ({ primary: 'rifle', secondary: 'pistol', looks: Object.fromEntries(ITEM_IDS.map(k => [k, cloneLook(DEFAULT_LOOKS[k])])) });

// 保存データが古い・壊れていても使えるようにそろえる
export function normalizeLoadout(src) {
  const d = defaultLoadout(); if (!src || typeof src !== 'object') return d;
  const ok = (id, slot) => ITEMS[id] && ITEMS[id].slots.includes(slot);
  if (ok(src.primary, P)) d.primary = src.primary;
  if (ok(src.secondary, S)) d.secondary = src.secondary;
  if (d.primary === d.secondary) d.secondary = 'pistol';
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  for (const id of ITEM_IDS) {
    const s = src.looks?.[id]; if (!s) continue; const t = d.looks[id];
    if (COLORS.some(c => c[0] === s.color)) t.color = s.color;
    if (ACCENTS.some(c => c[0] === s.accent)) t.accent = s.accent;
    if (has(FINISHES, s.finish)) t.finish = s.finish;
    if (has(PATTERNS, s.pattern)) t.pattern = s.pattern;
    if (has(EFFECTS, s.fx)) t.fx = s.fx;
    for (const a of Object.keys(ACCESSORIES)) t.acc[a] = !!s.acc?.[a];
  }
  return d;
}
