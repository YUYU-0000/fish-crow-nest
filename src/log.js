// 记录：程序报错和两只卡住，右键菜单"记录"里看（纸条在 ui.js）；只留最近 30 条，存在这台电脑上
// 报错：程序哪里出错就记一条；同一个错一分钟内只记一回，后面的算"又出了几次"
// 卡住：一只超过一分钟没挪地方，又不是在睡觉、坐着、被拎着、在水里，就记下它当时的样子；挪了地方以后才会再记
// 每条前面是给鱼鱼看的话，方括号里是给眠眠查问题用的
(() => {
  const KEY = 'nest.log', MAX = 30, STUCK_SEC = 60, SAME_SEC = 60;
  const NAME = { crow: '乌鸦', fish: '小鱼' };
  const DOING = { idle: '发呆', walk: '走路', hop: '蹦着走', act: '做动作', jump: '跳', fall: '往下掉', shake: '甩水' };
  const FINE = ['sleep', 'settle', 'sit', 'held', 'swim', 'flail'];   // 这些本来就待着不挪
  // 乌鸦守在窝边看睡着的小鱼：本来就站着不走，不算卡住
  const guarding = (c) => c === Nest.crow && Nest.fish.inBed() && Math.abs(c.x - (c.nest.approach - 4)) < 2;
  // 半夜醒着在窝里坐着、半醒站着打盹：本来就待着不走，困够了才睡
  const dozing = (c) => Nest.alert.awake(c) && (Nest.alert.half(c) || c.inNest());

  const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  let list = [];
  try { list = JSON.parse(store.getItem(KEY)) || []; } catch (e) {}
  const save = () => { try { store.setItem(KEY, JSON.stringify(list)); } catch (e) {} };

  const pad = (n) => String(n).padStart(2, '0');
  const stamp = (d = new Date()) => `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;

  function add(kind, text) {
    const last = list[0];
    if (last && last.kind === kind && last.text === text && Date.now() - last.at < SAME_SEC * 1000) {
      last.times = (last.times || 1) + 1;
    } else {
      list.unshift({ kind, text, at: Date.now(), time: stamp() });
      list.length = Math.min(list.length, MAX);
    }
    save();
  }

  // 报错：e 是错误本身；只留第一行出处，够找到是哪个文件哪一行
  function error(e) {
    const where = String(e && e.stack || '').split('\n').find((l) => /\.js:\d+/.test(l)) || '';
    const file = (where.match(/([\w.]+\.js):(\d+)/) || []).slice(1).join(' 第 ');
    add('报错', `程序出错了${file ? `（${file} 行）` : ''}［${(e && e.message) || e}］`);
  }
  window.addEventListener('error', (ev) => error(ev.error || ev.message));
  window.addEventListener('unhandledrejection', (ev) => error(ev.reason));

  // 卡住时它的样子
  function describe(c, sec) {
    const h = Math.floor(Nest.minutes() / 60), m = Math.floor(Nest.minutes() % 60);
    const bits = [`state=${c.state}`, `x=${Math.round(c.x)}`, `屋里${pad(h)}:${pad(m)}`];
    if (c.state === 'idle') bits.push(`wait=${(c.wait ?? NaN).toFixed(1)}`);
    if (c.state === 'act') {                                          // 演完要做什么的开头几个字，够找到是哪段戏
      const next = c.act ? String(c.act.done).replace(/\s+/g, ' ').slice(0, 80) : '';
      bits.push(`act=${c.act ? `${c.t.toFixed(1)}/${(+c.act.dur).toFixed(1)}秒 img=${c.pose && c.pose.img} 接着=${next}` : '空'}`);
    }
    if (['walk', 'hop'].includes(c.state)) bits.push(`tx=${c.tx}`);
    if (c.napUntil) bits.push(`nap=${(c.napUntil - Nest.clock).toFixed(0)}秒`);
    if (c.carrying) bits.push(`叼着=${c.carrying.id}`);
    if (c.night.pulled) bits.push('pulled');
    if (c.night.alert) bits.push(`清醒=${Math.round(c.night.alert)}`);
    if (c.night.awake) bits.push('半夜醒着');
    return `${NAME[c.name]}在${DOING[c.state] || c.state}，${Math.round(sec)} 秒没挪地方［${bits.join(' ')}］`;
  }

  // 每帧看一眼两只有没有挪地方（main.js 叫）
  const seen = new Map();
  function watch(dt) {
    for (const c of Nest.creatures) {
      const w = seen.get(c);
      if (FINE.includes(c.state) || guarding(c) || dozing(c) || !w || Math.abs(c.x - w.x) > 0.5 || Math.abs(c.y - w.y) > 0.5) {
        seen.set(c, { x: c.x, y: c.y, t: 0, told: false });
        continue;
      }
      w.t += dt;
      if (w.t >= STUCK_SEC && !w.told) { w.told = true; add('卡住', describe(c, w.t)); }
    }
  }

  // 拿去复制给眠眠的全文
  const text = () => list.map((r) => `${r.time} ${r.kind}${r.times > 1 ? `（又出了 ${r.times - 1} 次）` : ''}：${r.text}`).join('\n');

  Nest.log = {
    add, error, watch, text,
    list: () => list,
    clear() { list = []; save(); },
  };
})();
