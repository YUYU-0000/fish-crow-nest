import os,math,random,shutil,tempfile
from PIL import Image
def room(time,lamp='on'):
    os.environ.update(TIME=time,LAMP=lamp,CURT='open',OUT=os.path.join(tempfile.gettempdir(),'_r.png'))
    src=open('room.py').read().replace("draw(crowrows,cc,34,66,flip=True)","").replace("draw(fish,fc,bx-8,by-4,flip=True)","")
    g={}; exec(src,g); return g['img'].copy(), g
BG,G=room('dusk'); hx=G['hx']; W,H=120,90
def spr(rows,cols):
    w=len(rows[0]);h=len(rows); im=Image.new('RGBA',(w,h),(0,0,0,0));p=im.load()
    for r,row in enumerate(rows):
        for c,ch in enumerate(row):
            if ch in cols: p[c,r]=hx(cols[ch])+(255,)
    return im
def edit(rows,pts):
    g=[list(r) for r in rows]
    for (x,y,ch) in pts: g[y][x]=ch
    return [''.join(r) for r in g]
CB=G['crow']+['......N..N......']
CR=spr(CB,G['cc']); CR_shut=spr(edit(CB,[(10,3,'B'),(11,3,'B'),(10,4,'K'),(11,4,'K')]),G['cc'])
CR_peck=spr(edit([r+'..' for r in CB],[(15,4,'N'),(16,4,'o'),(15,5,'o')]),G['cc'])
FI=spr(G['fish'],G['fc']); FI_shut=spr(edit(G['fish'],[(4,3,'O'),(5,3,'O'),(4,4,'K'),(5,4,'K')]),G['fc'])
# crow native faces right; fish native faces left
def rot(im,ang):
    up=im.resize((im.width*8,im.height*8),Image.NEAREST).rotate(ang,resample=Image.NEAREST,center=(im.width*4,im.height*8-8))
    return up.resize(im.size,Image.NEAREST)
def put(im,s,x,y,face_right,native_right,sq=0,lean=0,shadow=None):
    if lean: s=rot(s,lean)
    if face_right!=native_right: s=s.transpose(Image.FLIP_LEFT_RIGHT)
    w=max(1,round(s.width*(1+sq*0.8))); h=max(1,round(s.height*(1-sq)))
    s=s.resize((w,h),Image.NEAREST)
    if shadow is not None:
        p=im.load()
        for xx in range(round(x)-5,round(x)+5): c=p[xx,shadow]; p[xx,shadow]=tuple(int(v*0.72) for v in c)
    im.paste(s,(round(x-w/2),round(y-h)),s)
def heart(im,x,y,a=1):
    p=im.load()
    for (dx,dy) in [(0,0),(2,0),(0,1),(1,1),(2,1),(1,2)]:
        X,Y=round(x)+dx,round(y)+dy
        if 0<=X<W and 0<=Y<H: q=p[X,Y]; p[X,Y]=tuple(int(q[i]*(1-a)+(240,122,142)[i]*a) for i in range(3))
def hopy(t,period,h): k=(t%period)/period; return math.sin(k*math.pi)*h, k
bx,by,r=25,39,11
WATER=hx('#6FB2CC')
def tint(im,box):
    p=im.load(); x0,y0,x1,y1=box
    for y in range(max(0,y0),min(H,y1)):
        for x in range(max(0,x0),min(W,x1)):
            if (x-bx)**2+(y-by)**2<=(r-1)**2 and y>by-6: c=p[x,y]; p[x,y]=tuple(int(c[i]*0.72+WATER[i]*0.28) for i in range(3))
