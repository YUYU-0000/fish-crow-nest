from switch_key import *
import gramo
gramo.emoT=lambda *a:None
DUR=5.4
def frame(t):
    if t>=1.95:return gramo.frame(t-.9)
    W=BG.copy();c=dict(img='crow_soft' if t<.35 else 'crow',dx=-3,dy=hop(t,.37,.2,2),sq=damp(t,.57,.1));f=dict(img='fish_happy',dx=4,dy=0,sq=0)
    if t<.55:k=math.sin(min(1,t/.6)*math.pi);f.update(img='fish_shut',dx=4-4*k,dy=-k)
    elif t<1.15:f.update(img='fish_stunned',dx=2+3*ez(t,.55,.8),dy=hop(t,.55,.32,5),sq=damp(t,.87,.18))
    elif t<1.65:f.update(img='fish_delight',dx=5)
    if 1.1<=t<1.65:c['img']='crow_tilt'
    if t>=1.65:
        k=(t-1.65)/.3;c.update(img='crow_puff',dx=-3-2*k,dy=hop(t,1.65,.3,3),sq=0);f.update(img='fish_stunned',dx=5,dy=hop(t,1.65,.3,4),sq=0)
    if t<.35:put(W,PU,19,23)
    else:pop(W,t-.35,22,25)
    if t>=1.3:put(W,GR,12,1-28*(1-min(1,(t-1.3)/.35)**2)+(hop(t,1.65,.16,2)))
    actor(W,'crow',**c);actor(W,'fish',**f)
    emoT(W,t,.57,.5,'exclaim','fish',f)
    return W
if __name__=='__main__':render(frame,DUR,'stage_switch.gif',[.2,.4,.5,.6,.7,.9,1.05,1.2,1.4,1.55,1.7,1.85,2.0,2.3,2.7,3.1,3.6,4.4])
