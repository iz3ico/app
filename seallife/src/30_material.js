/* ================= 毛と肌の材質：変形・床のつぶれ・仲間とのへこみ・原画の光 ================= */
const G = {
  uCamYaw: { value: 0 },                                   // 灯りはカメラと一緒にまわる（どの角度でも原画の当たり方）
  uCoef: { value: LIGHT.map(v => new THREE.Vector3(...v)) },
};
const SEAL_VERT = `
attribute vec3 rest, limbW; attribute float occ, headW, furL;
uniform vec3 uHead; uniform vec4 uBody; uniform vec3 uJig; uniform float uShell, uFur, uSize;
uniform vec3 uFlipR, uFlipL, uTailRot, uPivR, uPivL, uPivT;
uniform vec3 uCenter; uniform vec4 uDentP[4], uDentS[4];
varying vec3 vRest, vN, vW; varying float vOcc, vH, vNb;
vec3 sdRot(vec3 v, vec3 a){
  float c=cos(a.z), s=sin(a.z); v.xy=mat2(c,s,-s,c)*v.xy;
  c=cos(a.x); s=sin(a.x); v.yz=mat2(c,s,-s,c)*v.yz;
  c=cos(a.y); s=sin(a.y); v.zx=mat2(c,s,-s,c)*v.zx;
  return v;
}
void main(){
  vec3 q = position, n = normal;
  if (uShell > 0.) q += normalize(normal + vec3(0., -.25, -.6) * uShell) * uFur * uShell * furL;
  float tw = (1. - headW) * (1. - max(limbW.x, limbW.y));
  /* 前ひれ・尾 */
  q = uPivR + sdRot(q - uPivR, uFlipR * limbW.x); n = sdRot(n, uFlipR * limbW.x);
  q = uPivL + sdRot(q - uPivL, uFlipL * limbW.y); n = sdRot(n, uFlipL * limbW.y);
  q = uPivT + sdRot(q - uPivT, uTailRot * limbW.z); n = sdRot(n, uTailRot * limbW.z);
  /* 呼吸 */
  float br = uBody.x * tw * exp(-pow((q.z + .15) / .85, 2.));
  q.x += q.x * br * .6; q.y += (q.y - .55) * br;
  /* ぷるぷる */
  float amp = uBody.y * tw;
  q.x *= 1. + amp * .09 * sin(uBody.z - q.z * 3.6 - q.y * 2.);
  q.y *= 1. + amp * .06 * sin(uBody.z * 1.17 - q.z * 4.4 + 1.7);
  /* 遅れてついてくるお肉 */
  q += uJig * tw * (.35 + .65 * smoothstep(1.2, .2, q.y)) * smoothstep(-1.5, -.2, q.z);
  /* 腰の持ち上げ */
  q.y += uBody.w * tw * exp(-pow((q.z + .2) / .55, 2.)) * smoothstep(.1, .8, q.y);
  vec3 piv = vec3(${NECK.x.toFixed(3)}, ${NECK.y.toFixed(3)}, ${NECK.z.toFixed(3)});
  q = piv + sdRot(q - piv, uHead * headW); n = sdRot(n, uHead * headW);

  vec4 wp = modelMatrix * vec4(q, 1.);
  vec3 wn = normalize(mat3(modelMatrix) * n);
  /* 仲間とふれている所は、間の面でむにゅっと平たくなり、少し陰る */
  vNb = 0.;
  for (int i = 0; i < 4; i++) {
    if (uDentS[i].w <= 0.) continue;
    float near = 1. - smoothstep(.86, 1.12, distance(wp.xyz, uDentS[i].xyz) / uDentS[i].w);
    float over = dot(wp.xyz, uDentP[i].xyz) - uDentP[i].w;
    if (over > 0.) wp.xyz -= uDentP[i].xyz * over * near;
    vec3 to = uDentS[i].xyz - wp.xyz; float d = length(to);
    vNb += clamp(dot(wn, to / d), 0., 1.) * clamp(uDentS[i].w * uDentS[i].w / (d * d), 0., 1.);
  }
  /* 床：重みで平たくなって、少し横にはみ出す */
  float fs = .07 * uSize;
  vec2 od = wp.xz - uCenter.xz; float ol = length(od); od /= max(ol, .001);
  if (wp.y < fs) { float pen = fs - wp.y; wp.xz += od * min(pen, .45 * uSize) * .1; wp.y = fs * exp(-pen / fs) + .003; }
  vH = wp.y / uSize; vRest = rest; vOcc = occ; vN = wn; vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const SEAL_FRAG = `
