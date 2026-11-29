// 小鱼和小物件：拱着玩、撞柜子吃鱼食、被砸哭
// Nest.force 键：toNest、bonk、comfort
(() => {
  const { rnd, chance } = Nest;
  const seq = (...a) => Nest.acts.seq(...a);
  const { SURF, FLAKE, NEST_SPOT, items, byId, cx, lidOf, setOpen, push, save } = Nest.propsKit;

  // 拿脑门拱地上的东西
  // 布盖子：一半时候一路拱回窝里，搭在窝里当小毯子
  function fishPlay(f, p) {
    const toNest = p.id === 'berry_lid' && Nest.forced('toNest', () => chance(0.5));
    const toward = toNest ? 100 : chance(0.3) ? (chance(0.5) ? 92 : 30) : cx(p) + (chance(0.5) ? 20 : -20);
    const dir = Math.sign(toward - cx(p)) || 1;
    const n = 2 + Math.floor(Math.random() * 2);
    const round = (k) => {
      if (p.on !== 'floor') return f.idle();
      if (toNest && cx(p) >= 84) {                                      // 拱到窝边：叼进窝里铺好，冒个爱心
        p.on = 'nest'; save();
        return f.intoNest(() => seq(f, [{ d: 0.3 }, { d: 0.9, img: 'fish_happy', kick: 1.4, on: () => Nest.fx.heart(NEST_SPOT.x, NEST_SPOT.y - 10) }],
          { nest: true }, (f) => f.outOfNest()));
      }
      if (k >= (toNest ? 8 : n)) return seq(f, [{ d: 0.8, img: 'fish_happy' }], { floor: true }, (f) => f.idle());
      f.goTo(Math.max(f.xMin, Math.min(f.xMax, cx(p) - dir * 9)), () => {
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

  // ---------- 小鱼自己吃鱼食 ----------
  // 撞柜门把鱼食罐撞下来，再顶开盖子吃
  function fishEat(f, tries = 0) {
    f.busy = 'props';
    const jar = byId('fishfood'), s = SURF.stand;
    if (jar.on === 'stand') {
      const DX = -6, DY = -15;                                           // 从站的地方蹦到柜门上：往左 6 格、往上 15 格
      const arc = (from, to, lift) => (t, dt, f) => {
        const k = Math.min(1, t / 0.25);
        f.pose.dx = Math.round(from[0] + (to[0] - from[0]) * k);
        f.pose.dy = Math.round(from[1] + (to[1] - from[1]) * k - Math.sin(k * Math.PI) * lift);
      };
      // 罐子掉下来：三成砸到她头上
      // 横着要够快，保证掉出柜子边
      const tumble = () => {
        if (jar.on !== 'stand') return;
        const hit = Nest.forced('bonk', () => chance(0.3));
        const clear = (s.x1 + 2 - cx(jar)) / 0.2;
        Object.assign(jar, { on: 'fall', vx: Math.max(clear, ((hit ? f.x : f.x - 10) - cx(jar)) / 0.6), vy: -30 });
        if (hit) jar.bonk = { who: f, hit: f.guard(() => bonked(f)) };   // 中间被你拎走了就砸不到她（props.js）
        else jar.onLand = f.guard(() => startled(f));
      };
      // 等罐子落地
      const waitJar = (f) => { if (jar.on === 'fall') seq(f, [{ d: 0.1 }], { floor: true }, waitJar); };
      const bump = () => {
        for (const x of [s.x1 - 6, s.x1 - 1]) Nest.fx.add({ x, y: s.y - 1, vy: -rnd(3, 6), life: 0.35, color: '#C9A37A' });   // 柜顶震下的灰
        if (jar.on !== 'stand') return;
        jar.hop = 0.15;
        Nest.after(0.3, () => { jar.hop = 0.15; });                     // 晃两下
        if (tries >= 1 || chance(0.5)) Nest.after(0.6, tumble);
      };
      return f.goTo(s.x1 + 14, () => {
        f.face = -1;
        seq(f, [
          { d: 0.25 },
          { d: 0.12, kick: 1.8 },
          { d: 0.25, tick: arc([0, 0], [DX, DY], 4) },                    // 蹦上去
          { d: 0.15, img: 'fish_push', kick: 2.6, on: bump },             // 一头撞在柜门上，贴着压扁
          { d: 0.25, img: null, tick: arc([DX, DY], [0, 0], 3) },          // 弹回地上
          { d: 0.15, dx: 0, dy: 0, kick: 2 },
          { d: 0.9 },
        ], { floor: true }, (f) => {
          if (jar.on === 'floor') return fishEat(f);
          if (jar.on === 'stand' && tries < 2) return fishEat(f, tries + 1);   // 没掉，再撞一回
          waitJar(f);
        });
      });
    }
    if (jar.on !== 'floor') return f.idle();
    const side = cx(jar) + 9 <= f.xMax ? 1 : -1;                      // 站在罐子哪边
    f.goTo(cx(jar) + side * 9, () => {
      f.face = -side;
      const lid = lidOf(jar);
      const peck = { d: 0.28, dy: 1, kick: 1.2, on: () => {
        if (!jar.open || jar.on !== 'floor') return;
        Nest.fx.add({ x: cx(jar) + rnd(-1, 1), y: jar.y - jar.h - 1, vy: -rnd(3, 5), vx: rnd(-5, 5), g: 40, life: 0.4, color: FLAKE[0] });
      } };
      const up = { d: 0.3, dy: 0 };
      seq(f, [
        { d: 0.3 },
        ...(jar.open ? [] : [
          { d: 0.12, kick: 1.8 },
          { d: 0.3, img: 'fish_push', dx: -side, kick: -2, on: () => {      // 脑门一顶，盖子弹出去
            if (jar.open || lid.on !== 'jar' || jar.on !== 'floor') return;
            setOpen(jar, true);
            Object.assign(lid, { on: 'fall', x: jar.x, y: jar.y - jar.h, vx: -side * rnd(30, 45), vy: -60 });
            save();
          } },
          { d: 0.4, img: null, dx: 0 },
        ]),
        peck, up, peck, up, peck, up, peck,
        { d: 0.9, img: 'fish_happy', dy: 0, kick: -1.4, on: (f) => Nest.fx.heart(f.x - 2, f.y - 14) },
      ], { floor: true }, (f) => f.idle());
    });
  }

  // 罐子掉在身边：吓一跳往后蹦一下冒 !，然后没事人一样去开罐子
  function startled(f) {
    seq(f, [
      { d: 0.12, img: 'fish_stunned', dy: -2, dx: 2, kick: -2.4, on: () => Nest.fx.exclaim(f.x - 2, f.y - 16) },
      { d: 0.3, dy: 0, kick: 2 },
      { d: 0.6, img: null, dx: 0 },
    ], { floor: true }, (f) => fishEat(f));
  }
  // 被砸到：砸扁、冒星星、哭，乌鸦多半来哄
  function bonked(f) {
    f.crying = true;
    const stars = () => {
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1;
        Nest.fx.add({ x: f.x + Math.cos(a) * 5, y: f.y - 14 + Math.sin(a) * 2, vx: -Math.sin(a) * 8, vy: Math.cos(a) * 3 - 2, life: 0.9, color: '#FFE27A' });
      }
    };
    const sob = (t, dt, f) => {
      const beat = t % 0.45 < 0.12;
      f.sq = beat ? 0.12 : 0.02; f.sqv = 0;
      if (Math.random() < 3 * dt) {
        const side = Math.random() < 0.5 ? -1 : 1;
        Nest.fx.add({ x: f.x - 3 + side * 3, y: f.y - 8, vx: side * rnd(6, 12), vy: -rnd(6, 10), g: 60, life: 0.6, color: '#A8DDF0' });
      }
    };
    seq(f, [
      { d: 0.12, img: f.shutName, kick: 3.2, on: stars },              // 咚
      { d: 0.7, img: 'fish_stunned', on: stars },                      // 愣
      { d: 3.5, img: chance(0.5) ? 'fish_cry' : 'fish_cry_back', tick: sob },   // 哭：< 或 > 眼淌着泪，随机
      { d: 0.3, img: null, tick: (t, dt, f) => { f.sq = 0; }, kick: -1.6 },   // 吸吸鼻子
    ], { floor: true }, (f) => { f.crying = false; fishEat(f); });
    const c = Nest.crow;
    if (c.isFree() && !Nest.life.sleepy(c) && Nest.forced('comfort', () => chance(0.7))) Nest.after(0.8, () => Nest.propsKit.comfort(c, f), c, f);
  }
  // ---------- 发呆时管不管这些东西，安排了返回 true ----------
  Nest.props.fishDecide = (f) => {
    const food = byId('fishfood');
    if ((food.on === 'stand' || food.on === 'floor') && chance(0.06)) { fishEat(f); return true; }   // 饿了，自己去吃
    const toys = items.filter((p) => p.on === 'floor' && !p.slide);                                  // 地上的东西拱着玩
    if (toys.length && chance(0.25)) { fishPlay(f, toys[Math.floor(Math.random() * toys.length)]); return true; }
    return false;
  };

  Object.assign(Nest.props.demo, {                                      // 出预览视频用
    fishEat: () => fishEat(Nest.fish),
    play: (id) => fishPlay(Nest.fish, byId(id)),
  });
  Nest.propsKit.fishEat = fishEat;                                      // 乌鸦哄好她以后叫她去吃（props_crow.js）
})();
