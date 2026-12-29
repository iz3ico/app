// 歩ける場所(舞台・花道・センターステージ)と、指・キーボードでの移動
import { clamp } from './geo.js';
export const RUN = { w: 1.35, y: -1.1, z0: -7.4, z1: -12.6, cz: -36, r: 3.2 };
export const frontZ = x => { const a = Math.abs(x); return a < 8.5 ? -7.4 : -7.4 + (a - 8.5) * (6.2 / 13.5); };   // 舞台の前縁
const slant = x => Math.abs(x) < 8.5 ? 1 : 1.1;
export const floorY = (x, z) => z > RUN.z0 || Math.abs(x) > RUN.r + 1 ? 0 : RUN.y * clamp((RUN.z0 - z) / (RUN.z0 - RUN.z1), 0, 1);
// 席を置いてよいか(舞台・花道のきわまで寄せ、柵のぶんだけあける)
export const seatOK = (x, z) => z < frontZ(x) - 1.35 * slant(x) && (Math.abs(x) > RUN.w + .62 || z < RUN.cz) && Math.hypot(x, z - RUN.cz) > RUN.r + .7;
const BLOCK = [[2.85, -6.45, .95], [4.35, -6.35, .75], [5.05, -5.35, .9]];
const ok = (x, z) => { const a = Math.abs(x);
  if (Math.hypot(x, z - RUN.cz) < RUN.r - .4) return true;
  if (a < RUN.w - .28 && z < -6.6 && z > RUN.cz) return true;
  return a < 20.5 && z > frontZ(x) + .45 * slant(x) && z < 6.7 && !BLOCK.some(b => Math.hypot(a - b[0], z - b[1]) < b[2]); };
export class Walk {
  constructor(canvas, stick) { this.x = this.z = 0; this.vx = this.vz = 0; this.k = new Set(); this.sx = this.sy = 0; this.id = null; this.el = stick; this.dist = 0; this.on = false; this.touch = false;
    const M = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
    addEventListener('keydown', e => { const m = M[e.code]; if (m && this.on && !e.metaKey && !e.ctrlKey) { this.k.add(m); e.preventDefault(); } }); addEventListener('keyup', e => this.k.delete(M[e.code])); addEventListener('blur', () => { this.k.clear(); this.end(); });
    if (matchMedia('(pointer:coarse)').matches) this.touch = true; }
  // 左下から始まる指は歩く、ほかは見回す
  begin(e) { if (e.pointerType === 'mouse' || this.id !== null || e.clientX > innerWidth * .5 || e.clientY < innerHeight * .42) return false; this.id = e.pointerId; this.ox = e.clientX; this.oy = e.clientY; this.el.style.left = e.clientX + 'px'; this.el.style.top = e.clientY + 'px'; this.el.classList.add('on'); return true; }
  move(e) { if (e.pointerId !== this.id) return false; let x = (e.clientX - this.ox) / 50, y = (e.clientY - this.oy) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.sx = x; this.sy = y; this.el.style.setProperty('--x', x * 34 + 'px'); this.el.style.setProperty('--y', y * 34 + 'px'); return true; }
  end(e) { if (e && e.pointerId !== this.id) return; this.id = null; this.sx = this.sy = 0; const s = this.el.style; s.left = s.top = ''; s.setProperty('--x', '0px'); s.setProperty('--y', '0px'); this.el.classList.remove('on'); }
  reset() { this.x = this.z = this.vx = this.vz = this.dist = 0; this.k.clear(); this.end(); }
  update(dt, yaw) { const h = n => this.k.has(n) ? 1 : 0; let r = this.sx + h('r') - h('l'), f = -this.sy + h('u') - h('d'); const l = Math.hypot(r, f); if (l > 1) { r /= l; f /= l; } if (l < .08 || !this.on) r = f = 0;
    const S = 2.3, c = Math.cos(yaw), s = Math.sin(yaw), tx = (r * c - f * s) * S, tz = (-r * s - f * c) * S, e = 1 - Math.exp(-dt * 7); this.vx += (tx - this.vx) * e; this.vz += (tz - this.vz) * e;
    const nx = this.x + this.vx * dt, nz = this.z + this.vz * dt, px = this.x, pz = this.z;
    if (ok(nx, nz)) { this.x = nx; this.z = nz; } else { let hit = true; const dx = nx - px, dz = nz - pz;   // 縁では、進みたい向きに近いほうへ滑る
      for (const a of [.4, -.4, .8, -.8, 1.15, -1.15, 1.45, -1.45]) { const k = Math.cos(a), q = Math.sin(a), X = px + (dx * k - dz * q) * k, Z = pz + (dx * q + dz * k) * k; if (ok(X, Z)) { this.x = X; this.z = Z; hit = false; break; } }
      if (hit) this.vx = this.vz = 0; }
    if (this.z < -5.9 && this.z > -7.2 && tz < -.8 && Math.abs(this.x) < 1.9 && Math.abs(this.x) > .9) this.x -= Math.sign(this.x) * dt * 1.4;
    this.dist += Math.hypot(this.x - px, this.z - pz); }
  get y() { return floorY(this.x, this.z); }
}
