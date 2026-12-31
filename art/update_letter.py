# 新版本来信画稿，乌鸦掏信放地上，两只守着等点开，在 art 目录运行 python update_letter.py，出 preview/update_letter.gif。
import math, sys
from PIL import Image, ImageOps, ImageDraw
A='../assets/'
BG=Image.open(A+'room_day_open_off.png').convert('RGBA')
C={'o':(42,26,16,255),'F':(246,231,210,255),'E':(223,203,175,255),'W':(240,122,142,255),'w':(202,78,102,255)}
def mk(rows):
    im=Image.new('RGBA',(len(rows[0]),len(rows)));p=im.load()
    for y,r in enumerate(rows):
        for x,c in enumerate(r):
            if c!='.': p[x,y]=C[c]
    return im
ENV=mk(['ooooooo','oEFFFEo','oFEWEFo','oFFwFFo','ooooooo'])
S={}
def spr(n):
    if n not in S: S[n]=Image.open(A+n+'.png').convert('RGBA')
    return S[n]
def pick(n,t,at):
    idx=list(range(n));k=round(n*at)
    while len(idx)>t and len(idx)>3: idx.pop(min(k,len(idx)-2))
    while len(idx)<t: idx.insert(k,idx[k])
    return idx
def squash(im,sq):
    dw=max(1,round(im.width*(1+sq*0.8)));dh=max(1,round(im.height*(1-sq)))
    if (dw,dh)==im.size: return im
    r=pick(im.height,dh,0.62);c=pick(im.width,dw,0.45);o=Image.new('RGBA',(dw,dh));sp=im.load();op=o.load()
    for y,sy in enumerate(r):
        for x,sx in enumerate(c): op[x,y]=sp[sx,sy]
    return o
class Spring:
    def __init__(s): s.sq=0;s.v=0
    def kick(s,a): s.sq=a;s.v=0
    def step(s,dt):
        for _ in range(4): h=dt/4;a=-320*s.sq-13*s.v;s.v+=a*h;s.sq+=s.v*h
def star(img,x,y,big):
    img.putpixel((x,y),(255,244,194,255))
    for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]: img.putpixel((x+dx,y+dy),(255,207,74,255))
    if big:
        for dx,dy in [(2,0),(-2,0),(0,2),(0,-2)]: img.putpixel((x+dx,y+dy),(255,207,74,170))
