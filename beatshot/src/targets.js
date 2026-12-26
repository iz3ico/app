// 的の見た目。見た目の球の半径と当たり判定の半径は同じ値を使う。的は使い回す。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { posAt, EYE } from './chart.js';
import { radialTex, numberTex } from './tex.js';

export const TYPE_COLOR = { static: '#00d8ff', moving: '#ff6a00', multi: '#ffd000', burst: '#ff1fb4' };
const eye = new THREE.Vector3(0, EYE, 0);
const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);

function shellMat(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: C(color) }, uA: { value: 1 }, uFlash: { value: 0 } },
    transparent: true, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }',
    fragmentShader: `uniform vec3 uColor; uniform float uA, uFlash; varying vec3 vN, vV;
      void main(){ vec3 n = normalize(vN), v = normalize(vV); float f = pow(clamp(1.0 - abs(dot(n,v)), 0.0, 1.0), 1.8);
        float s = pow(clamp(dot(reflect(-v,n), normalize(vec3(-0.4,0.75,0.5))), 0.0, 1.0), 30.0);
        float s2 = pow(clamp(dot(reflect(-v,n), normalize(vec3(0.7,-0.3,0.45))), 0.0, 1.0), 14.0);
        vec3 c = uColor*(0.62 + 1.25*f) + vec3(1.0)*(s*1.8 + s2*0.4) + uFlash;
        gl_FragColor = vec4(c, clamp((0.36 + 0.64*f + s*0.8 + s2*0.25 + uFlash*0.4)*uA, 0.0, 1.0)); }`,
  });
}

// リングや点などの共有形状（半径1が的の半径）
let G = null;
function geos() {
  if (G) return G;
  const merge = list => { const g = mergeGeometries(list.map(x => x.index ? x.toNonIndexed() : x)); list.forEach(x => x.dispose()); return g; };
  const at = (g, x, y, z, rz = 0) => { g.rotateZ(rz); g.translate(x, y, z); return g; };
  const nodes = [];
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; nodes.push(at(new THREE.BoxGeometry(0.17, 0.11, 0.11), Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0, a)); }
  const fins = [];
  for (let i = 0; i < 3; i++) { const f = new THREE.TorusGeometry(1.12, 0.07, 6, 16, 0.9); f.rotateZ(i * Math.PI * 2 / 3); fins.push(f); }
  G = {
    shell: new THREE.SphereGeometry(1, 40, 28),
    back: new THREE.CircleGeometry(1.45, 48),
    goal: new THREE.RingGeometry(0.99, 1.1, 64),
    inner: new THREE.RingGeometry(0.33, 0.37, 40),
    dot: new THREE.CircleGeometry(0.075, 16),
    approach: new THREE.RingGeometry(1.0, 1.11, 64),
    ringA: new THREE.TorusGeometry(0.74, 0.045, 8, 48),
    ringB: new THREE.TorusGeometry(0.58, 0.035, 8, 48),
    nodes: merge(nodes),
    fins: merge(fins),
    core: { static: new THREE.IcosahedronGeometry(0.42, 0), moving: new THREE.OctahedronGeometry(0.52, 0), multi: new THREE.DodecahedronGeometry(0.42, 0), node: new THREE.IcosahedronGeometry(0.44, 0) },
    beam: new THREE.CylinderGeometry(1, 1, 1, 8, 1, true),
  };
  return G;
}
let backTex = null;

