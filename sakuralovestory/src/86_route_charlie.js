/* ===== 佐伯チャーリールート：音楽への情熱と、諦めなかった夢 ===== */
SC`
::ch_c1 チャーリー・第1章 無許可ライブ
@bg courtyard day
@bgm gag
@show charlie smile
@se karaoke
ch.smile: 花咲レジデンス、調子はどうだぁぁ！
@show staff angry
st.angry: 佐伯さん！　お昼寝の時間です！
ch.surprise: やべっ！　{n}、こっちだ！
* 一緒に逃げる（早歩きで）
@aff ch 7
全力の早歩き。洗濯室に隠れた。
ch.smile: あんた、いい相棒になるぜ。最高じゃないか！
* 「許可、取りに行きましょう」
@aff ch 4
ch.confused: 許可を取ったら、ロックじゃなくなる。
me.normal: 取らないと、次がないわよ。
ch.surprise: ……次。次がないのは、困るな。
*end
ch.gentle: 俺は歌ってないと、自分がどこにいるか分からなくなるんだ。

::ch_c2 チャーリー・第2章 二人だけのリハーサル
@bg karaoke night
@bgm daily
@cg charlie1
ch.smile: 今夜は貸切だ。高橋さんには言ってある。
me.surprise: あなたが？　許可を？
ch.smile: あんたが言うからだろ！
ch.gentle: 一緒に歌ってくれよ。下のパートを頼む。
* 「音を外しても怒らない？」
@aff ch 7
ch.smile: 外れた音は、新しい音だ！
三回目で、声がぴたりと重なった。
ch.surprise: ……おい。今の、鳥肌だ。
* 「歌詞を見せて。本気でやるわ」
@aff ch 8
ch.surprise: 本気で？
ch.gentle: ……そう言ってくれる相手は、久しぶりだ。
手書きの歌詞は、三番だけが白紙だった。
*end
ch.gentle: 最高の夜だろ？
@cg off

::ch_c3 チャーリー・第3章 夕焼けの弦
@bg rooftop evening
@bgm memory
@show charlie normal
屋上ライブの当日。開演前に、彼は何度も咳払いをしていた。
ch.confused: 高い声が、出ない。
@cg charlie2
ch.gentle: 若いころは、二時間叫んでも平気だったんだがな。
ぽろん、とギターが鳴る。
* 「低い声のあなたも、いいわよ」
@aff ch 9
ch.surprise: ……低い声。
ch.smile: キーを下げる。そうか、下げりゃいいんだ！
ch.blush: あんた、天才かよ。
* 「高いところは、私が歌うわ」
@aff ch 8
ch.gentle: ……バンドってのは、そういうもんだったな。
ch.smile: 一人で全部やらなくていいんだ！
* 「今日はやめておく？」
@aff ch 4
ch.angry: 冗談！　客が一人でも、幕は上げる。
ch.gentle: ……けど、心配してくれたのは、ありがとな。
*end
その夕方のライブは、静かなバラードだった。観客は八人。全員が最後まで聴いていた。
@cg off

::ch_c4 チャーリー・第4章 止まった三番
@bg room night
@bgm memory
@se door
夜、ギターを抱えた彼が訪ねてきた。談話室は消灯だという。
@cg charlie3
ch.sad: ジミーって奴がいた。うちのドラムだ。
ch.sad: 「シルバー・フォックスが売れたら、銀髪になってもやろうぜ」って言ってた。
ch.sad: 売れなかった。解散して、俺は一人でドサ回り。あいつは工場勤め。
ch.sad: 十年前、あいつが逝った。……曲の三番を、二人で書く約束だった。
ch.normal: 一人じゃ、どうしても書けねえんだ。
* 「ジミーさんに話すように書いてみたら？」
@aff ch 10
ch.surprise: ……話すように。
ch.sad: 「おい、銀髪になったぜ」……か。
ch.gentle: …………書けそうだ。
* 「書けるまで、隣で聞いてるわ」
@aff ch 9
夜が更けるまで、同じ四小節が何度も鳴った。
ch.gentle: 聴いてる奴がいると、指が逃げないんだな。
* 「三番は、空けたままでもいいんじゃない？」
@aff ch 6
ch.confused: 空けたまま……。
ch.sad: それもロックかもな。だが、俺は埋めたい。あいつの分まで。
*end
@cg off

::ch_c5 チャーリー・第5章 本音
@bg rooftop day
@bgm memory
@show charlie normal
ch.normal: 感謝祭で、三番まで歌う。
me.smile: できたのね。
ch.gentle: ああ。……けど、怖いんだ。
ch.sad: 「自由なチャーリー」は、得意なんだよ。派手な服着て、叫んでりゃいい。
ch.sad: 本気の歌を笑われたら、もう立ち直る時間がねえ。
* 「笑わせないわ。私が一番前にいる」
@aff ch 9
ch.surprise: ……。
ch.blush: そんなこと言われたら、歌詞が一行増えるだろ。
* 「笑われても、アンコールすればいい」
@aff ch 9
ch.smile: ……それ、俺の台詞だぜ！
ch.gentle: 自分で言って、自分で忘れてた。
*end
ch.smile: 人生はアンコールの連続だぜ！
ch.blush: ……次のアンコールは、あんたと迎えたい。

::ch_date チャーリー・夕暮れのデート
@bg terrace evening
@bgm love
@show charlie gentle
ch.gentle: 今日は歌わない。
me.surprise: 具合でも悪いの？
ch.blush: 失礼だな！　……黙ってそばにいるのを、試してるんだ。
三分後、彼の足が拍子を取りはじめた。
* 「鼻歌くらい、いいわよ」
@aff ch 8
ch.smile: 助かった！
流れてきたのは、まだ誰も知らない、やさしい曲だった。
* 一緒に拍子を取る
@aff ch 8
ch.gentle: ……黙ってても、セッションできるんだな。
*end

::ch_final チャーリー・最終章 アンコール
@bg hall night
@bgm emotion
感謝祭の舞台。三番まで歌いきったチャーリーに、客席は一瞬静まり、それから割れんばかりの拍手。
@show charlie smile
ch.sad: ジミー、聞いたかよ。
@show charlie gentle
ch.gentle: アンコールの前に、ひとついいか。{n}、舞台へ。
ch.blush: 次の曲から先は、ずっと俺の隣で聴いてくれないか。
* 「一番近くで、ずっと聴くわ」
@flag end_love
ch.smile: ロックンロール！！
* 「ファン第一号は、譲らないわ」
ch.gentle: ……最高の肩書きだ。会員番号一番、よろしくな。
* タンバリンを構える
@flag end_comedy
ch.surprise: まさか、あんた……！
*end

::ch_love チャーリー・LOVE END
@bg hall night
@bgm emotion
@cg charlie4
@fx hearts
アンコールは、新しい曲だった。題名は「銀色の春」。
ch.smile: 人生はアンコールの連続だぜ！
ch.blush: ……そして今のは、あんたの歌だ。
――それから。
朝の九時、隣で小さく鼻歌が始まる。
ロックに時計はいらないが、二人の朝には、決まった歌ができた。

::ch_friend チャーリー・FRIEND END
@bg karaoke day
@bgm daily
@show charlie smile
@show fumi smile
新生シルバー・フォックスの結成。ボーカル、チャーリー。お茶出し、ふみ。
ch.smile: そしてマネージャー、{n}！
me.smile: 仕事は許可取りね。
ch.gentle: あんたがいるから、俺たちは追い出されないんだ。

::ch_comedy チャーリー・COMEDY END
@bg courtyard day
@bgm gag
@se karaoke
@show charlie surprise
あなたのタンバリンは、天才だった。
@big 新星、花村千代
ch.surprise: 俺より拍手が多いじゃないか！？
取材は来る。サインは求められる。チャーリーは横でコーラスをしている。
ch.smile: ……これはこれで、最高じゃないか！

::ch_t1
ch.smile: ロックって何だと思う？
* 「大きい音？」
@aff ch 3
ch.smile: 半分正解！　残りは、心臓の音だ。
* 「やめないこと」
@aff ch 7
ch.surprise: ……分かってるじゃないか！
*end
::ch_t2
ch.smile: この革ジャン、どうだ？
* 「似合ってる。派手で」
@aff ch 5
ch.smile: 派手は褒め言葉だ！
* 「肩、凝らない？」
@aff ch 4
ch.confused: ……実は、すげえ凝る。内緒だぜ。
*end
::ch_t3
ch.gentle: 昔は地方のキャバレーを回ってた。客は酔っぱらいばっかりさ。
* 「楽しかった？」
@aff ch 6
ch.gentle: 腹は減ってたけどな。毎晩、生きてる感じがした。
* 「よく続けたわね」
@aff ch 6
ch.sad: やめ方を知らなかったんだよ。
ch.smile: 知らなくてよかったぜ！
*end
::ch_t4
ch.smile: 新曲ができた！「血圧ブルース」！
* 「サビは何？」
@aff ch 5
ch.smile: 「上は百四十、下は聞くな」
* 「歌詞が切実ね」
@aff ch 5
ch.gentle: 歌にすりゃ、たいていのことは怖くなくなる。
*end
::ch_t5
ch.normal: なあ、あんたは歌を歌うかい。
* 「お風呂でならね」
@aff ch 5
ch.smile: 最高の会場だ！　残響がいい。
* 「若いころ、合唱をしてたの」
@aff ch 6
ch.surprise: 経験者か！　今度ハモろうぜ。
*end
::ch_t6
ch.gentle: 宗一郎の旦那、俺の歌を「騒音だ」ってよ。
* 「でも、扉は閉めないのよね」
@aff ch 6
ch.surprise: ……そういや、いつも開いてるな。へへっ。
* 「音量を半分にしてみたら？」
@aff ch 4
ch.confused: 半分か。……やさしい歌なら、いけるかもな。
*end
::ch_t7
ch.smile: 指ぬきじゃない、ピックだ。ひとつやるよ。
* 「お守りにするわ」
@aff ch 7
ch.blush: ……そう言われると、照れるだろ。
* 「爪切りに使える？」
@aff ch 3
ch.surprise: ロックの魂で爪を切るな！
*end
::ch_t8
ch.sad: 鏡を見ると、時々びっくりするよ。爺さんがいる。
* 「かっこいい爺さんよ」
@aff ch 7
ch.smile: ……だろ？　知ってた！
ch.blush: 言われるまで、忘れてたけどな。
* 「私も毎朝びっくりしてるわ」
@aff ch 5
ch.smile: 仲間だな！　驚く元気があるうちは、大丈夫だ。
*end
::ch_s1
ch.smile: よう！　一曲いくか？
::ch_s2
ch.gentle: 今はチューニング中だ。喉も、ギターもな。
::ch_s3
ch.smile: あんたの足音は、すぐ分かる。いいリズムだ。
::ch_n1
@se door
@show charlie gentle
ch.gentle: 消灯後だから、囁き声のライブだ。
一番だけ歌って、投げキッスをして帰った。腰をさすりながら。
::ch_n2
@se phone
ch.smile: 寝る前に聴いてくれ。
受話器の向こうで、ギターがぽつりぽつりと鳴った。
::ch_n3
扉にメモ。「明日はいい声が出る予感　C」
::ch_gift_good
ch.surprise: このレコード……！　俺がギターを始めた一枚だぞ！
ch.blush: 一緒に聴こうぜ。針を落とす瞬間まで、隣にいてくれ。
::ch_gift_ok
ch.smile: サンキュー！　ステージ衣装に縫い付けるか！
`;
