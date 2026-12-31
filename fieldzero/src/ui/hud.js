// 試合中の表示。
import { TEAM } from '../chars/human.js';
const $ = s => document.querySelector(s);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class Hud {
  constructor() {
    this.root = $('#hud'); this.centerT = 0; this.last = {};
    this.el = {
      red: $('#sRed b'), blue: $('#sBlue b'), redL: $('#sRed small'), blueL: $('#sBlue small'), time: $('#clock b'), timeL: $('#clock small'), clock: $('#clock'),
      tag: $('#teamTag'), dot: $('#statusDot'), st: $('#statusBox b'), sub: $('#statusBox small'), charge: $('#chargeBar i'), chargeBox: $('#chargeBox'),
      gName: $('#gName'), gAmmo: $('#gAmmo'), gMax: $('#gMax'), gSlots: $('#gSlots'), scope: $('#scope'), cross: $('#cross'),
      obj: $('#objective'), arrow: $('#arrow'), objText: $('#objText'), center: $('#center'), cb: $('#center b'), cs: $('#center span'),
      wait: $('#wait'), waitS: $('#wait span'), notes: $('#notes'), feed: $('#feed'), marker: $('#marker'),
    };
  }
  set(el, v) { if (this.last[el] !== v) { this.last[el] = v; this.el[el].textContent = v; } }
  show(v) { this.root.classList.toggle('hidden', !v); if (!v) this.el.scope.classList.remove('on'); }
  setup({ mode, teamId, practice, goal }) {
    this.last = {}; const t = TEAM[teamId]; this.mode = mode;
    this.el.tag.innerHTML = practice ? `PRACTICE<small>${mode.jp}</small>` : `${t.name} TEAM<small>${mode.name}${goal ? `　${goal}本先取` : ''}</small>`;
    this.el.redL.textContent = practice ? 'TARGETS' : teamId === 0 ? 'RED ●' : 'RED';
    this.el.blueL.textContent = practice ? 'SCORE' : teamId === 1 ? 'BLUE ●' : 'BLUE';
    this.el.notes.innerHTML = ''; this.el.feed.innerHTML = ''; this.el.obj.classList.add('hidden'); this.wait(null); this.el.center.classList.remove('on');
  }
  update(s) {
    if (s.practice) { this.set('red', s.practice.targets); this.set('blue', s.practice.score); this.set('timeL', 'ELAPSED'); }
    else { this.set('red', s.scores[0]); this.set('blue', s.scores[1]); this.set('timeL', this.mode.goal && this.mode.time === 75 ? `ROUND ${s.round}` : 'TIME'); }
    this.set('time', clock(Math.ceil(s.time)));
    this.el.clock.classList.toggle('low', !s.practice && s.time <= 30);
    this.set('st', s.state);
    this.set('sub', s.practice ? `発射 ${s.practice.shots}` : `残り  RED ${s.alive[0]}　BLUE ${s.alive[1]}`);
    this.el.dot.classList.toggle('no', !s.ok);
    const o = s.objective;
    this.el.obj.classList.toggle('hidden', !o);
    if (o) { this.set('objText', `${o.text}　${o.dist}m`); this.el.arrow.style.transform = `rotate(${o.angle}rad)`; }
    if (this.centerT > 0 && performance.now() > this.centerT) { this.centerT = 0; this.el.center.classList.remove('on'); }
  }
  // 装備の名前・残り(架空の表示)・持ち替えの一覧
  weapon(w) {
    this.set('gName', w.name);
    this.set('gAmmo', w.kind === 'swing' ? '∞' : String(w.ammo)); this.set('gMax', w.kind === 'swing' ? '' : `/ ${w.max}`);
    this.el.charge.style.width = (w.progress * 100).toFixed(0) + '%';
    this.el.chargeBox.classList.toggle('empty', w.recharging || (w.kind !== 'swing' && w.ammo === 0));
    const sig = w.slots.join() + w.index;
    if (this.last.sig !== sig) {
      this.last.sig = sig; this.el.gSlots.innerHTML = '';
      const list = w.count <= 2 ? w.slots.map((n, i) => [i + 1, n, i === w.index]) : [['', `${w.index + 1} / ${w.count}　全装備を試せます`, true]];
      for (const [k, n, on] of list) { const s = document.createElement('span'); s.textContent = k ? `${k} ${n}` : n; if (on) s.className = 'on'; this.el.gSlots.appendChild(s); }
    }
    this.el.scope.classList.toggle('on', w.zoomed); this.el.cross.classList.toggle('hidden', w.zoomed || w.kind === 'swing'); this.el.cross.classList.toggle('aim', w.aiming);
    document.querySelector('[data-btn=zoom]').classList.toggle('hidden', !w.zoom);
    document.querySelector('[data-btn=recharge]').classList.toggle('hidden', w.kind !== 'shot');
  }
  center(title, sub, ms = 1200) { this.el.cb.textContent = title; this.el.cs.textContent = sub || ''; this.el.center.classList.add('on'); this.centerT = performance.now() + ms; }
  notify(text, cls = '') { const d = document.createElement('div'); d.className = cls; d.textContent = text; this.el.notes.appendChild(d); while (this.el.notes.children.length > 3) this.el.notes.firstChild.remove(); setTimeout(() => d.remove(), 2300); }
  feed(a, ta, b, tb) { const d = document.createElement('div'); d.innerHTML = `<span class="t${ta}"></span> ▸ <span class="t${tb}"></span>`; d.children[0].textContent = a; d.children[1].textContent = b; this.el.feed.appendChild(d); while (this.el.feed.children.length > 4) this.el.feed.firstChild.remove(); setTimeout(() => d.remove(), 4100); }
  wait(text) { this.el.wait.classList.toggle('hidden', !text); if (text) this.set('waitS', text); else this.last.waitS = null; }
  hit(by) { this.center('HIT', by ? `${by} に当てられた` : '', 1500); }
  hitMarker() { const m = this.el.marker; m.classList.remove('on'); void m.offsetWidth; m.classList.add('on'); }
}
