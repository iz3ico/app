# 絵の差し替え方

背景とイベント絵の小物、主人公（千代）、脇役はコードで描いています。画像を使っているのは次の3つです。

- `chars/<id>.webp`：攻略対象6人の老後の立ち絵（胸から上、1300×800、目の高さ y=265、顔の中心 x=650、頭の大きさをそろえてある）
- `fake/`：偽タイトル（`fake/make_bg.py` が背景を作る）
- `title/`：本タイトルの背景（`title/make_bg_real.py` が作る。`fake/make_bg.py` の部品を使う）

ほかの画像を用意できたら、このフォルダに置いて `manifest.json` に登録すると、その絵だけが差し替わります。
6人の表情違いは `chars/<id>/<表情>` に登録すると差し替わります（上と同じ画角・大きさでそろえる）。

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
  - 背景透過。6人は 1300×800（上の画角）、それ以外は膝上〜全身の縦長（目安 900×1800）。下端をそろえる。
- 背景 `bg/<施設>_<時間帯>` または `bg/<施設>`（1600×900）
  - 施設: entrance / lounge / dining / garden / courtyard / karaoke / library / rehab / rooftop / bath / hall / room / terrace / hobby / school / exterior
  - 時間帯: morning / day / evening / night
- イベント絵 `cg/<id>`（1600×900。縦画面では中央 1360×900 を表示するので、人物は中央寄りに）
  - masaomi1〜4 / genzo1〜4 / soichiro1〜4 / charlie1〜4 / hanako1〜4 / fumi1〜4 / grand

## 表情違いを画像生成AIで作るとき

いまの立ち絵を参照画像として固定し、「顔の向き・髪・服・画角は変えず、表情だけを変える」と指示します。
必要な表情は「通常／驚き／困惑／怒り／悲しみ／照れ」です。名前の札は入れず、1人ずつ大きめの画像で出すと、切り抜きと拡大がきれいになります。
