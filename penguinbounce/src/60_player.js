/* ================= プレイヤーの物理 ================= */
const CFG = { R: .57, H: 1.35, G: 26, JUMP: 10.3, WALK: 4.4, RUN: 7.0, STEP: .36 };
const penguin = new Penguin(); scene.add(penguin.root);
const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: softDot, color: 0x163a66, transparent: true, opacity: .34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
blob.renderOrder = 2; scene.add(blob);

const P = {
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: Math.PI, grounded: true, gc: null, mode: 'play', t: 0,
  coyote: 0, buffer: 0, pre: -1, bounced: false, invuln: 0, cp: -1, falls: 0, slide: false, run: false, steer: 0, moving: false,
  spinRate: 9, stepDist: 0, foot: 1, pile: null, time: 0
};
const input = { mx: 0, mz: 0, jump: false, run: false };   // mx,mz はワールド座標の向き

function overlapXZ(c, x, z, r) {
  if (c.k === 'c') return (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r * .5) ** 2;
  const cx = clamp(x, c.minX, c.maxX), cz = clamp(z, c.minZ, c.maxZ);
  return (x - cx) ** 2 + (z - cz) ** 2 < r * r;
}
function pushOutXZ(c, p, R) {
  if (c.k === 'c') {
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + R;
    if (d >= m) return;
    if (d < 1e-6) { p.x = c.x + m; return; }
    p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; return;
  }
  const cx = clamp(p.x, c.minX, c.maxX), cz = clamp(p.z, c.minZ, c.maxZ);
  const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
  if (d2 >= R * R) return;
  if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (R - d) / d; p.x += dx * k; p.z += dz * k; return; }
  const o = [p.x - c.minX, c.maxX - p.x, p.z - c.minZ, c.maxZ - p.z], m = Math.min(...o);
  if (m === o[0]) p.x = c.minX - R; else if (m === o[1]) p.x = c.maxX + R; else if (m === o[2]) p.z = c.minZ - R; else p.z = c.maxZ + R;
}
/* (x,z) で、maxTop 以下のいちばん高い足場 */
function groundAt(x, z, maxTop) {
  let h = -Infinity, hit = null;
  const r = CFG.R * .66;
  for (const c of world.colliders) {
    if (c.solid) continue;
    if (c.k === 't') {
      const t = trackAt(c, z);
      if (t && Math.abs(x - t.x) < c.hw + .2 && t.y <= maxTop && t.y > h) { h = t.y; hit = c; }
      continue;
    }
    if (c.maxY > maxTop || c.maxY <= h) continue;
    if (overlapXZ(c, x, z, r)) { h = c.maxY; hit = c; }
  }
  return { h, c: hit };
}

function knock(dx, dz, power) {
  if (P.invuln > 0 || P.mode !== 'play') return;
  const l = Math.hypot(dx, dz) || 1;
  P.mode = 'tumble'; P.t = 1.1; P.vel.set(dx / l * power, 6, dz / l * power); P.grounded = false; P.gc = null; P.pre = -1;
  P.yaw = Math.atan2(dx, dz); penguin.squash(.22); penguin.setFace('dizzy');
  Sound.bofu(); FX.burst(P.pos, 18, 3, .22);
  cameraShake(.16);
}
function respawn(manual = false) {
  if (P.mode === 'respawn' || P.mode === 'clear') return;
  P.mode = 'respawn'; P.t = 0; P.done = false;
  if (!manual) P.falls++;
  $('#fade').classList.add('on'); Sound.fallDown();
}
function spawnPoint() {
  if (P.cp >= 0) { const c = world.checkpoints[P.cp]; return [c.x, c.y, c.z]; }
  return STAGES[stageIndex].spawn;
}
function placePlayer(x, y, z, drop) {
  P.pos.set(x, y + drop, z); P.vel.set(0, 0, 0); P.grounded = drop === 0; P.gc = drop === 0 ? groundAt(x, z, y + .1).c : null;
  P.yaw = Math.PI; P.mode = 'play'; P.pre = -1; P.buffer = 0; P.slide = false; P.bounced = false; P.pile = null;
  penguin.prevVel.set(0, 0, 0); penguin.belly.set(0, 0, 0); penguin.bellyV.set(0, 0, 0); penguin.top.set(0, 0, 0); penguin.topV.set(0, 0, 0); penguin.spin = 0; penguin.setFace('normal');
}

