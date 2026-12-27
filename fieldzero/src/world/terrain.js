// 地面:3種類の質感を頂点の重みで混ぜ、大きさ違いの重ねで繰り返しを崩す。
import * as THREE from 'three';
import { fbm2, smooth } from '../core/util.js';

export const wetU = { value: 0 };

export function terrain({ size, seg, height, weights, sets, scales = [2.2, 2.0, 2.4], tints = [[1, 1, 1], [1, 1, 1], [1, 1, 1]], rough = 0.95 }) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, n = p.count, w = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, height(x, z));
    const a = weights(x, z); const s = a[0] + a[1] + a[2] || 1;
    w[i * 3] = a[0] / s; w[i * 3 + 1] = a[1] / s; w[i * 3 + 2] = a[2] / s;
    const v = 0.82 + 0.36 * fbm2(x * 0.09 + 31, z * 0.09 + 7, 3);
    col[i * 3] = v; col[i * 3 + 1] = v; col[i * 3 + 2] = v * 0.98;
  }
  g.setAttribute('splat', new THREE.BufferAttribute(w, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ roughness: rough, metalness: 0, vertexColors: true, map: sets[0].map, normalMap: sets[0].normalMap });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, {
      mapB: { value: sets[1].map }, mapC: { value: sets[2].map }, nB: { value: sets[1].normalMap }, nC: { value: sets[2].normalMap },
      scl: { value: new THREE.Vector3(...scales) }, tA: { value: new THREE.Color().setRGB(...tints[0]) }, tB: { value: new THREE.Color().setRGB(...tints[1]) }, tC: { value: new THREE.Color().setRGB(...tints[2]) }, wet: wetU,
    });
    sh.vertexShader = 'attribute vec3 splat; varying vec3 vSplat; varying vec2 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat=splat; vW=(modelMatrix*vec4(transformed,1.)).xz;');
    sh.fragmentShader = `uniform sampler2D mapB,mapC,nB,nC; uniform vec3 scl,tA,tB,tC; uniform float wet; varying vec3 vSplat; varying vec2 vW;
      vec3 blendW;
      float hn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5), b=fract(sin(dot(i+vec2(1,0),vec2(127.1,311.7)))*43758.5), c=fract(sin(dot(i+vec2(0,1),vec2(127.1,311.7)))*43758.5), d=fract(sin(dot(i+vec2(1,1),vec2(127.1,311.7)))*43758.5); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
      vec3 tile(sampler2D t, vec2 uv, float k){ vec3 a=texture2D(t,uv).rgb; vec3 b=texture2D(t,uv*0.27+vec2(.37,.11)).rgb; return mix(a,b,k)*mix(1.,1.12,k); }
    \n` + sh.fragmentShader
      .replace('#include <map_fragment>', `
        float k=smoothstep(0.35,0.65,hn(vW*0.23));
        vec3 w=vSplat + vec3(hn(vW*1.7)-.5, hn(vW*1.9+5.)-.5, hn(vW*2.3+9.)-.5)*0.55*step(vec3(0.02),vSplat);
        w=pow(max(w,0.),vec3(3.)); w/=(w.x+w.y+w.z+1e-4); blendW=w;
        vec3 ca=tile(map,vW/scl.x,k)*tA, cb=tile(mapB,vW/scl.y,k)*tB, cc=tile(mapC,vW/scl.z,k)*tC;
        diffuseColor.rgb*=ca*w.x+cb*w.y+cc*w.z;
        float pud=smoothstep(0.55,0.7,hn(vW*0.35+3.))*wet;
        diffuseColor.rgb*=mix(1.,0.62,wet*0.7)*mix(1.,0.6,pud);
      `)
      .replace('#include <normal_fragment_maps>', `
        vec3 mapN=(texture2D(normalMap,vW/scl.x).xyz*blendW.x+texture2D(nB,vW/scl.y).xyz*blendW.y+texture2D(nC,vW/scl.z).xyz*blendW.z)*2.-1.;
        mapN.xy*=1.1*(1.-wet*0.3);
        normal=normalize(tbn*mapN);
      `)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness*mix(1.,0.5,wet)*(1.-smoothstep(0.55,0.7,hn(vW*0.35+3.))*wet*0.75);`);
  };
  mat.customProgramCacheKey = () => 'terrain';
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true; mesh.castShadow = false;
  return mesh;
}
export { smooth };
