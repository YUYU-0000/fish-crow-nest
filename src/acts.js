// 编排好的小段动作：窝里五样（整理窝、打滚、藏亮晶晶、盖被子、一起挤）和鱼缸里两只的戏（护着、逗他）
// 写法照 cyber-nest：不转身子、不慢慢滑；姿势卡着拍子一下换到位，
// 每次换姿势先轻轻压一下蓄力、到位再弹一下（kick 给压扁弹簧一脚：正数压扁，负数拉长；2 左右就够明显）
(() => {
  const { rnd, other } = Nest;

  // 一串姿势：每步 { d 秒数, img, dx, dy, q, face, kick, on(c), tick(t, dt, c) }
  // 没写的字段沿用上一步；on 在这步开始时做一次，tick 在这步里每帧做
  function seq(c, steps, pose, done) {
    const starts = [];
    let total = 0;
    for (const s of steps) { starts.push(total); total += s.d; }
    let i = -1;
    c.play({
      dur: total, pose,
      step(t, dt, c) {
        while (i + 1 < steps.length && t >= starts[i + 1]) {
          const s = steps[++i];
          for (const k of ['img', 'dx', 'dy', 'q']) if (k in s) c.pose[k] = s[k];
          if (s.face) c.face = s.face;
          if (s.kick) c.sqv += s.kick;
          s.on?.(c);
        }
        steps[i]?.tick?.(t - starts[i], dt, c);
      },
      done,
    });
  }
  const sit = (sec) => (c) => { c.setState('sit'); c.sitFor = sec; };

  // ---------- 窝里的垫子和亮片：画在窝里那两只前面、窝沿后面 ----------
  Nest.blanket = null;      // 被拽动的垫子 { x0, x1, top, covering }；平时的画在房间图里
  Nest.shine = null;        // 亮片 { x, y, state: 'floor' | 'carried' | 'hidden' | 'shown' }
  const setBlanket = (x0, x1, top) => () => { Nest.blanket = { x0, x1, top }; };
  Nest.drawNestProps = (ctx) => {
    const b = Nest.blanket;
    if (!b) return;
    ctx.fillStyle = '#E8B4B0'; ctx.fillRect(b.x0, b.top, b.x1 - b.x0, 57 - b.top);
    ctx.fillStyle = '#C98C88'; ctx.fillRect(b.x0, 57, b.x1 - b.x0, 1);
    ctx.fillStyle = '#F3CFCB'; ctx.fillRect(b.x0, b.top, b.x1 - b.x0, 1);
  };
  Nest.drawShine = (ctx) => {
    const s = Nest.shine;
    if (!s) return;
    if (s.state === 'hidden') {                         // 藏好了：窝边偶尔闪一下
      if (Math.floor(Nest.clock * 2) % 7 === 0) { ctx.fillStyle = '#FFE27A'; ctx.fillRect(98, 54, 1, 1); }
      return;
    }
    const x = Math.round(s.x), y = Math.round(s.y);
    ctx.fillStyle = '#FFE27A'; ctx.fillRect(x, y, 2, 2);
    if (Math.floor(Nest.clock * 4) % 2) {
      ctx.fillStyle = '#FFF6C8';
      for (const [dx, dy] of [[-1, -1], [2, -1], [-1, 2], [2, 2]]) ctx.fillRect(x + dx, y + dy, 1, 1);
    }
  };
  // 亮片跟着嘴尖
  const toBeak = (c) => { Object.assign(Nest.shine, { x: c.x + c.pose.dx + c.face * 9 - (c.face < 0 ? 1 : 0), y: c.y + c.pose.dy - 11 }); };
  const carry = (t, dt, c) => toBeak(c);

  const inNest = { nest: true };
  const acts = {};

  // ---------- 整理窝（乌鸦在窝里） ----------
  // 蓄力，探身啄两下，叼住垫子三下拽平，弹回来抖一下
  acts.tidy = (c) => {
    const f = c.face = c.nest.face;
    seq(c, [
      { d: 0.4 },
      { d: 0.12, kick: 1.8 },
      { d: 0.18, img: 'crow_lean', kick: -2.1 },
      { d: 0.14, img: 'crow_lean_open', dy: 1, kick: 1.4 },          // 啄
      { d: 0.14, img: 'crow_lean', dy: 0 },
      { d: 0.14, img: 'crow_lean_open', dy: 1, kick: 1.4, on: setBlanket(91, 103, 55) },   // 啄歪了
      { d: 0.25, img: 'crow_lean', dy: 0 },
      { d: 0.22, img: 'crow_lean_open', dx: -f, dy: 1, kick: -1, on: setBlanket(92, 104, 55) },   // 叼住往回拽
      { d: 0.22, dx: 0, kick: 1 },
      { d: 0.22, dx: -f, kick: -1, on: setBlanket(93, 105, 54) },
      { d: 0.22, dx: 0, kick: 1 },
      { d: 0.22, dx: -f, kick: -1, on: setBlanket(94, 106, 54) },
      { d: 0.12, img: 'crow', dx: 0, dy: 0, kick: 1.8, on: () => { Nest.blanket = null; } },
      { d: 0.6, img: 'crow_happy', kick: -2.4,
        on: () => { for (const x of [94, 100, 105]) Nest.fx.add({ x, y: 51, vy: -5, life: 0.5, color: '#FFF6C8' }); } },
    ], inNest, sit(1.5));
  };

  // ---------- 打滚（小鱼在窝里） ----------
  // 蓄力，蹦起来侧过去，翻成肚皮朝上停一下（脸红），再蹦一下翻回来，落地压扁
  acts.roll = (c) => {
    c.face = c.nest.face;
    seq(c, [
      { d: 0.3 },
      { d: 0.14, kick: 2.4 },
      { d: 0.12, q: 1, dy: -3, kick: -2.4 },
      { d: 0.1, q: 0, img: 'fish_belly', dy: -1 },
      { d: 0.8, dy: 0, kick: 3.1 },                                  // 肚皮朝上，眯眼脸红
      { d: 0.14, kick: 2.1 },
      { d: 0.12, img: null, q: 3, dy: -3, kick: -2.4 },
      { d: 0.1, q: 0, dy: -1 },
      { d: 0.6, img: 'fish_happy', dy: 0, kick: 3.5 },
    ], { ...inNest }, sit(1.2));
  };

  // ---------- 藏亮晶晶（乌鸦） ----------
  // 第一次：地上捡个亮片，叼回窝里塞进去；之后再来：翻出来举着看看，再塞回去
  acts.hideShine = (c) => {
    const n = c.nest, sx = Math.round(rnd(30, 80));
    Nest.shine = { x: sx, y: 76, state: 'floor' };
    const side = sx > c.x ? -1 : 1;
    c.goTo(sx + 9 * side, () => {
      const f = c.face = -side;
      seq(c, [
        { d: 0.12, kick: 1.8 },
        { d: 0.2, img: 'crow_lean_open', dy: 1, kick: -1.4 },
        { d: 0.15, img: 'crow_lean', kick: 1.4, on: () => { Nest.shine.state = 'carried'; }, tick: carry },
        { d: 0.3, img: 'crow_peck', dy: 0, kick: -2.8, tick: carry },   // 叼起来一挺身
        { d: 0.3, tick: carry },
      ], { floor: true }, (c) => {
        c.goTo(n.approach, () => c.jumpTo(n.x, n.y, 0.5, n.h, () => tuck(c), true));
      });
    });
  };
  // 叼着飞跑的时候亮片也得跟着
  acts.followShine = (c) => {
    if (c === Nest.crow && Nest.shine && Nest.shine.state === 'carried' && c.state !== 'act') {
      Object.assign(Nest.shine, { x: c.x + c.face * 9 - (c.face < 0 ? 1 : 0), y: c.y - 11 });
    }
  };
  function tuck(c) {
    const f = c.face = c.nest.face;
    seq(c, [
      { d: 0.12, img: 'crow_peck', kick: 1.8, tick: carry },
      { d: 0.25, img: 'crow_lean', dy: 1, kick: -1.4, tick: carry },
      { d: 0.15, img: 'crow_lean_open', kick: 1.8, on: () => { Nest.shine.state = 'hidden'; } },   // 塞进去
      { d: 0.35, img: 'crow', dy: 0, kick: -2.4 },
      { d: 0.6, img: 'crow_happy' },
    ], inNest, sit(2));
  }
  acts.peekShine = (c) => {
    const f = c.face = c.nest.face;
    const look = (t, dt, c) => { c.face = Math.floor(t / 0.35) % 2 ? -f : f; toBeak(c); };
    seq(c, [
      { d: 0.12, kick: 1.8 },
      { d: 0.25, img: 'crow_lean_open', dy: 1, kick: -1.4 },
      { d: 0.15, img: 'crow_lean', kick: 1.4, on: () => { Nest.shine.state = 'shown'; }, tick: carry },
      { d: 0.5, img: 'crow_peck_sparkle', dy: -1, kick: -3.5, tick: carry },   // 举起来，眼睛亮了
      { d: 1.4, tick: look },                                       // 左看看右看看
      { d: 0.12, face: f, kick: 1.8, tick: carry },
      { d: 0.25, img: 'crow_lean', dy: 1, kick: -1.4, tick: carry },
      { d: 0.15, img: 'crow_lean_open', kick: 1.8, on: () => { Nest.shine.state = 'hidden'; } },
      { d: 0.35, img: 'crow_happy', dy: 0, kick: -2.4 },
    ], inNest, sit(1.5));
  };

  // ---------- 盖被子（晚上小鱼先睡了，乌鸦去给她盖） ----------
  // 探身叼住垫子，一截一截往她身上拽，盖好了挺身，冒个小爱心，跳下去
  acts.tuckIn = (c) => {
    const f = Nest.fish, n = c.nest;
    c.goTo(n.approach, () => c.jumpTo(n.x - 2, n.y, 0.5, n.h, () => {
      c.face = -1;
      seq(c, [
        { d: 0.3 },
        { d: 0.12, kick: 1.8 },
        { d: 0.25, img: 'crow_lean_open', dy: 1, kick: -1.8 },
        { d: 0.28, img: 'crow_lean', kick: 1, on: setBlanket(92, 105, 53) },
        { d: 0.28, img: 'crow_lean_open', dx: -2, kick: -1, on: setBlanket(90, 103, 53) },
        { d: 0.28, img: 'crow_lean', kick: 1, on: setBlanket(88, 101, 52) },
        { d: 0.12, kick: 1.8 },
        { d: 0.9, img: 'crow_soft', dx: 0, dy: 0, kick: -2.4,
          on: () => { Nest.blanket.covering = f; Nest.fx.heart(f.x - 2, f.y - 16); } },
      ], inNest, (c) => c.jumpTo(n.approach, c.floor, 0.45, 10, () => c.idle(rnd(2, 4))));
    }, true));
  };

  // ---------- 一起挤（两只都在窝里坐着） ----------
  // 她往他那边一靠；他挪开两格；她鼓一下；他停一拍又挪回来，贴住，冒爱心
  acts.squeeze = (caller) => {
    const c = Nest.crow, f = Nest.fish;
    if (other(caller).state !== 'sit') return sit(rnd(3, 5))(caller);
    c.face = -1; f.face = 1;
    seq(f, [
      { d: 0.4 },
      { d: 0.12, kick: 2.1 },
      { d: 0.6, img: 'fish_happy', dx: 2, kick: -1.8 },          // 靠过去
      { d: 0.3, img: null, kick: 2.4 },                  // 他躲开，她扁一下
      { d: 0.9, dx: 1 },
      { d: 0.3, img: 'fish_happy', dx: 3, kick: 2.8, on: () => Nest.fx.heart(101, 40) },   // 贴上
      { d: 1.0 },
    ], inNest, sit(2));
    seq(c, [
      { d: 1.0 },
      { d: 0.1, kick: 1.8 },
      { d: 1.0, dx: 2, kick: -2.1 },          // 挪开两格
      { d: 0.2 },
      { d: 0.1, kick: 1.4 },
      { d: 1.2, img: 'crow_soft', dx: 0, kick: -1.8 },          // 又挪回来，嘴上不说
    ], inNest, sit(2));
  };

  // ---------- 鱼缸里两只的戏 ----------
  acts.maybeBowlDuo = () => {
    const c = Nest.crow, f = Nest.fish;
    const wet = (x) => x.state === 'swim' || x.state === 'flail';
    if (!wet(c) || !wet(f)) return;
    (Math.random() < 0.5 ? protect : tease)(c, f);
  };
  const B = () => Nest.BOWL;
  const water = { water: true };
  const flail = (k) => (t, dt, c) => {       // 扑腾：照原来的抖法，k 越大越凶
    c.wig = Math.round(Math.sin(c.t * 22 * k));
    c.face = Math.floor(c.t * 2 * k) % 2 ? -1 : 1;
    c.y = B().y + 5 + Math.round(Math.sin(c.t * 9 * k));
    if (Math.random() < 0.3 * k * dt * 32) Nest.fx.splash(c.x, B().y - B().r + 2, Math.round(k));
  };
  const still = (t, dt, c) => { c.wig = 0; c.y = B().y + 5; };
  const swim = (t, dt, f) => { f.y = B().y + 6 + Math.round(Math.sin(f.t * 3.1)); };

  // 护着：她一窜一窜游过去贴着他，他不扑腾了，冒个泡泡爱心，她往上一挺把他顶出去
  function protect(c, f) {
    c.x = B().x + 4;
    const fx = Math.round(f.x);
    seq(f, [
      { d: 0.2, face: 1, on: () => { f.x = fx; }, tick: swim },
      { d: 0.25, kick: -1.4, on: () => { f.x = fx + 2; }, tick: swim },      // 一窜
      { d: 0.25, img: 'fish_happy', kick: -1.4, on: () => { f.x = B().x - 4; }, tick: swim },   // 到他身边
      { d: 1.3, tick: swim, on: () => Nest.fx.heartBubble(B().x - 3, B().y - 17) },
      { d: 0.15, kick: 2.4 },                                                 // 蓄力
      { d: 0.45, dx: 2, dy: -2, kick: -4.2 },                               // 往上一挺
      { d: 0.3, dx: 0, dy: 0, kick: 1.8 },
    ], water, (f) => { f.setState('swim'); f.swimFor = rnd(2, 4); });
    seq(c, [
      { d: 0.7, tick: flail(1) },
      { d: 0.1, img: 'crow_soft', face: -1, kick: 2.1, tick: still },        // 一愣，不扑腾了
      { d: 1.65, tick: still },
      { d: 0.15, tick: still },
      { d: 0.45, dy: -4, kick: -2.8 },                                       // 被顶起来
    ], water, (c) => { c.wig = 0; c.dunkOut(); });
  }
  // 逗他：她绕着他一窜一窜，每窜一下冲他吐个泡泡；他越扑腾越凶，气得跳出去背对着缸甩水
  function tease(c, f) {
    c.x = B().x + 4;
    const spots = [[-5, 7], [-3, 4], [0, 8], [-4, 6], [-6, 4], [-2, 7]];
    const dart = spots.map(([dx, dy]) => ({
      d: 0.42, kick: -1.8,
      on: () => {
        f.x = B().x + dx; f.y = B().y + dy; f.face = f.x < c.x ? 1 : -1;
        Nest.fx.add({ x: f.x + f.face * 6, y: f.y - 5, vx: f.face * 14, vy: -3, life: 0.6, color: '#E6F3F6' });
      },
    }));
    dart[0].img = 'fish_grin';                // 一脸坏笑
    seq(f, [...dart, { d: 0.3 }], water, (f) => { f.setState('swim'); f.swimFor = rnd(2, 4); });
    seq(c, [
      { d: 1.2, tick: flail(1) },
      { d: 0.1, img: 'crow_angry', kick: 2.1, on: () => Nest.fx.angry(c.x + 3, c.y - 20) },    // 炸毛
      { d: 1.5, tick: flail(2) },
    ], water, (c) => { c.wig = 0; c.dunkOut(true); });
  }

  // 被丢到窝里以后自己挑：到点了就睡；不然坐坐看看、整理窝或打滚、下午打个盹、
  // 另一只也在窝里就挤一块儿，也可能不领情直接跳下去
  acts.inNestChoice = (c) => {
    if (Nest.life.sleepy(c)) return c.settle();
    const o = other(c), h = Nest.minutes() / 60;
    const pick = [['sit', 3], ['own', 2], ['leave', 2]];
    if (o.state === 'sit') pick.push(['squeeze', 3]);
    if (h >= 13 && h < 17) pick.push(['nap', 1]);
    let r = Math.random() * pick.reduce((s, p) => s + p[1], 0);
    const [what] = pick.find((p) => (r -= p[1]) < 0);
    if (what === 'squeeze') return acts.squeeze(c);
    if (what === 'own') return c === Nest.crow ? acts.tidy(c) : acts.roll(c);
    if (what === 'nap') { c.napUntil = Nest.clock + rnd(12, 25); return c.settle(); }
    if (what === 'leave') return c.outOfNest();
    c.setState('sit'); c.sitFor = rnd(3, 6);
  };

  // 白天去窝里玩什么：给 life.js 用
  acts.nestPlay = (c) => {
    const o = other(c);
    const pick = [];
    if (o.state === 'sit') pick.push(['squeeze', 3]);                    // 另一只在窝里坐着
    if (c === Nest.crow) {
      pick.push(['tidy', 2]);
      pick.push([Nest.shine && Nest.shine.state === 'hidden' ? 'peek' : 'hide', 2]);
    } else pick.push(['roll', 3]);
    pick.push(['sit', 1.2], ['bounce', 1.2]);                           // 平淡的少一点
    let r = Math.random() * pick.reduce((s, p) => s + p[1], 0);
    const [what] = pick.find((p) => (r -= p[1]) < 0);
    if (what === 'squeeze') return c.intoNest(() => acts.squeeze(c));
    if (what === 'tidy') return c.intoNest(() => acts.tidy(c));
    if (what === 'roll') return c.intoNest(() => acts.roll(c));
    if (what === 'peek') return c.intoNest(() => acts.peekShine(c));
    if (what === 'hide') return acts.hideShine(c);
    if (what === 'sit') return c.goSit(rnd(3, 6));
    return c.goBounce(2 + Math.floor(Math.random() * 2));
  };

  acts.seq = seq;
  acts.protect = protect;
  acts.tease = tease;
  Nest.acts = acts;
})();
