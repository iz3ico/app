/* ===================== 水たまり・けしごむ・光の筋・しずく・土くれ ===================== */
/* 水たまり：映すのは空の色と、波紋 */
const WATER_U = { time: U.time, sun: U.sun, sunCol: U.sunCol, wet: U.wet, sky: { value: new THREE.Color(0xa9bd96) }, deep: { value: new THREE.Color(0x3a3a22) },
  rip: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, -99, 0)) }, fogColor: { value: scene.fog.color }, fogDensity: { value: .028 } };
let ripN = 0;
function ripple(x, z, k = 1) { const v = WATER_U.rip.value[ripN++ % 12]; v.set(x, z, U.time.value, k); }
function buildPuddle() {
  const g = new THREE.CircleGeometry(PUDDLE.r * 1.55, 72); g.rotateX(-PI / 2);
  const mat = new THREE.ShaderMaterial({ uniforms: WATER_U, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }',
    fragmentShader: `uniform float time, wet, fogDensity; uniform vec3 sun, sunCol, sky, deep, fogColor; uniform vec4 rip[12]; varying vec3 vW; ${GLSL_NOISE}
      void main(){
        vec2 p=vW.xz; vec2 g=vec2(0.);
        g+=vec2(n3(vec3(p*2.2,time*.25))-.5, n3(vec3(p*2.2+7.,time*.25))-.5)*.07;
        for(int i=0;i<12;i++){ float age=time-rip[i].z; if(age<0.||age>3.) continue; vec2 d=p-rip[i].xy; float r=length(d);
          float front=age*.75; float w=sin((r-front)*26.)*exp(-pow((r-front)*8.,2.))*(1.-age/3.)*rip[i].w; g+=d/max(r,.02)*w*.16; }
        vec3 n=normalize(vec3(-g.x,1.,-g.y)), v=normalize(cameraPosition-vW), rfl=reflect(-v,n);
        float fr=.06+.94*pow(1.-max(dot(n,v),0.),4.);
        float leaf=n3(vec3(rfl.xz/max(rfl.y,.15)*3.,1.))*.7+n3(vec3(rfl.xz/max(rfl.y,.15)*9.,4.))*.3;
        vec3 refl=mix(sky*1.02, sky*.55, smoothstep(.40,.66,leaf)); refl+=sunCol*pow(max(dot(rfl,sun),0.),140.)*3.;
        vec3 c=mix(deep*.5, refl, clamp(fr*1.6+.12,0.,1.));
        c+=vec3(.5)*smoothstep(.07,.22,length(g))*.16;
        float a=clamp(.55+fr,0.,.96);
        float fd=length(cameraPosition-vW); c=mix(c,fogColor,1.-exp(-fogDensity*fogDensity*fd*fd));
        gl_FragColor=vec4(c,a); }` });
  const m = mesh(g, mat, PUDDLE.x, PUDDLE.level, PUDDLE.z, { cast: false, recv: false }); m.renderOrder = 1;
  /* 浮かぶ葉（原画にも一枚） */
  const fl = new THREE.MeshStandardMaterial({ map: deadLeafTex(), color: 0x6f8f3a, side: THREE.DoubleSide, roughness: .6 });
  const leaf = mesh(deadLeafGeo(), fl, PUDDLE.x - .75, PUDDLE.level + .005, PUDDLE.z + .55, { cast: false }); leaf.scale.set(.5, .25, .55); leaf.rotation.y = .9; leaf.renderOrder = 2;
  PUDDLE.leaf = leaf;
}