class TargetView {
  constructor(parent) {
    const g = geos();
    if (!backTex) backTex = radialTex([[0, 'rgba(14,4,44,0.9)'], [0.66, 'rgba(14,4,44,0.86)'], [0.8, 'rgba(14,4,44,0.45)'], [1, 'rgba(14,4,44,0)']]);
    this.root = new THREE.Group(); this.root.visible = false; parent.add(this.root);
    this.body = new THREE.Group(); this.face = new THREE.Group(); this.root.add(this.body, this.face);
    const flat = (color, k, extra = {}) => new THREE.MeshBasicMaterial({ color: C(color, k), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, ...extra });
    this.back = new THREE.Mesh(g.back, flat('#ffffff', 1, { map: backTex })); this.back.position.z = -0.35; this.back.renderOrder = 10;
    this.goal = new THREE.Mesh(g.goal, flat('#ffffff', 1.05)); this.goal.renderOrder = 14;
    this.inner = new THREE.Mesh(g.inner, flat('#ffffff', 0.9)); this.inner.renderOrder = 15; this.inner.position.z = 0.55;
    this.dot = new THREE.Mesh(g.dot, flat('#ffffff', 1.6)); this.dot.renderOrder = 16; this.dot.position.z = 0.55;
    this.approach = new THREE.Mesh(g.approach, flat('#ffffff', 1.5)); this.approach.renderOrder = 17;
    this.inner.material.depthTest = false; this.dot.material.depthTest = false;
    this.face.add(this.back, this.goal, this.inner, this.dot, this.approach);
    this.shell = new THREE.Mesh(g.shell, shellMat('#19e6ff')); this.shell.renderOrder = 12;
    this.coreMat = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.75, roughness: 0.22, flatShading: true, emissive: '#19e6ff', emissiveIntensity: 0.8, fog: false });
    this.core = new THREE.Mesh(g.core.static, this.coreMat);
    this.ringMat = new THREE.MeshBasicMaterial({ color: '#19e6ff', fog: false });
    this.white = new THREE.MeshStandardMaterial({ color: '#f4f4ff', metalness: 0.85, roughness: 0.2, fog: false });
    this.ringA = new THREE.Mesh(g.ringA, this.white); this.ringAg = new THREE.Mesh(g.ringB, this.ringMat);
    this.ringA2 = new THREE.Mesh(g.ringB, this.ringMat);
    this.nodes = new THREE.Mesh(g.nodes, this.ringMat);
    this.fins = new THREE.Mesh(g.fins, this.ringMat);
    this.body.add(this.core, this.ringA, this.ringA2, this.nodes, this.fins, this.shell);
    this.body.add(this.ringAg); this.ringAg.visible = false;
    this.num = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, fog: false })); this.num.renderOrder = 18; this.num.position.set(0.86, 0.86, 0.3); this.num.scale.setScalar(0.8); this.face.add(this.num);
    this.trail = [];
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(g.shell, flat('#ffab1f', 1.4, { opacity: 0.2, blending: THREE.AdditiveBlending })); m.visible = false; parent.add(m); this.trail.push(m); }
    this.note = null;
  }
  setup(note, numbers) {
    const g = geos();
    this.note = note; this.dead = 0;
    const type = note.type === 'burst' ? 'burst' : note.type;
    this.type = type;
    const col = TYPE_COLOR[type];
    this.color = col;
    this.shell.material.uniforms.uColor.value.copy(C(col));
    this.coreMat.emissive.set(col); this.ringMat.color.copy(C(col, 1.5));
    this.core.geometry = g.core[note.type === 'burst' ? 'node' : note.type];
    this.nodes.visible = type === 'static' || type === 'multi';
    this.fins.visible = type === 'moving';
    this.ringA2.visible = type !== 'moving';
    this.num.visible = note.count > 1;
    if (note.count > 1) { this.num.material.map = numbers[note.order] || numbers[0]; this.num.material.needsUpdate = true; }
    this.trail.forEach(m => m.visible = false);
    this.root.visible = true;
  }
  update(t, windows, approachTime, spin) {
    const n = this.note, r = n.radius;
    posAt(n, t, this.root.position);
    const age = t - n.spawn;
    let s = age < 0.28 ? 1 - Math.pow(1 - Math.max(0, age) / 0.28, 3) * 1.0 : 1;
    if (age < 0.28) s *= 1 + Math.sin(Math.max(0, age) / 0.28 * Math.PI) * 0.18;
    const late = t - n.t;
    let alpha = 1;
    if (this.dead) { const k = (t - this.dead) / 0.25; s *= Math.max(0, 1 - k); alpha = Math.max(0, 1 - k); }
    else if (late > windows[0]) alpha = Math.max(0.25, 1 - (late - windows[0]) / (windows[2] - windows[0] + 0.001) * 0.75);
    this.root.scale.setScalar(Math.max(0.001, s * r));
    this.face.lookAt(eye);
    this.body.lookAt(eye);
    this.core.rotation.set(spin * 1.3 + n.id, spin * 1.9, 0);
    this.ringA.rotation.set(Math.sin(spin * 1.1 + n.id) * 1.2, spin * 1.7, 0);
    this.ringA2.rotation.set(spin * -1.4, Math.cos(spin * 0.9 + n.id) * 1.2, spin);
    this.nodes.rotation.z = spin * 0.9;
    this.fins.rotation.z = -spin * 3.2;
    // 近づくリング：拍の瞬間に的の大きさと重なる
    const k = (n.t - t) / approachTime;
    const ap = this.approach;
    ap.visible = !this.dead && k > -0.12 && (n.type !== 'burst' || k < 0.8);
    if (ap.visible) {
      const sc = 1 + Math.max(-0.04, k) * (n.type === 'burst' ? 1.2 : 1.9);
      ap.scale.setScalar(sc / Math.max(0.3, s));
      const hot = Math.abs(n.t - t) <= windows[0];
      ap.material.color.copy(hot ? C('#ffffff', 3) : C(this.color, 1.35));
      ap.material.opacity = k > 1 ? 0.35 : 0.45 + 0.55 * (1 - Math.max(0, k));
    }
    const hot = !this.dead && Math.abs(n.t - t) <= windows[0];
    this.shell.material.uniforms.uA.value = alpha;
    this.shell.material.uniforms.uFlash.value = hot ? 0.28 : 0;
    this.back.material.opacity = alpha;
    this.goal.material.opacity = alpha * 0.95;
    this.inner.material.opacity = alpha * 0.55;
    this.dot.material.opacity = alpha;
    this.num.material.opacity = alpha;
    this.coreMat.emissiveIntensity = hot ? 2.2 : 0.8;
    if (n.path) this.trail.forEach((m, i) => {
      posAt(n, t - (i + 1) * 0.07, m.position);
      const d = m.position.distanceTo(this.root.position);
      m.visible = !this.dead && d > r * 0.12; m.scale.setScalar(r * (0.7 - i * 0.13) * s); m.material.opacity = 0.2 - i * 0.04;
    });
  }
  release() { this.note = null; this.root.visible = false; this.trail.forEach(m => m.visible = false); }
}

