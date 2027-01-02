from fx import *
G={'a':(0xf6,0xc4,0x5c,255),'W':(255,255,255,255)}
def tr(r,pal):
    im=Image.new('RGBA',(len(r[0]),len(r)))
    for y,l in enumerate(r):
        for x,ch in enumerate(l):
            if ch!='.':im.putpixel((x,y),pal[ch])
    return im
SQ=ol(tr(['.a.','aWa','.a.'],G))
def glint(W,x,y,n):
    for i in range(1,n+1):
        for dx,dy in((i,0),(-i,0),(0,i),(0,-i)):rows(W,['w' if i<n else 'y'],C,x+dx*1,y+dy)
def sc(c,f,sx,sy,gl=0,ht=None,front=True):
    W=BG.copy();A=dict(img='crow',dx=-3);A.update(c);B=dict(img='fish',dx=4);B.update(f)
    if not front:put(W,SQ,sx,sy)
    actor(W,'crow',**A);actor(W,'fish',**B)
    if front:put(W,SQ,sx,sy)
    if gl:glint(W,sx+2,sy+2,gl);put(W,SQ,sx,sy)
    if ht:rows(W,['r.r','rrr','.r.'],C,*ht)
    return W
if __name__=='__main__':
    K=[sc({},{},17,15),
    sc(dict(img='dip3',dx=0,dy=1),dict(img='fish'),19,23),
    sc({},dict(img='fish_delight',dy=-3),20,24,4),
    sc(dict(img='crow'),dict(img='fish_push',dx=-1),18,24),
    sc(dict(img='dip3',dx=1,dy=1),dict(img='fish_stunned'),22,24),
    sc(dict(img='dip3',dx=0,dy=1),dict(img='fish_push',dx=0),21,10,3),
    sc(dict(img='crow'),dict(img='fish_stunned',sq=.1),32,14),
    sc(dict(img='crow_snub'),dict(img='fish_happy'),32,13,3,(39,7))]
    S=Image.new('RGB',(4*430,2*293),(20,14,10))
    for i,k in enumerate(K):S.paste(k.convert('RGB').resize((420,283),0),(i%4*430,i//4*293))
    S.save('key_sequin.png')
