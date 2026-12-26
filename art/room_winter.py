# 冬天小屋背景，家具位置和高度跟原房间完全一样，只换颜色和窗外，墙换成深一点的冷色原木，窗外雪地和松树，窗帘换成暖红，杯子里是热可可，窝里铺一块格子毯
import os
from PIL import Image

def winter_room(time='day',lamp='on',curt='open'):
    src=open('room.py').read()
    swaps={
        # 墙板
        "'#5E3B27' if p%2 else '#66412B'":"'#4A3328' if p%2 else '#52392C'",
        "'#5A3824' if p%2 else '#613D28'":"'#463026' if p%2 else '#4D3529'",
        "c='#47291A'":"c='#33231B'",
        "'#6E4A32' if p%2 else '#75503A'":"'#5C4335' if p%2 else '#63493A'",
        # 窗帘
        "['#C9AE84','#E2C9A2','#EDD8B4','#D8BE94']":"['#8E3530','#A8433A','#B9524A','#9C3B35']",
        "['#BFA478','#D8BE94','#E2C9A2','#CDB48A']":"['#80302B','#9C3B35','#A8433A','#8E3530']",
        "rect(tx-1,24,tx+1,26,'#B85C4C')":"rect(tx-1,24,tx+1,26,'#E9C46A')",
        # 白天天空换成灰蓝的雪天，去掉太阳
        "'day':(hx('#6FB8E8'),hx('#CDEBF6'))":"'day':(hx('#A9BBD0'),hx('#E2E9F1'))",
        "            if (x-36)**2+(y-13)**2<=5: px[x,y]=hx('#FFF2A8')":"            pass",
        # 窗外远山盖雪
        "'day':('#8DB89A','#76A486')":"'day':('#EEF3F8','#D2DCE8')",
        "'night':('#2A3058','#1E2346')":"'night':('#8890B0','#6E7698')",
        "'day':'#5E9070'":"'day':'#E4EBF2'",
        "'night':'#161A36'":"'night':'#5E6688'",
        # 杯子换成热可可
        "rect(51,39,53,40,'#7A4A2A')":"rect(51,39,53,40,'#6A3A22'); px[52,39]=hx('#FFF6EE')",
        # 窝里的毯子换成红绿格子
        "for k in range(d): px[x,54+k]=hx('#E8B4B0' if k<d-1 else '#C98C88')":"for k in range(d): px[x,54+k]=hx(('#E9D8B8' if (x%3==0 or k==1) else ('#B8483F' if (x//3)%2 else '#4E7A5A')) if k<d-1 else '#7A3A32')",
    }
    # 只要背景，不画两只
    swaps["draw(crowrows,cc,34,66,flip=True)"]=""
    swaps["draw(fish,fc,bx-8,by-4,flip=True)"]=""
    for a,b in swaps.items():
        assert a in src, a
        src=src.replace(a,b)
    # 窗外加几棵小松树，带雪帽，画在窗框之前
    pines='''
for (tx_,base) in [(13,40),(19,39),(31,40),(36,39)]:
    for k in range(6):
        w=k//2
        for x in range(tx_-w,tx_+w+1):
            y=base-6+k
            if 10<=x<40 and 10<=y<40: px[x,y]=hx('#2F5A44' if (x+k)%3 else '#3A6A50')
    px[tx_,base-6]=hx('#F2F6FA'); px[tx_-1,base-4]=hx('#F2F6FA'); px[tx_+1,base-4]=hx('#F2F6FA')
    if 10<=tx_<40: px[tx_,base]=hx('#5A3E2C')
'''
    flakes='''
import random as _rs; _rs.seed(5)
for _ in range(22):
    fx_,fy_=_rs.randint(10,39),_rs.randint(10,30)
    if not (24<=fx_<26 or 24<=fy_<26): px[fx_,fy_]=hx('#FFFFFF')
for x in list(range(10,24))+list(range(26,40)):
    h_=1+((x*5)%3==0)
    for y in range(24-h_,24): px[x,y]=hx('#F2F6FA')
'''
    src=src.replace("rect(24,10,26,40,'#4A2E1C')",pines+flakes+"rect(24,10,26,40,'#4A2E1C')")
    os.environ.update(TIME=time,LAMP=lamp,CURT=curt,OUT='/tmp/_rw.png')
    g={}; exec(src,g)
    img=g['img']; p=img.load(); hx=g['hx']
    return img

if __name__=='__main__':
    os.makedirs('preview',exist_ok=True)
    a=winter_room('day'); b=winter_room('night')
    out=Image.new('RGB',(120*5*2+10,90*5),(0,0,0))
    out.paste(a.resize((600,450),Image.NEAREST),(0,0)); out.paste(b.resize((600,450),Image.NEAREST),(610,0))
    out.save('preview/room_winter.png')
