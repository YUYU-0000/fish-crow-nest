# 导出程序用的成品图到 assets 目录。
# 在 art 目录里运行 python export.py。
import os, tempfile
from PIL import Image

OUT = os.path.join('..', 'assets')
TMP_ROOM = os.path.join(tempfile.gettempdir(), '_r.png')
os.makedirs(OUT, exist_ok=True)

# 房间底图，按时间段，窗帘和台灯组合导出。
G = None
for time in ['deep', 'dawn', 'morning', 'day', 'dusk', 'night']:
    for curt in ['open', 'closed']:
        for lamp in ['on', 'off']:
            os.environ.update(TIME=time, CURT=curt, LAMP=lamp, OUT=TMP_ROOM)
            src = open('room.py').read()
            src = src.replace("draw(crowrows,cc,34,66,flip=True)", "")
            src = src.replace("draw(fish,fc,bx-8,by-4,flip=True)", "")
            g = {}
            exec(src, g)
            g['img'].save(os.path.join(OUT, f'room_{time}_{curt}_{lamp}.png'))
            G = g

hx, crow, cc = G['hx'], G['crow'], G['cc']


def spr(rows, cols):
    w = len(rows[0]); h = len(rows)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); p = im.load()
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch in cols:
                p[c, r] = hx(cols[ch]) + (255,)
    return im


# 乌鸦慢走倾斜摇摆图集。
# 身子放大旋转再缩回，脚另贴。
LEAN_DEG = 3.5
F_BOTH = '......N..N......'; F_L = '......N.........'; F_R = '.........N......'


def seal_outline(im, outline):
    # 旋转缩回后把漏在透明边缘的非描边格补成深色描边，保住闭环。
    w, h = im.size
    out = im.copy()
    src = im.load(); dst = out.load()
    for y in range(h):
        for x in range(w):
            px = src[x, y]
            if px[3] == 0 or px == outline:
                continue
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if nx < 0 or ny < 0 or nx >= w or ny >= h or src[nx, ny][3] == 0:
                    dst[x, y] = outline
                    break
    return out


CROW_OUTLINE = hx(cc['o']) + (255,)


