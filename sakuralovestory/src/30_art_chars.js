/* ===== キャラクター作画（SVG・コード描画）。assets/chars/<id>/<表情>.png|webp があれば差し替える ===== */
const Art = (() => {
let uid = 0;
const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const L = (d, stroke, w, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const E = (cx, cy, rx, ry, fill, extra = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const G = (inner, extra = '') => `<g ${extra}>${inner}</g>`;
const grad = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] != null ? ` stop-opacity="${s[2]}"` : ''}/>`).join('')}</linearGradient>`;
const mirror = (s) => G(s, 'transform="translate(600 0) scale(-1 1)"');
const INK = '#4a3238';

/* ---------- キャラ定義 ---------- */
const C = {
  masaomi: { name: '御堂院 雅臣', skin: ['#f8e0cf', '#e9bfa6'], hair: ['#d9dbe3', '#a2a6b6', '#ffffff'], eye: ['#2f4a6e', '#7fa3cc'], jaw: 'long', sex: 'm', brow: '#8d90a0', glasses: 'oval', mustache: 'trim', wr: 1, body: 'suit', w: 108, h: 1.02, style: 'sweep' },
  genzo:   { name: '田中 源三', skin: ['#f2cba8', '#d99f7c'], hair: ['#f1efea', '#bdb8ae', '#ffffff'], eye: ['#4a2e1c', '#a8774a'], jaw: 'round', sex: 'm', brow: '#e9e6df', thickBrow: 1, wr: 2, body: 'jinbei', w: 122, h: 0.93, style: 'tuft' },
  soichiro:{ name: '黒瀬 宗一郎', skin: ['#f6ddcb', '#e3b9a0'], hair: ['#8b8d99', '#585b69', '#c9cbd6'], eye: ['#3b3348', '#8a7ea8'], jaw: 'long', sex: 'm', brow: '#5d5f6c', glasses: 'rect', wr: 1, body: 'cardigan', w: 100, h: 1.03, style: 'part', narrow: 1 },
  charlie: { name: '佐伯 チャーリー', skin: ['#f0c6a2', '#d4976f'], hair: ['#e7e4ee', '#a9a2bd', '#ffffff'], eye: ['#1d5b55', '#5fc7b4'], jaw: 'mid', sex: 'm', brow: '#a39bb3', goatee: 1, wr: 1, body: 'leather', w: 112, h: 1.0, style: 'long', earring: 1, shades: 1 },
  hanako:  { name: '西園寺 華子', skin: ['#fbe6da', '#eec1b2'], hair: ['#e9e6f0', '#aaa4bd', '#ffffff'], eye: ['#5a2a5e', '#b877b4'], jaw: 'mid', sex: 'f', brow: '#8f87a0', lips: '#b8404f', wr: 1, body: 'kimono', w: 88, h: 0.97, style: 'updo', sharp: 1 },
  fumi:    { name: '小野寺 ふみ', skin: ['#fbe0cc', '#ecb9a0'], hair: ['#cbbdb4', '#98877e', '#efe6df'], eye: ['#4d3326', '#b98a5e'], jaw: 'round', sex: 'f', brow: '#a18f85', lips: '#cf7b72', wr: 1, body: 'apron', w: 98, h: 0.9, style: 'perm', droop: 1 },
  chiyo:   { name: '花村 千代', skin: ['#fce3d3', '#edbba5'], hair: ['#f3f0f4', '#bfb5c6', '#ffffff'], eye: ['#6a2f45', '#e0789a'], jaw: 'soft', sex: 'f', brow: '#a89bac', lips: '#d4606e', wr: 1, body: 'blouse', w: 90, h: 0.93, style: 'wave' },
  staff:   { name: '職員の高橋さん', skin: ['#f7d8c0', '#dfae90'], hair: ['#4b3a33', '#2c201c', '#8a6f61'], eye: ['#35251d', '#8a6448'], jaw: 'mid', sex: 'f', brow: '#4b3a33', lips: '#c96d68', wr: 0, body: 'polo', w: 94, h: 0.98, style: 'pony' },
  haruto:  { name: '春斗', skin: ['#ffe6d6', '#f0bfa8'], hair: ['#8a5436', '#5a321f', '#d99a68'], eye: ['#4a2a10', '#d08a3a'], jaw: 'young', sex: 'm', brow: '#6b3f28', wr: 0, young: 1, body: 'blazer', w: 108, h: 1.02, style: 'ybed', tie: '#c4455a' },
  ren:     { name: '蓮', skin: ['#ffe9dc', '#efc2ae'], hair: ['#2b3154', '#171a33', '#6a76b8'], eye: ['#1b2a66', '#6f8ff0'], jaw: 'young', sex: 'm', brow: '#20264a', wr: 0, young: 1, body: 'blazer', w: 106, h: 1.05, style: 'ylong', tie: '#3d5a9e' },
  sora:    { name: '蒼空', skin: ['#ffe7d5', '#f2c0a4'], hair: ['#e8c577', '#b58c43', '#fff0bd'], eye: ['#1f5a72', '#62c3e0'], jaw: 'young', sex: 'm', brow: '#b08a48', wr: 0, young: 1, body: 'blazer', w: 102, h: 0.99, style: 'yfluff', tie: '#d9a13b' },
  itsuki:  { name: '樹', skin: ['#fde0cc', '#eab49a'], hair: ['#3a2b2c', '#1f1516', '#7d5a58'], eye: ['#5a1f2a', '#c4586a'], jaw: 'young', sex: 'm', brow: '#33222a', wr: 0, young: 1, body: 'blazer', w: 112, h: 1.04, style: 'ypart', tie: '#7a3f8f', glasses: 'oval' },
};
const EXPR = ['normal', 'smile', 'gentle', 'surprise', 'confused', 'angry', 'sad', 'blush'];

/* ---------- 顔 ---------- */
const FACE = {
  long:  'M237 188 C237 128 268 110 300 110 C332 110 363 128 363 188 C363 232 355 266 335 289 C322 303 311 309 300 309 C289 309 278 303 265 289 C245 266 237 232 237 188 Z',
  round: 'M232 190 C232 128 264 112 300 112 C336 112 368 128 368 190 C368 240 357 270 336 286 C324 295 312 299 300 299 C288 299 276 295 264 286 C243 270 232 240 232 190 Z',
  mid:   'M237 188 C237 126 268 111 300 111 C332 111 363 126 363 188 C363 232 352 263 330 286 C318 297 309 302 300 302 C291 302 282 297 270 286 C248 263 237 232 237 188 Z',
  soft:  'M237 190 C237 128 267 113 300 113 C333 113 363 128 363 190 C363 236 351 265 328 284 C316 293 308 298 300 298 C292 298 284 293 272 284 C249 265 237 236 237 190 Z',
  young: 'M238 188 C238 126 268 111 300 111 C332 111 362 126 362 188 C362 228 350 259 327 282 C314 295 306 302 300 302 C294 302 286 295 273 282 C250 259 238 228 238 188 Z',
};

function eyePair(c, ex, id) {
  const y = 212, xs = [271, 329];
  let o = '';
  const happy = ex === 'smile';
  xs.forEach((x, i) => {
    const s = i ? 1 : -1;                         // 外側の向き
    const w = c.narrow ? 16 : c.young ? 17 : 16.5;
    let h = c.young ? 12.5 : c.narrow ? 7.6 : c.sharp ? 9 : 10;
    if (ex === 'surprise') h *= 1.25;
    if (ex === 'gentle') h *= 0.72;
    if (ex === 'angry') h *= 0.82;
    if (ex === 'sad') h *= 0.86;
    if (happy) {                                  // にっこり（弓形）
      o += L(`M${x - w} ${y + 3} Q${x} ${y - 11} ${x + w} ${y + 3}`, INK, c.sex === 'f' ? 4.6 : 4);
      if (c.sex === 'f') o += L(`M${x + s * w} ${y + 3} l${s * 5} 1`, INK, 3);
      return;
    }
    const tiltIn = ex === 'angry' ? 5 : ex === 'sad' ? -4 : 0;   // 内側の高さ
    const slant = c.sharp ? -3 : c.droop ? 3 : 0;                // 外側の高さ
    const inX = x - s * w, outX = x + s * w;
    const inY = y - 1 + tiltIn, outY = y - 1 + slant - (ex === 'angry' ? 2 : 0) + (ex === 'sad' ? 2 : 0);
    const shape = `M${inX} ${inY} C${x - s * w * .5} ${y - h - 1 + tiltIn * .5} ${x + s * w * .45} ${y - h - 2} ${outX} ${outY} C${x + s * w * .6} ${y + h * .8} ${x - s * w * .5} ${y + h * .85} ${inX} ${inY} Z`;
    const clip = `${id}e${i}`;
    o += `<clipPath id="${clip}"><path d="${shape}"/></clipPath>`;
    o += P(shape, '#fffdfb');
    let ix = x, iy = y - .5, r = c.young ? 10.5 : 8.6;
    if (ex === 'confused') { ix += 4; iy -= 2; }
    if (ex === 'blush') { ix += 3.5; iy += 1; }
    if (ex === 'surprise') r *= .82;
    if (ex === 'sad') iy += 1.5;
    o += G(E(ix, iy, r, r * 1.14, `url(#${id}iris)`) + E(ix, iy + 1, r * .46, r * .55, '#1d1015')
      + E(ix - r * .34, iy - r * .42, r * .32, r * .36, '#fff') + E(ix + r * .36, iy + r * .42, r * .17, r * .17, '#fff', 'opacity=".85"')
      + P(`M${x - w - 4} ${y - h - 6} h${2 * w + 8} v${h * .9} q-${w + 4} -4 -${2 * w + 8} 0 Z`, '#3a1e30', 'opacity=".2"'), `clip-path="url(#${clip})"`);
    // 上まぶた
    o += L(`M${inX} ${inY} C${x - s * w * .5} ${y - h - 1 + tiltIn * .5} ${x + s * w * .45} ${y - h - 2} ${outX} ${outY}`, INK, c.sex === 'f' ? 4.4 : c.young ? 4 : 3.4);
    if (c.sex === 'f') o += L(`M${outX} ${outY} l${s * 6} -3 M${outX - s * 3} ${outY - 3} l${s * 5} -5`, INK, 2);
    o += L(`M${x + s * w * .75} ${y + h * .55} Q${x} ${y + h * .98} ${x - s * w * .45} ${y + h * .65}`, c.skin[1], 1.8);
    if (!c.young) o += L(`M${inX + s * 5} ${y - h - 6} Q${x + s * 2} ${y - h - 10} ${outX - s * 2} ${y - h - 4}`, c.skin[1], 1.6);
    if (c.wr) o += L(`M${x - s * 9} ${y + h + 6} Q${x + s * 3} ${y + h + 10} ${x + s * 14} ${y + h + 3}`, c.skin[1], 1.5, 'opacity=".75"');
  });
  return o;
}
function brows(c, ex) {
  const y = c.narrow ? 191 : 188, w = c.thickBrow ? 9 : c.sex === 'f' ? 3 : c.young ? 4 : 4.6;
  const d = { normal: [0, 0], smile: [-3, -3], gentle: [-1, -2], surprise: [-9, -9], confused: [3, -7], angry: [8, -5], sad: [-8, 3], blush: [-4, 1] }[ex];
  return [271, 329].map((x, i) => {
    const s = i ? 1 : -1, dy = (i === 1 && ex === 'confused') ? -6 : 0;
    const a = ex === 'confused' && i === 0 ? 3 : d[0], b = ex === 'confused' && i === 0 ? 1 : d[1];
    return L(`M${x - s * 15} ${y + a + dy} Q${x} ${y - 6 + (a + b) / 2 + dy} ${x + s * 19} ${y + 1 + b + dy}`, c.brow, w);
  }).join('');
}
function mouth(c, ex) {
  const y = 268, lip = c.lips || '#a8575a';
  const open = (d) => P(d, '#8c2f42') + P(`M289 ${y + 7} Q300 ${y + 1} 311 ${y + 7} Q300 ${y + 14} 289 ${y + 7}Z`, '#e98a92');
  switch (ex) {
    case 'smile': return open(`M283 ${y - 4} Q300 ${y + 1} 317 ${y - 4} Q313 ${y + 16} 300 ${y + 16} Q287 ${y + 16} 283 ${y - 4}Z`) + P(`M285 ${y - 3} Q300 ${y + 1} 315 ${y - 3} L313 ${y + 2} Q300 ${y + 5} 287 ${y + 2}Z`, '#fff') + L(`M283 ${y - 4} Q300 ${y + 1} 317 ${y - 4}`, lip, 2.4);
    case 'gentle': return L(`M285 ${y - 1} Q300 ${y + 10} 315 ${y - 1}`, lip, c.lips ? 4 : 3) + (c.lips ? P(`M290 ${y + 3} Q300 ${y + 12} 310 ${y + 3} Q300 ${y + 7} 290 ${y + 3}Z`, lip, 'opacity=".55"') : '');
    case 'surprise': return E(300, y + 4, 8, 11, '#8c2f42', `stroke="${lip}" stroke-width="2.4"`);
    case 'confused': return L(`M287 ${y + 4} q7 -6 13 0 t13 -2`, lip, 3);
    case 'angry': return open(`M286 ${y + 9} Q300 ${y - 8} 314 ${y + 9} Q300 ${y + 4} 286 ${y + 9}Z`) + L(`M286 ${y + 9} Q300 ${y - 8} 314 ${y + 9}`, lip, 2.6);
    case 'sad': return L(`M288 ${y + 7} Q300 ${y - 3} 312 ${y + 7}`, lip, 3.2);
    case 'blush': return P(`M291 ${y} Q300 ${y - 3} 309 ${y} Q307 ${y + 10} 300 ${y + 10} Q293 ${y + 10} 291 ${y}Z`, '#a63d52', `stroke="${lip}" stroke-width="2"`);
    default: return L(`M288 ${y + 1} Q300 ${y + 4} 312 ${y + 1}`, lip, c.lips ? 4 : 3) + (c.lips ? P(`M291 ${y + 3} Q300 ${y + 10} 309 ${y + 3} Q300 ${y + 5} 291 ${y + 3}Z`, lip, 'opacity=".5"') : '');
  }
}
function wrinkles(c, ex) {
  if (!c.wr) return '';
  const s = c.skin[1], k = c.wr > 1 ? .85 : .6;
  let o = L('M281 142 Q300 137 319 142 M288 154 Q300 151 312 154', s, 1.6, `opacity="${c.sex === 'f' ? k * .4 : k}"`);
  o += L('M281 249 Q274 260 275 272 M319 249 Q326 260 325 272', s, 2, `opacity="${k}"`);
  o += L('M246 208 l-7 -3 M247 215 l-8 1 M354 208 l7 -3 M353 215 l8 1', s, 1.6, `opacity="${k}"`);
  if (c.wr > 1) o += L('M254 238 Q250 252 256 262 M346 238 Q350 252 344 262', s, 1.6, 'opacity=".5"');
  return o;
}

/* ---------- 髪 ---------- */
function hair(c, id) {
  const [h, sh, hi] = c.hair, fill = `url(#${id}hair)`;
  const line = `stroke="${sh}" stroke-width="1.6" stroke-linejoin="round"`;
  const strand = (d, o = .9) => L(d, hi, 3, `opacity="${o}"`);
  const dark = (d, o = .8) => L(d, sh, 2.2, `opacity="${o}"`);
  let back = '', front = '';
  switch (c.style) {
    case 'sweep':
      back = P('M230 205 C220 120 252 90 300 88 C356 86 386 130 372 215 C370 240 362 255 352 262 L248 262 C238 250 232 232 230 205 Z', sh);
      front = P('M234 198 C226 128 252 98 292 88 C338 74 384 108 372 196 L362 214 C362 180 356 156 344 142 C318 152 276 148 258 134 C246 150 240 176 240 214 Z', fill, line)
        + P('M258 134 C268 102 318 84 356 108 C332 104 296 112 278 138 Z', hi, 'opacity=".65"')
        + strand('M264 126 C286 100 326 96 356 116 M250 148 C252 128 262 112 280 102 M292 140 C318 134 344 120 364 138') + dark('M258 134 C282 146 316 148 344 142 M364 150 C368 170 368 184 366 196')
        + P('M240 196 L246 236 L252 204 Z', h) + P('M360 196 L354 236 L348 204 Z', h);
      break;
    case 'tuft':
      back = '';
      front = P('M236 232 C214 226 206 196 220 182 C208 170 218 148 240 154 C236 176 242 194 246 208 Z', fill, line)
        + mirror(P('M236 232 C214 226 206 196 220 182 C208 170 218 148 240 154 C236 176 242 194 246 208 Z', fill, line))
        + P('M284 114 C282 94 300 84 314 92 C300 94 296 102 298 114 Z', fill, line)
        + E(322, 134, 17, 8, '#fff', 'opacity=".5" transform="rotate(24 322 134)"')
        + P('M238 164 Q300 144 362 164 L360 150 Q300 128 240 150 Z', '#f6f4ee') + L('M240 157 Q300 136 360 157', '#3566a8', 5, 'stroke-dasharray="14 8"')
        + P('M358 152 l24 -10 l-6 17 l15 9 l-31 -2 Z', '#f6f4ee', 'stroke="#c9c4b8"');
      break;
    case 'part':
      back = P('M226 200 C218 116 258 92 300 92 C346 92 384 118 374 202 C378 236 372 262 362 276 L342 250 L258 250 L238 276 C228 262 222 236 226 200 Z', sh);
      front = P('M232 210 C220 124 262 96 306 96 C352 96 386 130 368 214 C362 190 356 170 350 160 C330 168 310 152 302 128 C292 162 272 190 248 196 C256 184 260 172 262 162 C246 172 238 192 236 222 Z', fill, line)
        + P('M302 128 C318 150 340 164 362 172 C358 130 334 106 306 104 Z', fill)
        + strand('M296 110 C286 140 272 166 254 184 M316 112 C330 128 344 140 356 146 M246 152 C254 130 270 114 288 106') + dark('M302 128 C296 154 280 180 252 195 M302 128 C316 150 332 162 350 160');
      break;
    case 'long':
      back = P('M226 196 C214 106 260 86 300 86 C350 86 390 112 376 204 C384 262 396 318 424 368 C398 372 382 362 374 350 C378 372 370 388 356 396 C350 350 342 300 340 260 L260 260 C258 302 250 350 244 396 C228 388 222 372 226 350 C218 362 200 372 176 368 C204 318 218 262 226 196 Z', fill, line)
        + strand('M236 240 C232 290 214 332 196 354 M364 240 C368 290 384 330 404 354 M250 260 C250 300 244 340 236 370', .7);
      front = P('M234 212 C224 124 258 94 300 94 C348 94 384 126 366 212 C358 178 348 158 334 148 C326 168 298 178 272 174 C282 166 290 156 292 146 C272 166 250 176 244 190 C240 200 236 206 234 212 Z', fill, line)
        + strand('M292 108 C272 122 254 142 244 168 M306 108 C330 120 350 142 358 170')
        + P('M238 150 Q300 124 362 150 L364 162 Q300 136 236 162 Z', '#8e2f86') + L('M240 155 Q300 129 360 155', '#e7b84e', 2, 'stroke-dasharray="3 7"');
      break;
    case 'updo':
      back = E(300, 112, 66, 48, fill, line) + E(352, 128, 32, 30, fill, line) + P('M228 206 C218 120 258 98 300 98 C344 98 382 122 372 208 C370 240 362 258 352 268 L248 268 C236 252 230 232 228 206 Z', fill)
        + strand('M250 100 C272 76 320 72 350 96 M258 118 C282 96 322 94 348 116', .8);
      front = P('M234 214 C222 132 256 104 300 104 C346 104 380 134 366 214 C360 184 352 164 338 150 C318 162 286 164 262 156 C248 170 240 188 234 214 Z', fill, line)
        + P('M262 156 C270 124 300 112 336 118 C312 122 288 134 276 158 Z', hi, 'opacity=".7"')
        + strand('M248 172 C254 140 274 118 298 114 M300 150 C320 146 340 130 346 122') + dark('M262 156 C286 162 316 160 338 150')
        + L('M240 200 C236 232 248 256 246 276', h, 4) + L('M361 200 C366 232 354 254 357 274', h, 4)
        + L('M338 78 L402 140', '#c99a2e', 5) + flower(348, 96, 19, '#d8455a', '#ffd86b') + flower(372, 116, 11, '#f7a6b4', '#fff1b0')
        + L('M398 138 l4 30 M392 134 l-2 24', '#e7b84e', 2) + E(402, 171, 4, 6, '#e7b84e') + E(390, 161, 3, 5, '#e7b84e');
      break;
    case 'perm':
      back = [[236,180,34],[232,218,30],[240,252,27],[364,180,34],[368,218,30],[360,252,27],[258,128,36],[300,112,40],[342,128,36],[268,268,20],[332,268,20]].map(([x,y,r]) => E(x, y, r, r, sh)).join('');
      front = [[248,148,27],[276,124,30],[312,120,32],[346,140,28],[234,178,23],[366,178,23],[229,212,20],[371,212,20],[234,242,18],[366,242,18]].map(([x,y,r]) => E(x, y, r, r * .94, fill, line)).join('')
        + [[264,148,19],[292,146,18],[322,148,20]].map(([x,y,r]) => E(x, y, r, r * .8, h)).join('')
        + strand('M258 126 q14 -16 32 -10 M308 110 q18 -4 28 10 M226 184 q-4 -14 8 -20 M366 164 q14 4 14 18 M266 154 q10 -12 22 -6')
        + dark('M276 160 q10 10 20 -2 M310 162 q12 8 22 -4', .5);
      break;
    case 'wave':
      back = P('M222 196 C210 110 256 88 300 88 C352 88 394 116 378 204 C396 232 392 262 372 274 C382 288 366 302 348 292 L330 260 L270 260 L252 292 C234 302 218 288 228 274 C208 262 204 232 222 196 Z', fill, line);
      front = P('M234 222 C216 128 256 98 302 98 C352 98 386 134 366 224 C362 196 362 184 350 170 C348 182 338 182 334 172 C316 176 292 166 284 146 C274 170 254 180 248 176 C250 190 240 196 234 222 Z', fill, line)
        + strand('M284 110 C264 122 248 144 244 168 M298 112 C310 140 330 156 352 160 M228 232 C222 252 230 266 244 272 M372 232 C378 252 370 266 356 272') + dark('M284 146 C292 164 312 174 334 172')
        + flower(352, 150, 12, '#ff8b7e', '#ffe9a6') + flower(366, 168, 7, '#ffb3a0', '#fff5c8');
      break;
    case 'pony':
      back = P('M228 200 C218 116 258 94 300 94 C346 94 382 118 372 204 C370 240 360 256 350 262 L250 262 C236 248 230 228 228 200 Z', sh) + P('M352 130 C412 130 420 220 392 300 C390 240 374 190 350 170 Z', fill, line);
      front = P('M234 214 C224 128 258 100 300 100 C346 100 380 132 366 214 C356 176 330 150 300 140 C290 162 262 178 244 184 C238 194 236 204 234 214 Z', fill, line) + strand('M300 112 C276 126 254 150 246 172 M308 112 C334 124 354 148 360 172');
      break;
    case 'ybed':
      back = P('M224 196 C212 108 258 86 300 86 C350 86 392 110 378 198 C382 232 372 258 364 270 L354 246 L246 246 L236 270 C226 256 220 228 224 196 Z', sh);
      front = P('M230 216 C214 120 258 92 304 92 C356 92 390 130 372 216 L362 180 L356 204 C352 184 344 168 332 158 L330 186 C320 168 308 156 300 142 C296 164 278 184 262 192 L268 164 C254 178 246 190 244 206 L238 184 Z', fill, line)
        + P('M286 94 C290 74 312 66 330 72 C312 76 306 86 308 96 Z', fill, line) + strand('M292 108 C276 122 258 142 250 170 M310 108 C332 122 350 142 358 164');
      break;
    case 'ylong':
      back = P('M222 196 C212 106 258 86 300 86 C350 86 390 110 378 198 C384 250 388 296 398 322 C380 322 368 310 362 298 L354 330 C344 300 340 280 340 256 L260 256 C260 280 254 302 244 330 L238 298 C232 310 220 322 202 322 C212 296 218 250 222 196 Z', fill, line);
      front = P('M230 232 C216 122 258 92 302 92 C354 92 388 126 372 236 C366 210 360 190 352 178 C346 198 338 210 328 216 C332 186 322 160 306 138 C302 176 284 206 254 222 C262 200 264 184 262 172 C248 188 236 208 230 232 Z', fill, line)
        + strand('M300 106 C276 132 260 164 246 196 M314 106 C338 128 354 156 362 190');
      break;
    case 'yfluff':
      back = [[238,178,34],[246,128,30],[284,104,34],[326,104,34],[360,132,30],[366,182,32],[360,230,22],[240,230,22]].map(([x,y,r]) => E(x, y, r, r, sh)).join('');
      front = P('M232 218 C206 196 214 170 232 168 C212 140 240 114 260 122 C262 94 296 82 312 98 C338 84 368 108 362 130 C392 134 394 174 376 184 C388 200 378 222 362 220 C362 196 354 180 342 170 C338 190 326 192 318 182 C304 188 290 176 290 160 C282 184 262 192 252 182 C250 200 244 212 232 218 Z', fill, line)
        + strand('M250 134 C264 118 280 112 296 112 M312 108 C332 106 348 118 354 132 M268 148 C276 136 288 132 298 132');
      break;
    case 'ypart':
      back = P('M228 196 C218 112 258 92 300 92 C346 92 382 114 372 198 C374 226 366 248 356 258 L244 258 C234 248 226 226 228 196 Z', sh);
      front = P('M232 210 C222 120 264 94 310 96 C358 98 384 134 368 210 C362 184 356 168 346 156 C318 164 280 158 262 136 C258 160 248 182 232 210 Z', fill, line)
        + strand('M268 124 C290 106 330 104 354 130 M278 140 C300 150 326 150 346 140 M246 158 C248 138 254 126 260 120') + dark('M262 136 C284 158 318 162 346 156');
      break;
  }
  return { back, front };
}
function flower(x, y, r, col, mid) {
  let s = '';
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; s += E(x + Math.cos(a) * r * .62, y + Math.sin(a) * r * .62, r * .55, r * .55, col); }
  return s + E(x, y, r * .32, r * .32, mid);
}

/* ---------- 体と服 ---------- */
function hand(x, y, c, dir = 1) {
  return G(P('M-15 -6 C-18 14 -15 34 -6 46 C-2 50 2 49 3 44 L4 36 C5 50 12 52 13 44 L14 30 C19 36 24 30 20 20 L15 -6 Z', c.skin[0], `stroke="${c.skin[1]}" stroke-width="2"`)
    + L('M3 42 L2 24 M12 40 L10 24', c.skin[1], 1.5) + (c.wr ? L('M-8 8 q8 3 16 0', c.skin[1], 1.4) : ''), `transform="translate(${x} ${y}) scale(${dir} 1)"`);
}
function body(c, id) {
  const w = c.w, lx = 300 - w, rx = 300 + w;
  const fold = (d, o = .28) => L(d, '#1b0f22', 3, `opacity="${o}"`);
  const sleeve = (fill, edge, handX = 1) => {
    const s = P(`M${lx + 16} 366 C${lx - 14} 384 ${lx - 22} 440 ${lx - 26} 520 L${lx - 34} 668 L${lx + 12} 676 L${lx + 26} 540 L${lx + 44} 440 Z`, fill, `stroke="${edge}" stroke-width="2"`)
      + fold(`M${lx - 20} 530 q18 10 40 4 M${lx - 4} 420 q-4 40 -14 70 M${lx - 30} 640 q20 8 40 6`);
    return s + mirror(s) + (handX ? hand(lx - 12, 672, c, 1) + hand(rx + 12, 672, c, -1) : '');
  };
  const torso = `M300 332 C272 334 268 346 ${lx + 34} 356 C${lx + 2} 366 ${lx + 4} 396 ${lx + 14} 430 L${lx + 30} 520 L${lx + 20} 700 L${rx - 20} 700 L${rx - 30} 520 L${rx - 14} 430 C${rx - 4} 396 ${rx - 2} 366 ${rx - 34} 356 C332 346 328 334 300 332 Z`;
  const trousers = (col, edge) => P(`M${lx + 22} 690 L${lx + 30} 900 L${lx + 38} 1128 L282 1128 L296 800 L300 770 L304 800 L318 1128 L${rx - 38} 1128 L${rx - 30} 900 L${rx - 22} 690 Z`, col, `stroke="${edge}" stroke-width="2"`)
    + fold(`M300 772 L300 720 M${lx + 56} 720 L${lx + 62} 1100 M${rx - 56} 720 L${rx - 62} 1100 M${lx + 38} 900 q20 12 44 0 M${rx - 38} 900 q-20 12 -44 0`);
  const shoes = (col) => P(`M${lx + 36} 1122 L284 1122 L286 1156 C286 1170 ${lx + 16} 1172 ${lx + 18} 1156 C${lx + 20} 1140 ${lx + 30} 1136 ${lx + 36} 1122 Z`, col) + mirror(P(`M${lx + 36} 1122 L284 1122 L286 1156 C286 1170 ${lx + 16} 1172 ${lx + 18} 1156 C${lx + 20} 1140 ${lx + 30} 1136 ${lx + 36} 1122 Z`, col)) + L(`M${lx + 40} 1146 q18 -8 38 -4`, '#fff', 3, 'opacity=".35"');
  let o = '';
  const collar = (col, edge) => P('M276 330 L300 366 L282 388 L258 346 Z', col, `stroke="${edge}" stroke-width="1.6"`) + P('M324 330 L300 366 L318 388 L342 346 Z', col, `stroke="${edge}" stroke-width="1.6"`);
  switch (c.body) {
    case 'suit': {
      o += trousers('#2b3454', '#1a2038') + shoes('#2a1c18') + P(torso, `url(#${id}c)`, 'stroke="#19203a" stroke-width="2"');
      o += P('M272 338 L300 500 L328 338 Z', '#f7f5f0') + P('M264 420 L300 520 L336 420 L340 690 L260 690 Z', '#48547c') + [560,600,640].map(y => E(300, y, 5, 5, '#d9b86a')).join('');
      o += P('M290 366 L310 366 L316 462 L300 490 L284 462 Z', '#8c2740') + P('M288 352 L312 352 L308 372 L292 372 Z', '#a93350') + collar('#fff', '#c9c3b8');
      o += P(`M272 338 L${lx + 52} 362 L272 420 L292 500 L300 560 L262 470 Z`, '#333e63', 'stroke="#171d36" stroke-width="2"') + mirror(P(`M272 338 L${lx + 52} 362 L272 420 L292 500 L300 560 L262 470 Z`, '#333e63', 'stroke="#171d36" stroke-width="2"'));
      o += P(`M${rx - 66} 452 l26 -16 l8 20 l-32 2 Z`, '#e8c3d0') + E(lx + 66, 430, 5, 5, '#e7c56b') + sleeve(`url(#${id}c)`, '#171d36');
      break; }
    case 'jinbei': {
      o += trousers('#3e5578', '#263651') + shoes('#8a6a48') + P(torso, `url(#${id}c)`, 'stroke="#1c2c4a" stroke-width="2"');
      for (let y = 420; y < 690; y += 26) for (let x = lx + 34; x < rx - 30; x += 22) o += L(`M${x} ${y} v8`, '#8fb1dc', 2, 'opacity=".45"');
      o += P('M270 338 L300 478 L330 338 Z', '#fbf7ee') + L('M268 336 L330 480 L318 700', '#16223c', 17) + L('M332 336 L300 478', '#16223c', 17) + E(318, 520, 9, 9, '#e9ddc2') + L('M318 528 l-8 40 M318 528 l14 36', '#e9ddc2', 4);
      o += sleeve(`url(#${id}c)`, '#1c2c4a');
      o += P('M262 326 C236 356 232 420 242 486 L272 482 C262 420 266 376 288 346 Z', '#fffdf6', 'stroke="#cfc7b5" stroke-width="2"') + mirror(P('M262 326 C236 356 232 420 242 486 L272 482 C262 420 266 376 288 346 Z', '#fffdf6', 'stroke="#cfc7b5" stroke-width="2"')) + L('M244 458 l26 -3 M356 458 l-26 -3', '#d0505c', 6);
      break; }
    case 'cardigan': {
      o += trousers('#4a4540', '#2c2925') + shoes('#33251f') + P(torso, '#f4f2ee', 'stroke="#c9c5bd" stroke-width="2"');
      o += P('M292 364 L308 364 L312 540 L300 560 L288 540 Z', '#2f3146') + collar('#fff', '#c5c0b6');
      const front = `M276 340 C262 346 ${lx + 34} 356 ${lx + 34} 356 C${lx + 2} 366 ${lx + 4} 396 ${lx + 14} 430 L${lx + 30} 520 L${lx + 22} 712 L292 716 L290 520 Z`;
      o += P(front, `url(#${id}c)`, 'stroke="#2a2730" stroke-width="2"') + mirror(P(front, `url(#${id}c)`, 'stroke="#2a2730" stroke-width="2"'));
      o += [560,610,660].map(y => E(283, y, 6, 6, '#b9a47a')).join('') + fold(`M${lx + 44} 600 h46 M${rx - 44} 600 h-46`, .5) + sleeve(`url(#${id}c)`, '#2a2730', 0);
      o += hand(lx - 12, 672, c, 1) + G(P('M0 0 L58 -10 L70 76 L12 88 Z', '#7a3038', 'stroke="#4a161e" stroke-width="2"') + P('M58 -10 l8 4 l12 74 l-8 8 Z', '#f0e6cd') + L('M14 16 l36 -6', '#d9b86a', 4), `transform="translate(${rx - 36} 610) rotate(6)"`) + hand(rx + 8, 660, c, -1);
      break; }
    case 'leather': {
      o += trousers('#2a2630', '#141119') + shoes('#8b1f2e') + P(torso, '#b8243a');
      o += L('M286 420 q14 30 30 4', '#f3e9d2', 4) + P('M290 470 l10 -22 l4 18 l12 -4 l-12 30 l-2 -20 Z', '#ffd35a');
      const front = `M270 338 C256 346 ${lx + 34} 356 ${lx + 34} 356 C${lx + 2} 366 ${lx + 4} 396 ${lx + 14} 430 L${lx + 30} 520 L${lx + 20} 700 L270 702 L282 520 L262 420 Z`;
      o += P(front, `url(#${id}c)`, 'stroke="#0d0a10" stroke-width="2"') + mirror(P(front, `url(#${id}c)`, 'stroke="#0d0a10" stroke-width="2"'));
      o += P(`M270 338 L${lx + 46} 374 L252 450 L282 430 Z`, '#3a3542') + mirror(P(`M270 338 L${lx + 46} 374 L252 450 L282 430 Z`, '#3a3542'));
      for (let i = 0; i < 4; i++) o += E(lx + 52 + i * 14, 372 + i * 3, 3.5, 3.5, '#e8e8f0') + E(rx - 52 - i * 14, 372 + i * 3, 3.5, 3.5, '#e8e8f0');
      o += L(`M${lx + 40} 668 H266 M${rx - 40} 668 H334`, '#d8d8e2', 3, 'stroke-dasharray="4 6"') + sleeve(`url(#${id}c)`, '#0d0a10');
      o += P('M270 312 C268 344 332 344 330 312 L340 336 C330 366 270 366 260 336 Z', '#d93a4c') + P('M318 348 L352 470 L332 478 L324 452 L304 360 Z', '#c02c40', 'stroke="#8a1a2a"');
      break; }
    case 'kimono': {
      const skirt = `M${lx + 26} 600 L${lx + 14} 900 L${lx + 36} 1140 C270 1152 330 1152 ${rx - 36} 1140 L${rx - 14} 900 L${rx - 26} 600 Z`;
      o += E(276, 1152, 22, 10, '#f4f0ea') + E(324, 1152, 22, 10, '#f4f0ea') + L('M262 1158 h28 M310 1158 h28', '#8a2f45', 6) + P(skirt, `url(#${id}c)`, 'stroke="#2e1640" stroke-width="2"') + L(`M300 620 C330 800 318 1000 ${rx - 44} 1140`, '#2e1640', 3, 'opacity=".7"');
      o += P(torso, `url(#${id}c)`, 'stroke="#2e1640" stroke-width="2"') + P('M274 332 L300 436 L326 332 Z', '#f7efe6') + L('M270 334 L322 456 L320 500', '#e9b7c4', 11) + L('M330 334 L298 440', '#e9b7c4', 11) + L('M264 340 L308 470', '#f4ead8', 6);
      [[lx + 46, 900], [rx - 70, 1010], [320, 1080], [lx + 70, 1050], [rx - 52, 860]].forEach(([x, y], i) => { o += flower(x, y, 15 + (i % 2) * 6, '#f3c9d8', '#ffe28a') + L(`M${x} ${y + 14} q-10 26 -26 34`, '#8fbf8a', 3); });
      o += P(`M${lx + 26} 512 L${rx - 26} 512 L${rx - 22} 610 L${lx + 22} 610 Z`, '#c9a04a', 'stroke="#7c5e1f" stroke-width="2"') + L(`M${lx + 24} 560 H${rx - 24}`, '#7a1f3d', 9) + flower(300, 560, 12, '#fff3da', '#c9a04a');
      for (let x = lx + 40; x < rx - 30; x += 26) o += L(`M${x} 528 l10 14 M${x} 592 l10 -14`, '#f4dc9a', 2.5);
      const sl = `M${lx + 18} 366 C${lx - 16} 392 ${lx - 34} 470 ${lx - 46} 640 L${lx - 40} 790 L${lx + 18} 784 L${lx + 26} 620 L${lx + 46} 450 Z`;
      o += hand(lx + 0, 786, c, 1) + hand(rx - 0, 786, c, -1) + P(sl, `url(#${id}c)`, 'stroke="#2e1640" stroke-width="2"') + mirror(P(sl, `url(#${id}c)`, 'stroke="#2e1640" stroke-width="2"')) + flower(lx - 14, 720, 14, '#f3c9d8', '#ffe28a') + flower(rx + 10, 680, 12, '#f3c9d8', '#ffe28a');
      break; }
    case 'apron': {
      o += L('M270 1000 L270 1140 M330 1000 L330 1140', c.skin[1], 30) + shoes('#a56b5a') + P(`M${lx + 26} 660 L${lx + 4} 1010 L${rx - 4} 1010 L${rx - 26} 660 Z`, '#9b8272', 'stroke="#6d5749" stroke-width="2"');
      o += P(torso, `url(#${id}c)`, 'stroke="#b9736f" stroke-width="2"') + collar('#fffdf8', '#d8c8bd');
      o += P(`M262 448 L338 448 L342 540 L${rx - 30} 560 L${rx - 8} 940 C340 958 260 958 ${lx + 8} 940 L${lx + 30} 560 L258 540 Z`, '#fff6dc', 'stroke="#d3bd8a" stroke-width="2"') + L('M262 448 L276 344 M338 448 L324 344', '#e8c873', 12);
      o += P('M254 660 h92 v70 q-46 16 -92 0 Z', '#ffefc4', 'stroke="#d3bd8a" stroke-width="2"') + E(300, 696, 17, 15, '#ffd44d') + E(294, 692, 2.5, 2.5, INK) + E(308, 692, 2.5, 2.5, INK) + P('M298 698 l5 6 l5 -6 Z', '#ee8a3a') + L(`M${lx + 34} 566 H${rx - 34}`, '#e8c873', 10);
      o += sleeve(`url(#${id}c)`, '#b9736f');
      break; }
    case 'blouse': {
      o += L('M272 990 L272 1140 M328 990 L328 1140', c.skin[1], 28) + shoes('#8d5a78') + P(`M${lx + 26} 640 L${lx + 2} 1000 C260 1026 340 1026 ${rx - 2} 1000 L${rx - 26} 640 Z`, '#6f6aa8', 'stroke="#48447a" stroke-width="2"') + fold('M268 660 L250 1008 M300 660 L300 1016 M332 660 L350 1008', .35);
      o += P(torso, '#fdf2f4', 'stroke="#e0bfc8" stroke-width="2"') + collar('#fff', '#e0bfc8') + E(300, 378, 11, 14, '#e2667e', 'stroke="#d9b86a" stroke-width="3"');
      const front = `M270 340 C256 346 ${lx + 34} 356 ${lx + 34} 356 C${lx + 2} 366 ${lx + 4} 396 ${lx + 14} 430 L${lx + 30} 520 L${lx + 22} 712 L272 716 L280 500 Z`;
      o += P(front, `url(#${id}c)`, 'stroke="#8d5a9a" stroke-width="2"') + mirror(P(front, `url(#${id}c)`, 'stroke="#8d5a9a" stroke-width="2"')) + [520,575,630].map(y => E(268, y, 5, 5, '#fff3fa')).join('') + sleeve(`url(#${id}c)`, '#8d5a9a');
      break; }
    case 'polo': {
      o += trousers('#565b66', '#33363d') + shoes('#e8e8ec') + P(torso, `url(#${id}c)`, 'stroke="#2e7d70" stroke-width="2"') + collar('#eafaf6', '#2e7d70') + L('M300 366 v70', '#2e7d70', 3) + P('M340 420 h40 v26 h-40 Z', '#fff') + L('M346 433 h28', '#2e7d70', 3) + sleeve(`url(#${id}c)`, '#2e7d70');
      break; }
    case 'blazer': {
      o += trousers('#4a4e68', '#2c2f42') + shoes('#3a241d') + P(torso, `url(#${id}c)`, 'stroke="#1d2342" stroke-width="2"') + P('M272 338 L300 540 L328 338 Z', '#fdfbf8') + collar('#fff', '#cfcabf');
      o += P('M291 366 L309 366 L317 500 L300 524 L283 500 Z', c.tie) + P('M288 354 L312 354 L308 372 L292 372 Z', c.tie);
      o += L(`M272 338 L${lx + 56} 366 L274 430 L300 548`, '#e8d9a8', 4) + mirror(L(`M272 338 L${lx + 56} 366 L274 430 L300 548`, '#e8d9a8', 4)) + E(rx - 62, 450, 13, 13, '#e7c56b') + flower(rx - 62, 450, 8, '#fbd3dd', '#fff') + [590,640].map(y => E(300, y, 6, 6, '#e7c56b')).join('') + sleeve(`url(#${id}c)`, '#1d2342');
      break; }
  }
  return o;
}
const CLOTH = { suit: ['#3d4a74', '#252d4c'], jinbei: ['#2f4a78', '#1f3052'], cardigan: ['#6d6878', '#47424f'], leather: ['#35303d', '#121016'], kimono: ['#7a3f8e', '#3f1f55'], apron: ['#f2b5ab', '#d98f87'], blouse: ['#cda3d8', '#a070b4'], polo: ['#55b3a2', '#358a7b'], blazer: ['#3c477a', '#262d52'] };

/* ---------- 画像の立ち絵（依頼者提供の攻略対象6人） ----------
   assets/chars/<id>.webp は全員 1300x800、目の高さ y=265、顔の中心 x=650 にそろえてある。
   絵は描き変えず、表情の違いは顔の外に置く漫符で表す。
   表情の差分画像ができたら manifest に chars/<id>/<表情> を登録すれば使う。 */
const PHOTO = { masaomi: 1, genzo: 1, soichiro: 1, charlie: 1, hanako: 1, fumi: 1 };
const mark = (x, y, inner) => `<g transform="translate(${x} ${y})"><g class="emote">${inner}</g></g>`;
const txt = (t, fill, size) => `<text text-anchor="middle" font-size="${size}" font-weight="900" fill="${fill}" stroke="#fff" stroke-width="10" paint-order="stroke" font-family="sans-serif">${t}</text>`;
const EMOTE = {
  normal: '', gentle: mark(868, 120, txt('✿', '#f08bad', 70)),
  smile: mark(868, 130, txt('♪', '#f0628f', 96)),
  surprise: mark(445, 110, L('M0 0 l-34 -34 M26 -22 l-14 -46 M-20 30 l-48 -8', '#fff', 22) + L('M0 0 l-34 -34 M26 -22 l-14 -46 M-20 30 l-48 -8', '#f59a1c', 12)),
  confused: mark(862, 140, txt('？', '#4a86c8', 120)),
  angry: mark(852, 92, L('M-36 -12 q22 2 24 -24 M12 -36 q2 22 24 24 M36 12 q-22 -2 -24 24 M-12 36 q-2 -22 -24 -24', '#fff', 22) + L('M-36 -12 q22 2 24 -24 M12 -36 q2 22 24 24 M36 12 q-22 -2 -24 24 M-12 36 q-2 -22 -24 -24', '#e0364c', 12)),
  sad: mark(440, 70, L('M0 0 v86 M34 -10 v104 M68 0 v70', '#fff', 20) + L('M0 0 v86 M34 -10 v104 M68 0 v70', '#5c6fae', 10)),
  blush: mark(868, 140, txt('♥', '#f4587f', 88) + `<g transform="translate(46 -62) scale(.6)">${txt('♥', '#ff8fab', 88)}</g>`),
};
const READING = mark(650, 92, '<g transform="rotate(-6)">' + L('M-86 0 h62 v36 h-62Z M24 0 h62 v36 h-62Z M-24 14 q24 -18 48 0 M-86 8 l-28 -10 M86 8 l28 -10', '#fff', 16) + L('M-86 0 h62 v36 h-62Z M24 0 h62 v36 h-62Z M-24 14 q24 -18 48 0 M-86 8 l-28 -10 M86 8 l28 -10', '#a06a22', 8) + '</g>');
function photo(cid, ex, opt) {
  const id = 'p' + (++uid), own = ext[`chars/${cid}/${ex}`];
  const href = 'assets/' + (own || ext[`chars/${cid}/all`] || `chars/${cid}.webp`);
  const vb = opt.crop === 'face' ? `505 ${opt.tall ? 60 : 85} 290 ${opt.tall ? 350 : 320}` : opt.crop === 'full' ? '325 0 650 800' : '0 0 1300 800';
  const marks = opt.crop === 'face' || opt.noEmote ? '' : (opt.glassesUp ? READING : '') + (own ? '' : EMOTE[ex] || '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="${opt.par || 'xMidYMax meet'}">`
    + `<defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset=".86" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="1300" height="800"><rect width="1300" height="800" fill="url(#${id}g)"/></mask></defs>`
    + `<image href="${href}" width="1300" height="800" mask="url(#${id}m)"/>${marks}</svg>`;
}
/* 読み込みを先に済ませ、場面の切り替えで絵が遅れて出ないようにする */
function preload() { Object.keys(PHOTO).forEach(k => { const i = new Image(); i.src = `assets/chars/${k}.webp`; }); }

/* ---------- 全体 ---------- */
function svg(cid, ex = 'normal', opt = {}) {
  const c = C[cid]; if (!c) return '';
  if (PHOTO[cid]) return photo(cid, EXPR.includes(ex) ? ex : 'normal', opt);
  if (!EXPR.includes(ex)) ex = 'normal';
  const id = 'k' + (++uid);
  const [sk, sk2] = c.skin, cl = CLOTH[c.body];
  const defs = `<defs>${grad(id + 'iris', [[0, c.eye[0]], [.55, c.eye[0]], [1, c.eye[1]]])}${grad(id + 'hair', [[0, c.hair[2]], [.28, c.hair[0]], [.8, c.hair[0]], [1, c.hair[1]]])}${grad(id + 'skin', [[0, sk], [.75, sk], [1, sk2, .75]])}${grad(id + 'c', [[0, cl[0]], [.45, cl[0]], [1, cl[1]]], 0, 0, .7, 1)}</defs>`;
  const hr = hair(c, id);
  let head = '';
  const ears = E(236, 221, 11, 19, sk, `stroke="${sk2}" stroke-width="2"`) + E(364, 221, 11, 19, sk, `stroke="${sk2}" stroke-width="2"`) + L('M234 214 q5 6 1 14 M366 214 q-5 6 -1 14', sk2, 2);
  head += ears + (c.earring ? E(233, 243, 5, 7, 'none', 'stroke="#f0c95a" stroke-width="3"') : '') + (c.style === 'updo' || c.style === 'wave' ? E(235, 242, 4.5, 4.5, c.style === 'updo' ? '#ffffff' : '#ff9a8c') + E(365, 242, 4.5, 4.5, c.style === 'updo' ? '#ffffff' : '#ff9a8c') : '');
  head += P(FACE[c.jaw], `url(#${id}skin)`, `stroke="${sk2}" stroke-width="2"`);
  head += P('M240 176 C254 150 280 138 300 138 C324 138 350 154 360 178 C360 150 344 118 300 116 C258 118 240 146 240 176 Z', sk2, 'opacity=".42"');
  const bl = ex === 'blush' ? .72 : ex === 'smile' ? .34 : c.sex === 'f' || c.wr > 1 ? .24 : .1;
  head += E(257, 243, 19, 9, '#f4706f', `opacity="${bl}"`) + E(343, 243, 19, 9, '#f4706f', `opacity="${bl}"`);
  if (ex === 'blush') head += L('M248 247 l7 -9 M258 249 l7 -9 M336 249 l7 -9 M346 247 l7 -9', '#e2566c', 2);
  head += wrinkles(c, ex) + eyePair(c, ex, id) + brows(c, ex);
  head += L(c.wr > 1 ? 'M297 232 Q290 248 298 251 Q303 253 308 250' : 'M302 232 Q297 245 301 248 L306 247', sk2, c.wr > 1 ? 3 : 2.2);
  head += mouth(c, ex);
  if (c.mustache) head += P('M300 256 C290 252 276 256 272 264 C282 262 292 262 300 260 C308 262 318 262 328 264 C324 256 310 252 300 256 Z', c.hair[0], `stroke="${c.hair[1]}" stroke-width="1.4"`);
  if (c.goatee) head += P('M290 288 C296 285 304 285 310 288 C308 300 304 310 300 314 C296 310 292 300 290 288 Z', c.hair[0], `stroke="${c.hair[1]}" stroke-width="1.4"`) + L('M297 290 v14 M303 290 v12', c.hair[1], 1);
  if (ex === 'sad') head += P('M346 228 q7 10 0 14 q-7 -4 0 -14Z', '#aee0ff', 'opacity=".9"');
  head += hr.front;
  if (c.glasses) {
    const g = c.glasses === 'rect' ? '<rect x="248" y="197" width="45" height="31" rx="7"/><rect x="307" y="197" width="45" height="31" rx="7"/>' : '<ellipse cx="271" cy="213" rx="24" ry="19"/><ellipse cx="329" cy="213" rx="24" ry="19"/>';
    const fr = G(`<g fill="#bfe6ff" fill-opacity=".13" stroke="${c.glasses === 'rect' ? '#3b3440' : '#c29b45'}" stroke-width="2.8">${g}</g>` + L('M295 208 q5 -5 10 0 M248 209 L235 205 M352 209 L365 205', c.glasses === 'rect' ? '#3b3440' : '#c29b45', 2.6) + L('M256 206 l12 -5 M314 206 l12 -5', '#fff', 3, 'opacity=".7"'));
    head += opt.glassesUp ? G(fr, 'transform="translate(0 -86) rotate(-5 300 213)"') : fr;
  }
  if (c.shades) head += G('<g fill="#2a2240" stroke="#e8b84f" stroke-width="3"><path d="M254 122 q22 -12 40 0 q-4 22 -22 20 q-16 -2 -18 -20Z"/><path d="M306 122 q22 -12 40 0 q-4 22 -22 20 q-16 -2 -18 -20Z"/></g>' + L('M294 122 q6 -5 12 0 M262 124 l12 -4', '#e8b84f', 2.5));
  if (ex === 'angry') head += L('M356 128 l8 8 l8 -8 M356 150 l8 -8 l8 8', '#e0485a', 4);
  if (ex === 'surprise') head += L('M212 140 l-12 -12 M222 126 l-6 -16 M206 156 l-16 -4', '#ffb23e', 4);
  if (ex === 'confused') head += P('M382 158 q12 18 0 26 q-12 -8 0 -26Z', '#bfe8ff', 'stroke="#6fb4dd" stroke-width="2"');
  if (opt.teeth === false) head += '';
  const neck = P('M279 270 L277 340 C285 356 315 356 323 340 L321 270 Z', sk) + P('M279 286 C290 312 310 312 321 286 L321 300 C310 322 290 322 279 300 Z', sk2, 'opacity=".7"') + (c.wr ? L('M284 326 q16 6 32 0', sk2, 1.4, 'opacity=".7"') : '');
  const headScale = c.body === 'jinbei' || c.body === 'apron' ? 1.06 : 1;
  const tilt = ex === 'confused' ? 4 : ex === 'gentle' ? -2 : ex === 'sad' ? 2 : 0;
  const hx = `transform="rotate(${tilt} 300 300) translate(300 300) scale(${headScale}) translate(-300 -300)"`;
  const full = G(G(hr.back, hx) + neck + body(c, id) + G(head, hx), `transform="translate(300 1180) scale(${c.sex === 'f' ? .985 : 1} ${c.h}) translate(-300 -1180)"`);
  const bustY = 1180 - (1180 - 62) * c.h;
  const vb = opt.crop === 'waist' ? `85 ${bustY - 24} 430 880` : opt.crop === 'bust' ? `100 ${bustY - 4} 400 520` : opt.crop === 'face' ? `190 ${bustY + 28} 220 ${opt.tall ? 330 : 270}` : '60 20 480 1170';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="${opt.par || 'xMidYMax meet'}">${defs}${full}</svg>`;
}

/* 差し替え画像の探索（assets/chars/<id>/<expr>.webp|png） */
const ext = {};
function probe() {
  const want = [];
  if (location.protocol.startsWith('http')) {
    return fetch('assets/manifest.json').then(r => r.ok ? r.json() : {}).then(m => { Object.assign(ext, m); }).catch(() => {});
  }
  return Promise.resolve(want);
}
function html(cid, ex = 'normal', opt = {}) {
  const f = !PHOTO[cid] && (ext[`chars/${cid}/${ex}`] || ext[`chars/${cid}/all`]);
  if (f) return `<img src="assets/${f}" alt="" draggable="false">`;
  return svg(cid, ex, opt);
}
return { C, EXPR, PHOTO, preload, svg, html, probe, ext, flower, P, L, E, G, grad };
})();
