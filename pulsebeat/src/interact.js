// InteractionManager：近くて視線の先にある対象を選んで実行。目印の光も出す
import * as THREE from 'three';
import { canvasTex } from './materials.js';
import { isTouch } from './util.js';
export class InteractionManager {
  constructor(scene, ui, audio) {
    this.scene = scene; this.ui = ui; this.audio = audio; this.items = []; this.best = null; this.enabled = true;
    this.tex = canvasTex(64, 64, g => { g.translate(32, 32); g.rotate(Math.PI / 4); g.fillStyle = 'rgba(79,180,255,.35)'; g.fillRect(-17, -17, 34, 34); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(-13, -13, 26, 26); g.fillStyle = '#ff5263'; g.fillRect(-5, -5, 10, 10); }, { repeat: false });
    addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat) this.use(); });
    ui.hud.querySelector('#prompt').addEventListener('click', () => this.use());
  }
  // {at: Vector3 | () => Vector3, label, r, angle, once, marker, onUse}
  add(it) {
    it.r ??= 2.2; it.marker ??= true;
    if (it.marker) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, depthTest: false, transparent: true, toneMapped: false })); s.renderOrder = 20; s.scale.setScalar(.14); this.scene.add(s); it.sprite = s; }
    this.items.push(it); return it;
  }
  remove(it) { const i = this.items.indexOf(it); if (i >= 0) this.items.splice(i, 1); if (it.sprite) { this.scene.remove(it.sprite); it.sprite.material.dispose(); it.sprite = null; } }
  clear() { [...this.items].forEach(i => this.remove(i)); this.best = null; this.ui.prompt(null); }
  use() { if (!this.enabled || !this.best) return; const it = this.best; this.audio.ui('ok'); if (it.once) this.remove(it); this.best = null; this.ui.prompt(null); it.onUse && it.onUse(it); }
  update(cam, t) {
    let best = null, bs = -1; const cp = cam.getWorldPosition(new THREE.Vector3()), f = cam.getWorldDirection(new THREE.Vector3()), v = new THREE.Vector3();
    for (const it of this.items) {
      const p = typeof it.at === 'function' ? it.at() : it.at;
      v.copy(p).sub(cp); const d = v.length(), flat = Math.hypot(v.x, v.z);
      if (it.sprite) { it.sprite.visible = this.enabled; it.sprite.position.copy(p); it.sprite.position.y += .22 + Math.sin(t * 3) * .03; it.sprite.scale.setScalar(Math.max(.1, Math.min(.7, d * .032))); }
      if (flat > it.r) continue;
      const dot = v.normalize().dot(f); if (dot < (it.angle ?? .62) && flat > .7) continue;
      const score = dot - d * .05; if (score > bs) bs = score, best = it;
    }
    this.best = this.enabled ? best : null;
    this.ui.prompt(this.best ? this.best.label : null, isTouch());
  }
}
