/* ================= まんまるアザラシ ================= */
const FACE_AZ = 38 * Math.PI / 180;               // 顔は相手の方を向きつつ、カメラへ少しひねる
const FC = V(.45, .66, 0);                        // 顔の中心線の起点
const F_FWD = V(Math.cos(FACE_AZ), 0, Math.sin(FACE_AZ));
const F_SIDE = V(Math.sin(FACE_AZ), 0, -Math.cos(FACE_AZ));

const smax = (a, b, k) => -smin(-a, -b, k);
const sealSDF = (x, y, z) => {
  let d = sdEll(x + .06, y - .73, z, 1.24, .98, 1.10);
  d = smin(d, sdEll(x - .55, y - .63, z, .91, .76, .92), .3);
  d = smin(d, sdEll(x + .66, y - .46, z, .84, .57, .84), .32);
  d = smin(d, sdTaper(x, y, z, -1.2, .26, 0, -1.56, .22, 0, .2, .1), .2);
  return smax(d, .02 - y, .2);                      // 氷にぺったり
};
/* 顔の座標 (u=横, v=縦) にある体表の点 */
function facePoint(u, v, lift = 0) {
  const dir = F_FWD.clone().addScaledVector(F_SIDE, u); dir.y += v; dir.normalize();
  const p = V(0, 0, 0); let t = 0;
  for (let i = 0; i < 160; i++) {
    p.copy(FC).addScaledVector(dir, t);
    const d = sealSDF(p.x, p.y, p.z);
    if (d > -.0008) break;
    t += Math.max(-d * .8, .001);
  }
  const n = sdGrad(sealSDF, p.x, p.y, p.z, V(0, 0, 0));
  p.addScaledVector(n, lift);
  return { p, n };
}

let sealGeoCache = null;
function sealGeometry() {
  if (sealGeoCache) return sealGeoCache;
  const m = surfaceNet(sealSDF, [-1.86, -.1, -1.3], [1.62, 1.9, 1.3], LITE ? .06 : .042);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(m.nor, 3));
  g.setIndex(m.idx);
  return sealGeoCache = g;
}

/* ゼリーのような揺れ。GLSL と JS で同じ式（顔の部品が体からずれないように） */
const JELLY_GLSL = `
uniform vec3 uJig; uniform float uWob, uPh, uShell;
varying vec3 vRest; varying float vWy;
vec3 jelly(vec3 p){
  float w = smoothstep(.1, 1.25, p.y);
  p.x += uJig.x * w * w + uWob * .055 * sin(uPh - p.y * 4.0 + p.z * 2.0) * w;
  p.y += uJig.y * w + uWob * .045 * sin(uPh * 1.13 - p.x * 3.5 + 1.7) * w;
  p.z += uWob * .05 * sin(uPh * .91 + p.x * 3.0 - p.y * 3.0) * w;
  return p;
}`;
function jellyJS(p, U, out) {
  const w = smooth(.1, 1.25, p.y), j = U.uJig.value, a = U.uWob.value, ph = U.uPh.value;
  return out.set(
    j.x * w * w + a * .055 * Math.sin(ph - p.y * 4 + p.z * 2) * w,
    j.y * w + a * .045 * Math.sin(ph * 1.13 - p.x * 3.5 + 1.7) * w,
    a * .05 * Math.sin(ph * .91 + p.x * 3 - p.y * 3) * w);
}

