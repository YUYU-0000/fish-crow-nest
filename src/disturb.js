// 睡着被吵：被灯晃、攒烦、睡地毯、被点醒、被拽下来、起床气
// Nest.force 键：pullWake、startle、coax、back、backDelay、grumpy、grumpyKind、notice
(() => {
  const { rnd, other, roll, pick } = Nest;
  const wake = Nest.wake;
  const { seq, life, inNest, ground, pose, bedPose, drowsy, dots, question, exclaim, fume, shiver, still, nod, yawn, back2sleep, leaveBed } = wake.kit;
  const RUG = { crow: 27, fish: 37 };                             // 赌气去地毯上睡的位置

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
  // by 是吵它的那只或 user；烦四十秒消一格
  // 一格背过去，两格半挪开，四格受不了
  wake.disturb = (s, amt, by) => {
    if (!s.asleep()) return;
    if (s.napUntil) { if (by === 'user') napPoked(s); return; }       // 白天打盹：你一碰就醒，另一只吵不醒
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
    s.night.annoy = 0;
    if (s === Nest.crow && by === Nest.fish && by.inNest() && roll(0.5, 'coax')) {
      return Nest.acts.tuckHere(s, (c) => {
        Nest.alert.drowse(by, rnd(5, 15));                                // 盖上了她很快就困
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
    ], inNest, (s) => {
      Nest.alert.keepDrowsy(s, 60);                                       // 迷糊着挪过去：困眼、走得慢
      s.jumpTo(s.nest.approach, s.floor, 0.6, 6, () => sleepOnRug(s));
    });
  }
  // 走到地毯上，点着头睡下
  const sleepOnRug = (s) => s.goTo(RUG[s.name], () => lieDown(s, s === Nest.crow ? 1 : -1));
  // 就在脚下的地上点着头睡下
  function lieDown(s, face) {
    s.face = face;
    seq(s, nod(s, true), ground, (s) => {
      Nest.alert.reset(s);
      s.floorBed = true;
      back2sleep(s);
      if (other(s).asleepInNest()) maybeComeBack(s);                    // 走过来的工夫那只已经睡了
    });
  }
  // 半夜在离窝远的地方困到撑不住：懒得走回去，就地睡着（life.js 叫）
  wake.dozeOff = (s) => lieDown(s, s.face);
  // 地毯上的那只过一会儿可能爬回窝
  const maybeComeBack = wake.maybeComeBack = (s) => {
    if (!roll(0.5, 'back')) return;
    Nest.after(Nest.forced('backDelay', () => rnd(20, 60)), () => { if (s.asleep() && s.floorBed && life().sleepy(s)) backToNest(s); }, s);
  };
  function backToNest(s) {
    s.floorBed = false;
    Nest.alert.keepDrowsy(s, 60);
    seq(s, [{ d: 0.6, img: drowsy(s) }, ...yawn(s)], ground, (s) => s.intoNest(() => {
      Nest.alert.drowse(s, 0);
      wake.fallAsleep(s);
    }));
  }
  // 吵人的那只发现对方背过去了
  function noticed(by) {
    if (by === 'user' || !by.inNest() || !Nest.alert.drowsy(by)) return;
    const opts = by === Nest.crow
      ? [['leave', 2], ['quiet', 1], ['lie', 1]]
      : [['quiet', 3], ['lie', 1.5], ['pokeAgain', 3], [null, 2.5]];
    by.night.mood = pick(opts, 'notice');
  }

  // ---------- 白天打盹被点醒 ----------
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
  // 起床气：闷着、冒火、赌气睡地毯
  function grumpy(c, n) {
    const what = pick([['sulk', 2], ['fume', 2], ['rug', n >= 3 ? 4 : 1]], 'grumpyKind');
    const f = c.face;
    if (what === 'rug') {
      return seq(c, [{ d: 0.5, img: drowsy(c), on: dots }, { d: 0.6, face: -f, kick: 1.4 }], pose(c), (c) => {
        Nest.alert.keepDrowsy(c, 60);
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
    if (!o.asleepInNest() || o.napUntil) return;
    if (roll(Nest.alert.wakeChance(o, 0.3), 'startle')) life().wake(o, 'startle', { user: true });
    else wake.disturb(o, 1.5, 'user');
  };
})();
