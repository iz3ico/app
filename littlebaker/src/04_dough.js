// ================= dough: one deformable grid that morphs from shaggy mass to finished bread =================
// grid poles sit on the local x axis (u: 0..1 pole to pole, v: around). Every shape is written on the same grid,
// so ball -> sheet -> croissant / roll / loaf morph vertex-to-vertex, and presses live in a per-vertex offset field.
const NU = TIER === 'low' ? 60 : 84, NV = TIER === 'low' ? 46 : 64, GW = NV + 1, GN = (NU + 1) * GW;
const BREADS = {
  croissant: { name: 'Croissant', jp: 'クロワッサン', pale: [0.97, 0.78, 0.42], gold: [0.86, 0.53, 0.19], dark: [0.52, 0.25, 0.07], dough: [0.95, 0.86, 0.66], temp: 200, bakeMin: 16, doneMin: 12, sprMax: 1.0 },
  roll: { name: 'Round Roll', jp: 'まるパン', pale: [0.97, 0.84, 0.56], gold: [0.88, 0.6, 0.27], dark: [0.56, 0.3, 0.1], dough: [0.95, 0.87, 0.7], temp: 200, bakeMin: 15, doneMin: 12, sprMax: 1.0 },
  shokupan: { name: 'Shokupan', jp: '山型食パン', pale: [0.97, 0.84, 0.58], gold: [0.86, 0.57, 0.24], dark: [0.5, 0.26, 0.08], dough: [0.96, 0.9, 0.76], temp: 190, bakeMin: 28, doneMin: 25, sprMax: 1.0 },
};
const DG = {
  grp: new THREE.Group(), mesh: null, geo: null,
  U: new Float32Array(GN), V: new Float32Array(GN), D: new Float32Array(GN * 3), N: new Float32Array(GN), N2: new Float32Array(GN),
  base: new Float32Array(GN * 3), snap: new Float32Array(GN * 3), off: new Float32Array(GN * 3), off0: new Float32Array(GN * 3), grabW: new Float32Array(GN),
  bk: new Float32Array(GN * 4), wash: new Float32Array(GN), score: new Float32Array(GN),
  shape: null, P: {}, morph: 1, wfn: null, dirty: true, type: 'roll',
  st: { gluten: 0, rough: 1, flour: 1, proof: 0, spring: 0, bake: 0, raw: 1, open: 0, layers: 1, wet: 0 },
};
scene.add(DG.grp);
function initDoughGrid() {
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
    const k = i * GW + j, u = i / NU, v = j / NV, phi = u * Math.PI, psi = v * TAU;
    DG.U[k] = u; DG.V[k] = v;
    const sx = -Math.cos(phi), sy = Math.sin(phi) * Math.sin(psi), sz = Math.sin(phi) * Math.cos(psi);
    DG.D[k * 3] = sx; DG.D[k * 3 + 1] = sy; DG.D[k * 3 + 2] = sz;
    DG.N[k] = fbm3(sx * 2.2 + 11, sy * 2.2, sz * 2.2, 3);
    DG.N2[k] = fbm3(sx * 7 + 3, sy * 7, sz * 7, 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GN * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(GN * 3), 3));
  const uv = new Float32Array(GN * 2); for (let k = 0; k < GN; k++) { uv[k * 2] = DG.U[k] * 5; uv[k * 2 + 1] = DG.V[k] * 7; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aBk', new THREE.BufferAttribute(DG.bk, 4));
  g.setAttribute('aRest', new THREE.BufferAttribute(DG.D, 3));
  g.setIndex(gridIndex(NU, NV, false));
  DG.geo = g;
  DG.mesh = new THREE.Mesh(g, buildDoughMaterial()); DG.mesh.castShadow = true; DG.mesh.receiveShadow = true; DG.mesh.frustumCulled = false;
  DG.grp.add(DG.mesh);
}
// ---------------- dough / crust shader ----------------
function crustNormalTex(kind) {
  const N = TIER === 'low' ? 256 : 512;
  return makeMaps(N, (u, v, o) => {
    const f = fbm(u * 10, v * 10, 4, 10, 10, 3), f2 = fbm(u * 34, v * 34, 3, 34, 34, 8);
    let h = 0.5;
    if (kind === 'croissant') { const warp = fbm(u * 5, v * 5, 3, 5, 5, 2); const lam = Math.pow(Math.abs(Math.sin((v * 18 + warp * 2.5) * Math.PI)), 0.5); const [w1] = worley(u * 30, v * 30, 30, 6); const bl = smooth(0.35, 0.05, w1); h = 0.45 + 0.12 * lam + 0.22 * bl + 0.12 * f2; }
    else if (kind === 'roll') { const [a, b] = worley(u * 26, v * 26, 26, 4); const blis = smooth(0.25, 0.05, a) * 0.3; h = 0.45 + 0.25 * f + 0.2 * f2 + blis; }
    else { const [w1] = worley(u * 22, v * 22, 22, 9); h = 0.5 + 0.15 * f + 0.2 * f2 + 0.12 * smooth(0.3, 0.05, w1); }
    o.r = o.g = o.b = 1; o.h = h; o.ro = 0.7;
  }, { ns: kind === 'croissant' ? 7 : 4 }).normal;
}
const CRUSTN = {};
function buildDoughMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.55, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffe8c8), clearcoat: 0.0, clearcoatRoughness: 0.25 });
  m.userData.u = {
    uBake: { value: 0 }, uRaw: { value: 1 }, uFlour: { value: 0.3 }, uGluten: { value: 0 }, uOpen: { value: 0 }, uWet: { value: 0 }, uLam: { value: 0 },
    uPale: { value: new THREE.Color() }, uGold: { value: new THREE.Color() }, uDark: { value: new THREE.Color() }, uDough: { value: new THREE.Color() },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBk;attribute vec3 aRest;varying vec4 vBk;varying vec3 vRest;varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBk=aBk;vRest=aRest*.35+position*7.;vWN=normalize(mat3(modelMatrix)*normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uBake,uRaw,uFlour,uGluten,uOpen,uWet,uLam;uniform vec3 uPale,uGold,uDark,uDough;varying vec4 vBk;varying vec3 vRest;varying vec3 vWN;
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bakeRamp(float t){vec3 burnt=vec3(.045,.022,.012);if(t<.5)return mix(uPale,uGold,t*2.);if(t<1.)return mix(uGold,uDark,(t-.5)*2.);return mix(uDark,burnt,clamp((t-1.)*.9,0.,1.));}
`).replace('#include <color_fragment>', `#include <color_fragment>
float n1=vn(vRest*9.),n2=vn(vRest*31.+7.),n3=vn(vRest*90.+3.);
float nn=n1*.55+n2*.3+n3*.15;
vec3 dough=uDough*(.94+.1*nn)*(1.-.04*uWet);
float e=vBk.x,ridge=vBk.y,score=vBk.z,wash=vBk.w;
float t=uBake*(.32+.86*e)+(nn-.5)*.42*min(uBake,1.2)+ridge*.22*uBake*uLam-(1.-ridge)*.1*uBake*uLam+wash*.14*uBake;
t-=score*uOpen*.65*uBake;
vec3 baked=bakeRamp(max(t,0.));
float bk=smoothstep(.02,.3,uBake);
vec3 col=mix(dough,baked,bk);
// raw dough: flour clinging, more on the top while shaggy; burns off as it bakes
float fl=uFlour*.8*smoothstep(.5,.78,n1*.55+n3*.45+vWN.y*.12)*(1.-bk*.9);
col=mix(col,vec3(.97,.95,.9),fl);
// dull bloom where scored edges open
col*=1.-.18*score*uOpen*(1.-score)*4.*bk;
col*=1.-.22*score*(1.-bk);
col=mix(col,vec3(.98,.84,.5),wash*.22*(1.-bk));
diffuseColor.rgb=col;`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor=mix(mix(.56,.66,1.-uGluten),.74,bk)-.08*uWet;
roughnessFactor*=1.-.55*wash*smoothstep(.15,.6,uBake)-.35*wash*(1.-bk);
roughnessFactor=mix(roughnessFactor,.95,fl);`).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat*=wash;
#endif
#ifdef USE_SHEEN
material.sheenColor*=(1.-bk)*(.6+.4*uGluten);
#endif`);
  };
  m.customProgramCacheKey = () => 'dough1';
  return m;
}
function setDoughType(type) {
  DG.type = type; const B = BREADS[type], u = DG.mesh.material.userData.u;
  u.uPale.value.setRGB(...lin3(B.pale)); u.uGold.value.setRGB(...lin3(B.gold)); u.uDark.value.setRGB(...lin3(B.dark)); u.uDough.value.setRGB(...lin3(B.dough));
  if (!CRUSTN[type]) CRUSTN[type] = crustNormalTex(type);
  const m = DG.mesh.material; m.normalMap = CRUSTN[type]; m.normalScale = new THREE.Vector2(0.15, 0.15); m.clearcoat = type === 'croissant' ? 0.6 : 0.35; m.needsUpdate = true;
  u.uLam.value = type === 'croissant' ? 1 : 0;
}

