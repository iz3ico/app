/* 描画まわり：霧、空と月、床の映り込み、にじみと色調補正 */
import { THREE, V, TAU } from './core.js';
import { moonTex, glowTex } from './tex.js';

export const MOON_DIR = V(-0.075, 0.5, -0.86).normalize();
export const uTime = { value: 0 };

/* ── 高さのある霧（全部の材質に効く） ── */
export function installFog() {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = `#ifdef USE_FOG
    varying vec3 vFogRay;
  #endif`;
  C.fog_vertex = `#ifdef USE_FOG
    vFogRay = mvPosition.xyz * mat3(viewMatrix);
  #endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor;
    uniform float fogDensity;
    varying vec3 vFogRay;
  #endif`;
  C.fog_fragment = `#ifdef USE_FOG
    float fd = length(vFogRay);
    vec3 fdir = vFogRay / max(fd, 1e-4);
    float wy = cameraPosition.y + vFogRay.y;
    float hf = 0.55 + 0.9 * exp(-max(wy, 0.0) * 0.16);
    float ff = 1.0 - exp(-pow(fd * fogDensity * hf, 1.35));
    float mg = pow(clamp(dot(fdir, vec3(${MOON_DIR.x.toFixed(4)}, ${MOON_DIR.y.toFixed(4)}, ${MOON_DIR.z.toFixed(4)})), 0.0, 1.0), 6.0);
    vec3 fc = fogColor * (1.0 + mg * 0.85) + vec3(0.05, 0.015, 0.04) * mg;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, clamp(ff, 0.0, 0.97));
  #endif`;
}

/* ── 空 ── */
export function makeSky() {
  const u = { uTime, uZen: { value: new THREE.Color(0x24142f) }, uHor: { value: new THREE.Color(0x9b7799) }, uCloud: { value: new THREE.Color(0xc2a2c2) }, uMoon: { value: MOON_DIR } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uZen, uHor, uCloud, uMoon; varying vec3 vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+vec2(17.0,9.0); a*=0.5; } return s; }
      void main(){
        vec3 d = normalize(vD);
        float y = max(d.y, 0.0);
        vec3 col = mix(uHor, uZen, pow(y, 0.55));
        float m = max(dot(d, uMoon), 0.0);
        col += vec3(0.42,0.24,0.46) * pow(m, 18.0) * 0.26 + vec3(0.8,0.55,0.8) * pow(m, 420.0) * 0.14;
        vec2 uv = d.xz / (y + 0.22);
        float c = fbm(uv * 1.7 + vec2(uTime * 0.006, 0.0) + fbm(uv * 3.1) * 0.7);
        float cl = smoothstep(0.42, 0.8, c) * smoothstep(0.0, 0.08, d.y + 0.02);
        vec3 cc = mix(uHor * 0.62, uCloud, smoothstep(0.55, 0.85, c));
        cc += vec3(0.62,0.4,0.62) * pow(m, 10.0) * 0.34;
        col = mix(col, cc, cl * 0.82);
        vec2 sp = vec2(atan(d.z, d.x) * 160.0, d.y * 220.0);
        float st = step(0.9965, h(floor(sp))) * smoothstep(0.5, 0.1, length(fract(sp) - 0.5));
        col += st * (1.0 - cl) * smoothstep(0.25, 0.6, y) * (0.5 + 0.5 * sin(uTime * 1.7 + h(floor(sp)) * 30.0));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), mat);
  sky.frustumCulled = false; sky.renderOrder = -10;
  return { sky, u };
}

