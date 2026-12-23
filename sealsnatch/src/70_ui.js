/* ================= 画面の文字とボタン ================= */
const $ = id => document.getElementById(id);
function word(text, kind, size) {       // ふちどり二重のぷっくり文字
  const n = [...text].length, w = Math.max(360, size * (kind === 'jp' ? 1.06 : .68) * n + 120);
  const fill = { ready: '#ffffff', snatch: 'url(#gP)', tug: 'url(#gY)', win0: 'url(#gB)', win1: 'url(#gP)' };
  const k = kind.split(' ')[0];
  const col = k === 'ready' ? ['#3f6fd0', '#bcd9ff'] : k === 'snatch' || k === 'win1' ? ['#ffffff', '#e2557f'] : k === 'tug' ? ['#ffffff', '#e08a1e'] : ['#ffffff', '#3f6fd0'];
  const t = (stroke, sw, extra = '') => `<text x="${w / 2}" y="${size * .98}" text-anchor="middle" font-size="${size}" style="paint-order:stroke" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" ${extra}>${text}</text>`;
  const ticks = x => [-1, 0, 1].map(i => `<path d="M${x} ${size * .62 + i * size * .26}l${x < w / 2 ? -34 : 34} ${i * 13}" stroke="${k === 'ready' ? '#fff' : '#ffd34d'}" stroke-width="${i ? 11 : 14}" stroke-linecap="round"/>`).join('');
  return `<svg viewBox="0 0 ${w} ${size * 1.34}" style="--w:${w}">
    <defs><linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9dbb"/><stop offset="1" stop-color="#f0527f"/></linearGradient>
    <linearGradient id="gY" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd966"/><stop offset="1" stop-color="#ff9f2e"/></linearGradient>
    <linearGradient id="gB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7db4ff"/><stop offset="1" stop-color="#3f6fd0"/></linearGradient></defs>
    ${ticks(46)}${ticks(w - 46)}
    ${t(col[1], size * .26, `fill="${col[1]}"`)}${t(col[0], size * .14, `fill="${fill[k] || '#fff'}"`)}</svg>`;
}
const UI = {
  big(kind, who) {
    const top = $('bigTop'), bot = $('bigBot');
    if (kind === 'ready') { top.innerHTML = word('READY…', 'ready', 124); bot.innerHTML = ''; }
    else if (kind === 'snatch') { bot.innerHTML = word('SNATCH!', 'snatch', 150); }
    else if (kind === 'tug') { top.innerHTML = word('ひっぱりあい！', 'tug jp', 92); bot.innerHTML = ''; }
    else if (kind === 'win') { top.innerHTML = word(who + ' の かち！', 'win' + (G.winner) + ' jp', 92); bot.innerHTML = ''; }
    else { top.innerHTML = ''; bot.innerHTML = ''; }
  },
  sub(s) { $('sub').textContent = s; $('sub').style.display = s ? '' : 'none'; },
  round() { $('round').textContent = 'ROUND ' + G.round; },
  scores(w) {
    for (const i of [0, 1]) {
      $('name' + i).textContent = pname(i);
      $('win' + i).textContent = 'WIN ' + G.score[i];
      $('pips' + i).innerHTML = Array.from({ length: opt.wins }, (_, k) => `<i class="${k < G.score[i] ? 'on' : ''}"></i>`).join('');
    }
    if (w !== undefined) { const e = $('p' + w); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
    for (const i of [0, 1]) {
      const b = $('btn' + i);
      b.classList.toggle('cpu', isCPU(i));
      b.querySelector('b').textContent = TOUCH ? 'TAP' : (i ? 'L' : 'A');
    }
  },
  times(ts, w) {
    for (const i of [0, 1]) {
      const e = $('time' + i);
      e.textContent = ts[i] === null ? '' : ts[i].toFixed(3) + ' 秒';
      e.classList.toggle('best', w === i);
    }
  },
  tap(p) { const e = $('btn' + p); e.classList.add('down'); setTimeout(() => e.classList.remove('down'), 80); },
  gauge(on, v = 0, time = 0, sudden) {
    $('gauge').style.display = on ? '' : 'none';
    if (!on) return;
    $('knob').style.left = (50 + clamp(v, -1, 1) * 46) + '%';
    $('gtime').textContent = sudden ? '！' : Math.max(0, time).toFixed(1);
  },
  flash() { const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); },
  hideMenus() { $('menu').hidden = true; $('end').hidden = true; },
  matchEnd(w) {
    UI.big(null); UI.sub(''); seals[w].setMood('champ'); seals[w].moodT = 0;
    $('endTitle').innerHTML = word(pname(w) + ' ゆうしょう！', 'win' + w + ' jp', 84);
    $('endScore').textContent = `${G.score[0]} － ${G.score[1]}`;
    $('end').hidden = false;
  },
};

