from pebble_key import *
PU=Image.open(F+'pudding_2_o.png').convert('RGBA')
def stars(W,x,y,r):
    for a in range(5):
        q=a*1.256+.3;rows(W,['y'if a%2 else 'w'],C,x+math.cos(q)*r,y+math.sin(q)*r*.8)
def sc(c,f,pud=False,st=0,ht=None,fea=0):
    W=BG.copy();A=dict(img='crow',dx=-3);A.update(c);B=dict(img='fish',dx=4);B.update(f)
    if pud:put(W,PU,19,23)
    if st:stars(W,22,20,st)
    if fea:
        for vx,vy in((-7,-5),(-3,-8),(3,-8),(7,-5)):rows(W,['b'],C,11+vx*1.2,15+vy)
    actor(W,'crow',**A);actor(W,'fish',**B)
    if ht:rows(W,['r.r','rrr','.r.'],C,*ht)
    return W
if __name__=='__main__':
    K=[sc(dict(img='crow_soft'),dict(img='fish_shut',dx=1),True),
    sc(dict(img='crow_soft'),dict(img='fish_shut',dx=1),st=5),
    sc(dict(img='crow'),dict(img='fish_happy',dx=3,sq=.1)),
    sc(dict(img='crow_tilt'),dict(img='fish_stunned')),
    sc(dict(img='crow'),dict(img='fish_sly',dx=3)),
    sc(dict(img='crow_puff',dy=-3),dict(img='fish_sly',dx=3),fea=1),
    sc(dict(img='crow_snub'),dict(img='fish')),
    sc(dict(img='crow_snub'),dict(img='fish_happy',dx=-4),ht=(24,9))]
    S=Image.new('RGB',(4*430,2*293),(20,14,10))
    for i,k in enumerate(K):S.paste(k.convert('RGB').resize((420,283),0),(i%4*430,i//4*293))
    S.save('key_blame.png')
