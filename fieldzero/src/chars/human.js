// 人物:CC0素体から作った骨付きGLBを読み、装備を選んで1体=数回の描画にまとめる。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneRig } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { human as loadHuman, texture } from '../core/assets.js';
import { rng, damp, angDelta } from '../core/util.js';
import { makeMarker, MARKER_GRIP, MARKER_FORE } from './marker.js';

export const TEAM = [
  { id: 'red', name: 'RED', jp: 'レッド', hex: 0xc23b33, css: '#e0564c' },
  { id: 'blue', name: 'BLUE', jp: 'ブルー', hex: 0x2f6cc4, css: '#4f91ee' },
];
export const SKINS = [[1.1, 1.13, 1.14], [1, 1, 1], [0.76, 0.7, 0.63], [0.44, 0.34, 0.28]];
export const HAIR_COLORS = ['#17120f', '#3a2417', '#7a5231', '#b88a52', '#6e6e72'];
export const CLOTH_COLORS = ['#4c5340', '#2c2f33', '#8a7a5c', '#3d4a5c', '#6b3f38', '#c9c6bd'];
export const PATTERNS = ['solid', 'woodland', 'desert', 'urban', 'night'];
export const PATTERN_JP = { solid: '単色', woodland: '森林柄', desert: '砂地柄', urban: '市街柄', night: '夜間柄' };
export const LENS = { clear: 0xbfd6dc, amber: 0xd99a35, smoke: 0x1d2226, mirror: 0x5aa7c9 };

export const DEFAULT_LOOK = {
  sex: 'm', skin: 1, hair: 'short', hairColor: 0, head: 'helmet', lens: 'smoke', mask: false, gaiter: true,
  vest: true, vestColor: 1, gloves: true, pads: true, pack: false, color: 0, pattern: 'woodland', pants: 0,
};

export function randomLook(seed) {
  const r = rng(seed);
  const sex = r() < 0.7 ? 'm' : 'f';
  return {
    sex, skin: r.pick([0, 1, 1, 1, 2, 2, 3]), hair: sex === 'm' ? r.pick(['short', 'short', 'full']) : r.pick(['bob', 'tail', 'full', 'short']),
    hairColor: r.pick([0, 0, 1, 1, 2, 3]), head: r.pick(['helmet', 'helmet', 'cap', 'cap', 'none']), lens: r.pick(['smoke', 'smoke', 'clear', 'amber', 'mirror']),
    mask: r() < 0.35, gaiter: r() < 0.5, vest: r() < 0.85, vestColor: r.pick([0, 1, 1, 2]), gloves: r() < 0.9, pads: r() < 0.6, pack: r() < 0.25,
    color: r.int(0, 3), pattern: r.pick(PATTERNS), pants: r.pick([0, 1, 1, 2, 3]),
  };
}

