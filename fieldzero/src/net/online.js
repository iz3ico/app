// オンライン対戦。サーバーは持たず、端末どうしを直接つなぐ(WebRTC)。相手さがしは公開の中継を使う(Trystero/Nostr)。
// 決めごと:試合の時間・得点・旗は「進行役」の端末が決める。被弾は当てられた本人の端末が決める。
import { joinRoom, getRelaySockets } from 'trystero';
import * as THREE from 'three';
import { Remote } from './remote.js';
import { DEFAULT_LOOK, HAIR_COLORS, CLOTH_COLORS, SKINS, PATTERNS } from '../chars/human.js';
import { ITEMS, normalizeLoadout } from '../gear/catalog.js';

const APP = 'iz3ico-fieldzero-1';
export const MAX_PLAYERS = 8;
export const ONLINE_MODES = ['team', 'flag', 'round'];
const FIELD_IDS = ['woodland', 'industrial', 'town', 'openfield'];
const NAMES = ['SORA', 'REN', 'AOI', 'HARU', 'YUI', 'KAI', 'RIO', 'NAO', 'MIO', 'TOMA', 'SENA', 'ITSUKI', 'RIN', 'YAMATO'];
const FIRST_WAIT = 8, NEXT_WAIT = 20;

// 名前は自由入力させず、接続番号から作る
export const nameOf = id => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `${NAMES[h % NAMES.length]}-${String((h >>> 8) % 100).padStart(2, '0')}`; };

const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
const vec = (v, m) => Array.isArray(v) && v.length === 3 && v.every(x => num(x, -m, m));
// 相手から来た見た目は、知っている値だけを通す
function cleanLook(l) {
  const out = { ...DEFAULT_LOOK };
  if (!l || typeof l !== 'object') return out;
  const sizes = { skin: SKINS.length, hairColor: HAIR_COLORS.length, color: CLOTH_COLORS.length, pants: CLOTH_COLORS.length, vestColor: 3 };
  const words = { sex: ['m', 'f'], hair: ['short', 'full', 'bob', 'tail', 'none'], head: ['helmet', 'cap', 'none'], lens: ['smoke', 'clear', 'amber', 'mirror'], pattern: PATTERNS };
  for (const k of Object.keys(DEFAULT_LOOK)) {
    const v = l[k];
    if (k in sizes) { if (Number.isInteger(v) && v >= 0 && v < sizes[k]) out[k] = v; }
    else if (k in words) { if (words[k].includes(v)) out[k] = v; }
    else if (typeof v === 'boolean') out[k] = v;
  }
  return out;
}

