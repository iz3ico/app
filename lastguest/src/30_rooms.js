/* ===== 部屋 ===== */
function wallPanel(g,w,h,o={}){/* 腰板つきの壁 */
 const a=o.paper||[C.d1,C.d2],t=o.trim||[C.d2,C.d3,C.d4,C.d5];const wy=h-34;
 g.r(0,0,w,h,a[0]);
 if(o.pat==='stripe')for(let x=0;x<w;x+=12)g.r(x,6,6,wy-6,a[1]);
 else if(o.pat==='damask')for(let y=12,j=0;y<wy-4;y+=14,j++)for(let x=(j%2)*9+4;x<w;x+=18)g.p([[x,y-4],[x+4,y],[x,y+4],[x-4,y]],a[1]).r(x-1,y+4,1,3,a[1]);
 else if(o.pat==='star')for(let y=12,j=0;y<wy-4;y+=16,j++)for(let x=(j%2)*12+6;x<w;x+=24)g.r(x,y-2,1,5,a[1]).r(x-2,y,5,1,a[1]);
 else if(o.pat==='leaf')for(let y=10,j=0;y<wy-2;y+=11,j++)for(let x=(j%2)*8+4;x<w;x+=16)g.l(x-3,y+3,x+3,y-3,a[1]).r(x+1,y-1,3,2,a[1]).r(x-3,y,3,2,a[1]);
 else if(o.pat==='wood')for(let x=0;x<w;x+=46){g.r(x,6,1,wy-6,C.d0).r(x+1,6,1,wy-6,t[1]).panel(x+6,12,35,wy-20,t[1],a[1],C.d0)}
 else if(o.pat==='brick')for(let y=4,j=0;y<h;y+=9,j++)for(let x=(j%2)*-10;x<w;x+=20)g.r(x+1,y+1,18,7,(x*7+y*3)%5<1?a[1]:a[2]||a[0]);
 g.r(0,0,w,3,t[1]).r(0,3,w,2,C.g1).r(0,5,w,1,t[0]);
 if(!o.nowain){g.r(0,wy,w,34,t[1]).r(0,wy,w,3,t[2]).r(0,wy,w,1,t[3]).r(0,wy+3,w,1,t[0]);for(let x=4;x<w-10;x+=30)g.panel(x,wy+7,25,18,t[2],t[0],C.d0)}
 g.r(0,h-5,w,5,t[0]).r(0,h-5,w,1,t[2]).r(0,h-1,w,1,C.ink)}
function floorMarble(g,x,y,w,h,k){k=k||[C.s2,C.s3,C.s1];g.r(x,y,w,h,k[0]);const S=32;for(let j=0;j*S/1.6<h+S;j++)for(let i=-1;i*S<w+S;i++){const X=x+i*S+(j%2?0:0),Y=y+j*20;if((i+j)%2===0)g.r(X,Y,S,20,k[1]);}
 for(let i=0;i*S<w;i++)g.r(x+i*S,y,1,h,k[2]);for(let j=0;j*20<h;j++)g.r(x,y+j*20,w,1,k[2]);
 for(let j=0;j*20<h;j++)for(let i=0;i*S<w;i++)if((i*5+j*3)%7===0)g.l(x+i*S+5,y+j*20+4,x+i*S+13,y+j*20+4,C.s4).l(x+i*S+4,y+j*20+6,x+i*S+8,y+j*20+6,C.s4)}
