/* ===== 二段階タイトル =====
   第一（偽装）→ 裏切り演出 → 本当のタイトル。偽タイトルはセーブにも進行にも一切触れない。 */
const Title = (() => {
let betrayed = false;   // 偽→本の移行は1回だけ
let timers = [];
const portrait = () => $('#stage').classList.contains('portrait');

function petals(host, n) {
  const p = el('div', 'petals');
  for (let i = 0; i < n; i++) { const e = el('i'); const s = .6 + Math.random() * 1.1; e.style.cssText = `left:${Math.random() * 115}%;animation-duration:${6 + Math.random() * 8}s;animation-delay:${-Math.random() * 14}s;width:${16 * s}px;height:${11 * s}px;opacity:${.6 + Math.random() * .4}`; p.appendChild(e); }
  host.appendChild(p);
}
/* ---- 第一タイトル（偽装） ---- */
/* 立ち絵は依頼者提供の画像（assets/fake/）。絵そのものは変えず、反転・位置・大きさだけ指定する。
   元の画像は1枚ごとに顔の写る大きさが違うので、目と顎を実測して頭の大きさをそろえる。
   [拡大率（女子2人は男子よりわずかに小顔）, 顔の中心の横位置, 目の高さ]（後ろ2つは画像に対する割合） */
const FACE = {
  masaomi: [.96, .476, .335], genzo: [1.152, .425, .327], soichiro: [.887, .415, .359],
  charlie: [1.064, .386, .296], hanako: [.942, .491, .331], fumi: [.936, .4875, .378],
};
function fakeArts(P, H) {
  /* [名前, 顔の中心%, 目の高さpx, 基準の高さpx, 左右反転, 左右の切れ目をぼかす] 後ろに立つ順に並べる */
  let list;
  if (!P) {
    const k = Math.min(1, .35 + .65 * $('#stage').offsetWidth / 1280);   // 4:3などの狭い横画面は全員を同じ比率で縮める
    list = [['genzo', 13.5, 352, 545, 1], ['hanako', 28, 362, 545, 1, 1], ['fumi', 71.5, 362, 545, 0], ['charlie', 86.5, 352, 545, 0], ['soichiro', 42.5, 344, 560, 1, 1], ['masaomi', 57.5, 344, 560, 0, 1]]
      .map(([id, x, eye, base, flip, fade]) => [id, x, eye, base * k, flip, fade]);
  }
  else {
    const A = H - 660, h = Math.min(480, Math.max(400, A * .72)), y = 322 + Math.max(0, (A - h * 1.6) / 2);
    const e1 = y + h * .29, e2 = e1 + h * .57, b = h * .91;
    list = [['genzo', 19, e1, b, 1], ['charlie', 81, e1, b, 0], ['hanako', 50, e1 + 4, b, 1, 1], ['soichiro', 19, e2, h, 1, 1], ['fumi', 81, e2 + 8, h, 0], ['masaomi', 50, e2, h * 1.01, 0, 1]];
  }
  return placeArts(list.map(([id, x, eye, base, flip, fade]) => {
    const [k, fx, ey] = FACE[id], h = base * k;
    return { src: `assets/fake/${id}.webp`, x, top: eye - h * ey, w: h * 880 / 1136, h, fx, flip, fade };
  }));
}
/* 本タイトルの6人。偽タイトルと同じ立ち位置に、30日ではなく60年ほど経った姿で立つ。
   画像は頭の大きさと目の高さをそろえてある（1300x800）。着物の合わせが逆にならないよう華子は反転しない。 */
function realArts(P, H) {
  let list;
  if (!P) {
    const k = Math.min(1, .35 + .65 * $('#stage').offsetWidth / 1280);
    list = [['genzo', 12.5, 352, 1, 1], ['charlie', 89.5, 352, 1, 0], ['hanako', 27.5, 362, 1, 0], ['soichiro', 40.5, 345, 1.03, 1], ['masaomi', 57.3, 345, 1.03, 0], ['fumi', 72.5, 372, 1, 0]]
      .map(([id, x, eye, m, flip]) => [id, x, eye, 505 * m * k, flip]);
  } else {
    const A = H - 660, h = Math.min(480, Math.max(400, A * .72)), y = 322 + Math.max(0, (A - h * 1.6) / 2);
    const e1 = y + h * .29, e2 = e1 + h * .57, b = h * .86;
    list = [['genzo', 18, e1, b, 1], ['charlie', 82, e1, b, 0], ['hanako', 50, e1 + 4, b, 0], ['soichiro', 19, e2, h * .93, 1], ['masaomi', 49, e2, h * .95, 0], ['fumi', 81, e2 + 8, h * .93, 0]];
  }
  return placeArts(list.map(([id, x, eye, h, flip]) => ({ src: `assets/chars/${id}.webp`, x, top: eye - h * 265 / 800, w: h * 1.625, h, fx: .5, flip })));
}
function placeArts(list) {
  const box = el('div', 'arts');
  const waits = list.map(({ src, x, top, w, h, fx, flip, fade }) => {
    const d = el('div', 'art' + (fade ? ' sidefade' : '')), span = el('span'), img = new Image();
    d.style.cssText = `left:calc(${x}% - ${w * (flip ? 1 - fx : fx)}px);top:${top}px;width:${w}px;height:${h}px`;
    img.alt = ''; img.src = src; if (flip) img.className = 'flip';
    span.appendChild(img); d.appendChild(span); box.appendChild(d);
    return img.decode().catch(() => {});
  });
  const show = () => box.classList.add('on');
  Promise.all(waits).then(show); setTimeout(show, 4000);
  return box;
}
function fake() {
  const f = $('#fake'); f.innerHTML = ''; f.hidden = false; f.style.opacity = 1;
  const P = portrait(), H = $('#stage').offsetHeight;
  const bg = el('img', 'fbg'); bg.alt = ''; bg.src = `assets/fake/bg_${P ? 'tall' : 'wide'}.webp`; f.appendChild(bg);
  petals(f, 34);                                   // 立ち絵の後ろに舞う分
  Art.preload();                                   // 本タイトルの絵は演出の前に読んでおく
  f.appendChild(fakeArts(P, H));
  f.appendChild(el('div', 'veil'));
  f.appendChild(el('div', 'frame'));
  petals(f, 22); f.lastChild.classList.add('front');   // 手前の花びらは顔の高さを避ける
  f.appendChild(el('div', 'logoF', '<div class="orn">✿ ❀ ✿</div><h1>SAKURA<br class="pbr"> LOVE STORY</h1><p>〜君と過ごす最後の春〜</p>'));
  if (!P) f.querySelector('.pbr').remove();
  const menu = el('div', 'menuF');
  [['START GAME', start], ['LOAD GAME', () => Panel.fakeLoad()], ['GALLERY', () => Panel.fakeGallery()], ['OPTION', () => Panel.fakeOption()]].forEach(([t, fn]) => { const b = el('button', '', t); b.onclick = () => { AU.unlock(); AU.se('click'); fn(); }; menu.appendChild(b); });
  f.appendChild(menu);
  const touch = el('div', 'touch', '<span>♪ 画面をタッチしてください</span>');
  touch.onclick = (e) => { e.stopPropagation(); AU.unlock(); AU.bgm('sakura'); touch.remove(); };
  f.appendChild(touch);
  AU.bgm('sakura');
}

/* ---- 裏切り演出 ---- */
function start() {
  if (betrayed) return;
  betrayed = true;
  const f = $('#fake'), b = $('#betray');
  f.style.pointerEvents = 'none';
  f.style.opacity = 0;                               // 1. 桜の画面が徐々に消える
  document.body.style.background = '#000';
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  b.innerHTML = ''; b.style.opacity = 1;
  at(1150, () => { AU.cut(); });                       // 2. ピアノが唐突に止まる
  at(1200, () => { b.hidden = false; f.hidden = true; skipButton(); });   // 3. 完全な黒 約2秒
  at(3200, () => { b.appendChild(el('p', 't1', 'と思った？？')); });        // 4
  at(4900, () => { b.appendChild(el('p', 't2', '残念！！！！')); AU.se('don'); AU.se('gaan'); VN.fx('shake'); });  // 5
  at(6600, () => { b.appendChild(el('p', 't3', 'ここからが本番です。')); AU.se('chin'); });   // 6
  at(9600, () => { b.querySelectorAll('p').forEach(x => x.remove()); });   // 7. 再び完全暗転
  at(10900, reveal);
}
function skipButton() {
  if (!META.cleared) return;
  const s = el('button', '', 'スキップ ≫');
  s.onclick = () => { timers.forEach(clearTimeout); timers = []; AU.cut(); reveal(); };
  $('#betray').appendChild(s);
}
function reveal() {
  timers = [];
  $('#betray').hidden = true; $('#betray').innerHTML = '';
  $('#fake').innerHTML = ''; $('#fake').hidden = true;
  real(true);
}

/* ---- 本当のタイトル ---- */
function real(first) {
  betrayed = true;
  document.title = 'GRAND LOVE DAYS';
  VN.reset(); $('#game').hidden = true; $('#panel').hidden = true;
  const r = $('#real'); r.innerHTML = ''; r.hidden = false; r.classList.remove('on');
  const P = portrait(), H = $('#stage').offsetHeight;
  const bg = el('img', 'fbg'); bg.alt = ''; bg.src = `assets/title/bg_${P ? 'tall' : 'wide'}.webp`; r.appendChild(bg);
  petals(r, 16);
  r.appendChild(realArts(P, H));
  r.appendChild(el('div', 'veil'));
  r.appendChild(el('div', 'frame'));
  r.appendChild(el('div', 'logoR', '<h1>GRAND<br class="pbr"> LOVE DAYS</h1><p>〜人生最後のモテ期、到来！？〜</p>'));
  if (!P) r.querySelector('.pbr').remove();
  const menu = el('div', 'menuR');
  const add = (t, fn, cls, dis) => { const b = el('button', cls || '', t); b.disabled = !!dis; b.onclick = () => { AU.unlock(); AU.se('click'); fn(); }; menu.appendChild(b); };
  add('START', () => Panel.nameEntry(), 'start');
  add('つづきから', () => G.continueGame(), '', !G.latest());
  add('ロード', () => Panel.save('load'));
  add('人物紹介', () => Panel.chars());
  add('思い出アルバム', () => Panel.album());
  add('オプション', () => Panel.options());
  if (G.grandUnlocked()) add('✦ GRAND END 花咲大感謝祭 ✦', () => G.grand(), 'start');
  r.appendChild(menu);
  requestAnimationFrame(() => requestAnimationFrame(() => r.classList.add('on')));
  AU.bgm('showa'); if (first) AU.se('fanfare');
}
return { fake, start, real, get betrayed() { return betrayed; }, relayout() { if (!$('#fake').hidden && !betrayed) fake(); else if (!$('#real').hidden) real(false); } };
})();
