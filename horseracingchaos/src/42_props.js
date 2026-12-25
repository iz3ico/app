/* ===== はちゃめちゃ小道具：UFO・バナナ・巨大スイカ・竜巻・にんじん・風船 ===== */
import * as THREE from 'three';
import { trackPoint } from './20_track.js';

const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: THREE.DoubleSide });
const part = (group, geo, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); group.add(m); return m; };

function melonTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#3f9b45'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#14501f';
  for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(i * 28.4, 0); for (let y = 0; y <= 128; y += 16) x.lineTo(i * 28.4 + 10 + (y % 32 ? 6 : -2), y); for (let y = 128; y >= 0; y -= 16) x.lineTo(i * 28.4 - 2 + (y % 32 ? 5 : -3), y); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const BUILD = {
  ufo() {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    part(body, new THREE.SphereGeometry(2, 28, 14).scale(1, .26, 1), mat(0xc9d3e6, { emissive: 0x2a3350 }));
    part(body, new THREE.SphereGeometry(.85, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x8ff5ff, { emissive: 0x1a7f8c, transparent: true, opacity: .85 }), 0, .3);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; part(body, new THREE.SphereGeometry(.17, 8, 6), glow(i % 2 ? 0xff4fa8 : 0xffe14a), Math.cos(a) * 1.75, -.12, Math.sin(a) * 1.75); }
    const beam = part(g, new THREE.CylinderGeometry(.55, 1.7, 1, 24, 1, true).translate(0, -.5, 0), glow(0xb8fff2, .28), 0, -.3);
    g.userData = { body, beam };
    return g;
  },
  banana() {
    const g = new THREE.Group(), y = mat(0xffdc3c, { emissive: 0x4a3a00 });
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, p = part(g, new THREE.ConeGeometry(.2, .85, 7).rotateZ(-Math.PI / 2).translate(.4, 0, 0), y, 0, .12, 0); p.rotation.y = a; p.rotation.z = -.12; p.scale.y = .45; }
    part(g, new THREE.ConeGeometry(.2, .5, 8), y, 0, .34, 0);
    part(g, new THREE.CylinderGeometry(.05, .06, .14, 6), mat(0x6b4a1a), 0, .64, 0);
    g.scale.setScalar(1.25);
    return g;
  },
  melon() {
    const g = new THREE.Group(), ball = part(g, new THREE.SphereGeometry(1.45, 32, 20), mat(0xffffff, { map: melonTexture() }));
    ball.castShadow = true; g.userData = { ball };
    return g;
  },
  tornado() {
    const g = new THREE.Group(), rings = [];
    for (let i = 0; i < 9; i++) rings.push(part(g, new THREE.TorusGeometry(.45 + i * .27, .2 + i * .02, 6, 24).rotateX(Math.PI / 2), glow(i % 2 ? 0xd9e4ee : 0xb4c3d4, .5), 0, .3 + i * .62, 0));
    g.userData = { rings };
    return g;
  },
  carrot() {
    const g = new THREE.Group();
    part(g, new THREE.ConeGeometry(.17, .75, 8).rotateX(Math.PI), mat(0xff8a1e, { emissive: 0x552200 }));
    for (const s of [-1, 0, 1]) part(g, new THREE.ConeGeometry(.055, .34, 5), mat(0x4fae3c), s * .09, .5, 0).rotation.z = -s * .45;
    g.scale.setScalar(1.3);
    return g;
  },
  balloons() {
    const g = new THREE.Group();
    [[0xff4f6d, -.5, 1.7, 0], [0xffd23f, .1, 2.15, -.3], [0x35c4f0, .55, 1.6, .2]].forEach(([c, x, y, z]) => {
      part(g, new THREE.SphereGeometry(.4, 16, 12).scale(1, 1.2, 1), mat(c, { emissive: new THREE.Color(c).multiplyScalar(.25) }), x, y, z);
      const s = part(g, new THREE.CylinderGeometry(.012, .012, 1, 4).translate(0, .5, 0), glow(0xffffff));
      const to = new THREE.Vector3(x, y - .45, z); s.scale.y = to.length(); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.normalize());
    });
    return g;
  },
};

export class ChaosProps {
  constructor(scene, world) { this.scene = scene; this.world = world; this.pool = {}; this.used = {}; this.t = 0; }
  take(kind) {
    const list = this.pool[kind] ||= [], n = this.used[kind] = (this.used[kind] || 0) + 1;
    let m = list[n - 1]; if (!m) { m = list[n - 1] = BUILD[kind](); this.scene.add(m); }
    m.visible = true; return m;
  }
  clear() { this.used = {}; for (const list of Object.values(this.pool)) for (const m of list) m.visible = false; }
  update(sim, views, dt) {
    this.clear(); this.t += dt;
    const tp = {}, t = this.t;
    for (const o of sim.props) {
      trackPoint(sim.course.R, sim.startS + o.p, o.d, tp);
      const m = this.take(o.kind);
      if (o.kind === 'ufo') {
        /* 降りてきて、運んで、飛び去る */
        const come = Math.min(1, o.t / .6), go = Math.max(0, (o.t - (o.dur - .8)) / .8), y = 8.6 + (1 - come) * 18 + go * go * 30;
        m.position.set(tp.x, y, tp.z); m.userData.body.rotation.y = t * 4;
        const on = come >= 1 && go <= 0; m.userData.beam.visible = on; m.userData.beam.scale.set(1, y, 1); m.userData.beam.material.opacity = .22 + Math.sin(t * 30) * .08;
      } else if (o.kind === 'melon') {
        m.position.set(tp.x, 1.45 + Math.abs(Math.sin(o.t * 5)) * .25, tp.z); m.rotation.y = Math.atan2(tp.fx, tp.fz); m.userData.ball.rotation.x = -o.t * o.v / 1.45;
        if (Math.random() < 14 * dt) this.world.puff(tp.x, .2, tp.z, 0xc9b18a, { size: 1.1, up: 2 });
      } else if (o.kind === 'tornado') {
        m.position.set(tp.x, 0, tp.z);
        m.userData.rings.forEach((r, i) => { r.position.x = Math.sin(t * 9 + i * .7) * .12 * i; r.position.z = Math.cos(t * 9 + i * .7) * .12 * i; r.rotation.y = t * (12 - i); });
        const s = Math.min(1, o.t * 3, (o.dur - o.t) * 2); m.scale.setScalar(Math.max(.01, s));
        if (Math.random() < 30 * dt) this.world.puff(tp.x, Math.random() * 2, tp.z, 0xd8c8a0, { vx: (Math.random() - .5) * 12, vz: (Math.random() - .5) * 12, size: .8, grav: -2 });
      } else if (o.kind === 'carrot') {
        m.position.set(tp.x, o.y + .2, tp.z); m.rotation.set(Math.sin(o.p) * .5, o.t * 6 + o.d, o.y > .3 ? t * 5 : .35);
      } else {
        m.position.set(tp.x, 0, tp.z); m.rotation.y = o.p * 3; m.visible = !o.used || Math.sin(t * 30) > 0;
      }
    }
    sim.horses.forEach((e, i) => {
      if (e.fx !== 'balloon') return;
      const m = this.take('balloons'), v = views[i].root;
      m.position.set(v.position.x, v.position.y + views[i].height * .65, v.position.z); m.rotation.y = v.rotation.y; m.scale.setScalar(1.25 * Math.min(1, e.fxT * 3));
      m.rotation.z = Math.sin(t * 2.4) * .18;
    });
  }
}
