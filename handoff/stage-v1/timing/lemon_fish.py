from common import *
import sys
A=lambda n:Image.open(F+n+'.png').convert('RGBA')
PL,BODY,FULL,HALF,FALL,TOP=map(A,['plate_0_o','lemoncake_body_o','lemoncake_2_o','lemoncake_1_o','lemoncake_fall_o','lemon_top_o'])
FPS=20;DUR=10.2
C={'y':(0xff,0xd8,0x4a,255),'w':(0xff,0xf6,0xdc,255),'k':(0x0b,0x0c,0x12,255),'b':(0x2e,0x34,0x56,255),'c':(0xf0,0xc8,0x78,255),'d':(0xc8,0xa0,0x78,255)}
def hop(t,a,d,h):
    k=(t-a)/d;return -h*4*k*(1-k) if 0<=k<=1 else 0
def damp(t,a,amp):
    k=t-a;return amp*math.exp(-k*8)*math.cos(k*22) if 0<=k<.6 else 0
def ez(t,a,b):
    k=max(0,min(1,(t-a)/(b-a)));return k*k*(3-2*k)
# 只压一格，马上回来
LAND=[(-1,0,0),(-1,0,0)]
LEMON=[(-1,0,0),(-1,0,0)]
BITE=[]
def jelly(t):
    for t0,q in((1.1,LAND),(1.55,LEMON),(2.22,[(a,b,-c) for a,b,c in BITE]),(4.62,BITE)):
        i=int((t-t0)*FPS+1e-6)
        if t>=t0-1e-6 and i<len(q):r=q[i];
        else:continue
        return r
    return (0,0,0)
