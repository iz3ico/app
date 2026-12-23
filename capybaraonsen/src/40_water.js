/* ---------- 湯面：波紋の計算・映り込み・屈折 ---------- */
const WT = { x0: -5.3, x1: 5.3, z0: -4.0, z1: 4.0, drops: [], n: 12 };
const GLSL_POOL = `
float poolSDF(vec2 p){ vec2 q=p/vec2(${POOL.rx.toFixed(3)},${POOL.rz.toFixed(3)}); float a=atan(q.y,q.x);
  float w=1.+.075*sin(3.*a+1.1)+.05*sin(5.*a+2.4)+.025*sin(9.*a);
  return (length(q)-w)*mix(${POOL.rx.toFixed(3)},${POOL.rz.toFixed(3)},abs(sin(a))); }
`;
function drop(x, z, strength, radius = .12) { if (WT.drops.length < 40) WT.drops.push([x, z, radius, strength]); }
const quadGeo = new THREE.BufferGeometry();
quadGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const QUAD_VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
function quadPass(mat, target) { const m = quadPass.mesh ||= new THREE.Mesh(quadGeo); m.material = mat; m.frustumCulled = false; renderer.setRenderTarget(target); renderer.render(m, quadCam); }
function initRipples() {
  const mk = () => new THREE.WebGLRenderTarget(256, 192, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  WT.a = mk(); WT.b = mk();
  WT.sim = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
    uniforms: { t: { value: null }, d: { value: Array.from({ length: WT.n }, () => new THREE.Vector4(0, 0, .1, 0)) } }, vertexShader: QUAD_VS,
    fragmentShader: `uniform sampler2D t; uniform vec4 d[${WT.n}]; varying vec2 vUv; ${GLSL_POOL}
      void main(){ vec2 px=vec2(1./256.,1./192.); vec2 w=vec2(mix(${WT.x0.toFixed(2)},${WT.x1.toFixed(2)},vUv.x), mix(${WT.z0.toFixed(2)},${WT.z1.toFixed(2)},vUv.y));
        vec4 c=texture2D(t,vUv);
        float avg=(texture2D(t,vUv+vec2(px.x,0.)).r+texture2D(t,vUv-vec2(px.x,0.)).r+texture2D(t,vUv+vec2(0.,px.y)).r+texture2D(t,vUv-vec2(0.,px.y)).r)*.25;
        float h=(c.r+(avg-c.r)*1.85+(c.r-c.g)*.985)*.997;
        for(int i=0;i<${WT.n};i++){ float r=length(w-d[i].xy)/d[i].z; if(r<1.) h+=d[i].w*(.5+.5*cos(r*3.14159)); }
        h*=step(poolSDF(w),.05);
        gl_FragColor=vec4(h,c.r,0.,1.); }` });
}
function stepRipples() {
  const d = WT.sim.uniforms.d.value;
  for (let i = 0; i < WT.n; i++) { const s = WT.drops.shift(); if (s) d[i].set(s[0], s[1], s[2], s[3]); else d[i].w = 0; }
  WT.sim.uniforms.t.value = WT.a.texture; quadPass(WT.sim, WT.b); [WT.a, WT.b] = [WT.b, WT.a];
}

