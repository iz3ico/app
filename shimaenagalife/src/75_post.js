/* ================= 仕上げ：ほんの少しのぼけ（遠くと手前）と、淡い光のにじみ ================= */
const post = (() => {
  const gl = renderer.getContext();
  let rt = null, small = null;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad);
  const qc = new THREE.Camera();
  const VS = `varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
  const down = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 vU;
      void main(){ vec3 c = vec3(0.); for (int y = -1; y <= 2; y += 2) for (int x = -1; x <= 2; x += 2) c += texture2D(t, vU + vec2(float(x), float(y)) * px).rgb; gl_FragColor = vec4(c * .25, 1.); }` });
  const comp = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS,
    uniforms: { t: { value: null }, b: { value: null }, d: { value: null }, px: { value: new THREE.Vector2() }, uNear: { value: .4 }, uFar: { value: 400 }, uFocus: { value: 9 }, uRange: { value: 1.5 }, uDof: { value: 0 } },
    fragmentShader: `
      uniform sampler2D t, b, d; uniform vec2 px; uniform float uNear, uFar, uFocus, uRange, uDof; varying vec2 vU;
      float dist(vec2 u){ float z = texture2D(d, u).x * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
      float coc(float z){ return clamp((abs(z - uFocus) - uRange) / max(uFocus, 1.) * 2.2, 0., 1.); }
      void main(){
        vec3 col = texture2D(t, vU).rgb;
        if (uDof > 0.) {
          /* 毛先は画素ごとに奥行きがばらつくので、近くでいちばん手前の値を使う */
          float z0 = dist(vU);
          for (int j = 0; j < 8; j++) { float a = float(j) * .7854; vec2 o = vec2(cos(a), sin(a)) * px; z0 = min(z0, min(dist(vU + o * 3.), dist(vU + o * 7.))); }
          float c0 = coc(z0);
          vec3 sum = col; float w = 1.;
          for (int i = 1; i < 17; i++) {
            float r = sqrt(float(i) / 16.), a = float(i) * 2.39996;
            vec2 u = vU + vec2(cos(a), sin(a)) * r * px * uDof;
            float z = dist(u), ci = coc(z);
            /* くっきりした物が、まわりへにじみ出ないようにする */
            float k = smoothstep(r - .25, r + .05, z < uFocus ? max(ci, c0) : min(ci, c0));
            sum += texture2D(t, u).rgb * k; w += k;
          }
          col = sum / w;
        }
        vec3 glow = texture2D(b, vU).rgb;
        col = mix(col, max(col, glow), .16);
        gl_FragColor = vec4(col, 1.);
      }` });
  const size = new THREE.Vector2();
  function ensure() {
    renderer.getDrawingBufferSize(size);
    const w = size.x, h = size.y;
    if (!rt || rt.width !== w || rt.height !== h) {
      rt?.dispose(); small?.dispose();
      rt = new THREE.WebGLRenderTarget(w, h, { samples: Math.min(4, renderer.capabilities.maxSamples || 4), depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
      small = new THREE.WebGLRenderTarget(w >> 2 || 1, h >> 2 || 1, { depthBuffer: false });
    }
  }
  return {
    on: store.get('dof', true),
    render(focus, range, strength) {
      if (!Q.post) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      ensure();
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      quad.material = down; down.uniforms.t.value = rt.texture; down.uniforms.px.value.set(1 / rt.width, 1 / rt.height);
      renderer.setRenderTarget(small); renderer.render(qs, qc);
      quad.material = comp; const U = comp.uniforms;
      U.t.value = rt.texture; U.b.value = small.texture; U.d.value = rt.depthTexture; U.px.value.set(1 / rt.width, 1 / rt.height);
      U.uNear.value = camera.near; U.uFar.value = camera.far; U.uFocus.value = focus; U.uRange.value = range;
      U.uDof.value = this.on ? strength * rt.height / 900 : 0;
      renderer.setRenderTarget(null); renderer.render(qs, qc);
    },
    finishAlpha() { gl.colorMask(false, false, false, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); renderer.state.reset(); },
  };
})();
