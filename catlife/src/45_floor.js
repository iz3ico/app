/* ================= 床：影とかすかな起伏の陰だけを描く。背景と同じ白なので、地平線ができない ================= */
const NB = 8;
const floorU = { uFoot: { value: new Array(NB).fill(1) }, uB: { value: Array.from({ length: NB }, () => new THREE.Vector4()) }, uY: { value: new Array(NB).fill(0) }, uYaw: { value: 0 } };
const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.ShaderMaterial({
  uniforms: floorU, transparent: true, depthWrite: false,
  vertexShader: `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    uniform vec4 uB[${NB}]; uniform float uY[${NB}], uFoot[${NB}], uYaw; varying vec3 vP;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 p = vP.xz;
      float vis = 1.;
      vec2 away = vec2(-cos(uYaw) * .55 - sin(uYaw) * .45, sin(uYaw) * .55 - cos(uYaw) * .45);   // 右上の光の反対がわ
      for (int i = 0; i < ${NB}; i++) {
        float s = uB[i].z; if (s <= 0.) continue;
        vec2 d = (p - uB[i].xy) / s;
        if (dot(d, d) > 14.) continue;
        float up = uB[i].w, fade = 1. / (1. + up * 2.2), spread = 1. + up * .35;
        float rho = length(d / vec2(1.06, .98)) / spread;
        vis *= 1. - fade * .19 * exp(-max(rho - .5, 0.) * 7.);
        vec2 ft = vec2(cos(uY[i]), -sin(uY[i])), fw = vec2(sin(uY[i]), cos(uY[i]));
        for (int k = -1; k <= 1; k += 2) { vec2 e = d - (ft * float(k) * .56 + fw * .66); vis *= 1. - fade * fade * uFoot[i] * .15 * exp(-dot(e, e) * 26.); }
        vis *= 1. - fade * .08 * (1. - smoothstep(.35, 1.75, length(d - away) / spread));
      }
      /* ゆるい起伏の陰（遠くの方だけ、ごくうすく） */
      float r = length(p), far = smoothstep(3., 9., r) * (1. - smoothstep(26., 70., r));
      float bump = smoothstep(.45, .85, vn(p * .16) * .7 + vn(p * .43 + 7.) * .3);
      float a = 1. - vis * (1. - bump * far * .016);
      if (a < .002) discard;
      gl_FragColor = vec4(.50, .43, .43, a);
    }`,
}));
floor.rotation.x = -Math.PI / 2; floor.renderOrder = -2; floor.frustumCulled = false; scene.add(floor);
function updateFloor(flock) {
  flock.forEach((s, i) => { floorU.uB.value[i].set(s.x, s.z, s.size, s.lift + s.perchY); floorU.uY.value[i] = s.yaw; floorU.uFoot.value[i] = Math.max(0, 1 - Math.abs(Math.sin(s.roll / 2)) * 4); });
  for (let i = flock.length; i < NB; i++) floorU.uB.value[i].z = 0;
}
