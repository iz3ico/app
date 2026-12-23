/* ---------- 素材（共有フォルダの CC0 素材） ---------- */
const ASSET = {};
const texLoader = new THREE.TextureLoader();
async function loadTex(name, srgb) {
  const t = await texLoader.loadAsync(`a/${name}.webp`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
async function loadAssets() {
  const names = [['rock_c', 1], ['rock_n'], ['ground_c', 1], ['ground_n'], ['wood_c', 1], ['wood_n'], ['mrock_c', 1], ['mrock_n']];
  await Promise.all(names.map(async ([n, s]) => { ASSET[n] = await loadTex(n, !!s); }));
  ASSET.mrocks = await (await fetch('a/mrocks.json')).json();
}
const b64 = (s, T) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const GLSL_NOISE = `
float h31(vec3 p){ p=fract(p*.3183099+vec3(.71,.113,.419)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
`;
/* カメラのすぐ手前の葉や柵は、点描で抜く */
const CUT_GLSL = `
  { float cd=vViewPosition.z;
    if(cd < camCut){ float dz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(smoothstep(camCut*.6, camCut, cd) < dz + .001) discard; } }
`;
/* 材質の共通パッチ：世界座標の貼りつけ・苔・濡れ・手前抜き */
function patchMat(mat, o = {}) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.time = U.time; sh.uniforms.camCut = U.camCut;
    if (o.tri) { sh.uniforms.tCol = { value: o.tri.c }; sh.uniforms.tNrm = { value: o.tri.n }; }
    sh.vertexShader = 'uniform float time; varying vec3 vWp; varying vec3 vWn;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.wind ? `
      { vec4 ip=vec4(0.,0.,0.,1.);
        #ifdef USE_INSTANCING
          ip=instanceMatrix*ip;
        #endif
        float ph=ip.x*1.7+ip.z*2.3; float k=${o.wind};
        transformed.x+=sin(time*.9+ph)*k + sin(time*2.3+ph*3.+position.y*4.)*k*.35;
        transformed.z+=cos(time*.7+ph*1.3)*k*.6; }` : ''))
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp=vec4(transformed,1.); vec3 wn=objectNormal;
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp; wn=mat3(instanceMatrix)*wn;
        #endif
        vWp=(modelMatrix*wp).xyz; vWn=normalize(mat3(modelMatrix)*wn); }`);
    let f = 'uniform float time; uniform float camCut; varying vec3 vWp; varying vec3 vWn;\n' + (o.tri ? 'uniform sampler2D tCol; uniform sampler2D tNrm;\n' : '') + GLSL_NOISE + sh.fragmentShader;
    f = f.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + (o.cut ? CUT_GLSL : ''));
    if (o.tri) {
      f = f.replace('#include <map_fragment>', `
      vec3 wn0=normalize(vWn); vec3 bw=pow(abs(wn0),vec3(4.)); bw/=bw.x+bw.y+bw.z;
      vec3 tp=vWp*${(o.tri.s).toFixed(3)};
      vec3 tc=texture2D(tCol,tp.zy).rgb*bw.x+texture2D(tCol,tp.xz).rgb*bw.y+texture2D(tCol,tp.xy).rgb*bw.z;
      diffuseColor.rgb*=tc;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 nx=texture2D(tNrm,tp.zy).xyz*2.-1., ny=texture2D(tNrm,tp.xz).xyz*2.-1., nz=texture2D(tNrm,tp.xy).xyz*2.-1.;
        vec3 d=vec3(0.,nx.y,nx.x)*bw.x+vec3(ny.x,0.,ny.y)*bw.y+vec3(nz.x,nz.y,0.)*bw.z;
        normal=normalize(normal+(viewMatrix*vec4(d,0.)).xyz*${(o.tri.k ?? .8).toFixed(2)}); }`);
    }
    if (o.moss !== undefined) f = f.replace('#include <color_fragment>', `#include <color_fragment>
      { float nn=n3(vWp*2.3)*.6+n3(vWp*7.1)*.3+n3(vWp*23.)*.1;
        float mk=smoothstep(.62,.95,normalize(vWn).y*.62+nn*.8-${(1 - o.moss).toFixed(2)}*.55);
        mk*=smoothstep(-.02,.09,vWp.y);
        vec3 moss=mix(vec3(.030,.062,.008),vec3(.15,.22,.028),n3(vWp*11.)*.7+n3(vWp*47.)*.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,moss,mk); }`);
    if (o.wet) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { float wet=1.-smoothstep(.015,.13+n3(vWp*6.)*.07,vWp.y);
        diffuseColor.rgb*=mix(1.,.52,wet); roughnessFactor=mix(roughnessFactor,.16,wet); }`);
    if (o.back) f = f.replace('#include <opaque_fragment>', `
      outgoingLight+=diffuseColor.rgb*vec3(1.,.95,.5)*${o.back.toFixed(2)};
      #include <opaque_fragment>`);
    if (o.frag) f = o.frag(f);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => JSON.stringify([o.wind, o.cut, o.moss, o.wet, o.back, o.tri && [o.tri.s, o.tri.k], o.key]);
  return mat;
}
function mesh(geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false;
  (o.parent || scene).add(m); return m;
}
function instanced(geo, mat, list, o = {}) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D(), col = new THREE.Color();
  list.forEach((it, i) => {
    d.position.set(...it.p); d.rotation.set(...(it.r || [0, 0, 0])); const s = it.s ?? 1; Array.isArray(s) ? d.scale.set(...s) : d.scale.setScalar(s);
    d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (it.c) m.setColorAt(i, col.setRGB(...it.c));
  });
  m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false; m.computeBoundingSphere(); (o.parent || scene).add(m); return m;
}