export function makeMoon() {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(108, 108), new THREE.MeshBasicMaterial({ map: moonTex(), color: new THREE.Color(1.22, 1.02, 1.2), transparent: true, depthWrite: false, fog: false }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(270, 270), new THREE.MeshBasicMaterial({ map: glowTex(), color: new THREE.Color(.26, .12, .28), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  halo.position.z = -1; disc.renderOrder = -8; halo.renderOrder = -9;
  g.add(halo, disc);
  return g; // 位置はカメラに追従させる
}

/* ── 平らな床の映り込み ── */
export class FloorReflection {
  constructor(renderer, y = 0.0) {
    this.r = renderer; this.y = y;
    this.rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cam = new THREE.PerspectiveCamera();
    this.u = { tRefl: { value: this.rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uRefl: { value: 1 } };
  }
  setSize(w, h) { this.rt.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); this.u.uRes.value.set(w, h); }
  apply(mat, strength = 1) {
    const u = this.u, k = strength.toFixed(2);
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.fragmentShader = 'uniform sampler2D tRefl; uniform vec2 uRes; uniform float uRefl;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
        {
          vec2 ruv = gl_FragCoord.xy / uRes;
          ruv.x = 1.0 - ruv.x;
          float lum = dot(diffuseColor.rgb, vec3(0.33));
          ruv += (vec2(lum, fract(lum * 7.0)) - 0.5) * 0.006;
          vec3 rc = textureLod(tRefl, ruv, 1.2).rgb * 0.6 + textureLod(tRefl, ruv + vec2(0.0, 0.004), 2.6).rgb * 0.4;
          float ndv = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
          float fr = 0.13 + 0.62 * pow(1.0 - ndv, 3.0);
          outgoingLight = mix(outgoingLight, rc, clamp(fr * uRefl * ${k}, 0.0, 0.8));
        }
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'refl' + k;
    return mat;
  }
  render(scene, camera, floors) {
    const c = this.cam, r = this.r, y = this.y;
    const pos = V().setFromMatrixPosition(camera.matrixWorld);
    if (pos.y <= y + .05) return;
    const dir = V(0, 0, -1).applyQuaternion(camera.quaternion), up = V(0, 1, 0).applyQuaternion(camera.quaternion);
    c.position.set(pos.x, 2 * y - pos.y, pos.z);
    c.up.set(up.x, -up.y, up.z);
    c.lookAt(pos.x + dir.x, 2 * y - (pos.y + dir.y), pos.z + dir.z);
    c.projectionMatrix.copy(camera.projectionMatrix);
    c.updateMatrixWorld();
    // 床より下が写らないように切る
    const plane = new THREE.Plane(V(0, 1, 0), -y).applyMatrix4(c.matrixWorldInverse);
    const clip = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w;
    const vis = floors.map(f => f.visible); floors.forEach(f => f.visible = false);
    this.dummy ||= new THREE.DataTexture(new Uint8Array([40, 24, 44, 255]), 1, 1); this.dummy.needsUpdate = true;
    this.u.tRefl.value = this.dummy;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(null);
    floors.forEach((f, i) => f.visible = vis[i]);
    this.u.tRefl.value = this.rt.texture;
  }
}

/* ── にじみと仕上げ ── */
const QUAD_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export class Post {
  constructor(renderer, samples = 4) {
    this.r = renderer;
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.mips = [];
    for (let i = 0; i < 6; i++) this.mips.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.scene.add(this.quad);
    const mk = (fs, u, extra = {}) => new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...extra });
    this.down = mk(`
      uniform sampler2D t; uniform vec2 px; uniform float thr; varying vec2 vUv;
      void main(){
        vec3 c = vec3(0.0);
        c += texture2D(t, vUv + px*vec2(-1,-1)).rgb; c += texture2D(t, vUv + px*vec2(1,-1)).rgb;
        c += texture2D(t, vUv + px*vec2(-1,1)).rgb; c += texture2D(t, vUv + px*vec2(1,1)).rgb;
        c = c * 0.25;
        c = min(max(c, vec3(0.0)), vec3(12.0));
        if (thr > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(thr, thr + 0.45, l); }
        gl_FragColor = vec4(c, 1.0);
      }`, { t: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 0 } });
    this.up = mk(`
      uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(t, vUv).rgb * 4.0;
        c += (texture2D(t, vUv + px*vec2(1,0)).rgb + texture2D(t, vUv - px*vec2(1,0)).rgb + texture2D(t, vUv + px*vec2(0,1)).rgb + texture2D(t, vUv - px*vec2(0,1)).rgb) * 2.0;
        c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + px*vec2(1,-1)).rgb + texture2D(t, vUv + px*vec2(-1,1)).rgb;
        gl_FragColor = vec4(c / 16.0 * k, 1.0);
      }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.final = mk(`
      uniform sampler2D tScene, tBloom; uniform float uTime, uBright, uBloom, uFade, uWarp; uniform vec3 uFadeCol; uniform vec2 px; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
      void main(){
        vec2 uv = vUv;
        uv += uWarp * vec2(sin(uv.y * 18.0 + uTime * 2.1), cos(uv.x * 15.0 + uTime * 1.7)) * 0.006;
        vec2 q = uv - 0.5;
        float r2 = dot(q, q);
        vec3 c = texture2D(tScene, uv).rgb;
        // 画面の下と端はすこしだけぼかして、舞台の奥へ目を向ける
        float soft = smoothstep(0.17, 0.46, r2);
        if (soft > 0.0) {
          vec3 b = c;
          for (int i = 0; i < 6; i++) { float a = float(i) * 1.047; b += texture2D(tScene, uv + vec2(cos(a), sin(a)) * px * 5.0 * soft).rgb; }
          c = b / 7.0;
        }
        c += texture2D(tBloom, uv).rgb * uBloom;
        c = aces(c * uBright * 0.94);
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.42);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float red = clamp((c.r - max(c.g, c.b)) * 4.0, 0.0, 1.0);
        c = mix(vec3(l), c, mix(0.86, 1.14, red));
        c += vec3(0.018, 0.006, 0.030) * (1.0 - l) * (1.0 - l);
        c *= mix(vec3(1.0), vec3(1.035, 0.975, 1.045), smoothstep(0.1, 0.8, l));
        c *= 1.0 - smoothstep(0.16, 0.62, r2) * 0.5;
        c = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
        c += (h(vUv * 911.0 + fract(uTime)) - 0.5) * 0.028;
        c = mix(c, uFadeCol, uFade);
        gl_FragColor = vec4(c, 1.0);
      }`, { tScene: { value: null }, tBloom: { value: null }, uTime, uBright: { value: 1 }, uBloom: { value: 0.46 }, uFade: { value: 0 }, uWarp: { value: 0 }, uFadeCol: { value: new THREE.Color(0, 0, 0) }, px: { value: new THREE.Vector2() } });
  }
  setSize(w, h) {
    this.main.setSize(w, h);
    let mw = w, mh = h;
    for (const m of this.mips) { mw = Math.max(1, mw >> 1); mh = Math.max(1, mh >> 1); m.setSize(mw, mh); }
    this.final.uniforms.px.value.set(1 / w, 1 / h);
  }
  _pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera) {
    const r = this.r;
    r.setRenderTarget(this.main); r.clear(); r.render(scene, camera);
    let src = this.main;
    r.autoClear = false;
    for (let i = 0; i < this.mips.length; i++) {
      const u = this.down.uniforms;
      u.t.value = src.texture; u.px.value.set(.5 / src.width, .5 / src.height); u.thr.value = i === 0 ? 0.95 : 0;
      this._pass(this.down, this.mips[i]); src = this.mips[i];
    }
    for (let i = this.mips.length - 1; i > 0; i--) {
      const u = this.up.uniforms, s = this.mips[i];
      u.t.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); u.k.value = .78;
      this._pass(this.up, this.mips[i - 1]);
    }
    r.autoClear = true;
    this.final.uniforms.tScene.value = this.main.texture;
    this.final.uniforms.tBloom.value = this.mips[0].texture;
    this._pass(this.final, null);
  }
}

/* ── 灯り（ろうそく・街灯）の光の玉 ── */
export class Glows {
  constructor() { this.p = []; this.c = []; this.s = []; this.sources = []; }
  add(x, y, z, size = .7, color = 0xffb46a, light = true) {
    const c = new THREE.Color(color);
    this.p.push(x, y, z); this.c.push(c.r, c.g, c.b); this.s.push(size);
    if (light) this.sources.push({ x, y, z, color: c, size });
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('size', new THREE.Float32BufferAttribute(this.s, 1));
    this.u = { uTime, uScale: { value: 800 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      vertexShader: `attribute float size; uniform float uTime, uScale; varying vec3 vC; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0);
          float f = 0.9 + 0.1 * sin(uTime * 9.0 + position.x * 7.0) * sin(uTime * 13.7 + position.z * 5.0);
          vC = color * f; vA = clamp(1.3 - (-mv.z) / 110.0, 0.0, 1.0);
          gl_PointSize = min(size * uScale / max(0.3, -mv.z), 420.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = pow(max(1.0 - d, 0.0), 3.0) * 0.55 + pow(max(1.0 - d * 4.0, 0.0), 2.0) * 2.4;
          gl_FragColor = vec4(vC * a * vA, 1.0); }`,
    });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false;
    return this.points;
  }
}

/* ── 舞う花びら ── */
export function makePetals(count) {
  const g = new THREE.InstancedBufferGeometry();
  const base = new THREE.PlaneGeometry(.085, .11, 1, 2);
  const p = base.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getY(i)) * .25);
  g.index = base.index; g.setAttribute('position', p);
  const off = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { off[i * 4] = Math.random() * 40; off[i * 4 + 1] = Math.random() * 14; off[i * 4 + 2] = Math.random() * 40; off[i * 4 + 3] = Math.random(); }
  g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4));
  g.instanceCount = count;
  const u = { uTime, uCenter: { value: V() } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 off; uniform float uTime; uniform vec3 uCenter; varying float vS;
      void main(){
        float t = uTime * (0.28 + off.w * 0.3);
        vec3 o = off.xyz;
        o.x += t * 0.9 + sin(t * 2.0 + off.w * 20.0) * 0.8;
        o.y -= t;
        o.z += cos(t * 1.4 + off.w * 9.0) * 0.6;
        o = mod(o - uCenter + vec3(20.0, 2.0, 20.0), vec3(40.0, 14.0, 40.0)) + uCenter - vec3(20.0, 2.0, 20.0);
        float a = t * 3.0 + off.w * 30.0, b = t * 2.1 + off.w * 11.0;
        vec3 q = position;
        q.xy = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.xy;
        q.yz = mat2(cos(b), -sin(b), sin(b), cos(b)) * q.yz;
        vS = 0.55 + 0.45 * abs(sin(b)) + step(0.82, off.w) * 2.0;
        gl_Position = projectionMatrix * viewMatrix * vec4(o + q, 1.0);
      }`,
    fragmentShader: `varying float vS; void main(){ vec3 c = vS > 1.6 ? vec3(0.62,0.42,0.48) * (vS - 2.0) : vec3(0.36,0.012,0.07) * vS; gl_FragColor = vec4(c, 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.layers.set(1);
  return { mesh, u };
}
