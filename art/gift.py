# 乌鸦送礼物，叼起亮片，小石子或小花，送到鼠标脚下，抬头等着，被点就开心，没人理就叼回去
exec(open('jealous.py').read().split('def frame')[0])

SEQUIN=['.a.','aWa','.a.']
PEBBLE=['..kk.','.kghk','kggdk','.kkk.']
FLOWER=['.ppp.','ppypp','.ppp.','..s..','.ss..']
ITEM_COL={'k':(52,48,56),'g':(184,178,172),'h':(232,228,222),'d':(140,134,130),'p':(244,150,170),'y':(255,214,96),'s':(96,160,88),'a':(246,196,92),'W':(255,255,255),'k':(52,48,56),'g':(196,190,184),'h':(232,228,222)}
def item(im,kind,x,y,blink=False):
    rows={'sequin':SEQUIN,'pebble':PEBBLE,'flower':FLOWER}[kind]
    p=im.load(); x0=round(x)-len(rows[0])//2; y0=round(y)-len(rows)
    for r,row in enumerate(rows):
        for c,ch in enumerate(row):
            if ch=='.': continue
            X,Y=x0+c,y0+r
            if 0<=X<W and 0<=Y<H:
                col=ITEM_COL[ch]
                if kind=='sequin' and blink and ch=='a': col=(255,232,170)
                p[X,Y]=col


# 小特效，等待的三个点，叹气的一小团白气
def dots(im,x,y,n):
    p=im.load()
    for i in range(n):
        X,Y=round(x)+i*3,round(y)
        if 0<=X<W and 0<=Y<H: p[X,Y]=(240,240,244)
def sigh(im,x,y,k):
    p=im.load()
    rows=['.oo.','oooo','.oo.'] if k<0.6 else ['.o.','ooo','.o.']
    for r,row in enumerate(rows):
        for c,ch in enumerate(row):
            X,Y=round(x-k*4)+c,round(y-k*3)+r
            if ch=='o' and 0<=X<W and 0<=Y<H: q=p[X,Y]; a=max(0,1-k); p[X,Y]=tuple(int(q[i]*(1-a)+238*a) for i in range(3))
def beak(cx,fy,face_right=True):
    return (cx+8 if face_right else cx-8, fy-9)

def save_gif(frames,path):
    # 调色板先保住两只身上和小物件的颜色，剩下的位置按出现次数给背景，所有帧共用，不抖动
    cols={}
    for f in frames:
        for n,c in f.getcolors(1<<20): cols[c]=cols.get(c,0)+n
    must=set()
    for pal in (G['cc'],G['fc'],{'E':'#F07A8E','L':'#8CCBE6'},):
        for v in pal.values(): must.add(hx(v))
    must|={(240,122,142),(222,70,60),(250,250,250),(20,20,28),(240,240,244)}
    must={c for c in must if c in cols}
    rest=[c for c in sorted(cols,key=lambda c:-cols[c]) if c not in must]
    keep=list(must)+rest[:256-len(must)]
    pal_img=Image.new('P',(1,1)); flat=[v for c in keep for v in c]; flat+=[0]*(768-len(flat)); pal_img.putpalette(flat)
    q=[f.quantize(palette=pal_img,dither=Image.Dither.NONE) for f in frames]
    q[0].save(path,save_all=True,append_images=q[1:],duration=83,loop=0,optimize=False,disposal=1)

CUR=(100,FL-16)
def anim(ending,kind):
    fps=12; T=7.0 if ending=='thanks' else 8.0; out=[]
    for n in range(int(T*fps)):
        t=n/fps; im=BG.copy(); blink=int(t*4)%3==0
        cur=CUR
        if t<0.7:                       # 走到东西旁边
            k=t/0.7; cx=28+12*k; lean,bob=crow_walk_pose(t)
            item(im,kind,46,FL,blink); put(im,CR,cx,FL-bob,True,True,lean=lean,shadow=FL)
        elif t<1.1:                     # 低头叼起来
            k=(t-0.7)/0.4; dip=math.sin(k*math.pi)
            if k<0.5: item(im,kind,46,FL,blink)
            put(im,CR,40,FL,True,True,lean=-14*dip,shadow=FL)
            if k>=0.5: bx,by=beak(40,FL); item(im,kind,bx,by+2)
        elif t<2.7:                     # 叼着走到鼠标下面
            k=(t-1.1)/1.6; cx=40+46*k; lean,bob=crow_walk_pose(t)
            put(im,CR,cx,FL-bob,True,True,lean=lean,shadow=FL)
            bx,by=beak(cx,FL-bob); item(im,kind,bx,by+2)
        elif t<3.1:                     # 放下
            k=(t-2.7)/0.4; dip=math.sin(k*math.pi)
            put(im,CR,86,FL,True,True,lean=-14*dip,shadow=FL)
            if k<0.5: bx,by=beak(86,FL); item(im,kind,bx,by+2)
            else: item(im,kind,94,FL,blink)
        elif t<4.4:                     # 抬头看着鼠标等
            item(im,kind,94,FL,blink)
            hop=2 if 3.6<t<3.8 else 0
            put(im,CR,86,FL-hop,True,True,lean=5,shadow=FL)
            dots(im,86,FL-20,min(3,int((t-3.1)/0.35)))
        elif ending=='thanks':
            item(im,kind,94,FL,blink)
            if t<4.9:                   # 鼠标挪过来点它
                k=(t-4.4)/0.5; cur=(round(100-12*k),round(FL-16+2*k))
                put(im,CR,86,FL,True,True,lean=5,shadow=FL)
            else:                       # 被点到，蹦一下冒爱心
                cur=(88,FL-14)
                h,_=hopy(t-4.9,0.45,4) if t<5.8 else (0,0)
                put(im,CR,86,FL-h,True,True,sq=0.05 if h==0 else 0,shadow=FL)
                heart(im,84,FL-22-(t-4.9)*4,max(0,1-max(0,t-5.6)/1.2))
        else:
            if t<5.6:                   # 等不到，慢慢低下头
                k=min(1,(t-4.4)/0.8)
                item(im,kind,94,FL,blink)
                put(im,CR,86,FL,True,True,lean=5-9*k,sq=0.04*k,shadow=FL)
                if t<4.9: dots(im,86,FL-20,3)
                if 4.9<=t<5.6: sigh(im,94,FL-10,(t-4.9)/0.7)
            elif t<6.0:                 # 叼回来
                k=(t-5.6)/0.4; dip=math.sin(k*math.pi)
                if k<0.5: item(im,kind,94,FL,blink)
                put(im,CR,86,FL,True,True,lean=-14*dip,shadow=FL)
                if k>=0.5: bx,by=beak(86,FL); item(im,kind,bx,by+2)
            else:                       # 转身叼着走开
                k=(t-6.0)/2.0; cx=86-50*k; lean,bob=crow_walk_pose(t)
                put(im,CR,cx,FL-bob,False,True,lean=lean,shadow=FL)
                bx,by=beak(cx,FL-bob,False); item(im,kind,bx,by+2)
        cursor(im,*cur)
        out.append(im.crop((20,46,112,82)).resize((92*6,36*6),Image.NEAREST))
    save_gif(out,f'preview/gift_{kind}_{ending}.gif')

anim('thanks','sequin')
anim('ignored','pebble')
anim('thanks','flower')
