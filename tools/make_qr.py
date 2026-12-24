"""トップと各ゲームの QR コード画像（下にタイトル）をつくる。  python3 tools/make_qr.py"""
import pathlib, sys
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qr import encode

root = pathlib.Path(__file__).resolve().parent.parent
out = root / 'qr'
out.mkdir(exist_ok=True)
ITEMS = [  # (ファイル名, タイトル, 小見出し, URL, アクセント色)
    ('top',       'あそびば',     'トップ',      'https://iz3ico.github.io/app/', (159, 198, 255)),
    ('bokyaku',   '忘却の都市',   'さんぽ',      'https://iz3ico.github.io/app/bokyaku/', (127, 195, 255)),
    ('hoshiyomi', '星詠みガチャ', 'ガチャ',      'https://iz3ico.github.io/app/hoshiyomi/', (242, 196, 106)),
    ('yumenofuchi', '夢のふち',   'ホラー',      'https://iz3ico.github.io/app/yumenofuchi/', (143, 224, 180)),
    ('neontrace', 'NEON TRACE',   'スナイパー',  'https://iz3ico.github.io/app/neontrace/', (0, 240, 255)),
    ('dreamscape', 'DREAMSCAPE',  'さんぽ・迷宮', 'https://iz3ico.github.io/app/dreamscape/', (159, 232, 228)),
    ('nchomechopo', 'んちょめちょぽ', 'アクション', 'https://iz3ico.github.io/app/nchomechopo/', (180, 224, 143)),
    ('atelier', 'ひだまりのアトリエ', 'お絵描き', 'https://iz3ico.github.io/app/atelier/', (232, 185, 138)),
    ('taketori', '竹取物語', '竹切り探索', 'https://iz3ico.github.io/app/taketori/', (223, 210, 122)),
    ('antique', 'THE ANTIQUE ROOM', '洋館さんぽ', 'https://iz3ico.github.io/app/antique/', (232, 154, 160)),
    ('desktop404', 'DESKTOP 404', 'ホラー', 'https://iz3ico.github.io/app/desktop404/', (159, 180, 200)),
    ('lasttick', 'THE LAST TICK', 'パズル', 'https://iz3ico.github.io/app/lasttick/', (232, 184, 106)),
    ('wrongpotion', 'WRONG POTION', '調合・経営', 'https://iz3ico.github.io/app/wrongpotion/', (201, 160, 232)),
    ('biosphere', 'LITTLE BIOSPHERE', '星を育てる箱庭', 'https://iz3ico.github.io/app/biosphere/', (142, 230, 189)),
    ('blackrun', 'BLACK//RUN', 'ランナー', 'https://iz3ico.github.io/app/blackrun/', (40, 40, 40)),
    ('skybound', 'SKYBOUND', 'アクション', 'https://iz3ico.github.io/app/skybound/', (176, 132, 52)),
    ('gemgallery', 'GEM GALLERY', '宝石鑑賞', 'https://iz3ico.github.io/app/gemgallery/', (120, 132, 176)),
    ('deepsmile', 'DEEP SMILE', '深海ホラー', 'https://iz3ico.github.io/app/deepsmile/', (150, 140, 80)),
    ('bottled', 'BOTTLED WORLDS', '作業タイマー', 'https://iz3ico.github.io/app/bottled/', (110, 140, 90)),
    ('zombiebeat', 'ZOMBIE BEAT!', 'リズムアクション', 'https://iz3ico.github.io/app/zombiebeat/', (190, 40, 120)),
    ('seraphim', 'SERAPHIM', '弾幕シューティング', 'https://iz3ico.github.io/app/seraphim/', (168, 132, 60)),
    ('afterquest', 'AFTER THE QUEST', '眺める', 'https://iz3ico.github.io/app/afterquest/', (196, 120, 64)),
    ('campfire', 'CAMPFIRE', '眺める', 'https://iz3ico.github.io/app/campfire/', (206, 112, 44)),
    ('eternal', 'THE ETERNAL EXPRESS', '眺める', 'https://iz3ico.github.io/app/eternal/', (176, 138, 62)),
    ('azure', 'AZURE', '眺める', 'https://iz3ico.github.io/app/azure/', (96, 112, 190)),
    ('littlesquare', 'THE LITTLE SQUARE', '眺める', 'https://iz3ico.github.io/app/littlesquare/', (176, 116, 60)),
    ('unseen', 'THE UNSEEN', '逃げる', 'https://iz3ico.github.io/app/unseen/', (150, 50, 46)),
    ('deadzone', 'DEAD ZONE', '撃つ', 'https://iz3ico.github.io/app/deadzone/', (180, 60, 44)),
    ('kissaten', 'ANTIQUE KISSATEN', '眺める', 'https://iz3ico.github.io/app/kissaten/', (170, 120, 70)),
    ('pond', 'THE POND', '眺める', 'https://iz3ico.github.io/app/pond/', (96, 160, 120)),
    ('court', 'THE MOST USELESS COURT', '裁く', 'https://iz3ico.github.io/app/court/', (150, 118, 60)),
    ('sushi', 'SUSHI INFINITY', '食べる', 'https://iz3ico.github.io/app/sushi/', (200, 90, 50)),
    ('natsukage', 'NATSUKAGE', '夏の縁側', 'https://iz3ico.github.io/app/natsukage/', (140, 190, 120)),
    ('doglife', 'DOG LIFE', 'まんまる犬の観察', 'https://iz3ico.github.io/app/doglife/', (176, 140, 100)),
]
SERIF = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc'
SANS = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
INK = (16, 26, 52)

