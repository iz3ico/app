// ================= the three breads =================
const KINDS = {
  roll: { name: '丸パン', en: 'ROUND ROLL', pieces: 3, temp: 190, min: 14 },
  shoku: { name: '食パン', en: 'SHOKUPAN', pieces: 1, temp: 190, min: 28 },
  croi: { name: 'クロワッサン', en: 'CROISSANT', pieces: 3, temp: 210, min: 17 },
};
const CS_ROLL = cubeSphere(56), CS_LOAF = cubeSphere(72);
const CROI_NS = 240, CROI_NP = 112;
const CROI_INDEX = (() => {
  const idx = [];
  for (let j = 0; j < CROI_NS; j++) for (let i = 0; i < CROI_NP; i++) {
    const a = j * CROI_NP + i, b = j * CROI_NP + (i + 1) % CROI_NP, c = b + CROI_NP, d = a + CROI_NP;
    idx.push(a, b, c, a, c, d);
  }
  return new Uint32Array(idx);
})();

function newBreadGeo(type) {
  if (type === 'croi') return breadGeometry((CROI_NS + 1) * CROI_NP, CROI_INDEX);
  const cs = type === 'roll' ? CS_ROLL : CS_LOAF;
  return breadGeometry(cs.n, cs.index);
}

// p: {proof, rise, seed, scores:[angle]}
function shapeBread(type, geo, p) {
  const P = geo.attributes.position.array, rest = geo.attributes.aRest.array, br = geo.attributes.aBrown.array, mask = geo.attributes.aMask.array;
  const proof = p.proof, rise = p.rise || 0, seed = p.seed || 1, so = seed * 1.37;
  const pr = lerp(0.74, 1.0, clamp(proof)) + Math.max(0, proof - 1) * 0.12;
  const sag = 1 - Math.max(0, proof - 1.15) * 0.4;
  const spring = rise * clamp(0.22 - proof * 0.1, 0.07, 0.19);

  if (type === 'roll') {
    const d = CS_ROLL.dirs, R = 0.52;
    for (let i = 0; i < CS_ROLL.n; i++) {
      const j = i * 3, x = d[j], y = d[j + 1], z = d[j + 2];
      const spread = 1 + 0.08 * smooth(0.35, -0.35, y) + 0.018 * fbm3(x * 2 + so, y * 2, z * 2) + 0.006 * fbm3(x * 9, y * 9 + so, z * 9);
      let off = 0, groove = 0, ear = 0;
      for (const a of p.scores || []) {
        const along = x * Math.cos(a) + z * Math.sin(a), delta = -x * Math.sin(a) + z * Math.cos(a);
        const reach = smooth(0.86, 0.5, Math.abs(along)) * smooth(0.2, 0.45, y);
        if (reach <= 0) continue;
        const open = 0.08 + rise * 0.92;
        const w = 0.012 + 0.13 * open * (1 - Math.min(1, (along / 0.82) ** 2));
        const wob = delta + 0.02 * fbm3(x * 8, y * 8, z * 8 + so);
        const q = Math.abs(wob) / Math.max(w, 1e-3);
        if (q < 1) {
          const g = reach * smooth(1.0, 0.72, q);
          groove = Math.max(groove, g);
          off = Math.min(off, -g * (0.034 + 0.012 * fbm3(x * 14, y * 14, z * 14)) * (1 - 0.35 * rise));
        }
        ear = Math.max(ear, Math.exp(-(((Math.abs(wob) - w - 0.012) / 0.035) ** 2)) * reach * (0.015 + 0.04 * open));
      }
      const r = R * pr * spread * (1 + off + ear * (1 - groove));
      P[j] = x * r * (1 + spring * 0.55);
      P[j + 2] = z * r * (1 + spring * 0.55);
      const h = y > 0 ? y * r * 0.88 * (1 + spring * 1.5) * sag : y * r * 0.27;
      P[j + 1] = Math.max(0.004, h + R * pr * 0.245);
      rest[j] = x * R + so; rest[j + 1] = y * R; rest[j + 2] = z * R;
      let b = 0.16 + 0.80 * smooth(-0.25, 0.95, y) + ear * 5.0;
      if (y < -0.55) b = lerp(b, 0.72, smooth(-0.55, -0.8, y));
      br[i] = b;
      mask[j] = groove; mask[j + 1] = 0; mask[j + 2] = 0;
    }
  } else if (type === 'shoku') {
    const d = CS_LOAF.dirs, hx = 0.975, hz = 0.492, tin = 0.72;
    const fill = lerp(0.46, 0.93, clamp(proof)) + Math.max(0, proof - 1) * 0.16;
    const rim = Math.min(tin, tin * fill) + rise * 0.08;
    const dome = (0.05 + 0.2 * smooth(0.55, 1.05, proof) + rise * 0.2) * sag;
    for (let i = 0; i < CS_LOAF.n; i++) {
      const j = i * 3, x = d[j], y = d[j + 1], z = d[j + 2];
      const n = Math.pow(x ** 12 + y ** 12 + z ** 12, 1 / 12);
      const qx = x / n, qy = y / n, qz = z / n;
      const t = (qy + 1) / 2;
      let py = t * rim;
      const hump = Math.sqrt(Math.max(0, 1 - ((Math.abs(qx) - 0.5) / 0.54) ** 2));
      const across = Math.sqrt(Math.max(0, 1 - 0.86 * qz * qz));
      py += dome * (0.3 + 0.85 * hump) * across * Math.pow(t, 7);
      const over = smooth(rim - 0.02, rim + 0.2, py) * smooth(tin * 0.93, tin + 0.04, rim);
      const wr = 0.012 * fbm3(qx * 3 + so, qy * 3, qz * 3) + 0.004 * fbm3(qx * 11, qy * 11, qz * 11);
      P[j] = qx * hx * (1 + wr + over * 0.015);
      P[j + 1] = Math.max(0.004, py * (1 + wr));
      P[j + 2] = qz * hz * (1 + wr * 2 + over * 0.075);
      rest[j] = qx * hx + so; rest[j + 1] = py; rest[j + 2] = qz * hz;
      let b = 0.50 + 0.1 * fbm3(qx * 2, qy * 2 + so, qz * 2);
      if (py > rim - 0.02) b = 0.72 + 0.3 * smooth(rim, rim + dome, py);
      b -= 0.34 * Math.exp(-(((py - (rim - 0.055)) / 0.04) ** 2)) * (1 - smooth(0.86, 0.99, qy));
      if (qy < -0.85) b = 0.6;
      br[i] = b;
      mask[j] = 0; mask[j + 1] = 0; mask[j + 2] = 0;
    }
  } else {
    const k = lerp(0.74, 1.0, clamp(proof)) + Math.max(0, proof - 1) * 0.1;
    const lift = (0.45 + 0.55 * rise) * clamp(0.4 + proof * 0.6);
    const cuts = [0, 0.19, 0.39, 0.585, 0.765, 0.915, 1.4];
    for (let jj = 0; jj <= CROI_NS; jj++) {
      const s = Math.cos(Math.PI * (1 - jj / CROI_NS)) * 0.5 + (jj / CROI_NS * 2 - 1) * 0.5;
      const as = Math.abs(s);
      const env = 0.355 * Math.pow(Math.max(0, 1 - Math.pow(as, 2.3)), 0.72) + 0.05;
      const close = smooth(1.0, 0.955, as);
      const tx = 1.02, tz = 2 * s * 0.46, tl = Math.hypot(tx, tz);
      const sx = -tz / tl, sz = tx / tl;
      for (let ii = 0; ii < CROI_NP; ii++) {
        const idx = jj * CROI_NP + ii, j = idx * 3;
        const phi = ii / CROI_NP * TAU, c = Math.cos(phi), sn = Math.sin(phi);
        const u = as - 0.105 * c * (1 - as * 0.45) - 0.03 * Math.cos(2 * phi) * as + 0.014 * fbm3(c * 2, sn * 2, s * 6 + so);
        let kk = 0;
        while (kk < cuts.length - 2 && u > cuts[kk + 1]) kk++;
        const f = clamp((u - cuts[kk]) / (cuts[kk + 1] - cuts[kk]), 0, 1);
        let mult, under = 0, lip = 0;
        if (kk === 0) { mult = 1.075 - 0.02 * f; lip = smooth(0.6, 1, f); mult += lip * 0.035 * lift; mult -= smooth(0.94, 1, f) * 0.1 * lift; }
        else {
          under = smooth(0.22, 0.02, f);
          lip = smooth(0.55, 0.92, f) * (1 - smooth(0.95, 1.0, f));
          mult = 1 - 0.09 * under * lift + 0.085 * Math.pow(Math.sin(Math.PI * Math.min(f * 0.92 + 0.04, 1)), 0.6) * lift + lip * 0.05 * lift - smooth(0.95, 1, f) * 0.08 * lift;
        }
        const fl = fbm3(c * 3 + so, sn * 3, s * 5);
        const lam = Math.sin((u * 30 + fl * 2.2 + 0.4 * fbm3(c * 6, sn * 6, s * 18)) * Math.PI);
        mult += 0.011 * lam * lift + 0.02 * fl + 0.008 * fbm3(c * 11, sn * 11, s * 22);
        const r = env * mult * close * k;
        let py = c * r * 0.86 * (1 + rise * 0.1) * sag, pz = sn * r * (1 + rise * 0.05);
        if (py < -r * 0.45) py = -r * 0.45 + (py + r * 0.45) * 0.2;
        P[j] = (s * 1.02 + sx * pz) * k;
        P[j + 1] = Math.max(0.004, py + env * k * 0.50);
        P[j + 2] = (s * s * 0.46 - 0.15 + sz * pz) * k;
        rest[j] = s * 1.02 + so; rest[j + 1] = c * env; rest[j + 2] = sn * env;
        br[idx] = 0.20 + 0.68 * smooth(-0.6, 1.0, c) + lip * 0.2 + smooth(0.82, 1, as) * 0.25 - under * 0.12;
        mask[j] = under * 0.8;
        mask[j + 1] = smooth(0.35, 0.95, lam) * 0.85 - smooth(-0.5, -0.95, lam) * 0.45;
        mask[j + 2] = 0;
      }
    }
  }
  for (const k of ['position', 'aRest', 'aBrown', 'aMask']) geo.attributes[k].needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
}

