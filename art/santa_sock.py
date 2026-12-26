# 挂袜子：乌鸦理毛从翅膀里叼出袜子挂上窗框，亮片蹦出来落进鱼缸，小鱼开心，最后袜子收回翅膀
exec(open('santa.py').read())
CROP=(6,8,50,52)
def frame(t):
    im=BG.copy(); cx,cy=bx+5,by-r+2
    fx=bx+math.sin(t*1.6)*1.5
    sock_hung = 3.0<=t<5.2
    if sock_hung: hang_sock(im)
    # 小鱼
    if t<2.0: fe='fish'
    elif t<4.0: fe='fish_stunned'
    elif t<5.4: fe='fish_happy'
    else: fe='fish_grin'
    fy=2 if 4.0<=t<5.4 else 0
    put(im,fish(fe),fx,by+6-fy,True,False)
    if t>=3.4:
        if t<4.0:
            k=(t-3.4)/0.6; sx=SOCK_X+2+(bx-3-SOCK_X-2)*k; sy=SOCK_Y-4+(by+1-SOCK_Y+4)*k-math.sin(k*math.pi)*6
        else: sx,sy=bx-3,by+1
        item(im,'sequin',sx,sy,int(t*6)%2==0)
    tint(im,(bx-9,by-14,bx+9,by+7))
    if 3.0<=t<3.4: item(im,'sequin',SOCK_X+2,SOCK_Y-1-round((t-3.0)/0.4*3),int(t*6)%2==0)
    # 乌鸦
    preen=lambda: CRp1 if int(t/0.15)%2==0 else CRp2
    if t<0.5: cr=crow('crow_shut') if 0.2<t<0.3 else crow()
    elif t<0.8: cr=CRmid
    elif t<1.6: cr=preen()
    elif t<1.8: cr=CRmid
    elif t<2.6: cr=crow()   # 叼出袜子也不笑，装作随手拿出来的
    elif t<4.0: cr=crow()
    elif t<5.2: cr=crow('crow_soft')
    elif t<5.6: cr=crow()
    elif t<5.8: cr=CRmid
    elif t<6.4: cr=preen()
    else: cr=crow()
    put(im,cr,cx,cy,False,True)
    # 袜子在嘴里或者飞向窗框
    bxk,byk=cx-12,cy-11
    if 1.8<=t<2.6: draw_rows(im,SOCK,SCOL,bxk,byk)
    elif 2.6<=t<3.0:
        k=(t-2.6)/0.4; draw_rows(im,SOCK,SCOL,bxk+(SOCK_X-bxk)*k,byk+(SOCK_Y-byk)*k)
    elif 5.2<=t<5.6:
        k=(t-5.2)/0.4; draw_rows(im,SOCK,SCOL,SOCK_X+(bxk-SOCK_X)*k,SOCK_Y+(byk-SOCK_Y)*k)
    elif 5.6<=t<5.8: draw_rows(im,SOCK,SCOL,bxk,byk)
    if 4.0<=t<5.2: heart(im,bx-7,by-3-(t-4.0)*3,max(0,1-max(0,t-4.6)/0.6))
    return im.crop(CROP).resize((44*6,44*6),Image.NEAREST)
fps=12; T=7.0
save_gif([frame(n/fps) for n in range(int(T*fps))],'preview/santa_sock.gif')