// ---------------- shapes (all on the same grid) ----------------
const SH = {};
const _o = { x: 0, y: 0, z: 0, e: 0, r: 0 };
// shaggy / kneaded ball. P: R, ex, ez, ht, hb, rough, crease, lump
SH.ball = (k, P, o) => {
  const dx = DG.D[k * 3], dy = DG.D[k * 3 + 1], dz = DG.D[k * 3 + 2];
  const lump = (DG.N[k] - 0.5) * 2, fine = (DG.N2[k] - 0.5) * 2;
  const rr = P.R * (1 + P.rough * (0.16 * lump + 0.035 * fine) + 0.03 * lump);
  let x = dx * rr * P.ex, z = dz * rr * P.ez;
  let y = dy >= 0 ? P.R * P.ht * Math.pow(dy, 0.85) * (1 + P.rough * 0.25 * lump) : -P.R * P.hb * Math.pow(-dy, 2.6);
  y += P.R * P.hb;
  // fold crease across the top (after a fold the seam runs along x)
  if (P.crease) { const cz = z / (P.R * P.ez); y -= P.crease * P.R * 0.12 * Math.exp(-cz * cz * 40) * smooth(0, 0.5, dy); }
  // slightly heavier front (push direction) while stretched
  if (P.ez > 1.05) { const f = (P.ez - 1); z -= f * P.R * 0.18 * (1 - dy * dy); y *= 1 - 0.12 * f * smooth(-0.2, 1, -dz); }
  o.x = x; o.y = y; o.z = z; o.e = smooth(-0.2, 0.9, dy); o.r = 0;
};
// rolled-out sheet; tri morphs rectangle -> croissant triangle (tip toward -z)
SH.sheet = (k, P, o) => {
  const dx = DG.D[k * 3], dy = DG.D[k * 3 + 1], dz = DG.D[k * 3 + 2];
  const ez = 0.32, zN = sgnpow(dz, ez);
  let x = sgnpow(dx, 0.3) * P.W / 2, z = zN * P.D / 2;
  const tw = lerp(1, 0.02 + 0.98 * Math.pow(zN * 0.5 + 0.5, 1.35), P.tri || 0); x *= tw;
  const edge = Math.max(Math.abs(sgnpow(dx, 0.3)), Math.abs(zN));
  const th = P.th * (1 - 0.35 * smooth(0.75, 1, edge)) * (1 + (DG.N[k] - 0.5) * 0.25);
  const y = dy >= 0 ? th * (0.5 + 0.5 * Math.pow(dy, 0.4)) : th * 0.5 * (1 - Math.pow(-dy, 0.4));
  o.x = x; o.y = Math.max(0.0005, y); o.z = z; o.e = smooth(-0.3, 1, dy); o.r = 0;
};
// croissant (after THE LITTLE BAKERY II genCroissant). P: Rc, Th, Rm, nR, ph0, lean, puff, flare
SH.croissant = (k, P, o) => {
  const u = DG.U[k], v = DG.V[k];
  const e = Math.abs(2 * u - 1);
  const th = (u - 0.5) * P.Th * (1 + 0.15 * Math.pow(e, 3));
  const cx = P.Rc * Math.sin(th), cz = P.Rc * (1 - Math.cos(th)), nx = -Math.sin(th), nz = Math.cos(th);
  const ph = v * TAU, cs = Math.cos(ph), sn = Math.sin(ph);
  const prof = Math.pow(Math.sin(Math.PI * u), 0.62) * (1 - 0.3 * e * e);
  // rolled segments spiral around the body; the middle roll is the fattest
  const ridge = Math.pow(0.5 + 0.5 * Math.cos(TAU * (u * P.nR + P.ph0) + ph * 0.55), 2.2);
  const rad = P.Rm * prof * (1 + (0.07 + 0.06 * P.flare) * ridge) * (1 + 0.025 * Math.sin(u * 23 + 1.3));
  const a = rad * cs * 1.12, top = sn > 0;
  const y = (top ? rad * 0.92 * Math.pow(sn, 0.85) : -rad * 0.38 * Math.pow(-sn, 0.6)) + rad * 0.38 + 0.004 * smooth(0.78, 1, e);
  o.x = cx + nx * a; o.y = Math.max(0.0005, y); o.z = cz + nz * a - P.Rc * 0.35 + (P.oz || 0);
  o.e = smooth(-0.3, 1, sn) * (0.8 + 0.2 * e) + 0.12 * ridge; o.r = ridge;
};
// round roll dome. P: R, H, rim, pw
SH.roll = (k, P, o) => {
  const dx = DG.D[k * 3], dy = DG.D[k * 3 + 1], dz = DG.D[k * 3 + 2];
  const s = Math.sqrt(Math.max(1e-9, 1 - dy * dy)), hx = dx / s, hz = dz / s;
  let y, rho; const rim = P.rim * P.H;
  if (dy >= 0) { y = rim + (P.H - rim) * Math.pow(dy, P.pw); rho = P.R * Math.pow(s, 0.85); }
  else { y = rim * (1 - Math.pow(-dy, 1.4)); rho = P.R * Math.pow(s, 0.6); }
  rho *= 1 + 0.015 * (DG.N[k] - 0.5);
  // score opening: groove along painted score with lifted edges as the oven spring tears it
  const sc = DG.score[k];
  if (sc > 0.01) { y -= sc * P.H * (0.035 + 0.17 * P.open) * smooth(0.1, 0.8, dy); }
  o.x = hx * rho; o.y = Math.max(0.0005, y); o.z = hz * rho; o.e = smooth(-0.1, 0.9, dy); o.r = 0;
};
// rolled-up log (shokupan, before the pan). P: L, r
SH.log = (k, P, o) => {
  const dx = DG.D[k * 3], dy = DG.D[k * 3 + 1], dz = DG.D[k * 3 + 2];
  const s = Math.sqrt(Math.max(1e-9, 1 - dx * dx)), cy = dy / s, czz = dz / s;
  const x = sgnpow(dx, 0.35) * P.L / 2, rad = P.r * Math.pow(s, 0.35);
  const y = P.r * 0.92 + rad * (cy < 0 ? cy * 0.92 : cy);
  o.x = x; o.y = Math.max(0.0005, y); o.z = rad * czz + (P.oz || 0); o.e = smooth(-0.3, 1, cy); o.r = 0;
};
// loaf in the pan: straight sides, three rising domes. P: L, W, hp (pan height), dome (0..1), bulge, hump
SH.loaf = (k, P, o) => {
  const u = DG.U[k], dy = DG.D[k * 3 + 1], dz = DG.D[k * 3 + 2];
  const X = 2 * u - 1, sp = Math.sqrt(Math.max(1e-9, dy * dy + dz * dz)), cs = dz / sp, sn = dy / sp;
  const endK = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(X), 12)), 0.16);
  const hump = Math.pow(Math.abs(Math.cos(Math.PI * 1.5 * X)), 0.75);
  const domeH = P.dome * P.W * 0.5 * (0.6 + 0.4 * lerp(1, hump, P.hump)) * (1 - 0.35 * Math.pow(Math.abs(X), 6));
  const S = 0.5;   // share of the upper half that is straight pan wall
  let y, zz;
  if (sn < 0) { y = P.base * (1 - Math.pow(-sn, 0.2)); zz = sgnpow(cs, 0.14); }
  else if (sn < S) { const q = sn / S; y = P.base + (P.hp - P.base) * q; zz = sgnpow(cs, 0.14); }
  else { const q = (sn - S) / (1 - S); y = P.hp + domeH * Math.sin(q * Math.PI / 2); zz = sgnpow(cs, 0.14) * Math.cos(Math.pow(q, 1.15) * Math.PI / 2) * (1 + P.bulge * 0.05 * Math.sin(q * Math.PI)); }
  const xs = X * P.L / 2 * (1 - 0.03 * Math.pow(Math.max(0, sn), 2) * Math.abs(X));
  o.x = xs; o.y = Math.max(0.0005, y * (0.25 + 0.75 * endK) + (1 - endK) * P.hp * 0.3); o.z = zz * P.W / 2 * endK;
  o.e = sn > S ? 0.55 + 0.45 * smooth(S, 1, sn) * (0.75 + 0.25 * hump) : 0.4 + 0.15 * smooth(-1, S, sn); o.r = hump * smooth(S, 1, sn);
};
// ---------------- morph control ----------------
const MIR = new Int32Array(GN); for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) MIR[i * GW + j] = i * GW + (NV - j);
const SHF = {};   // shapes whose (u,v) orientation is mirrored relative to the sphere get evaluated on mirrored v
function shapeVolume(fn, P, flip) {
  const pos = new Float32Array(GN * 3);
  for (let k = 0; k < GN; k++) { fn(flip ? MIR[k] : k, P, _o); pos[k * 3] = _o.x; pos[k * 3 + 1] = _o.y; pos[k * 3 + 2] = _o.z; }
  const idx = DG.geo.index.array; let vol = 0;
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3; vol += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]); }
  return vol / 6;
}
function calibrateShapes() {
  const defs = { ball: ballP(), sheet: { W: 0.2, D: 0.15, th: 0.01, tri: 0 }, croissant: croisP(), roll: rollP(), log: { L: 0.15, r: 0.03 }, loaf: loafP({ dome: 0.5 }) };
  for (const n in defs) { SHF[n] = shapeVolume(SH[n], defs[n], false) < 0; if (DEV) console.log('shape', n, 'vol', shapeVolume(SH[n], defs[n], SHF[n]).toExponential(3), SHF[n] ? 'mirrored' : ''); }
}
function setShape(name, P, opts = {}) {
  // snapshot current (with offsets folded in) and morph toward the new shape
  const pos = DG.geo.attributes.position.array;
  if (opts.snap !== false) { DG.snap.set(pos); DG.off.fill(0); DG.morph = opts.instant ? 1 : 0; }
  DG.shape = name; DG.P = P; DG.wfn = opts.wfn || null; DG.dirty = true;
}
function shapeNow(name, P) { DG.shape = name; DG.P = P; DG.morph = 1; DG.wfn = null; DG.off.fill(0); DG.dirty = true; }
const _t = { x: 0, y: 0, z: 0, e: 0, r: 0 };
function updDough(dt) {
  if (!DG.shape) return;
  const pos = DG.geo.attributes.position.array, fn = SH[DG.shape], P = DG.P, mo = DG.morph, wf = DG.wfn;
  // elastic relaxation + smoothing of the offset field
  const el = (0.9 + 3.2 * DG.st.gluten) * (DG.elMul ?? 1), kd = Math.exp(-dt * el * (DG.holding ? 0 : 1));
  const off = DG.off;
  let mag = 0;
  for (let k = 0; k < GN * 3; k++) { off[k] *= kd; mag += Math.abs(off[k]); }
  if (mag > 1e-4) {
    for (let i = 1; i < NU; i++) for (let j = 0; j <= NV; j++) {
      const k = i * GW + j, jl = j === 0 ? NV - 1 : j - 1, jr = j === NV ? 1 : j + 1;
      for (let a = 0; a < 3; a++) {
        const c = off[k * 3 + a], av = (off[((i - 1) * GW + j) * 3 + a] + off[((i + 1) * GW + j) * 3 + a] + off[(i * GW + jl) * 3 + a] + off[(i * GW + jr) * 3 + a]) * 0.25;
        off[k * 3 + a] = c + (av - c) * 0.18;
      }
    }
  }
  const bk = DG.bk;
  const fl = SHF[DG.shape];
  for (let k = 0; k < GN; k++) {
    fn(fl ? MIR[k] : k, P, _t);
    let w = mo; if (wf) w = wf(k, mo);
    const x = w >= 1 ? _t.x : lerp(DG.snap[k * 3], _t.x, w), y = w >= 1 ? _t.y : lerp(DG.snap[k * 3 + 1], _t.y, w), z = w >= 1 ? _t.z : lerp(DG.snap[k * 3 + 2], _t.z, w);
    pos[k * 3] = x + off[k * 3]; pos[k * 3 + 1] = Math.max(0.0004, y + off[k * 3 + 1]); pos[k * 3 + 2] = z + off[k * 3 + 2];
    bk[k * 4] = _t.e; bk[k * 4 + 1] = _t.r; bk[k * 4 + 2] = DG.score[k]; bk[k * 4 + 3] = DG.wash[k];
  }
  // weld poles & seam
  for (const i of [0, NU]) { let x = 0, y = 0, z = 0; for (let j = 0; j < GW; j++) { const k = i * GW + j; x += pos[k * 3]; y += pos[k * 3 + 1]; z += pos[k * 3 + 2]; } x /= GW; y /= GW; z /= GW; for (let j = 0; j < GW; j++) { const k = i * GW + j; pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; } }
  for (let i = 0; i <= NU; i++) { const a = i * GW, b = i * GW + NV; pos[b * 3] = pos[a * 3]; pos[b * 3 + 1] = pos[a * 3 + 1]; pos[b * 3 + 2] = pos[a * 3 + 2]; }
  // metric uv (box-projected) so the crust detail keeps its size on every shape
  const uv = DG.geo.attributes.uv.array;
  for (let k = 0; k < GN; k++) { const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2]; uv[k * 2] = (x + z * 0.62) * 16; uv[k * 2 + 1] = (y * 1.0 + z * 0.78) * 16; }
  DG.geo.attributes.uv.needsUpdate = true;
  if (DEV && !DG._nanWarned) { for (let k = 0; k < GN * 3; k++) if (!isFinite(pos[k])) { DG._nanWarned = 1; console.log('NaN dough', DG.shape, JSON.stringify(DG.P), 'k', (k / 3) | 0, 'snap', DG.snap[k], 'off', DG.off[k], 'morph', DG.morph); break; } }
  DG.geo.attributes.position.needsUpdate = true; DG.geo.attributes.aBk.needsUpdate = true;
  DG.geo.computeVertexNormals(); fixSeams(DG.geo, NU, NV);
  DG.geo.computeBoundingSphere();
  // shader uniforms from state
  const u = DG.mesh.material.userData.u, s = DG.st;
  u.uBake.value = s.bake; u.uFlour.value = s.flour; u.uGluten.value = s.gluten; u.uOpen.value = s.open; u.uWet.value = s.wet;
  DG.mesh.material.normalScale.setScalar(lerp(0.12 + 0.3 * s.rough, DG.type === 'croissant' ? 0.75 : 0.8, smooth(0.05, 0.6, s.bake)));
}
// ---------------- interaction on the offset field (dough-local coords) ----------------
const _lp = new THREE.Vector3();
function toLocal(wp) { return DG.mesh.worldToLocal(_lp.copy(wp)); }
function doughPress(wp, rad, depth, spread = 0.45) {
  const p = toLocal(wp), pos = DG.geo.attributes.position.array, nrm = DG.geo.attributes.normal.array, off = DG.off;
  const r2 = rad * rad;
  for (let k = 0; k < GN; k++) {
    const dx = pos[k * 3] - p.x, dz = pos[k * 3 + 2] - p.z, d2 = dx * dx + dz * dz;
    if (d2 > r2 * 4) continue;
    const f = Math.exp(-d2 / r2), up = smooth(-0.3, 0.6, nrm[k * 3 + 1]);
    const d = Math.sqrt(d2) + 1e-5;
    off[k * 3 + 1] -= depth * f * up;
    off[k * 3] += dx / d * depth * spread * f * (0.4 + 0.6 * (1 - up)) * smooth(0, rad, d);
    off[k * 3 + 2] += dz / d * depth * spread * f * (0.4 + 0.6 * (1 - up)) * smooth(0, rad, d);
  }
}
// press along a line (rolling pin): dents everything under the pin axis
function doughPressLine(wp, dir, rad, depth) {
  const p = toLocal(wp), pos = DG.geo.attributes.position.array, off = DG.off;
  const ld = new THREE.Vector3(dir.x, 0, dir.z).normalize();
  for (let k = 0; k < GN; k++) {
    const dx = pos[k * 3] - p.x, dz = pos[k * 3 + 2] - p.z, along = dx * ld.x + dz * ld.z, perp = -dx * ld.z + dz * ld.x;
    const f = Math.exp(-perp * perp / (rad * rad));
    if (f < 0.01) continue;
    const ex = Math.max(0, pos[k * 3 + 1] - (wp.y - DG.grp.position.y));
    off[k * 3 + 1] -= Math.min(ex, depth) * f;
    off[k * 3] += -ld.z * Math.sign(perp) * depth * 0.3 * f; off[k * 3 + 2] += ld.x * Math.sign(perp) * depth * 0.3 * f;
  }
}
function doughGrab(wp, rad) {
  const p = toLocal(wp), pos = DG.geo.attributes.position.array;
  DG.off0.set(DG.off);
  for (let k = 0; k < GN; k++) { const d = Math.hypot(pos[k * 3] - p.x, (pos[k * 3 + 1] - p.y) * 0.6, pos[k * 3 + 2] - p.z); DG.grabW[k] = Math.exp(-Math.pow(d / rad, 2)); }
  DG.holding = true;
}
function doughPull(dx, dy, dz) {
  const off = DG.off, w = DG.grabW, o0 = DG.off0;
  const s = 1 / (DG.grp.scale.x || 1);
  for (let k = 0; k < GN; k++) { const f = w[k]; if (f < 0.003) continue; off[k * 3] = o0[k * 3] + dx * f * s; off[k * 3 + 1] = o0[k * 3 + 1] + dy * f * s; off[k * 3 + 2] = o0[k * 3 + 2] + dz * f * s; }
}
function doughRelease() { DG.holding = false; }
// paint wash / score channels
function doughPaint(wp, rad, ch, amt) {
  const p = toLocal(wp), pos = DG.geo.attributes.position.array, nrm = DG.geo.attributes.normal.array, A = ch === 'wash' ? DG.wash : DG.score;
  let hit = 0;
  for (let k = 0; k < GN; k++) {
    if (nrm[k * 3 + 1] < -0.1) continue;
    const d = Math.hypot(pos[k * 3] - p.x, pos[k * 3 + 2] - p.z), f = Math.exp(-Math.pow(d / rad, 2)) * amt;
    if (f > 0.01) { A[k] = Math.min(1, A[k] + f); hit++; }
  }
  return hit;
}
function doughScoreLine(a, b, w) {
  const pa = toLocal(a).clone(), pb = toLocal(b).clone(), pos = DG.geo.attributes.position.array, nrm = DG.geo.attributes.normal.array;
  const ab = pb.clone().sub(pa); ab.y = 0; const L2 = ab.lengthSq() || 1e-6;
  for (let k = 0; k < GN; k++) {
    if (nrm[k * 3 + 1] < 0.15) continue;
    const t = clamp(((pos[k * 3] - pa.x) * ab.x + (pos[k * 3 + 2] - pa.z) * ab.z) / L2);
    const qx = pa.x + ab.x * t - pos[k * 3], qz = pa.z + ab.z * t - pos[k * 3 + 2];
    const f = Math.exp(-(qx * qx + qz * qz) / (w * w));
    if (f > 0.02) DG.score[k] = Math.max(DG.score[k], f);
  }
}
function resetDoughState(type) {
  Object.assign(DG.st, { gluten: 0, rough: 1, flour: 1, proof: 0, spring: 0, bake: 0, raw: 1, open: 0, layers: 1, wet: 0.6 });
  DG.wash.fill(0); DG.score.fill(0); DG.off.fill(0);
  DG.grp.rotation.set(0, 0, 0); DG.grp.scale.setScalar(1); DG.mesh.position.set(0, 0, 0); DG.mesh.rotation.set(0, 0, 0);
  setDoughType(type);
}
// default shape params per bread
function ballP(o = {}) { return Object.assign({ R: 0.042, ex: 1, ez: 1, ht: 0.78, hb: 0.42, rough: 1, crease: 0 }, o); }
function croisP(o = {}) { return Object.assign({ Rc: 0.07, Th: 2.15, Rm: 0.024, nR: 6, ph0: 0.0, flare: 0, }, o); }
function rollP(o = {}) { return Object.assign({ R: 0.048, H: 0.04, rim: 0.2, pw: 0.7, open: 0 }, o); }
function loafP(o = {}) { return Object.assign({ L: 0.158, W: 0.088, hp: 0.04, base: 0.004, dome: 0.0, bulge: 0, hump: 1 }, o); }
