// ================= soft dough =================
function cubeSphere(N) {
  const dirs = [], idx = [], map = new Map();
  const vid = (x, y, z) => {
    const key = x + ',' + y + ',' + z;
    let i = map.get(key);
    if (i === undefined) {
      i = dirs.length / 3;
      const a = Math.tan((x / N * 2 - 1) * Math.PI / 4), b = Math.tan((y / N * 2 - 1) * Math.PI / 4), c = Math.tan((z / N * 2 - 1) * Math.PI / 4);
      const l = Math.hypot(a, b, c);
      dirs.push(a / l, b / l, c / l);
      map.set(key, i);
    }
    return i;
  };
  const faces = [
    (u, v) => [N, v, N - u], (u, v) => [0, v, u], (u, v) => [u, N, N - v],
    (u, v) => [u, 0, v], (u, v) => [u, v, N], (u, v) => [N - u, v, 0],
  ];
  for (const f of faces) for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) {
    const a = vid(...f(u, v)), b = vid(...f(u + 1, v)), c = vid(...f(u + 1, v + 1)), d = vid(...f(u, v + 1));
    idx.push(a, b, c, a, c, d);
  }
  return { dirs: new Float32Array(dirs), index: new Uint32Array(idx), n: dirs.length / 3 };
}

function breadGeometry(n, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aRest', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aBrown', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setAttribute('aMask', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

class SoftDough {
  constructor(parent, R = 0.82, detail = 44) {
    const cs = cubeSphere(detail);
    this.cs = cs; this.n = cs.n; this.R = R;
    this.off = new Float32Array(cs.n * 3);
    this.tmp = new Float32Array(cs.n * 3);
    this.geo = breadGeometry(cs.n, cs.index);
    // neighbour table for surface relaxation
    const nb = Array.from({ length: cs.n }, () => new Set());
    for (let t = 0; t < cs.index.length; t += 3) {
      const a = cs.index[t], b = cs.index[t + 1], c = cs.index[t + 2];
      nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b);
    }
    this.nbStart = new Int32Array(cs.n + 1);
    const list = [];
    nb.forEach((s, i) => { this.nbStart[i] = list.length; list.push(...s); });
    this.nbStart[cs.n] = list.length;
    this.nb = new Int32Array(list);
    this.lump = new Float32Array(cs.n);
    const rest = this.geo.attributes.aRest.array;
    for (let i = 0; i < cs.n; i++) {
      const x = cs.dirs[i * 3], y = cs.dirs[i * 3 + 1], z = cs.dirs[i * 3 + 2];
      this.lump[i] = fbm3(x * 2.4 + 3, y * 2.4, z * 2.4) * 1.0 + fbm3(x * 6, y * 6 + 9, z * 6) * 0.45;
      rest[i * 3] = x * R; rest[i * 3 + 1] = y * R; rest[i * 3 + 2] = z * R;
    }
    this.mat = doughMaterial({ mottle: 0.4 });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
    this.state = { smooth: 0, flat: 0, sheetW: 2.6, sheetL: 2.0, sheetH: 0.14, height: 0.62, scale: 1, puff: 0, bubbles: 0, shaggy: 0 };
    this.dirty = true;
    this.vol0 = 0;
    this.build();
  }
  // resting shape for vertex i (before hands touch it)
  base(i, out) {
    const d = this.cs.dirs, s = this.state, R = this.R * s.scale;
    const x = d[i * 3], y = d[i * 3 + 1], z = d[i * 3 + 2];
    const H = s.height * (1 + s.puff * 0.18);
    let spread = 1 + 0.10 * smooth(0.45, -0.25, y) * (1 - s.puff * 0.4);
    let bx = x * R * spread, bz = z * R * spread;
    let by = (y > 0 ? y * R * H : y * R * 0.20) + R * 0.19;
    const rough = 1 - s.smooth;
    const L = this.lump[i] * (rough * 0.16 + 0.012 + s.shaggy * 0.2) * R;
    bx += x * L; by += y * L * 0.8; bz += z * L;
    if (s.bubbles > 0 && y > -0.1) {
      const b = Math.max(0, vn3(x * 7 + 1, y * 7, z * 7) - 0.66) * s.bubbles * 0.17 * R;
      bx += x * b; by += y * b; bz += z * b;
    }
    if (s.flat > 0) {
      const m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
      let qx = x / m, qy = y / m, qz = z / m;
      // round the corners of the sheet
      const n4 = Math.pow(Math.pow(Math.abs(qx), 6) + Math.pow(Math.abs(qz), 6), 1 / 6);
      if (n4 > 1) { qx /= n4; qz /= n4; }
      const wob = 1 + 0.035 * fbm3(qx * 2.2, qz * 2.2, 4);
      const fx = qx * s.sheetW / 2 * wob, fz = qz * s.sheetL / 2 * wob;
      const fy = (qy + 1) / 2 * s.sheetH * (1 + 0.08 * fbm3(qx * 3, qz * 3, 8)) * (1 - 0.35 * Math.pow(Math.max(Math.abs(qx), Math.abs(qz)), 10));
      bx = lerp(bx, fx, s.flat); by = lerp(by, fy, s.flat); bz = lerp(bz, fz, s.flat);
    }
    out[0] = bx; out[1] = by; out[2] = bz;
  }
  build() {
    const P = this.geo.attributes.position.array, o = this.off, b = [0, 0, 0];
    for (let i = 0; i < this.n; i++) {
      this.base(i, b);
      const j = i * 3;
      let y = b[1] + o[j + 1];
      if (y < 0.012) y = 0.012 * Math.exp((y - 0.012) * 4);   // the board stops it
      P[j] = b[0] + o[j]; P[j + 1] = y; P[j + 2] = b[2] + o[j + 2];
    }
    // keep the volume: squash one way and it bulges the other
    if (this.state.flat < 0.02) {
      const want = this.targetVolume();
      const vol = this.volume(P);
      if (vol > 0.01) {
        const k = clamp(Math.sqrt(want / vol), 0.82, 1.28);
        let cx = 0, cz = 0;
        for (let i = 0; i < this.n; i++) { cx += P[i * 3]; cz += P[i * 3 + 2]; }
        cx /= this.n; cz /= this.n;
        for (let i = 0; i < this.n; i++) { P[i * 3] = cx + (P[i * 3] - cx) * k; P[i * 3 + 2] = cz + (P[i * 3 + 2] - cz) * k; }
      }
    }
    const br = this.geo.attributes.aBrown.array;
    for (let i = 0; i < this.n; i++) br[i] = 0.5;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aBrown.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
    this.mat.userData.u.uSmooth.value = this.state.smooth;
    this.dirty = false;
  }
  volume(P) {
    const I = this.cs.index;
    let v = 0;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
    }
    return v / 6;
  }
  targetVolume() {
    const s = this.state, R = this.R * s.scale;
    return 4 / 3 * Math.PI * R * R * R * (s.height * (1 + s.puff * 0.18) + 0.2) / 2 * 1.12;
  }
  // press down with a fingertip / palm at local point p
  press(p, depth, radius) {
    const P = this.geo.attributes.position.array, o = this.off, r2 = radius * radius;
    for (let i = 0; i < this.n; i++) {
      const j = i * 3, dx = P[j] - p.x, dz = P[j + 2] - p.z, q = (dx * dx + dz * dz) / r2;
      if (q > 4) continue;
      const w = Math.exp(-q * 1.6);
      const hk = clamp(P[j + 1] / (this.R * 0.6));
      o[j + 1] -= depth * w * hk * clamp(P[j + 1] / 0.25);
      const d = Math.sqrt(dx * dx + dz * dz) + 1e-5;
      const push = depth * 0.55 * Math.exp(-Math.pow(Math.sqrt(q) - 1.0, 2) * 2.5);
      o[j] += dx / d * push; o[j + 2] += dz / d * push;
      o[j + 1] += push * 0.35 * hk;
    }
    this.dirty = true;
  }
  // pull the material near point p by delta
  drag(p, delta, radius) {
    const P = this.geo.attributes.position.array, o = this.off, r2 = radius * radius;
    for (let i = 0; i < this.n; i++) {
      const j = i * 3, dx = P[j] - p.x, dy = P[j + 1] - p.y, dz = P[j + 2] - p.z;
      const q = (dx * dx + dy * dy * 0.5 + dz * dz) / r2;
      if (q > 5) continue;
      const w = Math.exp(-q * 1.2);
      o[j] += delta.x * w; o[j + 1] += delta.y * w * clamp(P[j + 1] / 0.2); o[j + 2] += delta.z * w;
    }
    // never let it tear apart
    const lim = this.R * 1.15;
    for (let i = 0; i < this.n; i++) {
      const j = i * 3, l = Math.hypot(o[j], o[j + 2]);
      if (l > lim) { o[j] *= lim / l; o[j + 2] *= lim / l; }
      o[j + 1] = clamp(o[j + 1], -this.R * 0.5, this.R * 0.6);
    }
    this.dirty = true;
  }
  // the dough slowly gathers itself back together
  relax(dt, elastic = 0.6, smoothing = 0.35) {
    const o = this.off, t = this.tmp, nb = this.nb, st = this.nbStart;
    let energy = 0;
    const k = Math.exp(-elastic * dt), s = clamp(smoothing * dt * 30, 0, 0.6);
    for (let i = 0; i < this.n; i++) {
      let ax = 0, ay = 0, az = 0;
      const a = st[i], b = st[i + 1];
      for (let q = a; q < b; q++) { const j = nb[q] * 3; ax += o[j]; ay += o[j + 1]; az += o[j + 2]; }
      const c = 1 / (b - a), j = i * 3;
      t[j] = lerp(o[j], ax * c, s) * k; t[j + 1] = lerp(o[j + 1], ay * c, s) * k; t[j + 2] = lerp(o[j + 2], az * c, s) * k;
      energy += Math.abs(t[j]) + Math.abs(t[j + 1]) + Math.abs(t[j + 2]);
    }
    this.off.set(t);
    if (energy / this.n > 0.0015) this.dirty = true;
  }
  topAt(x, z, radius = 0.3) {
    const P = this.geo.attributes.position.array;
    let h = 0;
    for (let i = 0; i < this.n; i += 3) {
      const dx = P[i * 3] - x, dz = P[i * 3 + 2] - z;
      if (dx * dx + dz * dz < radius * radius && P[i * 3 + 1] > h) h = P[i * 3 + 1];
    }
    return h;
  }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}

