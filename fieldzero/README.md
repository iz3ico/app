# FIELD ZERO
架空の屋内外サバゲー施設を歩いて遊ぶ、一人称3Dスポーツシミュレーター。

- フィールド: WOODLAND / INDUSTRIAL / ABANDONED TOWN / OPEN FIELD
- ルール: チーム戦 / フラッグ戦 / ラウンド戦 / 自由練習
- 操作: PC は WASD・マウス・クリック・Shift・C・Space・E・M。スマホは左下で移動、右側をなぞって視点。
- 装備: ARMORY(装備展示室)で9機種から選び、見た目を変えて4つまで保存。Q・ホイール・数字で持ち替え、R 充填、右クリック/Z 拡大、V 眺める。

## 作り直し
`npm install` のあと `node build.mjs` で main.js を作る。素材の加工は `tools/`。
`index.html#dev` でテスト用の `window.__fz`。

## オンライン対戦(src/net/)
タイトルの「オンライン対戦」。サーバーは持たず、端末どうしを WebRTC で直接つなぐ。相手さがしは公開の Nostr 中継(Trystero)。最大8人、チーム戦・フラッグ戦・ラウンド戦。
- 時間・得点・旗は「進行役」の端末が決め、抜けると次の人が引き継ぐ。被弾は当てられた本人の端末が決める(刃と色の霧は当てた側が知らせる)。
- 中継サーバー(TURN)は無いので、回線の組み合わせによってはつながらないことがある。不正への対策は簡単なものだけ。
- 手元のテストは `#dev&relay=ws://127.0.0.1:7777`(localhost でだけ有効)。

## 装備コレクション(src/gear/)
すべて架空の競技用装備で、数値はこのゲームだけのもの。モデルと質感はコードで作る(外部素材なし)。
- `catalog.js` 一覧・色・保存データの整え
- `materials.js` 金属・樹脂・木・擦り傷・模様
- `models.js` 形と `makeItem(id, look, {env, team, low})`
- `controller.js` 一人称で持つ・切り替え・当たり
- `armory.js` 展示室 / `panel.js` 操作パネル
