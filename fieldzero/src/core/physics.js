// 当たり判定と視線判定。箱(向き付き)と円柱と地面の高さだけを扱う。
export class World {
  constructor(bounds) {
    this.bounds = bounds; // {minX,maxX,minZ,maxZ}
    this.cell = 4;
    this.grid = new Map();
    this.all = [];
    this.height = () => 0;
    this.stamp = 0;
  }
  _add(c) {
    this.all.push(c);
    const s = this.cell;
    for (let i = Math.floor(c.minX / s); i <= Math.floor(c.maxX / s); i++)
      for (let j = Math.floor(c.minZ / s); j <= Math.floor(c.maxZ / s); j++) {
        const k = i * 4096 + j;
        let a = this.grid.get(k); if (!a) this.grid.set(k, a = []);
        a.push(c);
      }
    return c;
  }
  // 中心(x,z)、大きさ(w,d)、下端 y0、上端 y1、Y回転
  box(x, z, w, d, y0, y1, ry = 0, extra) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const ex = (Math.abs(c) * w + Math.abs(s) * d) / 2, ez = (Math.abs(s) * w + Math.abs(c) * d) / 2;
    return this._add({ t: 0, x, z, hw: w / 2, hd: d / 2, c, s, y0, y1, minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez, ...extra });
  }
  cyl(x, z, r, y0, y1, extra) { return this._add({ t: 1, x, z, r, y0, y1, minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, ...extra }); }

  query(minX, minZ, maxX, maxZ, out = []) {
    out.length = 0; const s = this.cell, st = ++this.stamp;
    for (let i = Math.floor(minX / s); i <= Math.floor(maxX / s); i++)
      for (let j = Math.floor(minZ / s); j <= Math.floor(maxZ / s); j++) {
        const a = this.grid.get(i * 4096 + j); if (!a) continue;
        for (const c of a) if (c._st !== st) { c._st = st; out.push(c); }
      }
    return out;
  }

  // 足元の高さ(地面か、乗れる箱の上面)
  floorAt(x, z, y, step = 0.45, r = 0.25) {
    let h = this.height(x, z);
    for (const c of this.query(x - r, z - r, x + r, z + r, this._q1 || (this._q1 = []))) {
      if (c.y1 > y + step || c.y1 <= h) continue;
      if (this._overlap(c, x, z, r * 0.6)) h = c.y1;
    }
    return h;
  }
  _overlap(c, x, z, r) {
    const dx = x - c.x, dz = z - c.z;
    if (c.t === 1) return dx * dx + dz * dz < (c.r + r) * (c.r + r);
    const lx = c.c * dx - c.s * dz, lz = c.s * dx + c.c * dz;
    const qx = Math.max(Math.abs(lx) - c.hw, 0), qz = Math.max(Math.abs(lz) - c.hd, 0);
    return qx * qx + qz * qz < r * r;
  }

  // 円(半径 r、足元 y、背の高さ h)を押し戻す
  collide(p, r, h, step = 0.45) {
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const c of this.query(p.x - r, p.z - r, p.x + r, p.z + r, this._q2 || (this._q2 = []))) {
        if (c.y1 <= p.y + step || c.y0 >= p.y + h) continue;
        const dx = p.x - c.x, dz = p.z - c.z;
        if (c.t === 1) {
          const d = Math.hypot(dx, dz), m = c.r + r;
          if (d < m) { const k = (m - d) / (d || 1); p.x += (d ? dx : 1) * k; p.z += dz * k; moved = true; }
        } else {
          let lx = c.c * dx - c.s * dz, lz = c.s * dx + c.c * dz;
          const cx = Math.max(-c.hw, Math.min(c.hw, lx)), cz = Math.max(-c.hd, Math.min(c.hd, lz));
          let ox = lx - cx, oz = lz - cz; let d = Math.hypot(ox, oz);
          if (d >= r) continue;
          if (d > 1e-6) { lx = cx + ox / d * r; lz = cz + oz / d * r; }
          else { // 中に入った
            const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz);
            if (px < pz) lx = Math.sign(lx || 1) * (c.hw + r); else lz = Math.sign(lz || 1) * (c.hd + r);
          }
          p.x = c.x + c.c * lx + c.s * lz; p.z = c.z - c.s * lx + c.c * lz; moved = true;
        }
      }
      if (!moved) break;
    }
    const b = this.bounds;
    p.x = Math.max(b.minX + r, Math.min(b.maxX - r, p.x));
    p.z = Math.max(b.minZ + r, Math.min(b.maxZ - r, p.z));
  }

  // レイ(原点 o、単位ベクトル d)。当たるまでの距離を返す
  ray(o, d, max = 100, ignoreSoft = false) {
    let best = max;
    const x1 = o.x + d.x * max, z1 = o.z + d.z * max;
    // レイが通るマスだけ調べる
    const n = Math.ceil(Math.hypot(d.x, d.z) * max / this.cell) + 1;
    const st = ++this.stamp; const list = [];
    for (let i = 0; i <= n; i++) {
      const x = o.x + (x1 - o.x) * i / n, z = o.z + (z1 - o.z) * i / n;
      const gi = Math.floor(x / this.cell), gj = Math.floor(z / this.cell);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const l = this.grid.get((gi + a) * 4096 + gj + b); if (!l) continue;
        for (const c of l) if (c._st !== st) { c._st = st; list.push(c); }
      }
    }
    for (const c of list) {
      if (ignoreSoft && c.soft) continue;
      const t = c.t === 1 ? rayCyl(o, d, c) : rayBox(o, d, c);
      if (t >= 0 && t < best) best = t;
    }
    // 地面
    for (let t = 1; t < best; t += 1.0) {
      const y = o.y + d.y * t;
      if (y < this.height(o.x + d.x * t, o.z + d.z * t)) { best = t; break; }
    }
    return best;
  }
  clear(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    return this.ray(a, { x: dx / l, y: dy / l, z: dz / l }, l, true) >= l - 0.05;
  }
}

