/* 画面まわり：会話・選択肢・図鑑・メニュー・地図 */
import * as W from './walk.js';
const $ = id => document.getElementById(id);

export function makeUI(audio) {
  const ui = { $, dialogOpen: false };
  let resolve = null, choiceRes = null, sel = 0, full = '', shown = 0, typing = false, lockUntil = 0;
  const dlg = $('dialog'), text = $('dtext'), name = $('dname'), ch = $('choices'), nx = $('dnext');
  const typeStep = () => { if (!typing) return; shown += 1; text.textContent = full.slice(0, shown); if (shown >= full.length) typing = false; else setTimeout(typeStep, 28); };
  const setText = (who, t) => { name.textContent = who || ''; name.classList.toggle('hide', !who); full = t; shown = 0; typing = true; text.textContent = ''; typeStep(); };
  ui.say = (who, t) => new Promise(res => {
    ui.dialogOpen = true; dlg.classList.remove('hide'); ch.innerHTML = ''; nx.classList.remove('hide'); setText(who, t); resolve = res; lockUntil = performance.now() + 180; audio.blip();
  });
  ui.lines = async (who, arr) => { for (const t of arr) await ui.say(who, t); };
  ui.choose = (who, t, options) => new Promise(res => {
    ui.dialogOpen = true; dlg.classList.remove('hide'); nx.classList.add('hide'); setText(who, t); typing = false; text.textContent = t; ch.innerHTML = ''; sel = 0; resolve = null;
    choiceRes = i => { choiceRes = null; res(i); };
    options.forEach((o, i) => { const b = document.createElement('button'); b.className = 'opt' + (i ? '' : ' sel'); b.textContent = o; b.onclick = e => { e.stopPropagation(); if (performance.now() > lockUntil && choiceRes) { audio.blip(); choiceRes(i); } }; ch.appendChild(b); });
    lockUntil = performance.now() + 350;
    if (document.pointerLockElement) document.exitPointerLock();
  });
  ui.advance = () => {
    if (!ui.dialogOpen || performance.now() < lockUntil) return;
    if (choiceRes) { choiceRes(sel); return; }
    if (typing) { typing = false; text.textContent = full; return; }
    const r = resolve; resolve = null; if (r) r();
  };
  ui.moveSel = d => { if (!choiceRes) return; const n = ch.children.length; ch.children[sel].classList.remove('sel'); sel = (sel + d + n) % n; ch.children[sel].classList.add('sel'); };
  ui.pickNum = i => { if (choiceRes && i < ch.children.length && performance.now() > lockUntil) choiceRes(i); };
  ui.hasChoice = () => !!choiceRes;
  ui.endDialog = () => { ui.dialogOpen = false; dlg.classList.add('hide'); };
  ui.abort = () => { resolve = null; choiceRes = null; typing = false; ui.endDialog(); };
  dlg.addEventListener('click', () => { if (!choiceRes) ui.advance(); });

  let toastT = 0, whisperT = 0;
  ui.toast = (small, big, t = 3.4) => { const e = $('toast'); e.innerHTML = ''; const s = document.createElement('small'); s.textContent = small; e.append(s, big); e.classList.remove('hide'); e.style.opacity = 1; toastT = t; };
  ui.whisper = (t, sec = 7) => { const e = $('whisper'); e.textContent = t; e.style.opacity = 1; whisperT = sec; };
  ui.tick = dt => {
    if (toastT > 0 && (toastT -= dt) <= 0) $('toast').style.opacity = 0;
    if (whisperT > 0 && (whisperT -= dt) <= 0) $('whisper').style.opacity = 0;
  };
  ui.prompt = label => { const e = $('prompt'); if (!label) { e.classList.add('hide'); return; } const t = (document.body.classList.contains('touch') ? '' : '[E]　') + label; if (e.textContent !== t) e.textContent = t; e.classList.remove('hide'); };

  /* 丸い地図：向いている方向が上 */
  const mc = $('map').getContext('2d');
  ui.map = (p, yaw, marks) => {
    const S = 300, k = 3.6;
    mc.clearRect(0, 0, S, S); mc.save(); mc.translate(S / 2, S / 2); mc.rotate(yaw); mc.scale(k, k); mc.translate(-p.x, -p.z);
    mc.fillStyle = 'rgba(222,196,210,.34)'; mc.strokeStyle = 'rgba(222,196,210,.34)';
    mc.beginPath();
    for (const s of W.shapes) if (s.t === 'r') mc.rect(s.x0, s.z0, s.x1 - s.x0, s.z1 - s.z0);
    mc.fill();
    mc.lineCap = 'round';
    for (const s of W.shapes) if (s.t === 'c') { mc.lineWidth = s.w; mc.beginPath(); mc.moveTo(s.ax, s.az); mc.lineTo(s.bx, s.bz); mc.stroke(); }
    for (const m of marks) { mc.fillStyle = m.c; mc.beginPath(); mc.arc(m.x, m.z, m.r, 0, 7); mc.fill(); }
    mc.restore();
    mc.fillStyle = '#ffe9d4'; mc.beginPath(); mc.moveTo(150, 136); mc.lineTo(160, 162); mc.lineTo(150, 156); mc.lineTo(140, 162); mc.closePath(); mc.fill();
    mc.save(); mc.translate(150, 150); mc.rotate(yaw); mc.fillStyle = '#c9a46a'; mc.font = '24px serif'; mc.textAlign = 'center'; mc.fillText('N', 0, -122); mc.restore();
  };
  return ui;
}
