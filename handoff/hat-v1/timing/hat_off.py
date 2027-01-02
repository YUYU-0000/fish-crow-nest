from hat_key import *
DUR=3.5
def frame(t):
    W=BG.copy();c=dict(img='crow',dx=0,dy=0,sq=0);f=dict(img='fish',dx=0,dy=0,sq=0)
    if .2<=t<1.35:
        s=(1 if int(t*20)%4<2 else -1)*.6 if .35<=t<.7 else 0
        c.update(img='crow_shut',sq=.1,dx=s);f.update(img='fish_shut',sq=.12,dx=-s)
    if .7<=t<1.35:c.update(sq=0,dx=0);f.update(sq=0,dx=0)
    if 1.35<=t<2.35:c.update(img='crow_puff',dy=hop(t,1.35,.28,3),sq=damp(t,1.63,.12))
    if 1.35<=t<1.7:f.update(img='fish_stunned',sq=damp(t,1.35,.1))
    if 1.7<=t<2.5:f.update(img='fish_grin',dy=hop(t,1.75,.26,2)+hop(t,2.05,.26,2))
    if t>=2.35:c.update(img='crow' if t<2.6 else 'crow_soft',sq=damp(t,2.35,.1))
    if t>=2.5:f['img']='fish_happy'
    actor(W,'crow',**c);actor(W,'fish',**f)
    if t<.7:hat(W,'crow',c);hat(W,'fish',f)
    else:dust(W,t-.7,HC,6,8);dust(W,t-.7,HF,24,12)
    return W
if __name__=='__main__':render(frame,DUR,'stage_hat_off.gif',[.1,.3,.4,.55,.7,.85,.95,1.05,1.15,1.3,1.45,1.6,1.8,1.95,2.1,2.3,2.6,2.9])