def walk_lean(lean, feet, body=None):
    rows = ['..' + r + '..' for r in (body or crow)] + ['....' + '.' * 16]
    im = spr(rows, cc)
    up = im.resize((im.width * 8, im.height * 8), Image.NEAREST)
    up = up.rotate(lean * LEAN_DEG, resample=Image.NEAREST, center=(up.width // 2, up.height - 8))
    im = seal_outline(up.resize((im.width, im.height), Image.NEAREST), CROW_OUTLINE)
    fr = spr(['..' + feet + '..'], cc)
    out = Image.new('RGBA', (im.width, im.height + 1), (0, 0, 0, 0))
    out.paste(im, (0, 0), im); out.paste(fr, (0, im.height - 1), fr)
    return out


# 图集一行五个倾斜档，三行分别对应双脚，左脚和右脚，朝右是原始方向。
def walk_sheet(name, body=None):
    leans = [-2, -1, 0, 1, 2]
    feets = [F_BOTH, F_L, F_R]
    c0 = walk_lean(0, F_BOTH, body)
    cw, ch = c0.width, c0.height
    sheet = Image.new('RGBA', (cw * len(leans), ch * len(feets)), (0, 0, 0, 0))
    for j, f in enumerate(feets):
        for i, l in enumerate(leans):
            sheet.paste(walk_lean(l, f, body), (i * cw, j * ch))
    sheet.save(os.path.join(OUT, name + '.png'))
    return cw, ch


print('crow cell', *walk_sheet('crow_walk'))


# 走路和丢出去的整张图。
spr(crow + [F_BOTH], cc).save(os.path.join(OUT, 'crow.png'))
spr(G['fish'], G['fc']).save(os.path.join(OUT, 'fish.png'))


# 拎起来的十种状态，每格三十二像素见方。
# 格子里身子顶在第六行并横向居中，抖动，翻转和弹簧都在程序里算。
H_ = {}
exec(open('held_anim.py').read().split('states=')[0], H_)


def cell_transparent(Grid, cols, dx=0, dy=0, extra=None):
    s = H_['spr'](["".join(r) for r in Grid], cols, False)
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0)); p = im.load()
    im.paste(s, (16 - s.width // 2, 6), s)
    for (x, y, c) in (extra or []):
        if 0 <= x < 32 and 0 <= y < 32:
            p[x, y] = hx(c) + (255,)
    return im


H_['cellh'] = cell_transparent
# 每种状态循环一圈的帧数。
HELD = {'crow': [('st_c1', 40), ('st_c2', 12), ('st_c3', 4), ('st_c4', 12), ('st_c5', 4)],
        'fish': [('st_f1', 4), ('st_f2', 6), ('st_f3', 12), ('st_f4', 8), ('st_f5', 12)]}
for who, states in HELD.items():
    cols = max(n for _, n in states)
    sheet = Image.new('RGBA', (32 * cols, 32 * len(states)), (0, 0, 0, 0))
    for j, (fn, n) in enumerate(states):
        for t in range(n):
            sheet.paste(H_[fn](t), (t * 32, j * 32))
    sheet.save(os.path.join(OUT, f'held_{who}.png'))


# 睡觉闭眼表情。
def edit(rows, pts):
    g = [list(r) for r in rows]
    for (x, y, ch) in pts:
        g[y][x] = ch
    return [''.join(r) for r in g]


spr(edit(crow + [F_BOTH], [(10, 3, 'B'), (11, 3, 'B'), (10, 4, 'K'), (11, 4, 'K')]), cc).save(os.path.join(OUT, 'crow_shut.png'))
spr(edit(G['fish'], [(4, 3, 'O'), (5, 3, 'O'), (4, 4, 'K'), (5, 4, 'K')]), G['fc']).save(os.path.join(OUT, 'fish_shut.png'))


# 窝里和鱼缸里动作的表情和姿势。
# 都在原图上改格子，乌鸦朝右，小鱼朝左，坐标按列和行排。
CBASE = crow + [F_BOTH]
FBASE = G['fish']
CC2 = dict(cc, R='#E0524A', E='#F07A8E', S='#FFF6C8')
FC2 = dict(G['fc'], E='#F07A8E')


def grid(rows, w=None):
    w = w or len(rows[0])
    return [list(r.ljust(w, '.')) for r in rows]


def put(g, pts, ch):
    for x, y in pts:
        if 0 <= y < len(g) and 0 <= x < len(g[0]):
            g[y][x] = ch


def save(g, cols, name):
    spr([''.join(r) for r in g], cols).save(os.path.join(OUT, name + '.png'))


def crow_eye(g, kind, ox=0, oy=0):
    E_ = [(10, 3), (11, 3), (10, 4), (11, 4)]
    e = [(x + ox, y + oy) for x, y in E_]
    if kind == 'happy':          # 眯眼弯起，脸红，腮红点在眼睛最靠后那格正下方。
        put(g, e, 'B'); put(g, [(10 + ox, 4 + oy), (11 + ox, 3 + oy), (12 + ox, 4 + oy)], 'K')
        put(g, [(10 + ox, 5 + oy)], 'E')
    elif kind == 'soft':         # 半垂着眼，脸红，嘴上不说。
        put(g, e[:2], 'B'); put(g, e[2:], 'K'); put(g, [(10 + ox, 5 + oy)], 'E')
    elif kind == 'angry':        # 眯眼瞪人，眉毛往下压。
        put(g, e[:2], 'B'); put(g, e[2:], 'K'); put(g, [(9 + ox, 2 + oy), (10 + ox, 2 + oy), (11 + ox, 3 + oy)], 'K')
    elif kind == 'sparkle':      # 眼睛亮起来，带两个亮点。
        put(g, [e[0], e[3]], 'W'); put(g, [e[1], e[2]], 'K')


# 乌鸦站着的几种表情。
for kind in ['happy', 'soft', 'angry']:
    g = grid(CBASE); crow_eye(g, kind); save(g, CC2, f'crow_{kind}')

# 乌鸦探身，头往前下压一格，宽十八像素，身子中间仍在第八列。
def crow_lean(open_beak=False, eye=None, shine=False):
    orig = grid(CBASE, 18)
    g = [r[:] for r in orig]
    for y in range(7): g[y] = ['.'] * 18              # 先把头和脖子擦掉。
    for y in range(7):                               # 再往右下挪一格画回去。
        for x in range(17):
            ch = orig[y][x]
            if ch == '.': continue
            ty, tx = y + 1, x + 1
            if ch == 'o' and ty >= 7 and orig[ty][tx] in 'BD': continue   # 脖子接身子那道线不留，免得描边叠两层。
            g[ty][tx] = ch
    put(g, [(4, 6), (5, 6)], 'o')                   # 背上接一下，不留缺口。
    if eye: crow_eye(g, eye, 1, 1)
    if open_beak:                                    # 叼物张口，上下嘴分开留出透明缺口，避免叠成两张嘴。
        put(g, [(15, 4), (16, 4), (15, 5), (16, 5), (15, 6)], '.')
        put(g, [(14, 3), (15, 3), (15, 4), (14, 5), (15, 6), (14, 7)], 'o')
        put(g, [(14, 4), (14, 6)], 'N')
    return g

def crow_peck_grid(sparkle=False):                   # 探头往前啄或叼东西，头往前探一格，保持正常两格嘴长。
    orig = grid(CBASE, 18)
    g = [r[:] for r in orig]
    for y in range(6): g[y] = ['.'] * 18
    for y in range(6):
        for x in range(17):
            ch = orig[y][x]
            if ch == '.': continue
            g[y][x + 1] = ch
    put(g, [(13, 6)], 'B'); put(g, [(4, 6), (5, 6), (14, 6)], 'o')
    if sparkle: crow_eye(g, 'sparkle', 1, 0)
    return g

save(crow_lean(), CC2, 'crow_lean')
save(crow_lean(True), CC2, 'crow_lean_open')

# 叼东西和啄人姿势，正常两格嘴长，另配一张眼睛发亮的。
save(crow_peck_grid(), CC2, 'crow_peck')
save(crow_peck_grid(True), CC2, 'crow_peck_sparkle')

# 小鱼眯眼脸红，咧嘴笑和肚皮朝上表情。
def fish_happy(g, oy=0):
    put(g, [(4, 3 + oy), (5, 3 + oy), (4, 4 + oy), (5, 4 + oy)], 'O')
    put(g, [(4, 4 + oy), (5, 3 + oy), (6, 4 + oy)], 'K')

g = grid(FBASE); fish_happy(g); put(g, [(6, 5)], 'E'); save(g, FC2, 'fish_happy')
g = grid(FBASE); fish_happy(g); save(g, FC2, 'fish_grin')
g = grid(FBASE[::-1])                                 # 上下翻转，肚皮朝上。
put(g, [(4, 6), (5, 6), (4, 7), (5, 7)], 'O'); put(g, [(4, 7), (5, 7)], 'K'); put(g, [(3, 6)], 'K')
put(g, [(5, 6)], 'E')
save(g, FC2, 'fish_belly')


# 小动作和点击反应。
# 包含理毛转头三帧，伸懒腰张翅膀，以及点一下歪头十度放大旋转再缩回。
PREEN = ['.....oooo.......', '....oBBBBo......', '...oBBBBBBo.....', '...oBBBBBBBo....', '...oBBBBBBBo....', '...oBBBBBBBBo...', '..oBBBBBBBBBBo..', '..ooBBBBBBBBBo..', '.oBBBDDDDBBBBo..', 'oBBBDDDDDDBBBo..', 'oBBDDDDDDBBBo...', '.oBBBBBBBBBo....', '..ooooooooo.....', '......N..N......']
PREEN2 = ['................', '.....oooo.......', '....oBBBBo......', '...oBBBBBBo.....', '...oBBBBBBBo....', '...oBBBBBBBBo...', '..oBBBBBBBBBBo..', '..ooBBBBBBBBBo..', '.oBBBDDDDBBBBo..', 'oBBBDDDDDDBBBo..', 'oBBDDDDDDBBBo...', '.oBBBBBBBBBo....', '..ooooooooo.....', '......N..N......']
MID = ['.......oooo.....', '......oBBBBo....', '.....oBBBBBBo...', '.....oBBBBBBo...', '.....oBBBBBBo...', '.....oBBBBBBo...', '...ooBBBBBBBBo..', '..ooBBBBBBBBBo..', '.oBBBDDDDBBBBo..', 'oBBBDDDDDDBBBo..', 'oBBDDDDDDBBBo...', '.oBBBBBBBBBo....', '..ooooooooo.....', '......N..N......']
spr(PREEN, cc).save(os.path.join(OUT, 'crow_preen.png'))
spr(PREEN2, cc).save(os.path.join(OUT, 'crow_preen2.png'))
spr(MID, cc).save(os.path.join(OUT, 'crow_mid.png'))

wings = [list('..' + r + '..') for r in CBASE]
for (x, y, ch) in [(1, 8, 'o'), (2, 7, 'o'), (3, 6, 'o'), (2, 8, 'D'), (3, 7, 'D'), (3, 8, 'D'), (1, 9, 'o'), (2, 9, 'o'), (17, 7, 'o'), (16, 6, 'o'), (17, 8, 'o'), (16, 9, 'o'), (16, 7, 'D'), (16, 8, 'D')]:
    wings[y][x] = ch
wings_shut = [r[:] for r in wings]
for (x, y, ch) in [(12, 3, 'B'), (13, 3, 'B'), (12, 4, 'K'), (13, 4, 'K')]:
    wings_shut[y][x] = ch
spr([''.join(r) for r in wings_shut], cc).save(os.path.join(OUT, 'crow_wings_shut.png'))   # 宽二十像素，身子中间在第十列。

def crow_rot(cols):
    c0 = spr(CBASE, cols)
    up = c0.resize((c0.width * 8, c0.height * 8), Image.NEAREST).rotate(-10, resample=Image.NEAREST, center=(c0.width * 4, c0.height * 8 - 8))
    im = up.resize(c0.size, Image.NEAREST)
    body = seal_outline(im.crop((0, 0, im.width, im.height - 1)), CROW_OUTLINE)
    im.paste(body, (0, 0))
    return im

crow_rot(cc).save(os.path.join(OUT, 'crow_tilt.png'))


# 亮片相关的表情。
def fish_eye_clear(g):
    put(g, [(4, 3), (5, 3), (4, 4), (5, 4)], 'O')

g = grid(FBASE); fish_eye_clear(g)                       # 使劲拱，眼睛挤弯，腮红点在眼睛最靠后一格正下方。
put(g, [(4, 3), (5, 4), (4, 5)], 'K'); put(g, [(5, 5)], 'E'); save(g, FC2, 'fish_push')
g = grid(FBASE); fish_eye_clear(g)                       # 愣住，眼睛缩成竖着的小黑点，嘴保留粉色。
put(g, [(5, 3), (5, 4)], 'K'); save(g, FC2, 'fish_stunned')
g = grid(FBASE); fish_eye_clear(g)                       # 偷偷笑，眼睛眯成两格短线，脸红。
put(g, [(4, 4), (5, 4)], 'K'); put(g, [(5, 5)], 'E'); save(g, FC2, 'fish_sly')
g = grid(FBASE); fish_eye_clear(g)  # 哭脸两张，分左右朝向。
put(g, [(5, 3), (4, 4), (5, 5)], 'K'); put(g, [(6, 5), (6, 6)], 'L'); put(g, [(6, 7)], 'l')
save(g, dict(FC2, L='#8CCBE6', l='#C8ECF8'), 'fish_cry')
g = grid(FBASE); fish_eye_clear(g)
put(g, [(4, 3), (5, 4), (4, 5)], 'K'); put(g, [(6, 5), (6, 6)], 'L'); put(g, [(6, 7)], 'l')
save(g, dict(FC2, L='#8CCBE6', l='#C8ECF8'), 'fish_cry_back')
g = grid(FBASE)                                          # 收到礼物，眼睛亮晶晶，脸红。
put(g, [(4, 3), (5, 4)], 'W'); put(g, [(5, 3), (4, 4)], 'K'); put(g, [(5, 5)], 'E')
save(g, FC2, 'fish_delight')

# 纳闷表情，歪着头十度，眼睛照常，配合头上冒问号。
crow_rot(CC2).save(os.path.join(OUT, 'crow_puzzled.png'))
g = grid(CBASE)                                          # 干看着，眼皮耷拉，眼珠往下。
put(g, [(10, 3), (11, 3), (10, 4)], 'B'); put(g, [(11, 4)], 'K'); put(g, [(9, 3), (10, 3), (11, 3), (12, 3)], 'o'); save(g, CC2, 'crow_sulk')
g = crow_lean(open_beak=True)                            # 送东西，探身，背后翅膀翘一点。
put(g, [(1, 6), (2, 6), (3, 6), (0, 7)], 'o'); put(g, [(1, 7), (2, 7), (3, 7)], 'D'); save(g, CC2, 'crow_bow')
g = crow_lean()                                          # 谢幕鞠躬，嘴闭上，背后翅膀再抬高一格，看得出是张开的。
put(g, [(1, 5), (2, 5), (3, 5), (4, 5), (5, 5), (0, 6), (0, 7)], 'o'); put(g, [(1, 6), (2, 6), (3, 6), (4, 6), (5, 6), (1, 7), (2, 7), (3, 7)], 'D'); save(g, CC2, 'crow_bow_shut')

# 吃醋炸毛，小鱼讨食眼和哭完蔫掉三张表情图。
def crow_puff_grid():
    body = CBASE[:-1]; feet = CBASE[-1]; HEAD = 5
    w = len(body[0]) + 2; h = len(body) + 1
    g = [['.'] * w for _ in range(h)]
    for y, r in enumerate(body):
        for x, ch in enumerate(r):
            if ch == '.': continue
            if y < HEAD: g[y][x + 1] = ch
            else: g[y][x + 1] = 'B' if ch == 'o' else ch
    for y in range(HEAD - 1, h):
        for x in range(w):
            if g[y][x] != '.': continue
            if any(0 <= y + dy < h and 0 <= x + dx < w and g[y + dy][x + dx] not in '.o' and y + dy >= HEAD for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                g[y][x] = 'o'
    return g + [list('.' + feet + '.')]

save(crow_puff_grid(), CC2, 'crow_puff')
g = grid(FBASE); fish_eye_clear(g)                       # 饿了撒娇，挤眼挂一颗泪。
put(g, [(5, 3), (4, 4), (5, 5)], 'K'); put(g, [(6, 5)], 'L'); save(g, dict(FC2, L='#8CCBE6'), 'fish_hungry')
g = grid(FBASE); fish_eye_clear(g)                       # 哭完蔫在地上，闭眼挂一颗泪。
put(g, [(4, 4), (5, 4)], 'K'); put(g, [(6, 5)], 'L'); save(g, dict(FC2, L='#8CCBE6'), 'fish_wilt')


# 半夜被吵醒表情。
# 包含两只困眼，乌鸦埋头和困着慢走的图集。
W_ = {'__name__': 'wake'}
exec(open('wake.py').read(), W_)
for name, im in W_['make']().items():
    im.save(os.path.join(OUT, name + '.png'))
walk_sheet('crow_walk_drowsy', W_['crow_drowsy_rows']())


# 蹦跳逐帧图集，正常与困眼各两套，避免整体缩放缺边或像素变宽。
HOP_ = {'__name__': 'hop'}
exec(open('hop.py').read(), HOP_)
for name, im in HOP_['make']().items():
    im.save(os.path.join(OUT, name + '.png'))


# 饿值互动新图，包含乌鸦扭头不吃和单颗浆果。
FEED_ = {'__name__': 'feed'}
exec(open('feed.py').read(), FEED_)
for name, im in FEED_['make']().items():
    im.save(os.path.join(OUT, name + '.png'))


# 能拿起来的小物件，导出成代码给灯光模块逐格上色。
P_ = {'__name__': 'props'}
exec(open('props.py').read(), P_)
P_['write_js'](os.path.join('..', 'src', 'props_art.js'))

# 从墙上爱心画框裁出软件图标，导出成 png 和多尺寸 ico。
frame = Image.new('RGBA', (19, 15), (0, 0, 0, 0))
fp = frame.load()
def frect(x0, y0, x1, y1, col):
    c = hx(col) + (255,)
    for y in range(y0 - 12, y1 - 12):
        for x in range(x0 - 92, x1 - 92):
            fp[x, y] = c
frect(92, 12, 111, 27, '#2C1A10')
frect(93, 13, 110, 26, '#C08A4E')
frect(93, 13, 110, 14, '#E0AE6C')
frect(93, 13, 94, 26, '#D69E5C')
frect(93, 25, 110, 26, '#8A5A30')
frect(109, 13, 110, 26, '#9A6638')
frect(95, 15, 108, 24, '#7A4E2C')
frect(96, 16, 107, 23, '#F6E7CC')
for r, row in enumerate(['.oo.oo.', 'oPPoPPo', 'oPPPPPo', '.oPPPo.', '..oPo..']):
    for c, ch in enumerate(row):
        if ch in {'o', 'P'}:
            fp[6 + c, 5 + r] = hx('#7A2440' if ch == 'o' else '#F07A8E') + (255,)
fp[5, 5] = hx('#FFE27A') + (255,)
fp[14, 9] = hx('#FFE27A') + (255,)

def icon_size(size):
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    k = size // 19
    nw, nh = (19 * k, 15 * k) if k >= 1 and 19 * k >= size * 0.72 else (size if size <= 19 else round(size * 0.94), 0)
    if not nh:
        nh = max(1, round(nw * 15 / 19))
    sc = frame.resize((nw, nh), Image.NEAREST)
    out.paste(sc, ((size - nw) // 2, (size - nh) // 2), sc)
    return out

icon_imgs = [icon_size(s) for s in [16, 24, 32, 48, 64, 128, 256]]
icon_imgs[-1].save(os.path.join(OUT, 'icon.png'))
icon_imgs[-1].save(os.path.join(OUT, 'icon.ico'), format='ICO', append_images=icon_imgs[:-1])
