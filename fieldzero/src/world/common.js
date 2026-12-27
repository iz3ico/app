// 屋外の光と天候、舞う粒子、雨、旗、ネット、拠点テント、遮蔽物。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeSky, envFromSky } from '../core/sky.js';
import { pbr, std } from '../core/assets.js';
import { Kit, uvm, sign, FONT, canvasTex } from './kit.js';
import { wetU } from './terrain.js';
import { windU } from './veg.js';
import { rng } from '../core/util.js';
import { TEAM } from '../chars/human.js';

const L = (r, g, b) => new THREE.Color().setRGB(r, g, b);

export function weatherEnv(weather, o = {}) {
  const clear = {
    sunDir: new THREE.Vector3(0.52, 0.6, 0.33).normalize(), sunColor: L(1.0, 0.86, 0.63), sunI: 4.2, hemiI: 0.5, envI: 0.75,
    zenith: L(0.13, 0.27, 0.6), horizon: L(0.62, 0.72, 0.83), ground: L(0.16, 0.15, 0.11), cloud: 0.42, cloudColor: L(1.2, 1.17, 1.12), disk: 1,
    fogColor: L(0.42, 0.52, 0.58), fogSun: L(1.0, 0.82, 0.55), fogDensity: 0.008, fogHeight: 0.04, fogBase: 0, skyFog: 0.1,
    exposure: 1.02, bloom: 0.34, bloomThr: 1.15, rays: 0.9, raysK: 0.55, aoRadius: 0.7, sat: 1.04, contrast: 1.05, lift: [0.002, 0.004, 0.008], gain: [1.02, 1, 0.97], vignette: 0.24,
  };
  const overcast = { ...clear, sunColor: L(0.85, 0.88, 0.92), sunI: 1.5, hemiI: 0.9, envI: 1.0, zenith: L(0.3, 0.35, 0.42), horizon: L(0.56, 0.6, 0.64), cloud: 0.92, cloudColor: L(0.82, 0.84, 0.87), disk: 0.12, fogColor: L(0.46, 0.5, 0.54), fogSun: L(0.6, 0.62, 0.66), fogDensity: 0.013, rays: 0.12, sat: 0.9, gain: [0.98, 1, 1.02] };
  const rain = { ...overcast, sunI: 1.0, hemiI: 0.85, zenith: L(0.17, 0.2, 0.25), horizon: L(0.36, 0.4, 0.45), cloud: 1.0, cloudColor: L(0.5, 0.53, 0.58), disk: 0, fogColor: L(0.3, 0.34, 0.39), fogSun: L(0.36, 0.39, 0.44), fogDensity: 0.02, rays: 0, exposure: 1.12, sat: 0.84 };
  const base = { clear, overcast, rain }[weather] || clear;
  const out = { ...base };
  for (const [k, v] of Object.entries(o)) out[k] = typeof v === 'function' ? v(out[k]) : v;
  return out;
}

// 太陽・空・環境光・影をまとめて用意する
export function setupOutdoor(ctx, scene, env, extent) {
  const sky = makeSky(env); scene.add(sky);
  const envRT = envFromSky(ctx.renderer, env);
  scene.environment = envRT.texture; scene.environmentIntensity = env.envI;
  const sun = new THREE.DirectionalLight(env.sunColor, env.sunI);
  sun.position.copy(env.sunDir).multiplyScalar(90);
  sun.castShadow = true;
  const s = ctx.quality === 'high' ? 4096 : 2048;
  sun.shadow.mapSize.set(s, s);
  Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 10, far: 200 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(env.horizon, env.ground, env.hemiI); scene.add(hemi);
  windU.sunDirW.value.copy(env.sunDir); windU.sunCol.value.copy(env.sunColor).multiplyScalar(env.sunI / 4.2);
  return { sky, sun, hemi, envRT, dispose() { envRT.dispose(); sun.shadow.map?.dispose(); } };
}

