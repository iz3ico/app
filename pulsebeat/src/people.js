// 人物：MakeHuman(CC0)の体・骨・表情から、服・髪・目を付けて組み立て、姿勢と表情を動かす
import * as THREE from 'three';
import { getBuffer, loadImage, rng, damp, clamp } from './util.js';
import { canvasTex, maxAniso } from './materials.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

let META, BIN; const skins = {}; export const roster = {};
export async function loadPeople() {
  const [j, b, ...imgs] = await Promise.all([fetch('a/people.json').then(r => { if (!r.ok) throw new Error('人物データを読み込めません'); return r.json(); }), getBuffer('a/people.bin'), ...['m', 'f', 'o'].map(k => loadImage(`a/skin_${k}.jpg`))]);
  META = j; BIN = b; ['m', 'f', 'o'].forEach((k, i) => { const t = new THREE.Texture(imgs[i]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true; skins[k] = t; });
}
const arr = (T, ref) => new T(BIN, ref[0], ref[1]);

export const LOOKS = {
  haru: { name: '朝倉 陽', skin: 'm', tint: 0xffffff, hair: 0x1c1512, style: 'short', outfit: 'ems', voice: { pitch: 1.05, rate: 1.05, male: true } },
  mizuno: { name: '水野 詩織', skin: 'f', tint: 0xffffff, hair: 0x241712, style: 'pony', outfit: 'ems', voice: { pitch: 1.12, rate: 1.0 } },
  kuroda: { name: '黒田 剛', skin: 'm', tint: 0xf4e4da, hair: 0x2a2826, style: 'crop', outfit: 'chief', voice: { pitch: .72, rate: .95, male: true } },
  arai: { name: '新井 蓮', skin: 'm', tint: 0xfff2ea, hair: 0x3a2618, style: 'messy', outfit: 'ems', voice: { pitch: 1.18, rate: 1.1, male: true } },
  shiraishi: { name: '白石 美咲', skin: 'f', tint: 0xfff6f0, hair: 0x1a1214, style: 'bob', outfit: 'dispatch', voice: { pitch: 1.3, rate: 1.08 } },
  todo: { name: '藤堂 恵一', skin: 'o', tint: 0xf4e4d8, hair: 0x6a6864, style: 'crop', outfit: 'doctor', voice: { pitch: .82, rate: .95, male: true } },
  nurse: { name: '看護師', skin: 'f', tint: 0xfaece4, hair: 0x2a1c14, style: 'bun', outfit: 'nurse', voice: { pitch: 1.15, rate: 1.02 } },
  gran: { name: '山口 ハナ', skin: 'o', tint: 0xffeee4, hair: 0xc6c2bc, style: 'bun', outfit: 'gran', voice: { pitch: .9, rate: .85 } },
  taka: { name: '高瀬 誠', skin: 'm', tint: 0xf2ded0, hair: 0x181210, style: 'short', outfit: 'taka', voice: { pitch: .9, rate: .95, male: true } },
  yui: { name: '結衣', skin: 'f', tint: 0xfff4ee, hair: 0x2c1a12, style: 'long', outfit: 'yui', voice: { pitch: 1.35, rate: 1.05 } },
};
const OUTFITS = {
  ems: { top: 0xc3d2e0, yoke: 0x27406a, bottom: 0x222c44, gloves: 0x6fa8d8, shoes: 0x15161a, boots: true, stripes: true, belt: true },
  chief: { top: 0xc3d2e0, yoke: 0x1c2c4c, bottom: 0x1c2438, gloves: null, shoes: 0x15161a, boots: true, stripes: true, belt: true, badge: 0xd8b24a },
  dispatch: { top: 0x2f4670, yoke: 0x2f4670, bottom: 0x1e2638, gloves: null, shoes: 0x22201e, belt: true },
  doctor: { top: 0x3f7d86, yoke: 0x3f7d86, bottom: 0x3f7d86, gloves: null, shoes: 0xd8d8d4, coat: 0xf1f2f0 },
  nurse: { top: 0x9cc8cf, yoke: 0x9cc8cf, bottom: 0x8ab8c0, gloves: 0x6fa8d8, shoes: 0xe8e8e4 },
  gran: { top: 0x8a5a6a, yoke: 0x8a5a6a, bottom: 0x4a4648, gloves: null, shoes: null },
  taka: { top: 0x5a6a50, yoke: 0x5a6a50, bottom: 0x3a3a40, gloves: null, shoes: null },
  yui: { top: 0xd9b25a, yoke: 0xd9b25a, bottom: 0x32425e, gloves: null, shoes: null },
};

let eyeTex;
function eyeMaterial() {
  eyeTex ||= canvasTex(256, 128, g => { g.fillStyle = '#d9d2cc'; g.fillRect(0, 0, 256, 128); const r = rng(3); g.strokeStyle = 'rgba(170,60,60,.18)'; for (let i = 0; i < 40; i++) { g.beginPath(); const x = r() * 256, y = r() * 128; g.moveTo(x, y); g.lineTo(x + r() * 20 - 10, y + r() * 14 - 7); g.stroke(); }
    // 正面(+Z) は u = 0.25
    const cx = 64, cy = 64; const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 25); gr.addColorStop(0, '#120806'); gr.addColorStop(.35, '#3a1e10'); gr.addColorStop(.85, '#5a3018'); gr.addColorStop(1, '#2a1a14'); g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, 20, 20, 0, 0, 7); g.fill(); g.fillStyle = '#060303'; g.beginPath(); g.ellipse(cx, cy, 8, 8, 0, 0, 7); g.fill(); }, { repeat: false });
  return new THREE.MeshPhysicalMaterial({ map: eyeTex, roughness: .12, clearcoat: 1, clearcoatRoughness: .05, color: 0xdddddd });
}
let strandTex;
function hairMats(color) {
  strandTex ||= canvasTex(256, 256, g => { const r = rng(12); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const x = r() * 256, y = r() * 256, v = 90 + r() * 165 | 0; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = .6 + r() * .9; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + r() * 6 - 3, y + 18, x + r() * 10 - 5, y + 30 + r() * 30); g.stroke(); } }, { srgb: false });
  const c = new THREE.Color(color);
  const base = new THREE.MeshPhysicalMaterial({ color: c.clone().multiplyScalar(.9), roughness: .5, sheen: .5, sheenColor: c.clone().multiplyScalar(2.2), sheenRoughness: .35, side: THREE.DoubleSide, bumpMap: strandTex, bumpScale: 1.4 });
  const fuzz = new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(1.5), roughness: .45, alphaMap: strandTex, alphaTest: .55, side: THREE.DoubleSide });
  for (const m of [base, fuzz]) {
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float hv; varying float vHv; varying vec3 vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHv=hv; vH=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHv; varying vec3 vH;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ float n=fract(sin(dot(floor(vH.xz*900.)+floor(vH.y*240.),vec2(12.9898,78.233)))*43758.5453); if(vHv+(n-.5)*.28<0.03) discard; }');
    };
    m.customProgramCacheKey = () => 'hair';
  }
  return [base, fuzz];
}

