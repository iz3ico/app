// INDUSTRIAL:屋内倉庫。鉄骨と天窓、波板の壁、コンテナと木箱、舞うほこり。
import * as THREE from 'three';
import { World, Nav } from '../core/physics.js';
import { pbr, std, model } from '../core/assets.js';
import { makeSky, envFromRoom } from '../core/sky.js';
import { rng } from '../core/util.js';
import { Kit, uvm, sign, canvasTex, FONT } from '../world/kit.js';
import { dustMotes, weatherEnv, propMaterials, barricade, sandbags, pallets, tires, baseCamp, setWet } from '../world/common.js';

const HX = 22, HZ = 30, H = 9;
const L = (r, g, b) => new THREE.Color().setRGB(r, g, b);

// 水たまりに、その場の物を映す:床の高さを鏡にしたカメラで、半分の解像度に1回描く(影は描き直さない)
function puddleReflection(y, material, hidden) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), cam = new THREE.PerspectiveCamera(), mat = new THREE.Matrix4();
  const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), planes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -y + .02)];
  const size = new THREE.Vector2(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), on = { value: 0 }, view = new THREE.Frustum(), vp = new THREE.Matrix4();
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uRefl: { value: rt.texture }, uReflMat: { value: mat }, uReflOn: on });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;').replace('#include <project_vertex>', '#include <project_vertex>\n vRW=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRefl;uniform mat4 uReflMat;uniform float uReflOn;varying vec3 vRW;')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      if(uReflOn>.5){ vec4 rc=uReflMat*vec4(vRW,1.); vec3 rf=texture2D(uRefl,clamp(rc.xy/rc.w,.001,.999)).rgb;
        float f=.55+.45*pow(1.-clamp(normalize(cameraPosition-vRW).y,0.,1.),3.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb*.6,rf,f);
        gl_FragColor.a=smoothstep(.06,.34,gl_FragColor.a)*.93; }`);
  };
  material.customProgramCacheKey = () => 'puddle';
  return {
    render(renderer, scene, camera, resScale) {
      on.value = resScale < .85 ? 0 : 1; // 重い端末(解像度を下げた時)は止める
      if (!on.value) return;
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      if (!hidden.some(o => o.isMesh && view.intersectsObject(o))) return; // 水たまりが見えない時は描かない
      renderer.getDrawingBufferSize(size);
      const w = Math.max(64, size.x >> 1), h = Math.max(64, size.y >> 1);
      if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      camera.getWorldPosition(pos); camera.getWorldQuaternion(q);
      const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q), u = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
      cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      cam.position.set(pos.x, 2 * y - pos.y, pos.z); cam.up.set(u.x, -u.y, u.z); cam.lookAt(pos.x + f.x, 2 * y - (pos.y + f.y), pos.z + f.z); cam.updateMatrixWorld();
      mat.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      const shown = hidden.map(o => o.visible), old = renderer.clippingPlanes;
      hidden.forEach(o => { o.visible = false; });
      renderer.clippingPlanes = planes; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
      renderer.clippingPlanes = old; renderer.setRenderTarget(null);
      hidden.forEach((o, i) => { o.visible = shown[i]; });
    },
    dispose() { rt.dispose(); },
  };
}

export async function build(ctx) {
  const hi = ctx.quality === 'high';
  const [P, concrete, corr, rust, wall, paint, barrelsS, crateS] = await Promise.all([
    propMaterials(), pbr('concrete'), pbr('corrugated'), pbr('rust'), pbr('wall'), pbr('paint'), model('barrels'), model('crate')]);
  setWet(0);
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const world = new World({ minX: -HX, maxX: HX, minZ: -HZ, maxZ: HZ });
  const kit = new Kit({ grime: 0.4, chunk: 24 });
  const r = rng(555);
  const sunDir = new THREE.Vector3(0.38, 0.86, 0.3).normalize();
  const env = weatherEnv('clear', { sunDir, sunColor: L(1.0, 0.88, 0.68), fogColor: L(0.16, 0.17, 0.18), fogSun: L(0.6, 0.5, 0.34), fogDensity: 0.012, fogHeight: 0.02, rays: 0, exposure: 1.18, bloom: 0.5, bloomThr: 1.2, aoRadius: 0.9, sat: 0.96, contrast: 1.07, lift: [0.004, 0.006, 0.01], gain: [1.03, 1.0, 0.95], vignette: 0.3 });

  const M = {
    floor: uvm(std(concrete, { color: 0xc4c2bc, rough: 0.7, ns: 0.8 }), 3.4),
    wall: uvm(std(wall, { color: 0xc9c5ba, rough: 1 }), 3.2),
    sheet: uvm(std(corr, { color: 0x9aa4a8, rough: 0.62, metal: 0.55, side: THREE.DoubleSide }), 2.0),
    roof: uvm(std(corr, { color: 0x6b7276, rough: 0.7, metal: 0.4, side: THREE.DoubleSide }), 2.0),
    steel: uvm(std(paint, { color: 0x58606a, rough: 0.55, metal: 0.65 }), 1.5),
    yellow: uvm(std(paint, { color: 0xd6a026, rough: 0.55, metal: 0.25 }), 1.5),
    rust: P.rust, pipe: uvm(std(rust, { color: 0xb8a898, rough: 0.9, metal: 0.6 }), 0.9),
    cont: [0x8a3b30, 0x2f5a78, 0x4f6b45, 0x9a7a35].map(c => uvm(std(corr, { color: c, rough: 0.66, metal: 0.4 }), 1.3)),
    lamp: uvm(new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffd9a0, emissiveIntensity: 5 }), 1),
    glass: uvm(new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xcfe2ff, emissiveIntensity: 1.5 }), 1),
    line: uvm(new THREE.MeshStandardMaterial({ color: 0xc79a22, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), 1),
    white: uvm(new THREE.MeshStandardMaterial({ color: 0xcfd2d0, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), 1),
  };

  // ---- 床 ----
  kit.box(M.floor, 0, -0.3, 0, HX * 2 + 0.6, 0.3, HZ * 2 + 0.6, { cast: false, grime: 0 });
  for (const x of [-15, 15]) kit.box(M.line, x, 0.001, 0, 0.14, 0.004, HZ * 2 - 6, { cast: false, grime: 0 });
  for (const z of [-22, 22]) for (let x = -14; x <= 14; x += 1.2) kit.box(x % 2.4 < 1.2 ? M.line : M.white, x, 0.001, z, 0.7, 0.004, 0.16, { cast: false, grime: 0, ry: 0.6 });
  // 水たまりと油じみ(映り込み)
  const stain = canvasTex(256, 256, (c, W) => { for (let i = 0; i < 70; i++) { const x = W / 2 + (r() - 0.5) * W * 0.55, y = W / 2 + (r() - 0.5) * W * 0.55, rad = 6 + r() * 34; const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); } });
  const pud = new THREE.MeshStandardMaterial({ color: 0x6a7074, roughness: 0.05, metalness: 0.7, opacity: 0.75, alphaMap: stain, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, envMapIntensity: 2.2 });
  stain.colorSpace = THREE.NoColorSpace;
  stain.userData.redraw((c, W) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, W); for (let i = 0; i < 80; i++) { const x = W / 2 + (r() - 0.5) * W * 0.55, y = W / 2 + (r() - 0.5) * W * 0.55, rad = 8 + r() * 30; const g = c.createRadialGradient(x, y, rad * 0.5, x, y, rad); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); } });
  const puddles = [];
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), pud); m.rotation.x = -Math.PI / 2; m.rotation.z = r.range(0, 6); m.position.set(r.range(-18, 18), 0.006, r.range(-25, 25)); m.scale.set(r.range(1.5, 4.5), r.range(1.2, 3.5), 1); m.receiveShadow = true; root.add(m); puddles.push(m); }

  // ---- 壁 ----
  for (const s of [-1, 1]) {
    kit.box(M.wall, s * (HX + 0.15), 0, 0, 0.3, 3.0, HZ * 2 + 0.6, { grime: 0.5 });
    kit.box(M.sheet, s * (HX + 0.18), 3.0, 0, 0.08, 2.6, HZ * 2 + 0.6, { grime: 0 });
    kit.box(M.sheet, s * (HX + 0.18), 7.0, 0, 0.08, H - 7.0, HZ * 2 + 0.6, { grime: 0 });
    for (let z = -HZ + 2; z < HZ; z += 4) { // 高窓
      kit.box(M.glass, s * (HX + 0.16), 5.7, z, 0.02, 1.2, 3.0, { cast: false, grime: 0 });
      for (let k = -1; k <= 1; k++) kit.box(M.steel, s * (HX + 0.12), 5.6, z + k * 1.0, 0.06, 1.4, 0.07, { grime: 0 });
    }
    kit.box(M.sheet, s * (HX + 0.18), 5.6, 0, 0.04, 0.1, HZ * 2 + 0.6, { grime: 0 });
    kit.box(M.wall, 0, 0, s * (HZ + 0.15), HX * 2 + 0.6, 3.0, 0.3, { grime: 0.5 });
    kit.box(M.sheet, 0, 3.0, s * (HZ + 0.18), HX * 2 + 0.6, H - 3.0 + 1.2, 0.08, { grime: 0 });
    // 大扉
    for (const x of [-13, 13]) {
      kit.box(M.rust, x, 0, s * (HZ - 0.05), 4.6, 4.4, 0.08, { grime: 0.4 });
      for (let y = 0.3; y < 4.4; y += 0.34) kit.box(M.steel, x, y, s * (HZ - 0.11), 4.6, 0.04, 0.03, { grime: 0.2 });
      for (const e of [-2.38, 2.38]) kit.box(M.yellow, x + e, 0, s * (HZ - 0.14), 0.18, 4.6, 0.22);
    }
  }
  // ---- 屋根・鉄骨・天窓 ----
  const lanes = [-HX - 0.3, -13.2, -10.8, -1.2, 1.2, 10.8, 13.2, HX + 0.3];
  for (let i = 0; i < lanes.length - 1; i += 2) kit.box(M.roof, (lanes[i] + lanes[i + 1]) / 2, H + 0.6, 0, lanes[i + 1] - lanes[i], 0.1, HZ * 2 + 0.6, { grime: 0 });
  for (const x of [-12, 0, 12]) for (let z = -HZ; z <= HZ; z += 3) kit.box(M.steel, x, H + 0.55, z, 2.4, 0.08, 0.12, { grime: 0 });
  for (let z = -HZ + 3; z <= HZ - 3; z += 6) {
    kit.box(M.steel, 0, H - 0.6, z, HX * 2, 0.14, 0.12, { grime: 0 });
    kit.box(M.steel, 0, H + 0.45, z, HX * 2, 0.12, 0.1, { grime: 0 });
    for (let x = -HX; x < HX - 0.1; x += 2.75) { kit.rod(M.steel, [x, H - 0.55, z], [x + 1.375, H + 0.5, z], 0.04, 5); kit.rod(M.steel, [x + 1.375, H + 0.5, z], [x + 2.75, H - 0.55, z], 0.04, 5); }
    for (const x of [-HX + 0.3, -7.5, 7.5, HX - 0.3]) {
      // H形鋼の柱
      kit.box(M.steel, x, 0, z, 0.06, H - 0.5, 0.26); for (const e of [-0.15, 0.15]) kit.box(M.steel, x + e, 0, z, 0.04, H - 0.5, 0.3);
      kit.box(M.yellow, x, 0, z, 0.4, 1.1, 0.36, { bevel: 0.02 });
      kit.box(M.steel, x, 0, z, 0.5, 0.04, 0.46, { grime: 0 });
      world.box(x, z, 0.42, 0.38, 0, H);
    }
  }
  // ---- 配管・ダクト・電気箱 ----
  for (const s of [-1, 1]) {
    for (const [y, rad] of [[3.3, 0.09], [3.6, 0.06], [4.7, 0.14]]) kit.rod(M.pipe, [s * (HX - 0.25), y, -HZ + 0.3], [s * (HX - 0.25), y, HZ - 0.3], rad, 12);
    for (let z = -HZ + 5; z < HZ - 3; z += 11) {
      kit.rod(M.pipe, [s * (HX - 0.25), 0, z], [s * (HX - 0.25), 3.6, z], 0.07, 10);
      kit.box(M.steel, s * (HX - 0.14), 1.2, z + 2.5, 0.22, 0.9, 0.7, { bevel: 0.03 });
      kit.cyl(M.yellow, s * (HX - 0.26), 1.75, z + 2.5, 0.05, 0.05, 0.05, { rz: Math.PI / 2, seg: 12 });
    }
  }
  kit.cyl(M.sheet, -16, H - 1.6, 0, 0.45, 0.45, HZ * 2 - 2, { rx: Math.PI / 2, seg: 24, grime: 0 });
  for (let z = -HZ + 4; z < HZ; z += 7) { kit.cyl(M.steel, -16, H - 1.6, z, 0.48, 0.48, 0.14, { rx: Math.PI / 2, seg: 24, grime: 0 }); kit.rod(M.steel, [-16, H - 1.15, z], [-16, H + 0.6, z], 0.02, 5); }

  // ---- 吊り下げ灯 ----
  const lampPos = [];
  for (const x of [-15, -5, 5, 15]) for (let z = -21; z <= 21; z += 14) {
    kit.rod(M.steel, [x, H - 1.9, z], [x, H + 0.5, z], 0.015, 4);
    kit.cyl(M.steel, x, H - 2.2, z, 0.14, 0.44, 0.32, { seg: 20, open: true, grime: 0, cast: false });
    kit.cyl(M.lamp, x, H - 2.19, z, 0.22, 0.22, 0.04, { seg: 20, cast: false, grime: 0 });
    lampPos.push([x, H - 2.4, z]);
  }

  // ---- 遮蔽:コンテナ ----
  const container = (x, z, ry, mi, open = false, y = 0) => {
    const m = M.cont[mi % 4], Lx = 6, W = 2.4, Hh = 2.5, c = Math.cos(ry), s = Math.sin(ry);
    const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const box = (mat, lx, ly, lz, w, h, d, o = {}) => { const [px, pz] = at(lx, lz); kit.box(mat, px, y + ly, pz, w, h, d, { ry, ...o }); };
    for (const sz of [-1, 1]) {
      box(m, 0, 0.14, sz * (W / 2 - 0.03), Lx - 0.2, Hh - 0.26, 0.05);
      for (let lx = -Lx / 2 + 0.3; lx < Lx / 2 - 0.2; lx += 0.29) box(m, lx, 0.16, sz * (W / 2), 0.12, Hh - 0.3, 0.035, { bevel: 0.014 });
      for (const ly of [0, Hh - 0.14]) box(M.steel, 0, ly, sz * (W / 2), Lx, 0.14, 0.09);
      for (const lx of [-Lx / 2, Lx / 2]) box(M.steel, lx, 0, sz * (W / 2), 0.13, Hh, 0.13);
    }
    box(M.steel, 0, Hh - 0.04, 0, Lx - 0.05, 0.05, W);
    box(m, -Lx / 2 + 0.02, 0.14, 0, 0.05, Hh - 0.26, W - 0.1);
    for (const e of [-Lx / 2, Lx / 2]) for (const ly of [0, Hh - 0.14]) box(M.steel, e, ly, 0, 0.09, 0.14, W);
    if (!open) { box(m, Lx / 2 - 0.02, 0.14, 0, 0.05, Hh - 0.26, W - 0.1); for (const lz of [-0.75, -0.25, 0.25, 0.75]) box(M.pipe, Lx / 2 + 0.03, 0.14, lz, 0.04, Hh - 0.3, 0.04); }
    if (open) { // くぐり抜けられる
      const [a1, b1] = at(0, -W / 2), [a2, b2] = at(0, W / 2); world.box(a1, b1, Lx, 0.14, y, y + Hh, ry); world.box(a2, b2, Lx, 0.14, y, y + Hh, ry);
    } else world.box(x, z, Lx + 0.1, W + 0.08, y, y + Hh, ry);
  };
  // 点対称に並べる(両チーム公平)
  const sym = fn => { fn(1); fn(-1); };
  sym(k => {
    container(-11 * k, 12 * k, 0.08, k > 0 ? 0 : 1);
    container(8 * k, 16 * k, Math.PI / 2 - 0.05, 2, true);
    container(16 * k, 3 * k, Math.PI / 2, k > 0 ? 1 : 0);
    if (k > 0) container(16 * k, 3 * k, Math.PI / 2 + 0.06, 3, false, 2.5);
    else container(16 * k, 3 * k, Math.PI / 2 - 0.06, 3, false, 2.5);
  });
  container(0, 0, 0, 3, true);

  const barrelMeshes = []; barrelsS.traverse(o => { if (o.isMesh && /barrel0/.test(o.name)) barrelMeshes.push(o); });
  const crateMeshes = []; crateS.traverse(o => { if (o.isMesh) crateMeshes.push(o); });
  const barrel = (x, z, k) => {
    const o = barrelMeshes[k % barrelMeshes.length], g = o.geometry.clone(); g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -g.boundingBox.min.y, -c.z);
    const m = new THREE.Mesh(g, o.material); m.position.set(x, 0, z); m.rotation.y = k * 1.7; m.castShadow = m.receiveShadow = true; root.add(m);
    world.cyl(x, z, 0.38, 0, 0.92);
  };
  const metalDrum = (x, z, mi) => { kit.cyl(M.cont[mi % 4], x, 0, z, 0.3, 0.3, 0.9, { seg: 24 }); for (const y of [0.02, 0.3, 0.6, 0.87]) kit.cyl(M.steel, x, y, z, 0.312, 0.312, 0.035, { seg: 24 }); world.cyl(x, z, 0.32, 0, 0.93); };
  const crate = (x, z, a, lv = 0, s = 1.7) => {
    const g = new THREE.Group(); for (const o of crateMeshes) { const m = new THREE.Mesh(o.geometry, o.material); m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.scale.setScalar(s); g.position.set(x, lv * 0.39 * s, z); g.rotation.y = a; root.add(g);
    if (!lv) world.box(x, z, 0.83 * s, 0.36 * s, 0, 1.2, a);
  };
  const bigBox = (x, z, a, w, h, d, y = 0) => { // 大きな梱包木箱
    kit.box(P.wood, x, y, z, w, h, d, { ry: a, bevel: 0.015 });
    const c = Math.cos(a), s = Math.sin(a), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const [px, pz] = at(sx * (w / 2 - 0.04), sz * (d / 2 - 0.04)); kit.box(P.woodDark, px, y, pz, 0.11, h + 0.01, 0.11, { ry: a }); }
    for (const sz of [-1, 1]) for (const ly of [0.02, h - 0.1]) { const [px, pz] = at(0, sz * (d / 2 + 0.005)); kit.box(P.woodDark, px, y + ly, pz, w, 0.09, 0.03, { ry: a }); }
    world.box(x, z, w, d, y, y + h, a);
  };
  sym(k => {
    bigBox(-3 * k, 13 * k, 0.2, 1.5, 1.3, 1.2); bigBox(-4.6 * k, 12.6 * k, -0.1, 1.2, 0.9, 1.1); bigBox(-3.1 * k, 13 * k, 0.45, 1.0, 0.8, 0.9, 1.3);
    bigBox(12 * k, 20 * k, -0.4, 1.6, 1.2, 1.1); bigBox(3 * k, 7 * k, 0.1, 2.2, 1.15, 1.0); bigBox(-17 * k, 20 * k, 0.9, 1.4, 1.4, 1.3);
    bigBox(-10 * k, 3.5 * k, -0.2, 1.3, 1.2, 1.3); bigBox(-10.4 * k, 4.9 * k, 0.3, 1.0, 0.7, 1.0);
    pallets(kit, world, P, 5 * k, 23 * k, 0.2, 8, 3); pallets(kit, world, P, -16 * k, 9 * k, 1.4, 6, 5); pallets(kit, world, P, 18.5 * k, 13 * k, 0.1, 3, 7);
    barrel(11 * k, 8 * k, 1); barrel(11.9 * k, 8.3 * k, 2); barrel(11.2 * k, 9 * k, 3); metalDrum(-19 * k, 3 * k, 1); metalDrum(-19.4 * k, 3.9 * k, 2); metalDrum(-18.5 * k, 4 * k, 0);
    crate(-7 * k, 19 * k, 0.3); crate(-7 * k, 19 * k, 0.45, 1); crate(-5.6 * k, 19.2 * k, -0.2); crate(17 * k, -8 * k, 1.2);
    barricade(kit, world, P, 2.5 * k, 18.5 * k, 0, 2.4, 1.25, 4); barricade(kit, world, P, -13 * k, -2 * k, Math.PI / 2, 2.2, 1.25, 9);
    sandbags(kit, world, P, -1.5 * k, 4.5 * k, 0.1, 2.6, 5, 11); sandbags(kit, world, P, 9 * k, -1.5 * k, 1.5, 2.4, 5, 12);
    tires(root, world, P, 19 * k, 22 * k, 5); tires(root, world, P, 6.2 * k, 10.5 * k, 4);
  });
  // 荷物棚(高いラック)
  sym(k => {
    const x = 19.5 * k;
    for (let z = -13; z <= -4; z += 3) for (const dx of [-0.55, 0.55]) kit.box(M.steel, x + dx, 0, z * k, 0.09, 5.2, 0.09);
    for (const y of [0.2, 1.9, 3.6]) {
      for (const dx of [-0.55, 0.55]) kit.box(M.yellow, x + dx, y, -8.5 * k, 0.08, 0.14, 9);
      for (let z = -12.2; z < -4; z += 1.5) if (r() < 0.82) { const h = r.range(0.6, 1.25); kit.box(r() < 0.5 ? P.wood : P.canvas, x, y + 0.14, z * k, 1.05, h, r.range(1.0, 1.35), { bevel: 0.04, ry: r.range(-0.05, 0.05), grime: 0 }); }
    }
    world.box(x, -8.5 * k, 1.3, 9.2, 0, 5);
  });

  // ---- 掲示 ----
  const board = (text, sub, x, y, z, ry, bg = '#1a1d20') => sign(root, 4.2, 1.1, x, y, z, ry, (c, W, h) => { c.fillStyle = bg; c.fillRect(0, 0, W, h); c.fillStyle = '#eee'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${h * 0.42}px ${FONT}`; c.fillText(text, W / 2, h * 0.4); c.font = `600 ${h * 0.18}px ${FONT}`; c.fillStyle = '#e0ad3b'; c.fillText(sub, W / 2, h * 0.77); }, { px: 768 });
  board('BAY 01', 'FIELD ZERO INDUSTRIAL', 0, 5.2, -HZ + 0.1, 0); board('BAY 02', 'ゴーグルを外さないこと', 0, 5.2, HZ - 0.1, Math.PI);
  board('SAFETY FIRST', '足元に注意', -HX + 0.1, 2.0, 0, Math.PI / 2, '#3a2d12'); board('NO ENTRY 立入禁止', '関係者以外', HX - 0.1, 2.0, 0, -Math.PI / 2, '#3a1714');

  baseCamp(root, kit, world, P, 0, 0, 26.6, 1, 0);
  baseCamp(root, kit, world, P, 1, 0, -26.6, -1, 0);
  kit.build(root);

  // ---- 天窓の光の筋 ----
  const shaftTex = canvasTex(64, 256, (c, W, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, h); const e = c.createLinearGradient(0, 0, W, 0); c.globalCompositeOperation = 'destination-in'; e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.5, 'rgba(0,0,0,1)'); e.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = e; c.fillRect(0, 0, W, h); });
  const shaftM = new THREE.MeshBasicMaterial({ map: shaftTex, color: new THREE.Color(0.5, 0.42, 0.28), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0.16 });
  const shaftLen = 10.5;
  for (const x of [-12, 0, 12]) for (let z = -25; z <= 25; z += 7.2) {
    const top = new THREE.Vector3(x + r.range(-0.4, 0.4), H + 0.4, z + r.range(-1, 1)), bot = top.clone().addScaledVector(sunDir, -shaftLen);
    for (const off of [0, 1]) {
      const g = new THREE.BufferGeometry(), w = r.range(1.0, 1.9);
      const side = off ? new THREE.Vector3(0, 0, w) : new THREE.Vector3(w, 0, 0);
      const p = [top.clone().addScaledVector(side, -0.5), top.clone().addScaledVector(side, 0.5), bot.clone().addScaledVector(side, -0.9), bot.clone().addScaledVector(side, 0.9)];
      g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(v => [v.x, v.y, v.z]), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2)); g.setIndex([0, 2, 1, 1, 2, 3]);
      const m = new THREE.Mesh(g, shaftM); m.renderOrder = 4; root.add(m);
    }
  }
  const dust = dustMotes(hi ? 1100 : 400, 0xffe2b0, 0.011, 16, 0.45); root.add(dust);
  const sky = makeSky({ ...env, cloud: 0.3 }); scene.add(sky);

  // ---- 光 ----
  const roomRT = envFromRoom(ctx.renderer, { wall: 0x54585a, floor: 0x3c3a36, ceil: 0x2a2c2e, panels: [
    { w: 1.4, h: 10, color: 0xdbe8ff, power: 6, pos: [-3, 2.95, 0] }, { w: 1.4, h: 10, color: 0xfff0d8, power: 6, pos: [3, 2.95, 0] }, { w: 10, h: 1, color: 0xcfe0ff, power: 2.4, pos: [-5.9, 1, 0] }, { w: 10, h: 1, color: 0xcfe0ff, power: 2.4, pos: [5.9, 1, 0] }] });
  scene.environment = roomRT.texture; scene.environmentIntensity = 1.0;
  scene.add(new THREE.HemisphereLight(0xcfdcf0, 0x4d4436, 1.0));
  const sun = new THREE.DirectionalLight(env.sunColor, 5.2); sun.position.copy(sunDir).multiplyScalar(70); sun.castShadow = true;
  const sm = hi ? 4096 : 2048; sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 20, far: 130 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; scene.add(sun);
  for (const [x, z] of hi ? [[-10, -14], [10, -14], [-10, 14], [10, 14], [0, 0], [0, -22], [0, 22]] : [[-8, 0], [8, 0], [0, -18], [0, 18]]) { const pl = new THREE.PointLight(0xffd9a6, hi ? 40 : 70, hi ? 18 : 26, 1.6); pl.position.set(x, 5.6, z); scene.add(pl); }

  const reflection = hi ? puddleReflection(0.006, pud, [...puddles, dust]) : null;
  const nav = new Nav(world, 1.1);
  const spawnLine = (z, ry) => [-6, -3.6, -1.2, 1.2, 3.6, 6, -4.8, 4.8].map(x => ({ x, z, ry }));
  const cover = [];
  for (const [x, z] of [[-11, 10.4], [-11, 13.6], [8, 12.4], [16, 7], [-3, 11.8], [3, 8.2], [-10, 2.2], [2.5, 19.6], [-1.5, 5.6], [11, 6.8], [-13, -3.4], [-7, 17.6], [12, 18.8], [4.4, 0], [-4.4, 0]]) { cover.push({ x, z }); cover.push({ x: -x, z: -z }); }

  return {
    id: 'industrial', scene, root, world, nav, env, out: { dispose() { reflection?.dispose(); roomRT.dispose(); sun.shadow.map?.dispose(); } }, audio: 'industrial', rain: false, indoor: true,
    spawns: [spawnLine(25.5, 0), spawnLine(-25.5, Math.PI)], bases: [{ x: 0, z: 26 }, { x: 0, z: -26 }], flag: { x: 0, z: 0 }, cover,
    targets: [[0, 12], [-8, 8], [6, 4], [13, 12], [-18, 14], [0, -6], [-7, -10], [15, -15], [-12, 22], [5, -20]],
    surface: () => 'stone',
    beforeRender: reflection && ((renderer, camera, resScale) => reflection.render(renderer, scene, camera, resScale)),
    update(dt, t, cam) { dust.userData.update(dt, t); },
    overview: { pos: new THREE.Vector3(15, 6.5, 24), look: new THREE.Vector3(-3, 1.2, 0) },
  };
}
export { Nav };
