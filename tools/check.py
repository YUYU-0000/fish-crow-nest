# 自动检查：用无头 Chrome 一口气模拟很多段时间，看有没有报错、有没有哪只卡住（src/log.js 记的）
# 用法：python tools/check.py [段数，默认 24]
#   每段从不同钟点开始跑 20 分钟（预览模式一帧一帧推，几秒就跑完），一部分开 warp 快进跨过睡觉、起床
#   单数段还会模拟鱼鱼乱点：隔几秒随机拎起一只丢出去（有时丢进鱼缸、丢到窝上）、点一下、开关灯和窗帘、拖罐子
#   最后列出每段的报错和卡住；全都没有就打印"都好"
# 需要：playwright（Python）、Chrome（Linux 上用 CHROME=/usr/bin/google-chrome 指定）
import os, sys
from playwright.sync_api import sync_playwright

n = int(sys.argv[1]) if len(sys.argv) > 1 else 24
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
STEPS = 24000                    # 每段 24000 帧 x 0.05 秒 = 20 分钟
RUN = """([steps, mess]) => {
  Nest.log.clear();
  const H = Nest.hand, rnd = Nest.rnd, plan = [];      // plan：接下来要按的鼠标，[第几帧, 做什么]
  let next = 100;
  const spots = [[25, 30], [95, 50], [60, 20], [20, 60], [100, 70], [60, 60]];   // 丢到哪：鱼缸上面、窝上面、半空、地上
  function user(i) {
    const r = Math.random();
    const c = Nest.creatures[Math.floor(Math.random() * 2)];
    const at = (x, y) => () => H.down(x, y);
    if (r < 0.4) {                                    // 拎起来丢出去
      const b = c.box(), [tx, ty] = spots[Math.floor(Math.random() * spots.length)];
      plan.push([i, at((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2)], [i + 8, () => H.move(tx, ty)], [i + 10, () => H.move(tx + rnd(-6, 6), ty + rnd(-6, 6))], [i + 11, () => H.up()]);
    } else if (r < 0.6) {                             // 点一下
      const b = c.box();
      plan.push([i, at((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2)], [i + 1, () => H.up()]);
    } else if (r < 0.75) {                            // 开关灯、窗帘
      const [x, y] = Math.random() < 0.5 ? [62, 30] : [12, 22];
      plan.push([i, () => Nest.room.click(x, y)]);
    } else {                                          // 拖一个罐子到别处
      const free = Nest.props.items.filter((p) => ['shelf', 'desk', 'stand', 'floor'].includes(p.on));
      if (!free.length) return;
      const p = free[Math.floor(Math.random() * free.length)];
      plan.push([i, at(p.x + p.w / 2, p.y - p.h / 2)], [i + 8, () => H.move(rnd(15, 105), rnd(20, 70))], [i + 12, () => H.up()]);
    }
  }
  for (let i = 0; i < steps; i++) {
    if (mess && i >= next) { user(i); next = i + 40 + Math.floor(Math.random() * 200); }
    for (let k = plan.length - 1; k >= 0; k--) if (plan[k][0] === i) { try { plan[k][1](); } catch (e) { Nest.log.error(e); } plan.splice(k, 1); }
    try { __step(0.05); } catch (e) { Nest.log.error(e); return Nest.log.text(); }
  }
  return Nest.log.text();
}"""
bad = 0
with sync_playwright() as p:
    chrome = os.environ.get('CHROME')
    b = p.chromium.launch(executable_path=chrome or None, channel=None if chrome else 'chrome', args=['--allow-file-access-from-files'])
    pg = b.new_page()
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    for k in range(n):
        hour = (k * 7) % 24                   # 钟点错开，白天夜里都轮到
        warp = 1 if k % 3 == 2 else 0          # 每三段有一段快进：1 秒当 1 分钟
        pg.goto(f'file://{root}/index.html?preview&hour={hour}&warp={warp}')
        pg.wait_for_function('window.__ready === true')
        mess = k % 2 == 1
        log = pg.evaluate(RUN, [STEPS, mess])
        if log or errors:
            bad += 1
            print(f'第 {k + 1} 段（{hour} 点开始，快进 {warp}{"，乱点" if mess else ""}）：')
            for line in (log.split('\n') if log else []) + errors: print('  ', line)
        errors.clear()
    b.close()
print('都好' if not bad else f'{bad} 段有问题')
