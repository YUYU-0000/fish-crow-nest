# 踩背够亮片：亮片掉在窝边，小鱼蹦着够不着，乌鸦走过去缩成一团蹲低，小鱼踩上它的背叼到亮片，跳下来冒爱心，乌鸦站起来抖抖毛
exec(open('santa.py').read())
CROP=(64,44,120,82)
TUCK=_load('crow_tuck')
SX,SY=97,57
def frame(t):
    im=BG.copy()
    # 小鱼位置
    if t<1.4:
        fx,fy=98,0
        for h0 in (0.4,0.9):
            if h0<=t<h0+0.35: fy=round(math.sin((t-h0)/0.35*math.pi)*6)
        fe='fish_push' if 0.4<=t<1.3 else 'fish'; fr=False
    elif t<1.8:
        k=(t-1.4)/0.4; fx,fy=98-12*k,round(math.sin(k*math.pi)*3); fe='fish'; fr=False
    elif t<2.4: fx,fy,fe,fr=86,0,'fish',True
    elif t<2.9:
        k=(t-2.4)/0.5; fx=86+17*k; fy=round(9*k+math.sin(k*math.pi)*6); fe='fish'; fr=False
    elif t<3.4: fx,fy,fe,fr=103,9,'fish_happy',False
    elif t<3.9:
        k=(t-3.4)/0.5; fx=103-17*k; fy=round(9*(1-k)+math.sin(k*math.pi)*5); fe='fish_happy'; fr=False
    else: fx,fy,fe,fr=86,0,'fish_happy',False
    # 亮片
    if t<3.1: item(im,'sequin',SX,SY,int(t*5)%2==0)
    # 乌鸦
    if t<1.8: put(im,crow('crow_shut',hat=False) if 0.6<t<0.7 else crow(hat=False),74,FL,True,True,shadow=FL)
    elif t<2.4:
        k=min(1,(t-1.8)/0.5); _,bob=crow_walk_pose(t)
        if k<1: put(im,crow(hat=False),74+24*k,FL-bob,True,True,shadow=FL)
        else: put(im,TUCK,98,FL,False,True,shadow=FL)
    elif t<3.9: put(im,TUCK,98,FL,False,True,shadow=FL)
    elif t<4.3: put(im,crow(hat=False),98+(1 if int((t-3.9)/0.1)%2==0 else -1),FL,False,True,shadow=FL)
    else: put(im,crow('crow_soft',hat=False) if t>4.6 else crow(hat=False),98,FL,False,True,shadow=FL)
    put(im,fish(fe,hat=False),fx,FL+1-fy,fr,False,shadow=None if fy>0 else FL+1)
    if t>=3.1: item(im,'sequin',fx-8,FL+1-fy-6,True)
    if t>=4.0: heart(im,fx-2,FL-15-(t-4.0)*3,max(0,1-max(0,t-4.9)/0.8))
    return im.crop(CROP).resize((56*6,38*6),Image.NEAREST)
fps=12; T=5.8
save_gif([frame(n/fps) for n in range(int(T*fps))],'preview/stack.gif')
