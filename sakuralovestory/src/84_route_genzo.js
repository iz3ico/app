/* ===== 田中源三ルート：人を笑わせる彼の内面、家族と友人の思い出 ===== */
SC`
::ge_c1 源三・第1章 プリンの掟
@bg dining day
@bgm gag
@show genzo smile
ge.smile: {n}ちゃん！　今日のおやつ、プリンじゃぞ！！
me.smile: 聞こえてるわよ。庭まで。
ge.smile: そこでじゃ。さっき「第一回プリン早食い禁止大会」を開くことにした。
me.confused: 禁止？
ge.smile: いちばん長く味わった者が勝ちじゃ！
* 「受けて立つわ」
@aff ge 7
@se dish
ひと匙を三分かけて味わった。
ge.surprise: ぬおお、その手つき……素人じゃないのう！
* 「審判をやるわ」
@aff ge 5
ge.smile: 公平な目じゃな！　頼んだぞい。
源三は開始五秒で完食して失格になった。
*end
@show staff confused
st.confused: 源三さん、また勝手にイベントを……。
ge.smile: がっはっは！　みんな笑っとるから、ええじゃろ！

::ge_c2 源三・第2章 プリン同盟
@bg hobby day
@bgm daily
@cg genzo1
ge.smile: ここに、特製プリンが二つある。
ge.normal: これを分け合う者は、同盟者となる。裏切りは許されん。
me.smile: 大げさね。条件は？
ge.smile: わしの冗談に、一日三回は笑うこと！
* 「面白かったら笑うわ」
@aff ge 8
ge.surprise: 手厳しいのう！
ge.smile: ……じゃが、そのほうがええ。愛想笑いは、分かるでな。
* 「五回でも笑うわよ」
@aff ge 6
ge.smile: 太っ腹じゃ！
ge.gentle: 無理はせんでええぞ。無理して笑う顔は、すぐ分かる。
*end
ふと見ると、源三の手は節くれだって大きい。
me.gentle: 大工さんの手ね。
ge.gentle: 五十年じゃ。今は、プリンの匙より重いもんは持たんがの。
@cg off

::ge_c3 源三・第3章 かんなの音
@bg hobby evening
@bgm memory
@show genzo normal
感謝祭に使う縁台が足りないと聞いて、源三が腕まくりをした。
ge.normal: 職員さんの許可は取った。今度はちゃんと取ったぞい。
@cg genzo2
@se step
しゅっ、しゅっ。かんなの音。薄い木の花が舞う。
冗談が、ひとつも出ない。
ge.gentle: ……すまんの。木を触ると、黙ってしまうんじゃ。
* 「その顔、好きよ」
@aff ge 9
ge.blush: なっ……！
ge.blush: かんなが曲がるじゃろうが！
* 「木の音って、落ち着くわね」
@aff ge 7
ge.gentle: 分かるか。かみさんも、そう言うてな。縁側で聞いとった。
* 「笑いのネタは品切れ？」
@aff ge 4
ge.smile: 在庫は山ほどあるわい！
ge.gentle: ……けど、たまには休ませんとな。
*end
ge.gentle: 持ってみい。角が丸いじゃろ。年寄りが座っても痛くないようにの。
@cg off

::ge_c4 源三・第4章 笑わせ役の夜
@bg terrace night
@bgm memory
眠れず外に出ると、テラスに丸い背中があった。
@cg genzo3
ge.sad: ……お、{n}ちゃんか。いやあ、星の数を数えとった。
me.normal: いくつ？
ge.sad: ……三つで飽きた。
ge.sad: 今日は、かみさんの命日でな。春江という。
ge.sad: あれが逝ってから、家が静かでの。テレビに向かって冗談を言うとった。
ge.sad: 自分で建てた家じゃ。柱の一本まで知っとる。……それが、静かなんじゃ。
* 「今夜は、笑わせなくていいわ」
@aff ge 10
ge.surprise: ……。
ge.sad: そうか。……そうか。
長い時間、二人で黙っていた。鼻をすする音は、聞こえないことにした。
* 「春江さんのこと、聞かせて」
@aff ge 9
ge.gentle: 笑い上戸でのう。わしのつまらん冗談で、涙を流して笑うんじゃ。
ge.sad: あれに鍛えられたから、今も止められん。
ge.gentle: ……久しぶりに、名前を口にしたわい。
* 「ひとつ、私が冗談を言うわ」
@aff ge 7
me.smile: お星さまが三つ。残りは、ほしい人にあげましょう。
ge.smile: ……ひっどいのう！　四十点じゃ！
ge.gentle: ありがとうの。
*end
ge.gentle: 息子は遠くに住んどる。忙しいのに、心配はかけられん。
@cg off

::ge_c5 源三・第5章 本音
@bg hobby day
@bgm memory
@show genzo confused
ge.confused: 息子から葉書が来た。孫が、感謝祭に来たいそうじゃ。
me.smile: いいじゃない。
ge.sad: ……こんなところにおる爺さんを見て、がっかりせんかの。
ge.sad: 棟梁じゃったのに、今はプリンで騒いどるだけじゃ。
* 「騒いでる源三さんに、みんな救われてるのよ」
@aff ge 9
ge.surprise: わしが？
me.gentle: 私もね。初日に、あなたの大声でほっとしたの。
ge.blush: ……そういうことは、先に言わんかい。
* 「縁台を見せてあげればいいわ」
@aff ge 8
ge.gentle: ……そうか。あれは、今のわしが作ったもんじゃ。
ge.smile: 棟梁は、まだ現役じゃな！
* 「面白くない日があってもいいのよ」
@aff ge 8
ge.sad: ……面白くないわしを、誰が相手にするんじゃ。
me.normal: ここにいるでしょう。
ge.gentle: …………敵わんのう、{n}ちゃんには。
*end
ge.smile: よし！　返事を書くぞい。「待っとる」とな！

::ge_date 源三・夕暮れのデート
@bg garden evening
@bgm love
@show genzo smile
ge.smile: デ、デートじゃな！　足がもつれてきたぞい。
me.smile: 落ち着きなさいよ。
池の鯉に麩をやりながら、並んで歩く。
ge.gentle: {n}ちゃんと歩くと、庭が広く見えるのう。
* 「手、つないであげましょうか」
@aff ge 8
ge.blush: て、手ぇ！？　……汗をふくまで待て！
* 「次は何のイベントを企むの？」
@aff ge 7
ge.smile: 二人だけの月見じゃ。参加者は、もう締め切った。
*end

::ge_final 源三・最終章 縁側の約束
@bg garden evening
@bgm emotion
祭りの端に、源三の作った縁台が置かれている。孫を見送った彼が、隣を叩いた。
@show genzo gentle
ge.smile: 孫がな、「じいちゃん、楽しそうじゃ」と言うて帰ったわい。
ge.gentle: なあ、{n}ちゃん。わしはもう一度、縁側のある暮らしがしたい。
ge.blush: 家は建てられんが、この縁台でええ。……隣に、座っとってくれんか。
* 「ずっと座ってるわ。あなたの隣に」
@flag end_love
ge.surprise: ほ、ほんまか！？
* 「茶飲み友達の指定席ね」
ge.gentle: ……指定席か。ええのう。
* 「座布団にプリンが置いてあるけど」
@flag end_comedy
@se gaan
ge.surprise: わしのとっておき！　踏むなあああ！
*end

::ge_love 源三・LOVE END
@bg garden evening
@bgm emotion
@cg genzo4
@fx hearts
ge.blush: 千代ちゃ……いや、{n}ちゃん。名前が先に出てしもうた。
ge.smile: わしはな、今日から笑わせる相手を一番に決めたぞい。
――それから。
夕方の縁台には、プリンが二つと、かんなの削りくず。
笑う日もある。黙る日もある。どちらの日も、彼は隣にいる。

::ge_friend 源三・FRIEND END
@bg lounge day
@bgm daily
@show genzo smile
プリン同盟は、今や会員十二名の大組織になった。
ge.smile: 副会長の{n}ちゃんから、ひとこと！
me.smile: プリンは一人一個まで。
ge.surprise: 会長への宣戦布告じゃ！
笑い声が、今日も廊下まで響く。

::ge_comedy 源三・COMEDY END
@bg hall day
@bgm gag
@show genzo smile
ge.smile: ただいまより「源三爆笑一代記」を上演する！
me.confused: 許可は？
ge.smile: 今から取る！
@se gaan
@show staff angry
st.angry: 源三さん！！
@big 上演時間、三時間。
観客の九割が寝た。最後まで起きていたあなたは、伝説の客と呼ばれている。

::ge_t1
ge.smile: なぞなぞじゃ。年を取るほど若くなるもんは、なーんじゃ。
* 「降参」
@aff ge 5
ge.smile: 昔の写真じゃ！　がっはっは！
* 「あなたの悪ふざけ」
@aff ge 6
ge.surprise: 一本取られた！
*end
::ge_t2
ge.normal: 将棋で大事なのは、何じゃと思う？
* 「楽しむこと」
@aff ge 6
ge.smile: それじゃ！　宗一郎さんに聞かせてやりたいわい。
* 「待ったをしないこと」
@aff ge 3
ge.confused: 耳が遠くなったかのう。
*end
::ge_t3
ge.smile: 椅子のがたつき、直してやったぞい。
* 「頼りになるわ」
@aff ge 6
ge.blush: よせやい。朝飯前じゃ。実際、朝飯前にやった。
* 「接着剤がはみ出てるわよ」
@aff ge 4
ge.surprise: 目がええのう！　……手直しじゃ。
*end
::ge_t4
ge.normal: 雅臣さんはのう、気取っとるが、ええ男じゃ。
* 「仲がいいのね」
@aff ge 4
ge.smile: 迷子を三回拾うた仲じゃ。
* 「あなたも、ええ男よ」
@aff ge 7
ge.blush: ……聞こえん！　もう一回！
*end
::ge_t5
ge.gentle: 若いころは、弟子に怒鳴ってばかりじゃった。
* 「想像できないわ」
@aff ge 5
ge.gentle: 怒鳴った晩は、眠れんでな。それで冗談を覚えた。
* 「きっと慕われてたわね」
@aff ge 6
ge.smile: 今でも年賀状が来るぞい。字が下手でのう。
*end
::ge_t6
ge.smile: 明日は「勝手に七夕」をやる！
* 「十二月よ」
@aff ge 4
ge.smile: じゃから勝手に、なんじゃ！
* 「短冊、書いておくわ」
@aff ge 6
ge.gentle: ……何を書くんじゃ。
me.smile: ないしょ。
*end
::ge_t7
ge.confused: 医者に、プリンは一日一個と言われた……。
* 「守りましょう。長く食べられるように」
@aff ge 6
ge.gentle: 長く、か。……{n}ちゃんと食べる分を残さんとな。
* 「大きい一個にすれば？」
@aff ge 5
ge.surprise: 天才がおった！　……看護師さんに相談じゃ。
*end
::ge_t8
ge.gentle: ここに来てすぐは、誰も笑わんでのう。
* 「それであなたが？」
@aff ge 7
ge.gentle: 一人笑わせたら、二人になる。気づいたら、にぎやかになっとった。
* 「今は大成功ね」
@aff ge 5
ge.smile: まだまだじゃ。宗一郎さんを腹の底から笑わせとらん。
*end
::ge_s1
ge.smile: 来たな！　ちょうど退屈しとったところじゃ。
::ge_s2
ge.smile: {n}ちゃん、わしの新作のくしゃみを聞くか？
::ge_s3
ge.gentle: 今日はのんびりじゃ。こういう日もええのう。
::ge_n1
@se door
@show genzo smile
ge.smile: 夜分に失礼！　プリンの出前じゃ！
me.confused: 夜は禁止でしょう。
ge.gentle: ……空の容器じゃ。顔を見る口実じゃよ。
::ge_n2
@se phone
ge.gentle: 寝とったか？　……いや、声が聞きたかっただけじゃ。おやすみの。
::ge_n3
扉の前に、木を削った小さな鳥が置いてあった。尻尾が少し曲がっている。
::ge_gift_good
ge.surprise: こ、これは！　とっておきプリンじゃと！？
ge.blush: ……半分こじゃ。全部は、もったいのうて食えん。
::ge_gift_ok
ge.smile: わしにくれるんか！　家宝にするぞい！
`;
