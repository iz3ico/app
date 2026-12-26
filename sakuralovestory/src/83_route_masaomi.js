/* ===== 御堂院雅臣ルート：仕事だけだった過去と、いま大切にしたいもの ===== */
SC`
::ma_c1 雅臣・第1章 紳士の散歩
@bg terrace day
@bgm daily
@show masaomi gentle
ma.gentle: やあ、{n}さん。奇遇だね。私は……散歩の途中だ。
me.normal: さっきもそこを通らなかった？
ma.surprise: ……二度目の景色にも、味わいがあるものだよ。
me.smile: どこへ行きたいの？
ma.confused: …………図書室、なのだが。
* 「じゃあ、私も図書室へ行くところ」
@aff ma 7
ma.gentle: そうか。では、エスコートさせてもらおう。
半歩前を歩く彼は、角を曲がるたびに、ちらりとこちらを見た。
ma.blush: ……君の案内の仕方は、実にさりげないね。
* 「反対方向よ」
@aff ma 4
ma.confused: ……なるほど。建物のほうが、ややこしいのだな。
me.smile: そういうことにしておきましょう。
*end
ma.smile: この件は、二人だけの秘密にしてくれるかね。
me.smile: 紅茶一杯で手を打つわ。
ma.smile: 交渉上手だ。では、淹れよう。

::ma_c2 雅臣・第2章 二人の紅茶
@bg terrace day
@bgm love
@se tea
@cg masaomi1
ma.gentle: ダージリンの春摘みだ。まずは、香りから。
me.smile: いい匂い。……お煎餅を持ってきたんだけど。
ma.surprise: 紅茶に、煎餅。
ma.confused: 私の知る作法には、ないね。
* 「作法にないから、楽しいのよ」
@aff ma 8
ma.gentle: ……一理ある。では。
ぱりん、と上品ではない音がした。
ma.smile: これは……困ったな。実に合う。
* 「じゃあ、作法を教えて」
@aff ma 6
ma.smile: いいとも。カップは、こう。小指は立てない。
ma.gentle: ……君は、覚えが早いね。
*end
ma.normal: 現役のころは、紅茶を飲んだ記憶がないのだよ。
me.surprise: こんなに詳しいのに？
ma.gentle: 覚えたのは、辞めてからだ。……会議の合間の冷めたコーヒーが、私の四十年でね。
ma.smile: だから今は、冷める前に飲む。それを誰かと一緒に、というのは……想定外だったが。
@cg off

::ma_c3 雅臣・第3章 午後のワルツ
@bg hall day
@bgm memory
@show masaomi gentle
レジデンスの音楽会。曲はワルツだった。
ma.gentle: {n}さん。一曲、いかがかな。
me.surprise: ダンスなんて、女学校以来よ。
ma.smile: 大丈夫。私は接待で鍛えられている。
* 手を取る
@aff ma 6
@cg masaomi2
@bgm love
ゆっくりと、ゆっくりと。転ばない速さで。
ma.blush: ……おかしいな。接待では、こんなに緊張しなかった。
me.smile: 足を踏んでも、始末書はいらないわよ。
ma.smile: それは助かる。
* 「座ったまま踊りましょう」
@aff ma 8
ma.surprise: 座ったまま？
@cg masaomi2
@bgm love
椅子を向かい合わせて、手と肩だけで拍子を取る。
ma.smile: これは驚いた。……こんな踊り方があるとは。
ma.blush: 膝を気遣ってくれたのだね。私の。
me.gentle: お互いさまよ。
*end
ma.gentle: この曲はね、妻が好きだった。
ma.sad: 一緒に聴きに行く約束を、三度、仕事で破った。
ma.gentle: ……今日は、最後まで聴けた。ありがとう。
@cg off

::ma_c4 雅臣・第4章 肩書きを下ろして
@bg courtyard evening
@bgm memory
@cg masaomi3
夕暮れの中庭で、雅臣は古い名刺を一枚、指にはさんでいた。
ma.sad: 「常務取締役　御堂院雅臣」。これが、私のすべてだった。
ma.normal: 娘の発表会も、妻の誕生日も、「次がある」と思っていた。
ma.sad: 妻の京子が倒れた日も、私は会議室にいた。
me.normal: ……。
ma.confused: つまらない話をした。忘れてくれたまえ。
* 「忘れないわ。あなたの話だもの」
@aff ma 9
ma.surprise: ……。
ma.sad: 君は……取り繕わせてくれないのだね。
ma.gentle: 妻はよく言っていた。「座って、お茶を飲みませんか」と。一度も、座らなかった。
* 「いまは、ちゃんと座ってるじゃない」
@aff ma 8
ma.gentle: ……そうだね。
ma.sad: 遅すぎたが。
me.gentle: お茶は、今日も淹れられるわ。
ma.gentle: ……娘に、淹れてやることはできるな。まだ。
* 「立派に働いたのね」
@aff ma 5
ma.gentle: ありがとう。……そう言ってほしかったのかもしれない。
ma.sad: 立派なだけの男だったがね。
*end
ma.normal: 名刺は、まだ捨てられない。
me.smile: 捨てなくていいのよ。栞にでもなさい。
ma.smile: 栞。……常務も、出世したものだ。
@cg off

::ma_c5 雅臣・第5章 本音
@bg lounge evening
@bgm memory
@show masaomi normal
ma.normal: 古巣から手紙が来た。顧問として戻ってほしい、と。
ma.normal: 東京に部屋も用意するそうだ。
me.surprise: ……行くの？
ma.gentle: 半年前の私なら、迷わなかっただろう。必要とされることが、何より嬉しかった。
ma.confused: ところが今朝は、返事の前に紅茶の葉の残りを数えていた。二人分を。
* 「あなたがしたいほうを選んで」
@aff ma 9
ma.surprise: 引き止めては、くれないのかね。
me.gentle: 引き止めたら、また誰かのための人生になるでしょう。
ma.gentle: ……まいったな。
* 「行かないで。寂しいわ」
@aff ma 8
ma.blush: ……そうか。
ma.gentle: 四十年働いて、そう言われたのは初めてだ。部下は誰も言わなかった。
* 「月に一度くらい、行ってきたら？」
@aff ma 6
ma.smile: 名案だ。ただし、乗り換えで迷う自信がある。
me.smile: 付き添うわよ。
*end
@show masaomi gentle
ma.gentle: 断りの手紙を書くよ。丁寧に、万年筆で。
ma.blush: 私はもう、次の会議より、次のお茶の時間が大切らしい。

::ma_date 雅臣・夕暮れのデート
@bg rooftop evening
@bgm love
@show masaomi gentle
ma.gentle: 屋上の特等席を見つけてね。今日は一度も迷わず来られた。
me.smile: 下見した？
ma.blush: ……三回ほど。
夕日が町を染めていく。
ma.gentle: {n}さん。君と過ごす午後は、なかなか悪くないものだね。
* 「なかなか、なの？」
@aff ma 8
ma.surprise: 言葉のあやだ。
ma.blush: ……とても、良い。これで満足かね。
* 黙って隣に座る
@aff ma 7
二人で、陽が沈みきるまで黙っていた。
ma.gentle: 沈黙が怖くないというのは、いいものだ。
*end

::ma_final 雅臣・最終章 迷わない帰り道
@bg rooftop evening
@bgm emotion
感謝祭の喧騒を抜けて、屋上へ。
@show masaomi gentle
ma.gentle: 来てくれたね。君に、これを。
手書きの館内図。どの場所からも、赤い線が一か所へ伸びている。
ma.blush: 君の部屋だ。……そこへ帰る道だけは、覚えた。
ma.gentle: {n}さん。残りの午後を、私にくれないだろうか。
* 「ええ。喜んで。午後も、朝も」
@flag end_love
ma.surprise: 朝も、かね。
ma.blush: ……欲張りなご婦人だ。
* 「お茶飲み友達として、ずっとね」
ma.gentle: ……ああ。それは、素晴らしい肩書きだ。
* 「その地図、上下が逆よ」
@flag end_comedy
@se gaan
ma.surprise: なんと。
*end

::ma_love 雅臣・LOVE END
@bg rooftop evening
@bgm emotion
@cg masaomi4
@fx hearts
ma.smile: では、帰ろうか。今日は、私が案内する。
ma.blush: 間違えたら、そのぶん長く一緒に歩ける。
――翌年の春。
二人分のカップと、煎餅の缶。
雅臣の娘が訪ねてきて、目を丸くした。「お父さんが、座ってお茶を飲んでる」
ma.gentle: {n}さん。冷める前に、どうぞ。

::ma_friend 雅臣・FRIEND END
@bg terrace day
@bgm morning
@se tea
@show masaomi smile
毎週水曜の午後三時。テラスの席は、二人の指定席になった。
ma.smile: 本日はアッサムだ。煎餅は？
me.smile: もちろん。
ma.gentle: 友人というものを、八十前にして持てるとは思わなかったよ。

::ma_comedy 雅臣・COMEDY END
@bg entrance night
@bgm gag
@show masaomi confused
ma.smile: {n}さん！　この花束を受け取ってくれたまえ！
me.surprise: 雅臣さん、そこ高橋さんよ。
@show staff confused
st.confused: わ、私ですか？
@se gaan
ma.surprise: ……眼鏡を、部屋に忘れた。
@big 花束は、職員一同がおいしく飾りました。
翌日から彼は、眼鏡を三本持ち歩くようになった。三本とも、よく行方不明になる。

::ma_t1
ma.gentle: クラシックは聴くかね。私はモーツァルトが好きでね。
* 「子守唄代わりにちょうどいいわ」
@aff ma 4
ma.smile: それは作曲家への最大の賛辞かもしれないね。
* 「おすすめを一曲教えて」
@aff ma 6
ma.gentle: では、クラリネット協奏曲を。夕方に聴くといい。
*end
::ma_t2
ma.normal: 身だしなみは、相手への敬意だよ。
* 「今日のネクタイ、素敵ね」
@aff ma 6
ma.blush: ……気づいたかね。三十分迷った甲斐があった。
* 「たまにはジャージもいかが」
@aff ma 3
ma.surprise: ジャージ。……君が選ぶなら、試着くらいは。
*end
::ma_t3
ma.gentle: 君は、毎日が楽しそうだね。秘訣はあるのかい。
* 「知らないことを、ひとつやるの」
@aff ma 6
ma.gentle: なるほど。では今日は……煎餅をかじる音に挑戦しよう。
* 「難しく考えないことよ」
@aff ma 4
ma.smile: 難しく考えるのが、私の仕事だったからね。
*end
::ma_t4
ma.confused: この建物は、案内板をもう少し増やすべきではないかね。
* 「今日も迷ったのね」
@aff ma 3
ma.blush: 迷ったのではない。到着が遅れたのだ。
* 「目印を一緒に決めましょう」
@aff ma 6
ma.gentle: 赤い花瓶を右、鯉を左。……覚えやすい。ありがとう。
*end
::ma_t5
ma.gentle: 株価の欄を、つい開いてしまう。もう関係がないのに。
* 「隣の四コマ漫画もおすすめよ」
@aff ma 6
ma.smile: ……ふむ。これは、株より先が読めないね。
* 「長年の癖は、宝物よ」
@aff ma 4
ma.gentle: 癖が宝とは。君の言葉は、たまに効くな。
*end
::ma_t6
ma.normal: 孫に「おじいちゃんは何をしてた人？」と聞かれてね。
* 「なんて答えたの？」
@aff ma 4
ma.confused: 「会議だ」と。孫は「ふうん」と言った。
* 「今は紅茶の人、でいいじゃない」
@aff ma 7
ma.smile: 紅茶の人。……気に入った。
*end
::ma_t7
ma.gentle: 君の意見が聞きたい。この詩の一節、どう思う？
* 率直に「気取ってるわね」
@aff ma 5
ma.surprise: ……はっきり言うね。だが、私もそう思っていた。
* 「あなたの声で読むと、いいわね」
@aff ma 6
ma.blush: ……そういう感想は、心の準備がいる。
*end
::ma_t8
ma.smile: 将棋の相手を頼まれてね。勝ってしまって、拗ねられた。
* 「次は上手に負けるの？」
@aff ma 3
ma.normal: それは相手に失礼だ。拗ねる顔も、楽しみのうちさ。
* 「私にも教えて」
@aff ma 6
ma.gentle: もちろん。まずは、駒を並べるところから。
*end
::ma_s1
ma.gentle: いい午後だね。君が来ると、なおいい。
::ma_s2
ma.smile: 紅茶の葉が新しく届いた。あとで、どうかな。
::ma_s3
ma.gentle: 少し座っていきたまえ。急ぐ用は、お互いないだろう。
::ma_n1
@se door
@show masaomi gentle
就寝前、扉を控えめに叩く音。
ma.gentle: 夜分にすまない。……おやすみを言いに来た。
ma.blush: それと、帰り道を教えてくれるかね。
::ma_n2
@se phone
ma.smile: 今夜は月がいい。君の部屋からも見えるかと思ってね。
me.gentle: 見えてるわ。
ma.gentle: そうか。……では、同じ月だ。
::ma_n3
扉の下に、万年筆の手紙。「明日の三時、湯を沸かしておきます　雅臣」
::ma_gift_good
ma.surprise: この缶は……私の好きな葉ではないか。
ma.blush: 覚えていてくれたのだね。今すぐ、二人分淹れよう。
::ma_gift_ok
ma.gentle: 私に？　ありがとう。大切にするよ。
`;
