/* ================= しぶき・波紋・かけら・Zzz・ハート ================= */
const FX = (() => {
  const N = 260;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N);
  const P = Array.from({ length: N }, () => ({ life: 0 }));
  const geo = new THREE.BufferGeometry();
  for (const [n, a, k] of [['position', pos, 3], ['col', col, 3], ['size', size, 1], ['alpha', alpha, 1]]) geo.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
  const uPx = { value: 800 };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { uPx, uTint: G.uTint }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 col; attribute float size, alpha; uniform float uPx; varying vec3 vC; varying float vA;
      void main(){ vC = col; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = size * uPx / -mv.z; }`,
    fragmentShader: `uniform vec3 uTint; varying vec3 vC; varying float vA;
      void main(){ vec2 d = gl_PointCoord - .5; float r = length(d); if (r > .5) discard;
        vec3 c = mix(vC, vec3(1.), smoothstep(.22, .06, length(d - vec2(-.1, -.12))) * .8);
        gl_FragColor = vec4(c * mix(vec3(1.), uTint, .6), vA * smoothstep(.5, .38, r)); }`,
  }));
  pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
  let pi = 0;
  const emit = o => { const p = P[pi = (pi + 1) % N]; Object.assign(p, { grav: 6, drag: .4, fade: 1 }, o); p.max = p.life; };

  const rips = ENV.uRip.value; let ri = 0;
  const ripple = (x, z, k = 1) => { if (pondS(x, z) > -.05) return; rips[ri = (ri + 1) % rips.length].set(x, z, 0, k); };
  function splash(x, z, k = 1, y = 0) {
    for (let i = 0; i < 34 * k; i++) {
      const a = rand(6.283), r = rand(.15, .7) * Math.sqrt(k), sp = rand(.4, 1.6);
      emit({ x: x + Math.cos(a) * r, y: y + .05, z: z + Math.sin(a) * r, vx: Math.cos(a) * sp, vy: rand(1.2, 3.2) * Math.sqrt(k), vz: Math.sin(a) * sp, life: rand(.45, .9), s: rand(.035, .1), c: [.86, .96, .98], water: true });
    }
    ripple(x, z, 1); setTimeout(() => ripple(x, z, .7), 260);
  }
  function drops(x, y, z, k = 1) {
    for (let i = 0; i < 16 * k; i++) { const a = rand(6.283), sp = rand(.8, 2.2); emit({ x: x + Math.cos(a) * .5, y: y + rand(-.3, .4), z: z + Math.sin(a) * .5, vx: Math.cos(a) * sp, vy: rand(.2, 1.8), vz: Math.sin(a) * sp, life: rand(.3, .65), s: rand(.03, .065), c: [.84, .94, .97] }); }
  }
  function chips(v, k = 1) {
    for (let i = 0; i < 6 * k; i++) emit({ x: v.x, y: v.y, z: v.z, vx: rand(-.9, .9), vy: rand(.6, 1.7), vz: rand(-.9, .9), life: rand(.3, .55), s: rand(.025, .05), c: pick([[1, .86, .8], [1, .95, .85], [.98, .80, .74]]) });
  }
  function glow(x, y, z) { emit({ x, y, z, vx: rand(-.05, .05), vy: rand(-.02, .08), vz: rand(-.05, .05), grav: 0, life: rand(2.5, 5), s: rand(.05, .09), c: [1, .96, .62], soft: true }); }

  /* Zzz と ハート */
  const tex = draw => { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); return t; };
  const zTex = tex(g => { g.font = 'bold 50px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#fff'; g.strokeText('z', 32, 32); g.fillStyle = '#9db4c8'; g.fillText('z', 32, 32); });
  const hTex = tex(g => { g.translate(32, 34); g.beginPath(); g.moveTo(0, 18); g.bezierCurveTo(-32, -2, -18, -30, 0, -11); g.bezierCurveTo(18, -30, 32, -2, 0, 18); g.fillStyle = '#f7aebb'; g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.fill(); });
  const sprites = Array.from({ length: 26 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false })); s.visible = false; s.renderOrder = 4; scene.add(s); return { s, life: 0 }; });
  let si = 0;
  function mark(kind, x, y, z, k = 1) {
    const o = sprites[si = (si + 1) % sprites.length];
    o.s.material.map = kind === 'z' ? zTex : hTex; o.s.position.set(x, y, z); o.s.visible = true;
    Object.assign(o, { life: kind === 'z' ? 2.6 : 1.7, max: kind === 'z' ? 2.6 : 1.7, k, ph: rand(6), base: x });
  }

  return {
    emit, ripple, splash, drops, chips, glow, mark, uPx,
    step(dt) {
      for (let i = 0; i < N; i++) {
        const p = P[i];
        if (p.life > 0) {
          p.life -= dt;
          p.vy -= p.grav * dt; const f = Math.exp(-p.drag * dt); p.vx *= f; p.vz *= f;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          if (p.water && p.y < 0) { p.life = 0; if (Math.random() < .08) ripple(p.x, p.z, .3); }
        }
        const on = p.life > 0;
        if (on) { pos.set([p.x, p.y, p.z], i * 3); col.set(p.c, i * 3); size[i] = p.s; const u = p.life / p.max; alpha[i] = p.soft ? Math.sin(Math.PI * u) * .9 : Math.min(1, u * 2.5); }
        else { alpha[i] = 0; size[i] = 0; }
      }
      for (const n of ['position', 'col', 'size', 'alpha']) geo.attributes[n].needsUpdate = true;
      for (const r of rips) if (r.w > 0) { r.z += dt; if (r.z > 2.2) r.w = 0; }
      for (const o of sprites) {
        if (o.life <= 0) continue;
        o.life -= dt; if (o.life <= 0) { o.s.visible = false; continue; }
        const u = 1 - o.life / o.max;
        o.s.position.y += dt * (.28 + .1 * o.k); o.s.position.x = o.base + Math.sin(u * 5 + o.ph) * .12 + u * .2;
        const sc = (.14 + u * .16) * o.k; o.s.scale.set(sc, sc, 1); o.s.material.opacity = Math.sin(Math.PI * Math.min(1, u * 1.1));
      }
    },
  };
})();
