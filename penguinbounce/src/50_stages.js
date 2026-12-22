/* ================= 3 つのステージ =================
   route は自動テストと、カメラの「進む向き」の手がかり： [x, z, {jump, wait, run}] */
function sidePines(z0, z1, xs, y, seed, n) {
  const R = rng(seed), list = [];
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, x = side * (xs + R() * 5), z = lerp(z0, z1, (i + R()) / n);
    list.push([x, y, z, .75 + R() * .9]);
  }
  pines(stageG, list);
  /* 木の生えている雪の小島 */
  for (const [x, yy, z, s] of list) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1.5 * s, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), MAT.powder); m.scale.y = .3; m.position.set(x, yy - .25 * s, z); m.receiveShadow = true; stageG.add(m);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(1.5 * s, 1.1 * s, 2.6, 9), MAT.iceDeep); b.position.set(x, yy - .25 * s - 1.3, z); stageG.add(b);
  }
}
function edgeTrees(list) {
  pines(stageG, list);
  for (const [x, y, z, s] of list) cylCol(x, z, y + 3 * s, .45 * s, 3 * s, 'snow', { solid: true });
}
function seaDecor(y, seed, n, z0, z1, near) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, x = side * (near + R() * 45), z = lerp(z0, z1, R());
    iceberg(stageG, x, y, z, 1.2 + R() * 4.5, i * 7 + seed);
  }
}

