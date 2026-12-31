import * as THREE from 'three';
import { U } from './glsl.js';
import { buildVenue, buildFloor, buildLed } from './venue.js';
import { buildCrowd } from './crowd.js';
import { makeLamps, buildFixtures, buildBeams, buildGlare, Show } from './lights.js';
import { Post, mirror, shadow } from './post.js';
import { Sound } from './audio.js';
import { clamp, lerp } from './geo.js';
import { Walk } from './walk.js';
import { buildFansa, KIND, SPEED, aimed } from './fansa.js';

const DEV = location.hash.includes('dev'), BPM = 88, $ = s => document.querySelector(s);
const COLORS = [['赤', '#ff1c38'], ['ピンク', '#ff4db4'], ['水色', '#45cfff'], ['青', '#1c56ff'], ['紫', '#9638ff'], ['黄色', '#ffd01c'], ['オレンジ', '#ff7414'], ['緑', '#1cdc6e'], ['白', '#f5f7ff']];
const store = { get(k) { try { return localStorage.getItem('idolstage.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('idolstage.' + k, v); } catch { /* 保存できない環境 */ } } };
const FONT = 'Italiana', canvas = $('#view');
document.body.insertAdjacentHTML('beforeend', `
<div id="title"><div class="logo"><svg viewBox="-60 -44 120 84" aria-hidden="true"><path d="M-38 26-46-10-22 8 0-30 22 8 46-10 38 26ZM-36 34H36"/><circle cx="-46" cy="-16" r="4"/><circle cx="0" cy="-37" r="4.5"/><circle cx="46" cy="-16" r="4"/></svg><h1>IDOL STAGE</h1><p>YOUR COLOR, YOUR STAGE.</p></div>
<div class="ask"><h2>あなたの担当カラーは？</h2><div class="pal" role="radiogroup" aria-label="担当カラー"></div><div class="nm" aria-live="polite"></div><button class="enter">この色でステージへ</button></div></div>
<div id="hud"><button id="snd" aria-label="音"></button><button id="back">色を選び直す</button></div><div id="fansa" role="group" aria-label="ファンサ"><button data-k="0"><svg viewBox="0 0 32 32"><path d="M6 14q3.500-4 7 0M19 14.500h7M9 21q7 6 14 0"/><path d="M26 5l1 2.600 2.600 1-2.600 1-1 2.600-1-2.600-2.600-1 2.600-1z" class="f"/></svg><b>ウインク</b></button><button data-k="1"><svg viewBox="0 0 32 32"><path d="M11 18V8.500a1.700 1.700 0 013.400 0V15 6.300a1.700 1.700 0 013.400 0V15 7.500a1.700 1.700 0 013.400 0V16 10.500a1.700 1.700 0 013.300 0V19c0 5-3 8-7.200 8-3.500 0-5.400-1.500-7-4.200L7 18.300c-.900-1.900 1.500-3.200 2.700-1.600z"/><path d="M4 11q0-4 3-6M29.500 7q-.500-2-2-3.500"/></svg><b>手を振る</b></button><button data-k="2"><svg viewBox="0 0 32 32"><path class="f" d="M16 26C8 20 5 16.500 5 12.300 5 9 7.500 6.800 10.300 6.800c2.400 0 4.500 1.300 5.700 3.500 1.200-2.200 3.300-3.500 5.700-3.500 2.800 0 5.300 2.200 5.300 5.500C27 16.500 24 20 16 26z"/></svg><b>投げキス</b></button></div><div id="lid"></div><div id="stick"><i></i></div><div id="hint"></div><div id="veil"></div>`);

function fail(t) { document.body.innerHTML = `<div class="msg">${t}</div>`; }
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: DEV }); } catch (e) { fail('このブラウザでは3D表示(WebGL2)が使えません。別のブラウザで開いてください。'); throw e; }
renderer.autoClear = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0, 1); renderer.info.autoReset = false;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('描画が途切れました。<br><button onclick="location.reload()">もう一度ひらく</button>'); });
const phone = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900, force = /q=(low|high)/.exec(location.hash)?.[1], lite = force ? force === 'low' : phone;
const Q = lite ? { pitch: .60, r3d: 9.5, rHi: 3.9, arm: -34, seg: 9, steps: 7, half: 2, samples: 2, cap: 1.5, mir: .33, ao: false } : { pitch: .50, r3d: 16, rHi: 5.4, arm: -52, seg: 11, steps: 12, half: 2, samples: 4, cap: 2, mir: .5, ao: true };

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .1, 420); let post, refl, beams, glare, fix, show, venue, crowd, dirty = true, scale = 1;
const sound = new Sound();
function dust() { const n = lite ? 260 : 700, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - .5) * 26; p[i * 3 + 1] = Math.random() * 9 - .5; p[i * 3 + 2] = -1.5 - Math.random() * 22; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `uniform float uT,uPx,uLit;out float a;void main(){vec3 p=position;float s=fract(p.x*7.13+p.z*3.7);p+=vec3(sin(uT*.11+s*40.),sin(uT*.07+s*70.)*.6,cos(uT*.09+s*55.))*.7;vec4 v=viewMatrix*vec4(p,1.);float d=-v.z;gl_PointSize=clamp(.012/(uPx*d),1.,4.);a=uLit*(.25+.75*pow(.5+.5*sin(uT*(.4+s)+s*90.),4.))*smoothstep(1.,3.,d)*min(1.,.012/(uPx*d))*.42;gl_Position=projectionMatrix*v;}`, fragmentShader: `precision highp float;uniform vec3 uMain,uWhite;in float a;out vec4 o;void main(){float r=length(gl_PointCoord-.5);o=vec4(mix(uMain,uWhite,.5),a*smoothstep(.5,.1,r));}` });
  const x = new THREE.Points(g, m); x.frustumCulled = false; x.userData.noReflect = true; x.renderOrder = 8; return x; }

