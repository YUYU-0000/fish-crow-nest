from sequin_key import *
DUR=9.1;RAW=tr(['.a.','aWa','.a.'],G)
def pk(t,a):return math.sin((t-a)/.45*math.pi)
def frame(t):
    W=BG.copy();c,f=base(t,8.35)
    if .6<=t<1.0:c.update(img='crow_preen' if int(t*6)%2 else 'crow_preen2',sq=0)
    if 1.0<=t<1.5:c['sq']=damp(t,1.0,.12)
    if 1.5<=t<1.95:dip(c,pk(t,1.5))
    if 2.1<=t<2.75:f.update(img='fish_delight',dy=hop(t,2.15,.32,4),sq=damp(t,2.47,.18))
    if 2.75<=t<3.1:f.update(img='fish_push');f['dx']-=5*math.sin((t-2.75)/.35*math.pi)
    if 3.1<=t<3.5:f['img']='fish_happy';c['img']='crow' if t<3.3 else 'crow_shut'
    if 3.5<=t<3.95:dip(c,pk(t,3.5),2)
    if 3.5<=t<3.84:f['img']='fish'
    if 3.84<=t<4.2:f.update(img='fish_stunned',sq=damp(t,3.84,.12))
    if 4.5<=t<4.95:k=pk(t,4.5);dip(c,k,3);f.update(img='fish_push');f['dx']-=4*k
    if 4.95<=t<5.5:f['img']='fish_delight'
    if 5.5<=t<6.05:f.update(img='fish_stunned',sq=damp(t,5.5,.2))
    if 6.05<=t<8.35:f.update(img='fish_happy',dy=hop(t,6.1,.28,3)+hop(t,6.45,.28,3),sq=damp(t,6.73,.14))
    if 6.1<=t<6.55:c['img']='crow_soft'
    if 6.55<=t<7.75:c.update(img='crow_snub',sq=damp(t,6.55,.12))
    if 7.75<=t<8.35 or t>=8.65:c['img']='crow_soft'
    if t>=8.65:f['img']='fish_happy'
    p=None;g=0
    if 1.0<=t<1.72:
        p=(18,15)
        if t>=1.5:k=pk(t,1.5);p=(18+3*k,15+8*k)
        if 1.1<=t<1.3:g=3
    elif 1.72<=t<2.95:
        p=(20,24);g=3 if 2.05<=t<2.1 or 2.25<=t<2.3 else 4 if 2.1<=t<2.25 else 0
    elif t>=2.95 and t<3.74:p=(20-3*ez(t,2.95,3.08),24)
    elif 3.74<=t<4.72:p=(17+(5 if t<4.0 else 5)*ez(t,3.74,3.88)-2*ez(t,4.25,4.4),24)
    elif 4.72<=t<5.5:
        k=(t-4.72)/.78;p=(20+12*k,24-11*k-4*16*k*(1-k));g=3 if 5.0<t<5.15 else 0
    elif 5.5<=t<8.15:
        h=round(11*(1-f['sq']));p=(32,28+f['dy']-h-4);g=3 if 6.25<t<6.4 or 7.2<t<7.35 else 0
    for a,x,y in((4.72,22,23),):
        if a<=t<a+.25:
            k=(t-a)/.25
            for vx,vy in((-1,-.5),(1,-.5),(0,-1)):rows(W,['w'],C,x+vx*(2+4*k),y+vy*(2+4*k))
    actor(W,'crow',**c);actor(W,'fish',**f)
    if p:
        if g:glint(W,round(p[0])+2,round(p[1])+2,2)
        put(W,RAW,p[0]+1,p[1]+1)
    if 8.15<=t<8.4:
        k=(t-8.15)/.25
        for a in range(5):
            q=a*1.256+.4;rows(W,['y'if a%2 else 'w'],C,34+math.cos(q)*(2+5*k),15+math.sin(q)*(1+4*k))
    heart(W,t,6.95,40,10)
    emoT(W,t,3.86,.5,'question','fish',f)
    return W
if __name__=='__main__':render(frame,DUR,'stage_sequin.gif',[.7,1.15,1.6,1.7,1.8,2.15,2.35,2.9,3.0,3.3,3.7,3.8,4.0,4.35,4.65,4.75,4.95,5.1,5.3,5.45,5.55,5.8,6.25,6.35,6.7,7.1,7.5,8.0,8.25,8.9])