function doBounce(pad) {
  P.vel.y = pad.power + (input.jump ? 1.3 : 0); P.grounded = false; P.gc = null; P.bounced = true; P.coyote = 0; P.pre = -1; P.buffer = 0;
  pad.v -= 9; penguin.squash(.3, .7); penguin.stretch(11); Sound.boing(); FX.burst(P.pos, 14, 2.6, .18, [1, .86, .4]);
}
function onLand(impact, g) {
  P.grounded = true; P.gc = g.c; P.bounced = false;
  if (g.c && g.c.pad) { doBounce(g.c.pad); return; }
  if (P.mode === 'play') for (const pile of world.piles) {
    if (impact > 4 && Math.abs(P.pos.y - pile.y) < .6 && (P.pos.x - pile.x) ** 2 + (P.pos.z - pile.z) ** 2 < (pile.r * .8) ** 2) {
      P.mode = 'buried'; P.t = .8; P.pile = pile; P.vel.set(0, 0, 0); pile.v += 5.5; penguin.squash(.34); penguin.setFace('surprise');
      FX.burst(_v1.set(P.pos.x, P.pos.y + 1, P.pos.z), 46, 4.4, .26); Sound.bofu(); return;
    }
  }
  if (impact > 3) {
    penguin.squash(impact * .028);
    const soft = !g.c || g.c.surf === 'snow' || g.c.surf === 'ramp';
    FX.burst(P.pos, Math.min(30, impact * 2 | 0), 1.2 + impact * .14, .18, soft ? undefined : [.75, .9, 1]);
    Sound.land(clamp(impact / 16, .25, 1));
    if (impact > 9) cameraShake(clamp((impact - 8) * .012, .03, .16));
  }
}
const _v1 = new THREE.Vector3();

