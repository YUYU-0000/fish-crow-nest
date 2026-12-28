# 从衣柜拖圣诞帽戴上后的反应：乌鸦闭眼缩一下，愣住，闭眼使劲甩头，甩不掉叹气认了，其实偷偷脸红；小鱼><缩一下，开心蹦两下冒爱心
exec(open('santa.py').read())
HAT_C=spr(CHAT_AIR,G['cc']); HAT_F=spr(FHAT_AIR,G['fc'])
CROP=(40,44,80,82); X=60
def crow_frame(t):
    im=BG.copy()
    if t<0.4:
        put(im,crow(hat=False),X,FL,True,True,shadow=FL)
        d=round((1-t/0.4)*14); im.paste(HAT_C,(X-8,FL-19-d),HAT_C)
    elif t<0.6: put(im,crow('crow_shut'),X,FL+1,True,True,shadow=FL)
    elif t<1.0: put(im,crow('crow_shut') if 0.8<t<0.9 else crow(),X,FL,True,True,shadow=FL)
    elif t<1.7: put(im,crow('crow_shut'),X+(1 if int((t-1.0)/0.1)%2==0 else -1),FL,True,True,shadow=FL)   # 闭着眼使劲甩头
    elif t<2.3:
        put(im,crow(),X,FL,True,True,shadow=FL)   # 甩不掉，认了，叹口气
        sigh(im,X+9,FL-12,(t-1.7)/0.6)
    else: put(im,crow('crow+b'),X,FL,True,True,shadow=FL)   # 其实有点高兴，脸红
    return im.crop(CROP).resize((40*6,38*6),Image.NEAREST)
def fish_frame(t):
    im=BG.copy()
    if t<0.4:
        put(im,fish(hat=False),X,FL+1,False,False,shadow=FL+1)
        d=round((1-t/0.4)*14); im.paste(HAT_F,(X-8,FL+1-16-d),HAT_F)
    elif t<0.8: put(im,fish('fish_push'),X,FL+2,False,False,shadow=FL+1)
    else:
        h=0
        if 0.8<=t<1.15: h=math.sin((t-0.8)/0.35*math.pi)*5
        elif 1.15<=t<1.45: h=math.sin((t-1.15)/0.3*math.pi)*3
        put(im,fish('fish_happy'),X,FL+1-round(h),False,False,shadow=FL+1)
        if t>=1.4: heart(im,X-2,FL-20-(t-1.4)*3,max(0,1-max(0,t-2.2)/0.8))
    return im.crop(CROP).resize((40*6,38*6),Image.NEAREST)
fps=12
save_gif([crow_frame(n/fps) for n in range(int(3.4*fps))],'preview/santa_wear_crow.gif')
save_gif([fish_frame(n/fps) for n in range(int(3.2*fps))],'preview/santa_wear_fish.gif')
