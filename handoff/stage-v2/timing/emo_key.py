from fx import *
from gramo import gram,NOTE
PU=Image.open(F+'pudding_2_o.png').convert('RGBA')
def sc(c,f,em=(),pre=None,post=None):
    W=BG.copy();A=dict(img='crow',dx=-3,dy=0);A.update(c);B=dict(img='fish',dx=4,dy=0);B.update(f)
    if pre:pre(W)
    actor(W,'crow',**A);actor(W,'fish',**B)
    if post:post(W)
    for n,w,*o in em:
        q=A if w=='crow' else B;emo(W,n,w,q['dx'],q['dy'],*(o or ()))
    return W
def fea(W):
    for vx,vy in((-7,-5),(-3,-8),(3,-8),(7,-5)):rows(W,['b'],C,11+vx*1.2,13+vy)
def note(*p):
    return lambda W:[put(W,NOTE,*q) for q in p]
def H(x,y):return lambda W:rows(W,['r.r','rrr','.r.'],C,x,y)
if __name__=='__main__':
    K=[
    sc({},dict(img='fish_happy',sq=.1),pre=lambda W:dust(W,.55,PU,19,23)),
    sc({},dict(img='fish_stunned',dx=5,dy=-4),[('exclaim','fish')]),
    sc({},dict(img='fish_sly',dx=3)),
    sc(dict(img='crow',dx=-5,sq=-.05),dict(img='fish_sly',dx=0),[('sweat','crow',3)]),
    sc(dict(img='crow_puff',dx=-4,dy=-3),dict(img='fish_stunned',dx=2),pre=fea),
    sc(dict(img='crow_snub',dx=-4),dict(img='fish',dx=2)),
    sc(dict(img='crow_snub',dx=-4),dict(img='fish_happy',dx=-7)),
    sc(dict(img='crow_soft',dx=-4),dict(img='fish_happy',dx=-7),post=H(19,8))]
    G=[
    sc(dict(img='crow_soft',dx=-5,sq=.08),dict(img='fish_happy',dx=5,sq=.1),pre=lambda W:dust(W,.45,gram(0,False),12,1)),
    sc(dict(img='crow_soft',dx=-5),dict(img='fish_happy',dx=5)),
    sc(dict(img='crow_puff',dx=-6,dy=-3),dict(img='fish_happy',dx=5,sq=.1),[('exclaim','crow')]),
    sc(dict(img='crow',dx=-5),dict(img='fish_stunned',dx=5)),
    sc(dict(img='crow_tilt',dx=-4),dict(img='fish',dx=5),[('question','crow')]),
    sc(dict(img='crow',dx=-5),dict(img='fish',dx=5)),
    sc(dict(img='crow',dx=-5),dict(img='fish_happy',dx=3,sq=.1),post=note((25,9))),
    sc(dict(img='crow_soft',dx=-4),dict(img='fish_happy',dx=-7),post=note((27,6),(20,4)))]
    for n,L in(('key_blame',K),('key_gone',G)):
        S=Image.new('RGB',(4*430,2*293),(20,14,10))
        for i,k in enumerate(L):S.paste(k.convert('RGB').resize((420,283),0),(i%4*430,i//4*293))
        S.save(n+'.png')
