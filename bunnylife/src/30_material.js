/* ================= 毛の材質：ぷるぷる・床のつぶれ・仲間とのへこみ・原画の光 ================= */
const coefU = { value: LIGHT.map(v => new THREE.Vector3(...v)) };
const VERT = `
attribute vec3 lc; attribute float occ, occArm;
uniform mat4 uLocal; uniform vec4 uBody; uniform vec3 uJig; uniform float uShell, uFur, uSize, uRestArm;
uniform vec3 uCenter; uniform vec4 uDentP[4], uDentS[4];
varying vec3 vRest, vLc, vN, vW; varying float vOcc, vH, vNb, vSelf;
void main(){
  vec3 q = (uLocal * vec4(position, 1.)).xyz;
  vec3 n = normalize(mat3(uLocal) * normal);
  vRest = q;                                   // 模様と顔は、体の中の位置で決める
  vSelf = 0.;
  if (uShell > 0.) q += normalize(n + vec3(0., -.55, -.1) * uShell) * uFur * uShell;
  /* 呼吸 */
  float br = uBody.x * exp(-pow((q.y - .7) / .9, 2.));
  q.x *= 1. + br * .7; q.z *= 1. + br; q.y += br * .25 * q.y;
  /* ぷるぷる（体ぜんたいを同じ式でゆらすので、耳や手足ははなれない） */
  float amp = uBody.y;
  q.x *= 1. + amp * .06 * sin(uBody.z - q.y * 3.2);
  q.z *= 1. + amp * .05 * sin(uBody.z * 1.13 - q.y * 2.7 + 1.4);
  q.y *= 1. + amp * .035 * sin(uBody.z * 1.21 + q.x * 2.4);
  /* 遅れてついてくるおなか */
  q += uJig * (1. - smoothstep(.5, 1.9, q.y)) * smoothstep(0., .45, q.y);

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
  /* 床：重みで平たくなって、少し横にはみ出す */
  float fs = .03 * uSize;
  vec2 od = wp.xz - uCenter.xz; float ol = length(od); od /= max(ol, .001);
  if (wp.y < fs) { float pen = fs - wp.y; wp.xz += od * min(pen, .45 * uSize) * .12; wp.y = fs * exp(-pen / fs) + .002; }
  vH = max(wp.y / uSize, 0.); vOcc = occ + occArm * uRestArm; vN = wn; vW = wp.xyz; vLc = lc;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const FRAG = `
