# 跨年节日彩蛋画稿，在 art 目录运行 python egg_newyear.py，出 preview/egg_newyear.gif。
import math, sys
from PIL import Image, ImageOps, ImageColor
A='../assets/'
BG=Image.open(A+'room_night_open_off.png').convert('RGBA')
BGRGB=BG.convert('RGB')
def is_sky(x,y):
    if not (13<=x<=37 and 9<=y<=26): return False
    r,g,b=BGRGB.getpixel((x,y)); return b>=r+10 and r+g+b<160
SPR={}
def spr(n,flip=False):
    k=(n,flip)
    if k not in SPR:
        im=Image.open(A+n+'.png').convert('RGBA'); SPR[k]=ImageOps.mirror(im) if flip else im
    return SPR[k]
def put(px,x,y,col,a=1.0):
    x=round(x); y=round(y)
    if not is_sky(x,y) or a<=0: return
    r,g,b=ImageColor.getrgb(col) if isinstance(col,str) else col
    o=px[x,y]; px[x,y]=(round(o[0]+(r-o[0])*a),round(o[1]+(g-o[1])*a),round(o[2]+(b-o[2])*a),255)
def rocket(px,t,x,y0,y1,dur,col):
    if 0<=t<dur:
        k=t/dur; y=y0+(y1-y0)*k
        put(px,x,y,col,1); put(px,x,y+1,col,0.5)
def burst(px,t,cx,cy,col,core='#FFFFFF',r=4,n=8):
    if t<0 or t>1.5: return
    grow=min(1,t/0.25); fade=1 if t<0.6 else max(0,1-(t-0.6)/0.9); drop=0 if t<0.6 else (t-0.6)*1.6
    for k in range(n):
        ang=2*math.pi*k/n
        put(px,cx+math.cos(ang)*r*grow,cy+math.sin(ang)*r*grow+drop,col,fade)
        if k%2==0: put(px,cx+math.cos(ang)*(r-2)*grow,cy+math.sin(ang)*(r-2)*grow+drop,core,fade*0.9)
    if t<0.3: put(px,cx,cy,core,1)
HEART=['.xx.xx.','x..x..x','x.....x','.x...x.','..x.x..','...x...']
def heartfw(px,t,cx,cy,col):
    if t<0 or t>2.2: return
    fade=1 if t<1.2 else max(0,1-(t-1.2)/1.0); drop=0 if t<1.2 else (t-1.2)*1.2
    if t<0.15:
        put(px,cx,cy,'#FFFFFF',1); return
    for y,r in enumerate(HEART):
        for x,c in enumerate(r):
            if c=='x': put(px,cx-3+x,cy-3+y+drop,col,fade)
def tint(img,col,a):
    if a<=0.005: return img
    return Image.alpha_composite(img,Image.new('RGBA',img.size,col+(int(255*a),)))
def mini_heart(img,x,y,a):
    px=img.load()
    for j,r in enumerate(['x.x','xxx','.x.']):
        for i,c in enumerate(r):
            if c=='x':
                o=px[x+i,y+j]; px[x+i,y+j]=tuple(round(o[q]+((240,122,142)[q]-o[q])*a) for q in range(3))+(255,)
def flash_amt(t,t0):
    d=t-t0
    return 0 if d<0 else max(0,0.14*(1-d/0.5))

def fly_heart(img,x,y,a): mini_heart(img,x,y,a)
def pick(n,target,at):
    idx=list(range(n)); k=round(n*at)
    while len(idx)>target and len(idx)>3: idx.pop(min(k,len(idx)-2))
    while len(idx)<target: idx.insert(k,idx[k])
    return idx
def squash(im,sq):
    dw=max(1,round(im.width*(1+sq*0.8))); dh=max(1,round(im.height*(1-sq)))
    if dw==im.width and dh==im.height: return im
    rows=pick(im.height,dh,0.62); cols=pick(im.width,dw,0.45)
    out=Image.new('RGBA',(dw,dh)); sp=im.load(); op=out.load()
    for y,sy in enumerate(rows):
        for x,sx in enumerate(cols): op[x,y]=sp[sx,sy]
    return out
class Spring:
    def __init__(s): s.sq=0; s.v=0
    def kick(s,a): s.sq=a; s.v=0
    def step(s,dt):
        for _ in range(4):
            h=dt/4; a=-320*s.sq-13*s.v; s.v+=a*h; s.sq+=s.v*h
FPS=20; T=11.6
SHOTS=[ # (rocket start, x, top y, color, kind)
 (1.0,19,14,'#FFCF4A','big'),(2.7,29,19,'#8FD2F5','n'),
 (4.3,17,13,'#FFCF4A','n'),(4.6,27,12,'#F07A8E','n'),(4.9,22,20,'#8FD2F5','n'),(5.2,31,18,'#9BE07A','n'),
 (8.0,20,15,'#F07A8E','heart')]
