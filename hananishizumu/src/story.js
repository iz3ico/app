// ===== 物語 =====  章ごとの登場人物・調べた時の文・出来事。進行は G.f（フラグ）だけで管理する
// 章: 0 プロローグ / 1 最初の花 / 2 普通の日常 / 3 花が増える / 4 おかしな日常 / 5 崩れていく世界 / 6 本当の姿
const F=()=>G.f, fl=()=>G.world==='flower', find=id=>ents.find(e=>e.id===id);
const npc=(id,who,x,o={})=>{const e={npc:1,id,who,x,y:o.y??MAPS[G.map].floor,dir:-1,t:rnd(5),flash:0,...o};ents.push(e);return e};
const item=(id,it,x,y)=>{const e={item:it,id,x,y:y??MAPS[G.map].floor,flash:0,t:0};ents.push(e);return e};
const gone=e=>{ents=ents.filter(q=>q!==e)};
const FR_='友人';

/* ---- 調べた時の文 ---- */
const LOOK={
 room:{
  clock:{fl:['目覚まし時計だ。針は、七時五分を指している。'],dr:['目覚まし時計だ。もう、鳴り終わっている。'],real:['時計は、止まっていた。']},
  window:{fl:['……花が、街をのみこんでいる。'],3:['花が増えている。屋根も、道も、もう見えない。'],5:['窓の外は、一面の花だ。\nガラスのすぐ向こうまで、迫っている。'],6:['……外が、やけに明るい気がする。'],dr:['普通の街並み。普通の空。'],4:['いつもの景色だ。\n……雲が、動いていない。'],real:['朝の光。\n花は、どこにも咲いていない。']},
  photo:{fl:['写真立て。\nガラスが曇っていて、よく見えない。'],dr:['友人と撮った写真だ。\nもうひとり、端に誰かの肩が写っている。'],real:['三人で写った写真。\n……みんな、笑っている。']},
  shelf:{fl:['本が並んでいる。\nどの本も、文字がにじんで読めない。'],dr:['好きな本ばかりだ。\n一冊ぶんだけ、すき間があいている。'],real:['本棚の下に、開けていない封筒がたまっている。']}},
 front:{
  post:{fl:['郵便受けから、つるがあふれている。'],dr:['自分の家の郵便受け。今日は何も届いていない。'],4:['郵便受けは空っぽだ。\n……何か、たまっていた気がするのに。'],real:['郵便受けに、メモが何枚も入っている。\n『連絡ください』『心配しています』\n……友人の字だ。']},
  sakura:{fl:['桜……だった木だ。\n花の色が、濃すぎる。'],dr:['庭の桜が、きれいに咲いている。'],4:['桜は満開のまま、一枚も散っていない。'],real:['桜の木に、葉はない。\nまだ、冬だった。']},
  neighbordoor:{fl:['隣の家だ。\n扉のすき間から、根がのびている。'],dr:['隣の家だ。'],real:['隣の家だ。中に、人の気配はない。']},
  vending:{fl:['自動販売機だ。\n明かりだけが、まだついている。'],dr:['あたたかいココアを買った。\n……甘い。'],real:['自動販売機の明かりが、まぶしい。']}},
 crossing:{
  signpost:{fl:['進入禁止の標識。\nもう、守る人もいない。'],dr:['いつもの交差点だ。\n車の音が、遠くに聞こえる。'],4:['交差点。\n……ここに立つと、なぜか雨のにおいがする。'],real:['標識の足もとに、小さな花束が置かれている。\nずっと前から、あったものだ。']},
  bookshop:{fl:['古書店の扉は、花でふさがっている。'],dr:['『本日定休日』の札がかかっている。'],real:['古書店には、明かりがついていない。']}},
 shotengai:{
  bookwin:{fl:['本の山から、芽が出ている。'],dr:['新刊がならんでいる。'],4:['ならんでいる本の題名が、どれも同じだ。']},
  bakery:{fl:['パン屋だ。\n甘いにおいがする。……花のにおいだ。'],dr:['焼きたてのパンのにおいがする。']},
  clockpole:{fl:['時計は止まっている。七時五分。'],dr:['時計の針は、ゆっくり進んでいる。'],4:['時計の針が、ゆっくり、戻っている。\n……見まちがいだ。']},
  florist:{fl:['花屋の花だけが、枯れている。'],dr:['色とりどりの花が、行儀よくならんでいる。']},
  koban:{fl:['交番だ。中で、何かが光っている。'],dr:['交番だ。\n……なんとなく、早足になる。'],4:['交番の掲示板に、紙が貼られている。\n字を読もうとすると、頭が痛くなる。']}},
 cafe:{
  table:{fl:['テーブルに、皿がふたつ残っている。\nもう、冷たくなっている。'],dr:['窓ぎわの席だ。']},
  counter:{fl:['カップの中から、花が咲いている。'],dr:['コーヒーのいいにおいがする。']}},
 park:{
  bench:{fl:['ベンチに、花びらが積もっている。\n誰かが座っていた形に、くぼんでいる。'],dr:['ここに座って、よく話をした。\n……誰と、だったろう。']},
  bench2:{fl:['ベンチだ。座る気には、なれない。'],dr:['日なたのベンチ。あたたかい。']},
  fountain:{fl:['噴水の水は、うすい桃色をしている。'],dr:['水の音が、気持ちいい。']},
  swing:{fl:['風もないのに、ぶらんこが揺れている。'],dr:['ぶらんこだ。懐かしい。']},
  sand:{fl:['砂場に、小さなバケツが落ちている。'],dr:['誰かの作った砂の山が、残っている。']},
  flowerbed:{fl:['花壇の花だけが、ふつうの大きさだ。'],dr:['花壇の花は、よく手入れされている。']}}
};
const lookText=(m,id)=>{const L=LOOK[m]?.[id];if(!L)return null;return G.world==='real'?L.real:L[G.ch]||(fl()?L.fl:L.dr)};
/* ---- 記憶の断片 ---- */
async function memory(rows,draw){cine=1;Snd.sfx('glitch');glitch=.35;Snd.bgm(null,.5);await tween(.6,k=>sepia=k);memo=draw;for(const s of rows)await(Array.isArray(s)?say(s[0],s[1],{pitch:300,...(s[2]||{})}):say(s,{pitch:300}));memo=null;Snd.sfx('glitch');glitch=.3;await tween(.5,k=>sepia=1-k);cine=0;setMusic()}
const MEM={
 rain(c){c.fillStyle='rgba(60,54,70,.85)';c.fillRect(0,22,W,106);c.fillStyle='#8a8494';c.fillRect(0,104,W,24);for(let i=0;i<5;i++){c.fillStyle='#c8c0c4';c.fillRect(110+i*36,110,18,5)}c.fillStyle='#d8d0d0';for(let i=0;i<60;i++){const x=(i*53+T0*30)%W,y=24+(i*37+T0*230)%100;c.fillRect(x|0,y|0,1,5)}
  c.fillStyle='#f2ece4';const x=196,y=104;for(let i=0;i<13;i++)c.fillRect(x-20+i*1.4|0,y-i*.8|0,40-i*2.8|0,1);c.fillStyle='#4a4250';c.fillRect(x+12,y-2,14,1)},
 back(c){c.fillStyle='rgba(248,236,214,.8)';c.fillRect(0,22,W,106);person(c,'loved','back','walk',T0*4|0,W/2+26,120,1);person(c,'hero','back','idle',0,W/2-26,120,1)},
 door(c){c.fillStyle='rgba(50,44,58,.9)';c.fillRect(0,22,W,106);c.fillStyle='#2a2430';c.fillRect(W/2-22,34,44,94);c.fillStyle='#6a5a52';c.fillRect(W/2-19,37,38,91);c.fillStyle='#f6e8c8';c.fillRect(W/2-19,125,38,3);c.fillStyle='#d8c08a';c.fillRect(W/2+12,82,3,4);person(c,'hero','back','idle',0,W/2-58,127,1)},
 friend(c){c.fillStyle='rgba(248,236,214,.8)';c.fillRect(0,22,W,106);c.fillStyle='#c8b49a';c.fillRect(W/2-4,30,6,98);person(c,'friend','side','idle',T0*1.5|0,W/2-34,124,1);person(c,'hero','side','idle',0,W/2+40,124,-1,{sit:9})}
};

