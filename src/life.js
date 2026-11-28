// 作息和两只一起过日子的规矩
// 时间都用"从中午算起的分钟"：晚上 9 点 = 540，凌晨 1 点 = 780，早上 6 点 = 1080
(() => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const chance = (p) => Math.random() < p;

  const BED = [540, 780];          // 每晚各自抽一个睡觉的点：9 点到凌晨 1 点
  const CROW_WAKE = [1080, 1150];  // 乌鸦 6 点到 7 点多醒
  const FISH_WAKE = [1110, 1200];  // 小鱼 6 点半到 8 点醒
  const NIGHT_END = 1200;          // 早上 8 点以后一律醒着

  const noonMin = () => (Nest.minutes() - 720 + 1440) % 1440;

  const plan = new Map();          // 每只：{ bed, wake }
  let day = null;                  // 哪一晚的计划（按中午换天）
  function roll() {
    const crow = Nest.crow, fish = Nest.fish;
    plan.set(crow, { bed: rnd(...BED), wake: rnd(...CROW_WAKE) });
    plan.set(fish, { bed: rnd(...BED), wake: rnd(...FISH_WAKE) });
    // 多半乌鸦先醒
    if (chance(0.8) && plan.get(crow).wake > plan.get(fish).wake) {
      const a = plan.get(crow).wake; plan.get(crow).wake = plan.get(fish).wake; plan.get(fish).wake = a;
    }
  }
  function today() {
    const d = new Date(Date.now() - 12 * 3600 * 1000).toDateString() + (Nest.fakeDay || '');
    if (d !== day) { day = d; life.tucked = null; roll(); }
  }

  const other = (c) => (c === Nest.crow ? Nest.fish : Nest.crow);
  const asleep = (c) => c.state === 'sleep' || c.state === 'settle';
  const life = {};

  // 这会儿该不该睡
  life.sleepy = (c) => {
    today();
    if (c.napUntil && Nest.clock < c.napUntil) return true;     // 白天的小盹
    const m = noonMin(), p = plan.get(c);
    return m >= p.bed && m < Math.min(p.wake, NIGHT_END);
  };

  // 睡着的那一刻：另一只要不要跟着
  life.fellAsleep = (c) => {
    today();
    const o = other(c), m = noonMin();
    if (c.napUntil || asleep(o) || m < BED[0] - 60) return;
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

  // 晚上把灯关了：都早点睡
  life.lampOff = () => {
    const m = noonMin();
    if (m < BED[0] - 120 || m >= NIGHT_END) return;
    today();
    for (const p of plan.values()) p.bed = Math.min(p.bed, m + rnd(2, 10));
  };

  // 发呆够了，干点什么；返回 true 表示安排好了，否则就随便走走
  life.decide = (c) => {
    const o = other(c), n = c.nest;
    if (life.sleepy(c)) { c.goToBed(); return true; }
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
