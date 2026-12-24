/* ================= 雪の枝・雪の地面の影・ふる雪 ================= */
const BRANCHES = [
  { pts: [[-5.7, 2.02, -2.1], [-3.4, 1.82, -1.75], [-1.0, 1.70, -1.45], [1.4, 1.80, -1.5], [3.4, 1.72, -1.7], [5.3, 2.05, -2.15]], r: .17, x0: -4.9, x1: 4.7 },
  { pts: [[2.6, .92, -5.3], [4.2, .98, -4.7], [5.8, 1.08, -4.6], [7.0, 1.32, -4.9]], r: .12, x0: 3.1, x1: 6.3 },
];
BRANCHES.forEach(b => b.curve = new THREE.CatmullRomCurve3(b.pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'));
BRANCHES.forEach(b => b.samples = b.curve.getSpacedPoints(160));
const snowTop = .05;
/* 横の位置 x にある枝の上の点 */
function perchAt(i, x, out = {}) {
  const b = BRANCHES[i], s = b.samples; x = clamp(x, b.x0, b.x1);
  let k = 1; while (k < s.length - 1 && s[k].x < x) k++;
  const a = s[k - 1], c = s[k], t = clamp((x - a.x) / (c.x - a.x || 1), 0, 1);
  const r = b.r * lerp(1.15, .8, (k / s.length));
  out.x = x; out.y = lerp(a.y, c.y, t) + r + snowTop * .6; out.z = lerp(a.z, c.z, t); out.thick = 2 * r + snowTop * .4;
  return out;
}
const barkMat = new THREE.ShaderMaterial({
  uniforms: Object.assign({ uSnow: { value: .085 } }, fogU),
  vertexShader: COMMON + `uniform float uSnow; varying vec3 vW, vN; varying float vS;
    void main(){ vec3 n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.);
      float cov = smoothstep(.30, .75, n.y + (vn(w.xyz * 3.1) - .5) * .55);
      w.xyz += vec3(0., 1., 0.) * cov * uSnow * (.5 + vn(w.xyz * 5.));
      vW = w.xyz; vN = n; vS = cov; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: COMMON + `varying vec3 vW, vN; varying float vS;
    void main(){ vec3 n = normalize(vN);
      float g = vn(vW * vec3(5., 26., 26.)) * .6 + vn(vW * 40.) * .4;
      vec3 bark = mix(vec3(.30, .235, .215), vec3(.56, .47, .42), g);
      bark = mix(bark, vec3(.72, .72, .72), smoothstep(.62, .8, vn(vW * 7.)) * .35);
      float cov = smoothstep(.22, .55, vS + (vn(vW * 14.) - .5) * .35);
      vec3 col = light(mix(bark, vec3(.992, .984, .980), cov), normalize(mix(n, vec3(0., 1., 0.), cov * .45)), vW);
      col += cov * step(.985, h3(floor(vW * 60.))) * .08;
      gl_FragColor = vec4(haze(col, vW), 1.); }`,
});
function limb(curve, r0, r1, seg = 90, rad = 18) {
  const F = curve.computeFrenetFrames(seg, false), pos = [], nor = [], idx = [], p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; curve.getPointAt(t, p);
    const r = lerp(r0, r1, t) * (1 + .1 * Math.sin(t * 31) * Math.sin(t * 13)) * (i === 0 || i === seg ? .35 : 1);
    for (let j = 0; j <= rad; j++) {
      const a = j / rad * Math.PI * 2; n.copy(F.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[i], Math.sin(a));
      pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); nor.push(n.x, n.y, n.z);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, barkMat); scene.add(m); return m;
}
const V3 = a => new THREE.Vector3(...a), crv = pts => new THREE.CatmullRomCurve3(pts.map(V3));
BRANCHES.forEach(b => limb(b.curve, b.r * 1.15, b.r * .8, 130));
/* 幹と小枝 */
limb(crv([[-6.3, -.3, -2.5], [-5.9, 1.0, -2.25], [-5.6, 2.3, -2.15], [-6.0, 3.9, -2.5]]), .42, .13, 60, 22);
limb(crv([[7.1, -.2, -5.2], [6.8, 1.0, -4.9], [7.2, 2.6, -5.2]]), .3, .09, 40, 18);
for (const tw of [[[-2.6, 1.78, -1.65], [-2.1, 2.2, -2.3], [-2.2, 2.75, -2.7]], [[2.4, 1.76, -1.6], [2.9, 1.5, -2.3], [3.6, 1.55, -2.8]], [[-5.8, 3.1, -2.3], [-4.6, 3.5, -2.8], [-3.6, 3.45, -3.1]], [[5.2, 2.0, -2.1], [5.9, 2.5, -2.3], [6.2, 3.0, -2.4]], [[.2, 1.72, -1.5], [.5, 1.5, -2.2], [1.1, 1.7, -2.7]]])
  limb(crv(tw), .07, .02, 30, 10);

/* 地面：影と、ごくうすい雪の起伏だけを描く。背景と同じ色なので、地平線ができない */
const NB = 10;
const floorU = { uB: { value: Array.from({ length: NB }, () => new THREE.Vector4()) }, uYaw: { value: 0 } };
const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.ShaderMaterial({
  uniforms: floorU, transparent: true, depthWrite: false,
  vertexShader: `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    uniform vec4 uB[${NB}]; uniform float uYaw; varying vec3 vP;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float seg(vec2 p, vec2 a, vec2 b){ vec2 ab = b - a; return length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0., 1.)); }
    void main(){
      vec2 p = vP.xz; float vis = 1.;
      for (int i = 0; i < ${NB}; i++) {
        float s = uB[i].z; if (s <= 0.) continue;
        float up = max(uB[i].w, 0.), fade = 1. / (1. + up * 1.1);
        float rho = length((p - uB[i].xy) / (s * (1. + up * .3)));
        vis *= 1. - fade * .24 * exp(-rho * rho * 2.6);
        vis *= 1. - fade * fade * fade * .16 * exp(-rho * rho * 14.);
      }
      vis *= 1. - .10 * exp(-pow(seg(p, vec2(-5.4, -2.2), vec2(5.0, -1.8)) / .55, 2.));
      vis *= 1. - .08 * exp(-pow(seg(p, vec2(3.0, -5.2), vec2(6.8, -4.9)) / .45, 2.));
      vis *= 1. - .34 * exp(-pow(length(p - vec2(-6.2, -2.45)) / .6, 2.)) ;
      vis *= 1. - .30 * exp(-pow(length(p - vec2(7.05, -5.15)) / .45, 2.));
      float r = length(p), far = 1. - smoothstep(20., 60., r);
      float bump = vn(p * .33) * .65 + vn(p * .9 + 7.) * .35;
      float a = 1. - vis * (1. - smoothstep(.42, .9, bump) * .028 * far);
      float spark = step(.993, h(floor(p * 17.))) * far * (1. - smoothstep(.0, .5, length(fract(p * 17.) - .5)));
      if (spark > .1) { gl_FragColor = vec4(1., 1., 1., spark); return; }
      if (a < .002) discard;
      gl_FragColor = vec4(.56, .45, .42, a);
    }`,
}));
floor.rotation.x = -Math.PI / 2; floor.renderOrder = -2; floor.frustumCulled = false; scene.add(floor);
function updateFloor(flock) {
  flock.forEach((s, i) => floorU.uB.value[i].set(s.x, s.z, s.size * .9, s.root.position.y));
  for (let i = flock.length; i < NB; i++) floorU.uB.value[i].z = 0;
}

/* ふる雪と、はね上がる雪の粒 */
const flakes = (() => {
  const N = LITE ? 340 : 700, P = 260, pos = new Float32Array((N + P) * 3), sz = new Float32Array(N + P), al = new Float32Array(N + P);
  const vel = Array.from({ length: N }, () => ({ v: rand(.35, .8), a: rand(7), w: rand(.4, 1.3) }));
  for (let i = 0; i < N; i++) { pos.set([rand(-16, 16), rand(0, 11), rand(-16, 9)], i * 3); sz[i] = rand(.03, .085); al[i] = rand(.55, 1); }
  const puff = Array.from({ length: P }, () => ({ t: 0, v: new THREE.Vector3() }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sz, 1)); g.setAttribute('aA', new THREE.BufferAttribute(al, 1));
  const U = { uH: { value: 800 } };
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute float aS, aA; uniform float uH; varying float vA; void main(){ vec4 mv = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(18., aS * uH * projectionMatrix[1][1] * .5 / -mv.z); vA = aA * smoothstep(1.5, 4., -mv.z); }`,
    fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; vec3 c = mix(vec3(1.), vec3(.875, .845, .845), smoothstep(.35, 1., r)); gl_FragColor = vec4(c, vA * smoothstep(1., .6, r)); }` }));
  pts.frustumCulled = false; pts.renderOrder = 12; scene.add(pts);
  let next = 0;
  return {
    amount: .45, U,
    burst(x, y, z, n, power = 1) {
      for (let k = 0; k < n; k++) {
        const i = next++ % P, q = puff[i]; q.t = rand(.5, 1);
        const a = rand(7), s = rand(.3, 1.5) * power; q.v.set(Math.cos(a) * s, rand(.4, 2) * power, Math.sin(a) * s);
        pos.set([x + rand(-.2, .2), y + rand(.02, .15), z + rand(-.2, .2)], (N + i) * 3); sz[N + i] = rand(.04, .11);
      }
      g.attributes.aS.needsUpdate = true;
    },
    step(dt, t) {
      const count = Math.round(N * this.amount);
      for (let i = 0; i < N; i++) {
        al[i] = i < count ? .9 : 0;
        const v = vel[i], j = i * 3;
        pos[j] += Math.sin(t * v.w + v.a) * .14 * dt; pos[j + 1] -= v.v * dt; pos[j + 2] += Math.cos(t * v.w * .7 + v.a) * .1 * dt;
        if (pos[j + 1] < 0) pos[j + 1] += 11;
      }
      puff.forEach((q, i) => {
        const j = (N + i) * 3;
        if (q.t <= 0) { al[N + i] = 0; return; }
        q.t -= dt; q.v.y -= 4.5 * dt; q.v.multiplyScalar(1 - dt * 1.4);
        pos[j] += q.v.x * dt; pos[j + 1] = Math.max(.02, pos[j + 1] + q.v.y * dt); pos[j + 2] += q.v.z * dt; al[N + i] = clamp(q.t * 2.4, 0, 1);
      });
      g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true;
    },
  };
})();
