import functools,http.server,threading,base64,io,os,math
from PIL import Image
N='/home/claude/yuyu-0000/fish-crow-nest/';F='/home/claude/fox-cabin/assets/'
if not os.path.exists('bg.png'):
    from playwright.sync_api import sync_playwright
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(s,*a):pass
    v=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=N));threading.Thread(target=v.serve_forever,daemon=True).start()
    src=open(N+'src/ui_wardrobe_stage.js').read().replace("  function draw() {","  window.__bg=stageBg;\n  function draw() {",1)
    with sync_playwright() as p:
        b=p.chromium.launch();pg=b.new_page();pg.route('**/ui_wardrobe_stage.js*',lambda r:r.fulfill(body=src,content_type='text/javascript'))
        pg.goto(f'http://127.0.0.1:{v.server_address[1]}/index.html');pg.wait_for_timeout(1000)
        open('bg.png','wb').write(base64.b64decode(pg.evaluate("()=>window.__bg.toDataURL()").split(',')[1]))
BG=Image.open('bg.png').convert('RGBA')
_c={}
# 低头三档，轮廓只有一格
_H="""........oooo....
.......oBBBBo...
......oBCBBBBo..
......oBBBWoBooo
......oBBBooBggo
.....oBBBBPBBoo.""".split("\n")
_T=[None,"""....oBBBBBBBBo..
..ooBBBBBBBBBo..
.oBBDDDDBBBBBo..
oBBDDDDDDBBBBo..
.oBBBBBBBBBBo...
..oooooooooo....
......g..g......""","""..oBBBBBBBBBBo..
.oBBBDDDDBBBBo..
oBBDDDDDDBBBBo..
.oBBBBBBBBBBo...
..oooooooooo....
......g..g......""",""".oBBBDDDDBBBBo..
oBBDDDDDDBBBBo..
.oBBBBBBBBBBo...
..oooooooooo....
......g..g......"""]
def _dip(n):
    im=Image.open(N+'assets/crow.png').convert('RGBA')
    if not n:return im
    P={'o':(8,0),'B':(8,1),'C':(8,2),'W':(10,3),'g':(13,4),'P':(10,5),'D':(6,9)};R=_H+_T[n].split("\n");o=Image.new('RGBA',(16,len(R)))
    if n==2:R[5]='...oooBBBBPBBoo.'
    if n==3:R[4]='...oooBBBBooBggo';R[5]='..oBBBBBBBPBBoo.'
    for y,l in enumerate(R):
        assert len(l)==16,l
        for x,ch in enumerate(l):
            if ch!='.':o.putpixel((x,y),im.getpixel(P[ch]))
    return o
for _n in range(4):_c['dip%d'%_n]=_dip(_n)
def dip(c,k,dx=3):
    c.update(img='dip%d'%min(3,int(k*3+.5)),sq=0,dy=round(k));c['dx']+=dx*k
def spr(n):
    if n not in _c:_c[n]=Image.open(N+'assets/'+n+'.png').convert('RGBA')
    return _c[n]
def squash(im,w,h):
    def idx(n,m,at):
        c=int(n*at);d=m-n
        if d<=0:
            k=-d;s=max(1,c-k//2);return [i for i in range(n) if not s<=i<s+k]
        return list(range(c))+[c]*d+list(range(c,n))
    X=idx(im.width,w,.45);Y=idx(im.height,h,.62);o=Image.new('RGBA',(len(X),len(Y)))
    for y,sy in enumerate(Y):
        for x,sx in enumerate(X):o.putpixel((x,y),im.getpixel((sx,sy)))
    return o
def edge(s):
    body={(0x2a,0x2e,0x46),_c['dip0'].getpixel((6,9))[:3],(0x59,0x63,0x8c)};o=s.copy()
    for y in range(s.height):
        for x in range(s.width):
            p=s.getpixel((x,y))
            if p[3] and p[:3] in body and any(not(0<=x+a<s.width and 0<=y+b<s.height) or s.getpixel((x+a,y+b))[3]==0 for a,b in((1,0),(-1,0),(0,1),(0,-1))):o.putpixel((x,y),(0x0b,0x0c,0x12,255))
    return o
def actor(W,who,img,dx=0,dy=0,sq=0,flip=False):
    im=spr(img);bx,by=(6,27) if who=='crow' else (24,28)
    w=max(3,round(im.width*(1+sq*.8)));h=max(3,round(im.height*(1-sq)));ox=9 if img=='crow_puff' else 8
    ax=bx+8+dx;s=squash(im,w,h)
    if who=='crow' and sq:s=edge(s)
    if flip:s=s.transpose(Image.FLIP_LEFT_RIGHT)
    put(W,s,round(ax-ox*w/im.width),round(by+dy-h))
def rows(W,r,pal,x,y):
    x,y=round(x),round(y)
    for j,l in enumerate(r):
        for i,c in enumerate(l):
            if c!='.' and 0<=x+i<W.width and 0<=y+j<W.height:W.putpixel((x+i,y+j),pal[c])
def put(W,im,x,y):
    T=Image.new('RGBA',(W.width+80,W.height+80));T.alpha_composite(im,(round(x)+40,round(y)+40));W.alpha_composite(T.crop((40,40,40+W.width,40+W.height)))
def save(frames,fps,path,sc=12):
    ims=[f.convert('RGB').resize((f.width*sc,f.height*sc),0) for f in frames]
    bgc={c for _,c in BG.convert('RGB').getcolors(9999)};col=set()
    for f in frames:col|={c for _,c in f.convert('RGB').getcolors(9999)}
    sp=sorted(col-bgc);q=BG.convert('RGB').quantize(255-len(sp),method=Image.Quantize.MEDIANCUT,kmeans=3);p=q.getpalette()
    col=sp+sorted({tuple(p[k*3:k*3+3]) for _,k in q.getcolors()})
    print('colors',len(col))
    P=Image.new('P',(1,1));P.putpalette((sum((list(c) for c in col),[])+[0]*768)[:768])
    q=[i.quantize(palette=P,dither=0) for i in ims]
    q[0].save(path,save_all=True,append_images=q[1:],duration=round(1000/fps),loop=0,optimize=False,disposal=1)

# 坐着，爪子收起来
for _n in('crow','crow_soft','crow_shut','crow_happy'):_c['sit_'+_n]=spr(_n).crop((0,0,16,13))