// 空気中のほこり・花粉(カメラの周りに漂う)
export function dustMotes(count, color, size = 0.018, box = 14, opacity = 0.55) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(count * 3), r = rng(5);
  for (let i = 0; i < count; i++) { p[i * 3] = r() * box; p[i * 3 + 1] = r() * 4.5; p[i * 3 + 2] = r() * box; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const u = { t: { value: 0 }, col: { value: new THREE.Color(color) }, size: { value: size }, box: { value: box }, op: { value: opacity } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float t,size,box; varying float a;
      void main(){ vec3 p=position; p.x+=sin(t*0.21+p.z*1.7)*0.5+t*0.11; p.z+=cos(t*0.17+p.x*1.3)*0.5+t*0.05; p.y+=sin(t*0.31+p.x*2.1)*0.25;
        vec3 o=cameraPosition-vec3(box*.5); p.xz=mod(p.xz-o.xz,box)+o.xz;
        vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(size*900./-mv.z,0.,7.); a=smoothstep(0.4,1.6,-mv.z)*(1.-smoothstep(box*.3,box*.5,-mv.z))*(0.5+0.5*sin(t*1.3+position.x*9.)); }`,
    fragmentShader: `uniform vec3 col; uniform float op; varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(col, smoothstep(.5,.1,d)*a*op); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.userData.update = (dt, t) => u.t.value = t;
  return pts;
}

export function rainFall(count = 2600, box = 22) {
  const r = rng(9), p = new Float32Array(count * 6), k = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) { const x = r() * box, y = r() * 12, z = r() * box; p.set([x, y, z, x, y, z], i * 6); k[i * 2] = 0; k[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
  const u = { t: { value: 0 }, box: { value: box } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute float k; uniform float t,box; varying float a;
      void main(){ vec3 p=position; p.y=mod(p.y-t*11.,12.)-1.+k*0.42; vec2 o=cameraPosition.xz-box*.5; p.xz=mod(p.xz-o,box)+o; p.x+=k*0.03; p.y+=cameraPosition.y-2.;
        vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; a=k*(1.-smoothstep(6.,11.,-mv.z))*smoothstep(0.3,1.2,-mv.z); }`,
    fragmentShader: `varying float a; void main(){ gl_FragColor=vec4(0.75,0.82,0.9,a*0.38); }`,
  });
  const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.userData.update = (dt, t) => u.t.value = t;
  return l;
}
export const setWet = v => { wetU.value = v; };

// はためく旗
export function flag(color, label = '') {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 2.6, 12), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.8 }));
  pole.position.y = 1.3; pole.castShadow = false; g.add(pole);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), pole.material); knob.position.y = 2.62; g.add(knob);
  const tex = canvasTex(512, 320, (x, w, h) => {
    x.fillStyle = '#' + new THREE.Color(color).getHexString(); x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < h; i += 6) x.fillRect(0, i, w, 2);
    x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 12; x.beginPath(); x.arc(w * 0.5, h * 0.46, 82, 0, 7); x.stroke();
    x.fillStyle = '#fff'; x.font = `700 74px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label || 'FZ', w * 0.5, h * 0.47);
  });
  const cg = new THREE.PlaneGeometry(1.0, 0.62, 20, 8); cg.translate(0.52, 0, 0);
  const u = { t: windU.time };
  const m = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 });
  m.onBeforeCompile = sh => { sh.uniforms.ft = u.t; sh.vertexShader = 'uniform float ft;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float k=position.x; transformed.z+=sin(k*7.-ft*5.)*0.09*k + sin(k*13.-ft*8.+position.y*5.)*0.03*k; transformed.y-=k*k*0.08;'); };
  m.customProgramCacheKey = () => 'flag';
  const cloth = new THREE.Mesh(cg, m); cloth.position.y = 2.22; cloth.frustumCulled = false; g.add(cloth);
  g.userData.cloth = cloth;
  return g;
}

