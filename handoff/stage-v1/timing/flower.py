from flower_key import *
DUR=10.0
def pk(t,a):return math.sin((t-a)/.45*math.pi)
def frame(t):
    W=BG.copy();c,f=base(t,9.3)
    if .6<=t<1.0:c.update(img='crow_preen' if int(t*6)%2 else 'crow_preen2',sq=0)
    if 1.0<=t<1.7:c.update(img='crow_soft',sq=damp(t,1.0,.12))
    if 1.7<=t<2.15:dip(c,pk(t,1.7))
    if 2.15<=t<2.7:f.update(img='fish_delight',dy=hop(t,2.2,.3,3),sq=damp(t,2.5,.16))
    if 2.3<=t<3.7:c['img']='crow_preen' if int(t*4)%2 else 'crow_preen2'
    if 2.7<=t<4.75:f['dx']=4-3*ez(t,2.7,2.95)
    if 2.95<=t<3.55:f.update(img='fish_shut',sq=.05+.05*math.sin((t-2.95)*12))
    if 3.55<=t<4.75:f['img']='fish_happy' if t<4.3 else 'fish_sly' if t<4.5 else 'fish_happy'
    if 3.7<=t<4.3:c['img']='crow_snub'
    if 4.3<=t<5.65:c['img']='crow_preen2' if t>4.8 or int(t*4)%2 else 'crow_preen'
    if 4.75<=t<5.2:k=(t-4.75)/.45;f.update(img='fish_happy',dx=1-10*k,dy=-13*k-16*k*(1-k))
    if 5.2<=t<5.65:k=(t-5.2)/.45;f.update(img='fish_happy',dx=-9+12*k,dy=-13*(1-k)-16*k*(1-k))
    if 5.2<=t<5.65:c['sq']=damp(t,5.2,.1)
    if 5.65<=t<7.4:f.update(img='fish_grin' if t<6.6 else 'fish_happy',dx=3,dy=hop(t,5.85,.26,2)+hop(t,6.15,.26,2),sq=damp(t,5.65,.18))
    if 5.65<=t<6.6:c.update(img='crow_shut' if 6.1<t<6.22 else 'crow',sq=damp(t,5.65,.08))
    if 6.6<=t<9.3:c.update(img='crow_soft',sq=damp(t,6.6,.08))
    if 7.4<=t<9.3:f.update(img='fish_happy' if t<8.2 or t>8.9 else 'fish_shut',dx=3-6*ez(t,7.4,7.75),dy=hop(t,7.4,.35,3),sq=damp(t,7.75,.12))
    if t>=9.3:k=ez(t,9.3,9.6);f.update(img='fish' if t<9.6 else 'fish_happy',dx=-3+3*k,sq=damp(t,9.6,.14),dy=hop(t,9.3,.3,2));c['img']='crow_soft' if t>=9.6 else 'crow'
    p=None;back=True
    if 1.0<=t<1.92:
        p=(18,12+(1 if damp(t,1.0,.12)>.05 else 0))
        if t>=1.7:k=pk(t,1.7);p=(round(c['dx'])+21,12+min(3,int(k*3+.5))+round(k)) if t<1.84 else (20,16+8*((t-1.84)/.1)**2 if t<1.94 else 24)
    elif 1.92<=t<4.5:p=(20,24)
    elif 4.5<=t<4.75:p=(20,24-3*ez(t,4.5,4.68))
    elif 4.75<=t<5.2:p=(19+f['dx'],21+f['dy'])
    elif 5.2<=t<9.2:h=round(14*(1-c['sq']));p=(10,27+round(c["dy"])-h-5)
    if p and 1.84<=t<4.5:put(W,FL_,*p)
    actor(W,'crow',**c)
    if p and t>=4.5:put(W,FL_,*p)
    elif p and t<1.84:put(W,FL_,*p)
    actor(W,'fish',**f)
    if 9.2<=t<9.45:
        k=(t-9.2)/.25
        for a in range(5):
            q=a*1.256+.4;rows(W,['r'if a%2 else 'w'],C,12+math.cos(q)*(2+5*k),11+math.sin(q)*(1+4*k))
    heart(W,t,3.5,33,12,.9);heart(W,t,7.9,21,9,1.0);heart(W,t,8.25,27,12,1.0)
    return W
if __name__=='__main__':render(frame,DUR,'stage_flower.gif',[.7,1.3,1.8,1.9,2.3,2.6,3.0,3.3,3.6,4.0,4.4,4.6,4.72,4.85,4.95,5.05,5.15,5.25,5.4,5.7,5.95,6.15,6.7,7.2,7.55,7.9,8.3,8.7,9.3,9.8])
