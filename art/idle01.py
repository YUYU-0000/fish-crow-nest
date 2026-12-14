exec(open('meet.py').read().split('RBG,_=room')[0])
CW=spr(edit([r for r in CB],[]),G['cc'])
CB_w=[list('..'+r+'..') for r in CB]
for (x,y,ch) in [(1,8,'o'),(2,7,'o'),(2,8,'D'),(3,7,'D'),(3,8,'D'),(1,9,'o'),(2,9,'o'),(17,7,'o'),(16,6,'o'),(17,8,'o'),(16,7,'D'),(16,8,'D')]: CB_w[y][x]=ch
CR_wings=spr([''.join(r) for r in CB_w],G['cc'])
CR_wings_shut=spr(edit([''.join(r) for r in CB_w],[(12,3,'B'),(13,3,'B'),(12,4,'K'),(13,4,'K')]),G['cc'])
PREEN=['.....oooo.......', '....oBBBBo......', '...oBBHBBBo.....', '...oKKBBBBBo....', '...oBBBBBBBo....', '...oBBBBBBBBo...', '..oBBBBBBBBBBo..', '..ooBBBBBBBBBo..', '.oBBBDDDDBBBBo..', 'oBBBDDDDDDBBBo..', 'oBBDDDDDDBBBo...', '.oBBBBBBBBBo....', '...oooooooo.....', '......N..N......']
PREEN2=['................', '.....oooo.......', '....oBBBBo......', '...oBBHBBBo.....', '...oKKBBBBBo....', '...oBBBBBBBBo...', '..oBBBBBBBBBBo..', '..ooBBBBBBBBBo..', '.oBBBDDDDBBBBo..', 'oBBBDDDDDDBBBo..', 'oBBDDDDDDBBBo...', '.oBBBBBBBBBo....', '...oooooooo.....', '......N..N......']
MID=['.......oooo.....', '......oBBBBo....', '.....oBBHBBBo...', '.....oBKKBBBo...', '.....oBBBBBBo...', '.....oBNNBBBo...', '...oBBBBBBBBBo..', '..ooBBBBBBBBBo..', '.oBBBDDDDBBBBo..', 'oBBBDDDDDDBBBo..', 'oBBDDDDDDBBBo...', '.oBBBBBBBBBo....', '...oooooooo.....', '......N..N......']
CR_preen=spr(PREEN,G['cc']); CR_preen2=spr(PREEN2,G['cc']); CR_mid=spr(MID,G['cc'])
CR_happy=spr(edit(CB,[(10,3,'B'),(11,3,'B'),(10,4,'B'),(11,4,'B'),(9,4,'K'),(10,3,'K'),(11,4,'K')]),G['cc'])
_old=(edit(CB,[(10,3,'B'),(11,3,'B'),(10,4,'K'),(11,4,'K'),(13,3,'B'),(14,3,'o'),(15,3,'.'),(13,4,'B'),(14,4,'o'),(15,4,'.'),(13,5,'o'),(14,5,'.'),(7,8,'N'),(8,8,'N'),(8,9,'o')]),G['cc'])
CUR=['o....','oo...','oWo..','oWWo.','oWWWo','oWWoo','oooo.']
def cursor(im,x,y):
    p=im.load()
    for r,row in enumerate(CUR):
        for c,ch in enumerate(row):
            if ch!='.': p[x+c,y+r]=hx('#1C1C28' if ch=='o' else '#FFFFFF')
def dot(im,x,y,c):
    p=im.load()
    if 0<=round(x)<W and 0<=round(y)<H: p[round(x),round(y)]=hx(c)
def bubble(im,x,y,big):
    for (dx,dy) in ([(0,0)] if not big else [(0,0),(1,0),(0,1),(1,1)]): dot(im,x+dx,y+dy,'#CFEFFF')
def anger(im,x,y):
    for (dx,dy) in [(1,0),(0,1),(3,0),(4,1),(0,3),(1,4),(4,3),(3,4)]: dot(im,x+dx,y+dy,'#E0524A')
