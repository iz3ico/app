/* ================= 全部の素材で共通の光と水 ================= */
const U = {
  uTime: { value: 0 },
  uPx: { value: 1000 },                                 // 画面の高さから決まる点の大きさ
  uCaus: { value: null },
  uKey: { value: V3(-.38, .72, .56).normalize() },     // 手前から当たる主な光
  uSun: { value: V3(-.10, .68, -.72).normalize() },    // 水面の向こうの太陽（輪郭と光の筋）
  uCut: { value: new THREE.Vector4(0, 0, 0, 0) },     // 見ている子の手前にある物を透かす (位置, 半径)
  uBlob: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, -50, 0, 1)) },  // 足もとの影 (x, y, z, 半径)
};
const COMMON = /* glsl */`
uniform float uTime; uniform sampler2D uCaus; uniform vec3 uKey, uSun; uniform vec4 uBlob[10]; uniform vec4 uCut;
const vec3 TMIN = vec3(${TANK.x0.toFixed(2)}, ${TANK.y0.toFixed(2)}, ${TANK.z0.toFixed(2)});
const vec3 TMAX = vec3(${TANK.x1.toFixed(2)}, ${TANK.H.toFixed(2)}, ${TANK.z1.toFixed(2)});
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return vn(p) * .55 + vn(p * 2.13 + 7.7) * .3 + vn(p * 4.37 + 3.1) * .15; }
/* 水面の波が、下のものに落とす光の網目 */
float caustic(vec3 p){
  vec2 q = p.xz + vec2(p.y * .35, p.y * .22);
  return min(texture2D(uCaus, q * .17).r, texture2D(uCaus, q * .11 + vec2(.37, .61)).r * 1.4 + .15);
}
float blobShadow(vec3 p){
  float s = 1.;
  for (int i = 0; i < 10; i++) {
    vec4 b = uBlob[i];
    float h = b.y - p.y; if (h < -.05) continue;
    float d = length((p.xz - b.xz) / vec2(1., .85)) / (b.w * (1. + h * .25));
    s *= 1. - .46 * exp(-d * d * 1.5) * clamp(1. - h / 3.2, 0., 1.);
  }
  return s;
}
/* 目の前から対象までのうち、水の中を通る長さ */
float waterPath(vec3 ro, vec3 p){
  vec3 d = p - ro; float len = length(d); d /= max(len, 1e-4);
  vec3 inv = 1. / (d + vec3(1e-5));
  vec3 a = (TMIN - ro) * inv, b = (TMAX - ro) * inv;
  vec3 mn = min(a, b), mx = max(a, b);
  float tn = max(max(mn.x, mn.y), max(mn.z, 0.)), tf = min(min(mx.x, mx.y), min(mx.z, len));
  return max(tf - tn, 0.);
}
/* 水の奥の色：上は明るい空色、水平は青緑、下は草の緑がまじる */
vec3 waterColor(vec3 d){
  vec3 c = mix(vec3(.26,.40,.33), vec3(.27,.46,.50), smoothstep(-.22, .03, d.y));
  c = mix(c, vec3(.32,.54,.62), smoothstep(.02, .14, d.y));
  c = mix(c, vec3(.52,.72,.80), smoothstep(.14, .5, d.y));
  float s = max(dot(d, normalize(vec3(-.06, .34, -.94))), 0.);
  c += vec3(.30,.27,.19) * pow(s, 20.) + vec3(.05,.06,.06) * pow(s, 3.);
  return c;
}
vec3 applyWater(vec3 col, vec3 p){
  float w = waterPath(cameraPosition, p);
  vec3 d = normalize(p - cameraPosition);
  float f = 1. - exp(-max(w - 10.5, 0.) * .065);
  col = mix(col, waterColor(d), clamp(f, 0., .93));
  col = mix(col, col * vec3(.98, 1.0, .995) + vec3(.012,.020,.020), clamp(w * .06, 0., 1.));
  return col;
}
/* 見ている子をさえぎる草や流木は、点描で透かす */
void cutAway(vec3 p){
  if (uCut.w <= .01) return;
  vec3 d = uCut.xyz - cameraPosition; float L = length(d); d /= L;
  float t = dot(p - cameraPosition, d);
  if (t <= 0. || t >= L - uCut.w * .7) return;
  float r = length(p - cameraPosition - d * t), R = uCut.w * (.45 + .55 * t / L);
  if (smoothstep(R * .7, R * 1.25, r) < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.00583715, .06711056))))) discard;
}
/* 近すぎる草は点描で消して、カメラが葉の中に埋もれないようにする */
void nearFade(float viewZ, float a, float b){
  float k = smoothstep(a, b, viewZ);
  if (k < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
}
`;
const mat = (vs, fs, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({
  uniforms: Object.assign({}, U, uniforms),
  vertexShader: COMMON_VS + vs, fragmentShader: COMMON + fs, ...extra,
});
const COMMON_VS = /* glsl */`uniform float uTime;\n`;

/* 光の網目は、毎コマ 1 枚の小さな画像に描いて使いまわす */
const causticPass = (() => {
  const rt = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const s = new THREE.Scene(), cam = new THREE.Camera();
  const m = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, depthTest: false,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `uniform float uTime; varying vec2 vU;
    void main(){
      vec2 p = mod(vU * 6.28318, 6.28318) - 250.; vec2 i = p; float c = 1.;
      for (int n = 0; n < 4; n++) {
        float t = (uTime * .42 + 23.) * (1. - 3.5 / float(n + 1));
        i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
        c += 1. / length(vec2(p.x / (sin(i.x + t) / .005), p.y / (cos(i.y + t) / .005)));
      }
      c = 1.17 - pow(max(c / 4., 0.), 1.4);
      gl_FragColor = vec4(vec3(clamp(pow(abs(c), 6.), 0., 1.)), 1.);
    }` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q);
  U.uCaus.value = rt.texture;
  return () => { renderer.setRenderTarget(rt); renderer.render(s, cam); renderer.setRenderTarget(null); };
})();
