/* ================= ぷるぷるで透きとおる材質。ふくらみ・ゆれ・口腕のなびきは頂点で ================= */
const DEFORM = `
uniform float uPulse, uPh, uTuck, uWave, uFade, uSeed;
uniform vec3 uJig, uTrail, uCol, uBeat;     // uJig x:ゆれの大きさ y:位相 z:つぶれ
/* 1拍の形（40番のファイルの beatAt と同じ）。ph を遅らせると、先ほどあとから動く */
float beatAt(float ph){ float x = fract(ph / 6.2831853); return x < .2 ? smoothstep(0., .2, x) : 1. - smoothstep(.2, .52, x); }
/* かさ：すぼまると下が細くなり、上に伸びる */
vec3 bell(vec3 q){
  float low = smoothstep(.55, -.50, q.y);
  q.xz *= 1. - uPulse * .150 * low + uPulse * .030 * (1. - low);
  q.y *= 1. + uPulse * .085;
  float j = uJig.x;
  q.x *= 1. + j * .070 * sin(uJig.y - q.y * 3.4) + uJig.z * .5;
  q.z *= 1. + j * .062 * sin(uJig.y * 1.13 - q.y * 2.9 + 1.4) + uJig.z * .5;
  q.y *= 1. + j * .045 * sin(uJig.y * 1.21 + q.x * 2.6) - uJig.z;
  return q;
}
/* 口腕と触手：根もとはかさについて動き、先はあとから追いかける */
vec3 limb(vec3 q, float t, float ph){
  float pl = uBeat.y * (beatAt(uBeat.x - t * 1.5) * 1.7 - .6) + uBeat.z;      // 先ほど、時刻が遅れる
  q.xz *= 1. - pl * .14 * (1. - t * .6);
  q.y *= 1. + pl * .085 * (1. - t);
  q.y += pl * .11 * t;
  float a = uWave * t;
  q.x += sin(uPh - t * 4.6 + ph) * .150 * a;
  q.z += cos(uPh * .83 - t * 3.9 + ph * 1.7) * .115 * a;
  q += uTrail * t * t * 1.15;
  q.y += length(uTrail.xz) * t * t * .34;
  /* 休むとき：先は砂の上に、ふわっと広がる */
  float floorY = -.66 - .055 * sin(ph * 3.);
  q.y = mix(q.y, max(q.y, floorY + (q.y - floorY) * .10), uTuck);
  q.xz *= 1. + uTuck * t * .80;
  q.x += uJig.x * .05 * sin(uJig.y - t * 5. + ph) * t;
  return q;
}
`;
const JELLY_VERT = DEFORM + `
#ifdef LIMB
attribute float aT, aS, aPh; varying float vT, vS;
#endif
#ifdef FRILL
attribute float aT; varying float vT;
#endif
varying vec3 vRest, vN, vW;
void main(){
  vRest = position;
#ifdef LIMB
  vec3 q = limb(position, aT, aPh); vT = aT; vS = aS;
#else
  vec3 q = bell(position);
#endif
#ifdef FRILL
  vT = aT; q.y += sin(uPh * 1.1 + atan(position.x, position.z) * 3.) * .022 * aT;
#endif
  vec4 wp = modelMatrix * vec4(q, 1.);
  vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const JELLY_HEAD = `
