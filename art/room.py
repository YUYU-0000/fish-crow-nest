from PIL import Image
exec(open('walk.py').read().split('# fish: tail')[0].split("def draw")[0])
import os
TIME=os.environ.get('TIME','dusk'); CURT=os.environ.get('CURT','open'); LAMP=os.environ.get('LAMP','on'); OUT=os.environ.get('OUT','room.png')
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
# wall planks with grain, knots, baseboard
import random as _r; _r.seed(11)
for x in range(W):
    for y in range(62):
        p=x//10
        c='#5F3B26' if p%2 else '#69442C'
        if (x%10 in (3,7)) and (y+p*5)%9<5: c='#593622' if p%2 else '#633F28'
        if x%10==0: c='#3C2113'
        if x%10==1: c='#50301E' if p%2 else '#573722'
        px[x,y]=hx(c)
for (kx,ky) in [(15,48),(46,20),(73,52),(88,36),(115,12),(33,58)]:
    for (dx,dy) in [(0,0),(1,0),(0,1),(1,1)]: px[kx+dx,ky+dy]=hx('#472816')
    px[kx-1,ky]=hx('#593320'); px[kx+2,ky+1]=hx('#593320')
rect(0,57,W,61,'#4A2816'); rect(0,57,W,58,'#7A4A2C'); rect(0,60,W,61,'#341C0F')
# floor planks with grain + sheen
for y in range(62,H):
    for x in range(W):
        row=(y-62)//7
        c='#774B30' if row%2 else '#6F452C'
        if (x*3+row*11)%29<2 and (y-62)%7 in (3,4): c='#6A3D24'
        if (y-62)%7==1 and 30<x<90 and (x+row)%3: c='#7D5033' if row%2 else '#754A2F'
        if (y-62)%7==0 or (x+row*17)%38==0: c='#4F2C19'
        px[x,y]=hx(c)
rect(0,61,W,63,'#341C0F')
# window with mountains, grained frame, sill
rect(8,8,42,42,'#3A2416')
for y in range(10,40):
    t=(y-10)/29
    a,b={'deep':(hx('#05081C'),hx('#121A40')),'dawn':(hx('#1C2450'),hx('#B9A0C8')),'morning':(hx('#8FB4E0'),hx('#F6C9A8')),'day':(hx('#6FB8E8'),hx('#CDEBF6')),'dusk':(hx('#38407A'),hx('#EE9C6C')),'night':(hx('#0B1030'),hx('#1E2A5A'))}[TIME]
    col=tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))
    rect(10,y,40,y+1,col)
for x in range(10,40):
    hgt=int(5+3*abs(((x*7)%23)/23-0.5)*2 + (2 if 16<x<24 else 0))
    for y in range(40-hgt,40): px[x,y]=hx({'deep':('#1A1E3E','#12152E'),'dawn':('#4A4470','#3A3660'),'morning':('#9AA8A8','#849A92'),'day':('#8DB89A','#76A486'),'dusk':('#5A4A78','#4A3C66'),'night':('#2A3058','#1E2346')}[TIME][0 if y<40-hgt+2 else 1])
for x in range(10,40):
    for y in range(37,40): px[x,y]=hx({'deep':'#0C0E22','dawn':'#2C2A4C','morning':'#6E8A80','day':'#5E9070','dusk':'#3E345A','night':'#161A36'}[TIME])
if TIME not in ('day','morning'):
    for (sx,sy) in ([(14,13),(33,15),(19,18),(29,12)] if TIME!='dawn' else [(14,12),(29,11)])+([(12,20),(36,21),(22,12),(31,19)] if TIME in ('night','deep') else [])+([(11,15),(27,17),(37,12),(17,22),(34,25)] if TIME=='deep' else []): px[sx,sy]=hx('#FFF2C8')
if TIME in ('night','deep'):
    my=14 if TIME=='night' else 13
    mx=33 if TIME=='night' else 18
    for y in range(my-3,my+3):
        for x in range(mx-3,mx+4):
            if (x-mx)**2+(y-my)**2<=8: px[x,y]=hx('#F7E9B8')
    px[mx-1,my-1]=hx('#E6D49A'); px[mx+1,my+1]=hx('#E6D49A')
if TIME=='morning':
    for y in range(27,34):
        for x in range(31,40):
            if (x-35)**2+(y-33)**2<=12: px[x,y]=hx('#FFE6A0')
    rect(13,16,19,17,'#FBE0D0'); rect(14,15,17,16,'#FBE0D0')
