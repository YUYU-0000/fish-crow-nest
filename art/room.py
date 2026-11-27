from PIL import Image
exec(open('walk.py').read().split('# fish: tail')[0].split("def draw")[0])
W,H=120,90
img=Image.new('RGB',(W,H)); px=img.load()
def rect(x0,y0,x1,y1,c):
    for y in range(y0,y1):
        for x in range(x0,x1):
            if 0<=x<W and 0<=y<H: px[x,y]=hx(c) if isinstance(c,str) else c
def draw(rows,cols,ox,oy,flip=False):
    for r,row in enumerate(rows):
        L=len(row)
        for c,ch in enumerate(row):
            if ch in cols: px[ox+(L-1-c if flip else c),oy+r]=hx(cols[ch])
# wall planks
for x in range(W):
    for y in range(62):
        p=x//10
        c='#5E3B27' if p%2 else '#66412B'
        if x%10==0: c='#47291A'
        if (x*7+p*13)%23==0 and y%17==p%17: c='#53321F'
        px[x,y]=hx(c)
# floor planks
for y in range(62,H):
    for x in range(W):
        row=(y-62)//7
        c='#7B4F33' if row%2 else '#734A2F'
        if (y-62)%7==0 or (x+row*17)%38==0: c='#5A3822'
        px[x,y]=hx(c)
rect(0,61,W,63,'#3E2616')
# window
rect(8,8,42,42,'#3A2416')
for y in range(10,40):
    t=(y-10)/29
    a,b=hx('#38407A'),hx('#EE9C6C')
    col=tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))
    rect(10,y,40,y+1,col)
rect(24,10,26,40,'#3A2416'); rect(10,24,40,26,'#3A2416')
for (sx,sy) in [(14,13),(33,15),(19,18)]: px[sx,sy]=hx('#FFF2C8')
# curtains
for side in (0,1):
    for y in range(6,44):
        w=7 if y<20 else 7-(y-20)//6
        for k in range(w):
            x=(6+k) if side==0 else (43-k)
            c='#E2C9A2' if (k%3) else '#C9AE84'
            px[x,y]=hx(c)
rect(5,5,45,7,'#2C1A10')
# fish stand
rect(12,50,38,62,'#8A5A38'); rect(12,50,38,52,'#9E6C45'); rect(12,61,38,62,'#4A2D1C')
# bowl
bx,by,r=25,39,11
for y in range(by-r,by+r+1):
    for x in range(bx-r,bx+r+1):
        d=((x-bx)**2+(y-by)**2)**.5
        if y>by+r-2: continue
        if d<=r:
            if r-1<d: px[x,y]=hx('#CFE6EE')
            elif y<by-5: px[x,y]=hx('#B9D9E4')
            else: px[x,y]=hx('#6FB2CC') if (x+y)%5 else hx('#86C2D6')
rect(bx-r+3,by-r,bx+r-2,by-r+1,'#E6F3F6')
for y in range(by+4,by+9): px[bx-8,y]=hx('#4E9A5A')
fsm=['..ooo..oo','.oOOOo.oT','oWKOOOoTo','oOOOOOOo.','.oOOOo.oT','..ooo..oo']
draw(fish,fc,bx-8,by-4,flip=True)
for (qx,qy) in [(bx+7,by-6),(bx+8,by-8)]: px[qx,qy]=hx('#E6F3F6')
# picture frame
rect(92,14,110,28,'#3A2416'); rect(94,16,108,26,'#F0DDBE')
heart=['.oo.oo.','oPPoPPo','oPPPPPo','.oPPPo.','..oPo..']
draw(heart,{'o':'#7A2440','P':'#F07A8E'},98,18)
# desk
rect(48,44,82,47,'#9E6C45'); rect(48,46,82,47,'#6A4228')
rect(50,47,53,62,'#7A4E32'); rect(77,47,80,62,'#7A4E32')
# paper + pencil on desk
rect(68,42,76,44,'#F4EBDC'); rect(70,41,75,42,'#E8B04A')
# lamp
rect(56,42,62,44,'#3A2416'); rect(58,33,60,42,'#3A2416')
for y in range(26,34):
    w=3+(y-26)//2
    rect(59-w,y,59+w,y+1,'#F5C66A' if y>27 else '#E0A84E')
# nest
nx,ny=101,74
for y in range(ny-8,ny+8):
    for x in range(nx-17,nx+18):
        e=((x-nx)/17)**2+((y-ny)/7.5)**2
        if e<=1:
            if e>0.62 or y>ny+2: px[x,y]=hx('#9A6A3E') if (x//2+y)%3 else hx('#86592F')
            else: px[x,y]=hx('#E7B9A0') if (x+y)%4 else hx('#DBA88E')
# crow on floor
draw(crow+['......N..N......'],cc,30+56,47,flip=False) if False else None
crowrows=crow+['......N..N......']
draw(crowrows,cc,62,64,flip=True)
# lamp glow
base=img.copy().load()
for y in range(H):
    for x in range(W):
        d=((x-59)**2+(y-32)**2)**.5
        k=max(0,1-d/60)**1.6*0.55
        r_,g_,b_=base[x,y]
        px[x,y]=(min(255,int(r_+(255-r_)*k*0.55)),min(255,int(g_+(200-g_)*k*0.45)),min(255,int(b_+(110-b_)*k*0.25)))
img.resize((W*6,H*6),Image.NEAREST).save('room.png')
