// ゲームの数値はすべてここ。ステージのBB弾の数は count を変えれば変わる。
export const TOOLS = [
  { id: 0, name: '素手', en: 'HAND', price: 0, cap: 1, mode: 'tap', cd: 0.45, reach: 2.3, radius: 0.11, desc: '1個ずつ、指でつまむ。' },
  { id: 1, name: '小型スコップ', en: 'SCOOP', price: 5, cap: 10, mode: 'tap', cd: 0.65, reach: 2.4, radius: 0.3, desc: '狙った場所をひとすくい。' },
  { id: 2, name: 'ちりとりセット', en: 'DUSTPAN', price: 60, cap: 30, mode: 'tap', cd: 0.78, reach: 2.5, radius: 0.55, desc: 'ほうきで寄せて、まとめて取る。' },
  { id: 3, name: '大型ほうき', en: 'BIG BROOM', price: 250, cap: 100, mode: 'hold', cd: 0.6, width: 1.7, depth: 2.0, per: 45, desc: '長押しで掃き続ける。幅の広いひと振り。' },
  { id: 4, name: '手持ち掃除機', en: 'HAND VACUUM', price: 900, cap: 300, mode: 'hold', range: 2.0, angle: 0.46, rate: 75, desc: '長押しで吸う。歩きながら使える。' },
  { id: 5, name: '業務用掃除機', en: 'SHOP VACUUM', price: 2800, cap: 1000, mode: 'hold', range: 3.0, angle: 0.6, rate: 280, desc: '太いホースで一気に吸い込む。' },
  { id: 6, name: '大型床面清掃機', en: 'FLOOR SWEEPER', price: 12000, cap: 5000, mode: 'hold', width: 2.2, depth: 1.9, rate: 1600, desc: '回転ブラシで通った場所を丸ごと回収。' },
  { id: 7, name: '超大型回収マシン', en: 'MEGA COLLECTOR', price: 35000, cap: 10000, mode: 'hold', width: 4.4, depth: 2.7, rate: 4500, desc: '巨大な吸込口。床が一気にきれいになる。' }
];

export const UPGRADES = [
  { id: 'cap', name: '回収容量アップ', unit: '容量', per: 0.25, max: 5, prices: [40, 160, 600, 2200, 8000] },
  { id: 'speed', name: '移動速度アップ', unit: '移動', per: 0.09, max: 5, prices: [50, 200, 800, 2500, 7000] },
  { id: 'rate', name: '回収速度アップ', unit: '速度', per: 0.15, max: 5, prices: [60, 250, 900, 3000, 9000] },
  { id: 'range', name: '吸引範囲アップ', unit: '範囲', per: 0.12, max: 5, prices: [60, 250, 900, 3000, 9000] }
];

export const CARTS = [
  { add: 0, price: 0, name: 'なし' },
  { add: 100, price: 300, name: '小型回収カート' },
  { add: 800, price: 2500, name: '大型回収カート' },
  { add: 4000, price: 14000, name: 'コンテナカート' }
];

export const ENH_MAX = 3;
export const enhPrice = (tool, lv) => Math.max(10, Math.round(TOOLS[tool].price * 0.45)) * (lv + 1) + (tool === 0 ? 10 * lv : 0);

export const STAGES = [
  { id: 0, name: 'SMALL WAREHOUSE', ja: '小規模倉庫', count: 12000, price: 1, bonus: 1000, seed: 1101 },
  { id: 1, name: 'MAIN WAREHOUSE', ja: '大型倉庫', count: 24000, price: 1.2, bonus: 4000, seed: 2202 },
  { id: 2, name: 'FACTORY', ja: '工場', count: 36000, price: 1.5, bonus: 10000, seed: 3303 },
  { id: 3, name: 'MEGA FACILITY', ja: '巨大施設', count: 60000, price: 2, bonus: 50000, seed: 4404 }
];

// 表示上の半径（m）。実寸の6mm弾は画面ではほぼ見えないため、標準は大きめ。
export const BB_SIZES = { big: 0.027, mid: 0.015, real: 0.0045 };
