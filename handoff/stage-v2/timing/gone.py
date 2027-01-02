from gone_key import *
DUR=8.4;MODE='dust'
def frame(t):
    W=BG.copy();beat=int(t/.5)%2==1
    c=dict(img='crow_soft',dx=-5,dy=0,sq=.08 if beat else 0);f=dict(img='fish_happy',dx=5,dy=0,sq=.1 if beat else 0)
    if t>=2.95:c.update(img='crow_shut' if 4.55<t<4.67 else 'crow',sq=0)
    if 2.95<=t<3.4:c.update(img='crow_puff',dy=hop(t,2.95,.34,4),sq=damp(t,3.29,.14))
    if 3.75<=t<4.45:c.update(img='crow_tilt',dx=-5+ez(t,3.75,3.9),sq=0)
    if t>=3.5:f.update(img='fish_stunned' if t<4.05 else 'fish_shut' if 4.45<t<4.57 else 'fish',sq=damp(t,3.5,.16))
    if t>=4.75:f.update(img='fish_happy',sq=.1 if beat else 0)
    if t>=5.6:
        k=ez(t,5.6,5.9);c.update(img='crow' if t<5.9 else 'crow_soft',dx=-5+4*k,dy=hop(t,5.6,.3,2),sq=(.08 if beat else 0) if t>=6 else damp(t,5.9,.1))
    if 6.0<=t:k=ez(t,6.0,6.3);f.update(dx=5-5*k,dy=hop(t,6.0,.3,2))
    if t>=7.9:c.update(dx=-1+ez(t,7.9,8.1),sq=0);f.update(sq=0)
    if t<1:put(W,gram(t,beat),12,1)
    elif MODE=='dust':dust(W,t-1,gram(1,False),12,1)
    else:pop(W,t-1,23,14,True)
    actor(W,'crow',**c);actor(W,'fish',**f)
    emoT(W,t,2.97,.6,'exclaim','crow',c);emoT(W,t,3.8,.65,'question','crow',c)
    for s,x,y,d in((-.9,12,4,-1),(-.2,32,5,1),(4.9,25,11,-1),(5.9,27,11,1),(6.6,23,9,-1),(7.2,28,10,1)):
        a=t-s
        if 0<=a<1.3 and not(s<1 and t>1.3):
            k=a/1.3
            if k>.8 and int(t*20)%2:continue
            put(W,NOTE,x+d*4*k+math.sin(a*5)*.8,y-5*k)
    return W
if __name__=='__main__':
    T=[.6,1.4,2.3,2.9,3.0,3.1,3.25,3.45,3.6,3.85,4.2,4.5,4.6,4.9,5.3,5.7,6.1,6.8]
    render(frame,DUR,'stage_gone.gif',T)
    import shutil;shutil.copy('chk.png','chk1.png')
    MODE='pop';render(frame,DUR,'stage_gone_pop.gif',[1,1.05,1.1,1.15,1.2,1.3,1.4,1.5,1.6,1.65,1.7,1.8])