function updatePlayer(dt) {
  P.invuln = Math.max(0, P.invuln - dt);
  if (P.mode === 'respawn') {
    P.t += dt;
    if (P.t > .25 && !P.done) {
      P.done = true; const [x, y, z] = spawnPoint(); placePlayer(x, y, z, 3.2); P.mode = 'respawn'; penguin.setFace('surprise'); snapCamera();
      $('#fade').classList.remove('on');
    }
    if (P.t > .42) { P.mode = 'play'; P.invuln = 1; penguin.setFace('normal'); toast('ぽんっ！ もういちど'); Sound.pop(); FX.burst(P.pos, 20, 2.4, .2); }
    return;
  }
  /* 動く足場に乗っているあいだは一緒に動く */
  if (P.grounded && P.gc && P.gc.k !== 't') { P.pos.x += P.gc.dx; P.pos.y += P.gc.dy; P.pos.z += P.gc.dz; }

  if (P.mode === 'buried') {
    P.t -= dt;
    P.pos.x = damp(P.pos.x, P.pile.x, 10, dt); P.pos.z = damp(P.pos.z, P.pile.z, 10, dt);
    if (P.t <= 0) {
      P.mode = 'play'; P.vel.set(input.mx * 4, 11.5, input.mz * 4); P.grounded = false; P.gc = null; P.bounced = true;
      P.pile.v -= 7; penguin.stretch(10); penguin.setFace('normal'); Sound.boing(.6); FX.burst(_v1.set(P.pos.x, P.pos.y + 1, P.pos.z), 34, 3.6, .22);
    }
    return;
  }

  const ctl = P.mode === 'play';
  let mx = ctl ? input.mx : 0, mz = ctl ? input.mz : 0;
  const mag = Math.hypot(mx, mz); if (mag > 1) { mx /= mag; mz /= mag; }
  P.moving = mag > .12;
  P.run = ctl && input.run && P.moving;
  const wasSlide = P.slide;
  P.slide = ctl && ((P.grounded && P.gc?.surf === 'slide') || (wasSlide && !P.grounded));
  if (P.slide && !wasSlide) Sound.slideStart();

  if (P.mode === 'tumble') {
    P.t -= dt;
    if (P.grounded) { const k = Math.exp(-2.6 * dt); P.vel.x *= k; P.vel.z *= k; }
    if (P.t <= 0 && P.grounded) { P.mode = 'getup'; P.t = .42; P.vel.set(0, 3.6, 0); P.grounded = false; penguin.setFace('surprise'); Sound.flap(); }
  } else if (P.mode === 'getup') {
    P.t -= dt;
    if (P.t <= 0 && P.grounded) { P.mode = 'play'; P.invuln = 1.3; penguin.setFace('normal'); penguin.squash(.12); }
  } else if (P.mode === 'clear') {
    const k = Math.exp(-6 * dt); P.vel.x *= k; P.vel.z *= k;
  } else if (P.slide) {
    const t = P.gc?.k === 't' ? trackAt(P.gc, P.pos.z) : null;
    const want = mz > .5 ? 6.5 : input.run ? 13.5 : 11;   // 手前に倒すとブレーキ
    let vz = P.vel.z;
    if (vz > -6) vz -= 16 * dt;
    vz = damp(vz, -want, 1.3, dt);
    P.vel.z = vz;
    P.vel.x = damp(P.vel.x, mx * 6 + (t ? t.curve * vz : 0), 5, dt);
    P.steer = damp(P.steer, mx, 8, dt);
  } else {
    const surf = P.gc?.surf;
    const speed = P.run ? CFG.RUN : CFG.WALK;
    let rate = !P.grounded ? (P.moving ? 5.5 : .8) : surf === 'ice' ? (P.moving ? 6 : 2.2) : surf === 'bridge' ? (P.moving ? 7 : 2.8) : 15;
    let sx = mx * speed, sz = mz * speed;
    if (!P.grounded && P.bounced && !P.moving) rate = .3;
    if (P.grounded) for (const pl of world.piles) if (Math.abs(P.pos.y - pl.y) < .6 && (P.pos.x - pl.x) ** 2 + (P.pos.z - pl.z) ** 2 < (pl.r * .85) ** 2) { sx *= .55; sz *= .55; }
    P.vel.x = damp(P.vel.x, sx, rate, dt); P.vel.z = damp(P.vel.z, sz, rate, dt);
    if (P.moving) P.yaw = dampAngle(P.yaw, Math.atan2(mx, mz), 13, dt);
  }
  if (P.slide) P.yaw = dampAngle(P.yaw, Math.atan2(P.vel.x, P.vel.z), 7, dt);

  /* ジャンプ：押した直後にほんの少し縮んでから跳ぶ */
  P.coyote = P.grounded ? .13 : P.coyote - dt;
  P.buffer -= dt;
  if (ctl && P.buffer > 0 && P.coyote > 0 && P.pre < 0) { P.pre = .055; P.buffer = 0; penguin.squash(.17, .1); }
  if (P.pre >= 0) {
    P.pre -= dt;
    if (P.pre < 0) {
      if (ctl) { P.vel.y = CFG.JUMP; P.grounded = false; P.gc = null; P.coyote = 0; penguin.sq = Math.max(penguin.sq, .92); penguin.stretch(8.5); Sound.jump(); FX.burst(P.pos, 7, 1.4, .14); }
      P.pre = -1;
    }
  }
  if (!P.grounded) {
    const g = CFG.G * (P.vel.y > 0 && !input.jump && !P.bounced && P.mode === 'play' ? 1.75 : 1);
    P.vel.y = Math.max(-22, P.vel.y - g * dt);
  }

  /* 移動と当たり判定（細かく区切って、すり抜けを防ぐ） */
  const speed3 = Math.max(Math.hypot(P.vel.x, P.vel.z), Math.abs(P.vel.y));
  const n = Math.max(1, Math.ceil(speed3 * dt / .16)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const prevY = P.pos.y;
    P.pos.x += P.vel.x * h; P.pos.z += P.vel.z * h;
    for (const c of world.colliders) {
      if (c.k === 't') {
        if (!c.rails) continue;
        const t = trackAt(c, P.pos.z);
        if (t && P.pos.y > t.y - .7 && P.pos.y < t.y + 1.1) { const lim = c.hw - CFG.R * 1.05; if (Math.abs(P.pos.x - t.x) < c.hw + .5) P.pos.x = clamp(P.pos.x, t.x - lim, t.x + lim); }
        continue;
      }
      if (c.maxY > P.pos.y + (P.grounded ? CFG.STEP : .12) && c.minY < P.pos.y + CFG.H) pushOutXZ(c, P.pos, CFG.R * .82);
    }
    P.pos.y += P.vel.y * h;
    if (P.vel.y > 0) {
      for (const c of world.colliders) if (c.k !== 't' && c.minY >= prevY + CFG.H - .05 && c.minY < P.pos.y + CFG.H && overlapXZ(c, P.pos.x, P.pos.z, CFG.R * .6)) { P.pos.y = c.minY - CFG.H; P.vel.y = 0; }
    } else {
      const g = groundAt(P.pos.x, P.pos.z, Math.max(prevY, P.pos.y) + (P.grounded ? CFG.STEP : .14));
      if (P.grounded) {
        if (g.c && g.h > P.pos.y - .32) { P.pos.y = g.h; P.vel.y = 0; if (P.gc !== g.c) { P.gc = g.c; if (g.c.pad) doBounce(g.c.pad); } }
        else { P.grounded = false; P.gc = null; }
      } else if (g.c && P.pos.y <= g.h) {
        const impact = -P.vel.y; P.pos.y = g.h; P.vel.y = 0; onLand(impact, g);
        if (P.mode === 'buried') break;
      }
    }
  }

  if (P.pos.y < world.killY) { if (P.mode !== 'clear') respawn(); return; }

  if (P.mode === 'play') {
    for (const b of world.bars) {
      const dx = P.pos.x - b.x, dz = P.pos.z - b.z, ux = Math.cos(b.a), uz = -Math.sin(b.a);
      const t = clamp(dx * ux + dz * uz, -b.len, b.len), d = Math.hypot(dx - ux * t, dz - uz * t);
      if (d < .55 && P.pos.y < b.y + .14 && P.pos.y + 1.2 > b.y - .14) {
        const s = Math.sign(t * b.speed) || 1;
        knock(-Math.sin(b.a) * s, -Math.cos(b.a) * s, 4.6);
      }
    }
    for (const b of world.balls) {
      const d = Math.hypot(P.pos.x - b.m.position.x, P.pos.y + .65 - b.y, P.pos.z - b.z);
      if (d < b.r + .4) knock((P.pos.x - b.m.position.x) * .7, 1, 5.5);
    }
  }

  /* 足あとと足音 */
  if (P.grounded && P.mode === 'play' && !P.slide && P.moving) {
    P.stepDist += Math.hypot(P.vel.x, P.vel.z) * dt;
    if (P.stepDist > (P.run ? .85 : .55)) {
      P.stepDist = 0; P.foot *= -1;
      const soft = P.gc && (P.gc.surf === 'snow' || P.gc.surf === 'ramp');
      Sound.step(soft);
      if (soft) {
        const c = Math.cos(P.yaw), s = Math.sin(P.yaw);
        if (P.gc.surf === 'snow') FX.footprint(P.pos.x + c * .27 * P.foot, P.pos.y, P.pos.z - s * .27 * P.foot, P.yaw + Math.PI);
        if (P.run) FX.burst(P.pos, 3, 1, .13);
      }
    }
  }
  if (P.slide && P.grounded && Math.random() < dt * 40) FX.emit(P.pos.x + (Math.random() - .5) * .8, P.pos.y + .1, P.pos.z + .4, (Math.random() - .5) * 2, 1 + Math.random() * 1.6, 2, .16, .5, 7);

  if (P.mode !== 'clear') {
    for (let i = 0; i < world.checkpoints.length; i++) {
      const c = world.checkpoints[i];
      if (!c.on && Math.abs(P.pos.z - c.z) < 1.4 && Math.abs(P.pos.x - c.x) < 6 && Math.abs(P.pos.y - c.y) < 1.6 && P.grounded) {
        c.on = true; c.pop = 1; c.flag.material.color.set(0xffa322); c.flag.material.emissive.set(0x3a2000);
        P.cp = i; updateCpHud(); toast('チェックポイント！'); Sound.checkpoint();
        FX.burst(_v1.set(c.g.position.x, c.y + 1.8, c.z), 26, 2.8, .16, [1, .82, .35]);
      }
    }
    const G = world.goal;
    if (G && Math.abs(P.pos.x - G.x) < 2.6 && Math.abs(P.pos.z - G.z) < .9 && Math.abs(P.pos.y - G.y) < 3 && P.mode === 'play') startClear();
  }
}
