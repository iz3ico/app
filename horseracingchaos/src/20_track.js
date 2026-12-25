/* ===== コースの形：直線2本と半円2つ。s=内ラチ沿いの距離、d=内ラチからの横位置 ===== */
export const STRAIGHT = 170;
export const COURSES = { turf: { R: 64, W: 20 }, dirt: { R: 40, W: 18 } };
export const FINISH_S = STRAIGHT * .8;
export const lapLength = R => 2 * STRAIGHT + 2 * Math.PI * R;
export const modLap = (s, R) => { const L = lapLength(R); return ((s % L) + L) % L; };
/* out: {x,z,fx,fz,curve} を返す */
export function trackPoint(R, s, d, out = {}) {
  s = modLap(s, R);
  const S = STRAIGHT, h = S / 2, arc = Math.PI * R, r = R + d;
  if (s < S) { out.x = -h + s; out.z = r; out.fx = 1; out.fz = 0; out.curve = 0; }
  else if (s < S + arc) { const a = (s - S) / R; out.x = h + r * Math.sin(a); out.z = r * Math.cos(a); out.fx = Math.cos(a); out.fz = -Math.sin(a); out.curve = 1; }
  else if (s < 2 * S + arc) { out.x = h - (s - S - arc); out.z = -r; out.fx = -1; out.fz = 0; out.curve = 0; }
  else { const a = (s - 2 * S - arc) / R; out.x = -h - r * Math.sin(a); out.z = -r * Math.cos(a); out.fx = -Math.cos(a); out.fz = Math.sin(a); out.curve = 1; }
  return out;
}
export function sectionName(R, s) {
  s = modLap(s, R);
  const S = STRAIGHT, arc = Math.PI * R;
  if (s < S) return s < FINISH_S ? '最終直線' : '第1コーナー手前';
  if (s < S + arc / 2) return '第1コーナー';
  if (s < S + arc) return '第2コーナー';
  if (s < 2 * S + arc) return '向正面';
  if (s < 2 * S + 1.5 * arc) return '第3コーナー';
  return '最終コーナー';
}
