/* ===== 背景14施設＋時間帯、イベントCG（コード描画）。assets/bg/<id>_<tod>.jpg、assets/cg/<id>.jpg で差し替え ===== */
const BG = (() => {
const { P, L, E, G, grad, flower, ext } = Art;
const R = (x, y, w, h, f, ex = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${ex}/>`;
let n = 0;
const rng = (seed) => () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;

const SKY = { morning: ['#bfe0fb', '#fff0dc'], day: ['#8fcbf5', '#e8f7ff'], evening: ['#8d7fc4', '#ffb267'], night: ['#111a45', '#3c4a86'] };
const NAMES = { entrance: 'エントランスホール', lounge: '大型談話室', dining: '食堂', garden: '日本庭園', courtyard: '中庭', karaoke: 'カラオケルーム', library: '図書室', rehab: 'リハビリルーム', rooftop: '屋上庭園', bath: '大浴場', hall: 'イベントホール', room: '個室', terrace: 'テラス', hobby: '趣味活動室' };

const defs = (tod, id) => `<defs>${grad(id + 'sky', [[0, SKY[tod][0]], [1, SKY[tod][1]]])}${grad(id + 'shade', [[0, '#000', .16], [.5, '#000', 0], [1, '#000', .22]])}${grad(id + 'beam', [[0, tod === 'evening' ? '#ffc27a' : '#fffbe8', .55], [1, '#fff', 0]])}<radialGradient id="${id}glow"><stop offset="0" stop-color="#ffd98f" stop-opacity=".85"/><stop offset="1" stop-color="#ffd98f" stop-opacity="0"/></radialGradient></defs>`;

/* ---- 部品 ---- */
const leafBall = (x, y, r, cols, seed) => { const q = rng(seed); let s = E(x, y, r, r * .85, cols[0]); for (let i = 0; i < 26; i++) { const a = q() * 6.28, d = q() * r * .9; s += E(x + Math.cos(a) * d, y + Math.sin(a) * d * .8, r * (.16 + q() * .2), r * (.14 + q() * .16), cols[1 + (i % (cols.length - 1))], 'opacity=".9"'); } return s; };
const GREEN = ['#4f8f57', '#66a862', '#8cc46f', '#3f7a4e'];
const PINK = ['#f2a9bf', '#f8c3d2', '#ffdbe4', '#e88ca8'];
const MOMIJI = ['#c9542f', '#e2763a', '#f0a043', '#a93c2a'];
const tree = (x, y, h, cols = GREEN, seed = 3) => P(`M${x - h * .04} ${y} L${x - h * .02} ${y - h * .55} L${x - h * .16} ${y - h * .72} M${x + h * .04} ${y} L${x + h * .02} ${y - h * .6} L${x + h * .18} ${y - h * .75}`, '#6d4c38', 'stroke="#6d4c38" stroke-width="6"') + leafBall(x - h * .17, y - h * .72, h * .24, cols, seed) + leafBall(x + h * .18, y - h * .74, h * .25, cols, seed + 5) + leafBall(x, y - h * .9, h * .29, cols, seed + 9);
const bush = (x, y, r, seed = 2) => leafBall(x, y, r, GREEN, seed);
const blossoms = (x, y, w, h, cnt, seed, cols = ['#ff8fa8', '#ffd35e', '#ffffff', '#c79bf0', '#ff7b6b']) => { const q = rng(seed); let s = ''; for (let i = 0; i < cnt; i++) { const fx = x + q() * w, fy = y + q() * h; s += L(`M${fx} ${fy} v12`, '#4f8f57', 2) + flower(fx, fy, 6 + q() * 6, cols[(q() * cols.length) | 0], '#ffe27a'); } return s; };
const plant = (x, y, s = 1, seed = 4) => { const q = rng(seed); let l = ''; for (let i = 0; i < 16; i++) { const a = -3.05 + q() * 2.95, d = (60 + q() * 90) * s, ex = x + Math.cos(a) * d * .75, ey = y - 50 * s + Math.sin(a) * d; l += P(`M${x} ${y - 46 * s} Q${(x + ex) / 2 - 20 * s} ${(y + ey) / 2 - 40 * s} ${ex} ${ey} Q${(x + ex) / 2 + 16 * s} ${(y + ey) / 2 - 10 * s} ${x} ${y - 46 * s}Z`, GREEN[i % 4]); } return E(x, y + 26 * s, 50 * s, 9 * s, '#000', 'opacity=".15"') + l + P(`M${x - 36 * s} ${y - 50 * s} h${72 * s} l${-12 * s} ${74 * s} h${-48 * s}Z`, '#d9a27c') + R(x - 40 * s, y - 56 * s, 80 * s, 12 * s, '#c38862', 'rx="3"'); };
const sofa = (x, y, w, col, col2) => E(x + w / 2, y + 96, w * .55, 16, '#000', 'opacity=".16"') + R(x, y - 80, w, 110, col, 'rx="34"') + R(x + 14, y, w - 28, 60, col2, 'rx="20"') + R(x - 24, y - 24, 62, 104, col, 'rx="28"') + R(x + w - 38, y - 24, 62, 104, col, 'rx="28"') + R(x + w * .12, y - 46, 76, 58, '#f4dfb4', `rx="18" transform="rotate(-9 ${x + w * .2} ${y - 20})"`) + R(x + w * .68, y - 46, 76, 58, '#e6a7a7', `rx="18" transform="rotate(8 ${x + w * .75} ${y - 20})"`) + R(x + 20, y + 74, 14, 24, '#6b4a32') + R(x + w - 34, y + 74, 14, 24, '#6b4a32');
const table = (x, y, rx, col = '#a9744f') => E(x, y + 90, rx * .7, 14, '#000', 'opacity=".15"') + R(x - 9, y, 18, 88, '#7c533a') + E(x, y + 88, rx * .36, 9, '#7c533a') + E(x, y + 7, rx, rx * .24, '#8a5c3e') + E(x, y, rx, rx * .24, col) + E(x - rx * .25, y - 4, rx * .4, rx * .07, '#fff', 'opacity=".2"');
const chair = (x, y, col = '#c98d63', flip = 1) => G(P('M-44 -120 q44 -22 88 0 l-8 110 h-72Z', col) + P('M-26 -104 h52 l-4 74 h-44Z', '#f1dfc4') + R(-48, -16, 96, 26, col, 'rx="10"') + R(-40, 8, 11, 82, '#7a4f35') + R(29, 8, 11, 82, '#7a4f35'), `transform="translate(${x} ${y}) scale(${flip} 1)"`);
const teaset = (x, y, s = 1) => G(E(0, 6, 34, 9, '#fff', 'stroke="#d6b46a" stroke-width="2"') + P('M-20 -18 h40 q-2 24 -20 24 t-20 -24Z', '#fff', 'stroke="#d6b46a" stroke-width="2"') + E(0, -18, 20, 5, '#b4632e') + L('M20 -12 q14 0 6 12', '#d6b46a', 3) + L('M-4 -28 q-8 -12 2 -22 M10 -28 q8 -12 -2 -22', '#fff', 3, 'opacity=".6"'), `transform="translate(${x} ${y}) scale(${s})"`);
const vase = (x, y, s = 1, seed = 6) => G(L('M0 -30 Q-18 -90 -46 -112 M2 -30 Q4 -100 8 -140 M4 -30 Q26 -78 52 -92', '#4f7a45', 4) + flower(-46, -112, 20, '#f7a6b4', '#ffe58a') + flower(8, -142, 25, '#d8455a', '#ffd86b') + flower(52, -92, 17, '#fff6ea', '#f0c040') + P('M-22 -36 h44 q18 34 -6 56 h-32 q-24 -22 -6 -56Z', '#4a7f96') + L('M-20 -16 q20 10 40 0', '#bfe0ea', 3), `transform="translate(${x} ${y}) scale(${s})"`);
const shelf = (x, y, w, h, seed) => { const q = rng(seed); let s = R(x - 12, y - 12, w + 24, h + 24, '#6f4730', 'rx="4"') + R(x, y, w, h, '#4a2f20'); const rows = 5, rh = h / rows; const cols = ['#9c3d3d', '#2f5c7a', '#47714a', '#c59a48', '#6d4a7c', '#d8cdb4', '#384a6b']; for (let r = 0; r < rows; r++) { let bx = x + 6; while (bx < x + w - 20) { const bw = 10 + q() * 16, bh = rh * (.58 + q() * .28); if (q() < .08) { bx += bw; continue; } s += R(bx, y + (r + 1) * rh - bh - 8, bw, bh, cols[(q() * cols.length) | 0]) + R(bx + 2, y + (r + 1) * rh - bh + 4, bw - 4, 4, '#f0e0a8', 'opacity=".7"'); bx += bw + 2; } s += R(x, y + (r + 1) * rh - 8, w, 9, '#8a5b3b'); } return s; };
const lamp = (x, y, id, tod) => (tod === 'night' || tod === 'evening' ? E(x, y, 190, 150, `url(#${id}glow)`) : '') + L(`M${x} ${y} v${-y + 0}`, '#7a6650', 3) + P(`M${x - 46} ${y + 24} q4 -52 46 -52 t46 52Z`, '#fff0c9', 'stroke="#c49a5a" stroke-width="3"') + E(x, y + 24, 46, 7, '#ffe6a0');
const floor = (y, col, col2, lines = true) => { let s = R(0, y, 1600, 900 - y, col); if (lines) { for (let i = -14; i <= 14; i++) s += L(`M${800 + i * 60} ${y} L${800 + i * 200} 900`, col2, 2, 'opacity=".55"'); for (let k = 1; k < 5; k++) s += L(`M0 ${y + k * k * (900 - y) / 26} H1600`, col2, 1.5, 'opacity=".4"'); } return s; };
const wall = (col, y = 640, trim = '#b98e68') => R(0, 0, 1600, y, col) + R(0, 0, 1600, 34, trim) + R(0, 34, 1600, 8, '#fff', 'opacity=".5"') + R(0, y - 90, 1600, 90, trim, 'opacity=".35"') + R(0, y - 92, 1600, 6, trim) + R(0, y - 8, 1600, 12, '#8d6a4d');
/* 窓の外の景色 */
function outside(x, y, w, h, tod, id, kind = 'garden', seed = 7) {
  const q = rng(seed), cid = id + 'w' + (++n);
  let s = R(x, y, w, h, `url(#${id}sky)`);
  if (tod === 'night') { for (let i = 0; i < 40; i++) s += E(x + q() * w, y + q() * h * .6, 1.6, 1.6, '#fff', `opacity="${.4 + q() * .6}"`); s += E(x + w * .78, y + h * .2, 24, 24, '#fff6cf') + E(x + w * .78 - 10, y + h * .2 - 7, 22, 22, SKY.night[0]); }
  else { const sx = x + w * (tod === 'morning' ? .18 : tod === 'evening' ? .8 : .7), sy = y + h * (tod === 'evening' ? .5 : .18); s += E(sx, sy, 60, 60, '#fff6d0', 'opacity=".45"') + E(sx, sy, 28, 28, tod === 'evening' ? '#ffd27a' : '#fffbe0'); for (let i = 0; i < 3; i++) { const cx = x + q() * w, cy = y + h * (.12 + q() * .28); s += G(E(cx, cy, 60, 17, '#fff') + E(cx - 30, cy + 5, 36, 14, '#fff') + E(cx + 20, cy - 10, 34, 18, '#fff'), 'opacity=".75"'); } }
  s += P(`M${x} ${y + h * .68} q${w * .25} ${-h * .18} ${w * .5} ${-h * .04} t${w * .5} ${-h * .06} V${y + h} H${x}Z`, '#8fb7a4');
  if (kind === 'city') for (let i = 0; i < 16; i++) { const bx = x + q() * w, bh = h * (.08 + q() * .16); s += R(bx, y + h * .7 - bh, 26, bh, '#9bb0c8'); if (tod === 'night') s += R(bx + 6, y + h * .7 - bh + 6, 5, 5, '#ffe39a') + R(bx + 16, y + h * .7 - bh + 18, 5, 5, '#ffe39a'); }
  s += P(`M${x} ${y + h * .76} q${w * .3} ${-h * .1} ${w * .6} 0 t${w * .4} ${-h * .02} V${y + h} H${x}Z`, '#77ac6c');
  for (let i = 0; i < 6; i++) s += leafBall(x + q() * w, y + h * (.72 + q() * .1), h * (.07 + q() * .06), i % 3 === 0 ? PINK : GREEN, seed + i);
  s += R(x, y + h * .84, w, h * .16, '#8cbf72') + blossoms(x, y + h * .86, w, h * .1, Math.round(w / 34), seed + 3);
  if (tod === 'night') s += R(x, y + h * .5, w, h * .5, '#0d1640', 'opacity=".5"');
  return `<clipPath id="${cid}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>` + G(s, `clip-path="url(#${cid})"`);
}
function win(x, y, w, h, tod, id, kind, seed, frame = '#f8f1e4') {
  let s = R(x - 14, y - 14, w + 28, h + 28, '#b98e68', 'rx="4"') + outside(x, y, w, h, tod, id, kind, seed);
  const k = Math.max(2, Math.round(w / 190)); for (let i = 0; i <= k; i++) s += R(x + w * i / k - 6, y, 12, h, frame);
  s += R(x, y - 6, w, 12, frame) + R(x, y + h * .28, w, 8, frame) + R(x - 24, y + h - 4, w + 48, 18, '#a87d58');
  s += P(`M${x + w * .1} ${y} l${w * .12} 0 l${-w * .14} ${h} l${-w * .08} 0Z`, '#fff', 'opacity=".12"');
  return s;
}
const curtain = (x, y, h, col, flip = 1) => G(P(`M0 0 h80 q-18 ${h * .4} -44 ${h * .55} q34 ${h * .12} 30 ${h * .45} h-66Z`, col) + L(`M20 8 q-10 ${h * .3} -12 ${h * .5} M46 8 q-12 ${h * .34} -30 ${h * .5}`, '#000', 3, 'opacity=".12"') + R(-6, h * .53, 40, 14, '#d9b25a', 'rx="6"'), `transform="translate(${x} ${y}) scale(${flip} 1)"`);
const beams = (xs, y, id, tod) => tod === 'night' ? '' : xs.map(x => P(`M${x} ${y} h120 L${x - 130} 900 h-260Z`, `url(#${id}beam)`, 'opacity=".55"')).join('');
const lantern = (x, y, s, tod, id) => G(P('M-34 0 h68 l-12 -16 h-44Z', '#9d9a92') + R(-12, -74, 24, 60, '#b3afa5') + R(-32, -88, 64, 16, '#a5a197') + R(-25, -130, 50, 44, '#c2beb3') + R(-13, -122, 26, 28, tod === 'night' || tod === 'evening' ? '#ffd577' : '#6c685f') + P('M-48 -130 Q0 -144 48 -130 L22 -164 h-44Z', '#8f8b81') + E(0, -172, 11, 11, '#8f8b81'), `transform="translate(${x} ${y}) scale(${s})"`) + (tod === 'night' ? E(x, y - 108 * s, 110 * s, 80 * s, `url(#${id}glow)`) : '');
function sky(tod, id, seed = 9) { return outside(0, 0, 1600, 900, tod, id, 'garden', seed); }

/* ---- 施設 ---- */
const S = {
  entrance: (t, i) => wall('#f6ead8') + win(560, 130, 480, 500, t, i, 'garden', 11) + [260, 1340].map(x => R(x - 34, 40, 68, 600, '#fbf5ea') + R(x - 48, 40, 96, 24, '#d8bd92') + R(x - 48, 610, 96, 30, '#d8bd92')).join('') + floor(640, '#e8dac4', '#c9b18c') + P('M620 640 h360 l200 260 h-760Z', '#9c2f3e') + P('M644 640 h312 l184 260 h-680Z', 'none', 'stroke="#d9b25a" stroke-width="6"') + lamp(800, 90, i, t) + vase(150, 700, 1.7) + plant(1460, 720, 1.7) + plant(430, 660, 1.0, 9) + table(150, 710, 110) + beams([700, 900], 140, i, t),
  lounge: (t, i) => wall('#f7e7d3') + win(120, 110, 620, 450, t, i, 'garden', 21) + win(880, 110, 420, 450, t, i, 'garden', 29) + curtain(92, 96, 520, '#c96f6a') + curtain(1330, 96, 520, '#c96f6a', -1) + shelf(1400, 190, 170, 440, 5) + floor(640, '#c8925f', '#a5713f') + E(760, 800, 520, 90, '#7d9a7a') + E(760, 800, 440, 70, 'none', 'stroke="#f1e2c0" stroke-width="5"') + sofa(170, 660, 420, '#9ab59a', '#b4cbb0') + sofa(980, 660, 400, '#d9937f', '#e9ad9b') + table(780, 720, 150) + teaset(730, 710) + teaset(840, 716) + vase(785, 700, .6) + plant(60, 760, 1.4) + lamp(790, 70, i, t) + beams([300, 1000], 120, i, t),
  dining: (t, i) => wall('#f9efe0') + [100, 520, 940].map((x, k) => win(x, 120, 330, 420, t, i, 'garden', 31 + k)).join('') + R(1360, 90, 220, 550, '#8a5b3b') + R(1380, 250, 180, 200, '#3f2a1d') + R(1396, 372, 60, 60, '#d9d9e0') + R(1470, 390, 74, 42, '#c9c9d2') + R(1340, 450, 260, 30, '#d8bd92') + floor(640, '#b98258', '#966239') + [[330, 700], [840, 690], [1250, 720]].map(([x, y]) => chair(x - 170, y + 30) + chair(x + 170, y + 30, '#c98d63', -1) + table(x, y, 150, '#fbf7ee') + vase(x, y - 8, .45) + E(x - 70, y + 8, 36, 10, '#fff', 'stroke="#d6b46a" stroke-width="2"') + E(x + 70, y + 8, 36, 10, '#fff', 'stroke="#d6b46a" stroke-width="2"')).join('') + lamp(330, 80, i, t) + lamp(890, 80, i, t) + beams([240, 660], 130, i, t),
  garden: (t, i) => sky(t, i, 41) + R(0, 470, 1600, 430, '#86b86a') + R(0, 430, 1600, 70, '#d9caa6') + R(0, 418, 1600, 18, '#55606b') + [...Array(17)].map((_, k) => R(k * 100 + 20, 436, 4, 60, '#b9a883')).join('') + tree(170, 560, 380, MOMIJI, 12) + tree(1420, 540, 420, GREEN, 4) + tree(1100, 500, 250, PINK, 8) + E(900, 710, 430, 110, '#cbbf9f') + E(900, 704, 400, 94, t === 'night' ? '#27406a' : t === 'evening' ? '#c98f7c' : '#7fc3cf') + [[780, 690], [1010, 730], [930, 668]].map(([x, y], k) => P(`M${x} ${y} q30 -16 56 0 q-26 16 -56 0 M${x} ${y} l-18 -10 v20Z`, k ? '#f2803e' : '#fff3ea')).join('') + P('M560 726 Q900 560 1240 726 l-20 22 Q900 610 580 748Z', '#b5432f') + [...Array(9)].map((_, k) => { const x = 600 + k * 75, y = 726 - Math.sin((k + .5) / 9 * 3.14) * 120; return R(x, y - 56, 10, 60, '#a53a28'); }).join('') + L('M590 672 Q900 490 1210 672', '#a53a28', 12) + lantern(370, 760, 1.3, t, i) + [[120, 800, 70], [260, 850, 90], [1350, 820, 100], [1500, 760, 60]].map(([x, y, r], k) => bush(x, y, r, k + 2)).join('') + [[520, 830, 70], [610, 850, 46], [1210, 840, 60]].map(([x, y, r]) => E(x, y, r, r * .55, '#8e948f') + E(x - r * .2, y - r * .2, r * .5, r * .22, '#b7bcb4')).join('') + blossoms(40, 640, 420, 90, 26, 5),
  courtyard: (t, i) => sky(t, i, 51) + R(0, 150, 1600, 420, '#efe0c8') + R(0, 130, 1600, 40, '#b3634a') + [...Array(8)].map((_, k) => win(60 + k * 198, 230, 120, 190, t === 'night' ? 'night' : t, i, 'garden', 52 + k)).join('') + R(0, 560, 1600, 340, '#93bf73') + P('M660 560 h280 l330 340 h-940Z', '#e3cfa8') + tree(800, 640, 420, PINK, 14) + E(800, 650, 190, 46, '#9c7a55') + blossoms(640, 622, 320, 44, 30, 7) + [[200, 700], [1400, 700]].map(([x, y]) => R(x - 130, y - 30, 260, 26, '#8a5b3b', 'rx="8"') + R(x - 130, y - 90, 260, 20, '#8a5b3b', 'rx="8"') + R(x - 110, y - 80, 12, 130, '#5a3b27') + R(x + 98, y - 80, 12, 130, '#5a3b27')).join('') + blossoms(40, 780, 420, 90, 40, 9) + blossoms(1120, 790, 440, 90, 40, 19),
  karaoke: (t, i) => wall('#5a3f6e', 640, '#a9845a') + R(420, 110, 760, 420, '#141028', 'rx="14" stroke="#d9b25a" stroke-width="12"') + E(800, 320, 260, 130, '#6b3f8f', 'opacity=".75"') + [...Array(24)].map((_, k) => E(470 + k * 29, 440 - Math.abs(Math.sin(k * 1.7)) * 130, 8, 8 + Math.abs(Math.sin(k * 1.7)) * 60, ['#ff7bb0', '#7be0ff', '#ffd66b'][k % 3], 'opacity=".8"')).join('') + L('M560 230 h200 M620 265 h330', '#fff', 10, 'opacity=".8"') + win(80, 160, 220, 300, t, i, 'city', 61) + [[1300, 250], [1430, 250]].map(([x, y]) => R(x, y, 100, 300, '#241c38', 'rx="12"') + E(x + 50, y + 80, 34, 34, '#4a3d68') + E(x + 50, y + 210, 42, 42, '#4a3d68')).join('') + floor(640, '#6e3b4f', '#8b5266') + sofa(90, 690, 430, '#b23c5e', '#c9546f') + sofa(1080, 690, 430, '#b23c5e', '#c9546f') + table(800, 730, 170, '#3c2b4c') + L('M760 724 l34 -40', '#ccc', 9) + E(796, 682, 15, 15, '#eee') + L('M840 724 l-20 -46', '#ccc', 9) + E(818, 674, 15, 15, '#eee') + E(800, 60, 46, 46, '#dfe6ff') + [0, 1, 2, 3, 4, 5].map(k => P(`M800 60 L${120 + k * 270} 640 l110 0Z`, ['#ff8fc0', '#8fe0ff', '#ffe08f'][k % 3], 'opacity=".09"')).join(''),
  library: (t, i) => wall('#e9d9bd') + shelf(60, 90, 330, 540, 71) + shelf(440, 90, 250, 540, 72) + win(770, 130, 380, 420, t, i, 'garden', 73) + curtain(742, 116, 480, '#4f6b52') + curtain(1180, 116, 480, '#4f6b52', -1) + shelf(1240, 90, 300, 540, 74) + floor(640, '#9a6a45', '#784d2e') + E(940, 810, 340, 70, '#8c3b3b', 'opacity=".85"') + chair(720, 730, '#7a4f35') + chair(1180, 730, '#7a4f35', -1) + table(950, 720, 180, '#7c4f33') + [0, 1, 2].map(k => R(880 + k * 4, 700 - k * 17, 96, 16, ['#9c3d3d', '#2f5c7a', '#c59a48'][k])).join('') + P('M1010 710 q30 -16 60 0 q30 -16 60 0 v-14 q-30 -16 -60 0 q-30 -16 -60 0Z', '#fffaf0') + lamp(950, 130, i, t) + beams([860], 150, i, t),
  rehab: (t, i) => wall('#e8f2ec', 640, '#c9a784') + win(120, 120, 560, 440, t, i, 'garden', 81) + win(780, 120, 300, 440, t, i, 'garden', 82) + R(1180, 150, 360, 420, '#d7eef4', 'stroke="#c9a784" stroke-width="12"') + floor(640, '#d9b98e', '#bd9a6c') + [[1190, 690], [1540, 690]].map(([x, y]) => R(x - 8, y - 130, 16, 190, '#b9c2c8')).join('') + R(1180, 560, 370, 16, '#e8b15e', 'rx="8"') + E(330, 760, 92, 92, '#7fb8e8') + E(305, 735, 30, 22, '#fff', 'opacity=".5"') + R(620, 750, 380, 46, '#8fd0b4', 'rx="20"') + [0, 1, 2].map(k => E(1080 + k * 56, 800, 26, 26, ['#e2667e', '#f2c14e', '#8a7ad0'][k])).join('') + plant(80, 740, 1.3) + beams([220, 820], 130, i, t),
  rooftop: (t, i) => outside(0, 0, 1600, 700, t, i, 'city', 91) + R(0, 560, 1600, 340, '#c9a67c') + [...Array(12)].map((_, k) => L(`M0 ${590 + k * 28} H1600`, '#a9845c', 3)).join('') + [...Array(33)].map((_, k) => R(k * 50, 470, 8, 100, '#fdf8ee')).join('') + R(0, 462, 1600, 16, '#fdf8ee') + [[60, 640, 300], [1240, 640, 300], [640, 540, 320]].map(([x, y, w], k) => R(x, y, w, 70, '#8a5b3b', 'rx="8"') + blossoms(x + 8, y - 40, w - 16, 44, w / 13, 92 + k)).join('') + L('M420 640 V260 Q800 150 1180 260 V640', '#fdf8ee', 14) + [...Array(40)].map((_, k) => { const u = k / 39, x = 420 + 760 * u, y = 260 - Math.sin(u * 3.14) * 56; return leafBall(x, y, 22, k % 4 === 0 ? PINK : GREEN, k); }).join('') + chair(440, 760) + chair(760, 760, '#c98d63', -1) + table(600, 750, 110, '#fbf7ee') + teaset(600, 740),
  bath: (t, i) => wall('#dcebf0', 560, '#b58a5f') + win(200, 80, 1200, 350, t, i, 'garden', 101) + P('M430 430 L640 200 q30 -20 60 0 L820 330 L960 250 L1170 430Z', '#8fb0cf', 'opacity=".55"') + R(0, 560, 1600, 340, '#c4d2d6') + [...Array(24)].map((_, k) => L(`M${k * 70} 560 L${k * 90 - 220} 900`, '#aebfc4', 2)).join('') + P('M160 640 H1440 L1540 830 H60Z', '#9a6c46') + P('M200 656 H1400 L1480 806 H120Z', t === 'night' ? '#4d7690' : '#93d0d8') + [...Array(14)].map((_, k) => L(`M${240 + k * 80} ${680 + (k % 4) * 28} q22 -8 44 0`, '#fff', 4, 'opacity=".7"')).join('') + [...Array(16)].map((_, k) => E(100 + k * 95, 560 - (k % 3) * 60, 90, 34, '#fff', 'opacity=".2"')).join('') + R(1420, 590, 110, 50, '#c99a62', 'rx="8"') + E(1475, 590, 55, 12, '#e8c28a') + plant(70, 600, 1.1),
  hall: (t, i) => wall('#f3e2cc') + R(260, 120, 1080, 470, '#7c2033') + [...Array(14)].map((_, k) => L(`M${290 + k * 77} 120 q-22 240 8 470`, '#57111f', 18, 'opacity=".55"')).join('') + P('M260 120 H1340 v60 q-90 50 -180 0 q-90 50 -180 0 q-90 50 -180 0 q-90 50 -180 0 q-90 50 -180 0 q-90 50 -180 0Z', '#a92c44') + R(560, 210, 480, 84, '#fdf6e4', 'rx="8"') + [...Array(7)].map((_, k) => flower(580 + k * 74, 210, 20, k % 2 ? '#ff8fa8' : '#ffd35e', '#fff')).join('') + R(210, 590, 1180, 60, '#b98258') + R(200, 582, 1200, 14, '#d8a878') + floor(650, '#c8925f', '#a5713f') + [...Array(8)].map((_, k) => chair(140 + k * 190, 830, '#b9605a')).join('') + lamp(440, 80, i, t) + lamp(1160, 80, i, t) + vase(150, 610, 1.5) + vase(1450, 610, 1.5),
  room: (t, i) => wall('#fbeede') + win(880, 140, 440, 390, t, i, 'garden', 111) + curtain(852, 126, 450, '#e8a3ae') + curtain(1350, 126, 450, '#e8a3ae', -1) + R(160, 230, 210, 160, '#fff', 'stroke="#b98e68" stroke-width="12"') + flower(265, 310, 46, '#f7a6b4', '#ffe58a') + floor(640, '#c99a6c', '#a87a4b') + R(60, 600, 620, 190, '#fdf8ef', 'rx="24"') + R(60, 520, 46, 280, '#8a5b3b', 'rx="12"') + R(250, 630, 440, 170, '#d9a5b8', 'rx="26"') + R(115, 590, 150, 80, '#fff', 'rx="34"') + R(720, 640, 130, 150, '#9a6a45', 'rx="8"') + teaset(785, 632) + table(1120, 720, 140) + R(1060, 690, 110, 20, '#7a3048') + L('M1180 700 l40 -30', '#c9a04a', 6) + lamp(520, 110, i, t) + plant(1500, 740, 1.5),
  terrace: (t, i) => outside(0, 0, 1600, 640, t, i, 'garden', 121) + R(0, 0, 1600, 70, '#b98e68') + [...Array(10)].map((_, k) => P(`M${k * 170} 70 h170 l-22 70 h-126Z`, k % 2 ? '#fdf6ea' : '#e8957d')).join('') + [...Array(25)].map((_, k) => R(k * 68, 520, 12, 120, '#fdf8ee')).join('') + R(0, 508, 1600, 22, '#fdf8ee') + R(0, 640, 1600, 260, '#c89a70') + [...Array(30)].map((_, k) => L(`M${k * 56} 640 L${k * 66 - 130} 900`, '#a97b50', 3)).join('') + chair(560, 750) + chair(1000, 750, '#c98d63', -1) + table(780, 740, 140, '#fbf7ee') + teaset(740, 730) + teaset(830, 736) + plant(100, 730, 1.6) + plant(1500, 730, 1.6, 8),
  hobby: (t, i) => wall('#f4ead6') + win(90, 120, 420, 420, t, i, 'garden', 131) + R(580, 130, 520, 300, '#c99a62', 'stroke="#8a5b3b" stroke-width="10"') + [[610, 160, '#fff'], [740, 190, '#ffe9ef'], [880, 150, '#eaf6ff'], [970, 260, '#fff6d8'], [660, 290, '#eefbe8'], [810, 300, '#fff']].map(([x, y, c], k) => R(x, y, 110, 100, c, `transform="rotate(${(k % 3 - 1) * 4} ${x} ${y})"`) + flower(x + 55, y + 50, 26, ['#e2667e', '#7aa8d8', '#f2b84e'][k % 3], '#fff0a0')).join('') + shelf(1190, 150, 330, 480, 133) + floor(640, '#d0a474', '#b08252') + table(520, 710, 260, '#d8ab74') + table(1060, 720, 220, '#d8ab74') + [0, 1, 2, 3].map(k => R(420 + k * 58, 690, 44, 14, ['#e2667e', '#7aa8d8', '#f2b84e', '#7cc48a'][k])).join('') + P('M1000 716 l24 -44 l24 44Z', '#fff') + P('M1080 716 q10 -70 50 -60 q20 50 -20 62Z', '#c77b52') + vase(640, 700, .8) + beams([200], 130, i, t),
  school: (t, i) => outside(0, 0, 1600, 700, 'morning', i, 'garden', 141) + R(380, 190, 840, 370, '#fbf3ea') + R(360, 170, 880, 36, '#c98f8a') + R(700, 90, 200, 100, '#fbf3ea') + P('M685 92 L800 30 L915 92Z', '#c98f8a') + E(800, 140, 32, 32, '#fff', 'stroke="#c9a04a" stroke-width="6"') + L('M800 140 v-20 M800 140 h16', '#765', 4) + [...Array(3)].flatMap((_, r) => [...Array(9)].map((_, k) => R(415 + k * 88, 235 + r * 100, 58, 70, '#bfe0f5', 'stroke="#fff" stroke-width="6"'))).join('') + R(740, 470, 120, 90, '#8a6a70') + R(0, 560, 1600, 340, '#efdcc6') + P('M720 560 h160 l280 340 h-720Z', '#f9efe2') + tree(170, 700, 640, PINK, 3) + tree(1440, 690, 660, PINK, 23) + tree(380, 600, 300, PINK, 13) + tree(1240, 600, 310, PINK, 33) + [...Array(80)].map((_, k) => E((k * 137) % 1600, 560 + (k * 89) % 330, 9, 5, '#f8bccd', `transform="rotate(${k * 47} ${(k * 137) % 1600} ${560 + (k * 89) % 330})"`)).join(''),
  exterior: (t, i) => sky(t, i, 151) + R(250, 230, 1100, 330, '#f7ead4') + R(220, 210, 1160, 34, '#a85a46') + R(620, 130, 360, 100, '#f7ead4') + P('M590 134 L800 50 L1010 134Z', '#a85a46') + [...Array(2)].flatMap((_, r) => [...Array(10)].map((_, k) => R(295 + k * 103, 278 + r * 118, 62, 82, '#ffdf9a', 'stroke="#fffaf0" stroke-width="8"') + R(285 + k * 103, 360 + r * 118, 82, 10, '#c98f68'))).join('') + P('M700 560 v-90 q100 -80 200 0 v90Z', '#8a5b3b') + E(800, 170, 36, 36, '#fffaf0', 'stroke="#c9a04a" stroke-width="6"') + R(0, 540, 1600, 360, '#8fc070') + P('M720 560 h160 l300 340 h-760Z', '#ecd9b4') + E(800, 700, 150, 40, '#d8cdb8') + E(800, 694, 128, 30, '#8fd0da') + L('M800 690 q-40 -100 -76 -20 M800 690 q40 -100 76 -20 M800 690 v-90', '#e8fbff', 7, 'opacity=".9"') + tree(120, 640, 450, GREEN, 6) + tree(1490, 640, 470, GREEN, 16) + tree(330, 590, 260, PINK, 26) + tree(1270, 590, 270, MOMIJI, 36) + blossoms(60, 720, 560, 160, 130, 152) + blossoms(990, 720, 560, 160, 130, 153),
};
const INDOOR = ['entrance', 'lounge', 'dining', 'karaoke', 'library', 'rehab', 'bath', 'hall', 'room', 'hobby'];
function inner(id, tod, i) {
  let s = (S[id] || S.lounge)(tod, i);
  if (INDOOR.includes(id)) s += R(0, 0, 1600, 900, `url(#${i}shade)`);
  const tint = { morning: ['#fff7ec', .10, 'screen'], day: null, evening: ['#ff9d52', INDOOR.includes(id) ? .24 : .3, 'multiply'], night: ['#4a55a0', INDOOR.includes(id) ? .34 : .55, 'multiply'] }[tod];
  if (tint) s += R(0, 0, 1600, 900, tint[0], `opacity="${tint[1]}" style="mix-blend-mode:${tint[2]}"`);
  if (tod === 'night' && INDOOR.includes(id)) s += [[300, 260], [1300, 260], [800, 640]].map(([x, y]) => E(x, y, 420, 300, `url(#${i}glow)`, 'opacity=".32" style="mix-blend-mode:screen"')).join('');
  return s;
}
const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">${body}</svg>`;
function html(id, tod = 'day') {
  if (id === 'black') return '';
  const f = ext[`bg/${id}_${tod}`] || ext[`bg/${id}`];
  if (f) return `<img src="assets/${f}" alt="">`;
  const i = 'b' + (++n);
  return wrap(defs(tod, i) + inner(id, tod, i));
}

/* ---------------- イベントCG ---------------- */
const at = (cid, ex, x, y, w, h, crop = 'bust', opt = {}) => {
  // 画像の立ち絵は胸から上なので、下端を画面の下にそろえて置く
  if (Art.PHOTO[cid]) { const cx = x + w / 2; w = 1170; h = 720; x = cx - w / 2; y = 900 - h; crop = 'bust'; opt = Object.assign({ noEmote: true }, opt); }
  return Art.svg(cid, ex, Object.assign({ crop, par: 'xMidYMax meet' }, opt)).replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
};
/* 大感謝祭の集合絵：後ろに3人、手前に3人と千代 [名前, 中央x, 下端y, 高さ] */
const ENSEMBLE = [['soichiro', 360, 710, 460], ['masaomi', 800, 700, 470], ['charlie', 1240, 710, 460], ['genzo', 190, 905, 470], ['hanako', 580, 905, 470], ['fumi', 1420, 905, 470], ['chiyo', 1050, 935, 560]];
const hedge = () => { const q = rng(77); let t = R(0, 690, 1600, 210, '#5f8f55'); for (let k = 0; k <= 24; k++) t += E(k * 68, 690 + (k % 3) * 8, 56, 46 + (k % 2) * 10, ['#6fa15f', '#5f8f55', '#79ab66'][k % 3]); for (let k = 0; k < 110; k++) { const x = q() * 1600, y = 680 + q() * 200, r = 5 + q() * 9; t += E(x, y, r, r, ['#ff8fa3', '#fff3dc', '#ffd36b', '#d9a6e8'][k % 4]) + E(x, y, r * .35, r * .35, '#fff8c8'); } return t; };
const one = ([cid, cx, b, h]) => {
  const w = Art.PHOTO[cid] ? h * 1.625 : h * .77;
  return Art.svg(cid, 'smile', { crop: 'bust', par: 'xMidYMax meet', noEmote: true }).replace('<svg ', `<svg x="${cx - w / 2}" y="${b - h}" width="${w}" height="${h}" `);
};
/* 奥の3人 → 花壇（奥の人物の切れ目を隠す） → 手前の4人 */
const ensemble = () => ENSEMBLE.slice(0, 3).map(one).join('') + hedge() + ENSEMBLE.slice(3).map(one).join('');
const chiyoBack = (x, y, s = 1) => G(P('M-190 330 C-180 130 -90 90 0 90 C90 90 180 130 190 330Z', '#b488c4') + P('M-40 60 h80 v60 q-40 22 -80 0Z', '#edbba5') + [[0, -20, 98], [-70, 20, 46], [70, 20, 46], [-38, 62, 36], [38, 62, 36]].map(([a, b, r]) => E(a, b, r, r * .92, '#e9e4ee', 'stroke="#bfb5c6" stroke-width="3"')).join('') + L('M-60 -50 q50 -46 116 -6 M-76 -6 q30 -30 60 -30', '#fff', 8) + flower(62, -48, 26, '#ff8b7e', '#ffe9a6'), `transform="translate(${x} ${y}) scale(${s})"`);
const petals = (col, seed, cnt = 60) => { const q = rng(seed); let s = ''; for (let k = 0; k < cnt; k++) { const x = q() * 1600, y = q() * 900, r = 6 + q() * 12; s += E(x, y, r, r * .55, col, `opacity="${.45 + q() * .5}" transform="rotate(${q() * 180} ${x} ${y})"`); } return s; };
const bokeh = (col, seed, cnt = 36) => { const q = rng(seed); let s = ''; for (let k = 0; k < cnt; k++) { const r = 8 + q() * 46; s += E(q() * 1600, q() * 900, r, r, col, `opacity="${.08 + q() * .22}"`); } return s; };
const stars = (seed) => { const q = rng(seed); let s = ''; for (let k = 0; k < 40; k++) { const x = q() * 1600, y = q() * 600, r = 4 + q() * 12; s += P(`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z`, '#fff8d0', `opacity="${.4 + q() * .6}"`); } return s; };
const fireworks = () => [[330, 190, '#ff8fb0'], [800, 120, '#ffe27a'], [1270, 220, '#8fe0ff']].map(([x, y, c]) => [...Array(18)].map((_, k) => { const a = k / 18 * 6.283; return L(`M${x + Math.cos(a) * 40} ${y + Math.sin(a) * 40} L${x + Math.cos(a) * 130} ${y + Math.sin(a) * 130}`, c, 6) + E(x + Math.cos(a) * 150, y + Math.sin(a) * 150, 6, 6, c); }).join('')).join('');
const notes = () => [[200, 240], [430, 130], [1200, 160], [1400, 320], [120, 480], [1480, 90]].map(([x, y], k) => G(E(0, 0, 18, 13, '#fff') + L('M16 0 v-70 q30 8 36 36', '#fff', 7), `transform="translate(${x} ${y}) rotate(${(k % 3 - 1) * 14})" opacity=".92"`)).join('');
const fg = {
  tea: () => R(0, 770, 1600, 130, '#8a5b3b') + R(0, 770, 1600, 14, '#c08a5e') + teaset(520, 790, 2.2) + teaset(1090, 800, 2.2) + vase(1400, 800, 1.4),
  shogi: () => P('M430 760 H1170 L1280 900 H320Z', '#e6bd74') + [...Array(10)].map((_, k) => L(`M${450 + k * 78} 766 L${350 + k * 100} 900`, '#8a6330', 2)).join('') + [0, 1, 2, 3].map(k => L(`M${420 - k * 26} ${776 + k * 34} H${1180 + k * 26}`, '#8a6330', 2)).join('') + [[560, 796], [720, 830], [900, 786], [1010, 850], [640, 862]].map(([x, y]) => P(`M${x} ${y - 24} l24 14 l6 36 h-60 l6 -36Z`, '#f7dfa8', 'stroke="#8a6330" stroke-width="3"') + L(`M${x - 8} ${y} h16 M${x} ${y - 8} v24`, '#4a2f20', 4)).join(''),
  pudding: () => R(0, 780, 1600, 120, '#c98d63') + [580, 1040].map(x => E(x, 846, 130, 30, '#fff', 'stroke="#d6b46a" stroke-width="5"') + P(`M${x - 76} 840 l22 -110 h108 l22 110Z`, '#ffd96a') + P(`M${x - 56} 736 h112 q6 24 -18 20 q-10 30 -30 6 q-28 30 -40 -2 q-28 8 -24 -24Z`, '#a5561f') + E(x, 726, 22, 14, '#fff') + E(x + 4, 712, 11, 11, '#d8344a')).join(''),
  flowers: () => vase(240, 900, 3.2) + vase(1390, 900, 2.6) + blossoms(0, 810, 1600, 90, 90, 201),
  food: () => R(0, 780, 1600, 120, '#a9744f') + E(800, 800, 210, 70, '#3b3b46') + E(800, 782, 190, 50, '#e9c27e') + [...Array(14)].map((_, k) => E(660 + k * 21, 774 + (k % 3) * 8, 22, 14, ['#e2763a', '#7cb46a', '#fff1dc', '#d8455a'][k % 4])).join('') + L('M730 720 q-30 -60 10 -100 M820 710 q30 -60 -6 -110 M900 724 q34 -50 6 -96', '#fff', 14, 'opacity=".45"') + [430, 1180].map(x => E(x, 846, 90, 28, '#fff') + P(`M${x - 76} 832 q76 70 152 0Z`, '#c0503e')).join(''),
  books: () => R(0, 796, 1600, 104, '#6f4730') + [...Array(5)].map((_, k) => R(150 + (k % 2) * 16, 766 - k * 34, 240, 32, ['#9c3d3d', '#2f5c7a', '#47714a', '#c59a48', '#6d4a7c'][k], 'rx="5"')).join('') + P('M560 830 q120 -50 240 0 q120 -50 240 0 v-54 q-120 -50 -240 0 q-120 -50 -240 0Z', '#fffaf0', 'stroke="#c9b48a" stroke-width="4"') + teaset(1300, 810, 2),
  guitar: () => G(E(0, 0, 150, 120, '#c4612e') + E(170, -20, 104, 86, '#c4612e') + E(30, -6, 46, 46, '#3a1d12') + R(150, -34, 480, 30, '#6f4730') + R(610, -48, 90, 56, '#3a2418', 'rx="10"') + L('M-60 -18 H640 M-60 -8 H640 M-60 2 H640', '#f0e6cc', 2.5), 'transform="translate(430 830) rotate(-9)"'),
  mic: () => L('M1130 900 L1050 620', '#b9bcc8', 22) + E(1040, 590, 48, 56, '#d9dce6', 'stroke="#6b6e7c" stroke-width="6"') + L('M1002 574 h78 M998 596 h86 M1006 618 h70', '#8a8d9c', 4),
  lanterns: () => [...Array(9)].map((_, k) => { const x = 90 + k * 178, y = 70 + Math.sin(k * 1.3) * 30; return L(`M${x} 0 V${y}`, '#554', 3) + E(x, y + 44, 40, 52, k % 2 ? '#e8503e' : '#fff3dc') + R(x - 22, y - 12, 44, 12, '#333') + R(x - 22, y + 90, 44, 12, '#333') + E(x, y + 44, 90, 90, '#ffd98f', 'opacity=".16"'); }).join(''),
  none: () => '',
};
/* [背景, 時間, 前景, 効果, キャラ配置, 題] */
const CGS = {
  masaomi1: ['terrace', 'day', 'tea', 'bokeh', [['masaomi', 'gentle', 470, 40, 660, 800]], '二人分の紅茶'],
  masaomi2: ['hall', 'night', 'none', 'notes', [['masaomi', 'blush', 700, 20, 680, 880]], '午後のワルツ', 1],
  masaomi3: ['courtyard', 'evening', 'flowers', 'petals', [['masaomi', 'sad', 440, 30, 700, 870]], '肩書きを下ろして', 1],
  masaomi4: ['rooftop', 'evening', 'none', 'stars', [['masaomi', 'smile', 620, 0, 740, 920]], '迷わない帰り道', 1],
  genzo1: ['lounge', 'day', 'pudding', 'bokeh', [['genzo', 'smile', 460, 30, 680, 820]], 'プリン同盟'],
  genzo2: ['hobby', 'evening', 'shogi', 'bokeh', [['genzo', 'gentle', 700, 20, 660, 800]], 'かんなの音', 1],
  genzo3: ['terrace', 'night', 'none', 'stars', [['genzo', 'sad', 430, 30, 720, 880]], '笑わせ役の夜', 1],
  genzo4: ['garden', 'evening', 'none', 'petals', [['genzo', 'blush', 640, 30, 720, 880]], '縁側の約束', 1],
  soichiro1: ['library', 'day', 'books', 'bokeh', [['soichiro', 'normal', 470, 30, 660, 810]], '栞の位置'],
  soichiro2: ['library', 'evening', 'shogi', 'bokeh', [['soichiro', 'surprise', 700, 20, 660, 800]], '待ったなし', 1],
  soichiro3: ['hobby', 'evening', 'none', 'petals', [['soichiro', 'sad', 440, 30, 700, 870]], '出せなかった葉書', 1],
  soichiro4: ['courtyard', 'morning', 'none', 'petals', [['soichiro', 'blush', 640, 20, 720, 890]], '花丸', 1],
  charlie1: ['karaoke', 'night', 'mic', 'notes', [['charlie', 'smile', 330, 30, 700, 870]], '二人だけのリハーサル'],
  charlie2: ['rooftop', 'evening', 'guitar', 'notes', [['charlie', 'gentle', 660, 20, 680, 820]], '夕焼けの弦', 1],
  charlie3: ['room', 'night', 'guitar', 'bokeh', [['charlie', 'sad', 500, 30, 700, 830]], '止まった三番', 1],
  charlie4: ['hall', 'night', 'none', 'notes', [['charlie', 'smile', 620, 0, 740, 920]], 'アンコール', 1],
  hanako1: ['hobby', 'morning', 'flowers', 'petals', [['hanako', 'gentle', 470, 30, 660, 830]], '一輪の余白'],
  hanako2: ['garden', 'evening', 'none', 'petals', [['hanako', 'surprise', 690, 30, 680, 870]], '紅葉の下で', 1],
  hanako3: ['room', 'night', 'tea', 'bokeh', [['hanako', 'sad', 470, 20, 660, 820]], '鎧を脱ぐ夜', 1],
  hanako4: ['courtyard', 'day', 'flowers', 'petals', [['hanako', 'blush', 640, 0, 720, 900]], 'ふたり活け', 1],
  fumi1: ['dining', 'day', 'food', 'bokeh', [['fumi', 'smile', 460, 30, 680, 820]], '味見係'],
  fumi2: ['terrace', 'day', 'tea', 'petals', [['fumi', 'gentle', 690, 20, 680, 820]], 'おむすび日和', 1],
  fumi3: ['dining', 'night', 'none', 'bokeh', [['fumi', 'sad', 440, 30, 700, 860]], '三百人の「おいしい」', 1],
  fumi4: ['garden', 'morning', 'food', 'petals', [['fumi', 'blush', 640, 0, 720, 840]], '明日の献立', 1],
  grand: ['exterior', 'evening', 'none', 'fireworks', [['soichiro', 'gentle', 40, 250, 330, 650], ['masaomi', 'smile', 270, 210, 350, 690], ['genzo', 'smile', 500, 250, 350, 650], ['chiyo', 'smile', 725, 290, 340, 610], ['hanako', 'gentle', 960, 250, 340, 650], ['charlie', 'smile', 1170, 220, 350, 680], ['fumi', 'smile', 1360, 310, 270, 590]], '花咲大感謝祭'],
};
function cg(id) {
  const c = CGS[id]; if (!c) return '';
  const f = ext[`cg/${id}`]; if (f) return `<img src="assets/${f}" alt="">`;
  const [bg, tod, front, fx, who, , back] = c, i = 'c' + (++n);
  const col = tod === 'evening' ? '#ffb27a' : tod === 'night' ? '#8fa0ff' : '#fff2d8';
  const effects = { bokeh: bokeh(col, 3), petals: petals(tod === 'evening' ? '#ffcf9a' : '#ffc6d6', 5), notes: notes() + bokeh('#ff9fd0', 8, 20), stars: stars(7) + bokeh('#ffe9a0', 6, 20), fireworks: fireworks() };
  const tintCol = { morning: '#fff4e4', day: '#fff9ee', evening: '#ff9a50', night: '#3b4390' }[tod];
  return wrap(defs(tod, i) + `<filter id="${i}blur"><feGaussianBlur stdDeviation="${id === 'grand' ? 1 : 5}"/></filter>`
    + G(inner(bg, tod, i), `filter="url(#${i}blur)" transform="translate(-80 -45) scale(1.1)"`)
    + (fx === 'fireworks' ? fireworks() : '')
    + `<ellipse cx="800" cy="330" rx="640" ry="440" fill="url(#${i}glow)" opacity=".4"/>`
    + (id === 'grand' ? ensemble() : who.map(([cid, ex, x, y, w, h]) => at(cid, ex, x, y, w, h)).join(''))
    + R(0, 0, 1600, 900, tintCol, 'opacity=".12" style="mix-blend-mode:multiply"')
    + (fg[front] || fg.none)()
    + (back ? chiyoBack(who[0][2] > 560 ? 300 : 1310, 660, 1.35) : '')
    + (fx === 'fireworks' ? fg.lanterns() : effects[fx] || '')
    + `<radialGradient id="${i}vg" cx=".5" cy=".45" r=".72"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#2a0f28" stop-opacity=".55"/></radialGradient>` + R(0, 0, 1600, 900, `url(#${i}vg)`));
}
/* 縦画面では中央だけに切れてしまうので、ぼかし背景＋全体が見える枠にする */
function cgFrame(id) {
  if (!document.querySelector('#stage').classList.contains('portrait')) return cg(id);
  const wide = id === 'grand';
  const front = cg(id).replace('viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"', `viewBox="${wide ? '0 0 1600 900' : '120 0 1360 900'}" preserveAspectRatio="xMidYMid slice"`);
  return `<div class="cgbg">${cg(id)}</div><div class="cgfg${wide ? ' wide' : ''}">${front}</div>`;
}
return { html, cg, cgFrame, CGS, NAMES, tree, petals, flower };
})();
