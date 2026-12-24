/* ================= 仕上げ：ピントのぼけ・ほのかな光のにじみ・水面からの光の筋 ================= */
const QUALITY = {
  high: { px: 3.4e6, msaa: 4, taps: 24, bloom: true },
  mid: { px: 2.0e6, msaa: 4, taps: 16, bloom: true },
  low: { px: 1.0e6, msaa: 0, taps: 9, bloom: false },
};
/* ---- 時間帯の光：昼からはじまり、夕方・夜・朝へゆっくりうつる ---- */
const LIGHTS = {
  //       水と生きものにかける色      光の筋の色          光の筋の強さ
  morning: { tint: [1.02, .96, .93], ray: [1.0, .86, .72], amt: 1.15 },
  day: { tint: [1, 1, 1], ray: [1.0, .97, .82], amt: 1 },
  evening: { tint: [1.07, .88, .77], ray: [1.0, .66, .38], amt: 1.1 },
  night: { tint: [.47, .60, .84], ray: [.62, .76, 1.0], amt: .42 },
};
const CYCLE = [[0, 'day'], [240, 'day'], [330, 'evening'], [420, 'evening'], [510, 'night'], [660, 'night'], [750, 'morning'], [840, 'morning'], [930, 'day']];
function lightTarget(mode, t) {
  if (LIGHTS[mode]) return { ...LIGHTS[mode], name: mode };
  const s = t % CYCLE[CYCLE.length - 1][0];
  let i = 1; while (i < CYCLE.length - 1 && CYCLE[i][0] < s) i++;
  const [t0, a] = CYCLE[i - 1], [t1, b] = CYCLE[i], k = smooth(t0, t1, s), A = LIGHTS[a], B = LIGHTS[b];
  const mix = (x, y) => x.map((v, j) => lerp(v, y[j], k));
  return { tint: mix(A.tint, B.tint), ray: mix(A.ray, B.ray), amt: lerp(A.amt, B.amt, k), name: k < .5 ? a : b };
}
const Post = (() => {
  const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  let main, half, blur, q1, q2, cfg = QUALITY.high;
  const cam = new THREE.Camera(), scn = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scn.add(quad);
  const fs = (frag, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: frag });
  const run = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(scn, cam); };
  const P = { uFocus: { value: 9.6 }, uNear: { value: camera.near }, uFar: { value: camera.far }, uH: { value: 500 }, uAspect: { value: 1.7 }, uTime: U.uTime };
  const COC = `uniform float uFocus, uNear, uFar, uH;
    float linZ(float d){ return uNear * uFar / (uFar - d * (uFar - uNear)); }
    float coc(float z){                       // 画面の高さを1とした、ぼけの半径
      float far = max(z - uFocus - 1.6, 0.) / max(z, .1), near = max(uFocus - z - 1.0, 0.) / max(z, .1);
      return min(far * .019 + near * .022, .015);
    }`;
  const mDown = fs(`uniform sampler2D tC, tD; varying vec2 vU; uniform vec2 uT; ${COC}
    void main(){
      vec3 c = vec3(0.); float k = 0.;
      for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i - i / 2 * 2) - .5, float(i / 2) - .5) * uT; c += texture2D(tC, vU + o).rgb; k = max(k, coc(linZ(texture2D(tD, vU + o).x))); }
      gl_FragColor = vec4(c * .25, k);
    }`, { tC: { value: null }, tD: { value: null }, uT: { value: new THREE.Vector2() }, ...P });
  const blurMat = n => fs(`uniform sampler2D tH; uniform float uH, uAspect; varying vec2 vU;
    void main(){
      vec4 c0 = texture2D(tH, vU); float r = c0.a; vec3 sum = c0.rgb; float w = 1.;
      float n = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .0058))));
      for (int i = 0; i < ${n}; i++) {
        float fi = float(i) + .5, a = fi * 2.39996 + n * .8, rr = sqrt(fi / ${n}.);
        vec2 o = vec2(cos(a) / uAspect, sin(a)) * rr * max(r, .0035);
        vec4 s = texture2D(tH, vU + o);
        float k = smoothstep(rr * r - .002, rr * r + .001, s.a);   // ぼけていないものの色は、にじませない
        sum += s.rgb * k; w += k;
      }
      gl_FragColor = vec4(sum / w, r);
    }`, { tH: { value: null }, uH: P.uH, uAspect: P.uAspect });
  let mBlur = blurMat(24);
  const mBright = fs(`uniform sampler2D tH; varying vec2 vU; void main(){ vec3 c = texture2D(tH, vU).rgb; gl_FragColor = vec4(max(c - .86, 0.) * 1.5, 1.); }`, { tH: { value: null } });
  const mGauss = fs(`uniform sampler2D tS; uniform vec2 uD; varying vec2 vU;
    void main(){ vec3 c = texture2D(tS, vU).rgb * .227;
      float o[4]; float g[4]; o[0]=1.385; o[1]=3.231; o[2]=5.076; o[3]=6.92; g[0]=.2; g[1]=.11; g[2]=.05; g[3]=.02;
      for (int i = 0; i < 4; i++) c += (texture2D(tS, vU + uD * o[i]).rgb + texture2D(tS, vU - uD * o[i]).rgb) * g[i];
      gl_FragColor = vec4(c, 1.); }`, { tS: { value: null }, uD: { value: new THREE.Vector2() } });
  const mFinal = fs(`uniform sampler2D tC, tD, tB, tG; uniform float uAspect, uTime, uRay, uBloom, uRayAmt; uniform vec2 uSunPos; uniform vec3 uTint, uRayCol; varying vec2 vU; ${COC}
    float hh(float x){ return fract(sin(x * 127.1) * 43758.5453); }
    float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hh(i), hh(i + 1.), f); }
    void main(){
      vec3 sharp = texture2D(tC, vU).rgb;
      float z = linZ(texture2D(tD, vU).x), c = coc(z);
      vec4 b = texture2D(tB, vU);
      float m = smoothstep(.0008, .0036, max(c, b.a * step(b.a, 1.) * .8));
      vec3 col = mix(sharp, b.rgb, m);
      vec3 glow = texture2D(tG, vU).rgb;
      col += glow * uBloom;
      col *= uTint;                                   // 時間帯の色
      /* 光の筋 */
      vec2 p = (vU - uSunPos) * vec2(uAspect, 1.);
      float len = length(p), a = atan(p.x, -p.y);
      float ray = smoothstep(.42, .82, n1(a * 17. + uTime * .11)) * .65 + smoothstep(.5, .9, n1(a * 41. - uTime * .17)) * .4 + smoothstep(.45, .9, n1(a * 7. + uTime * .06)) * .35;
      ray *= exp(-len * 1.05) * smoothstep(.05, .35, len) * uRay * (.12 + .88 * smoothstep(7., 15., z));
      col += uRayCol * ray * .10 * uRayAmt;
      col += uRayCol * exp(-len * len * 12.) * .07 * uRay * uRayAmt;
      /* 明るいところはやわらかく丸める */
      col = mix(col, 1. - .17 * exp(-(col - .83) / .17), step(.83, col));
      col = col * .975 + vec3(.022, .024, .028);
      float l = dot(col, vec3(.299, .587, .114)); col = mix(vec3(l), col, 1.14);
      vec2 v = vU - .5; col *= 1. - dot(v, v) * .14;
      col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
      gl_FragColor = vec4(col, 1.);
    }`, { tC: { value: null }, tD: { value: null }, tB: { value: null }, tG: { value: null }, uRay: { value: 1 }, uBloom: { value: .26 }, uSunPos: { value: new THREE.Vector2(.07, 1.1) }, uTint: { value: V3(1, 1, 1) }, uRayCol: { value: V3(1, .97, .82) }, uRayAmt: { value: 1 }, ...P });
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
  const sun = V3(-.38, .30, -.87).normalize(), sv = V3(), fw = V3();
  return {
    P,
    /* 光を目あての色へ、なめらかに近づける */
    light(to, k) {
      const u = mFinal.uniforms;
      u.uTint.value.lerp(sv.fromArray(to.tint), k); u.uRayCol.value.lerp(sv.fromArray(to.ray), k);
      u.uRayAmt.value = lerp(u.uRayAmt.value, to.amt, k);
      return u.uTint.value.x;
    },
    resize(w, h, c) {
      const changed = c.taps !== cfg.taps; cfg = c;
      [main, half, blur, q1, q2].forEach(t => { t?.depthTexture?.dispose(); t?.dispose(); });
      main = new THREE.WebGLRenderTarget(w, h, { ...HF, samples: c.msaa }); main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      const hw = w >> 1, hh = h >> 1, qw = w >> 2, qh = h >> 2;
      half = new THREE.WebGLRenderTarget(hw, hh, { ...HF, depthBuffer: false }); blur = half.clone();
      q1 = new THREE.WebGLRenderTarget(qw, qh, { ...HF, depthBuffer: false }); q2 = q1.clone();
      if (changed) { mBlur.dispose(); mBlur = blurMat(c.taps); }
      P.uH.value = h; P.uAspect.value = w / h;
      mDown.uniforms.uT.value.set(1 / w, 1 / h);
    },
    render() {
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      mDown.uniforms.tC.value = main.texture; mDown.uniforms.tD.value = main.depthTexture; run(mDown, half);
      mBlur.uniforms.tH.value = half.texture; run(mBlur, blur);
      if (cfg.bloom) {
        mBright.uniforms.tH.value = half.texture; run(mBright, q1);
        for (let i = 0; i < 2; i++) {
          mGauss.uniforms.tS.value = q1.texture; mGauss.uniforms.uD.value.set((i + 1) / q1.width, 0); run(mGauss, q2);
          mGauss.uniforms.tS.value = q2.texture; mGauss.uniforms.uD.value.set(0, (i + 1) / q1.height); run(mGauss, q1);
        }
      }
      sv.copy(camera.position).addScaledVector(sun, 100).project(camera);
      camera.getWorldDirection(fw);
      const vis = smooth(.2, .75, fw.dot(sun));
      mFinal.uniforms.uRay.value = vis;
      if (vis > 0) mFinal.uniforms.uSunPos.value.set(sv.x * .5 + .5, sv.y * .5 + .5);
      mFinal.uniforms.tC.value = main.texture; mFinal.uniforms.tD.value = main.depthTexture; mFinal.uniforms.tB.value = blur.texture;
      mFinal.uniforms.tG.value = cfg.bloom ? q1.texture : black;
      run(mFinal, null);
    },
  };
})();