function floorWood(g,x,y,w,h,k){k=k||[C.d2,C.d3,C.d1];g.r(x,y,w,h,k[0]);for(let j=0;j*10<h;j++){g.r(x,y+j*10,w,1,k[2]);const o=(j*37)%70;for(let i=-1;i*70<w;i++){g.r(x+i*70+o,y+j*10,1,10,k[2]);if((i+j)%2===0)g.r(x+i*70+o+1,y+j*10+1,69,9,k[1]);g.r(x+i*70+o+12,y+j*10+5,18,1,k[(i+j)%2===0?0:1])}}}
function floorStone(g,x,y,w,h,k){k=k||[C.s0,C.s1,C.ink2];g.r(x,y,w,h,k[2]);for(let j=0;j*16<h;j++)for(let i=-1;i*28<w;i++)g.r(x+i*28+(j%2)*14+1,y+j*16+1,26,14,(i*3+j*5)%4?k[0]:k[1])}
function rug(g,x,y,w,h,c='w',f=1){const K={w:[C.w0,C.w1,C.w2,C.w3],n:[C.n0,C.n1,C.n2,C.n3],g:[C.l0,C.l0,C.l1,C.l2],i:[C.i0,C.i1,C.i2,C.i3],p:[C.s1,C.w3,C.w4,C.r4]}[c];
 g.r(x+2,y+2,w,h,C.ink);g.r(x,y,w,h,K[1]).r(x+2,y+2,w-4,h-4,C.g2).r(x+3,y+3,w-6,h-6,K[1]);
 for(let i=x+8;i<x+w-8;i+=8){g.r(i,y+6,4,1,C.g2).r(i+1,y+5,2,3,C.g2).r(i,y+h-8,4,1,C.g2).r(i+1,y+h-9,2,3,C.g2)}for(let j=y+12;j<y+h-12;j+=8){g.r(x+6,j,1,4,C.g2).r(x+5,j+1,3,2,C.g2).r(x+w-7,j,1,4,C.g2).r(x+w-8,j+1,3,2,C.g2)}
 g.r(x+11,y+11,w-22,h-22,C.g1).r(x+12,y+12,w-24,h-24,K[2]);
 if(f&&w>60&&h>50){const cx=x+w/2|0,cy=y+h/2|0;for(const sx of[-1,1])for(const sy of[-1,1]){const X=sx<0?x+15:x+w-16,Y=sy<0?y+15:y+h-16;g.l(X,Y,X-sx*8,Y,K[3]).l(X,Y,X,Y-sy*8,K[3]).px(X-sx*3,Y-sy*3,C.g2)}}
 for(let i=x;i<x+w;i+=3){g.r(i,y-2,1,2,C.g1).r(i,y+h,1,2,C.g1)}}
function runner(g,x,y,w,h,vert){g.r(x,y,w,h,C.w2);if(vert){g.r(x,y,3,h,C.w1).r(x+w-3,y,3,h,C.w1).r(x+4,y,1,h,C.g2).r(x+w-5,y,1,h,C.g2);for(let j=y+8;j<y+h;j+=24)g.p([[x+w/2,j-5],[x+w/2+5,j],[x+w/2,j+5],[x+w/2-5,j]],C.w3)}else{g.r(x,y,w,3,C.w1).r(x,y+h-3,w,3,C.w1).r(x,y+4,w,1,C.g2).r(x,y+h-5,w,1,C.g2);for(let i=x+14;i<x+w;i+=28)g.p([[i-6,y+h/2],[i,y+h/2-5],[i+6,y+h/2],[i,y+h/2+5]],C.w3).p([[i-2,y+h/2],[i,y+h/2-2],[i+2,y+h/2],[i,y+h/2+2]],C.g2)}}
function shine(g,x,y,w,h,c){/* 磨いた床に映る灯り */for(let j=0;j<h;j+=1){const k=w*(1-j/h*.6)|0;if(j%3!==2)g.a(.32*(1-j/h)).r(x-k/2,y+j,k,1,c||C.g4)}g.a(1)}
function plate(g,x,y,t){/* 部屋番号の札 */g.box(x-11,y,22,11,C.g2,C.g0).r(x-10,y+1,20,1,C.g4);const F={0:'757557',1:'262227',2:'617247',3:'617167',5:'747167',8:'757577'};
 const D={'0':[7,5,5,5,7],'1':[2,6,2,2,7],'2':[7,1,7,4,7],'3':[7,1,7,1,7],'5':[7,4,7,1,7],'8':[7,5,7,5,7]};[...t].forEach((c,i)=>D[c].forEach((r,j)=>{for(let k=0;k<3;k++)if(r&(4>>k))g.px(x-6+i*4+k+(0),y+3+j,C.d0)}))}
