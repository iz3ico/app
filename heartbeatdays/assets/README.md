# 立ち絵・CG・背景の差し替え

## 立ち絵
`assets/chars/<キャラID>/<表情>.png`（webp可）を置くと自動で差し替わります。
- キャラID: rei / yu / shion / chihiro / riku / hinata
- 表情: normal smile gentle blush surprise confused angry sad serious
- `all.png` を置くと、個別ファイルが無い表情すべてに使われます。
- 透過PNG・全身または膝上・縦長を推奨。位置と大きさはゲーム内「素材の差し替え」で調整できます。

## CG
`assets/cg/<CG-ID>.jpg`（png/webp可）。ID一覧はゲーム内ギャラリー参照。

## 背景
`assets/bg/<種類>_<時間帯>.jpg`（例: school_day.jpg）

ゲーム内の「素材の差し替え」画面からは、ブラウザに画像を保存する方式でも差し替えできます（JSONで書き出し・読み込み可）。
