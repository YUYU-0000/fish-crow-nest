# 圣诞帽特殊互动，戴上帽子才触发：扶帽子，帽子滑下来，挂袜子，毛球碰碰
exec(open('gift.py').read().split('CUR=(')[0])
HATC={'R':'#D8333A','r':'#A8222C','Y':'#FFFFFF','y':'#DDE3EC'}
G['fc'].update(HATC); G['cc'].update(HATC)
FHAT=["........oo......",".......oYYo.....","......oRo.......",".....oRRo.......","....oRRro.......","...oYYYYYo......"]
FHAT_T=[".......oo.......","......oYYo......",".....oRo........","....oRRo........","...oRRro........","..oYYYYYo......."]
CHAT=["......oo........",".....oYYo.......",".......oRo......",".......oRRo.....",".......orRRo....","......oYYYYYo..."]
def overlay(base,hat,top):
    pad=max(0,-top); rows=['.'*len(base[0])]*pad+list(base); top+=pad
    g=[list(r) for r in rows]
    for i,hr in enumerate(hat):
        for x,ch in enumerate(hr):
            if ch!='.': g[top+i][x]=ch
    return [''.join(r) for r in g]
FB=G['fish']; FB_shut=edit(FB,[(4,3,'O'),(5,3,'O'),(4,4,'K'),(5,4,'K')])
FB_laugh=edit(FB,[(4,3,'O'),(5,3,'O'),(4,4,'K'),(5,4,'O'),(3,4,'K')])
CB_peck=edit([r+'..' for r in CB],[(16,4,'N'),(17,4,'N')])
CB_shut=edit(CB,[(10,3,'B'),(11,3,'B'),(10,4,'K'),(11,4,'K')])
CB_blush=edit(CB,[(10,5,'E')])
fs=lambda rows: spr(rows,dict(G['fc'],E='#F07A8E'))
cs=lambda rows: spr(rows,dict(G['cc'],E='#F07A8E'))
FIh=fs(overlay(FB[1:],FHAT,-5)); FIh_t=fs(overlay(FB[1:],FHAT_T,-5)); FIh_shut=fs(overlay(FB_shut[1:],FHAT,-5))
FIh_laugh=fs(overlay(FB_laugh,[],0)); FIh_laugh=fs(overlay(FB_laugh[1:],FHAT,-5))
FI_laugh=fs(FB_laugh)
CRh=cs(overlay(CB[1:],CHAT,-5)); CRh_peck=cs(overlay(CB_peck[1:],[r+'..' for r in CHAT],-5))
CRh_shut=cs(overlay(CB_shut[1:],CHAT,-5)); CRh_blush=cs(overlay(CB_blush[1:],CHAT,-5))
CRh_cover=cs(overlay(CB,CHAT,-1))   # 帽子滑下来盖住眼睛
CR_blush=cs(CB_blush); CR_peck2=cs(CB_peck)
SOCK=['oYYYo.','oRRRo.','oRRRo.','oRRRRo','.oRRRo','..ooo.']
SCOL={'o':hx('#5A2A1E'),'R':hx('#D8333A'),'Y':(255,255,255)}
def draw_rows(im,rows,cols,x,y):
    p=im.load()
    for r,row in enumerate(rows):
        for c,ch in enumerate(row):
            if ch in cols:
                X,Y=round(x)+c,round(y)+r
                if 0<=X<W and 0<=Y<H: p[X,Y]=cols[ch]
def bubbles(im,x,y,k):
    p=im.load()
    for i,(dx,dy) in enumerate([(0,0),(3,-3),(1,-6)]):
        X,Y=round(x+dx),round(y+dy-k*3)
        for ox,oy in ((0,-1),(-1,0),(1,0),(0,1)):
            if 0<=X+ox<W and 0<=Y+oy<H: p[X+ox,Y+oy]=(220,240,250)
HAT_C=cs(CHAT); HAT_F=fs(FHAT)
FIh_big=fs(overlay(FB[1:],FHAT,-3))   # 帽子扣下来，盖住眼睛

SOCK_X,SOCK_Y=14,25
def hang_sock(im):
    # 袜子口直接勾在窗框横杆上，不碰窗帘也不压鱼缸
    p=im.load(); p[SOCK_X+2,SOCK_Y-1]=(90,42,30)
    draw_rows(im,SOCK,SCOL,SOCK_X,SOCK_Y)

# 表情只用小屋里已经有的：乌鸦 普通/闭眼/开心(idle01)，小鱼 普通/闭眼/开心冒腮红(sulk 的 delight)
C_EYE={'n':[],
       'shut':[(10,3,'B'),(11,3,'B'),(10,4,'K'),(11,4,'K')],
       'happy':[(10,3,'B'),(11,3,'B'),(10,4,'B'),(11,4,'B'),(9,4,'K'),(10,3,'K'),(11,4,'K')]}
F_EYE={'n':[],
       'shut':[(4,3,'O'),(5,3,'O'),(4,4,'K'),(5,4,'K')],
       'happy':[(4,3,'O'),(5,3,'O'),(4,4,'K'),(5,4,'K'),(2,5,'P')]}
def crow(expr='n',blush=False,hat=True):
    rows=edit(CB,C_EYE[expr]+([(10,5,'E')] if blush else []))
    return cs(overlay(rows[1:],CHAT,-5)) if hat else cs(rows)
def fish(expr='n',hat=True,tilt=False):
    rows=edit(FB,F_EYE[expr])
    return fs(overlay(rows[1:],FHAT_T if tilt else FHAT,-5)) if hat else fs(rows)
