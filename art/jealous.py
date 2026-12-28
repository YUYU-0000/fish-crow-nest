# 乌鸦吃醋的关键帧，鼠标戳小鱼，乌鸦发现后走过来挡住，炸毛朝鼠标凑过去，再回头看小鱼
exec(open('meet.py').read().split('def scene')[0])

FI_hurt=FI_shut

# 炸毛，头不动，脖子以下的身子往外多长一圈羽毛，描边保持一像素
def puff_rows(rows):
    body=rows[:-1]; feet=rows[-1]; HEAD=5
    w=len(body[0])+2; h=len(body)+1
    g=[['.']*w for _ in range(h)]
    for y,r in enumerate(body):
        for x,ch in enumerate(r):
            if ch=='.': continue
            if y<HEAD: g[y][x+1]=ch
            else: g[y][x+1]='B' if ch=='o' else ch
    for y in range(HEAD - 1, h):
        for x in range(w):
            if g[y][x]!='.': continue
            if any(0<=y+dy<h and 0<=x+dx<w and g[y+dy][x+dx] not in '.o' and y+dy>=HEAD for dy,dx in ((1,0),(-1,0),(0,1),(0,-1))):
                g[y][x]='o'
    return [''.join(r) for r in g]+['.'+feet+'.']
CR_puff=spr(puff_rows(CB),G['cc'])

# 头顶小记号，感叹号是发现，红色青筋是不高兴
def mark(im,x,y,kind):
    p=im.load()
    pts=[];col=None
    if kind=='!':
        pts=[(0,0),(0,1),(0,2),(0,4)]; col=(250,250,250)
    elif kind=='~':
        pts=[(1,0),(3,0),(0,1),(1,1),(3,1),(4,1),(0,3),(1,3),(3,3),(4,3),(1,4),(3,4)]; col=(222,70,60)
    if kind=='smoke':
        # 两小团白烟，一大一小错开往上
        puffs=[(0,5,['.ooo.','ooooo','ooooo','.sss.']),(5,0,['.oo.','oooo','.ss.'])]
        for ox,oy,rows in puffs:
            for r,row in enumerate(rows):
                for c,ch in enumerate(row):
                    X,Y=round(x)+ox+c,round(y)+oy+r
                    if ch in 'os' and 0<=X<W and 0<=Y<H: p[X,Y]=(236,236,240) if ch=='o' else (190,190,200)
        return
    if kind=='cloud':
        # 一朵浅灰蓝小乌云，深色描边跟背景分开，底下滴两滴
        rows=['...ooo.....','..ooooo.oo.','.oooooooooo','ooooooooooo','.ooooooooo.','...p...p...','.......p...']
        body=set((c,r) for r,row in enumerate(rows) for c,ch in enumerate(row) if ch=='o')
        for (c,r) in body:
            for dc,dr in ((1,0),(-1,0),(0,1),(0,-1)):
                if (c+dc,r+dr) not in body:
                    X,Y=round(x)+c+dc,round(y)+r+dr
                    if 0<=X<W and 0<=Y<H and rows[r+dr][c+dc]!='p' if 0<=r+dr<len(rows) and 0<=c+dc<len(rows[0]) else 0<=X<W and 0<=Y<H: p[X,Y]=(44,48,66)
        for r,row in enumerate(rows):
            for c,ch in enumerate(row):
                X,Y=round(x)+c,round(y)+r
                if not (0<=X<W and 0<=Y<H): continue
                if ch=='o': p[X,Y]=(176,184,206) if r<2 else (150,158,182)
                elif ch=='p': p[X,Y]=(140,200,235)
        return
    for dx,dy in pts:
        X,Y=round(x)+dx,round(y)+dy
        if 0<=X<W and 0<=Y<H: p[X,Y]=col

# 鼠标箭头，尖朝左上，画在屋里当作玩家的手
ARROW=['K.......',
       'KK......',
       'KWK.....',
       'KWWK....',
       'KWWWK...',
       'KWWWWK..',
       'KWWKKK..',
       'KKK.KK..',
       '....KK..']
def cursor(im,x,y):
    p=im.load()
    for r,row in enumerate(ARROW):
        for c,ch in enumerate(row):
            if ch=='.': continue
            X,Y=round(x)+c,round(y)+r
            if 0<=X<W and 0<=Y<H: p[X,Y]=(20,20,28) if ch=='K' else (250,250,250)

def frame(k,anger='~'):
    im=BG.copy()
    if k==0:    # 鼠标戳小鱼，乌鸦在远处
        put(im,CR,34,FL,True,True,shadow=FL)
        mark(im,34,FL-19,'!')
        put(im,FI_hurt,68,FL+1,False,False,sq=0.08,shadow=FL+1)
        cursor(im,71,FL-10)
    elif k==1:  # 乌鸦走过来
        put(im,CR,54,FL-1,True,True,lean=-7,shadow=FL)
        put(im,FI_hurt,68,FL+1,False,False,sq=0.08,shadow=FL+1)
        cursor(im,71,FL-10)
    elif k==2:  # 挡到小鱼前面，身子挺起来
        put(im,FI,64,FL+1,False,False,shadow=FL+1)
        put(im,CR_puff,80,FL,True,True,shadow=FL)
        cursor(im,94,FL-14)
    elif k==3:  # 歪头瞪鼠标
        put(im,FI,64,FL+1,False,False,shadow=FL+1)
        put(im,CR_puff,81,FL,True,True,lean=-10,shadow=FL)
        mark(im,84 if anger=='~' else 80,FL-22 if anger=='~' else FL-26,anger)
        cursor(im,99,FL-15)
    else:       # 鼠标走了，回头看小鱼
        put(im,FI,64,FL+1,False,False,shadow=FL+1)
        put(im,CR,79,FL,False,True,shadow=FL)
        heart(im,70,FL-20)
    return im