varying vec3 vRest, vN, vW;
uniform float uFade, uSeed; uniform vec3 uCol;
#if defined(LIMB)
varying float vT, vS;
#elif defined(FRILL)
varying float vT;
#endif
const vec3 KEY = vec3(-.36, .66, .66);
/* 水の中の細かなきらきら */
float sparkle(vec3 p){
  vec3 c = floor(p * 34.); float h = h3(c + 5.);
  vec3 f = fract(p * 34.) - .5 - (vec3(h3(c + 1.), h3(c + 2.), h3(c + 3.)) - .5) * .6;
  return step(.965, h) * smoothstep(.30, .05, length(f)) * (.6 + .4 * sin(uTime * 1.7 + h * 90.));
}
`;
/* 中のからだ：ミルクのようなピンク。ほっぺと、つや */
const INNER_FRAG = JELLY_HEAD + `
void main(){
  if (uFade < .99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > uFade) discard;
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (!gl_FrontFacing) N = -N;
  vec3 L = normalize(KEY);
  float nv = clamp(dot(N, V), 0., 1.), wrap = clamp((dot(N, L) + .85) / 1.85, 0., 1.);
  vec3 base = uCol;
  base = mix(base * vec3(.945, .90, 1.015), base, smoothstep(-.45, .05, vRest.y));
  base = mix(base, vec3(1.0, .890, .880), smoothstep(.06, .55, vRest.y) * .62);       // 頭の上は、あたたかく明るい
  base *= 1. + (vn(vRest * 7. + uSeed) - .5) * .035;
  vec3 col = mix(base * vec3(.86, .80, .97) * uShade, min(base * 1.035, 1.) * uLight, wrap * wrap * (3. - 2. * wrap));
  /* ほっぺ */
  vec2 b = vec2(abs(vRest.x) - .585, (vRest.y + .150) * 1.35);
  col = mix(col, vec3(.99, .60, .66) * uLight, exp(-dot(b, b) * 52.) * .68 * step(.2, vRest.z));
  /* 口もとの下の、ふっくらしたくぼみ */
  float crease = .7 * exp(-pow((vRest.y + .335 - .9 * vRest.x * vRest.x) * 26., 2.)) * smoothstep(.34, .1, abs(vRest.x)) * step(0., vRest.z);
  col *= 1. - crease * .065;
  /* ふちは水の色を通して青むらさきに */
  float rim = pow(1. - nv, 2.2);
  col = mix(col, vec3(.90, .85, 1.0) * uLight, rim * .70);
  /* つや */
  vec3 R = reflect(-V, N);
  col += vec3(1.) * (pow(max(dot(R, normalize(vec3(-.42, .70, .58))), 0.), 110.) * .34 + pow(max(dot(R, L), 0.), 9.) * .05);
  col += vec3(.9, .95, 1.) * sparkle(vRest) * .26;
  col += uCol * uGlow * (.20 + .25 * nv);
  col = mix(col, fogged(col, vW), .80);
  gl_FragColor = vec4(col, 1.);
}
`;
/* 外のかさ：ガラスのように澄んで、ふちだけが白く光る */
const OUTER_FRAG = JELLY_HEAD + `
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float nv = abs(dot(N, V)), e = 1. - nv;
  vec3 R = reflect(-V, N);
  float up = smoothstep(-.1, .9, N.y);
  vec3 col = mix(vec3(.84, .885, 1.0), vec3(1.0, .915, .960), up * .75 + .20);
  col = mix(col, uCol, .10) * uLight;
  float a = .12 + pow(e, 1.55) * .66 + up * .17;
  a += smoothstep(.66, .92, e) * .24;                                        // くっきりした輪郭
  a += smoothstep(-.30, -.50, vRest.y) * .08;
  /* 映りこみ：左上の丸い光と、細い筋 */
  float s1 = smoothstep(.945, .985, dot(R, normalize(vec3(-.58, .60, .55))));
  float s2 = smoothstep(.975, .995, dot(R, normalize(vec3(.30, .84, .45))));
  float s3 = pow(max(dot(R, normalize(vec3(.75, -.05, .55))), 0.), 24.) * .35;
  float sp = s1 * .85 + s2 * .70 + s3;
  /* かさの左上と右下の、細長いつや */
  vec3 d = normalize(vec3(vRest.x, vRest.y - .05, vRest.z));
  float g1 = exp(-pow(length(vec2(dot(d, normalize(vec3(.74, -.55, .10))), (dot(d, vec3(-.53, .61, .59)) - 1.) * 5.)), 2.) * 14.);
  float g2 = exp(-(1. - dot(d, normalize(vec3(-.20, .86, .47)))) * 190.);
  float g3 = exp(-(1. - dot(d, normalize(vec3(.86, -.30, .42)))) * 120.) * .6;
  sp += g1 * .75 + g2 * .8 + g3;
  col = mix(col, vec3(1.), clamp(sp, 0., 1.));
  a += sp * .62;
  float k = sparkle(vRest * .9 + 3.); col = mix(col, vec3(1.), k); a += k * .50;
  col += uCol * uGlow * .45; a += uGlow * .06;
  col = mix(col, fogged(col, vW), .80);
  gl_FragColor = vec4(col, clamp(a, 0., 1.) * uFade);
}
`;
/* ひだ・口腕・触手：半透明のぷるぷる */
const SOFT_FRAG = JELLY_HEAD + `
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.) N = -N;
  float nv = clamp(dot(N, V), 0., 1.), e = 1. - nv;
  vec3 L = normalize(KEY), R = reflect(-V, N);
  float wrap = clamp(dot(N, L) * .5 + .5, 0., 1.);
