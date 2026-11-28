// 作息、清醒值，和两只一起过日子的规矩
// 时间都用"从中午算起的分钟"：晚上 9 点 = 540，凌晨 1 点 = 780，早上 6 点 = 1080
// 晚上平时一觉睡到天亮；偶尔被弄醒（半夜被拽下来、开灯、点它、自己失眠、被另一只弄醒），醒了以后怎么演在 wake.js
// 不碰它们一晚最多自己醒两次；你去折腾就不设上限。夜里醒得多，第二天早上赖床、下午容易打盹
//
// 清醒值 alert（0 到 100，屏幕上不显示；以后做展示窗口读 life.alert(c)）：
//   夜里醒着时慢慢往下掉，黑着掉得快、开着灯掉得慢；45 以上掉得慢（醒透），45 以下掉得快（半醒，一会儿就睡回去）
//   70 以上：精神，平时的眼睛，跟白天一样干自己的事
//   45 到 70：醒透但困，困眼、走得慢、点头（wake.js）
//   15 到 45：半醒，眼睛大多闭着，在原地打盹
//   15 以下：睡回去
//   被弄醒那一刻按醒法抽半醒还是醒透（各醒法的比例照旧），抽到的醒多久换算成清醒值；
//   醒着时进水、被拎、撞墙、被点、看到流星、两只凑一块都会往上加，半醒加过 45 就成了醒透
//   乌鸦觉浅：容易醒、多半醒透、加得多；小鱼觉沉：反过来
//   白天没有困眼，只在早上刚睡醒迷糊一两分钟；白天被丢得多，下午稍微容易打盹一点
// 出预览视频时可以在 Nest.force 里指定走哪条路：lampWake, dozeOff
(() => {
  const { rnd, chance, other } = Nest;

  const BED = [540, 780];          // 每晚各自抽一个睡觉的点：9 点到凌晨 1 点
  const CROW_WAKE = [1080, 1150];  // 乌鸦 6 点到 7 点多醒
  const FISH_WAKE = [1110, 1200];  // 小鱼 6 点半到 8 点醒
  const NIGHT_END = 1200;          // 早上 8 点以后一律醒着
  const CURTAIN_SHIFT = 15;        // 天亮时窗帘开着早醒这么多分钟，拉着就多赖这么久
  const INSOMNIA = 0.2;            // 每晚有这么大机会，其中一只半夜自己醒一次
  const WAKE_MAX = 2;              // 不算你弄醒的，一晚上每只最多自己醒几次
  const AWAKE = [180, 900];        // 醒透了困着醒着多少秒：3 到 15 分钟
  const HALF_AWAKE = [20, 60];     // 半醒多少秒
  const HALF = { self: 0, pulled: 0, lamp: 0.65, nudged: 0.7, startle: 0.6, poked: 0.6, stirred: 0.7 };   // 各种醒法半醒的机会
  const LIE_IN = 10;               // 夜里多醒一次，早上多赖这么多分钟（最多 40）
  const NEAR_MORNING = 30;         // 离起床不到这么多分钟被弄醒，就干脆不睡了

  // 清醒值
  const SLEEP_LINE = 15, HALF_LINE = 45, BRIGHT_LINE = 70;
  const FAST = 0.5, SLOW = 0.07;   // 每秒往下掉多少：半醒那段、醒透那段
  const LAMP_ON = 0.6;             // 灯开着掉得慢
  const NATURE = {                 // 觉浅觉沉：wake 被吵醒的机会多几成，half 半醒的机会多几成，gain 加分倍数，drop 掉得快慢
    crow: { wake: 0.1, half: -0.1, gain: 1.2, drop: 0.9 },
    fish: { wake: -0.1, half: 0.1, gain: 0.85, drop: 1 },
  };
  const WATER_FISH = 75;           // 小鱼被丢进水：凉水一激，清醒值至少到这儿（刚过 70，眼睛变回平时的）
  const CALM_SEC = 300;            // 小鱼游完水这么多秒里，掉得快一半
  const GROGGY = [40, 100];        // 早上刚睡醒迷糊几秒
  const ROMP_DECAY = 10;           // 白天被丢出去一次记一分，每过这么多分钟消一分
  const ROMP_THROW = 80;           // 丢得多快才算丢（拎起来轻轻放下不算）
  const ROMP_MAX = 1;              // 被丢累了最多让下午打盹多这么一点（昨晚醒的次数最多算 3）

  const noonMin = () => (Nest.minutes() - 720 + 1440) % 1440;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const nature = (c) => NATURE[c.name];

  // ---------- 存起来：今晚醒了几次、昨晚醒了几次、白天被丢了多少 ----------
  // 程序关了再开，赖床、打盹、一晚上最多自己醒两次这些还接得上
  const SAVE_KEY = 'nest.life';
  const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const load = () => { try { return JSON.parse(store.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } };
  const saved = store ? load() : {};
  function save() {
    if (!store) return;
    const counts = (c) => { const p = plan.get(c); return { wakes: p.wakes, own: p.own, pulls: p.pulls }; };
    try {
      store.setItem(SAVE_KEY, JSON.stringify({
        day, at: Date.now(),
        crow: counts(Nest.crow), fish: counts(Nest.fish),
        romp: { crow: Nest.crow.romp || 0, fish: Nest.fish.romp || 0 },
      }));
    } catch (e) {}
  }

  // 每只：{ bed, wake, insomnia（几点自己醒，没有就是 null）, wakes（今晚醒了几次）, own（其中自己醒的）,
  //        pulls（今晚被你拽下来几次，起床气用）, tired（昨晚醒了几次，今天下午容易打盹） }
  const plan = new Map();
  let day = null;                  // 哪一晚的计划（按中午换天）
  const dayKey = (hoursAgo) => new Date(Date.now() - hoursAgo * 3600 * 1000).toDateString() + (Nest.fakeDay || '');
  function roll() {
    const crow = Nest.crow, fish = Nest.fish;
    const first = plan.size === 0;
    const fresh = (c, wake) => {
      // 昨晚醒了几次：程序一直开着就用昨晚的计划，刚打开就看存着的是不是昨晚的
      const lastNight = first ? (saved.day === dayKey(36) ? saved[c.name]?.wakes : 0) : plan.get(c).wakes;
      const p = { bed: rnd(...BED), wake: rnd(...wake), insomnia: null, wakes: 0, own: 0, pulls: 0, tired: lastNight || 0 };
      if (first && saved.day === day) Object.assign(p, saved[c.name]);     // 同一晚关了又开：醒过几次接着算
      return p;
    };
    plan.set(crow, fresh(crow, CROW_WAKE));
    plan.set(fish, fresh(fish, FISH_WAKE));
    // 多半乌鸦先醒
    if (chance(0.8) && plan.get(crow).wake > plan.get(fish).wake) {
      const a = plan.get(crow).wake; plan.get(crow).wake = plan.get(fish).wake; plan.get(fish).wake = a;
    }
    // 偶尔有一只半夜自己醒：睡下一小时以后、起床一小时以前
    if (chance(INSOMNIA)) {
      const p = plan.get(chance(0.5) ? crow : fish);
      p.insomnia = rnd(p.bed + 60, p.wake - 60);
    }
    if (first && saved.romp) {                                         // 白天被丢的分，按关着的时间消掉
      const gone = (Date.now() - (saved.at || 0)) / 60000 / ROMP_DECAY;
      for (const c of [crow, fish]) c.romp = Math.max(0, (saved.romp[c.name] || 0) - gone);
    }
    save();
  }
  function today() {
    const d = dayKey(12);
    if (d !== day) { day = d; life.tucked = null; roll(); }
  }

  const asleep = (c) => c.state === 'sleep' || c.state === 'settle';
  // 天亮时窗帘开着早醒一会儿，拉着就赖一会儿床；夜里醒得多也赖床
  const wakeAt = (p) => Math.min(NIGHT_END + 40, p.wake + (Nest.room.curt === 'open' ? -CURTAIN_SHIFT : CURTAIN_SHIFT) +
    Math.min(40, LIE_IN * Math.max(0, p.wakes - 1)));
  // 按作息这会儿是睡觉的时候（不管醒没醒着）
  function bedtime(c) {
    today();
    const m = noonMin(), p = plan.get(c);
    return m >= p.bed && m < wakeAt(p);
  }
  // 醒多久换算成清醒值：半醒那段按 FAST 掉，醒透那段按 SLOW 掉
  const alertFor = (sec) => (sec <= 60 ? SLEEP_LINE + sec * FAST
    : Math.min(100, HALF_LINE + (sec - 60) * SLOW));

  const life = {};

  // ---------- 清醒值 ----------
  // 半夜醒着（不管困不困）
  life.nightAwake = (c) => bedtime(c) && (c.alert || 0) > SLEEP_LINE;
  // 半夜醒着、困着：困眼、走得慢
  life.drowsy = (c) => life.nightAwake(c) && c.alert < BRIGHT_LINE;
  // 半醒：眼睛大多闭着，就在原地打盹
  life.half = (c) => life.nightAwake(c) && c.alert < HALF_LINE;
  // 醒透的这一阵困到什么程度（0 精神 到 1 撑不住），越困点头越多（wake.js）
  life.sleepiness = (c) => clamp(1 - (c.alert - HALF_LINE) / 40, 0, 1);
  // 早上刚睡醒那一会儿迷糊
  life.groggy = (c) => (c.groggyUntil || 0) > Nest.clock;
  // 这会儿该不该换困眼、走得慢：半夜醒着又困、困够了正要睡下去、早上刚睡醒
  life.dozy = (c) => life.drowsy(c) || life.groggy(c) || (bedtime(c) && c.nightWake && (c.alert || 0) < BRIGHT_LINE);

  // 这会儿该不该睡
  life.sleepy = (c) => {
    if (c.napUntil && Nest.clock < c.napUntil) return true;     // 白天的小盹
    return bedtime(c) && !life.nightAwake(c);
  };

  // 给以后的展示窗口读：这会儿清醒值多少
  // 半夜醒着的就是 alert；睡着的接近 0；白天按身体的钟算（下午犯困、睡前犯困、昨晚没睡好、白天被折腾累了都低一点）
  life.alert = (c) => {
    if (asleep(c)) return c.napUntil ? 20 : 0;
    if (life.nightAwake(c)) return Math.round(c.alert);
    if (bedtime(c)) return 10;                                          // 到点了，正要去睡
    if (life.groggy(c)) return 50;
    const m = noonMin(), h = Nest.minutes() / 60, p = plan.get(c);
    let v = h >= 13 && h < 16 ? 72 : 90;
    if (m >= p.bed - 60 && m < p.bed) v = 60;
    return Math.round(clamp(v - 4 * Math.min(3, p.tired) - 3 * Math.min(4, c.romp || 0), 30, 100));
  };

  // 醒着时往上加（被点、撞墙、流星、凑一块……）；半醒加过 45 就成了醒透
  life.bump = (c, amt) => {
    if (!life.nightAwake(c)) return;
    c.alert = Math.min(100, c.alert + amt * nature(c).gain);
  };
  // 让它快点困：sec 秒以后睡回去（不会让它更精神）
  life.drowse = (c, sec) => {
    if (life.nightAwake(c)) c.alert = Math.min(c.alert, SLEEP_LINE + sec * FAST);
  };
  // 打定主意下床：半醒的直接算醒透
  life.fullyUp = (c) => {
    if (life.nightAwake(c)) c.alert = Math.max(c.alert, HALF_LINE + 5);
  };
  // 迷迷糊糊挪地方的这一阵别睡着（赌气去地毯、爬回窝）：至少半醒 sec 秒
  life.keepDrowsy = (c, sec) => {
    if (!bedtime(c)) return;
    c.alert = Math.max(c.alert || 0, Math.min(HALF_LINE - 1, SLEEP_LINE + sec * FAST));
    c.nightWake = true;
  };

  // 每帧：半夜醒着的清醒值往下掉；白天把夜里的东西收干净、被丢的分慢慢消
  life.update = (dt) => {
    for (const c of Nest.creatures) {
      if (!bedtime(c)) {
        c.alert = 0; c.nightWake = false; c.stayUp = false;
        if (c.romp) c.romp = Math.max(0, c.romp - dt / 60 / ROMP_DECAY);
        continue;
      }
      if (!life.nightAwake(c) || c.stayUp) continue;
      let rate = (c.alert >= HALF_LINE ? SLOW : FAST) * nature(c).drop;
      if (Nest.room.lamp === 'on') rate *= LAMP_ON;
      if ((c.calmUntil || 0) > Nest.clock) rate *= 1.5;
      c.alert = Math.max(0, c.alert - rate * dt);
    }
  };

  // 被吵醒的机会，按觉浅觉沉改一改（wake.js、开灯用）
  life.wakeChance = (c, p) => clamp(p + nature(c).wake, 0, 1);

  // 把 c 弄醒，how 是怎么醒的（wake.js 各演一段）；自己醒的今晚醒够了就醒不了，返回 false
  // opts：user 是你弄醒的（不设上限）；half 指定半醒还是醒透；sec 指定醒多久（出预览视频用）
  life.wake = (c, how, opts = {}) => {
    today();
    const p = plan.get(c), left = wakeAt(p) - noonMin();
    if (!opts.user && p.own >= WAKE_MAX) return false;
    if (!opts.user) p.own++;
    p.wakes++;
    save();
    const morning = left < NEAR_MORNING;                                // 快天亮了，干脆不睡了
    const half = !morning && (opts.half ?? chance(clamp((HALF[how] ?? 0) + nature(c).half, 0, 1)));
    c.wokeByUser = !!opts.user;
    c.sleepImg = null;
    c.mood = null; c.quiet = false; c.annoy = 0; c.lit = false; c.lightChecked = false;
    c.nightWake = true;
    c.stayUp = morning;                                                 // 醒着等天亮，不往下掉
    c.alert = morning ? 60 : alertFor(opts.sec ?? rnd(...(half ? HALF_AWAKE : AWAKE)));
    Nest.wake.start(c, how);
    return true;
  };

  // 今晚第几次被你拽下来（起床气用）
  life.pulled = (c) => { today(); const n = ++plan.get(c).pulls; save(); return n; };

  // 被拎起来：睡觉时间被拽下来的记一笔，落地以后迷糊一下（wake.js）；本来就半夜醒着的，被折腾一下更精神
  life.pickedUp = (c) => {
    c.sleepImg = null;
    c.floorBed = false;
    if (life.nightAwake(c)) return life.bump(c, 15);
    c.pulled = !c.napUntil && bedtime(c);
  };
  // 被丢出去（creature.js 的 throwAt）：白天真丢出去才记一分，丢多了下午稍微容易打盹
  life.thrown = (c, speed) => {
    if (bedtime(c) || speed < ROMP_THROW) return;
    c.romp = (c.romp || 0) + 1;
    save();
  };
  // 丢出去撞到墙或天花板
  life.jolt = (c) => life.bump(c, 10);

  // 被丢进水里（自己跳进去游的不算）：乌鸦讨厌水，一下醒透到满，扑腾出来带起床气，很久睡不着；
  // 小鱼水是她的地盘，不吓一跳，但凉水一激醒透，游完比平时早犯困
  // 睡着被拽下来直接丢进水里的，算醒了一次（不演醒的那段，水里直接精神了）
  life.splash = (c) => {
    if (!bedtime(c)) return;
    if (c.pulled) {
      c.pulled = false;
      plan.get(c).wakes++;
      life.pulled(c);
      c.alert = 0;
      c.nightWake = true; c.wokeByUser = true; c.lightChecked = false;
    }
    if (!life.nightAwake(c) && !c.nightWake) return;
    c.stayUp = false;
    if (c === Nest.crow) {
      c.alert = 100;
      c.angryShake = true;                                              // 跳出来背对着缸生气地甩水
    } else {
      c.alert = Math.max(WATER_FISH, c.alert);
      c.calmUntil = Nest.clock + CALM_SEC;
    }
  };

  // 窗外划过流星：醒着能看见的都精神一下
  life.sawStar = () => {
    if (Nest.room.curt !== 'open') return;
    for (const c of Nest.creatures) life.bump(c, 10);
  };

  // 早上自己睡醒（不是打盹）：先迷糊一会儿
  life.wokeUp = (c) => { c.groggyUntil = Nest.clock + rnd(...GROGGY); };

  // 睡着时每帧看一眼：到了失眠的点就自己醒
  life.tick = (c) => {
    if (c.napUntil) return;
    today();
    const p = plan.get(c);
    if (p.insomnia === null || noonMin() < p.insomnia) return;
    p.insomnia = null;
    life.wake(c, 'self');                                             // 自己失眠一定醒透
  };

  // 睡着了：夜里醒着的那些都收掉
  life.asleepNow = (c) => { c.alert = 0; c.nightWake = false; c.stayUp = false; };

  // 睡着的那一刻：清醒值归零；另一只要不要跟着
  life.fellAsleep = (c) => {
    today();
    life.asleepNow(c);
    const o = other(c), m = noonMin();
    // 另一只也困着醒着：多半跟着困了
    if (life.drowsy(o) && chance(0.7)) life.drowse(o, rnd(10, 40));
    if (c.napUntil || asleep(o) || life.nightAwake(o) || m < BED[0] - 60) return;    // 半夜醒着的那只不改它的作息
    const po = plan.get(o);
    if (c === Nest.crow) {
      // 乌鸦睡了，小鱼多半跟着去；小概率还不困，再闹一阵
      po.bed = chance(0.8) ? Math.min(po.bed, m + rnd(0, 1)) : Math.min(po.bed, m + rnd(20, 60));
    } else if (chance(0.5)) {
      po.bed = Math.min(po.bed, m + rnd(0, 1));                 // 小鱼先睡，乌鸦一半时候也去
    } else {
      po.bed = Math.max(po.bed, m + rnd(30, 90));               // 另一半他还醒着
    }
  };

  // 晚上把灯关了：都早点睡；乌鸦埋着的头也抬回来
  life.lampOff = () => {
    for (const c of Nest.creatures) c.sleepImg = null;
    const m = noonMin();
    if (m < BED[0] - 120 || m >= NIGHT_END) return;
    today();
    for (const p of plan.values()) p.bed = Math.min(p.bed, m + rnd(2, 10));
  };

  // 睡觉时间把灯打开：睡着的被晃到，乌鸦多半醒、小鱼多半缩一缩接着睡（wake.js 的 dazzled）
  // by 是谁开的：你开的不限次数，另一只开的算它自己醒
  life.lampOn = (by) => {
    for (const c of Nest.creatures) {
      if (c.state !== 'sleep' || c.napUntil || !bedtime(c)) continue;
      if (Nest.roll(life.wakeChance(c, 0.5), 'lampWake') && life.wake(c, 'lamp', { user: by === 'user' })) continue;
      Nest.wake.dazzled(c);
    }
  };

  // 发呆够了，干点什么；返回 true 表示安排好了，否则就随便走走
  life.decide = (c) => {
    const o = other(c), n = c.nest;
    if (c.pulled) { c.pulled = false; Nest.wake.afterPull(c); return true; }      // 半夜被拽下来刚落地
    if (life.sleepy(c)) {
      if (c.nightWake) {
        // 半夜醒着困够了：离窝远的偶尔就地在地上睡着，不然回窝点着头睡过去
        if (!c.inNest() && Math.abs(c.x - n.approach) > 40 && Nest.roll(0.25, 'dozeOff')) Nest.wake.dozeOff(c);
        else Nest.chores.beforeBed(c, () => c.intoNest(() => Nest.wake.fallAsleep(c)));
      } else if (c.napUntil) c.goToBed();
      else Nest.chores.beforeBed(c, () => c.goToBed());                          // 睡前嫌亮去关灯、偶尔拉窗帘
      return true;
    }
    if (life.drowsy(c)) { Nest.wake.decide(c); return true; }                      // 半夜醒着困着，在屋里慢吞吞转转
    // 半夜醒着但精神（清醒值 70 以上）：跟白天一样干自己的事，困了再说
    const m = noonMin();
    // 乌鸦醒着、小鱼在窝里睡：晚上隔一阵去窝边看看她，早上就在窝边等她醒；
    // 白天她打个小盹，他一半时候过去看一眼（一个盹只看一回），就去忙自己的
    if (c === Nest.crow && asleep(o)) {
      if (o.napUntil) {
        if (life.glancedNap !== o.napUntil && chance(0.5)) {
          life.glancedNap = o.napUntil;
          c.goTo(n.approach - 4, () => { c.face = 1; c.idle(rnd(2, 3)); });
          return true;
        }
      } else {
        const morning = m >= CROW_WAKE[0] - 30;
        // 晚上头一回去看她：一半时候顺手给她盖被子（一晚一次）
        if (!morning && !life.tucked && o.state === 'sleep' && chance(0.5)) {
          life.tucked = day;
          Nest.acts.tuckIn(c);
          return true;
        }
        if (morning || chance(0.35)) {
          c.goTo(n.approach - 4, () => { c.face = 1; c.idle(morning ? rnd(3, 6) : rnd(2.5, 4)); });
          return true;
        }
      }
    }
    // 白天窗帘拉着太久，乌鸦去拽开（chores.js）
    if (Nest.chores.daytime(c)) return true;
    // 架上的罐子和绿植：乌鸦收拾、按他的喜好摆、偶尔拿一罐吃；小鱼拱地上的玩（props.js）
    if (Nest.props.decide(c)) return true;
    // 地上有亮片：他多半回去捡起来接着藏，她可能先去拱着玩（shine.js）
    if (Nest.shineActs.decide(c)) return true;
    // 发呆时的小动作：理毛、看窗外（reactions.js）
    if (Nest.acts.idleAction(c)) return true;
    // 白天偶尔去窝里玩（acts.js 挑玩什么），下午偶尔打个小盹；昨晚醒得多下午更容易打盹，白天被丢得多也稍微容易一点
    const tired = Math.min(3, plan.get(c).tired) + Math.min(ROMP_MAX, (c.romp || 0) / 6);
    if (m < BED[0] - 60 && chance(0.15 + 0.05 * tired)) {
      const h = Nest.minutes() / 60;
      if (h >= 13 && h < 17 && chance(0.2 + 0.2 * tired)) c.goNap(rnd(12, 25) + 5 * tired);
      else Nest.acts.nestPlay(c);
      return true;
    }
    return false;
  };

  Nest.life = life;
})();
