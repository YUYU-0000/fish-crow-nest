from lost_key import *
DUR=7.0
def frame(t):
    W=BG.copy();c=dict(img='crow_soft',dx=-3,dy=0,sq=0);f=dict(img='fish_happy',dx=-3,dy=0,sq=0)
    if 1.5<=t<2.5:c.update(img='crow_shut' if 2.1<t<2.22 else 'crow',sq=-.06 if t<2.2 else 0)
    if 1.8<=t<3.3:f.update(img='fish' if not 2.7<t<2.82 else 'fish_shut',dx=-3+2*ez(t,2.6,2.8))
    if 2.5<=t<3.75:c.update(img='crow_sulk',sq=.06+damp(t,2.5,.06))
    if 3.1<=t<3.3:f.update(img='fish_happy',sq=.16)
    if 3.3<=t<3.75:k=(t-3.3)/.45;f.update(img='fish_delight',dx=-1-15*k,dy=-14*k-20*k*(1-k))
    if 3.75<=t<5.9:
        c.update(img='crow' if t<4.35 else 'crow_soft',sq=.07+damp(t,3.75,.16) if t<4.6 else .07+(.07 if int((t-4.6)/.4)%2 else 0))
        h=round(14*(1-c['sq']));f.update(img='fish_happy',dx=-16,dy=27-h-28,sq=0)
    if t>=5.9:
        k=min(1,(t-5.9)/.4);f.update(img='fish_happy',dx=-16+16*k,dy=-14*(1-k)-14*k*(1-k),sq=damp(t,6.3,.2))
        c.update(img='crow_soft',dx=-3+3*ez(t,6.0,6.3),sq=damp(t,5.9,.1))
    if t<.6:put(W,FL_,10,8)
    else:dust(W,t-.6,FL_,10,8)
    actor(W,'crow',**c);actor(W,'fish',**f)
    emoT(W,t,1.55,.6,'question','crow',c)
    heart(W,t,4.55,26,10,1.0)
    return W
if __name__=='__main__':render(frame,DUR,'stage_lost_flower.gif',[.3,.9,1.2,1.6,1.9,2.3,2.6,2.9,3.2,3.35,3.5,3.65,3.75,3.85,4.1,4.4,4.8,5.1,5.5,5.95,6.1,6.25,6.35,6.8])