#ifdef LIMB
  float side = smoothstep(.55, .98, abs(vS));
  vec3 col = mix(uCol, vec3(.90, .87, 1.0), smoothstep(.05, .85, vT) * .66);
  col = mix(col * vec3(.90, .86, 1.0) * uShade, min(col * 1.06, 1.) * uLight, wrap);
  col = mix(col, vec3(.97, .97, 1.0), pow(e, 2.4) * .65);
  float a = .66 + pow(e, 1.7) * .24 + side * .18 + (1. - vT) * .14 - vT * .05;
  col = mix(col, vec3(1.0, .985, 1.0), side * .42);
#else
  float ridge = .5 + .5 * sin(atan(vRest.x, vRest.z) * 34. + 1.);
  vec3 col = mix(uCol, vec3(.93, .87, 1.0), smoothstep(.35, 1.0, vT) * .45);
  col = mix(col * vec3(.90, .85, .99) * uShade, min(col * 1.05, 1.) * uLight, wrap);
  col *= .965 + ridge * .055;
  col = mix(col, vec3(.99, .97, 1.0), pow(e, 2.2) * .55 + smoothstep(.86, 1.0, vT) * .45);
  float a = .66 + pow(e, 1.6) * .25 + smoothstep(.86, 1.0, vT) * .16 - smoothstep(.45, 1.0, vT) * .06;
#endif
  float sp = pow(max(dot(R, normalize(vec3(-.42, .70, .58))), 0.), 40.) * .55 + pow(max(dot(R, normalize(vec3(.6, .2, .77))), 0.), 60.) * .30;
  col = mix(col, vec3(1.), clamp(sp, 0., 1.)); a += sp * .4;
  float k = sparkle(vRest); col = mix(col, vec3(1.), k); a += k * .4;
  col += uCol * uGlow * .50;
  col = mix(col, fogged(col, vW), .80);
  gl_FragColor = vec4(col, clamp(a, 0., .96) * uFade);
}
`;
/* 目：つやつやの黒と、大きめの映りこみ */
const eyeMat = mat(`
  varying vec3 vN, vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`, `
  varying vec3 vN, vW;
  void main(){
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW), r = reflect(-v, n);
    vec3 col = vec3(.050, .028, .055);
    col += vec3(.22, .16, .26) * smoothstep(.35, .98, 1. - dot(n, v));
    col += vec3(.26, .14, .16) * smoothstep(-.15, -.85, r.y);
    col += vec3(.92) * smoothstep(.935, .975, dot(r, normalize(vec3(-.28, .66, .70))));
    col += vec3(.45) * smoothstep(.985, .998, dot(r, normalize(vec3(.42, -.22, .88))));
    gl_FragColor = vec4(fogged(col, vW), 1.);
  }`);
/* 閉じた目 */
const lineMat = mat(`
  varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `
  varying vec3 vW; void main(){ gl_FragColor = vec4(fogged(vec3(.33, .13, .22), vW), 1.); }`);
function jellyMat(frag, uni, define, o = {}) {
  return mat(JELLY_VERT, frag, uni, { defines: define ? { [define]: 1 } : {}, side: THREE.DoubleSide, ...o });
}
const softOpts = { transparent: true, depthWrite: true };
