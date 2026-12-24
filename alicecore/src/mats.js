/* 材質の一覧。色は頂点色かインスタンス色で変える */
import { THREE } from './core.js';
import * as T from './tex.js';

const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: 0, ...o });

/* 縁をほんのり光らせる（花びら・葉・住人の輪郭を浮かせる） */
export function rim(mat, k = .35, base = .05, pow = 2) {
  mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      { float nv = abs(dot(normalize(vViewPosition), normal));
        outgoingLight += diffuseColor.rgb * (pow(1.0 - nv, ${pow.toFixed(1)}) * ${k.toFixed(3)} + ${base.toFixed(3)}); }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'rim' + k + base + pow;
  return mat;
}

export function makeMats() {
  const M = {};
  const stoneT = T.stone(), stoneD = T.stone([112, 96, 110], true, 23), plain = T.stone([196, 184, 186], false, 25);
  M.stone = std({ map: stoneT, roughness: .82, bumpMap: stoneT, bumpScale: 1.2 });
  M.stoneD = std({ map: stoneD, roughness: .85, bumpMap: stoneD, bumpScale: 1.4 });
  M.marble = std({ map: T.photo('marble') || plain, roughness: .46 });
  // 写真素材があれば、石壁は本物の石積みの凹凸にする
  const bc = T.photo('brickC'), bn = T.photo('brickN', false);
  if (bc && bn) {
    for (const t of [bc, bn]) t.repeat.set(1.4, 1.4);
    Object.assign(M.stone, { map: bc, bumpMap: null, normalMap: bn, normalScale: new THREE.Vector2(1.5, 1.5) });
    Object.assign(M.stoneD, { map: bc, bumpMap: null, normalMap: bn, normalScale: new THREE.Vector2(1.7, 1.7) });
  }
  M.paint = std({ roughness: .62 });
  M.matte = std({ roughness: .95 });
  M.gloss = std({ roughness: .18, metalness: .05 });
  M.gold = std({ roughness: .3, metalness: .88, color: 0xc9a46a, envMapIntensity: 1.4 });
  M.iron = std({ roughness: .42, metalness: .75, color: 0x54404c });
  M.silver = std({ roughness: .22, metalness: .9, color: 0xd8cfd6, envMapIntensity: 1.5 });
  M.velvet = rim(std({ roughness: .9 }), .55, 0, 3);
  M.petal = rim(std({ roughness: .55, side: THREE.DoubleSide }), .42, .045, 2);
  M.leaf = rim(std({ map: T.leafSprig(), alphaTest: .45, side: THREE.DoubleSide, roughness: .55 }), .3, .03);
  M.grass = rim(std({ map: T.grassBlades(), alphaTest: .4, side: THREE.DoubleSide, roughness: .9 }), .2, .06);
  M.soft = rim(std({ roughness: .72 }), .5, .03, 2.5);
  M.wood = std({ map: T.wood(), roughness: .5 });
  const china = (o) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .24, metalness: 0, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.1, ...o });
  M.porcelain = china({ map: T.porcelain() });
  M.saucerP = china({ map: T.saucerPaint() });
  M.porcelainH = std({ map: T.heartPorcelain(), roughness: .12, envMapIntensity: 1.5 });
  M.porcelainW = china({ color: 0xefe6dc });
  M.core = std({ map: T.foliage(), roughness: .85 });
  M.roof = std({ map: T.roofTiles(), roughness: .55, bumpMap: T.roofTiles(), bumpScale: 1.6 });
  M.cloth = std({ map: T.damask(), roughness: .85, side: THREE.DoubleSide });
  M.shadow = new THREE.MeshBasicMaterial({ map: T.softShadow(), color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  M.lace = std({ map: T.lace(), alphaTest: .5, side: THREE.DoubleSide, roughness: .85 });
  M.lace.map.repeat.set(3, 2);
  M.cobble = std({ map: T.cobble(), roughness: .7, bumpMap: T.cobble(), bumpScale: .8 });
  M.ground = std({ map: T.ground(), roughness: .95 });
  M.groundPink = std({ map: T.ground([66, 30, 66], [128, 72, 120], 35), roughness: .95 });
  M.groundTeal = std({ map: T.ground([30, 40, 54], [66, 86, 92], 37), roughness: .95 });
  M.carpet = std({ map: T.carpet(), roughness: .95 });
  M.marbleFloor = std({ map: T.checkerMarble(), roughness: .36, metalness: .02, envMapIntensity: .8 });
  M.win = new THREE.MeshBasicMaterial({ map: T.gothicWindow(false), color: new THREE.Color(1.05, 1.02, 1.1), transparent: true, alphaTest: .5, vertexColors: true });
  M.winW = new THREE.MeshBasicMaterial({ map: T.gothicWindow(true), color: new THREE.Color(1.5, 1.2, 1.2), transparent: true, alphaTest: .5, vertexColors: true });
  M.glowW = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 1.0), vertexColors: true });
  M.glowP = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .8, 1.3), vertexColors: true });
  M.water = std({ color: 0xc9b4dc, roughness: .06, metalness: .35, transparent: true, opacity: .55, depthWrite: false, envMapIntensity: 1.8 });
  M.glass = std({ color: 0xbfa8c8, roughness: .04, metalness: .2, transparent: true, opacity: .22, depthWrite: false, envMapIntensity: 2 });
  M.crystal = std({ color: 0xf4e8ff, roughness: .02, metalness: .85, envMapIntensity: 2.6 });
  return M;
}