// 大型の的の本体（骨組みと回る輪）
class BurstBody {
  constructor(parent) {
    this.root = new THREE.Group(); this.root.visible = false; parent.add(this.root);
    const white = new THREE.MeshStandardMaterial({ color: '#f6f2ff', metalness: 0.8, roughness: 0.2, fog: false });
    const pink = new THREE.MeshBasicMaterial({ color: C('#ff3fc4', 2), fog: false });
    const cyan = new THREE.MeshBasicMaterial({ color: C('#38e8ff', 2), fog: false });
    const ico = new THREE.IcosahedronGeometry(0.98, 0), e = new THREE.EdgesGeometry(ico), bars = [], p = e.attributes.position;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4();
    for (let i = 0; i < p.count; i += 2) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1);
      const len = a.distanceTo(b), g = new THREE.CylinderGeometry(0.035, 0.035, len, 6);
      q.setFromUnitVectors(up, b.clone().sub(a).normalize()); m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m); bars.push(g);
    }
    this.cage = new THREE.Mesh(mergeGeometries(bars), white); bars.forEach(g => g.dispose()); ico.dispose(); e.dispose();
    this.shell = new THREE.Mesh(geos().shell, shellMat('#ff3fc4')); this.shell.scale.setScalar(0.93); this.shell.renderOrder = 11;
    this.heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ff3fc4', emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.25, flatShading: true, fog: false }));
    this.r1 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.055, 8, 72), pink);
    this.r2 = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.04, 8, 90), cyan);
    this.r3 = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.05, 8, 60), white);
    this.arcs = new THREE.Group();
    for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(2.48, 0.11, 8, 24, 1.2), white); t.rotation.z = i * Math.PI * 2 / 3; this.arcs.add(t); }
    this.back = new THREE.Mesh(new THREE.CircleGeometry(2.7, 56), new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(22,10,60,0.6)'], [0.75, 'rgba(22,10,60,0.42)'], [1, 'rgba(22,10,60,0)']]), transparent: true, depthWrite: false, fog: false }));
    this.back.position.z = -0.6; this.back.renderOrder = 9;
    this.spokes = [];
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(geos().beam, cyan); this.spokes.push(s); this.root.add(s); }
    this.root.add(this.back, this.shell, this.cage, this.heart, this.r1, this.r2, this.r3, this.arcs);
    this.burst = null;
    this._v = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._up = up;
  }
  setup(burst) { this.burst = burst; this.root.visible = true; this.root.scale.setScalar(0.001); }
  update(t, done) {
    const b = this.burst;
    const cp = Math.cos(b.pitch * Math.PI / 180);
    this.root.position.set(Math.sin(b.yaw * Math.PI / 180) * cp * b.dist, EYE + Math.sin(b.pitch * Math.PI / 180) * b.dist, -Math.cos(b.yaw * Math.PI / 180) * cp * b.dist);
    this.root.lookAt(eye);
    const age = t - b.spawn;
    let s = age < 0.4 ? 1 - Math.pow(1 - Math.max(0, age) / 0.4, 3) : 1;
    const left = b.nodes.filter(n => !done[n.id]).length;
    const endAt = b.tEnd + 0.2;
    if (t > endAt || !left) { if (!this.fade) this.fade = t; s *= Math.max(0, 1 - (t - this.fade) / 0.3); }
    this.root.scale.setScalar(Math.max(0.001, s));
    const prog = 1 - left / b.count;
    this.cage.rotation.set(t * 0.7, t * 1.1, 0);
    this.heart.rotation.set(t * -1.3, t * 0.9, 0); this.heart.scale.setScalar(1 + prog * 0.5 + Math.sin(t * 8) * 0.05);
    this.r1.rotation.z = t * 0.8; this.r2.rotation.z = -t * 0.5; this.r3.rotation.set(t * 1.2, t * 0.6, 0); this.arcs.rotation.z = t * 1.6;
    this.shell.material.uniforms.uA.value = 0.7; this.shell.material.uniforms.uFlash.value = prog * 0.25;
    // 中心と判定点をつなぐ支え
    this.root.updateMatrixWorld();
    this.spokes.forEach((sp, i) => {
      const n = b.nodes[i];
      if (!n || done[n.id]) { sp.visible = false; return; }
      sp.visible = true;
      posAt(n, t, this._v); this.root.worldToLocal(this._v);
      const len = this._v.length();
      sp.position.copy(this._v).multiplyScalar(0.5); sp.scale.set(0.028, len, 0.028);
      sp.quaternion.setFromUnitVectors(this._up, this._v.normalize());
    });
  }
  get gone() { return !this.burst || (this.fade && this.fadeDone); }
  release() { this.burst = null; this.root.visible = false; this.fade = 0; }
}

