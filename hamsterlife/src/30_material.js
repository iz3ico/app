/* ================= 毛の材質：層（シェル）と一本一本の毛。ぷるぷる・床のつぶれ・仲間とのへこみ・原画の光 ================= */
/* 光の係数（原画の画素に最小二乗で当てはめた値。fit/fit_light.py） */
const LIGHT = /*LIGHT*/[[0.964, 0.9599, 0.961], [0.0081, -0.004, -0.0155], [-0.0234, -0.0247, -0.0032], [-0.0077, -0.045, -0.0391], [-0.0107, -0.0046, -0.0001], [-0.0104, -0.0243, -0.0494], [0.0238, 0.0355, 0.0486], [0.0024, 0.0057, 0.0079], [0.0153, 0.0314, 0.0304], [-0.0275, -0.0135, 0.0014], [-0.1195, -0.1633, -0.1899], [-0.0165, -0.0176, -0.0074], [-0.0879, -0.1072, -0.0809], [-0.0139, 0.0351, 0.0213], [-0.0269, -0.0259, -0.008], [-0.027, -0.0407, -0.0607]]/*END*/;
const coefU = { value: LIGHT.map(v => new THREE.Vector3(...v)) };
const debugU = { value: 0 };
const VERT = `
attribute vec3 lc; attribute float occ, shade; varying float vShade;
#ifdef HAIR
attribute vec4 sd; varying float vT; varying float vRnd; uniform float uWidth;
#endif
uniform mat4 uLocal; uniform vec4 uBody; uniform vec3 uJig; uniform float uShell, uFur, uSize, uPart, uTime, uRuffle;
uniform vec3 uCenter; uniform vec4 uDentP[4], uDentS[4];
uniform float uCheek;
uniform vec3 uEye0, uEye1, uNose, uMouth;
varying vec3 vRest, vLc, vN, vW; varying float vOcc, vH, vNb, vFur, vLen;
/* 場所ごとの毛の長さ：顔まわりは短く、ほおとおなかは少し長く */
float lenMap(vec3 q){
  if (uPart > 3.5) return 1.35;          // しっぽ
  if (uPart > 2.5) return .62;           // うで
  if (uPart > .5) return .36;            // 耳
  float face = exp(-(pow(q.x / .55, 2.) + pow((q.y - 1.45) / .36, 2.))) * smoothstep(.3, .75, q.z);
  float low = smoothstep(1.2, .7, q.y);
  return (1. + low * .12) * (1. - face * .5);
}
void main(){
  vec3 q = (uLocal * vec4(position, 1.)).xyz;
  vec3 n = normalize(mat3(uLocal) * normal);
  vRest = q;                                   // 模様と顔は、体の中の位置で決める
  if (uPart < .5 && uCheek > 0.) {             // ほおぶくろ：詰めた分だけ、横と前にふくらむ
    vec3 cq = vec3((abs(q.x) - .68) / .34, (q.y - 1.18) / .27, (q.z - .50) / .48);
    float bul = uCheek * exp(-dot(cq, cq) * 1.1);
    q += normalize(vec3(sign(q.x) * .85, -.12, .5)) * bul * .26;
  }
  float len = uFur * lenMap(q);
  vLen = len; vFur = 0.;
  float tipK = uShell;
#ifdef HAIR
  float t = sd.x;
  /* 毛の流れ：おでこから後ろ下へ。ひとところずつ向きがちがう */
  float r3 = fract(sd.z * 17.31 + sd.w * 41.7), r4 = fract(sd.z * 53.9 + sd.w * 11.3);
  vec3 rad = q - vec3(0., 1.22, .9);                                   // 鼻先から外へ、下の方は下へなでつける
  vec3 flow = normalize(vec3(rad.x, rad.y * .7, -.3) + 1e-4) + vec3(0., -.25 - .9 * smoothstep(1.5, .5, q.y), 0.);
  if (uPart > 2.5 && uPart < 3.5) flow = vec3(-sign(q.x) * .8, -.6, .5);
  if (uPart > .5 && uPart < 2.5) flow = vec3(0., .2, 0.);
  flow += (vec3(sd.z, r3, sd.w) - .5) * (uPart > 3.5 ? 2.4 : .95);
  flow -= n * dot(flow, n);
  vec3 dir = normalize(n * (.40 + .45 * sd.w) + normalize(flow + 1e-4) * (.85 + .5 * r4));
  float hl = len * (1.05 + 1.1 * sd.z * sd.z) * (uPart > 3.5 ? .8 : 1.);
  vec3 sway = vec3(sin(uTime * 7. + q.x * 9. + q.y * 7.), sin(uTime * 8. + q.z * 8.) * .4, cos(uTime * 6. + q.y * 9.)) * uRuffle * .4;
  vec3 curl = normalize(cross(n, vec3(r3, r4, sd.w) - .5) + 1e-4);
  q += n * len * .28 + (dir + sway * t) * hl * t + curl * hl * .24 * sin(t * 3.14159) + vec3(0., -.18, 0.) * hl * t * t;
  vT = t; vRnd = sd.w; tipK = t;
  /* 目・鼻・口の上には生やさない */
  float clr = 1.;
  if (uPart < .5) {
    vec3 r0 = vRest;
    clr = step(.108, min(distance(r0, uEye0), distance(r0, uEye1))) * step(.085, distance(r0, uNose)) * step(.11, length((r0 - uMouth) * vec3(1., 1.9, 1.)));
  }
  float edge = 1. - abs(dot(normalize(mat3(modelMatrix) * n), normalize(cameraPosition - (modelMatrix * vec4(q, 1.)).xyz)));
  float wd = uWidth * (1. - t * .82) * (1. + edge * edge * .4) * clr * (uPart > .5 && uPart < 2.5 ? .8 : 1.);
#else
  if (uShell > 0.) q += normalize(n + vec3(0., -.5, -.12) * uShell) * len * uShell * .72 * (1. + uRuffle * .25 * sin(uTime * 9. + q.y * 11. + q.x * 8.));
#endif
  /* 呼吸 */
  float br = uBody.x * exp(-pow((q.y - .8) / .9, 2.));
  q.x *= 1. + br * .7; q.z *= 1. + br; q.y += br * .25 * q.y;
  /* ぷるぷる（体ぜんたいを同じ式でゆらすので、耳や手足ははなれない） */
  float amp = uBody.y;
  q.x *= 1. + amp * .06 * sin(uBody.z - q.y * 3.2);
  q.z *= 1. + amp * .05 * sin(uBody.z * 1.13 - q.y * 2.7 + 1.4);
  q.y *= 1. + amp * .035 * sin(uBody.z * 1.21 + q.x * 2.4);
  /* 遅れてついてくるおなか */
  q += uJig * (1. - smoothstep(.55, 2.0, q.y)) * smoothstep(0., .45, q.y);

  vec4 wp = modelMatrix * vec4(q, 1.);
  vec3 wn = normalize(mat3(modelMatrix) * n);
  vNb = 0.;
  for (int i = 0; i < 4; i++) {
    if (uDentS[i].w <= 0.) continue;
    float near = 1. - smoothstep(.9, 1.2, distance(wp.xyz, uDentS[i].xyz) / uDentS[i].w);
    float over = dot(wp.xyz, uDentP[i].xyz) - uDentP[i].w;
    if (over > 0.) wp.xyz -= uDentP[i].xyz * over * near;
    vec3 to = uDentS[i].xyz - wp.xyz; float d = length(to);
    vNb += clamp(dot(wn, to / d), 0., 1.) * clamp(uDentS[i].w * uDentS[i].w / (d * d), 0., 1.);
  }
  /* 床：重みで平たくなって、毛も床に広がる */
  float fs = .03 * uSize;
  vec2 od = wp.xz - uCenter.xz; float ol = length(od); od /= max(ol, .001);
  if (wp.y < fs) { float pen = fs - wp.y; wp.xz += od * min(pen, .45 * uSize) * (.12 + .5 * tipK); wp.y = fs * exp(-pen / fs) + .002; }
#ifdef HAIR
  /* 毛は画面の方を向いた細い帯にする */
  vec3 along = normalize(mat3(modelMatrix) * (dir + vec3(0., -.7 * t, 0.)));
  vec3 side = normalize(cross(along, normalize(cameraPosition - wp.xyz)) + 1e-5);
  wp.xyz += side * sd.y * wd * uSize;
#endif
  vH = max(wp.y / uSize, 0.); vShade = shade; vOcc = occ; vN = wn; vW = wp.xyz; vLc = lc;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const FRAG = `
