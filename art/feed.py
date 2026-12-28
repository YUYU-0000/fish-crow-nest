# 饿值用的图，包含乌鸦扭头，一颗浆果和花生碎屑。
# 在原图上改格子，乌鸦朝右，小鱼朝左，坐标按列和行排。
# 运行 python feed.py 生成 preview/feed_keys.png。
import os
from PIL import Image, ImageDraw, ImageFont
exec(open('walk.py').read().split('def draw')[0])

F_BOTH = '......N..N......'
CBASE = crow + [F_BOTH]


def grid(rows, w=16):
    return [list(r.ljust(w, '.')) for r in rows]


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


# 乌鸦扭头不吃。
PREEN = ['.....oooo.......', '....oBBBBo......', '...oBBHBBBo.....', '...oKKBBBBBo....', '...oBBBBBBBo....', '...oBBBBBBBBo...', '..oBBBBBBBBBBo..', '..ooBBBBBBBBBo..', '.oBBBDDDDBBBBo..', 'oBBBDDDDDDBBBo..', 'oBBDDDDDDBBBo...', '.oBBBBBBBBBo....', '..ooooooooo.....', '......N..N......']


def crow_turn_away():
    g = grid(PREEN)
    put(g, [(4, 3), (5, 3)], 'B'); put(g, [(4, 4), (5, 4)], 'K')       # 闭眼。
    put(g, [(5, 5)], 'E')                                              # 脸红，点在眼睛靠后那格正下方。
    return g


# 浆果。
BERRY = ['.g', 'xH', 'yx']
BC = {'g': '#5E8A4E', 'x': '#B5524A', 'y': '#8E3E38', 'H': '#F2B8B0'}

# 花生碎屑。
CRUMB = {'a': '#CDA574', 'b': '#A9824F'}


def make():
    return {
        'crow_snub': spr(crow_turn_away(), dict(cc, E='#F07A8E')),
        'berry_one': spr(grid(BERRY, 2), BC),
    }


if __name__ == '__main__':
    new = make()
    S, CW = 9, 24
    fp = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
    font = ImageFont.truetype(fp if os.path.exists(fp) else 'C:/Windows/Fonts/msyhbd.ttc', 24)

    def cell(paint):
        c = Image.new('RGB', (CW, CW), hx('#5E3B27'))
        for x in range(CW):
            for y in range(19, CW): c.putpixel((x, y), hx('#7B4F33'))
        paint(c)
        return c

    def at(im, x=None):
        return lambda c: c.paste(im, (CW // 2 - im.width // 2 if x is None else x, 19 - im.height), im)

    crow_n = spr(grid(CBASE), cc)
    peck = grid(CBASE, 18); put(peck, [(15, 4)], 'N'); put(peck, [(16, 4), (15, 5)], 'o'); peck = spr(peck, cc)
    fish_im = spr(grid(fish + ['................']), fc)

    def carry(c):                                   # 乌鸦叼着一颗浆果，蒂夹在嘴尖，果子挂在下面。
        c.paste(peck, (3, 19 - peck.height), peck)
        b = new['berry_one']; c.paste(b, (3 + 16, 19 - peck.height + 4), b)

    def crumbs(c):
        for x, y, k in [(7, 18, 'a'), (9, 18, 'b'), (12, 18, 'a'), (14, 17, 'b'), (16, 18, 'a')]:
            c.putpixel((x, y), hx(CRUMB[k]))

    def berry_floor(c):
        b = new['berry_one']; c.paste(b, (11, 19 - b.height), b)

    rows = [[('平时', at(crow_n)), ('不要：扭头', at(new['crow_snub']))],
            [('叼一颗浆果', carry), ('地上的浆果', berry_floor), ('花生碎屑', crumbs)]]
    out = Image.new('RGB', (3 * (CW * S + 10) + 10, 2 * (CW * S + 50) + 10), hx('#2A1A10'))
    d = ImageDraw.Draw(out)
    for j, row in enumerate(rows):
        for i, (name, paint) in enumerate(row):
            X = 10 + i * (CW * S + 10); Y = 10 + j * (CW * S + 50)
            out.paste(cell(paint).resize((CW * S, CW * S), Image.NEAREST), (X, Y + 40))
            d.text((X + 6, Y + 2), name, font=font, fill=(246, 231, 210))
    os.makedirs('preview', exist_ok=True)
    out.save('preview/feed_keys.png')
