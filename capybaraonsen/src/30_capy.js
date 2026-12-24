/* ---------- カピバラ（原画どおりの、まんまるなぬいぐるみ） ----------
   体の座標：底が y=0、高さ 1、正面が +z。顔は模様として体に直接描くので、ぷよぷよしてもずれない */
const PROFILE = [[0, 0], [0, .46], [.022, .66], [.065, .79], [.13, .885], [.25, .97], [.39, 1.0], [.52, .982], [.65, .915], [.76, .815], [.86, .665], [.93, .475], [.982, .255], [1, 0]];
const RMAX = .625;
const profCurve = new THREE.SplineCurve(PROFILE.map(([y, r]) => new THREE.Vector2(r * RMAX, y)));
function surfPoint(v, phi, out) {
  const p = profCurve.getPoint(v); const r = Math.max(0, p.x), y = clamp(p.y, 0, 1), c = Math.cos(phi);
  return out.set(Math.sin(phi) * r, y, c * r * (c > 0 ? .9 : 1.02));
}
function mergeParts(list) {
  const pos = [], nrm = [], part = [], idx = [];
  for (const [g, id] of list) { const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nrm.push(n.getX(i), n.getY(i), n.getZ(i)); part.push(id); }
    const ix = g.index ? g.index.array : [...Array(p.count).keys()]; for (const k of ix) idx.push(k + base); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx); return g;
}
const EAR = { x: .262, y: .945, z: .03, r: .083 };
function capyGeometry() {
  const nu = MOBILE ? 72 : 96, nv = MOBILE ? 56 : 72, pos = [], idx = [], v = V3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { surfPoint(j / nv, i / nu * TAU + PI, v); pos.push(v.x, v.y, v.z); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setIndex(idx); body.computeVertexNormals();
  // 継ぎ目の法線をそろえる
  const n = body.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; const x = (n.getX(a) + n.getX(b)) / 2, y = (n.getY(a) + n.getY(b)) / 2, z = (n.getZ(a) + n.getZ(b)) / 2;
    n.setXYZ(a, x, y, z); n.setXYZ(b, x, y, z); }
  for (let i = 0; i <= nu; i++) { n.setXYZ(i, 0, -1, 0); n.setXYZ(nv * (nu + 1) + i, 0, 1, 0); }
  const parts = [[body, 0]];
  for (const s of [-1, 1]) { const e = new THREE.SphereGeometry(EAR.r, 26, 20); e.scale(1.02, 1, .8); e.translate(s * EAR.x, EAR.y, EAR.z); parts.push([e, s < 0 ? 1 : 2]);
    const f = new THREE.SphereGeometry(.088, 24, 18); f.scale(1.08, .78, 1.3); f.translate(s * .225, .05, .425); parts.push([f, s < 0 ? 3 : 4]); }
  return mergeParts(parts);
}

/* 変形：呼吸・つぶれ・首をまわす・うなずく・もたれる（頂点シェーダーと JS で同じ式） */
const DEFORM_GLSL = `
uniform vec4 uA;   // x:呼吸 y:つぶれ伸び z:首まわし w:うなずき
uniform vec4 uB;   // x:もたれ y:左耳 z:右耳 w:足の位相
uniform float uWalk;
attribute float part;
vec3 rotY(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); }
vec3 rotX(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z); }
void capyDeform(inout vec3 p, inout vec3 n){
  float h=clamp(p.y,0.,1.);
  if(part>.5&&part<2.5){ float s=part<1.5?-1.:1.; float a=(part<1.5?uB.y:uB.z)*s;
    vec3 piv=vec3(s*${EAR.x.toFixed(3)},${(EAR.y - .05).toFixed(3)},${EAR.z.toFixed(3)}); vec3 q=p-piv;
    float c=cos(a),sn=sin(a); q.xy=mat2(c,-sn,sn,c)*q.xy; p=piv+q; n.xy=mat2(c,-sn,sn,c)*n.xy; h=clamp(p.y,0.,1.); }
  if(part>2.5){ float ph=uB.w+(part>3.5?3.14159:0.); p.y+=max(0.,sin(ph))*.075*uWalk; p.z+=cos(ph)*.07*uWalk; return; }
  float bell=exp(-pow((h-.34)/.3,2.));
  p.x*=1.+uA.x*.016*bell; p.z*=1.+uA.x*.03*bell; p.y*=1.+uA.x*.011;
  float k=1./sqrt(uA.y); p.y*=uA.y; p.x*=k; p.z*=k;
  float tw=uA.z*smoothstep(.12,.8,h); p=rotY(p,tw); n=rotY(n,tw);
  float nd=uA.w*smoothstep(.18,.9,h); vec3 q=p-vec3(0.,.34,0.); q=rotX(q,nd); p=q+vec3(0.,.34,0.); n=rotX(n,nd);
  p.x+=uB.x*h*h; p.y-=abs(uB.x)*h*h*.18; n.y-=n.x*uB.x*2.*h;
}
`;
function deformPoint(p, st, out) {   // JS 版（頭の上の柚子や波紋用）
  const h = clamp(p.y, 0, 1), bell = Math.exp(-(((h - .34) / .3) ** 2)), a = st.A, b = st.B;
  let x = p.x * (1 + a.x * .016 * bell), y = p.y * (1 + a.x * .011), z = p.z * (1 + a.x * .03 * bell);
  const k = 1 / Math.sqrt(a.y); y *= a.y; x *= k; z *= k;
  let t = a.z * smooth(.12, .8, h), c = Math.cos(t), s = Math.sin(t); [x, z] = [c * x + s * z, -s * x + c * z];
  t = a.w * smooth(.18, .9, h); c = Math.cos(t); s = Math.sin(t); const yy = y - .34; y = c * yy - s * z + .34; z = s * yy + c * z;
  x += b.x * h * h; y -= Math.abs(b.x) * h * h * .18;
  return out.set(x, y, z);
}

