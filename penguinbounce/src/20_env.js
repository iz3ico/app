/* ================= 空・光・遠景 ================= */
const SUN_DIR = new THREE.Vector3(.45, .62, .42).normalize();
const skyUniforms = { uTime: { value: 0 }, uSun: { value: SUN_DIR }, uTop: { value: new THREE.Color(0x2f74cf) }, uMid: { value: new THREE.Color(0x74b8f0) }, uHor: { value: new THREE.Color(0xd3ebfa) } };
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
    uniform float uTime; uniform vec3 uSun,uTop,uMid,uHor; varying vec3 vD;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fb(vec2 p){ float v=0.,a=.5; for(int i=0;i<5;i++){ v+=a*n(p); p=p*2.03+7.1; a*=.5; } return v; }
    void main(){
      vec3 d = normalize(vD);
      float y = max(d.y, 0.);
      vec3 c = mix(uHor, uMid, smoothstep(0., .22, y));
      c = mix(c, uTop, smoothstep(.18, .75, y));
      vec2 p = d.xz / (d.y + .16) * 1.35 + vec2(uTime*.004, 0.);
      float cl = fb(p);
      float m = smoothstep(.50, .78, cl) * smoothstep(.015, .14, d.y) * (1. - smoothstep(.55, .9, d.y));
      vec3 cc = mix(vec3(.74,.83,.95), vec3(1.), smoothstep(.55,.85, fb(p+uSun.xz*.09)));
      c = mix(c, cc, m*.92);
      float s = max(dot(d, uSun), 0.);
      c += vec3(1.,.88,.62) * (pow(s, 900.)*3. + pow(s, 14.)*.14);
      if (d.y < 0.) c = mix(uHor, vec3(.62,.76,.9), smoothstep(0., -.4, d.y));
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1600, 32, 20), skyMat);
sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

/* 環境マップ：空と雪面の照り返し */
{
  const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 32), new THREE.MeshBasicMaterial({ color: 0xc9dcef }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -8; env.add(ground);
  scene.environment = pm.fromScene(env, .02).texture;
  pm.dispose();
}

const hemi = new THREE.HemisphereLight(0xc4e0ff, 0xd9e6f7, .95); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d6, 2.15);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(HIGH ? 2048 : 1024);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 110 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 4;
scene.add(sun, sun.target);
function updateSun(p) {
  sun.target.position.set(p.x, p.y, p.z - 6);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 50);
}

/* ---------------- 材質 ---------------- */
const timeU = { value: 0 };
/* 雪：青い陰影とキラキラ */
function snowMaterial(kind, color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .86, metalness: 0, normalMap: NRM[kind], envMapIntensity: .35 });
  m.normalScale.set(.75, .75);
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = timeU;
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vW = (modelMatrix * vec4(transformed,1.)).xyz;');
    sh.fragmentShader = 'varying vec3 vW; uniform float uTime;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float nz = sin(vW.x*.71+sin(vW.z*.53)*2.)*sin(vW.z*.47+sin(vW.x*.31)*2.);
        diffuseColor.rgb *= mix(vec3(.93,.96,1.02), vec3(1.015,1.008,1.), nz*.5+.5);`)
      .replace('#include <opaque_fragment>', `
        vec3 cell = floor(vW*13.);
        float gl = fract(sin(dot(cell, vec3(12.99,78.23,37.72)))*43758.55);
        vec3 V = normalize(cameraPosition - vW);
        float tw = pow(max(0., sin(dot(V, vec3(23.,41.,17.)) + gl*40.)), 18.);
        outgoingLight += step(.975, gl) * tw * .9 * smoothstep(26., 6., distance(cameraPosition, vW));
        #include <opaque_fragment>`);
  };
  return m;
}
const MAT = {
  powder: snowMaterial('powder', 0xe4edf8),
  packed: snowMaterial('packed', 0xd3e3f5),
  ripple: snowMaterial('ripple', 0xe8eef7),
  rock: new THREE.MeshStandardMaterial({ color: 0x8398b4, roughness: .9, flatShading: true, envMapIntensity: .3 }),
  orange: new THREE.MeshStandardMaterial({ color: 0xff8f1f, roughness: .45, emissive: 0x3a1500, envMapIntensity: .4 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: .4, emissive: 0x3a2600, envMapIntensity: .4 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x9a6b45, roughness: .8 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .6 }),
  navy: new THREE.MeshStandardMaterial({ color: 0x2a4a74, roughness: .5 })
};