const SHELLS = LITE ? 3 : 5;
function sealMaterial(U, shell) {
  const m = new THREE.MeshStandardMaterial({ roughness: .93, metalness: 0 });
  if (shell > 0) m.alphaToCoverage = true;
  const own = { uShell: { value: shell } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, own);
    sh.vertexShader = JELLY_GLSL + '\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vRest = position;
      vec3 transformed = jelly(position + normal * uShell * .021);
      vWy = (modelMatrix * vec4(transformed, 1.0)).y;`);
    sh.fragmentShader = `
      uniform vec3 cFur, cSpot; uniform float uShell; uniform vec4 uSpot[16]; uniform vec3 uBlush[2]; uniform float uBlushK;
      varying vec3 vRest; varying float vWy;
      float h3(vec3 p){ p = fract(p * .3183099 + vec3(.71,.113,.419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y),
                   mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }
    ` + sh.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 cc = cFur;
        float sp = 0.;
        for (int i = 0; i < 16; i++) if (uSpot[i].w > 0.) sp = max(sp, 1. - smoothstep(uSpot[i].w * .72, uSpot[i].w * 1.08, length(vRest - uSpot[i].xyz) + (vn(vRest * 9.) - .5) * .05));
        cc = mix(cc, cSpot, sp * .8);
        for (int i = 0; i < 2; i++) cc = mix(cc, vec3(1., .50, .54), (1. - smoothstep(.02, .17, length(vRest - uBlush[i]))) * uBlushK);
        cc *= .975 + .03 * vn(vRest * 11.) + .022 * vn(vRest * 46.);
        float alphaS = 1.;
        if (uShell > 0.) {
          vec3 gp = vRest * ${LITE ? '48.' : '66.'};
          vec3 cell = floor(gp), fr = fract(gp) - .5 - (vec3(h3(cell+3.1), h3(cell+7.7), h3(cell+1.3)) - .5) * .5;
          float len = .4 + .8 * h3(cell);
          float rad = .8 * (1. - uShell / len);
          float aa = clamp(length(fwidth(gp)) * .7, .08, .9);
          alphaS = smoothstep(-aa, aa, rad - length(fr));
          alphaS *= 1. - smoothstep(1.3, 2.8, length(fwidth(gp))) * .6;
          if (alphaS < .04) discard;
        }
        diffuseColor.rgb = cc;`)
      .replace('#include <opaque_fragment>', `
        float nv = clamp(dot(normalize(vViewPosition), normal), 0., 1.);
        outgoingLight += vec3(.22, .30, .46) * pow(1. - nv, 2.8) * .55;              // 空の色のふち光
        float contact = smoothstep(0., .6, vWy);
        outgoingLight *= mix(vec3(.82, .85, .94), vec3(1.), contact);                  // 接地の青い影
        outgoingLight += diffuseColor.rgb * vec3(.05, .07, .11) * (1. - smoothstep(0., .9, vWy)); // 氷の照り返し
        diffuseColor.a = alphaS;
        #include <opaque_fragment>
        gl_FragColor.a = alphaS;`);
  };
  m.customProgramCacheKey = () => 'seal' + (shell > 0 ? 's' : 'b');
  return m;
}
function sealDepth(U) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uShell: { value: 0 } });
    sh.vertexShader = JELLY_GLSL + '\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vRest = position; vWy = 0.; vec3 transformed = jelly(position);');
  };
  m.customProgramCacheKey = () => 'sealDepth';
  return m;
}

/* ひれ・尾：ずんぐりした平たいしずく */
function flipperGeo(len, wid, thick, spread) {
  const g = new THREE.SphereGeometry(1, 36, 24), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (x + 1) / 2;
    p.setXYZ(i, t * len, y * thick * (1.05 - .45 * t), z * wid * (1 + spread * smooth(.2, .8, t) - .3 * t));
  }
  g.computeVertexNormals();
  return g;
}