const STAGES = [
{
  no: 'STAGE 01', name: 'SNOWY PLAYGROUND', jp: 'ゆきのあそび場', desc: '走る・跳ぶ・はずむ。まずは雪原で、ぷよぷよの練習。',
  spawn: [0, 0, 7],
  build() {
    world.killY = -1.7;
    buildSea(stageG, -2.3); buildMountains(stageG, -8, 5);
    seaDecor(-2.3, 3, 26, 30, -170, 21);
    sidePines(8, -140, 14, -.6, 11, 30);

    snowBlock(0, -2, 0, 20, 28, 3.4);
    edgeTrees([[-8.6, 0, 8, 1.1], [-8, 0, 3, .8], [8.4, 0, 7, .95], [8.8, 0, -10, 1.15], [-8.8, 0, -12, 1], [-7.4, 0, -14.4, .7], [7.2, 0, -14, .75]]);
    signBoard(-3.4, 0, 3.6, { icon: '➜', msg: 'WASD / 矢印で歩く。Shift を押すと走るよ', touch: '左のスティックで歩く。「ダッシュ」で走るよ' }, .35);
    signBoard(4.6, 0, .6, { icon: '▲', msg: 'Space でジャンプ！長く押すと高く跳べる', touch: '右のボタンでジャンプ！長く押すと高く跳べる' }, -.3);
    icePlatform(-2.5, -5, .7, 4.4, 2.2, .7); icePlatform(-2.5, -8.2, 1.4, 4.4, 2.6, 1.4);
    snowPile(4.8, -8, 0, 1.7);
    signBoard(6.9, 0, -4.6, { icon: '●', msg: 'ふかふかの雪の山に、ジャンプでとびこんでみよう！' }, -.5);

    icePlatform(0, -19, .15, 4.2, 4); icePlatform(1.8, -24.3, .45, 3.8, 3.8); icePlatform(-.4, -29.2, .2, 3.8, 3.6);

    snowBlock(0, -41, 0, 16, 18, 3.4, 'packed');
    checkpoint(0, 0, -34.5);
    edgeTrees([[-6.6, 0, -36, 1], [6.8, 0, -39, .85], [-6.4, 0, -48, .8], [6.6, 0, -48, 1.05]]);
    bouncePad(0, -47.2, 0, 17.5, 1.55);
    signBoard(-3.2, 0, -43, { icon: '↑', msg: 'トランポリン！乗って、前に進みながら大ジャンプ' }, .3);

    snowBlock(0, -59, 4, 12, 18, 7.4);
    checkpoint(0, 4, -53.5);
    edgeTrees([[-5, 4, -55, .7], [4.9, 4, -63, .85], [-5, 4, -65.5, .6]]);
    signBoard(3.4, 4, -64.5, { icon: '≫', msg: '氷のすべり台！乗るだけで、おなかですべるよ' }, -.3);

    track([[-67.9, 0, 4], [-76, 2.4, 2.7], [-84, -1.6, 1.1], [-92.2, 0, 0]], 5.6, 'slide', { rails: true });

    snowBlock(0, -101, 0, 14, 18, 3.4);
    checkpoint(0, 0, -96);
    snowPile(-3.4, -103, 0, 1.5);
    edgeTrees([[-5.8, 0, -95, .9], [5.8, 0, -99, 1.1], [5.4, 0, -108, .75]]);

    icePlatform(0, -113.6, .6, 3.6, 3.2); icePlatform(1.9, -118.4, 1.25, 3.4, 3.4); icePlatform(-.6, -123, 1.9, 3.4, 3.2);

    snowBlock(0, -133, 1.9, 14, 14, 5.2, 'packed');
    edgeTrees([[-5.6, 1.9, -129, .9], [5.6, 1.9, -130, 1], [-5.4, 1.9, -138, 1.1], [5.2, 1.9, -138.4, .8]]);
    goalGate(0, 1.9, -135);

    world.route = [[0, 2], [3, -2], [1.5, -14.6], [0, -19, { jump: 1 }], [1.8, -24.3, { jump: 1 }], [-.4, -29.2, { jump: 1 }], [0, -34.5, { jump: 1 }], [0, -47.2], [0, -53.5, { pad: 1 }], [0, -66], [0, -69], [2.4, -76], [-1.6, -84], [0, -96], [0, -108.8],
      [0, -113.6, { jump: 1 }], [1.9, -118.4, { jump: 1 }], [-.6, -123, { jump: 1 }], [0, -128.5, { jump: 1 }], [0, -135.5]];
  }
},
{
  no: 'STAGE 02', name: 'FROZEN SKY', jp: 'こおりの空', desc: '雲の上の浮き氷。回る棒をとびこえ、動く足場をわたろう。',
  spawn: [0, 10, 2.5],
  build() {
    world.killY = 3.5;
    cloudSea(stageG, -2); buildMountains(stageG, -55, 9);
    const R = rng(41);
    for (let i = 0; i < 26; i++) {   // まわりに浮かぶ氷
      const side = i % 2 ? 1 : -1, x = side * (16 + R() * 38), y = 2 + R() * 22, z = 12 - i * 6.4;
      const b = iceberg(stageG, x, y, z, 1 + R() * 2.6, i * 3 + 1);
      world.animate.push((dt, t) => { b.position.y = y + Math.sin(t * .5 + i) * .6; });
      if (i % 3 === 0) { const s = .8 + R() * .6; island(side * (24 + R() * 14), z - 4, 7 + R() * 12, 5, 5); const c = world.colliders.pop(); pines(stageG, [[c.x, c.maxY, c.z, s]]); }
    }

    island(0, 0, 10, 10, 10);
    edgeTrees([[-4, 10, 3, .8], [4, 10, -2.6, .7]]);
    signBoard(3, 10, 1, { icon: '!', msg: '落ちても大丈夫。チェックポイントからすぐ再開できるよ' }, -.4);
    icePlatform(0, -8.6, 10.4, 3.6, 3.6); icePlatform(2.2, -13.2, 10.9, 3.4, 3.4); icePlatform(-.4, -17.6, 11.4, 3.4, 3.2);

    island(0, -26, 11.4, 10, 9, 'packed');
    spinningBar(0, -26, 11.4, 4.0, 1.25, .4);
    signBoard(-4, 11.4, -22.6, { icon: '↻', msg: '回る棒は、近づいてきたらジャンプでとびこえよう' }, .4);

    island(0, -36, 11.4, 7, 6);
    checkpoint(0, 11.4, -35);

    movingPlatform(0, -43.2, 11.4, 4, 4, t => [Math.sin(t * .75) * 2.4, 0, 0]);
    movingPlatform(0, -49.6, 11.4, 4, 4, t => [-Math.sin(t * .75) * 2.4, 0, 0]);
    island(0, -56.2, 11.4, 6, 5.6);
    checkpoint(0, 11.4, -55.4, -1);

    island(0, -63.6, 11.4, 4.4, 4.4, 'packed'); bouncePad(0, -64, 11.4, 15.5);
    island(0, -69.8, 13.5, 4.2, 4.6); bouncePad(0, -69.8, 13.5, 16);
    island(0, -75.6, 15.5, 4.2, 4.2); bouncePad(0, -75.6, 15.5, 17.5);
    island(0, -83, 18, 8, 9);
    checkpoint(0, 18, -81.5);

    track([[-87.3, 0, 18], [-92, 1.3, 18], [-97, -1.1, 18], [-102.2, 0, 18]], 1.9, 'bridge', { thick: .45 });
    signBoard(-3, 18, -86, { icon: '〜', msg: '氷の橋はつるつる。ゆっくり、まっすぐ渡ろう' }, .3);

    island(0, -110, 18, 11, 16, 'packed');
    spinningBar(0, -106.4, 18, 3.0, 1.35, 1.2);
    spinningBar(0, -112.2, 18, 3.0, -1.5, 2.6);
    checkpoint(0, 18, -116.6, 1);

    movingPlatform(0, -121.8, 18, 3.8, 3.8, t => [0, 2.5 - Math.cos(t * .7) * 2.5, 0]);

    island(0, -131.6, 22.4, 10, 12);
    edgeTrees([[-4, 22.4, -128.6, .7], [4, 22.4, -129.6, .8], [-3.9, 22.4, -136.6, .9]]);
    goalGate(0, 22.4, -133.6);

    world.route = [[0, -4], [0, -8.6, { jump: 1 }], [2.2, -13.2, { jump: 1 }], [-.4, -17.6, { jump: 1 }], [0, -22.6, { jump: 1 }], [4.4, -23], [4.4, -29.4], [0, -30], [0, -35, { jump: 1 }], [0, -38.6],
      [0, -43.2, { mover: 0, jump: 1 }], [0, -49.6, { mover: 1, jump: 1 }], [0, -54.5, { jump: 1 }], [0, -58.6], [0, -64, { jump: 1 }], [0, -69.8, { pad: 1 }], [0, -75.6, { pad: 1 }], [0, -81, { pad: 1 }], [0, -87.6], [1.3, -92], [-1.1, -97], [0, -103],
      [4.4, -103.4], [4.4, -116], [0, -117.2], [0, -121.8, { mover: 2, jump: 1, low: 1 }], [0, -127.6, { rise: 22.3, jump: 1 }], [0, -134.6]];
  }
},
{
  no: 'STAGE 03', name: 'THE SNOW SUMMIT', jp: 'ゆきやまのいただき', desc: '雪玉の坂、長いすべり台、大ジャンプ。山頂のゴールへ。',
  spawn: [0, 0, 3],
  build() {
    world.killY = -7;
    buildSea(stageG, -22); buildMountains(stageG, -34, 13);
    const R = rng(77);
    const list = [];
    for (let i = 0; i < 46; i++) { const side = i % 2 ? 1 : -1; list.push([side * (15 + R() * 22), -9 + R() * 4 + i * .08, 12 - i * 5, 1 + R() * 1.8]); }
    for (const [x, y, z, s] of list) {   // 木の生える峰
      const m = new THREE.Mesh(peakGeometry(4.5 * s, y + 23, (x * 13) | 0, 20, 8), peakMat); m.position.set(x, -23, z); stageG.add(m);
    }
    pines(stageG, list.map(([x, y, z, s]) => [x, y - .6, z, s * .9]));

    snowBlock(0, 0, 0, 12, 12, 4);
    edgeTrees([[-4.8, 0, 3.6, .9], [4.8, 0, 2, 1], [-4.6, 0, -4, .65]]);
    signBoard(3.2, 0, -2, { icon: '▲', msg: 'ここからは山登り。頂上の旗をめざそう！' }, -.35);
    snowBlock(-2, -10, 1.2, 4, 4, 2.4); snowBlock(1.8, -15, 2.4, 3.6, 3.6, 2.4, 'packed');
    movingPlatform(0, -20.6, 3.4, 3.8, 3.8, t => [Math.sin(t * .7) * 2.4, 0, 0]);
    icePlatform(0, -26.2, 4.4, 4, 4);
    snowBlock(0, -33.2, 5.4, 9, 7.4, 4.4);
    checkpoint(0, 5.4, -32);
    signBoard(-3.6, 5.4, -34.4, { icon: '●', msg: '大きな雪玉がころがってくる！道を選んでよけよう' }, .35);

    const slope = track([[-36.9, 0, 5.4], [-60.2, 0, 12]], 9, 'ramp', { rails: true, thick: 1.6 });
    roller({ track: slope, from: -59.4, to: -38.2, lanes: [-2.9, 0, 2.9], radius: 1.0, speed: 5.4, interval: 2.3, first: .5 });
    snowBlock(0, -66, 12, 10, 12, 4.5, 'ripple');
    checkpoint(0, 12, -63);
    edgeTrees([[-4.1, 12, -64, .8], [4.1, 12, -70.5, .7]]);
    bouncePad(0, -70.4, 12, 23, 1.6);
    signBoard(3.2, 12, -66.6, { icon: '⇧', msg: '大型トランポリン！前に進みながら、空へ！' }, -.3);
    snowBlock(0, -79.6, 19, 9, 12, 4, 'ripple');
    checkpoint(0, 19, -78);
    snowPile(-3, -82.2, 19, 1.2);

    track([[-85.5, 0, 19], [-96, 3.4, 16.8], [-106, -3.2, 14.4], [-116, 0, 12.2]], 6.2, 'slide', { rails: true });
    track([[-118.6, 0, 11.5], [-128, -3.4, 9.6], [-138, 3, 7.6], [-148.2, 0, 6]], 6.2, 'slide', { rails: true });

    snowBlock(0, -153, 6, 8, 10, 4);
    checkpoint(0, 6, -151.5);
    track([[-157.9, 0, 6], [-163, -1.4, 6], [-168, 1.2, 6], [-172.2, 0, 6]], 1.9, 'bridge', { thick: .45 });
    snowBlock(0, -178.4, 6, 10, 12.6, 4, 'packed');
    spinningBar(0, -177, 6, 3.3, 1.3, .2);
    bouncePad(0, -182.6, 6, 22.5, 1.5);
    checkpoint(0, 6, -172.8, -1);

    snowBlock(0, -195.5, 13, 14, 20, 9, 'ripple');
    edgeTrees([[-5.6, 13, -188.5, .8], [5.7, 13, -190.5, .9], [-5.8, 13, -202.5, 1.1], [5.6, 13, -203.5, .75]]);
    goalGate(0, 13, -198.5);

    world.route = [[0, -5], [-2, -10, { jump: 1 }], [1.8, -15, { jump: 1 }], [0, -20.6, { mover: 0, jump: 1 }], [0, -26.2, { jump: 1 }], [0, -31.6, { jump: 1 }], [0, -36.4], [1.6, -48], [1.5, -59], [0, -63], [0, -70.4], [0, -77, { pad: 1 }], [0, -85],
      [1.6, -96], [-1.5, -106], [0, -114.6], [0, -122, { jump: 1 }], [-3.4, -128], [3, -138], [0, -150], [0, -158], [-1.4, -163], [1.2, -168], [0, -173], [4.4, -173.6], [4.4, -181], [0, -182.6], [0, -189, { pad: 1 }], [0, -199]];
  }
}
];

function loadStage(i) {
  if (stageG) {
    scene.remove(stageG);
    const keep = new Set([PINE_GEO, ballGeo]);
    stageG.traverse(o => { if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); });
  }
  stageG = new THREE.Group(); scene.add(stageG);
  world = newWorld(); FX.clear();
  STAGES[i].build();
  world.path = [[STAGES[i].spawn[0], STAGES[i].spawn[2]], ...world.route.map(r => [r[0], r[1]])];
}
