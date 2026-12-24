/* ================= 毛の材質：層（シェル）と一本一本の毛。ぷるぷる・床のつぶれ・仲間とのへこみ・原画の光 ================= */
/* 光の係数（原画の画素に最小二乗で当てはめた値。fit/fit_light.py） */
const LIGHT = /*LIGHT*/[[0.9875, 0.9935, 1.0133], [0.0727, 0.1094, 0.1158], [0.0742, 0.1044, 0.1088], [0.0575, 0.002, -0.0624], [0.0222, 0.0446, 0.0582], [0.0333, 0.0254, 0.0219], [0.0013, -0.0311, -0.0464], [-0.0008, 0.0016, 0.0073], [-0.0419, -0.0427, -0.0378], [-0.1234, -0.1939, -0.2438], [-0.0799, -0.0541, -0.0231], [-0.041, -0.0698, -0.0968], [-0.0085, 0.0054, 0.0207], [-0.0, -0.0001, -0.0], [-0.0, -0.0001, -0.0001], [-0.0, 0.0, 0.0]]/*END*/;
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
varying vec3 vRest, vLc, vN, vW; varying float vOcc, vH, vNb, vFur, vLen;
/* 場所ごとの毛の長さ：顔まわりは短く、ほおとおなかは長く */
float lenMap(vec3 q){
  if (uPart > 3.5) return 1.55;          // しっぽ
  if (uPart > 2.5) return .55;          // 足
  if (uPart > .5 && uPart < 2.5) return .5;   // 耳
  float face = exp(-(pow(q.x / .62, 2.) + pow((q.y - 1.40) / .34, 2.))) * smoothstep(.3, .8, q.z);
  float belly = smoothstep(1.35, .7, q.y);
  return (1. + belly * .25) * (1. - face * .55);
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
  vec3 flow = vec3(0., -1., -.35) + vec3(sd.z - .5, 0., sd.w - .5) * 1.5;
  flow -= n * dot(flow, n);
  vec3 dir = normalize(n * (.7 + .5 * sd.w) + normalize(flow + 1e-4) * (.45 + .4 * sd.z));
  float hl = len * (.6 + .85 * sd.z * sd.z) * (uPart > 3.5 ? .8 : 1.);
  vec3 sway = vec3(sin(uTime * 7. + q.x * 9. + q.y * 7.), sin(uTime * 8. + q.z * 8.) * .4, cos(uTime * 6. + q.y * 9.)) * uRuffle * .4;
  q += n * len * .25 + (dir + sway * t) * hl * t + vec3(0., -.35, 0.) * hl * t * t;
  vT = t; vRnd = sd.w; tipK = t;
  /* 目・鼻・口の上には生やさない */
  float clr = 1.;
  if (uPart < .5) {
    vec3 r0 = vRest;
    clr = step(.11, min(distance(r0, uEye0), distance(r0, uEye1))) * step(.095, distance(r0, uNose)) * step(.14, distance(r0, uMouth));
  }
  float wd = uWidth * (1. - t * .85) * clr * (uPart > .5 && uPart < 2.5 ? .8 : 1.);
#else
  if (uShell > 0.) q += normalize(n + vec3(0., -.5, -.12) * uShell) * len * uShell * (1. + uRuffle * .25 * sin(uTime * 9. + q.y * 11. + q.x * 8.));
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
uniform vec3 cTop, cWhite, cEar, cTail, cPatch, uEye0, uEye1, uNose, uMouth; uniform vec4 uPatch, uBrow; uniform float uWhiteK;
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
/* 胸もとの白の上の境目（原画の画素を体の表面へ写した高さ） */
float bibL(float a){
  if (a < .17) return mix(1.505, 1.49, a / .17);
  if (a < .35) return mix(1.49, 1.36, (a - .17) / .18);
  if (a < .68) return mix(1.36, 1.28, (a - .35) / .33);
  if (a < 1.0) return mix(1.28, 1.0, (a - .68) / .32);
  if (a < 1.6) return mix(1.0, .42, (a - 1.0) / .6);
  return mix(.42, .24, clamp((a - 1.6) / 1.0, 0., 1.));
}
float bibR(float a){
  if (a < .19) return mix(1.505, 1.47, a / .19);
  if (a < .31) return mix(1.47, 1.31, (a - .19) / .12);
  if (a < .55) return mix(1.31, 1.25, (a - .31) / .24);
  if (a < .72) return mix(1.25, 1.0, (a - .55) / .17);
  if (a < .83) return mix(1.0, .45, (a - .72) / .11);
  return mix(.45, .24, clamp((a - .83) / .8, 0., 1.));
}
/* 毛の地色：上の色と、胸もと・おなかの白をなじませる */
vec3 coat(vec3 q, out float white){
  white = 0.;
  if (uPart > 3.5) { white = 1.; return cTail; }
  if (uPart > 2.5) { white = 1.; return cWhite; }
  if (uPart > .5) return cEar;
  float th = atan(q.x / 1.142, q.z / 1.027), a = abs(th);
  float edge = th < 0. ? bibL(a) : bibR(a);
  float wob = (vn(q * 6.) - .5) * .07 + grain(q, vec3(38., 20., 38.)) * .09;
  white = (1. - smoothstep(-.11, .09, q.y + wob - edge - (uWhiteK - 1.) * .5)) ;
  vec3 top = mix(cTop, cWhite, smoothstep(1.55, .5, q.y) * .42);   // 脇腹は下ほど淡い
  vec3 c = mix(top, cWhite, white);
  if (uPatch.w > 0.) {   // ぶち：左の目まわりと、背中ふたつ。ふちは毛でぎざぎざ
    float pw = (vn(q * 5.) - .5) * .2 + grain(q, vec3(24.)) * .07;
    float d = min(min(distance(q, vec3(-.55, 1.62, .80)) - .42, distance(q, vec3(.75, 1.25, -.70)) - .62), distance(q, vec3(-.50, 1.9, -.45)) - .52);
    c = mix(c, cPatch, (1. - smoothstep(-.08, .08, d + pw)) * uPatch.w);
  }
  if (uBrow.w > 0. && q.z > .2) {   // まろまゆ：黒い子は、目の上に小さな明るい点
    vec2 b = vec2(abs(q.x) - .29, (q.y - 1.585) * 1.3);
    c = mix(c, uBrow.rgb, (1. - smoothstep(.045, .085, length(b) + grain(q, vec3(34.)) * .05)) * uBrow.w);
  }
  return c;
}
void main(){
  vec3 q = vRest;
  float alpha = 1.;
#ifdef HAIR
  alpha = (1. - smoothstep(.55, 1., vT) * .75) * .85;
#else
  if (uShell > 0.) {
    vec3 gp = (q + vec3(0., uShell * vLen * .7, 0.)) * vec3(1., .72, 1.) * uDensity;
    vec3 cell = floor(gp), fr = fract(gp) - .5 - (vec3(h3(cell+3.1), h3(cell+7.7), h3(cell+1.3)) - .5) * .5;
    float ln = .45 + .75 * h3(cell), rad = .84 * (1. - uShell / ln);
    float fw = length(fwidth(gp)), aa = clamp(fw * .7, .08, .9);
    alpha = smoothstep(-aa, aa, rad - length(fr)) * (1. - smoothstep(1.2, 2.6, fw) * .6);
    if (uPart < .5) {   // 目と鼻と口には毛をかぶせない
      float e = min(distance(q, uEye0), distance(q, uEye1));
      alpha *= smoothstep(.072, .102, e) * smoothstep(.055, .095, distance(q, uNose)) * smoothstep(.09, .15, length((q - uMouth) * vec3(1., 2.2, 1.)));
    }
    if (alpha < .04) discard;
  }
#endif
  float white;
  vec3 alb = coat(q, white);
  float lum = dot(alb, vec3(.3, .55, .15));
  float dk = clamp((.82 - lum) * 1.7, 0., 1.);   // 濃い毛の子ほど、筋と毛先の明るさを足す
  alb *= 1. + grain(q, vec3(74., 34., 74.)) * (.022 + .08 * dk) + grain(q + 3.7, vec3(160., 62., 160.)) * (.038 + .08 * dk)
       + grain(q + 9.1, vec3(28., 15., 28.)) * (.018 + .05 * dk);

  vec3 N = normalize(vN);
  vec3 n = mat3(viewMatrix) * N; n.z = max(n.z, -.05);
  vec3 V = normalize(cameraPosition - vW);
  float nv = clamp(dot(N, V), 0., 1.);
  float low = exp(-vH / .16), low2 = exp(-vH / .55), rim = (1. - nv) * (1. - nv);
  if (uDbg > .5) {
    if (uDbg < 1.5) gl_FragColor = vec4(n * .5 + .5, 1.);
    else if (uDbg < 2.5) gl_FragColor = vec4(vOcc, clamp(vH / 2.5, 0., 1.), rim, 1.);
    else { float w = uPart > .5 ? white : white + (1. - white) * smoothstep(1.55, .5, q.y) * .42; gl_FragColor = vec4(w, (uPart + 1.) / 8., 0., 1.); }
    return;
  }
  vec3 L = uCoef[0] + uCoef[1] * n.x + uCoef[2] * n.y + uCoef[3] * n.z + uCoef[4] * n.x * n.y + uCoef[5] * n.y * n.z
         + uCoef[6] * n.x * n.z + uCoef[7] * (n.x * n.x - n.y * n.y) + uCoef[8] * (3. * n.z * n.z - 1.) + uCoef[9] * vOcc
         + uCoef[10] * low + uCoef[11] * low2 + uCoef[12] * rim;
  if (uPart > .5 && uPart < 2.5) L += uCoef[13];
  if (uPart > 3.5) L += uCoef[14];
  if (uPart > 2.5 && uPart < 3.5) L += uCoef[15];
  L = clamp(L, vec3(.2), vec3(1.12));
  vec3 col = L * alb * (1. - clamp(vNb * .2, 0., .24)) * mix(vec3(1.), vec3(.935, .89, .855), vShade);
#ifdef HAIR
  col *= 1. + (vRnd - .5) * .08 + (vT - .4) * .07;
  col = mix(col, vec3(1., .96, .91), vT * vT * (.07 + dk * .1));
#else
  if (uShell > 0.) col *= .975 + .045 * uShell + (h3(floor(q * vec3(1., .72, 1.) * uDensity) + 11.) - .5) * .03;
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
      vec3 col = vec3(.150, .105, .088);
      col += .10 * smoothstep(.1, .95, dot(r, normalize(vec3(.3, .75, .55)))) * vec3(1., .96, .92);
      col += .11 * smoothstep(.0, -.85, r.y) * vec3(1., .82, .7);
      col += .42 * smoothstep(.945, .993, dot(r, normalize(vec3(.50, .62, .60))));
      col += .14 * smoothstep(.975, .997, dot(r, normalize(vec3(-.35, -.3, .88))));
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