let rotated = null;
function rot(set) {
  if (!rotated) { const r = t => { const c = t.clone(); c.center.set(0.5, 0.5); c.rotation = Math.PI / 2; c.needsUpdate = true; c.userData.keep = true; return c; }; rotated = { map: r(set.map), normalMap: r(set.normalMap), orm: r(set.orm) }; }
  return rotated;
}
export async function propMaterials() {
  const [planks, fabric, paint, concrete, rust, rubber, corr] = await Promise.all([pbr('planks'), pbr('fabric'), pbr('paint'), pbr('concrete'), pbr('rust'), pbr('asphalt'), pbr('corrugated')]);
  return {
    wood: uvm(std(rot(planks), { rough: 1, color: 0xb5a68e }), 1.4), woodDark: uvm(std(rot(planks), { rough: 1, color: 0x8a7660 }), 1.4),
    sand: uvm(std(fabric, { color: 0xa8976f, rough: 1, ns: 1.4 }), 0.5), canvasR: uvm(std(fabric, { color: TEAM[0].hex, rough: 0.95, noMap: true, side: THREE.DoubleSide }), 0.6),
    canvasB: uvm(std(fabric, { color: TEAM[1].hex, rough: 0.95, noMap: true, side: THREE.DoubleSide }), 0.6), canvas: uvm(std(fabric, { color: 0x6f745f, rough: 0.95, noMap: true, side: THREE.DoubleSide }), 0.6),
    steel: uvm(std(paint, { color: 0x6c7076, rough: 0.5, metal: 0.7, noMap: true }), 1.2), dark: uvm(std(paint, { color: 0x24272b, rough: 0.55, metal: 0.4, noMap: true }), 1.2),
    concrete: uvm(std(concrete, { rough: 1 }), 2.2), rust: uvm(std(rust, { rough: 1, metal: 0.45 }), 1.4), rubber: uvm(std(rubber, { color: 0x1c1c1e, rough: 0.95, noMap: true }), 0.6),
    corr: uvm(std(corr, { rough: 0.8, metal: 0.55, side: THREE.DoubleSide }), 1.8),
  };
}

// ---------------- 遮蔽物(見た目+当たり判定) ----------------
const local = (x, z, ry, lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];

export function barricade(kit, world, P, x, z, ry, w = 2.4, h = 1.25, seed = 1, y = 0) {
  const r = rng(seed * 31 + 7);
  const n = Math.round(w / 0.2);
  for (let i = 0; i < n; i++) {
    const lx = -w / 2 + (i + 0.5) * (w / n), hh = h * r.range(0.9, 1.04);
    const [px, pz] = local(x, z, ry, lx, r.range(-0.008, 0.008));
    kit.box(r() < 0.3 ? P.woodDark : P.wood, px, y - 0.05, pz, w / n - 0.014, hh, 0.04, { ry, rz: r.range(-0.012, 0.012), bevel: 0.006 });
  }
  for (const rh of [0.22, h - 0.22]) { const [px, pz] = local(x, z, ry, 0, -0.045); kit.box(P.woodDark, px, y + rh, pz, w, 0.09, 0.045, { ry, bevel: 0.006 }); }
  for (const lx of [-w / 2 + 0.07, w / 2 - 0.07]) {
    const [px, pz] = local(x, z, ry, lx, -0.09); kit.box(P.woodDark, px, y - 0.1, pz, 0.09, h + 0.06, 0.09, { ry, bevel: 0.01 });
    const a = local(x, z, ry, lx, -0.62), b = local(x, z, ry, lx, -0.1);
    kit.rod(P.woodDark, [a[0], y, a[1]], [b[0], y + h * 0.72, b[1]], 0.035, 6);
  }
  world.box(x, z, w, 0.16, y, y + h, ry);
}

export function sandbags(kit, world, P, x, z, ry, len = 2.6, rows = 4, seed = 3, y = 0) {
  const r = rng(seed * 17 + 3), bw = 0.52, bh = 0.19;
  for (let row = 0; row < rows; row++) {
    const off = row % 2 ? bw / 2 : 0, n = Math.floor((len - off) / bw);
    for (let i = 0; i < n; i++) {
      const [px, pz] = local(x, z, ry, -len / 2 + off + bw * (i + 0.5), r.range(-0.03, 0.03));
      kit.box(P.sand, px, y + row * bh * 0.92 - 0.02, pz, bw * r.range(0.98, 1.06), bh * 1.12, 0.34 * r.range(0.92, 1.05), { ry: ry + r.range(-0.07, 0.07), rz: r.range(-0.03, 0.03), bevel: 0.09, grime: 0.15, tint: r() < 0.3 ? '#d8d2c0' : undefined });
    }
  }
  world.box(x, z, len, 0.36, y, y + rows * bh * 0.92 + 0.03, ry);
}

