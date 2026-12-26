// 空・時間帯・太陽と影・雨・環境マップ・点光源の割り当て
import * as THREE from 'three';
import { rng } from '../util.js';

export const TIMES = {
  evening: { label: '夕暮れ', top: 0x2b4470, mid: 0xa86f7c, hor: 0xffb779, sun: 0xffb27a, sunI: 2.7, dir: [-.75, .34, .32], sky: 0x96a9d0, gnd: 0x54453a, hemi: .75, fog: 0xb08a86, fogD: .0062, win: .9, lamp: .7, rain: 0, wet: 0, exposure: 1.0, sat: 1.08 },
  night: { label: '雨の夜', top: 0x03060e, mid: 0x0a1020, hor: 0x1b2640, sun: 0x8fa6d8, sunI: .42, dir: [.35, .8, .28], sky: 0x34466e, gnd: 0x0e1015, hemi: .62, fog: 0x111a2c, fogD: .0125, win: 1.25, lamp: 1.25, rain: 1, wet: 1, exposure: 1.34, sat: 1.0 },
  morning: { label: '朝', top: 0x4f86c8, mid: 0xa9c8e4, hor: 0xf4e3c8, sun: 0xfff0d4, sunI: 3.1, dir: [.6, .48, .45], sky: 0xbcd4f4, gnd: 0x6e665a, hemi: 1.0, fog: 0xc4d3e2, fogD: .0042, win: .12, lamp: 0, rain: 0, wet: 0, exposure: .95, sat: 1.06 },
  day: { label: '昼', top: 0x3c74bd, mid: 0x8fb8e2, hor: 0xd8e6f0, sun: 0xfff6e6, sunI: 3.3, dir: [.3, .85, .4], sky: 0xc4dcff, gnd: 0x72685c, hemi: 1.05, fog: 0xbfd2e6, fogD: .0036, win: .06, lamp: 0, rain: 0, wet: 0, exposure: .92, sat: 1.05 },
};

