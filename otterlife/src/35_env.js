/* ================= 水辺：空・地面・水面・石・草・葦・睡蓮・木立 ================= */
/* ---- 貝（帆立のような形）。浜の小さな貝にも使う ---- */
const SHELL_R = .43, SHELL_A = .68;
function fanGeometry(depth, ridge) {
  const NA = 80, NR = 16, pos = [], idx = [];
  for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
    const u = i / NA, th = -SHELL_A + 2 * SHELL_A * u, rho = j / NR;
    const bump = Math.pow(Math.sin(Math.PI * ((u * 8) % 1)), .6) || 0;
    const R = SHELL_R * (1 - .10 * Math.pow(th / SHELL_A, 2)) * (1 + .035 * bump);
    const z = depth * Math.sin(Math.min(1, rho * .93) * Math.PI * .86) * (.45 + .55 * Math.cos(th / SHELL_A * 1.35)) + ridge * bump * Math.min(1, rho * 1.6) * (1 - Math.pow(rho, 8) * .6);
    pos.push(rho * R * Math.sin(th), rho * R * Math.cos(th), z);
  }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const ENV = {
  uOt: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
  uOtC: { value: Array.from({ length: 8 }, () => V()) },
  uRip: { value: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 9, 0)) },
  uSkyTop: { value: V(.74, .86, .94) }, uSkyHor: { value: V(.95, .965, .955) }, uNight: { value: 0 },
  uSun: { value: V(-.35, .55, -.75).normalize() }, uInvVP: { value: new THREE.Matrix4() }, uCamP: { value: V() },
};
/* 昼・夕・夜の色 */
const TIMES = {
  day:     { tint: [1.0, 1.0, 1.0], air: [.915, .955, .955], water: [.56, .80, .81], top: [.72, .855, .945], hor: [.955, .97, .955], night: 0 },
  evening: { tint: [1.03, .90, .83], air: [.985, .855, .785], water: [.60, .68, .76], top: [.71, .70, .87], hor: [1.0, .83, .71], night: 0 },
  night:   { tint: [.56, .64, .86], air: [.20, .27, .43], water: [.20, .33, .52], top: [.09, .12, .27], hor: [.30, .39, .57], night: 1 },
};
const CYCLE = [['day', 300], ['evening', 120], ['night', 180], ['day', 1]];
function mixTime(a, b, k) {
  const A = TIMES[a], B = TIMES[b], m = (p, q) => p.map((v, i) => lerp(v, q[i], k));
  G.uTint.value.set(...m(A.tint, B.tint)); G.uAir.value.set(...m(A.air, B.air)); G.uWaterCol.value.set(...m(A.water, B.water));
  ENV.uSkyTop.value.set(...m(A.top, B.top)); ENV.uSkyHor.value.set(...m(A.hor, B.hor)); ENV.uNight.value = lerp(A.night, B.night, k);
}

const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: Object.assign({}, G, ENV), depthTest: false, depthWrite: false,
  vertexShader: `varying vec2 vU; void main(){ vU = position.xy; gl_Position = vec4(position.xy, 1., 1.); }`,
  fragmentShader: `uniform mat4 uInvVP; uniform vec3 uCamP, uSkyTop, uSkyHor, uAir, uTint; uniform float uNight, uTime; varying vec2 vU; ${GLSL_NOISE}
    void main(){
      vec4 f = uInvVP * vec4(vU, 1., 1.); vec3 d = normalize(f.xyz / f.w - uCamP);
      vec3 col = mix(uSkyHor, uSkyTop, smoothstep(.0, .30, d.y));
      float a = atan(d.x, -d.z);
      float cl = smoothstep(.52, .80, vn2(vec2(a * 4.5 + uTime * .006, d.y * 22.)) * .65 + vn2(vec2(a * 13., d.y * 50.)) * .35);
      col = mix(col, mix(vec3(1.), uSkyHor * 1.15, uNight), cl * smoothstep(.02, .10, d.y) * (.75 - .55 * uNight));
      float h1 = .040 + .030 * vn2(vec2(a * 3.0, 1.)) + .012 * vn2(vec2(a * 11., 2.));
      float h2v = .018 + .022 * vn2(vec2(a * 5.0, 7.)) + .007 * vn2(vec2(a * 23., 4.));
      col = mix(col, mix(vec3(.74, .83, .84) * uTint, uAir, .45), 1. - smoothstep(h1 - .004, h1 + .004, d.y));
      col = mix(col, mix(vec3(.66, .78, .70) * uTint, uAir, .38), 1. - smoothstep(h2v - .003, h2v + .003, d.y));
      col = mix(col, uAir, 1. - smoothstep(-.02, .006, d.y));
      if (uNight > .01) {
        vec2 g = vec2(a * 90., d.y * 90.); vec2 c = floor(g);
        float st = step(.965, h2(c)) * smoothstep(.22, .0, length(fract(g) - .5 - (vec2(h2(c + 3.), h2(c + 9.)) - .5) * .5));
        col += st * uNight * smoothstep(.05, .14, d.y) * (.6 + .4 * sin(uTime * 2. + h2(c) * 40.));
        float m = distance(d, normalize(vec3(-.16, .17, -.97)));
        col = mix(col, vec3(1., .97, .86), smoothstep(.021, .018, m) * uNight);
        col += vec3(.9, .9, .75) * exp(-m * 26.) * .22 * uNight;
      }
      gl_FragColor = vec4(col + (h2(gl_FragCoord.xy) - .5) / 255., 1.);
    }`,
}));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

