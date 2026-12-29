// 仕上げ: 鏡の床、霧の光線(半分の解像度)、陰り(SSAO)、にじみ6段、階調。
// 床の反射は、床面で折り返した鏡カメラ(切り取り面なし・縮小版つき)。
import * as THREE from 'three';
import { U } from './glsl.js';
export function mirror(scale) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam = new THREE.PerspectiveCamera(), mat = new THREE.Matrix4(), B = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  const hidden = [], f = new THREE.Vector3(), u = new THREE.Vector3();
  return { rt, mat, setSize(w, h) { rt.setSize(Math.max(64, w * scale | 0), Math.max(64, h * scale | 0)); },
    render(r, scene, camera, beams) {
      f.set(0, 0, -1).applyQuaternion(camera.quaternion); u.set(0, 1, 0).applyQuaternion(camera.quaternion); const p = camera.position;
      cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      cam.position.set(p.x, -p.y, p.z); cam.up.set(u.x, -u.y, u.z); cam.lookAt(p.x + f.x, -(p.y + f.y), p.z + f.z); cam.updateMatrixWorld();
      mat.copy(B).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      hidden.length = 0; scene.traverse(o => { if (o.userData.noReflect && o.visible) { hidden.push(o); o.visible = false; } });
      U.uClip.value = 1; const px = U.uPx.value; U.uPx.value = px / scale; beams.u.uHasD.value = 0;
      rt.texture.generateMipmaps = false; r.setRenderTarget(rt); r.clear(); r.render(scene, cam); rt.texture.generateMipmaps = true; r.render(beams.scene, cam);
      U.uClip.value = 0; U.uPx.value = px; for (const o of hidden) o.visible = true;
    } };
}
const VS = 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), HEAD = 'precision highp float;in vec2 vUv;out highp vec4 o;\n';
function pass(fs, un, blend) { const u = {}; for (const k in un) u[k] = { value: un[k] };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: HEAD + fs, uniforms: u, depthTest: false, depthWrite: false, ...(blend ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : {}) });
  const s = new THREE.Scene(), q = new THREE.Mesh(tri, m); q.frustumCulled = false; s.add(q); return { m, s, u }; }
