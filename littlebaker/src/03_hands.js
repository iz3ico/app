// ================= first-person hands =================
// local frame: wrist at origin, back of hand +y, fingers toward -z. Right hand: thumb on -x.
const POSES = {
  relax: { f: [[0.28, 0.42, 0.3], [0.3, 0.45, 0.3], [0.34, 0.5, 0.32], [0.4, 0.55, 0.35]], sp: 0.05, t: [0.55, -0.25, 0.25, 0.3], wp: -0.05, wr: 0.12 },
  hover: { f: [[0.18, 0.3, 0.2], [0.2, 0.32, 0.22], [0.24, 0.36, 0.24], [0.3, 0.4, 0.26]], sp: 0.08, t: [0.6, -0.2, 0.2, 0.25], wp: -0.08, wr: 0.08 },
  flat: { f: [[0.04, 0.06, 0.03], [0.04, 0.06, 0.03], [0.05, 0.07, 0.04], [0.06, 0.08, 0.04]], sp: 0.1, t: [0.75, -0.08, 0.1, 0.1], wp: 0.0, wr: 0.02 },
  heel: { f: [[0.1, 0.12, 0.08], [0.1, 0.12, 0.08], [0.12, 0.14, 0.09], [0.14, 0.16, 0.1]], sp: 0.06, t: [0.6, -0.05, 0.1, 0.15], wp: 0.32, wr: 0.0 },
  cup: { f: [[0.5, 0.55, 0.4], [0.52, 0.58, 0.42], [0.56, 0.6, 0.42], [0.6, 0.62, 0.45]], sp: 0.04, t: [0.45, -0.4, 0.35, 0.35], wp: -0.15, wr: 0.15 },
  grab: { f: [[0.9, 1.0, 0.7], [0.95, 1.05, 0.72], [1.0, 1.05, 0.72], [1.05, 1.05, 0.75]], sp: 0.0, t: [0.35, -0.55, 0.55, 0.5], wp: -0.1, wr: 0.2 },
  point: { f: [[0.02, 0.04, 0.02], [1.35, 1.5, 1.0], [1.4, 1.5, 1.0], [1.45, 1.5, 1.0]], sp: 0.0, t: [0.25, -0.65, 0.7, 0.5], wp: -0.35, wr: 0.15 },
  hold: { f: [[1.05, 1.1, 0.75], [1.1, 1.15, 0.8], [1.15, 1.15, 0.8], [1.2, 1.15, 0.8]], sp: 0.0, t: [0.2, -0.7, 0.55, 0.45], wp: -0.25, wr: 0.45 },
  pin: { f: [[0.55, 0.35, 0.2], [0.55, 0.35, 0.2], [0.58, 0.36, 0.22], [0.6, 0.38, 0.22]], sp: 0.05, t: [0.7, -0.2, 0.15, 0.2], wp: -0.05, wr: 0.0 },
};
// contact anchors (local) per pose: where the hand touches the target point
const ANCH = { relax: [0, -0.03, -0.07], hover: [0, -0.03, -0.075], flat: [0, -0.02, -0.06], heel: [0, -0.022, -0.03], cup: [0, -0.02, -0.075], grab: [0, -0.025, -0.08], point: [-0.026, -0.012, -0.165], hold: [0, -0.03, -0.07], pin: [0, -0.034, -0.06] };

