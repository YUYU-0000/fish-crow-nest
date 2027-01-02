from fx import *
B0=ol(Image.open(N+'assets/berry_one.png').convert('RGBA'));R=[B0,B0.transpose(Image.ROTATE_270),B0.transpose(Image.ROTATE_180),B0.transpose(Image.ROTATE_90)]
G=29;DUR=8.8
def frame(t):
    W=BG.copy();c,f=base(t,8.0)
    if .5<=t<1.0:f['img']='fish_delight'
    if 1.15<=t<1.6:k=ez(t,1.15,1.4);dip(c,.6*k,2)
    if 1.6<=t<2.15:dip(c,.6,2)
    if 1.3<=t<2.5:f.update(img='fish_delight',sq=.1);f['dx']-=1
    if 2.15<=t<2.5:c.update(img='crow',sq=damp(t,2.15,.08))
    if 2.5<=t<2.95:k=math.sin((t-2.5)/.45*math.pi);dip(c,k)
    if 2.7<=t<3.1:f.update(img='fish_stunned',sq=damp(t,2.7,.1))
    if 3.1<=t<3.45:f.update(img='fish_delight',dy=hop(t,3.1,.3,4))
    if 2.95<=t<4.75:c.update(img='crow_snub',sq=damp(t,2.95,.12))
    if 3.45<=t<3.9:k=math.sin((t-3.45)/.45*math.pi);f.update(img='fish_shut',sq=.1*k);f['dx']-=3*k
    if 3.9<=t<4.35:f.update(img='fish_happy',sq=chew(t,3.9))
    if 4.35<=t<4.75:f.update(img='fish_happy',dy=hop(t,4.37,.28,3))
    # 第二颗砸他头上
    if 4.75<=t<5.25:c.update(img='crow_puff',dy=hop(t,4.78,.26,2),sq=.16 if t<4.85 else damp(t,5.04,.16))
    if 5.25<=t<5.9:c.update(img='crow_tilt' if t<5.6 else 'crow')
    if 4.75<=t<5.1:f['img']='fish_stunned'
    if 5.1<=t<5.45:f.update(img='fish_grin',dy=hop(t,5.13,.26,2))
    if 5.45<=t<5.95:k=math.sin((t-5.45)/.5*math.pi);f.update(img='fish_push');f['dx']-=5*k
    if 5.95<=t<6.9:f['img']='fish_happy'
    if 5.9<=t<6.1:c['img']='crow_soft'
    if 6.1<=t<6.55:k=math.sin((t-6.1)/.45*math.pi);dip(c,k)
    if 6.55<=t<7.0:c.update(img='crow_shut',sq=chew(t,6.55))
    if 7.0<=t<7.6:c.update(img='crow_happy',sq=damp(t,7.0,.12))
    if 6.9<=t<8.0:f.update(img='fish_happy',dy=hop(t,7.0,.28,3),sq=damp(t,7.28,.16))
    if 7.6<=t<8.0 or t>=8.3:c['img']='crow_soft'
    if t>=8.3:f['img']='fish_happy'
    # 浆果
    def b(x,y,r=0):
        im=R[int(r)%4];put(W,im,x,y-im.height)
    if .55<=t<3.67:
        if t<.85:k=(t-.55)/.3;b(21,-3+(G+3)*k*k)
        elif t<1.1:b(21,G+hop(t,.85,.25,5),(t-.85)/.13)
        elif t<2.72:b(21,G,0)
        else:k=ez(t,2.72,3.05);b(21+5*k,G,4*k)
    crumbs(W,t,3.67,27,25);crumbs(W,t,6.32,20,25)
    if 4.45<=t<6.32:
        if t<4.75:k=(t-4.45)/.3;b(11,-3+17*k*k)
        elif t<5.2:k=(t-4.75)/.45;b(11+12*k,14+15*k*k-9*4*k*(1-k)*.5,k*4)
        elif t<5.4:b(23,G+hop(t,5.2,.2,2),0)
        elif t<5.66:b(23,G,0)
        else:k=ez(t,5.66,5.9);b(23-4*k,G,4-4*k)
    if .85<=t<1.1:
        k=(t-.85)/.25
        for s in(-1,1):rows(W,['d'],C,23+s*(3+4*k),28-k)
    actor(W,'crow',**c);actor(W,'fish',**f)
    if 4.45<=t<5.2 :
        if t<4.75:k=(t-4.45)/.3;b(11,-3+17*k*k)
        else:k=(t-4.75)/.45;b(11+12*k,13+16*k*k-22*k*(1-k),k*4)
    heart(W,t,7.05,35,12)
    return W
render(frame,DUR,'stage_berry.gif',[.7,.84,.95,1.1,1.3,1.7,2.3,2.7,2.8,3.0,3.2,3.6,3.7,4.1,4.5,4.65,4.74,4.85,5.0,5.15,5.3,5.55,5.7,5.9,6.0,6.3,6.35,6.7,7.2,8.1])
