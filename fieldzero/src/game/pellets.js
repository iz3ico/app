// 競技用の光る弾(抽象的な飛び方)と着弾の小さな散り。当たり判定は人物の胴と頭の簡単な形。
import * as THREE from 'three';
import { TEAM } from '../chars/human.js';

const SPEED = 58, DROP = 3.2, LIFE = 1.2, MAX = 160;

function segSphere(a, d, len, c, r) {
  const ox = a.x - c.x, oy = a.y - c.y, oz = a.z - c.z, b = ox * d.x + oy * d.y + oz * d.z, q = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - q; if (disc < 0) return -1; const t = -b - Math.sqrt(disc); return t >= 0 && t <= len ? t : q < 0 ? 0 : -1;
}
// 縦向きの円柱(胴)
function segBody(a, d, len, x, z, y0, y1, r) {
  const ox = a.x - x, oz = a.z - z, A = d.x * d.x + d.z * d.z; if (A < 1e-8) return -1;
  const B = ox * d.x + oz * d.z, C = ox * ox + oz * oz - r * r, disc = B * B - A * C; if (disc < 0) return -1;
  const t = (-B - Math.sqrt(disc)) / A; if (t < 0 || t > len) return -1;
  const y = a.y + d.y * t; return y >= y0 && y <= y1 ? t : -1;
}

export class Pellets {
  constructor(parent) {
    this.list = [];
    const g = new THREE.SphereGeometry(0.022, 8, 6);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), MAX);
    this.mesh.frustumCulled = false; this.mesh.count = 0; parent.add(this.mesh);
    this.cols = [new THREE.Color(TEAM[0].hex).multiplyScalar(5), new THREE.Color(TEAM[1].hex).multiplyScalar(5)];
    this.mesh.setColorAt(0, this.cols[0]);
    // 着弾の粒
    const n = 240, pg = new THREE.BufferGeometry();
    this.pp = new Float32Array(n * 3).fill(-999); this.pv = new Float32Array(n * 3); this.pl = new Float32Array(n); this.pi = 0; this.pn = n;
    pg.setAttribute('position', new THREE.BufferAttribute(this.pp, 3));
    this.puff = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xcdbfa6, size: 0.05, transparent: true, opacity: 0.75, depthWrite: false }));
    this.puff.frustumCulled = false; parent.add(this.puff);
    this.d = new THREE.Object3D();
  }
  fire(from, dir, team, owner, { speed = SPEED, drop = DROP, life = LIFE } = {}) {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push({ p: from.clone(), v: dir.clone().normalize().multiplyScalar(speed), team, owner, t: 0, drop, life });
  }
  burst(at, back) {
    for (let k = 0; k < 9; k++) {
      const i = this.pi = (this.pi + 1) % this.pn;
      this.pp.set([at.x, at.y, at.z], i * 3);
      this.pv.set([(Math.random() - 0.5) * 2 - back.x * 0.02, Math.random() * 1.6, (Math.random() - 0.5) * 2 - back.z * 0.02], i * 3);
      this.pl[i] = 0.35 + Math.random() * 0.2;
    }
  }
  update(dt, world, bodies, onHit, onWall) {
    const d = new THREE.Vector3(), at = new THREE.Vector3();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const q = this.list[i];
      q.t += dt; q.v.y -= q.drop * dt;
      const len = q.v.length() * dt; d.copy(q.v).normalize();
      const wall = world.ray(q.p, d, len, true);
      let best = wall, hit = null, head = false;
      for (const b of bodies) {
        if (b === q.owner || b.out || b.team === q.team) continue;
        if ((b.pos.x - q.p.x) ** 2 + (b.pos.z - q.p.z) ** 2 > (len + 2) ** 2) continue;
        const top = b.pos.y + (b.crouching ? 0.92 : 1.42);
        let t = segBody(q.p, d, len, b.pos.x, b.pos.z, b.pos.y + 0.05, top, 0.27);
        const th = segSphere(q.p, d, len, { x: b.pos.x, y: top + 0.18, z: b.pos.z }, 0.17);
        let h = false;
        if (th >= 0 && (t < 0 || th < t)) { t = th; h = true; }
        if (t >= 0 && t < best) { best = t; hit = b; head = h; }
      }
      if (hit) { at.copy(q.p).addScaledVector(d, best); onHit(hit, q, head, at); this.list.splice(i, 1); continue; }
      if (wall < len - 1e-4) { at.copy(q.p).addScaledVector(d, wall); this.burst(at, q.v); onWall?.(at, q); this.list.splice(i, 1); continue; }
      q.p.addScaledVector(q.v, dt);
      if (q.t > q.life || q.p.y < world.height(q.p.x, q.p.z)) { if (q.t <= q.life) this.burst(q.p, q.v); this.list.splice(i, 1); }
    }
    const O = this.d;
    this.list.forEach((q, i) => {
      O.position.copy(q.p); O.lookAt(at.copy(q.p).add(q.v)); O.scale.set(1, 1, Math.min(9, 1 + q.t * 60)); O.updateMatrix();
      this.mesh.setMatrixAt(i, O.matrix); this.mesh.setColorAt(i, this.cols[q.team]);
    });
    this.mesh.count = this.list.length; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    for (let i = 0; i < this.pn; i++) {
      if (this.pl[i] <= 0) continue;
      this.pl[i] -= dt; this.pv[i * 3 + 1] -= 6 * dt;
      for (let k = 0; k < 3; k++) this.pp[i * 3 + k] += this.pv[i * 3 + k] * dt;
      if (this.pl[i] <= 0) this.pp[i * 3 + 1] = -999;
    }
    this.puff.geometry.attributes.position.needsUpdate = true;
  }
  clear() { this.list.length = 0; this.mesh.count = 0; }
  dispose() { this.mesh.removeFromParent(); this.puff.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); this.puff.geometry.dispose(); this.puff.material.dispose(); }
}
