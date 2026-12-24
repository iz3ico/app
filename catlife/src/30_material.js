/* ================= 毛の材質：ぷるぷる・床のつぶれ・仲間とのへこみ・模様・原画の光 ================= */
const LIGHT = [[0.458,0.489,0.4015],[0.0322,0.012,-0.012],[-0.0681,-0.1619,-0.1748],[0.8476,0.7605,0.8088],[0.0309,0.0298,0.0294],[0.0316,0.1093,0.1236],[0.044,0.0792,0.0955],[-0.0378,-0.0506,-0.0435],[-0.1539,-0.15,-0.16],[0.0174,-0.0009,-0.0223],[-0.3169,-0.4045,-0.4016],[-0.2615,-0.3456,-0.3499],[0.3472,0.3006,0.3479],[0.2767,0.3613,0.3635],[0.0319,0.0383,0.0539]];   // fit/fit.py：原画の画素に合わせた光の係数
const coefU = { value: LIGHT.map(v => new THREE.Vector3(...v)) };
/* 模様は「体の中の位置」で決める。原画の境界線を 3D に直した値（fit/unproj.py） */
const COAT_GLSL = `
#ifndef HAS_PART
#define HAS_PART
uniform float uPart;
#endif
uniform float uCoat, uSide; uniform vec3 cBase, cA, cB, cPink;
float h3(vec3 p){ p = fract(p * .3183099 + vec3(.71,.113,.419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }
float cap(vec3 p, vec3 a, vec3 b, float r){   // 先が細くなる、しま 1 本
  vec3 ab = b - a; float t = clamp(dot(p - a, ab) / dot(ab, ab), 0., 1.);
  return length(p - a - ab * t) - r * (1. - .55 * abs(t * 2. - 1.) * abs(t * 2. - 1.)); }
float lin(float x, float x0, float x1, float a, float b){ return mix(a, b, clamp((x - x0) / (x1 - x0), 0., 1.)); }
float earPink(vec3 lc, float side){
  float v = (lc.y + .42) / 1.22;
  float d = max(abs(lc.x - side * .02) - .74 * (1. - v), -v - .02);
  return (1. - smoothstep(-.09, .07, d)) * smoothstep(.04, .4, lc.z);
}
vec3 coat(vec3 q, vec3 lc){
  float jag = (vn(q * 7.) - .5) * .11 + (vn(q * 23.) - .5) * .07;
  float ax = abs(q.x);
  vec3 alb = cBase;
  int c = int(uCoat + .5), part = int(uPart + .5);
  if (c == 0) {                                   // しま（原画の子・茶トラ・キジトラ）
    float yF = ax < .2 ? lin(ax, 0., .2, 1.71, 1.60) : ax < .6 ? lin(ax, .2, .6, 1.60, 1.41) : ax < 1. ? lin(ax, .6, 1., 1.41, 1.08) : lin(ax, 1., 1.25, 1.08, .80);
    float yb = mix(.62, yF, smoothstep(-.25, .5, q.z));
    if (part == 0) {
      float top = smoothstep(-.06, .06, q.y - yb + jag);
      alb = mix(alb, cA, top);
      vec3 m = vec3(ax, q.y, q.z);
      float d = min(cap(q, vec3(0., 2.10, .30), vec3(0., 1.78, .80), .055),
                    cap(m, vec3(.20, 2.07, .38), vec3(.15, 1.76, .81), .050));
      d = min(d, min(cap(m, vec3(.70, 1.55, .77), vec3(1.05, 1.43, .46), .060), cap(m, vec3(1.05, 1.43, .46), vec3(1.12, 1.44, -.15), .060)));
      d = min(d, min(cap(m, vec3(.80, 1.29, .84), vec3(1.17, 1.13, .45), .062), cap(m, vec3(1.17, 1.13, .45), vec3(1.24, 1.14, -.2), .060)));
      d = min(d, cap(m, vec3(.97, .99, .72), vec3(1.21, .85, .36), .052));
      /* 背中：背骨の 1 本と、そこから左右へ流れる横じま */
      float phi = atan(q.y - 1.0, -q.z);
      float bm = smoothstep(-.12, -.45, q.z) * smoothstep(.15, .45, phi);
      float band = smoothstep(.62, .92, cos(phi * 13. + ax * 2.2 + sin(q.x * 3.) * .3)) * (1. - smoothstep(.55, .95, ax));
      float spine = 1. - smoothstep(.05, .12, ax + jag * .4);
      float st = max(1. - smoothstep(-.022, .030, d + jag * .55), max(band, spine) * bm * smoothstep(-.05, .1, q.y - yb));
      alb = mix(alb, cB, st);
    } else if (part == 1) alb = cA;
    else if (part == 4) alb = mix(cA * vec3(.92,.905,.89), cB * vec3(.91,.89,.875), smoothstep(.1, .6, cos(lc.y * 25. + .5 + jag * 8.)) * smoothstep(.08, .2, lc.y));
  } else if (c == 1) {                            // はちわれ風の白と灰（原画のもう一匹）
    float yF = q.x < 0.
      ? (ax < .2 ? lin(ax, 0., .2, 1.99, 1.70) : ax < .6 ? lin(ax, .2, .6, 1.70, 1.47) : ax < 1. ? lin(ax, .6, 1., 1.47, 1.29) : lin(ax, 1., 1.25, 1.29, 1.02))
      : (ax < .2 ? lin(ax, 0., .2, 1.99, 1.60) : ax < .7 ? lin(ax, .2, .7, 1.60, 1.24) : ax < 1. ? lin(ax, .7, 1., 1.24, .76) : lin(ax, 1., 1.25, .76, .66));
    float yb = mix(q.x < 0. ? 1.12 : .72, yF, smoothstep(-.2, .45, q.z));
    if (part == 0) alb = mix(alb, cA, smoothstep(-.035, .035, q.y - yb + jag));
    else if (part == 1 || part == 4) alb = cA;
  } else if (c == 2) {                            // 単色（白・灰・黒）。胸元とおなかは少し明るい
    alb = mix(cBase, cA, smoothstep(.45, .95, q.z) * smoothstep(1.35, .7, q.y) * float(part == 0));
  } else {                                        // 三毛
    if (part == 4) { alb = mix(cA, cB, smoothstep(-.1, .1, sin(lc.y * 9. + jag * 14.))); }
    else if (part == 1) { alb = uSide < 0. ? cB : cA; }
    else if (part == 0) {
      float w = (vn(q * 3.3) - .5) * .28 + jag;
      float dB = min(distance(q, vec3(.78, 1.92, .42)) - .56, distance(q, vec3(.45, 1.55, -1.0)) - .72);
      float dO = min(min(distance(q, vec3(-.74, 1.86, .46)) - .60, distance(q, vec3(-.95, .98, -.62)) - .62), distance(q, vec3(1.22, .75, -.1)) - .42);
      alb = mix(alb, cB, 1. - smoothstep(-.035, .035, dO + w));
      alb = mix(alb, cA, 1. - smoothstep(-.035, .035, dB + w));
    }
  }
  if (part == 2 || part == 3) {                    // 肉球（足のうら）
    vec2 u = vec2(lc.x, lc.z);
    float d = min(length((u - vec2(0., -.12)) * vec2(1., 1.15)) - .40, min(length(u - vec2(0., .62)) - .19, min(length(u - vec2(-.44, .44)) - .18, length(u - vec2(.44, .44)) - .18)));
    alb = mix(alb, cPink * vec3(1., .94, .94), (1. - smoothstep(-.03, .05, d)) * smoothstep(-.35, -.62, lc.y));
  }
  if (part == 1) {                                // 耳の内がわの桃色（三角）
    alb *= mix(vec3(.945,.93,.92), vec3(1.), smoothstep(.45, -.3, lc.y));
    alb = mix(alb, cPink, earPink(lc + vec3(jag * .25, 0., 0.), uSide));
  }
  return alb;
}
`;
const LIGHT_GLSL = `
uniform vec3 uCoef[15]; uniform float uFogA, uFogB, uRimK;
vec3 shade(vec3 alb, vec3 N, vec3 wp, float occ, float hgt, float nbr){
  vec3 n = mat3(viewMatrix) * N; n.z = max(n.z, -.05);
  vec3 V = normalize(cameraPosition - wp);
  float nv = clamp(dot(N, V), 0., 1.);
  float h = hgt; if (uPart > 3.5) h = max(hgt, .55);      // 床に置いたしっぽが黒ずまないように
  float low = exp(-h / .16), low2 = exp(-h / .55), rim = (1. - nv) * (1. - nv);
  vec3 L = uCoef[0] + uCoef[1] * n.x + uCoef[2] * n.y + uCoef[3] * n.z + uCoef[4] * n.x * n.y + uCoef[5] * n.y * n.z
         + uCoef[6] * n.x * n.z + uCoef[7] * (n.x * n.x - n.y * n.y) + uCoef[8] * (3. * n.z * n.z - 1.) + uCoef[9] * occ
         + uCoef[10] * low + uCoef[11] * low2 + uCoef[12] * min(rim, .7);
  float onF = 1. - smoothstep(.24, .62, hgt);
  if (uPart > 1.5 && uPart < 3.5) L += uCoef[13] * onF;
  if (uPart > .5 && uPart < 1.5) L += uCoef[14];
  vec3 col = clamp(L, vec3(.12), vec3(1.)) * alb * (1. - clamp(nbr * .2, 0., .24));
  if (uPart > 1.5 && uPart < 2.5) col = mix(col, alb * vec3(.958, .915, .883), (1. - onF) * .7) * (1. - (1. - onF) * (.03 + .2 * rim));   // 上げた前足は、ふちに影をつけて体と見分ける
  /* 色の濃い子ほど、まわりの白を毛先が拾って輪郭が見える（控えめなリムライト） */
  float dk = clamp((1. - dot(alb, vec3(.3, .55, .15))) * 1.5, 0., 1.);
  float up = clamp(N.y * .5 + .6, 0., 1.);
  col += vec3(.95, .93, .92) * rim * rim * up * dk * uRimK;
  if (uPart < .5) col *= 1. + .055 * low2 * (1. - dk);
  return col;
}
vec3 haze(vec3 col, vec3 wp){ return mix(col, vec3(.996), smoothstep(uFogA, uFogB, length(cameraPosition - wp)) * .8); }
`;
const DEFORM_GLSL = `
attribute vec3 lc; attribute float occ, occArm, sAxis;
uniform mat4 uLocal; uniform vec4 uBody, uPose; uniform vec3 uJig, uWind; uniform float uSize, uRestArm, uTailR;
uniform vec3 uCenter; uniform vec4 uDentP[4], uDentS[4]; uniform vec3 uT0, uT1, uT2, uT3;
#ifndef HAS_PART
#define HAS_PART
uniform float uPart;
#endif
vec3 gT, gN1, gN2, gP;
void frameAt(float s){
  float u = 1. - s;
  gP = u*u*u*uT0 + 3.*u*u*s*uT1 + 3.*u*s*s*uT2 + s*s*s*uT3;
  gT = normalize(3.*u*u*(uT1-uT0) + 6.*u*s*(uT2-uT1) + 3.*s*s*(uT3-uT2) + vec3(1e-5));
  gN1 = normalize(cross(gT, vec3(.12, .2, 1.)));
  gN2 = cross(gN1, gT);
}
/* 部品の中の点・向き → 猫の体の座標 */
vec3 place(vec3 p){ if (uPart > 3.5) return gP + (gN1 * p.x + gN2 * p.z) * uTailR + gT * p.y * uTailR; return (uLocal * vec4(p, 1.)).xyz; }
vec3 turn(vec3 v){ if (uPart > 3.5) return gN1 * v.x + gT * v.y + gN2 * v.z; return mat3(uLocal) * v; }
/* 体の座標でのやわらかい変形 */
vec3 squish(vec3 q){
  /* 呼吸 */
  float br = uBody.x * exp(-pow((q.y - 1.) / 1.1, 2.));
  q.x *= 1. + br * .7; q.z *= 1. + br; q.y += br * .25 * q.y;
  /* ぷるぷる（全体を同じ式でゆらすので、耳や手足ははなれない） */
  float amp = uBody.y;
  q.x *= 1. + amp * .06 * sin(uBody.z - q.y * 2.4);
  q.z *= 1. + amp * .05 * sin(uBody.z * 1.13 - q.y * 2.0 + 1.4);
  q.y *= 1. + amp * .035 * sin(uBody.z * 1.21 + q.x * 1.9);
  /* のび：前を低く、おしりを高く */
  float st = uPose.x;
  if (st > .001) {
    float f = smoothstep(-.35, 1.05, q.z), r = smoothstep(.45, -1.05, q.z), hi = smoothstep(0., 1.3, q.y);
    q.z *= 1. + st * .16; q.y += st * hi * (r * .42 - f * .52); q.x *= 1. - st * .06;
  }
  /* 寝そべり：下のほうが横に広がる */
  float sp = uPose.y * exp(-q.y * q.y * 1.6); q.x *= 1. + sp * .14; q.z *= 1. + sp * .09;
  /* 遅れてついてくるおなか */
  q += uJig * (1. - smoothstep(.7, 2.4, q.y)) * smoothstep(0., .6, q.y);
  return q;
}
float gNb;
vec4 toWorld(vec3 q, vec3 n){
  vec4 wp = modelMatrix * vec4(q, 1.);
  vec3 wn = normalize(mat3(modelMatrix) * n);
  gNb = 0.;
  for (int i = 0; i < 4; i++) {
    if (uDentS[i].w <= 0.) continue;
    float near = 1. - smoothstep(.9, 1.2, distance(wp.xyz, uDentS[i].xyz) / uDentS[i].w);
    float over = dot(wp.xyz, uDentP[i].xyz) - uDentP[i].w;
    if (over > 0.) wp.xyz -= uDentP[i].xyz * over * near;
    vec3 to = uDentS[i].xyz - wp.xyz; float d = length(to);
    gNb += clamp(dot(wn, to / d), 0., 1.) * clamp(uDentS[i].w * uDentS[i].w / (d * d), 0., 1.);
  }
  /* 床：重みで平たくなり、毛が横に広がる */
  float fs = .04 * uSize;
  vec2 od = wp.xz - uCenter.xz; float ol = length(od); od /= max(ol, .001);
  if (wp.y < fs) { float pen = fs - wp.y; wp.xz += od * min(pen, .45 * uSize) * .22; wp.y = fs * exp(-pen / fs) + .003; }
  return wp;
}
`;
/* 地肌と重ね毛 */
const VERT = DEFORM_GLSL + `
uniform float uShell, uFur;
varying vec3 vRest, vLc, vN, vW; varying float vOcc, vH, vNb;
void main(){
  if (uPart > 3.5) frameAt(sAxis);
  vec3 q = place(position), n = normalize(turn(normal));
  vRest = q;
  if (uShell > 0.) q += normalize(n + vec3(0., -.6, -.12) * uShell) * uFur * uShell;
  q = squish(q);
  vec4 wp = toWorld(q, n);
  vNb = gNb; vH = max(wp.y / uSize, 0.); vOcc = occ + occArm * uRestArm; vN = normalize(mat3(modelMatrix) * n); vW = wp.xyz; vLc = lc;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const FRAG = COAT_GLSL + LIGHT_GLSL + `
