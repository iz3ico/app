/* ===== 西園寺華子ルート：誇り高い人生と、本音を話せる相手 ===== */
SC`
::ha_c1 華子・第1章 辛口の理由
@bg garden day
@bgm memory
@show hanako normal
ha.normal: あら、{n}さん。その襟、左右が違いますわよ。
me.smile: よく見てるのね。
ha.smile: 花の葉一枚の向きを、六十年見てまいりましたもの。
ha.normal: それで？　今日はどの殿方とお約束？
* 「あなたに会いに来たの」
@aff ha 8
ha.surprise: ……わたくしに？
ha.blush: ……ご冗談がお上手ですこと。
ha.gentle: ……お座りになったら。お茶くらい出ますわ。
* 「気になるの？　私の予定」
@aff ha 5
ha.angry: なりませんわ！
ha.blush: ……噂の正確さのために、伺っただけです。
*end
ha.smile: あら、あなた。やはり面白い方ね。

::ha_c2 華子・第2章 一輪の余白
@bg hobby morning
@bgm daily
@cg hanako1
ha.gentle: 今日は一輪だけ、活けてごらんなさい。
me.confused: 一輪？　寂しくないかしら。
ha.smile: 余白も花のうちですわ。
* 思い切って斜めに挿す
@aff ha 8
ha.surprise: まあ……。
ha.gentle: 型にはありません。けれど、花が笑っていますわ。
* 「お手本を見せて」
@aff ha 6
ha.gentle: ……今日は、口でお教えします。
ha.normal: 手は、あなたがお使いなさい。
白い指が、膝の上でそっと重ねられた。
*end
ha.gentle: 教えるのは久しぶりですの。……悪くありませんわね。
@cg off

::ha_c3 華子・第3章 紅葉の下で
@bg garden evening
@bgm memory
@show hanako smile
レジデンスの花展が決まった。華子は総監督、私は一番弟子ということになった。
ha.smile: 紅葉を一枝。水を替えて。花器はそちら。
夕方まで走り回って、ようやく二人で腰を下ろした。
@cg hanako2
ha.gentle: 若いころは、拍手の中にいるのが当たり前でした。
ha.normal: 家元の娘。才女。高嶺の花。……高嶺には、誰も登ってきませんの。
* 「私は登っちゃうわよ。膝が笑っても」
@aff ha 9
ha.surprise: ……。
ha.smile: ふふ。そのお膝で？
ha.blush: ……では、ゆっくり登っていらっしゃい。
* 「寂しかったの？」
@aff ha 8
ha.angry: 寂しいだなんて。
ha.sad: …………少しだけ、ですわ。
*end
ha.gentle: 紅葉が、きれいですこと。
そう言いながら、こちらを見ていた。
@cg off

::ha_c4 華子・第4章 鎧を脱ぐ夜
@bg room night
@bgm memory
@se door
夜更け、華子が訪ねてきた。手には、花切り鋏。
@cg hanako3
ha.sad: ……切れませんの。
ha.sad: 指に力が入らなくて。枝一本、落とせない。
ha.sad: それで舞台を降りました。皆には「飽きた」と申しました。
ha.sad: 弟子の静江さんにも。あの子は怒って、出ていきましたわ。
* 「私が鋏になるわ」
@aff ha 10
ha.surprise: 鋏に？
me.gentle: あなたが「ここ」と言って、私が切る。
ha.sad: ……そんな活け方、流派にはありません。
ha.gentle: ……ありませんけれど。作れますわね。
* 「言えなかったの、苦しかったわね」
@aff ha 10
ha.sad: ……みっともないと、思われたくなくて。
me.gentle: 思わないわよ。
ha.sad: ……泣くのは、化粧を落としてからと決めていますの。
彼女はそっと、紅を拭いた。
* 「静江さんに、手紙を書いたら？」
@aff ha 7
ha.normal: 今さら、どの面下げて。
ha.sad: ……その面を、下げる練習に付き合ってくださる？
*end
ha.gentle: お茶が冷めましたわね。……冷めても、おいしいこと。
@cg off

::ha_c5 華子・第5章 本音
@bg terrace day
@bgm memory
@show hanako angry
ha.angry: 昨日は、ふみさんと随分楽しそうでしたこと。
me.smile: おはぎを丸めてたのよ。
ha.angry: わたくしの鋏になると仰った手で、あんこを。
* 「焼きもち？」
@aff ha 9
ha.surprise: ！
ha.blush: ……そうですわ。焼いております。こんがりと。
ha.sad: 八十近くにもなって、みっともない。
me.gentle: 私は嬉しいけど。
* 「あなたの分も持ってきたわ」
@aff ha 8
ha.blush: ……そういうところですのよ。
ha.gentle: 怒り続けることもできやしない。
*end
ha.gentle: {n}さん。わたくし、あなたの前では、強がりがうまくできませんの。
ha.blush: 困りましたわ。……困ったままで、いたいのです。

::ha_date 華子・夕暮れのデート
@bg courtyard evening
@bgm love
@show hanako smile
ha.smile: 本日はわたくしが、あなたの帯締めを選んで差し上げました。
夕暮れの中庭を、ゆっくり一周。
ha.gentle: 腕を、お借りしても？　……石畳ですので。
* 腕を差し出す
@aff ha 8
ha.blush: ……平らなところに出ましたけれど、まだお借りしますわ。
* 「石畳がなくても、どうぞ」
@aff ha 9
ha.surprise: ……そういう言葉を、どこで覚えていらしたの。
ha.blush: 他の方には、仰らないで。
*end

::ha_final 華子・最終章 ふたり活け
@bg courtyard day
@bgm emotion
感謝祭の受付に、大作が飾られた。華子が指し、私が切り、二人で挿した花。
@show hanako gentle
ha.gentle: 静江さんから電話がありました。「先生の花だ」と。
ha.blush: わたくしは訂正しましたの。「二人の花です」と。
ha.gentle: {n}さん。これからの花も、わたくしと活けてくださいませんか。花ではない時間も、すべて。
* 「ええ。あなたの隣が、私の場所よ」
@flag end_love
ha.surprise: ……二度は、伺いませんわよ。
ha.blush: …………もう一度だけ、仰って。
* 「一番の親友として、喜んで」
ha.gentle: 親友。……生まれて初めて、いただく名前ですわ。
* 「剣山を踏んだわ」
@flag end_comedy
@se gaan
ha.surprise: なぜ床に！？
*end

::ha_love 華子・LOVE END
@bg courtyard day
@bgm emotion
@cg hanako4
@fx hearts
ha.blush: 流派の名を考えましたの。「千華流」。
ha.blush: あなたと、わたくし。……異議は認めません。
――それから。
朝いちばんの花は、二人で切る。
噂好きの彼女が、自分の噂だけは、にこにこと否定しないでいる。

::ha_friend 華子・FRIEND END
@bg hobby day
@bgm daily
@show hanako smile
華子の花の教室が始まった。生徒は十一人。
ha.smile: 一番弟子の{n}さんは、居残りですわ。
me.confused: また？
ha.gentle: 噂話の続きがございますでしょう。お茶も淹れてありますの。

::ha_comedy 華子・COMEDY END
@bg lounge day
@bgm gag
@show hanako angry
足の裏に絆創膏を貼る私の横で、華子の身だしなみ講座が始まった。
ha.angry: 第一条。剣山は踏まない。
ha.smile: 第二条。告白の最中に悲鳴を上げない。
@big 講座は全百二十条。
現在、第十九条。卒業の見込みはない。二人とも、卒業する気がない。

::ha_t1
ha.smile: 聞きました？　雅臣さんが昨日、洗濯室で遭難を。
* 「詳しく」
@aff ha 6
ha.smile: あら、お好きね。わたくしたち、気が合いますわ。
* 「本人の名誉のために黙ってましょう」
@aff ha 4
ha.gentle: ……そうね。あなたのそういうところ、信用できますわ。
*end
::ha_t2
ha.normal: 美しいものを、ひとつ挙げてごらんなさい。
* 「朝の洗いたてのタオル」
@aff ha 6
ha.smile: ……分かりますわ。折り目のあるものは美しい。
* 「あなたの姿勢」
@aff ha 7
ha.blush: ……背筋が、伸びてしまうではありませんか。
*end
::ha_t3
ha.normal: わたくし、嫌いなのは「もう歳だから」という言葉ですの。
* 「私も。歳は口実にしないわ」
@aff ha 7
ha.smile: 同志ですわね。
* 「便利な時もあるわよ」
@aff ha 3
ha.confused: ……重い物を持つ時だけは、認めます。
*end
::ha_t4
ha.gentle: この花の名前、ご存じ？
* 「知らないから教えて」
@aff ha 6
ha.gentle: 吾亦紅。「われもまた紅なり」。地味な花の、精一杯の主張ですわ。
* 適当に「ボサボサ草」
@aff ha 4
ha.surprise: ……ふっ、ふふ。
ha.blush: 笑わせないでくださる？
*end
::ha_t5
ha.smile: ふみさんのお料理は、不思議ですわね。
* 「華子さんもお料理するの？」
@aff ha 5
ha.confused: ……卵を割ることは、できます。三回に二回。
* 「一緒に習いに行きましょう」
@aff ha 6
ha.gentle: あなたと一緒なら、恥をかいても半分ですわね。
*end
::ha_t6
ha.normal: お化粧は、なさる？
* 「紅だけね」
@aff ha 5
ha.smile: では、その紅が映える色を教えて差し上げます。
* 「華子さんに塗ってほしいわ」
@aff ha 7
ha.blush: ……動かないでくださいまし。手元が狂いますから。
*end
::ha_t7
ha.sad: 昔の写真は、あまり見ませんの。
* 「今のあなたが好きよ」
@aff ha 7
ha.surprise: ……まあ。
ha.blush: 写真に撮っておけない言葉ですこと。
* 「いつか一枚、見せて」
@aff ha 5
ha.gentle: ……いつか。あなたになら。
*end
::ha_t8
ha.smile: あの二人、また将棋で揉めていますわ。
* 「平和の証拠ね」
@aff ha 5
ha.gentle: ええ。喧嘩相手がいるというのは、贅沢ですわ。
* 「私たちも何か勝負する？」
@aff ha 6
ha.smile: よろしくてよ。どちらが上品にお煎餅を割れるか。
*end
::ha_s1
ha.smile: お待ちしていた……わけでは、ありませんのよ。
::ha_s2
ha.gentle: お茶が二杯ありますの。偶然ですわ。
::ha_s3
ha.smile: 本日の噂を、三つ仕入れてありますわ。
::ha_n1
@se door
@show hanako gentle
ha.gentle: 花を一輪、お持ちしました。枕元に。
ha.blush: ……わたくしの代わりですわ。
::ha_n2
@se phone
ha.normal: 寝る前の化粧水は、お忘れなく。
ha.gentle: ……声が聞けましたから、切りますわ。
::ha_n3
扉の前に、和紙の一筆箋。「今日のあなたは、合格点でした」
::ha_gift_good
ha.surprise: 花の種……。春に咲くものですわね。
ha.blush: 咲くまで、毎日一緒に水をやるという約束と受け取ります。
::ha_gift_ok
ha.gentle: まあ、気が利きますこと。……ありがとう。
`;