function makeBread(type, p, parent) {
  const geo = newBreadGeo(type);
  shapeBread(type, geo, p);
  const mat = doughMaterial({ layer: type === 'croi' ? 1 : 0, mottle: type === 'shoku' ? 0.55 : type === 'croi' ? 0.7 : 1 });
  mat.userData.u.uWash.value = p.wash ? 1 : 0;
  mat.userData.u.uBake.value = p.bake || 0;
  setWash(mat, p.wash, p.bake || 0);
  const m = mesh(geo, mat, 0, 0, 0, parent);
  m.userData.bread = { type, p };
  return m;
}
function setWash(mat, wash, bake) {
  const k = smooth(0.1, 0.5, bake);
  mat.userData.u.uWash.value = wash ? 1 : 0;
  mat.clearcoat = 0.10 + (wash ? 0.55 : 0.12) * k;
  mat.clearcoatRoughness = wash ? 0.22 : 0.42;
}

// ---------- cutting: the crumb inside ----------
// outline of the section of a mesh at x = cx, as a radius for each angle around its centre (z,y)
function sectionOutline(geo, cx, N = 300) {
  const P = geo.attributes.position.array, I = geo.index.array, pts = [];
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    for (let e = 0; e < 3; e++) {
      const a = v[e], b = v[(e + 1) % 3], da = P[a] - cx, db = P[b] - cx;
      if ((da < 0) !== (db < 0)) {
        const k = da / (da - db);
        pts.push(P[a + 2] + (P[b + 2] - P[a + 2]) * k, P[a + 1] + (P[b + 1] - P[a + 1]) * k);
      }
    }
  }
  if (pts.length < 12) return null;
  let z0 = 9, z1 = -9, y0 = 9, y1 = -9;
  for (let i = 0; i < pts.length; i += 2) { z0 = Math.min(z0, pts[i]); z1 = Math.max(z1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); }
  const zc = (z0 + z1) / 2, yc = y0 + (y1 - y0) * 0.45;
  const rad = new Float32Array(N);
  for (let i = 0; i < pts.length; i += 2) {
    const dz = pts[i] - zc, dy = pts[i + 1] - yc;
    const k = Math.floor(((Math.atan2(dy, dz) / TAU + 1) % 1) * N) % N;
    rad[k] = Math.max(rad[k], Math.hypot(dz, dy));
  }
  for (let pass = 0; pass < 3; pass++) for (let k = 0; k < N; k++) if (!rad[k]) rad[k] = Math.max(rad[(k + N - 1) % N], rad[(k + 1) % N]);
  return { zc, yc, rad, N, S: Math.max(z1 - z0, y1 - y0) * 1.04, z0, z1, y0, y1 };
}