export class Targets {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.numbers = [1, 2, 3, 4, 5, 6].map(numberTex);
    this.pool = []; this.bursts = [new BurstBody(this.group), new BurstBody(this.group)];
    for (let i = 0; i < 18; i++) this.pool.push(new TargetView(this.group));
    this.beams = [];
    const bm = new THREE.MeshBasicMaterial({ color: C(TYPE_COLOR.multi, 1.6), transparent: true, opacity: 0.7, depthWrite: false, fog: false });
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(geos().beam, bm); m.visible = false; this.group.add(m); this.beams.push(m); }
    this.chart = null; this.next = 0; this.active = new Map();
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0);
  }
  start(chart) {
    this.clear(); this.chart = chart;
    this.order = [...chart.notes].sort((a, b) => a.spawn - b.spawn);
    this.next = 0; this.nextBurst = 0; this.spin = 0;
  }
  clear() {
    this.pool.forEach(v => v.release()); this.bursts.forEach(b => b.release()); this.beams.forEach(b => b.visible = false);
    this.active.clear(); this.chart = null;
  }
  // 撃たれた／時間切れの的
  resolve(note, t, hit) {
    const v = this.active.get(note.id); if (!v) return;
    if (hit) { v.release(); this.active.delete(note.id); }
    else if (!v.dead) v.dead = t;
  }
  update(t, done) {
    if (!this.chart) return;
    const { diff, bursts } = this.chart;
    while (this.next < this.order.length && this.order[this.next].spawn <= t) {
      const n = this.order[this.next++];
      if (done[n.id]) continue;
      const v = this.pool.find(p => !p.note); if (!v) break;
      v.setup(n, this.numbers); this.active.set(n.id, v);
    }
    while (this.nextBurst < bursts.length && bursts[this.nextBurst].spawn <= t) {
      const b = bursts[this.nextBurst++];
      const body = this.bursts.find(x => !x.burst); if (body) body.setup(b);
    }
    for (const [id, v] of this.active) {
      v.update(t, diff.windows, diff.approach, t);
      if (v.dead && t - v.dead > 0.25) { v.release(); this.active.delete(id); }
    }
    for (const b of this.bursts) if (b.burst) { b.update(t, done); if (b.fade && t - b.fade > 0.32) b.release(); }
    // 連続の的をつなぐ光
    let bi = 0;
    for (const g of this.chart.groups) {
      if (g.spawn > t) break;
      for (let i = 0; i + 1 < g.notes.length && bi < this.beams.length; i++) {
        const a = g.notes[i], b = g.notes[i + 1];
        if (done[a.id] || done[b.id] || !this.active.has(a.id) || !this.active.has(b.id)) continue;
        posAt(a, t, this._a); posAt(b, t, this._b);
        const dir = this._b.sub(this._a), len = dir.length(); dir.normalize();
        const m = this.beams[bi++];
        const gap = a.radius * 1.15, l = len - gap * 2;
        if (l <= 0) { bi--; continue; }
        m.visible = true; m.position.copy(this._a).addScaledVector(dir, len / 2); m.quaternion.setFromUnitVectors(this._up, dir); m.scale.set(0.035, l, 0.035);
      }
    }
    for (; bi < this.beams.length; bi++) this.beams[bi].visible = false;
  }
}