function clothMaterial(o, lm) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uL = { value: new THREE.Vector4(lm.waist, lm.chest, lm.shin, o.stripes ? 1 : 0) }; sh.uniforms.uB = { value: o.belt ? 1 : 0 }; sh.uniforms.uY = { value: new THREE.Color(o.yoke) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; attribute float part; varying vec3 vRest; varying float vPart;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest; vPart=part;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; varying float vPart; uniform vec4 uL; uniform float uB; uniform vec3 uY; float refl;
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=dot(i,vec3(1.,57.,113.));
return mix(mix(mix(fract(sin(a)*43758.5),fract(sin(a+1.)*43758.5),f.x),mix(fract(sin(a+57.)*43758.5),fract(sin(a+58.)*43758.5),f.x),f.y),mix(mix(fract(sin(a+113.)*43758.5),fract(sin(a+114.)*43758.5),f.x),mix(fract(sin(a+170.)*43758.5),fract(sin(a+171.)*43758.5),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
refl=0.; float wr=n3(vRest*vec3(22.,46.,22.))*.6+n3(vRest*vec3(60.,90.,60.))*.4; diffuseColor.rgb*=.86+.26*wr;
float torso=step(vPart,.5); float leg=step(.5,vPart)*step(vPart,1.5); float arm=step(1.5,vPart);
if(vRest.y>uL.y+.062-arm*.012) diffuseColor.rgb=uY*(.86+.26*wr);
if(uL.w>.5){ float b=0.; b+=torso*step(abs(vRest.y-uL.y),.019); b+=leg*step(abs(vRest.y-uL.z),.022); b+=arm*step(abs(vRest.y-(uL.y-.04)),.014);
 if(b>0.){ diffuseColor.rgb=vec3(.62,.66,.68); refl=1.; } if(torso*step(abs(vRest.y-uL.y+.031),.008)+leg*step(abs(vRest.y-uL.z-.033),.008)>0.) diffuseColor.rgb=vec3(.85,.32,.06); }
if(uB>.5 && abs(vRest.y-uL.x)<.022 && vPart<1.5){ diffuseColor.rgb=vec3(.025,.027,.032); if(abs(vRest.x)<.03&&vRest.z>.02) diffuseColor.rgb=vec3(.3,.3,.32); }
if(torso>.5 && vRest.z>.03 && abs(vRest.x)<.0045 && vRest.y>uL.x) diffuseColor.rgb*=.4;
if(torso>.5 && vRest.z>.05 && abs(abs(vRest.x)-.085)<.048 && abs(vRest.y-uL.y-.055)<.004) diffuseColor.rgb*=.55;
if(leg>.5 && abs(abs(vRest.x)-.165)<.003) diffuseColor.rgb*=.6;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.24,refl);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.55,refl);');
  };
  m.customProgramCacheKey = () => 'cloth';
  return m;
}

const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
function basis(d, n, out) { const x = v1.copy(d).normalize(), z = v2.crossVectors(x, n).normalize(), y = v3.crossVectors(z, x); return out.makeBasis(x, y, z); }

