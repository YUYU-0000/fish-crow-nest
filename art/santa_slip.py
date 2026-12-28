# 帽子飞走：乌鸦一蹦，帽子飞出去砸在小鱼头上，小鱼><，乌鸦豆豆眼愣住，眯眼脸红扭头走开，帽子留给小鱼
exec(open('santa.py').read())
CROP=(34,44,92,82)
HAT_C=spr(CHAT_AIR,G['cc']); HAT_F=spr(FHAT_AIR,G['fc']); HAT_CF=HAT_C.transpose(Image.FLIP_LEFT_RIGHT)
def frame(t):
    im=BG.copy(); hop=0
    if 0.5<=t<0.9: hop=round(math.sin((t-0.5)/0.4*math.pi)*5)
    if t<0.7: put(im,crow('crow_shut') if 0.25<t<0.37 else crow(),52,FL-hop,True,True,shadow=FL)
    elif t<1.5: put(im,crow('crow',hat=False),52,FL-hop,True,True,shadow=FL)
    elif t<2.4: put(im,crow('crow_puzzled',hat=False),52,FL,True,True,shadow=FL)
    elif t<3.1:
        k=(t-2.4)/0.7; _,bob=crow_walk_pose(t)
        put(im,crow('crow_soft' if t>2.7 else 'crow',hat=False),52-6*k,FL-bob,False,True,shadow=FL)
    else: put(im,crow('crow_soft',hat=False),46,FL,False,True,shadow=FL)
    if t<1.5: put(im,fish('fish',hat=False),74,FL+1,False,False,shadow=FL+1)
    elif t<2.1: put(im,fish('fish_push'),74,FL+1+(1 if t<1.6 else 0),False,False,shadow=FL+1)
    else:
        fy=round(math.sin((t-2.6)/0.4*math.pi)*2) if 2.6<=t<3.0 else 0
        put(im,fish('fish' if t<2.6 else 'fish_happy'),74,FL+1-fy,False,False,shadow=FL+1)
    if 0.7<=t<1.5:
        k=(t-0.7)/0.8
        x0,y0=52-8,FL-19-5; x1,y1=74-8,FL+1-16
        x=x0+(x1-x0)*k; y=y0+(y1-y0)*k-math.sin(k*math.pi)*12
        hs=HAT_C if k<0.33 else (HAT_CF if k<0.66 else HAT_F)
        im.paste(hs,(round(x),round(y)),hs)
    if t>=2.6: heart(im,66,FL-20-(t-2.6)*3,max(0,1-max(0,t-3.6)/0.8))
    return im.crop(CROP).resize((58*6,38*6),Image.NEAREST)
fps=12; T=5.0
save_gif([frame(n/fps) for n in range(int(T*fps))],'preview/santa_slip.gif')
