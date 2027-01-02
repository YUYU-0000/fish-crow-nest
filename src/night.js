// 半夜醒着的各种醒法和下床转转，睡着被吵攒烦和起床气，还有两只一起醒着凑一块。
// 预览可指定 leave，nudge，nudgeWake，lampOffNest，pullWake，startle，coax，back，backDelay，grumpy，grumpyKind，notice，together 和 togetherKind。
(() => {
  const { rnd, chance, other, roll, pick, clamp } = Nest;
  const P = () => Nest.place;
  const hasPlace = (...k) => Nest.hasPlace(...k);
  const seq = (...a) => Nest.acts.seq(...a);
  const watch = (...a) => Nest.acts.watch(...a);
  const life = () => Nest.life;
  const inNest = { nest: true }, ground = { floor: true };
  const pose = (c) => (c.inNest() ? inNest : ground);
  const bedPose = (c) => (c.floorBed ? ground : inNest);
  const half = (c) => Nest.alert.half(c);
  const drowsy = (c) => c.drowsyName;

  // 头顶和眼角在画面里的位置，用来冒小表情和泪珠。
  const col = (c, k) => c.x + (k - 8) * c.face * c.nativeFace;
  const head = (c) => ({ x: col(c, c === Nest.crow ? 10 : 5) - 1, y: c.y - c.img.height });
  const backEye = (c) => ({ x: col(c, c === Nest.crow ? 9 : 6), y: c.y - c.img.height + 4 });
  const dots = (c) => { const h = head(c); Nest.fx.dots(h.x - 2, h.y - 3); };
  const question = (c) => { const h = head(c); Nest.fx.question(h.x, h.y - 7); };
  const exclaim = (c) => { const h = head(c); Nest.fx.exclaim(h.x + 1, h.y - 7); };
  const fume = (c) => { const h = head(c); Nest.fx.angry(h.x + 1, h.y - 5); };
  const shiver = (t, dt, c) => { c.wig = Math.floor(t * 30) % 2 ? 1 : -1; };
  const still = (t, dt, c) => { c.wig = 0; };
  const hold = (sq) => (t, dt, c) => { c.sq = sq; c.sqv = 0; };
  const bother = (amt) => (c) => { const o = other(c); if (o.asleepInNest() && c.inNest()) wake.disturb(o, amt, c); };

  // 困劲儿的小段动作，包含点头，眨眼，半醒打盹，打哈欠，翻身，埋头和看对方。
  const nod = (c, last = false) => [
    { d: rnd(0.8, 1.6), img: drowsy(c) },
    { d: 0.12, img: c.shutName },
    { d: last ? 0.4 : rnd(0.5, 1.1), tick: hold(0.1) },
    ...(last ? [] : [
      { d: 0.12, img: c.spriteName, kick: -1.8, on: (w) => { w.sq = 0; } },
      { d: 0.5, img: drowsy(c) },
    ]),
  ];
  const blink = (c) => [{ d: 0.25, img: c.shutName }, { d: rnd(1, 2.2), img: drowsy(c) }];
  const doze = (c) => [{ d: rnd(3, 6), img: c.shutName }, { d: rnd(0.6, 1.2), img: drowsy(c) }, { d: 0.3, img: c.shutName }];
  const yawn = (c) => [
    { d: 0.15, img: c.shutName, kick: 1.2 },
    {
      d: 0.7,
      tick: (t, dt, w) => { w.sq = -0.16 * Math.min(1, t / 0.25); w.sqv = 0; },
      on: (w) => {
        const h = head(w), e = backEye(w);
        Nest.fx.tilde(h.x, h.y - 4);
        Nest.after(0.3, () => Nest.fx.tear(e.x, e.y), w);
      },
    },
    { d: 0.15, on: (w) => { w.sq = 0.18; w.sqv = 0; } },
    { d: 0.6, img: drowsy(c) },
  ];
  const shift = (c, img = drowsy(c)) => {
    const f = c.face;
    return [
      { d: 0.12, img, kick: 1.6 },
      { d: rnd(1, 2), face: -f, kick: -1.2, on: bother(1) },
      { d: 0.12, kick: 1.4 },
      { d: 0.6, face: f },
    ];
  };
  const tuck = (c) => [
    { d: 0.1, kick: 1.2 },
    { d: rnd(1.5, 3), img: 'crow_tuck', kick: -1 },
    { d: 0.12, kick: 1 },
    { d: 0.8, img: drowsy(c) },
  ];
  const hopInPlace = (c) => [
    { d: 0.12, img: drowsy(c), kick: 1.6 },
    { d: 0.3, tick: (t, dt, w) => { w.pose.dy = -Math.round(Math.sin(t / 0.3 * Math.PI) * 3); } },
    { d: 0.6, dy: 0, kick: 1.8, on: bother(1) },
  ];
  const glance = (c) => {
    const o = other(c), f = c.face, to = Math.sign(o.x - c.x) || f;
    return [
      { d: 0.12, img: drowsy(c), face: to, kick: 1.2 },
      { d: rnd(1.5, 2.5), dx: to, kick: -1, on: bother(0.6) },
      { d: 0.12, dx: 0, face: f, kick: 1 },
    ];
  };

  const wake = {};
  const back2sleep = (s) => { s.sq = s.sqv = 0; s.setState('sleep'); };
  const leaveBed = (c) => c.jumpTo(c.nest.approach, c.floor, 0.6, 6, () => c.idle(rnd(1, 2)));
  const rest = (c) => c.idle(rnd(0.6, 1.5));

  // 各种醒法。
  const STARTS = {
    self: (c) => [
      { d: 0.6, img: c.shutName },
      { d: 1.1, img: c.spriteName },
      { d: 0.15, img: c.shutName }, { d: 0.3, img: c.spriteName },
      { d: 0.15, img: c.shutName }, { d: 0.5, img: c.spriteName },
      { d: 0.5, img: drowsy(c) },
    ],
    stirred: (c) => [
      { d: 0.8, img: c.shutName },
      { d: 0.8, img: drowsy(c) },
      { d: 0.2, img: c.shutName },
      { d: 0.6, img: drowsy(c) },
    ],
    lamp: (c) => [
      { d: 0.25, img: c.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.5 },
      ...(c === Nest.crow
        ? [{ d: 1.6, img: 'crow_tuck', kick: -1.2, on: dots }, { d: 0.12, img: c.shutName, kick: 1.2 }]
        : [{ d: 1.4, dy: 1, kick: 2.2, on: dots }, { d: 0.12, dy: 0, kick: -1.6 }]),
      { d: 0.9, img: drowsy(c), on: dots },
      { d: 0.4, kick: 1.8 },
    ],
    nudged: (c) => [
      { d: 0.5, img: drowsy(c) },
      { d: 1.2, on: question },
      { d: 0.2, kick: 2.6 },
      { d: 0.6 },
    ],
    startle: (c) => [
      { d: 0.12, img: c.spriteName, dy: -2, kick: -2.8, on: exclaim },
      { d: 0.25, dy: 0, kick: 2.4 },
      { d: 1.0, img: drowsy(c), on: dots },
    ],
    poked: (c) => [
      { d: 0.2, img: c.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.8 },
      { d: 1.0, img: drowsy(c), kick: -1.2, on: dots },
    ],
    pulled: (c) => [
      { d: 0.9, img: c.spriteName, on: dots },
      { d: 0.4, img: drowsy(c) },
    ],
  };

  wake.start = (c, how) => {
    if (how === 'pulled') return seq(c, STARTS.pulled(c), pose(c), carryOn);
    const where = bedPose(c);
    if (c.floorBed) c.floorBed = false;
    else c.face = c.nest.face;
    seq(c, STARTS[how](c), where, (w) => afterWake(w, how));
  };

  function afterWake(c, how) {
    const o = other(c);
    if (!half(c) && c === Nest.fish && how !== 'nudged' && o.asleepInNest() && c.inNest() && roll(0.6, 'nudge')) return nudge(c);
    if (!half(c) && c === Nest.crow && o.asleepInNest() && chance(0.15)) {
      const user = c.night.byUser;
      Nest.after(rnd(2, 5), () => { if (o.asleep() && !o.napping) life().wake(o, 'stirred', { user }); }, o);
    }
    carryOn(c);
  }

  function carryOn(c) {
    if (!c.inNest()) return c.idle(rnd(0.5, 1.2));
    if (!half(c) && roll(0.3, 'leave')) return leaveBed(c);
    wake.nestLoop(c);
  }

  function nudge(f) {
    const c = Nest.crow;
    const jiggle = () => {
      if (!c.asleep()) return;
      c.wig = 1;
      Nest.after(0.12, () => { c.wig = 0; }, c);
    };
    const push = { d: 0.25, img: 'fish_push', dx: 2, kick: -1.8, on: jiggle };
    const back = { d: 0.3, img: drowsy(f), dx: 0 };
    seq(f, [
      { d: 0.4, img: drowsy(f), face: 1 },
      { d: 0.12, kick: 1.6 },
      push, back, push, back, push,
      {
        d: 0.8, img: drowsy(f), dx: 0,
        on: () => {
          if (!c.asleepInNest()) return;
          if (roll(Nest.alert.wakeChance(c, 0.5), 'nudgeWake') && life().wake(c, 'nudged', { user: f.night.byUser })) return;
          wake.disturb(c, 1.5, f);
        },
      },
    ], inNest, carryOn);
  }

  function nudgeOnce(f) {
    const c = Nest.crow;
    seq(f, [
      { d: 0.3, img: drowsy(f), face: 1 },
      { d: 0.12, kick: 1.6 },
      { d: 0.3, img: 'fish_push', dx: 2, kick: -1.8, on: () => { if (c.asleepInNest()) wake.disturb(c, 1.2, f); } },
      { d: 0.6, img: drowsy(f), dx: 0 },
    ], inNest, wake.nestLoop);
  }

  // 留在窝里打盹或者坐着等困。
  wake.nestLoop = (c) => {
    if (!hasPlace('nest')) return wake.decide(c);
    if (!Nest.alert.drowsy(c)) return life().sleepy(c) ? wake.fallAsleep(c) : c.outOfNest();
    const mood = c.night.mood;
    c.night.mood = null;
    if (mood === 'leave') { Nest.alert.fullyUp(c); return leaveBed(c); }
    if (mood === 'lie') { Nest.alert.drowse(c, 0); return wake.fallAsleep(c); }
    if (mood === 'pokeAgain' && other(c).asleepInNest()) return nudgeOnce(c);
    if (mood === 'quiet') c.night.quiet = true;
    const k = Nest.alert.sleepiness(c), dozing = half(c);
    if (!dozing && k > 0.6 && chance(0.2)) { Nest.alert.drowse(c, 0); return wake.fallAsleep(c); }
    if (!dozing) {
      if (hasPlace('lamp', 'desk') && Nest.room.lamp === 'on' && !c.night.lit && roll(0.25, 'lampOffNest')) {
        return c.jumpTo(c.nest.approach, c.floor, 0.6, 6, () => Nest.chores.lamp(c, 'off', (w) => w.intoNest(() => wake.nestLoop(w))));
      }
      const o = other(c);
      if (Nest.alert.drowsy(o) && !half(o) && o.isFree() && chance(0.3)) return leaveBed(c);
    }
    const loud = !c.night.quiet;
    const opts = dozing
      ? [['doze', 4], ['blink', 1.5], ['shiftShut', loud ? 0.6 : 0]]
      : [['nod', 1 + 3 * k], ['blink', 2], ['yawn', 1], ['shift', loud ? 1 : 0], ['own', c === Nest.crow || loud ? 1 : 0],
        ['glance', loud && other(c).asleepInNest() ? 1 : 0]];
    const what = pick(opts);
    const steps = {
      doze, blink, yawn, shift, glance, nod: (w) => nod(w),
      shiftShut: (w) => shift(w, w.shutName),
      own: (w) => (w === Nest.crow ? tuck(w) : hopInPlace(w)),
    }[what](c);
    seq(c, steps, inNest, wake.nestLoop);
  };

  wake.fallAsleep = (c) => {
    c.face = c.nest.face;
    c.night.mood = null; c.night.quiet = false;
    seq(c, nod(c, true), inNest, (w) => {
      back2sleep(w);
      const o = other(w);
      if (o.asleepInNest()) Nest.fx.heart(w.x - 2, w.y - w.img.height - 5);
      if (o.asleep() && o.floorBed) wake.maybeComeBack(o);
      life().fellAsleep(w);
    });
  };

  const dozeHere = (c, n) => {
    const steps = [];
    for (let i = 0; i < n; i++) steps.push(...pick([[nod(c), 3], [blink(c), 2], [yawn(c), 1]]));
    return steps;
  };

  // 下床转转。
  wake.decide = (c) => {
    if (half(c)) return seq(c, dozeHere(c, 1), ground, rest);
    if (!c.night.lightChecked) { c.night.lightChecked = true; return Nest.chores.lightUp(c, rest); }
    const o = other(c), shine = Nest.shine && Nest.shine.state === 'hidden';
    if (wake.canGather(c) && roll(0.6, 'together')) return wake.gather();
    const opts = [];
    if (hasPlace('bowl')) opts.push(['bowl', 2]);
    opts.push(['stroll', 2], ['here', 2]);
    if (hasPlace('window')) opts.push(['window', Nest.room.curt === 'open' ? 3 : 0]);
    if (c === Nest.fish) {
      if (hasPlace('bowl')) opts.push(['swim', 1]);
      if (hasPlace('nest')) opts.push(['sneak', shine && o.asleepInNest() ? 1.5 : 0]);
    } else if (hasPlace('nest')) {
      opts.push(['shine', shine ? 1 : 0]);
    }
    const what = pick(opts);
    if (what === 'window') {
      return c.goTo(P().window.lookX, () => {
        c.face = -1;
        Nest.ambient.starSoon();
        seq(c, dozeHere(c, 3), ground, rest);
      });
    }
    if (what === 'bowl') return c.goTo(P().bowl.watchX, () => { c.face = -1; seq(c, dozeHere(c, 2), ground, rest); });
    if (what === 'stroll') {
      const tx = clamp(c.x + (chance(0.5) ? 1 : -1) * rnd(12, 28), c.xMin, c.xMax);
      return c.goTo(tx, () => seq(c, dozeHere(c, 1), ground, rest));
    }
    if (what === 'swim') {
      const b = Nest.BOWL;
      return c.goTo(b.enterX, () => c.jumpTo(b.x, b.y + 6, 0.6, 10, () => {
        c.dunk(rnd(5, 10));
        if (o.asleep()) Nest.after(0.2, () => wake.disturb(o, 0.8, c), o);
      }));
    }
    if (what === 'sneak') return c.intoNest(() => { wake.disturb(o, 0.8, c); Nest.shineActs.sneak(c); });
    if (what === 'shine') return Nest.shineActs.crowPlay(c);
    seq(c, dozeHere(c, 2), ground, rest);
  };

  wake.demoSleep = (order = null) => {
    if (P().nest?.crowOuter) {
      if (order) Nest.room.setSleepOrder(order);
      else Nest.room.resolveSleepOrder('both');
    }
    for (const c of Nest.creatures) {
      const sl = Nest.room.nestSlot(c, order || (P().nest?.crowOuter ? Nest.room.sleepOrder : null));
      if (sl) { c.x = sl.x; c.y = sl.y; c.face = sl.face; c.floorBed = false; }
      else c.floorBed = true;
      c.setState('sleep');
      c.sq = 0;
    }
    Nest.room.setLamp('off', 0.01);
  };

  // 睡着被吵，包括被灯晃，攒烦，睡地毯，被拽下来和起床气。
  wake.dazzled = (c) => {
    const steps = [
      { d: 0.25, img: c.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.5 },
      ...(c === Nest.crow
        ? [{ d: 0.6, img: 'crow_tuck', kick: -1.2, on: dots }]
        : [{ d: 1.2, dy: 1, kick: 2.2, on: dots }, { d: 0.3, dy: 0 }]),
    ];
    seq(c, steps, bedPose(c), (w) => {
      w.setState('sleep');
      if (w === Nest.crow) w.sleepImg = 'crow_tuck';
    });
  };

  wake.disturb = (s, amt, by) => {
    if (!s.asleep() || Nest.updateLetter?.blocksNightWake?.()) return;
    if (s.napping) { if (by === 'user') napPoked(s); return; }
    s.night.annoy = Math.max(0, (s.night.annoy || 0) - (Nest.clock - (s.night.annoyT || 0)) / 40) + amt;
    s.night.annoyT = Nest.clock;
    if (s.night.annoy >= 4) {
      if (by === 'user') return life().wake(s, 'poked', { user: true });
      if (!s.floorBed) return fedUp(s, by);
    }
    if (s.night.annoy >= 2.5) return scoot(s, by);
    if (s.night.annoy >= 1) return turnAway(s, by);
    seq(s, [{ d: 0.2, img: s.sleepImg || s.shutName, tick: shiver }, { d: 0.1, tick: still }], bedPose(s), back2sleep);
  };
  const awayFrom = (s, by) => (by === 'user' ? -s.face : Math.sign(s.x - by.x) || -s.face);

  function turnAway(s, by) {
    const to = awayFrom(s, by);
    seq(s, [
      { d: 0.2, img: s.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.2 },
      { d: 0.4, face: to, kick: -1 },
    ], bedPose(s), back2sleep);
    noticed(by);
  }

  function scoot(s, by) {
    const to = awayFrom(s, by), n = s.nest;
    seq(s, [
      { d: 0.2, img: s.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.2, on: dots },
      { d: 0.5, face: to, dx: to * 2, kick: -1.2 },
    ], bedPose(s), (w) => {
      if (!w.floorBed && !P().nest?.crowOuter) w.x = clamp(w.x + to * 2, n.x - 3, n.x + 3);
      back2sleep(w);
    });
    noticed(by);
  }

  function fedUp(s, by) {
    s.night.annoy = 0;
    if (s === Nest.crow && by === Nest.fish && by.inNest() && P().nest?.tuckBlanket && roll(0.5, 'coax')) {
      return Nest.acts.tuckHere(s, (c) => {
        Nest.alert.drowse(by, rnd(5, 15));
        by.night.quiet = true;
        c.face = c.nest.face;
        back2sleep(c);
      });
    }
    seq(s, [
      { d: 0.2, img: s.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.4 },
      { d: 0.6, img: drowsy(s), on: dots },
      { d: 0.12, kick: 1.6 },
    ], inNest, (w) => {
      Nest.alert.keepDrowsy(w, 60);
      w.jumpTo(w.nest.approach, w.floor, 0.6, 6, () => sleepOnRug(w));
    });
  }

  const sleepOnRug = (s) => {
    if (!hasPlace('rug')) return lieDown(s, s.face);
    s.goTo(P().rug[s.name], () => lieDown(s, s === Nest.crow ? 1 : -1));
  };
  function lieDown(s, face) {
    s.face = face;
    seq(s, nod(s, true), ground, (w) => {
      Nest.alert.reset(w);
      w.floorBed = true;
      back2sleep(w);
      if (other(w).asleepInNest()) maybeComeBack(w);
    });
  }
  wake.dozeOff = (s) => lieDown(s, s.face);

  const maybeComeBack = wake.maybeComeBack = (s) => {
    if (!hasPlace('nest') || !roll(0.5, 'back')) return;
    Nest.after(Nest.forced('backDelay', () => rnd(20, 60)), () => { if (s.asleep() && s.floorBed && life().sleepy(s)) backToNest(s); }, s);
  };
  function backToNest(s) {
    s.floorBed = false;
    Nest.alert.keepDrowsy(s, 60);
    seq(s, [{ d: 0.6, img: drowsy(s) }, ...yawn(s)], ground, (w) => w.intoNest(() => {
      Nest.alert.drowse(w, 0);
      wake.fallAsleep(w);
    }));
  }

  function noticed(by) {
    if (by === 'user' || !by.inNest() || !Nest.alert.drowsy(by)) return;
    const opts = by === Nest.crow
      ? [['leave', 2], ['quiet', 1], ['lie', 1]]
      : [['quiet', 3], ['lie', 1.5], ['pokeAgain', 3], [null, 2.5]];
    by.night.mood = pick(opts, 'notice');
  }

  function napPoked(s) {
    life().endedNap(s);
    s.sq = 0;
    exclaim(s);
    Nest.acts.dropBlanket(s);
    s.outOfNest();
  }

  wake.afterPull = (c) => {
    const n = life().pulled(c);
    if (n >= 2 && roll(0.75, 'grumpy')) return grumpy(c, n);
    const f = c.face;
    seq(c, [
      { d: 0.5, img: drowsy(c) },
      { d: 0.9, on: question },
      { d: 0.4, face: -f }, { d: 0.4, face: f },
      ...yawn(c),
    ], pose(c), (w) => {
      if (roll(0.3, 'pullWake') && life().wake(w, 'pulled', { user: true })) return;
      toBed(w);
    });
  };
  const toBed = (c) => (!hasPlace('nest') ? lieDown(c, c.face) : c.inNest() ? wake.fallAsleep(c) : c.intoNest(() => wake.fallAsleep(c)));

  function grumpy(c, n) {
    const what = pick([['sulk', 2], ['fume', 2], ['rug', n >= 3 ? 4 : 1]], 'grumpyKind');
    const f = c.face;
    if (what === 'rug') {
      return seq(c, [{ d: 0.5, img: drowsy(c), on: dots }, { d: 0.6, face: -f, kick: 1.4 }], pose(c), (w) => {
        Nest.alert.keepDrowsy(w, 60);
        if (w.inNest()) w.jumpTo(w.nest.approach, w.floor, 0.6, 6, () => sleepOnRug(w));
        else sleepOnRug(w);
      });
    }
    if (what === 'fume') {
      return seq(c, [
        { d: 0.3, img: drowsy(c) },
        { d: 0.12, kick: 2.8, on: fume }, { d: 0.3 },
        { d: 0.12, kick: 2.8 }, { d: 0.3 },
        { d: 0.8, on: dots },
      ], pose(c), toBed);
    }
    seq(c, [
      { d: 0.4, img: drowsy(c), face: -f, kick: 1.2 },
      { d: rnd(5, 9), on: dots, tick: (t, dt, w) => { w.pose.img = t % 2.5 > 2.25 ? w.shutName : drowsy(w); } },
      { d: 0.5, face: f, img: drowsy(c) },
    ], pose(c), toBed);
  }

  wake.landedInNest = (c) => {
    const o = other(c);
    if (!o.asleepInNest() || o.napping) return;
    if (roll(Nest.alert.wakeChance(o, 0.3), 'startle')) life().wake(o, 'startle', { user: true });
    else wake.disturb(o, 1.5, 'user');
  };

  // 两只都醒透时凑到一块看星星，下缸，看亮片，挤着坐，理毛或者追着玩。
  let togetherAt = 0;
  let starWatch = null;
  let pendingSqueeze = null;

  wake.onDrop = (who) => {
    if (starWatch) {
      if (who === Nest.crow) starWatch.c = false;
      if (who === Nest.fish) starWatch.f = false;
      if (!starWatch.c && !starWatch.f) {
        Nest.ambient.onShoot = null;
        starWatch = null;
      }
    }
    if (pendingSqueeze && (pendingSqueeze.crow === who || pendingSqueeze.fish === who)) {
      const { token, crow: c, fish: f } = pendingSqueeze;
      pendingSqueeze = null;
      if (c.pair === token) c.pair = null;
      if (f.pair === token) f.pair = null;
    }
  };

  wake.canGather = (c) => {
    const o = other(c);
    return Nest.clock > togetherAt && Nest.alert.drowsy(o) && !half(o) && o.isFree();
  };
  wake.gather = () => {
    togetherAt = Nest.clock + rnd(25, 50);
    const c = Nest.crow, f = Nest.fish, m = Nest.meet;
    Nest.alert.bump(c, 5); Nest.alert.bump(f, 5);
    const opts = [];
    if (hasPlace('window')) opts.push(['stars', Nest.room.curt === 'open' ? 3 : 0]);
    if (hasPlace('bowl')) opts.push(['bowl', 2]);
    if (hasPlace('nest')) opts.push(['shine', Nest.shine ? 1 : 0], ['squeeze', 2]);
    opts.push(['preen', 2], ['chase', 2]);
    const what = pick(opts, 'togetherKind');
    if (what === 'stars') {
      const st = P().window.stars;
      return m.gather(st.crow, st.fish, (cOk, fOk) => {
        c.face = f.face = -1;
        Nest.ambient.starSoon();
        const watch = { c: true, f: true };
        starWatch = watch;
        Nest.ambient.onShoot = () => {
          if (starWatch !== watch) return;
          if (watch.c && cOk()) exclaim(c);
          if (watch.f && fOk()) exclaim(f);
          if ((!watch.c || !cOk()) && (!watch.f || !fOk())) {
            Nest.ambient.onShoot = null;
            starWatch = null;
          }
        };
        const sec = rnd(9, 14);
        const gaze = (who, key, peerOk) => seq(who, [{
          d: sec, img: drowsy(who),
          tick: (t, dt, w) => {
            if (!peerOk()) { w.act.dur = 0; return; }
            w.pose.img = t % 3.1 > 2.85 ? w.shutName : drowsy(w);
          },
        }], ground, (w) => {
          if (starWatch === watch) {
            watch[key] = false;
            if (!watch.c && !watch.f) {
              Nest.ambient.onShoot = null;
              starWatch = null;
            }
          }
          rest(w);
        });
        gaze(c, 'c', fOk); gaze(f, 'f', cOk);
      });
    }
    if (what === 'bowl') {
      const b = Nest.BOWL;
      return f.goTo(b.enterX, () => f.jumpTo(b.x, b.y + 6, 0.6, 10, () => {
        f.dunk(rnd(8, 12));
        Nest.after(0.8, () => { if (f.state === 'swim' && !c.inNest() && c.isFree()) m.rim(); }, c, f);
      }));
    }
    if (what === 'shine') return Nest.shineActs.crowPlay(c);
    if (what === 'squeeze') {
      const token = {};
      c.pair = f.pair = token;
      pendingSqueeze = { token, crow: c, fish: f };
      f.goSit(rnd(12, 16));
      let tries = 0;
      const clearSq = () => {
        if (pendingSqueeze && pendingSqueeze.token === token) pendingSqueeze = null;
        if (c.pair === token) c.pair = null;
        if (f.pair === token) f.pair = null;
      };
      const join = () => {
        if (!pendingSqueeze || pendingSqueeze.token !== token) return;
        if (f.state === 'sit') {
          clearSq();
          return c.intoNest(() => Nest.acts.squeeze(c));
        }
        if (++tries < 15) Nest.after(0.4, join, c, f);
        else { clearSq(); c.idle(); }
      };
      c.idle(8);
      c.pair = token;
      return join();
    }
    if (what === 'chase') return m.scenes.chase();
    const mid = clamp((c.x + f.x) / 2, Math.max(30, Math.max(c.xMin, f.xMin) + 8), 90);
    const side = c.x < f.x ? 1 : -1;
    m.gather(mid - 7 * side, mid + 6 * side, (cOk, fOk) => {
      c.face = side; f.face = -side;
      seq(c, [
        { d: 0.3, tick: watch(fOk) },
        { d: 0.12, kick: 1.4, tick: watch(fOk) },
        { d: 0.25, img: 'crow_lean', kick: -1.4, tick: watch(fOk) },
        { d: 0.22, dy: 1, tick: watch(fOk) },
        { d: 0.22, dy: 0, tick: watch(fOk) },
        { d: 0.22, dy: 1, tick: watch(fOk) },
        { d: 0.22, dy: 0, tick: watch(fOk) },
        { d: 0.22, dy: 1, on: () => { if (fOk()) Nest.fx.heart(f.x - 2, f.y - 16); }, tick: watch(fOk) },
        { d: 0.3, dy: 0 },
        { d: 0.5, img: null, kick: -1.4 },
      ], ground, rest);
      seq(f, [
        { d: 0.7, tick: watch(cOk) },
        { d: 1.6, img: 'fish_happy', kick: 1.2, tick: watch(cOk) },
        { d: 0.6, img: null },
      ], ground, rest);
    });
  };

  Nest.onDrop(wake.onDrop);

  wake.kit = {
    seq, life, inNest, ground, pose, bedPose, half, drowsy, head, dots, question, exclaim, fume, shiver, still,
    nod, yawn, back2sleep, leaveBed, rest, dozeHere,
  };

  Nest.wake = wake;
})();
