from PIL import Image
import math
exec(open('walk.py').read().split("def draw")[0])
crowrows=crow+['......N..N......']
def spr(rows,cols,flip):
    w=len(rows[0]);h=len(rows)
    im=Image.new('RGBA',(w,h),(0,0,0,0));p=im.load()
    for r,row in enumerate(rows):
        for c,ch in enumerate(row):
            if ch in cols: p[(w-1-c if flip else c),r]=hx(cols[ch])+(255,)
    return im
F=spr(fish,fc,True); C=spr(crowrows,cc,True)
S=8; CW,CH=30,30
def cell(sprite,sx,sy,lift,shadow=True):
    im=Image.new('RGB',(CW,CH),hx('#5E3B27'))
    p=im.load()
    for x in range(CW):
        for y in range(22,CH): p[x,y]=hx('#7B4F33' if (y-22)//4%2 else '#734A2F')
    w=max(1,round(sprite.width*sx)); h=max(1,round(sprite.height*sy))
    s=sprite.resize((w,h),Image.NEAREST)
    if shadow:
        sw=max(6,sprite.width-4-lift//3)
        for x in range(CW//2-sw//2,CW//2-sw//2+sw): p[x,22]=tuple(int(v*0.7) for v in p[x,22]); p[x,21]=tuple(int(v*0.75) for v in p[x,21])
    im.paste(s,(CW//2-w//2,22-h-lift),s)
    return im
# fish hop: crouch, stretch up, peak, fall stretch, land squash, settle
fh=[(1.2,0.8,0),(0.9,1.15,3),(1,1,7),(0.92,1.1,4),(1.25,0.75,0),(1.05,0.95,0)]
# crow walk: bob 0/1 + head bob
def crow_bob(i):
    rows=list(crowrows)
    if i%2: rows=['.'+r[:-1] if k<6 else r for k,r in enumerate(rows)]
    return spr(rows,cc,True)
cw=[(crow_bob(i),1 if i%2 else 0) for i in range(4)]
out=Image.new('RGB',(CW*6*S+20,CH*2*S+30),hx('#2A1A10'))
for i,(sx,sy,l) in enumerate(fh):
    out.paste(cell(F,sx,sy,l).resize((CW*S,CH*S),Image.NEAREST),(10+i*CW*S,10))
for i,(sp,b) in enumerate(cw):
    out.paste(cell(sp,1,1,b).resize((CW*S,CH*S),Image.NEAREST),(10+i*CW*S,20+CH*S))
out.save('walk_frames.png')
# animated loop
frames=[]
seq=[0,0,1,2,2,3,4,5,5,5]
for t in range(60):
    fi=seq[t%len(seq)]; sx,sy,l=fh[fi]
    sp,b=cw[(t//2)%4]
    a=cell(F,sx,sy,l); c=cell(sp,1,1,b)
    im=Image.new('RGB',(CW*2,CH)); im.paste(a,(0,0)); im.paste(c,(CW,0))
    frames.append(im.resize((CW*2*8,CH*8),Image.NEAREST))
frames[0].save('walk_anim.gif',save_all=True,append_images=frames[1:],duration=90,loop=0)
import os
os.makedirs('fr',exist_ok=True)
for k,f in enumerate(frames*3): f.save(f'fr/{k:03d}.png')
