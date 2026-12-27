# 学吐泡泡：小鱼吐泡泡，乌鸦盯着看，闭眼憋着劲学，什么都没吐出来，只掉下一小片羽毛，小鱼笑得冒泡泡，乌鸦脸红扭头
exec(open('santa.py').read())
CROP=(36,52,90,82)
def frame(t):
    im=BG.copy()
    # 乌鸦
    if t<1.4: put(im,crow('crow_shut',hat=False) if 1.0<t<1.1 else crow(hat=False),52,FL,True,True,shadow=FL)
    elif t<2.2:
        dy=1 if int((t-1.4)/0.12)%2==0 else 0
        put(im,crow('crow_shut',hat=False),52,FL-dy,True,True,shadow=FL)
    elif t<3.0: put(im,crow(hat=False),52,FL,True,True,shadow=FL)
    else: put(im,crow('crow_soft',hat=False),50,FL,False,True,shadow=FL)
    # 小鱼
    fy=0
    if t<1.3: fe='fish_shut'
    elif t<2.4: fe='fish'
    else:
        fe='fish_grin'
        if t<3.4: fy=round(abs(math.sin((t-2.4)/0.25*math.pi)))
    put(im,fish(fe,hat=False),72,FL+1-fy,False,False,shadow=FL+1)
    # 泡泡
    for t0 in (0.2,0.5,0.8,2.6,3.0):
        if t0<=t<t0+1.0:
            k=(t-t0)/1.0; bub(im,62+math.sin(k*6)*1,FL-6-k*12,1-k)
    # 羽毛左右飘着落下
    if t>=2.2:
        k=min(1,(t-2.2)/1.2)
        feather(im,60-2*k+math.sin(k*math.pi*3)*1.5,FL-11+7*k)
    return im.crop(CROP).resize((54*6,30*6),Image.NEAREST)
fps=12; T=5.2
save_gif([frame(n/fps) for n in range(int(T*fps))],'preview/bubble.gif')
