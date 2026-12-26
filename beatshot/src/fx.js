// 粒子・破片・衝撃波・光弾・花火・紙ふぶき。すべて最初に作って使い回す。
import * as THREE from 'three';
import { EYE } from './chart.js';

const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
const N = 3200;

export class Fx {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    // 粒子（位置と寿命は GPU 側で計算）
    const geo = new THREE.BufferGeometry();
    this.p0 = new Float32Array(N * 3); this.v0 = new Float32Array(N * 3); this.col = new Float32Array(N * 3); this.meta = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) this.meta[i * 4] = -100;
    const attr = (a, n) => { const x = new THREE.BufferAttribute(a, n); x.setUsage(THREE.DynamicDrawUsage); return x; };
    geo.setAttribute('position', attr(this.p0, 3)); geo.setAttribute('vel', attr(this.v0, 3)); geo.setAttribute('col', attr(this.col, 3)); geo.setAttribute('meta', attr(this.meta, 4));
    this.pu = { uTime: { value: 0 }, uScale: { value: 500 } };
    const pm = new THREE.ShaderMaterial({
      uniforms: this.pu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 vel; attribute vec3 col; attribute vec4 meta; uniform float uTime, uScale; varying vec3 vC; varying float vA;
        void main(){ float a = uTime - meta.x; float k = a / meta.y;
          if (a < 0.0 || k > 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return; }
          float drag = (1.0 - exp(-a*meta.w)) / max(meta.w, 0.001);
          vec3 p = position + vel*drag; p.y -= 2.2*a*a*min(1.0, meta.w*0.4);
          vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv;
          gl_PointSize = meta.z * uScale / max(0.1, -mv.z) * (1.0 - k*0.5); vC = col; vA = 1.0 - k*k; }`,
      fragmentShader: 'varying vec3 vC; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q); if (d > 0.5) discard; float a = smoothstep(0.5, 0.0, d); float star = max(0.0, 1.0 - min(abs(q.x), abs(q.y))*16.0) * a; gl_FragColor = vec4(vC*(a + star*0.8)*vA, 1.0); }',
    });
    this.points = new THREE.Points(geo, pm); this.points.frustumCulled = false; this.points.renderOrder = 20; this.group.add(this.points);
    this.head = 0; this.dirty = false; this.time = 0;
    // 破片
    const S = 260;
    this.shardMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), S);
    this.shardMesh.frustumCulled = false; this.group.add(this.shardMesh);
    this.shards = Array.from({ length: S }, () => ({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), rx: 0, ry: 0, s: 0 }));
    this.sh = 0;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < S; i++) { this.shardMesh.setMatrixAt(i, zero); this.shardMesh.setColorAt(i, C('#fff')); }
    // 輪
    this.rings = Array.from({ length: 14 }, () => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
      m.visible = false; m.renderOrder = 19; this.group.add(m); return { m, t: 0, max: 1, from: 1, to: 2, billboard: true };
    });
    this.ri = 0;
    // 光弾
    const boltGeo = new THREE.CylinderGeometry(0.025, 0.06, 1, 8, 1, true); boltGeo.rotateX(Math.PI / 2);
    this.bolts = Array.from({ length: 8 }, () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: C('#b8fbff', 3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
      const halo = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: C('#ff4fd0', 1.6), transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halo.scale.set(2.6, 2.6, 1); g.add(halo);
      g.visible = false; this.group.add(g); return { g, t: 0, a: new THREE.Vector3(), b: new THREE.Vector3() };
    });
    this.bi = 0;
    // 紙ふぶき
    const F = 320;
    this.confMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.14, 0.3), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), F);
    this.confMesh.frustumCulled = false; this.confMesh.visible = false; this.group.add(this.confMesh);
    this.conf = Array.from({ length: F }, (_, i) => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, r: 0, w: 1, on: 0 }));
    for (let i = 0; i < F; i++) this.confMesh.setColorAt(i, C(['#2ff3ff', '#ff4fc3', '#ffd23f', '#8b5cff', '#ffffff'][i % 5], 1.3));
    this.queue = [];
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  particle(x, y, z, vx, vy, vz, color, size, life, drag) {
    const i = this.head; this.head = (this.head + 1) % N;
    this.p0.set([x, y, z], i * 3); this.v0.set([vx, vy, vz], i * 3); this.col.set([color.r, color.g, color.b], i * 3); this.meta.set([this.time, life, size, drag], i * 4);
    this.dirty = true;
  }
  burst(p, color, count, speed, size = 0.16, life = 0.6, drag = 3) {
    const c = C(color, 2.2), w = C('#ffffff', 2);
    for (let i = 0; i < count; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), s = speed * (0.35 + Math.random() * 0.65);
      this.particle(p.x, p.y, p.z, r * Math.cos(a) * s, u * s, r * Math.sin(a) * s, i % 5 === 0 ? w : c, size * (0.5 + Math.random()), life * (0.6 + Math.random() * 0.6), drag);
    }
  }
  shatter(p, color, radius, count) {
    const c = C(color, 1.8);
    for (let i = 0; i < count; i++) {
      const k = this.sh; this.sh = (this.sh + 1) % this.shards.length; const s = this.shards[k];
      s.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      s.p.copy(p).addScaledVector(s.v, radius * 0.6); s.v.multiplyScalar(3 + Math.random() * 6);
      s.life = s.max = 0.45 + Math.random() * 0.35; s.s = radius * (0.08 + Math.random() * 0.14); s.rx = Math.random() * 6; s.ry = Math.random() * 6;
      this.shardMesh.setColorAt(k, i % 4 === 0 ? C('#ffffff', 2) : c);
    }
    this.shardMesh.instanceColor.needsUpdate = true;
  }
  ring(p, color, from, to, dur, flat = false, k = 2) {
    const r = this.rings[this.ri]; this.ri = (this.ri + 1) % this.rings.length;
    r.m.position.copy(p); r.m.material.color.copy(C(color, k)); r.t = 0; r.max = dur; r.from = from; r.to = to; r.billboard = !flat;
    if (flat) r.m.rotation.set(-Math.PI / 2, 0, 0); else r.m.lookAt(0, EYE, 0);
    r.m.visible = true; r.m.scale.setScalar(from);
  }
  bolt(a, b) {
    const o = this.bolts[this.bi]; this.bi = (this.bi + 1) % this.bolts.length;
    o.a.copy(a); o.b.copy(b); o.t = 0; o.g.visible = true;
  }
  firework(x, y, z, color) {
    const p = this._v.set(x, y, z).clone();
    this.burst(p, color, 110, 13, 0.55, 1.4, 1.8);
    this.burst(p, '#ffffff', 25, 6, 0.4, 0.8, 2.5);
    this.ring(p, color, 0.5, 7, 0.7, false, 1.4);
  }
  confetti(n = 320) {
    this.confMesh.visible = true;
    for (let i = 0; i < n; i++) {
      const c = this.conf[i];
      c.x = (Math.random() - 0.5) * 30; c.y = 11 + Math.random() * 8; c.z = -7 - Math.random() * 18; c.vx = (Math.random() - 0.5) * 2; c.vy = -(1.6 + Math.random() * 2.2); c.r = Math.random() * 6; c.w = 2 + Math.random() * 6; c.on = 1;
    }
  }
  // コンボの節目の演出
  milestone(level) {
    const front = new THREE.Vector3(0, 0.08, -3);
    if (level === 10) {
      for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283; this.particle(Math.cos(a) * 3, 0.1, Math.sin(a) * 3 - 0.5, Math.cos(a) * 1.6, 2.4 + Math.random() * 2, Math.sin(a) * 1.6, C(i % 2 ? '#2ff3ff' : '#ff4fc3', 2), 0.09, 0.9, 1.5); }
    } else if (level === 30) {
      this.ring(front.set(0, 0.06, -6), '#2ff3ff', 1, 34, 1.1, true, 1.8);
      this.ring(front.set(0, 0.07, -6), '#ff4fc3', 0.5, 26, 1.3, true, 1.8);
      for (let i = 0; i < 160; i++) this.particle((Math.random() - 0.5) * 30, 0.1, -8 - Math.random() * 20, 0, 4 + Math.random() * 5, 0, C(i % 2 ? '#2ff3ff' : '#8b5cff', 2), 0.18, 1.4, 0.9);
    } else if (level === 50) {
      this.ring(front.set(0, 0.06, -10), '#ffd23f', 1, 40, 1.3, true, 1.6);
      for (const x of [-15, 15]) for (let i = 0; i < 90; i++) this.particle(x, 0.2, -10 - Math.random() * 16, -x * 0.05 * Math.random(), 7 + Math.random() * 7, (Math.random() - 0.5) * 2, C(i % 2 ? '#ffd23f' : '#ff4fc3', 2), 0.24, 1.6, 0.9);
    } else {
      this.confetti();
      const cols = ['#2ff3ff', '#ff4fc3', '#ffd23f', '#8b5cff', '#ffffff'];
      for (let i = 0; i < 12; i++) this.queue.push({ at: this.time + i * 0.13, f: () => this.firework((i % 2 ? 1 : -1) * (6 + Math.random() * 13), 7 + Math.random() * 8, -20 - Math.random() * 10, cols[i % 5]) });
      for (let k = 0; k < 3; k++) this.queue.push({ at: this.time + k * 0.22, f: () => this.ring(new THREE.Vector3(0, 8, -28), cols[k], 2, 30, 0.9, false, 1.5) });
      this.ring(front.set(0, 0.06, -10), '#ffffff', 1, 44, 1.4, true, 1.6);
    }
  }
  clear() {
    for (let i = 0; i < N; i++) this.meta[i * 4] = -100; this.dirty = true;
    this.shards.forEach(s => s.life = 0.0001); this.rings.forEach(r => { r.m.visible = false; }); this.bolts.forEach(b => b.g.visible = false);
    this.conf.forEach(c => c.on = 0); this.queue.length = 0;
  }
  update(dt, camera, pixelH) {
    this.time += dt; this.pu.uTime.value = this.time;
    this.pu.uScale.value = pixelH / 2 / Math.tan(camera.fov * Math.PI / 360);
    while (this.queue.length && this.queue[0].at <= this.time) this.queue.shift().f();
    if (this.dirty) { for (const a of Object.values(this.points.geometry.attributes)) a.needsUpdate = true; this.dirty = false; }
    let any = false;
    for (let i = 0; i < this.shards.length; i++) {
      const s = this.shards[i]; if (s.life <= 0) continue;
      any = true; s.life -= dt; s.p.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.exp(-dt * 2.6)); s.v.y -= 6 * dt; s.rx += dt * 9; s.ry += dt * 7;
      const k = s.life > 0 ? s.s * Math.min(1, s.life / s.max * 1.6) : 0;
      this._e.set(s.rx, s.ry, 0); this._q.setFromEuler(this._e); this._s.set(k, k, k); this._m.compose(s.p, this._q, this._s); this.shardMesh.setMatrixAt(i, this._m);
    }
    if (any) this.shardMesh.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) {
      if (!r.m.visible) continue;
      r.t += dt; const k = r.t / r.max;
      if (k >= 1) { r.m.visible = false; continue; }
      const e = 1 - Math.pow(1 - k, 3);
      r.m.scale.setScalar(r.from + (r.to - r.from) * e); r.m.material.opacity = 1 - k;
    }
    for (const b of this.bolts) {
      if (!b.g.visible) continue;
      b.t += dt; const k = b.t / 0.09;
      if (k >= 1.3) { b.g.visible = false; continue; }
      const head = Math.min(1, k), tail = Math.max(0, k - 0.45);
      this._v.lerpVectors(b.a, b.b, (head + tail) / 2); b.g.position.copy(this._v);
      b.g.lookAt(b.b); b.g.scale.set(1, 1, Math.max(0.05, b.a.distanceTo(b.b) * (head - tail)));
    }
    if (this.confMesh.visible) {
      let alive = 0;
      for (let i = 0; i < this.conf.length; i++) {
        const c = this.conf[i];
        if (c.on) { alive++; c.x += (c.vx + Math.sin(c.r) * 0.8) * dt; c.y += c.vy * dt; c.r += c.w * dt; if (c.y < 0) c.on = 0; }
        const k = c.on ? 1 : 0;
        this._e.set(c.r, c.r * 0.7, c.r * 0.4); this._q.setFromEuler(this._e); this._v.set(c.x, c.y, c.z); this._s.set(k, k, k); this._m.compose(this._v, this._q, this._s); this.confMesh.setMatrixAt(i, this._m);
      }
      this.confMesh.instanceMatrix.needsUpdate = true;
      if (!alive) this.confMesh.visible = false;
    }
  }
}
