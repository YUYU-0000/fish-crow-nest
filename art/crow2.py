exec(open('strip.py').read().split('# animated loop')[0])
body=crow  # 13 rows, no feet
h=len(body)
def crow_lean(lean,feet):
    rows=['..'+r+'..' for r in body]+['....'+'.'*16]
    im=spr(rows,cc,True)
    up=im.resize((im.width*8,im.height*8),Image.NEAREST)
    up=up.rotate(lean*1.5,resample=Image.NEAREST,center=(up.width//2,up.height-8))
    im=up.resize((im.width,im.height),Image.NEAREST)
    fr=spr(['..'+feet+'..'],cc,True)
    out=Image.new('RGBA',(im.width,im.height+1),(0,0,0,0))
    out.paste(im,(0,0),im); out.paste(fr,(0,im.height-1),fr)
    return out
def crow_sq(mode,feet):
    rows=['..'+r+'..' for r in body]
    if mode=='sq':   # drop a belly row, widen by duplicating middle column
        rows=rows[:9]+rows[10:]
    elif mode=='st': # duplicate a belly row
        rows=rows[:9]+[rows[9]]+rows[9:]
    rows=rows+['..'+feet+'..']
    return spr(rows,cc,True)
def _old(lean,feet):
    w=len(body[0])+4
    rows=[]
    for r,row in enumerate(body):
        s=round(lean*(h-1-r)/(h-1))
        rows.append(('..'+row+'..')[2-s:2-s+w] if s else '..'+row+'..')
    rows.append('..'+feet+'..')
    return spr(rows,cc,True)
F_BOTH='......N..N......'; F_L='......N.........'; F_R='.........N......'
walk=[('sq',F_BOTH,0),('st',F_L,1),('n',F_L,1),('n',F_BOTH,0),('sq',F_BOTH,0),('st',F_R,1),('n',F_R,1),('n',F_BOTH,0)]
C0=crow_lean(0,F_BOTH)
frames=[]
for loop in range(3):
    for k in range(16):
        sx,ft,b=walk[k%8]
        frames.append(cell(crow_sq(sx,ft),1,1,b))
    for rep in range(2):
        for fi in [0,0,1,2,2,3,4,5,5]:
            sx,sy,l=fh[fi]; frames.append(cell(C0,sx,sy,l))
big=[f.resize((CW*10,CH*10),Image.NEAREST) for f in frames]
big[0].save('crow_walk.gif',save_all=True,append_images=big[1:],duration=85,loop=0)
import os,shutil
shutil.rmtree('fr2',ignore_errors=True);os.makedirs('fr2')
for k,f in enumerate(big): f.save(f'fr2/{k:03d}.png')
strip=Image.new('RGB',(CW*8*8,CH*8))
for i in range(8):
    sx,ft,b=walk[i]; strip.paste(cell(crow_sq(sx,ft),1,1,b).resize((CW*8,CH*8),Image.NEAREST),(i*CW*8,0))
strip.save('crow_check.png')
