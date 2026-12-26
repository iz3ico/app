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
/* cast: [id, 表情, 左%, 高さpx, 幅px, 下px] */
function castLayer(list) {
  const c = el('div', 'cast fill');
  list.forEach(([id, ex, x, h, w, b]) => { const d = el('div', '', Art.html(id, ex, { crop: 'waist' })); d.style.cssText = `left:${x}%;height:${h}px;width:${w}px;bottom:${b || 0}px`; c.appendChild(d); });
  return c;
}

/* ---- 第一タイトル（偽装） ---- */
function fake() {
  const f = $('#fake'); f.innerHTML = ''; f.hidden = false; f.style.opacity = 1;
  f.appendChild(el('div', 'fill', BG.html('school', 'day')));
  f.appendChild(el('div', 'wash'));
  const P = portrait(), H = $('#stage').offsetHeight;
  f.appendChild(castLayer(P
    ? [['sora', 'smile', 27, Math.min(H * .44, H * .68 - 355), 330, H * .32], ['itsuki', 'gentle', 73, Math.min(H * .44, H * .68 - 355), 330, H * .32], ['haruto', 'smile', 36, H * .46, 360, H * .19], ['ren', 'normal', 65, H * .46, 360, H * .19]]
    : [['sora', 'smile', 14, 500, 260], ['haruto', 'smile', 37, 545, 285], ['ren', 'normal', 63, 545, 285], ['itsuki', 'gentle', 86, 500, 260]]));
  petals(f, 46);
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
  r.appendChild(el('div', 'fill', BG.html('exterior', 'day')));
  const P = portrait(), H = $('#stage').offsetHeight;
  r.appendChild(el('div', 'wash'));
  r.appendChild(castLayer(P
    ? [['soichiro', 'gentle', 20, H * .58 - 310, 300, H * .42], ['hanako', 'gentle', 50, H * .57 - 310, 300, H * .43], ['charlie', 'smile', 80, H * .58 - 305, 300, H * .42], ['genzo', 'smile', 19, H * .37, 320, H * .23], ['fumi', 'smile', 81, H * .35, 300, H * .23], ['masaomi', 'gentle', 50, H * .40, 350, H * .22]]
    : [['soichiro', 'gentle', 9, 420, 215, 52], ['charlie', 'smile', 91, 440, 225, 52], ['genzo', 'smile', 24, 455, 235, 40], ['fumi', 'smile', 76, 425, 220, 40], ['hanako', 'gentle', 62, 470, 245, 30], ['masaomi', 'gentle', 40, 495, 255, 30]]));
  petals(r, 18);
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
