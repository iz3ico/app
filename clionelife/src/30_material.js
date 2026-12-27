/* ================= クリオネの材質：すける体・中でともる赤いおなか・霜のような毛羽・うすい羽 ================= */
const DEFORM = `
uniform float uPulse, uTail, uTailPh, uSquash;
uniform vec3 uJig;            // x:ゆれの大きさ y:ゆれの位相 z:未使用
vec3 deform(vec3 q){
  float low = max(-q.y - .25, 0.);
  q.x += low * low * (uTail * sin(uTailPh - low * 1.7) + .06);      // しっぽが、あとからゆれる
  q.z += low * low * uTail * .5 * cos(uTailPh * .8 - low);
  float belly = exp(-pow((q.y + .3) * 2.1, 2.));
  q.xz *= 1. + uPulse * belly * .07;
  float j = uJig.x;
  q.x *= 1. + j * .08 * sin(uJig.y - q.y * 3.4) + uSquash * .5;
  q.z *= 1. + j * .07 * sin(uJig.y * 1.13 - q.y * 2.9 + 1.4) + uSquash * .5;
  q.y *= 1. + j * .045 * sin(uJig.y * 1.21 + q.x * 2.6) - uSquash + uPulse * .025;
  return q;
}
`;
const BODY_VERT = DEFORM + `
uniform float uPuff;
varying vec3 vRest, vO, vN, vW, vNo;
void main(){
  vec3 q = deform(position) + normalize(normal) * uPuff;
  vRest = position; vO = q; vNo = normalize(normal);
  vec4 wp = modelMatrix * vec4(q, 1.); vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const BODY_COMMON = `
