// ================= first-person hands (WebXR generic hand, MIT) =================
function skinMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(0.90, 0.67, 0.54, THREE.SRGBColorSpace), roughness: 0.56, sheen: 0.5, sheenColor: new THREE.Color(0xffb8a0), sheenRoughness: 0.5, envMapIntensity: 0.6 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uNoise = { value: NOISE3 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler3D; uniform sampler3D uNoise; varying vec3 vP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float a = texture(uNoise, vP*7.0).r, b = texture(uNoise, vP*28.0).b, c = texture(uNoise, vP*13.0+.4).r;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.03,0.84,0.80), smoothstep(0.45,0.72,a));
        diffuseColor.rgb *= 0.95 + 0.09*b;
        diffuseColor.rgb *= 1.0 - 0.06*smoothstep(0.55,0.8,c);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb*vec3(0.075,0.025,0.015);');
  };
  return m;
}
const SKIN = skinMaterial();
const NAIL = phys({ color: new THREE.Color().setRGB(0.92, 0.66, 0.6, THREE.SRGBColorSpace), roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.2 });
const SHIRT = linenMaterial('#f3ead8', '#f3ead8');
const b64buf = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

const CHAINS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const HANDS = [];

async function makeHand(side) {  // side: +1 right, -1 left
  const gltf = await new GLTFLoader().parseAsync(b64buf(side > 0 ? ASSETS.handR : ASSETS.handL), '');
  const root = gltf.scene;
  const bones = {};
  root.traverse(o => {
    if (o.isSkinnedMesh) { o.material = SKIN; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
    if (o.name) bones[o.name] = o;
  });
  const bind = {};
  for (const k in bones) bind[k] = { p: bones[k].position.clone(), q: bones[k].quaternion.clone() };

  // model: fingers -y, palm -x (right) / +x (left), thumb -z  ->  world: fingers -z, palm -y
  const basis = new THREE.Matrix4().makeBasis(V3(0, side, 0), V3(0, 0, 1), V3(side, 0, 0));
  const orient = group(0, 0, 0, null || scene);
  const holder = new THREE.Group();
  holder.quaternion.setFromRotationMatrix(basis);
  holder.scale.setScalar(8.2);
  const wrist = bind.wrist.p.clone();
  root.position.copy(wrist).negate();
  holder.add(root);
  orient.add(holder);

  // nails ride on the distal bones
  const nails = [];
  for (const chain of ['thumb', ...CHAINS]) {
    const d = chain === 'thumb' ? 'thumb-phalanx-distal' : chain + '-phalanx-distal';
    const tip = chain === 'thumb' ? 'thumb-tip' : chain + '-tip';
    const n = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), NAIL);
    orient.add(n);
    nails.push({ n, d, tip, thumb: chain === 'thumb', size: chain === 'thumb' ? 1.3 : chain === 'pinky-finger' ? 0.82 : 1 });
  }

  // forearm: skin then a rolled linen sleeve, reaching toward the player
  const fore = new THREE.Group(); orient.add(fore);
  const armGeo = new THREE.CylinderGeometry(0.25, 0.35, 1.5, 32, 6, true);
  armGeo.rotateX(Math.PI / 2); armGeo.scale(1.12, 0.82, 1);
  const armMesh = mesh(armGeo, std({ color: new THREE.Color().setRGB(0.88, 0.65, 0.52, THREE.SRGBColorSpace), roughness: 0.6 }), 0, -0.02, 0.86, fore);
  const sleeve = new THREE.CylinderGeometry(0.38, 0.5, 2.6, 36, 8, true);
  sleeve.rotateX(Math.PI / 2);
  const sp = sleeve.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), a = Math.atan2(y, x);
    const f = 1 + 0.05 * Math.sin(z * 9 + Math.sin(a * 3) * 1.8) + 0.04 * fbm3(a * 3, z * 3, side);
    sp.setXY(i, x * f * 1.04, y * f * 0.92);
  }
  sleeve.computeVertexNormals();
  mesh(sleeve, SHIRT, 0, 0.01, 2.75, fore);
  for (let k = 0; k < 2; k++) mesh(new THREE.TorusGeometry(0.385 + k * 0.012, 0.06 - k * 0.01, 12, 36), SHIRT, 0, 0.01, 1.47 + k * 0.13, fore).scale.set(1.04, 0.92, 1);

  const hand = {
    side, orient, bones, bind, nails,
    curl: 0.35, thumb: 0.3, spread: 0,
    goal: { pos: V3(side * 2.1, 0.75, 2.45), rx: -0.12, ry: side * 0.3, rz: side * 0.12, curl: 0.35, thumb: 0.3 },
    cur: { rx: -0.12, ry: side * 0.3, rz: side * 0.12 },
    rest: V3(side * 2.1, 0.75, 2.45),
  };
  orient.position.copy(hand.goal.pos);
  applyPose(hand);
  HANDS.push(hand);
  return hand;
}

