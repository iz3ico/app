/* ================= 毛の材質：層（シェル）と一本一本の毛。管の腕・床のつぶれ・水の中の色・水ぎわの線 ================= */
/* 光の係数（原画の画素に最小二乗で当てはめた値。fit/fit_light.py） */
const LIGHT = /*LIGHT*/[[0.924, 0.948, 0.935], [0.064, 0.079, 0.085], [0.039, 0.054, 0.067], [0.015, -0.035, -0.037], [-0.16, -0.245, -0.311], [-0.054, -0.051, -0.078], [0.067, 0.066, 0.091], [-0.001, -0.007, 0.007], [-0.075, -0.067, -0.048], [0.099, 0.169, 0.199]]/*END*/;
const coefU = { value: LIGHT.map(v => new THREE.Vector3(...v)) };
const debugU = { value: 0 };
const FUR_VERT = `
attribute vec3 lc; attribute float occ;
#ifdef HAIR
attribute vec4 sd; varying float vT; varying float vRnd; uniform float uWidth;
#endif
#ifdef TUBE
uniform vec3 uP0, uP1, uP2; uniform vec3 uRad;
#endif
uniform float uShell, uFur, uSize, uPart, uTime, uRuffle, uBreath, uFloorY, uWet;
uniform vec3 uEye0, uEye1, uNose, uMouth;
varying vec3 vRest, vLc, vN, vW; varying float vOcc, vH, vLen;
float lenMap(vec3 q){
  if (uPart > 4.5) return mix(.85, .36, smoothstep(.66, .80, lc.x));          // 腕と手
  if (uPart > 3.5) return 1.15;          // しっぽ
  if (uPart > 2.5) return .40;           // 足
  if (uPart > 1.5) return .42;           // 耳
  if (uPart > .5) {                      // 頭：目鼻のまわりは短く、ほおは長く
    float face = exp(-(pow((q.x + .06) / .42, 2.) + pow((q.y + .02) / .25, 2.))) * smoothstep(.3, .7, q.z);
    return 1.08 * (1. - face * .55);
  }
  return 1.12;
}
void main(){
  vec3 p = position, n = normal;
#ifdef TUBE
  {
    float t = position.x, a = position.y, ph = position.z;
    vec3 c = mix(mix(uP0, uP1, t), mix(uP1, uP2, t), t);
    vec3 T = normalize(mix(uP1 - uP0, uP2 - uP1, t) + 1e-5);
    vec3 ref = uP1 - (uP0 + uP2) * .5 + vec3(.001, .002, .003);
    vec3 N1 = normalize(ref - T * dot(ref, T)), B = cross(T, N1);
    float r = mix(uRad.x, uRad.y, smoothstep(0., .8, t)) + uRad.z * exp(-pow((t - .93) / .09, 2.));
    vec3 ring = N1 * cos(a) + B * sin(a);
    n = normalize(ring * cos(ph) + T * sin(ph));
    p = c + ring * r * cos(ph) + T * r * sin(ph) * 1.05;
  }
#endif
  n = normalize(n);
  vec3 q = p;
  vRest = q;
  float len = uFur * lenMap(q) * (1. - uWet * .25);
  vLen = len;
  float tipK = uShell;
#ifdef HAIR
  float t = sd.x;
  float r3 = fract(sd.z * 17.31 + sd.w * 41.7), r4 = fract(sd.z * 53.9 + sd.w * 11.3);
  vec3 flow = vec3(0., -.55, -.1) + (vec3(sd.z, r3, sd.w) - .5) * 2.0;
  flow -= n * dot(flow, n);
  vec3 dir = normalize(n * (.5 + .5 * sd.w) + normalize(flow + 1e-4) * (.65 + .5 * r4));
  float hl = len * (.8 + .9 * sd.z * sd.z);
  vec3 sway = vec3(sin(uTime * 7. + q.x * 9. + q.y * 7.), sin(uTime * 8. + q.z * 8.) * .4, cos(uTime * 6. + q.y * 9.)) * uRuffle * .4;
  vec3 curl = normalize(cross(n, vec3(r3, r4, sd.w) - .5) + 1e-4);
  q += n * len * .28 + (dir + sway * t) * hl * t + curl * hl * .40 * sin(t * 3.14159);
  vT = t; vRnd = sd.w; tipK = t;
  float clr = 1.;
  if (uPart > .5 && uPart < 1.5) clr = step(.11, min(distance(vRest, uEye0), distance(vRest, uEye1))) * step(.11, distance(vRest, uNose)) * step(.13, distance(vRest, uMouth));
  float edge = 1. - abs(dot(normalize(mat3(modelMatrix) * n), normalize(cameraPosition - (modelMatrix * vec4(q, 1.)).xyz)));
  float wd = uWidth * (1. - t * .82) * (1. + edge * edge * .5) * clr;
#else
  if (uShell > 0.) q += normalize(n + vec3(0., -.35, 0.) * uShell) * len * uShell * .74 * (1. + uRuffle * .2 * sin(uTime * 9. + q.y * 11. + q.x * 8.));
#endif
  if (uPart < .5) { float br = uBreath * exp(-pow(q.y / .6, 2.)); q.x *= 1. + br * .7; q.z *= 1. + br; }

  vec4 wp = modelMatrix * vec4(q, 1.);
  vec3 wn = normalize(mat3(modelMatrix) * n);
  /* 床：重みで平たくなる */
  float fs = .022 * uSize;
  if (wp.y < uFloorY + fs) { float pen = uFloorY + fs - wp.y; wp.xz += wn.xz * min(pen, .3 * uSize) * (.15 + .4 * tipK); wp.y = uFloorY + fs * exp(-pen / fs) + .002; }
#ifdef HAIR
  vec3 along = normalize(mat3(modelMatrix) * dir);
  vec3 side = normalize(cross(along, normalize(cameraPosition - wp.xyz)) + 1e-5);
  wp.xyz += side * sd.y * wd * uSize;
#endif
  vH = max((wp.y - uFloorY) / uSize, 0.); vOcc = occ; vN = wn; vW = wp.xyz; vLc = lc;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const FUR_FRAG = `
