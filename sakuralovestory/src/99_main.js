/* ===== 起動 ===== */
function fit() {
  const vw = window.innerWidth, vh = window.innerHeight, st = $('#stage');
  const port = vh > vw * 1.05;
  const W = port ? 720 : Math.round(Math.max(1100, Math.min(1560, vw / vh * 720)));
  const H = port ? Math.round(Math.max(1180, Math.min(1560, vh / vw * 720))) : 720;
  const s = Math.min(vw / W, vh / H);
  const changed = st.classList.contains('portrait') !== port;
  st.classList.toggle('portrait', port);
  st.style.width = W + 'px'; st.style.height = H + 'px';
  st.style.transform = `translate(${-W * s / 2}px,${-H * s / 2}px) scale(${s})`;
  return changed;
}
function boot() {
  fit();
  let t = 0;
  // 文字入力中はキーボードで画面の高さが変わるので、組み直さない
  const typing = () => document.activeElement && document.activeElement.tagName === 'INPUT' && document.activeElement.type !== 'range';
  const refit = () => { clearTimeout(t); t = setTimeout(() => { if (!typing() && fit()) Title.relayout(); }, 120); };
  window.addEventListener('resize', refit); window.addEventListener('focusout', refit);
  const on = (id, fn) => { $(id).onclick = (e) => { e.stopPropagation(); AU.unlock(); AU.se('click'); fn(); }; };
  on('#btnAuto', () => VN.setAuto(!VN.auto));
  on('#btnSkip', () => VN.setSkip(!VN.skip));
  on('#btnLog', () => { VN.setAuto(false); Panel.log(); });
  on('#btnSave', () => { VN.setAuto(false); VN.setSkip(false); if (G.cp && !G.replay) Panel.save('save'); else G.toast('回想中はセーブできません'); });
  on('#btnLoad', () => { VN.setAuto(false); VN.setSkip(false); Panel.save('load'); });
  on('#btnHide', () => VN.hideUI());
  on('#menuBtn', () => Panel.menu());
  $('#game').addEventListener('click', (e) => { AU.unlock(); if (e.target.closest('button') || e.target.closest('#map') || !$('#choices').hidden) return; VN.advance(); });
  window.addEventListener('keydown', (e) => {
    if (!$('#panel').hidden) { if (e.key === 'Escape') Panel.close(); return; }
    if ($('#game').hidden) return;
    if ((e.key === 'Enter' || e.key === ' ') && $('#choices').hidden && $('#map').hidden) { e.preventDefault(); VN.advance(); }
    if (e.key === 'Escape') Panel.menu();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') AU.unlock(); });
  AU.setVol(CFG.bgm, CFG.se);
  Art.probe().finally(() => Title.fake());
}
boot();