const M_skin = new THREE.MeshPhysicalMaterial({ color: 0xf0c3a6, roughness: 0.62, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffb09a), emissive: 0x3a1206, emissiveIntensity: 0.35, vertexColors: true });
const M_nail = new THREE.MeshPhysicalMaterial({ color: 0xf6d8cb, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 });
function skinGeom(g, seed = 1, redTip = 0) {
  const P = g.attributes.position, c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const n = fbm3(P.getX(i) * 120 + seed, P.getY(i) * 120, P.getZ(i) * 120, 2);
    const k = 0.95 + 0.08 * n; const rt = redTip * smooth(-0.004, 0.012, -P.getZ(i));
    c[i * 3] = k * (1 + 0.04 * rt); c[i * 3 + 1] = k * (1 - 0.08 * rt); c[i * 3 + 2] = k * (1 - 0.08 * rt);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
function seg(len, r0, r1, seed, tip = false) {
  // true capsule from the joint (0) to the next joint (-len); round ends of the joint radius so segments blend
  const g = new THREE.CapsuleGeometry(1, 1, 8, 18), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const t = clamp(y + 0.5), r = lerp(r0, r1, t);
    let zz;
    if (y < -0.5) zz = -(y + 0.5) * r0; else if (y > 0.5) zz = -len - (y - 0.5) * r1 * (tip ? 1.05 : 1); else zz = -(y + 0.5) * len;
    P.setXYZ(i, x * r * 1.04, z * r * 0.92, zz);
  }
  g.computeVertexNormals(); return skinGeom(g, seed, tip ? 1 : 0);
}
function makeHand(left = false) {
  const root = new THREE.Group(), hand = new THREE.Group(); root.add(hand);
  const meshes = [];
  const add = (parent, g, m = M_skin) => { const me = new THREE.Mesh(g, m); me.castShadow = true; me.receiveShadow = true; parent.add(me); meshes.push(me); return me; };
  // palm: rounded box deformed into a soft dome, narrowing to the wrist
  const pg = new THREE.SphereGeometry(1, 36, 24);
  { const P = pg.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const t = (z + 1) / 2; // 0 knuckles .. 1 wrist
      const xs = lerp(0.04, 0.031, smooth(0.3, 1.0, t)) * (1 + 0.06 * Math.pow(1 - Math.abs(z), 2));
      const flatX = Math.sign(x) * Math.pow(Math.abs(x), 0.8);
      let yy = y > 0 ? y * 0.0155 * (1 - 0.3 * Math.pow(Math.abs(flatX), 2)) : y * 0.011;
      yy += 0.002 * Math.cos(flatX * 1.6);
      P.setXYZ(i, flatX * xs, yy, z * 0.05); } pg.computeVertexNormals(); }
  skinGeom(pg, 3); add(hand, pg).position.set(0, 0, -0.052);
  // heel / thenar pads
  const th = new THREE.SphereGeometry(0.02, 16, 12); th.scale(1.1, 0.75, 1.5); skinGeom(th, 4); add(hand, th).position.set(-0.024, -0.006, -0.03);
  const hp = new THREE.SphereGeometry(0.018, 16, 12); hp.scale(1.2, 0.7, 1.4); skinGeom(hp, 5); add(hand, hp).position.set(0.022, -0.007, -0.028);
  // wrist + forearm
  const arm = new THREE.Group(); arm.position.set(0, 0.002, -0.006); arm.rotation.x = 0; hand.add(arm);
  const fa = new THREE.CylinderGeometry(0.026, 0.021, 0.22, 20, 6); fa.rotateX(Math.PI / 2); fa.scale(1.2, 0.78, 1); skinGeom(fa, 6); add(arm, fa).position.set(0, 0, 0.11);
  // knit sleeve + cuff
  const sl = new THREE.CylinderGeometry(0.043, 0.036, 0.36, 24, 1, true); sl.rotateX(Math.PI / 2); const slm = new THREE.Mesh(sl, M.knit); slm.position.set(0, 0.002, 0.27); slm.castShadow = true; arm.add(slm);
  { const uv = sl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 3); }
  const cf = new THREE.TorusGeometry(0.037, 0.007, 8, 24); const cfm = new THREE.Mesh(cf, M.knit); cfm.position.set(0, 0.001, 0.09); cfm.scale.set(1.15, 0.85, 1.4); cfm.castShadow = true; arm.add(cfm);
  const slEnd = new THREE.CircleGeometry(0.036, 20); const se = new THREE.Mesh(slEnd, M.knit); se.position.set(0, 0.002, 0.091); se.scale.set(1.18, 0.82, 1); arm.add(se);
  // fingers
  const FD = [[-0.025, -0.094, 0.0089, [0.042, 0.026, 0.02]], [-0.0085, -0.099, 0.0093, [0.046, 0.029, 0.021]], [0.0085, -0.096, 0.0089, [0.043, 0.027, 0.02]], [0.0245, -0.088, 0.0079, [0.034, 0.022, 0.018]]];
  const fingers = [];
  FD.forEach(([x, z, r, L], fi) => {
    const base = new THREE.Group(); base.position.set(x, -0.002, z); hand.add(base);
    const k = add(base, new THREE.SphereGeometry(r * 1.08, 14, 10)); skinGeom(k.geometry, 10 + fi); k.scale.set(1.05, 0.9, 1.0);
    const segs = []; let parent = base;
    for (let s = 0; s < 3; s++) {
      const j = new THREE.Group(); if (s > 0) j.position.z = -L[s - 1]; parent.add(j);
      const rr0 = r * (1 - s * 0.09), rr1 = r * (0.91 - s * 0.09);
      add(j, seg(L[s], rr0, rr1, fi * 7 + s, s === 2));
      if (s === 2) { const ng = new THREE.SphereGeometry(1, 14, 8); ng.scale(rr1 * 0.78, rr1 * 0.2, L[2] * 0.4); const n = new THREE.Mesh(ng, M_nail); n.position.set(0, rr1 * 0.78, -L[2] * 0.62); n.rotation.x = -0.08; j.add(n); meshes.push(n); }
      segs.push(j); parent = j;
    }
    fingers.push({ base, segs, x });
  });
  // thumb
  const tb = new THREE.Group(); tb.position.set(-0.034, -0.008, -0.03); hand.add(tb);
  const tbm = add(tb, new THREE.SphereGeometry(0.014, 14, 10)); skinGeom(tbm.geometry, 30); tbm.scale.set(1, 0.9, 1.3);
  const tsegs = []; { let parent = tb; const TL = [0.034, 0.028, 0.024]; for (let s = 0; s < 3; s++) { const j = new THREE.Group(); if (s > 0) j.position.z = -TL[s - 1]; parent.add(j); const r = 0.0115 * (1 - s * 0.08); add(j, seg(TL[s], r, r * 0.9, 40 + s, s === 2)); if (s === 2) { const ng = new THREE.SphereGeometry(1, 14, 8); ng.scale(r * 0.75, r * 0.2, TL[2] * 0.42); const n = new THREE.Mesh(ng, M_nail); n.position.set(0, r * 0.76, -TL[2] * 0.6); j.add(n); meshes.push(n); } tsegs.push(j); parent = j; } }
  const grip = new THREE.Group(); grip.position.set(-0.004, -0.028, -0.075); hand.add(grip);
  hand.scale.setScalar(0.76);
  if (left) root.scale.x = -1;
  const H = { arm, root, hand, fingers, thumb: tb, tsegs, grip, cur: JSON.parse(JSON.stringify(POSES.relax)), pose: 'relax', pos: new THREE.Vector3(), target: new THREE.Vector3(), yaw: 0, yawT: 0, roll: 0, visible: 0, vis: 0, press: 0, left };
  scene.add(root); return H;
}
function applyPose(H, dt) {
  const P = POSES[H.pose] || POSES.relax, c = H.cur, k = 1 - Math.exp(-dt * 12);
  for (let f = 0; f < 4; f++) for (let s = 0; s < 3; s++) c.f[f][s] = lerp(c.f[f][s], P.f[f][s] + (H.press * (H.pose === 'flat' || H.pose === 'heel' ? -0.03 : 0.08)), k);
  c.sp = lerp(c.sp, P.sp, k); c.wp = lerp(c.wp, P.wp, k); c.wr = lerp(c.wr, P.wr, k); for (let i = 0; i < 4; i++) c.t[i] = lerp(c.t[i], P.t[i], k);
  H.fingers.forEach((F, fi) => {
    F.base.rotation.set(-c.f[fi][0], (fi - 1.5) * -c.sp * 0.7, 0);
    F.segs[1].rotation.x = -c.f[fi][1]; F.segs[2].rotation.x = -c.f[fi][2];
  });
  H.thumb.rotation.set(c.t[1], c.t[0], -0.5); H.tsegs[1].rotation.x = -c.t[2]; H.tsegs[2].rotation.x = -c.t[3];
  H.hand.rotation.set(c.wp, 0, c.wr);
}
const _anc = new THREE.Vector3(), _qq = new THREE.Quaternion();
function updHand(H, dt) {
  H.vis = damp(H.vis, H.visible, 6, dt);
  applyPose(H, dt);
  H.yaw = damp(H.yaw, H.yawT, 8, dt);
  // place root so the pose's anchor sits on target
  H.root.rotation.set(0, H.yaw * (H.left ? -1 : 1), 0);
  H.root.updateMatrixWorld();
  const a = ANCH[H.pose] || ANCH.relax;
  _anc.set(a[0], a[1], a[2]).applyEuler(H.hand.rotation);
  if (H.left) _anc.x *= -1;
  _anc.applyAxisAngle(new THREE.Vector3(0, 1, 0), H.root.rotation.y);
  const want = H.target.clone().sub(_anc);
  // hidden hands withdraw toward the camera / off-screen
  const off = new THREE.Vector3(H.left ? -0.22 : 0.22, -0.42, -0.05).applyQuaternion(camera.quaternion).add(camera.position);
  want.lerp(off, 1 - H.vis);
  H.pos.x = damp(H.pos.x, want.x, 14, dt); H.pos.y = damp(H.pos.y, want.y, 18, dt); H.pos.z = damp(H.pos.z, want.z, 14, dt);
  H.root.position.copy(H.pos);
  // forearm rises toward the elbow when the hand works low, drops away when the hand is lifted high
  H.arm.rotation.x = damp(H.arm.rotation.x, clamp((H.pos.y - 0.07) * 5, -0.3, 0.55) - H.hand.rotation.x * 0.6, 6, dt);
  H.root.visible = H.vis > 0.02;
}
let HR, HL;
function buildHands() {
  HR = makeHand(false); HL = makeHand(true);
  HR.yawT = 0.32; HL.yawT = 0.32; HR.visible = 0; HL.visible = 0;
  HR.target.set(0.2, 0.08, 0.15); HL.target.set(-0.2, 0.08, 0.15); HR.pos.set(0.3, 0.2, 0.5); HL.pos.set(-0.3, 0.2, 0.5);
}
function attachTool(tool, H = HR, pos = [0, 0, 0], rot = [0, 0, 0]) { H.grip.add(tool); tool.position.set(...pos); tool.rotation.set(...rot); tool.visible = true; }
function detachTool(tool, home) { scene.attach(tool); if (home) { tool.position.copy(home.p); if (home.r && home.r.isEuler) tool.rotation.copy(home.r); else tool.rotation.set(0, home.r || 0, 0); } }
