/* ================= ときどき起こる出来事 ================= */
const EV = { next: 16, i: 0, last: null, snow: 0 };
const grounded = () => flock.filter(s => s.where === 'ground' && s.st.name !== 'fly');
const EVENTS = {
  dango() {                                            // 全員が枝に集まって、ならんで眠る
    const list = [...flock].sort((a, b) => a.x - b.x);
    for (const s of flock) { s.m.to = null; if (s.where === 'branch' && s.branch === 0) s.where = 'air'; }
    const width = list.reduce((a, s) => a + s.size * SPACE * .97, 0);
    let x = -width / 2 - .1; const awake = pick(list);
    list.forEach((s, i) => {
      const w = s.size * SPACE * .97, bx = x + w / 2; x += w; s.faceBack = false;
      flyTo(s, { where: 'branch', branch: 0, bx }, 'dango', { wait: rand(0, 2.2), afterOpt: { awake: s === awake } });
    });
    EV.next = rand(55, 80); return list;
  },
  squeeze() {                                          // まんなかに割りこむ
    const row = onBranch(0).filter(s => s.where === 'branch').sort((a, b) => a.bx - b.bx);
    const late = grounded()[0];
    if (!late || row.length < 2) return EVENTS.dango();
    const i = row.length >> 1, mid = (row[i - 1].bx + row[i].bx) / 2, need = late.size * SPACE / 2 + .02;
    row.forEach((s, k) => { const nx = clamp(s.bx + (k < i ? -need : need) * Math.max(.2, 1 - Math.abs(k - i + .5) * .25), BRANCHES[0].x0, BRANCHES[0].x1); begin(s, 'side', { dur: 1.1, bx0: s.bx, bx1: nx }); });
    late.faceBack = false; flyTo(late, { where: 'branch', branch: 0, bx: mid }, 'fluff', { wait: .3 });
    return [late, ...row];
  },
  flight() {                                           // いっせいに飛び立って、もどってくる
    const list = [...flock];
    list.forEach(s => toGround(s, null, 'idle', { wait: rand(0, .5), arc: rand(2.2, 3.6), loop: (Math.random() < .5 ? -1 : 1) * rand(.6, 1.2) }));
    return list;
  },
  snowfall() { EV.snow = 36; for (const s of grounded()) begin(s, pick(['look', 'fluff', 'bath']), {}); return [pick(flock)]; },
  clump() {                                            // 枝の雪が、どさっと落ちる
    const x = rand(-3.5, 3.5), p = perchAt(0, x);
    for (let k = 0; k < 5; k++) flakes.burst(x + rand(-.4, .4), p.y - .2, p.z + .2, 16, .5);
    Snd.ac && Snd.play('clump', .8, clamp(x / 8, -.6, .6));
    const near = flock.filter(s => !['fly', 'dango', 'hang'].includes(s.st.name) && Math.hypot(s.x - x, s.z - p.z) < 3.4);
    near.forEach(s => { begin(s, 'startle'); s.sp.squash.v -= 2; });
    return near.length ? near : [pick(flock)];
  },
  bathing() {
    const g = grounded().slice(0, 4); if (g.length < 2) return EVENTS.flight();
    g.forEach((s, i) => begin(s, 'bath', { dur: 5 + i * .6 })); return g;
  },
};
const ORDER = ['dango', 'bathing', 'squeeze', 'snowfall', 'flight', 'clump', 'bathing', 'dango', 'squeeze', 'clump'];
function fireEvent(name) { EV.next = rand(24, 40); const who = EVENTS[name](); EV.last = { name, who }; }
function updateEvents(dt) {
  if ((EV.next -= dt) < 0) fireEvent(ORDER[EV.i++ % ORDER.length]);
  EV.snow -= dt; flakes.amount = damp(flakes.amount, EV.snow > 0 ? 1 : .34, .6, dt);
}
