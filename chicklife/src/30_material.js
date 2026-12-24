/* ================= 毛の材質：層（シェル）と一本一本の毛。ぷるぷる・床のつぶれ・仲間とのへこみ・原画の光 ================= */
/* 光の係数（原画の画素に最小二乗で当てはめた値。fit/fit_light.py） */
const LIGHT = /*LIGHT*/[[0.9998, 0.9568, 0.9204], [0.0154, 0.0331, 0.036], [-0.0001, 0.0115, 0.0175], [-0.0064, -0.0726, -0.2569], [0.0192, 0.0116, -0.0729], [0.0001, -0.0127, -0.0929], [-0.0052, -0.017, -0.0454], [0.0199, 0.0125, -0.0415], [-0.0172, 0.0191, 0.0524], [-0.0237, -0.083, -0.1696], [-0.1455, -0.0918, 0.0594], [0.0005, 0.0023, 0.0075], [0.0055, 0.0076, 0.001], [0.009, 0.0191, 0.0559], [-0.0964, -0.1264, -0.0967], [-0.0166, -0.0506, -0.0949]]/*END*/;
const coefU = { value: LIGHT.map(v => new THREE.Vector3(...v)) };
const debugU = { value: 0 };
const VERT = `
attribute vec3 lc; attribute float occ, shade; varying float vShade;
#ifdef HAIR
attribute vec4 sd; varying float vT; varying float vRnd; uniform float uWidth;
#endif
uniform mat4 uLocal; uniform vec4 uBody; uniform vec3 uJig; uniform float uShell, uFur, uSize, uPart, uTime, uRuffle;
uniform vec3 uCenter; uniform vec4 uDentP[4], uDentS[4];
uniform vec3 uEye0, uEye1, uNose, uMouth;
uniform float uPuff;
uniform vec2 uLift;
varying vec3 vRest, vLc, vN, vW; varying float vOcc, vH, vNb, vFur, vLen;
/* 場所ごとの毛の長さ：顔まわりは短く、ぽわ毛は長く */
float lenMap(vec3 q){
  if (uPart > 3.5) return 1.3;                 // おしり
  if (uPart > 2.5) return 1.45;                // あたまの ぽわ毛
  if (uPart > .5) return .9;                   // はね
  float face = exp(-(pow(q.x / .55, 2.) + pow((q.y - 1.20) / .30, 2.))) * smoothstep(.3, .8, q.z);
  return (1. + smoothstep(1.3, .6, q.y) * .15) * (1. - face * .45);
}
void main(){
  vec3 q = (uLocal * vec4(position, 1.)).xyz;
  vec3 n = normalize(mat3(uLocal) * normal);
  vRest = q;                                   // 模様と顔は、体の中の位置で決める
  float len = uFur * lenMap(q);
  vLen = len; vFur = 0.;
  float tipK = uShell;
#ifdef HAIR
  float t = sd.x;
  /* 毛の流れ：おでこから後ろ下へ。ひとところずつ向きがちがう */
  vec3 flow = vec3(0., uPart > 2.5 && uPart < 3.5 ? 1.6 : -1., -.3) + vec3(sd.z - .5, 0., sd.w - .5) * 1.3;
  flow -= n * dot(flow, n);
  vec3 dir = normalize(n * (.7 + .5 * sd.w) + normalize(flow + 1e-4) * (.45 + .4 * sd.z));
  float hl = len * (.6 + .85 * sd.z * sd.z) * (1. + uPuff * 1.2);
  vec3 sway = vec3(sin(uTime * 7. + q.x * 9. + q.y * 7.), sin(uTime * 8. + q.z * 8.) * .4, cos(uTime * 6. + q.y * 9.)) * uRuffle * .4;
  q += n * len * (.25 + uPuff) + (dir + sway * t) * hl * t + vec3(0., -.35, 0.) * hl * t * t;
  vT = t; vRnd = sd.w; tipK = t;
  /* 目・鼻・口の上には生やさない */
  float clr = 1.;
  if (uPart < .5) {
    vec3 r0 = vRest;
    clr = step(.094, min(distance(r0, uEye0), distance(r0, uEye1))) * step(.14, length((r0 - uMouth) * vec3(1., 1.5, .8)));
  }
  float wd = uWidth * (1. - t * .85) * clr * (uPart > .5 ? .85 : 1.);
#else
  if (uShell > 0.) q += normalize(n + vec3(0., uPart > 2.5 && uPart < 3.5 ? .4 : -.5, -.12) * uShell) * len * uShell * (1. + uPuff) * (1. + uRuffle * .25 * sin(uTime * 9. + q.y * 11. + q.x * 8.));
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
  float up = (uPart < .5) ? (lc.x < 0. ? uLift.x : uLift.y) * smoothstep(.45, .7, abs(lc.x)) : 0.;   // はねを上げたら、下の影も消える
  vH = max(wp.y / uSize, 0.); vShade = shade * (1. - up); vOcc = occ * (1. - up * .8); vN = wn; vW = wp.xyz; vLc = lc;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const FRAG = `
