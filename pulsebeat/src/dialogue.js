// DialogueManager：字幕と読み上げ、話している人物の口と表情
import { el } from './ui.js';
import { LOOKS } from './people.js';
export class DialogueManager {
  constructor(root, save, audio) {
    this.save = save; this.audio = audio; this.actorOf = () => null;
    this.box = el(`<div id="sub" hidden><b></b><div></div><i>タップ / Enter で次へ</i></div>`); root.append(this.box);
    this.box.addEventListener('click', () => this.next());
    addEventListener('keydown', e => { if (this.box.hidden) return; if (e.code === 'Enter' || (e.code === 'KeyE' && !(this.opts && this.opts.auto))) { e.preventDefault(); e.stopImmediatePropagation(); this.next(); } }, true);
    this.queue = null; this.paused = false;
    if (window.speechSynthesis) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); }
  }
  _speak(text, look) {
    if (!this.save.s.speech || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    try {
      speechSynthesis.cancel(); const clean = text.replace(/（[^）]*）/g, ''); if (!clean.trim()) return;
      const u = new SpeechSynthesisUtterance(clean); u.lang = 'ja-JP'; const v = speechSynthesis.getVoices().filter(v => /^ja/i.test(v.lang));
      if (v.length) { const male = v.find(x => /otoya|ichiro|keita|hattori|male/i.test(x.name) && !/female/i.test(x.name)); u.voice = look.voice.male && male ? male : v[0]; }
      u.pitch = look.voice.male && !(u.voice && /otoya|ichiro|keita|hattori/i.test(u.voice.name)) ? look.voice.pitch * .7 : look.voice.pitch; u.rate = look.voice.rate * 1.05; u.volume = this.save.s.voice; speechSynthesis.speak(u);
    } catch (e) { }
  }
  // lines: [[話し手, 文, 表情]]  radio=無線の声  auto=自動で送る
  say(lines, { radio = false, auto = false } = {}) {
    this.cancel();
    return new Promise(res => { this.queue = lines.slice(); this.opts = { radio, auto }; this.done = res; this._show(); });
  }
  _show() {
    clearTimeout(this.timer);
    const line = this.queue && this.queue.shift();
    if (!line) return this._end();
    const [who, text, mood = 'neutral'] = line, L = LOOKS[who], radio = this.opts.radio || who === 'shiraishi' && !this.actorOf(who);
    const b = this.box; b.hidden = false; b.querySelector('b').textContent = (radio ? '📻 無線　' : '') + L.name; b.querySelector('b').className = radio ? 'radio' : '';
    const d = b.querySelector('div'); d.textContent = this.save.s.subtitles ? text : '（字幕オフ）';
    const actor = this.actorOf(who); const dur = 1.2 + text.length * .14;
    if (actor) { actor.speaking = Math.min(dur - .9, text.length * .13); actor.setMood(mood); }
    if (radio) this.audio.radio(true);
    this._speak(text, L); this.shownAt = performance.now();
    if (this.opts.auto) this._arm((dur + 1.3) * 1000);
  }
  _arm(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => { if (this.paused) return this._arm(600); this._show(); }, ms); }
  next() { if (!this.queue || performance.now() - this.shownAt < 220) return; this._show(); }
  _end() { this.box.hidden = true; clearTimeout(this.timer); if (window.speechSynthesis) speechSynthesis.cancel(); const d = this.done; this.queue = null; this.done = null; d && d(); }
  cancel() { const d = this.done; this.done = null; d && d(); this.queue = null; clearTimeout(this.timer); this.box.hidden = true; try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { } }
}