/* 氷：透けて、内側にひびと青白い色、ふちが光る */
function iceMaterial({ opacity = .9, tint = 0xffffff, depth = .09 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, map: ICE_TEX, roughness: .07, metalness: .02, normalMap: NRM.ice, envMapIntensity: .95, transparent: opacity < 1, opacity });
  m.normalScale.set(.35, .35);
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_fragment>', `
        /* 視線の屈折ぶんだけ模様をずらして、奥行きを作る */
        vec3 vd = normalize(vViewPosition);
        vec2 par = (vd.xy / max(.35, abs(vd.z))) * ${depth.toFixed(3)};
        vec4 deep = texture2D(map, vMapUv*.63 - par*1.7 + .37);
        vec4 top = texture2D(map, vMapUv - par*.35);
        diffuseColor *= mix(deep*vec4(.55,.82,1.,1.), top, .48);`)
      .replace('#include <opaque_fragment>', `
        float fr = pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 3.);
        outgoingLight += vec3(.55,.82,1.) * fr * .75 + diffuseColor.rgb * vec3(.04,.10,.17);
        diffuseColor.a = clamp(diffuseColor.a + fr*.4, 0., 1.);
        #include <opaque_fragment>`);
  };
  return m;
}
MAT.ice = iceMaterial({ opacity: .9 });
MAT.iceDeep = iceMaterial({ opacity: 1, tint: 0xa8d4f4, depth: .16 });
MAT.icePath = iceMaterial({ opacity: .96, tint: 0xd8f0ff, depth: .12 });