FPS=20;T=13.0;frames=[]
SC,SE,SF=Spring(),Spring(),Spring()
BOT=72; EY=BOT-5
kicks={0.7:0.16,1.15:0.18,3.75:-0.16,4.05:0.2,4.9:0.18,5.6:0.16,6.15:0.12,9.0:0.16}
ekicks={1.15:0.3,9.1:0.2}
fkicks={1.6:0.2,3.6:0.22,4.3:0.2,4.75:0.2,5.0:0.16,7.0:0.18,9.15:0.16}
def lerp(a,b,k): return a+(b-a)*max(0,min(1,k))
def hopk(k,h=2,n=2): return -round(abs(math.sin(k*math.pi*n))*h)
for i in range(int(T*FPS)):
    t=i/FPS; img=BG.copy()
    for k,v in kicks.items():
        if abs(t-k)<0.5/FPS: SC.kick(v)
    for k,v in ekicks.items():
        if abs(t-k)<0.5/FPS: SE.kick(v)
    for k,v in fkicks.items():
        if abs(t-k)<0.5/FPS: SF.kick(v)
    SC.step(1/FPS);SE.step(1/FPS);SF.step(1/FPS)
    EX=57+(2 if t>=9.1 else 0)
    if 9.0<=t<9.1: EX=57+round((t-9.0)/0.1*2)
    fblink=(t+0.7)%3.1<0.14; cblink=(t+1.9)%3.7<0.14
    bob=-1 if math.sin(t*2.6)>0.55 else 0
    # ---- 小鱼
    fx,fn,fdy=92,'fish',0
    if t<1.2: fn='fish_shut' if fblink else 'fish'; fdy=bob
    elif t<1.6: fn='fish_delight'; fdy=-round(math.sin((t-1.2)/0.4*math.pi)*3)
    elif t<3.0: fn='fish_happy'; fdy=bob
    elif t<3.6: k=(t-3.0)/0.6; fx=round(lerp(92,70,k)); fdy=hopk(k); fn='fish_happy'
    elif t<4.2: fx=70; fn='fish_delight'
    elif t<4.4: fx=70; fn='fish_stunned'
    elif t<5.0: k=(t-4.4)/0.6; fx=round(lerp(70,92,k)); fdy=hopk(k); fn='fish_wilt'
    elif t<6.3: fn='fish_wilt'                                   # 蔫在一边
    elif t<7.0: k=(t-6.3)/0.7; fx=round(lerp(92,68,k)); fdy=hopk(k,2,3); fn='fish_delight'   # 乌鸦让开了，又蹦回来
    else:                                                       # 两只一起蹲在信边上等
        fx=68; u=(t-7.0)%4.0
        if fblink: fn='fish_shut'
        elif 9.1<=t<9.8: fn='fish_delight'; fdy=-round(math.sin((t-9.1)/0.7*math.pi)*2)
        elif 1.2<u<1.9: fn='fish_sly'
        else: fn='fish_happy'; fdy=bob
    f=squash(spr(fn),SF.sq); img.alpha_composite(f,(fx-(f.width-16)//2,BOT+1+fdy-f.height))
    # ---- 乌鸦
    cx=40; held=None; on_floor=t>=1.15; cdy=0
    if t<0.4: n='crow_shut' if cblink else 'crow'
    elif t<0.7: n='crow_preen'
    elif t<1.0: n='crow'; held=(13,4)
    elif t<1.15: n='crow_peck'; held=(15,5); cdy=1
    elif t<1.35: n='crow_peck'; cdy=1
    elif t<3.7:
        u=t-1.35; cyc=u%2.2
        n=('crow_preen' if int(cyc/0.3)%2==0 else 'crow_preen2') if cyc<1.6 else 'crow'
    elif t<5.6:
        if t<4.05: k=(t-3.7)/0.35; cx=round(lerp(40,52,k)); n='crow'; cdy=-round(math.sin(k*math.pi)*3)
        elif t<4.9: cx=52; n='crow_puff'
        elif t<5.25: cx=52; n='crow'
        else: k=(t-5.25)/0.35; cx=round(lerp(52,40,k)); n='crow'; cdy=-round(math.sin(k*math.pi)*3)
    elif t<6.15: n='crow_shut'                                  # 看她蔫了，闭眼叹口气
    elif t<7.0: n='crow_soft'                                   # 软下来，默许她过来
    else:
        u=(t-7.0)%4.0
        if 9.0<=t<9.2: n='crow_peck'; cdy=1                     # 一起等着时还是忍不住推一格
        elif cblink: n='crow_shut'
        elif 2.2<u<2.9: n='crow'
        else: n='crow_soft'
    if on_floor:
        e=squash(ENV,SE.sq); img.alpha_composite(e,(EX-(e.width-7)//2,BOT-e.height))
    base=spr(n); c=squash(base,SC.sq)
    img.alpha_composite(c,(cx-(c.width-base.width)//2,BOT+cdy-c.height))
    if held: img.alpha_composite(ENV,(cx+held[0]-1,BOT-base.height+held[1]))
    if on_floor and t>1.6 and not (3.0<=t<7.0):
        ph=(t-1.6)%2.4
        x,y=[(EX+3,EY-3),(EX+6,EY-2)][int((t-1.6)/2.4)%2]
        if ph<0.25: img.putpixel((x,y),(255,236,170,255))
        elif ph<0.55:
            img.putpixel((x,y),(255,250,225,255))
            for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]: img.putpixel((x+dx,y+dy),(255,214,110,200))
        elif ph<0.8: img.putpixel((x,y),(255,236,170,200))
    frames.append(img.convert('RGB').resize((600,450),Image.NEAREST))
frames[0].save('preview/update_letter.gif',save_all=True,append_images=frames[1:],duration=50,loop=0)
