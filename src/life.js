// 作息计划和清醒值，管几点睡，几点醒，半夜醒着有多精神，还有白天发呆做什么。
// 预览可指定 lampWake 和 dozeOff。
(() => {
  const { rnd, chance, other } = Nest;

  // 清醒值从零到一百，十五以下睡，四十五以下半醒，七十以下醒透困眼，七十以上精神。
  const SLEEP_LINE = 15, HALF_LINE = 45, BRIGHT_LINE = 70;
  const FAST = 0.5, SLOW = 0.07;
  const LAMP_ON = 0.6;
  const NATURE = {
    crow: { wake: 0.1, half: -0.1, gain: 1.2, drop: 0.9 },
    fish: { wake: -0.1, half: 0.1, gain: 0.85, drop: 1 },
  };
  const AWAKE = [180, 900];
  const HALF_AWAKE = [20, 60];
  const WATER_FISH = 75;
  const CALM_SEC = 300;
  const GROGGY = [40, 100];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const nature = (c) => NATURE[c.name];
  const alertFor = (sec) => (sec <= 60 ? SLEEP_LINE + sec * FAST : Math.min(100, HALF_LINE + (sec - 60) * SLOW));

  const alert = {};
  alert.night = () => ({
    alert: 0, awake: false, stayUp: false, byUser: false, pulled: false, calmUntil: 0,
    annoy: 0, annoyT: 0, mood: null, quiet: false, lit: false, lightChecked: false,
  });

  const bedtime = (c) => life.bedtime(c);
  alert.awake = (c) => bedtime(c) && c.night.alert > SLEEP_LINE;
  alert.drowsy = (c) => alert.awake(c) && c.night.alert < BRIGHT_LINE;
  alert.half = (c) => alert.awake(c) && c.night.alert < HALF_LINE;
  alert.groggy = (c) => (c.groggyUntil || 0) > Nest.clock;
  alert.dozy = (c) => alert.drowsy(c) || alert.groggy(c) || (bedtime(c) && c.night.awake && c.night.alert < BRIGHT_LINE);
  alert.sleepiness = (c) => clamp(1 - (c.night.alert - HALF_LINE) / 40, 0, 1);
  alert.wakeChance = (c, p) => clamp(p + nature(c).wake, 0, 1);

  alert.value = (c) => {
    if (c.inBed()) return c.napUntil ? 20 : 0;
    if (alert.awake(c)) return Math.round(c.night.alert);
    if (bedtime(c)) return 10;
    if (alert.groggy(c)) return 50;
    const h = Nest.minutes() / 60;
    let v = h >= 13 && h < 16 ? 72 : 90;
    if (life.untilBed(c) <= 60) v = 60;
    return Math.round(clamp(v - 4 * life.tired(c), 30, 100));
  };

  alert.bump = (c, amt) => {
    if (alert.awake(c)) c.night.alert = Math.min(100, c.night.alert + amt * nature(c).gain);
  };
  alert.drowse = (c, sec) => {
    if (alert.awake(c)) c.night.alert = Math.min(c.night.alert, SLEEP_LINE + sec * FAST);
  };
  alert.fullyUp = (c) => {
    if (alert.awake(c)) c.night.alert = Math.max(c.night.alert, HALF_LINE + 5);
  };
  alert.keepDrowsy = (c, sec) => {
    if (!bedtime(c)) return;
    c.night.alert = Math.max(c.night.alert, Math.min(HALF_LINE - 1, SLEEP_LINE + sec * FAST));
    c.night.awake = true;
  };
  alert.reset = (c) => { Object.assign(c.night, { alert: 0, awake: false, stayUp: false }); };

  alert.forWake = (c, { halfChance, morning, sec, half: want }) => {
    const half = !morning && (want ?? Math.random() < clamp(halfChance + nature(c).half, 0, 1));
    Object.assign(c.night, {
      awake: true, stayUp: morning,
      alert: morning ? 60 : alertFor(sec ?? rnd(...(half ? HALF_AWAKE : AWAKE))),
      mood: null, quiet: false, annoy: 0, lit: false, lightChecked: false,
    });
  };

  // 被丢进水里时乌鸦一下醒透带火，小鱼被凉水激醒。
  alert.splash = (c) => {
    if (!bedtime(c)) return;
    if (c.night.pulled) {
      c.night.pulled = false;
      life.countPull(c);
      Object.assign(c.night, { awake: true, byUser: true, lightChecked: false });
    }
    if (!c.night.awake) return;
    c.night.stayUp = false;
    if (c === Nest.crow) {
      c.night.alert = 100;
      c.angryShake = true;
    } else {
      c.night.alert = Math.max(WATER_FISH, c.night.alert);
      c.night.calmUntil = Nest.clock + CALM_SEC;
    }
  };
  alert.jolt = (c) => alert.bump(c, 10);
  alert.sawStar = () => {
    if (Nest.room.curt !== 'open') return;
    for (const c of Nest.creatures) alert.bump(c, 10);
  };
  alert.wokeUp = (c) => { c.groggyUntil = Nest.clock + rnd(...GROGGY); };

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

  // 作息按中午算起的分钟计数，晚上九点是五百四十，早上六点是一千零八十。
  const BED = [540, 780];
  const CROW_WAKE = [1080, 1150];
  const FISH_WAKE = [1110, 1200];
  const NIGHT_END = 1200;
  const CURTAIN_SHIFT = 15;
  const INSOMNIA = 0.2;
  const WAKE_MAX = 2;
  const HALF = { self: 0, pulled: 0, lamp: 0.65, nudged: 0.7, startle: 0.6, poked: 0.6, stirred: 0.7 };
  const LIE_IN = 10;
  const NEAR_MORNING = 30;
  const ROMP_DECAY = 10;
  const ROMP_THROW = 80;
  const ROMP_MAX = 1;

  const noonMin = () => (Nest.minutes() - 720 + 1440) % 1440;

  // 存今晚和昨晚醒过几次，还有白天被丢的分。
  const SAVE_KEY = 'nest.life';
  const store = (() => { try { return window.localStorage; } catch { return null; } })();
  const saved = (() => { try { return JSON.parse(store && store.getItem(SAVE_KEY)) || {}; } catch { return {}; } })();
  function save() {
    if (!store) return;
    const counts = (c) => { const p = plan.get(c); return { wakes: p.wakes, own: p.own, pulls: p.pulls }; };
    try {
      store.setItem(SAVE_KEY, JSON.stringify({
        day, at: Date.now(),
        crow: counts(Nest.crow), fish: counts(Nest.fish),
        romp: { crow: Nest.crow.romp || 0, fish: Nest.fish.romp || 0 },
      }));
    } catch {}
  }

  const plan = new Map();
  let day = null;
  const dayKey = (hoursAgo) => new Date(Date.now() - hoursAgo * 3600 * 1000).toDateString() + (Nest.fakeDay || '');
  function rollPlan() {
    const crow = Nest.crow, fish = Nest.fish;
    const first = plan.size === 0;
    const fresh = (c, wake) => {
      const lastNight = first ? (saved.day === dayKey(36) ? saved[c.name]?.wakes : 0) : plan.get(c).wakes;
      const p = { bed: rnd(...BED), wake: rnd(...wake), insomnia: null, wakes: 0, own: 0, pulls: 0, tired: lastNight || 0 };
      if (first && saved.day === day) Object.assign(p, saved[c.name]);
      return p;
    };
    plan.set(crow, fresh(crow, CROW_WAKE));
    plan.set(fish, fresh(fish, FISH_WAKE));
    if (chance(0.8) && plan.get(crow).wake > plan.get(fish).wake) {
      const a = plan.get(crow).wake; plan.get(crow).wake = plan.get(fish).wake; plan.get(fish).wake = a;
    }
    if (chance(INSOMNIA)) {
      const p = plan.get(chance(0.5) ? crow : fish);
      p.insomnia = rnd(p.bed + 60, p.wake - 60);
    }
    if (first && saved.romp) {
      const gone = (Date.now() - (saved.at || 0)) / 60000 / ROMP_DECAY;
      for (const c of [crow, fish]) c.romp = Math.max(0, (saved.romp[c.name] || 0) - gone);
    }
    save();
  }
  function today() {
    const d = dayKey(12);
    if (d !== day) { day = d; life.tucked = null; rollPlan(); }
    return plan;
  }
  const planOf = (c) => today().get(c);

  const wakeAt = (p) => Math.min(
    NIGHT_END + 40,
    p.wake + (Nest.room.curt === 'open' ? -CURTAIN_SHIFT : CURTAIN_SHIFT) + Math.min(40, LIE_IN * Math.max(0, p.wakes - 1)),
  );

  const life = { tucked: null };

  life.bedtime = (c) => {
    const m = noonMin(), p = planOf(c);
    return m >= p.bed && m < wakeAt(p);
  };
  life.untilBed = (c) => Math.max(0, planOf(c).bed - noonMin());
  life.sleepy = (c) => {
    if (c.napUntil && Nest.clock < c.napUntil) return true;
    return life.bedtime(c) && !alert.awake(c);
  };
  life.tired = (c) => Math.min(3, planOf(c).tired) + Math.min(ROMP_MAX, (c.romp || 0) / 6);

  life.wake = (c, how, opts = {}) => {
    const p = planOf(c), left = wakeAt(p) - noonMin();
    if (!opts.user && p.own >= WAKE_MAX) return false;
    if (!opts.user) p.own++;
    p.wakes++;
    save();
    c.sleepImg = null;
    c.night.byUser = !!opts.user;
    alert.forWake(c, { halfChance: HALF[how] ?? 0, morning: left < NEAR_MORNING, sec: opts.sec, half: opts.half });
    Nest.wake.start(c, how);
    return true;
  };
  life.pulled = (c) => { const n = ++planOf(c).pulls; save(); return n; };
  life.countPull = (c) => { planOf(c).wakes++; life.pulled(c); };

  life.pickedUp = (c) => {
    c.sleepImg = null;
    c.floorBed = false;
    if (alert.awake(c)) return alert.bump(c, 15);
    c.night.pulled = !c.napUntil && life.bedtime(c);
  };
  life.thrown = (c, speed) => {
    if (life.bedtime(c) || speed < ROMP_THROW) return;
    c.romp = (c.romp || 0) + 1;
    save();
  };
  life.update = (dt) => {
    for (const c of Nest.creatures) if (c.romp && !life.bedtime(c)) c.romp = Math.max(0, c.romp - dt / 60 / ROMP_DECAY);
  };

  life.tick = (c) => {
    if (c.napUntil) return;
    const p = planOf(c);
    if (p.insomnia === null || noonMin() < p.insomnia) return;
    p.insomnia = null;
    life.wake(c, 'self');
  };

  life.fellAsleep = (c) => {
    alert.reset(c);
    const o = other(c), m = noonMin();
    if (alert.drowsy(o) && chance(0.7)) alert.drowse(o, rnd(10, 40));
    if (c.napUntil || o.inBed() || alert.awake(o) || m < BED[0] - 60) return;
    const po = planOf(o);
    if (c === Nest.crow) {
      po.bed = chance(0.8) ? Math.min(po.bed, m + rnd(0, 1)) : Math.min(po.bed, m + rnd(20, 60));
    } else if (chance(0.5)) {
      po.bed = Math.min(po.bed, m + rnd(0, 1));
    } else {
      po.bed = Math.max(po.bed, m + rnd(30, 90));
    }
  };

  life.lampOff = () => {
    for (const c of Nest.creatures) c.sleepImg = null;
    const m = noonMin();
    if (m < BED[0] - 120 || m >= NIGHT_END) return;
    for (const p of today().values()) p.bed = Math.min(p.bed, m + rnd(2, 10));
  };
  life.lampOn = (by) => {
    for (const c of Nest.creatures) {
      if (!c.asleep() || c.napUntil || !life.bedtime(c)) continue;
      if (Nest.roll(alert.wakeChance(c, 0.5), 'lampWake') && life.wake(c, 'lamp', { user: by === 'user' })) continue;
      Nest.wake.dazzled(c);
    }
  };

  // 发呆完按顺序挑一件事做。
  life.decide = (c) => {
    if (c.night.pulled) { c.night.pulled = false; Nest.wake.afterPull(c); return true; }
    if (life.sleepy(c)) { toBed(c); return true; }
    if (alert.drowsy(c)) { Nest.wake.decide(c); return true; }
    return watchOver(c) || Nest.chores.daytime(c) || Nest.props.decide(c) || Nest.shineActs.decide(c) ||
      Nest.acts.idleAction(c) || nestTime(c);
  };

  function toBed(c) {
    if (c.night.awake) {
      if (!c.inNest() && Math.abs(c.x - c.nest.approach) > 40 && Nest.roll(0.25, 'dozeOff')) return Nest.wake.dozeOff(c);
      return Nest.chores.beforeBed(c, () => c.intoNest(() => Nest.wake.fallAsleep(c)));
    }
    if (c.napUntil) return c.goToBed();
    Nest.chores.beforeBed(c, () => c.goToBed());
  }

  // 小鱼睡在窝里时，乌鸦偶尔过去看一眼，晚上顺手盖被子。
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
    if (!morning && !life.tucked && o.asleep() && chance(0.5)) {
      life.tucked = day;
      Nest.acts.tuckIn(c);
      return true;
    }
    if (!morning && !chance(0.35)) return false;
    stand(morning ? rnd(3, 6) : rnd(2.5, 4));
    return true;
  }

  function nestTime(c) {
    const tired = life.tired(c);
    if (noonMin() >= BED[0] - 60 || !chance(0.15 + 0.05 * tired)) return false;
    const h = Nest.minutes() / 60;
    if (h >= 13 && h < 17 && chance(0.2 + 0.2 * tired)) c.goNap(rnd(12, 25) + 5 * tired);
    else Nest.acts.nestPlay(c);
    return true;
  }

  Nest.life = life;
  // 清醒值模块就绪后再建两只，这样初始就能领到今晚的小本子。
  Nest.spawnCreatures();
})();
