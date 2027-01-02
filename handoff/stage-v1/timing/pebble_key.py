from sequin_key import *
c_=lambda h:tuple(int(h[i:i+2],16) for i in(0,2,4))+(255,)
PB=tr(['..kk.','.kghk','kggdk','.kkk.'],{'k':c_('343038'),'g':c_('c4beb8'),'h':c_('e8e4de'),'d':c_('8c8682')})
PR=[PB,PB.transpose(Image.ROTATE_90),PB.transpose(Image.ROTATE_180),PB.transpose(Image.ROTATE_270)]
def sc(c,f,p=None,r=0,front=True,ht=None,ex=()):
    W=BG.copy();A=dict(img='crow',dx=-3);A.update(c);B=dict(img='fish',dx=4);B.update(f)
    if p and not front:put(W,PR[r],*p)
    actor(W,'crow',**A);actor(W,'fish',**B)
    if p and front:put(W,PR[r],*p)
    for x,y,k in ex:rows(W,[k],C,x,y)
    if ht:rows(W,['r.r','rrr','.r.'],C,*ht)
    return W
if __name__=='__main__':
    K=[sc({},{},(18,15)),
    sc(dict(img='crow_happy'),dict(img='fish'),(20,25)),
    sc(dict(img='crow'),dict(img='fish_push',dx=-1),(15,25),1),
    sc(dict(img='crow_puff',dy=-2),dict(img='fish_stunned'),(5,25),2),
    sc(dict(img='crow',dx=-6,dy=-2,flip=True),dict(img='fish_stunned'),None,ex=((9,28,'d'),(11,27,'d'))),
    sc(dict(img='crow',dx=-3),dict(img='fish_sly'),(18,15)),
    sc(dict(img='dip2',dx=2,dy=-3),dict(img='fish_grin',dy=-2),(13,25)),
    sc(dict(img='crow_soft',dx=2,dy=-3),dict(img='fish_happy',dx=1),(13,25),ht=(25,7))]
    S=Image.new('RGB',(4*430,2*293),(20,14,10))
    for i,k in enumerate(K):S.paste(k.convert('RGB').resize((420,283),0),(i%4*430,i//4*293))
    S.save('key_pebble.png')
