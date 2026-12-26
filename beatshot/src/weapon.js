// エネルギーシューター（画面右下）。ゲーム本体とは別の場面に置いて上に重ねる。
import * as THREE from 'three';
import { Bld, std, glow } from './kit.js';
import { radialTex } from './tex.js';

const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);

export class Weapon {
  constructor(env) {
    this.scene = new THREE.Scene(); this.scene.environment = env;
    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.03, 10);
    this.scene.add(new THREE.HemisphereLight('#cfe4ff', '#3a2480', 0.55));
    const key = new THREE.DirectionalLight('#ffffff', 1.35); key.position.set(-1.5, 2, 1.5); this.scene.add(key);
    const rim = new THREE.DirectionalLight('#ff6ad8', 1.6); rim.position.set(2, 0.4, -1); this.scene.add(rim);
    this.root = new THREE.Group(); this.gun = new THREE.Group(); this.root.add(this.gun); this.scene.add(this.root);
    const white = std('#d4d6ea', 0.28, 0.3, { envMapIntensity: 0.45 }), black = std('#121024', 0.3, 0.75, { envMapIntensity: 0.7 }), metal = std('#6c729c', 0.24, 0.95, { envMapIntensity: 0.7 }), grip = std('#1c1a30', 0.75, 0.15, { envMapIntensity: 0.4 });
    const cyan = glow('#12d8f0', 1.7), pink = glow('#ff2fb0', 1.7), dim = glow('#2ff3ff', 1.1);
    this.mats = { cyan, pink, dim };
    const b = new Bld(), o = { noAO: true, cast: false };
    const box = (m, x, y, z, w, h, d, r = 0.008, e = {}) => b.box(m, x, y, z, w, h, d, { r, ...o, ...e });
    const cyl = (m, x, y, z, r0, r1, h, seg = 24, e = {}) => b.cyl(m, x, y, z, r0, r1, h, seg, { rx: Math.PI / 2, ...o, ...e });
    // 本体（前が -z）
    box(black, 0, -0.005, 0.02, 0.1, 0.095, 0.34, 0.02);
    box(white, 0, 0.05, 0.03, 0.112, 0.055, 0.29, 0.022);
    box(white, 0, 0.07, -0.14, 0.078, 0.034, 0.13, 0.014, { rx: -0.16 });
    box(white, 0.057, 0.008, 0.07, 0.016, 0.075, 0.19, 0.007);
    box(white, -0.057, 0.008, 0.07, 0.016, 0.075, 0.19, 0.007);
    for (const s of [-1, 1]) {
      box(cyan, s * 0.0665, 0.022, 0.07, 0.004, 0.009, 0.15, 0.002);
      box(pink, s * 0.0665, -0.012, 0.115, 0.004, 0.008, 0.07, 0.002);
      box(black, s * 0.058, 0.05, -0.055, 0.012, 0.035, 0.07, 0.004);
      for (let i = 0; i < 4; i++) box(metal, s * 0.0655, 0.052, -0.08 + i * 0.016, 0.004, 0.026, 0.007, 0.001);
      cyl(metal, s * 0.0665, -0.018, 0.0, 0.017, 0.017, 0.006, 16, { rx: 0, rz: Math.PI / 2 });
      cyl(cyan, s * 0.0705, -0.018, 0.0, 0.007, 0.007, 0.002, 12, { rx: 0, rz: Math.PI / 2 });
    }
    box(black, 0, 0.0795, 0.035, 0.05, 0.008, 0.25, 0.003);
    for (const s of [-1, 1]) { box(black, s * 0.0655, 0.008, -0.01, 0.006, 0.062, 0.09, 0.003); box(black, s * 0.05, 0.062, 0.1, 0.022, 0.028, 0.1, 0.006, { rz: s * -0.6 }); }
    // 銃身
    cyl(metal, 0, 0.012, -0.23, 0.026, 0.026, 0.2);
    for (const [z, r] of [[-0.175, 0.046], [-0.225, 0.043], [-0.335, 0.05]]) cyl(white, 0, 0.012, z, r, r, 0.022);
    for (const z of [-0.2, -0.26, -0.29]) b.add(new THREE.TorusGeometry(0.035, 0.0055, 10, 32), cyan, 0, 0.012, z, 0, 0, 0, o);
    cyl(black, 0, 0.012, -0.362, 0.036, 0.042, 0.035);
    b.add(new THREE.TorusGeometry(0.027, 0.006, 10, 32), pink, 0, 0.012, -0.382, 0, 0, 0, o);
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + Math.PI / 2; box(white, Math.cos(a) * 0.047, 0.012 + Math.sin(a) * 0.047, -0.31, 0.016, 0.016, 0.12, 0.006); box(black, Math.cos(a) * 0.05, 0.012 + Math.sin(a) * 0.05, -0.376, 0.014, 0.014, 0.03, 0.004); }
    // 下の支えと上の照準
    box(black, 0, -0.045, -0.15, 0.052, 0.038, 0.17, 0.012);
    box(cyan, 0, -0.066, -0.15, 0.03, 0.003, 0.14, 0.001);
    box(black, 0, 0.088, 0.09, 0.03, 0.016, 0.1, 0.004);
    box(black, -0.02, 0.112, 0.11, 0.006, 0.038, 0.012, 0.002); box(black, 0.02, 0.112, 0.11, 0.006, 0.038, 0.012, 0.002);
    box(black, 0, 0.133, 0.11, 0.046, 0.006, 0.012, 0.002);
    box(pink, 0, 0.099, 0.11, 0.006, 0.006, 0.006, 0.001);
    // 握りと引き金
    box(grip, 0, -0.11, 0.115, 0.062, 0.15, 0.072, 0.022, { rx: 0.3 });
    box(white, 0, -0.19, 0.14, 0.07, 0.022, 0.085, 0.009, { rx: 0.3 });
    box(metal, 0, -0.07, 0.055, 0.012, 0.04, 0.012, 0.004, { rx: -0.3 });
    b.add(new THREE.TorusGeometry(0.036, 0.006, 8, 24, Math.PI), black, 0, -0.06, 0.052, Math.PI, Math.PI / 2, 0, o);
    // 後ろの部分
    box(black, 0, 0.008, 0.215, 0.092, 0.085, 0.07, 0.022);
    box(white, 0, 0.052, 0.225, 0.07, 0.03, 0.06, 0.012);
    box(cyan, 0, 0.008, 0.252, 0.05, 0.01, 0.003, 0.001);
    b.build(this.gun);
    // エネルギーの通る透明な管
    this.tubeU = { uTime: { value: 0 }, uCharge: { value: 0 } };
    const tube = new THREE.ShaderMaterial({
      uniforms: this.tubeU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalMatrix*normal; vV = -mv.xyz; gl_Position = projectionMatrix*mv; }',
      fragmentShader: `uniform float uTime, uCharge; varying vec2 vUv; varying vec3 vN, vV;
        void main(){ float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 1.5);
          float flow = pow(0.5 + 0.5*sin(vUv.y*22.0 - uTime*9.0), 6.0);
          vec3 c = mix(vec3(0.15,0.9,1.0), vec3(1.0,0.3,0.8), vUv.y)*(0.55 + flow*2.2 + uCharge*2.0) + vec3(1.0)*f*0.7;
          gl_FragColor = vec4(c, clamp(0.3 + f*0.6 + flow*0.45, 0.0, 1.0)); }`,
    });
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.045, 0.075, 0.18), new THREE.Vector3(s * 0.078, 0.066, 0.08), new THREE.Vector3(s * 0.066, 0.04, -0.06), new THREE.Vector3(s * 0.038, 0.035, -0.17)]);
      const g = new THREE.TubeGeometry(curve, 40, 0.0105, 10);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i); uv.setXY(i, uv.getY(i), u); }
      this.gun.add(new THREE.Mesh(g, tube));
    }
    this.orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02, 1), new THREE.MeshBasicMaterial({ color: C('#bff8ff', 2.6) })); this.orb.position.set(0, 0.096, -0.04); this.gun.add(this.orb);
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0032, 8, 32), cyan.clone()); this.halo.material.vertexColors = false; this.halo.position.copy(this.orb.position); this.gun.add(this.halo);
    // 銃口の光
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(160,250,255,0.9)'], [0.6, 'rgba(255,90,210,0.35)'], [1, 'rgba(255,90,210,0)']]), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, color: C('#ffffff', 2) }));
    this.flash.position.set(0, 0.012, -0.41); this.flash.visible = false; this.gun.add(this.flash);
    this.recoil = 0; this.vel = 0; this.flashT = 0; this.swayX = 0; this.swayY = 0; this.base = new THREE.Vector3(0.2, -0.212, -0.61);
  }
  resize(aspect) {
    this.camera.aspect = aspect; this.camera.updateProjectionMatrix();
    const halfW = Math.tan(this.camera.fov * Math.PI / 360) * 0.56 * aspect;
    this.base.x = Math.min(0.3, Math.max(0.09, halfW * 0.56));
    this.root.scale.setScalar(aspect < 0.9 ? 0.74 : 1);
    if (aspect < 0.9) this.base.x = 0.055;
  }
  fire() { this.vel += 1.5; this.flashT = 0.07; this.flash.material.rotation = Math.random() * 6.28; }
  look(dx, dy) { this.swayX = Math.max(-0.03, Math.min(0.03, this.swayX - dx * 0.00012)); this.swayY = Math.max(-0.025, Math.min(0.025, this.swayY + dy * 0.00012)); }
  update(dt, t, beat) {
    // ばねで戻る反動
    for (let k = dt; k > 0; k -= 0.008) { const h = Math.min(0.008, k); this.vel += (-this.recoil * 420 - this.vel * 30) * h; this.recoil += this.vel * h; }
    const r = Math.max(-0.02, Math.min(0.09, this.recoil));
    const damp = Math.exp(-dt * 9); this.swayX *= damp; this.swayY *= damp;
    this.root.position.set(this.base.x + this.swayX, this.base.y + this.swayY - beat * 0.0035, this.base.z + r * 0.9);
    this.root.rotation.set(0.03 + r * 2.1 + this.swayY * 0.8, 0.17 + this.swayX * 1.2, 0.05);
    this.flashT -= dt;
    this.flash.visible = this.flashT > 0; this.flash.scale.setScalar(0.11 + Math.max(0, this.flashT) * 1.5);
    this.tubeU.uTime.value = t; this.tubeU.uCharge.value = Math.max(0, this.flashT) * 12;
    this.halo.rotation.set(t * 2.3, t * 1.7, 0); this.orb.scale.setScalar(1 + beat * 0.3);
  }
  // 画面上の銃口の位置を、本編の世界座標に直す（光弾の出どころ）
  muzzleWorld(mainCamera, out) {
    out.set(0, 0.012, -0.39).applyEuler(this.root.rotation).multiply(this.root.scale).add(this.root.position);
    const k = Math.tan(mainCamera.fov * Math.PI / 360) / Math.tan(this.camera.fov * Math.PI / 360);
    out.x *= k; out.y *= k;
    mainCamera.updateMatrixWorld();
    return out.applyMatrix4(mainCamera.matrixWorld);
  }
}