FL={'#FFCF4A':(255,207,74),'#8FD2F5':(143,210,245),'#F07A8E':(240,122,142),'#9BE07A':(155,224,122)}
frames=[]
SF,SC=Spring(),Spring()
KF={1.7:0.24,4.6:0.2,6.7:0.16,7.5:0.18,8.2:0.14}
KC={1.5:-0.18,3.4:0.14,7.5:0.14}
for q in range(13): KF[round(4.6+0.42*(q+1),2)]=0.18 if 4.6+0.42*(q+1)<6.3 else None
KF={k:v for k,v in KF.items() if v}
for i in range(int(T*FPS)):
    t=i/FPS
    for k,v in KF.items():
        if abs(t-k)<0.5/FPS: SF.kick(v)
    for k,v in KC.items():
        if abs(t-k)<0.5/FPS: SC.kick(v)
    SF.step(1/FPS); SC.step(1/FPS)
    img=BG.copy(); px=img.load()
    fl=[]
    for t0,x,y,col,kind in SHOTS:
        rocket(px,t-t0,x,26,y,0.4,'#FFFFFF')
        tb=t-t0-0.4
        if kind=='heart': heartfw(px,tb,x,y,col)
        elif kind=='big': burst(px,tb,x,y,col,r=5,n=10); burst(px,tb-0.12,x,y,'#FFFFFF',r=3,n=6)
        else: burst(px,tb,x,y,col)
        if tb>=0: fl.append((FL[col], (0.24 if kind=='big' else 0.15)*max(0,1-tb/0.5)))
    for c,a in fl: img=tint(img,c,a)
    # ---- fish
    fx,fdy,fflip,fimg,blush=27,0,False,'fish',False
    if t<1.4:
        fimg='fish_happy' if t>0.3 else 'fish'; fx=27+(int(t/0.12)%2 if 0.3<t<1.0 else 0)
    elif t<1.7: fimg='fish_stunned'; fdy=-round(math.sin((t-1.4)/0.3*math.pi)*3)
    elif t<1.85: k=(t-1.7)/0.15; fimg='fish_stunned'; fflip=True; fx=27; fdy=-round(k*3)
    elif t<2.25: k=(t-1.85)/0.4; fimg='fish_stunned'; fflip=True; fx=27+round(k*22); fdy=-3
    elif t<3.1: fimg='fish_stunned'; fx=49; fdy=-3
    elif t<3.5: fimg='fish'; fx=49-round((t-3.1)/0.4*11); fdy=-3          # 从乌鸦身后探出头
    elif t<3.9: fimg='fish_delight'; fx=38; fdy=-3
    elif t<4.4: k=(t-3.9)/0.5; fimg='fish_happy'; fx=38-round(k*9); fdy=-3
    elif t<4.6: k=(t-4.4)/0.2; fimg='fish_happy'; fx=29; fdy=-3+round(k*3)
    elif t<6.3:
        fimg='fish_happy'; fx=29
        k=((t-4.6)%0.42)/0.42; fdy=-round(math.sin(k*math.pi)*4)
    elif t<6.7: fimg='fish'; fflip=True; fx=29+round((t-6.3)/0.4*2)
    elif t<7.5: fimg='fish_push'; fflip=True; fx=31 if int((t-6.7)/0.22)%2==0 else 30
    elif t<8.2: fimg='fish_delight'; fflip=True; fx=31
    else: fimg='fish_happy'; fx=29
    # ---- crow
    cimg='crow'; cx=44
    if 0.6<=t<0.72: cimg='crow_shut'
    if 1.5<=t<3.4: cimg='crow_puff'; cx=43
    elif 3.4<=t<4.4: cimg='crow'
    elif 4.4<=t<6.6: cimg='crow_soft'
    elif 6.6<=t<7.5: cimg='crow_shut'
    elif 7.5<=t<7.9: cimg='crow_peck'; cx=43
    elif 7.9<=t<8.3: cimg='crow_shut'
    elif t>=8.3: cimg='crow_soft'
    f0=spr(fimg,fflip); c0=spr(cimg,True)
    f=squash(f0,SF.sq); c=squash(c0,SC.sq)
    fx-= (f.width-f0.width)//2; cx-= (c.width-c0.width)//2
    behind = fdy<=-2 and 1.7<=t<4.6
    if behind: img.alpha_composite(f,(fx,73+fdy-f.height)); img.alpha_composite(c,(cx,72-c.height))
    else: img.alpha_composite(c,(cx,72-c.height)); img.alpha_composite(f,(fx,73+fdy-f.height))
    if 7.6<=t<8.6:
        k=(t-7.6)/1.0; fly_heart(img,44,58-round(k*4),max(0,1-max(0,k-0.5)/0.5))
    if 8.8<=t<10.6:
        k=(t-8.8)/1.8; fly_heart(img,48,57-round(k*4),max(0,1-max(0,k-0.6)/0.4))
    frames.append(img.convert('RGB').resize((600,450),Image.NEAREST))
frames[0].save('preview/egg_newyear.gif',save_all=True,append_images=frames[1:],duration=50,loop=0)
