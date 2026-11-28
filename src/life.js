// 作息和两只一起过日子的规矩：几点睡、几点醒、一晚上醒几次、白天发呆时干点什么
// 醒到什么程度（清醒值）归 alert.js；醒了以后怎么演归 wake.js、disturb.js、together.js
// 时间都用"从中午算起的分钟"：晚上 9 点 = 540，凌晨 1 点 = 780，早上 6 点 = 1080
// 晚上平时一觉睡到天亮；偶尔被弄醒（半夜被拽下来、开灯、点它、自己失眠、被另一只弄醒）
// 不碰它们一晚最多自己醒两次；你去折腾就不设上限。夜里醒得多，第二天早上赖床、下午容易打盹；白天被丢得多，下午也稍微容易打盹一点
// 出预览视频时可以在 Nest.force 里指定走哪条路：lampWake, dozeOff
//
// 给别的文件用的：bedtime、untilBed、sleepy、tired、wake、pulled、countPull、pickedUp、thrown、tick、fellAsleep、
//   lampOn、lampOff、decide、tucked
(() => {
  const { rnd, chance, other } = Nest;

  const BED = [540, 780];          // 每晚各自抽一个睡觉的点：9 点到凌晨 1 点
  const CROW_WAKE = [1080, 1150];  // 乌鸦 6 点到 7 点多醒
  const FISH_WAKE = [1110, 1200];  // 小鱼 6 点半到 8 点醒
  const NIGHT_END = 1200;          // 早上 8 点以后一律醒着
  const CURTAIN_SHIFT = 15;        // 天亮时窗帘开着早醒这么多分钟，拉着就多赖这么久
  const INSOMNIA = 0.2;            // 每晚有这么大机会，其中一只半夜自己醒一次
  const WAKE_MAX = 2;              // 不算你弄醒的，一晚上每只最多自己醒几次
  const HALF = { self: 0, pulled: 0, lamp: 0.65, nudged: 0.7, startle: 0.6, poked: 0.6, stirred: 0.7 };   // 各种醒法半醒的机会
  const LIE_IN = 10;               // 夜里多醒一次，早上多赖这么多分钟（最多 40）
  const NEAR_MORNING = 30;         // 离起床不到这么多分钟被弄醒，就干脆不睡了
  const ROMP_DECAY = 10;           // 白天被丢出去一次记一分，每过这么多分钟消一分
  const ROMP_THROW = 80;           // 丢得多快才算丢（拎起来轻轻放下不算）
  const ROMP_MAX = 1;              // 被丢累了最多让下午打盹多这么一点（昨晚醒的次数最多算 3）

  const noonMin = () => (Nest.minutes() - 720 + 1440) % 1440;
  const alert = () => Nest.alert;

  // ---------- 存起来：今晚醒了几次、昨晚醒了几次、白天被丢了多少 ----------
  // 程序关了再开，赖床、打盹、一晚上最多自己醒两次这些还接得上
  const SAVE_KEY = 'nest.life';
  const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const saved = (() => { try { return JSON.parse(store.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } })();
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

  // ---------- 每晚的计划 ----------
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
    return plan;
  }
  const planOf = (c) => today().get(c);

  // 天亮时窗帘开着早醒一会儿，拉着就赖一会儿床；夜里醒得多也赖床
  const wakeAt = (p) => Math.min(NIGHT_END + 40, p.wake + (Nest.room.curt === 'open' ? -CURTAIN_SHIFT : CURTAIN_SHIFT) +
    Math.min(40, LIE_IN * Math.max(0, p.wakes - 1)));

  const life = {};
  life.tucked = null;              // 今晚乌鸦给她盖过被子没（盖过就是那晚的 day）

  // 按作息这会儿是睡觉的时候（不管醒没醒着）
  life.bedtime = (c) => {
    const m = noonMin(), p = planOf(c);
    return m >= p.bed && m < wakeAt(p);
  };
  // 离今晚睡觉还有几分钟（已经过了就是 0）
  life.untilBed = (c) => Math.max(0, planOf(c).bed - noonMin());
  // 这会儿该不该睡：白天的小盹，或者睡觉时间又没醒着
  life.sleepy = (c) => {
    if (c.napUntil && Nest.clock < c.napUntil) return true;
    return life.bedtime(c) && !alert().awake(c);
  };
  // 今天有多累：昨晚醒的次数（最多 3）加上白天被丢的（最多 ROMP_MAX）
  life.tired = (c) => Math.min(3, planOf(c).tired) + Math.min(ROMP_MAX, (c.romp || 0) / 6);

  // ---------- 弄醒 ----------
  // 把 c 弄醒，how 是怎么醒的（wake.js 各演一段）；自己醒的今晚醒够了就醒不了，返回 false
  // opts：user 是你弄醒的（不设上限）；half 指定半醒还是醒透；sec 指定醒多久（出预览视频用）
  life.wake = (c, how, opts = {}) => {
    const p = planOf(c), left = wakeAt(p) - noonMin();
    if (!opts.user && p.own >= WAKE_MAX) return false;
    if (!opts.user) p.own++;
    p.wakes++;
    save();
    c.sleepImg = null;
    c.night.byUser = !!opts.user;
    alert().forWake(c, { halfChance: HALF[how] ?? 0, morning: left < NEAR_MORNING, sec: opts.sec, half: opts.half });
    Nest.wake.start(c, how);
    return true;
  };
  // 今晚第几次被你拽下来（起床气用）
  life.pulled = (c) => { const n = ++planOf(c).pulls; save(); return n; };
  // 睡着被拽下来直接丢进水里：算被拽一次、醒一次（alert.js 的 splash 叫）
  life.countPull = (c) => { planOf(c).wakes++; life.pulled(c); };

  // 被拎起来（creature.js）：睡觉时间被拽下来的记一笔，落地以后迷糊一下（disturb.js 的 afterPull）；本来就半夜醒着的，被折腾一下更精神
  life.pickedUp = (c) => {
    c.sleepImg = null;
    c.floorBed = false;
    if (alert().awake(c)) return alert().bump(c, 15);
    c.night.pulled = !c.napUntil && life.bedtime(c);
  };
  // 被丢出去（creature.js）：白天真丢出去才记一分，丢多了下午稍微容易打盹
  life.thrown = (c, speed) => {
    if (life.bedtime(c) || speed < ROMP_THROW) return;
    c.romp = (c.romp || 0) + 1;
    save();
  };
  // 每帧（main.js）：白天被丢的分慢慢消
  life.update = (dt) => {
    for (const c of Nest.creatures) if (c.romp && !life.bedtime(c)) c.romp = Math.max(0, c.romp - dt / 60 / ROMP_DECAY);
  };

  // 睡着时每帧看一眼（creature.js）：到了失眠的点就自己醒
  life.tick = (c) => {
    if (c.napUntil) return;
    const p = planOf(c);
    if (p.insomnia === null || noonMin() < p.insomnia) return;
    p.insomnia = null;
    life.wake(c, 'self');                                             // 自己失眠一定醒透
  };

  // 睡着的那一刻（creature.js、wake.js）：清醒值归零；另一只要不要跟着
  life.fellAsleep = (c) => {
    alert().reset(c);
    const o = other(c), m = noonMin();
    // 另一只也困着醒着：多半跟着困了
    if (alert().drowsy(o) && chance(0.7)) alert().drowse(o, rnd(10, 40));
    if (c.napUntil || o.inBed() || alert().awake(o) || m < BED[0] - 60) return;    // 半夜醒着的那只不改它的作息
    const po = planOf(o);
    if (c === Nest.crow) {
      // 乌鸦睡了，小鱼多半跟着去；小概率还不困，再闹一阵
      po.bed = chance(0.8) ? Math.min(po.bed, m + rnd(0, 1)) : Math.min(po.bed, m + rnd(20, 60));
    } else if (chance(0.5)) {
      po.bed = Math.min(po.bed, m + rnd(0, 1));                 // 小鱼先睡，乌鸦一半时候也去
    } else {
      po.bed = Math.max(po.bed, m + rnd(30, 90));               // 另一半他还醒着
    }
  };

  // 晚上把灯关了（room.js）：都早点睡；乌鸦埋着的头也抬回来
  life.lampOff = () => {
    for (const c of Nest.creatures) c.sleepImg = null;
    const m = noonMin();
    if (m < BED[0] - 120 || m >= NIGHT_END) return;
    for (const p of today().values()) p.bed = Math.min(p.bed, m + rnd(2, 10));
  };
  // 睡觉时间把灯打开（room.js）：睡着的被晃到，乌鸦多半醒、小鱼多半缩一缩接着睡（disturb.js 的 dazzled）
  // by 是谁开的：你开的不限次数，另一只开的算它自己醒
  life.lampOn = (by) => {
    for (const c of Nest.creatures) {
      if (!c.asleep() || c.napUntil || !life.bedtime(c)) continue;
      if (Nest.roll(alert().wakeChance(c, 0.5), 'lampWake') && life.wake(c, 'lamp', { user: by === 'user' })) continue;
      Nest.wake.dazzled(c);
    }
  };

  // ---------- 发呆够了，干点什么（creature.js 的 think）；返回 true 表示安排好了，否则就随便走走 ----------
  life.decide = (c) => {
    if (c.night.pulled) { c.night.pulled = false; Nest.wake.afterPull(c); return true; }      // 半夜被拽下来刚落地
    if (life.sleepy(c)) { toBed(c); return true; }
    if (alert().drowsy(c)) { Nest.wake.decide(c); return true; }                  // 半夜醒着困着，在屋里慢吞吞转转
    // 半夜醒着但精神（清醒值 70 以上），或者白天：干自己的事
    return watchOver(c) || Nest.chores.daytime(c) || Nest.props.decide(c) || Nest.shineActs.decide(c) ||
      Nest.acts.idleAction(c) || nestTime(c);
  };

  // 该睡了：半夜醒着困够了的，离窝远偶尔就地在地上睡着，不然回窝点着头睡过去；白天的小盹直接去；
  // 晚上头一回去睡，先看看灯和窗帘（chores.js）
  function toBed(c) {
    if (c.night.awake) {
      if (!c.inNest() && Math.abs(c.x - c.nest.approach) > 40 && Nest.roll(0.25, 'dozeOff')) return Nest.wake.dozeOff(c);
      return Nest.chores.beforeBed(c, () => c.intoNest(() => Nest.wake.fallAsleep(c)));
    }
    if (c.napUntil) return c.goToBed();
    Nest.chores.beforeBed(c, () => c.goToBed());
  }

  // 乌鸦醒着、小鱼在窝里睡：晚上隔一阵去窝边看看她，早上就在窝边等她醒；
  // 白天她打个小盹，他一半时候过去看一眼（一个盹只看一回），就去忙自己的
  function watchOver(c) {
    const o = other(c);
    if (c !== Nest.crow || !o.inBed()) return false;
    const stand = (sec) => c.goTo(c.nest.approach - 4, () => { c.face = 1; c.idle(sec); });
    if (o.napUntil) {
      if (life.glancedNap === o.napUntil || !chance(0.5)) return false;
      life.glancedNap = o.napUntil;
      stand(rnd(2, 3));
      return true;
    }
    const morning = noonMin() >= CROW_WAKE[0] - 30;
    // 晚上头一回去看她：一半时候顺手给她盖被子（一晚一次）
    if (!morning && !life.tucked && o.asleep() && chance(0.5)) {
      life.tucked = day;
      Nest.acts.tuckIn(c);
      return true;
    }
    if (!morning && !chance(0.35)) return false;
    stand(morning ? rnd(3, 6) : rnd(2.5, 4));
    return true;
  }

  // 白天偶尔去窝里玩（acts.js 挑玩什么），下午偶尔打个小盹；越累越容易打盹
  function nestTime(c) {
    const tired = life.tired(c);
    if (noonMin() >= BED[0] - 60 || !chance(0.15 + 0.05 * tired)) return false;
    const h = Nest.minutes() / 60;
    if (h >= 13 && h < 17 && chance(0.2 + 0.2 * tired)) c.goNap(rnd(12, 25) + 5 * tired);
    else Nest.acts.nestPlay(c);
    return true;
  }

  Nest.life = life;
})();
