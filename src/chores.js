// 自己调灯和窗帘：睡前关灯、半夜下床开灯、白天拽开窗帘
(() => {
  // Nest.force 键：lampAtBed、curtainAtBed、lightUp、darkDay
  const { roll } = Nest;
  const seq = (...a) => Nest.acts.seq(...a);
  const room = () => Nest.room;
  const DESK = 43;                          // 桌面那一行
  const LAMP_AT = { crow: 68, fish: 69 };   // 站在灯右边，嘴尖或脑门正好够到灯
  const CURTAIN_AT = 50;                    // 桌子左头，嘴尖碰到右边那幅窗帘
  const DARK_TOO_LONG = 120;                // 白天窗帘拉着超过这么多秒，乌鸦嫌暗
  const onDesk = {};                        // 站在桌上：不画地上的影子

  // 跳上桌子在 x 站好、朝左，演 steps，跳回地上再做 then
  function onTheDesk(c, x, steps, then) {
    c.goTo(x + 8, () => c.jumpTo(x, DESK, 0.5, 10, () => {
      c.face = -1;
      seq(c, steps, onDesk, (c) => c.jumpTo(x + 10, c.floor, 0.45, 6, () => then(c)));
    }));
  }

  const chores = {};

  // 开关灯：want 是 'on' 或 'off'；已经是那样就直接做 then
  chores.lamp = (c, want, then) => {
    if (room().lamp === want) return then(c);
    const flip = () => room().setLamp(want, 0.4, c);
    const steps = c === Nest.crow
      ? [
        { d: 0.3 },
        { d: 0.12, kick: 1.8 },
        { d: 0.2, img: 'crow_lean', kick: -1.8 },               // 探身
        { d: 0.14, dy: 1, kick: 1.4, on: flip },                // 啄一下开关
        { d: 0.3, dy: 0 },
        { d: 0.4, img: null, kick: -1.5 },
      ]
      : [
        { d: 0.3 },
        { d: 0.12, kick: 2 },
        { d: 0.25, img: 'fish_push', dx: -1, kick: -2, on: () => { flip(); Nest.props.bump(62, 82, 1); } },   // 脑门拱一下灯，顺带碰掉桌边的东西
        { d: 0.3, dx: 0, img: null },
        { d: 0.3 },
      ];
    onTheDesk(c, LAMP_AT[c.name], steps, then);
  };

  // 拉窗帘：只有乌鸦；咬住下摆，往前凑一下再往后坐着一扯，窗帘下摆晃一晃
  chores.curtain = (c, want, then) => {
    if (room().curt === want || c !== Nest.crow) return then(c);
    onTheDesk(c, CURTAIN_AT, [
      { d: 0.3 },
      { d: 0.12, kick: 1.4 },
      { d: 0.25, dx: -1, kick: -1.2 },                          // 凑过去咬住
      { d: 0.35, dx: 0, kick: 2.2, on: () => { room().setCurtain(want, 0.6); Nest.ambient.flutter(); } },   // 往后一扯
      { d: 0.2, kick: -1.4 },
      { d: 0.4 },
    ], then);
  };

  // 睡前关灯，乌鸦偶尔拉窗帘
  // 半夜醒着自己开的灯，回窝前一定关上
  chores.beforeBed = (c, then) => {
    const o = Nest.other(c);
    const last = o.asleep() || Nest.life.sleepy(o);
    const lampOff = room().lamp === 'on' && (c.night.lit || (last && roll(0.8, 'lampAtBed')));
    c.night.lit = false;
    const lamp = (c) => (lampOff ? chores.lamp(c, 'off', then) : then(c));
    if (c === Nest.crow && room().curt === 'open' && !c.night.awake && roll(0.3, 'curtainAtBed')) return chores.curtain(c, 'closed', lamp);
    lamp(c);
  };

  // 半夜醒透了刚下床：灯关着嫌黑，多半先去打开，记着回窝前关
  chores.lightUp = (c, then) => {
    if (c.night.lit || room().lamp === 'on' || !roll(0.6, 'lightUp')) return then(c);
    c.night.lit = true;
    chores.lamp(c, 'on', then);
  };

  // 白天：窗帘拉着太久，乌鸦去拽开；给 life.js 用，安排了就返回 true
  chores.daytime = (c) => {
    if (c !== Nest.crow || room().darkFor < DARK_TOO_LONG || !roll(0.5, 'darkDay')) return false;
    chores.curtain(c, 'open', (c) => c.idle());
    return true;
  };

  Nest.chores = chores;
})();
