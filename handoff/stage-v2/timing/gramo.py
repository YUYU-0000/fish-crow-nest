from common import *
from fx import emoT
G=Image.open(F+'gramophone.png').convert('RGBA');FPS=20;DUR=9.2
SP=[4,5,6,7,10,12,13,14]
def gram(t,beat):
    g=G.copy()
    for x in SP:g.putpixel((x,14),(0x2a,0x24,0x30,255))
    g.putpixel((SP[int(t*4)%8],14),(0x4a,0x42,0x50,255))
    if beat:
        o=g.copy();o.paste(Image.new('RGBA',(22,11)),(0,0));o.paste(g.crop((0,0,22,10)),(0,1));g=o
    return g
NOTE=Image.open(F+'fx_note.png').convert('RGBA')
H=['r.r','rrr','.r.'];HP={'r':(0xf0,0x7a,0x8e,255)}
GOLD={'*':(0xff,0xcf,0x4a,255),'w':(0xff,0xf3,0xc8,255),'d':(0xc8,0xa0,0x78,255)}
NOTES=[(1.75,'L'),(2.45,'R'),(3.15,'L'),(3.85,'P'),(5.5,'R'),(6.1,'L')]
def hop(t,a,d,h):
    k=(t-a)/d;return -h*4*k*(1-k) if 0<=k<=1 else 0
def damp(t,a,amp):
    k=t-a;return amp*math.exp(-k*9)*math.cos(k*22) if k>=0 and k<.5 else 0
def frame(t):
    W=BG.copy();beat=int(t/.5)%2==1;play=1.7<=t<7.6
    c=dict(img='crow',dx=0,dy=0,sq=0);f=dict(img='fish',dx=0,dy=0,sq=0)
    if .4<=t<.75:f['img']='fish_delight'
    if t>=.75:
        k=min(1,(t-.75)/.3);c['dx']=-5*k;f['dx']=5*k
        if t<1.05:
            c.update(img='crow_puff',dy=hop(t,.75,.3,3));f.update(img='fish_stunned',dy=hop(t,.75,.3,4))
        elif t<1.3:c['img']='crow_puff';f['img']='fish_stunned'
        elif t<1.75:c['img']='crow_tilt'
        c['sq']+=damp(t,1.05,.2);f['sq']+=damp(t,1.05,.24)
    if 1.75<=t<2.5:
        f['img']='fish_delight';f['dy']=hop(t,1.8,.35,3);f['sq']+=damp(t,2.15,.2)
    nod=play and t>=2.5
    if nod:
        c['img']='crow_soft';f['img']='fish_happy'
        if beat:c['sq']+=.08;f['sq']+=.1
    if 4.5<=t<4.95:c.update(img='crow',sq=0)
    if 4.95<=t<5.15:c.update(img='crow_peck',sq=0,dy=-1)
    if 5.15<=t<5.45:c.update(img='crow',sq=damp(t,5.15,.14))
    if 5.45<=t<6.5:c.update(img='crow_snub',sq=0)
    if 5.1<=t<6.5:
        f.update(img='fish_stunned' if t<5.35 else 'fish_grin',sq=0,dy=hop(t,5.45,.28,2)+hop(t,5.8,.28,2))
    if 7.6<=t<8.15:c.update(img='crow_shut' if t<7.75 else 'crow',sq=0);f.update(img='fish',sq=0)
    if t>=8.15:
        k=min(1,(t-8.15)/.3);c.update(img='crow',dx=-5+5*k,dy=hop(t,8.15,.3,2),sq=damp(t,8.45,.14));f.update(img='fish' if t<8.45 else 'fish_happy',dx=5-5*k,dy=hop(t,8.15,.3,3),sq=damp(t,8.45,.18))
    # 留声机
    if .4<=t<7.9:
        y=1;g=gram(t if play else 0,beat and play)
        if t<.75:y=1-28*(1-((t-.4)/.35)**2)
        else:y=1+hop(t,.75,.16,2)
        if t>=7.7:
            k=(t-7.7)/.2;h=max(3,round(24*(1-k*.8)));g=squash(g,22,h);y=25-h
        put(W,g,12,y)
    if .75<=t<1.1:
        k=(t-.75)/.35
        for s in(-1,1):
            rows(W,['d'],GOLD,22+s*(9+5*k),25-2*k);rows(W,['d'],GOLD,22+s*(11+4*k),25)
    if 7.9<=t<8.2:
        k=(t-7.9)/.3
        for a in range(6):
            q=a*math.pi/3+.3;rows(W,['*'if a%2 else 'w'],GOLD,22+math.cos(q)*(3+7*k),18+math.sin(q)*(2+5*k))
    actor(W,'crow',**c);actor(W,'fish',**f)
    for s,kind in NOTES:
        a=t-s
        if kind=='P':
            if 0<=a<1.1:
                k=a/1.1;put(W,NOTE,16.5-1*k+3*math.sin(k*math.pi)*-.6,3+9*k+math.sin(a*7)*.6)
        elif 0<=a<1.5:
            k=a/1.5
            if k>.8 and int(t*20)%2:continue
            x=(14-9*k) if kind=='L' else (17+15*k)
            put(W,NOTE,x+math.sin(a*5),4-3*k+ (1.6*math.sin(a*5+1)))
    if 4.95<=t<5.3:
        k=(t-4.95)/.35
        for dx,dy in((-1,-.6),(1,-.9),(.2,-1.2),(1.2,.3)):rows(W,['*'if k<.5 else 'w'],GOLD,18+dx*(1+4*k),14+dy*(1+4*k))
    if 6.4<=t<7.75:
        a=(t-6.4)/1.35
        if a<.85 or int(t*20)%2:rows(W,H,HP,20+14*a,5-2*math.sin(a*3)+.8*math.sin(a*9)+4*a)
    emoT(W,t,.78,.6,'exclaim','fish',f)
    return W
if __name__=='__main__':
    fr=[frame(i/FPS) for i in range(int(DUR*FPS))]
    save(fr,FPS,'stage_gramo.gif')
    T=[.3,.6,.85,1.5,1.95,2.8,3.3,4.4,4.85,5.0,5.2,5.6,6.2,7.3,7.8,8.0,8.3,9]
    S=Image.new('RGB',(6*286,3*200))
    for i,t in enumerate(T):S.paste(frame(t).convert('RGB').resize((276,186),0),(i%6*286,i//6*200))
    S.save('chk.png')
