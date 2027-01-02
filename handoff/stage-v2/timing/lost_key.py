from emo_key import *
from flower_key import FL_
from sequin_key import tr,G
RAW=tr(['.a.','aWa','.a.'],G)
P=lambda im,x,y:(lambda W:put(W,im,x,y))
D=lambda im,x,y,t:(lambda W:dust(W,t,im,x,y))
if __name__=='__main__':
    A=[
    sc({},dict(img='fish_delight'),post=P(RAW,19,16)),
    sc(dict(img='crow_happy'),dict(img='fish_stunned'),pre=D(RAW,19,16,.45)),
    sc(dict(img='dip3',dx=0,dy=1),dict(img='fish')),
    sc(dict(img='crow_puff',dy=-3),dict(img='fish'),[('exclaim','crow')]),
    sc(dict(img='crow',dx=-4,flip=True),dict(img='fish_sly',dx=3)),
    sc(dict(img='crow_shut',sq=-.05),dict(img='fish_grin',dy=-2),[('sweat','crow',3)])]
    B=[
    sc(dict(img='crow_soft'),dict(img='fish_happy',dx=-3),post=P(FL_,10,8)),
    sc(dict(img='crow_soft'),dict(img='fish_happy',dx=-3),pre=D(FL_,10,8,.5)),
    sc(dict(img='crow',sq=-.05),dict(img='fish',dx=-3),[('question','crow')]),
    sc(dict(img='crow_sulk',sq=.05),dict(img='fish',dx=-1)),
    sc(dict(img='crow_sulk'),dict(img='fish_delight',dx=-8,dy=-15)),
    sc(dict(img='crow_soft',sq=.07),dict(img='fish_happy',dx=-16,dy=-13),post=H(26,8))]
    for n,L in(('key_lost_mouth',A),('key_lost_flower',B)):
        S=Image.new('RGB',(3*430,2*293),(20,14,10))
        for i,k in enumerate(L):S.paste(k.convert('RGB').resize((420,283),0),(i%3*430,i//3*293))
        S.save(n+'.png')
