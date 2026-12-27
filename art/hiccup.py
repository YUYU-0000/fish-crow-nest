# 小鱼打嗝：小鱼一下一下打嗝往上蹦冒泡泡，乌鸦绕到她身后用身子轻轻撞两下背，嗝停了，小鱼开心冒爱心，乌鸦眯眼脸红走开
exec(open('santa.py').read())
CROP=(28,52,100,82)
def bub(im,x,y,a=1):
    if a<=0: return
    p=im.load(); c=tuple(round(225*a+q*(1-a)) for q in (0,0,0))
    for dx,dy in ((0,-1),(-1,0),(1,0),(0,1)):
        X,Y=round(x)+dx,round(y)+dy
        r_,g_,b_=p[X,Y]; p[X,Y]=(round(r_+(225-r_)*a),round(g_+(242-g_)*a),round(b_+(252-b_)*a))
def frame(t):
    im=BG.copy(); fx=62; fy=0
    if 0.4<=t<0.7: fy=round(math.sin((t-0.4)/0.3*math.pi)*2)
    if 1.6<=t<1.9: fy=round(math.sin((t-1.6)/0.3*math.pi)*2)
    nud=0
    for b0 in (2.7,3.1):
        if b0<=t<b0+0.15: nud=1
    # 表情
    if 0.4<=t<0.8: fe='fish_stunned'
    elif 1.6<=t<2.0: fe='fish_push'
    elif 2.6<=t<3.4: fe='fish_shut'
    elif t>=3.8: fe='fish_happy'
    else: fe='fish'
    # 乌鸦：走过去时在小鱼后面
    def crow_at():
        if t<1.2: return (40,FL,True,crow('crow_shut',hat=False) if 0.9<t<1.0 else crow(hat=False))
        if t<2.4:
            k=(t-1.2)/1.2; _,bob=crow_walk_pose(t); return (40+40*k,FL-bob,True,crow(hat=False))
        if t<2.6: return (80,FL,False,crow(hat=False))
        if t<3.4:
            push=any(b0-0.05<=t<b0+0.15 for b0 in (2.7,3.1))
            return (78-(1 if push else 0),FL,False,crow('crow_shut',hat=False))
        if t<3.8: return (80,FL,False,crow(hat=False))
        if t<4.4:
            k=(t-3.8)/0.6; _,bob=crow_walk_pose(t); return (80+8*k,FL-bob,True,crow('crow_soft',hat=False))
        return (88,FL,True,crow('crow_soft',hat=False))
    cx,cy,cr,csp=crow_at()
    behind = 1.2<=t<2.4
    if behind: put(im,csp,cx,cy,cr,True,shadow=FL)
    put(im,fish(fe,hat=False),fx-nud,FL+1-fy,False,False,shadow=FL+1)
    if not behind: put(im,csp,cx,cy,cr,True,shadow=FL)
    # 泡泡往上飘再淡掉
    for t0,n in ((0.45,1),(1.65,2)):
        if t0<=t<t0+1.0:
            k=(t-t0)/1.0
            for j in range(n): bub(im,fx-4-j*2,FL-12-j*4-k*6,1-k)
    if t>=3.8: heart(im,fx-2,FL-14-(t-3.8)*3,max(0,1-max(0,t-4.8)/0.8))
    return im.crop(CROP).resize((72*6,30*6),Image.NEAREST)
fps=12; T=5.8
save_gif([frame(n/fps) for n in range(int(T*fps))],'preview/hiccup.gif')