export class Online {
  constructor({ word, relayUrls, profile, choice, onStart, onAbort, onNotice }) {
    Object.assign(this, { word, profile, choice, onStart, onAbort, onNotice });
    this.id = ''; this.name = ''; this.peers = new Map();
    this.hostId = ''; this.lastHost = performance.now(); this.game = null; this.lobby = { count: null, choice: choice() };
    this.match = null; this.startedGid = null; this.doneGid = null; this.away = document.hidden; this.lone = 0;
    this.sendT = 0; this.hostT = 0; this.last = performance.now(); this.error = ''; this.holdUntil = 0;
    const config = { appId: APP };
    if (word) config.password = word;
    if (relayUrls) config.relayConfig = { urls: relayUrls, redundancy: relayUrls.length };
    const room = this.room = joinRoom(config, word ? `friends:${word}` : 'open');
    // 自分の接続番号は、部屋の準備ができると分かる
    room.getSelf().then(me => { this.id = me.peerId; this.name = nameOf(me.peerId); if (this.peers.size === 0) this.hostId = me.peerId; }).catch(e => { console.error(e); this.error = '通信を始められませんでした。ページを開き直してください。'; });
    const act = name => room.makeAction(name);
    this.pf = act('pf'); this.st = act('st'); this.ev = act('ev'); this.mt = act('mt');
    room.onPeerJoin(({ peerId }) => {
      if (this.peers.size === 0) this.lastHost = performance.now();
      if (!this.peers.has(peerId)) this.peers.set(peerId, { id: peerId, name: nameOf(peerId), ready: false, seen: performance.now() });
      this.sendProfile(peerId);
    });
    room.onPeerLeave(({ peerId }) => { const p = this.peers.get(peerId); this.peers.delete(peerId); if (p?.ready) this.onNotice?.(`${p.name} が抜けた`); });
    room.onError?.(e => { if (e.code === 'peer-connect-failed') this.error = '相手と直接つながれませんでした。回線の種類が原因のことがあります。Wi-Fiに切り替えると直る場合があります。'; else if (e.code === 'decrypt-failed') this.error = '合言葉が合わない相手がいます。'; });
    this.pf.onMessage((d, { peerId }) => {
      const p = this.peers.get(peerId); if (!p || !d) return;
      Object.assign(p, { ready: true, look: cleanLook(d.look), loadout: normalizeLoadout(d.loadout), running: !!d.running, away: !!d.away, seen: performance.now() });
      p.remote && (p.remote.away = p.away);
    });
    this.st.onMessage((s, { peerId }) => this.gotState(peerId, s));
    this.ev.onMessage((d, { peerId }) => this.gotEvent(peerId, d));
    this.mt.onMessage((d, { peerId }) => this.gotHost(peerId, d));
    this.onVis = () => {
      this.away = document.hidden; this.sendProfile();
      // 画面を離れた端末は進行役を手放し、戻った直後は今の進行役の知らせを待つ
      if (this.peers.size) { this.hostId = ''; this.holdUntil = performance.now() + 2500; }
    };
    document.addEventListener('visibilitychange', this.onVis);
  }

  get isHost() { return this.hostId === this.id; }
  get relays() { const s = Object.values(getRelaySockets()); return { open: s.filter(x => x.readyState === 1).length, total: s.length }; }
  // 対戦に数える人(自分を含む)
  players() { return [...(this.away || !this.id ? [] : [this.id]), ...[...this.peers.values()].filter(p => p.ready && !p.away).map(p => p.id)].sort(); }
  get full() { return !!this.game && this.game.teams[this.id] === undefined && Object.keys(this.game.teams).length >= MAX_PLAYERS; }
  nameFor(id) { return id === this.id ? 'YOU' : this.peers.get(id)?.name || '???'; }

  sendProfile(target) {
    const data = { ...this.profile(), running: !!this.match, away: this.away };
    this.pf.send(data, target ? { target } : undefined).catch(() => {});
  }

  // ---------- 進行役を決める ----------
  elect(now) {
    if (this.peers.size === 0) { this.hostId = this.id; return; }
    if (this.away || now < this.holdUntil) return;
    if (this.hostId === this.id) return;
    const h = this.peers.get(this.hostId);
    // 抜けた・画面を離れたらすぐ交代。黙っているだけなら読み込み中かもしれないので長めに待つ
    if (h && !h.away && now - this.lastHost < 12000) return;
    const c = [{ id: this.id, running: !!this.match }, ...[...this.peers.values()].filter(p => p.ready && !p.away && p.id !== this.hostId)];
    c.sort((a, b) => (b.running - a.running) || (a.id < b.id ? -1 : 1));
    this.hostId = c[0].id; this.lastHost = now;
  }
  gotHost(peerId, d) {
    const p = this.peers.get(peerId); if (!p || !d || !this.id) return;
    if (this.isHost) {
      const mine = !!this.match, theirs = !!d.r;
      if (mine && !theirs) return;
      if (mine === theirs && this.id < peerId) return;
    }
    this.hostId = peerId; this.lastHost = performance.now();
    this.game = this.cleanGame(d.g);
    this.lobby = { count: num(d.n, 0, 60) ? d.n : null, choice: this.cleanChoice(d.c) };
    if (this.match && d.s && this.game && this.game.gid === this.startedGid) this.match.applyState(d.s);
  }
  cleanChoice(c) { return c && FIELD_IDS.includes(c.field) && ONLINE_MODES.includes(c.mode) && ['clear', 'overcast', 'rain'].includes(c.weather) ? { field: c.field, mode: c.mode, weather: c.weather } : this.lobby.choice; }
  cleanGame(g) {
    if (!g || typeof g.gid !== 'string' || !FIELD_IDS.includes(g.field) || !ONLINE_MODES.includes(g.mode) || !g.teams) return null;
    const teams = {};
    for (const [id, t] of Object.entries(g.teams).slice(0, MAX_PLAYERS)) if (t === 0 || t === 1) teams[id] = t;
    return { gid: g.gid, field: g.field, mode: g.mode, weather: ['clear', 'overcast', 'rain'].includes(g.weather) ? g.weather : 'clear', teams };
  }