/* けしごむ：原画の大きさくらべ。立てた高さ ≒ 立ち姿のんちょめちょぽ */
function buildEraser() {
  const g = new THREE.Group(); const x = 4.25, z = .35; g.position.set(x, groundHeight(x, z) - .05, z); g.rotation.set(-.04, -.42, .06); scene.add(g);
  const rounded = (w, h, d, topR) => { const s = new THREE.Shape(), a = w / 2; s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(a, h - topR); s.quadraticCurveTo(a, h, a - topR, h); s.lineTo(-a + topR, h); s.quadraticCurveTo(-a, h, -a, h - topR); s.closePath();
    const e = new THREE.ExtrudeGeometry(s, { depth: d - .06, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 3, curveSegments: 16 }); e.translate(0, 0, -(d - .06) / 2); return e; };
  const rubber = patchMat(new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: .75 }), { wetting: .2, key: 'rubber' });
  mesh(rounded(.66, 1.28, .34, .27), rubber, 0, .03, 0, { parent: g });
  const tex = canvasTex(256, 256, c => { c.fillStyle = '#9a9cc4'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#f2efe6'; c.fillRect(96, 0, 64, 256); c.fillStyle = '#7c7ca8'; c.fillRect(82, 0, 12, 256); c.fillRect(162, 0, 12, 256);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(80,60,50,${rr(.02, .13)})`; c.fillRect(rr(0, 256), rr(0, 256), rr(1, 3), rr(1, 3)); } });
  const front = new THREE.MeshStandardMaterial({ map: tex, roughness: .62 }), side = new THREE.MeshStandardMaterial({ color: 0x8f91ba, roughness: .62 });
  mesh(new THREE.BoxGeometry(.75, .86, .42), [side, side, side, side, front, front], 0, .43, 0, { parent: g });
  OBSTACLES.push({ x, z, r: .48 });
}

/* 木漏れ日の光の筋 */
const SHAFT_U = { time: U.time, col: { value: new THREE.Color(0xffe2a8) }, k: { value: 1 } };
function buildShafts() {
  const mat = new THREE.ShaderMaterial({ uniforms: SHAFT_U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }',
    fragmentShader: `uniform float time, k; uniform vec3 col; varying vec2 vUv; varying vec3 vW; ${GLSL_NOISE}
      void main(){ float x=vUv.x-.5; float a=exp(-x*x*22.)*smoothstep(0.,.35,vUv.y)*(1.-smoothstep(.6,1.,vUv.y));
        a*=.4+.9*n3(vec3(vUv.x*7.+vW.x*.3, time*.09, vW.z));
        a*=smoothstep(2.5,7.,length(cameraPosition-vW));
        gl_FragColor=vec4(col*a*k*.11,1.); }` });
  const dir = U.sun.value.clone();
  for (const [x, z, w, len] of [[-3.0, -3.5, 1.3, 13], [1.2, -2.0, .8, 11], [3.6, -5.2, 1.8, 14], [-5.6, .2, 1.0, 12], [5.6, -.8, .7, 10], [-.6, -6.5, 2.2, 15], [.2, 1.4, .55, 9]]) {
    const g = new THREE.PlaneGeometry(w, len); g.translate(0, len / 2, 0);
    const m = new THREE.Mesh(g, mat); m.position.set(x, groundHeight(x, z) - .1, z);
    m.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); m.rotateY(.3); scene.add(m);
  }
}

/* 遠くの森の影 */
let farMats = [];
function buildBackdrop() {
  const far = canvasTex(1024, 256, (g, w, h) => {
    for (let i = 0; i < 90; i++) { const x = rr(0, w), tw = rr(5, 18); g.fillStyle = `hsl(${rr(60, 110)},${rr(12, 24)}%,${rr(14, 26)}%)`; for (const dx of [-w, 0, w]) g.fillRect(x + dx, 0, tw, h); }
    for (let i = 0; i < 2600; i++) { const x = rr(0, w), y = h - Math.pow(rnd(), 1.8) * h * .85, r = rr(5, 20); g.fillStyle = `hsl(${rr(75, 130)},${rr(18, 34)}%,${rr(13, 34)}%)`; for (const dx of [-w, 0, w]) { g.beginPath(); g.ellipse(x + dx, y, r, r * .55, rr(0, 3), 0, 7); g.fill(); } } });
  far.wrapS = THREE.RepeatWrapping;
  for (const [r, hh, rep, o] of [[33, 18, 4, .9], [44, 30, 3, 1.15]]) {
    const t = far.clone(); t.needsUpdate = true; t.repeat.set(rep, 1); t.offset.x = r * .13;
    const mat = new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, side: THREE.BackSide, color: new THREE.Color(o, o, o) });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hh, 64, 1, true), mat); m.position.y = hh / 2 - 1; scene.add(m); farMats.push([mat, o]); }
}

