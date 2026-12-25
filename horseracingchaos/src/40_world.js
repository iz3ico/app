/* ===== 競馬場：芝とダートの周回路、柵、スタンド、パドック、厩舎、表彰台、大型画面、放送塔、遠景 ===== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COURSES, STRAIGHT, FINISH_S, lapLength, trackPoint } from './20_track.js';
import { GATE_COLORS, css, inkOn } from './10_data.js';

const V3 = THREE.Vector3;
let seed = 7; const R = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
const rr = (a, b) => a + R() * (b - a);

export const PADDOCK = new V3(-48, 0, 152);
export const PODIUM = new V3(36, 0, 6);
export const STAND_Z = COURSES.turf.R + COURSES.turf.W + 7;

const lam = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
const box = (w, h, d, mat, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
function colored(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
}

export function signTexture(text, { w = 512, h = 128, bg = '#1d3b2a', fg = '#fff', font = 'bold 72px system-ui,sans-serif', border } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  if (border) { x.strokeStyle = border; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8); }
  x.fillStyle = fg; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 4, w - 20);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function sign(text, w, h, opt, x, y, z, parent, ry = 0) {
  const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTexture(text, opt), side: THREE.FrontSide }), x, y, z, parent);
  m.rotation.y = ry; return m;
}

/* 周回の帯。色は区間ごとの縞＋まだら */
function ringGeometry(course, d0, d1, stepS = 3, stepD = 8) {
  const L = lapLength(course), n = Math.round(L / stepS), pos = [], idx = [], info = [], tp = {};
  for (let i = 0; i <= n; i++) for (let j = 0; j <= stepD; j++) {
    const s = i / n * L, d = d0 + (d1 - d0) * j / stepD;
    trackPoint(course, i === n ? 0 : s, d, tp);
    pos.push(tp.x, 0, tp.z); info.push(Math.floor(i / 5) % 2, R(), j / stepD);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < stepD; j++) { const a = i * (stepD + 1) + j, b = a + stepD + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { idx.reverse(); g.setIndex(idx); g.computeVertexNormals(); }
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
  g.userData.info = info; return g;
}
function paintRing(g, a, b, edge) {
  const info = g.userData.info, col = g.attributes.color, ca = new THREE.Color(a), cb = new THREE.Color(b), ce = new THREE.Color(edge ?? a), c = new THREE.Color();
  for (let i = 0; i < col.count; i++) {
    c.copy(info[i * 3] ? ca : cb);
    const t = info[i * 3 + 2]; if (t === 0 || t === 1) c.lerp(ce, .5);
    c.multiplyScalar(.93 + info[i * 3 + 1] * .13);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
}
function paintNoise(g, colors) {
  const p = g.attributes.position, col = new Float32Array(p.count * 3), cs = colors.map(c => new THREE.Color(c)), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const n = Math.sin(x * .061 + Math.sin(z * .043) * 2) * Math.sin(z * .074 + 1.7) * .5 + .5, m = Math.sin(x * .19 + z * .11) * Math.sin(z * .23 - x * .07) * .5 + .5;
    c.copy(cs[0]).lerp(cs[1], n).lerp(cs[2], m * .5).multiplyScalar(.95 + R() * .09);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

const PAL = {
  day: { turfA: 0x74b843, turfB: 0x61a636, turfE: 0xa8c95a, dirtA: 0xc59a66, dirtB: 0xbb8f5c, ground: [0x6cae3f, 0x8cc24c, 0x4f9136], sand: 0xd8c39a, leaf: [0x3f8a3c, 0x5ea53f, 0x2f7445], hill: 0x6f9f72 },
  snow: { turfA: 0xf2f6fb, turfB: 0xe2ebf5, turfE: 0xc4d4e6, dirtA: 0xd9d2cc, dirtB: 0xcfc7c0, ground: [0xeef3f9, 0xffffff, 0xdbe6f2], sand: 0xe6e4e2, leaf: [0x8fb0a8, 0xdfeaf0, 0x6f948c], hill: 0xc9d8e6 },
};

export class World {
  constructor(scene) {
    this.scene = scene;
    const g = this.root = new THREE.Group(); scene.add(g);
    this.time = 0; this.cheer = 0;
    this.u = { time: { value: 0 }, cheer: { value: 0 }, night: { value: 0 } };
    this.buildSky(g); this.buildGround(g); this.buildTrack(g); this.buildRails(g); this.buildMarkers(g);
    this.buildStand(g); this.buildScreen(g); this.buildTower(g); this.buildPaddock(g); this.buildBacklot(g);
    this.buildInfield(g); this.buildScenery(g); this.buildGate(g); this.buildLights(); this.buildNight(g); this.buildParticles(g);
    g.traverse(o => { if (o.isMesh && o.material.isMeshLambertMaterial) o.receiveShadow = true; });
  }

  buildSky(g) {
    this.skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new V3(.4, .6, .5).normalize() } };
    const m = new THREE.ShaderMaterial({ uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position.z = gl_Position.w; }',
      fragmentShader: `uniform vec3 top, bot, sunC, sunD; varying vec3 v;
        void main(){ vec3 d = normalize(v); vec3 c = mix(bot, top, pow(clamp(d.y*1.6, 0., 1.), .7));
          float s = max(dot(d, sunD), 0.); c += sunC * (pow(s, 900.) * 1.5 + pow(s, 24.) * .18);
          gl_FragColor = vec4(c, 1.); #include <colorspace_fragment>
        }`.replace('; #include', ';\n#include') });
    this.sky = mesh(new THREE.SphereGeometry(900, 24, 12), m, 0, 0, 0, g); this.sky.frustumCulled = false; this.sky.renderOrder = -1;
    const puffs = [];
    for (let c = 0; c < 22; c++) {
      const a = c / 22 * 6.283 + rr(-.1, .1), r = rr(470, 620), cx = Math.cos(a) * r, cz = Math.sin(a) * r, cy = rr(90, 190), s = rr(9, 20);
      for (let k = 0; k < 6; k++) puffs.push(new THREE.IcosahedronGeometry(s * rr(.5, 1), 2).scale(1.3, .7, 1).translate(cx + (k - 2.5) * s * .8, cy + rr(-.15, .3) * s, cz + rr(-.5, .5) * s));
    }
    this.cloudMat = lam(0xffffff, { emissive: 0x8a9ab0, fog: false });
    this.clouds = mesh(mergeGeometries(puffs), this.cloudMat, 0, 0, 0, g);
    const st = [];
    for (let i = 0; i < 700; i++) { const a = R() * 6.283, e = Math.asin(rr(.08, 1)); st.push(Math.cos(a) * Math.cos(e) * 800, Math.sin(e) * 800, Math.sin(a) * Math.cos(e) * 800); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(st, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.8, sizeAttenuation: false, fog: false })); g.add(this.stars);
  }

  buildGround(g) {
    const geo = new THREE.PlaneGeometry(1100, 1100, 220, 220).rotateX(-Math.PI / 2);
    this.groundGeo = geo; paintNoise(geo, PAL.day.ground);
    this.ground = mesh(geo, lam(0xffffff, { vertexColors: true }), 0, -.06, 0, g);
  }

  buildTrack(g) {
    const m = lam(0xffffff, { vertexColors: true });
    const t = COURSES.turf, d = COURSES.dirt;
    this.turfGeo = ringGeometry(t.R, 0, t.W); this.dirtGeo = ringGeometry(d.R, 0, d.W);
    mesh(this.turfGeo, m, 0, .0, 0, g); mesh(this.dirtGeo, m, 0, .01, 0, g);
    /* ゴール線（市松）を芝とダートに */
    const c = document.createElement('canvas'); c.width = 16; c.height = 160; const x = c.getContext('2d');
    for (let j = 0; j < 20; j++) for (let i = 0; i < 2; i++) { x.fillStyle = (i + j) % 2 ? '#fff' : '#222'; x.fillRect(i * 8, j * 8, 8, 8); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter;
    const fx = -STRAIGHT / 2 + FINISH_S;
    for (const co of [t, d]) { const l = mesh(new THREE.PlaneGeometry(1.2, co.W).rotateX(-Math.PI / 2), lam(0xffffff, { map: tex }), fx, .04, co.R + co.W / 2, g); l.receiveShadow = true; }
    /* ゴール板 */
    const red = lam(0xd9303c), white = lam(0xffffff);
    for (const z of [t.R - .9, t.R + t.W + .9]) {
      mesh(new THREE.CylinderGeometry(.22, .28, 7, 10), white, fx, 3.5, z, g);
      for (let k = 0; k < 4; k++) mesh(new THREE.CylinderGeometry(.3, .3, .55, 10), red, fx, 1 + k * 1.6, z, g);
    }
    box(.4, 1.5, t.W + 2.2, lam(0x20242c), fx, 7.4, t.R + t.W / 2, g);
    const o = { bg: '#20242c', fg: '#ffe27a', font: 'bold 96px system-ui,sans-serif' };
    sign('G O A L', 12, 1.3, o, fx - .22, 7.4, t.R + t.W / 2, g, -Math.PI / 2);
    sign('G O A L', 12, 1.3, o, fx + .22, 7.4, t.R + t.W / 2, g, Math.PI / 2);
  }

  buildRails(g) {
    const white = lam(0xf6f7f4), tp = {};
    const posts = [], lines = [[COURSES.turf.R, -.35], [COURSES.turf.R, COURSES.turf.W + .35], [COURSES.dirt.R, -.35], [COURSES.dirt.R, COURSES.dirt.W + .35]];
    for (const [course, d] of lines) {
      const L = lapLength(course), pts = [];
      for (let s = 0; s < L; s += 4) { trackPoint(course, s, d, tp); pts.push(new V3(tp.x, .85, tp.z)); }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      mesh(new THREE.TubeGeometry(curve, pts.length * 2, .07, 5, true), white, 0, 0, 0, g);
      for (let s = 0; s < L; s += 3.2) { trackPoint(course, s, d, tp); posts.push([tp.x, tp.z]); }
    }
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(.055, .065, .85, 6).translate(0, .425, 0), white, posts.length), m4 = new THREE.Matrix4();
    posts.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(p[0], 0, p[1])));
    g.add(im);
  }

  buildMarkers(g) {
    const tp = {}, T = COURSES.turf, D = COURSES.dirt, pole = lam(0x3a3f48);
    const put = (course, s, d, text, bg, fg) => {
      trackPoint(course.R, s, d, tp);
      const grp = new THREE.Group(); grp.position.set(tp.x, 0, tp.z); grp.rotation.y = Math.atan2(-tp.fx, -tp.fz); g.add(grp);
      mesh(new THREE.CylinderGeometry(.09, .09, 2.6, 8), pole, 0, 1.3, 0, grp);
      const opt = { w: 256, h: 160, bg, fg, font: 'bold 84px system-ui,sans-serif', border: fg };
      sign(text, 2, 1.25, opt, 0, 3.1, .02, grp); sign(text, 2, 1.25, opt, 0, 3.1, -.02, grp, Math.PI);
    };
    for (const course of [T, D]) {
      const L = lapLength(course.R), arc = Math.PI * course.R;
      for (let m = 200; m < L; m += 200) put(course, (FINISH_S - m + L) % L, -1.5, String(m), '#ffffff', '#1d3b2a');
      [[STRAIGHT + 4, '1C'], [STRAIGHT + arc / 2, '2C'], [2 * STRAIGHT + arc + 4, '3C'], [2 * STRAIGHT + 1.5 * arc, '4C']].forEach(([s, t]) => put(course, s, -2.4, t, '#e8a514', '#1b1d22'));
    }
  }

  buildStand(g) {
    const concrete = lam(0xd9d6cf), dark = lam(0x54606e), roofM = lam(0x2f5d50), trim = lam(0xf4efe2), Z = STAND_Z, W = 164, rows = 10;
    for (let i = 0; i < rows; i++) box(W, .7 + i * .75, 1.55, concrete, -4, (.7 + i * .75) / 2, Z + 1 + i * 1.55, g);
    const back = Z + 1 + rows * 1.55;
    box(W + 2, 18, 1, lam(0xe7e1d2), -4, 9, back + .4, g);
    box(W + 6, .5, 17, roofM, -4, 16.6, Z + 9.6, g).rotation.x = -.07;
    box(W + 6, 1.3, .4, trim, -4, 16.7, Z + 1.1, g);
    for (let x = -82; x <= 78; x += 20) { box(.45, 17, .45, dark, x, 8.5, back - .8, g); box(.3, 8.6, .3, dark, x, 12.6, Z + 8, g).rotation.x = -.75; }
    sign('CHAOS RACECOURSE', 44, 3.2, { w: 1600, h: 116, bg: '#1d3b2a', fg: '#ffe9a8', font: 'bold 88px Georgia,serif' }, -4, 19, Z + 1.2, g, Math.PI);
    box(45, 3.6, .3, roofM, -4, 19, Z + 1.4, g);
    /* 座席と観客 */
    const seats = [], folk = [];
    for (let i = 0; i < rows; i++) for (let x = -82; x < 76; x += 1.05) {
      if (Math.abs((x + 1000) % 26 - 13) < 1) continue;
      const p = [x, .7 + i * .75, Z + 1 + i * 1.55];
      seats.push(p); if (R() < .72) folk.push(p);
    }
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    const seatI = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(.72, .12, .6).translate(0, .3, 0), new THREE.BoxGeometry(.72, .5, .1).translate(0, .55, .32)]), lam(0xffffff), seats.length);
    seats.forEach((p, i) => { seatI.setMatrixAt(i, m4.makeTranslation(...p)); seatI.setColorAt(i, col.set([0x2f7d6a, 0x2f6fa8, 0x2f7d6a][(p[0] + 90) / 26 % 3 | 0])); });
    g.add(seatI);
    const person = mergeGeometries([
      colored(new THREE.CapsuleGeometry(.24, .3, 3, 8).translate(0, .68, 0), 0xffffff),
      colored(new THREE.SphereGeometry(.21, 10, 8).translate(0, 1.22, 0), 0xf3c9a4),
    ]);
    this.crowdMat = lam(0xffffff, { vertexColors: true });
    this.crowdMat.onBeforeCompile = sh => {
      sh.uniforms.time = this.u.time; sh.uniforms.cheer = this.u.cheer;
      sh.vertexShader = 'uniform float time, cheer;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
        transformed.y += abs(sin(time * (3. + fract(ph) * 3.) + ph)) * (.03 + cheer * .45) * step(.01, position.y);
        transformed.x += sin(time * 1.3 + ph) * .04;`);
    };
    const cI = new THREE.InstancedMesh(person, this.crowdMat, folk.length);
    const shirts = [0xe5484d, 0x3b82f6, 0xf5c518, 0x22a06b, 0xf08030, 0xf2f2f2, 0x8b5cf6, 0xf07ab0, 0x35c2d6, 0x444a58];
    folk.forEach((p, i) => { cI.setMatrixAt(i, m4.makeTranslation(p[0] + rr(-.1, .1), p[1], p[2] - .05)); cI.setColorAt(i, col.set(shirts[R() * shirts.length | 0])); });
    cI.frustumCulled = false; g.add(cI); this.folk = folk;
    /* 広告看板（すべて架空） */
    const ads = [['にんじん食堂', '#e8622a'], ['ひづめ靴店', '#24508f'], ['ふわふわ牧場', '#c2457a'], ['干し草銀行', '#2f7d44'], ['寝坊クラブ', '#4a4f88'], ['黄金ブラシ', '#8a6a10'], ['ポテト農園', '#8c5a2b'], ['CHAOS COLA', '#b3202c']];
    ads.forEach(([t, bg], i) => {
      const x = -84 + i * 22;
      sign(t, 14, 1.5, { w: 560, h: 60, bg, font: 'bold 44px system-ui,sans-serif' }, x, 1.0, Z - .2, g, Math.PI);
      box(14.2, 1.7, .2, dark, x, 1.0, Z - .06, g);
    });
    for (let x = -84; x <= 76; x += 8) {
      box(.08, 2.2, .08, dark, x, 18, Z + 1.2, g);
      const f = mesh(new THREE.ConeGeometry(.5, 1.6, 3).rotateZ(-Math.PI / 2).scale(1, 1, .08), lam(GATE_COLORS[2 + ((x + 84) / 8 % 8)]), x + .85, 18.7, Z + 1.2, g); f.name = 'flag';
    }
  }

  buildScreen(g) {
    const c = document.createElement('canvas'); c.width = 768; c.height = 384; this.screenCtx = c.getContext('2d');
    const t = this.screenTex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const z = 20, x = -20;
    box(31, 16.6, 1.2, lam(0x20252e), x, 13, z - .7, g);
    mesh(new THREE.PlaneGeometry(30, 15), new THREE.MeshBasicMaterial({ map: t, fog: false }), x, 13, z, g);
    for (const dx of [-11, 11]) box(1.2, 6, 1.2, lam(0x3a414d), x + dx, 3, z - .8, g);
    this.drawScreen({ title: 'CHAOS RACECOURSE', lines: [], sub: 'WELCOME' });
  }

  drawScreen({ title, sub, lines }) {
    const x = this.screenCtx;
    x.fillStyle = '#0f1830'; x.fillRect(0, 0, 768, 384);
    x.fillStyle = '#ffd95e'; x.font = 'bold 44px system-ui,sans-serif'; x.textAlign = 'center'; x.fillText(title, 384, 54, 740);
    x.fillStyle = '#8fe3c8'; x.font = 'bold 28px system-ui,sans-serif'; x.fillText(sub || '', 384, 94, 740);
    x.textAlign = 'left'; x.font = 'bold 30px system-ui,sans-serif';
    lines.slice(0, 6).forEach((l, i) => {
      const y = 146 + i * 42;
      x.fillStyle = css(GATE_COLORS[l.no - 1]); x.fillRect(150, y - 30, 40, 36);
      x.fillStyle = inkOn(GATE_COLORS[l.no - 1]); x.textAlign = 'center'; x.fillText(l.no, 170, y - 2);
      x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText(`${i + 1}  ${l.name}`, 214, y - 2);
    });
    this.screenTex.needsUpdate = true;
  }

  buildTower(g) {
    const steel = lam(0x8b96a6), x = 70, z = STAND_Z + 2;
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { box(.35, 26, .35, steel, x + dx + 16, 13, z + dz + 6, g); }
    for (let y = 4; y < 26; y += 5) for (const dz of [-2, 2]) box(5.4, .18, .18, steel, x + 16, y, z + 6 + dz, g).rotation.z = (y / 5 % 2 ? .7 : -.7);
    box(8, 4.2, 7, lam(0xf0ece0), x + 16, 28, z + 6, g);
    box(8.1, 1.6, 7.1, new THREE.MeshLambertMaterial({ color: 0x79b8d8, emissive: 0x1d4256 }), x + 16, 28.4, z + 6, g);
    box(9.4, .5, 8.4, lam(0xc8303c), x + 16, 30.4, z + 6, g);
    mesh(new THREE.CylinderGeometry(.1, .1, 6, 6), steel, x + 16, 33.5, z + 6, g);
    sign('放送塔', 5, 1.2, { w: 256, h: 64, bg: '#c8303c', font: 'bold 46px system-ui,sans-serif' }, x + 16, 26.4, z + 2.4, g, Math.PI);
  }

  buildPaddock(g) {
    const P = PADDOCK, sand = lam(PAL.day.sand), grass = lam(0x79b94a), white = lam(0xf4f2ea), wood = lam(0x9a6b43);
    this.sandMat = sand; this.padGrass = grass;
    mesh(new THREE.CircleGeometry(27, 48).rotateX(-Math.PI / 2), sand, P.x, .03, P.z, g);
    mesh(new THREE.CircleGeometry(12, 40).rotateX(-Math.PI / 2), grass, P.x, .06, P.z, g);
    for (const [r, n] of [[12.3, 34], [27.4, 72]]) {
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283; if (r > 20 && Math.abs(a - Math.PI * 1.5) < .2) continue;
        mesh(new THREE.CylinderGeometry(.09, .11, 1, 6), white, P.x + Math.cos(a) * r, .5, P.z + Math.sin(a) * r, g);
        const b = a + 6.283 / n / 2; if (r > 20 && Math.abs(b - Math.PI * 1.5) < .25) continue;
        box(.1, .12, r * 6.283 / n, white, P.x + Math.cos(b) * r, .85, P.z + Math.sin(b) * r, g).rotation.y = -b;
      }
    }
    mesh(new THREE.CylinderGeometry(1.6, 2.2, .7, 20), lam(0xcfc8ba), P.x, .35, P.z, g);
    mesh(new THREE.CylinderGeometry(.12, .12, 5, 8), wood, P.x, 3, P.z, g);
    sign('PADDOCK', 6, 1.4, { w: 384, h: 90, bg: '#1d3b2a', fg: '#ffe9a8', font: 'bold 66px Georgia,serif' }, P.x, 5.6, P.z, g);
    sign('PADDOCK', 6, 1.4, { w: 384, h: 90, bg: '#1d3b2a', fg: '#ffe9a8', font: 'bold 66px Georgia,serif' }, P.x, 5.6, P.z - .02, g, Math.PI);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .13; this.bush(g, P.x + Math.cos(a) * 9.5, P.z + Math.sin(a) * 9.5, rr(.6, 1)); }
  }

  bush(g, x, z, s) {
    const m = this.bushMat || (this.bushMat = lam(0x3f8a44));
    const b = mesh(new THREE.IcosahedronGeometry(s, 2).scale(1, .75, 1), m, x, s * .5, z, g);
    for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(.12, 6, 5), this.flowerMat || (this.flowerMat = lam(0xff8fb0, { emissive: 0x3a1020 })), rr(-.7, .7) * s, rr(.2, .7) * s, rr(-.7, .7) * s, b);
  }

  /* 厩舎・馬券うりば・整備エリア */
  buildBacklot(g) {
    const wall = lam(0xd9a066), roof = lam(0xa33a2e), door = lam(0x5b3a26), cream = lam(0xf6ecd4), teal = lam(0x2a7f7a), hay = lam(0xe0bd4c), steel = lam(0x7d8794), red = lam(0xd5453a);
    const cyl = (r0, r1, h, m, x, y, z, n = 14) => mesh(new THREE.CylinderGeometry(r0, r1, h, n), m, x, y, z, g);
    for (let k = 0; k < 3; k++) {
      const x = -108, z = 118 + k * 20;
      box(30, 5, 9, wall, x, 2.5, z, g);
      mesh(new THREE.CylinderGeometry(6, 6, 31, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), roof, x, 6.6, z, g).scale.y = .62;
      for (let i = 0; i < 6; i++) { box(3, 3.2, .2, door, x - 12 + i * 4.8, 1.6, z - 4.55, g); box(3.2, .2, .25, cream, x - 12 + i * 4.8, 1.9, z - 4.62, g); }
    }
    sign('厩舎　STABLES', 12, 1.8, { w: 512, h: 76, bg: '#5b3a26', font: 'bold 50px system-ui,sans-serif' }, -108, 4.4, 113.3, g, Math.PI);
    for (let i = 0; i < 14; i++) cyl(1, 1, 1.6, hay, -88 + rr(-3, 3), .8, 116 + i * 2.6).rotation.x = Math.PI / 2;
    for (let k = 0; k < 4; k++) {
      const x = 8 + k * 9, z = 128;
      box(7, 4.4, 5, cream, x, 2.2, z, g); box(8, .6, 6.4, k % 2 ? teal : red, x, 4.7, z, g);
      box(5, 1.6, .3, door, x, 2.2, z - 2.55, g);
    }
    sign('馬券うりば（ゲーム内ポイント専用）', 26, 2.2, { w: 960, h: 82, bg: '#1d3b2a', fg: '#ffe9a8', font: 'bold 52px system-ui,sans-serif' }, 21.5, 6.4, 125, g, Math.PI);
    for (const x of [9.5, 33.5]) box(.3, 6, .3, steel, x, 3, 125.2, g);
    /* 整備エリア */
    box(18, .1, 14, lam(0x9aa0a6), 78, .05, 130, g);
    for (const [x, z, m] of [[72, 126, red], [82, 133, teal]]) {
      box(4, 1.4, 2.4, m, x, 1.6, z, g); box(2, 1.6, 2.2, cream, x - .6, 3, z, g);
      for (const [dx, dz, r] of [[-1.3, -1.3, 1], [-1.3, 1.3, 1], [1.5, -1.3, .65], [1.5, 1.3, .65]]) cyl(r, r, .5, door, x + dx, r, z + dz).rotation.x = Math.PI / 2;
    }
    cyl(1.1, 1.1, 4.5, steel, 86, 1.1, 126).rotation.z = Math.PI / 2;
    sign('整備エリア', 7, 1.3, { w: 320, h: 60, bg: '#44505e', font: 'bold 42px system-ui,sans-serif' }, 78, 4.2, 137, g, Math.PI);
  }

  buildInfield(g) {
    const water = lam(0x58b7d8, { emissive: 0x0e3a50 }); this.water = water;
    mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(30, 1, 13), water, -34, .03, -8, g);
    mesh(new THREE.RingGeometry(1, 1.09, 48).rotateX(-Math.PI / 2).scale(30, 1, 13), lam(0xe8dcb8), -34, .045, -8, g);
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; this.bush(g, -34 + Math.cos(a) * 34, -8 + Math.sin(a) * 16, rr(.7, 1.4)); }
    const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.34, 0), lam(0xffffff), 900), m4 = new THREE.Matrix4(), c = new THREE.Color();
    const beds = [[20, -20, 0xff6f91], [44, -14, 0xffd23f], [60, 10, 0xffffff], [4, 22, 0xa78bfa], [-62, 16, 0xff9f43], [-72, -18, 0xff6f91]];
    for (let i = 0; i < 900; i++) { const b = beds[i % 6], a = R() * 6.283, r = Math.sqrt(R()) * 5; fl.setMatrixAt(i, m4.makeTranslation(b[0] + Math.cos(a) * r * 1.6, .24, b[1] + Math.sin(a) * r)); fl.setColorAt(i, c.set(b[2])); }
    g.add(fl);
    /* 表彰台 */
    const P = PODIUM, gold = lam(0xf2c440, { emissive: 0x3a2a00 }), white = lam(0xf7f5ee), stage = lam(0x2f5d50);
    mesh(new THREE.CylinderGeometry(9, 9.6, .5, 40), stage, P.x, .25, P.z, g);
    [[0, 2.2, '1'], [-3.6, 1.5, '2'], [3.6, 1.1, '3']].forEach(([dx, h, n]) => {
      box(3.2, h, 3, white, P.x + dx, .5 + h / 2, P.z, g);
      sign(n, 1.2, Math.min(1.2, h), { w: 128, h: 128, bg: '#f7f5ee', fg: '#b8860b', font: 'bold 110px Georgia,serif' }, P.x + dx, .5 + h / 2, P.z + 1.52, g);
    });
    for (const dx of [-7, 7]) { mesh(new THREE.CylinderGeometry(.15, .15, 7, 8), white, P.x + dx, 3.5, P.z - 4, g); box(2.6, 1.5, .1, lam(0xd9303c), P.x + dx + 1.4, 6.2, P.z - 4, g); }
    box(15, .25, .25, gold, P.x, 7, P.z - 4, g);
    sign('WINNER', 8, 1.8, { w: 460, h: 104, bg: '#8a1c2b', fg: '#ffe27a', font: 'bold 80px Georgia,serif', border: '#ffe27a' }, P.x, 5.7, P.z - 3.9, g);
    const t = this.trophy = new THREE.Group(); g.add(t);
    const prof = [[0, 0], [.55, 0], [.55, .16], [.16, .26], [.12, .62], [.42, .86], [.62, 1.25], [.68, 1.62], [.58, 1.62], [.5, 1.3], [0, 1.0]].map(p => new THREE.Vector2(...p));
    mesh(new THREE.LatheGeometry(prof, 24), gold, 0, 0, 0, t);
    for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(.26, .06, 8, 18, Math.PI * 1.4), gold, s * .72, 1.25, 0, t).rotation.z = s > 0 ? -Math.PI * .7 : Math.PI * .3;
    t.position.set(P.x + 6.4, .5, P.z + 2.5);
  }

  buildScenery(g) {
    const trunk = lam(0x7a5236), leafM = lam(0xffffff, { vertexColors: false });
    const pts = [];
    const ok = (x, z) => !(Math.abs(x) < STRAIGHT / 2 + 95 && Math.abs(z) < 96) && !(Math.abs(x) < 130 && z > 80 && z < 185);
    for (let i = 0; i < 1400 && pts.length < 520; i++) { const a = R() * 6.283, r = rr(110, 340), x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r; if (ok(x, z)) pts.push([x, z, rr(.8, 1.7)]); }
    for (let i = 0; i < 16; i++) pts.push([-92 + i * 12.5 + rr(-2, 2), 182 + rr(-3, 3), rr(.9, 1.4)]);
    for (let i = 0; i < 14; i++) pts.push([rr(-70, 80), rr(-32, -26), rr(.45, .7)]);
    const tI = new THREE.InstancedMesh(new THREE.CylinderGeometry(.4, .65, 3, 7).translate(0, 1.5, 0), trunk, pts.length);
    const crown = mergeGeometries([new THREE.IcosahedronGeometry(2.6, 1).translate(0, 4.6, 0), new THREE.IcosahedronGeometry(1.9, 1).translate(1.6, 3.9, .4), new THREE.IcosahedronGeometry(1.8, 1).translate(-1.4, 4.2, -.6), new THREE.IcosahedronGeometry(1.6, 1).translate(.2, 6.4, .2)]);
    const cI = new THREE.InstancedMesh(crown, leafM, pts.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V3(), p = new V3();
    pts.forEach(([x, z, k], i) => { m4.compose(p.set(x, 0, z), q.setFromAxisAngle(new V3(0, 1, 0), R() * 6), s.setScalar(k)); tI.setMatrixAt(i, m4); cI.setMatrixAt(i, m4); });
    g.add(tI, cI); this.leafI = cI; this.treeCount = pts.length;
    const hills = [];
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, r = rr(430, 520), h = rr(28, 80); hills.push(new THREE.SphereGeometry(1, 16, 8, 0, 6.283, 0, Math.PI / 2).scale(rr(80, 130), h, rr(60, 100)).translate(Math.cos(a) * r, -1, Math.sin(a) * r)); }
    this.hillMat = lam(PAL.day.hill);
    mesh(mergeGeometries(hills), this.hillMat, 0, 0, 0, g);
    const cols = [0xe8e2d4, 0xc9d6e3, 0xe3b9a0, 0xb8c9bd], towns = cols.map(c => []);
    for (let i = 0; i < 90; i++) { const a = rr(3.6, 5.8), r = rr(285, 380), w = rr(7, 15), h = rr(8, 34); towns[i % 4].push(new THREE.BoxGeometry(w, h, w).translate(Math.cos(a) * r * 1.2, h / 2, Math.sin(a) * r)); }
    this.winMats = [];
    towns.forEach((t, i) => { const m = lam(cols[i], { emissive: 0x000000 }); this.winMats.push(m); mesh(mergeGeometries(t), m, 0, 0, 0, g); });
  }

  buildGate(g) {
    const gate = this.gate = new THREE.Group(); g.add(gate);
    this.gateDoors = [];
    this.layoutGate(COURSES.turf, 0);
  }

  /* スタート地点へゲートを置く */
  layoutGate(course, startS) {
    const g = this.gate; g.clear(); this.gateDoors = []; this.gateOpen = 0; this.gateAway = 0;
    const W = course.W, n = 12, gap = (W - 2.2) / (n - 1), tp = {};
    const green = this.gateMat || (this.gateMat = lam(0x1f6b50)), white = this.gateW || (this.gateW = lam(0xf5f5f0));
    trackPoint(course.R, startS, 0, tp);
    const inner = new V3(tp.x, 0, tp.z);
    trackPoint(course.R, startS, W, tp);
    const across = new V3(tp.x, 0, tp.z).sub(inner).normalize(), fwd = new V3(tp.fx, 0, tp.fz);
    g.position.copy(inner); g.rotation.y = Math.atan2(fwd.x, fwd.z);
    const side = across.dot(new V3(fwd.z, 0, -fwd.x)) > 0 ? 1 : -1;
    const X = d => side * d;
    for (let i = 0; i <= n; i++) {
      const d = 1.1 + (i - .5) * gap;
      box(.1, 2.6, 2.4, green, X(d), 1.3, -.2, g);
    }
    box(W, .3, .5, green, X(W / 2), 2.95, .95, g); box(W, .3, .5, green, X(W / 2), 2.95, -1.35, g);
    for (let i = 0; i < n; i++) {
      const d = 1.1 + i * gap, col = GATE_COLORS[i];
      const tag = mesh(new THREE.BoxGeometry(gap * .7, .45, .15), new THREE.MeshLambertMaterial({ color: col }), X(d), 3.33, .95, g);
      tag.userData.no = i + 1;
      for (const s of [-1, 1]) {
        const hinge = new THREE.Group(); hinge.position.set(X(d) + s * gap * .46, 0, 1.05); g.add(hinge);
        box(gap * .44, 1.15, .08, white, -s * gap * .22, .95, 0, hinge);
        this.gateDoors.push({ hinge, s });
      }
    }
  }
  openGate() { this.gateOpen = .001; }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0xdcecff, 0x9a8a6a, 1.6);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 1.9);
    this.sun.castShadow = true;
    const c = this.sun.shadow.camera; c.left = c.bottom = -26; c.right = c.top = 26; c.near = 10; c.far = 160;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .04;
    this.scene.add(this.hemi, this.sun, this.sun.target);
  }

  buildNight(g) {
    const night = this.night = new THREE.Group(); g.add(night);
    const pole = lam(0x56606e), lamp = new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false });
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,250,225,.9)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const glow = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const tp = {}, co = COURSES.turf, L = lapLength(co.R);
    for (let i = 0; i < 12; i++) {
      trackPoint(co.R, (i + .5) / 12 * L, -4.5, tp);
      mesh(new THREE.CylinderGeometry(.25, .4, 20, 8), pole, tp.x, 10, tp.z, night);
      box(3.6, 1.5, .7, lamp, tp.x, 20.4, tp.z, night).lookAt(tp.x * 1.4, 12, tp.z * 1.4);
      const s = new THREE.Sprite(glow); s.position.set(tp.x, 20.4, tp.z); s.scale.setScalar(13); night.add(s);
      const pool = mesh(new THREE.CircleGeometry(15, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow.map, transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false }), 0, .08 + i * .001, 0, night);
      trackPoint(co.R, (i + .5) / 12 * L, 10, tp); pool.position.x = tp.x; pool.position.z = tp.z;
    }
    const pos = [], col = [], cc = new THREE.Color();
    this.folk.forEach((p, i) => { if (i % 2) return; pos.push(p[0] + .25, p[1] + 1.35, p[2] - .25); cc.setHSL(R(), .9, .65); col.push(cc.r, cc.g, cc.b); });
    for (let i = 0; i < 160; i++) { const xx = -82 + i; pos.push(xx, 15.9, STAND_Z + 1); cc.setHSL((i % 8) / 8, .85, .65); col.push(cc.r, cc.g, cc.b); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.penlights = new THREE.Points(pg, new THREE.PointsMaterial({ size: .28, vertexColors: true, fog: false })); night.add(this.penlights);
  }

  buildParticles(g) {
    const N = 2200, a = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) a.set([rr(-40, 40), rr(0, 28), rr(-40, 40)], i * 3);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; const dx = dot.getContext('2d'), dg = dx.createRadialGradient(16, 16, 2, 16, 16, 15);
    dg.addColorStop(0, '#fff'); dg.addColorStop(1, 'rgba(255,255,255,0)'); dx.fillStyle = dg; dx.fillRect(0, 0, 32, 32);
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, map: new THREE.CanvasTexture(dot), size: .2, transparent: true, depthWrite: false })); this.snow.frustumCulled = false; g.add(this.snow);
    /* 蹴り上げ（砂ぼこり・雪けむり・芝） */
    const M = 500; this.dustN = M; this.dustI = 0;
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.16, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), M);
    this.dust.frustumCulled = false; this.dustP = Array.from({ length: M }, () => ({ life: 0, p: new V3(), v: new V3(), s: 1, g: 9 }));
    const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < M; i++) { this.dust.setMatrixAt(i, z); this.dust.setColorAt(i, new THREE.Color(1, 1, 1)); }
    g.add(this.dust);
  }

  puff(x, y, z, color, { vx = 0, vz = 0, up = 2, size = 1, life = .6, spread = 1.4, grav = 7 } = {}) {
    const i = this.dustI = (this.dustI + 1) % this.dustN, d = this.dustP[i];
    d.p.set(x + (R() - .5) * .5, y, z + (R() - .5) * .5); d.v.set(vx + (R() - .5) * spread, R() * up, vz + (R() - .5) * spread);
    d.life = d.max = life * (.6 + R() * .7); d.s = size * (.5 + R()); d.g = grav;
    this.dust.setColorAt(i, this._c || (this._c = new THREE.Color())); this.dust.setColorAt(i, this._c.set(color)); this.dust.instanceColor.needsUpdate = true;
  }

  setSurface(kind) {
    this.kind = kind;
    const snow = kind === 'snow', night = kind === 'night', P = snow ? PAL.snow : PAL.day;
    paintRing(this.turfGeo, P.turfA, P.turfB, P.turfE); paintRing(this.dirtGeo, P.dirtA, P.dirtB);
    paintNoise(this.groundGeo, P.ground);
    this.sandMat.color.set(P.sand); this.padGrass.color.set(snow ? 0xeef3f9 : 0x79b94a);
    this.bushMat.color.set(snow ? 0xb9d2d0 : 0x3f8a44); this.hillMat.color.set(P.hill);
    this.water.color.set(snow ? 0xbfe2f0 : 0x58b7d8);
    const c = new THREE.Color();
    for (let i = 0; i < this.treeCount; i++) this.leafI.setColorAt(i, c.set(P.leaf[i % 3]));
    this.leafI.instanceColor.needsUpdate = true;
    const sky = night ? [0x070d24, 0x25355f, 0x8aa0d0] : snow ? [0x9fb7d6, 0xe9eff7, 0xfff4e4] : kind === 'dirt' ? [0x4f8fd6, 0xf6e3c0, 0xffdca0] : [0x3f8fe0, 0xd4ecfb, 0xfff0c8];
    this.skyU.top.value.set(sky[0]); this.skyU.bot.value.set(sky[1]); this.skyU.sunC.value.set(sky[2]);
    this.skyU.sunD.value.set(night ? -.5 : .35, night ? .42 : .55, night ? -.6 : -.55).normalize();
    this.scene.fog = new THREE.Fog(sky[1], 230, snow ? 620 : 850);
    this.hemi.color.set(night ? 0x93a8e8 : 0xdcecff); this.hemi.groundColor.set(night ? 0x3a3658 : snow ? 0xaab4c8 : 0x9a8a6a); this.hemi.intensity = night ? 1.15 : snow ? 1.45 : 1.6;
    this.sun.color.set(night ? 0xfff2d0 : snow ? 0xf2f4ff : 0xfff1dc); this.sun.intensity = night ? 1.55 : snow ? 1.25 : 1.9;
    this.cloudMat.color.set(night ? 0x2a3456 : 0xffffff); this.cloudMat.emissive.set(night ? 0x0a1024 : 0x8a9ab0);
    this.winMats.forEach((m, i) => m.emissive.set(night ? [0x5a4a20, 0x2a4060, 0x5a3a18, 0x205048][i] : 0x000000));
    this.night.visible = this.stars.visible = night; this.snow.visible = snow;
  }

  update(dt, camera, focus) {
    this.time += dt; this.u.time.value = this.time;
    this.cheer = Math.max(0, this.cheer - dt * .25); this.u.cheer.value = Math.min(1, this.cheer);
    const f = focus || camera.position;
    this.sun.position.set(f.x + 22, 44, f.z + 26); this.sun.target.position.set(f.x, 0, f.z);
    this.sky.position.copy(camera.position);
    if (this.gateOpen) {
      this.gateOpen = Math.min(1, this.gateOpen + dt * 4);
      for (const d of this.gateDoors) d.hinge.rotation.y = d.s * this.gateOpen * 1.7;
      /* 全頭が出たあとは片づける */
      this.gateAway += dt; if (this.gateAway > 4.5) this.gate.visible = false;
    }
    if (this.snow.visible) {
      const a = this.snow.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * (2 + i % 5 * .35); if (y < 0) y += 28; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(this.time + i) * dt * .4); }
      a.needsUpdate = true; this.snow.position.set(camera.position.x, Math.max(0, camera.position.y - 14), camera.position.z);
    }
    this.trophy.rotation.y += dt * .8;
    const m4 = this._m || (this._m = new THREE.Matrix4()), q = this._q || (this._q = new THREE.Quaternion()), s = this._s || (this._s = new V3());
    let dirty = false;
    this.dustP.forEach((d, i) => {
      if (d.life <= 0) return;
      d.life -= dt; dirty = true;
      d.v.y -= d.g * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < .03) d.p.y = .03;
      const k = d.life > 0 ? d.s * Math.min(1, d.life / d.max * 2) : 0;
      this.dust.setMatrixAt(i, m4.compose(d.p, q, s.setScalar(k)));
    });
    if (dirty) this.dust.instanceMatrix.needsUpdate = true;
  }
}
