/* ========== サンタ・ソリ・トナカイ（原画の配色と形に合わせる） ========== */
function velvetTex() {
  const [c, g] = mkCanvas(256, 256); g.fillStyle = '#c9151d'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = 4 + Math.random() * 18, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, Math.random() < .5 ? 'rgba(255,70,60,.16)' : 'rgba(90,0,12,.18)'); gr.addColorStop(1, 'rgba(160,10,20,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  return canvasTex(c, .5);
}
const SM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0, emissive: 0x000000 });
const GOLD = new THREE.MeshStandardMaterial({ color: 0xf0b25a, roughness: .3, metalness: .92, envMapIntensity: 1.1, emissive: 0x1c0f03 });
let VELVET;
/* 自分の色で少しだけ光らせ、夜でも原画の色が読めるようにする */
function selfLit(mat, k) {
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${k.toFixed(3)};`); };
  mat.customProgramCacheKey = () => 'selfLit' + k;
  return mat;
}
selfLit(SM, .07);

const RED = 0xe3262b, FUR = 0xf6f4f2, SKIN = 0xf2b89a, BLACK = 0x18151a;

function sleighShape() {
  // 側面の輪郭（x=前後。+が前）
  const s = new THREE.Shape();
  s.moveTo(-2.25, 1.95);
  s.bezierCurveTo(-1.75, 2.02, -1.45, 1.45, -.75, 1.3);
  s.bezierCurveTo(-.1, 1.16, .55, 1.2, .95, 1.55);
  s.bezierCurveTo(1.2, 1.9, 1.5, 2.02, 1.78, 1.78);
  s.bezierCurveTo(1.95, 1.3, 1.75, .75, 1.2, .55);
  s.lineTo(-1.35, .5);
  s.bezierCurveTo(-2.0, .6, -2.4, 1.3, -2.25, 1.95);
  return s;
}
function buildSleigh() {
  const g = new THREE.Group();
  VELVET = selfLit(new THREE.MeshStandardMaterial({ map: velvetTex(), roughness: .8 }), .1);
  const shape = sleighShape();
  const sideGeo = new THREE.ExtrudeGeometry(shape, { depth: .14, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2, curveSegments: 16 });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(sideGeo, VELVET); m.rotation.y = -Math.PI / 2; m.position.x = s * 1.02 + .07; m.castShadow = true; g.add(m);
  }
  // 床・背・前板
  const panels = [[2.0, .16, 2.6, 0, .58, -.05, 0], [2.0, 1.35, .14, 0, 1.22, -2.02, -.3], [2.0, 1.2, .14, 0, 1.12, 1.62, .26]];
  for (const [w, h, d, x, y, z, rx] of panels) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, .06), VELVET); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); }
  const goldParts = [];
  const rim = [[-2.25, 1.95], [-1.82, 1.86], [-1.3, 1.45], [-.75, 1.3], [-.05, 1.21], [.55, 1.3], [.95, 1.56], [1.35, 1.92], [1.78, 1.82], [1.98, 1.5], [1.8, 1.28], [1.58, 1.34], [1.56, 1.56], [1.7, 1.6]];
  const geoT = (pts, r, seg = 48) => { const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); return new THREE.TubeGeometry(cv, seg, r, 8, false); };
  for (const s of [-1, 1]) {
    goldParts.push(geoT(rim.map(([z, y]) => [s * 1.07, y, z]), .11, 90));
    goldParts.push(geoT([[-2.25, 1.95], [-2.34, 1.45], [-2.02, .8], [-1.35, .5], [1.2, .52], [1.75, .78]].map(([z, y]) => [s * 1.09, y, z]), .075));
    // ランナー（前が渦巻き）
    goldParts.push(geoT([[-2.55, .0], [-1.6, -.08], [0, -.1], [1.3, -.08], [2.15, .12], [2.55, .55], [2.42, .98], [2.05, 1.02], [1.9, .76], [2.02, .58], [2.2, .66]].map(([z, y]) => [s * 1.12, y, z]), .12, 90));
    for (const z of [-1.3, .9]) goldParts.push(geoT([[s * 1.12, -.08, z], [s * 1.02, .3, z + .08], [s * .92, .58, z + .12]], .09, 8));
    const k = new THREE.SphereGeometry(.15, 12, 8); k.translate(s * 1.07, 1.95, -2.27); goldParts.push(k);
    const e = new THREE.SphereGeometry(.14, 10, 8); e.translate(s * 1.12, 0, -2.6); goldParts.push(e);
  }
  for (const [y, z] of [[1.95, -2.27], [1.8, 1.82], [.55, 1.7]]) goldParts.push(geoT([[-1.07, y, z], [0, y + .03, z - .02], [1.07, y, z]], .085, 10));
  const gold = new THREE.Mesh(mergeGeometries(goldParts), GOLD); gold.castShadow = true; g.add(gold);

  // プレゼントの袋と箱（後ろに山積み）
  const pile = new THREE.Group(); pile.position.set(0, .9, -1.35);
  const cols = [[0x39b54a, 0xffe24a], [0xf28a1e, 0x2e63d8], [0x2e63d8, 0xffffff], [0xd83a8f, 0xffe9a0], [0xffd23f, 0xd9263c], [0x22b8b0, 0xffffff]];
  const spots = [[-.55, 0, .1, .62], [.15, .02, .15, .7], [.62, -.02, -.15, .55], [-.25, .5, -.15, .55], [.35, .56, -.1, .5], [-.6, .35, -.35, .46], [.05, .95, -.2, .4]];
  spots.forEach(([x, y, z, s], i) => { const b = giftMesh(cols[i % 6][0], cols[i % 6][1], s); b.position.set(x, y, z); b.rotation.set(Math.sin(i * 3) * .3, i * 1.7, Math.cos(i * 5) * .25); pile.add(b); });
  g.add(pile);
  return { group: g, pile };
}
const giftGeoCache = new Map();
function giftMesh(c1, c2, s) {
  const key = c1 + ',' + c2;
  let geo = giftGeoCache.get(key);
  if (!geo) {
    const a = new Acc();
    a.add(part(new RoundedBoxGeometry(1, 1, 1, 2, .08), c1));
    a.box(c2, 0, 0, 0, .18, 1.03, 1.03); a.box(c2, 0, 0, 0, 1.03, 1.03, .18);
    for (const sgn of [-1, 1]) a.put(new THREE.TorusGeometry(.17, .065, 6, 12), c2, sgn * .16, .62, 0, 1, 1, 1, 0, -.3, sgn * .6);
    a.sph(c2, 0, .55, 0, .1);
    giftGeoCache.set(key, geo = a.geo());
  }
  const m = new THREE.Mesh(geo, SM); m.scale.setScalar(s); m.castShadow = true; return m;
}

function buildSanta() {
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  const b = new Acc();
  b.add(lathe([[0, 0], [.62, 0], [.66, .25], [.6, .65], [.5, 1.0], [.3, 1.22], [0, 1.28]], RED, 0, 0, 0, 20, 1, .92));
  b.put(new THREE.TorusGeometry(.63, .11, 8, 28), FUR, 0, .06, 0, 1, .92, 1, 0, Math.PI / 2);
  b.put(new THREE.TorusGeometry(.625, .075, 6, 28), BLACK, 0, .42, 0, 1, .9, 1, 0, Math.PI / 2);
  b.box(0xf2b53c, 0, .42, .58, .26, .2, .06);
  for (const s of [-1, 1]) {
    b.add(capsule([s * .34, .12, .15], [s * .42, .02, .7], .2, RED));
    b.add(capsule([s * .42, 0, .74], [s * .44, -.34, .92], .19, BLACK));
  }
  const bm = b.mesh(SM); body.add(bm);
  // 腕は肩を支点に動かす
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * .5, .92, .02);
    const a = new Acc();
    a.add(capsule([0, 0, 0], [s * .2, -.3, .28], .17, RED, .15));
    a.add(capsule([s * .2, -.3, .28], [s * .02, -.28, .68], .15, RED));
    a.put(new THREE.TorusGeometry(.14, .07, 6, 14), FUR, s * .03, -.28, .66, 1, 1, 1, 0, 0, 0);
    a.sph(0xc51b26, s * .0, -.28, .82, .15, .14, .18, false);
    arm.add(a.mesh(SM)); body.add(arm); arms.push(arm);
  }
  const h = new Acc();
  h.sph(SKIN, 0, .26, .02, .34, .34, .33, false);
  h.sph(0xe8806a, 0, .22, .36, .09, .08, .09, false);
  for (const s of [-1, 1]) { h.sph(BLACK, s * .12, .31, .32, .035); h.sph(FUR, s * .13, .39, .31, .09, .04, .05); h.sph(FUR, s * .12, .14, .33, .14, .08, .09); h.sph(SKIN, s * .34, .26, 0, .07, .09, .06); }
  for (const [x, y, z, r] of [[0, -.02, .26, .22], [-.19, .04, .22, .17], [.19, .04, .22, .17], [0, -.18, .24, .15], [-.28, .14, .1, .13], [.28, .14, .1, .13], [-.12, -.12, .27, .15], [.12, -.12, .27, .15]]) h.sph(FUR, x, y, z, r, r, r * .8, false);
  h.sph(FUR, 0, .24, -.14, .31, .28, .26, false);
  head.add(h.mesh(SM));
  const hat = new THREE.Group(); hat.position.set(0, .48, -.02);
  const t = new Acc();
  t.put(new THREE.TorusGeometry(.31, .1, 8, 26), FUR, 0, .03, 0, 1, 1, 1, 0, Math.PI / 2 - .12);
  t.add(lathe([[.32, 0], [.27, .2], [.18, .38], [.1, .46]], RED, 0, .04, 0, 16));
  hat.add(t.mesh(SM));
  const tip = new THREE.Group(); tip.position.set(0, .46, -.02);
  const tp = new Acc(); tp.add(tube([[0, 0, 0], [.14, .08, -.12], [.3, -.04, -.28], [.4, -.24, -.36]], .11, RED, 14, 8, k => 1 - k * .55)); tp.sph(FUR, .42, -.3, -.38, .14, .14, .14, false);
  tip.add(tp.mesh(SM)); hat.add(tip); head.add(hat);
  head.position.set(0, 1.28, .04); body.add(head);
  root.add(body); root.scale.setScalar(1.12);
  return { root, body, head, arms, tip, hat };
}

function buildReindeer(lead) {
  const g = new THREE.Group(), a = new Acc();
  const FURC = 0x93807a, BELLY = 0xbcaaa0, ANT = 0x8a5a40, HOOF = 0x8c5b47;
  a.add(capsule([0, 1.45, -.62], [0, 1.5, .5], .47, FURC, .52));
  a.sph(BELLY, 0, 1.3, .0, .36, .3, .62, false);
  a.add(capsule([0, 1.62, .62], [0, 2.3, 1.02], .26, FURC, .2));
  a.sph(BELLY, 0, 1.6, .78, .24, .34, .22, false);
  a.add(capsule([0, 1.6, -1.08], [0, 1.95, -1.24], .13, FURC, .06)); a.sph(BELLY, 0, 1.9, -1.25, .1);
  a.put(new THREE.TorusGeometry(.3, .065, 8, 24), 0xd22a32, 0, 1.93, .81, 1, 1, 1, 0, .52 + Math.PI / 2);
  a.put(new THREE.TorusGeometry(.53, .065, 8, 28), 0xd22a32, 0, 1.47, .12, 1, 1, 1);
  a.sph(0xf2b53c, 0, 1.62, 1.12, .13, .13, .13, false); a.sph(0xf2b53c, -.53, 1.3, .12, .09); a.sph(0xf2b53c, .53, 1.3, .12, .09);
  g.add(a.mesh(SM));
  const head = new THREE.Group(); head.position.set(0, 2.36, 1.04);
  const h = new Acc();
  h.sph(FURC, 0, .1, .05, .3, .29, .32, false);
  h.add(capsule([0, .06, .18], [0, -.03, .52], .17, FURC, .13));
  h.sph(BELLY, 0, -.08, .54, .13, .11, .13, false);
  for (const s of [-1, 1]) {
    h.sph(BLACK, s * .17, .18, .27, .05); h.sph(0xffffff, s * .185, .2, .31, .016);
    h.add(capsule([s * .24, .24, -.02], [s * .55, .34, -.1], .1, FURC, .04));
    h.add(capsule([s * .3, .26, .03], [s * .5, .33, -.04], .045, 0xd99a94, .02));
    h.add(tube([[s * .12, .34, -.02], [s * .2, .66, -.1], [s * .36, .88, -.06], [s * .42, 1.08, .02]], .06, ANT, 16, 7, k => 1.15 - k * .35));
    h.add(tube([[s * .2, .64, -.1], [s * .16, .86, .04], [s * .15, .98, .08]], .05, ANT, 8, 6));
    h.add(tube([[s * .36, .88, -.06], [s * .58, .98, -.1]], .045, ANT, 6, 6));
    h.sph(ANT, s * .42, 1.09, .02, .065); h.sph(ANT, s * .15, .99, .08, .055); h.sph(ANT, s * .58, .98, -.1, .052);
  }
  if (!lead) h.sph(0x3a2624, 0, .0, .66, .07, .06, .05);
  head.add(h.mesh(SM));
  if (lead) {
    const n = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .25, .2) })); n.position.set(0, 0, .66); head.add(n);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff3322, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); halo.scale.setScalar(1.7); halo.position.copy(n.position); head.add(halo);
  }
  g.add(head);
  const legs = [];
  for (const [x, z, front] of [[-.3, .55, 1], [.3, .55, 1], [-.3, -.55, 0], [.3, -.55, 0]]) {
    const hip = new THREE.Group(); hip.position.set(x, 1.3, z);
    const u = new Acc(); u.add(capsule([0, 0, 0], [0, -.55, front ? .02 : -.06], .16, FURC, .11)); hip.add(u.mesh(SM));
    const knee = new THREE.Group(); knee.position.set(0, -.55, front ? .02 : -.06);
    const l = new Acc(); l.add(capsule([0, 0, 0], [0, -.55, .02], .11, FURC, .1)); l.add(lathe([[0, 0], [.17, 0], [.14, .18], [0, .2]], HOOF, 0, -.77, .02, 10));
    knee.add(l.mesh(SM)); hip.add(knee); g.add(hip); legs.push({ hip, knee, front });
  }
  return { group: g, head, legs };
}

/* 手綱：2点の間をたるませた細い管 */
class Rein {
  constructor(n = 8) { this.n = n; this.m = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), new THREE.MeshStandardMaterial({ color: 0x4a2a1c, roughness: .8, emissive: 0x140a06 }), n); this.m.frustumCulled = false; this.d = new THREE.Object3D(); }
  set(a, b, sag, r = .035) {
    const p = _va, q = _vb, d = this.d;
    const at = (t, o) => o.lerpVectors(a, b, t).setY(lerp(a.y, b.y, t) - sag * 4 * t * (1 - t));
    for (let i = 0; i < this.n; i++) {
      at(i / this.n, p); at((i + 1) / this.n, q);
      const dir = q.clone().sub(p), L = dir.length();
      d.position.copy(p).addScaledVector(dir, .5); d.quaternion.setFromUnitVectors(Rein.up, dir.divideScalar(L || 1)); d.scale.set(r, L * 1.04, r); d.updateMatrix(); this.m.setMatrixAt(i, d.matrix);
    }
    this.m.instanceMatrix.needsUpdate = true;
  }
}
Rein.up = new THREE.Vector3(0, 1, 0);