// 担当カラー → 会場ぜんぶの色。明るさの感じ方をそろえ、影の側は藍へ寄せる
const cur = { hex: store.get('color') || '#ff4db4', to: null, from: null, k: 1 };
function derive(hex) { const c = new THREE.Color(hex), v = [c.r, c.g, c.b], m = Math.max(...v, .02), h = v.map(x => x / m), lum = .2126 * h[0] + .7152 * h[1] + .0722 * h[2], g = clamp((.34 / lum) ** .40, .74, 1.7) * lerp(.55, 1, Math.min(1, m * 1.4));
  const sat = 1 - Math.min(...h), M = h.map(x => x * g), ind = [.085, .075, .30], D = ind.map((x, i) => lerp(x, h[i] * .30, .17 + .20 * (1 - sat)));
  return { m: M.map(x => x * .95), p: M, d: D }; }
function setColor(hex, now) { cur.hex = hex; store.set('color', hex); const t = derive(hex); cur.to = t; if (now || !cur.from) { cur.from = t; cur.k = 1; apply(1); } else { const g = v => v.value.toArray(); cur.from = { m: g(U.uMain), p: g(U.uPen), d: g(U.uDeep) }; cur.k = 0; }
  document.documentElement.style.setProperty('--c', hex); const n = COLORS.find(c => c[1] === hex); $('.nm').textContent = n ? n[0] : hex.toUpperCase();
  document.querySelectorAll('.pal [data-c]').forEach(b => b.setAttribute('aria-checked', b.dataset.c === hex)); const cu = $('.cust'); cu.setAttribute('aria-checked', !n); if (!n) cu.style.setProperty('--s', hex); }