uniform vec3 uCoef[16]; uniform float uShell, uSeed, uDensity, uPart, uFogA, uFogB, uDbg, uDark;
uniform vec3 cTop, cWhite, cEar, cEarIn, cTail, cPatch, cBlush, uEye0, uEye1, uNose, uMouth, uBl0, uBl1; uniform float uSide, uBack; uniform sampler2D uMap; uniform vec4 uRef, uMapBox;
varying vec3 vRest, vLc, vN, vW; varying float vOcc, vH, vNb, vFur, vLen, vShade;
#ifdef HAIR
varying float vT; varying float vRnd;
#endif
float h3(vec3 p){ p = fract(p * .3183099 + vec3(.71,.113,.419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }
/* 画素より細かい模様はちらつくので消す */
float grain(vec3 p, vec3 f){ vec3 g = p * f; return (vn(g) - .5) * (1. - smoothstep(.5, 1.4, length(fwidth(g)))); }
/* 体の模様は「原画の画面で描いた地図」を、原画のカメラから体へ写す */
vec2 coatMap(vec3 q){
  vec3 w = vec3(uRef.z * q.x + uRef.y * q.z + uRef.x, q.y, -uRef.y * q.x + uRef.z * q.z);
  float d = 9.86 - w.z;
  vec2 px = vec2(1024. + 6465. * w.x / d, 1024. - 6465. * (w.y - 1.061) / d);
  px += (vec2(vn(q * 15.), vn(q * 15. + 5.2)) - .5) * 30. + (vec2(vn(q * 44.), vn(q * 44. + 2.7)) - .5) * 16.;
  vec2 uv = (px - uMapBox.xy) / uMapBox.zw;
  return texture2D(uMap, vec2(uv.x, 1. - uv.y)).rg;
}
/* 毛の地色。cream には「白っぽさ」を返す（仕上げの明るさに使う） */
vec3 coat(vec3 q, out float cream){
  cream = 0.;
  float j = (vn(q * 9.) - .5) * .09 + grain(q, vec3(36.)) * .07;
  if (uPart > 3.5) return cTail;
  if (uPart > 2.5) {   // うで：手首へ向かって白くなる
    cream = smoothstep(.12, .72, vLc.x * uSide + j * 2.2);
    return mix(cTop, cWhite, cream);
  }
  if (uPart > .5) {    // 耳：毛の生えたふちと、桃色の内がわ
    float front = smoothstep(.05, .40, vLc.z);
    float e = length(vec2(vLc.x / .74, (vLc.y + .06) / .74));
    float k = (1. - smoothstep(.90, 1.06, e + j * .8)) * front;
    vec3 outer = mix(cTop, cEar, smoothstep(-.65, .25, vLc.y + j * 2.));
    vec3 inner = mix(cEarIn * vec3(.95, .88, .87), cEarIn * vec3(1.03, 1.03, 1.02), smoothstep(-.5, .5, -vLc.x * uSide * .5 - vLc.y * .5));
    cream = k * .5;
    return mix(outer, inner, k);
  }
  vec2 m = coatMap(q);
  float front = smoothstep(-.30, .22, q.z);
  float belly = smoothstep(.85, .25, q.y) * .30 * smoothstep(-.9, .2, q.z);
  cream = mix(belly, m.r, front);
  vec3 c = mix(cTop, cWhite, cream);
  float dors = uBack * (1. - smoothstep(.07, .19, abs(q.x) + j * .6)) * smoothstep(.15, -.35, q.z) * smoothstep(.35, .7, q.y);
  c = mix(c, cPatch, max(m.g * front, dors));
  /* ほっぺの桃色 */
  float bl = max(exp(-dot((q - uBl0) * vec3(1., 1.55, 1.), (q - uBl0) * vec3(1., 1.55, 1.)) / .017), exp(-dot((q - uBl1) * vec3(1., 1.55, 1.), (q - uBl1) * vec3(1., 1.55, 1.)) / .017));
  return mix(c, cBlush, bl * .72);
}
void main(){
  vec3 q = vRest;
  float alpha = 1.;
#ifdef HAIR
  alpha = (1. - smoothstep(.6, 1., vT) * .6) * .9;
#else
  if (uShell > 0.) {
    vec3 gp = (q + vec3(0., uShell * vLen * .7, 0.)) * vec3(1., .72, 1.) * uDensity;
    vec3 cell = floor(gp), fr = fract(gp) - .5 - (vec3(h3(cell+3.1), h3(cell+7.7), h3(cell+1.3)) - .5) * .5;
    float ln = .45 + .75 * h3(cell), rad = .84 * (1. - uShell / ln);
    float fw = length(fwidth(gp)), aa = clamp(fw * .7, .08, .9);
    alpha = smoothstep(-aa, aa, rad - length(fr)) * (1. - smoothstep(1.2, 2.6, fw) * .6);
    if (uPart < .5) {   // 目と鼻と口には毛をかぶせない
      float e = min(distance(q, uEye0), distance(q, uEye1));
      alpha *= smoothstep(.074, .104, e) * smoothstep(.045, .082, distance(q, uNose)) * smoothstep(.07, .125, length((q - uMouth) * vec3(1., 2.0, 1.)));
    }
    if (alpha < .04) discard;
  }
#endif
  float white;
  vec3 alb = coat(q, white);
  float lum = dot(alb, vec3(.3, .55, .15));
  float dk = clamp((.82 - lum) * 1.7, 0., 1.);   // 濃い毛の子ほど、筋と毛先の明るさを足す
  alb *= 1. + grain(q, vec3(74., 34., 74.)) * (.018 + .09 * dk) + grain(q + 3.7, vec3(160., 62., 160.)) * (.022 + .09 * dk)
       + grain(q + 9.1, vec3(28., 15., 28.)) * (.010 + .05 * dk);

  vec3 N = normalize(vN);
  vec3 n = mat3(viewMatrix) * N; n.z = max(n.z, -.05);
  vec3 V = normalize(cameraPosition - vW);
  float nv = clamp(dot(N, V), 0., 1.);
  float low = exp(-vH / .16), low2 = exp(-vH / .55), rim = (1. - nv) * (1. - nv);
  if (uDbg > .5) {
    if (uDbg < 1.5) gl_FragColor = vec4(n * .5 + .5, 1.);
    else if (uDbg < 2.5) gl_FragColor = vec4(vOcc, clamp(vH / 2.5, 0., 1.), rim, 1.);
    else if (uDbg < 3.5) gl_FragColor = vec4(alb, 1.);
    else gl_FragColor = vec4((uPart + 1.) / 8., white, vShade, 1.);
    return;
  }
  vec3 L = uCoef[0] + uCoef[1] * n.x + uCoef[2] * n.y + uCoef[3] * n.z + uCoef[4] * n.x * n.y + uCoef[5] * n.y * n.z
         + uCoef[6] * n.x * n.z + uCoef[7] * (n.x * n.x - n.y * n.y) + uCoef[8] * (3. * n.z * n.z - 1.) + uCoef[9] * vOcc
         + uCoef[10] * low + uCoef[11] * low2 + uCoef[12] * rim;
  if (uPart > .5 && uPart < 2.5) L += uCoef[13];
  if (uPart > 3.5) L += uCoef[14];
  if (uPart > 2.5 && uPart < 3.5) L += uCoef[15];
  L = clamp(L, vec3(.2), vec3(1.12));
  vec3 col = L * alb * (1. - clamp(vNb * .2, 0., .24)) * mix(vec3(1.), vec3(.90, .84, .795), vShade);
#ifdef HAIR
  col *= 1. + (vRnd - .5) * (.065 + .16 * dk) + (vT - .42) * .06;
  col = mix(col, vec3(1., .965, .925), vT * vT * (.09 + dk * .08));
#else
  if (uShell > 0.) col *= .975 + .045 * uShell + (h3(floor(q * vec3(1., .72, 1.) * uDensity) + 11.) - .5) * .018;
#endif
  col = mix(col, vec3(1., .95, .88), dk * rim * .26);   // 濃い毛は、後ろの白い光で輪郭が見える
  /* 遠くは、白い空気にうすく溶ける */
  col = mix(col, vec3(.962, .960, .958), smoothstep(uFogA, uFogB, length(cameraPosition - vW)) * .8);
  gl_FragColor = vec4(min(col, 1.) + (h3(vec3(gl_FragCoord.xy, 1.)) - .5) / 255., alpha);
}
`;
const fogU = { uFogA: { value: 30 }, uFogB: { value: 90 } };
const timeU = { value: 0 };
function furMaterial(U, P, shell, hair) {
  const uniforms = Object.assign({}, U, P, fogU, { uCoef: coefU, uDbg: debugU, uTime: timeU, uShell: { value: shell } });
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, defines: hair ? { HAIR: 1 } : {}, side: hair ? THREE.DoubleSide : THREE.FrontSide });
  if (shell > 0 || hair) m.alphaToCoverage = true;
  return m;
}
/* 目：つやのある黒に近いこげ茶。右上に小さな映りこみ */
const GLOSS_VERT = `varying vec3 vN, vP; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vP = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const eyeMat = new THREE.ShaderMaterial({
  vertexShader: GLOSS_VERT,
  fragmentShader: `varying vec3 vN, vP;
    void main(){ vec3 n = normalize(vN), v = normalize(-vP), r = reflect(-v, n);
      vec3 col = vec3(.140, .090, .070);
      col += .10 * smoothstep(.1, .95, dot(r, normalize(vec3(.3, .75, .55)))) * vec3(1., .96, .92);
      col += .11 * smoothstep(.0, -.85, r.y) * vec3(1., .82, .7);
      col = mix(col, vec3(.34, .215, .160), .8 * smoothstep(-.15, -.72, n.y) * smoothstep(.25, .75, length(n.xy)));
      col += .05 * smoothstep(.2, .9, dot(n, normalize(vec3(-.6, .35, .7)))) * smoothstep(.45, .9, length(n.xy)) * vec3(.7, .85, 1.);
      col += .12 * smoothstep(.955, .995, dot(r, normalize(vec3(.50, .62, .60))));
      col = mix(col, vec3(.99, .98, .97), smoothstep(.9890, .9935, dot(n, normalize(vec3(.34, .46, .82)))));
      col += .06 * smoothstep(.975, .997, dot(r, normalize(vec3(-.35, -.3, .88))));
      col += .08 * pow(1. - clamp(dot(n, v), 0., 1.), 2.);
      gl_FragColor = vec4(col, 1.);
    }` });
/* 鼻と口：やわらかいつや */
function softMaterial(c, gloss = .12) {
  return new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.LinearSRGBColorSpace) } }, vertexShader: GLOSS_VERT,
    fragmentShader: `uniform vec3 c; varying vec3 vN, vP; void main(){ vec3 n = normalize(vN);
      float l = .88 + .12 * n.y + .08 * n.z; vec3 col = c * l + ${gloss.toFixed(2)} * pow(max(dot(n, normalize(vec3(.3, .75, .6))), 0.), 12.);
      gl_FragColor = vec4(col, 1.); }` });
}