def idle(n,t,im):
    if n==0:   # 理毛: head turns back over the shoulder, nibbles, turns back, then shakes
        def pose(tt):
            c=tt%1.4
            if c<0.35: return CR
            if c<0.45: return CR_mid
            if c<1.15: return CR_preen if int((c-0.45)/0.18)%2==0 else CR_preen2
            if c<1.25: return CR_mid
            return CR
        if t<2.4: put(im,pose(t),55,FL,False,True,shadow=FL)
        else: put(im,CR,(55+(1 if int(t*24)%2 else -1)) if t<2.7 else 55,FL,False,True,shadow=FL)
        if t>2.5:
            k=t-2.5
            for (ox,sp) in [(-3,9),(4,7)]:
                y=FL-10+k*sp
                if y<FL: dot(im,55+ox+math.sin(k*5)*1.2,y,'#59638C')
    elif n==1: # 看窗外: walk toward window, stop, hop, blink
        if t<1.2:
            lean,bob=crow_walk_pose(t); put(im,CR,62-t*12,FL-bob,False,True,lean=lean,shadow=FL)
        else:
            hop=math.sin(((t-1.5)/0.35)*math.pi)*4 if 1.5<t<1.85 else 0
            sq=0.2*math.exp(-(t-1.85)*6)*math.cos((t-1.85)*16) if t>1.85 else 0
            blink=2.4<t<2.52
            put(im,CR_shut if blink else CR,47.6,FL-hop,False,True,sq=sq,shadow=FL)
    elif n==2: # 醒来伸懒腰
        if t<0.8: s=CR_shut; sq=0.12+0.03*math.sin(t*4); fs=FI_shut
        elif t<1.6: s=CR_wings_shut; sq=-0.22*math.sin(min(1,(t-0.8)/0.4)*math.pi/2); fs=FI_shut
        else: s=CR; sq=0.25*math.exp(-(t-1.6)*5)*math.cos((t-1.6)*15); fs=FI
        put(im,s,50,FL,True,True,sq=sq,shadow=FL)
        put(im,fs,72,FL+1,False,False,sq=sq,shadow=FL+1)
        if 1.6<t<2.4:
            for k in range(3): dot(im,50+(k-1)*7,FL-20-(t-1.6)*6,'#FFE27A'); dot(im,72+(k-1)*6,FL-14-(t-1.6)*6,'#FFE27A')
    elif n==3: # 点乌鸦
        cx_=56
        clicked=t>0.8
        lean=-10 if 0.9<t<2.2 else 0
        sq=0.2*math.exp(-(t-0.8)*6)*math.cos((t-0.8)*16) if clicked else 0
        put(im,CR,cx_,FL,False,True,lean=lean,sq=sq,shadow=FL)
        if t<1.4: cursor(im,cx_-1,FL-16+round(max(0,0.8-t)*10))
        if t>1.0: heart(im,cx_-2,FL-22-(t-1.0)*5,max(0,1-(t-1.0)/1.6))
    elif n==4: # 点小鱼: 吐泡泡转一圈
        fx=60
        spin=1.0<t<1.6
        face=False if not spin else (int((t-1.0)*10)%2==0)
        hy=math.sin(((t-1.0)/0.6)*math.pi)*6 if spin else 0
        sq=0.2*math.exp(-(t-1.6)*6)*math.cos((t-1.6)*16) if t>1.6 else 0
        put(im,FI,fx,FL+1-hy,face,False,sq=sq,shadow=FL+1)
        if t<1.2: cursor(im,fx,FL-14+round(max(0,0.8-t)*10))
        if t>1.7:
            for k in range(3):
                ph=t-1.7-k*0.25
                if ph>0: bubble(im,fx-9-ph*2,FL-6-ph*12,k==1)
    elif n==5: # 连点: 烦了扭头走
        cx_=56
        pokes=[0.5,0.9,1.3,1.7]
        sq=0
        for pt in pokes:
            if t>pt: sq=0.22*math.exp(-(t-pt)*7)*math.cos((t-pt)*16)
        if t<2.0:
            put(im,CR,cx_,FL,False,True,sq=sq,shadow=FL)
            cursor(im,cx_-1,FL-16+(1 if any(pt<t<pt+0.12 for pt in pokes) else 0))
            if t>1.3: anger(im,cx_+5,FL-20)
        else:
            k=t-2.0; lean,bob=crow_walk_pose(k*1.5)
            put(im,CR,cx_+k*20,FL-bob,True,True,lean=lean,shadow=FL)
            anger(im,cx_+5+k*20,FL-20)
frames=[]
for n in [0,1]:
    for T in range(96):
        t=T/32; im=BG.copy(); idle(n,t,im); frames.append(im.resize((W*6,H*6),Image.NEAREST))
shutil.rmtree('fr8',ignore_errors=True);os.makedirs('fr8')
for k,f in enumerate(frames): f.save(f'fr8/{k:03d}.png')