function apply(k) { const a = cur.from, b = cur.to, f = (u, x, y) => u.value.set(...x.map((v, i) => lerp(v, y[i], k))); f(U.uMain, a.m, b.m); f(U.uPen, a.p, b.p); f(U.uDeep, a.d, b.d); }
const pal = $('.pal'); pal.innerHTML = COLORS.map(([n, c]) => `<button role="radio" data-c="${c}" style="--s:${c}" aria-label="${n}" title="${n}"></button>`).join('') + '<label class="cust" role="radio" title="自由な色"><input type="color" aria-label="自由な色"><i>＋</i></label>';
pal.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) setColor(b.dataset.c); });
const ci = $('.cust input'); ci.value = /^#[0-9a-f]{6}$/i.test(cur.hex) ? cur.hex : '#ff4db4'; ci.addEventListener('input', () => setColor(ci.value)); ci.addEventListener('click', () => setColor(ci.value));
if (!/^#[0-9a-f]{6}$/i.test(cur.hex)) cur.hex = '#ff4db4'; setColor(cur.hex, true);

function resize() { const pr = Math.min(devicePixelRatio || 1, Q.cap) * scale, k = Math.min(1, Math.sqrt((lite ? 1.5e6 : 3.7e6) / (innerWidth * innerHeight * pr * pr))), w = Math.max(2, Math.round(innerWidth * pr * k)), h = Math.max(2, Math.round(innerHeight * pr * k));
  renderer.setSize(w, h, false); post.setSize(w, h, Q.samples, Q.half); refl.setSize(w, h); const a = camera.aspect = innerWidth / innerHeight; camera.fov = a >= 1.5 ? 56 : a >= 1 ? 62 : lerp(76, 64, clamp((a - .45) / .55, 0, 1)); camera.updateProjectionMatrix(); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / h; }
addEventListener('resize', () => { dirty = true; });

// 視点: 左下の指かキーで歩き、ほかのドラッグで見回す。歩き出すまでは、放すと客席の正面へ戻る
const look = { y: 0, p: 0, ty: 0, tp: 0, idle: 9, id: null, x: 0, yy: 0 }; let playing = false, dev = null; const me = new Walk(canvas, $('#stick')); let seen = 0, base = .07;
canvas.addEventListener('pointerdown', e => { if (!playing) return; if (me.begin(e)) { canvas.setPointerCapture?.(e.pointerId); return; } if (look.id !== null) return; look.id = e.pointerId; look.x = e.clientX; look.yy = e.clientY; canvas.setPointerCapture?.(e.pointerId); wake(); });
canvas.addEventListener('pointermove', e => { if (me.move(e)) return; if (playing) wake(); if (look.id !== e.pointerId) return; const k = (e.pointerType === 'mouse' ? .0032 : .0048) * (camera.fov / 58); look.ty += (e.clientX - look.x) * k; look.tp = clamp(look.tp + (e.clientY - look.yy) * k, -.8, .95); look.x = e.clientX; look.yy = e.clientY; look.idle = 0; });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { me.end(e); if (look.id === e.pointerId) look.id = null; });
let hudT = 0; const wake = () => { hudT = 4; document.body.classList.add('wake'); };
function view(dt) { look.idle += look.id === null ? dt : 0; if (look.idle > 4 && me.dist < .3) { const k = 1 - Math.exp(-dt * .7); look.ty = Math.atan2(Math.sin(look.ty), Math.cos(look.ty)); look.y = Math.atan2(Math.sin(look.y - look.ty), Math.cos(look.y - look.ty)) + look.ty; look.ty -= look.ty * k; look.tp -= look.tp * k; }
  const e = 1 - Math.exp(-dt * 9); look.y += (look.ty - look.y) * e; look.p += (look.tp - look.p) * e; me.on = playing && show.t > 9; me.update(dt, look.y); const t = U.uT.value, fl = me.y, sp = Math.hypot(me.vx, me.vz), bob = Math.sin(me.dist * 4.3) * .016 * Math.min(1, sp / 1.6);
  // 花道や舞台の縁では、ファンの顔が見えるように少し見下ろす
  const b0 = camera.aspect < 1 ? .055 : .075, bt = lerp(b0, -.17, clamp(Math.max(-fl / .9, (-me.z - 4.6) / 1.8), 0, 1)); base += (bt - base) * (1 - Math.exp(-dt * 1.8)); U.uMe.value.set(me.x, fl, me.z, playing ? clamp((show.t - 9) / 3, 0, 1) : 0);
  const br = Math.sin(t * 1.35) * .004;
  camera.position.set(me.x + Math.sin(t * .31) * .018, fl + 1.58 + br + bob, me.z + Math.sin(t * .23) * .012); camera.rotation.set(base + look.p + Math.sin(t * .27) * .0018, look.y + Math.sin(t * .19) * .0026, Math.sin(t * .17) * .0010 + (fansa.last && t - fansa.last.t < 1.1 ? (tilt === 1 ? .022 * Math.sin(Math.min(1, (t - fansa.last.t) / .5) * Math.PI) : tilt === 2 ? .009 * Math.sin((t - fansa.last.t) * 11) * (1.1 - t + fansa.last.t) : 0) : 0), 'YXZ');
  if (dev) { camera.position.set(...dev.p); camera.up.set(0, 1, 0); camera.lookAt(...dev.l); } camera.updateMatrixWorld(); crowd.update(camera.position.x, camera.position.z, look.y, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect)); fans(dt); answer(dt); hint(); }
