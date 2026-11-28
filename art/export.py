# 把定稿的像素图导出成程序用的 PNG（原尺寸，不放大）
# 用法：在 art/ 里运行 python export.py，输出到 ../assets/
import os
from PIL import Image

OUT = os.path.join('..', 'assets')
os.makedirs(OUT, exist_ok=True)

# ---------- 房间：6 个时间段 x 窗帘 x 台灯，去掉画在里面的鱼和乌鸦 ----------
G = None
for time in ['deep', 'dawn', 'morning', 'day', 'dusk', 'night']:
    for curt in ['open', 'closed']:
        for lamp in ['on', 'off']:
            os.environ.update(TIME=time, CURT=curt, LAMP=lamp, OUT='/tmp/_r.png')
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


# ---------- 乌鸦慢走：第一版旋转摇摆（NOTES 定稿） ----------
# 身子按 lean*3.5 度转，8 倍放大 NEAREST 转完再缩回；脚不转，另贴
LEAN_DEG = 3.5
F_BOTH = '......N..N......'; F_L = '......N.........'; F_R = '.........N......'


def crow_lean(lean, feet):
    rows = ['..' + r + '..' for r in crow] + ['....' + '.' * 16]
    im = spr(rows, cc)
    up = im.resize((im.width * 8, im.height * 8), Image.NEAREST)
    up = up.rotate(lean * LEAN_DEG, resample=Image.NEAREST, center=(up.width // 2, up.height - 8))
    im = up.resize((im.width, im.height), Image.NEAREST)
    fr = spr(['..' + feet + '..'], cc)
    out = Image.new('RGBA', (im.width, im.height + 1), (0, 0, 0, 0))
    out.paste(im, (0, 0), im); out.paste(fr, (0, im.height - 1), fr)
    return out


# 图集：一行 5 个倾斜（-2..2），三行脚（双脚/左/右）；朝右是原始方向
leans = [-2, -1, 0, 1, 2]
feets = [F_BOTH, F_L, F_R]
c0 = crow_lean(0, F_BOTH)
cw, ch = c0.width, c0.height
sheet = Image.new('RGBA', (cw * len(leans), ch * len(feets)), (0, 0, 0, 0))
for j, f in enumerate(feets):
    for i, l in enumerate(leans):
        sheet.paste(crow_lean(l, f), (i * cw, j * ch))
sheet.save(os.path.join(OUT, 'crow_walk.png'))
print('crow cell', cw, ch)


# ---------- 走路、丢出去用的整张图（原始朝向：乌鸦朝右，鱼朝左） ----------
spr(crow + [F_BOTH], cc).save(os.path.join(OUT, 'crow.png'))
spr(G['fish'], G['fc']).save(os.path.join(OUT, 'fish.png'))


# ---------- 拎起来的 10 种状态（held_anim.py 定稿），一行一种，一格 32x32 ----------
# 格子里身子顶在 y=6，横向居中；抖动、翻转、弹簧在程序里做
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
# 每种状态一圈要几帧（各自动画的循环长度）
HELD = {'crow': [('st_c1', 40), ('st_c2', 12), ('st_c3', 4), ('st_c4', 12), ('st_c5', 4)],
        'fish': [('st_f1', 4), ('st_f2', 6), ('st_f3', 12), ('st_f4', 8), ('st_f5', 12)]}
for who, states in HELD.items():
    cols = max(n for _, n in states)
    sheet = Image.new('RGBA', (32 * cols, 32 * len(states)), (0, 0, 0, 0))
    for j, (fn, n) in enumerate(states):
        for t in range(n):
            sheet.paste(H_[fn](t), (t * 32, j * 32))
    sheet.save(os.path.join(OUT, f'held_{who}.png'))


# ---------- 睡觉闭眼（sleep.py 定稿） ----------
def edit(rows, pts):
    g = [list(r) for r in rows]
    for (x, y, ch) in pts:
        g[y][x] = ch
    return [''.join(r) for r in g]


spr(edit(crow + [F_BOTH], [(10, 3, 'B'), (11, 3, 'B'), (10, 4, 'K'), (11, 4, 'K')]), cc).save(os.path.join(OUT, 'crow_shut.png'))
spr(edit(G['fish'], [(4, 3, 'O'), (5, 3, 'O'), (4, 4, 'K'), (5, 4, 'K')]), G['fc']).save(os.path.join(OUT, 'fish_shut.png'))
