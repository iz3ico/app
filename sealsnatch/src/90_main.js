/* ================= 操作とループ ================= */
function toTitle() {
  G.round = 1; G.score = [0, 0]; G.winner = -1; fish.build(opt.fish === 'random' ? 'iwashi' : opt.fish);
  fish.landed = 1; for (const s of seals) s.setMood('idle');
  UI.hideMenus(); $('menu').hidden = false; UI.big(null); UI.sub(''); UI.gauge(false); UI.times([null, null]); UI.scores(); UI.round();
  Snd.setDuck(1); go('title');
}
/* 設定ボタン */
for (const row of document.querySelectorAll('[data-opt]')) {
  const key = row.dataset.opt;
  const paint = () => row.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(opt[key])));
  row.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    opt[key] = key === 'wins' ? +b.dataset.v : b.dataset.v; store.set(key, b.dataset.v); paint();
    Snd.start(); Snd.play('pop');
    if (key === 'mode') { $('levelRow').style.display = opt.mode === 'cpu' ? '' : 'none'; UI.scores(); }
    if (key === 'fish') fish.build(opt.fish === 'random' ? 'iwashi' : opt.fish);
    if (key === 'wins') UI.scores();
  });
  paint();
}
$('levelRow').style.display = opt.mode === 'cpu' ? '' : 'none';
$('start').addEventListener('click', () => { Snd.start(); Snd.play('pop'); $('start').blur(); startMatch(); });
$('again').addEventListener('click', () => { Snd.start(); $('again').blur(); startMatch(); });
$('back').addEventListener('click', () => { $('back').blur(); toTitle(); });
$('home').addEventListener('click', () => { $('home').blur(); toTitle(); });
const paintSound = () => { $('sound').textContent = Snd.on ? '♪' : '♪̸'; $('sound').classList.toggle('off', !Snd.on); };
$('sound').addEventListener('click', () => { Snd.toggle(); paintSound(); $('sound').blur(); });
paintSound();

/* イベントの時刻を使うと、同じコマに入った2つの入力も順番が分かる */
const stamp = e => G.paused ? G.vt : (e.timeStamp > 0 && Math.abs(performance.now() - e.timeStamp) < 1000 ? e.timeStamp : performance.now());
const inPlay = () => G.state !== 'title' && G.state !== 'matchend';
addEventListener('keydown', e => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  Snd.start();
  if (e.code === 'KeyM') { Snd.toggle(); paintSound(); return; }
  if (e.code === 'Escape') { if (G.state !== 'title') toTitle(); return; }
  if (!inPlay()) {
    if ((e.code === 'Enter' || e.code === 'Space') && !e.target.closest('button')) { e.preventDefault(); startMatch(); }
    return;
  }
  let p = -1;
  if (opt.mode === 'cpu') { if (['KeyA', 'KeyL', 'Space', 'Enter'].includes(e.code)) p = 0; }
  else { if (e.code === 'KeyA') p = 0; if (e.code === 'KeyL') p = 1; }
  if (p >= 0) { e.preventDefault(); UI.tap(p); press(p, stamp(e)); }
});
/* タッチ・クリック：左半分が 1P、右半分が 2P（CPU 戦はどこでも 1P） */
addEventListener('pointerdown', e => {
  Snd.start();
  if (!inPlay() || e.target.closest('.sys')) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const p = opt.mode === 'cpu' ? 0 : (e.clientX < innerWidth / 2 ? 0 : 1);
  UI.tap(p); press(p, stamp(e));
});
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
/* ゲームパッドの A ボタン（1台目=1P、2台目=2P） */
const padPrev = [false, false];
function pollPads() {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  pads.slice(0, 2).forEach((g, i) => {
    const down = !!(g.buttons[0]?.pressed);
    if (down && !padPrev[i]) {
      Snd.start();
      if (inPlay()) { const p = opt.mode === 'cpu' ? 0 : i; UI.tap(p); press(p); } else startMatch();
    }
    padPrev[i] = down;
  });
}
addEventListener('blur', () => padPrev.fill(false));

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, .05); last = now;
  if (G.paused) return;
  pollPads(); update(dt); draw();
}
toTitle(); horizon = wantHorizon(); fit();
fish.group.position.set(0, fish.rest, G.fishHome.z);
for (let i = 0; i < 40; i++) update(1 / 60);
draw();
$('load').style.opacity = 0;
requestAnimationFrame(frame);
if (DEV) window.__dev = {
  G, opt, seals, fish, press, startMatch, toTitle, draw, camera, renderer,
  pause(v = true) { G.paused = v; G.vt = performance.now(); },
  step(sec, dt = 1 / 60) { for (let t = 0; t < sec - 1e-6; t += dt) { G.vt += dt * 1000; update(dt); } },
};