function crumbCanvas(type, o, info) {
  const W = 1024;
  const [c, g] = canvas2d(W, W), [hc, h] = canvas2d(W, W);
  const r = RNG(info.seed * 977 + 5);
  const toXY = (z, y) => [(z - o.zc) / o.S * W + W / 2, W / 2 - (y - o.yc) / o.S * W];
  const path = ctx => {
    ctx.beginPath();
    for (let k = 0; k <= o.N; k++) {
      const a = (k + 0.5) / o.N * TAU, R = o.rad[k % o.N];
      const [x, y] = toXY(o.zc + Math.cos(a) * R, o.yc + Math.sin(a) * R);
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  };
  const under = clamp((0.85 - info.proof) * 2.2), over = clamp((info.proof - 1.2) * 2.5);
  const base = type === 'shoku' ? [248, 238, 212] : type === 'roll' ? [244, 229, 192] : [242, 217, 156];
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, W, W);
  h.fillStyle = 'rgb(200,200,200)'; h.fillRect(0, 0, W, W);
  // soft unevenness
  for (let i = 0; i < 900; i++) {
    const x = r() * W, y = r() * W, R = 12 + r() * 50, lite = r() < 0.55;
    const gr = g.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, lite ? 'rgba(255,251,238,.34)' : 'rgba(214,180,120,.16)'); gr.addColorStop(1, 'rgba(255,250,235,0)');
    g.fillStyle = gr; g.fillRect(x - R, y - R, R * 2, R * 2);
  }
  // one air cell: shaded hollow with a lit lower lip
  const hole = (x, y, a, b, rot, deep = 1) => {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(a, b);
    const gr = g.createRadialGradient(0, -0.25, 0.1, 0, 0, 1);
    gr.addColorStop(0, `rgba(176,128,62,${0.42 * deep})`); gr.addColorStop(0.75, `rgba(196,152,88,${0.30 * deep})`); gr.addColorStop(1, 'rgba(210,170,105,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill();
    g.strokeStyle = `rgba(255,252,240,${0.65 * deep})`; g.lineWidth = 2.2 / Math.max(a, b);
    g.beginPath(); g.arc(0, 0, 0.98, 0.15, Math.PI - 0.15); g.stroke();
    g.restore();
    h.save(); h.translate(x, y); h.rotate(rot); h.scale(a, b);
    const hg = h.createRadialGradient(0, 0, 0, 0, 0, 1);
    const v = 200 - 150 * deep;
    hg.addColorStop(0, `rgba(${v},${v},${v},1)`); hg.addColorStop(0.7, `rgba(${v + 40},${v + 40},${v + 40},.8)`); hg.addColorStop(1, 'rgba(200,200,200,0)');
    h.fillStyle = hg; h.beginPath(); h.arc(0, 0, 1, 0, TAU); h.fill();
    h.restore();
  };
  const cx = W / 2, [, cy] = toXY(o.zc, o.yc + 0.02);
  const size = 1 - under * 0.45 + over * 0.9;
  if (type === 'shoku') {
    for (let i = 0; i < 11000; i++) { const s = (1.1 + Math.pow(r(), 3) * 5.5) * size; hole(r() * W, r() * W, s * (0.8 + r() * 0.7), s * (0.7 + r() * 0.5), r() * Math.PI, 0.45 + r() * 0.45); }
    // the swirl left by rolling the dough
    g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? 'rgba(255,252,240,.55)' : 'rgba(196,158,100,.22)'; g.lineWidth = pass ? 5 : 11;
      g.beginPath();
      for (let t = 0.6; t < 15; t += 0.08) {
        const R = 14 + t * 21, x = cx + Math.cos(t) * R * 0.9, y = cy + Math.sin(t) * R * 1.05 + pass * 8 + fbm3(t, pass, 2) * 8;
        t < 0.7 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }
  } else if (type === 'roll') {
    for (let i = 0; i < 4200; i++) { const s = (1.4 + Math.pow(r(), 4) * 17) * size; hole(r() * W, r() * W, s * (0.75 + r() * 0.8), s * (0.6 + r() * 0.5), r() * Math.PI, 0.4 + r() * 0.55); }
    for (let i = 0; i < 26 + over * 40; i++) { const s = (9 + r() * 16) * size; hole(cx + (r() - 0.5) * W * 0.7, cy + (r() - 0.5) * W * 0.55, s * 1.3, s * 0.75, r() * Math.PI, 0.85); }
  } else {
    // honeycomb of the lamination, wound in a spiral
    const RX = (o.z1 - o.z0) / o.S * W / 2, RY = (o.y1 - o.y0) / o.S * W / 2;
    const turns = 5.2, sp = t => { const k = t / (turns * TAU); return [cx + Math.cos(t - 1.2) * RX * k * 0.98, cy + Math.sin(t - 1.2) * RY * k * 0.98, k]; };
    for (let i = 0; i < 2600; i++) { const s = 1.5 + r() * 4; hole(r() * W, r() * W, s * 1.4, s, r() * Math.PI, 0.55); }
    for (let t = 2.2; t < turns * TAU; ) {
      const [x, y, k] = sp(t + Math.PI);
      const [x2, y2] = sp(t + Math.PI + 0.05);
      const tang = Math.atan2(y2 - y, x2 - x);
      const gap = (RX + RY) / 2 / turns;
      const len = (11 + r() * 30 * (0.4 + k)) * size, thick = gap * (0.18 + r() * 0.2) * (1 - under * 0.5);
      const jit = (r() - 0.5) * gap * 0.18;
      hole(x + Math.cos(tang + 1.57) * jit, y + Math.sin(tang + 1.57) * jit, len, thick, tang + (r() - 0.5) * 0.3, 0.75 + r() * 0.25);
      t += (len * 2.05 + 3 + r() * 6) / Math.max(18, k * (RX + RY) / 2);
    }
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? 'rgba(255,247,218,.75)' : 'rgba(190,140,66,.30)'; g.lineWidth = pass ? 3.5 : 7;
      g.beginPath();
      for (let t = 1; t < turns * TAU; t += 0.06) {
        const [x, y] = sp(t);
        const yy = y + pass * 5 + fbm3(t * 1.7, 3, 1) * 9;
        t <= 1.01 ? g.moveTo(x, yy) : g.lineTo(x, yy);
      }
      g.stroke();
    }
  }
  // not baked through: a damp, translucent heart
  if (info.done < 0.9) {
    const k = clamp((0.9 - info.done) * 1.7);
    const gr = g.createRadialGradient(cx, cy + 40, 0, cx, cy + 40, o.S ? 330 : 300);
    gr.addColorStop(0, `rgba(188,160,110,${0.75 * k})`); gr.addColorStop(0.65, `rgba(200,172,120,${0.45 * k})`); gr.addColorStop(1, 'rgba(200,172,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, W);
  }
  // crust ring following the outline
  const col = crustColor(info.bake * 0.95), col2 = crustColor(info.bake * 0.5);
  const th = (type === 'croi' ? 15 : type === 'shoku' ? 27 : 24) * (0.55 + clamp(info.bake) * 0.6);
  g.save(); path(g); g.clip();
  g.lineJoin = 'round';
  for (const [w, c2, a, blur] of [[th * 4.2, col2, 0.45, 12], [th * 2.4, col2, 0.8, 5], [th * 1.5, col, 0.85, 3], [th * 0.8, col, 1, 0]]) {
    g.filter = blur ? `blur(${blur}px)` : 'none';
    g.strokeStyle = `rgba(${c2.map(Math.round)},${a})`; g.lineWidth = w; path(g); g.stroke();
  }
  g.filter = 'none';
  g.restore();
  h.lineJoin = 'round'; h.strokeStyle = 'rgb(206,206,206)'; h.lineWidth = th * 1.2; path(h); h.stroke();
  return { c, hc };
}

