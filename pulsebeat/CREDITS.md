# PULSE BEAT 素材とライセンス

| 素材 | 出どころ | ライセンス |
|---|---|---|
| 人体の形・表情・骨格・重み・肌の元画像（a/people.bin ほか） | MakeHuman / makehumancommunity | CC0 |
| 足音 step_*.mp3 | NOX footsteps（指定の無料素材フォルダ） | CC0 |
| 扉・引き出し・金属音・スイッチ・鍵・ベル | Luka Aleksic foley（指定の無料素材フォルダ） | CC0 |
| 漆喰の質感 plaster_c.jpg / plaster_n.jpg | ambientCG Plaster002 | CC0 |
| 曲7本と譜面 | tools/music.py で自作 | このゲーム用のオリジナル |
| 街・建物・救急車・服・UI・効果音の一部（雨・風・サイレンなど） | プログラムで自作 | オリジナル |
| three.js 0.160 | https://threejs.org | MIT |

## 作り直し方
- `npm install && node build.mjs` で index.html を作る。素材は a/ から読み込む。
- 人物の焼き直し: `MH_DATA=<MakeHuman の data> python3 -I tools/bake.py a`
- 曲の作り直し: `python3 tools/music.py a`

このゲームの画面・曲・手の動きは演出で、救命の手順ではありません。