export function logStack(kit, world, P, barkMat, x, z, ry, len = 2.8, seed = 5, y = 0) {
  const r = rng(seed * 13 + 1), rad = 0.2;
  const rows = [[-0.42, 0.19], [0, 0.19], [0.42, 0.19], [-0.21, 0.54], [0.21, 0.54], [0, 0.89]];
  for (const [lz, ly] of rows) {
    const a = local(x, z, ry, -len / 2 + r.range(-0.15, 0.15), lz), b = local(x, z, ry, len / 2 + r.range(-0.15, 0.15), lz);
    const rr = rad * r.range(0.85, 1.08);
    kit.rod(barkMat, [a[0], y + ly, a[1]], [b[0], y + ly, b[1]], rr, 14);
    for (const e of [a, b]) kit.add(new THREE.CircleGeometry(rr * 0.94, 14), P.woodDark, e[0] + (e === a ? -0.002 : 0.002) * Math.cos(ry), y + ly, e[1] - (e === a ? -0.002 : 0.002) * Math.sin(ry), { ry: ry + (e === a ? -Math.PI / 2 : Math.PI / 2), grime: 0 });
  }
  world.box(x, z, len, 1.15, y, y + 1.08, ry);
}

export function pallets(kit, world, P, x, z, ry, n = 2, seed = 8, y = 0) {
  const r = rng(seed);
  for (let k = 0; k < n; k++) {
    const by = y + k * 0.145, a = ry + r.range(-0.08, 0.08);
    for (let i = 0; i < 6; i++) { const [px, pz] = local(x, z, a, 0, -0.5 + i * 0.2); kit.box(P.wood, px, by + 0.11, pz, 1.2, 0.022, 0.13, { ry: a, bevel: 0.004 }); }
    for (const lz of [-0.48, 0, 0.48]) for (const lx of [-0.55, 0, 0.55]) { const [px, pz] = local(x, z, a, lx, lz); kit.box(P.woodDark, px, by + 0.02, pz, 0.1, 0.09, 0.13, { ry: a }); }
    for (const lx of [-0.55, 0, 0.55]) { const [px, pz] = local(x, z, a, lx, 0); kit.box(P.wood, px, by, pz, 0.1, 0.02, 1.1, { ry: a }); }
  }
  world.box(x, z, 1.2, 1.1, y, y + n * 0.145, ry);
}

export function tires(parent, world, P, x, z, n = 4, y = 0, lean = 0) {
  const g = new THREE.TorusGeometry(0.3, 0.12, 12, 28); g.rotateX(Math.PI / 2);
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(g, P.rubber); m.position.set(x + Math.sin(i * 2.1) * 0.03, y + 0.11 + i * 0.22, z + Math.cos(i * 1.7) * 0.03); m.rotation.y = i * 0.7; m.castShadow = m.receiveShadow = true; parent.add(m); }
  world.cyl(x, z, 0.42, y, y + n * 0.22);
}

