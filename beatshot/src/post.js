// 画面の仕上げ：陰り（AO）、光のにじみ（3段）、色の調整。武器は深度を消して上に重ねる。
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

function pass(fs, uniforms) {
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
  const s = new THREE.Scene(), q = new THREE.Mesh(tri, m); q.frustumCulled = false; s.add(q);
  return { m, s, u: uniforms };
}
const U = v => ({ value: v });

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.ao = pass(`uniform sampler2D tDepth; uniform float near, far, tanH, aspect; varying vec2 vUv;
      float lin(vec2 uv){ float z = texture2D(tDepth, uv).x*2.0-1.0; return 2.0*near*far/(far+near-z*(far-near)); }
      void main(){
        float d = lin(vUv); if (d > 70.0) { gl_FragColor = vec4(1.0); return; }
        float rad = 0.7; float sr = min(0.12, rad / (d*tanH*2.0));
        float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453) * 6.2831;
        float occ = 0.0;
        for (int i=0;i<12;i++){
          float k = (float(i)+0.5)/12.0; float a = n + float(i)*2.39996;
          vec2 o = vec2(cos(a)/aspect, sin(a)) * sr * sqrt(k);
          float dl = d - lin(vUv + o); float dr = d - lin(vUv - o);
          // 向かい合う2点の両方が手前にある所＝くぼみ
          float c = dl + dr;
          if (dl < rad && dr < rad) occ += smoothstep(0.03, 0.35, c);
        }
        gl_FragColor = vec4(vec3(1.0 - clamp(occ/12.0*1.5, 0.0, 0.7) * (1.0 - smoothstep(40.0, 70.0, d))), 1.0); }`,
      { tDepth: U(null), near: U(0.1), far: U(500), tanH: U(0.6), aspect: U(1.6) });
    this.bright = pass(`uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.0);
        for (int i=0;i<4;i++){ vec2 o = vec2(mod(float(i),2.0)*2.0-1.0, floor(float(i)/2.0)*2.0-1.0); c += texture2D(t, vUv + o*px).rgb; }
        c *= 0.25; if (any(isnan(c))) c = vec3(0.0);
        float l = max(c.r, max(c.g, c.b)); c *= clamp((l - th) / max(l, 0.001), 0.0, 1.0); gl_FragColor = vec4(min(c, vec3(6.0)), 1.0); }`,
      { t: U(null), px: U(new THREE.Vector2()), th: U(1.18) });
    this.blur = pass(`uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227;
        c += (texture2D(t, vUv + d*1.385).rgb + texture2D(t, vUv - d*1.385).rgb) * 0.316;
        c += (texture2D(t, vUv + d*3.231).rgb + texture2D(t, vUv - d*3.231).rgb) * 0.070;
        gl_FragColor = vec4(c, 1.0); }`, { t: U(null), d: U(new THREE.Vector2()) });
    this.comp = pass(`uniform sampler2D tScene, tB1, tB2, tB3, tAO; uniform float exposure, bloom, useAO, flash, aber; uniform vec3 flashColor; uniform vec2 aopx; varying vec2 vUv;
      vec3 neutral(vec3 color){
        float x = min(color.r, min(color.g, color.b));
        float offset = x < 0.08 ? x - 6.25*x*x : 0.04; color -= offset;
        float peak = max(color.r, max(color.g, color.b)); const float sc = 0.76; if (peak < sc) return color;
        float d = 1.0 - sc; float np = 1.0 - d*d/(peak + d - sc); color *= np/peak;
        float g = 1.0 - 1.0/(0.15*(peak - np) + 1.0); return mix(color, vec3(np), g); }
      void main(){
        vec2 q = vUv - 0.5;
        vec3 c = texture2D(tScene, vUv).rgb;
        if (aber > 0.001) { vec2 o = q * dot(q,q) * aber * 0.06; c.r = texture2D(tScene, vUv + o).r; c.b = texture2D(tScene, vUv - o).b; }
        if (useAO > 0.5) {
          float a = 0.0;
          for (int i=0;i<4;i++){ vec2 o = vec2(mod(float(i),2.0)*2.0-1.0, floor(float(i)/2.0)*2.0-1.0); a += texture2D(tAO, vUv + o*aopx).r; }
          a *= 0.25; c *= mix(vec3(a), vec3(1.0), clamp(max(c.r,max(c.g,c.b)) - 0.9, 0.0, 1.0));
        }
        c += (texture2D(tB1, vUv).rgb * 0.4 + texture2D(tB2, vUv).rgb * 0.32 + texture2D(tB3, vUv).rgb * 0.3) * bloom;
        c += flashColor * flash * smoothstep(0.12, 0.7, length(q));
        c = neutral(c * exposure);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = clamp(mix(vec3(l), c, 1.08), 0.0, 1.0);
        c *= 1.0 - dot(q,q) * 0.22;
        c = mix(1.055 * pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055, c * 12.92, step(c, vec3(0.0031308)));
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453) - 0.5) / 255.0;
        gl_FragColor = vec4(c, 1.0); }`,
      { tScene: U(null), tB1: U(null), tB2: U(null), tB3: U(null), tAO: U(null), exposure: U(1), bloom: U(1), useAO: U(0), flash: U(0), aber: U(0), flashColor: U(new THREE.Color(1, 1, 1)), aopx: U(new THREE.Vector2()) });
    this.rt = null; this.useAO = true;
  }
  setSize(w, h, samples) {
    this.dispose();
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples });
    this.rt.depthTexture = new THREE.DepthTexture(w, h);
    const mk = k => new THREE.WebGLRenderTarget(Math.max(2, w >> k), Math.max(2, h >> k), o);
    this.aoRT = mk(1);
    this.lv = [[mk(1), mk(1)], [mk(2), mk(2)], [mk(3), mk(3)]];
  }
  _draw(p, target) { this.r.setRenderTarget(target); this.r.render(p.s, cam); }
  _blur(src, tmp, dst) {
    this.blur.u.t.value = src.texture; this.blur.u.d.value.set(1 / tmp.width, 0); this._draw(this.blur, tmp);
    this.blur.u.t.value = tmp.texture; this.blur.u.d.value.set(0, 1 / dst.height); this._draw(this.blur, dst);
  }
  render(scene, camera, over, overCam, fx) {
    const r = this.r;
    r.autoClear = false;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    if (this.useAO) {
      const u = this.ao.u;
      u.tDepth.value = this.rt.depthTexture; u.near.value = camera.near; u.far.value = camera.far;
      u.tanH.value = Math.tan(camera.fov * Math.PI / 360); u.aspect.value = camera.aspect;
      this._draw(this.ao, this.aoRT);
    }
    if (over) { r.setRenderTarget(this.rt); r.clearDepth(); r.render(over, overCam); }
    const [[h, hb], [q, qb], [e, eb]] = this.lv;
    this.bright.u.t.value = this.rt.texture; this.bright.u.px.value.set(0.5 / h.width, 0.5 / h.height); this._draw(this.bright, h);
    this._blur(h, hb, h);
    this.blur.u.t.value = h.texture; this._blur(h, qb, q);
    this._blur(q, qb, q);
    this._blur(q, eb, e);
    this._blur(e, eb, e);
    const u = this.comp.u;
    u.tScene.value = this.rt.texture; u.tB1.value = h.texture; u.tB2.value = q.texture; u.tB3.value = e.texture;
    u.tAO.value = this.aoRT.texture; u.useAO.value = this.useAO ? 1 : 0; u.aopx.value.set(1 / this.aoRT.width, 1 / this.aoRT.height);
    u.exposure.value = fx.exposure; u.bloom.value = fx.bloom; u.flash.value = fx.flash; u.flashColor.value.copy(fx.flashColor); u.aber.value = fx.aber;
    this._draw(this.comp, null);
  }
  dispose() { if (!this.rt) return; for (const t of [this.rt, this.aoRT, ...this.lv.flat()]) t.dispose(); this.rt = null; }
}