/* ---------------- 遠くの雪山 ---------------- */
function peakGeometry(r, h, seed, seg = 56, rings = 22) {
  const pos = [], col = [], idx = [];
  const snow = new THREE.Color(0xf4f8ff), shade = new THREE.Color(0xc6d8f0), rock = new THREE.Color(0x56708f), rock2 = new THREE.Color(0x7d94b2), c = new THREE.Color();
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;                    // 0 ふもと → 1 頂上
    for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2;
      const u = i / seg * 9;
      const ridge = 1 - Math.abs(fbm(u, t * 3, 4, 9, seed) * 2 - 1);
      const rr = r * Math.pow(1 - t, 1.18) * (.72 + ridge * .62) + (j === rings ? 0 : 1);
      const y = h * t + (fbm(u * 2, t * 7, 3, 18, seed + 3) - .5) * h * .13 * (1 - t * t);
      pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
      const snowLine = .36 + (fbm(u * 2.4, t * 5, 3, 0, seed + 9) - .5) * .55 - (ridge - .6) * .3;
      const s = smooth(snowLine - .03, snowLine + .07, t);
      c.copy(rock).lerp(rock2, fbm(u * 4, t * 12, 2, 36, seed + 5));
      c.lerp(c.clone().copy(shade).lerp(snow, smooth(.45, .75, ridge)), s);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
    const a = j * seg + i, b = j * seg + (i + 1) % seg, d = a + seg, e = b + seg;
    idx.push(a, d, b, b, d, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const peakMat = new THREE.MeshLambertMaterial({ vertexColors: true });
function buildMountains(parent, baseY, seed = 5) {
  const R = rng(seed), geos = [0, 1, 2, 3].map(i => peakGeometry(100, 100, seed * 7 + i * 13));
  const add = (x, z, s, sy, i) => { const m = new THREE.Mesh(geos[i % 4], peakMat); m.position.set(x, baseY, z); m.scale.set(s, sy, s); m.rotation.y = R() * 7; parent.add(m); };
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2 + R() * .2, d = 260 + R() * 150;
    const s = .75 + R() * .85;
    add(Math.cos(a) * d, Math.sin(a) * d - 60, s, s * (.7 + R() * .75), i);
  }
  for (let i = 0; i < 9; i++) { const x = (i % 2 ? 1 : -1) * (130 + R() * 90), z = 40 - i * 42; const s = .35 + R() * .4; add(x, z, s, s * (.8 + R() * .5), i + 1); }
}

/* ---------------- 針葉樹（雪つき） ---------------- */
function pineGeometry() {
  const parts = [], green = new THREE.Color(0x2f6a62), green2 = new THREE.Color(0x3f8577), white = new THREE.Color(0xf2f7ff), trunk = new THREE.Color(0x6b4a35);
  const paint = (g, fn) => { const p = g.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i)); col.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; };
  const t = new THREE.CylinderGeometry(.13, .19, .8, 7).toNonIndexed(); t.translate(0, .4, 0); parts.push(paint(t, () => trunk));
  const layers = [[1.25, 1.35, .55], [1.0, 1.25, 1.25], [.76, 1.12, 1.95], [.5, .95, 2.6]];
  for (const [r, h, y] of layers) {
    for (const [rr, hh, dy, c] of [[r, h, 0, null], [r * .72, h * .7, h * .33, white]]) {
      const g = new THREE.ConeGeometry(rr, hh, 14, 3, true).toNonIndexed();
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const py = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i));
        if (py < -hh / 2 + .01) { p.setY(i, py + Math.sin(a * 7) * .09); p.setX(i, p.getX(i) * (1 + Math.sin(a * 7) * .1)); p.setZ(i, p.getZ(i) * (1 + Math.sin(a * 7) * .1)); }
      }
      g.translate(0, y + hh / 2 + dy, 0); g.computeVertexNormals();
      parts.push(paint(g, (x, yy) => c || (yy > y + h * .5 ? green2 : green)));
    }
  }
  parts.forEach(g => g.deleteAttribute('uv'));
  return mergeGeometries(parts);
}
const PINE_GEO = pineGeometry();
const pineMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, envMapIntensity: .3, side: THREE.DoubleSide });
function pines(parent, list) {
  const im = new THREE.InstancedMesh(PINE_GEO, pineMat, list.length);
  const d = new THREE.Object3D(), R = rng(list.length + 3);
  list.forEach(([x, y, z, s], i) => { d.position.set(x, y, z); d.scale.setScalar(s); d.rotation.y = R() * 7; d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); parent.add(im); return im;
}

/* ---------------- 氷山・海・雲海 ---------------- */
function iceberg(parent, x, y, z, s, seed) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = .65 + fbm(v.x * 2.1 + seed, v.z * 2.1 + v.y * 1.7, 3) * .8;
    v.multiplyScalar(k); v.y = v.y > 0 ? v.y * 1.5 : v.y * .45;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); worldUV(g, .8);
  const m = new THREE.Mesh(g, MAT.iceDeep); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = seed; parent.add(m);
  return m;
}
const seaMat = new THREE.MeshStandardMaterial({ color: 0x1d6fa8, roughness: .12, metalness: .15, normalMap: NRM.ice.clone(), envMapIntensity: .9 });
seaMat.normalMap.repeat.set(120, 120); seaMat.normalMap.needsUpdate = true; seaMat.normalScale.set(.6, .6);
function buildSea(parent, y) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), seaMat);
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; parent.add(m);
}
function cloudSea(parent, y) {
  const mat = o => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: { uTime: timeU, uO: { value: o } },
    vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: `uniform float uTime,uO; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float v=0.,a=.5; for(int i=0;i<4;i++){ v+=a*n(p); p=p*2.1+3.7; a*=.5; } return v; }
      void main(){ vec2 p=vW.xz*.028 + vec2(uTime*.012, uO*13.);
        float c=fb(p); float a=smoothstep(.36,.66,c)*uO; float d=distance(cameraPosition.xz,vW.xz);
        vec3 col=mix(vec3(.66,.76,.91), vec3(.97,.98,1.), smoothstep(.45,.78,c));
        col=mix(col, vec3(.74,.86,.96), smoothstep(60.,420.,d));
        gl_FragColor=vec4(col, max(a, smoothstep(200.,520.,d)*uO)*(1.-smoothstep(560.,700.,d)));
        #include <colorspace_fragment>
      }`
  });
  [[0, 1], [-3, .85], [-7, 1]].forEach(([dy, o]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), mat(o)); m.rotation.x = -Math.PI / 2; m.position.y = y + dy; m.renderOrder = -1 + dy * .01; parent.add(m); });
}
