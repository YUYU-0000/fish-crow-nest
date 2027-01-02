// 编排好的日常动作，包含窝里动作，鱼缸互动，小动作与点击，开关灯窗帘，以及两只碰面。
// 预览可指定 lampAtBed，curtainAtBed，lightUp 和 darkDay。
(() => {
  const { rnd, other, roll, clamp } = Nest;
  const P = () => Nest.place;
  const hasPlace = (...k) => Nest.hasPlace(...k);

  // 按顺序演一串姿势，每步没写的字段沿用上一步。
  function seq(c, steps, pose, done) {
    const starts = [];
    let total = 0;
    for (const s of steps) { starts.push(total); total += s.d; }
    let i = -1;
    c.play({
      dur: total, pose,
      step(t, dt, who) {
        while (i + 1 < steps.length && t >= starts[i + 1]) {
          const s = steps[++i];
          for (const k of ['img', 'dx', 'dy', 'q', 'noShadow', 'blush']) if (k in s) who.pose[k] = s[k];
          if (s.face) who.face = s.face;
          if (s.kick) who.sqv += s.kick;
          s.on?.(who);
        }
        steps[i]?.tick?.(t - starts[i], dt, who);
      },
      done,
    });
  }
  const watch = (alive, fn) => (t, dt, w) => {
    if (!alive()) { w.act.dur = 0; return; }
    fn?.(t, dt, w);
  };

  const sit = (sec) => (c) => c.sitDown(sec);
  const back = (c) => c.idle();
  const inNest = { nest: true };
  const ground = { floor: true };
  const acts = { seq, watch };

  // 窝里被拽动的垫子。
  Nest.blanket = null;
  const setBlanket = (x0, x1, top) => () => { Nest.blanket = { x0, x1, top }; };
  acts.dropBlanket = (c, any = false) => {
    const b = Nest.blanket;
    if (b && (b.covering === c || (any && !b.covering))) Nest.blanket = null;
  };
  Nest.drawNestProps = (ctx) => {
    const b = Nest.blanket;
    const bot = P().nest?.blanketBottom;
    if (!b || bot === undefined) return;
    ctx.fillStyle = '#E8B4B0'; ctx.fillRect(b.x0, b.top, b.x1 - b.x0, bot - b.top);
    ctx.fillStyle = '#C98C88'; ctx.fillRect(b.x0, bot, b.x1 - b.x0, 1);
    ctx.fillStyle = '#F3CFCB'; ctx.fillRect(b.x0, b.top, b.x1 - b.x0, 1);
  };

  // 乌鸦整理窝。
  acts.tidy = (c) => {
    if (!hasPlace('nest') || !P().nest.tidyBlanket) return c.idle();
    const f = c.face = c.nest.face;
    const np = P().nest;
    const tb = np.tidyBlanket;
    seq(c, [
      { d: 0.4 },
      { d: 0.12, kick: 1.8 },
      { d: 0.18, img: 'crow_lean', kick: -2.1 },
      { d: 0.14, img: 'crow_lean_open', dy: 1, kick: 1.4 },
      { d: 0.14, img: 'crow_lean', dy: 0 },
      { d: 0.14, img: 'crow_lean_open', dy: 1, kick: 1.4, on: setBlanket(...tb[0]) },
      { d: 0.25, img: 'crow_lean', dy: 0 },
      { d: 0.22, img: 'crow_lean_open', dx: -f, dy: 1, kick: -1, on: setBlanket(...tb[1]) },
      { d: 0.22, dx: 0, kick: 1 },
      { d: 0.22, dx: -f, kick: -1, on: setBlanket(...tb[2]) },
      { d: 0.22, dx: 0, kick: 1 },
      { d: 0.22, dx: -f, kick: -1, on: setBlanket(...tb[3]) },
      { d: 0.12, img: 'crow', dx: 0, dy: 0, kick: 1.8, on: () => acts.dropBlanket(null, true) },
      {
        d: 0.6, img: 'crow_happy', kick: -2.4,
        on: () => { for (const x of np.tidySparkle.xs) Nest.fx.add({ x, y: np.tidySparkle.y, vy: -5, life: 0.5, color: '#FFF6C8' }); },
      },
    ], inNest, sit(1.5));
  };

  // 小鱼在窝里打滚。
  acts.roll = (c) => {
    if (!hasPlace('nest')) return c.idle();
    c.face = c.nest.face;
    seq(c, [
      { d: 0.3 },
      { d: 0.14, kick: 2.4 },
      { d: 0.12, q: 1, dy: -3, kick: -2.4 },
      { d: 0.1, q: 0, img: 'fish_belly', dy: -1 },
      { d: 0.8, dy: 0, kick: 3.1 },
      { d: 0.14, kick: 2.1 },
      { d: 0.12, img: null, q: 3, dy: -3, kick: -2.4 },
      { d: 0.1, q: 0, dy: -1 },
      { d: 0.6, img: 'fish_happy', dy: 0, kick: 3.5 },
    ], { ...inNest }, sit(1.2));
  };

  // 乌鸦把垫子拽到小鱼身上盖被子。
  const tuckSteps = (f) => {
    const there = f.guard(() => true);
    const pull = (x0, x1, top) => () => { if (there()) setBlanket(x0, x1, top)(); };
    const tk = P().nest.tuckBlanket;
    return [
      { d: 0.12, kick: 1.8 },
      { d: 0.25, img: 'crow_lean_open', dy: 1, kick: -1.8 },
      { d: 0.28, img: 'crow_lean', kick: 1, on: pull(...tk[0]) },
      { d: 0.28, img: 'crow_lean_open', dx: -2, kick: -1, on: pull(...tk[1]) },
      { d: 0.28, img: 'crow_lean', kick: 1, on: pull(...tk[2]) },
      { d: 0.12, kick: 1.8 },
      {
        d: 0.9, img: 'crow_soft', dx: 0, dy: 0, kick: -2.4,
        on: () => { if (!there()) return; Nest.blanket.covering = f; Nest.fx.heart(f.x - 2, f.y - 16); },
      },
    ];
  };
  acts.tuckIn = (c) => {
    if (!hasPlace('nest') || !P().nest.tuckBlanket) return c.idle();
    const n = c.nest;
    c.goTo(n.approach, () => c.jumpTo(n.x - 2, n.y, 0.5, n.h, () => {
      c.face = -1;
      seq(c, [{ d: 0.3 }, ...tuckSteps(Nest.fish)], inNest,
        (w) => w.jumpTo(n.approach, w.floor, 0.45, 10, () => w.idle(rnd(2, 4))));
    }, true));
  };
  acts.tuckHere = (c, done) => {
    if (!hasPlace('nest') || !P().nest.tuckBlanket) return done?.(c);
    c.face = -1;
    seq(c, [{ d: 0.5, img: c.drowsyName }, ...tuckSteps(Nest.fish)], inNest, done);
  };

  // 两只一起在窝里挤着坐。
  acts.squeeze = (caller) => {
    if (!hasPlace('nest')) return caller.idle();
    const c = Nest.crow, f = Nest.fish;
    if (other(caller).state !== 'sit') return sit(rnd(3, 5))(caller);
    c.face = -1; f.face = 1;
    seq(f, [
      { d: 0.4 },
      { d: 0.12, kick: 2.1 },
      { d: 0.6, img: 'fish_happy', dx: 2, kick: -1.8 },
      { d: 0.3, img: null, kick: 2.4 },
      { d: 0.9, dx: 1 },
      { d: 0.3, img: 'fish_happy', dx: 3, kick: 2.8, on: () => { const h = P().nest.squeezeHeart; Nest.fx.heart(h.x, h.y); } },
      { d: 0.85 },
      { d: 0.15, dx: 0 },
    ], inNest, sit(2));
    seq(c, [
      { d: 1.0 },
      { d: 0.1, kick: 1.8 },
      { d: 1.0, dx: 2, kick: -2.1 },
      { d: 0.2 },
      { d: 0.1, kick: 1.4 },
      { d: 1.2, img: 'crow_soft', dx: 0, kick: -1.8 },
    ], inNest, sit(2));
  };

  // 鱼缸里两只的互动，分护着和逗他两种。
  acts.maybeBowlDuo = () => {
    if (!hasPlace('bowl')) return;
    const c = Nest.crow, f = Nest.fish;
    const wet = (x) => x.state === 'swim' || x.state === 'flail';
    if (!wet(c) || !wet(f)) return;
    (Math.random() < 0.5 ? protect : tease)(c, f);
  };
  const B = () => Nest.BOWL;
  const water = { water: true };
  const flail = (k) => (t, dt, c) => {
    c.x += (B().x + 4 - c.x) * Math.min(1, dt * 6);
    c.wig = Math.round(Math.sin(c.t * 22 * k));
    c.face = Math.floor(c.t * 2 * k) % 2 ? -1 : 1;
    c.y = B().y + 5 + Math.round(Math.sin(c.t * 9 * k));
    if (Math.random() < 0.3 * k * dt * 32) Nest.fx.splash(c.x, B().y - B().r + 2, Math.round(k));
  };
  const stillWater = (t, dt, c) => {
    c.x += (B().x + 4 - c.x) * Math.min(1, dt * 8);
    c.wig = 0; c.y = B().y + 5;
  };
  const swimTo = (tx) => (t, dt, f) => {
    f.x += (tx - f.x) * Math.min(1, dt * 8);
    f.y = B().y + 6 + Math.round(Math.sin(f.t * 3.1));
  };

  function protect(c, f) {
    const fx = Math.round(f.x);
    seq(f, [
      { d: 0.2, face: 1, tick: swimTo(fx) },
      { d: 0.25, kick: -1.4, tick: swimTo(Math.min(B().x + 2, fx + 2)) },
      { d: 0.25, img: 'fish_happy', kick: -1.4, tick: swimTo(B().x - 4) },
      { d: 1.3, tick: swimTo(B().x - 4), on: () => Nest.fx.heartBubble(B().x - 3, B().y - 17) },
      { d: 0.15, kick: 2.4 },
      { d: 0.45, dx: 2, dy: -2, kick: -4.2 },
      { d: 0.3, dx: 0, dy: 0, kick: 1.8 },
    ], water, (w) => { w.setState('swim'); w.swimFor = rnd(2, 4); });
    seq(c, [
      { d: 0.7, tick: flail(1) },
      { d: 0.1, img: 'crow_soft', face: -1, kick: 2.1, tick: stillWater },
      { d: 1.65, tick: stillWater },
      { d: 0.15, tick: stillWater },
      { d: 0.33, dy: -4, kick: -2.8 },
      { d: 0.12, dy: 0 },
    ], water, (w) => { w.wig = 0; w.dunkOut(); });
  }

  function tease(c, f) {
    const spots = [[-5, 7], [-3, 4], [0, 8], [-4, 6], [-6, 4], [-2, 7]];
    const dart = spots.map(([dx, dy]) => {
      let sx = f.x, sy = f.y;
      return {
        d: 0.42, kick: -1.8,
        on: () => {
          sx = f.x; sy = f.y;
          f.face = (B().x + dx) < c.x ? 1 : -1;
          Nest.fx.add({ x: f.x + f.face * 6, y: f.y - 5, vx: f.face * 14, vy: -3, life: 0.6, color: '#E6F3F6' });
        },
        tick: (t, dt, w) => {
          const k = Math.min(1, t / 0.42);
          w.x = sx + (B().x + dx - sx) * k;
          w.y = sy + (B().y + dy - sy) * k;
        },
      };
    });
    dart[0].img = 'fish_grin';
    seq(f, [...dart, { d: 0.3 }], water, (w) => { w.setState('swim'); w.swimFor = rnd(2, 4); });
    seq(c, [
      { d: 1.2, tick: flail(1) },
      { d: 0.1, img: 'crow_angry', kick: 2.1, on: () => Nest.fx.angry(c.x + 3, c.y - 19) },
      { d: 1.5, tick: flail(2) },
    ], water, (w) => { Nest.spendEnergy?.([c, f], 1); w.wig = 0; w.dunkOut(true); });
  }

  // 进窝后的随机选择。
  acts.inNestChoice = (c) => {
    if (!hasPlace('nest')) return c.idle();
    if (c.night.pulled) { c.night.pulled = false; return Nest.wake.afterPull(c); }
    if (Nest.life.sleepy(c)) return c.settle();
    if (Nest.alert.drowsy(c)) return Nest.wake.nestLoop(c);
    const o = other(c);
    const opts = [['sit', 3]];
    if (c !== Nest.crow || P().nest.tidyBlanket) opts.push(['own', 2]);
    opts.push(['leave', 2]);
    if (o.state === 'sit') opts.push(['squeeze', 3]);
    const what = Nest.pick(opts);
    if (what === 'squeeze') return acts.squeeze(c);
    if (what === 'own') return c === Nest.crow ? acts.tidy(c) : acts.roll(c);
    if (what === 'leave') return c.outOfNest();
    c.sitDown(rnd(3, 6));
  };

  acts.nestPlay = (c) => {
    if (!hasPlace('nest') || Nest.visitors?.nestOccupied?.()) return c.idle();
    const o = other(c);
    const opts = [];
    if (o.state === 'sit') opts.push(['squeeze', 3]);
    if (c === Nest.crow) {
      if (P().nest.tidyBlanket) opts.push(['tidy', 2]);
      opts.push(['shine', 2]);
    } else {
      opts.push(['roll', 3]);
      if (Nest.shine && Nest.shine.state === 'hidden') {
        opts.push(['sneak', 2]);
        if (P().nest.stack && Nest.crow.isFree() && !Nest.life.sleepy(Nest.crow) && Nest.clock > meet.coolUntil) opts.push(['stack', 1.4]);
      }
    }
    opts.push(['sit', 1.2], ['bounce', 1.2]);
    const what = Nest.pick(opts);
    if (what === 'squeeze') return c.intoNest(() => acts.squeeze(c));
    if (what === 'tidy') return c.intoNest(() => acts.tidy(c));
    if (what === 'roll') return c.intoNest(() => acts.roll(c));
    if (what === 'shine') return Nest.shineActs.crowPlay(c);
    if (what === 'sneak') return c.intoNest(() => Nest.shineActs.sneak(c));
    if (what === 'stack') return Nest.actsMore?.stack?.() || c.intoNest(() => Nest.shineActs.sneak(c));
    if (what === 'sit') return c.goSit(rnd(3, 6));
    return c.goBounce(2 + Math.floor(Math.random() * 2));
  };

  // 小动作与点击反应，包含理毛，看窗外，伸懒腰和戳一下。
  acts.preen = (c) => {
    const nib = (t, dt, w) => { w.pose.img = Math.floor(t / 0.18) % 2 ? 'crow_preen2' : 'crow_preen'; };
    const round = [
      { d: 0.35, img: null },
      { d: 0.1, img: 'crow_mid' },
      { d: 0.7, tick: nib },
      { d: 0.1, img: 'crow_mid' },
      { d: 0.15, img: null },
    ];
    seq(c, [
      ...round, ...round.slice(0, 4), { d: 0.1, img: null },
      {
        d: 0.3,
        tick: (t, dt, w) => { w.wig = Math.floor(t * 24) % 2 ? 1 : -1; },
        on: (w) => {
          for (const [ox, sp] of [[-3, 9], [4, 7]]) Nest.fx.add({ x: w.x + ox, y: w.y - 10, vy: sp, life: 1.0, sway: 0.2, color: '#59638C' });
        },
      },
      { d: 0.6, tick: (t, dt, w) => { w.wig = 0; } },
    ], ground, back);
  };

  acts.lookOut = (c) => {
    if (!hasPlace('window')) return c.idle();
    c.goTo(P().window.lookX, () => {
      c.face = -1;
      seq(c, [
        { d: 0.3 },
        { d: 0.35, tick: (t, dt, w) => { w.pose.dy = -Math.round(Math.sin(t / 0.35 * Math.PI) * 4); } },
        { d: 0.55, dy: 0, on: (w) => { w.sq = 0.2; } },
        { d: 0.12, img: c.shutName },
        { d: rnd(1.5, 3), img: null },
      ], ground, back);
    });
  };

  acts.stretch = (c) => {
    const wings = c === Nest.crow ? 'crow_wings_shut' : c.shutName;
    seq(c, [
      { d: 0.8, img: c.shutName, tick: (t, dt, w) => { w.sq = 0.12 + 0.03 * Math.sin(t * 4); w.sqv = 0; } },
      { d: 0.8, img: wings, tick: (t, dt, w) => { w.sq = -0.22 * Math.sin(Math.min(1, t / 0.4) * Math.PI / 2); w.sqv = 0; } },
      {
        d: 0.8, img: null,
        on: (w) => {
          w.sq = 0.25; w.sqv = 0;
          for (let k = -1; k <= 1; k++) Nest.fx.add({ x: w.x + k * 7, y: w.y - 20, vy: -6, life: 0.8, color: '#FFE27A' });
        },
      },
    ], ground, back);
  };

  function pokeCrow(c) {
    seq(c, [
      { d: 0.1, on: (w) => { w.sq = 0.2; w.sqv = 0; } },
      { d: 1.3, img: 'crow_tilt', on: (w) => Nest.fx.heart(w.x - 2, w.y - 19) },
      { d: 0.8, img: null },
    ], ground, back);
  }
  function pokeFish(c) {
    const f0 = c.face;
    seq(c, [
      {
        d: 0.6,
        tick: (t, dt, w) => {
          w.face = Math.floor(t * 10) % 2 ? f0 : -f0;
          w.pose.dy = -Math.round(Math.sin(t / 0.6 * Math.PI) * 6);
        },
      },
      {
        d: 1.4, dy: 0, face: f0,
        on: (w) => {
          w.sq = 0.2; w.sqv = 0;
          [0.1, 0.35, 0.6].forEach((delay, k) => Nest.after(delay, () => {
            const x = w.x + w.face * 9, y = w.y - 6;
            const dots = k === 1 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]];
            for (const [dx, dy] of dots) Nest.fx.add({ x: x + dx, y: y + dy, vx: w.face * 2, vy: -12, life: 1.1, color: '#CFEFFF' });
          }, w));
        },
      },
    ], ground, back);
  }
  function annoyed(c) {
    c.grumpyUntil = Nest.clock + 5;
    c.annoyedAt = Nest.clock;
    Nest.fx.angry(c.x + 5, c.y - c.img.height - 5);
    const away = c.x > 60 ? c.xMin : c.xMax;
    c.goTo(c.x + Math.sign(away - c.x) * Math.min(40, Math.abs(away - c.x)), () => c.idle(rnd(2, 4)));
    Nest.after(0.8, () => { if (c.state === 'walk' || c.state === 'hop') Nest.fx.angry(c.x + 5, c.y - c.img.height - 5); }, c);
  }

  const POKE_OK = ['idle', 'walk', 'hop', 'act'];
  acts.poke = (c) => {
    if (Nest.updateLetter?.isActive?.()) return;
    if (c === Nest.crow && Nest.actsMore?.onCrowPoke?.(c)) return;
    if (c.asleep()) return Nest.wake.disturb(c, 1.5, 'user');
    if (Nest.alert.awake(c)) {
      Nest.alert.bump(c, 8);
      c.sqv += 3;
    }
    if (!POKE_OK.includes(c.state)) return;
    if (c.state === 'act' && !c.act.poke) return;
    if (c.inNest()) return;
    if (c.grumpyUntil && Nest.clock < c.grumpyUntil) {
      c.sq = 0.2; c.sqv = 0;
      return;
    }
    c.pokes = (c.pokes || []).filter((t) => Nest.clock - t < 2.5);
    c.pokes.push(Nest.clock);
    if (c === Nest.fish && c.pokes.length >= 3 && Nest.actsMore?.onFishPoke?.(c)) {
      c.pokes = [];
      return;
    }
    if (c.pokes.length >= 4) { c.pokes = []; return annoyed(c); }
    if (c.state === 'act') {
      c.sq = 0.22; c.sqv = 0;
      if (c.pokes.length === 3) Nest.fx.angry(c.x + 5, c.y - c.img.height - 5);
      return;
    }
    (c === Nest.crow ? pokeCrow : pokeFish)(c);
    c.act.poke = true;
  };

  acts.idleAction = (c) => {
    if (c !== Nest.crow) return false;
    const r = Math.random();
    if (r < 0.1) {
      if (Nest.visitors?.isBlockedX?.(c.x)) {
        const ax = Nest.visitors.avoidX(c);
        if (ax === null || ax === undefined) return false;
        c.goTo(ax, () => (Nest.visitors?.isBlockedX?.(c.x) ? c.idle() : acts.preen(c)));
      } else {
        acts.preen(c);
      }
      return true;
    }
    if (r < 0.16 && hasPlace('window') && Nest.room.curt === 'open') {
      if (Nest.visitors?.isBlockedX?.(P().window.lookX)) return false;
      acts.lookOut(c);
      return true;
    }
    return false;
  };

  acts.protect = protect;
  acts.tease = tease;
  Nest.acts = acts;

  // 自己调灯和窗帘，睡前关灯，半夜下床开灯，白天拽开窗帘。
  const DARK_TOO_LONG = 120;
  const onDesk = {};

  function onTheDesk(c, x, steps, then) {
    const deskY = P().surf.desk.y;
    c.goTo(x + 8, () => c.jumpTo(x, deskY, 0.5, 10, () => {
      c.face = -1;
      seq(c, steps, onDesk, (w) => w.jumpTo(x + 10, w.floor, 0.45, 6, () => then(w)));
    }));
  }

  const chores = {};
  chores.lamp = (c, want, then) => {
    if (!hasPlace('lamp', 'desk') || Nest.room.lamp === want) return then(c);
    const lp = P().lamp;
    const flip = () => Nest.room.setLamp(want, 0.4, c);
    const steps = c === Nest.crow
      ? [
        { d: 0.3 },
        { d: 0.12, kick: 1.8 },
        { d: 0.2, img: 'crow_lean', kick: -1.8 },
        { d: 0.14, dy: 1, kick: 1.4, on: flip },
        { d: 0.3, dy: 0 },
        { d: 0.4, img: null, kick: -1.5 },
      ]
      : [
        { d: 0.3 },
        { d: 0.12, kick: 2 },
        { d: 0.25, img: 'fish_push', dx: -1, kick: -2, on: () => { flip(); Nest.props.bump(lp.bump.x0, lp.bump.x1, 1); } },
        { d: 0.3, dx: 0, img: null },
        { d: 0.3 },
      ];
    onTheDesk(c, lp.stand[c.name], steps, then);
  };

  chores.curtain = (c, want, then) => {
    if (!hasPlace('window', 'desk') || Nest.room.curt === want || c !== Nest.crow) return then(c);
    onTheDesk(c, P().window.curtainX, [
      { d: 0.3 },
      { d: 0.12, kick: 1.4 },
      { d: 0.25, dx: -1, kick: -1.2 },
      { d: 0.35, dx: 0, kick: 2.2, on: () => { Nest.room.setCurtain(want, 0.6); Nest.ambient.flutter(); } },
      { d: 0.2, kick: -1.4 },
      { d: 0.4 },
    ], then);
  };

  chores.beforeBed = (c, then) => {
    const o = other(c);
    const last = o.asleep() || Nest.life.sleepy(o);
    const lampOff = hasPlace('lamp', 'desk') && Nest.room.lamp === 'on' && (c.night.lit || (last && roll(0.8, 'lampAtBed')));
    c.night.lit = false;
    const lamp = (w) => (lampOff ? chores.lamp(w, 'off', then) : then(w));
    if (hasPlace('window', 'desk') && c === Nest.crow && Nest.room.curt === 'open' && !c.night.awake && roll(0.3, 'curtainAtBed')) return chores.curtain(c, 'closed', lamp);
    lamp(c);
  };

  chores.lightUp = (c, then) => {
    if (!hasPlace('lamp', 'desk') || c.night.lit || Nest.room.lamp === 'on' || !roll(0.6, 'lightUp')) return then(c);
    c.night.lit = true;
    chores.lamp(c, 'on', then);
  };

  chores.daytime = (c) => {
    if (!hasPlace('window', 'desk') || c !== Nest.crow || Nest.room.darkFor < DARK_TOO_LONG || !roll(0.5, 'darkDay')) return false;
    chores.curtain(c, 'open', (w) => w.idle());
    return true;
  };

  Nest.chores = chores;

  // 两只走着碰上的互动，以及乌鸦站缸沿看鱼。
  const NEAR = 18, MEET_CHANCE = 0.3, COOL = [35, 70], RIM_CHANCE = 0.4;
  const meet = { coolUntil: 10, wasNear: false, rimFor: null };
  const heart = (x, y) => Nest.fx.heart(x, y);
  const roamPose = { floor: true };

  // 双人走拢集合，一开头就同时锁住两只，谁中途被拎走另一只立刻回发呆。
  function gather(cx, fx, start) {
    const c = Nest.crow, f = Nest.fish;
    const token = {};
    c.pair = f.pair = token;
    const cOk = c.guard(() => true);
    const fOk = f.guard(() => true);
    const gathering = () => !!cOk() && !!fOk() && c.pair === token && f.pair === token;
    let ready = 0;
    const arrive = (who) => () => {
      if (!gathering()) {
        if (c.pair === token) c.idle();
        if (f.pair === token) f.idle();
        return;
      }
      if (++ready < 2) {
        const peer = who === c ? f : c;
        who.face = peer.x >= who.x ? 1 : -1;
        seq(who, [{ d: 12, tick: (t, dt, w) => { if (!gathering()) w.act.dur = 0; } }], roamPose, (w) => {
          if (w.pair === token) w.idle();
        });
        return;
      }
      c.pair = f.pair = null;
      start(cOk, fOk);
    };
    c.goTo(cx, arrive(c));
    f.goTo(fx, arrive(f));
  }

  const scenes = {
    nuzzle(m, s) {
      if (Nest.roomShows?.tryHeartGift?.()) return;
      const c = Nest.crow, f = Nest.fish;
      gather(m - 7 * s, m + 7 * s, (cOk, fOk) => {
        c.face = s; f.face = -s;
        const nz = (t) => Math.round(Math.sin(t * 8) * 1.5);
        seq(c, [{
          d: 2.2, tick: (t, dt, w) => { w.pose.dx = nz(t); if (!fOk()) w.act.dur = 0; },
          on: () => Nest.after(0.3, () => heart(m - 1, c.y - 19), c, f),
        }], roamPose, back);
        seq(f, [{ d: 2.2, tick: (t, dt, w) => { w.pose.dx = -nz(t); w.sq = 0.06 * Math.sin(t * 8); if (!cOk()) w.act.dur = 0; } }], roamPose, back);
      });
    },
    follow() {
      const c = Nest.crow, f = Nest.fish;
      let dir = c.x >= f.x ? 1 : -1;
      if (dir > 0 && c.x > c.xMax - 28) dir = -1;
      if (dir < 0 && c.x < c.xMin + 28) dir = 1;
      const cStart = dir > 0 ? clamp(c.x, f.xMin + 17, c.xMax - 32) : clamp(c.x, c.xMin + 32, f.xMax - 17);
      const fStart = cStart - 17 * dir;
      const tx = dir > 0 ? Math.min(c.xMax, cStart + rnd(32, 52)) : Math.max(c.xMin, cStart - rnd(32, 52));
      gather(cStart, fStart, (cOk) => {
        c.face = f.face = dir;
        let going = true;
        c.goTo(tx, () => { going = false; Nest.spendEnergy?.([c, f], 1); c.idle(); });
        seq(f, [{
          d: 12,
          tick: (t, dt, w) => {
            if (!going || !cOk() || !['walk', 'hop'].includes(c.state)) { w.act.dur = 0; return; }
            w.face = dir;
            const target = clamp(c.x - 17 * dir, w.xMin, w.xMax);
            w.x += (target - w.x) * Math.min(1, dt * 14);
            w.pose.dy = -Math.round(Math.sin((t % 0.4) / 0.4 * Math.PI) * 5);
          },
        }], roamPose, (w) => { w.pose = null; w.idle(); });
      });
    },
    snuggle(m, s) {
      if (Nest.roomShows?.tryHeartGift?.()) return;
      const c = Nest.crow, f = Nest.fish;
      gather(m - 7 * s, m + 7 * s, (cOk, fOk) => {
        c.face = s; f.face = -s;
        const sitDown = (who, dir, peerOk) => (t, dt, x) => {
          if (!peerOk()) { x.act.dur = 0; return; }
          const k = Math.min(1, t / 0.3);
          x.pose.dx = Math.round(dir * k);
          x.sq = 0.1 * k + 0.03 * Math.sin(t * 2.2) * k; x.sqv = 0;
          if (t > 0.5) x.pose.img = who.shutName;
        };
        seq(c, [{ d: 3.5, tick: sitDown(c, s, fOk), on: () => Nest.after(0.7, () => heart(m - 1, c.y - 19), c, f) }], roamPose, back);
        seq(f, [{ d: 3.5, tick: sitDown(f, -s, cOk) }], roamPose, back);
      });
    },
    tease(m, s) {
      const c = Nest.crow, f = Nest.fish;
      gather(m - 9 * s, m + 9 * s, (cOk, fOk) => {
        c.face = s; f.face = -s;
        let aborted = false;
        seq(c, [
          { d: 0.25, img: 'crow_peck', dx: 2 * s, tick: (t, dt, w) => { if (!fOk()) { aborted = true; w.act.dur = 0; } } },
          { d: 1.6, img: null, dx: 0, tick: (t, dt, w) => { if (!fOk()) { aborted = true; w.act.dur = 0; } } },
        ], roamPose, (w) => { if (!aborted && fOk()) Nest.spendEnergy?.([c, f], 1); back(w); });
        seq(f, [
          { d: 0.2, tick: (t, dt, w) => { if (!cOk()) w.act.dur = 0; } },
          {
            d: 0.5,
            tick: (t, dt, w) => {
              if (!cOk()) { w.act.dur = 0; return; }
              const k = t / 0.5;
              w.pose.dx = Math.round(8 * k * s); w.pose.dy = -Math.round(Math.sin(k * Math.PI) * 8);
              w.sq = -0.15 * (1 - k); w.sqv = 0;
            },
          },
          {
            d: 0.6,
            tick: (t, dt, w) => {
              if (!cOk()) { w.act.dur = 0; return; }
              const k = t / 0.6;
              w.pose.dx = Math.round(8 * (1 - k) * s); w.pose.dy = -Math.round(Math.sin(k * Math.PI) * 6);
              w.sq = 0.12 * Math.sin(k * Math.PI * 2); w.sqv = 0;
            },
          },
          { d: 0.8, dx: 0, dy: 0, on: (w) => { w.sq = 0.15; w.sqv = 0; }, tick: (t, dt, w) => { if (!cOk()) w.act.dur = 0; } },
        ], roamPose, back);
      });
    },
    chase() {
      const c = Nest.crow, f = Nest.fish;
      const RX = 24, RY = 4, DUR = 5.71;
      const CX = Math.max(62, Math.max(c.xMin, f.xMin) + RX), CY = 81;
      const a0 = (c.x + f.x) / 2 < CX ? Math.PI : 0;
      gather(CX + RX * Math.cos(a0 - 0.75), CX + RX * Math.cos(a0), (cOk, fOk) => {
        const roam = { floor: true, roam: true };
        let aborted = false;
        const run = (lag, period, h, peerOk) => (t, dt, x) => {
          if (!peerOk()) { aborted = true; x.act.dur = 0; return; }
          const a = a0 + t * 2.2 - lag;
          const blend = clamp(Math.min(t / 0.25, (DUR - t) / 0.3), 0, 1);
          const orbitY = CY + Math.sin(a) * RY;
          x.x = CX + Math.cos(a) * RX;
          x.y = x.floor + (orbitY - x.floor) * blend;
          x.face = -Math.sin(a) > 0 ? 1 : -1;
          x.pose.dy = -Math.round(Math.sin((t % period) / period * Math.PI) * h);
        };
        const finish = (x) => { x.y = x.floor; x.pose = null; x.idle(); };
        seq(f, [{ d: DUR, tick: run(0, 0.3, 5, cOk) }], roam, finish);
        seq(c, [{ d: DUR, tick: run(0.75, 0.31, 4, fOk) }], roam, (x) => {
          if (!aborted && fOk()) Nest.spendEnergy?.([c, f], 1);
          finish(x);
        });
      });
    },
    greet(m, s) {
      const c = Nest.crow, f = Nest.fish;
      gather(m - 9 * s, m + 9 * s, (cOk, fOk) => {
        c.face = s; f.face = -s;
        let aborted = false;
        const jump = (peerOk) => (t, dt, x) => {
          if (!peerOk()) { aborted = true; x.act.dur = 0; return; }
          let h = 0;
          for (const t0 of [0.3, 1.4]) {
            if (t > t0 && t < t0 + 0.5) {
              const k = (t - t0) / 0.5;
              h = Math.sin(k * Math.PI) * 9; x.sq = -0.15 * Math.sin(k * Math.PI); x.sqv = 0;
            }
          }
          for (const t0 of [0.8, 1.9]) if (t >= t0 && t < t0 + dt) { x.sq = 0.3; x.sqv = 0; }
          x.pose.dy = -Math.round(h);
        };
        seq(c, [{ d: 2.8, tick: jump(fOk) }], roamPose, (w) => { if (!aborted && fOk()) Nest.spendEnergy?.([c, f], 1); back(w); });
        seq(f, [{ d: 2.8, tick: jump(cOk) }], roamPose, back);
      });
    },
  };

  function rim() {
    if (!hasPlace('bowl')) return;
    const c = Nest.crow, f = Nest.fish;
    c.onRim(() => {
      seq(c, [{
        d: 60,
        tick: (t, dt, w) => {
          w.face = f.x > w.x ? 1 : -1;
          const peek = Math.floor(t / 1.2) % 3 === 1 && (t % 1.2) < 0.6;
          w.pose.dy = peek ? 1 : 0;
          w.sq = peek ? 0.1 : 0; w.sqv = 0;
          if (f.state !== 'swim') w.act.dur = 0;
        },
      }], {}, (w) => w.offRim());
    });
  }

  // 地面与缸沿帽子互动的筛选入口。
  meet.hatGroundPool = () => [];
  meet.hatRimHook = null;
  meet.setCool = (sec) => { meet.coolUntil = Math.max(meet.coolUntil, Nest.clock + (sec ?? rnd(...COOL))); };

  meet.update = () => {
    if (Nest.visitors?.isPrepping?.() || Nest.roomShows?.isBusy?.() || Nest.roomShows?.hasPlacedSnack?.() || Nest.updateLetter?.isActive?.()) return;
    const c = Nest.crow, f = Nest.fish;
    if (Nest.life.sleepy(c) || Nest.life.sleepy(f) || Nest.alert.drowsy(c) || Nest.alert.drowsy(f)) return;
    if (hasPlace('bowl') && f.state === 'swim' && meet.rimFor !== f.swimId) {
      meet.rimFor = f.swimId;
      if (c.isFree() && Nest.clock > meet.coolUntil && Math.random() < RIM_CHANCE) {
        meet.coolUntil = Nest.clock + rnd(...COOL);
        if (meet.hatRimHook && meet.hatRimHook(c, f)) return;
        return rim();
      }
    }
    const grounded = (w) => w.state !== 'hop' || w.hopLift() === 0;
    const near = c.isFree() && f.isFree() && grounded(c) && grounded(f) && Math.abs(c.x - f.x) < NEAR;
    if (near && !meet.wasNear && Nest.clock > meet.coolUntil && Math.random() < MEET_CHANCE) {
      meet.coolUntil = Nest.clock + rnd(...COOL);
      const s = c.x < f.x ? 1 : -1;
      const minM = Math.max(30, Math.max(c.xMin, f.xMin) + 10);
      let m = clamp((c.x + f.x) / 2, minM, 95);
      if (Nest.visitors?.isBlockedRange?.(m - 10, m + 10)) {
        const vz = Nest.visitors.stayZone();
        const cand = vz ? vz[0] - 12 : m;
        if (cand < minM || Nest.visitors.isBlockedRange(cand - 10, cand + 10)) return;
        m = cand;
      }
      const pool = [
        ...Object.keys(scenes).map((name) => [() => scenes[name](m, s), 1]),
        ...(Nest.actsMore ? Nest.actsMore.groundPool(m, s) : []),
        ...meet.hatGroundPool(m, s),
      ];
      const fn = Nest.pick(pool);
      fn();
    }
    meet.wasNear = near;
  };

  meet.scenes = scenes;
  meet.gather = gather;
  meet.rim = rim;
  Nest.meet = meet;
})();
