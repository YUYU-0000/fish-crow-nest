from blame_key import *
DUR=7.9;MODE='pop'
def frame(t):
    W=BG.copy();c=dict(img='crow',dx=-3,dy=0,sq=0);f=dict(img='fish',dx=4,dy=0,sq=0)
    if t<.35:c['img']='crow_soft'
    elif t<1:c.update(dy=hop(t,.37,.2,2),sq=damp(t,.57,.1))
    if t<.1:f['img']='fish_happy'
    elif t<.6:k=math.sin((t-.1)/.5*math.pi);f.update(img='fish_shut',dx=4-4*k,dy=-k)
    elif t<1.6:f.update(img='fish_happy',sq=chew(t,.6))
    elif t<2.35:f.update(img='fish_stunned',dx=4+1.4*ez(t,1.6,1.8),dy=hop(t,1.6,.34,5),sq=damp(t,1.94,.18))
    if 2.35<=t<4.0:f.update(img='fish_sly',dx=5-5*ez(t,2.5,3.1))
    if 2.9<=t<3.02:c['img']='crow_shut'
    if 3.05<=t<3.75:c.update(dx=-3-2*ez(t,3.05,3.2),sq=-.05)
    if 3.75<=t<4.4:c.update(img='crow_puff',dx=-4,dy=hop(t,3.75,.32,4),sq=damp(t,4.07,.16))
    if 4.0<=t<4.4:f.update(img='fish_stunned',dx=2*ez(t,4.0,4.1),sq=damp(t,4.05,.1))
    if 4.4<=t<6.1:c.update(img='crow_snub',dx=-4,sq=damp(t,4.4,.12))
    if 4.4<=t<4.85:f.update(img='fish_shut' if 4.6<t<4.72 else 'fish',dx=2)
    if 4.85<=t<5.2:k=(t-4.85)/.35;f.update(img='fish_happy',dx=2-9*k,dy=hop(t,4.85,.35,3))
    if 5.2<=t<7.2:
        b=max(0,math.sin((t-5.3)/.4*2*math.pi)) if 5.3<=t<6.1 else 0
        f.update(img='fish_happy',dx=-7-b,sq=damp(t,5.2,.1));c['dx']=-4-b
    if 6.1<=t<7.2:c.update(img='crow_soft',sq=damp(t,6.1,.1))
    if t>=7.2:
        k=ez(t,7.2,7.5);c.update(img='crow' if t<7.5 else 'crow_soft',dx=-4+4*k,dy=hop(t,7.2,.3,2),sq=damp(t,7.5,.14))
        f.update(img='fish' if t<7.5 else 'fish_happy',dx=-7+7*k,dy=hop(t,7.2,.3,2),sq=damp(t,7.5,.18))
    if t<.35:put(W,PU,19,23)
    elif MODE=='pop':pop(W,t-.35,22,25)
    else:dust(W,t-.35,PU,19,23)
    if 3.75<=t<4.25:
        k=(t-3.75)/.5
        for vx,vy in((-7,-5),(-3,-8),(3,-8),(7,-5)):rows(W,['b'],C,11+vx*(.9+.6*k),15+vy*(.9+.5*k)+4*k*k)
    actor(W,'crow',**c);actor(W,'fish',**f)
    emoT(W,t,1.62,.6,'exclaim','fish',f);emoT(W,t,3.15,.55,'sweat','crow',c,3)
    heart(W,t,6.2,20,9,.95)
    return W
if __name__=='__main__':
    T=[.2,.6,1,1.4,1.65,1.75,1.85,2.1,2.4,2.9,3.1,3.2,3.4,3.65,3.8,3.95,4.1,4.3,4.5,4.9,5.1,5.4,6.2,6.6]
    render(frame,DUR,'stage_blame.gif',T)
    import shutil;shutil.copy('chk.png','chk1.png')
    MODE='dust';render(frame,DUR,'stage_blame_dust.gif',T)
