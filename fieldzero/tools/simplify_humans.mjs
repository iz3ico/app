// 人物GLBの三角形を減らす(見た目を保てる範囲で)。使い方: node tools/simplify_humans.mjs a/chars/*.glb
import { NodeIO } from '@gltf-transform/core';
import { weld, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;
const io = new NodeIO();
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f);
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.55, error: 0.0012 }));
  await io.write(f, doc);
  let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) t += p.getIndices().getCount() / 3;
  console.log(f, 'tris', t);
}