/* ================= 体の模様の地図（原画の画素の上に描く）。赤＝生成り／白の量、緑＝目のまわりのこげ茶 ================= */
function coatTexture(box, shapes) {
  const [x0, y0, w, h] = box, sc = .5, W = Math.round(w * sc), H = Math.round(h * sc);
  const out = new Uint8Array(W * H * 4);
  for (const ch of [0, 1]) {
    const acc = new Float32Array(W * H);
    for (const S of shapes.filter(s => s.ch === ch)) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.scale(sc, sc); g.translate(-x0, -y0); g.fillStyle = '#fff'; g.beginPath();
      if (S.ell) g.ellipse(...S.ell, 0, 0, Math.PI * 2);
      else {                                   // 点と点を丸くつなぐ
        const P = S.pts, n = P.length, mid = i => [(P[i][0] + P[(i + 1) % n][0]) / 2, (P[i][1] + P[(i + 1) % n][1]) / 2];
        g.moveTo(...mid(n - 1));
        for (let i = 0; i < n; i++) g.quadraticCurveTo(...P[i], ...mid(i));
      }
      g.fill();
      const d = g.getImageData(0, 0, W, H).data;
      let a = new Float32Array(W * H), b = new Float32Array(W * H);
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
const MAPBOX = [250, 230, 1540, 1540];
const MAP = coatTexture(MAPBOX, [
  /* 顔の下半分とほっぺの白 */
  { ch: 0, w: 1, blur: 40, pts: [[260, 935], [352, 808], [470, 772], [585, 776], [692, 838], [765, 802], [828, 768], [884, 772], [962, 762], [1030, 786], [1096, 838], [1152, 858], [1220, 824], [1302, 796], [1450, 792], [1580, 868], [1665, 980], [1590, 1105], [1400, 1185], [1120, 1175], [900, 1190], [620, 1160], [420, 1110], [290, 1020]] },
  /* むねからおなかの生成り */
  { ch: 0, w: .96, blur: 60, pts: [[650, 1110], [900, 1100], [1175, 1120], [1135, 1290], [1260, 1415], [1430, 1450], [1430, 1560], [1365, 1680], [1150, 1770], [800, 1775], [540, 1695], [440, 1545], [455, 1425], [590, 1395], [690, 1290]] },
  /* おでこのすじ、耳のつけ根の少し濃い毛 */
  { ch: 1, w: .85, blur: 56, pts: [[862, 300], [1052, 300], [1030, 420], [975, 505], [918, 590], [890, 505], [866, 420]] },
  { ch: 1, w: .55, blur: 90, ell: [712, 372, 105, 80] },
  { ch: 1, w: .55, blur: 90, ell: [1292, 402, 105, 85] },
]);
