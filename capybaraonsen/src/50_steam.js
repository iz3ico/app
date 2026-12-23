/* ---------- 湯気：立ちのぼるほど薄く、ひろがる ---------- */
let steam;
function buildSteam(N) {
  const g = new THREE.InstancedBufferGeometry(); const p = new THREE.PlaneGeometry(1, 1);
  g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv);
  const c = new Float32Array(N * 4), s = new Float32Array(N * 4);
  g.setAttribute('ic', new THREE.InstancedBufferAttribute(c, 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('is', new THREE.InstancedBufferAttribute(s, 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = N;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false,
    uniforms: { time: U.time, sun: U.sun, tDepth: { value: null }, res: { value: new THREE.Vector2() }, near: { value: camera.near }, far: { value: camera.far } },
    vertexShader: `attribute vec4 ic; attribute vec4 is; varying vec2 vUv; varying vec4 vS; varying float vZ; varying vec3 vDir;
      void main(){ vUv=uv; vS=is; vec4 mv=viewMatrix*vec4(ic.xyz,1.);
        float a=is.y; vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy;
        mv.xy+=q*ic.w*vec2(1.,1.25); vZ=-mv.z; vDir=normalize(ic.xyz-cameraPosition); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float time, near, far; uniform vec3 sun; uniform sampler2D tDepth; uniform vec2 res; varying vec2 vUv; varying vec4 vS; varying float vZ; varying vec3 vDir; ${GLSL_NOISE}
      void main(){ vec2 q=vUv-.5; float seed=vS.z;
        vec2 w=vec2(n3(vec3(q*3.+seed,time*.14)),n3(vec3(q*3.-seed,time*.17+4.)))-.5;
        float r=length(q+w*.36)*2.; float body=smoothstep(1.,.15,r);
        float tex=smoothstep(.28,.82,n3(vec3((q+w*.5)*4.6+seed,time*.12-vS.w*.8))*.68+n3(vec3((q+w)*11.+seed,time*.22))*.32);
        float d=texture2D(tDepth,gl_FragCoord.xy/res).r; float sz=near*far/(far-d*(far-near));
        float a=vS.x*body*tex*clamp((sz-vZ)/.5,0.,1.)*smoothstep(1.6,4.5,vZ);
        float g=pow(max(dot(vDir,sun*vec3(1.,.35,1.))/length(sun*vec3(1.,.35,1.)),0.),3.);
        vec3 col=mix(vec3(.60,.66,.62),vec3(1.25,.92,.62),g*.85+.12);
        gl_FragColor=vec4(col,a); }` });
  const m = new THREE.Mesh(g, mat); m.layers.set(LAYER_FX); m.renderOrder = 3; m.frustumCulled = false; scene.add(m);
  // 湯気の湧く場所
  const src = [[-3.0, -1.4], [-1.2, -2.0], [.7, -1.9], [2.6, -1.3], [3.0, .5], [-3.1, .7], [-1.5, .2], [1.3, .3], [1.35, -2.3], [-.2, 2.0], [-2.3, 1.7], [2.0, 2.0]];
  const P = [];
  const spawn = (o, age) => { const k = src[Math.random() * src.length | 0]; o.x = k[0] + rand(-.55, .55); o.z = k[1] + rand(-.45, .45); o.age = age; o.life = rand(5, 10);
    o.v = rand(.13, .27); o.r = rand(.45, .8); o.seed = rand(0, 40); o.rot = rand(0, 6); o.spin = rand(-.09, .09); o.y = rand(.05, .16); o.a = rand(.15, .27); };
  for (let i = 0; i < N; i++) { P.push({}); spawn(P[i], 0); P[i].age = rand(0, P[i].life); }
  steam = { mat, P, update(dt, t, capys) {
    for (let i = 0; i < N; i++) { const o = P[i]; o.age += dt; if (o.age > o.life) spawn(o, 0);
      const k = o.age / o.life; o.x += (Math.sin(t * .23 + o.seed) * .07 + .045) * dt; o.z += Math.cos(t * .19 + o.seed * 2) * .05 * dt; o.rot += o.spin * dt;
      const y = o.y + o.v * o.age * (1 - k * .25), size = o.r * (.65 + k * 1.9);
      let a = o.a * smooth(0, .18, k) * Math.pow(1 - k, 1.35);
      // 顔の前では薄く
      for (const q of capys) { const dx = o.x - q.root.position.x, dz = o.z - q.root.position.z; if (dx * dx + dz * dz < 1.0 && y < 1.4) { a *= .6; break; } }
      c[i * 4] = o.x; c[i * 4 + 1] = y; c[i * 4 + 2] = o.z; c[i * 4 + 3] = size; s[i * 4] = a; s[i * 4 + 1] = o.rot; s[i * 4 + 2] = o.seed; s[i * 4 + 3] = k; }
    g.attributes.ic.needsUpdate = true; g.attributes.is.needsUpdate = true;
  } };
  // 光の筋
  const rayM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { time: U.time },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float time; varying vec2 vUv; ${GLSL_NOISE} void main(){ float a=pow(sin(vUv.x*3.14159),2.)*smoothstep(0.,.35,vUv.y)*smoothstep(1.,.45,vUv.y);
      a*=.55+.45*n3(vec3(vUv.x*5.,time*.08,1.)); gl_FragColor=vec4(vec3(1.,.76,.40)*a*.052,1.); }` });
  const dir = U.sun.value;
  for (const [x, z, w, len] of [[-3.8, -3.6, 1.1, 10], [-1.6, -4.6, .6, 11], [.8, -4.2, 1.4, 10], [-5.6, -1.8, .7, 9]]) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w, len), rayM); r.position.set(x, 0, z).addScaledVector(dir, len * .46);
    r.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); r.layers.set(LAYER_FX); r.renderOrder = 2; scene.add(r); }
}