/* ---- 地面 ---- */
{
  const geo = new THREE.PlaneGeometry(90, 90, 260, 260); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -10);
  const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) P.setY(i, groundY(P.getX(i), P.getZ(i)));
  geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: Object.assign({}, G, ENV),
    vertexShader: `varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec4 uOt[8]; uniform vec3 uTint, uAir, uWaterCol, uSun; uniform float uTime, uFogA, uFogB; varying vec3 vW, vN; ${GLSL_POND} ${GLSL_NOISE}
      void main(){
        vec2 p = vW.xz; float s = pondS(p);
        float fw = length(fwidth(p));
        vec3 sand = vec3(.962, .915, .838);
        sand *= 1. + (vn2(p * 2.3) - .5) * .05 + (vn2(p * 26.) - .5) * .09 * (1. - smoothstep(.02, .06, fw));
        float peb = smoothstep(.74, .80, vn2(p * 11.)) * (1. - smoothstep(.04, .1, fw));
        sand = mix(sand, sand * vec3(.90, .87, .84), peb * .55);
        float gr = smoothstep(1.6, 2.9, s + (vn2(p * 1.3) - .5) * 1.7 + (vn2(p * 4.) - .5) * .6);
        vec3 grass = mix(vec3(.735, .825, .625), vec3(.83, .875, .69), vn2(p * .8));
        grass *= 1. + (vn2(p * vec2(17., 31.)) - .5) * .13 * (1. - smoothstep(.02, .07, fw));
        vec3 col = mix(sand, grass, gr);
        float fl = step(.93, h2(floor(p * 3.2))) * smoothstep(.22, .10, length(fract(p * 3.2) - .5)) * gr;
        col = mix(col, mix(vec3(1., .99, .96), vec3(1., .82, .84), step(.5, h2(floor(p * 3.2) + 5.))), fl);
        float wet = smoothstep(.34, .02, s + (vn2(p * 3.) - .5) * .12 + .03 * sin(uTime * 1.6 + p.x * 2.));
        col = mix(col, col * vec3(.845, .835, .805), wet);
        vec3 n = normalize(vN);
        col *= .90 + .12 * clamp(dot(n, normalize(vec3(-.3, .8, .5))), 0., 1.);
        for (int i = 0; i < 8; i++) {
          if (uOt[i].z <= 0.) continue;
          vec2 d = (p - uOt[i].xy) / uOt[i].z; float q = dot(d, d);
          if (q > 6.) continue;
          col *= 1. - mix(.24, .09, uOt[i].w) * exp(-max(length(d) - .55, 0.) * 4.5) * vec3(.85, 1., 1.05);
        }
        col *= uTint;
        if (vW.y < .02 && s < 0.) {
          float depth = clamp(-vW.y, 0., 1.3);
          col = mix(col, uWaterCol * uTint * vec3(.86, .95, .97), smoothstep(0., 1.0, depth) * .88);
          float c1 = vn2(p * 2.6 + vec2(uTime * .22, uTime * .10)), c2 = vn2(p * 2.6 - vec2(uTime * .13, uTime * .19) + 7.);
          float c = pow(1. - abs(c1 - c2), 14.);
          col += c * .16 * exp(-depth * 1.6) * smoothstep(0., .08, depth) * uTint;
        }
        col = mix(col, uAir, smoothstep(uFogA, uFogB, length(cameraPosition - vW)));
        gl_FragColor = vec4(col + (h2(gl_FragCoord.xy) - .5) / 255., 1.);
      }`,
  }));
  land.frustumCulled = false; scene.add(land);
}