// 拠点:色つき天幕・長机・看板
export function baseCamp(group, kit, world, P, team, x, z, dir, y = 0) {
  const cv = team === 0 ? P.canvasR : P.canvasB, t = TEAM[team];
  const W = 5.4, D = 3.0, H = 2.45, zc = z + dir * 1.2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { kit.cyl(P.steel, x + sx * W / 2, y, zc + sz * D / 2, 0.035, 0.035, H); world.cyl(x + sx * W / 2, zc + sz * D / 2, 0.06, y, y + H); }
  const slope = 0.3, half = D / 2 + 0.25, len = Math.hypot(half, half * slope);
  for (const sz of [-1, 1]) kit.box(cv, x, y + H + half * slope / 2 - 0.012, zc + sz * half / 2, W + 0.5, 0.025, len, { rx: sz * Math.atan(slope), grime: 0 });
  for (const sz of [-1, 1]) kit.box(cv, x, y + H - 0.2, zc + sz * (D / 2 + 0.22), W + 0.5, 0.2, 0.02, { grime: 0 });
  for (const sx of [-1, 1]) kit.rod(P.steel, [x + sx * W / 2, y + H, zc - D / 2], [x + sx * W / 2, y + H, zc + D / 2], 0.022);
  for (const sz of [-1, 1]) kit.rod(P.steel, [x - W / 2, y + H, zc + sz * D / 2], [x + W / 2, y + H, zc + sz * D / 2], 0.022);
  kit.box(P.wood, x, y + 0.74, zc + dir * 0.9, 2.6, 0.05, 0.7, { bevel: 0.008 });
  for (const sx of [-1, 1]) { kit.box(P.dark, x + sx * 1.15, y, zc + dir * 0.9, 0.06, 0.74, 0.6); }
  world.box(x, zc + dir * 0.9, 2.6, 0.7, y, y + 0.8);
  sign(group, 2.6, 0.55, x, y + H + 0.02, zc - dir * (D / 2 + 0.28), dir > 0 ? Math.PI : 0, (c, w, h) => {
    c.fillStyle = '#15171a'; c.fillRect(0, 0, w, h); c.fillStyle = t.css; c.fillRect(0, 0, 14, h);
    c.fillStyle = '#fff'; c.font = `800 ${h * 0.46}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${t.name} BASE`, w / 2, h * 0.42);
    c.fillStyle = '#9aa1a9'; c.font = `600 ${h * 0.2}px ${FONT}`; c.fillText('SAFE START ZONE', w / 2, h * 0.79);
  });
  const fl = flag(t.hex, t.name); fl.position.set(x - W / 2 - 0.7, y, zc); group.add(fl);
  world.cyl(x - W / 2 - 0.7, zc, 0.08, y, y + 2.6);
}

// 外周の安全ネットと支柱
let netTex = null;
export function netFence(group, kit, world, P, x0, z0, x1, z1, h = 3.2, heightFn = () => 0) {
  if (!netTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.strokeStyle = 'rgba(28,32,30,.95)'; x.lineWidth = 5; for (let i = 0; i <= 128; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); }
    netTex = new THREE.CanvasTexture(c); netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping; netTex.anisotropy = 4; netTex.userData.keep = true;
  }
  const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
  const mat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.55 });
  for (let k = 0; k < 4; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1], len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 5);
    for (let i = 0; i < n; i++) {
      const sx = ax + (bx - ax) * i / n, sz = az + (bz - az) * i / n, ex = ax + (bx - ax) * (i + 1) / n, ez = az + (bz - az) * (i + 1) / n;
      const ys = heightFn(sx, sz), ye = heightFn(ex, ez);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([sx, ys, sz, ex, ye, ez, sx, ys + h, sz, ex, ye + h, ez], 3));
      const u = len / n / 0.5;
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, 0, h / 0.5, u, h / 0.5], 2)); g.setIndex([0, 1, 3, 0, 3, 2]);
      const m = new THREE.Mesh(g, mat); group.add(m);
      kit.cyl(P.steel, sx, ys - 0.1, sz, 0.045, 0.055, h + 0.25, { seg: 10 });
      kit.rod(P.steel, [sx, ys + h, sz], [ex, ye + h, ez], 0.015, 5);
    }
  }
}

// 動かない小物の群れを材質ごとに1つへまとめて、描く回数を減らす
export function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), parts = new Map(), done = [];
  group.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    const m = o.material, key = `${m.type}|${m.color?.getHexString()}|${m.roughness}|${m.metalness}|${m.map?.uuid}|${m.side}|${m.transparent}`;
    let e = parts.get(key); if (!e) parts.set(key, e = { m, list: [] });
    e.list.push(g); done.push(o);
  });
  for (const o of done) o.removeFromParent();
  group.clear();
  for (const { m, list } of parts.values()) {
    const g = mergeGeometries(list, false); list.forEach(x => x.dispose());
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  }
  return group;
}