function rayBox(o, d, c) {
  const dx = o.x - c.x, dz = o.z - c.z;
  const ox = c.c * dx - c.s * dz, oz = c.s * dx + c.c * dz;
  const vx = c.c * d.x - c.s * d.z, vz = c.s * d.x + c.c * d.z;
  let t0 = 0, t1 = 1e9;
  for (const [p, v, lo, hi] of [[ox, vx, -c.hw, c.hw], [o.y, d.y, c.y0, c.y1], [oz, vz, -c.hd, c.hd]]) {
    if (Math.abs(v) < 1e-8) { if (p < lo || p > hi) return -1; continue; }
    let a = (lo - p) / v, b = (hi - p) / v; if (a > b) { const s = a; a = b; b = s; }
    t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return -1;
  }
  return t0;
}
function rayCyl(o, d, c) {
  const ox = o.x - c.x, oz = o.z - c.z;
  const A = d.x * d.x + d.z * d.z; if (A < 1e-8) return -1;
  const B = ox * d.x + oz * d.z, C = ox * ox + oz * oz - c.r * c.r;
  const disc = B * B - A * C; if (disc < 0) return -1;
  const t = (-B - Math.sqrt(disc)) / A; if (t < 0) return -1;
  const y = o.y + d.y * t;
  return y >= c.y0 && y <= c.y1 ? t : -1;
}

// 経路探し(格子の A*)
export class Nav {
  constructor(world, cell = 1.25) {
    const b = world.bounds;
    this.w = world; this.cell = cell; this.x0 = b.minX; this.z0 = b.minZ;
    this.nx = Math.ceil((b.maxX - b.minX) / cell); this.nz = Math.ceil((b.maxZ - b.minZ) / cell);
    this.free = new Uint8Array(this.nx * this.nz);
    const p = { x: 0, y: 0, z: 0 };
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      p.x = this.x0 + (i + 0.5) * cell; p.z = this.z0 + (j + 0.5) * cell; p.y = world.height(p.x, p.z);
      const x = p.x, z = p.z;
      world.collide(p, 0.34, 1.7);
      this.free[j * this.nx + i] = Math.hypot(p.x - x, p.z - z) < 0.2 ? 1 : 0;
    }
    // 一番大きいつながりだけを使う
    const comp = new Int32Array(this.free.length).fill(-1); let bestId = -1, bestN = 0, id = 0;
    for (let s = 0; s < this.free.length; s++) {
      if (!this.free[s] || comp[s] >= 0) continue;
      const q = [s]; comp[s] = id; let n = 0;
      while (q.length) {
        const c = q.pop(); n++;
        const i = c % this.nx, j = (c / this.nx) | 0;
        for (const [a, b2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = i + a, y = j + b2; if (x < 0 || y < 0 || x >= this.nx || y >= this.nz) continue;
          const k = y * this.nx + x; if (this.free[k] && comp[k] < 0) { comp[k] = id; q.push(k); }
        }
      }
      if (n > bestN) { bestN = n; bestId = id; } id++;
    }
    for (let i = 0; i < this.free.length; i++) if (comp[i] !== bestId) this.free[i] = 0;
  }
  idx(x, z) { const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell); return (i < 0 || j < 0 || i >= this.nx || j >= this.nz) ? -1 : j * this.nx + i; }
  pos(k) { return { x: this.x0 + (k % this.nx + 0.5) * this.cell, z: this.z0 + (((k / this.nx) | 0) + 0.5) * this.cell }; }
  nearest(x, z) {
    let k = this.idx(x, z); if (k >= 0 && this.free[k]) return k;
    let best = -1, bd = 1e18;
    for (let i = 0; i < this.free.length; i++) { if (!this.free[i]) continue; const p = this.pos(i); const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i; } }
    return best;
  }
  random(r, x, z, rad) {
    for (let t = 0; t < 30; t++) {
      const k = this.idx(x + (r() - 0.5) * 2 * rad, z + (r() - 0.5) * 2 * rad);
      if (k >= 0 && this.free[k]) return this.pos(k);
    }
    return this.pos(this.nearest(x, z));
  }
  path(ax, az, bx, bz, r) {
    const s = this.nearest(ax, az), g = this.nearest(bx, bz);
    if (s < 0 || g < 0 || s === g) return [];
    const N = this.free.length, nx = this.nx;
    const cost = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const heap = [[0, s]]; cost[s] = 0;
    const gi = g % nx, gj = (g / nx) | 0;
    const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let a = i * 2 + 1, m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const jitter = r ? r() * 1000 : 0;
    let found = false;
    while (heap.length) {
      const [, c] = pop(); if (closed[c]) continue; closed[c] = 1;
      if (c === g) { found = true; break; }
      const i = c % nx, j = (c / nx) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= nx || y >= this.nz) continue;
        const k = y * nx + x; if (!this.free[k] || closed[k]) continue;
        if (di && dj && (!this.free[j * nx + x] || !this.free[y * nx + i])) continue;
        const wob = 1 + 0.6 * (((Math.sin(k * 12.9898 + jitter) * 43758.5453) % 1 + 1) % 1); // 人ごとに違う道
        const nc = cost[c] + (di && dj ? 1.414 : 1) * wob;
        if (nc < cost[k]) { cost[k] = nc; from[k] = c; push([nc + Math.hypot(x - gi, y - gj), k]); }
      }
    }
    if (!found) return [];
    const out = []; for (let k = g; k !== s && k >= 0; k = from[k]) out.push(this.pos(k));
    return out.reverse();
  }
}
