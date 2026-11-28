// 作息和两只一起过日子的规矩
// 时间都用"从中午算起的分钟"：晚上 9 点 = 540，凌晨 1 点 = 780，早上 6 点 = 1080
// 晚上平时一觉睡到天亮；偶尔被弄醒（半夜被拽下来、开灯、自己失眠、被另一只弄醒），
// 醒一阵是"困着醒着"，困了自己再睡。醒了以后怎么演在 wake.js
(() => {
  const { rnd, chance, other } = Nest;

  const BED = [540, 780];          // 每晚各自抽一个睡觉的点：9 点到凌晨 1 点
  const CROW_WAKE = [1080, 1150];  // 乌鸦 6 点到 7 点多醒
  const FISH_WAKE = [1110, 1200];  // 小鱼 6 点半到 8 点醒
  const NIGHT_END = 1200;          // 早上 8 点以后一律醒着
  const CURTAIN_SHIFT = 15;        // 天亮时窗帘开着早醒这么多分钟，拉着就多赖这么久
  const INSOMNIA = 0.2;            // 每晚有这么大机会，其中一只半夜自己醒一次
  const WAKE_MAX = 2;              // 一晚上每只最多被弄醒几次，到数了怎么弄都接着睡
  const AWAKE = [180, 900];        // 醒一次困着醒着多少秒：3 到 15 分钟
  const NEAR_MORNING = 30;         // 离起床不到这么多分钟被弄醒，就干脆不睡了

  const noonMin = () => (Nest.minutes() - 720 + 1440) % 1440;

  const plan = new Map();          // 每只：{ bed, wake, wakes（今晚被弄醒几次）, insomnia（几点自己醒，没有就是 null） }
  let day = null;                  // 哪一晚的计划（按中午换天）
  function roll() {
    const crow = Nest.crow, fish = Nest.fish;
    plan.set(crow, { bed: rnd(...BED), wake: rnd(...CROW_WAKE), wakes: 0, insomnia: null });
    plan.set(fish, { bed: rnd(...BED), wake: rnd(...FISH_WAKE), wakes: 0, insomnia: null });
    // 多半乌鸦先醒
    if (chance(0.8) && plan.get(crow).wake > plan.get(fish).wake) {
      const a = plan.get(crow).wake; plan.get(crow).wake = plan.get(fish).wake; plan.get(fish).wake = a;
    }
    // 偶尔有一只半夜自己醒：睡下一小时以后、起床一小时以前
    if (chance(INSOMNIA)) {
      const p = plan.get(chance(0.5) ? crow : fish);
      p.insomnia = rnd(p.bed + 60, p.wake - 60);
    }
  }
  function today() {
    const d = new Date(Date.now() - 12 * 3600 * 1000).toDateString() + (Nest.fakeDay || '');
    if (d !== day) { day = d; life.tucked = null; roll(); }
  }

  const asleep = (c) => c.state === 'sleep' || c.state === 'settle';
  // 天亮时窗帘开着早醒一会儿，拉着就赖一会儿床
  const wakeAt = (p) => Math.min(NIGHT_END, p.wake + (Nest.room.curt === 'open' ? -CURTAIN_SHIFT : CURTAIN_SHIFT));
  // 按作息这会儿是睡觉的时候（不管醒没醒着）
  function bedtime(c) {
    today();
    const m = noonMin(), p = plan.get(c);
    return m >= p.bed && m < wakeAt(p);
  }
  const life = {};

  life.awake = (c) => c.awakeUntil > Nest.clock;
  // 半夜醒着：困着
  life.drowsy = (c) => life.awake(c) && bedtime(c);

  // 这会儿该不该睡
  life.sleepy = (c) => {
    if (c.napUntil && Nest.clock < c.napUntil) return true;     // 白天的小盹
    return bedtime(c) && !life.awake(c);
  };

  // 把 c 弄醒，how 是怎么醒的（wake.js 各演一段）；今晚醒够了就醒不了，返回 false
  // sec 只给出预览视频用，指定醒多久
  life.wake = (c, how, sec) => {
    today();
    const p = plan.get(c), left = wakeAt(p) - noonMin();
    if (p.wakes >= WAKE_MAX) return false;
    p.wakes++;
    c.sleepImg = null;
    c.awakeFrom = Nest.clock;
    c.awakeUntil = Nest.clock + (sec ?? (left < NEAR_MORNING ? (left + 1) * 60 : rnd(...AWAKE)));
    Nest.wake.start(c, how);
    return true;
  };

  // 被拎起来：睡觉时间被拽下来的记一笔，落地以后迷糊一下（wake.js）；
  // 本来就困着醒着的，再折腾一下又多醒一阵
  life.pickedUp = (c) => {
    c.sleepImg = null;
    if (life.drowsy(c)) c.awakeUntil = Math.max(c.awakeUntil, Nest.clock + rnd(120, 400));
    else c.pulled = !c.napUntil && bedtime(c);
  };

  // 睡着时每帧看一眼：到了失眠的点就自己醒
  life.tick = (c) => {
    if (c.napUntil) return;
    today();
    const p = plan.get(c);
    if (p.insomnia === null || noonMin() < p.insomnia) return;
    p.insomnia = null;
    life.wake(c, 'self');
  };

  // 睡着的那一刻：另一只要不要跟着
  life.fellAsleep = (c) => {
    today();
    c.awakeFrom = null;
    const o = other(c), m = noonMin();
    // 另一只也困着醒着：多半跟着困了
    if (life.drowsy(o) && chance(0.7)) o.awakeUntil = Math.min(o.awakeUntil, Nest.clock + rnd(10, 40));
    if (c.napUntil || asleep(o) || life.awake(o) || m < BED[0] - 60) return;    // 半夜醒着的那只不改它的作息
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

  // 睡觉时间把灯打开：睡着的被晃到，一半时候醒过来，一半缩一缩接着睡（wake.js 的 dazzled）
  life.lampOn = () => {
    for (const c of Nest.creatures) {
      if (c.state !== 'sleep' || c.napUntil || !bedtime(c)) continue;
      if (('lampWake' in Nest.wake.force ? Nest.wake.force.lampWake : chance(0.5)) && life.wake(c, 'lamp')) continue;
      Nest.wake.dazzled(c);
    }
  };

  // 发呆够了，干点什么；返回 true 表示安排好了，否则就随便走走
  life.decide = (c) => {
    const o = other(c), n = c.nest;
    if (c.pulled) { c.pulled = false; Nest.wake.afterPull(c); return true; }      // 半夜被拽下来刚落地
    if (life.sleepy(c)) {
      if (c.awakeFrom) c.intoNest(() => Nest.wake.fallAsleep(c));                 // 困着醒着够了，回窝点着头睡过去
      else c.goToBed();
      return true;
    }
    if (life.drowsy(c)) { Nest.wake.decide(c); return true; }                      // 半夜醒着，在屋里慢吞吞转转
    const m = noonMin();
    // 乌鸦醒着、小鱼在窝里睡：晚上隔一阵去窝边看看她；早上就在窝边等她醒
    if (c === Nest.crow && asleep(o)) {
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
    // 地上有亮片：他多半回去捡起来接着藏，她可能先去拱着玩（shine.js）
    if (Nest.shineActs.decide(c)) return true;
    // 发呆时的小动作：理毛、看窗外（reactions.js）
    if (Nest.acts.idleAction(c)) return true;
    // 白天偶尔去窝里玩（acts.js 挑玩什么），下午偶尔打个小盹
    if (m < BED[0] - 60 && chance(0.15)) {
      const h = Nest.minutes() / 60;
      if (h >= 13 && h < 17 && chance(0.2)) c.goNap(rnd(12, 25));
      else Nest.acts.nestPlay(c);
      return true;
    }
    return false;
  };

  Nest.life = life;
})();
