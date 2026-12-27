// 自前の後処理:深度から AO・高さ霧・光の筋・にじみ・色調整。葉の透過(alphaTest)にも正しく効く。
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const COMMON = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tDepth;
uniform mat4 invProj; uniform mat4 invView; uniform float near, far;
vec3 viewPos(vec2 uv){ float d=texture2D(tDepth,uv).x; vec4 p=invProj*vec4(uv*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
`;

function mat(fs, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
}

export class Post {
  constructor(renderer, quality) {
    this.r = renderer;
    this.q = quality;
    this.quad = new FullScreenQuad();
    this.size = new THREE.Vector2();
    const camU = () => ({ tDepth: { value: null }, invProj: { value: new THREE.Matrix4() }, invView: { value: new THREE.Matrix4() }, near: { value: 0.08 }, far: { value: 600 } });

    this.aoMat = mat(COMMON + `
      uniform mat4 proj; uniform vec2 res; uniform float radius;
      void main(){
        float d=texture2D(tDepth,vUv).x; if(d>=0.99999){ gl_FragColor=vec4(1.); return; }
        vec3 P=viewPos(vUv);
        vec2 px=1./res;
        vec3 px1=viewPos(vUv+vec2(px.x,0.))-P, px0=P-viewPos(vUv-vec2(px.x,0.));
        vec3 py1=viewPos(vUv+vec2(0.,px.y))-P, py0=P-viewPos(vUv-vec2(0.,px.y));
        vec3 dx=abs(px1.z)<abs(px0.z)?px1:px0, dy=abs(py1.z)<abs(py0.z)?py1:py0;
        vec3 N=normalize(cross(dx,dy));
        float ang=hash12(gl_FragCoord.xy)*6.2831;
        float rr=radius*proj[1][1]*0.5/max(-P.z,0.1);
        rr=min(rr,0.12);
        float occ=0.;
        const int S=SAMPLES;
        for(int i=0;i<S;i++){
          float t=(float(i)+0.6)/float(S);
          float a=ang+float(i)*2.39996;
          vec2 o=vec2(cos(a),sin(a))*rr*t*vec2(res.y/res.x,1.);
          vec3 Q=viewPos(vUv+o)-P;
          float l=length(Q);
          occ+=max(0.,dot(Q/(l+1e-4),N)-0.12)*(1.-smoothstep(radius*0.6,radius*1.6,l));
        }
        occ=clamp(occ/float(S)*2.2,0.,1.);
        gl_FragColor=vec4(1.-occ,-P.z,0.,1.);
      }`, { ...camU(), proj: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, radius: { value: 0.6 } });
    this.aoMat.defines = { SAMPLES: quality === 'high' ? 14 : 8 };

    this.blurMat = mat(`
      precision highp float; varying vec2 vUv; uniform sampler2D tex; uniform vec2 dir;
      void main(){
        vec4 c=texture2D(tex,vUv); float z=c.g; float s=c.r, w=1.;
        for(int i=-3;i<=3;i++){ if(i==0) continue; vec4 q=texture2D(tex,vUv+dir*float(i));
          float k=exp(-float(i*i)/8.)*exp(-abs(q.g-z)/(0.05+z*0.02)); s+=q.r*k; w+=k; }
        gl_FragColor=vec4(s/w,z,0.,1.);
      }`, { tex: { value: null }, dir: { value: new THREE.Vector2() } });

    this.downMat = mat(`
      precision highp float; varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform float thr;
      vec3 f(vec2 o){ vec3 c=texture2D(tex,vUv+o*px).rgb; c=min(c,vec3(40.)); if(thr>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(0.,l-thr)/(l+1e-4);} return c; }
      void main(){
        vec3 s=f(vec2(0.))*4.+f(vec2(1.,1.))+f(vec2(-1.,1.))+f(vec2(1.,-1.))+f(vec2(-1.,-1.));
        gl_FragColor=vec4(s/8.,1.);
      }`, { tex: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 0 } });

    this.upMat = mat(`
      precision highp float; varying vec2 vUv; uniform sampler2D tex; uniform vec2 px;
      void main(){
        vec3 s=vec3(0.);
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.); s+=texture2D(tex,vUv+vec2(x,y)*px).rgb*w; }
        gl_FragColor=vec4(s/16.,1.);
      }`, { tex: { value: null }, px: { value: new THREE.Vector2() } });
    this.upMat.blending = THREE.AdditiveBlending; this.upMat.transparent = true;

    this.raysMat = mat(COMMON + `
      uniform sampler2D tex; uniform vec2 sun; uniform float vis;
      void main(){
        vec2 d=(sun-vUv)/32.; vec2 uv=vUv+d*hash12(gl_FragCoord.xy); float s=0., w=1.;
        for(int i=0;i<32;i++){
          if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){ float z=texture2D(tDepth,uv).x; if(z>=0.99999) s+=w*exp(-length((uv-sun)*vec2(1.7,1.))*3.5); }
          uv+=d; w*=0.96;
        }
        gl_FragColor=vec4(vec3(s/14.*vis),1.);
      }`, { ...camU(), tex: { value: null }, sun: { value: new THREE.Vector2() }, vis: { value: 0 } });

    this.finalMat = mat(COMMON + `
      uniform sampler2D tColor, tAO, tBloom, tRays;
      uniform vec3 sunDir, sunColor, fogColor, fogSun;
      uniform float fogDensity, fogHeight, fogBase, exposure, bloomK, raysK, aoK, vignette, sat, contrast, time, fade, hitFlash, skyFog;
      uniform vec3 lift, gain;
      vec3 aces(vec3 x){ // ACES fitted
        const mat3 I=mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
        const mat3 O=mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
        vec3 v=I*x; vec3 a=v*(v+0.0245786)-0.000090537; vec3 b=v*(0.983729*v+0.4329510)+0.238081; return clamp(O*(a/b),0.,1.);
      }
      void main(){
        vec3 c=texture2D(tColor,vUv).rgb;
        float d=texture2D(tDepth,vUv).x;
        vec3 vp=viewPos(vUv);
        float sky=step(0.99999,d);
        #ifdef USE_AO
        c*=mix(1.,texture2D(tAO,vUv).r,aoK*(1.-sky));
        #endif
        vec3 wp=(invView*vec4(vp,1.)).xyz; vec3 cam=invView[3].xyz;
        vec3 ray=wp-cam; float dist=min(length(ray),400.); vec3 rd=normalize(ray);
        // 高さ霧
        float h0=cam.y-fogBase, k=fogHeight;
        float dy=rd.y*dist;
        float integ=abs(dy)<0.01? exp(-h0*k)*dist : exp(-h0*k)*(1.-exp(-dy*k))/(k*rd.y);
        float f=1.-exp(-max(integ,0.)*fogDensity);
        float s=pow(max(dot(rd,sunDir),0.),8.);
        vec3 fc=mix(fogColor,fogSun,s);
        c=mix(c,fc,f*mix(1.,skyFog,sky));
        #ifdef USE_RAYS
        c+=texture2D(tRays,vUv).rgb*sunColor*raysK;
        #endif
        c+=texture2D(tBloom,vUv).rgb*bloomK;
        c*=exposure;
        c=aces(c*0.85);
        c=pow(c,vec3(1./2.2));
        float l=dot(c,vec3(.299,.587,.114));
        c=mix(vec3(l),c,sat);
        c=(c-0.5)*contrast+0.5;
        c=c*gain+lift*(1.-c);
        vec2 q=vUv-0.5;
        c*=1.-vignette*smoothstep(0.25,0.9,length(q*vec2(1.25,1.)));
        c=mix(c,vec3(0.75,0.08,0.05),hitFlash*smoothstep(0.15,0.75,length(q)));
        c+=(hash12(gl_FragCoord.xy+fract(time)*61.)-0.5)/110.;
        gl_FragColor=vec4(c*(1.-fade),1.);
      }`, {
      ...camU(), tColor: { value: null }, tAO: { value: null }, tBloom: { value: null }, tRays: { value: null },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color(1, 1, 1) },
      fogColor: { value: new THREE.Color(0.5, 0.6, 0.7) }, fogSun: { value: new THREE.Color(1, 0.8, 0.6) },
      fogDensity: { value: 0 }, fogHeight: { value: 0.08 }, fogBase: { value: 0 }, skyFog: { value: 0.2 },
      exposure: { value: 1 }, bloomK: { value: 0.35 }, raysK: { value: 0.3 }, aoK: { value: 0.85 },
      vignette: { value: 0.28 }, sat: { value: 1 }, contrast: { value: 1 }, time: { value: 0 }, fade: { value: 0 }, hitFlash: { value: 0 },
      lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) },
    });
    this.finalMat.defines = {};
    if (quality !== 'low') { this.finalMat.defines.USE_AO = 1; this.finalMat.defines.USE_RAYS = 1; }
    this.targets = null;
  }

  setSize(w, h) {
    if (this.size.x === w && this.size.y === h) return;
    this.size.set(w, h);
    this.disposeTargets();
    const hf = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.q === 'high' ? 4 : this.q === 'medium' ? 2 : 0 });
    main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1);
    const t = { main, ao: new THREE.WebGLRenderTarget(hw, hh, hf), ao2: new THREE.WebGLRenderTarget(hw, hh, hf), rays: new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), hf), bloom: [] };
    let bw = hw, bh = hh;
    for (let i = 0; i < 5; i++) { t.bloom.push(new THREE.WebGLRenderTarget(Math.max(2, bw), Math.max(2, bh), hf)); bw >>= 1; bh >>= 1; }
    this.targets = t;
  }

  disposeTargets() {
    const t = this.targets; if (!t) return;
    t.main.depthTexture.dispose(); t.main.dispose(); t.ao.dispose(); t.ao2.dispose(); t.rays.dispose(); t.bloom.forEach(b => b.dispose());
    this.targets = null;
  }

  pass(material, target) {
    this.r.setRenderTarget(target);
    this.quad.material = material;
    this.quad.render(this.r);
  }

  render(scene, camera, env, overlayScene, overlayCam, time) {
    const r = this.r, t = this.targets;
    r.setRenderTarget(t.main);
    r.clear();
    r.render(scene, camera);

    const setCam = u => {
      u.tDepth.value = t.main.depthTexture;
      u.invProj.value.copy(camera.projectionMatrixInverse);
      u.invView.value.copy(camera.matrixWorld);
    };
    const f = this.finalMat.uniforms;
    if (this.q !== 'low') {
      const u = this.aoMat.uniforms; setCam(u);
      u.proj.value.copy(camera.projectionMatrix); u.res.value.set(t.ao.width, t.ao.height); u.radius.value = env.aoRadius ?? 0.6;
      this.pass(this.aoMat, t.ao);
      this.blurMat.uniforms.tex.value = t.ao.texture; this.blurMat.uniforms.dir.value.set(1 / t.ao.width, 0); this.pass(this.blurMat, t.ao2);
      this.blurMat.uniforms.tex.value = t.ao2.texture; this.blurMat.uniforms.dir.value.set(0, 1 / t.ao.height); this.pass(this.blurMat, t.ao);
      // 光の筋
      const sp = this._sp || (this._sp = new THREE.Vector3());
      sp.copy(env.sunDir).multiplyScalar(300).add(camera.position).project(camera);
      const fwd = this._fw || (this._fw = new THREE.Vector3());
      camera.getWorldDirection(fwd);
      const vis = Math.max(0, fwd.dot(env.sunDir)) * (env.rays ?? 0);
      const ru = this.raysMat.uniforms; setCam(ru);
      ru.sun.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5); ru.vis.value = vis;
      this.pass(this.raysMat, t.rays);
    }
    // にじみ
    let src = t.main.texture;
    for (let i = 0; i < t.bloom.length; i++) {
      const u = this.downMat.uniforms;
      u.tex.value = src; u.px.value.set(1 / t.bloom[i].width, 1 / t.bloom[i].height); u.thr.value = i === 0 ? (env.bloomThr ?? 1.1) : 0;
      this.pass(this.downMat, t.bloom[i]); src = t.bloom[i].texture;
    }
    r.autoClear = false;
    for (let i = t.bloom.length - 1; i > 0; i--) {
      const u = this.upMat.uniforms;
      u.tex.value = t.bloom[i].texture; u.px.value.set(1 / t.bloom[i].width, 1 / t.bloom[i].height);
      this.pass(this.upMat, t.bloom[i - 1]);
    }
    r.autoClear = true;

    setCam(f);
    f.tColor.value = t.main.texture; f.tAO.value = t.ao.texture; f.tBloom.value = t.bloom[0].texture; f.tRays.value = t.rays.texture;
    f.sunDir.value.copy(env.sunDir); f.sunColor.value.copy(env.sunColor);
    f.fogColor.value.copy(env.fogColor); f.fogSun.value.copy(env.fogSun);
    f.fogDensity.value = env.fogDensity; f.fogHeight.value = env.fogHeight; f.fogBase.value = env.fogBase ?? 0; f.skyFog.value = env.skyFog ?? 0.15;
    f.exposure.value = env.exposure; f.bloomK.value = (env.bloom ?? 0.35) / t.bloom.length; f.raysK.value = env.raysK ?? 0.6;
    f.sat.value = env.sat ?? 1; f.contrast.value = env.contrast ?? 1.04;
    f.lift.value.fromArray(env.lift || [0, 0, 0]); f.gain.value.fromArray(env.gain || [1, 1, 1]);
    f.vignette.value = env.vignette ?? 0.28; f.time.value = time;
    this.pass(this.finalMat, null);
    if (overlayScene) {
      r.autoClear = false; r.clearDepth();
      r.render(overlayScene, overlayCam);
      r.autoClear = true;
    }
  }
}