export class Person {
  constructor(key, { gloves = true, armsOnly = false } = {}) {
    const L = LOOKS[key], C = META.chars[key], o = { ...OUTFITS[L.outfit] }; if (!gloves) o.gloves = null;
    this.armsOnly = armsOnly; this.key = key; this.look = L; this.name = L.name; this.C = C; this.o = o;
    this.group = new THREE.Group(); this.group.name = 'person_' + key;
    const names = META.bones, B = this.B = {}, heads = this.H = C.heads.map(h => new THREE.Vector3(...h)); this.T = C.tails.map(h => new THREE.Vector3(...h));
    this.idx = Object.fromEntries(names.map((n, i) => [n, i]));
    const bones = names.map(n => { const b = new THREE.Bone(); b.name = n; B[n] = b; return b; });
    names.forEach((n, i) => { const p = META.parent[i]; if (p < 0) { bones[i].position.copy(heads[i]); this.group.add(bones[i]); } else { bones[i].position.copy(heads[i]).sub(heads[p]); bones[p].add(bones[i]); } });
    this.bones = bones; this.rootRest = heads[0].clone();
    this._geometry();
    this.group.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(bones));
    if (!armsOnly) { this._eyes(); this._hair(); }
    this._extras();
    this.expr = { smile: 0, sad: 0, serious: 0, surprise: 0 }; this.mood = 'neutral'; this.speaking = 0; this._blink = 2; this._talk = 0; this._t = Math.random() * 10;
    this.anim = 'stand'; this.lookAt = null; this.animT = 0;
    this.pose('stand');
  }
  landmarks() {
    const H = this.H, i = this.idx;
    return { neck: H[i.neck01].y, waist: H[i.root].y + .10, chest: H[i['upperarm01.L']].y - .085, shin: H[i['foot.L']].y + .2, ankle: H[i['foot.L']].y };
  }
  _geometry() {
    const C = this.C, o = this.o, N = META.nv, lm = this.landmarks(), names = META.bones;
    const pq = arr(Int16Array, C.pos), nq = arr(Int8Array, C.nrm), dom = arr(Uint8Array, META.dom), hair = arr(Int8Array, META.hair), uvq = arr(Uint16Array, META.uv);
    const pos = new Float32Array(N * 3), rest = new Float32Array(N * 3), nrm = new Float32Array(N * 3), col = new Float32Array(N * 3), part = new Float32Array(N), uv = new Float32Array(N * 2), cls = new Uint8Array(N), amt = new Float32Array(N);
    const c = { top: new THREE.Color(o.top), yoke: new THREE.Color(o.yoke), bottom: new THREE.Color(o.bottom), glove: new THREE.Color(o.gloves ?? 0), skin: new THREE.Color(1, 1, 1) };
    // 0=肌 1=服 2=足（隠して靴を付ける） 3=手袋
    for (let i = 0; i < N; i++) {
      const x = pq[i * 3] / 8000, y = pq[i * 3 + 1] / 8000, z = pq[i * 3 + 2] / 8000; rest.set([x, y, z], i * 3); uv.set([uvq[i * 2] / 65535, uvq[i * 2 + 1] / 65535], i * 2);
      const n = [nq[i * 3] / 127, nq[i * 3 + 1] / 127, nq[i * 3 + 2] / 127]; nrm.set(n, i * 3);
      const b = names[dom[i]]; let k = 1, color = c.top, infl = .012, pt = 0;
      if (b === 'head' || b === 'jaw' || (b === 'neck01' && y > lm.neck + .012 - Math.max(0, z - .02) * .25)) k = 0;
      else if (b.startsWith('wrist') || b.startsWith('finger')) { if (o.gloves != null) { k = 3; color = c.glove; infl = .0016; } else k = 0; }
      else if (b.startsWith('foot') || (b.startsWith('lowerleg') && y < lm.ankle + (o.boots ? .1 : .035))) { k = o.shoes != null ? 2 : (y < lm.ankle + .035 ? 3 : 1); if (o.shoes == null) { color = k === 3 ? new THREE.Color(0xd8d4cc) : c.bottom; infl = .004; pt = 1; } }
      else if (b.startsWith('upperleg') || b.startsWith('lowerleg') || ((b === 'root' || b === 'spine05') && y < lm.waist)) { color = c.bottom; infl = .013; pt = 1; if (b.startsWith('lowerleg')) infl = .02; }
      else { pt = (b.startsWith('upperarm') || b.startsWith('lowerarm')) ? 2 : 0; if (pt === 0 && y > lm.chest + .075) color = c.yoke; if (pt === 2 && y > lm.chest + .05) color = c.yoke; infl = pt ? .0105 : .017; if (b === 'neck01') infl = .006; if (b.startsWith('lowerarm') && Math.abs(x) > Math.abs(this.H[this.idx['wrist.L']].x) - .05) infl = .007; }
      if (k === 0) color = c.skin; else if (k === 1 && color === c.yoke) color = c.top;
      cls[i] = k; part[i] = pt; col.set([color.r, color.g, color.b], i * 3);
      amt[i] = k === 0 ? 0 : infl;
    }
    const tri = META.tri.map(t => arr(Uint16Array, t));
    // 首まわり：境目の三角は肌側に入れ、服の色は画素ごとに塗ってまっすぐな襟ぐりにする
    for (let t = 0; t < tri[0].length; t += 3) { const v = [tri[0][t], tri[0][t + 1], tri[0][t + 2]]; if (v.some(i => cls[i] === 0) && v.some(i => cls[i] === 1)) for (const i of v) if (cls[i] === 1) amt[i] = .0045; }
    this._dress(rest, nrm, cls, part, tri[0], pos, amt);
    this.lm = lm; this._raw = { pos: rest, nrm, hair, dom };
    const g0 = [], g1 = [], g3 = [];
    for (let t = 0; t < tri[0].length; t += 3) {
      const a = tri[0][t], b = tri[0][t + 1], d = tri[0][t + 2], ks = [cls[a], cls[b], cls[d]];
      if (ks.includes(2)) continue;
      if (this.armsOnly && ![a, b, d].every(v => /^(lowerarm|wrist|finger|upperarm)/.test(names[dom[v]]) && Math.abs(rest[v * 3]) > .2)) continue;
      if (ks.every(k => k === 3)) g3.push(a, b, d); else if (ks.includes(0) && rest[a * 3 + 1] > lm.neck - .08 && Math.abs(rest[a * 3]) < .2) g0.push(a, b, d); else if (ks.filter(k => k === 1).length >= 2) g1.push(a, b, d); else if (ks.includes(3) && ks.includes(1)) g1.push(a, b, d); else g0.push(a, b, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('rest', new THREE.BufferAttribute(rest, 3)); geo.setAttribute('part', new THREE.BufferAttribute(part, 1));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(arr(Uint8Array, META.si)), 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(arr(Uint8Array, META.sw)).map(v => v / 255), 4));
    const t1 = this.armsOnly ? [] : tri[1], t2 = this.armsOnly ? [] : tri[2], idx = [...g0, ...g1, ...g3, ...t1, ...t2]; geo.setIndex(idx);
    let s = 0; [g0.length, g1.length, g3.length, t1.length, t2.length].forEach((len, m) => { geo.addGroup(s, len, m); s += len; });
    // 表情
    this.morphNames = ['talk', 'smile', 'sad', 'serious', 'surprise', 'blink'];
    geo.morphAttributes.position = this.morphNames.map(n => { const M = META.morphs[n], ix = arr(Uint16Array, M.i), d = arr(Int16Array, M.d), a = new Float32Array(N * 3); for (let j = 0; j < ix.length; j++) for (let k = 0; k < 3; k++) a[ix[j] * 3 + k] = d[j * 3 + k] / 20000; return new THREE.BufferAttribute(a, 3); });
    geo.morphTargetsRelative = true;
    const skin = new THREE.MeshPhysicalMaterial({ map: skins[this.look.skin], color: this.look.tint, roughness: .5, sheen: .35, sheenColor: new THREE.Color(0x8a3a2a), sheenRoughness: .5, specularIntensity: .5 });
    const cloth = clothMaterial(this.o, lm);
    { const yoke = new THREE.Color(o.coat ? o.top : o.yoke), ny = lm.neck;
      skin.onBeforeCompile = sh => { sh.uniforms.uY = { value: yoke }; sh.uniforms.uN = { value: ny };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform vec3 uY; uniform float uN; float isCloth;').replace('#include <map_fragment>', '#include <map_fragment>\nisCloth = step(vRest.y, uN+.012-max(0.,vRest.z-.02)*.25) * step(abs(vRest.x),.24) * step(uN-.2,vRest.y); diffuseColor.rgb = mix(diffuseColor.rgb, uY*.95, isCloth);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .84, isCloth);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.-isCloth;'); };
      skin.customProgramCacheKey = () => 'skin'; }
    const glove = new THREE.MeshPhysicalMaterial({ color: o.gloves ?? 0xd8d4cc, roughness: o.gloves != null ? .36 : .9, sheen: .2 });
    const teeth = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: .3 }), tongue = new THREE.MeshStandardMaterial({ color: 0x8a3a40, roughness: .5 });
    this.materials = { skin, cloth, glove };
    const mesh = this.mesh = new THREE.SkinnedMesh(geo, [skin, cloth, glove, teeth, tongue]); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.morphTargetInfluences = this.morphNames.map(() => 0);
    this.group.add(mesh);
  }
  // 体の形を服の形にする：ならして、胴・袖・ズボンに最低の太さを持たせ、法線を計算し直す
  _dress(rest, nrm, cls, part, tri, pos, amt) {
    const N = META.nv, H = this.H, ix = this.idx, lm = this.landmarks(), wid = new Int32Array(N), map = new Map(), list = [];
    for (let i = 0; i < N; i++) { const k = `${rest[i * 3]},${rest[i * 3 + 1]},${rest[i * 3 + 2]}`; let w = map.get(k); if (w === undefined) { w = list.length; map.set(k, w); list.push(i); } wid[i] = w; }
    const M = list.length, nb = Array.from({ length: M }, () => new Set());
    for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = wid[tri[t + e]], b = wid[tri[t + (e + 1) % 3]]; nb[a].add(b); nb[b].add(a); }
    let P = list.map(i => new THREE.Vector3(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]));
    for (let it = 0; it < 7; it++) P = P.map((p, w) => { const i = list[w]; if (cls[i] !== 1 || !nb[w].size) return p; const a = new THREE.Vector3(); for (const j of nb[w]) a.add(P[j]); return p.clone().lerp(a.multiplyScalar(1 / nb[w].size), .55); });
    // 胴の断面の大きさ
    let ax = .13, zf = .08, zb = -.08; for (let w = 0; w < M; w++) { const i = list[w]; if (part[i] === 0 && cls[i] === 1 && Math.abs(P[w].y - (lm.chest - .03)) < .03 && Math.abs(P[w].x) < .2) { zf = Math.max(zf, P[w].z); zb = Math.min(zb, P[w].z); ax = Math.max(ax, Math.abs(P[w].x)); } }
    const cz = (zf + zb) / 2, bz = (zf - zb) / 2;
    const seg = (p, a, b, out) => { const d = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(d) / d.lengthSq(), 0, 1); out.copy(a).addScaledVector(d, t); return t; };
    const c = new THREE.Vector3(), c2 = new THREE.Vector3();
    for (let w = 0; w < M; w++) {
      const i = list[w]; if (cls[i] !== 1) continue; const p = P[w], s = p.x > 0 ? 'L' : 'R';
      if (part[i] === 0 && p.y < lm.chest + .09 && p.y > lm.waist - .06) {
        const waist = clamp((p.y - lm.waist) / (lm.chest - lm.waist), 0, 1), A = ax * (.9 + .1 * waist), B = bz * (.9 + .1 * waist), e = Math.hypot(p.x / A, (p.z - cz) / B), fade = clamp((lm.chest + .09 - p.y) / .07, 0, 1);
        if (e < .95 && e > .2) { const f = 1 + (.95 / e - 1) * .8 * fade; p.x *= f; p.z = cz + (p.z - cz) * f; }
      } else if (part[i] === 1 || part[i] === 2) {
        const leg = part[i] === 1, A = H[ix[(leg ? 'upperleg01.' : 'upperarm01.') + s]], B = H[ix[(leg ? 'lowerleg01.' : 'lowerarm01.') + s]], C = H[ix[(leg ? 'foot.' : 'wrist.') + s]];
        const t1 = seg(p, A, B, c), t2 = seg(p, B, C, c2); let q = c, t = t1 * .5; if (p.distanceToSquared(c2) < p.distanceToSquared(c)) { q = c2; t = .5 + t2 * .5; }
        const rmin = leg ? (t < .5 ? .09 - t * .04 : .07 - (t - .5) * .012) : (t < .5 ? .054 - t * .012 : .048 - (t - .5) * .026);
        const d = p.distanceTo(q); if (d < rmin && d > .001 && !(leg && p.y > lm.waist - .12)) p.sub(q).multiplyScalar(1 + (rmin / d - 1) * .85).add(q);
      }
    }
    // 女性の胸元は上着の厚みでなだらかに
    if (this.look.skin === 'f' || this.key === 'gran') for (let w = 0; w < M; w++) { const i = list[w], p = P[w]; if (cls[i] !== 1 || part[i] !== 0 || p.z <= cz) continue; const f = clamp(1 - Math.abs(p.y - lm.chest) / .13, 0, 1); p.z = cz + (p.z - cz) * (1 - .2 * Math.sin(f * Math.PI / 2)); }
    // 法線
    const Nn = P.map(() => new THREE.Vector3()), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let t = 0; t < tri.length; t += 3) { const i = wid[tri[t]], j = wid[tri[t + 1]], k = wid[tri[t + 2]]; a.subVectors(P[j], P[i]); b.subVectors(P[k], P[i]); a.cross(b); Nn[i].add(a); Nn[j].add(a); Nn[k].add(a); }
    Nn.forEach(n => n.normalize());
    for (let i = 0; i < N; i++) {
      const w = wid[i];
      if (cls[i] === 1 || cls[i] === 3) { const n = Nn[w].lengthSq() > .5 ? Nn[w] : a.set(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]); nrm.set([n.x, n.y, n.z], i * 3); }
      const e = amt[i]; pos.set([P[w].x + nrm[i * 3] * e, P[w].y + nrm[i * 3 + 1] * e, P[w].z + nrm[i * 3 + 2] * e], i * 3);
    }
  }
  _attach(bone, obj) { const i = this.idx[bone]; obj.position.sub(this.H[i]); this.bones[i].add(obj); return obj; }
  _eyes() {
    const m = eyeMaterial(), g = new THREE.SphereGeometry(.0138, 20, 14); this.eyes = [];
    for (const e of this.C.eyes) { const s = new THREE.Mesh(g, m); s.position.set(e[0], e[1], e[2] - .0016); this._attach('head', s); this.eyes.push(s); }
  }
  _hair() {
    const { pos, nrm, hair } = this._raw, st = this.look.style, [hm, fz] = hairMats(this.look.hair), N = META.nv, r = rng(this.key.length * 31);
    const thick = { short: .023, crop: .011, messy: .022, pony: .021, bob: .026, long: .026, bun: .022 }[st];
    const tri = arr(Uint16Array, META.tri[0]);
    const top = this.C.height, mk = k => {
      const p = new Float32Array(N * 3), uv = new Float32Array(N * 2);
      for (let i = 0; i < N; i++) {
        const h = Math.max(0, hair[i] / 127), x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
        const noise = Math.sin(x * 190) * Math.cos(z * 170 + y * 90), e = .0008 + Math.pow(h, .65) * thick * k * (1 + noise * (st === 'messy' ? .45 : .14)) * (st === 'short' || st === 'messy' || st === 'crop' ? .55 + .45 * clamp((y - top + .12) / .1, 0, 1) : 1);
        p.set([x + nrm[i * 3] * e, y + nrm[i * 3 + 1] * e, z + nrm[i * 3 + 2] * e], i * 3);
        uv.set([Math.atan2(x, z) * 1.6, (top - y) * 6 + Math.hypot(x, z) * 1.5], i * 2);
      }
      const idx = []; for (let t = 0; t < tri.length; t += 3) { const a = tri[t], b = tri[t + 1], c = tri[t + 2]; if (Math.max(hair[a], hair[b], hair[c]) > -20 && pos[a * 3 + 1] > this.lm.neck) idx.push(a, b, c); }
      const hv = new Float32Array(N); for (let i = 0; i < N; i++) hv[i] = hair[i] / 127;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('hv', new THREE.BufferAttribute(hv, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    const add = (g, m) => { if (!g.attributes.hv) g.setAttribute('hv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); const s = new THREE.Mesh(g, m); s.castShadow = true; this._attach('head', s); return s; };
    add(mk(1), hm); add(mk(1.22), fz);
    // 頭の中心と半径の目安
    const headTop = top, eyeY = this.C.eyes[0][1], cz = this.C.eyes[0][2] - .085;
    const tubeHair = (pts, r0, r1) => { const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg = 24, rad = 14, g = new THREE.TubeGeometry(curve, seg, 1, rad, false), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
      for (let i = 0; i <= seg; i++) { curve.getPointAt(i / seg, c); const rr = r0 + (r1 - r0) * (i / seg); const belly = 1 + Math.sin(Math.PI * i / seg) * .5; for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(rr * belly * (1 + Math.sin(j * 4.3) * .12)).add(c); p.setXYZ(k, v.x, v.y, v.z); } } g.computeVertexNormals(); add(g, hm); add(g.clone(), fz); };
    if (st === 'pony') tubeHair([[0, eyeY + .06, cz - .08], [0, eyeY + .04, cz - .14], [0, eyeY - .06, cz - .15], [0, eyeY - .17, cz - .12]], .026, .006);
    if (st === 'bun') { const g = new THREE.SphereGeometry(.043, 18, 14); g.scale(1.1, .9, .85); g.translate(0, eyeY + .0, cz - .105); add(g, hm); }
    if (st === 'bob' || st === 'long') {
      const low = st === 'long' ? eyeY - .27 : eyeY - .105, g = new THREE.CylinderGeometry(1, 1, 1, 36, 10, true, Math.PI * .42, Math.PI * 1.16), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = .5 - p.getY(i), z = p.getZ(i); const y = eyeY + .055 + (low - eyeY - .055) * t; const R = .094 + Math.sin(t * 2.6) * .012 - (t > .8 ? (t - .8) * .08 : 0); p.setXYZ(i, x * R * .98, y + Math.sin(x * 40) * .004, cz + z * R * 1.04 - t * (st === 'long' ? .02 : 0)); }
      g.computeVertexNormals(); add(g, hm); const g2 = g.clone(); g2.translate(0, 0, -.003); add(g2, fz);
    }
  }
  _extras() {
    const o = this.o, H = this.H, i = this.idx, lm = this.lm;
    const std = (c, r = .6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    const put = (bone, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const s = new THREE.Mesh(geo, mat); s.position.set(x, y, z); s.rotation.set(rx, ry, rz); s.castShadow = true; this._attach(bone, s); return s; };
    if (o.shoes != null && !this.armsOnly) for (const s of ['L', 'R']) {
      const f = H[i['foot.' + s]], m = std(o.shoes, .38), sole = std(0x1a1a1c, .8), sx = f.x;
      put('foot.' + s, new RoundedBoxGeometry(.104, .082, .245, 4, .038), m, sx, .052, f.z + .058);
      put('foot.' + s, new RoundedBoxGeometry(.11, .026, .262, 2, .012), sole, sx, .013, f.z + .06);
      put('foot.' + s, new THREE.CylinderGeometry(o.boots ? .062 : .05, o.boots ? .055 : .048, o.boots ? .14 : .05, 16), m, sx, o.boots ? .14 : .09, f.z + .002);
      if (o.boots) for (let k = 0; k < 4; k++) put('foot.' + s, new THREE.BoxGeometry(.055, .006, .008), std(0x55585e, .5), sx, .094 + k * .002, f.z + .07 + k * .022);
    }
    // 襟と袖口（服と肌の境目を隠す）
    const nk = H[i.neck01], rest = this._raw.pos;
    const ring = (y) => { let n = 0, cz = 0; const pts = []; for (let v = 0; v < META.nv; v++) if (Math.abs(rest[v * 3 + 1] - y) < .012 && Math.abs(rest[v * 3]) < .085 && Math.abs(rest[v * 3 + 2] - nk.z) < .11) { pts.push(v); cz += rest[v * 3 + 2]; n++; } cz /= n || 1; let rx = .04, rz = .04; for (const v of pts) { rx = Math.max(rx, Math.abs(rest[v * 3])); rz = Math.max(rz, Math.abs(rest[v * 3 + 2] - cz)); } return { cz, rx: Math.min(rx, .075), rz: Math.min(rz, .075) }; };
    if (!this.armsOnly) {
      const y = this.lm.neck + .018, R = ring(y), col = new THREE.MeshStandardMaterial({ color: o.coat ?? o.yoke, roughness: .8, side: THREE.DoubleSide });
      const g = new THREE.CylinderGeometry(1.06, 1.42, .046, 32, 2, true, .42, Math.PI * 2 - .84); g.scale(R.rx + .004, 1, R.rz + .006);
      const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) - Math.max(0, p.getZ(k)) * .42); g.computeVertexNormals();
      put('spine01', g, col, 0, y - .006, R.cz);
    }
    for (const s of ['L', 'R']) {
      const w = H[i['wrist.' + s]], e = H[i['lowerarm01.' + s]], d = w.clone().sub(e).normalize(), c = w.clone().addScaledVector(d, -.022);
      let r = 0, n = 0; const q = new THREE.Vector3(); for (let v = 0; v < META.nv; v++) { q.set(rest[v * 3], rest[v * 3 + 1], rest[v * 3 + 2]).sub(c); if (Math.abs(q.dot(d)) < .012 && q.length() < .06) { r += q.addScaledVector(d, -q.dot(d)).length(); n++; } }
      r = n ? r / n : .028;
      const m = put('lowerarm01.' + s, new THREE.CylinderGeometry(r + .0085, r + .014, .045, 20, 1, true), new THREE.MeshStandardMaterial({ color: o.coat ?? o.top, roughness: .82, side: THREE.DoubleSide }), c.x, c.y, c.z);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().negate());
    }
    if (o.coat && !this.armsOnly) {
      const cm = new THREE.MeshStandardMaterial({ color: o.coat, roughness: .7, side: THREE.DoubleSide });
      const g = new THREE.CylinderGeometry(.165, .21, .42, 28, 4, true, .28, Math.PI * 2 - .56); g.scale(1.05, 1, .78); put('root', g, cm, 0, lm.waist - .2, -.012);
      const g2 = new THREE.CylinderGeometry(.19, .165, .34, 28, 4, true, .2, Math.PI * 2 - .4); g2.scale(1.02, 1, .72); put('spine03', g2, cm, 0, lm.chest - .09, -.012);
    }
    if (o.stripes && !this.armsOnly) {
      const card = canvasTex(256, 64, g => { g.fillStyle = '#20345a'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#fff'; g.font = 'bold 34px "Hiragino Sans","Noto Sans JP",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(this.name.split(' ')[0] + '　救急', 128, 34); }, { repeat: false });
      put('spine01', new THREE.PlaneGeometry(.078, .02), new THREE.MeshStandardMaterial({ map: card, roughness: .6 }), .07, lm.chest + .04, H[i.spine01].z + .175);
      put('spine01', new RoundedBoxGeometry(.04, .09, .03, 2, .008), std(0x14161a, .4), -.1, lm.chest + .06, .11);
      const bk = canvasTex(512, 128, g => { g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 512, 128); g.fillStyle = '#1c2c4c'; g.font = 'bold 74px "Hiragino Sans","Noto Sans JP",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('東雲救急', 256, 64); }, { repeat: false });
      put('spine01', new THREE.PlaneGeometry(.24, .06), new THREE.MeshStandardMaterial({ map: bk, transparent: true }), 0, lm.chest + .03, -.142, 0, Math.PI);
    }
  }
  // ---- 姿勢 ----
  _parentQ(b, out) { out.identity(); const chain = []; let p = b.parent; while (p && p.isBone) { chain.push(p); p = p.parent; } for (let k = chain.length - 1; k >= 0; k--) out.multiply(chain[k].quaternion); return out; }
  _rest(name) { const i = this.idx[name]; const next = { 'upperarm01': 'lowerarm01', 'lowerarm01': 'wrist', 'wrist': 'finger3-1', 'upperleg01': 'lowerleg01', 'lowerleg01': 'foot', 'clavicle': 'upperarm01' }; const [b, s] = name.split('.'); return (next[b] ? this.H[this.idx[next[b] + '.' + s]] : this.T[i]).clone().sub(this.H[i]).normalize(); }
  aim(name, x, y, z) { const b = this.B[name]; const d = v1.set(x, y, z).normalize(); q1.setFromUnitVectors(this._rest(name), d); b.quaternion.copy(this._parentQ(b, q2).invert()).multiply(q1); return this; }
  orient(name, dir, normal) {
    const b = this.B[name], s = name.slice(-1), w = this.H[this.idx['wrist.' + s]];
    const rd = this._rest(name); const a = this.H[this.idx['finger2-1.' + s]].clone().sub(w), c = this.H[this.idx['finger5-1.' + s]].clone().sub(w);
    const rn = new THREE.Vector3().crossVectors(a, c).normalize(); if (s === 'R') rn.negate(); // 手のひら側
    basis(rd, rn, m1); basis(dir, normal, m2); q1.setFromRotationMatrix(m2.multiply(m1.transpose()));
    b.quaternion.copy(this._parentQ(b, q2).invert()).multiply(q1); return this;
  }
  curl(s, amt, thumb = amt * .6) {
    const w = this.H[this.idx['wrist.' + s]], a = this.H[this.idx['finger2-1.' + s]].clone().sub(w), c = this.H[this.idx['finger5-1.' + s]].clone().sub(w), n = new THREE.Vector3().crossVectors(a, c).normalize(); if (s === 'R') n.negate();
    for (let f = 1; f <= 5; f++) for (let j = 1; j <= 3; j++) { const name = `finger${f}-${j}.${s}`, d = this.T[this.idx[name]].clone().sub(this.H[this.idx[name]]).normalize(); const axis = new THREE.Vector3().crossVectors(d, n).normalize(); this.B[name].quaternion.setFromAxisAngle(axis, (f === 1 ? thumb * .6 : amt * (j === 1 ? .8 : 1.1)) * (1 + (f - 3) * .06)); }
    return this;
  }
  // 手首を target（人物の座標）へ届かせる
  reach(s, target, hint) {
    const i = this.idx, ua = 'upperarm01.' + s, la = 'lowerarm01.' + s;
    this.group.updateWorldMatrix(true, false); this.bones[0].updateMatrixWorld(true);
    const inv = m1.copy(this.group.matrixWorld).invert(), S = this.B[ua].getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const l1 = this.H[i['lowerarm01.' + s]].distanceTo(this.H[i[ua]]), l2 = this.H[i['wrist.' + s]].distanceTo(this.H[i['lowerarm01.' + s]]);
    const to = target.clone().sub(S); let d = to.length(); d = clamp(d, Math.abs(l1 - l2) + .01, l1 + l2 - .002); to.normalize();
    const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const h = hint.clone().addScaledVector(to, -hint.dot(to)).normalize();
    const elbow = S.clone().addScaledVector(to, Math.cos(a) * l1).addScaledVector(h, Math.sin(a) * l1);
    const e = elbow.clone().sub(S); this.aim(ua, e.x, e.y, e.z); const f = S.clone().addScaledVector(to, d).sub(elbow); this.aim(la, f.x, f.y, f.z);
    return this;
  }
  resetPose() { for (const b of this.bones) b.quaternion.identity(); this.bones[0].position.copy(this.rootRest); }
  pose(kind, t = 0) {
    this.anim = kind; this.resetPose(); const R = this.bones[0];
    const legs = () => { for (const [s, x] of [['L', 1], ['R', -1]]) { this.aim('upperleg01.' + s, x * .035, -1, 0); this.aim('lowerleg01.' + s, x * .02, -1, -.02); this.B['foot.' + s].quaternion.copy(this._parentQ(this.B['foot.' + s], q2).invert()); } };
    const arms = (spread = .16, fwd = .12) => { for (const [s, x] of [['L', 1], ['R', -1]]) { this.aim('upperarm01.' + s, x * spread, -1, -.02); this.aim('lowerarm01.' + s, x * .07, -1, fwd); this.orient('wrist.' + s, new THREE.Vector3(x * .02, -1, .1), new THREE.Vector3(-x, 0, 0)); this.curl(s, .25); } };
    if (kind === 'stand' || kind === 'walk') { legs(); arms(); }
    else if (kind === 'sit') {
      for (const [s, x] of [['L', 1], ['R', -1]]) { this.aim('upperleg01.' + s, x * .12, -.06, 1); this.aim('lowerleg01.' + s, x * .02, -1, .06); this.B['foot.' + s].quaternion.copy(this._parentQ(this.B['foot.' + s], q2).invert()); this.aim('upperarm01.' + s, x * .14, -1, .18); this.aim('lowerarm01.' + s, -x * .1, -.35, 1); this.orient('wrist.' + s, new THREE.Vector3(-x * .2, -.15, 1), new THREE.Vector3(0, -1, 0)); this.curl(s, .2); }
      R.position.y = this.lm.ankle + (this.H[this.idx['lowerleg01.L']].y - this.H[this.idx['foot.L']].y) + .05;
    } else if (kind === 'kneel' || kind === 'care') {
      const thigh = this.H[this.idx['upperleg01.L']].distanceTo(this.H[this.idx['lowerleg01.L']]);
      for (const [s, x] of [['L', 1], ['R', -1]]) { this.aim('upperleg01.' + s, x * .16, -.93, .36); this.aim('lowerleg01.' + s, x * .02, -.12, -1); this.aim('foot.' + s, 0, -.3, -1); }
      R.position.y = thigh * .93 + .09; R.position.z = -.1;
      this.aim('spine05', 0, 1, .32);
      for (const [s, x] of [['L', 1], ['R', -1]]) { if (kind === 'care') { this.reach(s, new THREE.Vector3(x * .09, R.position.y - .1, .34), new THREE.Vector3(x, -.2, -.3)); this.orient('wrist.' + s, new THREE.Vector3(-x * .35, -.35, .87), new THREE.Vector3(0, -1, 0)); } else { this.aim('upperarm01.' + s, x * .14, -1, .1); this.aim('lowerarm01.' + s, -x * .18, -.55, .8); this.orient('wrist.' + s, new THREE.Vector3(-x * .2, -.4, 1), new THREE.Vector3(0, -1, 0)); } this.curl(s, .35); }
    } else if (kind === 'lie') {
      for (const [s, x] of [['L', 1], ['R', -1]]) { this.aim('upperleg01.' + s, x * .045, -1, 0); this.aim('lowerleg01.' + s, x * .02, -1, 0); this.aim('foot.' + s, x * .25, -.55, .8); this.aim('upperarm01.' + s, x * .2, -1, 0); this.aim('lowerarm01.' + s, x * .09, -1, .03); this.orient('wrist.' + s, new THREE.Vector3(x * .05, -1, .05), new THREE.Vector3(-x, 0, -.3)); this.curl(s, .45); }
    }
    this.animT = t; this._base = this.bones.map(b => b.quaternion.clone()); this._baseY = R.position.y;
    return this;
  }
  setMood(m) { this.mood = m; }
  update(dt, camPos) {
    this._t += dt; const t = this._t, inf = this.mesh.morphTargetInfluences;
    // 表情
    for (const k in this.expr) this.expr[k] = damp(this.expr[k], this.mood === k ? 1 : 0, 6, dt);
    this._talk = damp(this._talk, this.speaking > 0 ? clamp(.35 + Math.sin(t * 17) * .35 + Math.sin(t * 29 + 1) * .3, 0, 1) : 0, 22, dt);
    if (this.speaking > 0) this.speaking -= dt;
    this._blink -= dt; if (this._blink < -.14) this._blink = 1.5 + Math.random() * 4;
    const bl = this._blink < 0 ? Math.sin(-this._blink / .14 * Math.PI) : 0;
    inf[0] = this._talk; inf[1] = this.expr.smile; inf[2] = this.expr.sad; inf[3] = this.expr.serious; inf[4] = this.expr.surprise; inf[5] = this.closed ? 1 : bl;
    if (!this._base) return;
    const B = this.B, base = this._base, ix = this.idx;
    const off = (n, x, y, z) => { q1.setFromEuler(new THREE.Euler(x, y, z)); B[n].quaternion.copy(base[ix[n]]).multiply(q1); };
    const br = Math.sin(t * 1.55);
    off('spine03', br * .012, 0, Math.sin(t * .43) * .008);
    off('clavicle.L', 0, 0, br * .012); off('clavicle.R', 0, 0, -br * .012);
    if (this.anim === 'walk') {
      this.animT += dt * 6.2; const p = this.animT, sw = Math.sin(p);
      for (const [s, x] of [['L', 1], ['R', -1]]) { off('upperleg01.' + s, -sw * x * .5, 0, 0); off('lowerleg01.' + s, Math.max(0, Math.sin(p * 1 + (x > 0 ? 1.9 : 5.04))) * .8, 0, 0); off('upperarm01.' + s, sw * x * .32, 0, 0); }
      this.bones[0].position.y = this._baseY + Math.abs(Math.cos(p)) * .028 - .012;
    } else if (this.speaking > 0 && this.anim === 'stand') {
      off('lowerarm01.R', -.55 - Math.sin(t * 2.3) * .2, 0, Math.sin(t * 1.7) * .12); off('upperarm01.R', -.12, 0, 0);
    } else if (this.anim === 'stand') { off('lowerarm01.R', 0, 0, 0); off('upperarm01.R', 0, 0, br * .006); }
    // 視線と首
    let yaw = 0, pitch = 0;
    if (this.lookAt !== false && camPos && this.anim !== 'lie') {
      const hp = B.head.getWorldPosition(v1), to = v2.copy(camPos).sub(hp);
      if (to.length() < 6) { const fwd = v3.set(0, 0, 1).applyQuaternion(this.group.quaternion); yaw = Math.atan2(to.x, to.z) - Math.atan2(fwd.x, fwd.z); yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); if (Math.abs(yaw) > 1.7) yaw = 0; yaw = clamp(yaw, -.9, .9); pitch = clamp(-Math.atan2(to.y, Math.hypot(to.x, to.z)), -.4, .45); }
    }
    this.yaw = damp(this.yaw || 0, yaw, 4, dt); this.pitch = damp(this.pitch || 0, pitch, 4, dt);
    if (this.anim !== 'lie') { const nod = this.speaking > 0 ? Math.sin(t * 3.1) * .035 : 0; off('neck01', this.pitch * .35, this.yaw * .35, 0); off('head', this.pitch * .5 + nod - (this.anim === 'care' || this.anim === 'kneel' ? .1 : 0), this.yaw * .5, Math.sin(t * .6) * .015); for (const e of this.eyes) e.rotation.set(this.pitch * .2, this.yaw * .25, 0); }
  }
  dispose() { this.group.removeFromParent(); this.mesh.geometry.dispose(); }
}
