from fx import *
c_=lambda h:tuple(int(h[i:i+2],16) for i in(0,2,4))+(255,)
NP={'o':c_('4a2d1c'),'x':c_('d09a58'),'y':c_('9a6535'),'h':c_('f2cf98'),'k':c_('b5524a'),'l':c_('e08a78'),'m':c_('8e3e38')}
def mk(r):
    im=Image.new('RGBA',(max(map(len,r)),len(r)))
    for y,l in enumerate(r):
        for x,ch in enumerate(l):
            if ch!='.':im.putpixel((x,y),NP[ch])
    return im
NUT=mk(['.ooo.','oxhxo','oxxxo','oyxyo','.ooo.'])
HL=mk(['oyyyo','oyxyo','.ooo.']);HR=mk(['.ooo.','oxhxo','oxxxo','o.o.o'])
KW=mk(['.ooo.','oklko','okkko','omkmo','.ooo.']);KN=mk(['.oo','olo','oko','.oo']);KF=KN.transpose(Image.FLIP_LEFT_RIGHT)
def sc(c,f,things):
    W=BG.copy()
    C=dict(img='crow',dx=-3);C.update(c);Fh=dict(img='fish',dx=4);Fh.update(f)
    for t in things:
        if t[0]=='b':put(W,*t[1:])
    actor(W,'crow',**C);actor(W,'fish',**Fh)
    for t in things:
        if t[0]=='f':put(W,*t[1:])
        if t[0]=='p':rows(W,[t[1]],C0,t[2],t[3])
        if t[0]=='h':rows(W,['r.r','rrr','.r.'],C0,t[1],t[2])
    return W
C0=C
if __name__=='__main__':
    K=[
    sc({},dict(img='fish_delight'),[('b',NUT,20,24)]),
    sc(dict(img='dip3',dx=0,dy=1),{},[('b',NUT,20,24),('p','w',21,20),('p','w',25,21)]),
    sc(dict(img='crow_tilt'),{},[('b',NUT,20,24)]),
    sc(dict(img='dip3',dx=0,dy=1),dict(img='fish_stunned',sq=.14),[('b',KW,20,24),('f',HL,19,15),('f',HR,28,12),('p','w',25,17),('p','w',35,15),('p','w',30,9)]),
    sc(dict(img='crow',dx=3),dict(img='fish_stunned'),[('b',KW,20,24),('b',HL,1,27),('b',HR,39,26)]),
    sc(dict(img='crow_soft',dx=1),dict(img='fish_grin',dy=-2),[('b',KW,20,24),('b',HL,1,27),('b',HR,39,26)]),
    sc(dict(img='dip3',dx=-1,dy=1),dict(img='fish_shut',dx=1),[('b',HL,1,27),('b',KN,19,23),('b',KF,24,23),('b',HR,39,26)]),
    sc(dict(img='crow_happy'),dict(img='fish_happy'),[('b',HL,1,27),('b',HR,39,26),('h',35,10)]),
    ]
    S=Image.new('RGB',(4*430,2*293),(20,14,10))
    for i,k in enumerate(K):S.paste(k.convert('RGB').resize((420,283),0),(i%4*430,i//4*293))
    S.save('key_peanut.png')
