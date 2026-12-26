/* ===== 共通ルートと日常 ===== */
SC`
::pro はじまりの日
@bg entrance morning
@bgm morning
@se door
花咲シニアレジデンス。
大理石の床に、朝の光がやわらかくこぼれている。
me.surprise: まあ……。ホテルじゃないの、これ。
@show staff smile
st.smile: お待ちしておりました、{f}{n}様。担当の高橋と申します。
me.normal: {n}でいいわよ。「様」なんて付けられたら、背中がかゆくなるわ。
st.smile: では{n}さん。お荷物はお部屋へ運んでおきますね。
me.smile: ところで、ここには何があるの？　退屈なのは嫌いなのよ。
st.normal: 談話室、食堂、日本庭園、図書室、カラオケルーム……十四の施設がございます。
st.smile: それに、個性豊かな皆さまが。
me.gentle: 個性豊か、ね。いいじゃない。
80歳。新しい住まい。新しい顔ぶれ。
me.smile: 面白そうだわ。
@big 花村千代、80歳。モテ期、開幕。

::d1_am 談話室の二人
@bg lounge day
@bgm daily
高橋さんに案内され、大型談話室へ。
@show genzo smile
ge.smile: おおっ！　新入りさんじゃな！　待っとったぞ！！
me.surprise: まあ、大きな声。
ge.smile: わしは田中源三！　元大工じゃ。歓迎のしるしに、これをやろう。
@se dish
差し出されたのは、プリンのふただった。
me.confused: ……中身は？
ge.surprise: さっき食べてしもうた！
@fx shake
@show masaomi gentle
ma.gentle: 源三さん。初対面のご婦人に、ふたを贈るものではないよ。
ma.smile: 失礼。私は御堂院雅臣。以後、お見知りおきを。
me.normal: ご丁寧にどうも。{f}{n}です。
ma.smile: {n}さん、か。良い名だね。よければ私が館内を案内しよう。
ge.normal: おい雅臣さん。あんた昨日、自分の部屋に戻れんかったじゃろ。
@fx shake
ma.surprise: ……あれは、遠回りを楽しんでいたのだよ。
ge.smile: 三周もか！
ma.blush: ……。
* 「じゃあ、一緒に迷いましょうよ」
@aff ma 6
ma.surprise: 一緒に……迷う？
ma.blush: 君は、面白いことを言うね。……悪くない提案だ。
* 「プリンのほう、詳しく聞かせて」
@aff ge 6
ge.smile: 話が分かる！　三時になったら食堂じゃぞ、{n}ちゃん！
me.smile: もう「ちゃん」なの。
ge.smile: 嫌か？
me.gentle: ……悪くないわね。
* 「二人とも、仲がよろしいのね」
@aff ma 2
@aff ge 2
ma.confused: 良く……は、ないと思うがね。
ge.smile: 大の仲良しじゃ！
*end

::d1_lunch 食堂のふみさん
@bg dining day
@bgm daily
@se dish
お昼は食堂で。窓際の席に座ると、湯呑みがひとつ、そっと置かれた。
@show fumi smile
fu.smile: あらあら、新しい方ねえ。お茶、どうぞ。
me.smile: ありがとう。あなたは職員さん？
fu.gentle: いいえ、わたしも住んでるの。小野寺ふみっていいます。
fu.smile: 昔、給食を作ってたからねえ。つい配っちゃうのよ。
me.normal: 給食の。じゃあ、味にはうるさいんでしょう。
fu.gentle: うるさくはないわよ。……お味噌汁のお出汁が今日は煮干しね。
fu.smile: ところで、うちの庭にいたカマキリがねえ。
me.confused: 急に何の話？
fu.surprise: あら。何の話だったかしら。
* 「カマキリの続き、聞かせて」
@aff fu 6
fu.blush: まあ。聞いてくれるの？　みんな、そこで逃げちゃうのよ。
fu.smile: それはそれは立派なカマキリだったの。
結局、昼休みが終わるまでカマキリの話だった。
* 「お味噌汁、作り方を教えて」
@aff fu 5
fu.smile: あらあら、いいわよ。今度、台所を借りましょうねえ。
* 「お茶、もう一杯いただける？」
@aff fu 3
fu.smile: はいはい。何杯でも。
*end

::d1_pm 図書室の先客
@bg library day
@bgm memory
@se door
午後は、静かな図書室へ。
窓辺で、眼鏡の男性が本を開いていた。
@show soichiro normal
so.normal: ……。
me.smile: こんにちは。何を読んでるの？
so.normal: ……小説だ。
me.smile: どんな？
so.confused: ……別に。
me.normal: 別に、って小説があるの？
so.surprise: ……君は、遠慮がないな。
so.normal: 黒瀬だ。黒瀬宗一郎。
* 「お隣で、私も本を読んでいい？」
@aff so 6
so.normal: ……静かにするなら、構わない。
しばらくして、小さな飴がひとつ、机の上を滑ってきた。
so.blush: ……別に。余っただけだ。
* 「将棋の本もあるのね。指せるの？」
@aff so 5
so.surprise: ……君は、指すのか。
me.smile: 駒の動かし方なら。
so.gentle: ……そうか。なら、いつか。
* 「結末を当ててあげましょうか」
@aff so 1
so.angry: やめてくれ。
so.normal: ……当たったら困る。
*end

::d1_night 一日目の夜
個室の窓から、庭の灯りが見える。
me.gentle: 初日から、濃かったわねえ。
プリンのふた。迷子の紳士。カマキリ。余った飴。
me.smile: ……明日は、何があるかしら。

::d2_am 二日目の騒がしい朝
@bg karaoke day
@bgm gag
@se karaoke
廊下まで響く歌声につられて、扉を開けた。
@show charlie smile
ch.smile: ロックンロォォォル！！
@fx shake
ch.surprise: お？　観客が一人増えたな！　最高じゃないか！
me.surprise: 朝の九時よ。
ch.smile: ロックに時計はいらないだろ？　俺は佐伯チャーリー！
ch.gentle: お嬢さん、名前は？
me.smile: お嬢さんなんて、六十年ぶりだわ。{n}よ。
ch.smile: {n}！　いい響きだ。一曲付き合ってくれ！
* 「よし、歌いましょう！」
@aff ch 6
@se karaoke
ch.surprise: 即答か！　あんた、最高だな！
二人で歌った。点数は四十二点だった。
ch.smile: 点数なんて、ロックには関係ないぜ！
* 「聴くだけなら」
@aff ch 3
ch.gentle: それで十分さ。聴く耳があるってのは、才能だぜ。
* 「サングラス、頭に忘れてるわよ」
@aff ch 2
ch.surprise: これは忘れてるんじゃない。飾ってるんだ！
*end
@hide all
@bg garden day
@bgm memory
ひと息つこうと、日本庭園へ。
@show hanako normal
ha.normal: あら。そこ、踏まないでくださる？
me.surprise: え？
ha.normal: 苔ですわ。三年かけて、ようやくそこまで広がりましたの。
ha.gentle: 西園寺華子と申します。あなたが噂の新入りさんね。
me.confused: もう噂になってるの？
ha.smile: 二日で殿方三人とお話しになったそうじゃありませんか。
me.smile: 四人よ。
ha.surprise: ……まあ。
ha.smile: あら、あなた。なかなか面白い方ね。
* 「あなたとも仲良くなりたいわ」
@aff ha 6
ha.blush: ……ずいぶん、まっすぐおっしゃるのね。
ha.gentle: 考えておいて差し上げますわ。
* 「そのお花、素敵ね」
@aff ha 5
ha.smile: お分かりになる？　侘助ですわ。一輪だから、美しいのです。
* 「噂の出どころは、どなた？」
@aff ha 1
ha.smile: それを言っては、噂の楽しみがなくなりますわ。
*end

::d3_am 三日目、誘いが多すぎる
@bg lounge day
@bgm daily
三日目の朝。談話室に行くと、なぜか全員がこちらを見た。
@show masaomi gentle
@show genzo smile
ma.smile: {n}さん。よければ紅茶でもいかがかな。
ge.smile: {n}ちゃん！　将棋盤を出したぞい！
@show charlie smile
ch.smile: おいおい、屋上で新曲の初公開だろ？
me.surprise: あらまあ。
@hide all
@show soichiro normal
@show hanako smile
@show fumi smile
so.normal: ……図書室に、新刊が入った。それだけだ。
ha.smile: お庭の花を活け替えますの。手が要りますわ。
fu.smile: おはぎを作るのよう。味見してくれる？
me.smile: （これは……モテてるわね？）
@big 人生最後のモテ期、到来。
誰の誘いを受けようか。
* 雅臣の紅茶
@aff ma 7
@hide all
ma.blush: ……そうか。では、とっておきの葉を開けるとしよう。
* 源三の将棋
@aff ge 7
@hide all
ge.smile: よっしゃあ！　手加減はせんぞ！
十分後、源三は「待った」を五回使った。
* 宗一郎の新刊
@aff so 7
@hide all
so.surprise: ……来るのか。
so.blush: ……椅子を、引いておく。
* チャーリーの新曲
@aff ch 7
@hide all
ch.smile: ロックンロール！　あんたが客第一号だ！
* 華子の花
@aff ha 7
@hide all
ha.blush: ……あら。本当にいらっしゃるのね。
* ふみのおはぎ
@aff fu 7
@hide all
fu.smile: あらあら、うれしい。お茶もいれなくちゃ。
*end
こうして、レジデンスでの毎日が始まった。
ここからは自由時間。施設を選んで、会いたい人に会いに行こう。

::route_q 二週間の節目
@bg terrace evening
@bgm love
入居して二週間。夕暮れのテラスで、ひとり考える。
me.gentle: 毎日、誰かと話して、笑って……。
me.blush: この歳になって、夕方が待ち遠しいなんてねえ。
いま、いちばん気になっている人は――。

::day30 感謝祭の朝
@bg hall morning
@bgm menu
三十日目。今日は、花咲レジデンスの感謝祭だ。
@show staff smile
st.smile: {n}さん、入居からひと月ですね。
me.smile: もう？　昨日来たばかりみたいよ。
st.gentle: 夕方には、皆さんの出し物が始まります。
me.blush: ……大事な話も、今日しようかしら。

::day30_pm 感謝祭のひととき
@bg courtyard day
@bgm daily
中庭には屋台が並んでいる。
源三の輪投げ。ふみの豚汁。チャーリーの前売り券（手書き）。
華子の花は受付に。雅臣は案内係なのに地図を見ていた。宗一郎は黙って綿菓子を二本持っている。
me.smile: にぎやかねえ。
……夕方になったら、あの人のところへ行こう。

::morning1
おはよう。窓を開けると、庭の土の匂いがした。
me.smile: 今日は、いい日になりそう。
::morning2
枕元の時計は五時。二度寝をして、起きたら七時だった。
me.confused: 二度寝って、どうしてこんなに美味しいのかしら。
::morning3
@show staff smile
st.smile: {n}さん、朝の体操の時間ですよ。
me.normal: 体操ね。……首だけ参加するわ。
::morning4
廊下の向こうから「わしの靴下がない！」という声が聞こえる。
me.smile: 今日も平和ねえ。
::morning5
鏡の前で、紅を引いてみる。
me.blush: 別に、誰に見せるわけでもないけれど。
::morning6
朝食は焼き鮭。隣の席から「塩が足りん」「足りてます」の応酬。
me.smile: 仲がいいこと。
::morning7
雨上がりの朝。中庭の葉がきらきらしている。
me.gentle: こういう朝は、誰かに教えたくなるわね。
::morning8
館内放送「本日の献立は、肉じゃがです」
me.smile: 朝から夜が楽しみになるなんて、いい暮らしだわ。
::morning9
新聞の星占いは「恋愛運◎　ただし腰に注意」。
me.confused: 両立しなさいってことね。
::morning10
朝の廊下で、みんなが口々に「おはよう」をくれる。
名前を呼ばれるのは、いくつになっても嬉しい。

::lunch1
今日の昼食は、ちらし寿司。
@show fumi smile
fu.smile: 錦糸卵が細いわねえ。作った人、今日は機嫌がいいのよ。
me.smile: そんなことまで分かるの？
::lunch2
@show genzo smile
ge.smile: {n}ちゃん、その唐揚げと、わしの漬物を交換せんか。
me.angry: 釣り合わないにも程があるわ。
ge.surprise: 二切れ付けるぞ！
::lunch3
@show hanako normal
ha.normal: {n}さん、お箸の持ち方がお綺麗ね。
me.surprise: 華子さんが人を褒めるなんて。
ha.blush: お箸を褒めたのです。
::lunch4
@show masaomi gentle
ma.gentle: この味噌汁は、なかなかだ。ブイヨンが効いている。
me.normal: 煮干しよ。
ma.surprise: ……煮干し。
::lunch5
@show soichiro normal
so.normal: ……。
宗一郎が、無言でデザートの杏仁豆腐をこちらに寄せた。
me.smile: いいの？
so.blush: ……甘いものは、別に。
そう言って、名残惜しそうに見ている。
::lunch6
@show charlie smile
ch.smile: カレーの日はロックだ。異論は認めないぜ。
me.smile: 甘口じゃないの、それ。
ch.gentle: 胃に優しいロックもある。
::lunch7
@show fumi gentle
fu.gentle: お代わりする子が多いと、嬉しかったのよねえ。
me.normal: 子？
fu.smile: あらやだ。源三さんのことよ。
::lunch8
食堂はにぎやかだ。「醤油取って」「それソースじゃ」
me.smile: 一人のお昼より、ずっといいわね。

::eve1
@show staff smile
夕方の談話室では、職員さんがお茶を配っていた。
st.smile: {n}さん、すっかりなじまれましたね。
me.smile: 住めば都って、本当ね。
::eve2
夕焼けが庭を染めている。
me.gentle: 明日は誰に会いに行こうかしら。
::eve3
談話室のテレビで相撲中継。源三の声援が誰より大きい。
::eve4
風呂上がりの牛乳を飲みながら、夕涼み。
me.smile: これ以上の贅沢があるかしら。
::eve5
遠くからカラオケの音。サビだけ妙に気合が入っている。
::eve6
ふと見ると、ベンチに忘れ物の老眼鏡が三つ。
me.confused: 三つも。

::night1
日記を開いて、今日のことを思い返す。
me.gentle: 書くことがあるって、幸せね。
::night2
肩に湿布を一枚。
me.smile: よし。明日も戦えるわ。
::night3
窓の外に、細い月。
me.gentle: あの人も、見ているかしら。
::night4
孫から電話。「おばあちゃん、楽しい？」
@se phone
me.smile: 忙しいのよ。モテて。
電話の向こうで、長い沈黙があった。
::night5
早めに布団へ。
眠る前に明日の予定を考えるなんて、遠足の前みたいだ。

::rest1
自分の部屋で、ひと休み。
お茶をいれて、窓の外を眺める。何もしない贅沢。
::rest2
昔のアルバムを開いた。
若い自分が、こちらを見て笑っている。
me.smile: 今のほうが、いい顔してると思うわよ。
::rest3
昼寝をした。起きたら夕方の気配。
me.surprise: 十分のつもりだったのに！
::rest4
部屋に花を飾ってみた。
me.gentle: うん。私の部屋らしくなってきた。

::solo_entrance
玄関ホールには季節の花。面会のご家族が笑いながら帰っていく。
::solo_lounge
誰もいない談話室。将棋盤が途中のまま残されている。
::solo_dining
食堂は仕込みの時間。お出汁のいい香りがする。
::solo_garden
鯉が寄ってきた。
me.smile: あいにく、手ぶらよ。
::solo_courtyard
中庭のベンチで日向ぼっこ。雲がゆっくり流れていく。
::solo_karaoke
ひとりカラオケで一曲。九十一点が出た。誰も見ていないのが惜しい。
::solo_library
静かな図書室。ページをめくる音は、自分の分だけ。
::solo_rehab
ボールに座ってみた。
me.surprise: おっと、おっとっと。
::solo_rooftop
屋上の風が気持ちいい。町が小さく見える。
::solo_bath
湯上がり処でひと休み。体の芯まで、ぽかぽかだ。
::solo_hall
舞台に立ってみる。
me.smile: ……ご清聴、ありがとうございました。
客席は空だ。
::solo_terrace
テラスの椅子で風に当たる。
::solo_hobby
趣味活動室には、作りかけの作品が並んでいる。
`;