uniform vec3 uCoef[16]; uniform float uShell, uSeed, uDensity, uPart, uFogA, uFogB, uDbg, uDark;
uniform vec3 cTint, cBelly, cPatch, uEye0, uEye1, uNose, uMouth; uniform vec4 uPatch;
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
/* 色の個性：原画の子の色（光の式）に掛ける。下の方はおなかの色へ */
vec3 tintAt(vec3 q){
  vec3 c = mix(cBelly, cTint, smoothstep(.45, 1.45, q.y + (vn(q * 5.) - .5) * .18));
  if (uPatch.w > 0.) {   // うずら柄：あたまと背中のしま。ふちは毛でぎざぎざ
    float w = (vn(q * 7.) - .5) * .09 + grain(q, vec3(30.)) * .05;
    float s = min(abs(q.x) - .045, abs(abs(q.x) - .34) - .075);
    float top = smoothstep(1.50, 1.70, q.y + w) + (1. - smoothstep(-.35, .05, q.z)) * smoothstep(.7, 1.0, q.y);
    c = mix(c, cPatch, (1. - smoothstep(-.04, .05, s + w)) * clamp(top, 0., 1.) * uPatch.w);
  }
  return c;
}
void main(){
  vec3 q = vRest;
  float alpha = 1.;
#ifdef HAIR
  alpha = (1. - smoothstep(.45, 1., vT) * .8) * .8;
#else
  if (uShell > 0.) {
    vec3 gp = (q + vec3(0., uShell * vLen * .7, 0.)) * vec3(1., .72, 1.) * uDensity;
    vec3 cell = floor(gp), fr = fract(gp) - .5 - (vec3(h3(cell+3.1), h3(cell+7.7), h3(cell+1.3)) - .5) * .5;
    float ln = .45 + .75 * h3(cell), rad = .98 * (1. - uShell / ln * .9);
    float fw = length(fwidth(gp)), aa = clamp(fw * .7, .08, .9);
    alpha = smoothstep(-aa, aa, rad - length(fr)) * (1. - smoothstep(1.2, 2.6, fw) * .6);
    if (uPart < .5) {   // 目と鼻と口には毛をかぶせない
      float e = min(distance(q, uEye0), distance(q, uEye1));
      alpha *= smoothstep(.072, .100, e) * smoothstep(.09, .15, length((q - uMouth) * vec3(1., 1.5, .8)));
    }
    if (alpha < .04) discard;
  }
#endif
  vec3 alb = tintAt(q);
  float lum = dot(alb, vec3(.3, .55, .15));
  float dk = clamp((.82 - lum) * 1.7, 0., 1.);
  float tex = 1. + grain(q, vec3(80., 30., 80.)) * (.012 + .09 * dk) + grain(q + 3.7, vec3(170., 55., 170.)) * (.018 + .09 * dk)
       + grain(q + 9.1, vec3(30., 14., 30.)) * (.016 + .05 * dk);

  vec3 N = normalize(vN);
  vec3 n = mat3(viewMatrix) * N; n.z = max(n.z, -.05);
  vec3 V = normalize(cameraPosition - vW);
  float nv = clamp(dot(N, V), 0., 1.);
#ifndef HAIR
  if (uShell == 0.) alpha = smoothstep(-.02, .34, nv);   // 地の面のふちは、毛にとけこませる
#endif
  float low = exp(-vH / .16), low2 = exp(-vH / .55), rim = (1. - nv) * (1. - nv);
  float wing = step(.5, uPart) * step(uPart, 2.5), tuft = step(2.5, uPart) * step(uPart, 3.5);
  if (uDbg > .5) {
    if (uDbg < 1.5) gl_FragColor = vec4(n * .5 + .5, 1.);
    else if (uDbg < 2.5) gl_FragColor = vec4(vOcc, clamp(q.y / 2.5, 0., 1.), rim, 1.);
    else gl_FragColor = vec4(clamp(vH / 2.5, 0., 1.), (uPart + 1.) / 8., vShade, 1.);
    return;
  }
  float h = clamp(q.y, .26, 2.1) - 1.;   // おなかの底（原画に写らない所）は濃くしすぎない
  vec3 col = uCoef[0] + uCoef[1] * n.x + uCoef[2] * n.y + uCoef[3] * n.z + uCoef[4] * n.x * n.x + uCoef[5] * n.y * n.y
         + uCoef[6] * h + uCoef[7] * h * h + uCoef[8] * h * h * h + uCoef[9] * vOcc + uCoef[10] * low + uCoef[11] * rim
         + uCoef[12] * wing + uCoef[13] * tuft + uCoef[14] * low2 + uCoef[15] * vShade;
  col = clamp(col, vec3(.25), vec3(1.02)) * alb * tex * (1. - clamp(vNb * .17, 0., .2));
  col *= mix(vec3(1.), vec3(.965, .925, .875), smoothstep(.02, .75, vShade));      // はねの下の体に落ちる影
  if (wing > .5) {   // はねの下ぶちと内がわは、ほんのり濃い。外がわは明るい
    float low3 = 1. - smoothstep(.62, .95, q.y), inner = 1. - smoothstep(.92, 1.08, abs(q.x));
    col *= mix(vec3(1.), vec3(.975, .945, .90), max(low3 * .25, inner * .7)) ;
    col = mix(col, vec3(1., .955, .80) * alb, smoothstep(1.06, 1.22, abs(q.x)) * .25);
  }
#ifdef HAIR
  col *= 1. + (vRnd - .5) * .045 + (vT - .4) * .045;
  col = mix(col, vec3(1., .975, .90) * mix(vec3(1.), alb, .5), vT * vT * (.07 + dk * .1));
#else
  if (uShell > 0.) col *= .975 + .045 * uShell + (h3(floor(q * vec3(1., .72, 1.) * uDensity) + 11.) - .5) * .014;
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
  m.alphaToCoverage = true;
  return m;
}
/* 目：やわらかい黒こげ茶。白い映りこみは入れない */
const GLOSS_VERT = `varying vec3 vN, vP; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vP = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const eyeMat = new THREE.ShaderMaterial({
  vertexShader: GLOSS_VERT,
  fragmentShader: `varying vec3 vN, vP;
    void main(){ vec3 n = normalize(vN);
      vec3 col = vec3(.232, .152, .112);
      col += .055 * smoothstep(-.2, .9, n.y) - .03 * smoothstep(.55, 1., 1. - n.z);
      col += .05 * smoothstep(.1, -.9, n.y) * vec3(1., .75, .55);
      col += .085 * smoothstep(.55, 1., dot(n, normalize(vec3(.15, .55, .82)))) * vec3(.95, .85, .8);
      col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5) - .5) * .035;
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
