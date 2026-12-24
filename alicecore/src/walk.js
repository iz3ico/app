/* 歩ける範囲と当たり判定（画面なしでも検査できる純粋な JS） */
const R = 0.34;
export const shapes = [];
export const solids = [];
export const rect = (x0, x1, z0, z1, style = null) => shapes.push({ t: 'r', x0, x1, z0, z1, style });
export const cap = (ax, az, bx, bz, w, style = null) => shapes.push({ t: 'c', ax, az, bx, bz, w, style });
export const solidC = (x, z, r) => solids.push({ t: 'c', x, z, r });
export const solidB = (x0, x1, z0, z1) => solids.push({ t: 'b', x0, x1, z0, z1 });

export function inShape(s, x, z, m) {
  if (s.t === 'r') return x >= s.x0 + m && x <= s.x1 - m && z >= s.z0 + m && z <= s.z1 - m;
  const dx = s.bx - s.ax, dz = s.bz - s.az;
  let h = ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1); h = h < 0 ? 0 : h > 1 ? 1 : h;
  return Math.hypot(x - s.ax - dx * h, z - s.az - dz * h) <= s.w / 2 - m;
}
export const inAny = (x, z, m = R) => shapes.some(s => inShape(s, x, z, m));
export function blocked(x, z) {
  for (const s of solids) {
    if (s.t === 'c') { if (Math.hypot(x - s.x, z - s.z) < s.r + R) return true; }
    else if (x > s.x0 - R && x < s.x1 + R && z > s.z0 - R && z < s.z1 + R) return true;
  }
  return false;
}

/* 大広間の階段と回廊 */
export const STAIR = { x0: 8, x1: 12, z0: -86, z1: -76, h: 4.2 };
export const BALC = { x0: -1, x1: 15.6, z0: -90.2, z1: -86 };
export function groundY(x, z) {
  if (x >= STAIR.x0 && x <= STAIR.x1 && z >= STAIR.z0 && z <= STAIR.z1) return (STAIR.z1 - z) / (STAIR.z1 - STAIR.z0) * STAIR.h;
  if (x >= BALC.x0 && x <= BALC.x1 && z >= BALC.z0 && z < BALC.z1) return STAIR.h;
  return 0;
}
export function canStand(x, z, fromY) {
  if (!inAny(x, z) || blocked(x, z)) return false;
  return Math.abs(groundY(x, z) - fromY) < 0.45;
}
/* ぶつかったら壁に沿って滑る */
export function move(p, dx, dz) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
  for (let i = 0; i < steps; i++) {
    const sx = dx / steps, sz = dz / steps, y = groundY(p.x, p.z);
    if (canStand(p.x + sx, p.z + sz, y)) { p.x += sx; p.z += sz; }
    else if (canStand(p.x + sx, p.z, y)) p.x += sx;
    else if (canStand(p.x, p.z + sz, y)) p.z += sz;
    else {
      const len = Math.hypot(sx, sz), a = Math.atan2(sz, sx);
      for (const off of [0.7, -0.7, 1.2, -1.2]) {
        const tx = Math.cos(a + off) * len * 0.7, tz = Math.sin(a + off) * len * 0.7;
        if (canStand(p.x + tx, p.z + tz, y)) { p.x += tx; p.z += tz; break; }
      }
    }
  }
}
export const AREAS = [
  { id: 'secret', name: '白薔薇の小庭', test: (x, z) => x < -15.5 && x > -24 && z > 30 },
  { id: 'nursery', name: '閉じられた子ども部屋', test: (x, z) => x < -12.3 && z < -94 && z > -106 && x > -24 },
  { id: 'throne', name: 'ハートの女王の玉座', test: (x, z) => Math.abs(x) < 14 && z < -90 },
  { id: 'hall', name: 'ハートの女王の城 ― 大広間', test: (x, z) => Math.abs(x) < 17 && z < -58 },
  { id: 'approach', name: '城への赤い道', test: (x, z) => Math.abs(x) < 12 && z < -24 },
  { id: 'garden', name: 'ローズガーデン', test: (x, z) => Math.abs(x) <= 25 && z >= -24 && z <= 47 },
  { id: 'hidden', name: '鏡の裏がわ', test: (x, z) => x > 50 && x < 68 && z > 17 && z < 30 },
  { id: 'mirror', name: '鏡の国', test: (x, z) => x > 25 && z < 34 },
  { id: 'tea', name: 'マッド・ティーパーティー', test: (x, z) => x < -25 && z < 34 },
  { id: 'mush', name: 'キノコの森', test: (x, z) => x < -28 },
  { id: 'cat', name: 'チェシャ猫の森', test: (x, z) => x > 28 },
  { id: 'woods', name: '南のはざまの小道', test: () => true },
];
export const areaAt = (x, z) => AREAS.find(a => a.test(x, z));

export function defineWalk() {
  shapes.length = 0; solids.length = 0;
  // ローズガーデン
  rect(-13.5, 24, -23, 46, 'hedge');
  rect(-24, -13, -23, 29, 'hedge');
  rect(-24, -15.5, 30.5, 45, 'hedge');           // 隠し：白薔薇の小庭
  rect(-16.2, -12.8, 39, 41.6, null);
  // 城
  rect(-9, 9, -60, -21.5, 'hedge');
  rect(-15.4, 15.4, -91, -58.6, null);
  rect(-11.4, 11.4, -111, -89, null);
  rect(-13.4, -10.6, -101.4, -98.6, null);
  rect(-22, -12.4, -104.6, -95.4, null);
  // お茶会
  cap(-21, 10, -46, 10, 8, 'tea');
  rect(-84, -42, -10, 28, 'tea');
  // 鏡の国
  cap(21, 10, 36, 10, 8, 'hedge');
  rect(34, 74.6, 4.6, 15.4, null);
  rect(73.6, 89.4, 1, 19, null);
  cap(58, 14, 58, 21, 3.4, null);
  rect(52, 64, 19, 28, null);
  cap(82, 18, 82, 54, 7, 'cat');
  // キノコの森
  cap(-60, 26, -62, 54, 7, 'mush');
  rect(-86, -40, 50, 96, 'mush');
  cap(-84, 92, -89, 96, 3.6, null);
  rect(-97, -86.5, 91, 101, 'mush');
  // 南の小道
  cap(-43, 77, 43, 77, 8, 'woods');
  // チェシャ猫の森
  rect(40, 88, 50, 96, 'cat');
  cap(86, 90, 92, 92, 3.6, null);
  rect(89, 99, 87, 98, 'cat');
}