// ---------------- 迷彩などの布柄(継ぎ目なし) ----------------
const patternCache = new Map();
function camoTex(name) {
  if (patternCache.has(name)) return patternCache.get(name);
  const pal = {
    woodland: ['#6f7450', '#3f4a2e', '#8b7a55', '#2a2b22'],
    desert: ['#c4ad82', '#a58a60', '#ddcda6', '#7d6a4c'],
    urban: ['#83878b', '#54595f', '#adb0b2', '#2f3236'],
    night: ['#343b4a', '#222833', '#4a5364', '#12151b'],
  }[name];
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'); const r = rng(name.length * 977 + name.charCodeAt(0));
  x.fillStyle = pal[0]; x.fillRect(0, 0, S, S);
  for (let layer = 1; layer < 4; layer++) {
    x.fillStyle = pal[layer];
    for (let i = 0; i < 46 - layer * 7; i++) {
      const cx = r() * S, cy = r() * S, rad = 16 + r() * (46 - layer * 8), n = 11, st = r() * 6.28, sq = 0.45 + r() * 0.5;
      const pts = []; for (let k = 0; k < n; k++) { const a = k / n * 6.283; const rr = rad * (0.45 + r()); pts.push([Math.cos(a) * rr, Math.sin(a) * rr * sq]); }
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        x.save(); x.translate(cx + ox, cy + oy); x.rotate(st); x.beginPath();
        x.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
        for (let k = 0; k < n; k++) { const p = pts[k], q = pts[(k + 1) % n]; x.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
        x.fill(); x.restore();
      }
    }
  }
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.08})`; x.fillRect(r() * S, r() * S, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 4; t.userData.keep = true;
  patternCache.set(name, t);
  return t;
}
export const camoCanvas = name => camoTex(name).image;

// ---------------- 共有材質 ----------------
let M = null, baseCache = {};
const keep = m => { m.userData.keep = true; return m; };
export async function initHumans() {
  if (M) return;
  const [fab, mSc, fSc] = await Promise.all([texture('fabric_n.jpg'), loadHuman('m'), loadHuman('f')]);
  const weave = fab.clone(); weave.repeat.set(30, 30); weave.needsUpdate = true; weave.userData.keep = true;
  const std = o => keep(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }));
  M = {
    skin: std({ roughness: 0.56 }),
    plain: std({ roughness: 0.86, normalMap: weave, normalScale: new THREE.Vector2(0.35, 0.35), side: THREE.DoubleSide }),
    hard: std({ roughness: 0.46, metalness: 0.08, side: THREE.DoubleSide }),
    hair: std({ roughness: 0.62, side: THREE.DoubleSide }),
    cloth: {}, lens: {}, weave,
  };
  baseCache = { m: prepare(mSc), f: prepare(fSc) };
}
function clothMat(pattern) {
  return M.cloth[pattern] || (M.cloth[pattern] = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, map: pattern === 'solid' ? null : camoTex(pattern), normalMap: M.weave, normalScale: new THREE.Vector2(0.4, 0.4), side: THREE.DoubleSide })));
}
function lensMat(kind) {
  return M.lens[kind] || (M.lens[kind] = keep(new THREE.MeshStandardMaterial({ color: LENS[kind], roughness: 0.06, metalness: kind === 'mirror' ? 0.95 : 0.55, transparent: true, opacity: kind === 'clear' ? 0.28 : 0.82, envMapIntensity: 1.6 })));
}

// GLB を部品名ごとに整理し、骨の位置を控える
function prepare(scene) {
  const parts = {}; let skel = null;
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!o.isSkinnedMesh) return;
    (parts[o.material.name] ||= []).push(o.geometry);
    skel = skel || o.skeleton;
  });
  const bones = {}; for (const b of skel.bones) bones[b.name] = b;
  // GLB の頂点属性はまとめ書き(インターリーブ)のことがあるので、結合できるように個別の配列へ直す
  for (const list of Object.values(parts)) for (const g of list) for (const [k, a] of Object.entries(g.attributes)) {
    if (!a.isInterleavedBufferAttribute) continue;
    const arr = new a.data.array.constructor(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) arr[i * a.itemSize + j] = a.data.array[i * a.data.stride + a.offset + j];
    g.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
  }
  const rest = {}; for (const n in bones) rest[n] = bones[n].getWorldPosition(new THREE.Vector3());
  // 膝当ては太ももとすねに半分ずつ追従させ、曲げても膝の前に残す
  for (const g of parts.knee || []) {
    const p = g.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const s = (p.getX(i) > 0) === (rest.shinL.x > 0) ? 'L' : 'R';
      si[i * 4] = skel.bones.indexOf(bones['shin' + s]); si[i * 4 + 1] = skel.bones.indexOf(bones['thigh' + s]); sw[i * 4] = sw[i * 4 + 1] = 0.5;
      p.setZ(i, p.getZ(i) - 0.012);
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  }
  const pose = armPose(rest);
  return { scene, parts, rest, pose };
}

const tmpQ = new THREE.Quaternion();
// 腕を「目標の手の位置」へ曲げる角度(胸を基準に1回だけ解く)
function solveArm(rest, s, target, pole, fingers, palm) {
  const S = rest['uarm' + s], E0 = rest['larm' + s], W0 = rest['hand' + s];
  const a = S.distanceTo(E0), b = E0.distanceTo(W0);
  const d = target.clone().sub(S); let L = d.length(); const dir = d.clone().normalize();
  L = Math.min(L, a + b - 0.004);
  const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x));
  const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const E = S.clone().addScaledVector(dir, x).addScaledVector(side, h);
  const W = S.clone().addScaledVector(dir, L);
  const qU = new THREE.Quaternion().setFromUnitVectors(E0.clone().sub(S).normalize(), E.clone().sub(S).normalize());
  const lLocal = W.clone().sub(E).normalize().applyQuaternion(qU.clone().invert());
  const qL = new THREE.Quaternion().setFromUnitVectors(W0.clone().sub(E0).normalize(), lLocal);
  // 手の向き
  const sx = Math.sign(W0.x) || 1;
  const basis = (f, p) => { const F = f.clone().normalize(), P = p.clone().addScaledVector(F, -p.dot(F)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(F, P, F.clone().cross(P))); };
  const qRest = basis(W0.clone().sub(E0), new THREE.Vector3(-sx, -1, 0));
  const qWant = basis(fingers, palm).multiply(qRest.invert());
  const qH = qU.clone().multiply(qL).invert().multiply(qWant);
  return { u: qU, l: qL, h: qH };
}
function armPose(rest) {
  const sL = rest.handL.x > 0 ? 1 : -1; // 左手側の x の向き
  const chest = rest.uarmL.y;
  const gun = new THREE.Vector3(-sL * 0.095, chest - 0.15, 0.2); // マーカーの原点
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const grip = gun.clone().add(MARKER_GRIP), fore = gun.clone().add(MARKER_FORE);
  const hold = {
    R: solveArm(rest, 'R', grip.clone().add(V(-sL * 0.04, 0.02, -0.055)), V(-sL * 0.8, -1, -0.2), V(sL * 0.35, -0.2, 1), V(sL, 0, 0)),
    L: solveArm(rest, 'L', fore.clone().add(V(sL * 0.045, -0.035, -0.06)), V(sL * 0.9, -1, 0.1), V(-sL * 0.5, 0.15, 1), V(-sL * 0.3, 1, 0)),
  };
  // 被弾後に片手を上げる
  const up = solveArm(rest, 'L', rest.uarmL.clone().add(V(sL * 0.14, 0.52, 0.04)), V(sL, 0.1, -0.3), V(0, 1, 0), V(0, 0, 1));
  const down = {
    L: solveArm(rest, 'L', V(rest.uarmL.x + sL * 0.06, rest.uarmL.y - 0.54, 0.03), V(sL * 0.4, 0, -1), V(0, -1, 0.1), V(-sL, 0, 0)),
    R: solveArm(rest, 'R', V(rest.uarmR.x - sL * 0.06, rest.uarmR.y - 0.54, 0.03), V(-sL * 0.4, 0, -1), V(0, -1, 0.1), V(sL, 0, 0)),
  };
  const lap = {
    L: solveArm(rest, 'L', V(sL * 0.12, rest.uarmL.y - 0.42, 0.28), V(sL, -0.5, -0.6), V(-sL * 0.2, -0.4, 1), V(0, -1, 0)),
    R: solveArm(rest, 'R', V(-sL * 0.12, rest.uarmR.y - 0.42, 0.28), V(-sL, -0.5, -0.6), V(sL * 0.2, -0.4, 1), V(0, -1, 0)),
  };
  const run = { gun };
  return { hold, up, down, lap, gun, run };
}

// ---------------- 見た目を組み立てる ----------------
const COL = c => new THREE.Color(c);
function visibleParts(look, team) {
  const t = TEAM[team] || null;
  const hair = HAIR_COLORS[look.hairColor], cloth = COL(CLOTH_COLORS[look.color]), pants = COL(CLOTH_COLORS[look.pants]);
  const patterned = look.pattern !== 'solid';
  const white = COL('#ffffff');
  const vestC = ['#4b5138', '#1f2124', '#8b7b5d'][look.vestColor];
  const skin = new THREE.Color().setRGB(...SKINS[look.skin]);
  const list = [];
  const add = (name, group, color) => list.push({ name, group, color });
  add('skin', 'skin', skin); add('eyes', 'skin', white);
  add('shirt', 'cloth', patterned ? white : cloth);
  add('pants', 'cloth', patterned ? white.clone().multiplyScalar(0.8) : pants.clone().multiplyScalar(0.85));
  if (look.gloves) add('gloves', 'plain', COL('#202224')); else add('hands', 'skin', skin);
  add('boots', 'hard', COL('#2b251e')); add('soles', 'plain', COL('#121212'));
  add('belt', 'plain', COL('#1a1b1d')); add('buckle', 'hard', COL('#6a6d70'));
  if (look.vest) { add('vest', 'plain', COL(vestC)); add('pouches', 'plain', COL(vestC).multiplyScalar(0.82)); add('patch', 'plain', t ? COL(t.hex) : COL('#8d9196')); }
  if (look.pack) add('pack', 'plain', COL(vestC).multiplyScalar(0.7));
  if (look.pads) add('knee', 'hard', COL('#25272a'));
  if (t) add('armband', 'plain', COL(t.hex));
  const covered = look.head !== 'none';
  let h = look.hair;
  if (covered && h === 'full') h = 'short';
  if (h === 'short' || h === 'full') add('hair_' + h, 'hair', COL(hair));
  if (h === 'bob' || h === 'tail') { add('hair_short', 'hair', COL(hair)); add('hair_' + h, 'hair', COL(hair)); }
  if (look.head === 'helmet') { add('helmet', 'hard', COL(vestC).multiplyScalar(0.9)); add('helmet_parts', 'hard', COL('#141517')); }
  if (look.head === 'cap') add('cap', 'plain', t ? COL(t.hex).multiplyScalar(0.55) : cloth.clone().multiplyScalar(0.7));
  add('gframe', 'hard', COL('#141517')); add('strap', 'plain', t ? COL(t.hex).multiplyScalar(0.7) : COL('#222428')); add('lens', 'lens', white);
  if (look.mask) add('mask', 'hard', COL('#222426'));
  if (look.gaiter) add('gaiter', 'plain', COL('#33362f'));
  return list;
}

const GROUPS = ['skin', 'cloth', 'plain', 'hard', 'hair', 'lens'];
function buildGeometry(base, look, team, onlyBones) {
  const byGroup = {};
  for (const { name, group, color } of visibleParts(look, team)) {
    for (const g of base.parts[name] || []) {
      const n = g.attributes.position.count, src = g.attributes.color;
      const out = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'uv', 'skinWeight']) out.setAttribute(k, g.attributes[k]);
      const si = new Uint16Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) si[i * 4 + j] = g.attributes.skinIndex.getComponent(i, j);
      out.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { c[i * 3] = color.r * (src ? src.getX(i) : 1); c[i * 3 + 1] = color.g * (src ? src.getY(i) : 1); c[i * 3 + 2] = color.b * (src ? src.getZ(i) : 1); }
      out.setAttribute('color', new THREE.BufferAttribute(c, 3));
      let idx = g.index.array;
      if (onlyBones) {
        const keepV = new Uint8Array(n);
        for (let i = 0; i < n; i++) { let best = 0, b = 0; for (let j = 0; j < 4; j++) { const w = g.attributes.skinWeight.getComponent(i, j); if (w > best) { best = w; b = si[i * 4 + j]; } } keepV[i] = onlyBones.has(b) ? 1 : 0; }
        const f = []; for (let i = 0; i < idx.length; i += 3) if (keepV[idx[i]] && keepV[idx[i + 1]] && keepV[idx[i + 2]]) f.push(idx[i], idx[i + 1], idx[i + 2]);
        if (!f.length) continue;
        idx = f;
      }
      out.setIndex(new THREE.BufferAttribute(Uint32Array.from(idx), 1));
      (byGroup[group] ||= []).push(out);
    }
  }
  const used = GROUPS.filter(k => byGroup[k]);
  const merged = used.map(k => mergeGeometries(byGroup[k], false));
  const geo = mergeGeometries(merged, true);
  merged.forEach(g => g.dispose());
  const mats = used.map(k => k === 'cloth' ? clothMat(look.pattern) : k === 'lens' ? lensMat(look.lens) : M[k]);
  return { geo, mats };
}

let blobTex = null;
function blobShadow() {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.5, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); blobTex = new THREE.CanvasTexture(c); blobTex.userData.keep = true;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.015; m.renderOrder = 1;
  return m;
}

// ---------------- 足運び:接地した足は地面に止め、2本の骨で届かせる(歩き〜走り・しゃがみ・横移動) ----------------
const TAU = Math.PI * 2;
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// 足首の角度(正=つま先下がり)。0=地面を離れる、0.46=かかとが着く
const FOOT_CURVE = [[0, .6], [.1, .66], [.25, .32], [.38, -.08], [.46, -.2], [.57, -.04], [.7, 0], [.81, .07], [.91, .33]];
function footCurve(p) {
  const F = FOOT_CURVE, n = F.length; let i = n - 1;
  for (let k = 0; k < n; k++) if (p >= F[k][0]) i = k;
  const K = k => { const m = ((k % n) + n) % n; return [F[m][0] + Math.floor(k / n), F[m][1]]; };
  const a = K(i - 1), b = K(i), c = K(i + 1), d = K(i + 2), h = c[0] - b[0], t = (p - b[0]) / h,
    m1 = (c[1] - a[1]) / (c[0] - a[0]) * h, m2 = (d[1] - b[1]) / (d[0] - b[0]) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m2;
}

class Legs {
  constructor(human) {
    this.h = human; this.ground = null;
    const g = human.group, b = human.bones, p0 = g.position.clone(), q0 = g.quaternion.clone();
    g.position.set(0, 0, 0); g.quaternion.identity(); g.updateMatrixWorld(true);
    const at = o => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld), wq = o => o.getWorldQuaternion(new THREE.Quaternion());
    this.side = {};
    for (const s of ['L', 'R']) {
      const hip = at(b['thigh' + s]), knee = at(b['shin' + s]), ank = at(b['foot' + s]);
      const limb = (o, a, c) => ({ len: a.distanceTo(c), fi: frameQ(c.clone().sub(a), new THREE.Vector3(1, 0, 0)).invert(), w: wq(o) });
      this.side[s] = { hip, ank, up: limb(b['thigh' + s], hip, knee), lo: limb(b['shin' + s], knee, ank), fw: wq(b['foot' + s]), sign: Math.sign(hip.x) || 1 };
    }
    this.hips = at(b.hips);
    g.position.copy(p0); g.quaternion.copy(q0); g.updateMatrixWorld(true);
    this.len = this.side.L.up.len + this.side.L.lo.len; this.k = this.len / .8;
    this.last = null; this.vx = 0; this.vz = 0; this.ph = .47; this.wk = 0; this.dip = 0; this.lim = null; this.foot = {};
  }
  home(s, x, z, yaw) {
    const d = this.side[s], lx = d.ank.x + d.sign * .006 * this.k, lz = d.ank.z, sn = Math.sin(yaw), c = Math.cos(yaw);
    return [x + c * lx + sn * lz, z - sn * lx + c * lz, yaw + d.sign * .07];
  }
  reset(x, z, yaw) {
    for (const s of ['L', 'R']) { const [fx, fz, fy] = this.home(s, x, z, yaw); this.foot[s] = { x: fx, z: fz, yaw: fy, sx: fx, sz: fz, sw: fy, u: -1, lift: 0, pitch: 0, did: false }; }
    this.vx = this.vz = 0; this.ph = .47; this.wk = 0; this.dip = 0; this.lim = null;
  }
  setWorld(o, q) { o.quaternion.copy(o.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(q); o.updateMatrixWorld(true); }
  reach(s, target, pole, soft) {
    const b = this.h.bones, u = b['thigh' + s], l = b['shin' + s], d0v = this.side[s];
    const a = new THREE.Vector3().setFromMatrixPosition(u.matrixWorld), l1 = d0v.up.len, l2 = d0v.lo.len;
    const d = target.clone().sub(a), LT = l1 + l2, d0 = d.length(), da = LT * (1 - .0011 - soft);
    const D = Math.max(Math.abs(l1 - l2) + .002, d0 < da ? d0 : da + LT * soft * (1 - Math.exp(-(d0 - da) / (LT * soft))));
    d.normalize();
    const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), side = new THREE.Vector3().crossVectors(p, d);
    const c = Math.max(-1, Math.min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D)));
    const knee = d.clone().multiplyScalar(l1 * c).addScaledVector(p, l1 * Math.sqrt(1 - c * c));
    this.setWorld(u, frameQ(knee, side).multiply(d0v.up.fi).multiply(d0v.up.w));
    this.setWorld(l, frameQ(d.clone().multiplyScalar(D).sub(knee), side).multiply(d0v.lo.fi).multiply(d0v.lo.w));
  }
  update(dt, crouch) {
    const g = this.h.group, b = this.h.bones, k = this.k;
    dt = Math.max(1e-4, Math.min(dt, .05));
    const X = g.position.x, Y = g.position.y, Z = g.position.z, yaw = g.rotation.y;
    // 実際に動いた量から速さと向きを出す(横移動・後ずさりも同じ扱い)
    if (!this.last || Math.hypot(X - this.last.x, Z - this.last.z) > .8) { this.reset(X, Z, yaw); this.last = { x: X, z: Z, yaw }; }
    const a = 1 - Math.exp(-dt * 14);
    this.vx += ((X - this.last.x) / dt - this.vx) * a; this.vz += ((Z - this.last.z) / dt - this.vz) * a;
    let turn = yaw - this.last.yaw; turn -= TAU * Math.round(turn / TAU); turn = Math.max(-4, Math.min(4, turn / dt));
    this.last = { x: X, z: Z, yaw };
    const v = Math.hypot(this.vx, this.vz), vk = v / k, run = sstep(1.9, 2.7, vk);
    const fwd = v > .05 ? (this.vx * Math.sin(yaw) + this.vz * Math.cos(yaw)) / v : 1;
    const mv = clamp01(vk / .68);
    const walkT = vk <= .68 ? mix(1.02, 1.2, mv) : Math.max(.84, 1.2 - (vk - .68) * .42);
    const side = 1 - Math.abs(fwd); // 横移動は小刻みに
    const T = mix(walkT, Math.max(.58, Math.min(.76, .72 - (vk - 3) * .06)), run) * mix(1, .55, side), SW = mix(.46, .66, run);
    this.wk += (mv - this.wk) * (1 - Math.exp(-dt * 6));
    let off = 0;
    for (const s of ['L', 'R']) { const f = this.foot[s], [hx, hz, hy] = this.home(s, X, Z, yaw); off = Math.max(off, Math.hypot(f.x - hx, f.z - hz) / (.05 * k), Math.abs(Math.atan2(Math.sin(f.yaw - hy), Math.cos(f.yaw - hy))) / .2); }
    const busy = v > .08 || off > 1.6, step = busy || this.foot.L.u >= 0 || this.foot.R.u >= 0;
    if (step) this.ph = (this.ph + dt / T) % 1;
    for (const [s, ph0] of [['L', 0], ['R', .5]]) {
      const f = this.foot[s], p = (this.ph - ph0 + 1) % 1;
      if (f.u < 0 && busy && p < SW * .5 && !f.did) { f.u = 0; f.did = true; f.sx = f.x; f.sz = f.z; f.sw = f.yaw; }
      if (p > SW) f.did = false;
      if (f.u >= 0) {
        const u = f.u = Math.min(1, Math.max(f.u, p < SW ? p / SW : 1)), lead = (1 - u) * SW * T + (1 - SW) * T * mix(.42, .48, run) * mix(1, .25, side);
        const aheadX = X + this.vx * lead, aheadZ = Z + this.vz * lead;
        let [tx, tz, ty] = this.home(s, aheadX, aheadZ, yaw + turn * lead * .6); const e = u * u * u * (u * (u * 6 - 15) + 10);
        // 横移動では左右の足の間を広げて、交差しにくくする
        const wide = this.side[s].sign * .045 * k * side;
        tx += Math.cos(yaw) * wide; tz -= Math.sin(yaw) * wide;
        f.x = mix(f.sx, tx, e); f.z = mix(f.sz, tz, e); f.yaw = f.sw + Math.atan2(Math.sin(ty - f.sw), Math.cos(ty - f.sw)) * e;
        const amp = clamp01(Math.hypot(tx - f.sx, tz - f.sz) / (.5 * k) + .12);
        const walkLift = (.022 + .026 * amp) * Math.sin(Math.PI * u) ** 2 * (1 + .45 * Math.cos(Math.PI * u));
        f.lift = k * mix(walkLift, .19 * Math.sin(Math.PI * u) ** 1.3 * (1 + .35 * Math.cos(Math.PI * u)), run);
        if (u >= 1) { f.u = -1; f.lift = 0; }
      }
      const pw = p < SW ? p / SW * .46 : .46 + (p - SW) / (1 - SW) * .54;
      const want = step ? this.wk * footCurve(pw) * Math.max(0, fwd) * mix(1, 1.25, run) : 0;
      f.pitch += (want - f.pitch) * (1 - Math.exp(-dt * (this.wk > .6 ? 45 : 11)));
    }
    // 腰の高さ:着いている足に脚が届く高さまで下げる
    const wk = this.wk, sn = Math.sin(yaw), cs = Math.cos(yaw);
    const sway = Math.sin(TAU * (this.ph - .455)) * .018 * wk * k * (1 - run);
    const walkBob = -.014 + .009 * wk - Math.cos(2 * TAU * (this.ph - .455)) * .004 * wk;
    const runBob = -.045 - .03 * Math.cos(2 * TAU * (this.ph - (SW + 1) / 2));
    const bob = k * (mix(walkBob, runBob, run) - crouch * .36);
    const ankle = {}; let lim = null;
    for (const s of ['L', 'R']) {
      const f = this.foot[s], d = this.side[s], ah = d.ank.y, pz = k * mix(.04, -.125, sstep(-.16, .16, f.pitch));
      const dz = ah * Math.sin(f.pitch) + pz * Math.cos(f.pitch) - pz, dy = ah * Math.cos(f.pitch) - pz * Math.sin(f.pitch) - ah;
      const floor = this.ground ? this.ground(f.x, f.z, Y) : Y;
      ankle[s] = new THREE.Vector3(f.x + Math.sin(f.yaw) * dz, floor + ah + dy + f.lift, f.z + Math.cos(f.yaw) * dz);
      if (run > .5 && f.u >= 0) continue; // 走りで浮いている足は腰を引かない
      const jx = X + cs * (d.hip.x + sway) + sn * d.hip.z, jz = Z - sn * (d.hip.x + sway) + cs * d.hip.z, len = this.len * .9955;
      const dist = Math.hypot(ankle[s].x - jx, ankle[s].z - jz);
      const y = ankle[s].y + Math.sqrt(Math.max(.01, len * len - dist * dist)) - Y + (this.hips.y - d.hip.y) + (f.u >= 0 ? .06 * k * Math.sin(Math.PI * f.u) ** 2 : 0);
      lim = lim === null ? y : -Math.log(Math.exp(-lim * 60) + Math.exp(-y * 60)) / 60;
    }
    const want = lim === null ? this.dip * .6 : Math.max(-.2 * k, Math.min(0, lim - (this.hips.y + bob)));
    this.dip += (want - this.dip) * (1 - Math.exp(-dt * (run > .5 ? 26 : 13)));
    g.updateMatrixWorld(true);
    b.hips.position.copy(b.hips.parent.worldToLocal(new THREE.Vector3(X + cs * sway + sn * this.hips.z, Y + this.hips.y + bob + this.dip, Z - sn * sway + cs * this.hips.z)));
    b.hips.updateMatrixWorld(true);
    for (const s of ['L', 'R']) {
      const f = this.foot[s], sign = this.side[s].sign;
      const pole = new THREE.Vector3(Math.sin(f.yaw) * .5 + Math.sin(yaw + sign * .1) * .5, 0, Math.cos(f.yaw) * .5 + Math.cos(yaw + sign * .1) * .5);
      this.reach(s, ankle[s], pole, f.u >= 0 ? .011 + .06 * Math.sin(Math.PI * f.u ** 1.25) ** 2 : .006);
      this.setWorld(b['foot' + s], new THREE.Quaternion().setFromEuler(new THREE.Euler(f.pitch, f.yaw, 0, 'YXZ')).multiply(this.side[s].fw));
    }
  }
}
const frameM = new THREE.Matrix4();
function frameQ(dir, side) {
  const y = dir.clone().normalize(), x = side.clone().addScaledVector(y, -side.dot(y)).normalize(), z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Quaternion().setFromRotationMatrix(frameM.makeBasis(x, y, z));
}

export class Human {
  constructor(look, { team = -1, marker = false, shadow = true, arms = false, gear = null } = {}) {
    this.look = { ...DEFAULT_LOOK, ...look }; this.team = team; this.armsOnly = arms;
    this.group = new THREE.Group();
    this.phase = Math.random() * 6; this.t = Math.random() * 10; this.speed = 0; this.crouch = 0; this.raise = 0; this.sit = 0; this.pitch = 0;
    this.hasMarker = marker || !!gear; this.gear = gear;
    this.build();
    if (shadow) this.group.add(this.blob = blobShadow());
  }
  build() {
    const base = baseCache[this.look.sex];
    if (this.rig) { this.rig.traverse(o => { if (o.userData.ownGeo) o.geometry.dispose(); }); this.group.remove(this.rig); this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); }
    const rig = cloneRig(base.scene);
    let sk = null; const kill = [];
    rig.traverse(o => { if (o.isSkinnedMesh) { sk = sk || o; kill.push(o); } });
    const skeleton = sk.skeleton, bind = sk.bindMatrix.clone();
    kill.forEach(o => o.removeFromParent());
    this.bones = {}; for (const b of skeleton.bones) this.bones[b.name] = b;
    let only = null;
    if (this.armsOnly) { only = new Set(); skeleton.bones.forEach((b, i) => { if (/^(larm|hand)/.test(b.name)) only.add(i); }); }
    const { geo, mats } = buildGeometry(base, this.look, this.team, only);
    const mesh = new THREE.SkinnedMesh(geo, mats);
    mesh.bind(skeleton, bind);
    mesh.castShadow = false; mesh.receiveShadow = !this.armsOnly; mesh.frustumCulled = false;
    rig.add(mesh);
    if (this.armsOnly) this.addUpperSleeves();
    this.mesh = mesh; this.rig = rig; this.base = base;
    this.restHipY = this.bones.hips.position.y;
    this.l1 = base.rest.thighL.y - base.rest.shinL.y; this.l2 = base.rest.shinL.y - base.rest.footL.y;
    this.height = this.look.sex === 'm' ? 1.74 : 1.63;
    if (this.hasMarker) {
      this.marker?.userData.dispose?.();
      this.marker = this.gear ? this.gear() : makeMarker(this.team);
      const chest = this.bones.chest;
      this.marker.position.copy(base.pose.gun).sub(base.rest.chest);
      chest.add(this.marker);
    }
    this.group.add(rig);
    this.applyArms(0);
    if (this.legs) { const ground = this.legs.ground; this.legs = new Legs(this); this.legs.ground = ground; }
  }
  // 一人称の腕は肘で切れて見えるので、画面の外まで続く袖を前腕につなぐ
  addUpperSleeves() {
    const mat = clothMat(this.look.pattern);
    const col = this.look.pattern !== 'solid' ? new THREE.Color(1, 1, 1) : new THREE.Color(CLOTH_COLORS[this.look.color]);
    for (const s of ['L', 'R']) {
      const back = this.bones['hand' + s].position.clone().normalize().negate();
      const g = new THREE.CylinderGeometry(0.066, 0.05, 0.58, 24, 10, false);
      const p = g.attributes.position, c = new Float32Array(p.count * 3), uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i), w = 1 + Math.sin(y * 70) * 0.025 + Math.sin(y * 23 + p.getX(i) * 40) * 0.03; // 布のしわ
        p.setX(i, p.getX(i) * w); p.setZ(i, p.getZ(i) * w);
        c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
        uv.setXY(i, uv.getX(i) * 0.33, uv.getY(i) * 0.5);
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.ownGeo = true;
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), back);
      m.position.copy(back).multiplyScalar(0.18);
      this.bones['larm' + s].add(m);
    }
  }
  // 動き回る人物に使う。ground(x, z, y) は足元の高さ
  footwork(ground) { this.legs = new Legs(this); this.legs.ground = ground; }
  // 持つ装備に合わせて手の位置を決める(fore が無ければ片手)
  // axis を渡すと、その向きの柄を親指側を先にして握る
  holdAt(grip, fore, axis) {
    const base = this.base.rest, gun = this.base.pose.gun, sL = base.handL.x > 0 ? 1 : -1, V = (x, y, z) => new THREE.Vector3(x, y, z);
    // 一人称は前腕と手だけを描くので、肩を下げて腕が画面の下から出るようにする
    const move = { L: V(-sL * 0.15, -0.24, 0.1), R: fore ? V(-sL * 0.02, -0.08, 0) : V(-sL * 0.09, -0.12, 0.02) };
    const rest = { ...base };
    this.group.updateWorldMatrix(true, true);
    const gq = this.group.getWorldQuaternion(new THREE.Quaternion()), gs = this.group.getWorldScale(new THREE.Vector3());
    for (const s of ['L', 'R']) {
      const bone = this.bones['uarm' + s]; bone.userData.home ||= bone.position.clone();
      bone.position.copy(bone.userData.home); bone.updateWorldMatrix(true, false);
      const to = bone.getWorldPosition(new THREE.Vector3()).add(move[s].clone().multiply(gs).applyQuaternion(gq));
      bone.position.copy(bone.parent.worldToLocal(to));
      for (const n of ['uarm', 'larm', 'hand']) rest[n + s] = base[n + s].clone().add(move[s]);
    }
    const at = q => gun.clone().add(q);
    let wrist = V(-sL * 0.04, 0.02, -0.055), fingers = V(sL * 0.35, -0.2, 1), palm = V(sL, 0, 0);
    if (axis) {
      const d = axis.clone().normalize();
      palm.addScaledVector(d, -palm.dot(d)).normalize();
      fingers = palm.clone().cross(d).multiplyScalar(sL);
      wrist = palm.clone().multiplyScalar(-0.024).addScaledVector(fingers, -0.074).addScaledVector(d, 0.012);
    }
    this.custom = { R: solveArm(rest, 'R', at(grip).add(wrist), V(-sL * 0.6, -1, -0.2), fingers, palm) };
    if (fore) this.custom.L = solveArm(rest, 'L', at(fore).add(V(sL * 0.045, -0.035, -0.06)), V(sL * 0.35, -1, -0.1), V(-sL * 0.5, 0.15, 1), V(-sL * 0.3, 1, 0));
    this.bones.larmL.scale.setScalar(fore ? 1 : 1e-4);
    this.applyArms(0);
  }
  setLook(look, team = this.team) { this.look = { ...this.look, ...look }; this.team = team; this.build(); }

  applyArms(raise) {
    const p = this.base.pose, b = this.bones;
    for (const s of ['L', 'R']) {
      let q = this.custom?.[s] || (this.hasMarker ? p.hold[s] : p.down[s]);
      if (this.sit) q = p.lap[s];
      b['uarm' + s].quaternion.copy(q.u); b['larm' + s].quaternion.copy(q.l); b['hand' + s].quaternion.copy(q.h);
    }
    if (raise > 0) {
      b.uarmL.quaternion.slerp(p.up.u, raise); b.larmL.quaternion.slerp(p.up.l, raise); b.handL.quaternion.slerp(p.up.h, raise);
    }
  }

  // 歩き・走り・しゃがみ・座り・挙手を毎フレーム反映
  animate(dt, speed, { crouch = false, hit = false, pitch = 0, sit = false } = {}) {
    const b = this.bones; this.t += dt;
    this.speed = damp(this.speed, speed, 9, dt); this.crouch = damp(this.crouch, crouch ? 1 : 0, 10, dt);
    this.raise = damp(this.raise, hit ? 1 : 0, 8, dt); this.pitch = damp(this.pitch, pitch, 8, dt);
    this.sit = sit ? 1 : 0;
    const v = this.speed, move = Math.min(1, v / 1.4), run = Math.min(1, Math.max(0, (v - 2.4) / 2.2));
    const br = Math.sin(this.t * 1.7), planted = this.legs && !sit;
    // 足運びを使う人物は、上半身の振りも足の位相に合わせる
    this.phase = planted ? (this.legs.ph - .42) * TAU : this.phase + dt * (v > 0.05 ? 2.2 + v * 1.25 : 0);
    const ph = this.phase, amp = (0.42 + run * 0.36) * move;
    if (planted) {
      b.hips.rotation.y = Math.sin(ph) * 0.07 * move;
      this.legs.update(dt, this.crouch);
    } else {
      let low = 1e9;
      for (const [s, o] of [['L', 0], ['R', Math.PI]]) {
        const sw = Math.sin(ph + o), lift = Math.max(0, Math.cos(ph + o));
        let th = -sw * amp - this.crouch * 0.95, kn = lift * (0.85 + run * 0.6) * move + 0.05 + this.crouch * 1.75;
        if (this.crouch > 0.01 && s === 'R') { th -= this.crouch * -0.25; kn += this.crouch * 0.2; }
        if (sit) { th = -1.5 + (s === 'L' ? 0.04 : -0.03); kn = 1.5; }
        b['thigh' + s].rotation.set(th, 0, 0); b['shin' + s].rotation.set(kn, 0, 0); b['foot' + s].rotation.set(sit ? 0 : -(th + kn) * 0.85, 0, 0);
        low = Math.min(low, this.l1 + this.l2 - (this.l1 * Math.cos(th) + this.l2 * Math.cos(th + kn)));
      }
      b.hips.position.y = sit ? 0.45 + 0.1 : this.restHipY - low + Math.abs(Math.cos(ph)) * 0.022 * move;
      b.hips.rotation.y = Math.sin(ph) * 0.07 * move;
    }
    b.spine.rotation.set(run * 0.16 + this.crouch * 0.28 - this.pitch * 0.45 + (sit ? -0.04 : 0), -Math.sin(ph) * 0.05 * move, 0);
    b.chest.rotation.set(br * 0.012 - this.pitch * 0.45 + run * 0.08, -Math.sin(ph) * 0.06 * move, 0);
    b.neck.rotation.set(-this.crouch * 0.15 - run * 0.12, 0, 0);
    b.head.rotation.set(-this.crouch * 0.1 - this.pitch * 0.05 + Math.sin(this.t * 0.6) * 0.02, move < 0.1 && !this.hasMarker ? Math.sin(this.t * 0.37) * 0.3 : 0, 0);
    this.applyArms(this.raise);
    if (!this.hasMarker && !sit) {
      b.uarmL.rotateX(Math.sin(ph) * 0.4 * move); b.uarmR.rotateX(-Math.sin(ph) * 0.4 * move);
    }
    if (this.marker) this.marker.visible = true;
  }
  dispose() {
    this.group.removeFromParent();
    this.marker?.userData.dispose?.();
    this.mesh.geometry.dispose(); this.mesh.skeleton.dispose();
    this.rig.traverse(o => { if (o.userData.ownGeo) o.geometry.dispose(); });
    if (this.blob) { this.blob.geometry.dispose(); this.blob.material.dispose(); }
  }
}
