// 清醒值（0 到 100，屏幕上不显示；以后做展示窗口读 Nest.alert.value(c)）
// 什么时候该睡、几点醒、一晚上醒几次归 life.js；醒了以后怎么演归 wake.js；这里只管"醒到什么程度"
//
//   夜里醒着时慢慢往下掉，黑着掉得快、开着灯掉得慢；45 以上掉得慢（醒透），45 以下掉得快（半醒，一会儿就睡回去）
//   70 以上：精神，平时的眼睛，跟白天一样干自己的事
//   45 到 70：醒透但困，困眼、走得慢、点头（wake.js）
//   15 到 45：半醒，眼睛大多闭着，在原地打盹
//   15 以下：睡回去
//   被弄醒那一刻按醒法抽半醒还是醒透（比例在 life.js 的 HALF），抽到的醒多久换算成清醒值（forWake）
//   醒着时进水、被拎、撞墙、被点、看到流星、两只凑一块都会往上加，半醒加过 45 就成了醒透
//   乌鸦觉浅：容易醒、多半醒透、加得多；小鱼觉沉：反过来
//   白天没有困眼，只在早上刚睡醒迷糊一两分钟
//
// 夜里的东西都记在每只身上的 c.night（今晚的小本子，night() 开一本新的），白天一到整本换新：
//   alert 清醒值，awake 半夜醒着（从醒来到睡回去），stayUp 快天亮了醒着等天亮不往下掉，
//   byUser 是被你弄醒的，pulled 睡着被你拽下来还没落地处理，calmUntil 小鱼游完水犯困得快到几时，
//   annoy/annoyT 睡着被吵攒的烦（wake 那边用），mood 对方背过去以后想干嘛，quiet 老实下来了，
//   lit 自己开过灯（回窝前要关），lightChecked 下床后看过灯了
//
// 给别的文件用的：awake、drowsy、half、dozy、groggy、sleepiness、value、bump、drowse、keepDrowsy、fullyUp、
//   reset、forWake、wakeChance、splash、jolt、sawStar、wokeUp、update、night
(() => {
  const { rnd } = Nest;

  const SLEEP_LINE = 15, HALF_LINE = 45, BRIGHT_LINE = 70;
  const FAST = 0.5, SLOW = 0.07;   // 每秒往下掉多少：半醒那段、醒透那段
  const LAMP_ON = 0.6;             // 灯开着掉得慢
  const NATURE = {                 // 觉浅觉沉：wake 被吵醒的机会多几成，half 半醒的机会多几成，gain 加分倍数，drop 掉得快慢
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
  // 醒透的这一阵困到什么程度（0 精神 到 1 撑不住），越困点头越多（wake.js）
  alert.sleepiness = (c) => clamp(1 - (c.night.alert - HALF_LINE) / 40, 0, 1);
  // 被吵醒的机会，按觉浅觉沉改一改
  alert.wakeChance = (c, p) => clamp(p + nature(c).wake, 0, 1);

  // 给以后的展示窗口读：这会儿清醒值多少
  // 半夜醒着的就是 alert；睡着的接近 0；到点正要去睡 10；白天按身体的钟算（下午犯困、睡前犯困、昨晚没睡好、白天被折腾累了都低一点）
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

  // 被弄醒的那一刻（life.js 的 wake 叫）：半醒还是醒透、醒多久；halfChance 是这种醒法半醒的机会
  // morning：快天亮了，醒着等天亮；sec：出预览视频指定醒多久；half：指定半醒还是醒透
  alert.forWake = (c, { halfChance, morning, sec, half: want }) => {
    const half = !morning && (want ?? Math.random() < clamp(halfChance + nature(c).half, 0, 1));
    Object.assign(c.night, {
      awake: true, stayUp: morning,
      alert: morning ? 60 : alertFor(sec ?? rnd(...(half ? HALF_AWAKE : AWAKE))),
      mood: null, quiet: false, annoy: 0, lit: false, lightChecked: false,
    });
  };

  // 被丢进水里（自己跳进去游的不算，creature.js 的 dunk）：乌鸦讨厌水，一下醒透到满，扑腾出来带起床气，很久睡不着；
  // 小鱼水是她的地盘，不吓一跳，但凉水一激醒透，游完比平时早犯困
  // 睡着被拽下来直接丢进水里的，算醒了一次（不演醒的那段，水里直接精神了）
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
