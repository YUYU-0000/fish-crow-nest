from emo_key import *
import json
_h=json.load(open('/home/claude/nest-lib/hat.json'));c_=lambda s:tuple(int(s[i:i+2],16) for i in(0,2,4))+(255,)
_p=dict(R=c_('D8333A'),r=c_('A8222C'),Y=c_('FFFFFF'),y=c_('DDE3EC'))
def mkh(r,o):
    im=Image.new('RGBA',(16,len(r)))
    for y,l in enumerate(r):
        for x,ch in enumerate(l):
            if ch!='.':im.putpixel((x,y),c_(o) if ch=='o' else _p[ch])
    return im
HC=mkh(_h['CHAT'],'0B0C12');HCP=HC.transpose(Image.FLIP_LEFT_RIGHT);HF=mkh(_h['FHAT'],'5A2A1E');HT=mkh(_h['FHAT_T'],'5A2A1E')
OFF=dict(crow_tilt=(1,-4),crow_peck=(1,-5),crow_preen2=(0,-4))
def hat(W,who,q,im=None,dx=0,dy=0):
    # 跟着头顶走
    bx,by=(14,27) if who=='crow' else (32,28);H=spr(q['img']).height;h=max(3,round(H*(1-q.get('sq',0))))
    ox,oy=OFF.get(q['img'],(0,-5));im=im or (HC if who=='crow' else HF)
    put(W,im,round(bx+q['dx'])-8+ox+dx,round(by+q.get('dy',0)-h)+oy+dy)
def scn(c,f,hc=None,hf=None,em=(),post=None):
    W=BG.copy();A=dict(img='crow',dx=-3,dy=0,sq=0);A.update(c);B=dict(img='fish',dx=4,dy=0,sq=0);B.update(f)
    actor(W,'crow',**A);actor(W,'fish',**B)
    if hc is not None:hat(W,'crow',A,*hc)
    if hf is not None:hat(W,'fish',B,*hf)
    if post:post(W)
    for n,w,*o in em:
        q=A if w=='crow' else B;emo(W,n,w,q['dx'],q['dy']-5,*(o or ()))
    return W
if __name__=='__main__':
    B_=lambda dx,dy=0:(HC,0+dx,dy)
    L=[
    scn(dict(img='crow_tilt'),dict(img='fish_delight'),(HC,3,-10),(HF,-2,-9)),
    scn(dict(img='crow',sq=0),dict(img='fish_stunned',sq=.1),(HC,7,2),(HT,-1,0)),
    scn(dict(img='crow_shut'),dict(img='fish_grin',dy=-2),(HC,7,2),(HT,-1,0)),
    scn(dict(img='crow',sq=-.05),dict(img='fish_happy',dx=1,dy=-6),(HC,2,-6),(HT,-1,0)),
    scn(dict(img='crow'),dict(img='fish_happy',dx=1),(HC,),(HF,)),
    scn(dict(img='crow_soft',dx=-3),dict(img='fish_happy',dx=-4),(HC,),(HF,),post=H(20,5)),
    scn(dict(img='crow_shut',sq=.1),dict(img='fish_shut',sq=.12),(HC,),(HF,)),
    scn(dict(img='crow_shut'),dict(img='fish_shut'),post=lambda W:(dust(W,.4,HC,3,8),dust(W,.4,HF,28,12))),
    scn(dict(img='crow_puff'),dict(img='fish_grin',dy=-2)),
    ]
    S=Image.new('RGB',(3*430,3*293),(20,14,10))
    for i,k in enumerate(L):S.paste(k.convert('RGB').resize((420,283),0),(i%3*430,i//3*293))
    S.save('key_hat.png')
