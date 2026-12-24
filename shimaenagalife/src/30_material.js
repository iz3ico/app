/* ================= 材質：白い雪の世界の光。上は明るく、下は雪の青みを帯びる ================= */
const fogU = { uFogA: { value: 30 }, uFogB: { value: 90 } };
const COMMON = `
float h3(vec3 p){ p = fract(p * .3183099 + vec3(.71,.113,.419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }
uniform float uFogA, uFogB;
vec3 haze(vec3 c, vec3 wp){ return mix(c, vec3(.918,.937,.965), smoothstep(uFogA, uFogB, distance(wp, cameraPosition))); }
vec3 light(vec3 alb, vec3 n, vec3 wp){
  vec3 V = normalize(cameraPosition - wp);
  float up = n.y * .5 + .5, key = max(dot(n, normalize(vec3(.55,.72,.45))), 0.), nv = clamp(dot(n, V), 0., 1.);
  float lum = dot(alb, vec3(.3,.55,.15));
  vec3 amb = mix(vec3(.70,.735,.83), vec3(.985,.975,.975), smoothstep(.02, .80, up));
  vec3 col = alb * (amb + key * vec3(.075,.055,.030));
  col *= 1. - pow(1. - nv, 2.5) * vec3(.13,.11,.07) * lum;       // 白い輪郭が背景にとけないように
  col += (1. - lum) * pow(1. - nv, 2.) * .16 + (1. - lum) * key * .07;   // 黒い羽は、つやで形を見せる
  return col;
}
`;
const COAT = `
uniform float uPart, uJuv, uTone;
float earBand(float x, float a, float b, float s){ return smoothstep(a - s, a + s, x) * (1. - smoothstep(b - s, b + s, x)); }
vec3 coat(vec3 q, vec3 lc){
  int part = int(uPart + .5);
  float jag = (vn(q * 9.) - .5) * .16 + (vn(q * 27.) - .5) * .10;
  vec3 white = vec3(.992, .987, .978), black = vec3(.135, .115, .12), rose = vec3(.70, .545, .525);
  if (part == 0) {
    vec3 u = normalize(lc); float ax = abs(u.x);
    vec3 c = white;
    /* 下腹と脇の、うすいぶどう色 */
    c = mix(c, vec3(.945, .855, .835), smoothstep(-.25, -.75, u.y + jag) * smoothstep(.45, -.35, u.z));
    float back = smoothstep(.16, -.08, u.z + jag);
    /* 肩：ぶどう色 */
    c = mix(c, rose * uTone, back * earBand(ax + jag, .30, .84, .07) * earBand(u.y + jag, -.42, .34, .08));
    /* 背中からうなじの黒 */
    float zb = smoothstep(-.08, -.42, u.z + jag * .7);
    float wid = mix(.20, .48, smoothstep(.85, .15, u.y));
    c = mix(c, black, zb * (1. - smoothstep(wid - .06, wid + .06, ax + jag)) * earBand(u.y + jag * .6, -.30, .80, .07));
    /* こどもは、目のまわりから後ろへ茶色い帯 */
    float yl = .12 + .10 * smoothstep(.6, -.4, u.z);
    c = mix(c, vec3(.34, .25, .23), uJuv * (1. - smoothstep(.06, .15, abs(u.y - yl) + jag * .7)) * smoothstep(.22, .48, ax) * smoothstep(-.6, -.2, u.z));
    return c;
  }
  if (part == 1) {                                 // つばさ：黒に、白いふちの羽
    float t = lc.z, y = lc.y;
    vec3 c = mix(black, rose * uTone * .9, earBand(t + jag, .16, .30, .05) * smoothstep(-.2, .5, y));
    float band = smoothstep(.06, .10, t - .34 - y * .12) * (1. - smoothstep(.20, .26, t - .34 - y * .12));
    float stripes = smoothstep(.25, .65, sin((y * 2.2 + t * .9) * 6.5)) * (1. - smoothstep(-.1, .45, y));
    c = mix(c, white * .95, max(stripes * smoothstep(.28, .45, t) * (1. - smoothstep(.72, .9, t)), band * smoothstep(.35, -.2, y) * .5));
    return c;
  }
  float e = smoothstep(.50, .78, abs(lc.x) + jag * .5) * smoothstep(.16, .36, lc.z);   // 尾：外がわが白
  return mix(black, white * .94, e);
}
`;
const PL_VERT = `
uniform float uShell, uFur;
attribute vec3 lc; attribute float hug; uniform float uHug;
varying vec3 vRest, vLc, vN, vW;
void main(){
  vRest = position; vLc = lc;
  vec3 q = position + vec3(hug * uHug, 0., 0.);
  if (uShell > 0.) q += normalize(normal + vec3(0., -.45, -.2) * uShell) * uFur * uShell;
  vec4 wp = modelMatrix * vec4(q, 1.);
  vN = normalize(mat3(modelMatrix) * normal); vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const PL_FRAG = COMMON + COAT + `
