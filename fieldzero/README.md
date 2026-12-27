# FIELD ZERO
架空の屋内外サバゲー施設を歩いて遊ぶ、一人称3Dスポーツシミュレーター。

- フィールド: WOODLAND / INDUSTRIAL / ABANDONED TOWN / OPEN FIELD
- ルール: チーム戦 / フラッグ戦 / ラウンド戦 / 自由練習
- 操作: PC は WASD・マウス・クリック・Shift・C・Space・E・M。スマホは左下で移動、右側をなぞって視点。
- 装備: ARMORY(装備展示室)で9機種から選び、見た目を変えて4つまで保存。Q・ホイール・数字で持ち替え、R 充填、右クリック/Z 拡大、V 眺める。

## 作り直し
`npm install` のあと `node build.mjs` で main.js を作る。素材の加工は `tools/`。
`index.html#dev` でテスト用の `window.__fz`。

## 装備コレクション(src/gear/)
すべて架空の競技用装備で、数値はこのゲームだけのもの。モデルと質感はコードで作る(外部素材なし)。
- `catalog.js` 一覧・色・保存データの整え
- `materials.js` 金属・樹脂・木・擦り傷・模様
- `models.js` 形と `makeItem(id, look, {env, team, low})`
- `controller.js` 一人称で持つ・切り替え・当たり
- `armory.js` 展示室 / `panel.js` 操作パネル
