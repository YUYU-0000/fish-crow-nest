// 半夜醒着：几种醒法各演一段（STARTS），醒了在窝里坐着（nestLoop）或下床慢吞吞转转（decide），困了点着头睡回去（fallAsleep）
// 半醒的眼睛大多闭着，一会儿就睡回去；醒透的困着醒着，点头、眨眼、打哈欠，越困点头越多
// 睡着被吵攒烦、起床气、睡地毯在 disturb.js；两只都醒透了凑一块儿在 together.js；两边用的小段在 wake.kit 里
// 什么时候醒、醒多久归 life.js 和 alert.js，开关灯和窗帘归 chores.js，这里只管演
// 新图只有三张（art/wake.py）：两只的困眼、乌鸦把头埋进背上的毛里；其余靠动作和头上冒的小东西
// 写法照 cyber-nest：不转身子、不慢慢滑，姿势卡拍子一下换到位，压扁弹簧给一脚（1 到 3）
// 出预览视频时可以在 Nest.force 里指定走哪条路：leave, nudge, nudgeWake, lampOffNest
//
// 给别的文件用的：start、nestLoop、fallAsleep、decide、demoSleep，还有 disturb.js、together.js 挂上来的那些
(() => {
  const { rnd, chance, other, roll, pick } = Nest;
  const seq = (...a) => Nest.acts.seq(...a);
  const life = () => Nest.life;
  const inNest = { nest: true }, ground = { floor: true };
  const pose = (c) => (c.inNest() ? inNest : ground);
  const bedPose = (c) => (c.floorBed ? ground : inNest);          // 睡着的那只：窝里还是地毯上
  const half = (c) => Nest.alert.half(c);                          // 半醒（清醒值 45 以下，alert.js）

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
  const bother = (amt) => (c) => { const o = other(c); if (o.asleepInNest() && c.inNest()) wake.disturb(o, amt, c); };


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


  const wake = {};
  // 睡回去：弹簧归零，躺好
  const back2sleep = (s) => { s.sq = s.sqv = 0; s.setState('sleep'); };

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
    if (!half(c) && c === Nest.fish && how !== 'nudged' && o.asleepInNest() && c.inNest() && roll(0.6, 'nudge')) return nudge(c);
    if (!half(c) && c === Nest.crow && o.asleepInNest() && chance(0.15)) {    // 他起身动作轻，小概率把她带醒
      const user = c.night.byUser;
      Nest.after(rnd(2, 5), () => { if (o.asleep() && !o.napUntil) life().wake(o, 'stirred', { user }); }, o);
    }
    carryOn(c);
  }
  // 醒着以后：半醒的就在原地；醒透了多数留在窝里坐着，少数慢吞吞跳下床
  function carryOn(c) {
    if (!c.inNest()) return c.idle(rnd(0.5, 1.2));
    if (!half(c) && roll(0.3, 'leave')) return leaveBed(c);
    wake.nestLoop(c);
  }
  const leaveBed = (c) => c.jumpTo(c.nest.approach, c.floor, 0.6, 6, () => c.idle(rnd(1, 2)));

  // ---------- 小鱼拱乌鸦 ----------
  // 她探过去拱他三下，他每下被拱得一抖；一半时候他醒了，不然算吵了他一下（多半翻个面背过去）
  function nudge(f) {
    const c = Nest.crow;
    const jiggle = () => {
      if (!c.asleep()) return;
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
        if (!c.asleepInNest()) return;
        if (roll(Nest.alert.wakeChance(c, 0.5), 'nudgeWake') && life().wake(c, 'nudged', { user: f.night.byUser })) return;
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
      { d: 0.3, img: 'fish_push', dx: 2, kick: -1.8, on: () => { if (c.asleepInNest()) wake.disturb(c, 1.2, f); } },
      { d: 0.6, img: drowsy(f), dx: 0 },
    ], inNest, wake.nestLoop);
  }

  // ---------- 留在窝里 ----------
  // 半醒：眼睛大多闭着，偶尔睁一下、翻个身，一会儿就睡回去
  // 醒透：点头、眨眼、打哈欠、换姿势、埋头或小蹦、看看另一只；越困点头越多，困够了就睡
  // 清醒值 70 以上（被你折腾精神了）就不在窝里待着，下去干自己的事
  // 对方背过去以后（mood）：下床、老实坐着、躺下陪着、再拱一下
  wake.nestLoop = (c) => {
    if (!Nest.alert.drowsy(c)) return life().sleepy(c) ? wake.fallAsleep(c) : c.outOfNest();
    const mood = c.night.mood;
    c.night.mood = null;
    if (mood === 'leave') { Nest.alert.fullyUp(c); return leaveBed(c); }
    if (mood === 'lie') { Nest.alert.drowse(c, 0); return wake.fallAsleep(c); }
    if (mood === 'pokeAgain' && other(c).asleepInNest()) return nudgeOnce(c);
    if (mood === 'quiet') c.night.quiet = true;
    const k = Nest.alert.sleepiness(c), dozing = half(c);
    if (!dozing && k > 0.6 && chance(0.2)) { Nest.alert.drowse(c, 0); return wake.fallAsleep(c); }   // 提前困得撑不住
    if (!dozing) {
      // 灯亮着嫌晃：下去关了再回来坐着
      if (Nest.room.lamp === 'on' && !c.night.lit && roll(0.25, 'lampOffNest')) {
        return c.jumpTo(c.nest.approach, c.floor, 0.6, 6, () => Nest.chores.lamp(c, 'off', (c) => c.intoNest(() => wake.nestLoop(c))));
      }
      // 另一只也醒透了在地上：下去找它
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
    c.night.mood = null; c.night.quiet = false;
    seq(c, nod(c, true), inNest, (c) => {
      back2sleep(c);
      const o = other(c);
      if (o.asleepInNest()) Nest.fx.heart(c.x - 2, c.y - 16);
      if (o.asleep() && o.floorBed) wake.maybeComeBack(o);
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
    if (half(c)) return seq(c, dozeHere(c, 1), ground, rest);       // 半醒的在地上也就站着打盹，困了回窝
    if (!c.night.lightChecked) { c.night.lightChecked = true; return Nest.chores.lightUp(c, rest); }   // 刚下床嫌黑，先开灯
    const o = other(c), shine = Nest.shine && Nest.shine.state === 'hidden';
    if (wake.canGather(c) && roll(0.6, 'together')) return wake.gather();   // 两只都醒透了：凑一块儿（together.js）
    const opts = [['bowl', 2], ['stroll', 2], ['here', 2], ['window', Nest.room.curt === 'open' ? 3 : 0]];
    if (c === Nest.fish) opts.push(['swim', 1], ['sneak', shine && o.asleepInNest() ? 1.5 : 0]);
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
        if (o.asleep()) Nest.after(0.2, () => wake.disturb(o, 0.8, c), o);   // 扑通一声
      }));
    }
    if (what === 'sneak') return c.intoNest(() => { wake.disturb(o, 0.8, c); Nest.shineActs.sneak(c); });
    if (what === 'shine') return Nest.shineActs.crowPlay(c);
    seq(c, dozeHere(c, 2), ground, rest);
  };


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


  // disturb.js、together.js 用的小段
  wake.kit = { seq, life, inNest, ground, pose, bedPose, half, drowsy, head, dots, question, exclaim, fume, shiver, still,
    nod, yawn, back2sleep, leaveBed, rest, dozeHere };

  Nest.wake = wake;
})();