// ================= a rolled-out sheet that can be curled up =================
// s runs from the near edge (where rolling starts) to the far edge
class SheetRoll {
  constructor(parent, o) {
    this.o = Object.assign({ L: 2.0, h: 0.085, width: s => 1.6, layers: 0, bend: 0 }, o);
    const NU = 40, NS = 220;
    this.NU = NU; this.NS = NS;
    const verts = [];   // [u(-1..1), s(0..1), face(0 bottom..1 top), kind]
    const idx = [];
    const grid = (nu, ns, fn, flip) => {
      const base = verts.length;
      for (let j = 0; j <= ns; j++) for (let i = 0; i <= nu; i++) verts.push(fn(i / nu, j / ns));
      for (let j = 0; j < ns; j++) for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
        if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
      }
    };
    grid(NU, NS, (u, s) => [u * 2 - 1, s, 1, 0], false);
    grid(NU, NS, (u, s) => [u * 2 - 1, s, 0, 0], true);
    grid(4, NS, (t, s) => [1, s, t, 1], true);
    grid(4, NS, (t, s) => [-1, s, t, 1], false);
    grid(NU, 4, (u, t) => [u * 2 - 1, 0, t, 2], false);
    grid(NU, 4, (u, t) => [u * 2 - 1, 1, t, 2], true);
    this.verts = verts;
    this.geo = breadGeometry(verts.length, new Uint32Array(idx));
    const rest = this.geo.attributes.aRest.array, br = this.geo.attributes.aBrown.array, mask = this.geo.attributes.aMask.array;
    verts.forEach(([u, s, f, kind], i) => {
      rest[i * 3] = u * this.o.width(s) / 2; rest[i * 3 + 1] = f * this.o.h + (kind ? 0 : 0); rest[i * 3 + 2] = s * this.o.L;
      br[i] = 0.5;
      if (this.o.layers && kind) mask[i * 3 + 1] = Math.sin(f * Math.PI * 9) > 0.2 ? 0.9 : -0.8;
    });
    this.mat = doughMaterial({ mottle: 0.35, layer: this.o.layers ? 1 : 0 });
    this.mat.userData.u.uBump.value = 0.8;
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
    this.p = 0;
    this.set(0);
  }
  set(p, bend = 0) {
    this.p = p;
    const { L, h, width } = this.o;
    const r0 = h * 0.75, rho = s => Math.sqrt(r0 * r0 + h * s / Math.PI), theta = s => TAU / h * (rho(s) - r0);
    const sf = p * L, thF = theta(sf), rF = rho(sf);
    const P = this.geo.attributes.position.array;
    const zc = L / 2 - sf;
    this.verts.forEach(([u, sn, f], i) => {
      const s = sn * L;
      const end = Math.pow(Math.abs(sn * 2 - 1), 14);
      let w = width(sn) / 2 * (1 - 0.06 * end);
      const x = u * w * (1 + 0.025 * vn3(sn * 9, 1, u * 3));
      const edge = 1 - 0.55 * Math.pow(Math.abs(u), 12) - 0.5 * end;
      const th = h * edge * (1 + 0.14 * fbm3(u * 3, sn * 7, 2));
      const lift = (f - 0.5) * th;
      let y, z;
      if (s >= sf) { y = h * 0.5 + lift + 0.006; z = L / 2 - s; }
      else {
        const al = thF - theta(s), r = rho(s) - lift * 1.04;
        z = zc + Math.sin(al) * r;
        y = rF + h * 0.5 - Math.cos(al) * r;
      }
      const bx = x / (width(0) / 2);
      P[i * 3] = x * (1 - 0.06 * bend * bx * bx);
      P[i * 3 + 1] = Math.max(0.004, y * (1 - 0.25 * bend * bx * bx));
      P[i * 3 + 2] = z + bend * 0.5 * bx * bx;
    });
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
  }
  // z of the rolling front, in local space
  frontZ() { return this.o.L / 2 - this.p * this.o.L; }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}
