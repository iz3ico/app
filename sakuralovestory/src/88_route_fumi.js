/* ===== 小野寺ふみルート：料理と日々の交流、彼女が大切にしてきたもの ===== */
SC`
::fu_c1 ふみ・第1章 お茶と脱線
@bg terrace day
@bgm morning
@se tea
@show fumi smile
fu.smile: あらあら、{n}さん。今日も一緒にお茶しましょ。
fu.gentle: このお茶はねえ、静岡の……静岡といえば、富士山ねえ。
fu.smile: 富士山といえば、給食の山型食パン。
me.surprise: 遠くまで来たわね。
fu.confused: あら。何の話だったかしら。
* 「お茶の話よ。どこまでも付き合うわ」
@aff fu 8
fu.blush: まあ。どこまでも？
fu.smile: じゃあ、食パンから牛乳の話に行くわねえ。
* 「食パンの続きが気になるわ」
@aff fu 6
fu.smile: 耳を揚げてお砂糖をまぶすと、子どもたちが並んだのよう。
*end
帰るころには、湯呑みが四つ空になっていた。

::fu_c2 ふみ・第2章 味見係
@bg dining day
@bgm daily
@cg fumi1
fu.smile: 台所を借りたの。肉じゃが、味見してくれる？
me.smile: 喜んで。……あら、おいしい。
fu.confused: 何か足りないのよねえ。何だったかしら。
* 「お醤油を、ほんの少し？」
@aff fu 6
fu.gentle: そうねえ。……うん、近いわ。
* 「誰かの顔を思い浮かべて作ってみたら？」
@aff fu 9
fu.surprise: 顔……。
fu.gentle: あ。お砂糖を先に入れるんだった。食の細い子がいたから。
fu.blush: あなたの顔を思い浮かべたら、思い出したわ。
*end
fu.smile: 今日から、味見係に任命します。任期はないの。
@cg off

::fu_c3 ふみ・第3章 おむすび日和
@bg terrace day
@bgm daily
@show fumi smile
fu.smile: お天気がいいから、遠足しましょ。テラスまで。
me.smile: 徒歩三十歩の遠足ね。
@cg fumi2
重箱いっぱいのおむすび。梅、鮭、おかか、そして謎の黄色いもの。
fu.gentle: うちの人はねえ、遠足の残りのおむすびが好きでねえ。
fu.sad: わたしが作るのは、よその子の分ばっかりだったから。
* 「今日は、あなたの分よ」
@aff fu 9
me.gentle: 私が握るから。下手でも食べて。
いびつな三角を、ふみは両手で受け取った。
fu.blush: ……人に握ってもらったの、何十年ぶりかしら。
* 「謎の黄色いのに挑戦するわ」
@aff fu 7
@se kira
me.surprise: ……たくあんチーズ！
fu.smile: あらあら、当たり。一番勇気のある子が、最初に食べるのよう。
*end
fu.gentle: 外で食べると、おいしいわねえ。誰かと食べると、もっと。
@cg off

::fu_c4 ふみ・第4章 三百人の「おいしい」
@bg dining night
@bgm memory
灯りを落とした食堂で、ふみは古いノートを開いていた。
@cg fumi3
fu.gentle: 三百人分、作ってたの。毎日。三十四年。
fu.smile: 廊下から「おいしかったー！」って聞こえるのが、お給料より嬉しくてねえ。
fu.sad: ……このごろね、分量が出てこない日があるの。
fu.sad: 体に染みてたはずなのに。そのうち、子どもたちの顔まで、と思うと。
* 「一緒に書き残しましょう」
@aff fu 10
fu.surprise: 一緒に？
me.gentle: あなたが話して、私が書く。脱線も全部。
fu.gentle: ……脱線も？
me.smile: そこが大事なのよ。
* 「忘れた日は、私が聞かせるわ」
@aff fu 10
fu.sad: ……聞かせてくれるの。
me.gentle: カマキリの話も、食パンの話も、覚えてるもの。
fu.sad: …………あらあら。泣いちゃうじゃない。
* 「お医者さんにも相談してみない？　付き添うわ」
@aff fu 8
fu.confused: ひとりだと、怖くてねえ。
fu.gentle: あなたが隣にいるなら……行ってみようかしら。
*end
ノートの最初の頁に、子どもの字。「おばちゃんのカレーが世界一」
fu.gentle: これだけは、何度読んでも元気が出るの。
@cg off

::fu_c5 ふみ・第5章 本音
@bg courtyard day
@bgm memory
@show fumi confused
fu.confused: 感謝祭の豚汁、八十人分頼まれたのよ。
me.smile: 腕が鳴るわね。
fu.sad: ……失敗したら、どうしましょう。
fu.sad: 料理ができなくなったわたしは、ただのぼんやりしたおばあさんだもの。
* 「お茶を飲んで笑うあなたが好きなのよ」
@aff fu 10
fu.surprise: お料理、しなくても？
me.gentle: しなくても。
fu.blush: ……困ったわ。そんなこと言われたら、張り切って作りたくなっちゃう。
* 「味見係も大鍋も、私が付くわ」
@aff fu 9
fu.gentle: ふたりで作るの？
fu.smile: ……そうね。給食室だって、一人じゃなかったわ。
*end
fu.gentle: ねえ、{n}さん。わたし、長いこと、みんなに食べさせる側だったでしょう。
fu.blush: あなたには、甘えてもいいかしら。

::fu_date ふみ・夕暮れのデート
@bg garden evening
@bgm love
@show fumi smile
fu.smile: お散歩ねえ。ポケットにかりんとうがあるのよ。
夕焼けの庭を、かりんとうをかじりながら歩く。
fu.gentle: あの雲、コロッケみたい。
* 「隣のは、メンチカツね」
@aff fu 8
fu.blush: あなたと見ると、空まで晩ごはんになるわねえ。
* 手をつなぐ
@aff fu 9
fu.surprise: あら。
fu.blush: ……あったかい。これは、忘れないと思うわ。
*end

::fu_final ふみ・最終章 明日の献立
@bg garden morning
@bgm emotion
感謝祭の八十人分は、きれいに空になった。「おいしかった」の声が庭まで響いた。
翌朝、ふみは湯気の立つお椀を二つ持ってきた。
@show fumi gentle
fu.gentle: ゆうべ、ノートの新しい頁を作ったの。「{n}さんの好きなもの」
fu.blush: これからの献立を、ずっと、あなたと考えたいの。いいかしら。
* 「ずっと一緒に考えましょう。明日のも、その先も」
@flag end_love
fu.surprise: まあ、その先も。
* 「毎日のお茶友達ね」
fu.smile: うれしいわあ。湯呑み、名前を書いておくわね。
* 「じゃあ、満漢全席で」
@flag end_comedy
fu.smile: あらあら、任せて。
*end

::fu_love ふみ・LOVE END
@bg garden morning
@bgm emotion
@cg fumi4
@fx hearts
fu.blush: 朝ごはんを、一緒に食べる人がいるって、いいわねえ。
fu.gentle: あのね。忘れる日があっても、あなたを好きになったことは、毎朝思い出すわ。
――それから。
ノートは三冊目になった。
頁の半分はレシピ、半分は脱線。どれも二人の字で書かれている。

::fu_friend ふみ・FRIEND END
@bg dining day
@bgm daily
@show fumi smile
月に一度の「ふみ食堂」が開店した。
fu.smile: {n}さん、お運びお願いねえ。
me.smile: はいはい。お代は？
fu.gentle: 「おいしい」のひと声でいいの。

::fu_comedy ふみ・COMEDY END
@bg dining night
@bgm gag
@se dish
@show fumi smile
fu.smile: できたわよう。満漢全席。
@se don
卓の上には、紫色の何かが百八品。
@big 全品、正体不明
レジデンス全員で三日かけて完食した。全部おいしかったが、最後まで料理名は分からなかった。

::fu_t1
fu.smile: お味噌汁の具、何が好き？
* 「豆腐とわかめ」
@aff fu 5
fu.gentle: 王道ねえ。王道は、飽きないのよ。
* 「ふみさんが作るなら何でも」
@aff fu 7
fu.blush: あらやだ。じゃあ、カマキリ……は入れないわよ。
*end
::fu_t2
fu.smile: この前ね、茶柱が三本も立ったの。
* 「いいことがあった？」
@aff fu 6
fu.gentle: あなたが来たわ。
* 「茶こしが破れてない？」
@aff fu 3
fu.surprise: まあ！　本当。穴が空いてる。
*end
::fu_t3
fu.gentle: 給食の嫌われ者は、ピーマンでねえ。
* 「どうやって食べさせたの？」
@aff fu 7
fu.smile: 細ーく切って、甘辛くして、「宝探し」って呼んだの。
* 「私は今でも苦手よ」
@aff fu 5
fu.smile: じゃあ宝探し、作ってあげましょうねえ。
*end
::fu_t4
fu.confused: わたし、眼鏡をどこに置いたかしら。
* 「一緒に探しましょう」
@aff fu 5
冷蔵庫の中で、ひんやりと冷えていた。
fu.smile: あらあら、気持ちいい。
* 「首から下がってるわよ」
@aff fu 5
fu.surprise: まあ。灯台下暗し。お豆腐下暗しね。
*end
::fu_t5
fu.smile: 華子さんはね、ああ見えて、あんこが大好きなのよ。
* 「よく見てるのね」
@aff fu 6
fu.gentle: 食べ方を見てれば、分かるの。元気な日も、そうじゃない日も。
* 「私の食べ方も分かる？」
@aff fu 7
fu.smile: あなたはね、一口目で目が丸くなる。作りがいがあるわあ。
*end
::fu_t6
fu.gentle: うちの人は「おいしい」を言わない人でねえ。
* 「言われたかった？」
@aff fu 6
fu.smile: お代わりの茶碗が、返事だったの。
* 「その分、私が言うわ」
@aff fu 7
fu.blush: じゃあ、毎日作らないと。
*end
::fu_t7
fu.smile: 雲がね、おはぎに似てたから、写真に撮ろうとしたの。
* 「撮れた？」
@aff fu 4
fu.confused: おはぎを作ってるうちに、消えちゃった。
* 「そのおはぎはどこ？」
@aff fu 6
fu.smile: あらあら、鋭いわねえ。ここよ。
*end
::fu_t8
fu.gentle: ここの職員さん、夜勤明けは顔色が悪いでしょう。
* 「おむすびを差し入れましょうか」
@aff fu 7
fu.smile: いいわねえ。許可をもらって、二人で握りましょ。
* 「人のことばかりね」
@aff fu 5
fu.gentle: 癖なのよ。でも、あなたが心配してくれるなら、わたしも少し休むわ。
*end
::fu_s1
fu.smile: あらあら、いらっしゃい。お茶でいい？　お茶しかないけど。
::fu_s2
fu.gentle: 今ね、あなたのことを考えてたの。か、栗きんとんのことを。
::fu_s3
fu.smile: 座って座って。脱線の続きがあるのよ。
::fu_n1
@se door
@show fumi smile
fu.smile: お夜食……は駄目って言われたから、温かいほうじ茶。
fu.gentle: ぐっすり眠れるわよ。
::fu_n2
@se phone
fu.gentle: あのね……何の用だったかしら。声を聞いたら、忘れちゃった。
::fu_n3
扉の前に小さな包み。かりんとうが三本と、「よく噛むこと」の紙。
::fu_gift_good
fu.surprise: まあ、手書きのレシピ帳！　昔の方の字ねえ。
fu.blush: ふたりで、全部作ってみましょうね。
::fu_gift_ok
fu.smile: あらあら、うれしい。お礼に飴をあげましょうねえ。
`;
