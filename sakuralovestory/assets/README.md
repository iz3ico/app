# 絵の差し替え方

いまの絵はすべてコードで描いています。描いた画像を用意できたら、このフォルダに置いて
`manifest.json` に登録すると、その絵だけが差し替わります（コードの変更は不要）。

```json
{
  "chars/masaomi/all": "chars/masaomi.webp",
  "chars/masaomi/smile": "chars/masaomi_smile.webp",
  "bg/lounge_day": "bg/lounge_day.webp",
  "bg/lounge": "bg/lounge.webp",
  "cg/masaomi1": "cg/masaomi1.webp"
}
```

- 人物 `chars/<id>/<表情>`（`all` は表情の指定がないとき全部に使う）
  - id: masaomi / genzo / soichiro / charlie / hanako / fumi / chiyo / staff / haruto / ren / sora / itsuki
  - 表情: normal / smile / gentle / surprise / confused / angry / sad / blush
  - 背景透過、膝上〜全身、縦長（目安 900×1800）。下端をそろえる。
- 背景 `bg/<施設>_<時間帯>` または `bg/<施設>`（1600×900）
  - 施設: entrance / lounge / dining / garden / courtyard / karaoke / library / rehab / rooftop / bath / hall / room / terrace / hobby / school / exterior
  - 時間帯: morning / day / evening / night
- イベント絵 `cg/<id>`（1600×900。縦画面では中央 1360×900 を表示するので、人物は中央寄りに）
  - masaomi1〜4 / genzo1〜4 / soichiro1〜4 / charlie1〜4 / hanako1〜4 / fumi1〜4 / grand

## 画像生成AIに渡す指示文（例）

共通の指定（毎回先頭に付ける）:

> 高品質なアニメ調イラスト、乙女ゲームの立ち絵、繊細な線と柔らかい塗り、年齢相応の自然な高齢者（しわ・骨格を残し、若い顔にしない）、品がある、全員で絵柄を統一、背景は透明、正面〜やや斜め、膝上

| id | 人物ごとの指定 |
|---|---|
| masaomi | 78歳男性、整った銀髪オールバック、整えた口ひげ、金の丸眼鏡、紺の三つ揃いスーツとえんじのネクタイ、知的で紳士的、少し誇り高い |
| genzo | 82歳男性、頭頂は禿げ、横に白い毛、ねじり鉢巻き、紺の甚平と手ぬぐい、元大工の厚い手、人懐っこい笑顔 |
| soichiro | 80歳男性、灰色の七三分け、四角い眼鏡、チャコールのカーディガンとネクタイ、本を持つ、寡黙 |
| charlie | 76歳男性、長い銀髪、紫のヘアバンド、頭にサングラス、黒い革ジャン、赤いスカーフ、やぎひげ、陽気 |
| hanako | 79歳女性、白髪の夜会巻きに花のかんざし、紫の着物と金の帯、背筋が伸びた気品 |
| fumi | 77歳女性、グレージュのふんわりパーマ、桃色のブラウスにひよこ付きエプロン、ほんわか |
| chiyo | 80歳女性、白のふわっとした短めウェーブ髪に小花の髪飾り、薄紫のカーディガン、好奇心いっぱい |

表情は同じ人物の参照画像を固定して、「通常／笑顔／微笑み／驚き／困惑／怒り／悲しみ／照れ」を1枚ずつ作ると崩れにくいです。
