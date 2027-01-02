from lost_key import *
DUR=6.5
def frame(t):
    W=BG.copy();c=dict(img='crow',dx=-3,dy=0,sq=0);f=dict(img='fish',dx=4,dy=0,sq=0)
    if t<.8:f.update(img='fish_delight',dy=hop(t,.1,.3,3),sq=damp(t,.4,.14))
    elif t<1.5:f.update(img='fish_stunned',sq=damp(t,.8,.1))
    if .5<=t<1.5:c.update(img='crow_happy',sq=.06 if int((t-.5)/.25)%2 else 0)
    if 1.5<=t<1.95:dip(c,math.sin((t-1.5)/.45*math.pi))
    if 2.2<=t<2.8:c.update(img='crow_puff',dy=hop(t,2.2,.34,5),sq=damp(t,2.54,.16))
    if 2.2<=t<2.6:f['img']='fish_stunned'
    if 2.8<=t<4.1:
        i=int((t-2.8)/.43);u=(t-2.8)-.43*i
        c.update(img='crow',flip=i%2==0,dx=-5 if i%2==0 else -2,dy=hop(u,0,.18,2),sq=.05 if u>.24 else damp(u,.18,.08))
    if 2.9<=t<4.2:f['img']='fish_sly' if not 3.4<t<3.5 else 'fish_shut'
    if 4.1<=t<4.9:c.update(img='crow' if t<4.25 else 'crow_shut',sq=-.05)
    if 4.9<=t<5.8:c.update(img='crow_snub',sq=damp(t,4.9,.12))
    if 4.2<=t<5.8:f.update(img='fish_grin',dy=hop(t,4.35,.26,2)+hop(t,4.65,.26,2)+hop(t,4.95,.26,2),sq=damp(t,5.21,.12))
    if t>=5.8:
        k=ez(t,5.8,6.1);c.update(img='crow' if t<6.1 else 'crow_soft',dx=-3+3*k,dy=hop(t,5.8,.3,2),sq=damp(t,6.1,.14));f.update(img='fish_happy',dx=4-4*k,dy=hop(t,5.8,.3,2),sq=damp(t,6.1,.18))
    if t<.5:put(W,RAW,19,16)
    else:dust(W,t-.5,RAW,19,16)
    actor(W,'crow',**c);actor(W,'fish',**f)
    emoT(W,t,2.22,.55,'exclaim','crow',c);emoT(W,t,4.3,.55,'sweat','crow',c,3)
    return W
if __name__=='__main__':render(frame,DUR,'stage_lost_mouth.gif',[.2,.65,.9,1.3,1.7,2.1,2.3,2.4,2.7,2.9,3.15,3.3,3.6,3.8,4.0,4.2,4.5,4.8,5.0,5.3,5.6,5.9,6.1,6.4])