uniform vec3 uCoef[10];
#ifdef TUBE
uniform vec3 uP0, uP2;
#endif
 uniform float uShell, uDensity, uPart, uDbg, uTime, uWet;
uniform vec3 cTop, cCream, cDark, uTint, uAir, uWaterCol; uniform float uFogA, uFogB;
uniform vec3 uEye0, uEye1, uNose, uMouth; uniform sampler2D uMap; uniform mat4 uMapM; uniform float uMapOn, uFloorY;
varying vec3 vRest, vLc, vN, vW; varying float vOcc, vH, vLen;
#ifdef HAIR
varying float vT; varying float vRnd;
#endif
${GLSL_POND}
float h3(vec3 p){ p = fract(p * .3183099 + vec3(.71,.113,.419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }
float grain(vec3 p, vec3 f){ vec3 g = p * f; return (vn(g) - .5) * (1. - smoothstep(.5, 1.4, length(fwidth(g)))); }
/* 毛の地色。原画の画面で描いた地図（赤＝生成り、緑＝ほおの赤み）を体へ写す */
vec3 coat(vec3 q, out float cream){
  cream = 0.;
  if (uPart > 4.5) return mix(cTop * vec3(.93, .91, .89), cDark, smoothstep(.64, .80, vLc.x + grain(q, vec3(30.)) * .08));
  if (uPart > 3.5) return cTop * vec3(.99, .975, .96);
  if (uPart > 2.5) return cDark * .80;
  if (uPart > 1.5) { float e = length(vec2(vLc.x, vLc.y + .1)); return cDark * mix(.60, .92, smoothstep(.35, .75, e) + (1. - smoothstep(0., .4, vLc.z))); }
  vec4 c = uMapM * vec4(q, 1.);
  vec2 uv = c.xy / c.w * .5 + .5;
  uv += (vec2(vn(q * 19.), vn(q * 19. + 5.2)) - .5) * .009;
  vec2 m = texture2D(uMap, uv).rg * uMapOn;
  float front = uPart > .5 ? smoothstep(-.05, .28, q.z) : smoothstep(-.10, .22, q.z);
  cream = m.r * front;
  vec3 col = mix(cTop, uPart > .5 ? cCream : cCream * 1.055, cream);
  if (uPart > .5) col = mix(col, col * vec3(1.02, .875, .875), m.g * front);
  return col;
}
void main(){
  vec3 q = vRest;
  float alpha = 1.;
#ifdef HAIR
  alpha = (1. - smoothstep(.6, 1., vT) * .6) * .9;
#else
  if (uShell > 0.) {
    vec3 gp = (q + vec3(0., uShell * vLen * .7, 0.)) * uDensity;
    vec3 cell = floor(gp), fr = fract(gp) - .5 - (vec3(h3(cell+3.1), h3(cell+7.7), h3(cell+1.3)) - .5) * .5;
    float ln = .45 + .75 * h3(cell), rad = .84 * (1. - uShell / ln);
    float fw = length(fwidth(gp)), aa = clamp(fw * .7, .08, .9);
    alpha = smoothstep(-aa, aa, rad - length(fr)) * (1. - smoothstep(1.2, 2.6, fw) * .6);
    if (uPart > .5 && uPart < 1.5) {
      float e = min(distance(q, uEye0), distance(q, uEye1));
      alpha *= smoothstep(.078, .11, e) * smoothstep(.075, .12, distance(q, uNose)) * smoothstep(.07, .15, length((q - uMouth) * vec3(.62, 1.5, 1.)));
    }
    if (alpha < .04) discard;
  }
#endif
  float cream;
  vec3 alb = coat(q, cream);
  float lum = dot(alb, vec3(.3, .55, .15));
  float dk = clamp((.80 - lum) * 1.5, 0., 1.);
  alb *= 1. + grain(q, vec3(70., 38., 70.)) * (.03 + .08 * dk) + grain(q + 3.7, vec3(150., 70., 150.)) * (.045 + .08 * dk) + grain(q + 9.1, vec3(24., 16., 24.)) * (.02 + .04 * dk);

  vec3 N = normalize(vN);
  vec3 n = mat3(viewMatrix) * N; n.z = max(n.z, -.05);
  vec3 V = normalize(cameraPosition - vW);
  float nv = clamp(dot(N, V), 0., 1.);
  float low = exp(-vH / .20), rim = (1. - nv) * (1. - nv);
  if (uDbg > .5) {
    if (uDbg < 1.5) gl_FragColor = vec4(n * .5 + .5, 1.);
    else if (uDbg < 2.5) gl_FragColor = vec4(vOcc, low, rim, 1.);
    else if (uDbg > 3.5) gl_FragColor = vec4(vH * .4, 0., 0., 1.);
    else gl_FragColor = vec4(alb, 1.);
    return;
  }
  vec3 L = uCoef[0] + uCoef[1] * n.x + uCoef[2] * n.y + uCoef[3] * n.z + mix(uCoef[4], vec3(-.09, -.10, -.12), cream) * vOcc + uCoef[5] * low + uCoef[6] * rim + uCoef[7] * n.y * n.y + uCoef[8] * n.x * n.x + uCoef[9] * clamp(vH * .5 - .5, -.5, .6);
  L = clamp(L, vec3(.3), vec3(1.14));
  vec3 col = L * alb;
#ifdef HAIR
  col *= 1. + (vRnd - .5) * (.075 + .13 * dk) + (vT - .42) * .06;
  col = mix(col, vec3(1., .968, .935), vT * vT * (.05 + dk * .08));
#else
  if (uShell > 0.) col *= .975 + .045 * uShell + (h3(floor(q * uDensity) + 11.) - .5) * .03;
#endif
  col = mix(col, vec3(1., .96, .90), dk * rim * .24);
  /* 手と足の指のすじ */
  if (uPart > 2.5 && uPart < 3.5) col *= 1. - .30 * (1. - smoothstep(.035, .085, abs(abs(vLc.x) - .34))) * smoothstep(.30, .65, vLc.z);
#ifdef TUBE
  if (uPart > 4.5) { vec3 d = q - uP2; col *= 1. - .30 * (1. - smoothstep(.006, .016, abs(abs(d.y) - .034))) * smoothstep(.01, .06, -d.x * sign(uP0.x)) * smoothstep(.04, .09, d.z); }
#endif
  col *= 1. - uWet * .10;
  col *= uTint;
  /* 水の中は青緑に。水ぎわには白い細い線 */
  if (vW.y < .06 && pondS(vW.xz) < -.02) {
    float wy = waveY(vW.xz, uTime), depth = wy - vW.y;
    if (depth > 0.) col = mix(col * vec3(.90, .98, .99), uWaterCol * uTint, clamp(1. - exp(-depth * 2.6) * .86, 0., 1.));
    col = mix(col, vec3(.97, 1., 1.) * uTint, (1. - smoothstep(.004, .026, abs(depth))) * .65);
  }
  col = mix(col, uAir, smoothstep(uFogA, uFogB, length(cameraPosition - vW)) * .8);
  gl_FragColor = vec4(min(col, 1.) + (h3(vec3(gl_FragCoord.xy, 1.)) - .5) / 255., alpha);
}
`;
function furMaterial(U, P, shell, hair, tube) {
  const uniforms = Object.assign({}, G, U, P, { uCoef: coefU, uDbg: debugU, uShell: { value: shell } });
  const defines = {}; if (hair) defines.HAIR = 1; if (tube) defines.TUBE = 1;
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: FUR_VERT, fragmentShader: FUR_FRAG, defines, side: hair || tube ? THREE.DoubleSide : THREE.FrontSide });
  if (shell > 0 || hair) m.alphaToCoverage = true;
  return m;
}

/* ---- つやのもの（目・鼻・石・貝） ---- */
const GLOSS_VERT = `varying vec3 vN, vP, vW, vO; void main(){ vO = position; vN = normalize(normalMatrix * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mv = viewMatrix * w; vP = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const GLOSS_TAIL = `
  col *= uTint;
  if (vW.y < .06 && pondS(vW.xz) < -.02) { float depth = waveY(vW.xz, uTime) - vW.y; if (depth > 0.) col = mix(col, uWaterCol * uTint, clamp(1. - exp(-depth * 2.6) * .86, 0., 1.)); }
  col = mix(col, uAir, smoothstep(uFogA, uFogB, length(cameraPosition - vW)) * .8);
  gl_FragColor = vec4(col, 1.);`;
const GLOSS_HEAD = `varying vec3 vN, vP, vW, vO; uniform vec3 uTint, uAir, uWaterCol; uniform float uFogA, uFogB, uTime; ${GLSL_POND}`;
function glossMaterial(body, extra = {}, side) {
  const m = new THREE.ShaderMaterial({ uniforms: Object.assign({}, G, extra), vertexShader: GLOSS_VERT, fragmentShader: `${GLOSS_HEAD}
    ${Object.keys(extra).map(k => 'uniform vec3 ' + k + ';').join('')}
    void main(){ vec3 n = normalize(vN), v = normalize(-vP); if (!gl_FrontFacing) n = -n; vec3 col; ${body} ${GLOSS_TAIL} }` });
  if (side) m.side = side;
  return m;
}
const eyeMat = glossMaterial(`vec3 r = reflect(-v, n);
  col = vec3(.155, .108, .090);
  col += .11 * smoothstep(.1, .95, dot(r, normalize(vec3(.3, .75, .55)))) * vec3(1., .95, .9);
  col += .12 * smoothstep(.0, -.85, r.y) * vec3(1., .8, .66);
  col += .78 * smoothstep(.945, .975, dot(r, normalize(vec3(.42, .50, .76))));
  col += .35 * smoothstep(.985, .995, dot(r, normalize(vec3(-.30, -.34, .89))));`);
const softMaterial = (c, gloss = .12, side) => glossMaterial(`
  float l = .86 + .12 * n.y + .09 * n.z; col = cc * l + ${gloss.toFixed(2)} * pow(max(dot(n, normalize(vec3(.25, .75, .6))), 0.), 10.);`,
  { cc: { value: V(c[0] / 255, c[1] / 255, c[2] / 255) } }, side);

/* ================= 体の模様の地図（原画の画素の上に描く）。赤＝生成りの量、緑＝ほおの赤み ================= */
function coatTexture(shapes) {
  const sc = .25, W = 2048 * sc, H = 2048 * sc;
  const out = new Uint8Array(W * H * 4);
  for (const ch of [0, 1]) {
    const acc = new Float32Array(W * H);
    for (const S of shapes.filter(s => s.ch === ch)) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.scale(sc, sc); g.fillStyle = '#fff'; g.beginPath();
      if (S.ell) g.ellipse(...S.ell, 0, 0, Math.PI * 2);
      else {
        const P = S.pts, n = P.length, mid = i => [(P[i][0] + P[(i + 1) % n][0]) / 2, (P[i][1] + P[(i + 1) % n][1]) / 2];
        g.moveTo(...mid(n - 1));
        for (let i = 0; i < n; i++) g.quadraticCurveTo(...P[i], ...mid(i));
      }
      g.fill();
      const d = g.getImageData(0, 0, W, H).data;
      const a = new Float32Array(W * H), b = new Float32Array(W * H);
      for (let i = 0; i < W * H; i++) a[i] = d[i * 4 + 3] / 255;
      const r = Math.max(1, Math.round(S.blur * sc / 2));
      for (let pass = 0; pass < 2; pass++) {
        for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x < W; x++) { if (x + r < W) s += a[y * W + x + r]; if (x - r - 1 >= 0) s -= a[y * W + x - r - 1]; if (x >= 0) b[y * W + x] = s / (2 * r + 1); } }
        for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y < H; y++) { if (y + r < H) s += b[(y + r) * W + x]; if (y - r - 1 >= 0) s -= b[(y - r - 1) * W + x]; if (y >= 0) a[y * W + x] = s / (2 * r + 1); } }
      }
      for (let i = 0; i < W * H; i++) acc[i] = Math.max(acc[i], a[i] * S.w);
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[((H - 1 - y) * W + x) * 4 + ch] = Math.round(acc[y * W + x] * 255);
  }
  const tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}
const COAT_MAP = coatTexture([
  // 口のまわりとほお、あご
  { ch: 0, w: 1, blur: 34, pts: [[385, 790], [455, 715], [560, 690], [690, 700], [775, 645], [860, 618], [950, 648], [1030, 715], [1170, 735], [1290, 710], [1395, 760], [1455, 850], [1390, 950], [1220, 1040], [920, 1085], [640, 1045], [460, 940]] },
  // おなか
  { ch: 0, w: 1, blur: 36, pts: [[600, 990], [870, 975], [1160, 1000], [1150, 1120], [1130, 1200], [1215, 1310], [1262, 1390], [1235, 1540], [1120, 1690], [880, 1760], [640, 1700], [515, 1570], [478, 1420], [500, 1300], [590, 1200], [610, 1080]] },
  { ch: 1, w: .95, blur: 80, ell: [540, 752, 88, 56] },
  { ch: 1, w: .95, blur: 80, ell: [1258, 764, 88, 56] },
]);
