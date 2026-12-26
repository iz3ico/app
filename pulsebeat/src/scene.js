// SceneManager：街・屋内・救急車・人物の配置と更新
import * as THREE from 'three';
import { Environment, TIMES } from './world/env.js';
import { buildTown, setTownTime } from './world/town.js';
import { buildPlaces } from './world/places.js';
import { buildAmbulance } from './world/ambulance.js';
import { Person, LOOKS } from './people.js';
import { mat } from './materials.js';
import { smooth, clamp, sleep } from './util.js';

export const STATION_PARK = [-62, -17, 0], HOSPITAL_PARK = [40, 6.4, Math.PI];

export class SceneManager {
  constructor(renderer) { this.renderer = renderer; this.scene = new THREE.Scene(); this.people = {}; this.used = new Set(); this.driveState = null;
    this.ripples = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.105, .118, 48), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; this.scene.add(m); return m; });
  }
  async build(step) {
    this.env = new Environment(this.renderer, this.scene);
    await step('東雲市の街を組み立てています', () => { this.town = buildTown(this.env); this.scene.add(this.town.group); });
    await step('署・病院・住宅を組み立てています', () => { this.places = buildPlaces(this.env); this.scene.add(this.places.group); });
    await step('救急車を整備しています', () => { this.amb = buildAmbulance(); this.scene.add(this.amb.group); this.ambCol = { x0: 0, x1: 0, z0: 0, z1: 0, on: true }; this.npcCols = []; this.colliders = [...this.town.colliders, ...this.places.colliders, this.ambCol]; this._ambSpots(); this.work = { x: 0, y: -50, z: 0, color: 0xdfe9ff, i: .55, d: 9, off: true }; this.env.spots.push(this.work); this.park(STATION_PARK); this._blanket(); });
  }
  async buildPeople(step) {
    const keys = Object.keys(LOOKS); for (let i = 0; i < keys.length; i++) await step(`隊員たちが出勤しています（${i + 1}/${keys.length}）`, () => { this.people[keys[i]] = new Person(keys[i], { gloves: !['haru'].includes(keys[i]) }); });
    this.hideAll();
  }
  _ambSpots() { this.ambSpots = this.amb.lightSpots.map(s => { const o = { ...s, indoor: true, local: s }; this.env.spots.push(o); return o; }); }
  _syncAmbSpots() { const g = this.amb.group; g.updateMatrixWorld(); const v = new THREE.Vector3(); for (const o of this.ambSpots) { v.set(o.local.x, o.local.y, o.local.z).applyMatrix4(g.matrixWorld); o.x = v.x; o.y = v.y; o.z = v.z; } this.env._pick = 0; }
  park([x, z, ry]) {
    this.driveState = null; const g = this.amb.group; g.position.set(x, 0, z); g.rotation.y = ry;
    const side = Math.abs(Math.sin(ry)) > .5, w = side ? 5.9 : 2.3, l = side ? 2.3 : 5.9; Object.assign(this.ambCol, { x0: x - w / 2, x1: x + w / 2, z0: z - l / 2, z1: z + l / 2 }); this._syncAmbSpots();
  }
  ambPoint(x, y, z) { this.amb.group.updateMatrixWorld(); return new THREE.Vector3(x, y, z).applyMatrix4(this.amb.group.matrixWorld); }
  drive(points, duration) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    this.driveState = { curve, t: 0, duration }; this.ambCol.x0 = this.ambCol.x1 = 999; this._driveStep(0);
  }
  _driveStep(dt) {
    const d = this.driveState; d.t = Math.min(d.duration, d.t + dt); const u = d.t / d.duration, e = u < .5 ? u * u * (3 - 2 * u) * .5 + u * .5 : smooth(u) * .5 + u * .5;
    const p = d.curve.getPointAt(clamp(e, 0, 1)), tn = d.curve.getTangentAt(clamp(e, 0, .999)), g = this.amb.group;
    const ry = Math.atan2(tn.x, tn.z); let diff = Math.atan2(Math.sin(ry - g.rotation.y), Math.cos(ry - g.rotation.y));
    g.rotation.y += dt ? diff * Math.min(1, dt * 6) : diff; const moving = u < 1 && u > 0;
    g.position.set(p.x, moving ? Math.sin(d.t * 17) * .004 + Math.sin(d.t * 7.3) * .003 : 0, p.z); this._syncAmbSpots();
    this.speed = moving ? 1 : 0;
  }
  setTime(name) { this.time = name; const p = this.env.setTime(name); setTownTime(p, this.town.extra); this.env.setIndoorBoxes([...this.places.indoors]); this.preset = p; return p; }
  floorAt = (x, z) => {
    for (const b of this.places.indoors) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return { y: b.surface === 'wood' && z < -46.3 ? .05 : 0, surface: b.surface };
    return { y: 0, surface: 'stone' };
  };
  indoorAt(p) { return this.places.indoors.some(b => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y < b.h + .2); }
  // リズムに合わせて広がる光の輪（ゲームの演出）
  ripple(pos, color) {
    const r = this.ripples[this._rip = ((this._rip || 0) + 1) % this.ripples.length]; r.position.copy(pos); r.position.y += .06; r.material.color.setHex(color); r.userData.a = 0; r.visible = true;
  }
  // 現場を照らす携帯灯（暗い時間だけ効く）
  workLight(at) { const w = this.work; if (!w) return; w.off = !at; if (at) { w.x = at.x; w.y = at.y + 2.1; w.z = at.z; } this.env._pick = 0; }
  // ---- 人物 ----
  hideAll() { this.workLight(null); for (const r of this.ripples) r.visible = false; for (const p of Object.values(this.people)) { p.group.removeFromParent(); p.lookAt = null; p.closed = false; p.speaking = 0; } for (const c of this.npcCols) { const i = this.colliders.indexOf(c); if (i >= 0) this.colliders.splice(i, 1); } this.npcCols.length = 0; this.used.clear(); this.blanket.visible = false; this.blanket.removeFromParent(); }
  actor(key) { return this.used.has(key) ? this.people[key] : null; }
  // 立つ・座る・ひざをつく
  place(key, x, y, z, ry, pose = 'stand', { parent = this.scene, solid = true, mood = 'neutral' } = {}) {
    const p = this.people[key]; if (p._col) { const i = this.colliders.indexOf(p._col); if (i >= 0) this.colliders.splice(i, 1); p._col = null; }
    parent.add(p.group); p.group.rotation.set(0, ry, 0, 'YXZ'); p.group.position.set(x, y, z); p.pose(pose); p.setMood(mood); p.closed = false; this.used.add(key);
    if (solid && parent === this.scene && pose !== 'lie') { p._col = { x0: x - .24, x1: x + .24, z0: z - .24, z1: z + .24, on: true }; this.colliders.push(p._col); this.npcCols.push(p._col); }
    return p;
  }
  // 横になる。(x,z) は胸の位置、yaw で頭の向き（頭は (-sin, -cos) 側）
  lay(key, x, y, z, yaw, { parent = this.scene, closed = true, blanket = true } = {}) {
    const p = this.place(key, x, y, z, 0, 'lie', { parent, solid: false }), h = p.C.height * .72, dx = -Math.sin(yaw), dz = -Math.cos(yaw);
    p.group.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ'); p.group.position.set(x - dx * h, y + .125, z - dz * h); p.closed = closed; p.lookAt = false;
    if (blanket) { parent.add(this.blanket); this.blanket.visible = true; this.blanket.position.set(x - dx * h, y, z - dz * h); this.blanket.rotation.set(0, yaw + Math.PI, 0); this.blanket.scale.set(1, 1, p.C.height / 1.65); }
    return p;
  }
  _blanket() {
    // 足先(z=0)から肩(z=1.3)までの掛け布
    const g = new THREE.PlaneGeometry(1, 1, 24, 40), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2, v = p.getY(i) + .5, z = -.22 + v * 1.5; const bump = (c, w, h) => h * Math.exp(-(((z - c) / w) ** 2));
      const body = .235 + bump(0, .12, .09) + bump(.45, .2, .025) + bump(.85, .2, .045) + bump(1.15, .18, .06);
      const half = .3 + bump(1.15, .25, .06);
      const x = u * (half + .07), edge = Math.abs(u), y = .02 + body * Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, edge * 1.03), 4))) + Math.sin(z * 23 + u * 4) * .006 + Math.sin(z * 9 - u * 11) * .008 * edge;
      p.setXYZ(i, x, v > .985 ? y - .02 : y, z);
    }
    g.computeVertexNormals();
    const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.computeVertexNormals();
    const m = mat('fabric', 0x53708f, { side: THREE.DoubleSide });
    this.blanket = new THREE.Mesh(g, m); this.blanket.castShadow = this.blanket.receiveShadow = true; this.blanket.visible = false;
  }
  update(dt, t, cam, playerPos, audio, flashReduce) {
    if (this.driveState) this._driveStep(dt); else this.speed = 0;
    const eye = cam.getWorldPosition(new THREE.Vector3());
    const bodies = [{ x: eye.x, z: eye.z }];
    for (const k of this.used) { const p = this.people[k]; p.update(dt, eye); if (p.group.parent === this.scene) bodies.push(p.group.position); }
    this.places.update(dt, bodies, audio);
    this.amb.inside = this.insideAmb; this.amb.update(t, flashReduce);
    for (const r of this.ripples) { if (!r.visible) continue; r.userData.a += dt * 2.2; const a = r.userData.a; r.scale.setScalar(.6 + a * 1.6); r.material.opacity = Math.max(0, .55 * (1 - a)); if (a >= 1) r.visible = false; }
    this.doorOpen = (this.doorOpen ?? 0) + clamp((this.amb.open - (this.doorOpen ?? 0)), -dt * 1.6, dt * 1.6); this.amb.setDoors(smooth(this.doorOpen));
    this._mon = (this._mon || 0) - dt; if (this._mon <= 0 && eye.distanceTo(this.amb.group.position) < 7) { this._mon = .12; this.amb.drawMonitor(t, this.beat || 0); }
    const inAmb = this.insideAmb && eye.distanceTo(this.amb.group.position) < 3.2;
    this.env.update(dt, eye, inAmb || this.indoorAt(eye));
    this.inAmb = inAmb; this.indoorNow = this.env.indoor;
    this.env.hemi.intensity = inAmb ? .24 : this.env.indoor ? .42 : this.preset.hemi;
  }
}
