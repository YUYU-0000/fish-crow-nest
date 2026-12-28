# 乌鸦喂鱼的关键帧，小鱼饿了浮在水面，乌鸦跳上桌叼鱼食罐，跳到缸沿上倒鱼食，小鱼吃饱冒爱心
exec(open('gift.py').read().split("CUR=")[0])
exec(open('props.py').read().split('def write_js')[0])

def prop(name):
    rows,cols=PROPS[name]; return spr(rows,cols)
JAR=prop('fishfood')

def bubble(im,x,y):
    p=im.load()
    for dx,dy in [(0,0),(1,-2),(1,-1)]:
        X,Y=round(x)+dx,round(y)+dy
        if 0<=X<W and 0<=Y<H: p[X,Y]=(220,240,250)

def crumbs(im,x,y,k):
    p=im.load()
    for i,(dx,dy) in enumerate([(0,0),(2,3),(-1,5),(1,8)]):
        X,Y=round(x)+dx,round(y)+dy+round(k*3)
        if 0<=X<W and 0<=Y<H: p[X,Y]=(232,160,74) if i%2 else (205,140,60)


# 小鱼表情，饿的时候眼睛挤成括号，挂一颗小眼泪撒娇讨吃的，吃饱眯起眼，吃饱眯起眼，脸更红
FI_hungry=spr(edit(G['fish'],[(4,3,'O'),(5,3,'K'),(4,4,'K'),(5,4,'O'),(5,5,'K'),(6,5,'L')]),dict(G['fc'],L='#8CCBE6'))
FI_full=spr(edit(G['fish'],[(4,3,'O'),(5,3,'O'),(4,4,'K'),(5,4,'K'),(3,4,'O'),(6,4,'O'),(5,5,'E')]),dict(G['fc'],E='#F07A8E'))

RIM=(28,30)
def frame(k):
    im=BG.copy()
    if k==0:    # 小鱼饿了，浮到水面仰着头，乌鸦在地上回头看
        put(im,FI_hungry,25,45,False,False)
        tint(im,(10,26,40,52))
        bubble(im,20,32)
        put(im,CR,62,FL,False,True,lean=4,shadow=FL)
        dots(im,58,FL-20,3)
    elif k==1:  # 跳上桌子，低头去叼鱼食罐
        put(im,FI_hungry,25,45,False,False); tint(im,(10,26,40,52))
        im.paste(JAR,(66,43-JAR.height),JAR)
        put(im,CR_peck,58,43,True,True,lean=-10)
    elif k==2:  # 叼着罐子往鱼缸那边跳
        put(im,FI_hungry,25,45,False,False); tint(im,(10,26,40,52))
        put(im,CR,46,34,False,True,sq=-0.06)
        im.paste(JAR,(46-10,34-9),JAR)
    elif k==3:  # 站上缸沿，歪着罐子往下倒鱼食
        put(im,FI,22,45,False,False); tint(im,(10,26,40,52))
        put(im,CR,RIM[0],RIM[1],False,True,lean=10)
        j=rot(JAR,-35); im.paste(j,(RIM[0]-14,RIM[1]-12),j)
        crumbs(im,RIM[0]-12,RIM[1]-2,0)
    else:       # 小鱼吃饱冒爱心，乌鸦低头看着，罐子放在缸边
        put(im,FI_full,25,47,False,False,sq=0.08); tint(im,(10,26,40,52))
        heart(im,22,28)
        put(im,CR,RIM[0],RIM[1],False,True,lean=-6)
        im.paste(JAR,(40,42-JAR.height),JAR)
    return im

S=6
keys=[frame(k) for k in range(5)]
crops=[f.crop((4,16,90,82)).resize((86*S,66*S),Image.NEAREST) for f in keys]
out=Image.new('RGB',(crops[0].width,crops[0].height*5+16),(0,0,0))
for i,c in enumerate(crops): out.paste(c,(0,i*(c.height+4)))
out.save('preview/feedfish_keys.png')

# 动图
def arc(p0,p1,k,h):
    x=p0[0]+(p1[0]-p0[0])*k; y=p0[1]+(p1[1]-p0[1])*k-math.sin(k*math.pi)*h
    return x,y
def anim():
    fps=12; T=7.2; out=[]
    for n in range(int(T*fps)):
        t=n/fps; im=BG.copy()
        # 小鱼
        if t<3.6:
            fy=45+round(math.sin(t*3)*0.6); put(im,FI_hungry,25,fy,False,False)
        elif t<5.2:
            fy=45+round(abs(math.sin(t*6))); put(im,FI,22,fy,False,False,sq=0.05*abs(math.sin(t*6)))
        else:
            h,_=hopy(t-5.2,0.5,2) if t<6.2 else (0,0)
            put(im,FI_full,25,47-h,False,False,sq=0.08 if h==0 else 0)
        tint(im,(10,26,40,52))
        if t<3.6 and int(t*3)%2==0: bubble(im,20,32-round((t*3)%1*2))
        # 乌鸦和罐子
        jar_desk=t<2.5
        if jar_desk: im.paste(JAR,(66,43-JAR.height),JAR)
        if t<0.6:
            put(im,CR,62,FL,True,True,shadow=FL)
        elif t<1.4:
            put(im,CR,62,FL,False,True,lean=4,shadow=FL)
            dots(im,58,FL-20,min(3,int((t-0.6)/0.25)))
        elif t<2.1:
            k=(t-1.4)/0.7; x,y=arc((62,FL),(58,43),k,8)
            put(im,CR,x,y,True,True,sq=-0.06)
        elif t<2.5:
            k=(t-2.1)/0.4; d=math.sin(k*math.pi)
            put(im,CR_peck,58+2*d,43,True,True,lean=-10*d)
        elif t<3.4:
            k=(t-2.5)/0.9; x,y=arc((58,43),RIM,k,10)
            put(im,CR,x,y,False,True,sq=-0.06)
            im.paste(JAR,(round(x)-10,round(y)-9),JAR)
        elif t<5.0:
            put(im,CR,RIM[0],RIM[1],False,True,lean=10)
            wob=round(math.sin(t*10)*6)
            j=rot(JAR,-35+wob); im.paste(j,(RIM[0]-14,RIM[1]-12),j)
            crumbs(im,RIM[0]-12,RIM[1]-2,(t*3)%1)
        elif t<5.3:
            put(im,CR,RIM[0],RIM[1],False,True)
            im.paste(JAR,(40,42-JAR.height),JAR)
        else:
            put(im,CR,RIM[0],RIM[1],False,True,lean=-6)
            im.paste(JAR,(40,42-JAR.height),JAR)
            heart(im,22,28-(t-5.3)*4,max(0,1-max(0,t-6.0)/1.0))
        out.append(im.crop((4,16,90,82)).resize((86*6,66*6),Image.NEAREST))
    save_gif(out,'preview/feedfish.gif')

anim()

# 表情对照
cmp=Image.new('RGB',(3*16*12+40,13*12+20),(42,26,16))
for i,f in enumerate((FI,FI_hungry,FI_full)):
    cmp.paste(f.resize((f.width*12,f.height*12),Image.NEAREST),(10+i*(16*12+10),10),f.resize((f.width*12,f.height*12),Image.NEAREST))
cmp.save('preview/fish_faces.png')
