// 粒子（ほこり・きらめき・紙吹雪）
import * as THREE from 'three';

const N = 1400;
export class Particles {
  constructor() {
    this.p = new Float32Array(N * 3); this.c = new Float32Array(N * 3); this.s = new Float32Array(N); this.a = new Float32Array(N); this.kind = new Float32Array(N);
    this.v = new Float32Array(N * 3); this.life = new Float32Array(N); this.max = new Float32Array(N); this.g = new Float32Array(N); this.size = new Float32Array(N); this.al = new Float32Array(N); this.head = 0;
    const geo = new THREE.BufferGeometry();
    for (const [n, arr, k] of [['position', this.p, 3], ['color', this.c, 3], ['aSize', this.s, 1], ['aAlpha', this.a, 1], ['aKind', this.kind, 1]]) geo.setAttribute(n, new THREE.BufferAttribute(arr, k).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uH: { value: 600 } },
      vertexShader: `attribute float aSize; attribute float aAlpha; attribute float aKind; attribute vec3 color; uniform float uH; varying vec3 vC; varying float vA; varying float vK;
        void main(){ vC = color; vA = aAlpha; vK = aKind; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = min(64.0, aSize * uH / max(0.1, -mv.z)); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; varying float vK;
        void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float a;
          if (vK > 1.5) { a = step(max(abs(q.x), abs(q.y) * 1.8), 0.9); }
          else if (vK > 0.5) { a = max(0.0, 1.0 - (abs(q.x) * abs(q.y) * 14.0 + dot(q,q))); }
          else { a = smoothstep(1.0, 0.0, length(q)); }
          if (a * vA < 0.01) discard; gl_FragColor = vec4(vC, a * vA); }`
    });
    this.points = new THREE.Points(geo, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 8; this.points.userData.noReflect = true;
  }
  add(x, y, z, vx, vy, vz, color, size, life, kind = 0, gravity = 0, alpha = 1) {
    const i = this.head; this.head = (this.head + 1) % N;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([color.r, color.g, color.b], i * 3);
    this.size[i] = size; this.life[i] = this.max[i] = life; this.kind[i] = kind; this.g[i] = gravity; this.al[i] = alpha;
  }
  dust(x, z, n, spread) {
    for (let i = 0; i < n; i++) this.add(x + (Math.random() - 0.5) * spread, 0.03, z + (Math.random() - 0.5) * spread, (Math.random() - 0.5) * 0.3, 0.1 + Math.random() * 0.25, (Math.random() - 0.5) * 0.3, DUST, 0.06 + Math.random() * 0.1, 0.5 + Math.random() * 0.4, 0, 0, 0.3);
  }
  spark(x, y, z, n, spread = 0.3, color = GOLD) {
    for (let i = 0; i < n; i++) this.add(x + (Math.random() - 0.5) * spread, y + Math.random() * spread * 0.5, z + (Math.random() - 0.5) * spread, (Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6, color, 0.05 + Math.random() * 0.07, 0.5 + Math.random() * 0.5, 1, 3);
  }
  confetti(x, y, z, n) {
    for (let i = 0; i < n; i++) this.add(x + (Math.random() - 0.5) * 7, y + Math.random() * 2.2, z + (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 1.2, Math.random() * 1.2, (Math.random() - 0.5) * 1.2, CONF[i % CONF.length], 0.07, 3 + Math.random() * 2, 2, 0.9);
  }
  update(dt, height, fov) {
    this.mat.uniforms.uH.value = height / (2 * Math.tan(fov * Math.PI / 360));
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) { this.a[i] = 0; this.s[i] = 0; continue; }
      this.life[i] -= dt;
      this.v[i * 3 + 1] -= this.g[i] * dt;
      if (this.kind[i] > 1.5) { const k = Math.exp(-1.6 * dt); this.v[i * 3] *= k; this.v[i * 3 + 1] *= k; this.v[i * 3 + 2] *= k; }
      for (let j = 0; j < 3; j++) this.p[i * 3 + j] += this.v[i * 3 + j] * dt;
      if (this.p[i * 3 + 1] < 0.01) this.p[i * 3 + 1] = 0.01;
      const u = 1 - this.life[i] / this.max[i];
      this.a[i] = this.al[i] * Math.min(1, (1 - u) * 2.2);
      this.s[i] = this.size[i] * (this.kind[i] === 0 ? 0.6 + u * 1.6 : 1);
    }
    const g = this.points.geometry;
    for (const n of ['position', 'color', 'aSize', 'aAlpha', 'aKind']) g.attributes[n].needsUpdate = true;
  }
  clear() { this.life.fill(0); }
}
const DUST = new THREE.Color(0.8, 0.76, 0.68), GOLD = new THREE.Color(1, 0.82, 0.25);
export const CYAN = new THREE.Color(0.45, 0.9, 1);
const CONF = [0xff5a5a, 0xffc42e, 0x3fd07a, 0x3aa8ff, 0xb272ff, 0xff7ac0].map(c => new THREE.Color(c));