export class Environment {
  constructor(renderer, scene) {
    this.renderer = renderer; this.scene = scene; this.time = null; this.spots = []; this.indoorBoxes = [];
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 }, cloud: { value: .5 } },
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top,mid,hor,sunC,sunD; uniform float night,cloud;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
void main(){ float y=max(d.y,0.); vec3 c=mix(hor,mid,smoothstep(0.,.16,y)); c=mix(c,top,smoothstep(.12,.6,y));
 float s=max(dot(d,normalize(sunD)),0.); c+=sunC*(pow(s,600.)*(night>.5?1.2:6.)+pow(s,12.)*(night>.5?.03:.22));
 vec2 q=d.xz/(y+.18)*1.6; float cl=smoothstep(.5,.82,fbm(q))*smoothstep(0.,.12,y)*cloud; c=mix(c,mix(hor*1.15,sunC*.9,pow(s,3.)*.6)*(night>.5?.55:1.),cl*.7);
 if(night>.5){ c+=vec3(.05,.035,.025)*pow(1.-y,6.); }
 gl_FragColor=vec4(c,1.); }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), this.skyMat); this.sky.frustumCulled = false; this.sky.renderOrder = -10; scene.add(this.sky);
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera; c.left = -22; c.right = 22; c.top = 22; c.bottom = -22; c.near = 1; c.far = 110;
    this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .04; this.sun.shadow.radius = 3; scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(this.hemi);
    scene.fog = new THREE.FogExp2(0x888888, .005);
    this.pool = []; for (let i = 0; i < 8; i++) { const l = new THREE.PointLight(0xffffff, 0, 8, 1.7); scene.add(l); this.pool.push(l); }
    this.pmrem = new THREE.PMREMGenerator(renderer); this.envs = {};
    this._rain(); this._t = 0;
  }
  _rain() {
    const N = 2600, r = rng(77), pos = new Float32Array(N * 6), seed = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const x = r() * 36 - 18, y = r() * 14, z = r() * 36 - 18, s = r(); for (let e = 0; e < 2; e++) { pos.set([x, y, z], (i * 2 + e) * 3); seed[i * 2 + e] = e + s * .001; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('end', new THREE.BufferAttribute(seed, 1));
    this.rainMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() }, amt: { value: 1 }, bmin: { value: Array.from({ length: 8 }, () => new THREE.Vector3(1, 1, 1)) }, bmax: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) } },
      vertexShader: `attribute float end; uniform float t; uniform vec3 eye; uniform vec3 bmin[8],bmax[8]; varying float a;
void main(){ vec3 p=position; vec3 w; w.x=eye.x+mod(p.x-eye.x+18.,36.)-18.; w.z=eye.z+mod(p.z-eye.z+18.,36.)-18.; w.y=mod(p.y-t*11.,14.);
 float e=step(.5,end); w.y+=e*.42; w.x+=e*.03; a=(1.-e*.8)*(1.-smoothstep(10.,18.,length(w.xz-eye.xz)));
 for(int i=0;i<8;i++){ if(all(greaterThan(w,bmin[i]))&&all(lessThan(w,bmax[i]))) a=0.; }
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: 'varying float a; uniform float amt; void main(){ if(a<=0.) discard; gl_FragColor=vec4(.62,.72,.9,a*.34*amt); }',
    });
    this.rain = new THREE.LineSegments(g, this.rainMat); this.rain.frustumCulled = false; this.rain.renderOrder = 5; this.scene.add(this.rain);
  }
  _makeEnv(name, preset) {
    const s = new THREE.Scene(), add = (color, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color })); m.material.color.multiplyScalar(k); m.position.set(x, y, z); s.add(m); };
    if (name === 'indoor') {
      s.add(new THREE.Mesh(new THREE.BoxGeometry(12, 6, 12), new THREE.MeshBasicMaterial({ color: 0x55585c, side: THREE.BackSide })));
      for (const x of [-3, 0, 3]) add(0xfff4e4, 3.4, x, 2.9, 0, 1.0, .05, 6);
      add(preset.hor, 1.2, 5.9, .5, -1, .05, 2, 4); add(0x8a7a68, .8, 0, -2.9, 0, 11, .05, 11);
    } else {
      const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), this.skyMat); s.add(sky);
      add(preset.gnd, .7, 0, -6, 0, 90, .1, 90);
      const r = rng(3); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; add(0x2b2e36, preset.rain ? .5 : 1, Math.cos(a) * 30, -2, Math.sin(a) * 30, 7, 6 + r() * 9, 7); if (preset.lamp) add(i % 3 ? 0xffc27a : 0x9fd4ff, 5 * preset.lamp, Math.cos(a) * 26, 1 + r() * 3, Math.sin(a) * 26, 1.2, .5, 1.2); }
    }
    return this.pmrem.fromScene(s, .03).texture;
  }
  setTime(name) {
    const p = TIMES[name]; this.time = name; this.preset = p;
    const u = this.skyMat.uniforms; u.top.value.setHex(p.top); u.mid.value.setHex(p.mid); u.hor.value.setHex(p.hor); u.sunC.value.setHex(p.sun); u.sunD.value.set(...p.dir); u.night.value = name === 'night' ? 1 : 0; u.cloud.value = name === 'night' ? .7 : .55;
    this.sun.color.setHex(p.sun); this.sun.intensity = p.sunI; this.dir = new THREE.Vector3(...p.dir).normalize();
    this.hemi.color.setHex(p.sky); this.hemi.groundColor.setHex(p.gnd); this.hemi.intensity = p.hemi;
    this.scene.fog.color.setHex(p.fog); this.scene.fog.density = p.fogD;
    this.envs[name] ||= { out: this._makeEnv('out', p), indoor: this._makeEnv('indoor', p) };
    this.rain.visible = !!p.rain; this.indoor = null;
    return p;
  }
  setIndoorBoxes(boxes) { const u = this.rainMat.uniforms; for (let i = 0; i < 8; i++) { const b = boxes[i]; if (b) { u.bmin.value[i].set(b.x0, -.1, b.z0); u.bmax.value[i].set(b.x1, b.h || 3.4, b.z1); } else { u.bmin.value[i].set(1, 1, 1); u.bmax.value[i].set(0, 0, 0); } } }
  update(dt, eye, indoor) {
    this._t += dt; this.rainMat.uniforms.t.value = this._t; this.rainMat.uniforms.eye.value.copy(eye);
    this.sky.position.copy(eye);
    // 影の範囲を視点に合わせて動かす（1テクセル単位で丸めてちらつきを防ぐ）
    const step = 44 / 2048, tx = Math.round(eye.x / step) * step, tz = Math.round(eye.z / step) * step;
    this.sun.target.position.set(tx, 0, tz); this.sun.position.copy(this.dir).multiplyScalar(55).add(this.sun.target.position);
    if (indoor !== this.indoor) { this.indoor = indoor; this.scene.environment = this.envs[this.time][indoor ? 'indoor' : 'out']; this.hemi.intensity = indoor ? .42 : this.preset.hemi; this.hemi.color.setHex(indoor ? 0xf2f0ec : this.preset.sky); this.hemi.groundColor.setHex(indoor ? 0xcbc6bc : this.preset.gnd); }
    // 近い順に点光源を割り当てる
    this._pick = (this._pick || 0) - dt;
    if (this._pick <= 0) {
      this._pick = .2;
      const list = this.spots.filter(s => (s.indoor || this.preset.lamp > 0) && !s.off).map(s => [(s.x - eye.x) ** 2 + (s.z - eye.z) ** 2, s]).sort((a, b) => a[0] - b[0]).slice(0, this.pool.length);
      this.pool.forEach((l, i) => { const e = list[i]; if (!e) { l.intensity = 0; l.userData.s = null; return; } const s = e[1]; l.userData.s = s; l.position.set(s.x, s.y, s.z); l.color.setHex(s.color); l.distance = s.d; });
    }
    for (const l of this.pool) { const s = l.userData.s; if (s) l.intensity = s.i * (s.indoor ? 2.6 : 9 * this.preset.lamp); }
  }
}
