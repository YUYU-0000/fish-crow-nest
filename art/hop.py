# 小鱼和乌鸦蹦跳逐帧像素画，避免整体缩放导致外轮廓缺边或嘴下描边变宽。
# 每套图集横向排六帧，依次对应蓄力，上升，最高点，下落，落地和回弹。
import os
from PIL import Image, ImageDraw, ImageFont

exec(open('walk.py').read().split('def draw')[0])

F_BOTH = '......N..N......'
CBASE = crow + [F_BOTH]
FBASE = fish

FISH_CW, FISH_CH, FISH_OX = 20, 14, 10
CROW_CW, CROW_CH, CROW_OX = 20, 16, 10

# 小鱼蹦跳帧，朝左，眼睛二乘二与粉色嘴一格保持不变，外缘单格深棕描边闭环。
FISH_F0 = [
    '.....ooooo.......',
    '...ooHHOOOo...oo.',
    '..oHOOOOOOOo.oTTo',
    '.oOOWKOOOOOOoTTo.',
    'oPOOKKOOOOOOOTo..',
    'oOOOOOOOOOOOOTo..',
    '.oBBBBOOOOOSoTTo.',
    '..oBBBOOOSSo.oTTo',
    '...oooSSSoo...oo.',
    '......oooo.......',
]
FISH_F1 = [
    '....ooo........',
    '...oHHOo.......',
    '..oHOOOOo...oo.',
    '.oOOWKOOOo.oTTo',
    '.oOOKKOOOOoTTo.',
    'oPOOOOOOOOOTo..',
    'oOOOOOOOOOOTo..',
    'oOBBBOOOOSoTTo.',
    '.oBBBOOOSSoTTo.',
    '..oBBOOSSo.oTTo',
    '...ooSSoo...oo.',
    '.....ooo.......',
]
FISH_F3 = [
    '....ooo........',
    '...oHHOo....oo.',
    '..oHOOOOo..oTTo',
    '.oOOWKOOOo.oTTo',
    '.oOOKKOOOOoTTo.',
    'oPOOOOOOOOOTo..',
    'oOOOOOOOOOOTo..',
    'oOBBBOOOOSoTTo.',
    '.oBBBOOOSSoTTo.',
    '..oBBOOSSo.oo..',
    '...ooSSoo......',
    '.....ooo.......',
]
FISH_F4 = [
    '.....oooooo.......',
    '...ooHHOOOOo...oo.',
    '..oHOOOOOOOOo.oTTo',
    '.oOOWKOOOOOOOoTTo.',
    'oPOOKKOOOOOOOOTo..',
    'oOBBBBOOOOOOSoTTo.',
    '.ooBBBOOOOSSo.oTTo',
    '...oooSSSSoo...oo.',
    '......ooooo.......',
]

# 乌鸦蹦跳帧，朝右，头部，眼睛，嘴与嘴下描边保持原样不变宽，外缘单格描边闭环。
CROW_F0 = [
    '.........oooo....',
    '........oBBBBo...',
    '.......oBHBBBBo..',
    '.......oBBBWKBooo',
    '.......oBBBKKBNNo',
    '......oBBBBPBBoo.',
    '...oooBBBBBBBBo..',
    '.ooBBBDDDDBBBBo..',
    'oBBBBDDDDDDBBBo..',
    'oBBBDDDDDDDBBo...',
    '.oBBBBBBBBBBBo...',
    '..ooooooooooo....',
    '.......N..N......',
]
CROW_F1 = [
    '.......oooo....',
    '......oBBBBo...',
    '.....oBHBBBBo..',
    '.....oBBBWKBooo',
    '.....oBBBKKBNNo',
    '....oBBBBPBBoo.',
    '...oBBBBBBBBo..',
    '..oBBBBBBBBBo..',
    '.oBBBBBBBBBo...',
    '.oBBDDDDBBBo...',
    'oBBDDDDDDBBo...',
    'oBBDDDDDDBBo...',
    '.oBBBBBBBBo....',
    '..oooooooo.....',
    '.....N..N......',
]
CROW_F4 = [
    '..........oooo....',
    '.........oBBBBo...',
    '........oBHBBBBo..',
    '........oBBBWKBooo',
    '........oBBBKKBNNo',
    '.....oooBBBBPBBoo.',
    '..oooBBBBDDDDBBo..',
    '.oBBBBDDDDDDDBBo..',
    'oBBBBDDDDDDDBBBo..',
    '.oBBBBBBBBBBBBBo..',
    '..ooooooooooooo...',
    '........N..N......',
]


