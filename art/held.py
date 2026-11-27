from PIL import Image
exec(open('strip.py').read().split('# fish hop')[0])
def D(rows): return [r[::-1] for r in rows]       # display orientation
def pad(rows,l=3,r=3,t=3,b=1):
    w=len(rows[0])+l+r
    return [list('.'*w) for _ in range(t)]+[list('.'*l+x+'.'*r) for x in rows]+[list('.'*w) for _ in range(b)]
def put(G,pts,ch):
    for x,y in pts:
        if 0<=y<len(G) and 0<=x<len(G[0]): G[y][x]=ch
X={'R':'#E0524A','Y':'#FFE27A','L':'#A8DDF0','F':'#3A4266','E':'#F07A8E'}
CC=dict(cc,**X); FC=dict(fc,**X)
cb=D(crow+['......N..N......'])
fb=D(fish)
# crow: eye (7,6)K (8,6)W / (7,7)K (8,7)K ; blush (8,8)
c1=pad(cb)  # struggle: wings flung up, feathers
put(c1,[(16,5),(17,4),(18,3),(19,3),(20,4),(19,6),(18,7)],'o'); put(c1,[(17,5),(18,4),(19,4),(18,5),(19,5),(17,6),(18,6)],'D')
put(c1,[(1,10),(2,9),(1,11),(2,12)],'o'); put(c1,[(2,10),(2,11),(3,10),(3,11)],'D')
put(c1,[(20,9),(21,10)],'F'); put(c1,[(1,15),(2,16)],'F')
c2=pad(cb[::-1])  # play dead upside down, X eyes
put(c2,[(7,12),(8,12),(7,13),(8,13),(8,14),(7,14),(6,12),(6,13),(6,14)],'B')
put(c2,[(6,12),(8,12),(7,13),(6,14),(8,14)],'K')
c3=pad(cb)  # angry: brow + puff + mark
put(c3,[(8,8),(9,8)],'R')
put(c3,[(3,1),(4,1),(4,0),(5,1),(2,2),(3,2),(4,2)],'W'); put(c3,[(12,1),(13,1),(13,0),(14,1),(12,2),(13,2),(14,2)],'W')
put(c3,[(18,2),(17,3),(20,2),(21,3),(17,5),(18,6),(21,5),(20,6)],'R')
c4=pad(cb)  # enjoy: happy closed eye + heart
put(c4,[(7,6),(8,6),(7,7),(8,7)],'B'); put(c4,[(6,7),(7,6),(8,7)],'K'); put(c4,[(7,8),(8,8)],'P')
heart=['.EE.EE.','EEEEEEE','.EEEEE.','..EEE..','...E...']
for y,row in enumerate(heart):
    for x,ch in enumerate(row):
        if ch=='E': c4[y][14+x]='E'
c5=pad(cb,5,3)  # peck: beak jab + spark
put(c5,[(5,7)],'N'); put(c5,[(5,8),(6,8)],'.'); put(c5,[(4,7)],'o'); put(c5,[(2,5),(1,7),(2,9)],'W')
# fish: eye (13,6)K (14,6)W / (13,7)K (14,7)K ; blush (17,8); tail cols 3-7
f1=pad(fb)
tail=[r[3:8] for r in f1]
for y in range(len(f1)): f1[y][3:8]=tail[y-1] if y>0 else list('.....')
put(f1,[(1,7),(1,9)],'T')
f2=pad(fb)  # frozen: big white eye, sweat
put(f2,[(x,y) for x in range(12,15) for y in range(5,9)],'O'); put(f2,[(13,6),(14,7),(13,8)],'K')

put(f2,[(17,0),(17,1),(17,2),(17,4)],'R')
put(f2,[(20,4)],'L'); put(f2,[(19,5),(20,5),(21,5),(20,6),(19,6),(21,6)],'L')
f3=pad(fb,3,4,7)  # bubbles from mouth
for (x,y) in [(20,9),(21,5),(20,2)]: put(f3,[(x,y)],'L')
for (x,y) in [(21,6),(22,5),(21,4),(20,5)]: put(f3,[(x,y)],'L')
put(f3,[(21,5)],'.')
f4=pad(fb)  # shy: closed eyes + big blush
put(f4,[(13,6),(14,6),(13,7),(14,7)],'O'); put(f4,[(12,7),(13,6),(14,7)],'K')
put(f4,[(15,8),(16,8),(17,8),(16,9),(15,9)],'E')
f5=pad(fb,3,3,5)  # dizzy: swirl eye + stars
put(f5,[(13,8),(14,8),(13,9),(14,9)],'K'); put(f5,[(14,8)],'W')
for (cx,cy) in [(9,2),(14,0),(19,2)]:
    put(f5,[(cx,cy),(cx-1,cy),(cx+1,cy),(cx,cy-1),(cx,cy+1)],'Y')
def cellh(G,cols):
    rows=[''.join(r) for r in G]
    s=spr(rows,cols,False)
    im=Image.new('RGB',(32,32),hx('#5E3B27')); p=im.load()
    for x in range(32):
        for y in range(28,32): p[x,y]=hx('#7B4F33')
    im.paste(s,(16-s.width//2,6),s)
    return im
cells=[(c1,CC),(c2,CC),(c3,CC),(c4,CC),(c5,CC),(f1,FC),(f2,FC),(f3,FC),(f4,FC),(f5,FC)]
S=7;out=Image.new('RGB',(5*32*S+60,2*32*S+30),hx('#2A1A10'))
for i,(G,cl) in enumerate(cells):
    out.paste(cellh(G,cl).resize((32*S,32*S),Image.NEAREST),(10+(i%5)*(32*S+10),10+(i//5)*(32*S+10)))
out.save('held_states.png')