// 近づいたファンが叫ぶ。同時に鳴りすぎないよう、少しずつずらす
let scan = 0, gate = 0, heat = 0; const cry = new WeakMap();
function fans(dt) { gate -= dt; if (U.uMe.value.w < .5) { heat = sound.heat = 0; return; } if ((scan -= dt) > 0) return; scan = .07; const T = U.uT.value; let n = 0; const L = crowd.around, c = Math.cos(look.y), s = Math.sin(look.y), o = Math.random() * L.length | 0;
  for (let i = 0; i < L.length; i++) { const f = L[(i + o) % L.length], dx = f[0] - me.x, dz = f[2] - me.z, d = Math.hypot(dx, dz), r0 = 3.4 + 1.8 * f[3]; if (d > r0 - .5) { if (d > r0 + .4) { const q = cry.get(f); if (q) q.near = false; } continue; } n++;
    let q = cry.get(f); if (!q) cry.set(f, q = { t: -99, near: false }); if (gate > 0 || T < q.t) continue; const first = !q.near; if (!first && Math.random() > .05) continue; q.near = true; q.t = T + 3.5 + Math.random() * 6; gate = first ? .05 + Math.random() * .16 : .25 + Math.random() * .5; seen++; sound.scream((dx * c - dz * s) / Math.max(d, .5), d, f); }
  heat += (Math.min(1, n / 14) - heat) * .12; sound.heat = heat; }
// ファンサ: 見ている方向へ投げ、届いた席の人だけが少しずつずれて叫ぶ
let cd = 0, fsN = 0, tilt = 0, fsa; const later = [], dirv = new THREE.Vector3();
function fansa(k) { const T = U.uT.value; if (!playing || show.t < 9 || T < cd) return; cd = T + .85; const K = KIND[k]; camera.getWorldDirection(dirv); const pit = Math.asin(dirv.y), c = fsa.cast(k, camera.position, look.y, pit, pit - (k === 1 ? .02 : .05)); tilt = k === 0 ? 1 : k === 1 ? 2 : 0; c.t = T; fansa.last = c;
  const L = crowd.all.filter(s => aimed(c, s)); c.hit = L.length; const nr = L.filter(s => Math.hypot(s[0] - c.x, s[2] - c.z) < 24), P = nr.length > 3 ? nr : L; for (let i = 0; i < Math.min(K.v, P.length); i++) { const s = P[Math.random() * P.length | 0], dx = s[0] - c.x, dz = s[2] - c.z, d = Math.hypot(dx, dz); later.push({ t: T + .22 + d / SPEED + s[5] * .45 + Math.random() * (k === 1 ? 1.1 : .6), s, d, dx, dz }); }
  if (L.length) sound.swell(0, .3, Math.min(.95, .30 + L.length / 1400 + (k === 1 ? .25 : 0)), K.dur * .75);
  const b = $(`#fansa [data-k="${k}"]`); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); if (k === 0) { const l = $('#lid'); l.classList.remove('go'); void l.offsetWidth; l.classList.add('go'); } }
function answer(dt) { const T = U.uT.value, c = Math.cos(look.y), s = Math.sin(look.y); for (let i = later.length - 1; i >= 0; i--) { const e = later[i]; if (T < e.t) continue; later.splice(i, 1); fsN++; const q = cry.get(e.s); if (q) q.t = Math.max(q.t, T + 3); sound.scream((e.dx * c - e.dz * s) / e.d, e.d, e.s, 1.5); } fsa.update(); }
$('#fansa').addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'); if (b) { e.preventDefault(); fansa(+b.dataset.k); } }); $('#fansa').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b && e.detail === 0) fansa(+b.dataset.k); });
addEventListener('keydown', e => { const k = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (k >= 0 && !e.repeat && !e.metaKey && !e.ctrlKey) fansa(k); });
let hs = 0; function hint() { const h = $('#hint'), w = playing && show.t > 13.5 && me.dist < 1.5 ? 1 : 0; if (w === hs) return; hs = w; if (w) h.textContent = me.touch ? '左下を指でなぞると歩けます。ボタンでファンサすると、向いている方のファンが叫びます' : 'W A S D か矢印キーで歩く。ドラッグで見回す。1・2・3 でファンサすると、向いている方のファンが叫ぶ'; h.classList.toggle('on', !!w); document.body.classList.toggle('walk', playing && show.t > 9); }