const MIRROR = { cam: new THREE.PerspectiveCamera(), tm: new THREE.Matrix4(), rt: null };
let waterMesh, waterMat;
function buildWater() {
  const g = new THREE.PlaneGeometry(WT.x1 - WT.x0, WT.z1 - WT.z0, 1, 1); g.rotateX(-PI / 2);
  waterMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false,
    uniforms: { time: U.time, sun: U.sun, tScene: { value: null }, tDepth: { value: null }, tRefl: { value: null }, tRip: { value: null }, texMat: { value: MIRROR.tm },
      res: { value: new THREE.Vector2() }, near: { value: camera.near }, far: { value: camera.far }, lampP: { value: [] } },
    defines: { NL: STRUCT.lamps.length },
    vertexShader: `uniform mat4 texMat; varying vec3 vW; varying vec4 vR; varying float vZ;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vR=texMat*w; vec4 mv=viewMatrix*w; vZ=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float time, near, far; uniform vec3 sun; uniform sampler2D tScene, tDepth, tRefl, tRip; uniform vec2 res; uniform vec3 lampP[NL];
      varying vec3 vW; varying vec4 vR; varying float vZ; ${GLSL_NOISE} ${GLSL_POOL}
      float sdist(vec2 uv){ float d=texture2D(tDepth,uv).r; return near*far/(far-d*(far-near)); }
      float wav(vec2 p){ return n3(vec3(p*2.1,time*.42))*.6+n3(vec3(p*5.3+7.,time*.7))*.28+n3(vec3(p*13.+3.,time*1.15))*.12; }
      void main(){
        float sd=poolSDF(vW.xz); if(sd>.30) discard;
        vec2 suv=gl_FragCoord.xy/res;
        float ray=length(vW-cameraPosition)/vZ;
        float thick=(sdist(suv)-vZ)*ray; if(thick<-.012) discard;
        vec2 ruv=(vW.xz-vec2(${WT.x0.toFixed(2)},${WT.z0.toFixed(2)}))/vec2(${(WT.x1 - WT.x0).toFixed(2)},${(WT.z1 - WT.z0).toFixed(2)});
        vec2 e=vec2(1./256.,0.); vec2 f=vec2(0.,1./192.);
        float hx=texture2D(tRip,ruv+e).r-texture2D(tRip,ruv-e).r, hz=texture2D(tRip,ruv+f).r-texture2D(tRip,ruv-f).r;
        float ee=.04; float wx=wav(vW.xz+vec2(ee,0.))-wav(vW.xz-vec2(ee,0.)), wz=wav(vW.xz+vec2(0.,ee))-wav(vW.xz-vec2(0.,ee));
        vec3 n=normalize(vec3(-hx*3.2-wx*.34, 1., -hz*3.2-wz*.34));
        vec3 v=normalize(cameraPosition-vW);
        vec2 off=n.xz*.028*clamp(thick*2.5,0.,1.);
        vec2 uv2=suv+vec2(off.x,-off.y); float t2=(sdist(uv2)-vZ)*ray; if(t2<0.){ uv2=suv; t2=thick; }
        vec3 bed=texture2D(tScene,uv2).rgb;
        float depth=t2*max(v.y,.25);   // 垂直の深さ
        // ゆれる光の網
        vec3 bw=vW-v*t2; float ca=pow(1.-abs(n3(vec3(bw.xz*3.4+n.xz*.6,time*.55))-.5)*2.,8.)+pow(1.-abs(n3(vec3(bw.xz*6.1+3.,time*.8))-.5)*2.,10.)*.6;
        bed*=1.+ca*.7*smoothstep(.02,.2,depth)*exp(-depth*1.4);
        vec3 tr=exp(-vec3(1.9,.72,.86)*t2*.78);
        vec3 milk=vec3(.052,.150,.128);
        vec3 col=bed*tr+milk*(1.-exp(-t2*1.05));
        vec2 m=vR.xy/vR.w+n.xz*vec2(.05,.09);
        vec3 refl=texture2D(tRefl,clamp(m,.002,.998)).rgb;
        float fr=.045+.955*pow(1.-clamp(dot(n,v),0.,1.),4.);
        col=mix(col,refl,clamp(fr*1.15+.035,0.,.92));
        // 夕日と灯りのきらめき
        vec3 h=normalize(sun+v); col+=vec3(1.,.74,.42)*pow(max(dot(n,h),0.),420.)*3.2;
        for(int i=0;i<NL;i++){ vec3 l=lampP[i]-vW; float d=length(l); h=normalize(l/d+v); col+=vec3(1.,.55,.2)*pow(max(dot(n,h),0.),230.)*2.4/(1.+d*.35); }
        col+=vec3(.85,.9,.8)*clamp(length(vec2(hx,hz))*2.0,0.,.16);
        // 体や岩にふれる所の、うすい泡のふち
        float edge=(1.-smoothstep(.0,.055,thick))*smoothstep(.42,.85,n3(vec3(vW.xz*19.,time*.9)));
        col=mix(col,vec3(.55,.62,.55),edge*.28);
        float a=smoothstep(-.012,.012,thick);
        gl_FragColor=vec4(col,a); }` });
  waterMat.uniforms.lampP.value = STRUCT.lamps.map(l => l.position);
  waterMesh = new THREE.Mesh(g, waterMat); waterMesh.position.set((WT.x0 + WT.x1) / 2, 0, (WT.z0 + WT.z1) / 2);
  waterMesh.layers.set(LAYER_FX); waterMesh.renderOrder = 1; waterMesh.frustumCulled = false; scene.add(waterMesh);
}
/* 水面を鏡にした視点（手前の切断面を水面に合わせる） */
const _m = { n: V3(0, 1, 0), o: V3(), cp: V3(), view: V3(), look: V3(), tgt: V3(), rot: new THREE.Matrix4(), plane: new THREE.Plane(), clip: new THREE.Vector4(), q: new THREE.Vector4() };
function updateMirror() {
  const r = _m, vc = MIRROR.cam;
  r.cp.setFromMatrixPosition(camera.matrixWorld);
  r.view.subVectors(r.o, r.cp).reflect(r.n).negate().add(r.o);
  r.rot.extractRotation(camera.matrixWorld);
  r.look.set(0, 0, -1).applyMatrix4(r.rot).add(r.cp);
  r.tgt.subVectors(r.o, r.look).reflect(r.n).negate().add(r.o);
  vc.position.copy(r.view); vc.up.set(0, 1, 0).applyMatrix4(r.rot).reflect(r.n); vc.lookAt(r.tgt);
  vc.far = camera.far; vc.near = camera.near; vc.updateMatrixWorld(); vc.projectionMatrix.copy(camera.projectionMatrix);
  MIRROR.tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  r.plane.setFromNormalAndCoplanarPoint(r.n, V3(0, -.015, 0)).applyMatrix4(vc.matrixWorldInverse);
  r.clip.set(r.plane.normal.x, r.plane.normal.y, r.plane.normal.z, r.plane.constant);
  const pm = vc.projectionMatrix.elements;
  r.q.set((Math.sign(r.clip.x) + pm[8]) / pm[0], (Math.sign(r.clip.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]);
  r.clip.multiplyScalar(2 / r.clip.dot(r.q));
  pm[2] = r.clip.x; pm[6] = r.clip.y; pm[10] = r.clip.z + 1; pm[14] = r.clip.w;
  renderer.setRenderTarget(MIRROR.rt); renderer.clear(); renderer.render(scene, vc);
}
