/* ================= 舞台：空・氷山・映りこむ氷 ================= */
const NOISE = `
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = p * 2.03 + 17.1; a *= .5; } return v; }
`;
const HAZE = new THREE.Color('#d5e8fd');
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 vD; void main(){ vD = (modelMatrix * vec4(position,1.)).xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.); }',
  fragmentShader: NOISE + `
  varying vec3 vD;
  void main(){
    vec3 d = normalize(vD);
    float y = d.y, az = atan(d.x, -d.z);
    vec3 c = mix(vec3(.82,.91,.995), vec3(.58,.77,.985), smoothstep(.0, .09, y));
    c = mix(c, vec3(.40,.62,.95), smoothstep(.09, .3, y));
    vec2 p = vec2(az * 7.0, y * 16.0);
    float f = fbm(p + fbm(p * 1.7) * .9);
    float band = smoothstep(-.01, .03, y) * (1. - smoothstep(.07, .2, y + .05 * sin(az * 5.)));
    float side = .55 + .45 * smoothstep(.04, .28, abs(az));
    float cl = smoothstep(.47, .72, f) * band * side;
    vec3 cc = mix(vec3(.80,.86,.97), vec3(1.,.985,.985), smoothstep(.5, .8, fbm(p * 1.4 + vec2(.25,-.5))));
    c = mix(c, cc, cl);
    vec2 s = vec2(az + .2, y - .118) * vec2(1., 1.);
    float star = max(0., 1. - (sqrt(abs(s.x)) + sqrt(abs(s.y))) * 6.2);
    c = mix(c, vec3(1.), min(1., star * 2.2) + exp(-dot(s,s) * 2600.) * .45);
    gl_FragColor = vec4(c, 1.);
  }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 24), skyMat); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

/* 氷山：段のある角ばったかたまり */
const bergMat = new THREE.ShaderMaterial({
  vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: NOISE + `
  varying vec3 vW; varying vec3 vN; uniform vec3 uHaze;
  void main(){
    vec3 n = normalize(vN);
    float lit = clamp(dot(n, normalize(vec3(-.55,.65,.52))), 0., 1.);
    vec3 c = mix(vec3(.42,.64,.92), vec3(.93,.97,1.), lit);
    float streak = fbm(vec2((vW.x + vW.z) * 2.4, vW.y * .5));
    c *= .93 + .14 * streak;
    c = mix(c, vec3(.97,.985,1.), smoothstep(.55, .85, n.y));
    c = mix(vec3(.55,.77,.95), c, smoothstep(0., .9, vW.y));
    float far = clamp((-vW.z - 14.) / 55., 0., .78);
    c = mix(c, uHaze, far);
    gl_FragColor = vec4(c, 1.);
  }`,
  uniforms: { uHaze: { value: new THREE.Vector3(.83, .91, .995) } },
});
function seeded(n) { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function berg(x, z, r, h, seed) {
  const R = seeded(seed), parts = 3 + (R() * 3 | 0);
  for (let k = 0; k < parts; k++) {
    const pr = r * (k ? .35 + R() * .45 : 1), ph = h * (k ? .3 + R() * .6 : .72);
    const g = new THREE.CylinderGeometry(pr * (.62 + R() * .2), pr, ph, 11, 4), p = g.attributes.position;
    const off = Array.from({ length: 12 }, () => .78 + R() * .44);
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), ai = Math.round((a + Math.PI) / (Math.PI * 2) * 11) % 11;
      const row = Math.round((p.getY(i) / ph + .5) * 4), m = off[(ai + (row > 2 ? 3 : 0)) % 11];
      p.setXYZ(i, p.getX(i) * m, p.getY(i) * (row === 4 ? .8 + off[ai] * .28 : 1), p.getZ(i) * m);
    }
    const flat = g.toNonIndexed(); flat.computeVertexNormals();
    const mesh = new THREE.Mesh(flat, bergMat);
    mesh.position.set(x + (k ? (R() - .5) * r * 2.3 : 0), ph / 2 - .05, z + (k ? R() * r * .8 : 0));
    mesh.rotation.y = R() * 6; scene.add(mesh);
  }
}
berg(-15.6, -26, 2.9, 7.4, 11); berg(-11.4, -24, 1.7, 3.2, 23); berg(-9, -33, 2.2, 2.7, 5);
berg(14.6, -24, 2.7, 7.0, 91); berg(11.2, -30, 2.4, 3.9, 37); berg(18.5, -28, 3, 5, 61);
berg(-3.6, -48, 3, 3.1, 71); berg(.8, -55, 2.6, 2.3, 13); berg(6.4, -50, 3.2, 2.6, 47);
berg(-20, -46, 4, 6, 29); berg(22, -48, 4.5, 6, 83);

/* 氷の床：手前は白くなめらか、奥は青い水面。上下反転した景色を映す */
const reflRT = new THREE.WebGLRenderTarget(512, 512, { samples: 0 });
const mirrorCam = new THREE.PerspectiveCamera();
const texMatrix = new THREE.Matrix4();
const iceMat = new THREE.ShaderMaterial({
  uniforms: { tRefl: { value: reflRT.texture }, uTex: { value: texMatrix }, uTime: { value: 0 } },
  vertexShader: 'uniform mat4 uTex; varying vec4 vP; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vP = uTex * w; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: NOISE + `
  uniform sampler2D tRefl; uniform float uTime; varying vec4 vP; varying vec3 vW;
  void main(){
    vec2 w = vW.xz;
    float edge = -3.6 + (fbm(w * .45) - .5) * 1.6;
    float water = 1. - smoothstep(edge - .35, edge, w.y);
    vec2 uv = vP.xy / vP.w;
    float wob = (n2(w * vec2(1.3, 5.)) - .5) * .006 + water * (n2(w * vec2(.9, 3.6) + uTime * .5) - .5) * .02;
    vec3 r = vec3(0.);
    float blur = .0016 + .0022 * (1. - water);
    for (int i = -3; i <= 3; i++) r += texture2D(tRefl, uv + vec2(wob + float(i) * .0006, float(i) * blur)).rgb;
    r /= 7.;
    float mott = fbm(w * vec2(.7, 1.3));
    vec3 ice = mix(vec3(.74,.85,.985), vec3(.93,.96,1.), smoothstep(.3, .72, mott));
    float cr = abs(fbm(w * vec2(.55, 1.1) + fbm(w * 1.9) * .7) - .5);
    ice = mix(ice, vec3(1.), (1. - smoothstep(.0, .012, cr)) * .55);
    ice += smoothstep(.62, .85, fbm(w * vec2(.25, 2.6) + 31.)) * .07;
    vec3 sea = vec3(.56,.74,.965);
    vec3 base = mix(ice, sea, water);
    float view = 1. - clamp(cameraPosition.y / length(vW - cameraPosition) * 6., 0., 1.);
    float k = mix(.46 + .22 * view, .7, water);
    vec3 c = mix(base, r, k);
    float lip = smoothstep(edge - .12, edge, w.y) * (1. - smoothstep(edge, edge + .2, w.y));
    c = mix(c, vec3(.98,.99,1.), lip * .8);
    c = mix(c, vec3(.83,.91,.995), smoothstep(30., 90., -w.y));
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }`,
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 400), iceMat); floor.rotation.x = -Math.PI / 2; floor.position.z = -150; scene.add(floor);
const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), new THREE.ShadowMaterial({ color: 0x35609e, opacity: .2, depthWrite: false }));
shadowFloor.rotation.x = -Math.PI / 2; shadowFloor.position.y = .003; shadowFloor.receiveShadow = true; shadowFloor.renderOrder = 1; scene.add(shadowFloor);

/* 空・氷山は ShaderMaterial なので色をそのまま出す。映りこみは線形の一時画面に描く */
function renderReflection() {
  mirrorCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
  mirrorCam.up.set(0, -1, 0);
  mirrorCam.lookAt(camera.position.x, -camera.position.y, camera.position.z - 1);
  mirrorCam.updateMatrixWorld();
  mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
  mirrorCam.projectionMatrix.elements[9] *= -1;    // 縦のレンズシフトは上下が逆
  mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();
  texMatrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)
    .multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
  floor.visible = shadowFloor.visible = false;
  renderer.setRenderTarget(reflRT); renderer.render(scene, mirrorCam); renderer.setRenderTarget(null);
  floor.visible = shadowFloor.visible = true;
}
/* 毛の層は画面の透明度まで書きかえるので、描いたあとに透明度だけ 1 にもどす（SEAL LIFE の教訓） */
function draw() {
  renderReflection();
  renderer.render(scene, camera);
  const gl = renderer.getContext();
  gl.colorMask(false, false, false, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  renderer.state.reset();
}
