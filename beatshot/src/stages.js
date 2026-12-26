// 5つのステージ。同じ材質の形はまとめて描き、動くものと光るものだけを個別に持つ。
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Bld, std, glow, disposeTree } from './kit.js';
import { floorTex, windowTex, billboardTex, radialTex, canvas } from './tex.js';
import { rng, clamp } from './util.js';

export const STAGES = [
  { id: 'arena', no: '01', name: 'PULSE ARENA', jp: '基本訓練施設', desc: 'シアンと紫の訓練ホール', colors: ['#2ff3ff', '#8b5cff'] },
  { id: 'city', no: '02', name: 'NEON CITY', jp: '屋上の屋外アリーナ', desc: 'ピンクとブルーの摩天楼', colors: ['#ff4fb0', '#3d8bff'] },
  { id: 'tunnel', no: '03', name: 'DIGITAL TUNNEL', jp: '奥へ続くデジタル空間', desc: '何層にも重なる光の回廊', colors: ['#48f7ff', '#a86bff'] },
  { id: 'riot', no: '04', name: 'COLOR RIOT', jp: '巨大ライブ会場', desc: '照明と観客の光の海', colors: ['#ffb02f', '#ff3fd0'] },
  { id: 'core', no: '05', name: 'PULSE CORE', jp: '最終空間', desc: '巨大エネルギーコア', colors: ['#c45cff', '#2ff3ff'] },
];

const C = hex => new THREE.Color(hex);
const TAU = Math.PI * 2;

// ---------- 共通の部品 ----------
function makeSky(top, mid, hor, aur1, aur2) {
  const u = { uTop: { value: C(top) }, uMid: { value: C(mid) }, uHor: { value: C(hor) }, uA1: { value: C(aur1) }, uA2: { value: C(aur2) }, uTime: { value: 0 }, uPulse: { value: 0 }, uFever: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uTop,uMid,uHor,uA1,uA2; uniform float uTime,uPulse,uFever; varying vec3 vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5453); }
      void main(){
        float y = vD.y; float a = atan(vD.x, -vD.z);
        vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.22, y)); c = mix(c, uTop, smoothstep(0.2, 0.75, y));
        c = mix(c, uMid*0.6, smoothstep(0.0, -0.3, y));
        float w1 = sin(a*3.0 + uTime*0.21 + sin(a*7.0 - uTime*0.13)) * 0.09 + 0.30;
        float w2 = sin(a*2.0 - uTime*0.17 + sin(a*5.0 + uTime*0.11)*1.3) * 0.12 + 0.50;
        float b1 = exp(-pow((y - w1)*13.0, 2.0)), b2 = exp(-pow((y - w2)*10.0, 2.0));
        float st = 0.6 + 0.4*sin(a*60.0 + sin(a*13.0)*4.0);
        c += uA1 * b1 * (0.35 + 0.25*uPulse + 0.3*uFever) * st + uA2 * b2 * (0.3 + 0.3*uFever) * st;
        vec2 g = floor(vec2(a*90.0, y*150.0)); float r = h(g);
        if (r > 0.992 && y > 0.08) { vec2 f = fract(vec2(a*90.0, y*150.0)) - 0.5; c += vec3(1.0) * smoothstep(0.35, 0.05, length(f)) * (0.5 + 0.5*sin(uTime*2.0 + r*900.0)); }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, u };
}

// 光の筒（照明の光が空気に見える表現）
function beamMat(color, k) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: C(color) }, uK: { value: k } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalMatrix*normal; vV = -mv.xyz; gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uK; varying float vY; varying vec3 vN, vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); float a = f*f * pow(clamp(vY,0.0,1.0), 1.6) * uK; gl_FragColor = vec4(uColor*a, a); }',
  });
}
function cone(mat, len, radius, seg = 20) {
  const g = new THREE.CylinderGeometry(radius * 0.08, radius, len, seg, 1, true);
  g.translate(0, -len / 2, 0);
  const m = new THREE.Mesh(g, mat); m.renderOrder = 5;
  return m;
}