if TIME=='day':
    for (cx0,cy0) in [(15,15),(31,19)]:
        rect(cx0,cy0,cx0+6,cy0+2,'#FFFFFF'); rect(cx0+1,cy0-1,cx0+4,cy0,'#FFFFFF')
    for y in range(11,16):
        for x in range(33,39):
            if (x-36)**2+(y-13)**2<=5: px[x,y]=hx('#FFF2A8')
rect(24,10,26,40,'#4A2E1C'); rect(10,24,40,26,'#4A2E1C')
rect(8,8,42,10,'#5A3822'); rect(8,8,10,42,'#523320'); rect(40,8,42,42,'#3A2416')
rect(6,42,44,45,'#9E6A42'); rect(6,42,44,43,'#BE8553'); rect(6,44,44,45,'#4A2815')
# curtains with folds + rod
for side in (0,1):
    for y in range(6,46):
        w=(8 if y<22 else max(4,8-(y-22)//6)) if CURT=='open' else 20
        for k in range(w):
            x=(5+k) if side==0 else (44-k)
            f=k%4
            c=['#BC9866','#D9BB8B','#E6CDA0','#CBA876'][f]
            if y>40: c=['#A57C4A','#C39B62','#D4AE76','#B48A54'][f]
            px[x,y]=hx(c)
    tx=13 if side==0 else 37
    if CURT=='open': rect(tx-1,24,tx+1,26,'#B85C4C')
rect(3,4,47,6,'#3A2416'); rect(3,4,47,5,'#5A3822'); rect(2,3,4,7,'#C9A04A'); rect(46,3,48,7,'#C9A04A')
# fish stand
rect(11,49,39,50,'#BE8553'); rect(11,50,39,52,'#9E6A42'); rect(11,52,39,53,'#4A2815')   # top
rect(13,53,37,60,'#925B36')
rect(14,54,24,59,'#7F4F2F'); rect(26,54,36,59,'#7F4F2F')                                 # two doors
rect(14,54,24,55,'#5C331B'); rect(26,54,36,55,'#5C331B'); rect(24,53,26,60,'#5C331B')
px[23,56]=hx('#E8C27A'); px[27,56]=hx('#E8C27A')                                         # knobs
rect(13,60,37,62,'#462614'); rect(14,62,16,64,'#3A2416'); rect(34,62,36,64,'#3A2416')    # base + feet

# bowl
bx,by,r=25,39,11
for y in range(by-r,by+r+1):
    for x in range(bx-r,bx+r+1):
        d=((x-bx)**2+(y-by)**2)**.5
        if y>by+r-2: continue
        if d<=r:
            if r-1<d: px[x,y]=hx('#A9CFDA')
            elif y<by-5: px[x,y]=hx('#9CC6D3')
            else: px[x,y]=hx('#66ABC5' if y<by+3 else '#5BA0BC')
rect(bx-r+3,by-r,bx+r-2,by-r+1,'#D2E8EC')
rect(bx-r+1,by-5,bx+r,by-4,'#8CC6D6')
for (hx_,hy_) in [(17,37),(17,38),(17,39),(18,35),(18,36),(18,40),(32,44),(32,45),(31,46)]: px[hx_,hy_]=hx('#B8DEE6' if hx_<25 else '#6DB3CA')
for y in range(by+4,by+10): px[bx-5,y]=hx('#4E9A5A')
for y in range(by+6,by+10): px[bx-4,y]=hx('#3E8A4A')
fsm=['..ooo..oo','.oOOOo.oT','oWKOOOoTo','oOOOOOOo.','.oOOOo.oT','..ooo..oo']
draw(fish,fc,bx-8,by-4,flip=True)
for (qx,qy) in [(bx+7,by-6),(bx+8,by-8)]: px[qx,qy]=hx('#E6F3F6')
# 鱼食罐能拿起来挪，单独画在 props.py。
# picture frame
# string + nail
px[101,5]=hx('#C9A04A')
for k in range(1,7): px[101-k,5+k]=hx('#2C1A10'); px[101+k,5+k]=hx('#2C1A10')
rect(92,12,111,27,'#2C1A10')
rect(93,13,110,26,'#C08A4E'); rect(93,13,110,14,'#E0AE6C'); rect(93,13,94,26,'#D69E5C')   # bevel light
rect(93,25,110,26,'#8A5A30'); rect(109,13,110,26,'#9A6638')                                # bevel dark
rect(95,15,108,24,'#7A4E2C')
rect(96,16,107,23,'#EDD5A8')
heart=['.oo.oo.','oPPoPPo','oPPPPPo','.oPPPo.','..oPo..']
draw(heart,{'o':'#7A2440','P':'#F07A8E'},98,17); px[97,17]=hx('#FFE27A'); px[106,21]=hx('#FFE27A')
# desk: thick top with edge, drawer + knob, shaded legs, grain
rect(47,43,83,44,'#BE8553')
rect(47,44,83,47,'#9E6A42')
rect(47,47,83,48,'#4A2815')
for x in (52,61,73): px[x,45]=hx('#8A5A38')
rect(52,48,78,53,'#7F4F2F'); rect(52,48,78,49,'#5C331B'); rect(52,52,78,53,'#4A2815')   # drawer
rect(64,50,66,51,'#E8C27A')            # knob
for (x0,x1) in ((49,52),(78,81)):
    rect(x0,48,x1,66,'#784A2C'); rect(x0,48,x0+1,66,'#946139'); rect(x1-1,48,x1,66,'#462614'); rect(x0,65,x1,66,'#4A2D1C')
# sketchbook + pencil + mug on desk
rect(67,41,77,43,'#F4EBDC'); rect(67,42,77,43,'#D8CBB4'); rect(72,41,73,43,'#B8A890')
rect(68,40,76,41,'#E8B04A'); px[67,40]=hx('#F2D2A6'); px[76,40]=hx('#3A2416')
rect(50,39,54,43,'#E9E2D6'); rect(50,39,54,40,'#C9BFAF'); px[54,40]=hx('#E9E2D6'); px[55,41]=hx('#E9E2D6'); px[54,42]=hx('#E9E2D6')
rect(51,39,53,40,'#7A4A2A')
# lamp: round base, scalloped shade
rect(55,42,63,44,'#3A2416'); rect(56,41,62,42,'#5A3822'); rect(56,42,62,43,'#7A4E32')
rect(58,33,60,41,'#3A2416'); px[58,36]=hx('#C9A04A'); px[59,36]=hx('#C9A04A')
for y in range(25,33):
    w=3+(y-25)//2
    rect(59-w,y,59+w,y+1,('#F5C66A' if y>26 else '#E0A84E') if LAMP=='on' else ('#C9A86A' if y>26 else '#B08A4E'))
    px[59-w,y]=hx('#E0A84E'); px[58+w,y]=hx('#D69A3E')
for x in range(53,65):
    if x%2: px[x,33]=hx('#F8D88A')
rect(57,24,61,25,'#C08A3E')
# 墙上的小木架。
# 架上的罐子和绿植能拿起来挪，单独画在 props.py，由程序实时画出来。
rect(69,31,89,32,'#C08350'); rect(69,32,89,33,'#946139'); rect(69,33,89,34,'#462614')     # 木板分受光，本色和底下暗三层。
for bx_, d_ in ((71, 1), (86, -1)):                                                        # 两个三角托架，底下带一点淡影子。
    rect(bx_,34,bx_+1,36,'#704630'); px[bx_+d_,34]=hx('#704630'); px[bx_,36]=hx('#553420')
# rug
nx,ny=62,80
def _el(rx,ry): return {(x,y) for y in range(ny-8,ny+9) for x in range(nx-20,nx+21) if ((x-nx)/rx)**2+((y-ny)/ry)**2<=1}
def _rim(m): return {(x,y) for (x,y) in m if not {(x+1,y),(x-1,y),(x,y+1),(x,y-1)}<=m}
m0=_el(18.6,6.6)
# 底下垫一格，当厚度
for (x,y) in m0:
    if (x,y+1) not in m0: px[x,y+1]=hx('#54301F')
for (x,y) in m0: px[x,y]=hx('#E6CDA2')
for (rx,ry,c) in ((14.6,4.7,'#D99C8E'),(12.4,3.7,'#E6CDA2'),(8.6,2.4,'#D99C8E'),(6.4,1.4,'#EDD8B0')):
    for (x,y) in _el(rx,ry): px[x,y]=hx(c)
for (x,y) in _rim(m0): px[x,y]=hx('#A8604F')
# nest under the frame: canopy + simple basket, sitting on the floor line
cx=101.5
# canopy fabric falling from a small hoop (drawn first, basket in front)
rect(98,33,106,34,'#C9A04A'); px[102,32]=hx('#C9A04A')
for y in range(34,62):
    t=(y-34)/27
    half=int(3+t*13)
    inner=int(t*9)
    for x in range(int(cx)-half,int(cx)+half+1):
        d=abs(x-cx)
        if d<inner: continue
        f=(int(d)+y//6)%3
        c=['#E2BE94','#CFA67A','#EBCDA4'][f]
        if d>=half-0.5: c='#A97E54'
        px[x,y]=hx(c)
# dark inside of the canopy opening
for y in range(42,58):
    t=(y-34)/27; inner=int(t*9)
    for x in range(int(cx)-inner+1,int(cx)+inner):
        px[x,y]=hx('#3A2014')
# cushion
for y in range(50,56):
    for x in range(90,114):
        if ((x-cx)/11)**2+((y-56)/5)**2<=1: px[x,y]=hx('#E6CDA4' if y>51 else '#EFDAB4')
# basket: few calm bands
for y in range(54,65):
    for x in range(88,116):
        e=((x-cx)/13.5)**2
        if e>1: continue
        top=54+round(e*1.2); bot=64-round(e*1.5)
        if y<top or y>bot: continue
        if y<=top+1: c='#CE955C' if y==top else '#A87040'
        else: c='#965F33' if ((y-top-2)//3)%2==0 else '#814E29'
        if y==bot: c='#56311A'
        px[x,y]=hx(c)
# blanket
for x in range(94,106):
    d=3+((x-94)%5==0)
    for k in range(d): px[x,54+k]=hx('#DB8F84' if k<d-1 else '#B5675F')
# crow on floor
draw(crow+['......N..N......'],cc,30+56,47,flip=False) if False else None
crowrows=crow+['......N..N......']
draw(crowrows,cc,34,66,flip=True)
# contact shadows on floor
def shade(x0,x1,y0,y1,k=0.7):
    for y in range(y0,y1):
        for x in range(x0,x1):
            c=px[x,y]; px[x,y]=tuple(int(v*k) for v in c)
shade(10,40,63,66,0.62); shade(48,83,64,67,0.75); shade(46,84,48,49,0.8); shade(69,90,34,36,0.82); shade(91,113,27,29,0.78); shade(44,46,10,46,0.8); shade(48,53,66,67,0.6); shade(77,82,66,67,0.6); shade(87,117,65,67,0.62)
# lamp glow
base=img.copy().load()
for y in range(H):
    for x in range(W):
        d=((x-59)**2+(y-32)**2)**.5
        k=max(0,1-d/60)**1.6*0.55*(1 if LAMP=='on' else 0)
        r_,g_,b_=base[x,y]
        f=[1+k*0.62,1+k*0.5,1+k*0.3]; q=[r_*f[0]+k*6,g_*f[1]+k*3,b_*f[2]]; z=min(1,250/max(q)) if max(q)>250 else 1; px[x,y]=tuple(int(v*z) for v in q)
# ambient grade
dark = TIME=='night' or (CURT=='closed' and TIME!='day')
amb={'deep':(0.42,0.45,0.7),'dawn':(0.62,0.62,0.8),'morning':(1.0,0.95,0.93),'day':(1.02,0.99,0.95),'dusk':(1,1,1),'night':(0.5,0.54,0.78)}[TIME]
if TIME in ('night','deep') and LAMP=='off': amb=(0.3,0.33,0.52)
if TIME=='dusk' and LAMP=='off': amb=(0.78,0.76,0.86)
# 拉上窗帘后屋里暗一截。
# 台灯补的光按没拉窗帘时算，不因拉了窗帘就多补光，免得拉上和没拉一样亮。
amb_open=amb
if CURT=='closed': amb=tuple(a*(0.72 if TIME in ('morning','day','dusk') else 0.75) for a in amb)
lampon=LAMP=='on'
P=img.load()
for y in range(H):
    for x in range(W):
        r_,g_,b_=P[x,y]
        d=((x-59)**2+(y-32)**2)**.5
        lift=max(0,1-d/70)**0.9 if (lampon and amb_open[0]<1) else 0
        m=[a+max(0,1-o)*lift*0.85 for a,o in zip(amb,amb_open)]
        P[x,y]=(min(255,int(r_*m[0])),min(255,int(g_*m[1])),min(255,int(b_*m[2])))
# sunbeam on floor in daytime with curtains open
if TIME=='day' and CURT=='open':
    for y in range(62,90):
        for x in range(W):
            t=y-62
            if 14+t*1.1<=x<=40+t*1.6:
                r_,g_,b_=P[x,y]; P[x,y]=(min(255,int(r_*1.18)),min(255,int(g_*1.12)),min(255,int(b_*1.0)))
img.resize((W*6,H*6),Image.NEAREST).save(OUT)
