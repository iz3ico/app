// キーボード・マウス・タッチ・ゲームパッドをまとめる。視点は「指やマウスを右へ → 右を向く」。
import { clamp } from './util.js';
import { Pad, BTN } from './pad.js';

export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.pressed = new Set();
    this.lookX = 0; this.lookY = 0; this.fire = false; this.firePulse = false; this.zoomHold = false; this.wheel = 0; this.stick = { x: 0, y: 0 };
    this.touchMode = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && innerWidth < 1100;
    this.enabled = false; this.sens = 1; this.invertY = false; this.locked = false; this.drag = false;
    this.onLockLost = null;
    this.pad = new Pad(); this.usingPad = false; this.padRun = false; this.nav = null; this.onPadPress = null;
    // マウスや指を使ったら、画面の表示をそちら向けに戻す
    addEventListener('mousedown', () => this.setPad(false), true);
    addEventListener('mousemove', e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) this.setPad(false); }, true);
    addEventListener('touchstart', () => this.setPad(false), { capture: true, passive: true });
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.enabled) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.fire = false; this.zoomHold = false; });
    el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { if (this.enabled && Math.abs(e.deltaY) > 2) this.wheel = Math.sign(e.deltaY); }, { passive: true });
    el.addEventListener('mousedown', e => {
      if (!this.enabled || this.touchMode) return;
      if (!this.locked) { this.lock(); this.drag = true; return; }
      if (e.button === 0) { this.fire = true; this.firePulse = true; }
      if (e.button === 2) this.zoomHold = true;
    });
    addEventListener('mouseup', e => { if (e.button === 0) { this.fire = false; this.drag = false; } if (e.button === 2) this.zoomHold = false; });
    addEventListener('mousemove', e => {
      if (!this.enabled) return;
      if (this.locked || this.drag) {
        const mx = clamp(e.movementX, -300, 300), my = clamp(e.movementY, -300, 300);
        this.lookX += mx * 0.0022 * this.sens; this.lookY += my * 0.0022 * this.sens;
      }
    });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked; this.locked = document.pointerLockElement === el;
      if (was && !this.locked) { this.fire = false; if (this.enabled) this.onLockLost?.(); }
    });
    this.setupTouch();
  }
  lock() { try { const p = this.el.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* 使えない画面ではドラッグで見回す */ } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  setupTouch() {
    const ui = document.getElementById('touch');
    const base = document.getElementById('stickBase'), knob = document.getElementById('stickKnob');
    let moveId = null, ox = 0, oy = 0; const looks = new Map();
    const start = e => {
      this.touchMode = true; document.body.classList.add('touching');
      if (!this.enabled) return;
      for (const t of e.changedTouches) {
        const btn = t.target.closest?.('[data-btn]');
        if (btn) {
          const b = btn.dataset.btn;
          if (b === 'fire') { this.fire = true; this.firePulse = true; looks.set(t.identifier, { x: t.clientX, y: t.clientY, fire: true }); }
          else if (b === 'crouch') this.pressed.add('KeyC');
          else if (b === 'jump') this.pressed.add('Space');
          else if (b === 'use') this.pressed.add('KeyE');
          else if (b === 'swap') this.pressed.add('KeyQ');
          else if (b === 'recharge') this.pressed.add('KeyR');
          else if (b === 'zoom') this.pressed.add('KeyZ');
          else if (b === 'run') { this.runToggle = !this.runToggle; btn.classList.toggle('on', this.runToggle); }
          continue;
        }
        if (t.clientX < innerWidth * 0.42 && moveId === null) {
          moveId = t.identifier; ox = t.clientX; oy = t.clientY;
          base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.classList.add('on');
        } else looks.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
      e.preventDefault();
    };
    const move = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === moveId) {
          let dx = t.clientX - ox, dy = t.clientY - oy; const l = Math.hypot(dx, dy), m = 56;
          if (l > m) { dx *= m / l; dy *= m / l; }
          knob.style.transform = `translate(${dx}px,${dy}px)`;
          this.stick.x = dx / m; this.stick.y = dy / m;
        } else {
          const p = looks.get(t.identifier); if (!p) continue;
          this.lookX += (t.clientX - p.x) * 0.0046 * this.sens; this.lookY += (t.clientY - p.y) * 0.0042 * this.sens;
          p.x = t.clientX; p.y = t.clientY;
        }
      }
      e.preventDefault();
    };
    const end = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === moveId) { moveId = null; this.stick.x = this.stick.y = 0; knob.style.transform = ''; base.classList.remove('on'); }
        const p = looks.get(t.identifier); if (p?.fire) this.fire = false;
        looks.delete(t.identifier);
      }
    };
    const opt = { passive: false };
    ui.addEventListener('touchstart', start, opt); ui.addEventListener('touchmove', move, opt);
    ui.addEventListener('touchend', end, opt); ui.addEventListener('touchcancel', end, opt);
    this.releaseAll = () => { moveId = null; looks.clear(); this.stick.x = this.stick.y = 0; knob.style.transform = ''; base.classList.remove('on'); this.fire = false; this.firePulse = false; this.zoomHold = false; this.wheel = 0; this.keys.clear(); };
    // ダブルタップ拡大を防ぐ
    document.addEventListener('dblclick', e => e.preventDefault(), opt);
    document.addEventListener('gesturestart', e => e.preventDefault(), opt);
  }

  // 1フレーム分の移動入力(前後 f、左右 s)
  poll(dt) {
    let f = 0, s = 0, run = false;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) f += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) f -= 1;
    if (k.has('KeyD')) s += 1;
    if (k.has('KeyA')) s -= 1;
    if (k.has('ArrowRight')) this.lookX += 2.2 * dt * this.sens;
    if (k.has('ArrowLeft')) this.lookX -= 2.2 * dt * this.sens;
    run = k.has('ShiftLeft') || k.has('ShiftRight') || !!this.runToggle;
    if (this.stick.x || this.stick.y) { s += this.stick.x; f -= this.stick.y; if (Math.hypot(this.stick.x, this.stick.y) > 0.98 && -this.stick.y > 0.8) run = true; }
    let fire = this.fire || this.firePulse || k.has('KeyF'), zoom = this.zoomHold; this.firePulse = false;
    const pad = this.pad.read();
    let wheel = this.wheel;
    if (pad) {
      if (pad.active) this.setPad(true);
      if (['A', 'B', 'X', 'Y', 'MENU', 'RT'].some(k => pad.edge(BTN[k]))) this.onPadPress?.();
      // メニューが出ている間はメニュー操作だけ
      if (this.usingPad && this.nav?.update(pad, dt)) { this.padRun = false; }
      else {
        s += pad.l.x; f -= pad.l.y;
        // 右スティック:少し倒すとゆっくり、大きく倒すと速く
        const k = pad.r.m ** 0.7;
        this.lookX += pad.r.x * k * 2.9 * dt * this.sens; this.lookY += pad.r.y * k * 2.1 * dt * this.sens;
        if (pad.down(BTN.RT)) fire = true;
        if (pad.down(BTN.LT)) zoom = true;
        // 左スティック押し込みで走る。スティックを戻すまで続く
        if (pad.edge(BTN.LS)) this.padRun = !this.padRun;
        if (pad.l.m < 0.3 && !pad.down(BTN.LS)) this.padRun = false;
        if (this.padRun) run = true;
        const press = (i, ...codes) => { if (pad.edge(i)) for (const c of codes) this.pressed.add(c); };
        press(BTN.A, 'Space', 'PadA'); press(BTN.B, 'KeyC'); press(BTN.X, 'KeyE', 'KeyR'); press(BTN.Y, 'KeyQ'); press(BTN.RS, 'KeyV'); press(BTN.MENU, 'Escape'); press(BTN.VIEW, 'Escape');
        if (pad.edge(BTN.RB) || pad.edge(BTN.RIGHT)) wheel = 1;
        if (pad.edge(BTN.LB) || pad.edge(BTN.LEFT)) wheel = -1;
      }
    }
    const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
    const out = { f, s, run, fire, zoom, wheel, lookX: this.lookX, lookY: this.lookY * (this.invertY ? -1 : 1) };
    this.wheel = 0;
    this.lookX = this.lookY = 0;
    return out;
  }
  setPad(on) {
    if (on === this.usingPad) return;
    this.usingPad = on; document.body.classList.toggle('pad', on);
    if (on) { this.releaseAll?.(); if (this.nav) this.nav.fresh = true; } else this.nav?.clear();
  }
  take(code) { const h = this.pressed.has(code); this.pressed.delete(code); return h; }
  endFrame() { this.pressed.clear(); }
}
