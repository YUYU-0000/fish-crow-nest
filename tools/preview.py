# 出预览视频：python tools/preview.py 输出.mp4 '[{"title": "理毛", "hour": 14, "sec": 3, "js": "Nest.acts.preen(Nest.crow)"}]'
# 需要 playwright、Chrome、ffmpeg
import base64, json, os, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

out, parts = sys.argv[1], json.loads(sys.argv[2])
FPS = 20
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
tmp = tempfile.mkdtemp()
font = None
for f in ['/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 'C:/Windows/Fonts/msyh.ttc']:
    if os.path.exists(f): font = ImageFont.truetype(f, 20); break
n = 0
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, channel=None if os.environ.get('CHROME') else 'chrome', args=['--allow-file-access-from-files'])
    pg = b.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    for part in parts:
        pg.goto(f"file://{root}/index.html?preview&hour={part.get('hour', 14)}&warp={part.get('warp', 0)}")
        pg.wait_for_function('window.__ready === true')
        if part.get('js'): pg.evaluate(part['js'])
        for _ in range(int(part.get('sec', 4) * FPS)):
            d = pg.evaluate(f'(() => {{ __step({1 / FPS}); return document.getElementById("room").toDataURL(); }})()')
            raw = os.path.join(tmp, 'raw.png')
            open(raw, 'wb').write(base64.b64decode(d.split(',')[1]))
            im = Image.open(raw).convert('RGB').resize((480, 360), Image.NEAREST)
            frame = Image.new('RGB', (480, 396), (42, 26, 16)); frame.paste(im, (0, 36))
            if font: ImageDraw.Draw(frame).text((10, 6), part.get('title', ''), font=font, fill=(246, 231, 210))
            frame.save(os.path.join(tmp, f'{n:05d}.png')); n += 1
    b.close()
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(tmp, '%05d.png'),
                '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', out], check=True)
print('frames', n, 'errors', errors)