const pr=(s,cx,by,o={})=>({s,x:Math.round(cx-(s.width/2)),y:by-s.height,by:o.by||by,solid:o.solid===0?null:o.solid||[4,by-(o.d||14),s.width-8,(o.d||14)],id:o.id,shadow:o.shadow});
const wallAt=(g,s,cx,y)=>g.d(s,Math.round(cx-(s.width/2)),y);
const EXB=(R,to,tx,ty)=>({x:R.w/2-20,y:R.h-10,w:40,h:12,dir:'d',to,tx,ty,mat:1});
const Rooms={
 lobby:{name:'メインロビー',w:800,h:348,wall:112,amb:'#6d5462',step:'marble',music:'lobby',
  paint(g,S){wallPanel(g,800,112,{pat:'wood',paper:[C.d1,C.d1]});floorMarble(g,0,112,800,236);
   g.r(0,112,800,6,C.s1);
   wallAt(g,P.dbl(),190,26);g.r(166,30,48,0,C.g3);wallAt(g,P.elevator(),570,22);wallAt(g,P.callPlate(),612,62);wallAt(g,P.dbl(),684,26);wallAt(g,P.door('old'),282,38);
   wallAt(g,P.keyrack(),380,26);g.r(312,20,136,4,C.d4).r(312,20,136,1,C.g2).r(314,84,132,3,C.d4);
   for(const x of[130,246,512,630])wallAt(g,P.column(116),x,0);
   for(const x of[306,454])wallAt(g,P.sconce(),x,34);for(const x of[24,108,738])if(x!==738||1)wallAt(g,P.sconce(),x,30);
   if(S&&S.passage)wallAt(g,P.openPassage(),768,22);else wallAt(g,P.paint('hotel',50,54),768,26);
   rug(g,290,196,180,152,'w');rug(g,38,196,190,112,'w',0);
   shine(g,190,114,40,56);shine(g,684,114,40,56);shine(g,380,176,60,22);shine(g,570,114,20,40,C.i4);shine(g,120,300,18,40);
   g.r(340,338,80,10,C.w0).r(342,339,76,1,C.g2)},
  props(S){return[pr(P.fireplace(),66,122,{d:12}),pr(P.clock(),484,122,{d:10}),pr(P.desk(),380,186,{d:34}),pr(P.plant(),158,136,{d:10}),pr(P.plant(),222,136,{d:10}),pr(P.plant(),536,134,{d:10,solid:[8,124,30,10]}),
   pr(P.sofa(),104,232),pr(P.sofa(),190,232),pr(P.lowTable(),146,274,{d:20}),pr(P.tableLamp(),36,240,{d:10}),pr(P.armchair(),62,290),
   pr(P.flowerTable(),380,276,{d:20,solid:[8,254,58,20]}),pr(P.piano(),636,254,{d:24}),pr(P.stool(),606,272,{d:10}),pr(P.armchair(),742,226),pr(P.tableLamp(),708,222,{d:10}),pr(P.plant(),776,330),pr(P.plant(),24,336)]},
  top(g,cx,cy){},hang:[[()=>P.chandelier(),380,-6]],
  lights:[[380,40,150,1],[380,150,130,.9],[66,104,90,1.1,'fire'],[190,70,70,.8],[684,70,70,.8],[570,60,60,.6],[36,196,60,.9],[708,178,70,.9],[380,270,130,.7],[600,240,100,.5],[768,60,40,.35],[150,250,90,.5]],
  spots:{desk:{x:380,y:128,r:42},deskF:{x:380,y:196,r:34},register:{x:366,y:134,r:20},phone:{x:342,y:134,r:20},rack:{x:416,y:122,r:22},fire:{x:66,y:130,r:34},clock:{x:484,y:128,r:26},flower:{x:380,y:266,r:46},piano:{x:610,y:264,r:44},sofa:{x:146,y:240,r:44},elev:{x:570,y:120,r:26},painting:{x:768,y:118,r:26},office:{x:282,y:120,r:22},entr:{x:380,y:338,r:36},arm:{x:742,y:232,r:26}},
  exits:[{x:172,y:108,w:36,h:10,dir:'u',to:'restaurant',tx:240,ty:258},{x:666,y:108,w:36,h:10,dir:'u',to:'lounge',tx:220,ty:252},{x:270,y:108,w:24,h:10,dir:'u',to:'office',tx:160,ty:226,lock:'office'}]},
 restaurant:{name:'レストラン',w:480,h:280,wall:100,amb:'#6a5058',step:'wood',music:'lobby',
  paint(g,S){wallPanel(g,480,100,{pat:'damask',paper:[C.w0,C.w1]});floorWood(g,0,100,480,180);
   for(const x of[80,240,400]){wallAt(g,P.window(58,64,S&&S.dawn?'dawn':'night'),x,8);wallAt(g,P.curtain(16,76,'w'),x-34,6);wallAt(g,P.curtain(16,76,'w'),x+34,6);g.r(x-46,4,92,4,C.g2).r(x-46,4,92,1,C.g4)}
   for(const x of[160,320])wallAt(g,P.paint('rose',34,40),x,18);rug(g,60,140,360,112,'w');g.r(200,270,80,10,C.w0)},
  props(){return[pr(P.sideboard(),240,120,{d:12}),pr(P.dining(),110,192),pr(P.dining(),370,192),pr(P.dining(),110,256),pr(P.dining(),370,256),pr(P.chair(),66,190,{d:8}),pr(P.chair(),154,190,{d:8}),pr(P.chair(),326,190,{d:8}),pr(P.chair(),414,190,{d:8}),pr(P.chair(),66,254,{d:8}),pr(P.chair(),414,254,{d:8}),pr(P.plant(),22,130),pr(P.plant(),458,130)]},
  hang:[[()=>P.smallchand(),130,0],[()=>P.smallchand(),350,0]],
  lights:[[130,40,90,.8],[350,40,90,.8],[110,160,70,.8],[370,160,70,.8],[110,228,60,.7],[370,228,60,.7],[240,110,70,.6]],
  spots:{candle:{x:110,y:192,r:44},side:{x:240,y:124,r:40},win:{x:80,y:106,r:26},rose:{x:320,y:106,r:22},seat:{x:370,y:192,r:44},hideA:{x:370,y:256,r:40}}},
 lounge:{name:'ラウンジ',w:440,h:270,wall:100,amb:'#575069',step:'wood',music:'lobby',
  paint(g,S){wallPanel(g,440,100,{pat:'stripe',paper:[C.n0,C.n1],trim:[C.d1,C.d2,C.d3,C.d4]});floorWood(g,0,100,440,170,[C.d1,C.d2,C.d0]);
   wallAt(g,P.bookshelf(66,92,3),44,8);wallAt(g,P.bookshelf(66,92,8),110,8);wallAt(g,P.window(48,60,'night'),190,14);wallAt(g,P.curtain(14,72,'n'),160,12);wallAt(g,P.curtain(14,72,'n'),220,12);wallAt(g,P.bottles(),340,12);wallAt(g,P.sconce(),262,24);
   rug(g,60,140,200,100,'n');shine(g,340,154,50,26)},
  props(){return[pr(P.bar(),340,150,{d:22}),pr(P.armchair('n'),100,196),pr(P.armchair('n'),220,196),pr(P.lowTable(),160,212,{d:18}),pr(P.gramophone(),268,132,{d:10}),pr(P.lamp(),28,150,{d:6}),pr(P.stool(),300,176,{d:8}),pr(P.stool(),340,176,{d:8}),pr(P.stool(),380,176,{d:8}),pr(P.plant(),418,250),pr(P.plant(),22,256)]},
  hang:[],lights:[[340,60,90,.9],[28,116,60,.9],[262,40,50,.7],[160,190,90,.7],[190,50,50,.35,'cool'],[380,150,60,.5]],
  spots:{win:{x:190,y:108,r:26},gram:{x:268,y:138,r:26},books:{x:76,y:108,r:36},bar:{x:340,y:156,r:50},table:{x:160,y:206,r:40},hideB:{x:418,y:236,r:36}}},
 office:{name:'支配人室',w:320,h:240,wall:96,amb:'#5f4a55',step:'carpet',music:'quiet',
  paint(g,S){wallPanel(g,320,96,{pat:'wood',paper:[C.d1,C.d1]});floorWood(g,0,96,320,144);wallAt(g,P.window(44,62,'night'),160,10);wallAt(g,P.curtain(14,74,'l'),132,8);wallAt(g,P.curtain(14,74,'l'),188,8);wallAt(g,P.bookshelf(62,88,5),40,8);['man','man','man'].forEach((k,i)=>wallAt(g,P.paint('man',22,28),222+i*30,22));rug(g,60,130,200,96,'g')},
  props(){return[pr(P.bigdesk(),160,168,{d:26}),pr(P.safe(),290,128,{d:14}),pr(P.armchair('g'),70,210),pr(P.plant(),300,226),pr(P.hatstand(),92,124,{d:6})]},hang:[],
  lights:[[118,124,100,1],[160,50,50,.35,'cool'],[250,40,60,.5],[160,180,90,.5]],spots:{desk:{x:160,y:172,r:46},port:{x:252,y:102,r:36},safe:{x:290,y:132,r:24},books:{x:40,y:102,r:30}}},
 hall2:{name:'二階廊下',w:760,h:226,wall:100,amb:'#604a58',step:'carpet',music:'quiet',
  paint(g,S){wallPanel(g,760,100,{pat:'damask',paper:[C.d1,C.d2]});floorWood(g,0,100,760,126);runner(g,0,134,760,52);
   [['108',80],['203',196],['212',312],['301',528],['305',644]].forEach(d=>{wallAt(g,P.door(),d[1],26);plate(g,d[1],14,d[0])});
   wallAt(g,P.elevator(),420,10);wallAt(g,P.callPlate(),462,56);for(const x of[138,254,364,474,586])wallAt(g,P.sconce(),x,30);wallAt(g,P.window(44,66,'night'),714,12);wallAt(g,P.curtain(14,78,'w'),686,8);wallAt(g,P.curtain(14,78,'w'),742,8);wallAt(g,P.paint('sea',30,24),26,34)},
  props(){return[pr(P.bench(),700,206,{d:12}),pr(P.tableLamp(),642,206,{d:10}),pr(P.vase(),744,136,{d:8}),pr(P.plant(),24,212)]},hang:[],
  lights:[[138,40,70,.8],[254,40,70,.8],[364,40,60,.7],[474,40,70,.8],[586,40,70,.8],[642,162,70,.8],[714,60,60,.4,'cool'],[80,150,60,.4],[300,160,90,.4],[528,160,90,.4]],
  spots:{d108:{x:80,y:106,r:24},d203:{x:196,y:106,r:24},d212:{x:312,y:106,r:24},d301:{x:528,y:106,r:24},d305:{x:644,y:106,r:24},elev:{x:420,y:108,r:26},bench:{x:700,y:196,r:44},win:{x:714,y:108,r:24},sea:{x:26,y:108,r:22},hideC:{x:744,y:140,r:26}},exits:[]},
 r108:{name:'ROOM 108',w:340,h:236,wall:96,amb:'#66587a',step:'carpet',music:'box',
  paint(g,S){wallPanel(g,340,96,{pat:'star',paper:[C.n2,C.n4],trim:[C.n1,C.n2,C.n3,C.n5]});floorWood(g,0,96,340,140,[C.d3,C.d4,C.d2]);wallAt(g,P.window(44,58,'moon'),170,10);wallAt(g,P.curtain(12,70,'i'),142,8);wallAt(g,P.curtain(12,70,'i'),198,8);wallAt(g,P.drawing(0),250,22);wallAt(g,P.drawing(2),286,30);
   g.e(170,186,62,28,C.n2).e(170,185,60,26,C.n3).eo(170,185,54,22,C.g3).p([[170,168],[175,180],[190,181],[178,188],[182,200],[170,192],[158,200],[162,188],[150,181],[165,180]],C.g3)},
  props(){return[pr(P.kidbed(),60,170,{d:44}),pr(P.tent(),294,170,{d:18}),pr(P.toybox(),238,130,{d:12}),pr(P.blocks(),206,214,{d:8}),pr(P.train(),130,212,{d:6}),pr(P.nightstand(),110,126,{d:8})]},hang:[],
  lights:[[110,78,90,1],[170,50,60,.5,'cool'],[294,150,60,.7],[170,190,80,.5]],spots:{toy:{x:238,y:134,r:26},tent:{x:294,y:172,r:32},draw:{x:268,y:102,r:26},train:{x:130,y:208,r:24},win:{x:170,y:102,r:20}}},
 r203:{name:'ROOM 203',w:340,h:236,wall:96,amb:'#614b50',step:'wood',music:'quiet',
  paint(g,S){wallPanel(g,340,96,{pat:'stripe',paper:[C.d1,C.d2]});floorWood(g,0,96,340,140);wallAt(g,P.window(44,60,'night'),266,10);wallAt(g,P.curtain(12,72,'l'),238,8);wallAt(g,P.curtain(12,72,'l'),294,8);
   const ck=(x,y,r,h,m)=>{g.e(x,y,r+2,r+2,C.g1).e(x,y,r+1,r+1,C.g2).e(x,y,r,r,C.i5);const a=h*Math.PI/6,b=m*Math.PI/30;g.l(x,y,x+Math.sin(a)*r*.5,y-Math.cos(a)*r*.5,C.ink).l(x,y,x+Math.sin(b)*r*.8,y-Math.cos(b)*r*.8,C.d3)};ck(116,24,9,2.5,30);ck(146,44,7,9,0);ck(174,22,11,2.5,30);ck(204,46,6,5,45);ck(120,52,6,11,10);ck(178,54,5,2.5,30);rug(g,90,138,160,84,'w')},
  props(){return[pr(P.bed('w'),50,190,{d:52}),pr(P.writing(),160,138,{d:14}),pr(P.chair(),166,164,{d:8}),pr(P.wardrobe(),312,128,{d:12}),pr(P.armchair('g'),286,206),pr(P.nightstand(),106,126,{d:8})]},hang:[],
  lights:[[140,98,90,1],[106,80,60,.7],[266,50,50,.35,'cool'],[200,180,80,.4]],spots:{clocks:{x:200,y:102,r:22},letters:{x:150,y:144,r:26},ward:{x:312,y:132,r:20},arm:{x:286,y:206,r:26}}},
 r212:{name:'ROOM 212',w:340,h:236,wall:96,amb:'#4f5c5c',step:'grass',music:'quiet',
  paint(g,S){wallPanel(g,340,96,{pat:'leaf',paper:[C.l0,C.l1],trim:[C.l0,C.d2,C.d3,C.d4]});floorWood(g,0,96,340,140,[C.d2,C.d3,C.d1]);wallAt(g,P.window(56,62,'moon'),170,10);wallAt(g,P.curtain(14,74,'l'),134,8);wallAt(g,P.curtain(14,74,'l'),206,8);wallAt(g,P.paint('forest',44,32),264,24);
   srand(77);g.e(170,180,104,38,C.l1);for(let i=0;i<90;i++){const a=rnd()*6.28,r=Math.sqrt(rnd());const x=170+Math.cos(a)*r*98,y=180+Math.sin(a)*r*34;g.r(x,y,3,1,C.l2).px(x+1,y-1,i%5?C.l3:C.l4)}[[110,170],[214,196],[150,204],[236,168]].forEach(p=>g.r(p[0],p[1]-3,3,2,C.i4).px(p[0]+1,p[1]-1,C.l4))},
  props(){return[pr(P.birch(),30,150,{d:8}),pr(P.birch(),84,130,{d:8}),pr(P.birch(),316,136,{d:8}),pr(P.bed('g'),292,214,{d:44}),pr(P.hatstand(),232,126,{d:6}),pr(P.writing(),60,206,{d:12})]},hang:[],
  lights:[[34,160,90,.9],[170,50,80,.55,'cool'],[170,180,90,.45],[280,120,60,.5]],spots:{hats:{x:232,y:130,r:22},forest:{x:264,y:104,r:22},desk:{x:60,y:206,r:28},tree:{x:84,y:132,r:22}}},
 r301:{name:'ROOM 301',w:340,h:230,wall:96,amb:'#525f82',step:'wood',music:'quiet',
  paint(g,S){wallPanel(g,340,96,{pat:'none',paper:[C.n2,C.n2],trim:[C.n1,C.n2,C.n3,C.n4]});floorWood(g,0,96,340,134,[C.s1,C.s2,C.s0]);wallAt(g,P.window(92,68,'moon'),170,8);wallAt(g,P.curtain(16,80,'i'),114,6);wallAt(g,P.curtain(16,80,'i'),226,6);
   g.a(.18).p([[130,97],[210,97],[250,220],[120,220]],C.n5).a(1);g.box(268,26,34,40,C.i4,C.g1).r(271,29,28,5,C.n3);for(let i=0;i<6;i++)g.r(272,37+i*4,8,1,C.i1).r(283,37+i*4,14,1,C.i2);g.r(283,53,14,3,C.w4)},
  props(){return[pr(P.bed('s'),48,184,{d:46}),pr(P.chair('n'),150,140,{d:8}),pr(P.chair('n'),190,140,{d:8}),pr(P.radio(),110,126,{d:10}),pr(P.shoes(),304,214,{d:6}),pr(P.trunk(),300,150,{d:12})]},hang:[],
  lights:[[170,60,110,.9,'cool'],[170,150,90,.6,'cool'],[110,96,40,.5]],spots:{time:{x:285,y:104,r:20},shoes:{x:304,y:210,r:22},chairs:{x:170,y:142,r:32},radio:{x:110,y:130,r:20},trunk:{x:300,y:152,r:26}}},
 r305:{name:'ROOM 305',w:340,h:236,wall:96,amb:'#705a62',step:'carpet',music:'quiet',
  paint(g,S){wallPanel(g,340,96,{pat:'damask',paper:[C.i1,C.i0],trim:[C.i0,C.i1,C.i2,C.i4]});floorWood(g,0,96,340,140,[C.d3,C.d4,C.d2]);wallAt(g,P.window(44,60,'night'),210,10);wallAt(g,P.curtain(16,74,'i'),180,8);wallAt(g,P.curtain(16,74,'i'),240,8);wallAt(g,P.paint('rose',30,38),282,18);rug(g,84,138,176,86,'p')},
  props(){return[pr(P.fireplace(),110,106,{d:12}),pr(P.vanity(),300,144,{d:12}),pr(P.dressform(),260,130,{d:6}),pr(P.bed('p'),46,202,{d:46}),pr(P.vase(),180,122,{d:6}),pr(P.lowTable(),180,196,{d:16}),pr(P.armchair(),290,212)]},hang:[],
  lights:[[110,92,100,1.05,'fire'],[282,60,60,.7],[180,170,90,.6],[210,50,40,.35,'cool']],spots:{van:{x:300,y:148,r:28},dress:{x:260,y:132,r:18},fire:{x:110,y:112,r:32},vase:{x:180,y:124,r:18},score:{x:180,y:192,r:30}}},
 archive:{name:'資料保管室',w:440,h:262,wall:100,amb:'#3e3a50',step:'stone',music:'archive',
  paint(g,S){wallPanel(g,440,100,{pat:'brick',paper:[C.ink2,C.s1,C.s0],nowain:1});floorStone(g,0,100,440,162);wallAt(g,P.elevator(),60,10);wallAt(g,P.callPlate(),100,56);[142,232,322].forEach((x,i)=>wallAt(g,P.ledgerShelf(84,i+1),x,8));wallAt(g,P.door('old'),406,26);rug(g,130,150,180,80,'g',0);g.r(0,0,440,4,C.s1);for(let i=0;i<4;i++)g.r(20+i*120,0,3,10,C.s2)},
  props(){return[pr(P.worktable(),220,200,{d:18}),pr(P.crate(),34,220),pr(P.crate(),76,234),pr(P.ledgerShelf(60,9),408,226,{d:14}),pr(P.stool(),220,222,{d:8,solid:0})]},hang:[[()=>spr('bulb',24,42,g=>{g.r(11,0,1,24,C.ink).p([[4,32],[20,32],[15,24],[9,24]],C.l2).r(4,32,16,1,C.l4).r(10,33,4,4,C.g5)}),220,0]],
  lights:[[220,150,120,1.1],[60,50,50,.4],[406,50,40,.25],[232,60,70,.4]],spots:{table:{x:220,y:204,r:44},shelf:{x:232,y:106,r:50},elev:{x:60,y:108,r:26},store:{x:406,y:106,r:24},crate:{x:56,y:226,r:34}},exits:[]},
 storage:{name:'物置',w:340,h:236,wall:90,amb:'#3a3a54',step:'stone',music:'archive',
  paint(g,S){wallPanel(g,340,90,{pat:'brick',paper:[C.ink2,C.s1,C.s0],nowain:1});floorStone(g,0,90,340,146);wallAt(g,P.window(36,30,'night'),200,8);wallAt(g,P.paint('sea',40,30),110,40);g.a(.15).p([[184,90],[218,90],[250,230],[150,230]],C.n5).a(1)},
  props(){return[pr(P.sheeted(70,60),60,140,{d:16}),pr(P.sheeted(90,50),270,132,{d:16}),pr(P.horse(),206,142,{d:10}),pr(P.crate(),30,206),pr(P.crate(),68,216),pr(P.umbstand(),148,122,{d:6}),pr(P.trunk(),292,206),pr(P.sheeted(50,56),312,176,{d:12})]},hang:[],
  lights:[[200,60,100,.6,'cool'],[148,110,60,.7],[170,200,80,.45]],spots:{umb:{x:148,y:126,r:24},horse:{x:206,y:146,r:28},sheet:{x:270,y:136,r:36},trunk:{x:292,y:208,r:28},sea:{x:110,y:96,r:18}}},
 hall000:{name:'――',w:280,h:470,wall:104,amb:'#40304a',step:'carpet',music:'none',
  paint(g,S){g.r(0,0,280,470,C.ink);const W=170,x0=55;g.at(x0,0);wallPanel(g,W,104,{pat:'stripe',paper:[C.w0,C.d1]});floorWood(g,0,104,W,366,[C.d1,C.d2,C.d0]);runner(g,W/2-26,104,52,366,true);wallAt(g,P.door('pale'),W/2,28);plate(g,W/2,16,'000');wallAt(g,P.sconce(),30,34);wallAt(g,P.sconce(),W-30,34);
   for(let i=0;i<4;i++){const y=140+i*84;for(const x of[14,W-14]){g.r(x-9,y,18,26,C.d3).r(x-9,y,18,2,C.d5).r(x-9,y+24,18,3,C.d0);wallAt(g,P.vase(),x,y-26)}}g.at(0,0);
   for(const x of[49,225]){g.r(x,0,6,470,C.d0).r(x+(x<100?5:0),0,1,470,C.d3)}},
  props(){return[]},hang:[],solids:[[55,130,24,340],[201,130,24,340]],lights:[[140,60,90,.9],[85,48,40,.6],[195,48,40,.6]],walk:[82,104,116,366],spots:{door:{x:140,y:110,r:26}},
  exits:[{x:128,y:100,w:24,h:10,dir:'u',to:'r000',tx:180,ty:236}]},
 r000:{name:'ROOM 000',w:360,h:250,wall:100,amb:'#86695c',step:'wood',music:'room000',
  paint(g,S){wallPanel(g,360,100,{pat:'star',paper:[C.d3,C.d4],trim:[C.d3,C.d4,C.d5,C.d6]});floorWood(g,0,100,360,150,[C.d4,C.d5,C.d3]);wallAt(g,P.window(50,62,'moon'),110,12);wallAt(g,P.curtain(13,74,'i'),78,10);wallAt(g,P.curtain(13,74,'i'),142,10);
   [[172,16,1],[172,46,3],[262,16,2],[262,46,4]].forEach(d=>wallAt(g,P.drawing(d[2]),d[0],d[1]));const c=P.drawing(0);g.r(192,12,50,42,C.g2).r(193,13,48,40,C.g4).r(195,15,44,36,C.i4);g.x.drawImage(c,0,1,30,22,198,17,38,32);
   g.r(330,6,14,90,C.d6).r(330,6,1,90,C.g4);[70,62,55].forEach((y,i)=>g.r(332,y,8,1,C.w3).r(334,y+2,4,1,C.d3));rug(g,110,150,150,76,'i')},
  props(){return[pr(P.kidbed(),46,190,{d:44}),pr(P.kiddesk(),217,138,{d:12}),pr(P.kidchair(),217,160,{d:6,solid:0}),pr(P.horse(),318,176,{d:10}),pr(P.toybox(),300,128,{d:12}),pr(P.blocks(),146,206,{d:8}),pr(P.train(),232,214,{d:6}),pr(P.nightstand(),94,130,{d:8})]},hang:[],
  lights:[[94,84,100,1.05],[217,60,90,.8],[110,50,60,.45,'cool'],[180,190,110,.6],[300,120,70,.6]],spots:{hotelpic:{x:217,y:112,r:16},photo:{x:217,y:140,r:30},pics:{x:172,y:108,r:20},pics2:{x:262,y:108,r:18},bed:{x:46,y:190,r:34},height:{x:336,y:108,r:20},horse:{x:318,y:178,r:24},toy:{x:300,y:132,r:22},book:{x:94,y:134,r:20}}}
};
Object.entries(Rooms).forEach(([k,r])=>{r.id=k;r.exits=r.exits||[]});
Rooms.restaurant.exits.push(EXB(Rooms.restaurant,'lobby',190,130));Rooms.lounge.exits.push(EXB(Rooms.lounge,'lobby',684,130));Rooms.office.exits.push(EXB(Rooms.office,'lobby',282,130));
[['108',80],['203',196],['212',312],['301',528],['305',644]].forEach(d=>Rooms['r'+d[0]].exits.push(EXB(Rooms['r'+d[0]],'hall2',d[1],118)));
Rooms.storage.exits.push(EXB(Rooms.storage,'archive',406,118));Rooms.hall000.exits.push({x:114,y:460,w:52,h:12,dir:'d',to:'lobby',tx:768,ty:132,mat:1});Rooms.r000.exits.push(EXB(Rooms.r000,'hall000',140,124));
/* 出口の敷物 */
function mat(g,e,R){g.r(e.x-2,R.h-9,e.w+4,9,C.w0).r(e.x,R.h-8,e.w,1,C.g2).r(e.x,R.h-8,1,8,C.g2).r(e.x+e.w-1,R.h-8,1,8,C.g2);const m=e.x+e.w/2;g.p([[m-4,R.h-5],[m+5,R.h-5],[m,R.h-1]],C.g3)}
function roomCanvas(R,S){const g=new G(R.w,R.h);R.paint(g,S);R.exits.forEach(e=>e.mat&&mat(g,e,R));return g.c}
/* 光：段のある円 */
const LC={warm:[255,196,128],fire:[255,160,86],cool:[132,156,230]};
function lightSpr(r,k){return _cache['L'+r+k]||(_cache['L'+r+k]=(()=>{const c=mk(r*2,r*2),x=c.getContext('2d'),n=6,im=x.createImageData(r*2,r*2),K=LC[k];for(let j=0;j<r*2;j++)for(let i=0;i<r*2;i++){const d=Math.hypot(i-r+.5,(j-r+.5)*1.15)/r;if(d>=1)continue;const v=Math.ceil((1-d)*n)/n,o=(j*r*2+i)*4;im.data[o]=K[0];im.data[o+1]=K[1];im.data[o+2]=K[2];im.data[o+3]=v*v*200}x.putImageData(im,0,0);return c})())}