uniform vec3 uCoef[13]; uniform float uCamYaw, uShell, uSeed, uMottle, uSpots;
uniform vec3 cBack, cBelly, cSpot, cMuzzle; uniform vec3 uFaceK;   // 目の x・y、口もとの太さ
varying vec3 vRest, vN, vW; varying float vOcc, vH, vNb;
float h3(vec3 p){ p = fract(p * .3183099 + vec3(.71,.113,.419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }
/* 画面の画素より細かい模様は、ちらつくので消す */
float grain(vec3 p, float f){ vec3 g = p * f; return (vn(g) - .5) * (1. - smoothstep(.45, 1.3, length(fwidth(g)))); }
void main(){
  vec3 q = vRest;
  float alpha = 1.;
  if (uShell > 0.) {
    vec3 gp = q * ${LITE ? '62.' : '96.'};
    vec3 cell = floor(gp), fr = fract(gp) - .5 - (vec3(h3(cell+3.1), h3(cell+7.7), h3(cell+1.3)) - .5) * .5;
    float len = .4 + .8 * h3(cell), rad = .8 * (1. - uShell / len);
    float fw = length(fwidth(gp)), aa = clamp(fw * .7, .08, .9);
    alpha = smoothstep(-aa, aa, rad - length(fr)) * (1. - smoothstep(1.2, 2.6, fw) * .55);
    if (alpha < .04) discard;
  }
  /* 毛の色：背はわずかに濃く、腹は明るい */
  float back = smoothstep(.55, 1.2, q.y + (vn(q * 3.1 + uSeed) - .5) * .4 - q.z * .25);
  vec3 alb = mix(cBelly, cBack, back);
  float sp = smoothstep(.56, .8, vn(q * 8. + uSeed * 3.) * .7 + vn(q * 17. + uSeed) * .34) * smoothstep(.7, 1.05, q.y - q.z * .15) * (1. - smoothstep(.35, .75, q.z));
  alb = mix(alb, cSpot, sp * uSpots);
  /* 口もとの灰色 */
  if (q.z > .6) {
    vec2 m = vec2(abs(q.x) - ${(FACE.muz[0] - .016).toFixed(4)}, q.y - ${(FACE.muz[1] + .002).toFixed(4)}) / (vec2(.112, .071) * uFaceK.z);
    float mz = 1. - smoothstep(.68, 1.14, length(m) + grain(q, 90.) * .055);
    alb *= mix(vec3(1.), cMuzzle * mix(.84, 1.16, smoothstep(-.9, .75, m.y)), mz);
    /* ふっくら：内側の上にうすい明るみ、下のふちに影、まん中に溝 */
    vec2 hl = m - vec2(-.2, .34); alb *= 1. + .09 * exp(-dot(hl, hl) * 5.);
    float rim = (length(m - vec2(0., -.12)) - .98) / .2; alb *= 1. - .085 * exp(-rim * rim) * smoothstep(.0, -.6, m.y);
    float run = smoothstep(0.6074, 0.6294, q.y) * (1. - smoothstep(0.6529, 0.6829, q.y)) * smoothstep(.72, .84, q.z);
    float gx = q.x / .011, gw = q.x / .034; alb *= 1. - run * (.44 * exp(-gx * gx) + .17 * exp(-gw * gw));
    float ey = length(vec2((abs(q.x) - uFaceK.x) * .9, q.y - uFaceK.y));
    alb *= 1. - .08 * (1. - smoothstep(.045, .11, ey)) - .3 * (1. - smoothstep(.048, .066, ey));
  }
  /* 短い毛のざらっとした粒 */
  alb *= 1. + grain(q, 62.) * .048 + grain(q + 3.7, 150.) * .062 + (vn(q * 13.) - .5) * .022;

  /* 原画の画素から求めた光 */
  vec3 N = normalize(vN);
  float c = cos(uCamYaw), s = sin(uCamYaw);
  vec3 n = vec3(c * N.x - s * N.z, N.y, max(s * N.x + c * N.z, -.05));
  float h = max(vH, 0.), low = exp(-h / .16), low2 = exp(-h / .55);
  vec3 L = uCoef[0] + uCoef[1] * n.x + uCoef[2] * n.y + uCoef[3] * n.z + uCoef[4] * n.x * n.y + uCoef[5] * n.y * n.z
         + uCoef[6] * n.x * n.z + uCoef[7] * (n.x * n.x - n.y * n.y) + uCoef[8] * (3. * n.z * n.z - 1.) + uCoef[9] * vOcc + uCoef[10] * low + uCoef[11] * low2;
  /* 背中の灰色のもや */
  vec3 md = (q - vec3(${MOTTLE.map(v => v.toFixed(4))})) / vec3(.46, .34, .6);
  float mot = exp(-dot(md, md)) * uMottle * clamp(1.45 + grain(q, 9.) * .8 + grain(q + 1.3, 27.) * .9 + grain(q + 8., 60.) * .8, 0., 2.4);
  L += uCoef[12] * mot;
  L = clamp(L, vec3(.1), vec3(1.));
  vec3 col = L * alb * (1. - clamp(vNb * .3, 0., .35));
  vec3 V = normalize(cameraPosition - vW);
  col += alb * pow(1. - clamp(dot(N, V), 0., 1.), 3.) * .05 * (1. - low);
  if (uShell > 0.) col *= .99 + .02 * uShell + (h3(floor(q * 96.) + 11.) - .5) * .03;
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (h3(vec3(gl_FragCoord.xy, 1.)) - .5) / 255.;
}
`;
function sealMaterial(U, shell) {
  const uniforms = Object.assign({}, U, G, { uShell: { value: shell } });
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: SEAL_VERT, fragmentShader: SEAL_FRAG });
  if (shell > 0) m.alphaToCoverage = true;
  return m;
}

/* 目・鼻：つやのある黒。上の左に、やわらかい映りこみ */
const GLOSS_VERT = `varying vec3 vN, vP; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vP = mv.xyz; gl_Position = projectionMatrix * mv; }`;
function glossMaterial(base, soft, sharp) {
  return new THREE.ShaderMaterial({
    uniforms: { cBase: { value: new THREE.Color(base) }, uSoft: { value: soft }, uSharp: { value: sharp } }, vertexShader: GLOSS_VERT,
    fragmentShader: `uniform vec3 cBase; uniform float uSoft, uSharp; varying vec3 vN, vP;
      void main(){ vec3 n = normalize(vN), v = normalize(-vP), r = reflect(-v, n);
        vec3 col = cBase;
        col += uSoft * smoothstep(.05, .95, dot(r, normalize(vec3(-.35, .8, .45)))) * vec3(.95, .98, 1.);
        col += uSoft * .45 * smoothstep(.1, -.8, r.y) * vec3(1., .94, .88);
        col += uSharp * smoothstep(.975, .997, dot(r, normalize(vec3(-.7, .66, .5)))) * vec3(1.);
        col += uSoft * .5 * smoothstep(.86, .99, dot(r, normalize(vec3(-.5, .6, .62)))) * vec3(.9, .94, 1.);
        col += .045 * pow(1. - clamp(dot(n, v), 0., 1.), 2.5);
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }` });
}
