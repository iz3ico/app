/* ===== 会話エンジン：シナリオ書式の解釈、表示、オート・スキップ・ログ ===== */
const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const store = {
  get(k, d) { try { const v = localStorage.getItem('sls_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('sls_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};
const META = Object.assign({ read: {}, cg: {}, ev: {}, end: {}, cleared: false }, store.get('meta', {}));
const saveMeta = () => store.set('meta', META);
const CFG = Object.assign({ bgm: .7, se: .8, speed: 28, auto: 1.0, skipAll: false }, store.get('cfg', {}));
const saveCfg = () => { store.set('cfg', CFG); AU.setVol(CFG.bgm, CFG.se); };

/* シナリオ登録： SC`::id …` の形でまとめて書く */
const SCN = {};
function SC(src) {
  let id = null;
  const raw = Array.isArray(src) ? src.join('') : src;
  raw.split('\n').forEach(line => {
    const l = line.trim();
    if (!l) return;
    if (l.startsWith('::')) { const [name, ...title] = l.slice(2).trim().split(/\s+/); id = name; SCN[id] = { id, title: title.join(' '), lines: [] }; }
    else if (id) SCN[id].lines.push(l);
  });
}
const WHO = { ma: 'masaomi', ge: 'genzo', so: 'soichiro', ch: 'charlie', ha: 'hanako', fu: 'fumi', me: 'chiyo', st: 'staff' };
const SHORT = { ma: '雅臣', ge: '源三', so: '宗一郎', ch: 'チャーリー', ha: '華子', fu: 'ふみ' };
const KEYS = ['ma', 'ge', 'so', 'ch', 'ha', 'fu'];
const LINE = /^(ma|ge|so|ch|ha|fu|me|st|all|x)(?:\.(\w+))?:\s*(.*)$/;

const VN = (() => {
  let shown = [], exprs = {}, waiter = null, typing = null, auto = false, skip = false, log = [], bgNow = ['entrance', 'day'], cgNow = null, hidden = false, autoTimer = 0;
  let glassesUp = false;
  const nameOf = (k) => k === 'me' ? G.S.name : k === 'st' ? '高橋さん' : k === 'all' ? 'みんな' : k === 'x' ? '？？？' : SHORT[k];
  const fill = (s) => s.replace(/\{n\}/g, G.S.name).replace(/\{f\}/g, G.S.family);

  function bg(id, tod) {
    tod = tod || G.tod();
    if (bgNow[0] === id && bgNow[1] === tod && $('#bg').firstChild) return;
    bgNow = [id, tod];
    const holder = $('#bg'), d = el('div', 'bgl', BG.html(id, tod));
    holder.appendChild(d);
    requestAnimationFrame(() => d.classList.add('on'));
    setTimeout(() => { while (holder.children.length > 1) holder.firstChild.remove(); }, 650);
  }
  function layout() {
    const n = shown.length, pos = { 1: [50], 2: [29, 71], 3: [19, 50, 81], 4: [14, 38, 62, 86] }[n] || [];
    shown.forEach((id, i) => { const e = $(`#sprites [data-id="${id}"]`); if (e) e.style.left = pos[i] + '%'; });
    $('#sprites').dataset.n = n;
  }
  function show(id, expr) {
    expr = expr || exprs[id] || 'normal';
    let e = $(`#sprites [data-id="${id}"]`);
    const key = expr + (id === 'masaomi' && glassesUp ? 'G' : '');
    if (!e) { e = el('div', Art.PHOTO[id] ? 'sp photo enter' : 'sp enter'); e.dataset.id = id; $('#sprites').appendChild(e); shown.push(id); if (shown.length > 4) hide(shown[0]); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.remove('enter'))); }
    if (e.dataset.key !== key) { e.innerHTML = Art.html(id, expr, { crop: 'waist', glassesUp: id === 'masaomi' && glassesUp }); e.dataset.key = key; }
    exprs[id] = expr; layout();
  }
  function hide(id) {
    const list = id === 'all' ? shown.slice() : [id];
    list.forEach(x => { const e = $(`#sprites [data-id="${x}"]`); if (e) e.remove(); delete exprs[x]; });
    shown = shown.filter(x => !list.includes(x)); layout();
  }
  function cg(id) {
    const box = $('#cg');
    if (!id || id === 'off') { cgNow = null; box.classList.remove('on'); setTimeout(() => { if (!cgNow) box.innerHTML = ''; }, 600); return; }
    cgNow = id; box.innerHTML = BG.cgFrame(id); box.classList.add('on');
    META.cg[id] = 1; saveMeta();
  }
  function fx(kind) {
    const s = $('#stage');
    if (kind === 'shake') { s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); }
    else if (kind === 'flash') { const f = el('div', 'flash'); s.appendChild(f); setTimeout(() => f.remove(), 700); }
    else if (kind === 'hearts' || kind === 'sakura') { const c = el('div', 'hearts'); for (let i = 0; i < 18; i++) { const h = el('i', '', kind === 'hearts' ? '♥' : '❀'); h.style.left = Math.random() * 100 + '%'; h.style.animationDelay = Math.random() * .9 + 's'; h.style.fontSize = 18 + Math.random() * 30 + 'px'; c.appendChild(h); } s.appendChild(c); setTimeout(() => c.remove(), 3600); }
  }
  async function big(text) {
    const t = el('div', 'telop', `<span>${fill(text)}</span>`);
    $('#stage').appendChild(t); AU.se('don'); fx('shake');
    await G.wait(skip ? 200 : 1500); t.classList.add('out'); await G.wait(skip ? 60 : 260); t.remove();
  }
  function face(k, expr) {
    const f = $('#face');
    if (k === 'me') { f.innerHTML = Art.html('chiyo', expr || 'normal', { crop: 'face', par: 'xMidYMid slice' }); f.hidden = false; } else f.hidden = true;
  }

  function say(k, expr, text) {
    text = fill(text);
    const who = k ? nameOf(k) : '';
    G.n++;
    if (k && WHO[k] && k !== 'me') show(WHO[k], expr);
    if (G.ff > 0) { G.ff--; return Promise.resolve(); }   // 読み込み時の早送り
    $('#sprites').querySelectorAll('.sp').forEach(e => e.classList.toggle('dim', !!k && !!WHO[k] && k !== 'me' && e.dataset.id !== WHO[k]));
    face(k, expr);
    log.push([who, text]); if (log.length > 200) log.shift();
    const key = hash(who + text), wasRead = META.read[key]; META.read[key] = 1;
    const box = $('#textbox'), nm = $('#name'), tx = $('#text');
    box.hidden = false; nm.textContent = who; nm.hidden = !who; nm.dataset.k = k || '';
    tx.classList.toggle('narr', !k);
    tx.textContent = text; G.onLine(); tx.textContent = '';
    return new Promise(resolve => {
      let i = 0;
      const done = () => { clearInterval(typing); typing = null; tx.textContent = text; $('#next').hidden = false; if (auto) autoTimer = setTimeout(finish, (900 + text.length * 70) * CFG.auto); };
      const finish = () => { clearTimeout(autoTimer); clearInterval(typing); typing = null; waiter = null; resolve(); };
      waiter = () => { if (typing) done(); else finish(); };
      waiter.arm = () => { if (!typing) autoTimer = setTimeout(finish, (900 + text.length * 70) * CFG.auto); };
      waiter.skip = finish;
      $('#next').hidden = true; tx.textContent = '';
      if (skip && (wasRead || CFG.skipAll)) { tx.textContent = text; autoTimer = setTimeout(finish, 45); return; }
      if (skip) setSkip(false);
      typing = setInterval(() => { i += 1; tx.textContent = text.slice(0, i); if (i >= text.length) done(); }, CFG.speed);
    });
  }
  function advance() {
    if (hidden) { hidden = false; $('#ui').classList.remove('hide'); return; }
    if (skip) { setSkip(false); return; }
    if (waiter) { clearTimeout(autoTimer); AU.se('page'); waiter(); }
  }
  function setAuto(v) { auto = v; $('#btnAuto').classList.toggle('on', v); clearTimeout(autoTimer); if (v && waiter && waiter.arm) waiter.arm(); }
  function setSkip(v) { skip = v; $('#btnSkip').classList.toggle('on', v); if (v && waiter && waiter.skip) { clearTimeout(autoTimer); waiter.skip(); } }
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

  function choose(opts, title) {
    setSkip(false);
    return G.input(() => new Promise(resolve => {
      const box = $('#choices'); box.innerHTML = ''; box.hidden = false;
      if (title) box.appendChild(el('div', 'qtitle', fill(title)));
      opts.forEach((o, i) => { const b = el('button', 'choice', fill(o)); b.onclick = (ev) => { ev.stopPropagation(); AU.se('choice'); box.hidden = true; log.push(['▶ 選択', fill(o)]); resolve(i); }; box.appendChild(b); });
    }));
  }

  /* 1シーンを実行する */
  async function run(id) {
    const sc = SCN[id];
    if (!sc) { console.warn('scene not found', id); return; }
    const L = sc.lines;
    const labels = {}; L.forEach((l, i) => { if (l.startsWith('@label ')) labels[l.slice(7).trim()] = i; });
    let i = 0, guard = 0;
    while (i < L.length && guard++ < 2000) {
      const l = L[i];
      if (l.startsWith('*')) {
        if (l === '*end') { i++; continue; }
        // 選択肢のかたまりを集める
        const opts = []; let j = i;
        while (j < L.length && L[j] !== '*end') { if (L[j].startsWith('* ')) opts.push({ t: L[j].slice(2), body: [] }); else opts[opts.length - 1].body.push(L[j]); j++; }
        const k = await choose(opts.map(o => o.t));
        for (const b of opts[k].body) { const r = await exec(b); if (r && r.goto) { j = labels[r.goto] ?? j; break; } if (r === 'end') return; }
        i = j + 1; continue;
      }
      const r = await exec(l);
      if (r === 'end') return;
      if (r && r.goto) { i = labels[r.goto] ?? L.length; continue; }
      i++;
    }
  }
  async function exec(l) {
    if (l[0] !== '@') {
      const m = l.match(LINE);
      if (m) await say(m[1], m[2], m[3]); else await say(null, null, l);
      return;
    }
    const [cmd, ...a] = l.slice(1).split(/\s+/), rest = l.slice(cmd.length + 2);
    switch (cmd) {
      case 'bg': $('#textbox').hidden = true; hide('all'); cg(); bg(a[0], a[1]); await G.wait(skip ? 30 : 380); break;
      case 'bgm': AU.bgm(a[0] === 'stop' ? null : a[0]); break;
      case 'duck': AU.setDuck(+a[0]); break;
      case 'se': if (G.ff <= 0) AU.se(a[0]); break;
      case 'show': show(a[0], a[1]); break;
      case 'hide': hide(a[0]); break;
      case 'cg': $('#textbox').hidden = true; cg(a[0]); if (a[0] !== 'off' && G.ff <= 0) { AU.se('kira'); await G.wait(skip ? 60 : 1100); } break;
      case 'big': if (G.ff <= 0) await big(rest); break;
      case 'fx': if (G.ff <= 0) fx(a[0]); break;
      case 'wait': await G.wait(skip ? 40 : +a[0]); break;
      case 'aff': G.addAff(a[0], +a[1]); break;
      case 'flag': if (!G.replay || a[0].startsWith('end_')) G.S.flags[a[0]] = 1; break;
      case 'glasses': glassesUp = a[0] === 'on'; if (shown.includes('masaomi')) show('masaomi'); break;
      case 'get': G.getItem(a[0]); break;
      case 'label': break;
      case 'goto': return { goto: a[0] };
      case 'ifflag': if (G.S.flags[a[0]]) return { goto: a[1] }; break;
      case 'ifaff': if (G.S.aff[a[0]] >= +a[1]) return { goto: a[2] }; break;
      case 'end': return 'end';
    }
  }
  function reset() { setSkip(false); setAuto(false); waiter = null; clearTimeout(autoTimer); clearInterval(typing); typing = null; glassesUp = false; hide('all'); cg(); $('#textbox').hidden = true; $('#choices').hidden = true; $('#face').hidden = true; AU.setDuck(1); }
  return { bg, show, hide, cg, fx, big, say, choose, run, advance, setAuto, setSkip, reset, fill,
    get auto() { return auto; }, get skip() { return skip; }, get log() { return log; },
    hideUI() { hidden = true; $('#ui').classList.add('hide'); } };
})();
