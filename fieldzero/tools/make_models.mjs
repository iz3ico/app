// Poly Haven(CC0)の glTF を軽くして GLB にする。使い方: node make_models.mjs <素材の展開先> <出力>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, textureCompress, quantize } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';

const [RAW, OUT] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;

// name, フォルダ, 面を残す割合, 画像の大きさ
const list = [
  ['rocks', 'rock_moss_set_01', 0.16, 1024],
  ['trunk', 'dead_tree_trunk_02', 0.09, 1024],
  ['fern', 'fern_02', 0.55, 512],
  ['barrels', 'wooden_barrels_01', 0.3, 512],
  ['crate', 'wooden_crate_01', 0.45, 512],
];
for (const [name, dir, ratio, size] of list) {
  const file = fs.readdirSync(`${RAW}/${dir}`).find(f => f.endsWith('.gltf'));
  const doc = await io.read(`${RAW}/${dir}/${file}`);
  await doc.transform(
    dedup(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio, error: name === 'fern' ? 0.004 : name === 'boulder' ? 0.2 : 0.03, lockBorder: false }),
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [size, size], quality: 82, slots: /^(?!baseColor)/ }),
  );
  // 葉の透過が必要なものは PNG のまま縮める
  for (const tex of doc.getRoot().listTextures()) {
    const img = tex.getImage();
    const meta = await sharp(img).metadata();
    if (meta.width > size || (name !== 'fern' && tex.getMimeType() !== 'image/jpeg')) {
      tex.setImage(new Uint8Array(await sharp(img).resize(size, size).jpeg({ quality: 82 }).toBuffer())).setMimeType('image/jpeg');
    }
  }
  await io.write(`${OUT}/${name}.glb`, doc);
  let tris = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += p.getIndices().getCount() / 3;
  console.log(name, 'tris', tris, 'kB', (fs.statSync(`${OUT}/${name}.glb`).size / 1024) | 0,
    doc.getRoot().listMaterials().map(m => m.getAlphaMode()).join(','));
}
