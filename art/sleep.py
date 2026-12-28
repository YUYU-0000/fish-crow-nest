import os,math,random,shutil,tempfile
from PIL import Image
def room(time,lamp):
    os.environ.update(TIME=time,LAMP=lamp,CURT='open',OUT=os.path.join(tempfile.gettempdir(),'_r.png'))
    src=open('room.py').read().replace("draw(crowrows,cc,34,66,flip=True)","").replace("draw(fish,fc,bx-8,by-4,flip=True)","")
    g={}; exec(src,g); return g['img'].copy(), g
R_on,G=room('night','on'); R_off,_=room('night','off')
hx=G['hx']; fish=G['fish']; fc=G['fc']; crow=G['crow']; cc=G['cc']
W,H=120,90
def spr(rows,cols,flip=False):
    w=len(rows[0]);h=len(rows)
    im=Image.new('RGBA',(w,h),(0,0,0,0));p=im.load()
    for r,row in enumerate(rows):
        for c,ch in enumerate(row):
            if ch in cols: p[c,r]=hx(cols[ch])+(255,)
    return im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im
def edit(rows,pts):
    G2=[list(r) for r in rows]
    for (x,y,ch) in pts: G2[y][x]=ch
    return [''.join(r) for r in G2]
CB=crow+['......N..N......']
crow_open=spr(CB,cc); crow_shut=spr(edit(CB,[(10,3,'B'),(11,3,'B'),(10,4,'K'),(11,4,'K')]),cc)
fish_open=spr(fish,fc); fish_shut=spr(edit(fish,[(4,3,'O'),(5,3,'O'),(4,4,'K'),(5,4,'K')]),fc)
# original crow faces right, fish faces left
def rot(im,ang):
    up=im.resize((im.width*8,im.height*8),Image.NEAREST).rotate(ang,resample=Image.NEAREST,center=(im.width*4,im.height*8-8))
    return up.resize(im.size,Image.NEAREST)
# basket front overlay mask (same shape as room.py)
cx=101.5
def basket_mask(x,y):
    e=((x-cx)/13.5)**2
    if e>1: return False
    top=54+round(e*1.2); bot=64-round(e*1.5)
    return top<=y<=bot or (94<=x<106 and 54<=y<=57)
def overlay(dst,src):
    d=dst.load(); s=src.load()
    for y in range(52,66):
        for x in range(88,116):
            if basket_mask(x,y): d[x,y]=s[x,y]
crow_s=dict(x=34.0,y=78.0,im=crow_open,flip=False,sq=0,sqv=0,mode='walk',t=0,tx=104,ty=78,hop=None,lean=0)
fish_s=dict(x=64.0,y=80.0,im=fish_open,flip=True,sq=0,sqv=0,mode='wait',t=0,tx=96,ty=80,hop=None,lean=0)
Z=[]; frames=[]; dt=1/32; random.seed(2)
def start_hop(e,tx,ty,dur=0.45,h=10): e['hop']=dict(fx=e['x'],fy=e['y'],tx=tx,ty=ty,t=0,dur=dur,h=h)
def upd_hop(e):
    h=e['hop']; h['t']+=dt; k=min(1,h['t']/h['dur'])
    e['x']=h['fx']+(h['tx']-h['fx'])*k; e['y']=h['fy']+(h['ty']-h['fy'])*k-math.sin(k*math.pi)*h['h']
    if k>=1: e['hop']=None; e['sqv']+=6; return True
    return False
