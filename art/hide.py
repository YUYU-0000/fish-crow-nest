# 藏宝：乌鸦把亮片塞进窝里毯子底下，左右看看走开，小鱼钻进窝翻出来，乌鸦看见冒省略号，只好脸红装作是送她的
exec(open('santa.py').read())
CROP=(64,40,120,82)
CY,FY=58,57
def frame(t):
    im=BG.copy()
    # 乌鸦
    cw=None
    if t<0.6: cw=(101,CY,False,crow('crow_shut',hat=False) if 0.3<t<0.4 else crow(hat=False),True)
    elif t<1.2:
        d=round(math.sin((t-0.6)/0.6*math.pi)*2); cw=(101,CY+d,False,crow(hat=False),True)
    elif t<2.0:
        face=[True,False,True][min(2,int((t-1.2)/0.27))]; cw=(101,CY,face,crow(hat=False),True)
    elif t<2.6:
        k=(t-2.0)/0.6; x=101+(78-101)*k; y=CY+(FL-CY)*k-math.sin(k*math.pi)*6; cw=(x,y,False,crow(hat=False),k<0.3)
    elif t<4.4: cw=(78,FL,False,crow(hat=False),False)
    elif t<5.3: cw=(78,FL,True,crow(hat=False),False)
    elif t<5.7:
        k=(t-5.3)/0.4; _,bob=crow_walk_pose(t); cw=(78+4*k,FL-bob,True,crow('crow_soft',hat=False),False)
    else: cw=(82,FL,True,crow('crow_soft',hat=False),False)
    cx,cy,cf,cs_,innest=cw
    if innest:
        put(im,cs_,cx,cy,cf,True); nest_cover(im)
    # 亮片在嘴里或者塞进去
    if t<1.0:
        k=0 if t<0.6 else (t-0.6)/0.4
        item(im,'sequin',93,CY-9+round(k*6),int(t*5)%2==0)
        if t>=0.6: nest_cover(im)
    # 小鱼
    if 3.0<=t:
        if t<3.6:
            k=(t-3.0)/0.6; fx=118+(98-118)*k; fy=FL+(FY-FL)*k-math.sin(k*math.pi)*8
            put(im,fish('fish',hat=False),fx,fy,False,False)
            if k>0.7: nest_cover(im)
        else:
            dig=0
            if 3.6<=t<4.2: dig=round(abs(math.sin((t-3.6)/0.3*math.pi))*2)
            fe='fish' if t<4.2 else ('fish_stunned' if t<5.3 else 'fish_happy')
            put(im,fish(fe,hat=False),98,FY+dig,False,False); nest_cover(im)
            if t>=4.2: item(im,'sequin',90,FY-6-(1 if t<4.35 else 0),int(t*5)%2==0)
    if not innest: put(im,cs_,cx,cy,cf,True,shadow=FL)
    if 4.5<=t<5.3: dots(im,78,FL-18,min(3,1+int((t-4.5)/0.2)))
    if t>=5.4: heart(im,96,FY-15-(t-5.4)*3,max(0,1-max(0,t-6.2)/0.8))
    return im.crop(CROP).resize((56*6,42*6),Image.NEAREST)
fps=12; T=7.0
save_gif([frame(n/fps) for n in range(int(T*fps))],'preview/hide.gif')
