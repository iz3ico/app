// 画面の仕上げ：光のにじみ、遠くのぼけ、動きのぶれ、色の演出、周辺の陰り、粒子（bbcleanup の post.js を発展）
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

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.bright = pass(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.0);
        for (int i=0;i<4;i++){ vec2 o = vec2(float(i/2)*2.0-1.0, float(i - (i/2)*2)*2.0-1.0); c += texture2D(t, vUv + o*px).rgb; }
        c *= 0.25; float l = max(c.r, max(c.g, c.b)); c *= clamp((l - 1.15) / max(l, 0.001), 0.0, 1.0); gl_FragColor = vec4(min(c, vec3(6.0)), 1.0); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.blur = pass(`uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227;
        c += (texture2D(t, vUv + d*1.385).rgb + texture2D(t, vUv - d*1.385).rgb) * 0.316;
        c += (texture2D(t, vUv + d*3.231).rgb + texture2D(t, vUv - d*3.231).rgb) * 0.070;
        gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.comp = pass(`uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tSoft; uniform sampler2D tDepth;
      uniform float near, far, exposure, dof, sat, time, grain, flash; uniform vec2 vel; varying vec2 vUv;
      vec3 aces(vec3 x){ const mat3 I = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
        const mat3 O = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
        x = I * (x / 0.6); vec3 a = x*(x+0.0245786)-0.000090537; vec3 b = x*(0.983729*x+0.4329510)+0.238081; return clamp(O*(a/b), 0.0, 1.0); }
      void main(){
        float z = texture2D(tDepth, vUv).x * 2.0 - 1.0;
        float d = 2.0 * near * far / (far + near - z * (far - near));
        vec3 c = texture2D(tScene, vUv).rgb;
        if (abs(vel.x)+abs(vel.y) > 0.0006) { for (int i=1;i<=5;i++) c += texture2D(tScene, clamp(vUv + vel*(float(i)/5.0-0.5), 0.0, 1.0)).rgb; c /= 6.0; }
        float k = dof * smoothstep(12.0, 55.0, d) * step(d, far*0.8);
        c = mix(c, texture2D(tSoft, vUv).rgb, k);
        c += texture2D(tBloom, vUv).rgb * 0.55;
        c = aces(c * exposure);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, sat);
        // 影は青緑、明部は暖色へ少し寄せる
        c *= mix(vec3(0.93,1.0,1.09), vec3(1.05,1.0,0.95), smoothstep(0.0, 0.75, l));
        c = mix(c, c*c*(3.0-2.0*c), 0.14);
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q,q) * 0.38;
        c = mix(c, vec3(1.0), flash);
        c = mix(1.055 * pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055, c * 12.92, step(c, vec3(0.0031308)));
        c += (fract(sin(dot(gl_FragCoord.xy + fract(time*7.0)*91.0, vec2(12.9898,78.233))) * 43758.5453) - 0.5) * grain;
        gl_FragColor = vec4(c, 1.0); }`,
      { tScene: { value: null }, tBloom: { value: null }, tSoft: { value: null }, tDepth: { value: null }, near: { value: 0.05 }, far: { value: 200 }, exposure: { value: 1 }, dof: { value: 0.8 }, sat: { value: 1.06 }, time: { value: 0 }, grain: { value: 0.022 }, flash: { value: 0 }, vel: { value: new THREE.Vector2() } });
    this.rt = null;
  }
  setSize(w, h, samples) {
    this.dispose();
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples });
    this.rt.depthTexture = new THREE.DepthTexture(w, h);
    const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1), qw = Math.max(2, w >> 2), qh = Math.max(2, h >> 2);
    this.half = new THREE.WebGLRenderTarget(hw, hh, o); this.halfB = new THREE.WebGLRenderTarget(hw, hh, o);
    this.q = new THREE.WebGLRenderTarget(qw, qh, o); this.qB = new THREE.WebGLRenderTarget(qw, qh, o);
    this.w = w; this.h = h;
  }
  _draw(p, target) { this.r.setRenderTarget(target); this.r.render(p.s, cam); }
  _blur(src, tmp, dst, sx, sy) {
    this.blur.u.t.value = src.texture; this.blur.u.d.value.set(sx, 0); this._draw(this.blur, tmp);
    this.blur.u.t.value = tmp.texture; this.blur.u.d.value.set(0, sy); this._draw(this.blur, dst);
  }
  render(scene, camera, exposure, dof) {
    const r = this.r;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    // ぼけ用（半分の大きさ）
    this.blur.u.t.value = this.rt.texture; this.blur.u.d.value.set(1 / this.w, 0); this._draw(this.blur, this.halfB);
    this.blur.u.t.value = this.halfB.texture; this.blur.u.d.value.set(0, 1 / this.half.height); this._draw(this.blur, this.half);
    // にじみ（4分の1）
    this.bright.u.t.value = this.half.texture; this.bright.u.px.value.set(0.5 / this.half.width, 0.5 / this.half.height); this._draw(this.bright, this.q);
    this._blur(this.q, this.qB, this.q, 1 / this.q.width, 1 / this.q.height);
    this._blur(this.q, this.qB, this.q, 2.2 / this.q.width, 2.2 / this.q.height);
    const u = this.comp.u;
    u.tScene.value = this.rt.texture; u.tSoft.value = this.half.texture; u.tBloom.value = this.q.texture; u.tDepth.value = this.rt.depthTexture;
    u.near.value = camera.near; u.far.value = camera.far; u.exposure.value = exposure; u.dof.value = dof;
    this._draw(this.comp, null);
  }
  dispose() { if (!this.rt) return; for (const t of [this.rt, this.half, this.halfB, this.q, this.qB]) t.dispose(); this.rt = null; }
}
