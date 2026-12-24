/* 拾える品：14種。形はすべて手作り */
import { THREE, V, TAU, colorGeo, mergeGeometries, normalizeGeo } from './core.js';
import * as T from './tex.js';

export const ITEMS = [
  { id: 'teacup', name: '古いティーカップ', desc: '縁の金が、くちびるの形に少しだけ剥げている。いつも同じ側から飲んだ人がいる。', at: [-64, -3.4], y: .55 },
  { id: 'card_h', name: 'ハートのトランプ', desc: '裏に鉛筆で小さく「女王さまは、本当は寂しい」と書いてある。子どもの字だ。', at: [4.6, -63.4], y: .5 },
  { id: 'card_s', name: 'スペードのトランプ', desc: '角がやわらかくなるまで使われた一枚。しおりの代わりにされていた折り目がある。', at: [18.4, 11.6], y: .55 },
  { id: 'watch', name: '小さな懐中時計', desc: '針は6時で止まっている。耳をあてると、逆向きに刻む音がする。', at: [12.3, 18.8], y: .5 },
  { id: 'flower', name: 'バラの押し花', desc: '白い花びらの半分だけが赤く塗られている。塗りかけで、はさまれた。', at: [-20.4, 39.2], y: .5 },
  { id: 'rabbit', name: '白ウサギの置物', desc: '首の鎖が後ろ前についている。鏡の国で作られたものらしい。', at: [86.2, 15.8], y: .55 },
  { id: 'key', name: '古い鍵', desc: '合う錠前は見当たらない。持っていると、帰れる場所がある気がする。', at: [-93.2, 97.4], y: .5 },
  { id: 'perfume', name: '香水瓶', desc: 'ラベルには「わたしをつけて」。夜に本を読む人の、枕元の匂いがする。', at: [13.6, -88.3], y: .5, floor: 4.2 },
  { id: 'hat', name: '帽子屋の帽子', desc: '眠りねずみの寝床にされていた小さな予備。値札は「10シリング6ペンス」。', at: [-78.8, -4.6], y: .5 },
  { id: 'cheshire', name: 'チェシャ猫のぬいぐるみ', desc: '片方の耳だけ、毛がつぶれている。誰かがそこを持って眠っていた。', at: [93.5, 93.5], y: .55 },
  { id: 'button', name: '不思議な形のボタン', desc: '四つ穴のひとつが鍵穴の形。青い上着から取れたらしい。', at: [-62.4, 78.6], y: .5 },
  { id: 'tower', name: '小さな時計塔の置物', desc: '庭の時計塔とそっくり。こちらの針だけは、右回りに進んでいる。', at: [53.6, 26.2], y: 1.35 },
  { id: 'letter', name: '古い手紙', desc: '「次のページは、また明日ね。——おやすみ」。宛名の欄は、空いたまま。', at: [-19.4, -97.6], y: 1.1 },
  { id: 'spoon', name: '金色のスプーン', desc: '柄に王冠の彫り物。曲面に映る顔が、こちらより一瞬おくれて笑う。', at: [-53.4, 10.5], y: 1.15 },
];