function step(dt, draw = true) {
  U.uT.value += dt; U.uBeat.value = U.uT.value * BPM / 60; if (cur.k < 1) { cur.k = Math.min(1, cur.k + dt * 2.2); apply(cur.k * cur.k * (3 - 2 * cur.k)); }
  if (hudT > 0 && (hudT -= dt) <= 0) document.body.classList.remove('wake');
  view(dt); show.update(dt); sound.mix(show, U); if (!draw) return;
  if (dirty) { dirty = false; resize(); } renderer.info.reset(); fix.update(); beams.update(); glare.update(camera.position); if (!lite || !((step.n || 0) & 1)) refl.render(renderer, scene, camera, beams); post.render(scene, camera, beams, 1.0, 1); step.n = (step.n || 0) + 1; }

let last = 0, slow = 0, fast = 0, manual = false;
function loop(now) { requestAnimationFrame(loop); if (manual) return; const raw = (now - last) / 1000, dt = clamp(raw, 0, .05); last = now;
  if (raw < .25 && !document.hidden) { slow = raw > 1 / 42 ? slow + raw : Math.max(0, slow - raw * 2); fast = raw < 1 / 56 ? fast + raw : 0; if (slow > 1.6 && scale > .5) { scale = Math.max(.5, scale - .12); slow = 0; dirty = true; } if (fast > 12 && scale < 1) { scale = Math.min(1, scale + .06); fast = 0; dirty = true; } }
  step(dt); }

const veil = $('#veil');
$('.enter').onclick = () => { if (playing) return; playing = true; sound.start(BPM, () => U.uBeat.value); sndLabel(); document.body.classList.add('play'); veil.classList.add('on'); setTimeout(() => { me.reset(); show.start(); look.ty = look.tp = 0; look.idle = 9; veil.classList.remove('on'); wake(); }, 1100); };
$('#back').onclick = () => { playing = false; me.reset(); later.length = 0; fsa.clear(); hs = 0; $('#hint').classList.remove('on'); document.body.classList.remove('play', 'wake', 'walk'); show.t = -1; look.ty = look.tp = 0; look.idle = 9; };
const sndLabel = () => { $('#snd').textContent = sound.on ? '音 あり' : '音 なし'; }; $('#snd').onclick = () => { sound.toggle(); sndLabel(); wake(); };
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());

(async () => {
  try { await Promise.race([document.fonts.load('40px Italiana', 'IDOL'), new Promise(r => setTimeout(r, 1500))]); } catch { /* 文字は代わりの書体で出る */ }
  await new Promise(r => setTimeout(r, 30));
  const L = makeLamps(Q); refl = mirror(Q.mir); post = new Post(renderer, Q.ao); venue = buildVenue(); scene.add(venue.group); const sh = shadow(renderer, [venue.props]);
  scene.add(buildFloor(refl, sh), buildLed(FONT), dust()); crowd = buildCrowd(renderer, Q); scene.add(crowd.group);
  fix = buildFixtures(L); scene.add(fix.group); beams = buildBeams(L, Q.steps); glare = buildGlare(L); scene.add(glare.mesh); fsa = buildFansa(lite); scene.add(fsa.group); show = new Show(L);
  for (let i = 0; i < 40; i++) step(.1, false); step(.016); document.body.classList.add('ready');
  if (DEV) window.__dev = { me, fansa, get fsN() { return fsN; }, sim(dt) { step(dt, false); }, at(x, z, y = 0, p = 0) { me.x = x; me.z = z; me.dist = 9; look.y = look.ty = y; look.p = look.tp = p; for (let i = 0; i < 30; i++) step(.1, false); step(1 / 60); }, get seen() { return seen; }, get heat() { return heat; }, U, show, look, sound, setColor, scene, crowd, renderer, post, stop() { manual = true; }, run() { manual = false; }, cam(p, l) { dev = p ? { p, l } : null; }, res(s) { scale = s; dirty = true; }, async jump(t) { manual = true; if (show.t < 0) { playing = true; document.body.classList.add('play'); show.start(); } while (show.t < t) step(1 / 20, false); step(1 / 60); }, prog(i) { show.pi = i; show.pt = 0; for (let k = 0; k < 160; k++) { show.pt = 0; step(1 / 20, false); } step(1 / 60); }, step(n = 1, dt = 1 / 30) { for (let i = 0; i < n; i++) step(dt, i === n - 1); }, info: () => ({ total: crowd.total, near: crowd.near, close: crowd.close, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, n: step.n, t: show.t, w: post.w, h: post.h }) };
  last = performance.now(); requestAnimationFrame(loop);
})().catch(e => { console.error(e); fail('読み込みに失敗しました。ページを開き直してください。'); });
