// 半夜被弄醒：几种醒法各演一段，醒了是"困着醒着"，困了点着头睡过去
// 什么时候醒、醒多久归 life.js；这里只管演
// 新图只有三张（art/wake.py）：两只的困眼、乌鸦把头埋进背上的毛里；其余靠动作和头上冒的小东西
// 写法照 cyber-nest：不转身子、不慢慢滑，姿势卡拍子一下换到位，压扁弹簧给一脚（1 到 3）
(() => {
  const { rnd, chance, other } = Nest;
  const seq = (...a) => Nest.acts.seq(...a);
  const inNest = { nest: true }, ground = { floor: true };
  const pose = (c) => (c.inNest() ? inNest : ground);
  const asleep = (c) => c.state === 'sleep';
  // 出预览视频时可以指定走哪条路：Nest.wake.force = { leave, nudge, nudgeWake, pullWake, startle, lampWake }
  const roll = (p, key) => (key in Nest.wake.force ? Nest.wake.force[key] : chance(p));

  const drowsy = (c) => c.drowsyName;
  // 头顶、眼睛在画面里的位置（图里身子中间是第 8 列；乌鸦眼在第 9 到 11 列第 4 行，小鱼在第 4 到 6 列）
  const col = (c, k) => c.x + (k - 8) * c.face * c.nativeFace;
  const head = (c) => ({ x: col(c, c === Nest.crow ? 10 : 5) - 1, y: c.y - c.img.height - 4 });
  const backEye = (c) => ({ x: col(c, c === Nest.crow ? 9 : 6), y: c.y - c.img.height + 4 });
  const dots = (c) => { const h = head(c); Nest.fx.dots(h.x - 2, h.y); };
  const question = (c) => { const h = head(c); Nest.fx.question(h.x, h.y - 2); };
  const exclaim = (c) => { const h = head(c); Nest.fx.exclaim(h.x + 1, h.y - 2); };
  const shiver = (t, dt, c) => { c.wig = Math.floor(t * 30) % 2 ? 1 : -1; };
  const still = (t, dt, c) => { c.wig = 0; };
  const hold = (sq) => (t, dt, c) => { c.sq = sq; c.sqv = 0; };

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
  // 换个姿势：缩一下，翻个面，再翻回来
  const shift = (c) => {
    const f = c.face;
    return [
      { d: 0.12, img: drowsy(c), kick: 1.6 },
      { d: rnd(1, 2), face: -f, kick: -1.2 },
      { d: 0.12, kick: 1.4 },
      { d: 0.6, face: f },
    ];
  };
  // 乌鸦把头埋进毛里一会儿，睡不着又抬起来
  const tuck = (c) => [
    { d: 0.1, kick: 1.2 },
    { d: rnd(1.5, 3), img: 'crow_tuck', kick: -1 },
    { d: 0.12, kick: 1 },
    { d: 0.8, img: drowsy(c) },
  ];
  // 小鱼在窝里小小蹦一下，又坐回去
  const hopInPlace = (c) => [
    { d: 0.12, img: drowsy(c), kick: 1.6 },
    { d: 0.3, tick: (t, dt, c) => { c.pose.dy = -Math.round(Math.sin(t / 0.3 * Math.PI) * 3); } },
    { d: 0.6, dy: 0, kick: 1.8 },
  ];
  // 看一眼还在睡的那只，挨过去一点
  const glance = (c) => {
    const o = other(c), f = c.face, to = Math.sign(o.x - c.x) || f;
    return [
      { d: 0.12, img: drowsy(c), face: to, kick: 1.2 },
      { d: rnd(1.5, 2.5), dx: to, kick: -1 },
      { d: 0.12, dx: 0, face: f, kick: 1 },
    ];
  };

  const pick = (opts) => {
    let r = Math.random() * opts.reduce((s, o) => s + o[1], 0);
    return opts.find((o) => (r -= o[1]) < 0)[0];
  };

  const wake = { force: {} };

  // ---------- 醒法 ----------
  // 每段演完接 afterWake：小鱼醒了可能去拱他，然后挑留在窝里还是下床
  const STARTS = {
    // 自己失眠：最安静的一段，不压扁不弹；闭着眼，突然睁眼盯着上面，眨两下，变困眼
    self: (c) => [
      { d: 0.6, img: c.shutName },
      { d: 1.1, img: c.spriteName },
      { d: 0.15, img: c.shutName }, { d: 0.3, img: c.spriteName },
      { d: 0.15, img: c.shutName }, { d: 0.5, img: c.spriteName },
      { d: 0.5, img: drowsy(c) },
    ],
    // 被灯晃醒：抖一下；乌鸦把头埋进毛里，过一会儿抬起来；小鱼往窝里一沉，再冒出来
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
    // 半夜被拽下来没睡回去：眼睛睁一下，冒 …
    pulled: (c) => [
      { d: 0.9, img: c.spriteName, on: dots },
      { d: 0.4, img: drowsy(c) },
    ],
  };
  wake.start = (c, how) => {
    if (how === 'pulled') return seq(c, STARTS.pulled(c), pose(c), carryOn);
    c.face = c.nest.face;
    seq(c, STARTS[how](c), inNest, (c) => afterWake(c, how));
  };
  function afterWake(c, how) {
    const o = other(c);
    if (c === Nest.fish && how !== 'nudged' && asleep(o) && roll(0.6, 'nudge')) return nudge(c);
    if (c === Nest.crow && asleep(o) && chance(0.15)) {               // 他起身动作轻，小概率把她带醒
      Nest.after(rnd(2, 5), () => { if (asleep(o) && !o.napUntil) Nest.life.wake(o, 'self'); });
    }
    carryOn(c);
  }
  // 醒着以后：多数留在窝里坐着，少数慢吞吞跳下床
  function carryOn(c) {
    if (!c.inNest()) return c.idle(rnd(0.5, 1.2));
    if (roll(0.3, 'leave')) return c.jumpTo(c.nest.approach, c.floor, 0.6, 6, () => c.idle(rnd(1, 2)));
    wake.nestLoop(c);
  }

  // ---------- 小鱼拱乌鸦 ----------
  // 她探过去拱他三下，他每下被拱得一抖；一半时候他醒了，一半翻个面接着睡
  function nudge(f) {
    const c = Nest.crow;
    const poke = () => {
      if (!asleep(c)) return;
      c.wig = 1;
      Nest.after(0.12, () => { c.wig = 0; });
    };
    const push = { d: 0.25, img: 'fish_push', dx: 2, kick: -1.8, on: poke };
    const back = { d: 0.3, img: drowsy(f), dx: 0 };
    seq(f, [
      { d: 0.4, img: drowsy(f), face: 1 },
      { d: 0.12, kick: 1.6 },
      push, back, push, back, push,
      { d: 0.8, img: drowsy(f), dx: 0, on: () => {
        if (!asleep(c)) return;
        if (roll(0.5, 'nudgeWake') && Nest.life.wake(c, 'nudged')) return;
        c.face = -c.face;                                                // 翻个面接着睡
        Nest.fx.z(c.x + 4, c.y - 16);
      } },
    ], inNest, carryOn);
  }

  // ---------- 被灯晃到但没醒：缩一缩接着睡 ----------
  // 乌鸦把头埋进毛里睡（关灯或醒了才抬起来），小鱼往窝里沉一下
  wake.dazzled = (c) => {
    const steps = [
      { d: 0.25, img: c.shutName, tick: shiver },
      { d: 0.1, tick: still, kick: 1.5 },
      ...(c === Nest.crow
        ? [{ d: 0.6, img: 'crow_tuck', kick: -1.2, on: dots }]
        : [{ d: 1.2, dy: 1, kick: 2.2, on: dots }, { d: 0.3, dy: 0 }]),
    ];
    seq(c, steps, inNest, (c) => {
      c.setState('sleep');
      if (c === Nest.crow) c.sleepImg = 'crow_tuck';
    });
  };

  // ---------- 半夜被拽下来，落地以后 ----------
  // 困眼，冒问号，左右看看，打个哈欠；三成睡不着了，其余迷迷糊糊回窝接着睡
  wake.afterPull = (c) => {
    const f = c.face;
    seq(c, [
      { d: 0.5, img: drowsy(c) },
      { d: 0.9, on: question },
      { d: 0.4, face: -f }, { d: 0.4, face: f },
      ...yawn(c),
    ], pose(c), (c) => {
      if (roll(0.3, 'pullWake') && Nest.life.wake(c, 'pulled')) return;
      if (c.inNest()) return wake.fallAsleep(c);
      c.intoNest(() => wake.fallAsleep(c));
    });
  };

  // 丢到窝上：另一只在窝里睡着的话，三成被扑腾吓醒
  wake.landedInNest = (c) => {
    const o = other(c);
    if (asleep(o) && !o.napUntil && roll(0.3, 'startle')) Nest.life.wake(o, 'startle');
  };

  // ---------- 困着醒着：留在窝里 ----------
  // 一小段接一小段：点头、眨眼、打哈欠、换姿势、埋头或小蹦、看看另一只；越往后点头越多，困够了就睡
  wake.nestLoop = (c) => {
    if (!Nest.life.drowsy(c)) return Nest.life.sleepy(c) ? wake.fallAsleep(c) : c.outOfNest();
    const k = progress(c);
    if (k > 0.6 && chance(0.2)) { c.awakeUntil = Nest.clock; return wake.fallAsleep(c); }   // 提前困得撑不住
    const opts = [['nod', 1 + 3 * k], ['blink', 2], ['yawn', 1], ['shift', 1], ['own', 1]];
    if (asleep(other(c))) opts.push(['glance', 1]);
    const what = pick(opts);
    const steps = what === 'nod' ? nod(c) : what === 'blink' ? blink(c) : what === 'yawn' ? yawn(c)
      : what === 'shift' ? shift(c) : what === 'glance' ? glance(c) : c === Nest.crow ? tuck(c) : hopInPlace(c);
    seq(c, steps, inNest, wake.nestLoop);
  };

  // 点着头睡过去：最后一下点下去就不抬了
  wake.fallAsleep = (c) => {
    c.face = c.nest.face;
    seq(c, nod(c, true), inNest, (c) => {
      c.sq = c.sqv = 0;
      c.setState('sleep');
      Nest.life.fellAsleep(c);
    });
  };

  // ---------- 困着醒着：下了床 ----------
  // 慢吞吞去窗边看星星、鱼缸边发呆、屋里挪两步，到了地方点头打哈欠；困了 life.js 叫它回窝
  const dozeHere = (c, n) => {
    const steps = [];
    for (let i = 0; i < n; i++) steps.push(...pick([[nod(c), 3], [blink(c), 2], [yawn(c), 1]]));
    return steps;
  };
  const rest = (c) => c.idle(rnd(0.6, 1.5));
  wake.decide = (c) => {
    const opts = [['bowl', 2], ['stroll', 2], ['here', 2]];
    if (Nest.room.curt === 'open') opts.push(['window', 3]);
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
    Nest.room.lampAuto = true;
    Nest.room.setLamp('off', 0.01);
  };

  Nest.wake = wake;
})();
