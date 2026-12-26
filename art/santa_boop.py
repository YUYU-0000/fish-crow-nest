# 帽尖碰碰：乌鸦在缸沿看着缸里，小鱼游上来轻轻一蹦，帽尖碰到乌鸦的嘴，豆豆眼愣住冒爱心，两只一起扭开头脸红
exec(open('santa.py').read())
CROP=(4,2,50,52)
def frame(t):
    im=BG.copy(); cx,cy=bx+5,by-r+2
    # 小鱼
    if t<0.6: fx,fy=bx+math.sin(t*3)*1,by+6
    elif t<1.6:
        k=(t-0.6)/1.0; k=k*k*(3-2*k); fx,fy=bx-1*k,by+6-4*k
    elif t<2.3: fx,fy=bx-1,by+2-round(math.sin(min(1,(t-1.6)/0.4)*math.pi)*3)
    elif t<3.0:
        k=(t-2.3)/0.7; fx,fy=bx-1,by+2+3*k
    else: fx,fy=bx-1+math.sin((t-3.0)*3)*1,by+5
    fe='fish' if t<1.6 else ('fish_stunned' if t<2.3 else 'fish_push')   # 偷亲完害羞，><加腮红
    put(im,fish(fe),fx,fy,t<2.3,False); tint(im,(bx-9,by-6,bx+9,by+7))
    # 乌鸦
    if t<0.6: put(im,crow('crow_shut') if 0.3<t<0.4 else crow(),cx,cy,False,True)
    elif t<1.7: put(im,crow(),cx,cy,False,True)
    elif t<1.95: put(im,crow('crow_shut'),cx,cy-round(math.sin((t-1.7)/0.25*math.pi)*3),False,True)   # 被戳到吓一跳，闭眼蹦一下
    elif t<2.3: put(im,crow(),cx,cy,False,True)
    else: put(im,crow('crow_soft'),cx+2,cy,True,True)
    if t>=1.7: heart(im,cx-12,cy-22-(t-1.7)*3,max(0,1-max(0,t-2.8)/0.8))
    return im.crop(CROP).resize((46*6,50*6),Image.NEAREST)
fps=12; T=4.4
save_gif([frame(n/fps) for n in range(int(T*fps))],'preview/santa_boop.gif')
