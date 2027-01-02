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