function tube(points, r0, r1, mat, seg = 14) {
  const curve = new THREE.CatmullRomCurve3(points), g = new THREE.TubeGeometry(curve, seg, 1, 7, false), p = g.attributes.position, c = V(0, 0, 0), v = V(0, 0, 0);
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c); const r = lerp(r0, r1, i / seg) * (i === 0 || i === seg ? .6 : 1);
    for (let j = 0; j <= 7; j++) { const k = i * 8 + j; v.fromBufferAttribute(p, k).sub(c).setLength(r).add(c); p.setXYZ(k, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

const eyeMat = new THREE.MeshStandardMaterial({ color: 0x151118, roughness: .1, envMap, envMapIntensity: .22 });
const muzzleMat = new THREE.MeshStandardMaterial({ color: 0xdcd6e4, roughness: 1 });
const browMat = new THREE.MeshStandardMaterial({ color: 0x625a68, roughness: .8 });
const noseMat = new THREE.MeshStandardMaterial({ color: 0x3a3238, roughness: .35, envMap, envMapIntensity: .4 });
const lineMat = new THREE.MeshStandardMaterial({ color: 0x39333a, roughness: .8 });
const whiskMat = new THREE.MeshStandardMaterial({ color: 0x756e7c, roughness: .7 });
const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const mouthMat = new THREE.MeshStandardMaterial({ color: 0x8a3242, roughness: .6 });
const tongueMat = new THREE.MeshStandardMaterial({ color: 0xff98a4, roughness: .55 });

const ball = (r, mat, s = 24) => new THREE.Mesh(new THREE.SphereGeometry(r, s, s * .75 | 0), mat);

class Seal {
  constructor(side, look) {
    this.side = side;                             // 0=左（1P） 1=右
    const C = h => ({ value: new THREE.Color(h) });
    const U = this.U = {
      uJig: { value: V(0, 0, 0) }, uWob: { value: 0 }, uPh: { value: rand(6) },
      cFur: C(look.fur), cSpot: C(look.spot), uBlushK: { value: look.blush },
      uSpot: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
      uBlush: { value: [facePoint(-.46, -.085).p, facePoint(.46, -.085).p] },
    };
    look.spots.forEach(([az, el, r], i) => {       // 背中の丸いもよう
      const d = V(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)), o = V(-.1, .7, 0);
      let t = 0; const p = V(0, 0, 0);
      for (let k = 0; k < 120; k++) { p.copy(o).addScaledVector(d, t); const f = sealSDF(p.x, p.y, p.z); if (f > -.001) break; t += Math.max(-f * .8, .002); }
      U.uSpot.value[i].set(p.x, p.y, p.z, r);
    });

    this.root = new THREE.Group(); this.root.scale.x = side ? -1 : 1;
    this.body = new THREE.Group(); this.body.matrixAutoUpdate = false; this.root.add(this.body);
    scene.add(this.root);
    const add = (g, parent, shells, depth) => {
      const h = new THREE.Group();
      const base = new THREE.Mesh(g, sealMaterial(U, 0));
      base.castShadow = true; base.receiveShadow = true; base.frustumCulled = false;
      if (depth) base.customDepthMaterial = sealDepth(U);
      h.add(base);
      for (let i = 1; i <= shells; i++) { const s = new THREE.Mesh(g, sealMaterial(U, i / shells)); s.frustumCulled = false; s.receiveShadow = true; h.add(s); }
      parent.add(h); return h;
    };
    add(sealGeometry(), this.body, SHELLS, true);

    /* ひれは揺れの影響を受けない別の uniform */
    const flat = { ...U, uJig: { value: V(0, 0, 0) }, uWob: { value: 0 }, uSpot: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uBlushK: { value: 0 } };
    const addFl = (g, shells) => {
      const h = new THREE.Group();
      const base = new THREE.Mesh(g, sealMaterial(flat, 0)); base.castShadow = true; base.receiveShadow = true; h.add(base);
      for (let i = 1; i <= shells; i++) h.add(new THREE.Mesh(g, sealMaterial(flat, i / shells)));
      this.body.add(h); return h;
    };
    const fg = flipperGeo(.72, .25, .135, .1);
    this.flip = [1, -1].map(s => { const h = addFl(fg, 2); h.rotation.order = 'YZX'; return { h, s }; });
    const tg = flipperGeo(.46, .15, .085, .75);
    for (const s of [1, -1]) { const h = addFl(tg, 2); h.position.set(-1.45, .24, s * .06); h.rotation.set(s * .15, Math.PI - s * .45, .42, 'YZX'); }

    this.buildFace();
    this.blob = makeBlob(3.7, 2.6);
    this.sp = {
      x: new Spring(0, 3.6, .72), lift: new Spring(0, 3.2, .5), lean: new Spring(0, 2.4, .48),
      sy: new Spring(1, 3.2, .36), sx: new Spring(1, 3.2, .42), flip: new Spring(0, 3.5, .65), mouth: new Spring(.45, 5, .7),
    };
    this.jigV = V(0, 0, 0); this.wob = 0; this.t = rand(9); this.blinkT = rand(1, 4); this.blink = 0;
    this.pvx = 0; this.mood = 'idle'; this.moodT = 0; this.homeX = side ? 2.6 : -2.6;
  }

  buildFace() {
    const face = this.face = new THREE.Group(); this.body.add(face);
    this.anchors = [];
    const anchor = at => { const g = new THREE.Group(); g.userData.p = at.clone(); g.position.copy(at); face.add(g); this.anchors.push(g); return g; };
    const rel = (u, v, lift, a) => facePoint(u, v, lift).p.sub(a);
    this.eyes = [-1, 1].map(s => {
      const e = facePoint(s * .272, .062, .006);
      const g = anchor(e.p);
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), e.n.clone().lerp(F_FWD, .35).normalize());
      const local = new THREE.Group(); local.quaternion.copy(q); g.add(local);
      const open = new THREE.Group(); const b = ball(.108, eyeMat, 32); b.scale.set(.92, 1.08, .52); open.add(b);
      const g1 = ball(.03, whiteMat, 14); g1.position.set(-.03, .044, .05); open.add(g1);
      const g2 = ball(.015, whiteMat, 10); g2.position.set(.032, -.04, .052); open.add(g2);
      const arc = (a0, len, y) => { const m = new THREE.Mesh(new THREE.TorusGeometry(.095, .022, 8, 24, len), lineMat); m.rotation.z = a0; m.position.set(0, y, .03); return m; };
      const happy = arc(Math.PI * .08, Math.PI * .84, -.03);
      const shut = arc(Math.PI * 1.12, Math.PI * .76, .05); shut.scale.y = .55;
      /* びっくり：まんまるの目に大きな黒目と光（こわくならないように） */
      const shock = new THREE.Group(); const w = ball(.116, whiteMat); w.scale.set(1, 1.08, .3); shock.add(w);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.116, .01, 8, 32), lineMat); ring.scale.y = 1.08; ring.position.z = .022; shock.add(ring);
      const dot = ball(.078, eyeMat, 20); dot.scale.set(1, 1.05, .45); dot.position.z = .036; shock.add(dot);
      const h1 = ball(.026, whiteMat, 10); h1.position.set(-.024, .032, .072); shock.add(h1);
      const h2 = ball(.012, whiteMat, 8); h2.position.set(.026, -.028, .072); shock.add(h2);
      local.add(open, happy, shut, shock);
      return { open, happy, shut, shock };
    });
    /* まゆ：きりっ と しょんぼり */
    this.brows = { angry: [], sad: [] };
    for (const s of [-1, 1]) {
      const c = facePoint(s * .27, .22, 0).p, g = anchor(c);
      const mk = (vi, vo) => tube([rel(s * .165, vi, .034, c), rel(s * .255, (vi + vo) / 2 + .006, .036, c), rel(s * .345, vo, .034, c)], .0148, .0125, browMat, 10);
      const a = mk(.17, .226), d = mk(.252, .19); g.add(a, d);
      this.brows.angry.push(a); this.brows.sad.push(d);
    }
    /* 鼻まわりのふくらみ（ひげ袋） */
    for (const s of [-1, 1]) {
      const m0 = facePoint(s * .052, -.082, .006), g = anchor(m0.p);
      const m = ball(.066, muzzleMat, 24); m.scale.set(1.05, .88, .5); m.quaternion.setFromUnitVectors(V(0, 0, 1), m0.n); g.add(m);
    }
    /* 鼻 */
    {
      const n = facePoint(0, -.046, .037), g = anchor(n.p);
      const geo = new THREE.SphereGeometry(.048, 28, 18), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / .048; p.setXYZ(i, p.getX(i) * (1 + .32 * y), p.getY(i) * .66, p.getZ(i) * .62); }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, noseMat); m.quaternion.setFromUnitVectors(V(0, 0, 1), n.n); g.add(m);
    }
    /* 口 */
    {
      const c = facePoint(0, -.135, .012), g = this.mouthG = anchor(c.p);
      const local = new THREE.Group(); local.quaternion.setFromUnitVectors(V(0, 0, 1), c.n); g.add(local);
      const open = this.mouthOpen = new THREE.Group();
      const hole = ball(.078, mouthMat); hole.scale.set(1, 1.08, .34); open.add(hole);
      const tg = ball(.052, tongueMat); tg.scale.set(1.08, .72, .42); tg.position.set(0, -.038, .017); open.add(tg);
      local.add(open);
      const w = this.mouthW = new THREE.Group(), o = c.p;
      for (const s of [-1, 1]) w.add(tube([rel(0, -.108, .04, o), rel(s * .048, -.162, .022, o), rel(s * .108, -.13, .02, o)], .012, .008, lineMat, 12));
      const sad = this.mouthSad = new THREE.Group();
      sad.add(tube([rel(-.09, -.185, .02, o), rel(-.045, -.142, .022, o), rel(0, -.172, .024, o), rel(.045, -.142, .022, o), rel(.09, -.185, .02, o)], .011, .011, lineMat, 20));
      g.add(w, sad);
    }
    /* ひげ */
    for (const s of [-1, 1]) {
      const c = facePoint(s * .46, -.11, 0).p, g = anchor(c);
      for (let i = 0; i < 3; i++) {
        const v = -.055 - i * .07;
        g.add(tube([rel(s * .43, v, .02, c), rel(s * .515, v + .004 - i * .009, .032, c), rel(s * .6, v + .006 - i * .022, .042, c)], .0088, .0045, whiskMat, 12));
      }
    }
    this.mouthLocal = facePoint(0, -.17, .1).p;
  }

  /* 口の位置（ワールド座標） */
  mouthWorld(out) {
    jellyJS(this.mouthLocal, this.U, out).add(this.mouthLocal);
    this.root.updateMatrixWorld(true);
    return out.applyMatrix4(this.body.matrixWorld);
  }
  setMood(m) { if (this.mood !== m) { this.mood = m; this.moodT = 0; } }
  kick(a) { this.wob = Math.min(1.6, this.wob + a); }

  update(dt, o) {      // o = { x, lift, lean, sx, sy, flip, mouth, eyes, brows, lips }
    this.t += dt; this.moodT += dt;
    const S = this.sp;
    S.x.t = o.x; S.lift.t = o.lift; S.lean.t = o.lean; S.sy.t = o.sy; S.sx.t = o.sx; S.flip.t = o.flip; S.mouth.t = o.mouth;
    for (const k in S) S[k].step(dt);

    /* 加速度と逆へお肉が遅れる */
    const vx = S.x.v + S.lean.v * .8, ax = clamp((vx - this.pvx) / Math.max(dt, 1e-3), -40, 40); this.pvx = vx;
    const j = this.U.uJig.value, jv = this.jigV, n = Math.ceil(dt * 120), h = dt / Math.max(1, n);
    for (let i = 0; i < n; i++) {
      jv.x += (-j.x * 150 - jv.x * 5.5 - ax * .34) * h; jv.y += (-j.y * 170 - jv.y * 6 - S.sy.v * 2.2) * h;
      j.x += jv.x * h; j.y += jv.y * h;
    }
    j.x = clamp(j.x, -.22, .22); j.y = clamp(j.y, -.14, .14);
    this.wob *= Math.exp(-dt * 2.4);
    this.U.uWob.value = this.wob; this.U.uPh.value += dt * 19;

    const br = Math.sin(this.t * 2.3) * .013;
    const sx = S.sx.x * (1 - br * .5), sy = clamp(S.sy.x + br, .5, 1.4), sz = 1 + (1 - sy) * .45;
    this.body.matrix.set(
      sx, S.lean.x * sy, 0, S.x.x,
      0, sy, 0, Math.max(0, S.lift.x),
      0, 0, sz, 0,
      0, 0, 0, 1);
    this.body.matrixWorldNeedsUpdate = true;
    this.root.position.x = this.homeX;

    /* 顔の部品を体の揺れに合わせる */
    const tmp = Seal.tmp;
    for (const a of this.anchors) a.position.copy(a.userData.p).add(jellyJS(a.userData.p, this.U, tmp));

    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = .22; this.blinkT = rand(2.2, 5); }
    this.blink -= dt;
    const eyes = o.eyes === 'open' && this.blink > 0 ? 'shut' : o.eyes;
    for (const e of this.eyes) for (const k of ['open', 'happy', 'shut', 'shock']) e[k].visible = k === eyes;
    for (const k of ['angry', 'sad']) for (const m of this.brows[k]) m.visible = o.brows === k;
    this.mouthOpen.visible = o.lips === 'open'; this.mouthW.visible = o.lips === 'w'; this.mouthSad.visible = o.lips === 'sad';
    const mo = Math.max(.12, S.mouth.x);
    const mx = .5 + mo * .36, my = .42 + mo * .86;
    this.mouthOpen.scale.set(mx, my, .8 + mo * .2);
    this.mouthOpen.position.set(0, .028 - .082 * my, 0);            // 上のふちを鼻の下にそろえる

    /* 前ひれ：ふだんは後ろへ、飛びつくときは前へ */
    for (const f of this.flip) {
      const k = S.flip.x, a = f.s > 0;
      f.h.position.set(.3 + k * .45, .2 + Math.max(0, k) * .05, f.s * (.9 - k * .1));
      f.h.rotation.set(f.s * -.1, lerp(Math.PI + f.s * .36, f.s * .55, clamp(k, 0, 1)), -.05 + Math.sin(clamp(k, 0, 1) * Math.PI) * .5);
    }
    this.blob.position.x = this.homeX + (this.side ? -1 : 1) * (S.x.x - .05);
    this.blob.scale.x = 3.6 * sx; this.blob.material.opacity = clamp(1 - S.lift.x * 1.6, .35, 1);
  }
}
Seal.tmp = V(0, 0, 0);
