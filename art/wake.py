# 被吵醒用的图，包含两只的困眼和乌鸦埋头。
# 在原图上改格子，乌鸦朝右，小鱼朝左，坐标按列和行排。
# 运行 python wake.py 生成 preview/wake_keys.png，前面放平时和睡着对照。
import os
from PIL import Image, ImageDraw, ImageFont
exec(open('walk.py').read().split('def draw')[0])

F_BOTH = '......N..N......'
CBASE = crow + [F_BOTH]
FBASE = fish
CE = [(10, 3), (11, 3), (10, 4), (11, 4)]   # 乌鸦眼睛二乘二，平时上白黑下黑黑，前面在第 11 列。
FE = [(4, 3), (5, 3), (4, 4), (5, 4)]       # 小鱼眼睛二乘二，平时上白黑下黑黑，前面在第 4 列。


def grid(rows):
    return [list(r) for r in rows]


def put(g, pts, ch):
    for x, y in pts:
        if 0 <= y < len(g) and 0 <= x < len(g[0]):
            g[y][x] = ch


def spr(g, cols):
    im = Image.new('RGBA', (len(g[0]), len(g)), (0, 0, 0, 0)); p = im.load()
    for y, row in enumerate(g):
        for x, ch in enumerate(row):
            if ch in cols: p[x, y] = hx(cols[ch]) + (255,)
    return im


def crow_drowsy(g):     # 睡着那条线上面只在眼珠正前面露出一格，眼皮抬起一条缝。
    put(g, CE[:1], 'B'); put(g, CE[1:], 'K')


def fish_drowsy(g):     # 眼皮盖住一半，缝里留着平时那颗白亮点。
    put(g, [(4, 3)], 'W'); put(g, [(5, 3)], 'O'); put(g, [(4, 4), (5, 4)], 'K')


def crow_drowsy_rows():  # 不带脚的乌鸦原图换成困眼，用来导出困着慢走的图集。
    g = grid(crow); crow_drowsy(g)
    return [''.join(r) for r in g]


def crow_shut(g):
    put(g, CE[:2], 'B'); put(g, CE[2:], 'K')


def fish_shut(g):
    put(g, FE[:2], 'O'); put(g, FE[2:], 'K')


# 理毛转头那张再往下埋一格，闭眼。
PREEN2 = ['................', '.....oooo.......', '....oBBBBo......', '...oBBHBBBo.....', '...oKKBBBBBo....', '...oBBBBBBBBo...', '..oBBBBBBBBBBo..', '..ooBBBBBBBBBo..', '.oBBBDDDDBBBBo..', 'oBBBDDDDDDBBBo..', 'oBBDDDDDDBBBo...', '.oBBBBBBBBBo....', '..ooooooooo.....', '......N..N......']


def crow_tuck():
    g = grid(PREEN2)
    head = [r[:] for r in g[1:6]]
    g[1] = list('.' * 16)
    for i, r in enumerate(head):
        for x, ch in enumerate(r):
            if x <= 11 and ch != '.': g[2 + i][x] = ch
    put(g, [(4, 5), (5, 5)], 'B'); put(g, [(4, 6), (5, 6)], 'K')
    put(g, [(3, 4), (3, 5)], 'o')
    return g


def make():
    out = {}
    g = grid(CBASE); crow_drowsy(g); out['crow_drowsy'] = spr(g, cc)
    out['crow_tuck'] = spr(crow_tuck(), cc)
    g = grid(FBASE); fish_drowsy(g); out['fish_drowsy'] = spr(g, fc)
    return out


if __name__ == '__main__':
    new = make()
    g = grid(CBASE); crow_shut(g); cshut = spr(g, cc)
    g = grid(FBASE); fish_shut(g); fshut = spr(g, fc)
    rows = [[('平时', spr(grid(CBASE), cc)), ('睡着', cshut), ('困眼', new['crow_drowsy']), ('埋头', new['crow_tuck'])],
            [('平时', spr(grid(FBASE), fc)), ('睡着', fshut), ('困眼', new['fish_drowsy'])]]
    S, CW = 9, 24
    fp = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
    font = ImageFont.truetype(fp if os.path.exists(fp) else 'C:/Windows/Fonts/msyhbd.ttc', 26)
    out = Image.new('RGB', (4 * (CW * S + 10) + 10, 2 * (CW * S + 50) + 10), hx('#2A1A10'))
    d = ImageDraw.Draw(out)
    for j, row in enumerate(rows):
        for i, (name, im) in enumerate(row):
            cell = Image.new('RGB', (CW, CW), hx('#5E3B27'))
            for x in range(CW):
                for y in range(19, CW): cell.putpixel((x, y), hx('#7B4F33'))
            cell.paste(im, (CW // 2 - im.width // 2, 19 - im.height), im)
            X = 10 + i * (CW * S + 10); Y = 10 + j * (CW * S + 50)
            out.paste(cell.resize((CW * S, CW * S), Image.NEAREST), (X, Y + 40))
            d.text((X + 6, Y + 2), name, font=font, fill=(246, 231, 210))
    os.makedirs('preview', exist_ok=True)
    out.save('preview/wake_keys.png')
