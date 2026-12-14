import math,os,shutil,random
from PIL import Image
src=open('room.py').read().replace("draw(crowrows,cc,62,64,flip=True)","").replace("draw(fish,fc,bx-8,by-4,flip=True)","").replace("img.resize((W*6,H*6),Image.NEAREST).save('room.png')","")
exec(src)
ROOM=img.copy()
exec(open('strip.py').read().split('# fish hop')[0].split("S=8")[0])
Fs=spr(fish,fc,True); Cs=spr(crow+['......N..N......'],cc,True)
GRAV=260
class E:
    def __init__(s,sp,x,y,vx,vy,floor):
        s.sp=sp;s.x=x;s.y=y;s.vx=vx;s.vy=vy;s.floor=floor;s.sq=0;s.sqv=0;s.fall=True;s.bnc=0
def step(e,dt,parts):
    if e.fall:
        e.vy+=GRAV*dt; e.x+=e.vx*dt; e.y+=e.vy*dt; e.vx*=0.998
        if e.x<8 or e.x>W-8:
            e.x=max(8,min(W-8,e.x)); e.sqv+=min(4,abs(e.vx)/120); e.vx=-e.vx*0.6
        if e.y>=e.floor:
            e.y=e.floor
            if e.vy>45:
                e.sqv+=min(11,e.vy/22)
                for i in range(min(8,round(e.vy/30))):
                    sd=1 if i%2 else -1
                    parts.append([e.x+sd*(3+random.random()*5),e.y-1,0.5,3+random.random()*5])
                e.vy=-e.vy*0.55; e.vx*=0.8
            else:
                e.fall=False; e.vx=0
    if e.sq or e.sqv:
        e.sqv+=(-220*e.sq-7*e.sqv)*dt
        e.sq=max(-0.35,min(0.45,e.sq+e.sqv*dt))
        if abs(e.sq)<0.004 and abs(e.sqv)<0.05: e.sq=e.sqv=0
def scale(e):
    st=min(0.22,abs(e.vy)/1100) if e.fall else 0
    return 1+e.sq*0.8-st*0.5, 1-e.sq+st
random.seed(3)
def run():
    ents=[E(Cs,24,20,70,-60,78),E(Fs,96,16,-55,-40,80)]
    parts=[];frames=[];dt=1/32
    for T in range(32*4):
        for e in ents: step(e,dt,parts)
        for p in parts: p[2]-=dt*1.6; p[1]-=dt*p[3]
        parts=[p for p in parts if p[2]>0]
        im=ROOM.copy(); px=im.load()
        for e in ents:
            sx,sy=scale(e)
            w=max(1,round(e.sp.width*sx)); h=max(1,round(e.sp.height*sy))
            # shadow
            for x in range(round(e.x)-5,round(e.x)+5):
                c=px[x,e.floor]; px[x,e.floor]=tuple(int(v*0.7) for v in c)
            s=e.sp.resize((w,h),Image.NEAREST)
            im.paste(s,(round(e.x-w/2),round(e.y-h)),s)
        for p in parts:
            x,y=round(p[0]),round(p[1])
            if 0<=x<W and 0<=y<H: px[x,y]=hx('#C9A37A')
        frames.append(im.resize((W*6,H*6),Image.NEAREST))
    return frames
fr=run()
shutil.rmtree('fr4',ignore_errors=True);os.makedirs('fr4')
for k,f in enumerate(fr): f.save(f'fr4/{k:03d}.png')
fr[0].save('throw.gif',save_all=True,append_images=fr[1:],duration=31,loop=0)
