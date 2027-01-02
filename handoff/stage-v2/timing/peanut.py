from peanut_key import *
DUR=9.0
def pk(t,a):return math.sin((t-a)/.45*math.pi)
def arc(t,a,d,x0,y0,x1,y1,h):
    k=max(0,min(1,(t-a)/d));return x0+(x1-x0)*k,y0+(y1-y0)*k-4*h*k*(1-k)
def frame(t):
    W=BG.copy();c,f=base(t,8.2)
    if .55<=t<1.35:f['img']='fish_delight'
    if 1.4<=t<1.85:dip(c,pk(t,1.4))
    if 1.85<=t<2.5:c.update(img='crow_tilt',sq=damp(t,1.85,.08))
    if 2.5<=t<2.7:c.update(img='crow',sq=-.08);c['dx']-=1
    if 2.7<=t<3.15:dip(c,pk(t,2.7))
    if 3.15<=t<4.4:f.update(img='fish_stunned',sq=damp(t,3.15,.22))
    if 3.4<=t<5.5:
        c['dx']+=6*ez(t,3.4,3.65)-6*ez(t,5.2,5.45);c['dy']=hop(t,3.4,.25,2)+hop(t,5.2,.25,2);c['sq']=damp(t,3.65,.1)+damp(t,5.45,.1)
        c['img']='crow' if t<3.85 or 4.2<=t<4.6 or t>=5.2 else 'crow_tilt' if t<4.2 else 'crow_soft'
    if 4.4<=t<5.3:f.update(img='fish_grin',dy=hop(t,4.45,.26,2)+hop(t,4.75,.26,2))
    if 5.3<=t<6.2:f.update(img='fish' if t<5.82 else 'fish_delight')
    if 5.6<=t<6.05:dip(c,pk(t,5.6))
    if 6.2<=t<6.65:k=pk(t,6.2);dip(c,k,2);f.update(img='fish_shut',dy=-k);f['dx']-=4*k
    if 6.65<=t<7.1:c.update(img='crow_shut',sq=chew(t,6.65));f.update(img='fish_happy',sq=chew(t,6.65))
    if 7.1<=t<8.2:
        c.update(img='crow_happy' if t<7.7 else 'crow_soft',sq=damp(t,7.1,.12));f.update(img='fish_happy',dy=hop(t,7.15,.28,3),sq=damp(t,7.43,.16))
    if t>=8.5:c['img']='crow_soft';f['img']='fish_happy'
    # 花生
    if .55<=t<2.85:
        if t<.85:y=-6+30*((t-.55)/.3)**2
        else:y=24+hop(t,.85,.2,4)+hop(t,1.05,.14,1)+hop(t,1.62,.14,2)
        put(W,NUT,20,y)
    elif 2.85<=t<5.82:put(W,KW,20,24+hop(t,2.85,.25,3))
    elif 5.82<=t<6.42:k=ez(t,5.82,5.95);put(W,KN,21-k,25+hop(t,5.82,.13,1));put(W,KF,22+2*k,25+hop(t,5.82,.13,1))
    if .85<=t<1.1:
        k=(t-.85)/.25
        for s in(-1,1):rows(W,['d'],C0,22+s*(4+4*k),28-k)
    gone=8.0
    if 2.85<=t<gone:put(W,HL,*((arc(t,2.85,.55,20,24,1,27,8)) if t<3.4 else (1,27+hop(t,3.4,.15,1))))
    if 3.5<=t<gone:put(W,HR,39,26+hop(t,3.5,.15,1))
    if 3.3<=t<3.5:put(W,HR,*arc(t,3.15,.35,30,15,39,26,7))
    actor(W,'crow',**c);actor(W,'fish',**f)
    if 2.85<=t<3.15:put(W,HR,*arc(t,2.85,.3,20,22,30,15,5))
    elif 3.15<=t<3.3:put(W,HR,*arc(t,3.15,.35,30,15,39,26,7))
    for a,x,y in((1.62,22,22),(2.85,22,23),(3.15,32,17),(5.82,23,23)):
        if a<=t<a+.25:
            k=(t-a)/.25
            for vx,vy in((-1,-.5),(1,-.5),(0,-1)):rows(W,['w'],C0,x+vx*(2+4*k),y+vy*(2+4*k))
    crumbs(W,t,6.42,20,25);crumbs(W,t,6.42,26,25)
    if gone<=t<gone+.2:
        k=(t-gone)/.2
        for x in(3,41):
            for s in(-1,1):rows(W,['y'],C0,x+s*(1+3*k),27-2*k)
    heart(W,t,7.25,35,12)
    emoT(W,t,3.35,.6,'exclaim','fish',f)
    return W
render(frame,DUR,'stage_peanut.gif',[.7,.95,1.6,1.65,2.1,2.6,2.8,2.85,2.95,3.05,3.15,3.3,3.45,3.55,4.0,4.3,4.55,5.0,5.3,5.8,5.9,6.1,6.4,6.45,6.8,7.2,7.5,8.05,8.35,8.8])