N=32*11
for T in range(N):
    sec=T*dt
    for e,isc in ((crow_s,True),(fish_s,False)):
        e['t']+=dt
        m=e['mode']
        if m=='wait' and sec>0.6: e['mode']='hopwalk'
        if m=='walk':   # crow: rocking walk (v1 style)
            e['x']+=14*dt; ph=e['t']*2*math.pi*1.6
            e['lean']=math.sin(ph)*7; e['bob']=1 if math.sin(ph*2)>0 else 0
            if e['x']>=e['tx']-12: e['mode']='enter'; e['lean']=0; e['bob']=0; start_hop(e,108,59,0.5,12)
        elif m=='hopwalk':  # fish hops along
            if e['hop'] is None:
                if e['x']>=e['tx']-14: e['mode']='enter2'; start_hop(e,94,58,0.5,13)
                else: start_hop(e,min(e['x']+9,e['tx']-14),e['y'],0.32,6)
            else: upd_hop(e)
        elif m in ('enter','enter2'):
            if e['hop'] is None or upd_hop(e):
                if e['hop'] is None: e['mode']='settle'; e['t']=0
        elif m=='settle':
            e['flip']=True
            if e['t']>0.8: e['mode']='sleep'; e['t']=0; e['im']=crow_shut if isc else fish_shut
        elif m=='sleep':
            e['sq']=math.sin(e['t']*2.2)*0.06
            if isc and random.random()<0.02: Z.append([e['x']+4,e['y']-16,0,1.0,'z'])
            if isc and T%80==20: Z.append([e['x']-8,e['y']-15,0,1.0,'h'])
        if m!='sleep' and (e['sq'] or e['sqv']):
            e['sqv']+=(-220*e['sq']-7*e['sqv'])*dt; e['sq']=max(-0.35,min(0.45,e['sq']+e['sqv']*dt))
            if abs(e['sq'])<0.004 and abs(e['sqv'])<0.05: e['sq']=e['sqv']=0
    for z in Z: z[1]-=dt*5; z[2]+=dt; z[0]+=math.sin(z[2]*3)*0.15
    Z=[z for z in Z if z[2]<2.2]
    # background: lamp turns off after both asleep (fade at sec 8.5-9.5)
    k=min(1,max(0,(sec-8.5)/1.0))
    bg=Image.blend(R_on,R_off,k)
    im=bg.copy()
    order=sorted(((fish_s,False),(crow_s,True)),key=lambda p:(p[0]['hop']['ty'] if p[0]['hop'] else p[0]['y']))
    def in_b(e): return e['mode'] in ('settle','sleep') or (e['mode'] in ('enter','enter2') and e['hop'] and e['hop']['t']>e['hop']['dur']*0.55)
    outside=[p for p in order if not in_b(p[0])]; inside=[p for p in order if in_b(p[0])]
    for grp in (inside,'OV',outside):
      if grp=='OV':
        if inside: overlay(im,bg)
        continue
      for e,isc in grp:
        s=e['im']
        if isc and e['mode']=='walk' and abs(e['lean'])>0.5: s=rot(s,e['lean'])
        tilt=0
        if e['mode'] in ('settle','sleep'): tilt=min(1,e['t']/0.6 if e['mode']=='settle' else 1)

        if e['flip']: s=s.transpose(Image.FLIP_LEFT_RIGHT) if not isc else s.transpose(Image.FLIP_LEFT_RIGHT)
        if not isc and not e['flip']: pass
        sx,sy=1+e['sq']*0.8,1-e['sq']
        w=max(1,round(s.width*sx)); h=max(1,round(s.height*sy))
        s=s.resize((w,h),Image.NEAREST)
        if e['mode'] in ('walk','hopwalk','wait'):
            p=im.load()
            for x in range(round(e['x'])-5,round(e['x'])+5):
                c=p[x,round(e['y'] if e['hop'] is None else e['hop']['ty'])]; p[x,round(e['y'] if e['hop'] is None else e['hop']['ty'])]=tuple(int(v*0.72) for v in c)
        im.paste(s,(round(e['x']-w/2),round(e['y']-h)-e.get('bob',0)),s)
    p=im.load()
    for z in Z:
        x,y=round(z[0]),round(z[1]); a=max(0,1-z[2]/2.2)
        zc=(int(230*a+40*(1-a)),int(230*a+40*(1-a)),int(255*a+60*(1-a)))
        shape=[(0,0),(1,0),(2,0),(1,1),(0,2),(1,2),(2,2)]
        if z[4]=='h': shape=[(0,0),(2,0),(0,1),(1,1),(2,1),(1,2)]; zc=(int(240*a+40*(1-a)),int(122*a+30*(1-a)),int(142*a+40*(1-a)))
        for (dx,dy) in shape:
            if 0<=x+dx<W and 0<=y+dy<H:
                q=p[x+dx,y+dy]; p[x+dx,y+dy]=tuple(int(q[i]*(1-a)+zc[i]*a) for i in range(3))
    frames.append(im.resize((W*6,H*6),Image.NEAREST))
shutil.rmtree('fr6',ignore_errors=True);os.makedirs('fr6')
for k,f in enumerate(frames): f.save(f'fr6/{k:03d}.png')