FL=78  # floor y for feet
def crow_walk_pose(t): ph=t*2*math.pi*1.6; return math.sin(ph)*7, (1 if math.sin(ph*2)>0 else 0)
def scene(n,t,im):
    if n==0:   # 蹭蹭。
        k=min(1,t/1.2); cxp=44+10*k; fxp=78-10*k
        lean,bob=crow_walk_pose(t) if k<1 else (0,0)
        fy,_=hopy(t,0.35,5) if k<1 else (0,0)
        nz=math.sin((t-1.2)*8)*1.5 if k>=1 else 0
        put(im,CR,cxp+nz,FL-bob,True,True,lean=lean if k<1 else nz*3,shadow=FL)
        put(im,FI,fxp-nz,FL+1-fy,False,False,sq=(0.06*math.sin(t*8) if k>=1 else 0),shadow=FL+1)
        if t>1.5: heart(im,60,FL-22-(t-1.5)*4,max(0,1-(t-1.5)/1.5))
    elif n==1: # 跟屁虫。
        cxp=24+t*22; lean,bob=crow_walk_pose(t)
        put(im,CR,cxp,FL-bob,True,True,lean=lean,shadow=FL)
        fxp=cxp-17; fy,_=hopy(t,0.4,5)
        put(im,FI,fxp,FL+1-fy,True,False,shadow=FL+1)
    elif n==2: # 贴贴。
        k=min(1,t/1.0); cxp=40+14*k; fxp=82-14*k
        sit=min(1,max(0,(t-1.1)/0.3))
        lean,bob=crow_walk_pose(t) if k<1 else (0,0)
        cs=CR_shut if t>1.6 else CR; fs=FI_shut if t>1.6 else FI
        put(im,cs,cxp+1*sit,FL-bob,True,True,lean=lean if k<1 else 0,sq=0.1*sit+0.03*math.sin(t*2.2)*sit,shadow=FL)
        put(im,fs,fxp-1*sit,FL+1,False,False,sq=0.1*sit+0.03*math.sin(t*2.2)*sit,shadow=FL+1)
        if t>1.8: heart(im,60,FL-20-(t-1.8)*4,max(0,1-(t-1.8)/1.2))
    elif n==3: # 逗弄。
        peck=1.0<t<1.25
        put(im,CR_peck if peck else CR,52+(2 if peck else 0),FL,True,True,shadow=FL)
        if t<1.2: fx=70; fy=0; sq=0
        elif t<1.7: k=(t-1.2)/0.5; fx=70+8*k; fy=math.sin(k*math.pi)*8; sq=-0.15*(1-k)
        elif t<2.3: k=(t-1.7)/0.6; fx=78-8*k; fy=math.sin(k*math.pi)*6; sq=0.12*math.sin(k*math.pi*2)
        else: fx=70; fy=0; sq=0.15*math.exp(-(t-2.3)*5)*math.cos((t-2.3)*15)
        put(im,FI,fx,FL+1-fy,False,False,sq=sq,shadow=FL+1)
    elif n==4: # 围着地毯追着玩。
        a=t*2.2
        fx=62+math.cos(a)*24; fyy=81+math.sin(a)*4
        cx_=62+math.cos(a-0.75)*24; cyy=81+math.sin(a-0.75)*4
        fr=-math.sin(a)>0; cr=-math.sin(a-0.75)>0
        hy,_=hopy(t,0.3,5); lean,bob=crow_walk_pose(t*1.6)
        ents=[(fyy,lambda: put(im,FI,fx,fyy-hy,fr,False,shadow=round(fyy))),(cyy,lambda: put(im,CR,cx_,cyy-bob,cr,True,lean=lean,shadow=round(cyy)))]
        for _,f in sorted(ents,key=lambda e:e[0]): f()
    elif n==5: # 打招呼。
        h=0;sq=0
        if 0.8<t<1.3: k=(t-0.8)/0.5; h=math.sin(k*math.pi)*9; sq=-0.15*math.sin(k*math.pi)
        elif t>=1.3: sq=0.3*math.exp(-(t-1.3)*5)*math.cos((t-1.3)*15)
        if 1.9<t<2.4: k=(t-1.9)/0.5; h=math.sin(k*math.pi)*9; sq=-0.15*math.sin(k*math.pi)
        elif t>=2.4: sq=0.3*math.exp(-(t-2.4)*5)*math.cos((t-2.4)*15)
        put(im,CR,52,FL-h,True,True,sq=sq,shadow=FL)
        put(im,FI,70,FL+1-h,False,False,sq=sq,shadow=FL+1)
    elif n==6: # 缸沿看鱼。
        fx=bx+math.sin(t*1.6)*2.5; fy=by+6+math.sin(t*3.1)*1.2
        put(im,FI,fx,fy,math.cos(t*1.6)<0,False); tint(im,(round(fx)-9,round(fy)-12,round(fx)+9,round(fy)+1))
        tilt=6*math.sin(t*1.3) if t>0.6 else 0
        put(im,CR,bx+5,by-r+2,False,True,lean=-8+tilt*0)
        if 1.2<t<1.5 or 2.2<t<2.5: put(im,CR,bx+5,by-r+2,False,True,lean=-14)
    elif n==7: # 下雨看窗。
        fx=bx+math.sin(t*1.2)*2; put(im,FI,fx,by+6,True,False); tint(im,(round(fx)-9,by-6,round(fx)+9,by+7))
        put(im,CR,40,44,False,True)
def rain(im,t):
    p=im.load(); random.seed(int(t*32)%7)
    for k in range(40):
        x=10+(k*7+int(t*60))%30; y=10+(k*13+int(t*240))%30
        for d in range(3):
            X,Y=x-d//2,y+d
            if 10<=X<40 and 10<=Y<40 and (X-bx)**2+(Y-by)**2>r*r and not (24<=X<26 or 24<=Y<26):
                q=p[X,Y]; p[X,Y]=tuple(min(255,int(q[i]*0.6+(190,210,240)[i]*0.4)) for i in range(3))
RBG,_=room('dawn')
frames=[]
for n in range(8):
    for T in range(96):
        t=T/32
        im=(RBG if n==7 else BG).copy()
        if n==7: rain(im,t)
        scene(n,t,im)
        frames.append(im.resize((W*6,H*6),Image.NEAREST))
shutil.rmtree('fr7',ignore_errors=True);os.makedirs('fr7')
for k,f in enumerate(frames): f.save(f'fr7/{k:03d}.png')