uniform vec3 uCoef[15]; uniform float uShell, uSeed, uSide, uDensity, uLiteF, uFogA, uFogB;
uniform vec3 cBase, cBase2, cPink, uEye0, uEye1, uNose, uMouth; uniform vec4 uPatch; uniform float uPart;
varying vec3 vRest, vLc, vN, vW; varying float vOcc, vH, vNb, vSelf;
float h3(vec3 p){ p = fract(p * .3183099 + vec3(.71,.113,.419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }
/* 画素より細かい模様はちらつくので消す */
float grain(vec3 p, vec3 f){ vec3 g = p * f; return (vn(g) - .5) * (1. - smoothstep(.5, 1.4, length(fwidth(g)))); }
void main(){
  vec3 q = vRest;
  float alpha = 1.;
  if (uShell > 0.) {
    vec3 gp = q * vec3(1., .72, 1.) * uDensity;
    vec3 cell = floor(gp), fr = fract(gp) - .5 - (vec3(h3(cell+3.1), h3(cell+7.7), h3(cell+1.3)) - .5) * .5;
    float len = .45 + .75 * h3(cell), rad = .82 * (1. - uShell / len);
    float fw = length(fwidth(gp)), aa = clamp(fw * .7, .08, .9);
    alpha = smoothstep(-aa, aa, rad - length(fr)) * (1. - smoothstep(1.2, 2.6, fw) * .6);
    if (uPart < .5) {   // 目と鼻には毛をかぶせない
      float e = min(distance(q, uEye0), distance(q, uEye1));
      alpha *= smoothstep(.068, .095, e) * smoothstep(.04, .085, distance(q, uNose)) * smoothstep(.035, .065, distance(q, uMouth));
    }
    if (alpha < .04) discard;
  }
  /* 毛の色（原画の白にかける色） */
  vec3 alb = cBase;
  if (uPatch.w > 0.) {   // ぶち：左の目まわり、右耳の先、背中ふたつ。ふちは毛でぎざぎざ
    float wob = (vn(q * 5.) - .5) * .22 + grain(q, vec3(30.)) * .12;
    float d = min(min(distance(q, vec3(-.62, 1.40, .78)) - .34, distance(q, vec3(.38, 2.36, 0.)) - .40),
                  min(distance(q, vec3(.55, .95, -.95)) - .66, distance(q, vec3(-.62, 1.45, -.60)) - .42));
    alb = mix(alb, cBase2, (1. - smoothstep(-.035, .035, d + wob)) * uPatch.w);
  }
  if (uPart > .5 && uPart < 1.5) {   // 耳の内がわの桃色
    vec2 m = vec2((vLc.x - uSide * .04) / .52, (vLc.y + .08) / .74);
    float pk = (1. - smoothstep(.84, 1.08, length(m) + grain(q, vec3(60.)) * .12)) * smoothstep(.02, .34, vLc.z);
    alb = mix(alb, cPink * mix(vec3(1.), cBase, .35), pk);
  }
  /* 短い毛の細い筋 */
  float dk = clamp((1. - dot(cBase, vec3(.3, .55, .15))) * 3.2, 0., 1.);   // 濃い毛の子ほど、筋と毛先の明るさを足す
  alb *= 1. + grain(q, vec3(80., 36., 80.)) * (.018 + .05 * dk) + grain(q + 3.7, vec3(170., 64., 170.)) * (.034 + .05 * dk)
       + grain(q + 9.1, vec3(34., 17., 34.)) * .06 * dk;

  vec3 N = normalize(vN);
  vec3 n = mat3(viewMatrix) * N; n.z = max(n.z, -.05);
  vec3 V = normalize(cameraPosition - vW);
  float nv = clamp(dot(N, V), 0., 1.);
  float low = exp(-vH / .16), low2 = exp(-vH / .55), rim = (1. - nv) * (1. - nv);
  vec3 L = uCoef[0] + uCoef[1] * n.x + uCoef[2] * n.y + uCoef[3] * n.z + uCoef[4] * n.x * n.y + uCoef[5] * n.y * n.z
         + uCoef[6] * n.x * n.z + uCoef[7] * (n.x * n.x - n.y * n.y) + uCoef[8] * (3. * n.z * n.z - 1.) + uCoef[9] * vOcc
         + uCoef[10] * low + uCoef[11] * low2 + uCoef[12] * rim;
  if (uPart > 1.5 && uPart < 2.5) L += uCoef[13];
  if (uPart > 2.5 && uPart < 3.5) L += uCoef[14];
  vec3 col = clamp(L, vec3(.12), vec3(1.)) * alb * (1. - clamp(vNb * .2, 0., .24));
  if (uShell > 0.) col *= .988 + .022 * uShell + (h3(floor(q * vec3(1., .72, 1.) * uDensity) + 11.) - .5) * .016;
  col = mix(col, vec3(1., .97, .93), dk * (uShell * uShell * .16 + rim * .16));   // 毛先がまわりの白を拾う
  /* 遠くは、白い空気にうすく溶ける */
  col = mix(col, vec3(.996), smoothstep(uFogA, uFogB, length(cameraPosition - vW)) * .75);
  gl_FragColor = vec4(col + (h3(vec3(gl_FragCoord.xy, 1.)) - .5) / 255., alpha);
}
`;
const fogU = { uFogA: { value: 30 }, uFogB: { value: 90 } };
function furMaterial(U, P, shell) {
  const uniforms = Object.assign({}, U, P, fogU, { uCoef: coefU, uShell: { value: shell } });
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
  if (shell > 0) m.alphaToCoverage = true;
  return m;
}
/* 目：つやのある黒。右上に小さな映りこみ */
const GLOSS_VERT = `varying vec3 vN, vP; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vP = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const eyeMat = new THREE.ShaderMaterial({
  vertexShader: GLOSS_VERT,
  fragmentShader: `varying vec3 vN, vP;
    void main(){ vec3 n = normalize(vN), v = normalize(-vP), r = reflect(-v, n);
      vec3 col = vec3(.205, .165, .155);
      col += .11 * smoothstep(.1, .95, dot(r, normalize(vec3(.3, .75, .55)))) * vec3(1., .97, .95);
      col += .10 * smoothstep(.0, -.85, r.y) * vec3(1., .86, .8);
      col += .75 * smoothstep(.965, .995, dot(r, normalize(vec3(.55, .6, .58))));
      col += .22 * smoothstep(.9, .99, dot(r, normalize(vec3(.34, .5, .8))));
      col += .07 * pow(1. - clamp(dot(n, v), 0., 1.), 2.);
      gl_FragColor = vec4(col, 1.);
    }` });
/* 鼻と口：やわらかい桃色 */
function softMaterial(c) {
  return new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.LinearSRGBColorSpace) } }, vertexShader: GLOSS_VERT,
    fragmentShader: `uniform vec3 c; varying vec3 vN, vP; void main(){ vec3 n = normalize(vN);
      float l = .9 + .1 * n.y + .06 * n.z; vec3 col = c * l + .1 * pow(max(dot(n, normalize(vec3(.3, .7, .65))), 0.), 14.);
      gl_FragColor = vec4(col, 1.); }` });
}