/* ---- 水面 ---- */
{
  const geo = new THREE.PlaneGeometry(30, 24); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -10);
  const water = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: Object.assign({}, G, ENV), transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW; uniform float uTime; ${GLSL_POND}
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec4 uOt[8], uRip[16]; uniform vec3 uOtC[8], uTint, uAir, uWaterCol, uSkyTop, uSkyHor, uSun; uniform float uTime, uFogA, uFogB, uNight; varying vec3 vW; ${GLSL_POND} ${GLSL_NOISE}
      float hgt(vec2 p){ return vn2(p * vec2(1.1, 2.0) + vec2(uTime * .24, uTime * .17)) * .6 + vn2(p * vec2(2.7, 4.3) - vec2(uTime * .31, uTime * .12)) * .4; }
      void main(){
        vec2 p = vW.xz; float s = pondS(p);
        if (s > .02) discard;
        float depth = clamp(-s * .55, 0., 1.3);
        float e = .06, h0 = hgt(p);
        vec3 n = normalize(vec3(-(hgt(p + vec2(e, 0.)) - h0) / e * .055, 1., -(hgt(p + vec2(0., e)) - h0) / e * .055));
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1. - clamp(dot(n, V), 0., 1.), 3.);
        vec3 R = reflect(-V, n);
        vec3 skyc = mix(uSkyHor, uSkyTop, smoothstep(.02, .55, R.y));
        float bank = smoothstep(.16, .04, R.y + (vn2(vec2(p.x * 1.3, 3.)) - .5) * .09);
        skyc = mix(skyc, mix(vec3(.60, .75, .64) * uTint, uAir, .3), bank * .7);
        vec3 col = mix(uWaterCol * uTint * 1.03, skyc, clamp(.18 + .85 * fres, 0., 1.));
        float al = mix(.10, .60, smoothstep(0., .75, depth)) + fres * .42;
        float st = smoothstep(.66, .74, vn2(p * vec2(1.0, 4.6) + vec2(uTime * .12, -uTime * .09))) * smoothstep(.35, .75, vn2(p * .9 - uTime * .05));
        col = mix(col, vec3(1.) * mix(vec3(1.), uSkyHor * 1.4, uNight), st * .55); al = max(al, st * .5);
        float sp = pow(max(dot(R, uSun), 0.), 140.) * smoothstep(.66, .86, vn2(p * 13. + uTime * .7)) * .6;
        col += sp * vec3(1., .96, .86); al = max(al, sp);
        float contact = 0.;
        for (int i = 0; i < 8; i++) {
          if (uOt[i].z <= 0. || uOt[i].w < .5) continue;
          vec2 q = p - uOt[i].xy; float r = uOt[i].z, d = length(q);
          if (d > r * 4.5) continue;
          vec2 c = normalize(cameraPosition.xz - uOt[i].xy + 1e-4), c2 = vec2(-c.y, c.x);
          float along = dot(q, c), side = dot(q, c2) + .06 * sin(along * 13. - uTime * 2.4);
          float refl = exp(-side * side / (r * r * .45)) * smoothstep(.1 * r, .7 * r, along) * smoothstep(3.3 * r, 1.0 * r, along);
          col = mix(col, uOtC[i] * uTint * .92, refl * .55); al = max(al, refl * .5);
          contact = max(contact, smoothstep(r * 1.5, r * .8, d));
          float ring = exp(-pow((d - r * 1.22 - .05 * sin(uTime * 1.8 + atan(q.y, q.x) * 3.)) * 16., 2.)) * .45
                     + exp(-pow((d - r * (1.5 + .5 * fract(uTime * .28 + float(i) * .37))) * 20., 2.)) * .34 * (1. - fract(uTime * .28 + float(i) * .37));
          col = mix(col, vec3(1.) * mix(vec3(1.), uSkyHor * 1.5, uNight), ring); al = max(al, ring * .85);
        }
        al *= mix(1., .55, contact);
        for (int i = 0; i < 16; i++) {
          if (uRip[i].w <= 0.) continue;
          float age = uRip[i].z, d = length(p - uRip[i].xy), rad = age * .95 + .12;
          float ring = (exp(-pow((d - rad) * 14., 2.)) + .6 * exp(-pow((d - rad * .62) * 17., 2.))) * uRip[i].w * clamp(1. - age / 2.2, 0., 1.);
          col = mix(col, vec3(1.) * mix(vec3(1.), uSkyHor * 1.5, uNight), clamp(ring, 0., 1.)); al = max(al, ring * .8);
        }
        float edge = smoothstep(-.34, -.01, s);
        float foam = edge * smoothstep(.45, .95, sin(s * 34. - uTime * 1.7 + vn2(p * 3.5) * 4.) * .5 + .5) * .7 + smoothstep(-.09, -.005, s) * .6;
        col = mix(col, vec3(.99, 1., .99) * mix(vec3(1.), uTint * 1.2, uNight), clamp(foam, 0., 1.)); al = max(al, foam * .8);
        float fog = smoothstep(uFogA, uFogB, length(cameraPosition - vW));
        col = mix(col, uAir, fog);
        gl_FragColor = vec4(col, clamp(al, 0., .96));
      }`,
  }));
  water.renderOrder = 2; water.frustumCulled = false; scene.add(water);
}

/* ---- 草木や石の、やわらかい塗り ---- */
function propMaterial({ sway = 0, floatY = false, side = THREE.FrontSide, soft = 0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: G, side,
    vertexShader: `uniform float uTime; varying vec3 vW, vN, vC; varying float vY; ${GLSL_POND}
      void main(){
        vec3 p = position; vY = position.y;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.);
        vec3 org = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
        ${sway ? `float k = max(position.y, 0.); w.x += sin(uTime * 1.25 + org.x * 2.1 + org.z) * ${sway.toFixed(3)} * k * k; w.z += cos(uTime * .9 + org.z * 1.7) * ${(sway * .5).toFixed(3)} * k * k;` : ''}
        ${floatY ? 'w.y += waveY(org.xz, uTime);' : ''}
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #else
          vC = vec3(.8);
        #endif
        vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `uniform vec3 uTint, uAir, uWaterCol; uniform float uFogA, uFogB, uTime; varying vec3 vW, vN, vC; varying float vY; ${GLSL_POND} ${GLSL_NOISE}
      void main(){
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        float l = .80 + .22 * max(n.y, -.25) + .07 * dot(n, normalize(vec3(-.4, .5, .7)));
        vec3 col = vC * l;
        ${soft ? `col *= 1. + (vn2(vW.xy * 9. + vW.z * 5.) - .5) * .16 + (vn2(vW.xz * 21. + vW.y * 13.) - .5) * .10; col = mix(col, vec3(1., 1., .95), pow(1. - abs(dot(n, normalize(cameraPosition - vW))), 2.) * .25);` : ''}
        col *= uTint;
        if (vW.y < .0 && pondS(vW.xz) < 0.) col = mix(col, uWaterCol * uTint, clamp(-vW.y * 1.4, 0., .85));
        col = mix(col, uAir, smoothstep(uFogA, uFogB, length(cameraPosition - vW)));
        gl_FragColor = vec4(col, 1.);
      }`,
  });
}
let seed = 7;
const R01 = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const Rr = (a, b) => a + R01() * (b - a);
function scatter(geo, mat, list) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  list.forEach((o, i) => {
    q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'));
    M.compose(V(o.x, o.y, o.z), q, V(o.sx, o.sy, o.sz)); m.setMatrixAt(i, M);
    m.setColorAt(i, c.setRGB(o.c[0] / 255, o.c[1] / 255, o.c[2] / 255, THREE.LinearSRGBColorSpace));
  });
  m.frustumCulled = false; scene.add(m); return m;
}
/* 池のふちの点（角度 a の方向で s がほしい値になる所） */
function shoreAt(a, s = 0) {
  let lo = 0, hi = 30;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, x = Math.cos(a) * m * 1.28, z = -9.6 + Math.sin(a) * m; if (pondS(x, z) > s) hi = m; else lo = m; }
  return [Math.cos(a) * lo * 1.28, -9.6 + Math.sin(a) * lo];
}
{
  const stone = new THREE.IcosahedronGeometry(1, 2);
  const COL = [[214, 207, 200], [196, 193, 192], [228, 218, 204], [205, 189, 178], [181, 184, 186]];
  const pebbles = [];
  const put = (x, z, r) => { if (Math.abs(x) < 1.7 && z > -.9 && z < 3 && r > .09) return; pebbles.push({ x, z, y: groundY(x, z) + r * .18, sx: r * Rr(.9, 1.5), sy: r * Rr(.45, .7), sz: r * Rr(.8, 1.2), ry: Rr(0, 6), c: COL[R01() * COL.length | 0] }); };
  for (let i = 0; i < 260; i++) { const [x, z] = shoreAt(Rr(0, Math.PI * 2), Rr(-.25, .9)); put(x + Rr(-.2, .2), z, Math.pow(R01(), 2.4) * .26 + .04); }
  for (let k = 0; k < 9; k++) {                                  // ところどころの大きな岩
    const [x, z] = shoreAt([3.5, 3.95, 4.35, 5.0, 5.55, 5.95, 2.9, .25, 4.7][k], Rr(-.1, .5));
    for (let j = 0; j < 4; j++) put(x + Rr(-.6, .6), z + Rr(-.4, .4), Rr(.2, j ? .36 : .62));
  }
  scatter(stone, propMaterial(), pebbles);

  /* 小さな貝がら */
  const shells = [], sg = fanGeometry(.1, .02); sg.scale(1 / SHELL_R, 1 / SHELL_R, 1 / SHELL_R);
  for (const [x, z] of [[-1.55, .55], [1.75, -.1], [-2.6, -.4], [2.9, .8], [.9, 1.9], [-3.8, 1.3], [4.6, -.2]]) shells.push({ x, z, y: groundY(x, z) + .02, sx: .11, sy: .11, sz: .11, rx: -1.45, ry: Rr(0, 6), c: R01() < .5 ? [250, 208, 196] : [250, 232, 208] });
  for (let i = 0; i < 40; i++) { const [x, z] = shoreAt(Rr(0, 6.28), Rr(.1, 1.1)); shells.push({ x, z, y: groundY(x, z) + .015, sx: .08, sy: .08, sz: .08, rx: -1.45, ry: Rr(0, 6), c: R01() < .5 ? [248, 204, 194] : [250, 236, 216] }); }
  scatter(sg, propMaterial({ side: THREE.DoubleSide }), shells);

  /* 草：細い葉の束 */
  const blade = new THREE.PlaneGeometry(1, 1, 1, 5); blade.translate(0, .5, 0);
  { const P = blade.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setX(i, P.getX(i) * (1 - y * .92)); P.setZ(i, y * y * .28); } blade.computeVertexNormals(); }
  const grass = [], reeds = [];
  const clump = (arr, x, z, n, h, w, spread, cols) => {
    for (let j = 0; j < n; j++) { const dx = Rr(-spread, spread), dz = Rr(-spread, spread); arr.push({ x: x + dx, z: z + dz, y: groundY(x + dx, z + dz) - .03, sx: w * Rr(.7, 1.3), sy: h * Rr(.55, 1.15), sz: h * .6, ry: Rr(0, 6.3), rz: Rr(-.28, .28), c: cols[R01() * cols.length | 0] }); }
  };
  const GC = [[174, 204, 146], [191, 214, 156], [160, 193, 143], [205, 221, 165]];
  for (let i = 0; i < 230; i++) { const x = Rr(-20, 20), z = Rr(-30, 9), s = pondS(x, z); if (s < 1.5 || (Math.abs(x) < 3.2 && z > -1.5)) continue; clump(grass, x, z, 9, Rr(.2, .42), .055, .16, GC); }
  for (const a of [3.3, 3.75, 4.15, 4.55, 4.9, 5.3, 5.75, 6.15, 2.75, .55]) {   // 奥と横の葦
    const [x, z] = shoreAt(a + Rr(-.08, .08), Rr(-.35, .25));
    clump(reeds, x, z, 34, Rr(.9, 1.5), .085, .55, [[163, 195, 140], [183, 208, 150], [147, 182, 134]]);
  }
  scatter(blade, propMaterial({ sway: .05, side: THREE.DoubleSide }), grass);
  scatter(blade, propMaterial({ sway: .035, side: THREE.DoubleSide }), reeds);

  /* がまの穂 */
  const stem = new THREE.CylinderGeometry(.5, .5, 1, 5); stem.translate(0, .5, 0);
  const head = new THREE.CapsuleGeometry(.5, 1.6, 4, 8);
  const stems = [], heads = [];
  for (const a of [3.55, 4.35, 5.1, 5.95]) {
    const [x, z] = shoreAt(a, -.1);
    for (let j = 0; j < 7; j++) {
      const px = x + Rr(-.6, .6), pz = z + Rr(-.4, .4), h = Rr(1.0, 1.7);
      stems.push({ x: px, z: pz, y: groundY(px, pz) - .05, sx: .035, sy: h, sz: .035, c: [158, 184, 132] });
      heads.push({ x: px, z: pz, y: groundY(px, pz) + h - .1, sx: .09, sy: .12, sz: .09, c: [168, 130, 106] });
    }
  }
  scatter(stem, propMaterial(), stems); scatter(head, propMaterial({ soft: 1 }), heads);

  /* 睡蓮の葉と花 */
  const pad = new THREE.CircleGeometry(1, 28, .22, Math.PI * 2 - .44); pad.rotateX(-Math.PI / 2);
  const petal = new THREE.SphereGeometry(1, 10, 8); petal.translate(0, 0, .9);
  const pads = [], petals = [], cores = [];
  const PADS = [[-6.4, -5.2, 3], [6.7, -6.8, 4], [-4.8, -12.6, 4], [3.4, -14.2, 3], [8.0, -11.0, 3], [-8.4, -9.4, 2]];
  for (const [cx, cz, n] of PADS) for (let i = 0; i < n; i++) {
    const x = cx + Rr(-1, 1), z = cz + Rr(-.8, .8), r = Rr(.28, .52);
    pads.push({ x, z, y: .012, sx: r, sy: 1, sz: r, ry: Rr(0, 6.3), c: R01() < .5 ? [159, 196, 142] : [179, 209, 152] });
    if (i === 0 || R01() < .25) {
      const pink = R01() < .6 ? [252, 204, 214] : [255, 246, 236];
      for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 7; k++) petals.push({ x, z, y: .05 + ring * .035, sx: .048 - ring * .008, sy: .022, sz: .105 - ring * .024, ry: k / 7 * 6.283 + ring * .45, rx: -.35 - ring * .45, c: pink });
      cores.push({ x, z, y: .12, sx: .05, sy: .035, sz: .05, c: [250, 214, 128] });
    }
  }
  scatter(pad, propMaterial({ floatY: true, side: THREE.DoubleSide }), pads);
  scatter(petal, propMaterial({ floatY: true }), petals);
  scatter(new THREE.SphereGeometry(1, 10, 8), propMaterial({ floatY: true }), cores);

  /* 丸い木立 */
  const blob = new THREE.IcosahedronGeometry(1, 3);
  { const P = blob.attributes.position, p = V(); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); p.multiplyScalar(1 + .10 * Math.sin(p.x * 7 + p.y * 3) * Math.sin(p.z * 8 - p.y * 5) + .06 * Math.sin(p.x * 15 + p.z * 13)); P.setXYZ(i, p.x, p.y, p.z); p.normalize(); blob.attributes.normal.setXYZ(i, p.x, p.y, p.z); } }
  const crowns = [], trunks = [];
  const TC = [[166, 198, 150], [184, 212, 162], [148, 184, 148], [206, 222, 164]];
  for (let i = 0; i < 46; i++) {
    const a = Rr(2.45, 6.95), [ex, ez] = shoreAt(a, Rr(3.4, 9)), x = ex + Rr(-.8, .8), z = ez + Rr(-.8, .8);
    if (z > 0) continue;
    const g = groundY(x, z), h = Rr(.9, 1.9), r = Rr(.75, 1.35), pink = R01() < .13, base = pink ? [250, 206, 212] : TC[R01() * TC.length | 0];
    trunks.push({ x, z, y: g - .1, sx: .2, sy: h + .3, sz: .2, c: [176, 150, 128] });
    for (let j = 0; j < 5; j++) crowns.push({ x: x + Rr(-.7, .7) * r, z: z + Rr(-.5, .5) * r, y: g + h + Rr(-.15, .8) * r, sx: r * Rr(.55, .9), sy: r * Rr(.5, .75), sz: r * Rr(.55, .9), ry: Rr(0, 6), c: base });
  }
  for (let i = 0; i < 40; i++) { const x = Rr(-22, 22), z = Rr(-30, 2), s = pondS(x, z); if (s < 2.8 || (Math.abs(x) < 6 && z > -3)) continue; const r = Rr(.2, .5); crowns.push({ x, z, y: groundY(x, z) + r * .4, sx: r, sy: r * .75, sz: r, ry: Rr(0, 6), c: TC[R01() * TC.length | 0] }); }
  scatter(stem, propMaterial(), trunks);
  scatter(blob, propMaterial({ soft: 1 }), crowns);
}
