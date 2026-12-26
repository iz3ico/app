// BB弾：1個ずつ番号を持つ「本物の」回収物。描画は球に見える板のインスタンシング。
// state 0=床で静止 / 1=回収済み / 2=転がっている（物理計算の対象）
import * as THREE from 'three';
import { rng, clamp } from './util.js';

const CELL = 0.4, CHUNK = 3, MAX_ACTIVE = 1400, MAX_FLY = 700, WALK = 0.25, PR = 0.28;

export const bbUniforms = { uR: { value: 0.016 } };

function bbMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xf6f6f3, roughness: 0.22, metalness: 0, emissive: 0x57585f, envMapIntensity: 0.9 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uR = bbUniforms.uR;
    sh.vertexShader = 'attribute vec4 iPos; uniform float uR; varying vec2 vQ; varying float vShade;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', 'vec3 transformed = iPos.xyz + vec3(0.0, uR, 0.0);')
      .replace('#include <project_vertex>', `
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        float dist = length(mvPosition.xyz);
        float R = max(uR, dist * 0.00115);
        mvPosition.xyz += normalize(-mvPosition.xyz) * uR * 0.9;
        mvPosition.xy += position.xy * R * 1.04;
        gl_Position = projectionMatrix * mvPosition;
        vQ = position.xy * 1.04; vShade = iPos.w;`);
    sh.fragmentShader = 'varying vec2 vQ; varying float vShade;\n' + sh.fragmentShader
      .replace('void main() {', 'void main() {\n float r2 = dot(vQ, vQ); if (r2 > 1.0) discard; float nz = sqrt(1.0 - r2);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(vec3(vQ, nz));')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vShade * mix(0.74, 1.04, nz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vShade * (0.45 + 0.55 * clamp(vQ.y * 0.6 + nz * 0.7, 0.0, 1.0));');
  };
  return m;
}
function blobMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: bbUniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `attribute vec4 iPos; uniform float uR; varying vec2 vQ;
      void main(){ vQ = position.xy; vec3 p = vec3(iPos.x + position.x * uR * 1.9, 0.0015, iPos.z - position.y * uR * 1.9 + uR * 0.45);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec2 vQ; void main(){ float a = smoothstep(1.0, 0.15, length(vQ)); gl_FragColor = vec4(0.04, 0.035, 0.05, a * 0.5); }`
  });
}

const quad = new THREE.PlaneGeometry(2, 2);
function instGeo(attr) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  g.setAttribute('normal', quad.attributes.normal); g.setAttribute('uv', quad.attributes.uv);
  g.setAttribute('iPos', attr); g.instanceCount = 0;
  return g;
}

export class BBField {
  constructor(stage, count, seed, collected) {
    this.stage = stage; this.count = count; this.group = new THREE.Group();
    const b = stage.bounds; this.b = b;
    this.mat = bbMaterial(); this.blobMat = blobMaterial();
    this.pos = new Float32Array(count * 3); this.home = new Float32Array(count * 2);
    this.vel = new Float32Array(count * 3); this.shade = new Float32Array(count);
    this.state = new Uint8Array(count);
    this.gx = Math.ceil((b.x1 - b.x0) / CELL); this.gz = Math.ceil((b.z1 - b.z0) / CELL);
    this.cells = Array.from({ length: this.gx * this.gz }, () => []);
    this.cellOf = new Int32Array(count); this.cellSlot = new Int32Array(count);
    this.cx = Math.ceil((b.x1 - b.x0) / CHUNK); this.cz = Math.ceil((b.z1 - b.z0) / CHUNK);
    this.chunks = new Array(this.cx * this.cz).fill(null);
    this.chunkOf = new Int32Array(count); this.chunkSlot = new Int32Array(count);
    this.active = []; this.fly = [];
    this.remaining = count;
    this._buildReach();
    this._spawn(seed);
    const counts = new Int32Array(this.cx * this.cz);
    for (let i = 0; i < count; i++) counts[this._chunkIndex(this.pos[i * 3], this.pos[i * 3 + 2])]++;
    for (let i = 0; i < counts.length; i++) this._makeChunk(i, Math.ceil(counts[i] * 1.35) + 48);
    for (let i = 0; i < count; i++) {
      if (collected && (collected[i >> 3] >> (i & 7) & 1)) { this.state[i] = 1; this.remaining--; }
      else this._insert(i);
    }
    this.activeMesh = this._dynMesh(MAX_ACTIVE); this.flyMesh = this._dynMesh(MAX_FLY);
    this.activeBlob = this._blobFor(this.activeMesh);
  }