/* ---------- 粒（土くれ・光の粒・しぶき） ---------- */
function particleSystem(n, geo, mat, grav) {
  const m = new THREE.InstancedMesh(geo, mat, n), d = new THREE.Object3D(), list = Array.from({ length: n }, () => ({ life: 0 })); let next = 0;
  m.frustumCulled = false; d.scale.setScalar(0); d.updateMatrix(); for (let i = 0; i < n; i++) m.setMatrixAt(i, d.matrix); scene.add(m);
  return { mesh: m,
    emit(x, y, z, vx, vy, vz, size, life) { const p = list[next++ % n]; Object.assign(p, { x, y, z, vx, vy, vz, size, life, max: life, rx: Math.random() * 6, floor: groundHeight(x, z) }); },
    update(dt) { let any = false; for (let i = 0; i < n; i++) { const p = list[i]; if (p.life <= 0) continue; any = true; p.life -= dt; p.vy -= grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (grav > 0 && p.y < p.floor + p.size * .4) { p.y = p.floor + p.size * .4; p.vx *= .7; p.vz *= .7; p.vy = 0; }
        d.position.set(p.x, p.y, p.z); d.rotation.set(p.rx, p.rx * 2, 0); d.scale.setScalar(p.life <= 0 ? 0 : p.size * Math.min(1, p.life / p.max * 2.5)); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }
      if (any) m.instanceMatrix.needsUpdate = true; } };
}
let CRUMBS, GLOW, SPLASH;
function buildParticles() {
  CRUMBS = particleSystem(220, new THREE.IcosahedronGeometry(1, 0), patchMat(new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 1 }), { wetting: .7, key: 'crumb' }), 6);
  GLOW = particleSystem(160, new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.8, 1.6), transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }), -.05);
  SPLASH = particleSystem(120, new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: 0xcfe0e4, transparent: true, opacity: .6 }), 7);
}
/* 空中の細かな光（花粉や虫） */
let motes;
function buildMotes() {
  const n = MOBILE ? 90 : 170, pos = [], seed = [];
  for (let i = 0; i < n; i++) { pos.push(rr(-8, 8), rr(.15, 4.5), rr(-7, 6)); seed.push(rr(0, 100)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({ uniforms: { time: U.time, col: SHAFT_U.col, k: SHAFT_U.k, scale: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float time, scale; attribute float seed; varying float a;
      void main(){ vec3 p=position; p.x+=sin(time*.21+seed)*.6; p.y+=sin(time*.34+seed*1.7)*.25; p.z+=cos(time*.17+seed*.6)*.6;
        vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=scale*(18.+mod(seed,7.)*3.)/-mv.z; a=pow(.5+.5*sin(time*.8+seed*3.),3.); }`,
    fragmentShader: 'uniform vec3 col; uniform float k; varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(col*smoothstep(.5,.1,d)*a*k*.8,1.); }' });
  motes = new THREE.Points(g, mat); motes.frustumCulled = false; scene.add(motes);
}
/* 葉と苔に残るしずく */
let DROPS;
function buildDrops() {
  const n = 240, list = [];
  for (let i = 0; i < n; i++) { let x = rr(-7, 7), z = rr(-5.5, 6); if (puddleD(x, z) < .1) x += 3; const s = rr(.01, .022);
    list.push({ p: [x, groundHeight(x, z) + rr(.03, .14) * frontLimit(x, z), z], s: [s, s * .85, s] }); }
  DROPS = instanced(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xdfeee8, roughness: .03, metalness: .1, envMapIntensity: 3, transparent: true, opacity: .55 }), list, { cast: false, recv: false });
  DROPS.visible = false;
}
