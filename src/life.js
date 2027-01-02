// 作息计划和清醒值，管几点睡，几点醒，半夜醒着有多精神，还有白天发呆做什么。
// 预览可指定 lampWake 和 dozeOff。
(() => {
  const { rnd, chance, other, clamp } = Nest;
  const hasPlace = (...k) => Nest.hasPlace(...k);

  // 夜间清醒值参数照旧：十五以下睡，四十五以下半醒，七十以下醒透困眼，七十以上精神。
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

  // 真实连续清醒值参数：乌鸦六分钟掉 1，50 以下显得困，35 以下打盹至 85 醒；小鱼四分钟掉 1，60 以下打盹至 80 醒；刚醒半小时不打盹，最低 25。
  const WAKE_SAVE_KEY = 'nest.wake';
  const WAKE_FLOOR = 25;
  const DAY_WAKE_DROP = { crow: 1 / 360, fish: 1 / 240 };
  const DOZY_LINE = { crow: 50, fish: 60 };
  const NAP_LINE = { crow: 35, fish: 60 };
  const NAP_RISE = 5 / 60;
  const NAP_TARGET = { crow: [83, 87], fish: [78, 82] };
  const NAP_COOL_SEC = 1800;
  const NIGHT_SLEEP_RISE = 1 / 90;
  const NIGHT_AWAKE_RATE = 0.25;
  const WAKE_SAVE_EVERY = 30;
  let napSeq = 0;
  let wakeSaveTimer = 0;
  let wakeInited = false;
  const wakeListeners = [];
  function notifyWake() {
    for (const fn of wakeListeners) {
      try { fn(); } catch {}
    }
  }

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
  alert.dayDrowsy = (c) => !bedtime(c) && !c.inBed() && (c.wake ?? 90) < DOZY_LINE[c.name];
  alert.half = (c) => alert.awake(c) && c.night.alert < HALF_LINE;
  alert.groggy = (c) => (c.groggyUntil || 0) > Nest.clock;
  alert.dozy = (c) => alert.drowsy(c) || alert.groggy(c) || alert.dayDrowsy(c) || (bedtime(c) && c.night.awake && c.night.alert < BRIGHT_LINE);
  alert.sleepiness = (c) => clamp(1 - (c.night.alert - HALF_LINE) / 40, 0, 1);
  alert.wakeChance = (c, p) => clamp(p + nature(c).wake, 0, 1);
  alert.dozyLine = (c) => DOZY_LINE[c.name];
  alert.napLine = (c) => NAP_LINE[c.name];

  alert.value = (c) => Math.round(clamp(c.wake ?? 90, WAKE_FLOOR, 100));

  function saveWake() {
    if (!Nest.crow || !Nest.fish) return;
    const now = Date.now();
    const pack = (c) => ({
      val: Math.round(clamp(c.wake ?? 90, WAKE_FLOOR, 100) * 10) / 10,
      napCoolUntilAt: (c.napCoolLeft || 0) > 0 ? Math.round(now + c.napCoolLeft * 1000) : 0,
    });
    Nest.store.set(WAKE_SAVE_KEY, {
      crow: pack(Nest.crow),
      fish: pack(Nest.fish),
      at: now,
    });
  }

  function simulateOfflineWake(name, startVal, startMs, endMs, coolUntilMs, endNoonMin, bedMin, wakeMin) {
    const maxSpan = 24 * 3600 * 1000;
    const span = Math.max(0, endMs - startMs);
    let t = span > maxSpan ? endMs - maxSpan : startMs;
    let val = clamp(startVal, WAKE_FLOOR, 100);
    let coolLeft = Math.max(0, (coolUntilMs - t) / 1000);
    let napping = false;
    const drop = DAY_WAKE_DROP[name];
    const napLine = NAP_LINE[name];
    const napGoal = (NAP_TARGET[name][0] + NAP_TARGET[name][1]) / 2;
    const stepMs = 5 * 60 * 1000;
    while (t < endMs) {
      const nextT = Math.min(endMs, t + stepMs);
      const sec = (nextT - t) / 1000;
      const midT = t + (nextT - t) * 0.5;
      const m = ((endNoonMin - (endMs - midT) / 60000) % 1440 + 1440) % 1440;
      const inNight = m >= bedMin && m < wakeMin;
      coolLeft = Math.max(0, coolLeft - sec);
      if (inNight) {
        napping = false;
        val = Math.min(100, val + NIGHT_SLEEP_RISE * sec);
      } else if (napping) {
        val = Math.min(100, val + NAP_RISE * sec);
        if (val >= napGoal) {
          napping = false;
          coolLeft = NAP_COOL_SEC;
        }
      } else {
        val = Math.max(WAKE_FLOOR, val - drop * sec);
        const needNap = name === 'crow' ? val <= napLine : val < napLine;
        const nearBed = m < bedMin && bedMin - m <= 10;
        if (needNap && coolLeft <= 0 && !nearBed) napping = true;
      }
      t = nextT;
    }
    return { val: clamp(val, WAKE_FLOOR, 100), coolLeft };
  }

  alert.init = () => {
    if (wakeInited || !Nest.crow || !Nest.fish) return;
    wakeInited = true;
    const now = Date.now();
    const raw = Nest.store.get(WAKE_SAVE_KEY, null);
    const hasRaw = raw && typeof raw === 'object';
    const at = hasRaw && typeof raw.at === 'number' && Number.isFinite(raw.at) ? raw.at : now;
    const endNoonMin = noonMin();
    for (const c of Nest.creatures) {
      const p = planOf(c);
      const wMin = wakeAt(p);
      const rec = hasRaw && raw[c.name] && typeof raw[c.name] === 'object' ? raw[c.name] : null;
      if (rec && typeof rec.val === 'number' && Number.isFinite(rec.val)) {
        const coolUntil = typeof rec.napCoolUntilAt === 'number' && Number.isFinite(rec.napCoolUntilAt) ? rec.napCoolUntilAt : 0;
        const sim = simulateOfflineWake(c.name, rec.val, at, now, coolUntil, endNoonMin, p.bed, wMin);
        c.wake = sim.val;
        c.napCoolLeft = sim.coolLeft;
      } else {
        const sim = simulateOfflineWake(c.name, 100, now - 24 * 3600 * 1000, now, 0, endNoonMin, p.bed, wMin);
        c.wake = clamp(sim.val, WAKE_FLOOR, 100);
        c.napCoolLeft = 0;
      }
      c.napping = false;
      c.napTarget = 0;
    }
    saveWake();
    window.addEventListener('beforeunload', saveWake);
  };

  alert.saveWake = saveWake;
  alert.onChange = (fn) => { if (typeof fn === 'function') wakeListeners.push(fn); };
  alert.spendWake = (c, amt = 1) => {
    const n = Number(amt) || 0;
    if (!c || n <= 0) return;
    const prev = Math.round(c.wake ?? 90);
    c.wake = clamp((c.wake ?? 90) - n, WAKE_FLOOR, 100);
    saveWake();
    if (Math.round(c.wake) !== prev) notifyWake();
  };
  alert.setWake = (c, val) => {
    if (!c) return;
    c.wake = clamp(Number(val) || 0, WAKE_FLOOR, 100);
    saveWake();
    notifyWake();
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
    if (!hasPlace('window') || Nest.room.curt !== 'open') return;
    for (const c of Nest.creatures) alert.bump(c, 10);
  };
  alert.wokeUp = (c) => {
    c.groggyUntil = Nest.clock + rnd(...GROGGY);
    c.napCoolLeft = Math.max(c.napCoolLeft || 0, NAP_COOL_SEC);
    if ((c.wake ?? 90) >= 95) c.wake = 100;
    saveWake();
    notifyWake();
  };

  alert.update = (dt) => {
    const simScale = Nest.simScale || 1;
    const simDt = dt * simScale;
    const alertDt = simScale > 1 ? simDt : dt;
    let changed = false;
    for (const c of Nest.creatures) {
      if ((c.napCoolLeft || 0) > 0) c.napCoolLeft = Math.max(0, c.napCoolLeft - simDt);
      const inBedtime = bedtime(c);
      if (!inBedtime) {
        c.night = alert.night();
      } else {
        if (c.napping) { c.napping = false; c.napTarget = 0; }
        if (alert.awake(c) && !c.night.stayUp) {
          let rate = (c.night.alert >= HALF_LINE ? SLOW : FAST) * nature(c).drop;
          if (hasPlace('lamp') && Nest.room.lamp === 'on') rate *= LAMP_ON;
          if (c.night.calmUntil > Nest.clock) rate *= 1.5;
          c.night.alert = Math.max(0, c.night.alert - rate * alertDt);
        }
      }
      const prev = Math.round(c.wake ?? 90);
      if (c.inBed()) {
        const rise = c.napping ? NAP_RISE : NIGHT_SLEEP_RISE;
        c.wake = Math.min(100, (c.wake ?? 90) + rise * simDt);
      } else if (!inBedtime) {
        if (c.napping && (c.wake ?? 90) >= c.napTarget) life.endedNap(c);
        c.wake = Math.max(WAKE_FLOOR, (c.wake ?? 90) - DAY_WAKE_DROP[c.name] * simDt);
      } else {
        const target = clamp(Math.max(WAKE_FLOOR, c.night.alert), WAKE_FLOOR, 100);
        const step = NIGHT_AWAKE_RATE * Math.max(dt, Math.min(simDt, dt * 10));
        if (c.wake > target) c.wake = Math.max(target, c.wake - step);
        else if (c.wake < target) c.wake = Math.min(target, c.wake + step * 0.6);
      }
      c.wake = clamp(c.wake, WAKE_FLOOR, 100);
      if (Math.round(c.wake) !== prev) changed = true;
    }
    if (changed) notifyWake();
    wakeSaveTimer += dt;
    if (wakeSaveTimer >= WAKE_SAVE_EVERY) {
      wakeSaveTimer = 0;
      saveWake();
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
  const ROMP_THROW = 80;

  const noonMin = () => (Nest.minutes() - 720 + 1440) % 1440;

  // 存今晚和昨晚醒过几次。
  const SAVE_KEY = 'nest.life';
  const saved = Nest.store.get(SAVE_KEY, {}) || {};
  function save() {
    const counts = (c) => { const p = plan.get(c); return { wakes: p.wakes, own: p.own, pulls: p.pulls }; };
    Nest.store.set(SAVE_KEY, {
      day, at: Date.now(),
      crow: counts(Nest.crow), fish: counts(Nest.fish),
    });
  }

  const plan = new Map();
  let day = null;
  const dayKey = (hoursAgo) => new Date(Date.now() - hoursAgo * 3600 * 1000).toDateString() + (Nest.fakeDay || '');
  function rollPlan() {
    const crow = Nest.crow, fish = Nest.fish;
    const first = plan.size === 0;
    const fresh = (c, wake) => {
      const p = { bed: rnd(...BED), wake: rnd(...wake), insomnia: null, wakes: 0, own: 0, pulls: 0 };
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
    save();
  }
  function today() {
    const d = dayKey(12);
    if (d !== day) { day = d; life.tucked = null; Nest.room?.resetNightOrder?.(); rollPlan(); }
    return plan;
  }
  const planOf = (c) => today().get(c);

  const wakeAt = (p) => Math.min(
    NIGHT_END + 40,
    p.wake + (hasPlace('window') ? (Nest.room.curt === 'open' ? -CURTAIN_SHIFT : CURTAIN_SHIFT) : 0) + Math.min(40, LIE_IN * Math.max(0, p.wakes - 1)),
  );

  const life = { tucked: null };

  life.bedtime = (c) => {
    const m = noonMin(), p = planOf(c);
    return m >= p.bed && m < wakeAt(p);
  };
  life.untilBed = (c) => Math.max(0, planOf(c).bed - noonMin());
  life.sleepy = (c) => {
    if (c.napping) return (c.wake ?? 90) < c.napTarget;
    return life.bedtime(c) && !alert.awake(c);
  };

  life.beginNap = (c, target) => {
    c.napping = true;
    c.napId = ++napSeq;
    const [lo, hi] = NAP_TARGET[c.name];
    c.napTarget = Number.isFinite(target) ? clamp(target, WAKE_FLOOR + 5, 100) : rnd(lo, hi);
  };
  life.endedNap = (c) => {
    if (!c) return;
    c.napping = false;
    c.napTarget = 0;
    c.napCoolLeft = Math.max(c.napCoolLeft || 0, NAP_COOL_SEC);
    saveWake();
    notifyWake();
  };

  function canStartNap(c) {
    if (!c || bedtime(c) || c.napping || c.inBed()) return false;
    if (c.state !== 'idle' || c.pair || c.carrying || c.busy) return false;
    if (Nest.eggs?.isPlaying?.() || Nest.updateLetter?.isActive?.() || Nest.visitors?.isPresent?.() || Nest.roomShows?.isBusy?.() || Nest.roomShows?.hasPlacedSnack?.()) return false;
    if ((c.napCoolLeft || 0) > 0) return false;
    if (life.untilBed(c) <= 10) return false;
    const limit = NAP_LINE[c.name];
    return c === Nest.crow ? c.wake <= limit : c.wake < limit;
  }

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
    const wasNap = !!c.napping;
    if (wasNap) life.endedNap(c);
    c.sleepImg = null;
    c.floorBed = false;
    if (alert.awake(c)) return alert.bump(c, 15);
    c.night.pulled = !wasNap && life.bedtime(c);
  };
  life.thrown = (c, speed) => {
    if (life.bedtime(c) || speed < ROMP_THROW) return;
    alert.spendWake(c, 1);
  };

  life.tick = (c) => {
    if (c.napping || Nest.updateLetter?.blocksNightWake?.()) return;
    const p = planOf(c);
    if (p.insomnia === null || noonMin() < p.insomnia) return;
    p.insomnia = null;
    life.wake(c, 'self');
  };

  life.fellAsleep = (c) => {
    alert.reset(c);
    const o = other(c), m = noonMin();
    if (alert.drowsy(o) && chance(0.7)) alert.drowse(o, rnd(10, 40));
    if (c.napping || o.inBed() || alert.awake(o) || m < BED[0] - 60) return;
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
    if (Nest.updateLetter?.blocksNightWake?.()) return;
    for (const c of Nest.creatures) if (!Nest.room?.bedFightSleep) c.sleepImg = null;
    const m = noonMin();
    if (m < BED[0] - 120 || m >= NIGHT_END) return;
    for (const p of today().values()) p.bed = Math.min(p.bed, m + rnd(2, 10));
  };
  life.lampOn = (by) => {
    if (Nest.updateLetter?.blocksNightWake?.()) return;
    for (const c of Nest.creatures) {
      if (!c.asleep() || c.napping || !life.bedtime(c)) continue;
      if (Nest.roll(alert.wakeChance(c, 0.5), 'lampWake') && life.wake(c, 'lamp', { user: by === 'user' })) continue;
      Nest.wake.dazzled(c);
    }
  };

  // 发呆完按顺序挑一件事做。
  life.decide = (c) => {
    if (Nest.visitors?.holdsCreature?.(c) || Nest.roomShows?.holdsCreature?.(c) || Nest.updateLetter?.isActive?.()) { c.wait = 1; return true; }
    if (c.night.pulled) { c.night.pulled = false; Nest.wake.afterPull(c); return true; }
    if (life.sleepy(c)) {
      if (Nest.visitors?.isPresent?.() || Nest.visitors?.hasLeftoverEggs?.()) {
        if (Nest.visitors.requestBedtimeLeave() || Nest.visitors.isPresent()) { c.idle(1.5); return true; }
      }
      if (!c.napping && !c.night.awake && Nest.roomShows?.tryBedFight?.(c, false)) return true;
      toBed(c); return true;
    }
    if (alert.drowsy(c)) { Nest.wake.decide(c); return true; }
    if (canStartNap(c)) {
      if (Nest.roomShows?.tryBedFight?.(c, true)) return true;
      c.goNap();
      return true;
    }
    if (Nest.roomShows?.hasPlacedSnack?.()) { c.wait = 0.5; return true; }
    return watchOver(c) || Nest.chores.daytime(c) || Nest.feed?.decide?.(c) || Nest.props.decide(c) || Nest.shineActs.decide(c) ||
      Nest.gramo?.decide?.(c) || Nest.acts.idleAction(c) || nestTime(c);
  };

  life.commitBedFightSleep = (isNap) => {
    const m = noonMin();
    Nest.room.sleepOrder = 'fishOuter';
    Nest.room.nightOrder = 'fishOuter';
    for (const c of Nest.creatures) {
      c.clearActive(false);
      c.pose = null;
      c.act = null;
      c.vx = c.vy = c.sq = c.sqv = c.wig = 0;
      c.floorBed = false;
      if (isNap) {
        if (!c.napping) life.beginNap(c, Math.max((c.wake ?? 60) + 15, 82));
      } else {
        const p = planOf(c);
        if (p.bed > m) p.bed = m;
        c.napping = false;
        c.napTarget = 0;
        alert.reset(c);
      }
    }
    Nest.crow.x = 19;
    Nest.crow.y = 79;
    Nest.crow.face = 1;
    Nest.crow.sleepImg = 'crow_sit_soft';
    Nest.crow.setState('sleep');
    Nest.fish.x = 29;
    Nest.fish.y = 81;
    Nest.fish.face = -1;
    Nest.fish.sleepImg = 'fish_shut';
    Nest.fish.setState('sleep');
    Nest.room.bedFightSleep = true;
    life.fellAsleep(Nest.crow);
    life.fellAsleep(Nest.fish);
  };

  function toBed(c) {
    if (!hasPlace('nest')) {
      return Nest.chores.beforeBed(c, () => {
        if (c.night.awake) Nest.wake.dozeOff(c);
        else { c.floorBed = true; c.settle(); }
      });
    }
    if (c.night.awake) {
      if (!c.inNest() && Math.abs(c.x - c.nest.approach) > 40 && Nest.roll(0.25, 'dozeOff')) return Nest.wake.dozeOff(c);
      return Nest.chores.beforeBed(c, () => c.intoNest(() => Nest.wake.fallAsleep(c)));
    }
    if (c.napping) return c.goToBed();
    Nest.chores.beforeBed(c, () => c.goToBed());
  }

  // 小鱼睡在窝里时，乌鸦偶尔过去看一眼，晚上顺手盖被子。
  function watchOver(c) {
    const o = other(c);
    if (!hasPlace('nest') || c !== Nest.crow || !o.inBed()) return false;
    const toNest = c.nest.x >= c.nest.approach ? 1 : -1;
    const stand = (sec) => c.goTo(c.nest.approach - toNest * 4, () => { c.face = toNest; c.idle(sec); });
    if (o.napping) {
      if (life.glancedNap === o.napId || !chance(0.5)) return false;
      life.glancedNap = o.napId;
      stand(rnd(2, 3));
      return true;
    }
    const morning = noonMin() >= CROW_WAKE[0] - 30;
    if (!morning && !life.tucked && Nest.place.nest?.tuckBlanket && o.asleep() && chance(0.5)) {
      life.tucked = day;
      Nest.acts.tuckIn(c);
      return true;
    }
    if (!morning && !chance(0.35)) return false;
    stand(morning ? rnd(3, 6) : rnd(2.5, 4));
    return true;
  }

  function nestTime(c) {
    if (!hasPlace('nest') || noonMin() >= BED[0] - 60 || !chance(0.15)) return false;
    Nest.acts.nestPlay(c);
    return true;
  }

  Nest.life = life;
  // 清醒值模块就绪后再建两只，这样初始就能领到今晚的小本子。
  Nest.spawnCreatures();
})();