export function makeItem(id, { M, P, C }) {
  const g = new THREE.Group();
  const add = (geo, mat, color = 0xffffff, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(colorGeo(geo, color), M[mat] || mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m;
  };
  const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 24);
  const card = suit => {
    const m = new THREE.MeshStandardMaterial({ map: T.cardTex(suit, 'A'), side: THREE.DoubleSide, roughness: .5, emissive: 0x3a2a30 });
    const c = new THREE.Mesh(new THREE.PlaneGeometry(.26, .38), m); g.add(c);
  };
  if (id === 'teacup') { const c = P.cupGroup(false); c.scale.setScalar(.3); c.position.y = -.08; g.add(c); }
  else if (id === 'card_h') card('h');
  else if (id === 'card_s') card('s');
  else if (id === 'watch') {
    add(new THREE.CylinderGeometry(.13, .13, .045, 32).rotateX(Math.PI / 2), 'gold');
    add(new THREE.TorusGeometry(.13, .018, 8, 32), 'gold');
    add(new THREE.CircleGeometry(.11, 32), 'porcelainW', 0xf6eee0, 0, 0, .025);
    add(new THREE.BoxGeometry(.008, .08, .004).translate(0, .04, 0), 'matte', 0x22121a, 0, 0, .029);
    add(new THREE.BoxGeometry(.008, .06, .004).translate(0, .03, 0), 'matte', 0x22121a, 0, 0, .029, 0, 0, Math.PI);
    add(new THREE.TorusGeometry(.035, .01, 6, 20), 'gold', 0xffffff, 0, .17, 0);
  } else if (id === 'flower') {
    add(new THREE.PlaneGeometry(.24, .34), 'paint', 0xd8c4a8).material = M.paint.clone(); g.children[0].material.side = THREE.DoubleSide;
    for (let i = 0; i < 7; i++) add(new THREE.CircleGeometry(.04, 12), 'gloss', i < 3 ? 0x9a0c2c : 0xf4e8e4, Math.cos(i / 6 * TAU) * (i < 6 ? .05 : 0), .06 + Math.sin(i / 6 * TAU) * (i < 6 ? .05 : 0), .004 + i * .001);
    add(new THREE.PlaneGeometry(.012, .15), 'matte', 0x3a5a40, 0, -.07, .004);
  } else if (id === 'rabbit') {
    for (const [r, y, z] of [[.09, 0, 0], [.066, .14, .015]]) add(new THREE.SphereGeometry(r, 18, 14), 'porcelainW', 0xf4f0ee, 0, y, z);
    for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(.018, .1, 4, 8), 'porcelainW', 0xf4f0ee, s * .03, .25, 0, 0, 0, -s * .2);
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(.01, 8, 8), 'gloss', 0x6a0820, s * .025, .155, .075);
    add(new THREE.TorusGeometry(.05, .007, 6, 24), 'gold', 0xffffff, 0, .09, .01, Math.PI / 2);
    add(new THREE.CylinderGeometry(.11, .12, .04, 24), 'gold', 0xffffff, 0, -.1, 0);
  } else if (id === 'key') {
    add(new THREE.TorusGeometry(.07, .018, 8, 28), 'gold', 0xffffff, 0, .12, 0);
    for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(.024, .008, 6, 16), 'gold', 0xffffff, Math.cos(i * 2.1 - .5) * .08, .14 + Math.sin(i * 2.1 - .5) * .08, 0);
    add(new THREE.CylinderGeometry(.015, .015, .24, 8), 'gold', 0xffffff, 0, -.07, 0);
    for (const y of [-.14, -.18]) add(new THREE.BoxGeometry(.06, .022, .02), 'gold', 0xffffff, .035, y, 0);
  } else if (id === 'perfume') {
    add(lathe([[0, 0], [.09, 0], [.11, .04], [.1, .14], [.04, .2], [.035, .24], [.05, .25], [0, .25]]), 'glass', 0xf0d0e8, 0, -.1, 0);
    add(lathe([[0, 0], [.085, 0], [.095, .09], [0, .09]]), 'gloss', 0xa03070, 0, -.08, 0);
    add(new THREE.SphereGeometry(.05, 16, 12), 'crystal', 0xffffff, 0, .2, 0);
    add(new THREE.TorusGeometry(.045, .01, 6, 20), 'gold', 0xffffff, 0, .12, 0, Math.PI / 2);
  } else if (id === 'hat') {
    add(lathe([[0, 0], [.19, 0], [.2, .016], [.12, .024], [.11, .04], [.135, .25], [.12, .26], [0, .265]]), 'velvet', 0x3a1c46, 0, -.1, 0);
    add(lathe([[.116, .05], [.12, .09]]), 'velvet', 0x9a1c38, 0, -.1, 0);
    add(new THREE.PlaneGeometry(.07, .05), 'paint', 0xf0e4cc, .04, .03, .125, 0, .3, .2);
  } else if (id === 'cheshire') {
    add(new THREE.SphereGeometry(.12, 20, 14).scale(1.15, .9, .9), 'velvet', 0x9a4a9c);
    add(new THREE.SphereGeometry(.09, 16, 12), 'velvet', 0x7a3a88, 0, -.13, -.02);
    for (const s of [-1, 1]) { add(new THREE.ConeGeometry(.045, .09, 10), 'velvet', 0x6a2a7a, s * .08, .13, 0, 0, 0, -s * .4); add(new THREE.SphereGeometry(.022, 10, 8), 'gold', 0xffffff, s * .05, .025, .1); }
    add(new THREE.TorusGeometry(.07, .012, 6, 20, Math.PI), 'porcelainW', 0xffffff, 0, -.015, .11, 0, 0, Math.PI);
  } else if (id === 'button') {
    add(new THREE.CylinderGeometry(.13, .13, .04, 6).rotateX(Math.PI / 2), 'gloss', 0x2a5a8a);
    add(new THREE.TorusGeometry(.1, .012, 6, 6), 'gold');
    for (const [x, y] of [[-.035, .035], [.035, .035], [-.035, -.035]]) add(new THREE.CircleGeometry(.018, 14), 'matte', 0x10080c, x, y, .022);
    add(new THREE.CircleGeometry(.016, 12), 'matte', 0x10080c, .035, -.028, .022); add(new THREE.PlaneGeometry(.014, .035), 'matte', 0x10080c, .035, -.05, .022);
  } else if (id === 'tower') {
    add(new THREE.BoxGeometry(.12, .3, .12), 'marble', 0xd8c8d0);
    add(new THREE.ConeGeometry(.11, .18, 4), 'paint', 0x6a3a7a, 0, .24, 0, 0, Math.PI / 4);
    add(new THREE.BoxGeometry(.18, .03, .18), 'gold', 0xffffff, 0, -.165, 0);
    add(new THREE.CircleGeometry(.048, 24), 'porcelainW', 0xfff4e0, 0, .07, .062);
    add(new THREE.TorusGeometry(.05, .008, 6, 24), 'gold', 0xffffff, 0, .07, .062);
    add(new THREE.BoxGeometry(.006, .036, .002).translate(0, .018, 0), 'matte', 0x20101a, 0, .07, .065);
    add(new THREE.SphereGeometry(.018, 8, 8), 'gold', 0xffffff, 0, .34, 0);
  } else if (id === 'letter') {
    add(new THREE.BoxGeometry(.34, .23, .012), 'paint', 0xe4d4b4);
    add(new THREE.ConeGeometry(.2, .12, 3), 'paint', 0xd0bc98, 0, .05, .008, 0, 0, Math.PI).scale.set(.98, 1, .03);
    add(new THREE.CylinderGeometry(.035, .035, .012, 20).rotateX(Math.PI / 2), 'gloss', 0x8c0c28, 0, -.005, .016);
  } else if (id === 'spoon') {
    add(new THREE.SphereGeometry(.07, 20, 14).scale(1, 1.4, .32), 'gold', 0xffffff, 0, .11, 0);
    add(new THREE.CylinderGeometry(.012, .018, .27, 8), 'gold', 0xffffff, 0, -.1, 0);
    add(new THREE.TorusGeometry(.028, .01, 6, 16), 'gold', 0xffffff, 0, -.26, 0);
  }
  return g;
}