const FACE_GLSL = `
uniform vec3 uBody; uniform vec3 uDark;
uniform vec4 uF;    // x:目の開き(0閉 1いつもの 2まんまる) y:あくび z:鼻のひくひく w:眠り顔
uniform vec4 uS;    // x:鼻づらの大きさ y:目の傾き z:濡れる高さ w:個体の乱数
varying vec3 vRest; varying float vPart;
float aa(float d){ float w=fwidth(d)*.9+1e-4; return 1.-smoothstep(-w,w,d); }
float seg(vec2 p,vec2 a,vec2 b){ vec2 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
float fine(vec3 q){ return n3(q*84.)*.5+n3(q*190.)*.5; }
vec3 capyColor(vec3 q, float part, out float shine){
  shine=0.;
  float g=fine(q), soft=n3(q*9.+uS.w*7.);
  vec3 body=uBody*(.91+.18*g)*(.965+.07*soft);
  vec3 dark=uDark*(.86+.3*g);
  if(part>.5) return dark;
  float front=smoothstep(.02,.12,q.z);
  if(front<=0.) return body;
  vec2 p=q.xy;
  // 鼻づら（角のまるい大きな楕円）
  float nk=1.+uF.z*.05;
  vec2 m=(p-vec2(0.,.648))/(vec2(.178,.133*nk)*uS.x);
  float md=(pow(pow(abs(m.x),2.5)+pow(abs(m.y),2.3),1./2.4)-1.);
  float muz=(1.-smoothstep(-.07,.07,md+(n3(q*70.)-.5)*.07))*front;
  vec3 c=mix(body,dark,muz);
  // Y の鼻すじ
  vec2 np=p-vec2(0.,uF.z*.006);
  float y=min(min(seg(np,vec2(-.046,.706),vec2(-.004,.676)),seg(np,vec2(.046,.708),vec2(.004,.676))),seg(np,vec2(0.,.678),vec2(.001,.595)));
  c=mix(c,vec3(.060,.022,.012),aa(y-.0072)*front*.92);
  // あくび
  if(uF.y>.001){ vec2 o=(p-vec2(0.,.545-uF.y*.012))/vec2(.052+.026*uF.y,.092*uF.y); float od=length(o)-1.;
    vec3 mouth=mix(vec3(.045,.008,.006),vec3(.50,.13,.11),aa(length((o-vec2(0.,-.55))/vec2(.75,.52))-1.));
    c=mix(c,mouth,aa(od*.05)*front);
    c=mix(c,uDark*.55,aa(abs(od*.052)-.006)*front); }
  // 目
  for(int i=0;i<2;i++){ float s=i==0?-1.:1.;
    vec2 e=p-vec2(s*.252,.742); float a=(i==0?.30:-.20)*uS.y; float cs=cos(a),sn=sin(a); e=vec2(cs*e.x+sn*e.y,-sn*e.x+cs*e.y);
    float open=uF.x;
    float r=mix(.0062,.0182,clamp(open,0.,1.))+max(0.,open-1.)*.019;
    float len=mix(.040,.022,clamp(open-1.,0.,1.));
    float bend=(1.-clamp(open*1.6,0.,1.))*uF.w;
    e.y+=bend*(e.x*e.x*11.-.006);
    float d=length(vec2(max(abs(e.x)-len,0.),e.y))-r;
    float k=aa(d)*front; c=mix(c,vec3(.0065,.0042,.0034),k); shine=max(shine,k);
    float gl=aa(length(e-vec2(.008,.009))-.0068)*clamp((open-1.2)*2.2,0.,1.)*front; c=mix(c,vec3(.92),gl); }
  return c;
}
`;

