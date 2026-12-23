/* ================= 床：影だけを式で描く。背景と同じ白なので、地平線ができない ================= */
const NS = 7;
const floorU = {
  uCamYaw: G.uCamYaw,
  uC: { value: Array.from({ length: NS }, () => new THREE.Vector4()) },
  uR: { value: Array.from({ length: NS }, () => new THREE.Vector3()) },
  uT: { value: Array.from({ length: NS * 2 }, () => new THREE.Vector4()) },
};
const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShaderMaterial({
  uniforms: floorU, transparent: true, depthWrite: false,
  vertexShader: `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    uniform vec4 uC[${NS}], uT[${NS * 2}]; uniform vec3 uR[${NS}]; uniform float uCamYaw; varying vec3 vP;
    void main(){
      vec3 p = vec3(vP.x, 0., vP.z);
      float cy = cos(uCamYaw), sy = sin(uCamYaw);
      vec3 lc = normalize(vec3(-.74, .62, .26));                 // 左上の手前から
      vec3 Lw = vec3(cy * lc.x + sy * lc.z, lc.y, -sy * lc.x + cy * lc.z);
      float vis = 1., wide = 1.;
      for (int i = 0; i < ${NS}; i++) {
        if (uR[i].x <= 0.) continue;
        vec3 d = p - uC[i].xyz;
        if (dot(d.xz, d.xz) > 60. * uR[i].x * uR[i].x) continue;
        float c = cos(uC[i].w), s = sin(uC[i].w);
        vec2 e = vec2(c * d.x - s * d.z, s * d.x + c * d.z) / uR[i].xz;
        vec2 l = vec2(c * Lw.x - s * Lw.z, s * Lw.x + c * Lw.z) / uR[i].xz;
        float fade = 1. / (1. + max(uC[i].y - uR[i].y, 0.) * 3.);
        /* 接地：おなかのすぐ下ほど暗い */
        float rho = length(e);
        vis *= (1. - fade * .422 * exp(-max(rho - .725, 0.) * 8.8)) * (1. - fade * .7 * exp(-max(rho - .602, 0.) * 12.));
        float k = uR[i].z / 1.12;
        vec2 rb = (vec2(cy * d.x - sy * d.z, sy * d.x + cy * d.z) - vec2(.794, -1.569) * k) / (vec2(.695, 1.454) * k);   // 灯りと一緒にまわる（画面の右奥へ）
        vis *= 1. - fade * .353 * (1. - smoothstep(.35, 1.35, length(rb))) * (1. - .9 * smoothstep(.12, .6, normalize(cameraPosition - uC[i].xyz).y));   // 上から見るときは、離れた影にしない   // 原画の床の画素に合わせた値
        /* 光の反対側にのびる、やわらかい影 */
        float r2 = length(e + l * .38);
        wide *= 1. - fade * .255 * (1. - smoothstep(.2, 1.485, r2));
      }
      for (int i = 0; i < ${NS * 2}; i++) {
        if (uT[i].w <= 0.) continue;
        vec3 d = p - uT[i].xyz; d.y *= 1.6;
        float q = dot(d, d) / (uT[i].w * uT[i].w);
        vis *= 1. - .059 * exp(-max(q - .35, 0.) * 1.4);
      }
      float a = 1. - vis * wide;
      if (a < .003) discard;
      gl_FragColor = vec4(vec3(.392, .38, .396), a);
    }`,
}));
floor.rotation.x = -Math.PI / 2; floor.renderOrder = -2; floor.frustumCulled = false; scene.add(floor);
function updateFloor(flock) {
  flock.forEach((s, i) => {
    const sh = s.shadow;
    floorU.uC.value[i].set(sh.c.x, sh.c.y, sh.c.z, sh.yaw);
    floorU.uR.value[i].copy(sh.r);
    sh.tips.forEach((t, j) => floorU.uT.value[i * 2 + j].copy(t));
  });
}
