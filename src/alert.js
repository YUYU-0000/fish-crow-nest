// 清醒值 0~100：15 下睡、15~45 半醒、45~70 醒透困眼、70 上精神
// 夜里的标记都在 c.night，白天换新
(() => {
  const { rnd } = Nest;

  const SLEEP_LINE = 15, HALF_LINE = 45, BRIGHT_LINE = 70;
  const FAST = 0.5, SLOW = 0.07;   // 每秒往下掉多少：半醒那段、醒透那段
  const LAMP_ON = 0.6;             // 灯开着掉得慢
  const NATURE = {  // 觉浅觉沉
    crow: { wake: 0.1, half: -0.1, gain: 1.2, drop: 0.9 },
    fish: { wake: -0.1, half: 0.1, gain: 0.85, drop: 1 },
  };
  const AWAKE = [180, 900];        // 醒透了困着醒着多少秒：3 到 15 分钟
  const HALF_AWAKE = [20, 60];     // 半醒多少秒
  const WATER_FISH = 75;           // 小鱼被丢进水：凉水一激，清醒值至少到这儿（刚过 70，眼睛变回平时的）
  const CALM_SEC = 300;            // 小鱼游完水这么多秒里，掉得快一半
  const GROGGY = [40, 100];        // 早上刚睡醒迷糊几秒

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const nature = (c) => NATURE[c.name];
  const bedtime = (c) => Nest.life.bedtime(c);
  // 醒多久换算成清醒值：半醒那段按 FAST 掉，醒透那段按 SLOW 掉
  const alertFor = (sec) => (sec <= 60 ? SLEEP_LINE + sec * FAST : Math.min(100, HALF_LINE + (sec - 60) * SLOW));

  const alert = {};

  // 今晚的小本子（一只一本）
  alert.night = () => ({ alert: 0, awake: false, stayUp: false, byUser: false, pulled: false, calmUntil: 0,
    annoy: 0, annoyT: 0, mood: null, quiet: false, lit: false, lightChecked: false });

  // ---------- 问 ----------
  // 半夜醒着（不管困不困）
  alert.awake = (c) => bedtime(c) && c.night.alert > SLEEP_LINE;
  // 半夜醒着、困着：困眼、走得慢
  alert.drowsy = (c) => alert.awake(c) && c.night.alert < BRIGHT_LINE;
  // 半醒：眼睛大多闭着，就在原地打盹
  alert.half = (c) => alert.awake(c) && c.night.alert < HALF_LINE;
  // 早上刚睡醒那一会儿迷糊
  alert.groggy = (c) => (c.groggyUntil || 0) > Nest.clock;
  // 这会儿该不该换困眼、走得慢：半夜醒着又困、困够了正要睡下去、早上刚睡醒
  alert.dozy = (c) => alert.drowsy(c) || alert.groggy(c) || (bedtime(c) && c.night.awake && c.night.alert < BRIGHT_LINE);
  // 醒透时困到什么程度（0~1）
  alert.sleepiness = (c) => clamp(1 - (c.night.alert - HALF_LINE) / 40, 0, 1);
  // 被吵醒的机会，按觉浅觉沉改一改
  alert.wakeChance = (c, p) => clamp(p + nature(c).wake, 0, 1);

  // 给以后的展示窗口读：这会儿清醒值多少
  // 现在的清醒程度
  alert.value = (c) => {
    if (c.inBed()) return c.napUntil ? 20 : 0;
    if (alert.awake(c)) return Math.round(c.night.alert);
    if (bedtime(c)) return 10;
    if (alert.groggy(c)) return 50;
    const h = Nest.minutes() / 60;
    let v = h >= 13 && h < 16 ? 72 : 90;
    if (Nest.life.untilBed(c) <= 60) v = 60;
    return Math.round(clamp(v - 4 * Nest.life.tired(c), 30, 100));
  };

  // ---------- 改 ----------
  // 醒着时往上加（被点、撞墙、流星、凑一块……）；半醒加过 45 就成了醒透
  alert.bump = (c, amt) => {
    if (alert.awake(c)) c.night.alert = Math.min(100, c.night.alert + amt * nature(c).gain);
  };
  // 让它快点困：sec 秒以后睡回去（不会让它更精神）
  alert.drowse = (c, sec) => {
    if (alert.awake(c)) c.night.alert = Math.min(c.night.alert, SLEEP_LINE + sec * FAST);
  };
  // 打定主意下床：半醒的直接算醒透
  alert.fullyUp = (c) => {
    if (alert.awake(c)) c.night.alert = Math.max(c.night.alert, HALF_LINE + 5);
  };
  // 迷迷糊糊挪地方的这一阵别睡着（赌气去地毯、爬回窝）：至少半醒 sec 秒
  alert.keepDrowsy = (c, sec) => {
    if (!bedtime(c)) return;
    c.night.alert = Math.max(c.night.alert, Math.min(HALF_LINE - 1, SLEEP_LINE + sec * FAST));
    c.night.awake = true;
  };
  // 睡着了：醒着的那些收掉（攒的烦、被拽下来这些睡着时还要用，留着）
  alert.reset = (c) => { Object.assign(c.night, { alert: 0, awake: false, stayUp: false }); };

  // 被弄醒那一刻：半醒还是醒透、醒多久
  alert.forWake = (c, { halfChance, morning, sec, half: want }) => {
    const half = !morning && (want ?? Math.random() < clamp(halfChance + nature(c).half, 0, 1));
    Object.assign(c.night, {
      awake: true, stayUp: morning,
      alert: morning ? 60 : alertFor(sec ?? rnd(...(half ? HALF_AWAKE : AWAKE))),
      mood: null, quiet: false, annoy: 0, lit: false, lightChecked: false,
    });
  };

  // 被丢进水里：乌鸦一下醒透带火，小鱼被激醒
  alert.splash = (c) => {
    if (!bedtime(c)) return;
    if (c.night.pulled) {
      c.night.pulled = false;
      Nest.life.countPull(c);
      Object.assign(c.night, { awake: true, byUser: true, lightChecked: false });
    }
    if (!c.night.awake) return;
    c.night.stayUp = false;
    if (c === Nest.crow) {
      c.night.alert = 100;
      c.angryShake = true;                                              // 跳出来背对着缸生气地甩水
    } else {
      c.night.alert = Math.max(WATER_FISH, c.night.alert);
      c.night.calmUntil = Nest.clock + CALM_SEC;
    }
  };
  // 丢出去撞到墙或天花板
  alert.jolt = (c) => alert.bump(c, 10);
  // 窗外划过流星（ambient.js 叫）：醒着能看见的都精神一下
  alert.sawStar = () => {
    if (Nest.room.curt !== 'open') return;
    for (const c of Nest.creatures) alert.bump(c, 10);
  };
  // 早上自己睡醒（不是打盹，creature.js 叫）：先迷糊一会儿
  alert.wokeUp = (c) => { c.groggyUntil = Nest.clock + rnd(...GROGGY); };

  // 每帧（main.js 叫）：半夜醒着的往下掉；白天一到，今晚的小本子换新
  alert.update = (dt) => {
    for (const c of Nest.creatures) {
      if (!bedtime(c)) { c.night = alert.night(); continue; }
      if (!alert.awake(c) || c.night.stayUp) continue;
      let rate = (c.night.alert >= HALF_LINE ? SLOW : FAST) * nature(c).drop;
      if (Nest.room.lamp === 'on') rate *= LAMP_ON;
      if (c.night.calmUntil > Nest.clock) rate *= 1.5;
      c.night.alert = Math.max(0, c.night.alert - rate * dt);
    }
  };

  Nest.alert = alert;
})();
