from PIL import Image
def hx(h):h=h.lstrip('#');return tuple(int(h[i:i+2],16) for i in (0,2,4))
fish=['....oooo........','...oHHOOo....oo.','..oHOOOOOo..oTTo','.oOOWKOOOOo.oTTo','.oOOKKOOOOOoTTo.','oPOOOOOOOOOOTo..','oOOOOOOOOOOOTo..','.oBBBOOOOOSoTTo.','..oBBOOOSSo.oTTo','...oooSSoo...oo.','.....ooo........']
fc={'o':'#5A2A1E','O':'#F28A3A','H':'#FFD3A0','W':'#FFFFFF','K':'#1C1C28','P':'#F49AA0','B':'#FFB36B','S':'#D9662A','T':'#FBC08A','N':'#5A2A1E'}
crow=['........oooo....','.......oBBBBo...','......oBHBBBBo..','......oBBBWKBooo','......oBBBKKBNNo','.....oBBBBPBBoo.','....oBBBBBBBBo..','..ooBBBBBBBBBo..','.oBBBDDDDBBBBo..','oBBBDDDDDDBBBo..','oBBDDDDDDBBBo...','.oBBBBBBBBBo....','...oooooooo.....']
cc={'o':'#0B0C12','B':'#2A2E46','H':'#59638C','W':'#FFFFFF','K':'#0B0C12','N':'#7A7F92','D':'#3A4266','P':'#E89AA8'}
def draw(px,rows,cols,ox,oy,flip=False):
    for r,row in enumerate(rows):
        L=len(row)
        for c,ch in enumerate(row):
            if ch in cols:
                x=ox+(L-1-c if flip else c); y=oy+r
                if 0<=x<W and 0<=y<H: px[x,y]=hx(cols[ch])
# fish: tail wag + little feet
def fish_frame(i):
    rows=list(fish)
    if i%2:  # tail tilt: shift tail cols 1px down
        rows=[r[:11]+(fish[k-1][11:] if k>0 else '.....') for k,r in enumerate(fish)]
    feet=['....N....N......','.....N..N.......','......NN........','.....N..N.......'][i]
    return rows+[feet]
def crow_frame(i):
    rows=list(crow)
    if i in (1,3):  # head bob forward
        rows=['.'+r[:-1] if k<6 else r for k,r in enumerate(rows)]
    feet=['.....N....N.....','......N..N......','.......NN.......','......N..N......'][i]
    return rows+[feet,feet.replace('N','.')]
W,H=140,40
frames=[]
for t in range(56):
    img=Image.new('RGB',(W,H),hx('#F3E6D2')); px=img.load()
    for x in range(W):
        for y in range(30,H): px[x,y]=hx('#C99A6B' if (x//10+y//5)%2 else '#BF8F60')
        px[x,30]=hx('#8E6440')
    i=t%4; bob=1 if i in(1,3) else 0
    fx=(t*2)%(W+40)-20
    draw(px,fish_frame(i),fc,fx,30-12-bob,flip=True)
    cx=fx-22
    draw(px,crow_frame(i),cc,cx,30-15+ (1-bob),flip=False)
    frames.append(img.resize((W*5,H*5),Image.NEAREST))
frames[0].save('walk.gif',save_all=True,append_images=frames[1:],duration=110,loop=0)
