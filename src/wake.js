// 半夜被弄醒：几种醒法各演一段；醒了多半是半醒，眼睛大多闭着，一会儿就睡回去；少数醒透了，困着醒着
// 睡着的被吵会攒烦：翻个面背过去、挪远一点、最后起来跳下床去地毯上睡（乌鸦有时反过来给她盖被子哄她睡）
// 被你一晚上拽下来好几次会有起床气；两只都醒透了会凑一块儿干点什么
// 什么时候醒、醒多久归 life.js，开关灯和窗帘归 chores.js，这里只管演
// 新图只有三张（art/wake.py）：两只的困眼、乌鸦把头埋进背上的毛里；其余靠动作和头上冒的小东西
// 写法照 cyber-nest：不转身子、不慢慢滑，姿势卡拍子一下换到位，压扁弹簧给一脚（1 到 3）
(() => {
  const { rnd, chance, other } = Nest;
  const seq = (...a) => Nest.acts.seq(...a);
  const life = () => Nest.life;
  const inNest = { nest: true }, ground = { floor: true };
  const pose = (c) => (c.inNest() ? inNest : ground);
  const bedPose = (c) => (c.floorBed ? ground : inNest);          // 睡着的那只：窝里还是地毯上
  const asleep = (c) => c.state === 'sleep';
  const asleepInNest = (c) => asleep(c) && !c.floorBed;
  // 出预览视频时可以指定走哪条路：Nest.wake.force = { leave, nudge, nudgeWake, pullWake, startle, lampWake,
  //   coax, back, backDelay, grumpy, grumpyKind, notice, together, togetherKind, lampOffNest；调灯的几个见 chores.js }
  const roll = (p, key) => (key in Nest.wake.force ? Nest.wake.force[key] : chance(p));
  const pick = (opts, key) => {
    if (key && key in Nest.wake.force) return Nest.wake.force[key];
    let r = Math.random() * opts.reduce((s, o) => s + o[1], 0);
    return opts.find((o) => (r -= o[1]) < 0)[0];
  };

  const RUG = { crow: 27, fish: 37 };                             // 赌气去地毯上睡的位置
  const drowsy = (c) => c.drowsyName;
  // 头顶、眼睛在画面里的位置（图里身子中间是第 8 列；乌鸦眼在第 9 到 11 列第 4 行，小鱼在第 4 到 6 列）
  const col = (c, k) => c.x + (k - 8) * c.face * c.nativeFace;
  const head = (c) => ({ x: col(c, c === Nest.crow ? 10 : 5) - 1, y: c.y - c.img.height - 4 });
  const backEye = (c) => ({ x: col(c, c === Nest.crow ? 9 : 6), y: c.y - c.img.height + 4 });
  const dots = (c) => { const h = head(c); Nest.fx.dots(h.x - 2, h.y); };
  const question = (c) => { const h = head(c); Nest.fx.question(h.x, h.y - 2); };
  const exclaim = (c) => { const h = head(c); Nest.fx.exclaim(h.x + 1, h.y - 2); };
  const fume = (c) => { const h = head(c); Nest.fx.angry(h.x + 1, h.y - 2); };
  const shiver = (t, dt, c) => { c.wig = Math.floor(t * 30) % 2 ? 1 : -1; };
  const still = (t, dt, c) => { c.wig = 0; };
  const hold = (sq) => (t, dt, c) => { c.sq = sq; c.sqv = 0; };
  // 在窝里动一下会吵到旁边睡着的那只
  const bother = (amt) => (c) => { const o = other(c); if (asleepInNest(o) && c.inNest()) wake.disturb(o, amt, c); };

  // 醒了这一阵过去多少（0 到 1），越往后越困
  const progress = (c) => Math.min(1, (Nest.clock - c.awakeFrom) / Math.max(1, c.awakeUntil - c.awakeFrom));

  // ---------- 困劲儿的小段（一串姿势，拼进 seq） ----------
  // 点头：困眼发呆，眼一闭身子一沉；不是最后一下就猛地抬回来，眼睛睁一下再变回困眼
  const nod = (c, last = false) => [
    { d: rnd(0.8, 1.6), img: drowsy(c) },
    { d: 0.12, img: c.shutName },
    { d: last ? 0.4 : rnd(0.5, 1.1), tick: hold(0.1) },
    ...(last ? [] : [
      { d: 0.12, img: c.spriteName, kick: -1.8, on: (c) => { c.sq = 0; } },
      { d: 0.5, img: drowsy(c) },
    ]),
  ];
  // 眨眼：慢慢闭上一下再睁开
  const blink = (c) => [{ d: 0.25, img: c.shutName }, { d: rnd(1, 2.2), img: drowsy(c) }];
  // 半醒：眼睛闭着歇好一会儿，偶尔睁成困眼看一眼
  const doze = (c) => [{ d: rnd(3, 6), img: c.shutName }, { d: rnd(0.6, 1.2), img: drowsy(c) }, { d: 0.3, img: c.shutName }];
  // 打哈欠：闭着眼往上拉长，头上冒 ~，后眼角掉一滴泪；压扁回来，变回困眼
  const yawn = (c) => [
    { d: 0.15, img: c.shutName, kick: 1.2 },
    { d: 0.7, tick: (t, dt, c) => { c.sq = -0.16 * Math.min(1, t / 0.25); c.sqv = 0; },
      on: (c) => {
        const h = head(c), e = backEye(c);
        Nest.fx.tilde(h.x, h.y - 2);
        Nest.after(0.3, () => Nest.fx.tear(e.x, e.y));
      } },
    { d: 0.15, on: (c) => { c.sq = 0.18; c.sqv = 0; } },
    { d: 0.6, img: drowsy(c) },
  ];
  // 换个姿势：缩一下，翻个面，再翻回来（会吵到旁边的）
  const shift = (c, img = drowsy(c)) => {
    const f = c.face;
    return [
      { d: 0.12, img, kick: 1.6 },
      { d: rnd(1, 2), face: -f, kick: -1.2, on: bother(1) },
      { d: 0.12, kick: 1.4 },
      { d: 0.6, face: f },
    ];
  };
  // 乌鸦把头埋进毛里一会儿，睡不着又抬起来（安静的，不吵人）
  const tuck = (c) => [
    { d: 0.1, kick: 1.2 },
    { d: rnd(1.5, 3), img: 'crow_tuck', kick: -1 },
    { d: 0.12, kick: 1 },
    { d: 0.8, img: drowsy(c) },
  ];
  // 小鱼在窝里小小蹦一下，又坐回去（会吵到旁边的）
  const hopInPlace = (c) => [
    { d: 0.12, img: drowsy(c), kick: 1.6 },
    { d: 0.3, tick: (t, dt, c) => { c.pose.dy = -Math.round(Math.sin(t / 0.3 * Math.PI) * 3); } },
    { d: 0.6, dy: 0, kick: 1.8, on: bother(1) },
  ];
  // 看一眼还在睡的那只，挨过去一点
  const glance = (c) => {
    const o = other(c), f = c.face, to = Math.sign(o.x - c.x) || f;
    return [
      { d: 0.12, img: drowsy(c), face: to, kick: 1.2 },
      { d: rnd(1.5, 2.5), dx: to, kick: -1, on: bother(0.6) },
      { d: 0.12, dx: 0, face: f, kick: 1 },
    ];
  };

  const wake = { force: {} };

  // ---------- 醒法 ----------
  const STARTS = {
    // 自己失眠：最安静的一段，不压扁不弹；闭着眼，突然睁眼盯着上面，眨两下，变困眼
    self: (c) => [
      { d: 0.6, img: c.shutName },
      { d: 1.1, img: c.spriteName },
      { d: 0.15, img: c.shutName }, { d: 0.3, img: c.spriteName },
      { d: 0.15, img: c.shutName }, { d: 0.5, img: c.spriteName },
      { d: 0.5, img: drowsy(c) },
    ],
    // 被另一只起身带醒：困眼睁开一条缝，眨一下
    stirred: (c) => [
      { d: 0.8, img: c.shutName },
      { d: 0.8, img: drowsy(c) },
      { d: 0.2, img: c.shutName },
      { d: 0.6, img: drowsy(c) },
    ],
    // 被灯晃醒：抖一下；乌鸦把头埋进毛里，过一会儿抬起来；小鱼往下一沉，再冒出来
    lamp: (c) => [
      { d: 0.25, img: c.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.5 },
      ...(c === Nest.crow
        ? [{ d: 1.6, img: 'crow_tuck', kick: -1.2, on: dots }, { d: 0.12, img: c.shutName, kick: 1.2 }]
        : [{ d: 1.4, dy: 1, kick: 2.2, on: dots }, { d: 0.12, dy: 0, kick: -1.6 }]),
      { d: 0.9, img: drowsy(c), on: dots },
      { d: 0.4, kick: 1.8 },
    ],
    // 被拱醒：困眼，冒问号，身子一沉像叹气
    nudged: (c) => [
      { d: 0.5, img: drowsy(c) },
      { d: 1.2, on: question },
      { d: 0.2, kick: 2.6 },
      { d: 0.6 },
    ],
    // 被扑腾吓醒：原地一蹦冒 !，落下来压扁，困眼看着
    startle: (c) => [
      { d: 0.12, img: c.spriteName, dy: -2, kick: -2.8, on: exclaim },
      { d: 0.25, dy: 0, kick: 2.4 },
      { d: 1.0, img: drowsy(c), on: dots },
    ],
    // 被你点醒：抖一下，困眼睁开，冒 …
    poked: (c) => [
      { d: 0.2, img: c.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.8 },
      { d: 1.0, img: drowsy(c), kick: -1.2, on: dots },
    ],
    // 半夜被拽下来没睡回去：眼睛睁一下，冒 …
    pulled: (c) => [
      { d: 0.9, img: c.spriteName, on: dots },
      { d: 0.4, img: drowsy(c) },
    ],
  };
  wake.start = (c, how) => {
    if (how === 'pulled') return seq(c, STARTS.pulled(c), pose(c), carryOn);
    const where = bedPose(c);
    if (c.floorBed) c.floorBed = false;                               // 在地毯上醒的，就在地上
    else c.face = c.nest.face;
    seq(c, STARTS[how](c), where, (c) => afterWake(c, how));
  };
  function afterWake(c, how) {
    const o = other(c);
    if (!c.awakeHalf && c === Nest.fish && how !== 'nudged' && asleepInNest(o) && c.inNest() && roll(0.6, 'nudge')) return nudge(c);
    if (!c.awakeHalf && c === Nest.crow && asleepInNest(o) && chance(0.15)) {    // 他起身动作轻，小概率把她带醒
      const user = c.wokeByUser;
      Nest.after(rnd(2, 5), () => { if (asleep(o) && !o.napUntil) life().wake(o, 'stirred', { user }); });
    }
    carryOn(c);
  }
  // 醒着以后：半醒的就在原地；醒透了多数留在窝里坐着，少数慢吞吞跳下床
  function carryOn(c) {
    if (!c.inNest()) return c.idle(rnd(0.5, 1.2));
    if (!c.awakeHalf && roll(0.3, 'leave')) return leaveBed(c);
    wake.nestLoop(c);
  }
  const leaveBed = (c) => c.jumpTo(c.nest.approach, c.floor, 0.6, 6, () => c.idle(rnd(1, 2)));

  // ---------- 小鱼拱乌鸦 ----------
  // 她探过去拱他三下，他每下被拱得一抖；一半时候他醒了，不然算吵了他一下（多半翻个面背过去）
  function nudge(f) {
    const c = Nest.crow;
    const jiggle = () => {
      if (!asleep(c)) return;
      c.wig = 1;
      Nest.after(0.12, () => { c.wig = 0; });
    };
    const push = { d: 0.25, img: 'fish_push', dx: 2, kick: -1.8, on: jiggle };
    const back = { d: 0.3, img: drowsy(f), dx: 0 };
    seq(f, [
      { d: 0.4, img: drowsy(f), face: 1 },
      { d: 0.12, kick: 1.6 },
      push, back, push, back, push,
      { d: 0.8, img: drowsy(f), dx: 0, on: () => {
        if (!asleepInNest(c)) return;
        if (roll(0.5, 'nudgeWake') && life().wake(c, 'nudged', { user: f.wokeByUser })) return;
        wake.disturb(c, 1.5, f);
      } },
    ], inNest, carryOn);
  }
  // 被背过去了还要再拱一下
  function nudgeOnce(f) {
    const c = Nest.crow;
    seq(f, [
      { d: 0.3, img: drowsy(f), face: 1 },
      { d: 0.12, kick: 1.6 },
      { d: 0.3, img: 'fish_push', dx: 2, kick: -1.8, on: () => { if (asleepInNest(c)) wake.disturb(c, 1.2, f); } },
      { d: 0.6, img: drowsy(f), dx: 0 },
    ], inNest, wake.nestLoop);
  }

  // ---------- 被灯晃到但没醒：缩一缩接着睡 ----------
  // 乌鸦把头埋进毛里睡（关灯或醒了才抬起来），小鱼往下沉一下
  wake.dazzled = (c) => {
    const steps = [
      { d: 0.25, img: c.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.5 },
      ...(c === Nest.crow
        ? [{ d: 0.6, img: 'crow_tuck', kick: -1.2, on: dots }]
        : [{ d: 1.2, dy: 1, kick: 2.2, on: dots }, { d: 0.3, dy: 0 }]),
    ];
    seq(c, steps, bedPose(c), (c) => {
      c.setState('sleep');
      if (c === Nest.crow) c.sleepImg = 'crow_tuck';
    });
  };

  // ---------- 睡着的被吵：攒烦 ----------
  // by 是吵它的那只，或者 'user'（你点它、往窝上丢东西）；烦慢慢消，四十秒消一格
  // 一格：抖一下翻个面背过去；两格半：冒 … 往边上挪一点；四格：受不了了
  //   你吵的就醒；被另一只吵的，起来跳下床去地毯上睡（乌鸦一半时候反过来给她盖被子哄她睡）
  wake.disturb = (s, amt, by) => {
    if (!asleep(s)) return;
    if (s.napUntil) { if (by === 'user') napPoked(s); return; }       // 白天打盹：你一碰就醒，另一只吵不醒
    s.annoy = Math.max(0, (s.annoy || 0) - (Nest.clock - (s.annoyT || 0)) / 40) + amt;
    s.annoyT = Nest.clock;
    if (s.annoy >= 4) {
      if (by === 'user') return life().wake(s, 'poked', { user: true });
      if (!s.floorBed) return fedUp(s, by);
    }
    if (s.annoy >= 2.5) return scoot(s, by);
    if (s.annoy >= 1) return turnAway(s, by);
    seq(s, [{ d: 0.2, img: s.sleepImg || s.shutName, tick: shiver }, { d: 0.1, tick: still }], bedPose(s), back2sleep);
  };
  const back2sleep = (s) => { s.sq = s.sqv = 0; s.setState('sleep'); };
  const awayFrom = (s, by) => (by === 'user' ? -s.face : Math.sign(s.x - by.x) || -s.face);

  // 抖一下，翻个面背过去
  function turnAway(s, by) {
    const to = awayFrom(s, by);
    seq(s, [
      { d: 0.2, img: s.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.2 },
      { d: 0.4, face: to, kick: -1 },
    ], bedPose(s), back2sleep);
    noticed(by);
  }
  // 冒 …，往边上挪一点，离它远点
  function scoot(s, by) {
    const to = awayFrom(s, by), n = s.nest;
    seq(s, [
      { d: 0.2, img: s.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.2, on: dots },
      { d: 0.5, face: to, dx: to * 2, kick: -1.2 },
    ], bedPose(s), (s) => {
      if (!s.floorBed) s.x = Math.max(n.x - 3, Math.min(n.x + 3, s.x + to * 2));
      back2sleep(s);
    });
    noticed(by);
  }
  // 受不了了：乌鸦一半时候起来给她盖被子哄她睡；不然起来跳下床，去地毯上睡
  function fedUp(s, by) {
    s.annoy = 0;
    if (s === Nest.crow && by === Nest.fish && by.inNest() && roll(0.5, 'coax')) {
      return Nest.acts.tuckHere(s, (c) => {
        by.awakeUntil = Math.min(by.awakeUntil, Nest.clock + rnd(5, 15));   // 盖上了她很快就困
        by.quiet = true;
        c.face = c.nest.face;
        back2sleep(c);
      });
    }
    seq(s, [
      { d: 0.2, img: s.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.4 },
      { d: 0.6, img: drowsy(s), on: dots },
      { d: 0.12, kick: 1.6 },
    ], inNest, (s) => {
      s.awakeUntil = Nest.clock + 60;                                 // 迷糊着挪过去：困眼、走得慢
      s.jumpTo(s.nest.approach, s.floor, 0.6, 6, () => sleepOnRug(s));
    });
  }
  // 走到地毯上，点着头睡下
  function sleepOnRug(s) {
    s.goTo(RUG[s.name], () => {
      s.face = s === Nest.crow ? 1 : -1;
      seq(s, nod(s, true), ground, (s) => {
        s.awakeUntil = 0; s.awakeFrom = null;
        s.floorBed = true;
        back2sleep(s);
        if (asleepInNest(other(s))) maybeComeBack(s);                  // 走过来的工夫那只已经睡了
      });
    });
  }
  // 地毯上那只等吵它的睡着了，一半时候过一会儿迷迷糊糊爬回窝里，挨着躺下；不然睡到天亮
  function maybeComeBack(s) {
    if (!roll(0.5, 'back')) return;
    Nest.after(Nest.wake.force.backDelay ?? rnd(20, 60), () => { if (asleep(s) && s.floorBed && life().sleepy(s)) backToNest(s); });
  }
  function backToNest(s) {
    s.floorBed = false;
    s.awakeUntil = Nest.clock + 60;
    seq(s, [{ d: 0.6, img: drowsy(s) }, ...yawn(s)], ground, (s) => s.intoNest(() => {
      s.awakeUntil = 0;
      wake.fallAsleep(s);
    }));
  }
  // 吵人的那只发现对方背过去了：乌鸦一半时候自己下床去别处待着，不然老实坐着或者躺下陪着；
  // 小鱼闹，可能再拱一下，也可能老实下来
  function noticed(by) {
    if (by === 'user' || !by.inNest() || !life().drowsy(by)) return;
    const opts = by === Nest.crow
      ? [['leave', 2], ['quiet', 1], ['lie', 1]]
      : [['quiet', 3], ['lie', 1.5], ['pokeAgain', 3], [null, 2.5]];
    by.mood = pick(opts, 'notice');
  }

  // ---------- 白天打盹被你点：一下就醒，醒了不困，跳下来玩 ----------
  function napPoked(s) {
    s.napUntil = 0;
    s.sq = 0;
    exclaim(s);
    Nest.acts.dropBlanket(s);
    s.outOfNest();
  }

  // ---------- 半夜被拽下来，落地以后 ----------
  // 困眼，冒问号，左右看看，打个哈欠；三成睡不着了，其余迷迷糊糊回窝接着睡
  // 一晚上被拽了两次以上，多半有起床气
  wake.afterPull = (c) => {
    const n = life().pulled(c);
    if (n >= 2 && roll(0.75, 'grumpy')) return grumpy(c, n);
    const f = c.face;
    seq(c, [
      { d: 0.5, img: drowsy(c) },
      { d: 0.9, on: question },
      { d: 0.4, face: -f }, { d: 0.4, face: f },
      ...yawn(c),
    ], pose(c), (c) => {
      if (roll(0.3, 'pullWake') && life().wake(c, 'pulled', { user: true })) return;
      toBed(c);
    });
  };
  const toBed = (c) => (c.inNest() ? wake.fallAsleep(c) : c.intoNest(() => wake.fallAsleep(c)));
  // 起床气，三种随机：闷着（背过身冒 … 杵一会儿）、冒火（跺两下脚）、赌气（去地毯上睡，不回窝）
  // 被拽得越多越可能赌气；一晚上过去就消
  function grumpy(c, n) {
    const what = pick([['sulk', 2], ['fume', 2], ['rug', n >= 3 ? 4 : 1]], 'grumpyKind');
    const f = c.face;
    if (what === 'rug') {
      return seq(c, [{ d: 0.5, img: drowsy(c), on: dots }, { d: 0.6, face: -f, kick: 1.4 }], pose(c), (c) => {
        c.awakeUntil = Nest.clock + 60;
        if (c.inNest()) c.jumpTo(c.nest.approach, c.floor, 0.6, 6, () => sleepOnRug(c));
        else sleepOnRug(c);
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
      { d: rnd(5, 9), on: dots, tick: (t, dt, c) => { c.pose.img = t % 2.5 > 2.25 ? c.shutName : drowsy(c); } },   // 杵着，隔一会儿眨下眼
      { d: 0.5, face: f, img: drowsy(c) },
    ], pose(c), toBed);
  }

  // 丢到窝上：另一只在窝里睡着的话，三成被扑腾吓醒，不然也算吵了它一下
  wake.landedInNest = (c) => {
    const o = other(c);
    if (!asleepInNest(o) || o.napUntil) return;
    if (roll(0.3, 'startle')) life().wake(o, 'startle', { user: true });
    else wake.disturb(o, 1.5, 'user');
  };

  // ---------- 留在窝里 ----------
  // 半醒：眼睛大多闭着，偶尔睁一下、翻个身，一会儿就睡回去
  // 醒透：点头、眨眼、打哈欠、换姿势、埋头或小蹦、看看另一只；越往后点头越多，困够了就睡
  // 对方背过去以后（mood）：下床、老实坐着、躺下陪着、再拱一下
  wake.nestLoop = (c) => {
    if (!life().drowsy(c)) return life().sleepy(c) ? wake.fallAsleep(c) : c.outOfNest();
    const mood = c.mood;
    c.mood = null;
    if (mood === 'leave') { c.awakeHalf = false; return leaveBed(c); }
    if (mood === 'lie') { c.awakeUntil = Nest.clock; return wake.fallAsleep(c); }
    if (mood === 'pokeAgain' && asleepInNest(other(c))) return nudgeOnce(c);
    if (mood === 'quiet') c.quiet = true;
    const k = progress(c);
    if (!c.awakeHalf && k > 0.6 && chance(0.2)) { c.awakeUntil = Nest.clock; return wake.fallAsleep(c); }   // 提前困得撑不住
    if (!c.awakeHalf) {
      // 灯亮着嫌晃：下去关了再回来坐着
      if (Nest.room.lamp === 'on' && !c.lit && roll(0.25, 'lampOffNest')) {
        return c.jumpTo(c.nest.approach, c.floor, 0.6, 6, () => Nest.chores.lamp(c, 'off', (c) => c.intoNest(() => wake.nestLoop(c))));
      }
      // 另一只也醒透了在地上：下去找它
      const o = other(c);
      if (life().drowsy(o) && !o.awakeHalf && o.isFree() && chance(0.3)) return leaveBed(c);
    }
    const loud = !c.quiet;
    const opts = c.awakeHalf
      ? [['doze', 4], ['blink', 1.5], ['shiftShut', loud ? 0.6 : 0]]
      : [['nod', 1 + 3 * k], ['blink', 2], ['yawn', 1], ['shift', loud ? 1 : 0], ['own', c === Nest.crow || loud ? 1 : 0],
        ['glance', loud && asleepInNest(other(c)) ? 1 : 0]];
    const what = pick(opts);
    const steps = {
      doze, blink, yawn, shift, glance, nod: (c) => nod(c),
      shiftShut: (c) => shift(c, c.shutName),
      own: (c) => (c === Nest.crow ? tuck(c) : hopInPlace(c)),
    }[what](c);
    seq(c, steps, inNest, wake.nestLoop);
  };

  // 点着头睡过去：最后一下点下去就不抬了；另一只在旁边睡着，冒个小爱心
  // 地毯上还睡着被它吵走的那只的话，那只可能爬回来
  wake.fallAsleep = (c) => {
    c.face = c.nest.face;
    c.mood = null; c.quiet = false; c.awakeHalf = false;
    seq(c, nod(c, true), inNest, (c) => {
      back2sleep(c);
      const o = other(c);
      if (asleepInNest(o)) Nest.fx.heart(c.x - 2, c.y - 16);
      if (asleep(o) && o.floorBed) maybeComeBack(o);
      life().fellAsleep(c);
    });
  };

  // ---------- 下了床 ----------
  // 慢吞吞去窗边看星星、鱼缸边发呆、屋里挪两步，到了地方点头打哈欠；困了 life.js 叫它回窝
  // 小鱼偶尔跳进鱼缸游一会儿（水声会吵到乌鸦），或者趁他睡着偷翻他藏的亮片；乌鸦会把亮片翻出来看
  const dozeHere = (c, n) => {
    const steps = [];
    for (let i = 0; i < n; i++) steps.push(...pick([[nod(c), 3], [blink(c), 2], [yawn(c), 1]]));
    return steps;
  };
  const rest = (c) => c.idle(rnd(0.6, 1.5));
  wake.decide = (c) => {
    if (c.awakeHalf) return seq(c, dozeHere(c, 1), ground, rest);       // 半醒的在地上也就站着打盹，困了回窝
    if (!c.lightChecked) { c.lightChecked = true; return Nest.chores.lightUp(c, rest); }   // 刚下床嫌黑，先开灯
    const o = other(c), shine = Nest.shine && Nest.shine.state === 'hidden';
    if (bothUp(c) && Nest.clock > togetherAt && roll(0.6, 'together')) return together(c);
    const opts = [['bowl', 2], ['stroll', 2], ['here', 2], ['window', Nest.room.curt === 'open' ? 3 : 0]];
    if (c === Nest.fish) opts.push(['swim', 1], ['sneak', shine && asleepInNest(o) ? 1.5 : 0]);
    else opts.push(['shine', shine ? 1 : 0]);
    const what = pick(opts);
    if (what === 'window') {
      return c.goTo(48, () => {
        c.face = -1;
        Nest.ambient.starSoon();                                         // 睡不着的时候流星来得勤一点
        seq(c, dozeHere(c, 3), ground, rest);
      });
    }
    if (what === 'bowl') return c.goTo(54, () => { c.face = -1; seq(c, dozeHere(c, 2), ground, rest); });
    if (what === 'stroll') {
      const tx = Math.max(c.xMin, Math.min(c.xMax, c.x + (chance(0.5) ? 1 : -1) * rnd(12, 28)));
      return c.goTo(tx, () => seq(c, dozeHere(c, 1), ground, rest));
    }
    if (what === 'swim') {
      const b = Nest.BOWL;
      return c.goTo(44, () => c.jumpTo(b.x, b.y + 6, 0.6, 10, () => {
        c.dunk(rnd(5, 10));
        if (asleep(o)) Nest.after(0.2, () => wake.disturb(o, 0.8, c));   // 扑通一声
      }));
    }
    if (what === 'sneak') return c.intoNest(() => { wake.disturb(o, 0.8, c); Nest.shineActs.sneak(c); });
    if (what === 'shine') return Nest.shineActs.crowPlay(c);
    seq(c, dozeHere(c, 2), ground, rest);
  };

  // ---------- 两只都醒透了：凑一块儿 ----------
  // 窗边一起看星星（流星划过两只一起冒 !）、去鱼缸（她游他站缸沿看）、他把亮片翻出来给她看、
  // 窝里挤着坐、他给她理毛、地毯上慢慢追着玩；最后多半一只先困了，另一只跟着（life.js 的 fellAsleep）
  let togetherAt = 0;
  const bothUp = (c) => { const o = other(c); return life().drowsy(o) && !o.awakeHalf && o.isFree(); };
  function together() {
    togetherAt = Nest.clock + rnd(25, 50);
    const c = Nest.crow, f = Nest.fish, m = Nest.meet;
    const what = pick([['stars', Nest.room.curt === 'open' ? 3 : 0], ['bowl', 2], ['shine', Nest.shine ? 1 : 0],
      ['squeeze', 2], ['preen', 2], ['chase', 2]], 'togetherKind');
    if (what === 'stars') {
      return m.gather(46, 36, () => {
        c.face = f.face = -1;
        Nest.ambient.starSoon();
        Nest.ambient.onShoot = () => { exclaim(c); exclaim(f); };
        const sec = rnd(9, 14);
        const gaze = (who) => seq(who, [{ d: sec, img: drowsy(who),
          tick: (t, dt, w) => { w.pose.img = t % 3.1 > 2.85 ? w.shutName : drowsy(w); } }], ground, (w) => {
          Nest.ambient.onShoot = null;
          rest(w);
        });
        gaze(c); gaze(f);
      });
    }
    if (what === 'bowl') {
      const b = Nest.BOWL;
      return f.goTo(44, () => f.jumpTo(b.x, b.y + 6, 0.6, 10, () => {
        f.dunk(rnd(8, 12));
        Nest.after(0.8, () => { if (f.state === 'swim' && c.state !== 'held' && !c.inNest()) m.rim(); });   // 他跟过去跳上缸沿
      }));
    }
    if (what === 'shine') return Nest.shineActs.crowPlay(c);
    if (what === 'squeeze') {
      f.goSit(rnd(12, 16));
      let tries = 0;
      const join = () => {                                               // 等她在窝里坐下了，他再进去挤
        if (f.state === 'sit') return c.intoNest(() => Nest.acts.squeeze(c));
        if (++tries < 15 && c.state !== 'held') Nest.after(0.4, join);
      };
      c.idle(8);
      return join();
    }
    if (what === 'chase') return m.scenes.chase();
    // 理毛：他站到她旁边，探身轻轻啄她头顶三下，她眯眼脸红，冒爱心
    const mid = Math.max(30, Math.min(90, (c.x + f.x) / 2));
    m.gather(mid + 7, mid - 6, () => {
      c.face = -1; f.face = 1;
      seq(c, [
        { d: 0.3 },
        { d: 0.12, kick: 1.4 },
        { d: 0.25, img: 'crow_lean', kick: -1.4 },
        { d: 0.22, dy: 1 }, { d: 0.22, dy: 0 },
        { d: 0.22, dy: 1 }, { d: 0.22, dy: 0 },
        { d: 0.22, dy: 1, on: () => Nest.fx.heart(f.x - 2, f.y - 16) }, { d: 0.3, dy: 0 },
        { d: 0.5, img: null, kick: -1.4 },
      ], ground, rest);
      seq(f, [
        { d: 0.7 },
        { d: 1.6, img: 'fish_happy', kick: 1.2 },
        { d: 0.6, img: null },
      ], ground, rest);
    });
  }

  // ---------- 出预览视频用 ----------
  // 两只都在窝里睡着、灯关着（配 ?hour=2：凌晨两点一定是睡觉时间）
  wake.demoSleep = () => {
    for (const c of Nest.creatures) {
      const n = c.nest;
      c.x = n.x; c.y = n.y; c.face = n.face;
      c.setState('sleep');
    }
    Nest.room.setLamp('off', 0.01);
  };

  Nest.wake = wake;
})();
