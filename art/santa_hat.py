# 扶帽子：小鱼帽子歪了，乌鸦走过去用嘴碰正，小鱼豆豆眼愣住再开心，乌鸦眯眼脸红转身走开
exec(open('santa.py').read())
CROP=(34,52,92,82)
def frame(t):
    im=BG.copy()
    if t<1.75: fs_=fish('fish',tilt=True)
    elif t<2.4: fs_=fish('fish_stunned')
    else: fs_=fish('fish_happy')
    fy=0
    if 1.9<=t<2.2: fy=round(math.sin((t-1.9)/0.3*math.pi)*1)
    if 3.5<=t<3.9: fy=round(math.sin((t-3.5)/0.4*math.pi)*2)
    if t<0.7:
        put(im,crow('crow_shut') if 0.35<t<0.47 else crow(),48,FL,True,True,shadow=FL)
    elif t<1.6:
        k=(t-0.7)/0.9; _,bob=crow_walk_pose(t)
        put(im,crow(),48+10*k,FL-bob,True,True,shadow=FL)
    elif t<2.5:
        put(im,crow(),59 if 1.7<t<2.15 else 58,FL,True,True,shadow=FL)
    elif t<3.2:
        k=(t-2.5)/0.7; _,bob=crow_walk_pose(t)
        put(im,crow('crow_soft') if t>2.9 else crow(),58-6*k,FL-bob,False,True,shadow=FL)
    else:
        put(im,crow('crow_soft'),52,FL,False,True,shadow=FL)
    put(im,fs_,72,FL+1-fy,False,False,shadow=FL+1)
    if t>=3.5: heart(im,70,FL-19-(t-3.5)*3,max(0,1-max(0,t-4.4)/0.8))
    return im.crop(CROP).resize((58*6,30*6),Image.NEAREST)
fps=12; T=5.4
save_gif([frame(n/fps) for n in range(int(T*fps))],'preview/santa_hat.gif')