# 理毛用小屋原有的三张：MID 转头一半，PREEN/PREEN2 头埋到背后两帧交替。帽子跟着头翻面
_src=open('idle01.py').read()
for _name in ('PREEN','PREEN2','MID'):
    exec(_src[_src.index(_name+'=['):].split(chr(10))[0])
CHAT_M=[r[::-1] for r in CHAT]
CRp1=cs(overlay(PREEN[1:],CHAT_M,-5)); CRp2=cs(overlay(PREEN2[2:],CHAT_M,-6)); CRmid=cs(overlay(MID[1:],CHAT,-5))
# 直接用小屋 assets 里现成的表情图，再把帽子盖上去，不自己改眼睛
ASSET='../assets/'
def _with_hat(name,hat_rows,cols):
    a=Image.open(ASSET+name+'.png').convert('RGBA')
    im=Image.new('RGBA',(a.width,a.height+5),(0,0,0,0)); im.paste(a,(0,5),a)
    h=spr(hat_rows,cols); im.paste(h,(0,0),h); return im
def crow(expr='crow',hat=True):
    return _with_hat(expr,CHAT,G['cc']) if hat else Image.open(ASSET+expr+'.png').convert('RGBA')
def fish(expr='fish',hat=True,tilt=False):
    return _with_hat(expr,FHAT_T if tilt else FHAT,G['fc']) if hat else Image.open(ASSET+expr+'.png').convert('RGBA')
# 腮红只留眼睛下面固定那一格。乌鸦(10,5)；小鱼嘴前那格粉色是嘴，不动，腮红在眼睛靠后那格的正下方(5,5)，只有带腮红的表情才有
ASSET='../assets/'
_BLUSH=('crow_soft','crow_happy','fish_happy','fish_push','fish_delight')
def _load(name):
    blush_req=name.endswith('+b'); name=name[:-2] if blush_req else name
    kind='crow' if name.startswith('crow') else 'fish'
    a=Image.open(ASSET+name+'.png').convert('RGBA'); base=Image.open(ASSET+kind+'.png').convert('RGBA')
    p=a.load(); q=base.load()
    keep={(10,5)} if kind=='crow' else {(1,5)}
    for y in range(a.height):
        for x in range(a.width):
            r_,g_,b_,al=p[x,y]
            if al and r_>200 and g_<190 and b_>120 and (x,y) not in keep: p[x,y]=q[x,y]
    if name in ('crow_preen','crow_preen2','crow_mid'): return a
    p[10,5]=q[10,5] if kind=='crow' else p[10,5]
    if kind=='fish': p[1,5]=q[1,5]
    if name in _BLUSH or blush_req:
        # 腮红贴在眼睛最靠后那一格的正下方：乌鸦脸朝右，靠后是最左；小鱼脸朝左，靠后是最右
        eye=[]
        for y in range(2,6):
            for x in (range(9,13) if kind=='crow' else range(3,8)):
                r_,g_,b_,al=p[x,y]
                if not al: continue
                if kind=='fish' and (r_,g_,b_)==(28,28,40): eye.append((x,y))
                if kind=='crow' and (sum((r_,g_,b_))<60 or sum((r_,g_,b_))>700) and all(p[x+dx,y+dy][3] for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))): eye.append((x,y))
        if eye:
            bxe=min(e[0] for e in eye) if kind=='crow' else max(e[0] for e in eye)
            bye=max(e[1] for e in eye if e[0]==bxe)
            p[bxe,bye+1]=(240,122,142,255)
    return a
def _with_hat(name,hat_rows,cols):
    a=_load(name)
    im=Image.new('RGBA',(a.width,a.height+5),(0,0,0,0)); im.paste(a,(0,5),a)
    h=spr(hat_rows,cols); im.paste(h,(0,0),h); return im
def crow(expr='crow',hat=True):
    return _with_hat(expr,CHAT,G['cc']) if hat else _load(expr)
def fish(expr='fish',hat=True,tilt=False):
    return _with_hat(expr,FHAT_T if tilt else FHAT,G['fc']) if hat else _load(expr)
def crow_lean_hat(name='crow_lean'):
    # 前倾那张头往右下挪了一格，帽子跟着挪
    a=_load(name) if name!='crow_lean' else Image.open(ASSET+'crow_lean.png').convert('RGBA')
    im=Image.new('RGBA',(a.width,a.height+4),(0,0,0,0)); im.paste(a,(0,4),a)
    h=spr(['.'+r for r in CHAT],G['cc']); im.paste(h,(0,0),h); return im
CRlean=crow_lean_hat()
def nest_cover(im):
    # 窝的前沿盖住窝里两只的下半身，跟程序里 world.js 一样的范围
    p=im.load(); q=BG.load()
    for x in range(88,116):
        e=((x-101.5)/13.5)**2
        if e>1: continue
        top=54+round(e*1.2); bot=64-round(e*1.5)
        if 94<=x<106: top=min(top,54)
        for y in range(top,bot+1): p[x,y]=q[x,y]
FEATHER=[".oo","oHB","oBo","o.."]
def feather(im,x,y):
    draw_rows(im,FEATHER,{'o':hx(G['cc']['o']),'H':hx(G['cc']['H']),'B':hx(G['cc']['B'])},x,y)
def bub(im,x,y,a=1):
    if a<=0: return
    p=im.load()
    for dx,dy in ((0,-1),(-1,0),(1,0),(0,1)):
        X,Y=round(x)+dx,round(y)+dy
        if 0<=X<W and 0<=Y<H:
            r_,g_,b_=p[X,Y]; p[X,Y]=(round(r_+(225-r_)*a),round(g_+(242-g_)*a),round(b_+(252-b_)*a))
