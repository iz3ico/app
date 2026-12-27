/* ================= ふわふわの材質：層（シェル）＋細い毛＋水中の光。腕・ぷるぷるの動きも頂点で ================= */
const DEFORM = `
uniform float uArmAmp, uArmPh, uArmLift, uArmOut, uArmLen, uTuck, uTwist, uPulse;
uniform vec3 uJig;            // x:ゆれの大きさ y:ゆれの位相 z:横につぶれる量
/* 1拍の形（40番のファイルの beatAt と同じ）。ph を遅らせると、先ほどあとから動く */
float beatAt(float ph){ float x = fract(ph / 6.2831853); return x < .2 ? smoothstep(0., .2, x) : 1. - smoothstep(.2, .52, x); }
uniform vec3 uBeat;
attribute vec3 arm;           // x:腕ごとの重み y:腕の番号 z:腕のあたり全体の重み
vec3 deform(vec3 q){
  float w = arm.x, all = arm.z, ph = uArmPh - arm.y * .26;      // 腕は膜でつながった1枚のすそとして、ほぼそろって動く
  float r = length(q.xz); vec2 dir = q.xz / max(r, .001);
  q.xz += dir * all * (uArmLen - 1.) * .55;
  /* 泳ぐときは、かさを閉じたり開いたりする */
  float skirt = uBeat.y * (beatAt(uBeat.x - all * .45 - w * .35) * 1.7 - .6) + uBeat.z;      // すその先ほど、あとから
  q.xz *= 1. - skirt * all * .15 + uPulse * smoothstep(.1, .7, q.y) * .045;
  q.y += uPulse * (smoothstep(-.2, .6, q.y) * .06) - skirt * all * .07;
  q.y += w * (sin(ph) * uArmAmp + uArmLift) + all * sin(uArmPh - .6) * uArmAmp * .35;
  q.xz += dir * w * (cos(ph) * uArmAmp * .45 + uArmOut);
  /* まわるとき、腕の先があとから追いかける */
  float a = uTwist * (all * .8 + w * .4); float ca = cos(a), sa = sin(a);
  q.xz = mat2(ca, sa, -sa, ca) * q.xz;
  /* 休むとき：腕を体の下へしまって、平たくまるくなる */
  float low = smoothstep(.05, -.55, q.y);
  q.xz *= 1. - uTuck * low * .10 + uTuck * .07;
  q.y = mix(q.y, max(q.y, -.50 + (q.y + .50) * .25), uTuck) * (1. - uTuck * .08);
  /* ぷるぷる */
  float j = uJig.x;
  q.x *= 1. + j * .075 * sin(uJig.y - q.y * 3.4) + uJig.z * .5;
  q.z *= 1. + j * .065 * sin(uJig.y * 1.13 - q.y * 2.9 + 1.4) + uJig.z * .5;
  q.y *= 1. + j * .05 * sin(uJig.y * 1.21 + q.x * 2.6) - uJig.z;
  return q;
}
`;
const FUR_VERT = DEFORM + `
uniform float uShells, uFur, uTime2;
attribute float cream, kind;
#ifdef HAIR
attribute vec4 sd; uniform float uWidth; varying float vRnd;
#endif
varying vec3 vRest, vN, vW; varying vec2 vArm; varying float vCream, vT, vKind;
void main(){
  vArm = arm.xz;
  vec3 q = deform(position);
  vec3 n = normalize(normal);
  float len = uFur * (1. - .5 * cream) * (kind > .5 ? 0. : 1.);
  vRest = position; vCream = cream; vKind = kind;
#ifdef HAIR
  float t = sd.x;
  vec3 flow = vec3(0., -1., -.25) + vec3(sd.z - .5, sd.w - .5, fract(sd.z * 7.) - .5) * 2.2;
  flow -= n * dot(flow, n);
  vec3 dir = normalize(n * (.85 + .3 * sd.w) + normalize(flow + 1e-4) * (.3 + .5 * sd.z));
  float hl = len * (.75 + .9 * sd.z * sd.z);
  vec3 sway = vec3(sin(uTime2 * 1.7 + q.y * 6.), 0., cos(uTime2 * 1.3 + q.x * 6.)) * .18;
  q += n * len * .35 + (dir + sway * t) * hl * t;
  vT = t; vRnd = sd.w;
#else
  vT = float(gl_InstanceID) / max(uShells, 1.);
  q += n * len * vT;
#endif
  vec4 wp = modelMatrix * vec4(q, 1.);
  vN = normalize(mat3(modelMatrix) * n);
#ifdef HAIR
  vec3 along = normalize(mat3(modelMatrix) * dir);
  vec3 side = normalize(cross(along, normalize(cameraPosition - wp.xyz)) + 1e-5);
  wp.xyz += side * sd.y * uWidth * (1. - t * .8);
#endif
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const FUR_FRAG = `
uniform vec3 uCol, uCreamCol; uniform float uShells, uSeed, uHair, uFade;
const vec3 EYE0 = vec3(EYEX, .085, EYEZ);
varying vec3 vRest, vN, vW; varying vec2 vArm; varying float vCream, vT, vKind;
#ifdef HAIR
varying float vRnd;
#endif
void main(){
  float alpha = 1.;
  /* 目のまわりには毛をかぶせない */
  if (vT > 0. && distance(vec3(abs(vRest.x), vRest.yz), EYE0) < .122 && uSeed >= 0.) { if (uHair < .5) discard; }
#ifdef HAIR
  alpha = (1. - smoothstep(.35, 1., vT) * .8) * .8;
#else
  if (vT > 0.) {
    vec3 gp = (vRest + vec3(0., vT * .03, 0.)) * 46.;
    vec3 cell = floor(gp), fr = fract(gp) - .5 - (vec3(h3(cell + 3.1), h3(cell + 7.7), h3(cell + 1.3)) - .5) * .55;
    float ln = .55 + .65 * h3(cell), rad = .92 * (1. - vT / ln * .92);
    float fw = length(fwidth(gp)), aa = clamp(fw * .75, .07, .9);
    alpha = smoothstep(-aa, aa, rad - length(fr));
    alpha = mix(alpha, (1. - vT) * .55, smoothstep(.9, 2.2, fw));   // 画素より細かい毛は、うすい綿に
    if (alpha < .06) discard;
  }
#endif
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  vec3 alb = mix(uCol, uCreamCol, vCream);
  float big = vn(vRest * 5. + uSeed), fine = vn(vRest * 27. + uSeed), tiny = vn(vRest * 70.);
  alb *= 1. + (big - .5) * .07 + (fine - .5) * .07 + (tiny - .5) * .055;       // 肌の細かな凹凸
  /* 腕と腕のあいだは、少し影になる */
  float gap = smoothstep(.12, .62, vArm.y) * (1. - smoothstep(.10, .62, vArm.x / max(vArm.y, .001)));
  alb *= mix(vec3(1.), vec3(.83, .68, .79), gap);
  alb *= 1. - .07 * smoothstep(.16, .0, abs(vRest.y + .36)) * smoothstep(.05, .5, vArm.y);      // 腕のつけ根のくぼみ
  if (vKind > .5) alb = mix(vec3(1., .91, .90), alb * .86, step(1.5, vKind));
  vec3 L = normalize(vec3(-.18, .82, .55));
  float nl = dot(N, L), wrap = clamp((nl + .75) / 1.75, 0., 1.);
  vec3 shadow = alb * vec3(.80, .66, .86) * uShade, lit = min(alb * 1.02 + .012, 1.) * uLight;
  vec3 col = mix(shadow, lit, wrap * wrap * (3. - 2. * wrap));
  /* 砂からの照り返しと、水の青い回りこみ */
  col += vec3(.035, .025, .040) * max(-N.y, 0.) * alb * uLight;
  col = mix(col, col * vec3(.84, .90, 1.10) + uWMid * .05, smoothstep(.3, -.6, dot(N, V) - .3) * .35);
  float nv = clamp(dot(N, V), 0., 1.);
  float rim = pow(1. - nv, 2.4);
  /* 縁の光（控えめ）と、光がすける色 */
  col += mix(vec3(1., .80, .88), uWTop, .3) * rim * (.08 + .22 * max(N.y, 0.)) * uLight;
  col += alb * vec3(1.1, .75, .78) * pow(clamp(dot(-V, normalize(SUNDIR)), 0., 1.), 2.) * (.15 + rim * .35);
  col += vec3(.95, .98, 1.) * caustic(vW) * .09 * max(N.y, 0.);
#ifdef HAIR
  col *= 1.0 + (vRnd - .5) * .09 + vT * .10;
#else
  col *= .945 + .11 * vT + (h3(floor(vRest * 46.) + 11.) - .5) * .05 * step(.001, vT);
#endif
  col = mix(col, fogged(col, vW), .55);       // 生きものは、背景より少しはっきり
  /* 追いかけている子の手前に来た子は、点々で透かす */
  if (uFade < .99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > uFade) discard;
  gl_FragColor = vec4(col, alpha);
}
`;
function furMaterial(uni, hair) {
  const defs = { EYEX: '.352', EYEZ: G.eyes[1].p.z.toFixed(3) }; if (hair) defs.HAIR = 1;
  const m = mat(FUR_VERT, FUR_FRAG, uni, { defines: defs, side: hair ? THREE.DoubleSide : THREE.FrontSide });
  m.alphaToCoverage = true;
  return m;
}
/* 目：つやのある黒。小さな映りこみ（原画の光沢） */
const eyeMat = mat(`
  varying vec3 vN, vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`, `
  varying vec3 vN, vW;
  void main(){
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW), r = reflect(-v, n);
    vec3 col = vec3(.115, .060, .072);
    col += vec3(.16, .20, .30) * smoothstep(.05, .95, r.y);
    col += vec3(.20, .10, .11) * smoothstep(-.1, -.9, r.y);
    col += vec3(.62) * smoothstep(.965, .994, dot(r, normalize(vec3(-.30, .66, .68))));
    col += vec3(.16) * smoothstep(.985, .999, dot(r, normalize(vec3(.38, -.28, .86))));
    gl_FragColor = vec4(fogged(col, vW), 1.);
  }`);
/* 閉じた目と寝ているときの口 */
const lineMat = mat(`
  varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `
  varying vec3 vW; void main(){ gl_FragColor = vec4(fogged(vec3(.34, .13, .19), vW), 1.); }`);