const STORY={
has(m,id){if(m==='cafe'&&id==='seat')return G.ch===2&&!F().ate;if(m==='room'&&id==='bed')return true;return!!lookText(m,id)},
parkDone(){const f=F();return G.ch===3?!!f.key3:G.ch===4?!!(f.mA&&f.mB&&f.mD):true},
mark(){const f=F(),c=G.ch,gate={x:240,y:340,up:0};if(G.map!=='park')return null;if(this.parkDone())return gate;const it=ents.find(e=>e.item);if(it)return{x:it.x,y:it.y,up:26};if(c===4&&!f.mB){const e=find('friend');if(e)return{x:e.x,y:e.y,up:52}}if(c===3&&!f.surround&&!ents.some(e=>e.kind))return{x:240,y:226,up:0};return null},
hint(){const f=F();if(G.map==='park'){if(this.parkDone())return'下の出口から、公園を出る';if(G.ch===3&&!f.surround)return ents.some(e=>e.kind)?'化け物を倒す':'公園の奥へ進む'}switch(G.ch){
 case 0:return!f.win?'窓の外を調べる':'外へ出て、右へ進む';
 case 1:return!f.k1?'右へ進む':!f.looked?'商店街の様子を見に行く':'家に帰って、ベッドを調べる';
 case 2:return!f.meet?'交差点で友人に会う':!f.bread?'商店街でパンを買う':!f.ate?'喫茶店に入る':'家に帰って、ベッドを調べる';
 case 3:return!f.block3?'街へ出て、右へ進む':!f.surround?'公園を通り抜ける':!f.key3?'落ちているものを調べる':'家に帰って、ベッドを調べる';
 case 4:return!f.meet4?'交差点で友人に会う':!f.mB?'公園のベンチで友人と話す':!(f.mA&&f.mD)?'公園で、気になるものを調べる':!f.stranger?'公園を出る':'家に帰って、ベッドを調べる';
 case 5:return!f.k5b?'右へ進む':!f.police?'商店街の奥へ進む':!f.k10?'家へ逃げる':'家へ帰って、ベッドを調べる';
 default:return G.world==='real'?(G.map==='room'?(f.sawFriend?'ベッドのそばを調べる':'部屋を見る'):'家に帰る'):'右へ進む'}},
sound(){const m=G.map,inr=MAPS[m].indoor;if(G.world==='real')return['truth',inr?'clock':'real'];if(G.world==='flower'){if(G.ch===6)return['last',inr?'flowerIn':'flower'];if(G.ch===5&&F().police&&!inr)return['chase','flower'];return[G.ch>=3?'flower2':'flower',inr?'flowerIn':'flower']}
 return[G.ch===4?'odd':'daily',m==='cafe'?'cafe':inr?'dreamIn':G.time==='night'?'clock':'dream']},

/* ---- 配置 ---- */
spawn(m){const f=F();
 if(G.ch===2&&f.bye)G.time=m==='room'?'night':'evening';if(G.ch===4&&f.stranger)G.time=m==='room'?'night':m==='front'?'evening':'day';
 if(G.world==='real'){if(m==='room'){const seen=[...new Set(G.kills.filter(k=>k!=='friend'))].slice(0,7),X=[[62,180],[292,162],[128,196],[330,186],[232,198],[172,158],[100,160]];ents.push({lie:1,who:'friend',id:'fr',x:206,y:176,dir:1,flash:0,t:0});seen.forEach((w,i)=>ents.push({lie:1,who:w,x:X[i][0],y:X[i][1],dir:i%2?-1:1,flash:0,t:0}))}return}
 if(fl()){
  if(m==='front'){if(G.ch===0)addE('m5',96,{range:999,dmg:0,keep:62,sp:26,inv:1,calm:1,hide:1,id:'far5'});
   if(G.ch===3&&!f.e3a)addE('m3',300,{dmg:0,id:'e3a',range:220});if(G.ch===3&&!f.e3b)addE('m6',505,{id:'e3b'});
   if(G.ch===3&&f.key3&&!f.e3z)addE('m5',330,{id:'e3z',dir:1});
   if(G.ch===5&&!f.e5a&&!f.police)addE('m9',330,{id:'e5a'});if(G.ch===5&&!f.e5c&&!f.police)addE('m4',540,{id:'e5c'});
   if(G.ch===6&&!f.g1)addE('m3',430,{dmg:0,id:'g6',inv:1,range:999,human:'police'})}
  if(m==='crossing'){if(G.ch===3&&!f.e3c)addE('m7',330,{id:'e3c'});if(G.ch===5&&!f.k5b&&!f.police)addE('m1',430,{id:'k5b',hp:5,max:5,human:'neighbor',still:1});
   if(G.ch===5&&f.police&&!f.k10)addE('m10',250,{id:'k10',solid:1,range:260});if(G.ch===5&&f.police)this.police([740,775],1);
   if(G.ch===6)addE('m1',470,{id:'last',human:'friend',still:1,inv:1,dmg:0})}
  if(m==='shotengai'){if(G.ch===1){addE('m3',716,{dmg:0,range:0,inv:1});P.lim=[8,590]}if(G.ch===3)P.lim=[8,590];if(G.ch===5&&!f.police){addE('m8',720,{still:1,dmg:0});addE('m8',748,{still:1,dmg:0});addE('m8',776,{still:1,dmg:0})}else if(G.ch===5)this.police([P.x+150,P.x+185],1)}
  if(m==='cafe'&&G.ch===5&&!f.cafek)addE('m2',318,{id:'cafek',dmg:0,range:120});
  if(m==='front'&&G.ch===5&&f.police)this.police([700,740],1);
  if(m==='park'&&f.surround&&!f.key3)item('key','key',240,232);
  return}
 // 日常
 const o=G.ch===4,ev=G.time!=='day';
 if(m==='front'&&!ev)npc('neighbor','neighbor',o?232:252,{dir:o?1:-1,fix:o});
 if(m==='crossing'){if(G.ch===2&&!f.meet)npc('friend','friend',430);if(G.ch===4&&!f.meet4)npc('friend','friend',330);if(G.ch===4&&f.mA&&f.mB&&f.mD){npc('suitm','suitm',210);npc('suitw','suitw',240)}if(G.ch===2&&!ev)npc('kid','kid',150,{dir:1})}
 if(m==='shotengai'){if(!ev||G.time==='evening'){npc('baker','baker',228);npc('florist','florist',372,{dir:1});}if(G.ch===2&&f.ate&&!f.bye)npc('friend','friend',586,{dir:-1})}
 if(m==='cafe'){npc('master','master',330,{sit:0});if(G.ch===2&&f.bread&&!f.ate)npc('friend','friend',222,{fix:1,sit:7})}
 if(m==='park'){if(G.ch===2)npc('kid2','kid',120,{y:290,dir:1});if(G.ch===4&&f.meet4&&!f.stranger)npc('friend','friend',160,{y:176,dir:1});if(G.ch===4&&f.mB&&!f.mA)item('mA','f5',240,190);if(G.ch===4&&f.mB&&!f.mD)item('mD','f5',372,292)}
},
police(xs){const hold=G.map==='crossing'&&!F().k10;for(const x of xs)addE('m8',x,{sp:74+rnd(8),range:999,awake:1,minx:hold?476:null})},
roomDraw(c,w){if(w==='flower'){const n=G.ch>=6?G.kills.length:G.kills.filter((_,i)=>1).length;const X=[206,62,292,128,330,232,172,100,260,150];for(let i=0;i<Math.min(n,10)&&G.ch>=1;i++)if(G.ch>1)stamp(c,i%3?'ground1':'bush0',X[i],[180,186,166,198,190,200,162,166,188,174][i])}
 if(w==='flower'&&this.pillReady()&&!P.lie){stamp(c,'pill',76,116);if(Math.sin(T0*3)>.5){c.fillStyle='#fff';c.fillRect(80,105,1,3);c.fillRect(79,106,3,1)}}
 if(w==='real'){stamp(c,'pill',119,117);c.fillStyle='#b9c0d4';c.fillRect(124,110,6,7);c.fillStyle='#7d86a4';c.fillRect(124,112,6,1);c.fillRect(124,114,6,1);c.fillStyle='#d6dcea';c.fillRect(110,113,5,3)}
 if(!F().weapon||w!=='flower'){c.fillStyle=w==='flower'?'#a583b4':w==='real'?'#4a5068':'#7a90c4';for(let i=0;i<24;i++)c.fillRect(374-i*.12|0,146-i-2,2,1);if(w!=='flower'){c.fillStyle=w==='real'?'#3c4260':'#9db9e6';c.fillRect(371,128,4,12);c.fillStyle='#54475c';c.fillRect(370,121,3,2)}}},
pillReady(){const f=F();return[1,3,5].includes(G.ch)&&((G.ch===1&&f.looked)||(G.ch===3&&f.key3)||(G.ch===5&&f.k10))},

/* ---- 出入口 ---- */
async gate(m,id){const f=F(),c=G.ch;
 if(G.world==='real'){if(m==='front'&&id==='right')return'……帰らなければ。';if(m==='crossing'&&id!=='left')return'……帰らなければ。';if(m==='room')return'……どこへも、行けない。';return null}
 if(m==='room'){if(c===0&&!f.win)return'外が、静かすぎる。\n先に、窓の外を見てみよう。';if(c===0&&!f.weapon){await lines('……外に出て、確かめないと。','玄関に立てかけてあった細長い棒を、\n持っていくことにした。');f.weapon=1;Snd.sfx('shine');return null}
  if(this.pillReady())return'今日はもう、外に出たくない。';if(c===2&&f.bye)return'もう夜だ。休もう。';if(c===4&&f.stranger)return'……外には、出たくない。'}
 if(m==='front'&&id==='door'){if(c===0)return'まだ戻れない。\n何が起きているのか、確かめたい。';if(c===1&&!f.looked)return'もう少し、街の様子を見ておきたい。\n商店街のほうまで行ってみよう。';if(c===3&&!f.key3)return'まだ帰れない。\n……ここに、出口があるはずだ。';if(c===5&&!f.k10)return'まだ帰れない。';if(c===6)return'……戻っても、同じ朝が来るだけだ。';if(c===2&&!f.bye)return'まだ昼だ。もう少し外にいよう。';if(c===4&&!f.stranger)return'友人が待っている。'}
 if(m==='front'&&id==='right'){if(c===2&&f.bye)return'もう帰ろう。';if(c===4&&f.stranger)return'……今日はもう、帰ろう。';if(c===5&&f.k10)return'……早く、家へ。';if(c===3&&f.key3)return'もう、帰ろう。'}
 if(m==='crossing'){if(id==='park'){if(c===1)return'公園の入口は、つるでふさがれている。';if(c===3&&f.key3)return'もう、あそこには行きたくない。';if(c===3&&!f.block3){return null}if(c===4&&!f.meet4)return'先に、友人に会いに行こう。';if(c===4&&f.stranger)return'……今日はもう、帰ろう。';if(c>=5)return'公園は、完全に花に沈んでいる。'}
  if(id==='right'){if(c===2&&!f.meet)return'友人と待ち合わせをしている。';if(c===2&&f.bye)return'もう帰ろう。';if(c===4)return'今日は、そっちには行かない。';if(c===3)return'花が道をふさいでいる。';if(c===5&&!f.k5b)return'……先へ進めない。';if(c===5&&f.police)return'戻れば、捕まる。'}
  if(id==='left'&&c===5&&f.police&&!f.k10)return'……ふさがれている。'}
 if(m==='shotengai'&&id==='cafe'){if(c===1)return'扉が、内側から花に押さえられている。';if(c===2&&!f.bread)return'先に、パンを買っていこう。';if(c===2&&f.ate)return'また明日、来よう。';if(c===5&&f.police)return'……逃げないと。'}
 if(m==='shotengai'&&id==='left'&&c===2&&f.meet&&!f.ate)return'友人が、喫茶店で待っている。';
 if(m==='park'){if(c===3&&!f.key3)return f.surround?'道の真ん中で、何かが光っている。\nまだ、行けない。':null;if(c===4&&!(f.mA&&f.mB&&f.mD))return f.mB?'公園の中で、花びらが光っている。\nまだ、行けない。':'ベンチで、友人が待っている。'}
 return null},

/* ---- 調べる・話す ---- */
async look(m,id,e){const f=F(),c=G.ch;
 if(e&&e.npc)return this.talk(id,e);
 if(m==='room'&&id==='bed')return this.bed();
 if(m==='room'&&id==='window'&&c===0&&!f.win){cine=1;await panTo(178,.3);await lines('カーテンを開けた。');shake=2;Snd.garble(.1,1.2);await lines('道路に、植物が生い茂っている。','建物に、見たこともない\n大きな花が咲いている。','……遠くに、誰か立っている。');Snd.garble(.14,1);await lines('人、だろうか。');f.win=1;cine=0;panBack();return}
 if(m==='room'&&id==='photo'&&c===4&&!f.mC)return this.memC();
 if(m==='room'&&G.world==='real'&&id!=='bed'){return lines(...LOOK.room[id].real)}
 if(m==='shotengai'&&id==='clockpole'&&c===1&&!f.looked)return this.lookedEv();
 if(id==='key'){cine=1;Snd.sfx('shine');bigItem={n:'key',t:0};gone(e);await lines('化け物のいた場所に、\n小さなものが落ちていた。','白い花の、キーホルダー。','……友人が持っていたものと、よく似ている。');await wait(.5);await lines('同じものなんて、いくらでもある。','……もう、帰ろう。');bigItem=null;f.key3=1;cine=0;save('auto');return}
 if(id==='mA'){gone(e);await memory(['雨の日だった。','交差点に、人が集まっていた。','道の真ん中に、白い傘が落ちていた。','見覚えのある、傘だった。','……その先が、思い出せない。'],MEM.rain);f.mA=1;return this.memDone()}
 if(id==='mD'){gone(e);await memory(['玄関のチャイムが、鳴っている。',['───','ねえ、いるんでしょ？',{slow:1}],['───','ごはん、ここに置いとくから。',{slow:1}],'何日も、何日も。','……あれは、友人の声だった。'],MEM.door);f.mD=1;return this.memDone()}
 if(m==='cafe'&&id==='seat')return this.lunch();
 const T=lookText(m,id);if(T)await lines(...T)},
async memDone(){const f=F();if(f.mA&&f.mD&&f.mB){await lines('頭が、少し痛い。','……今日は、もう帰ろう。');save('auto')}},
async talk(id,e){const f=F(),c=G.ch;
 if(id==='neighbor'){if(c===4){await lines(['お隣さん','おはよう。今日もいい天気ね。'],['お隣さん','おはよう。今日もいい天気ね。']);if(!f.nb4){f.nb4=1;await lines('……こちらを、見ていない。')}return}return f.nb?say('お隣さん','桜、そろそろ満開ね。\n今年もきれいだこと。'):(f.nb=1,say('お隣さん','おはよう。今日もいい天気ね。'))}
 if(id==='kid')return say('こども','ねえねえ、しろい線だけふんで\nわたれるんだよ！');
 if(id==='kid2')return say('こども','ぶらんこ、いっしょにのる？');
 if(id==='florist'){await say('花屋','いらっしゃい。\n今日はスズランが入ってるよ。');if(!f.lily){f.lily=1;await lines('白くて、小さな花。','……誰かが、好きだった気がする。')}return}
 if(id==='baker'){if(c===2&&f.meet&&!f.bread){await say('パン屋','いらっしゃい！\nちょうど焼きたてだよ。');Snd.sfx('shine');f.bread=1;await lines('メロンパンを、ふたつ買った。','紙ぶくろが、あたたかい。');await say('パン屋','友だちと食べるの？ いいねえ。\nまたおいで！');return}return say('パン屋',G.time==='evening'?'今日はもう、売り切れちゃったよ。':'焼きたて、いかがですか！')}
 if(id==='master')return say('店主',c===2&&!f.ate?'お連れさん、窓ぎわでお待ちですよ。':'ごゆっくりどうぞ。');
 if(id==='suitm'||id==='suitw')return this.strangers();
 if(id==='friend'){if(c===2&&G.map==='crossing')return this.meet2();if(c===2&&G.map==='cafe')return this.lunch();if(c===2)return this.bye();if(c===4&&G.map==='crossing')return this.meet4();if(c===4)return f.mB?say(FR_,'ゆっくりでいいよ。\n待ってるから。'):this.bench4()}},

/* ---- 入室・位置で起きる出来事 ---- */
async enter(m){const f=F(),c=G.ch;
 if(c===0&&m==='crossing'){G.ch=1;for(const k in cache)delete cache[k];await chapter('CHAPTER 1','最初の花');save('auto')}
 if(c===1&&m==='room'&&f.looked&&!f.pillseen){f.pillseen=1;await lines('ベッドの上に、何か置いてある。')}
 if(c===3&&m==='room'&&f.key3&&!f.pillseen3){f.pillseen3=1;await lines('錠剤は、また、そこにあった。')}
 if(c===5&&m==='room'&&f.k10&&!f.knock){f.knock=1;cine=1;await lines('鍵を、かけた。');Snd.sfx('knock');shake=2;await wait(1.3);Snd.sfx('knock');shake=2;await lines('……扉を、叩いている。','何度も、何度も。');Snd.garble(.12,1.4,.5);await wait(.8);await lines('早く、目を覚まさないと。');cine=0}
 if(c===3&&m==='park'&&!f.park3){f.park3=1;await lines('花の匂いで、息がつまりそうだ。')}
 if(c===2&&m==='shotengai'&&f.ate&&!f.bye){return this.bye()}
 if(c===4&&m==='room'&&f.stranger&&!f.home4){f.home4=1;await lines('……部屋が、いつもより静かだ。')}
 if(c===4&&m==='crossing'&&f.mA&&f.mB&&f.mD&&!f.stranger){return this.strangers()}
 if(c===5&&m==='shotengai'&&!f.sho5){f.sho5=1;await lines('商店街まで、花に沈んでいる。')}
 if(c===5&&m==='crossing'&&f.police&&!f.boss){f.boss=1;cine=1;await panTo(250,.9);const b=find('k10');b&&shoutE(b,'もう大丈夫だから！');shake=4;await wait(1.2);panBack();cine=0;await lines('……大きなものが、道をふさいでいる。')}
 if(G.world==='real'&&m==='room')return this.lastRoom()},
tick(){const f=F(),c=G.ch,x=P.x,m=G.map;const go=(k,fn)=>{f[k]=1;run(fn)};
 if(c===0&&m==='front'){const e=find('far5');if(e&&x>250&&!f.p1){go('p1',async()=>{cine=1;await lines('街に、誰もいない。');e.hide=0;e.x=x-190;Snd.garble(.2,1.2);e.awake=1;await panTo(x-110,1.1);shoutE(e,null);await wait(.8);await lines('……何かが、いる。','叫んでいる。\nでも、言葉には聞こえない。');panBack();cine=0;await lines('近づかないほうがいい。……離れよう。')})}}
 if(c===1&&m==='crossing'&&!f.k1&&x>236&&!f.first)go('first',()=>this.first());
 if(c===1&&m==='shotengai'&&x>270&&!f.looked)go('looked',()=>this.lookedEv());
 if(c===3&&m==='front'&&!f.t3&&x>210)go('t3',async()=>{await lines('……増えている。','花も。あれも。')});
 if(c===3&&m==='crossing'&&!f.block3&&x>500)go('block3',async()=>{await lines('花が、道をふさいでいる。','……公園のほうなら、\n抜けられるかもしれない。')});
 if(c===3&&m==='crossing'&&x>548)P.x=548;
 if(c===3&&m==='park'&&!f.surround&&P.y<262&&!f.amb3)go('amb3',()=>this.ambush());
 if(c===5&&m==='front'&&!f.t5&&x>215)go('t5',async()=>{await lines('前より、ひどくなっている。')});
 if(c===5&&m==='crossing'&&!f.k5b&&x>285&&!f.t5b)go('t5b',async()=>{cine=1;await panTo(400,.8);await lines('……あの姿。','前に、倒したはずだ。');const e=find('k5b');if(e){e.still=0;e.awake=1;shoutE(e,'お願い……！');e.onKill=()=>run(()=>this.again())}panBack();cine=0});
 if(c===5&&m==='crossing'&&f.t5b&&!f.k5b){const e=find('k5b');if(e&&e.still){e.still=0;e.awake=1}if(e&&!e.onKill)e.onKill=()=>run(()=>this.again())}
 if(c===5&&m==='crossing'&&f.k10&&!f.k10t)go('k10t',async()=>{for(const e of ents)e.minx=null;await lines('……道が、開いた。','家へ。早く、家へ。')});
 if(c===5&&m==='shotengai'&&!f.police&&x>600)go('police',()=>this.policeEv());
 if(c===6&&G.world==='flower'&&m==='front'&&!f.g1&&x>250)go('g1',()=>this.flicker());
 if(c===6&&G.world==='flower'&&m==='crossing'&&!f.fin&&x>250)go('fin',()=>this.finale());
 if(G.world==='real'&&m==='room'&&!f.sawFriend&&Math.abs(x-206)<20)go('sawFriend',()=>this.seeFriend())},

/* ---- ベッド ---- */
async bed(){const f=F(),c=G.ch;
 if(G.world==='real')return f.sawFriend?this.truth():lines('……ベッドの前に、\n誰かが倒れている。');
 if(fl()){if(!this.pillReady())return lines(c===0?'さっきまで寝ていたベッドだ。':'まだ、眠れそうにない。');
  await lines('ベッドの上に、白い錠剤が\nひとつ置いてある。');if(c===1)await lines('これを飲めば、この悪い夢から覚める。\n……なぜか、そう知っている。');
  if(await ask('白い錠剤を飲む？',['飲む','まだ飲まない'])===1)return;const nx={1:2,3:4,5:6}[c];await sleepScene(()=>this.start(nx),{pill:1});return}
 if((c===2&&f.bye)||(c===4&&f.stranger)){if(c===4&&!f.mC)await this.memC();if(await ask(c===2?'今日は、いい一日だった。\nベッドに入る？':'何も考えずに、ベッドに入る？',['眠る','まだ起きている'])===1)return;await sleepScene(()=>this.start(c+1));return}
 return lines('よく眠れるベッドだ。\nまだ、寝る時間じゃない。')},

/* ---- 章の始まり ---- */
async start(ch){
 if(ch===0){fade=1;await changeWorld(0,'flower');G.f={};await wakeScene();await chapter('PROLOGUE','いつもの朝');await lines('……朝だ。','見慣れた部屋。いつもと変わらない朝。','でも、窓からさす光が、なんだか赤い。');save('auto');UI.help=1;return}
 if(ch===2){await changeWorld(2,'dream');await wakeScene({text:'……ジリリリリ……',slow:3});await chapter('CHAPTER 2','普通の日常');await lines('……まぶしい。','変な夢を見ていた気がする。','もう、よく思い出せない。')}
 if(ch===3){await changeWorld(3,'flower');G.f.pillseen=0;await wakeScene();await chapter('CHAPTER 3','花が増える');await lines('……まただ。','また、この夢だ。','部屋の床に、花がかたまって咲いている。\n昨日は、なかったはずだ。')}
 if(ch===4){await changeWorld(4,'dream');await wakeScene({text:'……ジリ……　……リリ……',slow:3});await chapter('CHAPTER 4','おかしな日常');await lines('……朝だ。','よく眠れた。……はずだ。')}
 if(ch===5){await changeWorld(5,'flower');await wakeScene();await chapter('CHAPTER 5','崩れていく世界');await lines('花が、また増えている。','足の踏み場も、なくなってきた。')}
 if(ch===6){await changeWorld(6,'flower');await wakeScene({noAlarm:1});await chapter('FINAL CHAPTER','本当の姿');await lines('目覚ましは、鳴らなかった。','……いつもの、夢だ。')}
 save('auto')},

/* ---- 第1章 ---- */
async first(){const f=F();cine=1;await say('……なんだろう、ここは');const e=addE('m1',P.x+200,{dmg:0,still:1,id:'k1',calm:1,keep:17,sp:15,range:999});P.lim=[150,P.x+150];Snd.garble(.18,1.2);await panTo(P.x+120,1.3);await lines('……花が、歩いてくる。');await walkTo(e,P.x+104,34);shoutE(e,null);await wait(1);await lines('手を、こちらに伸ばしている。','何かを言っている。\n……聞き取れない。');panBack();await lines('来るな……！');cine=0;e.still=0;e.awake=1;e.said=9;UI.tip=['攻撃',6];
 e.onKill=q=>run(async()=>{cine=1;P.lim=null;Snd.duck(1);await wait(1.1);floatText('「……大丈夫？」',W/2,74,1.1,'#fff');Snd.garble(.05,.7,.9,1);await wait(1.7);Snd.duck(0);await wait(.7);await lines('いま、何か聞こえた気がした。','……気のせいだ。');cine=0;save('auto')})},
async lookedEv(){F().looked=1;cine=1;await panTo(300,.7);await lines('時計が止まっている。針は、七時五分。','目が覚めたのも、\nそれくらいの時間だったはずだ。');await panTo(620,1.6);Snd.garble(.1,1);await wait(.5);await lines('この先は、花に埋もれて進めない。','向こうに、何か立っている。\n……こちらを、見ている。');panBack();cine=0;await lines('……帰ろう。');save('auto')},
/* ---- 第2章 ---- */
async meet2(){const f=F(),e=find('friend');cine=1;f.meet=1;await lines([FR_,'あ、来た来た。おはよう！'],[FR_,'もう。待ち合わせ、忘れてたでしょ。'],'「ごめん、寝坊した」');await wait(.4);await say(FR_,'……ねえ。');await ask('最近、ちゃんと眠れてる？',['うん、眠れてるよ','ぐっすりだよ'],{name:FR_});await wait(.5);await lines([FR_,'……そっか。なら、よかった。'],'友人は、少し安心したように笑った。');Snd.sfx('shine');bigItem={n:'key',t:0};await lines('カバンで、白い花の\nキーホルダーが揺れている。');bigItem=null;await lines([FR_,'これ？ みんなでおそろいで買ったやつ。\nほんと、忘れっぽいなあ。'],[FR_,'先に喫茶店で、席とっとくね。'],[FR_,'あ、パン買ってきて！\n商店街の、いつものとこで。']);await walkTo(e,690,64);gone(e);cine=0;save('auto')},
async lunch(){const f=F();cine=1;await walkTo(P,164,50);P.dir=1;P.sit=7;await wait(.4);const m=find('master');await lines([FR_,'遅ーい。もう頼んじゃったよ。']);await walkTo(m,262,46);await say('店主','オムライスふたつ、お待たせしました。');walkTo(m,330,46);Snd.sfx('eat');await wait(1.4);await lines('温かい。ちゃんと、味がする。');G.hp=5;await lines([FR_,'ちゃんと食べてるとこ見ると、安心する。'],'「大げさだよ」',[FR_,'……大げさじゃ、ないよ。'],'それから、他愛のない話をした。','何も起きなかった。','何も起きないことが、こんなに嬉しい。');f.ate=1;await fadeOut(1.2);G.time='evening';place('shotengai',552,138,1);setMusic();cine=1;await fadeIn(1.4);cine=0;return this.bye()},
async bye(){const f=F(),e=find('friend');if(f.bye)return;f.bye=1;cine=1;P.dir=1;await lines([FR_,'おいしかったー。\nじゃあ、また明日ね。'],'「うん、また明日」',[FR_,'……約束だよ？']);if(e){await walkTo(e,820,56);gone(e)}cine=0;await lines('夕焼けがきれいだ。……帰ろう。');save('auto')},
/* ---- 第3章 ---- */
async ambush(){const f=F();cine=1;G.hp=5;await wait(.3);const S=[['m6',96,176],['m9',392,178],['m5',150,292],['m6',330,296]].slice(Math.min(3,Math.max(f.parkK||0,f.tryP||0)));Snd.garble(.2,1.2);for(const[k,x,y]of S){const e=addE(k,x,{y,still:1,range:999,awake:1});burst(x,y,10);await wait(.25)}shake=3;await lines('……囲まれた。');cine=0;const go=n=>ents.filter(e=>e.kind).slice(0,n).forEach(e=>e.still=0);go(2);for(const e of ents)if(e.kind){e.sp*=.8;e.onKill=q=>{f.parkK=(f.parkK||0)+1;go(2);if(!ents.some(z=>z.kind)){run(async()=>{f.surround=1;await wait(1.2);await lines('……静かになった。');item('key','key',240,232);Snd.sfx('shine');save('auto');await lines('道の真ん中で、何かが光っている。')})}}}},
/* ---- 第4章 ---- */
async meet4(){const f=F(),e=find('friend');f.meet4=1;cine=1;await lines([FR_,'おはよう。\n……今日は、来てくれたんだ。'],'「昨日も会ったよ」',[FR_,'え？ ……うん、そうだね。']);await say(FR_,'それでね、昨日───',{auto:.25});Snd.duck(1);glitch=.25;await wait(.9);await say(FR_,'　　　　　　　　　　　　　　　　　',{auto:.9,pitch:1});e.view='front';e.pose='hurt';await say('口は動いている。\nでも、声が聞こえない。');await wait(.7);floatText('「……もう、いないんだよ」',W/2,60,.55,'#ffffff');await wait(1);e.view='side';e.pose=null;glitch=.2;Snd.duck(0);await lines([FR_,'……って話。ちゃんと聞いてた？'],'「うん、聞いてたよ」','一瞬、とても悲しそうな顔に見えた。',[FR_,'公園、寄っていかない？\n桜、きれいだよ。']);await walkTo(e,61,60);gone(e);cine=0;save('auto')},
async bench4(){const f=F();cine=1;await lines([FR_,'ここ、よく三人で来たよね。'],'「……三人？」');await memory([['───','先に帰ってて。すぐ追いつくから。',{slow:1}],'いつもの別れ道だった。','いつものように、手を振った。','それが、最後に交わした言葉だった。'],MEM.back);cine=1;await lines([FR_,'……ううん。なんでもない。'],'友人のカバンに、キーホルダーがない。');f.mB=1;cine=0;item('mA','f5',240,190);item('mD','f5',372,292);Snd.sfx('shine');await lines('公園のあちこちで、\n花びらが光っている気がする。');save('auto')},
async strangers(){const f=F();if(f.stranger)return;f.stranger=1;cine=1;const a=find('suitm'),b=find('suitw');P.dir=1;if(a){a.dir=b.dir=-1;walkTo(b,P.x+66,40);await walkTo(a,P.x+42,40);a.dir=b.dir=-1}Snd.duck(1);await lines(['知らない人','あの、すみません。'],['知らない人','少し、お話を聞かせてもらえませんか？'],'……知らない人たちだ。','どうして、こんなに\n胸がざわつくんだろう。',['知らない人','このあたりで、人がいなくなっていまして。'],'「……急いでいるので」');Snd.duck(0);P.dir=-1;cine=0;if(a)a.fix=b.fix=1;await lines('早く、家に帰ろう。');save('auto')},
async memC(){const f=F();f.mC=1;await memory(['写真には、三人が写っている。','自分と、友人と、———','あの人が、いなくなってから。','扉を閉めて、誰にも会わなくなった。','ひとりになったのは、自分からだった。','……それから？','それから、どうしたんだっけ。'],MEM.friend);await lines('……考えるのは、やめよう。')},
/* ---- 第5章 ---- */
async again(){cine=1;Snd.duck(1);await wait(1.2);await lines('……今の声。','どこかで、聞いた気がする。');Snd.duck(0);cine=0;save('auto')},
async policeEv(){const f=F();cine=1;const C=ents.filter(e=>e.kind==='m8');await panTo(720,1.2);Snd.garble(.2,1.4);await lines('警官のような姿をした、化け物たち。');C.forEach((e,i)=>shoutE(e,['それを置いて！','落ち着いて！','止まりなさい！'][i]));shake=3;await wait(1.5);await lines('何かを叫んでいる。\n意味は、わからない。','ただ、恐ろしい。');panBack();cine=0;await lines('……逃げないと。');for(const e of C){e.still=0;e.dmg=1;e.awake=1;e.sp=70+rnd(12)}UI.tip=['走る',5];setMusic();save('auto')},
/* ---- 終章 ---- */
async flicker(){const e=find('g6');cine=1;G.mixTo='real';for(const[a,b]of[[.5,.12],[.18,.3],[1,.75]]){Snd.sfx('glitch');mix=a;await wait(b);mix=0;await wait(.16)}G.mixTo=null;await lines('……いま、花が、消えた？');if(e){await panTo(e.x-70,.8);G.mixTo='real';Snd.sfx('glitch');mix=1;await wait(1);mix=0;G.mixTo=null;glitch=.3;await lines('人が、立っている。','……違う。あれは、化け物だ。','化け物の、はずだ。');await walkTo(e,700,46);gone(e)}panBack();cine=0},
async finale(){const f=F(),e=find('last');cine=1;await walkTo(P,Math.max(P.x,262),40);P.dir=1;await panTo(P.x+90,1.2);Snd.garble(.16,1.2,.45,1);await lines('……最初に会ったものと、同じ姿だ。');await walkTo(e,P.x+92,26);await lines('襲ってこない。','ただ、何度も、\n同じ音をくり返している。');Snd.garble(.2,.8,.7,1);await wait(1);await lines('……名前だ。','名前を、呼ばれている。');panBack();cam.fx=P.x+34;
 const V=[['「お願い……」',74,.4],['「もうやめて……」',62,.2],['「こっちを見て……」',50,0]];
 await lines('武器を、構えた。');
 for(const[v,d,nz]of V){UI.tip=['攻撃',99];await this.pressAtk();UI.tip=null;P.anim='atk';P.fr=0;await wait(.5);P.anim='idle';Snd.garble(.16,1,.85,1);await say(v,{noise:nz,slow:1,pitch:560});await walkTo(e,P.x+d,18)}
 await lines('……腕が、動かない。','この声を、知っている。');Snd.sfx('shine');bigItem={n:'key',t:0};await lines('胸もとで、白い花の\nキーホルダーが揺れている。');bigItem=null;Snd.bgm(null,2);
 await tween(.4,k=>sepia=k);memo=MEM.friend;for(const s of['「最近、ちゃんと眠れてる？」','「また明日ね。……約束だよ？」','「ごはん、ここに置いとくから」'])await say(s,{auto:1.1,pitch:520});memo=null;await tween(.4,k=>sepia=1-k);Snd.duck(1);await wait(.6);floatText('「……大丈夫？」',W/2,70,2,'#fff');Snd.garble(.05,.7,.95,1);await wait(2.2);Snd.duck(0);
 await lines('最初に倒した、化け物。','あれは———','……友人だった。');
 F().weapon=0;Snd.sfx('drop');await wait(1.4);await lines('武器が、手から落ちた。');G.mixTo='real';Snd.bgm('truth',3);Snd.ambience('real');await tween(6.5,k=>mix=k);G.world='real';mix=0;G.mixTo=null;G.heaps=[];e.kind=null;e.npc=1;e.who='friend';e.hideTalk=1;e.dir=-1;await wait(.8);await lines('花が、消えていく。','異様な声は、人の声になっていく。');await say(FR_,'……やっと、こっちを見てくれた。',{slow:1});await wait(.6);await tween(3,k=>e.alpha=1-k);gone(e);await wait(.8);await lines('手を伸ばした。','そこには、誰もいなかった。');await wait(.6);await lines('今まで倒してきたものは、','最初から、人間だった。');await wait(.5);panBack();cine=0;await lines('……帰らなければ。');save('auto')},
pressAtk(){const t=tok;return new Promise(r=>waits.push({t:12,r,k:t,atk:1})).then(guard(t))},
async lastRoom(){const f=F();if(f.last)return;f.last=1;cine=1;save('auto');await wait(1);await lines('そこには、花に覆われた\n異形の姿は、なかった。','普通の、人間だった。');Snd.duck(1);
 const V=[['「大丈夫？」',210,60],['「待って！」',90,84],['「違う！」',300,72],['「お願い、聞いて！」',160,104],['「もうやめて……！」',250,122]];for(const[s,x,y]of V){floatText(s,x,y,3.2,'#f2eef6');Snd.garble(.07,.7,.95,Math.random()<.6);await wait(1.15)}await wait(2);Snd.duck(0);cine=0;save('auto')},
async seeFriend(){cine=1;P.dir=P.x<206?1:-1;await lines('友人が、いた。');Snd.sfx('shine');bigItem={n:'key',t:0};await lines('いつも身につけていた、\nキーホルダー。');bigItem=null;await lines('何度も聞いた、声。','何度も、こちらへ伸ばされた手。');cine=0;await lines('……部屋の奥に、ベッドがある。');save('auto')},
async truth(){cine=1;await walkTo(P,132,30);P.dir=-1;bigItem={n:'pill2',t:0};await lines('白い錠剤と、薬の包み。');bigItem=null;await wait(.5);Snd.bgm(null,3);await lines('夢から覚めるための薬では、\nなかった。','現実から逃げて、\n眠りつづけるための、睡眠薬だった。','穏やかな毎日のほうが、\n夢だった。');await wait(.8);await memory(['大切な人を、失った。','受け入れられなかった。','だから、失う前の毎日を、\n夢の中に作った。','ずっと、その中で生きていた。'],MEM.back);Snd.bgm(null,1);cine=1;await wait(1.2);await fadeOut(4);Snd.ambience(null);await wait(1);return this.ending()},
async ending(){store.cleared=1;delete store.auto;flush();await wait(4);Snd.sfx('alarmFar');await wait(6);scene='ending';END.t=0;END.logo=0;fadeCol='#fff4e0';fade=1;Snd.bgm('end',1);await fadeIn(5);await wait(1.5);await tween(3,k=>END.logo=k);await wait(8);await fadeOut(3,'#07050f');await wait(1);await centerText('END',4);await wait(1);toTitle()},

async down(){cine=1;stop=0;P.anim='hurt';Snd.duck(1);await fadeOut(1.2);await centerText('……まだ、覚めない。',2.2);G.hp=5;const m=G.map;const E=MAPS[m];Snd.duck(0);
 if(G.ch===3&&m==='park'){G.f.amb3=0;G.f.tryP=(G.f.tryP||0)+1;place('park',240,318)}else{const x=G.ch===5&&G.f.police?(m==='front'?610:m==='crossing'?(G.f.k10?230:390):560):16;place(m,x,138,x>100?-1:1);if(G.f.police)P.dir=-1}
 P.inv=1.5;cine=0;setMusic();await fadeIn(.8)}
};
const END={t:0,logo:0};
