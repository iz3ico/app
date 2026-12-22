// ================= bread / dough material =================
// One physical material for raw dough and every stage of baking.
// Attributes: aRest (noise coordinates that stick to the dough), aBrown (heat exposure),
// aMask (x: opened/pale area, y: lamination stripe, z: dusted flour)
function doughMaterial(opts = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.55, metalness: 0,
    clearcoat: 0.18, clearcoatRoughness: 0.45,
    sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xfff0d0),
    envMapIntensity: 0.62,
  });
  const u = {
    uBake: { value: 0 }, uSmooth: { value: 1 }, uFlour: { value: 0 }, uWash: { value: 0 },
    uRaw: { value: new THREE.Color().setRGB(0.905, 0.795, 0.575, THREE.SRGBColorSpace) },
    uBump: { value: 1 }, uNoise: { value: NOISE3 }, uLayer: { value: opts.layer || 0 },
    uMottle: { value: opts.mottle ?? 1 }, uDry: { value: 0 },
  };
  m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aRest; attribute float aBrown; attribute vec3 aMask;
        varying vec3 vRest; varying float vBrown; varying vec3 vMask;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRest = aRest; vBrown = aBrown; vMask = aMask;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        precision highp sampler3D;
        uniform sampler3D uNoise;
        uniform float uBake, uSmooth, uFlour, uWash, uBump, uLayer, uMottle, uDry;
        uniform vec3 uRaw;
        varying vec3 vRest; varying float vBrown; varying vec3 vMask;
        float gH, gRough, gFlour, gB;
        vec3 srgb(float r, float g, float b){ return pow(vec3(r,g,b)/255.0, vec3(2.2)); }
        vec3 crustRamp(float b){
          vec3 c = uRaw;
          c = mix(c, srgb(238.,205.,138.), smoothstep(0.05,0.24,b));
          c = mix(c, srgb(222.,156.,66.),  smoothstep(0.24,0.45,b));
          c = mix(c, srgb(183.,103.,32.),  smoothstep(0.45,0.64,b));
          c = mix(c, srgb(128.,62.,21.),   smoothstep(0.64,0.86,b));
          c = mix(c, srgb(74.,34.,14.),    smoothstep(0.86,1.06,b));
          c = mix(c, srgb(30.,20.,15.),    smoothstep(1.06,1.4,b));
          return c;
        }`)
      .replace('#include <map_fragment>', `
        {
          vec4 nA = texture(uNoise, vRest*0.42);
          vec4 nB = texture(uNoise, vRest*1.35 + 0.31);
          vec4 nC = texture(uNoise, vRest*3.7 + 0.67);
          float pores = 1.0 - smoothstep(0.10, 0.34, nB.g);
          float blister = smoothstep(0.62, 0.8, nB.r) * smoothstep(0.25,0.7,uBake);
          float mott = (nA.r - 0.5)*0.55*uMottle + (nB.r-0.5)*0.22*uMottle;
          gB = uBake * (0.30 + 0.72*vBrown) * (1.0 + mott) - vMask.x*0.17*smoothstep(0.1,0.6,uBake) + blister*0.05;
          gB = max(gB, 0.0);
          vec3 col = crustRamp(gB);
          // lamination stripes (croissant)
          float stripe = vMask.y * uLayer;
          col *= 1.0 - stripe * mix(0.07, 0.30, smoothstep(0.2,0.7,uBake)) ;
          col = mix(col, crustRamp(gB*0.45), clamp(-stripe,0.0,1.0)*0.8);
          // grain
          col *= 0.95 + 0.10*nC.b;
          col *= 1.0 - pores*0.07*(1.0 - smoothstep(0.0,0.5,uBake));
          // raw dough : shaggy patches when under-kneaded
          float rough = 1.0 - uSmooth;
          float patchy = smoothstep(0.52, 0.66, texture(uNoise, vRest*0.9+0.13).r);
          col = mix(col, vec3(0.89,0.80,0.62), patchy*rough*0.85);
          col = mix(col, col*vec3(1.07,0.96,0.80), rough*(1.0-patchy)*0.5);
          // flour dusting
          float dust = smoothstep(0.60, 0.86, texture(uNoise, vRest*2.3+0.5).b*0.55 + nB.r*0.45 + (uFlour*0.5+vMask.z)*0.32 - 0.14);
          gFlour = dust * clamp(uFlour + vMask.z + rough*0.6, 0.0, 1.0);
          col = mix(col, vec3(0.93,0.90,0.84), gFlour*0.85);
          diffuseColor.rgb = col;
          gH = (nC.b-0.5)*0.0045 + (nB.r-0.5)*(0.006 + rough*0.06)
             - pores*0.004 + blister*0.012*uMottle
             + (nA.r-0.5)*rough*0.11 + gFlour*nC.b*0.008 + stripe*(-0.008);
          gH += (texture(uNoise, vRest*2.1).a) * smoothstep(0.35,0.9,uBake)*0.006;
          gRough = mix(0.50, 0.40, smoothstep(0.1,0.5,gB));
          gRough = mix(gRough, 0.27, uWash*smoothstep(0.1,0.4,uBake));
          gRough = mix(gRough, 0.72, smoothstep(1.0,1.35,gB));
          gRough += (nA.r-0.5)*0.16 + rough*0.2 + uDry*0.2;
          gRough = mix(gRough, 0.96, gFlour);
        }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(gRough, 0.08, 1.0);`)
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 sp = -vViewPosition;
          vec3 dpx = dFdx(sp), dpy = dFdy(sp);
          float hx = dFdx(gH)*uBump, hy = dFdy(gH)*uBump;
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det)*(hx*r1 + hy*r2);
          normal = normalize(abs(det)*normal - grad);
        }`)
      // a soft warm glow in the shadows, like light scattering inside dough
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = diffuseColor.rgb * vec3(0.07,0.035,0.012) * (1.0 - smoothstep(0.3,0.9,gB));`);
  };
  m.customProgramCacheKey = () => 'dough';
  return m;
}

// JS copy of the crust ramp (used for cut faces and UI)
const RAMP = [[0, 231, 203, 147], [0.145, 238, 205, 138], [0.345, 222, 156, 66], [0.545, 183, 103, 32], [0.75, 128, 62, 21], [0.96, 74, 34, 14], [1.23, 30, 20, 15]];
function crustColor(b) {
  if (b <= 0) return RAMP[0].slice(1);
  for (let i = 1; i < RAMP.length; i++) if (b <= RAMP[i][0]) {
    const a = RAMP[i - 1], c = RAMP[i], t = (b - a[0]) / (c[0] - a[0]);
    return [lerp(a[1], c[1], t), lerp(a[2], c[2], t), lerp(a[3], c[3], t)];
  }
  return RAMP[RAMP.length - 1].slice(1);
}

// ================= everyday materials =================
const std = o => new THREE.MeshStandardMaterial(o);
const phys = o => new THREE.MeshPhysicalMaterial(o);
const loader = new THREE.TextureLoader();
function woodTex(key, srgb, rx, ry, rot = 0) {
  const t = loader.load(ASSETS[key]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry); t.rotation = rot; t.anisotropy = 8;
  return t;
}
function woodMat(color, rx, ry, rough = 0.62, rot = 0) {
  return std({ color, map: woodTex('wc', true, rx, ry, rot), normalMap: woodTex('wn', false, rx, ry, rot), normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: woodTex('wr', false, rx, ry, rot), roughness: rough * 1.5, envMapIntensity: 0.6 });
}
const MAT = {
  table: woodMat(0xf4cf9a, 2.0, 0.8, 0.55),
  board: woodMat(0x8d5434, 0.33, 0.33, 0.5),
  pin: woodMat(0xe7b677, 0.2, 0.2, 0.42),
  handle: woodMat(0xa9673a, 0.2, 0.2, 0.4),
  cream: phys({ color: 0xf1e6d2, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.25 }),
  white: phys({ color: 0xf7f2e8, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
  blue: phys({ color: 0x55708c, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.25 }),
  terracotta: std({ color: 0x9c5436, roughness: 0.55 }),
  sage: phys({ color: 0x7d8a55, roughness: 0.35, clearcoat: 0.5 }),
  copper: std({ color: 0xc47a48, metalness: 1, roughness: 0.33 }),
  brass: std({ color: 0xc9a25a, metalness: 1, roughness: 0.3 }),
  steel: std({ color: 0xc9ccd0, metalness: 1, roughness: 0.32 }),
  tin: std({ color: 0x8b8d90, metalness: 0.92, roughness: 0.46, side: THREE.DoubleSide }),
  tray: std({ color: 0x3b3a3a, metalness: 0.8, roughness: 0.5 }),
  dark: std({ color: 0x1b1714, roughness: 0.7, metalness: 0.3 }),
  enamel: phys({ color: 0x8c3b2a, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
  cork: std({ color: 0xb98d5e, roughness: 0.95 }),
  glass: phys({ color: 0xeaf4f4, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 }),
  butter: phys({ color: 0xf6d46a, roughness: 0.42, clearcoat: 0.3 }),
  egg: phys({ color: 0xc98a58, roughness: 0.45, clearcoat: 0.2 }),
  flour: std({ color: 0xf4efe4, roughness: 1 }),
};
function linenMaterial(base = '#e9e0cc', stripe = '#a8503c') {
  const [c, g] = canvas2d(256, 256);
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.fillStyle = stripe; g.globalAlpha = 0.75; g.fillRect(34, 0, 14, 256); g.fillRect(56, 0, 5, 256); g.globalAlpha = 1;
  const r = RNG(9);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(90,70,40,.13)';
    if (r() < 0.5) g.fillRect(r() * 256, r() * 256, 7 + r() * 12, 1); else g.fillRect(r() * 256, r() * 256, 1, 7 + r() * 12);
  }
  const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return std({ map: t, roughness: 0.95, side: THREE.DoubleSide });
}