def _check_closed(rows, has_feet=False):
    body = rows[:-1] if has_feet else rows
    h, w = len(body), len(body[0])
    for y in range(h):
        for x in range(w):
            ch = body[y][x]
            if ch in ('.', 'o'):
                continue
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if nx < 0 or ny < 0 or nx >= w or ny >= h or body[ny][nx] == '.':
                    raise ValueError(f'外轮廓未闭合 ({x}, {y})={ch}')


def _drowsy_fish(rows):
    g = [list(r) for r in rows]
    for y in range(len(g)):
        for x in range(len(g[0]) - 1):
            if g[y][x] == 'W' and g[y][x + 1] == 'K':
                g[y][x + 1] = 'O'
                return [''.join(r) for r in g]
    return rows


def _drowsy_crow(rows):
    g = [list(r) for r in rows]
    for y in range(len(g)):
        for x in range(len(g[0]) - 1):
            if g[y][x] == 'W' and g[y][x + 1] == 'K':
                g[y][x] = 'B'
                return [''.join(r) for r in g]
    return rows


def _spr(rows, pal):
    w, h = len(rows[0]), len(rows)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px = im.load()
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in pal:
                px[x, y] = hx(pal[ch]) + (255,)
    return im


def _paste_frame(sheet, idx, rows, pal, cw, ch, ox, anchor_x):
    im = _spr(rows, pal)
    dx = idx * cw + (ox - anchor_x)
    dy = ch - im.height
    sheet.paste(im, (dx, dy), im)


def _feet_center(rows):
    feet = [i for i, ch in enumerate(rows[-1]) if ch == 'N']
    return (feet[0] + feet[-1]) // 2 + 1


def make():
    fish_frames = [
        (FISH_F0, 8), (FISH_F1, 8), (FBASE, 8),
        (FISH_F3, 8), (FISH_F4, 9), (FBASE, 8),
    ]
    crow_frames = [
        (CROW_F0, _feet_center(CROW_F0)),
        (CROW_F1, _feet_center(CROW_F1)),
        (CBASE, _feet_center(CBASE)),
        (CROW_F1, _feet_center(CROW_F1)),
        (CROW_F4, _feet_center(CROW_F4)),
        (CBASE, _feet_center(CBASE)),
    ]
    for rows, _ in fish_frames:
        _check_closed(rows, False)
    for rows, _ in crow_frames:
        _check_closed(rows, True)

    out = {}
    for suffix, mod in [('', lambda r: r), ('_drowsy', _drowsy_fish)]:
        sh = Image.new('RGBA', (FISH_CW * 6, FISH_CH), (0, 0, 0, 0))
        for i, (rows, ax) in enumerate(fish_frames):
            _paste_frame(sh, i, mod(rows), fc, FISH_CW, FISH_CH, FISH_OX, ax)
        out[f'fish_hop{suffix}'] = sh

    for suffix, mod in [('', lambda r: r), ('_drowsy', _drowsy_crow)]:
        sh = Image.new('RGBA', (CROW_CW * 6, CROW_CH), (0, 0, 0, 0))
        for i, (rows, ax) in enumerate(crow_frames):
            _paste_frame(sh, i, mod(rows), cc, CROW_CW, CROW_CH, CROW_OX, ax)
        out[f'crow_hop{suffix}'] = sh

    return out


if __name__ == '__main__':
    sheets = make()
    os.makedirs('preview', exist_ok=True)
    S = 7
    CW, CH = 24, 22
    fp = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
    font = ImageFont.truetype(fp if os.path.exists(fp) else 'C:/Windows/Fonts/msyh.ttc', 18)
    items = [
        ('小鱼蹦跳', sheets['fish_hop'], FISH_CW, FISH_CH),
        ('乌鸦蹦跳', sheets['crow_hop'], CROW_CW, CROW_CH),
    ]
    pad, th = 8, 26
    canvas = Image.new('RGB', (pad + 6 * (CW * S + pad), pad + 2 * (CH * S + th + pad)), hx('#2A1A10'))
    d = ImageDraw.Draw(canvas)
    for r, (title, sh, sw, shh) in enumerate(items):
        ry = pad + r * (CH * S + th + pad)
        d.text((pad, ry), title, font=font, fill=(246, 231, 210))
        for i in range(6):
            fr = sh.crop((i * sw, 0, (i + 1) * sw, shh))
            cell = Image.new('RGB', (CW, CH), hx('#7B4F33'))
            for y in range(18, CH):
                for x in range(CW):
                    cell.putpixel((x, y), hx('#5E3B27'))
            cell.paste(fr, ((CW - sw) // 2, 19 - shh), fr)
            canvas.paste(cell.resize((CW * S, CH * S), Image.NEAREST), (pad + i * (CW * S + pad), ry + th))
    canvas.save('preview/hop_keys.png')
