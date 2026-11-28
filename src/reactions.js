// 小动作和点击反应，照 art/idle01.py、art/idle.py 定稿
// 小动作：乌鸦理毛、走到窗边看外面、睡醒伸懒腰（两只都会）
// 点击：点乌鸦歪头冒爱心，点小鱼转圈吐泡泡，连着点太多下会生气走开
(() => {
  const acts = Nest.acts, seq = acts.seq;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const back = (c) => c.idle();
  const ground = { floor: true };

  // 按程序里的时间等一会儿再做（预览快进时也对得上）
  const later = [];
  function after(fn, sec) { later.push({ at: Nest.clock + sec, fn }); }
  acts.tick = () => {
    for (let i = later.length - 1; i >= 0; i--) if (Nest.clock >= later[i].at) { later[i].fn(); later.splice(i, 1); }
  };

  // ---------- 理毛：转头到背后啄两下，转回来，抖一抖掉两根毛 ----------
  acts.preen = (c) => {
    const nib = (t, dt, c) => { c.pose.img = Math.floor(t / 0.18) % 2 ? 'crow_preen2' : 'crow_preen'; };
    const round = [
      { d: 0.35, img: null },
      { d: 0.1, img: 'crow_mid' },
      { d: 0.7, tick: nib },
      { d: 0.1, img: 'crow_mid' },
      { d: 0.15, img: null },
    ];
    seq(c, [
      ...round, ...round.slice(0, 4), { d: 0.1, img: null },
      { d: 0.3, tick: (t, dt, c) => { c.wig = Math.floor(t * 24) % 2 ? 1 : -1; },
        on: (c) => {
          for (const [ox, sp] of [[-3, 9], [4, 7]]) Nest.fx.add({ x: c.x + ox, y: c.y - 10, vy: sp, life: 1.0, sway: 0.2, color: '#59638C' });
        } },
      { d: 0.6, tick: (t, dt, c) => { c.wig = 0; } },
    ], ground, back);
  };

  // ---------- 看窗外：走到窗边，小跳一下，眨眨眼，看一会儿 ----------
  acts.lookOut = (c) => c.goTo(48, () => {
    c.face = -1;
    seq(c, [
      { d: 0.3 },
      { d: 0.35, tick: (t, dt, c) => { c.pose.dy = -Math.round(Math.sin(t / 0.35 * Math.PI) * 4); } },
      { d: 0.55, dy: 0, on: (c) => { c.sq = 0.2; } },
      { d: 0.12, img: c.shutName },
      { d: rnd(1.5, 3), img: null },
    ], ground, back);
  });

  // ---------- 睡醒伸懒腰 ----------
  // 闭着眼缩一缩，张开翅膀（小鱼就是拉长）往上伸，再睁眼弹一下，头顶冒小星星
  acts.stretch = (c) => {
    const wings = c === Nest.crow ? 'crow_wings_shut' : c.shutName;
    seq(c, [
      { d: 0.8, img: c.shutName, tick: (t, dt, c) => { c.sq = 0.12 + 0.03 * Math.sin(t * 4); c.sqv = 0; } },
      { d: 0.8, img: wings, tick: (t, dt, c) => { c.sq = -0.22 * Math.sin(Math.min(1, t / 0.4) * Math.PI / 2); c.sqv = 0; } },
      { d: 0.8, img: null, on: (c) => {
        c.sq = 0.25; c.sqv = 0;
        for (let k = -1; k <= 1; k++) Nest.fx.add({ x: c.x + k * 7, y: c.y - 20, vy: -6, life: 0.8, color: '#FFE27A' });
      } },
    ], ground, back);
  };

  // ---------- 点一下 ----------
  // 点乌鸦：弹一下，歪头，冒个爱心
  function pokeCrow(c) {
    seq(c, [
      { d: 0.1, on: (c) => { c.sq = 0.2; c.sqv = 0; } },
      { d: 1.3, img: 'crow_tilt', on: (c) => Nest.fx.heart(c.x - 2, c.y - 22) },
      { d: 0.8, img: null },
    ], ground, back);
  }
  // 点小鱼：原地蹦起来转一圈，落地弹一下，吐三个泡泡
  function pokeFish(c) {
    const f0 = c.face;
    seq(c, [
      { d: 0.6, tick: (t, dt, c) => {
        c.face = Math.floor(t * 10) % 2 ? f0 : -f0;
        c.pose.dy = -Math.round(Math.sin(t / 0.6 * Math.PI) * 6);
      } },
      { d: 1.4, dy: 0, face: f0, on: (c) => {
        c.sq = 0.2; c.sqv = 0;
        [0.1, 0.35, 0.6].forEach((delay, k) => after(() => {
          const x = c.x + c.face * 9, y = c.y - 6;
          const dots = k === 1 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]];   // 中间那个大一点
          for (const [dx, dy] of dots) Nest.fx.add({ x: x + dx, y: y + dy, vx: c.face * 2, vy: -12, life: 1.1, color: '#CFEFFF' });
        }, delay));
      } },
    ], ground, back);
  }
  // 连着点：每下弹一下，第三下冒火，第四下扭头走开，过一阵才理你
  function annoyed(c) {
    c.grumpyUntil = Nest.clock + 5;
    Nest.fx.angry(c.x + 5, c.y - 20);
    const away = c.x > 60 ? c.xMin : c.xMax;
    c.goTo(c.x + Math.sign(away - c.x) * Math.min(40, Math.abs(away - c.x)), () => c.idle(rnd(2, 4)));
    after(() => { if (c.state === 'walk' || c.state === 'hop') Nest.fx.angry(c.x + 5, c.y - 20); }, 0.8);
  }
  const POKE_OK = ['idle', 'walk', 'hop', 'act'];
  acts.poke = (c) => {
    if (!POKE_OK.includes(c.state)) return;
    if (c.state === 'act' && !c.act.poke) return;           // 正在演别的戏，不打断
    if (c.inNest()) return;                                  // 窝里的不管
    if (c.grumpyUntil && Nest.clock < c.grumpyUntil) {       // 还在生气：弹一下不理你
      c.sq = 0.2; c.sqv = 0;
      return;
    }
    c.pokes = (c.pokes || []).filter((t) => Nest.clock - t < 2.5);
    c.pokes.push(Nest.clock);
    if (c.pokes.length >= 4) { c.pokes = []; return annoyed(c); }
    if (c.state === 'act') {                                 // 点击反应里又点了：再弹一下
      c.sq = 0.22; c.sqv = 0;
      if (c.pokes.length === 3) Nest.fx.angry(c.x + 5, c.y - 20);
      return;
    }
    (c === Nest.crow ? pokeCrow : pokeFish)(c);
    c.act.poke = true;
  };

  // 发呆时偶尔做的小动作：给 life.js 用
  acts.idleAction = (c) => {
    if (c !== Nest.crow) return false;
    const r = Math.random();
    if (r < 0.1) { acts.preen(c); return true; }
    if (r < 0.16 && Nest.room.curt === 'open') { acts.lookOut(c); return true; }
    return false;
  };
})();
