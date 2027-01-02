from pebble_key import *
FL_=tr(['.ppp.','ppypp','.ppp.','..s..','.ss..'],{'p':c_('f496aa'),'y':c_('ffd660'),'s':c_('60a058')})
def sc(c,f,p=None,ht=(),front=True,ex=()):
    W=BG.copy();A=dict(img='crow',dx=-3);A.update(c);B=dict(img='fish',dx=4);B.update(f)
    if p and not front:put(W,FL_,*p)
    actor(W,'crow',**A);actor(W,'fish',**B)
    if p and front:put(W,FL_,*p)
    for h in ht:rows(W,['r.r','rrr','.r.'],C,*h)
    for x,y,k in ex:rows(W,[k],C,x,y)
    return W
if __name__=='__main__':
    K=[sc(dict(img='crow_soft'),{},(18,12)),
    sc(dict(img='dip3',dx=0,dy=1),dict(img='fish_delight'),(20,24)),
    sc(dict(img='crow_preen'),dict(img='fish_stunned'),(20,24)),
    sc(dict(img='crow_snub'),dict(img='fish_shut',dx=1,sq=.08),(20,24),ht=[(33,10)]),
    sc(dict(img='crow_preen2'),dict(img='fish_happy',dx=-4,dy=-9),(17,13)),
    sc(dict(img='crow',sq=.07),dict(img='fish_grin',dx=2),(10,10)),
    sc(dict(img='crow_soft'),dict(img='fish_happy',dx=-2),(10,9)),
    sc(dict(img='crow_soft',dx=-1),dict(img='fish_shut',dx=-4),(12,9),ht=[(20,7),(26,11)])]
    S=Image.new('RGB',(4*430,2*293),(20,14,10))
    for i,k in enumerate(K):S.paste(k.convert('RGB').resize((420,283),0),(i%4*430,i//4*293))
    S.save('key_flower.png')