uniform float uShell; uniform vec3 uE0, uE1, uBk;
varying vec3 vRest, vLc, vN, vW;
void main(){
  float alpha = 1.;
  vec3 q = uPart < .5 ? vRest : vRest * 1.7 + uPart;
  if (uShell > 0.) {
    vec3 gp = vRest * (uPart < .5 ? vec3(34., 26., 34.) : vec3(46., 46., 20.));
    vec3 cell = floor(gp), fr = fract(gp) - .5 - (vec3(h3(cell+3.1), h3(cell+7.7), h3(cell+1.3)) - .5) * .5;
    float len = .45 + .75 * h3(cell), rad = .86 * (1. - uShell / len);
    float fw = length(fwidth(gp)), aa = clamp(fw * .7, .08, .9);
    alpha = smoothstep(-aa, aa, rad - length(fr)) * (1. - smoothstep(1.2, 2.6, fw) * .6);
    if (uPart < .5) alpha *= smoothstep(.075, .105, min(distance(vRest, uE0), distance(vRest, uE1))) * smoothstep(.06, .11, distance(vRest, uBk));
    if (alpha < .04) discard;
  }
  vec3 alb = coat(q, vLc);
  alb *= 1. + (vn(vRest * 58.) - .5) * .035;
  vec3 col = light(alb, normalize(vN), vW) * (.985 + .03 * uShell);
  gl_FragColor = vec4(haze(col, vW) + (h3(vec3(gl_FragCoord.xy, 1.)) - .5) / 255., alpha);
}
`;
const HAIR_VERT = COMMON + COAT + `
attribute vec3 lc, aOff, aStr; attribute float hug; uniform float uHug;
uniform float uWidth, uLen, uSize; uniform vec3 uE0, uE1, uBk, uWind;
varying vec4 vCol;
void main(){
  float k = uLen;
  if (uPart < .5) k *= smoothstep(.085, .17, min(distance(position, uE0), distance(position, uE1))) * smoothstep(.07, .15, distance(position, uBk));
  float t = aStr.x;
  vec4 wp = modelMatrix * vec4(position + vec3(hug * uHug, 0., 0.) + aOff * k, 1.);
  wp.xyz += uWind * t * t * (.5 + aStr.z);
  vec3 n = normalize(mat3(modelMatrix) * normal);
  vec3 tanW = normalize(mat3(modelMatrix) * (aOff + normal * .03));
  vec4 mv = viewMatrix * wp;
  vec3 side = normalize(cross(mat3(viewMatrix) * tanW, mv.xyz) + vec3(1e-5));
  mv.xyz += side * aStr.y * uWidth * uSize * step(.001, k);
  gl_Position = projectionMatrix * mv;
  vec3 alb = coat(uPart < .5 ? position : position * 1.7 + uPart, lc);
  vec3 col = light(alb, n, wp.xyz);
  vec3 V = normalize(cameraPosition - wp.xyz);
  float rim = 1. - clamp(dot(n, V), 0., 1.);
  col *= .975 + .048 * t + (aStr.z - .5) * .035;
  col += (1. - col) * t * rim * rim * .16 * (.3 + .7 * alb);
  float dk = clamp((1. - dot(alb, vec3(.3, .55, .15))) * 1.6 - .5, 0., 1.);
  col += dk * t * (.03 + .09 * rim + (aStr.z - .5) * .10);
  vCol = vec4(haze(col, wp.xyz), mix(.95, .18 + .3 * aStr.z, t * t));
}
`;
const HAIR_FRAG = `varying vec4 vCol; void main(){ gl_FragColor = vCol; }`;
function plumage(U, part, shell, uHug = { value: 0 }) {
  const uniforms = Object.assign({}, U, fogU, { uHug, uPart: { value: part }, uShell: { value: shell } });
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: PL_VERT, fragmentShader: PL_FRAG });
  if (shell > 0) m.alphaToCoverage = true;
  return m;
}
function hairMaterial(U, part, uHug = { value: 0 }) {
  const m = new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, fogU, { uHug, uPart: { value: part } }), vertexShader: HAIR_VERT, fragmentShader: HAIR_FRAG, side: THREE.DoubleSide });
  m.alphaToCoverage = true;
  return m;
}
/* くちばし・足・目：つやのある小さな部品（目は黒目だけ） */
function softMaterial(c, shine = .1) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({ c: { value: new THREE.Vector3(c[0] / 255, c[1] / 255, c[2] / 255) }, s: { value: shine } }, fogU),
    vertexShader: `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: COMMON + `uniform vec3 c; uniform float s; varying vec3 vN, vW; void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
      float nv = clamp(dot(n, v), 0., 1.); vec3 col = c * (.85 + .2 * n.y) + s * pow(max(dot(n, normalize(vec3(.3, .75, .6))), 0.), 6.) + s * .5 * pow(1. - nv, 2.);
      gl_FragColor = vec4(haze(col, vW), 1.); }` });
}
