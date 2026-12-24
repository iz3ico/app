/* ================= 材質：白い雪の世界の光。上は明るく、下は雪の青みを帯びる ================= */
const fogU = { uFogA: { value: 30 }, uFogB: { value: 90 } };
const COMMON = `
float h3(vec3 p){ p = fract(p * .3183099 + vec3(.71,.113,.419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }
uniform float uFogA, uFogB;
vec3 haze(vec3 c, vec3 wp){ return mix(c, vec3(.984,.978,.975), smoothstep(uFogA, uFogB, distance(wp, cameraPosition))); }
vec3 light(vec3 alb, vec3 n, vec3 wp){
  vec3 V = normalize(cameraPosition - wp);
  float key = max(dot(n, normalize(vec3(.35,.78,.52))), 0.), nv = clamp(dot(n, V), 0., 1.);
  float lum = dot(alb, vec3(.3,.55,.15));
  vec3 amb = mix(vec3(.884,.842,.822), vec3(.962,.942,.928), smoothstep(-.75, .70, n.y));
  vec3 col = alb * (amb + key * vec3(.024,.020,.016));
  col *= 1. - pow(1. - nv, 3.) * vec3(.040,.052,.055) * lum;      // 白い輪郭が背景にとけすぎないように
  col += (1. - lum) * pow(1. - nv, 2.) * .15 + (1. - lum) * key * .06;   // こげ茶の羽は、つやで形を見せる
  return col;
}
`;
const COAT = `
uniform float uPart, uJuv, uTone;
float earBand(float x, float a, float b, float s){ return smoothstep(a - s, a + s, x) * (1. - smoothstep(b - s, b + s, x)); }
vec3 coat(vec3 q, vec3 lc){
  int part = int(uPart + .5);
  float jag = (vn(q * 9.) - .5) * .16 + (vn(q * 27.) - .5) * .12;
  vec3 white = vec3(.998, .991, .986), black = vec3(.385, .325, .312), gray = vec3(.66, .61, .598), rose = vec3(.885, .745, .725), peach = vec3(.990, .888, .846);
  if (part == 0) {
    vec3 u = normalize(lc); float ax = abs(u.x);
    vec3 c = white;
    /* 下腹の、ごくうすい桃色 */
    c = mix(c, vec3(.982, .945, .930), smoothstep(-.20, -.80, u.y + jag) * smoothstep(.55, -.35, u.z));
    /* 脇のほほ色と、その上の灰色の羽 */
    c = mix(c, peach, smoothstep(.55, .92, ax + jag) * earBand(u.y + jag * .6, -.04, .32, .14) * smoothstep(.70, .15, u.z));
    c = mix(c, gray, smoothstep(.56, .80, ax + jag) * earBand(u.y + jag, .26, .56, .09) * smoothstep(.46, .02, u.z + jag));
    float back = smoothstep(-.10, -.40, u.z + jag);
    /* 肩：ぶどう色 */
    c = mix(c, rose * uTone, back * earBand(ax + jag, .34, .86, .09) * earBand(u.y + jag, -.36, .40, .10));
    /* 背中からうなじのこげ茶 */
    float zb = smoothstep(-.20, -.52, u.z + jag * .3);
    float wid = mix(.17, .36, smoothstep(.85, .15, u.y));
    c = mix(c, black, zb * (1. - smoothstep(wid - .08, wid + .08, ax + jag * .35)) * earBand(u.y + jag * .3, -.28, .82, .12));
    /* こどもは、目のまわりから後ろへ茶色い帯 */
    float yl = .27 + .05 * smoothstep(.6, -.4, u.z);
    c = mix(c, vec3(.55, .43, .40), uJuv * (1. - smoothstep(.05, .16, abs(u.y - yl) + jag * .7)) * smoothstep(.34, .58, ax) * smoothstep(-.6, -.2, u.z));
    return c;
  }
  if (part == 1) {                                 // つばさ：こげ茶に白い帯、上は灰色のまだら。付け根は体にとける
    float t = lc.z, y = lc.y;
    jag *= .45;
    vec3 c = black;
    float up = smoothstep(.24, .44, y + jag);
    c = mix(c, gray * uTone, up);
    c = mix(c, white * .97, up * smoothstep(.2, .7, sin((y * 1.3 + t * 1.6) * 8.)) * .6);
    c = mix(c, white * .985, earBand(y - t * .16 + jag * .6, -.10, .20, .07) * (1. - smoothstep(.70, .88, t)));
    c = mix(white, c, smoothstep(.0, .20, t + jag));
    return c;
  }
  float low = 1. - smoothstep(-.30, -.02, lc.y + jag * .25);     // 尾：下がわが白
  low = max(low, 1. - smoothstep(.20, .34, lc.z + jag * .3));
  return mix(black * .97, white * .985, low);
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
    vec3 gp = vRest * (uPart < .5 ? vec3(52., 42., 52.) : vec3(60., 60., 28.));
    vec3 cell = floor(gp), fr = fract(gp) - .5 - (vec3(h3(cell+3.1), h3(cell+7.7), h3(cell+1.3)) - .5) * .5;
    float len = .45 + .75 * h3(cell), rad = .86 * (1. - uShell / len);
    float fw = length(fwidth(gp)), aa = clamp(fw * .7, .08, .9);
    alpha = smoothstep(-aa, aa, rad - length(fr)) * (1. - smoothstep(1.2, 2.6, fw) * .6);
    if (uPart < .5) alpha *= smoothstep(.056, .074, min(distance(vRest, uE0), distance(vRest, uE1))) * smoothstep(.045, .08, distance(vRest, uBk));
    if (alpha < .04) discard;
  }
  vec3 alb = coat(q, vLc);
  alb *= 1. + (vn(vRest * 58.) - .5) * .022;
  vec3 col = light(alb, normalize(vN), vW) * (.994 + .010 * uShell);
  gl_FragColor = vec4(haze(col, vW) + (h3(vec3(gl_FragCoord.xy, 1.)) - .5) / 255., alpha);
}
`;
const HAIR_VERT = COMMON + COAT + `
attribute vec3 lc, aOff, aStr; attribute float hug; uniform float uHug;
uniform float uWidth, uLen, uSize; uniform vec3 uE0, uE1, uBk, uWind;
varying vec4 vCol;
void main(){
  float k = uLen;
  if (uPart < .5) k *= smoothstep(.050, .115, min(distance(position, uE0), distance(position, uE1))) * smoothstep(.045, .11, distance(position, uBk));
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
  col *= .986 + .022 * t + (aStr.z - .5) * .020;
  col += (1. - col) * t * rim * rim * .22 * (.3 + .7 * alb);
  float dk = clamp((1. - dot(alb, vec3(.3, .55, .15))) * 1.6 - .5, 0., 1.);
  col += dk * t * (.008 + .07 * rim + (aStr.z - .5) * .055);
  vCol = vec4(haze(col, wp.xyz), mix(.96, .30 + .3 * aStr.z, t * t));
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
/* 目：こげ茶の丸い玉。上のほうが、ほんのりやわらかく光る */
function eyeMaterial() {
  return new THREE.ShaderMaterial({ uniforms: Object.assign({}, fogU),
    vertexShader: `varying vec3 vN, vW; void main(){ vN = normalize(normalMatrix * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: COMMON + `varying vec3 vN, vW; void main(){ vec3 n = normalize(vN);
      vec3 col = vec3(.190, .143, .130);
      col = mix(col, vec3(.120, .088, .082), smoothstep(.75, .25, n.z));
      col += vec3(.20, .19, .20) * pow(max(dot(n, normalize(vec3(-.12, .52, .85))), 0.), 14.);
      col += vec3(.09, .065, .055) * pow(max(dot(n, normalize(vec3(.1, -.6, .8))), 0.), 10.);
      gl_FragColor = vec4(haze(col, vW), 1.); }` });
}
