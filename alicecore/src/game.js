/* 物語・住人・収集・小さな怪異・結末 */
import { THREE, V, TAU, clamp, mat4, colorGeo } from './core.js';
import * as W from './walk.js';
import { ITEMS, makeItem } from './items.js';
import { glowTex } from './tex.js';

export const SAVE_KEY = 'iz3ico-alicecore-wonderland-v2';
const RES = ['rabbit', 'hatter', 'hare', 'cat', 'queen', 'caterpillar'];
const fresh = () => ({ started: false, items: [], met: [], flags: {}, pos: [0, 40, 0], rabbit: 0, talk: {} });

export function loadSave() {
  try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d && d.v === 1) return d; } catch (e) { /* 保存できない環境 */ }
  return { v: 1, game: fresh(), ends: [], opt: {} };
}
export function writeSave(d) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(d)); } catch (e) { /* 無視 */ } }

export const ENDINGS = {
  return: { en: 'RETURN', ja: 'しおりを抜く', lines: ['目を開けると、机に頬をつけて眠っていた。', '床には、伏せたままの本が落ちている。薔薇の花びらが一枚、しおりの代わりにはさまっていた。', '部屋には、淹れた覚えのないお茶の匂い。', '名前は、思い出せた。……けれど本を開くと、そこには「アリス」と書いてある。'] },
  queen: { en: 'QUEEN', ja: '終わらない章', lines: ['「よろしい。では、あなたはずっとここにいなさい」', '翌朝も6時。その翌朝も6時。女王は毎日、同じところで笑う。', 'あなたも毎日、同じところで笑う。続きがないことは、こんなにも安心する。', 'いつのまにか、呼ばれれば返事をするようになった。——「はい、アリスです」'] },
  reflection: { en: 'REFLECTION', ja: '鏡文字の向こう', lines: ['鏡は水のように冷たく、それから、何も感じなくなった。', 'こちら側では、物語はさかさまに書かれている。だから、まだ一行も読めない。', 'ここでは誰も、あなたをアリスと呼ばない。どんな名前でも呼ばない。', 'あなたはペンを見つけて、最初の一行を、自分で書きはじめた。'] },
  forgotten: { en: 'FORGOTTEN', ja: '続きのページ', lines: ['針が右へ回る。長い長いあいだ止まっていた鐘が、ひとつ、鳴った。', '思い出した。あなたは、この本を読んでいた子どもだった。眠くなって、しおりをはさんで——それきり、開かなかった。', '彼らはずっと6時のお茶を温めて、次のページを待っていた。名前を知らないから、本の名前で呼びながら。', 'あなたはページをめくる。帽子屋が立ち上がる。うさぎが、ようやく前を向いて走りだす。', '「おかえりなさい」と、誰かが言った。今度は、あなたの名前で。'] },
};

