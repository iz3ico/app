import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const BASE = 'a/';
const texCache = new Map(), glbCache = new Map(), audioCache = new Map();
const gltf = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
let anisotropy = 4;
export const setAnisotropy = a => { anisotropy = a; };
export const loadStats = { done: 0, total: 0, failed: [] , onProgress: null };

function track(p, name) {
  loadStats.total++;
  loadStats.onProgress?.();
  return p.then(v => { loadStats.done++; loadStats.onProgress?.(); return v; },
    e => { loadStats.done++; loadStats.failed.push(name); loadStats.onProgress?.(); throw e; });
}

async function retry(fn, n = 2) { try { return await fn(); } catch (e) { if (n <= 0) throw e; await new Promise(r => setTimeout(r, 600)); return retry(fn, n - 1); } }

export function texture(file, { srgb = false, repeat = true } = {}) {
  const key = file + (srgb ? ':s' : '') + (repeat ? ':r' : '');
  if (!texCache.has(key)) {
    const p = track(retry(() => texLoader.loadAsync(BASE + 'tex/' + file)), file).then(t => {
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = anisotropy;
      t.userData.keep = true;
      return t;
    });
    p.catch(() => texCache.delete(key));
    texCache.set(key, p);
  }
  return texCache.get(key);
}

// 色・法線・ORM(AO/粗さ/金属)をまとめて読む。scale は「1枚がカバーするメートル」
export async function pbr(name, { noO = false } = {}) {
  const [map, normalMap, orm] = await Promise.all([
    texture(name + '_c.jpg', { srgb: true }), texture(name + '_n.jpg'),
    noO ? null : texture(name + '_o.jpg')]);
  return { map, normalMap, orm };
}

export function std(set, opts = {}) {
  const { color = 0xffffff, rough = 1, metal = 0, ns = 1, noMap = false, ao = 1, ...rest } = opts;
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...rest });
  if (set) {
    if (!noMap) m.map = set.map;
    m.normalMap = set.normalMap; m.normalScale.set(ns, ns);
    if (set.orm) { m.roughnessMap = set.orm; m.aoMap = set.orm; m.aoMapIntensity = ao; if (metal > 0) m.metalnessMap = set.orm; }
  }
  return m;
}

export function model(name) {
  if (!glbCache.has(name)) {
    const p = track(retry(() => gltf.loadAsync(BASE + 'models/' + name + '.glb')), name).then(g => {
      g.scene.traverse(o => {
        if (!o.isMesh) return;
        o.geometry.userData.keep = true; o.material.userData.keep = true;
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (o.material[k]) { o.material[k].userData.keep = true; o.material[k].anisotropy = anisotropy; }
      });
      g.scene.updateMatrixWorld(true);
      return g.scene;
    });
    p.catch(() => glbCache.delete(name));
    glbCache.set(name, p);
  }
  return glbCache.get(name);
}

export function human(sex) {
  const key = 'human_' + sex;
  if (!glbCache.has(key)) {
    const p = track(retry(() => gltf.loadAsync(BASE + 'chars/' + key + '.glb')), key).then(g => {
      g.scene.traverse(o => { if (o.isMesh) o.geometry.userData.keep = true; });
      return g.scene;
    });
    p.catch(() => glbCache.delete(key));
    glbCache.set(key, p);
  }
  return glbCache.get(key);
}

export function audioData(file) {
  if (!audioCache.has(file)) {
    const p = fetch(BASE + 'audio/' + file).then(r => { if (!r.ok) throw new Error(file); return r.arrayBuffer(); });
    p.catch(() => audioCache.delete(file));
    audioCache.set(file, p);
  }
  return audioCache.get(file);
}

// 使い終わったフィールドの画像メモリを返す(次に使うときは読み直す)
export function releaseTextures(keepNames = []) {
  for (const [k, p] of texCache) {
    if (keepNames.some(n => k.startsWith(n))) continue;
    p.then(t => t.dispose()).catch(() => {});
    texCache.delete(k);
  }
}