  _dynMesh(cap) {
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); attr.setUsage(THREE.DynamicDrawUsage);
    const mesh = new THREE.Mesh(instGeo(attr), this.mat); mesh.frustumCulled = false; mesh.receiveShadow = true;
    this.group.add(mesh); return mesh;
  }
  _blobFor(mesh) {
    const g = instGeo(mesh.geometry.attributes.iPos);
    const blob = new THREE.Mesh(g, this.blobMat); blob.frustumCulled = false; blob.renderOrder = 1; blob.userData.noReflect = true;
    this.group.add(blob); return blob;
  }
  _makeChunk(ci, cap) {
    const x = ci % this.cx, z = Math.floor(ci / this.cx);
    const center = new THREE.Vector3(this.b.x0 + (x + 0.5) * CHUNK, 0.1, this.b.z0 + (z + 0.5) * CHUNK);
    const c = { ids: new Int32Array(cap), n: 0, cap, center, dirty: true };
    this._chunkMeshes(c);
    this.chunks[ci] = c;
  }
  _chunkMeshes(c) {
    c.attr = new THREE.InstancedBufferAttribute(c.data || new Float32Array(c.cap * 4), 4);
    c.data = c.attr.array;
    const g = instGeo(c.attr), bg = instGeo(c.attr);
    const sphere = new THREE.Sphere(c.center, CHUNK * 0.8 + 0.3);
    g.boundingSphere = sphere; bg.boundingSphere = sphere;
    c.mesh = new THREE.Mesh(g, this.mat); c.mesh.receiveShadow = true;
    c.blob = new THREE.Mesh(bg, this.blobMat); c.blob.renderOrder = 1;
    this.group.add(c.mesh, c.blob);
  }
  _grow(c) {
    this.group.remove(c.mesh, c.blob); c.mesh.geometry.dispose(); c.blob.geometry.dispose();
    c.cap *= 2;
    const ids = new Int32Array(c.cap); ids.set(c.ids); c.ids = ids;
    const data = new Float32Array(c.cap * 4); data.set(c.data); c.data = data;
    this._chunkMeshes(c);
  }

  _chunkIndex(x, z) {
    return clamp(Math.floor((z - this.b.z0) / CHUNK), 0, this.cz - 1) * this.cx + clamp(Math.floor((x - this.b.x0) / CHUNK), 0, this.cx - 1);
  }
  _cellIndex(x, z) {
    return clamp(Math.floor((z - this.b.z0) / CELL), 0, this.gz - 1) * this.gx + clamp(Math.floor((x - this.b.x0) / CELL), 0, this.gx - 1);
  }
  _insert(i) {
    const x = this.pos[i * 3], z = this.pos[i * 3 + 2];
    const k = this._cellIndex(x, z), cell = this.cells[k];
    this.cellOf[i] = k; this.cellSlot[i] = cell.length; cell.push(i);
    const ci = this._chunkIndex(x, z), c = this.chunks[ci];
    if (c.n >= c.cap) this._grow(c);
    const s = c.n++;
    c.ids[s] = i; this.chunkOf[i] = ci; this.chunkSlot[i] = s;
    c.data[s * 4] = x; c.data[s * 4 + 1] = this.pos[i * 3 + 1]; c.data[s * 4 + 2] = z; c.data[s * 4 + 3] = this.shade[i];
    c.dirty = true;
  }
  _detach(i) {
    const cell = this.cells[this.cellOf[i]], s = this.cellSlot[i], last = cell.pop();
    if (last !== i) { cell[s] = last; this.cellSlot[last] = s; }
    const c = this.chunks[this.chunkOf[i]], cs = this.chunkSlot[i], li = --c.n;
    if (cs !== li) {
      const j = c.ids[li]; c.ids[cs] = j; this.chunkSlot[j] = cs;
      c.data.copyWithin(cs * 4, li * 4, li * 4 + 4);
    }
    c.dirty = true;
  }

  // 歩いて行ける場所を調べる（回収できない所には弾を置かない）
  _buildReach() {
    const { b } = this, w = Math.ceil((b.x1 - b.x0) / WALK), h = Math.ceil((b.z1 - b.z0) / WALK);
    const blocked = new Uint8Array(w * h), reach = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = b.x0 + (i + 0.5) * WALK, z = b.z0 + (j + 0.5) * WALK;
      if (x < b.x0 + PR || x > b.x1 - PR || z < b.z0 + PR || z > b.z1 - PR) blocked[j * w + i] = 1;
    }
    for (const o of this.stage.obstacles) {
      for (let j = Math.max(0, Math.floor((o.z0 - PR - b.z0) / WALK)); j <= Math.min(h - 1, Math.floor((o.z1 + PR - b.z0) / WALK)); j++)
        for (let i = Math.max(0, Math.floor((o.x0 - PR - b.x0) / WALK)); i <= Math.min(w - 1, Math.floor((o.x1 + PR - b.x0) / WALK)); i++) {
          const x = b.x0 + (i + 0.5) * WALK, z = b.z0 + (j + 0.5) * WALK;
          if (x > o.x0 - PR && x < o.x1 + PR && z > o.z0 - PR && z < o.z1 + PR) blocked[j * w + i] = 1;
        }
    }
    const s = this.stage.spawn;
    const q = [Math.floor((s.z - b.z0) / WALK) * w + Math.floor((s.x - b.x0) / WALK)];
    reach[q[0]] = 1;
    for (let k = 0; k < q.length; k++) {
      const c = q[k], i = c % w, j = (c / w) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
        const n = nj * w + ni;
        if (!reach[n] && !blocked[n]) { reach[n] = 1; q.push(n); }
      }
    }
    const near = new Uint8Array(w * h);
    for (const c of q) {
      const i = c % w, j = (c / w) | 0;
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
        const ni = i + di, nj = j + dj;
        if (ni >= 0 && nj >= 0 && ni < w && nj < h) near[nj * w + ni] = 1;
      }
    }
    this.walkW = w; this.walkH = h; this.near = near;
  }
  insideObstacle(x, z, m) {
    for (const o of this.stage.obstacles) if (x > o.x0 - m && x < o.x1 + m && z > o.z0 - m && z < o.z1 + m) return o;
    return null;
  }
  reachable(x, z) {
    const b = this.b;
    if (x < b.x0 + 0.08 || x > b.x1 - 0.08 || z < b.z0 + 0.08 || z > b.z1 - 0.08) return false;
    if (!this.near[Math.floor((z - b.z0) / WALK) * this.walkW + Math.floor((x - b.x0) / WALK)]) return false;
    return !this.insideObstacle(x, z, 0.04);
  }

  _spawn(seed) {
    const r = rng(seed), b = this.b, st = this.stage, W = b.x1 - b.x0, D = b.z1 - b.z0;
    const gauss = () => (r() + r() + r() - 1.5) / 1.5;
    const clusters = [];
    const nc = Math.round(W * D / 13);
    for (let i = 0; i < nc * 3 && clusters.length < nc; i++) {
      const x = b.x0 + r() * W, z = b.z0 + r() * D;
      if (this.reachable(x, z)) clusters.push([x, z, 0.3 + r() * 1.3, r()]);
    }
    const ao = st.aoTex.image, aoData = ao.getContext('2d').getImageData(0, 0, ao.width, ao.height).data;
    const front = Math.round(this.count * (st.id === 0 ? 0.17 : 0.06));
    let i = 0, guard = 0;
    while (i < this.count && guard++ < this.count * 40) {
      let x, z;
      const t = r();
      if (i < front) { x = st.spawn.x + gauss() * 4.2; z = st.spawn.z - 2.6 + gauss() * 3.2; }
      else if (t < 0.5) { const c = clusters[(r() * clusters.length) | 0]; x = c[0] + gauss() * c[2]; z = c[1] + gauss() * c[2]; }
      else if (t < 0.66) {
        const o = st.obstacles[(r() * st.obstacles.length) | 0], off = 0.05 + r() * r() * 0.6;
        if (r() < 0.5) { x = o.x0 + r() * (o.x1 - o.x0); z = r() < 0.5 ? o.z0 - off : o.z1 + off; }
        else { z = o.z0 + r() * (o.z1 - o.z0); x = r() < 0.5 ? o.x0 - off : o.x1 + off; }
      } else { x = b.x0 + r() * W; z = b.z0 + r() * D; }
      if (!this.reachable(x, z)) continue;
      this.pos[i * 3] = x; this.pos[i * 3 + 2] = z; this.home[i * 2] = x; this.home[i * 2 + 1] = z;
      const px = clamp(Math.floor((x - b.x0) / W * ao.width), 0, ao.width - 1), pz = clamp(Math.floor((z - b.z0) / D * ao.height), 0, ao.height - 1);
      const a = aoData[(pz * ao.width + px) * 4] / 255;
      this.shade[i] = (0.45 + 0.55 * a) * (0.9 + r() * 0.1);
      i++;
    }
    for (; i < this.count; i++) { this.pos[i * 3] = st.spawn.x; this.pos[i * 3 + 2] = st.spawn.z - 1; this.home[i * 2] = st.spawn.x; this.home[i * 2 + 1] = st.spawn.z - 1; this.shade[i] = 1; }
  }

  // 半径内の静止している弾を集める（距離の近い順とは限らない）
  query(x, z, radius, test, out, limit = 1e9) {
    const b = this.b;
    const i0 = Math.max(0, Math.floor((x - radius - b.x0) / CELL)), i1 = Math.min(this.gx - 1, Math.floor((x + radius - b.x0) / CELL));
    const j0 = Math.max(0, Math.floor((z - radius - b.z0) / CELL)), j1 = Math.min(this.gz - 1, Math.floor((z + radius - b.z0) / CELL));
    const r2 = radius * radius;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cell = this.cells[j * this.gx + i];
      for (let k = 0; k < cell.length; k++) {
        const id = cell[k], dx = this.pos[id * 3] - x, dz = this.pos[id * 3 + 2] - z, d2 = dx * dx + dz * dz;
        if (d2 <= r2 && (!test || test(this.pos[id * 3], this.pos[id * 3 + 2]))) out.push([id, d2]);
      }
    }
    // 転がっている弾も対象
    for (const id of this.active) {
      const dx = this.pos[id * 3] - x, dz = this.pos[id * 3 + 2] - z, d2 = dx * dx + dz * dz;
      if (d2 <= r2 && this.pos[id * 3 + 1] < 0.6 && (!test || test(this.pos[id * 3], this.pos[id * 3 + 2]))) out.push([id, d2]);
    }
    if (out.length > limit) { out.sort((a, c) => a[1] - c[1]); out.length = limit; }
    return out;
  }

  // 回収：状態を「回収済み」にして二度と数えない。見た目は吸い込み先へ飛んで消える。
  collect(ids, target, dur = 0.28, arc = 0.25) {
    let n = 0;
    for (const id of ids) {
      if (this.state[id] === 1) continue;
      if (this.state[id] === 0) this._detach(id);
      else { const k = this.active.indexOf(id); if (k >= 0) { this.active[k] = this.active[this.active.length - 1]; this.active.pop(); } }
      this.state[id] = 1; this.remaining--; n++;
      if (this.fly.length < MAX_FLY) this.fly.push({ x: this.pos[id * 3], y: this.pos[id * 3 + 1], z: this.pos[id * 3 + 2], s: this.shade[id], t: -Math.random() * 0.08, d: dur * (0.8 + Math.random() * 0.4), arc: arc * (0.5 + Math.random()), target });
    }
    return n;
  }
  activate(id, vx, vy, vz) {
    if (this.state[id] === 1) return false;
    if (this.state[id] === 0) {
      if (this.active.length >= MAX_ACTIVE) return false;
      this._detach(id); this.state[id] = 2; this.active.push(id);
      this.vel[id * 3] = 0; this.vel[id * 3 + 1] = 0; this.vel[id * 3 + 2] = 0;
    }
    this.vel[id * 3] += vx; this.vel[id * 3 + 1] += vy; this.vel[id * 3 + 2] += vz;
    return true;
  }
  _sleep(k) {
    const id = this.active[k];
    this.active[k] = this.active[this.active.length - 1]; this.active.pop();
    if (!this.reachable(this.pos[id * 3], this.pos[id * 3 + 2])) { this.pos[id * 3] = this.home[id * 2]; this.pos[id * 3 + 2] = this.home[id * 2 + 1]; }
    this.pos[id * 3 + 1] = 0; this.state[id] = 0; this._insert(id);
  }

  update(dt, camPos, quality) {
    const { pos, vel, b } = this;
    for (let k = this.active.length - 1; k >= 0; k--) {
      const id = this.active[k], p = id * 3;
      vel[p + 1] -= 9.8 * dt;
      let x = pos[p] + vel[p] * dt, y = pos[p + 1] + vel[p + 1] * dt, z = pos[p + 2] + vel[p + 2] * dt;
      if (y <= 0) {
        y = 0;
        vel[p + 1] = vel[p + 1] < -0.45 ? -vel[p + 1] * 0.42 : 0;
        const f = Math.exp(-3.4 * dt); vel[p] *= f; vel[p + 2] *= f;
      }
      if (x < b.x0 + 0.1 || x > b.x1 - 0.1) { vel[p] *= -0.5; x = clamp(x, b.x0 + 0.1, b.x1 - 0.1); }
      if (z < b.z0 + 0.1 || z > b.z1 - 0.1) { vel[p + 2] *= -0.5; z = clamp(z, b.z0 + 0.1, b.z1 - 0.1); }
      const o = this.insideObstacle(x, z, 0.04);
      if (o) {
        if (pos[p] <= o.x0 - 0.039 || pos[p] >= o.x1 + 0.039) { vel[p] *= -0.45; x = pos[p]; }
        else { vel[p + 2] *= -0.45; z = pos[p + 2]; }
      }
      pos[p] = x; pos[p + 1] = y; pos[p + 2] = z;
      if (y === 0 && vel[p + 1] === 0 && vel[p] * vel[p] + vel[p + 2] * vel[p + 2] < 0.004) this._sleep(k);
    }
    const ad = this.activeMesh.geometry.attributes.iPos, a = ad.array;
    for (let k = 0; k < this.active.length; k++) {
      const id = this.active[k];
      a[k * 4] = pos[id * 3]; a[k * 4 + 1] = pos[id * 3 + 1]; a[k * 4 + 2] = pos[id * 3 + 2]; a[k * 4 + 3] = this.shade[id];
    }
    ad.needsUpdate = true;
    this.activeMesh.geometry.instanceCount = this.activeBlob.geometry.instanceCount = this.active.length;

    const fd = this.flyMesh.geometry.attributes.iPos, f = fd.array;
    let n = 0;
    for (let k = this.fly.length - 1; k >= 0; k--) {
      const q = this.fly[k];
      q.t += dt;
      const u = clamp(q.t / q.d, 0, 1);
      if (u >= 1) { this.fly[k] = this.fly[this.fly.length - 1]; this.fly.pop(); continue; }
      const e = u * u * (1.6 - 0.6 * u), tg = q.target;
      f[n * 4] = q.x + (tg.x - q.x) * e; f[n * 4 + 1] = q.y + (tg.y - q.y) * e + Math.sin(u * Math.PI) * q.arc; f[n * 4 + 2] = q.z + (tg.z - q.z) * e; f[n * 4 + 3] = q.s;
      n++;
    }
    fd.needsUpdate = true; this.flyMesh.geometry.instanceCount = n;

    // 遠い区画は描く数を減らし、影の丸は近くだけ
    const far = quality === 'low' ? 18 : 30, blobD = quality === 'low' ? 7 : 16;
    for (const c of this.chunks) {
      const d = Math.hypot(c.center.x - camPos.x, c.center.z - camPos.z);
      const frac = d > far * 1.6 ? 0.4 : d > far ? 0.65 : 1;
      c.mesh.geometry.instanceCount = Math.ceil(c.n * frac);
      c.mesh.visible = c.n > 0;
      c.blob.visible = c.n > 0 && d < blobD;
      c.blob.geometry.instanceCount = c.n;
      if (c.dirty) { c.attr.needsUpdate = true; c.dirty = false; }
    }
  }

  bitset() {
    const u = new Uint8Array(Math.ceil(this.count / 8));
    for (let i = 0; i < this.count; i++) if (this.state[i] === 1) u[i >> 3] |= 1 << (i & 7);
    return u;
  }
  // 残りの弾の場所（少なくなった時の目印用）
  someRemaining(px, pz, max) {
    const out = [];
    for (let i = 0; i < this.count; i++) if (this.state[i] !== 1) {
      const dx = this.pos[i * 3] - px, dz = this.pos[i * 3 + 2] - pz;
      out.push([i, dx * dx + dz * dz]);
    }
    out.sort((a, c) => a[1] - c[1]);
    return out.slice(0, max).map(o => ({ x: this.pos[o[0] * 3], z: this.pos[o[0] * 3 + 2], d: Math.sqrt(o[1]) }));
  }
  dispose() {
    for (const c of this.chunks) { c.mesh.geometry.dispose(); c.blob.geometry.dispose(); }
    this.activeMesh.geometry.dispose(); this.flyMesh.geometry.dispose(); this.activeBlob.geometry.dispose();
    this.mat.dispose(); this.blobMat.dispose();
  }
}
