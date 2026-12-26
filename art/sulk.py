# 乌鸦生闷气和好的关键帧，背对小鱼坐着，小鱼拱它就挪开，拱两次都挪，小鱼哭了，哭完蔫在地上，它自己挪回去挨着她
exec(open('gift.py').read().split("CUR=")[0])

FC2=dict(G['fc'],E='#F07A8E')
FI_push=spr(edit(G['fish'],[(4,3,'O'),(5,3,'O'),(4,4,'O'),(5,4,'O'),(4,3,'K'),(5,4,'K'),(4,5,'K'),(6,6,'E'),(7,6,'E')]),FC2)
FI_cry=spr(edit(G['fish'],[(4,3,'O'),(5,3,'K'),(4,4,'K'),(5,4,'O'),(5,5,'K'),(6,5,'L'),(6,6,'L'),(6,7,'l')]),dict(FC2,L='#8CCBE6',l='#C8ECF8'))
FI_wilt=spr(edit(G['fish'],[(4,3,'O'),(5,3,'O'),(4,4,'K'),(5,4,'K'),(6,5,'L')]),dict(FC2,L='#8CCBE6'))
FI_sad=spr(edit(G['fish'],[(4,3,'O'),(5,3,'K'),(4,4,'O'),(5,4,'K')]),FC2)
FI_delight=spr(edit(G['fish'],[(4,3,'O'),(5,3,'O'),(4,4,'K'),(5,4,'K'),(2,5,'P')]),FC2)

def frame(k):
    im=BG.copy()
    if k==0:    # 背对着坐，闭眼，小鱼从右边过来
        put(im,CR_shut,56,FL,False,True,sq=0.05,shadow=FL)
        put(im,FI,76,FL+1,False,False,shadow=FL+1)
    elif k==1:  # 小鱼拱它，它往左挪一步，还是不理
        put(im,CR_shut,51,FL,False,True,sq=0.05,shadow=FL)
        put(im,FI_push,66,FL+1,False,False,shadow=FL+1)
    elif k==2:  # 再拱，再挪
        put(im,CR_shut,46,FL,False,True,sq=0.05,shadow=FL)
        put(im,FI_push,61,FL+1,False,False,shadow=FL+1)
        dots(im,42,FL-19,3)
    elif k==3:  # 小鱼哭了
        put(im,CR_shut,46,FL,False,True,sq=0.05,shadow=FL)
        put(im,FI_cry,63,FL+1,False,False,shadow=FL+1)
    elif k==4:  # 哭完蔫在地上，乌鸦睁眼回头看
        put(im,CR,46,FL,True,True,shadow=FL)
        put(im,FI_wilt,63,FL+2,False,False,shadow=FL+1)
    else:       # 它自己挪回去挨着她，小鱼眯眼笑
        put(im,CR,52,FL,True,True,lean=-4,shadow=FL)
        put(im,FI_delight,67,FL+1,False,False,shadow=FL+1)
        heart(im,58,FL-20)
    return im

S=6
keys=[frame(k) for k in range(6)]
crops=[f.crop((20,46,112,82)).resize((92*S,36*S),Image.NEAREST) for f in keys]
out=Image.new('RGB',(crops[0].width,crops[0].height*6+20),(0,0,0))
for i,c in enumerate(crops): out.paste(c,(0,i*(c.height+4)))
out.save('preview/sulk_keys.png')

# 动图，手法跟前面几个一样，乌鸦挪步用原来的摇摆走，小鱼用原来的蹦跳曲线，小鱼停着时只挪一像素，不缩放，免得眼睛变形
def lerp(a,b,k): k=max(0,min(1,k)); return a+(b-a)*k
def anim():
    fps=12; T=8.2; out=[]
    for n in range(int(T*fps)):
        t=n/fps; im=BG.copy()
        # 乌鸦
        if t<3.9:
            if 1.1<=t<1.4: cx=lerp(56,51,(t-1.1)/0.3); lean,bob=crow_walk_pose(t)
            elif 2.2<=t<2.5: cx=lerp(51,46,(t-2.2)/0.3); lean,bob=crow_walk_pose(t)
            else: cx=56 if t<1.1 else (51 if t<2.2 else 46); lean,bob=0,0
            put(im,CR_shut,cx,FL-bob,False,True,lean=lean,sq=0.05,shadow=FL)
            if 2.6<t<3.3: dots(im,cx-4,FL-19,min(3,int((t-2.6)/0.22)))
        elif t<4.8:
            put(im,CR,46,FL,True,True,shadow=FL)
        elif t<5.3:
            cx=lerp(46,50,(t-4.8)/0.5); lean,bob=crow_walk_pose(t)
            put(im,CR,cx,FL-bob,True,True,lean=lean,shadow=FL)
        else:
            nz=math.sin((t-5.3)*8)*1.2 if t<6.6 else 0
            put(im,CR,50+nz,FL,True,True,lean=-4+nz*3,shadow=FL)
        # 小鱼
        if t<0.9:
            fx=lerp(80,71,t/0.9); y,_=hopy(t,0.3,5); put(im,FI,fx,FL+1-y,False,False,shadow=FL+1)
        elif t<1.2:
            put(im,FI_push,71+(1 if int(t*8)%2 else 0),FL+1,False,False,shadow=FL+1)
        elif t<1.9:
            fx=lerp(71,66,(t-1.2)/0.6) if t<1.8 else 66; y,_=hopy(t-1.2,0.3,4) if t<1.8 else (0,0)
            put(im,FI,fx,FL+1-y,False,False,shadow=FL+1)
        elif t<2.3:
            put(im,FI_push,66+(1 if int(t*8)%2 else 0),FL+1,False,False,shadow=FL+1)
        elif t<2.7:
            put(im,FI,66,FL+1,False,False,shadow=FL+1)
        elif t<3.9:
            sob=1 if int(t*6)%2==0 else 0
            put(im,FI_cry,66,FL+1-sob,False,False,shadow=FL+1)
        elif t<5.3:
            put(im,FI_wilt,66,FL+2,False,False,shadow=FL+1)
        else:
            bob=1 if (t<6.6 and int(t*4)%2==0) else 0
            put(im,FI_delight,66,FL+1-bob,False,False,shadow=FL+1)
            heart(im,57,FL-20-(t-5.3)*4,max(0,1-max(0,t-6.4)/1.2))
        out.append(im.crop((20,46,112,82)).resize((92*6,36*6),Image.NEAREST))
    save_gif(out,'preview/sulk.gif')

anim()