/* 魚を取った瞬間のきらきらや、汗マーク */
const Fx = (() => {
  const tex = draw => canvasTex(96, 96, draw);
  const star = tex(g => { g.translate(48, 48); g.fillStyle = '#fff'; g.strokeStyle = '#ffc93c'; g.lineWidth = 7; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 12 : 42, a = i * Math.PI / 4; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); g.fill(); });
  const drop = tex(g => { g.fillStyle = '#8fd0ff'; g.strokeStyle = '#2f6fc4'; g.lineWidth = 6; g.beginPath(); g.moveTo(48, 8); g.bezierCurveTo(62, 38, 76, 48, 74, 64); g.arc(48, 62, 26, 0, Math.PI); g.bezierCurveTo(20, 48, 34, 38, 48, 8); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(38, 62, 6, 10, .4, 0, 7); g.fill(); });
  const bang = tex(g => { g.font = '900 82px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#fff'; g.fillStyle = '#e2557f'; g.strokeText('!!', 48, 52); g.fillText('!!', 48, 52); });
  const list = [];
  function add(map, x, y, z, size, life, vx = 0, vy = 0, g = 0) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }));
    s.position.set(x, y, z); s.scale.setScalar(size); scene.add(s); list.push({ s, size, life, age: 0, vx, vy, g });
  }
  let prev = '', acc = 0;
  return {
    update(dt) {
      const st = G.state;
      if (st !== prev) {
        if (st === 'result' || st === 'tug') {
          const p = fish.group.position, x = st === 'tug' ? 0 : p.x;
          for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + rand(.4); add(star, x, .7, 1.3, rand(.14, .3), rand(.35, .6), Math.cos(a) * rand(2, 3.6), Math.sin(a) * rand(1.6, 3), 3); }
        }
        if (st === 'result') { const l = 1 - G.winner; add(bang, (l ? 1 : -1) * (SEP - .5), 2.05, .5, .55, .9, 0, .12); }
        prev = st;
      }
      acc += dt;
      if (st === 'result' && acc > .22) {
        acc = 0; const w = G.winner, l = 1 - w;
        add(star, (w ? 1 : -1) * (SEP - .5) + rand(-1.2, 1.2), rand(1.2, 2.3), .9, rand(.14, .26), .7, 0, .3);
        if (G.t > 1 && G.t < 2.4) add(drop, (l ? 1 : -1) * (SEP - 1.0), 1.5, 1.2, .24, .7, (l ? -1 : 1) * .2, -.45);
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const q = list[i]; q.age += dt;
        q.vy -= q.g * dt; q.s.position.x += q.vx * dt; q.s.position.y += q.vy * dt;
        q.s.scale.setScalar(q.size * Math.min(1, q.age * 12) * (1 - smooth(.6, 1, q.age / q.life) * .7));
        q.s.material.opacity = 1 - smooth(.7, 1, q.age / q.life);
        if (q.age >= q.life) { scene.remove(q.s); q.s.material.dispose(); list.splice(i, 1); }
      }
    },
  };
})();
