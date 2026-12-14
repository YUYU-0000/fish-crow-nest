exec(open('throw.py').read().split('random.seed(3)')[0])
import math,random
random.seed(5)
bx,by,r=25,39,11
def inbowl(x,y): return (x-bx)**2+(y-by)**2<=(r-1)**2 and y>by-6
WATER=hx('#6FB2CC')
def tint(im,box):
    px=im.load()
    x0,y0,x1,y1=box
    for y in range(max(0,y0),min(H,y1)):
        for x in range(max(0,x0),min(W,x1)):
            if inbowl(x,y):
                c=px[x,y]; px[x,y]=tuple(int(c[i]*0.72+WATER[i]*0.28) for i in range(3))
def hop(e,tx,ty,dur=0.45,hgt=12):
    e.hopd=dict(fx=e.x,fy=e.y,tx=tx,ty=ty,t=0,dur=dur,h=hgt)
def aim(x0,y0,vx):
    t=(x0-bx)/abs(vx); return (by-3-y0-0.5*GRAV*t*t)/t
fish=E(Fs,72,40,-50,aim(72,40,-50),80); crow=E(Cs,96,40,-55,aim(96,40,-55),78); crow.active=False
for e in (fish,crow): e.mode='fly'; e.hopd=None; e.flip=False; e.t=0; e.wig=0
parts=[]; drops=[]; frames=[]; dt=1/32
def splash(x,y,n=14):
    for k in range(n): parts.append([x+(random.random()-0.5)*12,y-2,0.7,10+random.random()*10,random.choice(['#9ad0f0','#ffffff','#5a9ad8'])])
for T in range(32*8):
    sec=T*dt
    if sec>4.0 and not crow.active: crow.active=True
    for e in (fish,crow):
        if e is crow and not crow.active: continue
        e.t+=dt
        if e.mode=='fly':
            e.vy+=GRAV*dt; e.x+=e.vx*dt; e.y+=e.vy*dt
            if inbowl(e.x,e.y-4) and e.vy>0:
                splash(e.x,by-r+3); e.mode='swim' if e is fish else 'flail'; e.t=0; e.sqv+=5; e.y=by+6
        elif e.mode=='swim':
            e.x=bx+math.sin(e.t*1.6)*2.5; e.y=by+6+math.sin(e.t*3.1)*1.2
            e.flip=math.cos(e.t*1.6)<0
            if random.random()<0.06: parts.append([e.x+(-6 if e.flip else 6),e.y-6,1.2,8,'#E6F3F6'])
            if e.t>2.2: e.mode='hop'; hop(e,46,80,0.5,16); splash(e.x,by-r+3,8)
        elif e.mode=='flail':
            e.wig=round(math.sin(e.t*22)); e.flip=int(e.t*2)%2==1
            e.y=by+5+math.sin(e.t*9)
            if random.random()<0.35: parts.append([e.x+(random.random()-0.5)*14,by-r+2,0.5,14+random.random()*8,random.choice(['#9ad0f0','#ffffff'])])
            if e.t>1.4: e.mode='hop'; hop(e,64,78,0.55,16); splash(e.x,by-r+3,10); e.wig=0
        elif e.mode=='hop':
            h=e.hopd; h['t']+=dt; k=min(1,h['t']/h['dur'])
            e.x=h['fx']+(h['tx']-h['fx'])*k; e.y=h['fy']+(h['ty']-h['fy'])*k-math.sin(k*math.pi)*h['h']
            if k>=1:
                e.sqv+=6; e.mode='shake' if e is crow else 'idle'; e.t=0
                for i in range(4): parts.append([e.x+(i-1.5)*3,e.y-1,0.5,4,'#C9A37A'])
        elif e.mode=='shake':
            e.wig=round(math.sin(e.t*30)) if e.t<1.0 else 0
            if e.t<1.0 and random.random()<0.5:
                a=random.random()*math.pi; drops.append([e.x,e.y-8,math.cos(a)*(30+random.random()*20),-abs(math.sin(a))*40,0.6])
            if e.t>1.0 and e.mode=='shake': e.mode='idle'; e.sqv+=4
        if e.sq or e.sqv:
            e.sqv+=(-220*e.sq-7*e.sqv)*dt; e.sq=max(-0.35,min(0.45,e.sq+e.sqv*dt))
            if abs(e.sq)<0.004 and abs(e.sqv)<0.05: e.sq=e.sqv=0
    for p in parts: p[2]-=dt*1.4; p[1]-=dt*p[3]
    parts=[p for p in parts if p[2]>0]
    for d in drops: d[3]+=GRAV*dt; d[0]+=d[2]*dt; d[1]+=d[3]*dt; d[4]-=dt
    drops=[d for d in drops if d[4]>0]
    im=ROOM.copy(); px=im.load()
    for e in (fish,crow):
        if e is crow and not crow.active: continue
        st=min(0.22,abs(e.vy)/1100) if e.mode=='fly' else 0
        sx,sy=1+e.sq*0.8-st*0.5,1-e.sq+st
        w=max(1,round(e.sp.width*sx)); hh=max(1,round(e.sp.height*sy))
        s=e.sp.resize((w,hh),Image.NEAREST)
        if e.flip: s=s.transpose(Image.FLIP_LEFT_RIGHT)
        if e.mode in ('idle','shake') or (e.mode=='hop' and e.hopd['t']>0):
            fy=e.floor if e.mode!='hop' else e.hopd['ty']
            for x in range(round(e.x)-5,round(e.x)+5): c=px[x,fy]; px[x,fy]=tuple(int(v*0.7) for v in c)
        X=round(e.x-w/2)+e.wig; Y=round(e.y-hh)
        im.paste(s,(X,Y),s)
        if e.mode in ('swim','flail'): tint(im,(X,Y,X+w,Y+hh))
    px=im.load()
    for p in parts:
        x,y=round(p[0]),round(p[1])
        if 0<=x<W and 0<=y<H: px[x,y]=hx(p[4])
    for d in drops:
        x,y=round(d[0]),round(d[1])
        if 0<=x<W and 0<=y<H: px[x,y]=hx('#9ad0f0')
    frames.append(im.resize((W*6,H*6),Image.NEAREST))
shutil.rmtree('fr5',ignore_errors=True);os.makedirs('fr5')
for k,f in enumerate(frames): f.save(f'fr5/{k:03d}.png')