const CAPY_GEO = {};
function capyMaterial(U1, shell, len, opt = {}) {
  const deform = opt.deform || DEFORM_GLSL, colorGlsl = opt.color || FACE_GLSL;
  const m = new THREE.MeshStandardMaterial({ roughness: .94, metalness: 0, envMapIntensity: .55 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U1);
    sh.vertexShader = 'varying vec3 vRest; varying float vPart; varying float vWy; uniform float uWater;\n' + GLSL_NOISE + deform + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal); vec3 dp = vec3(position); capyDeform(dp, objectNormal); objectNormal=normalize(objectNormal);')
      .replace('#include <begin_vertex>', `vRest=position; vPart=part; vec3 transformed = dp + objectNormal*${len.toFixed(4)}*(${opt.thin || 'part>2.5'}?.7:1.);`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n vWy=(modelMatrix*vec4(transformed,1.)).y;');
    let f = 'varying float vWy; uniform float uWet;\n' + GLSL_NOISE + colorGlsl + sh.fragmentShader;
    f = f.replace('#include <color_fragment>', `#include <color_fragment>
      float shine; vec3 cc=capyColor(vRest,vPart,shine);
      ${shell ? `{ float fl=n3(vRest*${(150).toFixed(1)}+vec3(${(shell * .37).toFixed(2)})); if(fl < ${(.50 + shell * .055).toFixed(3)} || shine>.3) discard; cc*=${(1.015 + shell * .03).toFixed(3)}; }` : ''}
      float wet=(1.-smoothstep(.015,.075+n3(vRest*26.)*.035,vWy))*uWet;
      cc*=mix(1.,.70,wet);
      diffuseColor.rgb=cc;`);
    f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.55,wet); if(shine>.5) roughnessFactor=.8;' + (opt.rough || ''));
    // ぬいぐるみの起毛：ふちがやわらかく光る
    f = f.replace('#include <opaque_fragment>', `
      float rim=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),2.2);
      outgoingLight += (1.-shine) * (rim*diffuseColor.rgb*vec3(.55,.48,.40) + diffuseColor.rgb*vec3(.13,.11,.09));
      ${opt.light || ''}
      #include <opaque_fragment>`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => (opt.key || 'capy') + shell;
  return m;
}
function capyDepthMaterial(U1) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U1);
    sh.vertexShader = DEFORM_GLSL + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=vec3(position); vec3 nn=vec3(0.,1.,0.); capyDeform(transformed,nn);'); };
  m.customProgramCacheKey = () => 'capydepth';
  return m;
}
const srgb = h => new THREE.Color(h);
function makeCapy(o) {
  CAPY_GEO.g ||= capyGeometry();
  const u = {
    uA: { value: new THREE.Vector4(0, 1, 0, 0) }, uB: { value: new THREE.Vector4(0, 0, 0, 0) }, uWalk: { value: 0 }, uWet: { value: 1 }, uWater: { value: 0 },
    uF: { value: new THREE.Vector4(1, 0, 0, 0) }, uS: { value: new THREE.Vector4(o.muzzle ?? 1, o.tilt ?? 1, 0, rnd()) },
    uBody: { value: srgb(o.body ?? 0xdaa374) }, uDark: { value: srgb(o.dark ?? 0x87675a) },
  };
  const root = new THREE.Group(), size = o.size;
  const body = new THREE.Group(); body.scale.set(size * (o.wide ?? 1), size, size); root.add(body);
  const depth = capyDepthMaterial(u);
  const base = new THREE.Mesh(CAPY_GEO.g, capyMaterial(u, 0, 0)); base.castShadow = true; base.receiveShadow = false;   // 影を受けると起毛に縞が出るので受けない
  base.customDepthMaterial = depth;
  base.frustumCulled = false; body.add(base);
  const len = .0095;
  for (let i = 1; i <= Q.shells; i++) { const s = new THREE.Mesh(CAPY_GEO.g, capyMaterial(u, i, len * i / Q.shells)); s.receiveShadow = false; s.frustumCulled = false; body.add(s); }
  scene.add(root);
  base.userData.capy = true;
  return { root, body, hit: base, u, size, A: u.uA.value, B: u.uB.value, F: u.uF.value };
}
