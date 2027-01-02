from common import *
import json
ART=json.load(open('/home/claude/nest-lib/art.json'))
def art(n):
    a=ART[n];im=Image.new('RGBA',(len(a['rows'][0]),len(a['rows'])))
    for y,l in enumerate(a['rows']):
        for x,c in enumerate(l):
            if c in a['pal']:
                h=a['pal'][c].lstrip('#');im.putpixel((x,y),tuple(int(h[i:i+2],16) for i in(0,2,4))+(255,))
    return im
C={'y':(0xff,0xd8,0x4a,255),'w':(0xff,0xf6,0xdc,255),'c':(0xff,0xd0,0x78,255),'d':(0xc8,0xa0,0x78,255),'r':(0xf0,0x7a,0x8e,255),'b':(0x2e,0x34,0x56,255),'1':(0xe8,0xa0,0x4a,255),'2':(0xf2,0xc4,0x6a,255)}
def hop(t,a,d,h):
    k=(t-a)/d;return -h*4*k*(1-k) if 0<=k<=1 else 0
def damp(t,a,amp):
    k=t-a;return amp*math.exp(-k*8)*math.cos(k*22) if 0<=k<.6 else 0
def ez(t,a,b):
    k=max(0,min(1,(t-a)/(b-a)));return k*k*(3-2*k)
def chew(t,a):return .08 if int((t-a)/.12)%2==0 else 0
def heart(W,t,a,x,y,d=.8):
    k=(t-a)/d
    if 0<=k<1 and (k<.8 or int(t*20)%2):rows(W,['r.r','rrr','.r.'],C,x+math.sin(k*5)*.7,y-5*k)
def sheet(frame,T,w=6):
    S=Image.new('RGB',(w*286,-(-len(T)//w)*200))
    for i,t in enumerate(T):S.paste(frame(t).convert('RGB').resize((276,186),0),(i%w*286,i//w*200))
    S.save('chk.png')
def render(frame,dur,name,T):
    save([frame(i/20) for i in range(round(dur*20))],20,name);sheet(frame,T)
def ol(im):
    o=Image.new('RGBA',(im.width+2,im.height+2))
    for y in range(im.height):
        for x in range(im.width):
            if im.getpixel((x,y))[3]:
                for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):o.putpixel((x+1+dx,y+1+dy),(0x4a,0x2d,0x1c,255))
    o.alpha_composite(im,(1,1));return o
def crumbs(W,t,d,x,y,cols='rw'):
    if d<=t<d+.3:
        k=(t-d)/.3
        for i,(vx,vy) in enumerate(((-4,-3),(3,-4),(5,-2))):rows(W,[cols[i%2]],C,x+vx*k,y+vy*k+9*k*k)
def base(t,end):
    c=dict(img='crow',dx=-3*ez(t,.3,.55)+3*ez(t,end,end+.3),dy=hop(t,.3,.25,2)+hop(t,end,.3,2),sq=damp(t,.55,.12)+damp(t,end+.3,.14))
    f=dict(img='fish',dx=4*ez(t,.3,.55)-4*ez(t,end,end+.3),dy=hop(t,.3,.25,3)+hop(t,end,.3,3),sq=damp(t,.55,.14)+damp(t,end+.3,.18))
    return c,f
# 消失，照狐狸小屋 vanish-v1
SG=Image.open(F+'fx_star_gold.png').convert('RGBA');SPL=Image.open(F+'fx_star_pale.png').convert('RGBA')
_Y=(0xff,0xe9,0xa8,255)
# 五颗左右对称，从中间打开，落在两只头顶上方，不被身子挡住
FAN=[(-7,-15,SG),(-4,-18,SPL),(0,-20,SG),(4,-18,SPL),(7,-15,SG)]
# 留声机大，用七颗
RING=[(-12,-5,SG),(-9,-9,SPL),(-5,-12,SG),(0,-13,SPL),(5,-12,SG),(9,-9,SPL),(12,-5,SG)]
def pop(W,t,cx,cy,big=False):
    if t<0 or t>=.75:return
    if t<.1:
        for dx,dy in((0,0),(-3,0),(3,0),(0,-3),(0,3))+(((-6,0),(6,0),(0,-6),(0,6)) if big else ()):put(W,SG,cx-1+dx,cy-1+dy)
        return
    v=(t-.1)/.65;e=.3+.7*(1-(1-v)**2.4);g=round(v*v*2)
    for j,(dx,dy,m) in enumerate(RING if big else FAN):
        x=cx+int(math.copysign(int(abs(dx)*e+.5),dx));y=cy+round(dy*e)+g
        if v>.84:rows(W,['*'],{'*':_Y},x,y)
        else:put(W,m,x-1,y-1)
def dust(W,t,im,x0,y0):
    P=[(x,y) for y in range(im.height) for x in range(im.width) if im.getpixel((x,y))[3]];n=len(P);H=max(1,im.height-1);kn=0
    for j,(x,y) in enumerate(P):
        r=lambda z:(math.sin(j*127.1+z*311.7)*43758.5)%1
        a=.10+y/H*.42+r(1)*.16;life=.55+r(2)*.55;up=6+r(3)*14;side=(r(4)-.5)*20;ph=r(5)*6.28;keep=r(6)<min(1,max(10,n/16)/n)
        big=keep and kn%5==1;kn+=keep;q=t-a
        if q<0:rows(W,['*'],{'*':_Y if q>-.09 else im.getpixel((x,y))},x0+x,y0+y);continue
        if not keep or q>life:continue
        v=q/life;px=round(x0+x+side*v+math.sin(ph+v*5)*.8);py=round(y0+y-up*(1-(1-v)**1.6))
        if v>.55 and int(q/.07+ph)%2:continue
        if big and .2<v<.75:put(W,SG if ph>3 else SPL,px-1,py-1)
        else:rows(W,['*'],{'*':(0xff,0xd6,0x78,255) if v<.45 else (0xff,0xf2,0xc8,255)},px,py)
EM={n:Image.open(F+'fx_'+n+'.png').convert('RGBA') for n in('exclaim','exclaim_red','question','angry','dots','sweat','tilde')}
def emo(W,n,who,dx=0,dy=0,ox=0,oy=0):
    m=EM[n];cx,top=(16.5+dx,13) if who=='crow' else (30+dx,17)
    put(W,m,round(cx+ox-m.width/2),round(top+dy-m.height-1+oy))

def emoT(W,t,a,d,n,who,q,ox=0):
    if a<=t<a+d:emo(W,n,who,q['dx'],q['dy']+(0 if t<a+.06 else -1 if t<a+.14 else 0)-(1 if 'puff' in q['img'] else 0)-max(0,math.ceil(-q['sq']*(14 if who=='crow' else 11))),ox)