// 画面（音に合わせて動く映像）
function screenMat(c1, c2, c3, mode) {
  return new THREE.ShaderMaterial({
    uniforms: { c1: { value: C(c1) }, c2: { value: C(c2) }, c3: { value: C(c3) }, uTime: { value: 0 }, uBeat: { value: 0 }, uLow: { value: 0 }, uMid: { value: 0 }, uHigh: { value: 0 }, uFever: { value: 0 }, uMode: { value: mode }, uK: { value: 1 } },
    fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 c1,c2,c3; uniform float uTime,uBeat,uLow,uMid,uHigh,uFever,uMode,uK; varying vec2 vUv;
      float h(float n){ return fract(sin(n*91.7)*4375.85); }
      void main(){
        vec2 p = vUv; vec3 c = mix(c3*0.18, c3*0.42, p.y);
        if (uMode < 0.5) { // 音量の棒
          float n = 36.0; float i = floor(p.x*n); float fx = fract(p.x*n);
          float amp = 0.12 + uLow*0.42*(0.6+0.4*h(i)) + uMid*0.34*abs(sin(i*0.7 + uTime*3.1)) + uHigh*0.2*h(i+floor(uTime*9.0));
          float y = abs(p.y - 0.5)*2.0;
          float on = step(y, amp) * step(0.18, fx) * step(fx, 0.82) * step(0.3, fract(p.y*34.0));
          c += mix(c1, c2, y) * on * 1.25;
        } else { // 輪と帯
          vec2 q = (p - 0.5) * vec2(2.6, 1.0);
          float r = length(q), a = atan(q.y, q.x);
          float ring = smoothstep(0.55, 1.0, sin(r*26.0 - uTime*5.0 - uBeat*2.0));
          c += mix(c1, c2, sin(a*3.0 + uTime)*0.5+0.5) * ring * (0.35 + uMid*0.8) * smoothstep(1.3, 0.2, r);
          c += c2 * smoothstep(0.02, 0.0, abs(r - 0.18 - uLow*0.12)) * 1.6;
          float band = step(0.86, fract((p.x + p.y*0.3)*7.0 - uTime*0.5)); c += c1*band*0.16*(1.0+uFever*2.0);
        }
        c *= 0.75 + 0.25*uBeat;
        gl_FragColor = vec4(c*uK, 1.0);
      }`,
  });
}

function tiledFloor(ctx, { w, d, z, kind, base, alt, line, rough = 0.34, metal = 0.45, repeat = 6, reflect = true, mesh }) {
  const tx = floorTex(kind, base, alt, line);
  for (const t of [tx.map, tx.emi, tx.rough]) t.repeat.set(w / repeat, d / repeat);
  const mat = new THREE.MeshStandardMaterial({ map: tx.map, emissiveMap: tx.emi, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: rough * 2.2, roughnessMap: tx.rough, metalness: metal });
  const geo = mesh || new THREE.PlaneGeometry(w, d);
  const floor = new THREE.Mesh(geo, mat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, z); floor.receiveShadow = true;
  ctx.group.add(floor);
  if (reflect && ctx.q.reflect) {
    const mirror = new Reflector(geo.clone(), { textureWidth: ctx.q.rw, textureHeight: ctx.q.rh, color: 0x99a0c0, multisample: 0, clipBias: 0.003 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, -0.012, z);
    ctx.group.add(mirror); ctx.mirrors.push(mirror);
    mat.transparent = true; mat.opacity = 0.85; mat.depthWrite = true;
  }
  ctx.pulse.push({ mat, key: 'emissiveIntensity', base: 0.9, amp: 1.3, band: 'beat' });
  return floor;
}

// 足元の接地の影
function contact(ctx, x, z, rx, rz, k = 0.5) {
  if (!ctx.blob) ctx.blob = new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(8,4,30,1)'], [0.55, 'rgba(8,4,30,0.55)'], [1, 'rgba(8,4,30,0)']]), transparent: true, depthWrite: false });
  const m = new THREE.Mesh(ctx.plane1, ctx.blob.clone());
  m.material.opacity = k; m.rotation.x = -Math.PI / 2; m.position.set(x, 0.015, z); m.scale.set(rx * 2, rz * 2, 1); m.renderOrder = 1;
  ctx.group.add(m);
}

function mats(ctx, list) {
  const out = {};
  for (const [name, hex, k] of list) {
    const m = glow(hex, k);
    ctx.pulse.push({ mat: m, key: 'color', base: m.color.clone(), amp: 0.55, band: name });
    out[name] = m;
  }
  return out;
}

// 手すり（手前の足場の端）
function playerDeck(ctx, b, M, G) {
  b.cyl(M.white, 0, 0.04, 0, 3.0, 3.15, 0.08, 48, { noAO: true });
  b.add(new THREE.TorusGeometry(2.75, 0.035, 8, 64), G.a, 0, 0.1, 0, Math.PI / 2, 0, 0, { cast: false, noAO: true });
  b.add(new THREE.TorusGeometry(3.08, 0.02, 8, 64), G.b, 0, 0.09, 0, Math.PI / 2, 0, 0, { cast: false, noAO: true });
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.17, x = Math.sin(a) * 4.6, z = -Math.cos(a) * 4.6;
    b.box(M.metal, x, 0.42, z, 0.09, 0.84, 0.09, { r: 0.03, ry: -a });
    b.box(G.a, x, 0.86, z, 0.14, 0.05, 0.14, { r: 0.02, ry: -a, cast: false });
    if (i < 5) {
      const a2 = a + 0.085, x2 = Math.sin(a2) * 4.6, z2 = -Math.cos(a2) * 4.6;
      b.box(M.glass, x2, 0.5, z2, 0.7, 0.55, 0.03, { ry: -a2, cast: false, noAO: true });
      b.box(M.white, x2, 0.82, z2, 0.82, 0.06, 0.09, { r: 0.03, ry: -a2, cast: false });
    }
  }
}

function baseMats(ctx, { white = '#eef0ff', dark = '#342a6e', metal = '#c3cbf5', trim = '#8a7be8' } = {}) {
  return {
    white: std(white, 0.34, 0.25), dark: std(dark, 0.42, 0.55), metal: std(metal, 0.2, 0.92), trim: std(trim, 0.3, 0.7),
    glass: std('#bfe8ff', 0.06, 0.6, { transparent: true, opacity: 0.22, depthWrite: false }),
  };
}

function arch(b, mat, z, halfW, h, t, depth) {
  const s = new THREE.Shape();
  s.moveTo(-halfW - t, 0); s.lineTo(-halfW - t, h - halfW * 0.35); s.quadraticCurveTo(-halfW - t, h + t, -halfW * 0.55, h + t);
  s.lineTo(halfW * 0.55, h + t); s.quadraticCurveTo(halfW + t, h + t, halfW + t, h - halfW * 0.35); s.lineTo(halfW + t, 0);
  s.lineTo(halfW, 0); s.lineTo(halfW, h - halfW * 0.35); s.quadraticCurveTo(halfW, h, halfW * 0.55, h);
  s.lineTo(-halfW * 0.55, h); s.quadraticCurveTo(-halfW, h, -halfW, h - halfW * 0.35); s.lineTo(-halfW, 0); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1, curveSegments: 8 });
  b.add(g, mat, 0, 0, z, 0, 0, 0, {});
  g.dispose();
}

// ---------- 01 PULSE ARENA ----------
function arena(ctx) {
  const M = baseMats(ctx, { dark: '#453394' });
  const G = mats(ctx, [['a', '#2ff3ff', 2.3], ['b', '#9d63ff', 2.6], ['c', '#ff5fd2', 2.2], ['soft', '#bfefff', 1.35]]);
  ctx.sky(makeSky('#3a2aa8', '#7b55e0', '#a9ecff', '#2ff3ff', '#ff7ae0'));
  ctx.fog('#8f86e8', 40, 150);
  ctx.lights('#cfe8ff', '#6a48b0', 1.25, '#ffffff', 1.9, [-10, 22, 8]);
  tiledFloor(ctx, { w: 46, d: 60, z: -18, kind: 'hex', base: '#6c66b8', alt: '#5a53a6', line: '#35e9ff', repeat: 7 });
  const b = new Bld();
  playerDeck(ctx, b, M, G);
  // 床の走路
  for (const x of [-11, -6.5, 6.5, 11]) { b.box(G.a, x, 0.012, -19, 0.09, 0.02, 28, { cast: false, noAO: true }); b.box(M.white, x + (x < 0 ? -0.2 : 0.2), 0.03, -19, 0.22, 0.05, 28, { cast: false }); }
  for (const z of [-9, -18, -27]) { b.box(G.b, 0, 0.012, z, 13, 0.02, 0.07, { cast: false, noAO: true }); }
  // 側面の壁
  for (const s of [-1, 1]) {
    const X = s * 17;
    b.box(M.dark, X + s * 1.2, 6, -17, 1.2, 12, 46, { r: 0.1 });
    b.box(M.white, X + s * 0.2, 0.35, -17, 1.1, 0.7, 46, { r: 0.12 });
    b.box(G.a, X - s * 0.37, 0.55, -17, 0.05, 0.07, 46, { cast: false });
    for (let z = 2; z > -38; z -= 5) {
      b.box(M.white, X + s * 0.45, 3.0, z - 2.5, 0.35, 3.6, 3.7, { r: 0.18 });
      b.box(M.trim, X + s * 0.22, 3.0, z - 2.5, 0.16, 2.8, 2.9, { r: 0.08 });
      b.box(G.soft, X + s * 0.11, 3.0, z - 2.5, 0.06, 2.1, 0.12, { cast: false });
      for (let k = -1; k <= 1; k += 2) b.box(G.b, X + s * 0.11, 3.0 + k * 0.8, z - 2.5 + k * 0.75, 0.06, 0.1, 0.9, { cast: false });
      // 柱
      b.cyl(M.metal, X - s * 0.1, 5.5, z, 0.3, 0.36, 11, 14);
      for (const y of [1.2, 5.2, 9.4]) { b.cyl(M.white, X - s * 0.1, y, z, 0.48, 0.48, 0.34, 18, { noAO: true }); b.add(new THREE.TorusGeometry(0.5, 0.035, 8, 28), G.a, X - s * 0.1, y, z, Math.PI / 2, 0, 0, { cast: false }); }
      contact(ctx, X - s * 0.4, z, 1.1, 1.1, 0.6);
    }
    // 2階の張り出し
    b.box(M.white, X - s * 1.2, 5.6, -17, 2.6, 0.35, 44, { r: 0.14 });
    b.box(G.b, X - s * 2.52, 5.55, -17, 0.06, 0.1, 44, { cast: false });
    b.box(M.glass, X - s * 2.4, 6.25, -17, 0.05, 0.85, 44, { cast: false, noAO: true });
    b.box(M.metal, X - s * 2.4, 6.72, -17, 0.12, 0.1, 44, { r: 0.04 });
    for (let z = 4; z > -40; z -= 2.5) b.box(M.metal, X - s * 2.4, 6.2, z, 0.08, 1.0, 0.08, { r: 0.02 });
    for (let z = 0; z > -36; z -= 10) { b.box(G.soft, X + s * 0.55, 8.6, z - 5, 0.1, 1.6, 6, { r: 0.05, cast: false }); b.box(M.trim, X + s * 0.62, 8.6, z - 5, 0.1, 2.0, 6.4, { r: 0.05 }); }
  }
  // 奥の壁：三重のアーチと大画面
  arch(b, M.white, -30.0, 15.0, 12.2, 0.7, 0.7);
  arch(b, M.trim, -32.4, 13.0, 11.0, 0.8, 0.8);
  arch(b, M.dark, -34.6, 17.0, 13.6, 1.6, 0.6);
  arch(b, G.a, -29.86, 15.3, 12.45, 0.09, 0.05);
  arch(b, G.b, -31.5, 13.3, 11.25, 0.09, 0.05);
  b.box(M.dark, 0, 6.5, -35.6, 36, 14, 0.8);
  b.box(M.white, 0, 6.6, -35.0, 19.4, 8.0, 0.35, { r: 0.2 });
  b.box(M.white, 0, 1.0, -33.6, 26, 2.0, 2.2, { r: 0.3 });
  b.box(G.c, 0, 1.55, -32.46, 24, 0.1, 0.06, { cast: false });
  for (let i = -10; i <= 10; i++) b.box(i % 2 ? G.a : G.b, i * 1.15, 0.85, -32.47, 0.6, 0.4, 0.06, { r: 0.02, cast: false });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(1.5 - i * 0.42, 0.09, 10, 40), [G.a, G.b, G.c][i], s * 12, 6.6, -34.9 + i * 0.1, 0, 0, 0, { cast: false });
    b.cyl(M.metal, s * 12, 6.6, -35.0, 1.75, 1.75, 0.2, 40, { rx: Math.PI / 2 });
  }
  // 天井の骨組み
  for (let z = 0; z > -34; z -= 8) {
    b.box(M.white, 0, 13.2, z, 36, 0.4, 0.6, { r: 0.12 });
    b.box(G.soft, 0, 12.97, z, 14, 0.05, 0.26, { cast: false });
    for (let x = -16; x <= 16; x += 4) { b.box(M.metal, x, 13.75, z, 0.12, 0.9, 0.12, {}); b.box(M.metal, x + 2, 13.75, z, 0.1, 1.3, 0.1, { rz: 1.2 }); }
    b.box(M.metal, 0, 14.2, z, 36, 0.16, 0.3, {});
  }
  for (const x of [-12, 12]) b.box(M.trim, x, 13.0, -16, 0.7, 0.3, 36, { r: 0.1 });
  b.build(ctx.group);
  const sm = screenMat('#2ff3ff', '#ff5fd2', '#5a3ad0', 0); sm.uniforms.uK.value = 0.62;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(18.6, 7.3), sm); scr.position.set(0, 6.6, -34.8); ctx.group.add(scr); ctx.screens.push(sm);
  // 吊り下げ照明と光の筒
  const bm = [beamMat('#4fe9ff', 0.2), beamMat('#c27bff', 0.2)];
  const lampGeo = new THREE.CylinderGeometry(0.28, 0.5, 0.6, 20);
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 1 : -1, x = s * (12.2 + (i % 4 > 1 ? 1.8 : 0)), z = -6 - Math.floor(i / 2) * 7.2;
    const g = new THREE.Group(); g.position.set(x, 12.2, z);
    const body = new THREE.Mesh(lampGeo, M.white.clone()); body.material.vertexColors = false; g.add(body);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: C(i % 2 ? '#bfa0ff' : '#a8f6ff').multiplyScalar(2.4) })); lens.rotation.x = Math.PI / 2; lens.position.y = -0.31; g.add(lens);
    const c = cone(bm[i % 2], 12, 2.3); c.position.y = -0.3; g.add(c);
    ctx.group.add(g);
    ctx.anim.push(st => { g.rotation.z = -s * 0.12 + Math.sin(st.t * 0.8 + i) * 0.14; g.rotation.x = Math.sin(st.t * 0.6 + i * 2) * 0.1; });
  }
  // 浮かぶ観測ドローン
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), new THREE.MeshStandardMaterial({ color: '#f2f4ff', metalness: 0.6, roughness: 0.2 })));
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), G.a.clone()); eye.material.vertexColors = false; eye.position.z = 0.34; g.add(eye);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.04, 8, 40), G.b.clone()); ring.material.vertexColors = false; g.add(ring);
    ctx.group.add(g);
    const s = i % 2 ? 1 : -1;
    ctx.anim.push(st => { g.position.set(s * (13.2 + (i > 1 ? 1 : 0)), 8.6 + Math.sin(st.t * 1.1 + i * 2) * 0.5 - (i > 1 ? 5.4 : 0), i > 1 ? -25 : -14); g.lookAt(0, 3, 0); ring.rotation.x = st.t * 1.4 + i; ring.rotation.y = st.t * 0.9; });
  }
  ctx.point('#2ff3ff', 60, [-12, 5, -26]); ctx.point('#ff5fd2', 60, [12, 5, -26]);
}

// ---------- 02 NEON CITY ----------
function city(ctx) {
  const M = baseMats(ctx, { dark: '#2f3b86', trim: '#c96bd8', metal: '#d3d8ff' });
  const G = mats(ctx, [['a', '#ff4fb0', 2.4], ['b', '#3da5ff', 2.6], ['c', '#ffb347', 2.2], ['soft', '#ffd9f1', 1.3]]);
  ctx.sky(makeSky('#2f46c8', '#a45fe0', '#ffb3d9', '#ff5fc0', '#4fd8ff'));
  ctx.fog('#c48ae0', 55, 230);
  ctx.lights('#ffe0f4', '#4a56b8', 1.3, '#ffe2c8', 2.1, [14, 20, 10]);
  tiledFloor(ctx, { w: 40, d: 40, z: -8, kind: 'tile', base: '#6a70b8', alt: '#7a6ab4', line: '#ff4fb0', repeat: 8 });
  const b = new Bld();
  playerDeck(ctx, b, M, G);
  // 屋上の縁
  b.box(M.white, 0, 0.3, -28.3, 40.6, 0.6, 0.9, { r: 0.15 });
  b.box(G.b, 0, 0.45, -27.82, 40, 0.09, 0.05, { cast: false });
  b.box(M.glass, 0, 1.05, -28.3, 40, 0.9, 0.05, { cast: false, noAO: true });
  b.box(M.metal, 0, 1.55, -28.3, 40.4, 0.1, 0.14, { r: 0.04 });
  for (let x = -20; x <= 20; x += 2.5) b.box(M.metal, x, 1.05, -28.3, 0.1, 1.0, 0.1, { r: 0.03 });
  b.box(M.dark, 0, -3, -8, 40, 5.9, 40);
  for (const s of [-1, 1]) {
    b.box(M.white, s * 20.2, 0.3, -8, 0.8, 0.6, 40, { r: 0.15 });
    b.box(G.a, s * 19.78, 0.45, -8, 0.05, 0.09, 40, { cast: false });
    // 植栽
    for (let z = -4; z > -28; z -= 8) {
      const x = s * 15.2;
      b.box(M.white, x, 0.45, z, 2.2, 0.9, 4.2, { r: 0.25 });
      b.box(G.b, x - s * 1.12, 0.3, z, 0.05, 0.08, 3.4, { cast: false });
      const R = rng(Math.abs(z) * 7 + (s > 0 ? 1 : 0));
      for (let i = 0; i < 9; i++) b.add(new THREE.IcosahedronGeometry(0.28 + R() * 0.34, 1), i % 3 ? M.trim : M.dark, x + (R() - 0.5) * 1.5, 1.0 + R() * 0.45, z + (R() - 0.5) * 3.4, R(), R(), R(), { noAO: true });
      for (let i = 0; i < 7; i++) b.add(new THREE.OctahedronGeometry(0.08), i % 2 ? G.a : G.c, x + (R() - 0.5) * 1.6, 1.4 + R() * 0.6, z + (R() - 0.5) * 3.4, 0, R(), 0, { cast: false });
      contact(ctx, x, z, 1.9, 3, 0.6);
    }
    // 街灯
    for (let z = -8; z > -27; z -= 8) {
      const x = s * 13;
      b.cyl(M.metal, x, 2.5, z, 0.08, 0.14, 5, 10);
      b.cyl(M.white, x, 0.15, z, 0.32, 0.4, 0.3, 14, {});
      b.box(M.white, x - s * 0.55, 5.02, z, 1.3, 0.16, 0.36, { r: 0.07 });
      b.box(G.soft, x - s * 0.9, 4.9, z, 0.55, 0.05, 0.26, { cast: false });
      contact(ctx, x, z, 0.7, 0.7, 0.6);
    }
    // 売店ふうの機械
    const x = s * 18, z = -22;
    b.box(M.white, x, 1.25, z, 1.3, 2.5, 2.4, { r: 0.2 });
    b.box(G.b, x - s * 0.67, 1.5, z, 0.04, 1.4, 1.8, { cast: false });
    b.box(M.trim, x - s * 0.7, 0.55, z, 0.04, 0.45, 1.8, {});
    contact(ctx, x, z, 1.3, 2, 0.65);
  }
  // 空中の橋
  for (const [y, z, m] of [[17, -62, G.b], [24, -88, G.a]]) {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-55, y - 5, z), new THREE.Vector3(0, y + 4, z), new THREE.Vector3(55, y - 5, z));
    const tube = new THREE.TubeGeometry(curve, 60, 0.7, 8); b.add(tube, M.white, 0, 0, 0, 0, 0, 0, { noAO: true, cast: false }); tube.dispose();
    const line = new THREE.TubeGeometry(curve, 60, 0.12, 6); b.add(line, m, 0, -0.75, 0.3, 0, 0, 0, { noAO: true, cast: false }); line.dispose();
  }
  // 高架の線路
  b.box(M.white, 0, 11.5, -52, 150, 0.6, 1.6, { r: 0.2, cast: false, noAO: true });
  b.box(G.a, 0, 11.3, -51.15, 150, 0.12, 0.05, { cast: false, noAO: true });
  for (let x = -66; x <= 66; x += 22) b.cyl(M.dark, x, -3, -52, 0.6, 0.9, 30, 10, { cast: false, noAO: true });
  // 観覧車ふうの輪
  for (let i = 0; i < 2; i++) b.add(new THREE.TorusGeometry(13 - i * 1.6, 0.28, 8, 90), i ? G.a : M.white, 46, 14, -84, 0, -0.35, 0, { cast: false, noAO: true });
  b.build(ctx.group);
  // ビル群
  const R = rng(202);
  const towers = new Bld();
  const skins = ['#4a4fb8', '#6b48b4', '#33639f', '#8a4a9c'].map((c, i) => {
    const t = windowTex(30 + i * 9);
    const m = std(c, 0.3, 0.55, { emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1.25 });
    m.userData.worldUV = 0.085;
    ctx.pulse.push({ mat: m, key: 'emissiveIntensity', base: 1.0, amp: 0.7, band: 'beat' });
    return m;
  });
  for (let i = 0; i < 110; i++) {
    const front = i < 26;
    const x = front ? -88 + i * 7 + (R() - 0.5) * 3 : (R() - 0.5) * 240;
    const z = front ? -48 - (i % 2) * 16 - R() * 6 : -82 - R() * 100;
    if (Math.abs(x) < 3 && front) continue;
    const w = 5 + R() * 5, d = 5 + R() * 5;
    const h = front ? 8 + R() * 14 + Math.abs(x) * 0.12 : 16 + R() * 42;
    const skin = skins[i % 4], y = -16;
    towers.box(skin, x, y + (h + 16) / 2, z, w, h + 16, d, { noAO: true, cast: false });
    towers.box(M.white, x, y + h + 16.15, z, w + 0.4, 0.3, d + 0.4, { noAO: true, cast: false });
    const crown = [G.a, G.b, G.c][i % 3];
    towers.box(crown, x, y + h + 15.6, z + d / 2 + 0.03, w + 0.1, 0.18, 0.05, { cast: false, noAO: true });
    if (R() < 0.45) { towers.box(skin, x, y + h + 16 + 2, z, w * 0.55, 4, d * 0.55, { noAO: true, cast: false }); towers.cyl(M.metal, x, y + h + 16 + 6.5, z, 0.08, 0.14, 5, 6, { noAO: true, cast: false }); towers.add(new THREE.OctahedronGeometry(0.45), crown, x, y + h + 25.3, z, 0, 0, 0, { cast: false, noAO: true }); }
    if (R() < 0.3) towers.box(crown, x + w / 2 - 0.3, y + h / 2 + 8, z + d / 2 + 0.04, 0.2, h * 0.8, 0.05, { cast: false, noAO: true });
  }
  towers.build(ctx.group);
  // 立体看板
  const boards = [['BEATSHOT', 'NEON PULSE CITY', '#ff4fb0', '#6b4bff', -19, 9.5, -30, 0.4, 11], ['PULSE', 'FEEL THE BEAT', '#3da5ff', '#2ff3c8', 19, 8, -30, -0.4, 10], ['132', 'BPM  NON STOP', '#ffb347', '#ff4fb0', -30, 17, -46, 0.3, 13], ['SHOOT!', 'ON THE BEAT', '#b06bff', '#ff4fb0', 30, 19, -48, -0.3, 13]];
  for (const [t1, t2, c1, c2, x, y, z, ry, w] of boards) {
    const tex = billboardTex(t1, t2, c1, c2);
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: C('#ffffff').multiplyScalar(1.25), side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), m); mesh.position.set(x, y, z); mesh.rotation.y = ry; ctx.group.add(mesh);
    const y0 = y;
    ctx.anim.push(st => { mesh.position.y = y0 + Math.sin(st.t * 0.9 + x) * 0.25; m.opacity = 0.82 + 0.18 * st.beat; });
  }
  // 走る車両
  const train = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color: '#f4f2ff', metalness: 0.5, roughness: 0.2 });
  const win = new THREE.MeshBasicMaterial({ color: C('#8ff4ff').multiplyScalar(2) });
  for (let i = 0; i < 4; i++) {
    const car = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 4.4, 4, 14), body); car.rotation.z = Math.PI / 2; car.position.x = i * 6.5; train.add(car);
    const w = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.45, 0.1), win); w.position.set(i * 6.5, 0.2, 0.84); train.add(w);
  }
  train.position.set(0, 12.7, -52); ctx.group.add(train);
  ctx.anim.push(st => { train.position.x = ((st.t * 17) % 170) - 95; });
  ctx.point('#ff4fb0', 70, [-13, 6, -20]); ctx.point('#3da5ff', 70, [13, 6, -20]);
}

// ---------- 03 DIGITAL TUNNEL ----------
function tunnel(ctx) {
  const M = baseMats(ctx, { white: '#e8f0ff', dark: '#3a2f8c', metal: '#bcd0ff', trim: '#5f86e8' });
  const G = mats(ctx, [['a', '#48f7ff', 2.4], ['b', '#a86bff', 2.8], ['c', '#ff6bd0', 2.3], ['soft', '#d6f6ff', 1.3]]);
  ctx.sky(makeSky('#241a78', '#4a43c0', '#8fd8ff', '#48f7ff', '#c06bff'));
  ctx.fog('#6a68d8', 34, 140);
  ctx.lights('#d8f4ff', '#5a3fae', 1.35, '#e8f4ff', 1.6, [6, 18, 12]);
  tiledFloor(ctx, { w: 16, d: 130, z: -55, kind: 'grid', base: '#4c58a8', alt: '#5a62b8', line: '#48f7ff', repeat: 5 });
  const b = new Bld();
  playerDeck(ctx, b, M, G);
  for (const s of [-1, 1]) {
    b.box(M.white, s * 8.2, 0.12, -55, 0.5, 0.34, 130, { r: 0.12 });
    b.box(G.a, s * 8.2, 0.33, -55, 0.12, 0.08, 130, { cast: false });
    b.box(M.dark, s * 8.3, -0.6, -55, 0.8, 1.1, 130, { r: 0.2 });
    b.box(G.b, s * 8.72, -0.6, -55, 0.05, 0.1, 130, { cast: false });
  }
  // 下の格子
  for (let i = -6; i <= 6; i++) b.box(G.b, i * 7, -16, -55, 0.08, 0.08, 150, { cast: false, noAO: true });
  for (let z = 10; z > -130; z -= 8) b.box(G.b, 0, -16, z, 90, 0.08, 0.08, { cast: false, noAO: true });
  // 出口の光の輪
  for (let i = 0; i < 6; i++) b.add(new THREE.TorusGeometry(3 + i * 2.2, 0.22 + i * 0.03, 8, 64), [G.soft, G.a, G.b, G.c, G.a, G.b][i], 0, 6, -122 - i * 0.6, 0, 0, 0, { cast: false, noAO: true });
  b.build(ctx.group);
  // 八角の枠（手前から奥へ）
  const octa = (r, t, depth, mat, lineMat, panels) => {
    const fb = new Bld();
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8 + TAU / 16, len = 2 * r * Math.sin(Math.PI / 8);
      const rr = r * Math.cos(Math.PI / 8);
      fb.box(mat, Math.cos(a) * rr, Math.sin(a) * rr, 0, t, len + t * 0.7, depth, { rz: a, r: 0.12, noAO: true });
      fb.box(lineMat, Math.cos(a) * (rr - t * 0.56), Math.sin(a) * (rr - t * 0.56), depth * 0.3, 0.09, len * 0.78, 0.09, { rz: a, cast: false, noAO: true });
      if (panels) fb.box(M.glass, Math.cos(a) * (rr + 2.2), Math.sin(a) * (rr + 2.2), 0, 0.08, len * 0.7, 2.6, { rz: a, noAO: true, cast: false });
      fb.box(M.metal, Math.cos(a + TAU / 16) * r, Math.sin(a + TAU / 16) * r, 0, t * 1.5, t * 1.5, depth * 1.35, { rz: a, r: 0.18, noAO: true, cast: false });
    }
    const g = new THREE.Group(); fb.build(g); return g;
  };
  const protos = [octa(15.5, 0.75, 0.8, M.white, G.a, false), octa(15.5, 0.75, 0.8, M.trim, G.b, true), octa(15.5, 0.75, 0.8, M.white, G.c, false)];
  const frames = [];
  for (let i = 0; i < 16; i++) {
    const g = protos[i % 3].clone(); g.position.set(0, 5, -9 - i * 7); ctx.group.add(g); frames.push(g);
  }
  ctx.anim.push(st => { frames.forEach((g, i) => { g.rotation.z = (i % 2 ? 1 : -1) * (0.04 * Math.sin(st.t * 0.5 + i * 0.6) + (i % 3 === 1 ? st.t * 0.03 : 0)); const k = 1 + st.beat * (i % 4 === st.barBeat ? 0.035 : 0); g.scale.set(k, k, 1); }); });
  const outer = [octa(22, 0.45, 0.4, M.dark, G.b, false), octa(22, 0.45, 0.4, M.dark, G.a, false)];
  const outs = [];
  for (let i = 0; i < 9; i++) { const g = outer[i % 2].clone(); g.position.set(0, 5, -16 - i * 13); ctx.group.add(g); outs.push(g); }
  ctx.anim.push(st => outs.forEach((g, i) => { g.rotation.z = st.t * (i % 2 ? 0.07 : -0.05) + i * 0.3; }));
  // 流れるデータの箱
  const n = 150, R = rng(9);
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.28, 1.5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n);
  const data = [];
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, r = 16.5 + R() * 9;
    data.push({ x: Math.cos(a) * r, y: 5 + Math.sin(a) * r, z: R() * 130, v: 6 + R() * 16 });
    inst.setColorAt(i, C(['#48f7ff', '#c58bff', '#ff8bd8', '#ffffff'][i % 4]).multiplyScalar(1.9));
  }
  const m4 = new THREE.Matrix4();
  inst.frustumCulled = false; ctx.group.add(inst);
  ctx.anim.push(st => { for (let i = 0; i < n; i++) { const d = data[i]; const z = ((d.z + st.t * d.v) % 130) - 120; m4.makeTranslation(d.x, d.y, z); inst.setMatrixAt(i, m4); } inst.instanceMatrix.needsUpdate = true; });
  // 浮かぶ立方体
  for (let i = 0; i < 10; i++) {
    const s = i % 2 ? 1 : -1;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), new THREE.MeshStandardMaterial({ color: '#9fd8ff', transparent: true, opacity: 0.3, metalness: 0.8, roughness: 0.1, depthWrite: false })));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.34, 1.34, 1.34)), new THREE.LineBasicMaterial({ color: C(s > 0 ? '#48f7ff' : '#ff8bd8').multiplyScalar(2.5) })));
    const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), new THREE.MeshBasicMaterial({ color: C('#ffffff').multiplyScalar(1.8) })); g.add(inner);
    ctx.group.add(g);
    ctx.anim.push(st => { g.position.set(s * (11.6 + (i % 3) * 0.9), 1.2 + (i % 5) * 2.6 + Math.sin(st.t + i) * 0.4, -12 - i * 4.4); g.rotation.set(st.t * 0.5 + i, st.t * 0.7, 0); inner.scale.setScalar(1 + st.beat * 0.5); });
  }
  ctx.point('#48f7ff', 80, [-9, 9, -28]); ctx.point('#c06bff', 80, [9, 2, -28]);
}

// ---------- 04 COLOR RIOT ----------
function riot(ctx) {
  const M = baseMats(ctx, { white: '#f4efff', dark: '#4a2a80', metal: '#d8d4f4', trim: '#d8589c' });
  const G = mats(ctx, [['a', '#ffb02f', 2.3], ['b', '#ff3fd0', 2.5], ['c', '#36e6ff', 2.3], ['soft', '#fff0d0', 1.35]]);
  ctx.sky(makeSky('#43208c', '#b0479c', '#ffc070', '#ffb02f', '#36e6ff'));
  ctx.fog('#b068b8', 46, 180);
  ctx.lights('#ffe8d0', '#6a38a0', 1.15, '#fff0dc', 1.8, [-12, 24, 14]);
  tiledFloor(ctx, { w: 34, d: 30, z: -6, kind: 'tile', base: '#6e4c98', alt: '#80559c', line: '#ffb02f', repeat: 6 });
  const b = new Bld();
  playerDeck(ctx, b, M, G);
  b.box(M.white, 0, -0.1, -21.3, 34, 0.35, 0.7, { r: 0.12 });
  b.box(G.a, 0, 0.0, -20.93, 33.6, 0.09, 0.04, { cast: false });
  b.box(M.dark, 0, -1.7, -21.3, 34, 2.9, 0.5);
  for (let i = -8; i <= 8; i++) b.box([G.a, G.b, G.c][(i + 9) % 3], i * 1.95, -0.75, -21.0, 1.3, 0.5, 0.05, { r: 0.02, cast: false });
  // 客席のくぼみ
  b.box(M.dark, 0, -2.6, -31, 60, 0.3, 20, { noAO: true });
  for (let row = 0; row < 10; row++) b.box(M.dark, 0, -1.9 + row * 0.27 - 0.1, -23.4 - row * 1.55, 36, 0.18, 1.45, { noAO: true, cast: false });
  // 左右の客席と大きなアーチ
  for (const s of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      b.box(M.white, s * (20 + row * 1.9), -0.55 + row * 1.25, -11.5, 1.9, 0.3, 25, { r: 0.08, noAO: true });
      b.box(M.dark, s * (20.2 + row * 1.9), -1.25 + row * 1.25, -11.5, 1.6, 1.1, 25, { noAO: true });
      b.box([G.a, G.b, G.c][row % 3], s * (19.02 + row * 1.9), -0.55 + row * 1.25, -11.5, 0.05, 0.1, 25, { cast: false, noAO: true });
    }
    // 斜めの大型パネル
    b.box(M.white, s * 27.5, 12.5, -33, 9.6, 8.4, 0.5, { ry: -s * 0.55, r: 0.25, noAO: true, cast: false });
    for (let i = 0; i < 7; i++) b.box([G.a, G.b, G.c][i % 3], s * 27.3, 9.2 + i * 1.1, -32.6, 7.6 - (i % 3) * 1.6, 0.42, 0.1, { ry: -s * 0.55, r: 0.04, cast: false, noAO: true });
    for (const h of [9, 17]) b.cyl(M.metal, s * 27.5, h - 8, -33.6, 0.3, 0.3, h, 8, { noAO: true, cast: false });
  }
  const arc = (r, t, m, z) => { const g = new THREE.TorusGeometry(r, t, 8, 90, Math.PI); b.add(g, m, 0, -2, z, 0, 0, 0, { cast: false, noAO: true }); g.dispose(); };
  arc(25.5, 0.7, M.white, -42.5); arc(24.4, 0.16, G.b, -42.3); arc(27.4, 0.22, G.a, -43); arc(29.5, 0.5, M.trim, -43.5); arc(31.2, 0.14, G.c, -43.2);
  for (let i = 1; i < 16; i++) { const a = i / 16 * Math.PI; b.add(new THREE.OctahedronGeometry(0.55), [G.a, G.b, G.c][i % 3], Math.cos(a) * 29.5, -2 + Math.sin(a) * 29.5, -42.8, 0, 0, a, { cast: false, noAO: true }); }
  // 画面の枠
  b.box(M.dark, 0, 7.2, -41.4, 40, 17.6, 0.8, { r: 0.3, noAO: true });
  b.box(M.white, 0, 15.75, -40.9, 40.6, 0.7, 0.8, { r: 0.25, noAO: true });
  b.box(M.white, 0, -1.4, -40.9, 40.6, 0.7, 0.8, { r: 0.25, noAO: true });
  for (const s of [-1, 1]) {
    b.box(M.white, s * 20.3, 7.2, -40.9, 0.7, 17.8, 0.8, { r: 0.25, noAO: true });
    for (let y = 0; y < 15; y += 1.2) b.box([G.a, G.b, G.c][Math.floor(y) % 3], s * 19.2, y, -40.9, 0.9, 0.55, 0.1, { r: 0.04, cast: false, noAO: true });
    // スピーカーの山
    for (let i = 0; i < 4; i++) {
      const y = 1.15 + i * 2.3, x = s * (15.6 - i * 0.0);
      b.box(M.dark, x, y, -19, 2.7, 2.2, 1.8, { r: 0.18 });
      b.box(M.white, x, y, -18.05, 2.45, 1.95, 0.08, { r: 0.05 });
      for (const dx of [-0.6, 0.6]) {
        b.cyl(M.dark, x + dx, y, -17.98, 0.55, 0.55, 0.12, 24, { rx: Math.PI / 2 });
        b.add(new THREE.TorusGeometry(0.55, 0.05, 8, 32), i % 2 ? G.b : G.c, x + dx, y, -17.9, 0, 0, 0, { cast: false });
      }
    }
    contact(ctx, s * 15.6, -19, 2.2, 1.8, 0.7);
    // 塔型の照明
    for (const z of [-4, -12]) {
      const x = s * 16.4;
      for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) b.cyl(M.metal, x + dx, 5.5, z + dz, 0.07, 0.07, 11, 8);
      for (let y = 0.5; y < 11; y += 1.1) { b.box(M.metal, x, y, z + 0.35, 0.9, 0.06, 0.06, { rz: 0.6 }); b.box(M.metal, x - 0.35, y + 0.5, z, 0.06, 0.06, 0.9, { rx: 0.6 }); }
      b.box(M.white, x, 11.3, z, 1.5, 0.6, 1.5, { r: 0.15 });
      b.box(G.soft, x - s * 0.77, 11.3, z, 0.05, 0.35, 1.1, { cast: false });
      contact(ctx, x, z, 1.1, 1.1, 0.6);
    }
  }
  // 上の骨組み
  for (const z of [-10, -22, -34]) {
    b.box(M.metal, 0, 13.4, z, 36, 0.18, 0.18, {}); b.box(M.metal, 0, 14.4, z, 36, 0.18, 0.18, {});
    for (let x = -18; x < 18; x += 1.6) b.box(M.metal, x + 0.8, 13.9, z, 0.09, 1.85, 0.09, { rz: (Math.round(x / 1.6) % 2 ? 0.9 : -0.9) });
  }
  b.build(ctx.group);
  const sm = screenMat('#ffb02f', '#ff3fd0', '#5a2ab8', 1);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(36, 16), sm); scr.position.set(0, 7.2, -40.9); ctx.group.add(scr); ctx.screens.push(sm);
  // 動く照明
  const bm = [beamMat('#ffb02f', 0.24), beamMat('#ff3fd0', 0.24), beamMat('#36e6ff', 0.24)];
  const headGeo = new THREE.CylinderGeometry(0.3, 0.42, 0.7, 16), headMat = new THREE.MeshStandardMaterial({ color: '#e8e4ff', metalness: 0.7, roughness: 0.25 });
  const lensMats = ['#ffd080', '#ff80e0', '#90f0ff'].map(c => new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(2.6) }));
  for (let i = 0; i < 18; i++) {
    const row = Math.floor(i / 6), k = i % 6;
    const g = new THREE.Group(); g.position.set(-13.5 + k * 5.4, 13.0, -10 - row * 12);
    g.add(new THREE.Mesh(headGeo, headMat));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.33, 18), lensMats[(i + row) % 3]); lens.rotation.x = Math.PI / 2; lens.position.y = -0.36; g.add(lens);
    const c = cone(bm[(i + row) % 3], row === 0 ? 9 : 17, row === 0 ? 1.4 : 2.6, 16); c.position.y = -0.3; g.add(c);
    ctx.group.add(g);
    ctx.anim.push(st => { const sp = 0.9 + st.fever; g.rotation.z = Math.sin(st.t * sp + k * 1.1 + row) * 0.5; g.rotation.x = Math.sin(st.t * sp * 0.7 + k * 0.6 + row * 2) * 0.35 - (row === 2 ? 0.2 : 0); });
  }
  const fanMat = [beamMat('#ffb02f', 0.3), beamMat('#ff3fd0', 0.3), beamMat('#36e6ff', 0.3)];
  for (let i = 0; i < 10; i++) {
    const c = cone(fanMat[i % 3], 34, 2.2, 14); const x = -22.5 + i * 5;
    c.position.set(x, -2, -44); ctx.group.add(c);
    ctx.anim.push(st => { c.rotation.z = Math.PI + (i - 4.5) * 0.11 + Math.sin(st.t * 0.9 + i * 0.8) * 0.22; });
  }
  // 観客と光る棒
  const R = rng(44), n = 480;
  const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.34, 0.7, 3, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }), n);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.27, 10, 8), bodies.material, n);
  const sticks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n);
  const crowd = [];
  for (let i = 0; i < n; i++) {
    let x, y, z;
    if (i < 260) { const row = Math.floor(i / 26); x = (i % 26) * 1.35 - 17 + (R() - 0.5) * 0.6; z = -23.4 - row * 1.55 - R() * 0.4; y = -1.05 + row * 0.27; }
    else { const k = i - 260, s = k % 2 ? 1 : -1, row = Math.floor(k / 2) % 5, col = Math.floor(k / 10); x = s * (20 + row * 1.9 + (R() - 0.5) * 0.4); z = 0 - col * 1.0 - R() * 0.3; y = 0.3 + row * 1.25; }
    crowd.push({ x, y, z, p: R() * TAU, h: R() * 0.3 });
    const col = C(['#6a48b8', '#b84a98', '#4a6ab8', '#8a54c0'][i % 4]);
    bodies.setColorAt(i, col); heads.setColorAt(i, col);
    sticks.setColorAt(i, C(['#ffb02f', '#ff3fd0', '#36e6ff', '#c58bff'][Math.floor(R() * 4)]).multiplyScalar(2.3));
  }
  const m4 = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  for (const o of [bodies, heads, sticks]) { o.frustumCulled = false; ctx.group.add(o); }
  ctx.anim.push(st => {
    for (let i = 0; i < n; i++) {
      const c = crowd[i];
      const jump = Math.abs(Math.sin(st.beatPos * Math.PI + (i % 7) * 0.06)) * (0.12 + st.intensity * 0.3);
      const y = c.y + c.h + jump;
      m4.makeTranslation(c.x, y, c.z); bodies.setMatrixAt(i, m4);
      m4.makeTranslation(c.x, y + 0.82, c.z); heads.setMatrixAt(i, m4);
      const sw = Math.sin(st.beatPos * Math.PI + c.p * 0.25 + c.x * 0.2) * 0.6;
      e.set(0, 0, sw); q.setFromEuler(e); v.set(c.x + 0.4 - Math.sin(sw) * 0.55, y + 0.85 + Math.cos(sw) * 0.55, c.z); m4.compose(v, q, one); sticks.setMatrixAt(i, m4);
    }
    bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = sticks.instanceMatrix.needsUpdate = true;
  });
  ctx.point('#ff3fd0', 80, [-13, 7, -16]); ctx.point('#ffb02f', 80, [13, 7, -16]);
}

// ---------- 05 PULSE CORE ----------
function core(ctx) {
  const M = baseMats(ctx, { white: '#f0ecff', dark: '#392478', metal: '#d0c8ff', trim: '#9a58d8' });
  const G = mats(ctx, [['a', '#c45cff', 2.8], ['b', '#2ff3ff', 2.4], ['c', '#ff4f9a', 2.4], ['soft', '#f0dcff', 1.3]]);
  ctx.sky(makeSky('#210f6a', '#6a2fc0', '#ff9ae0', '#2ff3ff', '#ff4f9a'));
  ctx.fog('#8a4ac8', 60, 240);
  ctx.lights('#f0dcff', '#402a98', 1.2, '#ffd8f8', 1.8, [0, 18, -30]);
  const ring = new THREE.CircleGeometry(24, 72);
  tiledFloor(ctx, { w: 48, d: 48, z: -6, kind: 'hex', base: '#5c3ea0', alt: '#4e3290', line: '#c45cff', repeat: 7, mesh: ring });
  const b = new Bld();
  playerDeck(ctx, b, M, G);
  for (const [r, m, t] of [[8, G.b, 0.06], [15, G.a, 0.08], [23.6, G.c, 0.14]]) b.add(new THREE.TorusGeometry(r, t, 6, 140), m, 0, 0.02, -6, Math.PI / 2, 0, 0, { cast: false, noAO: true });
  b.add(new THREE.TorusGeometry(24.4, 0.55, 8, 90), M.white, 0, -0.25, -6, Math.PI / 2, 0, 0, { noAO: true });
  b.cyl(M.dark, 0, -2.4, -6, 24, 17, 4.6, 64, { noAO: true });
  b.add(new THREE.TorusGeometry(20.4, 0.2, 6, 100), G.a, 0, -2.6, -6, Math.PI / 2, 0, 0, { cast: false, noAO: true });
  // 塔
  for (let i = 0; i < 10; i++) {
    const a = -2.2 + i * 0.49; // コアのまわり
    const x = Math.sin(a) * 27, z = -34 - Math.cos(a) * 15;
    const h = 13 + (i % 3) * 4;
    b.cyl(M.dark, x, h / 2 - 6, z, 0.9, 1.7, h + 8, 6, { noAO: true });
    b.cyl(M.white, x, h - 1.6, z, 1.35, 0.9, 1.2, 6, { noAO: true });
    b.add(new THREE.OctahedronGeometry(0.9), [G.a, G.b, G.c][i % 3], x, h + 0.8, z, 0, a, 0, { cast: false, noAO: true });
    b.box([G.a, G.b, G.c][i % 3], x, h / 2 - 2, z + 1.35, 0.14, h - 2, 0.14, { cast: false, noAO: true });
    for (let y = 2; y < h - 3; y += 3.4) b.add(new THREE.TorusGeometry(1.55, 0.09, 6, 6), M.metal, x, y, z, Math.PI / 2, 0, 0, { noAO: true, cast: false });
  }
  // 手前の結晶
  const R = rng(55);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const x = s * (13 + R() * 6), z = -5 - i * 3.1 - R() * 2, h = 1.2 + R() * 3.2;
    b.cyl(M.trim, x, h / 2, z, 0.04, 0.34 + R() * 0.25, h, 6, { rz: (R() - 0.5) * 0.3 });
    b.cyl(M.white, x, 0.18, z, 0.7, 0.85, 0.36, 6, {});
    b.add(new THREE.OctahedronGeometry(0.2), i % 2 ? G.b : G.c, x, h + 0.35, z, 0, R() * 3, 0, { cast: false });
    contact(ctx, x, z, 1.1, 1.1, 0.6);
  }
  b.build(ctx.group);
  // エネルギーコア
  const cu = { uTime: { value: 0 }, uBeat: { value: 0 }, uFever: { value: 0 } };
  const coreMat = new THREE.ShaderMaterial({
    uniforms: cu, fog: false,
    vertexShader: 'uniform float uTime, uBeat; varying vec3 vN, vV, vP; void main(){ vP = position; vec3 p = position * (1.0 + 0.03*sin(position.y*2.1 + uTime*3.0) + uBeat*0.045); vec4 mv = modelViewMatrix*vec4(p,1.0); vN = normalMatrix*normal; vV = -mv.xyz; gl_Position = projectionMatrix*mv; }',
    fragmentShader: `uniform float uTime, uBeat, uFever; varying vec3 vN, vV, vP;
      void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); vec3 p = vP*0.55;
        float n = sin(p.x*2.0 + uTime*1.3 + sin(p.y*1.7 - uTime)*2.0) * sin(p.y*2.3 - uTime*0.9 + sin(p.z*1.9 + uTime*0.7)*2.0) * sin(p.z*1.6 + uTime*1.1);
        float veins = smoothstep(0.16, 0.0, abs(n)) ;
        vec3 c = mix(vec3(0.42,0.12,0.9), vec3(1.0,0.25,0.75), smoothstep(-0.6,0.6,n));
        c += vec3(0.35,0.95,1.0) * veins * (0.9 + uBeat*0.8);
        c += vec3(0.7,0.85,1.0) * pow(clamp(f,0.0,1.0), 2.2) * (1.0 + uBeat + uFever);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(6.2, 6), coreMat); orb.position.set(0, 15, -52); ctx.group.add(orb);
  const cageMat = new THREE.MeshBasicMaterial({ color: C('#ffffff').multiplyScalar(1.3), wireframe: true, transparent: true, opacity: 0.22 });
  const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(7.4, 1), cageMat); cage.position.copy(orb.position); ctx.group.add(cage);
  const gyros = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(); g.position.copy(orb.position);
    const r = 9 + i * 2.4;
    g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.28 - i * 0.04, 10, 100), new THREE.MeshStandardMaterial({ color: '#f4f0ff', metalness: 0.85, roughness: 0.18 })));
    g.add(new THREE.Mesh(new THREE.TorusGeometry(r - 0.36, 0.08, 6, 100), new THREE.MeshBasicMaterial({ color: C(['#2ff3ff', '#ff4f9a', '#c45cff'][i]).multiplyScalar(2.6) })));
    for (let k = 0; k < 6; k++) { const n1 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.7), g.children[0].material); n1.position.set(Math.cos(k * TAU / 6) * r, Math.sin(k * TAU / 6) * r, 0); n1.rotation.z = k * TAU / 6; g.add(n1); }
    ctx.group.add(g); gyros.push(g);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 120, 20, 1, true), beamMat('#d890ff', 0.55));
  beam.geometry.translate(0, 0, 0); beam.position.set(0, 15, -52.5); ctx.group.add(beam);
  beam.material.fragmentShader = 'uniform vec3 uColor; uniform float uK; varying float vY; varying vec3 vN, vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); float a = f*f*uK; gl_FragColor = vec4(uColor*a, a); }';
  ctx.anim.push(st => {
    cu.uTime.value = st.t; cu.uBeat.value = st.beat; cu.uFever.value = st.fever;
    cage.rotation.set(st.t * 0.11, st.t * 0.17, 0);
    gyros.forEach((g, i) => { g.rotation.set(st.t * (0.19 + i * 0.07) + i, st.t * (0.13 - i * 0.09) + i * 1.3, st.t * 0.05); });
  });
  // コアへ流れる電光
  const arcMat = new THREE.LineBasicMaterial({ color: C('#bdf6ff').multiplyScalar(2.6), transparent: true, opacity: 0.8 });
  const arcs = [];
  for (let i = 0; i < 6; i++) {
    const a = -2.2 + [0, 1, 3, 6, 8, 9][i] * 0.49;
    const geo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 24 }, () => new THREE.Vector3()));
    const l = new THREE.Line(geo, arcMat); l.frustumCulled = false; ctx.group.add(l);
    arcs.push({ l, x: Math.sin(a) * 27, y: 13 + ([0, 1, 3, 6, 8, 9][i] % 3) * 4 + 0.8, z: -34 - Math.cos(a) * 15 });
  }
  let last = -1;
  ctx.anim.push(st => {
    const step = Math.floor(st.t * 14); if (step === last) return; last = step;
    const R2 = rng(step + 5);
    for (const a of arcs) {
      const p = a.l.geometry.attributes.position;
      for (let k = 0; k < 24; k++) { const f = k / 23, j = Math.sin(f * Math.PI) * 1.3; p.setXYZ(k, a.x + (0 - a.x) * f + (R2() - 0.5) * j, a.y + (15 - a.y) * f + (R2() - 0.5) * j, a.z + (-52 - a.z) * f + (R2() - 0.5) * j); }
      p.needsUpdate = true;
      a.l.visible = R2() < 0.35 + st.intensity * 0.5;
    }
  });
  // 浮島
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group(), s = i % 2 ? 1 : -1;
    const rock = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.2, 6), new THREE.MeshStandardMaterial({ color: '#8a68d0', metalness: 0.5, roughness: 0.3, flatShading: true })); rock.rotation.x = Math.PI; rock.position.y = -1.6; g.add(rock);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.8, 0.35, 6), new THREE.MeshStandardMaterial({ color: '#f4f0ff', metalness: 0.3, roughness: 0.3 })); g.add(top);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), new THREE.MeshBasicMaterial({ color: C(['#2ff3ff', '#ff4f9a', '#c45cff'][i % 3]).multiplyScalar(2.4) })); gem.position.y = 1.4; g.add(gem);
    ctx.group.add(g);
    ctx.anim.push(st => { g.position.set(s * (18 + (i >> 1) * 6.5), 4 + (i % 3) * 3.6 + Math.sin(st.t * 0.7 + i) * 0.8, -22 - (i >> 1) * 9); gem.rotation.y = st.t + i; gem.scale.setScalar(1 + st.beat * 0.25); });
  }
  ctx.point('#c45cff', 220, [0, 13, -40]); ctx.point('#2ff3ff', 60, [-14, 4, -14]);
}

