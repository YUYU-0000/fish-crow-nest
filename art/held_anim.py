import math,os,shutil
exec(open('held.py').read().split('def cellh')[0])
import copy
def base_c(): return pad(cb)
def base_f(top=3): return pad(fb,3,3,top)
Q=4
SQ={}
def cellh(G,cols,dx=0,dy=0,extra=None):
    sx,sy,fx,flip=SQ.get('v',(1,1,0,False))
    rows=[''.join(r) for r in G]
    s=spr(rows,cols,False)
    im=Image.new('RGB',(32,32),hx('#5E3B27')); p=im.load()
    for x in range(32):
        for y in range(28,32): p[x,y]=hx('#7B4F33')
    if extra:
        for (x,y,c) in extra:
            if 0<=x<32 and 0<=y<32: p[x,y]=hx(c)
    big=im.resize((32*Q,32*Q),Image.NEAREST)
    if flip: s=s.transpose(Image.FLIP_LEFT_RIGHT)
    w=max(1,round(s.width*sx)); h=max(1,round(s.height*sy))
    ss=s.resize((w,h),Image.NEAREST).resize((w*Q,h*Q),Image.NEAREST)
    # shadow on floor
    sh=Image.new('RGBA',((s.width-6)*Q,2*Q),(0,0,0,70)); big.paste(sh,(16*Q-sh.width//2,27*Q),sh)
    big.paste(ss,((16-w//2+fx)*Q,(6+dy)*Q),ss)
    return big
def st_c1(t):
    G=pad(cb)
    if t%2==0:
        put(G,[(16,5),(17,4),(18,3),(19,3),(20,4),(19,6),(18,7)],'o'); put(G,[(17,5),(18,4),(19,4),(18,5),(19,5),(17,6),(18,6)],'D')
        put(G,[(1,10),(2,9),(1,11),(2,12)],'o'); put(G,[(2,10),(2,11),(3,10),(3,11)],'D')
    else:
        put(G,[(17,9),(18,10),(19,11),(18,12)],'o'); put(G,[(17,10),(17,11),(18,11)],'D')
        put(G,[(2,12),(1,13),(2,14)],'o'); put(G,[(3,13)],'D')
    ex=[(6+(t*3)%6,20+(t//1)%8,'#3A4266'),(24-(t*2)%5,18+(t*2)%10,'#3A4266')]
    return cellh(G,CC,extra=ex)
def st_c2(t):
    G=pad(cb[::-1]); put(G,[(7,12),(8,12),(7,13),(8,13),(8,14),(7,14),(6,12),(6,13),(6,14)],'B'); put(G,[(6,12),(8,12),(7,13),(6,14),(8,14)],'K')
    if t%12 in (5,6): put(G,[(9,3)],'.'); put(G,[(9,2)],'N')   # leg twitch
    sw=round(math.sin(t/12*2*math.pi))
    return cellh(G,CC)
def st_c3(t):
    G=pad(cb); put(G,[(8,8),(9,8)],'R')
    up=t%4//2
    put(G,[(3,1-up),(4,1-up),(4,0),(5,1-up),(2,2-up),(3,2-up),(4,2-up)],'W'); put(G,[(12,1-up),(13,1-up),(13,0),(14,1-up),(12,2-up),(13,2-up),(14,2-up)],'W')
    if t%4<3: put(G,[(18,2),(17,3),(20,2),(21,3),(17,5),(18,6),(21,5),(20,6)],'R')
    return cellh(G,CC)
def st_c4(t):
    G=pad(cb); put(G,[(7,6),(8,6),(7,7),(8,7)],'B'); put(G,[(6,7),(7,6),(8,7)],'K'); put(G,[(7,8),(8,8)],'P')
    rise=t%12//2
    ex=[]
    heart=['.EE.EE.','EEEEEEE','.EEEEE.','..EEE..','...E...']
    for y,row in enumerate(heart):
        for x,ch in enumerate(row):
            if ch=='E' and rise<5: ex.append((22+x-3,6+y-rise,'#F07A8E'))
    return cellh(G,CC,extra=ex)
def st_c5(t):
    G=pad(cb,5,3)
    if t%4 in (1,2):
        put(G,[(5,7)],'N'); put(G,[(4,7)],'o'); put(G,[(2,5),(1,7),(2,9)],'W'); dx=-1
    else: dx=1
    return cellh(G,CC)
TAILS=[
 ['.oo..','oTTo.','oTTo.','.oTTo','..oTO','..oTO','.oTTo','oTTo.','.oo..'],
 ['oo...','oTTo.','oTTo.','.oTTo','..oTO','..oTO','.oTTo','.oTo.','..o..'],
 ['.....','.oo..','.oTo.','.oTTo','..oTO','..oTO','.oTTo','.oTo.','.oo..'],
 ['..o..','.oTo.','.oTo.','.oTTo','..oTO','..oTO','.oTTo','oTTo.','oo...']]
def st_f1(t):
    G=base_f()
    tl=TAILS[[0,1,0,3][t%4]] if False else TAILS[[0,1,2,3][(t//1)%4]]
    for r in range(9):
        for c in range(5): G[1+r+3][c+3]=tl[r][c]
    return cellh(G,FC)
def st_f2(t):
    G=base_f(); put(G,[(x,y) for x in range(12,15) for y in range(5,9)],'O'); put(G,[(13,6),(14,7),(13,8)],'K')
    put(G,[(17,0),(17,1),(17,2),(17,4)],'R') if t%6<4 else None
    put(G,[(20,4)],'L'); put(G,[(19,5),(20,5),(21,5),(20,6),(19,6),(21,6)],'L')
    return cellh(G,FC)
def st_f3(t):
    G=pad(fb,3,4,7)
    ex=[]
    for k in range(3):
        ph=(t+k*4)%12
        x=29-((ph//3)%2); y=15-ph
        ex+= [(x,y,'#A8DDF0')] if ph<6 else [(x,y,'#A8DDF0'),(x+1,y,'#A8DDF0'),(x,y-1,'#A8DDF0'),(x+1,y-1,'#A8DDF0')]
    return cellh(G,FC,extra=ex)
def st_f4(t):
    G=base_f(); put(G,[(13,6),(14,6),(13,7),(14,7)],'O'); put(G,[(12,7),(13,6),(14,7)],'K')
    if t%8<4: put(G,[(15,8),(16,8),(17,8),(16,9),(15,9)],'E')
    else: put(G,[(16,8),(17,8),(16,9)],'E')
    return cellh(G,FC)
def st_f5(t):
    G=pad(fb,3,3,5); put(G,[(13,8),(14,8),(13,9),(14,9)],'K'); put(G,[(14,8) if t%4<2 else (13,9)],'W')
    ex=[]
    for k in range(3):
        a=t/12*2*math.pi+k*2*math.pi/3
        cx=round(16+math.cos(a)*7); cy=round(5+math.sin(a)*2)
        ex+=[(cx,cy,'#FFE27A'),(cx-1,cy,'#FFE27A'),(cx+1,cy,'#FFE27A'),(cx,cy-1,'#FFE27A'),(cx,cy+1,'#FFE27A')]
    return cellh(G,FC,extra=ex)
states=[st_c1,st_c2,st_c3,st_c4,st_c5,st_f1,st_f2,st_f3,st_f4,st_f5]
S=2;frames=[]
for T in range(192):
    t=T//6
    out=Image.new('RGB',(5*32*4*S+60,2*32*4*S+30),hx('#2A1A10'))
    for i,f in enumerate(states):
        sec=T/32
        lively=i in (0,2,4,5,6)
        # jelly spring right after being picked up (like cyber-nest squash spring)
        sq=-0.3*math.exp(-sec*5)*math.cos(sec*15)
        sx=(1+sq*0.8)*0.94; sy=(1-sq)*1.08
        wig=round(math.sin(sec*(22 if lively else 6)))
        flip=lively and int(sec*2)%2==1
        SQ['v']=(sx,sy,wig,flip)
        out.paste(f(t).resize((32*4*S,32*4*S),Image.NEAREST),(10+(i%5)*(32*4*S+10),10+(i//5)*(32*4*S+10)))
    frames.append(out)
shutil.rmtree('fr3',ignore_errors=True);os.makedirs('fr3')
for k,f in enumerate(frames*2): f.save(f'fr3/{k:03d}.png')
frames[0].save('held_anim.gif',save_all=True,append_images=frames[1:],duration=60,loop=0)