export function makeGame(ctx) {
  const { scene, camera, ui, audio, world: w, C, M, P, player, fx, save } = ctx;
  const S = () => save.game;
  const flag = k => S().flags[k], setFlag = (k, v = true) => { S().flags[k] = v; };
  const met = id => S().met.includes(id);
  const persist = () => { if (!S().started) return; S().pos = [+player.x.toFixed(2), +player.z.toFixed(2), +player.yaw.toFixed(2)]; if (W.groundY(player.x, player.z) > .1) S().pos = [3.6, -80, 0]; writeSave(save); };
  let busy = false, ended = false, T = 0;
  const count = () => ui.$('count').textContent = `${S().items.length} / ${ITEMS.length}`;

  /* ── 白うさぎ ── */
  const rabbit = C.rabbit(); rabbit.root.scale.setScalar(1.15);
  const RABBIT_AT = [[1.9, 33.6], [3, -26.5], [-44.5, 13.2], [30.5, 7.6]];
  let rabbitShow = 1;
  const placeRabbit = () => { const [x, z] = RABBIT_AT[S().rabbit]; C.place(rabbit, x, 0, z, Math.atan2(-x * .1, S().rabbit === 0 ? 1 : 1)); if (S().rabbit === 2) rabbit.root.rotation.y = 1.9; if (S().rabbit === 3) rabbit.root.rotation.y = -1.9; };

  /* ── 収集品 ── */
  const sparkMat = new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(1.3, .95, .8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const items = ITEMS.map(it => {
    const g = new THREE.Group(), model = makeItem(it.id, { M, P, C });
    const spark = new THREE.Sprite(sparkMat); spark.scale.setScalar(.95); g.add(spark, model);
    const y = (it.floor || 0) + it.y;
    g.position.set(it.at[0], y, it.at[1]); g.traverse(o => o.layers.set(1)); scene.add(g);
    return { ...it, g, model, y };
  });
  const refreshItems = () => { items.forEach(i => i.g.visible = !S().items.includes(i.id)); count(); };

  async function pickup(it) {
    S().items.push(it.id); it.g.visible = false; count(); audio.pickup(); ui.toast('図鑑に記録しました', it.name); persist();
    await ui.say(null, it.desc); ui.endDialog();
    if (S().items.length === ITEMS.length && !flag('all')) { setFlag('all'); await ui.say('白うさぎの声', '……ぜんぶ、集めてくださったのですね。あなたの落とし物を。'); ui.endDialog(); }
  }

  function meet(id) { if (!met(id)) { S().met.push(id); persist(); } }
  const times = id => (S().talk[id] = (S().talk[id] || 0) + 1);

  /* ── 会話 ── */
  const talk = {
    async rabbit() {
      const stage = S().rabbit, n = 'しろうさぎ';
      meet('rabbit');
      if (!flag('intro')) return intro();
      if (stage === 1) await ui.lines(n, ['お城はこの先です。女王陛下は、あなたの背丈を覚えていらっしゃる。', 'どこから歩いてもかまいません。物語は、あなたが歩いた順に進みますから。']);
      else if (stage === 2) await ui.lines(n, ['お茶会の時計は、ずっと6時です。わたくしが毎朝、針を巻き戻しているので。', '……内緒ですよ。進んでしまうと、次のページが要るでしょう？']);
      else if (stage === 3) await ui.lines(n, ['鏡の国では、文字がさかさまです。あなたの本当の名前も、きっと読めません。']);
      else await ui.lines(n, ['お急ぎにならなくて結構です。急ぐのは、わたくしの役目ですので。']);
      if (S().met.length >= 3) await ui.lines(n, ['……お帰りになりたいときは、庭のいちばん南へ。小さな扉がございます。', '今のあなたなら、たぶん通れます。']);
    },
    async hatter() {
      const n = '帽子屋';
      meet('hatter');
      if (times('hatter') === 1) {
        await ui.lines(n, ['やあ、遅かったね。……いや、ちょうどいい。ここはずっと6時だから。', '君の席は取ってある。ハートのカップのところだ。冷めないんだよ、誰も飲まないからね。', '前に来たとき、君は「次のページまで」と言って席を立った。']);
      } else {
        const i = await ui.choose(n, '何か聞きたいことでも？　カラスと書き物机の話以外なら。', ['時計はどうして6時なの', 'わたしは誰', 'また今度']);
        if (i === 0) await ui.lines(n, ['誰かが本を閉じたのが、6時だった。それだけさ。', 'うさぎが毎朝、針を戻している。先が白紙だと怖いんだろう。']);
        else if (i === 1) await ui.lines(n, ['アリスだろう？　ここに来る子は、みんなアリスだ。', '……本当の名前なら、女王の玉座の左にある部屋が覚えているかもしれないね。']);
      }
    },
    async hare() {
      const n = '三月ウサギ';
      meet('hare');
      const extra = w.extraChairs.filter(c => c.visible).length;
      if (times('hare') === 1) await ui.lines(n, ['席はないよ！　席はたくさんあるけど、席はないんだ！', '君が見ていないと、椅子がふえる。お客が来る予定なんだ。来ない予定でもある。', 'ねむりねずみ？　あっちの小さい食卓で寝てるよ。帽子を置きっぱなしでね。']);
      else await ui.lines(n, [extra ? `ほら見て、${extra}脚ふえた！　ぼくじゃないよ、ぼくの耳に誓って。` : 'まだふえてない。じっと見てるからいけないんだ。', 'キノコの森には青虫がいる。あれは質問しかしないから、答えを持っていくといい。']);
    },
    async cat() {
      const n = 'チェシャ猫';
      meet('cat'); audio.giggle(.2);
      if (times('cat') === 1) await ui.lines(n, ['にやり。やあ、しおりの子。', 'どっちへ行きたいか分からないなら、どっちの道でも大丈夫。ただし帰る扉は、ひとつだけ。', 'みんな君をアリスと呼ぶね。便利な名前さ。読んでいるあいだは、誰だってアリスだから。']);
      else {
        const i = await ui.choose(n, 'まだ迷っているのかい。', ['本当のことを知りたい', 'ここはどこ？', 'さようなら']);
        if (i === 0) await ui.lines(n, ['6人ぜんいんの話を聞いて、玉座の左の赤いカーテンをくぐってごらん。', 'それから庭の時計塔へ。あの針は、本当は右回りが好きなんだ。']);
        else if (i === 1) await ui.lines(n, ['ここは、開いたままになれなかったページの中さ。', '消えるのは得意だけど、終われないのは苦手でね。']);
      }
    },
    async caterpillar() {
      const n = '青虫';
      meet('caterpillar');
      const i = await ui.choose(n, '……おまえは、だれだ。', ['アリス', 'わからない', '当ててみて']);
      if (i === 0) await ui.lines(n, ['それは本の名前だ。おまえの名前ではない。', '借りものを着ていると、大きさが合わなくなるぞ。']);
      else if (i === 1) await ui.lines(n, ['正直でよろしい。', 'わからないまま歩くのが、いちばん長く歩ける。']);
      else await ui.lines(n, ['当てる者と、決める者は、ちがう。', '大鏡の向こうには、まだ何も書かれておらん。決めたいなら、あそこだ。']);
    },
    async queen() {
      const n = 'ハートの女王';
      meet('queen');
      if (times('queen') === 1) await ui.lines(n, ['来たわね。……前のおまえは、もっと背が高かったわ。いいえ、低かったかしら。', '首をはねる、なんて言わないわよ。もう飽きたの。', 'わたくしが欲しいのは、続き。でもおまえが持っていないのなら、せめて、そばにいなさい。']);
      const i = await ui.choose(n, 'ここに残る？　毎日が同じ章。誰もいなくならないわ。', ['まだ歩きたい', '女王のもとに残る']);
      if (i === 1) {
        const k = await ui.choose(n, '一度うなずいたら、この章は終わらないわよ。', ['やっぱり、やめる', 'ここに残る']);
        if (k === 1) return finish('queen');
      }
      await ui.say(n, 'そう。なら好きになさい。薔薇が赤いうちに、また顔を見せるのよ。');
    },
    async statue() { await ui.say(null, '白い大理石の兎。懐中時計の針だけが、本物のように細い。台座には「おくれてもいいよ」と彫ってある。'); },
    async sign() { await ui.lines(null, ['「こっち」「あっち」「どこか」。', '裏側には、子どもの字で小さく「ここ」と書いてある。']); },
    async oddsign() { await ui.say(null, flag('oddsign') ? 'さっきと矢印の向きが違う気がする。' : '「こっち」「あっち」「どっちでも」。どれも、いま来た道を指している。'); setFlag('oddsign'); },
    async paint() { await ui.lines(null, ['赤いペンキと刷毛。白い薔薇を、赤く塗っている途中だったらしい。', '……まだ乾いていない。誰がいつから？']); },
    async seat() {
      const i = await ui.choose(null, '背もたれに、あなたの座りあとがある。', ['座る', 'やめておく']);
      if (i !== 0) return;
      await fx.fade(1, 1.2); audio.clink(0); await ui.say(null, 'お茶は温かかった。向かいの席で、誰かがカップを置く音がする。'); setFlag('satTea'); await fx.fade(0, 1.6);
      await ui.say('帽子屋', 'おかえり。……おっと、まだ言っちゃいけないんだった。');
    },
    async emptycup() { audio.clink(.6); await ui.say(null, '誰もいない席のカップが、かちゃり、と受け皿に戻った。中身が半分、減っている。'); },
    async dormouse() { await ui.say(null, '小さな食卓。丸まった寝息がひとつ聞こえる。「……6時……まだ6時……」'); },
    async towerdoor() {
      if (RES.every(met) && flag('nursery')) {
        const i = await ui.choose(null, '塔の扉が開いている。大きな時計の裏側に、手の届く歯車がある。', ['針を、右へ回す', 'まだ、そっとしておく']);
        if (i === 0) return finish('forgotten');
      } else {
        const left = RES.filter(r => !met(r)).length;
        await ui.lines(null, ['扉は開かない。内側で、歯車が逆向きに回っている。', left ? `まだ話していない住人が、${left}人いる気がする。` : '住人の話は聞いた。でも、まだ見ていない部屋がある。……玉座の、左。']);
      }
    },
    async door() {
      const others = S().met.filter(m => m !== 'rabbit').length;
      if (!met('rabbit') || others < 2) return ui.lines(null, ['膝の高さの小さな扉。鍵穴から、机とランプの匂いがする。', 'まだ開かない。ここの誰にも、さようならを言っていないから。（住人2人以上と話してください）']);
      const i = await ui.choose(null, '扉が、内側からそっと開いた。向こうは、夜の部屋。', ['帰る', 'もうすこし、ここにいる']);
      if (i === 0) return finish('return');
    },
    async greatmirror() {
      if (!met('rabbit')) return ui.say(null, '鏡の中の人は、まだこちらに気づいていない。');
      await ui.say(null, '鏡の中の黒い服の子が、あなたより先に手をのばした。');
      const i = await ui.choose(null, '指先が、触れられる。', ['鏡を通りぬける', '手を引く']);
      if (i === 0) return finish('reflection');
    },
    async hiddenmirror() { await ui.lines(null, ['曇った鏡に、指で書いた跡が残っている。', '「アリスへ」……ちがう。「アリスを読んでいる、あなたへ」。']); },
    async painting() { await ui.say(null, '立てかけられた肖像画。顔のところだけ、まだ描かれていない。'); },
    async balcony() { await ui.say(null, flag('watcherSeen') ? '窓辺は冷たい。さっきまで誰かが立っていた跡が、床に二つ。' : '窓の外に、大きな月。ガラスに映った自分の顔が、よく見えない。'); },
    async musicbox() { audio.musicbox(); setFlag('musicbox'); await ui.lines(null, ['ふたを開けると、聞きおぼえのある曲が流れた。', '誰かがこの曲を聞きながら、本を読んでいた。——あなたは、それを知っている。']); },
    async corridorcup() { audio.clink(-.4); await ui.say(null, 'さっきは、何もなかった場所。まだ湯気が立っている。'); },
    async fairyring() { audio.giggle(-.6); await ui.say(null, '輪の中に立つと、まわりの笑い声がぴたりと止んだ。足元の草に、鍵の形の跡がある。'); },
    async well() { await ui.lines(null, ['深い穴。下のほうに、棚や地図や、ジャムの瓶が浮かんでいる。', '「落ちてきたのは、ここだったかもしれない」']); },
  };

  async function intro() {
    const n = 'しろうさぎ';
    await ui.say(n, '……ああ。やっと来た。');
    await ui.say(n, 'みんな、あなたを待っていますよ。');
    await ui.choose(null, 'わたしは……', ['ここは、どこ？', 'わたしは、誰？']);
    await ui.say(n, 'あなたはアリスでしょう？');
    const i = await ui.choose(null, '名前を呼ばれても、何も思い出せない。', ['……そうかもしれない', 'ちがうと思う', 'わからない']);
    await ui.say(n, i === 0 ? '結構です。そういうことにしておきましょう。' : i === 1 ? '困りました。では、アリスのふりをしてください。みんなが安心します。' : 'わからない方ほど、アリスらしいのです。');
    await ui.lines(n, ['お城では女王陛下が、お茶会では帽子屋が、6時のままお待ちです。', '……おや、こんな時間。いえ、同じ時間。わたくしは先に参ります。']);
    setFlag('intro'); meet('rabbit'); S().rabbit = 1; persist(); rabbitShow = -1;
    ui.whisper('どこかに、あの人がいる——', 9);
  }

  async function finish(kind) {
    ended = true; ui.endDialog(); audio.ending();
    await fx.fade(1, 2.6, kind === 'return' ? 0xf8ecdc : 0x0e0512);
    if (!save.ends.includes(kind)) save.ends.push(kind);
    writeSave(save);
    const E = ENDINGS[kind], el = ui.$('ending');
    el.innerHTML = `<h2>${E.en}</h2><div class="sub">― ${E.ja} ―</div>` + E.lines.map((l, i) => `<p style="animation-delay:${1.2 + i * 1.6}s">${l}</p>`).join('') + `<div class="center" style="animation:fadein 2s both;animation-delay:${2 + E.lines.length * 1.6}s"><button class="opt" id="endBack">エンディング前にもどる</button><button class="opt" id="endTitle">タイトルへ</button></div>`;
    el.classList.remove('hide');
    if (document.pointerLockElement) document.exitPointerLock();
    ui.$('endBack').onclick = () => { el.classList.add('hide'); ended = false; fx.fade(0, 1.4); };
    ui.$('endTitle').onclick = () => location.reload();
  }

  /* ── 触れるもの探し ── */
  function nearest() {
    const fwd = [-Math.sin(player.yaw), -Math.cos(player.yaw)], py = W.groundY(player.x, player.z);
    let best = null, bs = 1e9;
    const test = (x, z, y, r, o) => {
      const dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz);
      if (d > r || Math.abs(y - py) > 1.6) return;
      const face = d < .4 ? 1 : (dx * fwd[0] + dz * fwd[1]) / d;
      if (face < .15 && d > 1.3) return;
      const score = d / r - face * .6;
      if (score < bs) { bs = score; best = o; }
    };
    for (const i of items) if (i.g.visible) test(i.at[0], i.at[1], i.floor || 0, 2.3, { label: i.name + 'を拾う', run: () => pickup(i) });
    if (rabbit.root.visible) test(rabbit.root.position.x, rabbit.root.position.z, 0, 2.8, { label: '白うさぎと話す', run: talk.rabbit });
    for (const s of w.spots) {
      if (s.id === 'corridorcup' && !w.corridorCup.visible) continue;
      test(s.x, s.z, s.y, s.r, { label: s.label, run: talk[s.id] });
    }
    return best;
  }
  async function interact() {
    if (busy || ended) return;
    const t = nearest(); if (!t || !t.run) return;
    busy = true; ui.prompt(null);
    try { await t.run(); } finally { ui.endDialog(); busy = false; persist(); }
  }

  /* ── 小さな怪異 ── */
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere();
  const seen = (x, y, z, r = 1, far = 46) => { sph.center.set(x, y, z); sph.radius = r; return Math.hypot(x - player.x, z - player.z) < far && frustum.intersectsSphere(sph); };
  const ghost = C.watcher(); ghost.root.visible = false; let ghostT = 40;
  const GHOST_AT = [[-11.5, -5], [12, -16], [-12, 24], [-7.6, -46], [-50, 24], [-48, 88], [48, 86], [12.5, -84]];
  const mimics = w.figureSlots.filter((_, i) => i % 3 !== 1).map((s, i) => { const m = C.watcher(); m.root.position.set(s.x, 0, s.z); return { ...m, s, x: s.x, odd: i % 4 === 2 }; });
  const grin = C.cat(); C.list.pop(); grin.fade(0); grin.root.visible = false; grin.root.scale.setScalar(2.2); let grinT = 18, grinOn = 0;
  const GRIN_AT = [[-11, 5.5, -12], [12, 6, -2], [13, 7, 30], [-12, 6, 20], [-62, 7, 30], [-56, 6, -6], [52, 6, 62], [78, 5, 80], [40, 5, 77], [-74, 6, 62], [9, 8, -70]];
  let chairT = 0, clinkT = 5, gigT = 30, cupArm = 0, statueT = 0, watcherBack = 0;

  function weird(dt) {
    camera.updateMatrixWorld(); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
    const px = player.x, pz = player.z, area = W.areaAt(px, pz).id;
    // 兵隊の像は、見ていないあいだにこちらを向く
    for (const s of w.statues) {
      const d = Math.hypot(s.x - px, s.z - pz);
      if (d < 22 && d > 3 && !seen(s.x, 1.4, s.z, 1.2, 60)) { const want = Math.atan2(px - s.x, pz - s.z); s.obj.rotation.y = want; s.turned = true; }
      else if (d > 34 && s.turned && !seen(s.x, 1.4, s.z, 1.2, 60)) { s.obj.rotation.y = s.base; s.turned = false; }
    }
    // お茶会の椅子は増える
    if (area === 'tea' && (chairT -= dt) <= 0) {
      const c = w.extraChairs.find(c => !c.visible && !seen(c.position.x, 1, c.position.z, 1.2) && Math.hypot(c.position.x - px, c.position.z - pz) > 3);
      if (c) c.visible = true;
      chairT = 6;
    }
    if (area === 'tea' && (clinkT -= dt) <= 0) { audio.clink(clamp((-64 - px) / 14, -1, 1)); clinkT = 3 + Math.random() * 7; }
    if ((gigT -= dt) <= 0) { if (area !== 'nursery' && area !== 'throne') audio.giggle(Math.random() * 1.6 - .8); gigT = 45 + Math.random() * 50; }
    // 廊下のカップ
    const cup = w.corridorCup;
    if (!cup.visible) {
      if (area === 'mirror' && px > 66) cupArm = 1;
      if (cupArm && !seen(61, .3, 10, .6, 60)) { cup.visible = true; audio.clink(-.5); }
    }
    // 回廊の人影
    const wt = w.watcher;
    if (wt.root.visible) {
      const d = Math.hypot(wt.root.position.x - px, wt.root.position.z - pz);
      if (d < 8.5 && area === 'hall') { if (!seen(wt.root.position.x, 5.2, wt.root.position.z, .4) || d < 5) { wt.root.visible = false; setFlag('watcherSeen'); watcherBack = 25; audio.giggle(.3); } }
    } else if (area !== 'hall' && (watcherBack -= dt) <= 0) wt.root.visible = true;
    // 庭や森の遠くから見ている人影
    if (ghost.root.visible) {
      const g = ghost.root.position, d = Math.hypot(g.x - px, g.z - pz);
      ghost.head.rotation.y = 0;
      if (d < 9 || (ghostT -= dt) < 0 || (!seen(g.x, 1, g.z, 1, 70) && ghostT < 6)) { ghost.root.visible = false; ghostT = 35 + Math.random() * 40; }
    } else if (flag('intro') && (ghostT -= dt) <= 0) {
      const c = GHOST_AT.filter(([x, z]) => { const d = Math.hypot(x - px, z - pz); return d > 14 && d < 30 && !seen(x, 1, z, 1, 60); });
      if (c.length) { const [x, z] = c[(Math.random() * c.length) | 0]; ghost.root.position.set(x, z === -84 ? 0 : 0, z); ghost.root.rotation.y = Math.atan2(px - x, pz - z); ghost.root.visible = true; ghostT = 14; } else ghostT = 4;
    }
    // 鏡の中の人影は、こちらの動きを少し遅れて真似る
    for (const m of mimics) {
      if (Math.abs(px - m.s.x) > 16 || area !== 'mirror') { m.root.visible = Math.abs(px - m.s.x) < 30; continue; }
      m.root.visible = true;
      if (!m.odd) m.x += (clamp(px, m.s.x - 1.1, m.s.x + 1.1) - m.x) * Math.min(1, dt * 1.6);
      m.root.position.x = m.x;
      const stare = m.odd && !seen(m.x, 1.2, m.s.z, .5);
      if (stare) m.root.rotation.y = Math.atan2(px - m.x, pz - m.s.z);
      else if (!m.odd) m.root.rotation.y = m.s.side > 0 ? Math.PI : 0;
      m.head.rotation.y = m.odd && Math.abs(px - m.s.x) < 3 ? clamp(Math.atan2(px - m.x, pz - m.s.z) - m.root.rotation.y, -1.4, 1.4) : 0;
    }
    // 大鏡の向こうの自分は、左右が合わない
    { const r = w.reflection.root; r.position.z = clamp(10 - (pz - 10) * .8, 6, 14); r.visible = px > 66; w.reflection.head.rotation.y = Math.sin(T * .4) > .9 ? .6 : 0; }
    // 宙に残る笑い
    if (grinOn > 0) {
      grinOn -= dt;
      const a = Math.min(1, grinOn, (7 - grinOn) * .8);
      grin.grin.scale.setScalar(Math.max(.01, a)); grin.eyes.scale.setScalar(Math.max(.01, a));
      if (grinOn <= 0 || Math.hypot(grin.root.position.x - px, grin.root.position.z - pz) < 7) { grin.root.visible = false; grinOn = 0; }
    } else if (flag('intro') && (grinT -= dt) <= 0) {
      const c = GRIN_AT.filter(([x, y, z]) => { const d = Math.hypot(x - px, z - pz); return d > 11 && d < 30 && seen(x, y, z, .8, 40); });
      if (c.length) { const [x, y, z] = c[(Math.random() * c.length) | 0]; grin.root.position.set(x, y, z); grin.root.rotation.y = Math.atan2(px - x, pz - z); grin.root.visible = true; grin.head.rotation.set(0, 0, 0); grinOn = 7; grinT = 30 + Math.random() * 35; } else grinT = 3;
    }
    // 猫は近づきすぎると体が消えて、笑顔だけになる
    { const c = w.npcs.cat, d = Math.hypot(c.root.position.x - px, c.root.position.z - pz); c.a ??= 1; const want = busy ? 1 : (d < 6.5 && d > 4.2 ? .0 : 1); c.a += (want - c.a) * Math.min(1, dt * 1.8); c.fade(c.a); }
    // 木馬
    if (area === 'nursery') w.horse.rotation.z = seen(w.horse.position.x, 1, w.horse.position.z, 1) ? w.horse.rotation.z * .96 : Math.sin(T * 1.8) * .14;
    // 白うさぎは、見ていないうちに先へ行く
    const stage = S().rabbit;
    if (rabbitShow < 0) {
      if (!seen(rabbit.root.position.x, .8, rabbit.root.position.z, .8)) { placeRabbit(); rabbitShow = 1; }
      else { rabbit.root.position.z -= dt * 3.4; rabbit.root.rotation.y = Math.PI; rabbit.baseY = Math.abs(Math.sin(T * 9)) * .16; if (rabbit.root.position.z < 14) { placeRabbit(); rabbitShow = 1; } }
    } else if (stage) {
      const next = stage === 1 && met('queen') ? 2 : stage === 2 && met('hatter') ? 3 : stage;
      if (next !== stage && !seen(rabbit.root.position.x, .8, rabbit.root.position.z, .8)) { S().rabbit = next; placeRabbit(); }
    }
  }

  let areaId = '', saveT = 0, intro0 = 0;
  const WHISPER = { approach: '赤い道の先で、窓がひとつ灯っている。', hall: '誰かが、上から見ている。', throne: '「続きは？」と、壁がささやいた。', tea: 'お茶の匂い。いつまでも、6時。', mirror: '右手を上げると、向こうも右手を上げた。', mush: 'ひとくちで大きく、もうひとくちで小さく。', cat: '道は、歩く人の気分で曲がる。', secret: '塗りかけの薔薇。', nursery: '……この部屋の匂いを、知っている。', hidden: '鏡の裏には、宛名が落ちている。', woods: '遠くで、時計がひとつ逆に鳴った。' };

  return {
    items, talk, nearest, interact, seen, finish,
    get busy() { return busy || ended; },
    async start(isNew) {
      if (isNew) save.game = fresh();
      S().started = true; refreshItems(); placeRabbit();
      w.extraChairs.forEach(c => c.visible = false); w.corridorCup.visible = false;
      const [x, z, yaw] = S().pos; player.x = x; player.z = z; player.yaw = yaw; player.pitch = .07;
      writeSave(save);
      if (!flag('intro')) {
        busy = true;
        await ui.lines(null, ['……', 'ここは、どこだろう。', '名前も、思い出せない。覚えているのは、眠かったことだけ。']);
        ui.endDialog(); busy = false;
        ui.whisper('赤い薔薇の庭。遠くに、大きなお城。', 8);
      } else ui.whisper('どこかに、あの人がいる——', 6);
    },
    reset() { save.game = fresh(); writeSave(save); },
    persist, refreshItems,
    update(dt) {
      T += dt;
      for (const i of items) if (i.g.visible) { i.model.rotation.y += dt * .9; i.g.position.y = i.y + Math.sin(T * 1.7 + i.at[0]) * .05; }
      weird(dt);
      const a = W.areaAt(player.x, player.z);
      if (a.id !== areaId) {
        areaId = a.id; ui.$('area').textContent = a.name; audio.zone(a.id);
        if (a.id === 'nursery' && !flag('nursery')) { setFlag('nursery'); audio.chime(1); }
        if (WHISPER[a.id] && flag('intro')) ui.whisper(WHISPER[a.id], 6);
      }
      // はじめの出会い：少し歩くと、うさぎが声をかける
      if (!flag('intro') && !busy && S().started) {
        intro0 += dt;
        const d = Math.hypot(rabbit.root.position.x - player.x, rabbit.root.position.z - player.z);
        if (d < 4.4 || intro0 > 26) { busy = true; intro().finally(() => { ui.endDialog(); busy = false; }); }
      }
      if ((saveT += dt) > 4) { saveT = 0; if (!ended) persist(); }
      ui.prompt(busy || ended ? null : nearest()?.label);
    },
    marks() {
      const m = w.spots.filter(s => ['hatter', 'hare', 'queen', 'caterpillar', 'cat'].includes(s.id)).map(s => ({ x: s.x, z: s.z, r: 1.5, c: '#e86a86' }));
      if (rabbit.root.visible) m.push({ x: rabbit.root.position.x, z: rabbit.root.position.z, r: 1.5, c: '#ffffff' });
      for (const i of items) if (i.g.visible && Math.hypot(i.at[0] - player.x, i.at[1] - player.z) < 16) m.push({ x: i.at[0], z: i.at[1], r: .9, c: '#e7c47e' });
      return m;
    },
  };
}
