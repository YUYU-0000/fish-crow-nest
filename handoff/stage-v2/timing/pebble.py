from pebble_key import *
DUR=10.0
def pk(t,a):return math.sin((t-a)/.45*math.pi)
def hops(t,a,b,n,h):
    if not a<=t<b:return 0
    k=((t-a)/(b-a)*n)%1;return -h*4*k*(1-k)
def frame(t):
    W=BG.copy();c,f=base(t,9.2)
    if .6<=t<1.0:c.update(img='crow_preen' if int(t*6)%2 else 'crow_preen2',sq=0)
    if 1.0<=t<1.5:c['sq']=damp(t,1.0,.12)
    if 1.5<=t<1.95:dip(c,pk(t,1.5))
    if 1.95<=t<2.9:c.update(img='crow_happy',sq=damp(t,1.95,.1))
    if 2.2<=t<2.75:f['dx']-=1.5*ez(t,2.2,2.4)
    if 2.75<=t<3.1:f.update(img='fish_push');f['dx']-=5*math.sin((t-2.75)/.35*math.pi)
    if 2.9<=t<3.1:c['img']='crow'
    if 3.1<=t<3.6:c.update(img='crow_puff',dy=hop(t,3.1,.36,6),sq=damp(t,3.46,.16))
    if 3.1<=t<4.1:f['img']='fish_stunned'
    if 3.6<=t<5.2:
        out=t<4.4;k=min(1,(t-3.6)/.55) if out else min(1,(t-4.65)/.5) if t>4.65 else 0
        c.update(img='crow',flip=out,dx=-3-20*k if out else -23+20*k,dy=hops(t,3.6,4.15,3,2.5)+hops(t,4.65,5.15,3,2.5))
    if 4.1<=t<5.2:f['img']='fish_shut' if 4.35<t<4.47 else 'fish'
    if 5.2<=t<5.5:c['sq']=damp(t,5.2,.1)
    if 5.2<=t<6.1:f['img']='fish_sly'
    if 5.5<=t<5.95:dip(c,pk(t,5.5),2)
    if 5.95<=t<6.1:c.update(img='crow_tilt')
    SIT=6.1<=t<9.0
    if 6.1<=t<6.4:k=(t-6.1)/.3;c.update(img='sit_crow',dx=-3+9*k,dy=-k-7*4*k*(1-k))
    if 6.4<=t<9.0:
        im='sit_crow_shut' if t<7.4 else 'sit_crow_soft'
        c.update(img=im,dx=6,dy=-1,sq=damp(t,6.4,.18))
    if 6.4<=t<6.75:f['img']='fish_stunned'
    if 6.75<=t<7.5:f.update(img='fish_grin',dy=hop(t,6.8,.26,2)+hop(t,7.1,.26,2))
    if 6.4<=t<7.5:f['dx']=5
    if 7.5<=t<9.0:f.update(img='fish_happy',dx=5-2*ez(t,7.5,7.75),dy=hop(t,7.5,.25,2),sq=damp(t,7.75,.12))
    if 9.0<=t<9.35:k=ez(t,9.0,9.3);c.update(img='crow',dx=6-6*k,dy=hop(t,9.0,.3,3),sq=0);f.update(img='fish',dx=3-3*k,dy=hop(t,9.0,.3,2),sq=0)
    if t>=9.3:c.update(img='crow_soft',dx=0,dy=0,sq=damp(t,9.3,.14));f.update(img='fish_happy',dx=0,dy=0,sq=damp(t,9.3,.18))
    p=None;r=0;back=False
    if 1.0<=t<1.72 or (4.65<=t<5.72):
        x0=c['dx']+20;p=(x0+2,15+c['dy'])
        for a in(1.5,5.5):
            if a<=t<a+.22:k=pk(t,a);p=(19+2*k if a<2 else 19+k,15+9*k)
    elif 1.72<=t<2.92:p=(20,25)
    elif 2.92<=t<4.2:k=(t-2.92)/1.1;p=(20-27*k,25+(.5-abs((k*7)%1-.5))*-1);r=int(k*12)%4;back=t>=3.44
    elif 5.72<=t<9.0:p=(17,25);back=t>=6.1
    if p and back:put(W,PR[r],*p)
    for a,x in((6.4,19),):
        if a<=t<a+.25:
            k=(t-a)/.25
            for s in(-1,1):rows(W,['d'],C,x+s*(4+5*k),27-k)
    if 3.65<=t<4.1 and int(t*20)%3==0:rows(W,['d'],C,c['dx']+20,26)
    actor(W,'fish',**f);actor(W,'crow',**c)
    if p and not back:put(W,PR[r],*p)
    if 9.0<=t<9.25:
        k=(t-9.0)/.25
        for a in range(5):
            q=a*1.256+.4;rows(W,['y'if a%2 else 'w'],C,19+math.cos(q)*(2+5*k),26+math.sin(q)*(1+3*k))
    heart(W,t,7.85,27,8,1.0)
    emoT(W,t,3.13,.5,'exclaim','crow',c)
    return W
if __name__=='__main__':render(frame,DUR,'stage_pebble.gif',[.7,1.1,1.6,1.8,2.3,2.9,3.05,3.2,3.35,3.55,3.75,4.0,4.3,4.75,4.95,5.3,5.65,5.8,6.0,6.15,6.25,6.4,6.5,6.9,7.3,7.6,8.0,8.6,9.1,9.6])
