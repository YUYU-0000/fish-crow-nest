from common import *
from fx import emoT
A=lambda n:Image.open(F+n+'.png').convert('RGBA')
PL,P2,P1,J0,J1,MO,MS=map(A,['plate_0_o','pudding_2_o','pudding_1_o','pudding_j0_o','pudding_j1_o','pudding_mold_o','pudding_mold_short_o'])
FPS=20;DUR=10.4
C={'y':(0xff,0xd8,0x4a,255),'w':(0xff,0xf6,0xdc,255),'c':(0xff,0xd0,0x78,255),'d':(0xc8,0xa0,0x78,255),'r':(0xf0,0x7a,0x8e,255)}
def hop(t,a,d,h):
    k=(t-a)/d;return -h*4*k*(1-k) if 0<=k<=1 else 0
def damp(t,a,amp):
    k=t-a;return amp*math.exp(-k*8)*math.cos(k*22) if 0<=k<.6 else 0
def ez(t,a,b):
    k=max(0,min(1,(t-a)/(b-a)));return k*k*(3-2*k)
def bite(t,a):return math.sin((t-a)/.45*math.pi)
def chew(t,a):return .08 if int((t-a)/.12)%2==0 else 0
SWAY=[-1,0,1,0]
J={-1:J0,0:P2,1:J1}
# 看哪张往左哪张往右
if J0.crop((0,0,8,2)).getbbox()[0]>J1.crop((0,0,8,2)).getbbox()[0]:J={-1:J1,0:P2,1:J0}
def sw(t):return SWAY[int((t-1.9)/.1+1e-6)%4] if t<2.5 else SWAY[int((t-2.5)/.2+1e-6)%4]
def shear(im,k):
    o=Image.new('RGBA',(10,im.height))
    for y in range(im.height):o.alpha_composite(im.crop((0,y,8,y+1)),(1+(k if y<2 else 0),y))
    return o
def frame(t):
    W=BG.copy()
    c=dict(img='crow',dx=-3*ez(t,.35,.6)+3*ez(t,9.75,10.05),dy=hop(t,.35,.25,2)+hop(t,9.75,.3,2),sq=damp(t,.6,.12)+damp(t,10.05,.14))
    f=dict(img='fish',dx=4*ez(t,.35,.6)-4*ez(t,9.75,10.05),dy=hop(t,.35,.25,3)+hop(t,9.75,.3,3),sq=damp(t,.6,.14)+damp(t,10.05,.18))
    if 1.3<=t<1.85:c['img']='crow_tilt';f['dx']-=1
    if 2.0<=t<2.5:f.update(img='fish_delight',dy=hop(t,2.02,.3,4),sq=damp(t,2.32,.2))
    # 跟着布丁晃
    if 2.5<=t<4.3:f.update(img='fish_happy');f['dx']+=sw(t)
    if 2.5<=t<4.5:c['img']='crow'
    if 2.9<=t<3.3:c['img']='crow_soft'
    if 3.3<=t<4.3:c['img']='crow_soft';c['dx']+=sw(t)
    if 4.3<=t<4.75:c.update(img='crow',sq=-.1)
    if 4.3<=t<4.6:f['img']='fish'
    if 4.75<=t<5.5:c.update(img='crow_shut')
    if 4.6<=t<5.0:f['img']='fish_sly'
    if 5.0<=t<5.5:f.update(img='fish_grin',dy=hop(t,5.0,.24,2)+hop(t,5.26,.24,2))
    # 乌鸦先吃
    if 5.5<=t<5.95:k=bite(t,5.5);dip(c,k)
    if 5.95<=t<6.4:c.update(img='crow_shut',sq=chew(t,5.95))
    if 6.4<=t<7.0:c.update(img='crow_happy',sq=damp(t,6.4,.12))
    # 最后一口推给她
    if 7.0<=t<7.3:c['img']='crow'
    if 7.3<=t<7.8:k=math.sin((t-7.3)/.5*math.pi);dip(c,k)
    if 7.5<=t<8.1:f.update(img='fish_delight',dy=hop(t,7.75,.26,3))
    if 7.8<=t<9.75:c['img']='crow_soft'
    if 8.1<=t<8.55:k=bite(t,8.1);f.update(img='fish_shut',dy=-k);f['dx']-=3.5*k
    if 8.55<=t<9.0:f.update(img='fish_happy',sq=chew(t,8.55))
    if 9.0<=t<9.75:f.update(img='fish_happy',dy=hop(t,9.0,.28,3),sq=damp(t,9.28,.18))
    if t>=10.05:c['img']='crow_soft';f['img']='fish_happy'
    X=19+2*ez(t,7.48,7.62);B=29
    if .55<=t<9.65:
        if t<1.9:
            pyo=-24*(1-min(1,(t-.55)/.22)**2) if t<.77 else hop(t,.77,.14,2)
            put(W,PL,X,B-5+pyo);tp=B-6
            if .95<=t<1.2:put(W,MO,X,tp-1-22*(1-((t-.95)/.25)**2))
            elif 1.2<=t<1.3:put(W,MS,X,tp)
            elif t>=1.3:put(W,MO,X+([1,0,-1,0][int((t-1.45)/.05+1e-6)%4] if 1.45<=t<1.7 else 0),tp-1)
        elif t<5.72:
            put(W,J[sw(t)] if t<4.3 else P2,X,B-6)
            if t<2.3:k=(t-1.9)/.4;put(W,MO,X,B-7-24*k*k)
        elif t<8.32:
            k=0
            for a in(5.72,7.5):
                if a<=t<a+.5:k=[1,1,0,-1,-1,0,1,0,-1,0][int((t-a)*20+1e-6)%10]
            put(W,shear(P1,k),X-1,B-P1.height)
        else:put(W,PL,X,B-5)
    for d0,n in((.77,2),(1.2,3)):
        if d0<=t<d0+.25:
            k=(t-d0)/.25
            for s in(-1,1):
                rows(W,['d'],C,22.5+s*(4+n*2*k),28-1.5*k)
                if k<.6:rows(W,['d'],C,22.5+s*(5+n*2*k),28)
    if 9.65<=t<9.9:
        k=(t-9.65)/.25
        for a in range(5):
            q=a*1.256+.4;rows(W,['y'if a%2 else 'w'],C,24+math.cos(q)*(2+5*k),26+math.sin(q)*(1+3*k))
    for d in(5.72,8.32):
        if d<=t<d+.3:
            k=(t-d)/.3
            for i,(vx,vy) in enumerate(((-4,-3),(3,-4),(5,-2))):rows(W,['c'if i%2 else 'w'],C,X+3+vx*k,23+vy*k+9*k*k)
    actor(W,'crow',**c);actor(W,'fish',**f)
    if 9.05<=t<9.7:
        k=(t-9.05)/.65
        if k<.8 or int(t*20)%2:rows(W,['r.r','rrr','.r.'],C,35+math.sin(k*5)*.7,12-5*k)
    emoT(W,t,4.3,.5,'exclaim','crow',c)
    return W
fr=[frame(i/FPS) for i in range(int(DUR*FPS))]
save(fr,FPS,'stage_pudding.gif')
T=[.7,1.1,1.2,1.5,1.95,2.1,2.25,2.6,2.8,3.4,3.6,3.8,4.35,4.8,5.1,5.72,5.8,6.1,6.6,7.15,7.5,7.65,7.85,8.3,8.4,8.7,9.15,9.4,9.7,10.2]
S=Image.new('RGB',(6*286,5*200))
for i,t in enumerate(T):S.paste(frame(t).convert('RGB').resize((276,186),0),(i%6*286,i//6*200))
S.save('chk.png')
