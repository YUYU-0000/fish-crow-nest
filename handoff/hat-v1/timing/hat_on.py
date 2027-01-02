from hat_key import *
DUR=5.8
def frame(t):
    W=BG.copy();c=dict(img='crow',dx=0,dy=0,sq=0);f=dict(img='fish',dx=0,dy=0,sq=0)
    far=ez(t,.1,.3)-ez(t,5.0,5.3);c['dx']=-3*far;f['dx']=4*far
    hc=hf=None
    if .2<=t<.6:c['img']='crow_tilt';f['img']='fish_delight'
    if t>=.2:k=min(1,(t-.2)/.4);hc=[HC,7,2-26*(1-k*k)];hf=[HT if t>=.6 else HF,-1,-26*(1-k*k)]
    if .2<=t<.6:hc[2]-=1;hc[1]=6
    if .6<=t<1.05:c['sq']=damp(t,.6,.12);f.update(img='fish_stunned',sq=damp(t,.6,.2))
    if 1.05<=t<2.0:c.update(img='crow_shut');f.update(img='fish_grin',dy=hop(t,1.1,.26,2)+hop(t,1.4,.26,2))
    if 1.05<=t<2.0 and 1.5<t<1.62:hc[2]-=1
    if 2.0<=t<2.2:c.update(img='crow_shut',sq=.1);f.update(img='fish_happy',sq=.14)
    if 2.2<=t<2.75:
        k=(t-2.2)/.55;c.update(img='crow',sq=-.1 if t<2.45 else 0,dy=hop(t,2.2,.25,2))
        hc=[HC,7*(1-k),2*(1-k)-26*k*(1-k)]
        f.update(img='fish_happy',dy=hop(t,2.2,.4,6))
    if t>=2.4:hf=[HF]
    if t>=2.75:hc=[HC];c.update(img='crow' if t<3.3 and not 3.0<t<3.1 else 'crow_shut' if t<3.3 else 'crow_soft',sq=damp(t,2.75,.12))
    if 2.6<=t<3.2:f.update(img='fish_happy',sq=damp(t,2.6,.14))
    if 3.2<=t:
        k=ez(t,3.2,3.5);f.update(img='fish_happy',dx=(4-8*k) if t<5 else -4+4*ez(t,5,5.3),dy=hop(t,3.2,.3,3)+hop(t,5,.3,2),sq=damp(t,3.5,.12)+damp(t,5.3,.14))
        if t>=3.5:c['sq']=damp(t,3.5,.06)
    if t>=5:c.update(dy=hop(t,5,.3,2),sq=damp(t,5.3,.12))
    actor(W,'crow',**c);actor(W,'fish',**f)
    if hc:hat(W,'crow',c,*hc)
    if hf:hat(W,'fish',f,*hf)
    heart(W,t,3.75,20,7,.95)
    return W
if __name__=='__main__':render(frame,DUR,'stage_hat_on.gif',[.3,.45,.55,.6,.7,.9,1.2,1.5,1.9,2.1,2.25,2.35,2.45,2.6,2.75,2.85,3.05,3.3,3.45,3.9,4.4,5.1,5.3,5.6])
