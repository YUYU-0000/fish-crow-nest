// 小鱼和小物件的互动，包含拱地上东西玩，撞柜子吃鱼食，以及被砸哭。
// 预览可指定 toNest，bonk 和 comfort。
(() => {
  const { rnd, chance, clamp } = Nest;
  const P = () => Nest.place;
  const hasPlace = (...k) => Nest.hasPlace(...k);
  const seq = (...a) => Nest.acts.seq(...a);
  const { FLAKE, items, byId, cx, lidOf, setOpen, push, save } = Nest.propsKit;

  // 拱地上的东西，布盖子有时一路拱进窝里当小毯子。
  function fishPlay(f, p) {
    f.claim(p);
    const np = P().nest;
    const toNest = hasPlace('nest') && p.id === 'berry_lid' && Nest.forced('toNest', () => chance(0.5));
    const leftAim = clamp(30, f.xMin, f.xMax);
    const toward = toNest ? np.lidTargetX : chance(0.3) ? (chance(0.5) ? 92 : leftAim) : cx(p) + (chance(0.5) ? 20 : -20);
    const dir = Math.sign(toward - cx(p)) || 1;
    const n = 2 + Math.floor(Math.random() * 2);
    const round = (k) => {
      if (p.on !== 'floor') return f.idle();
      const arrivedNest = np && (np.lidTargetX >= np.lidEnterX ? cx(p) >= np.lidEnterX : cx(p) <= np.lidEnterX);
      if (toNest && arrivedNest) {
        p.on = 'nest'; save();
        const ns = np.propSpot;
        return f.intoNest(() => seq(f, [
          { d: 0.3 },
          { d: 0.9, img: 'fish_happy', kick: 1.4, on: () => Nest.fx.heart(ns.x, ns.y - 10) },
        ], { nest: true }, (w) => w.outOfNest()));
      }
      if (k >= (toNest ? 8 : n)) return seq(f, [{ d: 0.8, img: 'fish_happy' }], { floor: true }, (w) => w.idle());
      f.goTo(clamp(cx(p) - dir * 9, f.xMin, f.xMax), () => {
        f.face = dir;
        seq(f, [
          { d: 0.25 },
          { d: 0.12, kick: 1.6 },
          { d: 0.3, img: 'fish_push', dx: dir, kick: -1.8, on: () => { if (p.on === 'floor') push(p, dir * (toNest ? rnd(7, 10) : rnd(4, 8))); } },
          { d: 0.5, img: null, dx: 0 },
        ], { floor: true }, () => round(k + 1));
      });
    };
    round(0);
  }

  // 撞柜门把鱼食罐撞下来，顶开盖子啄着吃。
  function fishEat(f, tries = 0) {
    const jar = byId('fishfood'), lid = lidOf(jar), s = P().surf.stand;
    f.claim(jar, lid);
    if (jar.on === 'stand') {
      if (!s) return f.idle();
      const DX = -6, DY = -15;
      const arc = (from, to, lift) => (t, dt, w) => {
        const k = Math.min(1, t / 0.25);
        w.pose.dx = Math.round(from[0] + (to[0] - from[0]) * k);
        w.pose.dy = Math.round(from[1] + (to[1] - from[1]) * k - Math.sin(k * Math.PI) * lift);
      };
      const tumble = () => {
        if (jar.on !== 'stand' || f.state === 'held') return;
        const hit = Nest.forced('bonk', () => chance(0.3));
        const clear = (s.x1 + 2 - cx(jar)) / 0.2;
        Object.assign(jar, { on: 'fall', vx: Math.max(clear, ((hit ? f.x : f.x - 10) - cx(jar)) / 0.6), vy: -30 });
        if (hit) jar.bonk = { who: f, hit: f.guard(() => bonked(f)) };
        else jar.onLand = f.guard(() => startled(f));
      };
      const waitJar = (w) => { if (jar.on === 'fall') seq(w, [{ d: 0.1 }], { floor: true }, waitJar); };
      const bump = () => {
        for (const x of [s.x1 - 6, s.x1 - 1]) Nest.fx.add({ x, y: s.y - 1, vy: -rnd(3, 6), life: 0.35, color: '#C9A37A' });
        if (jar.on !== 'stand') return;
        jar.hop = 0.15;
        Nest.after(0.3, () => { if (jar.on === 'stand') jar.hop = 0.15; }, f);
        if (tries >= 1 || chance(0.5)) Nest.after(0.6, tumble, f);
      };
      return f.goTo(s.x1 + 14, () => {
        f.face = -1;
        seq(f, [
          { d: 0.25 },
          { d: 0.12, kick: 1.8 },
          { d: 0.25, tick: arc([0, 0], [DX, DY], 4) },
          { d: 0.15, img: 'fish_push', kick: 2.6, on: bump },
          { d: 0.25, img: null, tick: arc([DX, DY], [0, 0], 3) },
          { d: 0.15, dx: 0, dy: 0, kick: 2 },
          { d: 0.9 },
        ], { floor: true }, (w) => {
          if (jar.on === 'floor') return fishEat(w);
          if (jar.on === 'stand' && tries < 2) return fishEat(w, tries + 1);
          waitJar(w);
        });
      });
    }
    if (jar.on !== 'floor') return f.idle();
    const side = cx(jar) + 9 <= f.xMax ? 1 : -1;
    f.goTo(cx(jar) + side * 9, () => {
      if (jar.on !== 'floor') return f.idle();
      f.face = -side;
      const peck = {
        d: 0.28, dy: 1, kick: 1.2,
        on: () => {
          if (!jar.open || jar.on !== 'floor') return;
          Nest.fx.add({ x: cx(jar) + rnd(-1, 1), y: jar.y - jar.h - 1, vy: -rnd(3, 5), vx: rnd(-5, 5), g: 40, life: 0.4, color: FLAKE[0] });
        },
      };
      const up = { d: 0.3, dy: 0 };
      seq(f, [
        { d: 0.3 },
        ...(jar.open ? [] : [
          { d: 0.12, kick: 1.8 },
          {
            d: 0.3, img: 'fish_push', dx: -side, kick: -2,
            on: () => {
              if (jar.open || lid.on !== 'jar' || jar.on !== 'floor') return;
              setOpen(jar, true);
              Object.assign(lid, { on: 'fall', x: jar.x, y: jar.y - jar.h, vx: -side * rnd(30, 45), vy: -60 });
              save();
            },
          },
          { d: 0.4, img: null, dx: 0 },
        ]),
        peck, up, peck, up, peck, up, peck,
        { d: 0.9, img: 'fish_happy', dy: 0, kick: -1.4, on: (w) => { w.ateAt = Nest.clock; Nest.feed?.eat?.(w, 22); Nest.fx.heart(w.x - 2, w.y - 14); } },
      ], { floor: true }, (w) => w.idle());
    });
  }

  function startled(f) {
    seq(f, [
      { d: 0.12, img: 'fish_stunned', dy: -2, dx: 2, kick: -2.4, on: () => Nest.fx.exclaim(f.x - 2, f.y - 16) },
      { d: 0.3, dy: 0, kick: 2 },
      { d: 0.6, img: null, dx: 0 },
    ], { floor: true }, (w) => fishEat(w));
  }

  function bonked(f) {
    f.crying = true;
    const stars = () => {
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1;
        Nest.fx.add({ x: f.x + Math.cos(a) * 5, y: f.y - 14 + Math.sin(a) * 2, vx: -Math.sin(a) * 8, vy: Math.cos(a) * 3 - 2, life: 0.9, color: '#FFE27A' });
      }
    };
    const sob = (t, dt, w) => {
      const beat = t % 0.45 < 0.12;
      w.sq = beat ? 0.12 : 0.02; w.sqv = 0;
      if (Math.random() < 3 * dt) {
        const side = Math.random() < 0.5 ? -1 : 1;
        Nest.fx.add({ x: w.x - 3 + side * 3, y: w.y - 8, vx: side * rnd(6, 12), vy: -rnd(6, 10), g: 60, life: 0.6, color: '#A8DDF0' });
      }
    };
    seq(f, [
      { d: 0.12, img: f.shutName, kick: 3.2, on: stars },
      { d: 0.7, img: 'fish_stunned', on: stars },
      { d: 3.5, img: chance(0.5) ? 'fish_cry' : 'fish_cry_back', tick: sob },
      { d: 0.3, img: null, tick: (t, dt, w) => { w.sq = 0; }, kick: -1.6 },
    ], { floor: true }, (w) => { w.crying = false; fishEat(w); });
    const c = Nest.crow;
    if (c.isFree() && !Nest.life.sleepy(c) && Nest.forced('comfort', () => chance(0.7))) {
      Nest.after(0.8, () => Nest.propsKit.comfort(c, f), c, f);
    }
  }

  Nest.props.fishDecide = (f) => {
    const food = byId('fishfood');
    const eatP = Nest.feed?.isFull?.(f) ? 0 : Nest.feed?.isStarving?.(f) ? 0.35 : Nest.feed?.isHungry?.(f) ? 0.18 : 0.06;
    const canReachFood = food.on === 'floor' || (food.on === 'stand' && hasPlace('stand'));
    if (eatP > 0 && canReachFood && chance(eatP)) { fishEat(f); return true; }
    const toys = items.filter((p) => p.on === 'floor' && !p.slide);
    if (toys.length && chance(0.25)) { fishPlay(f, toys[Math.floor(Math.random() * toys.length)]); return true; }
    return false;
  };

  Object.assign(Nest.props.demo, {
    fishEat: () => fishEat(Nest.fish),
    play: (id) => fishPlay(Nest.fish, byId(id)),
  });
  Nest.propsKit.fishEat = fishEat;
})();
