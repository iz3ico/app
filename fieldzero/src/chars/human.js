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
  // 持つ装備に合わせて手の位置を決める(fore が無ければ片手)
  holdAt(grip, fore) {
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
    this.custom = { R: solveArm(rest, 'R', at(grip).add(V(-sL * 0.04, 0.02, -0.055)), V(-sL * 0.6, -1, -0.2), V(sL * 0.35, -0.2, 1), V(sL, 0, 0)) };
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
    this.phase += dt * (v > 0.05 ? 2.2 + v * 1.25 : 0);
    const ph = this.phase, amp = (0.42 + run * 0.36) * move;
    const br = Math.sin(this.t * 1.7);
    let low = 1e9;
    const legs = [['L', 0], ['R', Math.PI]];
    for (const [s, o] of legs) {
      const sw = Math.sin(ph + o), lift = Math.max(0, Math.cos(ph + o));
      let th = -sw * amp - this.crouch * 0.95, kn = lift * (0.85 + run * 0.6) * move + 0.05 + this.crouch * 1.75;
      if (this.crouch > 0.01 && s === 'R') { th -= this.crouch * -0.25; kn += this.crouch * 0.2; }
      if (sit) { th = -1.5 + (s === 'L' ? 0.04 : -0.03); kn = 1.5; }
      b['thigh' + s].rotation.x = th; b['shin' + s].rotation.x = kn; b['foot' + s].rotation.x = sit ? 0 : -(th + kn) * 0.85;
      low = Math.min(low, this.l1 + this.l2 - (this.l1 * Math.cos(th) + this.l2 * Math.cos(th + kn)));
    }
    b.hips.position.y = sit ? this.restHipY - this.l1 - 0.0 : this.restHipY - low + Math.abs(Math.cos(ph)) * 0.022 * move;
    if (sit) b.hips.position.y = 0.45 + 0.1;
    b.hips.rotation.y = Math.sin(ph) * 0.07 * move + (this.hasMarker ? -0.0 : 0);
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