  // ---------- 進行役の仕事 ----------
  begin() {
    const c = this.cleanChoice(this.choice()), teams = {};
    this.error = ''; this.players().slice(0, MAX_PLAYERS).forEach((id, i) => teams[id] = i % 2);
    this.game = { gid: Math.random().toString(36).slice(2, 10), ...c, weather: c.field === 'industrial' ? 'clear' : c.weather, teams };
    this.lobby.count = null; this.lone = 0;
  }
  host(dt) {
    const ids = this.players();
    if (!this.game) {
      this.lobby.choice = this.cleanChoice(this.choice());
      if (ids.length < 2) { this.lobby.count = null; return; }
      this.lobby.count = (this.lobby.count ?? FIRST_WAIT) - dt;
      if (this.lobby.count <= 0) this.begin();
      return;
    }
    const teams = this.game.teams;
    for (const id of Object.keys(teams)) if (!ids.includes(id) && !this.peers.has(id) && id !== this.id) delete teams[id];
    for (const id of ids) {
      if (teams[id] !== undefined || Object.keys(teams).length >= MAX_PLAYERS) continue;
      const n = [0, 1].map(t => Object.values(teams).filter(x => x === t).length);
      teams[id] = n[0] <= n[1] ? 0 : 1;
    }
    // 相手チームがいなくなったら、待合室に戻して組み直す
    const here = [0, 1].map(t => ids.filter(id => teams[id] === t).length);
    this.lone = here[0] && here[1] ? 0 : this.lone + dt;
    if (this.lone > 15) { this.doneGid = this.game.gid; this.game = null; this.lobby.count = null; this.lone = 0; }
  }

  // ---------- 毎フレーム ----------
  tick(busy) {
    const now = performance.now(), dt = Math.min(0.5, (now - this.last) / 1000); this.last = now;
    if (!this.id) return;
    this.elect(now);
    if (this.isHost) {
      this.lastHost = now;
      this.host(dt);
      if ((this.hostT -= dt) <= 0 && this.peers.size) {
        this.hostT = 0.2;
        const s = this.match && this.game && this.startedGid === this.game.gid ? this.match.snapshot() : null;
        this.mt.send({ g: this.game, n: this.lobby.count, c: this.lobby.choice, r: !!this.match, s }).catch(() => {});
      }
    }
    const g = this.game;
    if (this.match && this.match.phase !== 'end' && (!g || g.gid !== this.startedGid)) { this.detach(); this.onAbort?.(); return; }
    if (!busy && g && g.gid !== this.startedGid && g.gid !== this.doneGid && g.teams[this.id] !== undefined) { this.startedGid = g.gid; this.onStart?.(g); return; }
    if (!this.match) return;
    this.syncPlayers();
    if ((this.sendT -= dt) <= 0 && this.peers.size) {
      this.sendT = 1 / 15;
      const m = this.match, p = m.player, r = v => Math.round(v * 100) / 100;
      this.st.send([r(p.pos.x), r(p.pos.y), r(p.pos.z), r(p.yaw), r(p.pitch), p.crouch ? 1 : 0, m.myState === 'active' ? 0 : m.myState === 'hit' ? 1 : 2, m.immune > 0 ? 1 : 0, m.gear.id]).catch(() => {});
    }
  }