const V2 = () => new THREE.Vector2();
export class Post {
  constructor(r, ao) {
    this.r = r; this.aoOn = ao;
    this.first = pass(`uniform sampler2D t,tB;uniform vec2 px;
void main(){vec3 c=vec3(0.);float W=0.;for(int i=0;i<4;i++){vec2 q=vUv+(vec2(float(i&1),float(i>>1))-.5)*px*2.;vec3 s=texture(t,q).rgb+texture(tB,q).rgb;if(any(isnan(s))||any(isinf(s)))s=vec3(0.);s=min(s,vec3(24.));float w=1./(1.+max(s.r,max(s.g,s.b))*.35);c+=s*w;W+=w;}
c/=W;float l=max(c.r,max(c.g,c.b));float k=clamp((l-.55)/1.1,0.,1.);o=vec4(c*k*k,1.);}`, { t: null, tB: null, px: V2() });
    this.down = pass(`uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture(t,vUv).rgb*4.;c+=texture(t,vUv+px*vec2(1.,1.)).rgb+texture(t,vUv+px*vec2(-1.,1.)).rgb+texture(t,vUv+px*vec2(1.,-1.)).rgb+texture(t,vUv-px).rgb;o=vec4(c/8.,1.);}`, { t: null, px: V2() });
    this.up = pass(`uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture(t,vUv).rgb*4.;for(int i=0;i<4;i++){float a=float(i)*1.5708;vec2 d=vec2(cos(a),sin(a));c+=texture(t,vUv+px*d).rgb*2.+texture(t,vUv+px*vec2(d.x-d.y,d.x+d.y)).rgb;}o=vec4(c/16.*k,1.);}`, { t: null, px: V2(), k: 1 }, true);
    this.ao = pass(`uniform highp sampler2D tD;uniform mat4 uIP,uP;uniform vec2 px;
vec3 vp(vec2 u){vec4 p=uIP*vec4(u*2.-1.,texture(tD,u).r*2.-1.,1.);return p.xyz/p.w;}
void main(){vec3 p=vp(vUv);if(-p.z>60.){o=vec4(1.);return;}
vec3 a=vp(vUv+vec2(px.x,0.))-p,a2=p-vp(vUv-vec2(px.x,0.)),b=vp(vUv+vec2(0.,px.y))-p,b2=p-vp(vUv-vec2(0.,px.y));if(abs(a2.z)<abs(a.z))a=a2;if(abs(b2.z)<abs(b.z))b=b2;vec3 n=normalize(cross(a,b));
float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,R=mix(.35,.8,clamp(-p.z/30.,0.,1.)),oc=0.;
for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,th=float(i)*2.39996+j;vec3 q=p+(vec3(cos(th),sin(th),0.)*sqrt(f)+n*.35)*R;vec4 c=uP*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;vec3 s=vp(u);vec3 d=s-p;float l=length(d);oc+=max(0.,dot(d/max(l,1e-3),n)-.12)*smoothstep(R*1.6,R*.3,l);}
o=vec4(vec3(clamp(1.-oc/12.*2.6,0.,1.)),1.);}`, { tD: null, uIP: new THREE.Matrix4(), uP: new THREE.Matrix4(), px: V2() });
    this.comp = pass(`uniform sampler2D t,tB,tG,tA;uniform vec2 px,uRes;uniform float ex,uT,uAO,uFade;uniform vec3 uDeep;
vec3 tone(vec3 x){ // 色味を保ったまま明るい所をまとめ、強い光だけ白へ
 float m=max(max(x.r,x.g),max(x.b,1e-4));vec3 h=x/m;float y=1.-exp(-m*1.05);vec3 a=h*y,b=1.-exp(-x*1.05);vec3 c=mix(a,b,.55);float w=smoothstep(3.2,13.,m);return mix(c,vec3(1.),w*.78);}
void main(){vec3 c=texture(t,vUv).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0.);
 if(uAO>.5){float ao=0.;for(int i=0;i<4;i++)ao+=texture(tA,vUv+(vec2(float(i&1),float(i>>1))-.5)*px*2.).r;ao*=.25;float l=max(c.r,max(c.g,c.b));c*=mix(ao,1.,smoothstep(.25,1.1,l));}
 vec3 b=vec3(0.);for(int i=0;i<4;i++)b+=texture(tB,vUv+(vec2(float(i&1),float(i>>1))-.5)*px*1.5).rgb;b*=.25;if(any(isnan(b)))b=vec3(0.);
 c=c+b;vec3 g=texture(tG,vUv).rgb;if(any(isnan(g)))g=vec3(0.);c+=g*.15;
 vec2 q=vUv-.5;c*=1.-dot(q,q)*.42;c*=ex;
 if(!(c.r>=0.&&c.g>=0.&&c.b>=0.&&c.r+c.g+c.b<6e4))c=vec3(0.);c=tone(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.06);c=max(c,0.);
 c+=uDeep*.012*(1.-l);c=mix(c,c*c*(3.-2.*c),.42);
 c=mix(1.055*pow(c,vec3(1./2.4))-.055,c*12.92,step(c,vec3(.0031308)));
 vec2 s=gl_FragCoord.xy+fract(uT*7.)*91.;float n=fract(52.9829189*fract(dot(s,vec2(.06711056,.00583715))))-.5;c+=n*(1.6+2.4*(1.-l))/255.;
 o=vec4(c*uFade,1.);}`, { t: null, tB: null, tG: null, tA: null, px: V2(), uRes: V2(), ex: 1, uT: 0, uAO: 0, uFade: 1, uDeep: U.uDeep.value });
  }
  setSize(w, h, samples, half) {
    for (const k of this.all || []) k.dispose(); const H = { type: THREE.HalfFloatType, depthBuffer: false }, RT = (d, o = H) => new THREE.WebGLRenderTarget(Math.max(2, Math.ceil(w / d)), Math.max(2, Math.ceil(h / d)), o);
    this.rt = RT(1, { type: THREE.HalfFloatType, samples }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.beam = RT(half); this.aoRT = this.aoOn ? RT(2, { depthBuffer: false }) : null; this.mip = [2, 4, 8, 16, 32, 64].map(d => RT(d)); this.all = [this.rt, this.beam, ...this.mip, ...(this.aoRT ? [this.aoRT] : [])]; this.w = w; this.h = h;
  }
  draw(p, t, clear = true) { const r = this.r; r.setRenderTarget(t); if (clear) r.clear(true, false, false); r.render(p.s, cam); }
  render(scene, camera, beams, ex, fade) {
    const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    const D = this.rt.depthTexture; beams.u.tD.value = D; beams.u.uHasD.value = 1; beams.u.uRes.value.set(this.beam.width, this.beam.height); beams.u.uInv.value.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse).invert();
    r.setRenderTarget(this.beam); r.clear(); r.render(beams.scene, camera);
    if (this.aoRT) { const u = this.ao.u; u.tD.value = D; u.uP.value.copy(camera.projectionMatrix); u.uIP.value.copy(camera.projectionMatrixInverse); u.px.value.set(1 / this.w, 1 / this.h); this.draw(this.ao, this.aoRT); }
    const M = this.mip; this.first.u.t.value = this.rt.texture; this.first.u.tB.value = this.beam.texture; this.first.u.px.value.set(1 / this.w, 1 / this.h); this.draw(this.first, M[0]);
    for (let i = 1; i < M.length; i++) { this.down.u.t.value = M[i - 1].texture; this.down.u.px.value.set(1 / M[i - 1].width, 1 / M[i - 1].height); this.draw(this.down, M[i]); }
    for (let i = M.length - 1; i > 0; i--) { this.up.u.t.value = M[i].texture; this.up.u.px.value.set(1 / M[i].width, 1 / M[i].height); this.up.u.k.value = i > 3 ? .62 : .85; this.draw(this.up, M[i - 1], false); }
    const u = this.comp.u; u.t.value = this.rt.texture; u.tB.value = this.beam.texture; u.tG.value = M[0].texture; u.tA.value = this.aoRT?.texture || null; u.uAO.value = this.aoRT ? 1 : 0; u.px.value.set(1 / this.beam.width, 1 / this.beam.height); u.ex.value = ex; u.uT.value = U.uT.value; u.uFade.value = fade; this.draw(this.comp, null);
  }
}
export function shadow(r, props) { // 中央の光が足もとの機材に落とす影
  const S = 1024, rt = new THREE.WebGLRenderTarget(S, S), d = rt.depthTexture = new THREE.DepthTexture(S, S, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
  const c = new THREE.PerspectiveCamera(34, 1, 8, 60), sc = new THREE.Scene(), m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); c.position.copy(U.uKeyP.value); c.lookAt(0, 0, -4); c.updateMatrixWorld();
  for (const g of props) { const x = new THREE.Mesh(g.geometry, m); x.frustumCulled = false; sc.add(x); }
  const uSM = { value: new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse) };
  r.setRenderTarget(rt); r.clear(); r.render(sc, c); r.setRenderTarget(null); return { tS: { value: d }, uSM };
}
