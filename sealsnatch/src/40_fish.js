/* ================= 魚 ================= */
const FISH_TYPES = {
  iwashi: { name: 'いわし', len: 1.78, high: 1.0, back: '#3f6292', mid: '#c3d3e4', belly: '#f7fafc', spots: true },
  sanma:  { name: 'さんま', len: 2.2,  high: .66, back: '#1f3f6e', mid: '#b4c8de', belly: '#eef4fa', spots: false },
  big:    { name: '大きな魚', len: 2.15, high: 1.45, back: '#2f5f88', mid: '#a9cbd8', belly: '#f4f6f0', spots: false },
  giant:  { name: '特大魚', len: 2.55, high: 1.85, back: '#8a4f66', mid: '#e8b9b4', belly: '#fbf0e8', spots: false },
};
const PROFILE = [[0, .012], [.035, .058], [.09, .105], [.18, .158], [.32, .195], [.48, .188], [.64, .14], [.77, .085], [.86, .048], [.9, .042]];
function profR(s) {
  for (let i = 1; i < PROFILE.length; i++) if (s <= PROFILE[i][0]) {
    const [a, ra] = PROFILE[i - 1], [b, rb] = PROFILE[i], t = (s - a) / (b - a);
    return lerp(ra, rb, t);
  }
  return .042;
}
function fishSkin(T) {
  return canvasTex(1024, 512, (g, w, h) => {      // u=頭→尾, v=背(上)→腹
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, T.back); gr.addColorStop(.3, T.back); gr.addColorStop(.43, T.mid); gr.addColorStop(.62, '#dfe8f1'); gr.addColorStop(.78, T.belly); gr.addColorStop(1, T.belly);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.lineWidth = 1.6;
    for (let x = 240; x < 900; x += 17) for (let y = 40; y < 430; y += 15) {
      const ox = (y / 15 & 1) * 8.5;
      g.strokeStyle = 'rgba(255,255,255,.34)'; g.beginPath(); g.arc(x + ox, y, 10, -1.1, 1.1); g.stroke();
      g.strokeStyle = 'rgba(40,70,110,.13)'; g.beginPath(); g.arc(x + ox - 2, y, 10, -1.1, 1.1); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(230, 226, 680, 9);
    if (T.spots) { g.fillStyle = 'rgba(32,52,90,.55)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(300 + i * 52, 188, 8, 6, 0, 0, 7); g.fill(); } }
    g.strokeStyle = 'rgba(52,72,104,.55)'; g.lineWidth = 6; g.beginPath(); g.moveTo(208, 110); g.quadraticCurveTo(268, 256, 196, 400); g.stroke();
    g.strokeStyle = 'rgba(52,72,104,.45)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 278); g.quadraticCurveTo(70, 292, 118, 262); g.stroke();
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(255,255,255,${rand(.12, .5)})`; g.fillRect(rand(220, 900), rand(150, 420), 2.4, 2.4); }
  });
}
function finShape(pts, mat) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) pts[i].length === 4 ? s.quadraticCurveTo(...pts[i]) : s.lineTo(...pts[i]);
  return new THREE.Mesh(new THREE.ShapeGeometry(s, 10), mat);
}
class Fish {
  constructor() {
    this.group = new THREE.Group(); this.inner = new THREE.Group(); this.group.add(this.inner); scene.add(this.group);
    this.blob = makeBlob(2.1, .5); this.type = null; this.bend = 0;
  }
  build(key) {
    if (this.type === key) return;
    this.type = key; const T = this.T = FISH_TYPES[key], L = T.len, H = T.high, inner = this.inner;
    inner.clear(); this.parts = [];
    const X = s => (s - .5) * L;                   // 頭が -x
    const N = 64, M = 36, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N * .9, r = profR(s) * H;
      for (let j = 0; j <= M; j++) {
        const a = j / M * Math.PI * 2;             // a=0 が背
        const cy = Math.cos(a), sz = Math.sin(a);
        pos.push(X(s), r * cy * (cy > 0 ? .92 : 1.06), r * sz * .58);
        uv.push(s / .9, 1 - (j <= M / 2 ? j / (M / 2) : (M - j) / (M / 2)));
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const skin = new THREE.MeshStandardMaterial({ map: fishSkin(T), metalness: .48, roughness: .27, envMap, envMapIntensity: 1.25 });
    const body = new THREE.Mesh(geo, skin);
    const finM = new THREE.MeshStandardMaterial({ color: 0x8fa7c2, metalness: .35, roughness: .4, side: THREE.DoubleSide, envMap, transparent: true, opacity: .94 });
    if (key === 'giant') finM.color.set(0xd99a92);
    const h = v => v * H;
    const tail = finShape([[X(.875), h(.035)], [X(.95), h(.075), X(1.06), h(.165)], [X(1.0), h(.03), X(.975), 0], [X(1.0), h(-.03), X(1.06), h(-.165)], [X(.95), h(-.075), X(.875), h(-.035)]], finM);
    const dorsal = finShape([[X(.38), h(.17)], [X(.44), h(.285), X(.5), h(.27)], [X(.52), h(.2), X(.58), h(.15)]], finM);
    const anal = finShape([[X(.63), h(-.14)], [X(.68), h(-.2), X(.73), h(-.17)], [X(.76), h(-.095)]], finM);
    const belly = finShape([[X(.44), h(-.19)], [X(.52), h(-.25), X(.55), h(-.2)], [X(.53), h(-.18)]], finM);
    const pect = [1, -1].map(s => { const m = finShape([[0, 0], [L * .07, h(.015), L * .14, h(-.035)], [L * .06, h(-.06), 0, h(-.028)]], finM); m.position.set(X(.235), h(-.045), s * profR(.235) * H * .59); m.rotation.y = -s * .12; return m; });
    inner.add(body, tail, dorsal, anal, belly, ...pect);
    for (const m of inner.children) this.parts.push({ m, rest: m.geometry.attributes.position.array.slice() });
    /* 目：金色の輪と黒い瞳 */
    this.eyes = [1, -1].map(s => {
      const e = new THREE.Group(), r = .056 * Math.min(H, 1.35);
      const w = ball(r, new THREE.MeshStandardMaterial({ color: 0xe9dca6, metalness: .5, roughness: .25, envMap })); w.scale.z = .45;
      const p = ball(r * .6, eyeMat, 14); p.scale.z = .45; p.position.z = s * r * .4;
      const g = ball(r * .17, whiteMat, 8); g.position.set(-r * .2, r * .24, s * r * .7);
      e.add(w, p, g); e.position.set(X(.098), h(.028), s * profR(.098) * H * .575); inner.add(e); return e;
    });
    inner.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    this.rest = profR(.34) * H * 1.02;             // 腹が氷につく高さ
    this.len = L;
    this.blob.scale.set(L * 1.15, .55, 1);
  }
  /* 体をしならせる。tailWag は尾びれ側ほど大きい */
  flex(bend, wag, t) {
    const L = this.T.len;
    for (const { m, rest } of this.parts) {
      if (m.position.lengthSq() > 0) continue;
      const a = m.geometry.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) {
        const u = rest[i] / L, k = smooth(-.25, .6, u);
        a[i + 1] = rest[i + 1] + bend * (u * u * 4 - .35);
        a[i + 2] = rest[i + 2] + wag * k * k * Math.sin(t - u * 6);
      }
      m.geometry.attributes.position.needsUpdate = true;
    }
  }
}