uniform vec3 uHead, uBodyCol, uTailCol, uCore, uCoreTop; uniform vec3 uCamL; uniform float uSeed, uGlow, uFade, uPuff, uMsaaK;
varying vec3 vRest, vO, vN, vW, vNo;
/* 視線が、体の中の光る玉のどれだけ近くを通るか（どの向きから見ても中に見える） */
float through(vec3 c, vec3 r){
  vec3 o = (uCamL - c) / r, d = normalize(vO - uCamL) / r;
  float t = -dot(o, d) / dot(d, d);
  return length(o + d * t);
}
`;
const BODY_FRAG = BODY_COMMON + `
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float nv = clamp(dot(N, V), 0., 1.), fr = pow(1. - nv, 1.7);
  float head = smoothstep(-.02, .30, vRest.y), tail = smoothstep(-.45, -1.15, vRest.y);
  vec3 base = mix(mix(uBodyCol, uTailCol, tail), uHead, head);
  float grain = vn(vRest * 46. + uSeed), fine = vn(vRest * 95.), big = vn(vRest * 5. + uSeed);
  base *= 1. + (grain - .5) * .075 + (fine - .5) * .055 + (big - .5) * .05;
  vec3 L = normalize(vec3(-.20, .80, .50));
  float wrap = clamp((dot(N, L) + .7) / 1.7, 0., 1.);
  vec3 col = base * mix(vec3(.80, .83, .99) * uShade, vec3(1.05, 1.02, 1.03) * uLight, wrap * wrap * (3. - 2. * wrap));
  /* 下は、まわりの水の青がすける */
  col = mix(col, col * .55 + uWMid * .55, smoothstep(.25, -.85, N.y) * .42 * (1. - head * .7) + tail * .10);
  /* ひたいの、ほんのり桃色 */
  float blush = smoothstep(1.25, .15, through(vec3(0., .72, .06), vec3(.42, .34, .36)));
  col = mix(col, uCoreTop * vec3(1.02, .98, 1.08), blush * .25);
  /* 体の中の、赤くともるおなか */
  float m = through(vec3(.0, -.28, .02), vec3(.47, .57, .43));
  float core = smoothstep(1.40, .20, m) * (1. - smoothstep(.06, .40, vRest.y) * .9);
  vec3 cc = mix(uCore, uCoreTop, smoothstep(-.50, -.04, vRest.y + (vn(vRest * 3.5 + uSeed) - .5) * .25));
  cc *= 1. + (vn(vRest * 9. + uSeed) - .5) * .10 + (grain - .5) * .08;
  col = mix(col, cc * (1.0 + uGlow * .22), clamp(core * (.94 + uGlow * .2), 0., 1.));
  col += uCore * smoothstep(2.1, .4, m) * uGlow * .22;
  /* 霜のような、きらきらした縁 */
  vec3 edge = mix(vec3(.90, .93, 1.0), vec3(1.), head) * uLight;
  col = mix(col, edge, clamp(fr * 1.05, 0., 1.) * (.62 + .3 * grain));
  col += vec3(1., .98, .95) * step(.93, h3(floor(vRest * 70.) + uSeed)) * (.05 + fr * .22);
  col += vec3(.95, .98, 1.) * pow(max(N.y, 0.), 3.) * .10 * uLight;
  col += vec3(.95, .98, 1.) * caustic(vW) * .08 * max(N.y, 0.);
  float a = mix(mix(.74, .60, tail), .97, head);
  a = max(a, core * .97);
  a = mix(a, .93, fr * .8);
  col = mix(col, fogged(col, vW), .6);
  gl_FragColor = vec4(col, a * uFade);
}
`;
/* 毛羽：ひとまわり大きく描いて、縁にだけ細かな点を残す */
const FUZZ_FRAG = BODY_COMMON + `
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float nv = abs(dot(N, V));
  float speck = smoothstep(.30, .85, vn(vRest * 75. + uSeed + uPuff * 90.));
  float a = smoothstep(.62, .16, nv) * smoothstep(.0, .14, nv) * speck * .78;
  if (a < .02) discard;
  vec3 col = mix(vec3(.90, .93, 1.), vec3(1., .97, .99), smoothstep(-.02, .3, vRest.y)) * uLight;
  gl_FragColor = vec4(mix(col, fogged(col, vW), .6), a * uFade);
}
`;
/* 羽：はばたくと、先があとから追いかける */
const WING_VERT = `
uniform float uFlap, uFlapPh, uAmp, uSide, uSweep, uSquash, uPull; uniform vec3 uRoot;
attribute vec2 ws;
varying vec3 vN, vW, vRest, vBody; varying vec2 vS;
void main(){
  float s = ws.x;
  float fp = uFlapPh + .138 * sin(uFlapPh);                 // 振り下ろしが1回の54%
  float sw = sin(fp - s * .75);
  float a = uFlap + uAmp * (sw * (.35 + .55 * s) + sw * abs(sw) * s * s * .32);      // 折り返しで先がしなり、途中はまっすぐ
  float b = uSweep + uAmp * .55 * cos(fp - s * .75) * s;
  float ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
  vec3 q = position, n = normal;
  q.xy = mat2(ca, sa, -sa, ca) * q.xy; n.xy = mat2(ca, sa, -sa, ca) * n.xy;
  q.xz = mat2(cb, -sb, sb, cb) * q.xz; n.xz = mat2(cb, -sb, sb, cb) * n.xz;
  q.x *= uSide; n.x *= uSide;
  q += vec3(uRoot.x * uSide, uRoot.y - uSquash * .2, uRoot.z);
  vRest = position; vS = ws; vBody = q;
  vec4 wp = modelMatrix * vec4(q, 1.); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * n);
  wp.xyz += normalize(cameraPosition - wp.xyz) * uPull * length(modelMatrix[1].xyz);     // にじみの重ね塗りは、少し手前に出す
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const WING_FRAG = `
uniform vec3 uWingCol, uCoreTop; uniform float uSeed, uFade, uOver;
varying vec3 vN, vW, vRest, vBody; varying vec2 vS;
float ell(vec3 p, vec3 c, vec3 r){ vec3 q = (p - c) / r; float k = length(q); return k * (k - 1.) / max(length(q / r), 1e-4); }
void main(){
  float d = min(ell(vBody, vec3(0., .60, .02), vec3(.625, .515, .535)), ell(vBody, vec3(0., -.24, 0.), vec3(.605, .62, .485)));   // 体の表面までの距離
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float nv = abs(dot(N, V)), fr = pow(1. - nv, 2.);
  float grain = vn(vRest * 52. + uSeed), fine = vn(vRest * 115. + uSeed);
  float fiber = smoothstep(.62, .92, vn(vec3(vRest.x * 22. + vRest.y * 9., vRest.y * 64. - vRest.x * 20., uSeed)));
  float edge = smoothstep(.34, .98, vS.y + (grain - .5) * .12);
  float warm = smoothstep(.36, -.02, d);                                   // 付け根は、体の桃色がにじむ
  vec3 col = uWingCol * (.97 + (grain - .5) * .05 + (fine - .5) * .05);
  col = mix(col, vec3(.95, .975, 1.), clamp(edge * .85 + fr * .35 + fiber * .22 + .24, 0., 1.));
  col = mix(col, mix(uCoreTop, vec3(1.), .42), warm * .72);
  col += vec3(1.) * step(.962, h3(floor(vRest * 78.) + uSeed)) * .09;
  col *= mix(vec3(.93, .95, 1.0) * uShade, vec3(1.06) * uLight, smoothstep(-.5, .8, abs(N.z) * .6 + N.y * .5));
  float a = .70 + edge * .24 + fr * .12 + fiber * .05 + warm * .14;
  a *= 1. - smoothstep(.86, 1., vS.y) * smoothstep(.38, .75, fine) * .62;    // ふちは、細かい毛のようにほどける
  a *= smoothstep(-.085, .035, d);                                            // 体の中の部分は見せず、表面から生えて見せる
  if (uOver > 0.) {                                                          // 境目の線を消す、やわらかい桃色
    col = mix(mix(uCoreTop, vec3(1.), .62), col, smoothstep(.0, .22, d));
    a = uOver * .62 * exp(-pow((d - .025) / .085, 2.)) * (1. - smoothstep(.45, 1., vS.y));
  }
  col = mix(col, fogged(col, vW), .6);
  gl_FragColor = vec4(col, clamp(a, 0., .96) * uFade);
}
`;
const DEPTH_FRAG = `void main(){ gl_FragColor = vec4(0.); }`;
/* 目：つやのある黒。小さな映りこみ */
const eyeMat = mat(`
  varying vec3 vN, vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`, `
  varying vec3 vN, vW;
  void main(){
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW), r = reflect(-v, n);
    vec3 col = vec3(.075, .072, .105);
    col += vec3(.12, .18, .32) * smoothstep(.0, .95, r.y);
    col += vec3(.16, .12, .18) * smoothstep(-.1, -.9, r.y);
    col += vec3(.66) * smoothstep(.962, .993, dot(r, normalize(vec3(-.30, .66, .68))));
    col += vec3(.20) * smoothstep(.983, .998, dot(r, normalize(vec3(.38, -.30, .86))));
    col += uWTop * pow(1. - clamp(dot(n, v), 0., 1.), 3.) * .45;
    gl_FragColor = vec4(fogged(col, vW), 1.);
  }`);
const lineMat = mat(`
  varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `
  varying vec3 vW; void main(){ gl_FragColor = vec4(fogged(vec3(.22, .16, .30), vW), 1.); }`);