const _q = new THREE.Quaternion(), _v = V3(), _m = new THREE.Matrix4();
function applyPose(h) {
  const { bones, bind, side } = h;
  const chainPose = (names, angles, axis) => {
    const R = new THREE.Quaternion(), T = V3();   // accumulated rigid transform
    for (let i = 0; i < names.length; i++) {
      const name = names[i], b = bind[name];
      const pos = b.p.clone().applyQuaternion(R).add(T);
      const a = angles[i] || 0;
      if (a) {
        const world = axis.clone().applyQuaternion(R).normalize();
        const q = new THREE.Quaternion().setFromAxisAngle(world, a);
        R.premultiply(q);
        T.sub(pos).applyQuaternion(q).add(pos);
      }
      bones[name].position.copy(pos);
      bones[name].quaternion.copy(R).multiply(b.q);
    }
  };
  const c = h.curl;
  CHAINS.forEach((ch, i) => {
    const k = c * (0.82 + i * 0.12);
    chainPose([ch + '-metacarpal', ch + '-phalanx-proximal', ch + '-phalanx-intermediate', ch + '-phalanx-distal', ch + '-tip'],
      [0, -side * k * 0.75, -side * k * 1.0, -side * k * 0.6, 0], V3(0, 0, 1));
  });
  const t = h.thumb;
  chainPose(['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
    [t * 0.35, t * 0.55, t * 0.65, 0], V3(0.15 * side, side * 0.6, -0.75 * side).normalize());
  // place nails
  h.orient.updateMatrixWorld(true);
  _m.copy(h.orient.matrixWorld).invert();
  for (const nl of h.nails) {
    const a = bones[nl.d].getWorldPosition(V3()).applyMatrix4(_m);
    const b = bones[nl.tip].getWorldPosition(V3()).applyMatrix4(_m);
    const along = b.clone().sub(a).normalize();
    const up0 = nl.thumb ? V3(-h.side * 0.8, 0.6, 0) : V3(0, 1, 0);
    const up = up0.addScaledVector(along, -up0.dot(along)).normalize();
    const right = V3().crossVectors(up, along).normalize();
    nl.n.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, along));
    nl.n.position.lerpVectors(a, b, 0.55).addScaledVector(up, 0.060 * nl.size);
    nl.n.scale.set(0.051 * nl.size, 0.017 * nl.size, 0.085 * nl.size);
  }
}

// drive a hand: hand.to({pos, rx, ry, rz, curl, thumb})
function handTo(h, g) {
  if (g.pos) h.goal.pos.copy(g.pos);
  for (const k of ['rx', 'ry', 'rz', 'curl', 'thumb']) if (g[k] !== undefined) h.goal[k] = g[k];
}
function handRest(h) {
  handTo(h, { pos: h.rest, rx: -0.12, ry: h.side * 0.3, rz: h.side * 0.12, curl: 0.35, thumb: 0.3 });
}
function restHands() { HANDS.forEach(handRest); }
function updateHands(dt) {
  const k = 1 - Math.exp(-14 * dt);
  for (const h of HANDS) {
    h.orient.position.lerp(h.goal.pos, k);
    for (const a of ['rx', 'ry', 'rz']) h.cur[a] += (h.goal[a] - h.cur[a]) * k;
    h.orient.rotation.set(h.cur.rx, h.cur.ry, h.cur.rz, 'YXZ');
    const dc = h.goal.curl - h.curl, dth = h.goal.thumb - h.thumb;
    if (Math.abs(dc) > 0.004 || Math.abs(dth) > 0.004) { h.curl += dc * k; h.thumb += dth * k; applyPose(h); }
  }
}