def cake(W,im,X,B,dh,dw,shear):
    top=im.crop((0,0,8,im.height-2));base=im.crop((0,im.height-2,8,im.height))
    bb=top.getbbox();top=top.crop((bb[0],0,bb[2],top.height))
    s=squash(top,top.width+dw,top.height+dh)
    o=Image.new('RGBA',(s.width+2,s.height))
    for y in range(s.height):
        k=shear if y<s.height*.55 else 0
        o.alpha_composite(s.crop((0,y,s.width,y+1)),(1+k,y))
    put(W,base,X,B-2);y=B-2-s.height;put(W,o,X+bb[0]-dw//2-1,y);return y
def sh(t):return 1 if int(t*FPS)%4<2 else 0
def frame(t):
    W=BG.copy()
    c=dict(img='crow',dx=-3*ez(t,.35,.6)+3*ez(t,9.55,9.85),dy=hop(t,.35,.25,2)+hop(t,9.55,.3,2),sq=damp(t,.6,.12)+damp(t,9.85,.14))
    f=dict(img='fish',dx=4*ez(t,.35,.6)-4*ez(t,9.55,9.85),dy=hop(t,.35,.25,3)+hop(t,9.55,.3,3),sq=damp(t,.6,.14)+damp(t,9.85,.18))
    # 小鱼
    if 1.6<=t<2.0:f.update(img='fish_delight',dy=hop(t,1.62,.28,4));f['sq']+=damp(t,1.9,.2)
    if 2.0<=t<2.45:
        f.update(img='fish_shut');k=math.sin((t-2.0)/.45*math.pi);f['dx']-=5*k;f['dy']=-1*k
    if 2.45<=t<2.95:f.update(img='fish_happy',sq=.1 if int((t-2.45)/.12)%2==0 else 0)
    if 2.95<=t<3.1:f.update(img='fish_stunned')
    if 3.1<=t<4.05:f.update(img='fish_push',sq=-.22+.02*math.sin(t*9));f['dx']+=sh(t)
    if 4.05<=t<4.35:f.update(img='fish_shut',sq=damp(t,4.05,.24))
    if 4.35<=t<6.35:f.update(img='fish' if not 5.3<t<5.42 else 'fish_shut')
    if 6.35<=t<6.65:f.update(img='fish_stunned',dy=hop(t,6.35,.25,2))
    if 6.65<=t<7.7:f.update(img='fish_grin',dy=hop(t,6.75,.26,2)+hop(t,7.05,.26,2)+hop(t,7.35,.26,2))
    # 乌鸦
    if 1.45<=t<2.5:c['img']='crow_soft'if t>1.7 else 'crow'
    if 3.15<=t<4.2:c['img']='crow_tilt'
    if 4.4<=t<4.85:
        k=math.sin((t-4.4)/.45*math.pi);dip(c,k)
    if 4.85<=t<5.3:c.update(img='crow_shut',sq=.07 if int((t-4.85)/.12)%2==0 else 0)
    if 5.3<=t<6.35:
        c.update(img='crow_shut' if 5.55<t<5.67 else 'crow')
        if t>5.85:c['dx']+=sh(t)*.99;c['sq']=-.05*(t-5.85)/.5
    if 6.35<=t<7.0:c.update(img='crow_puff',dy=hop(t,6.35,.3,4),sq=(-.22 if t<6.5 else damp(t,6.65,.2)));c['dx']+=sh(t) if t>6.65 else 0
    if 7.0<=t<7.75:c.update(img='crow_snub',sq=damp(t,7.0,.12))
    # 一起吃完
    if 7.95<=t<8.4:
        k=math.sin((t-7.95)/.45*math.pi);dip(c,k);f.update(img='fish_shut',dy=-1*k);f['dx']-=4*k
    if 8.4<=t<8.7:
        q=.08 if int((t-8.4)/.12)%2==0 else 0;c.update(img='crow_shut',sq=q);f.update(img='fish_happy',sq=q)
    if 8.7<=t<9.15:
        c.update(img='crow_shut',sq=-.1);f.update(img='fish_push',sq=-.2);c['dx']+=sh(t);f['dx']+=1-sh(t)
    if 9.15<=t<9.55:c.update(img='crow_soft',sq=damp(t,9.15,.14));f.update(img='fish_happy',sq=damp(t,9.15,.18))
    if t>=9.85:c['img']='crow_soft';f['img']='fish_happy'
    # 蛋糕
    X=19;B=29
    if .55<=t<9.5:
        pyo=-24*(1-min(1,(t-.55)/.22)**2) if t<.77 else hop(t,.77,.14,2)
        if t<1.1:
            put(W,PL,X,B-5+pyo)
            if t>=.9:put(W,FALL,X,22-20*(1-((t-.9)/.2)**2))
        else:
            im=BODY if t<1.85 or 2.22<=t<4.62 else FULL if t<2.22 else HALF if t<8.17 else PL
            if im is PL:put(W,PL,X,B-5)
            else:
                dh,dw,sh_=jelly(t);top=cake(W,im,X,B,dh,dw,sh_)
                if 1.55<=t<1.85:put(W,TOP,X+2,top-(0 if t<1.65-1e-6 else 3*math.sin(math.pi*(t-1.65)/.2)))
                if 1.35<=t<1.55:put(W,TOP,X+2,top-1-15*(1-((t-1.35)/.2)**2))
    for d0,n in((.77,2),(1.1,3)):
        if d0<=t<d0+.3:
            k=(t-d0)/.3
            for s_ in(-1,1):
                rows(W,['d'],C,22.5+s_*(4+n*2*k),28-1.5*k)
                if k<.6:rows(W,['d'],C,22.5+s_*(5+n*2*k),28)
    if 9.5<=t<9.75:
        k=(t-9.5)/.25
        for a in range(5):
            q=a*1.256+.4;rows(W,['y'if a%2 else 'w'],C,22+math.cos(q)*(2+5*k),26+math.sin(q)*(1+3*k))
    for d in(2.22,4.62,8.17):
        if d<=t<d+.3:
            k=(t-d)/.3
            for i,(vx,vy) in enumerate(((-4,-3),(3,-4),(5,-2))):rows(W,['c'if i%2 else 'w'],C,22+vx*k,23+vy*k+9*k*k)
    actor(W,'crow',**c);actor(W,'fish',**f)
    # 酸到冒的小星点
    def sour(x,y,t0,n=3):
        a=t-t0
        for i in range(n):
            k=(a*1.7+i/n)%1
            if k<.75:
                an=-math.pi*(.2+.3*i);rows(W,['y'],C,x+math.cos(an)*(6+5*k),y+math.sin(an)*(6+5*k))
    if 3.15<=t<4.05:sour(35,20,3.15)
    if 8.75<=t<9.15:sour(36,20,8.75);sour(10,17,8.75)
    if 6.35<=t<6.85:
        k=(t-6.35)/.5
        for vx,vy in((-7,-5),(-3,-8),(3,-8),(7,-5)):
            rows(W,['b'],C,12+vx*(.9+.6*k),16+vy*(.9+.5*k)+4*k*k)
    return W
fr=[frame(i/FPS) for i in range(int(DUR*FPS))]
save(fr,FPS,'stage_lemon.gif')
S=Image.new('RGB',(8*286,4*200))
for i in range(32):S.paste(frame(1.05+i*.05).convert('RGB').resize((276,186),0),(i%8*286,i//8*200))
S.save('chk.png')