uniform float uShell, uDensity; uniform vec3 uEye0, uEye1, uNose, uMouth;
varying vec3 vRest, vLc, vN, vW; varying float vOcc, vH, vNb;
/* 画素より細かい模様はちらつくので消す */
float grain(vec3 p, vec3 f){ vec3 g = p * f; return (vn(g) - .5) * (1. - smoothstep(.5, 1.4, length(fwidth(g)))); }
void main(){
  vec3 q = vRest;
  float alpha = 1.;
  bool body = uPart < .5;
  if (uShell > 0.) {
    vec3 gp = (uPart > 3.5 ? vec3(vLc.x * .2, vLc.y * 2.4, vLc.z * .2) : q) * vec3(1., .72, 1.) * uDensity;
    vec3 cell = floor(gp), fr = fract(gp) - .5 - (vec3(h3(cell+3.1), h3(cell+7.7), h3(cell+1.3)) - .5) * .5;
    float len = .45 + .75 * h3(cell), rad = .84 * (1. - uShell / len);
    float fw = length(fwidth(gp)), aa = clamp(fw * .7, .08, .9);
    alpha = smoothstep(-aa, aa, rad - length(fr)) * (1. - smoothstep(1.2, 2.6, fw) * .6);
    if (body) {   // 目と鼻と口には毛をかぶせない
      float e = min(distance(q, uEye0), distance(q, uEye1));
      alpha *= smoothstep(.078, .11, e) * smoothstep(.035, .08, distance(q, uNose)) * smoothstep(.06, .12, distance(q * vec3(.62,1.,1.), uMouth * vec3(.62,1.,1.)));
    }
    if (uPart > 1.5 && uPart < 3.5) alpha *= 1. - smoothstep(-.35, -.62, vLc.y) * .85;
    if (alpha < .04) discard;
  }
  vec3 alb = coat(q, vLc);
  alb *= 1. + grain(q, vec3(62., 30., 62.)) * .03 + grain(q + 3.7, vec3(140., 56., 140.)) * .04;
  vec3 col = shade(alb, normalize(vN), vW, vOcc, vH, vNb);
  if (uShell > 0.) col *= .99 + .02 * uShell;
  gl_FragColor = vec4(haze(col, vW) + (h3(vec3(gl_FragCoord.xy, 1.)) - .5) / 255., alpha);
}
`;
/* 一本ずつの毛。色と光は頂点で計算する */
const HAIR_VERT = COAT_GLSL + LIGHT_GLSL + DEFORM_GLSL + `
attribute vec3 aOff, aTan; attribute vec3 aStr;   // x 根もとからの割合、y 左右と太さ、z 乱数
uniform float uWidth, uLen; uniform vec3 uEye0, uEye1, uNose, uMouth;
varying vec4 vCol;
void main(){
  if (uPart > 3.5) frameAt(sAxis);
  vec3 root = place(position), n = normalize(turn(normal));
  float k = uLen;
  if (uPart < .5) {
    float e = min(distance(root, uEye0), distance(root, uEye1));
    k *= smoothstep(.085, .17, e) * smoothstep(.05, .12, distance(root, uNose)) * smoothstep(.07, .16, distance(root * vec3(.62,1.,1.), uMouth * vec3(.62,1.,1.)));
  }
  if (uPart > .5 && uPart < 1.5) k *= mix(1., .4, earPink(lc, uSide));
  if (uPart > 1.5 && uPart < 3.5) k *= mix(1., .25, smoothstep(-.35, -.62, lc.y));
  float t = aStr.x;
  vec3 off = turn(aOff) * k;
  if (uPart > 3.5) off *= uTailR;
  vec3 q = squish(root + off);
  q += uWind * t * t * (.6 + .8 * aStr.z);              // 走ると毛が遅れてなびく
  vec4 wp = toWorld(q, n);
  vec3 tanW = normalize(mat3(modelMatrix) * turn(aTan));
  vec4 mv = viewMatrix * wp;
  vec3 side = normalize(cross(mat3(viewMatrix) * tanW, mv.xyz) + vec3(1e-5));
  mv.xyz += side * aStr.y * uWidth * uSize * step(.001, k);
  gl_Position = projectionMatrix * mv;
  vec3 alb = coat(root, lc);
  alb *= .985 + .03 * h3(position * 91.);
  float hgt = max(wp.y / uSize, 0.);
  vec3 col = shade(alb, normalize(mat3(modelMatrix) * n), wp.xyz, occ + occArm * uRestArm, hgt, gNb);
  /* 毛先は光が透けて明るく、根もとは少し沈む */
  vec3 V = normalize(cameraPosition - wp.xyz);
  float rim = 1. - clamp(dot(normalize(mat3(modelMatrix) * n), V), 0., 1.);
  col *= .975 + .048 * t + (aStr.z - .5) * .032;
  col += (1. - col) * t * rim * rim * .22 * (.4 + .6 * alb);
  float dk = clamp((1. - dot(alb, vec3(.3, .55, .15))) * 1.7 - .55, 0., 1.);   // 黒い毛は、毛先の光で一本ずつ見せる
  col += dk * t * (.045 + .11 * rim + (aStr.z - .5) * .13) + dk * .05 * max(n.y, 0.) * t;
  vCol = vec4(haze(col, wp.xyz), mix(.96, .2 + .28 * aStr.z, t * t));
}
`;
const HAIR_FRAG = `varying vec4 vCol; void main(){ gl_FragColor = vCol; }`;

const fogU = { uFogA: { value: 30 }, uFogB: { value: 90 } };
function furMaterial(U, P, shell) {
  const uniforms = Object.assign({}, U, P, fogU, { uCoef: coefU, uShell: { value: shell } });
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
  if (shell > 0) m.alphaToCoverage = true;
  return m;
}
function hairMaterial(U, P) {
  const m = new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, P, fogU, { uCoef: coefU }), vertexShader: HAIR_VERT, fragmentShader: HAIR_FRAG, side: THREE.DoubleSide });
  m.alphaToCoverage = true;
  return m;
}
/* 目：つやのある黒。右上に小さな映りこみ */
const GLOSS_VERT = `varying vec3 vN, vP; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vP = mv.xyz; gl_Position = projectionMatrix * mv; }`;
function eyeMaterial(iris, ring) {
  return new THREE.ShaderMaterial({
    uniforms: { cI: { value: new THREE.Vector3(...iris) }, cR: { value: new THREE.Vector4(...ring) } }, vertexShader: GLOSS_VERT,
    fragmentShader: `uniform vec3 cI; uniform vec4 cR; varying vec3 vN, vP;
    void main(){ vec3 n = normalize(vN), v = normalize(-vP), r = reflect(-v, n);
      float nv = clamp(dot(n, v), 0., 1.);
      vec3 col = cI;
      col = mix(col, cR.rgb, cR.a * smoothstep(.80, .55, nv));
      col += .11 * smoothstep(.1, .95, dot(r, normalize(vec3(.3, .75, .55)))) * vec3(1., .97, .95);
      col += .09 * smoothstep(.0, -.85, r.y) * vec3(1., .86, .8);
      col += .55 * smoothstep(.955, .992, dot(r, normalize(vec3(.52, .58, .62))));
      col += .07 * pow(1. - nv, 2.);
      gl_FragColor = vec4(col, 1.);
    }` });
}
/* 鼻・口・ひげ・まぶた：やわらかい色 */
function softMaterial(c, shine = .1) {
  return new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Vector3(c[0] / 255, c[1] / 255, c[2] / 255) }, s: { value: shine } }, vertexShader: GLOSS_VERT,
    fragmentShader: `uniform vec3 c; uniform float s; varying vec3 vN, vP; void main(){ vec3 n = normalize(vN);
      float l = .92 + .08 * n.y + .05 * n.z; vec3 col = c * l + s * pow(max(dot(n, normalize(vec3(.3, .7, .65))), 0.), 14.);
      gl_FragColor = vec4(col, 1.); }` });
}
