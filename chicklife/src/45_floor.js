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
        float rho = length(d / vec2(1.08, .96)) / spread;
        vis *= 1. - fade * .24 * exp(-max(rho - .48, 0.) * 6.);
        vis *= 1. - fade * fade * .10 * exp(-rho * rho * 4.);
        vec2 ft = vec2(cos(uY[i]), -sin(uY[i])), fw = vec2(sin(uY[i]), cos(uY[i]));
        for (int k = -1; k <= 1; k += 2) { vec2 e = d - (ft * float(k) * .53 + fw * .52); vis *= 1. - fade * fade * uFoot[i] * .16 * exp(-dot(e, e) * 28.); }
        vis *= 1. - fade * .09 * (1. - smoothstep(.35, 1.8, length(d - away) / spread));
      }
      /* ゆるい起伏の陰（遠くの方だけ、ごくうすく） */
      float r = length(p), far = smoothstep(4., 11., r) * (1. - smoothstep(30., 80., r));
      float bump = smoothstep(.45, .85, vn(p * .15) * .7 + vn(p * .41 + 7.) * .3);
      float a = 1. - vis * (1. - bump * far * .02);
      if (a < .002) discard;
      gl_FragColor = vec4(.50, .43, .41, a);
    }`,
}));
floor.rotation.x = -Math.PI / 2; floor.renderOrder = -2; floor.frustumCulled = false; scene.add(floor);
function updateFloor(flock) {
  flock.forEach((s, i) => { floorU.uB.value[i].set(s.x, s.z, s.size, s.lift + s.perchY); floorU.uY.value[i] = s.yaw; floorU.uFoot.value[i] = Math.max(0, 1 - Math.abs(Math.sin(s.roll / 2)) * 4); });
}

/* ================= 背景：白から、上の方だけ淡いグレーへ。はじめの構図ではまっ白 ================= */
const skyU = { uK: { value: 0 } };
const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: skyU, depthTest: false, depthWrite: false,
  vertexShader: `varying vec2 vU; void main(){ vU = position.xy; gl_Position = vec4(position.xy, 1., 1.); }`,
  fragmentShader: `uniform float uK; varying vec2 vU; void main(){
    float g = smoothstep(-.15, 1.0, vU.y) * .9 + smoothstep(.55, 1.5, length(vU * vec2(.9, 1.))) * .45;
    vec3 c = mix(vec3(.996), vec3(.905, .908, .914), clamp(g, 0., 1.) * uK);
    gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5) - .5) / 255., 1.); }`,
}));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
