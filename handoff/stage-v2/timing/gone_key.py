from fx import *
from gramo import gram,NOTE
def sc(c,f,g=None,dt=None,notes=(),ht=None):
    W=BG.copy();A=dict(img='crow_soft',dx=-5);A.update(c);B=dict(img='fish_happy',dx=5);B.update(f)
    if g is not None:put(W,gram(g,False),12,1)
    if dt is not None:dust(W,dt,gram(0,False),12,1)
    actor(W,'crow',**A);actor(W,'fish',**B)
    for n in notes:put(W,NOTE,*n)
    if ht:rows(W,['r.r','rrr','.r.'],C,*ht)
    return W
if __name__=='__main__':
    K=[sc({},{},0,notes=[(8,4),(35,6)]),
    sc(dict(sq=.08),dict(sq=.1),dt=.45),
    sc({},{}),
    sc(dict(img='crow'),dict(sq=.1)),
    sc(dict(img='crow_tilt'),dict(img='fish_stunned')),
    sc(dict(img='crow'),dict(img='fish')),
    sc(dict(img='crow'),dict(img='fish_happy',dx=3,sq=.1),notes=[(25,9)]),
    sc(dict(img='crow_soft',dx=-1),dict(img='fish_happy',dx=0),notes=[(23,7),(30,4)])]
    S=Image.new('RGB',(4*430,2*293),(20,14,10))
    for i,k in enumerate(K):S.paste(k.convert('RGB').resize((420,283),0),(i%4*430,i//4*293))
    S.save('key_gone.png')
