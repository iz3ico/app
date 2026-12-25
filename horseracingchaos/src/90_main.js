/* ===== GameManager：画面の流れとレースの進行 ===== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HORSES, SURFACES, DISTANCES, Store, horseById } from './10_data.js';
import { trackPoint, sectionName } from './20_track.js';
import { RaceSim, rollForm, oddsSteps, rng } from './25_sim.js';
import { ChaosProps } from './42_props.js';
import { HorseManager, initHorseMaterials } from './30_horse.js';
import { World, PODIUM, PADDOCK } from './40_world.js';
import { AudioManager } from './50_audio.js';
import { Commentator } from './55_commentary.js';
import { CameraManager } from './60_camera.js';
import { UIManager } from './70_ui.js';
import { BettingManager, BET_TYPES } from './80_betting.js';
import { Keys, JockeyController, PaddockWalk, SpectatorController } from './85_modes.js';

const V3 = THREE.Vector3;
const PRIZE = [300, 180, 120];
const MOBILE = matchMedia('(pointer:coarse)').matches;
const DEV = location.hash.includes('dev');

class GameManager {
  async boot() {
    Store.load();
    const canvas = document.querySelector('#gl');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, .3, 1500);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.env = pm.fromScene(new RoomEnvironment(), .04).texture;
    initHorseMaterials(this.env);
    this.ui = new UIManager((a, b, el) => this.act(a, b, el));
    this.audio = new AudioManager(Store.data.set);
    this.commentator = new Commentator((t, urgent) => { this.ui.subtitle(t); this.audio.say(t, urgent); this.lines.push(t); });
    this.lines = [];
    this.betting = new BettingManager();
    this.keys = new Keys(); this.keys.bind(this.ui.hud);
    this.jockey = new JockeyController(this.keys);
    this.spectator = new SpectatorController();
    this.paddockWalk = new PaddockWalk(this.keys, canvas);
    this.paddockWalk.onTap = (x, y) => { const h = this.paddockWalk.pick(x, y, this.camera); this.ui.card(this, h && h.entry); if (h) { h.view.quirk = 2.6; this.audio.sfx('snort'); } };
    this.cam = new CameraManager(this.camera);
    this.sel = { mode: 'jockey', surface: 'grass', distance: 'short' };
    this.stake = 50; this.betType = 'win'; this.picks = []; this.myNo = 0; this.viewId = 'king'; this.viewAnim = 'idle';
    this.entries = []; this.state = 'loading'; this.time = 0;

    const bar = document.querySelector('#loadbar'), tick = () => new Promise(r => setTimeout(r, 0));
    this.world = new World(this.scene); this.props = new ChaosProps(this.scene, this.world); this.world.setSurface('grass');
    HorseManager.opts = { cell: MOBILE ? .052 : .044 };
    for (let i = 0; i < HORSES.length; i++) { bar.style.width = (i + 1) / HORSES.length * 100 + '%'; await tick(); HorseManager.get(HORSES[i].id); }
    this.buildStudio(); this.buildPost();
    this.resize(); addEventListener('resize', () => this.resize());
    this.makeThumbs();
    this.bindInput(canvas);
    document.querySelector('#loading').remove();
    this.toMenu();
    this.last = performance.now(); this.fpsT = 0; this.fpsN = 0;
    if (!DEV) this.renderer.setAnimationLoop(() => this.frame());
    window.__game = this;
  }

  buildStudio() {
    const s = this.studio = new THREE.Scene();
    s.background = new THREE.Color(0xbfe0f2);
    s.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.7));
    const sun = new THREE.DirectionalLight(0xfff2dd, 1.8); sun.position.set(4, 8, 5); sun.castShadow = true;
    const c = sun.shadow.camera; c.left = c.bottom = -4; c.right = c.top = 4; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .04; s.add(sun);
    const floor = this.studioFloor = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9fcf6a })); floor.receiveShadow = true; s.add(floor);
    this.viewYaw = .7; this.viewPitch = .2;
  }

  makeThumbs() {
    const r = this.renderer, cam = new THREE.PerspectiveCamera(30, 1.2, .1, 50), W = 144, H = 120, pr = r.getPixelRatio();
    const out = document.createElement('canvas'); out.width = 216; out.height = 180; const x = out.getContext('2d');
    this.studioFloor.visible = false;
    for (const h of HORSES) {
      const v = HorseManager.get(h.id); v.dress(0); this.studio.add(v.root); v.root.position.set(0, 0, 0); v.root.rotation.y = .75; v.update(.016, { state: 'idle' });
      const hh = v.height; cam.position.set(0, hh * .66, hh * 1.5 + 2.1); cam.lookAt(0, hh * .5, 0);
      r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.setScissorTest(true); r.render(this.studio, cam);
      x.drawImage(r.domElement, 0, r.domElement.height - H * pr, W * pr, H * pr, 0, 0, out.width, out.height);
      this.ui.thumbs[h.id] = out.toDataURL('image/jpeg', .85);
      this.studio.remove(v.root);
    }
    this.studioFloor.visible = true;
    r.setScissorTest(false); r.setViewport(0, 0, innerWidth, innerHeight);
  }

  buildPost() {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const c = this.composer = new EffectComposer(this.renderer, rt);
    c.addPass(new RenderPass(this.scene, this.camera));
    this.blur = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, amount: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float amount; varying vec2 vUv;
        void main(){ vec2 d = vUv - vec2(.5, .48); float k = smoothstep(.18, .7, length(d)) * amount; vec3 c = vec3(0.);
          for (int i = 0; i < 7; i++) c += texture2D(tDiffuse, vUv - d * k * float(i) / 7.).rgb;
          gl_FragColor = vec4(c / 7., 1.); }`,
    });
    c.addPass(this.blur); c.addPass(new OutputPass());
    this.quality = 1;
  }

  resize() {
    const q = Store.data.set.quality, max = q === 'low' ? 1 : MOBILE ? 1.6 : 2;
    const pr = Math.min(devicePixelRatio || 1, max) * (q === 'auto' ? this.quality || 1 : 1);
    this.renderer.setPixelRatio(pr); this.renderer.setSize(innerWidth, innerHeight);
    this.composer.setPixelRatio(pr); this.composer.setSize(innerWidth, innerHeight);
    const shadows = q !== 'low' && !(q === 'auto' && this.quality < .7);
    if (this.world) this.world.sun.castShadow = shadows;
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }

  bindInput(canvas) {
    const unlock = () => this.audio.unlock();
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
    let drag = null;
    canvas.addEventListener('pointerdown', e => { if (this.state === 'collection') drag = { x: e.clientX, y: e.clientY }; });
    addEventListener('pointerup', () => drag = null);
    addEventListener('pointermove', e => { if (!drag) return; this.viewYaw -= (e.clientX - drag.x) * .008; this.viewPitch = Math.max(-.05, Math.min(.9, this.viewPitch + (e.clientY - drag.y) * .005)); drag = { x: e.clientX, y: e.clientY }; });
    addEventListener('keydown', e => {
      if (e.code === 'Escape' && (this.state === 'race' || this.state === 'countdown')) this.act(this.paused ? 'resume' : 'pause');
      if (e.code === 'KeyE' && !e.repeat) this.unleash();
      if (this.state === 'race' && this.sel.mode === 'spectator' && /^Digit[1-6]$/.test(e.code)) this.spectator.cam = ['auto', 'grandstand', 'trackside', 'follow', 'top', 'finish'][+e.code[5] - 1];
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.audio.hush(); this.keys.clear(); if (this.state === 'race' && !this.paused) this.act('pause'); this.audio.ctx?.suspend(); } else this.audio.ctx?.resume(); });
  }

  /* ---------- 出走の準備 ---------- */
  newEntries() {
    const r = rng(this.seed = (Math.random() * 1e9) | 0);
    const list = HORSES.slice(0, 12);
    /* 13頭以上に増やした場合は、ここから12頭を抽選する */
    if (HORSES.length > 12) list.splice(0, 12, ...HORSES.map(h => [r(), h]).sort((a, b) => a[0] - b[0]).slice(0, 12).map(x => x[1]));
    for (let i = list.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [list[i], list[j]] = [list[j], list[i]]; }
    const myId = this.entries[this.myNo - 1]?.h.id;
    this.entries = list.map((h, i) => ({ h, no: i + 1, form: rollForm(h, r), player: false }));
    this.myNo = myId ? this.entries.find(e => e.h.id === myId).no : 0;
    this.picks = [];
    this.startOdds();
  }
  /* 予想倍率は何度も模擬レースをして出すので、少しずつ計算する */
  startOdds() {
    this.betting.open(null);
    this.oddsJob = oddsSteps(this.entries, this.sel.surface, this.sel.distance, 160, Store.data.set.chaos == 2);
    this.oddsProgress = 0;
  }
  oddsWork(ms = 12) {
    if (!this.oddsJob) return;
    const t0 = performance.now(); let r;
    do { r = this.oddsJob.next(); if (!r.done) this.oddsProgress = r.value; } while (!r.done && performance.now() - t0 < ms);
    if (r.done) {
      this.oddsJob = null;
      const { pw, pp } = r.value;
      /* 近走の良い馬は少し人気が上がる */
      const k = this.entries.map(e => { const l = Store.data.horses[e.h.id]?.log.slice(0, 5); return l && l.length ? 1 + (6.5 - l.reduce((a, b) => a + b, 0) / l.length) / 30 : 1; });
      const w = pw.map((v, i) => v * k[i]), sum = w.reduce((a, b) => a + b, 0);
      this.betting.open({ pw: w.map(v => v / sum), pp: pp.map((v, i) => Math.min(.97, v * k[i])) });
      if (this.state === 'entry' || this.state === 'predict') this.ui.entry(this, this.state);
    } else if ((this.state === 'entry' || this.state === 'predict') && (this.oddsShown || 0) < performance.now() - 400) { this.oddsShown = performance.now(); const el = document.querySelector('.calc'); if (el) el.textContent = `予想倍率を計算中… ${Math.round(this.oddsProgress * 100)}%`; }
  }

  /* ---------- 画面の切り替え ---------- */
  leaveScene() {
    this.ui.hideHud(); this.ui.modal(''); this.paused = false; this.paddockWalk.close(); this.keys.clear(); this.audio.hush();
    this.props.clear(); this.camera.clearViewOffset(); this.camera.rotation.order = 'XYZ';
    for (const h of HORSES) { const v = HorseManager.get(h.id); v.root.removeFromParent(); v.quirk = 0; v.riderUp = 0; v.root.rotation.set(0, 0, 0); v.root.scale.setScalar(1); }
    this.world.gate.visible = false;
  }
  toMenu() {
    this.leaveScene(); this.state = 'menu';
    this.world.setSurface('grass');
    this.startDemo();
    this.cam.set('menu'); this.cam.snap = true;
    this.ui.menu(); this.audio.music('menu');
  }
  startDemo() {
    this.sim = new RaceSim({ entries: HORSES.slice(0, 12).map(h => ({ h })), surface: 'grass', distance: 'long', seed: Math.random() * 1e9 | 0, eventRate: 0 });
    this.views = this.sim.horses.map(e => { const v = HorseManager.get(e.id); v.dress(e.no); this.scene.add(v.root); return v; });
    for (let i = 0; i < 240; i++) this.sim.step(1 / 30);
  }

  act(a, arg, el) {
    if (a === 'hover') return this.audio.sfx('hover');
    this.audio.unlock();
    if (a !== 'set' && a !== 'skip') this.audio.sfx(a === 'addBet' ? 'coin' : 'click');
    if (a !== 'reset') this.confirmReset = false;
    switch (a) {
      case 'menu': this.entries = []; this.myNo = 0; this.toMenu(); break;
      case 'start': if (arg) this.sel.mode = arg; this.state = 'setup'; this.ui.setup(this.sel); break;
      case 'setup': this.backToDemo(); this.state = 'setup'; this.ui.setup(this.sel); break;
      case 'mode': this.sel.mode = arg; this.ui.setup(this.sel); break;
      case 'surface': this.sel.surface = arg; this.ui.setup(this.sel); break;
      case 'distance': this.sel.distance = arg; this.ui.setup(this.sel); break;
      case 'toEntry': {
        const fresh = this.state === 'setup';
        if (fresh) this.newEntries();
        this.showEntry('entry'); break;
      }
      case 'ride': this.myNo = +arg; this.ui.entry(this, this.state); break;
      case 'pick': {
        const n = BET_TYPES[this.betType].n, i = this.picks.indexOf(+arg);
        if (i >= 0) this.picks.splice(i, 1); else { if (this.picks.length >= n) this.picks.shift(); this.picks.push(+arg); }
        this.ui.entry(this, this.state); break;
      }
      case 'betType': this.betType = arg; this.picks = this.picks.slice(0, BET_TYPES[arg].n); this.ui.entry(this, this.state); break;
      case 'stake': this.stake = +arg; this.ui.entry(this, this.state); break;
      case 'addBet': { const err = this.betting.add(this.betType, this.picks, this.stake, Store.data.points); if (err) this.ui.toast(err); else this.picks = []; this.ui.entry(this, this.state); break; }
      case 'delBet': this.betting.remove(+arg); this.ui.entry(this, this.state); break;
      case 'paddock': this.toPaddock(); break;
      case 'paddockBack': this.showEntry('entry'); break;
      case 'toPredict': if (this.sel.mode === 'jockey') { if (this.myNo && this.betting.table) this.toGate(); else this.showEntry('entry'); } else this.showEntry('predict'); break;
      case 'toGate': if (this.betting.table && (this.sel.mode !== 'jockey' || this.myNo)) this.toGate(); break;
      case 'cardClose': this.ui.card(this, null); break;
      case 'quirk': { const h = this.paddockWalk.horses.find(h => h.entry.no === +arg); if (h) { h.view.quirk = 2.6; this.audio.sfx('neigh'); } break; }
      case 'cam': this.spectator.cam = arg; this.ui.hudT = 0; break;
      case 'wild': this.unleash(); break;
      case 'mine': this.spectator.mine = +arg; this.spectator.cam = 'mine'; this.ui.hudT = 0; break;
      case 'myView': Store.data.set.myView = arg === 'true'; Store.save(); this.ui.entry(this, this.state); break;
      case 'follow': if (this.sel.mode === 'spectator') { this.spectator.follow = +arg; this.spectator.cam = 'follow'; this.ui.hudT = 0; } break;
      case 'pause':
        if (this.state !== 'race' && this.state !== 'countdown') break;
        this.paused = true; this.keys.clear(); this.audio.hush();
        this.ui.modal(`<h3>一時停止</h3><button class="go" data-act="resume">レースに戻る</button><button data-act="restart">最初からやり直す</button><button data-act="menu">メニューへ（このレースは無効）</button>`); break;
      case 'resume': this.paused = false; this.ui.modal(''); break;
      case 'restart': this.ui.modal(''); this.paused = false; this.toGate(); break;
      case 'skip': this.skipToEnd(); break;
      case 'next': this.newEntries(); this.showEntry('entry'); break;
      case 'collection': this.toCollection(); break;
      case 'view': this.viewId = arg; this.showViewed(); break;
      case 'anim': this.viewAnim = arg; this.ui.collection(this); break;
      case 'viewQuirk': HorseManager.get(this.viewId).quirk = 2.6; this.audio.sfx('neigh'); break;
      case 'history': this.state = 'history'; this.ui.history(); break;
      case 'settings': this.state = 'settings'; this.ui.settings(this); break;
      case 'set': Store.data.set[arg] = +el.value; this.audio.apply(); Store.save(); break;
      case 'seg': {
        const [k, v] = arg.split(':');
        Store.data.set[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
        Store.save(); if (k === 'quality') { this.quality = 1; this.resize(); } if (k === 'speak') this.audio.hush();
        this.ui.settings(this); break;
      }
      case 'reset': if (this.confirmReset) { Store.reset(); this.confirmReset = false; this.ui.toast('最初の状態に戻しました'); } else this.confirmReset = true; this.ui.settings(this); break;
    }
  }

  backToDemo() { if (this.state !== 'menu') { this.leaveScene(); this.world.setSurface('grass'); this.startDemo(); this.cam.set('menu'); this.cam.snap = true; this.audio.music('menu'); } }

  showEntry(phase) {
    if (this.state === 'paddock' || this.state === 'results') { this.leaveScene(); this.world.setSurface(this.sel.surface); this.startDemo(); this.cam.set('menu'); this.cam.snap = true; this.audio.music('paddock'); }
    this.state = phase; this.audio.music('paddock');
    this.ui.entry(this, phase);
  }

  toPaddock() {
    this.leaveScene(); this.state = 'paddock';
    this.world.setSurface(this.sel.surface);
    const list = this.entries.map(e => { const v = HorseManager.get(e.h.id); v.dress(e.no, false); this.scene.add(v.root); return { view: v, entry: e }; });
    this.paddockWalk.open(list);
    this.ui.paddock(this); this.audio.music('paddock');
  }

  toGate() {
    this.leaveScene(); this.state = 'countdown';
    const jockey = this.sel.mode === 'jockey';
    if (!jockey) this.myNo = 0;
    const entries = this.entries.map(e => ({ h: e.h, form: e.form, player: jockey && e.no === this.myNo }));
    this.world.setSurface(this.sel.surface);
    this.sim = new RaceSim({ entries, surface: this.sel.surface, distance: this.sel.distance, seed: Math.random() * 1e9 | 0, eventRate: Store.data.set.chaos ? 1 : 0, wild: Store.data.set.chaos == 2 });
    this.wildCool = 2.5; this.props.clear();
    this.views = this.sim.horses.map(e => { const v = HorseManager.get(e.id); v.dress(e.no); this.scene.add(v.root); return v; });
    this.world.gate.visible = true; this.world.layoutGate(this.sim.course, this.sim.startS);
    this.betting.close();
    this.spectator.follow = this.betting.bets[0]?.picks[0] || this.picks[0] || 1;
    this.spectator.mine = this.betting.bets[0]?.picks[0] || 0;
    this.spectator.cam = !jockey && this.spectator.mine && Store.data.set.myView ? 'mine' : 'auto';
    this.count = 4.6; this.countShown = ''; this.acc = 0; this.finT = 0; this.phaseName = 'start'; this.slow = 0; this.photoShown = false;
    this.commentator.reset(); this.lines.length = 0;
    this.ui.raceHud(this); this.cam.set(jockey ? 'chase' : 'fixed'); this.cam.snap = true;
    this.placeHorses(0);
    this.world.drawScreen({ title: this.sim.name, sub: 'まもなく発走', lines: this.sim.horses.map(e => ({ no: e.no, name: e.h.name })) });
    this.audio.music(null); this.audio.sfx('fanfare');
    this.ui.subtitle(`${this.sim.name}、まもなく発走です。`);
  }

  unleash() {
    if (this.state !== 'race' || this.paused || this.wildCool > 0) return;
    if (this.sim.unleash()) this.wildCool = 6;
  }

  skipToEnd() {
    if (this.state !== 'race' || !this.sim.firstTime) return;
    let guard = 0;
    for (const e of this.sim.horses) if (e.player && !e.done) e.player = false, e.wasPlayer = true;
    while (!this.sim.over && guard++ < 4000) { this.sim.step(1 / 30); this.sim.events.length = 0; }
    for (const e of this.sim.horses) if (e.wasPlayer) e.player = true;
    this.finishRace();
  }

  finishRace() {
    if (this.state !== 'race') return;
    const sim = this.sim, order = sim.order.map(e => ({ id: e.id, no: e.no, time: e.time, player: e.player }));
    const me = order.findIndex(r => r.player), jockey = this.sel.mode === 'jockey';
    const bet = this.betting.settle(order.map(r => r.no));
    const gain = jockey ? (PRIZE[me] ?? 30) : bet.gain;
    Store.data.points += gain;
    let refill = 0;
    if (Store.data.points < 100) { refill = 500 - Store.data.points; Store.data.points = 500; }
    const isRecord = Store.record({ surface: this.sel.surface, distance: this.sel.distance, name: sim.name, mode: this.sel.mode, order, player: me >= 0 ? { id: order[me].id, rank: me + 1 } : null, gain });
    this.res = { order, mode: this.sel.mode, playerRank: me + 1, bet, gain, isRecord, refill };
    this.betting.bets = [];
    this.toResults();
  }

  toResults() {
    this.leaveScene(); this.state = 'results';
    const R = this.res, P = PODIUM, spots = [[0, 2.7, 0], [-3.6, 2.0, 0], [3.6, 1.6, 0]];
    this.views = R.order.slice(0, 3).map((r, i) => { const v = HorseManager.get(r.id); v.dress(r.no, false); this.scene.add(v.root); v.root.position.set(P.x + spots[i][0], spots[i][1], P.z + spots[i][2]); v.root.rotation.y = [0, .3, -.3][i]; v.root.scale.setScalar(i ? 1.4 : 1.7); return v; });
    /* 最下位の子は台の脇でしょんぼり */
    const last = R.order[R.order.length - 1], lv = HorseManager.get(last.id);
    lv.dress(last.no, false); this.scene.add(lv.root); lv.root.position.set(P.x - 7.4, .5, P.z + 2.6); lv.root.rotation.y = .7; this.views.push(lv);
    this.ui.results(this);
    this.cam.set('fixed'); this.cam.snap = true;
    const mine = R.mode === 'jockey' ? R.playerRank <= 3 : R.bet.rows.length ? R.bet.rows.some(b => b.hit) : true;
    this.audio.music(mine ? 'win' : 'lose'); this.audio.sfx('trophy'); this.audio.sfx('cheer');
    this.world.cheer = 3; this.confettiT = 4;
    this.commentator.hold = 0; this.commentator.line('result', { a: horseById(R.order[0].id).name }, 3);
  }

  toCollection() {
    this.leaveScene(); this.state = 'collection';
    this.audio.music('paddock');
    this.showViewed();
  }
  showViewed() {
    for (const h of HORSES) HorseManager.get(h.id).root.removeFromParent();
    const v = HorseManager.get(this.viewId); v.dress(0); v.root.position.set(0, 0, 0); v.root.rotation.set(0, 0, 0); v.quirk = 0; this.studio.add(v.root);
    this.ui.collection(this);
  }

  /* ---------- 毎フレーム ---------- */
  placeHorses(dt) {
    const sim = this.sim, tp = {}, surf = sim.surface.key, cam = this.camera.position;
    for (let i = 0; i < sim.horses.length; i++) {
      const e = sim.horses[i], v = this.views[i];
      trackPoint(sim.course.R, sim.startS + e.p, e.d, tp);
      const dd = dt > 0 ? (e.d - (e.pd ?? e.d)) / dt : 0; e.pd = e.d;
      e.side = (e.side || 0) + (dd - (e.side || 0)) * Math.min(1, dt * 8);
      v.root.position.set(tp.x, e.y, tp.z); v.root.scale.setScalar(e.size); v.riderUp = e.riderUp;
      const sp = Math.max(e.v, 6);
      v.root.rotation.set(0, Math.atan2(tp.fx * sp - tp.fz * e.side, tp.fz * sp + tp.fx * e.side) + e.spin, e.roll);
      const pre = this.state === 'countdown';
      let state = pre ? 'gate' : 'run';
      if (e.done && e.v < 7) state = e.rank === 1 ? 'win' : e.rank >= 10 ? 'lose' : 'run';
      v.update(dt, { speed: pre ? 0 : state === 'win' || state === 'lose' ? 0 : e.v, state, weird: e.weird > 0 || e.slip > 0 || (e.y > .8 && e.fx !== 'rocket'), spurt: e.boosting === 'spurt' || e.boostT > 0, crouch: e.input.crouch, turn: -tp.curve * e.v / 19 * .09 });
      /* 蹴り上げ */
      if (dt > 0 && e.fx === 'rocket') for (let n = 0; n < 2; n++) this.world.puff(tp.x - tp.fx * 1.1, e.y + .5, tp.z - tp.fz * 1.1, Math.random() < .5 ? 0xff7a1a : 0xffd23f, { vx: -tp.fx * 9, vz: -tp.fz * 9, size: .55, grav: -1, up: .6, life: .35 });
      if (dt > 0 && e.y < .3 && e.v > 6 && Math.abs(tp.x - cam.x) + Math.abs(tp.z - cam.z) < 70) {
        const rate = (surf === 'dirt' ? 16 : surf === 'snow' ? 14 : 5) * (e.boostT > 0 || e.boosting === 'spurt' ? 2 : 1);
        if (Math.random() < rate * dt) this.world.puff(tp.x - tp.fx * .6, .15, tp.z - tp.fz * .6, surf === 'dirt' ? 0xc9a070 : surf === 'snow' ? 0xffffff : 0x8fbf52, { vx: -tp.fx * 2, vz: -tp.fz * 2, size: surf === 'grass' || surf === 'night' ? .4 : .55, up: surf === 'grass' || surf === 'night' ? 3 : 2, grav: surf === 'snow' ? 4 : 7 });
        if (e.boostT > 0 && Math.random() < 20 * dt) this.world.puff(tp.x - tp.fx, .9, tp.z - tp.fz, 0xffd23f, { vx: -tp.fx * 6, vz: -tp.fz * 6, size: .7, grav: 1, up: 1.5 });
      }
    }
  }

  raceUpdate(dt) {
    const sim = this.sim, me = sim.horses.find(e => e.player);
    if (this.state === 'countdown') {
      this.count -= dt;
      const c = this.count > 3.2 ? '' : this.count > 2.2 ? '3' : this.count > 1.2 ? '2' : this.count > .2 ? '1' : 'GO!';
      if (c !== this.countShown) { this.countShown = c; this.ui.count(c); if (c && c !== 'GO!') this.audio.sfx('count'); }
      if (this.count <= .2) { this.state = 'race'; this.world.openGate(); this.audio.sfx('gate'); this.audio.music('race'); this.world.cheer = 1.2; this.commentator.line('start', { r: sim.name }, 3); this.goT = .9; }
    } else {
      if (this.goT > 0 && (this.goT -= dt) <= 0) this.ui.count('');
      this.wildCool = Math.max(0, this.wildCool - dt);
      const wb = document.querySelector('#wildBtn'); if (wb) { wb.classList.toggle('wait', this.wildCool > 0 || !!sim.firstTime); wb.querySelector('i').style.height = this.wildCool / 6 * 100 + '%'; }
      if (me) this.jockey.apply(me);
      /* 写真判定になりそうなら、少しだけゆっくり見せる */
      const a = sim.order[0], b = sim.order[1];
      if (!sim.firstTime && !this.photoShown && sim.D - a.p < 9 && a.p - b.p < .7) { this.photoShown = true; if (Store.data.set.chaos) { this.slow = 1.3; this.ui.banner('photo', `${a.h.name} × ${b.h.name}`); this.audio.sfx('event'); } }
      if (this.slow > 0) this.slow -= dt;
      this.acc += Math.min(dt, .1) * (this.slow > 0 ? .4 : 1);
      while (this.acc >= 1 / 60) { sim.step(1 / 60); this.acc -= 1 / 60; }
    }
    const events = sim.events.splice(0);
    for (const ev of events) {
      if (ev.type === 'boing' || ev.type === 'slip') { this.audio.sfx(ev.type); continue; }
      if (ev.type === 'winner') { this.audio.sfx('goal'); this.world.cheer = 3; this.audio.sfx('cheer'); }
      else if (ev.type !== 'lead' && ev.type !== 'over' && ev.type !== 'photo') {
        const all = ev.type === 'melon' || ev.type === 'tornado' || ev.type === 'moon' || ev.type === 'carrot' || ev.type === 'banana';
        this.ui.banner(ev.type, all ? '全員ちゅうい！' : ev.horse.h.name); this.audio.sfx(ev.wild ? ev.type : 'event');
        if (ev.wild) this.world.cheer = 2;
        if (ev.type === 'roar' || ev.type === 'comeback') { this.world.cheer = 2; this.audio.sfx('cheer'); }
        if (ev.type === 'chaos') this.audio.sfx('neigh');
      }
    }
    const lead = sim.order[0], rem = sim.D - lead.p;
    if (this.state === 'race') {
      this.commentator.update(dt, sim, events, sectionName(sim.course.R, sim.startS + lead.p));
      if (this.phaseName === 'start' && rem < Math.max(110, sim.D * .2)) { this.phaseName = 'final'; this.audio.music('final'); }
      /* ゴール後：自分がゴールして少し経つか、全頭がそろったら結果へ */
      if (sim.firstTime) {
        const waitDone = sim.over || (me && me.done && sim.t - me.time > 6 && sim.t - sim.firstTime > 4);
        if (waitDone && (this.finT += dt) > 2.6) { if (!sim.over) this.skipToEnd(); else this.finishRace(); return; }
      }
    }
    this.placeHorses(this.slow > 0 ? dt * .4 : dt);
    this.props.update(sim, this.views, dt);
    /* 大型画面は順位を映す */
    if ((this.screenT = (this.screenT || 0) - dt) <= 0) {
      this.screenT = .5;
      this.world.drawScreen({ title: sim.name, sub: sim.firstTime ? 'FINISH' : `残り ${Math.ceil(Math.max(0, rem))}m`, lines: sim.order.slice(0, 6).map(e => ({ no: e.no, name: e.h.name })) });
    }
    const focus = me || this.spectator.followEntry(sim), fv = this.views[focus.no - 1];
    let shake = Store.data.set.shake;
    if (this.sel.mode === 'jockey') {
      this.cam.set(me.done && sim.t - me.time > 1.4 ? 'finish' : 'chase');
    } else if (this.state === 'countdown') {
      /* 発走前はゲート正面の斜めから */
      const tp = trackPoint(sim.course.R, sim.startS, sim.course.W / 2);
      this.camPos ||= new V3(); this.camTgt ||= new V3();
      this.camPos.set(tp.x + tp.fx * 17 - tp.fz * 7, 6, tp.z + tp.fz * 17 + tp.fx * 7); this.camTgt.set(tp.x, 1.2, tp.z);
      this.cam.set('fixed');
    } else this.cam.set(this.spectator.pick(sim));
    this.cam.update(dt, { sim, focus: this.sel.mode === 'jockey' || this.spectator.cam !== 'auto' ? focus : sim.order[0], height: fv.height, pos: this.camPos, target: this.camTgt, fov: this.camera.aspect < 1 ? 72 : 46 }, shake);
    this.ui.updateHud(this, dt);
    const near = this.camera.position.distanceTo(fv.root.position) < 40;
    let avg = 0; for (const e of sim.horses) avg += e.v / sim.horses.length;
    if (this.state === 'race') { this.audio.hooves(dt, near ? focus.v : 0, sim.surface.key, lead.done ? 0 : avg); if (near) this.hoofSpeed = focus.v; }
    this.audio.crowd(this.state === 'countdown' ? .25 : sim.firstTime ? .8 : rem < 120 ? .7 : .3 + this.world.cheer * .2, dt);
    this.blurAmt = shake && this.sel.mode === 'jockey' && this.state === 'race' && !me.done ? Math.max(0, me.v - 14) * .006 + (me.boosting === 'spurt' ? .035 : 0) : 0;
  }

  update(dt) {
    this.time += dt; this.ui.tick(dt); this.oddsWork(this.state === 'menu' ? 4 : 14);
    this.blurAmt = 0;
    const st = this.state;
    if (st === 'race' || st === 'countdown') {
      if (this.paused) return;
      this.raceUpdate(dt);
      if (this.state === 'results') return;
    } else if (st === 'paddock') {
      this.paddockWalk.update(dt); this.paddockWalk.camera(this.camera);
      if (this.camera.fov !== 62) { this.camera.fov = 62; this.camera.updateProjectionMatrix(); }
      this.camera.updateMatrixWorld(); this.placeTags(); this.audio.crowd(.15, dt);
    } else if (st === 'collection') {
      const v = HorseManager.get(this.viewId), a = this.viewAnim;
      v.update(dt, { speed: { walk: 1.5, trot: 5, run: 15 }[a] || 0, state: a === 'win' || a === 'lose' ? a : a === 'idle' ? 'idle' : 'run' });
      const d = v.height * 1.6 + 2.6, c = this.camera, portrait = c.aspect < 1;
      const dist = portrait ? d * 1.25 : d;
      c.position.set(Math.sin(this.viewYaw) * Math.cos(this.viewPitch) * dist, v.height * .5 + Math.sin(this.viewPitch) * dist, Math.cos(this.viewYaw) * Math.cos(this.viewPitch) * dist);
      c.lookAt(0, v.height * .5, 0);
      if (c.fov !== 36) c.fov = 36;
      c.setViewOffset(innerWidth, innerHeight, portrait ? 0 : innerWidth * .08, portrait ? innerHeight * .2 : 0, innerWidth, innerHeight);
      this.audio.crowd(0, dt);
    } else if (st === 'results') {
      this.views.forEach((v, i) => v.update(dt, { state: i === 0 ? 'win' : i === 3 ? 'lose' : 'idle' }));
      const c = this.camera, portrait = c.aspect < 1, P = PODIUM;
      this.camPos ||= new V3(); this.camTgt ||= new V3();
      this.camPos.set(P.x + Math.sin(this.time * .25) * 2.5, 5.6, P.z + (portrait ? 27 : 17)); this.camTgt.set(P.x - (portrait ? 0 : .5), portrait ? 3.4 : 4.1, P.z);
      this.cam.update(dt, { sim: this.sim, pos: this.camPos, target: this.camTgt, fov: portrait ? 50 : 42 });
      c.setViewOffset(innerWidth, innerHeight, portrait ? 0 : innerWidth * .2, portrait ? innerHeight * .17 : 0, innerWidth, innerHeight);
      if (this.confettiT > 0) { this.confettiT -= dt; for (let i = 0; i < 4; i++) this.world.puff(P.x + (Math.random() - .5) * 9, 8, P.z + (Math.random() - .5) * 3, [0xff5f8f, 0xffd23f, 0x35d0c0, 0x8b5cf6, 0xffffff][Math.random() * 5 | 0], { size: .6, grav: 2.2, life: 2.6, up: .4, spread: 2 }); }
      this.audio.crowd(.45, dt);
    } else {
      /* メニューの背景では12頭が走り続ける */
      this.sim.step(Math.min(dt, .05)); this.sim.events.length = 0;
      if (this.sim.over || this.sim.order[0].p > this.sim.D - 40) this.startDemo();
      this.placeHorses(dt);
      this.cam.update(dt, { sim: this.sim }, false);
      this.audio.crowd(st === 'menu' ? .12 : .06, dt);
    }
    const focus = st === 'paddock' ? this.camera.position : st === 'results' ? PODIUM : this.views && this.views[0] ? this.focusPos() : this.camera.position;
    this.world.update(dt, this.camera, focus);
  }
  focusPos() {
    if (this.state === 'race' || this.state === 'countdown') { const me = this.sim.horses.find(e => e.player) || this.spectator.followEntry(this.sim); return this.views[me.no - 1].root.position; }
    return this.views[this.sim.order[0].no - 1]?.root.position || this.camera.position;
  }

  placeTags() {
    const box = document.querySelector('#tags'); if (!box) return;
    const p = this._tv || (this._tv = new V3());
    for (const h of this.paddockWalk.horses) {
      const el = box.children[h.entry.no - 1];
      p.copy(h.view.root.position); p.y += h.view.height + .25;
      const d = p.distanceTo(this.camera.position);
      p.project(this.camera);
      const on = p.z < 1 && d < 30 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
      el.style.display = on ? '' : 'none';
      if (on) el.style.transform = `translate(-50%,-100%) translate(${(p.x + 1) / 2 * innerWidth}px,${(1 - p.y) / 2 * innerHeight}px)`;
    }
  }

  draw() {
    const r = this.renderer;
    if (this.state === 'collection') r.render(this.studio, this.camera);
    else if (this.blurAmt > .004 && Store.data.set.quality !== 'low' && this.quality > .75) { this.blur.uniforms.amount.value = Math.min(.09, this.blurAmt); this.composer.render(); }
    else r.render(this.scene, this.camera);
  }

  frame() {
    const now = performance.now(), dt = Math.min(.1, (now - this.last) / 1000); this.last = now;
    this.update(dt); this.draw();
    /* 重い端末では解像度を下げる */
    this.fpsT += dt; this.fpsN++;
    if (this.fpsT > 3) {
      const fps = this.fpsN / this.fpsT; this.fpsT = this.fpsN = 0;
      if (Store.data.set.quality === 'auto' && fps < 33 && this.quality > .55 && !document.hidden) { this.quality -= .15; this.resize(); }
    }
  }

  /* 検証用（#dev のときは描画ループを回さず手で進める） */
  tick(sec, draw = true, step = 1 / 30) { for (let t = 0; t < sec - 1e-9; t += step) this.update(step); if (draw) this.draw(); return this.state; }
}

const game = new GameManager();
game.boot().catch(e => { console.error(e); const l = document.querySelector('#loading p'); if (l) l.textContent = 'この端末では3D表示を始められませんでした：' + e.message; });