S=6
keys=[frame(k) for k in range(5)]
out=Image.new('RGB',(W*S*5+40,H*S+20),(42,26,16))
for i,f in enumerate(keys):
    out.paste(f.resize((W*S,H*S),Image.NEAREST),(10+i*(W*S+5),10))
os.makedirs('preview',exist_ok=True)
out.save('preview/jealous_keys.png')

# 三种不高兴记号放在一起比较
cmp=[frame(3,a) for a in ('~','smoke','cloud')]
out=Image.new('RGB',(W*S*3+30,H*S+20),(42,26,16))
for i,f in enumerate(cmp):
    out.paste(f.resize((W*S,H*S),Image.NEAREST),(10+i*(W*S+5),10))
out.save('preview/jealous_marks.png')

# 动图，戳小鱼，发现，走过去，炸毛挡住，凑近鼠标冒记号，消气回头，冒爱心
def mark_anim(im,kind,t,cx):
    if kind=='~':
        if int(t*6)%2==0: mark(im,cx+3,FL-22,'~')
    elif kind=='smoke':
        p=im.load()
        for i in range(2):
            k=((t*1.4)+i*0.5)%1
            sz=['.oo.','oooo','.ss.'] if i else ['.ooo.','ooooo','ooooo','.sss.']
            ox=cx-2+i*5+round(math.sin(k*6)*1); oy=FL-20-round(k*10)
            if k>0.85: continue
            for r,row in enumerate(sz):
                for c,ch in enumerate(row):
                    X,Y=ox+c,oy+r
                    if ch in 'os' and 0<=X<W and 0<=Y<H: p[X,Y]=(236,236,240) if ch=='o' else (190,190,200)
    else:
        dx=round(math.sin(t*2)*1)
        im2=Image.new('RGB',(W,H)); 
        mark(im,cx-2+dx,FL-27,'cloud')

def anim(kind):
    fps=12; T=5.6; out=[]
    for n in range(int(T*fps)):
        t=n/fps; im=BG.copy()
        poke=0<t<2.0
        fish_hurt=poke and (math.sin(t*9)>0)
        cur=None
        if t<2.2:
            cur=(71+round(max(0,math.sin(t*9))*2),FL-10)
        elif t<3.6:
            k=(t-2.2)/1.4; cur=(94+round(k*10),FL-14-round(k*2))
        # 乌鸦
        if t<1.0:
            put(im,CR,34,FL,True,True,shadow=FL)
            if t>0.5: mark(im,34,FL-19,'!')
        elif t<2.2:
            k=(t-1.0)/1.2; cx=34+46*k; lean,bob=crow_walk_pose(t)
            put(im,FI_hurt if fish_hurt else FI,68 if t<1.8 else 68-4*min(1,(t-1.8)/0.4),FL+1,False,False,sq=0.08 if fish_hurt else 0,shadow=FL+1)
            put(im,CR,cx,FL-bob,True,True,lean=lean,shadow=FL)
        else:
            put(im,FI,64,FL+1,False,False,shadow=FL+1)
        if t<1.0:
            put(im,FI_hurt if fish_hurt else FI,68,FL+1,False,False,sq=0.08 if fish_hurt else 0,shadow=FL+1)
        if 2.2<=t<2.5:
            sq=-0.3*math.exp(-8*(t-2.2))*math.cos(20*(t-2.2))
            put(im,CR_puff,80,FL,True,True,sq=sq,shadow=FL)
        elif 2.5<=t<3.8:
            k=min(1,(t-2.5)/0.3); put(im,CR_puff,80+k,FL,True,True,lean=-10*k,shadow=FL)
            mark_anim(im,kind,t,82)
        elif 3.8<=t<4.2:
            put(im,CR,79,FL,True,True,sq=0.06,shadow=FL)
        elif t>=4.2:
            put(im,CR,79,FL,False,True,shadow=FL)
            a=max(0,1-(t-4.4)/1.2) if t>4.4 else 1
            heart(im,70,FL-20-(t-4.2)*4,a)
        if cur: cursor(im,*cur)
        crop=im.crop((20,46,110,82)).resize((90*6,36*6),Image.NEAREST)
        out.append(crop)
    name={'~':'jealous_vein','smoke':'jealous_smoke','cloud':'jealous_cloud'}[kind]
    save_gif(out,f'preview/{name}.gif')

def save_gif(frames,path):
    # 收集所有帧里真实出现的颜色，直接做成一套调色板，一个颜色都不换
    cols={}
    for f in frames:
        for n,c in f.getcolors(1<<20): cols[c]=cols.get(c,0)+n
    keep=sorted(cols,key=lambda c:-cols[c])[:256]
    pal_img=Image.new('P',(1,1)); flat=[v for c in keep for v in c]; flat+= [0]*(768-len(flat)); pal_img.putpalette(flat)
    q=[f.quantize(palette=pal_img,dither=Image.Dither.NONE) for f in frames]
    q[0].save(path,save_all=True,append_images=q[1:],duration=83,loop=0,optimize=False,disposal=1)

for kind in ('~','smoke','cloud'): anim(kind)
