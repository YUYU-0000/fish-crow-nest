from fx import *
def ol(im):
    o=Image.new('RGBA',(im.width+2,im.height+2))
    for y in range(im.height):
        for x in range(im.width):
            for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):o.putpixel((x+1+dx,y+1+dy),(0x4a,0x2d,0x1c,255))
    o.alpha_composite(im,(1,1));return o
UP=ol(art('fishfood'));DN=UP.transpose(Image.ROTATE_180);SD=UP.transpose(Image.ROTATE_270)
DUR=8.0
# 每片 出来的时刻，落点x，落点y，被吃的时刻
FL=[(1.0,26,17,2.05),(1.3,37,15,2.85),(1.6,13,12,4.75)]
def frame(t):
    W=BG.copy()
    c=dict(img='crow',dx=0,dy=0,sq=0);f=dict(img='fish',dx=0,dy=0,sq=0)
    if .45<=t<1.75:f.update(img='fish_delight',dy=hop(t,.5,.3,2))
    if .7<=t<1.0:c['img']='crow_tilt'
    # 第一片
    if 1.75<=t<2.25:f.update(img='fish_happy',dy=hop(t,1.8,.45,6),dx=2*math.sin(min(1,(t-1.8)/.45)*math.pi) if t>1.8 else 0)
    if 2.25<=t<2.55:f.update(img='fish_shut',sq=chew(t,2.25)+damp(t,2.25,.12))
    # 第二片飘到身后，翻过去接
    if 2.55<=t<3.1:f.update(img='fish_delight' if t<2.8 else 'fish_happy',dy=hop(t,2.6,.5,7),dx=3*math.sin(min(1,max(0,(t-2.6)/.5))*math.pi),flip=True)
    if 3.1<=t<3.5:f.update(img='fish_shut',sq=chew(t,3.1)+damp(t,3.1,.12))
    # 第三片落他头上
    if 3.35<=t<4.4:c.update(img='crow' if t<3.95 else 'crow_shut',sq=.06 if t<3.45 else 0)
    if 3.5<=t<3.85:f['img']='fish_stunned'
    if 3.85<=t<4.4:f.update(img='fish_sly' if t<4.1 else 'fish_delight',sq=.14 if t>4.2 else 0)
    if 4.4<=t<4.75:k=(t-4.4)/.35;f.update(img='fish_shut' if t>4.65 else 'fish_happy',dx=-8*k,dy=-12*math.sin(k*math.pi/2))
    if 4.75<=t<5.15:k=(t-4.75)/.4;f.update(img='fish_happy',dx=-8+8*ez(t,4.75,5.15),dy=-12*(1-k*k))
    if 4.4<=t<4.75:c['img']='crow_shut'
    if 4.75<=t<5.5:c.update(img='crow_puff',dy=hop(t,4.75,.28,2),sq=-.12 if t<4.9 else damp(t,5.03,.16))
    if 5.15<=t<5.6:f.update(img='fish_happy',sq=damp(t,5.15,.2)+chew(t,5.15))
    if 5.5<=t<6.5:c.update(img='crow_snub',sq=damp(t,5.5,.12))
    if 5.6<=t<6.6:f.update(img='fish_grin',dy=hop(t,5.7,.26,2)+hop(t,6.0,.26,2))
    if 6.5<=t:c['img']='crow_soft' if t<7.7 else 'crow'
    if 6.6<=t<7.7:f['img']='fish_happy'
    if 6.6<=t<7.0:f['sq']=damp(t,6.6,.14)
    if .35<=t<2.1:
        y=-7+10*ez(t,.35,.65)-11*ez(t,1.75,2.1);s=[1,1,-1,-1][int(t*20)%4]if .9<=t<1.65 else 0
        put(W,UP if t<.7 or t>=1.85 else SD if t<.8 or t>=1.75 else DN,20+s,y)
    actor(W,'crow',**c);actor(W,'fish',**f)
    for i,(a,x,y,e) in enumerate(FL):
        if a<=t<e:
            land=e-.02 if i<2 else 3.35;k=min(1,(t-a)/(land-a));sw=2.2*math.sin(k*9+i)*(1-k)
            px=22+(x-22)*ez(k,0,.7)+sw;py=10+(y-10)*k
            col='12'if int(t*5+i)%2 else '21'
            rows(W,[col],C,px,py)
        if e<=t<e+.25:
            k=(t-e)/.25
            for vx,vy in((-3,-2),(3,-2),(0,-4)):rows(W,['2'],C,x+vx*k,y+vy*k+3*k*k)
    if 4.75<=t<5.2:
        k=(t-4.75)/.45
        for vx,vy in((-7,-4),(-3,-7),(3,-7)):rows(W,['b'],C,13+vx*(.9+.6*k),16+vy*(.9+.5*k)+4*k*k)
    heart(W,t,6.7,35,12)
    emoT(W,t,5.0,.5,'exclaim','crow',c)
    return W
render(frame,DUR,'stage_fishfood.gif',[.5,.75,.95,1.2,1.5,1.9,2.0,2.05,2.35,2.7,2.84,2.95,3.2,3.4,3.7,4.0,4.3,4.5,4.6,4.74,4.8,4.95,5.1,5.3,5.6,5.8,6.3,6.8,7.2,7.8])