  // ---------- 試合とのつなぎ ----------
  get myTeam() { return this.game?.teams[this.id] ?? 0; }
  // 同じチームの中で何番目か(出現位置に使う)
  slot(id) { const g = this.game; if (!g) return 0; return Object.keys(g.teams).filter(k => g.teams[k] === g.teams[id]).sort().indexOf(id); }
  attach(match) { this.match = match; this.error = ''; this.syncPlayers(); this.sendProfile(); }
  detach() {
    for (const p of this.peers.values()) p.remote = null;
    this.match = null; this.sendProfile();
  }
  ended() {
    this.doneGid = this.startedGid;
    this.detach();
    if (this.isHost) { this.game = null; this.lobby.count = NEXT_WAIT; }
  }
  syncPlayers() {
    const m = this.match, g = this.game; if (!g || g.gid !== this.startedGid) return;
    for (let i = m.bots.length - 1; i >= 0; i--) {
      const r = m.bots[i];
      if (!this.peers.has(r.id) || g.teams[r.id] !== r.team) { m.removeRemote(r); const p = this.peers.get(r.id); if (p) p.remote = null; }
    }
    const now = performance.now();
    for (const p of this.peers.values()) {
      if (p.remote) { p.remote.away = p.away || now - p.seen > 8000; continue; }
      if (!p.ready || g.teams[p.id] === undefined) continue;
      p.remote = new Remote(m.group, p, g.teams[p.id]); p.remote.away = p.away; p.seen = now;
      m.addRemote(p.remote, this.slot(p.id));
    }
  }

  // ---------- 受け取り ----------
  gotState(peerId, s) {
    const p = this.peers.get(peerId); if (!p) return;
    p.seen = performance.now();
    if (!p.remote || !Array.isArray(s) || !vec(s.slice(0, 3), 300) || !num(s[3], -1e4, 1e4) || !num(s[4], -2, 2) || !ITEMS[s[8]]) return;
    p.remote.push(s);
  }
  send(ev) { if (this.peers.size && this.game) this.ev.send({ ...ev, g: this.startedGid }).catch(() => {}); }
  sendFire(from, dirs, def) { const r = v => Math.round(v * 1000) / 1000; this.send({ k: 'fire', o: from.toArray().map(r), d: dirs.map(v => v.toArray().map(r)), s: def.speed, dr: def.drop, l: def.life, a: def.sound }); }
  sendCan(pos, v, color) { this.send({ k: 'can', o: pos.toArray(), v: v.toArray(), c: color }); }
  sendTag(to, head) { if (this.peers.has(to)) this.ev.send({ k: 'tag', g: this.startedGid, head: !!head }, { target: to }).catch(() => {}); }
  sendHit(by, head) { this.send({ k: 'hit', by, head: !!head }); }
  gotEvent(peerId, d) {
    const m = this.match, p = this.peers.get(peerId), r = p?.remote;
    if (!m || !r || !d || d.g !== this.startedGid || this.away) return;
    if (d.k === 'fire') {
      if (!vec(d.o, 300) || !Array.isArray(d.d) || d.d.length > 16 || !d.d.every(v => vec(v, 2)) || !num(d.s, 1, 400) || !num(d.dr, 0, 30) || !num(d.l, 0, 5)) return;
      m.remoteFire(r, new THREE.Vector3(...d.o), d.d.map(v => new THREE.Vector3(...v)), { speed: d.s, drop: d.dr, life: d.l }, typeof d.a === 'string' ? d.a : 'rifle');
    } else if (d.k === 'can') {
      if (vec(d.o, 300) && vec(d.v, 40) && num(d.c, 0, 0xffffff)) m.gear.remoteCan(new THREE.Vector3(...d.o), new THREE.Vector3(...d.v), d.c);
    } else if (d.k === 'tag') m.taggedBy(r, !!d.head);
    else if (d.k === 'hit') {
      const by = d.by === this.id ? m.me : this.peers.get(d.by)?.remote;
      if (by && by.team !== r.team) m.remoteHit(r, by, !!d.head);
    }
  }

  leave() {
    document.removeEventListener('visibilitychange', this.onVis);
    this.match = null;
    this.room.leave().catch(() => {});
  }
}
