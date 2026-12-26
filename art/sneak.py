# 乌鸦装不在意鼠标的关键帧，背过身闭眼，鼠标走远偷偷跟，鼠标回来立刻停住看别处，鼠标赖着不走啄一下，转身走开
exec(open('gift.py').read().split("CUR=")[0])

def frame(k):
    im=BG.copy()
    if k==0:    # 鼠标在旁边晃，背过身闭着眼，装没看见
        put(im,CR_shut,58,FL,False,True,shadow=FL)
        cursor(im,70,FL-14)
    elif k==1:  # 鼠标走远了，压低身子偷偷跟一步
        put(im,CR,66,FL,True,True,lean=-10,sq=0.06,shadow=FL)
        cursor(im,96,FL-12)
    elif k==2:  # 鼠标一回来，立刻停住扭头，抬头看天花板
        put(im,CR,68,FL,False,True,lean=6,shadow=FL)
        cursor(im,82,FL-14)
    elif k==3:  # 鼠标赖在嘴前面不走，啄一下
        put(im,CR_peck,70,FL,True,True,lean=-6,shadow=FL)
        cursor(im,82,FL-11)
    else:       # 啄完转身走开，鼠标留在原地
        lean,bob=crow_walk_pose(0.3)
        put(im,CR,56,FL-bob,False,True,lean=lean,shadow=FL)
        cursor(im,82,FL-13)
    return im

S=6
keys=[frame(k) for k in range(5)]
crops=[f.crop((20,46,112,82)).resize((92*S,36*S),Image.NEAREST) for f in keys]
out=Image.new('RGB',(crops[0].width,crops[0].height*5+16),(0,0,0))
for i,c in enumerate(crops): out.paste(c,(0,i*(c.height+4)))
out.save('preview/sneak_keys.png')

# 动图
def anim():
    fps=12; T=7.4; out=[]
    def lerp(a,b,k): return a+(b-a)*max(0,min(1,k))
    for n in range(int(T*fps)):
        t=n/fps; im=BG.copy()
        # 鼠标
        if t<1.6: cur=(70+round(math.sin(t*5)*3),FL-14+round(math.cos(t*4)*2))
        elif t<2.4: cur=(lerp(70,96,(t-1.6)/0.8),lerp(FL-14,FL-12,(t-1.6)/0.8))
        elif t<3.4: cur=(96,FL-12)
        elif t<3.7: cur=(lerp(96,80,(t-3.4)/0.3),FL-13)
        elif t<5.0: cur=(80+round(math.sin(t*6)),FL-13)
        else: cur=(80,FL-12)
        # 乌鸦
        if t<2.0:                                   # 背过身闭眼，轻轻起伏
            br=0.03 if int(t*2)%2 else 0
            put(im,CR_shut,58,FL,False,True,sq=br,shadow=FL)
        elif t<3.5:                                 # 转过来，压低身子一步一停地跟
            steps=int((t-2.0)/0.4); k=((t-2.0)%0.4)/0.4
            cx=58+steps*3+(3*k if k<0.5 else 3)
            bob=1 if k<0.5 else 0
            put(im,CR,min(cx,68),FL-bob,True,True,lean=-10,sq=0.06,shadow=FL)
            last=min(cx,68)
        elif t<5.0:                                 # 一下停住扭头，仰脸看天花板
            sq=0.12*math.exp(-10*(t-3.5))
            put(im,CR,68,FL,False,True,lean=6,sq=sq,shadow=FL)
            if t>4.2: dots(im,64,FL-21,min(3,int((t-4.2)/0.25)))
        elif t<5.3:                                 # 不耐烦地转回来
            put(im,CR,68,FL,True,True,shadow=FL)
        elif t<5.6:                                 # 啄一下
            k=(t-5.3)/0.3; d=math.sin(k*math.pi)
            put(im,CR_peck,68+3*d,FL,True,True,lean=-8*d,shadow=FL)
        elif t<5.9:
            put(im,CR,68,FL,True,True,shadow=FL)
        else:                                       # 转身走开
            k=(t-5.9)/1.5; cx=68-18*k; lean,bob=crow_walk_pose(t)
            put(im,CR,cx,FL-bob,False,True,lean=lean,shadow=FL)
        cursor(im,*cur)
        out.append(im.crop((20,46,112,82)).resize((92*6,36*6),Image.NEAREST))
    save_gif(out,'preview/sneak.gif')

anim()
