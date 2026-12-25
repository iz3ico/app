/* ===== 実況：レースの出来事から日本語の一言を作る。同じ言い回しは続けない ===== */
import { EVENT_NAMES } from './25_sim.js';
const L = {
  start: ['ゲートが開いた！各馬いっせいにスタート！', 'スタートしました！{r}の始まりです！', 'ゲートオープン！12頭が飛び出した！'],
  early: ['先頭は{a}！すぐ後ろに{b}！', 'まずは{a}がハナを切ります！', '{a}が前へ！{b}が追走！', '先頭争いは{a}と{b}！'],
  mid: ['先頭は{a}！後方から{c}が接近！', '{a}がレースを引っぱる！2番手は{b}！', '隊列は落ち着いて、先頭は{a}。', '{b}が{a}をぴったりマーク！', '最後方は{z}。まだ慌てていません！', '{at}を回って先頭は{a}！'],
  lead: ['先頭が変わった！{a}だ！', '{a}が抜け出した！', 'ここで{a}がトップに立つ！', '{a}、かわして先頭！'],
  straight: ['さあ最後の直線！先頭は{a}！', '直線に向いた！{a}が逃げる、{b}が追う！', '勝負は直線へ！{a}か、{b}か！'],
  hundred: ['残り100メートル！ここで全馬が加速！', 'あと100！{a}か！{b}か！', '残り100メートル！声援が一段と大きい！'],
  winner: ['ゴール！！{a}が1着！！', '{a}だ！{a}が勝ちましたー！！', '決まった！勝ったのは{a}！'],
  photo: ['ほとんど同時！写真判定は…{a}！{d}は惜しくも2着！', '際どい！ハナの差で{a}！'],
  turbo: ['{e}にターボがかかった！！', 'なんだこの加速は！{e}！！', '{e}が急に別の馬のように！'],
  sleepy: ['{e}が動かない！{e}！！起きてください！', 'ああっと{e}、ここで居眠りか！？', '{e}の脚が止まった！眠いのか！'],
  chaos: ['{e}、様子がおかしい！大丈夫か！', 'カオスだ！{e}が何かやっている！', '{e}、その動きは何だ！'],
  comeback: ['{e}が来たあああ！！', '後ろから{e}！ものすごい脚！', '信じられない、{e}が追い上げてきた！'],
  dash: ['{e}の本気が出た！ファイナルダッシュ！', 'ついに{e}が目覚めた！'],
  roar: ['場内は大歓声！{a}が先頭でやってくる！', 'スタンドが揺れている！'],
  giant: ['{e}が大きくなった！？大きすぎる！！', 'なんと{e}が巨大化！まわりがはじき飛ばされる！'],
  rocket: ['{e}がロケットになった！飛んでいる！！', '競馬で空を飛んでいいのか{e}！！'],
  ufo: ['UFOだ！{e}がさらわれた！！', 'ああっと{e}、宇宙へ連れていかれる！'],
  banana: ['コースにバナナの皮！足もとに注意！', '誰だ、バナナをまいたのは！'],
  melon: ['前から巨大スイカが転がってきた！！', 'スイカです！大きなスイカです！逃げて！'],
  carrot: ['にんじんの雨だ！馬たちが大喜び！', '空からにんじん！全馬ごきげんです！'],
  moon: ['競馬場が月になりました！ぴょんぴょんです！', '重力がどこかへ行きました！'],
  tornado: ['竜巻発生！！馬が舞い上がる！', 'ぐるぐるです！竜巻がコースを横切る！'],
  moonwalk: ['{e}が後ろ向きで走っている！！', '{e}、なぜかムーンウォーク！'],
  balloon: ['{e}が風船でふわり！どこへ行く！', '{e}、浮いています！浮いていますよ！'],
  jockey: ['{e}の騎手が飛んだー！！', '騎手が空へ！{e}は気にしていない！'],
  you: ['あなたの{y}は現在{n}番手！', '{y}、{n}番手につけています！'],
  result: ['確定しました。優勝は{a}！おめでとう！', '{a}の勝利で幕を閉じました！'],
};

export class Commentator {
  constructor(say) { this.say = say; this.last = {}; this.lastText = ''; this.next = 0; this.done = {}; this.t = 0; this.hold = 0; }
  reset() { this.done = {}; this.next = 2.6; this.t = 0; this.hold = 0; }
  line(key, v = {}, pri = 1) {
    if (pri < 2 && this.t < this.hold) return;
    const list = L[key]; let i = Math.random() * list.length | 0;
    if (list.length > 1 && i === this.last[key]) i = (i + 1) % list.length;
    this.last[key] = i;
    const text = list[i].replace(/\{(\w)\}|\{(at|r)\}/g, (_, a, b) => v[a || b] ?? '');
    if (text === this.lastText) return;
    this.lastText = text; this.hold = this.t + (pri >= 2 ? 2 : 1.6); this.next = this.t + 3.8;
    this.say(text, pri >= 2);
  }
  names(sim) {
    const o = sim.order;
    return { a: o[0].h.name, b: o[1].h.name, c: o[2 + (Math.random() * 4 | 0)].h.name, z: o[o.length - 1].h.name, r: sim.name };
  }
  update(dt, sim, events, section) {
    this.t += dt;
    const v = this.names(sim), lead = sim.order[0], rem = sim.D - lead.p;
    for (const ev of events) {
      if (ev.type === 'winner') this.line('winner', { a: ev.horse.h.name }, 3);
      else if (ev.type === 'photo') this.line('photo', { a: ev.horse.h.name, d: ev.second.h.name }, 3);
      else if (ev.type === 'lead') { if (!sim.firstTime && this.t > 4) this.line('lead', v); }
      else if (L[ev.type] && EVENT_NAMES[ev.type]) this.line(ev.type, { ...v, e: ev.horse.h.name }, 2);
    }
    if (sim.firstTime) return;
    if (!this.done.straight && rem < Math.max(135, sim.D * .24)) { this.done.straight = true; this.line('straight', v, 2); }
    if (!this.done.hundred && rem < 100) { this.done.hundred = true; this.line('hundred', v, 2); }
    if (this.t >= this.next) {
      const me = sim.horses.find(e => e.player);
      if (me && Math.random() < .28) this.line('you', { y: me.h.name, n: me.rank });
      else this.line(lead.p < sim.D * .3 ? 'early' : 'mid', { ...v, at: section });
    }
  }
}
