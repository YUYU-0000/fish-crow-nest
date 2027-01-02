from lost_key import *
GR=gram(0,False)
if __name__=='__main__':
    L=[
    sc(dict(img='crow_soft'),dict(img='fish_shut',dx=1,dy=-1),pre=P(PU,19,23)),
    sc(dict(img='crow'),dict(img='fish_shut',dx=1,dy=-1),pre=lambda W:pop(W,.3,22,25)),
    sc(dict(img='crow',dy=-2),dict(img='fish_stunned',dx=5,dy=-4),[('exclaim','fish')]),
    sc(dict(img='crow_tilt'),dict(img='fish_delight',dx=5),pre=P(GR,12,-15)),
    sc(dict(img='crow_puff',dx=-5,dy=-3),dict(img='fish_stunned',dx=5,dy=-4),pre=P(GR,12,1)),
    sc(dict(img='crow_soft',dx=-5,sq=.08),dict(img='fish_happy',dx=5,sq=.1),pre=P(GR,12,1),post=note((7,5),(35,6)))]
    S=Image.new('RGB',(3*430,2*293),(20,14,10))
    for i,k in enumerate(L):S.paste(k.convert('RGB').resize((420,283),0),(i%3*430,i//3*293))
    S.save('key_switch.png')