const BUILD = [arena, city, tunnel, riot, core];

// ステージを組み立てる。quality に応じて反射と影を切り替える。
export function buildStage(index, scene, q) {
  const group = new THREE.Group();
  const ctx = {
    group, q, pulse: [], anim: [], screens: [], mirrors: [], plane1: new THREE.PlaneGeometry(1, 1),
    skyU: null, fogColor: null,
    sky(s) { group.add(s.mesh); ctx.skyU = s.u; },
    fog(color, near, far) { scene.fog = new THREE.Fog(color, near, far); },
    lights(sky, ground, hk, sunColor, sunK, sunPos) {
      const hemi = new THREE.HemisphereLight(sky, ground, hk); group.add(hemi); ctx.hemi = hemi; ctx.hemiBase = C(sky); ctx.hemiK = hk;
      const sun = new THREE.DirectionalLight(sunColor, sunK); sun.position.set(...sunPos); sun.target.position.set(0, 0, -14);
      if (q.shadow) {
        sun.castShadow = true; sun.shadow.mapSize.set(q.shadow, q.shadow);
        const c = sun.shadow.camera; c.left = -24; c.right = 24; c.top = 26; c.bottom = -26; c.near = 1; c.far = 90;
        sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
      }
      group.add(sun, sun.target); ctx.sun = sun;
    },
    point(color, power, pos) { const l = new THREE.PointLight(color, power, 42, 1.8); l.position.set(...pos); group.add(l); ctx.pulse.push({ light: l, base: power }); },
  };
  BUILD[index](ctx);
  scene.add(group);
  const feverA = C('#ff3fd0'), tmp = C('#ffffff');
  return {
    index, info: STAGES[index], group, ctx,
    update(st) {
      for (const p of ctx.pulse) {
        if (p.light) { p.light.intensity = p.base * (0.6 + 0.55 * st.beat + st.fever * 0.7); continue; }
        const lvl = p.band === 'a' ? st.beat : p.band === 'b' ? st.low : p.band === 'c' ? st.mid : p.band === 'soft' ? st.high * 0.4 : st.beat;
        if (p.key === 'color') p.mat.color.copy(p.base).multiplyScalar(0.72 + p.amp * lvl * (0.6 + st.intensity) + st.fever * 0.35);
        else p.mat[p.key] = p.base + p.amp * lvl * st.intensity + st.fever * 0.8;
      }
      if (ctx.skyU) { ctx.skyU.uTime.value = st.t; ctx.skyU.uPulse.value = st.beat * st.intensity; ctx.skyU.uFever.value = st.fever; }
      if (ctx.hemi) { ctx.hemi.color.copy(ctx.hemiBase).lerp(tmp.copy(feverA), st.fever * (0.4 + 0.25 * st.beat)); ctx.hemi.intensity = ctx.hemiK * (0.94 + 0.12 * st.beat * st.intensity); }
      for (const m of ctx.screens) { const u = m.uniforms; u.uTime.value = st.t; u.uBeat.value = st.beat; u.uLow.value = st.low; u.uMid.value = st.mid; u.uHigh.value = st.high; u.uFever.value = st.fever; }
      for (const f of ctx.anim) f(st);
    },
    dispose() {
      scene.remove(group);
      ctx.mirrors.forEach(m => m.dispose());
      group.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
      disposeTree(group);
      ctx.plane1.dispose();
      if (ctx.sun && ctx.sun.shadow.map) ctx.sun.shadow.map.dispose();
    },
  };
}