def card(title, sub, url, accent, W=720):
    m = encode(url)
    n = len(m)
    quiet = 4
    mod = (W - 120) // (n + quiet * 2)
    qs = mod * (n + quiet * 2)
    H = 60 + qs + 190
    im = Image.new('RGB', (W, H), (255, 255, 255))
    d = ImageDraw.Draw(im)
    ox, oy = (W - qs) // 2, 60
    for y in range(n):
        for x in range(n):
            if m[y][x]:
                d.rectangle([ox + (x + quiet) * mod, oy + (y + quiet) * mod,
                             ox + (x + quiet + 1) * mod - 1, oy + (y + quiet + 1) * mod - 1], fill=INK)
    ty = oy + qs + 18
    f_sub = ImageFont.truetype(SANS, 22, index=0)
    f_ttl = ImageFont.truetype(SERIF, 54, index=0)
    sw = d.textlength(sub, font=f_sub)
    d.rounded_rectangle([(W - sw) / 2 - 18, ty, (W + sw) / 2 + 18, ty + 36], radius=18, fill=accent)
    d.text((W / 2, ty + 18), sub, font=f_sub, fill=INK, anchor='mm')
    # 字間をあけてタイトル
    sp = 10
    widths = [d.textlength(ch, font=f_ttl) for ch in title]
    tw = sum(widths) + sp * (len(title) - 1)
    size = 54
    while tw > W - 80 and size > 30:  # 長いタイトルは文字を小さく
        size -= 2; f_ttl = ImageFont.truetype(SERIF, size, index=0); sp = 8
        widths = [d.textlength(ch, font=f_ttl) for ch in title]
        tw = sum(widths) + sp * (len(title) - 1)
    x = (W - tw) / 2
    for ch, w in zip(title, widths):
        d.text((x, ty + 60), ch, font=f_ttl, fill=INK)
        x += w + sp
    d.rectangle([0, H - 8, W, H], fill=accent)
    return im

cards = []
for fn, title, sub, url, acc in ITEMS:
    im = card(title, sub, url, acc)
    im.save(out / f'qr_{fn}.png')
    cards.append(im)
# まとめて 1 枚（印刷用）
gap = 40
cw, ch = cards[0].size
sheet = Image.new('RGB', (cw * len(cards) + gap * (len(cards) + 1), ch + gap * 2), (235, 239, 247))
for i, im in enumerate(cards):
    sheet.paste(im, (gap + i * (cw + gap), gap))
sheet.save(out / 'qr_all.png')
print('ok', [c.size for c in cards[:1]], sheet.size)