function cutFace(type, o, cv, side, cx) {
  const R = 110, S = 360;
  const pos = new Float32Array((R + 1) * S * 3), uv = new Float32Array((R + 1) * S * 2);
  const hd = cv.hc.getContext('2d').getImageData(0, 0, 1024, 1024).data;
  const depth = type === 'croi' ? 0.06 : type === 'roll' ? 0.038 : 0.022;
  for (let i = 0; i <= R; i++) for (let s = 0; s < S; s++) {
    const k = i * S + s, t = Math.pow(i / R, 0.85), a = (s + 0.5) / S * TAU;
    const rr = o.rad[Math.floor(s / S * o.N)] * t * 0.999;
    const z = o.zc + Math.cos(a) * rr, y = o.yc + Math.sin(a) * rr;
    const u = (z - o.zc) / o.S + 0.5, v = (y - o.yc) / o.S + 0.5;
    const px = clamp(Math.floor(u * 1024), 0, 1023), py = clamp(Math.floor((1 - v) * 1024), 0, 1023);
    const hv = hd[(py * 1024 + px) * 4] / 255;
    const dent = (0.79 - hv) * depth * smooth(1.0, 0.9, t);
    pos[k * 3] = cx - side * (dent - 0.001);
    pos[k * 3 + 1] = Math.max(0.004, y); pos[k * 3 + 2] = z;
    uv[k * 2] = u; uv[k * 2 + 1] = v;
  }
  const idx = [];
  for (let i = 0; i < R; i++) for (let s = 0; s < S; s++) {
    const a = i * S + s, b = i * S + (s + 1) % S, c = b + S, d = a + S;
    idx.push(a, b, c, a, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const map = canvasTexture(cv.c), bump = canvasTexture(cv.hc, false);
  const mat = phys({ map, bumpMap: bump, bumpScale: 2.2, roughness: 0.82, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.09, sheen: 0.3, sheenColor: new THREE.Color(0xfff2d6), envMapIntensity: 0.5 });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// split a bread mesh into two halves at local x = cx
function cutBread(breadMesh, cx, info) {
  const geo = breadMesh.geometry, { type } = breadMesh.userData.bread;
  const o = sectionOutline(geo, cx);
  if (!o) return null;
  const cv = crumbCanvas(type, o, info);
  const halves = [];
  for (const side of [1, -1]) {           // 1: the part with x < cx, -1: x > cx
    const holder = new THREE.Group();
    holder.position.copy(breadMesh.position); holder.quaternion.copy(breadMesh.quaternion); holder.scale.copy(breadMesh.scale);
    breadMesh.parent.add(holder);
    const src = breadMesh.material, mat = doughMaterial({ layer: src.userData.u.uLayer.value, mottle: src.userData.u.uMottle.value });
    for (const k in src.userData.u) if (k !== 'uNoise' && k !== 'uRaw') mat.userData.u[k].value = src.userData.u[k].value;
    mat.clearcoat = src.clearcoat; mat.clearcoatRoughness = src.clearcoatRoughness;
    const local = new THREE.Plane(V3(-side, 0, 0), side * cx);
    const plane = local.clone();
    mat.clippingPlanes = [plane]; mat.clipShadows = true;
    const shell = new THREE.Mesh(geo, mat);
    shell.castShadow = shell.receiveShadow = true;
    const face = cutFace(type, o, cv, side, cx);
    holder.add(shell, face);
    const half = { holder, shell, face, side, plane, local, cx };
    half.sync = () => { holder.updateWorldMatrix(true, false); plane.copy(local).applyMatrix4(holder.matrixWorld); };
    half.sync();
    halves.push(half);
  }
  breadMesh.visible = false;
  halves.dispose = () => {
    for (const h of halves) { h.holder.removeFromParent(); h.face.geometry.dispose(); h.face.material.map.dispose(); h.face.material.bumpMap.dispose(); h.face.material.dispose(); h.shell.material.dispose(); }
  };
  return halves;
}
