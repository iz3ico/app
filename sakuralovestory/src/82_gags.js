/* ===== シュールな日常の事件（笑いの対象は出来事。人柄と尊厳は守る） ===== */
SC`
::g_teeth 入れ歯失踪事件
@bg dining day
@se gaan
@big 緊急事態発生
@show genzo surprise
ge.surprise: な、ないっ！　わしの相棒がない！！
me.surprise: 相棒？
ge.confused: 下の歯じゃ。洗って、置いて、振り向いたら消えとった！
@show masaomi normal
ma.normal: 落ち着きたまえ。まず現場を保存しよう。
@show hanako normal
ha.normal: 源三さん、さっきから持っていらっしゃるその湯呑み。
ha.smile: ずいぶん、にっこりしておいでですこと。
@se don
湯呑みの底で、歯が笑っていた。
ge.smile: おったぁぁぁ！　相棒ぉ！
ma.gentle: 事件は解決だね。……そのお茶は、私がいれ直そう。
* 「見つかって本当によかった」
@aff ge 4
ge.gentle: {n}ちゃん……。笑わんで探してくれたのう。
* 「次からは名札を付けましょう」
@aff ge 2
@aff ha 3
ha.smile: 妙案ですわ。わたくしが書道でしたためて差し上げます。
ge.surprise: 入れ歯に表札！？
*end

::g_glasses メガネどこじゃ事件
@bg library day
@show masaomi confused
ma.confused: おかしい……。たしかに、ここに置いたはずなのだが。
ma.normal: いや、慌ててはいない。状況を整理しているだけだ。
@glasses on
@show masaomi confused
@se boing
雅臣の頭の上で、老眼鏡がきらりと光っている。
@show soichiro normal
so.normal: ……。
宗一郎は一度だけ頭の上を見て、静かに本へ戻った。
ma.confused: {n}さん。私の老眼鏡を見なかったかね。
* 「頭の上で、休憩中よ」
@aff ma 5
ma.surprise: ……。
@glasses off
@show masaomi blush
ma.blush: ……知っていたとも。高いところから本を探していたのだ。
so.normal: ……苦しいな。
* 「一緒に床を探しましょう」
@aff ma 3
十分後。
@show soichiro confused
so.confused: ……{f}さん。なぜ君まで床に。
me.smile: 面白いから。
@glasses off
ma.surprise: あった！　なぜか頭に！
* 「本棚の上かもしれないわよ」
@aff so 4
so.gentle: ……君は、人が悪い。
so.blush: ……嫌いではないが。
@glasses off
*end
@glasses off

::g_snack おやつ争奪戦
@bg lounge day
@se dish
本日のおやつはプリン。ただし、配膳の数が一つ多い。
@big 仁義なきプリン心理戦
@show genzo normal
@show soichiro normal
ge.normal: 宗一郎さん。あんた、甘いものは「別に」じゃったのう。
so.normal: ……ああ。
ge.smile: じゃあ、余りはわしが。
so.angry: 待て。
ge.surprise: 「別に」なんじゃろ！？
so.normal: 別に、譲るとは言っていない。
@show hanako smile
ha.smile: あら、お二人とも。今日のプリンは賞味期限が今日ですわよ。
ge.confused: それがどうした？
ha.smile: 別に。ただの揺さぶりですわ。
@se shogi
三者、にらみ合い。誰も手を出さない。
* 「じゃんけんで決めなさい」
@aff ge 4
@aff so 4
so.normal: ……いいだろう。
ge.smile: 最初はグー！
三回あいこの末、宗一郎が勝った。小さくこぶしを握っていた。
* 「四等分にしましょう」
@aff ha 3
@aff so 2
ha.gentle: まあ、大人ですこと。
ge.sad: 四分の一プリン……。小さいのう。
so.gentle: ……分けたほうが、うまいこともある。
* 「私がいただくわ」
@aff ge 5
@se dish
ge.surprise: 漁夫の利じゃと！？
ge.smile: がっはっは！　{n}ちゃんには敵わん！
*end

::g_karaoke カラオケ大暴走
@bg karaoke day
@se karaoke
@show charlie smile
ch.smile: 続いて九曲目！　アンコールにお応えして！
me.confused: 誰もアンコールしてないわよ。
ch.smile: 心の声が聞こえたのさ！
@show fumi confused
fu.confused: わたし、二時間前から「ふるさと」を待ってるのよう。
ch.smile: ベイビー、俺がふるさとさ！
fu.surprise: あらあら。そうだったの？
@fx shake
マイクは完全にチャーリーの体の一部になっている。
* タンバリンで乗っ取る
@aff ch 5
@se karaoke
ch.surprise: なんだそのビートは！　……最高じゃないか！
ch.smile: よし、ツインボーカルだ！
結局、マイクは増えただけだった。
* 「ふみさんの番よ」
@aff fu 5
@aff ch 2
ch.gentle: ……そうだな。客を待たせちゃロックじゃないぜ。
ふみの「ふるさと」に、チャーリーは黙ってハモりを付けた。
fu.blush: あらまあ、上手ねえ。
* コンセントを抜く
@se gaan
@big 静寂
ch.sad: ……{n}。
ch.smile: アンプラグドで行けってことだな！
声量で押し切られた。
@aff ch 1
*end

::g_shogi 将棋王決定戦
@bg hobby day
@big 第一回　花咲将棋王決定戦
@show genzo smile
@show soichiro normal
ge.smile: 今日こそ、どちらが王か決めようじゃないか！
so.normal: ……望むところだ。
@se shogi
序盤。源三は指すたびに「ほい！」と言う。
@se shogi
中盤。宗一郎の眼鏡が、二回くもった。
ge.normal: 待った。
so.angry: 三度目だ。
ge.confused: 一回目は練習じゃ。
so.angry: 本番しかない。
@se shogi
終盤。二人の視線が、こちらに向いた。
ge.surprise: {n}ちゃん、審判！　今の「待った」は有効か！？
* 「有効。楽しいほうがいいわ」
@aff ge 6
ge.smile: さすが名審判じゃ！
so.confused: ……不当だ。
so.gentle: ……だが、もう一局できる。
* 「無効。勝負は勝負よ」
@aff so 6
so.surprise: ……君は、分かっている。
ge.sad: 鬼じゃあ……。
so.gentle: ……再戦は、いつでも受ける。
* 駒を借りて乱入する
@aff ge 3
@aff so 3
@se don
me.smile: 王手。
ge.surprise: ど、どっちにじゃ！？
so.confused: ……どちらにもだ。
将棋王の座は、新入りのものになった。
*end

::g_names 名前が出てこない事件
@bg dining day
@show fumi smile
fu.smile: ほら、あの人。あの俳優さん。なんていったかしら。
@show genzo normal
ge.normal: あれじゃろ。「あ」が付くやつ。
@show masaomi gentle
ma.gentle: 渋い二枚目だね。刑事ものに出ていた。
ge.confused: そうそう。コートの。
fu.confused: それで、お蕎麦をすするのが上手な。
@se shogi
全員「ああ……ほら……あれ」
* 「あいうえお順にいきましょう」
@aff fu 4
@aff ma 2
「あ」「い」「う」……。
「ね」まで来たところで、ふみが手を打った。
fu.smile: 思い出した！　うちの隣の八百屋さんに似てるのよ！
ge.surprise: 俳優の名前は！？
* 「分からないままでも、楽しいわね」
@aff ge 4
@aff fu 3
fu.gentle: そうねえ。思い出せないおかげで、お昼が長くなったわ。
* 適当な名前を自信満々に言う
@aff ge 2
me.smile: 高倉山田三郎よ。
全員「それだ！！」
ma.confused: ……本当かね。
*end
その夜、廊下から「思い出したぞおおお！」と源三の声がした。

::g_nap 昼寝選手権
@bg terrace day
@bgm memory
@big 第三回　昼寝選手権
第一回と第二回は、全員寝てしまい記録がないらしい。
@show staff smile
st.smile: 本日の審判は私です。美しい寝姿を競います。
@show masaomi gentle
ma.gentle: 寝姿にも品格がある。見ていたまえ。
@show charlie smile
ch.smile: 俺は寝言でシャウトする！
三分後。
@show masaomi normal
雅臣は背筋を伸ばしたまま眠り、チャーリーは小声で子守唄を歌っている。
@se boing
チャーリー、自分の子守唄で脱落。
* 一緒に寝る
@aff ma 3
@aff ch 3
春のような陽だまり。気づけば、三人の寝息がそろっていた。
st.smile: 優勝は……全員です。
* 雅臣に膝掛けをかける
@aff ma 6
ma.blush: ……起きていたのだが。
ma.gentle: ありがとう。もう少し、このままで。
* チャーリーの寝顔を描く
@aff ch 6
ch.surprise: 俺の肖像権！
ch.gentle: ……いい顔で描いてくれてるじゃないか。
*end

::g_bonsai 盆栽移動事件
@bg garden day
@show genzo normal
ge.normal: 妙じゃ。わしの松が、毎朝ちょっとずつ動いとる。
@big 怪奇！　歩く盆栽
ge.confused: 昨日は石の右。今日は左じゃ。
@show hanako normal
ha.normal: ……気のせいではなくて？
ge.angry: 華子さん、目をそらしたな？
ha.confused: 日当たりというものがありますのよ。
ha.blush: あの子、右では首が苦しそうでしたから。
ge.surprise: あんたか！　しかも「あの子」！
* 「二人でお世話したら？」
@aff ge 4
@aff ha 4
ha.smile: よろしくてよ。枝の切り方を教えて差し上げます。
ge.smile: ほんなら、わしは台をこしらえるぞい！
* 「松は、どっちがいいって？」
@aff ha 6
ha.surprise: ……あら。
ha.gentle: 左ですわ。聞いてくださった方は、初めて。
* 「明日はわたしが動かすわ」
@aff ge 5
ge.smile: 犯人が増えるんか！
翌朝、盆栽は食堂にいた。
*end

::g_shippu 湿布交換会議
@bg rehab day
@se dish
@big 臨時　湿布交換会議
机の上に、各自の秘蔵の湿布が並んでいる。
@show genzo smile
ge.smile: わしのは温かいぞ。冬の王者じゃ。
@show soichiro normal
so.normal: ……無臭。読書の邪魔をしない。
@show fumi smile
fu.smile: わたしのは大きいの。お得でしょう？
me.confused: 交換して、どうするの。
so.normal: ……見聞が広がる。
* 「私のは、はがれないのが自慢よ」
@aff so 4
@aff ge 3
ge.surprise: それは伝説の……！
十枚と交換を申し込まれた。
* ふみの特大を一枚もらう
@aff fu 5
fu.smile: 貼ってあげるわねえ。あら、背中ぜんぶ隠れちゃった。
* 「お医者さんに相談した分だけにしましょう」
@aff so 6
so.gentle: ……正しい。薬は、合う合わないがある。
so.normal: 会議は、看護師さん同席で再開する。
*end

::g_call 職員さん呼びすぎ事件
@bg lounge evening
@se notify
@show staff confused
st.confused: お呼びでしょうか……本日三十二回目です。
@show genzo smile
ge.smile: テレビの音を一つ上げてくれんか。
@show charlie smile
ch.smile: 俺の歌をどう思う？
@show hanako normal
ha.normal: この花瓶の向き、あなたのご意見は？
st.sad: ……私、走ると十五分で一万歩いきます。
@se gaan
* 「聞く係は、私が代わるわ」
@aff ch 3
@aff ha 3
st.smile: {n}さん……！
花瓶は右向き、歌は五十点と答えておいた。
* 「呼び鈴は一人一日三回にしましょう」
@aff ha 2
@aff ge 2
ge.surprise: 配給制じゃと！
残り回数を大事にした結果、みんな自分でやるようになった。
* 高橋さんに肩もみをする
@aff fu 2
@aff ge 3
st.blush: 利用者さんに労われるなんて……。
ge.gentle: ……いつも、すまんのう。
気づけば、全員が順番に高橋さんの肩をもんでいた。
*end

::g_calendar カレンダー勘違い事件
@bg entrance day
@show masaomi gentle
ma.gentle: {n}さん。今日は記念式典だ。正装で来たよ。
@show charlie smile
ch.smile: 俺はハロウィンの衣装を用意したぜ！
@show fumi smile
fu.smile: わたしはお月見団子を丸めてきたのよう。
me.confused: ……今日は、防災訓練よ。
@se gaan
@big 三者三様
ロビーの日めくりが、三日分めくり忘れられていた。
* 「全部まとめて、今日やりましょう」
@aff ch 4
@aff fu 4
避難訓練のあと、仮装でお団子を食べる式典が開かれた。
ch.smile: 伝説の一日だぜ！
* 「雅臣さんの正装、似合ってるわよ」
@aff ma 7
ma.blush: ……そうかね。では、着てきた甲斐があった。
* 「日めくり係に立候補するわ」
@aff ma 3
@aff fu 3
毎朝、一番にめくる仕事ができた。これはこれで、悪くない。
*end

::g_select カラオケ選曲問題
@bg karaoke evening
全員参加のカラオケ会。しかし曲が決まらない。
@show charlie smile
ch.smile: ロックだ。ロック以外は歌じゃない。
@show hanako normal
ha.normal: シャンソンがよろしくてよ。
@show soichiro normal
so.normal: ……唱歌。
ch.surprise: 音楽性の違いで解散の危機だ！
ha.smile: 結成した覚えもありませんわ。
* 「昔はやった歌謡曲にしましょう」
@aff so 4
@aff ha 4
@se karaoke
一番の歌い出しで、全員の声がそろった。
ha.gentle: ……若いころ、よく聴きましたわ。
* 「じゃんけんで、順番に全部」
@aff ch 4
@aff so 2
宗一郎の「ふじの山」に、チャーリーがギターソロを足した。
so.angry: ……富士が噴火する。
* 私がアカペラで始める
@aff ch 5
@aff ha 3
ch.surprise: この度胸！　惚れるぜ！
ha.smile: 音は外れておいでですけれど。堂々となさって素敵よ。
*end

::g_seat お茶会の席取り合戦
@bg terrace day
@se tea
午後のお茶会。テラスの丸テーブルは三人掛け。
@big 席は二つ、希望者は六人
@show masaomi gentle
@show genzo smile
ma.gentle: ご婦人の隣は、紅茶をいれる者の席だろう。
ge.smile: 早い者勝ちじゃ。朝の五時に座布団を置いた！
@show hanako smile
ha.smile: あら、その座布団でしたら、日干ししておきましたわ。
ge.surprise: わしの陣地が！
@hide all
@show soichiro normal
@show charlie smile
@show fumi smile
so.normal: ……立ち読みでいい。隣で。
ch.smile: 俺は床でライブだ！
fu.smile: お茶、十杯いれちゃった。
* 「テーブルをくっつけましょう」
@aff fu 4
@aff ge 3
@aff ch 3
ge.smile: その手があったか！
大きな一つの卓になった。お茶会は日が傾くまで続いた。
* 「隣の席は、日替わりよ」
@aff ma 4
@aff ha 4
ha.smile: まあ、当番表ですのね。わたくしは木曜をいただきます。
ma.confused: 私は何曜日だったか、書いておいてくれないかね。
* 「私が立つわ」
@aff so 5
so.surprise: ……君が立つなら、この会の意味がない。
so.blush: ……座れ。私が立つ。
*end

::g_fashion 華子のファッションチェック
@bg courtyard day
@se chin
@show hanako smile
ha.smile: ごきげんよう。本日は抜き打ちの身だしなみ拝見ですわ。
@show genzo smile
ge.smile: どうじゃ、このジャージは！
ha.normal: 膝が、三年分出ております。
@fx shake
@show charlie smile
ch.smile: 俺は完璧だろ？
ha.confused: 足し算しかご存じないのね。一つ引きなさいな。
ch.sad: スカーフは俺の命だ……。
ha.smile: では、首飾りを。二本目の。
そして、視線がこちらへ。
ha.normal: {n}さん。そのお召し物は……。
* 「お気に入りなの。どうかしら？」
@aff ha 6
ha.gentle: ……ええ。着ている方が楽しそうなのが、一番ですわ。
* 「先生のお見立てをお願いするわ」
@aff ha 5
ha.blush: 先生だなんて。……では、こちらの帯留めをお貸しします。
* 「華子さん、襟が折れてるわよ」
@aff ha 1
@aff ge 3
ha.surprise: ！！
ha.blush: ……本日の拝見は、終了ですわ。
ge.smile: がっはっは！　一本取られたのう！
*end

::g_dish ふみの謎料理
@bg dining day
@se dish
@show fumi smile
fu.smile: 新作なの。食べてみて。
皿の上に、紫色のやわらかい何かがのっている。
@big 正体不明
@show genzo confused
ge.confused: ふみさん、こりゃあ……なんじゃ。
fu.smile: ええとねえ。なんだったかしら。
ge.surprise: 作った本人が！？
@show soichiro normal
so.normal: ……匂いは、良い。
* 思い切って一口目をいく
@aff fu 7
@se kira
me.surprise: ……おいしい！　紫いもと、味噌？
fu.blush: まあ。そうそう、それだったわ。
fu.gentle: 一番に食べてくれる人がいると、料理は元気になるのよ。
* 「名前を一緒に考えましょう」
@aff fu 4
@aff so 3
so.normal: ……「夕暮れ」。色が。
fu.smile: すてき。宗一郎さん、詩人ねえ。
so.blush: ……別に。
* 「源三さん、お先にどうぞ」
@aff ge 3
ge.surprise: わしが毒味役か！
ge.smile: ……うまい！　おかわり！
*end
`;
/* ===== シニアならではの事件（追加分） ===== */
SC`
::g_teeth2 入れ歯ロケット事件
@bg dining day
@show genzo smile
ge.smile: そこで棟梁が言うたんじゃ。「お前の柱は……」
ge.surprise: は……は……はっくしょーーい！！
@se boing
@fx shake
@big 発射
白いものが、きれいな放物線を描いて飛んでいった。
@show hanako surprise
ha.surprise: わたくしの茶碗蒸しに、着水いたしましたわ！
ge.sad: ふがふが。ふがふがふが。
me.confused: 何て？
@show soichiro normal
so.normal: ……「話の続きが気になるだろう」と言っている。
* 「箸で救出するわ」
@aff ge 5
@se don
千代の箸さばきで、無事に引き上げられた。
ge.gentle: 恩に着るぞい。{n}ちゃんは命の恩人、いや歯の恩人じゃ。
* 「華子さん、新しいのをもらってくるわね」
@aff ha 5
ha.gentle: まあ。わたくしの茶碗蒸しを一番に心配してくださるのね。
ge.sad: ふがぁ……。
* 宗一郎に通訳を続けてもらう
@aff so 4
@aff ge 2
so.normal: ……「柱は曲がっているが、心はまっすぐだ」。
so.gentle: 三回聞いたから、覚えた。
*end

::g_hear 聞き間違い伝言ゲーム
@bg lounge day
@show staff smile
st.smile: 源三さん、皆さんに「三時にお茶会です」と伝えてください。
@show genzo smile
ge.smile: まかせとけ！　三時にお茶会じゃな！
@show fumi smile
fu.smile: 三時に、お魚を焼くのね。
@hide all
@show charlie smile
ch.smile: 三時にライブだって！？
@show hanako smile
ha.smile: 三時に、おはぎ。承りましたわ。
三時。
@se don
@big 全員、本気
食堂には、七輪と、ギターと、大量のおはぎが並んでいた。
@show staff confused
st.confused: お茶は……？
* 「全部まとめてお茶会にしましょう」
@aff fu 3
@aff ch 3
@aff ha 3
焼き魚とおはぎと生演奏。史上いちばん豪華なお茶会になった。
* 「次は紙に書いて回しましょう」
@aff ha 4
紙は回った。ただし、字が小さくて誰も読めなかった。
ha.smile: 読めないときは、勘ですわ。
* 一番近くで、もう一度ゆっくり伝える
@aff ge 4
ge.gentle: おお、{n}ちゃんの声はよう聞こえるのう。
ge.smile: で、何時にお花見じゃ？
*end

::g_why 何しに来たんだっけ事件
@bg hall day
@show masaomi normal
雅臣が、廊下の真ん中で立ち止まっている。
ma.normal: ……{n}さん。私は、何をしにここへ来たのだろう。
me.confused: 哲学の話？
ma.confused: いや。部屋を出たときは、たしかに用事があった。
@show fumi smile
fu.smile: そういうときは、戻るといいのよう。
三人で部屋まで戻った。
ma.surprise: 思い出した！
@show masaomi smile
ma.smile: トイレだ。……失礼。
数分後。
ma.confused: ところで、二人はなぜ私の部屋に？
fu.confused: ……なんだったかしら。
* 「お茶を飲みに来たのよ」
@aff ma 5
ma.gentle: そうだったのか。では、とっておきの葉をいれよう。
思いつきの言葉が、いちばんいい用事になった。
* 「次から手の甲に書きましょう」
@aff ma 3
@aff fu 2
翌日、雅臣の手の甲には「紅茶」と達筆で書かれていた。
ma.confused: ……紅茶を、どうするのだったかな。
* 「私も分からないわ」
@aff fu 5
fu.blush: まあ、お仲間ねえ。
三人で廊下を往復して、万歩計だけが喜んだ。
*end

::g_yokkora 「よっこいしょ」選手権
@bg rehab day
@big 第二回　よっこいしょ選手権
立ち上がるときの掛け声の、美しさを競う大会である。
@show genzo smile
ge.smile: どっこい、しょういち！
@show charlie smile
ch.smile: イェーーイ、ロックンロール！
ch.sad: ……腰が。
@show hanako smile
ha.smile: わたくしは声など出しませんわ。
ha.normal: ……ふんぬ。
@se boing
全員が、聞こえないふりをした。
* 華子の「ふんぬ」に一票
@aff ha 3
@aff ge 3
ha.blush: 空耳ですわ！　優勝などいりません！
優勝トロフィー（湯のみ）は、華子の部屋に飾られている。
* 「チャーリー、まず座りましょう」
@aff ch 6
ch.gentle: ……{n}。そういう優しさ、歌にしていいか。
* お手本を見せようとして噛む
@aff ge 2
@aff ch 2
me.smile: よっこら……せ、せ、世界平和！
ge.surprise: 規模がでかい！
*end

::g_same 武勇伝、七回目
@bg terrace day
@se tea
@show genzo smile
ge.smile: これは話したかのう。わしが一晩で蔵を建てた話。
@show soichiro normal
so.normal: ……七回目だ。
ge.smile: そうか、まだ七回か！
so.confused: 前回は「一週間」だった。
ge.normal: 話は育つもんじゃ。
* 初めて聞くように相づちを打つ
@aff ge 6
ge.smile: じゃろ！？　そこで屋根の上から……
蔵は三階建てになり、最後には天守閣がついた。
* 「十回目には、お城になりそうね」
@aff so 4
@aff ge 2
so.gentle: ……記録をつけておこう。教師の性分だ。
* 宗一郎に続きを言ってもらう
@aff so 5
so.normal: 「そこで棟梁が言った。お前は日本一だ、と」
ge.surprise: なんで知っとる！
so.blush: ……嫌でも覚える。友人の話は。
ge.gentle: ……友人、のう。
*end

::g_remote 冷えたリモコン事件
@bg lounge evening
@show charlie confused
ch.confused: 緊急事態だ！　歌番組まであと三分なのに、リモコンがない！
ソファの下、花瓶の中、将棋盤の裏。どこにもない。
@show fumi smile
fu.smile: あら、リモコンなら冷やしておいたわよ。
@se gaan
@big 冷蔵庫
プリンの隣で、リモコンがきんきんに冷えていた。
@show genzo surprise
ge.surprise: じゃあ、わしがさっきまで冷蔵庫に向けとったのは！？
ge.confused: ……ようかんじゃった。
* 「番組は間に合うわ、急いで！」
@aff ch 5
@se karaoke
ch.smile: サンキュー！　冷えたリモコン、握り心地がクールだぜ！
* 「ようかんも冷やしておきましょう」
@aff fu 4
@aff ge 3
fu.smile: そうね。テレビの前に出しっぱなしは、よくないものね。
* ようかんをテレビに向けて押してみる
@aff ge 5
ピッ。なぜかテレビがついた。
ge.surprise: 名品じゃ！！
ちょうど後ろで、華子が本物を押していた。
*end

::g_order 通販まとめ買い事件
@bg entrance day
玄関に、細長い箱が六つ積まれている。
@show staff confused
st.confused: 高枝切りばさみが、六本届きました。
ゆうべのテレビ通販を、全員が別々の部屋で見ていたらしい。
@show masaomi normal
ma.normal: 私は冷静な判断で購入した。二本目が半額だったのでね。
@show hanako normal
ha.normal: わたくし、庭の高い枝が気になっておりましたの。
施設の庭の木は、いちばん高いもので胸の高さである。
* 「お月さまでも取りましょうか」
@aff ma 4
@aff ha 3
ma.gentle: ……君のためなら、試してみる価値はある。
その夜、六本の枝切りばさみが夜空を向いた。
* 「返品の電話、手伝うわ」
@aff ma 5
ma.gentle: 助かるよ。番号の字が小さくてね。
電話の向こうの人と仲良くなり、なぜか七本目が届いた。
* 「干し柿を取る道具にしましょう」
@aff ha 3
@aff fu 4
ふみが柿を吊るし、高枝切りばさみは無事に天職を見つけた。
*end

::g_loupe 虫眼鏡争奪戦
@bg library day
@big 字が、小さい
新しい回覧板は、米粒のような文字で印刷されていた。
@show soichiro normal
so.normal: ……読める。
宗一郎は、腕をいっぱいに伸ばしている。
@show masaomi confused
ma.confused: 君、それは廊下の先まで離れているが。
so.angry: 読めると言った。
@show genzo smile
ge.smile: ここに虫眼鏡が一つだけあるぞい。
三人の目が光った。
* 「私が読んで聞かせるわ」
@aff so 5
@aff ma 3
@aff ge 3
so.gentle: ……君の朗読は、聞きやすい。
回覧板の内容は「次回から文字を大きくします」だった。
* 虫眼鏡を宗一郎に渡す
@aff so 6
so.blush: ……必要ない。だが、断るのも悪い。
虫眼鏡は、夕食まで返ってこなかった。
* 虫眼鏡で源三の頭を照らす
@aff ge 2
ge.surprise: あちちち！　光を集めるな！
*end

::g_photo 記念写真、天井事件
@bg courtyard day
@show charlie smile
ch.smile: 新しいスマホで、全員の記念写真を撮るぜ！
@show fumi smile
fu.smile: はい、チーズ。
一枚目。画面いっぱいの親指。
二枚目。空。
三枚目。チャーリーの鼻の穴。
@se boing
@big 奇跡は起きない
ch.sad: 四十二枚撮って、人間が一人も写ってない……。
@show hanako normal
ha.normal: わたくしの顔は、下から撮るものではございませんのよ。
* 「私が撮るわ」
@aff ch 3
@aff ha 4
@aff fu 3
全員が写った一枚ができた。全員、目をつぶっていた。
それでも、いちばんいい写真として食堂に飾られた。
* 「鼻の写真、いい味が出てるわ」
@aff ch 6
ch.smile: だろ！？　次のアルバムのジャケットにする！
* 画家を呼んだつもりで、みんなでポーズする
@aff ha 3
@aff fu 3
撮影が終わるまで三十分。腰をさする音が、あちこちで鳴った。
*end

::g_radio ラジオ体操、盆踊り事件
@bg garden day
@se notify
庭に、ラジオ体操の音楽が流れる。
@show genzo smile
ge.smile: いっち、に、さん、し！
@show fumi smile
fu.smile: ちょいな、ちょいな。
ふみの動きが、途中から炭坑節になった。
@se karaoke
第一体操が終わるころには、全員が輪になって踊っていた。
@show staff confused
st.confused: あの、これは体操の時間で……。
* 輪に加わる
@aff fu 5
@aff ge 4
fu.blush: まあ上手。{n}さん、手つきがいいわあ。
st.smile: ……じゃあ、私も。
* 「最後の深呼吸だけは、そろえましょう」
@aff ge 3
@aff fu 3
すうー、はあー。
ge.gentle: ……外の空気は、うまいのう。
* 手拍子をもっと速くする
@aff ge 5
ge.smile: まだまだ！　わしの膝はあと三曲いける！
昼には、源三の膝に湿布が三枚増えていた。
*end

::g_brag 体のガタ自慢大会
@bg bath evening
@se don
@big 仁義なき、ガタ自慢
湯上がりの長椅子で、不思議な勝負が始まった。
@show genzo smile
ge.smile: わしの膝は、天気予報ができる！
@show charlie smile
ch.smile: 俺の肩は、三十度までしか上がらないぜ！
ch.confused: ギターは弾ける。そこがロックだ。
@show hanako normal
ha.normal: 低次元ですこと。わたくしは寝返りで音が鳴りますわ。
ge.surprise: 参戦しとる！
* 「全員、優勝！」
@aff ge 3
@aff ch 3
@aff ha 3
拍手をしたら、三人とも肩を押さえた。
* 「元気なところを自慢して」
@aff ha 5
ha.gentle: ……そうですわね。今朝は、花の名前を全部言えましたわ。
ge.smile: わしは朝飯をおかわりしたぞい！
ch.gentle: 俺は、高い声がまだ出る。
* 「先生に診てもらいましょうね」
@aff ge 2
@aff ch 4
ch.sad: 急に現実に戻すなよ、ベイビー。
翌日、三人はおとなしく看護師さんの前に並んでいた。
*end

::g_early 早起き競争
@bg hall morning
@big 誰が一番早起きか
源三は五時、雅臣は四時半に起きると言い張った。
@show genzo smile
ge.smile: 明日は三時に起きちゃる！
@show masaomi normal
ma.normal: では私は、二時に紅茶をいれよう。
翌朝。
@se boing
@show masaomi gentle
二人は前の晩から寝ずに、廊下で向かい合っていた。
ge.confused: ……おはよう。
ma.confused: ……おやすみ。
* 二人に毛布をかける
@aff ma 4
@aff ge 4
二人は仲良く昼まで眠った。勝者は、七時に起きた千代だった。
* 「一緒に朝日を見ましょう」
@aff ma 5
@aff ge 3
ma.gentle: ……悪くない。早起きは、こういうためにあるのだね。
ge.gentle: まぶしいのう。目にしみるわい。
*end

::g_candy 飴ちゃん無限事件
@bg dining day
@show fumi smile
fu.smile: {n}さん、飴ちゃんあげる。
ポケットから一つ。袖から二つ。帽子もないのに頭から一つ。
@show soichiro normal
so.normal: ……さっきから、三十個は出ている。
fu.confused: あら、そんなに？　じゃあ、もう一つ。
@se kira
@big 尽きない
@show hanako smile
ha.smile: ふみさん、その黒飴、わたくしにも少し。
fu.smile: はい、華子さんは三つね。
* 「ひとつ、ください」
@aff fu 5
fu.blush: はいどうぞ。疲れたときに舐めるのよ。
包み紙の裏に、小さく「きょうも元気で」と書いてあった。
* 宗一郎の分をもらって渡す
@aff so 4
@aff fu 2
so.gentle: ……はっか味。私の好みを、知っていたのか。
fu.smile: 先生の顔は、はっかの顔だもの。
* 飴の出どころを調べる
@aff ha 4
ha.normal: 秘密を暴くのはおやめなさいな。
ha.smile: ……と言いつつ、わたくしも気になっておりますの。
エプロンの裏に、ポケットが十二個あった。
*end
`;
